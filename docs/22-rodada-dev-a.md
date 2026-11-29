# Rodada de 27/11/2026: entrega do DEV, lote A (regras, modelo, semente e migração)

Fonte: `docs/22-rodada-pedido.md` (pedido do dono, decisões e respostas do líder, que vencem o PM) e `docs/22-rodada-pm.md`
(critérios `AC-R27-NN` e a divisão em lotes). Este documento diz o que o lote A mudou, o contrato novo que o lote B usa, os
critérios atendidos e os que ficam para os outros lotes, os desvios e as pendências.

Escopo do lote A: pontos 1, 6, 8, 9, 11 e 12 na parte de núcleo (`src/app/core/**`), a equipe onde a regra obriga e o
mínimo no app do cuidador para a compilação fechar e a suíte ficar verde. Nenhuma tela do cuidador foi redesenhada.

## 1. Resultado das verificações

| Verificação | Resultado |
|---|---|
| Suíte inteira (`ng test --watch=false`) | verde: 169 arquivos de teste e 2416 testes (antes: 163 e 2299). Foram 2 execuções completas das 3 permitidas |
| `pnpm run typecheck` | sem erro |
| `node scripts/check-core.mjs` | ok |
| `pnpm run check:a11y` | ok (267 conferências, igual a antes) |
| Fim de linha | nenhum arquivo mudou de CRLF para LF nem o contrário (conferido contra `git ls-files --eol` do início) |

Não foi rodado: servidor (`ng serve`) e a compilação de produção (`ng build`, AC-R27-172), por causa da memória do PC. Sem
commit e sem push.

## 2. O que mudou, por ponto

### Ponto 1: os 7 psicólogos

- `core/seed/build-ops.ts`: 4 turmas novas de terapia em grupo, on-line, abertas, 12 vagas, depois das 18:00 e sem inscritos:
  G12 `act_0012` Isabelle Ramos (segundas às 19:00), G13 `act_0013` João Eduardo (quartas às 18:00), G14 `act_0014` Maria
  José (sextas às 19:00) e G15 `act_0015` Luzia Luzdalma (domingos às 20:00). Entram no fim e sem sortear. A semente passa de
  9 para 13 atividades; os 7 psicólogos conduzem ao menos uma turma visível (G7, da Isabelle, continua rascunho).
- `core/seed/build-caregiver-app.ts` (`addNewcomerAvailability`): João Eduardo, Maria José e Luzia Luzdalma ganham 20
  horários abertos cada um (2 por dia útil, 14 dias), sem sortear. A semente passa de 12 para 72 horários abertos.
- `core/rules/recurring-availability.ts` (novo): a conta da agenda recorrente virou função pura, usada pela semente e por
  `SessionBookingService.ensureOpenAvailability` (por isso o aplicativo não duplica os horários que a semente já criou).
- `core/care/session-booking.service.ts`: `psychologistFullName(id)`, o nome completo de quem atende.

### Ponto 6: selo "bem avaliado"

- `core/rules/arp.ts`: `WELL_RATED_MIN_AVERAGE` (4,7), `WELL_RATED_MIN_EVALUATIONS` (10), `WELL_RATED_LABELS`,
  `isWellRated` e `wellRatedLabel`. A zona de excelência da equipe (RN-ARP-06, 4,5 com 5) e `Provider.highlight` não mudam.
- `core/network/caregiver-network.service.ts`: a ficha pública (`ProviderPublicView`) perde `highlight` e ganha `wellRated`
  e `wellRatedLabel`, calculados na hora com a mesma média de `average`. A busca ordena "com selo primeiro, depois alfabética".
- App do cuidador (mínimo): `network/pages/search.page.ts` e `provider.page.ts` mostram o texto do núcleo no lugar de
  "Em destaque", com `data-role="well-rated"`. O desenho do selo é do lote B.

### Ponto 8: terapia em grupo sem tema

- `core/models/groups.ts`: o tipo `GroupTheme` deixou de existir; `Activity.theme` é opcional e só de capacitação
  (`TrainingTheme`).
- `core/rules/activity-labels.ts` (novo): `GROUP_THERAPY_TITLE`, `activityName`, `activityScheduleLine`,
  `activityFullLabel`, `leaderNames`, `upcomingMeetings`.
