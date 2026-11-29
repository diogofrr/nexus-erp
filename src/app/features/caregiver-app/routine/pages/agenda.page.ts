import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Clock } from '../../../../core/clock/clock.service';
import { addDays, addMinutes, dateOf, timeOf } from '../../../../core/clock/date-utils';
import { Database } from '../../../../core/data/database';
import { NAME_MAX_CHARS, tooLongText } from '../../../../core/rules/text-limits';
import { ID, ISODate, ISODateTime } from '../../../../core/models';
import {
  AppointmentKind,
  DEFAULT_APPOINTMENT_KIND,
  betweenDates,
  groupByDay,
  instantToWhen,
  isPastTime,
  onDate,
  sortByTime,
  windowEnd,
} from '../../../../core/rules/care-agenda';
import { IconComponent } from '../../../../shared/ui/display/icon.component';
import { ErrorSummaryComponent, ErrorSummaryItem } from '../../../../shared/ui/forms/error-summary.component';
import { FormFieldComponent } from '../../../../shared/ui/forms/form-field.component';
import { NxInputDirective } from '../../../../shared/ui/forms/input.directive';
import { ToastService } from '../../../../shared/ui/overlay/toast.service';
import { CaregiverContextService } from '../../state/caregiver-context.service';
import { failureText } from '../../state/copy-feedback';
import { EVENT_TYPE_ICONS, enrolledMeetingsOf } from '../../state/event-type';
import { OnlineStatusService } from '../../state/online-status.service';
import { withArticle } from '../../state/people-format';
import { appointmentKindOptions, appointmentKindView } from '../../state/service-kind';
import { CgCalendarComponent, CgCalendarEvent } from '../../ui/cg-calendar.component';
import { CgEmptyComponent } from '../../ui/cg-empty.component';
import { CgFieldErrorComponent } from '../../ui/cg-field-error.component';
import { CgHeroComponent } from '../../ui/cg-hero.component';
import { CgKindPickerComponent } from '../../ui/cg-kind-picker.component';
import { CgNoteComponent } from '../../ui/cg-note.component';
import { CgSheetComponent } from '../../ui/cg-sheet.component';
import { CgSwitchComponent } from '../../ui/cg-switch.component';
import { AgendaEntryComponent } from '../components/agenda-entry.component';
import { RoutineTabsComponent } from '../components/routine-tabs.component';
import { AgendaEntry } from '../state/agenda-entry';
import { dayCardHeading, dayHeading, suggestedWhen, whenEcho, whenText } from '../state/agenda-format';
import { AgendaError, AgendaProblem, AgendaService, AppointmentInput } from '../state/agenda.service';
import { AgendaView, AgendaViewService } from '../state/agenda-view.service';

const UPCOMING_DAYS = 14;
const MORE_DAYS = 30;
const PAST_DAYS = 7;

/**
 * A frase de cada problema do formulário (docs/22-rodada-ux.md, F.6, catálogo 1 a 6), a MESMA junto do campo e no resumo.
 * "Quando" tem uma mensagem só por vez. `kind_not_allowed` só nasce com o formulário forjado: a tela nunca oferece o
 * compromisso que o plano não inclui, e a frase não anuncia nada (regra de exibição 1).
 */
const PROBLEM_TEXT: Readonly<Record<AgendaProblem, { field: string; message: string }>> = {
  title_required: { field: 'title', message: 'Informe o nome do compromisso.' },
  title_too_long: { field: 'title', message: tooLongText(NAME_MAX_CHARS) },
  place_too_long: { field: 'place', message: tooLongText(NAME_MAX_CHARS) },
  when_required: { field: 'when', message: 'Informe o dia e a hora do compromisso.' },
  when_invalid: { field: 'when', message: 'Esta data não existe. Confira o dia, o mês e a hora.' },
  when_past: { field: 'when', message: 'Este dia e esta hora já passaram. Escolha um horário a partir de agora.' },
  kind_not_allowed: { field: 'kind', message: 'Escolha uma das opções de compromisso da lista.' },
};

const FIELD_ID: Readonly<Record<string, string>> = {
  title: 'apt-title',
  place: 'apt-place',
  kind: 'apt-kind',
  when: 'apt-when',
};

