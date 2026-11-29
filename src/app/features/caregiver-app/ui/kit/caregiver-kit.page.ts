import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DoseSlot } from '../../../../core/rules/medication-doses';
import { EmptyStateComponent } from '../../../../shared/ui/display/empty-state.component';
import { IconComponent } from '../../../../shared/ui/display/icon.component';
import { ErrorSummaryComponent, ErrorSummaryItem } from '../../../../shared/ui/forms/error-summary.component';
import { FormFieldComponent } from '../../../../shared/ui/forms/form-field.component';
import { NxInputDirective } from '../../../../shared/ui/forms/input.directive';
import { whenEcho } from '../../routine/state/agenda-format';
import { appointmentKindOptions } from '../../state/service-kind';
import { ContactDialogService } from '../../state/contact-dialog.service';
import { CgCardComponent } from '../cg-card.component';
import { CgChoice, CgChoiceGroupComponent } from '../cg-choice-group.component';
import { CgDoseComponent } from '../cg-dose.component';
import { CG_ACCENTS } from '../cg-accent';
import { CgEmergencyNoteComponent } from '../cg-emergency-note.component';
import { CgEmptyComponent } from '../cg-empty.component';
import { CgFieldErrorComponent } from '../cg-field-error.component';
import { CgKindPickerComponent } from '../cg-kind-picker.component';
import { CgHeroComponent } from '../cg-hero.component';
import { CgIconBadgeComponent } from '../cg-icon-badge.component';
import { CG_ILLUSTRATION_NAMES, CgIllustrationComponent } from '../cg-illustration.component';
import { CgMoodComponent, MoodValue } from '../cg-mood.component';
import { CgNoteComponent } from '../cg-note.component';
import { CgEventBadgeComponent } from '../cg-event-badge.component';
import { CgSectionComponent } from '../cg-section.component';
import { CgPlanTagComponent } from '../cg-plan-tag.component';
import { CgProgressRingComponent } from '../cg-progress-ring.component';
import { CgRatingPairComponent } from '../cg-rating-pair.component';
import { CgRatingValue } from '../cg-rating.component';
import { CgRowComponent } from '../cg-row.component';
import { CgSealComponent } from '../cg-seal.component';
import { CgSheetComponent } from '../cg-sheet.component';
import { CgSwitchComponent } from '../cg-switch.component';
import { CgTextSizeComponent } from '../cg-text-size.component';
import { CgTrendComponent, CgTrendItem } from '../cg-trend.component';

/**
 * Catálogo do kit visual do cuidador (só em modo de desenvolvimento, `/cuidador/_kit`, com sessão de cuidador):
 * cada componente de `features/caregiver-app/ui` com dados genéricos. Serve para ver o tema nas três letras e nas
 * três larguras antes de montar uma tela. Nunca existe em produção.
 */
