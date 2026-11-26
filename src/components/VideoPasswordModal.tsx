import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  adminForceClearTopPlayVideo,
  adminForceReplaceTopPlayVideo,
  clearTopPlayVideoWithPassword,
  lockExistingTopPlayVideo,
  replaceLockedTopPlayVideo,
  saveLockedTopPlayVideo,
  verifyTopPlayVideoPassword,
} from '../lib/topPlayVideoStore';

export type VideoPasswordModalMode = 'setup' | 'unlock_replace' | 'unlock_remove';

interface VideoPasswordModalProps {
  open: boolean;
  mode: VideoPasswordModalMode;
  pendingFile?: File | null;
  lockedFileName?: string;
  onClose: () => void;
}

export function VideoPasswordModal({
  open,
  mode,
  pendingFile = null,
  lockedFileName,
  onClose,
}: VideoPasswordModalProps) {
  const { isAdmin } = useAuth();
  const { adminAuthenticated, verifyServerVideoPassword } = useSiteConfig();
  const canAdminOverride = isAdmin || adminAuthenticated;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Unlock flow state
  const [unlocked, setUnlocked] = useState(false);
  const [adminOverride, setAdminOverride] = useState(false);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [newAdminPassword, setNewAdminPassword] = useState('');

  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
    setBusy(false);
    setUnlocked(false);
    setAdminOverride(false);
    setReplacementFile(null);
    setNewAdminPassword('');
  }, [open, mode, pendingFile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = password.trim();
    if (trimmed.length < 4) {
      setError('Crie uma senha com pelo menos 4 caracteres.');
      return;
    }
    if (trimmed !== confirmPassword.trim()) {
      setError('As senhas digitadas não conferem.');
      return;
    }

    setBusy(true);
    try {
      if (pendingFile) {
        await saveLockedTopPlayVideo(pendingFile, trimmed);
      } else {
        await lockExistingTopPlayVideo(trimmed, lockedFileName || 'Vídeo fixo do Top Play');
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível fixar o vídeo com senha.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyUnlock = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError('Digite a senha para desbloquear o vídeo fixo.');
      return;
    }

    setBusy(true);
    try {
      const localOk = await verifyTopPlayVideoPassword(password);
      const serverAdminOk = localOk ? false : await verifyServerVideoPassword(password);

      if (!localOk && !serverAdminOk) {
        setError('Senha incorreta. Não é possível inserir outro vídeo ou alterar o vídeo fixo.');
        return;
      }

      if (mode === 'unlock_remove') {
        if (serverAdminOk) {
          await adminForceClearTopPlayVideo();
        } else {
          const res = await clearTopPlayVideoWithPassword(password);
          if (!res.ok) {
            setError(res.error ?? 'Senha incorreta.');
            return;
          }
        }
        onClose();
        return;
      }

      if (serverAdminOk) {
        setAdminOverride(true);
      }
      setUnlocked(true);
    } catch {
      setError('Falha ao verificar a senha. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplacementFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = '';
    if (file) {
      setReplacementFile(file);
      setError(null);
    }
  };

  const handleConfirmReplacement = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!replacementFile) {
      setError('Selecione um novo arquivo de vídeo MP4 para substituir.');
      return;
    }

    setBusy(true);
    try {
      if (adminOverride) {
        const nextPass =
          newAdminPassword.trim().length >= 4 ? newAdminPassword.trim() : password.trim();
        if (nextPass.length < 4) {
          setError('Defina uma nova senha de proteção (mínimo 4 caracteres).');
          setBusy(false);
          return;
        }
        await adminForceReplaceTopPlayVideo(replacementFile, nextPass);
        onClose();
        return;
      }

      const res = await replaceLockedTopPlayVideo(
        replacementFile,
        password,
        newAdminPassword.trim().length >= 4 ? newAdminPassword.trim() : undefined
      );
      if (!res.ok) {
        setError(res.error ?? 'Não foi possível substituir o vídeo.');
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao substituir o vídeo.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminRemoveNow = async () => {
    if (!canAdminOverride) return;
    setBusy(true);
    try {
      await adminForceClearTopPlayVideo();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockedRemove = async () => {
    setBusy(true);
    setError(null);
    try {
      if (adminOverride) {
        await adminForceClearTopPlayVideo();
        onClose();
        return;
      }
      const res = await clearTopPlayVideoWithPassword(password);
      if (!res.ok) {
        setError(res.error ?? 'Senha incorreta.');
        return;
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'setup'
          ? 'Fixar vídeo com senha de proteção'
          : 'Senha obrigatória para alterar vídeo fixo'
      }
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#0E1113] text-white border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#121619] border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              {unlocked ? <ShieldCheck className="w-4.5 h-4.5" /> : <Lock className="w-4.5 h-4.5" />}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-400">
                Proteção do Top Play
              </div>
              <h2 className="font-display text-lg font-bold text-white leading-tight truncate">
                {mode === 'setup'
                  ? 'Fixar Vídeo com Senha'
                  : unlocked
                    ? 'Acesso Liberado'
                    : 'Vídeo Protegido por Senha'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de senha"
            className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {mode === 'setup' && (
            <form onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-4">
              <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-start gap-2.5">
                <Film className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0 text-xs">
                  <div className="font-semibold text-zinc-100 truncate">
                    {pendingFile ? pendingFile.name : lockedFileName || 'Vídeo carregado no player'}
                  </div>
                  <p className="text-zinc-400 mt-0.5 leading-relaxed">
                    Crie uma senha para deixar este vídeo fixo. Depois de travado, não será
                    possível inserir outro vídeo sem digitar a senha.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="video-lock-new-pass"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    Crie uma senha (mínimo 4 caracteres)
                  </label>
                  <div className="relative">
                    <input
                      id="video-lock-new-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoFocus
                      placeholder="Digite sua senha de proteção"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="video-lock-confirm-pass"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    Confirmar senha
                  </label>
                  <input
                    id="video-lock-confirm-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {busy ? 'Fixando...' : 'Fixar Vídeo com Senha'}
                </button>
              </div>
            </form>
          )}

          {mode !== 'setup' && !unlocked && (
            <form onSubmit={(e) => void handleVerifyUnlock(e)} className="space-y-4">
              <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs text-zinc-300 leading-relaxed">
                <div className="font-semibold text-amber-400 mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Alteração bloqueada
                </div>
                {mode === 'unlock_remove' ? (
                  <>
                    O vídeo <strong className="text-white">{lockedFileName || 'atual'}</strong>{' '}
                    está fixado no Top Play. Digite a senha para remover e restaurar o vídeo do
                    Facebook.
                  </>
                ) : (
                  <>
                    O vídeo <strong className="text-white">{lockedFileName || 'atual'}</strong>{' '}
                    está fixo no Top Play e não pode ser substituído sem a senha.
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="video-unlock-pass"
                  className="block text-xs font-semibold text-zinc-300 mb-1.5"
                >
                  Digite a senha
                </label>
                <div className="relative">
                  <input
                    id="video-unlock-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    placeholder="Senha de desbloqueio"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  {busy
                    ? 'Verificando...'
                    : mode === 'unlock_remove'
                      ? 'Desbloquear e Restaurar'
                      : 'Desbloquear'}
                </button>
              </div>

              {canAdminOverride && (
                <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span>Esqueceu a senha?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (mode === 'unlock_remove') {
                        void handleAdminRemoveNow();
                      } else {
                        setAdminOverride(true);
                        setUnlocked(true);
                        setError(null);
                      }
                    }}
                    className="font-semibold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    Liberar como Admin (Ramon Pablo)
                  </button>
                </div>
              )}
            </form>
          )}

          {mode === 'unlock_replace' && unlocked && (
            <form onSubmit={(e) => void handleConfirmReplacement(e)} className="space-y-4">
              <input
                ref={replaceInputRef}
                type="file"
                accept="video/*"
                onChange={handleReplacementFilePicked}
                className="hidden"
              />

              <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {adminOverride
                    ? 'Acesso liberado pela conta Admin (Ramon Pablo).'
                    : 'Senha confirmada! Escolha o novo vídeo ou restaure o vídeo padrão.'}
                </span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl border border-dashed border-amber-500/60 bg-zinc-900/80 hover:bg-zinc-900 text-xs font-semibold text-amber-400 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {replacementFile
                    ? `Selecionado: ${replacementFile.name}`
                    : 'Selecionar Novo Vídeo MP4'}
                </button>
              </div>

              <div>
                <label
                  htmlFor="video-replace-new-pass"
                  className="block text-xs font-semibold text-zinc-300 mb-1.5"
                >
                  {adminOverride
                    ? 'Nova senha obrigatória para travar o vídeo'
                    : 'Nova senha (opcional — deixe em branco para manter a atual)'}
                </label>
                <input
                  id="video-replace-new-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder={
                    adminOverride ? 'Mínimo 4 caracteres' : 'Opcional: alterar senha atual'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleUnlockedRemove()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar Facebook
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busy || !replacementFile}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {busy ? 'Salvando...' : 'Substituir e Fixar'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
