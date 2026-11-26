import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, {
  type NextFunction,
  type Request,
  type Response,
  type Router,
} from 'express';

dotenv.config();

// =============================================================================
// Server-Side Admin Credential & Stateless Signed Session Store (Vercel + Node)
// =============================================================================
interface ClaimedAdminCredential {
  salt: string;
  hashHex: string;
  claimedAt: string;
}

interface SessionPayload {
  sub: 'admin';
  jti: string;
  iat: number;
  exp: number;
}

let claimedCredential: ClaimedAdminCredential | null = null;
const revokedJtis = new Map<string, number>();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Fallback signing key in memory for local dev when env vars are unset
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

// Per-IP rate limiting for password endpoints
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS_PER_WINDOW = 20;

function checkRateLimit(req: Request): boolean {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS_PER_WINDOW) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE ?? '').trim();
}

function getAuthSource(): 'env' | 'claimed' | 'unclaimed' {
  if (getEnvPasscode().length > 0) return 'env';
  if (claimedCredential) return 'claimed';
  return 'unclaimed';
}

function getSessionSigningKey(): Buffer {
  const explicitSecret = (process.env.SESSION_SECRET ?? '').trim();
  if (explicitSecret.length >= 16) {
    return crypto.createHash('sha256').update(explicitSecret, 'utf8').digest();
  }
  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    // Deterministic across Vercel serverless instances when ADMIN_PASSCODE is configured
    return crypto
      .createHmac('sha256', 'ramon-pablo-k9-admin-session-v1')
      .update(envPass, 'utf8')
      .digest();
  }
  if (claimedCredential) {
    return crypto
      .createHmac('sha256', EPHEMERAL_FALLBACK_KEY)
      .update(claimedCredential.hashHex, 'utf8')
      .digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function verifyPasswordAgainstServer(candidate: string): boolean {
  const cleaned = candidate.trim();
  if (!cleaned) return false;

  const envPass = getEnvPasscode();
  if (envPass.length > 0) {
    return crypto.timingSafeEqual(sha256Buffer(cleaned), sha256Buffer(envPass));
  }

  if (!claimedCredential) return false;
  const derived = crypto.scryptSync(cleaned, claimedCredential.salt, 64);
  const stored = Buffer.from(claimedCredential.hashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function pruneRevokedJtis(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
}

function issueSessionToken(): string {
  pruneRevokedJtis();
  const now = Date.now();
  const payload: SessionPayload = {
    sub: 'admin',
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64, 'utf8')
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(header.trim());
  return match ? match[1] : null;
}

function verifySessionToken(token: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(payloadB64, 'utf8')
    .digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }

  if (providedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;

    if (
      parsed.sub !== 'admin' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }

    if (revokedJtis.has(parsed.jti)) {
      return null;
    }

    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

function requireAdminBearer(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Sessão de administrador não autenticada.' });
    return;
  }
  next();
}

// =============================================================================
// Server-Side Site Configuration Store (Validated CMS Overrides)
// =============================================================================
const ALLOWED_PACKAGE_IDS = new Set([
  'avaliacao_lar',
  'treino_100',
  'treino_200',
  'treino_300',
  'treino_400',
  'treino_600',
  'obediencia_essencial',
  'guarda_tatica_k9',
  'imersao_familiar',
]);

let siteConfigOverride: Record<string, unknown> | null = null;

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeSafeUrl(val: unknown, maxLen: number): string {
  const str = sanitizeText(val, maxLen);
  if (!str) return '';
  if (str.startsWith('/')) return str;
  try {
    const parsed = new URL(str);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeDigits(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\D+/g, '').slice(0, maxLen);
}

function validateSiteConfigPayload(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const src = body as Record<string, unknown>;

  const result: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };

  const textFields: [string, number][] = [
    ['brandName', 60],
    ['trainerTagline', 160],
    ['heroTitle', 160],
    ['heroSubtitle', 320],
    ['heroPrimaryCta', 50],
    ['heroBannerNotice', 200],
    ['footerDescription', 420],
    ['whatsappCardTitle', 100],
    ['whatsappCardSubtitle', 220],
    ['whatsappDefaultMessage', 280],
    ['topPlayTitle', 32],
  ];

  for (const [key, maxLen] of textFields) {
    if (key in src) {
      result[key] = sanitizeText(src[key], maxLen);
    }
  }

  if ('whatsappNumber' in src) {
    result.whatsappNumber = sanitizeDigits(src.whatsappNumber, 15);
  }

  const urlFields: [string, number][] = [
    ['heroBackgroundImage', 280],
    ['heroPortraitImage', 280],
    ['facebookVideoUrl', 350],
    ['facebookReel2Url', 350],
    ['facebookPost3Url', 350],
  ];

  for (const [key, maxLen] of urlFields) {
    if (key in src) {
      const cleaned = sanitizeSafeUrl(src[key], maxLen);
      if (cleaned || src[key] === '') {
        result[key] = cleaned;
      }
    }
  }

  const boolFields = [
    'topPlayDefaultOpen',
    'showTicker',
    'showTopPlay',
    'showHeroSection',
    'showBreedGallery',
    'showPackagesSection',
    'showRegistrationSection',
    'showFloatingWhatsApp',
    'showCertificateButton',
  ];

  for (const key of boolFields) {
    if (typeof src[key] === 'boolean') {
      result[key] = src[key];
    }
  }

  if (Array.isArray(src.tickerMessages)) {
    const cleanedTicker = src.tickerMessages
      .map((item) => sanitizeText(item, 100))
      .filter((item) => item.length >= 2)
      .slice(0, 12);
    if (cleanedTicker.length > 0) {
      result.tickerMessages = cleanedTicker;
    }
  }

  if (Array.isArray(src.packages)) {
    const cleanedPackages = [];
    for (const rawPkg of src.packages.slice(0, 8)) {
      if (!rawPkg || typeof rawPkg !== 'object') continue;
      const p = rawPkg as Record<string, unknown>;
      const id = sanitizeText(p.id, 40);
      if (!ALLOWED_PACKAGE_IDS.has(id)) continue;

      const priceCents = Number(p.priceCents);
      const installments = Number(p.installments);
      const safePrice =
        Number.isFinite(priceCents) && priceCents >= 1000 && priceCents <= 2000000
          ? Math.round(priceCents)
          : 4000;
      const safeInstallments =
        Number.isFinite(installments) && installments >= 1 && installments <= 24
          ? Math.round(installments)
          : 6;

      const deliverables = Array.isArray(p.deliverables)
        ? p.deliverables
            .map((d) => sanitizeText(d, 200))
            .filter((d) => d.length >= 2)
            .slice(0, 8)
        : [];

      cleanedPackages.push({
        id,
        code: sanitizeText(p.code, 4) || '01',
        name: sanitizeText(p.name, 100) || 'Pacote K9',
        subtitle: sanitizeText(p.subtitle, 180),
        priceCents: safePrice,
        installments: safeInstallments,
        duration: sanitizeText(p.duration, 80),
        audience: sanitizeText(p.audience, 100),
        includesHomeVisit: Boolean(p.includesHomeVisit),
        highlighted: Boolean(p.highlighted),
        enabled: p.enabled !== false,
        deliverables,
      });
    }
    if (cleanedPackages.length > 0) {
      result.packages = cleanedPackages;
    }
  }

  return result;
}

export function createApiRouter(): Router {
  const router = express.Router();

  // Healthcheck endpoint for Vercel & uptime verification
  router.get(['/', '/health'], (_req, res) => {
    const source = getAuthSource();
    res.json({
      ok: true,
      service: 'ramon-pablo-k9-api',
      runtime: process.env.VERCEL ? 'vercel' : 'node',
      adminConfigured: source !== 'unclaimed',
      timestamp: new Date().toISOString(),
    });
  });

  // Admin Auth Status
  router.get('/admin/status', (req, res) => {
    const token = extractBearerToken(req);
    const source = getAuthSource();
    res.json({
      configured: source !== 'unclaimed',
      source,
      authenticated: Boolean(verifySessionToken(token)),
    });
  });

  // One-time atomic first-run admin password claim (only when env ADMIN_PASSCODE is unset)
  router.post('/admin/claim', (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
      return;
    }
    if (getEnvPasscode().length > 0) {
      res.status(409).json({
        error: 'A senha do administrador já está definida nas variáveis seguras do servidor.',
      });
      return;
    }
    if (claimedCredential) {
      res.status(409).json({
        error: 'A senha do administrador já foi configurada. Faça login normalmente.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'A senha precisa ter entre 4 e 128 caracteres.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.scryptSync(password, salt, 64).toString('hex');
    claimedCredential = {
      salt,
      hashHex,
      claimedAt: new Date().toISOString(),
    };

    const token = issueSessionToken();
    res.status(201).json({
      token,
      authenticated: true,
      source: 'claimed',
    });
  });

  router.post('/admin/login', (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Muitas tentativas de login. Aguarde alguns minutos.' });
      return;
    }

    if (getAuthSource() === 'unclaimed') {
      res.status(409).json({
        error: 'Nenhuma senha foi cadastrada ainda. Defina a senha inicial do administrador.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyPasswordAgainstServer(password)) {
      res.status(401).json({ error: 'Senha de administrador incorreta.' });
      return;
    }

    const token = issueSessionToken();
    res.json({
      token,
      authenticated: true,
      source: getAuthSource(),
    });
  });

  // Verify fixed video lock password server-side without granting full admin session
  router.post('/admin/verify-video-pass', (req, res) => {
    if (!checkRateLimit(req)) {
      res.status(429).json({ ok: false, error: 'Muitas tentativas. Aguarde alguns minutos.' });
      return;
    }
    if (getAuthSource() === 'unclaimed') {
      res.json({ ok: false });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    res.json({ ok: verifyPasswordAgainstServer(password) });
  });

  router.post('/admin/change-password', requireAdminBearer, (req, res) => {
    if (getEnvPasscode().length > 0) {
      res.status(409).json({
        error:
          'A senha atual é controlada pela variável segura ADMIN_PASSCODE nas configurações do projeto.',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!verifyPasswordAgainstServer(currentPassword)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'A nova senha precisa ter entre 4 e 128 caracteres.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    claimedCredential = {
      salt,
      hashHex,
      claimedAt: new Date().toISOString(),
    };

    res.json({ ok: true });
  });

  router.post('/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    const payload = verifySessionToken(token);
    if (payload) {
      revokedJtis.set(payload.jti, payload.exp);
    }
    res.json({ ok: true });
  });

  // Public Site Config Read & Admin-Protected Site Config Update
  router.get('/site-config', (_req, res) => {
    res.json({ config: siteConfigOverride });
  });

  router.put('/site-config', requireAdminBearer, (req, res) => {
    const validated = validateSiteConfigPayload(req.body);
    if (!validated) {
      res.status(400).json({ error: 'Dados de configuração inválidos.' });
      return;
    }
    siteConfigOverride = {
      ...(siteConfigOverride ?? {}),
      ...validated,
    };
    res.json({ ok: true, config: siteConfigOverride });
  });

  router.post('/site-config/reset', requireAdminBearer, (_req, res) => {
    siteConfigOverride = null;
    res.json({ ok: true, config: null });
  });

  return router;
}

// Standalone Express app exported as Vercel Serverless Function (/api/index.ts)
const vercelApp = express();
vercelApp.disable('x-powered-by');
vercelApp.set('trust proxy', 1);
vercelApp.use(express.json({ limit: '256kb' }));

const sharedRouter = createApiRouter();
vercelApp.use('/api', sharedRouter);
vercelApp.use('/', sharedRouter);

export default vercelApp;
