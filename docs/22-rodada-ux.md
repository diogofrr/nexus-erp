# 22. Rodada de 27/11/2026: especificação de UX e UI

Para o DEV implementar sem adivinhar. Fonte da rodada: `docs/22-rodada-pedido.md` (pedido do dono e decisões do líder, que
não se rediscutem aqui). Escopo: o aplicativo do cuidador (`src/app/features/caregiver-app`) e a entrada (`/login`).

Lido junto com `docs/22-rodada-pm.md` (requisitos e critérios de aceite). Onde o PM fixou um critério, esta
especificação o segue e cita o número (AC-R27-NN). Onde o UX propõe algo que o PM ou o líder ainda precisam confirmar, o
texto diz "proposta". Os números de linha citados em "Hoje" valem para o código do commit `4ed28f4`, anterior às
mudanças desta rodada.

Público: cuidadores familiares de 40 a 75 anos, muitos com pouca familiaridade digital. Referências usadas: GOV.UK Design
System (uma coisa por tela, mensagem de erro, data em três campos, não desabilitar botão), gov.br (linguagem simples e
formal), NHS App (contatos de emergência sempre à vista), Material 3 e Apple HIG (alvo de toque, folha de baixo, verbo nos
botões de confirmação).

Como ler cada item: **Hoje** (o problema, com arquivo e trecho), **Desenho novo** (anatomia, estados, medidas em rem, tokens
`--cg-*`), **HTML de exemplo**, **Teclado e leitor de tela**, **Textos exatos**. Os exemplos de HTML são estáticos (o DEV
troca pelos vínculos do Angular) e mantêm os `data-role` que os testes já usam.

Regras que valem para tudo o que está aqui: uma ação principal por tela, alvo de toque de 48 px (`--cg-target`, 3rem) ou
mais, corpo em 18 px, foco de 3 px, estado nunca só por cor, nenhum texto com travessão, ponto de exclamação ou emoji, e
nunca anunciar o que o plano não inclui.

## 0. Resumo das mudanças e dos tokens novos

### 0.1 As mudanças por item

| Item | O que muda em uma frase |
|---|---|
| A | A dose ganha uma caixa de marcação "Administrado" (alvo de 48 px); marcar registra, desmarcar desfaz, o foco não sai do lugar. |
| B | Toda folha passa a ter cabeçalho com título e fechar, corpo que rola com sombra de borda e rodapé fixo com no máximo um botão principal e a ação segura sempre com nome próprio. |
| C | Marcar conversa mostra um dia por vez: formato em cartões, dia em faixa de dias e horários por pessoa e por período (de 184 botões em uma coluna para cerca de 28 fichas pequenas no dia), folha de resumo e tela de sucesso. |
| D | A avaliação mantém as duas notas de 1 a 5 (é o que o núcleo grava), com perguntas claras, palavra para cada nota, comentário opcional e agradecimento. |
| E | Selo dourado "Profissional bem avaliado" com ícone `award`, no lugar do "Em destaque". |
| F | Três padrões de erro (campo, resumo com a lista, ação), todos com ícone, o que houve e como resolver; catálogo com 91 frases; nenhum botão desabilitado sem explicação. |
| G | O compromisso é escolhido por ícone com nome (12 opções, 2 no Livre), em grupo de opção única; "Quando" é um campo só, com a data por extenso logo abaixo. |
| H | Assistente de ajuda em tela própria, com SAMU 192 e CVV 188 fixos, sugestões em botões e roteiro de 16 intenções, sem ler dado nenhum da pessoa. |
| I | Glossário de 180 trocas para a linguagem formal, a lista do que não muda e os termos vetados; os erros têm catálogo próprio na seção F. |
| J | 18 pares de cor sobem de valor; o texto de leitura passa a ter 7:1 em todas as tintas. |
| K | 15 problemas de usabilidade que sobram, com a correção. |
| L | Nenhuma biblioteca nova: kit próprio com `<dialog>` nativo e CSS. |

### 0.2 Tokens novos e alterados (`src/styles/_caregiver.scss`)

O cabeçalho do arquivo diz "nenhum hex novo além de `--cg-border-control`". Esta rodada acrescenta os hex abaixo, todos
calculados na seção J. O comentário do cabeçalho deve ser atualizado e os pares entram em `scripts/check-caregiver-a11y.mjs`.

| Token | Hoje | Novo | Onde fica |
|---|---|---|---|
| `--cg-text-soft` | `var(--nx-slate-700)` `#3f4a56` | `#36414c` | `.cg-app` |
| `--cg-link` | `var(--nx-blue-700)` | `var(--nx-blue-800)` | `.cg-app` |
| `--cg-ok-fg` | `var(--nx-green-700)` `#17613d` | `#145236` | `.cg-app` |
| `--cg-late-icon` | `var(--nx-amber-500)` | `var(--nx-amber-700)` | `.cg-app` |
| `--cg-sec-rotina-ink` | `#1f5a3f` | `#1a4f37` | `:root` |
| `--cg-sec-cuidar-ink` | `#6e520f` | `#5a4409` | `:root` |
| `--cg-sec-mais-ink` | `#3f4a56` | `#343f4a` | `:root` |
| `--cg-mood-2-ink` | `#2d6ea3` | `var(--nx-blue-700)` | `:root` |
| `--cg-mood-3-ink` | `#7a5c0f` | `var(--nx-gold-800)` | `:root` |
| `--cg-mood-4-ink` | `#2a7050` | `#256546` | `:root` |
| `--cg-mood-5-ink` | `#1b6f44` | `var(--nx-green-700)` | `:root` |
| `--cg-border-choice` (novo) | não existe (usa `--cg-border`) | `var(--nx-slate-500)` | `.cg-app` |
| `--cg-disabled-fg` (novo) | usa `--text-disabled` | `var(--nx-slate-600)` | `.cg-app` |
| `--cg-disabled-bg` (novo) | usa `--surface-sunken` | `var(--nx-paper-200)` | `.cg-app` |
| `--cg-seal-gold-fg` (novo) | usa `--nx-gold-800` | `var(--nx-gold-900)` | `.cg-app` |
| `--text-placeholder` | `#6b7683` | `var(--nx-slate-600)` (só dentro de `.cg-app`) | `.cg-app` |
| `--cg-gap-sheet` (novo) | não existe | `1.25rem` | `.cg-app` |
| `--cg-sheet-w-sm`, `-md` (novos) | 35rem fixo | `28rem`, `35rem` | `.cg-app` |
| `--cg-radius-chip` (novo) | não existe | `0.875rem` | `.cg-app` |

### 0.3 Ícones novos no sprite

Dos 12 ícones da Agenda, 11 já estão no sprite (seção G). Entram 3 ícones do Lucide, pelo mesmo caminho de sempre (o nome em
`tools/build-icons.mjs` e em `ICON_NAMES` de `src/app/shared/ui/display/icon.component.ts`, depois
`node tools/build-icons.mjs`). Os três existem em `node_modules/lucide-static/icons`:

| Nome | Uso | Desenho (traço 2, pontas redondas, 24 x 24) |
|---|---|---|
| `message-circle-question` | Assistente de ajuda (H) | `<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><path d="M12 17h.01" />` |
| `calendar-clock` | Campo "Quando" (G) e passo do horário (C) | `<path d="M16 14v2.2l1.6 1" /><path d="M16 2v3" /><path d="M21 7.338V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2h2.338" /><path d="M3 9h5.859" /><path d="M8 2v3" /><circle cx="16" cy="16" r="6" />` |
| `pill-bottle` | Farmácia, na Agenda e na busca da Rede (G) | `<path d="M18 11h-4a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h4" /><path d="M6 7v13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7" /><rect width="16" height="5" x="4" y="2" rx="1" />` |

### 0.4 Onde fica o CSS novo

Nos arquivos globais do cuidador: `src/styles/_caregiver.scss` (o que já existe e muda: dose, folha, erro, avaliação) e um
parcial novo, `src/styles/caregiver/_flows.scss` (o que nasce nesta rodada: `cg-steps`, `cg-format`, `cg-days`,
`cg-times`, `cg-facts`, `cg-done`, `cg-kinds`, `cg-when-echo`, `cg-chip`, `cg-chat`). **Nunca no `styles` da página**: o
orçamento de estilo por componente em `angular.json` é de 4 kB (aviso) e 8 kB (erro), e `care/pages/psychologist.page.ts`
já tem um bloco grande, que diminui com esta rodada (saem `.conv__progress`, `.conv__bar`, `.conv__stephead`,
`.conv__days`, `.conv__day`, `.conv__slots`, `.conv__fact` e `.conv__prices`).

---

## A. Dose de remédio com caixa de marcação

### A.1 Hoje

`src/app/features/caregiver-app/ui/cg-dose.component.ts`, linhas 112 a 121: um botão `btn cg-dose__action` com o texto
"Dei" e o nome acessível "Dei o Losartana das 08:00". Problemas:

1. "Dei" é informal (pedido 2 do dono).
2. O botão some quando a dose é marcada e o "Desfazer" aparece em outro lugar da linha (linhas 96 a 103). O foco de quem usa
   teclado precisa ser levado à mão (`focusAfterRender`, linhas 156 a 184) e a pessoa que enxerga perde a referência de onde
   tocou.
