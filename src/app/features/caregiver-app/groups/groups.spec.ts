import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { activityName, activityScheduleLine } from '../../../core/rules/activity-labels';
import { ToastService } from '../../../shared/ui/overlay/toast.service';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import { ROUTES } from './groups.routes';

const URL = '/cuidador/cuidar-de-mim/grupos';
const detail = (id: string): string => `${URL}?atividade=${id}`;

const norm = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();
const mainText = (app: BootedCaregiverApp): string => norm(app.root.querySelector('main')?.textContent);

async function click(app: BootedCaregiverApp, element: Element | null | undefined): Promise<void> {
  if (!element) {
    throw new Error('Elemento não encontrado para clicar');
  }
  (element as HTMLElement).click();
  await settleCaregiver(app.fixture);
}

const byText = (app: BootedCaregiverApp, selector: string, label: string): HTMLElement | undefined =>
  Array.from(app.root.querySelectorAll<HTMLElement>(selector)).find((e) => norm(e.textContent) === label);

const openSheet = (app: BootedCaregiverApp): HTMLDialogElement | null => app.root.querySelector<HTMLDialogElement>('main dialog.cg-sheet[open]');
const sheetText = (app: BootedCaregiverApp): string => norm(openSheet(app)?.textContent);

const card = (app: BootedCaregiverApp, title: string): HTMLElement | undefined =>
  Array.from(app.root.querySelectorAll<HTMLElement>('[data-role="activity"]')).find((c) => norm(c.querySelector('.cg-card__title')?.textContent) === title);

/** Os títulos das seções por tipo, sem a contagem. */
const sections = (app: BootedCaregiverApp): string[] =>
  Array.from(app.root.querySelectorAll('main app-cg-section[data-kind] .cg-section__title')).map((h) => norm(h.textContent).replace(/ \(\d+\)$/, ''));

/** Os cartões de uma seção por tipo. */
const sectionCards = (app: BootedCaregiverApp, kind: string): string[] =>
  Array.from(app.root.querySelectorAll(`main app-cg-section[data-kind="${kind}"] [data-role="activity"] .cg-card__title`)).map((t) => norm(t.textContent));

