import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '../../../shared/ui/overlay/toast.service';
import { FakeStorage } from '../../../core/testing/test-helpers';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import { dayCardHeading, dayHeading, suggestedWhen, whenEcho, whenText } from './state/agenda-format';
import { AgendaError, AgendaService } from './state/agenda.service';
import {
  MedicationError,
  MedicationService,
  medicationProblems,
  normalizeTimes,
} from './state/medication.service';
import { ROUTES } from './routine.routes';

const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** As frases que nunca aparecem nestas telas (sem orientação de dose, sem alarme). */
const NEVER_HERE = /diagn|alerta|vencid|atrasad|urgente|pontos|pontua|sobrecarga|aumente|reduza|pare de tomar|troque o/i;

describe('Rotina (UX C5 e C6)', () => {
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
  const open = async (id: string, url: string, options: { time?: string; today?: string } = {}): Promise<void> => {
    TestBed.resetTestingModule();
    app = await bootCaregiverApp(id, { url, ...options });
  };
  /** A folha aberta (a única `dialog[open]`). */
  const sheet = (): HTMLElement => {
    const found = all('dialog[open]');
    expect(found).toHaveLength(1);
    return found[0] as HTMLElement;
  };
  const inSheet = <T extends Element = HTMLElement>(selector: string): T => {
    const el = sheet().querySelector<T>(selector);
    if (!el) {
      throw new Error(`não achei ${selector} na folha`);
    }
    return el;
  };
  const sheetButton = (label: string): HTMLElement => {
    const el = Array.from(sheet().querySelectorAll<HTMLElement>('button, a')).find((b) => text(b) === label);
    if (!el) {
      throw new Error(`não achei o botão "${label}" na folha`);
    }
    return el;
  };
  const type = async (el: HTMLInputElement, value: string): Promise<void> => {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  const buttonByText = (label: string): HTMLElement | undefined =>
    all<HTMLElement>('button, a').find((b) => text(b) === label);
  const toastMessages = (): string[] => TestBed.inject(ToastService).toasts().map((t) => t.message);

  afterEach(() => TestBed.resetTestingModule());

  it('exporta as rotas da área', () => {
    expect(ROUTES.length).toBeGreaterThan(0);
  });

  const cases = [
    { url: '/cuidador/rotina', final: '/cuidador/rotina/agenda', title: 'Agenda' },
    { url: '/cuidador/rotina/agenda', final: '/cuidador/rotina/agenda', title: 'Agenda' },
    { url: '/cuidador/rotina/remedios', final: '/cuidador/rotina/remedios', title: 'Remédios' },
  ];
  cases.forEach((c) => {
    it(`abre ${c.url}${c.url === c.final ? '' : ` e vai a ${c.final}`} com o título "${c.title}"`, async () => {
      await open('cg_0001', c.url);
      expect(app.router.url).toBe(c.final);
      expect(text(q('main h1'))).toBe('Rotina');
      expect(document.title).toContain(c.title);
    });
  });

  describe('regras puras e serviços', () => {
    it('o título de cada dia: Hoje, Amanhã e "sex, 06/11"', () => {
      expect(dayHeading('2026-11-04', '2026-11-04')).toBe('Hoje, qua 04/11');
      expect(dayHeading('2026-11-05', '2026-11-04')).toBe('Amanhã, qui 05/11');
      expect(dayHeading('2026-11-06', '2026-11-04')).toBe('sex, 06/11');
      expect(dayHeading('2027-01-08', '2026-11-04')).toBe('sex, 08/01/2027');
      expect(whenText('2026-11-06T15:00:00-03:00', '2026-11-04')).toBe('sex, 06/11, às 15:00');
    });

    it('o título do dia escolhido no calendário: Hoje, Amanhã e "Sexta, 6 de novembro"', () => {
      expect(dayCardHeading('2026-11-04', '2026-11-04')).toBe('Hoje, 4 de novembro');
      expect(dayCardHeading('2026-11-05', '2026-11-04')).toBe('Amanhã, 5 de novembro');
      expect(dayCardHeading('2026-11-06', '2026-11-04')).toBe('Sexta, 6 de novembro');
      expect(dayCardHeading('2026-11-08', '2026-11-04')).toBe('Domingo, 8 de novembro');
      expect(dayCardHeading('2026-11-03', '2026-11-04')).toBe('Terça, 3 de novembro');
      expect(dayCardHeading('2027-01-08', '2026-11-04')).toBe('Sexta, 8 de janeiro de 2027');
    });

    it('"Quando": o eco por extenso e a hora sugerida ao vir do calendário (AC-R27-146)', () => {
      expect(whenEcho('2026-11-27T14:00')).toBe('Sexta-feira, 27 de novembro de 2026, às 14:00');
      expect(whenEcho('2027-01-03T08:05')).toBe('Domingo, 3 de janeiro de 2027, às 08:05');
      // Vazio, incompleto ou com dia que não existe: sem eco.
      expect(['', '2026-11-27', '2026-02-31T10:00', 'abc'].map((value) => whenEcho(value))).toEqual(['', '', '', '']);
      // Outro dia: 09:00. Hoje: a próxima hora cheia; se ela já é amanhã, o minuto de agora.
      expect(suggestedWhen('2026-11-12', '2026-11-04T12:00:00-03:00')).toBe('2026-11-12T09:00');
      expect(suggestedWhen('2026-11-04', '2026-11-04T12:20:00-03:00')).toBe('2026-11-04T13:00');
      expect(suggestedWhen('2026-11-04', '2026-11-04T23:40:00-03:00')).toBe('2026-11-04T23:40');
    });

    it('remédio: sem nome ou sem horário não passa; horários sem repetição e em ordem', () => {
      expect(medicationProblems({ name: ' ', times: [] })).toEqual(['name_required', 'times_required']);
      expect(medicationProblems({ name: 'Losartana', times: ['25:00'] })).toEqual(['time_format']);
      expect(medicationProblems({ name: 'Losartana', times: ['08:00'] })).toEqual([]);
      expect(normalizeTimes(['20:00', '08:00', '08:00'])).toEqual(['08:00', '20:00']);
    });

    it('a agenda valida na borda e devolve o que foi tirado para o "Desfazer"', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const agenda = TestBed.inject(AgendaService);
      const elderId = app.context.elderId() as string;
      expect(() => agenda.add(elderId, { title: '', kind: 'appointment', when: '2026-11-03T10:00', place: '', reminder: true })).toThrow(AgendaError);
      const created = agenda.add(elderId, { title: '  Exame  ', kind: 'appointment', when: '2026-11-07T09:00', place: ' Laboratório ', reminder: true });
      expect(created.title).toBe('Exame');
      expect(created.place).toBe('Laboratório');
      expect(created.at).toBe('2026-11-07T09:00:00-03:00');
      const removed = agenda.remove(created.id);
      expect(app.db.careAppointments.get(created.id)).toBeUndefined();
      agenda.restore(removed);
      expect(app.db.careAppointments.get(created.id)?.title).toBe('Exame');
    });

    it('"Alterar o horário da administração" só aceita hora no formato certo e que já passou', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      const meds = TestBed.inject(MedicationService);
      const check = app.db.doseChecks.find((d) => d.date === '2026-11-04' && d.time === '08:00');
      expect(check).toBeDefined();
      expect(() => meds.changeGivenTime(check?.id ?? '', '8h')).toThrow(MedicationError);
      expect(() => meds.changeGivenTime(check?.id ?? '', '18:00')).toThrow('Esta hora ainda não chegou. Informe a hora em que o remédio foi administrado.');
      expect(meds.changeGivenTime(check?.id ?? '', '09:15').givenAt).toBe('2026-11-04T09:15:00-03:00');
    });
  });

  /** Escolhe um dia no calendário (um toque no botão do dia). */
  const pickDay = async (date: string): Promise<void> => {
    await click(q(`[data-date="${date}"]`));
  };
  /** Abre a Agenda e passa para a lista (o alternador "Lista"). */
  const openList = async (id: string, url: string, options: { time?: string; today?: string } = {}): Promise<void> => {
    await open(id, url, options);
    await click(buttonByText('Lista'));
  };
  const selectedHeading = (): string => text(q('#agenda-selected-day'));
  const dateAfter = (date: string): string => {
    const next = new Date(`${date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return next.toISOString().slice(0, 10);
  };
  /** O primeiro dia a partir de `from` em que a pessoa idosa e o cuidador não têm nada marcado. */
  const freeDay = (from: string): string => {
    const busy = new Set<string>([
      ...app.db.careAppointments.list().map((a) => a.at.slice(0, 10)),
      ...app.db.careSessions.list().map((x) => x.startAt.slice(0, 10)),
      ...app.db.activities.list().flatMap((a) => a.meetings.map((m) => m.startAt.slice(0, 10))),
    ]);
    let date = from;
    while (busy.has(date)) {
      date = dateAfter(date);
    }
    return date;
  };
  const monthTitle = (): string => text(q('.cg-cal__title'));

  describe('Agenda em calendário: AC-CG-57', () => {
    it('h1 "Rotina", as duas abas, o alternador, o calendário do mês e o botão primário do dia', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      expect(text(q('main h1'))).toBe('Rotina');
      const tabs = all('[role="tab"]');
      expect(tabs.map(text)).toEqual(['Agenda', 'Remédios']);
      expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
      expect(q('[role="tablist"]')).not.toBeNull();
      expect(q('[role="tabpanel"]')?.getAttribute('aria-labelledby')).toBe('routine-tab-agenda');
      // O alternador: Calendário (marcado) e Lista.
      const toggles = all('.routine-view__btn');
      expect(toggles.map(text)).toEqual(['Calendário', 'Lista']);
      expect(toggles.map((t) => t.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
      expect(q('.routine-view')?.getAttribute('aria-label')).toBe('Ver a agenda como');
      // O calendário do mês de hoje, com hoje escolhido.
      expect(q('app-cg-calendar [role="grid"]')).not.toBeNull();
      expect(monthTitle()).toBe('novembro de 2026');
      expect(q('[data-date="2026-11-04"]')?.getAttribute('aria-current')).toBe('date');
      expect(q('[data-date="2026-11-04"]')?.closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true');
      // Um só botão primário na tela: o do dia.
      expect(all('.routine-panel button.btn--primary').map(text)).toEqual(['Adicionar compromisso neste dia']);
      // O cartão do dia: hoje, com o compromisso de hoje da Ana.
      expect(selectedHeading()).toBe('Hoje, 4 de novembro');
      expect(all('.routine-selected app-cg-row').map((r) => text(r.querySelector('.cg-row__title')))).toEqual(['16:00 Sessão de fisioterapia']);
      // Em calendário não há títulos de grupo da lista.
      expect(all('main h2.routine-day')).toHaveLength(0);
    });

    it('as setas movem entre as abas', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const first = q('#routine-tab-agenda') as HTMLElement;
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await flush();
      expect(app.router.url).toBe('/cuidador/rotina/remedios');
    });

    it('compromisso de hoje cuja hora já passou leva a etiqueta neutra "Já passou" (CXC-001), sem vermelho', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda', { time: '19:00' });
      const late = q('.routine-late');
      expect(text(late)).toBe('Já passou');
      expect(late?.querySelector('svg')).not.toBeNull();
      expect(all('.cg-note--error')).toHaveLength(0);
    });

    it('tocar noutro dia mostra a lista dele; o dia fica marcado e o cartão diz qual é', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { title: string };
      await pickDay('2026-11-05');
      expect(selectedHeading()).toBe('Amanhã, 5 de novembro');
      expect(all('.routine-selected app-cg-row').some((r) => text(r).includes(apt.title))).toBe(true);
      expect(q('[data-date="2026-11-05"]')?.closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true');
      expect(q('[data-date="2026-11-04"]')?.closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('false');
      await pickDay('2026-11-06');
      expect(selectedHeading()).toBe('Sexta, 6 de novembro');
      // O compromisso de amanhã não aparece mais no cartão.
      expect(all('.routine-selected app-cg-row').some((r) => text(r).includes(apt.title))).toBe(false);
    });

    it('dia vazio: "Nada marcado para este dia" e o botão de adicionar continua ali', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await pickDay(freeDay('2026-11-12'));
      expect(text(q('.routine-selected .cg-note'))).toBe('Nada marcado para este dia');
      expect(all('.routine-selected app-cg-row')).toHaveLength(0);
      expect(all('.routine-panel button.btn--primary').map(text)).toEqual(['Adicionar compromisso neste dia']);
    });

    it('as marcas do calendário dizem o tipo no rótulo: a fisioterapia de hoje, a consulta de amanhã e a conversa "Para você"', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      expect(q('[data-date="2026-11-04"]')?.getAttribute('aria-label')).toBe('4 de novembro, quarta-feira, hoje, 1 compromisso: Fisioterapia');
      expect(q('[data-date="2026-11-05"]')?.getAttribute('aria-label')).toContain('1 compromisso: Consulta');
      expect(q('[data-date="2026-11-09"]')?.getAttribute('aria-label')).toContain('Para você');
      // A legenda só traz os tipos que aparecem no mês.
      expect(all('.cg-cal__legend li').map(text)).toEqual(expect.arrayContaining(['Consulta ou compromisso', 'Fisioterapia', 'Para você']));
    });

    it('sem compromisso nenhum: o calendário aparece, sem legenda, e o dia diz que não há nada marcado', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      // A conversa com o psicólogo que o seed deixa para a Ana também é compromisso.
      app.db.careSessions.removeWhere((x) => x.caregiverId === app.context.caregiverId());
      // Os encontros em que a pessoa está inscrita também entram na agenda (docs/20).
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === app.context.caregiverId());
      await flush();
      expect(q('app-cg-calendar')).not.toBeNull();
      expect(q('.cg-cal__legend')).toBeNull();
      expect(all('.cg-cal__mark')).toHaveLength(0);
      expect(text(q('.routine-selected .cg-note'))).toBe('Nada marcado para este dia');
      expect(all('.routine-panel button.btn--primary').map(text)).toEqual(['Adicionar compromisso neste dia']);
    });

    it('dia que já passou: só se lê, sem botão de adicionar (não se marca compromisso no passado)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      app.db.careAppointments.create({
        elderId: app.context.elderId() as string,
        title: 'Consulta de ontem',
        at: '2026-11-03T10:00:00-03:00',
        kind: 'appointment',
        reminder: true,
      });
      await flush();
      await pickDay('2026-11-03');
      expect(selectedHeading()).toBe('Terça, 3 de novembro');
      expect(text(q('.routine-selected'))).toContain('Consulta de ontem');
      expect(all('.routine-selected app-cg-row')).toHaveLength(0);
      expect(all('.routine-selected .routine-plain')).toHaveLength(1);
      expect(all('.routine-panel button.btn--primary')).toHaveLength(0);
    });

    it('o teclado leva ao dia: seta, Enter e o cartão muda', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const today = q('[data-date="2026-11-04"]') as HTMLElement;
      today.focus();
      today.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      await flush();
      const next = q('[data-date="2026-11-05"]') as HTMLElement;
      expect(document.activeElement).toBe(next);
      next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await flush();
      expect(selectedHeading()).toBe('Amanhã, 5 de novembro');
    });

    it('Hoje, no calendário, volta ao dia de hoje; Próximo mês não troca o dia do cartão', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await pickDay('2026-11-06');
      await click(all('app-cg-calendar button').find((b) => b.getAttribute('aria-label') === 'Próximo mês'));
      expect(monthTitle()).toBe('dezembro de 2026');
      expect(selectedHeading()).toBe('Sexta, 6 de novembro');
      await click(all('app-cg-calendar button').find((b) => text(b) === 'Hoje'));
      expect(monthTitle()).toBe('novembro de 2026');
      expect(selectedHeading()).toBe('Hoje, 4 de novembro');
    });

    it('abre o formulário direto com ?novo=1, vindo de Hoje (com "Quando" em branco)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda?novo=1');
      expect(sheet().querySelector('.cg-sheet__title')?.textContent).toContain('Novo compromisso');
      expect(inSheet<HTMLInputElement>('#apt-when').value).toBe('');
    });
  });

  describe('Agenda em calendário: AC-CG-58 a 63', () => {
    /** Preenche o formulário novo: o ícone (pela posição; -1 deixa o que veio escolhido), o nome e o "Quando" (um campo só). */
    const fillNew = async (title: string, kind: number, date: string, time: string): Promise<void> => {
      if (kind >= 0) {
        await click(sheet().querySelectorAll<HTMLInputElement>('#apt-kind input[type="radio"]')[kind]);
      }
      await type(inSheet<HTMLInputElement>('#apt-title'), title);
      await type(inSheet<HTMLInputElement>('#apt-when'), `${date}T${time}`);
    };
    const addButton = (): HTMLElement | undefined => buttonByText('Adicionar compromisso neste dia');
    const kindNames = (): string[] => Array.from(sheet().querySelectorAll('#apt-kind .cg-kind__name')).map(text);
    const kindIcons = (): string[] =>
      Array.from(sheet().querySelectorAll('#apt-kind .cg-kind .cg-badge use')).map((use) => use.getAttribute('href') ?? '');

    it('AC-R27-143, 144 e 146: "Adicionar compromisso neste dia" abre com "Consulta ou compromisso" escolhida e "Quando" já no dia, pedindo para conferir a hora', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const day = freeDay('2026-11-12');
      await pickDay(day);
      await click(addButton());
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Novo compromisso');
      // Um campo só: um rótulo ("Quando"), um controle e nenhum campo "Dia" nem "Hora".
      const when = inSheet<HTMLInputElement>('#apt-when');
      expect(when.type).toBe('datetime-local');
      expect(sheet().querySelector('#apt-date, #apt-time')).toBeNull();
      expect(Array.from(sheet().querySelectorAll('.field__label')).map(text)).toEqual(['Nome do compromisso', 'Quando', 'Local ou profissional (opcional)']);
      // O dia do calendário já vem em "Quando", com uma hora sugerida que a pessoa VÊ e confere (nunca assumida em silêncio).
      expect(when.value).toBe(`${day}T09:00`);
      expect(text(inSheet('[data-role="when-echo"]'))).toBe(`${whenEcho(`${day}T09:00`)}. Confira a hora.`);
      expect(whenEcho('2026-11-12T09:00')).toBe('Quinta-feira, 12 de novembro de 2026, às 09:00');
      expect(text(sheet())).toContain('Dia escolhido no calendário. Confira a hora.');
      await type(when, `${day}T15:30`);
      expect(text(inSheet('[data-role="when-echo"]'))).toBe(whenEcho(`${day}T15:30`));
      expect(text(sheet())).toContain('Toque no campo para escolher o dia e a hora.');
      // O resto vem em branco, "Consulta ou compromisso" escolhida e o lembrete ligado.
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('');
      const checked = Array.from(sheet().querySelectorAll<HTMLInputElement>('#apt-kind input[type="radio"]:checked'));
      expect(checked.map((input) => input.value)).toEqual(['appointment']);
      expect(inSheet('app-cg-switch button').getAttribute('aria-checked')).toBe('true');
    });

    it('AC-R27-139, 140 e 141: o compromisso é escolhido por ícone com o nome embaixo (11 para quem tem a Rede, sem Psicologia); a palavra "Tipo" não aparece', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await pickDay('2026-11-12');
      await click(addButton());
      // Ana (Cuida) tem a Rede: "Consulta ou compromisso", "Terapia" e os serviços da rede, na ordem da busca.
      expect(kindNames()).toEqual([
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
      // Os 11 ícones são diferentes entre si, e a Farmácia usa o frasco (o comprimido é o da dose de remédio).
      const icons = kindIcons();
      expect(icons).toHaveLength(11);
      expect(new Set(icons).size).toBe(11);
      expect(icons[6]).toBe('icons/sprite.svg#i-pill-bottle');
      expect(icons).not.toContain('icons/sprite.svg#i-pill');
      // Grupo de opção ÚNICA com rádios nativos (as setas funcionam) e nome acessível próprio.
      const group = inSheet<HTMLFieldSetElement>('fieldset#apt-kind');
      expect(text(group.querySelector('legend'))).toBe('Qual é o compromisso?');
      const radios = Array.from(group.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      expect(radios).toHaveLength(11);
      expect(new Set(radios.map((r) => r.name)).size).toBe(1);
      // A palavra "Tipo" não existe na folha (rótulo, legenda nem erro).
      expect(text(sheet())).not.toMatch(/(^|[^A-Za-zÀ-ÿ])tipo([^A-Za-zÀ-ÿ]|$)/i);
      // A opção escolhida tem a marca do visto e a classe do contorno: nunca só cor.
      const chosen = (): Element[] => Array.from(group.querySelectorAll('.cg-kind.is-selected'));
      expect(chosen().map((c) => text(c.querySelector('.cg-kind__name')))).toEqual(['Consulta ou compromisso']);
      expect(chosen()[0]?.querySelector('.cg-kind__mark svg')).not.toBeNull();
      await click(radios[2]);
      expect(chosen().map((c) => text(c.querySelector('.cg-kind__name')))).toEqual(['Fisioterapia']);
      expect(group.querySelectorAll('.cg-kind__mark')).toHaveLength(1);
      // Com o nome vazio, o ícone escolhido preenche o nome; o que a pessoa escreveu nunca é trocado.
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Fisioterapia');
      await click(radios[5]);
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Enfermagem');
      await type(inSheet<HTMLInputElement>('#apt-title'), 'Curativo da perna');
      await click(radios[7]);
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Curativo da perna');
      // AC-R27-155: escolher um serviço da rede não abre a Rede, não mostra profissional e não cria pedido.
      expect(app.router.url).toBe('/cuidador/rotina/agenda');
      expect(sheet().querySelector('a[href*="/rede"]')).toBeNull();
      expect(text(sheet())).not.toMatch(/profissional bem avaliado|pedir serviço|solicitar serviço/i);
    });

    it('adicionar: nome, ícone e "Quando" com o dia já escolhido; aparece no dia certo com o ícone, faixa de 8 s e "Desfazer"', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await pickDay('2026-11-12');
      await click(addButton());
      // "Receber lembrete" vem ligado (AC-CG-62).
      expect(inSheet('app-cg-switch button').getAttribute('aria-checked')).toBe('true');
      await fillNew('Consulta com o dentista', -1, '2026-11-12', '15:30');
      await click(sheetButton('Salvar compromisso'));
      expect(all('dialog[open]')).toHaveLength(0);
      const created = app.db.careAppointments.find((a) => a.title === 'Consulta com o dentista');
      // AC-R27-145: o instante gravado é o escolhido em "Quando".
      expect(created?.at).toBe('2026-11-12T15:30:00-03:00');
      expect(created?.kind).toBe('appointment');
      expect(created?.reminder).toBe(true);
      expect(created?.elderId).toBe(app.context.elderId());
      expect(selectedHeading()).toBe('Quinta, 12 de novembro');
      const row = all('app-cg-row').find((r) => text(r).includes('15:30 Consulta com o dentista'));
      expect(row).toBeDefined();
      // AC-R27-148 e 149: a linha leva o ícone do compromisso e o nome dele no nome acessível.
      expect(row?.querySelector('.cg-row__icon use')?.getAttribute('href')).toBe('icons/sprite.svg#i-calendar-check');
      expect(text(row?.querySelector('[data-role="row-prefix"]'))).toBe('Consulta ou compromisso:');
      // O dia ganhou o ícone do compromisso e o nome no rótulo de leitor de tela.
      const dayButton = q('[data-date="2026-11-12"]');
      expect(dayButton?.getAttribute('aria-label')).toContain('1 compromisso: Consulta ou compromisso');
      expect(dayButton?.querySelector('.cg-cal__marks use')?.getAttribute('href')).toBe('icons/sprite.svg#i-calendar-check');
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe('Compromisso salvo.');
      expect(toast?.action?.label).toBe('Desfazer');
      expect(toast?.durationMs).toBe(8000);
      toast?.action?.run();
      await flush();
      expect(app.db.careAppointments.find((a) => a.title === 'Consulta com o dentista')).toBeUndefined();
      expect(q('[data-date="2026-11-12"]')?.getAttribute('aria-label')).not.toContain('compromisso');
    });

    it('AC-R27-142 e 151: no plano Livre só existem "Consulta ou compromisso" e "Terapia"; um compromisso antigo de serviço da rede aparece como "Consulta ou compromisso" e o dado não muda', async () => {
      await open('cg_0003', '/cuidador/rotina/agenda');
      await click(addButton());
      expect(kindNames()).toEqual(['Consulta ou compromisso', 'Terapia']);
      expect(kindIcons()).toEqual(['icons/sprite.svg#i-calendar-check', 'icons/sprite.svg#i-heart-handshake']);
      expect(inSheet('#apt-kind').classList.contains('cg-kinds--pair')).toBe(true);
      await click(sheetButton('Cancelar'));
      const created = app.db.careAppointments.create({ elderId: app.context.elderId() as string, title: 'Fisioterapia antiga', at: '2026-11-30T10:00:00-03:00', kind: 'physiotherapy', reminder: false });
      await flush();
      const dayButton = q('[data-date="2026-11-30"]');
      expect(dayButton?.getAttribute('aria-label')).toContain('1 compromisso: Consulta ou compromisso');
      expect(dayButton?.querySelector('.cg-cal__marks use')?.getAttribute('href')).toBe('icons/sprite.svg#i-calendar-check');
      expect(app.db.careAppointments.require(created.id).kind).toBe('physiotherapy');
      // Remarcar o compromisso antigo continua valendo (o tipo guardado não é trocado nem recusado).
      const agenda = TestBed.inject(AgendaService);
      const moved = agenda.update(created.id, { title: 'Fisioterapia antiga', kind: 'physiotherapy', when: '2026-12-01T10:00', place: '', reminder: false });
      expect(moved.after.kind).toBe('physiotherapy');
      expect(moved.after.at).toBe('2026-12-01T10:00:00-03:00');
    });

    it('risco fechado do lote A: a gravação direta não aceita compromisso de serviço da rede para o Livre, nem ao criar nem ao trocar', async () => {
      await open('cg_0003', '/cuidador/rotina/agenda');
      const agenda = TestBed.inject(AgendaService);
      const elderId = app.context.elderId() as string;
      const before = app.db.careAppointments.list().length;
      let error: unknown;
      try {
        agenda.add(elderId, { title: 'Fisioterapia', kind: 'physiotherapy', when: '2026-11-20T10:00', place: '', reminder: true });
      } catch (caught) {
        error = caught;
      }
      expect(error).toBeInstanceOf(AgendaError);
      expect((error as AgendaError).problems).toEqual(['kind_not_allowed']);
      expect(app.db.careAppointments.list()).toHaveLength(before);
      // Os dois do Livre gravam.
      const ok = agenda.add(elderId, { title: 'Consulta', kind: 'appointment', when: '2026-11-20T10:00', place: '', reminder: true });
      expect(agenda.add(elderId, { title: 'Sessão', kind: 'therapy', when: '2026-11-21T10:00', place: '', reminder: true }).kind).toBe('therapy');
      // Trocar um compromisso do Livre para um da rede também é recusado.
      expect(() => agenda.update(ok.id, { title: 'Consulta', kind: 'nursing', when: '2026-11-20T10:00', place: '', reminder: true })).toThrow(AgendaError);
      expect(app.db.careAppointments.require(ok.id).kind).toBe('appointment');
      // Quem tem a Rede grava os serviços da rede.
      await open('cg_0001', '/cuidador/rotina/agenda');
      const paid = TestBed.inject(AgendaService).add(app.context.elderId() as string, { title: 'Fisioterapia', kind: 'physiotherapy', when: '2026-11-20T10:00', place: '', reminder: true });
      expect(paid.kind).toBe('physiotherapy');
    });

    it('adicionar em outro mês: o calendário acompanha o dia (e o mês) do que foi salvo', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await click(addButton());
      await fillNew('Vacina da gripe', 3, '2027-01-15', '09:00');
      await click(sheetButton('Salvar compromisso'));
      expect(monthTitle()).toBe('janeiro de 2027');
      expect(selectedHeading()).toBe('Sexta, 15 de janeiro de 2027');
      expect(q('[data-date="2027-01-15"]')?.closest('[role="gridcell"]')?.getAttribute('aria-selected')).toBe('true');
      expect(all('.routine-selected app-cg-row').map((r) => text(r.querySelector('.cg-row__title')))).toEqual(['09:00 Vacina da gripe']);
    });

    it('"Local ou profissional" é opcional e aparece como apoio do compromisso', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await click(addButton());
      await fillNew('Fisioterapia', 2, '2026-11-10', '10:00');
      await type(inSheet<HTMLInputElement>('#apt-place'), 'Clínica Movimento Vital');
      await click(sheetButton('Salvar compromisso'));
      const row = all('app-cg-row').find((r) => text(r).includes('10:00 Fisioterapia'));
      expect(text(row?.querySelector('.cg-row__desc'))).toBe('Clínica Movimento Vital');
      // O nome digitado já é o nome do compromisso: o prefixo de leitor de tela não repete.
      expect(row?.querySelector('[data-role="row-prefix"]')).toBeNull();
      expect(row?.querySelector('.cg-row__icon use')?.getAttribute('href')).toBe('icons/sprite.svg#i-accessibility');
    });

    it('AC-R27-145, 156, 160 e 164: erros junto do campo, o resumo com a lista e o link, uma mensagem só para "Quando", e nada do que foi digitado é apagado', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda');
      // Aberto da lista, o formulário vem com "Quando" em branco.
      await click(buttonByText('Adicionar compromisso'));
      await click(sheetButton('Salvar compromisso'));
      const errors = (): string[] => Array.from(sheet().querySelectorAll('app-form-field .field__error')).map(text);
      expect(errors()).toEqual(['Erro: Informe o nome do compromisso.', 'Erro: Informe o dia e a hora do compromisso.']);
      // Erro de campo: ícone, texto, ligado ao campo por aria-describedby, e o campo com aria-invalid.
      const title = inSheet<HTMLInputElement>('#apt-title');
      const titleError = title.closest('app-form-field')?.querySelector('.field__error');
      expect(titleError?.querySelector('svg.icon')).not.toBeNull();
      expect(title.getAttribute('aria-invalid')).toBe('true');
      expect(title.getAttribute('aria-describedby')).toContain(titleError?.id);
      // Resumo: só com 2 erros ou mais, com ícone, a quantidade, a MESMA frase de cada campo e o link para ele.
      const summary = inSheet('app-error-summary');
      expect(summary.getAttribute('role')).toBe('alert');
      expect(summary.querySelector('svg.icon')).not.toBeNull();
      expect(text(summary.querySelector('.error-summary__title'))).toBe('Confira 2 campos antes de salvar');
      const links = Array.from(summary.querySelectorAll<HTMLAnchorElement>('.error-summary__list a'));
      expect(links.map(text)).toEqual(['Informe o nome do compromisso.', 'Informe o dia e a hora do compromisso.']);
      expect(links.map((a) => a.getAttribute('href'))).toEqual(['#apt-title', '#apt-when']);
      // O foco foi ao primeiro campo com problema (não ao resumo), e o link leva ao campo dele.
      expect(document.activeElement).toBe(title);
      links[1]?.click();
      expect(document.activeElement).toBe(inSheet('#apt-when'));
      expect(app.db.careAppointments.find((a) => a.title === '')).toBeUndefined();

      // Passado: uma mensagem só para "Quando"; com um erro só o resumo some e o foco vai direto ao campo.
      await type(title, 'Exame de vista');
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-03T10:00');
      await click(sheetButton('Salvar compromisso'));
      expect(errors()).toEqual(['Erro: Este dia e esta hora já passaram. Escolha um horário a partir de agora.']);
      expect(inSheet<HTMLElement>('app-error-summary').hidden).toBe(true);
      expect(document.activeElement).toBe(inSheet('#apt-when'));
      // Hoje com hora que já passou também é passado; data que não existe tem a sua frase.
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-04T11:00');
      await click(sheetButton('Salvar compromisso'));
      expect(errors()).toEqual(['Erro: Este dia e esta hora já passaram. Escolha um horário a partir de agora.']);
      // (A data que não existe não chega pelo controle nativo; a frase dela é conferida na regra do núcleo, `whenProblem`.)
      // O que a pessoa digitou continua nos campos.
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Exame de vista');
      expect(app.db.careAppointments.find((a) => a.title === 'Exame de vista')).toBeUndefined();
      // Nenhum texto de erro em caixa alta, com código ou com palavra técnica.
      expect(text(sheet())).not.toMatch(/inválid|undefined|null|Error|exception/i);
      // Hoje com hora que ainda não passou salva; a falta de escolha do ícone nunca impede (AC-R27-143).
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-04T13:00');
      await click(sheetButton('Salvar compromisso'));
      const saved = app.db.careAppointments.find((a) => a.title === 'Exame de vista');
      expect(saved?.at).toBe('2026-11-04T13:00:00-03:00');
      expect(saved?.kind).toBe('appointment');
    });

    it('AC-R27-161: falha de sistema ao salvar mostra a frase única junto do botão (na faixa da folha), nunca a mensagem crua da exceção', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await click(addButton());
      await fillNew('Consulta', -1, '2026-11-20', '10:00');
      const boom = vi.spyOn(TestBed.inject(AgendaService), 'add').mockImplementation(() => {
        throw new TypeError("Cannot read properties of undefined (reading 'x')");
      });
      await click(sheetButton('Salvar compromisso'));
      boom.mockRestore();
      const failure = inSheet('.cg-sheet__status [data-role="save-failure"]');
      expect(text(failure)).toBe('Não foi possível salvar. Tente novamente. Se o problema continuar, fale conosco.');
      expect(failure.getAttribute('role')).toBe('alert');
      expect(failure.querySelector('svg.icon')).not.toBeNull();
      expect(text(sheet())).not.toMatch(/Cannot read|undefined|TypeError/);
      // O digitado continua no campo e a folha continua aberta.
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Consulta');
    });

    it('UX B.2: fechar o formulário sem salvar (X, fundo ou "Cancelar") guarda o que foi digitado; reabrir mostra tudo como estava, e salvar limpa', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await click(addButton());
      await fillNew('Exame de sangue', 7, '2026-11-18', '07:30');
      await type(inSheet<HTMLInputElement>('#apt-place'), 'Laboratório Central');
      await click(inSheet('button.cg-sheet__close'));
      expect(all('dialog[open]')).toHaveLength(0);
      expect(app.db.careAppointments.find((a) => a.title === 'Exame de sangue')).toBeUndefined();
      await click(addButton());
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('Exame de sangue');
      expect(inSheet<HTMLInputElement>('#apt-place').value).toBe('Laboratório Central');
      expect(Array.from(sheet().querySelectorAll<HTMLInputElement>('#apt-kind input:checked')).map((i) => i.value)).toEqual(['clinic']);
      // Vindo de um dia do calendário, "Quando" passa a ser o daquele dia (e pede para conferir a hora); o resto fica.
      expect(inSheet<HTMLInputElement>('#apt-when').value).toMatch(/T\d{2}:\d{2}$/);
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-18T07:30');
      await click(sheetButton('Salvar compromisso'));
      expect(app.db.careAppointments.find((a) => a.title === 'Exame de sangue')?.kind).toBe('clinic');
      // Depois de salvar, o próximo "novo compromisso" abre em branco.
      await click(addButton());
      expect(inSheet<HTMLInputElement>('#apt-title').value).toBe('');
      expect(inSheet<HTMLInputElement>('#apt-place').value).toBe('');
    });

    it('desligar "Receber lembrete" no cadastro grava reminder falso, sem confirmação (AC-CG-62)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await click(addButton());
      await fillNew('Vacina', 3, '2026-11-09', '08:00');
      await click(inSheet('app-cg-switch button'));
      expect(inSheet('app-cg-switch button').getAttribute('aria-checked')).toBe('false');
      await click(sheetButton('Salvar compromisso'));
      expect(app.db.careAppointments.find((a) => a.title === 'Vacina')?.reminder).toBe(false);
      expect(all('dialog[open]')).toHaveLength(0);
    });

    it('o detalhe liga e desliga o lembrete na hora (AC-CG-62)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { id: string; title: string };
      await pickDay('2026-11-05');
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      expect(sheet().querySelector('.cg-sheet__title')?.textContent).toContain(apt.title);
      expect(inSheet('app-cg-switch button').getAttribute('aria-checked')).toBe('true');
      await click(inSheet('app-cg-switch button'));
      expect(app.db.careAppointments.get(apt.id)?.reminder).toBe(false);
      expect(all('dialog[open]')).toHaveLength(1);
    });

    it('AC-R27-29: o detalhe traz o ícone e o nome do compromisso e os fatos em lista com rótulo; "Remarcar" é a única ação principal e "Excluir compromisso" é um link no corpo', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { id: string; title: string };
      await pickDay('2026-11-05');
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      expect(inSheet('[data-role="detail-kind"] use').getAttribute('href')).toMatch(/^icons\/sprite\.svg#i-/);
      expect(text(inSheet('[data-role="detail-kind"]')).length).toBeGreaterThan(0);
      expect(Array.from(sheet().querySelectorAll('dl.cg-facts dt')).map(text)[0]).toBe('Quando');
      expect(text(inSheet('[data-role="detail-when"]'))).toMatch(/qui, 05\/11, às \d\d:\d\d/);
      // Rodapé: uma principal ("Remarcar") e a ação segura de leitura ("Fechar").
      expect(Array.from(sheet().querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Remarcar', 'Fechar']);
      expect(sheet().querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(1);
      expect(inSheet('[data-role="ask-remove"]').closest('.cg-sheet__body')).not.toBeNull();
      await click(sheetButton('Fechar'));
      expect(all('dialog[open]')).toHaveLength(0);
    });

    it('AC-R27-147: remarcar mostra só o "Quando", preenchido; muda o compromisso de lugar, o calendário vai ao dia novo, e o "Desfazer" restaura (AC-CG-60)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { id: string; title: string; at: string };
      await pickDay('2026-11-05');
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      await click(sheetButton('Remarcar'));
      // AC-R27-30: uma folha por vez (o detalhe fechou antes de o formulário abrir).
      expect(all('dialog[open]')).toHaveLength(1);
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Remarcar compromisso');
      // CXC-018: remarcar abre só o "Quando"; o ícone e o nome do compromisso aparecem como texto e o resto não é pedido de novo.
      expect(text(inSheet('[data-role="reschedule-what"]'))).toBe(apt.title);
      expect(inSheet('[data-role="reschedule-what"] use').getAttribute('href')).toMatch(/^icons\/sprite\.svg#i-/);
      expect(sheet().querySelector('#apt-title')).toBeNull();
      expect(sheet().querySelector('#apt-kind')).toBeNull();
      expect(sheet().querySelector('#apt-place')).toBeNull();
      expect(sheet().querySelectorAll('app-form-field')).toHaveLength(1);
      // A data e a hora atuais do compromisso já vêm preenchidas.
      expect(inSheet<HTMLInputElement>('#apt-when').value).toBe(apt.at.slice(0, 16));
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-06T15:00');
      await click(sheetButton('Salvar novo horário'));
      expect(app.db.careAppointments.get(apt.id)?.at).toBe('2026-11-06T15:00:00-03:00');
      // O calendário foi ao dia novo e o compromisso está lá.
      expect(selectedHeading()).toBe('Sexta, 6 de novembro');
      expect(all('.routine-selected app-cg-row').some((r) => text(r).includes(`15:00 ${apt.title}`))).toBe(true);
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe('Remarcado para sex, 06/11, às 15:00.');
      expect(toast?.action?.label).toBe('Desfazer');
      toast?.action?.run();
      await flush();
      expect(app.db.careAppointments.get(apt.id)?.at).toBe(apt.at);
      expect(selectedHeading()).toBe('Amanhã, 5 de novembro');
      expect(all('.routine-selected app-cg-row').some((r) => text(r).includes(apt.title))).toBe(true);
    });

    it('AC-R27-25 e 28: excluir pede confirmação com o efeito escrito, o foco em "Manter compromisso", e só depois de confirmar o compromisso sai (AC-CG-61)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { id: string; title: string };
      await pickDay('2026-11-05');
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      await click(sheetButton('Excluir compromisso'));
      expect(all('dialog[open]')).toHaveLength(1);
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Excluir este compromisso?');
      expect(text(inSheet('[data-role="remove-what"]'))).toContain(apt.title);
      expect(text(sheet())).toContain('O compromisso será excluído da sua agenda e dos lembretes.');
      // O foco inicial fica na ação segura, que leva o nome do objeto (nunca "Sim", "OK" nem "Voltar").
      expect(text(document.activeElement)).toBe('Manter compromisso');
      expect(Array.from(sheet().querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Excluir compromisso', 'Manter compromisso']);
      expect(inSheet('[data-role="remove"]').classList.contains('btn--danger-quiet')).toBe(true);
      expect(app.db.careAppointments.get(apt.id)).toBeDefined();
      // Manter não exclui nada.
      await click(sheetButton('Manter compromisso'));
      expect(app.db.careAppointments.get(apt.id)).toBeDefined();
      // Confirmar exclui.
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      await click(sheetButton('Excluir compromisso'));
      await click(inSheet('[data-role="remove"]'));
      expect(app.db.careAppointments.get(apt.id)).toBeUndefined();
      expect(all('app-cg-row').some((r) => text(r).includes(apt.title))).toBe(false);
      // O dia continua aberto, agora sem o compromisso (e sem a marca de consulta).
      expect(selectedHeading()).toBe('Amanhã, 5 de novembro');
      expect(q('[data-date="2026-11-05"]')?.getAttribute('aria-label')).not.toContain('Consulta');
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toBe('Compromisso excluído.');
      // A pessoa foi para outro dia antes de desfazer: o "Desfazer" devolve o compromisso e o calendário volta ao dia dele.
      await pickDay('2026-11-08');
      toast?.action?.run();
      await flush();
      expect(app.db.careAppointments.get(apt.id)?.title).toBe(apt.title);
      expect(selectedHeading()).toBe('Amanhã, 5 de novembro');
      expect(all('app-cg-row').some((r) => text(r).includes(apt.title))).toBe(true);
    });

    it('a conversa da própria pessoa com o psicólogo aparece com "Para você" e leva a Conversar com um psicólogo (AC-CG-63)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      const psychologist = app.db.psychologists.find((p) => p.displayName.startsWith('Isabelle'));
      app.db.careSessions.create({
        caregiverId: 'cg_0001',
        psychologistId: psychologist?.id ?? '',
        slotId: 'slot_x',
        startAt: '2026-11-06T14:00:00-03:00',
        durationMin: 60,
        modality: 'online',
        kind: 'guidance',
        status: 'confirmed',
        priceCents: 10200,
        discountPercent: 15,
      });
      await flush();
      expect(q('[data-date="2026-11-06"]')?.getAttribute('aria-label')).toContain('Para você');
      await pickDay('2026-11-06');
      const row = all('app-cg-row').find((r) => text(r).includes('Sua conversa com Isabelle Ramos'));
      expect(text(row)).toContain('14:00');
      expect(text(row)).toContain('Para você');
      expect(row?.querySelector('a')?.getAttribute('href')).toBe('/cuidador/cuidar-de-mim/atendimento');
    });
  });

  describe('Agenda em lista: a visão antiga continua', () => {
    it('o alternador passa para a Lista e a escolha fica guardada no navegador (e volta no próximo acesso)', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      expect(app.local.getItem('nexus-erp:caregiver-agenda-view')).toBeNull();
      await click(buttonByText('Lista'));
      expect(all('.routine-view__btn').map((t) => t.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
      expect(q('app-cg-calendar')).toBeNull();
      expect(app.local.getItem('nexus-erp:caregiver-agenda-view')).toBe('"list"');
      // Recarrega com o mesmo armazenamento: abre direto na lista.
      const local = app.local;
      TestBed.resetTestingModule();
      app = await bootCaregiverApp('cg_0001', { url: '/cuidador/rotina/agenda', local, seed: false });
      expect(q('app-cg-calendar')).toBeNull();
      expect(all('main h2.routine-day').length).toBeGreaterThan(0);
      // E volta ao calendário.
      await click(buttonByText('Calendário'));
      expect(q('app-cg-calendar')).not.toBeNull();
      expect(app.local.getItem('nexus-erp:caregiver-agenda-view')).toBe('"calendar"');
    });

    it('um valor guardado que não é calendário nem lista cai no calendário', async () => {
      const local = new FakeStorage();
      local.setItem('nexus-erp:caregiver-agenda-view', '"mosaico"');
      TestBed.resetTestingModule();
      app = await bootCaregiverApp('cg_0001', { url: '/cuidador/rotina/agenda', local });
      expect(q('app-cg-calendar')).not.toBeNull();
    });

    it('o dia aberto no calendário continua o mesmo depois de ir à lista e voltar', async () => {
      await open('cg_0001', '/cuidador/rotina/agenda');
      await pickDay('2026-11-06');
      await click(buttonByText('Lista'));
      await click(buttonByText('Calendário'));
      expect(selectedHeading()).toBe('Sexta, 6 de novembro');
      expect(monthTitle()).toBe('novembro de 2026');
    });

    it('h1 "Rotina", as duas abas, o botão primário e os dias com compromisso agrupados (AC-CG-57)', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda');
      expect(text(q('main h1'))).toBe('Rotina');
      expect(all('[role="tab"]').map(text)).toEqual(['Agenda', 'Remédios']);
      expect(buttonByText('Adicionar compromisso')?.className).toContain('btn--primary');
      expect(all('.routine-panel button.btn--primary')).toHaveLength(1);
      const headings = all('main h2.routine-day').map(text);
      expect(headings[0]).toBe('Hoje, qua 04/11');
      expect(headings.every((h) => /^(Hoje|Amanhã), [^\s,]+ \d\d\/\d\d$|^[^\s,]+, \d\d\/\d\d$/.test(h))).toBe(true);
      // Só os dias que têm compromisso aparecem (um título por dia, sem repetir), e cada título tem o seu compromisso.
      expect(new Set(headings).size).toBe(headings.length);
      expect(all('main section[aria-labelledby^="agenda-day-"]').every((s) => s.querySelectorAll('app-cg-row').length > 0)).toBe(true);
      // Cada compromisso mostra a hora e o título.
      expect(all('app-cg-row').every((r) => /^\d{2}:\d{2} /.test(text(r.querySelector('.cg-row__title'))))).toBe(true);
    });

    it('compromisso de hoje cuja hora já passou também leva "Já passou" na lista', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda', { time: '19:00' });
      expect(text(q('.routine-late'))).toBe('Já passou');
    });

    it('sem compromisso nenhum: o vazio acolhedor com "Adicionar compromisso"', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda');
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      // A conversa com o psicólogo que o seed deixa para a Ana também é compromisso.
      app.db.careSessions.removeWhere((x) => x.caregiverId === app.context.caregiverId());
      // Os encontros em que a pessoa está inscrita também entram na agenda (docs/20).
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === app.context.caregiverId());
      await flush();
      expect(text(q('.empty__title'))).toBe('Nenhum compromisso por aqui');
      expect(text(q('.empty__text'))).toBe('Quando você adicionar uma consulta ou uma sessão, ela aparece nesta lista.');
      expect(all('button.btn--primary').filter((b) => text(b) === 'Adicionar compromisso')).toHaveLength(1);
    });

    it('"Ver anteriores" mostra os últimos 7 dias só para ler, e "Ver mais datas" amplia para 30 dias', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda');
      const elderId = app.context.elderId() as string;
      app.db.careAppointments.create({ elderId, title: 'Consulta antiga', at: '2026-11-02T10:00:00-03:00', kind: 'appointment', reminder: true });
      app.db.careAppointments.create({ elderId, title: 'Consulta longe', at: '2026-11-25T10:00:00-03:00', kind: 'appointment', reminder: true });
      await flush();
      expect(text(q('main'))).not.toContain('Consulta antiga');
      expect(text(q('main'))).not.toContain('Consulta longe');
      await click(buttonByText('Ver anteriores'));
      expect(text(q('main'))).toContain('Consulta antiga');
      expect(all('.routine-plain').some((li) => text(li).includes('Consulta antiga'))).toBe(true);
      await click(buttonByText('Ver mais datas'));
      expect(text(q('main'))).toContain('Consulta longe');
      expect(buttonByText('Ver mais datas')).toBeUndefined();
    });

    it('na lista também: tocar abre o detalhe, remarcar muda o compromisso de dia e "Adicionar compromisso" abre o formulário em branco', async () => {
      await openList('cg_0001', '/cuidador/rotina/agenda');
      const apt = app.db.careAppointments.find((a) => a.elderId === app.context.elderId() && a.at.startsWith('2026-11-05')) as { id: string; title: string };
      await click(all('app-cg-row button').find((b) => text(b).includes(apt.title)));
      expect(sheet().querySelector('.cg-sheet__title')?.textContent).toContain(apt.title);
      await click(sheetButton('Remarcar'));
      await type(inSheet<HTMLInputElement>('#apt-when'), '2026-11-06T15:00');
      await click(sheetButton('Salvar novo horário'));
      expect(app.db.careAppointments.get(apt.id)?.at).toBe('2026-11-06T15:00:00-03:00');
      expect(all('main h2.routine-day').map(text)).toContain('sex, 06/11');
      await click(buttonByText('Adicionar compromisso'));
      expect(inSheet<HTMLInputElement>('#apt-when').value).toBe('');
    });
  });

  describe('Remédios: AC-CG-64 a 71', () => {
    it('aba Remédios atual, "Hoje" com todas as doses em ordem, "Todos os remédios" e o aviso fixo', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      expect(all('[role="tab"]').map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
      expect(all('main h2').map(text)).toEqual(expect.arrayContaining(['Hoje', 'Todos os remédios']));
      const times = all('app-cg-dose .cg-dose__time').map(text);
      expect(times).toHaveLength(4);
      // CXC-005: o que falta vem primeiro (cada grupo em ordem de horário), depois as doses dadas.
      const given = all('app-cg-dose .cg-dose').map((d) => d.classList.contains('is-given'));
      expect(given).toEqual([false, false, true, true]);
      expect([...times.slice(0, 2)].sort()).toEqual(times.slice(0, 2));
      expect([...times.slice(2)].sort()).toEqual(times.slice(2));
      expect(text(q('main'))).toContain('O app só ajuda você a lembrar. Dúvida sobre dose ou troca de remédio: fale com o médico ou a farmácia.');
      // "Todos os remédios" repete a lista de hoje: fica recolhida atrás de um link (CXC-005).
      expect(all('app-cg-row')).toHaveLength(0);
      await click(q('[data-role="edit-toggle"]'));
      expect(all('app-cg-row')).toHaveLength(3);
      expect(buttonByText('Adicionar remédio')).toBeDefined();
    });

    const boxes = (): HTMLInputElement[] => all<HTMLInputElement>('app-cg-dose input.cg-dose__input');

    it('AC-R27-12: marcar a caixa "Administrado" grava a tomada com remédio, dia, horário previsto e agora; avisa por 8 s com "Desfazer"; continua depois de recarregar (AC-CG-65)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      const before = app.db.doseChecks.size();
      const pending = boxes().find((b) => !b.checked) as HTMLInputElement;
      const name = pending.getAttribute('aria-label') ?? '';
      expect(name).toMatch(/^Administrado: .+, das \d{2}:\d{2}$/);
      await click(pending);
      expect(app.db.doseChecks.size()).toBe(before + 1);
      const check = app.db.doseChecks.list()[app.db.doseChecks.size() - 1];
      expect(check?.date).toBe('2026-11-04');
      expect(check?.time).toMatch(/^\d{2}:\d{2}$/);
      expect(check?.givenAt).toBe('2026-11-04T12:05:00-03:00');
      // A linha passa a mostrar o visto e "Administrado às 12:05", e a caixa é a MESMA, agora marcada.
      const row = boxes().find((b) => b.getAttribute('aria-label') === name)?.closest('.cg-dose');
      expect(row?.classList.contains('is-given')).toBe(true);
      expect(text(row?.querySelector('.cg-dose__label'))).toBe('Administrado às 12:05');
      expect(row?.querySelector('.cg-dose__tick')).not.toBeNull();
      // AC-R27-17: o anel diz "administrados".
      expect(q('.routine-progress app-cg-progress-ring')?.getAttribute('aria-label')).toBe('3 de 4 administrados');
      const toast = TestBed.inject(ToastService).toasts()[0];
      expect(toast?.message).toMatch(/^Registrado às 12:05: .+\.$/);
      expect(toast?.durationMs).toBe(8000);
      expect(toast?.action?.label).toBe('Desfazer');
      // Recarrega o app com o mesmo armazenamento (sem gerar o seed de novo).
      const local = app.local;
      TestBed.resetTestingModule();
      app = await bootCaregiverApp('cg_0001', { url: '/cuidador/rotina/remedios', time: '12:05', local, seed: false });
      expect(q('.routine-progress app-cg-progress-ring')?.getAttribute('aria-label')).toBe('3 de 4 administrados');
    });

    it('AC-R27-13 e 19: desmarcar apaga a tomada sem confirmar; "Alterar horário" troca só o givenAt (AC-CG-66, S-06)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      const before = app.db.doseChecks.size();
      // Não existe link "Desfazer" dentro da linha: desmarcar a caixa é o desfazer.
      expect(all('app-cg-dose .cg-dose__undo')).toHaveLength(0);
      expect(all('app-cg-dose button').map(text).some((label) => /Desfazer/.test(label))).toBe(false);
      const given = boxes().filter((b) => b.checked);
      expect(given.length).toBeGreaterThan(1);
      await click(given[0]);
      expect(app.db.doseChecks.size()).toBe(before - 1);
      expect(all('dialog[open]')).toHaveLength(0);
      expect(toastMessages().some((m) => /^Registro desfeito: .+ das \d{2}:\d{2}\.$/.test(m))).toBe(true);
      expect(q('.routine-progress app-cg-progress-ring')?.getAttribute('aria-label')).toBe('1 de 4 administrados');
      // A linha marcada que sobrou tem "Alterar horário" (com o remédio e a hora para o leitor de tela), que abre a folha.
      const edit = all<HTMLButtonElement>('app-cg-dose .cg-dose__edit');
      expect(edit).toHaveLength(1);
      expect(text(edit[0])).toMatch(/^Alterar horário: .+ das \d{2}:\d{2}$/);
      await click(edit[0]);
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Alterar o horário da administração');
      expect(text(sheet().querySelector('.cg-sheet__lead'))).toMatch(/, previsto para as \d{2}:\d{2}\.$/);
      expect(Array.from(sheet().querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Salvar horário', 'Cancelar']);
      const field = inSheet<HTMLInputElement>('#dose-time');
      expect(field.value).toMatch(/^\d{2}:\d{2}$/);
      await type(field, '09:20');
      await click(sheetButton('Salvar horário'));
      const changed = app.db.doseChecks.query((d) => d.date === '2026-11-04' && d.givenAt === '2026-11-04T09:20:00-03:00');
      expect(changed).toHaveLength(1);
      expect(changed[0]?.time).not.toBe('09:20');
      expect(all('dialog[open]')).toHaveLength(0);
    });

    it('AC-R27-19: "Alterar o horário da administração" recusa hora de hoje que ainda não chegou, com o erro junto do campo', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      await click(all<HTMLElement>('app-cg-dose .cg-dose__edit')[0]);
      await type(inSheet<HTMLInputElement>('#dose-time'), '18:00');
      await click(sheetButton('Salvar horário'));
      const error = inSheet('app-form-field .field__error');
      expect(text(error)).toBe('Erro: Esta hora ainda não chegou. Informe a hora em que o remédio foi administrado.');
      expect(inSheet<HTMLInputElement>('#dose-time').getAttribute('aria-invalid')).toBe('true');
      expect(all('dialog[open]')).toHaveLength(1);
      // Hora vazia também tem a sua frase, sem a palavra "Dei".
      await type(inSheet<HTMLInputElement>('#dose-time'), '');
      await click(sheetButton('Salvar horário'));
      expect(text(inSheet('app-form-field .field__error'))).toBe('Erro: Informe a hora em que o remédio foi administrado.');
    });

    it('AC-R27-10: a palavra "Dei" não existe na aba Remédios (texto, botão, rótulo acessível nem título de folha)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      const labels = all('[aria-label]').map((el) => el.getAttribute('aria-label') ?? '');
      expect([text(q('main')), ...labels].some((value) => /\bDei\b|\bDado às\b/.test(value))).toBe(false);
      await click(all<HTMLElement>('app-cg-dose .cg-dose__edit')[0]);
      expect(text(sheet())).not.toMatch(/\bDei\b|\bdeu\b/);
    });

    it('AC-R27-18 e 21: a ordem das linhas não muda ao marcar nem ao desmarcar, e as tomadas já gravadas vêm marcadas com a hora gravada', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      const order = (): string[] => boxes().map((b) => b.getAttribute('aria-label') ?? '');
      const start = order();
      // As tomadas da semente aparecem marcadas, sem migração, com a hora que foi gravada.
      const seeded = app.db.doseChecks.query((d) => d.date === '2026-11-04');
      expect(boxes().filter((b) => b.checked)).toHaveLength(seeded.length);
      expect(all('.cg-dose.is-given .cg-dose__at').map(text).sort()).toEqual(seeded.map((d) => `às ${d.givenAt.slice(11, 16)}`).sort());
      await click(boxes().find((b) => !b.checked));
      expect(order()).toEqual(start);
      const realNow = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1500);
      await click(boxes().filter((b) => b.checked)[0]);
      realNow.mockRestore();
      expect(order()).toEqual(start);
    });

    it('adicionar remédio: nome, dose e horário; entra em "Todos os remédios" e as doses de hoje aparecem (AC-CG-67)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios', { time: '12:05' });
      await click(buttonByText('Adicionar remédio'));
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Novo remédio');
      expect(Array.from(sheet().querySelectorAll('.routine-time')).map(text)).toEqual(['Manhã 08:00', 'Tarde 14:00', 'Noite 20:00']);
      await type(inSheet<HTMLInputElement>('#med-name'), 'Vitamina D');
      await type(inSheet<HTMLInputElement>('#med-dosage'), '2000 UI');
      await click(sheet().querySelectorAll<HTMLInputElement>('.routine-time input')[2]);
      await type(inSheet<HTMLInputElement>('#med-other'), '21:30');
      await click(sheetButton('Incluir horário'));
      expect(Array.from(sheet().querySelectorAll('.routine-time')).map(text)).toContain('21:30');
      await click(sheetButton('Salvar remédio'));
      expect(all('dialog[open]')).toHaveLength(0);
      const med = app.db.medications.find((m) => m.name === 'Vitamina D');
      expect(med?.times).toEqual(['20:00', '21:30']);
      expect(med?.dosage).toBe('2000 UI');
      expect(med?.active).toBe(true);
      expect(med?.elderId).toBe(app.context.elderId());
      await click(q('[data-role="edit-toggle"]'));
      expect(all('app-cg-row').some((r) => text(r).includes('Vitamina D'))).toBe(true);
      expect(all('app-cg-dose').filter((d) => text(d).includes('Vitamina D'))).toHaveLength(2);
      expect(toastMessages()).toContain('Remédio salvo.');
    });

    it('sem nome ou sem horário aparecem os erros, junto do campo e no resumo, e o digitado fica', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      await click(buttonByText('Adicionar remédio'));
      await type(inSheet<HTMLInputElement>('#med-dosage'), '10 mg');
      await click(sheetButton('Salvar remédio'));
      const errors = all('app-cg-sheet .field__error').map(text);
      expect(errors).toEqual(['Erro: Informe o nome do remédio.', 'Erro: Escolha pelo menos um horário para o remédio.']);
      // AC-R27-163: o erro do grupo de horários usa o MESMO bloco dos outros (ícone e texto), ligado ao grupo.
      const timesError = inSheet('#med-times .field__error');
      expect(timesError.querySelector('svg.icon')).not.toBeNull();
      expect(inSheet('#med-times').getAttribute('aria-describedby')).toBe(timesError.id);
      // O resumo lista os erros com a mesma frase e o link para o campo, e o foco vai ao primeiro campo (AC-R27-160).
      expect(text(inSheet('.error-summary__title'))).toBe('Confira 2 campos antes de salvar');
      expect(Array.from(sheet().querySelectorAll('.error-summary__list a')).map((a) => `${a.getAttribute('href')} ${text(a)}`)).toEqual([
        '#med-name Informe o nome do remédio.',
        '#med-times Escolha pelo menos um horário para o remédio.',
      ]);
      expect(document.activeElement).toBe(inSheet('#med-name'));
      expect(inSheet<HTMLInputElement>('#med-dosage').value).toBe('10 mg');
      expect(app.db.medications.find((m) => m.dosage === '10 mg')).toBeUndefined();
      await type(inSheet<HTMLInputElement>('#med-other'), '');
      await click(sheetButton('Incluir horário'));
      expect(text(sheet())).toContain('Informe a hora com quatro números, por exemplo 08:00.');
    });

    it('a chave "em uso" desligada põe em pausa: sai de Hoje, o histórico fica e não existe apagar (AC-CG-68)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      const med = app.db.medications.find((m) => m.elderId === app.context.elderId() && m.name === 'Omeprazol');
      const checksBefore = app.db.doseChecks.count((d) => d.medicationId === med?.id);
      expect(checksBefore).toBeGreaterThan(0);
      await click(q('[data-role="edit-toggle"]'));
      await click(all('app-cg-row button').find((b) => text(b).includes('Omeprazol')));
      expect(text(sheet().querySelector('.cg-sheet__title'))).toBe('Editar remédio');
      expect(inSheet<HTMLInputElement>('#med-name').value).toBe('Omeprazol');
      await click(inSheet('app-cg-switch button'));
      expect(text(sheet())).toContain('Em pausa. Ele não aparece em Hoje nem gera lembrete. O histórico fica guardado.');
      await click(sheetButton('Salvar alterações'));
      expect(app.db.medications.get(med?.id ?? '')?.active).toBe(false);
      expect(app.db.medications.get(med?.id ?? '')).toBeDefined();
      expect(app.db.doseChecks.count((d) => d.medicationId === med?.id)).toBe(checksBefore);
      expect(all('app-cg-dose').some((d) => text(d).includes('Omeprazol'))).toBe(false);
      expect(buttonByText('Ver os remédios em pausa (1)')).toBeDefined();
      await click(buttonByText('Ver os remédios em pausa (1)'));
      expect(all('app-cg-row').some((r) => text(r).includes('Omeprazol') && text(r).includes('Em pausa'))).toBe(true);
      expect(all('button, a').filter((b) => /apagar|excluir|remover|deletar/i.test(text(b)))).toHaveLength(0);
    });

    it('sem remédio cadastrado: o vazio com "Cadastrar um remédio"; sem dose hoje: "Não há remédios previstos para hoje." (AC-CG-69)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      app.db.medications.updateWhere((m) => m.elderId === app.context.elderId(), { active: false });
      await flush();
      expect(text(q('main'))).toContain('Não há remédios previstos para hoje.');
      app.db.medications.removeWhere((m) => m.elderId === app.context.elderId());
      await flush();
      expect(text(q('.empty__title'))).toBe('Você ainda não cadastrou remédios');
      expect(text(q('.empty__text'))).toBe('Cadastre os remédios e o app mostra, a cada dia, os horários de cada um.');
      expect(buttonByText('Cadastrar um remédio')?.className).toContain('btn--primary');
      // O aviso fixo continua.
      expect(text(q('main'))).toContain('O app só ajuda você a lembrar.');
    });

    it('não há campo de diagnóstico, de motivo nem de orientação de dose (AC-CG-70)', async () => {
      await open('cg_0001', '/cuidador/rotina/remedios');
      await click(buttonByText('Adicionar remédio'));
      const labels = all('app-cg-sheet label, app-cg-sheet legend').map(text).join(' | ');
      expect(labels).not.toMatch(/diagn|motivo|para que serve|orienta/i);
      expect(text(q('main'))).not.toMatch(NEVER_HERE);
    });

    it('AC-R27-11: João (pouca familiaridade digital) vê as doses na variante grande: hora em 22 px e faixa de marcação de 56 px (UX C6, por pessoa)', async () => {
      await open('cg_0003', '/cuidador/rotina/remedios');
      expect(all('.cg-dose').length).toBeGreaterThan(0);
      expect(all('.cg-dose').every((d) => d.classList.contains('cg-dose--large'))).toBe(true);
      await open('cg_0001', '/cuidador/rotina/remedios');
      expect(all('.cg-dose--large')).toHaveLength(0);
    });

    it('AC-R27-15: a dose cujo horário passou fica em âmbar suave, com relógio e texto próprio, e a caixa continua disponível (AC-CG-71)', async () => {
      await open('cg_0003', '/cuidador/rotina/remedios', { time: '13:00' });
      const late = q('.cg-dose.is-late');
      expect(text(late)).toContain('Ainda não registrado');
      expect(text(late)).not.toMatch(/passou/i);
      expect(late?.querySelector('.cg-dose__state svg.icon')).not.toBeNull();
      const input = late?.querySelector<HTMLInputElement>('input.cg-dose__input');
      expect(input?.checked).toBe(false);
      expect(input?.disabled).toBe(false);
      expect(input?.getAttribute('aria-label')).toMatch(/^Administrado: /);
      expect(all('.cg-note--error')).toHaveLength(0);
    });
  });

  it('sem conexão, as duas abas avisam com uma nota suave e os dados continuam', async () => {
    for (const url of ['/cuidador/rotina/agenda', '/cuidador/rotina/remedios']) {
      await open('cg_0001', url);
      window.dispatchEvent(new Event('offline'));
      await flush();
      expect(text(q('main')), url).toContain('Você está sem conexão. Seus dados continuam neste navegador.');
      window.dispatchEvent(new Event('online'));
      await flush();
      expect(text(q('main')), url).not.toContain('Você está sem conexão.');
    }
  });

  it('nenhuma das duas abas usa as palavras proibidas nem fala de plano', async () => {
    for (const url of ['/cuidador/rotina/agenda', '/cuidador/rotina/remedios']) {
      await open('cg_0002', url);
      expect(text(q('main')), url).not.toMatch(NEVER_HERE);
      expect(text(q('main')), url).not.toMatch(/R\$|\bplano\b/i);
    }
  });
});
