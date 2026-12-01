import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
  type Messaging,
} from 'firebase/messaging';
import { app } from './firebase';
import type { FcmPlatform, NotificationPermissionState } from '../types/models';

export interface FcmRegistrationResult {
  permission: NotificationPermissionState;
  token: string;
  platform: FcmPlatform;
  detailMessage: string;
}

let cachedMessaging: Messaging | null = null;
let cachedSwRegistration: ServiceWorkerRegistration | null = null;

export function getBrowserNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'default';
}

export async function getMessagingInstance(): Promise<Messaging | null> {
  if (cachedMessaging) return cachedMessaging;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    cachedMessaging = getMessaging(app);
    return cachedMessaging;
  } catch {
    return null;
  }
}

export async function ensureFcmServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (cachedSwRegistration) return cachedSwRegistration;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/firebase-cloud-messaging-push-scope',
    });
    cachedSwRegistration = registration;
    return registration;
  } catch {
    return null;
  }
}

/**
 * Requests browser push permission, registers the Firebase Cloud Messaging
 * Service Worker, and obtains the FCM registration token when VAPID is configured.
 */
export async function requestFcmNotificationAccess(): Promise<FcmRegistrationResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      permission: 'unsupported',
      token: '',
      platform: 'web_browser',
      detailMessage:
        'Este navegador não suporta notificações do sistema. Você continuará recebendo avisos ao vivo dentro do painel.',
    };
  }

  let permission: NotificationPermissionState = getBrowserNotificationPermission();
  if (permission === 'default') {
    try {
      const requested = await Notification.requestPermission();
      permission =
        requested === 'granted' || requested === 'denied' ? requested : 'default';
    } catch {
      permission = getBrowserNotificationPermission();
    }
  }

  if (permission === 'denied') {
    return {
      permission: 'denied',
      token: '',
      platform: 'web_browser',
      detailMessage:
        'As notificações foram bloqueadas no navegador. Libere a permissão nas configurações do site para receber alertas push.',
    };
  }

  if (permission !== 'granted') {
    return {
      permission,
      token: '',
      platform: 'web_browser',
      detailMessage:
        'Permissão pendente. Aceite o aviso do navegador para ativar as notificações em tempo real.',
    };
  }

  const swRegistration = await ensureFcmServiceWorker();
  const messaging = await getMessagingInstance();
  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();

  if (messaging && swRegistration) {
    try {
      const token = await getToken(messaging, {
        ...(vapidKey ? { vapidKey } : {}),
        serviceWorkerRegistration: swRegistration,
      });
      if (token) {
        return {
          permission: 'granted',
          token,
          platform: 'web_fcm',
          detailMessage:
            'Firebase Cloud Messaging ativo! Seu dispositivo está registrado para receber avisos de novos treinos e status da visita.',
        };
      }
    } catch {
      // Falls back cleanly to Service Worker + Firestore real-time browser notifications
      // when VITE_FIREBASE_VAPID_KEY is not yet configured in the environment.
    }
  }

  return {
    permission: 'granted',
    token: '',
    platform: 'web_browser',
    detailMessage:
      'Notificações do navegador e avisos em tempo real ativados! Para push em segundo plano com o site fechado, configure VITE_FIREBASE_VAPID_KEY no projeto Firebase.',
  };
}

/**
 * Subscribes to foreground Firebase Cloud Messaging payloads.
 */
export async function subscribeForegroundFcm(
  handler: (payload: MessagePayload) => void
): Promise<() => void> {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};
  try {
    return onMessage(messaging, handler);
  } catch {
    return () => {};
  }
}

/**
 * Displays a native OS/browser notification using the active FCM Service Worker
 * when available, falling back to the standard Notification constructor.
 */
export async function dispatchBrowserSystemNotification(params: {
  title: string;
  body: string;
  tag: string;
  url?: string;
}): Promise<void> {
  if (getBrowserNotificationPermission() !== 'granted') return;

  const options: NotificationOptions = {
    body: params.body,
    icon: '/assets/aistudio/FB_IMG_1795444847091_f8834b5c.jpg',
    badge: '/assets/aistudio/FB_IMG_1795444853181_cbbba68a.jpg',
    tag: params.tag,
    data: { url: params.url || '/' },
  };

  try {
    const swReg = await ensureFcmServiceWorker();
    if (swReg && 'showNotification' in swReg) {
      await swReg.showNotification(params.title, options);
      return;
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(params.title, options);
  } catch {
    // Some embedded iframes restrict direct Notification construction
  }
}
