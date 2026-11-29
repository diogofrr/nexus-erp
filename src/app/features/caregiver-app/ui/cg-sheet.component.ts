import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../../../shared/ui/display/icon.component';
import { closeModalDialog, isDialogOpen, showModalDialog } from '../../../shared/ui/overlay/modal';
import { uniqueId } from '../../../shared/ui/util/ids';
import { HistoryLayersService } from '../state/history-layers.service';

/** Largura em tela larga: `sm` (28rem) para confirmação e leitura curta; `md` (35rem, o padrão e o máximo). */
export type CgSheetSize = 'sm' | 'md';
/** `danger` põe o emblema de atenção no cabeçalho: só para o que não tem volta (eliminar dados, cancelar plano). */
export type CgSheetTone = 'default' | 'danger';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

/**
 * Folha do aplicativo do cuidador (docs/22-rodada-ux.md, seção B): UMA anatomia para toda folha e todo modal.
 *
 * - **Cabeçalho** fixo: título (`h2`, ligado por `aria-labelledby`), frase de apoio opcional (`lead`) e o botão "Fechar".
 * - **Corpo**: só ele rola (`.cg-sheet__body`), com sombra de borda quando há mais conteúdo.
 * - **Mensagem da ação** (`cgSheetStatus`): o erro de ação fica logo acima do rodapé, sempre à vista.
 * - **Rodapé** fixo (`cgSheetActions`): no máximo um botão principal, um secundário e uma ação de texto. A ordem no
 *   código é principal, secundária, texto; a ÚLTIMA é a segura e recebe o foco com `initialFocus="safe-action"`.
 *
 * Abaixo de 768 px fica ancorada na base; de 768 px em diante é um diálogo central (`size`: `sm` 28rem, `md` 35rem).
 * É um `<dialog>` modal de verdade: o resto da página fica inerte, Esc, o X, o toque no fundo e o voltar do aparelho
 * fecham (CXC-013) e o foco VOLTA a quem abriu. Não empilhe duas folhas: feche a primeira antes de abrir a outra.
 *
 * O nome da ação segura: leitura "Fechar"; formulário "Cancelar"; confirmação "Manter ..." com o objeto.
 *
 * ```html
 * <app-cg-sheet heading="Excluir este compromisso?" size="sm" initialFocus="safe-action" [(open)]="confirming">
 *   <p>O compromisso será excluído da sua agenda e dos lembretes.</p>
 *   <app-cg-note cgSheetStatus variant="error" compact>Não foi possível salvar.</app-cg-note>
 *   <ng-container cgSheetActions>
 *     <button class="btn btn--danger-quiet" (click)="remove()">Excluir compromisso</button>
 *     <button class="cg-link-btn" (click)="confirming.set(false)">Manter compromisso</button>
 *   </ng-container>
 * </app-cg-sheet>
 * ```
 */
