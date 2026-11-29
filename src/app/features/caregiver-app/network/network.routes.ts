import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SubscriptionService } from '../../../core/commerce/subscription.service';
import { CaregiverContextService } from '../state/caregiver-context.service';
import { hasNetwork } from '../state/plan-access';

/**
 * A Rede não existe no plano Livre (rodada de 27/11/2026, ponto 11, AC-R27-123): qualquer endereço sob `/cuidador/rede`
 * leva a Hoje, em silêncio. Sem página intermediária, sem "página não encontrada" e sem frase sobre plano (docs/20, regra
 * de exibição 1). Uma mudança de plano que já venceu vale antes de decidir (a descida para o Livre fecha a porta na hora
 * e a subida a abre).
 */
export const networkPlanGuard: CanActivateFn = () => {
  inject(SubscriptionService).applyDueChanges();
  return hasNetwork(inject(CaregiverContextService)) ? true : inject(Router).parseUrl('/cuidador/hoje');
};

/**
 * Área "Rede (a porta, buscar e pedidos)" do aplicativo do cuidador (P3, UX C12 a C15). Montada em `/cuidador/rede` por
 * `routing/caregiver-areas.ts`, com carregamento sob demanda. A porta de Rede é a rota `''`; Buscar guarda a necessidade em
 * `?categoria=`; Meus pedidos abre a avaliação com `?avaliar=<id do pedido>` e o pedido com `?pedido=<id>`. Todas as rotas
 * passam pela guarda de plano.
 */
export const ROUTES: Routes = [
  {
    path: '',
    canActivate: [networkPlanGuard],
    loadComponent: () => import('./pages/network-door.page').then((m) => m.NetworkDoorPage),
    data: { title: 'Rede' },
  },
  {
    path: 'buscar',
    canActivate: [networkPlanGuard],
    loadComponent: () => import('./pages/search.page').then((m) => m.SearchPage),
    data: { title: 'Buscar' },
  },
  {
    path: 'profissional/:id',
    canActivate: [networkPlanGuard],
    loadComponent: () => import('./pages/provider.page').then((m) => m.ProviderPage),
    data: { title: 'Profissional' },
  },
  {
    path: 'pedidos',
    canActivate: [networkPlanGuard],
    loadComponent: () => import('./pages/orders.page').then((m) => m.OrdersPage),
    data: { title: 'Meus pedidos' },
  },
];