- `core/commerce/subscription.service.ts`: `LostGroup.title` passa a ser o nome composto.
- Semente (`build-ops.ts`): toda terapia tem o título "Terapia em grupo" e nenhuma tem a propriedade `theme`.
- Equipe: `features/groups/state/groups-labels.ts` (sem temas de grupo; `kindHasTheme`, `themeLabelOf`),
  `groups.service.ts` (o serviço ignora título e tema de terapia e grava o título fixo), `pages/new-activity.page.ts` (Título
  e Tema só existem com o tipo Capacitação; a pré-visualização mostra o nome composto), `pages/program.page.ts` (nome
  composto, linha de dia e hora, filtro "Tema da capacitação" só com os 6 temas), `pages/activity-detail.page.ts`,
  `pages/attendance.page.ts`, `pages/indicators.page.ts`, `components/enroll-drawer.component.ts` e
  `features/finance/pages/indicators.page.ts`.
- App do cuidador (mínimo): `groups/pages/groups.page.ts` e `state/event-type.ts` usam `activityName` no lugar do título;
  `groups/state/group-copy.ts` deixou de reexportar os temas.

### Ponto 9: capacitação sem vagas

- `core/models/groups.ts`: `Activity.capacity` é opcional e só de terapia em grupo.
- `core/rules/activity-labels.ts`: `kindHasSeatLimit`, `hasSeatLimit`, `seatLimitOf`.
- `core/groups/group-membership.service.ts`: `seatsFree` devolve `null` sem limite; `isFull` (novo); `syncStatus` e
  `fillSeats` não mexem em capacitação.
- `core/groups/caregiver-activities.service.ts`: a inscrição em capacitação sempre resulta em inscrita; a situação nunca é
  `waitlist` nem `can_join` com `full`; `hasSeatLimit` (novo).
- `core/rules/kpi.ts`: `ParticipationStat.capacity` e `fillPercent` são `null` na capacitação.
- Semente: a G10 fica aberta, com 12 inscritos avulsos (os 10 de antes e os 2 que estavam na fila) e ninguém na fila.
- Equipe: campo Vagas só com o tipo Terapia em grupo; detalhe e programa da capacitação mostram "N inscritos"; indicadores
  (grupos e financeiro) dizem "sem limite" e "não se aplica"; `features/settings/pages/params.page.ts` e
  `assumptions.page.ts` dizem "Vagas padrão da turma de terapia em grupo".
- App do cuidador (mínimo): `seatsText(null)` devolve texto vazio e a linha de vagas não aparece para capacitação.

### Ponto 11: plano Livre sem Rede

- `core/rules/plan-quotas.ts`: `PlanQuotas.network` (falso no Livre). `core/rules/plan-features.ts`: `network_search` e
  `request_service` leem dali.
- `core/rules/plans.ts`: `network_initial_access` sai do Livre e entra no Essencial; o rótulo vira "Acesso à rede
  credenciada".
- `core/rules/service-requests.ts`: `planHasNetwork`, `planCanRequestService`, `NETWORK_PLAN_BLOCKED`,
  `PLAN_LOSS_CANCEL_REASON`, `isCancelledOnPlanLoss`.
- `core/network/caregiver-network.service.ts`: recusa no núcleo (busca vazia, ficha inexistente, pedidos não listados;
  pedir, cancelar, avaliar e corrigir falham).
- `core/network/network-access.service.ts` (novo): `hasNetwork` e `reconcilePlanLoss`, chamado por
  `SubscriptionService.applyDueChanges` e por `features/partners/state/companies.service.ts` (contrato de empresa que
  devolve o cuidador ao Livre).
- `features/network/state/network-admin.service.ts`: registrar pedido em nome de cuidador do Livre é recusado
  (`REQUEST_PLAN_BLOCKED_TEXT`).
- Semente (`build-network.ts`, `build-caregiver-app.ts`, `plan-of.ts` novo): os pedidos são sorteados só entre os 9
  assinantes que não são pessoas de demonstração (C06, C07, C09, C11, C14, C17, C21, C22 e C23). Totais (213 e 124), somas e
  médias iguais. Personas: João, Marlene e Raimunda sem pedidos; Elza com 1 enviado ao P11 (`srq_0197`); Rita com 1 serviço
  a avaliar (`srq_0126`, P01); Maria sem pedidos; Ana com histórico curto (`srq_0019` e `srq_0085` avaliados e `srq_0196`
  enviado ao P11, que era o pedido fixo do João).
