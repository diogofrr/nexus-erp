# Rodada de 27/11/2026: QA, primeira parte (lotes A e B1)

Fonte: `docs/22-rodada-pedido.md` (pedido do dono, decisões e respostas do líder, que vencem o PM e o UX),
`docs/22-rodada-pm.md` (critérios `AC-R27-NN`), `docs/22-rodada-dev-a.md`, `docs/22-rodada-dev-b1.md` e
`docs/22-rodada-ux.md` (seções A, B, D, E, F e G).

## 0. Como foi feito

- **O que foi validado**: o commit `e7c8c9c` (lote A em `5eb4e22` e lote B1 em `e7c8c9c`). O código foi lido em uma cópia
  extraída do commit (`git archive`), fora do repositório, porque os lotes B2 e C1 estavam editando o working tree ao mesmo
  tempo. Toda linha citada neste documento é a do commit `e7c8c9c`.
- **Somente leitura**: nenhum arquivo de código, teste ou estilo foi alterado. Sem commit.
- **Verificações rodadas** (no working tree, que já tinha edições do B2 e do C1 em andamento):

| Verificação | Resultado |
|---|---|
| `node scripts/check-core.mjs` | ok (736 arquivos de código, 136 do aplicativo do cuidador) |
| `pnpm run check:a11y` | ok (287 conferências) |
| Execução 1, núcleo: `migration-v5`, `seed-round27`, `caregiver-network-plan`, `well-rated`, `care-agenda`, `activity-labels`, `training-without-seats`, `plan-features` | 8 arquivos, 122 testes, todos verdes |
| Execução 2, telas do B1: `round27-b1`, `ui/ui`, `routine/routine`, `network/orders`, `today/today`, `plan/plan`, `guide/guide`, `card/card` | 8 arquivos, 247 testes, todos verdes |
| Execução 3, equipe e Rede: `features/groups/groups`, `features/network/network`, `features/caregivers/caregivers`, `features/settings/settings`, `subscription.service`, `network/search`, `network/provider`, `privacy/privacy`, `start/start`, `rules/kpi` | 10 arquivos, 262 testes, todos verdes |

  Foram 3 execuções pontuais das 6 permitidas. Não foi rodada a suíte inteira, nem servidor, nem `ng build`.
- **Vereditos**: PASSOU, FALHOU, NÃO VERIFICÁVEL SEM NAVEGADOR e PENDENTE (a parte que falta é do lote B2 ou do lote C, que
  ainda não estavam integrados; no commit `e7c8c9c` o critério não fecha, mas não é defeito do A nem do B1).
- **Selo e tipos da Agenda**: os critérios foram lidos com as respostas do líder (corte de 4,7 em 10 avaliações; 11 tipos
  de compromisso, sem a Psicologia da rede).

## 1. Resumo

| | Critérios |
|---|---|
| PASSOU | 107 |
| FALHOU | 5 (AC-R27-15, 128, 129, 156 e 160) |
| NÃO VERIFICÁVEL SEM NAVEGADOR | 4 (AC-R27-24, 26, 31 e 159) |
| PENDENTE de B2 ou C | 6 (AC-R27-03, 32, 95, 106, 158 e 165) |
| Total no escopo desta parte | 122 |

Migração v4 para v5: PASSOU (6 passos, idempotente, tolera coleção ausente), com uma ressalva P2 (QA-R27-08).

Defeitos: nenhum P0, 2 P1 (um deles a confirmar no navegador) e 12 P2. O plano Livre sem Rede está fechado no núcleo, nas
rotas, na navegação, em Hoje, no guia, nas perguntas frequentes e na Agenda. O que sobra do ponto 11 são dois textos
(QA-R27-01 e QA-R27-04).

## 2. Tabela por ponto

Caminhos relativos a `src/app/`, salvo indicação. `cg/` abrevia `features/caregiver-app/`.

### Ponto 1. Psicólogos reais (AC-R27-01 a 08)

| Critério | Veredito | Evidência |
|---|---|---|
| 01 | PASSOU | `core/seed/seed-round27.spec.ts:26`; "fictício" junto do CRP em `cg/care/pages/psychologist.page.ts:355` e `cg/care/state/conversations.service.ts:276` |
| 02 | PASSOU (núcleo e semente) | `core/seed/seed-round27.spec.ts:36` e `:48`; `core/care/session-booking.service.spec.ts`. A lista por formato na tela é do B2 (item do navegador) |
| 03 | PENDENTE (B2); falha no commit | `cg/care/state/conversations.service.ts:238`, `:241`, `:266`, `:269` e `:366` ainda usam `shortName`: o horário sai "08:00 com João" e "com Maria". Em Como estou já saiu (`my-wellbeing.spec.ts`) |
| 04 | PASSOU | `core/seed/seed-round27.spec.ts:69` |
| 05 | PASSOU | `core/seed/seed-round27.spec.ts:84` |
| 06 | PASSOU | regra em `features/groups/state/groups.service.ts` (`buildLeader`); teste em `features/groups/groups.spec.ts` (sem a etiqueta do critério) |
| 07 | PASSOU | `core/seed/seed-round27.spec.ts:112` |
| 08 | PASSOU (por busca manual, sem teste) | busca por "Dr." e "Dra." no app do cuidador só acha exemplos de prestador em comentário (`cg/network/ui/provider-avatar.component.ts:8` e `:36`). Ver o ponto de decisão D1 |

### Ponto 2. Caixa "Administrado" (AC-R27-09 a 22)

