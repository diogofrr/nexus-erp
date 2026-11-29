# Rodada de 27/11/2026: entrega do DEV, lote B1 (kit e telas, primeira parte)

Fonte: `docs/22-rodada-pedido.md` (pedido do dono, decisões e respostas do líder, que vencem o PM e o UX),
`docs/22-rodada-dev-a.md` (contrato do lote A), `docs/22-rodada-pm.md` (critérios `AC-R27-NN`) e `docs/22-rodada-ux.md`
(seções A, B, D, E, F e G). Ponto de partida: commit `5eb4e22`, árvore limpa.

Escopo do lote B1, no aplicativo do cuidador (`src/app/features/caregiver-app`): pontos 2 (dose), 3 (folhas), 5 (avaliação
do serviço da rede), 6 (selo, parte de tela), 11 (Livre sem Rede, parte de tela), 12 (compromisso por ícone e "Quando") e
13 (erros). Ficam com o lote B2: `care/pages/psychologist.page.ts`, `groups/pages/groups.page.ts`, os pontos 4, 8, 9 e 10
(marcação de conversa, encontros e assistente de ajuda). Ficam com o lote C: a varredura de linguagem, o contraste, os
tokens e a remoção do estilo morto.

## 1. Resultado das verificações

| Verificação | Resultado |
|---|---|
| Suíte inteira (`ng test --watch=false`) | verde: 170 arquivos e 2444 testes (antes: 169 e 2416). Foram 2 execuções completas das 3 permitidas |
| `pnpm run typecheck` | sem erro |
| `node scripts/check-core.mjs` | ok |
| `pnpm run check:a11y` | ok (278 conferências; antes 267) |
| `ng build` | sem erro e SEM aviso. O aviso de orçamento de `ui/cg-calendar.component.ts` (4,06 kB de 4,00 kB) saiu: as cinco marcas de forma e cor deram lugar a uma regra de ícone |
| Fim de linha | nenhum arquivo mudou de CRLF para LF nem o contrário (conferido contra o índice do git) |

Não foi rodado: servidor (`ng serve`). Sem commit e sem push.

## 2. O que mudou, por ponto

### Ponto 3: uma anatomia para toda folha (UX B)

- `ui/cg-sheet.component.ts`: cabeçalho fixo (`header.cg-sheet__header`) com o título `h2` (ligado por `aria-labelledby`), a
  frase de apoio opcional e o botão "Fechar" de 48 px; corpo que rola sozinho (`.cg-sheet__body`, com sombra de borda);
  faixa da mensagem da ação (`.cg-sheet__status`); rodapé fixo (`footer.cg-sheet__footer`). Saíram `.cg-sheet__panel` e
  `.cg-sheet__actions`. Entradas novas, todas opcionais: `size` (`sm` ou `md`), `tone` (`default` ou `danger`), `lead` e a
  projeção `cgSheetStatus`. `[cgSheetActions]` e `initialFocus` continuam. O corpo que rola sem controle focável vira
  região com foco (`tabindex="0"`, `role="region"`).
- `ui/cg-contact-dialog.component.ts`: "Fale conosco" (antes "Como falar com a gente"), com um item por canal vindo de um
  só `ng-template`, o selo "Seu canal preferido", "Ver outros canais" e "Ocultar outros canais", uma linha de segurança no
  lugar dos dois avisos empilhados e o rodapé "Fechar". De 768 px em diante os quatro canais aparecem (CSS).
