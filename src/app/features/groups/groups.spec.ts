import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GroupMembershipService } from '../../core/groups/group-membership.service';
import { BootedApp, bootApp, settle } from '../../layout/testing';
import { DraftService } from '../../shared/ui/forms/draft.service';
import { typeInto } from '../../shared/ui/testing/dom';
import { Activity } from '../../core/models';
import { ActivityForm, GroupsService } from './state/groups.service';

const click = (el: Element | null | undefined): void => {
  if (!el) {
    throw new Error('elemento não encontrado');
  }
  (el as HTMLElement).click();
};

const FORBIDDEN_WORDS = /diagnóstico|eficácia|paciente|guerreira|anjo|[\u2013\u2014]/i;
const q = (app: BootedApp, selector: string) => app.root.querySelector<HTMLElement>(selector);
const text = (app: BootedApp, selector = 'main'): string => q(app, selector)?.textContent?.replace(/\s+/g, ' ') ?? '';
const dialog = (app: BootedApp): HTMLDialogElement => app.root.querySelector('app-dialog-host dialog') as HTMLDialogElement;

const accepted = { contractAccepted: true } as const;

/** Copia uma atividade do seed (sem id nem carimbos) com alterações, para montar cenários. */
function cloneActivity(app: BootedApp, id: string, overrides: Partial<Activity> = {}): Activity {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = app.db.activities.require(id);
  return app.db.activities.create({ ...rest, ...overrides });
}

function therapyForm(svc: GroupsService, overrides: Partial<ActivityForm> = {}): ActivityForm {
  return {
    ...svc.emptyForm(),
    kind: 'group_therapy',
    // Título e tema vão de propósito: a terapia em grupo não tem tema e o serviço ignora os dois (AC-R27-90).
    title: 'Terapia em grupo sobre rotina e descanso',
    theme: 'emotional_health',
    leaderType: 'psychologist',
    leaderId: 'psy_0003',
    mode: 'online',
    capacity: 6,
    meetings: [{ date: '2026-11-20', start: '18:00', end: '19:30' }],
    ...overrides,
  };
}

describe('M07 programação (SCR-M07-01, AC-M07-11, AC-M07-04)', () => {
  it('lista os 13 encontros da seed (docs/20, sem roda de conversa) com caráter e vagas; a turma de terapia lotada mostra a lista de espera', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos' });
    const rows = Array.from(app.root.querySelectorAll('app-data-table tbody tr, app-data-table .table tbody tr'));
    expect(rows.length).toBe(13);
    const content = rows.map((r) => r.textContent?.replace(/\s+/g, ' ') ?? '');
    // AC-R27-91: a terapia em grupo aparece pelo nome composto e pela linha de dia e hora (ela não tem tema).
    const g1 = content.find((c) => c.includes('Terapia em grupo com Jessica Rosa')) ?? '';
    expect(g1).toContain('sábados às 14:00');
    expect(g1).toContain('Lotada');
    expect(g1).toContain('Lotado: 6 de 6, 2 na lista de espera');
    expect(g1).toContain('Psicoterapia');
    const g3 = content.find((c) => c.includes('Terapia em grupo com Marina Gomes')) ?? '';
    expect(g3).toContain('quartas às 16:00');
    expect(g3).toContain('Psicoterapia');
    expect(g3).toContain('Em andamento');
    // As duas turmas da Isabelle Ramos ficam distinguíveis pela linha de dia e hora.
    const isabelle = content.filter((c) => c.includes('Terapia em grupo com Isabelle Ramos'));
    expect(isabelle).toHaveLength(2);
    expect(isabelle.some((c) => c.includes('segundas às 19:00'))).toBe(true);
    expect(isabelle.some((c) => c.includes('sextas às 19:00'))).toBe(true);
    // AC-R27-84 e 89: nenhum título temático nem tema de terapia em tela.
    ['Sobrecarga e autocuidado', 'Lidar com as perdas', 'Prevenção de conflitos familiares', 'Organização da rotina', 'Saúde emocional', 'Sobrecarga do cuidador'].forEach(
      (old) => expect(text(app)).not.toContain(old),
    );
    // AC-R27-102: a capacitação mostra só os inscritos, sem vagas, sem "Lotado" e sem lista de espera.
    const g10 = content.find((c) => c.includes('Higiene e banho no leito')) ?? '';
    expect(g10).toContain('12 inscritos');
    expect(g10).toContain('Aberta');
    expect(g10).not.toMatch(/vagas|Lotad|lista de espera/);
    const g9 = content.find((c) => c.includes('Primeiros socorros em casa')) ?? '';
    expect(g9).toContain('2 inscritos');
    expect(g9).toContain('Primeiros socorros');
    expect(text(app)).not.toMatch(FORBIDDEN_WORDS);
  });

  it('AC-R27-91: o filtro de tema lista só os temas de capacitação e, aplicado, mostra só capacitações', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos' });
    const options = Array.from((q(app, '[data-role="theme-filter"]') as HTMLSelectElement).querySelectorAll('option')).map((o) => o.textContent?.trim());
    expect(options).toEqual([
      'Todos os temas',
      'Primeiros socorros',
      'Higiene e banho no leito',
      'Prevenção de quedas',
      'Administração segura de medicamentos',
      'Alimentação e prevenção de engasgo',
      'Comunicação com pessoas com demência',
    ]);
    expect((q(app, '[data-role="theme-filter"]') as HTMLSelectElement).querySelector('optgroup')).toBeNull();
    await app.router.navigateByUrl('/app/grupos?tema=fall_prevention');
    await settle(app.fixture);
    const filtered = text(app, 'app-data-table');
    expect(filtered).toContain('Prevenção de quedas');
    expect(filtered).not.toContain('Terapia em grupo com');
    expect(filtered).not.toContain('Primeiros socorros em casa');
    // Um tema antigo de terapia no endereço não mostra terapia nenhuma.
    await app.router.navigateByUrl('/app/grupos?tema=caregiver_burden');
    await settle(app.fixture);
    expect(text(app, 'app-data-table')).not.toContain('Terapia em grupo com');
  });

  it('atividade cancelada e rascunho existem e aparecem nos filtros (AC-M07-11)', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos?estado=cancelled' });
    expect(text(app, 'app-data-table')).toContain('Administração segura de medicamentos');
    expect(text(app, 'app-data-table')).not.toContain('Terapia em grupo com Jessica Rosa');
    await app.router.navigateByUrl('/app/grupos?estado=draft');
    await settle(app.fixture);
    expect(text(app, 'app-data-table')).toContain('Terapia em grupo com Isabelle Ramos');
    await app.router.navigateByUrl('/app/grupos?visao=calendario');
    await settle(app.fixture);
    expect(q(app, '[data-role="month-label"]')).toBeTruthy();
  });

  it('o psicólogo vê por padrão os grupos que conduz; o atendimento não cria nem abre os indicadores', async () => {
    const jessica = await bootApp({ userId: 'u3', url: '/app/grupos' });
    expect(text(jessica, 'app-data-table')).toContain('Terapia em grupo com Jessica Rosa');
    expect(text(jessica, 'app-data-table')).not.toContain('Terapia em grupo com Marina Gomes');
    expect(q(jessica, '[data-role="new-activity"]')).toBeTruthy();
    TestBed.resetTestingModule();
    const support = await bootApp({ userId: 'u7', url: '/app/grupos' });
    expect(q(support, '[data-role="new-activity"]')).toBeNull();
    expect(q(support, '[data-role="indicators-link"]')).toBeNull();
    for (const url of ['/app/grupos/novo', '/app/grupos/indicadores', '/app/grupos/act_0001/presenca']) {
      await support.router.navigateByUrl(url);
      await settle(support.fixture);
      expect(support.router.url, url).toBe('/403');
    }
  });
});