| Critério | Veredito | Evidência |
|---|---|---|
| 09 | PASSOU | `cg/ui/cg-dose.component.ts:89-110` (caixa nativa, rótulo visível, `aria-label` "Administrado: remédio dose, das hora"); `cg/ui/ui.spec.ts`, `cg/today/today.spec.ts` |
| 10 | PASSOU | nenhuma ocorrência em texto de tela, `aria-label`, título de folha nem pergunta frequente. Sobram só comentários (QA-R27-13) |
| 11 | PASSOU pelo script; conferir no navegador | `scripts/check-caregiver-a11y.mjs:574`; `styles/caregiver/_flows.scss:227` (56 px na variante grande) |
| 12 | PASSOU | `cg/today/pages/today.page.ts:369-391`; `cg/routine/pages/medications.page.ts:453-475` |
| 13 | PASSOU | `cg/today/pages/today.page.ts:393-396`; não há link "Desfazer" na linha (`cg-dose.component.ts:64-112`) |
| 14 | PASSOU | `cg/ui/cg-dose.component.ts:26` e `:159-162` (a desmarcação em até 1 s é ignorada e a caixa volta a ficar marcada); `ui.spec.ts`, `today.spec.ts` |
| 15 | FALHOU (P2, QA-R27-03) | "no horário" e "a administrar" só diferem por cor: `cg-dose.component.ts:68` e `styles/caregiver/_flows.scss:203-206`. Os outros dois estados têm texto |
| 16 | PASSOU (estrutura e teste); conferir no navegador | caixa nativa que não sai do lugar; `cg/ui/ui.spec.ts` |
| 17 | PASSOU | `cg/today/pages/today.page.ts:218` (`label="administrados"`); `cg/routine/routine.spec.ts` |
| 18 | PASSOU | `cg/state/dose-order.ts:26-34` (ordem fixada ao abrir); `today.spec.ts`, `routine.spec.ts` |
| 19 | PASSOU | `cg/routine/pages/medications.page.ts:389-404` ("Alterar o horário da administração"); hora futura recusada em `cg/routine/state/medication.service.ts:135` |
| 20 | PASSOU | `cg/today/pages/today.page.ts:374-381`; `cg/state/storage-status.service.ts:9-11`; `qa/caregiver-persistence.qa.spec.ts` |
| 21 | PASSOU | sem migração de `doseChecks` (`core/storage/migrations.ts:226-227`); `today.spec.ts` e `routine.spec.ts` ("18 e 21") |
| 22 | PASSOU | `cg/today/pages/today.page.ts:380` (ação "Desfazer" no aviso rápido) |

### Ponto 3. Folhas e modais (AC-R27-23 a 32)

| Critério | Veredito | Evidência |
|---|---|---|
| 23 | PASSOU, com ressalva (QA-R27-09) | `cg/ui/cg-sheet.component.ts:72-79` (título `h2`, `aria-labelledby`, botão "Fechar"), `:153-171` (Esc, fundo), `:129` (voltar do aparelho); `shared/ui/overlay/modal.ts:50-56` (foco volta a quem abriu). Quando quem abriu some da tela, o foco se perde em dois fluxos |
| 24 | NÃO VERIFICÁVEL SEM NAVEGADOR | CSS em `styles/caregiver/_flows.scss:29-100` (cabeçalho, corpo e rodapé); o jsdom não calcula rolagem |
| 25 | PASSOU (escopo do B1) | inventário de 24 folhas do B1: nenhuma com mais de um `btn--primary`; destrutivas em `btn--danger-quiet`; `initialFocus="safe-action"` em `agenda.page.ts:393`, `plan.page.ts:196`, `privacy.page.ts:206` e `:245`; no cancelamento de pedido o foco vai ao botão seguro por `orders.page.ts:580-590` |
| 26 | NÃO VERIFICÁVEL SEM NAVEGADOR | `styles/caregiver/_flows.scss:15-26` |
| 27 | PASSOU (estrutura); conferir no navegador | campos em `app-form-field` com rótulo e erro junto do campo (`agenda.page.ts:354-372`, `medications.page.ts:322-386`, `profile.page.ts:182-285`) |
| 28 | PASSOU | "Excluir compromisso" e "Manter compromisso" (`agenda.page.ts:393-402`), "Cancelar pedido" e "Manter pedido" (`orders.page.ts:276-279`), "Retirar a autorização" (`privacy.page.ts:216-219`), "Manter meu plano" (`plan.page.ts:229`). Nenhum "Sim" nem "OK" |
| 29 | PASSOU (escopo do B1) | lista de fatos em `agenda.page.ts:304-317` e `orders.page.ts:184-200`. Conversa e encontro são do B2 |
| 30 | PASSOU | `agenda.page.ts:705-707` e `:793-794` (o detalhe fecha antes); Meus pedidos usa uma folha só com modos (`orders.page.ts:173-293`); Privacidade e Como estou abrem por um estado único |
| 31 | NÃO VERIFICÁVEL SEM NAVEGADOR | regra global em `styles/caregiver/_vida.scss:479`; entrada da folha em `_flows.scss:24` |
| 32 | PENDENTE (B2) | as 24 folhas do B1 passam; `care/pages/psychologist.page.ts:346`, `:370` e `:390` e `groups/pages/groups.page.ts:264` e `:278` ainda têm "Voltar", e "Cancelar a conversa?" tem três botões (`psychologist.page.ts:385-391`) |

Nenhuma folha do escopo do B1 tem "Voltar" genérico (conferido no inventário completo dos `app-cg-sheet`).

### Ponto 5. Avaliação do serviço (AC-R27-44 a 55)

