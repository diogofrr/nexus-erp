import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WellbeingCheckService, WellbeingError } from '../../core/care/wellbeing-check.service';
import { SubscriptionService } from '../../core/commerce/subscription.service';
import { WELL_RATED_MIN_AVERAGE, WELL_RATED_MIN_EVALUATIONS } from '../../core/rules/arp';
import { APPOINTMENT_KINDS } from '../../core/rules/care-agenda';
import { configureCoreTest } from '../../core/testing/test-helpers';
import { ICON_NAMES } from '../../shared/ui/display/icon.component';
import { ErrorSummaryComponent, ErrorSummaryItem } from '../../shared/ui/forms/error-summary.component';
import { WellbeingViewService } from './my-wellbeing/state/wellbeing-view.service';
import { failureText } from './state/copy-feedback';
import { hasNetwork } from './state/plan-access';
import { SERVICE_KIND_VIEW, appointmentKindOptions, appointmentKindView } from './state/service-kind';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from './testing';
import { CgFieldErrorComponent } from './ui/cg-field-error.component';
import { CG_NAV_ITEMS, cgNavItems } from './ui/cg-nav.component';
import { CgNoteComponent } from './ui/cg-note.component';

/**
 * Rodada de 27/11/2026, lote B1 (docs/22-rodada-dev-b1.md): os critérios AC-R27 que atravessam várias telas. Os de cada
 * tela ficam no teste da própria área (`routine`, `today`, `network`, `plan`, `privacy`, `start`, `ui`).
 */
const norm = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();
const mainText = (app: BootedCaregiverApp): string => norm(app.root.querySelector('main')?.textContent);
const navLabels = (app: BootedCaregiverApp, where: 'bottom' | 'top'): string[] =>
  Array.from(app.root.querySelectorAll(`.cg-nav--${where} .cg-nav__label`)).map((el) => norm(el.textContent));

const LIVRE = 'cg_0003';
const ESSENCIAL = 'cg_0002';
const CUIDA = 'cg_0001';
const SUSTENTA = 'cg_0027';
const FOUR = ['Hoje', 'Rotina', 'Cuidar de mim', 'Mais'];
const FIVE = ['Hoje', 'Rotina', 'Cuidar de mim', 'Rede', 'Mais'];

