# Rodada de 27/11/2026: pedido do dono e decisões do líder

Este documento é a fonte da rodada. PM, UX/UI, DEV e QA leem primeiro aqui. O que está em "Pedido do dono" é literal e
não se discute; o que está em "Decisões do líder" resolve as ambiguidades para ninguém parar o trabalho.

## Pedido do dono (literal)

1. Usar nomes reais fornecidos de psicólogos como exemplos no mock (JESSICA ROSA, ISABELLE RAMOS, JOAO EDUARDO, MARINA GOMES, MARIA JOSE, GUSTAVO MEDEIROS, LUZIA LUZDALMA) disponíveis para agendamento e para toda e qualquer terapia em grupo ou individual. Capacitação pode ser qualquer profissional, incluindo convidados.
2. Trocar o "Dei" do remédio. Isso não é muito formal, troque por um checkbox.
3. Melhore os modais de tela que estão com UI horrível. Não tem nada de UX e nada de organização.
4. Melhore o UI da marcação de consulta para ficar mais agradável.
5. Melhore a avaliação para coleta.
6. Coloque uma tag de "Profissional bem avaliado" nos melhores parceiros de serviço da Nexus.
7. Faça uma revisão na linguagem do sistema para que tenha uma UX formal, mantendo a identidade simples e funcional de fácil acesso. Revise também o contraste dos textos.
8. Terapia em grupo não possui um tema, é apenas uma roda de terapia. Não coloque rótulo de tema.
9. Capacitação não tem limite de vagas.
10. Inclua um chatbot de ajuda emergencial disponível para todos os planos com o ChatGPT.
11. Não posso ter acesso a "Rede" com um plano do tipo "Livre".
12. Não faz sentido ter o campo "Tipo", apenas diferencie os ícones por si só. Quero um para cada tipo de serviço da rede, um para consultas livres marcadas e um para terapia, para facilitar o uso do cliente. E dia e hora devem ser um select só.
13. O texto de erro está horrível.
14. Por fim, revise toda a interface e toda a usabilidade. Todos os pontos devem passar por um PM, UX/UI, DEV e QA. Baseie-se em sistemas com usabilidade para todo tipo de pessoa. Pode usar biblioteca de animações e de componentes prontos para melhorar a UI.

## Decisões do líder

