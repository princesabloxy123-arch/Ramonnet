import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ExternalLink,
  Eye,
  Lock,
  Play,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { IMAGES } from '../data/catalog';
import {
  TOP_VIDEO_UPDATED_EVENT,
  loadTopPlayVideoState,
  type TopPlayVideoLockMeta,
} from '../lib/topPlayVideoStore';
import { SafeImage } from './SafeImage';
import {
  VideoPasswordModal,
  type VideoPasswordModalMode,
} from './VideoPasswordModal';

export const FEATURED_FACEBOOK_VIDEO_URL =
  'https://www.facebook.com/share/r/1BNxpzEtZo/';

function buildFacebookEmbedUrl(facebookUrl: string, muted: boolean): string {
  const safeUrl = facebookUrl.trim() || FEATURED_FACEBOOK_VIDEO_URL;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
    safeUrl
  )}&show_text=false&autoplay=true&mute=${muted ? '1' : '0'}&t=0`;
}

export function FeaturedFacebookVideo() {
  const { config } = useSiteConfig();
  const [mode, setMode] = useState<'player' | 'preview'>('player');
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
        setMode('player');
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
    if (!videoEl || mode !== 'player') return;
    videoEl.muted = muted;
    void videoEl.play().catch(() => {
      // Autoplay fallback
    });
  }, [muted, customVideoUrl, mode]);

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

  return (
    <div className="h-full flex flex-col bg-[#15191D] border border-zinc-800 rounded-xl overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        onChange={handleVideoFileChange}
        className="hidden"
      />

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

      {/* Top media bar */}
      <div className="px-4 py-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="text-xs font-medium text-amber-400 truncate flex items-center gap-1.5">
            {isLocked && <Lock className="w-3 h-3 shrink-0" />}
            <span>
              Vídeo Oficial ·{' '}
              {isLocked
                ? 'Fixo com senha'
                : muted
                  ? 'Autoplay sem áudio'
                  : 'Áudio ativado'}
            </span>
          </div>
          <div className="text-xs text-zinc-400 truncate">
            Adestrador Ramon Pablo (BOPE) · Obediência sob comando
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {customVideoUrl && !isLocked && (
            <button
              type="button"
              onClick={handleRequestLockExisting}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3 h-3" />
              Travar Senha
            </button>
          )}

          <button
            type="button"
            onClick={handleRequestInsertOrReplace}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            {isLocked ? (
              <>
                <Lock className="w-3 h-3 text-amber-400" />
                Vídeo Fixo (Senha)
              </>
            ) : (
              <>
                <Upload className="w-3 h-3 text-amber-400" />
                Fixar MP4
              </>
            )}
          </button>

          {mode === 'player' && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
          )}

          <div className="flex items-center gap-0.5 p-0.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <button
              type="button"
              onClick={() => setMode('player')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'player'
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Play className="w-3 h-3 fill-current" />
              Vídeo
            </button>
            <button
              type="button"
              onClick={() => setMode('preview')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'preview'
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Eye className="w-3 h-3" />
              Capa
            </button>
          </div>
        </div>
      </div>

      {/* Inline open video viewport */}
      <div className="relative flex-1 min-h-[320px] sm:min-h-[360px] bg-black">
        {mode === 'player' ? (
          <>
            {customVideoUrl ? (
              <video
                ref={videoRef}
                src={customVideoUrl}
                autoPlay
                loop
                muted={muted}
                playsInline
                controls
                className="w-full h-full min-h-[320px] sm:min-h-[360px] object-cover bg-black"
              />
            ) : (
              <iframe
                key={`${effectiveFacebookUrl}-${muted ? 'muted' : 'unmuted'}`}
                src={buildFacebookEmbedUrl(effectiveFacebookUrl, muted)}
                title="Vídeo oficial de treinamento — Ramon Pablo (BOPE)"
                loading="eager"
                className="w-full h-full min-h-[320px] sm:min-h-[360px] border-0"
                allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
              />
            )}
            {muted && (
              <button
                type="button"
                onClick={() => setMuted(false)}
                className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950/90 hover:bg-amber-500 text-white hover:text-zinc-950 border border-amber-500/60 text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Clique para ativar o áudio
              </button>
            )}
          </>
        ) : (
          <div className="relative w-full h-full min-h-[320px] sm:min-h-[360px]">
            <SafeImage
              src={config.heroPortraitImage || IMAGES.ramonHelicoptero}
              alt="Treinador Ramon Pablo (BOPE) em operação com cão K9"
              fallbackTitle="Ramon Pablo K9"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setMuted(false);
                  setMode('player');
                }}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Assistir com Áudio
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer action bar */}
      <div className="px-4 py-3 border-t border-zinc-800 bg-[#101316] flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-zinc-400">
          {isLocked
            ? 'Vídeo fixado e protegido por senha — alteração bloqueada sem senha.'
            : customVideoUrl
              ? 'Vídeo MP4 ativo no Top Play. Clique em "Travar Senha" para fixar.'
              : muted
                ? 'Iniciado sem áudio — toque em "Ativar Áudio" ou fixe seu MP4 com senha.'
                : 'Áudio liberado no player incorporado.'}
        </span>
        <div className="flex items-center gap-3 shrink-0">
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
              Restaurar Facebook
            </button>
          )}
          <a
            href={effectiveFacebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
          >
            Assistir no Facebook
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
