import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { ToastProfile, ToastService } from '../../../shared/ui/overlay/toast.service';
import { ViewportService } from '../../../layout/state/viewport.service';
import { CaregiverContextService } from '../state/caregiver-context.service';
import { hasNetwork } from '../state/plan-access';
import { sectionOfUrl } from '../ui/cg-accent';
import { STORAGE_NOT_SAVING_TEXT, StorageStatusService } from '../state/storage-status.service';
import { CgContactDialogComponent } from '../ui/cg-contact-dialog.component';
import { CgHeaderComponent } from '../ui/cg-header.component';
import { CgNavComponent, cgNavItems } from '../ui/cg-nav.component';
import { CgNoteComponent } from '../ui/cg-note.component';
import { CgProtoNoteComponent } from '../ui/cg-proto-note.component';
import { CaregiverUserMenuComponent } from './caregiver-user-menu.component';

/**
 * O aviso rápido do aplicativo do cuidador: um por vez, e some sozinho em 8 s (com ou sem "Desfazer", UX 5.8). Fica no alto,
 * abaixo do cabeçalho, para nunca cobrir um botão nem a barra inferior (ver `_caregiver.scss`).
 */
export const CAREGIVER_TOAST_PROFILE: ToastProfile = { maxStack: 1, defaultMs: 8000, undoMs: 8000 };

/**
 * Casca do aplicativo do cuidador (`/cuidador/**`, UX A.2 e A.3). Reúne, nesta ordem: o link "Ir para o
 * conteúdo", o cabeçalho (marca, **Ajuda agora** sempre visível e o menu do usuário), o conteúdo numa coluna
 * central (720 px no celular e no tablet, 960 px em tela larga), o aviso de protótipo no fim do conteúdo e, no
 * celular, a barra inferior de 5 itens (de 1024 px em diante a mesma navegação vai para o cabeçalho).
 *
 * - A raiz leva a classe `cg-app` e `data-text` (`normal`, `large`, `xlarge`): o tamanho da letra vale na hora e
 *   fica guardado no navegador (`FontScaleService`). Todo o CSS do aplicativo vive em `src/styles/_caregiver.scss`.
 * - O app do cuidador é só claro `[S-01]`: o shell força `data-theme="light"` no `<html>` (sem gravar a
 *   preferência da equipe) e marca `data-app="caregiver"` para o toast e a confirmação ganharem as medidas do
 *   cuidador. Ao sair, devolve o que havia.
 * - Sem sessão (cadastro de quem é novo e "Ajuda agora") não há barra de navegação nem menu do usuário: só a
 *   marca, a Ajuda agora e o link "Entrar".
 * - A seção corrente (Hoje, Rotina, Cuidar de mim, Rede, Mais) vai em `data-section` na raiz: tudo o que está dentro
 *   herda a tinta calma dela (`--cg-acc-*`, docs/17-vida-kit.md).
 * - O título da aba (`data.title` de cada rota) e o foco no `h1` a cada tela vêm do `PageChromeService` da raiz,
 *   o mesmo da equipe.
 */
