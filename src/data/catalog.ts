import type {
  FeedPost,
  OrderStatus,
  PackageId,
  PaymentMethod,
  RegistrationMode,
  VisitSlot,
} from '../types/models';

export const IMAGES = {
  hero: '/src/assets/images/hero_k9_tactical_1795443839934.jpg',
  ramonChoque: '/assets/aistudio/FB_IMG_1795444853181_cbbba68a.jpg',
  ramonHelicoptero: '/assets/aistudio/FB_IMG_1795444847091_f8834b5c.jpg',
  malinois: '/src/assets/images/breed_malinois_guard_1795443838697.jpg',
  germanShepherd: '/src/assets/images/breed_german_shepherd_1795443839064.jpg',
  rottweiler: '/src/assets/images/breed_rottweiler_1795443839134.jpg',
  golden: '/src/assets/images/breed_golden_family_1795443840812.jpg',
  caneCorso: '/src/assets/images/breed_cane_pitbull_1795443839696.jpg',
  companion: '/src/assets/images/breed_urban_companion_1795443842951.jpg',
} as const;

export const COVER_IMAGE_OPTIONS = [
  { label: 'Ramon Pablo — Operações de Choque / BOPE', value: IMAGES.ramonChoque },
  { label: 'Ramon Pablo — Operação K9 Helicóptero', value: IMAGES.ramonHelicoptero },
  { label: 'Treino Tático K9 (Campo)', value: IMAGES.hero },
  { label: 'Pastor Belga Malinois', value: IMAGES.malinois },
  { label: 'Pastor Alemão em Condução', value: IMAGES.germanShepherd },
  { label: 'Rottweiler em Guarda Residencial', value: IMAGES.rottweiler },
  { label: 'Golden Retriever em Obediência', value: IMAGES.golden },
  { label: 'Cane Corso em Permanência', value: IMAGES.caneCorso },
  { label: 'Bulldog Francês e Spitz (Urbano)', value: IMAGES.companion },
] as const;

export interface BreedShowcaseItem {
  id: string;
  name: string;
  group: 'Guarda e Trabalho' | 'Família e Obediência' | 'Companhia Urbana';
  image: string;
  energy: string;
  focusTrack: string;
  recommendedPackage: PackageId;
  summary: string;
}

export const BREED_GALLERY: BreedShowcaseItem[] = [
  {
    id: 'malinois',
    name: 'Pastor Belga Malinois',
    group: 'Guarda e Trabalho',
    image: IMAGES.malinois,
    energy: 'Energia muito alta',
    focusTrack: 'Obediência operacional e guarda tática',
    recommendedPackage: 'treino_600',
    summary:
      'Raça de referência em operações K9. Exige canalização de drive, clareza de comandos sob pressão e rotina diária estruturada.',
  },
  {
    id: 'pastor-alemao',
    name: 'Pastor Alemão',
    group: 'Guarda e Trabalho',
    image: IMAGES.germanShepherd,
    energy: 'Energia alta',
    focusTrack: 'Condução sem guia e proteção familiar',
    recommendedPackage: 'treino_600',
    summary:
      'Equilíbrio exemplar entre inteligência e lealdade. Trabalhamos foco no condutor, autocontrole e proteção consciente do lar.',
  },
  {
    id: 'rottweiler',
    name: 'Rottweiler',
    group: 'Guarda e Trabalho',
    image: IMAGES.rottweiler,
    energy: 'Energia moderada a alta',
    focusTrack: 'Controle de impulso e guarda patrimonial',
    recommendedPackage: 'treino_400',
    summary:
      'Força física combinada com estabilidade emocional. O treino prioriza socialização segura, obediência imediata e postura serena com visitas.',
  },
  {
    id: 'golden-retriever',
    name: 'Golden Retriever e Labrador',
    group: 'Família e Obediência',
    image: IMAGES.golden,
    energy: 'Energia alta',
    focusTrack: 'Passeio sem puxar e etiqueta doméstica',
    recommendedPackage: 'treino_200',
    summary:
      'Cães sociáveis que frequentemente sofrem com euforia excessiva. Ensinamos calma ao receber pessoas, permanência e foco em ambientes abertos.',
  },
  {
    id: 'cane-corso-pitbull',
    name: 'Cane Corso e American Pit Bull',
    group: 'Guarda e Trabalho',
    image: IMAGES.caneCorso,
    energy: 'Energia alta',
    focusTrack: 'Controle de força e dessensibilização',
    recommendedPackage: 'treino_400',
    summary:
      'Treinamento estruturado de liderança justa, leitura corporal e neutralidade diante de estímulos urbanos para total segurança em passeios.',
  },
  {
    id: 'bulldog-spitz',
    name: 'Bulldog Francês e Spitz Alemão',
    group: 'Companhia Urbana',
    image: IMAGES.companion,
    energy: 'Energia moderada',
    focusTrack: 'Rotina de apartamento e controle de latidos',
    recommendedPackage: 'treino_100',
    summary:
      'Disciplina acessível para raças de pequeno porte: limites claros em casa, educação sanitária, redução de ansiedade de separação e socialização.',
  },
];

