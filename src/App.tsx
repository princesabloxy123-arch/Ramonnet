/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Award, ExternalLink, Lock, Megaphone } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { BreedGallerySection } from './components/BreedGallerySection';
import { BreedRail } from './components/BreedRail';
import { ClientAreaSection } from './components/ClientAreaSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedSection } from './components/FeedSection';
import { FloatingTrainerDock } from './components/FloatingTrainerDock';
import {
  FloatingVideoPlayer,
  type VideoPlayerMode,
} from './components/FloatingVideoPlayer';
import { Header, type ActiveView } from './components/Header';
import { NotificationCenterDrawer } from './components/NotificationCenterDrawer';
import { NotificationToast } from './components/NotificationToast';
import { PackageBookingModal } from './components/PackageBookingModal';
import { PackagesSection } from './components/PackagesSection';
import { RegistrationSection } from './components/RegistrationSection';
import { SafeImage } from './components/SafeImage';
import {
  TrainingCertificateModal,
  type CertificateData,
} from './components/TrainingCertificateModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { SiteConfigProvider, useSiteConfig } from './context/SiteConfigContext';
import { IMAGES, type TrainingPackage } from './data/catalog';
import type { AppNotification } from './types/models';

type HubTab = 'treinos' | 'cliente';

function AppShell() {
  const { user, isAdmin, clientProfile } = useAuth();
  const { config, activePackages, adminAuthenticated } = useSiteConfig();

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [activeHubTab, setActiveHubTab] = useState<HubTab>('treinos');
  const [preselectedBreed, setPreselectedBreed] = useState('');
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<TrainingPackage | null>(null);
  const [certificateData, setCertificateData] = useState<CertificateData | null>(null);
  const [videoMode, setVideoMode] = useState<VideoPlayerMode>('mini');
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  const hubContainerRef = useRef<HTMLDivElement | null>(null);
  const mainPaneScrollRef = useRef<HTMLDivElement | null>(null);
  const sideRailScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!config.topPlayDefaultOpen) {
      setVideoMode('minimized');
    }
  }, [config.topPlayDefaultOpen]);

  const scrollInsideMainPane = (sectionId?: string) => {
    setTimeout(() => {
      if (hubContainerRef.current) {
        hubContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (!sectionId) {
        mainPaneScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const target = document.getElementById(sectionId);
      const scroller = mainPaneScrollRef.current;
      if (target && scroller) {
        const topOffset =
          target.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top +
          scroller.scrollTop;
        scroller.scrollTo({ top: Math.max(0, topOffset), behavior: 'smooth' });
      }
    }, 80);
  };

  const handleNavigateView = (view: ActiveView, sectionId?: string) => {
    setActiveView(view);
    if (view !== 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!sectionId || sectionId === 'topo') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (sectionId === 'feed' || sectionId === 'racas') {
      setActiveHubTab('treinos');
      scrollInsideMainPane(sectionId);
    } else if (sectionId === 'pacotes' || sectionId === 'cadastro') {
      setActiveHubTab('cliente');
      scrollInsideMainPane(sectionId);
    }
  };

  const handleSelectBreedForRegistration = (breedName: string) => {
    setPreselectedBreed(breedName);
    setActiveView('home');
    setActiveHubTab('cliente');
    scrollInsideMainPane('cadastro');
  };

  const handleOpenBooking = (pkg: TrainingPackage | null = null) => {
    setSelectedPackage(pkg);
    setBookingModalOpen(true);
  };

  const handlePreviewPackageCertificate = (pkg: TrainingPackage) => {
    setCertificateData({
      protocolCode: 'K9-2026-OFICIAL',
      clientName: clientProfile?.fullName || user?.displayName || 'Nome do Tutor',
      dogName: clientProfile?.primaryDogName || 'Zeus',
      dogBreed: clientProfile?.primaryDogBreed || 'Pastor Belga Malinois',
      packageName: pkg.name,
      issuedDate: new Date().toLocaleDateString('pt-BR'),
      status: 'modelo',
    });
  };

  const handleSelectNotification = (notif: AppNotification) => {
    if (notif.type === 'visit_status_update' && user) {
      handleNavigateView('client');
      return;
    }
    handleNavigateView('home', 'feed');
  };

  const certPreviewPkg =
    activePackages.find((p) => p.highlighted) ??
    activePackages[activePackages.length - 1] ??
    activePackages[0];

  return (
    <div id="topo" className="min-h-screen flex flex-col bg-[#F7F7F5] text-zinc-900">
      <Header
        activeView={activeView}
        onNavigateView={handleNavigateView}
        onOpenBooking={() => handleOpenBooking(null)}
        onOpenNotifications={() => setNotifDrawerOpen(true)}
        videoOpen={videoMode !== 'minimized'}
        onToggleVideo={() =>
          setVideoMode((prev) => (prev === 'minimized' ? 'mini' : 'minimized'))
        }
      />

      {activeView === 'admin' && (
        <AdminPanel
          onBackHome={() => handleNavigateView('home', 'feed')}
          onOpenCertificate={(cert) => setCertificateData(cert)}
        />
      )}

      {activeView === 'client' && (
        <ClientAreaSection
          onOpenBooking={() => handleOpenBooking(null)}
          onGoToRegistration={() => handleNavigateView('home', 'cadastro')}
          onBackHome={() => handleNavigateView('home', 'feed')}
          onOpenCertificate={(cert) => setCertificateData(cert)}
        />
      )}

      {activeView === 'home' && (
        <main className="flex-1">
          {/* Optional Admin Announcement Strip */}
          {config.heroBannerNotice.trim().length > 0 && (
            <div className="bg-amber-500 text-zinc-950 border-b border-amber-600/30">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-center">
                <Megaphone className="w-4 h-4 shrink-0" />
                <span>{config.heroBannerNotice}</span>
              </div>
            </div>
          )}

          {/* Compact Top Intro Strip with Ramon Pablo's real photo as full-bleed background */}
          {config.showHeroSection && (
            <section className="relative bg-[#0E1113] text-white border-b border-zinc-800 overflow-hidden">
              <img
                src={config.heroBackgroundImage || IMAGES.ramonChoque}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover object-[center_22%] opacity-80 brightness-115 contrast-105 pointer-events-none select-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0E1113]/72 via-[#0E1113]/42 to-[#0E1113]/18 pointer-events-none" />

              <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
                <div
                  className={`flex flex-col sm:flex-row sm:items-center gap-5 min-w-0 ${
                    config.showTopPlay && videoMode === 'mini' ? 'lg:pr-[194px]' : ''
                  }`}
                >
                  <div className="relative w-28 h-28 sm:w-36 sm:h-36 lg:w-40 lg:h-40 rounded-2xl overflow-hidden border-2 border-amber-500/80 shrink-0 shadow-xl">
                    <SafeImage
                      src={config.heroPortraitImage || IMAGES.ramonHelicoptero}
                      alt="Ramon Pablo com cão K9 — Policial do BOPE PM-AP"
                      fallbackTitle="Ramon Pablo"
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-tr from-[#0E1113]/75 via-transparent to-emerald-700/20 pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-600 via-amber-400 to-zinc-950"
                    />
                    <div className="absolute bottom-0 inset-x-0 px-2.5 py-1.5 bg-[#0E1113]/85 border-t border-amber-500/50 flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-semibold text-amber-400 tracking-wide">
                        K9 TREINADOR
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-zinc-200">
                        BOPE
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-medium text-amber-400">
                      {config.trainerTagline}
                    </p>
                    <h1
                      className="font-display font-bold text-white leading-none tracking-tight mt-1"
                      style={{
                        fontSize: 'clamp(1.85rem, 3vw, 2.75rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {config.heroTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-200 mt-1.5 max-w-2xl">
                      {config.heroSubtitle}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleOpenBooking(null)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {config.heroPrimaryCta || 'Agendar Visita no Lar'}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      {config.showCertificateButton && certPreviewPkg && (
                        <button
                          type="button"
                          onClick={() => handlePreviewPackageCertificate(certPreviewPkg)}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-100 bg-zinc-950/60 border border-zinc-600 hover:border-amber-500/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Award className="w-4 h-4 text-amber-400" />
                          Certificado
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Unified Interactive Feed Panel with Two Tabs and Dual Independent Scrollbars */}
          <section
            ref={hubContainerRef}
            className="py-6 sm:py-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-16"
          >
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-sm">
              {/* Panel Top Bar: Two Tabs + Quick Anchors */}
              <div className="bg-[#121619] border-b border-zinc-800 px-4 sm:px-6 py-3.5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Abas do painel principal"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full md:w-auto"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeHubTab === 'treinos'}
                      onClick={() => {
                        setActiveHubTab('treinos');
                        mainPaneScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`px-4 py-2.5 text-left rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        activeHubTab === 'treinos'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 border border-zinc-800'
                      }`}
                    >
                      <span className="block text-sm leading-tight">
                        01. Feed de Treinos e Raças
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          activeHubTab === 'treinos' ? 'text-zinc-900/80' : 'text-zinc-400'
                        }`}
                      >
                        Vídeos do Ramon, clientes satisfeitos e galeria
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeHubTab === 'cliente'}
                      onClick={() => {
                        setActiveHubTab('cliente');
                        mainPaneScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`px-4 py-2.5 text-left rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        activeHubTab === 'cliente'
                          ? 'bg-amber-500 text-zinc-950 font-semibold'
                          : 'bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 border border-zinc-800'
                      }`}
                    >
                      <span className="block text-sm leading-tight">
                        02. Visita (R$ 40), Treinos e Cadastro
                      </span>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          activeHubTab === 'cliente' ? 'text-zinc-900/80' : 'text-zinc-400'
                        }`}
                      >
                        Planos R$ 100 a R$ 600, certificado K9 e e-mail diário
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-medium text-zinc-400 shrink-0">
                    {activeHubTab === 'treinos' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => scrollInsideMainPane('feed')}
                          className="hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Feed de Vídeos
                        </button>
                        {config.showBreedGallery && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => scrollInsideMainPane('racas')}
                              className="hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Galeria Completa
                            </button>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        {config.showPackagesSection && (
                          <button
                            type="button"
                            onClick={() => scrollInsideMainPane('pacotes')}
                            className="hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Visita e Valores
                          </button>
                        )}
                        {config.showPackagesSection && config.showRegistrationSection && (
                          <span aria-hidden="true">·</span>
                        )}
                        {config.showRegistrationSection && (
                          <button
                            type="button"
                            onClick={() => scrollInsideMainPane('cadastro')}
                            className="hover:text-amber-400 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Ficha de Cadastro
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Dual-Scrollbar Panel Body with semi-transparent Ramon Pablo background inside both tabs */}
              <div className="relative grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 bg-[#F7F7F5] overflow-hidden">
                <img
                  src={
                    activeHubTab === 'treinos'
                      ? config.heroBackgroundImage || IMAGES.ramonChoque
                      : config.heroPortraitImage || IMAGES.ramonHelicoptero
                  }
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.34] brightness-110 pointer-events-none select-none"
                />

                {/* Scrollbar Pane 1: Main Feed / Active Tab Stream */}
                <div
                  ref={mainPaneScrollRef}
                  role="tabpanel"
                  aria-label={
                    activeHubTab === 'treinos'
                      ? 'Painel rolável de Feed de Treinos e Galeria'
                      : 'Painel rolável de Pacotes, Certificado e Cadastro'
                  }
                  className="relative z-10 lg:col-span-8 h-[680px] lg:h-[76vh] lg:min-h-[600px] overflow-y-auto k9-scroll bg-[#F7F7F5]/55 backdrop-blur-[1px]"
                >
                  {activeHubTab === 'treinos' ? (
                    <div>
                      <FeedSection
                        onSelectBreed={handleSelectBreedForRegistration}
                        onOpenAdmin={
                          isAdmin || adminAuthenticated
                            ? () => handleNavigateView('admin')
                            : undefined
                        }
                      />
                      {config.showBreedGallery && (
                        <BreedGallerySection
                          onSelectBreedForRegistration={handleSelectBreedForRegistration}
                        />
                      )}
                    </div>
                  ) : (
                    <div>
                      <PackagesSection
                        onSelectPackage={(pkg) => handleOpenBooking(pkg)}
                        onPreviewCertificate={handlePreviewPackageCertificate}
                      />
                      {config.showRegistrationSection && (
                        <RegistrationSection
                          preselectedBreed={preselectedBreed}
                          onRegistrationComplete={() => {
                            // Confirmation banner stays visible inside RegistrationSection
                          }}
                          onOpenBooking={() => handleOpenBooking(null)}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Scrollbar Pane 2: Independent Side Rail with Featured Video + Certificate + Quick Breed Gallery */}
                <aside
                  ref={sideRailScrollRef}
                  aria-label="Barra lateral rolável com vídeo oficial e galeria rápida de raças"
                  className="relative z-10 lg:col-span-4 h-[540px] lg:h-[76vh] lg:min-h-[600px] overflow-y-auto k9-scroll bg-[#F3F3F0]/60 backdrop-blur-[1px]"
                >
                  <BreedRail
                    onSelectBreedForRegistration={handleSelectBreedForRegistration}
                    onPreviewCertificate={handlePreviewPackageCertificate}
                  />
                </aside>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Quiet Footer */}
      <footer className="bg-[#0E1113] text-zinc-400 border-t border-zinc-800 pb-20 sm:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-6 border-b border-zinc-800/80">
            <div className="md:col-span-5 space-y-2">
              <div className="font-display text-2xl font-bold text-white">
                {config.brandName || 'Ramon Pablo K9'}
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm">
                {config.footerDescription}
              </p>
            </div>

            <div className="md:col-span-4 space-y-2 text-xs">
              <div className="font-semibold text-zinc-200">Vídeos oficiais no Facebook</div>
              <div className="flex flex-col gap-1.5">
                <a
                  href={config.facebookVideoUrl || 'https://www.facebook.com/share/r/1BNxpzEtZo/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors"
                >
                  Reel 01 — Obediência e Foco Sob Comando
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={config.facebookReel2Url || 'https://www.facebook.com/share/r/18XaEmBkuj/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors"
                >
                  Reel 02 — Controle de Impulso e Condução
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={config.facebookPost3Url || 'https://www.facebook.com/share/p/1D4gTNoD9s/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-amber-400 transition-colors"
                >
                  Publicação 03 — Rotina de Treino K9
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2 text-xs">
              <div className="font-semibold text-zinc-200">Acesso do Sistema</div>
              <div className="flex flex-col items-start gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => handleNavigateView('client')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Área do Cliente ({user.displayName?.split(' ')[0] || 'Perfil'})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleNavigateView('admin')}
                  className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-amber-400 transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {adminAuthenticated
                    ? 'Abrir Painel do Ramon (Admin)'
                    : 'Painel do Administrador (Ramon)'}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-500">
            <span>
              © {new Date().getFullYear()} {config.brandName || 'Ramon Pablo K9'} · Adestramento
              Canino
            </span>
            <span>Cada treinamento concluído emite certificado nominal oficial</span>
          </div>
        </div>
      </footer>

      <PackageBookingModal
        open={bookingModalOpen}
        initialPackage={selectedPackage}
        onClose={() => setBookingModalOpen(false)}
        onGoToClientArea={() => handleNavigateView('client')}
      />

      <TrainingCertificateModal
        open={Boolean(certificateData)}
        data={certificateData}
        onClose={() => setCertificateData(null)}
        onReturnHome={() => {
          setCertificateData(null);
          handleNavigateView('home', 'topo');
        }}
      />

      <NotificationCenterDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        onSelectNotification={handleSelectNotification}
      />

      <NotificationToast onSelectNotification={handleSelectNotification} />

      <FloatingVideoPlayer mode={videoMode} onModeChange={setVideoMode} />

      {activeView !== 'admin' && (
        <FloatingTrainerDock
          onGoToRegistration={() => handleNavigateView('home', 'cadastro')}
          onOpenBooking={() => handleOpenBooking(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SiteConfigProvider>
          <NotificationProvider>
            <AppShell />
          </NotificationProvider>
        </SiteConfigProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
