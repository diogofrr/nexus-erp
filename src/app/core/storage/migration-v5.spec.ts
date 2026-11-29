import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { APPOINTMENT_KINDS } from '../rules/care-agenda';
import { GROUP_THERAPY_TITLE } from '../rules/activity-labels';
import { PLAN_LOSS_CANCEL_REASON } from '../rules/service-requests';
import { CrossTabBus, FakeStorage } from '../testing/test-helpers';
import {
  MIGRATIONS,
  MIGRATION_V4_TO_V5,
  MIGRATION_V5_TO_V6,
  MIGRATION_V6_TO_V7,
  MIGRATION_V7_TO_V8,
  Migration,
  SCHEMA_VERSION,
  V5_GROUP_THERAPY_TITLE,
  V5_PLAN_LOSS_CANCEL_REASON,
  planMigrations,
  v5AppointmentKind,
} from './migrations';
import { StorageService } from './storage.service';
import { CROSS_TAB_SUBSCRIBE, LOCAL_STORAGE_BACKEND, SESSION_STORAGE_BACKEND } from './storage-tokens';

type Row = Record<string, unknown>;

function context(store: Map<string, unknown>, writes: string[] = []): Parameters<Migration['run']>[0] {
  return {
    names: () => [...store.keys()],
    read: (n) => store.get(n),
    write: (n, v) => {
      writes.push(n);
      store.set(n, v);
    },
    remove: (n) => void store.delete(n),
  };
}

function run(collections: Record<string, unknown>): { store: Map<string, unknown>; writes: string[] } {
  const store = new Map<string, unknown>(Object.entries(collections));
  const writes: string[] = [];
  MIGRATION_V4_TO_V5.run(context(store, writes));
  return { store, writes };
}

const rowsOf = (store: Map<string, unknown>, name: string): Row[] => store.get(name) as Row[];