| Critério | Veredito | Evidência |
|---|---|---|
| 44 | PASSOU | Hoje: `cg/today/pages/today.page.ts:285-290`; grupo "Aguardando a sua avaliação": `cg/network/pages/orders.page.ts:119-130`; endereço: `orders.page.ts:378-400` |
| 45 | PASSOU | `orders.page.ts:350-358` (profissional e data de conclusão) e `:244` (o que foi pedido) |
| 46 | PASSOU | `cg/ui/cg-rating.component.ts:10-16`, `:52-66` (cinco opções numeradas, palavra de cada nota, eco "Sua nota: 4, bom"); nenhuma nota vem marcada |
| 47 | PASSOU | `orders.page.ts:246-256` (opcional, 500 caracteres, contador, dica sobre dados de saúde) |
| 48 | PASSOU | `orders.page.ts:257` |
| 49 | PASSOU | `orders.page.ts:546-554`; `cg/ui/cg-rating-pair.component.ts:24-30` |
| 50 | PASSOU | `orders.page.ts:565-569` (agradecimento na mesma folha); `network/orders.spec.ts` |
| 51 | PASSOU | `orders.page.ts:216-220` e `:271-273`; `core/network/caregiver-network.service.ts:400-402`; `orders.spec.ts` (sem a etiqueta) |
| 52 | PASSOU | `core/network/caregiver-network.service.ts:363-365`; `orders.spec.ts` |
| 53 | PASSOU (estrutura); alvo de 48 px no navegador | rádios nativos em `cg-rating.component.ts:52-62`; `orders.spec.ts` |
| 54 | PASSOU (sem teste) | `orders.page.ts:119` (`@if (toEvaluate().length > 0)`); `cg/today/state/today-view.service.ts:227-240` |
| 55 | PASSOU | `cg/network/network.routes.ts:13-16`; `today-view.service.ts:229`; `cg/round27-b1.spec.ts:69` |

### Ponto 6. Selo de bem avaliado (AC-R27-56 a 65, com o corte do líder)

| Critério | Veredito | Evidência |
|---|---|---|
| 56 | PASSOU | corte em um lugar só: `core/rules/arp.ts:56-57` e `:70-77`; a ficha pública já vem pronta em `core/network/caregiver-network.service.ts:212-222`; nenhuma tela refaz a conta (as telas só leem `wellRatedLabel`) |
| 57 | PASSOU | P01, P05, P07 e P11: `core/seed/seed-round27.spec.ts:253`; `core/network/caregiver-network-plan.spec.ts:211` |
| 58 | PASSOU | `core/rules/well-rated.spec.ts:30`, `:40`, `:51` e `:57` |
| 59 | PASSOU | busca: `cg/network/pages/search.page.ts:187-190`; comparação: `search.page.ts:231-232`; ficha: `cg/network/pages/provider.page.ts:89-90`; `round27-b1.spec.ts` |
| 60 | PASSOU (texto e ícone); contraste fica com o lote C | `cg/ui/cg-seal.component.ts:27-32` (ícone `award` e texto); o par do selo dourado ainda não está no `check:a11y` |
| 61 | PASSOU | zero "Em destaque" em texto de tela do app do cuidador; `search.spec.ts`, `provider.spec.ts`, `round27-b1.spec.ts` |
| 62 | PASSOU | `caregiver-network.service.ts:165-168`; `caregiver-network-plan.spec.ts:273` |
| 63 | PASSOU | `caregiver-network-plan.spec.ts:248` |
| 64 | PASSOU | `provider.page.ts:98-103` e `:206` (nota, número de avaliações e a frase do selo, com as constantes do núcleo) |
| 65 | PASSOU | `caregiver-network-plan.spec.ts:243` |

Empresa: "Parceiro bem avaliado" vem de `core/rules/arp.ts:60-63` e tem teste (`well-rated.spec.ts:63`,
`caregiver-network-plan.spec.ts:233`). Nenhuma empresa da semente cumpre o corte, então o texto só aparece no catálogo do
kit (`cg/ui/kit/caregiver-kit.page.ts:115`).

### Ponto 8. Terapia sem tema, núcleo e equipe (AC-R27-84 a 94)

| Critério | Veredito | Evidência |
|---|---|---|
| 84 | PASSOU (equipe); telas do cuidador com o B2 | `features/groups/pages/new-activity.page.ts:113-121`, `program.page.ts:124` e `:286`, `activity-detail.page.ts:131-133`; `features/groups/groups.spec.ts` |
| 85 | PASSOU | `core/rules/activity-labels.ts:52-58`; `core/rules/activity-labels.spec.ts` |
| 86 | PASSOU (núcleo), com observação (QA-R27-14) | `core/rules/activity-labels.ts:80-91`; a linha nas listas do cuidador é do B2 |
| 87 | PASSOU (núcleo e equipe) | função única em `core/rules/activity-labels.ts`; usos em `core/commerce/subscription.service.ts` (`LostGroup.title`) e nas telas da equipe; `subscription.service.spec.ts`, `groups.spec.ts` |
| 88 | PASSOU | `core/models/groups.ts:14` (o tipo `GroupTheme` saiu); `seed-round27.spec.ts:121` |
| 89 | PASSOU | busca pelos quatro títulos antigos fora dos testes: zero; `seed-round27.spec.ts:131` |
| 90 | PASSOU | `new-activity.page.ts:113-121` e `:375`; `features/groups/state/groups.service.ts`; `groups.spec.ts` |
| 91 | PASSOU | `program.page.ts:124-128`, `:263` e `:286` |
| 92 | PASSOU | `core/storage/migrations.ts:248-251`; `core/storage/migration-v5.spec.ts:118` |
| 93 | PASSOU | `core/rules/activity-labels.ts:57`; `activity-labels.spec.ts` |
| 94 | PASSOU (por busca, sem teste) | nenhuma ocorrência de "tema" em texto de tela do app do cuidador |

### Ponto 9. Capacitação sem vagas, núcleo e equipe (AC-R27-95 a 106)

