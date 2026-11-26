import { useState } from 'react';
import { Award, Download, Home, Printer, ShieldCheck, X } from 'lucide-react';
import type { OrderStatus } from '../types/models';

export interface CertificateData {
  protocolCode: string;
  clientName: string;
  dogName: string;
  dogBreed: string;
  packageName: string;
  issuedDate: string;
  status: OrderStatus | 'modelo';
}

interface TrainingCertificateModalProps {
  open: boolean;
  data: CertificateData | null;
  onClose: () => void;
  onReturnHome: () => void;
}

export function TrainingCertificateModal({
  open,
  data,
  onClose,
  onReturnHome,
}: TrainingCertificateModalProps) {
  const [downloading, setDownloading] = useState(false);

  if (!open || !data) return null;

  const isOfficial = data.status === 'concluido';
  const isModel = data.status === 'modelo';

  const handleDownloadPng = () => {
    setDownloading(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1130;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background parchment / obsidian border
      ctx.fillStyle = '#0E1113';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#FAF8F3';
      ctx.fillRect(44, 44, canvas.width - 88, canvas.height - 88);

      // Gold double frame
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 5;
      ctx.strokeRect(68, 68, canvas.width - 136, canvas.height - 136);

      ctx.strokeStyle = '#D4D4D8';
      ctx.lineWidth = 2;
      ctx.strokeRect(84, 84, canvas.width - 168, canvas.height - 168);

      // Top header
      ctx.fillStyle = '#B45309';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RAMON PABLO K9  ·  ADESTRAMENTO TÁTICO E COMPORTAMENTAL', canvas.width / 2, 165);

      ctx.fillStyle = '#18181B';
      ctx.font = '700 72px "Barlow Condensed", sans-serif';
      ctx.fillText('CERTIFICADO DE CONCLUSÃO', canvas.width / 2, 255);

      ctx.fillStyle = '#52525B';
      ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Certificamos oficialmente para os devidos fins que o cão', canvas.width / 2, 340);

      // Dog Name & Breed
      ctx.fillStyle = '#09090B';
      ctx.font = '700 66px "Barlow Condensed", sans-serif';
      ctx.fillText(data.dogName.toUpperCase(), canvas.width / 2, 430);

      ctx.fillStyle = '#B45309';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Raça: ${data.dogBreed}`, canvas.width / 2, 480);

      // Owner & Program
      ctx.fillStyle = '#3F3F46';
      ctx.font = '400 25px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Sob condução e responsabilidade do tutor ${data.clientName},`, canvas.width / 2, 555);
      ctx.fillText('concluiu com aproveitamento o programa de adestramento:', canvas.width / 2, 598);

      ctx.fillStyle = '#18181B';
      ctx.font = '700 44px "Barlow Condensed", sans-serif';
      ctx.fillText(data.packageName, canvas.width / 2, 675);

      // Divider
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(280, 740);
      ctx.lineTo(canvas.width - 280, 740);
      ctx.stroke();

      // Status note if preview
      if (!isOfficial) {
        ctx.fillStyle = '#B45309';
        ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          isModel
            ? 'MODELO ILUSTRATIVO — EMITIDO AUTOMATICAMENTE AO FINAL DE CADA TREINAMENTO'
            : 'PRÉVIA EM ANDAMENTO — VALIDAÇÃO DEFINITIVA NA CONCLUSÃO DO PACOTE',
          canvas.width / 2,
          792
        );
      }

      // Signature block left: Trainer
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(220, 915);
      ctx.lineTo(660, 915);
      ctx.stroke();

      ctx.fillStyle = '#18181B';
      ctx.font = '700 28px "Barlow Condensed", sans-serif';
      ctx.fillText('RAMON PABLO', 440, 955);
      ctx.fillStyle = '#52525B';
      ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Policial do BOPE · Treinador K9 Responsável', 440, 988);

      // Signature block right: Registry & Date
      ctx.strokeStyle = '#18181B';
      ctx.beginPath();
      ctx.moveTo(canvas.width - 660, 915);
      ctx.lineTo(canvas.width - 220, 915);
      ctx.stroke();

      ctx.fillStyle = '#18181B';
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(`REGISTRO ${data.protocolCode}`, canvas.width - 440, 955);
      ctx.fillStyle = '#52525B';
      ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Emissão: ${data.issuedDate}`, canvas.width - 440, 988);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificado-ramon-pablo-k9-${data.dogName.toLowerCase().replace(/\s+/g, '-')}.png`;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs overflow-y-auto"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-4xl my-6 overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="print:hidden px-6 py-4 bg-[#0E1113] text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 id="cert-modal-title" className="font-display text-2xl font-bold leading-none">
                Certificado de Treinamento K9
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {isOfficial
                  ? 'Certificado oficial validado pelo treinador Ramon Pablo'
                  : isModel
                    ? 'Modelo oficial entregue ao concluir qualquer pacote de treinamento'
                    : 'Prévia personalizada — validação final liberada na conclusão do pacote'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onReturnHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-100 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 text-amber-400" />
              Voltar ao Início
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Gerando...' : 'Baixar PNG'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar certificado"
              className="w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Certificate preview canvas */}
        <div className="p-4 sm:p-8 bg-zinc-100">
          <div className="bg-[#0E1113] p-3 sm:p-4 rounded-xl">
            <div className="bg-[#FAF8F3] border-2 border-amber-700 rounded-lg p-6 sm:p-10 text-center relative">
              <div className="border border-zinc-300 rounded-md p-6 sm:p-10 space-y-5">
                <div className="text-xs font-semibold text-amber-800 tracking-wide">
                  Ramon Pablo K9 · Adestramento Tático e Comportamental
                </div>

                <h3 className="font-display text-4xl sm:text-5xl font-bold text-zinc-950 leading-none">
                  Certificado de Conclusão
                </h3>

                <p className="text-sm text-zinc-600 max-w-xl mx-auto leading-relaxed">
                  Certificamos para os devidos fins que o cão abaixo identificado, sob
                  responsabilidade do tutor <strong className="text-zinc-900">{data.clientName}</strong>,
                  concluiu com aproveitamento o programa técnico de adestramento canino:
                </p>

                <div className="py-4 border-y border-zinc-200 space-y-1.5">
                  <div className="font-display text-4xl sm:text-5xl font-bold text-zinc-950">
                    {data.dogName}
                  </div>
                  <div className="text-sm font-semibold text-amber-800">
                    Raça: {data.dogBreed}
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-zinc-800 pt-2">
                    {data.packageName}
                  </div>
                </div>

                {!isOfficial && (
                  <div className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg py-2 px-4 inline-block">
                    {isModel
                      ? 'Modelo oficial — cada treinamento concluído gera certificado nominal personalizado'
                      : 'Prévia do seu certificado — a validação definitiva é liberada pelo treinador ao concluir o pacote'}
                  </div>
                )}

                <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-8 items-end max-w-2xl mx-auto">
                  <div className="pt-4 border-t border-zinc-400">
                    <div className="font-display text-xl font-bold text-zinc-900">
                      Ramon Pablo
                    </div>
                    <div className="text-xs text-zinc-600">
                      Policial do BOPE · Treinador K9 Responsável
                    </div>
                  </div>
                  <div className="pt-4 border-t border-zinc-400">
                    <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                      <ShieldCheck className="w-4 h-4 text-amber-700" />
                      {data.protocolCode}
                    </div>
                    <div className="text-xs text-zinc-600">
                      Data de emissão: {data.issuedDate}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Bottom return action bar */}
        <div className="print:hidden px-6 py-4 bg-white border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-zinc-500">
            Registro {data.protocolCode} · Emissão {data.issuedDate}
          </span>
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            Voltar ao Início (Tela Principal)
          </button>
        </div>
      </div>
    </div>
  );
}
