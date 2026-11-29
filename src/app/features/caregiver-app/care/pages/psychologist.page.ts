import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ID, ISODate, SessionModality } from '@core/models';
import { FormFieldComponent, IconComponent, IconName, NxInputDirective } from '@shared/ui';
import { PageChromeService } from '@layout/state/page-chrome.service';
import { ToastService } from '@shared/ui/overlay';
import { ContactDialogService } from '../../state/contact-dialog.service';
import { HistoryLayersService } from '../../state/history-layers.service';
import { FORMAT_LABEL } from '../../state/format-labels';
import { CgCardComponent } from '../../ui/cg-card.component';
import { CgChoiceGroupComponent } from '../../ui/cg-choice-group.component';
import { CgEmergencyNoteComponent } from '../../ui/cg-emergency-note.component';
import { CgEmptyComponent } from '../../ui/cg-empty.component';
import { CgFieldErrorComponent } from '../../ui/cg-field-error.component';
import { CgHeroComponent } from '../../ui/cg-hero.component';
import { CgNoteComponent } from '../../ui/cg-note.component';
import { CgRowComponent } from '../../ui/cg-row.component';
import { CgSealComponent } from '../../ui/cg-seal.component';
import { CgSheetComponent } from '../../ui/cg-sheet.component';
import { CgStepsComponent } from '../../ui/cg-steps.component';
import { fullWhenText } from '../state/booking-view';
import {
  ADDRESS_REQUIRED,
  BOOKING_DONE_NEXT,
  BOOKING_DONE_TITLE,
  CANCEL_FREE,
  CANCEL_LATE,
  FORMAT_NOTICE,
  FORMAT_OPTIONS,
  KIND_OPTIONS,
  KIND_REQUIRED,
  KindChoice,
  NO_SLOTS_TEXT,
  NO_SLOTS_TITLE,
  PAYMENT_NOTE,
  PICK_REQUIRED,
  RESCHEDULE_DONE_TITLE,
  RESCHEDULE_FREE,
  RESCHEDULE_LATE,
} from '../state/care-labels';
import { Conversation, ConversationsService, DayGroup, PersonOption, SlotOption } from '../state/conversations.service';

type Mode = 'home' | 'format' | 'slots' | 'done';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** O que a tela de sucesso mostra: o título, o que foi pedido e o próximo passo (docs/22-rodada-ux.md, C.6). */
interface DoneView {
  title: string;
  what: string;
}

/**
 * Conversar com um psicólogo (UX C8, B4; RN-ATD-02 a 05, 07, 09 a 12, 15, 16, 19, 20, RN-PLN-12 e 19; rodada de 27/11/2026,
 * docs/22-rodada-ux.md, seção C, AC-R27-33 a 43). Marcar, ver, remarcar e cancelar as conversas com os psicólogos da Nexus,
 * em 2 passos numerados, a folha de resumo e a tela de sucesso:
 *
 * 1. **Formato**, em cartões: tocar escolhe e avança.
 * 2. **Dia e horário**: "Com quem" (opcional), o dia em faixa de fichas (só os dias com horário) e os horários DAQUELE dia,
 *    um cartão por pessoa, com o nome completo de quem atende sempre à vista (AC-R27-03 e 35), separados em manhã, tarde
 *    e noite. Nunca aparecem horários de dois dias na mesma tela (AC-R27-34). Nada vem marcado: o aplicativo não escolhe
 *    dia nem horário pela pessoa. Quem avança é o botão "Continuar", nunca a ficha.
 *
 * - **docs/20**: só Cuida e Sustenta marcam. Dentro da cota do mês a conversa custa R$ 0,00 e o resumo diz "Incluída no seu
 *   plano (1 de 2 neste mês)"; além da cota é avulsa, com o valor e o aviso. Para Livre e Essencial a tela não existe: a rota
 *   redireciona para a porta de Cuidar de mim (`sessionPlanGuard`, decisão do líder). Quem mudou de plano depois de marcar
 *   continua podendo cancelar o que já tinha (a tela nunca deixa marcar nem remarcar sem o plano).
 * - A confirmação (a folha de resumo, com o valor) vem SEMPRE antes de gravar; "O que você procura?" vem sem nada
 *   marcado e não deixa gravar sem uma das 3 opções (RN-ATD-19, S-07).
 * - Os horários de prioridade de agenda aparecem como os outros, sem etiqueta e sem motivo (RN-ATD-12); quem não tem
 *   direito a eles nem os vê. A ordem dos cartões é a alfabética, nunca a da prioridade.
 * - Cancelar com 24 horas ou mais não tem custo; com menos, a folha diz ANTES que o horário fica registrado como falta
 *   (RN-ATD-16). Remarcar só libera o horário antigo depois de marcar o novo.
 * - O que a regra faz vem do núcleo (`SessionBookingService`); a tela só lê e confirma.
 *
 * O desenho dos passos, da faixa de dias, das fichas de horário e da tela de sucesso está em
 * `src/styles/caregiver/_booking.scss`.
 */
