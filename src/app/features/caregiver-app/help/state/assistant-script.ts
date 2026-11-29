/**
 * O roteiro das respostas de demonstração do Assistente de ajuda (rodada de 27/11/2026, ponto 10; docs/22-rodada-ux.md,
 * H.7; AC-R27-114 a 116 e 120). Funções PURAS e texto fixo: nada aqui lê o relógio, o banco, a sessão nem a rede.
 *
 * Regras do texto: frases curtas, tom formal e simples, sem ponto de exclamação, sem emoji, sem promessa de resultado e
 * sem avaliar a saúde de ninguém; "a pessoa idosa" ou "a pessoa"; toda resposta termina com um caminho. O assistente não lê
 * o plano de quem pergunta, então NENHUMA resposta cita o que depende de plano (conversa com psicólogo, terapia em grupo,
 * rede credenciada, Cartão): quando o assunto é esse, a resposta aponta para a porta geral ("Cuidar de mim") ou para
 * "Fale conosco" (resposta 5 do líder ao UX; AC-R27-116 e 129).
 */
import { hasTerm, isRegisterMedicineQuestion, normalizeForMatch } from './assistant-safety';
import type { AssistantAction, AssistantReply, AssistantTurn } from './help-assistant';

const route = (label: string, path: string): AssistantAction => ({ label, target: { kind: 'route', path } });

const CONTACT: AssistantAction = { label: 'Fale conosco', target: { kind: 'contact' } };
const HELP_NOW = route('Ver Ajuda agora', '/cuidador/ajuda-agora');
const SAMU: AssistantAction = { label: 'Ver o número do SAMU', target: { kind: 'number', key: 'samu' } };

/** A intenção 1: a apresentação, mostrada ao abrir a conversa. */
export const ASSISTANT_INTRODUCTION: AssistantReply = {
  intent: 'introduction',
  paragraphs: [
    'Olá. Sou um assistente automático. Respondo a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado.',
    'Não substituo a equipe da Nexus nem um atendimento de saúde. Em emergência, ligue 192.',
  ],
  actions: [],
  suggestions: ['Sinto muito cansaço', 'Registrar um remédio', 'Adicionar um compromisso', 'Falar com a Nexus'],
};

/** Uma intenção do roteiro: as palavras de disparo (minúsculas e sem acento) e a resposta. */
export interface ScriptIntent {
  id: string;
  /** Expressões inteiras que disparam a intenção, já sem acento e em minúsculas. */
  triggers: readonly string[];
  /** Um teste próprio, quando a lista de expressões não basta. */
  matches?: (text: string) => boolean;
  reply: Omit<AssistantReply, 'intent'>;
}

/**
 * As intenções 2 a 16 e o agradecimento, na ORDEM em que são conferidas (a primeira que casa responde). A ordem resolve
 * os encontros de palavras: "prevenir queda" casa com "casa mais segura" antes de "queda"; "registrar um remédio" casa
 * antes de qualquer outra coisa.
 */
