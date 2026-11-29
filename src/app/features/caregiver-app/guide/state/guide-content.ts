/**
 * Conteúdo fixo do Guia do aplicativo do cuidador: "Começando a cuidar" (os passos de quem acabou de virar cuidador) e
 * "Perguntas frequentes". Fica DENTRO do aplicativo (não depende de rede nem de cadastro da equipe), para a pessoa voltar
 * quando quiser. Linguagem simples, sem jargão, sem prometer resultado e sem substituir orientação de profissional de
 * saúde (RN-ETICA-05). Nenhuma pergunta anuncia o que o plano não inclui (docs/20, regra de exibição 1): as respostas
 * de recurso de plano levam `requires` e só aparecem para quem tem o recurso.
 */
import { CaregiverFeature } from '../../../../core/rules/plan-features';
import { IconName } from '../../../../shared/ui/display/icon.component';

export interface GuideLink {
  label: string;
  path: string;
}

/** As duas fases do começo: o que resolver logo e o que organizar com calma. */
export type GuidePhase = 'first_days' | 'first_weeks';

export interface GuideStep {
  id: string;
  phase: GuidePhase;
  icon: IconName;
  title: string;
  /** Por que importa, em uma frase. */
  why: string;
  /** Como fazer, em passos curtos. */
  todo: readonly string[];
  link?: GuideLink;
  /**
   * O que só existe para quem tem o recurso (docs/20, regra de exibição 1): as linhas entram no fim de `todo` e o link
   * vira o do passo. Quem não tem o recurso não vê linha, link nem aviso (o total de passos não muda). Use `guideStepFor`.
   */
  extra?: { requires: CaregiverFeature; todo: readonly string[]; link?: GuideLink };
}

/** O passo como esta pessoa o vê: com as linhas e o link do recurso que o plano dela inclui, ou sem eles. Função pura. */
export function guideStepFor(step: GuideStep, canUse: (feature: CaregiverFeature) => boolean): GuideStep {
  const { extra, ...base } = step;
  if (!extra || !canUse(extra.requires)) {
    return base;
  }
  const link = extra.link ?? base.link;
  return { ...base, todo: [...base.todo, ...extra.todo], ...(link ? { link } : {}) };
}

export const GUIDE_PHASE_TITLES: Readonly<Record<GuidePhase, string>> = {
  first_days: 'Nos primeiros dias',
  first_weeks: 'Nas primeiras semanas',
};

