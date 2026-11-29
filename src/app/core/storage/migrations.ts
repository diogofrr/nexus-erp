/**
 * Versão de esquema e migrações dos dados guardados no navegador.
 *
 * Quando o formato de uma coleção mudar, incremente `SCHEMA_VERSION` e registre uma migração em
 * `MIGRATIONS` (de uma versão para a seguinte). O `StorageService` aplica a cadeia na inicialização.
 */

import { addDays } from '../clock/date-utils';

/** Versão atual do esquema dos dados (também gravada nas exportações JSON). */
export const SCHEMA_VERSION = '8';

/** Acesso restrito que uma migração recebe para ler e reescrever coleções. */
export interface MigrationContext {
  names(): string[];
  read(name: string): unknown;
  write(name: string, value: unknown): void;
  remove(name: string): void;
}

export interface Migration {
  from: string;
  to: string;
  description: string;
  run(ctx: MigrationContext): void;
}

type Row = Record<string, unknown>;

function rows(ctx: MigrationContext, name: string): Row[] | null {
  const value = ctx.read(name);
  return Array.isArray(value) ? (value as Row[]) : null;
}

/** Categoria padrão dos conteúdos antigos (sem categoria): rotina e organização. */
const DEFAULT_CONTENT_CATEGORY = 'routine_organization';

/**
 * v1 para v2 (docs/20-regras-planos-v2.md): os tipos de atividade viram `open_circle | training | group_therapy`
 * (`support_group` vira `group_therapy`, `open_conversation_circle` vira `open_circle`); a terapia em grupo é do Cuida em
 * diante e a capacitação passa a valer para todos (`minPlan` refeito, `requiresEligibility` falso); as inscrições e as
 * sessões ganham `includedInPlan` (sessão de R$ 0,00 = incluída); os conteúdos ganham `category`.
 */
export const MIGRATION_V1_TO_V2: Migration = {
  from: '1',
  to: '2',
  description: 'Tipos de encontro, cotas por plano e categorias de conteúdo (docs/20).',
  run(ctx) {
    const activities = rows(ctx, 'activities');
    const kindOf = new Map<string, string>();
    if (activities) {
      ctx.write(
        'activities',
        activities.map((a) => {
          const kind = a['kind'] === 'support_group' ? 'group_therapy' : a['kind'] === 'open_conversation_circle' ? 'open_circle' : a['kind'];
          kindOf.set(String(a['id']), String(kind));
          return { ...a, kind, minPlan: kind === 'group_therapy' ? 'cuida' : null, requiresEligibility: false };
        }),
      );
    }
    const enrollments = rows(ctx, 'activityEnrollments');
    if (enrollments) {
      ctx.write(
        'activityEnrollments',
        enrollments.map((e) => {
          const kind = kindOf.get(String(e['activityId']));
          const counts = kind === 'group_therapy' || kind === 'training';
          return e['includedInPlan'] === undefined ? { ...e, includedInPlan: counts && e['paid'] !== true } : e;
        }),
      );
    }
    const sessions = rows(ctx, 'careSessions');
    if (sessions) {
      ctx.write(
        'careSessions',
        sessions.map((s) => (s['includedInPlan'] === undefined ? { ...s, includedInPlan: s['priceCents'] === 0 } : s)),
      );
    }
    const contents = rows(ctx, 'guidanceContents');
    if (contents) {
      ctx.write(
        'guidanceContents',
        contents.map((c) => (c['category'] === undefined ? { ...c, category: DEFAULT_CONTENT_CATEGORY } : c)),
      );
    }
  },
};

/**
 * v2 para v3: a Nexus não tem roda de conversa (decisão do dono, 22/11/2026). As atividades `open_circle` (e as antigas
 * `open_conversation_circle`) saem, junto com as inscrições delas; os encontros passam a ser só capacitação e terapia em grupo.
 */
