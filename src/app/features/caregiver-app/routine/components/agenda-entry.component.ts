import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ID } from '../../../../core/models';
import { IconComponent } from '../../../../shared/ui/display/icon.component';
import { CgEventBadgeComponent } from '../../ui/cg-event-badge.component';
import { CgRowComponent } from '../../ui/cg-row.component';
import { AgendaEntry } from '../state/agenda-entry';

/**
 * Uma linha da Agenda (UX C5 e docs/22-rodada-ux.md, G.5), a mesma no calendário (os compromissos do dia escolhido) e na
 * lista: o emblema leva o ÍCONE do compromisso na tinta dele, depois vêm a hora e o título, o apoio ("local ou
 * profissional") e, no fim, a etiqueta "Já passou" (compromisso de hoje cuja hora passou), "Para você" (a conversa do
 * próprio cuidador com o psicólogo, que leva a Conversar com um psicólogo) ou o selo do encontro em que a pessoa está
 * inscrita (que leva a Encontros). O ícone nunca é a única informação: quando o nome digitado é outro, o nome do
 * compromisso ("Fisioterapia: ") entra antes dele, só para o leitor de tela. Tocar num compromisso pede o detalhe
 * (`open`). Com `plain`, é só texto com o ícone pequeno: os dias que já passaram não se mexem.
 */
@Component({
  selector: 'app-agenda-entry',
  imports: [CgEventBadgeComponent, CgRowComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .routine-late {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0 0.5rem;
      border: 0;
      border-radius: var(--cg-radius-pill);
      background: var(--cg-late-bg);
      color: var(--cg-late-fg);
      font-size: var(--cg-fs-caption);
      font-weight: var(--fw-semibold);
    }
    .routine-plain {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.75rem 1rem;
      color: var(--cg-text-soft);
    }
    .routine-plain .icon {
      flex: none;
      margin-top: 0.25rem;
    }
    .routine-plain__time {
      font-variant-numeric: tabular-nums;
      font-weight: var(--fw-semibold);
    }
  `,
  template: `
    @if (plain()) {
      <div class="routine-plain">
        <svg [appIcon]="entry().icon" size="sm"></svg>
        <span class="routine-plain__time">{{ entry().time }}</span>
        <span>@if (srPrefix(); as prefix) {<span class="sr-only">{{ prefix }}</span>}{{ entry().title }}@if (entry().support) {, {{ entry().support }}}</span>
      </div>
    } @else if (entry().forYou) {
      <app-cg-row
        [title]="entry().time + ' ' + entry().title"
        [description]="entry().support ?? undefined"
        [icon]="entry().icon"
        [link]="entry().link ?? '/cuidador/cuidar-de-mim/atendimento'"
        [linkQuery]="entry().linkQuery"
      >
        @if (entry().eventType; as type) {
          <app-cg-event-badge cgRowEnd [type]="type" size="sm" />
        } @else {
          <span cgRowEnd class="cg-tag">Para você</span>
        }
      </app-cg-row>
    } @else {
      <app-cg-row
        [class]="entry().accent ? 'cg-sec--' + entry().accent : ''"
        [title]="entry().time + ' ' + entry().title"
        [srPrefix]="srPrefix()"
        [description]="entry().support ?? undefined"
        [icon]="entry().icon"
        [attr.data-kind]="entry().kind"
        (activated)="open.emit(entry().appointment?.id ?? '')"
      >
        @if (entry().passed) {
          <span cgRowEnd class="routine-late"><svg appIcon="clock" size="sm"></svg>Já passou</span>
        }
      </app-cg-row>
    }
  `,
})
export class AgendaEntryComponent {
  readonly entry = input.required<AgendaEntry>();
  /** Só texto (dia que já passou). */
  readonly plain = input(false);
  /** A pessoa tocou num compromisso dela: o id dele. */
  readonly open = output<ID>();

  /** "Fisioterapia: " quando o nome digitado não é o nome do compromisso; vazio quando os dois são iguais. */
  protected readonly srPrefix = computed(() => {
    const label = this.entry().kindLabel;
    return label && label.toLowerCase() !== this.entry().title.trim().toLowerCase() ? `${label}: ` : '';
  });
}
