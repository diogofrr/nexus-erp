import { Injectable, inject } from '@angular/core';
import { AuditLogService } from '../audit/audit-log.service';
import { Clock } from '../clock/clock.service';
import { compareDateTimes } from '../clock/date-utils';
import { Database } from '../data/database';
import { planIdOfCaregiver } from '../data/plan-lookup';
import { Activity, ActivityEnrollment, ID, YearMonth } from '../models';
import { hasSeatLimit, seatLimitOf } from '../rules/activity-labels';
import { canAccessActivity } from '../rules/plans';
import { EnrollmentOffer, QuotaUsage, enrollmentOffer, groupTherapyQuota, monthOf, trainingQuota } from '../rules/plan-quotas';

export interface MembershipChange {
  /** Inscrição que foi cancelada. */
  cancelled: ActivityEnrollment;
  /** Quem saiu da lista de espera e entrou na turma por causa da vaga aberta. */
  promoted: ActivityEnrollment[];
}

/**
 * Vagas, lista de espera e perda de acesso por mudança de plano (M07, RN-GRP-13, RN-GRP-17). Fica no núcleo
 * porque a regra é disparada por mais de um módulo: a tela de grupos cancela e promove, e a mudança de plano
 * (M04) tira o cuidador das turmas futuras.
 *
 * - Só a TERAPIA EM GRUPO tem vagas e lista de espera. A capacitação não tem limite (rodada de 27/11/2026, ponto 9): nunca
 *   fica lotada, nunca abre fila e a saída de alguém não promove ninguém.
 * - A turma de terapia lotada abre lista de espera; vaga liberada promove o primeiro da fila (promoção automática).
 * - `Activity.status` da terapia vai de `open` a `full` e volta conforme as vagas.
 * - Cuidador que cai de plano e perde o acesso (terapia em grupo, docs/20) sai das turmas que ainda não começaram; as turmas
 *   em andamento no ciclo já pago permanecem (AC-M07-09, RN-GRP-17). A capacitação já inscrita fica (incluída ou avulsa).
 * - As cotas mensais (terapia em grupo e capacitação incluída) e a oferta de cada inscrição (`offerFor`) também ficam
 *   aqui, para a equipe e o cuidador decidirem pelo mesmo cálculo.
 *
 * O módulo de assinaturas (M04) chama `reconcilePlanLoss(caregiverId)` quando uma descida de plano ou um
 * cancelamento passa a valer (`SubscriptionService.applyDueChanges`), e o de empresas (M09) quando o contrato
 * devolve o cuidador ao Livre. As telas de grupos também conferem sozinhas ao abrir (`reconcileAll`), então o
 * estado se corrige de qualquer jeito.
 */
@Injectable({ providedIn: 'root' })
export class GroupMembershipService {
  private readonly db = inject(Database);
  private readonly audit = inject(AuditLogService);
  private readonly clock = inject(Clock);

  /** Vagas ocupadas: inscritos que continuam na turma (não conta lista de espera nem cancelados). */
  seatsTaken(activityId: ID): number {
    return this.db.activityEnrollments.count(
      (e) => e.activityId === activityId && this.holdsSeat(e),
    );
  }

  /** Vagas livres da turma de terapia; `null` quando a atividade não tem limite de vagas (capacitação). */
  seatsFree(activity: Pick<Activity, 'id' | 'kind' | 'capacity'>): number | null {
    const limit = seatLimitOf(activity);
    return limit === null ? null : Math.max(0, limit - this.seatsTaken(activity.id));
  }

  /** A turma está lotada? Capacitação nunca está (não tem vagas). */
  isFull(activity: Pick<Activity, 'id' | 'kind' | 'capacity'>): boolean {
    return this.seatsFree(activity) === 0;
  }

  /** Lista de espera na ordem de chegada. */
  waitlist(activityId: ID): ActivityEnrollment[] {
    return this.db.activityEnrollments
      .query((e) => e.activityId === activityId && e.status === 'waitlist')
      .sort(
        (a, b) =>
          (a.waitlistPosition ?? Number.MAX_SAFE_INTEGER) -
            (b.waitlistPosition ?? Number.MAX_SAFE_INTEGER) || a.createdAt.localeCompare(b.createdAt),
      );
  }

  /** Posição que a próxima pessoa teria na lista de espera. */
  nextWaitlistPosition(activityId: ID): number {
    return this.waitlist(activityId).length + 1;
  }

  // ===== Cotas do plano (docs/20) =====

  /** O mês de referência da inscrição: o do próximo encontro que ainda não aconteceu (senão, o de hoje). */
  referenceMonth(activity: Pick<Activity, 'meetings'>): YearMonth {
    const now = this.clock.now();
    const next = [...activity.meetings]
      .filter((m) => !m.done && compareDateTimes(m.startAt, now) >= 0)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
    return monthOf(next?.startAt ?? this.clock.today());
  }

  private enrollmentsOf(caregiverId: ID): ActivityEnrollment[] {
    return this.db.activityEnrollments.query((e) => e.caregiverId === caregiverId);
  }

  /** Cota de encontros de terapia em grupo do cuidador no mês (padrão: o mês de hoje). */
  groupTherapyQuotaOf(caregiverId: ID, month: YearMonth = monthOf(this.clock.today())): QuotaUsage {
    return groupTherapyQuota(planIdOfCaregiver(this.db, caregiverId), month, this.enrollmentsOf(caregiverId), this.db.activities.all());
  }

  /** Cota de encontros de capacitação incluídos do cuidador no mês (padrão: o mês de hoje). */
  trainingQuotaOf(caregiverId: ID, month: YearMonth = monthOf(this.clock.today())): QuotaUsage {
    return trainingQuota(planIdOfCaregiver(this.db, caregiverId), month, this.enrollmentsOf(caregiverId), this.db.activities.all());
  }

