import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import { IconComponent, IconName } from '../../../shared/ui/display/icon.component';

/** Estados calmos (UX A.1.4): cuidado, informação, aguardando, feito, passou do horário e problema. */
export type CgNoteVariant = 'care' | 'info' | 'soft' | 'ok' | 'late' | 'error';

const DEFAULT_ICON: Readonly<Record<CgNoteVariant, IconName>> = {
  care: 'hand-heart',
  info: 'info',
  soft: 'clock',
  ok: 'circle-check',
  late: 'clock',
  error: 'circle-alert',
};

/**
 * Aviso calmo (UX A.2.5): TODA mensagem de estado do aplicativo. Ícone mais texto, nunca só cor. `error` é o único
 * com `role="alert"` e é só para o ERRO DE AÇÃO (falha ao salvar, horário tomado, sem conexão): pontuação, contato da
 * equipe, plano e consentimento nunca são vermelhos. O erro de um campo fica junto do campo (`.field__error`,
 * `app-cg-field-error`), não aqui. `late` (âmbar) é só para o que é da pessoa idosa (remédio, compromisso).
 *
 * Erro de ação (docs/22-rodada-ux.md, F.4): `variant="error"` com `compact`, JUNTO do botão que falhou. Dentro de folha,
 * projete com `cgSheetStatus` (fica logo acima do rodapé). O título diz o que houve; o texto, o que fazer. O ícone do
 * erro é sempre `circle-alert`.
 *
 * ```html
 * <app-cg-note variant="care" heading="A equipe vai falar com você hoje">Por telefone.</app-cg-note>
 * <app-cg-note cgSheetStatus variant="error" compact>{{ failureText('salvar') }}</app-cg-note>
 * ```
 */
@Component({
  selector: 'app-cg-note',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'cg-note cg-note--' + variant() + (compact() ? ' cg-note--compact' : '')",
    '[attr.role]': "variant() === 'error' ? 'alert' : 'status'",
  },
  template: `
    <svg class="cg-note__icon" [appIcon]="iconName()" size="lg"></svg>
    <div class="cg-note__body">
      @if (heading(); as text) {
        <p class="cg-note__title">{{ text }}</p>
      }
      <div class="cg-note__text"><ng-content /></div>
      <div class="cg-note__actions"><ng-content select="[cgNoteActions]" /></div>
    </div>
  `,
})
export class CgNoteComponent {
  readonly variant = input<CgNoteVariant>('info');
  readonly heading = input<string>();
  /** Troca o ícone padrão do estado (`clock`, `hourglass` ou `lock` no "aguardando"). No erro o ícone é sempre `circle-alert`. */
  readonly icon = input<IconName>();
  /** Variante compacta: o erro de ação junto do botão e a mensagem da folha (`cgSheetStatus`). */
  readonly compact = input(false, { transform: booleanAttribute });

  protected readonly iconName = computed<IconName>(() =>
    this.variant() === 'error' ? DEFAULT_ICON.error : (this.icon() ?? DEFAULT_ICON[this.variant()]),
  );
}