export const ALL_BREEDS_LIST: string[] = [
  'Pastor Belga Malinois',
  'Pastor Alemão',
  'Rottweiler',
  'Cane Corso',
  'American Pit Bull Terrier',
  'Dobermann',
  'Fila Brasileiro',
  'Dogo Argentino',
  'Boxer',
  'Golden Retriever',
  'Labrador Retriever',
  'Border Collie',
  'Husky Siberiano',
  'Pastor Australiano',
  'Bulldog Francês',
  'Bulldog Inglês',
  'Spitz Alemão (Lulu da Pomerânia)',
  'Shih Tzu',
  'Yorkshire Terrier',
  'Poodle',
  'Beagle',
  'Dachshund (Salsicha)',
  'Pug',
  'Maltês',
  'Chihuahua',
  'Schnauzer Miniatura',
  'Akita Inu',
  'Shiba Inu',
  'American Bully',
  'Staffordshire Bull Terrier',
  'Bull Terrier',
  'Chow Chow',
  'Bernese Mountain Dog',
  'SRD (Sem Raça Definida)',
  'Outra Raça',
];

export interface TrainingPackage {
  id: PackageId;
  code: string;
  name: string;
  subtitle: string;
  priceCents: number;
  installments: number;
  duration: string;
  audience: string;
  includesHomeVisit: boolean;
  deliverables: string[];
  highlighted?: boolean;
}

export const TRAINING_PACKAGES: TrainingPackage[] = [
  {
    id: 'avaliacao_lar',
    code: '01',
    name: 'Visita de Análise no Lar (Diagnóstico K9)',
    subtitle: 'Ramon Pablo vai à sua casa avaliar o cão e indicar qual treinamento é ideal',
    priceCents: 4000,
    installments: 1,
    duration: '1 visita presencial de análise',
    audience: 'Todas as raças e idades',
    includesHomeVisit: true,
    deliverables: [
      'Visita presencial na residência por apenas R$ 40,00 para análise completa do cão',
      'Avaliação prática de temperamento, comportamento, rotina e ambiente da casa',
      'Indicação exata de qual opção de treinamento (R$ 100 a R$ 600) traz melhor resultado',
    ],
  },
  {
    id: 'treino_100',
    code: '02',
    name: 'Treinamento Inicial — Plano R$ 100',
    subtitle: 'Primeiros comandos, correção pontual e orientação prática para o tutor',
    priceCents: 10000,
    installments: 2,
    duration: 'Sessão inicial intensiva + roteiro',
    audience: 'Filhotes, iniciantes e ajustes rápidos',
    includesHomeVisit: true,
    deliverables: [
      'Correção imediata dos principais maus hábitos em casa (pulos, mordidas, latidos)',
      'Introdução aos comandos básicos Senta, Deita e Foco no condutor',
      'Orientação prática para o tutor manter a rotina diária com segurança',
    ],
  },
  {
    id: 'treino_200',
    code: '03',
    name: 'Treinamento Essencial — Plano R$ 200',
    subtitle: 'Obediência básica em casa e início de passeio educado na guia',
    priceCents: 20000,
    installments: 3,
    duration: 'Ciclo essencial · aulas práticas',
    audience: 'Cães de companhia e famílias',
    includesHomeVisit: true,
    deliverables: [
      'Comandos Senta, Deita, Fica e Vem com resposta consistente',
      'Treino de caminhada na guia sem puxar e controle de portão',
      'Acompanhamento de rotina e dicas diárias por e-mail',
    ],
  },
  {
    id: 'treino_300',
    code: '04',
    name: 'Treinamento Intermediário — Plano R$ 300',
    subtitle: 'Socialização urbana, controle de impulso e obediência sob distração',
    priceCents: 30000,
    installments: 4,
    duration: 'Ciclo intermediário · evolução completa',
    audience: 'Cães agitados, jovens ou reativos',
    includesHomeVisit: true,
    deliverables: [
      'Controle de impulso diante de visitas, outros cães e barulhos na rua',
      'Passeio estruturado em ambiente urbano e permanência sob comando',
      'Correção de ansiedade de separação e treinamento prático com a família',
    ],
  },
  {
    id: 'treino_400',
    code: '05',
    name: 'Treinamento Avançado K9 — Plano R$ 400',
    subtitle: 'Disciplina firme, condução técnica e resposta imediata sob pressão',
    priceCents: 40000,
    installments: 6,
    duration: 'Ciclo avançado K9 · alto desempenho',
    audience: 'Raças de médio e grande porte',
    includesHomeVisit: true,
    deliverables: [
      'Obediência avançada com e sem guia em locais com alto nível de distração',
      'Leitura corporal, liderança firme e neutralidade em passeios',
      'Treino direcionado para que o tutor conduza o cão com autoridade e calma',
    ],
  },
  {
    id: 'treino_600',
    code: '06',
    name: 'Treinamento Completo & Guarda K9 — Plano R$ 600',
    subtitle: 'Programa máximo com metodologia operacional BOPE e guarda familiar',
    priceCents: 60000,
    installments: 6,
    duration: 'Programa completo K9 · acompanhamento total',
    audience: 'Raças de guarda, trabalho ou reabilitação total',
    includesHomeVisit: true,
    highlighted: true,
    deliverables: [
      'Análise comportamental completa + protocolo completo de obediência K9',
      'Desenvolvimento de alerta territorial, proteção consciente e comando de cessar',
      'Integração total com todos os moradores da casa e suporte contínuo',
      'Certificado nominal oficial Ramon Pablo K9 (BOPE) entregue na conclusão',
    ],
  },
];