describe('M07 inscrição por plano (F11, AC-M07-01 a 05)', () => {
  it('Essencial na terapia em grupo é bloqueado com a explicação "planos Cuida e Sustenta" (AC-M07-01, docs/20)', async () => {
    const app = await bootApp({ userId: 'u7', url: '/app/grupos/act_0008' });
    const svc = TestBed.inject(GroupsService);
    const checks = svc.checksFor(app.db.activities.require('act_0008'), { caregiverId: 'cg_0006' });
    const plan = checks.find((c) => c.id === 'plan');
    expect(plan?.state).toBe('fail');
    expect(plan?.text).toContain('Cuida e Sustenta');
    const result = svc.enroll({ activityId: 'act_0008', caregiverId: 'cg_0006', ...accepted });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.errors.some((e) => e.message.includes('Cuida e Sustenta'))).toBe(true);
    expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0008' && e.caregiverId === 'cg_0006')).toBe(0);
    // Pela tela: o diálogo mostra todas as checagens de uma vez e o botão diz o motivo.
    click(q(app, '[data-role="enroll"]'));
    await settle(app.fixture);
    const search = app.root.querySelector('app-enroll-drawer input[type="search"]') as HTMLInputElement;
    search.value = 'CUI-0006';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(app.fixture);
    const select = app.root.querySelector('app-enroll-drawer [data-role="enroll-select"]') as HTMLSelectElement;
    select.value = 'cg_0006';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(app.fixture);
    const drawer = app.root.querySelector('app-enroll-drawer dialog') as HTMLDialogElement;
    expect(drawer.textContent).toContain('Cuida e Sustenta');
    expect(drawer.querySelector('[data-role="enroll-submit"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(drawer.querySelector('[data-role="why-disabled"]')?.textContent).toContain('Cuida e Sustenta');
  });

  it('Cuida e Sustenta entram; sem o aceite do sigilo a inscrição não conclui; o aceite grava data e hora (AC-M07-02)', async () => {
    const app = await bootApp({ userId: 'u7', url: '/app/grupos/act_0009' });
    const svc = TestBed.inject(GroupsService);
    const refused = svc.enroll({ activityId: 'act_0009', caregiverId: 'cg_0001', contractAccepted: false });
    expect(refused.ok).toBe(false);
    expect(refused.ok === false && refused.errors.some((e) => e.field === 'contract')).toBe(true);
    const ok = svc.enroll({ activityId: 'act_0009', caregiverId: 'cg_0001', ...accepted });
    expect(ok.ok && ok.value.enrollment.status).toBe('enrolled');
    expect(ok.ok && ok.value.enrollment.confidentialityAcceptedAt).toBe('2026-11-04T12:00:00-03:00');
    // Sustenta também (C17, Sustenta).
    expect(svc.enroll({ activityId: 'act_0009', caregiverId: 'cg_0017', ...accepted }).ok).toBe(true);
    // Duplicada não entra de novo.
    expect(svc.enroll({ activityId: 'act_0009', caregiverId: 'cg_0001', ...accepted }).ok).toBe(false);
    // O sigilo aparece no detalhe, com o carimbo.
    await app.router.navigateByUrl('/app/grupos/act_0009');
    await settle(app.fixture);
    expect(text(app, '[data-role="enrolled"]')).toContain('04/11/2026 12:00');
  });

  it('nenhum encontro aceita participante externo; o Livre entra na capacitação, sempre avulsa (AC-M07-03, sem roda de conversa)', async () => {
    const app = await bootApp({ userId: 'u7', url: '/app/grupos/act_0009' });
    const svc = TestBed.inject(GroupsService);
    const before = app.db.activityEnrollments.count((e) => e.activityId === 'act_0009');
    // João (Livre): a capacitação não está incluída no plano, então entra avulsa pelo valor dela (pagamento simulado).
    const plan = svc.checksFor(app.db.activities.require('act_0009'), { caregiverId: 'cg_0003' }).find((c) => c.id === 'plan');
    expect(plan?.text).toContain('avulsa, R$ 45,00 (valor desta capacitação, pagamento simulado).');
    const livre = svc.enroll({ activityId: 'act_0009', caregiverId: 'cg_0003', ...accepted });
    expect(livre.ok && livre.value.enrollment).toMatchObject({ caregiverId: 'cg_0003', paid: true, includedInPlan: false, priceCents: 4500 });
    // A G2 tem 2 encontros em novembro e custa R$ 95,00 a capacitação inteira.
    const extra = svc.enroll({ activityId: 'act_0002', caregiverId: 'cg_0003', ...accepted });
    expect(extra.ok && extra.value.enrollment).toMatchObject({ caregiverId: 'cg_0003', paid: true, includedInPlan: false, priceCents: 9500 });
    // Participante externo não entra em nenhum tipo de encontro, nem com e-mail válido.
    const visitor = { name: 'Visitante Teste', email: 'visitante@exemplo.com.br' };
    ['act_0009', 'act_0008', 'act_0002'].forEach((id) => {
      const result = svc.enroll({ activityId: id, external: visitor, ...accepted });
      expect(result.ok, id).toBe(false);
      expect(
        result.ok === false && result.errors.some((e) => e.field === 'plan' && e.message.includes('não aceitam participante externo')),
        id,
      ).toBe(true);
      const plan = svc.checksFor(app.db.activities.require(id), { external: true }).find((c) => c.id === 'plan');
      expect(plan?.state, id).toBe('fail');
    });
    expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0009')).toBe(before + 1);
    // A seed não tem participante externo e a gaveta de inscrição não oferece essa opção.
    expect(app.db.activityEnrollments.count((e) => !!e.external)).toBe(0);
    click(q(app, '[data-role="enroll"]'));
    await settle(app.fixture);
    const drawer = app.root.querySelector('app-enroll-drawer dialog') as HTMLDialogElement;
    expect(drawer.textContent).not.toContain('Participante externo');
    expect(drawer.querySelector('app-radio-group')).toBeNull();
  });

  it('o grupo lotado tem 6 inscritos e 2 na fila; cancelar promove o primeiro e o estado acompanha as vagas (AC-M07-04)', async () => {
    const app = await bootApp({ userId: 'u3', url: '/app/grupos/act_0001' });
    const svc = TestBed.inject(GroupsService);
    const membership = TestBed.inject(GroupMembershipService);
    expect(app.db.activities.get('act_0001')?.status).toBe('full');
    expect(membership.seatsTaken('act_0001')).toBe(6);
    expect(membership.waitlist('act_0001').map((e) => e.caregiverId)).toEqual(['cg_0024', 'cg_0027']);
    expect(q(app, '[data-role="enroll"]')?.textContent).toContain('Entrar na lista de espera');
    expect(text(app)).toContain('Lotado: 6 de 6, 2 na lista de espera');
    const enrollment = (cg: string) =>
      app.db.activityEnrollments.require(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === cg)?.id ?? '');
    // O diálogo diz quem será promovida.
    click(q(app, '[data-enrollment="' + enrollment('cg_0001').id + '"] [data-role="cancel-enrollment"]'));
    await settle(app.fixture);
    expect(dialog(app).textContent).toContain('Lourdes Campos');
    expect(dialog(app).textContent).toContain('será promovida');
    click(dialog(app).querySelector('[data-role="confirm"]'));
    await settle(app.fixture);
    expect(enrollment('cg_0001').status).toBe('cancelled');
    expect(enrollment('cg_0024').status).toBe('enrolled');
    expect(enrollment('cg_0027').waitlistPosition).toBe(1);
    expect(app.db.activities.get('act_0001')?.status).toBe('full');
    expect(svc.cancelEnrollment(enrollment('cg_0008').id).ok).toBe(true);
    expect(enrollment('cg_0027').status).toBe('enrolled');
    expect(app.db.activities.get('act_0001')?.status).toBe('full');
    expect(svc.cancelEnrollment(enrollment('cg_0009').id).ok).toBe(true);
    expect(app.db.activities.get('act_0001')?.status).toBe('open');
  });

  it('terapia em grupo: selo de psicoterapia; só Cuida e Sustenta entram, sem exigir a indicação do psicólogo (AC-M07-05, docs/20)', async () => {
    const partner = await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    const svc = TestBed.inject(GroupsService);
    const created = svc.save(therapyForm(svc), true);
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    const id = created.value.id;
    expect(created.value.character).toBe('psychotherapy');
    expect(created.value.requiresEligibility).toBe(false);
    expect(created.value.minPlan).toBe('cuida');
    expect(created.value.status).toBe('open');
    await partner.router.navigateByUrl(`/app/grupos/${id}`);
    await settle(partner.fixture);
    expect(q(partner, '[data-role="character"]')?.textContent).toContain('Psicoterapia');
    // O atendimento: o Essencial é recusado pelo plano; a indicação não é exigida.
    TestBed.resetTestingModule();
    const support = await bootApp({ userId: 'u7', url: '/app/grupos/act_0003' });
    const svcSupport = TestBed.inject(GroupsService);
    const therapyId = cloneActivity(support, 'act_0003', { status: 'open', meetings: [] }).id;
    expect(svcSupport.enroll({ activityId: therapyId, caregiverId: 'cg_0006', ...accepted, eligible: true }).ok).toBe(false);
    expect(svcSupport.checksFor(support.db.activities.require(therapyId), { caregiverId: 'cg_0021' }).find((c) => c.id === 'eligibility')).toMatchObject({
      state: 'na',
      text: 'Não é exigida: a terapia em grupo vale para os planos Cuida e Sustenta.',
    });
    const sustenta = svcSupport.enroll({ activityId: therapyId, caregiverId: 'cg_0021', ...accepted });
    expect(sustenta.ok && sustenta.value.enrollment.eligibleForGroupTherapy).toBeUndefined();
    // Marina (da equipe de psicologia, responsável pelo caso de C11, Sustenta) pode registrar a indicação; ela fica gravada.
    TestBed.resetTestingModule();
    const marina = await bootApp({ userId: 'u5', url: '/app/grupos/act_0003' });
    const svcMarina = TestBed.inject(GroupsService);
    const therapy = cloneActivity(marina, 'act_0003', { status: 'open', meetings: [] });
    const marked = svcMarina.enroll({ activityId: therapy.id, caregiverId: 'cg_0011', ...accepted, eligible: true });
    expect(marked.ok && marked.value.enrollment.eligibleForGroupTherapy).toBe(true);
    expect(svcMarina.enroll({ activityId: therapy.id, caregiverId: 'cg_0007', ...accepted, eligible: true }).ok).toBe(false);
  });
});