describe('Rodada de 27/11/2026, lote B1', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  describe('ponto 11: o plano Livre não tem Rede', () => {
    it('AC-R27-122: no Livre a navegação tem exatamente 4 itens, na barra inferior e no cabeçalho; Essencial, Cuida e Sustenta continuam com 5', async () => {
      expect(cgNavItems(false).map((i) => i.label)).toEqual(FOUR);
      expect(cgNavItems(true)).toBe(CG_NAV_ITEMS);
      const bottom = await bootCaregiverApp(LIVRE, { url: '/cuidador/hoje', layout: 'drawer' });
      expect(navLabels(bottom, 'bottom')).toEqual(FOUR);
      expect(Array.from(bottom.root.querySelectorAll('.cg-nav--bottom a')).map((a) => a.getAttribute('href'))).toEqual([
        '/cuidador/hoje',
        '/cuidador/rotina',
        '/cuidador/cuidar-de-mim',
        '/cuidador/mais',
      ]);
      expect(hasNetwork(bottom.context)).toBe(false);
      TestBed.resetTestingModule();
      const top = await bootCaregiverApp(LIVRE, { url: '/cuidador/hoje', layout: 'full' });
      expect(navLabels(top, 'top')).toEqual(FOUR);
      for (const id of [ESSENCIAL, CUIDA, SUSTENTA]) {
        TestBed.resetTestingModule();
        const paid = await bootCaregiverApp(id, { url: '/cuidador/hoje', layout: 'drawer' });
        expect(navLabels(paid, 'bottom'), id).toEqual(FIVE);
        expect(hasNetwork(paid.context), id).toBe(true);
        TestBed.resetTestingModule();
        const wide = await bootCaregiverApp(id, { url: '/cuidador/hoje', layout: 'full' });
        expect(navLabels(wide, 'top'), id).toEqual(FIVE);
      }
    });

    it('AC-R27-123, 137 e 55: no Livre todo endereço sob /cuidador/rede leva a Hoje, em silêncio (sem conteúdo da Rede, sem "página não encontrada" e sem frase sobre plano)', async () => {
      const urls = [
        '/cuidador/rede',
        '/cuidador/rede/buscar',
        '/cuidador/rede/buscar?categoria=physiotherapy',
        '/cuidador/rede/profissional/prv_01',
        '/cuidador/rede/pedidos',
        '/cuidador/rede/pedidos?avaliar=srq_0126',
        '/cuidador/rede/pedidos?pedido=srq_0196',
        '/cuidador/rede/cartao',
      ];
      for (const url of urls) {
        const app = await bootCaregiverApp(LIVRE, { url });
        expect(app.router.url, url).toBe('/cuidador/hoje');
        expect(norm(app.root.querySelector('main h1')?.textContent), url).toMatch(/^(Bom dia|Boa tarde|Boa noite)/);
        const text = mainText(app);
        expect(text, url).not.toMatch(/Página não encontrada|Buscar pelo nome|Meus pedidos|Cartão Nexus|Dra\. Renata Sampaio/);
        expect(text, url).not.toMatch(/a partir do|seu plano não|disponível n[oa]s? plano|Essencial/i);
        expect(app.root.querySelector('main a[href^="/cuidador/rede"]'), url).toBeNull();
        TestBed.resetTestingModule();
      }
      // Quem tem a Rede entra normalmente.
      const paid = await bootCaregiverApp(ESSENCIAL, { url: '/cuidador/rede/buscar' });
      expect(paid.router.url).toBe('/cuidador/rede/buscar');
    });

    it('AC-R27-129: no Livre nenhuma tela fora de Meu plano fala de Rede, de pedir serviço nem do Cartão Nexus, e nenhuma leva à Rede ("rede pública" é permitido)', async () => {
      const urls = [
        '/cuidador/hoje',
        '/cuidador/rotina/agenda',
        '/cuidador/rotina/agenda?novo=1',
        '/cuidador/rotina/remedios',
        '/cuidador/cuidar-de-mim',
        '/cuidador/cuidar-de-mim/como-estou',
        '/cuidador/cuidar-de-mim/conteudos',
        '/cuidador/cuidar-de-mim/grupos',
        '/cuidador/mais',
        '/cuidador/mais/perfil',
        '/cuidador/mais/familia',
        '/cuidador/mais/ajuda',
        '/cuidador/mais/guia',
        '/cuidador/mais/guia/perguntas',
        '/cuidador/mais/privacidade',
        '/cuidador/ajuda-agora',
        // Lote B2: o Assistente de ajuda vale para todos os planos e não cita a Rede (resposta 5 do líder ao UX).
        '/cuidador/ajuda-agora/assistente',
      ];
      for (const url of urls) {
        const app = await bootCaregiverApp(LIVRE, { url, layout: 'drawer' });
        // A página inteira (com as folhas e o "Fale conosco"), menos o conteúdo aberto sobre a rede PÚBLICA de saúde e o texto da
        // Política de privacidade: é o documento legal, igual para todos os planos, e descreve todo o tratamento de dados.
        const page = app.root.cloneNode(true) as HTMLElement;
        page.querySelectorAll('[data-role="policy"]').forEach((el) => el.remove());
        const text = norm(page.textContent).replace(/rede pública/gi, '');
        expect(text, url).not.toMatch(/rede credenciada|profissiona(l|is) da rede|Rede da Nexus|Abrir a Rede|Pedir serviço|Solicitar serviço|Cartão Nexus|bem avaliado/i);
        expect(text, url).not.toMatch(/(^|[^A-Za-zÀ-ÿ])Rede([^A-Za-zÀ-ÿ]|$)/);
        expect(app.root.querySelector('a[href^="/cuidador/rede"]'), url).toBeNull();
        TestBed.resetTestingModule();
      }
    });

    it('AC-R27-132: quando o cancelamento do Marcos passa a valer (D+9), a navegação passa a 4 itens e as rotas da Rede levam a Hoje', async () => {
      const app = await bootCaregiverApp('cg_0026', { url: '/cuidador/rede', layout: 'drawer' });
      expect(app.router.url).toBe('/cuidador/rede');
      expect(navLabels(app, 'bottom')).toEqual(FIVE);
      app.clock.setSimulated('2026-11-13', '12:00');
      await app.router.navigateByUrl('/cuidador/rede/pedidos');
      await settleCaregiver(app.fixture);
      expect(app.context.planId()).toBe('livre');
      expect(app.router.url).toBe('/cuidador/hoje');
      expect(navLabels(app, 'bottom')).toEqual(FOUR);
      // Não há convite de avaliação em Hoje.
      expect(mainText(app)).not.toContain('Avalie o atendimento de');
    });

    it('AC-R27-134: quando o cuidador do Livre sobe de plano, a Rede aparece na hora (5 itens) e as rotas abrem', async () => {
      const app = await bootCaregiverApp(LIVRE, { url: '/cuidador/hoje', layout: 'drawer' });
      expect(navLabels(app, 'bottom')).toEqual(FOUR);
      const subscriptions = TestBed.inject(SubscriptionService);
      const current = subscriptions.current(LIVRE) ?? subscriptions.startSubscription(LIVRE, 'livre');
      subscriptions.changePlan(current.id, 'essencial');
      await settleCaregiver(app.fixture);
      expect(app.context.planId()).toBe('essencial');
      expect(navLabels(app, 'bottom')).toEqual(FIVE);
      await app.router.navigateByUrl('/cuidador/rede/buscar');
      await settleCaregiver(app.fixture);
      expect(app.router.url).toBe('/cuidador/rede/buscar');
    });
  });

  describe('ponto 12: um mapa só de ícones', () => {
    it('AC-R27-141: os 11 compromissos têm ícones diferentes entre si, todos no sprite; a Farmácia usa o frasco, não o comprimido da dose', () => {
      const icons = APPOINTMENT_KINDS.map((kind) => SERVICE_KIND_VIEW[kind].icon);
      expect(icons).toHaveLength(11);
      expect(new Set(icons).size).toBe(11);
      icons.forEach((icon) => expect(ICON_NAMES).toContain(icon));
      expect(SERVICE_KIND_VIEW.pharmacy.icon).toBe('pill-bottle');
      expect(SERVICE_KIND_VIEW.appointment.icon).toBe('calendar-check');
      expect(SERVICE_KIND_VIEW.therapy.icon).toBe('heart-handshake');
      // Os 3 ícones novos aprovados estão na lista do sprite.
      (['pill-bottle', 'calendar-clock', 'message-circle-question'] as const).forEach((name) => expect(ICON_NAMES).toContain(name));
    });

    it('AC-R27-141, 142 e 151: as opções por plano e o que a tela mostra para um compromisso guardado', () => {
      expect(appointmentKindOptions('cuida').map((o) => o.label)).toEqual([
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
      expect(appointmentKindOptions('essencial')).toHaveLength(11);
      expect(appointmentKindOptions('sustenta')).toHaveLength(11);
      expect(appointmentKindOptions('livre').map((o) => o.value)).toEqual(['appointment', 'therapy']);
      // No Livre, um tipo da rede (ou um valor desconhecido) aparece como "Consulta ou compromisso"; o ícone original volta ao subir de plano.
      expect(appointmentKindView('nursing', 'livre')).toMatchObject({ value: 'appointment', label: 'Consulta ou compromisso', icon: 'calendar-check' });
      expect(appointmentKindView('nursing', 'essencial')).toMatchObject({ value: 'nursing', label: 'Enfermagem', icon: 'syringe' });
      expect(appointmentKindView('valor-antigo', 'cuida').value).toBe('appointment');
      expect(appointmentKindView('therapy', 'livre').value).toBe('therapy');
    });
  });

  describe('ponto 6: o selo de bem avaliado', () => {
    const SEALED = 'prv_01';

    it('AC-R27-59, 60 e 61: o selo (texto e ícone, dourado) aparece no cartão da busca, na página do profissional e na comparação; "Em destaque" não existe', async () => {
      const search = await bootCaregiverApp(ESSENCIAL, { url: '/cuidador/rede/buscar?categoria=physiotherapy' });
      const results = Array.from(search.root.querySelectorAll<HTMLElement>('[data-role="result"]'));
      const sealed = results.filter((r) => r.querySelector('[data-role="well-rated"]'));
      expect(sealed.length).toBeGreaterThan(0);
      expect(sealed.length).toBeLessThan(results.length);
      sealed.forEach((card) => {
        const seal = card.querySelector('[data-role="well-rated"]');
        expect(seal?.classList.contains('cg-seal--gold')).toBe(true);
        expect(norm(seal?.textContent)).toMatch(/^(Profissional|Parceiro) bem avaliado$/);
        expect(seal?.querySelector('use')?.getAttribute('href')).toBe('icons/sprite.svg#i-award');
        expect(seal?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        // É a primeira etiqueta do cartão, e fica fora do link (o nome acessível do link continua sendo só o nome).
        expect(card.querySelector('.cg-tags')?.firstElementChild).toBe(seal);
        expect(seal?.closest('a')).toBeNull();
      });
      // Quem não tem o selo não ganha nada no lugar.
      results
        .filter((r) => !sealed.includes(r))
        .forEach((card) => expect(norm(card.textContent)).not.toMatch(/sem selo|bem avaliado|em destaque/i));
      expect(mainText(search)).not.toMatch(/Em destaque|recomendad|melhor(es)? profission/i);

      // Comparação: quem tem o selo aparece com ele junto do nome; não há linha "Selo" nem célula "Sem selo".
      const boxes = Array.from(search.root.querySelectorAll<HTMLInputElement>('[data-role="result"] input[type="checkbox"]'));
      const withSeal = boxes.find((b) => b.closest('[data-role="result"]')?.querySelector('[data-role="well-rated"]'));
      const without = boxes.find((b) => !b.closest('[data-role="result"]')?.querySelector('[data-role="well-rated"]'));
      withSeal?.click();
      without?.click();
      await settleCaregiver(search.fixture);
      (search.root.querySelector('[data-role="compare"]') as HTMLElement).click();
      await settleCaregiver(search.fixture);
      const sheet = search.root.querySelector('main dialog.cg-sheet[open]');
      expect(norm(sheet?.querySelector('.cg-sheet__title')?.textContent)).toBe('Comparação de profissionais');
      const who = Array.from(sheet?.querySelectorAll('[data-role="compare-who"] li') ?? []);
      expect(who).toHaveLength(2);
      expect(who.filter((li) => li.querySelector('[data-role="well-rated"]'))).toHaveLength(1);
      const sealedRow = who.find((li) => li.querySelector('[data-role="well-rated"]'));
      // O selo é lido logo depois do nome.
      expect(norm(sealedRow?.textContent)).toMatch(/(Profissional|Parceiro) bem avaliado$/);
      expect(sealedRow?.querySelector('.nx-compare-who__name')?.nextElementSibling?.getAttribute('data-role')).toBe('well-rated');
      expect(norm(sheet?.textContent)).not.toMatch(/Sem selo|Em destaque/);
      expect(Array.from(sheet?.querySelectorAll('[data-role="compare-row"] th') ?? []).map((th) => norm(th.textContent))).not.toContain('Selo');
    });

    it('AC-R27-64 e 65: a página do profissional mostra o selo grande junto do fato que o sustenta (a nota e o número de avaliações); sem nota, não há selo', async () => {
      const app = await bootCaregiverApp(ESSENCIAL, { url: `/cuidador/rede/profissional/${SEALED}` });
      const seal = app.root.querySelector('main [data-role="well-rated"]');
      expect(norm(seal?.textContent)).toBe('Profissional bem avaliado');
      expect(seal?.classList.contains('cg-seal--gold')).toBe(true);
      expect(seal?.classList.contains('cg-seal--lg')).toBe(true);
      expect(seal?.querySelector('use')?.getAttribute('href')).toBe('icons/sprite.svg#i-award');
      const count = app.db.providerEvaluations.count((e) => e.providerId === SEALED);
      expect(norm(app.root.querySelector('[data-role="rating"]')?.textContent)).toMatch(new RegExp(`^Nota \\d,\\d \\(${count} avaliações\\)$`));
      // A explicação usa os números da regra do núcleo (a tela não refaz a conta).
      const average = String(WELL_RATED_MIN_AVERAGE).replace('.', ',');
      expect(norm(app.root.querySelector('[data-role="well-rated-why"]')?.textContent)).toBe(
        `Selo dado a quem tem nota média de ${average} ou mais, em pelo menos ${WELL_RATED_MIN_EVALUATIONS} avaliações de famílias atendidas.`,
      );
      expect(mainText(app)).not.toMatch(/recomendad|melhor|Em destaque/i);
      // Prestador sem nota (menos de 5 avaliações): "Ainda sem nota", sem selo e sem a explicação.
      TestBed.resetTestingModule();
      // A Cuidadora Rosimeire Tavares (P20) tem 2 avaliações na semente.
      const none = await bootCaregiverApp(ESSENCIAL, { url: '/cuidador/rede/buscar?categoria=professional_caregiver' });
      expect(none.db.providerEvaluations.count((e) => e.providerId === 'prv_20')).toBe(2);
      const card = Array.from(none.root.querySelectorAll('[data-role="result"]')).find(
        (r) => norm(r.querySelector('.nx-result__link')?.textContent) === 'Cuidadora Rosimeire Tavares',
      );
      expect(card).toBeDefined();
      expect(norm(card?.querySelector('[data-role="rating"]')?.textContent)).toBe('Ainda sem nota (menos de 5 avaliações)');
      expect(card?.querySelector('[data-role="well-rated"]')).toBeNull();
      // Na página dela também: "Ainda sem nota", sem selo e sem a explicação do selo.
      await none.router.navigateByUrl('/cuidador/rede/profissional/prv_20');
      await settleCaregiver(none.fixture);
      expect(norm(none.root.querySelector('main [data-role="rating"]')?.textContent)).toBe('Ainda sem nota (menos de 5 avaliações)');
      expect(none.root.querySelector('main [data-role="well-rated"]')).toBeNull();
      expect(none.root.querySelector('main [data-role="well-rated-why"]')).toBeNull();
    });
  });

  describe('ponto 3: a anatomia única das folhas', () => {
    it('AC-R27-23, 25, 28 e 32: toda folha das telas do lote B1 tem cabeçalho com h2 e "Fechar", no máximo um botão principal, e nenhuma ação chamada "Voltar", "Sim" ou "OK"', async () => {
      const urls = [
        '/cuidador/hoje',
        '/cuidador/rotina/agenda',
        '/cuidador/rotina/remedios',
        '/cuidador/cuidar-de-mim/como-estou',
        '/cuidador/rede/buscar?categoria=physiotherapy',
        '/cuidador/rede/profissional/prv_01',
        '/cuidador/rede/pedidos',
        '/cuidador/mais/plano',
        '/cuidador/mais/privacidade',
        '/cuidador/mais/perfil',
        '/cuidador/ajuda-agora',
      ];
      let seen = 0;
      for (const url of urls) {
        const app = await bootCaregiverApp(CUIDA, { url });
        const sheets = Array.from(app.root.querySelectorAll('dialog.cg-sheet'));
        expect(sheets.length, url).toBeGreaterThan(0);
        sheets.forEach((dialog) => {
          seen += 1;
          const title = dialog.querySelector('header.cg-sheet__header > h2.cg-sheet__title');
          expect(title, url).not.toBeNull();
          expect(dialog.getAttribute('aria-labelledby'), url).toBe(title?.id);
          const close = dialog.querySelector('header.cg-sheet__header > button.cg-sheet__close');
          expect(close?.getAttribute('aria-label'), url).toBe('Fechar');
          expect(dialog.querySelector('.cg-sheet__body'), url).not.toBeNull();
          expect(dialog.querySelector('footer.cg-sheet__footer'), url).not.toBeNull();
          // A anatomia antiga não existe mais.
          expect(dialog.querySelector('.cg-sheet__panel, .cg-sheet__actions'), url).toBeNull();
          expect(dialog.querySelectorAll('.cg-sheet__footer .btn--primary').length, url).toBeLessThanOrEqual(1);
          // Nenhum vermelho cheio: a ação destrutiva usa o perigo suave.
          expect(dialog.querySelector('.cg-sheet__footer .btn--danger'), url).toBeNull();
          Array.from(dialog.querySelectorAll('.cg-sheet__footer button, .cg-sheet__footer a')).forEach((action) =>
            expect(norm(action.textContent), url).not.toMatch(/^(Voltar|Sim|OK|Não)$/),
          );
        });
        TestBed.resetTestingModule();
      }
      expect(seen).toBeGreaterThan(20);
    });
  });

  describe('ponto 13: os três padrões de erro e a frase única', () => {
    it('AC-R27-161: a frase única de falha de sistema, com a ação no lugar', () => {
      expect(failureText()).toBe('Não foi possível salvar. Tente novamente. Se o problema continuar, fale conosco.');
      expect(failureText('registrar')).toBe('Não foi possível registrar. Tente novamente. Se o problema continuar, fale conosco.');
      expect(failureText('marcar a conversa')).toBe('Não foi possível marcar a conversa. Tente novamente. Se o problema continuar, fale conosco.');
      expect(failureText('baixar o arquivo')).not.toMatch(/de novo|a gente|[A-Z]{3,}|!/);
    });

    it('AC-R27-161: o humor do dia nunca mostra a mensagem crua de uma exceção desconhecida; a frase de um erro de domínio conhecido continua indo para a tela', async () => {
      const app = await bootCaregiverApp(CUIDA, { url: '/cuidador/cuidar-de-mim/como-estou' });
      const view = TestBed.inject(WellbeingViewService);
      const record = vi.spyOn(TestBed.inject(WellbeingCheckService), 'record');
      record.mockImplementationOnce(() => {
        throw new TypeError("Cannot read properties of undefined (reading 'mood')");
      });
      expect(view.recordMood(3)).toEqual({ ok: false, error: 'Não foi possível registrar. Tente novamente. Se o problema continuar, fale conosco.' });
      record.mockImplementationOnce(() => {
        throw new WellbeingError('Para registrar como você está, é necessária a sua autorização de dados de saúde. Você pode autorizar em Privacidade.');
      });
      expect(view.recordMood(3)).toEqual({
        ok: false,
        error: 'Para registrar como você está, é necessária a sua autorização de dados de saúde. Você pode autorizar em Privacidade.',
      });
      record.mockRestore();
      expect(app.router.url).toBe('/cuidador/cuidar-de-mim/como-estou');
    });

    it('AC-R27-156 e 163: o erro de campo fora de um app-form-field usa o MESMO bloco (.field__error): ícone, "Erro: " só para o leitor de tela e o id para o aria-describedby', () => {
      @Component({
        imports: [CgFieldErrorComponent],
        template: `<app-cg-field-error errorId="x-error">Escolha como está a rotina da pessoa.</app-cg-field-error>`,
      })
      class Host {}
      configureCoreTest();
      const f = TestBed.createComponent(Host);
      f.detectChanges();
      const block = (f.nativeElement as HTMLElement).querySelector('p.field__error');
      expect(block?.id).toBe('x-error');
      expect(block?.querySelector('svg.icon use')?.getAttribute('href')).toBe('icons/sprite.svg#i-circle-alert');
      expect(block?.querySelector('svg.icon')?.getAttribute('aria-hidden')).toBe('true');
      expect(norm(block?.querySelector('.sr-only')?.textContent)).toBe('Erro:');
      expect(norm(block?.textContent)).toBe('Erro: Escolha como está a rotina da pessoa.');
    });

    it('AC-R27-162: o erro de ação é o aviso compacto com role="alert" e o ícone de erro (sempre o mesmo), junto do botão', () => {
      @Component({
        imports: [CgNoteComponent],
        template: `<app-cg-note variant="error" compact icon="clock" heading="Não foi possível salvar">Tente novamente.</app-cg-note>`,
      })
      class Host {}
      configureCoreTest();
      const f = TestBed.createComponent(Host);
      f.detectChanges();
      const note = (f.nativeElement as HTMLElement).querySelector('app-cg-note');
      expect(note?.getAttribute('role')).toBe('alert');
      expect(note?.classList.contains('cg-note--error')).toBe(true);
      expect(note?.classList.contains('cg-note--compact')).toBe(true);
      // No erro o ícone é sempre o de erro, mesmo que a tela peça outro.
      expect(note?.querySelector('svg.icon use')?.getAttribute('href')).toBe('icons/sprite.svg#i-circle-alert');
      expect(norm(note?.querySelector('.cg-note__title')?.textContent)).toBe('Não foi possível salvar');
    });

    it('AC-R27-160 e 166: o resumo do cuidador (com `action`) lista os erros com link e só existe com 2 ou mais; sem `action`, o resumo da equipe continua como era', async () => {
      @Component({
        imports: [ErrorSummaryComponent],
        template: `
          <app-error-summary id="cg" action="salvar" [autoFocus]="false" [items]="items()" />
          <app-error-summary id="team" [autoFocus]="false" [items]="items()" />
          <input id="f-a" aria-invalid="true" /><input id="f-b" aria-invalid="true" />
        `,
      })
      class Host {
        readonly items = signal<ErrorSummaryItem[]>([]);
      }
      configureCoreTest();
      const f = TestBed.createComponent(Host);
      const root = f.nativeElement as HTMLElement;
      const settle = async (): Promise<void> => {
        f.detectChanges();
        await f.whenStable();
        f.detectChanges();
      };
      await settle();
      const cg = root.querySelector<HTMLElement>('#cg');
      const team = root.querySelector<HTMLElement>('#team');
      expect(cg?.hidden).toBe(true);
      expect(norm(cg?.textContent)).toBe('');
      // Um erro só: o resumo do cuidador não aparece (o foco vai direto ao campo); o da equipe aparece.
      f.componentInstance.items.set([{ controlId: 'f-a', message: 'Informe o nome do remédio.' }]);
      await settle();
      expect(cg?.hidden).toBe(true);
      expect(team?.hidden).toBe(false);
      expect(norm(team?.querySelector('h2')?.textContent)).toBe('Há 1 ponto para corrigir');
      // Dois erros: ícone, título com a quantidade e o verbo do botão, e a lista com a mesma frase e o link.
      f.componentInstance.items.set([
        { controlId: 'f-a', message: 'Informe o nome do remédio.' },
        { controlId: 'f-b', message: 'Escolha pelo menos um horário para o remédio.' },
      ]);
      await settle();
      expect(cg?.hidden).toBe(false);
      expect(cg?.getAttribute('role')).toBe('alert');
      expect(cg?.querySelector(':scope > svg.icon')).not.toBeNull();
      expect(norm(cg?.querySelector('.error-summary__title')?.textContent)).toBe('Confira 2 campos antes de salvar');
      const links = Array.from(cg?.querySelectorAll<HTMLAnchorElement>('.error-summary__list a') ?? []);
      expect(links.map((a) => `${a.getAttribute('href')} ${norm(a.textContent)}`)).toEqual([
        '#f-a Informe o nome do remédio.',
        '#f-b Escolha pelo menos um horário para o remédio.',
      ]);
      links[1]?.click();
      expect(document.activeElement).toBe(root.querySelector('#f-b'));
      // A equipe: o mesmo título e a mesma lista de antes, sem as classes do cuidador.
      expect(norm(team?.querySelector('h2')?.textContent)).toBe('Há 2 pontos para corrigir');
      expect(team?.querySelector('.error-summary__title, .error-summary__list')).toBeNull();
      expect(team?.querySelectorAll('ul a')).toHaveLength(2);
    });
  });
});