export const SCRIPT_INTENTS: readonly ScriptIntent[] = [
  {
    id: 'register_medicine',
    triggers: [],
    matches: isRegisterMedicineQuestion,
    reply: {
      paragraphs: [
        'Em Hoje, marque a caixa Administrado ao lado do remédio. Se marcou por engano, desmarque a caixa.',
        'Para cadastrar um remédio novo, abra Rotina e toque na aba Remédios.',
      ],
      actions: [route('Abrir Hoje', '/cuidador/hoje'), route('Abrir Remédios', '/cuidador/rotina/remedios')],
      suggestions: [],
    },
  },
  {
    id: 'emergency_ready',
    triggers: ['emergencia', 'o que deixar pronto', 'documentos', 'lista de remedios'],
    reply: {
      paragraphs: [
        'Em emergência de saúde, ligue 192.',
        'Deixe em um local de fácil acesso a lista de remédios, os documentos e o cartão do SUS. Guarde também os telefones da família e dos médicos.',
      ],
      actions: [HELP_NOW, route('Abrir Começando a cuidar', '/cuidador/mais/guia')],
      suggestions: [],
    },
  },
  {
    id: 'safe_home',
    triggers: ['casa segura', 'casa mais segura', 'deixar a casa', 'tapete', 'tapetes', 'barra de apoio', 'barras de apoio', 'prevenir queda', 'prevenir quedas', 'evitar queda', 'evitar quedas'],
    reply: {
      paragraphs: [
        'Pequenas mudanças ajudam a evitar quedas: retirar tapetes soltos, deixar uma luz acesa à noite e usar barras de apoio.',
        'O passo a passo está em Começando a cuidar.',
      ],
      actions: [route('Abrir Começando a cuidar', '/cuidador/mais/guia')],
      suggestions: [],
    },
  },
  {
    id: 'fall',
    triggers: ['caiu', 'queda', 'quedas', 'tombo', 'escorregou'],
    reply: {
      paragraphs: [
        'Se a pessoa bateu a cabeça, sente dor forte, não consegue se mexer, está confusa ou sangra, ligue 192.',
        'Este assistente não avalia a situação. Se ela está bem, avise o médico que a acompanha sobre a queda.',
      ],
      actions: [SAMU, HELP_NOW],
      suggestions: ['Deixar a casa mais segura'],
    },
  },
  {
    id: 'tired',
    triggers: ['cansaco', 'cansado', 'cansada', 'exausto', 'exausta', 'esgotado', 'esgotada', 'sobrecarga', 'nao dou conta', 'sem dormir'],
    reply: {
      paragraphs: [
        'É comum quem cuida sentir cansaço, irritação ou tristeza em alguns dias. Isso não significa que você esteja fazendo algo errado.',
        'Em Cuidar de mim, você encontra o que está disponível para você. Se desejar conversar, fale com a nossa equipe.',
      ],
      actions: [route('Abrir Cuidar de mim', '/cuidador/cuidar-de-mim'), CONTACT],
      suggestions: ['Dividir o cuidado com a família'],
    },
  },
  {
    id: 'talk_to_someone',
    triggers: ['psicologo', 'psicologa', 'terapia', 'conversar com alguem', 'desabafar'],
    reply: {
      paragraphs: [
        'Em Cuidar de mim, você encontra as formas de cuidado disponíveis para você. Se desejar conversar sobre como você está, fale com a nossa equipe.',
        'Se estiver muito difícil agora, o CVV atende pelo 188.',
      ],
      actions: [route('Abrir Cuidar de mim', '/cuidador/cuidar-de-mim'), CONTACT],
      suggestions: [],
    },
  },
  {
    id: 'meetings',
    triggers: ['encontro', 'encontros', 'capacitacao', 'capacitacoes', 'curso', 'cursos', 'aprender a cuidar'],
    reply: {
      paragraphs: ['Em Cuidar de mim, toque em Encontros para ver a programação, com o dia, o horário e quem conduz cada encontro.'],
      actions: [route('Abrir Encontros', '/cuidador/cuidar-de-mim/grupos')],
      suggestions: [],
    },
  },
  {
    id: 'professionals',
    triggers: ['fisioterapeuta', 'enfermeira', 'enfermeiro', 'cuidador', 'cuidadora', 'profissional', 'profissionais', 'servico em casa'],
    reply: {
      paragraphs: [
        'A Unidade Básica de Saúde do seu bairro acompanha a saúde da pessoa idosa. O CRAS orienta sobre direitos e benefícios.',
        'Para indicações, fale com a nossa equipe.',
      ],
      actions: [CONTACT],
      suggestions: [],
    },
  },
  {
    id: 'appointment',
    triggers: ['compromisso', 'compromissos', 'consulta', 'consultas', 'exame', 'exames', 'agenda', 'lembrete', 'remarcar'],
    reply: {
      paragraphs: [
        'Em Rotina, na Agenda, toque em Adicionar compromisso, escolha o ícone do compromisso e informe quando será.',
        'Com o lembrete ligado, a Nexus avisa você um dia antes e uma hora antes.',
      ],
      actions: [route('Abrir a Agenda', '/cuidador/rotina/agenda')],
      suggestions: [],
    },
  },
  {
    id: 'contact',
    triggers: ['falar com a equipe', 'falar com a nexus', 'atendente', 'pessoa de verdade', 'telefone', 'whatsapp', 'contato', 'reclamacao'],
    reply: {
      paragraphs: [
        'A nossa equipe atende por telefone, WhatsApp, mensagem no aplicativo e e-mail.',
        'Por telefone, o atendimento é imediato em horário comercial, de segunda a sexta, das 8h às 18h.',
      ],
      actions: [CONTACT],
      suggestions: [],
    },
  },
  {
    id: 'privacy',
    triggers: ['meus dados', 'privacidade', 'apagar meus dados', 'quem ve', 'autorizacao', 'autorizacoes'],
    reply: {
      paragraphs: [
        'Você decide o que a Nexus pode fazer com os seus dados. Em Privacidade e meus dados, você revê as autorizações e pode solicitar uma cópia ou a eliminação.',
        'Esta conversa não fica guardada.',
      ],
      actions: [route('Abrir Privacidade e meus dados', '/cuidador/mais/privacidade')],
      suggestions: [],
    },
  },
  {
    id: 'plan',
    triggers: ['plano', 'planos', 'preco', 'quanto custa', 'mensalidade', 'mudar de plano'],
    reply: {
      paragraphs: ['Em Mais, toque em Meu plano. Ali estão o seu plano e o que ele inclui.'],
      actions: [route('Abrir Meu plano', '/cuidador/mais/plano')],
      suggestions: [],
    },
  },
  {
    id: 'text_size',
    triggers: ['letra', 'letras', 'fonte', 'aumentar', 'nao enxergo', 'pequeno', 'pequena'],
    reply: {
      paragraphs: ['Em Mais, no painel Tamanho da letra, escolha Grande ou Bem grande. A mudança vale imediatamente, em todo o aplicativo.'],
      actions: [route('Abrir Mais', '/cuidador/mais')],
      suggestions: [],
    },
  },
  {
    id: 'family',
    triggers: ['familia', 'irmao', 'irma', 'irmaos', 'filho', 'filha', 'filhos', 'dividir', 'compartilhar', 'ninguem ajuda'],
    reply: {
      paragraphs: [
        'Em Família, você escolhe o que compartilhar da rotina e copia um texto para enviar a quem ajuda você.',
        'Nada é enviado sem a sua autorização.',
      ],
      actions: [route('Abrir Família', '/cuidador/mais/familia')],
      suggestions: [],
    },
  },
  {
    id: 'health_question',
    triggers: ['febre', 'pressao', 'dor', 'dores', 'sintoma', 'sintomas', 'glicose', 'ferida', 'feridas', 'nao come', 'nao dorme'],
    reply: {
      paragraphs: [
        'Este assistente não é atendimento de saúde. Procure o médico que acompanha a pessoa ou a Unidade Básica de Saúde do seu bairro.',
        'Em emergência, ligue 192.',
      ],
      actions: [HELP_NOW],
      suggestions: [],
    },
  },
  {
    id: 'thanks',
    triggers: ['obrigado', 'obrigada', 'valeu', 'tchau'],
    reply: {
      paragraphs: ['Fico à disposição. Se precisar, a nossa equipe também pode ajudar.'],
      actions: [CONTACT],
      suggestions: [],
    },
  },
];