- App do cuidador (mínimo): `today/state/today-view.service.ts`, o cartão "Como foi o atendimento de ...?" não nasce para
  quem não tem `network_search`.

### Ponto 12: tipos de compromisso e "Quando"

- `core/models/caregivers.ts`: `CareAppointmentKind` (11 valores).
- `core/rules/care-agenda.ts`: tipos, rótulos, regra por plano e as funções do campo "Quando".
- Semente: os 62 compromissos usam os tipos novos; para quem está no Livre, só `appointment` e `therapy`; os 3 títulos
  "Atendimento com psicólogo da Nexus" viraram "Sessão de terapia".
- Equipe: `features/caregivers/components/elder-care.component.ts` usa os rótulos do núcleo.
- App do cuidador (mínimo): `routine/pages/agenda.page.ts` (mapa de ícones provisório, opções pelo plano, tipo mostrado por
  `displayAppointmentKind`) e `ui/cg-calendar.component.ts` (tipos e rótulos vindos do núcleo; marcas provisórias).

### Migração v4 para v5

`core/storage/migrations.ts`: `SCHEMA_VERSION = '5'` e `MIGRATION_V4_TO_V5`, com os 6 passos do PM na ordem pedida. Só
reescreve a coleção que mudou, tolera coleção ausente, pode rodar duas vezes e não apaga nada. Testes por passo em
`core/storage/migration-v5.spec.ts` (inclusive o caminho v3 para v5 pelo `StorageService`).

## 3. Contrato novo para o lote B

### 3.1 Nome dos encontros e vagas (`core/rules/activity-labels.ts`)

| Nome | Assinatura | Para quê |
|---|---|---|
| `GROUP_THERAPY_TITLE` | `'Terapia em grupo'` | o título gravado de toda terapia |
| `activityName` | `(activity: Pick<Activity, 'kind' \| 'title' \| 'leaders'>) => string` | "Terapia em grupo com Marina Gomes" (vários: "A e B"); capacitação: o título; sem condutor: "Terapia em grupo" |
| `activityScheduleLine` | `(activity: Pick<Activity, 'meetings'>, now: ISODateTime) => string \| null` | "quartas às 16:00" ou "11/11 às 16:00"; `null` sem encontro |
| `activityFullLabel` | `(activity, now) => string` | nome e linha juntos, para listas de uma linha |
| `leaderNames` | `(activity) => string` | "Marina Gomes e Jessica Rosa" |
| `hasSeatLimit` / `kindHasSeatLimit` | `(activity) => boolean` / `(kind) => boolean` | só `group_therapy` |
| `seatLimitOf` | `(activity) => number \| null` | `null` na capacitação |

`now` vem do relógio (`Clock.now()`), nunca de `new Date()`. Toda tela que mostra o nome de um encontro usa `activityName`.
Já usam: Encontros (cartão, Minhas inscrições, herói do detalhe, aviso de inscrição), Hoje e Agenda (por
`state/event-type.ts`), Meu plano (por `LostGroup.title`). Falta ao lote B a linha de dia e hora (`activityScheduleLine`) em
cada lista do cuidador: com 7 turmas com o mesmo nome base, ela é o que distingue.

### 3.2 Inscrição (`core/groups`)

- `GroupMembershipService.seatsFree(activity): number | null` (`null` = sem limite) e `isFull(activity): boolean`.
- `CaregiverActivitiesService.seatsFree(activity): number | null` e `hasSeatLimit(activity): boolean`.
- `ActivityStanding`: em capacitação nunca vem `{ kind: 'waitlist' }`; `can_join` vem sempre com `full: false` e
  `position: null`. `EnrollOutcome.waitlisted` é sempre `false` e `leave(...).promoted` vem sempre vazio em capacitação.
- `Activity.capacity` e `Activity.theme` são opcionais: não leia direto, use `seatLimitOf` e (na equipe) `themeLabelOf`.

### 3.3 Rede por plano

- Chaves: `ctx.canUse('network_search')` e `ctx.canUse('request_service')` são falsas no Livre e verdadeiras no Essencial,
  no Cuida e no Sustenta. Sugestão do PM para `state/plan-access.ts`: `hasNetwork(ctx) => ctx.canUse('network_search')`.