const WHEN_HINT = 'Toque no campo para escolher o dia e a hora.';
const WHEN_HINT_FROM_CALENDAR = 'Dia escolhido no calendário. Confira a hora.';
const REMINDER_HINT =
  'A Nexus avisa você um dia antes e uma hora antes. No protótipo, o aviso aparece somente dentro do aplicativo.';

/**
 * Rotina, aba Agenda (UX C5, `/cuidador/rotina/agenda`): um **calendário do mês** (`app-cg-calendar`) com o detalhe do dia
 * escolhido (hoje, de começo). No celular o calendário fica em cima e o dia embaixo; em tela larga (1024 px ou mais) ficam
 * lado a lado. O dia mostra os compromissos da pessoa idosa e, no mesmo dia, a conversa do próprio cuidador com o psicólogo
 * ("Para você") e os encontros em que ele está inscrito (com o selo do tipo: capacitação ou terapia em grupo;
 * docs/20, regra 2: na Agenda só entra o que já é da pessoa, nunca a vitrine), e a ação principal é **Adicionar
 * compromisso neste dia** (a data já vai preenchida). Tocar num dia vazio
 * diz "Nada marcado para este dia". Um alternador "Calendário | Lista" guarda o jeito preferido no navegador: a lista
 * (próximos 14 dias agrupados por dia, "Ver anteriores" e "Ver mais datas") continua como era.
 *
 * Tocar num compromisso abre a folha de detalhe (Remarcar, Receber lembrete, Excluir compromisso). Cada gravação mostra uma
 * faixa de 8 s com "Desfazer", e o calendário acompanha o dia do que foi adicionado, remarcado ou devolvido. Nada de
 * atendimento, grupo ou escala entra nos textos.
 *
 * Rodada de 27/11/2026 (docs/22-rodada-ux.md, seção G): o compromisso é escolhido por ÍCONE com o nome embaixo
 * (`app-cg-kind-picker`; 11 opções para quem tem a Rede, 2 para o plano Livre, "Consulta ou compromisso" já escolhida) e
 * o dia e a hora são UM campo só, "Quando" (`datetime-local`), com a data por extenso logo abaixo. O ícone é o que
 * distingue o compromisso na lista, no calendário e na folha de detalhe.
 */