export const REGISTRATION_MODE_OPTIONS: {
  id: RegistrationMode;
  title: string;
  description: string;
  benefit: string;
}[] = [
  {
    id: 'avaliacao_domiciliar',
    title: 'Cadastro Completo + Visita no Lar',
    description:
      'Ideal para quem deseja cadastrar seu cão, contratar um pacote e receber o Ramon Pablo em casa para avaliação e fechamento.',
    benefit: 'Prioridade na agenda de visitas presenciais',
  },
  {
    id: 'boletim_diario',
    title: 'Cadastro de Tutor + E-mail Diário de Treinos',
    description:
      'Entre no banco de dados oficial de alunos e receba diariamente por e-mail exercícios curtos, comandos e bastidores dos treinos.',
    benefit: 'Envio diário de rotinas no horário escolhido',
  },
  {
    id: 'guarda_k9',
    title: 'Cadastro Cães de Guarda e Operacional K9',
    description:
      'Perfil técnico voltado para raças de trabalho, guarda residencial e cães de alto drive que precisam de disciplina estruturada.',
    benefit: 'Triagem técnica para protocolo K9',
  },
];

export const OFFICIAL_FEED_SEED: FeedPost[] = [
  {
    id: 'official-fb-reel-1',
    authorId: 'ramon-pablo-official',
    type: 'training_video',
    title: 'Obediência Operacional e Foco Absoluto Sob Comando',
    description:
      'Demonstração real de condução e resposta imediata em campo. Metodologia aplicada por Ramon Pablo (Policial do BOPE) unindo firmeza, equilíbrio emocional e clareza na comunicação com o cão.',
    discipline: 'Obediência Tática K9',
    dogBreed: 'Pastor Belga Malinois',
    videoUrl: 'https://www.facebook.com/share/r/1BNxpzEtZo/',
    coverImage: IMAGES.ramonHelicoptero,
    clientName: '',
    dogName: 'Unidade K9',
    outcomeSummary: 'Resposta instantânea a comandos verbais e gestuais sem perda de foco.',
    rating: 5,
    featured: true,
    isSeed: true,
    publishedLabel: 'Vídeo oficial · Facebook Reels',
  },
  {
    id: 'official-fb-reel-2',
    authorId: 'ramon-pablo-official',
    type: 'training_video',
    title: 'Controle de Impulso, Postura e Condução Técnica',
    description:
      'Treino prático de autocontrole e transições rápidas de comando. Mostra como construir um cão seguro, obediente e pronto para responder sob qualquer estímulo ambiental.',
    discipline: 'Controle de Impulso e Guarda',
    dogBreed: 'Cães de Trabalho e Guarda',
    videoUrl: 'https://www.facebook.com/share/r/18XaEmBkuj/',
    coverImage: IMAGES.ramonChoque,
    clientName: '',
    dogName: 'Treino em Campo',
    outcomeSummary: 'Controle total do drive sem comprometer a confiança do cão no condutor.',
    rating: 5,
    featured: true,
    isSeed: true,
    publishedLabel: 'Vídeo oficial · Facebook Reels',
  },
  {
    id: 'official-fb-post-3',
    authorId: 'ramon-pablo-official',
    type: 'training_video',
    title: 'Bastidores do Treinamento — Disciplina Diária com Ramon Pablo (BOPE)',
    description:
      'Publicação oficial de acompanhamento das rotinas de treinamento. Consistência diária, avaliação individual de cada raça e resultados sólidos para tutores e famílias.',
    discipline: 'Rotina de Adestramento',
    dogBreed: 'Múltiplas Raças',
    videoUrl: 'https://www.facebook.com/share/p/1D4gTNoD9s/',
    coverImage: IMAGES.germanShepherd,
    clientName: '',
    dogName: 'Equipe Ramon Pablo K9',
    outcomeSummary: 'Disciplina progressiva adaptada à rotina real do tutor e da família.',
    rating: 5,
    featured: true,
    isSeed: true,
    publishedLabel: 'Publicação oficial · Facebook',
  },
  {
    id: 'seed-review-1',
    authorId: 'ramon-pablo-official',
    type: 'client_review',
    title: 'De passeios impossíveis a caminhadas calmas sem puxar a guia',
    description:
      'O Thor (Rottweiler de 48 kg) avançava no portão e puxava muito na rua. Depois da avaliação em casa com o Ramon e do pacote de Obediência e Guarda, hoje ele caminha ao meu lado solto no quintal e respeita cada visitante.',
    discipline: 'Guarda e Disciplina Tática K9',
    dogBreed: 'Rottweiler',
    videoUrl: '',
    coverImage: IMAGES.rottweiler,
    clientName: 'Marcos Vinícius Almeida',
    dogName: 'Thor',
    outcomeSummary: 'Redução total de reatividade no portão em 6 semanas de treino presencial.',
    rating: 5,
    featured: false,
    isSeed: true,
    publishedLabel: 'Cliente verificado · Barra da Tijuca',
  },
  {
    id: 'seed-review-2',
    authorId: 'ramon-pablo-official',
    type: 'client_review',
    title: 'Convivência tranquila com crianças e obediência imediata em casa',
    description:
      'Nossa Golden Retriever Maya pulava em todo mundo e destruía móveis quando ficava sozinha. O Ramon avaliou nossa casa, ajustou toda a rotina e em 8 semanas a transformação foi completa.',
    discipline: 'Obediência Essencial e Socialização',
    dogBreed: 'Golden Retriever',
    videoUrl: '',
    coverImage: IMAGES.golden,
    clientName: 'Fernanda Costa e Família',
    dogName: 'Maya',
    outcomeSummary: 'Domínio de todos os comandos básicos e fim da ansiedade de separação.',
    rating: 5,
    featured: false,
    isSeed: true,
    publishedLabel: 'Cliente verificado · Recreio dos Bandeirantes',
  },
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; toneClass: string }
> = {
  aguardando_pagamento: {
    label: 'Aguardando confirmação',
    description: 'Reserva registrada — aguardando envio do PIX ou confirmação do agendamento.',
    toneClass: 'text-amber-800 bg-amber-50 border-amber-200',
  },
  visita_agendada: {
    label: 'Visita agendada no lar',
    description: 'Data confirmada para avaliação presencial do cão com Ramon Pablo.',
    toneClass: 'text-sky-800 bg-sky-50 border-sky-200',
  },
  analise_concluida: {
    label: 'Análise comportamental concluída',
    description: 'Diagnóstico realizado na residência — plano pronto para início do pacote.',
    toneClass: 'text-indigo-800 bg-indigo-50 border-indigo-200',
  },
  pacote_ativo: {
    label: 'Pacote em andamento',
    description: 'Sessões práticas e acompanhamento comportamental ativos.',
    toneClass: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  concluido: {
    label: 'Treinamento concluído',
    description: 'Protocolo finalizado com sucesso e orientações de manutenção entregues.',
    toneClass: 'text-zinc-800 bg-zinc-100 border-zinc-300',
  },
  cancelado: {
    label: 'Cancelado',
    description: 'Agendamento encerrado pelo cliente ou administração.',
    toneClass: 'text-rose-800 bg-rose-50 border-rose-200',
  },
};

export const VISIT_SLOT_LABELS: Record<VisitSlot, string> = {
  manha_08_11: 'Manhã (08h às 11h)',
  tarde_14_17: 'Tarde (14h às 17h)',
  noite_18_20: 'Fim de tarde / Noite (18h às 20h)',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'PIX à vista (5% de desconto)',
  cartao_parcelado: 'Cartão de Crédito (até 12x)',
  fechamento_visita: 'Reserva + Fechamento na Visita',
};

export const REGISTRATION_MODE_LABELS: Record<RegistrationMode, string> = {
  avaliacao_domiciliar: 'Cadastro Completo + Visita',
  boletim_diario: 'Tutor + E-mail Diário',
  guarda_k9: 'Guarda e Operacional K9',
};

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