- `CaregiverNetworkService.hasNetwork(caregiverId): boolean`.
- Com a sessão de um cuidador do Livre: `searchable()` e `search()` devolvem `[]`, `countIn()` devolve 0, `viewOf()`
  devolve `undefined`; `requestsOf`, `ordersOf`, `awaitingCount`, `toEvaluateCount` e `openRequestWith` vêm vazios;
  `createRequest`, `cancelRequest`, `evaluate` e `correctEvaluation` devolvem `{ ok: false, error: NETWORK_PLAN_BLOCKED }`.
  A frase `NETWORK_PLAN_BLOCKED` é do domínio e NÃO deve ir para a tela (o app não anuncia o que o plano não inclui).
- `NetworkAccessService.reconcilePlanLoss(caregiverId?)`: já é chamado quando a queda para o Livre passa a valer. O pedido
  sem resposta vira `cancelled_by_user` com `reason = PLAN_LOSS_CANCEL_REASON`.
- Ao subir de plano tudo volta na hora (as leituras conferem o plano a cada chamada).

### 3.4 Selo (`ProviderPublicView`)

- `wellRated: boolean` e `wellRatedLabel: string | null` ("Profissional bem avaliado" para pessoa física, "Parceiro bem
  avaliado" para empresa). O campo `highlight` saiu da ficha pública. Nenhuma tela refaz a conta.
- Na semente levam o selo P01, P05, P07 e P11 (todos pessoa física). Nenhuma empresa da semente cumpre o corte hoje.

### 3.5 Compromissos da Agenda (`core/rules/care-agenda.ts`)

- `AppointmentKind` (= `CareAppointmentKind`): `'appointment' | 'therapy' | 'physiotherapy' | 'professional_caregiver' |
  'home_care' | 'nursing' | 'pharmacy' | 'clinic' | 'nutrition' | 'legal' | 'specialized_service'`. São 11, não 12: a
  Psicologia da rede ficou de fora por resposta do líder (a tabela G.2 do UX ainda lista 12).
- `APPOINTMENT_KINDS` (os 11, na ordem da tela), `BASE_APPOINTMENT_KINDS` (`appointment` e `therapy`),
  `NETWORK_APPOINTMENT_KINDS` (os 9 da rede), `DEFAULT_APPOINTMENT_KIND` (`'appointment'`, o que vem pré-escolhido).
- `APPOINTMENT_KIND_LABELS`: "Consulta ou compromisso", "Terapia", "Fisioterapia", "Cuidador(a)", "Atendimento domiciliar",
  "Enfermagem", "Farmácia", "Clínica", "Nutrição", "Advocacia" e "Serviço especializado".
- `appointmentKindsFor(planId)`: os 11 para quem tem a Rede, os 2 para o Livre. `canUseAppointmentKind(planId, kind)`.
- `displayAppointmentKind(kind: string, planId)`: o tipo que a tela mostra (no Livre, tipo da rede aparece como
  `appointment`; valor desconhecido também). O dado não muda.
- "Quando": `AppointmentWhen` é o texto `AAAA-MM-DDTHH:mm` (o valor de `datetime-local`). `whenProblem(when, now)` devolve
  `'when_required' | 'when_invalid' | 'when_past' | null`; `whenToInstant(when)` devolve o `ISODateTime` gravado em
  `CareAppointment.at`; `instantToWhen(at)` faz o caminho de volta (remarcar); `splitWhen(when)` separa dia e hora;
  `appointmentFormProblems({ title, place, when }, now)` devolve os problemas do formulário novo.
- O formulário antigo (`appointmentProblems`, com `date_*` e `time_*`) continua exportado só até a tela passar ao campo
  "Quando"; o lote B remove quando trocar.

### 3.6 Quem atende

- `SessionBookingService.psychologistFullName(psychologistId)`: o nome completo. Em `care/state/conversations.service.ts`
  (linhas 238, 241, 266, 269 e 366) e em `my-wellbeing/state/wellbeing-view.service.ts:264` ainda se usa `shortName`, que
  corta "João Eduardo" e "Maria José": trocar pelo nome completo (AC-R27-03).

## 4. Critérios de aceite

Atendidos neste lote (com teste):

| Ponto | Critérios | Onde está o teste |
|---|---|---|
| 1 | AC-R27-01, 02 (núcleo e semente), 04, 05, 06 (já existia), 07 | `core/seed/seed-round27.spec.ts`, `core/care/session-booking.service.spec.ts`, `features/groups/groups.spec.ts` |
| 6 | AC-R27-56, 57, 58, 62, 63, 65 (com o corte do líder) | `core/rules/well-rated.spec.ts`, `core/network/caregiver-network-plan.spec.ts` |
| 8 | AC-R27-85, 86, 87 (função única e os usos de núcleo e equipe), 88, 89, 90, 91, 92, 93 | `core/rules/activity-labels.spec.ts`, `core/groups/training-without-seats.spec.ts`, `features/groups/groups.spec.ts`, `core/storage/migration-v5.spec.ts` |
| 9 | AC-R27-96, 97 (regra), 98, 99, 100, 101, 102, 103, 104, 105 | `core/groups/training-without-seats.spec.ts`, `core/rules/kpi.spec.ts`, `features/groups/groups.spec.ts`, `features/settings/settings.spec.ts`, `core/storage/migration-v5.spec.ts` |
| 11 | AC-R27-124, 125, 130, 131, 132 (parte de núcleo), 134 (núcleo), 135, 136 | `core/network/caregiver-network-plan.spec.ts`, `core/rules/plan-features.spec.ts`, `core/seed/seed-round27.spec.ts`, `features/network/network.spec.ts`, `features/caregiver-app/today/today.spec.ts` |
| 12 | AC-R27-141 e 142 (regra), 143 (constante), 145 (regra), 151 (regra), 152, 153, 154, 155 (o modelo não liga a prestador) | `core/rules/care-agenda.spec.ts`, `core/seed/seed-round27.spec.ts`, `features/caregivers/caregivers.spec.ts`, `features/caregiver-app/routine/routine.spec.ts` |

Não atendidos neste lote (ficam com o lote B, salvo indicação):

- Ponto 1: AC-R27-03 na tela (trocar `shortName`), AC-R27-08 (varredura de nomes).
- Ponto 6: AC-R27-59 (comparação lado a lado), 60 (desenho e contraste), 61 (o texto "Em destaque" ainda está no catálogo
  `ui/kit/caregiver-kit.page.ts:100` e em comentários), 64 (frase "Nota 4,8 em 12 avaliações" junto do selo).
- Ponto 8: AC-R27-84 e 86 nas telas do cuidador (falta a linha de dia e hora em Encontros, Hoje e Agenda), 94 (pergunta
  frequente e textos de Meu plano, lote C).
- Ponto 9: AC-R27-95 e 106 (o cuidador já não vê vagas na capacitação, mas os textos da fila e a porta de Cuidar de mim,
  `care/state/care-hub.service.ts:38-60`, não foram revistos).
- Ponto 11: AC-R27-122, 123, 126, 127, 128, 129, 133, 137 e 138 (navegação, guardas de rota, guia, perguntas frequentes,
  Meu plano, Cartão e privacidade). Hoje o Livre ainda abre `/cuidador/rede`, mas encontra tudo vazio.
- Ponto 12: AC-R27-139, 140, 144, 146, 147, 148, 149 e 150 (seletor por ícone, campo "Quando", calendário com ícones).
  O formulário ainda tem o rótulo "Tipo", o erro "Escolha o tipo do compromisso." e os campos "Dia" e "Hora".
- Pontos 2, 3, 4, 5, 7, 10, 13 e 14: fora do lote A.

## 5. Desvios em relação ao PM, com o motivo

1. **Selo com o corte do líder** (4,7 em 10), não o do PM (4,5 em 5). Por isso os AC-R27-56 a 58 valem com os números
   novos: o selo vai a P01, P05, P07 e P11, e P02, P08 e P15 ficam sem. Na busca de Fisioterapia a ordem mudou (P11 e P01
   na frente; a Clínica Movimento Vital desceu).
2. **11 tipos de compromisso, não 12**: Psicologia da rede ficou de fora (resposta 4 do líder).
3. **"Atendimento domiciliar"** no rótulo de `home_care` dos compromissos (resposta do líder ao UX). O rótulo da categoria
   na busca da Rede (`network/state/network-copy.ts`) é do lote C e ainda diz "Home care".
4. **Horários dos 3 psicólogos novos na semente**: o PM deixava como opcional; o líder pediu. A semente tem 60 horários
   abertos a mais (72 no total). Eles continuam sem cuidadores atribuídos e sem conversas.
5. **Pedido cancelado pela queda de plano usa o estado `cancelled_by_user`**, com o motivo `PLAN_LOSS_CANCEL_REASON`. Criar
   um estado novo obrigaria a mexer em todos os mapas de rótulo da equipe e do cuidador; o motivo gravado já distingue o
   caso e fica visível à equipe.
6. **Pedido fixo do João foi para a Ana**, e a Ana recebeu dois serviços avaliados reatribuídos (com a avaliação junto). O
   PM dizia "Ana: histórico curto" sem detalhar; assim ela fica com o mesmo desenho de dados que o João tinha, e os testes
   de Meus pedidos só trocaram de pessoa.
7. **Busca e ficha sem `caregiverId`**: `search`, `searchable`, `countIn` e `viewOf` não recebem o cuidador, então a recusa
   para o Livre usa a sessão (`CaregiverOwnership.actorId()`). Sem sessão de cuidador (equipe e testes do núcleo) continuam
   valendo, como nas outras bordas de posse.
8. **`appointmentProblems` antigo mantido** ao lado do novo, para a tela da Agenda (lote B) compilar sem redesenho.
9. **Toques no app do cuidador além dos listados pelo PM**: `state/event-type.ts` (2 linhas, nome composto em Hoje e
   Agenda), `today/state/today-view.service.ts` (1 condição, AC-R27-125) e `groups/pages/groups.page.ts` (nome composto e
   linha de vagas vazia na capacitação). Sem eles, as 7 turmas apareceriam todas como "Terapia em grupo" e o Livre veria o
   convite de avaliar com dado antigo.
10. **`syncStatus` não corrige capacitação com estado `full` antigo**: o PM pede que ele não mexa nela. Quem corrige é a
    migração v5; editar uma atividade de terapia para capacitação também a devolve a `open`.
11. **Documentos não atualizados** (docs/20, docs/21, docs/11, docs/10): ficam com o lote C2, como no plano do PM.

## 6. Pendências e avisos para o lote B

- `AgendaService.add` e `update` (`routine/state/agenda.service.ts`) ainda não recusam um tipo da rede para o Livre: a
  tela já só oferece os 2 tipos, mas a gravação direta aceita. Usar `canUseAppointmentKind(planId, kind)`.
- O tipo de compromisso ainda nasce `null` no formulário; usar `DEFAULT_APPOINTMENT_KIND`.
- O mapa de ícones de `routine/pages/agenda.page.ts` é provisório (já com `calendar-check` e `heart-handshake` do UX); o
  definitivo vai para `state/service-kind.ts`, com `pill-bottle` na Farmácia.
- As marcas do calendário (`ui/cg-calendar.component.ts`) são provisórias: círculo para consulta, losango para terapia,
  quadrado cheio para fisioterapia e quadrado vazado para os demais tipos da rede. O lote B troca por ícones.
- Testes do app do cuidador ajustados só no necessário (o lote B reescreve): `network/*.spec.ts` (o João virou a Ana; a
  ordem da busca; o selo), `groups/groups.spec.ts`, `routine/routine.spec.ts`, `ui/cg-calendar.spec.ts`,
  `plan/plan.spec.ts`, `plan/state/plan-copy.spec.ts`, `today/today.spec.ts`, `state/state.spec.ts`,
  `family/family.spec.ts`, `state/ownership-edges.spec.ts` e `qa/caregiver-regression.qa.spec.ts`. Ainda há testes que
  abrem `/cuidador/rede` com o Livre e esperam a tela vazia: mudam quando a guarda de rota entrar.
- Ids úteis da semente: `srq_0196` (Ana, enviado ao P11), `srq_0019` e `srq_0085` (Ana, avaliados), `srq_0126` (Rita, a
  avaliar, P01), `srq_0197` (Elza, enviado ao P11), `srq_0206` (recusado pelo P14, de `cg_0006`).
- A concentração de pedidos em 9 cuidadores (de 17 a 34 cada) aparece no perfil do cuidador e na lista de pedidos da equipe.
- Dados já guardados em um navegador sobem para a v5 sozinhos; quem restaurar a demonstração recebe a semente nova.