/** Um conjunto de dados v4 com um caso de cada passo. */
function v4Data(): Record<string, unknown> {
  return {
    activities: [
      { id: 'g1', kind: 'group_therapy', title: 'Sobrecarga e autocuidado', theme: 'caregiver_burden', capacity: 6, status: 'full' },
      { id: 'g2', kind: 'group_therapy', title: 'Organização da rotina', theme: 'routine_organization', capacity: 12, status: 'open' },
      { id: 't1', kind: 'training', title: 'Higiene e banho no leito', theme: 'bed_bath_hygiene', capacity: 10, status: 'full', priceCents: 8000 },
      { id: 't2', kind: 'training', title: 'Prevenção de quedas', theme: 'fall_prevention', capacity: 12, status: 'open', priceCents: 9500 },
      { id: 't3', kind: 'training', title: 'Primeiros socorros', theme: 'first_aid', capacity: 12, status: 'finished', priceCents: 4500 },
    ],
    activityEnrollments: [
      { id: 'e1', activityId: 't1', caregiverId: 'c1', status: 'enrolled', paid: true, priceCents: 8000, includedInPlan: false },
      { id: 'e2', activityId: 't1', caregiverId: 'c2', status: 'waitlist', waitlistPosition: 1, paid: true, priceCents: 8000, includedInPlan: false },
      { id: 'e3', activityId: 't1', caregiverId: 'c3', status: 'waitlist', waitlistPosition: 2, paid: false, priceCents: 0, includedInPlan: true },
      { id: 'e4', activityId: 'g1', caregiverId: 'c4', status: 'waitlist', waitlistPosition: 1, includedInPlan: true },
      { id: 'e5', activityId: 'g1', caregiverId: 'c5', status: 'enrolled', includedInPlan: true },
      { id: 'e6', activityId: 't1', caregiverId: 'c6', status: 'cancelled' },
    ],
    careAppointments: [
      { id: 'a1', title: 'Retorno com geriatra', kind: 'medical', place: 'Clínica', reminder: true },
      { id: 'a2', title: 'Exames de sangue', kind: 'other', reminder: false },
      { id: 'a3', title: 'Sessão de fisioterapia', kind: 'physio', reminder: true },
      { id: 'a4', title: 'Atendimento com psicólogo', kind: 'psychological', reminder: true },
      { id: 'a5', title: 'Sem tipo', reminder: true },
      { id: 'a6', title: 'Tipo estranho', kind: 'xyz', reminder: true },
    ],
    plans: [
      { id: 'livre', name: 'Nexus Livre', benefits: ['app_access', 'basic_organization', 'agenda_reminders', 'content', 'network_initial_access'] },
      { id: 'essencial', name: 'Nexus Essencial', benefits: ['app_access', 'content', 'network_initial_access', 'card_discounts'] },
      { id: 'cuida', name: 'Nexus Cuida', benefits: ['app_access', 'network_initial_access', 'support_groups'] },
    ],
    subscriptions: [
      { id: 's1', caregiverId: 'livre1', planId: 'livre', status: 'active', createdAt: '2026-01-01T10:00:00-03:00' },
      { id: 's2', caregiverId: 'pago1', planId: 'essencial', status: 'active', createdAt: '2026-01-01T10:00:00-03:00' },
      // Assinatura paga cancelada: quem não tem assinatura viva é Livre.
      { id: 's3', caregiverId: 'cancelado1', planId: 'cuida', status: 'cancelled', createdAt: '2026-01-01T10:00:00-03:00' },
      // Duas assinaturas vivas: vale a mais recente.
      { id: 's4', caregiverId: 'subiu1', planId: 'livre', status: 'active', createdAt: '2026-01-01T10:00:00-03:00' },
      { id: 's5', caregiverId: 'subiu1', planId: 'sustenta', status: 'active', createdAt: '2026-06-01T10:00:00-03:00' },
      // Descida agendada que ainda não valeu: o plano vigente continua o pago.
      { id: 's6', caregiverId: 'agendado1', planId: 'essencial', status: 'cancel_scheduled', scheduledPlanId: 'livre', createdAt: '2026-01-01T10:00:00-03:00' },
    ],
    serviceRequests: [
      { id: 'r1', caregiverId: 'livre1', status: 'requested', need: 'x' },
      { id: 'r2', caregiverId: 'livre1', status: 'accepted', need: 'x' },
      { id: 'r3', caregiverId: 'livre1', status: 'completed', need: 'x' },
      { id: 'r4', caregiverId: 'livre1', status: 'evaluated', evaluationId: 'ev1', need: 'x' },
      { id: 'r5', caregiverId: 'pago1', status: 'requested', need: 'x' },
      { id: 'r6', caregiverId: 'cancelado1', status: 'requested', need: 'x' },
      { id: 'r7', caregiverId: 'semassinatura', status: 'requested', need: 'x' },
      { id: 'r8', caregiverId: 'subiu1', status: 'requested', need: 'x' },
      { id: 'r9', caregiverId: 'agendado1', status: 'requested', need: 'x' },
    ],
    providerEvaluations: [{ id: 'ev1', serviceRequestId: 'r4', technicalQuality: 5, punctualityCourtesy: 4 }],
    doseChecks: [{ id: 'd1' }],
    careSessions: [{ id: 'cs1' }],
    availabilitySlots: [{ id: 'sl1' }],
  };
}