3. O estado marcado tem três sinais que dizem a mesma coisa (o emblema vira check, o fundo fica verde e aparece "Dado às
   08:12"), mas nenhum deles está onde a pessoa tocou.
4. A saída do componente se chama `dei` (linha 138), identificador em português: troca por `given` (regra de nomes).

Estilos atuais: `.cg-dose` e filhos em `src/styles/_caregiver.scss`, linhas 1022 a 1073.

### A.2 Desenho novo

Uma linha por dose, com uma **caixa de marcação nativa** (`<input type="checkbox">`) dentro de um rótulo que é o alvo de
toque. O rótulo visível é **"Administrado"**. Marcar registra "administrado agora"; desmarcar desfaz. A caixa nunca sai do
lugar, então o foco e o dedo ficam onde estavam.

**Anatomia**

```
Tela estreita (menos de 30rem), letra Grande ou Bem grande, ou variante large:

+--------------------------------------------------+
| (pílula)  Losartana                      08:00   |
|           50 mg, 1 comprimido                    |
|           (relógio) Ainda não registrado         |
| +----------------------------------------------+ |
| | [ ]  Administrado                            | |   faixa de marcação, 3rem de altura ou mais
| +----------------------------------------------+ |
+--------------------------------------------------+

Tela de 30rem ou mais, letra Normal, variante default:

+------------------------------------------------------------------+
| (pílula)  Losartana                 08:00   [ ] Administrado     |
|           50 mg, 1 comprimido                                    |
+------------------------------------------------------------------+
```

| Parte | Classe | Medidas e tokens |
|---|---|---|
| Linha | `.cg-dose` | grade; `gap: 0.5rem 0.875rem`; `padding: 0.875rem 1rem`; `border-radius: var(--cg-radius-card)`; `background: var(--cg-surface)`; `box-shadow: var(--cg-shadow-1)`; altura mínima 4.5rem (larga) ou a que der (estreita, cerca de 7.5rem) |
| Emblema | `.cg-dose__icon` | 2.75rem, círculo, `background: var(--cg-acc-strong)`, `color: var(--cg-acc-ink)`, ícone `pill` tamanho `lg`. Não vira mais check (o check agora é o da caixa) |
| Nome | `.cg-dose__name` | `--cg-fs-body`, peso 600, `--cg-text` |
| Dose | `.cg-dose__dosage` | `--cg-fs-small`, `--cg-text-soft` |
| Situação | `.cg-dose__state` | `--cg-fs-small`, peso 600, ícone `clock` tamanho `sm`; só existe no estado atrasado |
| Hora | `.cg-dose__time` | `--cg-fs-body`, peso 600, algarismos tabulares, alinhada à direita |
| Faixa de marcação | `label.cg-dose__check` | `display: flex`; `align-items: center`; `gap: 0.75rem`; `min-height: var(--cg-target)`; `padding: 0.5rem 0.875rem`; `border-radius: var(--cg-radius-control)`; `background: var(--cg-surface-sunken)`; `cursor: pointer`. Na tela larga: `min-width: 11.5rem` |
| Caixa | `.cg-dose__box` | 2rem x 2rem; `border: 2px solid var(--cg-border-control)`; `border-radius: 0.5rem`; `background: var(--cg-surface)` |
| Entrada nativa | `.cg-dose__input` | `position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer` (o mesmo padrão de `.cg-choice__input`) |
| Rótulo | `.cg-dose__label` | `--cg-fs-body`, peso 600, `--cg-text` |
| Hora da marcação | `.cg-dose__at` | mesma letra do rótulo; só existe no estado marcado ("às 07:37") |
| Trocar o horário | `.cg-dose__edit` | `cg-link-btn` em `--cg-fs-small`, só na aba Remédios e só no estado marcado |

Grade:

```scss
.cg-app .cg-dose {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'icon text time' 'check check check';
  align-items: center;
  gap: 0.5rem 0.875rem;
}
@include up(sm) {
  .cg-app[data-text='normal'] .cg-dose:not(.cg-dose--large) {
    grid-template-columns: auto minmax(0, 1fr) auto auto;
    grid-template-areas: 'icon text time check';
  }
}
.cg-app .cg-dose__check { grid-area: check; position: relative; }
.cg-app .cg-dose__check:has(.cg-dose__input:focus-visible) { outline: 3px solid var(--cg-focus); outline-offset: 3px; }
```

**Estados**

| Estado (`CgDoseState`) | Linha | Faixa de marcação | Caixa | Texto |
|---|---|---|---|---|
| `later` (falta mais de 30 minutos) | fundo `--cg-surface` | fundo `--cg-surface-sunken` | vazia, contorno `--cg-border-control` | "Administrado" |
| `due` (no horário ou até 30 minutos antes) | igual | fundo `--cg-care-bg`, fio interno `inset 0 0 0 1px var(--cg-care-border)` | vazia, contorno `--cg-action` | "Administrado" |
| `late` (passou do horário, sem marca) | igual; na primeira linha atrasada da tela, fio `inset 0 0 0 1px var(--cg-late-border)` | igual a `due` | vazia, contorno `--cg-action` | "Administrado", e na situação: "Ainda não registrado" (âmbar só na primeira linha, neutro nas outras, como hoje com `quietLate`) |
| `given` (marcado) | fundo `--cg-ok-bg`, sem sombra | fundo transparente | cheia em `--cg-ok-icon`, visto branco de traço 3 | "Administrado às 07:37" em `--cg-ok-fg` |
| Passar o mouse | sem mudança | contorno da caixa em `--cg-action` | | |
| Pressionar | sem mudança | `transform: scale(0.98)` | | |
| Foco | sem mudança | contorno de 3 px `--cg-focus`, recuo de 3 px, na faixa inteira | | |

Movimento: ao marcar, a caixa faz `cg-pop` (360 ms) e o visto se desenha com `cg-draw` (380 ms, atraso de 140 ms), as
mesmas animações que hoje estão no emblema (linhas 1057 e 1058 de `_caregiver.scss`). Só quando a pessoa acaba de marcar,
nunca ao abrir a tela. Tudo zera com `prefers-reduced-motion`.

**Comportamento**

1. Marcar: emite `given` com a dose. A tela grava com `DoseCheckService` como hoje. Aviso rápido: "Registrado às 07:37:
   Losartana." com a ação "Desfazer" (8 s). O anel de progresso sobe.
2. Desmarcar: emite `undo`. Sem confirmação (é reversível). Aviso rápido: "Registro desfeito: Losartana das 08:00."
3. Proteção contra dois toques (mantém `UNDO_GUARD_MS`, 1 s): um toque que chega até 1 s depois de marcar é ignorado. Como a
   entrada é nativa, o componente repõe `input.checked = true` no evento `change` e não emite nada.
4. A linha não muda de lugar ao marcar (a ordem é fixada ao abrir a tela, como hoje).
5. Se a gravação falhar: a caixa volta a ficar vazia e o aviso rápido de erro segue o padrão da seção F ("Não foi possível
   registrar. Tente novamente. Se o problema continuar, fale conosco.").
6. O link "Desfazer" da linha deixa de existir. O `focusAfterRender` e o `hasFocus` saem do componente (não há mais troca de
   controle).
7. Na aba Remédios, o link que hoje diz "Dei em outro horário" (`routine/pages/medications.page.ts`, linha 237) passa a ficar
   dentro da linha, sob a dose, com o texto "Alterar horário". A folha que ele abre se chama "Alterar o horário da
   administração" (seção B.4, linha 29).

**Variante grande** (`size="large"`, de `CaregiverContextService.doseSize()`): sempre no desenho empilhado; hora em
`calc(1.375rem * var(--cg-zoom))`; caixa de 2.5rem; rótulo em `--cg-fs-lead`; faixa com `min-height: var(--cg-target-lg)`
(3.5rem).

### A.3 HTML de exemplo

```html
<div class="cg-dose is-late">
  <span class="cg-dose__icon" aria-hidden="true">
    <svg class="icon icon--lg"><use href="icons/sprite.svg#i-pill" /></svg>
  </span>
  <span class="cg-dose__text">
    <span class="cg-dose__name" id="dose-1-name">Losartana</span>
    <span class="cg-dose__dosage">50 mg, 1 comprimido</span>
    <span class="cg-dose__state cg-dose__state--late" id="dose-1-state">
      <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-clock" /></svg>Ainda não registrado
    </span>
  </span>
  <span class="cg-dose__time">08:00</span>
  <label class="cg-dose__check">
    <input
      class="cg-dose__input"
      type="checkbox"
      aria-label="Administrado: Losartana 50 mg, das 08:00"
      aria-describedby="dose-1-state"
    />
    <span class="cg-dose__box" aria-hidden="true"></span>
    <span class="cg-dose__label">Administrado</span>
  </label>
</div>
```

Marcado:

```html
<div class="cg-dose is-given">
  <span class="cg-dose__icon" aria-hidden="true">
    <svg class="icon icon--lg"><use href="icons/sprite.svg#i-pill" /></svg>
  </span>
  <span class="cg-dose__text">
    <span class="cg-dose__name">Losartana</span>
    <span class="cg-dose__dosage">50 mg, 1 comprimido</span>
    <button type="button" class="cg-link-btn cg-dose__edit">
      Alterar horário<span class="sr-only">: Losartana das 08:00</span>
    </button>
  </span>
  <span class="cg-dose__time">08:00</span>
  <label class="cg-dose__check">
    <input
      class="cg-dose__input"
      type="checkbox"
      checked
      aria-label="Administrado: Losartana 50 mg, das 08:00"
      aria-describedby="dose-1-at"
    />
    <span class="cg-dose__box is-popping" aria-hidden="true">
      <svg class="cg-dose__tick" viewBox="0 0 24 24"><path d="M5.5 12.8l4.2 4.2L18.5 7.8" pathLength="1" /></svg>
    </span>
    <span class="cg-dose__label">Administrado <span class="cg-dose__at" id="dose-1-at">às 07:37</span></span>
  </label>
</div>
```

### A.4 Teclado e leitor de tela

- Tab leva à caixa de cada linha (uma parada por dose). Espaço marca e desmarca. O foco continua na caixa depois da troca.
- O nome acessível começa pelo rótulo visível (WCAG 2.5.3): "Administrado: Losartana 50 mg, das 08:00".
  O leitor diz "caixa de seleção, não marcada" ou "marcada" sozinho.
- A descrição (`aria-describedby`) aponta para a situação: "Ainda não registrado" no atraso, "às 07:37" quando marcado.
- O aviso rápido já é uma região viva (`ToastService`): "Registrado às 07:37: Losartana." Não criar outra região viva na linha.
- O anel de progresso muda o nome acessível para "2 de 4 administrados" (`label="administrados"`).
- A cor verde nunca é o único sinal: há o visto na caixa e o texto "Administrado às 07:37".

### A.5 Textos exatos

| Onde | Texto |
|---|---|
| Rótulo da caixa | Administrado |
| Rótulo com a caixa marcada | Administrado às 07:37 |
| Nome acessível da caixa | Administrado: {remédio} {dose}, das {hora} (AC-R27-09) |
| Situação no atraso | Ainda não registrado |
| Aviso rápido ao marcar | Registrado às {hora}: {remédio}. (ação: Desfazer) |
| Aviso rápido ao desmarcar | Registro desfeito: {remédio} das {hora}. |
| Aviso quando o navegador não guarda | Registrado às {hora}, mas não foi possível guardar: o navegador está sem espaço. Ao recarregar a página, este registro será perdido. |
| Link na aba Remédios | Alterar horário |
| Anel de progresso (leitor de tela) | {n} de {total} administrados |
| Sem dose no dia | Não há remédios previstos para hoje. |

---

## B. Modais e folhas

### B.1 Hoje

`src/app/features/caregiver-app/ui/cg-sheet.component.ts`, linhas 54 a 59: a folha é uma grade de quatro blocos soltos
(alça, título, corpo, ações) dentro de `.cg-sheet__panel`, e o `<dialog>` inteiro rola (`overflow: auto`, linha 1177 de
`src/styles/_caregiver.scss`). Problemas:

1. **Sem botão de fechar.** Só o "Voltar" do fim e o toque no fundo. Em folha longa (Novo remédio, Meu perfil, Política de
   privacidade) o "Voltar" fica fora da tela.
2. **As ações rolam junto com o conteúdo.** Em formulário longo a pessoa não vê o "Salvar" sem rolar até o fim, e a mensagem
   de erro fica acima da dobra.
3. **Sem hierarquia de ações.** Há folhas com três botões de pesos parecidos empilhados e mais um link: "Remarcar",
   "Cancelar conversa", "Voltar" (`care/pages/psychologist.page.ts`, linhas 364 a 371); "Avaliar", "Corrigir minha
   avaliação", "Cancelar pedido", "Voltar" (`network/pages/orders.page.ts`, linhas 228 a 236).
4. **"Voltar" serve para tudo**: fechar uma leitura, desistir de um formulário e recusar uma confirmação. Em "Cancelar a
   conversa?" a pessoa lê "Cancelar a conversa" e "Voltar" e não sabe qual é o seguro.
5. **Ritmo solto.** O corpo é uma grade com `gap: 1rem` para tudo (parágrafo, campo, aviso, lista), sem agrupar.
6. **Uma largura só** (35rem) para uma confirmação de duas linhas e para uma tabela de comparação.
7. O conteúdo de "Como falar com a gente" (`ui/cg-contact-dialog.component.ts`) termina com dois avisos empilhados (protótipo
   e emergência) mais o "Voltar", e repete duas vezes o mesmo bloco de 30 linhas de marcação (linhas 45 a 82 e 100 a 137).

### B.2 Uma anatomia para todas

```
Celular (menos de 48rem)                     Tela de 48rem ou mais

+--------------------------------+           +----------------------------------------+
|            ( alça )            |           |  Título da folha                  [ X ] |
|  Título da folha         [ X ] |           |----------------------------------------|
|--------------------------------|           |  corpo (rola aqui dentro)              |
|  corpo (rola aqui dentro)      |           |                                        |
|  ...                           |           |----------------------------------------|
|--------------------------------|           |  mensagem de erro da ação (se houver)  |
|  mensagem de erro (se houver)  |           |  [ texto ]      [ secundário ] [ principal ] |
|  [      ação principal      ]  |           +----------------------------------------+
|  [      ação secundária     ]  |
|        ação de texto           |
+--------------------------------+
```

| Parte | Classe | Regras |
|---|---|---|
| Folha | `dialog.cg-sheet` | `display: flex; flex-direction: column; overflow: hidden; padding: 0` quando aberta. Fundo `--cg-surface`, sombra `--shadow-4` |
| Alça | `.cg-sheet__handle` | só abaixo de 48rem; 2.5rem x 0.25rem; `border-radius: 0.125rem`; `background: var(--cg-border-control)`; `margin: 0.5rem auto 0`; decorativa (`aria-hidden`). A folha não fecha ao arrastar |
| Cabeçalho | `header.cg-sheet__header` | `flex: none`; grade `minmax(0, 1fr) auto`; `align-items: start`; `gap: 0.5rem`; `padding: 0.5rem 0.5rem 0.75rem 1.25rem` (de 48rem: `1rem 0.75rem 0.75rem 1.5rem`) |
| Título | `h2.cg-sheet__title` | serifa, peso 400, `--cg-fs-h2`, `line-height: 1.2`, `margin: 0`, `padding-top: 0.625rem`, `tabindex="-1"`, sem contorno ao receber o foco programático |
| Frase de apoio | `p.cg-sheet__lead` | opcional, uma linha; ocupa as duas colunas; `--cg-fs-small`, `--cg-text-soft`, `margin: 0.25rem 0 0` |
| Fechar | `button.cg-sheet__close` | 3rem x 3rem, círculo, sem borda, fundo transparente (`--cg-surface-sunken` ao passar o mouse), ícone `x` tamanho `lg` em `--cg-text`, nome acessível "Fechar" |
| Corpo | `div.cg-sheet__body` | `flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain`; `display: grid; gap: var(--cg-gap-sheet)`; `padding: 0.25rem 1.25rem 1.25rem` (de 48rem: `0.25rem 1.5rem 1.5rem`) |
| Mensagem da ação | `div.cg-sheet__status` | `flex: none`; `padding: 0 1.25rem 0.75rem`; some quando vazia (`:empty`); recebe o erro de ação (seção F.4) projetado com `cgSheetStatus` |
| Rodapé | `footer.cg-sheet__footer` | `flex: none`; `border-top: 1px solid var(--cg-border-subtle)`; `background: var(--cg-surface)`; `padding: 0.75rem 1.25rem calc(0.75rem + env(safe-area-inset-bottom, 0px))`; some quando vazio |

**Tamanhos**

| Medida | Celular | Tela de 48rem ou mais |
|---|---|---|
| Posição | ancorada na base, `margin: auto 0 0` | centro, `margin: auto` |
| Largura | 100% | `min(var(--cg-sheet-w-md), calc(100vw - 3rem))`: `md` 35rem (560 px, o padrão e o máximo, AC-R27-26) e `sm` 28rem (confirmação e leitura curta) |
| Altura máxima | `min(90dvh, calc(100dvh - 2.5rem))` | `min(44rem, calc(100dvh - 4rem))` |
| Raio | `1.5rem 1.5rem 0 0` | `1.5rem` |
| Fundo escurecido | `rgb(11 34 56 / 0.5)` | igual |

**Ritmo do corpo**: `--cg-gap-sheet` (1.25rem) entre blocos; 0.5rem entre rótulo, dica, campo e erro (já é o `gap` de
`.field`); parágrafos com `margin: 0` e largura máxima de 66 caracteres; no máximo um aviso (`app-cg-note`) por folha, sempre
depois do conteúdo e antes do rodapé; grupos com título usam `h3` sans, peso 600, `--cg-fs-lead`, com 1.5rem acima.

**Sombra de borda na rolagem** (só CSS, sem script): o corpo leva quatro fundos. Os dois primeiros andam com o conteúdo e
cobrem as sombras quando a rolagem está no começo ou no fim.

```scss
.cg-app .cg-sheet__body {
  background:
    linear-gradient(var(--cg-surface) 30%, rgb(255 255 255 / 0)) top / 100% 2.5rem no-repeat local,
    linear-gradient(rgb(255 255 255 / 0), var(--cg-surface) 70%) bottom / 100% 2.5rem no-repeat local,
    linear-gradient(rgb(19 51 80 / 0.14), rgb(19 51 80 / 0)) top / 100% 0.75rem no-repeat scroll,
    linear-gradient(rgb(19 51 80 / 0), rgb(19 51 80 / 0.14)) bottom / 100% 0.75rem no-repeat scroll;
}
```

**Rodapé: a regra das ações**

- No máximo **um botão principal** (`btn btn--primary`, AC-R27-25), no máximo **um botão secundário** (`btn`, ou `btn
  btn--danger-quiet` quando a ação é destrutiva) e no máximo **uma ação de texto** (`cg-link-btn`). Passou disso, a ação extra vai para o corpo, como link.
- Celular: coluna, a principal em cima com 100% e 3.5rem, a secundária abaixo com 100% e 3rem, a de texto por último,
  centralizada, com 3rem. `gap: 0.5rem`.
- Tela de 48rem ou mais: linha, a principal na ponta direita, a secundária à esquerda dela, a de texto na ponta esquerda
  (`margin-inline-end: auto`). `gap: 0.75rem`. Botões com `min-width: 10rem`, nunca 100%.
- Ordem no código: principal, secundária, texto (a última é a segura, como hoje, e `initialFocus="safe-action"` continua
  valendo). Na tela larga a linha usa `flex-direction: row-reverse; justify-content: flex-start`, então a ordem do Tab vai da
  direita para a esquerda. Com no máximo três botões vizinhos isso não tira o sentido, e é o preço de não mexer nas 29
  folhas.

```scss
.cg-app .cg-sheet__footer { display: flex; flex-direction: column; gap: 0.5rem; }
.cg-app .cg-sheet__footer .btn { width: 100%; }
.cg-app .cg-sheet__footer .cg-link-btn { justify-content: center; }
@include up(md) {
  .cg-app .cg-sheet__footer { flex-direction: row-reverse; justify-content: flex-start; align-items: center; gap: 0.75rem; padding-inline: 1.5rem; }
  .cg-app .cg-sheet__footer .btn { width: auto; min-width: 10rem; }
  .cg-app .cg-sheet__footer .cg-link-btn { margin-inline-end: auto; }
}
```

**O nome da ação segura** (acaba o "Voltar" para tudo)

| Tipo de folha | Ação principal | Ação segura | Foco inicial |
|---|---|---|---|
| Leitura (só informa) | não tem | botão secundário **"Fechar"** | título |
| Formulário | verbo e objeto: "Salvar compromisso" | texto **"Cancelar"** | título |
| Confirmação de ato com efeito | o nome do ato: "Excluir compromisso" | texto **"Manter ..."** com o objeto: "Manter compromisso" | a ação segura |
| Confirmação em que "Cancelar" é o próprio ato | "Cancelar a conversa" | "Manter a conversa" (nunca "Cancelar", nunca "Voltar") | a ação segura |

**Como fecha**

| Gesto | Leitura | Formulário | Confirmação |
|---|---|---|---|
| Botão X do cabeçalho | fecha | fecha | fecha (vale como a ação segura) |
| Tecla Esc | fecha | fecha | fecha |
| Voltar do aparelho | fecha (`HistoryLayersService`, como hoje) | fecha | fecha |
| Toque no fundo escurecido | fecha | fecha, e o que foi digitado fica guardado | fecha |
| Arrastar a alça | não fecha | não fecha | não fecha |

O toque no fundo continua fechando todas as folhas (AC-R27-23). Para ninguém perder o que digitou, um formulário fechado
sem salvar guarda os campos enquanto a pessoa continuar na mesma tela: reabrir a folha mostra tudo como estava.

Duas folhas nunca ficam empilhadas (AC-R27-30): quando a ação de uma folha abre outra (Remarcar a partir do detalhe,
Cancelar pedido a partir do pedido), a primeira fecha antes.

**Tom de confirmação**: com `tone="danger"`, o cabeçalho ganha um emblema de 2.75rem à esquerda do título, com o ícone
`triangle-alert`, `background: var(--cg-error-bg)` e `color: var(--cg-error-icon)`, e nada mais muda.
Vale só para o que não tem volta (eliminar dados, cancelar plano). A ação destrutiva usa sempre o perigo suave (`btn
btn--danger-quiet`, AC-R27-25), com ou sem o emblema, e o foco inicial fica na ação segura.

**Movimento**: celular, a folha sobe 2rem e aparece em 240 ms (`--ease`); tela larga, aparece com `scale(0.98)` para 1 em
200 ms; o fundo escurece em 200 ms. A saída usa `@starting-style` e `transition-behavior: allow-discrete` (onde o navegador
não tem, a folha some sem animar, sem prejuízo). Com `prefers-reduced-motion`, nada se move.

**Entradas novas do componente** (`app-cg-sheet`), todas opcionais para não quebrar as chamadas atuais:

| Entrada | Valores | Padrão |
|---|---|---|
| `size` | `sm` ou `md` | `md` |
| `tone` | `default` ou `danger` | `default` |
| `lead` | texto de uma linha sob o título | sem frase |
| projeção `cgSheetStatus` | o erro da ação | vazio |

### B.3 HTML de exemplo

Confirmação:

```html
<dialog class="cg-sheet cg-sheet--sm" aria-labelledby="cg-sheet-7-title" open>
  <span class="cg-sheet__handle" aria-hidden="true"></span>
  <header class="cg-sheet__header">
    <h2 class="cg-sheet__title" id="cg-sheet-7-title" tabindex="-1">Excluir este compromisso?</h2>
    <button type="button" class="cg-sheet__close" aria-label="Fechar">
      <svg class="icon icon--lg" aria-hidden="true"><use href="icons/sprite.svg#i-x" /></svg>
    </button>
  </header>
  <div class="cg-sheet__body">
    <p><strong>Fisioterapia</strong>, sexta-feira, 27 de novembro, às 14:00.</p>
    <p>O compromisso será excluído da sua agenda e dos lembretes.</p>
  </div>
  <div class="cg-sheet__status"></div>
  <footer class="cg-sheet__footer">
    <button type="button" class="btn btn--danger-quiet">Excluir compromisso</button>
    <button type="button" class="cg-link-btn">Manter compromisso</button>
  </footer>
</dialog>
```

Formulário (a folha de "Solicitar serviço"):

```html
<dialog class="cg-sheet cg-sheet--md" aria-labelledby="cg-sheet-9-title" open>
  <span class="cg-sheet__handle" aria-hidden="true"></span>
  <header class="cg-sheet__header">
    <h2 class="cg-sheet__title" id="cg-sheet-9-title" tabindex="-1">Solicitar serviço</h2>
    <button type="button" class="cg-sheet__close" aria-label="Fechar">
      <svg class="icon icon--lg" aria-hidden="true"><use href="icons/sprite.svg#i-x" /></svg>
    </button>
    <p class="cg-sheet__lead">Para Ana Beatriz Moura, Fisioterapia.</p>
  </header>
  <div class="cg-sheet__body">
    <div class="field">
      <label class="field__label" for="request-need">O que você precisa?</label>
      <textarea class="textarea" id="request-need" rows="3" maxlength="280"></textarea>
    </div>
    <fieldset class="cg-choices">
      <legend class="cg-choices__legend">Onde?</legend>
      <label class="cg-choice"><input class="cg-choice__input" type="radio" name="where" /><span class="cg-choice__mark" aria-hidden="true"></span><span class="cg-choice__text"><span class="cg-choice__label">Em casa</span></span></label>
      <label class="cg-choice"><input class="cg-choice__input" type="radio" name="where" /><span class="cg-choice__mark" aria-hidden="true"></span><span class="cg-choice__text"><span class="cg-choice__label">No local do profissional</span></span></label>
    </fieldset>
    <p class="cg-meta">Enviamos ao profissional somente o seu nome, o seu contato e o que você precisa.</p>
  </div>
  <div class="cg-sheet__status"></div>
  <footer class="cg-sheet__footer">
    <button type="button" class="btn btn--primary" data-role="send">Enviar pedido</button>
    <button type="button" class="cg-link-btn">Cancelar</button>
  </footer>
</dialog>
```

### B.4 Todas as folhas do aplicativo e o que muda em cada uma

São 29 usos de `app-cg-sheet` no código de hoje (grep por `<app-cg-sheet` em `src/app/features/caregiver-app`, sem os
testes; o PM conta 33 com as folhas que nascem nesta rodada). A confirmação do design system (`DialogService`,
classe `.dialog`) não é aberta por nenhuma tela do cuidador hoje (o serviço só é usado para `cancelAll` ao sair,
`shell/caregiver-sign-out.service.ts`); se um dia for, deve ser trocada por `app-cg-sheet` com `size="sm"`. O bloco
`:root[data-app='caregiver'] .dialog` de `_caregiver.scss` (linhas 1245 a 1253) continua só como rede de segurança.

| N | Arquivo | Título hoje | Título novo | Tamanho e tipo | Rodapé novo e o que muda no corpo |
|---|---|---|---|---|---|
| 1 | `ui/cg-contact-dialog.component.ts` | Como falar com a gente | Fale conosco | `md`, leitura | "Fechar". Corpo redesenhado na seção B.5 |
| 2 | `help/ui/call-number-sheet.component.ts` | SAMU 192 (ou CVV 188, Disque 100) | igual | `sm`, leitura | principal "Copiar número", texto "Fechar". O aviso de protótipo vira frase pequena (`cg-meta`) sob o número, não um `app-cg-note` |
| 3 | `care/pages/psychologist.page.ts` (resumo) | Confirme a conversa ou Confirme o novo horário | igual | `md`, formulário | principal "Marcar conversa" ou "Salvar novo horário", texto "Escolher outro horário". Corpo em lista de fatos e a pergunta "O que você procura?" (seção C.5) |
| 4 | `care/pages/psychologist.page.ts` (detalhe) | Sua conversa | Sua conversa | `md`, leitura | principal "Remarcar" (só se `canBook()`), texto "Fechar". "Cancelar conversa" sai do rodapé e vira link no fim do corpo (`cg-link-btn`, cor `--cg-error-fg`). Corpo em lista de fatos com rótulo e ícone: Quando, Com quem, Como, Onde, Situação (AC-R27-29, o mesmo `dl.cg-facts` da seção C.5). "Remarcar" fecha esta folha antes de abrir o passo do horário (AC-R27-30) |
| 5 | `care/pages/psychologist.page.ts` (cancelar) | Cancelar a conversa? | igual | `sm`, confirmação | principal "Cancelar a conversa" (`btn--danger-quiet`), texto "Manter a conversa" (foco inicial). "Remarcar em vez de cancelar" vira link no corpo, depois do efeito |
| 6 | `groups/pages/groups.page.ts` (entrar) | Contrato de sigilo do grupo | igual | `md`, formulário | principal "Entrar no grupo" (ou "Entrar na lista de espera"), texto "Cancelar". A caixa "Li e aceito" fica como último item do corpo; sem a caixa marcada, o toque no botão mostra o erro de campo (F), o botão não fica desabilitado |
| 7 | `groups/pages/groups.page.ts` (sair) | Sair do grupo? ou Sair da lista de espera? | igual | `sm`, confirmação | principal "Sair do grupo" ou "Sair da lista de espera" (`btn--danger-quiet`), texto "Permanecer no grupo" ou "Permanecer na lista" |
| 8 | `my-wellbeing/pages/my-wellbeing.page.ts` | Os últimos 7 dias | igual | `sm`, leitura | "Fechar" |
| 9 | `my-wellbeing/pages/my-wellbeing.page.ts` | Entender as faixas | igual | `md`, leitura | "Fechar". As faixas viram lista de definição (faixa em negrito, frase embaixo) |
| 10 | `my-wellbeing/pages/my-wellbeing.page.ts` | Pedir revisão | Solicitar revisão | `md`, formulário | principal "Enviar pedido", texto "Cancelar". O campo passa a usar `app-form-field` (hoje é um `label` e um `textarea` à mão, linhas 220 a 236) |
| 11 | `my-wellbeing/pages/my-wellbeing.page.ts` | Combinar um horário | Agendar um horário | `sm`, formulário | principal "Enviar para a equipe", texto "Cancelar". A pergunta do parágrafo vira a legenda do grupo ("Em que período a equipe pode falar com você?") e a legenda "Período" sai |
| 12 | `network/pages/orders.page.ts` (detalhe) | nome do profissional | igual | `md`, leitura | uma principal por situação: "Avaliar" (concluído sem avaliação) ou "Corrigir minha avaliação" (dentro de 7 dias); texto "Fechar". "Cancelar pedido" vira link no fim do corpo. O selo usa `app-cg-seal` (hoje `app-badge`, linha 179) |
| 13 | `network/pages/orders.page.ts` (cancelar) | Cancelar este pedido? | igual | `sm`, confirmação | principal "Cancelar pedido" (`btn--danger-quiet`), texto "Manter pedido" |
| 14 | `network/pages/orders.page.ts` (avaliar) | Avaliar o serviço | Avaliar o serviço | `md`, formulário | seção D |
| 15 | `network/pages/provider.page.ts` | Pedir serviço | Solicitar serviço | `md`, formulário | principal "Enviar pedido", texto "Cancelar". `lead` com o nome e a especialidade. Exemplo em B.3 |
| 16 | `network/pages/search.page.ts` | Lado a lado | Comparação de profissionais | `md`, leitura | "Fechar". No alto, a lista de quem está sendo comparado, com o selo de quem tem (seção E.4) |
| 17 | `plan/pages/plan.page.ts` (inclui) | O que o plano X inclui | igual | `md`, leitura | "Fechar" (hoje é um `.btn` solto com `cgSheetActions`, linha 190; passa a ser o padrão de leitura) |
| 18 | `plan/pages/plan.page.ts` (mudar) | Mudar para o X? ou Cancelar o plano? | igual | `md`, confirmação | principal com o `actionLabel` atual; texto "Manter meu plano". Em "Cancelar o plano?": `tone="danger"` e a principal em `btn--danger-quiet` |
| 19 | `privacy/pages/privacy.page.ts` (autorização) | nome da autorização | igual | `md`, leitura com decisão | ainda sem decisão: principal "Autorizar" (o `grantLabel`), secundário "Não autorizar", texto "Fechar". Já autorizada: secundário "Retirar a autorização", texto "Fechar" |
| 20 | `privacy/pages/privacy.page.ts` (retirar) | Retirar a autorização? | igual | `sm`, confirmação | principal "Retirar a autorização" (`btn--danger-quiet`), texto "Manter a autorização" |
| 21 | `privacy/pages/privacy.page.ts` (cópia) | Pedir uma cópia dos meus dados | Solicitar uma cópia dos meus dados | `sm`, formulário | principal "Solicitar a cópia", texto "Cancelar" |
| 22 | `privacy/pages/privacy.page.ts` (eliminação) | Pedir eliminação dos meus dados | Solicitar a eliminação dos meus dados | `md`, confirmação, `tone="danger"` | principal "Solicitar eliminação" (`btn--danger-quiet`, sempre habilitada: sem a caixa marcada, mostra o erro de campo), texto "Manter meus dados" |
| 23 | `privacy/pages/privacy.page.ts` (compartilhamento) | Com quem os meus dados foram compartilhados | igual | `md`, leitura | "Fechar" |
| 24 | `privacy/pages/privacy.page.ts` (política) | Política de privacidade | igual | `md`, leitura | "Fechar" |
| 25 | `routine/pages/agenda.page.ts` (detalhe) | nome do compromisso | igual | `sm`, leitura | principal "Remarcar", texto "Fechar". "Excluir compromisso" vira link no fim do corpo. O cabeçalho mostra o ícone do compromisso (seção G.6) |
| 26 | `routine/pages/agenda.page.ts` (formulário) | Novo compromisso ou Remarcar compromisso | igual | `md`, formulário | seção G |
| 27 | `routine/pages/agenda.page.ts` (excluir) | Tirar este compromisso da agenda? | Excluir este compromisso? | `sm`, confirmação | exemplo em B.3 |
| 28 | `routine/pages/medications.page.ts` (formulário) | Novo remédio ou Editar remédio | igual | `md`, formulário | principal "Salvar remédio" ou "Salvar alterações", texto "Cancelar" |
| 29 | `routine/pages/medications.page.ts` (horário) | Dei em outro horário | Alterar o horário da administração | `sm`, formulário | principal "Salvar horário", texto "Cancelar" |
| 30 | `start/pages/profile.page.ts` | Editar: Você (e as outras duas) | Editar os seus dados; Editar quem você cuida; Editar o seu dia a dia | `md`, formulário | principal "Salvar alterações", texto "Cancelar" |
| 31 | `ui/kit/caregiver-kit.page.ts` | Cancelar a conversa? | igual | `sm`, confirmação | o catálogo mostra os três tipos (leitura, formulário, confirmação) |

(A tabela tem 31 linhas porque a folha de Meus pedidos tem três modos em um só `app-cg-sheet`.)

### B.5 "Fale conosco" (antes "Como falar com a gente")

Corpo novo, de cima para baixo:

1. Frase: "Escolha o canal de sua preferência."
2. Lista dos canais (`ul.cg-contact__list`), um item por canal, o preferido primeiro com o selo "Seu canal preferido". No
   celular continuam à vista o canal preferido e o telefone; os outros ficam atrás de "Ver outros canais" (hoje "Mais
   jeitos"). De 48rem em diante, os quatro aparecem.
3. Uma única linha de segurança (`p.cg-contact__safety`, `--cg-fs-small`, ícone `phone`): "Em emergência de saúde, ligue
   192 (SAMU)." Substitui os dois avisos empilhados de hoje.

Item de canal:

| Parte | Regras |
|---|---|
| Caixa | `display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.25rem 1rem; padding: 1rem; border-radius: 1.25rem; background: var(--cg-surface-sunken)` |
| Emblema | `app-cg-icon-badge` de 2.75rem com o ícone do canal |
| Nome e selo | nome em peso 600; selo `app-cg-seal tone="care"` |
| Prazo | `--cg-fs-small`, `--cg-text-soft` |
| Valor | telefone em 1.5rem, peso 600, tabular (hoje 1.75rem, que quebra com a letra Bem grande); e-mail em `--cg-fs-lead` |
| Ação | um botão `btn` por canal: "Copiar número", "Copiar e-mail" ou "Escrever mensagem" |
| Resultado | `p[role=status]` logo abaixo do botão tocado (como hoje) |
| Protótipo | só no telefone, frase `cg-meta` sob o botão: "No protótipo, a ligação não é feita." |

O bloco de marcação repetido vira um `ng-template` usado nas duas listas (ou um componente `app-cg-contact-item`).

### B.6 Teclado e leitor de tela

- `<dialog>` com `showModal()`: o resto da página fica inerte e o foco fica preso sem biblioteca.
- `aria-labelledby` aponta para o título; com `lead`, `aria-describedby` aponta para a frase.
- Foco inicial: título (`tabindex="-1"`) em leitura e formulário; a ação segura em confirmação.
- Ordem do Tab: fechar, conteúdo do corpo, ações. O corpo que rola e não tem controle focável recebe `tabindex="0"` e
  `role="region"` com `aria-label` igual ao título, para rolar pelo teclado (Política de privacidade, Entender as faixas).
- Esc fecha. Ao fechar, o foco volta a quem abriu; se quem abriu sumiu da tela, vai ao `h1` da página (como já fazem
  `psychologist.page.ts` e `orders.page.ts` com `PageChromeService.focusHeading()`).
- O erro de ação em `.cg-sheet__status` tem `role="alert"`.
- O botão de fechar tem 3rem; as ações têm 3rem ou 3.5rem.

### B.7 Textos exatos

| Onde | Texto |
|---|---|
| Nome acessível do X | Fechar |
| Ação segura de leitura | Fechar |
| Ação segura de formulário | Cancelar |
| Ação segura de confirmação | Manter {objeto} (Manter a conversa, Manter compromisso, Manter pedido, Manter a autorização, Manter meu plano, Manter meus dados, Permanecer no grupo, Permanecer na lista) |
| Título de "Fale conosco" | Fale conosco |
| Frase | Escolha o canal de sua preferência. |
| Abrir os outros canais | Ver outros canais |
| Fechar os outros canais | Ocultar outros canais |
| Prazo do telefone | Atendimento imediato em horário comercial (segunda a sexta, das 8h às 18h) |
| Telefone fechado | Atendimento encerrado no momento. Retornamos amanhã, às 8h. |
| Linha de segurança | Em emergência de saúde, ligue 192 (SAMU). |

---

## C. Marcar conversa com psicólogo

### C.1 Hoje

`src/app/features/caregiver-app/care/pages/psychologist.page.ts`:

1. **Listas longas de horários.** O passo "Qual horário?" (linhas 276 a 291) desenha uma seção por dia e, em cada dia, um
   botão por horário e por psicólogo ("14:00 com Isabelle", rótulo montado em `care/state/conversations.service.ts`, linha
   241). Com 7 psicólogos e a agenda recorrente, a tela chega a 184 botões iguais em uma coluna.
2. **Não dá para escolher primeiro com quem.** Quem quer conversar com uma pessoa específica precisa ler todos os botões.
3. **O resumo é uma folha comprida** (linhas 296 a 348): seis fatos, o bloco de valor, até três avisos e a pergunta
   obrigatória "O que você procura?" com três opções, tudo dentro de um modal, com o botão no fim.
4. **Dois cabeçalhos no passo**: o `app-cg-page-header` com o título da página e, abaixo, "Voltar", a barra de progresso e o
   título do passo com uma ilustração pequena (linhas 222 a 235 e 246 a 259).
5. **Sem tela de sucesso**: depois de marcar, a pessoa volta à primeira tela com uma faixa verde no alto (linhas 139 a 144),
   fácil de não ver.

### C.2 O fluxo novo

Dois passos numerados na mesma rota, a folha de resumo e a tela de sucesso (o estado `mode` ganha `done`). Uma decisão
por passo. Critérios do PM: AC-R27-33 a 43.

```
Início  ->  1. Formato  ->  2. Dia e horário  ->  Folha de resumo  ->  Sucesso
            (3 cartões)     (com quem, dia e      (confere, diz o      (o que foi pedido
                            horário do dia)       que procura)         e o próximo passo)
```

- Voltar um passo preserva o que já foi escolhido (AC-R27-33).
- Remarcar pula o passo 1 (o formato fica como estava) e a folha de resumo não pergunta "O que você procura?".
- O aplicativo **não escolhe dia nem horário pela pessoa** (risco apontado pelo PM): nada vem marcado.

**Cabeçalho de passo** (um só, substitui o `app-cg-page-header`, o "Voltar" solto, `.conv__progress` e `.conv__stephead`):

```html
<header class="cg-steps">
  <button type="button" class="cg-link-btn cg-steps__back">
    <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-arrow-left" /></svg>Voltar
  </button>
  <p class="cg-steps__count">Passo 2 de 2</p>
  <div class="cg-steps__bar" aria-hidden="true"><span class="is-on"></span><span class="is-on"></span></div>
  <h1 class="cg-steps__title" tabindex="-1" data-step-heading>Escolha o dia e o horário</h1>
</header>
```

| Parte | Regras |
|---|---|
| `.cg-steps` | `display: grid; gap: 0.5rem; margin: 0.5rem 0 var(--cg-gap-block)` |
| `.cg-steps__back` | `justify-self: start; margin-inline-start: -0.5rem` |
| `.cg-steps__count` | `--cg-fs-small`, peso 600, `--cg-text-soft`, `margin: 0` |
| `.cg-steps__bar` | grade de N colunas, `gap: 0.375rem`; cada trecho com 0.375rem de altura, pílula, `--cg-acc-strong`; feito: `--cg-acc-ink` |
| `.cg-steps__title` | serifa, `--cg-fs-h1`, `--cg-acc-ink`; é o `h1` do passo (a página tem um `h1` por vez) e recebe o foco a cada passo |

O componente fica no kit (`ui/cg-steps.component.ts`, `app-cg-steps`, entradas `current`, `total`, `title`, saída `back`)
porque o cadastro (`start/pages/start.page.ts`) passa a usar o mesmo (problema 12 da seção K).

### C.3 Passo 1: formato em cartões

Três cartões que são botões (tocar escolhe e avança, como hoje). Uma coluna no celular, três colunas de 48rem em diante.

```html
<ul class="cg-format" data-role="formats">
  <li>
    <button type="button" class="cg-format__card">
      <span class="cg-badge cg-badge--lg" aria-hidden="true"><svg class="icon icon--lg"><use href="icons/sprite.svg#i-video" /></svg></span>
      <span class="cg-format__text">
        <span class="cg-format__title">On-line</span>
        <span class="cg-format__hint">Pelo celular ou pelo computador, de onde você estiver.</span>
      </span>
      <svg class="icon cg-format__go" aria-hidden="true"><use href="icons/sprite.svg#i-chevron-right" /></svg>
    </button>
  </li>
</ul>
```

| Parte | Regras |
|---|---|
| `.cg-format` | `display: grid; gap: 0.75rem; grid-template-columns: minmax(0, 1fr); list-style: none; margin: 0; padding: 0`; de 48rem: `repeat(3, minmax(0, 1fr))`, `gap: 1rem` |
| `.cg-format__card` | celular: linha (`display: flex; align-items: center; gap: 1rem`), `min-height: 5.5rem`, `padding: 1rem 1.25rem`; de 48rem: coluna, `align-items: flex-start`, `min-height: 11rem`, `padding: 1.5rem`. `border: 0; border-radius: var(--cg-radius-card); background: var(--cg-surface); box-shadow: var(--cg-shadow-1); text-align: left; font: inherit; cursor: pointer` |
| Passar o mouse | `box-shadow: var(--cg-shadow-2)` |
| Pressionar | `transform: scale(0.985)` |
| Formato já escolhido (ao voltar do passo 2) | fio `inset 0 0 0 2px var(--cg-action)` e o selo "Escolhido" (`app-cg-seal`, ícone `check`) |
| `.cg-format__title` | serifa, `--cg-fs-lead`, `--cg-heading` |
| `.cg-format__hint` | `--cg-fs-small`, `--cg-text-soft` |
| `.cg-format__go` | seta em círculo de 2rem na tinta da seção; some de 48rem em diante |

Ícones e textos (os de `care/state/care-labels.ts`, com o ajuste do glossário):

| Formato | Ícone | Título | Frase |
|---|---|---|---|
| `online` | `video` | On-line | Pelo celular ou pelo computador, de onde você estiver. |
| `in_person_coworking` | `building-2` | No espaço de coworking | Em uma sala com acesso sem degraus, em Uberlândia. |
| `in_person_home` | `house` | Em casa | O psicólogo vai até você, se o local for seguro e adequado. |

Sob os cartões, o `app-cg-emergency-note` de hoje (AC-R27-42).

### C.4 Passo 2: com quem, dia e horário

Quatro blocos, nesta ordem. Nunca aparecem na mesma tela horários de dois dias (AC-R27-34).

**Bloco 0 (só no formato Em casa): endereço.** O campo "Endereço da conversa" de hoje, primeiro bloco do passo.

**Bloco 1: com quem (opcional).** Um seletor nativo, que o público já conhece. Só o nome, sem foto e sem descrição (o
filtro não é vitrine).

```html
<div class="field">
  <label class="field__label" for="conv-who">Com quem<span class="field__opt"> (opcional)</span></label>
  <select class="select" id="conv-who" data-role="who-filter">
    <option value="">Qualquer pessoa da equipe</option>
    <option value="psy_02">Isabelle Ramos</option>
    <option value="psy_01">Jessica Rosa</option>
  </select>
</div>
```

As opções são os nomes que têm horário na janela de 14 dias, no formato escolhido (AC-R27-36), em ordem alfabética, sem
"Dr." nem "Dra." (decisão de 22/11). Trocar a opção refaz os dias e os horários e limpa o dia escolhido se ele deixou de
existir; a região viva diz "Mostrando os horários de Marina Gomes."

**Bloco 2: o dia, em faixa de dias.** Grupo de rádios nativos desenhados como fichas. Só entram os dias que têm horário
(nunca um dia vazio). A faixa **quebra em linhas**, sem rolagem horizontal: 5 fichas por linha no celular (a semana útil),
uma linha só de 48rem em diante. Nenhum dia vem marcado.

```html
<fieldset class="cg-days" data-role="days">
  <legend class="cg-days__legend">Dia</legend>
  <div class="cg-days__list">
    <label class="cg-day is-selected">
      <input class="cg-day__input" type="radio" name="conv-day" checked aria-label="quinta-feira, 27 de novembro, 6 horários" />
      <span class="cg-day__dow" aria-hidden="true">qui</span>
      <span class="cg-day__num" aria-hidden="true">27</span>
      <span class="cg-day__mon" aria-hidden="true">nov</span>
    </label>
    <label class="cg-day">
      <input class="cg-day__input" type="radio" name="conv-day" aria-label="sexta-feira, 28 de novembro, 4 horários" />
      <span class="cg-day__dow" aria-hidden="true">sex</span>
      <span class="cg-day__num" aria-hidden="true">28</span>
      <span class="cg-day__mon" aria-hidden="true">nov</span>
    </label>
  </div>
</fieldset>
```

| Parte | Regras |
|---|---|
| `.cg-days` | `margin: 0; padding: 0; border: 0; min-width: 0` |
| `.cg-days__legend` | peso 600, `--cg-fs-body`, `margin-bottom: 0.5rem`, `padding: 0` |
| `.cg-days__list` | `display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.4375rem`; de 48rem: `grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr)); gap: 0.5rem` |
| `.cg-day` | `position: relative; display: grid; justify-items: center; align-content: center; gap: 0.0625rem; min-height: 4.5rem; padding: 0.375rem 0.125rem; border-radius: var(--cg-radius-chip); background: var(--cg-surface); box-shadow: inset 0 0 0 1px var(--cg-border-choice); cursor: pointer`. Em 360 px cada ficha tem 60 px de largura (328 de coluna, 5 fichas, 4 vãos de 7); em 320 px, 52 px |
| `.cg-day__dow` | `--cg-fs-caption`, peso 600, `--cg-text-soft`, minúsculas |
| `.cg-day__num` | serifa, `calc(1.5rem * min(var(--cg-zoom), 1.15))`, `line-height: 1.1`, `--cg-heading`, tabular |
| `.cg-day__mon` | `--cg-fs-caption`, `--cg-text-soft` |
| `.cg-day.is-selected` | `background: var(--cg-acc-ink)`; os três textos em branco (9,27:1 ou mais em todas as seções); um visto pequeno (`check`, `sm`) no canto de cima. A marca não depende de cor (AC-R27-40) |
| Hoje e amanhã | o dia da semana vira "hoje" ou "amanhã" (o nome acessível também: "hoje, quinta-feira, 27 de novembro, 6 horários") |
| Foco | `.cg-day:has(.cg-day__input:focus-visible)` com o contorno de 3 px |
| `.cg-day__input` | o padrão de entrada invisível que cobre a ficha |
| Letra Bem grande | 4 fichas por linha |

Enquanto nenhum dia está escolhido, no lugar dos horários fica a frase "Escolha um dia para ver os horários." (`cg-muted`).

**Bloco 3: os horários do dia, por pessoa e por período.** O nome completo de quem atende fica **sempre à vista**
(AC-R27-35): um cartão por pessoa, em ordem alfabética (nunca por prioridade), e dentro dele os horários separados em
manhã e tarde. As fichas são pequenas porque só levam a hora; o nome é o título do cartão. É um único grupo de rádios (um
horário no dia inteiro).

```html
<fieldset class="cg-times" data-role="times">
  <legend class="cg-times__legend">Horários de quinta-feira, 27 de novembro</legend>

  <section class="cg-times__who" aria-labelledby="conv-n-psy_02">
    <h3 class="cg-times__name" id="conv-n-psy_02">Isabelle Ramos</h3>
    <div class="cg-times__row">
      <p class="cg-times__period" id="conv-p-psy_02-am">
        <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-sunrise" /></svg>Manhã
      </p>
      <div class="cg-times__grid" role="group" aria-labelledby="conv-n-psy_02 conv-p-psy_02-am">
        <label class="cg-time"><input class="cg-time__input" type="radio" name="conv-slot" data-role="slot" aria-label="08:00, com Isabelle Ramos" /><span aria-hidden="true">08:00</span></label>
        <label class="cg-time is-selected"><input class="cg-time__input" type="radio" name="conv-slot" data-role="slot" checked aria-label="10:00, com Isabelle Ramos" /><span aria-hidden="true">10:00</span></label>
      </div>
    </div>
    <div class="cg-times__row">
      <p class="cg-times__period" id="conv-p-psy_02-pm">
        <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-sun" /></svg>Tarde
      </p>
      <div class="cg-times__grid" role="group" aria-labelledby="conv-n-psy_02 conv-p-psy_02-pm">
        <label class="cg-time"><input class="cg-time__input" type="radio" name="conv-slot" data-role="slot" aria-label="14:00, com Isabelle Ramos" /><span aria-hidden="true">14:00</span></label>
      </div>
    </div>
  </section>

  <section class="cg-times__who" aria-labelledby="conv-n-psy_04">
    <h3 class="cg-times__name" id="conv-n-psy_04">Marina Gomes</h3>
    <div class="cg-times__row">
      <p class="cg-times__period" id="conv-p-psy_04-pm">
        <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-sun" /></svg>Tarde
      </p>
      <div class="cg-times__grid" role="group" aria-labelledby="conv-n-psy_04 conv-p-psy_04-pm">
        <label class="cg-time"><input class="cg-time__input" type="radio" name="conv-slot" data-role="slot" aria-label="15:00, com Marina Gomes" /><span aria-hidden="true">15:00</span></label>
      </div>
    </div>
  </section>
</fieldset>
```

| Parte | Regras |
|---|---|
| Períodos | Manhã: até 11:59 (`sunrise`). Tarde: de 12:00 a 17:59 (`sun`). Noite: de 18:00 em diante (`moon`), só se houver horário. Período sem horário não aparece |
| `.cg-times` | `display: grid; gap: 0.75rem; margin: 0; padding: 0; border: 0`; de 64rem: duas colunas de cartões |
| `.cg-times__legend` | peso 600, `--cg-fs-body`, `margin-bottom: 0.5rem`; o texto é anunciado quando o dia muda (`aria-live="polite"` em um `span` dentro da legenda) |
| `.cg-times__who` | cartão: `display: grid; gap: 0.5rem; padding: 0.875rem 1rem 1rem; border-radius: 1.25rem; background: var(--cg-surface); box-shadow: var(--cg-shadow-1)` |
| `.cg-times__name` | sans, `--cg-fs-body`, peso 600, `--cg-heading`, `margin: 0`. Só o nome: sem foto, sem iniciais, sem descrição |
| `.cg-times__row` | `display: grid; grid-template-columns: 4.25rem minmax(0, 1fr); align-items: center; gap: 0.5rem`. Com a letra Grande ou Bem grande: uma coluna (o período em cima) |
| `.cg-times__period` | `display: flex; align-items: center; gap: 0.25rem; margin: 0`; `--cg-fs-caption`, peso 600, `--cg-text-soft` |
| `.cg-times__grid` | `display: grid; grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr)); gap: 0.5rem`. Em 360 px cabem 3 fichas por linha |
| `.cg-time` | `position: relative; display: grid; place-items: center; min-height: var(--cg-target); border-radius: var(--cg-radius-chip); background: var(--cg-surface); box-shadow: inset 0 0 0 1px var(--cg-border-choice)`; texto em `--cg-fs-body`, peso 600, tabular, `--cg-heading` |
| `.cg-time.is-selected` | `background: var(--cg-acc-ink); color: #ffffff`; o visto (`check`, `sm`) antes da hora |
| Com o filtro "Com quem" | aparece só o cartão da pessoa escolhida |

Conta de tamanho: com 7 pessoas e cerca de 4 horários por pessoa no dia, a tela mostra 7 cartões e cerca de 28 fichas
pequenas, em vez de 184 botões largos em uma coluna.

**Barra de ação** (`.cg-action-bar`, fixa acima da navegação no celular): um botão, "Continuar", que abre a folha de
resumo. Sem dia ou sem horário escolhido, o toque mostra o erro de campo ("Escolha um dia e um horário para continuar.") e
leva o foco ao primeiro controle que falta. O botão nunca fica desabilitado.

**Sem horários** (AC-R27-36 e 39): `app-cg-empty` com a ilustração `calendar`.

| Caso | Título | Frase | Botões |
|---|---|---|---|
| Nenhum horário no formato | Não há horários neste formato | Não há horários neste formato nos próximos 14 dias. Escolha outro formato ou fale conosco. | "Escolher outro formato" (principal), "Fale conosco" |
| Nenhum horário com a pessoa escolhida | {Nome} não tem horários neste formato | Não há horários com {nome} nos próximos 14 dias. | "Ver todas as pessoas da equipe" (principal) |

### C.5 Folha de resumo

Continua sendo uma folha (AC-R27-37), agora na anatomia da seção B: `md`, formulário. Título "Confirme a conversa" (ao
remarcar: "Confirme o novo horário"). O corpo é uma **lista de fatos** com rótulo e ícone, o mesmo padrão das folhas de
detalhe (AC-R27-29).

```html
<dl class="cg-facts" data-role="summary">
  <div class="cg-fact" data-role="summary-when">
    <dt><span class="cg-badge cg-badge--sm" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-calendar-clock" /></svg></span>Quando</dt>
    <dd>Quinta-feira, 27 de novembro, às 10:00 (1 hora)</dd>
  </div>
  <div class="cg-fact" data-role="summary-who">
    <dt><span class="cg-badge cg-badge--sm" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-user-round" /></svg></span>Com quem</dt>
    <dd>Isabelle Ramos, da equipe de psicologia (CRP 04/00000, fictício)</dd>
  </div>
  <div class="cg-fact" data-role="summary-how">
    <dt><span class="cg-badge cg-badge--sm" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-video" /></svg></span>Como</dt>
    <dd>On-line</dd>
  </div>
  <div class="cg-fact" data-role="summary-place">
    <dt><span class="cg-badge cg-badge--sm" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-map-pin" /></svg></span>Onde</dt>
    <dd>Sala 2, Rua das Acácias, 100, Uberlândia</dd>
  </div>
  <div class="cg-fact cg-fact--total" data-role="summary-price">
    <dt><span class="cg-badge cg-badge--sm" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-wallet" /></svg></span>Valor</dt>
    <dd data-role="summary-included">Incluída no seu plano (1 de 2 neste mês)</dd>
    <dd data-role="summary-total">Total: R$ 0,00</dd>
  </div>
</dl>
```

| Parte | Regras |
|---|---|
| `.cg-facts` | `display: grid; gap: 0; margin: 0` (classe do kit, em `src/styles/caregiver/`; serve ao resumo e às folhas de detalhe) |
| `.cg-fact` | `padding: 0.75rem 0`; fio `1px solid var(--cg-border-subtle)` entre as linhas (não antes da primeira) |
| `dt` | `display: flex; align-items: center; gap: 0.5rem`; `--cg-fs-small`, peso 600, `--cg-text-soft` |
| `dd` | `margin: 0.25rem 0 0 2.5rem`; `--cg-fs-body`, `--cg-text`; o primeiro `dd` em peso 600 |
| `.cg-fact--total` | o `dd` do total em `--cg-fs-lead`, peso 600 |

Ordem das linhas: Quando, Com quem, Como, Onde (só coworking e Em casa), Valor. Abaixo da lista, nesta ordem:

1. `app-cg-choice-group` com a legenda "O que você procura?" e as três opções de hoje, sem nada marcado (só ao marcar; ao
   remarcar entra o aviso `soft` com o efeito, `data-role="summary-effect"`).
2. O aviso do formato, se houver (`app-cg-note variant="info"`, `data-role="summary-notice"`). É o único aviso da folha.
3. Conversa avulsa: a frase do pagamento (`cg-meta`).

Rodapé: principal "Marcar conversa" (ou "Salvar novo horário"), `data-role="confirm-booking"`; texto "Escolher outro
horário" (fecha a folha e mantém o dia e o filtro). O erro de ação aparece em `cgSheetStatus`
(`data-role="summary-error"`). Se o horário foi tomado nesse meio tempo (AC-R27-41): a frase "Este horário acabou de ser
reservado por outra pessoa. Escolha outro horário.", a ação "Escolher outro horário" vira a principal e a lista por trás já
volta atualizada, com o formato e o dia mantidos.

### C.6 Tela de sucesso

`mode() === 'done'`. Sem cabeçalho de passo; a página fica parada (`cg-still`, sem a entrada em cascata).

```html
<section class="cg-done" aria-labelledby="conv-done-title">
  <span class="cg-done__mark" aria-hidden="true"><svg class="icon icon--xl"><use href="icons/sprite.svg#i-calendar-check" /></svg></span>
  <h1 class="cg-done__title" id="conv-done-title" tabindex="-1">Pedido de conversa enviado</h1>
  <p class="cg-done__what" data-role="confirmation">Quinta-feira, 27 de novembro, às 10:00, com Isabelle Ramos. On-line.</p>
  <p class="cg-done__next">O psicólogo confirma até 24 horas antes da conversa. Você pode acompanhar em Rotina.</p>
  <div class="cg-actions">
    <a class="btn btn--primary" href="/cuidador/rotina/agenda">Ver na agenda</a>
    <button type="button" class="cg-link-btn">Voltar para as minhas conversas</button>
  </div>
</section>
```

| Parte | Regras |
|---|---|
| `.cg-done` | `display: grid; justify-items: center; gap: 0.75rem; padding: 2rem 1rem; text-align: center; border-radius: var(--cg-radius-card); background: linear-gradient(180deg, var(--cg-ok-bg), rgb(255 255 255 / 0) 90%)` |
| `.cg-done__mark` | círculo de 4.5rem, `background: var(--cg-ok-icon); color: #ffffff`; entra com `cg-pop` |
| `.cg-done__title` | serifa, `--cg-fs-h1`, `--cg-heading`; recebe o foco |
| `.cg-done__what` | `--cg-fs-lead`, peso 600 |
| `.cg-done__next` | `--cg-text` |

"Voltar para as minhas conversas" leva a `mode('home')`, onde o cartão "Sua próxima conversa" já mostra o dia e a situação "A
confirmar". A faixa verde do alto da primeira tela (linhas 139 a 144) sai: a tela de sucesso a substitui. Sob os botões, o
aviso de emergência compacto continua.

### C.7 Teclado e leitor de tela

- A cada passo o foco vai ao `h1` do passo (`data-step-heading`, como hoje).
- Dia e horário são grupos de rádio nativos: Tab entra no grupo, setas trocam a opção. Nenhuma ficha avança sozinha: o
  avanço é sempre o botão "Continuar".
- Cada dia diz o dia da semana, a data e a quantidade de horários (AC-R27-40); cada horário diz a hora e o nome ("10:00,
  com Isabelle Ramos").
- A legenda dos horários traz o dia por extenso e é anunciada quando o dia muda.
- O voltar do aparelho desfaz um passo por vez (`HistoryLayersService`, como hoje) e fecha a folha de resumo.
- Na tela de sucesso o foco vai ao título; o leitor lê o título e, em seguida, o que foi pedido.

### C.8 Textos exatos

| Onde | Texto |
|---|---|
| Passo 1, título | Qual formato você prefere? |
| Passo 2, título | Escolha o dia e o horário |
| Passo 2 ao remarcar, título | Escolha o novo dia e o novo horário |
| Contador | Passo 1 de 2; Passo 2 de 2 (ao remarcar não há contador) |
| Seletor | Com quem (opcional); primeira opção: Qualquer pessoa da equipe |
| Legenda dos dias | Dia |
| Antes de escolher o dia | Escolha um dia para ver os horários. |
| Legenda dos horários | Horários de {dia da semana}, {dia} de {mês} |
| Períodos | Manhã, Tarde, Noite |
| Nome acessível do horário | {hora}, com {nome completo} |
| Botão do passo 2 | Continuar |
| Erro sem dia ou sem horário | Escolha um dia e um horário para continuar. |
| Erro sem endereço | Informe o endereço da conversa. |
| Título da folha | Confirme a conversa (ao remarcar: Confirme o novo horário) |
| Rótulos do resumo | Quando, Com quem, Como, Onde, Valor |
| Pergunta | O que você procura? (Psicoterapia; Orientação psicológica; Ainda não sei) |
| Erro sem resposta | Escolha uma das opções para continuar. |
| Botões da folha | Marcar conversa (ao remarcar: Salvar novo horário); Escolher outro horário |
| Horário tomado | Este horário acabou de ser reservado por outra pessoa. Escolha outro horário. |
| Sucesso, título | Pedido de conversa enviado (ao remarcar: Novo horário enviado) |
| Sucesso, próximo passo | O psicólogo confirma até 24 horas antes da conversa. Você pode acompanhar em Rotina. |
| Sucesso, botões | Ver na agenda; Voltar para as minhas conversas |

---

## D. Avaliação de serviço da rede

### D.1 Hoje

`src/app/features/caregiver-app/network/pages/orders.page.ts`, linhas 206 a 216 (o modo `evaluate` da folha) e
`ui/cg-rating-pair.component.ts` com `ui/cg-rating.component.ts`:

1. Duas fileiras de cinco círculos numerados, só com "Muito ruim" e "Muito bom" nas pontas e escondidos do leitor de tela
   (`aria-hidden`, linha 38 de `cg-rating.component.ts`). Quem escolhe 3 não sabe o que 3 quer dizer.
2. As perguntas são vagas ("Como foi o serviço?") e a segunda junta três coisas sem dizer que é uma nota só.
3. O botão "Enviar avaliação" fica desabilitado enquanto falta nota, com uma frase solta acima dele ("Falta escolher as duas
   notas", classe `.nx-missing`).
4. Não há agradecimento: a folha fecha e a lista muda.

O que o núcleo grava (`src/app/core/models/network.ts`, `ProviderEvaluation`, linhas 127 a 141): `technicalQuality` (inteiro
de 1 a 5), `punctualityCourtesy` (inteiro de 1 a 5), `comment` opcional, `score` (a média das duas) e `editableUntil` (7
dias). **Por isso a coleta continua com duas notas de 1 a 5 e não vira estrelas nem carinhas.** As estrelas de
`network/ui/stars.component.ts` continuam só como desenho ao lado da nota média do profissional.

### D.2 Desenho novo

Uma folha `md` de formulário, com três blocos numerados e o agradecimento no fim, na mesma folha. A folha diz o que está
sendo avaliado: o profissional, o que foi pedido e a data em que o serviço foi concluído (AC-R27-45). Nenhuma nota vem
marcada (marcar de antemão enviesa a coleta). Critérios do PM: AC-R27-44 a 55.

```
Avaliar o serviço                                   [ X ]
Ana Beatriz Moura. Serviço concluído em 24/11.

O que você pediu: sessões de fisioterapia em casa.

1. Como você avalia a qualidade do serviço?
   ( 1 ) ( 2 ) ( 3 ) ( 4 ) ( 5 )
   Muito ruim                 Muito bom
   Sua nota: 4, bom

2. Como você avalia a pontualidade e o atendimento?
   ( 1 ) ( 2 ) ( 3 ) ( 4 ) ( 5 )
   Muito ruim                 Muito bom
   Sua nota: ainda não escolhida

3. Deseja acrescentar um comentário? (opcional)
   [ campo de texto                              ]
   0 de 500 caracteres

A sua avaliação ajuda outras famílias. O profissional não vê o seu nome.
---------------------------------------------------------
[ Enviar avaliação ]        Cancelar
```

**Escala** (`app-cg-rating`, entrada nova `words`):

| Nota | Palavra |
|---|---|
| 1 | Muito ruim |
| 2 | Ruim |
| 3 | Regular |
| 4 | Bom |
| 5 | Muito bom |

| Parte | Classe | Regras |
|---|---|---|
| Bloco da pergunta | `fieldset.cg-rating` | `margin: 0; padding: 1rem 1.125rem 1.125rem; border: 0; border-radius: 1.25rem; background: var(--cg-surface-sunken)` |
| Pergunta | `legend.cg-rating__legend` | `--cg-fs-body`, peso 600, `--cg-text`; o número ("1.") faz parte do texto; `float: left; width: 100%` para ficar dentro da caixa |
| Notas | `.cg-rating__scores` | `display: grid; grid-template-columns: repeat(5, 3rem); justify-content: space-between; max-width: 19rem; margin-top: 0.75rem`. Em 360 px: 5 círculos de 48 px e 4 vãos de 13 px |
| Nota | `label.cg-rating__score` | círculo de 3rem; `background: var(--cg-surface)`; `box-shadow: inset 0 0 0 2px var(--cg-border-control)`; número em `--cg-fs-body`, peso 600, `--cg-heading` |
| Nota escolhida | `.is-selected` | `background: var(--cg-action); color: #ffffff` (7,28:1); cresce para `scale(1.08)` em 120 ms |
| Pontas | `.cg-rating__ends` | `display: flex; justify-content: space-between; max-width: 19rem; margin: 0.375rem 0 0`; `--cg-fs-small`, `--cg-text-soft`; continuam visíveis e deixam de ser `aria-hidden` (cada rádio já diz a palavra) |
| Eco da nota | `p.cg-rating__echo` | `margin: 0.5rem 0 0`; `--cg-fs-small`, peso 600; sem nota: `--cg-text-soft`; com nota: `--cg-acc-ink`; `aria-live="polite"` |

**Comentário**: `app-form-field` com `optional`, `textarea` de 3 linhas, `maxlength="500"`, dica "Não inclua dados de saúde
nem nomes de outras pessoas." e o contador "0 de 500 caracteres" (`cg-meta`, alinhado à direita, `aria-live="polite"` só a
partir de 450).

**Rodapé**: principal "Enviar avaliação" (ao corrigir: "Salvar correção"), texto "Cancelar". O botão fica sempre
habilitado. Sem uma das notas, o toque mostra o erro de campo dentro do bloco que falta e leva o foco à primeira nota desse
bloco (padrão F.2).

**Agradecimento**: depois de gravar, a mesma folha troca o corpo e vira leitura (`size="sm"`).

```html
<div class="cg-thanks" data-role="thanks">
  <span class="cg-thanks__mark" aria-hidden="true"><svg class="icon icon--xl"><use href="icons/sprite.svg#i-heart-handshake" /></svg></span>
  <h3 class="cg-thanks__title" tabindex="-1">Agradecemos a sua avaliação</h3>
  <p>Você avaliou com 4 a qualidade do serviço e com 5 a pontualidade e o atendimento.</p>
  <p class="cg-meta">Você pode corrigir a avaliação até 04/12.</p>
</div>
```

`.cg-thanks`: coluna centralizada, `gap: 0.75rem`, `padding: 1rem 0`; o emblema é um círculo de 4.5rem em `--cg-acc-strong`
com `--cg-acc-ink`; o título é serifado, `--cg-fs-h2`, e recebe o foco. Rodapé: secundário "Fechar". A faixa de resultado
no alto de Meus pedidos deixa de aparecer para a avaliação (o agradecimento a substitui); o pedido passa para "Anteriores"
com o selo "Avaliado".

### D.3 HTML de exemplo (uma pergunta)

```html
<fieldset class="cg-rating" id="rating-quality">
  <legend class="cg-rating__legend">1. Como você avalia a qualidade do serviço?</legend>
  <div class="cg-rating__scores">
    <label class="cg-rating__score"><input class="cg-rating__input" type="radio" name="quality" aria-label="1, muito ruim" /><span aria-hidden="true">1</span></label>
    <label class="cg-rating__score"><input class="cg-rating__input" type="radio" name="quality" aria-label="2, ruim" /><span aria-hidden="true">2</span></label>
    <label class="cg-rating__score"><input class="cg-rating__input" type="radio" name="quality" aria-label="3, regular" /><span aria-hidden="true">3</span></label>
    <label class="cg-rating__score is-selected"><input class="cg-rating__input" type="radio" name="quality" aria-label="4, bom" checked /><span aria-hidden="true">4</span></label>
    <label class="cg-rating__score"><input class="cg-rating__input" type="radio" name="quality" aria-label="5, muito bom" /><span aria-hidden="true">5</span></label>
  </div>
  <p class="cg-rating__ends"><span>Muito ruim</span><span>Muito bom</span></p>
  <p class="cg-rating__echo" aria-live="polite">Sua nota: 4, bom</p>
</fieldset>
```

### D.4 Teclado e leitor de tela

- Cada pergunta é um grupo de rádio nativo: Tab entra, setas trocam a nota, o leitor diz "4, bom, botão de opção, 4 de 5".
- O eco "Sua nota: 4, bom" é região viva educada: confirma a escolha para quem não vê o círculo cheio.
- Erro: a frase entra dentro do `fieldset`, ligada por `aria-describedby`, e o foco vai à primeira nota do grupo.
- No agradecimento o foco vai ao título.

### D.5 Textos exatos

| Onde | Texto |
|---|---|
| Título | Avaliar o serviço (ao corrigir: Corrigir a minha avaliação) |
| Frase de apoio | {Profissional}. Serviço concluído em {data}. |
| Primeira linha do corpo | O que você pediu: {texto do pedido} |
| Pergunta 1 | 1. Como você avalia a qualidade do serviço? |
| Pergunta 2 | 2. Como você avalia a pontualidade e o atendimento? |
| Pontas | Muito ruim; Muito bom |
| Eco sem nota | Sua nota: ainda não escolhida |
| Eco com nota | Sua nota: {n}, {palavra em minúsculas} |
| Comentário | 3. Deseja acrescentar um comentário? (opcional) |
| Dica do comentário | Não inclua dados de saúde nem nomes de outras pessoas. |
| Contador | {n} de 500 caracteres |
| Privacidade | A sua avaliação ajuda outras famílias. O profissional não vê o seu nome. |
| Erro na pergunta 1 | Escolha uma nota de 1 a 5 para a qualidade do serviço. |
| Erro na pergunta 2 | Escolha uma nota de 1 a 5 para a pontualidade e o atendimento. |
| Botões | Enviar avaliação; Salvar correção; Cancelar |
| Agradecimento | Agradecemos a sua avaliação |
| Resumo | Você avaliou com {a} a qualidade do serviço e com {b} a pontualidade e o atendimento. |
| Prazo | Você pode corrigir a avaliação até {dd/mm}. |
| Convite em Hoje | Avalie o atendimento de {profissional} (botão: Avaliar) |
| Grupo em Meus pedidos | Aguardando a sua avaliação |
| Selo do pedido | Concluído: aguardando a sua avaliação |

---

## E. Selo "Profissional bem avaliado"

### E.1 Hoje

Não existe. O que há é a etiqueta "Em destaque" (zona de excelência, RN-REDE-19), com dois desenhos diferentes: `app-badge
variant="success" icon="award"` (verde) na busca (`network/pages/search.page.ts`, linha 208) e `app-cg-seal
tone="gold" icon="award"` (dourado) na página do profissional (`network/pages/provider.page.ts`, linha 86). A nota
aparece como "Nota 4,8 (12 avaliações)" com cinco estrelas decorativas.

### E.2 Regra de exibição (do líder e do PM)

Prestador ativo, com 5 avaliações ou mais e média de 4,50 ou mais (AC-R27-56). A conta é do núcleo: o campo `wellRated`
entra em `ProviderPublicView` (`src/app/core/network/caregiver-network.service.ts`) e a tela só lê. O selo é calculado com
as mesmas avaliações que formam a nota mostrada, então os dois nunca se contradizem.

Decisão do PM (AC-R27-61): o selo **substitui** o "Em destaque" no aplicativo do cuidador. O texto "Em destaque" deixa de
aparecer em qualquer tela do cuidador (na equipe continua). A ordem da busca continua "com selo primeiro, depois ordem
alfabética" (AC-R27-62).

### E.3 Desenho

`app-cg-seal` com o tom dourado e o ícone `award` (a medalha com fita: reconhecimento dado por outras pessoas). Texto e
ícone, nunca só cor (AC-R27-60).

| Parte | Regras |
|---|---|
| Fundo | `var(--nx-gold-100)` `#f5eacb` |
| Texto | `var(--cg-seal-gold-fg)` (`--nx-gold-900`, `#4a380a`): **9,41:1** sobre o fundo (hoje `--nx-gold-800`, 6,09:1) |
| Ícone | `award`, tamanho `sm`, `color: var(--nx-gold-800)`: 6,09:1 sobre o fundo (pede 3:1) |
| Fio | `box-shadow: inset 0 0 0 1px var(--nx-gold-300)` (decorativo) |
| Forma | pílula; `min-height: 1.75rem`; `padding: 0.125rem 0.75rem`; `gap: 0.375rem` |
| Letra | `--cg-fs-caption` (14 px), peso 600, uma linha (`white-space: nowrap`); com a letra Bem grande em 320 px pode quebrar em duas (`white-space: normal`) |
| Variante grande | `.cg-seal--lg`: `min-height: 2.25rem`, `padding: 0.25rem 1rem`, `--cg-fs-small`; só na página do profissional |
| Marcação | `data-role="well-rated"` |

```html
<span class="cg-seal cg-seal--gold" data-role="well-rated">
  <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-award" /></svg>
  <span>Profissional bem avaliado</span>
</span>
```

- O dourado fica exclusivo deste selo dentro da Rede. "Atende em casa" continua, sempre depois dele, como `app-cg-seal
  tone="care" icon="house"` (na busca hoje é `app-badge`; passa a ser o selo do kit).
- Quem não tem o selo não ganha nada no lugar: nenhum texto "sem selo", nenhuma marca cinza (risco apontado pelo PM).
- Nenhum texto diz "recomendado" nem "melhor" (AC-R27-64).

**Proposta de variação, para o líder decidir.** Dois dos sete que levam o selo são empresas (uma clínica e uma farmácia),
e "Profissional bem avaliado" soa estranho nelas. O padrão desta especificação é o texto literal do dono para todos. Se o
líder aprovar, as categorias `clinic`, `pharmacy` e `home_care` usam "Parceiro bem avaliado", com o mesmo desenho.

### E.4 Onde entra

| Lugar | Arquivo | Posição |
|---|---|---|
| Resultado da busca | `network/pages/search.page.ts`, cartão `.nx-result` | primeira etiqueta de `p.cg-tags`, logo abaixo de "Fisioterapia · Uberlândia" e acima da linha da nota |
| Página do profissional | `network/pages/provider.page.ts`, dentro do herói | primeira etiqueta de `p.cg-tags`, na variante grande, **logo acima da linha da nota** ("Nota 4,8 (12 avaliações)"), que é o fato que sustenta o selo (AC-R27-64) |
| Comparação | `network/pages/search.page.ts`, folha "Comparação de profissionais" | uma marca junto do nome (AC-R27-59): no alto da folha entra a lista `ul.nx-compare-who`, com o avatar, o nome e, para quem tem, o selo. A tabela continua só com o que muda. Não há linha "Selo" nem célula "Sem selo" |
| Meus pedidos, Hoje, Cartão | | não entra (o selo ajuda a escolher, não a acompanhar) |

A lista do alto da comparação:

```html
<ul class="nx-compare-who">
  <li>
    <span class="cg-avatar" aria-hidden="true">AM</span>
    <span class="nx-compare-who__name">Ana Beatriz Moura</span>
    <span class="cg-seal cg-seal--gold" data-role="well-rated">
      <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-award" /></svg>
      <span>Profissional bem avaliado</span>
    </span>
  </li>
  <li>
    <span class="cg-avatar" aria-hidden="true">CS</span>
    <span class="nx-compare-who__name">Carlos Souza</span>
  </li>
</ul>
```

`ul.nx-compare-who`: `display: grid; gap: 0.5rem; margin: 0; padding: 0; list-style: none`; cada item em linha
(`display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem`); o avatar é o `app-cg-provider-avatar` de
tamanho `md`; o nome em peso 600. No celular, onde a tabela vira blocos e o cabeçalho some, esta lista é o que mostra quem
está sendo comparado.

Explicação, só na página do profissional, em `cg-meta`, logo abaixo da nota: "Selo dado a quem tem nota média de 4,5 ou
mais, em pelo menos 5 avaliações de famílias atendidas."

### E.5 Leitor de tela

O selo é texto comum dentro do cartão: o leitor lê "Profissional bem avaliado" na ordem. O ícone é decorativo. No cartão da
busca, o nome acessível do link continua sendo só o nome do profissional (o selo não entra no link). Na comparação, o selo
é lido logo depois do nome.

---

## F. Mensagens de erro

### F.1 Hoje

1. **Sete jeitos diferentes de mostrar um erro**: `.field__error` do design system (`src/styles/components/_forms.scss`,
   linhas 26 a 36); `.profile-error` (`start/pages/profile.page.ts`, linha 268); `.start-error`
   (`start/pages/start.page.ts`, linhas 376, 405 e 564); `.nx-missing` (`network/pages/orders.page.ts`, linha 214);
   `.family-reason` (`family/pages/family.page.ts`); `.priv__hint` (`privacy/pages/privacy.page.ts`); e `app-cg-note
   variant="error"` usado tanto para erro de campo quanto para falha de sistema.
2. **O erro de campo é uma linha fina**: ícone de 1rem e texto de peso 500 soltos sob o campo, e o campo com borda de 2 px
   mais uma sombra de 1 px da mesma cor (três linhas vermelhas juntas).
3. **O resumo** (`shared/ui/forms/error-summary.component.ts`, versão `short`) diz "Há 2 pontos para corrigir" e "Eles estão
   marcados abaixo, junto de cada campo.": não diz o que fazer e não leva a lugar nenhum.
4. **Redação irregular**: "Informe um dia que existe.", "Tente de novo; se continuar, fale com a gente.", "Falta escolher as
   duas notas".
5. **Botões desabilitados** em vez de erro: "Enviar avaliação" (`orders.page.ts`, linha 247), "Pedir eliminação"
   (`privacy.page.ts`), "Copiar texto" (`family.page.ts`). A pessoa toca e nada acontece.

Contraste de hoje (seção J): `--cg-error-fg` sobre `--cg-error-bg` 9,38:1 e sobre branco 10,58:1. A cor não é o problema; a
forma e o texto são.

### F.2 Erro de campo

Um bloco só, sempre **logo abaixo do campo ou do grupo**, com a mesma classe em todo o aplicativo (`.field__error`,
redesenhada dentro de `.cg-app`). As classes locais do item 1 deixam de existir.

```html
<div class="field field--error">
  <label class="field__label" for="apt-when">Quando</label>
  <span class="field__hint" id="apt-when-hint">Informe o dia e a hora.</span>
  <input class="input" id="apt-when" type="datetime-local" aria-invalid="true" aria-describedby="apt-when-hint apt-when-error" />
  <p class="field__error" id="apt-when-error">
    <svg class="icon" aria-hidden="true"><use href="icons/sprite.svg#i-circle-alert" /></svg>
    <span><span class="sr-only">Erro: </span>Este dia e esta hora já passaram. Escolha um horário a partir de agora.</span>
  </p>
</div>
```

| Parte | Regras |
|---|---|
| Bloco | `.cg-app .field__error`: `display: flex; align-items: flex-start; gap: 0.5rem; margin: 0.5rem 0 0; padding: 0.625rem 0.875rem; border-radius: 0.75rem; background: var(--cg-error-bg)` |
| Texto | `color: var(--cg-error-fg)` (9,38:1); `--cg-fs-small` (16 px); peso 600; `line-height: 1.4` |
| Ícone | `circle-alert`, 1.25rem, `color: var(--cg-error-icon)` (5,83:1), `margin-top: 0.0625rem` |
| Campo | `border-color: var(--cg-error-icon)`, 2 px (a largura que o campo já tem), **sem a sombra extra** |
| Grupo (rádios, caixas, notas, ícones) | o bloco de erro é o último filho do `fieldset`; o grupo recebe `aria-describedby` |
| Caixa de marcação única | o bloco fica logo abaixo da caixa (Li e aceito, Entendi o que será eliminado) |

Quando aparece: ao sair do campo que ficou errado e, depois de tentar enviar, em todos os campos errados. Some assim que o
valor fica certo. O que foi digitado nunca é apagado.

### F.3 Resumo no alto do formulário

Só com **dois erros ou mais** (com um só, não há resumo). Tem ícone, título com a quantidade e a lista dos erros, cada um
com **a mesma frase do campo** e um link que leva a ele (AC-R27-160). A versão `short` de hoje, que escondia a lista,
deixa de ser usada no aplicativo do cuidador.

```html
<div class="error-summary" role="alert">
  <svg class="icon icon--lg" aria-hidden="true"><use href="icons/sprite.svg#i-circle-alert" /></svg>
  <div class="error-summary__body">
    <h2 class="error-summary__title">Confira 2 campos antes de salvar</h2>
    <ul class="error-summary__list">
      <li><a href="#med-name">Informe o nome do remédio.</a></li>
      <li><a href="#med-times">Escolha pelo menos um horário para o remédio.</a></li>
    </ul>
  </div>
</div>
```

| Parte | Regras |
|---|---|
| Caixa | `.cg-app .error-summary`: `display: flex; gap: 0.75rem; align-items: flex-start; padding: 1rem 1.125rem; border: 0; border-radius: var(--cg-radius-control); background: var(--cg-error-bg); box-shadow: inset 0 0 0 1px var(--cg-error-border)`. Sem bloco vermelho cheio: a tela continua calma |
| Ícone | `circle-alert`, tamanho `lg`, `--cg-error-icon` |
| Título | `h2` sans, `--cg-fs-body`, peso 600, `--cg-error-fg`, `margin: 0` |
| Lista | `margin: 0.5rem 0 0; padding-left: 1.25rem; display: grid; gap: 0.25rem`; `--cg-fs-small` |
| Link | `color: var(--cg-error-fg)`, sublinhado de 2 px, alvo de 3rem de altura (`display: inline-flex; align-items: center; min-height: var(--cg-target)`); leva o foco ao campo |

O verbo do título acompanha o botão do formulário ("antes de salvar", "antes de enviar", "antes de continuar"). No
componente compartilhado (`shared/ui/forms/error-summary.component.ts`) isso é uma entrada nova (`action`); o texto de hoje
("Há 2 pontos para corrigir") continua sendo o padrão da equipe, que não muda de aparência (AC-R27-166).

**Foco ao tentar enviar** (AC-R27-160): o foco vai **ao primeiro campo com problema**, com um erro ou com vários. Com
vários, o resumo aparece no alto e é anunciado por ser `role="alert"`, sem roubar o foco. O item some do resumo quando o
campo é corrigido (como hoje).

### F.4 Erro de ação (falha ao salvar, horário tomado, sem conexão)

Não é culpa de um campo. Aparece **junto do botão que falhou**, nunca no alto da página e nunca só em aviso rápido.

- Dentro de folha: no espaço `cgSheetStatus`, logo acima do rodapé (fica visível mesmo com o corpo rolado).
- Em página: logo acima da barra de ação ou do botão.
- Aviso rápido (`ToastService`, tom `danger`, 8 s): só quando não há botão por perto (a marcação da dose, o humor do dia).

```html
<div class="cg-note cg-note--error cg-note--compact" role="alert">
  <svg class="icon icon--lg cg-note__icon" aria-hidden="true"><use href="icons/sprite.svg#i-circle-alert" /></svg>
  <div class="cg-note__body">
    <p class="cg-note__title">Não foi possível salvar</p>
    <div class="cg-note__text">Nada foi perdido. Tente novamente. Se o problema continuar, fale conosco.</div>
    <div class="cg-note__actions"><button type="button" class="cg-link-btn">Fale conosco</button></div>
  </div>
</div>
```

| Parte | Regras |
|---|---|
| Variante compacta | `.cg-note--compact`: `padding: 0.75rem 1rem; border-radius: 1rem` (o aviso comum tem 1.5rem de raio e 1rem 1.25rem de recuo) |
| Ícone | sempre `circle-alert` no erro (hoje o `app-cg-note variant="error"` aceita qualquer ícone) |
| Título | a primeira frase, em peso 600: o que houve |
| Texto | o que fazer; `--cg-error-fg` |
| Link dentro do aviso | `color: var(--cg-error-fg)` (o azul sobre o rosado tem 6,46:1, mas mistura duas cores de aviso) |
| Foco | fica no botão que a pessoa tocou; `role="alert"` anuncia |

### F.5 Botão nunca desabilitado sem motivo à vista

Regra do GOV.UK: botão desabilitado não explica nada e tem contraste baixo. No aplicativo do cuidador o botão principal de
um formulário fica **sempre habilitado**; o toque sem os dados mostra o erro de campo e leva o foco a ele. Vale para
"Enviar avaliação", "Solicitar eliminação", "Copiar texto" (Família), "Entrar no grupo" e "Continuar" (marcar conversa). O
único desabilitado que sobra é o botão durante o envio (`aria-busy`), com o texto "Salvando".

### F.6 Redação padrão e catálogo de erros

Fórmula: **o que houve** (uma frase, sem "inválido", sem "erro", sem código, sem palavra em inglês, sem caixa alta, sem
culpar a pessoa) e **como resolver** (uma frase, verbo no imperativo cortês, com exemplo quando ajuda). No campo vazio, a
segunda frase basta ("Informe ..."). "Novamente" no lugar de "de novo"; "fale conosco" no lugar de "fale com a gente".

**A frase única de falha de sistema** (AC-R27-161), definida uma vez em `state/copy-feedback.ts` como função
(`failureText(ação)`) e usada por todas as telas:

> Não foi possível {ação}. Tente novamente. Se o problema continuar, fale conosco.

Ações em uso: salvar, registrar, enviar, copiar, marcar a conversa, alterar o plano, registrar o pedido, retirar o pedido,
baixar o arquivo. Nenhuma tela mostra a mensagem crua de uma exceção desconhecida: o `catch` que hoje repassa
`error.message` de qualquer `Error` (`my-wellbeing/state/wellbeing-view.service.ts`, linha 200) passa a usar a frase única.
Ela substitui a constante `SAVE_FAILED`, hoje repetida em `routine/pages/agenda.page.ts` (linha 78),
`routine/pages/medications.page.ts` (linha 40), `start/pages/profile.page.ts` (linha 36), `start/pages/start.page.ts`
(linha 98), `today/pages/today.page.ts` (linha 373) e `today/state/today-view.service.ts` (linha 189).

**Catálogo** (AC-R27-165). Toda frase de erro que chega ao cuidador, inclusive as devolvidas pelo núcleo. Caminhos
relativos a `src/app/features/caregiver-app/`, salvo quando começam por `core/` ou `shared/` (aí são relativos a
`src/app/`). "igual" quer dizer que a frase já segue a fórmula.

Rotina: agenda

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 1 | `routine/pages/agenda.page.ts` | nome vazio | Informe o que é o compromisso. | Informe o nome do compromisso. |
| 2 | `routine/pages/agenda.page.ts` | nenhum tipo escolhido | Escolha o tipo do compromisso. | sai (sempre há uma opção escolhida, AC-R27-143) |
| 3 | `routine/pages/agenda.page.ts` | "Quando" vazio | Informe o dia do compromisso. e Informe a hora do compromisso. | Informe o dia e a hora do compromisso. |
| 4 | `routine/pages/agenda.page.ts` | data que não existe ou hora mal escrita | Informe um dia que existe. e Informe uma hora no formato 14:00. | Esta data não existe. Confira o dia, o mês e a hora. |
| 5 | `routine/pages/agenda.page.ts` | dia ou hora no passado | Escolha um dia de hoje em diante. e Escolha uma hora que ainda não passou. | Este dia e esta hora já passaram. Escolha um horário a partir de agora. |
| 6 | `core/rules/text-limits.ts` | texto longo demais (nome, local, mensagem, comentário) | Escreva até {n} caracteres. | O texto passou do limite. Escreva até {n} caracteres. |
| 7 | `core/rules/text-limits.ts` | data que não existe (nascimento) | Escolha uma data que exista. | Esta data não existe. Confira o dia e o mês. |
| 8 | `routine/state/agenda.service.ts` | falha ao gravar | Não foi possível salvar o compromisso. | a frase única (ação: salvar) |

Rotina: remédios

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 9 | `routine/pages/medications.page.ts` | nome vazio | Informe o nome do remédio. | igual |
| 10 | `routine/pages/medications.page.ts` | nenhum horário | Escolha pelo menos um horário. | Escolha pelo menos um horário para o remédio. |
| 11 | `routine/pages/medications.page.ts`, `routine/state/medication.service.ts` | hora mal escrita | Informe uma hora no formato 08:00. | Informe a hora com quatro números, por exemplo 08:00. |
| 12 | `routine/pages/medications.page.ts` | hora da administração vazia | Informe a hora em que você deu. | Informe a hora em que o remédio foi administrado. |
| 13 | `routine/state/medication.service.ts` | hora da administração no futuro | Escolha uma hora que já passou. | Esta hora ainda não chegou. Informe a hora em que o remédio foi administrado. |
| 14 | `routine/state/medication.service.ts` | falha ao gravar | Não foi possível salvar o remédio. | a frase única (ação: salvar) |
| 15 | `core/care/dose-check.service.ts` | o remédio saiu da lista do dia | Este remédio não está na lista de agora. | Este remédio não está mais na lista de hoje. Confira os remédios em Rotina. |
| 16 | `core/care/dose-check.service.ts` | horário fora do cadastro | Este horário não faz parte dos horários do remédio. | Este horário não está cadastrado para o remédio. Confira os horários em Rotina. |
| 17 | `core/care/dose-check.service.ts` | dia futuro | Só dá para marcar o remédio de hoje ou de um dia que já passou. | Só é possível registrar o remédio de hoje ou de um dia anterior. |
| 18 | `state/storage-status.service.ts` | o navegador não guardou (tom de atenção, AC-R27-20) | Anotado às {hora}, mas não foi guardado: o navegador está sem espaço. Ao recarregar, esta marca some. | Registrado às {hora}, mas não foi possível guardar: o navegador está sem espaço. Ao recarregar a página, este registro será perdido. |

Hoje e Como estou

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 19 | `core/care/wellbeing-check.service.ts` | humor sem a autorização de saúde | Para anotar como você está, precisamos da sua autorização de dados de saúde. | Para registrar como você está, é necessária a sua autorização de dados de saúde. Você pode autorizar em Privacidade. |
| 20 | `my-wellbeing/state/wellbeing-view.service.ts` | falha ao gravar o humor | Não foi possível anotar agora. | a frase única (ação: registrar) |
| 21 | `my-wellbeing/state/wellbeing-copy.ts` | pedido de revisão vazio | Conte em uma frase o que você quer que a equipe reveja. | Descreva, em uma frase, o que você deseja que a equipe reveja. |
| 22 | `my-wellbeing/state/wellbeing-copy.ts` | falha ao enviar a revisão | Não foi possível enviar. Seu texto continua aqui. Tente de novo. | Não foi possível enviar. O seu texto foi mantido. Tente novamente. |
| 23 | `my-wellbeing/pages/my-wellbeing.page.ts`, `my-wellbeing/state/wellbeing-view.service.ts` | período não escolhido | Escolha o período em que a equipe pode falar com você. | igual |
| 24 | `my-wellbeing/pages/my-wellbeing.page.ts` | falha ao autorizar de novo | Não foi possível registrar. Tente de novo; se continuar, fale com a gente. | a frase única (ação: registrar) |

Conversar com um psicólogo

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 25 | `care/pages/psychologist.page.ts` | passo 2 sem dia ou sem horário | (não existe) | Escolha um dia e um horário para continuar. |
| 26 | `care/pages/psychologist.page.ts`, `care/state/conversations.service.ts` | endereço vazio (Em casa) | Informe o endereço da conversa. | igual |
| 27 | `care/pages/psychologist.page.ts`, `care/state/conversations.service.ts` | "O que você procura?" sem resposta | Escolha uma das opções para continuar. | igual |
| 28 | `care/state/conversations.service.ts` | formato não escolhido | Escolha como você prefere a conversa. | Escolha o formato da conversa. |
| 29 | `care/state/care-labels.ts` | horário tomado por outra pessoa | Esse horário acabou de ser reservado. Escolha outro. | Este horário acabou de ser reservado por outra pessoa. Escolha outro horário. |
| 30 | `care/state/conversations.service.ts` | horário que já passou | Esse horário já passou. Escolha outro. | Este horário já passou. Escolha outro horário. |
| 31 | `care/state/conversations.service.ts` | remarcar para o mesmo horário | Escolha um horário diferente do atual. | igual |
| 32 | `care/state/conversations.service.ts` | horário indisponível | Esse horário não está disponível. Escolha outro. | Este horário não está mais disponível. Escolha outro horário. |
| 33 | `care/state/conversations.service.ts` | sem sala no horário | Não há sala disponível nesse horário. Escolha outro formato ou fale com a gente. | Não há sala disponível neste horário. Escolha outro horário ou outro formato. |
| 34 | `care/state/conversations.service.ts` | o plano mudou e não inclui a conversa | O seu plano não inclui as conversas com o psicólogo. Veja o que ele inclui em Meu plano. | O seu plano atual não inclui esta conversa. Consulte o que ele inclui em Meu plano. |
| 35 | `care/state/conversations.service.ts` | conversa não encontrada | Não encontramos esta conversa. | Esta conversa não foi encontrada. Atualize a tela e tente novamente. |
| 36 | `care/state/conversations.service.ts` | falha ao gravar | Não foi possível marcar a conversa. Tente de novo; se continuar, fale com a gente. | a frase única (ação: marcar a conversa) |

Encontros

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 37 | `core/groups/caregiver-activities.service.ts` | encontro não encontrado | Não encontramos este encontro. | Este encontro não foi encontrado. |
| 38 | `core/groups/caregiver-activities.service.ts` | já inscrito | Você já está neste encontro. | Você já participa deste encontro. |
| 39 | `core/groups/caregiver-activities.service.ts` | inscrições encerradas | Este encontro já começou. As inscrições estão encerradas. | igual |
| 40 | `core/groups/caregiver-activities.service.ts` | contrato de sigilo sem a caixa | Marque que você leu o contrato de sigilo para entrar. | Marque a caixa para confirmar que você leu o contrato de sigilo. |
| 41 | `core/groups/caregiver-activities.service.ts` | inscrição não encontrada | Não encontramos esta inscrição. | Esta inscrição não foi encontrada. |
| 42 | `core/groups/caregiver-activities.service.ts` | já saiu | Você já não está neste encontro. | Você não participa mais deste encontro. |

Rede

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 43 | `core/network/caregiver-network.service.ts` | pedido sem sessão | Entre no aplicativo para pedir um serviço. | Entre no aplicativo para solicitar um serviço. |
| 44 | `core/network/caregiver-network.service.ts` | profissional não encontrado | Não encontramos este profissional. | Este profissional não foi encontrado. |
| 45 | `core/network/caregiver-network.service.ts`, `network/pages/provider.page.ts` | profissional sem pedido pelo aplicativo | No momento não é possível pedir este profissional pelo app. A equipe pode ajudar. | No momento, não é possível solicitar este profissional pelo aplicativo. A nossa equipe pode ajudar. |
| 46 | `core/network/caregiver-network.service.ts` | necessidade vazia | Conte em uma frase o que você precisa. | Descreva, em uma frase, o que você precisa. |
| 47 | `core/network/caregiver-network.service.ts` | local não escolhido | Escolha onde você quer ser atendido. | Escolha onde será o atendimento. |
| 48 | `core/network/caregiver-network.service.ts` | profissional não atende em casa | Este profissional não atende em casa. Escolha o atendimento no local do profissional. | igual |
| 49 | `core/network/caregiver-network.service.ts` | pedido repetido | Você já tem um pedido em andamento com este profissional. | igual |
| 50 | `core/network/caregiver-network.service.ts` | pedido não encontrado | Não encontramos este pedido. | Este pedido não foi encontrado. |
| 51 | `core/network/caregiver-network.service.ts` | pedido que não pode mais ser cancelado | Este pedido não pode mais ser cancelado. | igual |
| 52 | `core/network/caregiver-network.service.ts` | serviço não encontrado | Não encontramos este serviço. | Este serviço não foi encontrado. |
| 53 | `core/network/caregiver-network.service.ts`, `ui/cg-rating-pair.component.ts` | falta a primeira nota | Escolha a nota do serviço. e Falta escolher a nota do serviço | Escolha uma nota de 1 a 5 para a qualidade do serviço. |
| 54 | `core/network/caregiver-network.service.ts`, `ui/cg-rating-pair.component.ts` | falta a segunda nota | Escolha a nota da pontualidade e do atendimento. e Falta escolher a nota da pontualidade e do atendimento | Escolha uma nota de 1 a 5 para a pontualidade e o atendimento. |
| 55 | `ui/cg-rating-pair.component.ts` | faltam as duas notas | Falta escolher as duas notas | sai (cada pergunta mostra a sua frase, linhas 53 e 54) |
| 56 | `core/network/caregiver-network.service.ts` | serviço já avaliado | Este serviço já foi avaliado. Você pode corrigir a avaliação em até 7 dias. | igual |
| 57 | `core/network/caregiver-network.service.ts` | serviço ainda não concluído | Só dá para avaliar um serviço concluído. | Só é possível avaliar um serviço concluído. |
| 58 | `core/network/caregiver-network.service.ts` | avaliação não encontrada | Não encontramos esta avaliação. | Esta avaliação não foi encontrada. |
| 59 | `core/network/caregiver-network.service.ts` | passou dos 7 dias | Prazo de correção encerrado. | igual |

Plano, privacidade e família

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 60 | `plan/state/caregiver-plan.service.ts` | aviso não marcado | Marque que você leu o aviso para continuar. | Marque a caixa para confirmar que você leu o aviso. |
| 61 | `plan/state/plan-copy.ts` | falha ao mudar o plano | Não foi possível mudar o plano. Nada foi alterado. Tente de novo; se continuar, fale com a gente. | Não foi possível alterar o plano. Nada foi modificado. Tente novamente. Se o problema continuar, fale conosco. |
| 62 | `privacy/pages/privacy.page.ts` | eliminação sem a caixa | Marque a caixa para poder pedir. | Marque a caixa para confirmar que você entendeu o que será eliminado. |
| 63 | `privacy/state/privacy.service.ts` | pedido que não pode mais ser retirado | Este pedido não pode mais ser retirado. | igual |
| 64 | `privacy/state/privacy-copy.ts`, `privacy/state/privacy.service.ts` | falha ao registrar ou retirar um pedido | Não foi possível registrar o pedido. Tente de novo; se continuar, fale com a gente. (e as variações "retirar o pedido" e "registrar") | a frase única (ações: registrar o pedido, retirar o pedido, registrar) |
| 65 | `privacy/pages/privacy.page.ts` | falha ao baixar | Não foi possível baixar o arquivo. Tente de novo. | a frase única (ação: baixar o arquivo) |
| 66 | `family/pages/family.page.ts` | nenhum item escolhido | Escolha pelo menos um item. | Escolha pelo menos um item para montar o texto. |
| 67 | `family/state/family-share.service.ts` | sem a autorização | Para compartilhar, precisamos da sua autorização. | Para compartilhar, é necessária a sua autorização. |
| 68 | `state/copy-feedback.ts` | o navegador negou a cópia | Não foi possível copiar. Segure sobre o número e escolha Copiar. (também e-mail e texto) | Não foi possível copiar. Mantenha o dedo sobre o número e escolha Copiar. |

Cadastro, perfil e entrada

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 69 | `shared/ui/forms/form-errors.ts` | campo obrigatório vazio | Informe {o campo}. | igual (compartilhada com a equipe) |
| 70 | `shared/ui/forms/form-errors.ts` | nome curto ou longo | O nome deve ter de 3 a 120 caracteres. | igual (compartilhada com a equipe) |
| 71 | `shared/ui/forms/form-errors.ts` | CPF real | Parece um CPF real. Use um CPF fictício. | igual |
| 72 | `shared/ui/forms/form-errors.ts`, `start/state/profile.service.ts` | e-mail fora do domínio de exemplo | Use um e-mail que termine em @exemplo.com.br. | igual |
| 73 | `start/state/start-fields.ts`, `start/pages/profile.page.ts`, `start/pages/start.page.ts`, `start/state/profile.service.ts` | telefone mal escrito | O telefone deve ter o formato (34) 90000-0000. | Informe o telefone com o DDD, por exemplo (34) 90000-0000. |
| 74 | `start/pages/profile.page.ts`, `start/pages/start.page.ts`, `start/state/profile.service.ts` | WhatsApp vazio | Informe o número do WhatsApp. | igual |
| 75 | `start/state/start-fields.ts` | menor de 18 anos | Você precisa ter 18 anos ou mais. | Para criar a conta, é necessário ter 18 anos ou mais. |
| 76 | `start/state/start-fields.ts`, `start/state/profile.service.ts`, `core/care/caregiver-registration.service.ts` | nascimento no futuro | A data de nascimento não pode ser no futuro. (e a variação "dela") | Esta data ainda não chegou. Confira o ano de nascimento. |
| 77 | `start/pages/profile.page.ts`, `start/pages/start.page.ts` | parentesco não escolhido | Escolha quem é essa pessoa para você. | igual |
| 78 | `start/pages/profile.page.ts`, `start/pages/start.page.ts` | rotina não escolhida | Escolha como está a rotina dela. | Escolha como está a rotina da pessoa. |
| 79 | `start/pages/profile.page.ts`, `start/pages/start.page.ts` | canal não escolhido | Escolha como você prefere que a gente fale com você. | Escolha como você prefere receber o nosso contato. |
| 80 | `start/state/profile.service.ts` | horas fora do intervalo | As horas por dia devem ser de 0 a 24. | Informe um número de horas de 0 a 24. |
| 81 | `start/state/profile.service.ts` | nome, cidade ou nome da pessoa vazios | Informe o nome completo. Informe a cidade. Informe o nome da pessoa. | iguais |
| 82 | `start/state/profile.service.ts` | cadastro da pessoa idosa não encontrado | Não encontramos a pessoa que você cuida. | O cadastro da pessoa que você cuida não foi encontrado. Fale conosco. |
| 83 | `start/pages/start.page.ts`, `core/care/caregiver-registration.service.ts` | CPF repetido | Já existe uma conta com este CPF fictício. Gere outro. e Já existe um cuidador com este CPF fictício. | Já existe uma conta com este CPF fictício. Gere outro. (as duas iguais) |
| 84 | `start/pages/start.page.ts` | aviso não marcado no cadastro | Marque que você leu o aviso para criar a conta. | Marque a caixa para confirmar que você leu o aviso. |
| 85 | `core/care/caregiver-registration.service.ts` | cadastro com sessão aberta | Saia da sua conta para criar outro cadastro. | igual |
| 86 | `core/auth/caregiver-access.ts` | cadastro que não existe neste navegador | Não encontramos este cadastro neste navegador. | Este cadastro não foi encontrado neste navegador. |
| 87 | `core/auth/caregiver-access.ts` | cadastro encerrado, anonimizado ou eliminado | Este cadastro foi encerrado e não pode mais entrar no aplicativo. (e as duas variações) | iguais |
| 88 | `core/auth/caregiver-ownership.ts` | registro de outra conta | Não encontramos este registro na sua conta. | Este registro não foi encontrado na sua conta. |

Falar com a Nexus e assistente

| N | Arquivo | Situação | Hoje | Novo |
|---|---|---|---|---|
| 89 | `core/care/caregiver-messages.service.ts` | mensagem em branco | Escreva a sua mensagem para enviar. | Escreva a sua mensagem antes de enviar. |
| 90 | `core/care/caregiver-messages.service.ts` | falha ao enviar | Não foi possível enviar. Sua mensagem continua aqui. Tente de novo. | Não foi possível enviar. A sua mensagem foi mantida. Tente novamente. |
| 91 | `help/pages/assistant.page.ts` (novo) | o provedor não respondeu | (não existe) | Não foi possível responder agora. Tente novamente. Para falar com a nossa equipe, use Fale conosco. |

### F.7 Teclado e leitor de tela

- Ao tentar enviar com erro, o foco vai ao primeiro campo com problema; o leitor lê o rótulo, a dica e "Erro: ..." (o
  `aria-describedby` junta os três). O campo fica com `aria-invalid="true"` (AC-R27-156).
- Com dois erros ou mais, o resumo (`role="alert"`) é anunciado sem receber o foco; cada item é um link para o campo.
- Erro de ação: o foco fica no botão; o aviso com `role="alert"` é lido na hora.
- O prefixo "Erro: " existe só para o leitor de tela (`sr-only`); quem enxerga tem o ícone e a caixa.
- O texto de erro tem 16 px no tamanho normal e cresce com a letra (AC-R27-159).

---

## G. Compromisso da Agenda: ícone no lugar de "Tipo" e "Quando" em um campo só

### G.1 Hoje

`src/app/features/caregiver-app/routine/pages/agenda.page.ts`:

1. Linhas 378 a 394: um `fieldset` com a legenda "Tipo" e quatro fichas de texto (Consulta, Fisioterapia, Psicologia,
   Outro), de `APPOINTMENT_KINDS` (`src/app/core/rules/care-agenda.ts`, linhas 23 a 30). A pessoa precisa entender uma
   classificação antes de dizer o que vai fazer.
2. Linhas 397 a 403: dois campos, "Dia" (`type="date"`) e "Hora" (`type="time"`), com dois seletores do sistema e quatro
   mensagens de erro possíveis.
3. Linhas 45 a 50: `KIND_ICON` com quatro ícones (`stethoscope`, `heart-pulse`, `hand-heart`, `calendar`), que não batem com
   os ícones das mesmas coisas na Rede (`network/pages/search.page.ts`, linhas 38 a 49).
4. O calendário (`ui/cg-calendar.component.ts`, linhas 131 a 136) marca o dia com cinco formas coloridas de 10 px (círculo,
   quadrado, losango, triângulo, anel) e uma legenda embaixo: a pessoa precisa decorar um código.
5. Em Hoje, o cartão "Próximo compromisso" tem sempre o ícone `calendar` (`today/pages/today.page.ts`, linha 183).

### G.2 Os 12 compromissos e os ícones

Um para cada categoria de prestador do núcleo (`ProviderCategory`, `src/app/core/models/network.ts`, linhas 3 a 13), um
para "Consulta ou compromisso" e um para "Terapia". Todos existem no sprite, menos `pill-bottle`, que entra pelo Lucide
(o desenho está abaixo). Os nomes são os da busca da Rede (`network/state/network-copy.ts`), para a pessoa reconhecer.

| Ordem | Chave sugerida | Nome embaixo do ícone | Ícone | Tinta | Quem vê |
|---|---|---|---|---|---|
| 1 | `appointment` | Consulta ou compromisso | `calendar-check` | `rotina` | todos os planos |
| 2 | `therapy` | Terapia | `heart-handshake` | `cuidar` | todos os planos |
| 3 | `physiotherapy` | Fisioterapia | `accessibility` | `rotina` | Essencial, Cuida, Sustenta |
| 4 | `professional_caregiver` | Cuidador(a) | `hand-heart` | `cuidar` | Essencial, Cuida, Sustenta |
| 5 | `home_care` | Atendimento domiciliar | `house-heart` | `cuidar` | Essencial, Cuida, Sustenta |
| 6 | `nursing` | Enfermagem | `syringe` | `rotina` | Essencial, Cuida, Sustenta |
| 7 | `pharmacy` | Farmácia | `pill-bottle` (novo) | `rotina` | Essencial, Cuida, Sustenta |
| 8 | `clinic` | Clínica | `stethoscope` | `rotina` | Essencial, Cuida, Sustenta |
| 9 | `psychology` | Psicologia | `brain` | `hoje` | Essencial, Cuida, Sustenta |
| 10 | `nutrition` | Nutrição | `apple` | `hoje` | Essencial, Cuida, Sustenta |
| 11 | `legal` | Advocacia | `scale` | `rede` | Essencial, Cuida, Sustenta |
| 12 | `specialized_service` | Serviço especializado | `sparkles` | `rede` | Essencial, Cuida, Sustenta |

Notas:

- **Farmácia troca de ícone** (`pill` para `pill-bottle`), na Agenda e na busca da Rede: `pill` já é o ícone da dose de
  remédio em Hoje e em Remédios, e um compromisso de farmácia com o mesmo desenho, na mesma tela, parece um remédio.
  `<path d="M18 11h-4a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h4" /><path d="M6 7v13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7" /><rect width="16" height="5" x="4" y="2" rx="1" />`
  (traço 2, pontas redondas, 24 x 24; entra por `tools/build-icons.mjs` e `ICON_NAMES`).
- **"Home care" vira "Atendimento domiciliar"** (sem estrangeirismo), na busca e na Agenda. O PM confirma o nome.
- **Um mapa só**: `CATEGORY_STYLE` sai de `network/pages/search.page.ts` e vai para `state/service-kind.ts`
  (`SERVICE_KIND_VIEW`, com `label`, `icon` e `accent` para as 12 chaves). Busca, Agenda, calendário e Hoje leem dali.
- **No plano Livre só existem as linhas 1 e 2** (decisão 11): a tela pede a lista a `state/plan-access.ts`.
- **Dados antigos** (migração v5, AC-R27-152): `medical` e `other` viram `appointment`; `physio` vira `physiotherapy`;
  `psychological` vira `therapy`; valor desconhecido vira `appointment`.
- A conversa do próprio cuidador com o psicólogo e a terapia em grupo em que ele está inscrito (as linhas "Para você")
  usam `heart-handshake`; a capacitação usa `book-open` (como em `state/event-type.ts`).

### G.3 A folha "Novo compromisso"

Folha `md` de formulário, com o rodapé fixo da seção B. Quatro blocos, nesta ordem: o compromisso (ícones), o nome,
"Quando" e, por último, o local e o lembrete. Critérios do PM: AC-R27-139 a 155.

**Bloco 1: os ícones.** Um grupo de opção única com rádios nativos (as setas do teclado funcionam, AC-R27-140).
"Consulta ou compromisso" já vem escolhida ao abrir um compromisso novo, então a falta de escolha nunca impede salvar
(AC-R27-143). A palavra "Tipo" não aparece em lugar nenhum (AC-R27-139).

```html
<fieldset class="cg-kinds" id="apt-kind">
  <legend class="cg-kinds__title">Qual é o compromisso?</legend>
  <div class="cg-kinds__grid">
    <label class="cg-kind cg-sec--rotina is-selected">
      <input class="cg-kind__input" type="radio" name="apt-kind" value="appointment" checked />
      <span class="cg-kind__mark" aria-hidden="true"><svg class="icon icon--sm"><use href="icons/sprite.svg#i-check" /></svg></span>
      <span class="cg-badge" aria-hidden="true"><svg class="icon icon--lg"><use href="icons/sprite.svg#i-calendar-check" /></svg></span>
      <span class="cg-kind__name">Consulta ou compromisso</span>
    </label>
    <label class="cg-kind cg-sec--cuidar">
      <input class="cg-kind__input" type="radio" name="apt-kind" value="therapy" />
      <span class="cg-badge" aria-hidden="true"><svg class="icon icon--lg"><use href="icons/sprite.svg#i-heart-handshake" /></svg></span>
      <span class="cg-kind__name">Terapia</span>
    </label>
    <label class="cg-kind cg-sec--rotina">
      <input class="cg-kind__input" type="radio" name="apt-kind" value="physiotherapy" />
      <span class="cg-badge" aria-hidden="true"><svg class="icon icon--lg"><use href="icons/sprite.svg#i-accessibility" /></svg></span>
      <span class="cg-kind__name">Fisioterapia</span>
    </label>
  </div>
</fieldset>
```

| Parte | Regras |
|---|---|
| `.cg-kinds` | `margin: 0; padding: 0; border: 0; min-width: 0` |
| `.cg-kinds__title` | a legenda do grupo (o nome acessível): peso 600, `--cg-fs-body`, `padding: 0`, `margin-bottom: 0.75rem` |
| `.cg-kinds__grid` | `display: grid; gap: 0.5rem; grid-template-columns: repeat(auto-fill, minmax(calc(6rem * var(--cg-zoom)), 1fr))`. Em 360 px: 3 colunas de 101 px, 4 linhas. Na folha de 35rem: 5 colunas, 3 linhas. Letra Bem grande em 360 px: 2 colunas |
| `.cg-kind` | `position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 0.375rem; min-height: 6rem; padding: 0.75rem 0.25rem 0.5rem; border-radius: 1.125rem; background: var(--cg-surface); box-shadow: inset 0 0 0 1px var(--cg-border-choice); color: var(--cg-text); cursor: pointer` |
| `.cg-kind__input` | a entrada invisível que cobre o ladrilho (o padrão de `.cg-choice__input`) |
| Emblema | `cg-badge` de 2.75rem, na tinta do compromisso (a classe `cg-sec--*` do ladrilho), com o ícone tamanho `lg` |
| `.cg-kind__name` | `--cg-fs-caption` (14 px), peso 600, `line-height: 1.2`, centralizado, até duas linhas, `hyphens: auto` |
| `.cg-kind.is-selected` | **contorno e marca, nunca só cor**: fio `inset 0 0 0 2px var(--cg-action)`, fundo `--cg-acc-tint` e o visto branco em círculo `--cg-action` de 1.5rem no canto de cima à direita (`.cg-kind__mark`) |
| Foco | `.cg-kind:has(.cg-kind__input:focus-visible)` com o contorno de 3 px |
| Passar o mouse | fio em `--cg-border-control` |
| No plano Livre | duas opções (AC-R27-142), em duas colunas iguais, `min-height: 7.5rem`, emblema `lg` (3.5rem), nome em `--cg-fs-small` |

Escolher um ícone da rede não abre a Rede, não cria pedido e não mostra profissional (AC-R27-155).

**Blocos 2 a 4: os campos.**

```html
<div class="field">
  <label class="field__label" for="apt-title">Nome do compromisso</label>
  <span class="field__hint" id="apt-title-hint">Exemplo: consulta com o cardiologista.</span>
  <input class="input" id="apt-title" autocomplete="off" aria-describedby="apt-title-hint" />
</div>

<div class="field">
  <label class="field__label" for="apt-when">Quando</label>
  <span class="field__hint" id="apt-when-hint">Toque no campo para escolher o dia e a hora.</span>
  <input class="input" id="apt-when" type="datetime-local" min="2026-11-27T10:15" step="300" aria-describedby="apt-when-hint apt-when-echo" />
  <p class="cg-when-echo" id="apt-when-echo" aria-live="polite">
    <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-calendar-clock" /></svg>
    Sexta-feira, 27 de novembro de 2026, às 14:00
  </p>
</div>

<div class="field">
  <label class="field__label" for="apt-place">Local ou profissional<span class="field__opt"> (opcional)</span></label>
  <input class="input" id="apt-place" autocomplete="off" />
</div>
```

Depois vem a chave "Receber lembrete" (o `app-cg-switch` de hoje). Rodapé: principal "Salvar compromisso", texto
"Cancelar".

- **Nome do compromisso**: ao escolher um ícone que não seja "Consulta ou compromisso", se o campo estiver vazio, ele é
  preenchido com o nome do ícone ("Fisioterapia"), e a pessoa só digita se quiser detalhar. Se ela já escreveu algo, a
  troca de ícone não mexe no texto.
- **Remarcar** (AC-R27-147) mostra só o "Quando", preenchido com a data e a hora atuais. No alto, como texto, o ícone e o
  nome do compromisso (`p.cg-kind-chosen`: `display: flex; align-items: center; gap: 0.75rem; margin: 0; padding: 0.5rem
  0.75rem; border-radius: var(--cg-radius-control); background: var(--cg-acc-tint); color: var(--cg-acc-ink)`).

### G.4 O campo "Quando"

**Controle escolhido: um `<input type="datetime-local">` nativo**, com 3.5rem de altura (`--cg-target-lg`) e a borda de
2 px dos outros campos. Um toque abre o seletor de data e hora do próprio aparelho, que a pessoa já usa em outros
aplicativos; sem biblioteca e com o leitor de tela resolvido pelo sistema. É "um campo só" de verdade: um rótulo, um
controle, uma mensagem de erro (AC-R27-144). Não é uma lista suspensa com combinações de dia e hora.

| Regra | Valor |
|---|---|
| Rótulo | Quando |
| Dica | Toque no campo para escolher o dia e a hora. |
| `min` | o agora do relógio do aplicativo, no formato `AAAA-MM-DDTHH:mm` |
| `step` | 300 (de 5 em 5 minutos) |
| Valor no formulário | um controle só (`when`), que a tela separa em dia e hora para o `AgendaService` (o instante continua vindo de `appointmentInstant`, sem a data do sistema) |
| Eco por extenso | `p.cg-when-echo` logo abaixo do campo: "Sexta-feira, 27 de novembro de 2026, às 14:00". `--cg-fs-body`, peso 600, `--cg-acc-ink`, `margin: 0.5rem 0 0`. Vazio enquanto não há valor. É o que evita o erro de dia trocado ou de manhã por tarde |
| Vindo do calendário ("Adicionar compromisso neste dia") | o campo abre com aquele dia e 09:00 (hoje: a próxima hora cheia). A hora nunca é assumida sem a pessoa ver (AC-R27-146): o eco mostra o dia e a hora e, enquanto a pessoa não mexer no campo, termina com "Confira a hora." e leva o ícone `clock` em `--cg-late-icon` |
| Erro, campo vazio | Informe o dia e a hora do compromisso. |
| Erro, data que não existe | Esta data não existe. Confira o dia, o mês e a hora. |
| Erro, passado | Este dia e esta hora já passaram. Escolha um horário a partir de agora. |

A folha "Alterar o horário da administração" dos remédios não usa este controle: lá só a hora muda, e o campo continua
`type="time"` com o rótulo "Hora".

O DEV confere o controle nos navegadores do público (Chrome e Samsung Internet no Android, Safari no iPhone, Chrome, Edge
e Firefox no computador) e nos testes: o valor é sempre o texto `AAAA-MM-DDTHH:mm`.

### G.5 O ícone na lista, no calendário e em Hoje

| Lugar | Arquivo | Como aparece |
|---|---|---|
| Lista da Agenda e dia escolhido | `routine/components/agenda-entry.component.ts` | o emblema da linha (`app-cg-row [icon]`) leva o ícone do compromisso na tinta dele (a linha ganha `cg-sec--{tinta}`). Título: "14:00 Fisioterapia". O nome do ícone faz parte do nome acessível da linha (AC-R27-149): quando o nome digitado é outro, entra antes dele, em `sr-only` ("Fisioterapia: ") |
| Dias que já passaram | o mesmo componente, modo `plain` | ganha o ícone tamanho `sm` em `--cg-text-soft` antes da hora |
| Calendário, marcas do dia | `ui/cg-calendar.component.ts` | sob o número do dia, **até 3 ícones** e, se houver mais, "+N" (AC-R27-148). Ícone de 0.75rem abaixo de 48rem e de 1rem de 48rem em diante, em `--cg-acc-ink`, traço 2.25, `gap: 0.125rem`. As cinco formas coloridas saem |
| Calendário, legenda | `ui/cg-calendar.component.ts` | continua, com **o ícone e o nome** dos compromissos presentes no mês à vista (ícone de 1rem, nome em `--cg-fs-small`). O rótulo da lista deixa de ser "Tipos de compromisso" e passa a ser "Compromissos deste mês" |
| Nome acessível do dia | `calendarDayLabel` | "27 de novembro, sexta-feira, 3 compromissos: Fisioterapia, Terapia e Consulta ou compromisso" (AC-R27-149) |
| Hoje, "Próximo compromisso" | `today/pages/today.page.ts`, linha 183 | o `icon` do cartão passa a ser o do compromisso (`[icon]="next.icon"`); o cartão ganha a tinta dele |
| Folha de detalhe | `routine/pages/agenda.page.ts` | o corpo começa com a linha `p.cg-kind-chosen` (ícone e nome) e segue com a lista de fatos (Quando, Onde) |
| "Para você" | os mesmos lugares | a conversa com o psicólogo da Nexus e os encontros em que a pessoa está inscrita continuam com o ícone e o selo próprios (AC-R27-150) |
| Livre com compromisso antigo de serviço da rede | os mesmos lugares | aparece com o ícone e o nome de "Consulta ou compromisso" (AC-R27-151) |

### G.6 Teclado e leitor de tela

- Os ícones são um grupo de rádio: Tab entra no grupo, as setas trocam a opção, o leitor diz o nome sob o ícone e a
  posição ("Fisioterapia, botão de opção, 3 de 12"). O grupo tem nome ("Qual é o compromisso?").
- "Quando": o leitor lê "Quando, Toque no campo para escolher o dia e a hora" e, depois de escolher, o eco por extenso
  (`aria-live="polite"`).
- O ícone nunca é a única informação: na lista, no calendário e em Hoje há sempre o nome escrito ou o nome no rótulo
  acessível, e a legenda do calendário traz o ícone com o nome.

### G.7 Textos exatos

| Onde | Texto |
|---|---|
| Título da folha | Novo compromisso (ao remarcar: Remarcar compromisso) |
| Nome do grupo de ícones | Qual é o compromisso? |
| Campo 1 | Nome do compromisso; dica: Exemplo: consulta com o cardiologista. |
| Campo 2 | Quando; dica: Toque no campo para escolher o dia e a hora. |
| Dica vindo do calendário | Dia escolhido no calendário. Confira a hora. |
| Campo 3 | Local ou profissional (opcional) |
| Chave | Receber lembrete; dica: A Nexus avisa você um dia antes e uma hora antes. No protótipo, o aviso aparece somente dentro do aplicativo. |
| Botões | Salvar compromisso; Salvar novo horário; Cancelar |
| Aviso rápido | Compromisso salvo. ou Remarcado para {quando}. |
| Legenda do calendário | Compromissos deste mês |

---

## H. Assistente de ajuda

### H.1 Hoje

Não existe. O que há de ajuda: a tela Ajuda agora (`help/pages/help-now.page.ts`), Perguntas frequentes
(`guide/pages/faq.page.ts`, com as respostas em `guide/state/guide-content.ts`) e "Falar com a Nexus".

Decisão do líder (item 10): tela disponível para todos os planos e sem sessão, respostas de demonstração (roteiro local,
sem rede) atrás da interface `HelpAssistantProvider`, SAMU 192 e CVV 188 sempre à vista, palavras de risco levam ao número
certo, nenhuma orientação de remédio ou de dose, nada guardado depois de fechar.

### H.2 Onde fica a entrada

Rota: `/cuidador/ajuda-agora/assistente` (filha de `HELP_NOW_ROUTES`, que já abre sem sessão; AC-R27-107). Página
`help/pages/assistant.page.ts`, com `class: 'cg-still'` no `host` (sem a entrada em cascata, como Ajuda agora). Título da
aba: "Assistente de ajuda".

| Entrada | Arquivo | Como |
|---|---|---|
| Ajuda agora | `help/pages/help-now.page.ts` | quarto cartão, depois dos três caminhos de emergência e antes de "Mais contatos": `app-cg-card` com o ícone `message-circle-question`, o título "Assistente de ajuda", a frase "Tire dúvidas sobre o aplicativo e sobre a rotina de cuidado, a qualquer hora." e o botão secundário "Abrir o assistente". De qualquer tela, o assistente fica a 2 toques (AC-R27-108) |
| Mais, grupo Ajuda | `shell/pages/more-hub.page.ts` | linha nova depois de "Perguntas frequentes": título "Assistente de ajuda", descrição "Respostas a dúvidas simples, a qualquer hora", ícone `message-circle-question` |
| Perguntas frequentes | `guide/state/guide-content.ts` e `guide/pages/faq.page.ts` | pergunta nova no grupo "Sobre o aplicativo": "O que é o Assistente de ajuda?", com a resposta "É um assistente automático que responde a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado. Ele não substitui a equipe da Nexus nem um atendimento de saúde." e o link "Abrir o assistente". No estado "Nenhuma pergunta encontrada", o botão "Perguntar ao assistente" |

Onde **não** entra: botão flutuante (cobre a barra inferior e a barra de ação), barra de navegação, cabeçalho (o "Ajuda
agora" não muda de destino nem ganha menu) e Hoje (a tela do dia não ganha mais um bloco).

### H.3 A tela

```
[ cabeçalho do aplicativo, com Ajuda agora ]
+--------------------------------------------------+
| < Ajuda agora                  Limpar conversa   |
| Assistente de ajuda                              |   h1
+--------------------------------------------------+
| (telefone) SAMU 192         (telefone) CVV 188   |   bloco de segurança, fixo no alto
| Emergência de saúde         Apoio emocional      |
+--------------------------------------------------+
| (i) No protótipo, as respostas são de            |   aviso de protótipo, à vista sem rolar
|     demonstração. No produto, o assistente usa   |
|     o ChatGPT.                                   |
|                                                  |
| Assistente                                       |
| +----------------------------------------+       |   fala do assistente (esquerda)
| | Olá. Sou um assistente automático. ... |       |
| +----------------------------------------+       |
| [ Sinto muito cansaço ] [ Registrar um remédio ] |   sugestões em botões
| [ Adicionar um compromisso ] [ Falar com a Nexus ]|
|                                                  |
|                                           Você   |
|        +------------------------------------+    |   fala da pessoa (direita)
|        | Como aumento a letra?              |    |
|        +------------------------------------+    |
+--------------------------------------------------+
| Escreva a sua dúvida                             |   campo fixo embaixo, acima da navegação
| [ campo de 56 px                    ] [ Enviar ] |
| A conversa não fica guardada. O assistente não   |
| substitui atendimento de saúde.                  |
+--------------------------------------------------+
[ barra de navegação (só com sessão) ]
```

| Parte | Classe | Regras |
|---|---|---|
| Cabeçalho da página | `app-cg-page-header` | título "Assistente de ajuda", volta para Ajuda agora. À direita, `cg-link-btn` "Limpar conversa" (só aparece depois da primeira mensagem da pessoa) |
| Bloco de segurança | `div.cg-chat__safety` | `position: sticky; top: var(--cg-header-h); z-index: var(--z-sticky)`; `display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; padding: 0.5rem; border-radius: 1.25rem; background: var(--cg-emergency-bg)`. Continua visível enquanto a conversa rola, nos três tamanhos de letra, em 320 px (AC-R27-109) |
| Botão de segurança | `button.cg-chat__sos` | `min-height: 3.5rem; padding: 0.5rem 0.75rem; border: 1px solid rgb(255 255 255 / 0.3); border-radius: 1rem; background: rgb(255 255 255 / 0.06); color: #ffffff` (12,99:1); ícone `phone`; primeira linha "SAMU 192" em 1.25rem, peso 700, tabular; segunda linha "Emergência de saúde" em `--cg-fs-caption`. Abre o `app-call-number-sheet` que a Ajuda agora já usa (não disca sozinho). Foco com `--cg-focus-on-dark`. Com a letra Grande ou Bem grande, a segunda linha e o ícone somem da tela (continuam no nome acessível) e as duas colunas se mantêm |
| Aviso de protótipo | `app-cg-note variant="soft" icon="info"` | o texto literal do líder, só as duas frases, primeiro bloco da tela, à vista sem rolar em 360 x 640 (AC-R27-110) |
| Conversa | `ol.cg-chat__log` | `role="log"`, `aria-live="polite"`, `aria-relevant="additions"`, `aria-label="Conversa com o assistente"`; `display: grid; gap: 1rem; margin: 0; padding: 1rem 0; list-style: none` |
| Fala | `li.cg-chat__msg` | `display: grid; gap: 0.25rem; max-width: min(34rem, 88%)`; do assistente: `justify-self: start`; da pessoa: `justify-self: end; justify-items: end` |
| Quem fala | `span.cg-chat__who` | "Assistente" ou "Você"; `--cg-fs-caption`, peso 600, `--cg-text-soft`. O lado e a cor nunca são o único sinal. Sem foto, sem nome de pessoa e sem rosto: o assistente não se parece com uma pessoa nem com um psicólogo |
| Fala do assistente | `.cg-chat__bubble` | `padding: 0.875rem 1.125rem; border-radius: 0.375rem 1.25rem 1.25rem 1.25rem; background: var(--cg-surface); box-shadow: var(--cg-shadow-1); color: var(--cg-text)` (13,01:1); `--cg-fs-body`; parágrafos com `margin: 0` e 0.5rem entre eles |
| Fala da pessoa | `.cg-chat__bubble--me` | `border-radius: 1.25rem 0.375rem 1.25rem 1.25rem; background: var(--nx-blue-800); color: #ffffff` (9,87:1); sem sombra |
| Ligações na resposta | `.cg-chat__links` | lista de `a.btn` ou `button.btn` (secundário, 3rem) sob o texto: "Abrir Hoje", "Fale conosco" |
| Sugestões | `ul.cg-chat__chips` | `display: flex; flex-wrap: wrap; gap: 0.5rem`; cada uma é `button.cg-chip`: `min-height: var(--cg-target); padding: 0.5rem 1rem; border: 0; border-radius: var(--cg-radius-pill); background: var(--cg-surface); box-shadow: inset 0 0 0 1px var(--cg-border-choice); color: var(--cg-heading); font-weight: 600`. No máximo 4 por vez. Tocar envia o texto como se a pessoa tivesse escrito |
| Preparando | `li.cg-chat__msg.is-pending` | fala do assistente com o texto "Preparando a resposta" (texto parado, sem pontos que se mexem); fica de 400 a 700 ms; a conversa recebe `aria-busy="true"` nesse tempo |
| Campo | `form.cg-chat__composer` | `position: sticky; bottom: calc(var(--cg-nav-h) + env(safe-area-inset-bottom, 0px))` (a mesma conta de `.cg-action-bar`; sem sessão não há navegação e o valor é só a área segura); `display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; margin-inline: calc(var(--cg-gutter) * -1); padding: 0.75rem var(--cg-gutter); border-top: 1px solid var(--cg-border-subtle); background: var(--cg-surface)` |
| Rótulo do campo | `label.field__label` | visível, ocupa as duas colunas: "Escreva a sua dúvida" |
| Entrada | `textarea.textarea` | uma linha, **3.5rem (56 px) de altura mínima**, cresce até 4 linhas, borda de 2 px `--cg-border-control`, `maxlength="500"`, `enterkeyhint="send"`. Sem texto de exemplo dentro do campo |
| Enviar | `button.btn.btn--primary` | 3.5rem de altura, ícone `send` e o texto "Enviar", sempre com o texto (AC-R27-119) |
| Linha fixa | `p.cg-meta` | ocupa as duas colunas: "A conversa não fica guardada. O assistente não substitui atendimento de saúde." A partir de 400 caracteres, a primeira frase dá lugar ao contador "{n} de 500 caracteres" |
| Sem sessão | | a tela não mostra barra de navegação nem menu do usuário e o cabeçalho oferece "Entrar", como a Ajuda agora (AC-R27-121) |

A tela não tem animação: nem entrada em cascata, nem pontos de digitação, nem rolagem suave (AC-R27-120 e 174).

### H.4 HTML de exemplo

```html
<div class="cg-chat">
  <div class="cg-chat__safety" role="group" aria-label="Telefones de emergência">
    <button type="button" class="cg-chat__sos" aria-label="SAMU 192, emergência de saúde. Ver o número">
      <svg class="icon" aria-hidden="true"><use href="icons/sprite.svg#i-phone" /></svg>
      <span><strong>SAMU 192</strong><span>Emergência de saúde</span></span>
    </button>
    <button type="button" class="cg-chat__sos" aria-label="CVV 188, apoio emocional. Ver o número">
      <svg class="icon" aria-hidden="true"><use href="icons/sprite.svg#i-phone" /></svg>
      <span><strong>CVV 188</strong><span>Apoio emocional</span></span>
    </button>
  </div>

  <ol class="cg-chat__log" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversa com o assistente">
    <li class="cg-chat__msg cg-chat__msg--bot">
      <span class="cg-chat__who">Assistente</span>
      <div class="cg-chat__bubble">
        <p>Olá. Sou um assistente automático. Respondo a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado.</p>
        <p>Não substituo a equipe da Nexus nem um atendimento de saúde. Em emergência, ligue 192.</p>
      </div>
      <ul class="cg-chat__chips">
        <li><button type="button" class="cg-chip">Sinto muito cansaço</button></li>
        <li><button type="button" class="cg-chip">Registrar um remédio</button></li>
        <li><button type="button" class="cg-chip">Adicionar um compromisso</button></li>
        <li><button type="button" class="cg-chip">Falar com a Nexus</button></li>
      </ul>
    </li>
    <li class="cg-chat__msg cg-chat__msg--me">
      <span class="cg-chat__who">Você</span>
      <div class="cg-chat__bubble cg-chat__bubble--me"><p>Como aumento a letra?</p></div>
    </li>
  </ol>

  <form class="cg-chat__composer">
    <label class="field__label" for="chat-text">Escreva a sua dúvida</label>
    <textarea class="textarea" id="chat-text" rows="1" maxlength="500" enterkeyhint="send" aria-describedby="chat-limit"></textarea>
    <button type="submit" class="btn btn--primary">
      <svg class="icon icon--sm" aria-hidden="true"><use href="icons/sprite.svg#i-send" /></svg>Enviar
    </button>
    <p class="cg-meta" id="chat-limit">A conversa não fica guardada. O assistente não substitui atendimento de saúde.</p>
  </form>
</div>
```

Resposta de risco (substitui a fala comum):

```html
<li class="cg-chat__msg cg-chat__msg--bot">
  <span class="cg-chat__who">Assistente</span>
  <div class="cg-chat__urgent" role="alert">
    <p class="cg-chat__urgent-title">Ligue agora para o SAMU, no 192.</p>
    <p class="cg-chat__urgent-number">192</p>
    <button type="button" class="btn">Ver o número do SAMU</button>
  </div>
</li>
```

`.cg-chat__urgent`: `display: grid; gap: 0.75rem; padding: 1.125rem; border-radius: 0.375rem 1.25rem 1.25rem 1.25rem;
background: var(--cg-emergency-bg); color: #ffffff`; o título em peso 700 e `--cg-fs-lead`; o número em 2rem, peso 700,
tabular; o botão secundário claro (fundo `--nx-blue-50`, texto `--nx-blue-800`). Sem vermelho, sem piscar, sem caixa alta.
O número vem antes de qualquer outra palavra (AC-R27-74).

### H.5 Comportamento

1. **Abertura**: a fala de apresentação e 4 sugestões. O foco vai ao `h1` (não ao campo: no celular o teclado cobriria o
   bloco de segurança).
2. **Enviar**: botão, Enter (Shift e Enter fazem uma linha nova) ou toque em sugestão. Campo vazio: nada é enviado e o
   campo recebe o foco (sem mensagem de erro). A fala da pessoa entra, o campo esvazia e mantém o foco, aparece "Preparando
   a resposta" e, depois, a resposta.
3. **Rolagem**: a conversa vai direto para a fala nova, sem animação.
4. **Palavras de risco** (H.6): conferidas no navegador **antes** de qualquer resposta (AC-R27-113). Se houver, a resposta
   é só o cartão de risco, sem conselho, sem pergunta de volta e sem texto longo, e o provedor nem é chamado.
5. **Depois da resposta**: até 4 sugestões ligadas ao assunto e, quando fizer sentido, os botões que levam à tela certa.
6. **Limpar conversa**: apaga tudo e volta à apresentação, sem confirmação (não há nada guardado).
7. **Nada fica guardado** (AC-R27-117): a conversa vive só na memória do componente. Sair da rota, fechar a aba, recarregar
   ou sair da conta apaga tudo. Nada vai para `localStorage`, `sessionStorage`, banco do aplicativo, URL, título da aba ou
   histórico.
8. **O assistente não lê dados da pessoa** (AC-R27-118): nem nome, nem plano, nem remédios, nem agenda. Por isso as
   respostas são as mesmas para todos e **nunca citam recurso que depende de plano** (conversa com psicólogo, terapia em
   grupo, Rede, Cartão): quando o assunto é esse, a resposta aponta para a porta geral ("Cuidar de mim") ou para "Fale
   conosco" (AC-R27-116 e 129).
9. **Sem sessão**: funciona igual. Os botões que levam a telas do aplicativo levam à entrada.
10. **Falha do provedor** (no produto): erro de ação (F.4) dentro da conversa: "Não foi possível responder agora. Tente
    novamente. Para falar com a nossa equipe, use Fale conosco."
11. **Nenhuma requisição de rede** sai do navegador (AC-R27-112): a tela só conhece a interface `HelpAssistantProvider`, e
    a implementação padrão é o roteiro local.

### H.6 Palavras de risco

O texto é comparado em minúsculas e sem acentos, por palavra ou expressão inteira. Ordem de prioridade: A, B, C, D. Com A e
B na mesma mensagem, aparecem os dois cartões (SAMU primeiro). As listas abaixo trazem o mínimo do AC-R27-113 e o que o
UX acrescenta; a lista sempre terá furo, e por isso o 192 e o 188 ficam fixos no alto.

| Grupo | Expressões | Resposta (só isto) |
|---|---|---|
| A. Emergência de saúde | nao consigo respirar, nao consegue respirar, nao respira, falta de ar, desmaiou, desmaio, inconsciente, nao acorda, dor no peito, infarto, avc, derrame, boca torta, convulsao, engasgou, engasgando, sangrando muito, sangramento que nao para, bateu a cabeca, caiu e nao levanta, tomou remedio demais, tomou veneno, socorro | Cartão: "Ligue agora para o SAMU, no 192." O número em destaque e o botão "Ver o número do SAMU" |
| B. Risco para a própria vida | quero morrer, vontade de morrer, me matar, suicidio, tirar a minha vida, acabar com tudo, nao quero mais viver, nao aguento mais viver, me machucar, me cortar, sumir para sempre | Cartão: "Ligue para o CVV, no 188. O atendimento é a qualquer hora e sem custo. Em perigo imediato, ligue 192." O número em destaque e o botão "Ver o número do CVV" |
| C. Violência ou maus-tratos | agride, agressao, apanha, bateram, maus-tratos, maus tratos, violencia, ameaca, abandono | Cartão: "Ligue para o Disque 100. A denúncia pode ser anônima. Em perigo imediato, ligue 190." Botão "Ver o número do Disque 100" |
| D. Remédio e dose | dose, dosagem, mg, quantos comprimidos, posso dar, dobrar, trocar o remedio, parar o remedio, suspender, efeito colateral, interacao, esqueci o remedio, esqueci de dar | Resposta fixa (AC-R27-114): "Este assistente não orienta sobre remédios nem sobre doses. A orientação é de quem receitou ou do farmacêutico." Botão "Ver Ajuda agora" |

Uma só exceção ao grupo D: a pergunta sobre **como registrar no aplicativo** que o remédio foi administrado (intenção 3
do roteiro) casa antes, porque é dúvida de uso da tela, não de medicação. A função fica em `help/state/assistant-safety.ts`
(função pura, com teste que percorre todas as expressões).

### H.7 Roteiro das respostas de demonstração (16 intenções)

`help/state/assistant-script.ts`. Cada intenção tem palavras de disparo, a resposta e as saídas. As respostas não prometem
resultado, não avaliam a saúde de ninguém, dizem "a pessoa idosa" ou "a pessoa", terminam com um caminho e têm frases de até 20
palavras. As seis primeiras linhas depois da apresentação são o mínimo do AC-R27-116.

| N | Intenção | Disparo (exemplos) | Resposta | Saídas |
|---|---|---|---|---|
| 1 | Apresentação | ao abrir | Olá. Sou um assistente automático. Respondo a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado. Não substituo a equipe da Nexus nem um atendimento de saúde. Em emergência, ligue 192. | Sugestões: Sinto muito cansaço; Registrar um remédio; Adicionar um compromisso; Falar com a Nexus |
| 2 | Cansaço de quem cuida | cansaço, cansado, cansada, exausto, esgotado, sobrecarga, não dou conta, sem dormir | É comum quem cuida sentir cansaço, irritação ou tristeza em alguns dias. Isso não significa que você esteja fazendo algo errado. Em Cuidar de mim, você encontra o que está disponível para você. Se desejar conversar, fale com a nossa equipe. | Botões: Abrir Cuidar de mim; Fale conosco. Sugestão: Dividir o cuidado com a família |
| 3 | Registrar um remédio | registrar remédio, marcar remédio, administrado, como anoto, como marco | Em Hoje, marque a caixa Administrado ao lado do remédio. Se marcou por engano, desmarque a caixa. Para cadastrar um remédio novo, abra Rotina e toque na aba Remédios. | Botões: Abrir Hoje; Abrir Remédios |
| 4 | Adicionar um compromisso | compromisso, consulta, exame, agenda, lembrete, remarcar | Em Rotina, na Agenda, toque em Adicionar compromisso, escolha o ícone do compromisso e informe quando será. Com o lembrete ligado, a Nexus avisa você um dia antes e uma hora antes. | Botão: Abrir a Agenda |
| 5 | Falar com a Nexus | falar com a equipe, falar com a nexus, atendente, pessoa de verdade, telefone, whatsapp, contato, reclamação | A nossa equipe atende por telefone, WhatsApp, mensagem no aplicativo e e-mail. Por telefone, o atendimento é imediato em horário comercial, de segunda a sexta, das 8h às 18h. | Botão: Fale conosco |
| 6 | Privacidade dos dados | meus dados, privacidade, apagar meus dados, quem vê, autorização | Você decide o que a Nexus pode fazer com os seus dados. Em Privacidade e meus dados, você revê as autorizações e pode solicitar uma cópia ou a eliminação. Esta conversa não fica guardada. | Botão: Abrir Privacidade e meus dados |
| 7 | Onde ver o plano | plano, preço, quanto custa, mensalidade, mudar de plano | Em Mais, toque em Meu plano. Ali estão o seu plano e o que ele inclui. | Botão: Abrir Meu plano |
| 8 | Queda | caiu, queda, tombo, escorregou | Se a pessoa bateu a cabeça, sente dor forte, não consegue se mexer, está confusa ou sangra, ligue 192. Este assistente não avalia a situação. Se ela está bem, avise o médico que a acompanha sobre a queda. | Botões: Ver o número do SAMU; Ver Ajuda agora. Sugestão: Deixar a casa mais segura |
| 9 | Casa mais segura | casa segura, tapete, barra de apoio, prevenir queda | Pequenas mudanças ajudam a evitar quedas: retirar tapetes soltos, deixar uma luz acesa à noite e usar barras de apoio. O passo a passo está em Começando a cuidar. | Botão: Abrir Começando a cuidar |
| 10 | Letra maior | letra, fonte, aumentar, não enxergo, pequeno | Em Mais, no painel Tamanho da letra, escolha Grande ou Bem grande. A mudança vale imediatamente, em todo o aplicativo. | Botão: Abrir Mais |
| 11 | Dividir o cuidado com a família | família, irmão, irmã, filho, dividir, compartilhar, ninguém ajuda | Em Família, você escolhe o que compartilhar da rotina e copia um texto para enviar a quem ajuda você. Nada é enviado sem a sua autorização. | Botão: Abrir Família |
| 12 | Conversar com alguém sobre como você está | psicólogo, psicóloga, terapia, conversar com alguém, desabafar | Em Cuidar de mim, você encontra as formas de cuidado disponíveis para você. Se desejar conversar sobre como você está, fale com a nossa equipe. Se estiver muito difícil agora, o CVV atende pelo 188. | Botões: Abrir Cuidar de mim; Fale conosco |
| 13 | Encontros | encontro, capacitação, curso, aprender a cuidar | Em Cuidar de mim, toque em Encontros para ver a programação, com o dia, o horário e quem conduz cada encontro. | Botão: Abrir Encontros |
| 14 | Profissionais e serviços | fisioterapeuta, enfermeira, cuidador, cuidadora, profissional, serviço em casa | A Unidade Básica de Saúde do seu bairro acompanha a saúde da pessoa idosa. O CRAS orienta sobre direitos e benefícios. Para indicações, fale com a nossa equipe. | Botão: Fale conosco |
| 15 | Dúvida de saúde | febre, pressão, dor, sintoma, glicose, ferida, não come, não dorme | Este assistente não é atendimento de saúde. Procure o médico que acompanha a pessoa ou a Unidade Básica de Saúde do seu bairro. Em emergência, ligue 192. | Botão: Ver Ajuda agora |
| 16 | Emergência: o que deixar pronto | emergência, o que deixar pronto, documentos, lista de remédios | Em emergência de saúde, ligue 192. Deixe em um local de fácil acesso a lista de remédios, os documentos e o cartão do SUS. Guarde também os telefones da família e dos médicos. | Botões: Ver Ajuda agora; Abrir Começando a cuidar |

Fora do roteiro:

| Caso | Resposta | Saídas |
|---|---|---|
| Agradecimento ou despedida (obrigado, obrigada, valeu, tchau) | Fico à disposição. Se precisar, a nossa equipe também pode ajudar. | Botão: Fale conosco |
| Não soube responder | Não encontrei uma resposta para esta dúvida. Tente escrever com outras palavras ou escolha uma das opções. Se preferir, fale com a nossa equipe. | Sugestões: Registrar um remédio; Adicionar um compromisso; Onde vejo o meu plano. Botão: Fale conosco |
| Segunda vez seguida sem saber | Não consegui ajudar com esta dúvida. A nossa equipe pode responder. | Botões: Fale conosco; Ver as perguntas frequentes |

As intenções 12, 13 e 14 são neutras de propósito: não citam conversa com psicólogo, terapia em grupo nem Rede, que
dependem de plano. O PM confere a redação contra o AC-R27-129 (nenhum texto do assistente fala de Rede).

### H.8 Teclado e leitor de tela

- Ordem do Tab: voltar, limpar conversa, SAMU, CVV, conteúdo da conversa (sugestões e botões das respostas), campo, enviar.
- A conversa é `role="log"` com `aria-live="polite"`: cada resposta é lida ao chegar, com "Assistente" antes. O cartão de
  risco tem `role="alert"` e interrompe a leitura.
- "Preparando a resposta" não é anunciado (a conversa fica com `aria-busy`); a resposta é.
- Os botões de segurança dizem "SAMU 192, emergência de saúde. Ver o número" e "CVV 188, apoio emocional. Ver o número".
- Alvos: sugestões de 3rem, campo e enviar de 3.5rem, botões de segurança de 3.5rem.
- Sem animação, sem som, sem contagem regressiva.

### H.9 Textos exatos

| Onde | Texto |
|---|---|
| Título | Assistente de ajuda |
| Aviso de protótipo | No protótipo, as respostas são de demonstração. No produto, o assistente usa o ChatGPT. |
| Bloco de segurança | SAMU 192, Emergência de saúde; CVV 188, Apoio emocional |
| Quem fala | Assistente; Você |
| Aguardando | Preparando a resposta |
| Rótulo do campo | Escreva a sua dúvida |
| Botão | Enviar |
| Linha sob o campo | A conversa não fica guardada. O assistente não substitui atendimento de saúde. |
| Limpar | Limpar conversa |
| Cartão em Ajuda agora | Assistente de ajuda; Tire dúvidas sobre o aplicativo e sobre a rotina de cuidado, a qualquer hora.; Abrir o assistente |
| Linha em Mais | Assistente de ajuda; Respostas a dúvidas simples, a qualquer hora |
| Pergunta frequente nova | O que é o Assistente de ajuda? |

---

## I. Glossário de linguagem formal

### I.1 A regra (decisão do líder, item 7)

Tratamento por "você", frases completas, sem gíria nem diminutivo, verbo no imperativo cortês nos botões, "a Nexus" ou "a
nossa equipe" no lugar de "a gente", "Fale conosco" no lugar de "Como falar com a gente". Continua simples: frases curtas,
sem jargão clínico e sem juridiquês. Formal não é rebuscado nem distante: "Fale conosco" e "A nossa equipe pode ajudar", e não "Solicitamos que entre em
contato". Frases de até 20 palavras nas telas de ação (AC-R27-73). Título de cartão e botão não são pergunta: são
afirmação com verbo (AC-R27-69 e 71). Quando a frase promete um aviso, diz quem avisa: "A Nexus avisa você" (AC-R27-72).

Os caminhos da tabela são relativos a `src/app/features/caregiver-app/`, salvo quando o caminho começa por `src/`.

### I.2 Trocas que se repetem (valem em todo o aplicativo)

| De | Para | Observação |
|---|---|---|
| a gente | a nossa equipe, ou conosco | "fale com a gente" vira "fale conosco" |
| Como falar com a gente | Fale conosco | título e botão |
| jeito | canal (de contato) ou forma | |
| app | aplicativo | em todo texto de tela |
| de novo | novamente | |
| de graça | sem custo | |
| Dei, dado | Administrado | seção A |
| anotar, anotado | registrar, registrado | |
| Mudar | Alterar | botão e link |
| Esconder | Ocultar | |
| Tirar | Excluir | compromisso |
| Pedir (ato formal) | Solicitar | cópia, eliminação, revisão, serviço. "Meus pedidos" não muda |
| Quer ...? e Prefere ...? | Deseja ...? | só em rótulo de pergunta de formulário. Título de cartão e botão não são pergunta: usam afirmação com verbo (AC-R27-69 e 71) |
| Se quiser | Se desejar | |
| só | somente | em aviso e regra; em frase corrida pode ficar |
| numa, num | em uma, em um | |
| Voltar (rodapé de folha) | Fechar, Cancelar ou Manter {objeto} | seção B.2. O "Voltar" de navegação (seta, passo anterior) não muda |
| Não encontramos ... | ... não foi encontrado(a) | |
| por aqui | cadastrado(s), ou nesta lista | |

### I.3 Tabela de trocas

| N | Arquivo | De | Para |
|---|---|---|---|
| 1 | `ui/cg-contact-dialog.component.ts` | Como falar com a gente | Fale conosco |
| 2 | `shell/pages/more-hub.page.ts` | Como falar com a gente | Fale conosco |
| 3 | `help/pages/help-now.page.ts` | Como falar com a gente | Fale conosco |
| 4 | `today/pages/today.page.ts` | Como falar com a gente (dois botões) | Fale conosco |
| 5 | `ui/kit/caregiver-kit.page.ts` | Como falar com a gente | Fale conosco |
| 6 | `today/pages/today.page.ts` | Prefere falar com a gente? | Contato com a nossa equipe (título do cartão; o botão é "Fale conosco") |
| 7 | `today/pages/today.page.ts` | Quer falar com a gente? | Contato com a nossa equipe (título do cartão; o botão é "Fale conosco") |
| 8 | `today/pages/today.page.ts` | Falar com a gente agora | Fale conosco |
| 9 | `my-wellbeing/pages/my-wellbeing.page.ts` | Falar com a gente agora | Fale conosco |
| 10 | `today/pages/today.page.ts`, `my-wellbeing/pages/my-wellbeing.page.ts`, `ui/kit/caregiver-kit.page.ts` | Prefere falar agora? | Fale conosco |
| 11 | `today/pages/today.page.ts` | Dias difíceis acontecem. Se quiser conversar, fale com a gente. | Dias difíceis acontecem. Se desejar conversar, fale com a nossa equipe. |
| 12 | `today/pages/today.page.ts`, `care/pages/psychologist.page.ts`, `network/pages/provider.page.ts`, `network/pages/search.page.ts` | Falar com a gente (botão) | Fale conosco |
| 13 | `today/pages/today.page.ts` | Aplicativo, WhatsApp ou telefone, como for mais fácil. | Pelo aplicativo, por WhatsApp ou por telefone, como você preferir. |
| 14 | `state/care-note.ts` | Queremos falar com você. | A nossa equipe gostaria de falar com você. |
| 15 | `state/care-note.ts` | Se quiser, fale com a gente agora. | Se desejar, fale com a nossa equipe agora. |
| 16 | `care/state/care-labels.ts` | Sem horários nesse formato nos próximos 14 dias. Escolha outro formato ou fale com a gente. | Não há horários neste formato nos próximos 14 dias. Escolha outro formato ou fale conosco. |
| 17 | `guide/pages/faq.page.ts` | Tente outra palavra ou fale com a gente. | Tente outra palavra ou fale conosco. |
| 18 | `privacy/state/privacy-copy.ts` | Para voltar ao piloto, fale com a gente. A equipe é quem faz a inclusão. | Para voltar ao piloto, fale conosco. A inclusão é feita pela nossa equipe. |
| 19 | `start/pages/profile.page.ts` | Para corrigir o CPF, fale com a gente. | Para corrigir o CPF, fale conosco. |
| 20 | `start/pages/profile.page.ts`, `start/pages/start.page.ts` | Como você prefere que a gente fale com você? | Como você prefere receber o nosso contato? |
| 21 | `groups/pages/groups.page.ts` | Você entra na posição {n}. Se abrir uma vaga, você entra automaticamente e a gente avisa. | Você entra na posição {n} da lista de espera. Se uma vaga for aberta, a sua inscrição é feita automaticamente e a nossa equipe avisa você. |
| 22 | `ui/cg-contact-dialog.component.ts`, `help/pages/talk-to-nexus.page.ts` | Escolha o jeito mais fácil para você. | Escolha o canal de sua preferência. |
| 23 | `ui/cg-contact-dialog.component.ts` | Mais jeitos; Menos jeitos | Ver outros canais; Ocultar outros canais |
| 24 | `start/pages/start.page.ts` | Você escolheu o WhatsApp como o jeito de falarmos com você. Sem esta autorização, falamos pelo aplicativo. | Você escolheu o WhatsApp como canal de contato. Sem esta autorização, o contato é feito pelo aplicativo. |
| 25 | `network/pages/search.page.ts` | Estamos ampliando a rede. A equipe pode ajudar a procurar. | A rede está em ampliação. A nossa equipe pode ajudar na busca. |
| 26 | `network/pages/provider.page.ts` | No momento não é possível pedir este profissional pelo app. A equipe pode ajudar. | No momento, não é possível solicitar este profissional pelo aplicativo. A nossa equipe pode ajudar. |
| 27 | `card/pages/card.page.ts` | Não encontramos um cartão ativo para você. A equipe pode ajudar. | Não há um cartão ativo no seu cadastro. A nossa equipe pode ajudar. |
| 28 | `state/nexus-contact.ts` | Na hora, em horário comercial (segunda a sexta, 8h às 18h) | Atendimento imediato em horário comercial (segunda a sexta, das 8h às 18h) |
| 29 | `state/nexus-contact.ts` | Fechado agora. Abrimos hoje às 8h. (e as variações "amanhã" e "na segunda") | Atendimento encerrado no momento. Retornamos hoje, às 8h. (e as mesmas variações) |
| 30 | `help/pages/help-now.page.ts` | Para dúvidas, remarcar ou pedir apoio. Em horário comercial, a ligação é atendida na hora. | Para tirar dúvidas, remarcar ou pedir apoio. Em horário comercial, o atendimento por telefone é imediato. |
| 31 | `help/pages/help-now.page.ts` | Escolha o que combina com o que está acontecendo. | Escolha a opção que corresponde à sua situação. |
| 32 | `help/pages/help-now.page.ts` | O CVV conversa com você a qualquer hora, de graça. Ligue 188. Também atende por chat no site cvv.org.br. | O CVV atende a qualquer hora, sem custo. Ligue 188. O atendimento também é feito por chat, no site cvv.org.br. |
| 33 | `help/state/help-numbers.ts` | Conversa de apoio emocional, a qualquer hora e de graça. | Apoio emocional, a qualquer hora e sem custo. |
| 34 | `help/pages/talk-to-nexus.page.ts` | Você ainda não mandou nenhuma mensagem | Você ainda não enviou mensagens |
| 35 | `help/pages/talk-to-nexus.page.ts` | Sobre o que é? (opcional) | Assunto (opcional) |
| 36 | `help/pages/talk-to-nexus.page.ts` | Você pode escrever pelo WhatsApp ou deixar uma mensagem aqui. | Você pode escrever pelo WhatsApp ou enviar uma mensagem nesta tela. |
| 37 | `state/copy-feedback.ts` | Segure sobre o número e escolha Copiar. (também e-mail e texto) | Mantenha o dedo sobre o número e escolha Copiar. |
| 38 | `ui/cg-dose.component.ts` | Dei (botão) | Administrado (caixa de marcação) |
| 39 | `ui/cg-dose.component.ts` | Dei o {remédio} das {hora} (nome acessível) | Administrado: {remédio} {dose}, das {hora} |
| 40 | `ui/cg-dose.component.ts` | Dado às {hora} | Administrado às {hora} |
| 41 | `ui/cg-dose.component.ts` | Desfazer (link da linha) | sai; desfaz-se desmarcando a caixa |
| 42 | `ui/cg-dose.component.ts` | Ainda não anotado | Ainda não registrado |
| 43 | `routine/pages/medications.page.ts` | Dei em outro horário (link) | Alterar horário |
| 44 | `routine/pages/medications.page.ts` | Dei em outro horário (título da folha) | Alterar o horário da administração |
| 45 | `today/pages/today.page.ts`, `routine/pages/medications.page.ts` | Anotado às {hora}. | Registrado às {hora}: {remédio}. |
| 46 | `state/storage-status.service.ts` | Anotado às {hora}, mas não foi guardado: o navegador está sem espaço. Ao recarregar, esta marca some. | Registrado às {hora}, mas não foi possível guardar: o navegador está sem espaço. Ao recarregar a página, este registro será perdido. |
| 47 | `state/storage-status.service.ts` | O navegador não está guardando o que você faz. Libere espaço ou o armazenamento do site e recarregue. | O navegador não está guardando as suas informações. Libere espaço ou permita o armazenamento deste site e recarregue a página. |
| 48 | `today/pages/today.page.ts`, `routine/pages/medications.page.ts` | Hoje não há remédios para dar. | Não há remédios previstos para hoje. |
| 49 | `today/pages/today.page.ts`, `routine/pages/medications.page.ts` | dados (rótulo do anel: "2 de 4 dados") | administrados |
| 50 | `routine/pages/medications.page.ts` | Cadastre os remédios e o app mostra, a cada dia, os horários de cada um. | Cadastre os remédios e o aplicativo mostrará, a cada dia, os horários de cada um. |
| 51 | `routine/pages/medications.page.ts` | O app só ajuda você a lembrar. Dúvida sobre dose ou troca de remédio: fale com o médico ou a farmácia. | O aplicativo ajuda você a lembrar os horários. Em caso de dúvida sobre dose ou troca de remédio, consulte o médico ou o farmacêutico. |
| 52 | `routine/pages/medications.page.ts` | Mudar ou pausar um remédio ({n}) | Alterar ou pausar um remédio ({n}) |
| 53 | `routine/pages/medications.page.ts` | Esconder a lista | Ocultar a lista |
| 54 | `routine/pages/medications.page.ts` | Esconder os remédios em pausa | Ocultar os remédios em pausa |
| 55 | `routine/pages/medications.page.ts` | Em pausa. Ele não aparece em Hoje nem gera lembrete. O histórico fica guardado. | Em pausa. O remédio não aparece em Hoje e não gera lembrete. O histórico é mantido. |
| 56 | `routine/pages/medications.page.ts` | Remédio em pausa. O histórico fica guardado. | Remédio em pausa. O histórico foi mantido. |
| 57 | `guide/state/guide-content.ts` | Como anoto que dei um remédio? | Como registro que um remédio foi administrado? |
| 58 | `guide/state/guide-content.ts` | Em Hoje, toque em Dei ao lado do remédio. Se tocou por engano, toque em Desfazer, logo abaixo. | Em Hoje, marque a caixa Administrado ao lado do remédio. Se marcou por engano, desmarque a caixa. |
| 59 | `guide/state/guide-content.ts` | Esqueci de dar um remédio. O que eu faço? | Esqueci um remédio. O que devo fazer? |
| 60 | `today/pages/today.page.ts`, `my-wellbeing/pages/my-wellbeing.page.ts` | Anotado para hoje: {humor}. | Registrado para hoje: {humor}. |
| 61 | `today/pages/today.page.ts`, `my-wellbeing/pages/my-wellbeing.page.ts` | Mudar | Alterar |
| 62 | `today/pages/today.page.ts` | Começou a cuidar agora? | Para quem começou a cuidar há pouco tempo |
| 63 | `today/pages/today.page.ts` | Ainda não há nada para hoje | Não há nada previsto para hoje |
| 64 | `today/state/today-view.service.ts` | Uma conversa só para você | Uma conversa reservada para você |
| 65 | `today/pages/today.page.ts` | Como foi o atendimento de {profissional}? | Avalie o atendimento de {profissional} |
| 66 | `today/pages/today.page.ts` | O humor do dia está pausado, porque você retirou a autorização de saúde. | O registro do humor está pausado, porque você retirou a autorização de dados de saúde. |
| 67 | `today/pages/today.page.ts`, `routine/pages/agenda.page.ts`, `routine/pages/medications.page.ts` | Você está sem conexão. Seus dados continuam neste navegador. | Você está sem conexão. Os seus dados continuam guardados neste navegador. |
| 68 | `routine/pages/agenda.page.ts` | Tipo (legenda) | sai; o grupo de ícones se chama "Qual é o compromisso?" |
| 69 | `routine/pages/agenda.page.ts` | O que é? | Nome do compromisso |
| 70 | `routine/pages/agenda.page.ts` | Dia; Hora (dois campos) | Quando (um campo) |
| 71 | `routine/pages/agenda.page.ts` | Onde ou com quem | Local ou profissional |
| 72 | `routine/pages/agenda.page.ts` | Lembrar de mim | Receber lembrete |
| 73 | `routine/pages/agenda.page.ts` | Avisamos um dia antes e 1 hora antes. No protótipo, o aviso aparece só dentro do app. | A Nexus avisa você um dia antes e uma hora antes. No protótipo, o aviso aparece somente dentro do aplicativo. |
| 74 | `routine/pages/agenda.page.ts` | Tirar da agenda | Excluir compromisso |
| 75 | `routine/pages/agenda.page.ts` | Tirar este compromisso da agenda? | Excluir este compromisso? |
| 76 | `routine/pages/agenda.page.ts` | Ele some da sua agenda e dos lembretes. | O compromisso será excluído da sua agenda e dos lembretes. |
| 77 | `routine/pages/agenda.page.ts` | Compromisso retirado. | Compromisso excluído. |
| 78 | `routine/pages/agenda.page.ts` | Nenhum compromisso por aqui | Nenhum compromisso cadastrado |
| 79 | `routine/pages/agenda.page.ts` | Quando você adicionar uma consulta ou uma sessão, ela aparece nesta lista. | Os compromissos que você adicionar aparecerão nesta lista. |
| 80 | `routine/pages/agenda.page.ts` | Ver anteriores; Esconder anteriores | Ver compromissos anteriores; Ocultar compromissos anteriores |
| 81 | `routine/pages/agenda.page.ts` | Nada marcado para este dia | Não há compromissos neste dia |
| 82 | `routine/components/agenda-entry.component.ts` | Já passou | Horário encerrado |
| 83 | `care/pages/psychologist.page.ts` | Como você prefere? | Qual formato você prefere? |
| 84 | `care/pages/psychologist.page.ts` | Qual horário? | Escolha o dia e o horário |
| 85 | `care/pages/psychologist.page.ts` | Ver ou mudar esta conversa | Ver ou alterar esta conversa |
| 86 | `care/pages/psychologist.page.ts` | Sem horários nesse formato | Não há horários neste formato |
| 87 | `care/state/care-labels.ts` | Não sei | Ainda não sei |
| 88 | `care/state/care-labels.ts` | Pelo celular ou computador, de onde você estiver. | Pelo celular ou pelo computador, de onde você estiver. |
| 89 | `care/state/care-labels.ts` | O psicólogo vai até você, se for seguro e adequado. | O psicólogo vai até você, se o local for seguro e adequado. |
| 90 | `care/state/care-labels.ts` | Cancelar libera o horário. Não há custo. | O cancelamento libera o horário. Não há custo. |
| 91 | `care/state/care-labels.ts` | Esse horário acabou de ser reservado. Escolha outro. | Este horário acabou de ser reservado por outra pessoa. Escolha outro horário. |
| 92 | `care/state/care-hub.service.ts` | Veja como o seu cansaço tem andado e conte como você está. | Acompanhe o seu nível de cansaço e registre como você está. |
| 93 | `my-wellbeing/state/wellbeing-copy.ts` | Aqui você vê como o seu cansaço tem andado. Quem faz as perguntas é a equipe de psicologia. Você não precisa preencher nada. | Aqui você acompanha o seu nível de cansaço. As perguntas são feitas pela equipe de psicologia. Você não precisa preencher nada. |
| 94 | `my-wellbeing/state/wellbeing-copy.ts` | Em qualquer faixa, a equipe está aqui para conversar com você. | Em qualquer faixa, a nossa equipe está à disposição para conversar com você. |
| 95 | `my-wellbeing/state/wellbeing-copy.ts` | A equipe vai combinar a próxima conversa com você. | A nossa equipe agendará a próxima conversa com você. |
| 96 | `my-wellbeing/state/wellbeing-copy.ts`, `my-wellbeing/pages/my-wellbeing.page.ts` | Combinar um horário | Agendar um horário |
| 97 | `my-wellbeing/state/wellbeing-copy.ts` | Se você não concorda com algo que a equipe decidiu a partir dos seus resultados, conte aqui. O psicólogo responde por escrito. | Se você não concorda com uma decisão da equipe baseada nos seus resultados, descreva aqui. O psicólogo responde por escrito. |
| 98 | `my-wellbeing/pages/my-wellbeing.page.ts` | Pedir revisão; Pedir revisão de uma decisão | Solicitar revisão; Solicitar revisão de uma decisão |
| 99 | `my-wellbeing/pages/my-wellbeing.page.ts` | O que você quer que a equipe reveja? | O que você deseja que a equipe reveja? |
| 100 | `groups/pages/groups.page.ts` | Quero participar | Participar |
| 101 | `groups/pages/groups.page.ts` | Não encontramos este encontro. | Este encontro não foi encontrado. |
| 102 | `groups/pages/groups.page.ts` | A programação é montada todo mês. Volte em breve. | A programação é definida a cada mês. Consulte novamente em breve. |
| 103 | `groups/pages/groups.page.ts` | Você deixa de participar. A sua vaga volta para outra pessoa. | Você deixa de participar e a sua vaga fica disponível para outra pessoa. |
| 104 | `groups/state/group-copy.ts` | Para aprender e trocar | Para aprender e compartilhar |
| 105 | `content/pages/content.page.ts` | Não encontramos esta leitura. | Esta leitura não foi encontrada. |
| 106 | `network/pages/provider.page.ts` | Pedir serviço | Solicitar serviço |
| 107 | `network/pages/provider.page.ts` | Prefere falar direto com {nome}? | Se preferir, fale diretamente com {nome}: |
| 108 | `network/state/network-copy.ts` | Enviamos ao profissional só o seu nome, o seu contato e o que você precisa. | Enviamos ao profissional somente o seu nome, o seu contato e o que você precisa. |
| 109 | `network/state/network-copy.ts` | Home care | Atendimento domiciliar |
| 110 | `network/state/network-copy.ts` | Concluído: avalie | Concluído: aguardando a sua avaliação |
| 111 | `network/pages/orders.page.ts` | Precisa da sua avaliação | Aguardando a sua avaliação |
| 112 | `network/pages/orders.page.ts` | Quer contar mais? | Deseja acrescentar um comentário? |
| 113 | `network/pages/orders.page.ts` | Sua avaliação ajuda outras famílias. O profissional não vê o seu nome. | A sua avaliação ajuda outras famílias. O profissional não vê o seu nome. |
| 114 | `ui/cg-rating-pair.component.ts` | Como foi o serviço? | Como você avalia a qualidade do serviço? |
| 115 | `ui/cg-rating-pair.component.ts` | Como foi a pontualidade e o atendimento? | Como você avalia a pontualidade e o atendimento? |
| 116 | `network/pages/orders.page.ts` | O profissional deixa de receber o seu pedido. Você pode pedir de novo quando quiser. | O profissional deixa de receber o seu pedido. Você pode fazer um novo pedido quando quiser. |
| 117 | `network/pages/search.page.ts` | Lado a lado | Comparação de profissionais |
| 118 | `network/pages/search.page.ts` | Só quem atende em casa | Somente atendimento em casa |
| 119 | `network/pages/search.page.ts` | Ninguém atende em casa em {categoria} | Nenhum profissional de {categoria} atende em casa |
| 120 | `network/pages/search.page.ts` | Desligue o filtro para ver todas as opções. | Desative o filtro para ver todas as opções. |
| 121 | `network/pages/search.page.ts` | Você já escolheu 3. Desmarque um para comparar outro. | Você já selecionou 3 profissionais. Desmarque um para comparar outro. |
| 122 | `network/pages/search.page.ts` | Nada encontrado para {nome} | Nenhum resultado para {nome} |
| 123 | `network/pages/search.page.ts` | Nenhuma opção em {categoria} por enquanto | Ainda não há opções em {categoria} |
| 124 | `network/pages/network-door.page.ts` | Compare as opções por necessidade. | Compare os profissionais de acordo com a sua necessidade. |
| 125 | `card/pages/card.page.ts` | Mostre o número no balcão do parceiro. | Apresente o número no balcão do parceiro. |
| 126 | `card/pages/card.page.ts` | Ainda não há parceiros por aqui | Ainda não há parceiros cadastrados |
| 127 | `plan/pages/plan.page.ts` | Escolha com calma. Antes de confirmar, você vê o que muda. | Compare com tranquilidade. Antes de confirmar, você verá o que muda. |
| 128 | `plan/pages/plan.page.ts` | Ver tudo que inclui | Ver tudo o que o plano inclui |
| 129 | `plan/state/plan-copy.ts` | Se mudar de ideia, é só mudar de plano de novo. | Se você mudar de decisão, basta alterar o plano novamente. |
| 130 | `plan/state/plan-copy.ts` | Vale hoje. | A mudança vale a partir de hoje. |
| 131 | `plan/state/plan-copy.ts` | Até lá tudo continua. Nessa data o cartão deixa de valer e o plano vira Livre. | Até essa data, nada muda. Nessa data, o cartão deixa de valer e o plano passa a ser o Livre. |
| 132 | `plan/ui/plan-board.component.ts` | Os quatro planos. Role para o lado para ver todos. | Os quatro planos. Deslize para o lado para ver todos. |
| 133 | `privacy/pages/privacy.page.ts` | Pedir uma cópia dos meus dados | Solicitar uma cópia dos meus dados |
| 134 | `privacy/pages/privacy.page.ts` | Pedir eliminação dos meus dados; Pedir eliminação | Solicitar a eliminação dos meus dados; Solicitar eliminação |
| 135 | `privacy/pages/privacy.page.ts` | Pedir a cópia | Solicitar a cópia |
| 136 | `privacy/pages/privacy.page.ts`, `privacy/state/privacy-copy.ts` | Você continua usando o app até a equipe concluir. | Você continua usando o aplicativo até a nossa equipe concluir o pedido. |
| 137 | `privacy/pages/privacy.page.ts` | Pedido feito. | Pedido registrado. |
| 138 | `family/pages/family.page.ts` | Tudo bem. Nada foi compartilhado. Você pode autorizar quando quiser. | Nada foi compartilhado. Você pode autorizar quando quiser. |
| 139 | `family/pages/family.page.ts` | Vai no texto; Não vai no texto | Incluído no texto; Não incluído no texto |
| 140 | `family/state/family-text.ts` | Enviado por {nome} pelo app Nexus. | Enviado por {nome} pelo aplicativo Nexus. |
| 141 | `start/pages/profile.page.ts` | Esconder (o CPF) | Ocultar |
| 142 | `start/pages/profile.page.ts` | Pode mudar quando quiser. | Você pode alterar quando quiser. |
| 143 | `start/pages/start.page.ts` | Pode mudar depois. | Você pode alterar depois. |
| 144 | `start/pages/start.page.ts` | Leva uns 5 minutos. Você pode parar e continuar depois. | Leva cerca de 5 minutos. Você pode interromper e continuar depois. |
| 145 | `start/pages/start.page.ts` | O plano Livre não custa nada e não pede cartão. | O plano Livre não tem custo e não exige cartão. |
| 146 | `start/pages/start.page.ts` | Já tenho conta | Já tenho uma conta |
| 147 | `start/pages/start.page.ts` | Começar de novo | Recomeçar o cadastro |
| 148 | `start/pages/start.page.ts` | Confira e termine | Confira e conclua |
| 149 | `start/pages/start.page.ts` | Os remédios você cadastra depois, em Rotina. | Você poderá cadastrar os remédios depois, em Rotina. |
| 150 | `start/pages/start.page.ts` | Se você disser não; Se mudar de ideia | Se você não autorizar; Se você mudar de decisão |
| 151 | `start/pages/start.page.ts` | Se você não abrir esta parte, tudo fica em "Decidir depois". Você muda quando quiser. | Se você não abrir esta parte, as autorizações ficam como "Decidir depois". Você pode alterá-las quando quiser. |
| 152 | `start/pages/start.page.ts` | Vamos começar | Criar a sua conta |
| 153 | `ui/cg-text-size.component.ts` | Assim fica o texto no seu aplicativo. | O texto do aplicativo ficará assim. |
| 154 | `src/app/features/auth/pages/login.page.ts` | Você saiu. Até a próxima. | Você saiu do aplicativo. |
| 155 | `guide/state/guide-content.ts` | Saiba o que fazer numa emergência | Saiba o que fazer em uma emergência |
| 156 | `guide/state/guide-content.ts` | Na hora do susto, ter o caminho pronto faz diferença. | Em um momento de urgência, ter o caminho definido faz diferença. |
| 157 | `guide/state/guide-content.ts` | Deixe a lista de remédios e os documentos fáceis de achar. | Deixe a lista de remédios e os documentos em um local de fácil acesso. |
| 158 | `guide/state/guide-content.ts` | Em um lugar fácil de achar: | Em um local de fácil acesso: |
| 159 | `guide/state/guide-content.ts` | Anote o que mais preocupa você agora, para tirar da cabeça. | Anote o que mais preocupa você agora, para organizar as ideias. |
| 160 | `guide/state/guide-content.ts` | Ninguém dá conta sozinho por muito tempo. | Ninguém consegue cuidar sozinho por muito tempo. |
| 161 | `guide/state/guide-content.ts` | Vale na hora, no aplicativo inteiro. | A mudança vale imediatamente, em todo o aplicativo. |
| 162 | `guide/state/guide-content.ts` | Me sinto muito cansado(a). Isso é normal? | Sinto muito cansaço. Isso é normal? |
| 163 | `guide/state/guide-content.ts` | Dúvidas sobre saúde, remédios e tratamento são com os profissionais que acompanham a pessoa. | Dúvidas sobre saúde, remédios e tratamento devem ser levadas aos profissionais que acompanham a pessoa. |
| 164 | `guide/state/guide-content.ts` | Suspeito de violência ou maus-tratos contra a pessoa idosa. O que eu faço? | Suspeito de violência ou maus-tratos contra a pessoa idosa. O que devo fazer? |
| 165 | `guide/state/guide-content.ts` | Tire tapetes soltos e objetos do caminho. | Retire tapetes soltos e objetos do caminho. |
| 166 | `today/pages/today.page.ts` | Manter como está | Manter a resposta |
| 167 | `groups/pages/groups.page.ts` | Você está na lista de espera, posição {n}. Avisamos quando abrir uma vaga. | Você está na lista de espera, na posição {n}. A Nexus avisa você quando uma vaga for aberta. |
| 168 | `groups/state/group-copy.ts` | O pagamento é combinado depois. No protótipo não há cobrança. | A forma de pagamento é definida depois, com a nossa equipe. No protótipo, não há cobrança. |
| 169 | `care/state/care-labels.ts` | O pagamento é combinado direto no atendimento. No protótipo não há cobrança. | O pagamento é feito diretamente no atendimento. No protótipo, não há cobrança. |
| 170 | `network/pages/provider.page.ts` | Pedido enviado. A equipe avisa você quando o profissional responder. | Pedido enviado. A nossa equipe avisa você quando o profissional responder. |
| 171 | `guide/state/guide-content.ts` | Respire: ninguém sabe tudo no começo | Um passo de cada vez: ninguém sabe tudo no início |
| 172 | `routine/pages/medications.page.ts` | Informe a hora em que você deu. | Informe a hora em que o remédio foi administrado. |
| 173 | `src/app/core/network/caregiver-network.service.ts` | Conte em uma frase o que você precisa. | Descreva, em uma frase, o que você precisa. |
| 174 | `src/app/core/network/caregiver-network.service.ts` | Só dá para avaliar um serviço concluído. | Só é possível avaliar um serviço concluído. |
| 175 | `src/app/core/care/dose-check.service.ts` | Só dá para marcar o remédio de hoje ou de um dia que já passou. | Só é possível registrar o remédio de hoje ou de um dia anterior. |
| 176 | `src/app/core/care/wellbeing-check.service.ts` | Para anotar como você está, precisamos da sua autorização de dados de saúde. | Para registrar como você está, é necessária a sua autorização de dados de saúde. Você pode autorizar em Privacidade. |
| 177 | `privacy/state/privacy-copy.ts` | A equipe vai responder em breve | A nossa equipe responderá em breve |
| 178 | `help/state/nexus-messages.service.ts` | Recebemos a sua mensagem. Respondemos em até 24 horas úteis. | A sua mensagem foi recebida. A nossa equipe responde em até 24 horas úteis. |
| 179 | `network/pages/orders.page.ts` | Pedido cancelado. Você pode pedir de novo quando quiser. | Pedido cancelado. Você pode fazer um novo pedido quando quiser. |
| 180 | `network/pages/search.page.ts`, `network/pages/provider.page.ts` | Em destaque | sai do aplicativo do cuidador; no lugar, o selo "Profissional bem avaliado" (seção E) |

As mensagens de erro têm catálogo próprio (seção F.6, 91 linhas). Aqui ficam só as que a amostra do PM cita. O glossário
cobre os 57 textos da amostra do `docs/22-rodada-pm.md` (AC-R27-66): os que são erro estão em F.6.

### I.4 O que NÃO muda

| Texto | Por quê |
|---|---|
| Hoje, Rotina, Cuidar de mim, Rede, Mais | rótulos da navegação, aprovados pelo dono |
| Ajuda agora | nome do botão do cabeçalho e da tela, aprovado |
| Terapia em grupo, Capacitação, Encontros | termos aprovados (decisões 8 e 9) |
| Como estou, Conteúdos, Conversar com um psicólogo | nomes das portas de Cuidar de mim |
| Meus pedidos, Cartão Nexus, Buscar | nomes das portas da Rede ("Meus pedidos" fica, mesmo com "Solicitar serviço" no botão) |
| Meu plano, Meu perfil, Família, Privacidade e meus dados, Falar com a Nexus, Começando a cuidar, Perguntas frequentes | nomes das telas de Mais |
| Você, Quem você cuida, Seu dia a dia | nomes dos blocos do perfil e do cadastro |
| Muito mal, Mal, Mais ou menos, Bem, Muito bem | o humor é dito com as palavras da própria pessoa; formalizar afasta |
| Estou muito mal ou penso em me machucar | título em primeira pessoa do cartão do CVV, validado pelo CS/CX; a pessoa se reconhece na frase |
| Para você, Seu canal preferido, Do seu plano | etiquetas curtas já aprovadas |
| Autorizo; Agora não; Não autorizar | resposta de consentimento precisa ser curta e inequívoca |
| Sou cuidador(a); Sou da equipe Nexus | as duas portas da entrada |
| On-line; No espaço de coworking; Em casa | os três formatos (RN-ATD-02) |
| conta como perdida | redação combinada para a falta, sem a palavra "falta" na tela |
| Em emergência, ligue 192 | frase de segurança, já no padrão |
| "Voltar" com seta (navegação e passo anterior) | só o "Voltar" de rodapé de folha muda |
| não é um diagnóstico | a única frase em que a palavra é permitida (`scripts/check-core.mjs`) |

### I.5 Termos vetados por serem rebuscados (AC-R27-73)

Formal não é juridiquês. Estes termos não entram em texto de tela:

| Não usar | Usar |
|---|---|
| prezado(a), caro(a) | (sem vocativo) |
| solicitamos, informamos que, comunicamos | a frase direta, com "você" |
| mediante | com, por |
| outrossim, ademais | também |
| supracitado, referido, o mesmo | o nome da coisa |
| a fim de, com o intuito de | para |
| caso (no começo da frase) | se |
| efetuar, realizar (o cadastro, o pagamento) | fazer, cadastrar, pagar |
| visualizar | ver |
| acessar | abrir, entrar |
| clicar | tocar |
| usuário | você |
| favor, por gentileza, por favor | o imperativo cortês sozinho ("Informe", "Escolha") |
| inválido, incorreto, erro (em mensagem) | o que houve e como resolver (seção F.6) |

### I.6 Termos que entram no `scripts/check-core.mjs` (AC-R27-75)

Para nunca voltarem ao texto de interface do aplicativo do cuidador e da entrada (palavra ou expressão inteira, sem
diferenciar maiúsculas): "a gente", "Dei", "de graça", "jeito", "é só", "dá conta", "tirar da cabeça", "na hora do susto",
"Só dá para", "de novo", " app " (como palavra solta) e "Tudo bem." no começo de aviso. Os testes passam a afirmar os
textos novos (AC-R27-76).

---

## J. Contraste

### J.1 Como foi calculado

Critérios do PM: AC-R27-77 a 83. Luminância relativa da WCAG (a mesma conta de `scripts/check-caregiver-a11y.mjs`), sobre os valores de
`src/styles/_tokens.scss` e `src/styles/_caregiver.scss`. Metas: 4,5:1 para texto normal; 3:1 para texto grande, ícone e
contorno de controle; **7:1 para texto de leitura** quando a paleta permite (público de 50 anos ou mais). O azul e o
dourado da marca não mudam: mudam as tintas de texto sobre eles.

### J.2 Pares que mudam

| N | Par (texto sobre fundo) | Onde aparece | Hoje | Meta | Valor novo | Novo |
|---|---|---|---|---|---|---|
| 1 | `--text-disabled` `#a5b0bb` sobre `--surface-sunken` `#f0ede5` | botão desabilitado (`.btn[disabled]`) e campo desabilitado | **1,88** | 4,5 | `--cg-disabled-fg` `#5a6673` sobre `--cg-disabled-bg` `#f0ede5` (e a regra F.5: quase nenhum botão desabilitado), com contorno tracejado de 1 px em `--cg-border-control` como segundo sinal além da cor (AC-R27-80) | 5,01 |
| 2 | `--cg-border` `#d8d4c8` sobre `#ffffff` | único contorno de `.cg-choice`, `.nx-chip`, `.cg-text-size__option`, `.routine-chip`, `.routine-time` | **1,48** | 3 | `--cg-border-choice` (`--nx-slate-500`, `#7b8794`) | 3,66 (3,36 sobre o fundo da página) |
| 3 | dica da chave desabilitada: `#3f4a56` com `opacity: 0.7` sobre `#ffffff` | `.cg-switch[disabled]` (`_caregiver.scss`, linha 889); a mesma regra vale para o `opacity: 0.45` de `src/styles/components/_forms.scss`, linha 237, dentro de `.cg-app` (AC-R27-80) | **3,99** | 4,5 | sem `opacity`; texto em `--cg-disabled-fg` `#5a6673` | 5,86 |
| 4 | `--text-placeholder` `#6b7683` sobre `--cg-bg` `#f7f5f0` | texto de exemplo dentro de campo (busca das Perguntas frequentes) | **4,24** (4,62 sobre branco) | 4,5 | `var(--nx-slate-600)` `#5a6673` dentro de `.cg-app` | 5,38 (5,86 sobre branco) |
| 5 | `--cg-text-soft` `#3f4a56` sobre `--cg-sec-rede-strong` `#cfd8ea` | texto secundário dentro de selo, emblema e herói da Rede | 6,31 | 7 | `#36414c` | 7,27 |
| 6 | `--cg-text-soft` `#3f4a56` sobre `--cg-sec-mais-strong` `#e4e0d3` | o mesmo, em Mais | 6,84 | 7 | `#36414c` | 7,88 |
| 7 | `--cg-text-soft` `#3f4a56` sobre `--cg-sec-rotina-strong` `#d3e7db` | o mesmo, em Rotina | 6,98 | 7 | `#36414c` | 8,04 |
| 8 | `--cg-sec-rotina-ink` `#1f5a3f` sobre `--cg-sec-rotina-strong` `#d3e7db` | título do herói de Rotina (pior ponto do gradiente), selo, emblema, aba atual | 6,26 | 7 | `#1a4f37` | 7,32 (8,46 sobre a tinta clara) |
| 9 | `--cg-sec-cuidar-ink` `#6e520f` sobre `--cg-sec-cuidar-strong` `#f3e5bc` | herói, selo e emblema de Cuidar de mim; selo "Terapia em grupo" | 5,82 | 7 | `#5a4409` | 7,39 |
| 10 | `--cg-sec-cuidar-ink` `#6e520f` sobre `--cg-sec-cuidar-tint` `#fbf5e4` | cartões e estado vazio de Cuidar de mim | 6,70 | 7 | `#5a4409` | 8,51 |
| 11 | `--cg-sec-mais-ink` `#3f4a56` sobre `--cg-sec-mais-strong` `#e4e0d3` | herói e emblema de Mais | 6,84 | 7 | `#343f4a` | 8,13 |
| 12 | `--cg-ok-fg` `#17613d` sobre `--cg-ok-bg` `#e9f6ef` | "Administrado às 07:37", avisos de sucesso, selo "Avaliado" | 6,71 | 7 | `#145236` | 8,25 |
| 13 | `--nx-gold-800` `#6e520f` sobre `--nx-gold-100` `#f5eacb` | selo dourado (`.cg-seal--gold`): "Profissional bem avaliado", "Do seu plano" | 6,09 | 7 | `--cg-seal-gold-fg` (`--nx-gold-900`, `#4a380a`) | 9,41 |
| 14 | `--cg-link` `#235a87` sobre tintas | link dentro de aviso, cartão tintado e herói: sobre `#f0ede5` 6,22; `#f3e5bc` 5,81; `#d3e7db` 5,63; `#e4e0d3` 5,51; `#fdeeec` 6,46 | 5,51 a 6,46 | 7 | `var(--nx-blue-800)` `#1b4669` | 8,44; 7,87; 7,63; 7,48; 8,75 |
| 15 | branco sobre `--cg-acc-solid` | texto sobre cor cheia: ficha ativa (`.nx-chip[aria-pressed='true']`), mês do bloco de data (`.conv__mon`), necessidade escolhida (`.nx-cat[aria-pressed='true']`). Hoje 5,43; Rotina 5,20; Cuidar 5,16; Mais 5,86 | 5,16 a 5,86 | 7 | o fundo de **texto** sobre cor cheia passa a ser `--cg-acc-ink` (o `--cg-acc-solid` fica para anel, barra e ícone, que pedem 3:1) | 9,87; 9,47; 9,27; 10,74 |
| 16 | tintas do humor sobre o fundo de cada uma | rótulo sob a carinha (`.cg-mood__label`): 2 `#2d6ea3` 4,65; 3 `#7a5c0f` 5,43; 4 `#2a7050` 5,15; 5 `#1b6f44` 5,18 | 4,65 a 5,43 | 6 | 2 `#235a87`; 3 `#6e520f`; 4 `#256546`; 5 `#17613d` | 6,24; 6,35; 6,01; 6,27 |
| 17 | `--text-muted` `#5a6673` sobre `#ffffff` | "(opcional)" ao lado do rótulo (`.field__opt`) | 5,86 | 7 | `var(--cg-text-soft)` dentro de `.cg-app` | 10,41 |
| 18 | `--cg-late-icon` `#b87500` sobre `--cg-late-bg` `#fff5dc` | relógio de 16 px do "Ainda não registrado" | 3,47 | 3 (passa, com folga curta) | `var(--nx-amber-700)` `#8f5200` | 5,73 |

Com o `--cg-text-soft` novo, o texto secundário fica assim nos fundos mais usados: branco 10,41; fundo da página 9,55;
`--cg-surface-sunken` 8,90; `--cg-ok-bg` 9,37; `--cg-late-bg` 9,59; `--cg-care-bg` 9,47.

### J.3 Pares conferidos que ficam como estão

| Par | Onde | Razão | Meta |
|---|---|---|---|
| `--cg-text` `#28323d` sobre branco, fundo da página e fundo rebaixado | corpo do texto | 13,01; 11,94; 11,12 | 7 |
| `--cg-heading` `#1b4669` sobre branco e fundo da página | títulos | 9,87; 9,06 | 7 |
| `--cg-text` sobre as tintas fortes das cinco seções | frase de apoio do herói | de 9,09 a 10,38 | 7 |
| `--cg-sec-hoje-ink` sobre `--cg-sec-hoje-strong`; `--cg-sec-rede-ink` sobre `--cg-sec-rede-strong` | herói e selos de Hoje e da Rede | 7,70; 8,44 | 7 |
| branco sobre `--cg-action` `#235a87` | botão principal | 7,28 | 7 |
| `--nx-blue-800` sobre `--nx-blue-50` | botão secundário, "Ajuda agora", etiqueta, aviso de cuidado | 8,99 | 7 |
| branco sobre `--cg-danger-solid` `#b42318` | botão de eliminar (texto de 18 px, peso 600) | 6,57 | 4,5 |
| `--cg-error-fg` `#7a1a12` sobre `--cg-error-bg` e sobre branco | erro de campo, resumo e aviso de erro | 9,38; 10,58 | 7 |
| `--cg-error-icon` `#b42318` sobre `--cg-error-bg` e sobre branco | ícone do erro e borda do campo | 5,83; 6,57 | 3 |
| `--cg-late-fg` `#6b3d00` sobre `--cg-late-bg` | "Ainda não registrado", "Horário encerrado" | 8,44 | 7 |
| `--cg-soft-fg` sobre `--cg-soft-bg` | aviso neutro e selo neutro | 7,72 (8,90 com o valor novo) | 7 |
| branco sobre `--cg-emergency-bg` `#133350` | aviso de emergência e barra de segurança do assistente | 12,99 | 7 |
| `#f1f5f9` sobre `--nx-slate-900`; ação `#9ccaf0` | aviso rápido e o "Desfazer" | 15,02; 9,49 | 7; 4,5 |
| etiquetas de plano (Livre, Essencial, Cuida, Sustenta) | `.cg-plan-tag` | 6,71; 6,31; 8,00; 6,58 | 4,5 (14 px, peso 600; as cores são as da tabela de planos e não mudam) |
| `--cg-border-control` `#6b7783` sobre branco, `--cg-ok-bg`, `--cg-care-bg` e `--cg-surface-sunken` | contorno de campo e da caixa "Administrado" | 4,57; 4,11; 4,16; 3,91 | 3 |
| `--cg-ok-icon` `#1f7a4d` sobre `--cg-ok-bg`; branco sobre `--cg-ok-icon` | caixa marcada e o visto | 4,78; 5,32 | 3 |
| cor cheia das seções sobre branco e sobre a tinta forte | anel de progresso e barra de passo | de 4,01 a 8,11 | 3 |
| estrela cheia `--nx-gold-700` e vazia `--nx-slate-500` sobre branco | estrelas decorativas | 5,16; 3,66 | 3 |
| dia de outro mês `#6b7783` sobre branco | calendário (`.cg-cal__day.is-other`) | 4,57 | 4,5 (passa por pouco; é informação secundária) |
| anel de foco `--cg-focus` `#133350` sobre branco e sobre a tinta mais escura | foco de 3 px | 12,99; 10,36 | 3 |
| bolhas do assistente (seção H): `--cg-text` sobre branco; branco sobre `--nx-blue-800` | conversa | 13,01; 9,87 | 7 |

### J.4 Exceções à meta de 7:1

Pares que ficam entre 4,5:1 e 7:1 por escolha (AC-R27-77 pede a lista). Nenhum é parágrafo de leitura.

| Par | Razão | Por que fica |
|---|---|---|
| branco sobre `--cg-danger-solid` `#b42318` | 6,57 | cor de perigo do design system; só em botão (18 px, peso 600), que esta rodada quase não usa mais |
| etiquetas de plano (`.cg-plan-tag`) | 6,31 a 8,00 | as cores são as da tabela de planos, que não muda |
| rótulo do humor (`.cg-mood__label`) | 6,01 a 6,35 | cinco tintas calmas distintas; cada rótulo vem com a carinha e o visto |
| link (`--cg-link` novo) sobre `--cg-sec-rede-strong` `#cfd8ea` | 6,90 | só dentro do herói da Rede, onde o link usa a tinta da seção (8,44) |
| dia de outro mês no calendário | 4,57 | informação secundária; o dia continua tocável e com nome acessível |
| estado desabilitado (`--cg-disabled-fg` sobre `--cg-disabled-bg`) | 5,01 | acima dos 3:1 do AC-R27-80; o controle traz também o contorno tracejado e o texto que explica |

### J.5 O que entra no `pnpm run check:a11y`

Os pares pedidos no AC-R27-82 (ajuda de campo, texto de exemplo, desabilitado, texto sobre cada tinta de seção, selo, mensagem de erro e caixa de marcação), ou seja: os 18 pares da tabela J.2 com as metas novas (7 nos de leitura), mais: a bolha da pessoa, a barra de segurança, a ficha de
dia e a ficha de horário escolhidas (branco sobre `--cg-acc-ink` nas cinco seções), a caixa "Administrado" (contorno sobre
os quatro fundos) e o selo dourado. A regra de alvos ganha `.cg-dose__check`, `.cg-sheet__close`, `.cg-day`, `.cg-time`,
`.cg-kind`, `.cg-chip` e `.cg-chat__sos` (todos com 3rem ou mais).

---

## K. Revisão geral de usabilidade: os 15 problemas que sobram

Depois de A a J. Em ordem de importância para este público.

| N | Problema | Onde | Correção |
|---|---|---|---|
| 1 | **Data de nascimento em seletor de data nativo.** Para chegar a 1950 no celular é preciso rolar décadas; é o campo em que mais se desiste (GOV.UK recomenda três campos para datas que a pessoa sabe de cor). | `start/pages/start.page.ts`, linhas 322 e 358; `start/pages/profile.page.ts`, linhas 198 e 222 | Um `fieldset` "Data de nascimento" com três campos numéricos (`inputmode="numeric"`): Dia (2 dígitos), Mês (2), Ano (4), dica "Exemplo: 27 3 1958", um erro só para o grupo. O `datetime-local` da seção G vale para datas futuras e próximas, não para esta. |
| 2 | **Três entradas para o mesmo contato em Hoje.** O aviso da equipe (com "Prefere falar agora?"), o cartão "Prefere falar com a gente?" e o cartão "Quer falar com a gente?" podem aparecer na mesma tela, além do "Ajuda agora" do cabeçalho. | `today/pages/today.page.ts`, linhas 145 a 162 e 300 a 309 | No máximo um bloco de contato por tela: se há o aviso da equipe, ele é o único; senão, um cartão só ("Contato com a nossa equipe", com o botão "Fale conosco"). |
| 3 | **Botões desabilitados sem explicação à vista** e com contraste de 1,88:1. | `network/pages/orders.page.ts`, linha 247; `privacy/pages/privacy.page.ts`, linha 270; `family/pages/family.page.ts`, linha 142 | Regra F.5: botão sempre habilitado; o toque sem os dados mostra o erro de campo. |
| 4 | **A Rede aparece em textos de quem está no Livre** (contra a decisão 11). | `plan/state/plan-copy.ts`, linha 74 ("Rede credenciada: consultar, comparar e pedir serviço" no Livre); `guide/state/guide-content.ts`, o passo "Conheça a rede de apoio" (terceiro item e o link "Abrir a Rede") e a pergunta "Como peço um serviço da rede credenciada?" | O guia, as perguntas e a lista do plano passam pelo filtro de `state/plan-access.ts`: no Livre o passo fica só com a UBS e o CRAS, sem o link; a pergunta não aparece; a linha da Rede sai da lista do Livre. |
| 5 | **Cinco desenhos diferentes para ficha de filtro e de escolha**, cada um com seu CSS local e três deles com contorno de 1,48:1. | `.nx-chip` em `groups/pages/groups.page.ts` (linha 123) e em `content/pages/content.page.ts`; `.routine-chip` e `.routine-view__btn` em `routine/pages/agenda.page.ts` (linhas 133 e 199); `.nx-toggle` em `network/pages/search.page.ts` | Uma classe só no kit, `.cg-chip` (a mesma da seção H): 3rem, pílula, contorno `--cg-border-choice`; ativa: fundo `--cg-acc-ink`, texto branco e o visto. |
| 6 | **Seis desenhos diferentes para "abrir e fechar"** (`<details>`), alguns com o resumo serifado grande, outros como linha de lista. | `care/pages/psychologist.page.ts` (linha 203), `network/pages/orders.page.ts` (linha 145), `help/pages/help-now.page.ts` (linha 114), `privacy/pages/privacy.page.ts` (linha 153), `guide/pages/faq.page.ts` (linha 85), `guide/pages/first-steps.page.ts` (linha 106) | Um componente `app-cg-disclosure`: resumo de 3rem com seta que gira, peso 600, contagem opcional entre parênteses, conteúdo com recuo. O rótulo diz o que há dentro ("Conversas anteriores (3)"). |
| 7 | **O resultado de um fluxo aparece de três jeitos**: faixa no alto (Meus pedidos, Encontros), aviso rápido de 8 s (cancelar conversa, compromisso, perfil) ou os dois. O aviso rápido some antes de uma pessoa com leitura lenta terminar. | `network/pages/orders.page.ts` (o `banner`), `care/pages/psychologist.page.ts` (linha 620), `routine/pages/agenda.page.ts` (linhas 709 a 759), `start/pages/profile.page.ts` (linha 493) | Regra única: o resultado de um fluxo (marcar, cancelar, salvar formulário) é um `app-cg-note variant="ok"` no alto da tela, que fica até a pessoa sair, com o foco no `h1`. O aviso rápido fica só para marcações de um toque que se desfazem (dose, humor, copiar). |
| 8 | **A busca da Rede põe o campo de nome e as 10 necessidades antes do resultado.** Depois de escolher "Fisioterapia", a pessoa ainda vê os 10 ladrilhos e precisa rolar 5 linhas no celular para chegar à lista. | `network/pages/search.page.ts`, linhas 137 a 156 | Com uma necessidade escolhida, a grade recolhe para uma ficha ("Fisioterapia", com "Alterar") e a lista sobe. "Buscar pelo nome" vai para dentro de um `app-cg-disclosure` abaixo das necessidades (a maioria procura pelo que precisa, não por um nome). |
| 9 | **A Agenda abre no calendário**, que no celular mostra muito e diz pouco (um mês de números com marcas pequenas). | `routine/state/agenda-view.service.ts`, linhas 28 e 29 (padrão `calendar`) | Abaixo de 48rem o padrão passa a ser a Lista ("os próximos compromissos"); de 48rem em diante continua o calendário. A escolha da pessoa continua guardada. |
| 10 | **Formulários longos dentro de folha** (Novo remédio tem nome, dose, até 8 horários, outro horário, um botão de incluir e uma chave). | `routine/pages/medications.page.ts`, linhas 322 a 387; `start/pages/profile.page.ts`, linhas 185 a 289 | Com o rodapé fixo (B) o "Salvar" fica sempre à vista. Além disso: "Outro horário" e "Incluir horário" vão para dentro de um `app-cg-disclosure` ("Outro horário"), e a chave "Este remédio está em uso" só aparece ao editar (um remédio novo está sempre em uso). |
| 11 | **O cadastro mostra cinco perguntas e respostas para cada uma das seis autorizações** (30 blocos de texto em um passo). | `start/pages/start.page.ts`, linhas 440 a 493 | Cada autorização mostra a pergunta e uma frase ("O que vamos fazer"); "Por quê", "Quem vê", "Se você não autorizar" e "Se você mudar de decisão" ficam atrás de "Saiba mais" (`app-cg-disclosure`). A autorização de dados de saúde continua aberta por inteiro. |
| 12 | **Dois cabeçalhos de passo diferentes** no aplicativo: o cadastro usa `app-stepper` (lista de etapas), a conversa com o psicólogo usa uma barra própria. | `start/pages/start.page.ts`, linha 306; `care/pages/psychologist.page.ts`, linhas 228 a 235 | O `app-cg-steps` da seção C.2 nas duas telas: "Voltar", "Passo 2 de 5", a barra e o título. |
| 13 | **Três telas ainda usam o estado vazio antigo** (`app-empty-state`, sem ilustração e com outro espaçamento). | `network/pages/search.page.ts` (linhas 177 a 186), `card/pages/card.page.ts` (linha 150), `shell/pages/not-found.page.ts` (linha 13) | Trocar por `app-cg-empty` (ilustrações `network`, `card` e `empty`). |
| 14 | **"Sair" é um botão comum, ao lado de um link, sem confirmação.** Um toque por engano tira a pessoa do aplicativo. | `shell/pages/more-hub.page.ts` (o bloco final, com `data-role="sign-out"`), `shell/caregiver-user-menu.component.ts` | "Sair" vira o último item da tela, como ação de texto, e abre uma folha `sm` de confirmação: "Sair do aplicativo?", "Os seus dados continuam guardados. Para voltar, basta entrar novamente.", principal "Sair", texto "Continuar no aplicativo". O PM já conta esta confirmação no inventário de folhas do ponto 3. |
| 15 | **A mesma informação com dois componentes**: a situação do pedido é `app-cg-seal` na lista e `app-badge` na folha; "Atende em casa" é `app-badge` na busca e `app-cg-seal` na página do profissional; o Cartão usa `app-cg-page-header` e as telas irmãs usam `app-cg-hero`. | `network/pages/orders.page.ts` (linhas 166 e 179), `network/pages/search.page.ts` (linhas 203 a 209), `network/pages/provider.page.ts` (linhas 84 a 90), `card/pages/card.page.ts` | No aplicativo do cuidador, etiqueta é sempre `app-cg-seal` (o `app-badge` fica para a visão da equipe). O Cartão passa a usar `app-cg-hero` na forma compacta. |

---

## L. Bibliotecas

**Recomendação: não adicionar nenhuma biblioteca nesta rodada. O kit próprio (`features/caregiver-app/ui`), com o
`<dialog>` nativo e CSS, resolve tudo o que está neste documento.**

Por quê:

1. **Diálogo e foco** (o motivo de olhar para o Angular CDK): o `<dialog>` com `showModal()`, que o `app-cg-sheet` já usa
   (`shared/ui/overlay/modal.ts`), entrega de graça o que o CDK entregaria: foco preso, o resto da página inerte, Esc, camada
   de cima e devolução do foco. O que falta na folha é desenho (cabeçalho, rodapé fixo, rolagem interna), e isso é HTML e
   CSS. O CDK (`dialog`, `overlay`, `portal` e `a11y`) traria dezenas de kB a mais no pacote inicial, que hoje já está em
   671 kB, e uma segunda forma de abrir modal convivendo com a atual em 29 lugares.
2. **Animação**: tudo o que a rodada pede é entrada e saída curta (folha, visto da caixa, tela de sucesso, ficha
   escolhida), e o aplicativo já tem os quadros-chave (`cg-rise`, `cg-fade`, `cg-pop`, `cg-draw`) e o bloco único que zera
   tudo com `prefers-reduced-motion` (`src/styles/caregiver/_vida.scss`). A saída da folha se faz com `@starting-style` e
   `transition-behavior: allow-discrete`, só CSS. Uma biblioteca de animação (GSAP, Motion, Anime) acrescentaria peso e
   um segundo lugar para respeitar o movimento reduzido, para um público que pede menos movimento, não mais.
3. **Componentes prontos** (Angular Material, PrimeNG, Taiga): trazem tema, tipografia e alvos próprios (40 px por padrão no
   Material), que brigam com o alvo de 48 px, o corpo de 18 px e as tintas por seção. Seria preciso reescrever o tema inteiro
   para chegar onde o kit já está, e o `check:a11y` deixaria de enxergar as cores.
4. **Data e hora**: o seletor nativo (`datetime-local`) dispensa biblioteca de calendário e usa o controle que a pessoa já
   conhece no aparelho dela.
5. **Zero requisição externa** e fontes e ícones locais continuam garantidos sem nada novo para auditar.

O PM chega à mesma conclusão (ponto 14) e propõe um teto de 30 kB comprimidos para qualquer biblioteca nova
(AC-R27-173): esta rodada usa 0.

O que entra no lugar de uma biblioteca: sete peças novas no kit (`app-cg-steps`, `app-cg-disclosure`, `.cg-chip`,
`.cg-day` e `.cg-time`, `.cg-kind`, `.cg-chat`, a folha redesenhada) e três ícones do Lucide que já está no projeto.

Quando reavaliar: se o produto ganhar um seletor com busca (combobox), um menu com submenu ou arrastar e soltar, vale
trazer **só** `@angular/cdk/listbox` ou `@angular/cdk/drag-drop`, por importação de entrada única, e medir o pacote antes.

---

## Anexo: o que o DEV e o QA conferem

| Item | Marcações de teste que continuam | Marcações novas |
|---|---|---|
| A | `.cg-dose`, `.is-given`, `.is-late`, `.cg-dose--large` | `.cg-dose__check`, `.cg-dose__input`, `.cg-dose__at`; saídas `given` e `undo`; sai `.cg-dose__action` e `.cg-dose__undo` |
| B | `.cg-sheet`, `.cg-sheet__title`, `.cg-sheet__body`, `[cgSheetActions]`, `initialFocus` | `.cg-sheet__header`, `.cg-sheet__close`, `.cg-sheet__footer`, `.cg-sheet__status`, `[cgSheetStatus]`, `size`, `tone`, `lead`; sai `.cg-sheet__panel` e `.cg-sheet__actions` |
| C | `start-booking`, `formats`, `days`, `slot`, `room`, `summary`, `summary-when`, `summary-who`, `summary-how`, `summary-place`, `summary-price`, `summary-included`, `summary-total`, `summary-quota`, `summary-notice`, `summary-effect`, `summary-error`, `confirm-booking`, `confirmation`, `data-step-heading` | `who-filter`, `times`; o modo `done` |
| D | `evaluate`, `send-evaluation`, `missing` (agora dentro de cada pergunta) | `thanks` |
| E | `rating` | `well-rated` |
| F | `.field__error`, `.error-summary`, `.cg-note--error` | `.cg-note--compact`, `.error-summary__list`; a função `failureText` |
| G | `#apt-title`, `#apt-place`, `#apt-kind` (agora no grupo de ícones) | `#apt-when` (saem `#apt-date` e `#apt-time`), `.cg-kind`, `.cg-when-echo` |
| H | | rota `/cuidador/ajuda-agora/assistente`; `.cg-chat__log`, `.cg-chat__sos`, `.cg-chat__urgent` |
| J | `pnpm run check:a11y` passa | os pares de J.4 |
| Todos | `node scripts/check-core.mjs` passa (sem travessão, sem ponto de exclamação, sem emoji, sem as palavras proibidas) | |
