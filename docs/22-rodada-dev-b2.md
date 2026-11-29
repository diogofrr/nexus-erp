# Rodada de 27/11/2026: entrega do DEV, lote B2 (kit e telas, segunda parte)

Fonte: `docs/22-rodada-pedido.md` (pedido do dono, decisões e respostas do líder, que vencem o PM e o UX),
`docs/22-rodada-dev-a.md` (contrato do núcleo), `docs/22-rodada-dev-b1.md` (folha, erros, ícones e `hasNetwork`),
`docs/22-rodada-pm.md` (critérios `AC-R27-NN` dos pontos 1, 4, 8, 9 e 10) e `docs/22-rodada-ux.md` (seções C, H, B e o
anexo). Ponto de partida: commit `e7c8c9c`, árvore limpa.

Escopo do lote B2, no aplicativo do cuidador (`src/app/features/caregiver-app`): ponto 4 (marcar conversa com o
psicólogo), pontos 8 e 9 na tela (Encontros, Hoje, Agenda e Cuidar de mim), ponto 10 (Assistente de ajuda), ponto 1 na
tela (os 7 psicólogos) e as pendências que o B1 deixou para o B2. Ficam com o lote C: a varredura de linguagem, o
contraste, os tokens e a remoção do estilo morto.

## 1. Resultado das verificações

| Verificação | Resultado |
|---|---|
| Suíte inteira (`ng test --watch=false`) | verde: 172 arquivos e 2495 testes (antes: 170 e 2444). Foram 2 execuções completas das 3 permitidas |
| `pnpm run typecheck` | sem erro |
| `node scripts/check-core.mjs` | ok |
| `pnpm run check:a11y` | ok (293 conferências na última execução; antes 278). O número oscilou entre 292 e 295 porque o lote C1 estava mexendo em `_caregiver.scss` e no próprio script ao mesmo tempo |
| `ng build` | sem erro e sem aviso. Pacote inicial: 709,75 kB (o aviso é a partir de 750 kB). Nenhum estilo de componente passa de 4 kB: o bloco de `psychologist.page.ts` diminuiu |
| Fim de linha | nenhum arquivo mudou de CRLF para LF nem o contrário (conferido contra `git ls-files --eol` do início); os arquivos novos são LF |

Não foi rodado: servidor (`ng serve`), por regra da rodada. Nada foi visto em navegador (ver Riscos). Sem commit e sem push.

## 2. O que mudou, por ponto

### Ponto 4: marcar conversa com o psicólogo (UX C)

- `care/pages/psychologist.page.ts` (reescrita): 2 passos numerados na mesma rota, a folha de resumo e a tela de sucesso
  (`mode` ganhou `done`).
  - Passo 1, formato em cartões (`ul.cg-format`, cada cartão é um botão: tocar escolhe e avança). Ao voltar do passo 2,
    o formato escolhido leva o fio e o selo "Escolhido".
  - Passo 2: "Com quem" (seletor nativo, opcional, só o nome, em ordem alfabética), o dia em faixa de fichas (rádios
    nativos, só os dias com horário, nenhum marcado) e os horários DO DIA escolhido, um cartão por pessoa em ordem
    alfabética, com o nome completo sempre à vista e os horários separados em Manhã, Tarde e Noite. Nunca aparecem
    horários de dois dias. "Continuar" nunca fica desabilitado: sem dia ou sem horário mostra o erro de campo e leva o
    foco ao que falta.
  - Folha de resumo em lista de fatos (Quando, Com quem, Como, Onde, Valor), a pergunta "O que você procura?", o aviso do
    formato e a frase do pagamento. Rodapé: "Marcar conversa" (ou "Salvar novo horário") e "Escolher outro horário".
    Horário tomado nesse meio tempo: erro de ação em `cgSheetStatus`, "Escolher outro horário" vira a única ação
    (principal) e a lista por trás já está atualizada, com o formato, o filtro e o dia.
  - Tela de sucesso: "Pedido de conversa enviado" (ou "Novo horário enviado"), o que foi pedido, o próximo passo, "Ver na
    agenda" e "Voltar para as minhas conversas". A faixa verde do alto da primeira tela saiu.
  - Folhas na anatomia única: detalhe ("Sua conversa", lista de fatos; "Remarcar" e "Fechar"; "Cancelar conversa" virou
    link no fim do corpo) e "Cancelar a conversa?" (`sm`, só "Cancelar a conversa" e "Manter a conversa", com o foco
    inicial na segura; "Remarcar em vez de cancelar" virou link no corpo). Nenhuma tem mais "Voltar".
