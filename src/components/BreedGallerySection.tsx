import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BREED_GALLERY, type BreedShowcaseItem } from '../data/catalog';
import { SafeImage } from './SafeImage';

interface BreedGallerySectionProps {
  onSelectBreedForRegistration: (breedName: string) => void;
}

type GroupFilter = 'Todas' | BreedShowcaseItem['group'];

const GROUPS: GroupFilter[] = [
  'Todas',
  'Guarda e Trabalho',
  'Família e Obediência',
  'Companhia Urbana',
];

export function BreedGallerySection({
  onSelectBreedForRegistration,
}: BreedGallerySectionProps) {
  const [filter, setFilter] = useState<GroupFilter>('Todas');

  const visibleBreeds =
    filter === 'Todas'
      ? BREED_GALLERY
      : BREED_GALLERY.filter((item) => item.group === filter);

  return (
    <section id="racas" className="py-10 sm:py-12 bg-[#F7F7F5]/75 border-t border-zinc-200/80">
      <div className="px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-amber-800 mb-2">
              02. Galeria de Raças e Perfis Comportamentais
            </p>
            <h2
              className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 leading-none mb-4"
              style={{ textWrap: 'balance' }}
            >
              Cada raça exige leitura técnica e condução específica
            </h2>
            <p className="text-base text-zinc-600 leading-relaxed">
              Do Pastor Belga Malinois em guarda operacional ao Spitz em rotina de apartamento,
              adaptamos o protocolo à genética, idade e ambiente real da sua casa.
            </p>
          </div>

          {/* Functional interactive filter controls */}
          <div
            role="tablist"
            aria-label="Filtrar galeria por categoria de raça"
            className="flex flex-wrap items-center gap-1 p-1 bg-zinc-200/70 rounded-lg self-start lg:self-auto"
          >
            {GROUPS.map((group) => (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={filter === group}
                onClick={() => setFilter(group)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === group
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {group}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleBreeds.map((breed) => (
            <article
              key={breed.id}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col hover:border-zinc-300 transition-colors"
            >
              <div className="aspect-[4/3] bg-zinc-900 overflow-hidden">
                <SafeImage
                  src={breed.image}
                  alt={`${breed.name} em adestramento — Ramon Pablo K9`}
                  fallbackTitle={breed.name}
                  className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                />
              </div>

              <div className="p-6 flex-1 flex flex-col">
                <div className="text-xs text-zinc-500 mb-2 flex items-center gap-2">
                  <span>{breed.group}</span>
                  <span aria-hidden="true">·</span>
                  <span>{breed.energy}</span>
                </div>

                <h3 className="font-display text-2xl font-bold text-zinc-900 mb-2">
                  {breed.name}
                </h3>

                <p className="text-sm text-zinc-600 leading-relaxed mb-4 flex-1">
                  {breed.summary}
                </p>

                <div className="pt-4 border-t border-zinc-100 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-zinc-700 truncate">
                    {breed.focusTrack}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectBreedForRegistration(breed.name)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:text-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Cadastrar raça
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