describe('M07 nova atividade (SCR-M07-02, AC-M07-06, AC-M07-10)', () => {
  it('presencial em sala com 3 dos 4 itens de acessibilidade é bloqueado; a sala completa passa (AC-M07-06)', async () => {
    await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    const svc = TestBed.inject(GroupsService);
    const base: ActivityForm = {
      ...svc.emptyForm(),
      kind: 'group_therapy',
      title: 'Grupo de autocuidado às quartas',
      theme: 'self_care',
      leaderType: 'psychologist',
      leaderId: 'psy_0002',
      mode: 'in_person',
      capacity: 10,
      meetings: [{ date: '2026-11-25', start: '19:00', end: '20:30' }],
    };
    const blocked = svc.save({ ...base, roomId: 'room_0003' }, true);
    expect(blocked.ok).toBe(false);
    expect(blocked.ok === false && blocked.errors.find((e) => e.field === 'room')?.message).toContain('Falta sanitário adaptado');
    expect(svc.save({ ...base, roomId: '' }, true).ok).toBe(false);
    const ok = svc.save({ ...base, roomId: 'room_0001' }, true);
    expect(ok.ok && ok.value.roomId).toBe('room_0001');
    expect(ok.ok && ok.value.meetings[0]?.id).toMatch(/^act_\d{4}_m1$/);
    expect(ok.ok && ok.value.minPlan).toBe('cuida');
  });

  it('só os 6 temas de capacitação são oferecidos e aceitos; a terapia em grupo não tem título, tema nem deixa de ter vagas (AC-M07-10, AC-R27-90 e 101)', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    const svc = TestBed.inject(GroupsService);
    // Sem tipo escolhido, título, tema e vagas ainda não existem.
    expect(q(app, '[data-role="theme"]')).toBeNull();
    expect(q(app, '[data-role="title"]')).toBeNull();
    expect(q(app, '[data-role="capacity"]')).toBeNull();
    // Capacitação: título e tema; sem vagas.
    click(app.root.querySelectorAll<HTMLElement>('app-radio-group input[type="radio"]')[0]);
    await settle(app.fixture);
    const theme = q(app, '[data-role="theme"]') as HTMLSelectElement;
    expect(theme.querySelectorAll('option').length).toBe(1 + 6);
    expect(q(app, '[data-role="title"]')).toBeTruthy();
    expect(q(app, '[data-role="capacity"]')).toBeNull();
    expect(text(app, '[data-role="activity-form"]')).not.toContain('Vagas');
    // Terapia em grupo: sem título e sem tema; com vagas (padrão 12) e o nome composto na pré-visualização.
    click(app.root.querySelectorAll<HTMLElement>('app-radio-group input[type="radio"]')[1]);
    await settle(app.fixture);
    expect(q(app, '[data-role="theme"]')).toBeNull();
    expect(q(app, '[data-role="title"]')).toBeNull();
    expect(text(app, '[data-role="activity-form"]')).not.toMatch(/Tema|Título/);
    expect((q(app, '[data-role="capacity"]') as HTMLInputElement).value).toBe('12');
    expect(text(app, '[data-role="preview-name"]')).toContain('Terapia em grupo');
    // O serviço ignora título e tema enviados para terapia e grava o título fixo, sem tema.
    const forged = svc.save(therapyForm(svc, { title: 'Sobrecarga e autocuidado', theme: 'caregiver_burden' }), false);
    expect(forged.ok).toBe(true);
    expect(forged.ok && forged.value.title).toBe('Terapia em grupo');
    expect(forged.ok && forged.value.theme).toBeUndefined();
    expect(forged.ok && forged.value.capacity).toBe(6);
    expect(svc.save(therapyForm(svc, { title: '', theme: '' }), false).ok).toBe(true);
    // Vagas da terapia: obrigatórias, de 1 a 60.
    [null, 0, 61, 2.5].forEach((capacity) => {
      const result = svc.save(therapyForm(svc, { capacity }), false);
      expect(result.ok === false && result.errors.some((e) => e.field === 'capacity'), String(capacity)).toBe(true);
    });
    const form: ActivityForm = {
      ...svc.emptyForm(),
      kind: 'training',
      title: 'Capacitação de apoio na rotina',
      theme: 'self_care',
      leaderType: 'guest',
      guestName: 'Convidado Exemplo',
      mode: 'online',
      capacity: 12,
      priceCents: 5000,
      meetings: [{ date: '2026-12-02', start: '19:00', end: '20:00' }],
    };
    const wrong = svc.save(form, false);
    expect(wrong.ok).toBe(false);
    expect(wrong.ok === false && wrong.errors.some((e) => e.field === 'theme')).toBe(true);
    const right = svc.save({ ...form, theme: 'first_aid' }, false);
    expect(right.ok && right.value.status).toBe('draft');
    // A capacitação não guarda vagas, venha o que vier no formulário (AC-R27-99).
    expect(right.ok && right.value.capacity).toBeUndefined();
    expect(right.ok && right.value.theme).toBe('first_aid');
    expect(svc.save({ ...form, theme: 'first_aid', capacity: null }, false).ok).toBe(true);
    expect(svc.save({ ...form, theme: 'first_aid', title: '' }, false).ok).toBe(false);
    // Editar uma capacitação antiga não mostra vagas; a terapia mostra as dela.
    if (right.ok) {
      expect(svc.formOf(right.value)).toMatchObject({ kind: 'training', title: 'Capacitação de apoio na rotina', theme: 'first_aid' });
      await app.router.navigateByUrl(`/app/grupos/${right.value.id}/editar`);
      await settle(app.fixture);
      expect(q(app, '[data-role="capacity"]')).toBeNull();
      expect((q(app, '[data-role="title"]') as HTMLInputElement).value).toBe('Capacitação de apoio na rotina');
    }
    expect(svc.formOf(app.db.activities.require('act_0001'))).toMatchObject({ kind: 'group_therapy', title: '', theme: '', capacity: 6 });
  });

  it('o valor da capacitação avulsa: o campo aparece só na capacitação, é obrigatório, grava priceCents e o detalhe mostra o valor', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    const svc = TestBed.inject(GroupsService);
    const radios = () => app.root.querySelectorAll<HTMLElement>('app-radio-group input[type="radio"]');
    const priceInput = () => q(app, '[data-role="price"]') as HTMLInputElement | null;
    // Sem tipo e na terapia em grupo, nada de valor; na capacitação, o campo aparece com o rótulo.
    expect(priceInput()).toBeNull();
    click(radios()[1]);
    await settle(app.fixture);
    expect(priceInput()).toBeNull();
    click(radios()[0]);
    await settle(app.fixture);
    expect(priceInput()).not.toBeNull();
    const field = () => priceInput()?.closest('app-form-field');
    expect(field()?.textContent).toContain('Valor da capacitação avulsa (R$)');
    // Publicar sem valor mostra o erro no campo; com o valor digitado, o erro do campo some.
    click(q(app, '[data-role="publish"]'));
    await settle(app.fixture);
    expect(field()?.querySelector('.field__error')?.textContent).toContain('Informe o valor da capacitação avulsa (maior que zero).');
    typeInto(priceInput() as HTMLInputElement, '95');
    await settle(app.fixture);
    click(q(app, '[data-role="publish"]'));
    await settle(app.fixture);
    expect(field()?.querySelector('.field__error')).toBeNull();

    // O serviço: sem valor, zero ou negativo é recusado no campo 'price'; com valor, grava a capacitação inteira em centavos.
    const form: ActivityForm = {
      ...svc.emptyForm(),
      kind: 'training',
      title: 'Cuidados com a pele da pessoa idosa',
      theme: 'first_aid',
      leaderType: 'guest',
      guestName: 'Convidado Exemplo',
      mode: 'online',
      capacity: 12,
      meetings: [
        { date: '2026-12-02', start: '19:00', end: '20:00' },
        { date: '2026-12-09', start: '19:00', end: '20:00' },
      ],
    };
    for (const priceCents of [null, 0, -100]) {
      const refused = svc.save({ ...form, priceCents }, true);
      expect(refused.ok === false && refused.errors.find((e) => e.field === 'price')?.message, String(priceCents)).toBe(
        'Informe o valor da capacitação avulsa (maior que zero).',
      );
    }
    const saved = svc.save({ ...form, priceCents: 9500 }, true);
    expect(saved.ok && saved.value.priceCents).toBe(9500);
    expect(saved.ok && app.db.activities.require(saved.value.id).priceCents).toBe(9500);
    // A terapia em grupo não tem valor de capacitação, mesmo que o formulário traga um.
    const therapy = svc.save(therapyForm(svc, { priceCents: 5000 }), true);
    expect(therapy.ok && therapy.value.priceCents).toBeUndefined();
    expect(therapy.ok === false ? therapy.errors : []).toEqual([]);

    // O detalhe da capacitação mostra o valor avulso; o da terapia em grupo, não.
    if (saved.ok && therapy.ok) {
      await app.router.navigateByUrl(`/app/grupos/${saved.value.id}`);
      await settle(app.fixture);
      expect(text(app, '[data-role="price"]').trim()).toBe('R$ 95,00 (a capacitação inteira; incluída para quem tem no plano)');
      expect(text(app, 'main dl')).toContain('Valor avulso');
      await app.router.navigateByUrl(`/app/grupos/${therapy.value.id}`);
      await settle(app.fixture);
      expect(q(app, '[data-role="price"]')).toBeNull();
    }
    // A capacitação da semente também mostra o seu valor (G2, R$ 95,00).
    await app.router.navigateByUrl('/app/grupos/act_0002');
    await settle(app.fixture);
    expect(text(app, '[data-role="price"]').trim()).toBe('R$ 95,00 (a capacitação inteira; incluída para quem tem no plano)');
  });

  it('terapia em grupo só com psicólogo da Nexus com CRP ativo; divulgação sem promessa de resultado (RN-GRP-04, 15)', async () => {
    await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    const svc = TestBed.inject(GroupsService);
    const guest = svc.save(therapyForm(svc, { leaderType: 'guest', guestName: 'Convidado Exemplo' }), true);
    expect(guest.ok).toBe(false);
    // A promessa de resultado é barrada no título da capacitação (a terapia em grupo não tem título para divulgar).
    const promise = svc.save(
      { ...svc.emptyForm(), kind: 'training', title: 'Capacitação com resultado garantido', theme: 'first_aid', leaderType: 'guest', guestName: 'Convidado Exemplo', mode: 'online', priceCents: 5000, meetings: [{ date: '2026-12-02', start: '19:00', end: '20:00' }] },
      true,
    );
    expect(promise.ok === false && promise.errors.find((e) => e.field === 'title')?.message).toContain('prometer resultado terapêutico');
    const ignored = svc.save(therapyForm(svc, { title: 'Grupo com resultado garantido' }), false);
    expect(ignored.ok && ignored.value.title).toBe('Terapia em grupo');
    TestBed.inject(GroupMembershipService);
    const inactive = svc.save(therapyForm(svc), true);
    expect(inactive.ok).toBe(true);
    // O psicólogo só cria o que conduz.
    TestBed.resetTestingModule();
    await bootApp({ userId: 'u3', url: '/app/grupos/novo' });
    const svcPsy = TestBed.inject(GroupsService);
    const other = svcPsy.save(therapyForm(svcPsy, { leaderId: 'psy_0003' }), false);
    expect(other.ok).toBe(false);
    const mine = svcPsy.save(
      {
        ...svcPsy.emptyForm(),
        kind: 'group_therapy',
        title: 'Grupo de organização da rotina',
        theme: 'routine_organization',
        mode: 'online',
        capacity: 12,
        meetings: [{ date: '2026-12-03', start: '19:00', end: '20:30' }],
      },
      true,
    );
    // Quem conduz vai pelo nome, sem "Dr."/"Dra.", com o CRP fictício do cadastro marcado "fictício".
    expect(mine.ok && mine.value.leaders[0]?.name).toBe('Jessica Rosa');
    expect(mine.ok && mine.value.leaders[0]?.professionalRegistration).toBe('CRP-04/00102 (fictício)');
  });

  it('a nova atividade guarda rascunho e oferece retomar (UX 5.12)', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/novo' });
    expect(q(app, '[data-role="draft-banner"]')).toBeNull();
    const drafts = TestBed.inject(DraftService);
    drafts.save('activity', 'novo', { ...TestBed.inject(GroupsService).emptyForm(), kind: 'training', title: 'Rascunho guardado' });
    await app.router.navigateByUrl('/app/grupos');
    await settle(app.fixture);
    await app.router.navigateByUrl('/app/grupos/novo');
    await settle(app.fixture);
    expect(q(app, '[data-role="draft-banner"]')?.textContent).toContain('Retomar rascunho');
    click(q(app, '[data-role="resume-draft"]'));
    await settle(app.fixture);
    expect((q(app, '[data-role="title"]') as HTMLInputElement).value).toBe('Rascunho guardado');
  });
});

