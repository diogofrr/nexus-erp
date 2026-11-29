# Rodada de 27/11/2026: requisitos e critérios de aceite (PM)

Fonte: `docs/22-rodada-pedido.md` (pedido literal do dono e decisões do líder, que não se rediscutem). Este documento transforma os 14 pontos em requisito, critérios de aceite testáveis (`AC-R27-NN`), mapa de arquivos, conflitos com regras antigas e riscos. Escopo: aplicativo do cuidador (`/cuidador`) e entrada (`/login`); a visão da equipe (`/app`) só muda onde a regra obriga.

Como ler cada ponto: (1) requisito e comportamento, (2) critérios de aceite, (3) onde mexe, (4) conflitos, (5) riscos e o que não fazer. No fim: tabela-resumo, migração única v4 para v5 e ordem de implementação em 3 lotes.

Personas de teste por plano (ids da semente): Livre `cg_0003` (João), `cg_0004` (Marlene) e `cg_0018` (Raimunda); Essencial `cg_0002` (Maria) e `cg_0026` (Marcos, cancelamento agendado para D+9); Cuida `cg_0001` (Ana) e `cg_0008` (Rita); Sustenta `cg_0027` (Elza) e `cg_0024` (Lourdes). Sem sessão: `/cuidador/comecar` e `/cuidador/ajuda-agora`.

## 0. Fatos medidos no código (base das decisões)

Medidos gerando a semente em memória (`generateSeed`, sem servidor e sem a suíte de testes) e lendo o código. Não são estimativas.

**Planos na semente**: 340 cuidadores, dos quais 323 no Livre, 7 no Essencial, 5 no Cuida e 5 no Sustenta (17 pagantes: C01, C02, C06, C07, C08, C09, C11, C12, C14, C16, C17, C21, C22, C23, C24, C26 e C27).

**Pedidos de serviço da rede** (`serviceRequests`, 213 no total; `build-network.ts` sorteia o cuidador entre TODOS os 340, linhas 481, 688 e 775):

| | Livre | Essencial | Cuida | Sustenta |
|---|---|---|---|---|
| Pedidos (213) | 199 | 7 | 3 | 4 |
| Avaliações (124) | 117 | 4 | 2 | 1 |

- 138 cuidadores do Livre têm ao menos um pedido. Estado dos 199 pedidos do Livre: 117 avaliados, 27 concluídos sem avaliação, 16 aceitos, 11 enviados, 14 cancelados pela pessoa, 9 recusados e 5 cancelados pelo profissional.
- Personas do Livre: João (`cg_0003`) tem 3 pedidos (2 avaliados e 1 enviado ao P11, este fixado à mão em `build-network.ts:772`); Marlene (`cg_0004`) tem 1 concluído sem avaliação (hoje ela vê o cartão "Avaliar" em Hoje); Raimunda (`cg_0018`) não tem nenhum.
- Todas as médias de prestador dependem de avaliações do Livre (P07: 14 de 14; P05: 10 de 10; P02: 9 de 9).

**Prestadores e nota** (média = soma das duas notas de cada avaliação dividida por 2 vezes o número de avaliações; só com 5 ou mais, `ARP_MIN_EVALUATIONS`; arredondada a 2 casas, `core/rules/arp.ts:75`):

| Prestador | Categoria | Situação | Avaliações | Média | "Em destaque" hoje |
|---|---|---|---|---|---|
| P01 Dra. Renata Sampaio | Fisioterapia | ativo | 12 | 4,83 | sim |
| P02 Clínica Movimento Vital | Fisioterapia | ativo | 9 | 4,61 | sim |
| P03 Fisio em Casa Uberlândia | Fisioterapia | monitoramento | 8 | 4,25 | não |
| P04 Aline Cristina Pires | Cuidador(a) | monitoramento | 7 | 4,14 | não |
| P05 Valdir Antunes | Cuidador(a) | ativo | 10 | 4,70 | sim |
| P06 Cuidar Bem Home Care | Home care | monitoramento | 6 | 4,42 | não |
| P07 Enf. Priscila Gouveia | Enfermagem | ativo | 14 | 4,89 | sim |
| P08 Farmácia Vida Plena | Farmácia | ativo | 6 | 4,50 | sim |
| P09 Drogaria Santa Clara | Farmácia | monitoramento | 5 | 4,00 | não |
| P11 Dr. Eduardo Falcão | Fisioterapia | ativo | 10 | 4,70 | sim |
| P12 Dra. Sônia Peixoto | Fisioterapia | monitoramento | 6 | 4,33 | não |
| P13 Dra. Valéria Costa | Psicologia | ativo | 3 | sem nota | não |
| P15 Dr. Heitor Magalhães | Advocacia | ativo | 5 | 4,60 | sim |
| P20 Cuidadora Rosimeire Tavares | Cuidador(a) | ativo | 2 | sem nota | não |

Fora da busca (não aparecem ao cuidador): P10 e P14 suspensos, P16 e P17 candidatos, P18 reprovado, P19 descredenciado. Na busca há 14 prestadores (9 ativos e 5 em monitoramento).

**Encontros** (`build-ops.ts:114-176`):

| Id | Tipo | Título hoje | Quem conduz | Vagas | Estado | Inscritos e fila |
|---|---|---|---|---|---|---|
| G1 `act_0001` | terapia em grupo | Sobrecarga e autocuidado | Jessica Rosa | 6 | lotada | 6 e 2 na fila |
| G3 `act_0003` | terapia em grupo | Lidar com as perdas, em grupo | Marina Gomes | 8 | em andamento | 4 |
| G7 `act_0007` | terapia em grupo | Prevenção de conflitos familiares | Isabelle Ramos | 12 | rascunho | 0 |
| G8 `act_0008` | terapia em grupo | Organização da rotina | Gustavo Medeiros | 12 | aberta | 0 |
| G2 `act_0002` | capacitação | Prevenção de quedas | Dra. Renata Sampaio (rede) | 12 | aberta | 8 |
| G5 `act_0005` | capacitação | Comunicação com pessoas com demência | Dr. Augusto Pedrosa (convidado) | 12 | encerrada | histórico |
| G6 `act_0006` | capacitação | Administração segura de medicamentos | Enf. Priscila Gouveia (rede) | 12 | cancelada | 3 canceladas |
| G9 `act_0009` | capacitação | Primeiros socorros em casa | Enf. Priscila Gouveia (rede) | 12 | aberta | 2 |
| G10 `act_0010` | capacitação | Higiene e banho no leito | Enf. Priscila Gouveia (rede) | 10 | lotada | 10 do Livre (avulsa) e 2 do Livre na fila |

Só 4 dos 7 psicólogos conduzem terapia (um deles em rascunho, invisível ao cuidador). João Eduardo, Maria José e Luzia Luzdalma não conduzem nenhuma.

**Agenda dos psicólogos**: a semente só cria horários (`availabilitySlots`) para Jessica, Isabelle, Marina e Gustavo (`build-sessions.ts:22`). João Eduardo, Maria José e Luzia têm 0 horários, 0 conversas e 0 cuidadores atribuídos na semente; os horários deles só nascem quando um cuidador abre a tela de marcar (`ConversationsService.ensureAvailability`, que chama `SessionBookingService.ensureOpenAvailability`). Com os 7 ativos, a agenda recorrente abre até 20 horários por dia útil (3 pessoas com 4 por dia e 4 com 2 por dia): cerca de 200 botões de horário na janela de 14 dias, todos em uma tela só.

**Compromissos da Agenda** (`careAppointments`, 62 na semente): 32 "Consulta" (`medical`), 15 "Fisioterapia" (`physio`), 3 "Psicologia" (`psychological`, os 3 com o título "Atendimento com psicólogo da Nexus", um deles de cuidador do Livre) e 12 "Outro" (`other`). No Livre: 12, 6, 1 e 2.

**Folhas (modais)**: 33 usos de `<app-cg-sheet>` em 14 arquivos, mais o diálogo de contato e a confirmação de Sair (`DialogService`).

**Linguagem**: "a gente" aparece 42 vezes em texto de interface, em 26 arquivos do app do cuidador (e 40 vezes nos testes).

---

## Ponto 1. Psicólogos reais no mock

**Requisito.** Os 7 integrantes do grupo (Jessica Rosa, Isabelle Ramos, João Eduardo, Marina Gomes, Maria José, Gustavo Medeiros e Luzia Luzdalma) são as únicas pessoas que atendem a conversa individual e que conduzem terapia em grupo. Todos os 7 têm horário para marcar e todos os 7 conduzem ao menos uma turma visível. A capacitação pode ser conduzida por qualquer profissional (equipe, rede ou convidado).

**Comportamento.** O cuidador do Cuida ou do Sustenta que abre "Marcar uma conversa" encontra horários com cada um dos 7 nomes, escritos por inteiro. Em Encontros, cada turma de terapia traz o nome de quem conduz. Para a equipe nada muda de tela: o formulário de atividade já restringe a terapia em grupo a psicólogo da Nexus com CRP ativo.

**Critérios de aceite**

- **AC-R27-01** A semente tem exatamente 7 perfis em `psychologists`, com `displayName` igual a "Jessica Rosa", "Isabelle Ramos", "João Eduardo", "Marina Gomes", "Maria José", "Gustavo Medeiros" e "Luzia Luzdalma", sem "Dr." nem "Dra.", todos com `crpStatus` ativo. Toda tela que mostra o CRP diz "fictício".
- **AC-R27-02** Entrando como `cg_0001` (Cuida) ou `cg_0027` (Sustenta), em Conversar com um psicólogo, Marcar, em cada um dos formatos oferecidos, a lista dos próximos 14 dias traz ao menos um horário com cada um dos 7 nomes.
- **AC-R27-03** O horário, o resumo antes de confirmar e o detalhe da conversa mostram o nome completo de quem atende. Não existe "com João" nem "com Maria" (hoje `shortName` corta "João Eduardo" e "Maria José" no primeiro nome, e há cuidadores de demonstração chamados João e Maria).
- **AC-R27-04** Na semente, toda atividade `group_therapy` tem exatamente um condutor do tipo `psychologist`, com `id` de `psy_0001` a `psy_0007`, e cada um dos 7 conduz ao menos uma terapia em grupo com estado aberta, lotada ou em andamento (visível ao cuidador do Cuida e do Sustenta).
- **AC-R27-05** As turmas novas da semente são on-line (não ocupam sala do coworking), ficam fora do horário da agenda individual (08:00 às 18:00) e não mudam: as cotas de novembro das personas (Ana usa os 2 encontros na G1; Lourdes e Elza usam os 2 na G3), a fila da G1 (Lourdes na posição 1 e Elza na 2) nem a sequência de sorteio do resto da semente.
- **AC-R27-06** Na equipe, salvar uma terapia em grupo com condutor que não é psicólogo da Nexus com CRP ativo é recusado pelo serviço, mesmo com o formulário forjado (regra que já existe em `GroupsService.buildLeader`; o teste fica).
- **AC-R27-07** A capacitação aceita os três tipos de condutor (psicólogo da Nexus, profissional credenciado e convidado). A semente mantém ao menos uma capacitação visível conduzida por profissional da rede e o histórico com convidado (G5).
- **AC-R27-08** Nenhum outro nome de psicólogo aparece no app do cuidador (busca textual por nomes antigos de psicólogo nas telas do cuidador retorna zero).

**Onde mexe**

- `src/app/core/seed/refs.ts:41-52` (os 7 já estão lá; nada a mudar) e `src/app/core/seed/build-core.ts:113-135` (horas semanais: 40, 40, 40, 20, 20, 20 e 20).
- `src/app/core/seed/build-ops.ts:106-153`: redistribuir e criar turmas de terapia. Proposta: G1 Jessica (lotada), G3 Marina (em andamento), G8 Gustavo (aberta), G7 Isabelle (rascunho, cenário da equipe) e 4 turmas novas on-line e abertas, uma para Isabelle, João Eduardo, Maria José e Luzia Luzdalma (ids novos `act_0012` a `act_0015`; os ids 4 e 11 foram das rodas removidas e não se reaproveitam). Acrescentar no fim do bloco, sem sortear.
- `src/app/features/caregiver-app/care/state/conversations.service.ts:218-270` (`slotsFor` e `optionOf`: o rótulo usa `shortName`, linhas 241 e 269) e `src/app/features/caregiver-app/state/people-format.ts:13-16`.
- `src/app/core/care/session-booking.service.ts:189-224` (`ensureOpenAvailability`: já cobre os 7; só conferir).
- Testes que contam atividades e turmas: `src/app/core/seed/seed.spec.ts:79` e `:659`, `src/app/features/caregiver-app/groups/groups.spec.ts`, `src/app/features/groups/groups.spec.ts`.

**Conflitos.** Nenhuma regra revogada. RN-GRP-04 e RN-GRP-07 (terapia só com psicólogo da Nexus) continuam; docs/20 "Quem atende" continua.

**Riscos e o que não fazer**

- Os 3 integrantes novos não têm horário na semente: a agenda deles só nasce quando um cuidador abre a tela de marcar. Para a equipe, a agenda deles aparece vazia até lá. Não criar horários com sorteio dentro de `build-sessions.ts` (desloca a sequência do gerador e quebra dezenas de contagens); se o líder quiser a agenda deles preenchida para a equipe, acrescentar sem sorteio no fim de `build-caregiver-app.ts`.
- Não pôr "Dr." nem "Dra." nos 7 e não inventar CRP real. Não atribuir cuidadores aos 3 novos (muda ocupação e painéis).
- Não criar turma presencial nova: a sala entra na conta de sala livre das conversas no coworking.

---

## Ponto 2. "Dei" vira caixa de marcação "Administrado"

**Requisito.** Sai o botão "Dei". Cada dose do dia tem uma caixa de marcação com o rótulo visível "Administrado". Marcada, mostra o visto e "Administrado às 07:37". Desmarcar desfaz.

**Comportamento.** Em Hoje e em Rotina, Remédios, a pessoa marca a caixa ao lado da hora. O anel de progresso e o aviso rápido continuam. O link "Desfazer" da linha some (desmarcar a caixa é o desfazer). A equipe não muda.

**Critérios de aceite**

