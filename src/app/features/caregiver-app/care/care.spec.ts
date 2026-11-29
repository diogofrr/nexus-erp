import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { SessionBookingService } from '@core/care/session-booking.service';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import { ROUTES } from './care.routes';
import { dayChip, fullWhenText, groupByPerson, periodOf } from './state/booking-view';
import { bookingErrorText } from './state/conversations.service';
import { QUOTA_USED_UP } from './state/care-labels';

/**
 * Porta de Cuidar de mim (C7, AC-CG-72 a 75) e Conversar com um psicólogo (C8, AC-CG-76 a 86; rodada de 27/11/2026,
 * AC-R27-33 a 43 e o ponto 1): marcar em 2 passos (formato em cartões; dia em faixa de fichas e horários por pessoa e por
 * período), a folha de resumo, a tela de sucesso, o preço do plano, cancelar com 24 horas, remarcar e os horários de
 * prioridade sem etiqueta.
 */
const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('Área care (Cuidar de mim e Conversar com um psicólogo)', () => {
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
  const button = (label: string, root: ParentNode = app.root): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button')).find((b) => text(b) === label);
  const sheet = (heading: string): HTMLElement => {
    const found = all('app-cg-sheet').find((s) => text(s.querySelector('.cg-sheet__title')) === heading);
    if (!found) {
      throw new Error(`folha não encontrada: ${heading}`);
    }
    return found;
  };
  const isOpen = (heading: string): boolean => sheet(heading).querySelector('dialog')?.hasAttribute('open') ?? false;
  const boot = async (id: string, url = '/cuidador/cuidar-de-mim/atendimento', extra: { time?: string; today?: string } = {}): Promise<void> => {
    app = await bootCaregiverApp(id, { url, ...extra });
  };
  /** O cartão de um formato, no passo 1. */
  const formatCard = (title: string): HTMLButtonElement | undefined =>
    all<HTMLButtonElement>('[data-role="formats"] .cg-format__card').find((c) => text(c.querySelector('.cg-format__title')) === title);
  /** As fichas de dia e de horário do passo 2 (rádios nativos). */
  const days = (): HTMLInputElement[] => all<HTMLInputElement>('[data-role="day"]');
  const slots = (): HTMLInputElement[] => all<HTMLInputElement>('[data-role="slot"]');
  /** Marcar e formato: deixa o passo "Escolha o dia e o horário" aberto, sem nada escolhido. */
  const openSlots = async (formatTitle = 'On-line'): Promise<void> => {
    await click(q('[data-role="start-booking"]'));
    await click(formatCard(formatTitle));
  };
  /** Marcar, formato, primeiro dia, um horário e Continuar: deixa a folha de resumo aberta. */
  const goToSummary = async (formatTitle = 'On-line', pickIndex = 0): Promise<void> => {
    await openSlots(formatTitle);
    await click(days()[0]);
    await click(slots()[pickIndex]);
    await click(q('[data-role="continue"]'));
  };
  /** O "Voltar" do passo usa o histórico do navegador (o mesmo caminho do voltar do aparelho): a volta chega um instante depois. */
  const settleHistory = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 40));
    await flush();
  };
  const stepBack = async (): Promise<void> => {
    await click(q('[data-role="step-back"]'));
    await settleHistory();
  };
  /** O registro do horário que está marcado na tela (pelo dia, pela hora e pelo nome completo de quem atende). */
  const pickedSlot = () => {
    const date = days().find((d) => d.checked)?.getAttribute('data-date');
    const label = slots().find((s) => s.checked)?.getAttribute('aria-label') ?? '';
    const [, time, name] = /^(\d{2}:\d{2}), com (.+)$/.exec(label) ?? [];
    const psy = app.db.psychologists.find((p) => p.displayName === name);
    const slot = app.db.availabilitySlots.find((s) => s.psychologistId === psy?.id && s.date === date && s.start === time && s.status === 'open');
    if (!slot) {
      throw new Error(`horário marcado não encontrado: ${date} ${label}`);
    }
    return slot;
  };
  const chooseKind = async (label: string): Promise<void> => {
    const input = all('.cg-choice').find((c) => text(c.querySelector('.cg-choice__label')) === label)?.querySelector('input');
    await click(input);
  };

  afterEach(() => TestBed.resetTestingModule());

  it('exporta as rotas da área', () => {
    expect(ROUTES.length).toBeGreaterThan(0);
  });

  const cases = [
    { url: '/cuidador/cuidar-de-mim', final: '/cuidador/cuidar-de-mim', title: 'Cuidar de mim', signedIn: true },
    { url: '/cuidador/cuidar-de-mim/atendimento', final: '/cuidador/cuidar-de-mim/atendimento', title: 'Conversar com um psicólogo', signedIn: true },
  ];

  cases.forEach((c) => {
    it(`abre ${c.url}${c.url === c.final ? '' : ` e vai a ${c.final}`} com o título "${c.title}"`, async () => {
      app = await bootCaregiverApp(c.signedIn ? 'cg_0001' : null, { url: c.url });
      expect(app.router.url).toBe(c.final);
      expect(q('main h1')?.textContent?.trim()).toBeTruthy();
      expect(document.title).toContain(c.title);
    });
  });

  describe('A porta de Cuidar de mim (C7, docs/20 regras de exibição 1 e 4)', () => {
    it('AC-CG-72: para Cuida e Sustenta, 4 ladrilhos na ordem, cada um na rota certa, numa grade de ladrilhos da mesma altura', async () => {
      // Rita (Cuida) não tem conversa marcada no seed: o ladrilho da conversa fala do primeiro passo.
      await boot('cg_0008', '/cuidador/cuidar-de-mim');
      expect(text(q('main h1'))).toBe('Cuidar de mim');
      expect(text(q('.cg-page-header__desc'))).toBe('Um tempo para você, no seu ritmo.');
      const cards = all('[data-role="care-cards"] a.cg-card--link');
      expect(cards).toHaveLength(4);
      expect(cards.map((c) => text(c.querySelector('.cg-card__title')))).toEqual([
        'Conversar com um psicólogo',
        'Como estou',
        'Encontros',
        'Conteúdos',
      ]);
      expect(cards.map((c) => c.getAttribute('href'))).toEqual([
        '/cuidador/cuidar-de-mim/atendimento',
        '/cuidador/cuidar-de-mim/como-estou',
        '/cuidador/cuidar-de-mim/grupos',
        '/cuidador/cuidar-de-mim/conteudos',
      ]);
      const grid = q('[data-role="care-cards"]');
      expect(grid?.classList.contains('cg-tiles')).toBe(true);
      expect(grid?.classList.contains('cg-equal')).toBe(true);
      expect(grid?.classList.contains('cg-tiles--3')).toBe(false);
      expect(text(q('[data-role="care-conversation"]'))).toBe('Escolha o formato e o horário.');
      expect(text(q('[data-role="care-wellbeing"]'))).toBe('Veja como o seu cansaço tem andado e conte como você está.');
      expect(text(q('[data-role="care-content"]'))).toBe('Leituras curtas sobre cuidar e sobre cuidar de você.');
      // A porta é só herói e ladrilhos: o aviso de emergência fica em Ajuda agora, Conversar e Como estou.
      expect(text(q('main'))).not.toContain('Em emergência, ligue 192 (SAMU).');
      expect(all('main app-cg-note, main .cg-stack > p')).toHaveLength(0);
    });

    it('AC-CG-72: para Livre e Essencial, 3 ladrilhos (sem "Conversar com um psicólogo"), numa linha só em tela larga', async () => {
      for (const id of ['cg_0003', 'cg_0004', 'cg_0002', 'cg_0016', 'cg_0026', 'cg_0012']) {
        await boot(id, '/cuidador/cuidar-de-mim');
        const cards = all('[data-role="care-cards"] a.cg-card--link');
        expect(cards.map((c) => text(c.querySelector('.cg-card__title'))), id).toEqual(['Como estou', 'Encontros', 'Conteúdos']);
        expect(q('[data-role="care-cards"]')?.classList.contains('cg-tiles--3'), id).toBe(true);
        expect(text(q('main')), id).not.toMatch(/psicólogo|Disponível no plano|a partir do plano|Ver os planos/);
        TestBed.resetTestingModule();
      }
    });

    it('AC-CG-73: para qualquer pessoa e plano, nenhum ladrilho tem cadeado, preço, selo de plano ou número', async () => {
      for (const id of ['cg_0001', 'cg_0002', 'cg_0003', 'cg_0027', 'cg_0024', 'cg_0016', 'cg_0026']) {
        await boot(id, '/cuidador/cuidar-de-mim');
        const count = all('[data-role="care-cards"] a.cg-card--link').length;
        expect([3, 4], id).toContain(count);
        const cards = text(q('[data-role="care-cards"]'));
        expect(all('.cg-plan-lock, app-cg-plan-lock, svg[data-icon="lock"], .cg-plan-tag')).toHaveLength(0);
        expect(/R\$|plano|Plano|\d+ pontos|premium/i.test(cards), id).toBe(false);
        TestBed.resetTestingModule();
      }
    });

    it('AC-CG-74: com uma conversa marcada o ladrilho da conversa diz o dia e a hora; sem autorização de saúde o de Como estou diz "Acompanhamento pausado."', async () => {
      // Lourdes (Sustenta) tem uma conversa confirmada para sex, 06/11, no seed.
      await boot('cg_0024', '/cuidador/cuidar-de-mim');
      expect(text(q('[data-role="care-conversation"]'))).toMatch(/^Você tem uma conversa marcada: sex, 06\/11, às \d{2}:\d{2}\.$/);
      TestBed.resetTestingModule();
      await boot('cg_0016', '/cuidador/cuidar-de-mim');
      expect(text(q('[data-role="care-wellbeing"]'))).toBe('Acompanhamento pausado.');
      expect(q('[data-role="care-conversation"]')).toBeNull();
    });

    it('AC-CG-75: quem está na lista de espera lê "Você está na lista de espera de 1 encontro."; nenhum ladrilho mostra pontuação, faixa ou alerta', async () => {
      await boot('cg_0024', '/cuidador/cuidar-de-mim');
      expect(text(q('[data-role="care-groups"]'))).toMatch(/na lista de espera de 1 encontro.$/);
      const cards = text(q('[data-role="care-cards"]')).toLowerCase();
      ['pontos', 'sobrecarga', 'alerta', 'faixa'].forEach((w) => expect(cards.includes(w)).toBe(false));
      TestBed.resetTestingModule();
      // Maria (Essencial): a frase padrão, sem cadeado.
      await boot('cg_0002', '/cuidador/cuidar-de-mim');
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0002');
      await settleCaregiver(app.fixture);
      expect(text(q('[data-role="care-groups"]'))).toBe('Capacitações e encontros com quem também cuida.');
      expect(all('.cg-plan-lock')).toHaveLength(0);
    });

    it('Ana e Lourdes (demonstração) já têm uma conversa marcada: a porta fala dela e Conversar mostra o cartão', async () => {
      await boot('cg_0001', '/cuidador/cuidar-de-mim');
      expect(text(q('[data-role="care-conversation"]'))).toMatch(/^Você tem uma conversa marcada: seg, 09\/11, às \d{2}:00\.$/);
      TestBed.resetTestingModule();
      await boot('cg_0024');
      const card = text(q('[data-role="next-conversation"]'));
      expect(text(q('main'))).toContain('Sua próxima conversa');
      expect(card).toContain('Marina Gomes');
      expect(card).toContain('No espaço de coworking');
      expect(card).toContain('Confirmada');
    });

    it('quem está em encontros lê quantos são (Ana)', async () => {
      await boot('cg_0001', '/cuidador/cuidar-de-mim');
      const live = new Set(app.db.activities.query((a) => ['open', 'full', 'in_progress'].includes(a.status)).map((a) => a.id));
      const enrolled = app.db.activityEnrollments.query((e) => e.caregiverId === 'cg_0001' && e.status === 'enrolled' && live.has(e.activityId)).length;
      expect(enrolled).toBeGreaterThan(0);
      expect(text(q('[data-role="care-groups"]'))).toBe(enrolled === 1 ? 'Você está em 1 encontro.' : `Você está em ${enrolled} encontros.`);
    });
  });

  describe('Conversar com um psicólogo (C8; rodada de 27/11/2026, AC-R27-33 a 43)', () => {
    it('AC-CG-76: sem nenhuma conversa mostra o vazio acolhedor com "Marcar uma conversa" e o aviso de emergência (Rita, Cuida)', async () => {
      await boot('cg_0008');
      expect(text(q('main h1'))).toBe('Conversar com um psicólogo');
      expect(text(q('.cg-page-header__desc'))).toBe('As conversas são com psicólogos da Nexus, com registro no conselho de Psicologia.');
      expect(text(q('main'))).toContain('Você ainda não marcou nenhuma conversa');
      expect(text(q('[data-role="start-booking"]'))).toBe('Marcar uma conversa');
      expect(text(q('main'))).toContain('Em emergência, ligue 192 (SAMU).');
    });

    it('AC-CG-76: havendo conversa futura, o cartão "Sua próxima conversa" vem antes do botão, com dia, hora, quem e a situação', async () => {
      await boot('cg_0024');
      const card = q('[data-role="next-conversation"]');
      const start = q('[data-role="start-booking"]');
      expect(card).not.toBeNull();
      expect(card!.compareDocumentPosition(start!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(text(q('main'))).toContain('Sua próxima conversa');
      expect(text(card)).toContain('sex, 06/11, às 14:00');
      expect(text(card)).toContain('Psicoterapia');
      expect(text(card)).toContain('No espaço de coworking');
      expect(text(q('[data-role="next-status"]'))).toBe('Confirmada');
    });

    it('AC-R27-33 e AC-CG-77: passo 1 com 3 formatos em cartões; tocar escolhe e avança ao passo 2, com um cabeçalho de passo só', async () => {
      await boot('cg_0001');
      await click(q('[data-role="start-booking"]'));
      expect(text(q('[data-step-heading]'))).toBe('Qual formato você prefere?');
      expect(q('[data-step-heading]')?.tagName).toBe('H1');
      expect(text(q('[data-role="step-count"]'))).toBe('Passo 1 de 2');
      expect(all('.cg-steps__bar span')).toHaveLength(2);
      expect(all('.cg-steps__bar span.is-on')).toHaveLength(1);
      expect(all('main h1')).toHaveLength(1);
      // Cada formato é um botão de verdade, com ícone, título e a frase.
      const cards = all<HTMLButtonElement>('[data-role="formats"] .cg-format__card');
      expect(cards.map((c) => c.tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
      expect(all('[data-role="formats"] .cg-format__title').map(text)).toEqual(['On-line', 'No espaço de coworking', 'Em casa']);
      expect(all('[data-role="formats"] .cg-format__hint').map(text)).toEqual([
        'Pelo celular ou pelo computador, de onde você estiver.',
        'Em uma sala com acesso sem degraus, em Uberlândia.',
        'O psicólogo vai até você, se o local for seguro e adequado.',
      ]);
      expect(cards.map((c) => c.querySelector('use')?.getAttribute('href'))).toEqual([
        'icons/sprite.svg#i-video',
        'icons/sprite.svg#i-building-2',
        'icons/sprite.svg#i-house',
      ]);
      // AC-R27-42: o aviso de emergência compacto continua no passo.
      expect(text(q('main'))).toContain('Em emergência, ligue 192 (SAMU).');
      await click(cards[0]);
      expect(text(q('[data-step-heading]'))).toBe('Escolha o dia e o horário');
      expect(text(q('[data-role="step-count"]'))).toBe('Passo 2 de 2');
      expect(all('.cg-steps__bar span.is-on')).toHaveLength(2);
      expect(all('main h1')).toHaveLength(1);
      expect(document.activeElement).toBe(q('[data-step-heading]'));
      expect(text(q('main'))).toContain('Em emergência, ligue 192 (SAMU).');
    });

    it('AC-R27-34 e 40: o passo 2 mostra só os dias com horário, nenhum marcado, e só os horários do dia escolhido', async () => {
      await boot('cg_0001');
      await openSlots();
      const dayInputs = days();
      expect(dayInputs.length).toBeGreaterThan(1);
      // Nada vem marcado: o aplicativo não escolhe dia nem horário pela pessoa.
      expect(dayInputs.some((d) => d.checked)).toBe(false);
      expect(slots()).toHaveLength(0);
      expect(q('[data-role="times"]')).toBeNull();
      expect(text(q('[data-role="pick-day-hint"]'))).toBe('Escolha um dia para ver os horários.');
      // Só os dias da janela de 14 dias, em ordem, e cada um com o nome acessível: dia da semana, data e quantidade de horários.
      const dates = dayInputs.map((d) => d.getAttribute('data-date') ?? '');
      expect([...dates].sort()).toEqual(dates);
      dates.forEach((d) => expect(d >= '2026-11-04' && d <= '2026-11-18', d).toBe(true));
      dayInputs.forEach((d) =>
        expect(d.getAttribute('aria-label')).toMatch(
          /^((hoje|amanhã), )?(domingo|segunda-feira|terça-feira|quarta-feira|quinta-feira|sexta-feira|sábado), \d{1,2} de [a-zç]+, \d+ horários?$/,
        ),
      );
      expect(dayInputs.every((d) => d.type === 'radio' && d.name === 'conv-day')).toBe(true);
      expect(text(q('[data-role="days"] legend'))).toBe('Dia');
      // A ficha mostra o dia da semana curto, o número e o mês; "amanhã" no lugar do dia da semana quando for o caso.
      const firstChip = dayInputs[0]!.closest('.cg-day')!;
      const expected = dayChip(dates[0]!, '2026-11-04', Number(/, (\d+) horários?$/.exec(dayInputs[0]!.getAttribute('aria-label') ?? '')?.[1]));
      expect(['hoje', 'amanhã']).toContain(expected.dow);
      expect(text(firstChip.querySelector('.cg-day__dow'))).toBe(expected.dow);
      expect(text(firstChip.querySelector('.cg-day__num'))).toBe(expected.num);
      expect(text(firstChip.querySelector('.cg-day__mon'))).toBe('nov');
      expect(dayInputs[0]!.getAttribute('aria-label')).toBe(expected.aria);
      firstChip.querySelectorAll('span').forEach((span) => expect(span.getAttribute('aria-hidden')).toBe('true'));

      await click(dayInputs[1]);
      const chosen = dates[1]!;
      // O dia escolhido fica marcado sem depender de cor: a classe, o rádio marcado e o visto.
      const chip = days()[1]!.closest('.cg-day')!;
      expect(chip.classList.contains('is-selected')).toBe(true);
      expect(days()[1]!.checked).toBe(true);
      expect(chip.querySelector('.cg-day__check use')?.getAttribute('href')).toBe('icons/sprite.svg#i-check');
      expect(all('.cg-day.is-selected')).toHaveLength(1);
      expect(text(q('[data-role="times-legend"]'))).toMatch(/^Horários de [a-zçá-]+, \d{1,2} de [a-zç]+$/);
      expect(text(q('[data-role="slots-live"]'))).toMatch(/^Horários de .+\.$/);
      // Nunca aparecem horários de dois dias: a quantidade na tela é a do dia escolhido.
      const booking = TestBed.inject(SessionBookingService);
      const ofDay = booking
        .activePsychologists()
        .flatMap((p) => booking.freeSlots(p.id, true))
        .filter((s) => s.date === chosen);
      expect(slots()).toHaveLength(ofDay.length);
      expect(days()[1]!.getAttribute('aria-label')).toContain(`, ${ofDay.length} horários`);
      const total = booking.activePsychologists().flatMap((p) => booking.freeSlots(p.id, true)).length;
      expect(slots().length).toBeLessThan(total);
    });

    it('AC-R27-03 e 35: os horários vêm em um cartão por pessoa, em ordem alfabética, com o nome completo e separados por período', async () => {
      await boot('cg_0001');
      await openSlots();
      await click(days()[1]);
      const cards = all('[data-role="times-who"]');
      const names = cards.map((c) => text(c.querySelector('.cg-times__name')));
      expect(names.length).toBeGreaterThan(1);
      expect([...names].sort((a, b) => a.localeCompare(b, 'pt-BR'))).toEqual(names);
      const fullNames = new Set(app.db.psychologists.list().map((p) => p.displayName));
      names.forEach((n) => {
        expect(fullNames.has(n), n).toBe(true);
        expect(n).not.toMatch(/Dra?\./);
      });
      // Cada cartão é uma região com o nome; cada período tem rótulo com ícone e os horários em ordem.
      cards.forEach((card) => {
        expect(card.getAttribute('aria-labelledby')).toBe(card.querySelector('.cg-times__name')?.id);
        const periods = Array.from(card.querySelectorAll('.cg-times__row'));
        expect(periods.length).toBeGreaterThan(0);
        periods.forEach((row) => {
          const label = text(row.querySelector('.cg-times__period'));
          expect(['Manhã', 'Tarde', 'Noite']).toContain(label);
          expect(row.querySelector('.cg-times__period svg')).not.toBeNull();
          const times = Array.from(row.querySelectorAll('.cg-time__text')).map(text);
          expect(times.length).toBeGreaterThan(0);
          expect([...times].sort()).toEqual(times);
          times.forEach((t) => {
            const hour = Number(t.slice(0, 2));
            expect(label).toBe(hour < 12 ? 'Manhã' : hour < 18 ? 'Tarde' : 'Noite');
          });
          expect(row.querySelector('[role="group"]')?.getAttribute('aria-labelledby')).toBe(
            `${card.querySelector('.cg-times__name')?.id} ${row.querySelector('.cg-times__period')?.id}`,
          );
        });
      });
      // O nome acessível de cada horário: a hora e o nome COMPLETO. Nunca "com João" nem "com Maria".
      slots().forEach((s) => {
        const label = s.getAttribute('aria-label') ?? '';
        expect(label).toMatch(/^\d{2}:\d{2}, com .+ .+$/);
        expect(fullNames.has(label.replace(/^\d{2}:\d{2}, com /, '')), label).toBe(true);
      });
      expect(slots().every((s) => s.type === 'radio' && s.name === 'conv-slot')).toBe(true);
      const page = text(q('main'));
      expect(page).not.toMatch(/com (João|Maria|Jessica|Isabelle|Marina|Gustavo|Luzia)(?! (Eduardo|José|Rosa|Ramos|Gomes|Medeiros|Luzdalma))/);
    });

    it('AC-R27-02 e ponto 1: em cada formato, a lista dos próximos 14 dias traz horário com cada um dos 7 psicólogos (Cuida e Sustenta)', async () => {
      const seven = ['Gustavo Medeiros', 'Isabelle Ramos', 'Jessica Rosa', 'João Eduardo', 'Luzia Luzdalma', 'Maria José', 'Marina Gomes'];
      for (const id of ['cg_0001', 'cg_0027']) {
        await boot(id);
        for (const format of ['On-line', 'No espaço de coworking', 'Em casa']) {
          await click(q('[data-role="start-booking"]'));
          await click(formatCard(format));
          // O filtro "Com quem" lista exatamente os 7, em ordem alfabética, depois de "Qualquer pessoa da equipe".
          const options = all<HTMLOptionElement>('[data-role="who-filter"] option').map(text);
          expect(options, `${id} ${format}`).toEqual(['Qualquer pessoa da equipe', ...seven]);
          // E cada um deles tem horário à vista em algum dia.
          const seen = new Set<string>();
          for (let i = 0; i < days().length; i += 1) {
            await click(days()[i]);
            all('[data-role="times-who"] .cg-times__name').forEach((n) => seen.add(text(n)));
          }
          expect([...seen].sort((a, b) => a.localeCompare(b, 'pt-BR')), `${id} ${format}`).toEqual(seven);
          await stepBack();
          await stepBack();
        }
        TestBed.resetTestingModule();
      }
    });

    it('AC-R27-36: o filtro "Com quem" reduz dias e horários aos da pessoa; sem horário com ela, a tela oferece ver todas as pessoas', async () => {
      await boot('cg_0001');
      await openSlots();
      const select = q<HTMLSelectElement>('[data-role="who-filter"]')!;
      expect(text(q('label[for="conv-who"]'))).toBe('Com quem (opcional)');
      expect(select.value).toBe('');
      const allDays = days().length;
      const choose = async (value: string): Promise<void> => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await flush();
      };
      await choose('psy_0005');
      expect(text(q('[data-role="slots-live"]'))).toBe('Mostrando os horários de João Eduardo.');
      const booking = TestBed.inject(SessionBookingService);
      const mine = booking.freeSlots('psy_0005', booking.canSeePriority('cg_0001')).filter((s) => s.date <= '2026-11-18');
      expect(mine.length).toBeGreaterThan(0);
      expect(days().length).toBe(new Set(mine.map((s) => s.date)).size);
      expect(days().length).toBeLessThanOrEqual(allDays);
      await click(days()[0]);
      expect(all('[data-role="times-who"] .cg-times__name').map(text)).toEqual(['João Eduardo']);
      slots().forEach((s) => expect(s.getAttribute('aria-label')).toMatch(/, com João Eduardo$/));
      // A pessoa escolhida ficou sem horário: o estado vazio diz o nome e oferece voltar a ver todas.
      app.db.availabilitySlots.removeWhere((s) => s.psychologistId === 'psy_0005');
      await flush();
      expect(text(q('[data-role="no-slots-who"]'))).toContain('João Eduardo não tem horários neste formato');
      expect(text(q('[data-role="no-slots-who"]'))).toContain('Não há horários com João Eduardo nos próximos 14 dias.');
      expect(slots()).toHaveLength(0);
      await click(q('[data-role="all-people"]'));
      expect(q('[data-role="no-slots-who"]')).toBeNull();
      expect(days().length).toBeGreaterThan(0);
      expect(q<HTMLSelectElement>('[data-role="who-filter"]')?.value).toBe('');
      expect(text(q('[data-role="slots-live"]'))).toBe('Mostrando os horários de todas as pessoas da equipe.');
      // O filtro é só o nome: sem foto, sem iniciais, sem descrição.
      expect(all('[data-role="times"] img, [data-role="times"] .cg-who__avatar')).toHaveLength(0);
    });

    it('AC-R27-33: voltar um passo preserva o formato, o filtro, o dia e o horário já escolhidos', async () => {
      await boot('cg_0001');
      await openSlots();
      await click(days()[1]);
      await click(slots()[1]);
      const day = days()[1]!.getAttribute('data-date');
      const slot = slots()[1]!.getAttribute('aria-label');
      await stepBack();
      expect(text(q('[data-step-heading]'))).toBe('Qual formato você prefere?');
      // O formato escolhido fica marcado com o selo "Escolhido" (texto e ícone, não só cor).
      expect(formatCard('On-line')?.classList.contains('is-chosen')).toBe(true);
      expect(all('[data-role="format-chosen"]').map(text)).toEqual(['Escolhido']);
      await click(formatCard('On-line'));
      expect(days().find((d) => d.checked)?.getAttribute('data-date')).toBe(day);
      expect(slots().find((s) => s.checked)?.getAttribute('aria-label')).toBe(slot);
      // Outro formato recomeça a escolha do dia e do horário.
      await stepBack();
      await click(formatCard('Em casa'));
      expect(days().some((d) => d.checked)).toBe(false);
    });

    it('AC-R27-35 e F.5: "Continuar" nunca fica desabilitado; sem dia ou sem horário mostra o erro de campo e leva o foco ao que falta', async () => {
      await boot('cg_0001');
      await openSlots();
      const go = q<HTMLButtonElement>('[data-role="continue"]')!;
      expect(text(go)).toBe('Continuar');
      expect(go.disabled).toBe(false);
      await click(go);
      expect(isOpen('Confirme a conversa')).toBe(false);
      expect(text(q('[data-role="pick-error"]'))).toBe('Erro: Escolha um dia e um horário para continuar.');
      expect(q('[data-role="pick-error"] .field__error')?.id).toBe('conv-pick-error');
      expect(q('[data-role="days"]')?.getAttribute('aria-describedby')).toBe('conv-pick-error');
      expect(document.activeElement).toBe(days()[0]);
      // Com o dia e sem o horário, o foco vai ao primeiro horário.
      await click(days()[0]);
      expect(q('[data-role="pick-error"]')).toBeNull();
      await click(go);
      expect(text(q('[data-role="pick-error"]'))).toBe('Erro: Escolha um dia e um horário para continuar.');
      expect(document.activeElement).toBe(slots()[0]);
      // Escolher o horário só marca a ficha (com o visto): quem avança é o botão.
      await click(slots()[0]);
      expect(isOpen('Confirme a conversa')).toBe(false);
      const chip = slots()[0]!.closest('.cg-time')!;
      expect(chip.classList.contains('is-selected')).toBe(true);
      expect(chip.querySelector('use')?.getAttribute('href')).toBe('icons/sprite.svg#i-check');
      expect(q('[data-role="pick-error"]')).toBeNull();
      await click(go);
      expect(isOpen('Confirme a conversa')).toBe(true);
    });

    it('AC-CG-77: só psicólogos com registro ativo aparecem', async () => {
      await boot('cg_0001');
      const jessicaSlots = app.db.availabilitySlots.query((s) => s.psychologistId === 'psy_0001' && s.status === 'open').length;
      expect(jessicaSlots).toBeGreaterThan(0);
      app.db.psychologists.update('psy_0001', { crpStatus: 'inactive' });
      await openSlots();
      expect(all<HTMLOptionElement>('[data-role="who-filter"] option').map(text)).not.toContain('Jessica Rosa');
      for (let i = 0; i < days().length; i += 1) {
        await click(days()[i]);
        expect(slots().some((s) => (s.getAttribute('aria-label') ?? '').includes('Jessica'))).toBe(false);
      }
    });

    it('AC-CG-77 e AC-R27-39: no coworking mostra a sala com os 4 itens de acessibilidade (nunca a Jacarandá); sem horário, "Escolher outro formato" e "Fale conosco"', async () => {
      await boot('cg_0001');
      await openSlots('No espaço de coworking');
      expect(text(q('[data-role="room"]'))).toMatch(/^Sala (Girassol|Ipê), Rua Exemplo, 120, Uberlândia$/);
      expect(text(q('[data-role="room"]'))).not.toContain('Jacarandá');
      // Sem nenhuma sala reservável, o formato não tem horário.
      TestBed.resetTestingModule();
      await boot('cg_0001');
      app.db.rooms.all().forEach((r) => app.db.rooms.update(r.id, { active: false }));
      await openSlots('No espaço de coworking');
      expect(days()).toHaveLength(0);
      expect(slots()).toHaveLength(0);
      expect(q('[data-role="who-filter"]')).toBeNull();
      expect(q('[data-role="continue"]')).toBeNull();
      expect(text(q('[data-role="no-slots"] .empty__title'))).toBe('Não há horários neste formato');
      expect(text(q('main'))).toContain('Não há horários neste formato nos próximos 14 dias. Escolha outro formato ou fale conosco.');
      expect(button('Fale conosco')).toBeDefined();
      // "Escolher outro formato" volta ao passo 1.
      await click(button('Escolher outro formato'));
      await settleHistory();
      expect(text(q('[data-step-heading]'))).toBe('Qual formato você prefere?');
    });

    it('AC-CG-78 e AC-R27-37: "Continuar" abre a folha de resumo, em lista de fatos, antes de gravar; "O que você procura?" vem vazio e não deixa gravar sem escolher', async () => {
      await boot('cg_0001');
      const before = app.db.careSessions.size();
      await goToSummary();
      expect(isOpen('Confirme a conversa')).toBe(true);
      const summary = sheet('Confirme a conversa');
      // Lista de fatos com rótulo e ícone, na ordem Quando, Com quem, Como, Valor (o on-line não tem Onde).
      const rows = Array.from(summary.querySelectorAll('dl.cg-facts > .cg-facts__row'));
      expect(rows.map((r) => text(r.querySelector('dt')))).toEqual(['Quando', 'Com quem', 'Como', 'Valor']);
      rows.forEach((r) => expect(r.querySelector(':scope > svg.icon')).not.toBeNull());
      expect(text(q('[data-role="summary-when"] dd'))).toMatch(
        /^(Domingo|Segunda-feira|Terça-feira|Quarta-feira|Quinta-feira|Sexta-feira|Sábado), \d{1,2} de [a-zç]+, às \d{2}:\d{2} \(1 hora\)$/,
      );
      // Nome completo, da equipe de psicologia, sem tratamento, com o CRP marcado "fictício".
      expect(text(q('[data-role="summary-who"] dd'))).toMatch(/^[^.,]+ [^.,]+, da equipe de psicologia \(CRP-04\/\d{5}, fictício\)$/);
      expect(text(q('[data-role="summary-who"] dd'))).not.toMatch(/Dra?\./);
      expect(text(q('[data-role="summary-how"] dd'))).toBe('On-line');
      expect(q('[data-role="summary-place"]')).toBeNull();
      expect(text(q('[data-role="summary-notice"]'))).toBe('O psicólogo confirma se o formato on-line serve para você. Se não servir, combina outro formato.');
      // Ana (Cuida, 1 sessão por mês) já usou a de novembro: esta é avulsa.
      expect(text(q('[data-role="summary-quota"]'))).toBe('Você já usou a sessão do mês incluída no plano. Esta conversa é avulsa: R$ 120,00.');
      expect(text(q('[data-role="summary-total"]'))).toBe('Total: R$ 120,00');
      expect(text(summary.querySelector('.cg-choices__legend'))).toBe('O que você procura?');
      expect(all<HTMLInputElement>('app-cg-sheet .cg-choice__input').some((i) => i.checked)).toBe(false);
      expect(all('app-cg-sheet .cg-choice__label').map(text)).toEqual(['Psicoterapia', 'Orientação psicológica', 'Ainda não sei']);
      // AC-R27-25 e 29: um botão principal só, e a ação segura tem nome próprio (nunca "Voltar").
      expect(Array.from(summary.querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Marcar conversa', 'Escolher outro horário']);
      expect(summary.querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(1);
      await click(q('[data-role="confirm-booking"]'));
      // O erro é de campo, junto da pergunta, e o foco vai à primeira opção.
      expect(text(q('[data-role="kind-error"]'))).toBe('Erro: Escolha uma das opções para continuar.');
      expect(q('[data-role="summary-error"]')).toBeNull();
      expect(document.activeElement).toBe(summary.querySelector('.cg-choice__input'));
      expect(app.db.careSessions.size()).toBe(before);
      expect(isOpen('Confirme a conversa')).toBe(true);
      await chooseKind('Psicoterapia');
      expect(q('[data-role="kind-error"]')).toBeNull();
      // "Escolher outro horário" fecha a folha e mantém o dia e o horário.
      await click(button('Escolher outro horário', summary));
      expect(isOpen('Confirme a conversa')).toBe(false);
      expect(days().some((d) => d.checked)).toBe(true);
      expect(slots().some((s) => s.checked)).toBe(true);
      expect(app.db.careSessions.size()).toBe(before);
    });

    it('AC-CG-79 (docs/20): dentro da cota a conversa é incluída (R$ 0,00); além dela, avulsa com o valor e o aviso', async () => {
      // Ana (Cuida, 1 sessão por mês) já usou a de novembro: a próxima de novembro é avulsa, com a frase no singular.
      await boot('cg_0001');
      expect(text(q('[data-role="quota"]'))).toBe('Neste mês: 1 de 1 sessão usada');
      await goToSummary();
      expect(text(q('[data-role="summary-when"]'))).toContain('de novembro');
      expect(text(q('[data-role="summary-quota"]'))).toBe('Você já usou a sessão do mês incluída no plano. Esta conversa é avulsa: R$ 120,00.');
      expect(text(q('[data-role="summary-total"]'))).toBe('Total: R$ 120,00');
      expect(q('[data-role="summary-included"]')).toBeNull();
      expect(text(q('[data-role="summary-payment"]'))).toBe('O pagamento é feito diretamente no atendimento. No protótipo, não há cobrança.');
      TestBed.resetTestingModule();
      // Cancelada com antecedência, a sessão de novembro devolve a cota: a próxima volta a ser incluída (R$ 0,00).
      await boot('cg_0001');
      const used = app.db.careSessions.find(
        (s) => s.caregiverId === 'cg_0001' && s.includedInPlan === true && s.startAt.startsWith('2026-11') && s.status !== 'cancelled_by_user',
      )!;
      app.db.careSessions.update(used.id, { status: 'cancelled_by_user' });
      await flush();
      expect(text(q('[data-role="quota"]'))).toBe('Neste mês: 0 de 1 sessão usada');
      await goToSummary();
      expect(text(q('[data-role="summary-included"]'))).toBe('Incluída no seu plano (1 de 1 neste mês)');
      expect(text(q('[data-role="summary-total"]'))).toBe('Total: R$ 0,00');
      expect(q('[data-role="summary-payment"]')).toBeNull();
      expect(text(sheet('Confirme a conversa'))).not.toMatch(/desconto/i);
      // Com limite maior que 1 (Sustenta), o aviso fica no plural.
      expect(QUOTA_USED_UP(2, 'R$ 120,00')).toBe('Você já usou as 2 sessões do mês incluídas no plano. Esta conversa é avulsa: R$ 120,00.');
      expect(QUOTA_USED_UP(1, 'R$ 120,00')).toBe('Você já usou a sessão do mês incluída no plano. Esta conversa é avulsa: R$ 120,00.');
    });

    it('docs/20, decisão do líder e AC-R27-43: no Livre e no Essencial a rota /atendimento redireciona para a porta de Cuidar de mim', async () => {
      for (const id of ['cg_0003', 'cg_0016', 'cg_0002']) {
        await boot(id);
        expect(app.router.url, id).toBe('/cuidador/cuidar-de-mim');
        expect(text(q('main h1'))).toBe('Cuidar de mim');
        expect(q('[data-role="start-booking"]')).toBeNull();
        TestBed.resetTestingModule();
      }
    });

    it('AC-CG-80 e C.6: Marcar conversa grava a sessão (formato, horário, tipo e preço do plano) e leva à tela de sucesso, que diz o que foi pedido e o próximo passo', async () => {
      await boot('cg_0001');
      await goToSummary();
      const target = pickedSlot();
      const when = text(q('[data-role="summary-when"] dd')).replace(' (1 hora)', '');
      const available = app.db.availabilitySlots.count((s) => s.status === 'open');
      await chooseKind('Psicoterapia');
      await click(q('[data-role="confirm-booking"]'));
      const created = app.db.careSessions.all().at(-1)!;
      expect(created).toMatchObject({
        caregiverId: 'cg_0001',
        psychologistId: target.psychologistId,
        slotId: target.id,
        modality: 'online',
        kind: 'psychotherapy',
        status: 'scheduled',
        // Ana (Cuida, 1 sessão por mês) já usou a de novembro: a conversa nova é avulsa.
        priceCents: 12000,
        discountPercent: 0,
        includedInPlan: false,
        durationMin: 60,
      });
      expect(created.startAt.startsWith(target.date)).toBe(true);
      expect(app.db.availabilitySlots.get(created.slotId)?.status).toBe('booked');
      expect(app.db.availabilitySlots.count((s) => s.status === 'open')).toBe(available - 1);
      expect(isOpen('Confirme a conversa')).toBe(false);
      // A tela de sucesso substitui a faixa: título no h1 (com o foco), o que foi pedido e o próximo passo.
      const done = q('[data-role="done"]');
      expect(done).not.toBeNull();
      expect(q('[data-step-heading]')).toBeNull();
      expect(all('main h1').map(text)).toEqual(['Pedido de conversa enviado']);
      expect(document.activeElement).toBe(q('main h1'));
      const name = app.db.psychologists.require(target.psychologistId).displayName;
      expect(text(q('[data-role="confirmation"]'))).toBe(`${when}, com ${name}. On-line.`);
      expect(text(q('[data-role="confirmation-next"]'))).toBe('O psicólogo confirma até 24 horas antes da conversa. Você pode acompanhar em Rotina.');
      expect(Array.from(done!.querySelectorAll('.cg-actions > *')).map(text)).toEqual(['Ver na agenda', 'Voltar para as minhas conversas']);
      expect(done!.querySelector('a.btn--primary')?.getAttribute('href')).toBe('/cuidador/rotina/agenda');
      expect(text(q('main'))).toContain('Em emergência, ligue 192 (SAMU).');
      // "Voltar para as minhas conversas": o cartão traz o dia e "A confirmar"; não há faixa de confirmação no alto.
      await click(q('[data-role="back-to-conversations"]'));
      expect(text(q('main h1'))).toBe('Conversar com um psicólogo');
      expect(q('[data-role="done"]')).toBeNull();
      expect(q('main app-cg-note.cg-note--ok')).toBeNull();
      expect(text(q('[data-role="next-status"]'))).toBe('A confirmar');
      expect(text(q('[data-role="next-conversation"]'))).toContain('Psicoterapia');
      expect(text(q('[data-role="next-conversation"]'))).toContain(`Com ${name}`);
      // Uma marcação nova começa sem nada escolhido.
      await click(q('[data-role="start-booking"]'));
      expect(all('[data-role="format-chosen"]')).toHaveLength(0);
    });

    it('CXC-013: o voltar do aparelho desfaz um passo por vez (horário, formato, início) em vez de sair da tela', async () => {
      await boot('cg_0001');
      await click(q('[data-role="start-booking"]'));
      expect(text(q('[data-step-heading]'))).toBe('Qual formato você prefere?');
      await click(formatCard('On-line'));
      expect(text(q('[data-step-heading]'))).toBe('Escolha o dia e o horário');
      const back = async (): Promise<void> => {
        window.history.back();
        await new Promise((resolve) => setTimeout(resolve, 40));
        await flush();
      };
      await back();
      expect(text(q('[data-step-heading]'))).toBe('Qual formato você prefere?');
      await back();
      expect(q('[data-step-heading]')).toBeNull();
      expect(q('[data-role="start-booking"]')).not.toBeNull();
      expect(app.router.url).toBe('/cuidador/cuidar-de-mim/atendimento');
    });

    it('"Ainda não sei" grava orientação psicológica (S-07) e a conversa mostra "A definir na conversa" (CXC-007)', async () => {
      await boot('cg_0001');
      await goToSummary();
      await chooseKind('Ainda não sei');
      await click(q('[data-role="confirm-booking"]'));
      expect(app.db.careSessions.all().at(-1)?.kind).toBe('guidance');
      expect(app.db.careSessions.all().at(-1)?.kindUndecided).toBe(true);
      await click(q('[data-role="back-to-conversations"]'));
      expect(text(q('[data-role="next-conversation"]'))).toContain('A definir na conversa');
      expect(text(q('[data-role="next-conversation"]'))).not.toContain('Orientação psicológica');
    });

    it('AC-CG-81 e AC-R27-41: horário tomado por outra pessoa no instante de gravar mostra o erro de ação na folha, "Escolher outro horário" vira a ação principal e a lista volta atualizada, com o formato e o dia', async () => {
      await boot('cg_0001');
      await goToSummary();
      await chooseKind('Orientação psicológica');
      const booking = TestBed.inject(SessionBookingService);
      const target = pickedSlot();
      const day = days().find((d) => d.checked)?.getAttribute('data-date');
      const shown = slots().length;
      // Outra pessoa (Rita, que também vê todos os horários) pega o mesmo horário antes.
      // O serviço do núcleo só agenda para quem está na sessão (QAC-001): a outra pessoa é simulada direto no banco.
      app.db.careSessions.create({
        caregiverId: 'cg_0008',
        psychologistId: target.psychologistId,
        slotId: target.id,
        startAt: booking.startOf(target),
        durationMin: 60,
        modality: 'online',
        kind: 'guidance',
        status: 'scheduled',
        priceCents: 10200,
        discountPercent: 15,
      });
      app.db.availabilitySlots.update(target.id, { status: 'booked' });
      const sessions = app.db.careSessions.size();
      await click(q('[data-role="confirm-booking"]'));
      const summary = sheet('Confirme a conversa');
      // O erro de ação fica logo acima do rodapé, no aviso compacto (padrão do ponto 13).
      const error = summary.querySelector('.cg-sheet__status app-cg-note');
      expect(error?.classList.contains('cg-note--error')).toBe(true);
      expect(error?.classList.contains('cg-note--compact')).toBe(true);
      expect(error?.getAttribute('role')).toBe('alert');
      expect(text(q('[data-role="summary-error"]'))).toBe('Este horário acabou de ser reservado por outra pessoa. Escolha outro horário.');
      expect(app.db.careSessions.size()).toBe(sessions);
      expect(isOpen('Confirme a conversa')).toBe(true);
      expect(text(q('[data-role="summary-how"] dd'))).toBe('On-line');
      // "Escolher outro horário" vira a única ação, principal.
      expect(Array.from(summary.querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Escolher outro horário']);
      expect(summary.querySelector('.cg-sheet__footer .btn--primary')?.getAttribute('data-role')).toBe('pick-another');
      await click(summary.querySelector('[data-role="pick-another"]'));
      expect(isOpen('Confirme a conversa')).toBe(false);
      // A lista por trás já está atualizada: o formato e o dia continuam, o horário tomado saiu e nada fica marcado.
      expect(text(q('[data-step-heading]'))).toBe('Escolha o dia e o horário');
      expect(days().find((d) => d.checked)?.getAttribute('data-date')).toBe(day);
      expect(slots()).toHaveLength(shown - 1);
      expect(slots().some((s) => s.checked)).toBe(false);
    });

    it('AC-CG-84: "Em casa" pede o endereço como primeiro bloco, mostra o aviso de segurança e grava a segurança como ainda não confirmada', async () => {
      await boot('cg_0001');
      await openSlots('Em casa');
      expect(text(q('main'))).toContain('Endereço da conversa');
      const address = q<HTMLInputElement>('#conv-address')!;
      expect(address.compareDocumentPosition(q('[data-role="who-filter"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // Sem endereço não abre o resumo, e o foco vai ao campo.
      await click(days()[0]);
      await click(slots()[0]);
      await click(q('[data-role="continue"]'));
      expect(isOpen('Confirme a conversa')).toBe(false);
      expect(text(q('.field__error'))).toContain('Informe o endereço da conversa.');
      expect(document.activeElement).toBe(q('#conv-address'));
      const input = q<HTMLInputElement>('#conv-address')!;
      input.value = 'Rua das Flores, 45, Uberlândia';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
      await click(q('[data-role="continue"]'));
      expect(isOpen('Confirme a conversa')).toBe(true);
      const rows = Array.from(sheet('Confirme a conversa').querySelectorAll('dl.cg-facts > .cg-facts__row dt')).map(text);
      expect(rows).toEqual(['Quando', 'Com quem', 'Como', 'Onde', 'Valor']);
      expect(text(q('[data-role="summary-place"] dd'))).toBe('Rua das Flores, 45, Uberlândia');
      expect(text(q('[data-role="summary-notice"]'))).toBe('O psicólogo confirma se o local é adequado e seguro antes de confirmar a conversa.');
      await chooseKind('Psicoterapia');
      await click(q('[data-role="confirm-booking"]'));
      const created = app.db.careSessions.all().at(-1)!;
      expect(created).toMatchObject({ modality: 'in_person_home', homeAddress: 'Rua das Flores, 45, Uberlândia', homeVisitConfirmedSafe: false, status: 'scheduled' });
      expect(text(q('[data-role="confirmation"]'))).toMatch(/\. Em casa\.$/);
    });

    it('no coworking a sessão grava a sala e o resumo mostra o local na linha "Onde"', async () => {
      await boot('cg_0001');
      await goToSummary('No espaço de coworking');
      expect(text(q('[data-role="summary-place"] dt'))).toBe('Onde');
      expect(text(q('[data-role="summary-place"] dd'))).toMatch(/^Sala (Girassol|Ipê), Rua Exemplo, 120, Uberlândia$/);
      await chooseKind('Psicoterapia');
      await click(q('[data-role="confirm-booking"]'));
      const created = app.db.careSessions.all().at(-1)!;
      expect(created.modality).toBe('in_person_coworking');
      expect(['room_0001', 'room_0002']).toContain(created.roomId);
    });

    it('AC-R27-29 e 30: o detalhe da conversa traz os fatos em lista com rótulo e ícone; "Cancelar conversa" é um link no fim do corpo e o rodapé tem "Remarcar" e "Fechar"', async () => {
      await boot('cg_0024');
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      expect(isOpen('Sua conversa')).toBe(true);
      const detail = sheet('Sua conversa');
      const rows = Array.from(detail.querySelectorAll('dl.cg-facts > .cg-facts__row'));
      expect(rows.map((r) => text(r.querySelector('dt')))).toEqual(['Quando', 'Com quem', 'Como', 'Onde', 'Situação']);
      rows.forEach((r) => expect(r.querySelector(':scope > svg.icon')).not.toBeNull());
      expect(text(q('[data-role="detail-when"]'))).toBe('sex, 06/11, às 14:00');
      expect(text(q('[data-role="detail-who"]'))).toBe('Marina Gomes, da equipe de psicologia (CRP-04/00104, fictício)');
      expect(text(q('[data-role="detail-how"]'))).toBe('No espaço de coworking · Psicoterapia');
      expect(text(q('[data-role="detail-place"]'))).toMatch(/^Sala (Girassol|Ipê), Rua Exemplo, 120, Uberlândia$/);
      expect(text(q('[data-role="detail-status"]'))).toBe('Confirmada');
      expect(Array.from(detail.querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Remarcar', 'Fechar']);
      expect(detail.querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(1);
      const cancel = detail.querySelector('.cg-sheet__body [data-role="cancel"]');
      expect(text(cancel)).toBe('Cancelar conversa');
      expect(cancel?.classList.contains('cg-link-btn')).toBe(true);
      await click(button('Fechar', detail));
      expect(isOpen('Sua conversa')).toBe(false);
    });

    it('AC-CG-82 e 83: cancelar a 24 horas ou mais diz que libera o horário sem custo; a folha tem só "Cancelar a conversa" e "Manter a conversa", com "Remarcar em vez de cancelar" como link no corpo', async () => {
      await boot('cg_0024');
      const session = app.db.careSessions.find((s) => s.caregiverId === 'cg_0024' && s.status === 'confirmed')!;
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      expect(isOpen('Sua conversa')).toBe(true);
      await click(q('[data-role="cancel"]'));
      // Duas folhas nunca ficam empilhadas: o detalhe fecha antes de a confirmação abrir.
      expect(isOpen('Sua conversa')).toBe(false);
      expect(isOpen('Cancelar a conversa?')).toBe(true);
      const cancel = sheet('Cancelar a conversa?');
      expect(cancel.querySelector('dialog')?.classList.contains('cg-sheet--sm')).toBe(true);
      expect(text(q('[data-role="cancel-what"]'))).toBe('sex, 06/11, às 14:00, com Marina Gomes.');
      expect(text(q('[data-role="cancel-effect"]'))).toBe('O cancelamento libera o horário. Não há custo.');
      const actions = Array.from(cancel.querySelectorAll('.cg-sheet__footer button'));
      expect(actions.map(text)).toEqual(['Cancelar a conversa', 'Manter a conversa']);
      expect(actions[0]?.classList.contains('btn--danger-quiet')).toBe(true);
      expect(cancel.querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(0);
      // O foco inicial fica na ação segura.
      expect(text(document.activeElement)).toBe('Manter a conversa');
      const instead = cancel.querySelector('.cg-sheet__body [data-role="reschedule-instead"]');
      expect(text(instead)).toBe('Remarcar em vez de cancelar');
      expect(instead?.classList.contains('cg-link-btn')).toBe(true);
      await click(q('[data-role="confirm-cancel"]'));
      expect(app.db.careSessions.require(session.id)).toMatchObject({ status: 'cancelled_by_user' });
      expect(app.db.availabilitySlots.get(session.slotId)?.status).toBe('open');
      expect(q('[data-role="next-conversation"]')).toBeNull();
      await click(q('[data-role="previous"] summary'));
      expect(text(q('[data-role="previous"]'))).toContain('Cancelada por você');
      // Uma conversa que não vai mais acontecer só se lê: "Fechar", sem remarcar nem cancelar.
      await click(all('[data-role="previous"] .cg-row').find((r) => text(r).includes('Cancelada por você')));
      expect(Array.from(sheet('Sua conversa').querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual(['Fechar']);
      expect(sheet('Sua conversa').querySelector('[data-role="cancel"]')).toBeNull();
    });

    it('AC-CG-82 e CXC-006: a menos de 24 horas a folha diz o efeito (a conversa conta como perdida, sem cobrança), sem "Remarcar em vez de cancelar"', async () => {
      await boot('cg_0024');
      app.clock.setSimulated('2026-11-06', '08:00');
      await flush();
      const session = app.db.careSessions.find((s) => s.caregiverId === 'cg_0024' && s.status === 'confirmed')!;
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      await click(q('[data-role="cancel"]'));
      expect(text(q('[data-role="cancel-effect"]'))).toBe('Faltam menos de 24 horas. Se cancelar agora, a conversa conta como perdida. Não há cobrança.');
      // O efeito é o mesmo de remarcar: a falsa saída "em vez de cancelar" não aparece.
      expect(button('Remarcar em vez de cancelar')).toBeUndefined();
      expect(sheet('Cancelar a conversa?').querySelector('[data-role="reschedule-instead"]')).toBeNull();
      expect(button('Manter a conversa', sheet('Cancelar a conversa?'))).toBeDefined();
      await click(q('[data-role="confirm-cancel"]'));
      expect(app.db.careSessions.require(session.id).status).toBe('no_show');
    });

    it('"Manter a conversa" na folha de cancelar não muda nada', async () => {
      await boot('cg_0024');
      const session = app.db.careSessions.find((s) => s.caregiverId === 'cg_0024' && s.status === 'confirmed')!;
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      await click(q('[data-role="cancel"]'));
      await click(button('Manter a conversa', sheet('Cancelar a conversa?')));
      expect(isOpen('Cancelar a conversa?')).toBe(false);
      expect(app.db.careSessions.require(session.id).status).toBe('confirmed');
    });

    it('"Remarcar em vez de cancelar" fecha a folha de cancelar e abre o passo do horário, sem cancelar nada', async () => {
      await boot('cg_0024');
      const session = app.db.careSessions.find((s) => s.caregiverId === 'cg_0024' && s.status === 'confirmed')!;
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      await click(q('[data-role="cancel"]'));
      await click(q('[data-role="reschedule-instead"]'));
      expect(isOpen('Cancelar a conversa?')).toBe(false);
      expect(text(q('[data-step-heading]'))).toBe('Escolha o novo dia e o novo horário');
      expect(app.db.careSessions.require(session.id).status).toBe('confirmed');
    });

    it('AC-CG-83: remarcar pula o formato (sem contador), escolhe o horário novo e só então libera o antigo; a tela de sucesso diz "Novo horário enviado"', async () => {
      await boot('cg_0024');
      const old = app.db.careSessions.find((s) => s.caregiverId === 'cg_0024' && s.status === 'confirmed')!;
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      await click(q('[data-role="reschedule"]'));
      expect(isOpen('Sua conversa')).toBe(false);
      expect(text(q('[data-step-heading]'))).toBe('Escolha o novo dia e o novo horário');
      expect(q('[data-role="step-count"]')).toBeNull();
      expect(q('.cg-steps__bar')).toBeNull();
      // O formato (coworking) e o tipo (psicoterapia) ficam como estavam.
      expect(text(q('[data-role="room"]'))).toContain('Sala');
      await click(days()[0]);
      await click(slots()[0]);
      await click(q('[data-role="continue"]'));
      expect(isOpen('Confirme o novo horário')).toBe(true);
      expect(text(q('[data-role="summary-effect"]'))).toBe('O horário atual só é liberado depois que você marcar o novo.');
      expect(sheet('Confirme o novo horário').querySelector('app-cg-choice-group')).toBeNull();
      expect(Array.from(sheet('Confirme o novo horário').querySelectorAll('.cg-sheet__footer button')).map(text)).toEqual([
        'Salvar novo horário',
        'Escolher outro horário',
      ]);
      expect(app.db.availabilitySlots.get(old.slotId)?.status).toBe('booked');
      await click(button('Salvar novo horário'));
      const created = app.db.careSessions.all().at(-1)!;
      expect(created).toMatchObject({ caregiverId: 'cg_0024', status: 'scheduled', kind: 'psychotherapy', modality: 'in_person_coworking' });
      expect(app.db.careSessions.require(old.id)).toMatchObject({ status: 'cancelled_by_user', rescheduledToId: created.id });
      expect(app.db.availabilitySlots.get(old.slotId)?.status).toBe('open');
      expect(text(q('main h1'))).toBe('Novo horário enviado');
      expect(text(q('[data-role="confirmation"]'))).toMatch(/, às \d{2}:\d{2}, com .+ .+\. No espaço de coworking\.$/);
      // Voltar da remarcação leva ao início (não há passo de formato para voltar).
      await click(q('[data-role="back-to-conversations"]'));
      expect(text(q('main h1'))).toBe('Conversar com um psicólogo');
    });

    it('remarcar a menos de 24 horas avisa antes que a conversa atual conta como perdida (CXC-006)', async () => {
      await boot('cg_0024');
      app.clock.setSimulated('2026-11-06', '09:00');
      await flush();
      await click(q('[data-role="next-conversation"]')?.closest('app-cg-card')?.querySelector('button'));
      await click(q('[data-role="reschedule"]'));
      // Não há vaga nova no mesmo dia: o aviso vem na folha de resumo do primeiro horário aberto.
      await click(days()[0]);
      const slot = slots()[0];
      expect(slot).toBeDefined();
      await click(slot);
      await click(q('[data-role="continue"]'));
      expect(text(q('[data-role="summary-effect"]'))).toBe('Faltam menos de 24 horas. Se remarcar agora, a conversa atual conta como perdida. Não há cobrança.');
    });

    it('AC-CG-85 e AC-R27-38: cada conversa mostra o caráter e os horários de prioridade aparecem sem etiqueta nem explicação, em ordem alfabética de quem atende (Rita, Cuida)', async () => {
      await boot('cg_0008');
      const booking = TestBed.inject(SessionBookingService);
      const withPriority = booking
        .activePsychologists()
        .flatMap((p) => booking.freeSlots(p.id, true))
        .filter((s) => s.priorityOnly);
      expect(withPriority.length).toBeGreaterThan(0);
      await openSlots();
      // O dia de um horário de prioridade: ele está na tela, igual aos outros.
      const day = days().find((d) => d.getAttribute('data-date') === withPriority[0]!.date);
      expect(day).toBeDefined();
      await click(day);
      const page = text(q('main')).toLowerCase();
      ['prioridade', 'prioritári', 'urgente', 'destaque', 'reservado para você'].forEach((w) => expect(page.includes(w)).toBe(false));
      // Todas as fichas são iguais, sem atributo nem classe de diferença.
      const inputs = slots();
      expect(inputs.length).toBeGreaterThan(0);
      expect(new Set(inputs.map((b) => b.className)).size).toBe(1);
      expect(new Set(inputs.map((b) => b.closest('.cg-time')?.className)).size).toBe(1);
      expect(inputs.every((b) => b.getAttribute('title') === null && b.getAttribute('aria-describedby') === null)).toBe(true);
      // Quem não tem o direito (sem prioridade de agenda) veria menos horários, e também sem etiqueta.
      expect(booking.freeSlots(withPriority[0]!.psychologistId, false).some((s) => s.id === withPriority[0]!.id)).toBe(false);
    });

    it('quem retirou a autorização de saúde marca a conversa normalmente: a agenda não depende dela (Lourdes sem o consentimento)', async () => {
      await boot('cg_0024');
      const consent = app.db.consents.find((c) => c.caregiverId === 'cg_0024' && c.key === 'health_data');
      app.db.consents.update(consent?.id ?? '', { status: 'revoked' });
      await flush();
      await goToSummary();
      await chooseKind('Psicoterapia');
      await click(q('[data-role="confirm-booking"]'));
      expect(app.db.careSessions.all().at(-1)).toMatchObject({ caregiverId: 'cg_0024', status: 'scheduled' });
    });

    it('AC-CG-86: a tela inteira não mostra pontuação, faixa, alerta nem a palavra paciente, nem travessão ou exclamação', async () => {
      await boot('cg_0001');
      await goToSummary();
      const body = text(q('main')).toLowerCase() + ' ' + text(sheet('Confirme a conversa')).toLowerCase();
      ['pontuação', 'pontos', 'faixa', 'alerta', 'paciente', 'sobrecarga', 'eficácia'].forEach((w) => expect(body.includes(w)).toBe(false));
      expect(/[\u2014\u2013!]/.test(body)).toBe(false);
    });

    it('AC-R27-23, 25, 28 e 32: as três folhas desta tela seguem a anatomia única (cabeçalho com "Fechar", um botão principal no máximo, nenhuma ação "Voltar", "Sim" ou "OK")', async () => {
      await boot('cg_0024');
      const dialogs = all('app-psychologist-page dialog.cg-sheet');
      expect(dialogs).toHaveLength(3);
      expect(dialogs.map((d) => text(d.querySelector('.cg-sheet__title')))).toEqual(['Confirme a conversa', 'Sua conversa', 'Cancelar a conversa?']);
      dialogs.forEach((dialog) => {
        const title = dialog.querySelector('header.cg-sheet__header > h2.cg-sheet__title');
        expect(dialog.getAttribute('aria-labelledby')).toBe(title?.id);
        expect(dialog.querySelector('header.cg-sheet__header > button.cg-sheet__close')?.getAttribute('aria-label')).toBe('Fechar');
        expect(dialog.querySelectorAll('.cg-sheet__footer .btn--primary').length).toBeLessThanOrEqual(1);
        expect(dialog.querySelector('.cg-sheet__footer .btn--danger')).toBeNull();
        Array.from(dialog.querySelectorAll('.cg-sheet__footer button, .cg-sheet__footer a')).forEach((action) =>
          expect(text(action)).not.toMatch(/^(Voltar|Sim|OK|Não)$/),
        );
      });
    });

    it('os erros de marcação seguem o catálogo (F.6, linhas 28 a 36): frase com o que houve e o que fazer, sem explicar o motivo de um horário de prioridade', () => {
      expect(bookingErrorText([{ field: 'slot', message: 'Essa vaga não está disponível para este cuidador. Escolha outro horário.' }])).toEqual({
        field: 'slot',
        error: 'Este horário não está mais disponível. Escolha outro horário.',
      });
      expect(bookingErrorText([{ field: 'slot', message: 'Essa vaga acabou de ser reservada.' }]).error).toBe(
        'Este horário acabou de ser reservado por outra pessoa. Escolha outro horário.',
      );
      expect(bookingErrorText([{ field: 'slot', message: 'Esse horário já passou.' }]).error).toBe('Este horário já passou. Escolha outro horário.');
      expect(bookingErrorText([{ field: 'room', message: 'x' }]).error).toBe('Não há sala disponível neste horário. Escolha outro horário ou outro formato.');
      expect(bookingErrorText([{ field: 'modality', message: 'x' }]).error).toBe('Escolha o formato da conversa.');
      expect(bookingErrorText([{ field: 'plan', message: 'x' }]).error).toBe('O seu plano atual não inclui esta conversa. Consulte o que ele inclui em Meu plano.');
      // Falha desconhecida: a frase única, nunca a mensagem crua do núcleo.
      const unique = 'Não foi possível marcar a conversa. Tente novamente. Se o problema continuar, fale conosco.';
      expect(bookingErrorText([]).error).toBe(unique);
      expect(bookingErrorText([{ field: 'caregiverId', message: 'TypeError: x is undefined' }]).error).toBe(unique);
    });

    it('funções do passo do horário: período pela hora, cartões por pessoa em ordem alfabética e a ficha do dia', () => {
      expect(periodOf('08:00')).toBe('morning');
      expect(periodOf('11:59')).toBe('morning');
      expect(periodOf('12:00')).toBe('afternoon');
      expect(periodOf('17:59')).toBe('afternoon');
      expect(periodOf('18:00')).toBe('night');
      const slot = (psychologistId: string, psychologistName: string, time: string) => ({ slotId: `${psychologistId}-${time}`, psychologistId, psychologistName, date: '2026-11-05', time });
      const groups = groupByPerson([slot('p2', 'Maria José', '14:00'), slot('p1', 'João Eduardo', '19:00'), slot('p2', 'Maria José', '09:00'), slot('p1', 'João Eduardo', '08:00'), slot('p3', 'Isabelle Ramos', '10:00')]);
      expect(groups.map((g) => g.name)).toEqual(['Isabelle Ramos', 'João Eduardo', 'Maria José']);
      expect(groups[1]?.periods.map((p) => `${p.label}: ${p.slots.map((s) => s.time).join(' ')}`)).toEqual(['Manhã: 08:00', 'Noite: 19:00']);
      expect(groups[2]?.periods.map((p) => p.label)).toEqual(['Manhã', 'Tarde']);
      expect(dayChip('2026-11-05', '2026-11-04', 6)).toEqual({ dow: 'amanhã', num: '5', mon: 'nov', full: 'quinta-feira, 5 de novembro', aria: 'amanhã, quinta-feira, 5 de novembro, 6 horários' });
      expect(dayChip('2026-11-04', '2026-11-04', 1).aria).toBe('hoje, quarta-feira, 4 de novembro, 1 horário');
      expect(dayChip('2026-11-27', '2026-11-04', 2)).toMatchObject({ dow: 'sex', num: '27', mon: 'nov', aria: 'sexta-feira, 27 de novembro, 2 horários' });
      expect(fullWhenText('2026-11-27', '10:00')).toBe('Sexta-feira, 27 de novembro, às 10:00');
    });
  });

  describe('vida do atendimento (V2)', () => {
    it('a próxima conversa tem o bloco de data (mês curto e dia) e cada passo tem um só h1', async () => {
      await boot('cg_0001');
      const tile = q('[data-role="next-conversation"] .conv__date');
      expect(tile?.getAttribute('aria-hidden')).toBe('true');
      expect(tile?.querySelector('.conv__mon')?.textContent?.trim()).toMatch(/^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)$/);
      expect(tile?.querySelector('.conv__dom')?.textContent?.trim()).toMatch(/^\d{2}$/);
      await click(q('[data-role="start-booking"]'));
      expect(text(q('.cg-steps__count'))).toBe('Passo 1 de 2');
      expect(all('main h1')).toHaveLength(1);
      await click(formatCard('On-line'));
      expect(text(q('.cg-steps__count'))).toBe('Passo 2 de 2');
      expect(all('main h1')).toHaveLength(1);
    });
  });

});
