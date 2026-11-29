import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injectable,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '@shared/ui';
import { PageChromeService } from '@layout/state/page-chrome.service';
import { ContactDialogService } from '../../state/contact-dialog.service';
import { CgNoteComponent } from '../../ui/cg-note.component';
import { CgPageHeaderComponent } from '../../ui/cg-page-header.component';
import { MEDICATION_REFUSAL, UrgentCard, safetyCheck } from '../state/assistant-safety';
import { AssistantAction, AssistantReply, AssistantTurn, HELP_ASSISTANT_PROVIDER } from '../state/help-assistant';
import { HELP_NUMBERS, HelpNumber, HelpNumberKey } from '../state/help-numbers';
import { CallNumberSheetComponent } from '../ui/call-number-sheet.component';

/** O limite de uma mensagem (AC-R27-119). */
export const ASSISTANT_MAX_CHARS = 500;
/** A partir daqui a linha sob o campo mostra o contador. */
const COUNTER_FROM = 400;

/** O texto literal do líder (AC-R27-110): fica à vista, sem rolar. */
export const ASSISTANT_PROTOTYPE_NOTICE = 'No protótipo, as respostas são de demonstração. No produto, o assistente usa o ChatGPT.';
export const ASSISTANT_KEPT_NOTICE = 'A conversa não fica guardada.';
export const ASSISTANT_NOT_HEALTH_NOTICE = 'O assistente não substitui atendimento de saúde.';
/** Falha do provedor (só no produto): erro de ação dentro da conversa (docs/22-rodada-ux.md, H.5, item 10). */
export const ASSISTANT_FAILED = 'Não foi possível responder agora. Tente novamente. Para falar com a nossa equipe, use Fale conosco.';

/**
 * Quanto tempo o texto "Preparando a resposta" fica na tela antes da resposta (de 400 a 700 ms, UX H.3). É texto parado,
 * sem pontos que se mexem. Fica em um serviço só para o teste poder zerar a espera.
 */
@Injectable({ providedIn: 'root' })
export class AssistantPacing {
  pendingMs = 500;
}

/** Uma fala na tela. Vive só na memória deste componente: nada é guardado (AC-R27-117). */
interface ChatMessage {
  id: number;
  who: 'assistant' | 'me';
  /** O que o provedor recebe de volta no histórico: o texto da pessoa ou a intenção atendida. */
  turn: string;
  paragraphs: readonly string[];
  /** Os cartões de risco: quando existem, são a resposta inteira. */
  cards: readonly UrgentCard[];
  actions: readonly AssistantAction[];
  suggestions: readonly string[];
  /** A fala é o erro de ação (o provedor falhou). */
  failed: boolean;
}

type MessagePart = Partial<Omit<ChatMessage, 'id'>> & Pick<ChatMessage, 'who' | 'turn'>;

/**
 * Assistente de ajuda (rodada de 27/11/2026, ponto 10; docs/22-rodada-ux.md, seção H; AC-R27-107 a 121). Uma conversa
 * simples, disponível para TODOS os planos e também sem sessão aberta (a rota é filha de Ajuda agora, que abre sem sessão
 * e sem consentimento).
 *
 * - **SAMU 192 e CVV 188 fixos no alto**, sempre à vista enquanto a conversa rola: a lista de palavras de risco sempre
 *   terá furo. O toque abre a folha do número (não disca sozinho).
 * - **Palavras de risco** são conferidas aqui, no navegador, ANTES de qualquer resposta (`safetyCheck`): com risco, a
 *   resposta é só o cartão com o número certo, sem conselho, e o provedor nem é chamado. Remédio e dose recebem a recusa
 *   fixa (RN-ATD-11).
 * - **As respostas vêm da interface `HelpAssistantProvider`**. No protótipo o provedor é o roteiro local de demonstração,
 *   sem nenhuma requisição de rede, e a tela diz isso com todas as letras. Trocar o provedor não muda esta tela.
 * - **Nada fica guardado**: a conversa vive só na memória deste componente. Sair da rota, recarregar, fechar a aba ou sair
 *   da conta apaga tudo. Nada vai para o armazenamento do navegador, o banco do aplicativo, o endereço, o título da aba
 *   nem o histórico. "Limpar conversa" apaga tudo na hora, sem confirmação.
 * - **O assistente não lê dado nenhum da pessoa** (nem nome, nem plano, nem remédios, nem agenda): as respostas são as
 *   mesmas para todos e não citam recurso que depende de plano.
 * - Sem animação (regra da Ajuda agora): nem entrada em cascata, nem pontos de digitação, nem rolagem suave.
 *
 * O desenho está em `src/styles/caregiver/_assistant.scss`.
 */
