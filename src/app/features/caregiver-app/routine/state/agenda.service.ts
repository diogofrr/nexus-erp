import { Injectable, inject } from '@angular/core';
import { CaregiverOwnership } from '../../../../core/auth/caregiver-ownership';
import { Clock } from '../../../../core/clock/clock.service';
import { Database } from '../../../../core/data/database';
import { CareAppointment, ID } from '../../../../core/models';
import {
  AppointmentFormProblem,
  AppointmentKind,
  AppointmentWhen,
  AppointmentWhenDraft,
  appointmentFormProblems,
  canUseAppointmentKind,
  whenToInstant,
} from '../../../../core/rules/care-agenda';
import { CaregiverContextService } from '../../state/caregiver-context.service';

/** O que impede de salvar: um problema do formulário ou um compromisso que o plano não pode gravar. */
export type AgendaProblem = AppointmentFormProblem | 'kind_not_allowed';

/** Compromisso que não pôde ser salvo. `problems` diz o que está errado (a tela mostra junto de cada campo). */
export class AgendaError extends Error {
  constructor(
    message: string,
    readonly problems: readonly AgendaProblem[],
  ) {
    super(message);
    this.name = 'AgendaError';
  }
}

/** O que o formulário "Novo compromisso" entrega. */
export interface AppointmentInput {
  title: string;
  kind: AppointmentKind;
  /** "Quando": dia e hora juntos, `AAAA-MM-DDTHH:mm` (o valor de `datetime-local`). */
  when: AppointmentWhen;
  /** Local ou profissional (opcional). */
  place: string;
  reminder: boolean;
}

/**
 * Agenda da pessoa idosa no aplicativo do cuidador (RN-USR-07, RN-USR-09): adicionar, remarcar, ligar ou desligar o
 * lembrete e excluir. Valida na borda com a regra pura do núcleo (`appointmentFormProblems`, com o campo único
 * "Quando"), então a tela e o serviço dizem a mesma coisa. Excluir devolve o registro para o "Desfazer" (`restore`). O
 * cuidador não gera linha de log do próprio dado (decisão 2 do contexto).
 *
 * O plano decide os compromissos que podem ser gravados (`canUseAppointmentKind`): quem não tem a Rede (plano Livre) só
 * grava "Consulta ou compromisso" e "Terapia", mesmo com o formulário forjado. Remarcar um compromisso antigo de serviço
 * da rede continua valendo (o dado não muda, AC-R27-151); o que se recusa é PASSAR a um tipo que o plano não inclui.
 *
 * ```ts
 * const agenda = inject(AgendaService);
 * const created = agenda.add('el_0001', { title: 'Consulta', kind: 'appointment', when: '2026-11-06T15:00', place: '', reminder: true });
 * ```
 */
@Injectable({ providedIn: 'root' })
export class AgendaService {
  private readonly db = inject(Database);
  private readonly clock = inject(Clock);
  private readonly ownership = inject(CaregiverOwnership);
  private readonly ctx = inject(CaregiverContextService);

  /** Os compromissos da pessoa idosa (reativo). */
  appointmentsOf(elderId: ID): CareAppointment[] {
    if (!this.ownership.ownsElder(elderId)) {
      return [];
    }
    return this.db.careAppointments.query((a) => a.elderId === elderId);
  }

  /** O que impede de salvar (lista vazia = pode). */
  problems(input: AppointmentWhenDraft): AppointmentFormProblem[] {
    return appointmentFormProblems(input, this.clock.now());
  }

  add(elderId: ID, input: AppointmentInput): CareAppointment {
    this.ownership.assertElder(elderId);
    this.assertValid(input, null);
    const place = input.place.trim();
    return this.db.careAppointments.create({
      elderId,
      title: input.title.trim(),
      at: this.instantOf(input),
      kind: input.kind,
      reminder: input.reminder,
      ...(place ? { place } : {}),
    });
  }

  /** Remarca (e corrige o resto). Devolve o registro de antes, para o "Desfazer". */
  update(id: ID, input: AppointmentInput): { before: CareAppointment; after: CareAppointment } {
    this.ownership.assertAppointment(id);
    const before = this.db.careAppointments.require(id);
    this.assertValid(input, before.kind);
    const place = input.place.trim();
    const after = this.db.careAppointments.update(id, {
      title: input.title.trim(),
      at: this.instantOf(input),
      kind: input.kind,
      reminder: input.reminder,
      place: place ? place : undefined,
    });
    return { before, after };
  }

  /** "Receber lembrete" ligado ou desligado, sem confirmação (é reversível). */
  setReminder(id: ID, reminder: boolean): CareAppointment {
    this.ownership.assertAppointment(id);
    return this.db.careAppointments.update(id, { reminder });
  }

  /** Exclui da agenda. Devolve o registro removido para o "Desfazer". */
  remove(id: ID): CareAppointment {
    this.ownership.assertAppointment(id);
    const removed = this.db.careAppointments.require(id);
    this.db.careAppointments.remove(id);
    return removed;
  }

  /** Volta o que foi excluído (ou o horário de antes de uma remarcação), com o mesmo id. */
  restore(record: CareAppointment): CareAppointment {
    // O registro excluído já não existe: o "Desfazer" só confere a pessoa idosa. Se ele existe (remarcação
    // desfeita), tem de ser de quem está na sessão também.
    const existing = this.db.careAppointments.get(record.id);
    this.ownership.assertElder(record.elderId);
    if (existing) {
      this.ownership.assertAppointment(record.id);
    }
    const { createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = record;
    if (existing) {
      const { id: _id, ...patch } = rest;
      return this.db.careAppointments.update(record.id, { ...patch, place: record.place });
    }
    return this.db.careAppointments.create(rest);
  }

  private instantOf(input: AppointmentInput): CareAppointment['at'] {
    const at = whenToInstant(input.when);
    if (!at) {
      throw new AgendaError('O compromisso não foi salvo: confira o dia e a hora.', ['when_invalid']);
    }
    return at;
  }

  /**
   * Confere o formulário e o plano. `keptKind` é o tipo que o compromisso JÁ tem (ao remarcar): mantê-lo sempre vale; um
   * tipo novo precisa ser um dos que o plano pode escolher.
   */
  private assertValid(input: AppointmentInput, keptKind: AppointmentKind | null): void {
    const problems: AgendaProblem[] = this.problems(input);
    if (input.kind !== keptKind && !canUseAppointmentKind(this.ctx.planId(), input.kind)) {
      problems.push('kind_not_allowed');
    }
    if (problems.length > 0) {
      throw new AgendaError('O compromisso não foi salvo: confira os campos.', problems);
    }
  }
}