@Component({
  selector: 'app-cg-sheet',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-sheet-host' },
  template: `
    <dialog
      #dialog
      class="cg-sheet"
      [class.cg-sheet--sm]="size() === 'sm'"
      [class.cg-sheet--md]="size() === 'md'"
      [class.cg-sheet--danger]="tone() === 'danger'"
      [attr.aria-labelledby]="titleId"
      [attr.aria-describedby]="lead() ? leadId : null"
      (cancel)="onCancel($event)"
      (close)="onNativeClose()"
      (click)="onDialogClick($event)"
    >
      <span class="cg-sheet__handle" aria-hidden="true"></span>
      <header class="cg-sheet__header">
        @if (tone() === 'danger') {
          <span class="cg-sheet__emblem" aria-hidden="true"><svg appIcon="triangle-alert" size="lg"></svg></span>
        }
        <h2 class="cg-sheet__title" [id]="titleId" tabindex="-1" #title>{{ heading() }}</h2>
        <button type="button" class="cg-sheet__close" aria-label="Fechar" data-role="sheet-close" (click)="open.set(false)">
          <svg appIcon="x" size="lg"></svg>
        </button>
        @if (lead(); as text) {
          <p class="cg-sheet__lead" [id]="leadId">{{ text }}</p>
        }
      </header>
      <div
        class="cg-sheet__body"
        #body
        [attr.tabindex]="bodyScrolls() ? 0 : null"
        [attr.role]="bodyScrolls() ? 'region' : null"
        [attr.aria-label]="bodyScrolls() ? heading() : null"
      >
        <ng-content />
      </div>
      <div class="cg-sheet__status"><ng-content select="[cgSheetStatus]" /></div>
      <footer class="cg-sheet__footer"><ng-content select="[cgSheetActions]" /></footer>
    </dialog>
  `,
})
export class CgSheetComponent {
  private readonly injector = inject(Injector);
  private readonly layers = inject(HistoryLayersService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');

  readonly heading = input.required<string>();
  /** A folha está aberta? `[(open)]` abre e fecha. */
  readonly open = model(false);
  /** Foco inicial: no título (leitura e formulário) ou na ÚLTIMA ação do rodapé, a segura (confirmação). */
  readonly initialFocus = input<'title' | 'safe-action'>('title');
  /** Largura em tela larga. */
  readonly size = input<CgSheetSize>('md');
  /** `danger`: emblema de atenção no cabeçalho, só para o que não tem volta. */
  readonly tone = input<CgSheetTone>('default');
  /** Frase de apoio de uma linha sob o título (a folha passa a ser descrita por ela). */
  readonly lead = input<string>();

  protected readonly titleId = uniqueId('cg-sheet');
  protected readonly leadId = `${this.titleId}-lead`;
  /** O corpo rola e não tem controle focável: vira uma região com foco, para rolar pelo teclado (UX B.6). */
  protected readonly bodyScrolls = signal(false);

  constructor() {
    effect(() => {
      const wanted = this.open();
      const dialog = this.dialog().nativeElement;
      if (wanted && !isDialogOpen(dialog)) {
        showModalDialog(dialog);
        // O voltar do aparelho fecha a folha (CXC-013).
        this.layers.open(this.titleId, () => this.open.set(false));
        afterNextRender(
          () => {
            this.measureBody();
            this.focusInitial();
          },
          { injector: this.injector },
        );
      } else if (!wanted) {
        if (isDialogOpen(dialog)) {
          closeModalDialog(dialog);
        }
        // Sempre solta a entrada de histórico (não faz nada se ela já saiu): a folha nunca fica com uma camada "aberta" sem estar.
        this.layers.release(this.titleId);
      }
    });
    inject(DestroyRef).onDestroy(() => this.layers.forget(this.titleId));
  }

  /**
   * Esc: o navegador ia fechar a folha por conta própria. Fechamos pelo estado, na hora (o evento `cancel` é síncrono), em vez de
   * esperar o evento `close`, que chega depois e pode não chegar (aba sem foco): sem isso o estado ficava "aberto" com a folha
   * fechada e o botão que a abre parava de funcionar.
   */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.open.set(false);
  }

  /** Fechou pelo navegador (por exemplo, o segundo Esc seguido): o estado acompanha. */
  protected onNativeClose(): void {
    if (this.open()) {
      this.open.set(false);
    }
    this.layers.release(this.titleId);
  }

  /** Toque no fundo escurecido: o alvo do clique é o próprio `<dialog>`, não o conteúdo. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.open.set(false);
    }
  }

  private measureBody(): void {
    const body = this.body().nativeElement;
    this.bodyScrolls.set(body.scrollHeight > body.clientHeight + 1 && body.querySelector(FOCUSABLE) === null);
  }

  private focusInitial(): void {
    if (this.initialFocus() === 'safe-action') {
      const actions = this.dialog().nativeElement.querySelectorAll<HTMLElement>(
        '.cg-sheet__footer button, .cg-sheet__footer a',
      );
      const safe = actions.item(actions.length - 1);
      if (safe) {
        safe.focus();
        return;
      }
    }
    this.title().nativeElement.focus();
  }
}
