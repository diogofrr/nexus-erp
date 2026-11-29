import { describe, expect, it } from 'vitest';
import { dateOf, daysBetween, isWeekend, timeOf } from '../clock/date-utils';
import { PlanId } from '../models';
import { ARP_MIN_EVALUATIONS, isSearchable, isWellRated, providerAverage } from '../rules/arp';
import { activityName } from '../rules/activity-labels';
import { APPOINTMENT_KINDS, BASE_APPOINTMENT_KINDS } from '../rules/care-agenda';
import { DEFAULT_PLANS } from '../rules/plans';
import { groupTherapyQuota, monthOf } from '../rules/plan-quotas';
import { recurringStartTimes } from '../rules/recurring-availability';
import { DEMO_CAREGIVER_NUMBERS } from './build-caregiver-app';
import { paidPlanOfCaregivers } from './plan-of';
import { caregiverId } from './refs';
import { generateSeed } from './seed';

const TODAY = '2026-11-04';

describe('semente da rodada de 27/11/2026 (pontos 1, 6, 8, 9, 11 e 12)', () => {
  const c = generateSeed(TODAY).collections;
  const paid = paidPlanOfCaregivers(c.subscriptions);
  const planOf = (id: string): PlanId => paid.get(id) ?? 'livre';
  const requestsOf = (n: number) => c.serviceRequests.filter((r) => r.caregiverId === caregiverId(n));
  const act = (n: number) => c.activities.find((a) => a.id === `act_${String(n).padStart(4, '0')}`)!;
  const PSYCHOLOGISTS = ['Jessica Rosa', 'Isabelle Ramos', 'João Eduardo', 'Marina Gomes', 'Maria José', 'Gustavo Medeiros', 'Luzia Luzdalma'];

  describe('ponto 1: os 7 psicólogos', () => {
    it('AC-R27-01: exatamente 7 perfis, pelo nome, sem "Dr." nem "Dra.", todos com CRP ativo', () => {
      expect(c.psychologists.map((p) => p.displayName).sort()).toEqual([...PSYCHOLOGISTS].sort());
      c.psychologists.forEach((p) => {
        expect(p.crpStatus).toBe('active');
        expect(p.displayName).not.toMatch(/^Dra?\./);
        expect(p.crp).toMatch(/^CRP-04\/\d{5}$/);
      });
      expect(c.psychologists.map((p) => p.id).sort()).toEqual(['psy_0001', 'psy_0002', 'psy_0003', 'psy_0004', 'psy_0005', 'psy_0006', 'psy_0007']);
    });

    it('AC-R27-02: os 7 têm horários abertos nos próximos 14 dias, dentro da agenda individual', () => {
      c.psychologists.forEach((p) => {
        const open = c.availabilitySlots.filter((x) => x.psychologistId === p.id && x.status === 'open' && !x.priorityOnly);
        expect(open.length, p.displayName).toBeGreaterThanOrEqual(2);
        open.forEach((x) => {
          expect(x.date > TODAY).toBe(true);
          expect(isWeekend(x.date)).toBe(false);
          expect(x.start >= '08:00' && x.start <= '17:00').toBe(true);
        });
      });
    });

    it('os horários dos 3 que entraram agora são os da agenda recorrente: o aplicativo não duplica ao completar a agenda', () => {
      const order = [...c.psychologists].sort((a, b) => a.id.localeCompare(b.id));
      ['psy_0005', 'psy_0006', 'psy_0007'].forEach((id) => {
        const k = order.findIndex((p) => p.id === id);
        const slots = c.availabilitySlots.filter((x) => x.psychologistId === id);
        expect(slots).toHaveLength(20);
        expect(new Set(slots.map((x) => `${x.date} ${x.start}`)).size).toBe(20);
        slots.forEach((x) => {
          expect(x.status).toBe('open');
          const dayOffset = daysBetween(TODAY, x.date);
          expect(dayOffset >= 1 && dayOffset <= 14).toBe(true);
          expect(recurringStartTimes(k, dayOffset, x.date, 2)).toContain(x.start);
        });
      });
      // Continuam sem cuidadores atribuídos e sem conversas: a ocupação e os painéis não mudam.
      ['psy_0005', 'psy_0006', 'psy_0007'].forEach((id) => {
        expect(c.caregivers.some((cg) => cg.assignedPsychologistId === id)).toBe(false);
        expect(c.careSessions.some((s) => s.psychologistId === id)).toBe(false);
      });
    });

    it('AC-R27-04: toda terapia em grupo tem um condutor psicólogo, e cada um dos 7 conduz ao menos uma turma visível', () => {
      const therapies = c.activities.filter((a) => a.kind === 'group_therapy');
      expect(therapies).toHaveLength(8);
      therapies.forEach((a) => {
        expect(a.leaders).toHaveLength(1);
        expect(a.leaders[0]?.type).toBe('psychologist');
        expect(a.leaders[0]?.id).toMatch(/^psy_000[1-7]$/);
        expect(a.leaders[0]?.professionalRegistration).toContain('(fictício)');
      });
      const visible = therapies.filter((a) => ['open', 'full', 'in_progress'].includes(a.status));
      expect(visible).toHaveLength(7);
      expect(visible.map((a) => a.leaders[0]?.name).sort()).toEqual([...PSYCHOLOGISTS].sort());
      expect(new Set(visible.map((a) => a.leaders[0]?.id)).size).toBe(7);
    });

    it('AC-R27-05: as turmas novas são on-line, fora da agenda individual, sem inscritos, e não mudam cotas nem a fila da G1', () => {
      [12, 13, 14, 15].forEach((n) => {
        const a = act(n);
        expect(a).toMatchObject({ kind: 'group_therapy', mode: 'online', status: 'open', capacity: 12, minPlan: 'cuida' });
        expect(a.roomId).toBeUndefined();
        expect(a.meetings).toHaveLength(3);
        a.meetings.forEach((m) => {
          expect(timeOf(m.startAt) >= '18:00').toBe(true);
          expect(dateOf(m.startAt) > TODAY).toBe(true);
          expect(m.done).toBe(false);
        });
        expect(c.activityEnrollments.some((e) => e.activityId === a.id)).toBe(false);
      });
      // Os ids 4 e 11 foram das rodas removidas e não se reaproveitam.
      expect(c.activities.some((a) => a.id === 'act_0004' || a.id === 'act_0011')).toBe(false);
      // Cotas de novembro: Ana usa os 2 encontros na G1; Lourdes e Elza usam os 2 na G3.
      const quotaOf = (n: number) => groupTherapyQuota(planOf(caregiverId(n)), monthOf(TODAY), c.activityEnrollments.filter((e) => e.caregiverId === caregiverId(n)), c.activities);
      expect(quotaOf(1)).toEqual({ limit: 2, used: 2, left: 0 });
      expect(quotaOf(24)).toEqual({ limit: 2, used: 2, left: 0 });
      expect(quotaOf(27)).toEqual({ limit: 2, used: 2, left: 0 });
      // Fila da G1: Lourdes na posição 1 e Elza na 2.
      const waitlist = c.activityEnrollments.filter((e) => e.activityId === 'act_0001' && e.status === 'waitlist');
      expect(waitlist.map((e) => [e.caregiverId, e.waitlistPosition])).toEqual([
        [caregiverId(24), 1],
        [caregiverId(27), 2],
      ]);
    });

    it('AC-R27-07: a capacitação aceita profissional da rede e convidado; a semente mantém as duas', () => {
      const trainings = c.activities.filter((a) => a.kind === 'training');
      expect(trainings.filter((a) => ['open', 'in_progress'].includes(a.status) && a.leaders[0]?.type === 'provider').length).toBeGreaterThanOrEqual(1);
      expect(act(5)).toMatchObject({ status: 'finished' });
      expect(act(5).leaders[0]?.type).toBe('guest');
    });
  });

  describe('ponto 8: terapia em grupo sem tema', () => {
    it('AC-R27-88 e 89: toda terapia tem o título "Terapia em grupo" e não tem a propriedade `theme`', () => {
      c.activities
        .filter((a) => a.kind === 'group_therapy')
        .forEach((a) => {
          expect(a.title).toBe('Terapia em grupo');
          expect('theme' in a).toBe(false);
          expect(activityName(a)).toBe(`Terapia em grupo com ${a.leaders[0]?.name}`);
        });
    });

    it('os títulos temáticos antigos não existem mais como nome de atividade', () => {
      const titles = c.activities.map((a) => a.title);
      ['Sobrecarga e autocuidado', 'Lidar com as perdas, em grupo', 'Prevenção de conflitos familiares', 'Organização da rotina'].forEach((old) =>
        expect(titles).not.toContain(old),
      );
    });

    it('a capacitação continua com título e tema próprios', () => {
      const trainings = c.activities.filter((a) => a.kind === 'training');
      expect(trainings.map((a) => [a.id, a.title, a.theme])).toEqual([
        ['act_0002', 'Prevenção de quedas', 'fall_prevention'],
        ['act_0005', 'Comunicação com pessoas com demência', 'dementia_communication'],
        ['act_0006', 'Administração segura de medicamentos', 'safe_medication'],
        ['act_0009', 'Primeiros socorros em casa', 'first_aid'],
        ['act_0010', 'Higiene e banho no leito', 'bed_bath_hygiene'],
      ]);
    });
  });

  describe('ponto 9: capacitação sem vagas', () => {
    it('AC-R27-98: nenhuma capacitação tem vagas, estado lotado nem inscrição em fila; a G10 fica aberta com 12 inscritos avulsos', () => {
      const trainings = c.activities.filter((a) => a.kind === 'training');
      trainings.forEach((a) => {
        expect('capacity' in a).toBe(false);
        expect(a.status).not.toBe('full');
        expect(c.activityEnrollments.some((e) => e.activityId === a.id && e.status === 'waitlist')).toBe(false);
        expect(c.activityEnrollments.some((e) => e.activityId === a.id && e.waitlistPosition !== undefined)).toBe(false);
      });
      const g10 = c.activityEnrollments.filter((e) => e.activityId === 'act_0010');
      expect(act(10).status).toBe('open');
      expect(g10).toHaveLength(12);
      g10.forEach((e) => {
        expect(e).toMatchObject({ status: 'enrolled', paid: true, includedInPlan: false, priceCents: 8000 });
        expect(planOf(e.caregiverId as string)).toBe('livre');
      });
    });

    it('AC-R27-100: a terapia em grupo continua com vagas; a G1 continua lotada, 6 de 6', () => {
      c.activities.filter((a) => a.kind === 'group_therapy').forEach((a) => expect(typeof a.capacity).toBe('number'));
      expect(act(1)).toMatchObject({ status: 'full', capacity: 6 });
      expect(c.activityEnrollments.filter((e) => e.activityId === 'act_0001' && e.status === 'enrolled')).toHaveLength(6);
      // Só a terapia em grupo tem estado lotado ou inscrição em fila.
      expect(c.activities.filter((a) => a.status === 'full').map((a) => a.id)).toEqual(['act_0001']);
      expect(new Set(c.activityEnrollments.filter((e) => e.status === 'waitlist').map((e) => e.activityId))).toEqual(new Set(['act_0001']));
    });
  });

  describe('ponto 11: plano Livre sem Rede', () => {
    it('os planos da semente: 17 pagantes e 323 no Livre', () => {
      expect(c.caregivers).toHaveLength(340);
      expect(paid.size).toBe(17);
      expect([...paid.keys()].map((id) => Number(id.slice(3))).sort((a, b) => a - b)).toEqual([1, 2, 6, 7, 8, 9, 11, 12, 14, 16, 17, 21, 22, 23, 24, 26, 27]);
    });

    it('AC-R27-130: nenhum cuidador do Livre tem pedido de serviço nem avaliação; os totais continuam 213 e 124', () => {
      expect(c.serviceRequests).toHaveLength(213);
      expect(c.providerEvaluations).toHaveLength(124);
      expect(c.serviceRequests.filter((r) => planOf(r.caregiverId) === 'livre')).toHaveLength(0);
      expect(c.providerEvaluations.filter((e) => planOf(e.caregiverId) === 'livre')).toHaveLength(0);
      // Avaliação e pedido continuam do mesmo cuidador.
      const requests = new Map(c.serviceRequests.map((r) => [r.id, r] as const));
      c.providerEvaluations.forEach((e) => expect(requests.get(e.serviceRequestId)?.caregiverId).toBe(e.caregiverId));
    });

    it('quem pede são os 9 assinantes que não são pessoas de demonstração, mais os pedidos fixados das personas', () => {
      const demo = new Set(DEMO_CAREGIVER_NUMBERS.map((n) => caregiverId(n)));
      const owners = new Set(c.serviceRequests.map((r) => r.caregiverId));
      const volume = [...owners].filter((id) => !demo.has(id)).map((id) => Number(id.slice(3))).sort((a, b) => a - b);
      expect(volume).toEqual([6, 7, 9, 11, 14, 17, 21, 22, 23]);
      expect([...owners].filter((id) => demo.has(id)).sort()).toEqual([caregiverId(1), caregiverId(8), caregiverId(27)]);
    });

    it('AC-R27-131: João, Marlene e Raimunda sem pedidos; Elza com 1 enviado; Rita com 1 serviço a avaliar; Maria sem pedidos', () => {
      [3, 4, 18].forEach((n) => {
        expect(planOf(caregiverId(n))).toBe('livre');
        expect(requestsOf(n)).toHaveLength(0);
      });
      expect(requestsOf(27).map((r) => [r.providerId, r.status])).toEqual([['prv_11', 'requested']]);
      expect(requestsOf(8).map((r) => [r.status, r.evaluationId])).toEqual([['completed', undefined]]);
      expect(requestsOf(2)).toHaveLength(0);
      // Ana: histórico curto (dois serviços avaliados e o pedido enviado ao P11).
      expect(requestsOf(1).map((r) => r.status).sort()).toEqual(['evaluated', 'evaluated', 'requested']);
      expect(requestsOf(1).find((r) => r.status === 'requested')?.providerId).toBe('prv_11');
      expect(c.providerEvaluations.filter((e) => e.caregiverId === caregiverId(1))).toHaveLength(2);
      // Os demais das pessoas de demonstração (Lourdes, Marcos, C12 e C16) não têm pedido.
      [12, 16, 24, 26].forEach((n) => expect(requestsOf(n)).toHaveLength(0));
    });

    it('as médias e o número de avaliações de cada prestador continuam os da tabela do PM', () => {
      const table: Record<string, [number, number | null]> = {
        prv_01: [12, 4.83],
        prv_02: [9, 4.61],
        prv_03: [8, 4.25],
        prv_04: [7, 4.14],
        prv_05: [10, 4.7],
        prv_06: [6, 4.42],
        prv_07: [14, 4.89],
        prv_08: [6, 4.5],
        prv_09: [5, 4.0],
        prv_11: [10, 4.7],
        prv_12: [6, 4.33],
        prv_13: [3, null],
        prv_15: [5, 4.6],
        prv_20: [2, null],
      };
      const searchable = c.providers.filter((p) => isSearchable(p.status));
      expect(searchable.map((p) => p.id).sort()).toEqual(Object.keys(table).sort());
      searchable.forEach((p) => {
        const evaluations = c.providerEvaluations.filter((e) => e.providerId === p.id);
        const average = evaluations.length >= ARP_MIN_EVALUATIONS ? providerAverage(evaluations) : null;
        expect([evaluations.length, average], p.id).toEqual(table[p.id]);
      });
    });

    it('o plano Livre da semente não tem o benefício de acesso à rede; os pagos têm', () => {
      expect(c.plans.find((p) => p.id === 'livre')?.benefits).not.toContain('network_initial_access');
      (['essencial', 'cuida', 'sustenta'] as const).forEach((id) => expect(c.plans.find((p) => p.id === id)?.benefits).toContain('network_initial_access'));
      expect(c.plans.map((p) => p.benefits.length)).toEqual(DEFAULT_PLANS.map((p) => p.benefits.length));
    });
  });

  describe('ponto 6: selo de bem avaliado na semente (corte do líder: 4,7 em 10)', () => {
    it('levam o selo exatamente P01, P05, P07 e P11 (4 dos 14 da busca)', () => {
      const sealed = c.providers
        .filter((p) => isSearchable(p.status))
        .filter((p) => {
          const evaluations = c.providerEvaluations.filter((e) => e.providerId === p.id);
          return isWellRated(p.status, evaluations.length >= ARP_MIN_EVALUATIONS ? providerAverage(evaluations) : null, evaluations.length);
        })
        .map((p) => p.id);
      expect(sealed.sort()).toEqual(['prv_01', 'prv_05', 'prv_07', 'prv_11']);
    });
  });

  describe('ponto 12: tipos de compromisso', () => {
    const caregiverOfElder = new Map(c.elders.map((e) => [e.id, e.caregiverId] as const));

    it('AC-R27-153: os 62 compromissos usam os tipos novos', () => {
      expect(c.careAppointments).toHaveLength(62);
      c.careAppointments.forEach((a) => expect(APPOINTMENT_KINDS).toContain(a.kind));
      const count = (kind: string): number => c.careAppointments.filter((a) => a.kind === kind).length;
      expect(count('appointment') + count('therapy') + count('physiotherapy')).toBe(62);
      expect(count('therapy')).toBe(3);
    });

    it('os compromissos de cuidador do Livre usam só "Consulta ou compromisso" e "Terapia"', () => {
      const livre = c.careAppointments.filter((a) => planOf(caregiverOfElder.get(a.elderId) ?? '') === 'livre');
      expect(livre.length).toBeGreaterThan(0);
      livre.forEach((a) => expect(BASE_APPOINTMENT_KINDS).toContain(a.kind));
      // Os pagantes mantêm a Fisioterapia como tipo da rede.
      const paidKinds = new Set(c.careAppointments.filter((a) => planOf(caregiverOfElder.get(a.elderId) ?? '') !== 'livre').map((a) => a.kind));
      expect(paidKinds.has('physiotherapy')).toBe(true);
    });

    it('os 3 títulos "Atendimento com psicólogo da Nexus" passam a "Sessão de terapia", com o tipo Terapia', () => {
      expect(c.careAppointments.some((a) => a.title === 'Atendimento com psicólogo da Nexus')).toBe(false);
      const therapy = c.careAppointments.filter((a) => a.title === 'Sessão de terapia');
      expect(therapy).toHaveLength(3);
      therapy.forEach((a) => expect(a.kind).toBe('therapy'));
    });

    it('nenhum compromisso é ligado a prestador nem perde lembrete ou instante', () => {
      c.careAppointments.forEach((a) => {
        expect(a.providerId).toBeUndefined();
        expect(typeof a.reminder).toBe('boolean');
        expect(a.at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
      });
    });
  });

  it('a semente continua determinística: gerar de novo dá o mesmo resultado', () => {
    const again = generateSeed(TODAY).collections;
    expect(JSON.stringify(again.serviceRequests)).toBe(JSON.stringify(c.serviceRequests));
    expect(JSON.stringify(again.activities)).toBe(JSON.stringify(c.activities));
    expect(JSON.stringify(again.availabilitySlots)).toBe(JSON.stringify(c.availabilitySlots));
    expect(JSON.stringify(again.careAppointments)).toBe(JSON.stringify(c.careAppointments));
  });
});