describe('rodada de 27/11/2026: terapia sem tema e capacitação sem vagas nas telas da equipe', () => {
  it('AC-R27-102: o detalhe da capacitação mostra os inscritos, sem vagas, sem "Lotado" e sem a seção da lista de espera', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/act_0010' });
    expect(q(app, 'h1')?.textContent).toContain('Higiene e banho no leito');
    expect(text(app, '[data-role="seats"]')).toBe('12 inscritos');
    expect(text(app, '[data-role="kpi-enrolled"]')).toContain('12');
    expect(text(app, '[data-role="kpi-enrolled"]')).toContain('sem limite de vagas');
    expect(q(app, '[data-role="kpi-waitlist"]')).toBeNull();
    expect(q(app, '[data-role="kpi-fill"]')).toBeNull();
    expect(q(app, '[data-role="waitlist"]')).toBeNull();
    expect(q(app, '[data-role="capacity"]')).toBeNull();
    expect(text(app, '[data-role="theme"]')).toBe('Higiene e banho no leito');
    expect(text(app)).not.toMatch(/Lotad|[Ll]ista de espera|de \d+ vagas/);
    // A gaveta de inscrição nunca oferece a lista de espera e a conferência "Vaga" diz que não há limite.
    expect(q(app, '[data-role="enroll"]')?.textContent).toContain('Inscrever');
    expect(q(app, '[data-role="enroll"]')?.textContent).not.toContain('lista de espera');
    const svc = TestBed.inject(GroupsService);
    const seats = svc.checksFor(app.db.activities.require('act_0010'), { caregiverId: 'cg_0003' }).find((c) => c.id === 'seats');
    expect(seats).toMatchObject({ state: 'ok', text: 'Capacitação não tem limite de vagas.' });
    // A 13ª inscrição pela equipe entra como inscrita; cancelar uma inscrição não promove ninguém.
    const thirteenth = svc.enroll({ activityId: 'act_0010', caregiverId: 'cg_0003', ...accepted });
    expect(thirteenth.ok && thirteenth.value.waitlisted).toBe(false);
    expect(thirteenth.ok && thirteenth.value.enrollment.status).toBe('enrolled');
    expect(app.db.activities.require('act_0010').status).toBe('open');
    const first = app.db.activityEnrollments.find((e) => e.activityId === 'act_0010' && e.caregiverId === 'cg_0030');
    expect(svc.promotionPreview(first?.id ?? '')).toBeUndefined();
    const cancelled = svc.cancelEnrollment(first?.id ?? '');
    expect(cancelled.ok && cancelled.value.promoted).toEqual([]);
    expect(svc.statsOf(app.db.activities.require('act_0010'))).toMatchObject({ holders: 12, waitlisted: 0, capacity: null, fillPercent: null });
  });

  it('AC-R27-84 e 87: o detalhe da terapia em grupo usa o nome composto e a linha de dia e hora, sem tema', async () => {
    const app = await bootApp({ userId: 'u3', url: '/app/grupos/act_0001' });
    expect(q(app, 'h1')?.textContent).toContain('Terapia em grupo com Jessica Rosa');
    expect(text(app, '[data-role="schedule-line"]')).toBe('sábados às 14:00');
    expect(q(app, '[data-role="theme"]')).toBeNull();
    expect(text(app)).not.toMatch(/Tema|Sobrecarga/);
    // A terapia continua com vagas, lotação e lista de espera.
    expect(text(app, '[data-role="capacity"]')).toBe('6');
    expect(q(app, '[data-role="waitlist"]')).toBeTruthy();
    expect(text(app, '[data-role="seats"]')).toBe('Lotado: 6 de 6, 2 na lista de espera');
    expect(text(app, '[data-role="kpi-enrolled"]')).toContain('de 6 vagas');
  });

  it('AC-R27-87: a presença e a gaveta de inscrição usam o mesmo nome composto', async () => {
    const app = await bootApp({ userId: 'u5', url: '/app/grupos/act_0003/presenca' });
    expect(text(app)).toContain('Terapia em grupo com Marina Gomes, quartas às 16:00');
    expect(text(app)).not.toContain('Lidar com as perdas');
  });
});

