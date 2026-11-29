import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaregiverSessionService } from '../../../core/auth/caregiver-session.service';
import { DoseSlot, dosesForDate } from '../../../core/rules/medication-doses';
import { configureCoreTest } from '../../../core/testing/test-helpers';
import { ContactDialogService } from '../state/contact-dialog.service';
import { HistoryLayersService } from '../state/history-layers.service';
import { BootedCaregiverApp, bootCaregiverApp, settleCaregiver } from '../testing';
import {
  CG_NAV_ITEMS,
  CgCardComponent,
  CgChoice,
  CgChoiceGroupComponent,
  CgDoseComponent,
  CgEmergencyNoteComponent,
  CgEventBadgeComponent,
  CgMoodComponent,
  CgNoteComponent,
  CgPageHeaderComponent,
  CgPlanTagComponent,
  CgRatingPairComponent,
  CgRowComponent,
  CgSectionComponent,
  CgSheetComponent,
  CgSwitchComponent,
  CgTrendComponent,
  CgTrendItem,
  trendItemLabel,
  MOOD_OPTIONS,
  MoodValue,
  CgRatingValue,
  moodLabel,
  ratingPairMissing,
} from './index';

const click = (el: Element | null | undefined): void => {
  if (!el) {
    throw new Error('elemento não encontrado');
  }
  (el as HTMLElement).click();
};
const text = (el: Element | null | undefined): string =>
  (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

@Component({
  selector: 'app-kit-host',
  imports: [
    CgCardComponent,
    CgChoiceGroupComponent,
    CgDoseComponent,
    CgEmergencyNoteComponent,
    CgEventBadgeComponent,
    CgMoodComponent,
    CgNoteComponent,
    CgPageHeaderComponent,
    CgPlanTagComponent,
    CgRatingPairComponent,
    CgRowComponent,
    CgSectionComponent,
    CgSheetComponent,
    CgSwitchComponent,
    CgTrendComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cg-page-header title="Remédios" description="Marque o que você já deu hoje." backLink="/cuidador/hoje" backLabel="Hoje" />
    <app-cg-card title="Próximo compromisso" icon="calendar" variant="care">Fisioterapia, hoje às 14:00</app-cg-card>
    <app-cg-card title="Como estou" link="/cuidador/cuidar-de-mim/como-estou">Anote como você está.</app-cg-card>
    <app-cg-note variant="care" heading="A equipe vai falar com você hoje">Por telefone.</app-cg-note>
    <app-cg-note variant="error">Informe a data.</app-cg-note>
    <ul class="cg-list">
      <li><app-cg-row title="Meu plano" description="Cuida" icon="credit-card" link="/cuidador/mais/plano" /></li>
      <li><app-cg-row title="Sair" [chevron]="false" (activated)="rowTapped.set(rowTapped() + 1)" /></li>
    </ul>
    <app-cg-choice-group legend="Quem você cuida" [options]="options" [(value)]="choice" />
    <app-cg-switch label="Lembrar deste compromisso" hint="Aviso um dia antes." [(checked)]="remind" />
    <app-cg-mood [(value)]="mood" (chosen)="chosen.set([...chosen(), $event])" />
    @for (slot of slots(); track slot.key) {
      <app-cg-dose [slot]="slot" (given)="given.set([...given(), $event.time])" (undo)="undone.set([...undone(), $event.time])" />
    }
    <app-cg-section title="Encontros" [count]="2" data-role="events">
      <button cgSectionEnd type="button" class="cg-link-btn" data-role="events-end">Ver todos</button>
      <app-cg-event-badge type="training" size="sm" />
      <app-cg-event-badge type="group_therapy" />
    </app-cg-section>
    <section data-role="nested">
      <h2>Seção com título</h2>
      <app-cg-card [headingLevel]="3" title="Cartão dentro da seção">Texto.</app-cg-card>
      <app-cg-section [headingLevel]="3" title="Dentro da seção."><p>Corpo.</p></app-cg-section>
    </section>
    <app-cg-rating-pair [(quality)]="quality" [(punctuality)]="punctuality" [showErrors]="tried()" />
    <app-cg-trend [items]="trend" />
    <app-cg-plan-tag plan="sustenta" />
    <app-cg-emergency-note />
    <app-cg-emergency-note variant="full" />
    <app-cg-sheet heading="Cancelar a conversa?" size="sm" [lead]="sheetLead()" [tone]="sheetTone()" [initialFocus]="sheetFocus()" [(open)]="sheetOpen">
      <p>A conversa será cancelada.</p>
      @if (sheetError(); as error) {
        <app-cg-note cgSheetStatus variant="error" compact data-role="sheet-error">{{ error }}</app-cg-note>
      }
      <ng-container cgSheetActions>
        <button type="button" class="btn btn--danger-quiet" data-role="confirm">Cancelar a conversa</button>
        <button type="button" class="cg-link-btn" data-role="back" (click)="sheetOpen.set(false)">Manter a conversa</button>
      </ng-container>
    </app-cg-sheet>
  `,
})
class KitHostComponent {
  readonly options: CgChoice<string>[] = [
    { value: 'mae', label: 'Minha mãe', hint: 'Ela mora comigo.' },
    { value: 'pai', label: 'Meu pai' },
  ];
  readonly choice = signal<string | null>(null);
  readonly remind = signal(false);
  readonly mood = signal<MoodValue | null>(null);
  readonly chosen = signal<MoodValue[]>([]);
  readonly rowTapped = signal(0);
  readonly given = signal<string[]>([]);
  readonly undone = signal<string[]>([]);
  readonly tried = signal(false);
  readonly sheetLead = signal<string | undefined>(undefined);
  readonly sheetTone = signal<'default' | 'danger'>('default');
  readonly sheetFocus = signal<'title' | 'safe-action'>('title');
  readonly sheetError = signal<string | null>(null);
  readonly slots = signal<DoseSlot[]>([]);
  readonly quality = signal<CgRatingValue | null>(null);
  readonly punctuality = signal<CgRatingValue | null>(null);
  readonly sheetOpen = signal(false);
  readonly trend: CgTrendItem[] = [
    { id: 'a', dateLabel: '04/11', bandLabel: 'Sobrecarga severa', band: 4, scoreText: '63 pontos', latest: true },
    { id: 'b', dateLabel: '10/08', bandLabel: 'Sobrecarga moderada a severa', band: 3, scoreText: '48 pontos' },
  ];
}

function mountKit(caregiverId: string | null, time = '12:00'): ComponentFixture<KitHostComponent> {
  configureCoreTest({ seed: true, time, providers: [provideRouter([])] });
  if (caregiverId) {
    TestBed.inject(CaregiverSessionService).signIn(caregiverId);
  }
  const fixture = TestBed.createComponent(KitHostComponent);
  const host = fixture.componentInstance;
  const db = TestBed.inject(CaregiverSessionService);
  void db;
  host.slots.set(
    dosesForDate(
      '2026-11-04',
      [
        { id: 'm1', elderId: 'x', name: 'Losartana', dosage: '50 mg', times: ['08:00', '12:00', '20:00'], active: true, createdAt: '', updatedAt: '' },
      ],
      [{ id: 'd1', medicationId: 'm1', date: '2026-11-04', time: '12:00', givenAt: '2026-11-04T12:08:00-03:00', createdAt: '', updatedAt: '' }],
    ),
  );
  fixture.detectChanges();
  return fixture;
}

describe('Kit visual do aplicativo do cuidador (UX Parte A)', () => {
  afterEach(() => TestBed.resetTestingModule());

  const root = (f: ComponentFixture<unknown>): HTMLElement => f.nativeElement as HTMLElement;
  const all = <T extends Element = HTMLElement>(f: ComponentFixture<unknown>, s: string): T[] =>
    Array.from(root(f).querySelectorAll<T>(s));

  it('cabeçalho de página: um h1, apoio e "Voltar" com o nome da tela para leitor de tela', () => {
    const f = mountKit('cg_0001');
    expect(all(f, 'h1')).toHaveLength(1);
    expect(text(root(f).querySelector('h1'))).toBe('Remédios');
    expect(text(root(f).querySelector('.cg-page-header__desc'))).toBe('Marque o que você já deu hoje.');
    const back = root(f).querySelector('.cg-page-header__back');
    expect(back?.getAttribute('href')).toBe('/cuidador/hoje');
    expect(text(back)).toBe('Voltar para Hoje');
  });

  it('cartão: seção com título h2 (padrão) ligado por aria-labelledby; com link, o cartão inteiro é um único <a>', () => {
    const f = mountKit('cg_0001');
    const sections = all(f, 'section.cg-card');
    const care = sections.find((s) => text(s).includes('Próximo compromisso'));
    expect(care?.classList.contains('cg-card--care')).toBe(true);
    const titleId = care?.getAttribute('aria-labelledby') ?? '';
    expect(root(f).querySelector(`#${titleId}`)?.tagName).toBe('H2');
    const link = all(f, 'a.cg-card--link')[0];
    expect(link?.getAttribute('href')).toBe('/cuidador/cuidar-de-mim/como-estou');
    expect(link?.querySelectorAll('a, button')).toHaveLength(0);
    expect(text(link)).toContain('Anote como você está.');
  });

  it('QAC-009: dentro de uma seção com h2, o cartão e a seção do kit usam h3 (headingLevel), sem pular de h1 para h3', () => {
    const f = mountKit('cg_0002');
    const nested = root(f).querySelector('[data-role="nested"]');
    expect(nested?.querySelector('app-cg-card .cg-card__title')?.tagName).toBe('H3');
    expect(nested?.querySelector('app-cg-section .cg-section__title')?.tagName).toBe('H3');
    // Fora da seção o padrão é h2: nenhum h3 solto antes de um h2.
    const levels = all(f, 'h1, h2, h3').map((h) => Number(h.tagName.slice(1)));
    levels.forEach((level, index) => {
      if (index > 0) {
        expect(level - (levels[index - 1] as number)).toBeLessThanOrEqual(1);
      }
    });
  });

  it('aviso calmo: ícone e texto; só o erro é role=alert', () => {
    const f = mountKit('cg_0001');
    const notes = all(f, '.cg-note');
    expect(notes[0]?.classList.contains('cg-note--care')).toBe(true);
    expect(notes[0]?.getAttribute('role')).toBe('status');
    expect(text(notes[0]?.querySelector('.cg-note__title'))).toBe('A equipe vai falar com você hoje');
    expect(notes[0]?.querySelector('svg.cg-note__icon')).not.toBeNull();
    expect(notes[1]?.getAttribute('role')).toBe('alert');
  });

  it('item de lista: link ou botão, a linha inteira é o alvo, e botão avisa ao tocar', () => {
    const f = mountKit('cg_0001');
    const rows = all(f, '.cg-row');
    expect(rows[0]?.tagName).toBe('A');
    expect(rows[0]?.getAttribute('href')).toBe('/cuidador/mais/plano');
    expect(text(rows[0])).toContain('Meu plano');
    expect(text(rows[0])).toContain('Cuida');
    expect(rows[1]?.tagName).toBe('BUTTON');
    click(rows[1]);
    expect(f.componentInstance.rowTapped()).toBe(1);
  });

  it('escolha única: rádio nativo, nada marcado, a linha inteira escolhe e o selecionado ganha a classe', () => {
    const f = mountKit('cg_0001');
    const inputs = all<HTMLInputElement>(f, '.cg-choice__input');
    expect(inputs.every((i) => !i.checked)).toBe(true);
    expect(new Set(inputs.map((i) => i.name)).size).toBe(1);
    inputs[1]?.click();
    f.detectChanges();
    expect(f.componentInstance.choice()).toBe('pai');
    expect(all(f, '.cg-choice.is-selected')).toHaveLength(1);
    expect(text(root(f).querySelector('legend.cg-choices__legend'))).toBe('Quem você cuida');
  });

  it('chave: role=switch, estado escrito e a linha inteira é o botão', () => {
    const f = mountKit('cg_0001');
    const button = root(f).querySelector<HTMLButtonElement>('.cg-switch');
    expect(button?.getAttribute('role')).toBe('switch');
    expect(button?.getAttribute('aria-checked')).toBe('false');
    expect(text(root(f).querySelector('.cg-switch__state'))).toBe('Desligado');
    click(button);
    f.detectChanges();
    expect(f.componentInstance.remind()).toBe(true);
    expect(button?.getAttribute('aria-checked')).toBe('true');
    expect(text(root(f).querySelector('.cg-switch__state'))).toBe('Ligado');
  });

  it('humor: 5 opções com o mesmo visual, nada marcado, nome acessível completo e grava ao tocar', () => {
    const f = mountKit('cg_0001');
    expect(MOOD_OPTIONS.map((o) => o.label)).toEqual(['Muito mal', 'Mal', 'Mais ou menos', 'Bem', 'Muito bem']);
    expect(moodLabel(4)).toBe('Bem');
    const group = root(f).querySelector('[role="radiogroup"]');
    expect(group?.getAttribute('aria-label')).toBe('Como você está hoje');
    const inputs = all<HTMLInputElement>(f, '.cg-mood__input');
    expect(inputs).toHaveLength(5);
    expect(inputs.every((i) => !i.checked)).toBe(true);
    expect(inputs[2]?.getAttribute('aria-label')).toBe('Mais ou menos, 3 de 5');
    inputs[3]?.click();
    f.detectChanges();
    expect(f.componentInstance.mood()).toBe(4);
    expect(f.componentInstance.chosen()).toEqual([4]);
    expect(all(f, '.cg-mood__option.is-selected')).toHaveLength(1);
    // Mudar o humor do dia emite de novo.
    inputs[1]?.click();
    expect(f.componentInstance.chosen()).toEqual([4, 2]);
  });

  // ===== Rodada de 27/11/2026, ponto 2: a dose com caixa de marcação "Administrado" (docs/22-rodada-ux.md, seção A) =====

  const box = (dose: Element | undefined): HTMLInputElement => {
    const input = dose?.querySelector<HTMLInputElement>('input.cg-dose__input');
    if (!input) {
      throw new Error('caixa de marcação não encontrada');
    }
    return input;
  };
  /** Marca ou desmarca como a pessoa faz: o navegador troca `checked` e dispara `change`. */
  const toggle = (input: HTMLInputElement): void => {
    input.click();
  };

  it('AC-R27-09, 10 e 15: cada dose tem a caixa nativa "Administrado" com o remédio, a dose e a hora no nome acessível; os estados não dependem só de cor', () => {
    // Agora são 12:00 (relógio simulado). As doses: 08:00 (passou), 12:00 (administrada) e 20:00 (a administrar).
    const f = mountKit('cg_0001');
    const doses = all(f, '.cg-dose');
    expect(doses).toHaveLength(3);
    doses.forEach((dose) => {
      const input = box(dose);
      expect(input.type).toBe('checkbox');
      expect(input.closest('label.cg-dose__check')).not.toBeNull();
      expect(text(dose.querySelector('.cg-dose__label'))).toMatch(/^Administrado/);
      // Não existe mais botão "Dei" nem link "Desfazer" na linha.
      expect(dose.querySelector('.cg-dose__action, .cg-dose__undo')).toBeNull();
      expect(text(dose)).not.toMatch(/\bDei\b|\bDado\b|Desfazer/);
    });
    // 08:00 passou do horário: texto próprio, âmbar só nesta linha (a primeira).
    expect(doses[0]?.classList.contains('is-late')).toBe(true);
    expect(text(doses[0]?.querySelector('.cg-dose__state--late'))).toBe('Ainda não registrado');
    expect(text(doses[0])).not.toMatch(/passou/i);
    expect(box(doses[0]).checked).toBe(false);
    expect(box(doses[0]).getAttribute('aria-label')).toBe('Administrado: Losartana 50 mg, das 08:00');
    expect(box(doses[0]).getAttribute('aria-describedby')).toBe(doses[0]?.querySelector('.cg-dose__state')?.id);
    // 12:00 administrada: o visto na caixa e "Administrado às 12:08".
    expect(doses[1]?.classList.contains('is-given')).toBe(true);
    expect(box(doses[1]).checked).toBe(true);
    expect(text(doses[1]?.querySelector('.cg-dose__label'))).toBe('Administrado às 12:08');
    expect(doses[1]?.querySelector('.cg-dose__box .cg-dose__tick')).not.toBeNull();
    expect(box(doses[1]).getAttribute('aria-describedby')).toBe(doses[1]?.querySelector('.cg-dose__at')?.id);
    // 20:00 a administrar: caixa vazia, sem situação escrita.
    expect(doses[2]?.classList.contains('is-late')).toBe(false);
    expect(doses[2]?.classList.contains('is-given')).toBe(false);
    expect(doses[2]?.querySelector('.cg-dose__state')).toBeNull();
    expect(doses[2]?.querySelector('.cg-dose__tick')).toBeNull();
    expect(text(doses[2]?.querySelector('.cg-dose__label'))).toBe('Administrado');
  });

  it('AC-R27-12 e 13: marcar emite `given` e desmarcar emite `undo`; a caixa só muda de verdade quando o dado muda', () => {
    const f = mountKit('cg_0001');
    const host = f.componentInstance;
    const doses = all(f, '.cg-dose');
    toggle(box(doses[2]));
    expect(host.given()).toEqual(['20:00']);
    // A tela ainda não gravou: a caixa continua vazia (se a gravação falhar, ela não fica marcada à toa).
    expect(box(doses[2]).checked).toBe(false);
    toggle(box(doses[1]));
    expect(host.undone()).toEqual(['12:00']);
    expect(box(doses[1]).checked).toBe(true);
  });

  it('AC-R27-14 (CXC-008): uma desmarcação até 1 s depois da marcação é ignorada e a marca fica; depois disso, desfaz', () => {
    const f = mountKit('cg_0001');
    const host = f.componentInstance;
    const slot = host.slots()[2] as DoseSlot;
    const dose = (): Element | undefined => all(f, '.cg-dose')[2];
    toggle(box(dose()));
    expect(host.given()).toEqual(['20:00']);
    host.slots.set(host.slots().map((item) => (item.key === slot.key ? { ...item, given: true, givenAt: '2026-11-04T12:01:00-03:00' } : item)));
    f.detectChanges();
    expect(box(dose()).checked).toBe(true);
    // O segundo toque do hábito: nada é emitido e a caixa continua marcada.
    toggle(box(dose()));
    expect(host.undone()).toEqual([]);
    expect(box(dose()).checked).toBe(true);
    const realNow = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1500);
    toggle(box(dose()));
    realNow.mockRestore();
    expect(host.undone()).toEqual(['20:00']);
  });

  it('AC-R27-16: o foco continua na MESMA caixa depois de marcar e de desmarcar (a caixa nunca sai do lugar)', async () => {
    const f = mountKit('cg_0001');
    const host = f.componentInstance;
    const settle = async (): Promise<void> => {
      f.detectChanges();
      await f.whenStable();
    };
    const setGiven = (given: boolean): void => {
      const slot = host.slots()[2] as DoseSlot;
      host.slots.set(
        host.slots().map((item): DoseSlot => {
          if (item.key !== slot.key) {
            return item;
          }
          const { givenAt: _previous, ...rest } = item;
          return given ? { ...rest, given, givenAt: '2026-11-04T12:01:00-03:00' } : { ...rest, given };
        }),
      );
    };
    const input = box(all(f, '.cg-dose')[2]);
    input.focus();
    expect(document.activeElement).toBe(input);
    toggle(input);
    setGiven(true);
    await settle();
    // É o MESMO elemento, marcado, e o foco não saiu dele.
    expect(box(all(f, '.cg-dose')[2])).toBe(input);
    expect(input.checked).toBe(true);
    expect(document.activeElement).toBe(input);
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1500);
    toggle(input);
    setGiven(false);
    await settle();
    later.mockRestore();
    expect(input.checked).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  it('CXC-005: com quietLate a dose que passou do horário fica neutra, sem o âmbar', () => {
    const f = mountKit('cg_0001');
    const quiet = TestBed.createComponent(CgDoseComponent);
    quiet.componentRef.setInput('slot', f.componentInstance.slots()[0]);
    quiet.componentRef.setInput('quietLate', true);
    quiet.detectChanges();
    const row = (quiet.nativeElement as HTMLElement).querySelector('.cg-dose');
    expect(row?.classList.contains('is-late')).toBe(false);
    expect((quiet.nativeElement as HTMLElement).querySelector('.cg-dose__state--late')).toBeNull();
    expect(text(row?.querySelector('.cg-dose__state'))).toBe('Ainda não registrado');
  });

  it('dose: de 30 minutos antes em diante a faixa de marcação já fica em destaque (`is-due`); "Alterar horário" só com `editable`', () => {
    const f = mountKit('cg_0001', '19:40');
    const doses = all(f, '.cg-dose');
    expect(doses[2]?.classList.contains('is-due')).toBe(true);
    expect(doses[2]?.classList.contains('is-late')).toBe(false);
    // Sem `editable` (Hoje) a linha marcada não tem o link; com ele (Remédios), tem, e avisa a tela.
    expect(doses[1]?.querySelector('.cg-dose__edit')).toBeNull();
    const editable = TestBed.createComponent(CgDoseComponent);
    editable.componentRef.setInput('slot', f.componentInstance.slots()[1]);
    editable.componentRef.setInput('editable', true);
    const edited: string[] = [];
    editable.componentInstance.edit.subscribe((slot) => edited.push(slot.time));
    editable.detectChanges();
    const link = (editable.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.cg-dose__edit');
    expect(text(link)).toBe('Alterar horário: Losartana das 12:00');
    link?.click();
    expect(edited).toEqual(['12:00']);
  });

  it('seção do kit: h2 com a contagem entre parênteses, o detalhe à direita e o corpo embaixo; region com aria-labelledby', () => {
    const f = mountKit('cg_0002');
    const section = root(f).querySelector('[data-role="events"]');
    expect(section?.getAttribute('role')).toBe('region');
    const title = section?.querySelector('h2.cg-section__title');
    expect(text(title)).toBe('Encontros (2)');
    expect(section?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(section?.querySelector('.cg-section-head [data-role="events-end"]')).not.toBeNull();
    expect(section?.querySelectorAll('.cg-section__body app-cg-event-badge')).toHaveLength(2);
  });

  it('selo do tipo de encontro: nome escrito, ícone e classe por tipo (nunca só cor); sem cadeado, preço nem plano', () => {
    const f = mountKit('cg_0003');
    const badges = all(f, 'app-cg-event-badge');
    expect(badges.map(text)).toEqual(['Capacitação', 'Terapia em grupo']);
    expect(badges.map((b) => b.getAttribute('data-type'))).toEqual(['training', 'group_therapy']);
    badges.forEach((b) => {
      expect(b.classList.contains(`cg-event--${b.getAttribute('data-type')}`)).toBe(true);
      expect(b.querySelector('svg')).not.toBeNull();
      expect(text(b)).not.toMatch(/R\$|plano|assine|bloque/i);
    });
    expect(badges[0]?.classList.contains('cg-event--sm')).toBe(true);
    expect(badges[1]?.classList.contains('cg-event--sm')).toBe(false);
    // O kit público não tem mais o bloqueio por plano (docs/20, regra de exibição 1).
    expect(all(f, '.cg-plan-lock, app-cg-plan-lock')).toHaveLength(0);
  });

  it('AC-R27-46, 49 e 53: duas perguntas numeradas, cinco notas com a palavra de cada uma, o eco em palavras e o erro dentro da pergunta que falta', () => {
    const f = mountKit('cg_0001');
    const groups = all(f, '.cg-rating');
    expect(groups).toHaveLength(2);
    expect(groups[0]?.querySelectorAll('.cg-rating__score')).toHaveLength(5);
    expect(text(groups[0]?.querySelector('legend'))).toBe('1. Como você avalia a qualidade do serviço?');
    expect(text(groups[1]?.querySelector('legend'))).toBe('2. Como você avalia a pontualidade e o atendimento?');
    expect(text(groups[0]?.querySelector('.cg-rating__scores'))).toBe('12345');
    // Cada nota é um rádio nativo (as setas trocam a nota) com a palavra no nome acessível; nunca só o número.
    const inputs = Array.from(groups[0]?.querySelectorAll<HTMLInputElement>('input') ?? []);
    expect(inputs.every((input) => input.type === 'radio')).toBe(true);
    expect(new Set(inputs.map((input) => input.name)).size).toBe(1);
    expect(inputs.map((input) => input.getAttribute('aria-label'))).toEqual(['1, muito ruim', '2, ruim', '3, regular', '4, bom', '5, muito bom']);
    // Nenhuma nota vem marcada (marcar de antemão enviesa a coleta).
    expect(inputs.some((input) => input.checked)).toBe(false);
    // As pontas ficam escritas e visíveis ao leitor de tela.
    expect(text(groups[0]?.querySelector('.cg-rating__ends'))).toBe('Muito ruimMuito bom');
    expect(groups[0]?.querySelector('.cg-rating__ends')?.hasAttribute('aria-hidden')).toBe(false);
    expect(text(groups[0]?.querySelector('.cg-rating__echo'))).toBe('Sua nota: ainda não escolhida');
    expect(groups[0]?.querySelector('.cg-rating__echo')?.getAttribute('aria-live')).toBe('polite');
    const c = f.componentInstance;
    expect(ratingPairMissing(c.quality(), c.punctuality())).toEqual({
      quality: 'Escolha uma nota de 1 a 5 para a qualidade do serviço.',
      punctuality: 'Escolha uma nota de 1 a 5 para a pontualidade e o atendimento.',
      firstId: 'rating-quality',
    });
    // Antes de tentar enviar não há erro à vista.
    expect(all(f, '.cg-rating .field__error')).toHaveLength(0);
    inputs[3]?.click();
    f.detectChanges();
    expect(c.quality()).toBe(4);
    expect(text(groups[0]?.querySelector('.cg-rating__echo'))).toBe('Sua nota: 4, bom');
    expect(all(f, '.cg-rating__score.is-selected')).toHaveLength(1);
    // Depois de tentar enviar: o erro fica DENTRO da pergunta que falta, ligado ao grupo.
    c.tried.set(true);
    f.detectChanges();
    expect(groups[0]?.querySelector('.field__error')).toBeNull();
    const error = groups[1]?.querySelector('.field__error');
    expect(text(error)).toBe('Erro: Escolha uma nota de 1 a 5 para a pontualidade e o atendimento.');
    expect(error?.querySelector('svg.icon')).not.toBeNull();
    const group = groups[1]?.querySelector('[role="radiogroup"]');
    expect(group?.getAttribute('aria-describedby')).toBe(error?.id);
    expect(group?.getAttribute('aria-invalid')).toBe('true');
    expect(groups[1]?.id).toBe('rating-punctuality');
    expect(ratingPairMissing(4, null).firstId).toBe('rating-punctuality');
    expect(ratingPairMissing(4, 5)).toEqual({ quality: null, punctuality: null, firstId: null });
  });

  it('evolução: lista do mais recente ao mais antigo, faixa por extenso, pontos só em legenda e a etiqueta da última', () => {
    const f = mountKit('cg_0001');
    const items = all(f, '.cg-trend__item');
    expect(root(f).querySelector('ol.cg-trend')?.getAttribute('aria-label')).toBe('Suas conversas com a equipe');
    expect(items).toHaveLength(2);
    expect(text(items[0]?.querySelector('.cg-trend__band'))).toBe('Sobrecarga severa');
    expect(text(items[0]?.querySelector('.cg-trend__score'))).toBe('63 pontos');
    expect(text(items[0]?.querySelector('.cg-trend__tag'))).toBe('Última conversa');
    expect(items[1]?.querySelector('.cg-trend__tag')).toBeNull();
    expect(items[0]?.querySelector('.cg-trend__dot')?.getAttribute('data-band')).toBe('4');
  });

  it('evolução: cada item tem o rótulo que o leitor de tela lê, com data, faixa e pontos', () => {
    const f = mountKit('cg_0001');
    const items = all(f, '.cg-trend__item');
    expect(items[0]?.getAttribute('aria-label')).toBe('04/11, sobrecarga severa, 63 pontos, última conversa');
    expect(items[1]?.getAttribute('aria-label')).toBe('10/08, sobrecarga moderada a severa, 48 pontos');
    expect(trendItemLabel({ id: 'x', dateLabel: '01/02', bandLabel: 'Sobrecarga moderada', band: 2 })).toBe('01/02, sobrecarga moderada');
    // CXC-004: com a frase da faixa, ela vem primeiro e o nome técnico e os pontos seguem como legenda.
    expect(
      trendItemLabel({
        id: 'y',
        dateLabel: '01/02',
        bandLabel: 'Sobrecarga severa',
        meaning: 'O cuidado está pesando muito',
        band: 4,
        scoreText: '63 pontos',
      }),
    ).toBe('01/02, o cuidado está pesando muito, sobrecarga severa, 63 pontos');
  });

  it('etiqueta de plano: ponto e nome', () => {
    const f = mountKit('cg_0001');
    expect(text(root(f).querySelector('app-cg-plan-tag'))).toBe('Plano Sustenta');
    expect(root(f).querySelector('app-cg-plan-tag')?.classList.contains('cg-plan-tag--sustenta')).toBe(true);
  });

  it('aviso de emergência: o compacto leva à Ajuda agora e o completo mostra 192 e 188, sem tel:', () => {
    const f = mountKit('cg_0001');
    const compact = root(f).querySelector('app-cg-emergency-note .cg-note');
    expect(text(compact)).toContain('Em emergência, ligue 192 (SAMU). Os canais da Nexus não substituem atendimento de saúde nem orientação sobre remédios.');
    expect(compact?.querySelector('a')?.getAttribute('href')).toBe('/cuidador/ajuda-agora');
    const full = root(f).querySelector('.cg-emergency');
    expect(text(full?.querySelector('h2'))).toBe('Em emergência, ligue 192');
    expect(all(f, '.cg-emergency__number').map(text)).toEqual(['192', '188']);
    expect(root(f).querySelectorAll('a[href^="tel:"], a[href*="wa.me"]')).toHaveLength(0);
  });

  it('AC-R27-23: a folha tem cabeçalho com título e "Fechar", corpo, mensagem da ação e rodapé; fecha pelo X, pela ação segura, pelo fundo e por Esc, e o foco volta a quem abriu', async () => {
    const f = mountKit('cg_0001');
    const dialog = root(f).querySelector<HTMLDialogElement>('dialog.cg-sheet');
    expect(dialog?.hasAttribute('open')).toBe(false);
    const title = root(f).querySelector('h2.cg-sheet__title');
    expect(dialog?.getAttribute('aria-labelledby')).toBe(title?.id);
    // Anatomia única: cabeçalho, corpo, mensagem da ação e rodapé, nesta ordem, dentro do <dialog>.
    expect(Array.from(dialog?.children ?? []).map((el) => el.className.split(' ')[0])).toEqual([
      'cg-sheet__handle',
      'cg-sheet__header',
      'cg-sheet__body',
      'cg-sheet__status',
      'cg-sheet__footer',
    ]);
    expect(dialog?.querySelector('.cg-sheet__header')?.tagName).toBe('HEADER');
    expect(dialog?.querySelector('.cg-sheet__footer')?.tagName).toBe('FOOTER');
    expect(dialog?.classList.contains('cg-sheet--sm')).toBe(true);
    const close = dialog?.querySelector<HTMLButtonElement>('button.cg-sheet__close');
    expect(close?.getAttribute('aria-label')).toBe('Fechar');
    expect(close?.getAttribute('type')).toBe('button');
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const openSheet = async (): Promise<void> => {
      f.componentInstance.sheetOpen.set(true);
      f.detectChanges();
      await f.whenStable();
    };
    await openSheet();
    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(document.activeElement).toBe(title);
    expect(text(root(f).querySelector('.cg-sheet__footer'))).toContain('Cancelar a conversa');
    // AC-R27-25: no máximo um botão principal no rodapé.
    expect(dialog?.querySelectorAll('.cg-sheet__footer .btn--primary').length).toBeLessThanOrEqual(1);
    // A ação segura fecha e o foco volta a quem abriu.
    click(root(f).querySelector('[data-role="back"]'));
    f.detectChanges();
    await f.whenStable();
    expect(dialog?.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(trigger);
    // O X do cabeçalho.
    await openSheet();
    click(close);
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance.sheetOpen()).toBe(false);
    expect(document.activeElement).toBe(trigger);
    // Toque no fundo escurecido (o alvo é o próprio <dialog>).
    await openSheet();
    dialog?.click();
    f.detectChanges();
    expect(f.componentInstance.sheetOpen()).toBe(false);
    // Esc (o navegador dispara "close").
    await openSheet();
    dialog?.dispatchEvent(new Event('close'));
    f.detectChanges();
    expect(f.componentInstance.sheetOpen()).toBe(false);
    trigger.remove();
  });

  it('AC-R27-25 e 28: na confirmação o foco inicial fica na ação SEGURA (a última do rodapé), que leva o nome do objeto; `lead`, `tone` e a mensagem da ação', async () => {
    const f = mountKit('cg_0001');
    const host = f.componentInstance;
    const dialog = root(f).querySelector<HTMLDialogElement>('dialog.cg-sheet');
    host.sheetFocus.set('safe-action');
    host.sheetLead.set('Quinta, 06/11, às 14:00.');
    host.sheetTone.set('danger');
    host.sheetError.set('Não foi possível salvar. Tente novamente. Se o problema continuar, fale conosco.');
    host.sheetOpen.set(true);
    f.detectChanges();
    await f.whenStable();
    const safe = root(f).querySelector<HTMLElement>('[data-role="back"]');
    expect(document.activeElement).toBe(safe);
    expect(text(safe)).toBe('Manter a conversa');
    expect(text(safe)).not.toMatch(/^(Sim|OK|Voltar)$/);
    // A ação destrutiva usa o perigo suave, nunca o botão principal.
    expect(root(f).querySelector('[data-role="confirm"]')?.classList.contains('btn--danger-quiet')).toBe(true);
    // A frase de apoio descreve a folha.
    const lead = dialog?.querySelector('.cg-sheet__lead');
    expect(text(lead)).toBe('Quinta, 06/11, às 14:00.');
    expect(dialog?.getAttribute('aria-describedby')).toBe(lead?.id);
    // Tom de perigo: o emblema de atenção, decorativo.
    expect(dialog?.classList.contains('cg-sheet--danger')).toBe(true);
    expect(dialog?.querySelector('.cg-sheet__emblem')?.getAttribute('aria-hidden')).toBe('true');
    // O erro de ação fica na faixa logo acima do rodapé, com role="alert" e ícone.
    const status = dialog?.querySelector('.cg-sheet__status [data-role="sheet-error"]');
    expect(status?.getAttribute('role')).toBe('alert');
    expect(status?.classList.contains('cg-note--compact')).toBe(true);
    expect(status?.querySelector('svg.icon')).not.toBeNull();
    expect(text(status)).toContain('Não foi possível salvar.');
    host.sheetOpen.set(false);
    f.detectChanges();
  });

  it('CXC-013: o voltar do aparelho fecha a folha (e não sai da tela); ao fechar pelo botão a entrada de histórico é retirada', async () => {
    const f = mountKit('cg_0001');
    const dialog = root(f).querySelector<HTMLDialogElement>('dialog.cg-sheet');
    const push = vi.spyOn(window.history, 'pushState');
    const go = vi.spyOn(window.history, 'go');
    f.componentInstance.sheetOpen.set(true);
    f.detectChanges();
    await f.whenStable();
    expect(dialog?.hasAttribute('open')).toBe(true);
    // Uma entrada de histórico por folha aberta.
    expect(push).toHaveBeenCalledTimes(1);
    // O botão voltar do aparelho dispara o popstate: a folha fecha.
    window.history.back();
    await new Promise((resolve) => setTimeout(resolve, 40));
    f.detectChanges();
    await f.whenStable();
    expect(f.componentInstance.sheetOpen()).toBe(false);
    expect(dialog?.hasAttribute('open')).toBe(false);
    // Fechar pelo botão retira a entrada (o histórico não cresce) e não fecha nada duas vezes.
    f.componentInstance.sheetOpen.set(true);
    f.detectChanges();
    await f.whenStable();
    expect(push).toHaveBeenCalledTimes(2);
    click(root(f).querySelector('[data-role="back"]'));
    f.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(go).toHaveBeenCalledWith(-1);
    expect(f.componentInstance.sheetOpen()).toBe(false);
    vi.restoreAllMocks();
  });

  it('C2: Esc (o evento "cancel", síncrono) fecha a folha pelo estado e ela abre de novo; o "close" que chega depois não atrapalha', async () => {
    const f = mountKit('cg_0001');
    const dialog = root(f).querySelector<HTMLDialogElement>('dialog.cg-sheet');
    const layers = TestBed.inject(HistoryLayersService);
    const open = async (): Promise<void> => {
      f.componentInstance.sheetOpen.set(true);
      f.detectChanges();
      await f.whenStable();
    };
    await open();
    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(layers.depth).toBe(1);
    const esc = new Event('cancel', { cancelable: true });
    dialog?.dispatchEvent(esc);
    f.detectChanges();
    await f.whenStable();
    // Quem fecha é o estado (o navegador não fecha por conta própria): estado, folha e histórico concordam na hora.
    expect(esc.defaultPrevented).toBe(true);
    expect(f.componentInstance.sheetOpen()).toBe(false);
    expect(dialog?.hasAttribute('open')).toBe(false);
    expect(layers.depth).toBe(0);
    dialog?.dispatchEvent(new Event('close'));
    f.detectChanges();
    expect(f.componentInstance.sheetOpen()).toBe(false);
    // O botão que abre a folha volta a funcionar.
    await open();
    expect(dialog?.hasAttribute('open')).toBe(true);
    expect(layers.depth).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 40));
  });

  it('C2: se o estado fecha a folha e ela já estava fechada (o navegador fechou antes), a entrada de histórico é solta do mesmo jeito', async () => {
    const f = mountKit('cg_0001');
    const dialog = root(f).querySelector<HTMLDialogElement>('dialog.cg-sheet');
    const layers = TestBed.inject(HistoryLayersService);
    f.componentInstance.sheetOpen.set(true);
    f.detectChanges();
    await f.whenStable();
    expect(layers.depth).toBe(1);
    // O navegador fecha a folha sem que o "close" chegue (aba sem foco).
    dialog?.removeAttribute('open');
    f.componentInstance.sheetOpen.set(false);
    f.detectChanges();
    await f.whenStable();
    expect(layers.depth).toBe(0);
    await new Promise((resolve) => setTimeout(resolve, 40));
  });

  it('a barra de navegação tem os 5 destinos fixos, nesta ordem', () => {
    expect(CG_NAV_ITEMS.map((i) => `${i.label}:${i.path}`)).toEqual([
      'Hoje:/cuidador/hoje',
      'Rotina:/cuidador/rotina',
      'Cuidar de mim:/cuidador/cuidar-de-mim',
      'Rede:/cuidador/rede',
      'Mais:/cuidador/mais',
    ]);
  });
});