/** Encontros (docs/20-regras-planos-v2.md; UX C10): AC-CG-99 a 108 na versão das regras v2. */
describe('Área groups (Encontros)', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('exporta as rotas da área', () => {
    expect(ROUTES.length).toBeGreaterThan(0);
  });

  [URL, detail('act_0001'), detail('nao-existe')].forEach((url) => {
    it(`abre ${url} com o título "Encontros" e um h1`, async () => {
      const app = await bootCaregiverApp('cg_0001', { url });
      expect(app.router.url).toBe(url);
      expect(document.title).toContain('Encontros');
      expect(app.root.querySelectorAll('main h1').length).toBe(1);
    });
  });

  describe('a programação por tipo (docs/20, regras 2 e 3)', () => {
    it('Cuida: Minhas inscrições, Capacitações e Terapia em grupo, nesta ordem, com contagem e selo (sem roda de conversa)', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      expect(app.root.querySelector('main h1')?.textContent?.trim()).toBe('Encontros');
      expect(norm(app.root.querySelector('[data-role="mine"] .cg-section__title')?.textContent)).toBe('Minhas inscrições (2)');
      expect(sections(app)).toEqual(['Capacitações', 'Terapia em grupo']);
      expect(app.root.querySelector('main app-cg-section[data-kind="open_circle"]')).toBeNull();
      expect(mainText(app)).not.toMatch(/roda de conversa/i);
      expect(sectionCards(app, 'training')).toEqual(['Primeiros socorros em casa', 'Higiene e banho no leito']);
      // A terapia em grupo não tem tema: cada turma aparece pelo nome de quem conduz (AC-R27-85). As 7 pessoas da equipe têm turma.
      expect(sectionCards(app, 'group_therapy')).toEqual([
        'Terapia em grupo com Luzia Luzdalma',
        'Terapia em grupo com Isabelle Ramos',
        'Terapia em grupo com Gustavo Medeiros',
        'Terapia em grupo com Marina Gomes',
        'Terapia em grupo com João Eduardo',
        'Terapia em grupo com Maria José',
      ]);
      // Cada seção leva o selo do tipo, com ícone e nome (nunca só a cor).
      expect(norm(app.root.querySelector('app-cg-section[data-kind="training"] app-cg-event-badge')?.textContent)).toBe('Capacitação');
      // Cada cartão: o tipo, a data e a hora e o local. A capacitação não tem vagas nem lista de espera (AC-R27-95).
      const higiene = norm(card(app, 'Higiene e banho no leito')?.textContent);
      expect(higiene).toContain('Capacitação');
      expect(higiene).toContain('Próximo encontro: seg, 16/11, às 09:00');
      expect(higiene).toContain('No espaço de coworking');
      expect(higiene).not.toMatch(/Lista de espera|vaga|Lotad/);
      expect(higiene).toContain('Incluída no seu plano');
      // A terapia em grupo continua com vagas.
      const gustavo = norm(card(app, 'Terapia em grupo com Gustavo Medeiros')?.textContent);
      expect(gustavo).toContain('On-line');
      expect(gustavo).toContain('12 vagas');
    });

    it('Livre e Essencial: a terapia em grupo não aparece em lugar nenhum, sem cadeado nem "Disponível no plano"', async () => {
      // Sem roda de conversa, Livre e Essencial só têm a seção de capacitações; com um tipo só, o filtro não aparece.
      for (const id of ['cg_0002', 'cg_0003']) {
        const app = await bootCaregiverApp(id, { url: URL });
        expect(sections(app), id).toEqual(['Capacitações']);
        expect(app.root.querySelector('[data-role="filter"]'), id).toBeNull();
        const text = mainText(app);
        ['Terapia em grupo', 'Sobrecarga e autocuidado', 'Organização da rotina', 'Lidar com as perdas'].forEach((t) => expect(text, id).not.toContain(t));
        expect(text).not.toMatch(/Disponível no plano|a partir do plano|Plano Cuida|Ver os planos/);
        expect(app.root.querySelector('main svg[data-icon="lock"], .cg-plan-lock, [data-role="plan-tag"]')).toBeNull();
        TestBed.resetTestingModule();
      }
    });

    it('a capacitação diz se é incluída ou o valor dela: Maria (2 de 2 usadas) paga a próxima; o Livre lê o valor de cada uma', async () => {
      const maria = await bootCaregiverApp('cg_0002', { url: URL });
      expect(norm(card(maria, 'Primeiros socorros em casa')?.querySelector('[data-role="card-offer"]')?.textContent)).toBe('Avulsa: R$ 45,00');
      TestBed.resetTestingModule();
      const joao = await bootCaregiverApp('cg_0003', { url: URL });
      expect(norm(card(joao, 'Prevenção de quedas')?.querySelector('[data-role="card-offer"]')?.textContent)).toBe('Avulsa: R$ 95,00');
      // João não está em nenhum encontro: sem "Minhas inscrições", todas as capacitações ficam na seção, cada uma com o valor.
      // O Livre não tem capacitação incluída: todas, mesmo a de 1 encontro, são avulsas.
      expect(joao.root.querySelector('[data-role="mine"]')).toBeNull();
      expect(sectionCards(joao, 'training')).toEqual(['Primeiros socorros em casa', 'Prevenção de quedas', 'Higiene e banho no leito']);
      const prices: Record<string, string> = {
        'Primeiros socorros em casa': 'Avulsa: R$ 45,00',
        'Prevenção de quedas': 'Avulsa: R$ 95,00',
        'Higiene e banho no leito': 'Avulsa: R$ 80,00',
      };
      sectionCards(joao, 'training').forEach((title) =>
        expect(norm(card(joao, title)?.querySelector('[data-role="card-offer"]')?.textContent), title).toBe(prices[title]),
      );
    });

    it('o filtro por tipo aparece com mais de um tipo e mostra só a seção escolhida', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      const chips = Array.from(app.root.querySelectorAll<HTMLButtonElement>('[data-role="filter"] button'));
      expect(chips.map((c) => norm(c.textContent))).toEqual(['Todos', 'Capacitação', 'Terapia em grupo']);
      await click(app, chips[2]);
      expect(sections(app)).toEqual(['Terapia em grupo']);
      expect(app.root.querySelector('[data-role="mine"]')).toBeNull();
      await click(app, chips[1]);
      expect(sections(app)).toEqual(['Capacitações']);
      await click(app, chips[0]);
      expect(sections(app)).toHaveLength(2);
    });

    it('"Minhas inscrições" mostra o próximo encontro e a posição na lista de espera', async () => {
      const ana = await bootCaregiverApp('cg_0001', { url: URL });
      const rows = Array.from(ana.root.querySelectorAll('[data-role="mine"] .cg-row')).map(
        (r) => `${norm(r.querySelector('.cg-row__title')?.textContent)} | ${norm(r.querySelector('.cg-row__desc')?.textContent)}`,
      );
      // Terapia em grupo: a linha de dia e hora vem primeiro (quem conduz já está no nome). Capacitação: quem conduz.
      expect(rows).toEqual([
        'Terapia em grupo com Jessica Rosa | Sábados às 14:00 · Próximo encontro: sáb, 07/11, às 14:00',
        'Prevenção de quedas | Próximo encontro: sáb, 14/11, às 14:00 · com Dra. Renata Sampaio',
      ]);
      TestBed.resetTestingModule();
      const lourdes = await bootCaregiverApp('cg_0024', { url: URL });
      const waiting = Array.from(lourdes.root.querySelectorAll('[data-role="mine"] .cg-row')).map(
        (r) => `${norm(r.querySelector('.cg-row__title')?.textContent)} | ${norm(r.querySelector('.cg-row__desc')?.textContent)}`,
      );
      expect(waiting).toContain('Terapia em grupo com Jessica Rosa | Sábados às 14:00 · Você está na lista de espera, na posição 1.');
    });

    it('rascunho, cancelado e encerrado não aparecem; sem encontros, o vazio acolhedor', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      ['Prevenção de conflitos familiares', 'Administração segura de medicamentos', 'Comunicação com pessoas com demência'].forEach((t) =>
        expect(mainText(app)).not.toContain(t),
      );
      app.db.activities.updateWhere(() => true, { status: 'draft' });
      await settleCaregiver(app.fixture);
      expect(mainText(app)).toContain('Ainda não há encontros neste mês');
    });

    it('tocar no cartão abre o detalhe com ?atividade= e o foco vai ao título; Voltar leva à lista', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      await click(app, card(app, 'Terapia em grupo com Gustavo Medeiros'));
      expect(app.router.url).toBe(detail('act_0008'));
      expect(app.root.querySelector('main h1')?.textContent?.trim()).toBe('Terapia em grupo com Gustavo Medeiros');
      expect(document.activeElement?.tagName).toBe('H1');
      await click(app, app.root.querySelector('main a.cg-page-header__back'));
      expect(app.router.url).toBe(URL);
      expect(app.root.querySelector('main h1')?.textContent?.trim()).toBe('Encontros');
    });

    it('encontro em rascunho, cancelado, inexistente ou de terapia em grupo para o Essencial: "Este encontro não foi encontrado."', async () => {
      for (const [who, id] of [['cg_0001', 'act_0007'], ['cg_0001', 'act_0006'], ['cg_0001', 'nao-existe'], ['cg_0002', 'act_0008']] as const) {
        const app = await bootCaregiverApp(who, { url: detail(id) });
        expect(mainText(app)).toContain('Este encontro não foi encontrado.');
        expect(app.root.querySelector('main h1')?.textContent?.trim()).toBe('Encontros');
        TestBed.resetTestingModule();
      }
    });
  });

  describe('o detalhe', () => {
    it('quem conduz mostra o CRP entre parênteses, sempre com a palavra "fictício"', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: detail('act_0001') });
      expect(norm(app.root.querySelector('[data-role="leader"]')?.textContent)).toBe(
        'Conduzido por Jessica Rosa, da equipe de psicologia (CRP-04/00102, fictício).',
      );
    });

    it('cada cartão mostra quem conduz: na terapia em grupo o nome completo está no título (sem "Dr." nem "Dra."); na capacitação, na linha "Com ..."', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      const psychologists = new Set(app.db.psychologists.list().map((p) => p.displayName));
      const therapy = Array.from(app.root.querySelectorAll<HTMLElement>('[data-role="activity"][data-kind="group_therapy"]'));
      expect(therapy.length).toBeGreaterThan(0);
      therapy.forEach((c) => {
        const title = norm(c.querySelector('.cg-card__title')?.textContent);
        expect(title).toMatch(/^Terapia em grupo com \S/);
        expect(psychologists.has(title.replace(/^Terapia em grupo com /, '')), title).toBe(true);
        expect(title).not.toMatch(/Dra?\./);
        // O nome não se repete em uma linha "Com ...".
        expect(c.querySelector('[data-role="card-leader"]')).toBeNull();
      });
      const training = Array.from(app.root.querySelectorAll<HTMLElement>('[data-role="activity"][data-kind="training"]'));
      expect(training.length).toBeGreaterThan(0);
      training.forEach((c) => expect(norm(c.querySelector('[data-role="card-leader"]')?.textContent)).toMatch(/^Com \S/));
      app.db.activities
        .list()
        .flatMap((a) => a.leaders)
        .filter((l) => l.type === 'psychologist')
        .forEach((l) => expect(psychologists.has(l.name), l.name).toBe(true));
    });

    it('mostra o tipo, o caráter explicado, todos os encontros, quem conduz e as vagas', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: detail('act_0001') });
      expect(norm(app.root.querySelector('[data-role="kind"]')?.textContent)).toBe('Terapia em grupo');
      expect(norm(app.root.querySelector('[data-role="character"]')?.textContent)).toBe('Psicoterapia em grupo');
      expect(Array.from(app.root.querySelectorAll('main dl li')).map((li) => norm(li.textContent))).toEqual([
        'sáb, 07/11, às 14:00',
        'sáb, 21/11, às 14:00',
        'sáb, 05/12, às 14:00',
      ]);
      // Quem conduz vem pelo nome, sem "Dr."/"Dra." e sem supor gênero, com o CRP marcado "fictício". A frase exata está no primeiro teste do detalhe.
      const leader = norm(app.root.querySelector('[data-role="leader"]')?.textContent);
      expect(leader.startsWith('Conduzido por Jessica Rosa, da equipe de psicologia')).toBe(true);
      expect(leader).not.toMatch(/Dra?\./);
      expect(leader).toContain('CRP-04/00102, fictício');
      expect(norm(app.root.querySelector('[data-role="seats"]')?.textContent)).toBe('Lista de espera');
      expect(app.root.querySelector('[data-role="room-access"]')?.textContent?.trim()).toBe(
        'Sala com acesso sem degraus, sanitário adaptado, boa iluminação e assentos com apoio de braços.',
      );
    });

    it('não fala de pontuação, faixa, alerta nem promete resultado (AC-CG-108)', async () => {
      for (const [id, url] of [['cg_0001', detail('act_0001')], ['cg_0002', URL], ['cg_0003', detail('act_0009')]] as const) {
        const app = await bootCaregiverApp(id, { url });
        expect(mainText(app).toLowerCase()).not.toMatch(/zarit|pontua|faixa|alerta|arbe|sobrecarga severa|vai melhorar|vai aliviar|cura\b/);
        TestBed.resetTestingModule();
      }
    });
  });

  describe('entrar: sigilo, cota e avulso (AC-CG-100 e 101)', () => {
    it('Participar abre a folha do sigilo (formulário); sem marcar a caixa, o botão continua habilitado, mostra o erro de campo junto dela e não inscreve', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0009') });
      expect(norm(app.root.querySelector('[data-role="join"]')?.textContent)).toBe('Participar');
      await click(app, app.root.querySelector('[data-role="join"]'));
      const sheet = openSheet(app)!;
      expect(sheet.querySelector('.cg-sheet__title')?.textContent?.trim()).toBe('Contrato de sigilo do grupo');
      expect(sheetText(app)).toContain('Incluída no seu plano.');
      // Anatomia do formulário (UX B.4, linha 6): um botão principal e "Cancelar"; a caixa é o último item do corpo.
      expect(Array.from(sheet.querySelectorAll('.cg-sheet__footer button')).map((b) => norm(b.textContent))).toEqual(['Entrar na capacitação', 'Cancelar']);
      expect(sheet.querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(1);
      expect(sheet.querySelector('.cg-sheet__body')?.lastElementChild?.getAttribute('data-role')).toBe('accept');
      const confirm = sheet.querySelector<HTMLButtonElement>('[data-role="confirm-join"]')!;
      expect(confirm.disabled).toBe(false);
      await click(app, confirm);
      const error = sheet.querySelector('[data-role="accept"] [data-role="accept-error"]');
      expect(norm(error?.textContent)).toBe('Erro: Marque a caixa para confirmar que você leu o contrato de sigilo.');
      expect(error?.querySelector('.field__error')).not.toBeNull();
      expect(sheet.querySelector('[data-role="join-error"]')).toBeNull();
      expect(document.activeElement).toBe(sheet.querySelector('[data-role="accept"] input'));
      expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0009' && e.caregiverId === 'cg_0001')).toBe(0);
      // Marcar a caixa tira o erro; "Cancelar" fecha sem inscrever.
      await click(app, sheet.querySelector('input[type="checkbox"]'));
      expect(sheet.querySelector('[data-role="accept-error"]')).toBeNull();
      await click(app, sheet.querySelector('[data-role="cancel-join"]'));
      expect(openSheet(app)).toBeNull();
      expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0009' && e.caregiverId === 'cg_0001')).toBe(0);
    });

    it('capacitação incluída: com o aceite grava data e hora e consome a cota; o encontro vai a "Minhas inscrições"', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0009') });
      await click(app, app.root.querySelector('[data-role="join"]'));
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      expect(app.root.querySelector('[data-role="stamp"]')?.textContent?.trim()).toBe('Aceito em 04/11/2026, às 12:00');
      expect(openSheet(app)?.querySelector('[data-role="confirm-join"]')?.textContent?.trim()).toBe('Entrar na capacitação');
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0009' && e.caregiverId === 'cg_0001')).toMatchObject({
        status: 'enrolled',
        confidentialityAcceptedAt: '2026-11-04T12:00:00-03:00',
        includedInPlan: true,
        paid: false,
      });
      const result = norm(app.root.querySelector('[data-role="result"]')?.textContent);
      expect(result).toBe('Você está na capacitação Primeiros socorros em casa. Primeiro encontro: qui, 12/11, às 19:00.');
      expect(TestBed.inject(ToastService).toasts().find((t) => t.message === result)).toBeUndefined();
      await click(app, app.root.querySelector('main a.cg-page-header__back'));
      expect(norm(app.root.querySelector('[data-role="mine"]')?.textContent)).toContain('Primeiros socorros em casa');
    });

    it('no Livre toda capacitação é avulsa: a de 1 encontro também sai paga, pelo valor dela, R$ 45,00 (simulado)', async () => {
      const app = await bootCaregiverApp('cg_0003', { url: detail('act_0009') });
      expect(norm(app.root.querySelector('[data-role="offer"]')?.textContent)).toBe('Avulsa: R$ 45,00');
      await click(app, app.root.querySelector('[data-role="join"]'));
      expect(norm(openSheet(app)?.querySelector('[data-role="paid"]')?.textContent)).toBe(
        'Valor desta capacitação: R$ 45,00, com todos os encontros. O pagamento é combinado depois. No protótipo não há cobrança.',
      );
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0009' && e.caregiverId === 'cg_0003')).toMatchObject({
        paid: true,
        priceCents: 4500,
        includedInPlan: false,
      });
    });

    it('capacitação avulsa no Livre: a folha diz o valor da capacitação inteira (não encontros x valor fixo), sem campo de cartão, e grava paga (simulado)', async () => {
      const app = await bootCaregiverApp('cg_0003', { url: detail('act_0002') });
      expect(norm(app.root.querySelector('[data-role="offer"]')?.textContent)).toBe('Avulsa: R$ 95,00');
      await click(app, app.root.querySelector('[data-role="join"]'));
      expect(norm(openSheet(app)?.querySelector('[data-role="paid"]')?.textContent)).toBe(
        'Valor desta capacitação: R$ 95,00, com todos os encontros. O pagamento é combinado depois. No protótipo não há cobrança.',
      );
      expect(Array.from(openSheet(app)?.querySelectorAll('input') ?? []).every((i) => i.type === 'checkbox')).toBe(true);
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0002' && e.caregiverId === 'cg_0003')).toMatchObject({
        paid: true,
        priceCents: 9500,
        includedInPlan: false,
      });
    });

    it('nenhum texto do cuidador mostra "R$ 40,00 por encontro": lista, detalhe, folha de inscrição e Meu plano, em todos os planos', async () => {
      const seen: string[] = [];
      for (const id of ['cg_0003', 'cg_0002', 'cg_0001', 'cg_0027']) {
        const list = await bootCaregiverApp(id, { url: URL });
        seen.push(`${id} lista: ${norm(list.root.textContent)}`);
        TestBed.resetTestingModule();
        for (const activityId of ['act_0002', 'act_0009', 'act_0010']) {
          const app = await bootCaregiverApp(id, { url: detail(activityId) });
          const join = app.root.querySelector('[data-role="join"]');
          if (join) {
            await click(app, join);
          }
          seen.push(`${id} ${activityId}: ${norm(app.root.textContent)}`);
          TestBed.resetTestingModule();
        }
        for (const url of ['/cuidador/mais/plano', '/cuidador/mais/plano?ver=planos']) {
          const plan = await bootCaregiverApp(id, { url });
          const all = plan.root.querySelector('[data-role="see-all"]');
          if (all) {
            await click(plan, all);
          }
          seen.push(`${id} ${url}: ${norm(plan.root.textContent)}`);
          TestBed.resetTestingModule();
        }
      }
      seen.forEach((t) => {
        expect(t).not.toContain('R$ 40,00 por encontro');
        expect(t).not.toContain('Você pode participar pagando por encontro');
      });
      // O valor de cada capacitação aparece para quem paga avulsa (João, Livre).
      expect(seen.some((t) => t.startsWith('cg_0003 act_0002') && t.includes('R$ 95,00'))).toBe(true);
    });

    it('terapia em grupo: "Incluída no seu plano", sem contador de cota e sem valor; entra no grupo e grava incluída, sem custo', async () => {
      const app = await bootCaregiverApp('cg_0027', { url: URL });
      // Elza sai da G3: fica sem nenhuma turma de terapia em grupo e entra na G8.
      app.db.activityEnrollments.removeWhere((e) => e.caregiverId === 'cg_0027' && e.activityId === 'act_0003');
      await app.router.navigateByUrl(detail('act_0008'));
      await settleCaregiver(app.fixture);
      // Terapia em grupo nunca é paga (decisão do dono em 29/11/2026): a linha não traz "(2 de 2 neste mês)" nem valor.
      expect(norm(app.root.querySelector('[data-role="offer"]')?.textContent)).toBe('Incluída no seu plano');
      await click(app, app.root.querySelector('[data-role="join"]'));
      expect(openSheet(app)?.querySelector('[data-role="paid"]')).toBeNull();
      expect(norm(openSheet(app)?.querySelector('[data-role="sheet-offer"]')?.textContent)).toBe('Incluída no seu plano.');
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      expect(openSheet(app)?.querySelector('[data-role="confirm-join"]')?.textContent?.trim()).toBe('Entrar no grupo');
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0008' && e.caregiverId === 'cg_0027')).toMatchObject({
        status: 'enrolled',
        includedInPlan: true,
        paid: false,
        priceCents: 0,
      });
    });

    it('terapia em grupo sem custo mesmo já estando em outra turma: Ana (na G1, 2 encontros no mês) entra na G8 sem valor nem bloco de pagamento', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0008') });
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0001')?.status).toBe('enrolled');
      expect(norm(app.root.querySelector('[data-role="offer"]')?.textContent)).toBe('Incluída no seu plano');
      expect(mainText(app)).not.toMatch(/R\$|por encontro|[Aa]vuls/);
      await click(app, app.root.querySelector('[data-role="join"]'));
      // A folha de inscrição não tem bloco de pagamento nem valor: só o sigilo e "Incluída no seu plano."
      expect(openSheet(app)?.querySelector('[data-role="paid"]')).toBeNull();
      expect(norm(openSheet(app)?.querySelector('[data-role="sheet-offer"]')?.textContent)).toBe('Incluída no seu plano.');
      expect(sheetText(app)).not.toMatch(/R\$|por encontro|[Aa]vuls|pagamento|cobrança/);
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      expect(openSheet(app)?.querySelector('[data-role="confirm-join"]')?.textContent?.trim()).toBe('Entrar no grupo');
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0008' && e.caregiverId === 'cg_0001')).toMatchObject({
        status: 'enrolled',
        includedInPlan: true,
        paid: false,
        priceCents: 0,
      });
      // A inscrição na G1 continua como estava.
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0001')?.status).toBe('enrolled');
    });
  });

  describe('lista de espera (AC-CG-102)', () => {
    it('lotado, o botão é "Entrar na lista de espera" e a folha diz a posição; depois mostra a posição', async () => {
      const app = await bootCaregiverApp('cg_0017', { url: detail('act_0001') });
      const join = app.root.querySelector<HTMLElement>('[data-role="join"]');
      expect(join?.textContent?.trim()).toBe('Entrar na lista de espera');
      await click(app, join);
      expect(sheetText(app)).toContain(
        'Você entra na posição 3 da lista de espera. Se uma vaga for aberta, a sua inscrição é feita automaticamente e a nossa equipe avisa você.',
      );
      expect(Array.from(openSheet(app)?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual([
        'Entrar na lista de espera',
        'Cancelar',
      ]);
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.root.querySelector('[data-role="result"]')?.textContent?.trim()).toBe('Você entrou na lista de espera, na posição 3.');
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0017')).toMatchObject({ status: 'waitlist', waitlistPosition: 3 });
    });

    it('Lourdes e Elza já estão na fila: veem a posição e "Sair da lista de espera", com a folha de confirmação própria', async () => {
      const lourdes = await bootCaregiverApp('cg_0024', { url: detail('act_0001') });
      expect(norm(lourdes.root.querySelector('[data-role="standing"]')?.textContent)).toContain(
        'Você está na lista de espera, na posição 1. A Nexus avisa você quando uma vaga for aberta.',
      );
      await click(lourdes, byText(lourdes, 'main button', 'Sair da lista de espera'));
      const sheet = openSheet(lourdes)!;
      expect(norm(sheet.querySelector('.cg-sheet__title')?.textContent)).toBe('Sair da lista de espera?');
      expect(sheet.classList.contains('cg-sheet--sm')).toBe(true);
      expect(norm(sheet.querySelector('[data-role="leave-effect"]')?.textContent)).toBe('Você sai da lista de espera. Você pode entrar novamente quando quiser.');
      const actions = Array.from(sheet.querySelectorAll('.cg-sheet__footer button'));
      expect(actions.map((b) => norm(b.textContent))).toEqual(['Sair da lista de espera', 'Permanecer na lista']);
      expect(actions[0]?.classList.contains('btn--danger-quiet')).toBe(true);
      expect(norm(document.activeElement?.textContent)).toBe('Permanecer na lista');
      await click(lourdes, actions[1]);
      expect(openSheet(lourdes)).toBeNull();
      expect(lourdes.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0024')?.status).toBe('waitlist');
      await click(lourdes, byText(lourdes, 'main button', 'Sair da lista de espera'));
      await click(lourdes, openSheet(lourdes)?.querySelector('[data-role="confirm-leave"]'));
      expect(norm(lourdes.root.querySelector('[data-role="result"]')?.textContent)).toBe('Você saiu da lista de espera.');
      TestBed.resetTestingModule();
      const elza = await bootCaregiverApp('cg_0027', { url: detail('act_0001') });
      expect(elza.root.querySelector('[data-role="standing"]')?.textContent).toContain('posição 2');
    });
  });

  describe('sair (AC-CG-106)', () => {
    it('terapia em grupo: a folha (confirmação) diz que a vaga fica disponível para outra pessoa, com "Sair do grupo" e "Permanecer no grupo"; ao confirmar, cancela e promove o primeiro da fila', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0001') });
      await click(app, byText(app, 'main button', 'Sair do grupo'));
      const sheet = openSheet(app)!;
      expect(norm(sheet.querySelector('.cg-sheet__title')?.textContent)).toBe('Sair do grupo?');
      expect(sheet.classList.contains('cg-sheet--sm')).toBe(true);
      expect(sheetText(app)).toContain('Você deixa de participar e a sua vaga fica disponível para outra pessoa.');
      const actions = Array.from(sheet.querySelectorAll('.cg-sheet__footer button'));
      expect(actions.map((b) => norm(b.textContent))).toEqual(['Sair do grupo', 'Permanecer no grupo']);
      expect(actions[0]?.classList.contains('btn--danger-quiet')).toBe(true);
      expect(sheet.querySelectorAll('.cg-sheet__footer .btn--primary')).toHaveLength(0);
      // O foco inicial fica na ação segura.
      expect(norm(document.activeElement?.textContent)).toBe('Permanecer no grupo');
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-leave"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0001')?.status).toBe('cancelled');
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0001' && e.caregiverId === 'cg_0024')?.status).toBe('enrolled');
      expect(app.root.querySelector('[data-role="result"]')?.textContent).toContain('Você saiu do grupo. A sua vaga ficou disponível para outra pessoa.');
    });

    it('em andamento, as inscrições estão encerradas', async () => {
      const app = await bootCaregiverApp('cg_0009', { url: detail('act_0003') });
      expect(app.root.querySelector('[data-role="standing"]')?.textContent?.trim()).toBe('Em andamento. As inscrições estão encerradas.');
      expect(app.root.querySelector('[data-role="join"]')).toBeNull();
    });
  });

  describe('rodada de 27/11/2026: terapia em grupo sem tema (ponto 8), capacitação sem vagas (ponto 9) e os 7 psicólogos (ponto 1)', () => {
    const THEMES = /Sobrecarga e autocuidado|Lidar com as perdas|Prevenção de conflitos familiares|Organização da rotina/;

    it('AC-R27-84, 85 e 89: nenhuma turma de terapia mostra tema, rótulo "Tema" nem título temático; o nome é "Terapia em grupo com {nome completo}"', async () => {
      for (const id of ['cg_0001', 'cg_0027']) {
        const app = await bootCaregiverApp(id, { url: URL });
        expect(norm(app.root.textContent), id).not.toMatch(THEMES);
        expect(norm(app.root.textContent), id).not.toMatch(/\bTema\b|\btema\b/);
        const titles = sectionCards(app, 'group_therapy');
        expect(titles.length, id).toBeGreaterThan(0);
        titles.forEach((t) => expect(t, id).toMatch(/^Terapia em grupo com [^ ]+ [^ ]+$/));
        TestBed.resetTestingModule();
      }
      // O detalhe também: o herói traz o nome composto e a linha de dia e hora, sem tema.
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0003') });
      expect(norm(app.root.querySelector('main h1')?.textContent)).toBe('Terapia em grupo com Marina Gomes');
      expect(norm(app.root.querySelector('main')?.textContent)).not.toMatch(THEMES);
      expect(norm(app.root.querySelector('main')?.textContent)).not.toMatch(/\bTema\b|\btema\b/);
    });

    it('AC-R27-86: cada cartão de terapia leva a linha de dia e hora do núcleo, e ela, com o nome, distingue todas as turmas; a capacitação não leva a linha', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      const cards = Array.from(app.root.querySelectorAll<HTMLElement>('[data-role="activity"][data-kind="group_therapy"]'));
      const lines = cards.map(
        (c) => `${norm(c.querySelector('.cg-card__title')?.textContent)} | ${norm(c.querySelector('[data-role="card-schedule"]')?.textContent)}`,
      );
      expect(lines).toHaveLength(6);
      lines.forEach((l) => expect(l).toMatch(/ \| (Domingos|Segundas|Terças|Quartas|Quintas|Sextas|Sábados) às \d{2}:\d{2}$|\| \d{2}\/\d{2} às \d{2}:\d{2}$/));
      expect(new Set(lines).size).toBe(lines.length);
      // As 4 turmas novas da semente, pela linha (lote A): Isabelle às segundas 19:00, João Eduardo às quartas 18:00...
      expect(lines).toContain('Terapia em grupo com Isabelle Ramos | Segundas às 19:00');
      expect(lines).toContain('Terapia em grupo com João Eduardo | Quartas às 18:00');
      expect(lines).toContain('Terapia em grupo com Maria José | Sextas às 19:00');
      expect(lines).toContain('Terapia em grupo com Luzia Luzdalma | Domingos às 20:00');
      // A linha tem ícone e texto (não depende de cor) e o texto vem da função única do núcleo.
      cards.forEach((c) => expect(c.querySelector('[data-role="card-schedule"] svg')).not.toBeNull());
      const now = app.clock.now();
      app.db.activities
        .query((a) => a.kind === 'group_therapy' && a.status === 'open')
        .forEach((a) => {
          const line = activityScheduleLine(a, now) ?? '';
          expect(lines, a.id).toContain(`${activityName(a)} | ${line.charAt(0).toUpperCase()}${line.slice(1)}`);
        });
      expect(app.root.querySelectorAll('[data-role="activity"][data-kind="training"] [data-role="card-schedule"]')).toHaveLength(0);
      // Duas turmas da MESMA pessoa ficam distinguíveis pela linha.
      const twin = app.db.activities.require('act_0008');
      app.db.activities.update('act_0013', { leaders: twin.leaders });
      await settleCaregiver(app.fixture);
      const same = Array.from(app.root.querySelectorAll<HTMLElement>('[data-role="activity"][data-kind="group_therapy"]'))
        .filter((c) => norm(c.querySelector('.cg-card__title')?.textContent) === 'Terapia em grupo com Gustavo Medeiros')
        .map((c) => norm(c.querySelector('[data-role="card-schedule"]')?.textContent));
      expect(same).toHaveLength(2);
      expect(new Set(same).size).toBe(2);
    });

    it('AC-R27-86: o detalhe da turma mostra a linha de dia e hora sob o nome; a capacitação não', async () => {
      const therapy = await bootCaregiverApp('cg_0001', { url: detail('act_0012') });
      expect(norm(therapy.root.querySelector('main h1')?.textContent)).toBe('Terapia em grupo com Isabelle Ramos');
      expect(norm(therapy.root.querySelector('.cg-hero__desc, .cg-page-header__desc')?.textContent)).toBe('Segundas às 19:00');
      TestBed.resetTestingModule();
      const training = await bootCaregiverApp('cg_0001', { url: detail('act_0009') });
      expect(training.root.querySelector('.cg-hero__desc, .cg-page-header__desc')).toBeNull();
    });

    it('ponto 1 e AC-R27-04: os 7 psicólogos conduzem terapia em grupo visível na tela (Cuida), e só eles', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      const mine = Array.from(app.root.querySelectorAll('[data-role="mine"] .cg-row__title')).map((t) => norm(t.textContent));
      const names = [...sectionCards(app, 'group_therapy'), ...mine]
        .filter((t) => t.startsWith('Terapia em grupo com '))
        .map((t) => t.replace('Terapia em grupo com ', ''));
      expect([...new Set(names)].sort((a, b) => a.localeCompare(b, 'pt-BR'))).toEqual([
        'Gustavo Medeiros',
        'Isabelle Ramos',
        'Jessica Rosa',
        'João Eduardo',
        'Luzia Luzdalma',
        'Maria José',
        'Marina Gomes',
      ]);
      expect([...new Set(names)].sort()).toEqual(app.db.psychologists.list().map((p) => p.displayName).sort());
    });

    it('AC-R27-95 e 106: a capacitação não mostra vagas, lotação nem lista de espera, na lista, no detalhe e na folha (Livre, Essencial, Cuida e Sustenta)', async () => {
      const SEATS = /\bvagas?\b|Lista de espera|lista de espera|Lotad|lotad|\bfila\b/;
      for (const id of ['cg_0003', 'cg_0002', 'cg_0001', 'cg_0027']) {
        const list = await bootCaregiverApp(id, { url: URL });
        const cards = Array.from(list.root.querySelectorAll<HTMLElement>('[data-role="activity"][data-kind="training"]'));
        expect(cards.length, id).toBeGreaterThan(0);
        cards.forEach((c) => expect(norm(c.textContent), id).not.toMatch(SEATS));
        TestBed.resetTestingModule();
        // A G10 tinha 10 vagas e estava lotada: agora é aberta, sem linha de vagas, e o botão é o de participar.
        for (const activityId of ['act_0010', 'act_0009', 'act_0002']) {
          const app = await bootCaregiverApp(id, { url: detail(activityId) });
          expect(app.root.querySelector('[data-role="seats"]'), `${id} ${activityId}`).toBeNull();
          expect(Array.from(app.root.querySelectorAll('main dt')).map((dt) => norm(dt.textContent)), `${id} ${activityId}`).not.toContain('Vagas');
          const join = app.root.querySelector('[data-role="join"]');
          if (join) {
            expect(norm(join.textContent), `${id} ${activityId}`).toBe('Participar');
            await click(app, join);
            expect(openSheet(app)?.querySelector('[data-role="queue"]'), `${id} ${activityId}`).toBeNull();
            expect(norm(openSheet(app)?.querySelector('[data-role="confirm-join"]')?.textContent), `${id} ${activityId}`).toBe('Entrar na capacitação');
          }
          expect(norm(app.root.querySelector('app-cg-groups-page')?.textContent), `${id} ${activityId}`).not.toMatch(SEATS);
          TestBed.resetTestingModule();
        }
      }
      // Livre e Essencial (só veem capacitações): a tela inteira de Encontros não fala de vaga nem de fila.
      for (const id of ['cg_0003', 'cg_0002']) {
        const app = await bootCaregiverApp(id, { url: URL });
        expect(mainText(app), id).not.toMatch(SEATS);
        TestBed.resetTestingModule();
      }
    });

    it('AC-R27-96 e 97: inscrita na G10 (que já passou das 10 vagas antigas), a pessoa entra como inscrita; ao sair, a folha e o resultado não falam de vaga e ninguém é promovido', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: detail('act_0010') });
      const before = app.db.activityEnrollments.count((e) => e.activityId === 'act_0010' && e.status === 'enrolled');
      expect(before).toBeGreaterThanOrEqual(12);
      await click(app, app.root.querySelector('[data-role="join"]'));
      await click(app, openSheet(app)?.querySelector('input[type="checkbox"]'));
      await click(app, openSheet(app)?.querySelector('[data-role="confirm-join"]'));
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0010' && e.caregiverId === 'cg_0001')).toMatchObject({ status: 'enrolled' });
      expect(norm(app.root.querySelector('[data-role="result"]')?.textContent)).toMatch(/^Você está na capacitação Higiene e banho no leito\./);
      expect(norm(app.root.querySelector('[data-role="standing"]')?.textContent)).toContain('Você está na capacitação.');
      // Sair: confirmação com o nome da ação e a ação segura "Permanecer na capacitação".
      await click(app, byText(app, 'main button', 'Sair da capacitação'));
      const sheet = openSheet(app)!;
      expect(norm(sheet.querySelector('.cg-sheet__title')?.textContent)).toBe('Sair da capacitação?');
      expect(norm(sheet.querySelector('[data-role="leave-effect"]')?.textContent)).toBe(
        'Você deixa de participar desta capacitação. Enquanto as inscrições estiverem abertas, você pode se inscrever novamente.',
      );
      expect(Array.from(sheet.querySelectorAll('.cg-sheet__footer button')).map((b) => norm(b.textContent))).toEqual(['Sair da capacitação', 'Permanecer na capacitação']);
      expect(sheetText(app)).not.toMatch(/vaga|fila|lista de espera/i);
      await click(app, sheet.querySelector('[data-role="confirm-leave"]'));
      expect(norm(app.root.querySelector('[data-role="result"]')?.textContent)).toBe('Você saiu da capacitação.');
      expect(app.db.activityEnrollments.find((e) => e.activityId === 'act_0010' && e.caregiverId === 'cg_0001')?.status).toBe('cancelled');
      expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0010' && e.status === 'enrolled')).toBe(before);
      expect(app.db.activityEnrollments.count((e) => e.activityId === 'act_0010' && e.status === 'waitlist')).toBe(0);
    });

    it('AC-R27-100: a terapia em grupo continua com vagas e fila (a G1 lotada mostra "Lista de espera"; a G8 mostra as vagas)', async () => {
      const app = await bootCaregiverApp('cg_0017', { url: detail('act_0001') });
      expect(norm(app.root.querySelector('[data-role="seats"]')?.textContent)).toBe('Lista de espera');
      expect(norm(app.root.querySelector('[data-role="join"]')?.textContent)).toBe('Entrar na lista de espera');
      TestBed.resetTestingModule();
      const open = await bootCaregiverApp('cg_0017', { url: detail('act_0008') });
      expect(norm(open.root.querySelector('[data-role="seats"]')?.textContent)).toBe('12 vagas');
      expect(norm(open.root.querySelector('[data-role="join"]')?.textContent)).toBe('Participar');
    });

    it('AC-R27-23, 25, 28 e 32: as duas folhas de Encontros seguem a anatomia única (cabeçalho com "Fechar", um botão principal no máximo, nenhuma ação "Voltar", "Sim" ou "OK")', async () => {
      for (const [id, activityId] of [['cg_0001', 'act_0001'], ['cg_0001', 'act_0009'], ['cg_0024', 'act_0001']] as const) {
        const app = await bootCaregiverApp(id, { url: detail(activityId) });
        const dialogs = Array.from(app.root.querySelectorAll('app-cg-groups-page dialog.cg-sheet'));
        expect(dialogs).toHaveLength(2);
        dialogs.forEach((dialog) => {
          const title = dialog.querySelector('header.cg-sheet__header > h2.cg-sheet__title');
          expect(dialog.getAttribute('aria-labelledby')).toBe(title?.id);
          expect(dialog.querySelector('header.cg-sheet__header > button.cg-sheet__close')?.getAttribute('aria-label')).toBe('Fechar');
          expect(dialog.querySelectorAll('.cg-sheet__footer .btn--primary').length).toBeLessThanOrEqual(1);
          expect(dialog.querySelector('.cg-sheet__footer .btn--danger')).toBeNull();
          Array.from(dialog.querySelectorAll('.cg-sheet__footer button, .cg-sheet__footer a')).forEach((action) =>
            expect(norm(action.textContent)).not.toMatch(/^(Voltar|Sim|OK|Não)$/),
          );
        });
        TestBed.resetTestingModule();
      }
    });
  });
});
