import React, { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  Check,
  DollarSign,
  Download,
  Eye,
  EyeOff,
  FileText,
  Film,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Megaphone,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Users,
  Video,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ALL_BREEDS_LIST,
  COVER_IMAGE_OPTIONS,
  formatBRL,
  IMAGES,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  REGISTRATION_MODE_LABELS,
  VISIT_SLOT_LABELS,
} from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  TOP_VIDEO_UPDATED_EVENT,
  adminForceClearTopPlayVideo,
  loadTopPlayVideoState,
  type TopPlayVideoLockMeta,
} from '../lib/topPlayVideoStore';
import {
  FIELD_LIMITS,
  sanitizeStr,
  type ClientProfile,
  type FcmSubscription,
  type FeedPostType,
  type OrderStatus,
  type TrainingOrder,
} from '../types/models';
import type { EditablePackageConfig, SiteConfig } from '../types/siteConfig';
import type { CertificateData } from './TrainingCertificateModal';
import {
  VideoPasswordModal,
  type VideoPasswordModalMode,
} from './VideoPasswordModal';

interface AdminPanelProps {
  onBackHome: () => void;
  onOpenCertificate: (cert: CertificateData) => void;
}

type AdminTab =
  | 'sections'
  | 'content'
  | 'packages'
  | 'video'
  | 'feed'
  | 'clients'
  | 'orders'
  | 'security';