describe('Folha "Fale conosco" (UX A.2.16; docs/22-rodada-ux.md, B.5)', () => {
  let app: BootedCaregiverApp;
  const q = <T extends Element = HTMLElement>(selector: string): T | null =>
    app.root.querySelector<T>(selector);
  const all = <T extends Element = HTMLElement>(selector: string): T[] =>
    Array.from(app.root.querySelectorAll<T>(selector));
  const open = async (): Promise<void> => {
    TestBed.inject(ContactDialogService).open();
    await settleCaregiver(app.fixture);
  };

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window.navigator, 'clipboard');
  });

  it('CXC-016 e B.5: "Fale conosco" mostra o canal preferido e o telefone; os outros ficam atrás de "Ver outros canais" (João prefere telefone)', async () => {
    app = await bootCaregiverApp('cg_0003', { url: '/cuidador/hoje' });
    const dialog = (): HTMLElement | null => q('app-cg-contact-dialog dialog.cg-sheet');
    const within = <T extends Element = HTMLElement>(selector: string): T[] => Array.from(dialog()?.querySelectorAll<T>(selector) ?? []);
    expect(dialog()?.hasAttribute('open')).toBe(false);
    await open();
    expect(dialog()?.hasAttribute('open')).toBe(true);
    expect(text(dialog()?.querySelector('.cg-sheet__title'))).toBe('Fale conosco');
    expect(text(dialog()?.querySelector('.cg-contact__lead'))).toBe('Escolha o canal de sua preferência.');
    // O telefone é o canal preferido dele: só ele fica na lista principal; os outros três ficam na lista dos outros canais, oculta.
    const names = (list: string): string[] => within(`[data-role="${list}"] .cg-contact__name > span`).map(text);
    expect(names('main-channels')).toEqual(['Telefone']);
    const more = dialog()?.querySelector<HTMLElement>('[data-role="more-ways"]');
    expect(text(more)).toBe('Ver outros canais');
    expect(more?.getAttribute('aria-expanded')).toBe('false');
    const others = dialog()?.querySelector<HTMLElement>('[data-role="more-channels"]');
    expect(others?.hidden).toBe(true);
    expect(more?.getAttribute('aria-controls')).toBe(others?.id);
    click(more);
    await settleCaregiver(app.fixture);
    expect(others?.hidden).toBe(false);
    expect(text(more)).toBe('Ocultar outros canais');
    expect(names('more-channels')).toEqual(['WhatsApp', 'Mensagem no aplicativo', 'E-mail']);
    // O e-mail tem a classe que o deixa menor e sem quebrar no meio.
    expect(dialog()?.querySelector('[data-role="value-email"]')?.classList.contains('cg-contact__value--email')).toBe(true);
    // O selo "Seu canal preferido" aparece uma vez, no canal preferido (texto, nunca só cor).
    expect(within('[data-role="preferred"]').map(text)).toEqual(['Seu canal preferido']);
    expect(within('[data-role="preferred"]')[0]?.closest('[data-channel]')?.getAttribute('data-channel')).toBe('phone');
    expect(text(dialog()?.querySelector('[data-role="value-phone"]'))).toBe('(34) 90000-0000');
    // Cada canal tem UMA ação.
    within('.cg-contact__item').forEach((item) => expect(item.querySelectorAll('.cg-contact__action')).toHaveLength(1));
    // O aviso de protótipo é uma frase pequena só no telefone, e a segurança é UMA linha (no lugar dos dois avisos empilhados).
    expect(within('[data-role="prototype-call"]').map(text)).toEqual(['No protótipo, a ligação não é feita.']);
    expect(text(dialog()?.querySelector('[data-role="safety"]'))).toBe('Em emergência de saúde, ligue 192 (SAMU).');
    expect(within('.cg-note')).toHaveLength(0);
    // Leitura: o rodapé tem só "Fechar".
    expect(within('.cg-sheet__footer button').map(text)).toEqual(['Fechar']);
    expect(within('a[href^="tel:"], a[href*="wa.me"]')).toHaveLength(0);
  });

  it('fora do horário comercial o telefone diz quando abre (relógio simulado)', async () => {
    app = await bootCaregiverApp('cg_0001', { time: '20:00' });
    await open();
    expect(text(q('.cg-contact__closed'))).toBe('Fechado agora. Abrimos amanhã às 8h.');
  });

  it('"Copiar número" copia e avisa; se o navegador negar, a frase diz como copiar na mão', async () => {
    app = await bootCaregiverApp('cg_0001');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    await open();
    const copy = all<HTMLButtonElement>('[data-channel="phone"] .cg-contact__action').find((b) => text(b) === 'Copiar número');
    click(copy);
    await settleCaregiver(app.fixture);
    expect(writeText).toHaveBeenCalledWith('(34) 90000-0000');
    expect(text(q('.cg-contact__status'))).toBe('Número copiado.');
    // Negado.
    writeText.mockRejectedValue(new Error('negado'));
    click(copy);
    await settleCaregiver(app.fixture);
    expect(text(q('.cg-contact__status'))).toBe('Não foi possível copiar. Mantenha o dedo sobre o número e escolha Copiar.');
    // CXC-016: a falha fica ao lado do botão tocado, em cor de aviso; o sucesso, em verde.
    expect(q('.cg-contact__status')?.classList.contains('cg-contact__status--warn')).toBe(true);
    expect(q('.cg-contact__status')?.closest('.cg-contact__item')?.querySelector('.cg-contact__action')).toBe(copy);
    // O número fica selecionado para a pessoa segurar e copiar à mão (AC-CG-161).
    expect(window.getSelection()?.toString().trim()).toBe('(34) 90000-0000');
  });

  it('C2: depois de fechar com Esc, "Falar com a gente" abre o diálogo de novo (o estado do serviço acompanha o Esc)', async () => {
    app = await bootCaregiverApp('cg_0001', { url: '/cuidador/hoje' });
    const service = TestBed.inject(ContactDialogService);
    for (let round = 0; round < 3; round += 1) {
      await open();
      expect(service.isOpen()).toBe(true);
      expect(q('dialog.cg-sheet')?.hasAttribute('open')).toBe(true);
      q('dialog.cg-sheet')?.dispatchEvent(new Event('cancel', { cancelable: true }));
      await settleCaregiver(app.fixture);
      expect(service.isOpen()).toBe(false);
      expect(q('dialog.cg-sheet')?.hasAttribute('open')).toBe(false);
    }
    // Pelo botão da tela, como a pessoa faz.
    const trigger = Array.from(app.root.querySelectorAll<HTMLButtonElement>('main button')).find((b) =>
      /falar agora|Falar com a gente/.test(text(b)),
    );
    expect(trigger).toBeDefined();
    click(trigger);
    await settleCaregiver(app.fixture);
    expect(q('dialog.cg-sheet')?.hasAttribute('open')).toBe(true);
  });

  it('"Escrever mensagem" leva a Falar com a Nexus e fecha a folha; "Fechar" também fecha', async () => {
    app = await bootCaregiverApp('cg_0001');
    await open();
    click(all('a.cg-contact__action')[0]);
    await settleCaregiver(app.fixture);
    expect(app.router.url).toBe('/cuidador/mais/ajuda');
    expect(TestBed.inject(ContactDialogService).isOpen()).toBe(false);
    await open();
    click(q('[data-role="contact-close"]'));
    await settleCaregiver(app.fixture);
    expect(TestBed.inject(ContactDialogService).isOpen()).toBe(false);
    expect(q('dialog.cg-sheet')?.hasAttribute('open')).toBe(false);
  });
});
