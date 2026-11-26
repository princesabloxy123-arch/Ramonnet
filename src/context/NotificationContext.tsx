import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import {
  dispatchBrowserSystemNotification,
  getBrowserNotificationPermission,
  requestFcmNotificationAccess,
  subscribeForegroundFcm,
} from '../lib/fcm';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FIELD_LIMITS,
  sanitizeStr,
  type AppNotification,
  type FcmPlatform,
  type FcmSubscription,
  type NotificationPermissionState,
} from '../types/models';

const PREFS_STORAGE_KEY = 'ramon_k9_notif_prefs_v1';
const LAST_READ_STORAGE_KEY = 'ramon_k9_notif_last_read_v1';

interface LocalNotifPrefs {
  notifyNewTrainings: boolean;
  notifyVisitStatus: boolean;
}

function readLocalPrefs(): LocalNotifPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { notifyNewTrainings: true, notifyVisitStatus: true };
    const parsed = JSON.parse(raw) as Partial<LocalNotifPrefs>;
    return {
      notifyNewTrainings: parsed.notifyNewTrainings ?? true,
      notifyVisitStatus: parsed.notifyVisitStatus ?? true,
    };
  } catch {
    return { notifyNewTrainings: true, notifyVisitStatus: true };
  }
}

function readLastReadMs(uid?: string | null): number {
  try {
    const key = `${LAST_READ_STORAGE_KEY}_${uid || 'guest'}`;
    const raw = localStorage.getItem(key);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeLastReadMs(ms: number, uid?: string | null): void {
  try {
    const key = `${LAST_READ_STORAGE_KEY}_${uid || 'guest'}`;
    localStorage.setItem(key, String(ms));
  } catch {
    // Ignore storage quota errors
  }
}

function sortNotificationsDesc(items: AppNotification[]): AppNotification[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
    const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
    return bMs - aMs;
  });
}

