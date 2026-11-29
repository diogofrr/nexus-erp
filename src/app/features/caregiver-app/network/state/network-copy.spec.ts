import { describe, expect, it } from 'vitest';
import { CATEGORIES, categoryLabel, modalityLabel, orderGroupOf, parseCategory, ratingText, requestStatusView } from './network-copy';

describe('textos da Rede (UX C12 a C15)', () => {
  it('as 9 necessidades, na ordem do UX', () => {
    expect(CATEGORIES.map((c) => c.label)).toEqual([
      'Fisioterapia',
      'Cuidador(a)',
      'Atendimento domiciliar',
      'Enfermagem',
      'Farmácia',
      'Clínica',
      'Nutrição',
      'Advocacia',
      'Serviço especializado',
    ]);
    expect(categoryLabel('legal')).toBe('Advocacia');
    expect(categoryLabel('home_care')).toBe('Atendimento domiciliar');
  });

  it('Psicologia não é uma necessidade da Rede do cuidador: nem na lista, nem como categoria da URL', () => {
    expect(CATEGORIES.map((c) => c.value)).not.toContain('psychology');
    expect(CATEGORIES.some((c) => /psic/i.test(c.label))).toBe(false);
    expect(parseCategory('psychology')).toBeNull();
    // Os valores não se repetem (nenhuma necessidade entrou duas vezes no lugar dela).
    expect(new Set(CATEGORIES.map((c) => c.value)).size).toBe(9);
  });

  it('a categoria da URL só vale se for uma das 9', () => {
    expect(parseCategory('pharmacy')).toBe('pharmacy');
    expect(parseCategory('qualquer')).toBeNull();
    expect(parseCategory(null)).toBeNull();
  });

  it('a nota só aparece com média (5 avaliações ou mais)', () => {
    expect(ratingText({ average: 4.83, evaluationCount: 12 })).toBe('Nota 4,8 (12 avaliações)');
    expect(ratingText({ average: 4, evaluationCount: 6 })).toBe('Nota 4,0 (6 avaliações)');
    expect(ratingText({ average: null, evaluationCount: 3 })).toBe('Ainda sem nota (menos de 5 avaliações)');
  });

  it('a situação do pedido tem sempre texto e ícone, e o recusado não carrega culpa', () => {
    const labels = (['requested', 'accepted', 'refused_by_provider', 'cancelled_by_provider', 'cancelled_by_user', 'completed', 'evaluated'] as const).map(
      (status) => {
        const view = requestStatusView({ status });
        expect(view.icon).toBeTruthy();
        return view.label;
      },
    );
    expect(labels).toEqual([
      'Enviado, aguardando resposta',
      'Aceito',
      'O profissional não pôde atender',
      'Cancelado pelo profissional',
      'Cancelado por você',
      'Concluído: aguardando a sua avaliação',
      'Avaliado',
    ]);
  });

  it('em qual grupo o pedido fica', () => {
    expect(orderGroupOf({ status: 'completed' })).toBe('evaluate');
    expect(orderGroupOf({ status: 'completed', evaluationId: 'evl_1' })).toBe('previous');
    expect(orderGroupOf({ status: 'requested' })).toBe('open');
    expect(orderGroupOf({ status: 'accepted' })).toBe('open');
    (['evaluated', 'refused_by_provider', 'cancelled_by_provider', 'cancelled_by_user'] as const).forEach((status) =>
      expect(orderGroupOf({ status })).toBe('previous'),
    );
  });

  it('o local do pedido', () => {
    expect(modalityLabel('home')).toBe('Em casa');
    expect(modalityLabel('at_provider')).toBe('No local do profissional');
  });
});
