import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { IconComponent } from '../display/icon.component';

export interface ErrorSummaryItem {
  /** Id do controle (o mesmo de `controlId` do `app-form-field`), para o link focar o campo. */
  controlId: string;
  /** A MESMA frase que aparece embaixo do campo. */
  message: string;
}

/** O campo (ou algo dentro dele) está marcado como inválido na tela? */
function isFlaggedInvalid(element: Element): boolean {
  return (
    element.getAttribute('aria-invalid') === 'true' ||
    element.classList.contains('field--error') ||
    element.querySelector('[aria-invalid="true"], .field--error') !== null
  );
}

/**
 * Resumo de erros no topo do formulário (`.error-summary`, `role="alert"`). Cada item é um link que leva o
 * foco ao campo. Quando passa de vazio a cheio, o foco vai para o resumo (ao enviar o formulário). Fica
 * escondido, sem texto nenhum (nada de "Há 0 pontos", QA-008), quando não há erros.
 *
 * Conforme a pessoa corrige os campos, o item some do resumo (CX-043) e o resumo deixa de ser anunciado de
 * novo (V33: o leitor de tela ouve o aviso uma vez, quando ele aparece). Só somem os itens que o componente viu
 * marcados como inválidos no campo (`aria-invalid` ou `.field--error`); o resto continua até o próximo envio.
 *
 * ```html
 * <app-error-summary [items]="errors()" />
 * ```
 */