@Component({
  selector: 'app-help-assistant-page',
  imports: [RouterLink, IconComponent, CgNoteComponent, CgPageHeaderComponent, CallNumberSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sem animação nesta tela: o `cg-still` desliga a entrada em cascata das outras telas.
  host: { class: 'cg-still cg-chat-host' },
  template: `
    <app-cg-page-header title="Assistente de ajuda" backLink="/cuidador/ajuda-agora" backLabel="Ajuda agora" />

    <div class="cg-chat">
      @if (hasAsked()) {
        <div class="cg-chat__tools">
          <button type="button" class="cg-link-btn" data-role="chat-clear" (click)="clear()">
            <svg appIcon="trash-2" size="sm"></svg>Limpar conversa
          </button>
        </div>
      }

      <div class="cg-chat__safety" role="group" aria-label="Telefones de emergência" data-role="chat-safety">
        <button type="button" class="cg-chat__sos" aria-label="SAMU 192, emergência de saúde. Ver o número" data-number="samu" (click)="show('samu')">
          <svg appIcon="phone"></svg>
          <span class="cg-chat__sos-text"><strong>SAMU 192</strong><span class="cg-chat__sos-hint">Emergência de saúde</span></span>
        </button>
        <button type="button" class="cg-chat__sos" aria-label="CVV 188, apoio emocional. Ver o número" data-number="cvv" (click)="show('cvv')">
          <svg appIcon="phone"></svg>
          <span class="cg-chat__sos-text"><strong>CVV 188</strong><span class="cg-chat__sos-hint">Apoio emocional</span></span>
        </button>
      </div>

      <app-cg-note variant="soft" icon="info"><span data-role="chat-prototype">{{ prototypeNotice }}</span></app-cg-note>

      <ol
        class="cg-chat__log"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Conversa com o assistente"
        tabindex="-1"
        [attr.aria-busy]="pending() ? 'true' : null"
        data-role="chat-log"
      >
        @for (message of messages(); track message.id; let last = $last) {
          <li class="cg-chat__msg" [class.cg-chat__msg--me]="message.who === 'me'" [class.cg-chat__msg--bot]="message.who === 'assistant'" [attr.data-who]="message.who">
            <span class="cg-chat__who">{{ message.who === 'me' ? 'Você' : 'Assistente' }}</span>
            @if (message.cards.length > 0) {
              <!-- Resposta de risco: só o cartão com o número certo. Sem conselho, sem pergunta de volta, sem texto longo. -->
              @for (card of message.cards; track card.group) {
                <div class="cg-chat__urgent" role="alert" [attr.data-risk]="card.group">
                  <p class="cg-chat__urgent-title">{{ card.title }}</p>
                  <p class="cg-chat__urgent-number">{{ card.number }}</p>
                  <button type="button" class="btn" (click)="show(card.numberKey)">{{ card.actionLabel }}</button>
                </div>
              }
            } @else if (message.failed) {
              <app-cg-note variant="error" compact><span data-role="chat-failed">{{ message.paragraphs[0] }}</span></app-cg-note>
            } @else {
              <div class="cg-chat__bubble" [class.cg-chat__bubble--me]="message.who === 'me'">
                @for (paragraph of message.paragraphs; track $index) {
                  <p>{{ paragraph }}</p>
                }
              </div>
            }
            @if (message.actions.length > 0) {
              <ul class="cg-chat__links">
                @for (action of message.actions; track action.label) {
                  <li>
                    @if (action.target.kind === 'route') {
                      <a class="btn" [routerLink]="action.target.path">{{ action.label }}</a>
                    } @else {
                      <button type="button" class="btn" (click)="run(action)">{{ action.label }}</button>
                    }
                  </li>
                }
              </ul>
            }
            <!-- As sugestões valem para a fala mais recente: tocar envia o texto como se a pessoa tivesse escrito. -->
            @if (last && !pending() && message.suggestions.length > 0) {
              <ul class="cg-chat__chips" aria-label="Sugestões de pergunta">
                @for (suggestion of message.suggestions; track suggestion) {
                  <li><button type="button" class="cg-chip" data-role="chat-chip" (click)="send(suggestion)">{{ suggestion }}</button></li>
                }
              </ul>
            }
          </li>
        }
        @if (pending()) {
          <li class="cg-chat__msg cg-chat__msg--bot is-pending" data-role="chat-pending">
            <span class="cg-chat__who">Assistente</span>
            <div class="cg-chat__bubble"><p>Preparando a resposta</p></div>
          </li>
        }
      </ol>

      <form class="cg-chat__composer" novalidate (submit)="onSubmit($event)">
        <label class="field__label" for="chat-text">Escreva a sua dúvida</label>
        <textarea
          class="textarea"
          id="chat-text"
          rows="1"
          autocomplete="off"
          enterkeyhint="send"
          aria-describedby="chat-limit"
          [attr.maxlength]="maxChars"
          [value]="draft()"
          (input)="onInput($event)"
          (keydown.enter)="onEnter($event)"
        ></textarea>
        <button type="submit" class="btn btn--primary" data-role="chat-send">
          <svg appIcon="send" size="sm"></svg>Enviar
        </button>
        <p class="cg-meta" id="chat-limit" data-role="chat-limit">{{ limitLine() }}</p>
      </form>
    </div>

    <app-call-number-sheet [help]="shown()" [(open)]="sheetOpen" />
  `,
})
export class HelpAssistantPage {
  private readonly provider = inject(HELP_ASSISTANT_PROVIDER);
  private readonly pacing = inject(AssistantPacing);
  private readonly contact = inject(ContactDialogService);
  private readonly chrome = inject(PageChromeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly prototypeNotice = ASSISTANT_PROTOTYPE_NOTICE;
  protected readonly maxChars = ASSISTANT_MAX_CHARS;

  private nextId = 0;
  /** Muda a cada "Limpar conversa" e ao sair da tela: uma resposta que chega depois é descartada. */
  private epoch = 0;

  /** A conversa: só na memória deste componente (AC-R27-117). A primeira fala é a apresentação, que vem do provedor. */
  protected readonly messages = signal<ChatMessage[]>([this.message(this.partOf(this.provider.introduction()))]);
  protected readonly pending = signal(false);
  protected readonly draft = signal('');
  /** A pessoa já escreveu algo: "Limpar conversa" passa a existir. */
  protected readonly hasAsked = computed(() => this.messages().some((message) => message.who === 'me'));

  protected readonly shown = signal<HelpNumber | null>(null);
  protected readonly sheetOpen = signal(false);

  /** A linha fixa sob o campo; a partir de 400 caracteres, a primeira frase dá lugar ao contador. */
  protected readonly limitLine = computed(() => {
    const length = this.draft().length;
    const first = length >= COUNTER_FROM ? `${length} de ${ASSISTANT_MAX_CHARS} caracteres.` : ASSISTANT_KEPT_NOTICE;
    return `${first} ${ASSISTANT_NOT_HEALTH_NOTICE}`;
  });

  constructor() {
    // Ao sair da tela nada sobra: a resposta que ainda estava a caminho é descartada e a conversa some com o componente.
    inject(DestroyRef).onDestroy(() => {
      this.epoch += 1;
      this.messages.set([]);
      this.draft.set('');
    });
  }

  // ===== Enviar =====

  protected onInput(event: Event): void {
    const field = event.target as HTMLTextAreaElement;
    this.draft.set(field.value.slice(0, ASSISTANT_MAX_CHARS));
    this.grow(field);
  }

  /** Enter envia; Shift e Enter fazem uma linha nova (e o Enter que confirma uma palavra do teclado não envia). */
  protected onEnter(event: Event): void {
    const key = event as KeyboardEvent;
    if (key.shiftKey || key.isComposing) {
      return;
    }
    event.preventDefault();
    void this.send(this.draft());
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void this.send(this.draft());
  }

  /**
   * Envia um texto (do campo ou de uma sugestão). Campo vazio: nada é enviado e o campo recebe o foco, sem mensagem de
   * erro. As palavras de risco são conferidas ANTES de qualquer resposta: com risco, o provedor não é chamado.
   */
  protected async send(raw: string): Promise<void> {
    const text = raw.trim().slice(0, ASSISTANT_MAX_CHARS);
    if (!text || this.pending()) {
      this.field()?.focus();
      return;
    }
    // Quem escreveu continua no campo. Quem tocou em uma sugestão (o botão some com a resposta) vai para a conversa, sem
    // abrir o teclado do celular por cima dos telefones de emergência.
    const typed = this.host.nativeElement.ownerDocument.activeElement === this.field();
    const history = this.history();
    this.push({ who: 'me', turn: text, paragraphs: [text] });
    this.draft.set('');
    this.resetField();
    if (typed) {
      this.field()?.focus();
    } else {
      this.host.nativeElement.querySelector<HTMLElement>('[data-role="chat-log"]')?.focus({ preventScroll: true });
    }

    const safety = safetyCheck(text);
    if (safety.kind === 'urgent') {
      this.push({ who: 'assistant', turn: 'risk', cards: safety.cards });
      return;
    }
    if (safety.kind === 'medication') {
      this.push({
        who: 'assistant',
        turn: 'medication',
        paragraphs: [MEDICATION_REFUSAL],
        actions: [{ label: 'Ver Ajuda agora', target: { kind: 'route', path: '/cuidador/ajuda-agora' } }],
      });
      return;
    }

    const epoch = this.epoch;
    this.pending.set(true);
    try {
      const [reply] = await Promise.all([this.provider.reply({ text, history }), this.wait(this.pacing.pendingMs)]);
      if (epoch !== this.epoch) {
        return;
      }
      this.pending.set(false);
      this.push(this.partOf(reply));
    } catch {
      if (epoch !== this.epoch) {
        return;
      }
      this.pending.set(false);
      this.push({ who: 'assistant', turn: 'failed', paragraphs: [ASSISTANT_FAILED], actions: [{ label: 'Fale conosco', target: { kind: 'contact' } }], failed: true });
    }
  }

  /** Apaga tudo e volta à apresentação, sem confirmação (não há nada guardado). */
  protected clear(): void {
    this.epoch += 1;
    this.pending.set(false);
    this.draft.set('');
    this.resetField();
    this.messages.set([this.message(this.partOf(this.provider.introduction()))]);
    // O botão "Limpar conversa" some: o foco vai ao título da tela.
    this.chrome.focusHeading();
  }

  // ===== Botões das respostas =====

  protected run(action: AssistantAction): void {
    if (action.target.kind === 'contact') {
      this.contact.open();
    } else if (action.target.kind === 'number') {
      this.show(action.target.key);
    }
  }

  /** Abre a folha do número, a mesma da Ajuda agora (não disca sozinho). */
  protected show(key: HelpNumberKey): void {
    this.shown.set(HELP_NUMBERS[key]);
    this.sheetOpen.set(true);
  }

  // ===== Internos =====

  /** As falas da conversa aberta, para o provedor: o texto da pessoa e a intenção de cada resposta. */
  private history(): AssistantTurn[] {
    return this.messages().map((message) => ({ role: message.who === 'me' ? 'user' : 'assistant', text: message.turn }));
  }

  /** Uma resposta do provedor como fala da tela: no máximo 4 sugestões. */
  private partOf(reply: AssistantReply): MessagePart {
    return {
      who: 'assistant',
      turn: reply.intent,
      paragraphs: reply.paragraphs,
      actions: reply.actions,
      suggestions: reply.suggestions.slice(0, 4),
    };
  }

  private message(part: MessagePart): ChatMessage {
    this.nextId += 1;
    return { paragraphs: [], cards: [], actions: [], suggestions: [], failed: false, ...part, id: this.nextId };
  }

  private push(part: MessagePart): void {
    const message = this.message(part);
    this.messages.update((list) => [...list, message]);
    // A conversa vai direto para a fala nova, sem animação.
    afterNextRender(
      () => {
        const last = this.host.nativeElement.querySelector<HTMLElement>('.cg-chat__log > li:last-child');
        last?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  private wait(ms: number): Promise<void> {
    return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
  }

  private field(): HTMLTextAreaElement | null {
    return this.host.nativeElement.querySelector<HTMLTextAreaElement>('#chat-text');
  }

  /** O campo esvazia e volta a uma linha. */
  private resetField(): void {
    const field = this.field();
    if (field) {
      field.value = '';
      field.style.height = '';
    }
  }

  /** O campo cresce com o texto, até o teto do CSS (4 linhas). */
  private grow(field: HTMLTextAreaElement): void {
    field.style.height = '';
    if (field.scrollHeight > 0) {
      // A altura inclui a borda (o campo usa `box-sizing: border-box`).
      field.style.height = `${field.scrollHeight + (field.offsetHeight - field.clientHeight)}px`;
    }
  }
}