interface NotificationContextValue {
  permission: NotificationPermissionState;
  subscription: FcmSubscription | null;
  notifyNewTrainings: boolean;
  notifyVisitStatus: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  activeToast: AppNotification | null;
  enabling: boolean;
  savingPrefs: boolean;
  statusMessage: string | null;
  enableNotifications: () => Promise<void>;
  updatePreferences: (prefs: Partial<LocalNotifPrefs>) => Promise<void>;
  markAllAsRead: () => void;
  dismissToast: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();

  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getBrowserNotificationPermission()
  );
  const [subscription, setSubscription] = useState<FcmSubscription | null>(null);
  const [localPrefs, setLocalPrefs] = useState<LocalNotifPrefs>(() => readLocalPrefs());
  const [broadcastNotifs, setBroadcastNotifs] = useState<AppNotification[]>([]);
  const [personalNotifs, setPersonalNotifs] = useState<AppNotification[]>([]);
  const [lastReadAtMs, setLastReadAtMs] = useState<number>(() => readLastReadMs(null));
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);
  const [enabling, setEnabling] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const seenBroadcastIdsRef = useRef<Set<string>>(new Set());
  const initialBroadcastLoadedRef = useRef(false);
  const seenPersonalIdsRef = useRef<Set<string>>(new Set());
  const initialPersonalLoadedRef = useRef(false);
  const prefsRef = useRef<LocalNotifPrefs>(localPrefs);
  const toastTimerRef = useRef<number | null>(null);

  const notifyNewTrainings = subscription?.notifyNewTrainings ?? localPrefs.notifyNewTrainings;
  const notifyVisitStatus = subscription?.notifyVisitStatus ?? localPrefs.notifyVisitStatus;

  useEffect(() => {
    prefsRef.current = { notifyNewTrainings, notifyVisitStatus };
  }, [notifyNewTrainings, notifyVisitStatus]);

  useEffect(() => {
    setLastReadAtMs(readLastReadMs(user?.uid));
  }, [user?.uid]);

  const triggerIncomingAlert = useCallback((notif: AppNotification) => {
    const wantsAlert =
      notif.type === 'new_training'
        ? prefsRef.current.notifyNewTrainings
        : prefsRef.current.notifyVisitStatus;

    if (!wantsAlert) return;

    setActiveToast(notif);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToast((current) => (current?.id === notif.id ? null : current));
    }, 9000);

    void dispatchBrowserSystemNotification({
      title: notif.title,
      body: notif.body,
      tag: `k9-${notif.type}-${notif.id}`,
      url: '/',
    });
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // 1. Subscribe to foreground Firebase Cloud Messaging payloads
  useEffect(() => {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    void subscribeForegroundFcm((payload) => {
      if (cancelled) return;
      const title =
        payload.notification?.title ||
        payload.data?.title ||
        'Ramon Pablo K9 · Nova Notificação';
      const body =
        payload.notification?.body ||
        payload.data?.body ||
        'Você recebeu uma atualização do Treinador Ramon Pablo.';
      const rawType = payload.data?.type;
      const notifType =
        rawType === 'visit_status_update' ? 'visit_status_update' : 'new_training';

      triggerIncomingAlert({
        id: payload.messageId || `fcm-${Date.now()}`,
        createdBy: 'fcm',
        type: notifType,
        audience: notifType === 'visit_status_update' ? 'user' : 'all',
        targetUserId: user?.uid || '',
        relatedId: payload.data?.relatedId || '',
        title,
        body,
        statusLabel: payload.data?.statusLabel || '',
        createdAt: null,
        updatedAt: null,
      });
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unsub = fn;
      }
    });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [triggerIncomingAlert, user?.uid]);

  // 2. Listen to authenticated user's own /fcm_subscriptions/{uid} document
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setSubscription(null);
      return;
    }

    const subRef = doc(db, 'fcm_subscriptions', user.uid);
    const unsub = onSnapshot(
      subRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as FcmSubscription;
          setSubscription(data);
        } else {
          setSubscription(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `fcm_subscriptions/${user.uid}`);
      }
    );
    return () => unsub();
  }, [authReady, user]);

  // 3. Listen to broadcast training notifications (where audience == 'all')
  useEffect(() => {
    if (!authReady) return;

    const q = query(
      collection(db, 'notifications'),
      where('audience', '==', 'all')
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: AppNotification[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));

        if (!initialBroadcastLoadedRef.current) {
          list.forEach((n) => seenBroadcastIdsRef.current.add(n.id));
          initialBroadcastLoadedRef.current = true;
        } else {
          list.forEach((n) => {
            if (!seenBroadcastIdsRef.current.has(n.id)) {
              seenBroadcastIdsRef.current.add(n.id);
              triggerIncomingAlert(n);
            }
          });
        }

        setBroadcastNotifs(sortNotificationsDesc(list));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    return () => unsub();
  }, [authReady, triggerIncomingAlert]);

  // 4. Listen to personal visit-status notifications (where targetUserId == user.uid)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPersonalNotifs([]);
      seenPersonalIdsRef.current.clear();
      initialPersonalLoadedRef.current = false;
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('targetUserId', '==', user.uid)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: AppNotification[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));

        if (!initialPersonalLoadedRef.current) {
          list.forEach((n) => seenPersonalIdsRef.current.add(n.id));
          initialPersonalLoadedRef.current = true;
        } else {
          list.forEach((n) => {
            if (!seenPersonalIdsRef.current.has(n.id)) {
              seenPersonalIdsRef.current.add(n.id);
              triggerIncomingAlert(n);
            }
          });
        }

        setPersonalNotifs(sortNotificationsDesc(list));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );

    return () => unsub();
  }, [authReady, user, triggerIncomingAlert]);

  const persistSubscriptionDoc = useCallback(
    async (params: {
      token: string;
      perm: NotificationPermissionState;
      platform: FcmPlatform;
      newTrainings: boolean;
      visitStatus: boolean;
    }) => {
      if (!user || !user.emailVerified) return;

      const subRef = doc(db, 'fcm_subscriptions', user.uid);
      const cleanToken = sanitizeStr(params.token, FIELD_LIMITS.fcmToken.max);
      try {
        const existingSnap = await getDoc(subRef);
        if (existingSnap.exists()) {
          await updateDoc(subRef, {
            token: cleanToken,
            permission: params.perm,
            notifyNewTrainings: params.newTrainings,
            notifyVisitStatus: params.visitStatus,
            platform: params.platform,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(subRef, {
            userId: user.uid,
            token: cleanToken,
            permission: params.perm,
            notifyNewTrainings: params.newTrainings,
            notifyVisitStatus: params.visitStatus,
            platform: params.platform,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `fcm_subscriptions/${user.uid}`);
      }
    },
    [user]
  );

  const enableNotifications = useCallback(async () => {
    setEnabling(true);
    setStatusMessage(null);
    try {
      const result = await requestFcmNotificationAccess();
      setPermission(result.permission);
      setStatusMessage(result.detailMessage);

      if (user && user.emailVerified) {
        await persistSubscriptionDoc({
          token: result.token,
          perm: result.permission,
          platform: result.platform,
          newTrainings: notifyNewTrainings,
          visitStatus: notifyVisitStatus,
        });
      }
    } finally {
      setEnabling(false);
    }
  }, [notifyNewTrainings, notifyVisitStatus, persistSubscriptionDoc, user]);

  const updatePreferences = useCallback(
    async (prefs: Partial<LocalNotifPrefs>) => {
      const next: LocalNotifPrefs = {
        notifyNewTrainings: prefs.notifyNewTrainings ?? notifyNewTrainings,
        notifyVisitStatus: prefs.notifyVisitStatus ?? notifyVisitStatus,
      };
      setLocalPrefs(next);
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }

      if (user && user.emailVerified) {
        setSavingPrefs(true);
        try {
          await persistSubscriptionDoc({
            token: subscription?.token || '',
            perm: subscription?.permission || getBrowserNotificationPermission(),
            platform: subscription?.platform || 'web_browser',
            newTrainings: next.notifyNewTrainings,
            visitStatus: next.notifyVisitStatus,
          });
        } finally {
          setSavingPrefs(false);
        }
      }
    },
    [notifyNewTrainings, notifyVisitStatus, persistSubscriptionDoc, subscription, user]
  );

  const notifications = useMemo(() => {
    const map = new Map<string, AppNotification>();
    [...personalNotifs, ...broadcastNotifs].forEach((n) => {
      map.set(n.id, n);
    });
    return sortNotificationsDesc(Array.from(map.values())).slice(0, 30);
  }, [broadcastNotifs, personalNotifs]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => {
      const createdMs = n.createdAt?.toMillis ? n.createdAt.toMillis() : 0;
      return createdMs > lastReadAtMs;
    }).length;
  }, [notifications, lastReadAtMs]);

  const markAllAsRead = useCallback(() => {
    const now = Date.now();
    setLastReadAtMs(now);
    writeLastReadMs(now, user?.uid);
  }, [user?.uid]);

  const dismissToast = useCallback(() => {
    setActiveToast(null);
  }, []);

  const value: NotificationContextValue = {
    permission,
    subscription,
    notifyNewTrainings,
    notifyVisitStatus,
    notifications,
    unreadCount,
    activeToast,
    enabling,
    savingPrefs,
    statusMessage,
    enableNotifications,
    updatePreferences,
    markAllAsRead,
    dismissToast,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider');
  }
  return ctx;
}