export function AdminPanel({ onBackHome, onOpenCertificate }: AdminPanelProps) {
  const { user, isAdmin, feedPosts, signInWithGoogle, signingIn, logout } = useAuth();
  const {
    config,
    adminAuthenticated,
    adminSource,
    adminStatusLoaded,
    claimAdminPassword,
    loginAdminPassword,
    changeAdminPassword,
    logoutAdminSession,
    saveSiteConfig,
    resetSiteConfig,
  } = useSiteConfig();

  // Password gate state
  const [gatePassword, setGatePassword] = useState('');
  const [gateConfirm, setGateConfirm] = useState('');
  const [gateShowPass, setGateShowPass] = useState(false);
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  // Dashboard tabs
  const [activeTab, setActiveTab] = useState<AdminTab>('sections');
  const [feedSubMode, setFeedSubMode] = useState<FeedPostType>('training_video');

  // Local editable draft of SiteConfig
  const [draft, setDraft] = useState<SiteConfig>(config);
  const [tickerText, setTickerText] = useState(config.tickerMessages.join('\n'));
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  // Fixed Top Play Video state
  const [topVideoUrl, setTopVideoUrl] = useState<string | null>(null);
  const [topVideoLock, setTopVideoLock] = useState<TopPlayVideoLockMeta | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoModalMode, setVideoModalMode] = useState<VideoPasswordModalMode>('setup');
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const adminVideoInputRef = useRef<HTMLInputElement | null>(null);

  // Firestore Admin live data
  const [allClients, setAllClients] = useState<ClientProfile[]>([]);
  const [allOrders, setAllOrders] = useState<TrainingOrder[]>([]);
  const [fcmSubs, setFcmSubs] = useState<FcmSubscription[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Feed publish form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discipline, setDiscipline] = useState('Obediência Tática K9');
  const [dogBreed, setDogBreed] = useState('Pastor Belga Malinois');
  const [videoUrl, setVideoUrl] = useState('');
  const [coverImage, setCoverImage] = useState<string>(IMAGES.hero);
  const [clientName, setClientName] = useState('');
  const [dogName, setDogName] = useState('');
  const [outcomeSummary, setOutcomeSummary] = useState('');
  const [rating, setRating] = useState(5);
  const [featured, setFeatured] = useState(true);
  const [notifyUsersOnPublish, setNotifyUsersOnPublish] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [publishFeedback, setPublishFeedback] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Clients & Orders filters
  const [clientSearch, setClientSearch] = useState('');
  const [onlyEmailOptIn, setOnlyEmailOptIn] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [orderStatusFeedback, setOrderStatusFeedback] = useState<string | null>(null);

  // Custom Broadcast Push FCM form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastTag, setBroadcastTag] = useState('Aviso do Treinador');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  // Admin password change form
  const [currAdminPass, setCurrAdminPass] = useState('');
  const [nextAdminPass, setNextAdminPass] = useState('');
  const [passChangeMsg, setPassChangeMsg] = useState<string | null>(null);
  const [passChangeErr, setPassChangeErr] = useState<string | null>(null);

  useEffect(() => {
    setDraft(config);
    setTickerText(config.tickerMessages.join('\n'));
  }, [config]);

  // Listen to IndexedDB fixed Top Play video
  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;

    const refresh = async () => {
      const { blob, lock } = await loadTopPlayVideoState();
      if (cancelled) return;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = null;
      }
      if (blob) {
        activeUrl = URL.createObjectURL(blob);
        setTopVideoUrl(activeUrl);
        setTopVideoLock(lock);
      } else {
        setTopVideoUrl(null);
        setTopVideoLock(null);
      }
    };

    void refresh();
    const handler = () => void refresh();
    window.addEventListener(TOP_VIDEO_UPDATED_EVENT, handler);
    return () => {
      cancelled = true;
      window.removeEventListener(TOP_VIDEO_UPDATED_EVENT, handler);
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, []);

  // Firestore real-time admin listeners (active when authenticated in Admin Panel AND Google Admin)
  useEffect(() => {
    if (!adminAuthenticated || !isAdmin) return;
    setLoadingAdminData(true);

    const unsubClients = onSnapshot(
      collection(db, 'clients'),
      (snap) => {
        const list: ClientProfile[] = snap.docs.map((d) => d.data() as ClientProfile);
        list.sort((a, b) => {
          const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bMs - aMs;
        });
        setAllClients(list);
        setLoadingAdminData(false);
      },
      (error) => {
        setLoadingAdminData(false);
        handleFirestoreError(error, OperationType.LIST, 'clients');
      }
    );

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list: TrainingOrder[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrainingOrder, 'id'>),
        }));
        list.sort((a, b) => {
          const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
          const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
          return bMs - aMs;
        });
        setAllOrders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    const unsubFcm = onSnapshot(
      collection(db, 'fcm_subscriptions'),
      (snap) => {
        setFcmSubs(snap.docs.map((d) => d.data() as FcmSubscription));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'fcm_subscriptions');
      }
    );

    return () => {
      unsubClients();
      unsubOrders();
      unsubFcm();
    };
  }, [adminAuthenticated, isAdmin]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return allClients.filter((c) => {
      if (onlyEmailOptIn && !c.dailyEmailOptIn) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.primaryDogBreed.toLowerCase().includes(q) ||
        c.primaryDogName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [allClients, clientSearch, onlyEmailOptIn]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return allOrders;
    return allOrders.filter((o) => o.status === orderStatusFilter);
  }, [allOrders, orderStatusFilter]);

  const emailSubscribersCount = useMemo(
    () => allClients.filter((c) => c.dailyEmailOptIn).length,
    [allClients]
  );

  const activeFcmCount = useMemo(
    () => fcmSubs.filter((s) => s.permission === 'granted').length,
    [fcmSubs]
  );

  const pendingVisitsCount = useMemo(
    () =>
      allOrders.filter(
        (o) => o.status === 'aguardando_pagamento' || o.status === 'visita_agendada'
      ).length,
    [allOrders]
  );

  // =========================================================================
  // Server-Verified Admin Password Gate (First-Run Claim or Login)
  // =========================================================================
  const handleGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);
    const trimmed = gatePassword.trim();
    if (trimmed.length < 4) {
      setGateError('Digite uma senha com pelo menos 4 caracteres.');
      return;
    }

    if (adminSource === 'unclaimed') {
      if (trimmed !== gateConfirm.trim()) {
        setGateError('As duas senhas digitadas não conferem.');
        return;
      }
      setGateBusy(true);
      const res = await claimAdminPassword(trimmed);
      setGateBusy(false);
      if (!res.ok) {
        setGateError(res.error || 'Não foi possível definir a senha.');
        return;
      }
      setGatePassword('');
      setGateConfirm('');
      return;
    }

    setGateBusy(true);
    const res = await loginAdminPassword(trimmed);
    setGateBusy(false);
    if (!res.ok) {
      setGateError(res.error || 'Senha incorreta.');
      return;
    }
    setGatePassword('');
  };

  if (!adminAuthenticated) {
    const isFirstRun = adminStatusLoaded && adminSource === 'unclaimed';

    return (
      <main className="py-16 sm:py-24 bg-[#F7F7F5] min-h-[78vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#0E1113] text-white border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-5 bg-[#121619] border-b border-zinc-800 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-amber-400">
                Acesso Exclusivo · Ramon Pablo (BOPE)
              </div>
              <h1 className="font-display text-2xl font-bold text-white leading-tight">
                {isFirstRun
                  ? 'Definir Senha do Painel Admin'
                  : 'Painel de Administrador'}
              </h1>
            </div>
          </div>

          <form onSubmit={(e) => void handleGateSubmit(e)} className="p-6 space-y-4">
            <p className="text-xs text-zinc-300 leading-relaxed">
              {isFirstRun
                ? 'Primeiro acesso detectado: defina abaixo a senha mestre do Ramon para liberar o controle completo de toda a página (textos, preços, vídeo fixo, feed, clientes e visitas).'
                : 'Digite a senha de administrador do Ramon para acessar o controle completo de toda a página.'}
            </p>

            <div>
              <label
                htmlFor="ramon-admin-pass"
                className="block text-xs font-semibold text-zinc-300 mb-1.5"
              >
                {isFirstRun ? 'Crie a senha do administrador' : 'Senha de administrador'}
              </label>
              <div className="relative">
                <input
                  id="ramon-admin-pass"
                  type={gateShowPass ? 'text' : 'password'}
                  value={gatePassword}
                  onChange={(e) => setGatePassword(e.target.value)}
                  autoFocus
                  autoComplete="current-password"
                  placeholder="Digite a senha"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => setGateShowPass((s) => !s)}
                  aria-label={gateShowPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  {gateShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isFirstRun && (
              <div>
                <label
                  htmlFor="ramon-admin-pass-confirm"
                  className="block text-xs font-semibold text-zinc-300 mb-1.5"
                >
                  Confirmar senha do administrador
                </label>
                <input
                  id="ramon-admin-pass-confirm"
                  type={gateShowPass ? 'text' : 'password'}
                  value={gateConfirm}
                  onChange={(e) => setGateConfirm(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-700 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-zinc-500"
                />
              </div>
            )}

            {gateError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-xs text-red-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{gateError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={gateBusy || !adminStatusLoaded}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {gateBusy
                ? 'Verificando...'
                : isFirstRun
                  ? 'Salvar Senha e Entrar no Painel'
                  : 'Entrar no Painel do Ramon'}
            </button>

            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-zinc-500">Verificação segura no servidor</span>
              <button
                type="button"
                onClick={onBackHome}
                className="text-zinc-300 hover:text-amber-400 font-medium transition-colors cursor-pointer"
              >
                Voltar à página
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  // =========================================================================
  // Handlers for Full Site CMS Editing
  // =========================================================================
  const handleSaveSiteConfig = async (customPartial?: Partial<SiteConfig>) => {
    setSavingConfig(true);
    setConfigFeedback(null);
    setConfigError(null);

    const parsedTicker = tickerText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length >= 2);

    const payload: Partial<SiteConfig> = customPartial ?? {
      ...draft,
      tickerMessages: parsedTicker.length > 0 ? parsedTicker : draft.tickerMessages,
    };

    const res = await saveSiteConfig(payload);
    setSavingConfig(false);
    if (!res.ok) {
      setConfigError(res.error || 'Erro ao salvar alterações.');
      return;
    }
    setConfigFeedback('Alterações salvas e aplicadas em toda a página ao vivo.');
  };

  const handleResetDefaults = async () => {
    setSavingConfig(true);
    setConfigFeedback(null);
    setConfigError(null);
    const res = await resetSiteConfig();
    setSavingConfig(false);
    if (!res.ok) {
      setConfigError(res.error || 'Não foi possível restaurar padrões.');
      return;
    }
    setConfigFeedback('Configurações da página restauradas para o padrão oficial.');
  };

  const updateDraftPackage = (
    pkgId: EditablePackageConfig['id'],
    patch: Partial<EditablePackageConfig>
  ) => {
    setDraft((prev) => ({
      ...prev,
      packages: prev.packages.map((p) => (p.id === pkgId ? { ...p, ...patch } : p)),
    }));
  };

  const handleAdminPickVideo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPendingVideoFile(file);
    setVideoModalMode('setup');
    setVideoModalOpen(true);
  };

  // =========================================================================
  // Firestore Handlers (Feed, Orders, Broadcast FCM)
  // =========================================================================
  const handlePublishPost = async (e: React.FormEvent, type: FeedPostType) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setPublishError(null);
    setPublishFeedback(null);

    const cleanTitle = sanitizeStr(title, FIELD_LIMITS.postTitle.max);
    const cleanDesc = sanitizeStr(description, FIELD_LIMITS.postDescription.max);
    const cleanDiscipline = sanitizeStr(discipline, FIELD_LIMITS.discipline.max);
    const cleanBreed = sanitizeStr(dogBreed, FIELD_LIMITS.breed.max);
    const cleanVideo = sanitizeStr(videoUrl, FIELD_LIMITS.videoUrl.max);
    const cleanClient = sanitizeStr(clientName, FIELD_LIMITS.clientName.max);
    const cleanDog = sanitizeStr(dogName, FIELD_LIMITS.dogName.max);
    const cleanOutcome = sanitizeStr(outcomeSummary, FIELD_LIMITS.outcomeSummary.max);

    if (cleanTitle.length < FIELD_LIMITS.postTitle.min) {
      setPublishError('Informe um título com pelo menos 3 caracteres.');
      return;
    }
    if (cleanDesc.length < FIELD_LIMITS.postDescription.min) {
      setPublishError('Escreva uma descrição com pelo menos 10 caracteres.');
      return;
    }
    if (type === 'client_review' && cleanClient.length < 2) {
      setPublishError('Informe o nome do cliente satisfeito.');
      return;
    }

    setPublishing(true);
    try {
      const safeDiscipline = cleanDiscipline.length >= 2 ? cleanDiscipline : 'Adestramento K9';
      const safeBreed = cleanBreed.length >= 2 ? cleanBreed : 'Todas as raças';

      const createdPostRef = await addDoc(collection(db, 'feed_posts'), {
        authorId: user.uid,
        type,
        title: cleanTitle,
        description: cleanDesc,
        discipline: safeDiscipline,
        dogBreed: safeBreed,
        videoUrl: cleanVideo,
        coverImage,
        clientName: type === 'client_review' ? cleanClient : '',
        dogName: cleanDog,
        outcomeSummary: cleanOutcome,
        rating: Math.min(5, Math.max(1, Number(rating) || 5)),
        featured,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (notifyUsersOnPublish) {
        const notifTitle = sanitizeStr(
          type === 'training_video'
            ? `Novo treino: ${cleanTitle}`
            : `Novo resultado K9: ${cleanTitle}`,
          FIELD_LIMITS.notificationTitle.max
        );
        const notifBody = sanitizeStr(
          `${safeBreed} · ${safeDiscipline} — ${cleanDesc}`,
          FIELD_LIMITS.notificationBody.max
        );
        try {
          await addDoc(collection(db, 'notifications'), {
            createdBy: user.uid,
            type: 'new_training',
            audience: 'all',
            targetUserId: '',
            relatedId: createdPostRef.id,
            title: notifTitle.length >= 3 ? notifTitle : 'Novo treino publicado',
            body:
              notifBody.length >= 5
                ? notifBody
                : 'Confira o novo treino de Ramon Pablo no Feed.',
            statusLabel: sanitizeStr(safeDiscipline, FIELD_LIMITS.notificationStatusLabel.max),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (notifErr) {
          handleFirestoreError(notifErr, OperationType.CREATE, 'notifications');
        }
      }

      setTitle('');
      setDescription('');
      setVideoUrl('');
      setClientName('');
      setDogName('');
      setOutcomeSummary('');
      setPublishFeedback(
        notifyUsersOnPublish
          ? 'Publicado no Feed e notificação Push (FCM) enviada aos usuários!'
          : 'Publicado no Feed oficial com sucesso!'
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'feed_posts');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'feed_posts', postId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `feed_posts/${postId}`);
    }
  };

  const handleUpdateOrderStatus = async (order: TrainingOrder, newStatus: OrderStatus) => {
    if (!user || !isAdmin) return;
    setUpdatingOrderId(order.id);
    setOrderStatusFeedback(null);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      const statusMeta = ORDER_STATUS_META[newStatus];
      const notifTitle = sanitizeStr(
        `Visita atualizada: ${statusMeta.label}`,
        FIELD_LIMITS.notificationTitle.max
      );
      const notifBody = sanitizeStr(
        `${order.packageName} (${order.dogName}) — ${statusMeta.description} Data: ${order.preferredDate}.`,
        FIELD_LIMITS.notificationBody.max
      );

      await addDoc(collection(db, 'notifications'), {
        createdBy: user.uid,
        type: 'visit_status_update',
        audience: 'user',
        targetUserId: order.userId,
        relatedId: order.id,
        title: notifTitle.length >= 3 ? notifTitle : 'Status da visita atualizado',
        body:
          notifBody.length >= 5
            ? notifBody
            : 'O status da sua visita agendada foi atualizado.',
        statusLabel: sanitizeStr(statusMeta.label, FIELD_LIMITS.notificationStatusLabel.max),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setOrderStatusFeedback(
        `Status de ${order.clientName} (${order.dogName}) alterado para "${statusMeta.label}" e notificação FCM enviada.`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSendCustomBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setBroadcastError(null);
    setBroadcastFeedback(null);

    const cleanTitle = sanitizeStr(broadcastTitle, FIELD_LIMITS.notificationTitle.max);
    const cleanBody = sanitizeStr(broadcastBody, FIELD_LIMITS.notificationBody.max);
    const cleanTag = sanitizeStr(broadcastTag, FIELD_LIMITS.notificationStatusLabel.max);

    if (cleanTitle.length < FIELD_LIMITS.notificationTitle.min) {
      setBroadcastError('Digite um título com pelo menos 3 caracteres.');
      return;
    }
    if (cleanBody.length < FIELD_LIMITS.notificationBody.min) {
      setBroadcastError('Digite uma mensagem com pelo menos 5 caracteres.');
      return;
    }

    setSendingBroadcast(true);
    try {
      await addDoc(collection(db, 'notifications'), {
        createdBy: user.uid,
        type: 'new_training',
        audience: 'all',
        targetUserId: '',
        relatedId: 'broadcast',
        title: cleanTitle,
        body: cleanBody,
        statusLabel: cleanTag || 'Aviso K9',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBroadcastTitle('');
      setBroadcastBody('');
      setBroadcastFeedback('Aviso Push (FCM) enviado em tempo real para todos os usuários!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassChangeErr(null);
    setPassChangeMsg(null);
    const res = await changeAdminPassword(currAdminPass, nextAdminPass);
    if (!res.ok) {
      setPassChangeErr(res.error || 'Não foi possível alterar a senha.');
      return;
    }
    setCurrAdminPass('');
    setNextAdminPass('');
    setPassChangeMsg('Senha do Painel Admin atualizada com sucesso.');
  };

  const handleExportDailyEmailCsv = () => {
    const subscribers = allClients.filter((c) => c.dailyEmailOptIn);
    const header = [
      'Nome',
      'Email',
      'WhatsApp',
      'Cidade',
      'Bairro',
      'Nome do Cao',
      'Raca',
      'Horario Email Diario',
      'Modalidade',
    ];
    const rows = subscribers.map((c) => [
      c.fullName,
      c.email,
      c.phone,
      c.city,
      c.neighborhood,
      c.primaryDogName,
      c.primaryDogBreed,
      c.dailyEmailTime,
      REGISTRATION_MODE_LABELS[c.registrationMode],
    ]);
    const csvContent = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ramon-pablo-k9-email-diario-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderFirestoreSyncPrompt = () => (
    <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-1">
        <div className="text-sm font-bold text-amber-950 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-700" />
          Conectar Conta Google do Ramon para ler e gravar no Banco Firestore
        </div>
        <p className="text-xs text-amber-900 leading-relaxed max-w-2xl">
          Você já está autenticado no Painel Admin para editar textos, seções, preços e vídeo fixo.
          Para publicar posts no Feed, ver clientes cadastrados, atualizar visitas agendadas ou
          disparar avisos Push (FCM), conecte a conta Google administradora.
        </p>
      </div>
      <button
        type="button"
        disabled={signingIn}
        onClick={() => void signInWithGoogle()}
        className="px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {signingIn ? 'Conectando...' : 'Conectar Google (Firestore)'}
      </button>
    </div>
  );

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'sections', label: 'Seções & Geral', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'content', label: 'Textos, Fotos & Zap', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'packages', label: 'Visita (R$ 40) & Valores', icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'video', label: 'Top Play & Vídeo Fixo', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'feed', label: `Feed (${feedPosts.length})`, icon: <Video className="w-3.5 h-3.5" /> },
    { id: 'clients', label: `Clientes (${allClients.length})`, icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'orders', label: `Visitas (${allOrders.length})`, icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'security', label: 'Avisos FCM & Senha', icon: <Bell className="w-3.5 h-3.5" /> },
  ];

  return (
    <main className="py-10 bg-[#F7F7F5] min-h-[84vh]">
      <input
        ref={adminVideoInputRef}
        type="file"
        accept="video/*"
        onChange={handleAdminPickVideo}
        className="hidden"
      />
      <VideoPasswordModal
        open={videoModalOpen}
        mode={videoModalMode}
        pendingFile={pendingVideoFile}
        lockedFileName={topVideoLock?.fileName}
        onClose={() => {
          setVideoModalOpen(false);
          setPendingVideoFile(null);
        }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        {/* Header bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-7 border-b border-zinc-200">
          <div>
            <p className="text-xs font-semibold text-amber-800 mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Painel Mestre de Administração Total · Ramon Pablo (BOPE)
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 leading-none">
              Central de Controle da Página
            </h1>
            <p className="text-sm text-zinc-600 mt-2 max-w-2xl">
              Edite textos, fotos, WhatsApp, visibilidade das seções, valor da visita (R$ 40),
              planos de treinamento (R$ 100 a R$ 600), vídeo fixo do Top Play, Feed, clientes e
              notificações FCM em um só lugar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Ver Página Pública
            </button>
            <button
              type="button"
              onClick={() => {
                void logoutAdminSession();
                if (user) void logout();
                onBackHome();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:text-rose-700 bg-white border border-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Trancar e Sair
            </button>
          </div>
        </div>

        {/* Metrics strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white border border-zinc-200 rounded-xl p-4">
            <div className="text-xs text-zinc-500">Clientes cadastrados</div>
            <div className="font-mono text-2xl font-bold text-zinc-900 tabular-nums mt-1">
              {allClients.length}
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl p-4">
            <div className="text-xs text-zinc-500">E-mail Diário ativo</div>
            <div className="font-mono text-2xl font-bold text-amber-800 tabular-nums mt-1">
              {emailSubscribersCount}
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl p-4">
            <div className="text-xs text-zinc-500">Push (FCM) ativos</div>
            <div className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-1">
              {activeFcmCount}
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl p-4">
            <div className="text-xs text-zinc-500">Visitas pendentes</div>
            <div className="font-mono text-2xl font-bold text-zinc-900 tabular-nums mt-1">
              {pendingVisitsCount}
            </div>
          </div>
          <div className="bg-white border border-zinc-200 rounded-xl p-4">
            <div className="text-xs text-zinc-500">Vídeo Fixo Top Play</div>
            <div className="text-sm font-bold mt-1.5 flex items-center gap-1.5">
              {topVideoUrl && topVideoLock?.locked ? (
                <span className="text-emerald-700 inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Travado com Senha
                </span>
              ) : topVideoUrl ? (
                <span className="text-amber-700">MP4 sem senha</span>
              ) : (
                <span className="text-zinc-600">Facebook padrão</span>
              )}
            </div>
          </div>
        </div>

        {/* Global Save Feedback */}
        {configFeedback && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{configFeedback}</span>
          </div>
        )}
        {configError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{configError}</span>
          </div>
        )}

        {/* Admin Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Seções do painel mestre do administrador"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-zinc-200/80 rounded-xl"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setConfigFeedback(null);
                setConfigError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#0E1113] text-amber-400 shadow-xs'
                  : 'text-zinc-700 hover:text-zinc-950 hover:bg-white/60'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===================================================================
            TAB 1: SEÇÕES DA PÁGINA & AVISO GERAL
           =================================================================== */}
        {activeTab === 'sections' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
              <div>
                <h2 className="font-display text-3xl font-bold text-zinc-900">
                  Controle de Visibilidade e Faixa de Aviso
                </h2>
                <p className="text-xs text-zinc-600 mt-1">
                  Ative ou oculte qualquer bloco da página principal instantaneamente.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleResetDefaults()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar Padrão
                </button>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleSaveSiteConfig()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingConfig ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </div>

            {/* Top announcement banner */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
              <label
                htmlFor="cms-banner-notice"
                className="flex items-center gap-2 text-xs font-bold text-amber-950"
              >
                <Megaphone className="w-4 h-4 text-amber-700" />
                Faixa de Aviso no Topo da Página (opcional — deixe em branco para ocultar)
              </label>
              <input
                id="cms-banner-notice"
                type="text"
                maxLength={200}
                value={draft.heroBannerNotice}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, heroBannerNotice: e.target.value }))
                }
                placeholder="Ex.: Agenda aberta! Visita de análise em casa por R$ 40,00."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-amber-300 rounded-lg focus:border-amber-600 focus:outline-none"
              />
            </div>

            {/* Section toggles grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {(
                [
                  {
                    key: 'showHeroSection',
                    label: 'Topo Principal (Hero)',
                    desc: 'Foto de capa do Ramon, título e botões',
                  },
                  {
                    key: 'showTopPlay',
                    label: 'Mini Vídeo Top Play',
                    desc: 'Player flutuante no canto superior direito',
                  },
                  {
                    key: 'showTicker',
                    label: 'Letreiro Rolante K9',
                    desc: 'Notificações passando no cabeçalho',
                  },
                  {
                    key: 'showBreedGallery',
                    label: 'Galeria de Raças',
                    desc: 'Catálogo completo de raças e perfis',
                  },
                  {
                    key: 'showPackagesSection',
                    label: 'Visita (R$ 40) e Valores',
                    desc: 'Bloco de preços R$ 40 e R$ 100 a R$ 600',
                  },
                  {
                    key: 'showRegistrationSection',
                    label: 'Cadastro & E-mail Diário',
                    desc: 'Formulário de ficha de alunos e cães',
                  },
                  {
                    key: 'showFloatingWhatsApp',
                    label: 'Botão Flutuante WhatsApp',
                    desc: 'Card animado e botão Zap do Ramon',
                  },
                  {
                    key: 'showCertificateButton',
                    label: 'Botão de Certificado',
                    desc: 'Prévia do certificado oficial K9',
                  },
                ] as const
              ).map((item) => {
                const active = Boolean(draft[item.key]);
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                    }
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-50/60 border-emerald-300 text-zinc-900'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold">{item.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          active
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-300 text-zinc-700'
                        }`}
                      >
                        {active ? 'Visível' : 'Oculto'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug opacity-80">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 2: TEXTOS, FOTOS, WHATSAPP & LINKS
           =================================================================== */}
        {activeTab === 'content' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
              <div>
                <h2 className="font-display text-3xl font-bold text-zinc-900">
                  Textos da Página, Fotos, WhatsApp e Letreiro
                </h2>
                <p className="text-xs text-zinc-600 mt-1">
                  Personalize todos os textos principais, fotos do topo, número oficial do WhatsApp
                  e links do Facebook.
                </p>
              </div>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Salvando...' : 'Salvar Toda a Página'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Brand & Hero copy */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-100 pb-2">
                  Identidade e Topo Principal
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nome da Marca (Cabeçalho e Rodapé)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.brandName}
                    onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Linha de Credencial (acima do título)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={draft.trainerTagline}
                    onChange={(e) => setDraft((p) => ({ ...p, trainerTagline: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Título Principal (H1)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={draft.heroTitle}
                    onChange={(e) => setDraft((p) => ({ ...p, heroTitle: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Subtítulo do Topo
                  </label>
                  <textarea
                    rows={2}
                    maxLength={320}
                    value={draft.heroSubtitle}
                    onChange={(e) => setDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Texto do Botão Principal
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={draft.heroPrimaryCta}
                    onChange={(e) => setDraft((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Foto de Fundo do Topo
                    </label>
                    <select
                      value={draft.heroBackgroundImage}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, heroBackgroundImage: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      {COVER_IMAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Foto de Perfil do Treinador
                    </label>
                    <select
                      value={draft.heroPortraitImage}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, heroPortraitImage: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      {COVER_IMAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* WhatsApp, Facebook, Footer, Ticker */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-zinc-900 border-b border-zinc-100 pb-2">
                  WhatsApp Oficial, Redes e Letreiro
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Número do WhatsApp com DDI+DDD (somente números, ex.: 559691879117)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={draft.whatsappNumber}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        whatsappNumber: e.target.value.replace(/\D+/g, ''),
                      }))
                    }
                    placeholder="559691879117"
                    className="w-full px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Título do Card Flutuante do Zap
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={draft.whatsappCardTitle}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, whatsappCardTitle: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Mensagem Padrão do WhatsApp
                    </label>
                    <input
                      type="text"
                      maxLength={280}
                      value={draft.whatsappDefaultMessage}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, whatsappDefaultMessage: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Descrição do Rodapé
                  </label>
                  <textarea
                    rows={2}
                    maxLength={420}
                    value={draft.footerDescription}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, footerDescription: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 text-xs border border-zinc-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Frases do Letreiro Rolante do Cabeçalho (uma frase por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={tickerText}
                    onChange={(e) => setTickerText(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-mono border border-zinc-300 rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 3: VISITA (R$ 40) & OPÇÕES DE VALORES (R$ 100 A R$ 600)
           =================================================================== */}
        {activeTab === 'packages' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
              <div>
                <h2 className="font-display text-3xl font-bold text-zinc-900">
                  Valor da Visita (R$ 40) e Opções de Treinamento (R$ 100 a R$ 600)
                </h2>
                <p className="text-xs text-zinc-600 mt-1">
                  Ajuste os valores, nomes, subtítulos, parcelas e disponibilidade exibidos na
                  página e na janela de agendamento de visita.
                </p>
              </div>
              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Salvando...' : 'Salvar Preços e Planos'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {draft.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`p-5 rounded-xl border space-y-3 ${
                    pkg.id === 'avaliacao_lar'
                      ? 'bg-amber-50/50 border-amber-300'
                      : pkg.enabled
                        ? 'bg-[#FAFAF9] border-zinc-200'
                        : 'bg-zinc-100/80 border-zinc-200 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-amber-800">
                      {pkg.id === 'avaliacao_lar' ? 'VISITA DE ANÁLISE' : `OPÇÃO ${pkg.code}`} ·{' '}
                      {formatBRL(pkg.priceCents)}
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(pkg.highlighted)}
                          onChange={(e) =>
                            updateDraftPackage(pkg.id, { highlighted: e.target.checked })
                          }
                          className="accent-amber-700"
                        />
                        Destaque
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pkg.enabled !== false}
                          onChange={(e) =>
                            updateDraftPackage(pkg.id, { enabled: e.target.checked })
                          }
                          className="accent-emerald-700"
                        />
                        Ativo
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Nome do Plano
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={pkg.name}
                        onChange={(e) => updateDraftPackage(pkg.id, { name: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Valor (R$)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={20000}
                        step={5}
                        value={Math.round(pkg.priceCents / 100)}
                        onChange={(e) => {
                          const reais = Math.max(10, Number(e.target.value) || 40);
                          updateDraftPackage(pkg.id, { priceCents: Math.round(reais * 100) });
                        }}
                        className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-zinc-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                      Subtítulo / Descrição curta
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={pkg.subtitle}
                      onChange={(e) => updateDraftPackage(pkg.id, { subtitle: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Duração / Formato
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={pkg.duration}
                        onChange={(e) => updateDraftPackage(pkg.id, { duration: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Parcelas (cartão)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={pkg.installments}
                        onChange={(e) =>
                          updateDraftPackage(pkg.id, {
                            installments: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 4: TOP PLAY & VÍDEO FIXO PROTEGIDO POR SENHA
           =================================================================== */}
        {activeTab === 'video' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-3xl font-bold text-zinc-900">
                  Controle do Top Play e Vídeo Fixo com Senha
                </h2>
                <p className="text-xs text-zinc-600 mt-1">
                  O vídeo MP4 inserido fica fixo no Top Play e no Vídeo Oficial. Ninguém consegue
                  inserir outro vídeo ou remover sem digitar a senha.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#0E1113] text-white border border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                    <Lock className="w-4 h-4" />
                    {topVideoUrl && topVideoLock?.locked
                      ? `Fixo e travado: ${topVideoLock.fileName}`
                      : topVideoUrl
                        ? 'Vídeo MP4 carregado (ainda sem trava de senha)'
                        : 'Usando vídeo incorporado do Facebook'}
                  </div>
                </div>

                {topVideoUrl && (
                  <video
                    src={topVideoUrl}
                    controls
                    muted
                    playsInline
                    className="w-full h-52 object-contain rounded-lg bg-black border border-zinc-800"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => adminVideoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {topVideoUrl ? 'Inserir Novo MP4 e Fixar com Senha' : 'Inserir MP4 e Fixar com Senha'}
                  </button>

                  {topVideoUrl && !topVideoLock?.locked && (
                    <button
                      type="button"
                      onClick={() => {
                        setPendingVideoFile(null);
                        setVideoModalMode('setup');
                        setVideoModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Travar Vídeo Atual com Senha
                    </button>
                  )}

                  {topVideoUrl && (
                    <button
                      type="button"
                      onClick={() => void adminForceClearTopPlayVideo()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Remover MP4 e Voltar ao Facebook
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <h3 className="font-display text-2xl font-bold text-zinc-900">
                Ajustes do Player e Facebook
              </h3>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Título exibido no mini Top Play
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={draft.topPlayTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, topPlayTitle: e.target.value }))}
                  className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Link do Vídeo Principal do Facebook (usado quando não há MP4 fixo)
                </label>
                <input
                  type="url"
                  maxLength={350}
                  value={draft.facebookVideoUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, facebookVideoUrl: e.target.value }))}
                  className="w-full px-3.5 py-2 text-xs border border-zinc-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.topPlayDefaultOpen}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, topPlayDefaultOpen: e.target.checked }))
                  }
                  className="accent-amber-700"
                />
                Abrir o mini Top Play automaticamente ao entrar no site
              </label>

              <button
                type="button"
                disabled={savingConfig}
                onClick={() => void handleSaveSiteConfig()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingConfig ? 'Salvando...' : 'Salvar Configurações do Player'}
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 5: FEED DE VÍDEOS & CLIENTES SATISFEITOS
           =================================================================== */}
        {activeTab === 'feed' && (
          <div className="space-y-5">
            {!isAdmin && renderFirestoreSyncPrompt()}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    {feedSubMode === 'training_video' ? (
                      <Video className="w-5 h-5 text-amber-800" />
                    ) : (
                      <Star className="w-5 h-5 text-amber-800" />
                    )}
                    <h2 className="font-display text-3xl font-bold text-zinc-900">
                      {feedSubMode === 'training_video'
                        ? 'Publicar Vídeo de Treino'
                        : 'Publicar Cliente Satisfeito'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setFeedSubMode('training_video')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        feedSubMode === 'training_video'
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600'
                      }`}
                    >
                      Vídeo de Treino
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedSubMode('client_review')}
                      className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                        feedSubMode === 'client_review'
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600'
                      }`}
                    >
                      Cliente Satisfeito
                    </button>
                  </div>
                </div>

                {publishError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium"
                  >
                    {publishError}
                  </div>
                )}
                {publishFeedback && (
                  <div
                    role="status"
                    className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center gap-2"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{publishFeedback}</span>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handlePublishPost(e, feedSubMode)}
                  className="space-y-4"
                >
                  <div>
                    <label htmlFor="admin-title" className="block text-xs font-medium text-zinc-700 mb-1">
                      Título da publicação
                    </label>
                    <input
                      id="admin-title"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.postTitle.max}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Condução sem guia com Pastor Belga Malinois"
                      className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-lg"
                    />
                  </div>

                  {feedSubMode === 'client_review' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="admin-client" className="block text-xs font-medium text-zinc-700 mb-1">
                          Nome do cliente
                        </label>
                        <input
                          id="admin-client"
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.clientName.max}
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder="Ex.: Ricardo Mendes"
                          className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-dog-name" className="block text-xs font-medium text-zinc-700 mb-1">
                          Nome do cachorro
                        </label>
                        <input
                          id="admin-dog-name"
                          type="text"
                          maxLength={FIELD_LIMITS.dogName.max}
                          value={dogName}
                          onChange={(e) => setDogName(e.target.value)}
                          placeholder="Ex.: Ares"
                          className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-rating" className="block text-xs font-medium text-zinc-700 mb-1">
                          Avaliação
                        </label>
                        <select
                          id="admin-rating"
                          value={rating}
                          onChange={(e) => setRating(Number(e.target.value))}
                          className="w-full px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-lg"
                        >
                          <option value={5}>5.0 — Excelente</option>
                          <option value={4}>4.0 — Muito bom</option>
                          <option value={3}>3.0 — Bom</option>
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="admin-breed" className="block text-xs font-medium text-zinc-700 mb-1">
                        Raça em destaque
                      </label>
                      <select
                        id="admin-breed"
                        value={dogBreed}
                        onChange={(e) => setDogBreed(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      >
                        {ALL_BREEDS_LIST.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="admin-discipline" className="block text-xs font-medium text-zinc-700 mb-1">
                        Disciplina / Pacote
                      </label>
                      <input
                        id="admin-discipline"
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.discipline.max}
                        value={discipline}
                        onChange={(e) => setDiscipline(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="admin-video-url" className="block text-xs font-medium text-zinc-700 mb-1">
                        Link do vídeo (Facebook / YouTube)
                      </label>
                      <input
                        id="admin-video-url"
                        type="url"
                        maxLength={FIELD_LIMITS.videoUrl.max}
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://www.facebook.com/share/r/..."
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-cover" className="block text-xs font-medium text-zinc-700 mb-1">
                        Foto de capa no Feed
                      </label>
                      <select
                        id="admin-cover"
                        value={coverImage}
                        onChange={(e) => setCoverImage(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      >
                        {COVER_IMAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-outcome" className="block text-xs font-medium text-zinc-700 mb-1">
                      Resumo do resultado (antes e depois)
                    </label>
                    <input
                      id="admin-outcome"
                      type="text"
                      maxLength={FIELD_LIMITS.outcomeSummary.max}
                      value={outcomeSummary}
                      onChange={(e) => setOutcomeSummary(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-desc" className="block text-xs font-medium text-zinc-700 mb-1">
                      Descrição completa
                    </label>
                    <textarea
                      id="admin-desc"
                      rows={3}
                      required
                      maxLength={FIELD_LIMITS.postDescription.max}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={featured}
                        onChange={(e) => setFeatured(e.target.checked)}
                        className="accent-amber-700"
                      />
                      Destacar no topo do Feed público
                    </label>
                    <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notifyUsersOnPublish}
                        onChange={(e) => setNotifyUsersOnPublish(e.target.checked)}
                        className="accent-amber-700"
                      />
                      <Bell className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      Enviar notificação (FCM) aos usuários sobre este novo treino
                    </label>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={publishing || !isAdmin}
                      className="px-6 py-2.5 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {publishing ? 'Publicando...' : 'Publicar Agora no Feed'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6">
                <h3 className="font-display text-2xl font-bold text-zinc-900 mb-1">
                  Publicações Salvas no Banco
                </h3>
                <p className="text-xs text-zinc-500 mb-5">
                  Remova ou acompanhe os vídeos e depoimentos publicados no Feed.
                </p>

                {feedPosts.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-zinc-200 rounded-lg">
                    Nenhuma publicação extra criada ainda.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {feedPosts.map((post) => (
                      <div
                        key={post.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-amber-800 font-medium">
                            {post.type === 'training_video' ? 'Vídeo' : 'Depoimento'} ·{' '}
                            {post.dogBreed}
                          </div>
                          <div className="text-sm font-semibold text-zinc-900 truncate mt-0.5">
                            {post.title}
                          </div>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleDeletePost(post.id)}
                            aria-label={`Excluir ${post.title}`}
                            className="p-2 text-zinc-400 hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 6: CLIENTES & E-MAIL DIÁRIO
           =================================================================== */}
        {activeTab === 'clients' && (
          <div className="space-y-5">
            {!isAdmin && renderFirestoreSyncPrompt()}

            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-bold text-zinc-900">
                    Clientes Cadastrados e Base de E-mail Diário
                  </h2>
                  <p className="text-xs text-zinc-600 mt-1">
                    Filtre por tutor, e-mail, raça ou cidade e exporte a lista CSV.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportDailyEmailCsv}
                  disabled={emailSubscribersCount === 0}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-400" />
                  Exportar CSV ({emailSubscribersCount})
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Filtrar por tutor, e-mail, raça ou cidade..."
                    className="w-full pl-9 pr-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyEmailOptIn}
                    onChange={(e) => setOnlyEmailOptIn(e.target.checked)}
                    className="accent-amber-700"
                  />
                  Apenas inscritos no E-mail Diário
                </label>
              </div>

              {loadingAdminData ? (
                <p className="text-xs text-zinc-500 py-8 text-center">Carregando clientes...</p>
              ) : filteredClients.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-zinc-200 rounded-lg">
                  Nenhum cliente encontrado.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500 font-semibold">
                        <th className="py-3 pr-4">Tutor</th>
                        <th className="py-3 pr-4">Contato</th>
                        <th className="py-3 pr-4">Cão e Raça</th>
                        <th className="py-3 pr-4">Modalidade</th>
                        <th className="py-3">E-mail Diário</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredClients.map((c) => (
                        <tr key={c.userId} className="hover:bg-zinc-50">
                          <td className="py-3.5 pr-4">
                            <div className="font-semibold text-zinc-900">{c.fullName}</div>
                            <div className="text-zinc-500">
                              {c.neighborhood}, {c.city}
                            </div>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="text-zinc-800">{c.email}</div>
                            <div className="font-mono tabular-nums text-zinc-500">{c.phone}</div>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="font-semibold text-zinc-900">{c.primaryDogName}</div>
                            <div className="text-zinc-600">{c.primaryDogBreed}</div>
                          </td>
                          <td className="py-3.5 pr-4 text-zinc-700">
                            {REGISTRATION_MODE_LABELS[c.registrationMode]}
                          </td>
                          <td className="py-3.5">
                            {c.dailyEmailOptIn ? (
                              <span className="font-medium text-emerald-800">
                                Ativo · <span className="font-mono">{c.dailyEmailTime}</span>
                              </span>
                            ) : (
                              <span className="text-zinc-400">Desativado</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 7: VISITAS AGENDADAS & CERTIFICADOS
           =================================================================== */}
        {activeTab === 'orders' && (
          <div className="space-y-5">
            {!isAdmin && renderFirestoreSyncPrompt()}

            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-bold text-zinc-900">
                    Solicitações de Visita (R$ 40) e Treinamentos
                  </h2>
                  <p className="text-xs text-zinc-600 mt-1">
                    Atualize o status para avisar o cliente via FCM e emita o certificado nominal.
                  </p>
                </div>

                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'all' | OrderStatus)}
                  className="px-3.5 py-2 text-xs font-medium border border-zinc-300 rounded-lg bg-white"
                >
                  <option value="all">Todos os status</option>
                  {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              {orderStatusFeedback && (
                <div
                  role="status"
                  className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium flex items-center gap-2"
                >
                  <Bell className="w-4 h-4 shrink-0 text-emerald-700" />
                  <span>{orderStatusFeedback}</span>
                </div>
              )}

              {filteredOrders.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center border border-dashed border-zinc-200 rounded-lg">
                  Nenhuma solicitação registrada neste filtro.
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-5 rounded-xl border border-zinc-200 bg-[#FAFAF9] flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="space-y-1.5 text-xs">
                        <div className="text-zinc-500 font-mono tabular-nums">
                          {order.id.slice(0, 8).toUpperCase()} · Visita: {order.preferredDate} ·{' '}
                          {VISIT_SLOT_LABELS[order.preferredSlot]}
                        </div>
                        <div className="font-display text-2xl font-bold text-zinc-900">
                          {order.packageName} —{' '}
                          <span className="font-mono text-lg text-amber-800 tabular-nums">
                            {formatBRL(order.packagePriceCents)}
                          </span>
                        </div>
                        <div className="text-zinc-700">
                          <strong>Cliente:</strong> {order.clientName} ({order.clientPhone}) ·{' '}
                          <strong>Cão:</strong> {order.dogName} ({order.dogBreed})
                        </div>
                        <div className="text-zinc-600">
                          <strong>Endereço:</strong> {order.addressStreet}, {order.addressNumber} —{' '}
                          {order.addressNeighborhood}, {order.addressCity} (CEP {order.addressCep})
                        </div>
                        <div className="text-zinc-500">
                          <strong>Pagamento:</strong> {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                          {order.notes ? ` · Obs.: ${order.notes}` : ''}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                        <label
                          htmlFor={`status-${order.id}`}
                          className="text-xs font-medium text-zinc-600"
                        >
                          Status (notifica cliente via FCM)
                        </label>
                        <select
                          id={`status-${order.id}`}
                          disabled={updatingOrderId === order.id || !isAdmin}
                          value={order.status}
                          onChange={(e) =>
                            void handleUpdateOrderStatus(order, e.target.value as OrderStatus)
                          }
                          className="px-3.5 py-2 text-xs font-semibold border border-zinc-300 rounded-lg bg-white"
                        >
                          {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                        {order.status !== 'cancelado' && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCertificate({
                                protocolCode: `K9-${order.id.slice(0, 8).toUpperCase()}`,
                                clientName: order.clientName,
                                dogName: order.dogName,
                                dogBreed: order.dogBreed,
                                packageName: order.packageName,
                                issuedDate: order.updatedAt?.toDate
                                  ? order.updatedAt.toDate().toLocaleDateString('pt-BR')
                                  : new Date().toLocaleDateString('pt-BR'),
                                status: order.status,
                              })
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Award className="w-3.5 h-3.5" />
                            Emitir Certificado Oficial
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 8: AVISOS PUSH (FCM) EM MASSA & SENHA DO PAINEL
           =================================================================== */}
        {activeTab === 'security' && (
          <div className="space-y-5">
            {!isAdmin && renderFirestoreSyncPrompt()}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Broadcast FCM Notification */}
              <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Bell className="w-5 h-5 text-amber-800" />
                  <h2 className="font-display text-3xl font-bold text-zinc-900">
                    Disparar Aviso Push (FCM) para Todos
                  </h2>
                </div>
                <p className="text-xs text-zinc-600">
                  Envie comunicados instantâneos sobre novos horários, promoções ou treinos direto
                  para a central de avisos e notificações do navegador ({activeFcmCount} dispositivos
                  ativos).
                </p>

                {broadcastError && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {broadcastError}
                  </div>
                )}
                {broadcastFeedback && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{broadcastFeedback}</span>
                  </div>
                )}

                <form onSubmit={(e) => void handleSendCustomBroadcast(e)} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Título do aviso
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.notificationTitle.max}
                        value={broadcastTitle}
                        onChange={(e) => setBroadcastTitle(e.target.value)}
                        placeholder="Ex.: Agenda de visitas R$ 40 aberta!"
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Etiqueta
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.notificationStatusLabel.max}
                        value={broadcastTag}
                        onChange={(e) => setBroadcastTag(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Mensagem do aviso
                    </label>
                    <textarea
                      rows={3}
                      required
                      maxLength={FIELD_LIMITS.notificationBody.max}
                      value={broadcastBody}
                      onChange={(e) => setBroadcastBody(e.target.value)}
                      placeholder="Escreva o comunicado que será entregue a todos os usuários..."
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sendingBroadcast || !isAdmin}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingBroadcast ? 'Enviando...' : 'Enviar Aviso Push Agora'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Admin Password Security Management */}
              <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-800" />
                  <h3 className="font-display text-2xl font-bold text-zinc-900">
                    Senha do Painel Admin
                  </h3>
                </div>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  {adminSource === 'env'
                    ? 'A senha atual está configurada com segurança via variável de servidor ADMIN_PASSCODE (Settings -> Secrets).'
                    : 'A senha do painel está protegida com hash criptográfico (scrypt) no servidor. Você pode alterá-la abaixo ou fixá-la definitivamente em Settings -> Secrets (ADMIN_PASSCODE).'}
                </p>

                {passChangeErr && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    {passChangeErr}
                  </div>
                )}
                {passChangeMsg && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{passChangeMsg}</span>
                  </div>
                )}

                {adminSource !== 'env' && (
                  <form onSubmit={(e) => void handleChangeAdminPassword(e)} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Senha atual
                      </label>
                      <input
                        type="password"
                        required
                        value={currAdminPass}
                        onChange={(e) => setCurrAdminPass(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 mb-1">
                        Nova senha (mínimo 4 caracteres)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={4}
                        value={nextAdminPass}
                        onChange={(e) => setNextAdminPass(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                    >
                      Atualizar Senha do Painel
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
