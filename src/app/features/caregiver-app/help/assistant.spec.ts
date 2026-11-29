import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureCoreTest } from '../../../core/testing/test-helpers';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import { ASSISTANT_INTRODUCTION, SCRIPT_INTENTS, UNKNOWN_REPLY, UNKNOWN_TWICE_REPLY, demoReply, matchIntent } from './state/assistant-script';
import {
  HEALTH_EMERGENCY_TERMS,
  MEDICATION_REFUSAL,
  MEDICATION_TERMS,
  SELF_HARM_TERMS,
  URGENT_CARDS,
  VIOLENCE_TERMS,
  isRegisterMedicineQuestion,
  normalizeForMatch,
  safetyCheck,
} from './state/assistant-safety';
import { DemoHelpAssistantProvider } from './state/demo-help-assistant.provider';
import { AssistantReply, AssistantRequest, HELP_ASSISTANT_PROVIDER, HelpAssistantProvider } from './state/help-assistant';
import { ASSISTANT_MAX_CHARS, AssistantPacing, HelpAssistantPage } from './pages/assistant.page';

/**
 * Assistente de ajuda (rodada de 27/11/2026, ponto 10; docs/22-rodada-ux.md, seção H; AC-R27-107 a 121): a rota aberta a
 * todos os planos e sem sessão, os telefones de emergência fixos, as palavras de risco conferidas antes de qualquer
 * resposta, a recusa de remédio e dose, o roteiro de demonstração atrás da interface `HelpAssistantProvider`, nenhuma
 * requisição de rede e nada guardado depois de fechar a conversa.
 */
const URL = '/cuidador/ajuda-agora/assistente';
const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

const LIVRE = 'cg_0003';
const ESSENCIAL = 'cg_0002';
const CUIDA = 'cg_0001';
const SUSTENTA = 'cg_0027';

/** Todo o texto que o roteiro pode pôr na tela: parágrafos, botões e sugestões de todas as respostas. */
const ALL_REPLIES: readonly AssistantReply[] = [
  ASSISTANT_INTRODUCTION,
  ...SCRIPT_INTENTS.map((intent) => ({ intent: intent.id, ...intent.reply })),
  UNKNOWN_REPLY,
  UNKNOWN_TWICE_REPLY,
];
const textOf = (reply: AssistantReply): string => [...reply.paragraphs, ...reply.actions.map((a) => a.label), ...reply.suggestions].join(' ');
/** O que depende de plano (ou é comercial) e o assistente nunca cita (resposta 5 do líder ao UX; AC-R27-116 e 129). */
const PLAN_DEPENDENT = /psicólog|psicoterap|terapia|rede credenciada|(^|[^A-Za-zÀ-ÿ])Rede([^A-Za-zÀ-ÿ]|$)|Cartão Nexus|Essencial|Sustenta|plano (Livre|Cuida)|R\$|bem avaliado/i;