export const MIGRATION_V2_TO_V3: Migration = {
  from: '2',
  to: '3',
  description: 'Remove a roda de conversa aberta (os encontros são capacitação e terapia em grupo).',
  run(ctx) {
    const activities = rows(ctx, 'activities');
    if (!activities) {
      return;
    }
    const gone = new Set(
      activities.filter((a) => a['kind'] === 'open_circle' || a['kind'] === 'open_conversation_circle').map((a) => String(a['id'])),
    );
    if (gone.size === 0) {
      return;
    }
    ctx.write(
      'activities',
      activities.filter((a) => !gone.has(String(a['id']))),
    );
    const enrollments = rows(ctx, 'activityEnrollments');
    if (enrollments) {
      ctx.write(
        'activityEnrollments',
        enrollments.filter((e) => !gone.has(String(e['activityId']))),
      );
    }
  },
};

/**
 * v3 para v4: cada capacitação passa a ter o seu valor avulso (`priceCents`, decisão do dono em 22/11/2026: sem valor
 * fixo). Nos dados já guardados, a capacitação sem valor recebe R$ 40,00 por encontro, contando TODOS
 * os encontros (o valor agora é da capacitação inteira; a regra antiga cobrava só os encontros do mês). A equipe ajusta
 * o valor de cada uma na tela da atividade.
 */
export const MIGRATION_V3_TO_V4: Migration = {
  from: '3',
  to: '4',
  description: 'Valor avulso próprio em cada capacitação.',
  run(ctx) {
    const activities = rows(ctx, 'activities');
    if (!activities || !activities.some((a) => a['kind'] === 'training' && a['priceCents'] === undefined)) {
      return;
    }
    ctx.write(
      'activities',
      activities.map((a) => {
        if (a['kind'] !== 'training' || a['priceCents'] !== undefined) {
          return a;
        }
        const meetings = Array.isArray(a['meetings']) ? a['meetings'].length : 1;
        return { ...a, priceCents: Math.max(1, meetings) * 4000 };
      }),
    );
  },
};

/** O título fixo de toda terapia em grupo (o mesmo de `GROUP_THERAPY_TITLE`, copiado para a migração não depender das regras). */
export const V5_GROUP_THERAPY_TITLE = 'Terapia em grupo';

/**
 * Os tipos de compromisso da v5 (os mesmos de `APPOINTMENT_KINDS`): "Consulta ou compromisso", "Terapia" e os tipos de
 * serviço da rede, menos Psicologia.
 */
const V5_APPOINTMENT_KINDS: ReadonlySet<string> = new Set([
  'appointment',
  'therapy',
  'physiotherapy',
  'professional_caregiver',
  'home_care',
  'nursing',
  'pharmacy',
  'clinic',
  'nutrition',
  'legal',
  'specialized_service',
]);

/** De tipo antigo para tipo novo: Consulta e Outro viram "Consulta ou compromisso"; Fisioterapia e Psicologia têm o seu. */
const V5_LEGACY_APPOINTMENT_KINDS: Readonly<Record<string, string>> = {
  medical: 'appointment',
  other: 'appointment',
  physio: 'physiotherapy',
  psychological: 'therapy',
};

/** O tipo novo de um compromisso guardado: o que já é novo fica; o antigo é trocado; o desconhecido vira "appointment". */
export function v5AppointmentKind(kind: unknown): string {
  const value = typeof kind === 'string' ? kind : '';
  return V5_APPOINTMENT_KINDS.has(value) ? value : (V5_LEGACY_APPOINTMENT_KINDS[value] ?? 'appointment');
}

/** O benefício de acesso à rede, que o plano Livre deixa de ter. */
const V5_NETWORK_BENEFIT = 'network_initial_access';

/** O motivo gravado no pedido sem resposta cancelado (o mesmo de `PLAN_LOSS_CANCEL_REASON`). */
export const V5_PLAN_LOSS_CANCEL_REASON =
  'Cancelado automaticamente: o plano passou a ser o Livre, que não inclui a rede credenciada.';

/** Mesmo conteúdo, na mesma ordem? (para a migração só reescrever a coleção que mudou). */
function sameRows(a: readonly Row[], b: readonly Row[]): boolean {
  return a.length === b.length && a.every((row, i) => row === b[i]);
}

/** Uma cópia da linha sem a chave; a própria linha quando ela não tem a chave. */
function without(row: Row, key: string): Row {
  if (!(key in row)) {
    return row;
  }
  const copy: Row = { ...row };
  delete copy[key];
  return copy;
}

/**
 * O plano que vale para cada cuidador, lido de `subscriptions` do mesmo jeito que `core/data/plan-lookup.ts`: a
 * assinatura não cancelada mais recente; sem ela, Livre.
 */
