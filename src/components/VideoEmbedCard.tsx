import { useState } from 'react';
import { ExternalLink, Play, Star, X } from 'lucide-react';
import type { FeedPost } from '../types/models';
import { SafeImage } from './SafeImage';

interface VideoEmbedCardProps {
  post: FeedPost;
  onSelectBreed?: (breed: string) => void;
}

function getEmbedUrl(url: string): { src: string; kind: 'facebook_video' | 'facebook_post' | 'youtube' | 'external' } {
  const clean = url.trim();
  if (!clean) {
    return { src: '', kind: 'external' };
  }

  // YouTube
  const ytMatch = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/
  );
  if (ytMatch) {
    return {
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`,
      kind: 'youtube',
    };
  }

  // Facebook Reels / Videos
  if (clean.includes('facebook.com/share/r/') || clean.includes('facebook.com/reel') || clean.includes('/videos/')) {
    return {
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(clean)}&show_text=false&autoplay=true&t=0`,
      kind: 'facebook_video',
    };
  }

  // Facebook Post / Photo share
  if (clean.includes('facebook.com/share/p/') || clean.includes('facebook.com/')) {
    return {
      src: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(clean)}&show_text=true&width=500`,
      kind: 'facebook_post',
    };
  }

  return { src: '', kind: 'external' };
}

function formatDateLabel(post: FeedPost): string {
  if (post.publishedLabel) return post.publishedLabel;
  if (post.createdAt?.toDate) {
    return post.createdAt.toDate().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return 'Publicado pelo treinador';
}

export function VideoEmbedCard({ post, onSelectBreed }: VideoEmbedCardProps) {
  const isInitialAutoplayReel = post.videoUrl.includes('1BNxpzEtZo');
  const [playerOpen, setPlayerOpen] = useState(isInitialAutoplayReel);
  const embed = getEmbedUrl(post.videoUrl);
  const hasVideoLink = Boolean(post.videoUrl && post.videoUrl.startsWith('http'));
  const isReview = post.type === 'client_review';

  return (
    <article className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-colors hover:border-zinc-300">
      {/* Media frame */}
      <div className="relative aspect-[16/10] bg-zinc-950 overflow-hidden">
        {playerOpen && embed.src ? (
          <div className="relative w-full h-full bg-zinc-950">
            <iframe
              src={embed.src}
              title={post.title}
              className="w-full h-full border-0"
              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
              allowFullScreen
            />
            <button
              type="button"
              onClick={() => setPlayerOpen(false)}
              aria-label="Fechar player incorporado"
              className="absolute top-3 right-3 w-9 h-9 rounded-lg bg-zinc-950/90 text-white border border-zinc-700 flex items-center justify-center hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <SafeImage
              src={post.coverImage}
              alt={`${post.title} — ${post.dogBreed}`}
              fallbackTitle={post.dogBreed}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

            {hasVideoLink && (
              <div className="absolute inset-0 flex items-center justify-center">
                {embed.src ? (
                  <button
                    type="button"
                    onClick={() => setPlayerOpen(true)}
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-lg bg-zinc-950/85 hover:bg-amber-600 text-white border border-white/20 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Reproduzir no App
                  </button>
                ) : (
                  <a
                    href={post.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-lg bg-zinc-950/85 hover:bg-amber-600 text-white border border-white/20 text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Assistir Vídeo
                  </a>
                )}
              </div>
            )}

            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
              <div className="text-xs text-zinc-200 font-medium truncate">
                <span>{isReview ? 'Cliente Satisfeito' : 'Treino Ramon Pablo (BOPE)'}</span>
                <span aria-hidden="true" className="mx-1.5 text-zinc-400">
                  ·
                </span>
                <span>{post.dogBreed}</span>
              </div>
              {isReview && (
                <div className="flex items-center gap-1 text-amber-400 shrink-0" aria-label={`Nota ${post.rating} de 5`}>
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span className="font-mono text-xs font-semibold tabular-nums text-white">
                    {post.rating.toFixed(1)}
                  </span>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Editorial content */}
      <div className="p-6 flex-1 flex flex-col">
        <div className="text-xs text-zinc-500 mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-amber-800">{post.discipline}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDateLabel(post)}</span>
        </div>

        <h3 className="font-display text-2xl font-bold text-zinc-900 leading-tight mb-2.5">
          {post.title}
        </h3>

        <p className="text-sm text-zinc-600 leading-relaxed mb-4 flex-1">
          {post.description}
        </p>

        {post.outcomeSummary && (
          <div className="pt-3.5 mt-auto border-t border-zinc-100 text-xs text-zinc-700 leading-relaxed mb-4">
            <span className="font-semibold text-zinc-900">Resultado: </span>
            {post.outcomeSummary}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-100">
          {isReview && post.clientName ? (
            <div className="text-xs text-zinc-600">
              <span className="font-semibold text-zinc-900">{post.clientName}</span>
              {post.dogName && (
                <>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span>Cão: {post.dogName}</span>
                </>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onSelectBreed?.(post.dogBreed)}
              className="text-xs font-semibold text-zinc-700 hover:text-amber-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Treinar minha raça
            </button>
          )}

          {hasVideoLink && (
            <a
              href={post.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:text-amber-700 transition-colors whitespace-nowrap"
            >
              <span>Abrir no Facebook</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