- `care/state/booking-view.ts` (novo, funções puras): `periodOf`, `groupByPerson`, `dayChip` e `fullWhenText`.
- `care/state/conversations.service.ts`: `slotsFor(format, psychologistId?)` devolve, por dia, a ficha (`chip`) e os
  cartões por pessoa (`people`); `peopleFor(format)` dá as opções do filtro. Saiu `shortName` e o campo
  `psychologistShort`: o nome vem de `SessionBookingService.psychologistFullName` (AC-R27-03). Erros no catálogo F.6,
  linhas 28 a 36; falha desconhecida usa `failureText('marcar a conversa')` e nunca a mensagem crua do núcleo.
- `care/state/care-labels.ts`: textos do glossário (16, 87 a 91 e 169) e os novos (`PICK_REQUIRED`, `ADDRESS_REQUIRED`,
  `KIND_REQUIRED`, `NO_SLOTS_TITLE`, `BOOKING_DONE_TITLE`, `RESCHEDULE_DONE_TITLE`, `BOOKING_DONE_NEXT`). Saiu `BOOKING_SENT`.
- `ui/cg-steps.component.ts` (novo, `app-cg-steps`): "Voltar", "Passo X de N", a barra e o título, que é o `h1` da tela.
- `state/day-format.ts`: `formatDayFull`, `weekdayShort` e `monthShort`.

### Ponto 1: os 7 psicólogos na tela

Nenhum arquivo próprio: é consequência dos pontos 4 e 8. O filtro "Com quem" lista os 7, nos 3 formatos, para Cuida e
Sustenta; cada um tem horário à vista; os 7 conduzem terapia em grupo visível em Encontros. Tudo conferido por teste
contra a semente do lote A.

### Pontos 8 e 9: Encontros, Hoje, Agenda e Cuidar de mim

- `groups/pages/groups.page.ts`: o cartão da terapia em grupo leva a linha de dia e hora do núcleo
  (`data-role="card-schedule"`, "Quartas às 16:00"); a linha "Com ..." ficou só na capacitação (na terapia o nome já está
  no título). Minhas inscrições e o herói do detalhe levam a mesma linha. Botão "Participar". Capacitação sem vagas,
  lotação e fila em toda a tela, inclusive ao sair (a frase não fala de vaga). Folhas na anatomia única: contrato de
  sigilo (formulário, "Cancelar", a caixa como último item, erro de campo junto dela, botão sempre habilitado) e sair
  (`sm`, confirmação, "Permanecer no grupo", "Permanecer na lista" ou "Permanecer na capacitação", foco na segura, erro de
  ação dentro da folha).
- `groups/state/group-copy.ts`: `leaveCopy(kind, waiting)` e a reexportação de `scheduleLineOf`.
- `state/event-type.ts`: `scheduleLineOf(activity, now)` e o campo `EnrolledMeeting.scheduleLine`.
- `today/state/today-view.service.ts` e `routine/pages/agenda.page.ts`: o encontro de terapia em que a pessoa está
  inscrita mostra a linha da turma como apoio. `routine/components/agenda-entry.component.ts`: a linha "Para você" passou
  a mostrar o apoio (1 atributo).
- `care/state/care-hub.service.ts`: a porta de Cuidar de mim só fala de lista de espera para terapia em grupo.
- `core/groups/caregiver-activities.service.ts`: a frase do contrato não aceito virou a constante exportada
  `CONTRACT_NOT_ACCEPTED_TEXT` (mesmo texto), para a tela saber que o erro é do campo.

### Ponto 10: Assistente de ajuda (UX H)

- Rota `/cuidador/ajuda-agora/assistente` (`help/help.routes.ts`, filha de `HELP_NOW_ROUTES`: abre sem sessão e em
  qualquer plano; título de aba "Assistente de ajuda").
