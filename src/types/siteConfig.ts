import { IMAGES, TRAINING_PACKAGES, type TrainingPackage } from '../data/catalog';
import type { PackageId } from './models';

export interface EditablePackageConfig extends TrainingPackage {
  enabled: boolean;
}

export interface SiteConfig {
  brandName: string;
  trainerTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroBannerNotice: string;
  heroBackgroundImage: string;
  heroPortraitImage: string;
  footerDescription: string;

  whatsappNumber: string;
  whatsappCardTitle: string;
  whatsappCardSubtitle: string;
  whatsappDefaultMessage: string;

  facebookVideoUrl: string;
  facebookReel2Url: string;
  facebookPost3Url: string;

  topPlayTitle: string;
  topPlayDefaultOpen: boolean;

  showTicker: boolean;
  showTopPlay: boolean;
  showHeroSection: boolean;
  showBreedGallery: boolean;
  showPackagesSection: boolean;
  showRegistrationSection: boolean;
  showFloatingWhatsApp: boolean;
  showCertificateButton: boolean;

  tickerMessages: string[];
  packages: EditablePackageConfig[];
  updatedAt: string;
}

export const DEFAULT_TICKER_MESSAGES: string[] = [
  'K9 TREINADOR · Ramon Pablo (BOPE)',
  'Treino de Obediência Tática e Guarda',
  'Condução sem Guia · Avaliação no Lar',
  'Certificado Oficial em Cada Treinamento',
  'Receba Rotinas Diárias por E-mail',
  'Controle de Impulso e Socialização',
  'Galeria de Raças · Pequeno, Médio e Grande Porte',
];

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'Ramon Pablo K9',
  trainerTagline:
    'Ramon Pablo · Policial do BOPE (PM-AP) · Adestramento K9 com Certificado',
  heroTitle: 'Disciplina operacional, avaliação no lar e certificado oficial',
  heroSubtitle:
    'Explore o painel abaixo com feed de vídeos, galeria de raças, pacotes de treinamento e cadastro para e-mail diário.',
  heroPrimaryCta: 'Agendar Visita no Lar',
  heroBannerNotice: '',
  heroBackgroundImage: IMAGES.ramonChoque,
  heroPortraitImage: IMAGES.ramonHelicoptero,
  footerDescription:
    'Treinamento comportamental, obediência operacional e guarda familiar conduzido por Ramon Pablo, policial do BOPE (PM-AP). Atendimento domiciliar sob agendamento com certificado oficial em cada treinamento.',

  whatsappNumber: '559691879117',
  whatsappCardTitle: 'Atendimento Automático · Zap do Ramon',
  whatsappCardSubtitle:
    'Tire dúvidas no Chat Robô agora ou envie sua mensagem direto para +55 96 9187-9117.',
  whatsappDefaultMessage:
    'Olá, Treinador Ramon Pablo! Quero falar sobre adestramento, visita de análise (R$ 40) e opções de treinamento.',

  facebookVideoUrl: 'https://www.facebook.com/share/r/1BNxpzEtZo/',
  facebookReel2Url: 'https://www.facebook.com/share/r/18XaEmBkuj/',
  facebookPost3Url: 'https://www.facebook.com/share/p/1D4gTNoD9s/',

  topPlayTitle: 'Top Play',
  topPlayDefaultOpen: false,

  showTicker: true,
  showTopPlay: false,
  showHeroSection: true,
  showBreedGallery: true,
  showPackagesSection: true,
  showRegistrationSection: true,
  showFloatingWhatsApp: true,
  showCertificateButton: true,

  tickerMessages: [...DEFAULT_TICKER_MESSAGES],
  packages: TRAINING_PACKAGES.map((pkg) => ({
    ...pkg,
    deliverables: [...pkg.deliverables],
    enabled: true,
  })),
  updatedAt: new Date(0).toISOString(),
};

export const ALLOWED_PACKAGE_IDS: PackageId[] = [
  'avaliacao_lar',
  'treino_100',
  'treino_200',
  'treino_300',
  'treino_400',
  'treino_600',
  'obediencia_essencial',
  'guarda_tatica_k9',
  'imersao_familiar',
];
