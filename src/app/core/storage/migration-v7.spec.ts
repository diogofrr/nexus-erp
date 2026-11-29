import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { generateSeed } from '../seed/seed';
import { CrossTabBus, FakeStorage } from '../testing/test-helpers';
import { MIGRATION_V6_TO_V7, MIGRATION_V7_TO_V8, Migration, V7_TEAM_GROUPS } from './migrations';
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
  MIGRATION_V6_TO_V7.run(context(store, writes));
  return { store, writes };
}

const rowsOf = (store: Map<string, unknown>, name: string): Row[] => store.get(name) as Row[];
const leaderOf = (activity: Row): Row => (activity['leaders'] as Row[])[0];

const NEW_IDS: ReadonlySet<string> = new Set(V7_TEAM_GROUPS.map((g) => g.id));

/** Os encontros de quem abriu o aplicativo antes de 22/11/2026: condutores com os nomes antigos, sem as turmas novas. */
function oldActivities(): Row[] {
  const old = (id: string, name: string, crp: string): Row => ({ type: 'psychologist', id, name, professionalRegistration: crp });
  const meetings = (id: string, dates: string[], time: string): Row[] =>
    dates.map((date, k) => ({ id: `${id}_m${k + 1}`, startAt: `${date}T${time}:00-03:00`, endAt: `${date}T21:00:00-03:00`, done: false }));
  const group = (id: string, leader: Row, extra: Row): Row => ({
    id,
    createdAt: '2026-09-11T09:00:00-03:00',
    updatedAt: '2026-09-11T09:00:00-03:00',
    kind: 'group_therapy',
    title: 'Terapia em grupo',
    character: 'psychotherapy',
    leaders: [leader],
    minPlan: 'cuida',
    requiresEligibility: false,
    confidentialityText: 'Sigilo.',
    ...extra,
  });
  return [
    group('act_0001', old('psy_0001', 'Dr. Rafael Moreira', 'CRP-04/00102'), {
      mode: 'in_person',
      roomId: 'room_0001',
      capacity: 6,
      status: 'full',
      meetings: meetings('act_0001', ['2026-11-13', '2026-11-27'], '14:00'),
    }),
    {
      id: 'act_0002',
      kind: 'training',
      title: 'Prevenção de quedas',
      leaders: [{ type: 'provider', id: 'prv_01', name: 'Dra. Renata Sampaio (profissional parceira)' }],
      meetings: [],
      status: 'open',
    },
    group('act_0003', old('psy_0003', 'Dra. Letícia Amaral', 'CRP-04/00104'), { mode: 'in_person', roomId: 'room_0002', capacity: 8, status: 'in_progress', meetings: [] }),
    { id: 'act_0005', kind: 'training', title: 'Demência', leaders: [{ type: 'guest', name: 'Dr. Augusto Pedrosa (convidado)' }], meetings: [], status: 'finished' },
    group('act_0007', old('psy_0002', 'Dra. Beatriz Nogueira', 'CRP-04/00103'), { mode: 'online', capacity: 12, status: 'draft', meetings: [] }),
    group('act_0008', old('psy_0004', 'Dr. Tiago Brandão', 'CRP-04/00105'), {
      mode: 'online',
      capacity: 12,
      status: 'open',
      meetings: meetings('act_0008', ['2026-11-16', '2026-11-30', '2026-12-14'], '19:00'),
    }),
  ];
}

