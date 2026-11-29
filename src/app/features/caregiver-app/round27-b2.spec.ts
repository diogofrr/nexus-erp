import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { activityName, activityScheduleLine } from '../../core/rules/activity-labels';
import { enrolledMeetingsOf, scheduleLineOf } from './state/event-type';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from './testing';

/**
 * Rodada de 27/11/2026, lote B2 (docs/22-rodada-dev-b2.md): os critérios AC-R27 que atravessam várias telas. Os de cada
 * tela ficam no teste da própria área: `care/care.spec.ts` (ponto 4), `groups/groups.spec.ts` (pontos 8 e 9) e
 * `help/assistant.spec.ts` (ponto 10).
 */
const norm = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();
const mainText = (app: BootedCaregiverApp): string => norm(app.root.querySelector('main')?.textContent);

const LIVRE = 'cg_0003';
const ESSENCIAL = 'cg_0002';
const CUIDA = 'cg_0001';
const SUSTENTA = 'cg_0027';

const SEVEN = ['Gustavo Medeiros', 'Isabelle Ramos', 'Jessica Rosa', 'João Eduardo', 'Luzia Luzdalma', 'Maria José', 'Marina Gomes'];
/** Os títulos temáticos que a terapia em grupo tinha antes desta rodada (AC-R27-89). */
const THEMES = /Sobrecarga e autocuidado|Lidar com as perdas|Prevenção de conflitos familiares|Organização da rotina/;
/** Nomes de psicólogo de versões antigas da semente (AC-R27-08). */
const OLD_NAMES = /Rafael Moreira|Beatriz Nogueira|Letícia Amaral|Tiago Brandão/;