- `help/pages/assistant.page.ts` (novo): SAMU 192 e CVV 188 fixos no alto (abrem a folha do número, sem discar), o aviso
  literal de protótipo, a conversa (`ol[role="log"]`, cada fala com "Você" ou "Assistente"), sugestões em botões
  (`.cg-chip`, só na fala mais recente, no máximo 4), "Preparando a resposta" parado com `aria-busy`, o campo com rótulo,
  limite de 500, Enter e botão "Enviar", contador a partir de 400 e "Limpar conversa". A conversa vive só na memória do
  componente.
- `help/state/help-assistant.ts` (novo): a interface `HelpAssistantProvider` (`introduction()` e `reply(request)`), os
  tipos e a ficha `HELP_ASSISTANT_PROVIDER`. O ponto de troca para o produto está documentado no cabeçalho do arquivo:
  `{ provide: HELP_ASSISTANT_PROVIDER, useClass: ServerHelpAssistantProvider }` em `src/app/app.config.ts`, com um
  provedor que chama um SERVIDOR da Nexus (a chave do ChatGPT nunca vai para o navegador).
- `help/state/demo-help-assistant.provider.ts` (novo): o provedor local de demonstração, padrão da ficha. Sem rede, sem
  ler dado da pessoa, sem memória.
- `help/state/assistant-script.ts` (novo): as 16 intenções do UX, o agradecimento e as duas respostas de "não encontrei".
  Respostas neutras: nenhuma cita psicólogo, terapia em grupo, Rede, Cartão, nome de plano nem valor.
- `help/state/assistant-safety.ts` (novo, função pura): `safetyCheck`, conferida no navegador ANTES de qualquer resposta.
  Emergência de saúde: só o SAMU 192. Risco para a própria vida: só o CVV 188 (e o 192 em perigo imediato). Os dois
  juntos: os dois cartões, o SAMU primeiro. Violência: Disque 100 e 190. Remédio e dose: a recusa fixa. Com risco ou
  recusa o provedor nem é chamado. Exceção única: como registrar o remédio no aplicativo.
- Entradas: quarto cartão em `help/pages/help-now.page.ts`, linha em `shell/pages/more-hub.page.ts` (depois de Perguntas
  frequentes), pergunta nova em `guide/state/guide-content.ts` e "Perguntar ao assistente" no vazio de
  `guide/pages/faq.page.ts`. O botão "Ajuda agora" do cabeçalho não mudou.

### Estilo

CSS novo em dois parciais novos, importados em `src/styles.scss` depois de `flows`: `src/styles/caregiver/_booking.scss`
(`cg-steps`, `cg-format`, `cg-days`, `cg-day`, `cg-times`, `cg-time`, `cg-done`, `cg-sheet-link` e dois acertos de
`cg-facts`) e `src/styles/caregiver/_assistant.scss` (`cg-chip` e `cg-chat`). Tokens novos do UX lidos com valor de
reserva (`--cg-radius-chip`, `--cg-border-choice`). O catálogo `ui/kit/caregiver-kit.page.ts` ganhou a seção "Dia,
horário e ficha de sugestão".

## 3. Critérios de aceite

Atendidos, com teste:

| Ponto | Critérios | Onde está o teste |
|---|---|---|
| 1 | AC-R27-02 (tela), 03, 08 | `care/care.spec.ts`, `care/care-availability.spec.ts`, `groups/groups.spec.ts`, `round27-b2.spec.ts` |
| 3 | AC-R27-23, 25, 28, 29, 30 e 32 nas folhas de Conversar, de Encontros e do Assistente | `care/care.spec.ts`, `groups/groups.spec.ts`, `round27-b2.spec.ts` |
| 4 | AC-R27-33 a 43 | `care/care.spec.ts` |
| 8 | AC-R27-84, 85, 86, 87 e 89 nas telas do cuidador | `groups/groups.spec.ts`, `round27-b2.spec.ts` |
| 9 | AC-R27-95, 96, 97, 100 (tela) e 106 | `groups/groups.spec.ts`, `round27-b2.spec.ts` |
| 10 | AC-R27-107 a 121 | `help/assistant.spec.ts`, `qa/caregiver-ui.qa.spec.ts` (sessão da equipe e sem sessão) |
| 11 | AC-R27-129 com a rota do assistente | `round27-b1.spec.ts`, `help/assistant.spec.ts` |
| 13 | AC-R27-165, linhas 25 a 36 | `care/care.spec.ts` |