| Critério | Veredito | Evidência |
|---|---|---|
| 95 | PENDENTE (B2) | o núcleo já não entrega fila nem "lotado" para capacitação; os textos de `cg/groups/pages/groups.page.ts` e de `cg/care/state/care-hub.service.ts` são do B2 |
| 96 | PASSOU | `core/groups/training-without-seats.spec.ts:45` |
| 97 | PASSOU (regra) | `training-without-seats.spec.ts:87`; a frase de confirmação é do B2 |
| 98 | PASSOU | `seed-round27.spec.ts:151` |
| 99 | PASSOU | `core/rules/activity-labels.ts:19-31`; `training-without-seats.spec.ts:34`, `:62` e `:73` |
| 100 | PASSOU | `training-without-seats.spec.ts:97` e `:117`; `seed-round27.spec.ts:168` |
| 101 | PASSOU | `new-activity.page.ts:175-176` e `:378`; `groups.spec.ts` |
| 102 | PASSOU | `activity-detail.page.ts:137-139`, `:163-169` e `:221`; `program.page.ts:278-296`; `features/groups/components/enroll-drawer.component.ts:132` |
| 103 | PASSOU | `features/groups/pages/indicators.page.ts:91-92` e `:155-174`; `features/finance/pages/indicators.page.ts:249-250`; `core/rules/kpi.spec.ts` |
| 104 | PASSOU | `core/storage/migrations.ts:252-275`; `migration-v5.spec.ts:128` e `:139` |
| 105 | PASSOU | `features/settings/settings.spec.ts` |
| 106 | PENDENTE (B2) | `cg/care/state/care-hub.service.ts` não foi revisto no B1 |

### Ponto 11. Plano Livre sem Rede (AC-R27-122 a 138)

| Critério | Veredito | Evidência |
|---|---|---|
| 122 | PASSOU | `cg/ui/cg-nav.component.ts:26-28`; `cg/round27-b1.spec.ts:43` (barra inferior e cabeçalho, nos 4 planos) |
| 123 | PASSOU | `cg/network/network.routes.ts:13-16` e as quatro rotas; `cg/card/card.routes.ts:11-14`; `round27-b1.spec.ts:69` (8 endereços) |
| 124 | PASSOU | `core/network/caregiver-network.service.ts:148-203`, `:235-238`, `:285-287`, `:330-332`, `:353-355` e `:397-399`; `core/rules/plan-features.ts:72-74`; `caregiver-network-plan.spec.ts:44-131` |
| 125 | PASSOU | `cg/today/state/today-view.service.ts:227-231`; `today.spec.ts` |
| 126 | PASSOU | `cg/guide/state/guide-content.ts:146-160` e `guideStepFor`; `cg/guide/guide.spec.ts` |
| 127 | PASSOU | `guide-content.ts:354-372` e `visibleFaq` (`:387-405`): a pergunta some da lista e da busca e o título vira "A Nexus" |
| 128 | FALHOU (P1, QA-R27-01) | a parte do Livre passa (`cg/plan/state/plan-copy.ts:71-76`). A segunda frase do critério não: o quadro só mostra a Rede na coluna do Sustenta (`plan-copy.ts:243-245`; `cg/plan/plan.spec.ts:184-185` afirma a ausência no Essencial e no Cuida, com um comentário que diz o contrário na linha 182) |
| 129 | FALHOU (P2, QA-R27-04) | a varredura passa para "Rede", "rede credenciada", "Pedir serviço" e "Cartão Nexus" (`round27-b1.spec.ts:95-126`), mas "Meus pedidos" aparece ao Livre em Privacidade (`cg/privacy/pages/privacy.page.ts:90`) e a Política de privacidade cita "rede credenciada" (`core/seed/build-lgpd.ts:88`); os dois ficaram fora do teste |
| 130 | PASSOU | `seed-round27.spec.ts:185` |
| 131 | PASSOU | `seed-round27.spec.ts:203` |
| 132 | PASSOU, com ressalvas (QA-R27-07 e 10) | `core/commerce/subscription.service.ts:449-452`; `core/network/network-access.service.ts:38-63`; `caregiver-network-plan.spec.ts:161`; `round27-b1.spec.ts:128` |
| 133 | PASSOU | `plan-copy.ts:160-165`, `:205-211` e `:219-225`; `plan.spec.ts:335`; `plan/state/plan-copy.spec.ts:124` |
| 134 | PASSOU | `caregiver-network-plan.spec.ts:115`; `round27-b1.spec.ts:142` |
| 135 | PASSOU | `core/storage/migrations.ts:289-315`; `migration-v5.spec.ts:189` e `:198` |
| 136 | PASSOU | `features/network/state/network-admin.service.ts:800-803`; `features/network/network.spec.ts`; `core/rules/plans.spec.ts` |
| 137 | PASSOU | `cg/card/card.routes.ts:11-14`; `cg/card/card.spec.ts` |
| 138 | PASSOU (sem teste próprio para o Livre) | `cg/privacy/state/privacy.service.ts:189-202`; `core/privacy/data-subject-request.service.ts:262` |

Caminhos adversariais conferidos para o Livre, todos fechados: endereço direto (guarda nas 4 rotas e no Cartão); Hoje
(cartão de avaliação e próximo compromisso); guia e perguntas frequentes (inclusive a busca); Mais, Perfil, Família e Ajuda
(varredura do teste); gravação direta de compromisso com tipo da rede (`cg/routine/state/agenda.service.ts:149-157`,
teste em `routine.spec.ts:476`); compromisso antigo de tipo da rede (aparece como "Consulta ou compromisso" em
`agenda.page.ts:495` e `today-view.service.ts:123`); dado antigo com serviço concluído sem avaliação; queda de plano com
pedido em andamento (no núcleo, também pelo contrato de empresa, `features/partners/state/companies.service.ts:625-627`);
registro de pedido pela equipe. Mensagens e conteúdos da semente não citam a Rede da Nexus para o Livre.

### Ponto 12. Compromisso por ícone e "Quando" (AC-R27-139 a 155, com 11 tipos)

