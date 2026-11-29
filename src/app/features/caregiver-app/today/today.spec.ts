import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DoseCheckService } from '../../../core/care/dose-check.service';
import { StorageStatusService } from '../state/storage-status.service';
import { toDayNumber } from '../../../core/clock/date-utils';
import { activityName } from '../../../core/rules/activity-labels';
import { ToastService } from '../../../shared/ui/overlay/toast.service';
import { ContactDialogService } from '../state/contact-dialog.service';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import { ROUTES } from './today.routes';
import { withArticle } from '../state/people-format';
import { enrolledMeetingsOf } from '../state/event-type';
import { greetingFor, inviteKindFor } from './state/today-rules';
import { WellbeingCheckService, WellbeingError } from '../../../core/care/wellbeing-check.service';
import { CaregiverActivitiesService } from '../../../core/groups/caregiver-activities.service';

const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** As palavras que nunca aparecem em Hoje (AC-CG-43, 44 e 56). */
const NEVER_IN_TODAY = /alerta|vermelho|urgente|vencid|atrasad|pontos|pontua|sobrecarga|faixa|ARBE|Cartão Nexus|R\$|plano/i;

describe('Hoje (UX C4)', () => {
  let app: BootedCaregiverApp;
  const q = <T extends Element = HTMLElement>(selector: string): T | null => app.root.querySelector<T>(selector);
  const all = <T extends Element = HTMLElement>(selector: string): T[] => Array.from(app.root.querySelectorAll<T>(selector));
  const flush = (): Promise<void> => settleCaregiver(app.fixture);
  const click = async (el: Element | null | undefined): Promise<void> => {
    if (!el) {
      throw new Error('elemento não encontrado');
    }
    (el as HTMLElement).click();
    await flush();
  };
  const open = async (id: string, options: { time?: string; layout?: 'drawer' | 'full' } = {}): Promise<void> => {
    TestBed.resetTestingModule();
    app = await bootCaregiverApp(id, { url: '/cuidador/hoje', ...options });
  };
  const buttonByText = (label: string): HTMLElement | undefined =>
    all<HTMLElement>('button, a').find((b) => text(b) === label);

  afterEach(() => TestBed.resetTestingModule());

  it('exporta as rotas da área e abre com o título "Hoje"', async () => {
    expect(ROUTES.length).toBeGreaterThan(0);
    await open('cg_0001');
    expect(app.router.url).toBe('/cuidador/hoje');
    expect(document.title).toContain('Hoje');
  });

  describe('regras puras', () => {
    it('a saudação segue o relógio: Bom dia até 11:59, Boa tarde até 17:59, Boa noite depois (S-14)', () => {
      const at = (time: string): string => `2026-11-04T${time}:00-03:00`;
      expect(greetingFor(at('00:00'))).toBe('Bom dia');
      expect(greetingFor(at('11:59'))).toBe('Bom dia');
      expect(greetingFor(at('12:00'))).toBe('Boa tarde');
      expect(greetingFor(at('17:59'))).toBe('Boa tarde');
      expect(greetingFor(at('18:00'))).toBe('Boa noite');
    });

    it('o convite do dia é rodízio por calendário e só pula o item que a pessoa não tem (S-11, docs/20)', () => {
      const kinds = ['conversation', 'group', 'training', 'reading'] as const;
      const dates = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07'];
      const picked = dates.map((d) => inviteKindFor(d, [...kinds]));
      expect(new Set(picked).size).toBe(4);
      // O mesmo dia dá sempre o mesmo convite.
      expect(inviteKindFor('2026-11-04', [...kinds])).toBe(picked[0]);
      // Sem nada disponível não há convite: a conversa só entra quando o plano a inclui.
      dates.forEach((d) => expect(inviteKindFor(d, [])).toBeNull());
      dates.forEach((d) => expect(inviteKindFor(d, ['reading'])).toBe('reading'));
      // Sem terapia em grupo, o dia dela vira o próximo da ordem.
      const groupDay = dates[picked.indexOf('group')] as string;
      expect(inviteKindFor(groupDay, ['training', 'reading'])).toBe('training');
      expect(inviteKindFor(groupDay, ['reading'])).toBe('reading');
      expect(toDayNumber(groupDay)).toBeGreaterThan(0);
    });

    it('a conversa é "com Isabelle Ramos": sem tratamento, sem artigo e sem supor gênero; com tratamento, o artigo concorda', () => {
      expect(withArticle('Isabelle Ramos')).toBe('Isabelle Ramos');
      expect(withArticle('Jessica Rosa')).toBe('Jessica Rosa');
      expect(withArticle('Gustavo')).toBe('Gustavo');
      expect(withArticle('Dra. Renata Sampaio')).toBe('a Dra. Renata Sampaio');
      expect(withArticle('Dr. Augusto Pedrosa')).toBe('o Dr. Augusto Pedrosa');
    });
  });

  describe('AC-CG-41 e 42: ordem dos blocos e saudação', () => {
    it('um só h1, com a saudação e o dia, e os blocos na ordem do UX', async () => {
      await open('cg_0001', { time: '08:30' });
      expect(all('main h1')).toHaveLength(1);
      expect(text(q('main h1'))).toBe('Bom dia, Ana');
      expect(text(q('.cg-page-header__desc'))).toBe('quarta-feira, 04/11');
      const order = all('h1, h2, h3, .cg-note__title').map(text).filter((t) => t !== '');
      const index = (needle: string): number => order.findIndex((t) => t.includes(needle));
      expect(index('Bom dia, Ana')).toBe(0);
      expect(index('A equipe de psicologia vai falar com você hoje.')).toBeGreaterThan(index('Bom dia, Ana'));
      expect(index('Próximo compromisso')).toBeGreaterThan(index('A equipe de psicologia'));
      expect(index('Remédios de hoje')).toBeGreaterThan(index('Próximo compromisso'));
      expect(index('Como você está hoje?')).toBeGreaterThan(index('Remédios de hoje'));
    });

    it('troca a saudação pela hora', async () => {
      await open('cg_0001', { time: '15:00' });
      expect(text(q('main h1'))).toBe('Boa tarde, Ana');
      await open('cg_0001', { time: '20:30' });
      expect(text(q('main h1'))).toBe('Boa noite, Ana');
    });
  });

  describe('AC-CG-43 a 45 e 56: a nota de cuidado e o que nunca aparece', () => {
    it('Ana: "vai falar com você hoje", sem alarme e sem convite', async () => {
      await open('cg_0001');
      const note = q('app-cg-note.cg-note--care');
      expect(text(note)).toContain('A equipe de psicologia vai falar com você hoje.');
      expect(text(note)).toContain('Você não precisa fazer nada.');
      expect(note?.className).toContain('cg-note--care');
      expect(text(q('main'))).not.toMatch(NEVER_IN_TODAY);
      // O convite do dia não aparece ao lado da nota de cuidado, e Ana não tem serviço a avaliar.
      expect(all('h2').map(text)).not.toContain('Para você');
      expect(text(q('main'))).not.toContain('Uma conversa só para você');
    });

    it('CXC-003: fora do horário comercial a nota não promete "hoje": diz "amanhã de manhã" (e "na segunda de manhã" na sexta à noite)', async () => {
      await open('cg_0001', { time: '21:00' });
      expect(text(q('app-cg-note.cg-note--care'))).toContain('A equipe de psicologia vai falar com você amanhã de manhã.');
      expect(text(q('main'))).not.toContain('vai falar com você hoje');
      TestBed.resetTestingModule();
      app = await bootCaregiverApp('cg_0001', { url: '/cuidador/hoje', time: '19:00', today: '2026-11-06' });
      expect(text(q('app-cg-note.cg-note--care'))).toContain('A equipe de psicologia vai falar com você na segunda de manhã.');
    });

    it('"Prefere falar agora?" abre o diálogo "Como falar com a gente"', async () => {
      await open('cg_0001');
      await click(buttonByText('Prefere falar agora?'));
      expect(TestBed.inject(ContactDialogService).isOpen()).toBe(true);
    });

    it('Maria: um convite ("Queremos falar com você") com o botão, em azul de cuidado, sem "responsável técnica" nem "não conseguiu falar com você" (CXC-003)', async () => {
      await open('cg_0002');
      const note = q('app-cg-note.cg-note--care');
      expect(text(note)).toContain('Queremos falar com você.');
      expect(text(note)).toContain('Se quiser, fale com a gente agora.');
      expect(text(note)).not.toMatch(/responsável técnica|não conseguiu|ainda não/i);
      expect(buttonByText('Falar com a gente agora')).toBeDefined();
      expect(all('.cg-note--error, .cg-note--late')).toHaveLength(0);
      expect(text(q('main'))).not.toMatch(NEVER_IN_TODAY);
      expect(all('h2').map(text)).not.toContain('Para você');
      await click(buttonByText('Falar com a gente agora'));
      expect(TestBed.inject(ContactDialogService).isOpen()).toBe(true);
    });

    it('com o contato registrado pela equipe, a nota não aparece mais', async () => {
      await open('cg_0001');
      expect(q('app-cg-note.cg-note--care')).not.toBeNull();
      app.db.zaritAlerts.updateWhere((a) => a.caregiverId === 'cg_0001' && a.level === 'red', {
        status: 'contacted',
        contact: { at: app.clock.now(), byUserId: 'usr_equipe', channel: 'phone' },
      });
      await flush();
      expect(text(q('main'))).not.toContain('A equipe de psicologia vai falar com você hoje.');
      expect(all('app-cg-note.cg-note--care')).toHaveLength(0);
    });

    it('nenhuma pessoa de demonstração vê plano, preço, pontuação, faixa ou "alerta" em Hoje', async () => {
      for (const id of ['cg_0001', 'cg_0002', 'cg_0003', 'cg_0008', 'cg_0027', 'cg_0024', 'cg_0026', 'cg_0016', 'cg_0004']) {
        await open(id);
        expect(text(q('main')), id).not.toMatch(NEVER_IN_TODAY);
        expect(all('app-cg-plan-tag, app-cg-plan-lock, .cg-plan-tag'), id).toHaveLength(0);
      }
    });

    it('Marcos: a mudança de plano não aparece em Hoje', async () => {
      await open('cg_0026');
      expect(text(q('main'))).not.toMatch(/muda para|Livre|cancelamento/i);
    });
  });

  describe('próximo compromisso', () => {
    it('mostra o mais perto, com o link para a Agenda', async () => {
      await open('cg_0001');
      const card = q('app-cg-card a.cg-card--link');
      expect(card?.getAttribute('href')).toBe('/cuidador/rotina/agenda');
      expect(text(card)).toContain('Próximo compromisso');
      expect(text(card)).toMatch(/Hoje\s+\d{2}:\d{2}/);
    });

    it('a conversa da própria pessoa com o psicólogo aparece como "Sua conversa com..." quando é a mais próxima', async () => {
      await open('cg_0001');
      const ana = app.context.caregiverId() as string;
      // Tira os compromissos da pessoa idosa de hoje e dos próximos dias e marca uma conversa de amanhã.
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      const psychologist = app.db.psychologists.list()[0];
      app.db.careSessions.create({
        caregiverId: ana,
        psychologistId: psychologist?.id ?? '',
        slotId: 'slot_x',
        startAt: '2026-11-05T14:00:00-03:00',
        durationMin: 60,
        modality: 'online',
        kind: 'guidance',
        status: 'scheduled',
        priceCents: 10200,
        discountPercent: 15,
      });
      await flush();
      const card = q('app-cg-card a.cg-card--link');
      expect(text(card)).toContain('Sua conversa com');
      expect(text(card)).toMatch(/Amanhã\s+14:00/);
      // A frase já diz que a conversa é da pessoa; a etiqueta "Para você" ficou só na Agenda (CXC-020).
      expect(text(card)).not.toContain('Para você');
    });

    it('sem compromisso nenhum, mostra o vazio com "Adicionar compromisso"', async () => {
      await open('cg_0001');
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      // A conversa com o psicólogo que o seed deixa para a Ana também é compromisso.
      app.db.careSessions.removeWhere((x) => x.caregiverId === app.context.caregiverId());
      // Os encontros em que a pessoa está inscrita também entram na agenda (docs/20).
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === app.context.caregiverId());
      await flush();
      expect(text(q('main'))).toContain('Nenhum compromisso nos próximos dias.');
      expect(buttonByText('Adicionar compromisso')?.getAttribute('href')).toContain('/cuidador/rotina/agenda');
    });

    it('um compromisso de hoje cuja hora já passou não é mais o próximo', async () => {
      await open('cg_0001', { time: '20:00' });
      expect(text(q('app-cg-card a.cg-card--link'))).not.toMatch(/Hoje\s+\d{2}:\d{2}/);
    });
  });

  describe('AC-CG-46 a 49: remédios de hoje', () => {
    const boxes = (): HTMLInputElement[] => all<HTMLInputElement>('app-cg-dose input.cg-dose__input');
    const ring = (): string | null | undefined => q('[data-role="meds"] app-cg-progress-ring')?.getAttribute('aria-label');

    it('AC-R27-09 e 17: mostra "2 de 4 administrados" e as 4 linhas de Ana, cada uma com a caixa "Administrado"; sem "Ver todos"', async () => {
      await open('cg_0001');
      expect(ring()).toBe('2 de 4 administrados');
      expect(all('app-cg-dose')).toHaveLength(4);
      expect(buttonByText('Ver todos (4)')).toBeUndefined();
      expect(all('.cg-dose.is-given')).toHaveLength(2);
      // Uma caixa nativa por dose, com o rótulo visível "Administrado" e o remédio, a dose e a hora no nome acessível.
      expect(boxes()).toHaveLength(4);
      boxes().forEach((input) => {
        expect(input.type).toBe('checkbox');
        expect(input.getAttribute('aria-label')).toMatch(/^Administrado: .+, das \d{2}:\d{2}$/);
        expect(text(input.closest('label')?.querySelector('.cg-dose__label'))).toMatch(/^Administrado/);
      });
      expect(boxes().filter((b) => b.checked)).toHaveLength(2);
      // AC-R27-10: não existe "Dei" em texto, botão nem rótulo acessível de Hoje.
      const labels = all('[aria-label]').map((el) => el.getAttribute('aria-label') ?? '');
      expect([text(q('main')), ...labels].some((value) => /\bDei\b|\bDado às\b/.test(value))).toBe(false);
      expect(all('app-cg-dose button')).toHaveLength(0);
    });

    it('AC-R27-12: marcar a caixa grava a tomada com a hora de agora, a linha fica no lugar, o anel soma 1 e o aviso dura 8 s com "Desfazer"', async () => {
      await open('cg_0001', { time: '12:05' });
      const before = all('app-cg-dose').map((d) => text(d.querySelector('.cg-dose__name')));
      const pending = boxes().find((b) => !b.checked);
      expect(pending).toBeDefined();
      const name = text(pending?.closest('.cg-dose')?.querySelector('.cg-dose__name'));
      const countBefore = app.db.doseChecks.size();
      await click(pending);
      expect(app.db.doseChecks.size()).toBe(countBefore + 1);
      const check = app.db.doseChecks.list()[app.db.doseChecks.size() - 1];
      expect(check?.medicationId).toBeTruthy();
      expect(check?.date).toBe('2026-11-04');
      expect(check?.givenAt).toBe('2026-11-04T12:05:00-03:00');
      expect(ring()).toBe('3 de 4 administrados');
      expect(all('.cg-dose.is-given')).toHaveLength(3);
      expect(all('app-cg-dose').map((d) => text(d.querySelector('.cg-dose__name')))).toEqual(before);
      // A linha marcada: o visto na caixa e "Administrado às 12:05" (nunca só cor).
      const row = pending?.closest('.cg-dose');
      expect(text(row?.querySelector('.cg-dose__label'))).toBe('Administrado às 12:05');
      expect(row?.querySelector('.cg-dose__tick')).not.toBeNull();
      expect(pending?.checked).toBe(true);
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe(`Registrado às 12:05: ${name}.`);
      expect(toast?.action?.label).toBe('Desfazer');
      expect(toast?.durationMs).toBe(8000);
      // AC-R27-22: a ação "Desfazer" do aviso rápido tem o mesmo efeito de desmarcar a caixa.
      toast?.action?.run();
      await flush();
      expect(app.db.doseChecks.size()).toBe(countBefore);
      expect(ring()).toBe('2 de 4 administrados');
      expect(pending?.checked).toBe(false);
    });

    it('AC-R27-13: desmarcar apaga a tomada sem pedir confirmação, a linha volta ao estado anterior e o anel subtrai 1; não há link "Desfazer" na linha', async () => {
      await open('cg_0001');
      const countBefore = app.db.doseChecks.size();
      expect(all('app-cg-dose .cg-dose__undo')).toHaveLength(0);
      const given = boxes().find((b) => b.checked);
      const row = given?.closest('.cg-dose');
      await click(given);
      expect(app.db.doseChecks.size()).toBe(countBefore - 1);
      expect(ring()).toBe('1 de 4 administrados');
      expect(app.root.querySelector('dialog[open]')).toBeNull();
      expect(row?.classList.contains('is-given')).toBe(false);
      expect(given?.checked).toBe(false);
      expect(TestBed.inject(ToastService).toasts()[0]?.message).toMatch(/^Registro desfeito: .+ das \d{2}:\d{2}\.$/);
    });

    it('AC-R27-14: a desmarcação que chega até 1 s depois da marcação é ignorada (toque duplo)', async () => {
      await open('cg_0001', { time: '12:05' });
      const pending = boxes().find((b) => !b.checked) as HTMLInputElement;
      const countBefore = app.db.doseChecks.size();
      await click(pending);
      await click(pending);
      expect(app.db.doseChecks.size()).toBe(countBefore + 1);
      expect(pending.checked).toBe(true);
    });

    it('AC-R27-20: com o navegador sem guardar dados, o aviso diz que o registro não foi guardado, em tom de atenção', async () => {
      await open('cg_0001', { time: '12:05' });
      vi.spyOn(TestBed.inject(StorageStatusService), 'failing').mockReturnValue(true);
      await click(boxes().find((b) => !b.checked));
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe(
        'Registrado às 12:05, mas não foi possível guardar: o navegador está sem espaço. Ao recarregar a página, este registro será perdido.',
      );
      expect(toast?.tone).toBe('attention');
      vi.restoreAllMocks();
    });

    it('AC-R27-161 e 162: se a gravação falhar, a caixa continua vazia e o aviso rápido de erro traz a frase única, por 8 s, sem a mensagem crua', async () => {
      await open('cg_0001', { time: '12:05' });
      const boom = vi.spyOn(TestBed.inject(DoseCheckService), 'mark').mockImplementation(() => {
        throw new RangeError('quota exceeded 0x80');
      });
      const pending = boxes().find((b) => !b.checked) as HTMLInputElement;
      await click(pending);
      boom.mockRestore();
      expect(pending.checked).toBe(false);
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe('Não foi possível registrar. Tente novamente. Se o problema continuar, fale conosco.');
      expect(toast?.tone).toBe('danger');
      expect(toast?.durationMs).toBe(8000);
    });

    it('AC-R27-15: a dose cujo horário passou fica em âmbar suave, com relógio e texto próprio, e a caixa continua disponível', async () => {
      await open('cg_0001', { time: '12:10' });
      const late = q('.cg-dose.is-late');
      expect(late).not.toBeNull();
      // CXC-005: texto neutro, sem a palavra "passou".
      expect(text(late)).toContain('Ainda não registrado');
      expect(text(late)).not.toMatch(/passou/i);
      expect(late?.querySelector('.cg-dose__state svg')).not.toBeNull();
      expect(late?.querySelector<HTMLInputElement>('input.cg-dose__input')?.checked).toBe(false);
      expect(all('.cg-dose.is-late .cg-dose__state--late')).toHaveLength(1);
    });

    it('AC-R27-18 (CXC-005): o que falta aparece primeiro, e a ordem não muda ao marcar a caixa (sem pulo)', async () => {
      await open('cg_0001', { time: '12:05' });
      const rows = (): string[] => all('app-cg-dose .cg-dose').map((d) => (d.classList.contains('is-given') ? 'administrado' : 'falta'));
      expect(rows()).toEqual(['falta', 'falta', 'administrado', 'administrado']);
      const names = all('app-cg-dose').map((d) => text(d.querySelector('.cg-dose__name')));
      await click(boxes().find((b) => !b.checked));
      // A primeira linha agora está marcada, mas continua no mesmo lugar.
      expect(rows()).toEqual(['administrado', 'falta', 'administrado', 'administrado']);
      expect(all('app-cg-dose').map((d) => text(d.querySelector('.cg-dose__name')))).toEqual(names);
    });

    it('CXC-005: com várias doses atrasadas o âmbar aparece uma vez só; as outras ficam neutras', async () => {
      await open('cg_0001', { time: '21:00' });
      const pending = all('app-cg-dose .cg-dose:not(.is-given)');
      expect(pending).toHaveLength(2);
      pending.forEach((row) => expect(text(row)).toContain('Ainda não registrado'));
      expect(all('.cg-dose.is-late')).toHaveLength(1);
      expect(all('.cg-dose__state--late')).toHaveLength(1);
    });

    it('mais de 4 doses: quatro linhas e "Ver todos (N)" que leva a Remédios', async () => {
      await open('cg_0001');
      const elderId = app.context.elderId() as string;
      app.db.medications.create({ elderId, name: 'Vitamina D', dosage: '2000 UI', times: ['09:00', '21:00'], active: true });
      await flush();
      expect(all('app-cg-dose')).toHaveLength(4);
      const more = buttonByText('Ver todos (6)');
      expect(more?.getAttribute('href')).toBe('/cuidador/rotina/remedios');
    });

    it('nenhum remédio cadastrado: o vazio com "Cadastrar um remédio"', async () => {
      await open('cg_0001');
      const elderId = app.context.elderId();
      app.db.medications.removeWhere((m) => m.elderId === elderId);
      await flush();
      expect(text(q('main'))).toContain('Nenhum remédio cadastrado.');
      expect(buttonByText('Cadastrar um remédio')?.getAttribute('href')).toContain('/cuidador/rotina/remedios');
    });

    it('remédios cadastrados, mas nenhum para hoje: "Não há remédios previstos para hoje."', async () => {
      await open('cg_0001');
      const elderId = app.context.elderId();
      app.db.medications.updateWhere((m) => m.elderId === elderId, { active: false });
      await flush();
      expect(text(q('main'))).toContain('Não há remédios previstos para hoje.');
    });

    it('conta nova sem nada: nota suave com os dois caminhos', async () => {
      await open('cg_0001');
      const elderId = app.context.elderId();
      app.db.medications.removeWhere((m) => m.elderId === elderId);
      app.db.careAppointments.removeWhere((a) => a.elderId === elderId);
      app.db.careSessions.removeWhere((s) => s.caregiverId === 'cg_0001');
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0001');
      await flush();
      expect(text(q('main'))).toContain('Ainda não há nada para hoje');
      expect(text(q('main'))).toContain('Comece pelos remédios ou por um compromisso.');
      expect(buttonByText('Cadastrar um remédio')).toBeDefined();
      expect(buttonByText('Adicionar compromisso')).toBeDefined();
    });
  });

  describe('UX C6, "por pessoa": linha de remédio grande para quem tem pouca familiaridade digital', () => {
    it('João (familiaridade baixa) vê as linhas na variante grande; Ana e Maria, na padrão', async () => {
      await open('cg_0003');
      expect(all('.cg-dose').length).toBeGreaterThan(0);
      expect(all('.cg-dose').every((d) => d.classList.contains('cg-dose--large'))).toBe(true);
      for (const id of ['cg_0001', 'cg_0002']) {
        await open(id);
        expect(all('.cg-dose').length, id).toBeGreaterThan(0);
        expect(all('.cg-dose--large'), id).toHaveLength(0);
      }
    });
  });

  describe('AC-CG-50 e 51: humor do dia', () => {
    it('mostra as 5 opções, nada marcado, e grava um registro por dia; "Mudar" substitui', async () => {
      await open('cg_0003');
      expect(all('.cg-mood__option')).toHaveLength(5);
      expect(all<HTMLInputElement>('.cg-mood__input').filter((i) => i.checked)).toHaveLength(0);
      const before = app.db.wellbeingChecks.count((c) => c.caregiverId === 'cg_0003');
      await click(all<HTMLInputElement>('.cg-mood__input')[3]);
      expect(app.db.wellbeingChecks.count((c) => c.caregiverId === 'cg_0003')).toBe(before + 1);
      expect(app.db.wellbeingChecks.find((c) => c.caregiverId === 'cg_0003' && c.date === '2026-11-04')?.mood).toBe(4);
      expect(text(q('main'))).toContain('Anotado para hoje: Bem.');
      await click(buttonByText('Mudar'));
      expect(all('.cg-mood__option')).toHaveLength(5);
      await click(all<HTMLInputElement>('.cg-mood__input')[4]);
      expect(app.db.wellbeingChecks.count((c) => c.caregiverId === 'cg_0003')).toBe(before + 1);
      expect(app.db.wellbeingChecks.find((c) => c.caregiverId === 'cg_0003' && c.date === '2026-11-04')?.mood).toBe(5);
      expect(text(q('main'))).toContain('Anotado para hoje: Muito bem.');
    });

    it('as 5 opções têm o mesmo visual: nenhuma cor de semáforo', async () => {
      await open('cg_0003');
      const classes = all('.cg-mood__option').map((o) => o.className);
      expect(new Set(classes).size).toBe(1);
    });

    it('"Muito mal" ou "Mal": a nota "Dias difíceis acontecem" com "Falar com a gente"; "Muito mal" também leva a Ajuda agora', async () => {
      await open('cg_0003');
      await click(all<HTMLInputElement>('.cg-mood__input')[0]);
      const note = all('app-cg-note.cg-note--care').find((n) => text(n).includes('Dias difíceis acontecem.'));
      expect(text(note)).toContain('Dias difíceis acontecem. Se quiser conversar, fale com a gente.');
      expect(text(note)).toContain('Falar com a gente');
      expect(note?.querySelector('a[href="/cuidador/ajuda-agora"]')).not.toBeNull();
      await click(buttonByText('Mudar'));
      await click(all<HTMLInputElement>('.cg-mood__input')[1]);
      const mal = all('app-cg-note.cg-note--care').find((n) => text(n).includes('Dias difíceis acontecem.'));
      expect(mal).toBeDefined();
      expect(mal?.querySelector('a[href="/cuidador/ajuda-agora"]')).toBeNull();
      await click(buttonByText('Mudar'));
      await click(all<HTMLInputElement>('.cg-mood__input')[3]);
      expect(text(q('main'))).not.toContain('Dias difíceis acontecem.');
    });

    it('Sônia (saúde retirada): sem humor e sem nota de cuidado', async () => {
      await open('cg_0016');
      expect(all('.cg-mood__option')).toHaveLength(0);
      expect(text(q('main'))).not.toContain('Como você está hoje?');
      expect(all('app-cg-note.cg-note--care')).toHaveLength(0);
    });

    it('o serviço recusa o humor sem a autorização de saúde, também fora da tela', async () => {
      await open('cg_0016');
      const service = TestBed.inject(WellbeingCheckService);
      expect(() => service.record('cg_0016', 3)).toThrow(WellbeingError);
      expect(app.db.wellbeingChecks.count((c) => c.caregiverId === 'cg_0016' && c.date === '2026-11-04')).toBe(0);
    });
  });

  describe('AC-CG-52 e 53: "Para você"', () => {
    it('AC-R27-44: Rita: o serviço concluído sem avaliação vira "Avalie o atendimento de ..." com Avaliar', async () => {
      await open('cg_0008');
      const request = app.db.serviceRequests.find((r) => r.caregiverId === 'cg_0008' && r.status === 'completed' && !r.evaluationId);
      const provider = app.db.providers.get(request?.providerId ?? '');
      expect(all('h2').map(text)).toContain('Para você');
      expect(text(q('main'))).toContain(`Avalie o atendimento de ${provider?.name}`);
      const avaliar = buttonByText('Avaliar');
      expect(avaliar?.getAttribute('href')).toBe(`/cuidador/rede/pedidos?avaliar=${request?.id}`);
    });

    it('AC-R27-125: no plano Livre o cartão de avaliação não existe, mesmo com serviço concluído guardado de antes', async () => {
      await open('cg_0004');
      app.db.serviceRequests.create({ caregiverId: 'cg_0004', providerId: 'prv_01', specialty: 'physiotherapy', need: 'Fisioterapia', modality: 'home', status: 'completed', requestedAt: '2026-11-01T10:00:00-03:00', completedAt: '2026-11-03T16:00:00-03:00' });
      await flush();
      expect(text(q('main'))).not.toContain('Avalie o atendimento de');
      expect(buttonByText('Avaliar') ?? null).toBeNull();
      // O mesmo dado, para quem tem a Rede (Maria, Essencial), vira o cartão.
      TestBed.resetTestingModule();
      await open('cg_0002');
      app.db.serviceRequests.create({ caregiverId: 'cg_0002', providerId: 'prv_01', specialty: 'physiotherapy', need: 'Fisioterapia', modality: 'home', status: 'completed', requestedAt: '2026-11-01T10:00:00-03:00', completedAt: '2026-11-03T16:00:00-03:00' });
      await flush();
      expect(text(q('main'))).toContain('Avalie o atendimento de Dra. Renata Sampaio');
    });

    it('depois de avaliado, o cartão some', async () => {
      await open('cg_0008');
      const request = app.db.serviceRequests.find((r) => r.caregiverId === 'cg_0008' && r.status === 'completed' && !r.evaluationId);
      app.db.serviceRequests.update(request?.id ?? '', { status: 'evaluated', evaluationId: 'evl_x' });
      await flush();
      expect(text(q('main'))).not.toContain('Avalie o atendimento de');
    });

    it('Elza (já avaliou): sem "Avaliar"', async () => {
      await open('cg_0027');
      expect(buttonByText('Avaliar')).toBeUndefined();
    });

    it('o convite do dia é de item aberto a todos os planos, sem preço, plano nem bloqueio', async () => {
      const seen = new Set<string>();
      for (const day of ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07']) {
        TestBed.resetTestingModule();
        app = await bootCaregiverApp('cg_0027', { url: '/cuidador/hoje', today: day });
        const card = q('[data-role="for-you"]');
        expect(card, day).not.toBeNull();
        seen.add(text(card?.querySelector('h3')));
        expect(text(card), day).not.toMatch(/R\$|\bplano\b|Essencial|Sustenta|bloque|assine|desconto/i);
        const link = card?.querySelector('a.btn');
        expect(link?.getAttribute('href') ?? '', day).toMatch(
          /^\/cuidador\/cuidar-de-mim\/(atendimento|grupos\?atividade=act_\d+|conteudos\?conteudo=gdc_\d+)$/,
        );
      }
      expect(seen.size).toBeGreaterThanOrEqual(2);
    });

    it('o convite não muda pela pontuação: no mesmo dia, quem tem o mesmo plano e as mesmas inscrições recebe o mesmo convite', async () => {
      const titles: string[] = [];
      // Terezinha e Marcos são do Essencial, com pontuações diferentes; sem inscrições, o rodízio é o mesmo.
      for (const id of ['cg_0012', 'cg_0026']) {
        await open(id);
        app.db.activityEnrollments.removeWhere((e) => e.caregiverId === id);
        app.db.serviceRequests.removeWhere((r) => r.caregiverId === id);
        await flush();
        titles.push(text(q('[data-role="for-you"] h3')));
      }
      expect(titles[0]).not.toBe('');
      expect(new Set(titles).size).toBe(1);
    });
  });

  describe('AC-CG-54: "Falar com a gente"', () => {
    it('João (telefone): o cartão "Prefere falar com a gente?" com o número em destaque', async () => {
      await open('cg_0003');
      const card = all('h2').find((h) => text(h) === 'Prefere falar com a gente?')?.closest('app-cg-card');
      expect(card).toBeDefined();
      expect(text(card?.querySelector('.today-phone'))).toBe('(34) 90000-0000');
      // CXC-025: o cartão sobe para o alto do dia (antes do compromisso) e a frase do protótipo só aparece no toque.
      expect(card?.closest('.today-main')).not.toBeNull();
      expect(card?.compareDocumentPosition(q('[data-role="next"]') as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(text(card)).not.toContain('No protótipo');
      // Quem já tem o telefone no alto não vê um segundo cartão de contato embaixo.
      expect(all('[data-role="contact-card"]')).toHaveLength(0);
      await click(card?.querySelector('button'));
      expect(TestBed.inject(ContactDialogService).isOpen()).toBe(true);
      expect(text(q('app-cg-contact-dialog'))).toContain('No protótipo, a ligação não é feita.');
      // Nenhum link tel: nem wa.me.
      expect(app.root.innerHTML).not.toMatch(/href="(tel:|https?:\/\/wa\.me)/);
    });

    it('os demais: botão de texto "Falar com a gente" que abre o diálogo', async () => {
      await open('cg_0012');
      expect(all('h2').map(text)).not.toContain('Prefere falar com a gente?');
      expect(text(q('main'))).toContain('Quer falar com a gente?');
      await click(buttonByText('Como falar com a gente'));
      expect(TestBed.inject(ContactDialogService).isOpen()).toBe(true);
    });
  });

  describe('AC-CG-55: duas colunas em tela larga', () => {
    it('o dia à esquerda (contato da equipe, compromisso, remédios); você à direita (humor, "Para você", falar com a gente)', async () => {
      await open('cg_0003', { layout: 'full' });
      const main = q('.today-main');
      const side = q('.today-side');
      expect(text(main)).toContain('Próximo compromisso');
      expect(text(main)).toContain('Remédios de hoje');
      expect(text(side)).toContain('Como você está hoje?');
      expect(text(side)).toContain('Para você');
      // Fora das duas colunas não sobra nenhum bloco de texto: tudo é herói, seção ou cartão.
      expect(all('.cg-stack > p, .cg-stack > div:not(.today-cols)')).toHaveLength(0);
      await open('cg_0001', { layout: 'full' });
      const note = q('app-cg-note.cg-note--care');
      expect(note?.closest('.today-main')).not.toBeNull();
      expect(note?.compareDocumentPosition(q('[data-role="next"]') as Node) ?? 0).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      // Quem não prefere telefone fecha o dia com o cartão "Quer falar com a gente?" na coluna de você.
      expect(q('[data-role="contact-card"]')?.closest('.today-side')).not.toBeNull();
    });
  });

  describe('docs/20, regras de exibição 1 a 3: o plano decide o que "Para você" convida, nunca aparece', () => {
    /** Quatro dias seguidos: o rodízio passa por todos os itens disponíveis para a pessoa. */
    const DAYS = ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07'];
    interface Seen { day: string; title: string; type: string | null; href: string; body: string }
    /** O convite de cada dia. Com `clear`, a pessoa fica sem inscrições (o convite não repete o que já é dela). */
    const invites = async (id: string, clear = false): Promise<Seen[]> => {
      const seen: Seen[] = [];
      for (const day of DAYS) {
        TestBed.resetTestingModule();
        app = await bootCaregiverApp(id, { url: '/cuidador/hoje', today: day });
        if (clear) {
          // Sem inscrições e sem serviço a avaliar (que ocuparia o lugar do convite).
          app.db.activityEnrollments.removeWhere((e) => e.caregiverId === id);
          app.db.serviceRequests.removeWhere((r) => r.caregiverId === id);
          await flush();
        }
        seen.push({
          day,
          title: text(q('[data-role="for-you"] h3')),
          type: q('[data-role="for-you"] app-cg-event-badge')?.getAttribute('data-type') ?? null,
          href: q('[data-role="for-you"] a.btn')?.getAttribute('href') ?? '',
          body: text(q('[data-role="for-you"]')),
        });
        expect(text(q('main')), `${id} ${day}`).not.toMatch(NEVER_IN_TODAY);
        // Livre e Essencial não veem terapia em grupo em lugar nenhum de Hoje.
        if (app.context.planId() === 'livre' || app.context.planId() === 'essencial') {
          expect(all('app-cg-event-badge[data-type="group_therapy"]'), `${id} ${day}`).toHaveLength(0);
        }
      }
      return seen;
    };
    const titlesOf = (kind: string): string[] =>
      // O nome que a tela mostra vem do núcleo: a terapia em grupo não tem tema, vale "Terapia em grupo com {quem conduz}".
      app.db.activities.query((a) => a.kind === kind).map((a) => activityName(a));

    it('a capacitação de Hoje cabe na cota: com 2 encontros e 1 de cota (Essencial) ela não vira convite "Sem custo"', async () => {
      // Sônia (Essencial, 2 encontros de capacitação por mês) entra na G9 (1 encontro, incluída): sobra 1 de cota, e a
      // próxima capacitação aberta, a G2, tem 2 encontros no mês. Ela sairia avulsa, então não pode virar convite.
      for (const day of DAYS) {
        TestBed.resetTestingModule();
        app = await bootCaregiverApp('cg_0016', { url: '/cuidador/hoje', today: day });
        app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0016');
        app.db.serviceRequests.removeWhere((r) => r.caregiverId === 'cg_0016');
        const activities = TestBed.inject(CaregiverActivitiesService);
        expect(activities.enroll('cg_0016', 'act_0009', { contractAccepted: true }), day).toMatchObject({ ok: true, offer: { kind: 'included' } });
        expect(app.context.quotas().trainings, day).toEqual({ limit: 2, used: 1, left: 1 });
        expect(activities.offerFor('cg_0016', app.db.activities.require('act_0002')), day).toMatchObject({ kind: 'paid', meetings: 2 });
        await flush();
        expect(q('[data-role="for-you"] app-cg-event-badge[data-type="training"]'), day).toBeNull();
        expect(text(q('[data-role="for-you"]')), day).not.toContain('Sem custo para você.');
      }
    });

    it('Livre (João, Raimunda) e Essencial (Sônia): nunca a conversa nem terapia em grupo; a leitura entra para todos', async () => {
      for (const id of ['cg_0003', 'cg_0018', 'cg_0016']) {
        const seen = await invites(id, true);
        const therapy = titlesOf('group_therapy');
        expect(seen.map((x) => x.title), id).not.toContain('Uma conversa só para você');
        seen.forEach((x) => expect(therapy, `${id} ${x.day}`).not.toContain(x.title));
        expect(seen.some((x) => x.type === 'group_therapy'), id).toBe(false);
        expect(seen.some((x) => /Leitura de \d+ minuto/.test(x.title)), id).toBe(true);
      }
    });

    it('Livre: só a leitura (a capacitação é só avulsa); Essencial recebe a capacitação incluída; Sustenta, a conversa e a terapia em grupo', async () => {
      const livre = await invites('cg_0003', true);
      expect(livre.some((x) => x.type === 'training')).toBe(false);
      livre.forEach((x) => {
        expect(x.type, x.day).toBeNull();
        expect(x.title, x.day).toMatch(/Leitura de \d+ minuto/);
        expect(x.body, x.day).not.toContain('Sem custo para você.');
      });
      const essencial = await invites('cg_0016', true);
      expect(essencial.some((x) => x.type === 'training')).toBe(true);
      const sustenta = await invites('cg_0027', true);
      expect(sustenta.map((x) => x.title)).toContain('Uma conversa só para você');
      expect(sustenta.some((x) => x.type === 'group_therapy')).toBe(true);
      sustenta.filter((x) => x.type === 'training').forEach((x) => expect(text(q('main')), x.day).not.toContain('R$'));
    });

    it('o convite de terapia em grupo (Cuida e Sustenta) leva o selo do tipo, com o nome escrito, e leva à atividade', async () => {
      const seen = await invites('cg_0027', true);
      const group = seen.find((x) => x.type === 'group_therapy');
      expect(group).toBeDefined();
      expect(titlesOf('group_therapy')).toContain(group?.title);
      TestBed.resetTestingModule();
      app = await bootCaregiverApp('cg_0027', { url: '/cuidador/hoje', today: group?.day ?? DAYS[0] });
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0027');
      app.db.serviceRequests.removeWhere((r) => r.caregiverId === 'cg_0027');
      await flush();
      const badge = q('[data-role="for-you"] app-cg-event-badge');
      expect(badge?.getAttribute('data-type')).toBe('group_therapy');
      expect(text(badge)).toBe('Terapia em grupo');
      expect(group?.href).toMatch(/^\/cuidador\/cuidar-de-mim\/grupos\?atividade=act_\d+$/);
      // Quem conduz, pelo nome e sem "Dr."/"Dra.": "Com Gustavo Medeiros." no lugar de "Com o psicólogo da Nexus.".
      const activityId = /atividade=(act_\d+)/.exec(group?.href ?? '')?.[1] ?? '';
      const leader = app.db.activities.get(activityId)?.leaders[0]?.name ?? '';
      expect(leader).not.toBe('');
      expect(text(q('[data-role="for-you"]'))).toContain(`Com ${leader}.`);
      expect(text(q('[data-role="for-you"]'))).not.toContain('Com o psicólogo da Nexus.');
      expect(text(q('[data-role="for-you"]'))).not.toMatch(/Dra?\./);
    });

    it('encontro em que a pessoa já está inscrita não é convite', async () => {
      // Elza (Sustenta) está na G2 (capacitação) e na G3 (terapia em grupo): nenhuma das duas vira convite.
      const seen = await invites('cg_0027');
      const mine = new Set(
        app.db.activityEnrollments.query((e) => e.caregiverId === 'cg_0027' && e.status === 'enrolled').map((e) => e.activityId),
      );
      expect(mine.size).toBeGreaterThan(0);
      seen.forEach((x) => {
        const id = /atividade=(act_\d+)/.exec(x.href)?.[1];
        expect(id ? mine.has(id) : false, x.day).toBe(false);
      });
    });

    it('o encontro em que a pessoa está inscrita entra em "Próximo compromisso" com o selo do tipo e leva a Encontros', async () => {
      await open('cg_0027', { layout: 'full' });
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      app.db.careSessions.removeWhere((x) => x.caregiverId === 'cg_0027');
      await flush();
      const expected = enrolledMeetingsOf(app.db.activities.list(), app.db.activityEnrollments.list(), 'cg_0027', app.clock.now())[0];
      expect(expected).toBeDefined();
      const next = q('[data-role="next"]');
      expect(text(next)).toContain(expected?.title ?? '??');
      expect(next?.querySelector('app-cg-event-badge')?.getAttribute('data-type')).toBe(expected?.type);
      expect(next?.querySelector('a.cg-card--link')?.getAttribute('href')).toBe(`/cuidador/cuidar-de-mim/grupos?atividade=${expected?.activityId}`);
      expect(text(next)).not.toMatch(NEVER_IN_TODAY);
    });

    it('nenhuma pessoa de demonstração vê "Disponível no plano", cadeado, "a partir do plano" ou "premium" em Hoje', async () => {
      for (const id of ['cg_0001', 'cg_0002', 'cg_0003', 'cg_0027', 'cg_0024', 'cg_0016', 'cg_0004']) {
        await open(id);
        expect(text(q('main')), id).not.toMatch(/Disponível no plano|a partir do plano|premium|Ver os planos/i);
        expect(all('app-cg-plan-lock, .cg-plan-lock, svg[data-icon="lock"]'), id).toHaveLength(0);
      }
    });
  });

  it('CXC-028: quem retirou a autorização de saúde lê, em uma linha, que o humor está pausado; quem autorizou não vê a linha', async () => {
    await open('cg_0016');
    expect(app.context.consentStatus('health_data')).toBe('revoked');
    expect(text(q('[data-role="mood-paused"]'))).toContain('O humor do dia está pausado');
    expect(q('app-cg-mood')).toBeNull();
    expect(q('[data-role="mood-paused"] a[href="/cuidador/cuidar-de-mim/como-estou"]')).not.toBeNull();
    TestBed.resetTestingModule();
    await open('cg_0001');
    expect(q('[data-role="mood-paused"]')).toBeNull();
    expect(q('app-cg-mood')).not.toBeNull();
  });

  it('sem conexão, uma nota suave diz que os dados continuam neste navegador; com a conexão de volta, ela some', async () => {
    await open('cg_0001');
    expect(text(q('main'))).not.toContain('Você está sem conexão.');
    window.dispatchEvent(new Event('offline'));
    await flush();
    expect(text(q('app-cg-note.cg-note--soft'))).toContain('Você está sem conexão. Seus dados continuam neste navegador.');
    expect(all('.cg-note--error')).toHaveLength(0);
    window.dispatchEvent(new Event('online'));
    await flush();
    expect(text(q('main'))).not.toContain('Você está sem conexão.');
  });

  it('a caixa "Administrado" existe também para quem tem a letra Bem grande', async () => {
    await open('cg_0001');
    app.context.setFontScale('xlarge');
    await flush();
    expect(q('app-caregiver-shell')?.getAttribute('data-text')).toBe('xlarge');
    expect(all('.cg-dose input.cg-dose__input').length).toBeGreaterThan(0);
  });

  describe('AC-R27-148 a 151: o ícone do compromisso no cartão "Próximo compromisso"', () => {
    const nextIcon = (): string | null | undefined => q('[data-role="next"] .cg-card__badge use')?.getAttribute('href');

    it('o cartão leva o ícone do compromisso (não mais o calendário fixo) e o nome dele para o leitor de tela', async () => {
      await open('cg_0001');
      const elderId = app.context.elderId() as string;
      app.db.careAppointments.removeWhere((a) => a.elderId === elderId);
      app.db.careSessions.removeWhere((s) => s.caregiverId === 'cg_0001');
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0001');
      app.db.careAppointments.create({ elderId, title: 'Curativo da perna', at: '2026-11-04T15:00:00-03:00', kind: 'nursing', reminder: true });
      await flush();
      const card = q('[data-role="next"]');
      expect(card?.getAttribute('data-kind')).toBe('nursing');
      expect(nextIcon()).toBe('icons/sprite.svg#i-syringe');
      expect(text(card)).toContain('Enfermagem: Curativo da perna');
      expect(text(card?.querySelector('.sr-only'))).toBe('Enfermagem:');
      // Quando o nome digitado já é o do compromisso, o prefixo não repete.
      app.db.careAppointments.updateWhere((a) => a.elderId === elderId, { title: 'Enfermagem' });
      await flush();
      expect(q('[data-role="next"] .today-when__what .sr-only')).toBeNull();
    });

    it('AC-R27-151: no plano Livre um compromisso antigo de serviço da rede aparece com o ícone e o nome de "Consulta ou compromisso"; o dado não muda', async () => {
      await open('cg_0003');
      const elderId = app.context.elderId() as string;
      app.db.careAppointments.removeWhere((a) => a.elderId === elderId);
      const created = app.db.careAppointments.create({ elderId, title: 'Fisioterapia antiga', at: '2026-11-04T15:00:00-03:00', kind: 'physiotherapy', reminder: true });
      await flush();
      expect(q('[data-role="next"]')?.getAttribute('data-kind')).toBe('appointment');
      expect(nextIcon()).toBe('icons/sprite.svg#i-calendar-check');
      expect(text(q('[data-role="next"]'))).toContain('Consulta ou compromisso: Fisioterapia antiga');
      expect(app.db.careAppointments.require(created.id).kind).toBe('physiotherapy');
    });
  });
});