- **AC-R27-09** Em Hoje e em Remédios, cada dose do dia tem uma caixa de marcação (controle nativo `checkbox` ou equivalente com `role="checkbox"`) com o rótulo visível "Administrado" ao lado da hora prevista. O nome acessível traz o remédio, a dose e a hora ("Administrado: Losartana 50 mg, das 08:00").
- **AC-R27-10** Não existe a palavra "Dei" em nenhum texto, botão, `aria-label`, título de folha ou pergunta frequente do app do cuidador (inclui "Dei em outro horário" e "Como anoto que dei um remédio?").
- **AC-R27-11** A área de toque da caixa com o rótulo tem 48 px ou mais nos dois sentidos, e 56 px ou mais na variante grande (pessoa com pouca familiaridade digital, `ctx.doseSize()`). `pnpm run check:a11y` confere o alvo.
- **AC-R27-12** Marcar grava a tomada com a hora de agora do relógio do sistema (`DoseCheckService.mark`), a linha passa a mostrar o visto e "Administrado às HH:mm", o anel soma 1 e o aviso rápido aparece por 8 s.
- **AC-R27-13** Desmarcar apaga a tomada sem pedir confirmação, a linha volta ao estado anterior e o anel subtrai 1. Não existe link "Desfazer" dentro da linha.
- **AC-R27-14** Uma desmarcação que chega até 1 segundo depois da marcação é ignorada (proteção contra o toque duplo, CXC-008, hoje `UNDO_GUARD_MS`).
- **AC-R27-15** Os quatro estados continuam distinguíveis sem depender de cor: a administrar; no horário (de 30 minutos antes em diante); horário que passou sem marca (texto próprio, tinta âmbar só na primeira linha); administrado (visto e texto).
- **AC-R27-16** Pelo teclado, Espaço marca e desmarca, e o foco continua na mesma caixa depois da mudança (não vai para o fim da página).
- **AC-R27-17** O anel de progresso tem o nome acessível "N de M administrados" (hoje "dados").
- **AC-R27-18** A ordem das linhas não muda quando a pessoa marca ou desmarca (regra de `dose-order.ts`, sem pulo de layout).
- **AC-R27-19** Corrigir a hora de uma dose já marcada continua existindo em Remédios (S-06), com nome sem "Dei", e não permite hora futura para dose de hoje.
- **AC-R27-20** Com o navegador sem guardar dados (`StorageStatusService.failing()`), o aviso rápido diz que a marcação não foi guardada, em tom de atenção (QAC-010).
- **AC-R27-21** Tomadas antigas já gravadas (`doseChecks`) aparecem marcadas, com a hora gravada, sem migração.
- **AC-R27-22** O aviso rápido depois de marcar mantém a ação "Desfazer", que tem o mesmo efeito de desmarcar a caixa (decisão do PM, ver conflitos).

**Onde mexe**

- `src/app/features/caregiver-app/ui/cg-dose.component.ts` (modelo inteiro: linhas 72 a 123; saídas `dei` e `undo`, linhas 138 e 140; guarda de 1 s, linhas 35 e 163 a 174).
- `src/styles/_caregiver.scss:1022-1073` (bloco `.cg-dose`).
- `src/app/features/caregiver-app/today/pages/today.page.ts:209` (anel), `:215-221` (uso do componente) e `:360-383` (aviso rápido).
- `src/app/features/caregiver-app/routine/pages/medications.page.ts:220`, `:225-242`, `:389-400` e `:445-505` (inclui "Dei em outro horário" e "Informe a hora em que você deu.").
- `src/app/features/caregiver-app/state/storage-status.service.ts:9-11` (`doseNotSavedText`).
- `src/app/features/caregiver-app/guide/state/guide-content.ts:220-221` (pergunta frequente).
- `src/app/features/caregiver-app/ui/cg-progress-ring.component.ts` (rótulo) e `ui/kit/caregiver-kit.page.ts` (catálogo).
- Núcleo: nada (`core/care/dose-check.service.ts` e `core/rules/medication-doses.ts` não mudam). Só o comentário de `core/models/caregivers.ts:73`.

**Conflitos.** UX A.2.12 (botão Dei), AC-CG-47 e AC-CG-66 (Desfazer na linha) ficam ajustados: o desfazer é desmarcar. CXC-008 (toque duplo) continua. S-06 continua, renomeado. O pedido diz que "o Desfazer some" e também que "o aviso rápido continua": o aviso rápido hoje carrega a ação "Desfazer". Decisão do PM: some o link da linha; a ação do aviso rápido fica. Se o UX preferir tirar as duas, o AC-R27-22 cai e os demais não mudam.

**Riscos e o que não fazer**

- "Administrado" é mais largo que "Dei": conferir 320 px com letra muito grande, sem cortar o nome do remédio.
- Não usar a caixa nativa pequena (a marca visível pode ter 24 a 28 px, o alvo é que tem 48 px).
- Não pôr confirmação para desmarcar, não mover a linha ao marcar e não tirar a guarda de 1 s (um toque duplo marcaria e desmarcaria).
- "Administrado" fala da pessoa idosa. Não usar "tomado" nem "paciente" (palavra proibida em `scripts/check-core.mjs`).

---

## Ponto 3. Folhas e modais

**Requisito.** Toda folha do app do cuidador (33 usos de `app-cg-sheet`, o diálogo de contato e a confirmação de Sair) segue uma estrutura única: cabeçalho com título e botão de fechar, corpo organizado que rola sozinho, rodapé de ações sempre visível, uma ação principal por folha.

**Comportamento.** A pessoa abre qualquer folha e encontra sempre o mesmo desenho: o que é (título), o que precisa saber ou preencher (corpo em blocos, sem parágrafo solto), o que pode fazer (ações embaixo, a principal em destaque) e como sair (Fechar, Voltar, Esc, toque fora, voltar do aparelho).

**Critérios de aceite**

- **AC-R27-23** Toda folha tem cabeçalho com o título (`h2`, ligado por `aria-labelledby`) e um botão "Fechar" com nome acessível e alvo de 48 px. Esc, toque no fundo e o voltar do aparelho continuam fechando, e o foco volta a quem abriu.
- **AC-R27-24** Quando o conteúdo passa da altura da tela, só o corpo rola: o cabeçalho e o rodapé de ações continuam visíveis. Conferir em 360 x 640 com letra muito grande nas três folhas mais longas (Política de privacidade, Lado a lado e Novo remédio).
- **AC-R27-25** O rodapé tem no máximo um botão principal. A ação destrutiva usa o estilo de perigo suave e, nas folhas de confirmação, o foco inicial fica na ação segura.
- **AC-R27-26** Abaixo de 768 px a folha fica ancorada na base; de 768 px em diante é um diálogo central de até 560 px. Nenhuma folha cria rolagem horizontal em 320 px.
- **AC-R27-27** Folha de formulário: um campo por linha, rótulo visível, ajuda junto do rótulo e erro junto do campo (ponto 13).
- **AC-R27-28** Folha de confirmação: uma frase do que acontece e, quando houver, os efeitos em lista de até 4 linhas; o botão leva o nome da ação ("Cancelar a conversa"), nunca "Sim" nem "OK".
- **AC-R27-29** Folha de detalhe (conversa, pedido, compromisso, encontro): os fatos vêm em lista com rótulo e ícone (Quando, Com quem, Onde, Situação), não em parágrafos soltos.
- **AC-R27-30** Duas folhas nunca ficam empilhadas: quando uma ação de uma folha abre outra (Remarcar a partir do detalhe), a primeira fecha antes.
- **AC-R27-31** A entrada da folha respeita `prefers-reduced-motion` e nenhuma folha tem animação decorativa em Ajuda agora.
- **AC-R27-32** O inventário abaixo passa nos critérios 23 a 31, folha por folha (o QA marca cada linha).

Inventário (arquivo e folhas): `care/pages/psychologist.page.ts` (confirmar conversa, detalhe, cancelar); `groups/pages/groups.page.ts` (contrato de sigilo, sair); `help/ui/call-number-sheet.component.ts` (número de telefone); `my-wellbeing/pages/my-wellbeing.page.ts` (últimos 7 dias, entender as faixas, pedir revisão, combinar um horário); `network/pages/orders.page.ts` (pedido, cancelar, avaliar); `network/pages/provider.page.ts` (pedir serviço); `network/pages/search.page.ts` (lado a lado); `plan/pages/plan.page.ts` (o que o plano inclui, mudar de plano); `privacy/pages/privacy.page.ts` (autorização, retirar, cópia, eliminação, compartilhamentos, política); `routine/pages/agenda.page.ts` (detalhe, novo ou remarcar, tirar da agenda); `routine/pages/medications.page.ts` (novo ou editar remédio, corrigir a hora); `start/pages/profile.page.ts` (edição de perfil); `ui/cg-contact-dialog.component.ts` (contato); `shell/caregiver-sign-out.service.ts` (Sair, pelo `DialogService` compartilhado).

**Onde mexe**

- `src/app/features/caregiver-app/ui/cg-sheet.component.ts` (modelo, linhas 45 a 61: cabeçalho, corpo e rodapé; hoje não há botão de fechar nem rolagem separada) e `src/styles/_caregiver.scss:1165-1193`.
- Os 14 arquivos do inventário, para reorganizar o corpo de cada folha.
- `src/app/features/caregiver-app/ui/kit/caregiver-kit.page.ts:210` (exemplo no catálogo).

**Conflitos.** UX A.2.17 (folha de baixo) fica ajustada, não revogada: ganha cabeçalho com fechar e corpo com rolagem própria. CXC-013 (voltar do aparelho fecha a folha) continua.

**Riscos e o que não fazer**

- Não trocar o `<dialog>` nativo por biblioteca: ele já prende o foco, deixa o resto inerte e fecha com Esc.
- Não transformar formulário longo em folha (o cadastro continua em tela própria).
- Não mexer no `DialogService` da equipe além do que vale dentro de `[data-app="caregiver"]`.
- O orçamento de estilo por componente é 4 kB (aviso) e 8 kB (erro) em `angular.json`: o estilo da folha fica no arquivo global do cuidador, não dentro de cada página.

---

## Ponto 4. Marcação de consulta mais agradável

**Requisito.** Marcar uma conversa com o psicólogo fica em passos curtos e legíveis: formato, dia, horário e confirmação. A pessoa nunca recebe uma parede de botões.

**Comportamento.** Hoje o passo "Qual horário?" lista todos os horários de todos os dias de uma vez; com os 7 psicólogos são cerca de 200 botões, cada um como "08:00 com Jessica". O novo fluxo mostra um dia por vez, com os horários daquele dia, o nome completo de quem atende e um filtro "Com quem". As regras de negócio não mudam.

**Critérios de aceite**

- **AC-R27-33** O fluxo tem passos numerados ("Passo X de N") com título próprio; voltar um passo preserva o que já foi escolhido.
- **AC-R27-34** O passo do horário mostra um seletor de dias (só os dias da janela de 14 dias que têm horário no formato escolhido) e os horários do dia escolhido. Nunca aparecem na mesma tela horários de dois dias.
- **AC-R27-35** Cada horário mostra a hora e o nome completo de quem atende. Os horários do dia vêm agrupados por profissional ou em ordem de hora, com o nome sempre à vista.
- **AC-R27-36** Existe o filtro "Com quem", com "Qualquer pessoa da equipe" (padrão) e os nomes que têm horário na janela. Escolher um nome reduz dias e horários aos dele; sem resultado, a tela oferece voltar a ver todos.
- **AC-R27-37** O resumo antes de gravar mostra Quando, Com quem (nome completo, "da equipe de psicologia" e CRP fictício), Como, Onde (sala ou endereço, quando houver) e o valor (incluída na cota do mês ou avulsa), no padrão de folha do ponto 3.
- **AC-R27-38** Continuam iguais: só Cuida e Sustenta veem e marcam; a cota mensal; os horários de prioridade aparecem sem etiqueta e só para quem tem direito (RN-ATD-12); o coworking só oferece horário com sala livre; o domicílio pede endereço; cancelar com menos de 24 horas consome a cota (RN-ATD-16); remarcar só libera o horário antigo depois de gravar o novo.
- **AC-R27-39** Sem horário no formato: estado vazio com "Escolher outro formato" e o caminho de contato com a Nexus.
- **AC-R27-40** Cada dia do seletor tem nome acessível com o dia da semana, a data e a quantidade de horários; o horário escolhido fica marcado sem depender de cor; ao trocar de passo o foco vai ao título do passo.
- **AC-R27-41** Se o horário foi tomado entre a lista e a confirmação, a folha mostra o erro no padrão do ponto 13 e a lista volta atualizada, sem perder o formato escolhido.
- **AC-R27-42** O aviso de emergência compacto continua na tela (regra de exibição 4 do docs/20).
- **AC-R27-43** Livre e Essencial não veem a marcação (nada muda: a tela mostra o que o plano inclui e não anuncia o resto).

**Onde mexe**

- `src/app/features/caregiver-app/care/pages/psychologist.page.ts` (passos "format" e "slots", linhas 222 a 293; folhas, linhas 295 a 392).
- `src/app/features/caregiver-app/care/state/conversations.service.ts:218-270` (`slotsFor`: agrupar por dia e por profissional, filtro por profissional, nome completo) e `care/state/care-labels.ts`.
- `src/app/core/care/session-booking.service.ts`: sem mudança de regra.

**Conflitos.** UX C8 e B4 ("Passo 1 de 2") ficam ajustados para o novo número de passos. Nenhuma RN revogada.

**Riscos e o que não fazer**

- Não mostrar por que um horário existe (prioridade) nem ordenar por prioridade.
- Não escolher dia nem horário pela pessoa, e não gravar sem o resumo.
- O filtro "Com quem" não pode virar vitrine de profissionais com foto e descrição: é só o nome.
- Não marcar conversa para Livre e Essencial por endereço direto (o serviço do núcleo já recusa; manter o teste).

---

## Ponto 5. Avaliação do serviço (coleta)

**Leitura do PM.** "Avaliação para coleta" é a avaliação que o cuidador faz de um serviço concluído da rede (a etapa "coleta da avaliação" do POP-02, RN-ARP-02: duas notas de 1 a 5 e campo aberto). Não é a escala de sobrecarga: essa é aplicada pela equipe e o cuidador não a preenche (RN-ZRT-04). Se o dono quis dizer outra avaliação, este ponto volta ao PM.

**Requisito.** Avaliar um serviço concluído fica claro, curto e sem ambiguidade: a pessoa sabe o que está avaliando, o que cada nota quer dizer, o que é obrigatório e quem vê a resposta.