function v5PlanOf(ctx: MigrationContext): (caregiverId: string) => string {
  const latest = new Map<string, Row>();
  (rows(ctx, 'subscriptions') ?? [])
    .filter((s) => s['status'] !== 'cancelled')
    .forEach((s) => {
      const id = String(s['caregiverId']);
      const current = latest.get(id);
      if (!current || String(s['createdAt'] ?? '').localeCompare(String(current['createdAt'] ?? '')) > 0) {
        latest.set(id, s);
      }
    });
  return (caregiverId) => String(latest.get(caregiverId)?.['planId'] ?? 'livre');
}

/**
 * v4 para v5 (rodada de 27/11/2026, docs/22-rodada-pm.md): UMA migração, seis passos, nesta ordem. Tolera coleção ausente,
 * pode rodar duas vezes sem mudar o resultado e não apaga pedido, avaliação nem inscrição. Não mexe em `doseChecks`,
 * `careSessions` nem `availabilitySlots`.
 *
 * 1. `activities`, terapia em grupo: título "Terapia em grupo" e sem `theme` (a terapia não tem tema, ponto 8).
 * 2. `activities`, capacitação: sem `capacity`; estado `full` vira `open` (capacitação não tem vagas, ponto 9).
 * 3. `activityEnrollments` de capacitação em `waitlist`: viram `enrolled`, sem `waitlistPosition` (ponto 9). O que foi
 *    gravado na inscrição (incluída ou avulsa, valor) fica como está: a migração não recalcula cobrança nem cota.
 * 4. `careAppointments`: troca do tipo (`medical` e `other` para `appointment`; `physio` para `physiotherapy`;
 *    `psychological` para `therapy`; desconhecido para `appointment`) (ponto 12).
 * 5. `plans`: o plano Livre perde `network_initial_access`; os demais mantêm (ponto 11).
 * 6. `serviceRequests` em `requested` de cuidador cujo plano vigente é o Livre: viram canceladas, com motivo (ponto 11).
 *    Os demais pedidos e todas as avaliações continuam como histórico (as médias dos prestadores dependem deles).
 */
export const MIGRATION_V4_TO_V5: Migration = {
  from: '4',
  to: '5',
  description: 'Terapia em grupo sem tema, capacitação sem vagas, tipos novos de compromisso e plano Livre sem Rede.',
  run(ctx) {
    // Passos 1 e 2: atividades.
    const activities = rows(ctx, 'activities');
    const trainingIds = new Set<string>();
    if (activities) {
      const next = activities.map((a) => {
        if (a['kind'] === 'group_therapy') {
          const cleaned = without(a, 'theme');
          return cleaned['title'] === V5_GROUP_THERAPY_TITLE ? cleaned : { ...cleaned, title: V5_GROUP_THERAPY_TITLE };
        }
        if (a['kind'] === 'training') {
          trainingIds.add(String(a['id']));
          const cleaned = without(a, 'capacity');
          return cleaned['status'] === 'full' ? { ...cleaned, status: 'open' } : cleaned;
        }
        return a;
      });
      if (!sameRows(activities, next)) {
        ctx.write('activities', next);
      }
    }

    // Passo 3: quem estava na fila de uma capacitação passa a inscrito (a ordem da coleção é a da fila).
    const enrollments = rows(ctx, 'activityEnrollments');
    if (enrollments && trainingIds.size > 0) {
      const next = enrollments.map((e) =>
        trainingIds.has(String(e['activityId'])) && e['status'] === 'waitlist'
          ? { ...without(e, 'waitlistPosition'), status: 'enrolled' }
          : e,
      );
      if (!sameRows(enrollments, next)) {
        ctx.write('activityEnrollments', next);
      }
    }

    // Passo 4: tipos de compromisso.
    const appointments = rows(ctx, 'careAppointments');
    if (appointments) {
      const next = appointments.map((a) => {
        const kind = v5AppointmentKind(a['kind']);
        return a['kind'] === kind ? a : { ...a, kind };
      });
      if (!sameRows(appointments, next)) {
        ctx.write('careAppointments', next);
      }
    }

    // Passo 5: o plano Livre não tem mais o acesso à rede.
    const plans = rows(ctx, 'plans');
    if (plans) {
      const next = plans.map((p) => {
        const benefits = p['benefits'];
        return p['id'] === 'livre' && Array.isArray(benefits) && benefits.includes(V5_NETWORK_BENEFIT)
          ? { ...p, benefits: benefits.filter((b) => b !== V5_NETWORK_BENEFIT) }
          : p;
      });
      if (!sameRows(plans, next)) {
        ctx.write('plans', next);
      }
    }

    // Passo 6: pedido ainda sem resposta de quem está no Livre é cancelado, com motivo. Nada é apagado.
    const requests = rows(ctx, 'serviceRequests');
    if (requests) {
      const planOf = v5PlanOf(ctx);
      const next = requests.map((r) =>
        r['status'] === 'requested' && planOf(String(r['caregiverId'])) === 'livre'
          ? { ...r, status: 'cancelled_by_user', reason: V5_PLAN_LOSS_CANCEL_REASON }
          : r,
      );
      if (!sameRows(requests, next)) {
        ctx.write('serviceRequests', next);
      }
    }
  },
};

