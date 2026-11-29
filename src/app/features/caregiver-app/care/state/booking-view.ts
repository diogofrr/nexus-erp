/**
 * O passo "Escolha o dia e o horário" de Conversar com um psicólogo (rodada de 27/11/2026, docs/22-rodada-ux.md, C.4):
 * funções PURAS que arrumam os horários abertos do jeito que a tela mostra. Um dia por vez (AC-R27-34), um cartão por
 * pessoa em ordem alfabética, com o nome COMPLETO sempre à vista (AC-R27-03 e 35), e os horários separados em manhã,
 * tarde e noite. Nada aqui diz por que um horário existe nem ordena por prioridade (RN-ATD-12).
 */
import { daysBetween } from '../../../../core/clock/date-utils';
import { ID, ISODate } from '../../../../core/models';
import { IconName } from '../../../../shared/ui/display/icon.component';
import { formatDayFull, monthShort, weekdayShort } from '../../state/day-format';

/** Um horário aberto, só com o que este arquivo precisa (o `SlotOption` do serviço atende a este contrato). */
export interface SlotLike {
  slotId: ID;
  psychologistId: ID;
  psychologistName: string;
  date: ISODate;
  time: string;
}

export type DayPeriod = 'morning' | 'afternoon' | 'night';

export const PERIOD_VIEW: Readonly<Record<DayPeriod, { label: string; icon: IconName }>> = {
  morning: { label: 'Manhã', icon: 'sunrise' },
  afternoon: { label: 'Tarde', icon: 'sun' },
  night: { label: 'Noite', icon: 'moon' },
};

const PERIOD_ORDER: readonly DayPeriod[] = ['morning', 'afternoon', 'night'];

/** Manhã: até 11:59. Tarde: de 12:00 a 17:59. Noite: de 18:00 em diante. */
export function periodOf(time: string): DayPeriod {
  const hour = Number(time.slice(0, 2));
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'night';
}

export interface PeriodGroup<T extends SlotLike> {
  key: DayPeriod;
  label: string;
  icon: IconName;
  slots: T[];
}

/** O cartão de uma pessoa no dia: o nome completo e os horários dela por período (período sem horário não aparece). */
export interface PersonGroup<T extends SlotLike> {
  psychologistId: ID;
  name: string;
  periods: PeriodGroup<T>[];
}

/** Os horários de UM dia, por pessoa (ordem alfabética do nome completo) e por período (ordem da hora). */
export function groupByPerson<T extends SlotLike>(slots: readonly T[]): PersonGroup<T>[] {
  const byPerson = new Map<ID, T[]>();
  slots.forEach((slot) => byPerson.set(slot.psychologistId, [...(byPerson.get(slot.psychologistId) ?? []), slot]));
  return [...byPerson.entries()]
    .map(([psychologistId, mine]) => ({
      psychologistId,
      name: mine[0]?.psychologistName ?? '',
      periods: PERIOD_ORDER.map((key) => ({
        key,
        ...PERIOD_VIEW[key],
        slots: mine.filter((slot) => periodOf(slot.time) === key).sort((a, b) => a.time.localeCompare(b.time)),
      })).filter((period) => period.slots.length > 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.psychologistId.localeCompare(b.psychologistId));
}

/** A ficha de um dia na faixa de dias: "qui", "27", "nov" e o nome acessível com a quantidade de horários (AC-R27-40). */
export interface DayChip {
  /** "qui"; hoje e amanhã viram "hoje" e "amanhã". */
  dow: string;
  /** "27". */
  num: string;
  /** "nov". */
  mon: string;
  /** "quinta-feira, 27 de novembro". */
  full: string;
  /** "quinta-feira, 27 de novembro, 6 horários" (com "hoje, " ou "amanhã, " na frente quando for o caso). */
  aria: string;
}

export function dayChip(date: ISODate, today: ISODate, slotCount: number): DayChip {
  const distance = daysBetween(today, date);
  const near = distance === 0 ? 'hoje' : distance === 1 ? 'amanhã' : null;
  const full = formatDayFull(date);
  const count = `${slotCount} ${slotCount === 1 ? 'horário' : 'horários'}`;
  return {
    dow: near ?? weekdayShort(date),
    num: String(Number(date.slice(8, 10))),
    mon: monthShort(date),
    full,
    aria: `${near ? `${near}, ` : ''}${full}, ${count}`,
  };
}

/** "Quinta-feira, 27 de novembro, às 10:00": o dia por extenso com a hora, para o resumo e a tela de sucesso. */
export function fullWhenText(date: ISODate, time: string): string {
  const full = formatDayFull(date);
  return `${full.charAt(0).toUpperCase()}${full.slice(1)}, às ${time}`;
}