  /**
   * O que a inscrição custa e se consome cota, pela regra do docs/20 (a MESMA para a equipe e para o cuidador):
   * terapia em grupo só Cuida e Sustenta (incluída na cota, senão avulsa); capacitação incluída quando cabe na cota,
   * senão avulsa pelo valor desta capacitação, em qualquer plano.
   */
  offerFor(activity: Activity, caregiverId: ID): EnrollmentOffer {
    return enrollmentOffer(
      planIdOfCaregiver(this.db, caregiverId),
      activity,
      this.referenceMonth(activity),
      this.enrollmentsOf(caregiverId),
      this.db.activities.all(),
    );
  }

  /**
   * Confere `open` e `full` com as vagas (volta a `open` se uma vaga abre). Outros estados não mudam. A capacitação não
   * tem vagas: o estado dela nunca é mexido aqui (e `full` nunca é atribuído a ela).
   */
  syncStatus(activityId: ID): Activity | undefined {
    const activity = this.db.activities.get(activityId);
    if (!activity || !hasSeatLimit(activity) || (activity.status !== 'open' && activity.status !== 'full')) {
      return activity;
    }
    const full = this.isFull(activity);
    const next = full ? 'full' : 'open';
    return next === activity.status ? activity : this.db.activities.update(activityId, { status: next });
  }

  /** Cancela a inscrição e promove quem estava na fila, se uma vaga abriu. */
  cancelEnrollment(enrollmentId: ID, detail = 'inscrição cancelada'): MembershipChange {
    const enrollment = this.db.activityEnrollments.require(enrollmentId);
    const heldSeat = this.holdsSeat(enrollment);
    const cancelled = this.db.activityEnrollments.update(enrollmentId, {
      status: 'cancelled',
      waitlistPosition: undefined,
    });
    this.audit.write(
      'update',
      'activity_enrollment',
      enrollmentId,
      enrollment.caregiverId,
      detail,
    );
    const promoted = heldSeat ? this.fillSeats(enrollment.activityId) : [];
    this.renumberWaitlist(enrollment.activityId);
    this.syncStatus(enrollment.activityId);
    return { cancelled, promoted };
  }

  /** Promove, na ordem, quem está na fila enquanto houver vaga e a turma aceitar inscrições. Capacitação não tem fila. */
  fillSeats(activityId: ID): ActivityEnrollment[] {
    const activity = this.db.activities.get(activityId);
    if (!activity || !hasSeatLimit(activity) || !this.acceptsEnrollment(activity)) {
      return [];
    }
    const promoted: ActivityEnrollment[] = [];
    for (const next of this.waitlist(activityId)) {
      if (this.isFull(activity)) {
        break;
      }
      promoted.push(
        this.db.activityEnrollments.update(next.id, { status: 'enrolled', waitlistPosition: undefined }),
      );
      this.audit.write('update', 'activity_enrollment', next.id, next.caregiverId, 'promovido da lista de espera');
    }
    this.renumberWaitlist(activityId);
    return promoted;
  }

  /**
   * Tira o cuidador das turmas futuras a que o plano atual não dá acesso (RN-GRP-17). Sem `caregiverId`,
   * confere todos. Turma em andamento permanece até o fim do ciclo. Devolve o que foi cancelado.
   */
  reconcilePlanLoss(caregiverId?: ID): MembershipChange[] {
    const changes: MembershipChange[] = [];
    const candidates = this.db.activityEnrollments.query(
      (e) =>
        e.caregiverId !== undefined &&
        (caregiverId === undefined || e.caregiverId === caregiverId) &&
        (e.status === 'enrolled' || e.status === 'waitlist'),
    );
    candidates.forEach((enrollment) => {
      const activity = this.db.activities.get(enrollment.activityId);
      if (!activity || !this.isFuture(activity)) {
        return;
      }
      const plan = planIdOfCaregiver(this.db, enrollment.caregiverId as ID);
      if (canAccessActivity(plan, activity.kind).allowed) {
        return;
      }
      changes.push(
        this.cancelEnrollment(enrollment.id, 'saída da turma por mudança de plano (sem acesso)'),
      );
    });
    return changes;
  }

  reconcileAll(): MembershipChange[] {
    return this.reconcilePlanLoss();
  }

  /**
   * A turma ainda não começou: rascunho, aberta ou lotada E sem encontro anterior a agora. O estado sozinho não
   * basta, porque uma turma "aberta" ou "lotada" pode já ter passado do primeiro encontro (o estado só muda
   * quando alguém o atualiza); as turmas em andamento no ciclo já pago permanecem (AC-M07-09).
   */
  isFuture(activity: Pick<Activity, 'status' | 'meetings'>): boolean {
    if (activity.status !== 'draft' && activity.status !== 'open' && activity.status !== 'full') {
      return false;
    }
    const first = [...activity.meetings].sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
    return !first || compareDateTimes(first.startAt, this.clock.now()) > 0;
  }

  acceptsEnrollment(activity: Pick<Activity, 'status'>): boolean {
    return activity.status === 'open' || activity.status === 'full';
  }

  private holdsSeat(enrollment: Pick<ActivityEnrollment, 'status'>): boolean {
    return (
      enrollment.status === 'enrolled' ||
      enrollment.status === 'attended' ||
      enrollment.status === 'absent'
    );
  }

  private renumberWaitlist(activityId: ID): void {
    this.waitlist(activityId).forEach((enrollment, index) => {
      if (enrollment.waitlistPosition !== index + 1) {
        this.db.activityEnrollments.update(enrollment.id, { waitlistPosition: index + 1 });
      }
    });
  }
}
