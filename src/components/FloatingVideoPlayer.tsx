import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ExternalLink,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  TOP_VIDEO_UPDATED_EVENT,
  loadTopPlayVideoState,
  type TopPlayVideoLockMeta,
} from '../lib/topPlayVideoStore';
import { FEATURED_FACEBOOK_VIDEO_URL } from './FeaturedFacebookVideo';
import {
  VideoPasswordModal,
  type VideoPasswordModalMode,
} from './VideoPasswordModal';

function buildFloatingVideoUrl(facebookUrl: string, muted: boolean): string {
  const safeUrl = facebookUrl.trim() || FEATURED_FACEBOOK_VIDEO_URL;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
    safeUrl
  )}&show_text=false&autoplay=true&mute=${muted ? '1' : '0'}&t=0`;
}

export type VideoPlayerMode = 'mini' | 'expanded' | 'minimized';

interface FloatingVideoPlayerProps {
  mode: VideoPlayerMode;
  onModeChange: (mode: VideoPlayerMode) => void;
}

export function FloatingVideoPlayer({ mode, onModeChange }: FloatingVideoPlayerProps) {
  const { config } = useSiteConfig();
  const [muted, setMuted] = useState(true);
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [lockMeta, setLockMeta] = useState<TopPlayVideoLockMeta | null>(null);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordModalMode, setPasswordModalMode] =
    useState<VideoPasswordModalMode>('setup');
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const isLocked = Boolean(customVideoUrl && lockMeta?.locked);
  const effectiveFacebookUrl = config.facebookVideoUrl || FEATURED_FACEBOOK_VIDEO_URL;

  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;

    const refreshVideo = async () => {
      const { blob, lock } = await loadTopPlayVideoState();
      if (cancelled) return;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = null;
      }
      if (blob) {
        activeUrl = URL.createObjectURL(blob);
        setCustomVideoUrl(activeUrl);
        setLockMeta(lock);
      } else {
        setCustomVideoUrl(null);
        setLockMeta(null);
      }
    };

    void refreshVideo();
    const handleUpdated = () => void refreshVideo();
    window.addEventListener(TOP_VIDEO_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(TOP_VIDEO_UPDATED_EVENT, handleUpdated);
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, []);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = muted;
    void videoEl.play().catch(() => {
      // Browser autoplay policy may pause until interaction if unmuted
    });
  }, [muted, customVideoUrl, mode]);

  useEffect(() => {
    if (mode !== 'expanded') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !passwordModalOpen) onModeChange('mini');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onModeChange, passwordModalOpen]);

  const handleRequestInsertOrReplace = () => {
    if (isLocked) {
      setPendingFile(null);
      setPasswordModalMode('unlock_replace');
      setPasswordModalOpen(true);
      return;
    }
    fileInputRef.current?.click();
  };

  const handleRequestLockExisting = () => {
    setPendingFile(null);
    setPasswordModalMode('setup');
    setPasswordModalOpen(true);
  };

  const handleRequestRestoreFacebook = () => {
    setPendingFile(null);
    setPasswordModalMode('unlock_remove');
    setPasswordModalOpen(true);
  };

  const handleVideoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPendingFile(file);
    setPasswordModalMode('setup');
    setPasswordModalOpen(true);
  };

  if (!config.showTopPlay || mode === 'minimized') {
    return null;
  }

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="video/*"
      onChange={handleVideoFileChange}
      className="hidden"
    />
  );

  const passwordDialog = (
    <VideoPasswordModal
      open={passwordModalOpen}
      mode={passwordModalMode}
      pendingFile={pendingFile}
      lockedFileName={lockMeta?.fileName}
      onClose={() => {
        setPasswordModalOpen(false);
        setPendingFile(null);
      }}
    />
  );

  if (mode === 'expanded') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vídeo principal flutuante — Ramon Pablo (BOPE)"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
      >
        {hiddenFileInput}
        {passwordDialog}
        <div className="w-full max-w-3xl bg-[#0E1113] text-white border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                {isLocked && <Lock className="w-3 h-3 shrink-0" />}
                <span>
                  {config.topPlayTitle || 'Top Play'} ·{' '}
                  {isLocked
                    ? 'Vídeo fixo protegido por senha'
                    : muted
                      ? 'Reprodução automática sem áudio'
                      : 'Com áudio'}
                </span>
              </div>
              <div className="font-display text-xl font-bold text-white leading-tight truncate">
                Adestrador Ramon Pablo (BOPE · PM-AP)
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {customVideoUrl && !isLocked && (
                <button
                  type="button"
                  onClick={handleRequestLockExisting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Fixar com Senha
                </button>
              )}
              <button
                type="button"
                onClick={handleRequestInsertOrReplace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-100 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {isLocked ? (
                  <>
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    Trocar Vídeo (Senha)
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Inserir e Fixar MP4
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  muted
                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    : 'bg-emerald-700 text-white hover:bg-emerald-600'
                }`}
              >
                {muted ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Ativar Áudio
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    Silenciar
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onModeChange('mini')}
                aria-label="Reduzir para mini-player Top Play"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Mini-player
              </button>
              <button
                type="button"
                onClick={() => onModeChange('minimized')}
                aria-label="Fechar tela flutuante"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative bg-black h-[62vh] min-h-[380px]">
            {customVideoUrl ? (
              <video
                ref={videoRef}
                src={customVideoUrl}
                autoPlay
                loop
                muted={muted}
                playsInline
                controls
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <iframe
                key={`${effectiveFacebookUrl}-${muted ? 'muted' : 'unmuted'}`}
                src={buildFloatingVideoUrl(effectiveFacebookUrl, muted)}
                title="Vídeo oficial em tela flutuante — Ramon Pablo (BOPE)"
                loading="eager"
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
              />
            )}
            {muted && (
              <button
                type="button"
                onClick={() => setMuted(false)}
                className="absolute bottom-4 left-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-950/90 hover:bg-amber-500 text-white hover:text-zinc-950 border border-amber-500/70 text-xs font-semibold shadow-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" />
                Ativar Áudio do Vídeo
              </button>
            )}
          </div>

          <div className="px-5 py-3 border-t border-zinc-800 bg-[#121619] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-zinc-400">
              {isLocked
                ? `Vídeo fixo (${lockMeta?.fileName}) travado com senha — não pode ser substituído sem desbloqueio.`
                : customVideoUrl
                  ? 'Vídeo MP4 carregado. Clique em "Fixar com Senha" para bloquear alterações.'
                  : 'Vídeo oficial do Facebook Reels aberto na tela principal.'}
            </span>
            <div className="flex items-center gap-3">
              {customVideoUrl && (
                <button
                  type="button"
                  onClick={handleRequestRestoreFacebook}
                  className="inline-flex items-center gap-1 font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  Voltar ao vídeo do Facebook
                </button>
              )}
              <a
                href={effectiveFacebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
              >
                Assistir direto no Facebook
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Open ultra-compact floating Top Play ("bem pequenininho") on the top-right side
  return (
    <aside
      aria-label="Top Play pequenininho no lado direito — Vídeo oficial Ramon Pablo (BOPE)"
      className="animate-top-video-float fixed top-[66px] right-2.5 sm:top-[70px] sm:right-4 z-40 w-[162px] sm:w-[180px] bg-[#0E1113] text-white border border-amber-500/80 rounded-lg shadow-xl overflow-hidden"
    >
      {hiddenFileInput}
      {passwordDialog}
      {/* Ultra-compact top bar */}
      <div className="px-2 py-1 bg-[#121619] border-b border-zinc-800 flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400 leading-none truncate">
          {isLocked && <Lock className="w-2.5 h-2.5 shrink-0 text-amber-400" />}
          <span className="truncate">{config.topPlayTitle || 'Top Play'}</span>
        </span>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleRequestInsertOrReplace}
            aria-label={
              isLocked
                ? 'Vídeo fixo protegido por senha — digite a senha para alterar'
                : 'Inserir vídeo MP4 e fixar com senha'
            }
            title={isLocked ? 'Vídeo fixo (exige senha)' : 'Inserir e fixar vídeo MP4'}
            className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
              isLocked
                ? 'text-amber-400 bg-amber-500/15 hover:bg-amber-500/25'
                : 'text-zinc-300 hover:text-amber-400 hover:bg-zinc-800'
            }`}
          >
            {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Upload className="w-2.5 h-2.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Ativar áudio' : 'Silenciar vídeo'}
            title={muted ? 'Ativar áudio' : 'Silenciar'}
            className={`w-5 h-5 rounded flex items-center justify-center transition-colors cursor-pointer ${
              muted
                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                : 'bg-emerald-700 text-white hover:bg-emerald-600'
            }`}
          >
            {muted ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => onModeChange('expanded')}
            aria-label="Expandir vídeo na tela principal"
            title="Ampliar vídeo"
            className="w-5 h-5 rounded text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Maximize2 className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={() => onModeChange('minimized')}
            aria-label="Minimizar Top Play"
            title="Minimizar"
            className="w-5 h-5 rounded text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      {/* Tiny live embedded or uploaded MP4 video viewport with autoplay */}
      <div className="relative bg-black h-[90px] sm:h-[100px]">
        {customVideoUrl ? (
          <video
            ref={videoRef}
            src={customVideoUrl}
            autoPlay
            loop
            muted={muted}
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <iframe
            key={`${effectiveFacebookUrl}-mini-${muted ? 'muted' : 'unmuted'}`}
            src={buildFloatingVideoUrl(effectiveFacebookUrl, muted)}
            title="Vídeo pequenininho — Ramon Pablo (BOPE)"
            loading="eager"
            className="w-full h-full border-0"
            allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
          />
        )}
        {muted && (
          <button
            type="button"
            onClick={() => setMuted(false)}
            className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950/90 hover:bg-amber-500 text-white hover:text-zinc-950 border border-amber-500/70 text-[9px] font-semibold shadow transition-colors cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="w-2.5 h-2.5" />
            Áudio
          </button>
        )}
      </div>
    </aside>
  );
}