/**
 * A equipe de psicologia que vale (os 7 integrantes do grupo, decisão do dono em 22/11/2026): os mesmos ids, nomes, CRPs
 * fictícios e horas de `core/seed/refs.ts` e `build-core.ts`, copiados para a migração não depender da semente.
 */
export const V6_PSYCHOLOGY_TEAM: readonly {
  id: string;
  userId: string;
  name: string;
  email: string;
  crp: string;
  weeklyAvailableHours: number;
  demoDescription: string;
}[] = [
  {
    id: 'psy_0001',
    userId: 'u3',
    name: 'Jessica Rosa',
    email: 'jessica.rosa@exemplo.com.br',
    crp: 'CRP-04/00102',
    weeklyAvailableHours: 40,
    demoDescription: 'Equipe de psicologia: agenda, sessões e Zarit dos seus cuidadores. Agenda muito ocupada.',
  },
  {
    id: 'psy_0002',
    userId: 'u4',
    name: 'Isabelle Ramos',
    email: 'isabelle.ramos@exemplo.com.br',
    crp: 'CRP-04/00103',
    weeklyAvailableHours: 40,
    demoDescription: 'Equipe de psicologia: acompanhamento dos seus cuidadores.',
  },
  {
    id: 'psy_0003',
    userId: 'u5',
    name: 'Marina Gomes',
    email: 'marina.gomes@exemplo.com.br',
    crp: 'CRP-04/00104',
    weeklyAvailableHours: 40,
    demoDescription: 'Equipe de psicologia: ocupação exatamente no limite de 80%.',
  },
  {
    id: 'psy_0004',
    userId: 'u6',
    name: 'Gustavo Medeiros',
    email: 'gustavo.medeiros@exemplo.com.br',
    crp: 'CRP-04/00105',
    weeklyAvailableHours: 20,
    demoDescription: 'Equipe de psicologia, começou há um mês: agenda em formação.',
  },
  {
    id: 'psy_0005',
    userId: 'u13',
    name: 'João Eduardo',
    email: 'joao.eduardo@exemplo.com.br',
    crp: 'CRP-04/00106',
    weeklyAvailableHours: 20,
    demoDescription: 'Equipe de psicologia, começou nesta semana: agenda aberta, ainda sem cuidadores.',
  },
  {
    id: 'psy_0006',
    userId: 'u14',
    name: 'Maria José',
    email: 'maria.jose@exemplo.com.br',
    crp: 'CRP-04/00107',
    weeklyAvailableHours: 20,
    demoDescription: 'Equipe de psicologia, começou nesta semana: agenda aberta, ainda sem cuidadores.',
  },
  {
    id: 'psy_0007',
    userId: 'u15',
    name: 'Luzia Luzdalma',
    email: 'luzia.luzdalma@exemplo.com.br',
    crp: 'CRP-04/00108',
    weeklyAvailableHours: 20,
    demoDescription: 'Equipe de psicologia, começou nesta semana: agenda aberta, ainda sem cuidadores.',
  },
];