- Folhas refeitas no padrão (título, tamanho, rodapé com no máximo um botão principal, ação segura com nome próprio, ação
  destrutiva em perigo suave, foco inicial na ação segura nas confirmações):
  `routine/pages/agenda.page.ts` (detalhe, formulário e "Excluir este compromisso?"), `routine/pages/medications.page.ts`
  (formulário e "Alterar o horário da administração"), `network/pages/orders.page.ts` (detalhe em lista de fatos, cancelar,
  avaliar e agradecer), `network/pages/provider.page.ts` ("Solicitar serviço", com `lead`), `network/pages/search.page.ts`
  ("Comparação de profissionais"), `plan/pages/plan.page.ts` (o que inclui; mudar e cancelar, com "Manter meu plano" e
  `tone="danger"` no cancelamento), `privacy/pages/privacy.page.ts` (as seis folhas), `my-wellbeing/pages/my-wellbeing.page.ts`
  (as quatro folhas; as faixas viraram lista de definição), `start/pages/profile.page.ts` (os três títulos novos e
  "Cancelar"), `help/ui/call-number-sheet.component.ts` (`sm`, aviso de protótipo em frase pequena, "Fechar") e
  `ui/kit/caregiver-kit.page.ts` (o catálogo mostra leitura, formulário e confirmação).
- A confirmação de Sair (`shell/caregiver-sign-out.service.ts`) não abre diálogo nenhum (só usa `DialogService.cancelAll`),
  como o UX B.4 já registrava: nada a mudar.

### Ponto 13: três padrões de erro e a frase única (UX F)

- Erro de campo: o bloco `.field__error` foi redesenhado dentro de `.cg-app` (caixa rosada, ícone de 20 px, texto de 16 px
  em peso 600, sem a sombra extra no campo). Para grupo de opções e caixa única nasceu `ui/cg-field-error.component.ts`
  (`app-cg-field-error`), que usa o MESMO bloco. Saíram os erros desenhados à mão: `.profile-error`, `.start-error`,
  `.nx-missing`, `.family-reason`, `.priv__hint` e os dois `<span class="field__error">` montados nas páginas.
- Resumo: `shared/ui/forms/error-summary.component.ts` ganhou a entrada `action` (o verbo do botão). Com ela o resumo só
  existe com 2 erros ou mais, tem ícone, o título "Confira N campos antes de salvar" e a lista com a mesma frase de cada
  campo e o link; o foco vai ao primeiro campo com problema (com um erro só, direto ao campo). Sem `action`, a equipe
  continua igual (AC-R27-166). A versão `short` deixou de ser usada no cuidador.
- Erro de ação: `ui/cg-note.component.ts` ganhou `compact`; no erro o ícone é sempre `circle-alert`. Dentro de folha ele
  vai em `cgSheetStatus`; no cadastro foi para junto da barra de ação. Onde não há botão por perto (dose, autorização) é
  aviso rápido em tom `danger` por 8 s.
- Frase única: `state/copy-feedback.ts`, `failureText(ação)`. Substituiu as quatro cópias de `SAVE_FAILED` e as frases
  soltas de Hoje, Como estou e Privacidade.
- `my-wellbeing/state/wellbeing-view.service.ts`: `recordMood` não repassa mais a mensagem de qualquer exceção. Só a frase
  de `WellbeingError` (erro de domínio, já escrita para a pessoa) vai para a tela; o resto vira a frase única.
  `start/pages/start.page.ts` foi conferido: só repassa a mensagem de `CaregiverError` (domínio), e fica.
- Botão nunca desabilitado sem motivo (UX F.5): "Enviar avaliação", "Solicitar eliminação" e "Copiar texto" (Família)
  ficam habilitados e mostram o erro de campo no toque.
- Catálogo de frases (UX F.6) aplicado, inclusive no núcleo: `core/rules/text-limits.ts` (6 e 7),
  `core/care/dose-check.service.ts` (15 a 17), `core/care/wellbeing-check.service.ts` (19),
  `core/groups/caregiver-activities.service.ts` (37, 38 e 40 a 42), `core/network/caregiver-network.service.ts` (43 a 47, 50,
  52 a 54, 57 e 58), `core/care/caregiver-registration.service.ts` (76 e 83), `core/auth/caregiver-access.ts` (86),
  `core/auth/caregiver-ownership.ts` (88), `core/care/caregiver-messages.service.ts` (89 e 90) e, no cuidador, as linhas 1
  a 5, 8 a 14, 18, 20 a 24, 60 a 68 e 73 a 84.

### Ponto 2: dose com a caixa "Administrado" (UX A)

