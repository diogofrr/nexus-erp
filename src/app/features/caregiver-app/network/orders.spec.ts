import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CaregiverNetworkService } from '../../../core/network/caregiver-network.service';
import { ToastService } from '../../../shared/ui/overlay/toast.service';
import { typeInto } from '../../../shared/ui/testing/dom';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';

const URL = '/cuidador/rede/pedidos';
const norm = (t: string | null | undefined): string => (t ?? '').replace(/\s+/g, ' ').trim();
const mainText = (app: BootedCaregiverApp): string => norm(app.root.querySelector('main')?.textContent);

async function click(app: BootedCaregiverApp, element: Element | null | undefined): Promise<void> {
  if (!element) {
    throw new Error('Elemento não encontrado para clicar');
  }
  (element as HTMLElement).click();
  await settleCaregiver(app.fixture);
}

const openSheet = (app: BootedCaregiverApp): HTMLDialogElement | null => app.root.querySelector<HTMLDialogElement>('main dialog.cg-sheet[open]');
const sheetText = (app: BootedCaregiverApp): string => norm(openSheet(app)?.textContent);
const order = (app: BootedCaregiverApp, id: string): HTMLElement | null => app.root.querySelector(`main [data-order="${id}"]`);
const group = (app: BootedCaregiverApp, name: 'evaluate' | 'open' | 'previous'): HTMLElement | null => app.root.querySelector(`main [data-role="group-${name}"]`);
const orderIds = (el: HTMLElement | null): string[] => Array.from(el?.querySelectorAll('[data-order]') ?? []).map((b) => b.getAttribute('data-order') ?? '');
const statusOf = (app: BootedCaregiverApp, id: string): string => norm(order(app, id)?.querySelector('[data-role="status"]')?.textContent);
/** O texto de uma parte da folha aberta, pelo data-role. */
const sheetPart = (app: BootedCaregiverApp, role: string): string => norm(openSheet(app)?.querySelector(`[data-role="${role}"]`)?.textContent);
const sheetButton = (app: BootedCaregiverApp, role: string): HTMLElement | null => openSheet(app)?.querySelector(`[data-role="${role}"]`) ?? null;

/** Escolhe a nota `score` na pergunta cujo texto é `legend`. */
async function rate(app: BootedCaregiverApp, legend: string, score: number): Promise<void> {
  const fieldset = Array.from(openSheet(app)?.querySelectorAll('fieldset.cg-rating') ?? []).find((f) => norm(f.querySelector('legend')?.textContent) === legend);
  await click(app, fieldset?.querySelector(`input[aria-label^="${score}, "]`));
}

const QUALITY = '1. Como você avalia a qualidade do serviço?';
const PUNCTUALITY = '2. Como você avalia a pontualidade e o atendimento?';
/** Fecha o agradecimento (a folha vira leitura depois de enviar a avaliação). */
async function closeThanks(app: BootedCaregiverApp): Promise<void> {
  await click(app, sheetButton(app, 'thanks-close'));
}

