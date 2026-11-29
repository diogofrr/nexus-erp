import { describe, expect, it } from 'vitest';
import { Activity, ActivityLeader, ActivityMeeting } from '../models/groups';
import {
  GROUP_THERAPY_TITLE,
  activityFullLabel,
  activityName,
  activityScheduleLine,
  hasSeatLimit,
  kindHasSeatLimit,
  leaderNames,
  seatLimitOf,
  upcomingMeetings,
} from './activity-labels';

/** Quarta-feira, 04/11/2026, meio-dia. */
const NOW = '2026-11-04T12:00:00-03:00';

const psy = (name: string): ActivityLeader => ({ type: 'psychologist', id: 'psy_0003', name });
const meeting = (date: string, time: string, done = false): ActivityMeeting => ({
  id: `${date}_${time}`,
  startAt: `${date}T${time}:00-03:00`,
  endAt: `${date}T23:00:00-03:00`,
  done,
});
const therapy = (leaders: ActivityLeader[], meetings: ActivityMeeting[] = []): Pick<Activity, 'kind' | 'title' | 'leaders' | 'meetings'> => ({
  kind: 'group_therapy',
  title: GROUP_THERAPY_TITLE,
  leaders,
  meetings,
});

describe('nome e identificação dos encontros (rodada de 27/11/2026, pontos 8 e 9)', () => {
  describe('nome composto da terapia em grupo (AC-R27-85, 87, 89 e 93)', () => {
    it('o título fixo é "Terapia em grupo"', () => {
      expect(GROUP_THERAPY_TITLE).toBe('Terapia em grupo');
    });

    it('"Terapia em grupo com {nome completo de quem conduz}"', () => {
      expect(activityName(therapy([psy('Marina Gomes')]))).toBe('Terapia em grupo com Marina Gomes');
      expect(activityName(therapy([psy('João Eduardo')]))).toBe('Terapia em grupo com João Eduardo');
      expect(activityName(therapy([psy('Maria José')]))).toBe('Terapia em grupo com Maria José');
    });

    it('com mais de um condutor, os nomes vêm ligados por "e"', () => {
      expect(activityName(therapy([psy('Marina Gomes'), psy('Jessica Rosa')]))).toBe('Terapia em grupo com Marina Gomes e Jessica Rosa');
      expect(activityName(therapy([psy('Marina Gomes'), psy('Jessica Rosa'), psy('Luzia Luzdalma')]))).toBe(
        'Terapia em grupo com Marina Gomes, Jessica Rosa e Luzia Luzdalma',
      );
      expect(leaderNames(therapy([psy('Marina Gomes'), psy('Jessica Rosa')]))).toBe('Marina Gomes e Jessica Rosa');
    });

    it('terapia antiga sem condutor gravado aparece só como "Terapia em grupo", sem erro', () => {
      expect(activityName(therapy([]))).toBe('Terapia em grupo');
      expect(activityName(therapy([psy('  ')]))).toBe('Terapia em grupo');
      const broken = { kind: 'group_therapy', title: 'Sobrecarga e autocuidado' } as unknown as Pick<Activity, 'kind' | 'title' | 'leaders'>;
      expect(activityName(broken)).toBe('Terapia em grupo');
      expect(leaderNames(broken)).toBe('');
    });

    it('o título temático antigo nunca aparece: o nome da terapia ignora o título gravado', () => {
      const old = { ...therapy([psy('Jessica Rosa')]), title: 'Sobrecarga e autocuidado' };
      expect(activityName(old)).toBe('Terapia em grupo com Jessica Rosa');
      expect(activityName(old)).not.toContain('Sobrecarga');
    });

    it('a capacitação continua com o título dela', () => {
      expect(activityName({ kind: 'training', title: 'Prevenção de quedas', leaders: [psy('Marina Gomes')] })).toBe('Prevenção de quedas');
    });
  });

  describe('linha de dia e hora (AC-R27-86)', () => {
    it('todos os encontros por vir no mesmo dia da semana e na mesma hora: "quartas às 16:00"', () => {
      const a = therapy([psy('Marina Gomes')], [meeting('2026-11-11', '16:00'), meeting('2026-11-25', '16:00'), meeting('2026-12-09', '16:00')]);
      expect(activityScheduleLine(a, NOW)).toBe('quartas às 16:00');
    });

    it('cada dia da semana tem o seu nome no plural', () => {
      const lineOf = (date: string): string | null => activityScheduleLine(therapy([], [meeting(date, '19:00')]), NOW);
      expect(['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14'].map(lineOf)).toEqual([
        'domingos às 19:00',
        'segundas às 19:00',
        'terças às 19:00',
        'quartas às 19:00',
        'quintas às 19:00',
        'sextas às 19:00',
        'sábados às 19:00',
      ]);
    });

    it('dias ou horas diferentes: a data e a hora do próximo encontro', () => {
      const days = therapy([], [meeting('2026-11-11', '16:00'), meeting('2026-11-19', '16:00')]);
      expect(activityScheduleLine(days, NOW)).toBe('11/11 às 16:00');
      const hours = therapy([], [meeting('2026-11-18', '17:00'), meeting('2026-11-11', '16:00')]);
      expect(activityScheduleLine(hours, NOW)).toBe('11/11 às 16:00');
    });

    it('só contam os encontros que ainda vão acontecer (os realizados e os que já passaram ficam de fora)', () => {
      const a = therapy([], [meeting('2026-10-20', '09:00', true), meeting('2026-11-03', '10:00'), meeting('2026-11-11', '16:00'), meeting('2026-11-25', '16:00')]);
      expect(upcomingMeetings(a, NOW).map((m) => m.startAt.slice(0, 10))).toEqual(['2026-11-11', '2026-11-25']);
      expect(activityScheduleLine(a, NOW)).toBe('quartas às 16:00');
    });

    it('sem encontro por vir, vale a conta sobre todos os encontros; sem encontro nenhum, não há linha', () => {
      const past = therapy([], [meeting('2026-10-07', '16:00', true), meeting('2026-10-21', '16:00', true)]);
      expect(activityScheduleLine(past, NOW)).toBe('quartas às 16:00');
      expect(activityScheduleLine(therapy([]), NOW)).toBeNull();
    });

    it('duas turmas da mesma pessoa ficam distinguíveis pela linha de dia e hora', () => {
      const one = therapy([psy('Isabelle Ramos')], [meeting('2026-11-09', '19:00'), meeting('2026-11-23', '19:00')]);
      const two = therapy([psy('Isabelle Ramos')], [meeting('2026-12-04', '19:00'), meeting('2026-12-11', '19:00')]);
      expect(activityName(one)).toBe(activityName(two));
      expect(activityFullLabel(one, NOW)).toBe('Terapia em grupo com Isabelle Ramos, segundas às 19:00');
      expect(activityFullLabel(two, NOW)).toBe('Terapia em grupo com Isabelle Ramos, sextas às 19:00');
    });

    it('a capacitação não ganha a linha no rótulo completo (ela tem título próprio)', () => {
      const training = { kind: 'training' as const, title: 'Primeiros socorros em casa', leaders: [], meetings: [meeting('2026-11-12', '19:00')] };
      expect(activityFullLabel(training, NOW)).toBe('Primeiros socorros em casa');
    });
  });

  describe('vagas (AC-R27-99 e 100)', () => {
    it('só a terapia em grupo tem limite de vagas', () => {
      expect(kindHasSeatLimit('group_therapy')).toBe(true);
      expect(kindHasSeatLimit('training')).toBe(false);
      expect(hasSeatLimit({ kind: 'group_therapy' })).toBe(true);
      expect(hasSeatLimit({ kind: 'training' })).toBe(false);
    });

    it('as vagas da terapia são as gravadas; a capacitação não tem limite, mesmo com número antigo gravado', () => {
      expect(seatLimitOf({ kind: 'group_therapy', capacity: 6 })).toBe(6);
      expect(seatLimitOf({ kind: 'training' })).toBeNull();
      expect(seatLimitOf({ kind: 'training', capacity: 10 })).toBeNull();
      expect(seatLimitOf({ kind: 'group_therapy' })).toBeNull();
    });
  });

  it('nenhum texto composto usa travessão, ponto de exclamação nem a palavra "tema"', () => {
    const a = therapy([psy('Marina Gomes')], [meeting('2026-11-11', '16:00'), meeting('2026-11-19', '18:00')]);
    const texts = [activityName(a), activityScheduleLine(a, NOW) ?? '', activityFullLabel(a, NOW)].join(' ');
    expect(texts).not.toMatch(/[\u2013\u2014!]/);
    expect(texts.toLowerCase()).not.toContain('tema');
  });
});