- `ui/cg-dose.component.ts`: caixa nativa dentro de um rótulo que é o alvo de toque (48 px; 56 px na variante grande).
  Saídas `given` e `undo` (a saída `dei` não existe mais) e `edit` (com a entrada `editable`, só em Remédios). A guarda de
  1 s continua (`UNDO_GUARD_MS`): a desmarcação que chega logo depois é ignorada e a caixa volta a ficar marcada. Saíram o
  botão "Dei", o link "Desfazer" da linha, `hasFocus` e `focusAfterRender`.
- `today/pages/today.page.ts` e `routine/pages/medications.page.ts`: `give` e `undo`; avisos "Registrado às 07:37:
  Losartana." (com "Desfazer") e "Registro desfeito: Losartana das 08:00."; anel com o nome "N de M administrados"; "Não há
  remédios previstos para hoje."; em Remédios o link "Alterar horário" fica dentro da linha.
- `state/storage-status.service.ts`: `doseNotSavedText` com o texto novo, e `doseRecordedText` e `doseUndoneText`.
- `guide/state/guide-content.ts`: a pergunta frequente virou "Como registro que um remédio foi administrado?".

### Ponto 12: compromisso por ícone e "Quando" (UX G)

- `state/service-kind.ts` (novo): o mapa único `SERVICE_KIND_VIEW` (nome, ícone e tinta das 12 chaves),
  `appointmentKindOptions(planId)`, `appointmentKindView(kind, planId)` e `categoryView(category)`. A busca da Rede, a
  Agenda, o calendário e Hoje leem dali. Saíram `KIND_ICON` (Agenda) e `CATEGORY_STYLE` (busca).
- `ui/cg-kind-picker.component.ts` (novo, `app-cg-kind-picker`): grupo de opção única com rádios nativos, ícone e nome
  embaixo, marca do visto na opção escolhida.
- `routine/pages/agenda.page.ts`: sem a palavra "Tipo"; "Consulta ou compromisso" já escolhida; um campo só "Quando"
  (`datetime-local`, `#apt-when`) com a data por extenso logo abaixo (`.cg-when-echo`); vindo do calendário o campo já traz
  o dia e uma hora sugerida, e o eco termina com "Confira a hora." até a pessoa mexer; o ícone escolhido preenche o nome
  quando ele está vazio; remarcar mostra só o "Quando". Um compromisso novo fechado sem salvar guarda o que foi digitado.
- `routine/state/agenda.service.ts`: `AppointmentInput` passou a `{ title, kind, when, place, reminder }` e a validação é
  a de `appointmentFormProblems`. **Risco do lote A fechado**: `add` e `update` recusam um tipo que o plano não pode
  escolher (`canUseAppointmentKind`), com o problema `kind_not_allowed`. Manter o tipo que o compromisso já tem (remarcar um
  compromisso antigo de serviço da rede) continua valendo, porque o dado não muda.
- `core/rules/care-agenda.ts`: saíram `appointmentProblems`, `AppointmentProblem` e `AppointmentDraft` (formulário antigo).
- `routine/state/agenda-format.ts`: `whenEcho` e `suggestedWhen`. `routine/state/agenda-entry.ts` e
  `routine/components/agenda-entry.component.ts`: a linha leva o ícone e a tinta do compromisso e o nome dele para o
  leitor de tela. `ui/cg-row.component.ts`: entrada `srPrefix`.
- `ui/cg-calendar.component.ts`: as marcas do dia e a legenda ("Compromissos deste mês") são ícones; `calendarKindIcon`.
- `today/state/today-view.service.ts` e `today/pages/today.page.ts`: o cartão "Próximo compromisso" leva o ícone e a
  tinta do compromisso.
- Ícones: `pill-bottle`, `calendar-clock` e `message-circle-question` entraram em `tools/build-icons.mjs`, em `ICON_NAMES`
  (`shared/ui/display/icon.component.ts`) e em `public/icons/sprite.svg` (gerado por `node tools/build-icons.mjs`; os outros
  136 símbolos ficaram byte a byte iguais).

