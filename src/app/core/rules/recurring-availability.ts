/**
 * Agenda recorrente do protótipo, em funções PURAS: quais horários cada psicólogo abre em cada dia útil. É a MESMA conta
 * para o aplicativo (`SessionBookingService.ensureOpenAvailability`, que completa a agenda ao abrir a tela) e para a
 * semente (que já nasce com os horários de quem entrou agora), para os dois nunca criarem vagas diferentes.
 *
 * - Quem tem 40 horas semanais ou mais abre 4 horários por dia; quem tem menos, 2; sem horas, nenhum.
 * - Os horários variam por pessoa (a posição dela na lista de psicólogos ativos, em ordem de id) e por dia.
 * - Sábado e domingo não têm horário.
 */
import { isWeekend } from '../clock/date-utils';
import { ISODate } from '../models/primitives';

/** Os horários de início possíveis (cada vaga dura 1 hora), dentro da agenda individual (08:00 às 18:00). */
export const RECURRING_HOURS: readonly string[] = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

/** Quantos horários por dia útil a pessoa abre, pelas horas semanais disponíveis. */
export function recurringSlotsPerDay(weeklyAvailableHours: number): number {
  return weeklyAvailableHours >= 40 ? 4 : weeklyAvailableHours > 0 ? 2 : 0;
}

/**
 * Os horários de início de um dia. `order` é a posição da pessoa entre os psicólogos ativos (em ordem de id), `dayOffset`
 * é quantos dias depois de hoje e `date` é o dia (fim de semana devolve vazio).
 */
export function recurringStartTimes(order: number, dayOffset: number, date: ISODate, perDay: number): string[] {
  if (isWeekend(date)) {
    return [];
  }
  return Array.from({ length: perDay }, (_, j) => RECURRING_HOURS[(order + dayOffset + j * 2) % RECURRING_HOURS.length] as string);
}