@Component({
  selector: 'app-caregiver-kit-page',
  styles: `
    .kit-art { display: flex; flex-wrap: wrap; gap: 1rem; margin: 0 0 1rem; padding: 1rem; border: 1px solid var(--cg-border); border-radius: var(--cg-radius-card); background: var(--cg-surface); }
    .kit-art--dark { background: var(--nx-blue-900); }
    .kit-art figure { display: grid; justify-items: center; gap: 0.25rem; margin: 0; }
    .kit-art figcaption { color: var(--cg-text-soft); font-size: var(--cg-fs-caption); }
    .kit-accents { display: grid; gap: 0.75rem; margin-bottom: 1rem; }
    .kit-accent { display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; padding: 1rem; border-radius: var(--cg-radius-card); background: var(--cg-acc-tint); }
  `,
  imports: [
    ErrorSummaryComponent,
    FormFieldComponent,
    IconComponent,
    NxInputDirective,
    CgFieldErrorComponent,
    CgKindPickerComponent,
    CgCardComponent,
    CgChoiceGroupComponent,
    CgDoseComponent,
    CgEmergencyNoteComponent,
    CgEmptyComponent,
    CgHeroComponent,
    CgIconBadgeComponent,
    CgIllustrationComponent,
    CgMoodComponent,
    CgNoteComponent,
    CgEventBadgeComponent,
    CgPlanTagComponent,
    CgSectionComponent,
    CgProgressRingComponent,
    CgRatingPairComponent,
    CgRowComponent,
    CgSealComponent,
    CgSheetComponent,
    CgSwitchComponent,
    CgTextSizeComponent,
    CgTrendComponent,
    EmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cg-hero title="Kit do cuidador" description="Os componentes do aplicativo, com dados de exemplo." illustration="welcome" accent="hoje" />

    <section class="cg-section"><h2 class="cg-section__title">Vida: ilustrações</h2>
      <div class="kit-art">
        @for (name of illustrations; track name) {
          <figure><app-cg-illustration [name]="name" size="md" /><figcaption>{{ name }}</figcaption></figure>
        }
      </div>
      <p class="cg-meta">Tom accent (a seção corrente) e tom light (sobre o azul da Entrada):</p>
      <div class="kit-art">
        @for (name of illustrations; track name) {
          <figure><app-cg-illustration [name]="name" size="md" tone="accent" /></figure>
        }
      </div>
      <div class="kit-art kit-art--dark">
        @for (name of illustrations; track name) {
          <figure><app-cg-illustration [name]="name" size="md" tone="light" /></figure>
        }
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Vida: acentos por seção</h2>
      <div class="kit-accents">
        @for (accent of accents; track accent) {
          <div class="kit-accent" [class]="'kit-accent cg-sec--' + accent">
            <app-cg-icon-badge icon="pill" size="lg" />
            <app-cg-icon-badge icon="heart" size="md" solid />
            <app-cg-progress-ring [value]="2" [max]="4" size="md" label="administrados" />
            <app-cg-seal icon="sparkles">{{ accent }}</app-cg-seal>
            <app-cg-seal tone="care" icon="house">Atende em casa</app-cg-seal>
            <app-cg-seal tone="gold" icon="award">Profissional bem avaliado</app-cg-seal>
            <app-cg-seal tone="gold" icon="award" size="lg">Parceiro bem avaliado</app-cg-seal>
          </div>
        }
      </div>
      <div class="kit-accents">
        <app-cg-progress-ring [value]="4" [max]="4" size="lg" label="administrados" />
        <app-cg-progress-ring [value]="0" [max]="3" size="sm" label="administrados" />
        <app-cg-progress-ring [value]="1" [max]="3" size="md" label="administrados" />
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Vida: cartões e ladrilhos</h2>
      <ul class="cg-tiles cg-tiles--3">
        <li><app-cg-card layout="tile" icon="messages-square" illustration="chat" title="Ladrilho com desenho" link="/cuidador/_kit">Uma frase curta.</app-cg-card></li>
        <li><app-cg-card layout="tile" icon="users" title="Ladrilho com emblema" link="/cuidador/_kit">Uma frase curta.</app-cg-card></li>
        <li><app-cg-card icon="calendar" title="Cartão com emblema" link="/cuidador/_kit">Uma frase curta.</app-cg-card></li>
      </ul>
      <div class="cg-stack cg-stack--tight">
        <app-cg-empty illustration="medicine" title="Estado vazio com desenho" text="Uma frase que acolhe e diz o que fazer.">
          <button type="button" class="btn btn--primary">Cadastrar um remédio</button>
        </app-cg-empty>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Avisos calmos</h2>
      <div class="cg-stack cg-stack--tight">
        <app-cg-note variant="care" heading="A equipe de psicologia vai falar com você hoje.">Você não precisa fazer nada.<button cgNoteActions type="button" class="cg-link-btn">Prefere falar agora?</button></app-cg-note>
        <app-cg-note variant="info">Seu plano muda para o Livre em 14/11.</app-cg-note>
        <app-cg-note variant="soft" icon="hourglass">Pedido enviado. A equipe responde em até 24 horas úteis.</app-cg-note>
        <app-cg-note variant="ok">Registrado às 08:12.</app-cg-note>
        <app-cg-note variant="late">Ainda não registrado.</app-cg-note>
        <app-cg-note variant="error">Informe a data de nascimento.</app-cg-note>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Cartões</h2>
      <div class="cg-grid">
        <app-cg-card title="Próximo compromisso" icon="calendar">Fisioterapia, hoje às 14:00<button cgCardFooter type="button" class="cg-link-btn">Ver agenda</button></app-cg-card>
        <app-cg-card title="Como estou" icon="heart-pulse" link="/cuidador/cuidar-de-mim/como-estou">Anote como você está.</app-cg-card>
        <app-cg-card title="Cartão suave" variant="soft">Texto de apoio em até três linhas.</app-cg-card>
        <app-cg-card title="Cartão de cuidado" variant="care">A equipe está aqui para conversar.</app-cg-card>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Remédios de hoje</h2>
      <div class="cg-stack cg-stack--tight">
        @for (slot of slots; track slot.key) {
          <app-cg-dose [slot]="slot" />
        }
      </div>
      <h3 class="cg-section__title">Variante grande (pouca familiaridade digital)</h3>
      <div class="cg-stack cg-stack--tight">
        @for (slot of slots.slice(0, 1); track slot.key) {
          <app-cg-dose [slot]="slot" size="large" />
        }
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Como você está hoje?</h2>
      <app-cg-mood [(value)]="mood" />
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Lista, escolha e chave</h2>
      <ul class="cg-list">
        <li><app-cg-row title="Meu plano" description="Cuida · R$ 119,90 por mês" icon="credit-card" link="/cuidador/mais/plano" /></li>
        <li><app-cg-row title="Família" description="Compartilhe a rotina" icon="users" link="/cuidador/mais/familia" [current]="true" /></li>
      </ul>
      <div class="cg-section"><app-cg-choice-group legend="Quem você cuida" [options]="options" [(value)]="choice" /></div>
      <app-cg-switch label="Lembrar deste compromisso" hint="Aviso um dia antes." [(checked)]="remind" onText="Você autorizou" offText="Você não autorizou" />
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Plano</h2>
      <div class="cg-stack cg-stack--tight">
        <p><app-cg-plan-tag plan="livre" /> <app-cg-plan-tag plan="essencial" /> <app-cg-plan-tag plan="cuida" /> <app-cg-plan-tag plan="sustenta" /></p>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Encontros: tipo e seção</h2>
      <app-cg-section title="Encontros" [count]="3" [headingLevel]="3">
        <button cgSectionEnd type="button" class="cg-link-btn">Ver todos</button>
        <p class="cg-tags">
          <app-cg-event-badge type="training" />
          <app-cg-event-badge type="group_therapy" />
          <app-cg-event-badge type="training" size="sm" />
        </p>
      </app-cg-section>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Avaliar</h2>
      <app-cg-rating-pair [(quality)]="quality" [(punctuality)]="punctuality" [showErrors]="true" />
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Compromisso por ícone e "Quando"</h2>
      <div class="cg-stack">
        <app-cg-kind-picker legend="Qual é o compromisso?" [options]="kindOptions" [(value)]="kind" />
        <app-cg-kind-picker legend="Qual é o compromisso? (plano Livre)" [options]="kindOptionsFree" [(value)]="kindFree" />
        <app-form-field label="Quando" hint="Toque no campo para escolher o dia e a hora." controlId="kit-when">
          <input appInput type="datetime-local" step="300" [value]="when()" (input)="onWhen($event)" />
          <p class="cg-when-echo" aria-live="polite">
            @if (whenText(); as text) {
              <svg appIcon="calendar-clock" size="sm"></svg><span>{{ text }}</span>
            }
          </p>
        </app-form-field>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Erros: de campo, resumo e de ação</h2>
      <div class="cg-stack">
        <app-error-summary action="salvar" [autoFocus]="false" [items]="errorItems" />
        <app-form-field label="Nome do remédio" controlId="kit-med-name" error="Informe o nome do remédio.">
          <input appInput id="kit-med-name" />
        </app-form-field>
        <div id="kit-med-times">
          <app-cg-field-error>Escolha pelo menos um horário para o remédio.</app-cg-field-error>
        </div>
        <app-cg-note variant="error" compact heading="Não foi possível salvar">Tente novamente. Se o problema continuar, fale conosco.</app-cg-note>
      </div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Suas conversas de acompanhamento</h2>
      <app-cg-trend [items]="trend" />
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Tamanho da letra</h2>
      <app-cg-text-size [showLegend]="true" />
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Estado vazio e emergência</h2>
      <app-empty-state title="Nenhum remédio cadastrado" text="Cadastre o primeiro para marcar quando der."><button type="button" class="btn btn--primary">Cadastrar um remédio</button></app-empty-state>
      <div class="cg-stack cg-stack--tight"><app-cg-emergency-note /><app-cg-emergency-note variant="full" /></div>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Dia, horário e ficha de sugestão</h2>
      <!-- Marcar conversa (docs/22-rodada-ux.md, C.4): o dia em faixa de fichas e os horários por pessoa e por período. O cabeçalho de passo (app-cg-steps) leva o h1 da tela e por isso não entra neste catálogo. -->
      <fieldset class="cg-days">
        <legend class="cg-days__legend">Dia</legend>
        <div class="cg-days__list">
          @for (day of kitDays; track day.num) {
            <label class="cg-day" [class.is-selected]="kitDay() === day.num">
              <input class="cg-day__input" type="radio" name="kit-day" [checked]="kitDay() === day.num" [attr.aria-label]="day.aria" (change)="kitDay.set(day.num)" />
              @if (kitDay() === day.num) {
                <svg class="cg-day__check" appIcon="check" size="sm"></svg>
              }
              <span class="cg-day__dow" aria-hidden="true">{{ day.dow }}</span>
              <span class="cg-day__num" aria-hidden="true">{{ day.num }}</span>
              <span class="cg-day__mon" aria-hidden="true">nov</span>
            </label>
          }
        </div>
      </fieldset>
      <fieldset class="cg-times">
        <legend class="cg-times__legend">Horários de quinta-feira, 5 de novembro</legend>
        <section class="cg-times__who" aria-labelledby="kit-times-name">
          <h3 class="cg-times__name" id="kit-times-name">Pessoa de Exemplo</h3>
          <div class="cg-times__row">
            <p class="cg-times__period" id="kit-times-am"><svg appIcon="sunrise" size="sm"></svg>Manhã</p>
            <div class="cg-times__grid" role="group" aria-labelledby="kit-times-name kit-times-am">
              @for (time of kitTimes; track time) {
                <label class="cg-time" [class.is-selected]="kitTime() === time">
                  <input class="cg-time__input" type="radio" name="kit-time" [checked]="kitTime() === time" [attr.aria-label]="time + ', com Pessoa de Exemplo'" (change)="kitTime.set(time)" />
                  <span class="cg-time__text" aria-hidden="true">
                    @if (kitTime() === time) {
                      <svg appIcon="check" size="sm"></svg>
                    }
                    {{ time }}
                  </span>
                </label>
              }
            </div>
          </div>
        </section>
      </fieldset>
      <p class="cg-tags"><button type="button" class="cg-chip">Registrar um remédio</button><button type="button" class="cg-chip">Adicionar um compromisso</button></p>
    </section>

    <section class="cg-section"><h2 class="cg-section__title">Folha: leitura, formulário e confirmação</h2>
      <div class="cg-actions">
        <button type="button" class="btn" (click)="readOpen.set(true)">Abrir uma leitura</button>
        <button type="button" class="btn" (click)="formOpen.set(true)">Abrir um formulário</button>
        <button type="button" class="btn" (click)="sheetOpen.set(true)">Abrir uma confirmação</button>
        <button type="button" class="btn" (click)="contact.open()">Fale conosco</button>
      </div>
      <app-cg-sheet heading="Entender as faixas" [(open)]="readOpen">
        <p>A escala ajuda a equipe a escutar você. Não é um diagnóstico.</p>
        <ng-container cgSheetActions>
          <button type="button" class="btn" (click)="readOpen.set(false)">Fechar</button>
        </ng-container>
      </app-cg-sheet>
      <app-cg-sheet heading="Solicitar serviço" lead="Para Profissional de exemplo, Fisioterapia." [(open)]="formOpen">
        <app-form-field label="O que você precisa?" controlId="kit-need">
          <textarea appInput rows="3"></textarea>
        </app-form-field>
        <app-cg-note cgSheetStatus variant="error" compact>Não foi possível enviar. Tente novamente. Se o problema continuar, fale conosco.</app-cg-note>
        <ng-container cgSheetActions>
          <button type="button" class="btn btn--primary" (click)="formOpen.set(false)">Enviar pedido</button>
          <button type="button" class="cg-link-btn" (click)="formOpen.set(false)">Cancelar</button>
        </ng-container>
      </app-cg-sheet>
      <app-cg-sheet heading="Cancelar a conversa?" size="sm" initialFocus="safe-action" [(open)]="sheetOpen">
        <p>A conversa de quinta, às 14:00, será cancelada. O horário volta para a agenda.</p>
        <ng-container cgSheetActions>
          <button type="button" class="btn btn--danger-quiet" (click)="sheetOpen.set(false)">Cancelar a conversa</button>
          <button type="button" class="cg-link-btn" (click)="sheetOpen.set(false)">Manter a conversa</button>
        </ng-container>
      </app-cg-sheet>
    </section>
  `,
})
export class CaregiverKitPageComponent {
  protected readonly contact = inject(ContactDialogService);
  protected readonly illustrations = CG_ILLUSTRATION_NAMES;
  protected readonly accents = CG_ACCENTS;

  protected readonly mood = signal<MoodValue | null>(null);
  protected readonly choice = signal<string | null>(null);
  protected readonly remind = signal(true);
  protected readonly quality = signal<CgRatingValue | null>(null);
  protected readonly punctuality = signal<CgRatingValue | null>(null);
  protected readonly kitDays = [
    { dow: 'amanhã', num: '5', aria: 'amanhã, quinta-feira, 5 de novembro, 3 horários' },
    { dow: 'sex', num: '6', aria: 'sexta-feira, 6 de novembro, 2 horários' },
    { dow: 'seg', num: '9', aria: 'segunda-feira, 9 de novembro, 4 horários' },
  ];
  protected readonly kitDay = signal('5');
  protected readonly kitTimes = ['08:00', '09:00', '10:00'];
  protected readonly kitTime = signal<string | null>('09:00');
  protected readonly sheetOpen = signal(false);
  protected readonly readOpen = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly kindOptions = appointmentKindOptions('cuida');
  protected readonly kindOptionsFree = appointmentKindOptions('livre');
  protected readonly kind = signal<string | null>('appointment');
  protected readonly kindFree = signal<string | null>('appointment');
  protected readonly when = signal('2026-11-27T14:00');
  protected readonly whenText = computed(() => whenEcho(this.when()));
  protected readonly errorItems: readonly ErrorSummaryItem[] = [
    { controlId: 'kit-med-name', message: 'Informe o nome do remédio.' },
    { controlId: 'kit-med-times', message: 'Escolha pelo menos um horário para o remédio.' },
  ];

  protected onWhen(event: Event): void {
    this.when.set((event.target as HTMLInputElement).value);
  }

  protected readonly options: readonly CgChoice<string>[] = [
    { value: 'a', label: 'Minha mãe', hint: 'Ela mora comigo.' },
    { value: 'b', label: 'Meu pai' },
  ];
  protected readonly trend: readonly CgTrendItem[] = [
    { id: '1', dateLabel: '04/11', bandLabel: 'Sobrecarga severa', band: 4, scoreText: '63 pontos', latest: true },
    { id: '2', dateLabel: '04/08', bandLabel: 'Sobrecarga moderada a severa', band: 3, scoreText: '48 pontos' },
    { id: '3', dateLabel: '04/05', bandLabel: 'Sobrecarga moderada', band: 2, scoreText: '30 pontos' },
  ];
  /** Remédios de exemplo (nomes genéricos): um dado, um que passou do horário e um a dar. */
  protected readonly slots: readonly DoseSlot[] = [
    { key: 'k1', medicationId: 'm1', medicationName: 'Remédio A', dosage: '50 mg', date: '2026-01-01', time: '08:00', given: true, checkId: 'c1', givenAt: '2026-01-01T08:12:00-03:00' },
    { key: 'k2', medicationId: 'm2', medicationName: 'Remédio B', dosage: '850 mg', date: '2000-01-01', time: '12:00', given: false },
    { key: 'k3', medicationId: 'm1', medicationName: 'Remédio A', dosage: '50 mg', date: '2999-01-01', time: '20:00', given: false },
  ];
}