### Ponto 11: plano Livre sem Rede, na tela

- `state/plan-access.ts`: `hasNetwork(ctx)`.
- `ui/cg-nav.component.ts` (`cgNavItems(withNetwork)`), `ui/cg-header.component.ts` (entrada `navItems`) e
  `shell/caregiver-shell.component.ts`: 4 itens no Livre, 5 nos outros.
- `network/network.routes.ts`: `networkPlanGuard` nas quatro rotas (aplica a mudança de plano vencida e manda o Livre para
  Hoje). `card/card.routes.ts`: o Livre vai direto para Hoje.
- `guide/state/guide-content.ts`: `GuideStep.extra` e `guideStepFor`; `FaqTopic.titleWith`; a pergunta "Como peço um serviço
  da rede credenciada?" leva `requires: 'request_service'`. `guide/pages/first-steps.page.ts` usa `guideStepFor`.
- `plan/state/plan-copy.ts`: a descrição do Livre não cita a Rede; `NETWORK_LOSS_LINE` entra na folha de descida e de
  cancelamento para o Livre.
- Hoje, Mais, Cuidar de mim, Perfil, Família e Ajuda foram varridos por teste e não falam de Rede para o Livre.

### Ponto 6: selo de bem avaliado (UX E)

- `ui/cg-seal.component.ts`: entrada `size` (`lg` só na página do profissional). O tom `gold` com `award` fica exclusivo
  deste selo (o selo "Concluído: aguardando a sua avaliação" de Meus pedidos deixou de ser dourado).
- `network/pages/search.page.ts`: o selo é a primeira etiqueta do cartão (`app-cg-seal`, não mais `app-badge`); a
  comparação ganhou a lista `ul.nx-compare-who` com o selo junto do nome de quem tem.
- `network/pages/provider.page.ts`: selo grande acima da nota e a frase que explica o selo, com os números do núcleo
  (`WELL_RATED_MIN_AVERAGE` e `WELL_RATED_MIN_EVALUATIONS`).

### Ponto 5: avaliação do serviço da rede (UX D)

- `ui/cg-rating.component.ts`: a palavra de cada nota no nome acessível ("4, bom"), as pontas visíveis ao leitor de tela, o
  eco "Sua nota: 4, bom" e o erro dentro do bloco. `ui/cg-rating-pair.component.ts`: perguntas numeradas, `showErrors` e
  `ratingPairMissing` (no lugar de `ratingPairMissingText`).
- `network/pages/orders.page.ts`: a folha diz o profissional, a data de conclusão e o que foi pedido; comentário opcional
  com contador e a dica de não escrever dados de saúde; botão sempre habilitado; agradecimento na mesma folha (modo
  `thanks`), que substitui a faixa no alto da lista; grupo "Aguardando a sua avaliação".
- `network/state/network-copy.ts`: "Concluído: aguardando a sua avaliação". Hoje: "Avalie o atendimento de ...".

### Estilo

Todo o CSS novo está em `src/styles/caregiver/_flows.scss` (novo), importado em `src/styles.scss` depois de `_vida.scss`.
Nenhuma linha de `_caregiver.scss`, `_vida.scss` nem `_tokens.scss` foi tocada. Os tokens novos do UX (0.2) são lidos com
valor de reserva (`var(--cg-gap-sheet, 1.25rem)`, `var(--cg-border-choice, var(--nx-slate-500))`,
`var(--cg-seal-gold-fg, var(--nx-gold-900))`, `var(--cg-sheet-w-sm, 28rem)`, `var(--cg-sheet-w-md, 35rem)`): quando o lote
C os declarar, passam a valer os dele.

## 3. Critérios de aceite

Atendidos, com teste:

