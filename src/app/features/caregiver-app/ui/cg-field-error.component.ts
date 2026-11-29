import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../../../shared/ui/display/icon.component';

/**
 * Erro de campo (docs/22-rodada-ux.md, F.2) para o grupo ou a caixa que NÃO está dentro de um `app-form-field` (grupo de
 * opções, caixa "Li e aceito", notas, ícones). É o mesmo bloco `.field__error` do campo comum: ícone, o prefixo "Erro: "
 * só para o leitor de tela e a frase que diz o que houve e como resolver. Fica LOGO ABAIXO do controle; o controle
 * aponta para ele com `aria-describedby` e leva `aria-invalid`.
 *
 * ```html
 * <app-cg-choice-group ... [attr.aria-describedby]="missing() ? 'routine-error' : null" />
 * @if (missing()) { <app-cg-field-error errorId="routine-error">Escolha como está a rotina da pessoa.</app-cg-field-error> }
 * ```
 */
@Component({
  selector: 'app-cg-field-error',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-field-error' },
  template: `
    <p class="field__error" [attr.id]="errorId() ?? null">
      <svg appIcon="circle-alert"></svg>
      <span><span class="sr-only">Erro: </span><ng-content /></span>
    </p>
  `,
})
export class CgFieldErrorComponent {
  /** O id do bloco, para o `aria-describedby` do controle. */
  readonly errorId = input<string>();
}
