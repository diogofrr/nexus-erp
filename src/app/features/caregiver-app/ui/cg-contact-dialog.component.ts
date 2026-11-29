import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Clock } from '../../../core/clock/clock.service';
import { Channel } from '../../../core/models';
import { IconComponent } from '../../../shared/ui/display/icon.component';
import { copyOrSelect } from '../../../shared/ui/util/clipboard';
import { CaregiverContextService } from '../state/caregiver-context.service';
import { ContactDialogService } from '../state/contact-dialog.service';
import { COPY_EMAIL_FAILED, COPY_NUMBER_FAILED, EMAIL_COPIED, NUMBER_COPIED } from '../state/copy-feedback';
import {
  ContactChannel,
  PROTOTYPE_CALL_NOTICE,
  contactChannels,
} from '../state/nexus-contact';
import { CgIconBadgeComponent } from './cg-icon-badge.component';
import { CgSealComponent } from './cg-seal.component';
import { CgSheetComponent } from './cg-sheet.component';

/**
 * Folha "Fale conosco" (docs/22-rodada-ux.md, B.5; decisão 6 do contexto): o caminho para a nossa equipe por telefone,
 * WhatsApp, aplicativo ou e-mail, SEM ligar de verdade. O canal que a pessoa prefere vem primeiro, com o selo "Seu
 * canal preferido". Cada item diz o prazo de resposta (RN-CAN-02) e tem UMA ação: "Copiar número", "Copiar e-mail" ou
 * "Escrever mensagem" (leva a Falar com a Nexus). Nenhum `tel:` nem `wa.me`. Fechado fora do horário comercial, o
 * telefone avisa quando abre.
 *
 * Em tela de celular a folha é curta (CXC-016): só o canal preferido e o telefone ficam à vista; os outros ficam atrás de
 * "Ver outros canais". De 768 px em diante os quatro aparecem (a lista existe sempre no HTML; o CSS a mostra). O e-mail
 * não quebra no meio; o resultado de "Copiar" aparece junto do botão tocado, e a falha em cor de aviso. No fim, UMA linha
 * de segurança ("Em emergência de saúde, ligue 192 (SAMU)."), no lugar dos dois avisos empilhados.
 *
 * O shell monta UMA instância; qualquer tela abre por `ContactDialogService.open()`.
 */