| Ponto | Critérios | Onde está o teste |
|---|---|---|
| 2 | AC-R27-09 a 22 | `ui/ui.spec.ts`, `today/today.spec.ts`, `routine/routine.spec.ts`, `shell/shell.spec.ts`, `qa/caregiver-ui.qa.spec.ts`, `qa/caregiver-persistence.qa.spec.ts` |
| 3 | AC-R27-23, 25, 27, 28, 29 (Agenda e Meus pedidos), 30, 32 (telas do B1) | `ui/ui.spec.ts`, `round27-b1.spec.ts` (inventário), `routine/routine.spec.ts`, `network/orders.spec.ts`, `privacy/privacy.spec.ts`, `plan/plan.spec.ts` |
| 5 | AC-R27-44 a 55 | `network/orders.spec.ts`, `ui/ui.spec.ts`, `today/today.spec.ts`, `round27-b1.spec.ts` |
| 6 | AC-R27-59, 60 (texto e ícone), 61, 64 | `round27-b1.spec.ts`, `network/search.spec.ts`, `network/provider.spec.ts` |
| 11 | AC-R27-122, 123, 126, 127, 128, 129, 132 (tela), 133, 134 (tela), 137 | `round27-b1.spec.ts`, `guide/guide.spec.ts`, `plan/plan.spec.ts`, `plan/state/plan-copy.spec.ts`, `card/card.spec.ts`, `network/network.spec.ts` |
| 12 | AC-R27-139, 140, 141 (11 opções), 142 a 151, 155 | `routine/routine.spec.ts`, `ui/cg-calendar.spec.ts`, `today/today.spec.ts`, `round27-b1.spec.ts` |
| 13 | AC-R27-156, 157, 160 a 166 | `round27-b1.spec.ts`, `routine/routine.spec.ts`, `start/start.spec.ts`, `plan/plan.spec.ts`, `today/today.spec.ts` |

Feitos em CSS, sem teste automático (o jsdom não calcula estilo): AC-R27-11 (alvo de 48 e de 56 px, conferido pelo
`check:a11y`, que ganhou a caixa da dose, o ladrilho do compromisso e o fechar da folha), AC-R27-24 (só o corpo rola),
AC-R27-26 (folha na base abaixo de 768 px e diálogo central de até 560 px), AC-R27-31 (a entrada da folha para com
`prefers-reduced-motion`, pela regra global de `_vida.scss`) e AC-R27-159 (texto de erro em `--cg-fs-small`, 16 px, que cresce
com a letra). O QA confere em navegador.

Não atendidos neste lote:

- AC-R27-29 e 32 nas folhas de `care/pages/psychologist.page.ts` e de `groups/pages/groups.page.ts` (lote B2). Elas
  compilam e abrem na anatomia nova, mas ainda têm "Voltar" no rodapé, três botões em "Cancelar a conversa?" e o erro de
  ação dentro do corpo.
- AC-R27-03 em `care/state/conversations.service.ts` (o `shortName` do horário e do resumo é do B2). Em Como estou já saiu:
  o pedido de revisão mostra o nome completo.
- AC-R27-158 (pares de contraste novos no `check:a11y`) e o token `--cg-late-icon` do eco "Confira a hora.": lote C.
- AC-R27-165 nas linhas 25 a 36 do catálogo (Conversar com um psicólogo): lote B2, junto com o fluxo novo.
- AC-R27-138 não precisou de mudança: o histórico de compartilhamentos continua, e na semente o Livre não tem nenhum.

## 4. Desvios do UX e do PM, com o motivo

1. **11 compromissos, não 12** (resposta 4 do líder): a Psicologia da rede não entra no seletor. O mapa tem as 12 chaves
   porque a busca da Rede usa a categoria Psicologia.
2. **Selo com o corte do líder** (4,7 em 10): a frase da página do profissional diz "4,7 ou mais, em pelo menos 10
   avaliações", lendo as constantes do núcleo, e não o "4,5 em 5" da seção E.4 do UX.
3. **Ícone de "Para você" no calendário**: `heart`. O UX manda `heart-handshake` para a conversa e a terapia em grupo, mas
   esse já é o ícone de "Terapia" e a legenda teria dois ícones iguais com nomes diferentes. Na lista e em Hoje a conversa
   e os encontros continuam com o ícone e o selo próprios.