Testes de segurança do assistente (`help/assistant.spec.ts`): todas as expressões de risco das três listas, com e sem
acento e em maiúsculas; o mínimo do AC-R27-113; a recusa de remédio e a exceção; o provedor não é chamado com risco;
espiões em `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` e `sendBeacon`; armazenamento local e de sessão byte a
byte iguais, banco, endereço, título e histórico sem o texto digitado; a conversa some ao sair da rota, ao limpar e ao
sair da conta; abre no Livre e sem sessão; as respostas são iguais para todos os planos; trocar o provedor não muda a tela.

Feitos em CSS, sem teste automático (o jsdom não calcula estilo): AC-R27-109 (bloco de segurança fixo ao rolar),
AC-R27-110 (aviso à vista sem rolar em 360 x 640), as 5 fichas por linha e a letra Bem grande, os alvos (o `check:a11y`
ganhou o cartão do formato, a ficha do dia, a do horário, a de sugestão e o botão dos telefones).

Não atendidos neste lote:

- AC-R27-94 (textos de Meu plano e pergunta frequente da terapia): já não falam de tema; a revisão de redação é do lote C.
- AC-R27-112, segunda metade ("o código não contém chave nem endereço de API externa"): vale por construção e por
  revisão, sem teste que leia os fontes.
- Problemas da seção K do UX que tocam estas telas e ficaram de fora: K.5 (`.nx-chip` do filtro de Encontros continua;
  a classe `.cg-chip` já existe), K.6 (`<details>` de "Conversas anteriores"), K.7 (cancelar a conversa ainda responde com
  aviso rápido de 8 s) e K.12 (o cadastro ainda usa `app-stepper`, não o `app-cg-steps`).
- `docs/20-regras-planos-v2.md` (regra de exibição 4) e `docs/11-cuidador-arquitetura.md` (mapa de rotas) não foram
  atualizados com o assistente: lote C2, como combinado no lote A.

## 4. Desvios do UX e do PM, com o motivo

1. **Lista de fatos com a marcação do B1** (`dl.cg-facts > div.cg-facts__row` com `svg`, `dt` e `dd`), não a `.cg-fact`
   com emblema do UX C.5: para não refazer o que o B1 entregou.
2. **"O que você procura?" sem resposta é erro de campo** (`data-role="kind-error"`, junto da pergunta, com o foco na
   primeira opção). O `summary-error` ficou só para erro de ação, em `cgSheetStatus` (padrão do ponto 13).
3. **Região viva única** no passo 2 (`data-role="slots-live"`) anuncia o filtro e o dia, no lugar do `aria-live` dentro
   da legenda: região que nasce junto com o texto não é anunciada de forma confiável.
4. **Linha "Onde" do resumo sem prefixo** ("Sala Girassol, Rua Exemplo, 120, Uberlândia"); antes era "Local: ...".
5. **`app-cg-steps` só em Conversar com um psicólogo**; o cadastro não migrou (K.12 está fora do escopo deste lote).
6. **A apresentação vem do provedor** (`introduction()` entrou na interface): assim a tela só conhece a interface.
7. **Listas de risco maiores que as do UX**, com flexões óbvias ("queria morrer", "desmaiando", "agrediu", "doses",
   número colado em "mg").
8. **Botão dos telefones com fundo sólido** (`--nx-blue-800` sobre `--cg-emergency-bg`), não o branco a 6% do UX, para o
   `check:a11y` conseguir conferir o par.
9. **"Limpar conversa" em uma linha sob o cabeçalho**, com ícone: `app-cg-page-header` não tem espaço à direita.
10. **Foco depois de tocar em uma sugestão vai para a conversa**, não para o campo: no celular o teclado cobriria os
    telefones de emergência. Quem escreveu continua no campo.
11. **Campo fixo sem a barra inferior resolvido em CSS** (`.cg-app:not(:has(.cg-nav--bottom))`), para a tela do
    assistente não ler a sessão.
