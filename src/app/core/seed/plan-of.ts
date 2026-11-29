/**
 * O plano pago de cada cuidador na semente, lido das assinaturas (a mesma leitura de `core/data/plan-lookup.ts`, sem o
 * banco): só entra quem tem assinatura viva (não cancelada) de plano pago. Quem não está no mapa é do plano Livre.
 */
import { PaidPlanId, Subscription } from '../models';

export function paidPlanOfCaregivers(
  subscriptions: readonly Pick<Subscription, 'caregiverId' | 'planId' | 'status' | 'createdAt'>[],
): Map<string, PaidPlanId> {
  const latest = new Map<string, Pick<Subscription, 'planId' | 'createdAt'>>();
  subscriptions
    .filter((sub) => sub.status !== 'cancelled')
    .forEach((sub) => {
      const current = latest.get(sub.caregiverId);
      if (!current || sub.createdAt.localeCompare(current.createdAt) > 0) {
        latest.set(sub.caregiverId, sub);
      }
    });
  const paid = new Map<string, PaidPlanId>();
  latest.forEach((sub, caregiverId) => {
    if (sub.planId !== 'livre') {
      paid.set(caregiverId, sub.planId);
    }
  });
  return paid;
}
