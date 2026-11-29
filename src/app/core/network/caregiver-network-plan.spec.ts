import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CaregiverSessionService } from '../auth/caregiver-session.service';
import { Clock } from '../clock/clock.service';
import { addDays } from '../clock/date-utils';
import { SubscriptionService } from '../commerce/subscription.service';
import { Database } from '../data/database';
import { planIdOfCaregiver } from '../data/plan-lookup';
import { NETWORK_PLAN_BLOCKED, PLAN_LOSS_CANCEL_REASON } from '../rules/service-requests';
import { configureCoreTest } from '../testing/test-helpers';
import { loginAs } from '../../shared/ui/testing/dom';
import { CaregiverNetworkService } from './caregiver-network.service';
import { NetworkAccessService } from './network-access.service';

const TODAY = '2026-11-04';
/** Personas por plano (docs/22-rodada-pm.md). */
const JOAO = 'cg_0003';
const MARLENE = 'cg_0004';
const RAIMUNDA = 'cg_0018';
const MARIA = 'cg_0002';
const MARCOS = 'cg_0026';
const ANA = 'cg_0001';
const RITA = 'cg_0008';
const ELZA = 'cg_0027';

describe('rodada de 27/11/2026: plano Livre sem Rede e selo de bem avaliado, no núcleo', () => {
  let db: Database;
  let clock: Clock;
  let network: CaregiverNetworkService;
  let access: NetworkAccessService;

  beforeEach(() => {
    const env = configureCoreTest({ seed: true, today: TODAY, time: '12:00' });
    db = env.db;
    clock = env.clock;
    network = TestBed.inject(CaregiverNetworkService);
    access = TestBed.inject(NetworkAccessService);
  });

  const signIn = (caregiverId: string): void => {
    expect(TestBed.inject(CaregiverSessionService).signIn(caregiverId).status).toBe('ok');
  };

  describe('ponto 11: o plano Livre não tem Rede (AC-R27-124)', () => {
    it('a Rede existe do Essencial em diante', () => {
      [JOAO, MARLENE].forEach((id) => {
        expect(planIdOfCaregiver(db, id)).toBe('livre');
        expect(network.hasNetwork(id)).toBe(false);
        expect(access.hasNetwork(id)).toBe(false);
      });
      [MARIA, MARCOS, ANA, RITA, ELZA].forEach((id) => {
        expect(network.hasNetwork(id)).toBe(true);
        expect(access.hasNetwork(id)).toBe(true);
      });
    });

    it('com a sessão de um cuidador do Livre a busca vem vazia e a ficha não existe', () => {
      signIn(JOAO);
      expect(network.searchable()).toEqual([]);
      expect(network.search({ category: 'physiotherapy' })).toEqual([]);
      expect(network.search({ name: 'renata' })).toEqual([]);
      expect(network.countIn('physiotherapy')).toBe(0);
      expect(network.viewOf('prv_01')).toBeUndefined();
      expect(network.viewOf('prv_11')).toBeUndefined();
    });

    it('com a sessão de um cuidador do Essencial, do Cuida ou do Sustenta a busca e a ficha continuam', () => {
      [MARIA, ANA, ELZA].forEach((id) => {
        signIn(id);
        expect(network.searchable()).toHaveLength(13);
        expect(network.search({ category: 'physiotherapy' })).toHaveLength(5);
        expect(network.countIn('physiotherapy')).toBe(5);
        expect(network.viewOf('prv_01')?.name).toBe('Dra. Renata Sampaio');
      });
    });

    it('os pedidos do Livre não são listados, mesmo quando há dado antigo guardado', () => {
      // Dado antigo: um pedido enviado e um serviço concluído sem avaliação em nome da Marlene (Livre).
      db.serviceRequests.create({ caregiverId: MARLENE, providerId: 'prv_01', specialty: 'physiotherapy', need: 'Fisioterapia', modality: 'home', status: 'requested', requestedAt: clock.now() });
      db.serviceRequests.create({ caregiverId: MARLENE, providerId: 'prv_05', specialty: 'professional_caregiver', need: 'Cuidador', modality: 'home', status: 'completed', requestedAt: clock.now(), completedAt: clock.now() });
      expect(db.serviceRequests.count((r) => r.caregiverId === MARLENE)).toBe(2);
      expect(network.requestsOf(MARLENE)).toEqual([]);
      expect(network.ordersOf(MARLENE)).toEqual([]);
      expect(network.awaitingCount(MARLENE)).toBe(0);
      // AC-R27-125: sem serviço a avaliar para o Livre, o cartão de Hoje não tem de onde nascer.
      expect(network.toEvaluateCount(MARLENE)).toBe(0);
      expect(network.openRequestWith(MARLENE, 'prv_01')).toBeUndefined();
    });

    it('pedir, cancelar, avaliar e corrigir falham para o Livre, e nada é gravado', () => {
      const before = db.serviceRequests.size();
      const evaluationsBefore = db.providerEvaluations.size();
      expect(network.createRequest(JOAO, { providerId: 'prv_01', need: 'Fisioterapia', modality: 'home' })).toEqual({ ok: false, error: NETWORK_PLAN_BLOCKED });
      const open = db.serviceRequests.create({ caregiverId: JOAO, providerId: 'prv_01', specialty: 'physiotherapy', need: 'x', modality: 'home', status: 'requested', requestedAt: clock.now() });
      const done = db.serviceRequests.create({ caregiverId: JOAO, providerId: 'prv_05', specialty: 'professional_caregiver', need: 'x', modality: 'home', status: 'completed', requestedAt: clock.now(), completedAt: clock.now() });
      expect(network.cancelRequest(JOAO, open.id)).toEqual({ ok: false, error: NETWORK_PLAN_BLOCKED });
      expect(db.serviceRequests.require(open.id).status).toBe('requested');
      expect(network.evaluate(JOAO, done.id, { technical: 5, punctuality: 5 })).toEqual({ ok: false, error: NETWORK_PLAN_BLOCKED });
      expect(db.serviceRequests.require(done.id).status).toBe('completed');
      expect(db.providerEvaluations.size()).toBe(evaluationsBefore);
      expect(db.serviceRequests.size()).toBe(before + 2);
      // Corrigir: uma avaliação antiga dele, ainda dentro do prazo, também não pode ser mexida.
      const evaluation = db.providerEvaluations.create({ serviceRequestId: done.id, providerId: 'prv_05', caregiverId: JOAO, technicalQuality: 4, punctualityCourtesy: 4, score: 4, editableUntil: addDays(TODAY, 7) });
      db.serviceRequests.update(done.id, { status: 'evaluated', evaluationId: evaluation.id });
      expect(network.correctEvaluation(JOAO, done.id, { technical: 1, punctuality: 1 })).toEqual({ ok: false, error: NETWORK_PLAN_BLOCKED });
      expect(db.providerEvaluations.require(evaluation.id).technicalQuality).toBe(4);
    });

    it('a frase do domínio fala só do plano e a recusa vale também com a sessão do próprio cuidador', () => {
      signIn(JOAO);
      expect(network.createRequest(JOAO, { providerId: 'prv_01', need: 'Fisioterapia', modality: 'home' })).toEqual({ ok: false, error: NETWORK_PLAN_BLOCKED });
      expect(NETWORK_PLAN_BLOCKED).not.toMatch(/[\u2013\u2014!]/);
    });

    it('AC-R27-134: ao subir de plano a Rede aparece na hora e o histórico de pedidos volta', () => {
      loginAs('u7');
      const old = db.serviceRequests.create({ caregiverId: JOAO, providerId: 'prv_01', specialty: 'physiotherapy', need: 'Fisioterapia', modality: 'home', status: 'accepted', requestedAt: clock.now() });
      expect(network.requestsOf(JOAO)).toEqual([]);
      const subscriptions = TestBed.inject(SubscriptionService);
      const sub = subscriptions.current(JOAO);
      expect(sub).toBeDefined();
      subscriptions.changePlan(sub?.id ?? '', 'essencial');
      expect(planIdOfCaregiver(db, JOAO)).toBe('essencial');
      expect(network.hasNetwork(JOAO)).toBe(true);
      expect(network.requestsOf(JOAO).map((r) => r.id)).toEqual([old.id]);
      expect(network.createRequest(JOAO, { providerId: 'prv_05', need: 'Cuidador', modality: 'home' }).ok).toBe(true);
      signIn(JOAO);
      expect(network.searchable()).toHaveLength(13);
      expect(network.viewOf('prv_01')).toBeDefined();
    });
  });

  describe('ponto 11: queda para o Livre com pedido em andamento (AC-R27-132)', () => {
    /** Marcos (Essencial) tem o cancelamento agendado para D+9. */
    const seedMarcos = (): { requested: string; accepted: string; completed: string } => {
      const requested = network.createRequest(MARCOS, { providerId: 'prv_01', need: 'Fisioterapia', modality: 'at_provider' });
      const accepted = network.createRequest(MARCOS, { providerId: 'prv_05', need: 'Cuidador', modality: 'at_provider' });
      const completed = network.createRequest(MARCOS, { providerId: 'prv_07', need: 'Enfermagem', modality: 'at_provider' });
      expect(requested.ok && accepted.ok && completed.ok).toBe(true);
      const ids = {
        requested: requested.ok ? requested.value.id : '',
        accepted: accepted.ok ? accepted.value.id : '',
        completed: completed.ok ? completed.value.id : '',
      };
      db.serviceRequests.update(ids.accepted, { status: 'accepted', respondedAt: clock.now() });
      db.serviceRequests.update(ids.completed, { status: 'completed', respondedAt: clock.now(), completedAt: clock.now() });
      return ids;
    };

    it('enquanto o plano pago vale, nada muda: os pedidos ficam e a avaliação é pedida', () => {
      const ids = seedMarcos();
      expect(planIdOfCaregiver(db, MARCOS)).toBe('essencial');
      expect(access.reconcilePlanLoss(MARCOS)).toEqual([]);
      clock.setSimulated(addDays(TODAY, 8), '12:00');
      expect(TestBed.inject(SubscriptionService).applyDueChanges()).toBe(0);
      expect(db.serviceRequests.require(ids.requested).status).toBe('requested');
      expect(network.toEvaluateCount(MARCOS)).toBe(1);
      expect(network.awaitingCount(MARCOS)).toBe(1);
    });

    it('quando a queda passa a valer: o pedido sem resposta é cancelado com motivo; o aceito fica; a avaliação deixa de ser pedida', () => {
      const ids = seedMarcos();
      const total = db.serviceRequests.size();
      const evaluations = db.providerEvaluations.size();
      clock.setSimulated(addDays(TODAY, 10), '12:00');
      expect(TestBed.inject(SubscriptionService).applyDueChanges()).toBeGreaterThanOrEqual(1);
      expect(planIdOfCaregiver(db, MARCOS)).toBe('livre');
      expect(db.serviceRequests.require(ids.requested)).toMatchObject({ status: 'cancelled_by_user', reason: PLAN_LOSS_CANCEL_REASON });
      expect(db.serviceRequests.require(ids.requested).respondedAt).toBeDefined();
      // O pedido aceito fica como está, para a equipe acompanhar; o concluído continua como histórico.
      expect(db.serviceRequests.require(ids.accepted).status).toBe('accepted');
      expect(db.serviceRequests.require(ids.accepted).reason).toBeUndefined();
      expect(db.serviceRequests.require(ids.completed).status).toBe('completed');
      // Nada é apagado.
      expect(db.serviceRequests.size()).toBe(total);
      expect(db.providerEvaluations.size()).toBe(evaluations);
      // O aplicativo deixa de mostrar a Rede e de pedir avaliação.
      expect(network.hasNetwork(MARCOS)).toBe(false);
      expect(network.requestsOf(MARCOS)).toEqual([]);
      expect(network.toEvaluateCount(MARCOS)).toBe(0);
      expect(network.awaitingCount(MARCOS)).toBe(0);
      signIn(MARCOS);
      expect(network.searchable()).toEqual([]);
      expect(network.viewOf('prv_01')).toBeUndefined();
    });

    it('a conferência é idempotente e não toca em pedido de quem tem a Rede', () => {
      seedMarcos();
      const paidRequested = db.serviceRequests.query((r) => r.status === 'requested' && r.caregiverId !== MARCOS).map((r) => r.id);
      expect(paidRequested.length).toBeGreaterThan(0);
      clock.setSimulated(addDays(TODAY, 10), '12:00');
      TestBed.inject(SubscriptionService).applyDueChanges();
      expect(access.reconcilePlanLoss()).toEqual([]);
      expect(access.reconcilePlanLoss(MARCOS)).toEqual([]);
      paidRequested.forEach((id) => expect(db.serviceRequests.require(id).status).toBe('requested'));
    });

    it('conferindo todos de uma vez, só os pedidos sem resposta de quem está no Livre são cancelados', () => {
      const livre = db.serviceRequests.create({ caregiverId: RAIMUNDA, providerId: 'prv_01', specialty: 'physiotherapy', need: 'x', modality: 'home', status: 'requested', requestedAt: clock.now() });
      const livreAccepted = db.serviceRequests.create({ caregiverId: RAIMUNDA, providerId: 'prv_05', specialty: 'professional_caregiver', need: 'x', modality: 'home', status: 'accepted', requestedAt: clock.now() });
      const cancelled = access.reconcilePlanLoss();
      expect(cancelled.map((r) => r.id)).toEqual([livre.id]);
      expect(db.serviceRequests.require(livre.id)).toMatchObject({ status: 'cancelled_by_user', reason: PLAN_LOSS_CANCEL_REASON });
      expect(db.serviceRequests.require(livreAccepted.id).status).toBe('accepted');
    });
  });

  describe('ponto 6: selo de bem avaliado na ficha pública (AC-R27-56 a 65, com o corte do líder)', () => {
    const SEALED = ['prv_01', 'prv_05', 'prv_07', 'prv_11'];

    it('com a semente, o selo aparece exatamente em P01, P05, P07 e P11', () => {
      const list = network.searchable();
      expect(list).toHaveLength(13);
      expect(list.filter((p) => p.wellRated).map((p) => p.id).sort()).toEqual(SEALED);
      // Fora: excelência antiga sem os números do corte (P02, P08 e P15), sem nota (P20) e em monitoramento.
      // A psicóloga (P13) não está na lista: Psicologia não entra na Rede do cuidador (decisão do dono, 29/11/2026).
      const unsealed = ['prv_02', 'prv_08', 'prv_15', 'prv_20', 'prv_03', 'prv_04', 'prv_06', 'prv_09', 'prv_12'];
      unsealed.forEach((id) => {
        expect(network.viewOf(id)?.wellRated).toBe(false);
        expect(network.viewOf(id)?.wellRatedLabel).toBeNull();
      });
      // Os dois grupos juntos são a lista inteira: ninguém ficou sem conferência.
      expect([...SEALED, ...unsealed].sort()).toEqual(list.map((p) => p.id).sort());
    });

    it('os fatos que sustentam o selo vêm juntos: a nota e o número de avaliações', () => {
      expect(network.viewOf('prv_01')).toMatchObject({ wellRated: true, average: 4.83, evaluationCount: 12 });
      expect(network.viewOf('prv_05')).toMatchObject({ wellRated: true, average: 4.7, evaluationCount: 10 });
      expect(network.viewOf('prv_07')).toMatchObject({ wellRated: true, average: 4.89, evaluationCount: 14 });
      expect(network.viewOf('prv_11')).toMatchObject({ wellRated: true, average: 4.7, evaluationCount: 10 });
      // Limites que ficam de fora: 4,61 em 9; 4,50 em 6; 4,60 em 5.
      expect(network.viewOf('prv_02')).toMatchObject({ wellRated: false, average: 4.61, evaluationCount: 9 });
      expect(network.viewOf('prv_08')).toMatchObject({ wellRated: false, average: 4.5, evaluationCount: 6 });
      expect(network.viewOf('prv_15')).toMatchObject({ wellRated: false, average: 4.6, evaluationCount: 5 });
    });

    it('pessoa física leva "Profissional bem avaliado"; empresa leva "Parceiro bem avaliado"', () => {
      SEALED.forEach((id) => expect(network.viewOf(id)?.wellRatedLabel).toBe('Profissional bem avaliado'));
      // Uma empresa que passa a cumprir o corte: a Clínica Movimento Vital (4,61 em 9) recebe três notas máximas (4,71 em 12).
      expect(db.providers.require('prv_02').personType).toBe('company');
      [1, 2, 3].forEach((n) =>
        db.providerEvaluations.create({ serviceRequestId: `srq_x${n}`, providerId: 'prv_02', caregiverId: ANA, technicalQuality: 5, punctualityCourtesy: 5, score: 5, editableUntil: TODAY }),
      );
      expect(network.viewOf('prv_02')).toMatchObject({ wellRated: true, wellRatedLabel: 'Parceiro bem avaliado', evaluationCount: 12, average: 4.71 });
    });

    it('AC-R27-65: sem nota (menos de 5 avaliações) continua sem selo', () => {
      // P20 tem 2 avaliações na semente.
      expect(network.viewOf('prv_20')).toMatchObject({ average: null, evaluationCount: 2, wellRated: false, wellRatedLabel: null });
      // Nem com nota máxima: P05 (com selo, 4,70 em 10) passa a ter só 4 avaliações, todas com 5, e fica sem nota e sem selo.
      expect(network.viewOf('prv_05')?.wellRated).toBe(true);
      db.providerEvaluations.removeWhere((e) => e.providerId === 'prv_05');
      [1, 2, 3, 4].forEach((n) =>
        db.providerEvaluations.create({ serviceRequestId: `srq_w${n}`, providerId: 'prv_05', caregiverId: ANA, technicalQuality: 5, punctualityCourtesy: 5, score: 5, editableUntil: TODAY }),
      );
      expect(network.viewOf('prv_05')).toMatchObject({ average: null, evaluationCount: 4, wellRated: false, wellRatedLabel: null });
    });

    it('AC-R27-63: uma avaliação nova derruba ou eleva o selo na hora, junto com a nota', () => {
      // P05 está no limite (4,70 em 10): uma avaliação ruim tira o selo.
      db.providerEvaluations.create({ serviceRequestId: 'srq_y1', providerId: 'prv_05', caregiverId: ANA, technicalQuality: 3, punctualityCourtesy: 3, score: 3, editableUntil: TODAY });
      const down = network.viewOf('prv_05');
      expect(down?.evaluationCount).toBe(11);
      expect(down?.average).toBeLessThan(4.7);
      expect(down?.wellRated).toBe(false);
      // Seis notas máximas devolvem o selo: (94 + 6 + 60) / 34 = 4,71.
      [1, 2, 3, 4, 5, 6].forEach((n) =>
        db.providerEvaluations.create({ serviceRequestId: `srq_z${n}`, providerId: 'prv_05', caregiverId: ANA, technicalQuality: 5, punctualityCourtesy: 5, score: 5, editableUntil: TODAY }),
      );
      const up = network.viewOf('prv_05');
      expect(up?.average).toBeGreaterThanOrEqual(4.7);
      expect(up?.wellRated).toBe(true);
    });

    it('prestador em monitoramento não leva o selo, mesmo com nota alta; o selo não usa o "em destaque" gravado', () => {
      // P01 tem o selo; se passa a monitoramento, perde, ainda que `highlight` continue gravado como verdadeiro.
      db.providers.update('prv_01', { status: 'monitoring', highlight: true });
      expect(network.viewOf('prv_01')).toMatchObject({ wellRated: false, wellRatedLabel: null, average: 4.83 });
      // P02 tem `highlight` verdadeiro (zona de excelência da equipe) e não tem o selo.
      expect(db.providers.require('prv_02').highlight).toBe(true);
      expect(network.viewOf('prv_02')?.wellRated).toBe(false);
    });

    it('AC-R27-62: o selo põe na frente, mas nunca tira ninguém da lista', () => {
      const list = network.searchable();
      const firstWithout = list.findIndex((p) => !p.wellRated);
      expect(firstWithout).toBe(4);
      expect(list.slice(firstWithout).every((p) => !p.wellRated)).toBe(true);
      const names = list.slice(firstWithout).map((p) => p.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'pt-BR')));
    });

    it('a zona de excelência da equipe (RN-ARP-06) não muda: `highlight` continua nos 7 de antes', () => {
      expect(db.providers.query((p) => p.highlight).map((p) => p.id).sort()).toEqual(['prv_01', 'prv_02', 'prv_05', 'prv_07', 'prv_08', 'prv_11', 'prv_15']);
    });
  });
});
