import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bot,
  CalendarCheck,
  CheckCheck,
  ClipboardList,
  Image as ImageIcon,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { formatBRL, IMAGES } from '../data/catalog';
import {
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
  generateK9BotReply,
} from '../lib/whatsapp';
import { SafeImage } from './SafeImage';

interface FloatingTrainerDockProps {
  onGoToRegistration: () => void;
  onOpenBooking: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  time: string;
  whatsappText?: string;
  quickActions?: ('booking' | 'registration')[];
}

function getTimeLabel(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function FloatingTrainerDock({
  onGoToRegistration,
  onOpenBooking,
}: FloatingTrainerDockProps) {
  const { config, activePackages } = useSiteConfig();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showZapNotice, setShowZapNotice] = useState(true);
  const [bgPhoto, setBgPhoto] = useState<'choque' | 'helicoptero'>('choque');
  const [inputText, setInputText] = useState('');
  const [botTyping, setBotTyping] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);

  const visitPkg = activePackages.find((p) => p.id === 'avaliacao_lar');
  const visitPriceFormatted = formatBRL(visitPkg?.priceCents ?? 4000);
  const trainingValuesList = useMemo(() => {
    const prices = activePackages
      .filter((p) => p.id !== 'avaliacao_lar')
      .map((p) => formatBRL(p.priceCents));
    return prices.length > 0
      ? prices.join(', ')
      : 'R$ 100,00, R$ 200,00, R$ 300,00, R$ 400,00 e R$ 600,00';
  }, [activePackages]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      sender: 'bot',
      text: `Olá! Sou o Robô de Atendimento K9 do Treinador Ramon Pablo (BOPE). Pode mandar qualquer dúvida aqui que eu respondo na hora e já te direciono para o WhatsApp oficial dele (${whatsappDisplay})!`,
      time: getTimeLabel(),
      whatsappText: `Olá, Treinador Ramon Pablo! Vim pelo Chat do site e gostaria de falar sobre adestramento e a visita de análise (${visitPriceFormatted}).`,
      quickActions: ['booking', 'registration'],
    },
  ]);

  useEffect(() => {
    if (!drawerOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, botTyping, drawerOpen]);

  if (!config.showFloatingWhatsApp) {
    return null;
  }

  const sendUserMessage = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: clean,
      time: getTimeLabel(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setBotTyping(true);

    setTimeout(() => {
      const generated = generateK9BotReply(clean, {
        visitPriceFormatted,
        trainingValuesList,
        whatsappDisplay,
      });

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'bot',
        text: generated.reply,
        time: getTimeLabel(),
        whatsappText: generated.whatsappText,
        quickActions: generated.quickActions,
      };

      setBotTyping(false);
      setMessages((prev) => [...prev, botMsg]);
    }, 380);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendUserMessage(inputText);
  };

  // Build full conversation handoff link straight to +55 96 9187-9117
  const buildDirectZapHandoffUrl = () => {
    const userLines = messages
      .filter((m) => m.sender === 'user')
      .map((m) => `- ${m.text}`)
      .slice(-5);

    const summary =
      userLines.length > 0
        ? `Olá, Treinador Ramon Pablo (BOPE)! Conversando no Chat Robô do site, enviei estas mensagens:\n${userLines.join('\n')}\n\nQuero continuar o atendimento pelo WhatsApp!`
        : config.whatsappDefaultMessage ||
          `Olá, Treinador Ramon Pablo (BOPE)! Vim pelo site e quero falar sobre adestramento e visita de análise (${visitPriceFormatted}).`;

    return buildWhatsAppUrl(summary, config.whatsappNumber);
  };

  const quickChips = [
    `Visita de Análise (${visitPriceFormatted})`,
    'Valores R$ 100 a R$ 600',
    'Como funciona o cadastro?',
    'Meu cão puxa a guia / late muito',
  ];

  const activeWallpaper =
    bgPhoto === 'choque'
      ? config.heroBackgroundImage || IMAGES.ramonChoque
      : config.heroPortraitImage || IMAGES.ramonHelicoptero;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 max-w-[calc(100vw-2rem)]">
      {/* On-screen WhatsApp notification card floating smoothly up and down on the right side */}
      {!drawerOpen && showZapNotice && (
        <div
          role="region"
          aria-label="Notificação do Chat Robô WhatsApp do Treinador Ramon Pablo"
          className="animate-zap-float w-[calc(100vw-2rem)] sm:w-[345px] bg-white text-zinc-900 border-2 border-emerald-600/60 rounded-xl shadow-2xl p-3.5"
        >
          <div className="flex items-start gap-3">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-emerald-600/50 shrink-0">
              <SafeImage
                src={config.heroPortraitImage || IMAGES.ramonHelicoptero}
                alt="Treinador Ramon Pablo com cão K9"
                fallbackTitle="RP"
                className="w-full h-full object-cover"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-emerald-800 leading-tight flex items-center gap-1">
                    <Bot className="w-3.5 h-3.5 shrink-0" />
                    <span>Chat Robô · {whatsappDisplay}</span>
                  </div>
                  <div className="text-xs font-semibold text-zinc-900 mt-0.5 leading-snug">
                    {config.whatsappCardTitle || 'Atendimento Automático · Zap do Ramon'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowZapNotice(false)}
                  aria-label="Fechar notificação do WhatsApp"
                  className="p-1 text-zinc-400 hover:text-zinc-700 rounded cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                Tire dúvidas agora no Chat Robô (resposta imediata) ou fale direto no Zap{' '}
                <strong className="font-mono text-zinc-800">{whatsappDisplay}</strong>.
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowZapNotice(false);
                    setDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Abrir Chat Robô
                </button>
                <a
                  href={buildDirectZapHandoffUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Ir pro Zap
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authentic WhatsApp-Style Chat Robô Drawer with Ramon Pablo's Photo as Full Chat Wallpaper */}
      {drawerOpen && (
        <aside
          aria-label="Chat Robô WhatsApp do Treinador Ramon Pablo"
          className="w-[calc(100vw-2rem)] sm:w-[378px] h-[540px] max-h-[78vh] bg-[#0B141A] text-white border border-emerald-700/60 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        >
          {/* WhatsApp Header */}
          <div className="px-3.5 py-3 bg-[#075E54] border-b border-emerald-950/60 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-10 h-10 rounded-full overflow-hidden border-2 border-amber-400/90 shrink-0">
                <SafeImage
                  src={config.heroPortraitImage || IMAGES.ramonHelicoptero}
                  alt="Ramon Pablo K9"
                  fallbackTitle="RP"
                  className="w-full h-full object-cover"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#075E54]"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white leading-tight truncate flex items-center gap-1.5">
                  <span className="truncate">Ramon Pablo K9 · Robô</span>
                </div>
                <div className="text-[11px] text-emerald-100/90 font-mono truncate">
                  Online · Zap {whatsappDisplay}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setBgPhoto((prev) => (prev === 'choque' ? 'helicoptero' : 'choque'))
                }
                aria-label="Trocar foto de fundo do Ramon"
                title="Alternar foto do Ramon no fundo"
                className="w-8 h-8 rounded-lg bg-black/20 hover:bg-black/35 text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar Chat Robô"
                className="w-8 h-8 rounded-lg bg-black/20 hover:bg-black/35 text-emerald-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Body with Ramon Pablo's Real Photo as Full Wallpaper Background */}
          <div className="relative flex-1 overflow-hidden flex flex-col">
            <img
              src={activeWallpaper}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover object-top brightness-105 contrast-105 pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#0B141A]/60 via-[#0B141A]/52 to-[#0B141A]/75 pointer-events-none"
            />

            {/* Scrollable Messages */}
            <div className="relative z-10 flex-1 overflow-y-auto k9-scroll p-3 space-y-2.5">
              <div className="flex justify-center">
                <span className="px-2.5 py-0.5 rounded-md bg-zinc-950/75 border border-white/10 text-[10px] font-medium text-zinc-200">
                  Atendimento Automático · Todas as mensagens vão para {whatsappDisplay}
                </span>
              </div>

              {messages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-md backdrop-blur-[2px] ${
                        isUser
                          ? 'bg-[#005C4B]/95 text-white rounded-tr-xs border border-emerald-400/25'
                          : 'bg-[#121B22]/92 text-zinc-100 rounded-tl-xs border border-white/15'
                      }`}
                    >
                      {!isUser && (
                        <div className="text-[10px] font-bold text-amber-400 mb-0.5 flex items-center gap-1">
                          <Bot className="w-3 h-3" />
                          Robô K9 · Ramon Pablo
                        </div>
                      )}
                      <p className="whitespace-pre-line">{msg.text}</p>

                      {/* Action buttons inside Bot reply directing straight to Ramon's WhatsApp */}
                      {!isUser && msg.whatsappText && (
                        <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                          <a
                            href={buildWhatsAppUrl(msg.whatsappText, config.whatsappNumber)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Falar com Ramon no Zap
                          </a>

                          {msg.quickActions?.includes('booking') && (
                            <button
                              type="button"
                              onClick={() => {
                                setDrawerOpen(false);
                                onOpenBooking();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <CalendarCheck className="w-3 h-3" />
                              Agendar ({visitPriceFormatted})
                            </button>
                          )}

                          {msg.quickActions?.includes('registration') && (
                            <button
                              type="button"
                              onClick={() => {
                                setDrawerOpen(false);
                                onGoToRegistration();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-600 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ClipboardList className="w-3 h-3" />
                              Abrir Cadastro
                            </button>
                          )}
                        </div>
                      )}

                      <div className="mt-1 flex items-center justify-end gap-1 text-[9px] text-zinc-300/80 font-mono">
                        <span>{msg.time}</span>
                        {isUser && <CheckCheck className="w-3 h-3 text-sky-300" />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {botTyping && (
                <div className="flex justify-start">
                  <div className="px-3 py-2 rounded-xl rounded-tl-xs bg-[#121B22]/90 border border-white/15 text-[11px] text-emerald-300 italic">
                    Robô K9 digitando resposta...
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Reply Suggestions */}
            <div className="relative z-10 px-2.5 py-1.5 bg-[#0B141A]/85 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendUserMessage(chip)}
                  className="px-2.5 py-1 rounded-full bg-zinc-900/95 hover:bg-emerald-800 text-[11px] font-medium text-emerald-200 hover:text-white border border-emerald-600/40 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Direct WhatsApp Transfer Banner + Input Form */}
          <div className="bg-[#121B22] border-t border-zinc-800 shrink-0">
            <a
              href={buildDirectZapHandoffUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Enviar conversa direto para Ramon ({whatsappDisplay})</span>
            </a>

            <form onSubmit={handleFormSubmit} className="p-2 flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Escreva sua mensagem para o robô..."
                aria-label="Mensagem para o Chat Robô do Ramon"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#1F2C34] border border-zinc-700 focus:border-emerald-500 focus:outline-none rounded-full text-white placeholder:text-zinc-400"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem no Chat Robô"
                className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Permanent floating tab bar with Ramon Pablo photo, Cadastro, and WhatsApp Bot */}
      <div className="flex items-center gap-2.5 p-2 bg-[#0E1113]/95 backdrop-blur-md text-white border border-zinc-700/90 rounded-xl shadow-xl">
        <button
          type="button"
          onClick={() => {
            setShowZapNotice(false);
            setDrawerOpen((prev) => !prev);
          }}
          aria-label="Abrir Chat Robô WhatsApp do Treinador Ramon Pablo"
          className="relative w-12 h-12 rounded-lg overflow-hidden border-2 border-amber-500/70 shrink-0 cursor-pointer"
        >
          <SafeImage
            src={config.heroBackgroundImage || IMAGES.ramonChoque}
            alt="Treinador Ramon Pablo"
            fallbackTitle="RP"
            className="w-full h-full object-cover"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0E1113]"
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            onGoToRegistration();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          Cadastro
        </button>

        <button
          type="button"
          onClick={() => {
            setShowZapNotice(false);
            setDrawerOpen((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Zap Robô
        </button>
      </div>
    </div>
  );
}
