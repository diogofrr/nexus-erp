import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Database } from '../data/database';
import { activityName, activityScheduleLine } from '../rules/activity-labels';
import { configureCoreTest } from '../testing/test-helpers';
import { loginAs } from '../../shared/ui/testing/dom';
import { CaregiverActivitiesService } from './caregiver-activities.service';
import { GroupMembershipService } from './group-membership.service';

/** G10: capacitação presencial "Higiene e banho no leito", 12 inscritos do Livre na semente. */
const G10 = 'act_0010';
/** G9: capacitação on-line. */
const G9 = 'act_0009';
/** G1: terapia em grupo lotada (6 de 6), com Lourdes e Elza na fila. */
const G1 = 'act_0001';
/** G8: terapia em grupo aberta, 12 vagas, sem inscritos. */
const G8 = 'act_0008';

describe('rodada de 27/11/2026, ponto 9: capacitação sem vagas, lotação nem lista de espera (núcleo)', () => {
  let db: Database;
  let activities: CaregiverActivitiesService;
  let membership: GroupMembershipService;

  beforeEach(() => {
    ({ db } = configureCoreTest({ seed: true, today: '2026-11-04', time: '12:00' }));
    loginAs('u7');
    activities = TestBed.inject(CaregiverActivitiesService);
    membership = TestBed.inject(GroupMembershipService);
  });

  const act = (id: string) => db.activities.require(id);
  const enrolledIn = (id: string): number => db.activityEnrollments.count((e) => e.activityId === id && e.status === 'enrolled');

  it('AC-R27-99: a capacitação não tem vagas; a terapia em grupo tem', () => {
    expect(act(G10).capacity).toBeUndefined();
    expect(membership.seatsFree(act(G10))).toBeNull();
    expect(membership.isFull(act(G10))).toBe(false);
    expect(activities.seatsFree(act(G10))).toBeNull();
    expect(activities.hasSeatLimit(act(G10))).toBe(false);
    expect(activities.hasSeatLimit(act(G1))).toBe(true);
    expect(membership.seatsFree(act(G8))).toBe(12);
    expect(membership.isFull(act(G8))).toBe(false);
  });

  it('AC-R27-96: a 13ª inscrição na G10 entra como inscrita, e as seguintes também', () => {
    expect(enrolledIn(G10)).toBe(12);
    // Rita (Cuida) é a 13ª; depois entram João (Livre, avulsa) e Maria (Essencial).
    const thirteenth = activities.enroll('cg_0008', G10, { contractAccepted: true });
    expect(thirteenth).toMatchObject({ ok: true, waitlisted: false, position: null });
    expect(thirteenth.ok && thirteenth.enrollment.status).toBe('enrolled');
    expect(thirteenth.ok && thirteenth.enrollment.waitlistPosition).toBeUndefined();
    ['cg_0003', 'cg_0002', 'cg_0027', 'cg_0024'].forEach((id) => {
      const outcome = activities.enroll(id, G10, { contractAccepted: true });
      expect(outcome).toMatchObject({ ok: true, waitlisted: false, position: null });
    });
    expect(enrolledIn(G10)).toBe(17);
    expect(db.activityEnrollments.count((e) => e.activityId === G10 && e.status === 'waitlist')).toBe(0);
    // O estado nunca vira "lotada".
    expect(act(G10).status).toBe('open');
  });

  it('a situação da pessoa em capacitação nunca é fila nem "pode entrar, lotado", com qualquer número de inscritos', () => {
    for (let n = 50; n < 110; n += 1) {
      db.activityEnrollments.create({ activityId: G9, caregiverId: `cg_${String(n).padStart(4, '0')}`, status: 'enrolled', attendance: [] });
    }
    expect(enrolledIn(G9)).toBe(62);
    const standing = activities.standingOf('cg_0003', act(G9));
    expect(standing).toMatchObject({ kind: 'can_join', full: false, position: null });
    expect(membership.syncStatus(G9)?.status).toBe('open');
    expect(act(G9).status).toBe('open');
  });

  it('`syncStatus` não mexe em capacitação: nem com dado antigo de vagas ela passa a lotada', () => {
    db.activities.update(G9, { capacity: 1 });
    expect(membership.syncStatus(G9)?.status).toBe('open');
    expect(membership.seatsFree(act(G9))).toBeNull();
    expect(activities.standingOf('cg_0003', act(G9))).toMatchObject({ kind: 'can_join', full: false, position: null });
  });

  it('uma inscrição antiga em fila de capacitação (dado de antes da migração) vale como inscrita', () => {
    const old = db.activityEnrollments.create({ activityId: G9, caregiverId: 'cg_0003', status: 'waitlist', waitlistPosition: 1, attendance: [] });
    const standing = activities.standingOf('cg_0003', act(G9));
    expect(standing.kind).toBe('enrolled');
    expect(standing.kind === 'enrolled' && standing.enrollment.id).toBe(old.id);
  });

  it('AC-R27-97: ao sair de uma capacitação ninguém é promovido', () => {
    const mine = db.activityEnrollments.find((e) => e.activityId === G10 && e.caregiverId === 'cg_0030');
    expect(mine?.status).toBe('enrolled');
    const result = activities.leave('cg_0030', mine?.id ?? '');
    expect(result).toEqual({ ok: true, promoted: [] });
    expect(enrolledIn(G10)).toBe(11);
    expect(act(G10).status).toBe('open');
    expect(membership.fillSeats(G10)).toEqual([]);
  });

  it('AC-R27-100: a terapia em grupo continua com vagas, fila com posição e promoção do primeiro da fila', () => {
    expect(act(G1)).toMatchObject({ kind: 'group_therapy', status: 'full', capacity: 6 });
    expect(membership.seatsTaken(G1)).toBe(6);
    expect(membership.seatsFree(act(G1))).toBe(0);
    expect(membership.isFull(act(G1))).toBe(true);
    expect(activities.standingOf('cg_0024', act(G1))).toMatchObject({ kind: 'waitlist', position: 1 });
    expect(activities.standingOf('cg_0027', act(G1))).toMatchObject({ kind: 'waitlist', position: 2 });
    expect(activities.standingOf('cg_0017', act(G1))).toMatchObject({ kind: 'can_join', full: true, position: 3 });
    const waiting = activities.enroll('cg_0017', G1, { contractAccepted: true });
    expect(waiting).toMatchObject({ ok: true, waitlisted: true, position: 3 });
    const ana = db.activityEnrollments.find((e) => e.activityId === G1 && e.caregiverId === 'cg_0001');
    const left = activities.leave('cg_0001', ana?.id ?? '');
    expect(left.ok && left.promoted.map((e) => e.caregiverId)).toEqual(['cg_0024']);
    expect(act(G1).status).toBe('full');
    expect(membership.waitlist(G1).map((e) => [e.caregiverId, e.waitlistPosition])).toEqual([
      ['cg_0027', 1],
      ['cg_0017', 2],
    ]);
  });

  it('a terapia em grupo volta a "aberta" quando sobra vaga e a "lotada" quando enche', () => {
    db.activities.update(G8, { capacity: 1 });
    expect(activities.enroll('cg_0027', G8, { contractAccepted: true })).toMatchObject({ ok: true, waitlisted: false });
    expect(act(G8).status).toBe('full');
    expect(activities.enroll('cg_0024', G8, { contractAccepted: true })).toMatchObject({ ok: true, waitlisted: true, position: 1 });
    const first = db.activityEnrollments.find((e) => e.activityId === G8 && e.caregiverId === 'cg_0027');
    expect(activities.leave('cg_0027', first?.id ?? '')).toMatchObject({ ok: true });
    expect(db.activityEnrollments.find((e) => e.activityId === G8 && e.caregiverId === 'cg_0024')?.status).toBe('enrolled');
    expect(act(G8).status).toBe('full');
  });
});