12. **Espera fixa de 500 ms** em "Preparando a resposta" (o UX dá de 400 a 700), em `AssistantPacing`.
13. **Linha de dia e hora com maiúscula inicial** ("Quartas às 16:00"): o núcleo devolve "quartas às 16:00" e a tela só
    põe a maiúscula de começo de linha (`scheduleLineOf`).
14. **"Sair da lista" virou "Sair da lista de espera"** na nota do detalhe, igual ao título e ao botão da folha.
15. **Violência**: a frase cita o 190, mas o botão abre só o Disque 100 (não há 190 em `help-numbers.ts`).
16. **Glossário aplicado só nas frases das telas reescritas**. Ficaram para o lote C: `group-copy.ts` (104 e 168),
    `care-hub.service.ts` (92) e "Como falar com a gente" de Ajuda agora e de Mais.
17. **Toques fora da posse do lote**, todos mínimos: `core/groups/caregiver-activities.service.ts` (constante exportada),
    `state/copy-feedback.ts` (ação `registrar a sua saída`), `routine/components/agenda-entry.component.ts` (1 atributo),
    `qa/caregiver-ui.qa.spec.ts` ("Participar" e a rota do assistente nos testes de sessão) e
    `scripts/check-caregiver-a11y.mjs` (5 linhas na lista de controles, postas ANTES do aviso de que o lote C1 estava no
    arquivo; depois do aviso não foi mais tocado).

Defeito do B1 encontrado: nenhum que impedisse o trabalho. Observação: nas caixas de marcação fora de `app-form-field`
(Privacidade e, agora, o contrato de sigilo) o erro não fica ligado ao controle por `aria-describedby`, porque
`app-checkbox` só lê o contexto do campo. No contrato de sigilo o bloco do erro leva `role="alert"`.

## 5. Estilos antigos que o lote C deve remover ou juntar

- Nada novo a remover de `_caregiver.scss` por causa deste lote: o que saiu estava no `styles` de
  `psychologist.page.ts` (`.conv__progress`, `.conv__bar`, `.conv__count`, `.conv__step`, `.conv__stephead`,
  `.conv__days`, `.conv__day`, `.conv__dayhead`, `.conv__slots`, `.conv__fact`, `.conv__prices`, `.conv__total` e
  `.conv__sheet`), e já foi apagado.
- `groups/pages/groups.page.ts`: `.nx-chips` e `.nx-chip` podem dar lugar a `.cg-chip` (K.5); `.nx-leader` não tem regra.
- `_booking.scss` acerta `.cg-facts__row dd` (`grid-column: 2`) e cria `.cg-facts__total` e `.cg-sheet-link`: podem ir
  para junto de `.cg-facts` em `_flows.scss`.
- Tokens a declarar (lidos com valor de reserva): `--cg-radius-chip` (0.875rem) e `--cg-border-choice`.
- `people-format.ts`: `shortName` não tem mais uso no aplicativo.
- A ordem dos `@use` em `styles.scss` importa: `booking` e `assistant` vêm depois de `flows`.

## 6. O que o QA deve olhar no navegador

Nada deste lote foi visto em navegador. Em 320, 360 e 1024 px, com a letra normal, Grande e Bem grande:

- **Marcar conversa** (Ana, `cg_0001`, e Elza, `cg_0027`): os 3 cartões de formato; a faixa de dias (5 por linha, 4 com
  a letra Bem grande, sem rolagem horizontal); os cartões por pessoa com Manhã e Tarde; a ficha escolhida com o visto;
  a barra "Continuar" acima da navegação; o foco no título a cada passo; setas do teclado nos rádios; o voltar do
  aparelho desfazendo um passo por vez; a folha de resumo com o rodapé fixo; a tela de sucesso.
- **Em casa**: o endereço como primeiro bloco e o erro com foco. **Coworking**: a sala na linha "Onde".
- **Horário tomado**: marcar o mesmo horário em duas abas e confirmar na segunda.
- **Detalhe e cancelar** (Lourdes, `cg_0024`): lista de fatos, link "Cancelar conversa", foco em "Manter a conversa".
- **Encontros**: 6 cartões de terapia com nomes e linhas diferentes; capacitação sem vagas nem fila (inclusive a G10,
  `act_0010`); o contrato de sigilo com o erro junto da caixa; sair da capacitação sem falar de vaga; a G1 ainda lotada.