/** Meus pedidos (UX C15): AC-CG-131 a 138. */
describe('Meus pedidos', () => {
  afterEach(() => TestBed.resetTestingModule());

  describe('os grupos (AC-CG-131)', () => {
    it('Rita: o serviço concluído sem avaliação fica em "Aguardando a sua avaliação", com a situação em texto e ícone', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      expect(app.root.querySelector('main h1')?.textContent?.trim()).toBe('Meus pedidos');
      const evaluate = group(app, 'evaluate') as HTMLElement;
      expect(norm(evaluate.querySelector('h2')?.textContent)).toBe('Aguardando a sua avaliação');
      expect(orderIds(evaluate)).toEqual(['srq_0126']);
      expect(statusOf(app, 'srq_0126')).toBe('Concluído: aguardando a sua avaliação');
      // Ícone e texto: o selo tem um svg além do texto (nunca só cor).
      expect(order(app, 'srq_0126')?.querySelector('[data-role="status"] svg')).not.toBeNull();
      expect(norm(order(app, 'srq_0126')?.querySelector('.cg-row__title')?.textContent)).toBe('Dra. Renata Sampaio');
      expect(norm(order(app, 'srq_0126')?.querySelector('.cg-meta')?.textContent)).toBe('Pedido em qua, 28/10 · Fisioterapia');
    });

    it('Ana: um pedido em andamento e os anteriores recolhidos', async () => {
      // O plano Livre não tem Rede (rodada de 27/11/2026): o histórico curto da semente é da Ana (Cuida).
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      expect(group(app, 'evaluate')).toBeNull();
      expect(norm(group(app, 'open')?.querySelector('h2')?.textContent)).toBe('Em andamento');
      expect(orderIds(group(app, 'open'))).toEqual(['srq_0196']);
      expect(statusOf(app, 'srq_0196')).toBe('Enviado, aguardando resposta');
      const previous = group(app, 'previous') as HTMLDetailsElement;
      expect(previous.tagName).toBe('DETAILS');
      expect(previous.open).toBe(false);
      expect(norm(previous.querySelector('summary')?.textContent)).toBe('Anteriores (2)');
      expect(orderIds(previous).sort()).toEqual(['srq_0019', 'srq_0085']);
      expect(statusOf(app, 'srq_0085')).toBe('Avaliado');
    });

    it('nunca só cor: todo pedido tem ícone e texto na situação', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      const statuses = Array.from(app.root.querySelectorAll('main [data-role="status"]'));
      expect(statuses.length).toBeGreaterThan(1);
      statuses.forEach((s) => {
        expect(norm(s.textContent).length).toBeGreaterThan(3);
        expect(s.querySelector('svg')).not.toBeNull();
      });
    });
  });

  describe('sem pedidos (AC-CG-137)', () => {
    it('mostra "Você ainda não fez pedidos" com Buscar profissionais', async () => {
      const app = await bootCaregiverApp('cg_0002', { url: URL });
      expect(norm(app.root.querySelector('main .empty__title')?.textContent)).toBe('Você ainda não fez pedidos');
      expect(mainText(app)).toContain('Quando você pedir um serviço a um profissional da rede, ele aparece aqui.');
      const action = Array.from(app.root.querySelectorAll('main a')).find((a) => norm(a.textContent) === 'Buscar profissionais');
      expect(action?.getAttribute('href')).toBe('/cuidador/rede/buscar');
      expect(group(app, 'evaluate')).toBeNull();
      expect(group(app, 'open')).toBeNull();
      expect(group(app, 'previous')).toBeNull();
    });
  });

  describe('cancelar o pedido (AC-CG-132)', () => {
    it('a folha diz o efeito antes; ao confirmar, o pedido vai a "Cancelado por você"', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      await click(app, order(app, 'srq_0196'));
      expect(norm(openSheet(app)?.querySelector('.cg-sheet__title')?.textContent)).toBe('Dr. Eduardo Falcão');
      await click(app, sheetButton(app, 'cancel'));
      expect(norm(openSheet(app)?.querySelector('.cg-sheet__title')?.textContent)).toBe('Cancelar este pedido?');
      expect(sheetPart(app, 'cancel-effect')).toBe('O profissional deixa de receber o seu pedido. Você pode solicitar novamente quando quiser.');
      expect(app.db.serviceRequests.require('srq_0196').status).toBe('requested');
      // AC-R27-25 e 28: o botão seguro recebe o foco e leva o nome do objeto ("Manter pedido"); a ação destrutiva é o perigo suave.
      expect(norm(document.activeElement?.textContent)).toBe('Manter pedido');
      expect(Array.from(openSheet(app)?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual(['Cancelar pedido', 'Manter pedido']);
      expect(sheetButton(app, 'confirm-cancel')?.classList.contains('btn--danger-quiet')).toBe(true);
      await click(app, sheetButton(app, 'confirm-cancel'));
      expect(openSheet(app)).toBeNull();
      expect(app.db.serviceRequests.require('srq_0196').status).toBe('cancelled_by_user');
      expect(statusOf(app, 'srq_0196')).toBe('Cancelado por você');
      expect(group(app, 'open')).toBeNull();
      const message = 'Pedido cancelado. Você pode solicitar novamente quando quiser.';
      expect(norm(app.root.querySelector('[data-role="result"]')?.textContent)).toBe(message);
      expect(TestBed.inject(ToastService).toasts().find((t) => t.message === message)).toBeUndefined();
    });

    it('também cancela o pedido aceito; Voltar não cancela nada', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      app.db.serviceRequests.update('srq_0196', { status: 'accepted', respondedAt: '2026-11-03T09:00:00-03:00' });
      await settleCaregiver(app.fixture);
      expect(statusOf(app, 'srq_0196')).toBe('Aceito');
      await click(app, order(app, 'srq_0196'));
      await click(app, sheetButton(app, 'cancel'));
      await click(app, sheetButton(app, 'back'));
      expect(openSheet(app)).toBeNull();
      expect(app.db.serviceRequests.require('srq_0196').status).toBe('accepted');
      await click(app, order(app, 'srq_0196'));
      await click(app, sheetButton(app, 'cancel'));
      await click(app, sheetButton(app, 'confirm-cancel'));
      expect(app.db.serviceRequests.require('srq_0196').status).toBe('cancelled_by_user');
    });

    it('pedido concluído ou avaliado não tem Cancelar pedido', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      await click(app, app.root.querySelector('main details summary'));
      await click(app, order(app, 'srq_0085'));
      expect(sheetButton(app, 'cancel')).toBeNull();
    });
  });

  describe('avaliar (AC-CG-133)', () => {
    it('AC-R27-45 a 48: a folha diz o que está sendo avaliado, traz as duas perguntas com as cinco notas em palavras, o comentário opcional com contador e o aviso de privacidade', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      const sheet = openSheet(app);
      expect(norm(sheet?.querySelector('.cg-sheet__title')?.textContent)).toBe('Avaliar o serviço');
      // O profissional, a data em que o serviço foi concluído e o que foi pedido.
      const request = app.db.serviceRequests.require('srq_0126');
      const done = `${(request.completedAt ?? '').slice(8, 10)}/${(request.completedAt ?? '').slice(5, 7)}`;
      expect(norm(sheet?.querySelector('.cg-sheet__lead')?.textContent)).toBe(`Dra. Renata Sampaio. Serviço concluído em ${done}.`);
      expect(sheetPart(app, 'evaluate-what')).toBe(`O que você pediu: ${request.need}`);
      // Duas notas, cada uma com a pergunta escrita e cinco opções numeradas com a palavra de cada uma.
      const groups = Array.from(sheet?.querySelectorAll('fieldset.cg-rating') ?? []);
      expect(groups.map((g) => norm(g.querySelector('legend')?.textContent))).toEqual([QUALITY, PUNCTUALITY]);
      groups.forEach((g) => {
        expect(Array.from(g.querySelectorAll('input[type="radio"]')).map((i) => i.getAttribute('aria-label'))).toEqual([
          '1, muito ruim',
          '2, ruim',
          '3, regular',
          '4, bom',
          '5, muito bom',
        ]);
        expect(norm(g.querySelector('[data-role="rating-echo"]')?.textContent)).toBe('Sua nota: ainda não escolhida');
      });
      // Nenhuma nota vem marcada, e não há estrela nem carinha na coleta.
      expect(sheet?.querySelectorAll('input[type="radio"]:checked')).toHaveLength(0);
      expect(sheet?.querySelector('app-cg-stars')).toBeNull();
      // O comentário é opcional, tem limite de 500 e contador, e pede para não escrever dados de saúde.
      expect(sheetText(app)).toContain('3. Deseja acrescentar um comentário? (opcional)');
      expect(sheetText(app)).toContain('Não inclua dados de saúde nem nomes de outras pessoas.');
      const comment = sheet?.querySelector('textarea') as HTMLTextAreaElement;
      expect(comment.getAttribute('maxlength')).toBe('500');
      expect(sheetPart(app, 'comment-count')).toBe('0 de 500 caracteres');
      typeInto(comment, 'Foi pontual.');
      await settleCaregiver(app.fixture);
      expect(sheetPart(app, 'comment-count')).toBe('12 de 500 caracteres');
      expect(sheetPart(app, 'evaluate-privacy')).toBe('A sua avaliação ajuda outras famílias. O profissional não vê o seu nome.');
      // Formulário: a principal e "Cancelar". O botão fica sempre habilitado.
      expect(Array.from(sheet?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual(['Enviar avaliação', 'Cancelar']);
      expect((sheetButton(app, 'send-evaluation') as HTMLButtonElement).disabled).toBe(false);
      await rate(app, PUNCTUALITY, 4);
      expect(norm(groups[1]?.querySelector('[data-role="rating-echo"]')?.textContent)).toBe('Sua nota: 4, bom');
    });

    it('AC-R27-49: sem as duas notas a avaliação não é enviada; a mensagem diz qual nota falta, dentro da pergunta, e o foco vai à primeira nota dela', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      const missing = (): string[] => Array.from(openSheet(app)?.querySelectorAll('[data-role="missing"]') ?? []).map((m) => norm(m.textContent));
      // Antes de tentar enviar não há erro à vista.
      expect(missing()).toEqual([]);
      await click(app, sheetButton(app, 'send-evaluation'));
      expect(missing()).toEqual([
        'Erro: Escolha uma nota de 1 a 5 para a qualidade do serviço.',
        'Erro: Escolha uma nota de 1 a 5 para a pontualidade e o atendimento.',
      ]);
      // Cada frase fica DENTRO do bloco da pergunta que falta, com ícone, ligada ao grupo.
      const first = openSheet(app)?.querySelector('#rating-quality');
      expect(first?.querySelector('[data-role="missing"] svg.icon')).not.toBeNull();
      expect(first?.querySelector('[role="radiogroup"]')?.getAttribute('aria-describedby')).toBe(first?.querySelector('[data-role="missing"]')?.id);
      expect(document.activeElement).toBe(first?.querySelector('input'));
      expect(app.db.serviceRequests.require('srq_0126').status).toBe('completed');
      expect(app.db.providerEvaluations.count((e) => e.serviceRequestId === 'srq_0126')).toBe(0);
      // Com a primeira nota, sobra só a frase da segunda, e o foco vai a ela.
      await rate(app, QUALITY, 3);
      await click(app, sheetButton(app, 'send-evaluation'));
      expect(missing()).toEqual(['Erro: Escolha uma nota de 1 a 5 para a pontualidade e o atendimento.']);
      expect(document.activeElement).toBe(openSheet(app)?.querySelector('#rating-punctuality input'));
      expect(app.db.providerEvaluations.count((e) => e.serviceRequestId === 'srq_0126')).toBe(0);
    });

    it('AC-R27-50: com as duas notas grava a avaliação (nota = média), agradece na mesma folha, o pedido vira "Avaliado" e mostra até quando corrigir', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      await rate(app, QUALITY, 5);
      await rate(app, PUNCTUALITY, 4);
      typeInto(openSheet(app)?.querySelector('textarea') as HTMLTextAreaElement, 'Foi pontual e cuidadosa.');
      await click(app, sheetButton(app, 'send-evaluation'));
      const request = app.db.serviceRequests.require('srq_0126');
      expect(request.status).toBe('evaluated');
      const evaluation = app.db.providerEvaluations.require(request.evaluationId ?? '');
      expect(evaluation).toMatchObject({ technicalQuality: 5, punctualityCourtesy: 4, score: 4.5, comment: 'Foi pontual e cuidadosa.', editableUntil: '2026-11-11', caregiverId: 'cg_0008' });
      // O agradecimento: a mesma folha troca o corpo, o foco vai ao título dele e o rodapé tem só "Fechar".
      expect(openSheet(app)).not.toBeNull();
      const thanks = openSheet(app)?.querySelector('[data-role="thanks"]');
      expect(norm(thanks?.querySelector('.cg-thanks__title')?.textContent)).toBe('Agradecemos a sua avaliação');
      expect(document.activeElement).toBe(thanks?.querySelector('.cg-thanks__title'));
      expect(sheetPart(app, 'thanks-summary')).toBe('Você avaliou com 5 a qualidade do serviço e com 4 a pontualidade e o atendimento.');
      expect(sheetPart(app, 'thanks-until')).toBe('Você pode corrigir a avaliação até 11/11.');
      expect(Array.from(openSheet(app)?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual(['Fechar']);
      expect(openSheet(app)?.querySelector('fieldset.cg-rating')).toBeNull();
      await closeThanks(app);
      expect(openSheet(app)).toBeNull();
      expect(group(app, 'evaluate')).toBeNull();
      expect(statusOf(app, 'srq_0126')).toBe('Avaliado');
      expect(orderIds(group(app, 'previous'))).toContain('srq_0126');
      // O agradecimento substitui a faixa no alto da lista e não vira aviso rápido.
      expect(app.root.querySelector('[data-role="result"]')).toBeNull();
      expect(TestBed.inject(ToastService).toasts()).toHaveLength(0);
      // A nota do profissional passa a contar a nova avaliação.
      expect(app.db.providerEvaluations.count((e) => e.providerId === request.providerId && e.id === evaluation.id)).toBe(1);
    });

    it('AC-R27-53: cada pergunta é um grupo de rádio nativo (as setas trocam a nota) e cada opção é o próprio alvo do rótulo', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      const groups = Array.from(openSheet(app)?.querySelectorAll('fieldset.cg-rating') ?? []);
      const names = groups.map((g) => new Set(Array.from(g.querySelectorAll<HTMLInputElement>('input[type="radio"]')).map((i) => i.name)));
      // Um nome por grupo (o navegador move a escolha com as setas dentro do grupo) e nomes diferentes entre os grupos (Tab passa de um ao outro).
      expect(names.map((set) => set.size)).toEqual([1, 1]);
      expect([...(names[0] ?? [])][0]).not.toBe([...(names[1] ?? [])][0]);
      groups.forEach((g) => {
        expect(g.querySelectorAll('label.cg-rating__score > input.cg-rating__input')).toHaveLength(5);
        expect(g.querySelector('[role="radiogroup"]')?.getAttribute('aria-labelledby')).toBe(g.querySelector('legend')?.id);
      });
    });

    it('só existe uma avaliação por serviço concluído: depois de avaliar, não há mais Avaliar', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      await rate(app, QUALITY, 4);
      await rate(app, PUNCTUALITY, 4);
      await click(app, sheetButton(app, 'send-evaluation'));
      await closeThanks(app);
      await click(app, app.root.querySelector('main details summary'));
      await click(app, order(app, 'srq_0126'));
      expect(sheetButton(app, 'evaluate')).toBeNull();
      expect(app.db.providerEvaluations.count((e) => e.serviceRequestId === 'srq_0126')).toBe(1);
      // AC-R27-52: a segunda tentativa é recusada pelo núcleo, com frase clara.
      const again = TestBed.inject(CaregiverNetworkService).evaluate('cg_0008', 'srq_0126', { technical: 1, punctuality: 1, comment: '' });
      expect(again).toMatchObject({ ok: false, error: 'Este serviço já foi avaliado. Você pode corrigir a avaliação em até 7 dias.' });
      expect(app.db.providerEvaluations.count((e) => e.serviceRequestId === 'srq_0126')).toBe(1);
    });
  });

  describe('corrigir em até 7 dias (AC-CG-134)', () => {
    async function evaluated(): Promise<BootedCaregiverApp> {
      const app = await bootCaregiverApp('cg_0008', { url: URL });
      await click(app, order(app, 'srq_0126'));
      await rate(app, QUALITY, 5);
      await rate(app, PUNCTUALITY, 4);
      await click(app, sheetButton(app, 'send-evaluation'));
      await closeThanks(app);
      await click(app, app.root.querySelector('main details summary'));
      return app;
    }

    it('dentro do prazo mostra o prazo e Corrigir minha avaliação; a correção troca as notas', async () => {
      const app = await evaluated();
      await click(app, order(app, 'srq_0126'));
      expect(sheetPart(app, 'evaluation')).toBe('Você avaliou este serviço: 5 de 5 na qualidade do serviço e 4 de 5 na pontualidade e no atendimento.');
      expect(sheetPart(app, 'editable')).toBe('Você pode corrigir a avaliação até 11/11.');
      // Leitura com UMA ação principal por situação: aqui, "Corrigir minha avaliação"; a segura é "Fechar".
      expect(Array.from(openSheet(app)?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual(['Corrigir minha avaliação', 'Fechar']);
      await click(app, sheetButton(app, 'correct'));
      expect(norm(openSheet(app)?.querySelector('.cg-sheet__title')?.textContent)).toBe('Corrigir a minha avaliação');
      // As notas atuais já vêm marcadas.
      expect(openSheet(app)?.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked').length).toBe(2);
      await rate(app, QUALITY, 2);
      expect(sheetPart(app, 'send-evaluation')).toBe('Salvar correção');
      await click(app, sheetButton(app, 'send-evaluation'));
      const request = app.db.serviceRequests.require('srq_0126');
      expect(app.db.providerEvaluations.require(request.evaluationId ?? '')).toMatchObject({ technicalQuality: 2, punctualityCourtesy: 4, score: 3 });
      expect(sheetPart(app, 'thanks-summary')).toBe('Você avaliou com 2 a qualidade do serviço e com 4 a pontualidade e o atendimento.');
      expect(sheetPart(app, 'thanks-until')).toBe('Você pode corrigir a avaliação até 11/11.');
    });

    it('com 7 dias ou mais, diz "Prazo de correção encerrado." e não oferece a correção', async () => {
      const app = await evaluated();
      app.clock.setSimulated('2026-11-12', '12:00');
      await settleCaregiver(app.fixture);
      await click(app, order(app, 'srq_0126'));
      expect(sheetPart(app, 'editable')).toBe('Prazo de correção encerrado.');
      expect(sheetButton(app, 'correct')).toBeNull();
    });

    it('a avaliação antiga do seed (setembro) já está fora do prazo', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      await click(app, app.root.querySelector('main details summary'));
      await click(app, order(app, 'srq_0019'));
      expect(sheetPart(app, 'editable')).toBe('Prazo de correção encerrado.');
      expect(sheetButton(app, 'correct')).toBeNull();
    });
  });

  describe('recusado pelo profissional (AC-CG-135)', () => {
    it('diz "O profissional não pôde atender." sem culpa e oferece "Ver outras opções de Nutrição"', async () => {
      const app = await bootCaregiverApp('cg_0024', { url: URL });
      // O pedido recusado da semente é de um assinante que não é pessoa de demonstração: aqui ele passa à Lourdes.
      app.db.serviceRequests.update('srq_0206', { caregiverId: 'cg_0024' });
      await settleCaregiver(app.fixture);
      expect(statusOf(app, 'srq_0206')).toBe('O profissional não pôde atender');
      await click(app, app.root.querySelector('main details summary'));
      await click(app, order(app, 'srq_0206'));
      expect(sheetPart(app, 'refused')).toBe('O profissional não pôde atender.');
      const link = sheetButton(app, 'other-options') as HTMLAnchorElement;
      expect(norm(link.textContent)).toBe('Ver outras opções de Nutrição');
      expect(link.getAttribute('href')).toBe('/cuidador/rede/buscar?categoria=nutrition');
      await click(app, link);
      expect(app.router.url).toBe('/cuidador/rede/buscar?categoria=nutrition');
      expect(openSheet(app)).toBeNull();
    });

    it('o histórico mantém o nome do profissional que saiu da busca, sem levar à ficha e sem culpa', async () => {
      const app = await bootCaregiverApp('cg_0024', { url: URL });
      app.db.serviceRequests.update('srq_0206', { caregiverId: 'cg_0024' });
      await settleCaregiver(app.fixture);
      const row = order(app, 'srq_0206') as HTMLElement;
      expect(norm(row.querySelector('.cg-row__title')?.textContent)).toBe('Nutri Camila Rezende');
      expect(row.tagName).toBe('BUTTON');
      expect(row.closest('a')).toBeNull();
      expect(mainText(app).toLowerCase()).not.toMatch(/culpa|recusou|rejeit|suspens|descredenci/);
    });
  });

  describe('os links de Hoje e da ficha', () => {
    it('?avaliar=<pedido> abre a avaliação direto, e fechar a folha limpa o endereço', async () => {
      const app = await bootCaregiverApp('cg_0008', { url: `${URL}?avaliar=srq_0126` });
      expect(norm(openSheet(app)?.querySelector('.cg-sheet__title')?.textContent)).toBe('Avaliar o serviço');
      expect(sheetText(app)).toContain(QUALITY);
      await click(app, sheetButton(app, 'back'));
      expect(openSheet(app)).toBeNull();
      expect(app.router.url).toBe(URL);
    });

    it('?avaliar= de um serviço que já foi avaliado, de outra pessoa ou inexistente não abre a avaliação', async () => {
      const done = await bootCaregiverApp('cg_0001', { url: `${URL}?avaliar=srq_0085` });
      expect(norm(openSheet(done)?.querySelector('.cg-sheet__title')?.textContent)).not.toBe('Avaliar o serviço');
      TestBed.resetTestingModule();
      for (const id of ['srq_0126', 'nao-existe']) {
        const app = await bootCaregiverApp('cg_0002', { url: `${URL}?avaliar=${id}` });
        expect(openSheet(app)).toBeNull();
        TestBed.resetTestingModule();
      }
    });

    it('?pedido=<pedido> abre o pedido (a ficha leva "Ver pedido" até aqui)', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: `${URL}?pedido=srq_0196` });
      expect(norm(openSheet(app)?.querySelector('.cg-sheet__title')?.textContent)).toBe('Dr. Eduardo Falcão');
      // AC-R27-29: os fatos vêm em lista com rótulo e ícone, não em parágrafos soltos.
      const facts = Array.from(openSheet(app)?.querySelectorAll('dl.cg-facts .cg-facts__row') ?? []);
      expect(facts.map((row) => norm(row.querySelector('dt')?.textContent))).toEqual(['O que você pediu', 'Onde', 'Situação']);
      facts.forEach((row) => expect(row.querySelector('svg.icon')).not.toBeNull());
      expect(sheetPart(app, 'detail-status')).toBe('Enviado, aguardando resposta');
      expect(sheetText(app)).toContain('Pedido enviado');
      // Pedido em andamento: nenhuma ação principal; "Cancelar pedido" é um link no corpo e a ação segura é "Fechar".
      expect(Array.from(openSheet(app)?.querySelectorAll('.cg-sheet__footer button') ?? []).map((b) => norm(b.textContent))).toEqual(['Fechar']);
      expect(sheetButton(app, 'cancel')?.closest('.cg-sheet__body')).not.toBeNull();
    });
  });

  describe('o que não aparece (AC-CG-136 e 138)', () => {
    it('nenhuma avaliação, nome ou comentário de outras pessoas e nenhum dado interno do profissional', async () => {
      for (const id of ['cg_0001', 'cg_0027', 'cg_0008', 'cg_0024']) {
        const app = await bootCaregiverApp(id, { url: URL });
        for (const summary of Array.from(app.root.querySelectorAll('main details summary'))) {
          (summary as HTMLElement).click();
        }
        await settleCaregiver(app.fixture);
        const text = mainText(app);
        expect(text.toLowerCase()).not.toMatch(/monitoramento|acompanhamento|risco de sa[ií]da|recusa|taxa|comiss|disponibilidade|faixa|excel[eê]ncia|zarit|pontua/);
        const others = app.db.providerEvaluations.query((e) => e.caregiverId !== id && !!e.comment).map((e) => e.comment ?? '');
        others.forEach((comment) => expect(text).not.toContain(comment));
        const names = app.db.caregivers.query((c) => c.id !== id).map((c) => c.fullName);
        names.forEach((name) => expect(text).not.toContain(name));
        TestBed.resetTestingModule();
      }
    });

    it('a folha de um pedido avaliado mostra só a avaliação da própria pessoa', async () => {
      const app = await bootCaregiverApp('cg_0001', { url: URL });
      await click(app, app.root.querySelector('main details summary'));
      await click(app, order(app, 'srq_0085'));
      const evaluation = app.db.providerEvaluations.find((e) => e.serviceRequestId === 'srq_0085');
      expect(sheetPart(app, 'evaluation')).toBe(
        `Você avaliou este serviço: ${evaluation?.technicalQuality} de 5 na qualidade do serviço e ${evaluation?.punctualityCourtesy} de 5 na pontualidade e no atendimento.`,
      );
    });
  });
});
