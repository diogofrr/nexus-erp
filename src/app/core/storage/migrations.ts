/**
 * Versão de esquema e migrações dos dados guardados no navegador.
 *
 * Quando o formato de uma coleção mudar, incremente `SCHEMA_VERSION` e registre uma migração em
 * `MIGRATIONS` (de uma versão para a seguinte). O `StorageService` aplica a cadeia na inicialização.
 */

/** Versão atual do esquema dos dados (também gravada nas exportações JSON). */
export const SCHEMA_VERSION = '5';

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

/** Cadeia de migrações. */
export const MIGRATIONS: readonly Migration[] = [MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5];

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
