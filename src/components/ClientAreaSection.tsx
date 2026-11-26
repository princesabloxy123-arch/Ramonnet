import React, { useState } from 'react';
import { Award, Bell, Calendar, LogOut, Mail, MessageCircle, Plus, Trash2 } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  ALL_BREEDS_LIST,
  formatBRL,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  REGISTRATION_MODE_LABELS,
  VISIT_SLOT_LABELS,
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
  type DogTemperament,
  type TrainingOrder,
} from '../types/models';

import type { CertificateData } from './TrainingCertificateModal';

interface ClientAreaSectionProps {
  onOpenBooking: () => void;
  onGoToRegistration: () => void;
  onBackHome: () => void;
  onOpenCertificate: (cert: CertificateData) => void;
}

export function ClientAreaSection({
  onOpenBooking,
  onGoToRegistration,
  onBackHome,
  onOpenCertificate,
}: ClientAreaSectionProps) {
  const { user, clientProfile, dogs, orders, logout } = useAuth();
  const { config } = useSiteConfig();
  const whatsappDisplay = formatWhatsAppDisplay(config.whatsappNumber);
  const {
    permission,
    subscription,
    notifyNewTrainings,
    notifyVisitStatus,
    enabling,
    savingPrefs,
    statusMessage,
    enableNotifications,
    updatePreferences,
  } = useNotifications();

  const [showAddDog, setShowAddDog] = useState(false);
  const [dogName, setDogName] = useState('');
  const [breed, setBreed] = useState('Pastor Belga Malinois');
  const [ageMonths, setAgeMonths] = useState('12');
  const [weightKg, setWeightKg] = useState('20');
  const [temperament, setTemperament] = useState<DogTemperament>('energetico');
  const [goal, setGoal] = useState('');
  const [savingDog, setSavingDog] = useState(false);
  const [togglingEmail, setTogglingEmail] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);

  if (!user) return null;

  const handleToggleDailyEmail = async () => {
    if (!clientProfile) return;
    setTogglingEmail(true);
    try {
      await updateDoc(doc(db, 'clients', user.uid), {
        dailyEmailOptIn: !clientProfile.dailyEmailOptIn,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `clients/${user.uid}`);
    } finally {
      setTogglingEmail(false);
    }
  };

  const handleAddDog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientProfile) return;
    const cleanName = sanitizeStr(dogName, FIELD_LIMITS.dogName.max);
    const cleanGoal = sanitizeStr(goal || 'Obediência geral', FIELD_LIMITS.goal.max);
    if (cleanName.length < 1) return;

    setSavingDog(true);
    try {
      await addDoc(collection(db, 'clients', user.uid, 'dogs'), {
        userId: user.uid,
        dogName: cleanName,
        breed: sanitizeStr(breed, FIELD_LIMITS.breed.max),
        ageMonths: Math.min(260, Math.max(1, Number(ageMonths) || 12)),
        weightKg: Math.min(120, Math.max(0.5, Number(weightKg) || 15)),
        temperament,
        goal: cleanGoal.length >= 3 ? cleanGoal : 'Obediência geral',
        notes: 'Adicionado pela Área do Cliente',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDogName('');
      setGoal('');
      setShowAddDog(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `clients/${user.uid}/dogs`);
    } finally {
      setSavingDog(false);
    }
  };

  const handleDeleteDog = async (dogId: string) => {
    try {
      await deleteDoc(doc(db, 'clients', user.uid, 'dogs', dogId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `clients/${user.uid}/dogs/${dogId}`);
    }
  };

  const handleCancelOrder = async (order: TrainingOrder) => {
    setCancelingId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelado',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setCancelingId(null);
    }
  };

  return (
    <main className="py-14 bg-[#F7F7F5] min-h-[80vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top welcome strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200">
          <div>
            <p className="text-xs font-medium text-amber-800 mb-1.5">
              Área do Cliente · Ramon Pablo K9
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 leading-none">
              {clientProfile ? clientProfile.fullName : user.displayName || 'Minha Conta'}
            </h1>
            <p className="text-sm text-zinc-600 mt-2">
              {user.email}
              {clientProfile && (
                <>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{REGISTRATION_MODE_LABELS[clientProfile.registrationMode]}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={buildWhatsAppUrl(
                `Olá, Treinador Ramon Pablo! Sou ${clientProfile?.fullName || user.displayName || 'cliente'} e quero falar sobre o treinamento do meu cão${clientProfile?.primaryDogName ? ` (${clientProfile.primaryDogName} — ${clientProfile.primaryDogBreed})` : ''}.`,
                config.whatsappNumber
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Falar no Zap ({whatsappDisplay})
            </a>
            <button
              type="button"
              onClick={onOpenBooking}
              className="px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Nova Visita / Pacote
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="px-4 py-2.5 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Voltar ao Feed
            </button>
            <button
              type="button"
              onClick={() => {
                void logout();
                onBackHome();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:text-rose-700 bg-white border border-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>
        </div>

        {!clientProfile ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-8 text-center max-w-xl mx-auto">
            <h2 className="font-display text-3xl font-bold text-zinc-900 mb-2">
              Complete seu cadastro de tutor e raça
            </h2>
            <p className="text-sm text-zinc-600 mb-6 leading-relaxed">
              Você ainda não preencheu sua ficha de cadastro. Registre seu cão para ativar os
              e-mails diários de treino e agendar sua visita domiciliar.
            </p>
            <button
              type="button"
              onClick={onGoToRegistration}
              className="px-5 py-2.5 text-sm font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
            >
              Ir para Ficha de Cadastro
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left column: Daily email & Dogs */}
            <div className="lg:col-span-5 space-y-6">
              {/* Daily training email status */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 mb-1">
                      <Mail className="w-4 h-4 text-amber-800" />
                      <span>Boletim Diário de Treinos</span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {clientProfile.dailyEmailOptIn
                        ? `Ativo para ${clientProfile.email} · envio programado às ${clientProfile.dailyEmailTime}.`
                        : 'Envio diário pausado no momento.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={togglingEmail}
                    onClick={() => void handleToggleDailyEmail()}
                    className="px-3.5 py-2 text-xs font-semibold border border-zinc-300 rounded-lg text-zinc-800 hover:bg-zinc-50 transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {clientProfile.dailyEmailOptIn ? 'Pausar envio' : 'Ativar envio'}
                  </button>
                </div>
              </div>

              {/* Firebase Cloud Messaging push notifications card */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 mb-1">
                      <Bell className="w-4 h-4 text-amber-800" />
                      <span>Alertas Push (Firebase Cloud Messaging)</span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {permission === 'granted'
                        ? subscription?.token
                          ? 'Dispositivo registrado no FCM para avisos de novos treinos e status da visita.'
                          : 'Notificações do navegador ativadas em tempo real para treinos e visitas.'
                        : permission === 'denied'
                          ? 'Permissão bloqueada no navegador. Libere nas configurações do site.'
                          : 'Receba avisos instantâneos quando novos treinos forem postados ou sua visita mudar de status.'}
                    </p>
                  </div>

                  {permission === 'granted' ? (
                    <span className="text-xs font-semibold text-emerald-800 shrink-0 whitespace-nowrap">
                      {subscription?.token ? 'FCM Ativo' : 'Ativo'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={enabling || permission === 'denied'}
                      onClick={() => void enableNotifications()}
                      className="px-3.5 py-2 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-lg transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      {enabling ? 'Ativando...' : 'Ativar Push'}
                    </button>
                  )}
                </div>

                {statusMessage && (
                  <p className="text-xs text-zinc-600 bg-[#F7F7F5] border border-zinc-200 rounded-lg p-3">
                    {statusMessage}
                  </p>
                )}

                <div className="pt-2 border-t border-zinc-100 space-y-2">
                  <label className="flex items-center justify-between gap-3 text-xs text-zinc-700 cursor-pointer">
                    <span>Avisar quando novos treinos forem postados</span>
                    <input
                      type="checkbox"
                      disabled={savingPrefs}
                      checked={notifyNewTrainings}
                      onChange={(e) =>
                        void updatePreferences({ notifyNewTrainings: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-700 cursor-pointer"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-xs text-zinc-700 cursor-pointer">
                    <span>Avisar quando o status da visita agendada mudar</span>
                    <input
                      type="checkbox"
                      disabled={savingPrefs}
                      checked={notifyVisitStatus}
                      onChange={(e) =>
                        void updatePreferences({ notifyVisitStatus: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-700 cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Dogs list */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-zinc-900">
                      Meus Cães Cadastrados
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Raça principal: {clientProfile.primaryDogName} ({clientProfile.primaryDogBreed})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddDog((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Cão
                  </button>
                </div>

                {showAddDog && (
                  <form
                    onSubmit={handleAddDog}
                    className="mb-6 p-4 rounded-lg bg-[#F7F7F5] border border-zinc-200 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Nome do cão"
                        value={dogName}
                        onChange={(e) => setDogName(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                      />
                      <select
                        value={breed}
                        onChange={(e) => setBreed(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                      >
                        {ALL_BREEDS_LIST.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={260}
                        placeholder="Idade (meses)"
                        value={ageMonths}
                        onChange={(e) => setAgeMonths(e.target.value)}
                        className="px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                      />
                      <input
                        type="number"
                        step="0.5"
                        min={0.5}
                        max={120}
                        placeholder="Peso (kg)"
                        value={weightKg}
                        onChange={(e) => setWeightKg(e.target.value)}
                        className="px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                      />
                    </div>
                    <select
                      value={temperament}
                      onChange={(e) => setTemperament(e.target.value as DogTemperament)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                    >
                      <option value="docil">Temperamento: Dócil</option>
                      <option value="energetico">Temperamento: Energético</option>
                      <option value="protetor">Temperamento: Protetor / Guarda</option>
                      <option value="reativo">Temperamento: Reativo</option>
                      <option value="timido">Temperamento: Tímido</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Objetivo do treino (ex.: Obediência sem guia)"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddDog(false)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-600 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingDog}
                        className="px-4 py-1.5 text-xs font-semibold text-zinc-950 bg-amber-500 rounded-lg cursor-pointer"
                      >
                        {savingDog ? 'Salvando...' : 'Salvar Cão'}
                      </button>
                    </div>
                  </form>
                )}

                {dogs.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    Nenhum cão adicional registrado na lista detalhada ainda.
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {dogs.map((dog) => (
                      <div
                        key={dog.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-zinc-900">
                            {dog.dogName}
                          </div>
                          <div className="text-xs text-zinc-600 mt-0.5">
                            <span>{dog.breed}</span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span className="font-mono tabular-nums">{dog.ageMonths} meses</span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span className="font-mono tabular-nums">{dog.weightKg} kg</span>
                          </div>
                          <div className="text-xs text-zinc-500 mt-1">{dog.goal}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDog(dog.id)}
                          aria-label={`Remover ${dog.dogName}`}
                          className="p-2 text-zinc-400 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right column: Home Visits & Training Orders */}
            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-zinc-900">
                    Minhas Visitas Domiciliares e Pacotes
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Acompanhe a análise do cachorro no lar e o status do seu treinamento.
                  </p>
                </div>
                <Calendar className="w-5 h-5 text-zinc-400 shrink-0" />
              </div>

              {orders.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-zinc-200 rounded-xl px-4">
                  <p className="text-sm font-medium text-zinc-800 mb-1">
                    Você ainda não solicitou nenhuma visita ou pacote
                  </p>
                  <p className="text-xs text-zinc-500 mb-5">
                    Escolha o programa ideal para receber o Ramon Pablo em sua casa.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenBooking}
                    className="px-4 py-2.5 text-xs font-semibold text-zinc-950 bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                  >
                    Escolher Pacote e Agendar Visita
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status];
                    const canCancel =
                      order.status === 'aguardando_pagamento' ||
                      order.status === 'visita_agendada';

                    return (
                      <div
                        key={order.id}
                        className="p-5 rounded-xl border border-zinc-200 bg-[#FAFAF9] space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="text-xs font-mono text-zinc-500">
                              Protocolo {order.id.slice(0, 8).toUpperCase()} · {order.preferredDate} ·{' '}
                              {VISIT_SLOT_LABELS[order.preferredSlot]}
                            </div>
                            <h3 className="font-display text-2xl font-bold text-zinc-900 mt-0.5">
                              {order.packageName}
                            </h3>
                          </div>
                          <span
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${meta.toneClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-600 pt-2 border-t border-zinc-200/70">
                          <div>
                            <span className="font-semibold text-zinc-900">Cão: </span>
                            {order.dogName} ({order.dogBreed})
                          </div>
                          <div>
                            <span className="font-semibold text-zinc-900">Valor: </span>
                            <span className="font-mono tabular-nums font-semibold text-zinc-900">
                              {formatBRL(order.packagePriceCents)}
                            </span>{' '}
                            ({PAYMENT_METHOD_LABELS[order.paymentMethod]})
                          </div>
                          <div className="sm:col-span-2">
                            <span className="font-semibold text-zinc-900">Endereço da visita: </span>
                            {order.addressStreet}, {order.addressNumber} — {order.addressNeighborhood},{' '}
                            {order.addressCity} (CEP {order.addressCep})
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-200/70">
                          <span className="text-xs text-zinc-500">{meta.description}</span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {order.status !== 'cancelado' && (
                              <a
                                href={buildWhatsAppUrl(
                                  buildBookingWhatsAppText({
                                    protocolCode: order.id.slice(0, 8).toUpperCase(),
                                    packageName: order.packageName,
                                    priceFormatted: formatBRL(order.packagePriceCents),
                                    paymentMethodLabel: PAYMENT_METHOD_LABELS[order.paymentMethod],
                                    clientName: order.clientName,
                                    clientPhone: order.clientPhone,
                                    dogName: order.dogName,
                                    dogBreed: order.dogBreed,
                                    preferredDate: order.preferredDate,
                                    preferredSlotLabel: VISIT_SLOT_LABELS[order.preferredSlot],
                                    addressFull: `${order.addressStreet}, ${order.addressNumber} — ${order.addressNeighborhood}, ${order.addressCity} (CEP ${order.addressCep})`,
                                    notes: order.notes,
                                  }),
                                  config.whatsappNumber
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Enviar no Zap
                              </a>
                            )}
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
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                                  order.status === 'concluido'
                                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                                    : 'bg-white text-zinc-800 border border-zinc-300 hover:bg-zinc-50'
                                }`}
                              >
                                <Award className="w-3.5 h-3.5" />
                                {order.status === 'concluido'
                                  ? 'Emitir Certificado Oficial'
                                  : 'Prévia do Certificado'}
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                disabled={cancelingId === order.id}
                                onClick={() => void handleCancelOrder(order)}
                                className="text-xs font-semibold text-rose-700 hover:text-rose-800 cursor-pointer whitespace-nowrap"
                              >
                                {cancelingId === order.id ? 'Cancelando...' : 'Cancelar solicitação'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
