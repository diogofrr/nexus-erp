import { Injectable, inject } from '@angular/core';
import { AuditLogService } from '../audit/audit-log.service';
import { Clock } from '../clock/clock.service';
import { Database } from '../data/database';
import { planIdOfCaregiver } from '../data/plan-lookup';
import { ID, ServiceRequest } from '../models';
import { PLAN_LOSS_CANCEL_REASON, isCancelledOnPlanLoss, planHasNetwork } from '../rules/service-requests';

/**
 * Acesso à rede credenciada por plano (rodada de 27/11/2026, ponto 11: o plano Livre não tem Rede) e o que acontece com
 * os pedidos quando o plano cai para o Livre. Fica no núcleo porque a regra é disparada por mais de um módulo: a mudança
 * de plano (M04, `SubscriptionService.applyDueChanges`) e o contrato de empresa que devolve o cuidador ao Livre (M09).
 *
 * Regra (resposta do líder ao PM, 27/11/2026): o pedido ainda SEM resposta (`requested`) é cancelado, com o motivo gravado
 * e visível à equipe; o pedido já aceito fica como está, para a equipe acompanhar; nenhuma avaliação é apagada e a
 * avaliação pendente deixa de ser pedida (o aplicativo não lista pedido de quem não tem Rede). Nada aqui apaga registro.
 *
 * ```ts
 * access.hasNetwork('cg_0003');          // false no Livre
 * access.reconcilePlanLoss('cg_0026');   // cancela os pedidos sem resposta de quem ficou sem Rede
 * ```
 */
@Injectable({ providedIn: 'root' })
export class NetworkAccessService {
  private readonly db = inject(Database);
  private readonly clock = inject(Clock);
  private readonly audit = inject(AuditLogService);

  /** O plano que vale hoje para este cuidador tem a Rede? (do Essencial em diante). */
  hasNetwork(caregiverId: ID): boolean {
    return planHasNetwork(planIdOfCaregiver(this.db, caregiverId));
  }

  /**
   * Cancela os pedidos sem resposta de quem não tem mais a Rede. Sem `caregiverId`, confere todos. Idempotente: chamar de
   * novo não muda nada. Devolve os pedidos cancelados.
   */
  reconcilePlanLoss(caregiverId?: ID): ServiceRequest[] {
    const candidates = this.db.serviceRequests.query(
      (r) => isCancelledOnPlanLoss(r.status) && (caregiverId === undefined || r.caregiverId === caregiverId),
    );
    const cancelled: ServiceRequest[] = [];
    candidates.forEach((request) => {
      if (this.hasNetwork(request.caregiverId)) {
        return;
      }
      cancelled.push(
        this.db.serviceRequests.update(request.id, {
          status: 'cancelled_by_user',
          reason: PLAN_LOSS_CANCEL_REASON,
          respondedAt: request.respondedAt ?? this.clock.now(),
        }),
      );
      this.audit.write(
        'update',
        'service_request',
        request.id,
        request.caregiverId,
        'pedido sem resposta cancelado: o plano passou a ser o Livre (sem rede credenciada)',
      );
    });
    return cancelled;
  }
}
