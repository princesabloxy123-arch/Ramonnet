import React, { useEffect, useState } from 'react';
import { Check, Copy, Home, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ALL_BREEDS_LIST,
  formatBRL,
  PAYMENT_METHOD_LABELS,
  VISIT_SLOT_LABELS,
  type TrainingPackage,
} from '../data/catalog';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildBookingWhatsAppText,
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
} from '../lib/whatsapp';
import {
  FIELD_LIMITS,
  sanitizeStr,
  type PackageId,
  type PaymentMethod,
  type VisitSlot,
} from '../types/models';

interface PackageBookingModalProps {
  open: boolean;
  initialPackage: TrainingPackage | null;
  onClose: () => void;
  onGoToClientArea: () => void;
}

const PIX_KEY_PREVIEW =
  '00020126580014BR.GOV.BCB.PIX0136ramonpablok9-bope-treinamentos@pix.br5204000053039865802BR5914RAMON PABLO K96014RIO DE JANEIRO62070503***6304A1B2';

export function PackageBookingModal({
  open,
  initialPackage,
  onClose,
  onGoToClientArea,
}: PackageBookingModalProps) {
  const { user, clientProfile, dogs, signInWithGoogle, signingIn } = useAuth();
  const { config, activePackages } = useSiteConfig();
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);

  const [packageId, setPackageId] = useState<PackageId>('avaliacao_lar');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [dogName, setDogName] = useState('');
  const [dogBreed, setDogBreed] = useState('Pastor Belga Malinois');

  const [addressCep, setAddressCep] = useState('');
  const [addressStreet, setAddressStreet] = useState('');
  const [addressNumber, setAddressNumber] = useState('');
  const [addressNeighborhood, setAddressNeighborhood] = useState('');
  const [addressCity, setAddressCity] = useState('');

  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [preferredSlot, setPreferredSlot] = useState<VisitSlot>('manha_08_11');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    if (initialPackage) {
      setPackageId(initialPackage.id);
    } else {
      setPackageId('avaliacao_lar');
    }
  }, [initialPackage, open]);

  useEffect(() => {
    if (!open) {
      setCreatedOrderId(null);
      setErrorMsg(null);
      return;
    }
    if (clientProfile) {
      setClientName(clientProfile.fullName);
      setClientPhone(clientProfile.phone);
      setDogName(clientProfile.primaryDogName);
      setDogBreed(clientProfile.primaryDogBreed);
      setAddressNeighborhood(clientProfile.neighborhood);
      setAddressCity(clientProfile.city);
    } else if (user?.displayName) {
      setClientName(user.displayName);
    }
  }, [open, clientProfile, user]);

  if (!open) return null;

  const selectedPkg =
    activePackages.find((p) => p.id === packageId) || activePackages[0];
  const finalPriceCents =
    paymentMethod === 'pix'
      ? Math.round(selectedPkg.priceCents * 0.95)
      : selectedPkg.priceCents;

  const addressFull = [
    addressStreet ? `${addressStreet}${addressNumber ? `, ${addressNumber}` : ''}` : '',
    addressNeighborhood,
    addressCity,
    addressCep ? `CEP ${addressCep}` : '',
  ]
    .filter(Boolean)
    .join(' — ');

  const bookingWaUrl = buildWhatsAppUrl(
    buildBookingWhatsAppText({
      protocolCode: createdOrderId ? createdOrderId.slice(0, 10).toUpperCase() : undefined,
      packageName: selectedPkg.name,
      priceFormatted: formatBRL(finalPriceCents),
      paymentMethodLabel: PAYMENT_METHOD_LABELS[paymentMethod],
      clientName: clientName.trim() || clientProfile?.fullName || '',
      clientPhone: clientPhone.trim() || clientProfile?.phone || '',
      dogName: dogName.trim() || clientProfile?.primaryDogName || '',
      dogBreed: dogBreed.trim() || clientProfile?.primaryDogBreed || '',
      preferredDate,
      preferredSlotLabel: VISIT_SLOT_LABELS[preferredSlot],
      addressFull,
      notes,
    }),
    config.whatsappNumber
  );

  const handleSelectSavedDog = (dogId: string) => {
    const found = dogs.find((d) => d.id === dogId);
    if (found) {
      setDogName(found.dogName);
      setDogBreed(found.breed);
    }
  };

  const handleCopyPix = async () => {
    try {
      await navigator.clipboard.writeText(PIX_KEY_PREVIEW);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2500);
    } catch {
      setCopiedPix(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) return;
    }

    if (!activeUser.email || !activeUser.emailVerified) {
      setErrorMsg('Conecte-se com uma conta Google verificada para confirmar o agendamento.');
      return;
    }

    const cleanClientName = sanitizeStr(clientName, FIELD_LIMITS.fullName.max);
    const cleanPhone = sanitizeStr(clientPhone, FIELD_LIMITS.phone.max);
    const cleanDogName = sanitizeStr(dogName, FIELD_LIMITS.dogName.max);
    const cleanDogBreed = sanitizeStr(dogBreed, FIELD_LIMITS.breed.max);
    const cleanStreet = sanitizeStr(addressStreet, FIELD_LIMITS.addressStreet.max);
    const cleanNumber = sanitizeStr(addressNumber, FIELD_LIMITS.addressNumber.max);
    const cleanNeighborhood = sanitizeStr(addressNeighborhood, FIELD_LIMITS.neighborhood.max);
    const cleanCity = sanitizeStr(addressCity, FIELD_LIMITS.city.max);
    const cleanCep = sanitizeStr(addressCep, FIELD_LIMITS.addressCep.max);
    const cleanDate = sanitizeStr(preferredDate, FIELD_LIMITS.preferredDate.max);
    const cleanNotes = sanitizeStr(notes, FIELD_LIMITS.notes.max);

    if (
      cleanClientName.length < 2 ||
      cleanPhone.length < 8 ||
      cleanDogName.length < 1 ||
      cleanDogBreed.length < 2 ||
      cleanStreet.length < 3 ||
      cleanNumber.length < 1 ||
      cleanNeighborhood.length < 2 ||
      cleanCity.length < 2 ||
      cleanCep.length < 8
    ) {
      setErrorMsg('Preencha todos os campos obrigatórios de contato, cão e endereço da visita.');
      return;
    }

    setSubmitting(true);
    try {
      // Ensure client profile exists to satisfy Global Consistency Invariant on /orders
      if (!clientProfile) {
        await setDoc(doc(db, 'clients', activeUser.uid), {
          userId: activeUser.uid,
          fullName: cleanClientName,
          email: sanitizeStr(activeUser.email, FIELD_LIMITS.email.max),
          phone: cleanPhone,
          city: cleanCity,
          neighborhood: cleanNeighborhood,
          registrationMode: 'avaliacao_domiciliar',
          primaryDogName: cleanDogName,
          primaryDogBreed: cleanDogBreed,
          dailyEmailOptIn: true,
          dailyEmailTime: '07:00',
          referralSource: 'Agendamento Direto',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const initialStatus =
        paymentMethod === 'fechamento_visita' ? 'visita_agendada' : 'aguardando_pagamento';

      const docRef = await addDoc(collection(db, 'orders'), {
        userId: activeUser.uid,
        clientName: cleanClientName,
        clientPhone: cleanPhone,
        dogName: cleanDogName,
        dogBreed: cleanDogBreed,
        packageId: selectedPkg.id,
        packageName: selectedPkg.name,
        packagePriceCents: finalPriceCents,
        paymentMethod,
        addressStreet: cleanStreet,
        addressNumber: cleanNumber,
        addressNeighborhood: cleanNeighborhood,
        addressCity: cleanCity,
        addressCep: cleanCep,
        preferredDate: cleanDate,
        preferredSlot,
        notes: cleanNotes,
        status: initialStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCreatedOrderId(docRef.id);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-2xl my-8 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 bg-[#0E1113] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-amber-400 font-medium">
              Fechamento de Pacote e Análise Presencial
            </p>
            <h2 id="booking-modal-title" className="font-display text-2xl sm:text-3xl font-bold">
              Solicitar Visita no Lar e Pagamento
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-10 h-10 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {createdOrderId ? (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-2 text-emerald-900 font-semibold text-base mb-1">
                  <Check className="w-5 h-5" />
                  <span>Solicitação registrada com sucesso</span>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Protocolo <span className="font-mono font-semibold">{createdOrderId.slice(0, 10).toUpperCase()}</span> —
                  O treinador Ramon Pablo recebeu o pedido de visita domiciliar para{' '}
                  <strong>{dogName}</strong> ({dogBreed}) no dia{' '}
                  <strong className="font-mono">{preferredDate}</strong> ({VISIT_SLOT_LABELS[preferredSlot]}).
                </p>
              </div>

              {paymentMethod === 'pix' && (
                <div className="p-5 rounded-xl bg-[#F7F7F5] border border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-zinc-900">
                      Código PIX Copia e Cola (5% de desconto aplicado)
                    </span>
                    <span className="font-mono text-base font-semibold text-amber-800 tabular-nums">
                      {formatBRL(finalPriceCents)}
                    </span>
                  </div>
                  <div className="p-3 bg-white border border-zinc-200 rounded-lg font-mono text-xs text-zinc-600 break-all">
                    {PIX_KEY_PREVIEW}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedPix ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPix ? 'Código PIX copiado' : 'Copiar código PIX'}
                  </button>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#075E54]/10 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-emerald-950 leading-relaxed">
                  <strong className="block text-sm text-emerald-900">
                    Envie agora no WhatsApp do Treinador Ramon Pablo
                  </strong>
                  Seu protocolo, endereço e opção escolhida já vão preenchidos direto para{' '}
                  <span className="font-mono font-semibold">{whatsappDisplay}</span>.
                </div>
                <a
                  href={bookingWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar no Zap ({whatsappDisplay})
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:text-zinc-900 cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToClientArea();
                  }}
                  className="px-5 py-2.5 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                >
                  Acompanhar na Minha Área
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {!user && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-amber-950 leading-relaxed">
                    Conecte sua conta Google para salvar o pedido e acompanhar a confirmação da
                    visita domiciliar em tempo real.
                  </p>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    {signingIn ? 'Conectando...' : 'Entrar com Google'}
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium"
                >
                  {errorMsg}
                </div>
              )}

              {/* Visual Visit (R$ 40) + Training Value Options (R$ 100, 200, 300, 400, 600) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-800">
                    Escolha a Visita de Análise (R$ 40) ou o Valor do Treinamento
                  </span>
                  <span className="font-mono text-xs font-semibold text-amber-800">
                    Selecionado: {formatBRL(selectedPkg.priceCents)}
                  </span>
                </div>

                {/* Highlighted R$ 40 Analysis Visit Option */}
                {activePackages
                  .filter((pkg) => pkg.id === 'avaliacao_lar')
                  .map((visitPkg) => {
                    const isSelected = packageId === visitPkg.id;
                    return (
                      <button
                        key={visitPkg.id}
                        type="button"
                        onClick={() => setPackageId(visitPkg.id)}
                        className={`w-full p-3.5 rounded-xl border-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-amber-600 bg-amber-50/80 text-zinc-950'
                            : 'border-zinc-200 bg-zinc-50/60 hover:border-amber-400 text-zinc-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-amber-800">
                            Visita Presencial para Análise de Qual Treinamento Escolher
                          </div>
                          <div className="text-sm font-semibold text-zinc-900 mt-0.5">
                            {visitPkg.name}
                          </div>
                          <div className="text-[11px] text-zinc-600 mt-0.5">
                            {visitPkg.subtitle}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xl font-bold text-amber-800 tabular-nums">
                            {formatBRL(visitPkg.priceCents)}
                          </div>
                          <div className="text-[10px] text-zinc-500">Valor da visita</div>
                        </div>
                      </button>
                    );
                  })}

                {/* Training Value Options Grid (R$ 100, R$ 200, R$ 300, R$ 400, R$ 600) */}
                <div>
                  <span className="block text-[11px] font-semibold text-zinc-600 mb-2">
                    Ou selecione direto uma opção de treinamento de cachorro:
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {activePackages
                      .filter((pkg) => pkg.id !== 'avaliacao_lar')
                      .map((pkg) => {
                        const isSelected = packageId === pkg.id;
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => setPackageId(pkg.id)}
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-amber-600 bg-amber-50/90 text-zinc-950 ring-1 ring-amber-500/40'
                                : 'border-zinc-200 bg-white hover:border-zinc-400 text-zinc-800'
                            }`}
                          >
                            <div className="font-mono text-base font-bold text-zinc-900 tabular-nums">
                              {formatBRL(pkg.priceCents)}
                            </div>
                            <div className="text-[11px] font-semibold text-zinc-800 leading-snug mt-0.5 line-clamp-2">
                              {pkg.name}
                            </div>
                            <div className="text-[10px] text-zinc-500 mt-1 truncate">
                              {pkg.duration}
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <span className="block text-xs font-semibold text-zinc-700 mb-2">
                  Forma de Pagamento
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['pix', 'cartao_parcelado', 'fechamento_visita'] as PaymentMethod[]).map(
                    (method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          paymentMethod === method
                            ? 'border-amber-700 bg-amber-50/70 text-zinc-900'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {PAYMENT_METHOD_LABELS[method]}
                        </div>
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Dog selection if client has saved dogs */}
              {dogs.length > 0 && (
                <div>
                  <label htmlFor="book-saved-dog" className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    Selecionar cachorro já cadastrado (opcional)
                  </label>
                  <select
                    id="book-saved-dog"
                    defaultValue=""
                    onChange={(e) => handleSelectSavedDog(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  >
                    <option value="">Preencher manualmente abaixo</option>
                    {dogs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.dogName} — {d.breed}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Tutor & Dog info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="book-name" className="block text-xs font-medium text-zinc-700 mb-1">
                    Seu nome
                  </label>
                  <input
                    id="book-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.fullName.max}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="book-phone" className="block text-xs font-medium text-zinc-700 mb-1">
                    WhatsApp
                  </label>
                  <input
                    id="book-phone"
                    type="tel"
                    required
                    maxLength={FIELD_LIMITS.phone.max}
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="(21) 99999-0000"
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="book-dog-name" className="block text-xs font-medium text-zinc-700 mb-1">
                    Nome do cachorro
                  </label>
                  <input
                    id="book-dog-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.dogName.max}
                    value={dogName}
                    onChange={(e) => setDogName(e.target.value)}
                    placeholder="Ex.: Zeus"
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="book-dog-breed" className="block text-xs font-medium text-zinc-700 mb-1">
                    Raça do cachorro
                  </label>
                  <select
                    id="book-dog-breed"
                    value={ALL_BREEDS_LIST.includes(dogBreed) ? dogBreed : 'Outra Raça'}
                    onChange={(e) => setDogBreed(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  >
                    {ALL_BREEDS_LIST.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Home visit address */}
              <div className="pt-4 border-t border-zinc-100 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800">
                  <Home className="w-4 h-4 text-amber-800" />
                  <span>Endereço da Visita Domiciliar (Análise no Lar)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="book-cep" className="block text-xs font-medium text-zinc-700 mb-1">
                      CEP
                    </label>
                    <input
                      id="book-cep"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.addressCep.max}
                      value={addressCep}
                      onChange={(e) => setAddressCep(e.target.value)}
                      placeholder="22631-000"
                      className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="book-street" className="block text-xs font-medium text-zinc-700 mb-1">
                      Rua / Avenida
                    </label>
                    <input
                      id="book-street"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.addressStreet.max}
                      value={addressStreet}
                      onChange={(e) => setAddressStreet(e.target.value)}
                      placeholder="Av. das Américas"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label htmlFor="book-num" className="block text-xs font-medium text-zinc-700 mb-1">
                      Nº
                    </label>
                    <input
                      id="book-num"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.addressNumber.max}
                      value={addressNumber}
                      onChange={(e) => setAddressNumber(e.target.value)}
                      placeholder="450"
                      className="w-full px-3.5 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="book-neigh" className="block text-xs font-medium text-zinc-700 mb-1">
                      Bairro
                    </label>
                    <input
                      id="book-neigh"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.neighborhood.max}
                      value={addressNeighborhood}
                      onChange={(e) => setAddressNeighborhood(e.target.value)}
                      placeholder="Barra da Tijuca"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="book-city" className="block text-xs font-medium text-zinc-700 mb-1">
                      Cidade
                    </label>
                    <input
                      id="book-city"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.city.max}
                      value={addressCity}
                      onChange={(e) => setAddressCity(e.target.value)}
                      placeholder="Rio de Janeiro"
                      className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Date & Slot */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="book-date" className="block text-xs font-medium text-zinc-700 mb-1">
                    Data preferida para visita
                  </label>
                  <input
                    id="book-date"
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="book-slot" className="block text-xs font-medium text-zinc-700 mb-1">
                    Período da visita
                  </label>
                  <select
                    id="book-slot"
                    value={preferredSlot}
                    onChange={(e) => setPreferredSlot(e.target.value as VisitSlot)}
                    className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                  >
                    {(['manha_08_11', 'tarde_14_17', 'noite_18_20'] as VisitSlot[]).map((slot) => (
                      <option key={slot} value={slot}>
                        {VISIT_SLOT_LABELS[slot]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="book-notes" className="block text-xs font-medium text-zinc-700 mb-1">
                  Observações sobre comportamento ou rotina do cão (opcional)
                </label>
                <textarea
                  id="book-notes"
                  rows={2}
                  maxLength={FIELD_LIMITS.notes.max}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: Tem crianças pequenas em casa, late muito no portão..."
                  className="w-full px-3.5 py-2 text-sm border border-zinc-300 rounded-lg focus:border-amber-700 focus:outline-none"
                />
              </div>

              {/* Summary bar */}
              <div className="p-4 rounded-xl bg-[#0E1113] text-white flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-zinc-400">Valor total ({selectedPkg.name})</div>
                    <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                      {formatBRL(finalPriceCents)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={bookingWaUrl}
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
                      className="px-5 py-3 text-xs sm:text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {submitting ? 'Confirmando pedido...' : 'Confirmar Pacote e Visita'}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
