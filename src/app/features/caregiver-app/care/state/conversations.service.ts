import { Injectable, computed, inject } from '@angular/core';
import { BookingFieldError, BookingInput, BookingQuote, SessionBookingService } from '@core/care/session-booking.service';
import { Clock, addDays, compareDateTimes, dateOf, timeOf } from '@core/clock';
import { Database } from '@core/data';
import { formatMoney } from '@core/format';
import { CareSession, ID, ISODate, PsychologistProfile, Room, SessionModality } from '@core/models';
import { isRoomBookable } from '@core/rules/rooms';
import { NAME_MAX_CHARS, isTooLong, tooLongText } from '@core/rules/text-limits';
import { CaregiverContextService } from '../../state/caregiver-context.service';
import { failureText } from '../../state/copy-feedback';
import { formatDayShort, relativeDateTime } from '../../state/day-format';
import { psychologistRole } from '../../state/people-format';
import { FORMAT_LABEL } from '../../state/format-labels';
import { includedSentence, quotaSentence } from '@core/rules/plan-quotas';
import { DayChip, PersonGroup, dayChip, groupByPerson } from './booking-view';
import {
  ADDRESS_REQUIRED,
  KIND_LABEL,
  KIND_REQUIRED,
  KIND_TO_DEFINE,
  KindChoice,
  QUOTA_USED_UP,
  SLOT_TAKEN,
  kindFromChoice,
  statusText,
} from './care-labels';

/** Quantos dias à frente a pessoa vê horários (UX B4: "próximos 14 dias"). */
export const WINDOW_DAYS = 14;

/** Uma conversa como a tela mostra (as do próprio cuidador, e de mais ninguém). */
export interface Conversation {
  id: ID;
  startAt: string;
  /** "qui, 06/11, às 14:00" ou "hoje às 14:00". */
  whenText: string;
  /** "qui, 06/11". */
  dayText: string;
  time: string;
  /** O nome COMPLETO de quem atende ("João Eduardo", "Maria José"): nunca só o primeiro nome (AC-R27-03). */
  psychologistName: string;
  psychologistRole: string;
  crp: string;
  format: SessionModality;
  formatLabel: string;
  kindLabel: string;
  statusText: string;
  /** Local da conversa: a sala e o endereço, ou o endereço de casa. `null` no on-line. */
  place: string | null;
  upcoming: boolean;
  /** Cancelar ou remarcar agora conta como falta (menos de 24 horas). */
  late: boolean;
  session: CareSession;
}

/** Um horário aberto que a pessoa pode escolher, sem etiqueta e sem dizer por que existe (RN-ATD-12). */
export interface SlotOption {
  slotId: ID;
  psychologistId: ID;
  /** O nome COMPLETO de quem atende (AC-R27-03 e 35). */
  psychologistName: string;
  date: ISODate;
  time: string;
  /** "14:00, com Isabelle Ramos": o nome acessível da ficha do horário. */
  label: string;
}

/** Um dia com horário aberto: a ficha da faixa de dias e os horários dele, por pessoa e por período (UX C.4). */
export interface DayGroup {
  date: ISODate;
  /** "qui, 06/11". */
  label: string;
  /** A ficha do dia ("qui", "27", "nov") e o nome acessível com a quantidade de horários. */
  chip: DayChip;
  slots: SlotOption[];
  /** Um cartão por pessoa, em ordem alfabética, com os horários em manhã, tarde e noite. */
  people: PersonGroup<SlotOption>[];
}

/** Uma opção do filtro "Com quem": só o nome (o filtro não é vitrine). */
export interface PersonOption {
  id: ID;
  name: string;
}

