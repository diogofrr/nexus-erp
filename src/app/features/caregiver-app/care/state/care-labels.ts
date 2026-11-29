import { CareSession, SessionModality, SessionStatus } from '@core/models';
import { IconName } from '@shared/ui';
import { FORMAT_LABEL } from '../../state/format-labels';

/**
 * Os textos de "Conversar com um psicólogo" (UX C8, B4; RN-ATD-02, 07, 09, 10, 15, 16, 19; rodada de 27/11/2026, seção C
 * do docs/22-rodada-ux.md). "Conversa" no lugar de "sessão", "psicólogo" no lugar de "profissional". Frases curtas, sem
 * jargão, sem promessa de resultado.
 */

export interface FormatOption {
  value: SessionModality;
  label: string;
  hint: string;
  icon: IconName;
}

/** Os 3 formatos, na ordem da tela (RN-ATD-02). */
export const FORMAT_OPTIONS: readonly FormatOption[] = [
  { value: 'online', label: FORMAT_LABEL.online, hint: 'Pelo celular ou pelo computador, de onde você estiver.', icon: 'video' },
  {
    value: 'in_person_coworking',
    label: FORMAT_LABEL.in_person_coworking,
    hint: 'Em uma sala com acesso sem degraus, em Uberlândia.',
    icon: 'building-2',
  },
  { value: 'in_person_home', label: FORMAT_LABEL.in_person_home, hint: 'O psicólogo vai até você, se o local for seguro e adequado.', icon: 'house' },
];

/** Aviso por formato, na folha de resumo (RN-ATD-07 e RN-ATD-09). O coworking não precisa de aviso. */
export const FORMAT_NOTICE: Readonly<Record<SessionModality, string | null>> = {
  online: 'O psicólogo confirma se o formato on-line serve para você. Se não servir, combina outro formato.',
  in_person_coworking: null,
  in_person_home: 'O psicólogo confirma se o local é adequado e seguro antes de confirmar a conversa.',
};

/** Psicoterapia, orientação ou "não sei" (S-07: "não sei" grava orientação e o psicólogo confirma na conversa). */
export type KindChoice = 'psychotherapy' | 'guidance' | 'unsure';

export const KIND_OPTIONS: readonly { value: KindChoice; label: string; hint?: string }[] = [
  { value: 'psychotherapy', label: 'Psicoterapia', hint: 'Conversas toda semana ou a cada quinze dias, para tratar o que você sente.' },
  { value: 'guidance', label: 'Orientação psicológica', hint: 'Uma conversa para tirar dúvidas sobre o cuidado e o que você sente.' },
  { value: 'unsure', label: 'Ainda não sei', hint: 'O psicólogo ajuda a decidir na conversa.' },
];

/** O caráter que a conversa mostra (RN-ATD-19: sempre à vista). */
export const KIND_LABEL: Readonly<Record<CareSession['kind'], string>> = {
  psychotherapy: 'Psicoterapia',
  guidance: 'Orientação psicológica',
};

export function kindFromChoice(choice: KindChoice): CareSession['kind'] {
  return choice === 'psychotherapy' ? 'psychotherapy' : 'guidance';
}

/** A situação da conversa, do jeito que o cuidador lê (S-15: quem confirma é a equipe ou o psicólogo). */
export function statusText(session: Pick<CareSession, 'status' | 'rescheduledToId'>): string {
  if (session.rescheduledToId) {
    return 'Remarcada';
  }
  const text: Readonly<Record<SessionStatus, string>> = {
    scheduled: 'A confirmar',
    confirmed: 'Confirmada',
    done: 'Realizada',
    cancelled_by_user: 'Cancelada por você',
    cancelled_by_psychologist: 'Cancelada pelo psicólogo. Marque outro horário.',
    no_show: 'Você não compareceu',
  };
  return text[session.status];
}

export const CANCEL_FREE = 'O cancelamento libera o horário. Não há custo.';
export const CANCEL_LATE = 'Faltam menos de 24 horas. Se cancelar agora, a conversa conta como perdida. Não há cobrança.';
export const RESCHEDULE_LATE =
  'Faltam menos de 24 horas. Se remarcar agora, a conversa atual conta como perdida. Não há cobrança.';
export const RESCHEDULE_FREE = 'O horário atual só é liberado depois que você marcar o novo.';

/**
 * A tela de sucesso depois de pedir a conversa (docs/22-rodada-ux.md, C.6): o título, e o próximo passo em uma frase só e
 * certa (CXC-007). RN-ATD-15: o psicólogo confirma até 24 horas antes.
 */
export const BOOKING_DONE_TITLE = 'Pedido de conversa enviado';
export const RESCHEDULE_DONE_TITLE = 'Novo horário enviado';
export const BOOKING_DONE_NEXT = 'O psicólogo confirma até 24 horas antes da conversa. Você pode acompanhar em Rotina.';
/** O caráter da conversa para quem escolheu "Ainda não sei": o psicólogo decide na conversa (S-07). */
export const KIND_TO_DEFINE = 'A definir na conversa';

export const PAYMENT_NOTE = 'O pagamento é feito diretamente no atendimento. No protótipo, não há cobrança.';

/** A cota do mês acabou: a conversa é avulsa (docs/20). "Você já usou as 2 sessões do mês incluídas no plano. Esta conversa é avulsa: R$ 120,00." */
export const QUOTA_USED_UP = (limit: number | 'all', price: string): string =>
  (limit === 1
    ? `Você já usou a sessão do mês incluída no plano. Esta conversa é avulsa: ${price}.`
    : `Você já usou as ${limit} sessões do mês incluídas no plano. Esta conversa é avulsa: ${price}.`);

export const NO_SLOTS_TITLE = 'Não há horários neste formato';
export const NO_SLOTS_TEXT = 'Não há horários neste formato nos próximos 14 dias. Escolha outro formato ou fale conosco.';
export const SLOT_TAKEN = 'Este horário acabou de ser reservado por outra pessoa. Escolha outro horário.';

/** Os erros de campo do passo do horário e da folha de resumo (docs/22-rodada-ux.md, F.6, linhas 25 a 27). */
export const PICK_REQUIRED = 'Escolha um dia e um horário para continuar.';
export const ADDRESS_REQUIRED = 'Informe o endereço da conversa.';
export const KIND_REQUIRED = 'Escolha uma das opções para continuar.';
