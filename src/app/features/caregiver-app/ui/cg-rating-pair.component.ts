import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { CgRatingComponent, CgRatingValue } from './cg-rating.component';

/** As duas perguntas da avaliação de um serviço da rede (docs/22-rodada-ux.md, D.5). */
export const RATING_QUALITY_QUESTION = '1. Como você avalia a qualidade do serviço?';
export const RATING_PUNCTUALITY_QUESTION = '2. Como você avalia a pontualidade e o atendimento?';

/** A frase de cada nota que falta (catálogo de erros, linhas 53 e 54): a mesma no bloco da pergunta e no núcleo. */
export const RATING_QUALITY_MISSING = 'Escolha uma nota de 1 a 5 para a qualidade do serviço.';
export const RATING_PUNCTUALITY_MISSING = 'Escolha uma nota de 1 a 5 para a pontualidade e o atendimento.';

/** Os ids dos dois blocos, para a tela levar o foco à primeira nota do que falta. */
export const RATING_QUALITY_ID = 'rating-quality';
export const RATING_PUNCTUALITY_ID = 'rating-punctuality';

export interface RatingPairMissing {
  quality: string | null;
  punctuality: string | null;
  /** O id do primeiro bloco sem nota, ou `null` quando as duas notas existem. */
  firstId: string | null;
}

/** O que falta na avaliação: as duas notas são obrigatórias (RN-ARP-02) e cada pergunta mostra a sua frase. */
export function ratingPairMissing(quality: CgRatingValue | null, punctuality: CgRatingValue | null): RatingPairMissing {
  return {
    quality: quality === null ? RATING_QUALITY_MISSING : null,
    punctuality: punctuality === null ? RATING_PUNCTUALITY_MISSING : null,
    firstId: quality === null ? RATING_QUALITY_ID : punctuality === null ? RATING_PUNCTUALITY_ID : null,
  };
}

/**
 * Avaliação de um serviço da rede com DUAS notas obrigatórias (RN-ARP-02): a qualidade do serviço (qualidade técnica) e
 * a pontualidade e o atendimento (pontualidade e cordialidade). As perguntas são numeradas e cada bloco mostra, depois de
 * a pessoa tentar enviar (`showErrors`), a frase da nota que falta. O comentário é um campo comum, opcional, que a tela
 * põe abaixo como a pergunta 3. Cada nota cabe em 328 px (5 x 48 e 4 vãos).
 *
 * ```html
 * <app-cg-rating-pair [(quality)]="quality" [(punctuality)]="punctuality" [showErrors]="tried()" />
 * ```
 */
@Component({
  selector: 'app-cg-rating-pair',
  imports: [CgRatingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-rating-pair' },
  template: `
    <app-cg-rating [groupId]="qualityId" [label]="qualityQuestion" [(value)]="quality" [error]="showErrors() ? missing().quality : null" />
    <app-cg-rating
      [groupId]="punctualityId"
      [label]="punctualityQuestion"
      [(value)]="punctuality"
      [error]="showErrors() ? missing().punctuality : null"
    />
  `,
})
export class CgRatingPairComponent {
  /** Qualidade técnica (de 1 a 5). */
  readonly quality = model<CgRatingValue | null>(null);
  /** Pontualidade e cordialidade (de 1 a 5). */
  readonly punctuality = model<CgRatingValue | null>(null);
  /** A pessoa já tentou enviar: cada bloco sem nota mostra o erro. */
  readonly showErrors = input(false);

  protected readonly qualityQuestion = RATING_QUALITY_QUESTION;
  protected readonly punctualityQuestion = RATING_PUNCTUALITY_QUESTION;
  protected readonly qualityId = RATING_QUALITY_ID;
  protected readonly punctualityId = RATING_PUNCTUALITY_ID;
  protected readonly missing = computed(() => ratingPairMissing(this.quality(), this.punctuality()));
}
