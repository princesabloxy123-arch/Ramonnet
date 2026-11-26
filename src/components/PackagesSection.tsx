import { Award, Check, Home, Stethoscope } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { formatBRL, type TrainingPackage } from '../data/catalog';

interface PackagesSectionProps {
  onSelectPackage: (pkg: TrainingPackage) => void;
  onPreviewCertificate: (pkg: TrainingPackage) => void;
}

export function PackagesSection({
  onSelectPackage,
  onPreviewCertificate,
}: PackagesSectionProps) {
  const { config, activePackages } = useSiteConfig();

  if (!config.showPackagesSection) {
    return null;
  }

  const visitPkg = activePackages.find((p) => p.id === 'avaliacao_lar') ?? null;
  const trainingOptions = activePackages.filter((p) => p.id !== 'avaliacao_lar');
  const certSamplePkg =
    trainingOptions.find((p) => p.highlighted) ??
    trainingOptions[trainingOptions.length - 1] ??
    activePackages[0];

  return (
    <section id="pacotes" className="py-8 sm:py-10 bg-[#0E1113]/85 text-zinc-100">
      <div className="px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-amber-400 mb-2">
              03. Visita de Análise no Lar (R$ 40) e Opções de Treinamento (R$ 100 a R$ 600)
            </p>
            <h2
              className="font-display text-4xl sm:text-5xl font-bold text-white leading-none mb-3"
              style={{ textWrap: 'balance' }}
            >
              Comece pela visita de análise ou escolha o valor ideal de treinamento
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              Agende a visita presencial de análise por{' '}
              <strong className="text-amber-400">
                {visitPkg ? formatBRL(visitPkg.priceCents) : 'R$ 40,00'}
              </strong>{' '}
              para o Ramon avaliar qual treinamento é melhor para o seu cão, ou escolha direto uma
              das faixas de treinamento (R$ 100, R$ 200, R$ 300, R$ 400 ou R$ 600).
            </p>
          </div>

          {config.showCertificateButton && certSamplePkg && (
            <button
              type="button"
              onClick={() => onPreviewCertificate(certSamplePkg)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-amber-300 bg-[#171C20] border border-amber-500/40 hover:border-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-400" />
              Ver Modelo do Certificado
            </button>
          )}
        </div>

        {/* Highlighted R$ 40 Home Analysis Visit Card */}
        {visitPkg && (
          <div className="mb-7 rounded-2xl p-6 sm:p-7 bg-gradient-to-r from-[#191F24] via-[#171C20] to-[#13171A] border-2 border-amber-500/75 shadow-lg">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400">
                  <Stethoscope className="w-4 h-4 shrink-0" />
                  <span>Passo Recomendado · Análise Presencial no Lar</span>
                </div>
                <h3 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                  {visitPkg.name}
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{visitPkg.subtitle}</p>
                <ul className="pt-2 space-y-1.5">
                  {visitPkg.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-zinc-200">
                      <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 shrink-0 bg-zinc-950/60 border border-zinc-800 rounded-xl p-5 min-w-[230px]">
                <div className="lg:text-right">
                  <div className="text-xs text-zinc-400">Valor da visita de análise</div>
                  <div className="font-mono text-4xl font-bold text-amber-400 tabular-nums mt-0.5">
                    {formatBRL(visitPkg.priceCents)}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-1">
                    Define o treino ideal (R$ 100 a R$ 600)
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPackage(visitPkg)}
                  className="w-full sm:w-auto lg:w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  Agendar Visita ({formatBRL(visitPkg.priceCents)})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Value Selector Strip (R$ 100, R$ 200, R$ 300, R$ 400, R$ 600) */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-zinc-400 mr-1">
            Opções de valor para treinamento:
          </span>
          {trainingOptions.map((pkg) => (
            <button
              key={`quick-${pkg.id}`}
              type="button"
              onClick={() => onSelectPackage(pkg)}
              className={`px-3 py-1.5 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                pkg.highlighted
                  ? 'bg-amber-500 text-zinc-950 border-amber-400 hover:bg-amber-400'
                  : 'bg-[#171C20] text-amber-300 border-zinc-700 hover:border-amber-500 hover:text-white'
              }`}
            >
              {formatBRL(pkg.priceCents)}
            </button>
          ))}
        </div>

        {/* Training Value Tier Cards (R$ 100, R$ 200, R$ 300, R$ 400, R$ 600) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {trainingOptions.map((pkg) => {
            const pixCents = Math.round(pkg.priceCents * 0.95);
            const installmentCents = Math.round(pkg.priceCents / Math.max(1, pkg.installments));

            return (
              <div
                key={pkg.id}
                className={`rounded-xl p-6 sm:p-7 flex flex-col border transition-colors ${
                  pkg.highlighted
                    ? 'bg-[#171C20] border-amber-500/60'
                    : 'bg-[#13171A] border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <div className="text-xs text-zinc-400 mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-amber-400">{pkg.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pkg.duration}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pkg.audience}</span>
                    </div>
                    <h3 className="font-display text-3xl font-bold text-white leading-tight">
                      {pkg.name}
                    </h3>
                    <p className="text-sm text-zinc-300 mt-1.5 leading-relaxed">
                      {pkg.subtitle}
                    </p>
                  </div>
                </div>

                {/* Pricing block */}
                <div className="py-4 my-2 border-y border-zinc-800/90 flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <div className="font-mono text-3xl font-semibold text-white tabular-nums">
                      {formatBRL(pkg.priceCents)}
                    </div>
                    {pkg.installments > 1 && (
                      <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
                        ou {pkg.installments}x de {formatBRL(installmentCents)} no cartão
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-zinc-400">À vista no PIX (5% OFF)</div>
                    <div className="font-mono text-base font-semibold text-amber-400 tabular-nums">
                      {formatBRL(pixCents)}
                    </div>
                  </div>
                </div>

                {/* Deliverables */}
                <ul className="space-y-2.5 my-4 flex-1">
                  {pkg.deliverables.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm text-zinc-200 leading-relaxed"
                    >
                      <Check className="w-4 h-4 text-amber-500 shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                  <li className="flex items-start gap-3 text-sm text-amber-300 font-medium leading-relaxed">
                    <Award className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
                    <span>
                      Certificado nominal oficial Ramon Pablo K9 entregue ao concluir o treinamento
                    </span>
                  </li>
                </ul>

                <div className="pt-4 border-t border-zinc-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-zinc-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Home className="w-4 h-4 text-amber-400 shrink-0" />
                      Visita no lar
                    </span>
                    {config.showCertificateButton && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => onPreviewCertificate(pkg)}
                          className="text-amber-400 hover:text-amber-300 font-medium cursor-pointer whitespace-nowrap"
                        >
                          Ver certificado
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg)}
                    className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pkg.highlighted
                        ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                        : 'bg-white text-zinc-950 hover:bg-zinc-200'
                    }`}
                  >
                    Escolher e Agendar Visita
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