4. **Marcas do dia**: continua a regra do núcleo (`summarizeMarks`): até 3 ícones; de 4 em diante, 2 ícones e "+N".
5. **Classe `cg-dose__check`**: o UX a pede para o rótulo, mas `_caregiver.scss` ainda tem `.cg-dose__check` (o visto
   antigo, de 24 px). O seletor novo é `label.cg-dose__check`, que vence o antigo; o visto novo chama `cg-dose__tick`.
6. **Guarda do rascunho ao fechar o formulário** (UX B.2): feita só em "Novo compromisso". Novo remédio, Meu perfil e
   Solicitar serviço ainda abrem em branco.
7. **Data que não existe em "Quando"**: o controle nativo não deixa a pessoa digitar 31/02, então a frase "Esta data não
   existe." só nasce pela regra do núcleo (`whenProblem`), que tem teste próprio.
8. **Selo de situação de Meus pedidos**: "Concluído: aguardando a sua avaliação" passou de dourado para azul de cuidado,
   porque o UX reserva o dourado ao selo de bem avaliado.
9. **Frases do núcleo compartilhadas com a equipe**: `tooLongText` e `INVALID_DATE_TEXT` (`core/rules/text-limits.ts`)
   mudaram para todos, porque o catálogo as lista. É troca de texto, não de aparência; os testes da equipe que as citavam
   foram atualizados (`features/caregivers/state/caregiver.service.spec.ts`).
10. **`scripts/check-caregiver-a11y.mjs`** (do lote C): recebeu três linhas na lista de controles (a caixa da dose, o
    ladrilho do compromisso e o fechar da folha) e perdeu a do "botão Dei", para o AC-R27-11 ter conferência automática.
11. **"Meus pedidos" em Privacidade**: o título da lista de pedidos de dados (LGPD) continua "Meus pedidos" para o Livre.
    Não é a Rede; se o QA quiser a varredura literal do AC-R27-129, o lote C renomeia.
12. **Política de privacidade**: o texto da política (documento legal, igual para todos os planos) cita "rede credenciada"
    e ficou fora da varredura do Livre.
13. **Botões que abrem "Fale conosco"**: os rótulos "Como falar com a gente" e "Falar com a gente" de Hoje e de Como estou
    não foram trocados (varredura do lote C). A folha que eles abrem já se chama "Fale conosco".
14. **Pedir revisão**: o campo continua com a marcação à mão (`.field` e `.field__error`), que tem o mesmo desenho do
    `app-form-field`; a troca de componente não muda nada na tela.

## 5. Estilos antigos que o lote C deve remover

Em `src/styles/_caregiver.scss` (as regras novas de `_flows.scss` já as sobrepõem):

- Dose: `.cg-dose__check` (o visto do emblema), `.cg-dose.is-given .cg-dose__icon`, `.cg-dose__icon.is-popping` (as duas
  linhas), `.cg-dose__action`, `.cg-dose__state--ok`, `.cg-dose__undo` e as duas regras `.cg-dose--large .cg-dose__action`.
  As áreas da grade (`grid-template-areas` com `action`) também saem.
- Folha: `.cg-sheet__panel`, `.cg-sheet__actions`, e em `.cg-sheet` o `overflow: auto`, o `max-height`, a largura fixa de
  35rem e o `animation: none` de 768 px.
- Contato: `.cg-contact__icon`, `.cg-contact__tag` e o `display: flex` de `.cg-contact__item`.
- Erro: `.error-summary__short` (linha 691) e a regra curta de `.error-summary` (linha 690).
- Avaliação: em `.cg-rating`, `.cg-rating__legend`, `.cg-rating__scores` e `.cg-rating__score` os valores que o parcial
  novo troca (borda de 1 px, `display: flex`, sombra da nota escolhida).
- O comentário de cabeçalho "Remédio (dei)" e o do cabeçalho do arquivo sobre tokens.

Em `src/styles/caregiver/_vida.scss`: nada a remover; `.cg-seal--gold` ganhou a cor do texto e o fio em `_flows.scss`.

