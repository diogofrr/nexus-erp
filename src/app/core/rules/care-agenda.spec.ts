import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_KINDS,
  APPOINTMENT_KIND_LABELS,
  BASE_APPOINTMENT_KINDS,
  DEFAULT_APPOINTMENT_KIND,
  NETWORK_APPOINTMENT_KINDS,
  appointmentFormProblems,
  appointmentInstant,
  appointmentKindsFor,
  canUseAppointmentKind,
  displayAppointmentKind,
  instantToWhen,
  isNetworkAppointmentKind,
  splitWhen,
  whenProblem,
  whenToInstant,
  betweenDates,
  groupByDay,
  isPastTime,
  isTimeOfDay,
  nextOne,
  onDate,
  sortByTime,
  windowEnd,
} from './care-agenda';

const NOW = '2026-11-04T12:00:00-03:00';
const at = (date: string, time: string): { at: string; label: string } => ({
  at: `${date}T${time}:00-03:00`,
  label: `${date} ${time}`,
});

describe('Agenda da pessoa idosa (RN-USR-07, RN-USR-09)', () => {
  describe('tipos de compromisso (rodada de 27/11/2026, ponto 12)', () => {
    it('os tipos na ordem da tela: consulta ou compromisso, terapia e os tipos de serviço da rede, sem Psicologia', () => {
      expect(APPOINTMENT_KINDS.map((k) => APPOINTMENT_KIND_LABELS[k])).toEqual([
        'Consulta ou compromisso',
        'Terapia',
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
      expect(APPOINTMENT_KINDS).toHaveLength(11);
      expect(new Set(APPOINTMENT_KINDS).size).toBe(11);
      expect(APPOINTMENT_KINDS as readonly string[]).not.toContain('psychology');
      expect(new Set(Object.values(APPOINTMENT_KIND_LABELS)).size).toBe(11);
    });

    it('nenhum tipo antigo sobrou e nenhum rótulo usa travessão ou ponto de exclamação', () => {
      ['medical', 'physio', 'psychological', 'other'].forEach((old) => expect(APPOINTMENT_KINDS as readonly string[]).not.toContain(old));
      expect(Object.values(APPOINTMENT_KIND_LABELS).join(' ')).not.toMatch(/[\u2013\u2014!]/);
    });

    it('AC-R27-143: "Consulta ou compromisso" é o tipo que vem escolhido', () => {
      expect(DEFAULT_APPOINTMENT_KIND).toBe('appointment');
      expect(APPOINTMENT_KINDS[0]).toBe(DEFAULT_APPOINTMENT_KIND);
    });

    it('AC-R27-141 e 142: os pagantes escolhem entre todos; o Livre só entre consulta ou compromisso e terapia', () => {
      (['essencial', 'cuida', 'sustenta'] as const).forEach((plan) => expect(appointmentKindsFor(plan)).toEqual(APPOINTMENT_KINDS));
      expect(appointmentKindsFor('livre')).toEqual(['appointment', 'therapy']);
      expect(appointmentKindsFor('livre')).toEqual(BASE_APPOINTMENT_KINDS);
      expect(NETWORK_APPOINTMENT_KINDS).toHaveLength(9);
      NETWORK_APPOINTMENT_KINDS.forEach((kind) => {
        expect(isNetworkAppointmentKind(kind)).toBe(true);
        expect(canUseAppointmentKind('livre', kind)).toBe(false);
        expect(canUseAppointmentKind('essencial', kind)).toBe(true);
      });
      BASE_APPOINTMENT_KINDS.forEach((kind) => {
        expect(isNetworkAppointmentKind(kind)).toBe(false);
        expect(canUseAppointmentKind('livre', kind)).toBe(true);
      });
    });

    it('AC-R27-151: no Livre um tipo da rede aparece como consulta ou compromisso; ao subir de plano o tipo original volta', () => {
      expect(displayAppointmentKind('physiotherapy', 'livre')).toBe('appointment');
      expect(displayAppointmentKind('pharmacy', 'livre')).toBe('appointment');
      expect(displayAppointmentKind('therapy', 'livre')).toBe('therapy');
      expect(displayAppointmentKind('physiotherapy', 'essencial')).toBe('physiotherapy');
      expect(displayAppointmentKind('pharmacy', 'sustenta')).toBe('pharmacy');
    });

    it('tipo desconhecido (dado antigo ou corrompido) aparece como consulta ou compromisso, em qualquer plano', () => {
      ['medical', 'psychology', '', 'xyz'].forEach((kind) => {
        expect(displayAppointmentKind(kind, 'livre')).toBe('appointment');
        expect(displayAppointmentKind(kind, 'cuida')).toBe('appointment');
      });
    });
  });

  describe('"Quando": dia e hora em um campo só (AC-R27-144 a 147)', () => {
    it('separa o valor em dia e hora e aceita segundos', () => {
      expect(splitWhen('2026-11-06T15:00')).toEqual({ date: '2026-11-06', time: '15:00' });
      expect(splitWhen('2026-11-06T15:00:00')).toEqual({ date: '2026-11-06', time: '15:00' });
      expect(splitWhen(' 2026-11-06T15:00 ')).toEqual({ date: '2026-11-06', time: '15:00' });
      ['', '2026-11-06', '15:00', '2026-11-06 15:00', 'amanhã', null, undefined].forEach((bad) => expect(splitWhen(bad)).toBeNull());
    });

    it('vazio, que não existe e no passado dão um problema só em cada caso', () => {
      expect(whenProblem(null, NOW)).toBe('when_required');
      expect(whenProblem('', NOW)).toBe('when_required');
      expect(whenProblem('   ', NOW)).toBe('when_required');
      expect(whenProblem('2026-02-31T10:00', NOW)).toBe('when_invalid');
      expect(whenProblem('2026-11-06T25:00', NOW)).toBe('when_invalid');
      expect(whenProblem('2026-11-06', NOW)).toBe('when_invalid');
      expect(whenProblem('2026-11-03T10:00', NOW)).toBe('when_past');
      expect(whenProblem('2026-11-04T11:59', NOW)).toBe('when_past');
    });

    it('hoje com hora que ainda não passou vale, inclusive a hora exata de agora; dia futuro vale a qualquer hora', () => {
      expect(whenProblem('2026-11-04T12:00', NOW)).toBeNull();
      expect(whenProblem('2026-11-04T14:00', NOW)).toBeNull();
      expect(whenProblem('2026-11-05T07:00', NOW)).toBeNull();
    });

    it('o instante gravado é o escolhido, e o compromisso gravado volta ao mesmo valor do campo', () => {
      expect(whenToInstant('2026-11-06T15:00')).toBe('2026-11-06T15:00:00-03:00');
      expect(whenToInstant('2026-11-06T15:00')).toBe(appointmentInstant('2026-11-06', '15:00'));
      expect(whenToInstant('2026-02-31T10:00')).toBeNull();
      expect(whenToInstant('')).toBeNull();
      expect(instantToWhen('2026-11-06T15:00:00-03:00')).toBe('2026-11-06T15:00');
      expect(whenToInstant(instantToWhen('2026-12-01T08:30:00-03:00'))).toBe('2026-12-01T08:30:00-03:00');
    });

    it('os problemas do formulário: título, lugar e no máximo um problema de "Quando"', () => {
      expect(appointmentFormProblems({ title: 'Consulta', when: '2026-11-06T15:00' }, NOW)).toEqual([]);
      expect(appointmentFormProblems({ title: '  ', when: null }, NOW)).toEqual(['title_required', 'when_required']);
      expect(appointmentFormProblems({ title: 'x', when: '2026-11-03T10:00' }, NOW)).toEqual(['when_past']);
      expect(appointmentFormProblems({ title: 'x'.repeat(121), place: 'y'.repeat(121), when: '2026-02-31T10:00' }, NOW)).toEqual([
        'title_too_long',
        'place_too_long',
        'when_invalid',
      ]);
    });
  });

  it('reconhece a hora HH:mm', () => {
    expect(['00:00', '08:30', '23:59'].every(isTimeOfDay)).toBe(true);
    expect(['24:00', '8:30', '08:60', '', 'abc'].some(isTimeOfDay)).toBe(false);
  });

  describe('ordem, dia, intervalo e próximo', () => {
    const items = [at('2026-11-06', '10:00'), at('2026-11-04', '16:00'), at('2026-11-04', '09:00'), at('2026-11-05', '09:30')];

    it('ordena por data e hora', () => {
      expect(sortByTime(items).map((i) => i.label)).toEqual([
        '2026-11-04 09:00',
        '2026-11-04 16:00',
        '2026-11-05 09:30',
        '2026-11-06 10:00',
      ]);
    });

    it('os de um dia, em ordem', () => {
      expect(onDate(items, '2026-11-04').map((i) => i.label)).toEqual(['2026-11-04 09:00', '2026-11-04 16:00']);
      expect(onDate(items, '2026-11-09')).toEqual([]);
    });

    it('os do intervalo, nas duas pontas inclusive', () => {
      expect(betweenDates(items, '2026-11-05', '2026-11-06').map((i) => i.label)).toEqual([
        '2026-11-05 09:30',
        '2026-11-06 10:00',
      ]);
    });

    it('o próximo é o mais perto que ainda não passou', () => {
      expect(nextOne(items, NOW)?.label).toBe('2026-11-04 16:00');
      expect(nextOne(items, '2026-11-04T16:00:00-03:00')?.label).toBe('2026-11-04 16:00');
      expect(nextOne(items, '2026-11-07T08:00:00-03:00')).toBeUndefined();
      expect(nextOne([], NOW)).toBeUndefined();
    });

    it('agrupa por dia e o dia vazio não aparece', () => {
      const groups = groupByDay(items);
      expect(groups.map((g) => g.date)).toEqual(['2026-11-04', '2026-11-05', '2026-11-06']);
      expect(groups[0]?.items).toHaveLength(2);
    });

    it('sabe se o horário já passou', () => {
      expect(isPastTime('2026-11-04T09:00:00-03:00', NOW)).toBe(true);
      expect(isPastTime('2026-11-04T12:00:00-03:00', NOW)).toBe(false);
    });
  });

  it('a janela de 14 dias vai de hoje até hoje mais 13', () => {
    expect(windowEnd('2026-11-04', 14)).toBe('2026-11-17');
    expect(windowEnd('2026-11-04', 1)).toBe('2026-11-04');
  });

  it('junta dia e hora num instante de Brasília', () => {
    expect(appointmentInstant('2026-11-06', '15:00')).toBe('2026-11-06T15:00:00-03:00');
  });
});
