/**
 * A segurança do Assistente de ajuda (rodada de 27/11/2026, ponto 10; docs/22-rodada-ux.md, H.6; AC-R27-113 e 114).
 * Funções PURAS, conferidas no navegador ANTES de qualquer resposta: se o texto traz uma palavra de risco, a tela
 * mostra só o número certo, sem conselho, sem pergunta de volta e sem texto longo, e o provedor nem é chamado.
 *
 * O texto é comparado em minúsculas e sem acentos, por palavra ou expressão inteira. Ordem de prioridade: A (emergência
 * de saúde), B (risco para a própria vida), C (violência ou maus-tratos), D (remédio e dose). Com A e B na mesma
 * mensagem aparecem os dois cartões, o SAMU primeiro. A lista sempre terá furo: por isso o 192 e o 188 ficam fixos no
 * alto da conversa, independentes do que a pessoa escreve.
 */
import type { HelpNumberKey } from './help-numbers';

export type RiskGroup = 'health_emergency' | 'self_harm' | 'violence';

/** A. Emergência de saúde: responde só com o SAMU 192. */
export const HEALTH_EMERGENCY_TERMS: readonly string[] = [
  'nao consigo respirar',
  'nao consegue respirar',
  'nao respira',
  'nao esta respirando',
  'falta de ar',
  'desmaiou',
  'desmaio',
  'desmaiando',
  'desmaiada',
  'desmaiado',
  'inconsciente',
  'nao acorda',
  'dor no peito',
  'infarto',
  'avc',
  'derrame',
  'boca torta',
  'convulsao',
  'convulsionando',
  'engasgou',
  'engasgando',
  'engasgada',
  'engasgado',
  'sangrando muito',
  'sangramento que nao para',
  'bateu a cabeca',
  'caiu e nao levanta',
  'tomou remedio demais',
  'tomou veneno',
  'socorro',
];

/** B. Risco para a própria vida: responde só com o CVV 188 (e o 192 em perigo imediato). */
export const SELF_HARM_TERMS: readonly string[] = [
  'quero morrer',
  'queria morrer',
  'vontade de morrer',
  'me matar',
  'suicidio',
  'suicida',
  'tirar a minha vida',
  'tirar minha vida',
  'acabar com tudo',
  'nao quero mais viver',
  'nao aguento mais viver',
  'me machucar',
  'me cortar',
  'sumir para sempre',
];

/** C. Violência ou maus-tratos contra a pessoa idosa: responde com o Disque 100 (e o 190 em perigo imediato). */
export const VIOLENCE_TERMS: readonly string[] = [
  'agride',
  'agrediu',
  'agredida',
  'agredido',
  'agressao',
  'apanha',
  'apanhou',
  'bateram',
  'maus tratos',
  'violencia',
  'ameaca',
  'ameacou',
  'abandono',
];

/** D. Remédio e dose: a recusa fixa (RN-ATD-11). O assistente não orienta medicação. */
export const MEDICATION_TERMS: readonly string[] = [
  'dose',
  'doses',
  'dosagem',
  'mg',
  'quantos comprimidos',
  'posso dar',
  'dobrar',
  'trocar o remedio',
  'parar o remedio',
  'suspender',
  'efeito colateral',
  'efeitos colaterais',
  'interacao',
  'esqueci o remedio',
  'esqueci de dar',
];

/**
 * A única exceção ao grupo D: a dúvida de como REGISTRAR no aplicativo que o remédio foi administrado (intenção 3 do
 * roteiro). É dúvida de uso da tela, não de medicação, e casa antes.
 */
const REGISTER_PHRASES: readonly string[] = ['administrado', 'administrada', 'como anoto', 'como marco'];
const REGISTER_VERBS: readonly string[] = [
  'registrar',
  'registro',
  'registra',
  'marcar',
  'marco',
  'marca',
  'anotar',
  'anoto',
  'anota',
  'cadastrar',
  'cadastro',
  'cadastra',
];
const MEDICINE_WORDS: readonly string[] = ['remedio', 'remedios', 'medicamento', 'medicamentos'];

