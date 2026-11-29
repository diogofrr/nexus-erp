import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Clock } from '../../../core/clock/clock.service';
import { minutesBetween, timeOf, toIsoDateTime } from '../../../core/clock/date-utils';
import { ISODateTime } from '../../../core/models';
import { DoseSlot } from '../../../core/rules/medication-doses';
import { IconComponent } from '../../../shared/ui/display/icon.component';
import { uniqueId } from '../../../shared/ui/util/ids';

/** Estado visual da dose (docs/22-rodada-ux.md, A.2). */
export type CgDoseState = 'later' | 'due' | 'late' | 'given';

/**
 * Tamanho da linha: `large` é a variante "por pessoa" de quem tem pouca familiaridade digital (UX C6, o João): a hora
 * em 22 px, a caixa de 2.5rem e a faixa de marcação de 3.5rem, sempre empilhada. Quem decide é a tela, pelo
 * `CaregiverContextService.doseSize()`.
 */
export type CgDoseSize = 'default' | 'large';

/** Até quantos minutos antes do horário a caixa já fica em destaque (UX A.2). */
export const DOSE_DUE_WINDOW_MIN = 30;

/**
 * Por quanto tempo (ms) uma desmarcação é ignorada depois da marcação (CXC-008, AC-R27-14): quem dá dois toques por
 * hábito não desfaz o que acabou de marcar.
 */
export const UNDO_GUARD_MS = 1000;

/** O estado da dose no instante `now`. Só passa do horário depois de 1 minuto cheio (o segundo da hora marcada ainda é o horário). */
export function doseStateOf(slot: DoseSlot, now: ISODateTime): CgDoseState {
  if (slot.given) {
    return 'given';
  }
  const minutesToDose = minutesBetween(now, toIsoDateTime(slot.date, slot.time));
  if (Math.ceil(minutesToDose) < 0) {
    return 'late';
  }
  return minutesToDose <= DOSE_DUE_WINDOW_MIN ? 'due' : 'later';
}

/**
 * Dose do dia com caixa de marcação (docs/22-rodada-ux.md, seção A): uma linha por dose, com uma caixa NATIVA dentro
 * de um rótulo que é o alvo de toque (48 px ou mais; 56 px na variante grande). O rótulo visível é "Administrado".
 * Marcar registra "administrado agora" (`given`); desmarcar desfaz (`undo`), sem confirmação. A caixa nunca sai do
 * lugar: o foco e o dedo ficam onde estavam. Uma desmarcação que chega até 1 s depois da marcação é ignorada (o
 * componente repõe a marca e não emite nada).
 *
 * Estados, nunca só por cor: a administrar; no horário (de 30 minutos antes em diante, faixa em destaque); horário que
 * passou sem marca ("Ainda não registrado", âmbar só na primeira linha da tela, `quietLate` nas outras); administrado
 * (visto na caixa e "Administrado às 07:37"). O componente só desenha e avisa: quem grava é a tela, com
 * `DoseCheckService`. Com `editable`, a linha marcada mostra "Alterar horário" (só na aba Remédios).
 *
 * ```html
 * @for (slot of slots(); track slot.key) {
 *   <app-cg-dose [slot]="slot" [size]="ctx.doseSize()" [quietLate]="slot.key !== firstLateKey()"
 *                (given)="mark($event)" (undo)="unmark($event)" />
 * }
 * ```
 */
