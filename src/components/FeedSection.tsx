import { useMemo, useState } from 'react';
import { OFFICIAL_FEED_SEED } from '../data/catalog';
import { useAuth } from '../context/AuthContext';
import type { FeedPostType } from '../types/models';
import { VideoEmbedCard } from './VideoEmbedCard';

interface FeedSectionProps {
  onSelectBreed: (breed: string) => void;
  onOpenAdmin?: () => void;
}

type FeedFilter = 'all' | FeedPostType;

export function FeedSection({ onSelectBreed, onOpenAdmin }: FeedSectionProps) {
  const { feedPosts, feedLoaded, isAdmin } = useAuth();
  const [filter, setFilter] = useState<FeedFilter>('all');

  const combinedPosts = useMemo(() => {
    // Firestore posts published by Ramon appear first, followed by official Facebook videos & verified cases
    const existingUrls = new Set(
      feedPosts.map((p) => p.videoUrl.trim()).filter(Boolean)
    );
    const seedFiltered = OFFICIAL_FEED_SEED.filter(
      (seed) => !seed.videoUrl || !existingUrls.has(seed.videoUrl.trim())
    );
    return [...feedPosts, ...seedFiltered];
  }, [feedPosts]);

  const filteredPosts = useMemo(() => {
    if (filter === 'all') return combinedPosts;
    return combinedPosts.filter((p) => p.type === filter);
  }, [combinedPosts, filter]);

  const trainingCount = combinedPosts.filter((p) => p.type === 'training_video').length;
  const reviewCount = combinedPosts.filter((p) => p.type === 'client_review').length;

  return (
    <section id="feed" className="py-8 sm:py-10 bg-white/75">
      <div className="px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-amber-800 mb-2">
              01. Feed Oficial — Treinador e Clientes
            </p>
            <h2
              className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 leading-none mb-4"
              style={{ textWrap: 'balance' }}
            >
              Treinos em campo do Ramon Pablo e evolução real dos alunos
            </h2>
            <p className="text-base text-zinc-600 leading-relaxed">
              Acompanhe os vídeos reais de condução e obediência publicados pelo policial do BOPE
              Ramon Pablo e os depoimentos de clientes satisfeitos após o fechamento do pacote.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
            <div
              role="tablist"
              aria-label="Filtrar publicações do feed"
              className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'all'}
                onClick={() => setFilter('all')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'all'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Todos ({combinedPosts.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'training_video'}
                onClick={() => setFilter('training_video')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'training_video'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Treinos do Ramon ({trainingCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === 'client_review'}
                onClick={() => setFilter('client_review')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === 'client_review'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Clientes Satisfeitos ({reviewCount})
              </button>
            </div>

            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Publicar no Feed
              </button>
            )}
          </div>
        </div>

        {!feedLoaded && (
          <div className="mb-6 text-xs text-zinc-500">
            Sincronizando novas publicações do treinador...
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredPosts.map((post) => (
            <VideoEmbedCard
              key={post.id}
              post={post}
              onSelectBreed={onSelectBreed}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