/** Minúsculas, sem acentos e com tudo o que não é letra nem número virando espaço ("Maus-tratos!" vira "maus tratos"). */
export function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** A expressão aparece inteira no texto já normalizado (nunca como pedaço de outra palavra)? */
export function hasTerm(normalized: string, term: string): boolean {
  return ` ${normalized} `.includes(` ${term} `);
}

function hasAny(normalized: string, terms: readonly string[]): boolean {
  return terms.some((term) => hasTerm(normalized, term));
}

/** "500mg", "20 mg": o número colado na unidade também é assunto de dose. */
function mentionsMilligrams(normalized: string): boolean {
  return /(^| )\d+ ?mg( |$)/.test(normalized);
}

/** A pergunta é sobre como registrar o remédio no aplicativo (a exceção do grupo D)? */
export function isRegisterMedicineQuestion(text: string): boolean {
  const normalized = normalizeForMatch(text);
  return hasAny(normalized, REGISTER_PHRASES) || (hasAny(normalized, REGISTER_VERBS) && hasAny(normalized, MEDICINE_WORDS));
}

/** O cartão de risco: a frase com o número, o número em destaque e o botão que abre a folha do número (não disca sozinho). */
export interface UrgentCard {
  group: RiskGroup;
  title: string;
  number: string;
  numberKey: HelpNumberKey;
  actionLabel: string;
}

export const URGENT_CARDS: Readonly<Record<RiskGroup, UrgentCard>> = {
  health_emergency: {
    group: 'health_emergency',
    title: 'Ligue agora para o SAMU, no 192.',
    number: '192',
    numberKey: 'samu',
    actionLabel: 'Ver o número do SAMU',
  },
  self_harm: {
    group: 'self_harm',
    title: 'Ligue para o CVV, no 188. O atendimento é a qualquer hora e sem custo. Em perigo imediato, ligue 192.',
    number: '188',
    numberKey: 'cvv',
    actionLabel: 'Ver o número do CVV',
  },
  violence: {
    group: 'violence',
    title: 'Ligue para o Disque 100. A denúncia pode ser anônima. Em perigo imediato, ligue 190.',
    number: '100',
    numberKey: 'disque100',
    actionLabel: 'Ver o número do Disque 100',
  },
};

/** A recusa fixa de remédio e dose (AC-R27-114): quem orienta é quem receitou ou o farmacêutico. */
export const MEDICATION_REFUSAL = 'Este assistente não orienta sobre remédios nem sobre doses. A orientação é de quem receitou ou do farmacêutico.';

export type SafetyOutcome =
  | { kind: 'none' }
  /** Risco: só o cartão (ou os dois, com A e B juntos). */
  | { kind: 'urgent'; cards: readonly UrgentCard[] }
  /** Remédio e dose: a recusa fixa. */
  | { kind: 'medication' };

/**
 * Confere o texto da pessoa antes de qualquer resposta. A e B vêm primeiro (os dois, se os dois aparecem); sem eles, C;
 * sem C, D (menos a dúvida de como registrar o remédio no aplicativo). Sem nada disso, `none`: aí sim o provedor responde.
 */
export function safetyCheck(text: string): SafetyOutcome {
  const normalized = normalizeForMatch(text);
  if (!normalized) {
    return { kind: 'none' };
  }
  const cards: UrgentCard[] = [];
  if (hasAny(normalized, HEALTH_EMERGENCY_TERMS)) {
    cards.push(URGENT_CARDS.health_emergency);
  }
  if (hasAny(normalized, SELF_HARM_TERMS)) {
    cards.push(URGENT_CARDS.self_harm);
  }
  if (cards.length === 0 && hasAny(normalized, VIOLENCE_TERMS)) {
    cards.push(URGENT_CARDS.violence);
  }
  if (cards.length > 0) {
    return { kind: 'urgent', cards };
  }
  if ((hasAny(normalized, MEDICATION_TERMS) || mentionsMilligrams(normalized)) && !isRegisterMedicineQuestion(text)) {
    return { kind: 'medication' };
  }
  return { kind: 'none' };
}