/** A pessoa de exemplo que mudou de nome na semente (pedido do dono em 29/11/2026). */
export const V6_RENAMED_CAREGIVER = {
  id: 'cg_0024',
  from: 'Lourdes Campos',
  to: 'Nilze Campos',
  email: 'nilze.campos@exemplo.com.br',
} as const;

/** A linha com os campos trocados; a própria linha quando nada muda (para a migração só reescrever o que mudou). */
function withFields(row: Row, fields: Row): Row {
  return Object.keys(fields).every((key) => row[key] === fields[key]) ? row : { ...row, ...fields };
}

/**
 * v5 para v6: os dados guardados no navegador ANTES de 22/11/2026 ainda traziam a equipe de psicologia antiga (4 nomes
 * inventados, com "Dr." e "Dra."), porque a semente só roda na primeira visita. Quem já tinha aberto o aplicativo via os
 * nomes antigos ao marcar conversa. Esta migração deixa `psychologists` e `users` com os 7 integrantes do grupo:
 *
 * 1. `psychologists`: os 4 cadastros de antes (mesmos ids, agendas e cuidadores) recebem o nome e o CRP fictício certos;
 *    os 3 que faltam entram com CRP ativo e 20 horas por semana (a agenda recorrente abre os horários deles).
 * 2. `users`: o mesmo para os usuários da equipe (nome, e-mail de exemplo e frase da tela de entrada); os 3 que faltam
 *    entram com o perfil de psicologia.
 *
 * 3. `caregivers`: a pessoa de exemplo `cg_0024` passa a se chamar Nilze Campos (pedido do dono em 29/11/2026), com o
 *    e-mail de exemplo junto. Só troca quando o nome guardado ainda é o da semente antiga ("Lourdes Campos").
 *
 * Coleção ausente ou vazia fica como está (a semente cuida da primeira visita). Pode rodar duas vezes sem mudar o resultado
 * e não apaga nada: sessões, horários, encontros e cuidadores continuam ligados aos mesmos ids.
 */
export const MIGRATION_V5_TO_V6: Migration = {
  from: '5',
  to: '6',
  description: 'Equipe de psicologia com os 7 integrantes do grupo nos dados já guardados.',
  run(ctx) {
    const psychologists = rows(ctx, 'psychologists');
    if (psychologists && psychologists.length > 0) {
      const template = psychologists[psychologists.length - 1];
      const known = new Set(psychologists.map((p) => String(p['id'])));
      const next = psychologists.map((p) => {
        const member = V6_PSYCHOLOGY_TEAM.find((m) => m.id === p['id']);
        return member ? withFields(p, { userId: member.userId, displayName: member.name, crp: member.crp }) : p;
      });
      V6_PSYCHOLOGY_TEAM.filter((m) => !known.has(m.id)).forEach((m) =>
        next.push({
          id: m.id,
          createdAt: template['createdAt'],
          updatedAt: template['updatedAt'] ?? template['createdAt'],
          userId: m.userId,
          displayName: m.name,
          crp: m.crp,
          crpStatus: 'active',
          isTechnicalLead: false,
          weeklyAvailableHours: m.weeklyAvailableHours,
        }),
      );
      if (!sameRows(psychologists, next)) {
        ctx.write('psychologists', next);
      }
    }

    const users = rows(ctx, 'users');
    if (users && users.length > 0) {
      const template = users.find((u) => u['role'] === 'psychologist') ?? users[users.length - 1];
      const known = new Set(users.map((u) => String(u['id'])));
      const next = users.map((u) => {
        const member = V6_PSYCHOLOGY_TEAM.find((m) => m.userId === u['id']);
        return member && u['role'] === 'psychologist'
          ? withFields(u, { displayName: member.name, email: member.email, psychologistId: member.id, demoDescription: member.demoDescription })
          : u;
      });
      V6_PSYCHOLOGY_TEAM.filter((m) => !known.has(m.userId)).forEach((m) =>
        next.push({
          id: m.userId,
          createdAt: template['createdAt'],
          updatedAt: template['updatedAt'] ?? template['createdAt'],
          displayName: m.name,
          email: m.email,
          role: 'psychologist',
          active: true,
          requiresTwoFactor: template['role'] === 'psychologist' ? template['requiresTwoFactor'] === true : true,
          demoDescription: m.demoDescription,
          psychologistId: m.id,
        }),
      );
      if (!sameRows(users, next)) {
        ctx.write('users', next);
      }
    }

    const caregivers = rows(ctx, 'caregivers');
    if (caregivers) {
      const next = caregivers.map((c) =>
        c['id'] === V6_RENAMED_CAREGIVER.id && c['fullName'] === V6_RENAMED_CAREGIVER.from
          ? { ...c, fullName: V6_RENAMED_CAREGIVER.to, email: V6_RENAMED_CAREGIVER.email }
          : c,
      );
      if (!sameRows(caregivers, next)) {
        ctx.write('caregivers', next);
      }
    }
  },
};

