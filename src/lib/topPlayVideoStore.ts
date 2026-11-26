const DB_NAME = 'ramon-k9-media';
const STORE_NAME = 'videos';
const VIDEO_KEY = 'top-play-video';
const LOCK_META_KEY = 'top-play-video-lock';

export const TOP_VIDEO_UPDATED_EVENT = 'k9-top-video-updated';

export interface TopPlayVideoLockMeta {
  locked: boolean;
  fileName: string;
  lockedAt: string;
  passwordSalt: string;
  passwordHash: string;
}

export interface TopPlayVideoState {
  blob: Blob | null;
  lock: TopPlayVideoLockMeta | null;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Erro ao abrir armazenamento local.'));
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const payload = `${salt}::k9-video-lock::${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback deterministic mixing when subtle crypto is unavailable in non-HTTPS contexts
  let h1 = 0xdeadbeef ^ salt.length;
  let h2 = 0x41c6ce57 ^ password.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isLockMeta(value: unknown): value is TopPlayVideoLockMeta {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.locked === 'boolean' &&
    typeof candidate.fileName === 'string' &&
    typeof candidate.lockedAt === 'string' &&
    typeof candidate.passwordSalt === 'string' &&
    typeof candidate.passwordHash === 'string'
  );
}

export async function loadTopPlayVideoState(): Promise<TopPlayVideoState> {
  try {
    const db = await openMediaDb();
    const state = await new Promise<TopPlayVideoState>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const blobReq = store.get(VIDEO_KEY);
      const lockReq = store.get(LOCK_META_KEY);

      let blob: Blob | null = null;
      let lock: TopPlayVideoLockMeta | null = null;

      blobReq.onsuccess = () => {
        blob = blobReq.result instanceof Blob ? blobReq.result : null;
      };
      lockReq.onsuccess = () => {
        lock = isLockMeta(lockReq.result) ? lockReq.result : null;
      };
      tx.oncomplete = () => resolve({ blob, lock });
      tx.onerror = () => reject(tx.error ?? new Error('Erro ao ler vídeo salvo.'));
    });
    db.close();
    return state;
  } catch {
    return { blob: null, lock: null };
  }
}

export async function loadTopPlayVideoBlob(): Promise<Blob | null> {
  const { blob } = await loadTopPlayVideoState();
  return blob;
}

export async function saveLockedTopPlayVideo(file: File, password: string): Promise<string> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    throw new Error('A senha deve ter pelo menos 4 caracteres.');
  }

  const passwordSalt = generateSaltHex();
  const passwordHash = await hashPasswordWithSalt(trimmed, passwordSalt);
  const lockMeta: TopPlayVideoLockMeta = {
    locked: true,
    fileName: file.name || 'video-fixo.mp4',
    lockedAt: new Date().toISOString(),
    passwordSalt,
    passwordHash,
  };

  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(file, VIDEO_KEY);
    store.put(lockMeta, LOCK_META_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao salvar vídeo fixo.'));
  });
  db.close();

  const url = URL.createObjectURL(file);
  window.dispatchEvent(new CustomEvent(TOP_VIDEO_UPDATED_EVENT));
  return url;
}

export async function lockExistingTopPlayVideo(
  password: string,
  fileName = 'Vídeo fixo do Top Play'
): Promise<void> {
  const trimmed = password.trim();
  if (trimmed.length < 4) {
    throw new Error('A senha deve ter pelo menos 4 caracteres.');
  }

  const passwordSalt = generateSaltHex();
  const passwordHash = await hashPasswordWithSalt(trimmed, passwordSalt);
  const lockMeta: TopPlayVideoLockMeta = {
    locked: true,
    fileName,
    lockedAt: new Date().toISOString(),
    passwordSalt,
    passwordHash,
  };

  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(lockMeta, LOCK_META_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao travar vídeo atual.'));
  });
  db.close();

  window.dispatchEvent(new CustomEvent(TOP_VIDEO_UPDATED_EVENT));
}

export async function verifyTopPlayVideoPassword(password: string): Promise<boolean> {
  const { lock } = await loadTopPlayVideoState();
  if (!lock || !lock.locked) return true;
  const candidateHash = await hashPasswordWithSalt(password.trim(), lock.passwordSalt);
  return safeEqualHex(candidateHash, lock.passwordHash);
}

export async function replaceLockedTopPlayVideo(
  file: File,
  currentPassword: string,
  newPassword?: string
): Promise<{ ok: boolean; error?: string }> {
  const { lock } = await loadTopPlayVideoState();
  if (lock?.locked) {
    const valid = await verifyTopPlayVideoPassword(currentPassword);
    if (!valid) {
      return {
        ok: false,
        error: 'Senha incorreta. Não é possível trocar o vídeo fixo.',
      };
    }
  }

  const nextPassword =
    newPassword && newPassword.trim().length >= 4 ? newPassword.trim() : currentPassword.trim();

  if (nextPassword.length < 4) {
    return { ok: false, error: 'A senha precisa ter pelo menos 4 caracteres.' };
  }

  await saveLockedTopPlayVideo(file, nextPassword);
  return { ok: true };
}

export async function clearTopPlayVideoWithPassword(
  password: string
): Promise<{ ok: boolean; error?: string }> {
  const { lock } = await loadTopPlayVideoState();
  if (lock?.locked) {
    const valid = await verifyTopPlayVideoPassword(password);
    if (!valid) {
      return {
        ok: false,
        error: 'Senha incorreta. O vídeo fixo permanece protegido.',
      };
    }
  }

  await adminForceClearTopPlayVideo();
  return { ok: true };
}

export async function adminForceClearTopPlayVideo(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(VIDEO_KEY);
      store.delete(LOCK_META_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Erro ao remover vídeo.'));
    });
    db.close();
    window.dispatchEvent(new CustomEvent(TOP_VIDEO_UPDATED_EVENT));
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function adminForceReplaceTopPlayVideo(
  file: File,
  newPassword: string
): Promise<void> {
  await saveLockedTopPlayVideo(file, newPassword);
}