describe('M07 detalhe, sigilo e privacidade (SCR-M07-03, AC-M07-07)', () => {
  it('mostra o caráter, o aviso de que não promete resultado e quem conduz, pelo nome', async () => {
    const app = await bootApp({ userId: 'u3', url: '/app/grupos/act_0001' });
    expect(q(app, '[data-role="character"]')?.textContent).toContain('Psicoterapia');
    expect(q(app, '[data-role="no-promise"]')?.textContent).toContain('não promete resultado terapêutico');
    expect(text(app, '[data-role="leader"]')).toContain('Jessica Rosa');
    expect(text(app, '[data-role="leader"]')).not.toMatch(/Dra?\./);
    expect(text(app, '[data-role="leader"]')).toContain('fictício');
    expect(q(app, '[data-role="min-plan"]')?.textContent).toContain('Planos Cuida e Sustenta');
    expect(text(app, '[data-role="contract"]')).toContain('o que for dito no grupo fica no grupo');
    expect(text(app)).not.toMatch(FORBIDDEN_WORDS);
  });

  it('o detalhe mostra a "Inscrição profissional" com o CRP fictício, sem "Dr."/"Dra."', async () => {
    const app = await bootApp({ userId: 'u3', url: '/app/grupos/act_0001' });
    expect(text(app, '[data-role="leader"]').trim()).toBe('Jessica Rosa · Inscrição profissional CRP-04/00102 (fictício)');
  });

  it('a sócia vê só códigos; o atendimento não vê quem está na terapia em grupo; o RT valida o enquadramento', async () => {
    const partner = await bootApp({ userId: 'u1', url: '/app/grupos/act_0001' });
    const content = text(partner, '[data-role="enrolled"]');
    expect(content).toContain('CUI-0001');
    expect(content).not.toContain('Ana Paula Ferraz');
    expect(q(partner, '[data-role="enroll"]')).toBeTruthy();
    TestBed.resetTestingModule();
    const support = await bootApp({ userId: 'u7', url: '/app/grupos/act_0003' });
    expect(text(support, '[data-role="enrolled"]')).not.toContain('Lourdes Campos');
    expect(text(support, '[data-role="enrolled"]')).not.toContain('CUI-0024');
    expect(text(support, '[data-role="enrolled"]')).toContain('4 participantes inscritos');
    TestBed.resetTestingModule();
    const rt = await bootApp({ userId: 'u2', url: '/app/grupos/act_0003' });
    expect(text(rt, '[data-role="enrolled"]')).toContain('Lourdes Campos');
    expect(q(rt, '[data-role="enroll"]')).toBeNull();
    click(q(rt, '[data-role="validate-framing"]'));
    await settle(rt.fixture);
    expect(rt.db.accessLog.list().some((e) => e.entity === 'activity_framing' && e.userId === 'u2')).toBe(true);
    expect(q(rt, '[data-role="framing-validated"]')?.textContent).toContain('Dra. Cecília Montenegro');
  });
});

