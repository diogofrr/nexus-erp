import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PSYCHOLOGIST } from '../seed/refs';
import { generateSeed } from '../seed/seed';
import { CrossTabBus, FakeStorage } from '../testing/test-helpers';
import { MIGRATION_V5_TO_V6, Migration, V6_PSYCHOLOGY_TEAM } from './migrations';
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
  MIGRATION_V5_TO_V6.run(context(store, writes));
  return { store, writes };
}

const rowsOf = (store: Map<string, unknown>, name: string): Row[] => store.get(name) as Row[];

const TEAM_NAMES = ['Jessica Rosa', 'Isabelle Ramos', 'Marina Gomes', 'Gustavo Medeiros', 'João Eduardo', 'Maria José', 'Luzia Luzdalma'];

const OLD_AT = '2025-11-04T08:00:00-03:00';

/** Os dados de quem abriu o aplicativo antes de 22/11/2026: a equipe antiga, de 4 nomes inventados. */
function oldData(): Record<string, unknown> {
  const psy = (id: string, userId: string, displayName: string, crp: string, weeklyAvailableHours: number): Row => ({
    id,
    createdAt: OLD_AT,
    updatedAt: OLD_AT,
    userId,
    displayName,
    crp,
    crpStatus: 'active',
    isTechnicalLead: false,
    weeklyAvailableHours,
  });
  const user = (id: string, displayName: string, email: string, role: string, extra: Row = {}): Row => ({
    id,
    createdAt: OLD_AT,
    updatedAt: OLD_AT,
    displayName,
    email,
    role,
    active: true,
    requiresTwoFactor: true,
    demoDescription: 'Texto antigo.',
    ...extra,
  });
  return {
    psychologists: [
      psy('psy_0001', 'u3', 'Dr. Rafael Moreira', 'CRP-04/00102', 40),
      psy('psy_0002', 'u4', 'Dra. Beatriz Nogueira', 'CRP-04/00103', 40),
      psy('psy_0003', 'u5', 'Dra. Letícia Amaral', 'CRP-04/00104', 40),
      psy('psy_0004', 'u6', 'Dr. Tiago Brandão', 'CRP-04/00105', 20),
    ],
    users: [
      user('u1', 'Helena Prado Vasconcelos', 'helena.vasconcelos@exemplo.com.br', 'partner'),
      user('u2', 'Dra. Cecília Montenegro', 'cecilia.montenegro@exemplo.com.br', 'technical_lead'),
      user('u3', 'Dr. Rafael Moreira', 'rafael.moreira@exemplo.com.br', 'psychologist', { psychologistId: 'psy_0001' }),
      user('u4', 'Dra. Beatriz Nogueira', 'beatriz.nogueira@exemplo.com.br', 'psychologist', { psychologistId: 'psy_0002' }),
      user('u5', 'Dra. Letícia Amaral', 'leticia.amaral@exemplo.com.br', 'psychologist', { psychologistId: 'psy_0003' }),
      user('u6', 'Dr. Tiago Brandão', 'tiago.brandao@exemplo.com.br', 'psychologist', { psychologistId: 'psy_0004' }),
      user('u7', 'Camila Duarte', 'camila.duarte@exemplo.com.br', 'support'),
      user('u8', 'Wesley Lacerda', 'wesley.lacerda@exemplo.com.br', 'support'),
    ],
  };
}