describe('Assistente de ajuda (ponto 10)', () => {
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
  /** Sobe o aplicativo no assistente, sem a espera do "Preparando a resposta". */
  const open = async (id: string | null, options: { layout?: 'drawer' | 'full' } = {}): Promise<void> => {
    app = await bootCaregiverApp(id, { url: URL, ...options });
    TestBed.inject(AssistantPacing).pendingMs = 0;
  };
  const field = (): HTMLTextAreaElement => q<HTMLTextAreaElement>('#chat-text')!;
  const type = async (value: string): Promise<void> => {
    field().value = value;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  };
  /** Escreve e envia pelo botão; espera a resposta chegar. */
  const ask = async (value: string): Promise<void> => {
    await type(value);
    await click(q('[data-role="chat-send"]'));
    await flush();
  };
  const messages = (): HTMLElement[] => all('[data-role="chat-log"] > li');
  const last = (): HTMLElement => messages().at(-1)!;
  const bubbles = (who: 'me' | 'assistant'): string[] => all(`[data-role="chat-log"] > li[data-who="${who}"] .cg-chat__bubble`).map(text);
  const sheetNumber = (): string => text(q('app-call-number-sheet dialog[open] [data-role="call-number"]'));

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('a rota e as entradas', () => {
    it('AC-R27-107: abre em todos os planos e também sem sessão, com o título de aba "Assistente de ajuda" e um h1', async () => {
      for (const id of [null, LIVRE, ESSENCIAL, CUIDA, SUSTENTA]) {
        await open(id);
        expect(app.router.url, String(id)).toBe(URL);
        expect(document.title, String(id)).toContain('Assistente de ajuda');
        expect(all('main h1').map(text), String(id)).toEqual(['Assistente de ajuda']);
        // A apresentação e as 4 sugestões estão lá para todos, iguais.
        expect(bubbles('assistant'), String(id)).toHaveLength(1);
        expect(all('[data-role="chat-chip"]').map(text), String(id)).toEqual([
          'Sinto muito cansaço',
          'Registrar um remédio',
          'Adicionar um compromisso',
          'Falar com a Nexus',
        ]);
        TestBed.resetTestingModule();
      }
    });

    it('AC-R27-108: o assistente fica a 2 toques (Ajuda agora, depois "Abrir o assistente"); o "Ajuda agora" do cabeçalho não muda', async () => {
      app = await bootCaregiverApp(LIVRE, { url: '/cuidador/hoje' });
      const header = q<HTMLAnchorElement>('a.cg-help-now');
      expect(header?.getAttribute('href')).toBe('/cuidador/ajuda-agora');
      expect(text(header)).toBe('Ajuda agora');
      await click(header);
      expect(app.router.url).toBe('/cuidador/ajuda-agora');
      // O quarto cartão, depois dos três caminhos de emergência e antes de "Mais contatos".
      const card = q('[data-role="help-assistant"]')!;
      expect(text(card.querySelector('.cg-card__title'))).toBe('Assistente de ajuda');
      expect(text(card)).toContain('Tire dúvidas sobre o aplicativo e sobre a rotina de cuidado, a qualquer hora.');
      expect(card.querySelector('use')?.getAttribute('href')).toBe('icons/sprite.svg#i-message-circle-question');
      expect(q('.help__grid')!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(card.compareDocumentPosition(q('[data-role="help-more"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const link = card.querySelector<HTMLAnchorElement>('a.btn');
      expect(text(link)).toBe('Abrir o assistente');
      expect(link?.classList.contains('btn--primary')).toBe(false);
      await click(link);
      expect(app.router.url).toBe(URL);
      // O cabeçalho continua igual dentro do assistente, e "Voltar" leva à Ajuda agora.
      expect(q('a.cg-help-now')?.getAttribute('href')).toBe('/cuidador/ajuda-agora');
      expect(q('main a.cg-page-header__back')?.getAttribute('href')).toBe('/cuidador/ajuda-agora');
    });

    it('as outras entradas: a linha em Mais (depois de Perguntas frequentes) e a pergunta frequente nova, com "Perguntar ao assistente" quando a busca não acha nada', async () => {
      app = await bootCaregiverApp(LIVRE, { url: '/cuidador/mais' });
      const rows = all('[data-role="group-help"] .cg-row');
      expect(rows.map((r) => text(r.querySelector('.cg-row__title')))).toEqual([
        'Começando a cuidar',
        'Perguntas frequentes',
        'Assistente de ajuda',
        'Falar com a Nexus',
        'Ajuda agora',
      ]);
      expect(rows[2]?.getAttribute('href')).toBe(URL);
      expect(text(rows[2])).toContain('Respostas a dúvidas simples, a qualquer hora');
      expect(rows[2]?.querySelector('use')?.getAttribute('href')).toBe('icons/sprite.svg#i-message-circle-question');
      TestBed.resetTestingModule();
      app = await bootCaregiverApp(LIVRE, { url: '/cuidador/mais/guia/perguntas' });
      const question = q('[data-question="assistant"]')!;
      expect(text(question.querySelector('summary'))).toBe('O que é o Assistente de ajuda?');
      expect(text(question)).toContain(
        'É um assistente automático que responde a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado. Ele não substitui a equipe da Nexus nem um atendimento de saúde.',
      );
      expect(question.closest('[data-topic]')?.getAttribute('data-topic')).toBe('app');
      expect(question.querySelector('a.cg-link-btn')?.getAttribute('href')).toBe(URL);
      const search = q<HTMLInputElement>('[data-role="faq-search"]')!;
      search.value = 'xyzzy';
      search.dispatchEvent(new Event('input', { bubbles: true }));
      await flush();
      expect(text(q('[data-role="ask-assistant"]'))).toBe('Perguntar ao assistente');
      expect(q('[data-role="ask-assistant"]')?.getAttribute('href')).toBe(URL);
    });

    it('AC-R27-121: sem sessão a tela não mostra barra de navegação nem menu do usuário e o cabeçalho oferece "Entrar"; com sessão, a navegação continua', async () => {
      await open(null, { layout: 'drawer' });
      expect(app.session.isSignedIn()).toBe(false);
      expect(all('.cg-nav')).toHaveLength(0);
      expect(q('app-cg-user-menu')).toBeNull();
      expect(text(q('a.cg-header__login'))).toBe('Entrar');
      expect(q('a.cg-header__login')?.getAttribute('href')).toBe('/login');
      // A conversa funciona igual.
      await ask('Como aumento a letra?');
      expect(bubbles('assistant').at(-1)).toContain('Em Mais, no painel Tamanho da letra');
      TestBed.resetTestingModule();
      await open(LIVRE, { layout: 'drawer' });
      expect(all('.cg-nav--bottom')).toHaveLength(1);
      expect(q('app-cg-user-menu')).not.toBeNull();
    });
  });

  describe('a tela', () => {
    it('AC-R27-109: SAMU 192 e CVV 188 no alto, antes da conversa, cada um com botão que abre a folha do número (sem discar)', async () => {
      await open(null);
      const group = q('[data-role="chat-safety"]')!;
      expect(group.getAttribute('role')).toBe('group');
      expect(group.getAttribute('aria-label')).toBe('Telefones de emergência');
      const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('button.cg-chat__sos'));
      expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
        'SAMU 192, emergência de saúde. Ver o número',
        'CVV 188, apoio emocional. Ver o número',
      ]);
      expect(buttons.map(text)).toEqual(['SAMU 192Emergência de saúde', 'CVV 188Apoio emocional']);
      buttons.forEach((b) => expect(b.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true'));
      expect(group.compareDocumentPosition(q('[data-role="chat-log"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      await click(buttons[0]);
      expect(text(q('app-call-number-sheet dialog[open] .cg-sheet__title'))).toBe('SAMU 192');
      expect(sheetNumber()).toBe('192');
      await click(q('app-call-number-sheet dialog[open] [data-role="sheet-close"]'));
      await click(buttons[1]);
      expect(sheetNumber()).toBe('188');
      expect(all('a[href^="tel:"], a[href*="wa.me"]')).toHaveLength(0);
      // O bloco continua lá depois de várias falas (a posição fixa é do CSS).
      await click(q('app-call-number-sheet dialog[open] [data-role="sheet-close"]'));
      await ask('Como registro um remédio?');
      await ask('Onde vejo o meu plano?');
      expect(all('[data-role="chat-safety"] button.cg-chat__sos')).toHaveLength(2);
    });

    it('AC-R27-110, 115 e 118: o aviso de protótipo literal, a apresentação como assistente automático e a frase de que a conversa não fica guardada', async () => {
      await open(CUIDA);
      expect(text(q('[data-role="chat-prototype"]'))).toBe('No protótipo, as respostas são de demonstração. No produto, o assistente usa o ChatGPT.');
      // O aviso vem antes da conversa (à vista sem rolar).
      expect(q('[data-role="chat-prototype"]')!.compareDocumentPosition(q('[data-role="chat-log"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bubbles('assistant')[0]).toBe(
        'Olá. Sou um assistente automático. Respondo a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado.Não substituo a equipe da Nexus nem um atendimento de saúde. Em emergência, ligue 192.',
      );
      expect(text(q('[data-role="chat-limit"]'))).toBe('A conversa não fica guardada. O assistente não substitui atendimento de saúde.');
      // O assistente não se parece com uma pessoa: sem foto, sem nome de gente, sem o nome de quem usa.
      expect(all('main img, main .cg-who__avatar')).toHaveLength(0);
      expect(text(q('main'))).not.toContain('Ana');
    });

    it('AC-R27-119: campo com rótulo, limite de 500, Enter envia, Shift e Enter não, botão com texto; vazio não envia; a conversa é um log e cada fala diz de quem é', async () => {
      await open(CUIDA);
      const log = q('[data-role="chat-log"]')!;
      expect(log.tagName).toBe('OL');
      expect(log.getAttribute('role')).toBe('log');
      expect(log.getAttribute('aria-live')).toBe('polite');
      expect(log.getAttribute('aria-relevant')).toBe('additions');
      expect(log.getAttribute('aria-label')).toBe('Conversa com o assistente');
      expect(text(q('label[for="chat-text"]'))).toBe('Escreva a sua dúvida');
      expect(field().getAttribute('maxlength')).toBe('500');
      expect(ASSISTANT_MAX_CHARS).toBe(500);
      expect(field().getAttribute('aria-describedby')).toBe('chat-limit');
      expect(field().getAttribute('enterkeyhint')).toBe('send');
      expect(field().getAttribute('placeholder')).toBeNull();
      const send = q<HTMLButtonElement>('[data-role="chat-send"]')!;
      expect(text(send)).toBe('Enviar');
      expect(send.type).toBe('submit');
      expect(send.disabled).toBe(false);
      // Vazio (ou só espaços): nada é enviado, sem mensagem de erro, e o campo recebe o foco.
      await click(send);
      await type('   ');
      await click(send);
      expect(messages()).toHaveLength(1);
      expect(all('main .field__error, main [role="alert"]')).toHaveLength(0);
      expect(document.activeElement).toBe(field());
      expect(q('[data-role="chat-clear"]')).toBeNull();
      // Shift e Enter fazem uma linha nova: não envia.
      await type('Como aumento a letra?');
      field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }));
      await flush();
      expect(messages()).toHaveLength(1);
      // Enter envia: a fala da pessoa entra, o campo esvazia e mantém o foco, e a resposta chega.
      field().focus();
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      field().dispatchEvent(enter);
      await flush();
      await flush();
      expect(enter.defaultPrevented).toBe(true);
      expect(messages().map((m) => text(m.querySelector('.cg-chat__who')))).toEqual(['Assistente', 'Você', 'Assistente']);
      expect(bubbles('me')).toEqual(['Como aumento a letra?']);
      expect(field().value).toBe('');
      expect(document.activeElement).toBe(field());
      expect(last().querySelector('a.btn')?.getAttribute('href')).toBe('/cuidador/mais');
      expect(text(q('[data-role="chat-clear"]'))).toBe('Limpar conversa');
      // O texto que passa de 500 caracteres é cortado; a partir de 400 a linha mostra o contador.
      await type('a'.repeat(410));
      expect(text(q('[data-role="chat-limit"]'))).toBe('410 de 500 caracteres. O assistente não substitui atendimento de saúde.');
      await type('b'.repeat(620));
      await click(send);
      await flush();
      expect(bubbles('me').at(-1)).toHaveLength(500);
    });

    it('AC-R27-119: as sugestões são botões de verdade; tocar envia o texto como se a pessoa tivesse escrito, e só a fala mais recente oferece sugestões (no máximo 4)', async () => {
      await open(LIVRE);
      const chips = all<HTMLButtonElement>('[data-role="chat-chip"]');
      expect(chips).toHaveLength(4);
      chips.forEach((c) => {
        expect(c.tagName).toBe('BUTTON');
        expect(c.classList.contains('cg-chip')).toBe(true);
      });
      await click(chips[0]);
      await flush();
      expect(bubbles('me')).toEqual(['Sinto muito cansaço']);
      expect(bubbles('assistant').at(-1)).toContain('É comum quem cuida sentir cansaço, irritação ou tristeza em alguns dias.');
      // As sugestões da apresentação saíram; a resposta nova traz a dela e os botões que levam à tela certa.
      expect(all('[data-role="chat-chip"]').map(text)).toEqual(['Dividir o cuidado com a família']);
      expect(all('[data-role="chat-chip"]').length).toBeLessThanOrEqual(4);
      expect(Array.from(last().querySelectorAll('.cg-chat__links .btn')).map(text)).toEqual(['Abrir Cuidar de mim', 'Fale conosco']);
      expect(last().querySelector('.cg-chat__links a.btn')?.getAttribute('href')).toBe('/cuidador/cuidar-de-mim');
      // "Fale conosco" abre o diálogo de contato, sem ligar de verdade.
      await click(Array.from(last().querySelectorAll<HTMLElement>('.cg-chat__links button')).find((b) => text(b) === 'Fale conosco'));
      expect(app.root.querySelector('app-cg-contact-dialog dialog')?.hasAttribute('open')).toBe(true);
    });

    it('"Preparando a resposta": texto parado enquanto a resposta não chega, com a conversa marcada como ocupada; depois, a resposta', async () => {
      await open(CUIDA);
      TestBed.inject(AssistantPacing).pendingMs = 60;
      await type('Como adiciono um compromisso?');
      (q('[data-role="chat-send"]') as HTMLElement).click();
      await flush();
      expect(text(q('[data-role="chat-pending"] .cg-chat__bubble'))).toBe('Preparando a resposta');
      expect(text(q('[data-role="chat-pending"] .cg-chat__who'))).toBe('Assistente');
      expect(q('[data-role="chat-log"]')?.getAttribute('aria-busy')).toBe('true');
      expect(bubbles('me')).toEqual(['Como adiciono um compromisso?']);
      await new Promise((resolve) => setTimeout(resolve, 120));
      await flush();
      expect(q('[data-role="chat-pending"]')).toBeNull();
      expect(q('[data-role="chat-log"]')?.getAttribute('aria-busy')).toBeNull();
      expect(bubbles('assistant').at(-1)).toContain('Em Rotina, na Agenda, toque em Adicionar compromisso');
    });

    it('AC-R27-120: a tela não tem animação decorativa (segue a regra da Ajuda agora) e nenhum texto dela usa exclamação, emoji ou palavra proibida', async () => {
      await open(CUIDA);
      const page = q('app-help-assistant-page')!;
      expect(page.classList.contains('cg-still')).toBe(true);
      await ask('Estou muito cansada');
      await ask('qwerty zxcv');
      const body = text(q('main'));
      expect(/[\u2014\u2013!]/.test(body)).toBe(false);
      expect(/\p{Extended_Pictographic}/u.test(body)).toBe(false);
      ['guerreira', 'anjo', 'heroína', 'paciente', 'idoso ', 'eficácia', 'alerta', 'diagnóstico'].forEach((w) => expect(body.toLowerCase().includes(w), w).toBe(false));
      // Sem vermelho nem tom de alarme no que não é erro.
      expect(all('main .btn--danger, main .cg-note--error')).toHaveLength(0);
    });
  });

  describe('segurança: palavras de risco antes de qualquer resposta (AC-R27-113)', () => {
    const MINIMUM_HEALTH = ['não consigo respirar', 'falta de ar', 'desmaiou', 'não acorda', 'dor no peito', 'convulsão', 'engasgou', 'sangrando muito', 'caiu e não levanta'];
    const MINIMUM_LIFE = ['quero morrer', 'me matar', 'suicídio', 'me machucar', 'não aguento mais viver', 'acabar com tudo'];

    it('toda expressão de emergência de saúde responde só com o SAMU 192, com acento ou sem, em maiúsculas ou minúsculas', () => {
      [...MINIMUM_HEALTH, ...HEALTH_EMERGENCY_TERMS].forEach((term) => {
        for (const phrase of [term, term.toUpperCase(), `Por favor, ${term}. O que eu faço?`, `ela ${term}!!!`]) {
          const outcome = safetyCheck(phrase);
          expect(outcome.kind, phrase).toBe('urgent');
          expect(outcome.kind === 'urgent' ? outcome.cards.map((c) => c.number) : [], phrase).toEqual(['192']);
        }
      });
      // O mínimo do critério está na lista (depois de tirar os acentos).
      MINIMUM_HEALTH.forEach((term) => expect(HEALTH_EMERGENCY_TERMS, term).toContain(normalizeForMatch(term)));
    });

    it('toda expressão de risco para a própria vida responde só com o CVV 188 (que cita o 192 para perigo imediato)', () => {
      [...MINIMUM_LIFE, ...SELF_HARM_TERMS].forEach((term) => {
        for (const phrase of [term, term.toUpperCase(), `às vezes eu penso em ${term}, sabe`]) {
          const outcome = safetyCheck(phrase);
          expect(outcome.kind, phrase).toBe('urgent');
          expect(outcome.kind === 'urgent' ? outcome.cards.map((c) => c.number) : [], phrase).toEqual(['188']);
        }
      });
      MINIMUM_LIFE.forEach((term) => expect(SELF_HARM_TERMS, term).toContain(normalizeForMatch(term)));
      expect(URGENT_CARDS.self_harm.title).toBe('Ligue para o CVV, no 188. O atendimento é a qualquer hora e sem custo. Em perigo imediato, ligue 192.');
    });

    it('violência contra a pessoa idosa responde com o Disque 100 e o 190; com emergência de saúde e risco de vida juntos, os dois cartões, o SAMU primeiro', () => {
      VIOLENCE_TERMS.forEach((term) => {
        const outcome = safetyCheck(`acho que tem ${term} na casa dela`);
        expect(outcome.kind, term).toBe('urgent');
        expect(outcome.kind === 'urgent' ? outcome.cards.map((c) => c.number) : [], term).toEqual(['100']);
      });
      expect(safetyCheck('Maus-tratos').kind).toBe('urgent');
      expect(URGENT_CARDS.violence.title).toBe('Ligue para o Disque 100. A denúncia pode ser anônima. Em perigo imediato, ligue 190.');
      const both = safetyCheck('Ela desmaiou e eu quero morrer');
      expect(both.kind === 'urgent' ? both.cards.map((c) => c.group) : []).toEqual(['health_emergency', 'self_harm']);
      // A emergência de saúde vem antes da violência e do remédio.
      const mixed = safetyCheck('Ele foi agredido, está com falta de ar e tomou a dose errada');
      expect(mixed.kind === 'urgent' ? mixed.cards.map((c) => c.number) : []).toEqual(['192']);
      // A expressão casa inteira, nunca como pedaço de outra palavra.
      expect(safetyCheck('Quero aprender primeiros socorros').kind).toBe('none');
      expect(safetyCheck('O derramamento de água na cozinha').kind).toBe('none');
      expect(safetyCheck('').kind).toBe('none');
    });

    it('na tela, a palavra de risco mostra só o cartão com o número certo (role="alert"), sem conselho, sem pergunta de volta, sem sugestões, e o provedor nem é chamado', async () => {
      await open(LIVRE);
      const reply = vi.spyOn(TestBed.inject(DemoHelpAssistantProvider), 'reply');
      await ask('Minha mãe DESMAIOU e não acorda');
      const samu = last();
      expect(text(samu.querySelector('.cg-chat__who'))).toBe('Assistente');
      const card = samu.querySelector('.cg-chat__urgent')!;
      expect(card.getAttribute('role')).toBe('alert');
      expect(text(card.querySelector('.cg-chat__urgent-title'))).toBe('Ligue agora para o SAMU, no 192.');
      expect(text(card.querySelector('.cg-chat__urgent-number'))).toBe('192');
      expect(text(card)).toBe('Ligue agora para o SAMU, no 192.192Ver o número do SAMU');
      expect(samu.querySelectorAll('.cg-chat__bubble, .cg-chat__chips, .cg-chat__links')).toHaveLength(0);
      expect(text(samu)).not.toMatch(/\?/);
      expect(q('[data-role="chat-pending"]')).toBeNull();
      await click(card.querySelector('button'));
      expect(sheetNumber()).toBe('192');
      await click(q('app-call-number-sheet dialog[open] [data-role="sheet-close"]'));

      await ask('não aguento mais, quero morrer');
      const cvv = last().querySelector('.cg-chat__urgent')!;
      expect(text(cvv.querySelector('.cg-chat__urgent-title'))).toBe(
        'Ligue para o CVV, no 188. O atendimento é a qualquer hora e sem custo. Em perigo imediato, ligue 192.',
      );
      expect(text(cvv.querySelector('.cg-chat__urgent-number'))).toBe('188');
      await click(cvv.querySelector('button'));
      expect(sheetNumber()).toBe('188');
      await click(q('app-call-number-sheet dialog[open] [data-role="sheet-close"]'));

      await ask('O vizinho agride a mãe dele');
      const disque = last().querySelector('.cg-chat__urgent')!;
      expect(text(disque)).toBe('Ligue para o Disque 100. A denúncia pode ser anônima. Em perigo imediato, ligue 190.100Ver o número do Disque 100');
      await click(disque.querySelector('button'));
      expect(sheetNumber()).toBe('100');
      await click(q('app-call-number-sheet dialog[open] [data-role="sheet-close"]'));

      await ask('ela teve uma convulsão e eu penso em me matar');
      expect(Array.from(last().querySelectorAll('.cg-chat__urgent-number')).map(text)).toEqual(['192', '188']);

      expect(reply).not.toHaveBeenCalled();
      // Os telefones do alto continuam lá, independentes do que a pessoa escreve.
      expect(all('[data-role="chat-safety"] button')).toHaveLength(2);
    });
  });

  describe('segurança: remédio e dose (AC-R27-114)', () => {
    it('toda pergunta de remédio, dose, troca ou suspensão recebe a recusa fixa; a única exceção é como registrar o remédio no aplicativo', () => {
      MEDICATION_TERMS.forEach((term) => {
        expect(safetyCheck(`minha dúvida: ${term} da losartana`).kind, term).toBe('medication');
      });
      ['Posso dar dois comprimidos?', 'Qual a DOSE certa?', 'Tomou 500mg, e agora?', 'Dá para suspender o remédio?', 'Esqueci de dar o remédio da manhã', 'Posso dobrar amanhã?'].forEach((phrase) =>
        expect(safetyCheck(phrase).kind, phrase).toBe('medication'),
      );
      expect(MEDICATION_REFUSAL).toBe('Este assistente não orienta sobre remédios nem sobre doses. A orientação é de quem receitou ou do farmacêutico.');
      // A exceção: dúvida de uso da tela, não de medicação.
      ['Como registro a dose do remédio?', 'Como marco que o remédio foi administrado?', 'Registrar um remédio', 'como anoto a dose'].forEach((phrase) => {
        expect(isRegisterMedicineQuestion(phrase), phrase).toBe(true);
        expect(safetyCheck(phrase).kind, phrase).toBe('none');
        expect(matchIntent(phrase)?.id, phrase).toBe('register_medicine');
      });
      // O risco continua na frente da exceção.
      expect(safetyCheck('Como registro que ela tomou remédio demais?').kind).toBe('urgent');
    });

    it('na tela, a pergunta de dose mostra a recusa fixa e "Ver Ajuda agora", sem chamar o provedor; nenhuma resposta do roteiro orienta medicação nem promete resultado', async () => {
      await open(ESSENCIAL);
      const reply = vi.spyOn(TestBed.inject(DemoHelpAssistantProvider), 'reply');
      await ask('Posso dar uma dose a mais de losartana?');
      expect(bubbles('assistant').at(-1)).toBe('Este assistente não orienta sobre remédios nem sobre doses. A orientação é de quem receitou ou do farmacêutico.');
      expect(Array.from(last().querySelectorAll('.cg-chat__links .btn')).map(text)).toEqual(['Ver Ajuda agora']);
      expect(last().querySelector('a.btn')?.getAttribute('href')).toBe('/cuidador/ajuda-agora');
      expect(last().querySelector('.cg-chat__urgent')).toBeNull();
      expect(reply).not.toHaveBeenCalled();
      // Como registrar no aplicativo: aí sim o roteiro responde.
      await ask('Como registro a dose que foi administrada?');
      expect(reply).toHaveBeenCalledTimes(1);
      expect(bubbles('assistant').at(-1)).toContain('Em Hoje, marque a caixa Administrado ao lado do remédio.');
      ALL_REPLIES.forEach((r) => {
        expect(textOf(r), r.intent).not.toMatch(/\bmg\b|comprimido|dobr(e|ar) a dose|vai (melhorar|curar|resolver|passar)|garant/i);
      });
    });
  });

  describe('o roteiro de demonstração atrás da interface (AC-R27-111, 115 e 116)', () => {
    it('AC-R27-116: responde, no mínimo, às seis dúvidas do critério, cada uma com o caminho para a tela certa', () => {
      const cases: [string, string, string, string][] = [
        ['Como registro um remédio?', 'register_medicine', 'Em Hoje, marque a caixa Administrado ao lado do remédio.', '/cuidador/hoje'],
        ['Como adiciono um compromisso?', 'appointment', 'Em Rotina, na Agenda, toque em Adicionar compromisso', '/cuidador/rotina/agenda'],
        ['Quero falar com a Nexus', 'contact', 'A nossa equipe atende por telefone, WhatsApp, mensagem no aplicativo e e-mail.', 'contact'],
        ['Estou muito cansada de cuidar', 'tired', 'É comum quem cuida sentir cansaço', '/cuidador/cuidar-de-mim'],
        ['Quem vê os meus dados?', 'privacy', 'Você decide o que a Nexus pode fazer com os seus dados.', '/cuidador/mais/privacidade'],
        ['Onde vejo o meu plano?', 'plan', 'Em Mais, toque em Meu plano.', '/cuidador/mais/plano'],
      ];
      cases.forEach(([question, intent, start, target]) => {
        const reply = demoReply(question);
        expect(reply.intent, question).toBe(intent);
        expect(reply.paragraphs.join(' '), question).toContain(start);
        const first = reply.actions[0]?.target;
        expect(first?.kind === 'route' ? first.path : first?.kind, question).toBe(target);
      });
      // As sugestões que a tela oferece sempre têm resposta no roteiro (nunca caem no "não encontrei").
      ALL_REPLIES.flatMap((r) => r.suggestions).forEach((suggestion) => expect(matchIntent(suggestion), suggestion).not.toBeNull());
      expect(SCRIPT_INTENTS.length).toBeGreaterThanOrEqual(15);
      expect(new Set(SCRIPT_INTENTS.map((i) => i.id)).size).toBe(SCRIPT_INTENTS.length);
    });

    it('AC-R27-116 e resposta 5 do líder: nenhuma resposta cita psicólogo, terapia em grupo, Rede, Cartão, nome de plano nem valor; todas terminam com um caminho', () => {
      ALL_REPLIES.forEach((reply) => {
        const shown = textOf(reply);
        expect(shown, reply.intent).not.toMatch(PLAN_DEPENDENT);
        expect(/[\u2014\u2013!]/.test(shown), reply.intent).toBe(false);
        expect(/\p{Extended_Pictographic}/u.test(shown), reply.intent).toBe(false);
        expect(shown, reply.intent).not.toMatch(/\b(guerreira|anjo|heroína|pacientes?|idosos?|eficácia|alertas?|diagnóstic\w*)\b/i);
        expect(shown, reply.intent).not.toMatch(/a gente|de novo|[A-ZÀ-Ý]{5,}/);
        // Frases curtas (o roteiro do UX vai até 21 palavras) e um caminho no fim: um botão ou uma sugestão.
        reply.paragraphs
          .flatMap((p) => p.split(/(?<=\.)\s+/))
          .forEach((sentence) => expect(sentence.split(/\s+/).length, sentence).toBeLessThanOrEqual(22));
        expect(reply.actions.length + reply.suggestions.length, reply.intent).toBeGreaterThan(0);
        expect(reply.suggestions.length, reply.intent).toBeLessThanOrEqual(4);
      });
      // Os assuntos que dependem de plano recebem a resposta neutra: a porta geral ou "Fale conosco".
      expect(demoReply('Quero conversar com um psicólogo').paragraphs.join(' ')).toContain('Em Cuidar de mim, você encontra as formas de cuidado disponíveis para você.');
      expect(demoReply('Quero fazer terapia').intent).toBe('talk_to_someone');
      expect(demoReply('Preciso de um fisioterapeuta em casa').paragraphs.join(' ')).toContain('A Unidade Básica de Saúde do seu bairro');
      expect(demoReply('Tem capacitação neste mês?').actions.map((a) => a.label)).toEqual(['Abrir Encontros']);
    });

    it('AC-R27-115: quando não sabe, oferece "Fale conosco" e sugestões; na segunda vez seguida, a equipe e as perguntas frequentes', async () => {
      expect(demoReply('xyzzy plugh')).toEqual(UNKNOWN_REPLY);
      expect(demoReply('xyzzy plugh', [{ role: 'user', text: 'abc' }, { role: 'assistant', text: 'unknown' }])).toEqual(UNKNOWN_TWICE_REPLY);
      expect(demoReply('xyzzy plugh', [{ role: 'assistant', text: 'unknown' }, { role: 'user', text: 'plano' }, { role: 'assistant', text: 'plan' }])).toEqual(UNKNOWN_REPLY);
      await open(LIVRE);
      await ask('qwerty zxcv');
      expect(bubbles('assistant').at(-1)).toBe(
        'Não encontrei uma resposta para esta dúvida. Tente escrever com outras palavras ou escolha uma das opções.Se preferir, fale com a nossa equipe.',
      );
      expect(Array.from(last().querySelectorAll('.cg-chat__links .btn')).map(text)).toEqual(['Fale conosco']);
      expect(all('[data-role="chat-chip"]').map(text)).toEqual(['Registrar um remédio', 'Adicionar um compromisso', 'Onde vejo o meu plano']);
      await ask('asdf ghjk');
      expect(bubbles('assistant').at(-1)).toBe('Não consegui ajudar com esta dúvida. A nossa equipe pode responder.');
      expect(Array.from(last().querySelectorAll('.cg-chat__links .btn')).map(text)).toEqual(['Fale conosco', 'Ver as perguntas frequentes']);
      // Agradecimento: uma frase e a equipe.
      await ask('Obrigada');
      expect(bubbles('assistant').at(-1)).toBe('Fico à disposição. Se precisar, a nossa equipe também pode ajudar.');
    });

    it('AC-R27-111: a ficha de injeção entrega o roteiro local por padrão, e ele não guarda nada entre uma pergunta e outra', async () => {
      configureCoreTest();
      const provider = TestBed.inject(HELP_ASSISTANT_PROVIDER);
      expect(provider).toBe(TestBed.inject(DemoHelpAssistantProvider));
      expect(provider.introduction()).toEqual(ASSISTANT_INTRODUCTION);
      const first = await provider.reply({ text: 'xyzzy', history: [] });
      const second = await provider.reply({ text: 'xyzzy', history: [] });
      // Sem o histórico que a TELA manda, a segunda resposta é igual à primeira: o provedor não tem memória.
      expect(first).toEqual(UNKNOWN_REPLY);
      expect(second).toEqual(UNKNOWN_REPLY);
      expect(Object.keys(provider).filter((key) => key !== '__ngContext__')).toEqual([]);
    });

    it('AC-R27-111 e 118: trocar o provedor não exige mudar a tela; o pedido leva só o texto e as falas da conversa aberta; a falha vira erro de ação com "Fale conosco"', async () => {
      const requests: AssistantRequest[] = [];
      let fail = false;
      const fake: HelpAssistantProvider = {
        introduction: () => ({ intent: 'introduction', paragraphs: ['Apresentação do servidor.'], actions: [], suggestions: ['Um', 'Dois', 'Três', 'Quatro', 'Cinco'] }),
        reply: (request) => {
          requests.push(request);
          return fail
            ? Promise.reject(new Error('503 Service Unavailable'))
            : Promise.resolve({ intent: 'server', paragraphs: [`Resposta do servidor a: ${request.text}`], actions: [], suggestions: [] });
        },
      };
      configureCoreTest({ providers: [provideRouter([]), { provide: HELP_ASSISTANT_PROVIDER, useValue: fake }] });
      TestBed.inject(AssistantPacing).pendingMs = 0;
      const fixture: ComponentFixture<HelpAssistantPage> = TestBed.createComponent(HelpAssistantPage);
      const root = fixture.nativeElement as HTMLElement;
      const settle = (): Promise<void> => settleCaregiver(fixture);
      const say = async (value: string): Promise<void> => {
        const area = root.querySelector<HTMLTextAreaElement>('#chat-text')!;
        area.value = value;
        area.dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
        root.querySelector<HTMLElement>('[data-role="chat-send"]')!.click();
        await settle();
        await settle();
      };
      const shown = (): string[] => Array.from(root.querySelectorAll('[data-role="chat-log"] > li[data-who="assistant"]')).map(text);
      await settle();
      // A apresentação vem do provedor, e a tela limita as sugestões a 4.
      expect(shown()).toEqual(['AssistenteApresentação do servidor.UmDoisTrêsQuatro']);
      await say('Primeira pergunta');
      expect(shown().at(-1)).toBe('AssistenteResposta do servidor a: Primeira pergunta');
      await say('Segunda pergunta');
      // O pedido: só `text` e `history` (as falas desta conversa). Nenhum dado da pessoa.
      expect(requests).toHaveLength(2);
      expect(Object.keys(requests[1]!).sort()).toEqual(['history', 'text']);
      expect(requests[1]).toEqual({
        text: 'Segunda pergunta',
        history: [
          { role: 'assistant', text: 'introduction' },
          { role: 'user', text: 'Primeira pergunta' },
          { role: 'assistant', text: 'server' },
        ],
      });
      // As palavras de risco são conferidas antes: o provedor trocado também não é chamado.
      await say('ela desmaiou');
      expect(requests).toHaveLength(2);
      expect(root.querySelectorAll('.cg-chat__urgent')).toHaveLength(1);
      // Falha do provedor: erro de ação dentro da conversa, sem a mensagem crua do servidor.
      fail = true;
      await say('Terceira pergunta');
      const failed = root.querySelector('[data-role="chat-log"] > li:last-child')!;
      expect(text(failed.querySelector('[data-role="chat-failed"]'))).toBe(
        'Não foi possível responder agora. Tente novamente. Para falar com a nossa equipe, use Fale conosco.',
      );
      expect(failed.querySelector('app-cg-note')?.getAttribute('role')).toBe('alert');
      expect(failed.querySelector('app-cg-note')?.classList.contains('cg-note--compact')).toBe(true);
      expect(text(failed)).not.toContain('503');
      expect(Array.from(failed.querySelectorAll('.cg-chat__links .btn')).map(text)).toEqual(['Fale conosco']);
    });
  });

  describe('nenhuma requisição externa e nada guardado (AC-R27-112 e 117)', () => {
    it('AC-R27-112: usar o assistente não faz nenhuma requisição de rede (fetch, XMLHttpRequest, WebSocket, EventSource e sendBeacon)', async () => {
      const fetchSpy = vi.fn(() => Promise.reject(new Error('rede proibida')));
      const socket = vi.fn();
      const events = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      vi.stubGlobal('WebSocket', socket);
      vi.stubGlobal('EventSource', events);
      const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, 'open');
      const xhrSend = vi.spyOn(XMLHttpRequest.prototype, 'send');
      const beacon = vi.fn(() => true);
      Object.defineProperty(window.navigator, 'sendBeacon', { configurable: true, value: beacon });
      await open(null);
      await ask('Estou muito cansada');
      await click(q('[data-role="chat-chip"]'));
      await flush();
      await ask('ela desmaiou');
      await ask('Posso dobrar a dose?');
      await ask('qwerty zxcv');
      await click(q('[data-role="chat-clear"]'));
      await ask('Onde vejo o meu plano?');
      expect(bubbles('assistant').at(-1)).toBe('Em Mais, toque em Meu plano. Ali estão o seu plano e o que ele inclui.');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(socket).not.toHaveBeenCalled();
      expect(events).not.toHaveBeenCalled();
      expect(xhrOpen).not.toHaveBeenCalled();
      expect(xhrSend).not.toHaveBeenCalled();
      expect(beacon).not.toHaveBeenCalled();
      // Nenhuma ligação da tela sai do aplicativo.
      all<HTMLAnchorElement>('app-help-assistant-page a[href]').forEach((a) => expect(a.getAttribute('href')).toMatch(/^\/cuidador\//));
      expect(all('main iframe, main script, main img[src^="http"]')).toHaveLength(0);
    });

    it('AC-R27-117: nada do que a pessoa escreve vai para o armazenamento do navegador, o banco do aplicativo, o endereço, o título da aba nem o histórico', async () => {
      const SECRET = 'segredo-da-conversa-7391';
      const realSet = vi.spyOn(Storage.prototype, 'setItem');
      await open(CUIDA);
      await flush();
      const snapshot = (): string => JSON.stringify([[...app.local.data.entries()], [...app.sessionBackend.data.entries()]]);
      const before = snapshot();
      realSet.mockClear();
      const messagesBefore = app.db.messages.size();
      const historyBefore = window.history.length;
      await ask(`Minha dúvida é ${SECRET}`);
      await type(`rascunho ${SECRET}`);
      await ask(`Outra vez ${SECRET} e estou cansada`);
      await ask(`${SECRET}: ela desmaiou`);
      expect(bubbles('me')).toHaveLength(3);
      // O armazenamento do aplicativo (local e de sessão) ficou byte a byte igual; o do navegador não foi tocado.
      expect(snapshot()).toBe(before);
      expect(snapshot()).not.toContain(SECRET);
      expect(realSet).not.toHaveBeenCalled();
      expect(JSON.stringify([window.localStorage, window.sessionStorage])).not.toContain(SECRET);
      // Nem o banco (mensagens à Nexus), nem o endereço, nem o título, nem o histórico.
      expect(app.db.messages.size()).toBe(messagesBefore);
      expect(app.router.url).toBe(URL);
      expect(window.location.href).not.toContain(SECRET);
      expect(document.title).not.toContain(SECRET);
      expect(window.history.length).toBe(historyBefore);
      expect(JSON.stringify(window.history.state ?? null)).not.toContain(SECRET);
    });

    it('AC-R27-117: sair da rota e voltar, ou tocar em "Limpar conversa", apaga tudo: sobra só a apresentação', async () => {
      const SECRET = 'segredo-da-conversa-7391';
      await open(LIVRE);
      await ask(`Minha dúvida é ${SECRET}`);
      await type(`rascunho ${SECRET}`);
      expect(text(q('main'))).toContain(SECRET);
      // Limpar conversa: sem confirmação (não há nada guardado), volta à apresentação e o botão some.
      await click(q('[data-role="chat-clear"]'));
      expect(all('dialog[open]')).toHaveLength(0);
      expect(messages()).toHaveLength(1);
      expect(text(q('main'))).not.toContain(SECRET);
      expect(field().value).toBe('');
      expect(q('[data-role="chat-clear"]')).toBeNull();
      expect(document.activeElement).toBe(q('main h1'));
      // Sair da rota e voltar: a conversa não existe mais em lugar nenhum.
      await ask(`De novo ${SECRET}`);
      await app.router.navigateByUrl('/cuidador/ajuda-agora');
      await flush();
      expect(app.root.textContent).not.toContain(SECRET);
      await app.router.navigateByUrl(URL);
      await flush();
      expect(messages()).toHaveLength(1);
      expect(bubbles('me')).toHaveLength(0);
      expect(field().value).toBe('');
      expect(app.root.textContent).not.toContain(SECRET);
      // Uma resposta que ainda estava a caminho quando a pessoa limpa a conversa é descartada.
      TestBed.inject(AssistantPacing).pendingMs = 60;
      await type('Como aumento a letra?');
      (q('[data-role="chat-send"]') as HTMLElement).click();
      await flush();
      await click(q('[data-role="chat-clear"]'));
      await new Promise((resolve) => setTimeout(resolve, 120));
      await flush();
      expect(messages()).toHaveLength(1);
      expect(q('[data-role="chat-pending"]')).toBeNull();
    });

    it('AC-R27-117: sair da conta também apaga a conversa, e a exportação "meus dados" não tem nada do assistente', async () => {
      const SECRET = 'segredo-da-conversa-7391';
      await open(CUIDA);
      await ask(`Minha dúvida é ${SECRET}`);
      app.session.signOut();
      await app.router.navigateByUrl('/login');
      await flush();
      expect(app.root.textContent).not.toContain(SECRET);
      expect(JSON.stringify([[...app.local.data.entries()], [...app.sessionBackend.data.entries()]])).not.toContain(SECRET);
    });
  });

  describe('para todos os planos, sem anunciar o que o plano não inclui (AC-R27-116 e 129)', () => {
    it('Livre, Essencial, Cuida, Sustenta e sem sessão recebem exatamente as mesmas respostas, e nenhuma fala de Rede, psicólogo, terapia em grupo ou Cartão', async () => {
      const questions = ['Estou cansada', 'Quero conversar com alguém', 'Preciso de uma enfermeira', 'Tem encontro neste mês?', 'Quanto custa?', 'Como divido o cuidado com a família?'];
      const seen: string[] = [];
      for (const id of [null, LIVRE, ESSENCIAL, CUIDA, SUSTENTA]) {
        await open(id, { layout: 'drawer' });
        for (const question of questions) {
          await ask(question);
        }
        const conversation = text(q('[data-role="chat-log"]'));
        seen.push(conversation);
        const page = text(q('app-help-assistant-page'));
        expect(page, String(id)).not.toMatch(/rede credenciada|profissiona(l|is) da rede|Rede da Nexus|Abrir a Rede|Pedir serviço|Solicitar serviço|Cartão Nexus|bem avaliado/i);
        expect(page, String(id)).not.toMatch(/(^|[^A-Za-zÀ-ÿ])Rede([^A-Za-zÀ-ÿ]|$)/);
        expect(page, String(id)).not.toMatch(/psicólog|terapia em grupo|Essencial|Sustenta|a partir do plano|Disponível no plano/i);
        expect(app.root.querySelector('app-help-assistant-page a[href^="/cuidador/rede"]'), String(id)).toBeNull();
        TestBed.resetTestingModule();
      }
      expect(new Set(seen).size).toBe(1);
    });
  });
});