export const GUIDE_STEPS: readonly GuideStep[] = [
  {
    id: 'breathe',
    phase: 'first_days',
    icon: 'heart',
    title: 'Respire: ninguém sabe tudo no começo',
    why: 'Cuidar se aprende aos poucos. Escolha uma coisa por dia.',
    todo: [
      'Anote o que mais preocupa você agora, para tirar da cabeça.',
      'Comece pelo que não pode esperar: remédios e consultas.',
      'Aceite ajuda quando alguém oferecer.',
    ],
    link: { label: 'Ver Cuidar de mim', path: '/cuidador/cuidar-de-mim' },
  },
  {
    id: 'health_info',
    phase: 'first_days',
    icon: 'clipboard-list',
    title: 'Junte as informações de saúde',
    why: 'Com tudo em um lugar só, você responde rápido na consulta e na emergência.',
    todo: [
      'Nome e telefone dos médicos que acompanham a pessoa.',
      'Condições de saúde e alergias.',
      'Cartão do SUS, documento com foto e a carteirinha do convênio, se houver.',
      'Receitas e exames recentes, juntos em uma pasta.',
    ],
    link: { label: 'Abrir Meu perfil', path: '/cuidador/mais/perfil' },
  },
  {
    id: 'medicines',
    phase: 'first_days',
    icon: 'pill',
    title: 'Organize os remédios',
    why: 'Trocar horário ou dose é um dos erros mais comuns no cuidado em casa.',
    todo: [
      'Faça a lista: nome, dose e horário de cada remédio.',
      'Confira a lista com o médico ou com o farmacêutico.',
      'Nunca mude a dose nem pare um remédio sem orientação.',
      'Guarde os remédios longe do calor, da umidade e do alcance de crianças.',
    ],
    link: { label: 'Cadastrar os remédios', path: '/cuidador/rotina/remedios' },
  },
  {
    id: 'emergency',
    phase: 'first_days',
    icon: 'phone-call',
    title: 'Saiba o que fazer numa emergência',
    why: 'Na hora do susto, ter o caminho pronto faz diferença.',
    todo: [
      'Emergência de saúde: ligue para o SAMU, no 192.',
      'Deixe a lista de remédios e os documentos fáceis de achar.',
      'Combine com alguém de confiança quem você avisa primeiro.',
    ],
    link: { label: 'Ver Ajuda agora', path: '/cuidador/ajuda-agora' },
  },
  {
    id: 'agenda',
    phase: 'first_weeks',
    icon: 'calendar-days',
    title: 'Monte a agenda',
    why: 'Consultas, exames e terapias em um só calendário, sem depender da memória.',
    todo: [
      'Anote cada consulta com dia, hora e endereço.',
      'Leve as suas dúvidas escritas para a consulta.',
      'Peça a receita nova antes de o remédio acabar.',
    ],
    link: { label: 'Abrir a Agenda', path: '/cuidador/rotina/agenda' },
  },
  {
    id: 'safe_home',
    phase: 'first_weeks',
    icon: 'house',
    title: 'Deixe a casa mais segura',
    why: 'Pequenas mudanças evitam quedas, que são comuns nessa fase da vida.',
    todo: [
      'Tire tapetes soltos e objetos do caminho.',
      'Deixe uma luz acesa à noite no caminho até o banheiro.',
      'Barras de apoio e piso antiderrapante no banheiro ajudam muito.',
      'Prefira calçados fechados, com sola que não escorrega.',
    ],
  },
  {
    id: 'share',
    phase: 'first_weeks',
    icon: 'users',
    title: 'Divida o cuidado',
    why: 'Ninguém dá conta sozinho por muito tempo.',
    todo: [
      'Converse com a família sobre quem pode ajudar, e em quê.',
      'Combine dias e tarefas, mesmo as pequenas.',
      'Compartilhe a rotina pelo aplicativo com quem ajuda você.',
    ],
    link: { label: 'Abrir Família', path: '/cuidador/mais/familia' },
  },
  {
    id: 'support_network',
    phase: 'first_weeks',
    icon: 'landmark',
    title: 'Conheça a rede de apoio',
    why: 'Existem serviços públicos e profissionais que ajudam quem cuida.',
    todo: [
      'A Unidade Básica de Saúde (UBS) do bairro acompanha a saúde da pessoa idosa.',
      'O CRAS do bairro orienta sobre direitos e benefícios sociais.',
    ],
    // A Rede da Nexus só entra para quem a tem (do Essencial em diante): no plano Livre o passo fica com a UBS e o CRAS (AC-R27-126).
    extra: {
      requires: 'network_search',
      todo: ['Na Rede da Nexus você encontra profissionais para serviços em casa.'],
      link: { label: 'Abrir a Rede', path: '/cuidador/rede' },
    },
  },
  {
    id: 'self_care',
    phase: 'first_weeks',
    icon: 'hand-heart',
    title: 'Cuide de você também',
    why: 'O seu descanso faz parte do cuidado.',
    todo: [
      'Reserve um tempo só seu, mesmo que seja curto.',
      'Durma e se alimente o melhor que puder.',
      'Se o cansaço pesar, fale com alguém. O CVV atende pelo 188, a qualquer hora, sem custo.',
    ],
    link: { label: 'Ver Como estou', path: '/cuidador/cuidar-de-mim/como-estou' },
  },
];

export interface FaqItem {
  id: string;
  question: string;
  /** Parágrafos da resposta. */
  answer: readonly string[];
  /** Itens em lista, depois dos parágrafos. */
  list?: readonly string[];
  link?: GuideLink;
  /** Só aparece para quem tem o recurso no plano (docs/20, regra de exibição 1). */
  requires?: CaregiverFeature;
}

export interface FaqTopic {
  id: string;
  title: string;
  /** O título para quem tem o recurso (o título comum nunca cita o que o plano não inclui). `visibleFaq` aplica. */
  titleWith?: { requires: CaregiverFeature; title: string };
  icon: IconName;
  items: readonly FaqItem[];
}