**Critérios de aceite**

- **AC-R27-44** A avaliação abre por três caminhos: o cartão "Para você" de Hoje, o grupo "Precisa da sua avaliação" de Meus pedidos e o endereço `?avaliar=<id do pedido>`.
- **AC-R27-45** A folha diz o que está sendo avaliado: nome do profissional, o que foi pedido e a data em que o serviço foi concluído.
- **AC-R27-46** São duas notas obrigatórias, inteiras, de 1 a 5 (qualidade do serviço; pontualidade e atendimento). Cada nota tem a pergunta escrita e cinco opções numeradas; a opção escolhida mostra o significado em palavras (1 muito ruim, 2 ruim, 3 regular, 4 bom, 5 muito bom). Nunca só estrelas nem só cor.
- **AC-R27-47** O comentário é opcional, com limite de 500 caracteres e contador, e a ajuda pede para não escrever dados de saúde.
- **AC-R27-48** A folha informa que o profissional não vê o nome de quem avaliou.
- **AC-R27-49** Sem as duas notas a avaliação não é enviada, e a mensagem diz qual nota falta, junto dela (ponto 13).
- **AC-R27-50** Enviada: aparece a confirmação, o pedido vai para "Anteriores" como "Avaliado", o cartão de Hoje some e a nota do profissional passa a contar a nova avaliação.
- **AC-R27-51** "Corrigir minha avaliação" abre a folha já preenchida por até 7 dias (RN-ARP-16); depois disso aparece "Prazo de correção encerrado." e não há botão.
- **AC-R27-52** Uma avaliação por serviço: a segunda tentativa é recusada pelo serviço do núcleo com mensagem clara.
- **AC-R27-53** Pelo teclado: setas mudam a nota, Tab passa de uma nota à outra e ao comentário; cada opção tem alvo de 48 px.
- **AC-R27-54** Sem serviço a avaliar, o grupo "Precisa da sua avaliação" e o cartão de Hoje não existem (sem estado vazio anunciando).
- **AC-R27-55** No Livre não há avaliação (ponto 11): nem cartão em Hoje, nem rota.

**Onde mexe**

- `src/app/features/caregiver-app/network/pages/orders.page.ts:172-260` (folha, modo de avaliação nas linhas 206 a 216 e 243 a 256).
- `src/app/features/caregiver-app/ui/cg-rating.component.ts` e `ui/cg-rating-pair.component.ts` (rótulo de cada valor, erro por nota).
- `src/app/features/caregiver-app/today/pages/today.page.ts:276-281` e `today/state/today-view.service.ts:196-212` (`rate`).
- Núcleo: `src/app/core/network/caregiver-network.service.ts` (avaliar e corrigir) e `core/rules/service-requests.ts:60-100`, sem mudança de regra.

**Conflitos.** UX A.2.22 (seletor de nota) fica ajustado. RN-ARP-02, 03 e 16 continuam inteiras: não criar terceira nota, não tornar o comentário obrigatório.

**Riscos e o que não fazer**

- Não mostrar ao cuidador a avaliação de outra pessoa, a faixa do prestador nem reclamação grave.
- Não pré-selecionar nota (enviesa a coleta) e não trocar números por carinhas.
- A média do prestador muda a cada avaliação: o selo do ponto 6 pode aparecer ou sumir logo depois de avaliar. É o esperado.

---

## Ponto 6. Selo "Profissional bem avaliado"

**O que já existe (investigado).** O critério do líder (média de 4,5 ou mais em pelo menos 5 avaliações, prestador ativo) é exatamente a "zona de excelência" que já existe: RN-ARP-04 (média só com 5 avaliações), RN-ARP-06 (excelência a partir de 4,5), RN-REDE-19 (destaque nas buscas) e RN-REDE-30 (a ficha mostra a nota, o número de avaliações e o selo "em destaque"; a zona de monitoramento não é mostrada). O campo `Provider.highlight` guarda isso e o app já mostra "Em destaque" na busca (`network/pages/search.page.ts:207-209`) e na ficha (`network/pages/provider.page.ts:85-87`), e ordena "em destaque primeiro, depois alfabética" (S-08). Na comparação lado a lado o destaque não aparece hoje.

**Quantos passam.** Com o corte do líder passam 7 dos 14 prestadores da busca: P01, P02, P05, P07, P08, P11 e P15 (50% da lista; 7 dos 9 ativos; 7 dos 12 que mostram nota). Não é "quase nenhum" nem "quase todos": o corte fica. Para registro, cortes mais apertados dariam: média de 4,7 ou mais em 10 ou mais avaliações, 4 prestadores (P01, P05, P07 e P11); média de 4,8 ou mais em 10 ou mais, 2 prestadores (P01 e P07).

**Decisão do PM.** O selo "Profissional bem avaliado" SUBSTITUI o "Em destaque" no app do cuidador (mesmo critério, um selo só). Dois selos com o mesmo critério seriam ruído, e dois critérios diferentes criariam uma segunda régua que nenhuma regra pede. O selo é calculado na hora a partir das mesmas avaliações que formam a nota mostrada, para o selo e a nota nunca se contradizerem. A equipe continua com "Em destaque na busca" e com a faixa da auditoria quinzenal.

**Critérios de aceite**

- **AC-R27-56** O selo aparece quando, ao mesmo tempo: o prestador está `active`, tem 5 ou mais avaliações e a média (2 casas, meio para cima, RN-ARP-15) é 4,50 ou mais. O núcleo entrega isso pronto na ficha pública (`ProviderPublicView`), e nenhuma tela refaz a conta.
- **AC-R27-57** Com a semente, o selo aparece exatamente em P01, P02, P05, P07, P08, P11 e P15. Não aparece em P13 e P20 (ativos, menos de 5 avaliações) nem em P03, P04, P06, P09 e P12 (monitoramento).
- **AC-R27-58** Limites: média 4,50 com 6 avaliações tem selo (P08); média 4,60 com exatamente 5 tem (P15); média 4,49 não tem; 4 avaliações com média 5,00 não têm; prestador em monitoramento com média 4,50 ou mais não tem.
- **AC-R27-59** O selo aparece em três lugares: no cartão do resultado da busca, na ficha do profissional e na comparação lado a lado (uma linha ou uma marca junto do nome de cada coluna).
- **AC-R27-60** O selo tem texto ("Profissional bem avaliado") e ícone, e o contraste do texto sobre o fundo do selo é de 4,5:1 ou mais. Nunca só cor. Leitor de tela lê o texto do selo.
- **AC-R27-61** O texto "Em destaque" não aparece mais em nenhuma tela do app do cuidador. Na equipe continua.
- **AC-R27-62** A ordem da busca continua "com selo primeiro, depois ordem alfabética" e o selo nunca tira ninguém da lista; o aviso de única opção disponível continua (RN-REDE-10).
- **AC-R27-63** Quando uma avaliação nova derruba a média abaixo de 4,50 (ou eleva acima), o selo some (ou aparece) no app do cuidador na hora, junto com a nota, sem esperar a auditoria da equipe.
- **AC-R27-64** A ficha mostra, perto do selo, o fato que o sustenta: a nota e o número de avaliações ("Nota 4,8 em 12 avaliações"). Nenhum texto diz "recomendado" nem "melhor".
- **AC-R27-65** Prestador sem nota (menos de 5 avaliações) continua com "Ainda sem nota" e sem selo.

**Onde mexe**

- `src/app/core/network/caregiver-network.service.ts:37-49` (ficha pública: novo campo, por exemplo `wellRated`), `:132-138` (ordem da busca) e `toView` (onde a média já é calculada com `providerAverage`).
- `src/app/core/rules/arp.ts:30-32` (constantes; se quiser, uma função pura `isWellRated`).
- `src/app/features/caregiver-app/network/pages/search.page.ts:202-211` (cartão) e `:334-350` (linhas da comparação); `network/pages/provider.page.ts:83-88`; `network/state/network-copy.ts:40-50`; `ui/cg-seal.component.ts`; `ui/kit/caregiver-kit.page.ts:100`.
- Não mexe: `Provider.highlight`, `features/network/state/network-admin.service.ts:770` (auditoria) e `core/network/network.service.ts:74`.

**Conflitos.** RN-REDE-19 e RN-REDE-30 ficam ajustadas: no app do cuidador o selo da zona de excelência passa a se chamar "Profissional bem avaliado". S-08 (ordem) continua. RN-ARP-05 (a faixa oficial é a do instantâneo quinzenal) continua valendo para a equipe; o selo do cuidador segue a nota mostrada, que já é calculada na hora.

**Riscos e o que não fazer**

- 2 dos 7 que levam o selo são empresas (Clínica Movimento Vital e Farmácia Vida Plena): "Profissional bem avaliado" em uma farmácia soa estranho. O pedido do dono é literal, então o texto fica igual para todos; o UX pode propor variação e o líder decide.
- Não criar segunda régua (por exemplo 4,7 com 10) sem o dono pedir.
- Não mostrar a faixa de monitoramento, a taxa de recusa nem "sem selo" como aviso.
- Não usar `highlight` gravado como fonte do selo: ele só muda na auditoria e pode ficar atrasado em relação à nota.

---

## Ponto 7. Linguagem formal e contraste

**Requisito.** O app do cuidador e a entrada passam a falar de modo formal e simples: tratamento por "você", frases completas, sem gíria nem diminutivo, botões no imperativo cortês, "a Nexus" ou "nossa equipe" no lugar de "a gente", "Fale conosco" no lugar de "Como falar com a gente". O contraste dos textos é revisto com meta WCAG 2.2 AA e folga para o público de 50 anos ou mais.

**Comportamento.** O UX fecha um glossário de trocas (de, para) e o DEV aplica em todo o app do cuidador, inclusive nas frases que vêm do núcleo e chegam à tela. A equipe não muda.

**Critérios de aceite (linguagem)**

- **AC-R27-66** Existe o glossário do UX (de, para) e ele cobre, no mínimo, os 57 textos da amostra abaixo.
- **AC-R27-67** Em texto de interface do app do cuidador e da entrada (modelos, rótulos, `aria-label`, avisos e frases devolvidas pelo núcleo ao cuidador) há zero ocorrência de "a gente" (hoje 42, em 26 arquivos).
- **AC-R27-68** "Fale conosco" é o nome único do caminho de contato com a Nexus (botão, título do diálogo e link). Não existe "Como falar com a gente", "Falar com a gente" nem "Quer falar com a gente?".
- **AC-R27-69** Todo botão de ação usa verbo no infinitivo ou no imperativo cortês, sem primeira pessoa ("Participar" no lugar de "Quero participar"; "Marcar conversa"; "Salvar"; "Enviar avaliação").
- **AC-R27-70** Nenhum texto usa diminutivo, gíria ou coloquialismo da lista do glossário (no mínimo: "jeito", "é só", "tirar da cabeça", "na hora do susto", "dá conta", "de graça", "Tudo bem." como abertura de aviso).
- **AC-R27-71** Texto corrido termina com ponto final; título, rótulo e botão não levam ponto. Título de cartão não é pergunta informal ("Prefere falar com a gente?").
- **AC-R27-72** O sujeito institucional é "a Nexus" ou "nossa equipe". Quando a frase promete um aviso, diz quem avisa ("A Nexus avisa você um dia antes").
- **AC-R27-73** A linguagem continua simples: frases de até 20 palavras nas telas de ação, sem jargão clínico e sem juridiquês. A lista de termos vetados do glossário (por exemplo "outrossim", "mediante", "supracitado", "prezado") não aparece.
- **AC-R27-74** Os textos de crise (Ajuda agora, aviso de emergência, palavras de risco do assistente) continuam diretos e curtos: a formalidade não acrescenta palavras antes do número de telefone.
- **AC-R27-75** `node scripts/check-core.mjs` passa e ganha os termos do glossário que nunca podem voltar (no mínimo "a gente" e "Dei" como palavra inteira), além do que já confere (travessão, ponto de exclamação, emoji e as palavras proibidas).
- **AC-R27-76** Nenhum teste afirma um texto antigo: os testes passam a afirmar os textos do glossário.

**Critérios de aceite (contraste)**

- **AC-R27-77** Texto de leitura (corpo, parágrafos de cartão e de folha) tem 7:1 ou mais sobre o fundo em que aparece. Onde não der, o mínimo é 4,5:1 e o par fica listado como exceção no documento do UX.
- **AC-R27-78** Texto secundário, legenda, ajuda de campo e metadado têm 4,5:1 ou mais em todos os fundos em que são usados: fundo do app, cartão, fundo rebaixado e as tintas de seção (Hoje, Rotina, Cuidar de mim, Rede e Mais, nas versões clara e forte).
- **AC-R27-79** Texto de exemplo dentro do campo (placeholder) tem 4,5:1 ou mais sobre o fundo do campo.
- **AC-R27-80** Estado desabilitado não é feito só com opacidade: o texto desabilitado tem 3:1 ou mais e o controle traz outro sinal além da cor (ícone, texto ou contorno). Hoje há `opacity: 0.7` em `_caregiver.scss:889` e `opacity: 0.45` em `components/_forms.scss:237`.
- **AC-R27-81** Contorno de campo, de caixa de marcação e de botão secundário tem 3:1 ou mais; o anel de foco tem 3:1 ou mais sobre todos os fundos.
- **AC-R27-82** `pnpm run check:a11y` passa e ganha os pares novos: ajuda de campo, placeholder, desabilitado, texto sobre cada tinta de seção, selo do ponto 6, mensagem de erro do ponto 13 e caixa de marcação do ponto 2.
- **AC-R27-83** Os critérios valem nos três tamanhos de letra (normal, grande e muito grande) e nenhum texto de leitura fica abaixo de 16 px no tamanho normal.

**Amostra de textos que hoje soam informais** (caminhos relativos a `src/app/features/caregiver-app/`, salvo indicação; o glossário do UX decide a troca)

