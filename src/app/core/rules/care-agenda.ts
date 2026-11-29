/**
 * Agenda da pessoa idosa no aplicativo do cuidador (RN-USR-07: o aplicativo oferece agenda e lembretes de consulta;
 * RN-USR-09: guarda só o necessário). Funções PURAS: recebem os compromissos e "agora" (do `Clock`) e devolvem a
 * lista, o agrupamento por dia ou os problemas de um formulário. Nada lê o relógio nem o banco.
 *
 * Servem a Hoje (próximo compromisso), a Agenda (lista, validação do formulário) e a Família (texto para copiar).
 */
import {
  addDays,
  compareDateTimes,
  dateOf,
  isValidIsoDate,
  timeOf,
  toIsoDateTime,
} from '../clock/date-utils';
import { CareAppointmentKind } from '../models/caregivers';
import { PlanId } from '../models/plans';
import { ISODate, ISODateTime } from '../models/primitives';
import { canUseFeature } from './plan-features';
import { NAME_MAX_CHARS, isTooLong } from './text-limits';

export type AppointmentKind = CareAppointmentKind;

/** O tipo que vem escolhido ao abrir um compromisso novo: a falta de escolha nunca impede salvar (AC-R27-143). */
export const DEFAULT_APPOINTMENT_KIND: AppointmentKind = 'appointment';

/**
 * Os tipos de serviço da rede credenciada que viram ícone na Agenda, na ordem da busca da Rede. Psicologia fica de fora
 * (resposta do líder ao PM, 27/11/2026): o ícone "Terapia" cobre.
 */
export const NETWORK_APPOINTMENT_KINDS: readonly AppointmentKind[] = [
  'physiotherapy',
  'professional_caregiver',
  'home_care',
  'nursing',
  'pharmacy',
  'clinic',
  'nutrition',
  'legal',
  'specialized_service',
];

/** Os tipos que não dependem da Rede (os únicos do plano Livre, ponto 11). */
export const BASE_APPOINTMENT_KINDS: readonly AppointmentKind[] = ['appointment', 'therapy'];

/** Os 11 tipos, na ordem da tela: "Consulta ou compromisso", "Terapia" e os tipos de serviço da rede. */
export const APPOINTMENT_KINDS: readonly AppointmentKind[] = [...BASE_APPOINTMENT_KINDS, ...NETWORK_APPOINTMENT_KINDS];

export const APPOINTMENT_KIND_LABELS: Readonly<Record<AppointmentKind, string>> = {
  appointment: 'Consulta ou compromisso',
  therapy: 'Terapia',
  physiotherapy: 'Fisioterapia',
  professional_caregiver: 'Cuidador(a)',
  home_care: 'Atendimento domiciliar',
  nursing: 'Enfermagem',
  pharmacy: 'Farmácia',
  clinic: 'Clínica',
  nutrition: 'Nutrição',
  legal: 'Advocacia',
  specialized_service: 'Serviço especializado',
};

/** O tipo é um dos de serviço da rede? */
export function isNetworkAppointmentKind(kind: AppointmentKind): boolean {
  return NETWORK_APPOINTMENT_KINDS.includes(kind);
}

/**
 * Os tipos que o plano pode escolher (AC-R27-141 e 142): quem tem a Rede (`network_search`) escolhe entre os 11; o Livre
 * só entre "Consulta ou compromisso" e "Terapia", porque o app não mostra a Rede a quem não a tem.
 */
export function appointmentKindsFor(planId: PlanId): readonly AppointmentKind[] {
  return canUseFeature(planId, 'network_search') ? APPOINTMENT_KINDS : BASE_APPOINTMENT_KINDS;
}

/** O plano pode gravar um compromisso com este tipo? */
export function canUseAppointmentKind(planId: PlanId, kind: AppointmentKind): boolean {
  return appointmentKindsFor(planId).includes(kind);
}

/**
 * O tipo que a tela MOSTRA (ícone e nome) para este plano (AC-R27-151): um compromisso guardado com tipo da rede aparece
 * como "Consulta ou compromisso" para quem está no Livre; o dado não muda e o ícone original volta ao subir de plano.
 * Valor desconhecido (dado antigo ou corrompido) também aparece como "Consulta ou compromisso".
 */