/** O valor da conversa como a folha de resumo mostra (docs/20): incluída na cota do mês ou avulsa. */
export interface PriceView {
  /** O plano permite marcar (Cuida e Sustenta). */
  allowed: boolean;
  /** Cabe na cota do mês: R$ 0,00. */
  included: boolean;
  /** "Incluída no seu plano (1 de 2 neste mês)" quando incluída; senão a frase da cota esgotada. */
  quotaText: string;
  /** "Neste mês: 1 de 2 sessões usadas" (para o cabeçalho da tela). */
  monthText: string;
  baseText: string;
  totalText: string;
}

export interface BookRequest {
  slotId: ID;
  psychologistId: ID;
  format: SessionModality;
  kind: KindChoice;
  /** Endereço de casa, só no formato "Em casa". */
  address: string;
}

export type ConversationResult =
  { ok: true; session: CareSession } | { ok: false; error: string; field: string };

const CONVERSATION_NOT_FOUND = 'Esta conversa não foi encontrada. Atualize a tela e tente novamente.';

/** A frase do erro, na voz do aplicativo (sem dizer por que um horário não vale: RN-ATD-12). */
export function bookingErrorText(errors: readonly BookingFieldError[]): { field: string; error: string } {
  const first = errors[0];
  if (!first) {
    return { field: 'session', error: failureText('marcar a conversa') };
  }
  switch (first.field) {
    case 'slot':
      return first.message.includes('acabou de ser reservada')
        ? { field: 'slot', error: SLOT_TAKEN }
        : first.message.includes('já passou') || first.message.includes('ainda não passou')
          ? { field: 'slot', error: 'Este horário já passou. Escolha outro horário.' }
          : first.message.includes('diferente do atual')
            ? { field: 'slot', error: 'Escolha um horário diferente do atual.' }
            : { field: 'slot', error: 'Este horário não está mais disponível. Escolha outro horário.' };
    case 'room':
      return { field: 'room', error: 'Não há sala disponível neste horário. Escolha outro horário ou outro formato.' };
    case 'homeAddress':
      return { field: 'homeAddress', error: ADDRESS_REQUIRED };
    case 'kind':
      return { field: 'kind', error: KIND_REQUIRED };
    case 'modality':
      return { field: 'modality', error: 'Escolha o formato da conversa.' };
    case 'plan':
      return { field: 'plan', error: 'O seu plano atual não inclui esta conversa. Consulte o que ele inclui em Meu plano.' };
    default:
      // Um campo que este mapa não conhece: a frase única de falha, nunca a mensagem crua do núcleo (AC-R27-161).
      return { field: first.field, error: failureText('marcar a conversa') };
  }
}

/**
 * As conversas do cuidador com os psicólogos da Nexus (docs/20; UX C8, B4; RN-ATD-02, 07, 09, 10, 12, 15, 16, 19). Lê e grava
 * pelo núcleo (`SessionBookingService`, a MESMA regra da agenda da equipe): só Cuida e Sustenta marcam; dentro da cota do mês
 * a conversa custa R$ 0,00, além dela é avulsa; cancelar com menos de 24 horas consome a cota (RN-ATD-16); só os psicólogos
 * com registro ativo, só salas com os 4 itens de acessibilidade. A tela nunca recalcula regra e NUNCA mostra por que um
 * horário existe (prioridade de agenda, RN-ATD-12): quem não tem direito a esses horários nem os vê.
 */
@Injectable({ providedIn: 'root' })
export class ConversationsService {
  private readonly ctx = inject(CaregiverContextService);
  private readonly db = inject(Database);
  private readonly clock = inject(Clock);
  private readonly booking = inject(SessionBookingService);

  /** Garante horários abertos nos próximos dias (agenda recorrente do protótipo): chamado ao abrir a tela de marcar. */
  ensureAvailability(): void {
    if (this.ctx.caregiverId()) {
      this.booking.ensureOpenAvailability();
    }
  }

  /** Todas as conversas da pessoa, da mais próxima para a mais antiga a partir de hoje (as futuras primeiro). */
  readonly all = computed<Conversation[]>(() => {
    const id = this.ctx.caregiverId();
    if (!id) {
      return [];
    }
    const today = this.ctx.today();
    return this.db.careSessions
      .query((s) => s.caregiverId === id)
      .map((s) => this.toConversation(s, today));
  });