| N | Arquivo e linha | Texto hoje | O que incomoda |
|---|---|---|---|
| 1 | `ui/cg-dose.component.ts:119` | Dei | primeira pessoa, coloquial |
| 2 | `ui/cg-dose.component.ts:94` | Dado às 08:12 | par do "Dei" |
| 3 | `ui/cg-dose.component.ts:106` | Ainda não anotado | "anotado" é vago |
| 4 | `routine/pages/medications.page.ts:237` e `:389` | Dei em outro horário | primeira pessoa |
| 5 | `routine/pages/medications.page.ts:493` | Informe a hora em que você deu. | coloquial |
| 6 | `today/pages/today.page.ts:366` | Anotado às 08:12. | vago |
| 7 | `state/storage-status.service.ts:10` | Anotado às 08:12, mas não foi guardado: o navegador está sem espaço. Ao recarregar, esta marca some. | coloquial ("some") |
| 8 | `guide/state/guide-content.ts:220` | Como anoto que dei um remédio? | primeira pessoa coloquial |
| 9 | `guide/state/guide-content.ts:221` | Em Hoje, toque em Dei ao lado do remédio. Se tocou por engano, toque em Desfazer, logo abaixo. | cita o botão que sai |
| 10 | `shell/pages/more-hub.page.ts:112` | Como falar com a gente | "a gente" |
| 11 | `ui/cg-contact-dialog.component.ts:38` | Como falar com a gente | título do diálogo |
| 12 | `ui/cg-contact-dialog.component.ts:42` | Escolha o jeito mais fácil para você. | "jeito" |
| 13 | `help/pages/talk-to-nexus.page.ts:54` | Escolha o jeito mais fácil para você. | "jeito" |
| 14 | `help/pages/help-now.page.ts:109` | Como falar com a gente | "a gente" |
| 15 | `help/pages/help-now.page.ts:85` | O CVV conversa com você a qualquer hora, de graça. | "de graça" |
| 16 | `today/pages/today.page.ts:158` | Prefere falar com a gente? | pergunta informal em título |
| 17 | `today/pages/today.page.ts:301` | Quer falar com a gente? | idem |
| 18 | `today/pages/today.page.ts:148` | Prefere falar agora? | idem |
| 19 | `today/pages/today.page.ts:153` | Falar com a gente agora | "a gente" |
| 20 | `today/pages/today.page.ts:250` | Dias difíceis acontecem. Se quiser conversar, fale com a gente. | "a gente" |
| 21 | `today/pages/today.page.ts:165` | Começou a cuidar agora? | pergunta informal em título |
| 22 | `today/pages/today.page.ts:260` | Manter como está | coloquial |
| 23 | `state/care-note.ts:44` | Se quiser, fale com a gente agora. | "a gente" |
| 24 | `routine/pages/agenda.page.ts:78` | Não foi possível salvar. Tente de novo; se continuar, fale com a gente. | "de novo", "a gente" (repetido em 4 arquivos) |
| 25 | `routine/pages/agenda.page.ts:354` | Avisamos um dia antes e 1 hora antes. No protótipo, o aviso aparece só dentro do app. | sujeito oculto, "app" |
| 26 | `routine/pages/agenda.page.ts:361` | Tirar da agenda | coloquial |
| 27 | `routine/pages/agenda.page.ts:430` | Ele some da sua agenda e dos lembretes. | "some" |
| 28 | `routine/pages/agenda.page.ts:374` | O que é? | pergunta solta como rótulo |
| 29 | `routine/pages/agenda.page.ts:353` | Lembrar de mim | primeira pessoa |
| 30 | `groups/pages/groups.page.ts:229` | Quero participar | primeira pessoa |
| 31 | `groups/pages/groups.page.ts:219` | Você está na lista de espera, posição 1. Avisamos quando abrir uma vaga. | sujeito oculto |
| 32 | `groups/pages/groups.page.ts:245` | Você entra na posição 1. Se abrir uma vaga, você entra automaticamente e a gente avisa. | "a gente" |
| 33 | `groups/pages/groups.page.ts:289` | A programação é montada todo mês. Volte em breve. | coloquial |
| 34 | `groups/state/group-copy.ts:31` | Para aprender e trocar | "trocar" sem objeto |
| 35 | `groups/state/group-copy.ts:89` | O pagamento é combinado depois. No protótipo não há cobrança. | "combinado depois" |
| 36 | `care/state/care-labels.ts:90` | Sem horários nesse formato nos próximos 14 dias. Escolha outro formato ou fale com a gente. | "a gente" |
| 37 | `care/pages/psychologist.page.ts:177` | Ver ou mudar esta conversa | coloquial |
| 38 | `family/pages/family.page.ts:95` | Tudo bem. Nada foi compartilhado. Você pode autorizar quando quiser. | abertura coloquial |
| 39 | `plan/state/plan-copy.ts:141` | Se mudar de ideia, é só mudar de plano de novo. | "é só", "de novo" |
| 40 | `plan/pages/plan.page.ts:101` | Escolha com calma. Antes de confirmar, você vê o que muda. | tom de conversa |
| 41 | `network/pages/orders.page.ts:209` | Quer contar mais? | pergunta informal como rótulo |
| 42 | `network/pages/provider.page.ts:145` | Prefere falar direto com {nome do profissional}? | "direto" |
| 43 | `network/pages/provider.page.ts:33` | Pedido enviado. A equipe avisa você quando o profissional responder. | manter o sentido, padronizar "nossa equipe" |
| 44 | `src/app/core/network/caregiver-network.service.ts:248` | No momento não é possível pedir este profissional pelo app. A equipe pode ajudar. | "app", frase do núcleo |
| 45 | `src/app/core/network/caregiver-network.service.ts:251` | Conte em uma frase o que você precisa. | "Conte" |
| 46 | `start/pages/profile.page.ts:262` | Como você prefere que a gente fale com você? | "a gente" |
| 47 | `start/pages/profile.page.ts:148` | Para corrigir o CPF, fale com a gente. | "a gente" |
| 48 | `start/pages/start.page.ts:499` | Você escolheu o WhatsApp como o jeito de falarmos com você. Sem esta autorização, falamos pelo aplicativo. | "jeito" |
| 49 | `start/pages/start.page.ts:703` | Vamos começar | primeira pessoa do plural |
| 50 | `guide/state/guide-content.ts:41` | Respire: ninguém sabe tudo no começo | imperativo íntimo em título |
| 51 | `guide/state/guide-content.ts:44` | Anote o que mais preocupa você agora, para tirar da cabeça. | "tirar da cabeça" |
| 52 | `guide/state/guide-content.ts:82` e `:83` | Saiba o que fazer numa emergência. Na hora do susto, ter o caminho pronto faz diferença. | "numa", "susto" |
| 53 | `guide/state/guide-content.ts:122` | Ninguém dá conta sozinho por muito tempo. | "dá conta" |
| 54 | `my-wellbeing/pages/my-wellbeing.page.ts:92` | Combinar um horário | "combinar" |
| 55 | `privacy/state/privacy-copy.ts:75` | Para voltar ao piloto, fale com a gente. A equipe é quem faz a inclusão. | "a gente" |
| 56 | `guide/pages/faq.page.ts:111` | Tente outra palavra ou fale com a gente. | "a gente" |
| 57 | `ui/cg-rating-pair.component.ts:13` | Falta escolher as duas notas | frase incompleta |

**Onde mexe**

- Todos os arquivos da amostra e os arquivos de texto de cada área: `**/state/*-copy.ts`, `care/state/care-labels.ts`, `guide/state/guide-content.ts`, `help/state/help-numbers.ts`, `family/state/family-text.ts`, `state/care-note.ts`, `state/nexus-contact.ts`, `state/demo-caregivers.ts`.
- Frases do núcleo que chegam ao cuidador: `core/network/caregiver-network.service.ts`, `core/groups/caregiver-activities.service.ts:160-216`, `core/care/dose-check.service.ts`, `core/care/wellbeing-check.service.ts`, `core/care/caregiver-registration.service.ts`, `core/auth/caregiver-access.ts:38-43`, `core/rules/plan-quotas.ts` (frases de cota).
- Entrada: `src/app/features/auth/pages/login.page.ts` (porta do cuidador, linhas 38 a 41 e 125) e `auth/pages/system-pages.ts:54` e `:139`.
- Contraste: `src/styles/_caregiver.scss:163-200` (tokens de cor), `:544-545`, `:684-691`, `:889`; `src/styles/caregiver/_vida.scss` (tintas de seção); `src/styles/components/_forms.scss:21-35`, `:70-73`, `:237`; `src/styles/_tokens.scss:164-168`; `scripts/check-caregiver-a11y.mjs:362-450` (lista de pares).
- Verificação: `scripts/check-core.mjs`.

**Conflitos.** O tom "acolhedor, direto, sem jargão" de `docs/10-cuidador-contexto.md` (RN-ETICA-15) fica ajustado: formal, sem perder o acolhimento e a simplicidade. Continuam proibidos travessão, ponto de exclamação, emoji e as palavras de `check-core.mjs` (guerreira, anjo, heroína, paciente, idoso, eficácia, alerta e "diagnóstico" fora da frase permitida).

**Riscos e o que não fazer**

- Formal não é rebuscado: nada de "prezado", "solicitamos", "mediante", voz passiva em cadeia nem frase longa.
- Não formalizar o texto de crise a ponto de atrasar o número (192 e 188 vêm primeiro).
- Não trocar texto dentro de teste sem trocar na tela (e o contrário): 40 ocorrências só de "a gente" nos testes.
- Não mudar a paleta (azul e dourado ficam): contraste se resolve escolhendo o degrau certo da mesma cor.
- Os componentes compartilhados com a equipe (`.field__hint`, `.field__error`, `.error-summary`) só mudam dentro de `.cg-app`.

---

## Ponto 8. Terapia em grupo sem tema

**Requisito.** A terapia em grupo não tem tema nem rótulo de tema em lugar nenhum, no cuidador e na equipe. O nome dela é "Terapia em grupo"; o que distingue uma turma é quem conduz e o dia e a hora.

**Comportamento.** O cuidador do Cuida e do Sustenta vê cartões como "Terapia em grupo com Marina Gomes" e, embaixo, "quartas às 16:00" e o próximo encontro. Na equipe, o formulário de atividade não pede título nem tema quando o tipo é terapia em grupo; listas e relatórios mostram o mesmo nome composto. A capacitação continua com título e tema.

**Onde o tema e o título temático aparecem hoje (investigado).** Modelo: `core/models/groups.ts:11-20` (`GroupTheme`) e `:49` (`theme` obrigatório). Rótulos: `features/groups/state/groups-labels.ts:12-21` (`GROUP_THEMES`), `:33-48` (`THEME_LABELS`) e `:51-57` (`themesFor`, `isThemeAllowed`). Formulário da equipe: `features/groups/pages/new-activity.page.ts:110-117` (campo Tema), `:118-119` (campo Título) e `:347`; validação e gravação em `features/groups/state/groups.service.ts:45`, `:404`, `:425`, `:454-455` e `:501`. Lista da equipe: `features/groups/pages/program.page.ts:120-131` (filtro Tema), `:157` (tema na linha), `:239` (busca), `:255-268`, `:287` e `:313-314`. Detalhe da equipe: `features/groups/pages/activity-detail.page.ts:128` e `:275`. Cuidador: `caregiver-app/groups/pages/groups.page.ts:84` e `:468` (o tema é calculado e não é mostrado) e `groups/state/group-copy.ts:9-11`. O título temático, esse sim, aparece ao cuidador em: cartões e detalhe de Encontros (`groups.page.ts:152`, `:305`, `:321`, `:401`, `:440`, `:580`), Hoje (`today/state/today-view.service.ts:150-151` e `:254`), Agenda (`routine/pages/agenda.page.ts`, bloco dos encontros, a partir da linha 551), convite do dia (`state/event-type.ts:106` e `:133`) e Meu plano ao descer de plano (`plan/state/plan-copy.ts:155-161`, "Você sai das turmas... Sobrecarga e autocuidado (07/11)"). Semente: `core/seed/build-ops.ts:114`, `:127`, `:152` e `:153`.

**Critérios de aceite**

- **AC-R27-84** Nenhuma tela do cuidador nem da equipe mostra tema, rótulo "Tema" ou título temático para atividade do tipo terapia em grupo.
- **AC-R27-85** O nome de uma turma de terapia, em toda tela e em todo texto composto, é "Terapia em grupo com {nome completo de quem conduz}". Com mais de um condutor, os nomes vêm ligados por "e".
- **AC-R27-86** A segunda linha de identificação é o dia e a hora: quando todos os encontros que ainda vão acontecer caem no mesmo dia da semana e na mesma hora, "quartas às 16:00"; senão, a data do próximo encontro. Duas turmas da mesma pessoa ficam distinguíveis por essa linha em toda lista.
- **AC-R27-87** O nome composto vem de UMA função pura do núcleo, usada por: Encontros (cartão, Minhas inscrições, detalhe, aviso de inscrição), Hoje (próximo compromisso e convite), Agenda (linha e calendário), Meu plano (turmas que a pessoa deixa ao descer de plano) e as telas da equipe (programa, detalhe, presença, indicadores, gaveta de inscrição).
- **AC-R27-88** No modelo, `theme` só existe na capacitação: atividade `group_therapy` não tem a propriedade `theme` na semente nem depois da migração, e o tipo `GroupTheme` deixa de existir.
- **AC-R27-89** O título gravado de toda terapia em grupo é "Terapia em grupo". Os títulos "Sobrecarga e autocuidado", "Lidar com as perdas, em grupo", "Prevenção de conflitos familiares" e "Organização da rotina" (como nome de atividade) não aparecem em tela nenhuma.
- **AC-R27-90** Equipe, formulário de atividade: com o tipo "Terapia em grupo", os campos Título e Tema não existem e a pré-visualização da divulgação mostra o nome composto. O serviço ignora título e tema enviados para terapia e grava o título fixo. Com o tipo "Capacitação", Título e Tema continuam obrigatórios e o tema continua restrito aos 6 de RN-GRP-06.
- **AC-R27-91** Equipe, programa: o filtro "Tema" lista só os temas de capacitação e, quando aplicado, mostra só capacitações. A coluna da atividade mostra o nome composto e a linha de dia e hora para a terapia.
- **AC-R27-92** Dados já guardados no navegador: depois da migração v5, toda terapia em grupo antiga tem título "Terapia em grupo" e não tem tema; as inscrições, as presenças e as cotas não mudam.
- **AC-R27-93** Terapia antiga sem condutor gravado (dado corrompido) aparece como "Terapia em grupo", sem erro de tela.
- **AC-R27-94** A pergunta frequente sobre terapia em grupo e os textos de Meu plano não falam em tema.

**Onde mexe**