| Critério | Veredito | Evidência |
|---|---|---|
| 139 | PASSOU | `cg/routine/pages/agenda.page.ts:343-349` (legenda "Qual é o compromisso?"); nenhuma ocorrência de "Tipo" na tela; `routine.spec.ts` |
| 140 | PASSOU (estrutura); desenho no navegador | `cg/ui/cg-kind-picker.component.ts:30-52` (rádios nativos, contorno e marca do visto); alvo em `scripts/check-caregiver-a11y.mjs:575` |
| 141 | PASSOU (11 opções) | `core/rules/care-agenda.ts:30-44`; `cg/state/service-kind.ts:31-45`; `round27-b1.spec.ts:161` (ícones diferentes entre si) |
| 142 | PASSOU | `core/rules/care-agenda.ts:69-71`; `care-agenda.spec.ts`; `routine.spec.ts` |
| 143 | PASSOU | `agenda.page.ts:446` e `:672-678` |
| 144 | PASSOU | `agenda.page.ts:359-367` (um rótulo, um controle, um erro); não existem "Dia" nem "Hora" |
| 145 | PASSOU, com risco de navegador (QA-R27-02) | `core/rules/care-agenda.ts:118-131`; frases em `agenda.page.ts:61-63`; `routine.spec.ts`. A data que não existe só nasce pela regra do núcleo (o controle nativo não deixa digitar) |
| 146 | PASSOU | `agenda.page.ts:658-682`; `cg/routine/state/agenda-format.ts:62-68`; eco "Confira a hora." em `agenda.page.ts:361-366` |
| 147 | PASSOU | `agenda.page.ts:336-341` e `:692-708` |
| 148 | PASSOU (estrutura); leitura dos ícones no navegador | lista: `cg/routine/components/agenda-entry.component.ts:72-85`; calendário e legenda: `cg/ui/cg-calendar.component.ts`; Hoje: `cg/today/pages/today.page.ts:184-191` |
| 149 | PASSOU | `cg-calendar.component.ts:67-77` (`calendarDayLabel`); `agenda-entry.component.ts:95-98` |
| 150 | PASSOU | `agenda.page.ts:516-561`; no calendário "Para você" usa o ícone `heart` (desvio 3 do DEV, aceitável) |
| 151 | PASSOU | `core/rules/care-agenda.ts:83-86`; `agenda.service.ts:149-157` (o tipo guardado não muda ao remarcar) |
| 152 | PASSOU | `core/storage/migrations.ts:154-180` e `:277-287`; `migration-v5.spec.ts:169` |
| 153 | PASSOU | `seed-round27.spec.ts:268`, `:276` e `:285` |
| 154 | PASSOU | `features/caregivers/components/elder-care.component.ts:32` e `:130`; `features/caregivers/caregivers.spec.ts` |
| 155 | PASSOU | o modelo não liga o compromisso a prestador; nenhum link para a Rede na folha; `routine.spec.ts` |

Fuso: "Quando" é lido como hora de Brasília (`core/clock/date-utils.ts:169-177`), igual ao resto do aplicativo, e o
instante gravado é o escolhido (`core/rules/care-agenda.ts:134-138`).

### Ponto 13. Mensagens de erro (AC-R27-156 a 166)

| Critério | Veredito | Evidência |
|---|---|---|
| 156 | FALHOU (P2, QA-R27-05) | passa nos campos de `app-form-field` (`shared/ui/forms/form-field.component.ts:59-64`) e nas notas (`cg/ui/cg-rating.component.ts:46-49`). Falha nos grupos e caixas: o erro não é ligado ao controle e o controle não leva `aria-invalid` |
| 157 | PASSOU | frases de domínio lidas uma a uma (`core/care/dose-check.service.ts:53-59`, `core/care/wellbeing-check.service.ts:62`, `core/care/caregiver-registration.service.ts:100-113`, `cg/start/state/profile.service.ts:77-176`, `core/network/caregiver-network.service.ts:283-411`); sem caixa alta, sem código e sem inglês. Ressalva em QA-R27-10 |
| 158 | PENDENTE (lote C) | os pares novos de contraste ainda não entraram no `check:a11y` |
| 159 | NÃO VERIFICÁVEL SEM NAVEGADOR | tamanho do texto de erro vem do CSS (`styles/caregiver/_flows.scss`) |
| 160 | FALHOU (P2, QA-R27-06) | o resumo passa na Agenda, em Remédios, no Perfil e no cadastro (`shared/ui/forms/error-summary.component.ts:60-72` e `:140-152`; `round27-b1.spec.ts`, `routine.spec.ts`). Falha em formulários sem resumo e com Enter dentro de um campo |
| 161 | PASSOU | frase única em `cg/state/copy-feedback.ts:31-33`; `cg/my-wellbeing/state/wellbeing-view.service.ts:205` não repassa mais exceção desconhecida; todos os usos de `.message` nas telas estão atrás de `instanceof` de erro de domínio (`today.page.ts:385`, `medications.page.ts:468`, `:519` e `:656`, `profile.page.ts:492`, `start.page.ts:1003`, `today-view.service.ts:215`) |
| 162 | PASSOU | `today.page.ts:383-389` e `medications.page.ts:467-473` (tom `danger`, 8 s) |
| 163 | PASSOU | os 4 erros à mão saíram; sobra `my-wellbeing.page.ts:241`, com a mesma classe e o mesmo desenho (desvio 14 do DEV) |
| 164 | PASSOU (teste só na Agenda) | os formulários não limpam o valor ao errar; `routine.spec.ts` |
| 165 | PENDENTE (B2 nas linhas 25 a 36) | as frases do núcleo e das telas do B1 conferidas por amostra batem com o catálogo F.6 |
| 166 | PASSOU | o desenho novo do resumo só vale com a entrada `action` (`error-summary.component.ts:60` e `:104-110`) e o CSS novo está sob `.cg-app`; `round27-b1.spec.ts` |