describe('M07 presença e indicadores (SCR-M07-05 e 06, AC-M07-08)', () => {
  it('marcar a presença atualiza a taxa de presença e o indicador de participação', async () => {
    const app = await bootApp({ userId: 'u5', url: '/app/grupos/act_0003/presenca' });
    const svc = TestBed.inject(GroupsService);
    const activity = app.db.activities.require('act_0003');
    expect(svc.statsOf(activity).presencePercent).toBe(100);
    expect(svc.statsOf(activity).doneMeetings).toBe(2);
    const first = svc.holders('act_0003')[0];
    const meeting = activity.meetings[0];
    expect(svc.setAttendance(first?.id ?? '', meeting?.id ?? '', false).ok).toBe(true);
    expect(svc.statsOf(app.db.activities.require('act_0003')).presencePercent).toBe(87.5);
    await settle(app.fixture);
    expect(text(app, '[data-role="kpi-rate"]')).toContain('87,5%');
    // Encontro que ainda não começou não aceita presença.
    const future = activity.meetings.find((m) => !m.done);
    expect(svc.setAttendance(first?.id ?? '', future?.id ?? '', true).ok).toBe(future ? false : true);
    // A sócia vê o mesmo número nos indicadores.
    TestBed.resetTestingModule();
    const partner = await bootApp({ userId: 'u1', url: '/app/grupos/indicadores' });
    const table = text(partner, '[data-role="indicators-table"]');
    expect(table).toContain('Terapia em grupo com Jessica Rosa, sábados às 14:00');
    expect(table).not.toContain('Sobrecarga e autocuidado');
    expect(text(partner, '[data-role="kpi-fill"]')).toMatch(/\d+,\d%/);
    // AC-R27-103: na capacitação a coluna de vagas diz que não há limite e o preenchimento não se aplica.
    const row = (id: string): string => text(partner, `[data-role="indicators-table"] tr[data-activity="${id}"]`);
    expect(text(partner, '[data-activity="act_0010"] [data-role="capacity"]')).toBe('sem limite');
    expect(text(partner, '[data-activity="act_0010"] [data-role="fill"]')).toBe('não se aplica');
    expect(row('act_0010')).toContain('12');
    // Na terapia em grupo as vagas e o preenchimento continuam: a G1 tem 6 de 6.
    expect(text(partner, '[data-activity="act_0001"] [data-role="capacity"]')).toBe('6');
    expect(text(partner, '[data-activity="act_0001"] [data-role="fill"]')).toBe('100,0%');
  });

  it('marcar o encontro como realizado passa a atividade a em andamento; encerrar fecha e dá o estado final a cada inscrito', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/act_0009/presenca', time: '23:00' });
    const svc = TestBed.inject(GroupsService);
    const activity = app.db.activities.require('act_0009');
    const first = activity.meetings[0];
    // O encontro de G9 é daqui a 8 dias: ainda não começou.
    expect(svc.markMeetingDone('act_0009', first?.id ?? '').ok).toBe(false);
    app.clock.setSimulated('2026-11-12', '21:00');
    expect(svc.markMeetingDone('act_0009', first?.id ?? '').ok).toBe(true);
    expect(app.db.activities.get('act_0009')?.status).toBe('in_progress');
    const holders = svc.holders('act_0009');
    expect(svc.setAttendance(holders[0]?.id ?? '', first?.id ?? '', true).ok).toBe(true);
    expect(svc.finishActivity('act_0009').ok).toBe(true);
    expect(app.db.activities.get('act_0009')?.status).toBe('finished');
    expect(app.db.activityEnrollments.require(holders[0]?.id ?? '').status).toBe('attended');
    expect(app.db.activityEnrollments.require(holders[1]?.id ?? '').status).toBe('absent');
  });

  it('cancelar a atividade cancela as inscrições e a lista de espera', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/act_0001' });
    const svc = TestBed.inject(GroupsService);
    const result = svc.cancelActivity('act_0001');
    expect(result.ok && result.value.affected).toBe(8);
    expect(app.db.activities.get('act_0001')?.status).toBe('cancelled');
    expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0001' && (e.status === 'enrolled' || e.status === 'waitlist'))).toBe(0);
    expect(svc.enroll({ activityId: 'act_0001', caregiverId: 'cg_0001', ...accepted }).ok).toBe(false);
  });
});