- Tudo o que está na lista "onde aparece hoje", mais: nova função pura de nome (sugestão: `core/rules/activity-labels.ts`, com o nome composto e a linha de dia e hora), `core/commerce/subscription.service.ts:541` (monta `lostGroups` com o título), `core/storage/migrations.ts` (v5) e `core/seed/build-ops.ts:36-42` (comentário da tabela) e `:114-153`.
- Testes que usam os títulos temáticos como identificador: `caregiver-app/groups/groups.spec.ts:64-153`, `features/groups/groups.spec.ts:51-76` e `:472`, `caregiver-app/plan/plan.spec.ts:307`, `plan/state/plan-copy.spec.ts:102-108`, `core/seed/seed.spec.ts:659`.

**Conflitos.** RN-GRP-05 (temas dos grupos) fica REVOGADA para a terapia em grupo. AC-M07-10 (só os temas das listas são oferecidos) passa a valer só para capacitação (RN-GRP-06 continua). RN-GRP-04 pede "objetivo clínico definido": é assunto do psicólogo e do registro dele, não vira campo nem rótulo. A regra de exibição 3 do docs/20 (encontro sempre categorizado por tipo, com seção, ícone e cor) continua.

**Riscos e o que não fazer**

- Os títulos são usados como identificador em dezenas de testes: trocar por id (`act_0001`) ou pelo nome composto, nunca remover a asserção.
- Não apagar `title` do modelo (a capacitação usa) e não renomear o tipo `group_therapy`.
- Não deixar a equipe "contornar" pondo o tema no nome do condutor nem em `partnerOrg`.
- Com 7 turmas com o mesmo nome base, toda lista precisa da linha de dia e hora; sem ela as turmas ficam indistinguíveis.

---

## Ponto 9. Capacitação sem limite de vagas

**Requisito.** Capacitação não tem vagas, lotação nem lista de espera. A terapia em grupo CONTINUA com vagas (turma pequena) e lista de espera.

**Comportamento.** No cuidador, o cartão e o detalhe da capacitação não falam de vagas, e o botão é sempre o de participar. Na equipe, o formulário não pede vagas para capacitação e os relatórios deixam de calcular preenchimento para ela.

**Tudo o que depende de vagas e fila hoje (investigado).** Modelo: `core/models/groups.ts:9` (estado `full`), `:59` (`capacity` obrigatório), `:83-84` (`waitlist`, `waitlistPosition`). Regras do núcleo: `core/groups/group-membership.service.ts:42-66` (vagas e fila), `:109-117` (`syncStatus` alterna aberta e lotada), `:120-158` (cancelar promove a fila), `:205-207` (`acceptsEnrollment`); `core/groups/caregiver-activities.service.ts:102-104`, `:126-149` (situação da pessoa: `waitlist`, `can_join` com `full` e posição) e `:158-206` (inscrição entra na fila quando lotado); `core/rules/kpi.ts:156-186` (K28, preenchimento = inscritos dividido por vagas); `core/rules/plan-quotas.ts:149` (fila não conta na cota). Cuidador: `caregiver-app/groups/state/group-copy.ts:57-60` (`seatsText`), `groups/pages/groups.page.ts` (linha "Vagas" do detalhe, `data-role="seats"`; `:217-221`, `:229`, `:243-247`, `:259`, `:265-275`, `:411`, `:432-433`, `:471`, `:578-579`, `:604`), `care/state/care-hub.service.ts:38-60` (frase da fila na porta de Cuidar de mim). Equipe: `features/groups/pages/new-activity.page.ts:170-171` (campo Vagas), `features/groups/state/groups.service.ts:184-186` (estatística), `:272-281` (conferência "Vaga" da inscrição), `:351-357` e `:369` (inscrição pela equipe), `:412`, `:433`, `:469-470` e `:505` (formulário); `features/groups/components/enroll-drawer.component.ts:35`, `:100` e `:272`; `features/groups/pages/activity-detail.page.ts:66`, `:131`, `:155-156`, `:209-226`, `:305-306`, `:434` e `:462`; `features/groups/pages/program.page.ts:281` e `:293-294`; `features/groups/pages/indicators.page.ts:18`, `:47`, `:54-55`, `:84`, `:126` e `:144-157`; `features/finance/pages/indicators.page.ts:246` e `:255-257`; `features/settings/pages/params.page.ts:58` e `assumptions.page.ts:172-173` (vagas padrão por turma). Semente: `core/seed/build-ops.ts:44` (comentário), `:165-176` (G10, 10 vagas, lotada) e `:232-235` (10 inscritos do Livre e 2 na fila).

**Critérios de aceite**

- **AC-R27-95** Cuidador: o cartão e o detalhe de uma capacitação não mostram "vagas", "Lista de espera", "Lotado" nem a linha "Vagas". Enquanto a capacitação aceita inscrição, o botão é o de participar; nunca "Entrar na lista de espera".
- **AC-R27-96** A inscrição em capacitação sempre resulta em inscrita (`enrolled`), qualquer que seja o número de inscritos (teste: a 13ª inscrição na G10 entra como inscrita).
- **AC-R27-97** Ao sair de uma capacitação, ninguém é promovido e a frase de confirmação não fala de vaga.
- **AC-R27-98** Semente: a G10 fica aberta, com 12 inscritos (os 10 de antes e os 2 que estavam na fila, todos avulsos a R$ 80,00) e ninguém na fila. Nenhuma capacitação da semente tem estado `full` e nenhuma inscrição de capacitação tem estado `waitlist`.
- **AC-R27-99** Modelo e núcleo: capacitação não tem `capacity`; o estado `full` nunca é atribuído a capacitação (`syncStatus` não mexe nela); a situação da pessoa em capacitação nunca é `waitlist` nem `can_join` com `full`.
- **AC-R27-100** Terapia em grupo sem mudança: vagas obrigatórias de 1 a 60 (padrão 12), lotada abre fila com posição visível, saída promove o primeiro da fila. A G1 continua lotada (6 de 6) com Lourdes na posição 1 e Elza na posição 2.
- **AC-R27-101** Equipe, formulário: o campo Vagas só existe com o tipo "Terapia em grupo". Editar uma capacitação antiga não mostra vagas.
- **AC-R27-102** Equipe, detalhe e programa da capacitação: mostram "N inscritos", sem "de X vagas", sem "Lotado", sem o indicador "Lista de espera" e sem a seção da fila. A gaveta de inscrição nunca oferece "Entrar na lista de espera" para capacitação e a conferência "Vaga" diz que não há limite.
- **AC-R27-103** Equipe, indicadores (grupos e financeiro): para capacitação a coluna de vagas diz que não há limite e o preenchimento aparece como "não se aplica"; o total de preenchimento considera só terapia em grupo. Inscritos, presentes e taxa de presença continuam para os dois tipos.
- **AC-R27-104** Dados já guardados: depois da migração v5, toda capacitação com estado `full` vira `open`, perde `capacity`, e as inscrições dela em `waitlist` viram `enrolled` (sem `waitlistPosition`), mantendo o que foi gravado na hora da inscrição (incluída ou avulsa, valor).
- **AC-R27-105** A configuração "vagas padrão" da equipe passa a dizer que vale para turma de terapia em grupo.
- **AC-R27-106** Livre e Essencial (só veem capacitações): nenhuma menção a vaga ou fila em Encontros nem na porta de Cuidar de mim.

**Onde mexe.** Todos os arquivos e linhas da lista acima, mais `core/storage/migrations.ts` (v5) e os testes `core/groups/caregiver-activities.service.spec.ts:113`, `caregiver-app/groups/groups.spec.ts:346`, `features/groups/groups.spec.ts:46-53` e `:172-180`, `core/seed/seed.spec.ts:659`.

**Conflitos.** RN-GRP-13 (12 vagas e lista de espera para toda turma) fica AJUSTADA: vale só para a terapia em grupo. RN-KPI-08 (preenchimento de vagas) vale só para a terapia em grupo. S-20 (posição na fila visível) e AC-M07-04 continuam para a terapia. Decisão antiga da semente "G10 lotada com fila" fica revogada.

**Riscos e o que não fazer**

- Quem estava na fila de uma capacitação e é promovido pela migração pode passar da cota do mês (Essencial tem 2). Decisão do PM: a migração mantém o que foi gravado na inscrição e não recalcula cobrança nem cota. Na semente não há esse caso (os 2 da fila são do Livre, avulsos).
- Capacitação presencial sem limite ignora a lotação física da sala. No protótipo fica assim; no produto, a equipe decide o local.
- Não apagar o estado `full` nem `waitlist` do modelo (a terapia usa). Não tirar a fila da G1.
- Cuidado com divisão por zero ou por indefinido nos indicadores quando `capacity` não existe.

---

## Ponto 10. Assistente de ajuda (chatbot)

**Requisito.** Um "Assistente de ajuda" disponível para todos os planos e também sem sessão aberta, junto de Ajuda agora. No protótipo as respostas são de demonstração, com roteiro local e sem rede, atrás de uma interface (`HelpAssistantProvider`) pronta para um servidor chamar o ChatGPT no produto.

**Comportamento.** A pessoa toca em Ajuda agora (um toque, como hoje) e ali encontra o Assistente de ajuda. A conversa abre com SAMU 192 e CVV 188 fixos no topo e com o aviso de que as respostas são de demonstração. Palavras de risco levam direto ao número certo. O assistente não orienta remédio nem dose, não promete resultado, não substitui a equipe e não guarda nada depois de fechado.

**Onde entra na navegação (investigado).** "Ajuda agora" é um link fixo no cabeçalho de todas as telas, inclusive sem sessão (`ui/cg-header.component.ts:33-36`, AC-CG-03). A área aberta `ajuda-agora` já existe (`routing/caregiver-areas.ts:90-97`, `help/help.routes.ts:20-26`). Proposta: nova rota filha `/cuidador/ajuda-agora/assistente`, dentro de `HELP_NOW_ROUTES`, que herda o acesso sem sessão; entrada por um cartão na tela Ajuda agora (depois dos três caminhos de emergência) e por uma linha no grupo Ajuda de Mais. O botão do cabeçalho não muda de destino, não ganha menu e continua a um toque. O assistente não entra na barra de navegação e não é botão flutuante (cobriria a barra inferior e a barra de ação).

**Critérios de aceite**

- **AC-R27-107** A rota `/cuidador/ajuda-agora/assistente` abre com e sem sessão, em qualquer plano, com título de aba "Assistente de ajuda". A sessão da equipe não abre (regra geral de `/cuidador`).
- **AC-R27-108** De qualquer tela do app o assistente está a 2 toques (Ajuda agora, depois Assistente de ajuda). O botão "Ajuda agora" do cabeçalho continua abrindo `/cuidador/ajuda-agora` em 1 toque, com o mesmo texto e o mesmo lugar.
- **AC-R27-109** No topo da conversa há um bloco fixo com "SAMU 192" e "CVV 188", cada um com botão que abre a folha do número. O bloco continua visível enquanto a conversa rola, nos três tamanhos de letra, em 320 px.
- **AC-R27-110** A tela mostra, sem rolar, o texto literal: "No protótipo, as respostas são de demonstração. No produto, o assistente usa o ChatGPT."
- **AC-R27-111** Existe a interface `HelpAssistantProvider` (com ficha de injeção) e a implementação padrão é o roteiro local. A tela só conhece a interface. Trocar a implementação não exige mudar a tela.
- **AC-R27-112** Nenhuma requisição de rede sai do navegador ao usar o assistente (teste com espião em `fetch`, `XMLHttpRequest` e `WebSocket`), e o código do app não contém chave de API nem endereço de API externa.
- **AC-R27-113** Palavras de risco são conferidas no navegador ANTES de qualquer resposta, sem acento e sem diferenciar maiúsculas. Risco à saúde física (no mínimo: "não consigo respirar", "falta de ar", "desmaiou", "não acorda", "dor no peito", "convulsão", "engasgou", "sangrando muito", "caiu e não levanta") responde só com a orientação de ligar para o SAMU 192 e o botão do número. Risco à própria vida (no mínimo: "quero morrer", "me matar", "suicídio", "me machucar", "não aguento mais viver", "acabar com tudo") responde só com o CVV 188 (e o 192 se houver perigo imediato) e o botão do número. Violência contra a pessoa idosa responde com Disque 100 e 190. Nessas respostas não há conselho, pergunta de volta nem texto longo.
- **AC-R27-114** Pergunta sobre remédio, dose, troca ou suspensão de medicamento recebe a resposta fixa de que o assistente não orienta medicação e de que a orientação é de quem receitou ou do farmacêutico (RN-ATD-11). O assistente não dá diagnóstico e não promete resultado.
- **AC-R27-115** O assistente se apresenta como assistente automático, diz que não substitui a equipe da Nexus nem atendimento de saúde, e oferece "Fale conosco" quando não sabe responder.
- **AC-R27-116** O roteiro de demonstração responde, no mínimo, a: como registrar um remédio, como adicionar um compromisso, como falar com a Nexus, cansaço de quem cuida, privacidade dos dados e onde ver o plano. As respostas nunca anunciam o que o plano da pessoa não inclui e, sem sessão, não citam recurso de plano.
- **AC-R27-117** Nada do que a pessoa escreve é guardado depois de fechar a conversa: sair da rota, fechar a aba, recarregar ou sair da conta apaga tudo. Não há escrita em `localStorage`, `sessionStorage`, banco do app, log de acesso, uso do app nem na exportação "meus dados". O texto digitado não vai para a URL, para o título da aba nem para o histórico.
- **AC-R27-118** O assistente não lê nem envia dados da pessoa (nome, plano, remédios, agenda, escala). A tela diz, em uma frase, que a conversa não fica guardada.
- **AC-R27-119** Campo de mensagem com rótulo, limite de 500 caracteres, envio por Enter e por botão com texto; mensagem vazia não envia; a conversa é uma região viva (`role="log"`) e cada fala diz de quem é ("Você" ou "Assistente"). As sugestões de pergunta são botões de 48 px.
- **AC-R27-120** A tela não tem animação decorativa (segue a regra da Ajuda agora) e nenhuma resposta usa ponto de exclamação, emoji nem as palavras proibidas de `check-core.mjs`.
- **AC-R27-121** Sem sessão, a tela não mostra barra de navegação nem menu do usuário (como a Ajuda agora) e oferece "Entrar".

**Onde mexe**