### Migração v4 para v5

| Item | Veredito | Evidência |
|---|---|---|
| Versão e cadeia única | PASSOU | `core/storage/migrations.ts:238-241` e `:320`; `migration-v5.spec.ts:104` |
| Passo 1 (terapia sem tema, título fixo) | PASSOU | `migrations.ts:248-251`; spec `:118` |
| Passo 2 (capacitação sem vagas, lotada vira aberta) | PASSOU | `migrations.ts:252-256`; spec `:128` |
| Passo 3 (fila de capacitação vira inscrita, sem recalcular cobrança) | PASSOU | `migrations.ts:264-275`; spec `:139` |
| Passo 4 (tipos de compromisso; desconhecido vira "appointment") | PASSOU | `migrations.ts:154-180` e `:277-287`; spec `:169` |
| Passo 5 (Livre perde o acesso à rede; pagos mantêm) | PASSOU | `migrations.ts:289-301`; spec `:189` |
| Passo 6 (pedido sem resposta do Livre cancelado com motivo) | PASSOU, com ressalva (QA-R27-08) | `migrations.ts:303-315` e `:206-218` (mesma conta de plano de `core/data/plan-lookup.ts`); spec `:198` |
| Idempotente | PASSOU | `migrations.ts:189-191` (`sameRows`, só reescreve o que mudou); spec `:234` e `:260` |
| Tolera coleção ausente, vazia ou que não é lista | PASSOU | spec `:243` |
| Não apaga nada; não mexe em doses, conversas nem horários | PASSOU | spec `:220` |
| Sobe sozinha na inicialização (v4 e v3) | PASSOU | spec `:275` e `:307` |

## 3. Defeitos

### P0 (bloqueia a publicação)

Nenhum.

### P1 (corrigir antes de publicar)

**QA-R27-01. Meu plano não diz que a Rede começa no Essencial: o quadro de planos só mostra a Rede na coluna do Sustenta.**
- Critério: AC-R27-128 ("o quadro continua mostrando a Rede nas colunas do Essencial, do Cuida e do Sustenta").
- Onde: `features/caregiver-app/plan/state/plan-copy.ts:243-245` (`boardPerks` corta em 3 destaques; no Essencial e no
  Cuida a linha da Rede é a quarta). O teste `features/caregiver-app/plan/plan.spec.ts:182-186` tem o comentário certo e a
  afirmação errada: confirma a ausência nas colunas do Essencial e do Cuida.
- Passos: entrar como `cg_0003` (Livre), abrir Mais, Meu plano e olhar o quadro "Compare os planos".
- Esperado: as três colunas pagas citam a Rede credenciada. Meu plano é o único lugar que pode explicar a Rede ao Livre.
- Obtido: Essencial e Cuida mostram organização, Cartão e conteúdos; só o Sustenta cita a Rede. Quem está no Livre conclui
  que a Rede só vem no plano mais caro. Antes da rodada o corte já existia, mas a Rede era de todos; agora ela é o que
  diferencia o plano pago.
- Sugestão: pôr a linha da Rede entre as três primeiras do Essencial e do Cuida, ou dar à Rede uma linha própria no quadro,
  como as cotas.

**QA-R27-02. Campo "Quando": `step="300"` com `min` igual ao minuto de agora desalinha os minutos do seletor (confirmar no navegador).**
- Critério: AC-R27-144 e 145 (e a nota do PM: o controle tem de funcionar nos navegadores do público).
- Onde: `features/caregiver-app/routine/pages/agenda.page.ts:360` (`step="300"` e `[attr.min]="whenMin()"`) e `:454`
  (`whenMin` é o agora com precisão de minuto). A especificação veio do UX (G.4).
- Por que: no HTML a base do passo é o valor de `min`. Com `min` em 10:37 e passo de 5 minutos, os valores válidos são
  10:37, 10:42, 10:47 e assim por diante. No Chrome e no Edge de computador a coluna de minutos do seletor e as setas do
  teclado seguem essa base, então a pessoa veria 02, 07, 12 no lugar de 00, 05, 10. O valor sugerido (09:00) fica fora do
  passo.
- Passos: em um computador, abrir Rotina, Agenda, "Adicionar compromisso" em um minuto que não seja múltiplo de 5, tocar
  em "Quando" e olhar os minutos; depois usar as setas para cima e para baixo no campo dos minutos.
- Esperado: minutos de 5 em 5 a partir de 00.
- Sugestão: arredondar o `min` para baixo, para o múltiplo de 5 minutos, ou tirar o `step`. A validação de passado já é
  do núcleo (`whenProblem`), então nada se perde.
- Situação: defeito provável, lido no código. Se o navegador não confirmar, cai para P2.

### P2 (pode ficar para depois da publicação)

**QA-R27-03. Dose "no horário" só se distingue por cor.** AC-R27-15. `ui/cg-dose.component.ts:68` só liga a classe
`is-due`; `src/styles/caregiver/_flows.scss:203-206` muda o fundo e o contorno. Não há texto, ícone nem descrição para o
leitor de tela. Segue o desenho do UX (A.2), mas não cumpre o critério. Esperado: um sinal além da cor (por exemplo a
palavra "Agora" junto da hora, com `aria-describedby`).

**QA-R27-04. Livre vê "Meus pedidos" em Privacidade, e a varredura do teste não confere esse termo.** AC-R27-129.
`privacy/pages/privacy.page.ts:90` (título da lista de pedidos de dados); `round27-b1.spec.ts:121` não inclui "Meus
pedidos" e remove a Política de privacidade (`:118`), que cita "rede credenciada" (`core/seed/build-lgpd.ts:88`). A rota
do Assistente ainda não entra na varredura (B2). Passos: entrar como `cg_0003`, abrir Mais, Privacidade. Esperado: outro
nome para a lista de pedidos de dados (por exemplo "Minhas solicitações"), que também evita dois "Meus pedidos" para quem
tem a Rede; e uma decisão do líder sobre a Política (ver D2).