@Component({
  selector: 'app-agenda-page',
  imports: [
    AgendaEntryComponent,
    CgCalendarComponent,
    CgEmptyComponent,
    CgFieldErrorComponent,
    CgHeroComponent,
    CgKindPickerComponent,
    CgNoteComponent,
    CgSheetComponent,
    CgSwitchComponent,
    ErrorSummaryComponent,
    FormFieldComponent,
    IconComponent,
    NxInputDirective,
    ReactiveFormsModule,
    RoutineTabsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .routine-panel {
      display: grid;
      gap: var(--cg-gap-block);
      grid-template-columns: minmax(0, 1fr);
    }
    .routine-panel .cg-actions {
      margin-top: 0;
    }
    .routine-day {
      margin: 0 0 0.75rem;
    }
    .routine-view {
      display: flex;
      width: fit-content;
      max-width: 100%;
      padding: 0.25rem;
      border: 0;
      border-radius: var(--cg-radius-pill);
      background: var(--cg-surface-sunken);
    }
    .routine-view__btn {
      display: inline-flex;
      flex: 1 1 auto;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      min-height: var(--cg-target);
      padding: 0 1.125rem;
      border: 0;
      border-radius: var(--cg-radius-pill);
      background: transparent;
      color: var(--cg-text);
      font: inherit;
      font-weight: var(--fw-semibold);
      cursor: pointer;
      transition: background var(--cg-dur) var(--ease), box-shadow var(--cg-dur-sheet) var(--ease);
    }
    .routine-view__btn[aria-pressed='true'] {
      background: var(--cg-surface);
      color: var(--cg-acc-ink);
      box-shadow: var(--cg-shadow-1);
    }
    .routine-cal {
      display: grid;
      gap: var(--cg-gap-block);
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
      max-width: var(--cg-reading);
    }
    .routine-selected {
      display: grid;
      gap: var(--cg-gap-stack);
      align-content: start;
      min-width: 0;
    }
    .routine-selected__title {
      margin: 0;
    }
    @media (min-width: 64rem) {
      .routine-cal {
        grid-template-columns: minmax(0, 28rem) minmax(0, 1fr);
        max-width: none;
      }
    }
    .routine-form {
      display: grid;
      gap: 1.25rem;
    }
  `,
  template: `
    <app-cg-hero title="Rotina" illustration="calendar" />
    <app-routine-tabs current="agenda" panelId="routine-panel" />

    <div class="routine-panel" id="routine-panel" role="tabpanel" aria-labelledby="routine-tab-agenda">
      @if (!online.online()) {
        <app-cg-note variant="soft" icon="info">Você está sem conexão. Seus dados continuam neste navegador.</app-cg-note>
      }

      <div class="routine-view" role="group" aria-label="Ver a agenda como">
        <button type="button" class="routine-view__btn" [attr.aria-pressed]="view() === 'calendar'" (click)="setView('calendar')">
          @if (view() === 'calendar') {
            <svg appIcon="check" size="sm"></svg>
          }
          Calendário
        </button>
        <button type="button" class="routine-view__btn" [attr.aria-pressed]="view() === 'list'" (click)="setView('list')">
          @if (view() === 'list') {
            <svg appIcon="check" size="sm"></svg>
          }
          Lista
        </button>
      </div>

      @if (view() === 'calendar') {
        <div class="routine-cal">
          <app-cg-calendar [events]="calendarEvents()" [selected]="selectedDate()" (selectedChange)="selectDay($event)" />

          <section class="routine-selected" aria-labelledby="agenda-selected-day">
            <h2 class="cg-section__title routine-selected__title" id="agenda-selected-day" aria-live="polite">{{ selectedHeading() }}</h2>
            @if (dayEntries().length > 0) {
              <ul class="cg-list">
                @for (entry of dayEntries(); track entry.key) {
                  <li><app-agenda-entry [entry]="entry" [plain]="selectedIsPast()" (open)="openDetail($event)" /></li>
                }
              </ul>
            } @else {
              <app-cg-note variant="soft" icon="calendar">Nada marcado para este dia</app-cg-note>
            }
            @if (!selectedIsPast()) {
              <div class="cg-actions">
                <button type="button" class="btn btn--primary" (click)="openNew(selectedDate())">
                  <svg appIcon="plus" size="sm"></svg>
                  Adicionar compromisso neste dia
                </button>
              </div>
            }
          </section>
        </div>
      } @else {
        @if (isEmpty()) {
          <app-cg-empty
            illustration="calendar"
            title="Nenhum compromisso por aqui"
            text="Quando você adicionar uma consulta ou uma sessão, ela aparece nesta lista."
          >
            <button type="button" class="btn btn--primary" (click)="openNew()">Adicionar compromisso</button>
          </app-cg-empty>
        } @else {
          <div class="cg-actions">
            <button type="button" class="btn btn--primary" (click)="openNew()">
              <svg appIcon="plus" size="sm"></svg>
              Adicionar compromisso
            </button>
          </div>
        }

        @if (hasPast()) {
          <div>
            <button type="button" class="cg-link-btn" [attr.aria-expanded]="showPast()" (click)="showPast.set(!showPast())">
              {{ showPast() ? 'Ocultar anteriores' : 'Ver anteriores' }}
            </button>
          </div>
        }
        @if (showPast()) {
          @for (group of pastGroups(); track group.date) {
            <section [attr.aria-labelledby]="'agenda-day-' + group.date">
              <h2 class="cg-section__title routine-day" [id]="'agenda-day-' + group.date">{{ heading(group.date) }}</h2>
              <ul class="cg-list">
                @for (entry of group.items; track entry.key) {
                  <li><app-agenda-entry [entry]="entry" [plain]="true" /></li>
                }
              </ul>
            </section>
          }
        }

        @for (group of upcomingGroups(); track group.date) {
          <section [attr.aria-labelledby]="'agenda-day-' + group.date">
            <h2 class="cg-section__title routine-day" [id]="'agenda-day-' + group.date">{{ heading(group.date) }}</h2>
            <ul class="cg-list">
              @for (entry of group.items; track entry.key) {
                <li><app-agenda-entry [entry]="entry" (open)="openDetail($event)" /></li>
              }
            </ul>
          </section>
        }

        @if (!isEmpty() && upcomingGroups().length === 0) {
          <app-cg-note variant="soft" icon="calendar">Nenhum compromisso nos próximos dias.</app-cg-note>
        }

        @if (windowDays() === baseWindow && !isEmpty()) {
          <div>
            <button type="button" class="cg-link-btn" (click)="windowDays.set(moreWindow)">Ver mais datas</button>
          </div>
        }
      }
    </div>

    <app-cg-sheet [heading]="detailTitle()" size="sm" [(open)]="detailOpen">
      @if (selected(); as apt) {
        <p [class]="'cg-kind-chosen cg-sec--' + kindOf(apt.kind).accent" data-role="detail-kind">
          <span class="cg-badge cg-badge--sm" aria-hidden="true"><svg [appIcon]="kindOf(apt.kind).icon"></svg></span>
          <span>{{ kindOf(apt.kind).label }}</span>
        </p>
        <dl class="cg-facts">
          <div class="cg-facts__row">
            <svg appIcon="calendar-clock"></svg>
            <dt>Quando</dt>
            <dd data-role="detail-when">{{ whenOf(apt.at) }}</dd>
          </div>
          @if (apt.place) {
            <div class="cg-facts__row">
              <svg appIcon="map-pin"></svg>
              <dt>Local ou profissional</dt>
              <dd data-role="detail-place">{{ apt.place }}</dd>
            </div>
          }
        </dl>
        <app-cg-switch
          label="Receber lembrete"
          [hint]="reminderHint"
          [checked]="apt.reminder"
          (checkedChange)="setReminder(apt.id, $event)"
        />
        <button type="button" class="cg-link-btn cg-sheet-link--danger" data-role="ask-remove" (click)="askRemove()">Excluir compromisso</button>
      }
      <ng-container cgSheetActions>
        <button type="button" class="btn btn--primary" data-role="reschedule" (click)="startReschedule()">Remarcar</button>
        <button type="button" class="cg-link-btn" (click)="detailOpen.set(false)">Fechar</button>
      </ng-container>
    </app-cg-sheet>

    <app-cg-sheet [heading]="editingId() ? 'Remarcar compromisso' : 'Novo compromisso'" [(open)]="formOpen">
      <form class="routine-form" [formGroup]="form" novalidate (ngSubmit)="save()">
        <app-error-summary action="salvar" [items]="errorItems()" />

        @if (editingId()) {
          <!-- Remarcar muda só o "Quando" (CXC-018, AC-R27-147): o resto fica como está, à vista. -->
          <p [class]="'cg-kind-chosen cg-sec--' + kindOf(form.controls.kind.value).accent" data-role="reschedule-what">
            <span class="cg-badge cg-badge--sm" aria-hidden="true"><svg [appIcon]="kindOf(form.controls.kind.value).icon"></svg></span>
            <span>{{ form.controls.title.value }}</span>
          </p>
        } @else {
          <app-cg-kind-picker
            groupId="apt-kind"
            legend="Qual é o compromisso?"
            [options]="kindOptions()"
            [value]="form.controls.kind.value"
            (valueChange)="chooseKind($event)"
          />
          @if (messageOf('kind'); as problem) {
            <app-cg-field-error errorId="apt-kind-error">{{ problem }}</app-cg-field-error>
          }

          <app-form-field label="Nome do compromisso" hint="Exemplo: consulta com o cardiologista." controlId="apt-title" [error]="messageOf('title')">
            <input appInput formControlName="title" autocomplete="off" />
          </app-form-field>
        }

        <app-form-field label="Quando" [hint]="whenHint()" controlId="apt-when" [error]="messageOf('when')">
          <input appInput type="datetime-local" formControlName="when" step="300" [attr.min]="whenMin()" (input)="whenAssumed.set(false)" />
          <p class="cg-when-echo" [class.cg-when-echo--check]="whenAssumed()" data-role="when-echo" aria-live="polite">
            @if (echo(); as text) {
              <svg [appIcon]="whenAssumed() ? 'clock' : 'calendar-clock'" size="sm"></svg>
              <span>{{ text }}@if (whenAssumed()) {. Confira a hora.}</span>
            }
          </p>
        </app-form-field>

        @if (!editingId()) {
          <app-form-field label="Local ou profissional" [optional]="true" controlId="apt-place" [error]="messageOf('place')">
            <input appInput formControlName="place" autocomplete="off" />
          </app-form-field>

          <app-cg-switch
            label="Receber lembrete"
            [hint]="reminderHint"
            [checked]="form.controls.reminder.value"
            (checkedChange)="form.controls.reminder.setValue($event)"
          />
        }
      </form>
      @if (failure(); as text) {
        <app-cg-note cgSheetStatus variant="error" compact data-role="save-failure">{{ text }}</app-cg-note>
      }
      <ng-container cgSheetActions>
        <button type="button" class="btn btn--primary" data-role="save" (click)="save()">
          {{ editingId() ? 'Salvar novo horário' : 'Salvar compromisso' }}
        </button>
        <button type="button" class="cg-link-btn" (click)="formOpen.set(false)">Cancelar</button>
      </ng-container>
    </app-cg-sheet>

    <app-cg-sheet heading="Excluir este compromisso?" size="sm" initialFocus="safe-action" [(open)]="confirmOpen">
      @if (selected(); as apt) {
        <p data-role="remove-what"><strong>{{ apt.title }}</strong>, {{ whenOf(apt.at) }}.</p>
      }
      <p>O compromisso será excluído da sua agenda e dos lembretes.</p>
      <ng-container cgSheetActions>
        <button type="button" class="btn btn--danger-quiet" data-role="remove" (click)="remove()">Excluir compromisso</button>
        <button type="button" class="cg-link-btn" (click)="confirmOpen.set(false)">Manter compromisso</button>
      </ng-container>
    </app-cg-sheet>
  `,
})
export class AgendaPage {
  private readonly ctx = inject(CaregiverContextService);
  private readonly db = inject(Database);
  private readonly clock = inject(Clock);
  private readonly agenda = inject(AgendaService);
  private readonly views = inject(AgendaViewService);
  private readonly toasts = inject(ToastService);
  private readonly location = inject(Location);
  private readonly injector = inject(Injector);
  protected readonly online = inject(OnlineStatusService);
  private readonly summary = viewChild(ErrorSummaryComponent);

  /** As opções do seletor por ícone (núcleo): quem não tem a Rede (o Livre) só vê "Consulta ou compromisso" e "Terapia". */
  protected readonly kindOptions = computed(() => appointmentKindOptions(this.ctx.planId()));
  protected readonly reminderHint = REMINDER_HINT;
  protected readonly baseWindow = UPCOMING_DAYS;
  protected readonly moreWindow = MORE_DAYS;

  /** Calendário ou lista (guardado no navegador). */
  protected readonly view = this.views.view;
  protected readonly windowDays = signal(UPCOMING_DAYS);
  protected readonly showPast = signal(false);
  protected readonly detailOpen = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly confirmOpen = signal(false);
  protected readonly selectedId = signal<ID | null>(null);
  protected readonly editingId = signal<ID | null>(null);
  private readonly submitted = signal(false);
  protected readonly failure = signal<string | null>(null);
  /** O dia aberto no calendário: hoje, de começo. */
  protected readonly selectedDate = signal<ISODate>(this.ctx.today());

  /** "Quando" veio preenchido pelo calendário e a pessoa ainda não mexeu: o eco pede para conferir a hora (AC-R27-146). */
  protected readonly whenAssumed = signal(false);
  /** O nome que a tela preencheu sozinha ao escolher um ícone: só ele pode ser trocado por outro ícone. */
  private autoTitle = '';
  /** Há um "novo compromisso" começado e ainda não salvo: reabrir a folha mostra o que a pessoa já digitou. */
  private newDraftKept = false;

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    kind: new FormControl<AppointmentKind>(DEFAULT_APPOINTMENT_KIND, { nonNullable: true }),
    when: new FormControl('', { nonNullable: true }),
    place: new FormControl('', { nonNullable: true }),
    reminder: new FormControl(true, { nonNullable: true }),
  });
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /**
   * O menor valor do campo "Quando": o agora do relógio, arredondado para cima ao múltiplo de 5 minutos. O campo anda de
   * 5 em 5 minutos (step de 300 s) contando a partir do mínimo; sem arredondar, o seletor oferecia 02, 07, 12 (QA-R27-02).
   */
  protected readonly whenMin = computed(() => {
    const now = this.clock.now();
    const rest = Number(now.slice(14, 16)) % 5;
    return instantToWhen(rest === 0 ? now : addMinutes(now, 5 - rest));
  });
  /** A data por extenso logo abaixo do campo (vazia enquanto não há um dia e uma hora que existem). */
  protected readonly echo = computed(() => {
    this.values();
    return whenEcho(this.form.controls.when.value);
  });
  protected readonly whenHint = computed(() => (this.whenAssumed() ? WHEN_HINT_FROM_CALENDAR : WHEN_HINT));
  /** Problemas que o serviço achou ao gravar e a tela não viu (formulário forjado). */
  private readonly serviceProblems = signal<readonly AgendaProblem[]>([]);

  /** Os problemas do formulário, já com a frase de cada um; só depois da primeira tentativa de salvar. */
  private readonly problems = computed(() => {
    this.values();
    if (!this.submitted()) {
      return [] as { field: string; message: string }[];
    }
    const raw = this.form.getRawValue();
    const found: AgendaProblem[] = this.agenda.problems({ title: raw.title, place: raw.place, when: raw.when === '' ? null : raw.when });
    this.serviceProblems().forEach((p) => {
      if (p === 'kind_not_allowed' && !found.includes(p)) {
        found.push(p);
      }
    });
    return found.map((p) => PROBLEM_TEXT[p]);
  });
  protected readonly errorItems = computed<ErrorSummaryItem[]>(() =>
    this.problems().map((p) => ({ controlId: FIELD_ID[p.field] ?? 'apt-title', message: p.message })),
  );

  // ===== Compromissos (calendário e lista leem os mesmos) =====

  private readonly entries = computed<AgendaEntry[]>(() => {
    const today = this.ctx.today();
    const now = this.clock.now();
    const list: AgendaEntry[] = [];
    const elderId = this.ctx.elderId();
    if (elderId) {
      this.agenda.appointmentsOf(elderId).forEach((a) => {
        const place = a.place?.trim();
        const date = dateOf(a.at);
        // O que a tela mostra: para o Livre, um tipo da Rede aparece como "Consulta ou compromisso" (o dado não muda).
        const kind = appointmentKindView(a.kind, this.ctx.planId());
        list.push({
          key: a.id,
          at: a.at,
          date,
          time: timeOf(a.at),
          title: a.title,
          support: place ? place : null,
          icon: kind.icon,
          kindLabel: kind.label,
          accent: kind.accent,
          kind: kind.value,
          forYou: false,
          eventType: null,
          link: null,
          linkQuery: null,
          appointment: a,
          passed: date === today && isPastTime(a.at, now),
        });
      });
    }
    const caregiverId = this.ctx.caregiverId();
    if (caregiverId) {
      this.db.careSessions
        .query((s) => s.caregiverId === caregiverId && (s.status === 'scheduled' || s.status === 'confirmed'))
        .forEach((s) => {
          const psychologist = this.db.psychologists.find((p) => p.id === s.psychologistId);
          list.push({
            key: s.id,
            at: s.startAt,
            date: dateOf(s.startAt),
            time: timeOf(s.startAt),
            title: `Sua conversa com ${psychologist ? withArticle(psychologist.displayName) : 'o psicólogo'}`,
            support: null,
            icon: s.modality === 'online' ? 'video' : s.modality === 'in_person_home' ? 'house' : 'building-2',
            kindLabel: null,
            accent: null,
            kind: 'you',
            forYou: true,
            eventType: null,
            link: '/cuidador/cuidar-de-mim/atendimento',
            linkQuery: null,
            appointment: null,
            passed: false,
          });
        });
      // Os encontros em que a pessoa está inscrita (docs/20, regra 2: só o que já é dela), com o selo do tipo.
      enrolledMeetingsOf(this.db.activities.list(), this.db.activityEnrollments.list(), caregiverId, now).forEach((m) =>
        list.push({
          key: m.meetingId,
          at: m.startAt,
          date: dateOf(m.startAt),
          time: timeOf(m.startAt),
          title: m.title,
          // A linha de dia e hora da turma de terapia em grupo ("Quartas às 16:00", AC-R27-86).
          support: m.scheduleLine,
          icon: EVENT_TYPE_ICONS[m.type],
          kindLabel: null,
          accent: null,
          kind: 'you',
          forYou: true,
          eventType: m.type,
          link: '/cuidador/cuidar-de-mim/grupos',
          linkQuery: { atividade: m.activityId },
          appointment: null,
          passed: false,
        }),
      );
    }
    return list;
  });

  // ===== Calendário =====

  /** O dia e o tipo de cada compromisso, na ordem do horário (a ordem das marcas do dia). */
  protected readonly calendarEvents = computed<CgCalendarEvent[]>(() =>
    sortByTime(this.entries()).map((e) => ({ date: e.date, kind: e.kind })),
  );
  protected readonly dayEntries = computed(() => onDate(this.entries(), this.selectedDate()));
  protected readonly selectedHeading = computed(() => dayCardHeading(this.selectedDate(), this.ctx.today()));
  /** Dia que já passou: só se lê (não se adiciona compromisso no passado). */
  protected readonly selectedIsPast = computed(() => this.selectedDate() < this.ctx.today());

  // ===== Lista =====

  protected readonly upcomingGroups = computed(() => {
    const today = this.ctx.today();
    return groupByDay(betweenDates(this.entries(), today, windowEnd(today, this.windowDays())));
  });
  protected readonly pastGroups = computed(() => {
    const today = this.ctx.today();
    return groupByDay(betweenDates(this.entries(), addDays(today, -PAST_DAYS), addDays(today, -1)));
  });
  protected readonly hasPast = computed(() => this.pastGroups().length > 0);
  /** Nada na agenda: o vazio acolhedor da lista. */
  protected readonly isEmpty = computed(() => this.entries().length === 0);

  protected readonly selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.db.careAppointments.get(id) ?? null) : null;
  });
  protected readonly detailTitle = computed(() => this.selected()?.title ?? 'Compromisso');

  constructor() {
    if (inject(ActivatedRoute).snapshot.queryParamMap.has('novo')) {
      afterNextRender(
        () => {
          this.openNew();
          this.location.replaceState('/cuidador/rotina/agenda');
        },
        { injector: this.injector },
      );
    }
  }

  protected heading(date: ISODate): string {
    return dayHeading(date, this.ctx.today());
  }

  protected whenOf(at: ISODateTime): string {
    return whenText(at, this.ctx.today());
  }

  /** O ícone, o nome e a tinta que a tela mostra para um compromisso guardado (o Livre nunca vê um tipo da rede). */
  protected kindOf(kind: string): ReturnType<typeof appointmentKindView> {
    return appointmentKindView(kind, this.ctx.planId());
  }

  /**
   * A pessoa escolheu um ícone. Se o nome está vazio (ou é o que a tela preencheu antes), ele recebe o nome do ícone, e ela
   * só digita se quiser detalhar; o que ela escreveu nunca é trocado. "Consulta ou compromisso" não preenche nada.
   */
  protected chooseKind(kind: AppointmentKind | null): void {
    const value = kind ?? DEFAULT_APPOINTMENT_KIND;
    this.form.controls.kind.setValue(value);
    this.form.controls.kind.markAsDirty();
    const title = this.form.controls.title;
    if (title.value.trim() === '' || title.value === this.autoTitle) {
      this.autoTitle = value === DEFAULT_APPOINTMENT_KIND ? '' : this.kindOf(value).label;
      title.setValue(this.autoTitle);
    }
  }

  protected messageOf(field: string): string | null {
    return this.problems().find((p) => p.field === field)?.message ?? null;
  }

  protected setView(view: AgendaView): void {
    this.views.set(view);
  }

  /** Escolhe o dia do calendário (o calendário acompanha). */
  protected selectDay(date: ISODate | null): void {
    if (date) {
      this.selectedDate.set(date);
    }
  }

  // ===== Novo e remarcar =====

  /**
   * Abre "Novo compromisso", com "Consulta ou compromisso" já escolhida (AC-R27-143). Com `date` (o dia aberto no
   * calendário), "Quando" já traz esse dia e uma hora sugerida, e o eco pede para conferir a hora (AC-R27-146).
   */
  protected openNew(date: ISODate = ''): void {
    // Um formulário fechado sem salvar guarda o que foi digitado enquanto a pessoa continuar nesta tela (UX B.2): fechar pelo
    // fundo, pelo X ou por "Cancelar" nunca faz ninguém perder o texto. Reabrir mostra tudo como estava.
    if (this.newDraftKept && this.editingId() === null && this.form.dirty) {
      if (date) {
        this.form.controls.when.setValue(suggestedWhen(date, this.clock.now()));
        this.whenAssumed.set(true);
      }
      this.submitted.set(false);
      this.failure.set(null);
      this.formOpen.set(true);
      return;
    }
    this.editingId.set(null);
    this.resetForm({
      title: '',
      kind: DEFAULT_APPOINTMENT_KIND,
      when: date ? suggestedWhen(date, this.clock.now()) : '',
      place: '',
      reminder: true,
    });
    this.whenAssumed.set(date !== '');
    this.newDraftKept = true;
    this.formOpen.set(true);
  }

  protected openDetail(id: ID): void {
    if (!id) {
      return;
    }
    this.selectedId.set(id);
    this.detailOpen.set(true);
  }

  protected startReschedule(): void {
    const apt = this.selected();
    if (!apt) {
      return;
    }
    this.editingId.set(apt.id);
    this.resetForm({
      title: apt.title,
      kind: apt.kind,
      when: instantToWhen(apt.at),
      place: apt.place ?? '',
      reminder: apt.reminder,
    });
    // Uma folha por vez: o detalhe fecha antes de o formulário abrir.
    this.detailOpen.set(false);
    this.formOpen.set(true);
  }

  private resetForm(value: { title: string; kind: AppointmentKind; when: string; place: string; reminder: boolean }): void {
    this.submitted.set(false);
    this.failure.set(null);
    this.serviceProblems.set([]);
    this.whenAssumed.set(false);
    this.autoTitle = '';
    this.newDraftKept = false;
    this.form.reset(value);
  }

  protected save(): void {
    this.submitted.set(true);
    this.failure.set(null);
    this.serviceProblems.set([]);
    const raw = this.form.getRawValue();
    if (this.problems().length > 0) {
      // O foco vai ao primeiro campo com problema, também quando a lista de erros é a mesma da tentativa anterior (AC-R27-160).
      this.focusFirstProblem();
      return;
    }
    const input: AppointmentInput = {
      title: raw.title,
      kind: raw.kind,
      when: raw.when,
      place: raw.place,
      reminder: raw.reminder,
    };
    try {
      const editing = this.editingId();
      if (editing) {
        const { before, after } = this.agenda.update(editing, input);
        this.formOpen.set(false);
        // O calendário vai ao dia novo; o "Desfazer" volta ao de antes.
        this.selectDay(dateOf(after.at));
        this.toasts.show({
          message: `Remarcado para ${this.whenOf(after.at)}.`,
          durationMs: 8000,
          action: {
            label: 'Desfazer',
            run: () => {
              this.agenda.restore(before);
              this.selectDay(dateOf(before.at));
            },
          },
        });
      } else {
        const created = this.agenda.add(this.ctx.elderId() ?? '', input);
        this.newDraftKept = false;
        this.formOpen.set(false);
        this.selectDay(dateOf(created.at));
        this.toasts.show({
          message: 'Compromisso salvo.',
          durationMs: 8000,
          action: { label: 'Desfazer', run: () => this.agenda.remove(created.id) },
        });
      }
    } catch (error) {
      if (error instanceof AgendaError) {
        // A regra do núcleo achou o que a tela não viu (a hora passou enquanto a folha estava aberta): o erro vai ao campo.
        this.serviceProblems.set(error.problems);
        this.submitted.set(true);
        this.form.updateValueAndValidity();
        if (this.problems().length > 0) {
          this.focusFirstProblem();
          return;
        }
      }
      // Falha de sistema: a frase única, junto do botão (nunca a mensagem crua da exceção).
      this.failure.set(failureText('salvar'));
    }
  }

  private focusFirstProblem(): void {
    afterNextRender(() => this.summary()?.focus(), { injector: this.injector });
  }

  // ===== Detalhe: lembrete e excluir =====

  protected setReminder(id: ID, reminder: boolean): void {
    this.agenda.setReminder(id, reminder);
  }

  protected askRemove(): void {
    this.detailOpen.set(false);
    this.confirmOpen.set(true);
  }

  protected remove(): void {
    const id = this.selectedId();
    if (!id) {
      return;
    }
    const removed = this.agenda.remove(id);
    this.confirmOpen.set(false);
    this.selectedId.set(null);
    this.toasts.show({
      message: 'Compromisso excluído.',
      durationMs: 8000,
      action: {
        label: 'Desfazer',
        run: () => {
          this.agenda.restore(removed);
          this.selectDay(dateOf(removed.at));
        },
      },
    });
  }
}
