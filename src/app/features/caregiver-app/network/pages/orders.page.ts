import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Clock } from '../../../../core/clock/clock.service';
import { dateOf } from '../../../../core/clock/date-utils';
import { ID } from '../../../../core/models';
import { CaregiverNetworkService, OrderView } from '../../../../core/network/caregiver-network.service';
import { IconComponent } from '../../../../shared/ui/display/icon.component';
import { FormFieldComponent } from '../../../../shared/ui/forms/form-field.component';
import { NxInputDirective } from '../../../../shared/ui/forms/input.directive';
import { PageChromeService } from '../../../../layout/state/page-chrome.service';
import { CaregiverContextService } from '../../state/caregiver-context.service';
import { dayMonth, formatDayShort, relativeDateTime } from '../../state/day-format';
import { CgEmptyComponent } from '../../ui/cg-empty.component';
import { CgHeroComponent } from '../../ui/cg-hero.component';
import { CgNoteComponent, CgNoteVariant } from '../../ui/cg-note.component';
import { CgRatingPairComponent, ratingPairMissing } from '../../ui/cg-rating-pair.component';
import { CgRatingValue } from '../../ui/cg-rating.component';
import { CgSealComponent, CgSealTone } from '../../ui/cg-seal.component';
import { CgSheetComponent } from '../../ui/cg-sheet.component';
import {
  OrderGroup,
  StatusView,
  categoryLabel,
  modalityLabel,
  orderGroupOf,
  requestStatusView,
} from '../state/network-copy';
import { ProviderAvatarComponent } from '../ui/provider-avatar.component';

type SheetMode = 'details' | 'cancel' | 'evaluate' | 'correct' | 'thanks';

/** O limite do comentário (RN-ARP-02) e a partir de quantos caracteres o contador passa a ser anunciado. */
const COMMENT_MAX = 500;
const COMMENT_ANNOUNCE_FROM = 450;

/**
 * A cor do selo da situação: nunca só cor (o ícone e o texto vêm juntos). O dourado é exclusivo do selo de bem avaliado
 * (docs/22-rodada-ux.md, E.3): "Concluído: aguardando a sua avaliação" usa o azul de cuidado.
 */
function sealToneOf(status: StatusView): CgSealTone {
  return status.variant === 'success' ? 'ok' : status.variant === 'info' ? 'care' : 'neutral';
}

interface OrderRow {
  id: ID;
  providerName: string;
  tone: CgSealTone;
  need: string;
  meta: string;
  status: StatusView;
  group: OrderGroup;
}

interface Banner {
  variant: CgNoteVariant;
  text: string;
}

/**
 * Meus pedidos (UX C15, `/cuidador/rede/pedidos`). Três grupos: **Precisa da sua avaliação**, **Em andamento** e **Anteriores**
 * (recolhido), cada pedido com a situação em texto e ícone, nunca só cor. Tocar no pedido abre a folha com o que foi pedido,
 * onde, a linha do tempo curta e as ações: **Cancelar pedido** (enviado ou aceito, com o efeito dito antes), **Avaliar** (duas
 * notas de 1 a 5 mais comentário, uma avaliação por serviço concluído) e **Corrigir minha avaliação** (até 7 dias, depois
 * "Prazo de correção encerrado."). `?avaliar=<id do pedido>` (de Hoje) abre a avaliação direto e `?pedido=<id>` abre o pedido.
 * Recusado: "O profissional não pôde atender." com "Ver outras opções de {necessidade}", sem culpa. A resposta do profissional é
 * registrada pela equipe. Nenhum dado interno do profissional aparece, nem avaliação ou comentário de outra pessoa.
 */
