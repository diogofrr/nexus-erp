/**
 * Nome e identificação dos encontros (rodada de 27/11/2026, pontos 8 e 9). Funções PURAS: recebem a atividade e "agora"
 * (do `Clock`) e devolvem texto. É a ÚNICA fonte do nome de uma turma, para o cuidador e para a equipe.
 *
 * - Ponto 8: a terapia em grupo não tem tema. O título gravado é sempre "Terapia em grupo" e o que distingue uma turma é
 *   quem conduz e o dia e a hora ("Terapia em grupo com Marina Gomes", "quartas às 16:00"). A capacitação continua com
 *   título e tema (RN-GRP-06).
 * - Ponto 9: a capacitação não tem vagas, lotação nem lista de espera. Só a terapia em grupo tem limite de vagas (turma
 *   pequena) e fila (RN-GRP-13, ajustada).
 */
import { compareDateTimes, dateOf, timeOf, weekday } from '../clock/date-utils';
import { Activity, ActivityKind, ActivityMeeting } from '../models/groups';
import { ISODateTime } from '../models/primitives';

/** O título fixo de toda terapia em grupo (AC-R27-89). */
export const GROUP_THERAPY_TITLE = 'Terapia em grupo';

/** Só a terapia em grupo tem limite de vagas e lista de espera (AC-R27-99 e 100). */
export function kindHasSeatLimit(kind: ActivityKind): boolean {
  return kind === 'group_therapy';
}

/** A atividade tem limite de vagas? (capacitação: nunca). */
export function hasSeatLimit(activity: Pick<Activity, 'kind'>): boolean {
  return kindHasSeatLimit(activity.kind);
}

/** As vagas da turma; `null` quando não há limite (capacitação) ou o dado não traz o número. */
export function seatLimitOf(activity: Pick<Activity, 'kind' | 'capacity'>): number | null {
  return hasSeatLimit(activity) && typeof activity.capacity === 'number' ? activity.capacity : null;
}

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
function joinWithAnd(names: readonly string[]): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1] as string}`;
}

/** Os nomes completos de quem conduz, ligados por "e"; texto vazio quando a atividade não traz condutor. */
export function leaderNames(activity: Pick<Activity, 'leaders'>): string {
  const names = (activity.leaders ?? []).map((l) => (l?.name ?? '').trim()).filter((name) => name !== '');
  return joinWithAnd(names);
}

/**
 * O nome do encontro em toda tela e em todo texto composto (AC-R27-85 e 87). Terapia em grupo: "Terapia em grupo com
 * {nome completo de quem conduz}" (mais de um condutor: nomes ligados por "e"); sem condutor gravado (dado corrompido),
 * só "Terapia em grupo" (AC-R27-93). Capacitação: o título dela.
 */
export function activityName(activity: Pick<Activity, 'kind' | 'title' | 'leaders'>): string {
  if (activity.kind !== 'group_therapy') {
    return activity.title;
  }
  const names = leaderNames(activity);
  return names ? `${GROUP_THERAPY_TITLE} com ${names}` : GROUP_THERAPY_TITLE;
}

const WEEKDAY_PLURALS: readonly string[] = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];

/** "05/11". */
function shortDate(at: ISODateTime): string {
  const date = dateOf(at);
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** Os encontros que ainda vão acontecer (não realizados, de agora em diante), em ordem. */
export function upcomingMeetings(activity: Pick<Activity, 'meetings'>, now: ISODateTime): ActivityMeeting[] {
  return [...(activity.meetings ?? [])]
    .filter((m) => !m.done && compareDateTimes(m.startAt, now) >= 0)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

/**
 * A segunda linha de identificação de uma turma (AC-R27-86): quando todos os encontros que ainda vão acontecer caem no
 * mesmo dia da semana e na mesma hora, "quartas às 16:00"; senão, a data e a hora do próximo encontro ("05/11 às 16:00").
 * Sem encontro por vir, vale a mesma conta sobre todos os encontros da atividade; sem encontro nenhum, `null`.
 */
export function activityScheduleLine(activity: Pick<Activity, 'meetings'>, now: ISODateTime): string | null {
  const upcoming = upcomingMeetings(activity, now);
  const pool = upcoming.length > 0 ? upcoming : [...(activity.meetings ?? [])].sort((a, b) => a.startAt.localeCompare(b.startAt));
  const first = pool[0];
  if (!first) {
    return null;
  }
  const day = weekday(dateOf(first.startAt));
  const time = timeOf(first.startAt);
  const regular = pool.every((m) => weekday(dateOf(m.startAt)) === day && timeOf(m.startAt) === time);
  return regular ? `${WEEKDAY_PLURALS[day] as string} às ${time}` : `${shortDate(first.startAt)} às ${time}`;
}

/** Nome e linha de dia e hora juntos, para listas de uma linha só: "Terapia em grupo com Marina Gomes, quartas às 16:00". */
export function activityFullLabel(activity: Pick<Activity, 'kind' | 'title' | 'leaders' | 'meetings'>, now: ISODateTime): string {
  const name = activityName(activity);
  const line = activity.kind === 'group_therapy' ? activityScheduleLine(activity, now) : null;
  return line ? `${name}, ${line}` : name;
}
