import { useState } from 'react';
import { ArrowRight, Award } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  BREED_GALLERY,
  type BreedShowcaseItem,
  type TrainingPackage,
} from '../data/catalog';
import { FeaturedFacebookVideo } from './FeaturedFacebookVideo';
import { SafeImage } from './SafeImage';

interface BreedRailProps {
  onSelectBreedForRegistration: (breedName: string) => void;
  onPreviewCertificate: (pkg: TrainingPackage) => void;
}

type GroupFilter = 'Todas' | BreedShowcaseItem['group'];

const GROUPS: GroupFilter[] = [
  'Todas',
  'Guarda e Trabalho',
  'Família e Obediência',
  'Companhia Urbana',
];

export function BreedRail({
  onSelectBreedForRegistration,
  onPreviewCertificate,
}: BreedRailProps) {
  const { config, activePackages } = useSiteConfig();
  const [filter, setFilter] = useState<GroupFilter>('Todas');

  const visibleBreeds =
    filter === 'Todas'
      ? BREED_GALLERY
      : BREED_GALLERY.filter((item) => item.group === filter);

  const certPkg =
    activePackages.find((p) => p.highlighted) ??
    activePackages[activePackages.length - 1] ??
    activePackages[0];

  return (
    <div className="p-4 sm:p-5 space-y-5">
      {/* Compact Featured Facebook Video right inside the right scrollable rail */}
      <div>
        <div className="text-xs font-semibold text-zinc-500 mb-2">
          Vídeo em Destaque · Top Play Sincronizado
        </div>
        <FeaturedFacebookVideo />
      </div>

      {/* Certificate callout inside the panel */}
      {config.showCertificateButton && certPkg && (
        <div className="bg-white border border-zinc-200 rounded-xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Certificado em cada treino</span>
            </div>
            <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
              Emissão nominal em PNG e PDF ao concluir o protocolo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPreviewCertificate(certPkg)}
            className="px-3 py-1.5 text-xs font-semibold text-zinc-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver modelo
          </button>
        </div>
      )}

      {/* Scrollable Breed Gallery inside the side rail */}
      {config.showBreedGallery && (
      <div id="racas-rail" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-2xl font-bold text-zinc-900 leading-none">
            Galeria de Raças
          </h3>
          <span className="text-xs font-mono text-zinc-500 tabular-nums">
            {visibleBreeds.length} modelos
          </span>
        </div>

        <div className="flex flex-wrap gap-1 p-1 bg-zinc-200/70 rounded-lg">
          {GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setFilter(group)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === group
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {group === 'Todas'
                ? 'Todas'
                : group === 'Guarda e Trabalho'
                  ? 'Guarda'
                  : group === 'Família e Obediência'
                    ? 'Família'
                    : 'Urbano'}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {visibleBreeds.map((breed) => (
            <article
              key={breed.id}
              className="bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-zinc-300 transition-colors"
            >
              <div className="flex items-stretch">
                <div className="w-24 sm:w-28 shrink-0 bg-zinc-900">
                  <SafeImage
                    src={breed.image}
                    alt={breed.name}
                    fallbackTitle={breed.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-3 flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {breed.group} · {breed.energy}
                    </div>
                    <h4 className="font-display text-lg font-bold text-zinc-900 leading-tight mt-0.5 truncate">
                      {breed.name}
                    </h4>
                    <p className="text-xs text-zinc-600 mt-1 line-clamp-2 leading-relaxed">
                      {breed.focusTrack}
                    </p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-zinc-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onSelectBreedForRegistration(breed.name)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-700 cursor-pointer whitespace-nowrap"
                    >
                      Cadastrar raça
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}