/**
 * As turmas de terapia em grupo que a semente ganhou na rodada de 27/11/2026 para que cada um dos 7 psicólogos conduza
 * ao menos uma turma visível: on-line, abertas, 12 vagas, 3 encontros quinzenais. `shiftDays` e `start` são em relação
 * aos encontros da turma `act_0008` (D+6, às 19:00), a mesma conta de `core/seed/build-ops.ts`.
 */
export const V7_TEAM_GROUPS: readonly { id: string; psychologistId: string; shiftDays: number; start: string; end: string }[] = [
  { id: 'act_0012', psychologistId: 'psy_0002', shiftDays: -1, start: '19:00', end: '21:00' },
  { id: 'act_0013', psychologistId: 'psy_0005', shiftDays: 1, start: '18:00', end: '20:00' },
  { id: 'act_0014', psychologistId: 'psy_0006', shiftDays: 3, start: '19:00', end: '21:00' },
  { id: 'act_0015', psychologistId: 'psy_0007', shiftDays: -2, start: '20:00', end: '22:00' },
];

/** A turma de onde as turmas novas copiam o formato e as datas. */
const V7_TEMPLATE_GROUP = 'act_0008';

/** Quem conduz, do jeito que a semente grava: nome e CRP fictício da equipe. */
function v7Leader(member: (typeof V6_PSYCHOLOGY_TEAM)[number]): Row {
  return { type: 'psychologist', id: member.id, name: member.name, professionalRegistration: `${member.crp} (fictício)` };
}

/** O instante `2026-11-10T19:00:00-03:00` deslocado em dias e com outra hora; `null` quando o texto não é um instante. */
function v7Shift(instant: unknown, days: number, time: string): string | null {
  if (typeof instant !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(instant)) {
    return null;
  }
  return `${addDays(instant.slice(0, 10), days)}T${time}${instant.slice(16)}`;
}

/**
 * v6 para v7: nos dados guardados antes de 22/11/2026, cada encontro ainda trazia gravado o nome antigo de quem conduz
 * ("Dr. Rafael Moreira" e os demais), e não existiam as turmas dos integrantes que entraram depois. A terapia em grupo é
 * conduzida pelos mesmos 7 psicólogos da equipe (pedido do dono em 29/11/2026):
 *
 * 1. `activities`: todo condutor do tipo psicólogo recebe o nome e o CRP fictício que valem para o id dele.
 * 2. `activities`: entram as turmas `act_0012` a `act_0015` que faltarem (Isabelle Ramos, João Eduardo, Maria José e
 *    Luzia Luzdalma), copiadas da turma `act_0008`: on-line, abertas, 12 vagas, sem inscritos.
 *
 * Coleção ausente fica como está; sem a turma `act_0008` só o passo 1 roda. Pode rodar duas vezes sem mudar o resultado e
 * não apaga encontro nem inscrição.
 */