@Component({
  selector: 'app-cg-contact-dialog',
  imports: [NgTemplateOutlet, RouterLink, IconComponent, CgIconBadgeComponent, CgSealComponent, CgSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cg-sheet heading="Fale conosco" [open]="service.isOpen()" (openChange)="onOpenChange($event)">
      <p class="cg-contact__lead">Escolha o canal de sua preferência.</p>
      <ul class="cg-contact__list" data-role="main-channels">
        @for (channel of mainChannels(); track channel.channel) {
          <ng-container [ngTemplateOutlet]="item" [ngTemplateOutletContext]="{ channel: channel }" />
        }
      </ul>
      @if (otherChannels().length > 0) {
        <div class="cg-contact__toggle">
          <button
            type="button"
            class="cg-link-btn"
            data-role="more-ways"
            [attr.aria-expanded]="moreOpen()"
            aria-controls="cg-contact-more"
            (click)="moreOpen.set(!moreOpen())"
          >
            {{ moreOpen() ? 'Ocultar outros canais' : 'Ver outros canais' }}
          </button>
        </div>
        <ul class="cg-contact__list cg-contact__more" id="cg-contact-more" data-role="more-channels" [hidden]="!moreOpen()">
          @for (channel of otherChannels(); track channel.channel) {
            <ng-container [ngTemplateOutlet]="item" [ngTemplateOutletContext]="{ channel: channel }" />
          }
        </ul>
      }
      <p class="cg-contact__safety" data-role="safety">
        <svg appIcon="phone" size="sm"></svg><span>Em emergência de saúde, ligue 192 (SAMU).</span>
      </p>
      <ng-container cgSheetActions>
        <button type="button" class="btn" data-role="contact-close" (click)="service.close()">Fechar</button>
      </ng-container>
    </app-cg-sheet>

    <!-- Um canal: emblema, nome e selo, prazo, valor, UMA ação e o resultado junto do botão tocado. -->
    <ng-template #item let-channel="channel">
      <li class="cg-contact__item" [attr.data-channel]="channel.channel">
        <app-cg-icon-badge [icon]="channel.icon" />
        <div class="cg-contact__text">
          <p class="cg-contact__name">
            <span>{{ channel.label }}</span>
            @if (channel.channel === ctx.preferredChannel()) {
              <app-cg-seal tone="care" data-role="preferred">Seu canal preferido</app-cg-seal>
            }
          </p>
          <p class="cg-contact__answer">{{ channel.answer }}</p>
          @if (channel.closedNote; as closed) {
            <p class="cg-contact__closed">{{ closed }}</p>
          }
          @if (channel.value; as value) {
            <p
              class="cg-contact__value"
              [class.cg-contact__value--email]="channel.channel === 'email'"
              [attr.data-role]="'value-' + channel.channel"
            >{{ value }}</p>
          }
          @if (channel.action === 'write_message') {
            <a class="btn cg-contact__action" routerLink="/cuidador/mais/ajuda" (click)="service.close()">
              {{ channel.actionLabel }}
            </a>
          } @else {
            <button type="button" class="btn cg-contact__action" (click)="copy(channel)">
              <svg appIcon="copy" size="sm"></svg>{{ channel.actionLabel }}
            </button>
          }
          @if (feedback(); as note) {
            @if (note.channel === channel.channel) {
              <!-- A frase fica JUNTO do botão que a pessoa tocou; a falha em cor de aviso (CXC-016). -->
              <p class="cg-contact__status" [class.cg-contact__status--warn]="!note.ok" role="status" aria-live="polite">{{ note.text }}</p>
            }
          }
          @if (channel.channel === 'phone') {
            <p class="cg-meta" data-role="prototype-call">{{ prototypeCall }}</p>
          }
        </div>
      </li>
    </ng-template>
  `,
})
export class CgContactDialogComponent {
  protected readonly service = inject(ContactDialogService);
  protected readonly ctx = inject(CaregiverContextService);
  private readonly clock = inject(Clock);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly prototypeCall = PROTOTYPE_CALL_NOTICE;
  /** Aviso depois de copiar (ou de não conseguir copiar), com o canal em que a pessoa tocou. */
  protected readonly feedback = signal<{ channel: Channel; text: string; ok: boolean } | null>(null);
  /** "Ver outros canais" aberto? Começa fechado. */
  protected readonly moreOpen = signal(false);

  protected readonly channels = computed<ContactChannel[]>(() =>
    contactChannels(this.ctx.preferredChannel(), this.clock.now()),
  );
  /** À vista: o canal preferido (primeiro) e o telefone. */
  protected readonly mainChannels = computed(() =>
    this.channels().filter((c) => c.channel === this.ctx.preferredChannel() || c.channel === 'phone'),
  );
  protected readonly otherChannels = computed(() => {
    const main = new Set(this.mainChannels().map((c) => c.channel));
    return this.channels().filter((c) => !main.has(c.channel));
  });

  protected onOpenChange(open: boolean): void {
    if (open) {
      this.service.open();
    } else {
      this.service.close();
      this.feedback.set(null);
      this.moreOpen.set(false);
    }
  }

  /**
   * Copia o número ou o e-mail. Se o navegador negar, o número fica SELECIONADO e a frase diz como copiar na mão
   * (AC-CG-161, UX C19).
   */
  protected async copy(channel: ContactChannel): Promise<void> {
    if (!channel.value) {
      return;
    }
    const email = channel.action === 'copy_email';
    const element = this.host.nativeElement.querySelector(`[data-role="value-${channel.channel}"]`);
    const copied = await copyOrSelect(channel.value, element, this.doc);
    this.feedback.set({
      channel: channel.channel,
      ok: copied,
      text: copied ? (email ? EMAIL_COPIED : NUMBER_COPIED) : email ? COPY_EMAIL_FAILED : COPY_NUMBER_FAILED,
    });
  }
}
