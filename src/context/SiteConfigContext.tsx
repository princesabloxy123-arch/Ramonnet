import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_SITE_CONFIG,
  type EditablePackageConfig,
  type SiteConfig,
} from '../types/siteConfig';

export type AdminAuthSource = 'env' | 'claimed' | 'unclaimed';

interface SiteConfigContextValue {
  config: SiteConfig;
  activePackages: EditablePackageConfig[];
  loadingConfig: boolean;

  // Server-backed Admin session (token kept strictly in React memory)
  adminToken: string | null;
  adminAuthenticated: boolean;
  adminConfigured: boolean;
  adminSource: AdminAuthSource;
  adminStatusLoaded: boolean;

  refreshAdminStatus: () => Promise<void>;
  claimAdminPassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdminPassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  changeAdminPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAdminSession: () => Promise<void>;
  verifyServerVideoPassword: (password: string) => Promise<boolean>;

  saveSiteConfig: (next: Partial<SiteConfig>) => Promise<{ ok: boolean; error?: string }>;
  resetSiteConfig: () => Promise<{ ok: boolean; error?: string }>;
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

function mergeConfig(override: Partial<SiteConfig> | null | undefined): SiteConfig {
  if (!override || typeof override !== 'object') {
    return DEFAULT_SITE_CONFIG;
  }

  let mergedPackages = DEFAULT_SITE_CONFIG.packages;
  if (Array.isArray(override.packages) && override.packages.length > 0) {
    const byId = new Map(override.packages.map((p) => [p.id, p]));
    mergedPackages = DEFAULT_SITE_CONFIG.packages.map((defPkg) => {
      const ov = byId.get(defPkg.id);
      if (!ov) return defPkg;
      return {
        ...defPkg,
        ...ov,
        deliverables:
          Array.isArray(ov.deliverables) && ov.deliverables.length > 0
            ? ov.deliverables
            : defPkg.deliverables,
      };
    });
  }

  const normalizedOverridePhone =
    typeof override.whatsappNumber === 'string'
      ? override.whatsappNumber.replace(/\D+/g, '')
      : '';

  return {
    ...DEFAULT_SITE_CONFIG,
    ...override,
    whatsappNumber:
      normalizedOverridePhone.length >= 10
        ? normalizedOverridePhone
        : DEFAULT_SITE_CONFIG.whatsappNumber,
    tickerMessages:
      Array.isArray(override.tickerMessages) && override.tickerMessages.length > 0
        ? override.tickerMessages
        : DEFAULT_SITE_CONFIG.tickerMessages,
    packages: mergedPackages,
  };
}

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [adminConfigured, setAdminConfigured] = useState(false);
  const [adminSource, setAdminSource] = useState<AdminAuthSource>('unclaimed');
  const [adminStatusLoaded, setAdminStatusLoaded] = useState(false);

  const fetchSiteConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/site-config');
      if (res.ok) {
        const data = (await res.json()) as { config?: Partial<SiteConfig> | null };
        setConfig(mergeConfig(data.config));
      }
    } catch {
      // Fallback gracefully to DEFAULT_SITE_CONFIG
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch('/api/admin/status', { headers });
      if (res.ok) {
        const data = (await res.json()) as {
          configured: boolean;
          source: AdminAuthSource;
          authenticated: boolean;
        };
        setAdminConfigured(Boolean(data.configured));
        setAdminSource(data.source);
        setAdminAuthenticated(Boolean(data.authenticated));
        if (!data.authenticated && adminToken) {
          setAdminToken(null);
        }
      }
    } catch {
      // Ignore network status failure
    } finally {
      setAdminStatusLoaded(true);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchSiteConfig();
  }, [fetchSiteConfig]);

  useEffect(() => {
    void refreshAdminStatus();
  }, [refreshAdminStatus]);

  const claimAdminPassword = useCallback(async (password: string) => {
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Não foi possível definir a senha.' };
      }
      setAdminToken(data.token);
      setAdminAuthenticated(true);
      setAdminConfigured(true);
      setAdminSource(data.source || 'claimed');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erro de conexão com o servidor.' };
    }
  }, []);

  const loginAdminPassword = useCallback(async (password: string) => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json()) as {
        token?: string;
        source?: AdminAuthSource;
        error?: string;
      };
      if (!res.ok || !data.token) {
        return { ok: false, error: data.error || 'Senha incorreta.' };
      }
      setAdminToken(data.token);
      setAdminAuthenticated(true);
      setAdminConfigured(true);
      if (data.source) setAdminSource(data.source);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erro de conexão com o servidor.' };
    }
  }, []);

  const changeAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!adminToken) {
        return { ok: false, error: 'Sessão de administrador expirada.' };
      }
      try {
        const res = await fetch('/api/admin/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Não foi possível alterar a senha.' };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão ao alterar a senha.' };
      }
    },
    [adminToken]
  );

  const logoutAdminSession = useCallback(async () => {
    const tok = adminToken;
    setAdminToken(null);
    setAdminAuthenticated(false);
    if (!tok) return;
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok}` },
      });
    } catch {
      // Ignore logout network errors
    }
  }, [adminToken]);

  const verifyServerVideoPassword = useCallback(async (password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/verify-video-pass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { ok?: boolean };
      return Boolean(data.ok);
    } catch {
      return false;
    }
  }, []);

  const saveSiteConfig = useCallback(
    async (next: Partial<SiteConfig>) => {
      if (!adminToken) {
        return { ok: false, error: 'Autentique-se no Painel Admin antes de salvar.' };
      }
      try {
        const res = await fetch('/api/site-config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(next),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          config?: Partial<SiteConfig> | null;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          if (res.status === 401) {
            setAdminToken(null);
            setAdminAuthenticated(false);
          }
          return { ok: false, error: data.error || 'Não foi possível salvar as alterações.' };
        }
        setConfig(mergeConfig(data.config));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão ao salvar configurações.' };
      }
    },
    [adminToken]
  );

  const resetSiteConfig = useCallback(async () => {
    if (!adminToken) {
      return { ok: false, error: 'Autentique-se no Painel Admin antes de restaurar.' };
    }
    try {
      const res = await fetch('/api/site-config/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        return { ok: false, error: 'Não foi possível restaurar os padrões.' };
      }
      setConfig(DEFAULT_SITE_CONFIG);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erro de conexão ao restaurar padrões.' };
    }
  }, [adminToken]);

  const activePackages = useMemo(
    () => config.packages.filter((p) => p.enabled !== false),
    [config.packages]
  );

  const value: SiteConfigContextValue = {
    config,
    activePackages,
    loadingConfig,
    adminToken,
    adminAuthenticated,
    adminConfigured,
    adminSource,
    adminStatusLoaded,
    refreshAdminStatus,
    claimAdminPassword,
    loginAdminPassword,
    changeAdminPassword,
    logoutAdminSession,
    verifyServerVideoPassword,
    saveSiteConfig,
    resetSiteConfig,
  };

  return (
    <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfigContextValue {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    throw new Error('useSiteConfig must be used inside SiteConfigProvider');
  }
  return ctx;
}
