import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { IconComponent } from '../../../shared/ui/display/icon.component';
import { uniqueId } from '../../../shared/ui/util/ids';

export type CgRatingValue = 1 | 2 | 3 | 4 | 5;

const SCORES: readonly CgRatingValue[] = [1, 2, 3, 4, 5];

/** A palavra de cada nota (docs/22-rodada-ux.md, D.2): quem escolhe 3 sabe o que 3 quer dizer. */
export const CG_RATING_WORDS: Readonly<Record<CgRatingValue, string>> = {
  1: 'Muito ruim',
  2: 'Ruim',
  3: 'Regular',
  4: 'Bom',
  5: 'Muito bom',
};

/** "4, bom": o nome acessível de cada nota e o fim do eco. */
export function ratingWord(score: CgRatingValue): string {
  return `${score}, ${CG_RATING_WORDS[score].toLowerCase()}`;
}

/**
 * Seletor de nota de 1 a 5 (docs/22-rodada-ux.md, seção D): a pergunta escrita, cinco opções NUMERADAS de 48 x 48 px
 * em um grupo de rádio nativo (Tab entra, as setas trocam a nota), as pontas escritas ("Muito ruim" e "Muito bom") e o
 * eco em palavras da nota escolhida ("Sua nota: 4, bom"), que confirma a escolha a quem não vê o círculo cheio. Nunca só
 * estrelas nem só cor, e nenhuma nota vem marcada (marcar de antemão enviesa a coleta). O erro ("Escolha uma nota de 1 a
 * 5 para ...") fica DENTRO do bloco da pergunta, ligado ao grupo por `aria-describedby`.
 *
 * ```html
 * <app-cg-rating groupId="rating-quality" label="1. Como você avalia a qualidade do serviço?" [(value)]="quality" [error]="qualityError()" />
 * ```
 */
@Component({
  selector: 'app-cg-rating',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-rating-host' },
  template: `
    <fieldset class="cg-rating" [class.cg-rating--error]="!!error()" [attr.id]="groupId() ?? null">
      <legend class="cg-rating__legend" [id]="legendId">{{ label() }}</legend>
      <div
        class="cg-rating__scores"
        role="radiogroup"
        [attr.aria-labelledby]="legendId"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="error() ? errorId : null"
      >
        @for (score of scores; track score) {
          <label class="cg-rating__score" [class.is-selected]="value() === score">
            <input
              class="cg-rating__input"
              type="radio"
              [name]="name"
              [checked]="value() === score"
              [attr.aria-label]="wordOf(score)"
              (change)="value.set(score)"
            />
            <span aria-hidden="true">{{ score }}</span>
          </label>
        }
      </div>
      <p class="cg-rating__ends">
        <span>{{ low() }}</span><span>{{ high() }}</span>
      </p>
      <p class="cg-rating__echo" [class.is-set]="value() !== null" data-role="rating-echo" aria-live="polite">{{ echo() }}</p>
      @if (error(); as text) {
        <p class="field__error" [id]="errorId" data-role="missing">
          <svg appIcon="circle-alert"></svg>
          <span><span class="sr-only">Erro: </span>{{ text }}</span>
        </p>
      }
    </fieldset>
  `,
})
export class CgRatingComponent {
  /** A pergunta, com o número na frente ("1. Como você avalia a qualidade do serviço?"). */
  readonly label = input.required<string>();
  readonly low = input(CG_RATING_WORDS[1]);
  readonly high = input(CG_RATING_WORDS[5]);
  readonly value = model<CgRatingValue | null>(null);
  /** A frase do erro (falta a nota), mostrada dentro do bloco depois de tentar enviar. */
  readonly error = input<string | null>(null);
  /** O id do bloco, para o foco ir à primeira nota do grupo que falta. */
  readonly groupId = input<string>();

  protected readonly scores = SCORES;
  protected readonly name = uniqueId('cg-rating');
  protected readonly legendId = `${this.name}-legend`;
  protected readonly errorId = `${this.name}-error`;

  protected readonly echo = computed(() => {
    const value = this.value();
    return value === null ? 'Sua nota: ainda não escolhida' : `Sua nota: ${ratingWord(value)}`;
  });

  protected wordOf(score: CgRatingValue): string {
    return ratingWord(score);
  }
}