describe('migração v5 para v6: a equipe de psicologia são os 7 integrantes do grupo', () => {
  it('a equipe copiada para a migração é a mesma da semente', () => {
    expect(V6_PSYCHOLOGY_TEAM.map((m) => m.name)).toEqual(TEAM_NAMES);
    expect(V6_PSYCHOLOGY_TEAM.map((m) => ({ id: m.id, userId: m.userId, name: m.name, crp: m.crp }))).toEqual(Object.values(PSYCHOLOGIST));
  });

  it('os dados antigos (4 nomes inventados) passam a ter os 7 nomes, nos mesmos ids', () => {
    const { store, writes } = run(oldData());
    expect([...writes].sort()).toEqual(['psychologists', 'users']);
    const psychologists = rowsOf(store, 'psychologists');
    expect(psychologists.map((p) => [p['id'], p['displayName'], p['userId']])).toEqual([
      ['psy_0001', 'Jessica Rosa', 'u3'],
      ['psy_0002', 'Isabelle Ramos', 'u4'],
      ['psy_0003', 'Marina Gomes', 'u5'],
      ['psy_0004', 'Gustavo Medeiros', 'u6'],
      ['psy_0005', 'João Eduardo', 'u13'],
      ['psy_0006', 'Maria José', 'u14'],
      ['psy_0007', 'Luzia Luzdalma', 'u15'],
    ]);
    // Os 3 que entram vêm com CRP ativo e horas de agenda, para a agenda recorrente abrir horário para eles.
    psychologists.slice(4).forEach((p) => {
      expect(p['crpStatus']).toBe('active');
      expect(p['weeklyAvailableHours']).toBe(20);
      expect(p['createdAt']).toBe(OLD_AT);
    });
    // Nenhum nome antigo, nenhum "Dr." nem "Dra." na equipe.
    expect(psychologists.some((p) => String(p['displayName']).startsWith('Dr'))).toBe(false);

    const team = rowsOf(store, 'users').filter((u) => u['role'] === 'psychologist');
    expect(team.map((u) => [u['id'], u['displayName'], u['psychologistId']])).toEqual([
      ['u3', 'Jessica Rosa', 'psy_0001'],
      ['u4', 'Isabelle Ramos', 'psy_0002'],
      ['u5', 'Marina Gomes', 'psy_0003'],
      ['u6', 'Gustavo Medeiros', 'psy_0004'],
      ['u13', 'João Eduardo', 'psy_0005'],
      ['u14', 'Maria José', 'psy_0006'],
      ['u15', 'Luzia Luzdalma', 'psy_0007'],
    ]);
    expect(team.every((u) => String(u['email']).endsWith('@exemplo.com.br'))).toBe(true);
    expect(team.every((u) => u['demoDescription'] !== 'Texto antigo.')).toBe(true);
    // Quem não é da psicologia fica igual.
    const users = rowsOf(store, 'users');
    expect(users.find((u) => u['id'] === 'u2')?.['displayName']).toBe('Dra. Cecília Montenegro');
    expect(users.find((u) => u['id'] === 'u7')?.['displayName']).toBe('Camila Duarte');
  });

  it('pode rodar duas vezes: a segunda não escreve nada', () => {
    const { store } = run(oldData());
    const writes: string[] = [];
    MIGRATION_V5_TO_V6.run(context(store, writes));
    expect(writes).toEqual([]);
    expect(rowsOf(store, 'psychologists')).toHaveLength(7);
  });

  it('nos dados da semente atual não muda nada', () => {
    const seed = generateSeed('2026-11-04');
    const { writes } = run({ psychologists: seed.collections.psychologists, users: seed.collections.users });
    expect(writes).toEqual([]);
  });

  it('a pessoa de exemplo cg_0024 passa a se chamar Nilze Campos; quem já mudou o nome fica como está', () => {
    const { store, writes } = run({
      caregivers: [
        { id: 'cg_0001', fullName: 'Ana Paula Ferraz', email: 'ana.paula.ferraz@exemplo.com.br' },
        { id: 'cg_0024', fullName: 'Lourdes Campos', email: 'lourdes.campos@exemplo.com.br', code: 'CUI-0024' },
      ],
    });
    expect(writes).toEqual(['caregivers']);
    expect(rowsOf(store, 'caregivers')).toEqual([
      { id: 'cg_0001', fullName: 'Ana Paula Ferraz', email: 'ana.paula.ferraz@exemplo.com.br' },
      { id: 'cg_0024', fullName: 'Nilze Campos', email: 'nilze.campos@exemplo.com.br', code: 'CUI-0024' },
    ]);
    expect(run({ caregivers: [{ id: 'cg_0024', fullName: 'Outro Nome', email: 'outro@exemplo.com.br' }] }).writes).toEqual([]);
    const seeded = generateSeed('2026-11-04').collections.caregivers;
    expect(seeded.find((c) => c.id === 'cg_0024')).toMatchObject({ fullName: 'Nilze Campos', email: 'nilze.campos@exemplo.com.br' });
    expect(run({ caregivers: seeded }).writes).toEqual([]);
  });

  it('coleção ausente, vazia ou estragada fica como está', () => {
    expect(run({}).writes).toEqual([]);
    expect(run({ psychologists: [], users: [] }).writes).toEqual([]);
    expect(run({ psychologists: 'x', users: null }).writes).toEqual([]);
  });

  it('dados guardados na v5 sobem para a v6 na inicialização', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCAL_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: SESSION_STORAGE_BACKEND, useValue: new FakeStorage() },
        { provide: CROSS_TAB_SUBSCRIBE, useValue: new CrossTabBus().subscribe },
      ],
    });
    const service = TestBed.inject(StorageService);
    service.writeLocal('schema-version', '5');
    Object.entries(oldData()).forEach(([name, value]) => service.writeLocal(name, value));
    expect(service.ensureSchema()).toBe(true);
    expect(service.storedSchemaVersion()).toBe('7');
    expect(service.readLocal<Row[]>('psychologists', []).map((p) => p['displayName'])).toEqual(TEAM_NAMES);
  });
});