describe('M07 mudança de plano (RN-GRP-17, AC-M07-09)', () => {
  it('Cuida para Essencial tira o cuidador das turmas futuras de terapia em grupo; a capacitação e a turma em andamento ficam (docs/20)', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos' });
    const membership = TestBed.inject(GroupMembershipService);
    // Turma em andamento (ciclo já pago) com a mesma pessoa: permanece.
    const running = cloneActivity(app, 'act_0008', { status: 'in_progress', title: 'Grupo em andamento' });
    app.db.activityEnrollments.create({ activityId: running.id, caregiverId: 'cg_0008', status: 'enrolled', attendance: [], confidentialityAcceptedAt: '2026-10-01T10:00:00-03:00' });
    const sub = app.db.subscriptions.find((s) => s.caregiverId === 'cg_0023');
    app.db.subscriptions.update(sub?.id ?? '', { planId: 'essencial' });
    const changes = membership.reconcilePlanLoss('cg_0023');
    const touched = changes.map((c) => c.cancelled.activityId).sort();
    expect(touched).toEqual(['act_0001']);
    expect(app.db.activityEnrollments.find((e) => e.caregiverId === 'cg_0023' && e.activityId === 'act_0002')?.status).toBe('enrolled');
    // A vaga aberta em G1 promoveu o primeiro da fila.
    expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0024')?.status).toBe('enrolled');
    // Cuidador com plano baixado também sai sozinho quando alguém abre a programação (autocorreção).
    const sub8 = app.db.subscriptions.find((s) => s.caregiverId === 'cg_0008');
    app.db.subscriptions.update(sub8?.id ?? '', { planId: 'essencial' });
    await app.router.navigateByUrl('/app/grupos/act_0001');
    await settle(app.fixture);
    expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0008')?.status).toBe('cancelled');
    expect(app.db.activityEnrollments.find((e) => e.activityId === running.id && e.caregiverId === 'cg_0008')?.status).toBe('enrolled');
    expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0003' && e.caregiverId === 'cg_0024')?.status).toBe('enrolled');
  });
});

describe('M07 acessibilidade e texto', () => {
  it('toda tela tem um h1 e nenhuma usa palavra proibida', async () => {
    const urls = ['/app/grupos', '/app/grupos/novo', '/app/grupos/indicadores', '/app/grupos/act_0002', '/app/grupos/act_0003/presenca', '/app/grupos/act_0007'];
    for (const url of urls) {
      TestBed.resetTestingModule();
      const app = await bootApp({ userId: 'u1', url });
      expect(app.root.querySelectorAll('h1').length, url).toBe(1);
      expect(text(app), url).not.toMatch(FORBIDDEN_WORDS);
    }
  });

  it('a tabela de inscritos tem legenda e a lista da programação tem legenda', async () => {
    const app = await bootApp({ userId: 'u1', url: '/app/grupos/act_0002' });
    expect(app.root.querySelector('[data-role="enrolled-table"] caption')?.textContent).toContain('Inscritos em Prevenção de quedas');
    TestBed.resetTestingModule();
    const list = await bootApp({ userId: 'u1', url: '/app/grupos' });
    expect(list.root.querySelector('app-data-table caption')?.textContent).toContain('Programação de grupos e capacitações');
  });
});