- **Escopo**: o aplicativo do cuidador (`/cuidador`, `src/app/features/caregiver-app`) e a entrada (`/login`). A visão da equipe (`/app`) só muda onde a regra obriga (formulário de atividade, por exemplo).
- **1 (psicólogos)**: os 7 já estão na semente (`core/seed/refs.ts`), sem "Dr./Dra.", com CRP fictício. Falta garantir: todos os 7 com horários para conversa individual (já há a agenda recorrente, `SessionBookingService.ensureOpenAvailability`) e as terapias em grupo da semente distribuídas entre os 7 (hoje só 4 conduzem). Terapia em grupo e conversa individual: sempre um dos 7. Capacitação: qualquer profissional (equipe, rede ou convidado).
- **2 ("Dei")**: sai o botão "Dei"; entra uma caixa de marcação por dose (alvo de 48 px, rótulo visível "Administrado" ao lado da hora, estado marcado com o visto e "Administrado às 07:37"). Desmarcar desfaz (o "Desfazer" some). O anel de progresso e o aviso rápido continuam.
- **8 (terapia sem tema)**: a terapia em grupo não tem tema nem rótulo de tema em lugar nenhum (cuidador e equipe). O nome dela é "Terapia em grupo" e o que distingue uma turma é quem conduz e o dia e a hora ("Terapia em grupo com Marina Gomes", "quartas às 16:00"). No modelo, `theme` passa a existir só na capacitação; a semente e a migração tiram o tema das terapias e trocam os títulos temáticos.
- **9 (capacitação sem vagas)**: capacitação não tem vagas, lotação nem lista de espera. Some "vagas" e "Lista de espera" dos cartões e do detalhe da capacitação; o formulário da equipe não pede vagas na capacitação; a G10 da semente deixa de ser "lotada". A terapia em grupo CONTINUA com vagas (turma pequena) e lista de espera.
- **10 (chatbot)**: "Assistente de ajuda" disponível para todos os planos, inclusive sem sessão aberta (junto de Ajuda agora). O site é estático e público: uma chave da API do ChatGPT não pode ficar no navegador. No protótipo as respostas são de demonstração (roteiro local, sem rede), atrás de uma interface (`HelpAssistantProvider`) pronta para um servidor chamar o ChatGPT depois. A tela diz isso com todas as letras ("No protótipo, as respostas são de demonstração. No produto, o assistente usa o ChatGPT."). Regras de segurança: SAMU 192 e CVV 188 sempre visíveis no topo da conversa; palavras de risco (não consigo respirar, desmaiou, quero morrer, me machucar, etc.) levam direto ao número certo, sem tentar aconselhar; o assistente não dá orientação de remédio nem de dose, não promete resultado, não substitui a equipe; nada do que a pessoa escreve é guardado depois de fechar a conversa.
- **11 (Livre sem Rede)**: no plano Livre a aba Rede não existe (a navegação fica com 4 itens), nenhuma rota de `/cuidador/rede` abre (redireciona para Hoje) e nenhum texto, convite, atalho, pergunta frequente ou passo do guia fala de Rede para o Livre. Na semente, cuidador do Livre não tem pedido de serviço. A regra de exibição continua: o app não anuncia o que o plano não inclui. Isso revoga a decisão antiga "no Livre também se pede serviço".
- **12 (compromisso da Agenda)**: sai o campo "Tipo" (rótulo e seletor de texto). A pessoa escolhe um ícone com o nome embaixo: um para cada tipo de serviço da rede credenciada (as categorias de prestador que existem no núcleo), um para "Consulta ou compromisso" (livre) e um para "Terapia". O ícone é o que distingue o compromisso na lista, no calendário e em Hoje. Dia e hora viram UM campo só ("Quando", data e hora juntas). Para o Livre, os ícones de serviço da rede não aparecem (regra 11).
- **6 ("Profissional bem avaliado")**: selo para prestador credenciado e ativo com média geral de 4,5 ou mais em pelo menos 5 avaliações (o PM confere com as regras RN-REDE de exibição de nota e ajusta os números se alguma regra existente mandar outra coisa). Aparece na busca da Rede, na página do prestador e na comparação. Texto e ícone, nunca só cor.
- **7 (linguagem formal)**: tratamento por "você", frases completas, sem gíria nem diminutivo, verbos no imperativo cortês nos botões ("Marcar conversa", "Salvar"), "a Nexus" ou "nossa equipe" no lugar de "a gente", "Fale conosco" no lugar de "Como falar com a gente". Continua simples: frases curtas, sem jargão clínico nem juridiquês. O UX escreve um glossário de trocas (de, para) que o DEV aplica em todo o app do cuidador. Continuam proibidos: travessão, ponto de exclamação, emoji, e as palavras do `scripts/check-core.mjs`.
- **7 (contraste)**: revisar texto secundário, legendas, placeholders, texto sobre tintas de seção e estados desabilitados; meta WCAG 2.2 AA (4,5:1 texto normal, 3:1 texto grande e contorno de controle), com folga para o público 50+: texto de leitura a partir de 7:1 quando der. `pnpm run check:a11y` tem de continuar passando e ganhar os pares novos.
- **13 (erro)**: mensagem de erro de campo e de resumo com ícone, texto que diz o problema e como resolver, cor de erro com contraste, sem caixa alta e sem código técnico.
- **14 (bibliotecas)**: liberadas pelo dono, mas só entram se pagarem o custo (peso, acessibilidade, zero requisição externa em tempo de execução, fontes e ícones locais). O padrão é melhorar o kit próprio (`features/caregiver-app/ui`).
- **O que não muda**: paleta azul e dourado, layout geral, tabela de planos (docs/20), cotas, valores, privacidade, regra de nunca anunciar o que o plano não inclui, alvo de toque de 48 px, sem requisição externa.