describe('rodada de 27/11/2026, ponto 8: a terapia em grupo vista pelo núcleo não tem tema', () => {
  it('toda terapia da programação tem o título fixo e o nome composto com quem conduz', () => {
    const { db } = configureCoreTest({ seed: true, today: '2026-11-04', time: '12:00' });
    const activities = TestBed.inject(CaregiverActivitiesService);
    const therapies = activities.programme().filter((a) => a.kind === 'group_therapy');
    expect(therapies).toHaveLength(7);
    therapies.forEach((a) => {
      expect(a.title).toBe('Terapia em grupo');
      expect('theme' in a).toBe(false);
      expect(activityName(a)).toBe(`Terapia em grupo com ${a.leaders[0]?.name}`);
    });
    const names = therapies.map((a) => activityName(a)).sort();
    expect(names).toEqual([
      'Terapia em grupo com Gustavo Medeiros',
      'Terapia em grupo com Isabelle Ramos',
      'Terapia em grupo com Jessica Rosa',
      'Terapia em grupo com João Eduardo',
      'Terapia em grupo com Luzia Luzdalma',
      'Terapia em grupo com Maria José',
      'Terapia em grupo com Marina Gomes',
    ]);
    // A linha de dia e hora de cada turma (hoje é quarta, 04/11/2026).
    const now = '2026-11-04T12:00:00-03:00';
    const lineOf = (id: string): string | null => activityScheduleLine(db.activities.require(id), now);
    expect(lineOf('act_0001')).toBe('sábados às 14:00');
    expect(lineOf('act_0003')).toBe('quartas às 16:00');
    expect(lineOf('act_0008')).toBe('terças às 19:00');
    expect(lineOf('act_0012')).toBe('segundas às 19:00');
    expect(lineOf('act_0013')).toBe('quartas às 18:00');
    expect(lineOf('act_0014')).toBe('sextas às 19:00');
    expect(lineOf('act_0015')).toBe('domingos às 20:00');
  });
});