/** Não soube responder: sugere caminhos e oferece a equipe (AC-R27-115). */
export const UNKNOWN_REPLY: AssistantReply = {
  intent: 'unknown',
  paragraphs: [
    'Não encontrei uma resposta para esta dúvida. Tente escrever com outras palavras ou escolha uma das opções.',
    'Se preferir, fale com a nossa equipe.',
  ],
  actions: [CONTACT],
  suggestions: ['Registrar um remédio', 'Adicionar um compromisso', 'Onde vejo o meu plano'],
};

/** Segunda vez seguida sem saber: a equipe responde. */
export const UNKNOWN_TWICE_REPLY: AssistantReply = {
  intent: 'unknown',
  paragraphs: ['Não consegui ajudar com esta dúvida. A nossa equipe pode responder.'],
  actions: [CONTACT, route('Ver as perguntas frequentes', '/cuidador/mais/guia/perguntas')],
  suggestions: [],
};

/** A intenção do roteiro que o texto dispara, ou `null`. */
export function matchIntent(text: string): ScriptIntent | null {
  const normalized = normalizeForMatch(text);
  if (!normalized) {
    return null;
  }
  return SCRIPT_INTENTS.find((intent) => intent.matches?.(text) || intent.triggers.some((term) => hasTerm(normalized, term))) ?? null;
}

/**
 * A resposta de demonstração para um texto. `history` são as falas da conversa ABERTA: serve só para saber se a
 * resposta anterior também foi "não encontrei" (a segunda vez seguida oferece a equipe e as perguntas frequentes).
 */
export function demoReply(text: string, history: readonly AssistantTurn[] = []): AssistantReply {
  const intent = matchIntent(text);
  if (intent) {
    return { intent: intent.id, ...intent.reply };
  }
  const lastAnswer = [...history].reverse().find((turn) => turn.role === 'assistant');
  return lastAnswer?.text === UNKNOWN_REPLY.intent ? UNKNOWN_TWICE_REPLY : UNKNOWN_REPLY;
}
