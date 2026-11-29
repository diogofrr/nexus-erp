import { describe, expect, it } from 'vitest';
import {
  ARP_EXCELLENCE_MIN,
  ARP_MIN_EVALUATIONS,
  WELL_RATED_LABELS,
  WELL_RATED_MIN_AVERAGE,
  WELL_RATED_MIN_EVALUATIONS,
  isWellRated,
  providerAverageFromSum,
  wellRatedLabel,
} from './arp';
import { recurringSlotsPerDay, recurringStartTimes, RECURRING_HOURS } from './recurring-availability';
import {
  NETWORK_PLAN_BLOCKED,
  PLAN_LOSS_CANCEL_REASON,
  isCancelledOnPlanLoss,
  planCanRequestService,
  planHasNetwork,
} from './service-requests';

describe('selo "bem avaliado" (rodada de 27/11/2026, ponto 6; corte do líder)', () => {
  it('o corte é média de 4,7 ou mais em pelo menos 10 avaliações, mais apertado que a zona de excelência da equipe', () => {
    expect(WELL_RATED_MIN_AVERAGE).toBe(4.7);
    expect(WELL_RATED_MIN_EVALUATIONS).toBe(10);
    // A zona de excelência (RN-ARP-06) e o mínimo para mostrar a nota (RN-ARP-04) não mudam.
    expect(ARP_EXCELLENCE_MIN).toBe(4.5);
    expect(ARP_MIN_EVALUATIONS).toBe(5);
  });

  it('limites: 4,70 com exatamente 10 tem; 4,69 não tem; 9 avaliações com média 5,00 não têm', () => {
    expect(isWellRated('active', 4.7, 10)).toBe(true);
    expect(isWellRated('active', 4.83, 12)).toBe(true);
    expect(isWellRated('active', 5, 40)).toBe(true);
    expect(isWellRated('active', 4.69, 10)).toBe(false);
    expect(isWellRated('active', 4.69, 30)).toBe(false);
    expect(isWellRated('active', 5, 9)).toBe(false);
    expect(isWellRated('active', 4.7, 9)).toBe(false);
  });

  it('a média usada é a mesma da ficha (2 casas, meio para cima): 4,695 vira 4,70 e leva o selo', () => {
    // Soma 94 das 20 notas de 10 avaliações: 94 / 20 = 4,70.
    expect(providerAverageFromSum(94, 10)).toBe(4.7);
    expect(isWellRated('active', providerAverageFromSum(94, 10), 10)).toBe(true);
    // Soma 93 em 10 avaliações: 4,65.
    expect(isWellRated('active', providerAverageFromSum(93, 10), 10)).toBe(false);
    // 100 avaliações, soma 939: 939 / 200 = 4,695, que arredonda para 4,70 (RN-ARP-15).
    expect(providerAverageFromSum(939, 100)).toBe(4.7);
    expect(isWellRated('active', providerAverageFromSum(939, 100), 100)).toBe(true);
  });

  it('sem nota (menos de 5 avaliações) não tem selo', () => {
    expect(isWellRated('active', null, 4)).toBe(false);
    expect(isWellRated('active', null, 0)).toBe(false);
    expect(isWellRated('active', providerAverageFromSum(40, 4), 4)).toBe(false);
  });

  it('só prestador ativo leva o selo: em monitoramento, suspenso, candidato ou descredenciado, nunca', () => {
    (['monitoring', 'suspended', 'candidate', 'deaccredited', 'rejected'] as const).forEach((status) =>
      expect(isWellRated(status, 4.9, 20)).toBe(false),
    );
  });

  it('pessoa física leva "Profissional bem avaliado"; empresa leva "Parceiro bem avaliado"; sem selo, nenhum texto', () => {
    expect(WELL_RATED_LABELS).toEqual({ person: 'Profissional bem avaliado', company: 'Parceiro bem avaliado' });
    expect(wellRatedLabel({ status: 'active', personType: 'person' }, 4.83, 12)).toBe('Profissional bem avaliado');
    expect(wellRatedLabel({ status: 'active', personType: 'company' }, 4.75, 11)).toBe('Parceiro bem avaliado');
    expect(wellRatedLabel({ status: 'active', personType: 'company' }, 4.61, 9)).toBeNull();
    expect(wellRatedLabel({ status: 'monitoring', personType: 'person' }, 4.9, 20)).toBeNull();
  });

  it('o texto do selo não diz "recomendado", "melhor" nem "em destaque"', () => {
    const texts = Object.values(WELL_RATED_LABELS).join(' ').toLowerCase();
    ['recomendado', 'melhor', 'destaque'].forEach((word) => expect(texts).not.toContain(word));
    expect(texts).not.toMatch(/[\u2013\u2014!]/);
  });
});

