import { useEffect } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarCheck,
  CheckCheck,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import type { AppNotification } from '../types/models';

interface NotificationCenterDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

function formatNotifTime(notif: AppNotification): string {
  if (!notif.createdAt?.toDate) return 'Agora';
  const date = notif.createdAt.toDate();
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationCenterDrawer({
  open,
  onClose,
  onSelectNotification,
}: NotificationCenterDrawerProps) {
  const { user, signInWithGoogle, signingIn } = useAuth();
  const {
    permission,
    subscription,
    notifyNewTrainings,
    notifyVisitStatus,
    notifications,
    unreadCount,
    enabling,
    savingPrefs,
    statusMessage,
    enableNotifications,
    updatePreferences,
    markAllAsRead,
  } = useNotifications();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isGranted = permission === 'granted';
  const hasFcmToken = Boolean(subscription?.token);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white text-zinc-900 h-full shadow-2xl border-l border-zinc-200 flex flex-col">
        {/* Top bar */}
        <div className="px-5 py-4 bg-[#0E1113] text-white border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="notif-drawer-title" className="font-display text-2xl font-bold leading-none">
                Avisos K9 (FCM)
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                Novos treinos e atualizações da visita agendada
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar central de avisos"
            className="w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* FCM Push activation & preferences */}
        <div className="p-5 bg-[#F7F7F5] border-b border-zinc-200 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-zinc-900">
                Firebase Cloud Messaging
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed">
                {isGranted
                  ? hasFcmToken
                    ? 'Push FCM registrado neste dispositivo. Você receberá alertas em tempo real.'
                    : 'Notificações do navegador liberadas e conectadas em tempo real.'
                  : permission === 'denied'
                    ? 'Permissão bloqueada no navegador. Libere nas configurações do site.'
                    : 'Ative os alertas para ser avisado assim que Ramon publicar um novo treino ou atualizar sua visita.'}
              </p>
            </div>

            {isGranted ? (
              <span className="text-[11px] font-semibold text-emerald-800 shrink-0 whitespace-nowrap">
                {hasFcmToken ? 'FCM Ativo' : 'Ativado'}
              </span>
            ) : (
              <button
                type="button"
                disabled={enabling || permission === 'denied'}
                onClick={() => void enableNotifications()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5" />
                {enabling ? 'Ativando...' : 'Ativar Avisos'}
              </button>
            )}
          </div>

          {statusMessage && (
            <div
              role="status"
              className="p-3 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-700 leading-relaxed"
            >
              {statusMessage}
            </div>
          )}

          {!user && (
            <div className="p-3 rounded-lg bg-white border border-zinc-200 flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-600">
                Entre com Google para salvar seu token FCM e receber avisos da sua visita.
              </span>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {signingIn ? 'Entrando...' : 'Entrar'}
              </button>
            </div>
          )}

          {/* Category toggles */}
          <div className="grid grid-cols-1 gap-2 pt-1">
            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white border border-zinc-200 rounded-lg cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0">
                <Video className="w-4 h-4 text-amber-800 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900">
                    Novos treinos postados
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    Vídeos e casos novos publicados no Feed
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                disabled={savingPrefs}
                checked={notifyNewTrainings}
                onChange={(e) =>
                  void updatePreferences({ notifyNewTrainings: e.target.checked })
                }
                className="w-4 h-4 accent-amber-700 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white border border-zinc-200 rounded-lg cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0">
                <CalendarCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900">
                    Status da visita agendada
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    Confirmação, análise concluída e certificado
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                disabled={savingPrefs}
                checked={notifyVisitStatus}
                onChange={(e) =>
                  void updatePreferences({ notifyVisitStatus: e.target.checked })
                }
                className="w-4 h-4 accent-amber-700 cursor-pointer shrink-0"
              />
            </label>
          </div>
        </div>

        {/* Recent notifications header */}
        <div className="px-5 py-3 border-b border-zinc-200 flex items-center justify-between gap-2 bg-white">
          <span className="text-xs font-semibold text-zinc-700">
            Histórico de Avisos ({notifications.length})
          </span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-700 cursor-pointer whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Marcar lidas
            </button>
          )}
        </div>

        {/* Scrollable notifications list */}
        <div className="flex-1 overflow-y-auto k9-scroll p-4 space-y-2.5 bg-white">
          {notifications.length === 0 ? (
            <div className="py-14 text-center px-4">
              <BellOff className="w-7 h-7 text-zinc-300 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-zinc-700">
                Nenhum aviso recebido ainda
              </p>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                Quando Ramon Pablo postar um novo treino ou atualizar o status da sua visita
                domiciliar, o aviso aparecerá aqui e no seu dispositivo.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const isVisit = notif.type === 'visit_status_update';
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => {
                    markAllAsRead();
                    onSelectNotification(notif);
                    onClose();
                  }}
                  className="w-full text-left p-3.5 rounded-xl border border-zinc-200 hover:border-amber-500/70 bg-[#FAFAF9] hover:bg-amber-50/30 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isVisit
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {isVisit ? (
                        <CalendarCheck className="w-4 h-4" />
                      ) : (
                        <Video className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                        <span className="font-semibold text-zinc-700 truncate">
                          {isVisit ? 'Visita Agendada' : 'Novo Treino'}
                          {notif.statusLabel ? ` · ${notif.statusLabel}` : ''}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatNotifTime(notif)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-zinc-900 mt-0.5 leading-snug">
                        {notif.title}
                      </div>
                      <p className="text-xs text-zinc-600 mt-1 leading-relaxed line-clamp-2">
                        {notif.body}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