- `src/app/features/caregiver-app/help/help.routes.ts:20-26` (rota filha em `HELP_NOW_ROUTES`).
- Arquivos novos em `help/`: a página do assistente, a interface `HelpAssistantProvider` com a ficha de injeção, o roteiro local e uma função pura de segurança (palavras de risco e recusa de medicação), com testes.
- `help/pages/help-now.page.ts:72-123` (cartão de entrada), `shell/pages/more-hub.page.ts:85-91` (linha no grupo Ajuda), `guide/state/guide-content.ts` (pergunta frequente nova), `help/ui/call-number-sheet.component.ts` e `help/state/help-numbers.ts` (reuso dos números).
- `docs/20-regras-planos-v2.md` (regra de exibição 4), `docs/11-cuidador-arquitetura.md` (mapa de rotas).

**Conflitos.** A regra de exibição 4 do docs/20 ("aviso de emergência só em Ajuda agora, Conversar com um psicólogo e Como estou") ganha o Assistente de ajuda. RN-LGPD-25 ("nenhum dado sai do navegador") continua verdadeira no protótipo. AC-CG-03 (Ajuda agora a um toque) continua intacto. O pedido literal "com o ChatGPT" não é atendido no protótipo por decisão do líder: o site é estático e público, e uma chave no navegador ficaria exposta.

**Riscos e o que não fazer**

- Não pôr chave de API no navegador, não chamar a OpenAI do navegador, não usar serviço intermediário de terceiros.
- No produto, mandar o que a pessoa escreve para o ChatGPT é tratamento de dado possivelmente sensível (saúde, inclusive da pessoa idosa, que é terceiro) por operador fora do país: exige base legal, contrato, aviso na política de privacidade e revisão do encarregado (RN-LGPD-01, 02, 07 e 19). Fica fora desta rodada; o texto da tela não pode prometer isso como pronto.
- A lista de palavras de risco sempre terá furo: por isso 192 e 188 ficam fixos no topo, independentes do que a pessoa escreve.
- Não deixar o assistente parecer uma pessoa nem um psicólogo. Não usar vermelho nem tom de alarme. Não discar sozinho.
- "Emergencial" no pedido não transforma o assistente em serviço de emergência: a tela diz que em emergência o caminho é o 192.

---

## Ponto 11. Plano Livre sem Rede

**Requisito.** No plano Livre a Rede não existe: a aba some (a navegação fica com 4 itens), nenhuma rota de `/cuidador/rede` abre (vai para Hoje) e nenhum texto, convite, atalho, pergunta frequente ou passo do guia fala de Rede. Na semente, cuidador do Livre não tem pedido de serviço. Revoga a decisão antiga "no Livre também se pede serviço" (S-09).

**Comportamento.** O cuidador do Livre vê Hoje, Rotina, Cuidar de mim e Mais. A Rede só é citada em Meu plano, que é o único lugar que explica os planos. Essencial, Cuida e Sustenta não mudam. Na equipe, o quadro de benefícios deixa de dar "acesso inicial à rede" ao Livre e o registro de pedido em nome de cuidador do Livre é recusado.

**Todos os lugares onde o Livre enxerga Rede hoje (investigado)**

| N | Lugar | Arquivo e linha | O que acontece hoje |
|---|---|---|---|
| 1 | Aba da navegação (barra inferior e cabeçalho) | `ui/cg-nav.component.ts:14-20` (5 itens fixos); usada em `shell/caregiver-shell.component.ts:59` e `:81` e em `ui/cg-header.component.ts` | "Rede" aparece para todos |
| 2 | Rotas da Rede | `routing/caregiver-areas.ts:114-121`; `network/network.routes.ts` (porta, `buscar`, `profissional/:id`, `pedidos`) | abrem para todos, sem guarda de plano |
| 3 | Rota do Cartão | `routing/caregiver-areas.ts:122-129`; `card/card.routes.ts:10-13` | o Livre é mandado para `/cuidador/rede` |
| 4 | Hoje, cartão "Como foi o atendimento de ...?" (avaliação pendente) | `today/pages/today.page.ts:276-281`; `today/state/today-view.service.ts:196-212` (`rate`, sem conferir plano) | Marlene (`cg_0004`, Livre) vê o cartão hoje |
| 5 | Guia, passo "Conheça a rede de apoio" | `guide/state/guide-content.ts:131-142` (linha "Na Rede da Nexus você encontra profissionais..." e o link "Abrir a Rede"); `GuideStep` não tem filtro por plano | aparece para todos |
| 6 | Perguntas frequentes | `guide/state/guide-content.ts:333-349`: tópico "A Nexus e a rede" e a pergunta "Como peço um serviço da rede credenciada?", sem `requires` | aparece para todos, inclusive na busca |
| 7 | Meu plano, o que o Livre inclui | `plan/state/plan-copy.ts:74` ("Rede credenciada: consultar, comparar e pedir serviço"); entra no herói, na folha "o que inclui" e no quadro de comparação (`boardPerks`, `:229-232`) | o Livre é descrito com Rede |
| 8 | Quadro de benefícios do núcleo | `core/rules/plans.ts:17-23` (`network_initial_access` em `LIVRE_BENEFITS`) e `:84` (rótulo "Acesso inicial à rede"); a coleção `plans` é gravada no navegador | vale para a equipe e para dados antigos |
| 9 | Chaves de acesso | `core/rules/plan-features.ts:11-12` (comentário) e `:70-73` (`network_search` e `request_service` verdadeiras para todos) | nada bloqueia o Livre |
| 10 | Serviço da Rede do cuidador | `core/network/caregiver-network.service.ts` (busca, ficha, pedidos, `createRequest` na linha 234, avaliar, cancelar): sem conferência de plano | o Livre busca, pede e avalia |
| 11 | Pedido registrado pela equipe | `features/network/state/network-admin.service.ts:780-815` | a equipe registra pedido para cuidador do Livre |
| 12 | Regra pura de pedido | `core/rules/service-requests.ts:7` (comentário "todos os planos consultam, comparam e pedem") | documentação desatualizada |
| 13 | Agenda, tipo de compromisso | ponto 12 (ícones dos serviços da rede) | a nascer; o Livre não pode ver |
| 14 | Privacidade, "com quem os meus dados foram compartilhados" | `privacy/state/privacy.service.ts:198` ("Profissional da rede") | lista o histórico de pedidos da pessoa |
| 15 | Semente, pedidos | `core/seed/build-network.ts:481`, `:688`, `:772-775`; `core/seed/build-caregiver-app.ts:116-132` | 199 de 213 pedidos e 117 de 124 avaliações são do Livre (seção 0) |
| 16 | Testes que usam o João (Livre) como persona da Rede | `caregiver-app/network/network.spec.ts:69-104` e `:128`; `network/orders.spec.ts:57-290`; `network/accessibility.spec.ts:32` | precisam trocar de persona |

Conferido e sem menção à Rede para o Livre: os convites de Hoje (`today-view.service.ts:220-260`: só conversa, terapia, capacitação e leitura), a porta de Mais (`shell/pages/more-hub.page.ts`), o cadastro (`start/pages/start.page.ts`), a entrada, as frases das pessoas de demonstração do Livre e os conteúdos (o artigo "Onde buscar apoio na rede pública" fala da rede pública e fica).

**O que acontece com os pedidos de serviço do Livre na semente.** Hoje o sorteio do cuidador de cada pedido é entre os 340 cadastros, e 323 são do Livre: por isso 199 dos 213 pedidos e 117 das 124 avaliações pertencem a cuidadores do Livre, e todas as médias de prestador (e o selo do ponto 6) dependem deles. A decisão do líder ("na semente, cuidador do Livre não tem pedido") não pode ser cumprida apagando esses registros: a rede ficaria sem nota. Proposta do PM (opção A, recomendada):

- Trocar a lista de sorteio de `build-network.ts` (`allCaregivers`, linha 481) pela lista dos cuidadores pagantes que não são personas de demonstração (C06, C07, C09, C11, C14, C17, C21, C22 e C23) e fixar à mão os pedidos das personas pagantes (Elza: 1 enviado ao P11; Rita: 1 concluído sem avaliação; Ana: histórico curto; Maria: nenhum). O pedido fixo do João (linha 772) passa para uma persona pagante.
- `rng.pick` consome um sorteio por chamada, qualquer que seja o tamanho da lista (`core/seed/prng.ts:43-45`): a sequência do gerador não muda, e o total de pedidos (213), de avaliações (124) e a soma das notas de cada prestador ficam idênticos. As médias, as faixas, os instantâneos da auditoria e o selo não mudam.
- Efeito colateral aceito: cerca de 200 pedidos ficam concentrados em 9 cuidadores (uns 22 por pessoa, sendo uns 9 nos últimos 30 dias). Só a equipe vê isso (perfil do cuidador e lista de pedidos).
- Opções descartadas: (B) reduzir o volume da rede, que derruba as médias abaixo de 5 avaliações e refaz todos os cenários de ARP; (C) transformar cuidadores de volume em pagantes, que muda cartões ativos (17), financeiro e painéis.

**Critérios de aceite**

- **AC-R27-122** Livre: a navegação (barra inferior e cabeçalho em tela larga) tem exatamente 4 itens, nesta ordem: Hoje, Rotina, Cuidar de mim e Mais. Essencial, Cuida e Sustenta continuam com 5.
- **AC-R27-123** Livre: qualquer endereço sob `/cuidador/rede` (porta, `buscar`, `buscar?categoria=`, `profissional/:id`, `pedidos`, `pedidos?avaliar=`, `pedidos?pedido=` e `cartao`) leva a `/cuidador/hoje`, sem mostrar conteúdo da Rede, sem "Página não encontrada" e sem frase sobre plano.
- **AC-R27-124** O núcleo recusa, para o Livre, independentemente da tela: a busca devolve lista vazia, a ficha não existe, os pedidos não são listados e pedir, avaliar, corrigir e cancelar falham. `canUse('network_search')` e `canUse('request_service')` são falsas no Livre e verdadeiras nos outros três planos.
- **AC-R27-125** Livre, Hoje: não existe o cartão de avaliação pendente, mesmo quando há dado antigo no navegador com serviço concluído sem avaliação.
- **AC-R27-126** Livre, guia "Começando a cuidar": o passo da rede de apoio continua com a UBS e o CRAS, sem a linha da Rede da Nexus e sem o link "Abrir a Rede". O total de passos e o progresso não mudam.
- **AC-R27-127** Livre, Perguntas frequentes: a pergunta sobre pedir serviço da rede não aparece na lista nem na busca, e o título do tópico não cita "rede".
- **AC-R27-128** Livre, Meu plano: a descrição do próprio plano (herói, folha "o que inclui" e coluna do Livre no quadro) não cita Rede. O quadro continua mostrando a Rede nas colunas do Essencial, do Cuida e do Sustenta.
- **AC-R27-129** Livre: varrendo Hoje, Rotina, Cuidar de mim e subtelas, Mais e subtelas (menos Meu plano), Ajuda agora e Assistente, não aparece "Rede" como seção, "rede credenciada", "profissional da rede", "Meus pedidos", "Pedir serviço" nem "Cartão Nexus". "Rede pública" (conteúdo aberto) é permitido.
- **AC-R27-130** Semente: nenhum cuidador cujo plano vigente é o Livre tem pedido de serviço nem avaliação (0 em 323). Os totais continuam 213 pedidos e 124 avaliações, e a tabela de médias da seção 0 continua igual.
- **AC-R27-131** Semente, personas: João, Marlene e Raimunda sem pedidos; Elza com 1 pedido enviado; Rita com 1 serviço concluído a avaliar; Maria sem pedidos.
- **AC-R27-132** Quando uma descida de plano ou um cancelamento para o Livre passa a valer (teste com Marcos, `cg_0026`, avançando a data além de D+9): a navegação passa a 4 itens, as rotas da Rede passam a levar a Hoje, os pedidos ainda sem resposta (`requested`) são cancelados com motivo registrado e visível à equipe, os pedidos já aceitos ficam como estão para a equipe acompanhar, e não há convite de avaliação.
- **AC-R27-133** Antes de confirmar a descida ou o cancelamento para o Livre, a folha de Meu plano diz que a pessoa deixa de ter acesso à Rede e o que acontece com os pedidos sem resposta. É o único lugar do app que diz isso.
- **AC-R27-134** Quando o cuidador do Livre sobe de plano, a Rede aparece na hora (5 itens) e o histórico de pedidos dele volta a ser visível.
- **AC-R27-135** Dados já guardados (v4): depois da migração v5, os pedidos `requested` de cuidadores do Livre ficam cancelados; os demais continuam como histórico para a equipe (e para as médias); o plano Livre gravado em `plans` não tem mais o benefício de acesso à rede.
- **AC-R27-136** Equipe: registrar pedido de serviço em nome de cuidador do Livre é recusado com frase clara, e o quadro de benefícios mostra o acesso à rede a partir do Essencial.
- **AC-R27-137** A guarda do Cartão manda o Livre direto para Hoje (hoje manda para `/cuidador/rede`).
- **AC-R27-138** Privacidade: o histórico "com quem os meus dados foram compartilhados" e a exportação "meus dados" continuam mostrando compartilhamentos passados com profissionais quando existirem (direito do titular). Na semente, o Livre não tem nenhum.

**Onde mexe**

- Núcleo: `core/rules/plan-features.ts:64-96` (chaves), `core/rules/plans.ts:17-28` (o acesso à rede sai de `LIVRE_BENEFITS` e entra nos extras do Essencial) e `:84`; `core/network/caregiver-network.service.ts` (conferência de plano em toda leitura e ação); `core/rules/service-requests.ts`; `core/commerce/subscription.service.ts:419-455` (ao valer a queda para o Livre, cancelar os pedidos sem resposta, ao lado de `reconcilePlanLoss`); `core/storage/migrations.ts` (v5); `core/seed/build-network.ts` e `build-caregiver-app.ts`.
- Cuidador: `ui/cg-nav.component.ts` (itens por plano; o shell e o cabeçalho passam a lista), `shell/caregiver-shell.component.ts`, `ui/cg-header.component.ts`, `network/network.routes.ts` (guarda de plano na área), `card/card.routes.ts:10-13`, `state/plan-access.ts` (nova função, por exemplo `hasNetwork`), `today/state/today-view.service.ts:196-212`, `guide/state/guide-content.ts:131-142` e `:333-349` (e `visibleFaq`, `:366-383`, mais um filtro equivalente para os passos do guia em `guide/pages/first-steps.page.ts`), `plan/state/plan-copy.ts:69-76` e `:181-222` (frase da folha de descida).
- Equipe: `features/network/state/network-admin.service.ts:780-815` e a tela que registra o pedido.
- Documentos: `docs/20-regras-planos-v2.md` (linha "Rede credenciada" da tabela: o Livre passa a "não"), `docs/21-regras-v2-dev.md` (tabela de chaves), `docs/10-cuidador-ux.md` (S-09 e C13 a C15).