@Component({
  selector: 'app-psychologist-page',
  imports: [
    RouterLink,
    CgHeroComponent,
    CgStepsComponent,
    CgCardComponent,
    CgRowComponent,
    CgSealComponent,
    CgNoteComponent,
    CgSheetComponent,
    CgChoiceGroupComponent,
    CgEmergencyNoteComponent,
    CgEmptyComponent,
    CgFieldErrorComponent,
    FormFieldComponent,
    NxInputDirective,
    IconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .conv__next { display: flex; align-items: flex-start; gap: 1rem; }
      .conv__next > div:last-child { min-inline-size: 0; display: grid; gap: 0.25rem; }
      .conv__date { display: grid; grid-template-rows: auto 1fr; flex: none; inline-size: 4rem; border-radius: 1rem; overflow: hidden; text-align: center; background: var(--cg-surface); box-shadow: inset 0 0 0 1px var(--cg-acc-strong), var(--cg-shadow-1); }
      .conv__mon { padding: 0.125rem 0; background: var(--cg-acc-solid); color: #ffffff; font-size: var(--cg-fs-caption); font-weight: var(--fw-semibold); text-transform: uppercase; letter-spacing: 0.08em; }
      .conv__dom { padding: 0.25rem 0 0.375rem; color: var(--cg-acc-ink); font-family: var(--font-serif); font-size: calc(1.875rem * min(var(--cg-zoom), 1.15)); line-height: 1.1; font-variant-numeric: tabular-nums; }
      .conv__when { margin: 0; font-size: var(--cg-fs-lead); font-weight: 600; color: var(--cg-heading); }
      .conv__line { margin: 0; overflow-wrap: anywhere; }
      .conv__status { margin: 0; font-weight: 600; color: var(--cg-heading); }
      .conv__more { border: 0; border-radius: var(--cg-radius-card); background: var(--cg-surface); box-shadow: var(--cg-shadow-1); }
      .conv__more > summary { min-height: var(--cg-target); display: flex; align-items: center; padding: 0.75rem 1rem; font-weight: 600; cursor: pointer; }
      .conv__more .cg-list { border: 0; border-top: 1px solid var(--cg-border-subtle); border-radius: 0; }
    `,
  ],
  template: `
    @switch (mode()) {
      @case ('home') {
        <app-cg-hero
          title="Conversar com um psicólogo"
          description="As conversas são com psicólogos da Nexus, com registro no conselho de Psicologia."
          illustration="chat"
          backLink="/cuidador/cuidar-de-mim"
          backLabel="Cuidar de mim"
        />
      }
      @case ('format') {
        <!-- Um cabeçalho de passo só: "Voltar", o contador, a barra e o título do passo, que é o h1 da tela. -->
        <app-cg-steps [current]="1" [total]="2" title="Qual formato você prefere?" (back)="goBack()" />
      }
      @case ('slots') {
        <app-cg-steps
          [current]="2"
          [total]="2"
          [showCount]="!rescheduling()"
          [title]="rescheduling() ? 'Escolha o novo dia e o novo horário' : 'Escolha o dia e o horário'"
          (back)="goBack()"
        />
      }
    }

    <div class="cg-stack">
      @switch (mode()) {
        @case ('home') {
          <!-- Livre e Essencial nem chegam aqui: a rota redireciona para a porta (decisão do líder, docs/20). -->
          @if (canBook()) {
            <p class="cg-tags" data-role="quota"><app-cg-seal icon="calendar-check">{{ monthText() }}</app-cg-seal></p>
          }

          @if (conversations.all().length === 0) {
            @if (canBook()) {
            <app-cg-empty
              illustration="chat"
              [headingLevel]="2"
              title="Você ainda não marcou nenhuma conversa"
              text="Escolha o formato e o horário. Leva poucos minutos."
            >
              <button type="button" class="btn btn--primary" data-role="start-booking" (click)="start()">Marcar uma conversa</button>
            </app-cg-empty>
            }
          } @else {
            @if (conversations.next(); as next) {
              <app-cg-card title="Sua próxima conversa">
                <div class="conv__next" data-role="next-conversation">
                  <span class="conv__date" aria-hidden="true">
                    <span class="conv__mon">{{ tile(next.startAt).month }}</span>
                    <span class="conv__dom">{{ tile(next.startAt).day }}</span>
                  </span>
                  <div>
                    <p class="conv__when">{{ next.whenText }}</p>
                    <p class="conv__line">Com {{ next.psychologistName }}</p>
                    <p class="conv__line">{{ next.formatLabel }} · {{ next.kindLabel }}</p>
                    <p class="conv__status" data-role="next-status">{{ next.statusText }}</p>
                  </div>
                </div>
                <button cgCardFooter type="button" class="cg-link-btn" (click)="openDetail(next)">Ver ou alterar esta conversa</button>
              </app-cg-card>
            }
            @if (others().length > 0) {
              <section aria-labelledby="conv-others">
                <h2 class="cg-section__title" id="conv-others">Outras conversas marcadas</h2>
                <ul class="cg-list" data-role="other-conversations">
                  @for (item of others(); track item.id) {
                    <li>
                      <app-cg-row
                        [title]="item.whenText"
                        [description]="'Com ' + item.psychologistName + ' · ' + item.kindLabel + ' · ' + item.statusText"
                        icon="calendar-days"
                        (activated)="openDetail(item)"
                      />
                    </li>
                  }
                </ul>
              </section>
            }
            @if (canBook()) {
              <div class="cg-actions">
                <button type="button" class="btn btn--primary" data-role="start-booking" (click)="start()">Marcar uma conversa</button>
              </div>
            }
            @if (conversations.previous().length > 0) {
              <details class="conv__more" data-role="previous">
                <summary>Conversas anteriores ({{ conversations.previous().length }})</summary>
                <ul class="cg-list">
                  @for (item of conversations.previous(); track item.id) {
                    <li>
                      <app-cg-row
                        [title]="item.dayText + ', às ' + item.time"
                        [description]="item.kindLabel + ' · ' + item.statusText"
                        (activated)="openDetail(item)"
                      />
                    </li>
                  }
                </ul>
              </details>
            }
          }
          <app-cg-emergency-note />
        }

        @case ('format') {
          <ul class="cg-format" data-role="formats">
            @for (option of formats; track option.value) {
              <li>
                <button
                  type="button"
                  class="cg-format__card"
                  [class.is-chosen]="format() === option.value"
                  [attr.data-format]="option.value"
                  (click)="chooseFormat(option.value)"
                >
                  <span class="cg-badge cg-badge--lg" aria-hidden="true"><svg [appIcon]="option.icon" size="lg"></svg></span>
                  <span class="cg-format__text">
                    <span class="cg-format__title">{{ option.label }}</span>
                    <span class="cg-format__hint">{{ option.hint }}</span>
                    @if (format() === option.value) {
                      <app-cg-seal icon="check" data-role="format-chosen">Escolhido</app-cg-seal>
                    }
                  </span>
                  <svg class="cg-format__go" appIcon="chevron-right"></svg>
                </button>
              </li>
            }
          </ul>
          <app-cg-emergency-note />
        }

        @case ('slots') {
          @if (format() === 'in_person_coworking' && conversations.room(); as room) {
            <app-cg-note variant="soft" icon="building-2"><span data-role="room">{{ room.name }}, {{ room.address }}</span></app-cg-note>
          }
          @if (format() === 'in_person_home') {
            <app-form-field label="Endereço da conversa" controlId="conv-address" [error]="addressError()" [forceErrors]="true">
              <input appInput autocomplete="street-address" [value]="address()" (input)="onAddress($event)" />
            </app-form-field>
          }
          @if (allDays().length === 0) {
            <app-cg-empty illustration="calendar" [headingLevel]="2" [title]="noSlotsTitle" [text]="noSlots" data-role="no-slots">
              @if (!rescheduling()) {
                <button type="button" class="btn btn--primary" data-role="other-format" (click)="goBack()">Escolher outro formato</button>
              }
              <button type="button" class="btn" (click)="contact.open()">Fale conosco</button>
            </app-cg-empty>
          } @else {
            <!-- O filtro é só o nome: sem foto e sem descrição (não é vitrine de profissionais). -->
            <div class="field">
              <label class="field__label" for="conv-who">Com quem<span class="field__opt"> (opcional)</span></label>
              <select class="select" id="conv-who" data-role="who-filter" (change)="onWho($event)">
                <option value="" [selected]="who() === null">Qualquer pessoa da equipe</option>
                @for (person of whoOptions(); track person.id) {
                  <option [value]="person.id" [selected]="who() === person.id">{{ person.name }}</option>
                }
              </select>
            </div>
            <p class="sr-only" role="status" aria-live="polite" data-role="slots-live">{{ live() }}</p>

            @if (days().length === 0) {
              <app-cg-empty
                illustration="calendar"
                [headingLevel]="2"
                [title]="whoName() + ' não tem horários neste formato'"
                [text]="'Não há horários com ' + whoName() + ' nos próximos 14 dias.'"
                data-role="no-slots-who"
              >
                <button type="button" class="btn btn--primary" data-role="all-people" (click)="clearWho()">Ver todas as pessoas da equipe</button>
              </app-cg-empty>
            } @else {
              <fieldset class="cg-days" data-role="days" [attr.aria-describedby]="pickError() ? 'conv-pick-error' : null">
                <legend class="cg-days__legend">Dia</legend>
                <div class="cg-days__list">
                  @for (option of days(); track option.date) {
                    <label class="cg-day" [class.is-selected]="day() === option.date">
                      <input
                        class="cg-day__input"
                        type="radio"
                        name="conv-day"
                        data-role="day"
                        [attr.data-date]="option.date"
                        [checked]="day() === option.date"
                        [attr.aria-label]="option.chip.aria"
                        (change)="chooseDay(option)"
                      />
                      @if (day() === option.date) {
                        <svg class="cg-day__check" appIcon="check" size="sm"></svg>
                      }
                      <span class="cg-day__dow" aria-hidden="true">{{ option.chip.dow }}</span>
                      <span class="cg-day__num" aria-hidden="true">{{ option.chip.num }}</span>
                      <span class="cg-day__mon" aria-hidden="true">{{ option.chip.mon }}</span>
                    </label>
                  }
                </div>
              </fieldset>

              @if (selectedDay(); as chosen) {
                <fieldset class="cg-times" data-role="times" [attr.aria-describedby]="pickError() ? 'conv-pick-error' : null">
                  <legend class="cg-times__legend" data-role="times-legend">Horários de {{ chosen.chip.full }}</legend>
                  @for (person of chosen.people; track person.psychologistId) {
                    <section class="cg-times__who" [attr.aria-labelledby]="'conv-n-' + person.psychologistId" data-role="times-who">
                      <h3 class="cg-times__name" [id]="'conv-n-' + person.psychologistId">{{ person.name }}</h3>
                      @for (period of person.periods; track period.key) {
                        <div class="cg-times__row" [attr.data-period]="period.key">
                          <p class="cg-times__period" [id]="'conv-p-' + person.psychologistId + '-' + period.key">
                            <svg [appIcon]="period.icon" size="sm"></svg>{{ period.label }}
                          </p>
                          <div
                            class="cg-times__grid"
                            role="group"
                            [attr.aria-labelledby]="'conv-n-' + person.psychologistId + ' conv-p-' + person.psychologistId + '-' + period.key"
                          >
                            @for (slot of period.slots; track slot.slotId) {
                              <label class="cg-time" [class.is-selected]="currentPick()?.slotId === slot.slotId">
                                <input
                                  class="cg-time__input"
                                  type="radio"
                                  name="conv-slot"
                                  data-role="slot"
                                  [checked]="currentPick()?.slotId === slot.slotId"
                                  [attr.aria-label]="slot.label"
                                  (change)="pick(slot)"
                                />
                                <span class="cg-time__text" aria-hidden="true">
                                  @if (currentPick()?.slotId === slot.slotId) {
                                    <svg appIcon="check" size="sm"></svg>
                                  }
                                  {{ slot.time }}
                                </span>
                              </label>
                            }
                          </div>
                        </div>
                      }
                    </section>
                  }
                </fieldset>
              } @else {
                <p class="cg-muted" data-role="pick-day-hint">Escolha um dia para ver os horários.</p>
              }

              @if (pickError(); as problem) {
                <app-cg-field-error errorId="conv-pick-error" data-role="pick-error">{{ problem }}</app-cg-field-error>
              }
              <!-- O botão nunca fica desabilitado: sem dia ou sem horário, o toque mostra o erro e leva o foco ao que falta. -->
              <div class="cg-action-bar">
                <button type="button" class="btn btn--primary" data-role="continue" (click)="proceed()">Continuar</button>
              </div>
            }
          }
          <app-cg-emergency-note />
        }

        @case ('done') {
          @if (done(); as result) {
            <section class="cg-done" aria-labelledby="conv-done-title" data-role="done">
              <span class="cg-done__mark" aria-hidden="true"><svg appIcon="calendar-check" size="xl"></svg></span>
              <h1 class="cg-done__title" id="conv-done-title" tabindex="-1">{{ result.title }}</h1>
              <p class="cg-done__what" data-role="confirmation">{{ result.what }}</p>
              <p class="cg-done__next" data-role="confirmation-next">{{ doneNext }}</p>
              <div class="cg-actions">
                <a class="btn btn--primary" routerLink="/cuidador/rotina/agenda">Ver na agenda</a>
                <button type="button" class="cg-link-btn" data-role="back-to-conversations" (click)="backToHome()">Voltar para as minhas conversas</button>
              </div>
            </section>
          }
          <app-cg-emergency-note />
        }
      }
    </div>

    <!-- Resumo antes de gravar (formulário: a ação segura é "Escolher outro horário", que mantém o dia e o filtro) -->
    <app-cg-sheet [heading]="rescheduling() ? 'Confirme o novo horário' : 'Confirme a conversa'" [(open)]="summaryOpen">
      @if (picked(); as slot) {
        <dl class="cg-facts" data-role="summary">
          <div class="cg-facts__row" data-role="summary-when">
            <svg appIcon="calendar-clock"></svg>
            <dt>Quando</dt>
            <dd>{{ pickedWhen() }} (1 hora)</dd>
          </div>
          <div class="cg-facts__row" data-role="summary-who">
            <svg appIcon="user-round"></svg>
            <dt>Com quem</dt>
            <dd>{{ psychologistLine() }}</dd>
          </div>
          <div class="cg-facts__row" data-role="summary-how">
            <svg [appIcon]="formatIcon()"></svg>
            <dt>Como</dt>
            <dd>{{ formatLabel() }}</dd>
          </div>
          @if (placeText(); as place) {
            <div class="cg-facts__row" data-role="summary-place">
              <svg appIcon="map-pin"></svg>
              <dt>Onde</dt>
              <dd>{{ place }}</dd>
            </div>
          }
          <div class="cg-facts__row cg-facts__row--total" data-role="summary-price">
            <svg appIcon="wallet"></svg>
            <dt>Valor</dt>
            @if (price().included) {
              <dd data-role="summary-included">{{ price().quotaText }}</dd>
            } @else {
              <dd data-role="summary-quota">{{ price().quotaText }}</dd>
            }
            <dd class="cg-facts__total" data-role="summary-total">Total: {{ price().totalText }}</dd>
          </div>
        </dl>
        @if (rescheduling()) {
          <app-cg-note variant="soft" icon="clock"><span data-role="summary-effect">{{ rescheduleEffect() }}</span></app-cg-note>
        } @else {
          <div data-role="summary-kind">
            <app-cg-choice-group legend="O que você procura?" [options]="kinds" [value]="kind()" (valueChange)="chooseKind($event)" />
            @if (kindError(); as problem) {
              <app-cg-field-error role="alert" data-role="kind-error">{{ problem }}</app-cg-field-error>
            }
          </div>
        }
        @if (formatNotice(); as notice) {
          <app-cg-note variant="info" icon="info"><span data-role="summary-notice">{{ notice }}</span></app-cg-note>
        }
        @if (!price().included) {
          <p class="cg-meta" data-role="summary-payment">{{ paymentNote }}</p>
        }
      }
      @if (sheetError(); as problem) {
        <app-cg-note cgSheetStatus variant="error" compact><span data-role="summary-error">{{ problem }}</span></app-cg-note>
      }
      <ng-container cgSheetActions>
        @if (slotGone()) {
          <!-- O horário foi tomado nesse meio tempo (AC-R27-41): a lista por trás já voltou atualizada, com o formato e o dia. -->
          <button type="button" class="btn btn--primary" data-role="pick-another" (click)="chooseAnother()">Escolher outro horário</button>
        } @else {
          <button type="button" class="btn btn--primary" data-role="confirm-booking" (click)="confirm()">
            {{ rescheduling() ? 'Salvar novo horário' : 'Marcar conversa' }}
          </button>
          <button type="button" class="cg-link-btn" data-role="pick-another" (click)="chooseAnother()">Escolher outro horário</button>
        }
      </ng-container>
    </app-cg-sheet>

    <!-- Detalhe da conversa (leitura): os fatos em lista com rótulo e ícone (AC-R27-29) -->
    <app-cg-sheet heading="Sua conversa" [(open)]="detailOpen">
      @if (detail(); as c) {
        <dl class="cg-facts" data-role="detail">
          <div class="cg-facts__row">
            <svg appIcon="calendar-clock"></svg>
            <dt>Quando</dt>
            <dd data-role="detail-when">{{ c.whenText }}</dd>
          </div>
          <div class="cg-facts__row">
            <svg appIcon="user-round"></svg>
            <dt>Com quem</dt>
            <dd data-role="detail-who">{{ c.psychologistName }}, {{ c.psychologistRole }}@if (c.crp) { ({{ c.crp }}, fictício)}</dd>
          </div>
          <div class="cg-facts__row">
            <svg [appIcon]="iconOf(c.format)"></svg>
            <dt>Como</dt>
            <dd data-role="detail-how">{{ c.formatLabel }} · {{ c.kindLabel }}</dd>
          </div>
          @if (c.place) {
            <div class="cg-facts__row">
              <svg appIcon="map-pin"></svg>
              <dt>Onde</dt>
              <dd data-role="detail-place">{{ c.place }}</dd>
            </div>
          }
          <div class="cg-facts__row">
            <svg appIcon="info"></svg>
            <dt>Situação</dt>
            <dd data-role="detail-status">{{ c.statusText }}</dd>
          </div>
        </dl>
        @if (c.upcoming) {
          <button type="button" class="cg-link-btn cg-sheet-link--danger" data-role="cancel" (click)="askCancel()">Cancelar conversa</button>
        }
      }
      <ng-container cgSheetActions>
        @if (detail()?.upcoming && canBook()) {
          <!-- "Remarcar" fecha esta folha antes de abrir o passo do horário (AC-R27-30). -->
          <button type="button" class="btn btn--primary" data-role="reschedule" (click)="startReschedule()">Remarcar</button>
          <button type="button" class="cg-link-btn" (click)="detailOpen.set(false)">Fechar</button>
        } @else {
          <button type="button" class="btn" (click)="detailOpen.set(false)">Fechar</button>
        }
      </ng-container>
    </app-cg-sheet>

    <!-- Cancelar, com o efeito dito antes (confirmação: o foco inicial fica na ação segura) -->
    <app-cg-sheet heading="Cancelar a conversa?" size="sm" initialFocus="safe-action" [(open)]="cancelOpen">
      @if (detail(); as c) {
        <p data-role="cancel-what"><strong>{{ c.whenText }}</strong>, com {{ c.psychologistName }}.</p>
        <p data-role="cancel-effect">{{ c.late ? cancelLate : cancelFree }}</p>
        @if (!c.late && canBook()) {
          <button type="button" class="cg-link-btn cg-sheet-link" data-role="reschedule-instead" (click)="startReschedule()">Remarcar em vez de cancelar</button>
        }
      }
      @if (cancelError(); as problem) {
        <app-cg-note cgSheetStatus variant="error" compact><span data-role="cancel-error">{{ problem }}</span></app-cg-note>
      }
      <ng-container cgSheetActions>
        <button type="button" class="btn btn--danger-quiet" data-role="confirm-cancel" (click)="confirmCancel()">Cancelar a conversa</button>
        <button type="button" class="cg-link-btn" data-role="keep-conversation" (click)="cancelOpen.set(false)">Manter a conversa</button>
      </ng-container>
    </app-cg-sheet>
  `,
})
export class PsychologistPage {
  protected readonly conversations = inject(ConversationsService);
  protected readonly contact = inject(ContactDialogService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly chrome = inject(PageChromeService);
  private readonly layers = inject(HistoryLayersService);

  protected readonly formats = FORMAT_OPTIONS;
  protected readonly kinds = KIND_OPTIONS;
  protected readonly noSlots = NO_SLOTS_TEXT;
  protected readonly noSlotsTitle = NO_SLOTS_TITLE;
  protected readonly paymentNote = PAYMENT_NOTE;
  protected readonly cancelFree = CANCEL_FREE;
  protected readonly cancelLate = CANCEL_LATE;
  protected readonly doneNext = BOOKING_DONE_NEXT;

  constructor() {
    // A demonstração nunca fica sem horário: abre a agenda recorrente dos próximos dias úteis antes de listar.
    this.conversations.ensureAvailability();
  }

  protected readonly mode = signal<Mode>('home');
  protected readonly format = signal<SessionModality | null>(null);
  protected readonly address = signal('');
  protected readonly addressError = signal<string | null>(null);

  /** O filtro "Com quem" (`null` = qualquer pessoa da equipe) e o nome de quem foi escolhido, para o estado vazio. */
  protected readonly who = signal<ID | null>(null);
  protected readonly whoName = signal('');
  /** O dia escolhido na faixa de dias. Nada vem marcado: o aplicativo não escolhe pela pessoa. */
  protected readonly day = signal<ISODate | null>(null);
  protected readonly picked = signal<SlotOption | null>(null);
  protected readonly pickError = signal<string | null>(null);
  /** O que o leitor de tela ouve quando o filtro ou o dia mudam ("Mostrando os horários de Marina Gomes."). */
  protected readonly live = signal('');

  protected readonly kind = signal<KindChoice | null>(null);
  protected readonly kindError = signal<string | null>(null);
  protected readonly summaryOpen = signal(false);
  protected readonly sheetError = signal('');
  /** O horário do resumo deixou de existir (tomado por outra pessoa, passou, sem sala): só resta escolher outro. */
  protected readonly slotGone = signal(false);

  protected readonly detailId = signal<string | null>(null);
  protected readonly detailOpen = signal(false);
  protected readonly cancelOpen = signal(false);
  protected readonly cancelError = signal('');

  /** A conversa que está sendo remarcada (o formato e o tipo ficam como estavam). */
  protected readonly reschedulingId = signal<string | null>(null);
  /** A tela de sucesso: o que foi pedido, depois de gravar. */
  protected readonly done = signal<DoneView | null>(null);

  /** O plano permite marcar (Cuida e Sustenta); senão a tela é a página calma de apoio (docs/20). */
  protected readonly canBook = this.conversations.canBook;
  protected readonly monthText = this.conversations.monthText;
  /** O valor da conversa no dia escolhido (na remarcação, a conversa atual não conta na cota). */
  protected readonly price = computed(() => this.conversations.priceFor(this.picked()?.date, this.rescheduling()?.id));

  /** Os dias com horário no formato, de todas as pessoas: sem nenhum, o formato não tem horário (AC-R27-39). */
  protected readonly allDays = computed<DayGroup[]>(() => this.conversations.slotsFor(this.format()));
  /** Os dias com horário, já com o filtro "Com quem" (AC-R27-36). */
  protected readonly days = computed<DayGroup[]>(() =>
    this.who() ? this.conversations.slotsFor(this.format(), this.who()) : this.allDays(),
  );
  /** O dia escolhido, se ele ainda tem horário. Só os horários DELE aparecem (AC-R27-34). */
  protected readonly selectedDay = computed<DayGroup | null>(() => this.days().find((d) => d.date === this.day()) ?? null);
  /** O horário escolhido, se ele ainda está na lista do dia (a vaga pode ter sido tomada por outra pessoa). */
  protected readonly currentPick = computed<SlotOption | null>(() => {
    const id = this.picked()?.slotId;
    return (id && this.selectedDay()?.slots.find((slot) => slot.slotId === id)) || null;
  });
  /** As opções do filtro: quem tem horário no formato e, se for o caso, a pessoa escolhida que ficou sem horário. */
  protected readonly whoOptions = computed<PersonOption[]>(() => {
    const people = this.conversations.peopleFor(this.format());
    const chosen = this.who();
    return chosen && !people.some((p) => p.id === chosen) ? [...people, { id: chosen, name: this.whoName() }] : people;
  });

  protected readonly others = computed(() => this.conversations.upcoming().slice(1));
  protected readonly detail = computed<Conversation | null>(
    () => this.conversations.all().find((c) => c.id === this.detailId()) ?? null,
  );
  protected readonly rescheduling = computed<Conversation | null>(
    () => this.conversations.all().find((c) => c.id === this.reschedulingId()) ?? null,
  );
  protected readonly formatLabel = computed(() => (this.format() ? FORMAT_LABEL[this.format() as SessionModality] : ''));
  protected readonly formatIcon = computed<IconName>(() => this.iconOf(this.format()));

  protected iconOf(format: SessionModality | null): IconName {
    return FORMAT_OPTIONS.find((o) => o.value === format)?.icon ?? 'video';
  }

  /** O dia e o mês curto do bloco de data ("nov", "06"), tirados do próprio horário (sem fuso: o texto já vem no horário local). */
  protected tile(startAt: string): { day: string; month: string } {
    const month = Number(startAt.slice(5, 7));
    return { day: startAt.slice(8, 10), month: MONTHS[month - 1] ?? '' };
  }
  protected readonly formatNotice = computed(() => (this.format() ? FORMAT_NOTICE[this.format() as SessionModality] : null));
  /** "Quinta-feira, 27 de novembro, às 10:00". */
  protected readonly pickedWhen = computed(() => {
    const slot = this.picked();
    return slot ? fullWhenText(slot.date, slot.time) : '';
  });
  protected readonly psychologistLine = computed(() => {
    const slot = this.picked();
    return slot
      ? this.conversations.psychologistLine(slot.psychologistName, this.conversations.crpOf(slot.psychologistId))
      : '';
  });
  /** Onde: a sala e o endereço (coworking) ou o endereço informado (Em casa). No on-line a linha não existe. */
  protected readonly placeText = computed(() => {
    if (this.format() === 'in_person_coworking') {
      // A sala é a que está livre no horário escolhido (duas conversas nunca caem na mesma sala).
      const room = this.conversations.roomForSlot(this.picked()?.slotId) ?? this.conversations.room();
      return room ? `${room.name}, ${room.address}` : null;
    }
    if (this.format() === 'in_person_home') {
      return this.address().trim();
    }
    return null;
  });
  protected readonly rescheduleEffect = computed(() => (this.rescheduling()?.late ? RESCHEDULE_LATE : RESCHEDULE_FREE));

  protected onAddress(event: Event): void {
    this.address.set((event.target as HTMLInputElement).value);
    if (this.address().trim()) {
      this.addressError.set(null);
    }
  }

  // ===== Passos =====

  protected start(): void {
    this.done.set(null);
    this.reschedulingId.set(null);
    this.format.set(null);
    this.resetPick();
    this.mode.set('format');
    // O voltar do aparelho desfaz cada passo, um por vez (CXC-013).
    this.layers.open('conv-format', () => this.backToHome());
    this.focusStep();
  }

  /** Tocar no cartão escolhe o formato e avança. Voltar e escolher o MESMO formato preserva o dia e o horário (AC-R27-33). */
  protected chooseFormat(format: SessionModality): void {
    if (this.format() !== format) {
      this.resetPick();
    }
    this.format.set(format);
    this.addressError.set(null);
    this.mode.set('slots');
    this.layers.open('conv-slots', () => this.backFromSlots());
    this.focusStep();
  }

  /** O botão "Voltar" dos passos e o voltar do aparelho seguem o mesmo caminho. */
  protected goBack(): void {
    this.layers.goBack(() => (this.mode() === 'slots' ? this.backFromSlots() : this.backToHome()));
  }

  protected backToHome(): void {
    this.reschedulingId.set(null);
    this.done.set(null);
    this.mode.set('home');
    this.layers.forget('conv-slots');
    this.layers.forget('conv-format');
    this.focusTitle();
  }

  /** Volta ao passo do formato sem perder o que já foi escolhido (o formato fica marcado como "Escolhido"). */
  protected backFromSlots(): void {
    this.layers.forget('conv-slots');
    if (this.reschedulingId()) {
      this.backToHome();
      return;
    }
    this.mode.set('format');
    this.focusStep();
  }

  // ===== Com quem, dia e horário =====

  protected onWho(event: Event): void {
    const id = (event.target as HTMLSelectElement).value || null;
    const person = id ? this.whoOptions().find((p) => p.id === id) : undefined;
    this.who.set(person ? person.id : null);
    this.whoName.set(person?.name ?? '');
    this.afterFilterChange();
    this.live.set(person ? `Mostrando os horários de ${person.name}.` : 'Mostrando os horários de todas as pessoas da equipe.');
  }

  protected clearWho(): void {
    this.who.set(null);
    this.whoName.set('');
    this.afterFilterChange();
    this.live.set('Mostrando os horários de todas as pessoas da equipe.');
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('#conv-who')?.focus(), { injector: this.injector });
  }

  /** O filtro mudou: o dia escolhido só fica se ainda existe, e o horário só fica se é da pessoa escolhida. */
  private afterFilterChange(): void {
    if (!this.selectedDay()) {
      this.day.set(null);
      this.picked.set(null);
    } else if (!this.currentPick()) {
      this.picked.set(null);
    }
    this.pickError.set(null);
  }

  protected chooseDay(option: DayGroup): void {
    if (this.day() !== option.date) {
      this.picked.set(null);
    }
    this.day.set(option.date);
    this.pickError.set(null);
    this.live.set(`Horários de ${option.chip.full}.`);
  }

  /** Escolher a ficha só marca o horário: quem avança é o botão "Continuar". */
  protected pick(slot: SlotOption): void {
    this.picked.set(slot);
    this.pickError.set(null);
  }

  /** "Continuar": confere o endereço (Em casa), o dia e o horário; faltando algo, diz o que falta e leva o foco até lá. */
  protected proceed(): void {
    if (this.format() === 'in_person_home' && !this.address().trim()) {
      this.addressError.set(ADDRESS_REQUIRED);
      this.focusIn('#conv-address');
      return;
    }
    this.addressError.set(null);
    const slot = this.currentPick();
    if (!slot) {
      this.pickError.set(PICK_REQUIRED);
      this.focusIn(this.selectedDay() ? '[data-role="slot"]' : '[data-role="day"]');
      return;
    }
    this.pickError.set(null);
    this.sheetError.set('');
    this.slotGone.set(false);
    this.kindError.set(null);
    this.picked.set(slot);
    this.kind.set(null);
    this.summaryOpen.set(true);
  }

  protected chooseKind(kind: KindChoice | null): void {
    this.kind.set(kind);
    this.kindError.set(null);
  }

  /** Fecha o resumo e volta à lista, com o formato, o filtro e o dia como estavam. */
  protected chooseAnother(): void {
    this.summaryOpen.set(false);
    if (this.slotGone()) {
      this.picked.set(null);
    }
  }

  protected confirm(): void {
    const slot = this.picked();
    const format = this.format();
    const current = this.rescheduling();
    if (!slot || !format) {
      return;
    }
    const kind: KindChoice | null = current ? current.session.kind : this.kind();
    if (!kind) {
      this.kindError.set(KIND_REQUIRED);
      this.focusIn('[data-role="summary-kind"] input');
      return;
    }
    const request = {
      slotId: slot.slotId,
      psychologistId: slot.psychologistId,
      format,
      kind,
      address: this.address().trim(),
    };
    const result = current ? this.conversations.reschedule(current, request) : this.conversations.book(request);
    if (!result.ok) {
      // O formato, o filtro e o dia continuam; a frase diz o que fazer (ex.: "Este horário acabou de ser reservado por outra pessoa").
      this.sheetError.set(result.error);
      this.slotGone.set(result.field === 'slot' || result.field === 'room');
      return;
    }
    this.sheetError.set('');
    this.summaryOpen.set(false);
    // A tela de sucesso diz o que foi pedido e o próximo passo; o cartão "Sua próxima conversa" mostra o dia e a situação.
    this.done.set({
      title: current ? RESCHEDULE_DONE_TITLE : BOOKING_DONE_TITLE,
      what: `${fullWhenText(slot.date, slot.time)}, com ${slot.psychologistName}. ${FORMAT_LABEL[format]}.`,
    });
    this.reschedulingId.set(null);
    this.resetPick();
    this.mode.set('done');
    // O fluxo acabou: as entradas de histórico dos passos saem juntas.
    this.layers.clear();
    this.focusIn('#conv-done-title');
  }

  private resetPick(): void {
    this.who.set(null);
    this.whoName.set('');
    this.day.set(null);
    this.picked.set(null);
    this.pickError.set(null);
    this.live.set('');
  }

  // ===== Ver, remarcar e cancelar =====

  protected openDetail(conversation: Conversation): void {
    this.detailId.set(conversation.id);
    this.detailOpen.set(true);
  }

  protected startReschedule(): void {
    const current = this.detail();
    if (!current) {
      return;
    }
    // Duas folhas nunca ficam empilhadas (AC-R27-30): as duas fecham antes de o passo abrir.
    this.detailOpen.set(false);
    this.cancelOpen.set(false);
    this.done.set(null);
    this.reschedulingId.set(current.id);
    this.format.set(current.format);
    this.resetPick();
    this.address.set(current.session.homeAddress ?? '');
    this.addressError.set(null);
    this.mode.set('slots');
    this.layers.open('conv-slots', () => this.backFromSlots());
    this.focusStep();
  }

  protected askCancel(): void {
    this.cancelError.set('');
    this.detailOpen.set(false);
    this.cancelOpen.set(true);
  }

  protected confirmCancel(): void {
    const current = this.detail();
    if (!current) {
      return;
    }
    const result = this.conversations.cancel(current);
    if (!result.ok) {
      this.cancelError.set(result.error);
      return;
    }
    this.cancelOpen.set(false);
    this.toast.show({
      message: current.late
        ? 'Conversa cancelada. Ela conta como perdida. Não há cobrança.'
        : 'Conversa cancelada. O horário foi liberado.',
      durationMs: 8000,
    });
    this.focusTitle();
  }

  /** Depois de cancelar ou de voltar ao início, o botão que abriu a folha some da tela: o foco volta ao título da página. */
  private focusTitle(): void {
    this.chrome.focusHeading();
  }

  /** O foco vai ao título do passo novo (o shell só leva o foco ao `h1` quando a rota muda). */
  private focusStep(): void {
    this.focusIn('[data-step-heading]');
  }

  private focusIn(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