  /** As que ainda vão acontecer (agendada ou confirmada, daqui para a frente), da mais próxima. */
  readonly upcoming = computed(() =>
    this.all()
      .filter((c) => c.upcoming)
      .sort((a, b) => a.startAt.localeCompare(b.startAt)),
  );

  /** "Sua próxima conversa". */
  readonly next = computed<Conversation | null>(() => this.upcoming()[0] ?? null);

  /** As anteriores, da mais recente. */
  readonly previous = computed(() =>
    this.all()
      .filter((c) => !c.upcoming)
      .sort((a, b) => b.startAt.localeCompare(a.startAt)),
  );

  /** O plano permite marcar conversas (Cuida e Sustenta, docs/20). Quem não pode vê a página calma, sem botão. */
  readonly canBook = computed(() => this.ctx.canUse('individual_session'));

  /** A cota do mês de hoje: "Neste mês: 1 de 2 sessões usadas". */
  readonly monthText = computed(() => quotaSentence(this.ctx.quotas().individualSessions, 'sessões'));

  /**
   * O valor da conversa num dia (docs/20): dentro da cota do mês da vaga, R$ 0,00 e "Incluída no seu plano (1 de 2 neste mês)";
   * além dela, o valor avulso. Sem dia, vale o mês de hoje. Na remarcação a conversa antiga não conta (`exceptSessionId`).
   */
  priceFor(slotDate?: ISODate, exceptSessionId?: ID): PriceView {
    const id = this.ctx.caregiverId();
    if (!id) {
      return { allowed: false, included: false, quotaText: '', monthText: '', baseText: formatMoney(0), totalText: formatMoney(0) };
    }
    const quote: BookingQuote = this.booking.quote(id, slotDate, exceptSessionId);
    return {
      allowed: quote.allowed,
      included: quote.included,
      quotaText: quote.included ? includedSentence(quote.quota) : QUOTA_USED_UP(quote.quota.limit, formatMoney(quote.baseCents)),
      monthText: quotaSentence(quote.quota, 'sessões'),
      baseText: formatMoney(quote.baseCents),
      totalText: formatMoney(quote.totalCents),
    };
  }

  /** A primeira sala reservável (4 itens de acessibilidade, RN-ATD-10): a que a tela cita antes de a pessoa escolher o horário. */
  readonly room = computed<Room | null>(() => {
    const rooms = this.db.rooms
      .query((r) => isRoomBookable(r))
      .sort((a, b) => a.name.localeCompare(b.name));
    return rooms[0] ?? null;
  });

  /**
   * A sala do coworking livre no horário da vaga: a primeira reservável que nenhuma outra conversa nem encontro de grupo usa
   * nessa hora (RN-ATD-10, QAC-013). `null` quando todas estão ocupadas: nesse horário o coworking não é oferecido.
   */
  roomForSlot(slotId: ID | null | undefined): Room | null {
    const slot = slotId ? this.db.availabilitySlots.get(slotId) : undefined;
    return (slot ? this.booking.freeRoomForSlot(slot) : undefined) ?? null;
  }