**Conflitos**

- RN-PLN-04 (Livre inclui "acesso inicial à rede") e RN-REDE-25 (Livre consulta e compara) ficam REVOGADAS nessa parte. S-09 (Livre também pede) fica revogada.
- A tabela do docs/20 muda em uma célula (Rede credenciada do Livre). As decisões do líder dizem que a tabela de planos não muda e, ao mesmo tempo, que o Livre não tem Rede: vale o pedido do dono; o resto da tabela fica igual.
- O plano de negócios (Figura 1 e item 4.4.1, no Google Docs) ainda dá ao Livre o acesso inicial à rede: precisa ser atualizado pelo dono, fora do repositório.
- RN-PLN-18 (a necessidade de contratar profissionais como gatilho de conversão) continua, mas o convite só pode existir em Meu plano (regra de exibição 1).
- RN-CRT-02 (o Livre "pode ver que o benefício existe, como convite") já estava superada pela regra de exibição 1 e continua assim.
- A arquitetura de informação "fixa, 5 itens" de `docs/10-cuidador-contexto.md` fica ajustada: 4 itens no Livre.

**Riscos e o que não fazer**

- Não esconder só a aba: sem a guarda de rota e sem a recusa no núcleo, o endereço direto continua abrindo.
- Não apagar pedidos nem avaliações antigos (as médias de todos os prestadores dependem deles).
- Não mostrar ao Livre "disponível a partir do Essencial", cadeado nem tela intermediária. Redirecionar em silêncio.
- Não cancelar pedido já aceito quando o plano cai: o serviço foi combinado entre a família e o profissional.
- Não mexer na lista `FEATURES` de `core/seed/build-caregivers.ts:57-66` (o sorteio depende do tamanho dela).
- Os testes da Rede que usam o João precisam de outra persona (Maria ou Elza): é trabalho grande e previsível, não regressão.

---

## Ponto 12. Compromisso da Agenda: ícone no lugar de "Tipo" e "Quando" em um campo só

**Requisito.** Sai o campo "Tipo". A pessoa escolhe um ícone com o nome embaixo: um para cada tipo de serviço da rede credenciada, um para "Consulta ou compromisso" e um para "Terapia". O ícone distingue o compromisso na lista, no calendário e em Hoje. Dia e hora viram um campo só ("Quando"). No Livre, os ícones de serviço da rede não aparecem.

**Como é hoje (investigado)**

- Tipos de compromisso (`core/models/caregivers.ts:86-95`, `core/rules/care-agenda.ts:22-30`): 4 valores, `medical` (Consulta), `physio` (Fisioterapia), `psychological` (Psicologia) e `other` (Outro).
- Categorias de serviço da rede no núcleo (`core/models/network.ts:3-13`, rótulos em `network/state/network-copy.ts:18-29`): 10 valores, Fisioterapia, Cuidador(a), Home care, Enfermagem, Farmácia, Clínica, Psicologia, Nutrição, Advocacia e Serviço especializado. Cada uma já tem ícone na busca da Rede (`network/pages/search.page.ts:38-49`): `accessibility`, `hand-heart`, `house-heart`, `syringe`, `pill`, `stethoscope`, `brain`, `apple`, `scale` e `sparkles`.
- Onde o "Tipo" aparece: no formulário, como grupo de opções em texto com a legenda "Tipo" (`routine/pages/agenda.page.ts:378-394`) e erro "Escolha o tipo do compromisso." (`:61`); na lista e nos compromissos do dia, só como ícone da linha (`:45-50` e `:521`; `routine/components/agenda-entry.component.ts`); no calendário, como marca de forma e cor por tipo, com legenda escrita (`ui/cg-calendar.component.ts:35-66`, `:132-136`, `:182-199`, `:241-265`); em Hoje, o tipo NÃO aparece (o cartão "Próximo compromisso" usa sempre o ícone `calendar`, `today/pages/today.page.ts:183`; `today/state/today-view.service.ts:104-121` nem lê o tipo); na equipe, como texto ("Consulta médica", "Fisioterapia", "Atendimento psicológico", "Outro compromisso", `features/caregivers/components/elder-care.component.ts:30-35`).
- Dia e hora: dois campos separados, "Dia" (`type="date"`, `agenda.page.ts:397-399`) e "Hora" (`type="time"`, `:401-403`), com 6 erros separados (`:57-68`: dia vazio, dia que não existe, dia que passou, hora vazia, formato, hora que passou) vindos de `appointmentProblems` (`care-agenda.ts:43-95`). O valor gravado já é um instante só (`at`, `agenda.service.ts:73`).

**Lista nova de tipos (12).** "Consulta ou compromisso" (livre), "Terapia" e as 10 categorias da rede. Chaves sugeridas no modelo: `appointment`, `therapy` e as 10 chaves de `ProviderCategory`.

**Critérios de aceite**

- **AC-R27-139** O formulário de compromisso não tem a palavra "Tipo" (nem rótulo, nem legenda, nem erro). O grupo de opções tem nome acessível próprio.
- **AC-R27-140** Cada opção é um ícone com o nome escrito embaixo, com alvo de 48 px ou mais, em grupo de opção única (setas do teclado funcionam). A opção escolhida tem contorno e marca, nunca só cor.
- **AC-R27-141** Essencial, Cuida e Sustenta veem 12 opções, nesta ordem: Consulta ou compromisso, Terapia e as 10 categorias na ordem da busca da Rede. Os 12 ícones são diferentes entre si.
- **AC-R27-142** Livre vê exatamente 2 opções: Consulta ou compromisso e Terapia.
- **AC-R27-143** "Consulta ou compromisso" vem escolhida ao abrir um compromisso novo (a falta de escolha nunca impede salvar).
- **AC-R27-144** Existe um campo só, com o rótulo "Quando", que recebe a data e a hora juntas: um rótulo, um controle e uma mensagem de erro. Não existem os campos "Dia" e "Hora".
- **AC-R27-145** "Quando" vazio, com data que não existe ou no passado impede salvar, com uma mensagem só em cada caso; hoje com hora que ainda não passou salva; o instante gravado é o escolhido.
- **AC-R27-146** Abrir "novo compromisso" a partir de um dia do calendário já traz esse dia em "Quando"; a hora nunca é assumida sem a pessoa ver.
- **AC-R27-147** Remarcar mostra só "Quando", preenchido com a data e a hora atuais do compromisso.
- **AC-R27-148** O ícone do tipo aparece: na lista da Agenda, nos compromissos do dia escolhido, nas marcas do calendário (até 3 ícones por dia e "+N" quando há mais), na legenda do calendário (ícone e nome dos tipos presentes no mês) e no cartão "Próximo compromisso" de Hoje.
- **AC-R27-149** Leitor de tela: o nome do tipo faz parte do nome acessível da linha e do dia do calendário ("3 compromissos: Fisioterapia, Terapia e Consulta ou compromisso").
- **AC-R27-150** A conversa com o psicólogo da Nexus e os encontros em que a pessoa está inscrita continuam com o ícone e o selo próprios ("Para você").
- **AC-R27-151** Livre com compromisso antigo de tipo da rede (dado guardado ou depois de descer de plano): o compromisso aparece com o ícone e o nome de "Consulta ou compromisso"; o dado não é alterado; ao subir de plano o ícone original volta.
- **AC-R27-152** Dados já guardados: a migração v5 troca `medical` e `other` por "Consulta ou compromisso", `physio` por Fisioterapia e `psychological` por Terapia; valor desconhecido vira "Consulta ou compromisso". Título, lugar, lembrete e quantidade de compromissos não mudam.
- **AC-R27-153** Semente: os 62 compromissos usam os tipos novos; os compromissos de cuidador do Livre usam só "Consulta ou compromisso" e "Terapia"; os 3 títulos "Atendimento com psicólogo da Nexus" passam a "Sessão de terapia".
- **AC-R27-154** Equipe: a tela da pessoa idosa mostra o nome dos tipos novos.
- **AC-R27-155** Escolher um tipo da rede não cria pedido, não abre a Rede e não mostra profissional (sem atalho e sem oferta).

**Onde mexe**

- Núcleo: `core/models/caregivers.ts:86-95`; `core/rules/care-agenda.ts:20-30` (tipos e rótulos) e `:43-95` (problemas do formulário: os 6 de dia e hora viram 3 de "quando"); `core/storage/migrations.ts` (v5); `core/seed/build-caregivers.ts:49-55` e `:339-348`; `core/seed/build-caregiver-app.ts:30-37`.
- Cuidador: `routine/pages/agenda.page.ts:45-50`, `:57-76`, `:374-403`, `:471`, `:494-495`, `:505-590`, `:649-700`; `routine/state/agenda.service.ts:26-34` e `:66-94`; `routine/state/agenda-entry.ts`; `routine/components/agenda-entry.component.ts`; `ui/cg-calendar.component.ts`; `today/state/today-view.service.ts:104-121` e `today/pages/today.page.ts:183`; o mapa de ícones por categoria sai de `network/pages/search.page.ts:38-49` para um arquivo de `state/` (as áreas não importam umas das outras).
- Equipe: `features/caregivers/components/elder-care.component.ts:30-35`.

**Conflitos.** UX C5 (4 tipos) e `docs/16-calendario-agenda.md` (marcas do calendário por forma e cor, 5 tipos) ficam revogados nessa parte. RN-USR-07 e RN-USR-09 continuam.

**Riscos e o que não fazer**

- "Psicologia" (psicólogo da rede) e "Terapia" ficam lado a lado para os planos pagos e podem confundir. O pedido do dono é literal (um ícone por tipo de serviço da rede e um para terapia): mantêm-se os dois, com ícones bem diferentes, e o UX decide a ordem.
- 12 ícones em marca pequena de calendário perdem leitura: por isso o limite de 3 por dia e a legenda com nome. Não usar cor como única diferença.
- "Um select só" não pode ser uma lista suspensa com todas as combinações de dia e hora. O critério é um campo único de data e hora; o UX escolhe o controle e o DEV garante que funciona nos navegadores do público e nos testes.
- Não calcular o instante com a data do sistema (`check-core.mjs` proíbe `new Date()` fora do relógio): continuar com `appointmentInstant`.
- Não apagar `place` nem `reminder`, e não ligar o compromisso a um prestador.

---

## Ponto 13. Mensagens de erro

**Requisito.** Mensagem de erro de campo e de resumo com ícone, texto que diz o problema e como resolver, cor de erro com contraste, sem caixa alta e sem código técnico.

**Como é hoje (investigado).** Erro de campo: `shared/ui/forms/form-field.component.ts:59-63` (`.field__error`, estilo em `styles/components/_forms.scss:26-35`). Resumo: `shared/ui/forms/error-summary.component.ts` (`.error-summary`, `_forms.scss:311-330`; no cuidador, versão curta). Aviso de erro: `ui/cg-note` com `variant="error"` (`_caregiver.scss:795`, cores em `:190-192`). Catálogo de frases: `shared/ui/forms/form-errors.ts:15-33`. Há 4 erros desenhados à mão fora do componente: `routine/pages/agenda.page.ts:392`, `start/pages/profile.page.ts:268` (`.profile-error`), `start/pages/start.page.ts:405` (`.start-error`) e `network/pages/orders.page.ts:211-213` (`.nx-missing`). A frase de falha de sistema está copiada em 4 arquivos (`agenda.page.ts:78`, `medications.page.ts:40`, `profile.page.ts:36`, `start.page.ts:98`) e solta em outros (`today.page.ts:373`, `today-view.service.ts:189`). Um ponto repassa a mensagem crua de qualquer exceção: `my-wellbeing/state/wellbeing-view.service.ts:200` (`error instanceof Error ? error.message : ...`); `start/pages/start.page.ts:1008` também repassa `error.message` e precisa ser conferido.

**Critérios de aceite**

- **AC-R27-156** Todo erro de campo tem ícone e texto, fica junto do campo, é ligado a ele por `aria-describedby` e o campo fica com `aria-invalid`.
- **AC-R27-157** Todo texto de erro diz o que houve e como resolver, em frase comum (só a inicial maiúscula), sem caixa alta, sem código, sem palavra em inglês e sem texto de exceção.
- **AC-R27-158** O texto de erro tem 4,5:1 ou mais (meta 7:1) sobre o cartão e sobre o fundo de erro; o ícone tem 3:1 ou mais; o campo com erro tem contorno de 3:1 ou mais e outro sinal além da cor. O par entra no `check:a11y`.
- **AC-R27-159** O texto de erro tem 16 px ou mais no tamanho normal de letra e cresce com os outros tamanhos.
- **AC-R27-160** O resumo de erros tem ícone, título com a quantidade e leva o foco ao primeiro campo com problema; com um erro só, o foco vai direto ao campo. A frase do resumo é a mesma do campo.
- **AC-R27-161** Falha de sistema usa uma frase única, definida em um lugar só, e nenhuma tela mostra a mensagem crua de uma exceção desconhecida.
- **AC-R27-162** Erro em aviso rápido tem ícone e tom próprios e fica 8 s; erro de campo nunca aparece só em aviso rápido.
- **AC-R27-163** Os 4 erros desenhados à mão passam a usar o mesmo componente ou o mesmo estilo dos demais.
- **AC-R27-164** O que a pessoa digitou continua no campo depois do erro.
- **AC-R27-165** O UX entrega o catálogo de erros do app do cuidador (situação, frase), e toda frase de erro do app está nele, inclusive as devolvidas pelo núcleo.
- **AC-R27-166** As telas da equipe não mudam de aparência (o ajuste vale dentro de `.cg-app`).

**Onde mexe.** Os arquivos da seção "como é hoje", mais `src/styles/_caregiver.scss:688-691` e as frases do núcleo listadas no ponto 7.

