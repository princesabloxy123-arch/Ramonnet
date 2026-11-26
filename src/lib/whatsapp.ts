export const OFFICIAL_WHATSAPP_DIGITS = '559691879117';
export const OFFICIAL_WHATSAPP_DISPLAY = '+55 96 9187-9117';

export function normalizeWhatsAppDigits(input?: string | null): string {
  const cleaned = (input ?? '').replace(/\D+/g, '');
  return cleaned.length >= 10 ? cleaned : OFFICIAL_WHATSAPP_DIGITS;
}

export function formatWhatsAppDisplay(input?: string | null): string {
  const digits = normalizeWhatsAppDigits(input);
  if (digits === OFFICIAL_WHATSAPP_DIGITS) {
    return OFFICIAL_WHATSAPP_DISPLAY;
  }
  if (digits.length === 12 && digits.startsWith('55')) {
    return `+55 ${digits.slice(2, 4)} ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+55 ${digits.slice(2, 4)} ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  return `+${digits}`;
}

export function buildWhatsAppUrl(message: string, customDigits?: string | null): string {
  const digits = normalizeWhatsAppDigits(customDigits);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface RegistrationWhatsAppPayload {
  fullName: string;
  phone: string;
  city: string;
  neighborhood: string;
  dogName: string;
  dogBreed: string;
  ageMonths?: string;
  weightKg?: string;
  temperament?: string;
  goal?: string;
  registrationModeLabel: string;
  dailyEmailOptIn: boolean;
  dailyEmailTime: string;
}

export function buildRegistrationWhatsAppText(data: RegistrationWhatsAppPayload): string {
  const lines = [
    '*NOVO CADASTRO — RAMON PABLO K9 (BOPE)*',
    '',
    `*Tutor:* ${data.fullName || 'Não informado'}`,
    `*WhatsApp do Tutor:* ${data.phone || 'Não informado'}`,
    `*Cidade / Bairro:* ${data.city || '-'} — ${data.neighborhood || '-'}`,
    `*Cachorro:* ${data.dogName || 'Não informado'}`,
    `*Raça:* ${data.dogBreed || 'Não informada'}`,
    data.ageMonths ? `*Idade:* ${data.ageMonths} meses` : '',
    data.weightKg ? `*Peso:* ${data.weightKg} kg` : '',
    data.temperament ? `*Temperamento:* ${data.temperament}` : '',
    data.goal ? `*Objetivo:* ${data.goal}` : '',
    `*Modalidade:* ${data.registrationModeLabel}`,
    `*E-mail Diário:* ${data.dailyEmailOptIn ? `Sim (${data.dailyEmailTime})` : 'Não'}`,
    '',
    'Olá, Treinador Ramon Pablo! Acabei de preencher meu cadastro no site e quero conversar sobre o treinamento do meu cão.',
  ].filter(Boolean);

  return lines.join('\n');
}

export interface BookingWhatsAppPayload {
  protocolCode?: string;
  packageName: string;
  priceFormatted: string;
  paymentMethodLabel: string;
  clientName: string;
  clientPhone: string;
  dogName: string;
  dogBreed: string;
  preferredDate: string;
  preferredSlotLabel: string;
  addressFull: string;
  notes?: string;
}

export function buildBookingWhatsAppText(data: BookingWhatsAppPayload): string {
  const lines = [
    '*NOVO AGENDAMENTO — RAMON PABLO K9 (BOPE)*',
    data.protocolCode ? `*Protocolo:* ${data.protocolCode}` : '',
    '',
    `*Opção Escolhida:* ${data.packageName}`,
    `*Valor:* ${data.priceFormatted}`,
    `*Pagamento:* ${data.paymentMethodLabel}`,
    `*Tutor:* ${data.clientName || 'Não informado'} (${data.clientPhone || '-'})`,
    `*Cão / Raça:* ${data.dogName || '-'} (${data.dogBreed || '-'})`,
    `*Data / Turno da Visita:* ${data.preferredDate} · ${data.preferredSlotLabel}`,
    `*Endereço:* ${data.addressFull || 'A combinar'}`,
    data.notes?.trim() ? `*Observações:* ${data.notes.trim()}` : '',
    '',
    'Olá, Treinador Ramon Pablo! Estou enviando os dados do meu agendamento para confirmação no WhatsApp.',
  ].filter(Boolean);

  return lines.join('\n');
}

export interface K9BotReplyResult {
  reply: string;
  whatsappText: string;
  quickActions: ('booking' | 'registration')[];
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function generateK9BotReply(
  userMessage: string,
  opts: {
    visitPriceFormatted: string;
    trainingValuesList: string;
    whatsappDisplay: string;
  }
): K9BotReplyResult {
  const text = normalizeSearchText(userMessage);
  const { visitPriceFormatted, trainingValuesList, whatsappDisplay } = opts;

  // 1. Visit / Analysis / R$ 40
  if (
    /\b(visita|vizita|analise|analize|avaliacao|40|casa|domicilio|ir la|aqui em casa)\b/.test(
      text
    )
  ) {
    return {
      reply: `A Visita de Análise no Lar com o Treinador Ramon Pablo (BOPE) custa ${visitPriceFormatted}. Ele vai até a sua casa avaliar o temperamento e o ambiente do seu cão para indicar exatamente qual treinamento (entre ${trainingValuesList}) traz o melhor resultado. Clique abaixo para agendar ou falar direto com o Ramon no Zap (${whatsappDisplay}).`,
      whatsappText: `Olá, Treinador Ramon Pablo! Quero agendar a Visita de Análise no Lar (${visitPriceFormatted}). Minha dúvida: ${userMessage}`,
      quickActions: ['booking'],
    };
  }

  // 2. Prices / Packages / Values (100, 200, 300, 400, 600)
  if (
    /\b(preco|valor|valores|quanto|custa|pacote|plano|planos|tabela|100|200|300|400|600|pix|cartao|parcela|pagar|pagamento)\b/.test(
      text
    )
  ) {
    return {
      reply: `Temos opções acessíveis para cada necessidade:\n• Visita de Análise no Lar: ${visitPriceFormatted} (define o treino ideal)\n• Opções de Treinamento: ${trainingValuesList}\nAceitamos PIX (com 5% OFF), cartão parcelado ou fechamento na visita. Toque no botão verde abaixo para falar direto com o Ramon no WhatsApp (${whatsappDisplay})!`,
      whatsappText: `Olá, Treinador Ramon Pablo! Quero saber mais sobre os valores (${visitPriceFormatted} na visita / treinos de ${trainingValuesList}). Mensagem: ${userMessage}`,
      quickActions: ['booking'],
    };
  }

  // 3. Registration / Cadastro / Email
  if (/\b(cadastro|cadastrar|ficha|inscrever|inscricao|email|e-mail|diario)\b/.test(text)) {
    return {
      reply: `Você pode preencher a Ficha de Cadastro do seu cachorro aqui na página e enviar os dados direto para o WhatsApp oficial do Ramon (${whatsappDisplay}). Assim seu cão já entra na fila de atendimento e você também pode receber dicas diárias!`,
      whatsappText: `Olá, Treinador Ramon Pablo! Quero fazer o cadastro do meu cachorro para treinamento. Mensagem: ${userMessage}`,
      quickActions: ['registration'],
    };
  }

  // 4. Behavior problems / Puppies / Guard / Obedience / Breeds
  if (
    /\b(filhote|puxa|guia|late|latido|morde|mordendo|agressivo|reativo|bravo|xixi|coco|guarda|protecao|obediencia|malinois|pitbull|pit bull|rottweiler|pastor|golden|shih|spitz|bulldog|cane corso|dobermann|raca|cachorro|cao)\b/.test(
      text
    )
  ) {
    return {
      reply: `Perfeito! O Ramon Pablo (Policial do BOPE · PM-AP) trabalha com todas as raças e idades — desde filhotes e obediência doméstica até correção de reatividade, passeio sem puxar e guarda tática K9. O primeiro passo recomendado é a Visita de Análise no Lar (${visitPriceFormatted}). Envie os detalhes do seu cão direto para o Zap do Ramon (${whatsappDisplay}) agora mesmo!`,
      whatsappText: `Olá, Treinador Ramon Pablo! Preciso de ajuda com o comportamento/adestramento do meu cão: ${userMessage}`,
      quickActions: ['booking', 'registration'],
    };
  }

  // 5. Certificate
  if (/\b(certificado|diploma|conclusao|comprovante)\b/.test(text)) {
    return {
      reply: `Sim! Todo treinamento concluído com o Ramon Pablo K9 emite Certificado Oficial nominal (em PNG e PDF para impressão) com os dados do tutor, do cão e da raça. Fale direto com o Ramon no Zap (${whatsappDisplay}) para iniciar o protocolo.`,
      whatsappText: `Olá, Treinador Ramon Pablo! Tenho interesse no treinamento com Certificado Oficial K9. Mensagem: ${userMessage}`,
      quickActions: ['booking'],
    };
  }

  // 6. Greetings / Direct WhatsApp / Contact
  if (
    /\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem|falar|contato|zap|whatsapp|numero|telefone|ramon|bope|atendente)\b/.test(
      text
    )
  ) {
    return {
      reply: `Olá! Seja muito bem-vindo ao atendimento automático K9 do Treinador Ramon Pablo (BOPE). Posso te passar os valores (Visita de Análise ${visitPriceFormatted} e treinos de ${trainingValuesList}), te ajudar no cadastro ou te levar direto para conversar com o próprio Ramon no WhatsApp ${whatsappDisplay}!`,
      whatsappText: `Olá, Treinador Ramon Pablo! Vim pelo site e quero falar sobre adestramento para o meu cachorro. Mensagem: ${userMessage}`,
      quickActions: ['booking', 'registration'],
    };
  }

  // 7. Universal fallback — ALWAYS answers every single message and directs to Ramon on WhatsApp
  return {
    reply: `Recebi sua mensagem! Para o Treinador Ramon Pablo te responder pessoalmente sobre "${userMessage.slice(0, 90)}", clique no botão verde abaixo — sua mensagem já vai pronta direto para o WhatsApp oficial dele (${whatsappDisplay}). Se preferir, também já pode agendar a Visita de Análise (${visitPriceFormatted})!`,
    whatsappText: `Olá, Treinador Ramon Pablo! Vim pelo Chat do site com a seguinte mensagem:\n"${userMessage}"`,
    quickActions: ['booking'],
  };
}