export const FAQ_TOPICS: readonly FaqTopic[] = [
  {
    id: 'app',
    title: 'Sobre o aplicativo',
    icon: 'circle-help',
    items: [
      {
        id: 'replace_doctor',
        question: 'O aplicativo substitui o médico ou a equipe de saúde?',
        answer: [
          'Não. Ele ajuda a organizar a rotina e a falar com a Nexus. Dúvidas sobre saúde, remédios e tratamento são com os profissionais que acompanham a pessoa.',
        ],
      },
      {
        id: 'privacy',
        question: 'Meus dados ficam guardados com segurança? Quem vê?',
        answer: [
          'Você decide o que autoriza. A equipe da Nexus vê só o que precisa para cuidar de você.',
          'Em Privacidade e meus dados você revê as autorizações e pode pedir uma cópia ou a eliminação dos seus dados.',
        ],
        link: { label: 'Abrir Privacidade e meus dados', path: '/cuidador/mais/privacidade' },
      },
      {
        id: 'text_size',
        question: 'Como deixo a letra maior?',
        answer: ['Em Mais, no painel Tamanho da letra, escolha Grande ou Bem grande. Vale na hora, no aplicativo inteiro.'],
        link: { label: 'Abrir Mais', path: '/cuidador/mais' },
      },
      {
        id: 'cost',
        question: 'Quanto custa usar?',
        answer: ['O plano Livre não tem custo. Em Meu plano você vê o seu plano e tudo o que ele inclui.'],
        link: { label: 'Abrir Meu plano', path: '/cuidador/mais/plano' },
      },
      {
        // Rodada de 27/11/2026, ponto 10: vale para todos os planos (sem `requires`).
        id: 'assistant',
        question: 'O que é o Assistente de ajuda?',
        answer: [
          'É um assistente automático que responde a dúvidas simples sobre o aplicativo e sobre a rotina de cuidado. Ele não substitui a equipe da Nexus nem um atendimento de saúde.',
        ],
        link: { label: 'Abrir o assistente', path: '/cuidador/ajuda-agora/assistente' },
      },
    ],
  },
  {
    id: 'routine',
    title: 'Remédios e rotina',
    icon: 'pill',
    items: [
      {
        id: 'mark_given',
        question: 'Como registro que um remédio foi administrado?',
        answer: ['Em Hoje, marque a caixa Administrado ao lado do remédio. Se marcou por engano, desmarque a caixa.'],
        link: { label: 'Abrir Hoje', path: '/cuidador/hoje' },
      },
      {
        id: 'missed_dose',
        question: 'Esqueci de dar um remédio. O que eu faço?',
        answer: [
          'Não dobre a dose por conta própria. Cada remédio tem uma orientação diferente: ligue para o médico ou pergunte ao farmacêutico como seguir.',
        ],
      },
      {
        id: 'appointments',
        question: 'Posso anotar consultas e exames?',
        answer: ['Sim. Em Rotina, na Agenda, toque em Adicionar compromisso. Ele aparece em Hoje no dia certo.'],
        link: { label: 'Abrir a Agenda', path: '/cuidador/rotina/agenda' },
      },
      {
        id: 'family',
        question: 'Outra pessoa da família pode acompanhar a rotina?',
        answer: ['Sim. Em Família você compartilha a rotina com quem ajuda você.'],
        link: { label: 'Abrir Família', path: '/cuidador/mais/familia' },
      },
    ],
  },
  {
    id: 'you',
    title: 'Cuidar de você',
    icon: 'hand-heart',
    items: [
      {
        id: 'tired',
        question: 'Me sinto muito cansado(a). Isso é normal?',
        answer: [
          'É comum quem cuida se sentir cansado, irritado ou triste em alguns dias. Isso não quer dizer que você está fazendo algo errado.',
          'Em Como estou você conta como anda o seu cansaço, e a equipe da Nexus pode conversar com você.',
        ],
        link: { label: 'Abrir Como estou', path: '/cuidador/cuidar-de-mim/como-estou' },
      },
      {
        id: 'distress',
        question: 'Estou em sofrimento agora. Com quem falo?',
        answer: [
          'O CVV atende pelo telefone 188, a qualquer hora, sem custo. Se houver risco de vida, ligue para o SAMU, no 192.',
        ],
        link: { label: 'Abrir Ajuda agora', path: '/cuidador/ajuda-agora' },
      },
      {
        id: 'psychologist',
        question: 'Como converso com um psicólogo da Nexus?',
        answer: ['Em Cuidar de mim, toque em Conversar com um psicólogo e escolha um horário.'],
        link: { label: 'Conversar com um psicólogo', path: '/cuidador/cuidar-de-mim/atendimento' },
        requires: 'individual_session',
      },
      {
        id: 'group_therapy',
        question: 'O que é a terapia em grupo?',
        answer: [
          'Encontros com um psicólogo da Nexus e outras pessoas que também cuidam, em turma pequena, para conversar sobre o que vocês sentem.',
        ],
        link: { label: 'Ver os encontros', path: '/cuidador/cuidar-de-mim/grupos' },
        requires: 'group_therapy',
      },
      {
        id: 'training',
        question: 'O que são as capacitações?',
        answer: [
          'Encontros para aprender a cuidar com mais segurança, como primeiros socorros, banho no leito e prevenção de quedas, com a equipe e profissionais parceiros.',
        ],
        link: { label: 'Ver os encontros', path: '/cuidador/cuidar-de-mim/grupos' },
      },
    ],
  },
  {
    id: 'emergency',
    title: 'Emergências',
    icon: 'siren',
    items: [
      {
        id: 'when_samu',
        question: 'Quando devo ligar para o SAMU, no 192?',
        answer: ['Em situações como estas:'],
        list: [
          'desmaio ou dificuldade para acordar;',
          'falta de ar forte;',
          'dor forte no peito;',
          'boca torta, fraqueza de um lado do corpo ou fala enrolada de repente;',
          'queda com machucado sério ou dor forte para se mexer;',
          'sangramento que não para.',
        ],
        link: { label: 'Abrir Ajuda agora', path: '/cuidador/ajuda-agora' },
      },
      {
        id: 'ready',
        question: 'O que deixo pronto para uma emergência?',
        answer: ['Em um lugar fácil de achar:'],
        list: [
          'a lista de remédios atualizada;',
          'documentos e o cartão do SUS;',
          'telefones da família e dos médicos;',
          'condições de saúde e alergias anotadas.',
        ],
      },
      {
        id: 'violence',
        question: 'Suspeito de violência ou maus-tratos contra a pessoa idosa. O que eu faço?',
        answer: [
          'Ligue para o Disque 100. A denúncia pode ser anônima. Em perigo imediato, ligue para a Polícia Militar, no 190.',
        ],
      },
    ],
  },
  {
    id: 'nexus',
    // No plano Livre a Rede não existe: o título não a cita e a pergunta sobre pedir serviço não aparece (AC-R27-127).
    title: 'A Nexus',
    titleWith: { requires: 'request_service', title: 'A Nexus e a rede' },
    icon: 'handshake',
    items: [
      {
        id: 'contact',
        question: 'Como falo com a equipe da Nexus?',
        answer: ['Em Mais, toque em Falar com a Nexus: aplicativo, WhatsApp, telefone ou e-mail, com o prazo de resposta de cada um.'],
        link: { label: 'Falar com a Nexus', path: '/cuidador/mais/ajuda' },
      },
      {
        id: 'service',
        requires: 'request_service',
        question: 'Como peço um serviço da rede credenciada?',
        answer: ['Em Rede, procure pelo que você precisa, compare os profissionais e faça o pedido pelo próprio aplicativo.'],
        link: { label: 'Abrir a Rede', path: '/cuidador/rede' },
      },
    ],
  },
];

/** Tira acento e caixa, para a busca achar "remedio" em "Remédios". */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * As perguntas que a pessoa vê: só as do plano dela (`canUse`) e, com busca, só as que têm todas as palavras na
 * pergunta ou na resposta. Tópico sem pergunta some. Função pura.
 */
export function visibleFaq(topics: readonly FaqTopic[], canUse: (feature: CaregiverFeature) => boolean, query = ''): FaqTopic[] {
  const words = normalizeSearch(query).split(/\s+/).filter((w) => w.length > 0);
  return topics
    .map((topic) => ({
      ...topic,
      title: topic.titleWith && canUse(topic.titleWith.requires) ? topic.titleWith.title : topic.title,
      items: topic.items.filter((item) => {
        if (item.requires && !canUse(item.requires)) {
          return false;
        }
        if (words.length === 0) {
          return true;
        }
        const haystack = normalizeSearch([item.question, ...item.answer, ...(item.list ?? [])].join(' '));
        return words.every((w) => haystack.includes(w));
      }),
    }))
    .filter((topic) => topic.items.length > 0);
}