export function displayAppointmentKind(kind: string, planId: PlanId): AppointmentKind {
  const known = APPOINTMENT_KINDS.find((k) => k === kind);
  return known && canUseAppointmentKind(planId, known) ? known : DEFAULT_APPOINTMENT_KIND;
}

/** Tudo o que tem hora: compromisso da pessoa idosa ou conversa do cuidador com o psicólogo. */
export interface Timed {
  at: ISODateTime;
}

const TIME_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isTimeOfDay(value: string): boolean {
  return TIME_FORMAT.test(value);
}

export type AppointmentProblem =
  | 'title_required'
  | 'title_too_long'
  | 'place_too_long'
  | 'date_required'
  | 'date_invalid'
  | 'date_past'
  | 'time_required'
  | 'time_format'
  | 'time_past';

export interface AppointmentDraft {
  title: string;
  /** Onde ou com quem (opcional); só o tamanho é conferido. */
  place?: string;
  date: ISODate | null;
  time: string | null;
}

// ===== "Quando": dia e hora em um campo só (rodada de 27/11/2026, ponto 12) =====

/** O valor do campo "Quando": dia e hora locais juntos, `AAAA-MM-DDTHH:mm` (o formato de `datetime-local`). */
export type AppointmentWhen = string;

export type AppointmentWhenProblem = 'when_required' | 'when_invalid' | 'when_past';

const WHEN_FORMAT = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/;

/** Separa o valor de "Quando" em dia e hora; `null` quando o texto não tem o formato. Não confere se o dia existe. */
export function splitWhen(when: AppointmentWhen | null | undefined): { date: ISODate; time: string } | null {
  const match = WHEN_FORMAT.exec((when ?? '').trim());
  return match ? { date: match[1] as ISODate, time: match[2] as string } : null;
}

/**
 * O que está errado no campo "Quando" (AC-R27-145), um problema só por vez: vazio, dia ou hora que não existem, ou um
 * instante que já passou. Hoje com hora que ainda não passou (inclusive a hora exata de agora) vale. `null` = pode salvar.
 */
export function whenProblem(when: AppointmentWhen | null | undefined, now: ISODateTime): AppointmentWhenProblem | null {
  if (!when || when.trim() === '') {
    return 'when_required';
  }
  const parts = splitWhen(when);
  if (!parts || !isValidIsoDate(parts.date) || !isTimeOfDay(parts.time)) {
    return 'when_invalid';
  }
  const today = dateOf(now);
  if (parts.date < today || (parts.date === today && parts.time < timeOf(now))) {
    return 'when_past';
  }
  return null;
}

/** O instante gravado (`CareAppointment.at`) a partir de "Quando"; `null` quando o valor não serve. */
export function whenToInstant(when: AppointmentWhen | null | undefined): ISODateTime | null {
  const parts = splitWhen(when);
  return parts && isValidIsoDate(parts.date) && isTimeOfDay(parts.time) ? toIsoDateTime(parts.date, parts.time) : null;
}

/** O valor de "Quando" de um compromisso já gravado (para remarcar com o campo preenchido, AC-R27-147). */
export function instantToWhen(at: ISODateTime): AppointmentWhen {
  return `${dateOf(at)}T${timeOf(at)}`;
}

export interface AppointmentWhenDraft {
  title: string;
  /** Onde ou com quem (opcional); só o tamanho é conferido. */
  place?: string;
  /** Dia e hora juntos (`AAAA-MM-DDTHH:mm`). */
  when: AppointmentWhen | null;
}

export type AppointmentFormProblem = 'title_required' | 'title_too_long' | 'place_too_long' | AppointmentWhenProblem;

/**
 * Os problemas do formulário com o campo "Quando": título vazio ou longo demais, lugar longo demais e no máximo UM
 * problema de "Quando". Lista vazia = pode salvar.
 */