describe('migração v4 para v5 (rodada de 27/11/2026)', () => {
  it('a migração v5 é uma só e a cadeia segue até a v8', () => {
    expect(SCHEMA_VERSION).toBe('8');
    expect(MIGRATIONS.map((m) => `${m.from}>${m.to}`)).toEqual(['1>2', '2>3', '3>4', '4>5', '5>6', '6>7', '7>8']);
    expect(planMigrations('4')).toEqual({ kind: 'apply', steps: [MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7, MIGRATION_V7_TO_V8] });
    expect(planMigrations('5')).toEqual({ kind: 'apply', steps: [MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7, MIGRATION_V7_TO_V8] });
    expect(planMigrations('8')).toEqual({ kind: 'none' });
    expect(planMigrations('9')).toEqual({ kind: 'unsupported', reason: 'newer_than_app' });
  });

  it('os textos copiados para a migração são os mesmos das regras', () => {
    expect(V5_GROUP_THERAPY_TITLE).toBe(GROUP_THERAPY_TITLE);
    expect(V5_PLAN_LOSS_CANCEL_REASON).toBe(PLAN_LOSS_CANCEL_REASON);
    APPOINTMENT_KINDS.forEach((kind) => expect(v5AppointmentKind(kind)).toBe(kind));
  });

  it('passo 1: toda terapia em grupo fica com o título "Terapia em grupo" e sem tema; vagas e estado ficam (AC-R27-92)', () => {
    const { store } = run(v4Data());
    const therapies = rowsOf(store, 'activities').filter((a) => a['kind'] === 'group_therapy');
    expect(therapies).toEqual([
      { id: 'g1', kind: 'group_therapy', title: 'Terapia em grupo', capacity: 6, status: 'full' },
      { id: 'g2', kind: 'group_therapy', title: 'Terapia em grupo', capacity: 12, status: 'open' },
    ]);
    therapies.forEach((a) => expect('theme' in a).toBe(false));
  });

  it('passo 2: a capacitação perde as vagas e a lotada vira aberta; título, tema, valor e os outros estados ficam (AC-R27-104)', () => {
    const { store } = run(v4Data());
    const trainings = rowsOf(store, 'activities').filter((a) => a['kind'] === 'training');
    expect(trainings).toEqual([
      { id: 't1', kind: 'training', title: 'Higiene e banho no leito', theme: 'bed_bath_hygiene', status: 'open', priceCents: 8000 },
      { id: 't2', kind: 'training', title: 'Prevenção de quedas', theme: 'fall_prevention', status: 'open', priceCents: 9500 },
      { id: 't3', kind: 'training', title: 'Primeiros socorros', theme: 'first_aid', status: 'finished', priceCents: 4500 },
    ]);
    trainings.forEach((a) => expect('capacity' in a).toBe(false));
  });

  it('passo 3: quem estava na fila de uma capacitação passa a inscrito, sem posição e sem recalcular cobrança; a fila da terapia fica', () => {
    const { store } = run(v4Data());
    const enrollments = rowsOf(store, 'activityEnrollments');
    expect(enrollments).toHaveLength(6);
    expect(enrollments.find((e) => e['id'] === 'e2')).toEqual({
      id: 'e2',
      activityId: 't1',
      caregiverId: 'c2',
      status: 'enrolled',
      paid: true,
      priceCents: 8000,
      includedInPlan: false,
    });
    expect(enrollments.find((e) => e['id'] === 'e3')).toEqual({
      id: 'e3',
      activityId: 't1',
      caregiverId: 'c3',
      status: 'enrolled',
      paid: false,
      priceCents: 0,
      includedInPlan: true,
    });
    // A ordem da coleção (a da fila) é mantida.
    expect(enrollments.map((e) => e['id'])).toEqual(['e1', 'e2', 'e3', 'e4', 'e5', 'e6']);
    // Terapia em grupo continua com fila e posição.
    expect(enrollments.find((e) => e['id'] === 'e4')).toMatchObject({ status: 'waitlist', waitlistPosition: 1 });
    expect(enrollments.find((e) => e['id'] === 'e6')).toMatchObject({ status: 'cancelled' });
    expect(enrollments.some((e) => String(e['activityId']).startsWith('t') && e['status'] === 'waitlist')).toBe(false);
  });

  it('passo 4: os tipos de compromisso antigos viram os novos; título, lugar, lembrete e quantidade não mudam (AC-R27-152)', () => {
    const { store } = run(v4Data());
    expect(rowsOf(store, 'careAppointments')).toEqual([
      { id: 'a1', title: 'Retorno com geriatra', kind: 'appointment', place: 'Clínica', reminder: true },
      { id: 'a2', title: 'Exames de sangue', kind: 'appointment', reminder: false },
      { id: 'a3', title: 'Sessão de fisioterapia', kind: 'physiotherapy', reminder: true },
      { id: 'a4', title: 'Atendimento com psicólogo', kind: 'therapy', reminder: true },
      { id: 'a5', title: 'Sem tipo', kind: 'appointment', reminder: true },
      { id: 'a6', title: 'Tipo estranho', kind: 'appointment', reminder: true },
    ]);
    expect(v5AppointmentKind('medical')).toBe('appointment');
    expect(v5AppointmentKind('other')).toBe('appointment');
    expect(v5AppointmentKind('physio')).toBe('physiotherapy');
    expect(v5AppointmentKind('psychological')).toBe('therapy');
    // Psicologia da rede não é um tipo de compromisso: cai em "Consulta ou compromisso".
    expect(v5AppointmentKind('psychology')).toBe('appointment');
    expect(v5AppointmentKind(undefined)).toBe('appointment');
    expect(v5AppointmentKind(7)).toBe('appointment');
  });

  it('passo 5: o plano Livre perde o acesso à rede; os demais planos mantêm (AC-R27-135)', () => {
    const { store } = run(v4Data());
    const plans = rowsOf(store, 'plans');
    expect(plans.find((p) => p['id'] === 'livre')?.['benefits']).toEqual(['app_access', 'basic_organization', 'agenda_reminders', 'content']);
    expect(plans.find((p) => p['id'] === 'essencial')?.['benefits']).toEqual(['app_access', 'content', 'network_initial_access', 'card_discounts']);
    expect(plans.find((p) => p['id'] === 'cuida')?.['benefits']).toContain('network_initial_access');
    expect(plans.find((p) => p['id'] === 'livre')?.['name']).toBe('Nexus Livre');
  });

  it('passo 6: pedido sem resposta de quem está no Livre é cancelado com motivo; os demais ficam como histórico (AC-R27-135)', () => {
    const { store } = run(v4Data());
    const requests = rowsOf(store, 'serviceRequests');
    expect(requests).toHaveLength(9);
    const statusOf = (id: string): unknown => requests.find((r) => r['id'] === id)?.['status'];
    // Livre com assinatura, com assinatura paga cancelada e sem assinatura nenhuma: cancelados.
    ['r1', 'r6', 'r7'].forEach((id) => {
      expect(statusOf(id)).toBe('cancelled_by_user');
      expect(requests.find((r) => r['id'] === id)?.['reason']).toBe(PLAN_LOSS_CANCEL_REASON);
    });
    // Pedido aceito, concluído e avaliado do Livre: histórico para a equipe e para as médias.
    expect(statusOf('r2')).toBe('accepted');
    expect(statusOf('r3')).toBe('completed');
    expect(statusOf('r4')).toBe('evaluated');
    // Pagante, quem subiu de plano (vale a assinatura mais recente) e descida agendada que ainda não valeu: nada muda.
    ['r5', 'r8', 'r9'].forEach((id) => {
      expect(statusOf(id)).toBe('requested');
      expect(requests.find((r) => r['id'] === id)?.['reason']).toBeUndefined();
    });
    expect(rowsOf(store, 'providerEvaluations')).toEqual([{ id: 'ev1', serviceRequestId: 'r4', technicalQuality: 5, punctualityCourtesy: 4 }]);
  });

  it('não apaga nada e não mexe em doses, conversas nem horários', () => {
    const data = v4Data();
    const { store, writes } = run(data);
    (['activities', 'activityEnrollments', 'careAppointments', 'plans', 'serviceRequests', 'subscriptions', 'providerEvaluations'] as const).forEach((name) =>
      expect(rowsOf(store, name)).toHaveLength((data[name] as Row[]).length),
    );
    expect(store.get('doseChecks')).toBe(data['doseChecks']);
    expect(store.get('careSessions')).toBe(data['careSessions']);
    expect(store.get('availabilitySlots')).toBe(data['availabilitySlots']);
    expect(store.get('subscriptions')).toBe(data['subscriptions']);
    expect(store.get('providerEvaluations')).toBe(data['providerEvaluations']);
    expect([...writes].sort()).toEqual(['activities', 'activityEnrollments', 'careAppointments', 'plans', 'serviceRequests']);
  });

  it('pode rodar duas vezes: a segunda não muda o resultado nem reescreve coleção', () => {
    const { store } = run(v4Data());
    const first = JSON.stringify([...store.entries()]);
    const writes: string[] = [];
    MIGRATION_V4_TO_V5.run(context(store, writes));
    expect(writes).toEqual([]);
    expect(JSON.stringify([...store.entries()])).toBe(first);
  });

  it('tolera coleção ausente, vazia ou que não é lista', () => {
    const empty = new Map<string, unknown>();
    const writes: string[] = [];
    MIGRATION_V4_TO_V5.run(context(empty, writes));
    expect(empty.size).toBe(0);
    MIGRATION_V4_TO_V5.run(context(new Map<string, unknown>([['activities', []], ['plans', 'x'], ['serviceRequests', null]]), writes));
    // Sem `subscriptions`, quem tem pedido sem resposta é Livre; sem `activities`, as inscrições não são tocadas.
    const partial = new Map<string, unknown>([
      ['activityEnrollments', [{ id: 'e1', activityId: 't1', status: 'waitlist', waitlistPosition: 1 }]],
      ['serviceRequests', [{ id: 'r1', caregiverId: 'c1', status: 'requested' }]],
    ]);
    MIGRATION_V4_TO_V5.run(context(partial, writes));
    expect(writes).toEqual(['serviceRequests']);
    expect(rowsOf(partial, 'activityEnrollments')).toEqual([{ id: 'e1', activityId: 't1', status: 'waitlist', waitlistPosition: 1 }]);
    expect(rowsOf(partial, 'serviceRequests')[0]).toMatchObject({ status: 'cancelled_by_user', reason: PLAN_LOSS_CANCEL_REASON });
  });

  it('dados que já estão no formato novo não são reescritos', () => {
    const { writes } = run({
      activities: [
        { id: 'g1', kind: 'group_therapy', title: 'Terapia em grupo', capacity: 6, status: 'full' },
        { id: 't1', kind: 'training', title: 'Prevenção de quedas', theme: 'fall_prevention', status: 'open' },
      ],
      activityEnrollments: [{ id: 'e1', activityId: 't1', status: 'enrolled' }],
      careAppointments: [{ id: 'a1', kind: 'pharmacy' }, { id: 'a2', kind: 'therapy' }],
      plans: [{ id: 'livre', benefits: ['app_access'] }],
      subscriptions: [{ id: 's1', caregiverId: 'c1', planId: 'cuida', status: 'active', createdAt: '2026-01-01T10:00:00-03:00' }],
      serviceRequests: [{ id: 'r1', caregiverId: 'c1', status: 'requested' }],
    });
    expect(writes).toEqual([]);
  });

  it('dados guardados na v4 sobem para a v5 na inicialização', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCAL_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: SESSION_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: CROSS_TAB_SUBSCRIBE, useValue: new CrossTabBus().subscribe },
      ],
    });
    const service = TestBed.inject(StorageService);
    service.writeLocal('schema-version', '4');
    const data = v4Data();
    Object.entries(data).forEach(([name, value]) => service.writeLocal(name, value));
    expect(service.ensureSchema()).toBe(true);
    expect(service.storedSchemaVersion()).toBe('8');
    expect(service.readLocal<Row[]>('activities', []).map((a) => [a['id'], a['title'], a['status'], a['capacity']])).toEqual([
      ['g1', 'Terapia em grupo', 'full', 6],
      ['g2', 'Terapia em grupo', 'open', 12],
      ['t1', 'Higiene e banho no leito', 'open', undefined],
      ['t2', 'Prevenção de quedas', 'open', undefined],
      ['t3', 'Primeiros socorros', 'finished', undefined],
    ]);
    expect(service.readLocal<Row[]>('careAppointments', []).map((a) => a['kind'])).toEqual([
      'appointment',
      'appointment',
      'physiotherapy',
      'therapy',
      'appointment',
      'appointment',
    ]);
    expect(service.readLocal<Row[]>('serviceRequests', []).filter((r) => r['status'] === 'cancelled_by_user').map((r) => r['id'])).toEqual(['r1', 'r6', 'r7']);
  });

  it('dados da v3 passam pelas duas migrações (v4 e v5) de uma vez', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCAL_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: SESSION_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: CROSS_TAB_SUBSCRIBE, useValue: new CrossTabBus().subscribe },
      ],
    });
    const service = TestBed.inject(StorageService);
    service.writeLocal('schema-version', '3');
    service.writeLocal('activities', [
      { id: 't1', kind: 'training', title: 'Prevenção de quedas', theme: 'fall_prevention', capacity: 12, status: 'full', meetings: [{ id: 'm1' }, { id: 'm2' }] },
      { id: 'g1', kind: 'group_therapy', title: 'Autocuidado', theme: 'self_care', capacity: 8, status: 'open', meetings: [] },
    ]);
    expect(service.ensureSchema()).toBe(true);
    expect(service.storedSchemaVersion()).toBe('8');
    expect(service.readLocal<Row[]>('activities', [])).toEqual([
      { id: 't1', kind: 'training', title: 'Prevenção de quedas', theme: 'fall_prevention', status: 'open', meetings: [{ id: 'm1' }, { id: 'm2' }], priceCents: 8000 },
      // A v8 deixa toda terapia em grupo como psicoterapia.
      { id: 'g1', kind: 'group_therapy', title: 'Terapia em grupo', capacity: 8, status: 'open', meetings: [], character: 'psychotherapy' },
    ]);
  });
});
