import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from '../../../shared/ui/display/icon.component';

/**
 * Cabeçalho de passo do aplicativo do cuidador (docs/22-rodada-ux.md, C.2): UM bloco só com "Voltar", "Passo 2 de 2", a
 * barra e o título do passo. O título é o `h1` da tela enquanto o passo está aberto (a página tem um `h1` por vez) e
 * recebe o foco a cada passo (`data-step-heading`, `tabindex="-1"`): quem troca o passo leva o foco até ele.
 *
 * Sem contador (`showCount` falso) o bloco mostra só o "Voltar" e o título: é o caso de remarcar, que tem um passo só.
 *
 * ```html
 * <app-cg-steps [current]="2" [total]="2" title="Escolha o dia e o horário" (back)="goBack()" />
 * ```
 */
@Component({
  selector: 'app-cg-steps',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-steps-host' },
  template: `
    <header class="cg-steps">
      <button type="button" class="cg-link-btn cg-steps__back" data-role="step-back" (click)="back.emit()">
        <svg appIcon="arrow-left" size="sm"></svg>Voltar
      </button>
      @if (showCount()) {
        <p class="cg-steps__count" data-role="step-count">Passo {{ current() }} de {{ total() }}</p>
        <div class="cg-steps__bar" aria-hidden="true" [style.grid-template-columns]="'repeat(' + total() + ', minmax(0, 1fr))'">
          @for (step of steps(); track step) {
            <span [class.is-on]="step <= current()"></span>
          }
        </div>
      }
      <h1 class="cg-steps__title" tabindex="-1" data-step-heading>{{ title() }}</h1>
    </header>
  `,
})
export class CgStepsComponent {
  /** O passo aberto, a partir de 1. */
  readonly current = input.required<number>();
  readonly total = input.required<number>();
  /** O título do passo (o `h1` da tela). */
  readonly title = input.required<string>();
  /** Mostra "Passo X de N" e a barra. Falso quando o fluxo tem um passo só (remarcar). */
  readonly showCount = input(true);
  /** "Voltar": quem usa decide para onde (o passo anterior ou a saída do fluxo). */
  readonly back = output<void>();

  protected readonly steps = computed(() => Array.from({ length: Math.max(1, this.total()) }, (_, i) => i + 1));
}
