import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { ClientProfile, DogRecord, FeedPost, TrainingOrder } from '../types/models';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  clientProfile: ClientProfile | null;
  profileLoaded: boolean;
  dogs: DogRecord[];
  orders: TrainingOrder[];
  feedPosts: FeedPost[];
  feedLoaded: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sortByCreatedDesc<T extends { createdAt?: { toMillis?: () => number } | null }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [dogs, setDogs] = useState<DogRecord[]>([]);
  const [orders, setOrders] = useState<TrainingOrder[]>([]);
  const [feedPosts, setFeedPosts] = useState<FeedPost[]>([]);
  const [feedLoaded, setFeedLoaded] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setHasAdminDoc(false);
        setClientProfile(null);
        setProfileLoaded(true);
        setDogs([]);
        setOrders([]);
      }
    });
    return () => unsub();
  }, []);

  // Check /admins/{uid} when signed in
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setHasAdminDoc(false);
      return;
    }

    if (user.email === BOOTSTRAPPED_ADMIN_EMAIL) {
      setHasAdminDoc(true);
      return;
    }

    let cancelled = false;
    const checkAdmin = async () => {
      try {
        const snap = await getDoc(doc(db, 'admins', user.uid));
        if (!cancelled) {
          setHasAdminDoc(snap.exists());
        }
      } catch {
        if (!cancelled) {
          setHasAdminDoc(false);
        }
      }
    };
    void checkAdmin();

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Public feed listener (explicitly queries allowed feed types to satisfy Firestore rules)
  useEffect(() => {
    if (!authReady) return;
    const feedQuery = query(
      collection(db, 'feed_posts'),
      where('type', 'in', ['training_video', 'client_review'])
    );
    const unsub = onSnapshot(
      feedQuery,
      (snapshot) => {
        const loaded: FeedPost[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<FeedPost, 'id'>),
        }));
        setFeedPosts(sortByCreatedDesc(loaded));
        setFeedLoaded(true);
      },
      (error) => {
        setFeedLoaded(true);
        handleFirestoreError(error, OperationType.LIST, 'feed_posts');
      }
    );
    return () => unsub();
  }, [authReady]);

  // Authenticated user's own client profile, dogs, and orders
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    setProfileLoaded(false);

    const profileRef = doc(db, 'clients', user.uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setClientProfile(snap.data() as ClientProfile);
        } else {
          setClientProfile(null);
        }
        setProfileLoaded(true);
      },
      (error) => {
        setProfileLoaded(true);
        handleFirestoreError(error, OperationType.GET, `clients/${user.uid}`);
      }
    );

    const dogsQuery = query(
      collection(db, 'clients', user.uid, 'dogs'),
      where('userId', '==', user.uid)
    );
    const unsubDogs = onSnapshot(
      dogsQuery,
      (snapshot) => {
        const list: DogRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DogRecord, 'id'>),
        }));
        setDogs(sortByCreatedDesc(list));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `clients/${user.uid}/dogs`);
      }
    );

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const list: TrainingOrder[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrainingOrder, 'id'>),
        }));
        setOrders(sortByCreatedDesc(list));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubProfile();
      unsubDogs();
      unsubOrders();
    };
  }, [authReady, user]);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return user.email === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminDoc;
  }, [user, hasAdminDoc]);

  const signInWithGoogle = async (): Promise<User | null> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Login cancelado antes de concluir. Tente novamente.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up bloqueado pelo navegador. Permita pop-ups para entrar com Google.');
      } else {
        setAuthError('Não foi possível autenticar com o Google. Tente novamente.');
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const value: AuthContextValue = {
    user,
    authReady,
    isAdmin,
    clientProfile,
    profileLoaded,
    dogs,
    orders,
    feedPosts,
    feedLoaded,
    signingIn,
    authError,
    signInWithGoogle,
    logout,
    clearAuthError: () => setAuthError(null),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