## Restrições de trabalho

- Textos de interface em pt-BR; identificadores em inglês; sem travessão, sem "!" e sem emoji (rodar `node scripts/check-core.mjs`).
- PC com pouca RAM: nunca rodar servidor (`ng serve`) dentro de agente; suíte inteira (`node node_modules/@angular/cli/bin/ng.js test --watch=false`) no máximo 3 vezes por agente; no meio do caminho usar `--include=<spec>`.
- Sem commit e sem push dentro de agente: o líder integra.
- Arquivos em CRLF continuam em CRLF.

## Respostas do líder ao PM (27/11/2026)

1. **Semente da Rede**: aprovado redistribuir os pedidos e as avaliações entre os 9 pagantes que não são personas, mantendo totais, somas e médias. Persona do Livre fica sem pedido.
2. **Selo**: o corte sobe para **média de 4,7 ou mais em pelo menos 10 avaliações** (4 dos 14 da busca), porque "melhores" não pode ser metade da lista. No cuidador o selo substitui "Em destaque". Pessoa física leva "Profissional bem avaliado"; empresa (clínica, farmácia) leva "Parceiro bem avaliado". A zona de excelência da equipe (RN-ARP-06) não muda.
3. **Queda para o Livre com pedido em andamento**: aprovado (pedido sem resposta é cancelado com motivo; pedido aceito fica com a equipe; avaliação pendente deixa de ser pedida). A regra vale no núcleo, não só na tela.
4. **Tipos da Agenda**: aprovado, com um ajuste: a categoria "Psicologia" da rede NÃO entra na escolha de ícones (o ícone "Terapia" cobre). Ficam as demais categorias da rede, "Consulta ou compromisso" e "Terapia". "Consulta ou compromisso" vem pré-escolhido.
5. **Nome e vagas dos encontros**: aprovado como proposto.
6. **Ponto 5**: é a avaliação do serviço da rede (RN-ARP-02).
7. **Ponto 2**: desmarcar a caixa desfaz; o aviso rápido continua com a ação "Desfazer"; o link "Desfazer" da linha sai.
8. **Nome de quem atende nos horários**: nome completo ("João Eduardo", "Maria José"), nunca só o primeiro nome.
9. `wellbeing-view.service.ts:200` (mensagem crua de exceção na tela): corrigir no lote B, com mensagem padrão do ponto 13.

## Respostas do líder ao UX (27/11/2026)

1. **Ícones novos**: aprovado trazer `pill-bottle`, `calendar-clock` e `message-circle-question` (Lucide, mesmo traço) para o sprite local. Farmácia usa `pill-bottle`.
2. **"Home care"** vira "Atendimento domiciliar".
3. **Selo em empresa**: "Parceiro bem avaliado" (clínica, farmácia, atendimento domiciliar); pessoa física, "Profissional bem avaliado". Corte: média de 4,7 ou mais em pelo menos 10 avaliações.
4. **Resumo de erros**: volta a listar os erros com link para o campo (AC-R27-160).
5. **Assistente**: respostas neutras, sem citar psicólogo, terapia em grupo nem Rede (ele não lê o plano).
6. **"Aguardando a sua avaliação"** substitui "Precisa da sua avaliação".
7. **Bibliotecas**: nenhuma entra nesta rodada (recomendação do UX aceita): o kit próprio e o `<dialog>` nativo resolvem.
8. **Ordem**: lote B (kit e telas) depois do A; lote C (linguagem e contraste, C1 e C2 juntos) depois do B, um agente por vez.
