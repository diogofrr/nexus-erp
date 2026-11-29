import { InjectionToken, inject } from '@angular/core';
import { DemoHelpAssistantProvider } from './demo-help-assistant.provider';
import type { HelpNumberKey } from './help-numbers';

/**
 * O contrato do Assistente de ajuda (rodada de 27/11/2026, ponto 10; docs/22-rodada-ux.md, seção H; AC-R27-107 a 121).
 *
 * A tela (`help/pages/assistant.page.ts`) só conhece ESTA interface: ela entrega a apresentação e, a cada pergunta, uma
 * resposta com parágrafos, botões que levam à tela certa e até 4 sugestões. Quem responde é o provedor ligado à ficha
 * `HELP_ASSISTANT_PROVIDER`.
 *
 * **No protótipo** o provedor é o `DemoHelpAssistantProvider`: um roteiro local de respostas de demonstração
 * (`assistant-script.ts`), sem nenhuma requisição de rede. O site é estático e público: uma chave da API do ChatGPT não
 * pode ficar no navegador.
 *
 * **Ponto de troca para o produto.** Para o assistente usar o ChatGPT, escreva um provedor que chama um SERVIDOR da
 * Nexus (o servidor guarda a chave e fala com o ChatGPT; o navegador nunca vê a chave nem o endereço da API externa) e
 * ligue-o na raiz do aplicativo, em `src/app/app.config.ts`:
 *
 * ```ts
 * { provide: HELP_ASSISTANT_PROVIDER, useClass: ServerHelpAssistantProvider }
 * ```
 *
 * Nada mais muda: a tela, as sugestões, os botões e as regras de segurança continuam os mesmos. O que NÃO passa pelo
 * provedor, de propósito:
 *
 * - **Palavras de risco** (`assistant-safety.ts`): são conferidas no navegador ANTES de qualquer resposta. Com risco, a
 *   tela mostra só o número certo (SAMU 192, CVV 188, Disque 100) e o provedor nem é chamado. Remédio e dose recebem a
 *   recusa fixa, também sem chamar o provedor.
 * - **Dados da pessoa**: o pedido leva só o texto que ela escreveu nesta conversa aberta. Nunca o nome, o plano, os
 *   remédios, a agenda nem a escala (AC-R27-118). Por isso as respostas são as mesmas para todos e não citam recurso que
 *   depende de plano.
 * - **Memória**: o provedor não guarda nada. A conversa vive só na memória da tela e some ao sair dela (AC-R27-117).
 *
 * Antes de ligar um servidor de verdade: enviar o que a pessoa escreve a um operador fora do país é tratamento de dado
 * possivelmente sensível e pede base legal, contrato, aviso na política de privacidade e revisão do encarregado
 * (RN-LGPD-01, 02, 07 e 19). Fica fora desta rodada.
 */

/** Para onde um botão da resposta leva: uma tela do aplicativo, o "Fale conosco" ou a folha de um número de ajuda. */
export type AssistantTarget =
  | { kind: 'route'; path: string }
  | { kind: 'contact' }
  | { kind: 'number'; key: HelpNumberKey };

/** Um botão sob a resposta ("Abrir Hoje", "Fale conosco", "Ver o número do SAMU"). */
export interface AssistantAction {
  label: string;
  target: AssistantTarget;
}

/** Uma resposta do assistente. */
export interface AssistantReply {
  /** A intenção que a resposta atendeu (`unknown` quando não soube responder): serve ao provedor, na pergunta seguinte. */
  intent: string;
  /** O texto, em parágrafos curtos. Sem ponto de exclamação, sem emoji e sem promessa de resultado. */
  paragraphs: readonly string[];
  /** Os botões que levam à tela certa. */
  actions: readonly AssistantAction[];
  /** Até 4 perguntas sugeridas, que a tela mostra como botões. */
  suggestions: readonly string[];
}

/** Uma fala da conversa ABERTA (a que está na tela agora): o que a pessoa escreveu ou a intenção do que foi respondido. */
export interface AssistantTurn {
  role: 'user' | 'assistant';
  /** O texto da pessoa; nas falas do assistente, a intenção atendida. */
  text: string;
}

/** O que a tela manda ao provedor: só o texto desta pergunta e as falas da conversa aberta. Nenhum dado da pessoa. */
export interface AssistantRequest {
  text: string;
  history: readonly AssistantTurn[];
}

export interface HelpAssistantProvider {
  /** A fala de apresentação, com as primeiras sugestões (mostrada ao abrir e depois de "Limpar conversa"). */
  introduction(): AssistantReply;
  /**
   * Responde a uma pergunta. Uma promessa recusada vira, na tela, o erro de ação "Não foi possível responder agora."
   * A implementação NÃO pode guardar o que recebe.
   */
  reply(request: AssistantRequest): Promise<AssistantReply>;
}

/** A ficha de injeção do provedor. O padrão é o roteiro local de demonstração (AC-R27-111). */
export const HELP_ASSISTANT_PROVIDER = new InjectionToken<HelpAssistantProvider>('HELP_ASSISTANT_PROVIDER', {
  providedIn: 'root',
  factory: () => inject(DemoHelpAssistantProvider),
});
