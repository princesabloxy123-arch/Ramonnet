import { ArrowRight, CalendarCheck, Video, X } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import type { AppNotification } from '../types/models';

interface NotificationToastProps {
  onSelectNotification: (notif: AppNotification) => void;
}

export function NotificationToast({ onSelectNotification }: NotificationToastProps) {
  const { activeToast, dismissToast, markAllAsRead } = useNotifications();

  if (!activeToast) return null;

  const isVisit = activeToast.type === 'visit_status_update';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 w-[calc(100vw-2rem)] sm:w-[360px] bg-[#0E1113] text-white border border-amber-500/80 rounded-xl shadow-2xl p-4"
    >
      <div className="flex items-start gap-3">
        <span
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isVisit ? 'bg-emerald-700 text-white' : 'bg-amber-500 text-zinc-950'
          }`}
        >
          {isVisit ? <CalendarCheck className="w-4 h-4" /> : <Video className="w-4 h-4" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-400">
              {isVisit ? 'Status da Visita Atualizado' : 'Novo Treino Publicado'}
            </span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Fechar notificação"
              className="p-0.5 text-zinc-400 hover:text-white rounded cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-sm font-semibold text-white mt-0.5 leading-snug">
            {activeToast.title}
          </div>
          <p className="text-xs text-zinc-300 mt-1 leading-relaxed line-clamp-2">
            {activeToast.body}
          </p>

          <button
            type="button"
            onClick={() => {
              markAllAsRead();
              onSelectNotification(activeToast);
              dismissToast();
            }}
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isVisit ? 'Ver minha visita agendada' : 'Abrir treino no Feed'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
