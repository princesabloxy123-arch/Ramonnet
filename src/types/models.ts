import type { Timestamp } from 'firebase/firestore';

export type RegistrationMode = 'avaliacao_domiciliar' | 'boletim_diario' | 'guarda_k9';
export type DailyEmailTime = '07:00' | '12:00' | '19:00';
export type DogTemperament = 'docil' | 'energetico' | 'protetor' | 'reativo' | 'timido';
export type PackageId =
  | 'avaliacao_lar'
  | 'treino_100'
  | 'treino_200'
  | 'treino_300'
  | 'treino_400'
  | 'treino_600'
  | 'obediencia_essencial'
  | 'guarda_tatica_k9'
  | 'imersao_familiar';
export type PaymentMethod = 'pix' | 'cartao_parcelado' | 'fechamento_visita';
export type VisitSlot = 'manha_08_11' | 'tarde_14_17' | 'noite_18_20';
export type OrderStatus =
  | 'aguardando_pagamento'
  | 'visita_agendada'
  | 'analise_concluida'
  | 'pacote_ativo'
  | 'concluido'
  | 'cancelado';
export type FeedPostType = 'training_video' | 'client_review';

/**
 * Verbatim volumetric limits synchronized with firebase-blueprint.json & firestore.rules.
 */
export const FIELD_LIMITS = {
  fullName: { min: 2, max: 120 },
  email: { min: 5, max: 150 },
  phone: { min: 8, max: 25 },
  city: { min: 2, max: 80 },
  neighborhood: { min: 2, max: 80 },
  dogName: { min: 1, max: 60 },
  breed: { min: 2, max: 80 },
  referralSource: { min: 1, max: 60 },
  goal: { min: 3, max: 120 },
  notes: { min: 0, max: 500 },
  addressStreet: { min: 3, max: 140 },
  addressNumber: { min: 1, max: 20 },
  addressCep: { min: 8, max: 12 },
  preferredDate: { min: 8, max: 20 },
  postTitle: { min: 3, max: 140 },
  postDescription: { min: 10, max: 1000 },
  discipline: { min: 2, max: 80 },
  videoUrl: { min: 0, max: 350 },
  coverImage: { min: 3, max: 250 },
  clientName: { min: 0, max: 100 },
  outcomeSummary: { min: 0, max: 220 },
  fcmToken: { min: 0, max: 512 },
  notificationTitle: { min: 3, max: 140 },
  notificationBody: { min: 5, max: 350 },
  notificationStatusLabel: { min: 0, max: 60 },
} as const;

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';
export type FcmPlatform = 'web_fcm' | 'web_browser';
export type AppNotificationType = 'new_training' | 'visit_status_update';
export type NotificationAudience = 'all' | 'user';

export interface FcmSubscription {
  userId: string;
  token: string;
  permission: NotificationPermissionState;
  notifyNewTrainings: boolean;
  notifyVisitStatus: boolean;
  platform: FcmPlatform;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  createdBy: string;
  type: AppNotificationType;
  audience: NotificationAudience;
  targetUserId: string;
  relatedId: string;
  title: string;
  body: string;
  statusLabel: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ClientProfile {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  neighborhood: string;
  registrationMode: RegistrationMode;
  primaryDogName: string;
  primaryDogBreed: string;
  dailyEmailOptIn: boolean;
  dailyEmailTime: DailyEmailTime;
  referralSource: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DogRecord {
  id: string;
  userId: string;
  dogName: string;
  breed: string;
  ageMonths: number;
  weightKg: number;
  temperament: DogTemperament;
  goal: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface TrainingOrder {
  id: string;
  userId: string;
  clientName: string;
  clientPhone: string;
  dogName: string;
  dogBreed: string;
  packageId: PackageId;
  packageName: string;
  packagePriceCents: number;
  paymentMethod: PaymentMethod;
  addressStreet: string;
  addressNumber: string;
  addressNeighborhood: string;
  addressCity: string;
  addressCep: string;
  preferredDate: string;
  preferredSlot: VisitSlot;
  notes: string;
  status: OrderStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FeedPost {
  id: string;
  authorId: string;
  type: FeedPostType;
  title: string;
  description: string;
  discipline: string;
  dogBreed: string;
  videoUrl: string;
  coverImage: string;
  clientName: string;
  dogName: string;
  outcomeSummary: string;
  rating: number;
  featured: boolean;
  isSeed?: boolean;
  publishedLabel?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export function sanitizeStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}
