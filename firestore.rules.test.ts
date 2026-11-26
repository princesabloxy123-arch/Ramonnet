/**
 * Phase 0 Security Test Specification for Ramon Pablo K9 Firestore Rules.
 * Verifies that all 12 adversarial "Dirty Dozen" payloads result in PERMISSION_DENIED.
 *
 * Run against Firebase Emulator Suite with @firebase/rules-unit-testing when testing locally.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
  };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on ClientProfile',
    operation: 'create',
    path: '/clients/userA',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      userId: 'userA',
      fullName: 'Carlos Silva',
      email: 'cliente@exemplo.com',
      phone: '21999990000',
      city: 'Rio de Janeiro',
      neighborhood: 'Barra da Tijuca',
      registrationMode: 'avaliacao_domiciliar',
      primaryDogName: 'Thor',
      primaryDogBreed: 'Pastor Belga Malinois',
      dailyEmailOptIn: true,
      dailyEmailTime: '07:00',
      referralSource: 'instagram',
      role: 'admin',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Client Create',
    operation: 'create',
    path: '/clients/userB',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      userId: 'userB',
      fullName: 'Spoofed User',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Admin Spoofing',
    operation: 'create',
    path: '/feed_posts/post1',
    actor: { uid: 'attacker', email: 'princesabloxy123@gmail.com', emailVerified: false },
    payload: {
      authorId: 'attacker',
      type: 'training_video',
      title: 'Spoofed Post',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/clients/userB',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unfiltered Orders List Scraping',
    operation: 'list',
    path: '/orders',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphaned Order Creation without Client Profile',
    operation: 'create',
    path: '/orders/order_orphan_1',
    actor: { uid: 'unregisteredUser', email: 'novo@exemplo.com', emailVerified: true },
    payload: {
      userId: 'unregisteredUser',
      packageId: 'avaliacao_lar',
      status: 'aguardando_pagamento',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Order Status Shortcutting on Create',
    operation: 'create',
    path: '/orders/order_shortcut_1',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      userId: 'userA',
      packageId: 'guarda_tatica_k9',
      status: 'pacote_ativo',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal State Mutation by Client',
    operation: 'update',
    path: '/orders/order_completed_1',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      preferredDate: '2026-12-20',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Non-Admin Feed Post Creation',
    operation: 'create',
    path: '/feed_posts/unauthorized_video',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      authorId: 'userA',
      type: 'training_video',
      title: 'Unauthorized Upload',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Document ID Poisoning Attack',
    operation: 'create',
    path: `/orders/${'a'.repeat(200)}`,
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      userId: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Allowed Update Field',
    operation: 'update',
    path: '/clients/userA',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      phone: '9'.repeat(500),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Escalation',
    operation: 'create',
    path: '/admins/userA',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      uid: 'userA',
      email: 'cliente@exemplo.com',
      displayName: 'Fake Admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Cross-User FCM Token Read Attempt',
    operation: 'get',
    path: '/fcm_subscriptions/userB',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Non-Admin Notification Broadcast Spoof',
    operation: 'create',
    path: '/notifications/fake_alert_1',
    actor: { uid: 'userA', email: 'cliente@exemplo.com', emailVerified: true },
    payload: {
      createdBy: 'userA',
      type: 'new_training',
      audience: 'all',
      targetUserId: '',
      relatedId: 'post1',
      title: 'Aviso falso',
      body: 'Tentativa de disparo não autorizado',
      statusLabel: '',
    },
    expected: 'PERMISSION_DENIED',
  },
];