describe('plano Livre sem Rede, nas regras puras (ponto 11)', () => {
  it('a Rede e o pedido de serviço valem do Essencial em diante', () => {
    expect(planHasNetwork('livre')).toBe(false);
    expect(planCanRequestService('livre')).toBe(false);
    (['essencial', 'cuida', 'sustenta'] as const).forEach((plan) => {
      expect(planHasNetwork(plan)).toBe(true);
      expect(planCanRequestService(plan)).toBe(true);
    });
  });

  it('na queda para o Livre só o pedido ainda sem resposta é cancelado; o aceito e os encerrados ficam', () => {
    expect(isCancelledOnPlanLoss('requested')).toBe(true);
    (['accepted', 'refused_by_provider', 'cancelled_by_provider', 'cancelled_by_user', 'completed', 'evaluated'] as const).forEach((status) =>
      expect(isCancelledOnPlanLoss(status)).toBe(false),
    );
  });

  it('o motivo do cancelamento e a frase do domínio dizem o que houve, sem travessão nem ponto de exclamação', () => {
    expect(PLAN_LOSS_CANCEL_REASON).toContain('Livre');
    expect(PLAN_LOSS_CANCEL_REASON).toContain('rede credenciada');
    expect(`${PLAN_LOSS_CANCEL_REASON} ${NETWORK_PLAN_BLOCKED}`).not.toMatch(/[\u2013\u2014!]/);
  });
});

describe('agenda recorrente dos psicólogos (conta pura, ponto 1)', () => {
  it('40 horas semanais abrem 4 horários por dia; menos, 2; sem horas, nenhum', () => {
    expect(recurringSlotsPerDay(40)).toBe(4);
    expect(recurringSlotsPerDay(44)).toBe(4);
    expect(recurringSlotsPerDay(20)).toBe(2);
    expect(recurringSlotsPerDay(1)).toBe(2);
    expect(recurringSlotsPerDay(0)).toBe(0);
  });

  it('os horários ficam dentro da agenda individual (08:00 às 18:00), sem repetir no mesmo dia', () => {
    for (let order = 0; order < 7; order += 1) {
      for (let day = 1; day <= 21; day += 1) {
        const times = recurringStartTimes(order, day, '2026-11-05', 4);
        expect(times).toHaveLength(4);
        expect(new Set(times).size).toBe(4);
        times.forEach((time) => {
          expect(RECURRING_HOURS).toContain(time);
          expect(time >= '08:00' && time <= '17:00').toBe(true);
        });
      }
    }
  });

  it('sábado e domingo não têm horário; a conta varia por pessoa e por dia', () => {
    expect(recurringStartTimes(4, 3, '2026-11-07', 2)).toEqual([]);
    expect(recurringStartTimes(4, 4, '2026-11-08', 2)).toEqual([]);
    expect(recurringStartTimes(4, 1, '2026-11-05', 2)).toEqual(['15:00', '17:00']);
    expect(recurringStartTimes(5, 1, '2026-11-05', 2)).toEqual(['16:00', '08:00']);
    expect(recurringStartTimes(4, 2, '2026-11-06', 2)).toEqual(['16:00', '08:00']);
  });
});