describe('migração v6 para v7: a terapia em grupo é conduzida pelos 7 psicólogos da equipe', () => {
  it('os condutores antigos recebem o nome e o CRP fictício certos; convidado e parceiro ficam como estão', () => {
    const { store, writes } = run({ activities: oldActivities() });
    expect(writes).toEqual(['activities']);
    const activities = rowsOf(store, 'activities');
    const byId = (id: string): Row => activities.find((a) => a['id'] === id) as Row;
    expect(leaderOf(byId('act_0001'))).toEqual({ type: 'psychologist', id: 'psy_0001', name: 'Jessica Rosa', professionalRegistration: 'CRP-04/00102 (fictício)' });
    expect(leaderOf(byId('act_0003'))['name']).toBe('Marina Gomes');
    expect(leaderOf(byId('act_0007'))['name']).toBe('Isabelle Ramos');
    expect(leaderOf(byId('act_0008'))['name']).toBe('Gustavo Medeiros');
    expect(leaderOf(byId('act_0002'))['name']).toBe('Dra. Renata Sampaio (profissional parceira)');
    expect(leaderOf(byId('act_0005'))['name']).toBe('Dr. Augusto Pedrosa (convidado)');
    // Nenhuma terapia em grupo fica com nome antigo.
    const therapyLeaders = activities.filter((a) => a['kind'] === 'group_therapy').map((a) => String(leaderOf(a)['name']));
    expect(therapyLeaders.some((name) => name.startsWith('Dr'))).toBe(false);
  });

  it('entram as turmas dos 4 que faltavam, on-line e abertas, com as datas contadas a partir da turma act_0008', () => {
    const { store } = run({ activities: oldActivities() });
    const added = rowsOf(store, 'activities').filter((a) => NEW_IDS.has(String(a['id'])));
    expect(added.map((a) => [a['id'], leaderOf(a)['name'], a['mode'], a['status'], a['capacity'], a['kind'], a['title']])).toEqual([
      ['act_0012', 'Isabelle Ramos', 'online', 'open', 12, 'group_therapy', 'Terapia em grupo'],
      ['act_0013', 'João Eduardo', 'online', 'open', 12, 'group_therapy', 'Terapia em grupo'],
      ['act_0014', 'Maria José', 'online', 'open', 12, 'group_therapy', 'Terapia em grupo'],
      ['act_0015', 'Luzia Luzdalma', 'online', 'open', 12, 'group_therapy', 'Terapia em grupo'],
    ]);
    expect(added[1]['meetings']).toEqual([
      { id: 'act_0013_m1', startAt: '2026-11-17T18:00:00-03:00', endAt: '2026-11-17T20:00:00-03:00', done: false },
      { id: 'act_0013_m2', startAt: '2026-12-01T18:00:00-03:00', endAt: '2026-12-01T20:00:00-03:00', done: false },
      { id: 'act_0013_m3', startAt: '2026-12-15T18:00:00-03:00', endAt: '2026-12-15T20:00:00-03:00', done: false },
    ]);
    expect((added[3]['meetings'] as Row[])[0]).toMatchObject({ startAt: '2026-11-14T20:00:00-03:00', endAt: '2026-11-14T22:00:00-03:00' });
    added.forEach((a) => expect(a['roomId']).toBeUndefined());
  });

  it('as turmas criadas são iguais às da semente: tirando as 4 da semente, a migração devolve as mesmas', () => {
    const seeded = generateSeed('2026-11-04').collections.activities as unknown as Row[];
    expect(seeded.filter((a) => NEW_IDS.has(String(a['id'])))).toHaveLength(4);
    const { store } = run({ activities: seeded.filter((a) => !NEW_IDS.has(String(a['id']))) });
    expect(rowsOf(store, 'activities')).toEqual(seeded);
  });

  it('nos dados da semente atual não muda nada, e pode rodar duas vezes', () => {
    const seeded = generateSeed('2026-11-04').collections.activities;
    expect(run({ activities: seeded }).writes).toEqual([]);
    const { store } = run({ activities: oldActivities() });
    const writes: string[] = [];
    MIGRATION_V6_TO_V7.run(context(store, writes));
    expect(writes).toEqual([]);
  });

  it('coleção ausente ou estragada fica como está; sem a turma act_0008 só os nomes mudam', () => {
    expect(run({}).writes).toEqual([]);
    expect(run({ activities: 'x' }).writes).toEqual([]);
    expect(run({ activities: [] }).writes).toEqual([]);
    expect(run({ activities: [{ id: 'a2', kind: 'group_therapy' }] }).writes).toEqual([]);
    const { store } = run({ activities: oldActivities().filter((a) => a['id'] !== 'act_0008') });
    const activities = rowsOf(store, 'activities');
    expect(activities).toHaveLength(5);
    expect(leaderOf(activities[0])['name']).toBe('Jessica Rosa');
  });

  it('v8: dados marcados como v7 mas com a correção desfeita (nomes antigos de volta) são corrigidos de novo', () => {
    const store = new Map<string, unknown>([['activities', oldActivities()]]);
    const writes: string[] = [];
    MIGRATION_V7_TO_V8.run(context(store, writes));
    const therapy = rowsOf(store, 'activities').filter((a) => a['kind'] === 'group_therapy');
    expect(therapy.map((a) => leaderOf(a)['name'])).toEqual([
      'Jessica Rosa',
      'Marina Gomes',
      'Isabelle Ramos',
      'Gustavo Medeiros',
      'Isabelle Ramos',
      'João Eduardo',
      'Maria José',
      'Luzia Luzdalma',
    ]);
    expect(therapy.every((a) => a['character'] === 'psychotherapy')).toBe(true);
    // Na semente atual não muda nada, e rodar de novo também não.
    const seed = generateSeed('2026-11-04').collections as unknown as Record<string, unknown>;
    const again: string[] = [];
    MIGRATION_V7_TO_V8.run(context(new Map<string, unknown>(Object.entries(seed)), again));
    MIGRATION_V7_TO_V8.run(context(store, again));
    expect(again).toEqual([]);
  });

  it('dados guardados na v6 sobem para a v8 na inicialização', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCAL_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: SESSION_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: CROSS_TAB_SUBSCRIBE, useValue: new CrossTabBus().subscribe },
      ],
    });
    const service = TestBed.inject(StorageService);
    service.writeLocal('schema-version', '6');
    service.writeLocal('activities', oldActivities());
    expect(service.ensureSchema()).toBe(true);
    expect(service.storedSchemaVersion()).toBe('8');
    const therapy = service.readLocal<Row[]>('activities', []).filter((a) => a['kind'] === 'group_therapy');
    expect(therapy.map((a) => leaderOf(a)['name'])).toEqual([
      'Jessica Rosa',
      'Marina Gomes',
      'Isabelle Ramos',
      'Gustavo Medeiros',
      'Isabelle Ramos',
      'João Eduardo',
      'Maria José',
      'Luzia Luzdalma',
    ]);
  });
});