**QA-R27-05. Erro de grupo e de caixa sem ligação com o controle.** AC-R27-156. `ui/cg-choice-group.component.ts` não
aceita `aria-describedby` nem `aria-invalid`, e `app-cg-field-error` é usado sem `errorId` em
`my-wellbeing/pages/my-wellbeing.page.ts:258-260` ("Agendar um horário"), `network/pages/provider.page.ts:172-175`
("Onde?") e `plan/pages/plan.page.ts:209-212` ("Li e entendi"). Com `errorId` mas sem a ligação:
`privacy/pages/privacy.page.ts:269-274` e `routine/pages/agenda.page.ts:343-352`. O bloco não é região viva. Esperado: o
grupo aponta para o erro e leva `aria-invalid`, como já faz `routine/pages/medications.page.ts:340`.

**QA-R27-06. Foco não vai ao campo com problema fora dos formulários com resumo, e nem sempre dentro deles.** AC-R27-160.
(a) "Solicitar serviço" (`network/pages/provider.page.ts:266-277`) e "Agendar um horário"
(`my-wellbeing/pages/my-wellbeing.page.ts:397-401`) mostram o erro e deixam o foco no botão; "Solicitar serviço" mostra um
erro por vez (primeiro a necessidade, depois o local). (b) Com Enter dentro de um campo válido, o resumo não move o foco
(`shared/ui/forms/error-summary.component.ts:147-151` e `:199-205`); a Agenda e Remédios contornam chamando `focus()`
(`agenda.page.ts:783`, `medications.page.ts:639`), o Perfil e o cadastro não. O DEV registrou o item (b) como risco.

**QA-R27-07. Pedido cancelado pela queda de plano aparece ao cuidador como "Cancelado por você".**
`core/network/network-access.service.ts:48-52` grava `cancelled_by_user`; `network/state/network-copy.ts:73-74` e
`network/pages/orders.page.ts:492-493` mostram "Cancelado por você". Passos: Marcos (`cg_0026`) com um pedido enviado,
avançar a data além de D+9, subir de plano de novo e abrir Meus pedidos. Esperado: um texto que não atribua o cancelamento
à pessoa (o motivo já está gravado em `reason`). A equipe vê o motivo certo (`features/network/pages/requests.page.ts:174`).

**QA-R27-08. Migração v5, passo 6: não grava `respondedAt` nem trilha.** `core/storage/migrations.ts:307-311` troca só
`status` e `reason`; a mesma regra em tempo de execução grava também `respondedAt` e uma linha de auditoria
(`core/network/network-access.service.ts:48-60`). Efeito: o pedido migrado fica sem data de cancelamento na linha do tempo.

**QA-R27-09. Foco se perde quando quem abriu a folha some.** AC-R27-23 e UX B.6. (a) Excluir compromisso
(`routine/pages/agenda.page.ts:797-816`): a linha deixa de existir e ninguém leva o foco ao título da página. (b) Cancelar
pedido (`network/pages/orders.page.ts:513-523`): a linha vai para "Anteriores", que fica recolhido; `afterClose` só trata o
agradecimento (`:422-428`). `shared/ui/overlay/modal.ts:50-56` só devolve o foco se o elemento ainda aceita foco.

**QA-R27-10. A frase do domínio sobre plano pode chegar à tela.** `NETWORK_PLAN_BLOCKED`
(`core/rules/service-requests.ts:34`) é repassada como erro de ação em `network/pages/orders.page.ts:516` e `:562` e em
`network/pages/provider.page.ts:275`. Só acontece se o plano cair com a tela da Rede aberta (outra aba, por exemplo), mas
quando acontece o app anuncia o que o plano não inclui. Esperado: nesse caso, levar a Hoje em silêncio.

**QA-R27-11. Remarcar valida campos que não estão na tela.** `routine/pages/agenda.page.ts:471` confere título e lugar
também no modo remarcar, que só mostra "Quando" (`:336-341`). Um compromisso antigo com nome acima do limite trava a
remarcação com um erro que aponta para um campo que não existe.

**QA-R27-12. Desmarcar a dose sem tratamento de falha.** `today/pages/today.page.ts:393-396` e
`routine/pages/medications.page.ts:477-480` chamam `unmark` fora de `try`; se o remédio foi removido entre o aviso rápido e
o toque em "Desfazer", a exceção fica sem aviso.

**QA-R27-13. Resíduos de "Dei" em comentários.** `state/dose-order.ts:18-19`, `today/pages/today.page.ts:37`,
`ui/cg-page-header.component.ts:11` ("Marque o que você já deu hoje.") e `src/styles/_caregiver.scss:1020` e `:1068-1070`.
Não chegam à tela; entram na limpeza do lote C, junto do termo novo do `check-core` (AC-R27-75).

**QA-R27-14. Turma com um único encontro por vir é descrita como recorrente.**
`core/rules/activity-labels.ts:80-91`: com um só encontro restante a linha diz "quartas às 16:00", e não a data. Avaliar
exigir dois encontros para a forma recorrente.

### Pontos para decisão do líder (não são defeitos)

- **D1.** A Rede continua oferecendo a categoria Psicologia, com a prestadora P13 (psicóloga que não é dos 7). O pedido do
  dono fala em "toda e qualquer terapia em grupo ou individual" com os 7 nomes. As decisões só fecharam a conversa
  individual e a terapia em grupo da Nexus; vale confirmar se a psicologia da rede fica.
- **D2.** A Política de privacidade (documento legal, igual para todos) cita "rede credenciada" e é lida também pelo Livre.
- **D3.** O selo de empresa ("Parceiro bem avaliado") não aparece em nenhuma tela real com a semente de hoje.

