import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent, IconName } from '../../../shared/ui/display/icon.component';
import { CgAccent, accentClass } from './cg-accent';

/** `accent`: a cor da seção corrente; `ok`: feito (verde); `care`: cuidado (azul); `gold`: destaque; `neutral`: informação. */
export type CgSealTone = 'accent' | 'ok' | 'care' | 'gold' | 'neutral';

/**
 * Selo e etiqueta: um texto curto em pílula, com ícone opcional, com FORMA e cor (nunca só cor). Para "Atende em casa",
 * "Seu canal preferido", "Avaliado". Substitui o `cg-tag` quando o item merece mais presença. O contraste de cada tom vem
 * conferido por `pnpm run check:a11y`.
 *
 * O tom `gold` com o ícone `award` é EXCLUSIVO do selo de bem avaliado da Rede (docs/22-rodada-ux.md, seção E): o texto
 * vem pronto do núcleo (`ProviderPublicView.wellRatedLabel`, "Profissional bem avaliado" ou "Parceiro bem avaliado") e a
 * tela nunca refaz a conta. `size="lg"` é só da página do profissional.
 *
 * ```html
 * <app-cg-seal tone="gold" icon="award" data-role="well-rated">Profissional bem avaliado</app-cg-seal>
 * <app-cg-seal tone="care" icon="house">Atende em casa</app-cg-seal>
 * ```
 */
@Component({
  selector: 'app-cg-seal',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (icon(); as name) {
      <svg [appIcon]="name" size="sm"></svg>
    }
    <span><ng-content /></span>
  `,
})
export class CgSealComponent {
  readonly tone = input<CgSealTone>('accent');
  readonly icon = input<IconName>();
  readonly accent = input<CgAccent | null>(null);
  /** `lg`: o selo com mais presença (página do profissional). */
  readonly size = input<'md' | 'lg'>('md');

  protected readonly classes = computed(
    () => `cg-seal cg-seal--${this.tone()}${this.size() === 'lg' ? ' cg-seal--lg' : ''}${accentClass(this.accent())}`,
  );
}
