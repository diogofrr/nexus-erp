/**
 * O ícone, o nome e a tinta de cada tipo de serviço e de compromisso (docs/22-rodada-ux.md, G.2): UM mapa só, lido pela
 * busca da Rede, pela Agenda (seletor por ícone, lista, calendário e folha de detalhe) e por Hoje (próximo compromisso).
 * A cor agrupa; o nome escrito diz qual é. O ícone nunca é a única informação.
 *
 * São 12 chaves: "Consulta ou compromisso", "Terapia" e as 10 categorias de prestador do núcleo (`ProviderCategory`).
 * A Agenda oferece 11 (a Psicologia da rede fica de fora: o ícone "Terapia" cobre, resposta do líder de 27/11/2026); a
 * busca da Rede usa as 10 categorias. QUEM vê o quê é regra do núcleo (`appointmentKindsFor(planId)`): aqui só há desenho.
 */
import { ProviderCategory } from '../../../core/models';
import {
  APPOINTMENT_KIND_LABELS,
  AppointmentKind,
  appointmentKindsFor,
  displayAppointmentKind,
} from '../../../core/rules/care-agenda';
import { PlanId } from '../../../core/models/plans';
import { IconName } from '../../../shared/ui/display/icon.component';
import { CgAccent } from '../ui/cg-accent';

export type ServiceKind = AppointmentKind | ProviderCategory;

export interface ServiceKindView {
  /** O nome escrito embaixo do ícone. */
  label: string;
  icon: IconName;
  /** A tinta do emblema (`cg-sec--{accent}`). */
  accent: CgAccent;
}

export const SERVICE_KIND_VIEW: Readonly<Record<ServiceKind, ServiceKindView>> = {
  appointment: { label: APPOINTMENT_KIND_LABELS.appointment, icon: 'calendar-check', accent: 'rotina' },
  therapy: { label: APPOINTMENT_KIND_LABELS.therapy, icon: 'heart-handshake', accent: 'cuidar' },
  physiotherapy: { label: APPOINTMENT_KIND_LABELS.physiotherapy, icon: 'accessibility', accent: 'rotina' },
  professional_caregiver: { label: APPOINTMENT_KIND_LABELS.professional_caregiver, icon: 'hand-heart', accent: 'cuidar' },
  home_care: { label: APPOINTMENT_KIND_LABELS.home_care, icon: 'house-heart', accent: 'cuidar' },
  nursing: { label: APPOINTMENT_KIND_LABELS.nursing, icon: 'syringe', accent: 'rotina' },
  // `pill` é o ícone da dose de remédio: a Farmácia usa o frasco, para um compromisso não parecer um remédio.
  pharmacy: { label: APPOINTMENT_KIND_LABELS.pharmacy, icon: 'pill-bottle', accent: 'rotina' },
  clinic: { label: APPOINTMENT_KIND_LABELS.clinic, icon: 'stethoscope', accent: 'rotina' },
  psychology: { label: 'Psicologia', icon: 'brain', accent: 'hoje' },
  nutrition: { label: APPOINTMENT_KIND_LABELS.nutrition, icon: 'apple', accent: 'hoje' },
  legal: { label: APPOINTMENT_KIND_LABELS.legal, icon: 'scale', accent: 'rede' },
  specialized_service: { label: APPOINTMENT_KIND_LABELS.specialized_service, icon: 'sparkles', accent: 'rede' },
};

/** O desenho de uma categoria da busca da Rede. */
export function categoryView(category: ProviderCategory): ServiceKindView {
  return SERVICE_KIND_VIEW[category];
}

/** Uma opção do seletor de compromisso por ícone. */
export interface AppointmentKindOption extends ServiceKindView {
  value: AppointmentKind;
}

/** As opções do seletor para este plano, na ordem da tela: 11 para quem tem a Rede, 2 para o Livre (AC-R27-141 e 142). */
export function appointmentKindOptions(planId: PlanId): AppointmentKindOption[] {
  return appointmentKindsFor(planId).map((value) => ({ value, ...SERVICE_KIND_VIEW[value] }));
}

/**
 * O desenho que a tela MOSTRA para um compromisso guardado (AC-R27-151): para o Livre, um tipo da rede aparece com o
 * ícone e o nome de "Consulta ou compromisso"; o dado não muda.
 */
export function appointmentKindView(kind: string, planId: PlanId): AppointmentKindOption {
  const value = displayAppointmentKind(kind, planId);
  return { value, ...SERVICE_KIND_VIEW[value] };
}