**Conflitos.** Nenhuma regra revogada. A fórmula do design system (seção 7.4: o que houve e como resolver, sem "inválido", sem "por favor") continua e passa a ser conferida.

**Riscos e o que não fazer**

- Os componentes de formulário são compartilhados com a equipe: não mudar o visual fora de `.cg-app`.
- Não culpar a pessoa ("você errou", "inválido"). Não usar vermelho em bloco grande: a tela continua calma.
- Não trocar erro junto do campo por aviso rápido que some.

---

## Ponto 14. Revisão geral de interface e usabilidade; bibliotecas

**Requisito.** Toda tela do app do cuidador e da entrada é revista com base em sistemas que servem a todo tipo de pessoa. Cada ponto desta rodada passa por PM, UX/UI, DEV e QA. Bibliotecas de animação e de componentes estão liberadas, mas só entram se pagarem o custo; o padrão é melhorar o kit próprio (`features/caregiver-app/ui`).

**Telas a rever (26).** `/login`; `/cuidador/comecar`; `/cuidador/ajuda-agora`; `/cuidador/ajuda-agora/assistente`; `/cuidador/hoje`; `/cuidador/rotina/agenda`; `/cuidador/rotina/remedios`; `/cuidador/cuidar-de-mim`; `.../atendimento`; `.../como-estou`; `.../grupos` (lista e detalhe); `.../conteudos`; `/cuidador/rede`; `/cuidador/rede/buscar`; `/cuidador/rede/profissional/:id`; `/cuidador/rede/pedidos`; `/cuidador/rede/cartao`; `/cuidador/mais`; `/cuidador/mais/plano`; `/cuidador/mais/perfil`; `/cuidador/mais/familia`; `/cuidador/mais/ajuda`; `/cuidador/mais/guia`; `/cuidador/mais/guia/perguntas`; `/cuidador/mais/privacidade`; página não encontrada.

**Critérios de aceite**

- **AC-R27-167** Cada uma das 26 telas tem um `h1`, uma ação principal clara e nenhum texto solto fora de cabeçalho, seção ou cartão (regra de exibição 4 do docs/20).
- **AC-R27-168** Cada tela funciona em 320 px de largura sem rolagem horizontal, nos três tamanhos de letra, e com zoom do navegador em 200% sem perder conteúdo nem ação.
- **AC-R27-169** Tudo se faz pelo teclado, com foco sempre visível, ordem de leitura igual à visual e foco no título ao trocar de tela.
- **AC-R27-170** Todo alvo de toque tem 48 px ou mais; nenhuma informação depende só de cor; todo ícone sem texto ao lado tem nome acessível.
- **AC-R27-171** Todo estado vazio diz o que fazer a seguir e nenhum anuncia o que o plano não inclui.
- **AC-R27-172** Passam: `node scripts/check-core.mjs`, `pnpm run check:a11y`, a compilação de produção sem erro de orçamento (`angular.json`: inicial até 1,5 MB, estilo de componente até 8 kB) e a suíte de testes inteira.
- **AC-R27-173** Biblioteca nova só entra com registro no documento do UX ou do DEV: para que serve, o que do kit ela substitui, peso no pacote inicial (limite proposto: 30 kB comprimidos somando todas), licença, comportamento de acessibilidade conferido e prova de zero requisição externa em tempo de execução (sem CDN; fontes e ícones locais).
- **AC-R27-174** Toda animação nova respeita `prefers-reduced-motion`, não desloca o conteúdo depois de aparecer e não existe em Ajuda agora nem no Assistente de ajuda.
- **AC-R27-175** O catálogo do kit (`/cuidador/_kit`, só em desenvolvimento) mostra os componentes novos ou alterados: caixa de marcação da dose, folha, seletor de tipo por ícone, campo "Quando", selo, mensagem de erro e seletor de dia e horário.
- **AC-R27-176** A matriz do QA cobre as 26 telas com 5 personas (Livre `cg_0003`, Essencial `cg_0002`, Cuida `cg_0001`, Sustenta `cg_0027` e sem sessão nas telas abertas).
- **AC-R27-177** Os documentos ficam coerentes com o que foi feito: docs/20 (célula da Rede e regra de exibição 4), docs/10 (UX das telas tocadas), docs/11 (mapa de rotas), docs/16 (calendário) e uma nota em docs/01 com as regras revogadas ou ajustadas nesta rodada.
- **AC-R27-178** Cada um dos 14 pontos tem registro das quatro passagens (PM, UX/UI, DEV e QA) no documento de QA da rodada, com o resultado de cada critério deste arquivo.

**Onde mexe.** `src/app/features/caregiver-app/ui/**` (kit), `src/styles/_caregiver.scss` e `src/styles/caregiver/_vida.scss`, `src/app/features/auth/pages/login.page.ts`, `package.json` e `angular.json` (só se entrar biblioteca), `docs/**`.

**Conflitos.** `PRODUCT.md` ("sem biblioteca de UI pesada; fontes e ícones locais; nenhuma requisição externa") continua valendo como teto; a liberação do dono não o revoga.

**Riscos e o que não fazer**

- Biblioteca de componentes pronta (Material, PrimeNG e parecidas) traz identidade própria, pesa e exigiria refazer o tema: recomendação do PM é não adotar. Se o UX precisar de peça de acessibilidade difícil de fazer bem (lista com teclado, calendário), avaliar `@angular/cdk` isolado. Animação: CSS e os recursos do próprio Angular bastam.
- "Revise tudo" não tem fim natural: o limite desta rodada são os critérios 167 a 178 e os dos outros 13 pontos.
- Não mudar a paleta (azul e dourado), o layout geral, a tabela de planos (fora a célula da Rede), cotas, valores nem as regras de privacidade.

---

## Tabela-resumo

| Ponto | Assunto | Critérios | Quantos | Tamanho | Depende de |
|---|---|---|---|---|---|
| 1 | Psicólogos reais | 01 a 08 | 8 | P | lote A (semente); nome completo sai junto com o ponto 4 |
| 2 | Caixa "Administrado" | 09 a 22 | 14 | M | desenho do UX; glossário (ponto 7) |
| 3 | Folhas e modais | 23 a 32 | 10 | G | desenho do UX; é base dos pontos 4, 5, 10 e 12 |
| 4 | Marcação de consulta | 33 a 43 | 11 | M | pontos 1 e 3 |
| 5 | Avaliação do serviço | 44 a 55 | 12 | M | pontos 3, 11 e 13 |
| 6 | Selo de bem avaliado | 56 a 65 | 10 | P | lote A (campo na ficha pública); semente do ponto 11 sem mudar somas |
| 7 | Linguagem e contraste | 66 a 83 | 18 | G | glossário e pares de cor do UX; termina depois do lote B |
| 8 | Terapia sem tema | 84 a 94 | 11 | M | migração v5; função de nome no núcleo; ponto 1 (turmas) |
| 9 | Capacitação sem vagas | 95 a 106 | 12 | M | migração v5; mexe nos mesmos arquivos do ponto 8 |
| 10 | Assistente de ajuda | 107 a 121 | 15 | G | ponto 3 (folha do número), ponto 13 e glossário |
| 11 | Livre sem Rede | 122 a 138 | 17 | G | migração v5; confirmação do líder sobre a semente; puxa os pontos 5, 6 e 12 |
| 12 | Ícone e "Quando" na Agenda | 139 a 155 | 17 | G | migração v5; ponto 11 (quem vê os ícones da rede); ponto 3 |
| 13 | Mensagens de erro | 156 a 166 | 11 | M | catálogo do UX; ponto 7 |
| 14 | Revisão geral e bibliotecas | 167 a 178 | 12 | G | todos os outros |

Total: 178 critérios.

## Migração única v4 para v5

`src/app/core/storage/migrations.ts`: `SCHEMA_VERSION` passa de `'4'` para `'5'`, com UMA migração (`MIGRATION_V4_TO_V5`) que faz, nesta ordem, tolerando coleção ausente:

1. `activities`, terapia em grupo: título "Terapia em grupo" e sem `theme` (ponto 8).
2. `activities`, capacitação: sem `capacity`; estado `full` vira `open` (ponto 9).
3. `activityEnrollments` de capacitação em `waitlist`: viram `enrolled`, sem `waitlistPosition`, na ordem da fila (ponto 9).
4. `careAppointments`: troca do tipo (`medical` e `other` para `appointment`; `physio` para `physiotherapy`; `psychological` para `therapy`; desconhecido para `appointment`) (ponto 12).
5. `plans`: o plano Livre perde `network_initial_access`; os demais mantêm (ponto 11).
6. `serviceRequests` em `requested` de cuidador cujo plano vigente é o Livre (lido de `subscriptions`: a assinatura não cancelada mais recente; sem ela, Livre): viram canceladas, com motivo (ponto 11).

Regras da migração: pode rodar duas vezes sem mudar o resultado; não apaga pedido, avaliação nem inscrição; não mexe em `doseChecks`, `careSessions` nem `availabilitySlots`. Teste por passo, no molde dos testes das migrações anteriores. Lembrete: a importação de arquivo JSON de outra versão já é recusada com mensagem (`core/data/import-export.ts:85-90`); continua assim.

## Ordem de implementação em 3 lotes

Regra geral: o lote A vai primeiro e sozinho, porque muda modelo e contrato. Depois dele, B e C1 andam ao mesmo tempo com donos de arquivo separados. C2 fecha a rodada depois de B.

**Lote A: regras, modelo, semente e migração** (pontos 1, 6, 8, 9, 11 e 12 na parte de núcleo; equipe onde a regra obriga)

- Dono de: `src/app/core/**` e, na equipe, `src/app/features/groups/**`, `src/app/features/network/state/network-admin.service.ts`, `src/app/features/caregivers/components/elder-care.component.ts`, `src/app/features/finance/pages/indicators.page.ts` e `src/app/features/settings/pages/params.page.ts` (rótulo).
- Entrega o contrato que B usa: chaves `network_search` e `request_service` falsas no Livre; campo de bem avaliado na ficha pública do prestador; função de nome da terapia e linha de dia e hora; tipos novos de compromisso com rótulos; capacitação sem vaga e sem fila na situação da pessoa; migração v5 com testes; semente nova (turmas dos 7, G10 aberta, pedidos só de pagantes, compromissos com tipos novos).
- Para a compilação fechar sozinha, A toca o mínimo em arquivos do app do cuidador que tipam por essas chaves, ANTES de B começar: `routine/pages/agenda.page.ts:45-50` (mapa de ícones), `ui/cg-calendar.component.ts:35-55` (tipos do calendário), `groups/pages/groups.page.ts:468` e `groups/state/group-copy.ts:9-11` (tema), `network/pages/search.page.ts` e `provider.page.ts` (campo do selo, sem mudar a tela). Nada de redesenho.
- Atualiza os testes do núcleo, da semente e da equipe.

**Lote B: kit e telas** (pontos 2, 3, 4, 5, 10, 13 e a parte de tela dos pontos 6, 8, 9, 11 e 12)

- Dono de: `src/app/features/caregiver-app/**/pages/*.ts`, `**/components/*.ts`, `**/ui/*.ts`, `**/*.routes.ts`, `routing/*`, `shell/*`, `**/state/*.service.ts`, `state/plan-access.ts`, os arquivos novos do assistente e de mapa de ícones, e os estilos de componente novo em arquivos novos dentro de `src/styles/caregiver/`.
- Ordem interna sugerida: folha (ponto 3) e erro (ponto 13) primeiro, porque as outras telas se apoiam neles; depois dose (2), Agenda (12), Rede e navegação (11, 6 e 5), Encontros (8 e 9), marcação (4) e assistente (10).
- Já escreve os textos novos conforme o glossário do UX nos arquivos que tocar.

**Lote C: linguagem e contraste** (pontos 7 e 14)

- C1, junto com B: dono de `src/styles/_caregiver.scss`, `src/styles/caregiver/_vida.scss`, `src/styles/components/_forms.scss` (só o que vale em `.cg-app`), `src/styles/_tokens.scss`, `scripts/check-core.mjs`, `scripts/check-caregiver-a11y.mjs`, `src/app/shared/ui/forms/form-errors.ts` e dos arquivos só de texto (`**/state/*-copy.ts`, `care/state/care-labels.ts`, `guide/state/guide-content.ts`, `help/state/help-numbers.ts`, `family/state/family-text.ts`, `state/care-note.ts`, `state/nexus-contact.ts`, `state/demo-caregivers.ts`) e da entrada (`src/app/features/auth/pages/*.ts`).
- Combinado entre B e C1: B não edita `_caregiver.scss` (estilo novo vai em arquivo novo) e C1 não edita página nem componente. Mudança de texto dentro de página é de B.
- C2, depois de B integrado: varredura final do glossário nas páginas que B não tocou, remoção de estilo morto (botão Dei, marcas antigas do calendário), termos novos no `check-core`, pares novos no `check:a11y`, revisão geral do ponto 14 e atualização dos documentos.

## Decisões do PM que pedem confirmação do líder

1. **Semente da Rede (ponto 11).** 199 de 213 pedidos e 117 de 124 avaliações são de cuidadores do Livre. Proposta: redistribuir o sorteio entre 9 pagantes que não são personas, mantendo totais e somas. Alternativas custam bem mais.
2. **Selo (ponto 6).** O corte do líder é a zona de excelência que já existe: o selo substitui "Em destaque" no cuidador, aparece em 7 de 14 e é calculado na hora, junto com a nota.
3. **Queda para o Livre com pedido em andamento (ponto 11).** Pedido sem resposta é cancelado; pedido aceito fica para a equipe; avaliação pendente se perde. A migração aplica o mesmo aos dados antigos.
4. **Tipos da Agenda (ponto 12).** 12 opções para os pagantes e 2 para o Livre; "Consulta" e "Outro" antigos viram "Consulta ou compromisso"; "Psicologia" antiga vira "Terapia"; "Psicologia" da rede e "Terapia" convivem.
5. **Nome e vagas dos encontros (pontos 8 e 9).** Título fixo "Terapia em grupo" com nome composto por função única; `capacity` deixa de existir na capacitação; quem estava em fila de capacitação é inscrito pela migração sem recálculo de cota.

Também pedem uma palavra do líder: a leitura do ponto 5 (avaliação do serviço da rede); o texto do selo para empresas (ponto 6); a ação "Desfazer" do aviso rápido (ponto 2); a opção pré-escolhida no tipo de compromisso (ponto 12).