@Component({
  selector: 'app-error-summary',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'error-summary',
    role: 'alert',
    '[attr.aria-live]': "announce() ? null : 'off'",
    tabindex: '-1',
    '[hidden]': 'hiddenNow()',
  },
  template: `
    @if (!hiddenNow() && action()) {
      <svg appIcon="circle-alert" size="lg"></svg>
      <div class="error-summary__body">
        <h2 class="error-summary__title">{{ title() }}</h2>
        <ul class="error-summary__list">
          @for (item of visibleItems(); track item.controlId) {
            <li>
              <a [attr.href]="'#' + item.controlId" (click)="goTo($event, item)">{{ item.message }}</a>
            </li>
          }
        </ul>
      </div>
    } @else if (!hiddenNow()) {
      <h2><svg appIcon="circle-alert"></svg>{{ title() }}</h2>
      @if (short()) {
        <p class="error-summary__short">Eles estão marcados abaixo, junto de cada campo.</p>
      } @else {
        <ul>
          @for (item of visibleItems(); track item.controlId) {
            <li>
              <a [attr.href]="'#' + item.controlId" (click)="goTo($event, item)">{{ item.message }}</a>
            </li>
          }
        </ul>
      }
    }
  `,
})
export class ErrorSummaryComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  readonly items = input<readonly ErrorSummaryItem[]>([]);
  /** Leva o foco ao resumo quando ele aparece. */
  readonly autoFocus = input(true, { transform: booleanAttribute });
  /**
   * Versão curta, para quem tem pouco tempo (aplicativo do cuidador, CXC-023 e CXC-024): o título diz quantos pontos, sem repetir a
   * lista que já está junto dos campos; com um ponto só a caixa nem aparece e o foco vai direto ao campo.
   */
  readonly short = input(false, { transform: booleanAttribute });
  /**
   * Aplicativo do cuidador (docs/22-rodada-ux.md, F.3, AC-R27-160): o verbo do botão do formulário ("salvar", "enviar",
   * "continuar"). Com ele, o resumo só existe com DOIS erros ou mais, o título vira "Confira 2 campos antes de salvar", a
   * lista traz a mesma frase de cada campo com link, e o foco vai SEMPRE ao primeiro campo com problema (o resumo é
   * anunciado por ser `role="alert"`, sem roubar o foco). Sem ele, vale o padrão da equipe.
   */
  readonly action = input<string>();

  /** Ids dos itens já corrigidos pela pessoa (o campo deixou de estar inválido). */
  private readonly resolved = signal<ReadonlySet<string>>(new Set());
  /** `false` depois da primeira correção: o resumo muda em silêncio, sem anunciar de novo. */
  protected readonly announce = signal(true);
  /** Itens que o componente viu inválidos no campo; só esses podem sumir quando forem corrigidos. */
  private tracked = new Set<string>();

  protected readonly visibleItems = computed(() => this.items().filter((item) => !this.resolved().has(item.controlId)));

  /** Sem erro não há caixa; a versão curta e a do cuidador (`action`) também não aparecem com um erro só. */
  protected readonly hiddenNow = computed(() => {
    const n = this.visibleItems().length;
    return n === 0 || ((this.short() || !!this.action()) && n === 1);
  });

  protected readonly title = computed(() => {
    const n = this.visibleItems().length;
    const action = this.action();
    if (action) {
      return `Confira ${n} campos antes de ${action}`;
    }
    return `Há ${n} ${n === 1 ? 'ponto' : 'pontos'} para corrigir`;
  });

  constructor() {
    let previous = 0;
    effect(() => {
      const count = this.items().length;
      if (this.action()) {
        // Cuidador: a cada envio com erro o foco vai ao primeiro campo com problema, com um erro ou com vários. Quando a
        // lista muda porque a pessoa está DIGITANDO (o campo corrigido sai da lista), o foco fica onde ela está.
        if (count > 0 && this.autoFocus() && !this.isTyping()) {
          afterNextRender(() => this.focusField(this.items()[0]), { injector: this.injector });
        }
        previous = count;
        return;
      }
      if (count > 0 && previous === 0 && this.autoFocus()) {
        afterNextRender(() => this.focus(), { injector: this.injector });
      }
      // Versão curta com um ponto só: sem caixa, o foco vai ao campo (o texto do erro está nele).
      if (count === 1 && this.short() && this.autoFocus()) {
        afterNextRender(() => this.focusField(this.items()[0]), { injector: this.injector });
      }
      previous = count;
    });
    // Itens novos (outro envio): recomeça a conferência e volta a anunciar.
    effect(() => {
      this.items();
      untracked(() => {
        this.tracked = new Set();
        this.resolved.set(new Set());
        this.announce.set(true);
      });
    });
    afterEveryRender(() => this.syncResolved());
  }

  private syncResolved(): void {
    const items = this.items();
    if (items.length === 0) {
      return;
    }
    const next = new Set<string>();
    items.forEach((item) => {
      const element = this.doc.getElementById(item.controlId);
      if (element && isFlaggedInvalid(element)) {
        this.tracked.add(item.controlId);
      } else if (this.tracked.has(item.controlId)) {
        next.add(item.controlId);
      }
    });
    const current = this.resolved();
    if (next.size === current.size && [...next].every((id) => current.has(id))) {
      return;
    }
    this.resolved.set(next);
    if (next.size > 0) {
      this.announce.set(false);
    }
  }

  /** O foco está em um campo de texto, de data ou de escolha em lista (a pessoa está preenchendo o formulário)? */
  private isTyping(): boolean {
    const active = this.doc.activeElement;
    return (
      !!active &&
      active.matches('textarea, select, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])')
    );
  }

  /** Leva o foco ao resumo (chame de novo a cada tentativa de envio com os mesmos erros). */
  focus(): void {
    if (this.action()) {
      this.focusField(this.items()[0]);
      return;
    }
    this.host.nativeElement.focus();
  }

  protected goTo(event: Event, item: ErrorSummaryItem): void {
    event.preventDefault();
    this.focusField(item);
  }

  /** Leva o foco ao campo do item. */
  private focusField(item: ErrorSummaryItem | undefined): void {
    if (!item) {
      return;
    }
    const target = this.doc.getElementById(item.controlId);
    // Um grupo (opção única, caixas) não é focável: leva o foco ao primeiro controle dentro dele.
    const focusable = target?.matches('input, select, textarea, button, a[href]')
      ? target
      : target?.querySelector<HTMLElement>('input, select, textarea, button');
    focusable?.focus();
  }
}
