import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { IconComponent, IconName } from '../../../shared/ui/display/icon.component';
import { uniqueId } from '../../../shared/ui/util/ids';
import { CgAccent } from './cg-accent';

/** Uma opção do seletor por ícone: o valor, o nome escrito embaixo, o ícone e a tinta do emblema. */
export interface CgKindOption<T extends string = string> {
  value: T;
  label: string;
  icon: IconName;
  accent: CgAccent;
}

/**
 * Seletor por ícone (docs/22-rodada-ux.md, G.3): um grupo de opção ÚNICA com rádios nativos (Tab entra no grupo, as
 * setas trocam a opção). Cada opção é um ladrilho de 6rem ou mais com o emblema do ícone e o NOME escrito embaixo. A
 * opção escolhida tem contorno e a marca do visto no canto, nunca só cor. O nome do grupo é a `legend` (o nome
 * acessível); a palavra "Tipo" não aparece. Com duas opções (plano Livre) os ladrilhos ficam em duas colunas iguais.
 *
 * ```html
 * <app-cg-kind-picker groupId="apt-kind" legend="Qual é o compromisso?" [options]="kinds()" [(value)]="kind" />
 * ```
 */
@Component({
  selector: 'app-cg-kind-picker',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-kinds-host' },
  template: `
    <fieldset class="cg-kinds" [class.cg-kinds--pair]="options().length <= 2" [attr.id]="groupId() ?? null">
      <legend class="cg-kinds__title">{{ legend() }}</legend>
      <div class="cg-kinds__grid">
        @for (option of options(); track option.value) {
          <label [class]="'cg-kind cg-sec--' + option.accent" [class.is-selected]="value() === option.value">
            <input
              class="cg-kind__input"
              type="radio"
              [name]="name"
              [value]="option.value"
              [checked]="value() === option.value"
              (change)="value.set(option.value)"
            />
            @if (value() === option.value) {
              <span class="cg-kind__mark" aria-hidden="true"><svg appIcon="check" size="sm"></svg></span>
            }
            <span class="cg-badge" [class.cg-badge--md]="options().length > 2" [class.cg-badge--lg]="options().length <= 2" aria-hidden="true">
              <svg [appIcon]="option.icon" size="lg"></svg>
            </span>
            <span class="cg-kind__name">{{ option.label }}</span>
          </label>
        }
      </div>
    </fieldset>
  `,
})
export class CgKindPickerComponent<T extends string = string> {
  /** O nome do grupo (pergunta), lido pelo leitor de tela ao entrar. */
  readonly legend = input.required<string>();
  readonly options = input.required<readonly CgKindOption<T>[]>();
  readonly value = model<T | null>(null);
  /** O id do grupo, para o resumo de erros e os testes (`apt-kind`). */
  readonly groupId = input<string>();

  protected readonly name = uniqueId('cg-kind');
}
