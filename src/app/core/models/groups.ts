import { Audited, Cents, ID, ISODateTime } from './primitives';

/**
 * Os dois tipos de encontro (docs/20-regras-planos-v2.md, "Tipos de atividade"): capacitação (todos os cadastrados;
 * incluída conforme o plano, senão avulsa) e terapia em grupo (só Cuida e Sustenta). A Nexus não tem roda de conversa:
 * o antigo `open_circle` deixou de existir (migração v3, que apaga essas atividades e as inscrições delas).
 */
export type ActivityKind = 'training' | 'group_therapy';
/** `full` (lotada) só existe na terapia em grupo: a capacitação não tem vagas nem lista de espera (rodada de 27/11/2026). */
export type ActivityStatus = 'draft' | 'open' | 'full' | 'in_progress' | 'finished' | 'cancelled';

/**
 * Temas das capacitações (RN-GRP-06). A terapia em grupo NÃO tem tema (rodada de 27/11/2026, ponto 8: RN-GRP-05 revogada
 * para ela; o antigo tipo `GroupTheme` deixou de existir e a migração v5 tira o tema das terapias guardadas).
 */
export type TrainingTheme =
  | 'first_aid'
  | 'bed_bath_hygiene'
  | 'fall_prevention'
  | 'safe_medication'
  | 'feeding_choking_prevention'
  | 'dementia_communication';

export interface ActivityLeader {
  type: 'psychologist' | 'provider' | 'guest';
  id?: ID;
  name: string;
  /** Obrigatório na divulgação de serviço de Psicologia (RN-GRP-15). */
  professionalRegistration?: string;
}

export interface ActivityMeeting {
  id: ID;
  startAt: ISODateTime;
  endAt: ISODateTime;
  done: boolean;
}

export interface Activity extends Audited {
  kind: ActivityKind;
  /**
   * Capacitação: o título dela. Terapia em grupo: sempre "Terapia em grupo" (`GROUP_THERAPY_TITLE`); o nome que a tela
   * mostra vem de `activityName` (`core/rules/activity-labels.ts`): "Terapia em grupo com Marina Gomes".
   */
  title: string;
  /** Só a capacitação tem tema (RN-GRP-06). Ausente na terapia em grupo. */
  theme?: TrainingTheme;
  /** RN-GRP-16: orientação e psicoeducação, ou psicoterapia. */
  character: 'guidance' | 'psychotherapy';
  leaders: ActivityLeader[];
  mode: 'online' | 'in_person';
  roomId?: ID;
  /** CRAS, UBS, associação de bairro... */
  partnerOrg?: string;
  meetings: ActivityMeeting[];
  /**
   * Vagas da turma de terapia em grupo (padrão 12, editável; lotada, abre lista de espera). Ausente na capacitação, que
   * não tem vagas, lotação nem lista de espera (rodada de 27/11/2026, ponto 9). Leia por `seatLimitOf`.
   */
  capacity?: number;
  /**
   * Capacitação: o valor avulso DESTA capacitação (todos os encontros), definido pela equipe ao criar (decisão do dono,
   * 22/11/2026: não há valor fixo de capacitação). Ausente na terapia em grupo (o avulso dela é por encontro).
   */
  priceCents?: Cents;
  status: ActivityStatus;
  /** `cuida` na terapia em grupo (Cuida e Sustenta); `null` = aberta a todos os cadastrados (capacitação). */
  minPlan: 'cuida' | null;
  /** Compatibilidade: a terapia em grupo não exige mais indicação do psicólogo (docs/20). Sempre `false` nos dados novos. */
  requiresEligibility: boolean;
  confidentialityText: string;
}

export interface ActivityAttendance {
  meetingId: ID;
  present: boolean;
}

export interface ActivityEnrollment extends Audited {
  activityId: ID;
  caregiverId?: ID;
  /** Participante externo (só em dado antigo; os encontros não aceitam mais): nome e e-mail mínimos. */
  external?: { name: string; email: string };
  /** `waitlist` só existe em terapia em grupo (a capacitação não tem lista de espera). */
  status: 'enrolled' | 'waitlist' | 'attended' | 'absent' | 'cancelled';
  waitlistPosition?: number;
  /** Aceite do contrato de sigilo, com data e hora (RN-GRP-09). */
  confidentialityAcceptedAt?: ISODateTime;
  /** Compatibilidade (RN-GRP-14 antiga): marcação do psicólogo do caso; não é mais exigida. */
  eligibleForGroupTherapy?: boolean;
  /** A inscrição consome a cota mensal do plano (terapia em grupo e capacitação incluída). */
  includedInPlan?: boolean;
  /** Avulsa: paga por encontro (pagamento simulado). */
  paid?: boolean;
  /** Valor da inscrição avulsa (0 quando incluída). */
  priceCents?: Cents;
  attendance: ActivityAttendance[];
}