export function appointmentFormProblems(draft: AppointmentWhenDraft, now: ISODateTime): AppointmentFormProblem[] {
  const problems: AppointmentFormProblem[] = [];
  if (draft.title.trim() === '') {
    problems.push('title_required');
  } else if (isTooLong(draft.title, NAME_MAX_CHARS)) {
    problems.push('title_too_long');
  }
  if (isTooLong(draft.place ?? '', NAME_MAX_CHARS)) {
    problems.push('place_too_long');
  }
  const when = whenProblem(draft.when, now);
  if (when) {
    problems.push(when);
  }
  return problems;
}

/**
 * Formulário ANTIGO, com dia e hora em dois campos (seis problemas). Fica só até a tela da Agenda passar ao campo
 * "Quando" (lote B da rodada de 27/11/2026); depois disso, use `appointmentFormProblems`.
 *
 * O que está errado num compromisso novo ou remarcado: título vazio ou longo demais (120 caracteres), dia que não existe
 * ou já passou, hora fora do formato ou de hoje que já passou. Lista vazia = pode salvar.
 */
export function appointmentProblems(draft: AppointmentDraft, now: ISODateTime): AppointmentProblem[] {
  const problems: AppointmentProblem[] = [];
  if (draft.title.trim() === '') {
    problems.push('title_required');
  } else if (isTooLong(draft.title, NAME_MAX_CHARS)) {
    problems.push('title_too_long');
  }
  if (isTooLong(draft.place ?? '', NAME_MAX_CHARS)) {
    problems.push('place_too_long');
  }
  const today = dateOf(now);
  let dateOk = false;
  if (!draft.date) {
    problems.push('date_required');
  } else if (!isValidIsoDate(draft.date)) {
    problems.push('date_invalid');
  } else if (draft.date < today) {
    problems.push('date_past');
  } else {
    dateOk = true;
  }
  if (!draft.time) {
    problems.push('time_required');
  } else if (!isTimeOfDay(draft.time)) {
    problems.push('time_format');
  } else if (dateOk && draft.date === today && draft.time < timeOf(now)) {
    problems.push('time_past');
  }
  return problems;
}

/** Em ordem de data e hora (os de mesmo horário ficam na ordem em que vieram). */
export function sortByTime<T extends Timed>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareDateTimes(a.at, b.at));
}

/** Os que acontecem em um dia. */
export function onDate<T extends Timed>(items: readonly T[], date: ISODate): T[] {
  return sortByTime(items.filter((item) => dateOf(item.at) === date));
}

/** Os do intervalo de dias, inclusive nas duas pontas. */
export function betweenDates<T extends Timed>(items: readonly T[], from: ISODate, to: ISODate): T[] {
  return sortByTime(items.filter((item) => dateOf(item.at) >= from && dateOf(item.at) <= to));
}

/** O mais próximo que ainda não passou (a partir de agora, inclusive). */
export function nextOne<T extends Timed>(items: readonly T[], now: ISODateTime): T | undefined {
  return sortByTime(items).find((item) => compareDateTimes(item.at, now) >= 0);
}

/** O horário já passou? */
export function isPastTime(at: ISODateTime, now: ISODateTime): boolean {
  return compareDateTimes(at, now) < 0;
}

export interface DayGroup<T extends Timed> {
  date: ISODate;
  items: T[];
}

/** Agrupa por dia, em ordem; só entram os dias que têm item (dia vazio não aparece). */
export function groupByDay<T extends Timed>(items: readonly T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  sortByTime(items).forEach((item) => {
    const date = dateOf(item.at);
    const last = groups[groups.length - 1];
    if (last && last.date === date) {
      last.items.push(item);
    } else {
      groups.push({ date, items: [item] });
    }
  });
  return groups;
}

/** Último dia da janela "próximos N dias" a partir de hoje (14 dias valem de hoje até hoje + 13). */
export function windowEnd(today: ISODate, days: number): ISODate {
  return addDays(today, days - 1);
}

/** `ISODateTime` de um dia e uma hora escolhidos na tela. */
export function appointmentInstant(date: ISODate, time: string): ISODateTime {
  return toIsoDateTime(date, time);
}
