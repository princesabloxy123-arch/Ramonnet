import { useState } from 'react';
import { Bell, Lock, Menu, Play, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { IMAGES } from '../data/catalog';
import { SafeImage } from './SafeImage';

export type ActiveView = 'home' | 'client' | 'admin';

interface HeaderProps {
  activeView: ActiveView;
  onNavigateView: (view: ActiveView, sectionId?: string) => void;
  onOpenBooking: () => void;
  onOpenNotifications: () => void;
  videoOpen: boolean;
  onToggleVideo: () => void;
}

function TacticalSkullEmblem() {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="w-8 h-8 shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="8"
        fill="#171B1F"
        stroke="#D97706"
        strokeWidth="1.5"
      />
      {/* Tactical blade behind skull */}
      <path
        d="M20 5L22.2 10.5L20 34.5L17.8 10.5L20 5Z"
        fill="#F59E0B"
        fillOpacity="0.85"
      />
      {/* Stylized skull cranium */}
      <path
        d="M20 9.5C14.75 9.5 11 13.1 11 18C11 20.9 12.45 23.15 14.3 24.45V27.2C14.3 28.2 15.1 29 16.1 29H23.9C24.9 29 25.7 28.2 25.7 27.2V24.45C27.55 23.15 29 20.9 29 18C29 13.1 25.25 9.5 20 9.5Z"
        fill="#F4F4F5"
      />
      {/* Eye sockets */}
      <ellipse cx="16.4" cy="18.2" rx="2.1" ry="2.4" fill="#0E1113" />
      <ellipse cx="23.6" cy="18.2" rx="2.1" ry="2.4" fill="#0E1113" />
      {/* Nasal cavity */}
      <path d="M20 20.6L18.7 23.2H21.3L20 20.6Z" fill="#0E1113" />
      {/* Jaw teeth lines */}
      <path
        d="M17.2 26V29M20 26V29M22.8 26V29"
        stroke="#0E1113"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TrainerFlagPhotoMini() {
  return (
    <span className="relative inline-flex w-9 h-6 rounded-[4px] overflow-hidden border border-amber-500/70 shrink-0 shadow-xs">
      <SafeImage
        src={IMAGES.ramonChoque}
        alt="Bandeira K9 misturada com foto do Treinador Ramon Pablo"
        fallbackTitle="K9"
        className="w-full h-full object-cover object-top"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-tr from-[#0E1113]/70 via-amber-500/35 to-emerald-600/45 mix-blend-multiply"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-emerald-500 via-amber-400 to-zinc-900"
      />
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent"
      />
    </span>
  );
}

const TICKER_PHOTOS = [
  IMAGES.ramonChoque,
  IMAGES.malinois,
  IMAGES.germanShepherd,
  IMAGES.rottweiler,
  IMAGES.golden,
  IMAGES.caneCorso,
  IMAGES.companion,
] as const;

export function Header({
  activeView,
  onNavigateView,
  onOpenBooking,
  onOpenNotifications,
  videoOpen,
  onToggleVideo,
}: HeaderProps) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { config, adminAuthenticated } = useSiteConfig();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (view: ActiveView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigateView(view, sectionId);
  };

  const tickerItems = config.tickerMessages.map((label, idx) => ({
    label,
    photo: TICKER_PHOTOS[idx % TICKER_PHOTOS.length],
  }));

  return (
    <header className="sticky top-0 z-40 bg-[#0E1113]/95 backdrop-blur-md border-b border-zinc-800/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Zone 1: Brand wordmark + Tactical Skull Emblem + Video Play right beside Ramon Pablo K9 + Scrolling K9 Ticker */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => handleNavClick('home', 'topo')}
            className="flex items-center gap-2 text-left group cursor-pointer shrink-0"
          >
            <TacticalSkullEmblem />
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white group-hover:text-amber-400 transition-colors whitespace-nowrap shrink-0">
              {config.brandName || 'Ramon Pablo K9'}
            </span>
          </button>

          {/* Compact animated Video Play button right next to Ramon Pablo K9 */}
          {config.showTopPlay && (
            <button
              type="button"
              onClick={onToggleVideo}
              aria-pressed={videoOpen}
              aria-label={
                videoOpen
                  ? 'Minimizar vídeo Top Play de Ramon Pablo'
                  : 'Abrir vídeo Top Play de Ramon Pablo'
              }
              className={`animate-play-btn-float inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                videoOpen
                  ? 'bg-amber-500 text-zinc-950 border-amber-400 hover:bg-amber-400'
                  : 'bg-[#171C20] text-amber-300 border-amber-500/70 hover:bg-amber-500 hover:text-zinc-950'
              }`}
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                  videoOpen ? 'bg-zinc-950 text-amber-400' : 'bg-amber-500 text-zinc-950'
                }`}
              >
                <Play className="w-2.5 h-2.5 fill-current" />
              </span>
              <span>Play</span>
            </button>
          )}

          {/* Scrolling training notification ticker with trainer flag & tiny gallery photos */}
          {config.showTicker && tickerItems.length > 0 && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'feed')}
              aria-label="Notificações rolantes dos treinos K9 — ir para o feed"
              className="hidden xl:flex items-center gap-2 w-[205px] 2xl:w-[255px] h-9 px-2 rounded-lg bg-[#151A1E] border border-amber-500/45 overflow-hidden cursor-pointer shrink-0 hover:border-amber-400 transition-colors"
            >
              <TrainerFlagPhotoMini />
              <div className="relative flex-1 overflow-hidden">
                <div className="animate-k9-marquee items-center gap-5">
                  {[...tickerItems, ...tickerItems].map((item, idx) => (
                    <span
                      key={`${item.label}-${idx}`}
                      className="inline-flex items-center gap-2 text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0"
                    >
                      <span className="w-6 h-6 rounded-md overflow-hidden border border-amber-500/50 shrink-0 bg-zinc-900">
                        <SafeImage
                          src={item.photo}
                          alt={item.label}
                          fallbackTitle="K9"
                          className="w-full h-full object-cover"
                        />
                      </span>
                      <span className="text-amber-400 font-semibold">K9</span>
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-5 text-sm font-medium text-zinc-300"
        >
          <button
            type="button"
            onClick={() => handleNavClick('home', 'feed')}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
              activeView === 'home' ? 'border-transparent hover:border-amber-500' : 'border-transparent'
            }`}
          >
            Feed
          </button>
          {config.showBreedGallery && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'racas')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent hover:border-amber-500"
            >
              Raças
            </button>
          )}
          {config.showPackagesSection && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'pacotes')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent hover:border-amber-500"
            >
              Pacotes
            </button>
          )}
          {config.showRegistrationSection && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'cadastro')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 border-transparent hover:border-amber-500"
            >
              Cadastro
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => handleNavClick('client')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                activeView === 'client'
                  ? 'text-amber-400 border-amber-500'
                  : 'text-zinc-200 hover:text-white border-transparent hover:border-amber-500'
              }`}
            >
              Minha Área
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
              activeView === 'admin'
                ? 'text-amber-400 border-amber-500'
                : adminAuthenticated
                  ? 'text-amber-300 hover:text-amber-200 border-transparent hover:border-amber-500'
                  : 'text-zinc-400 hover:text-amber-300 border-transparent hover:border-amber-500'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Admin
          </button>
        </nav>

        {/* Zone 3: Functional FCM Alerts button + primary CTA button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={
              unreadCount > 0
                ? `Abrir avisos e notificações (${unreadCount} não lidas)`
                : 'Abrir avisos e notificações FCM'
            }
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-200 hover:text-amber-400 hover:bg-zinc-800 border border-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-zinc-950 font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBooking}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-zinc-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Agendar Visita
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-zinc-200 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      {mobileOpen && (
        <div className="md:hidden bg-[#121619] border-t border-zinc-800 px-4 py-4 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick('home', 'feed')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
          >
            Feed de Treinos
          </button>
          {config.showBreedGallery && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'racas')}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
            >
              Galeria de Raças
            </button>
          )}
          {config.showPackagesSection && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'pacotes')}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
            >
              Visita (R$ 40) e Treinos
            </button>
          )}
          {config.showRegistrationSection && (
            <button
              type="button"
              onClick={() => handleNavClick('home', 'cadastro')}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
            >
              Cadastro e E-mail Diário
            </button>
          )}
          {user && (
            <button
              type="button"
              onClick={() => handleNavClick('client')}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 rounded-lg cursor-pointer"
            >
              Minha Área do Cliente
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNavClick('admin')}
            className="flex items-center gap-2 w-full text-left px-3 py-2.5 text-sm font-semibold text-amber-400 hover:bg-zinc-800 rounded-lg cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            Painel Administrativo (Ramon)
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenBooking();
              }}
              className="w-full px-4 py-2.5 text-sm font-semibold text-zinc-950 bg-amber-500 rounded-lg hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Agendar Visita no Lar (R$ 40)
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