## 4. O que só dá para ver no navegador (para o líder conferir)

1. AC-R27-24: só o corpo da folha rola, com cabeçalho e rodapé à vista, em 360 x 640 e letra Bem grande, nas três folhas
   mais longas (Política de privacidade, Comparação de profissionais e Novo remédio).
2. AC-R27-26: folha na base abaixo de 768 px e diálogo central de até 560 px acima; nenhuma rolagem horizontal em 320 px.
3. AC-R27-31: entrada da folha parada com movimento reduzido; Ajuda agora sem animação.
4. AC-R27-159: texto de erro com 16 px ou mais no tamanho normal, crescendo com a letra.
5. AC-R27-11 e 16: alvo real da caixa "Administrado" (48 px; 56 px na variante grande, com o João) e Espaço marcando sem o
   foco sair; linha da dose em 320 px com letra Bem grande, sem cortar o nome do remédio.
6. Dose: toque duplo de verdade (o segundo toque em menos de 1 s não desmarca); aviso rápido "Registrado às HH:mm" com
   "Desfazer" por 8 s; o que o leitor de tela anuncia ("Administrado: Losartana 50 mg, das 08:00, caixa de seleção,
   marcada, às 07:37").
7. QA-R27-02: o seletor de "Quando" no Chrome e no Edge de computador, no Firefox, no Safari do iPhone e no Chrome e no
   Samsung Internet do Android; data no passado bloqueada pelo `min`.
8. Folhas: foco no título ao abrir, foco de volta a quem abriu depois de Esc, do X, do toque no fundo e do voltar do
   aparelho; Remarcar a partir do detalhe (uma folha por vez) e o foco depois de excluir (QA-R27-09).
9. Calendário: os ícones de 12 px no celular são legíveis e distinguíveis; a legenda "Compromissos deste mês" não quebra;
   dia com 4 ou mais compromissos mostra 2 ícones e "+N".
10. Seletor por ícone: os 11 ladrilhos em 320 px com letra Bem grande; os 2 do Livre lado a lado; a marca da opção
    escolhida sem depender de cor.
11. Selo dourado: contraste do texto e do ícone na busca, na ficha e na comparação (o par ainda não está no `check:a11y`).
12. Avaliação: cinco notas de 48 px cabendo em 320 px; o eco "Sua nota: 4, bom"; o agradecimento na mesma folha.
13. Livre (`cg_0003`): 4 itens nas duas larguras; `/cuidador/rede` e `/cuidador/rede/cartao` digitados na barra de
    endereço levam a Hoje; Marcos (`cg_0026`) depois de D+9.
14. Dados antigos de verdade: um navegador com dados da v4 guardados abre na v5 sem erro (a migração só foi exercitada com
    o armazenamento de teste).
15. Parte de tela do AC-R27-02 (os 7 nomes em cada formato), depois do B2.

## 5. Critérios sem teste automático

Sem nenhum teste que os proteja (conferidos só por leitura ou por script):

| Critério | O que falta |
|---|---|
| AC-R27-08 | varredura automática de nome de psicólogo fora dos 7 nas telas do cuidador |
| AC-R27-24, 26, 31 e 159 | só CSS; pedem teste visual ou conferência manual |
| AC-R27-27 | estrutura do formulário em folha (um campo por linha) |
| AC-R27-54 | ausência do grupo "Aguardando a sua avaliação" quando não há serviço a avaliar |
| AC-R27-60 | contraste do selo (par fora do `check:a11y`) |
| AC-R27-94 | pergunta frequente e Meu plano sem "tema" |
| AC-R27-138 | histórico de compartilhamentos e exportação para quem está no Livre com dado antigo |
| AC-R27-140 | alvo e marca da opção escolhida (só o alvo, pelo script) |
| AC-R27-157 | nenhuma varredura de caixa alta, código ou inglês nas frases de erro |
| AC-R27-158 | pares de contraste de erro (lote C) |
| AC-R27-164 | valor mantido depois do erro (só a Agenda tem afirmação) |
| AC-R27-165 | catálogo de erros conferido contra o código |

Com teste, mas com furo:

- AC-R27-128: o teste afirma o contrário do critério no Essencial e no Cuida (QA-R27-01).
- AC-R27-129: a varredura não inclui "Meus pedidos", a Política de privacidade nem a rota do Assistente (QA-R27-04).
- AC-R27-15: os testes conferem a classe do estado, não um sinal além da cor (QA-R27-03).
- AC-R27-156 e 160: os testes cobrem `app-form-field` e o resumo; não cobrem grupo, caixa nem formulário sem resumo
  (QA-R27-05 e 06).
- AC-R27-132: não há teste do texto que o cuidador lê no pedido cancelado pela queda de plano (QA-R27-07).

Cobertos por teste sem a etiqueta do critério: AC-R27-06 (`features/groups/groups.spec.ts`), 51 (`network/orders.spec.ts`),
61 (`network/search.spec.ts`, `network/provider.spec.ts`, `round27-b1.spec.ts`) e 93 (`core/rules/activity-labels.spec.ts`).

## 6. Pendências que não são do A nem do B1

- **B2**: AC-R27-03 (nome completo no horário e no resumo), AC-R27-32 (as 5 folhas de Conversar e de Encontros, ainda com
  "Voltar"), AC-R27-95 e 106 (textos de vaga e de fila na capacitação e na porta de Cuidar de mim), AC-R27-165 (linhas 25 a
  36 do catálogo), linha de dia e hora nas listas do cuidador (AC-R27-86) e a rota do Assistente na varredura do Livre.
- **C**: AC-R27-158 (pares de contraste), contraste do selo (AC-R27-60), termos "a gente" e "Dei" no `check-core`,
  remoção do estilo morto e dos comentários (QA-R27-13), rótulos "Como falar com a gente" de Hoje e de Como estou.