Tokens a declarar em `_caregiver.scss` (hoje lidos com valor de reserva): `--cg-gap-sheet`, `--cg-sheet-w-sm`,
`--cg-sheet-w-md`, `--cg-border-choice` e `--cg-seal-gold-fg`.

## 6. O que o lote B2 precisa saber

**Folha (`app-cg-sheet`)**

- `heading` (obrigatório), `[(open)]`, `initialFocus` (`title` ou `safe-action`), `size` (`sm` ou `md`), `tone`
  (`default` ou `danger`) e `lead` (frase de apoio; a folha passa a ser descrita por ela).
- Projeções: o corpo (padrão), `cgSheetStatus` (o erro de ação, logo acima do rodapé) e `cgSheetActions` (o rodapé).
- Ordem no rodapé: principal, secundária, texto. A ÚLTIMA é a segura e recebe o foco com `initialFocus="safe-action"`.
- Nome da ação segura: leitura, botão `btn` "Fechar"; formulário, `cg-link-btn` "Cancelar"; confirmação, `cg-link-btn`
  "Manter ..." com o objeto. Ação destrutiva: `btn btn--danger-quiet`. No máximo um `btn--primary`.
- Ação que sobra vai para o fim do corpo como link: `class="cg-link-btn cg-sheet-link--danger"`.
- Lista de fatos do detalhe: `dl.cg-facts > div.cg-facts__row` com `svg`, `dt` e `dd`.
- Os testes usam `.cg-sheet__footer` (não mais `.cg-sheet__actions`). Em `care/care.spec.ts` só esse seletor mudou.

**Erros**

- De campo dentro de `app-form-field`: `[error]="frase"`. Fora dele (grupo, caixa): `<app-cg-field-error errorId="...">`,
  com `aria-describedby` no controle.
- Resumo: `<app-error-summary action="salvar" [items]="..." />`. Com lista de erros que muda enquanto a pessoa digita,
  chame `summary.focus()` a cada envio que falhar (ver `agenda.page.ts`).
- De ação: `<app-cg-note cgSheetStatus variant="error" compact>{{ texto }}</app-cg-note>`.
- Falha de sistema: `failureText('marcar a conversa')` de `state/copy-feedback.ts`. Nunca `error.message` de uma exceção
  que não seja de domínio.
- As frases do núcleo dos encontros (catálogo 37 a 42) já mudaram; `groups/pages/groups.page.ts` e `groups/groups.spec.ts`
  só tiveram a frase trocada.

**Ícones e mapa**

- `SERVICE_KIND_VIEW`, `appointmentKindView` e `categoryView` em `state/service-kind.ts`.
- Já estão no sprite e em `ICON_NAMES`: `calendar-clock` (passo do horário) e `message-circle-question` (assistente).
- `app-cg-kind-picker` serve a qualquer escolha única por ícone (o formato da conversa, por exemplo).

**Plano**

- `hasNetwork(ctx)` em `state/plan-access.ts`. O assistente de ajuda não pode citar a Rede (resposta 5 do líder ao UX): o
  teste de varredura do Livre (`round27-b1.spec.ts`, AC-R27-129) já cobre `/cuidador/ajuda-agora`; acrescente a rota nova.

## 7. Riscos

- O desenho novo (folha com rodapé fixo, dose empilhada, ladrilhos de ícone, seletor nativo de data e hora) não foi visto
  em navegador neste lote: a conferência foi por teste de estrutura, `check:a11y` e compilação. O QA precisa olhar 320 e
  360 px com a letra Bem grande, e o `datetime-local` no Safari do iPhone e no Firefox.
- `_flows.scss` vence `_caregiver.scss` pela ordem de carga. Se o lote C mudar a ordem dos `@use` em `styles.scss`, as
  regras antigas da folha e da dose voltam.
- O foco do resumo de erros decide pelo elemento com foco: se a pessoa envia o formulário com Enter dentro de um campo
  válido, o foco fica nesse campo (o resumo e o erro aparecem, mas o foco não vai ao primeiro campo com problema).