  /**
   * Horários abertos nos próximos 14 dias para o formato, um grupo por dia (só os dias que têm horário), cada dia com os
   * horários por pessoa e por período. Só psicólogos com registro ativo; no coworking só se existe sala reservável. Os
   * horários de prioridade aparecem como os outros (sem etiqueta) para quem tem direito a eles, e não aparecem para quem
   * não tem. Com `psychologistId` (o filtro "Com quem"), só os horários dessa pessoa (AC-R27-36).
   */
  slotsFor(format: SessionModality | null, psychologistId: ID | null = null): DayGroup[] {
    const today = this.ctx.today();
    const byDate = new Map<ISODate, SlotOption[]>();
    this.openSlots(format)
      .filter((option) => !psychologistId || option.psychologistId === psychologistId)
      .forEach((option) => byDate.set(option.date, [...(byDate.get(option.date) ?? []), option]));
    return [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, slots]) => ({
        date,
        label: formatDayShort(date, today),
        chip: dayChip(date, today, slots.length),
        slots: slots.sort((a, b) => a.time.localeCompare(b.time) || a.psychologistName.localeCompare(b.psychologistName, 'pt-BR')),
        people: groupByPerson(slots),
      }));
  }

  /**
   * Quem tem horário aberto na janela, no formato: as opções do filtro "Com quem", em ordem alfabética, pelo nome
   * completo e sem tratamento (AC-R27-36). Só o nome: sem foto e sem descrição.
   */
  peopleFor(format: SessionModality | null): PersonOption[] {
    const names = new Map<ID, string>();
    this.openSlots(format).forEach((option) => names.set(option.psychologistId, option.psychologistName));
    return [...names.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id));
  }

  /** Acha o horário de uma opção (a vaga pode ter sido tomada desde que a lista abriu). */
  optionOf(slotId: ID): SlotOption | null {
    const slot = this.db.availabilitySlots.get(slotId);
    const psy = slot ? this.db.psychologists.get(slot.psychologistId) : undefined;
    return slot && psy ? this.toOption(slot.id, psy, slot.date, slot.start) : null;
  }

  /** Todos os horários abertos da janela para o formato, de todas as pessoas com registro ativo. */
  private openSlots(format: SessionModality | null): SlotOption[] {
    const id = this.ctx.caregiverId();
    if (!id || !format || (format === 'in_person_coworking' && !this.room())) {
      return [];
    }
    const last = addDays(this.ctx.today(), WINDOW_DAYS);
    const priority = this.booking.canSeePriority(id);
    return this.booking.activePsychologists().flatMap((psy: PsychologistProfile) =>
      this.booking
        .freeSlots(psy.id, priority)
        .filter((slot) => slot.date <= last)
        // No coworking só entram os horários em que há sala livre (duas conversas nunca caem na mesma sala).
        .filter((slot) => format !== 'in_person_coworking' || this.roomForSlot(slot.id) !== null)
        .map((slot) => this.toOption(slot.id, psy, slot.date, slot.start)),
    );
  }

  /** O nome completo vem do núcleo (`psychologistFullName`): nunca "com João" nem "com Maria" (AC-R27-03). */
  private toOption(slotId: ID, psy: PsychologistProfile, date: ISODate, time: string): SlotOption {
    const name = this.booking.psychologistFullName(psy.id) || psy.displayName;
    return { slotId, psychologistId: psy.id, psychologistName: name, date, time, label: `${time}, com ${name}` };
  }

  /** "Isabelle Ramos, da equipe de psicologia"; com CRP cadastrado, ele vem entre parênteses. */
  psychologistLine(psychologistName: string, crp: string): string {
    const base = `${psychologistName}, ${psychologistRole(psychologistName)}`;
    return crp ? `${base} (${crp}, fictício)` : base;
  }

  crpOf(psychologistId: ID): string {
    return this.db.psychologists.get(psychologistId)?.crp ?? '';
  }

  // ===== Gravações =====

  /** Marca a conversa. A confirmação (a folha de resumo) vem sempre antes. */
  book(request: BookRequest): ConversationResult {
    if (isTooLong(request.address, NAME_MAX_CHARS)) {
      return { ok: false, field: 'homeAddress', error: tooLongText(NAME_MAX_CHARS) };
    }
    const result = this.booking.schedule(this.toInput(request));
    if (!result.ok) {
      return { ok: false, ...bookingErrorText(result.errors) };
    }
    // "Ainda não sei" grava orientação; o aplicativo guarda que a pessoa não escolheu, para mostrar "A definir na conversa" (CXC-007).
    const session = request.kind === 'unsure' ? this.db.careSessions.update(result.value.id, { kindUndecided: true }) : result.value;
    return { ok: true, session };
  }

  /** Cancela a conversa da própria pessoa: com 24 horas ou mais libera o horário; com menos, vira falta. */
  cancel(conversation: Conversation): ConversationResult {
    if (!this.isMine({ id: conversation.id })) {
      return { ok: false, field: 'session', error: CONVERSATION_NOT_FOUND };
    }
    const result = this.booking.cancel(conversation.id, 'user');
    return result.ok ? { ok: true, session: result.value } : { ok: false, ...bookingErrorText(result.errors) };
  }

  /** Remarca: escolhe o horário novo e só então libera o antigo. */
  reschedule(conversation: Conversation, request: BookRequest): ConversationResult {
    if (!this.isMine({ id: conversation.id })) {
      return { ok: false, field: 'session', error: CONVERSATION_NOT_FOUND };
    }
    if (isTooLong(request.address, NAME_MAX_CHARS)) {
      return { ok: false, field: 'homeAddress', error: tooLongText(NAME_MAX_CHARS) };
    }
    const result = this.booking.reschedule(conversation.id, this.toInput(request), 'user');
    if (!result.ok) {
      return { ok: false, ...bookingErrorText(result.errors) };
    }
    // A conversa nova herda o "A definir na conversa" da antiga.
    const session = conversation.session.kindUndecided ? this.db.careSessions.update(result.value.id, { kindUndecided: true }) : result.value;
    return { ok: true, session };
  }

  /**
   * A pessoa tem direito a esta conversa? Só as dela. Confere o registro guardado pelo id, nunca o objeto recebido (quem
   * chama o serviço direto pode montar um objeto com o dono certo e o id de outra pessoa: QAC-001).
   */
  isMine(session: Pick<CareSession, 'id'>): boolean {
    const stored = this.db.careSessions.get(session.id);
    return !!stored && stored.caregiverId === this.ctx.caregiverId();
  }

  // ===== Internos =====

  private toInput(request: BookRequest): BookingInput {
    const caregiverId = this.ctx.requireCaregiverId();
    const room = request.format === 'in_person_coworking' ? this.roomForSlot(request.slotId) : null;
    return {
      caregiverId,
      psychologistId: request.psychologistId,
      slotId: request.slotId,
      modality: request.format,
      kind: kindFromChoice(request.kind),
      ...(room ? { roomId: room.id } : {}),
      ...(request.format === 'in_person_home'
        ? { homeAddress: request.address, homeSafetyPending: true }
        : {}),
    };
  }

  private toConversation(session: CareSession, today: ISODate): Conversation {
    const psy = this.db.psychologists.get(session.psychologistId);
    const name = this.booking.psychologistFullName(session.psychologistId) || 'Psicólogo da Nexus';
    const room = session.roomId ? this.db.rooms.get(session.roomId) : undefined;
    const started = this.booking.hasStarted(session);
    const open = session.status === 'scheduled' || session.status === 'confirmed';
    const date = dateOf(session.startAt);
    return {
      id: session.id,
      startAt: session.startAt,
      whenText: relativeDateTime(session.startAt, today),
      dayText: formatDayShort(date, today),
      time: timeOf(session.startAt),
      psychologistName: name,
      psychologistRole: psychologistRole(name),
      crp: psy?.crp ?? '',
      format: session.modality,
      formatLabel: FORMAT_LABEL[session.modality],
      kindLabel: session.kindUndecided ? KIND_TO_DEFINE : KIND_LABEL[session.kind],
      statusText: statusText(session),
      place:
        session.modality === 'in_person_coworking' && room
          ? `${room.name}, ${room.address}`
          : session.modality === 'in_person_home'
            ? (session.homeAddress ?? null)
            : null,
      upcoming: open && !started && compareDateTimes(session.startAt, this.clock.now()) > 0,
      late: this.booking.isLateCancellation(session),
      session,
    };
  }
}