export const MIGRATION_V6_TO_V7: Migration = {
  from: '6',
  to: '7',
  description: 'Terapia em grupo conduzida pelos 7 psicólogos da equipe nos dados já guardados.',
  run(ctx) {
    const activities = rows(ctx, 'activities');
    if (!activities) {
      return;
    }
    const next = activities.map((a) => {
      const leaders = a['leaders'];
      if (!Array.isArray(leaders)) {
        return a;
      }
      const fixed = (leaders as Row[]).map((l) => {
        const member = l && l['type'] === 'psychologist' ? V6_PSYCHOLOGY_TEAM.find((m) => m.id === l['id']) : undefined;
        return member ? withFields(l, v7Leader(member)) : l;
      });
      return sameRows(leaders as Row[], fixed) ? a : { ...a, leaders: fixed };
    });

    const template = next.find((a) => a['id'] === V7_TEMPLATE_GROUP && a['kind'] === 'group_therapy');
    const meetings = template && Array.isArray(template['meetings']) ? (template['meetings'] as Row[]) : [];
    if (template && meetings.length > 0) {
      const known = new Set(next.map((a) => String(a['id'])));
      V7_TEAM_GROUPS.filter((g) => !known.has(g.id)).forEach((g) => {
        const member = V6_PSYCHOLOGY_TEAM.find((m) => m.id === g.psychologistId);
        const shifted = meetings.map((m, k) => ({
          id: `${g.id}_m${k + 1}`,
          startAt: v7Shift(m['startAt'], g.shiftDays, g.start),
          endAt: v7Shift(m['startAt'], g.shiftDays, g.end),
          done: false,
        }));
        if (!member || shifted.some((m) => m.startAt === null || m.endAt === null)) {
          return;
        }
        next.push({
          ...without(without(template, 'roomId'), 'partnerOrg'),
          id: g.id,
          leaders: [v7Leader(member)],
          mode: 'online',
          meetings: shifted,
          capacity: 12,
          status: 'open',
        });
      });
    }
    if (!sameRows(activities, next)) {
      ctx.write('activities', next);
    }
  },
};

/**
 * v7 para v8: as migrações v5, v6 e v7 podiam ser DESFEITAS no mesmo acesso em que rodavam. Os repositórios liam o
 * navegador antes da migração e ficavam com os dados antigos na memória; a primeira gravação na coleção (abrir Encontros,
 * por exemplo) regravava o antigo por cima, com a versão já marcada como nova. O `Database` agora relê tudo depois de
 * migrar (`ensureSeeded`); esta migração reaplica as três (todas podem rodar de novo sem mudar o que já está certo) e
 * deixa toda terapia em grupo como psicoterapia, como na semente (dado antigo trazia turma como "orientação").
 */
export const MIGRATION_V7_TO_V8: Migration = {
  from: '7',
  to: '8',
  description: 'Reaplica as correções da v5 à v7 onde elas foram desfeitas; terapia em grupo é sempre psicoterapia.',
  run(ctx) {
    MIGRATION_V4_TO_V5.run(ctx);
    MIGRATION_V5_TO_V6.run(ctx);
    MIGRATION_V6_TO_V7.run(ctx);
    const activities = rows(ctx, 'activities');
    if (activities) {
      const next = activities.map((a) => (a['kind'] === 'group_therapy' ? withFields(a, { character: 'psychotherapy' }) : a));
      if (!sameRows(activities, next)) {
        ctx.write('activities', next);
      }
    }
  },
};

/** Cadeia de migrações. */
export const MIGRATIONS: readonly Migration[] = [
  MIGRATION_V1_TO_V2,
  MIGRATION_V2_TO_V3,
  MIGRATION_V3_TO_V4,
  MIGRATION_V4_TO_V5,
  MIGRATION_V5_TO_V6,
  MIGRATION_V6_TO_V7,
  MIGRATION_V7_TO_V8,
];

export type MigrationPlan =
  | { kind: 'none' }
  | { kind: 'apply'; steps: readonly Migration[] }
  | { kind: 'unsupported'; reason: 'newer_than_app' | 'no_path' };

/** Compara versões `"1"`, `"1.2"`, `"2"` (numérico por segmento). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((s) => Number(s));
  const pb = b.split('.').map((s) => Number(s));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
}

/** Calcula o caminho de migração de `from` até `to` (puro e testável). */
export function planMigrations(
  from: string,
  to: string = SCHEMA_VERSION,
  migrations: readonly Migration[] = MIGRATIONS,
): MigrationPlan {
  if (compareVersions(from, to) === 0) {
    return { kind: 'none' };
  }
  if (compareVersions(from, to) > 0) {
    return { kind: 'unsupported', reason: 'newer_than_app' };
  }
  const steps: Migration[] = [];
  let current = from;
  while (compareVersions(current, to) < 0) {
    const next = migrations.find((m) => m.from === current);
    if (!next) {
      return { kind: 'unsupported', reason: 'no_path' };
    }
    steps.push(next);
    current = next.to;
  }
  return { kind: 'apply', steps };
}