@Component({
  selector: 'app-cg-orders-page',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    IconComponent,
    FormFieldComponent,
    NxInputDirective,
    CgEmptyComponent,
    CgHeroComponent,
    CgNoteComponent,
    CgRatingPairComponent,
    CgSealComponent,
    CgSheetComponent,
    ProviderAvatarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .nx-order { display: grid; gap: 0.25rem; justify-items: start; }
      .nx-steps { margin: 0; padding-inline-start: 1.25rem; display: grid; gap: 0.25rem; }
      .nx-prev > summary { display: flex; align-items: center; gap: 0.5rem; min-height: var(--cg-target); padding: 0.5rem 0; font-family: var(--font-serif); font-size: var(--cg-fs-h2); color: var(--cg-heading); cursor: pointer; }
      .nx-prev[open] > summary { margin-bottom: 0.75rem; }
      .nx-sheet-block p { margin: 0; }
    `,
  ],
  template: `
    <app-cg-hero title="Meus pedidos" illustration="network" backLink="/cuidador/rede" backLabel="Rede" />
    <div class="cg-stack">
      @if (banner(); as b) {
        <app-cg-note [variant]="b.variant" data-role="result">{{ b.text }}</app-cg-note>
      }

      @if (rows().length === 0) {
        <app-cg-empty illustration="network" [headingLevel]="2" title="Você ainda não fez pedidos" text="Quando você pedir um serviço a um profissional da rede, ele aparece aqui.">
          <a class="btn" routerLink="/cuidador/rede/buscar">Buscar profissionais</a>
        </app-cg-empty>
      } @else {
        @if (toEvaluate().length > 0) {
          <section aria-labelledby="orders-evaluate" data-role="group-evaluate">
            <h2 class="cg-section__title" id="orders-evaluate">Aguardando a sua avaliação</h2>
            <ul class="cg-list">
              @for (row of toEvaluate(); track row.id) {
                <li>
                  <ng-container [ngTemplateOutlet]="orderRow" [ngTemplateOutletContext]="{ row: row }" />
                </li>
              }
            </ul>
          </section>
        }

        @if (inProgress().length > 0) {
          <section aria-labelledby="orders-open" data-role="group-open">
            <h2 class="cg-section__title" id="orders-open">Em andamento</h2>
            <ul class="cg-list">
              @for (row of inProgress(); track row.id) {
                <li>
                  <ng-container [ngTemplateOutlet]="orderRow" [ngTemplateOutletContext]="{ row: row }" />
                </li>
              }
            </ul>
          </section>
        }

        @if (previous().length > 0) {
          <details class="nx-prev" data-role="group-previous">
            <summary>Anteriores ({{ previous().length }})</summary>
            <ul class="cg-list">
              @for (row of previous(); track row.id) {
                <li>
                  <ng-container [ngTemplateOutlet]="orderRow" [ngTemplateOutletContext]="{ row: row }" />
                </li>
              }
            </ul>
          </details>
        }
      }
    </div>

    <ng-template #orderRow let-row="row">
      <button type="button" class="cg-row" data-role="order" [attr.data-order]="row.id" (click)="openRow(row)">
        <app-cg-provider-avatar [name]="row.providerName" size="lg" />
        <span class="cg-row__text nx-order">
          <span class="cg-row__title">{{ row.providerName }}</span>
          <span class="cg-row__desc">{{ row.need }}</span>
          <span class="cg-meta">{{ row.meta }}</span>
          <app-cg-seal [tone]="row.tone" [icon]="row.status.icon" data-role="status">{{ row.status.label }}</app-cg-seal>
        </span>
        <span class="cg-row__end"><svg appIcon="chevron-right"></svg></span>
      </button>
    </ng-template>

    <app-cg-sheet
      [heading]="heading()"
      [lead]="lead()"
      [size]="mode() === 'cancel' || mode() === 'thanks' ? 'sm' : 'md'"
      [open]="sheetOpen()"
      (openChange)="onSheetChange($event)"
    >
      @if (selected(); as o) {
        @switch (mode()) {
          @case ('details') {
            <div class="nx-sheet-block cg-stack cg-stack--tight" data-role="details">
              <dl class="cg-facts">
                <div class="cg-facts__row">
                  <svg appIcon="clipboard-list"></svg>
                  <dt>O que você pediu</dt>
                  <dd>{{ o.request.need }}</dd>
                </div>
                <div class="cg-facts__row">
                  <svg appIcon="map-pin"></svg>
                  <dt>Onde</dt>
                  <dd>{{ modality(o) }}</dd>
                </div>
                <div class="cg-facts__row">
                  <svg appIcon="info"></svg>
                  <dt>Situação</dt>
                  <dd><app-cg-seal [tone]="toneOf(o)" [icon]="statusOf(o).icon" data-role="detail-status">{{ statusOf(o).label }}</app-cg-seal></dd>
                </div>
              </dl>
              <ul class="nx-steps" aria-label="Linha do tempo do pedido">
                @for (step of stepLines(); track step) {
                  <li>{{ step }}</li>
                }
              </ul>
              @if (o.request.status === 'refused_by_provider') {
                <p data-role="refused">O profissional não pôde atender.</p>
                <a class="cg-link-btn" data-role="other-options" routerLink="/cuidador/rede/buscar" [queryParams]="{ categoria: o.request.specialty }" (click)="closeSheet()">
                  Ver outras opções de {{ category(o) }}
                </a>
              }
              @if (o.evaluation; as ev) {
                <p data-role="evaluation">
                  Você avaliou este serviço: {{ ev.technical }} de 5 na qualidade do serviço e {{ ev.punctuality }} de 5 na pontualidade e no atendimento.
                </p>
                @if (ev.canEdit) {
                  <p data-role="editable">Você pode corrigir a avaliação até {{ dayMonthLabel(ev.editableUntil) }}.</p>
                } @else {
                  <p data-role="editable">Prazo de correção encerrado.</p>
                }
              }
              @if (isOpen(o)) {
                <button type="button" class="cg-link-btn cg-sheet-link--danger" data-role="cancel" (click)="startCancel()">Cancelar pedido</button>
              }
            </div>
          }
          @case ('cancel') {
            <p data-role="cancel-effect">O profissional deixa de receber o seu pedido. Você pode solicitar novamente quando quiser.</p>
          }
          @case ('thanks') {
            <div class="cg-thanks" data-role="thanks">
              <span class="cg-thanks__mark" aria-hidden="true"><svg appIcon="heart-handshake" size="xl"></svg></span>
              <h3 class="cg-thanks__title" tabindex="-1">Agradecemos a sua avaliação</h3>
              @if (o.evaluation; as ev) {
                <p data-role="thanks-summary">
                  Você avaliou com {{ ev.technical }} a qualidade do serviço e com {{ ev.punctuality }} a pontualidade e o atendimento.
                </p>
                <p class="cg-meta" data-role="thanks-until">Você pode corrigir a avaliação até {{ dayMonthLabel(ev.editableUntil) }}.</p>
              }
            </div>
          }
          @default {
            <div class="nx-sheet-block cg-stack" data-role="evaluate">
              <p data-role="evaluate-what"><strong>O que você pediu:</strong> {{ o.request.need }}</p>
              <app-cg-rating-pair [(quality)]="quality" [(punctuality)]="punctuality" [showErrors]="tried()" />
              <app-form-field
                label="3. Deseja acrescentar um comentário?"
                optional
                hint="Não inclua dados de saúde nem nomes de outras pessoas."
                controlId="evaluation-comment"
              >
                <textarea appInput rows="3" [attr.maxlength]="commentMax" [value]="comment()" (input)="onComment($event)"></textarea>
                <span class="cg-meta cg-count" data-role="comment-count" [attr.aria-live]="comment().length >= commentAnnounceFrom ? 'polite' : 'off'">
                  {{ comment().length }} de {{ commentMax }} caracteres
                </span>
              </app-form-field>
              <p class="cg-meta" data-role="evaluate-privacy">A sua avaliação ajuda outras famílias. O profissional não vê o seu nome.</p>
            </div>
          }
        }
      }
      @if (failure(); as error) {
        <app-cg-note cgSheetStatus variant="error" compact data-role="failure">{{ error }}</app-cg-note>
      }
      @if (selected(); as o) {
        <ng-container cgSheetActions>
          @switch (mode()) {
            @case ('details') {
              @if (group(o) === 'evaluate') {
                <button type="button" class="btn btn--primary" data-role="evaluate" (click)="startEvaluate(o)">Avaliar</button>
              } @else if (o.evaluation?.canEdit) {
                <button type="button" class="btn btn--primary" data-role="correct" (click)="startCorrect(o)">Corrigir minha avaliação</button>
              }
              <button type="button" class="cg-link-btn" data-role="back" (click)="closeSheet()">Fechar</button>
            }
            @case ('cancel') {
              <button type="button" class="btn btn--danger-quiet" data-role="confirm-cancel" (click)="confirmCancel(o)">Cancelar pedido</button>
              <button type="button" class="cg-link-btn" data-role="back" (click)="closeSheet()">Manter pedido</button>
            }
            @case ('thanks') {
              <button type="button" class="btn" data-role="thanks-close" (click)="closeSheet()">Fechar</button>
            }
            @default {
              <!-- O botão fica sempre habilitado (UX F.5): sem uma das notas, o toque mostra o erro no bloco que falta e leva o foco a ele. -->
              <button type="button" class="btn btn--primary" data-role="send-evaluation" (click)="submitEvaluation(o)">
                {{ mode() === 'correct' ? 'Salvar correção' : 'Enviar avaliação' }}
              </button>
              <button type="button" class="cg-link-btn" data-role="back" (click)="closeSheet()">Cancelar</button>
            }
          }
        </ng-container>
      }
    </app-cg-sheet>
  `,
})
export class OrdersPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly network = inject(CaregiverNetworkService);
  private readonly clock = inject(Clock);
  private readonly chrome = inject(PageChromeService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly ctx = inject(CaregiverContextService);

  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  private readonly orders = computed<OrderView[]>(() => {
    const id = this.ctx.caregiverId();
    return id ? this.network.ordersOf(id) : [];
  });

  protected readonly rows = computed<OrderRow[]>(() => {
    const today = this.clock.today();
    return this.orders().map((o) => ({
      id: o.request.id,
      providerName: o.providerName,
      need: o.request.need,
      meta: `Pedido em ${formatDayShort(dateOf(o.request.requestedAt), today)} · ${categoryLabel(o.request.specialty)}`,
      status: requestStatusView(o.request),
      tone: sealToneOf(requestStatusView(o.request)),
      group: orderGroupOf(o.request),
    }));
  });
  protected readonly toEvaluate = computed(() => this.rows().filter((r) => r.group === 'evaluate'));
  protected readonly inProgress = computed(() => this.rows().filter((r) => r.group === 'open'));
  protected readonly previous = computed(() => this.rows().filter((r) => r.group === 'previous'));

  // ===== A folha =====

  protected readonly sheetOpen = signal(false);
  protected readonly mode = signal<SheetMode>('details');
  private readonly selectedId = signal<ID | null>(null);
  protected readonly selected = computed(() => this.orders().find((o) => o.request.id === this.selectedId()) ?? null);

  protected readonly quality = signal<CgRatingValue | null>(null);
  protected readonly punctuality = signal<CgRatingValue | null>(null);
  protected readonly comment = signal('');
  protected readonly failure = signal<string | null>(null);
  protected readonly banner = signal<Banner | null>(null);

  /** A pessoa já tocou em enviar: cada pergunta sem nota mostra a sua frase (o erro nunca fica só em aviso rápido). */
  protected readonly tried = signal(false);
  /** O agradecimento é de uma correção (o título da folha diz "Avaliação corrigida"). */
  private readonly corrected = signal(false);
  protected readonly commentMax = COMMENT_MAX;
  protected readonly commentAnnounceFrom = COMMENT_ANNOUNCE_FROM;

  /** A frase de apoio da folha de avaliar: quem e quando o serviço foi concluído (AC-R27-45). */
  protected readonly lead = computed(() => {
    const o = this.selected();
    const mode = this.mode();
    if (!o || (mode !== 'evaluate' && mode !== 'correct')) {
      return undefined;
    }
    const done = o.request.completedAt ? ` Serviço concluído em ${dayMonth(dateOf(o.request.completedAt))}.` : '';
    return `${o.providerName}.${done}`;
  });

  protected readonly heading = computed(() => {
    const selected = this.selected();
    switch (this.mode()) {
      case 'cancel':
        return 'Cancelar este pedido?';
      case 'evaluate':
        return 'Avaliar o serviço';
      case 'correct':
        return 'Corrigir a minha avaliação';
      case 'thanks':
        return this.corrected() ? 'Avaliação corrigida' : 'Avaliação enviada';
      default:
        return selected?.providerName ?? 'Pedido';
    }
  });

  constructor() {
    // Os links de Hoje e da ficha: `?avaliar=<pedido>` abre a avaliação e `?pedido=<pedido>` abre o pedido.
    effect(() => {
      const evaluateId = this.params().get('avaliar');
      const orderId = this.params().get('pedido');
      untracked(() => {
        if (evaluateId) {
          this.openFromLink(evaluateId, true);
        } else if (orderId) {
          this.openFromLink(orderId, false);
        }
      });
    });
  }

  private openFromLink(id: ID, evaluate: boolean): void {
    const order = this.orders().find((o) => o.request.id === id);
    if (!order) {
      return;
    }
    this.selectedId.set(id);
    this.resetForm();
    this.mode.set(evaluate && orderGroupOf(order.request) === 'evaluate' ? 'evaluate' : 'details');
    this.sheetOpen.set(true);
  }

  protected openRow(row: OrderRow): void {
    this.selectedId.set(row.id);
    this.resetForm();
    this.mode.set(row.group === 'evaluate' ? 'evaluate' : 'details');
    this.sheetOpen.set(true);
  }

  protected onSheetChange(open: boolean): void {
    this.sheetOpen.set(open);
    if (!open) {
      this.afterClose();
    }
  }

  protected closeSheet(): void {
    this.sheetOpen.set(false);
    this.afterClose();
  }

  /** Depois do agradecimento o pedido mudou de grupo (quem abriu a folha saiu do lugar): o foco vai ao título da página. */
  private afterClose(): void {
    this.clearLinkParams();
    if (this.mode() === 'thanks') {
      this.mode.set('details');
      this.chrome.focusHeading();
    }
  }

  private clearLinkParams(): void {
    if (this.params().has('avaliar') || this.params().has('pedido')) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { avaliar: null, pedido: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
  }

  private resetForm(): void {
    this.quality.set(null);
    this.punctuality.set(null);
    this.comment.set('');
    this.failure.set(null);
    this.tried.set(false);
  }

  // ===== Textos de cada pedido =====

  protected group(o: OrderView): OrderGroup {
    return orderGroupOf(o.request);
  }

  protected isOpen(o: OrderView): boolean {
    return this.group(o) === 'open';
  }

  protected statusOf(o: OrderView): StatusView {
    return requestStatusView(o.request);
  }

  protected toneOf(o: OrderView): CgSealTone {
    return sealToneOf(requestStatusView(o.request));
  }

  protected modality(o: OrderView): string {
    return modalityLabel(o.request.modality);
  }

  protected category(o: OrderView): string {
    return categoryLabel(o.request.specialty);
  }

  protected readonly dayMonthLabel = dayMonth;

  /** A linha do tempo curta do pedido aberto na folha. */
  protected readonly stepLines = computed(() => {
    const o = this.selected();
    return o ? this.steps(o) : [];
  });

  /** A linha do tempo curta: enviado, a resposta e a conclusão. */
  private steps(o: OrderView): string[] {
    const today = this.clock.today();
    const r = o.request;
    const lines = [`Pedido enviado ${relativeDateTime(r.requestedAt, today)}.`];
    if (r.respondedAt) {
      const label =
        r.status === 'accepted' || r.status === 'completed' || r.status === 'evaluated'
          ? 'Aceito'
          : r.status === 'cancelled_by_user'
            ? 'Cancelado por você'
            : r.status === 'cancelled_by_provider'
              ? 'Cancelado pelo profissional'
              : 'O profissional respondeu';
      lines.push(`${label} ${relativeDateTime(r.respondedAt, today)}.`);
    }
    if (r.completedAt) {
      lines.push(`Serviço concluído ${relativeDateTime(r.completedAt, today)}.`);
    }
    return lines;
  }

  // ===== Ações =====

  protected startCancel(): void {
    this.failure.set(null);
    this.mode.set('cancel');
    this.focusSheet(true);
  }

  protected confirmCancel(o: OrderView): void {
    const result = this.network.cancelRequest(this.ctx.requireCaregiverId(), o.request.id);
    if (!result.ok) {
      this.failure.set(result.error);
      return;
    }
    this.closeSheet();
    this.mode.set('details');
    const message = 'Pedido cancelado. Você pode solicitar novamente quando quiser.';
    this.banner.set({ variant: 'soft', text: message });
  }

  protected startEvaluate(o: OrderView): void {
    this.resetForm();
    this.selectedId.set(o.request.id);
    this.mode.set('evaluate');
    this.focusSheet(false);
  }

  protected startCorrect(o: OrderView): void {
    const ev = o.evaluation;
    this.resetForm();
    this.quality.set((ev?.technical as CgRatingValue | undefined) ?? null);
    this.punctuality.set((ev?.punctuality as CgRatingValue | undefined) ?? null);
    this.comment.set(ev?.comment ?? '');
    this.mode.set('correct');
    this.focusSheet(false);
  }

  protected onComment(event: Event): void {
    this.comment.set((event.target as HTMLTextAreaElement).value);
  }

  protected submitEvaluation(o: OrderView): void {
    this.tried.set(true);
    this.failure.set(null);
    // Sem uma das notas nada é enviado: o erro aparece dentro da pergunta que falta e o foco vai à primeira nota dela (AC-R27-49).
    const missing = ratingPairMissing(this.quality(), this.punctuality());
    if (missing.firstId) {
      this.focusIn(`#${missing.firstId} input`);
      return;
    }
    const caregiverId = this.ctx.requireCaregiverId();
    const input = { technical: this.quality(), punctuality: this.punctuality(), comment: this.comment() };
    const correcting = this.mode() === 'correct';
    const result = correcting
      ? this.network.correctEvaluation(caregiverId, o.request.id, input)
      : this.network.evaluate(caregiverId, o.request.id, input);
    if (!result.ok) {
      this.failure.set(result.error);
      return;
    }
    // O agradecimento fica na MESMA folha (o corpo troca e a folha vira leitura): ele substitui a faixa no alto da lista.
    this.banner.set(null);
    this.corrected.set(correcting);
    this.mode.set('thanks');
    this.focusIn('.cg-thanks__title');
  }

  private focusIn(selector: string): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>(`dialog[open] ${selector}`)?.focus(),
      { injector: this.injector },
    );
  }

  /** Dentro da folha aberta, a troca de passo leva o foco ao título (ou ao botão seguro, no cancelamento). */
  private focusSheet(safe: boolean): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement.querySelector('dialog[open]');
        const target = safe
          ? (root?.querySelector('.cg-sheet__footer button:last-of-type') as HTMLElement | null)
          : (root?.querySelector('.cg-sheet__title') as HTMLElement | null);
        target?.focus();
      },
      { injector: this.injector },
    );
  }
}