@Component({
  selector: 'app-caregiver-shell',
  imports: [
    RouterLink,
    RouterOutlet,
    CgHeaderComponent,
    CgNavComponent,
    CgNoteComponent,
    CgProtoNoteComponent,
    CgContactDialogComponent,
    CaregiverUserMenuComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cg-app', '[attr.data-text]': 'ctx.fontScale()', '[attr.data-section]': 'section()' },
  template: `
    <a class="skip-link" href="#conteudo" (click)="skipToContent($event)">Ir para o conteúdo</a>

    <app-cg-header [showNav]="ctx.isSignedIn() && wide()" [navItems]="navItems()">
      @if (ctx.isSignedIn()) {
        <app-cg-user-menu />
      } @else {
        <a class="cg-link-btn cg-header__login" routerLink="/login">Entrar</a>
      }
    </app-cg-header>

    <main class="cg-main" id="conteudo" tabindex="-1">
      @if (storage.failing()) {
        <!-- QAC-010: o que a pessoa faz não está sendo guardado; a faixa é calma e diz o que fazer. -->
        <div class="cg-col cg-system-note">
          <app-cg-note variant="error" icon="circle-alert"><span data-role="storage-note">{{ storageText }}</span></app-cg-note>
        </div>
      }
      <div class="cg-col" [class.is-entering]="entering()">
        <router-outlet />
      </div>
      <app-cg-proto-note />
    </main>

    @if (ctx.isSignedIn() && !wide() && !keyboardOpen()) {
      <app-cg-nav variant="bottom" [items]="navItems()" />
    }

    <app-cg-contact-dialog />
  `,
})
export class CaregiverShellComponent {
  protected readonly ctx = inject(CaregiverContextService);
  private readonly viewport = inject(ViewportService);
  private readonly doc = inject(DOCUMENT);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  /** A seção do endereço atual (`null` fora das cinco: Ajuda agora, cadastro): o acento volta ao azul da marca. */
  protected readonly section = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => sectionOfUrl(event.urlAfterRedirects)),
    ),
    { initialValue: sectionOfUrl(this.router.url) },
  );

  /** 1024 px ou mais: a navegação vai para o cabeçalho e a barra inferior não existe. */
  protected readonly wide = computed(() => this.viewport.navLayout() !== 'drawer');
  /** No plano Livre a Rede não existe: a navegação tem 4 itens (Hoje, Rotina, Cuidar de mim e Mais), AC-R27-122. */
  protected readonly navItems = computed(() => cgNavItems(hasNetwork(this.ctx)));
  protected readonly storage = inject(StorageStatusService);
  protected readonly storageText = STORAGE_NOT_SAVING_TEXT;
  /**
   * Teclado virtual aberto: a barra inferior some para não cobrir o campo (AC-CG-05). Só vale com um campo de texto com
   * foco, a janela visual encolhida e SEM zoom de pinça (`visualViewport.scale <= 1`): o zoom de quem tem baixa visão
   * não é teclado e não pode esconder a navegação (QAC-011).
   */
  protected readonly keyboardOpen = signal(false);
  /**
   * Entrada em cascata dos blocos (docs/17-vida-kit.md, seção 3), à prova de falha: a coluna leva `is-entering` por
   * `ENTER_MS` a cada tela nova (o caminho muda; trocar só a consulta da URL não reanima) e depois a classe sai. O
   * estado padrão de todo bloco é visível: com a aba em segundo plano a animação não roda, mas nada fica em branco.
   */
  protected readonly entering = signal(true);

  constructor() {
    const root = this.doc.documentElement;
    const view = this.doc.defaultView;
    let enterTimer: ReturnType<typeof setTimeout> | null = null;
    const armEntering = (): void => {
      if (enterTimer !== null) {
        clearTimeout(enterTimer);
      }
      this.entering.set(true);
      enterTimer = setTimeout(() => {
        this.entering.set(false);
        enterTimer = null;
      }, ENTER_MS);
    };
    armEntering();
    let lastPath = pathOf(this.router.url);
    const navigation = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        const path = pathOf(event.urlAfterRedirects);
        if (path !== lastPath) {
          lastPath = path;
          armEntering();
        }
      });
    const previousTheme = root.getAttribute('data-theme');
    const previousApp = root.getAttribute('data-app');
    root.setAttribute('data-theme', 'light');
    root.setAttribute('data-app', 'caregiver');
    const restoreToasts = this.toasts.useProfile(CAREGIVER_TOAST_PROFILE);

    const visual = view?.visualViewport ?? null;
    const onResize = (): void => {
      if (view && visual) {
        const shrunk = visual.height < view.innerHeight * 0.75;
        this.keyboardOpen.set(shrunk && visual.scale <= 1 && isTextField(this.doc.activeElement));
      }
    };
    visual?.addEventListener('resize', onResize);
    // O foco muda antes ou depois de a janela encolher (abrir e fechar o teclado): reconfere nos dois casos.
    this.doc.addEventListener('focusin', onResize);
    this.doc.addEventListener('focusout', onResize);

    inject(DestroyRef).onDestroy(() => {
      navigation.unsubscribe();
      if (enterTimer !== null) {
        clearTimeout(enterTimer);
      }
      visual?.removeEventListener('resize', onResize);
      this.doc.removeEventListener('focusin', onResize);
      this.doc.removeEventListener('focusout', onResize);
      restoreAttribute(root, 'data-theme', previousTheme);
      restoreAttribute(root, 'data-app', previousApp);
      restoreToasts();
    });
  }

  /** "Ir para o conteúdo" sem depender do `href` (a base `/` o levaria para a raiz). */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    const main = this.doc.getElementById('conteudo');
    main?.focus();
    main?.scrollIntoView?.({ block: 'start' });
  }
}

/** Quanto tempo a classe `is-entering` fica na coluna: a cascata inteira (320 ms mais o maior atraso, 280 ms) com folga. */
export const ENTER_MS = 800;

/** O caminho da URL sem consulta nem âncora (`/cuidador/rede/buscar?categoria=x` vira `/cuidador/rede/buscar`). */
function pathOf(url: string): string {
  return url.split(/[?#]/)[0] ?? '';
}

/** Campo em que se digita (texto, número, e-mail, área de texto, lista, editável)? Caixa, opção e botão não abrem o teclado. */
function isTextField(element: Element | null): boolean {
  if (!element) {
    return false;
  }
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
    return true;
  }
  if (element instanceof HTMLInputElement) {
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image'].includes(element.type);
  }
  return element instanceof HTMLElement && element.isContentEditable;
}

function restoreAttribute(root: HTMLElement, name: string, previous: string | null): void {
  if (previous === null) {
    root.removeAttribute(name);
  } else {
    root.setAttribute(name, previous);
  }
}
