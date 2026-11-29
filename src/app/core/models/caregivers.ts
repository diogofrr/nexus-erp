import { ProviderCategory } from './network';
import { Audited, Channel, ID, ISODate, ISODateTime, TimeOfDay } from './primitives';

export type Sex = 'female' | 'male' | 'other' | 'undisclosed';
export type Relationship =
  'daughter' | 'son' | 'spouse' | 'daughter_in_law' | 'grandchild' | 'other';
export type CaregiverStatus =
  'active' | 'paused_by_consent_revocation' | 'closure_requested' | 'closed';
export type Dependency = 'independent' | 'partial' | 'total';

/** Registro bloqueado por retenção documental (RN-LGPD-24): sem uso nem acesso comum até `until`. */
export interface RetentionBlock {
  until: ISODate;
  basis: string;
  blockedAt: ISODateTime;
}

/** Cuidador familiar (o cliente). Dados pessoais: o `partner` só vê `code` (pseudonimização). */
export interface Caregiver extends Audited {
  /** `CUI-0001`, usado para pseudonimização (LP-08). */
  code: string;
  fullName: string;
  /** Formato `000.000.000-00`, sempre com dígitos verificadores INVÁLIDOS (AC-GL-12). */
  cpf: string;
  cpfIsFictitious: true;
  email: string;
  phone: string;
  whatsapp?: string;
  birthDate: ISODate;
  sex: Sex;
  relationship: Relationship;
  city: string;
  /** Horas por dia de cuidado direto, inteiro de 0 a 24 (RN-USR-04). */
  dailyCareHours: number;
  /** Piloto, Quadro 10. */
  weeklyOrganizationHours?: number;
  sociodemographics?: { education?: string; incomeBand?: string; employment?: string };
  preferredChannel: Channel;
  digitalLiteracy: 'low' | 'medium' | 'high';
  status: CaregiverStatus;
  /** "Adesão": ingresso no serviço. */
  enrolledAt: ISODate;
  assignedPsychologistId?: ID;
  corporateAccountId?: ID;
  isPilot: boolean;
  closureRequestedAt?: ISODate;
  closedAt?: ISODate;
  /** Aceite do aviso de emergência e dos canais, com data e hora (RN-ATD-11, RN-CAN-06): pedido no cadastro do aplicativo. */
  emergencyNoticeAcceptedAt?: ISODateTime;
  /** Preenchido quando os identificadores foram eliminados ou anonimizados (M12). */
  anonymizedAt?: ISODateTime;
  erasedAt?: ISODateTime;
}

export interface Elder extends Audited {
  /** Um cuidador principal por pessoa idosa (RN-USR-10). */
  caregiverId: ID;
  fullName: string;
  birthDate: ISODate;
  dependency: Dependency;
  /** SENSITIVE, minimizado. */
  conditionsSummary?: string;
}

export interface Medication extends Audited {
  elderId: ID;
  name: string;
  dosage: string;
  /** `HH:mm`. */
  times: string[];
  active: boolean;
}

/**
 * Tomada de remédio marcada pelo cuidador ("dei", RN-USR-07: registro de remédios). Só existe o registro de
 * quem foi dado: desmarcar apaga a linha. Uma marcação por medicamento, dia e horário previsto.
 */
export interface DoseCheck extends Audited {
  medicationId: ID;
  date: ISODate;
  /** Horário previsto (`HH:mm`), um dos `times` do medicamento. */
  time: TimeOfDay;
  /** Quando o cuidador marcou. */
  givenAt: ISODateTime;
}

/**
 * O tipo de um compromisso da Agenda (rodada de 27/11/2026, ponto 12): "Consulta ou compromisso" (livre), "Terapia" e um
 * para cada tipo de serviço da rede credenciada, menos Psicologia (o ícone "Terapia" cobre). Escolher um tipo da rede
 * não cria pedido nem liga o compromisso a um prestador: é só o ícone que distingue o compromisso. Os tipos antigos
 * (`medical`, `physio`, `psychological`, `other`) foram trocados pela migração v5.
 */
export type CareAppointmentKind = 'appointment' | 'therapy' | Exclude<ProviderCategory, 'psychology'>;

export interface CareAppointment extends Audited {
  elderId: ID;
  title: string;
  /** Dia e hora em um instante só (o campo "Quando" da tela). */
  at: ISODateTime;
  kind: CareAppointmentKind;
  providerId?: ID;
  reminder: boolean;
  /** Onde ou com quem, em texto livre (opcional): "Clínica Movimento Vital". Preenchido pelo cuidador no aplicativo. */
  place?: string;
}

/** SENSITIVE. */
export interface WellbeingCheck extends Audited {
  caregiverId: ID;
  date: ISODate;
  mood: 1 | 2 | 3 | 4 | 5;
}

/** Resumo de uso do aplicativo (K31). Dados simulados no seed, sem telemetria real (E-15). */
export interface AppUsageSummary extends Audited {
  caregiverId: ID;
  /** Acessos nos últimos 30 dias. */
  accesses30d: number;
  distinctFeatures: string[];
  lastAccessAt?: ISODateTime;
}
