import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ALL_BREEDS_LIST,
  REGISTRATION_MODE_LABELS,
  REGISTRATION_MODE_OPTIONS,
} from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildRegistrationWhatsAppText,
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
} from '../lib/whatsapp';
import {
  FIELD_LIMITS,
  sanitizeStr,
  type DailyEmailTime,
  type DogTemperament,
  type RegistrationMode,
} from '../types/models';

interface RegistrationSectionProps {
  preselectedBreed: string;
  onRegistrationComplete: () => void;
  onOpenBooking: () => void;
}

export function RegistrationSection({
  preselectedBreed,
  onRegistrationComplete,
  onOpenBooking,
}: RegistrationSectionProps) {
  const { user, clientProfile, signInWithGoogle, signingIn, authError } = useAuth();
  const { config } = useSiteConfig();
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);

  const [registrationMode, setRegistrationMode] =
    useState<RegistrationMode>('avaliacao_domiciliar');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [referralSource, setReferralSource] = useState('Facebook');

  const [dogName, setDogName] = useState('');
  const [selectedBreed, setSelectedBreed] = useState('Pastor Belga Malinois');
  const [customBreed, setCustomBreed] = useState('');
  const [ageMonths, setAgeMonths] = useState('12');
  const [weightKg, setWeightKg] = useState('22');
  const [temperament, setTemperament] = useState<DogTemperament>('energetico');
  const [goal, setGoal] = useState('Obediência e passeio sem puxar a guia');

  const [dailyEmailOptIn, setDailyEmailOptIn] = useState(true);
  const [dailyEmailTime, setDailyEmailTime] = useState<DailyEmailTime>('07:00');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);

  // Sync breed selected from Gallery
  useEffect(() => {
    if (!preselectedBreed) return;
    if (ALL_BREEDS_LIST.includes(preselectedBreed)) {
      setSelectedBreed(preselectedBreed);
      setCustomBreed('');
    } else {
      setSelectedBreed('Outra Raça');
      setCustomBreed(preselectedBreed);
    }
  }, [preselectedBreed]);

  // Populate from existing user/profile
  useEffect(() => {
    if (clientProfile) {
      setRegistrationMode(clientProfile.registrationMode);
      setFullName(clientProfile.fullName);
      setPhone(clientProfile.phone);
      setCity(clientProfile.city);
      setNeighborhood(clientProfile.neighborhood);
      setReferralSource(clientProfile.referralSource);
      setDogName(clientProfile.primaryDogName);
      if (ALL_BREEDS_LIST.includes(clientProfile.primaryDogBreed)) {
        setSelectedBreed(clientProfile.primaryDogBreed);
      } else {
        setSelectedBreed('Outra Raça');
        setCustomBreed(clientProfile.primaryDogBreed);
      }
      setDailyEmailOptIn(clientProfile.dailyEmailOptIn);
      setDailyEmailTime(clientProfile.dailyEmailTime);
    } else if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
  }, [clientProfile, user]);

  const effectiveBreed =
    selectedBreed === 'Outra Raça'
      ? sanitizeStr(customBreed, FIELD_LIMITS.breed.max)
      : sanitizeStr(selectedBreed, FIELD_LIMITS.breed.max);

  const registrationWaUrl = buildWhatsAppUrl(
    buildRegistrationWhatsAppText({
      fullName: fullName.trim() || clientProfile?.fullName || '',
      phone: phone.trim() || clientProfile?.phone || '',
      city: city.trim() || clientProfile?.city || '',
      neighborhood: neighborhood.trim() || clientProfile?.neighborhood || '',
      dogName: dogName.trim() || clientProfile?.primaryDogName || '',
      dogBreed: effectiveBreed || clientProfile?.primaryDogBreed || '',
      ageMonths,
      weightKg,
      temperament,
      goal,
      registrationModeLabel: REGISTRATION_MODE_LABELS[registrationMode],
      dailyEmailOptIn,
      dailyEmailTime,
    }),
    config.whatsappNumber
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedSuccess(false);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    if (!activeUser.email || !activeUser.emailVerified) {
      setFormError('É necessário uma conta Google verificada para salvar seu cadastro.');
      return;
    }

    const cleanName = sanitizeStr(fullName, FIELD_LIMITS.fullName.max);
    const cleanPhone = sanitizeStr(phone, FIELD_LIMITS.phone.max);
    const cleanCity = sanitizeStr(city, FIELD_LIMITS.city.max);
    const cleanNeighborhood = sanitizeStr(neighborhood, FIELD_LIMITS.neighborhood.max);
    const cleanDogName = sanitizeStr(dogName, FIELD_LIMITS.dogName.max);
    const cleanBreed = effectiveBreed;
    const cleanGoal = sanitizeStr(goal, FIELD_LIMITS.goal.max);
    const cleanReferral = sanitizeStr(referralSource || 'Direto', FIELD_LIMITS.referralSource.max);

    if (cleanName.length < FIELD_LIMITS.fullName.min) {
      setFormError('Informe seu nome completo (mínimo 2 caracteres).');
      return;
    }
    if (cleanPhone.length < FIELD_LIMITS.phone.min) {
      setFormError('Informe um número de WhatsApp/telefone válido com DDD.');
      return;
    }
    if (cleanCity.length < FIELD_LIMITS.city.min || cleanNeighborhood.length < FIELD_LIMITS.neighborhood.min) {
      setFormError('Informe sua cidade e bairro para cobertura das visitas domiciliares.');
      return;
    }
    if (cleanDogName.length < FIELD_LIMITS.dogName.min || cleanBreed.length < FIELD_LIMITS.breed.min) {
      setFormError('Informe o nome e a raça do seu cachorro.');
      return;
    }

    const parsedAge = Math.min(260, Math.max(1, Number(ageMonths) || 12));
    const parsedWeight = Math.min(120, Math.max(0.5, Number(weightKg) || 15));

    setSubmitting(true);
    try {
      const clientRef = doc(db, 'clients', activeUser.uid);

      if (clientProfile) {
        await updateDoc(clientRef, {
          fullName: cleanName,
          phone: cleanPhone,
          city: cleanCity,
          neighborhood: cleanNeighborhood,
          registrationMode,
          primaryDogName: cleanDogName,
          primaryDogBreed: cleanBreed,
          dailyEmailOptIn,
          dailyEmailTime,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(clientRef, {
          userId: activeUser.uid,
          fullName: cleanName,
          email: sanitizeStr(activeUser.email, FIELD_LIMITS.email.max),
          phone: cleanPhone,
          city: cleanCity,
          neighborhood: cleanNeighborhood,
          registrationMode,
          primaryDogName: cleanDogName,
          primaryDogBreed: cleanBreed,
          dailyEmailOptIn,
          dailyEmailTime,
          referralSource: cleanReferral,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Also create initial DogRecord in subcollection /clients/{uid}/dogs
        await addDoc(collection(db, 'clients', activeUser.uid, 'dogs'), {
          userId: activeUser.uid,
          dogName: cleanDogName,
          breed: cleanBreed,
          ageMonths: parsedAge,
          weightKg: parsedWeight,
          temperament,
          goal: cleanGoal.length >= 3 ? cleanGoal : 'Obediência e disciplina',
          notes: `Cadastro inicial via modalidade: ${registrationMode}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setSavedSuccess(true);
      onRegistrationComplete();
    } catch (error) {
      handleFirestoreError(
        error,
        clientProfile ? OperationType.UPDATE : OperationType.CREATE,
        `clients/${activeUser.uid}`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#cadastro`
      : 'https://ramonpablok9.app/#cadastro';

  const shareCaption = `Cadastre seu cachorro na plataforma oficial do Treinador Ramon Pablo (Policial do BOPE). Escolha seu pacote de treinamento, agende avaliação em casa e receba treinos diários por e-mail: ${shareUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(shareCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2500);
    } catch {
      setCopiedCaption(false);
    }
  };

  return (
    <section id="cadastro" className="py-10 sm:py-12 bg-[#F7F7F5]/78 border-t border-zinc-200/80">
      <div className="px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Registration mode explanation & Multi-platform sharing */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-xs font-medium text-amber-800 mb-2">
                04. Cadastro de Cliente, Raça e E-mail Diário
              </p>
              <h2
                className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 leading-none mb-4"
                style={{ textWrap: 'balance' }}
              >
                Escolha sua forma de cadastramento e entre na base oficial
              </h2>
              <p className="text-base text-zinc-600 leading-relaxed">
                Registre seus dados e a raça do seu cão no nosso banco de dados para liberar o
                agendamento de visitas domiciliares e receber diariamente por e-mail as orientações
                de treino do Ramon Pablo.
              </p>
            </div>

            {/* Step 1: Registration Modality Selector */}
            <div className="space-y-3" role="radiogroup" aria-label="Forma de cadastramento">
              <div className="text-xs font-semibold text-zinc-700">
                1. Selecione a forma de cadastramento
              </div>
              {REGISTRATION_MODE_OPTIONS.map((option) => {
                const selected = registrationMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setRegistrationMode(option.id)}
                    className={`w-full text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white border-amber-700 ring-1 ring-amber-700'
                        : 'bg-white/70 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-1.5">
                      <span className="font-semibold text-sm text-zinc-900">
                        {option.title}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-amber-700 border-amber-700 text-white'
                            : 'border-zinc-300 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed mb-2">
                      {option.description}
                    </p>
                    <div className="text-xs font-medium text-amber-800">
                      {option.benefit}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Multi-platform distribution card */}
            <div className="bg-white border border-zinc-200 rounded-xl p-6">
              <div className="flex items-center gap-2.5 text-zinc-900 font-semibold text-sm mb-2">
                <Share2 className="w-4 h-4 text-amber-800" />
                <span>Divulgar cadastro nas plataformas</span>
              </div>
              <p className="text-xs text-zinc-600 leading-relaxed mb-4">
                Copie o link direto ou a legenda pronta para compartilhar este formulário no
                Instagram, Facebook, TikTok e grupos de WhatsApp.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Link copiado' : 'Copiar link'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedCaption ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCaption ? 'Legenda copiada' : 'Copiar legenda Redes'}
                </button>
                <a
                  href={buildWhatsAppUrl(shareCaption, config.whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Enviar no Zap ({whatsappDisplay})
                </a>
              </div>
            </div>
          </div>

          {/* Right column: Registration form */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 sm:p-8">
            {/* Account connection strip */}
            <div className="pb-6 mb-6 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-zinc-900">
                  {clientProfile ? 'Atualizar seu cadastro oficial' : 'Ficha de Cadastro do Tutor e do Cão'}
                </h3>
                <p className="text-xs text-zinc-600 mt-1">
                  {user
                    ? `Conectado como ${user.email} · dados protegidos no banco de dados.`
                    : 'Conecte com sua conta Google para salvar seu cadastro e acompanhar seus agendamentos.'}
                </p>
              </div>

              {!user ? (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signInWithGoogle()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  {signingIn ? 'Conectando...' : 'Entrar com Google'}
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
                  <UserCheck className="w-4 h-4" />
                  <span>Conta verificada</span>
                </div>
              )}
            </div>

            {(authError || formError) && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium"
              >
                {authError || formError}
              </div>
            )}

            {savedSuccess && (
              <div
                role="status"
                className="mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-col gap-3"
              >
                <div>
                  <span className="font-semibold block">
                    Cadastro salvo com sucesso no banco de dados!
                  </span>
                  <span>
                    {dailyEmailOptIn
                      ? `Seu e-mail está inscrito para receber rotinas diárias de treino às ${dailyEmailTime}.`
                      : 'Seus dados e a raça do seu cão já estão registrados.'}{' '}
                    Clique abaixo para enviar sua ficha direto no WhatsApp oficial do Ramon Pablo ({whatsappDisplay}).
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href={registrationWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar Cadastro no Zap ({whatsappDisplay})
                  </a>
                  <button
                    type="button"
                    onClick={onOpenBooking}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Escolher Pacote e Visita
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Tutor details */}
              <div>
                <h4 className="text-xs font-semibold text-zinc-700 mb-3">
                  Dados do Tutor
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Nome completo
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.fullName.max}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex.: Rafael Henrique Souza"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      WhatsApp com DDD
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      maxLength={FIELD_LIMITS.phone.max}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(21) 99999-0000"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-city" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Cidade
                    </label>
                    <input
                      id="reg-city"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.city.max}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Rio de Janeiro"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-neighborhood" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Bairro
                    </label>
                    <input
                      id="reg-neighborhood"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.neighborhood.max}
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      placeholder="Barra da Tijuca"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Dog details */}
              <div className="pt-5 border-t border-zinc-100">
                <h4 className="text-xs font-semibold text-zinc-700 mb-3">
                  Dados do Cachorro e Raça
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="reg-dog-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Nome do cachorro
                    </label>
                    <input
                      id="reg-dog-name"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.dogName.max}
                      value={dogName}
                      onChange={(e) => setDogName(e.target.value)}
                      placeholder="Ex.: Zeus"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-breed" className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Raça do cachorro
                    </label>
                    <select
                      id="reg-breed"
                      value={selectedBreed}
                      onChange={(e) => setSelectedBreed(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    >
                      {ALL_BREEDS_LIST.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedBreed === 'Outra Raça' && (
                    <div className="sm:col-span-2">
                      <label htmlFor="reg-custom-breed" className="block text-xs font-medium text-zinc-700 mb-1.5">
                        Especifique a raça do cachorro
                      </label>
                      <input
                        id="reg-custom-breed"
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.breed.max}
                        value={customBreed}
                        onChange={(e) => setCustomBreed(e.target.value)}
                        placeholder="Digite a raça ou cruzamento"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                      />
                    </div>
                  )}

                  {!clientProfile && (
                    <>
                      <div>
                        <label htmlFor="reg-age" className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Idade aproximada (meses)
                        </label>
                        <input
                          id="reg-age"
                          type="number"
                          min={1}
                          max={260}
                          value={ageMonths}
                          onChange={(e) => setAgeMonths(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-weight" className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Peso aproximado (kg)
                        </label>
                        <input
                          id="reg-weight"
                          type="number"
                          step="0.5"
                          min={0.5}
                          max={120}
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-temp" className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Temperamento atual
                        </label>
                        <select
                          id="reg-temp"
                          value={temperament}
                          onChange={(e) => setTemperament(e.target.value as DogTemperament)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                        >
                          <option value="docil">Dócil e sociável</option>
                          <option value="energetico">Muito agitado / energético</option>
                          <option value="protetor">Protetor / territorial</option>
                          <option value="reativo">Reativo a outros cães ou pessoas</option>
                          <option value="timido">Medroso / inseguro</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-origin" className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Como conheceu o Ramon Pablo?
                        </label>
                        <select
                          id="reg-origin"
                          value={referralSource}
                          onChange={(e) => setReferralSource(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                        >
                          <option value="Facebook">Facebook Reels / Página</option>
                          <option value="Instagram">Instagram</option>
                          <option value="WhatsApp">Indicação WhatsApp</option>
                          <option value="TikTok">TikTok</option>
                          <option value="Google">Busca no Google</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="reg-goal" className="block text-xs font-medium text-zinc-700 mb-1.5">
                          Principal objetivo com o adestramento
                        </label>
                        <input
                          id="reg-goal"
                          type="text"
                          maxLength={FIELD_LIMITS.goal.max}
                          value={goal}
                          onChange={(e) => setGoal(e.target.value)}
                          placeholder="Ex.: Parar de puxar a guia, guarda residencial, controle de latidos"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Daily Training Email Opt-in */}
              <div className="p-5 rounded-xl bg-[#F7F7F5] border border-zinc-200 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailyEmailOptIn}
                    onChange={(e) => setDailyEmailOptIn(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-amber-700 rounded cursor-pointer"
                  />
                  <div>
                    <span className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-amber-800 shrink-0" />
                      Receber diariamente por e-mail as rotinas dos nossos treinos
                    </span>
                    <span className="block text-xs text-zinc-600 mt-1 leading-relaxed">
                      Enviamos diariamente exercícios rápidos de obediência, avisos de novos vídeos
                      do Ramon Pablo e vagas para visitas domiciliares.
                    </span>
                  </div>
                </label>

                {dailyEmailOptIn && (
                  <div className="pl-7 flex flex-wrap items-center gap-3">
                    <span className="text-xs font-medium text-zinc-700">
                      Horário preferido de envio:
                    </span>
                    <div className="flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
                      {(['07:00', '12:00', '19:00'] as DailyEmailTime[]).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setDailyEmailTime(slot)}
                          className={`px-3 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                            dailyEmailTime === slot
                              ? 'bg-white text-zinc-900 shadow-xs'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                <p className="text-xs text-zinc-500">
                  Todo cadastro pode ser enviado direto para o WhatsApp oficial do Ramon Pablo ({whatsappDisplay}).
                </p>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={registrationWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar no Zap ({whatsappDisplay})
                  </a>
                  <button
                    type="submit"
                    disabled={submitting || signingIn}
                    className="px-6 py-3 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submitting
                      ? 'Salvando cadastro...'
                      : clientProfile
                        ? 'Salvar Alterações'
                        : user
                          ? 'Finalizar Cadastro no Banco'
                          : 'Conectar Google e Cadastrar'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