- **Hoje e Agenda** (Ana): "Terapia em grupo com Jessica Rosa" com "Sábados às 14:00".
- **Assistente** (sem sessão, Livre e Cuida): os telefones fixos ao rolar; o aviso de protótipo à vista sem rolar em
  360 x 640; o campo fixo acima da navegação (e encostado na base sem sessão); com o teclado do celular aberto, se o
  campo e os telefones cabem juntos; "desmaiou", "quero morrer", "agride" e "posso dar duas doses"; a fala nova rolando
  para a vista sem ficar atrás do campo; Enter e Shift com Enter; recarregar e voltar (a conversa tem de sumir); a aba
  Rede do navegador sem nenhuma requisição ao conversar.
- **Leitor de tela**: o anúncio de cada resposta ("Assistente" antes), o cartão de risco interrompendo, o nome de cada
  dia ("amanhã, quinta-feira, 5 de novembro, 6 horários") e de cada horário ("10:00, com Isabelle Ramos").

## 7. Marcações de teste novas

- Conversar: `step-back`, `step-count`, `formats` com `.cg-format__card[data-format]`, `format-chosen`, `who-filter`,
  `slots-live`, `days` com `input[data-role="day"][data-date]`, `times`, `times-legend`, `times-who`,
  `input[data-role="slot"]`, `pick-day-hint`, `pick-error`, `continue`, `no-slots`, `no-slots-who`, `all-people`,
  `other-format`, `summary-kind`, `kind-error`, `summary-payment`, `pick-another`, `done`, `confirmation`,
  `confirmation-next`, `back-to-conversations`, `detail-when`, `detail-who`, `detail-how`, `cancel-what`,
  `keep-conversation`. Continuam: `start-booking`, `room`, `summary` e as `summary-*`, `confirm-booking`, `reschedule`,
  `cancel`, `reschedule-instead`, `confirm-cancel`, `data-step-heading`. Saiu: `button[data-role="slot"]` (agora é rádio).
- Encontros: `card-schedule`, `accept`, `accept-error`, `cancel-join`, `leave-effect`, `leave-error`, `keep`.
- Assistente: `chat-safety`, `chat-prototype`, `chat-log`, `chat-chip`, `chat-pending`, `chat-failed`, `chat-send`,
  `chat-limit`, `chat-clear`; `.cg-chat__sos[data-number]`, `.cg-chat__urgent[data-risk]`. Entradas: `help-assistant`
  (Ajuda agora), `[data-question="assistant"]` e `ask-assistant` (Perguntas frequentes).

## 8. Riscos

- **Sem conferência visual.** O desenho novo (faixa de dias, fichas de horário, tela de sucesso, conversa com dois blocos
  fixos) só passou por teste de estrutura, `check:a11y` e compilação. O ponto mais sensível é o assistente em tela
  pequena com a letra Bem grande: cabeçalho, telefones, campo e navegação fixos deixam pouco espaço para a conversa.
- **Lote C1 em paralelo.** `_caregiver.scss` e o `check-caregiver-a11y.mjs` mudaram durante este lote. As verificações
  daqui passaram com o estado daquele momento; vale rodar `check:a11y` e `ng build` de novo depois que o C1 fechar. As 5
  linhas que este lote pôs em `CONTROLS` precisam sobreviver à edição do C1.
- **Lista de palavras de risco sempre terá furo** (e casa por expressão inteira: "não quero morrer" também dispara o
  CVV, de propósito). Por isso o 192 e o 188 ficam fixos no alto.
- **O roteiro casa por palavra**: uma pergunta fora do previsto pode cair em uma intenção vizinha. É demonstração.
- **`:has()`** é usado na faixa de dias, nas fichas e no campo do assistente (o aplicativo já usava).
- **O "Voltar" dos passos usa o histórico do navegador** (como antes): nos testes a volta chega um instante depois
  (`settleHistory`).
- **Antes de ligar o ChatGPT de verdade**: base legal, contrato, aviso na política de privacidade e revisão do
  encarregado (RN-LGPD-01, 02, 07 e 19). O texto da tela não promete isso como pronto.