@Component({
  selector: 'app-cg-dose',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-dose-host' },
  template: `
    <div
      class="cg-dose"
      [class.is-given]="state() === 'given'"
      [class.is-due]="state() === 'due'"
      [class.is-overdue]="state() === 'late'"
      [class.is-late]="state() === 'late' && !quietLate()"
      [class.cg-dose--large]="size() === 'large'"
    >
      <span class="cg-dose__icon" aria-hidden="true"><svg appIcon="pill" size="lg"></svg></span>
      <span class="cg-dose__text">
        <span class="cg-dose__name">{{ slot().medicationName }}</span>
        <span class="cg-dose__dosage">{{ slot().dosage }}</span>
        @if (state() === 'late') {
          <span class="cg-dose__state" [class.cg-dose__state--late]="!quietLate()" [id]="stateId">
            <svg appIcon="clock" size="sm"></svg>Ainda não registrado
          </span>
        }
        @if (state() === 'given' && editable()) {
          <button type="button" class="cg-link-btn cg-dose__edit" data-role="edit-time" (click)="edit.emit(slot())">
            Alterar horário<span class="sr-only">: {{ slot().medicationName }} das {{ slot().time }}</span>
          </button>
        }
      </span>
      <span class="cg-dose__time">{{ slot().time }}</span>
      <label class="cg-dose__check">
        <input
          class="cg-dose__input"
          type="checkbox"
          [checked]="state() === 'given'"
          [attr.aria-label]="'Administrado: ' + slot().medicationName + ' ' + slot().dosage + ', das ' + slot().time"
          [attr.aria-describedby]="state() === 'given' ? atId : state() === 'late' ? stateId : null"
          (change)="onToggle($event)"
        />
        <span class="cg-dose__box" [class.is-popping]="popped()" aria-hidden="true">
          @if (state() === 'given') {
            <!-- O visto desenha o traço (pathLength 1) e a caixa "pula" só quando a pessoa acaba de marcar; ao abrir a tela ele já vem pronto. -->
            <svg class="cg-dose__tick" viewBox="0 0 24 24" focusable="false"><path d="M5.5 12.8l4.2 4.2L18.5 7.8" pathLength="1" /></svg>
          }
        </span>
        <span class="cg-dose__label">
          Administrado
          @if (state() === 'given') {
            <span class="cg-dose__at" [id]="atId">às {{ givenTime() }}</span>
          }
        </span>
      </label>
    </div>
  `,
})
export class CgDoseComponent {
  private readonly clock = inject(Clock);
  /** Instante (tempo real, não o simulado) da última marcação nesta linha. */
  private lastGivenAt = Number.NEGATIVE_INFINITY;

  readonly slot = input.required<DoseSlot>();
  /** `large` para quem tem pouca familiaridade digital (UX C6, "por pessoa"). */
  readonly size = input<CgDoseSize>('default');
  /** `true`: o horário que passou aparece neutro, sem o âmbar (a tela usa o âmbar uma vez só, na primeira linha). */
  readonly quietLate = input(false);
  /** Mostra "Alterar horário" na linha marcada (aba Remédios). */
  readonly editable = input(false);
  /** A pessoa marcou a caixa: administrado agora. */
  readonly given = output<DoseSlot>();
  /** A pessoa desmarcou a caixa. */
  readonly undo = output<DoseSlot>();
  /** A pessoa tocou em "Alterar horário". */
  readonly edit = output<DoseSlot>();

  private readonly ownId = uniqueId('cg-dose');
  protected readonly stateId = `${this.ownId}-state`;
  protected readonly atId = `${this.ownId}-at`;

  protected readonly givenTime = computed(() => {
    const at = this.slot().givenAt;
    return at ? timeOf(at) : '';
  });

  protected readonly state = computed<CgDoseState>(() => doseStateOf(this.slot(), this.clock.now()));
  /** A pessoa acabou de marcar nesta linha: o visto anima (só então). */
  protected readonly popped = signal(false);

  /**
   * A caixa mudou. A tela é quem grava: a entrada nativa volta ao estado da dose e só muda de verdade quando o dado muda
   * (se a gravação falhar, a caixa continua como estava). Uma desmarcação até 1 s depois da marcação é ignorada.
   */
  protected onToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    const wantsGiven = input.checked;
    const isGiven = this.state() === 'given';
    input.checked = isGiven;
    if (wantsGiven && !isGiven) {
      this.popped.set(true);
      this.lastGivenAt = this.clock.realNowMs();
      this.given.emit(this.slot());
    } else if (!wantsGiven && isGiven) {
      if (this.clock.realNowMs() - this.lastGivenAt < UNDO_GUARD_MS) {
        return;
      }
      this.popped.set(false);
      this.undo.emit(this.slot());
    }
  }
}