describe('Rodada de 27/11/2026, lote B2', () => {
  afterEach(() => TestBed.resetTestingModule());

  describe('pontos 8 e 9 fora de Encontros: Hoje, Agenda e Cuidar de mim', () => {
    it('scheduleLineOf: a linha de dia e hora do núcleo, com a maiúscula do começo da linha; só a terapia em grupo tem', async () => {
      const app = await bootCaregiverApp(CUIDA, { url: '/cuidador/hoje' });
      const now = app.clock.now();
      const therapy = app.db.activities.require('act_0001');
      const training = app.db.activities.require('act_0002');
      expect(activityScheduleLine(therapy, now)).toBe('sábados às 14:00');
      expect(scheduleLineOf(therapy, now)).toBe('Sábados às 14:00');
      expect(scheduleLineOf(training, now)).toBeNull();
      expect(scheduleLineOf({ kind: 'group_therapy', meetings: [] }, now)).toBeNull();
      // Os encontros em que a pessoa está inscrita levam o nome composto e, na terapia, a linha.
      const mine = enrolledMeetingsOf(app.db.activities.list(), app.db.activityEnrollments.list(), CUIDA, now);
      const first = mine.find((m) => m.type === 'group_therapy');
      expect(first).toMatchObject({ title: 'Terapia em grupo com Jessica Rosa', scheduleLine: 'Sábados às 14:00' });
      expect(first?.title).toBe(activityName(therapy));
      mine.filter((m) => m.type === 'training').forEach((m) => expect(m.scheduleLine).toBeNull());
    });

    it('AC-R27-84, 86 e 87: em Hoje, o próximo compromisso de terapia em grupo mostra o nome composto e a linha de dia e hora, sem tema', async () => {
      const app = await bootCaregiverApp(CUIDA, { url: '/cuidador/hoje', layout: 'full' });
      // Sem consulta nem conversa na frente, o próximo compromisso é o encontro da G1 (sáb, 07/11).
      app.db.careAppointments.removeWhere((a) => a.elderId === app.context.elderId());
      app.db.careSessions.removeWhere((s) => s.caregiverId === CUIDA);
      await settleCaregiver(app.fixture);
      const next = app.root.querySelector('[data-role="next"]');
      expect(norm(next?.textContent)).toContain('Terapia em grupo com Jessica Rosa');
      expect(norm(next?.querySelector('.today-support')?.textContent)).toBe('Sábados às 14:00');
      expect(next?.querySelector('app-cg-event-badge')?.getAttribute('data-type')).toBe('group_therapy');
      expect(next?.querySelector('a.cg-card--link')?.getAttribute('href')).toBe('/cuidador/cuidar-de-mim/grupos?atividade=act_0001');
      expect(mainText(app)).not.toMatch(THEMES);
      expect(mainText(app)).not.toMatch(/\bTema\b|\btema\b/);
    });

    it('AC-R27-84, 86 e 87: na Agenda, o encontro de terapia em grupo aparece pelo nome composto com a linha de dia e hora; a capacitação, pelo título, sem vagas', async () => {
      const app = await bootCaregiverApp(CUIDA, { url: '/cuidador/rotina/agenda', layout: 'full' });
      const list = Array.from(app.root.querySelectorAll<HTMLButtonElement>('main button')).find((b) => norm(b.textContent) === 'Lista');
      list?.click();
      await settleCaregiver(app.fixture);
      const page = mainText(app);
      expect(page).toContain('Terapia em grupo com Jessica Rosa');
      expect(page).toContain('Sábados às 14:00');
      expect(page).toContain('Prevenção de quedas');
      const rows = Array.from(app.root.querySelectorAll<HTMLElement>('main a[href*="grupos?atividade=act_0001"]'));
      expect(rows.length).toBeGreaterThan(0);
      rows.forEach((row) => {
        expect(norm(row.textContent)).toContain('Terapia em grupo com Jessica Rosa');
        expect(norm(row.textContent)).toContain('Sábados às 14:00');
      });
      expect(page).not.toMatch(THEMES);
      expect(page).not.toMatch(/\bvagas?\b|Lista de espera|Lotad/);
    });

    it('AC-R27-106: a porta de Cuidar de mim nunca fala de vaga nem de fila para quem só vê capacitações (Livre e Essencial), nem com uma inscrição antiga "em espera"', async () => {
      for (const id of [LIVRE, ESSENCIAL]) {
        const app = await bootCaregiverApp(id, { url: '/cuidador/cuidar-de-mim' });
        expect(mainText(app), id).not.toMatch(/\bvagas?\b|lista de espera|\bfila\b|Lotad/i);
        // Dado de antes da migração v5: inscrição em capacitação gravada como "em espera". Vale como inscrita.
        app.db.activityEnrollments.removeWhere((e) => e.caregiverId === id);
        app.db.activityEnrollments.create({ activityId: 'act_0009', caregiverId: id, status: 'waitlist', waitlistPosition: 1, attendance: [] });
        await settleCaregiver(app.fixture);
        expect(norm(app.root.querySelector('[data-role="care-groups"]')?.textContent), id).toBe('Você está em 1 encontro.');
        expect(mainText(app), id).not.toMatch(/lista de espera|\bfila\b/i);
        TestBed.resetTestingModule();
      }
      // A terapia em grupo continua com fila: Lourdes (Sustenta) está na lista de espera da G1.
      const lourdes = await bootCaregiverApp('cg_0024', { url: '/cuidador/cuidar-de-mim' });
      expect(norm(lourdes.root.querySelector('[data-role="care-groups"]')?.textContent)).toMatch(/na lista de espera de 1 encontro\.$/);
    });
  });

  describe('ponto 1: os 7 psicólogos e só eles', () => {
    it('AC-R27-01 e 03: Conversar com um psicólogo, Hoje e a Agenda mostram quem atende pelo nome completo, nunca só o primeiro nome', async () => {
      for (const id of [CUIDA, 'cg_0024']) {
        const app = await bootCaregiverApp(id, { url: '/cuidador/cuidar-de-mim/atendimento' });
        const names = app.db.psychologists.list().map((p) => p.displayName).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        expect(names).toEqual(SEVEN);
        const session = app.db.careSessions.find((s) => s.caregiverId === id && (s.status === 'scheduled' || s.status === 'confirmed'))!;
        const full = app.db.psychologists.require(session.psychologistId).displayName;
        expect(norm(app.root.querySelector('[data-role="next-conversation"]')?.textContent), id).toContain(`Com ${full}`);
        for (const url of ['/cuidador/hoje', '/cuidador/rotina/agenda']) {
          await app.router.navigateByUrl(url);
          await settleCaregiver(app.fixture);
          const text = norm(app.root.textContent);
          // Onde a conversa aparece, o nome vem inteiro: "Sua conversa com Marina Gomes".
          (text.match(/Sua conversa com [A-ZÀ-Ý][^\s,.]*( [A-ZÀ-Ý][^\s,.]*)?/g) ?? []).forEach((hit) =>
            expect(SEVEN.map((n) => `Sua conversa com ${n}`), `${id} ${url}`).toContain(hit),
          );
        }
        TestBed.resetTestingModule();
      }
    });

    it('AC-R27-08: nenhum nome antigo de psicólogo nem título temático aparece nas telas de Cuidar de mim, de Hoje e da Agenda (Cuida e Sustenta)', async () => {
      const urls = [
        '/cuidador/hoje',
        '/cuidador/rotina/agenda',
        '/cuidador/cuidar-de-mim',
        '/cuidador/cuidar-de-mim/atendimento',
        '/cuidador/cuidar-de-mim/como-estou',
        '/cuidador/cuidar-de-mim/grupos',
        '/cuidador/cuidar-de-mim/grupos?atividade=act_0001',
        '/cuidador/cuidar-de-mim/grupos?atividade=act_0003',
        '/cuidador/cuidar-de-mim/grupos?atividade=act_0008',
        '/cuidador/mais/guia/perguntas',
        '/cuidador/ajuda-agora/assistente',
      ];
      for (const id of [CUIDA, SUSTENTA]) {
        const app = await bootCaregiverApp(id, { url: '/cuidador/hoje' });
        for (const url of urls) {
          await app.router.navigateByUrl(url);
          await settleCaregiver(app.fixture);
          const text = norm(app.root.textContent);
          expect(text, `${id} ${url}`).not.toMatch(OLD_NAMES);
          expect(text, `${id} ${url}`).not.toMatch(THEMES);
          // A equipe de psicologia aparece sem "Dr." nem "Dra.".
          SEVEN.forEach((name) => expect(text, `${id} ${url}`).not.toMatch(new RegExp(`Dra?\\. ${name}`)));
        }
        TestBed.resetTestingModule();
      }
    });
  });

  describe('ponto 3: a anatomia única nas telas do lote B2', () => {
    it('AC-R27-23, 25, 28 e 32: toda folha de Conversar com um psicólogo, de Encontros e do Assistente de ajuda tem cabeçalho com h2 e "Fechar", no máximo um botão principal e nenhuma ação "Voltar", "Sim" ou "OK"', async () => {
      const urls = [
        '/cuidador/cuidar-de-mim/atendimento',
        '/cuidador/cuidar-de-mim/grupos?atividade=act_0001',
        '/cuidador/cuidar-de-mim/grupos?atividade=act_0009',
        '/cuidador/ajuda-agora/assistente',
      ];
      let seen = 0;
      for (const id of [CUIDA, 'cg_0024']) {
        for (const url of urls) {
          const app = await bootCaregiverApp(id, { url });
          const sheets = Array.from(app.root.querySelectorAll('main dialog.cg-sheet'));
          expect(sheets.length, url).toBeGreaterThan(0);
          sheets.forEach((dialog) => {
            seen += 1;
            const title = dialog.querySelector('header.cg-sheet__header > h2.cg-sheet__title');
            expect(title, url).not.toBeNull();
            expect(dialog.getAttribute('aria-labelledby'), url).toBe(title?.id);
            expect(dialog.querySelector('header.cg-sheet__header > button.cg-sheet__close')?.getAttribute('aria-label'), url).toBe('Fechar');
            expect(dialog.querySelector('.cg-sheet__body'), url).not.toBeNull();
            expect(dialog.querySelector('footer.cg-sheet__footer'), url).not.toBeNull();
            expect(dialog.querySelectorAll('.cg-sheet__footer .btn--primary').length, url).toBeLessThanOrEqual(1);
            expect(dialog.querySelector('.cg-sheet__footer .btn--danger'), url).toBeNull();
            Array.from(dialog.querySelectorAll('.cg-sheet__footer button, .cg-sheet__footer a')).forEach((action) =>
              expect(norm(action.textContent), url).not.toMatch(/^(Voltar|Sim|OK|Não)$/),
            );
          });
          TestBed.resetTestingModule();
        }
      }
      expect(seen).toBeGreaterThanOrEqual(12);
    });
  });
});
