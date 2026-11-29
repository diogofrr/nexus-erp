import { describe, expect, it } from 'vitest';
import { ChangeQuote } from '../../../../core/commerce/subscription.service';
import { DEFAULT_PLANS } from '../../../../core/rules/plans';
import { NETWORK_LOSS_LINE, actionLabelFor, allBenefits, changeCopy, planLines, planPerks, priceLine, priceParts, quotaLines, scheduledNote } from './plan-copy';

const plans = DEFAULT_PLANS;
const price = (id: string): string => (id === 'cuida' ? 'R$ 119,90' : id === 'sustenta' ? 'R$ 149,90' : 'R$ 49,90');

function quote(partial: Partial<ChangeQuote> & Pick<ChangeQuote, 'from' | 'to' | 'kind'>): ChangeQuote {
  return {
    timing: partial.kind === 'upgrade' ? 'immediate' : 'end_of_cycle',
    effectiveAt: '2026-11-18',
    issuesCard: false,
    inactivatesCard: false,
    lostGroups: [],
    effect: '',
    actionLabel: '',
    ...partial,
  };
}

describe('textos de Meu plano (docs/20; UX C18 e B9)', () => {
  it('os destaques: 4 no herói, 3 no quadro; Cuida e Sustenta começam pelo atendimento e pela terapia em grupo', () => {
    expect(planPerks('cuida', plans, 4).map((p) => p.label)).toEqual([
      'Atendimento psicológico individual: 1 sessão por mês',
      'Terapia em grupo: 2 encontros por mês',
      'Todas as capacitações do mês',
      'Maior suporte à organização da rotina',
    ]);
    expect(planPerks('sustenta', plans, 3).map((p) => p.label)).toEqual([
      'Atendimento psicológico individual: 2 sessões por mês',
      'Terapia em grupo: 2 encontros por mês',
      'Rede credenciada, com benefícios diferenciados',
    ]);
    expect(planPerks('essencial', plans, 3).map((p) => p.label)).toEqual([
      'Organização ampliada da rotina',
      'Cartão Nexus, com descontos nos parceiros',
      'Conteúdos abertos e exclusivos',
    ]);
  });

  it('o Livre não tem o Cartão como destaque nem em lugar nenhum; nenhum plano cita Zarit', () => {
    const livre = planLines('livre').map((p) => p.label).join(' ');
    expect(livre).not.toMatch(/cart[ãa]o/i);
    expect(livre).toContain('Capacitações avulsas, com o valor de cada uma');
    expect(livre).not.toContain('R$ 40,00');
    expect(livre).not.toMatch(/capacitação por mês|capacitações por mês/);
    expect(planLines('essencial').map((p) => p.label)).toContain('2 capacitações por mês');
    (['livre', 'essencial', 'cuida', 'sustenta'] as const).forEach((id) =>
      expect(allBenefits(id, plans).join(' ')).not.toMatch(/zarit|pontua|alerta|arbe/i),
    );
  });

  it('as linhas de cota do quadro (docs/20)', () => {
    expect(quotaLines('livre').map((l) => l.value)).toEqual(['Não inclui', 'Não inclui', 'Avulsas, com o valor de cada uma']);
    expect(quotaLines('essencial').map((l) => l.value)).toEqual(['Não inclui', 'Não inclui', '2 capacitações por mês']);
    expect(quotaLines('cuida').map((l) => l.value)).toEqual(['1 sessão por mês', '2 encontros por mês', 'Todas as do mês']);
    expect(quotaLines('sustenta').map((l) => l.value)).toEqual(['2 sessões por mês', '2 encontros por mês', 'Todas as do mês']);
  });

  it('o preço em duas partes e a faixa da mudança agendada', () => {
    expect(priceParts({ monthlyPriceCents: 11990 })).toEqual({ amount: 'R$ 119,90', unit: 'por mês' });
    expect(scheduledNote({ kind: 'change', to: 'essencial', at: '2026-11-18' })).toEqual({
      title: 'Mudança agendada',
      text: 'Seu plano muda para o Essencial em 18/11/2026.',
    });
    expect(scheduledNote({ kind: 'cancel', to: 'livre', at: '2026-11-18' })).toEqual({
      title: 'Cancelamento agendado',
      text: 'Seu plano volta a ser o Livre em 18/11/2026.',
    });
  });

  it('o preço sai em reais por mês', () => {
    expect(priceLine({ monthlyPriceCents: 4990 })).toBe('R$ 49,90 por mês');
    expect(priceLine({ monthlyPriceCents: 0 })).toBe('R$ 0,00 por mês');
  });

  it('o botão de cada troca diz o que acontece', () => {
    expect(actionLabelFor('upgrade', 'cuida')).toBe('Mudar para o Cuida');
    expect(actionLabelFor('downgrade', 'essencial')).toBe('Agendar mudança para o Essencial');
    expect(actionLabelFor('cancel', 'livre')).toBe('Agendar cancelamento');
    expect(actionLabelFor('same', 'cuida')).toBeNull();
  });

  it('subir vale hoje; o cartão só é dito quando é emitido; a cobrança começa no próximo ciclo e o aviso de mensalidade vem junto', () => {
    const first = changeCopy(quote({ from: 'livre', to: 'cuida', kind: 'upgrade', issuesCard: true, billingFrom: '2026-12-04' }), price);
    expect(first.heading).toBe('Mudar para o Cuida?');
    expect(first.lines).toEqual([
      'Vale hoje. O Cartão Nexus é emitido agora. A cobrança de R$ 119,90 começa no próximo ciclo, em 04/12/2026.',
      'Se mudar de ideia, é só mudar de plano de novo.',
    ]);
    expect(first.showNotice).toBe(true);
    const next = changeCopy(quote({ from: 'cuida', to: 'sustenta', kind: 'upgrade', billingFrom: '2026-11-18' }), price);
    expect(next.lines).toEqual([
      'Vale hoje. A cobrança de R$ 149,90 começa no próximo ciclo, em 18/11/2026.',
      'Se mudar de ideia, é só mudar de plano de novo.',
    ]);
  });

  it('descer vale no fim do ciclo e diz as turmas que a pessoa deixa', () => {
    const copy = changeCopy(
      quote({ from: 'cuida', to: 'essencial', kind: 'downgrade', lostGroups: [{ activityId: 'act_1', title: 'Terapia em grupo com Jessica Rosa', startDate: '2026-12-03' }] }),
      price,
    );
    expect(copy.heading).toBe('Mudar para o Essencial no fim do ciclo?');
    expect(copy.lines).toEqual([
      'Vale no fim do ciclo, em 18/11/2026. Até lá, o Cuida continua, inclusive a terapia em grupo.',
      'Você sai das turmas de terapia em grupo que começam depois dessa data: Terapia em grupo com Jessica Rosa (03/12). As turmas em andamento continuam até o fim do ciclo.',
      'Se mudar de ideia, é só mudar de plano de novo.',
    ]);
    expect(copy.showNotice).toBe(false);
    expect(changeCopy(quote({ from: 'essencial', to: 'livre', kind: 'cancel' }), price).lines[0]).toContain('O cancelamento fica agendado para 18/11/2026.');
  });

  it('de um plano sem grupos, a frase não fala de grupos', () => {
    const copy = changeCopy(quote({ from: 'essencial', to: 'livre', kind: 'cancel' }), price);
    expect(copy.lines.join(' ')).not.toContain('grupos');
    expect(copy.lines).toEqual([
      'O cancelamento fica agendado para 18/11/2026. Até lá tudo continua. Nessa data o cartão deixa de valer e o plano vira Livre.',
      NETWORK_LOSS_LINE,
    ]);
  });

  it('AC-R27-133: a frase da Rede só existe quando o destino é o Livre; entre planos pagos ela não aparece', () => {
    expect(NETWORK_LOSS_LINE).toBe(
      'Nessa data você deixa de ter acesso à Rede. Os pedidos de serviço ainda sem resposta são cancelados. Os que o profissional já aceitou continuam combinados com ele.',
    );
    const down = changeCopy(quote({ from: 'cuida', to: 'essencial', kind: 'downgrade' }), price);
    expect(down.lines).not.toContain(NETWORK_LOSS_LINE);
    const up = changeCopy(quote({ from: 'livre', to: 'cuida', kind: 'upgrade' }), price);
    expect(up.lines.join(' ')).not.toContain('Rede');
    const cancel = changeCopy(quote({ from: 'sustenta', to: 'livre', kind: 'cancel' }), price);
    expect(cancel.lines).toContain(NETWORK_LOSS_LINE);
  });

  it('AC-R27-128: a descrição do plano Livre não cita a Rede; os três planos pagos citam', () => {
    expect(planLines('livre').map((p) => p.label).join(' ')).not.toMatch(/rede/i);
    (['essencial', 'cuida', 'sustenta'] as const).forEach((plan) => expect(planLines(plan).map((p) => p.label).join(' ')).toMatch(/Rede credenciada/));
  });

  it('nenhuma frase fala de pontuação, faixa, alerta ou ARBE (RN-PLN-19)', () => {
    const all = [
      changeCopy(quote({ from: 'livre', to: 'cuida', kind: 'upgrade', issuesCard: true, billingFrom: '2026-12-04' }), price),
      changeCopy(quote({ from: 'cuida', to: 'essencial', kind: 'downgrade' }), price),
      changeCopy(quote({ from: 'cuida', to: 'livre', kind: 'cancel' }), price),
    ]
      .flatMap((c) => [c.heading, c.actionLabel, ...c.lines])
      .join(' ')
      .toLowerCase();
    expect(all).not.toMatch(/zarit|pontua|faixa|alerta|arbe|risco/);
  });
});
