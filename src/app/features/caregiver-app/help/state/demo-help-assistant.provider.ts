import { Injectable } from '@angular/core';
import { ASSISTANT_INTRODUCTION, demoReply } from './assistant-script';
import type { AssistantReply, AssistantRequest, HelpAssistantProvider } from './help-assistant';

/**
 * O provedor de DEMONSTRAÇÃO do Assistente de ajuda (rodada de 27/11/2026, ponto 10): responde com o roteiro local
 * (`assistant-script.ts`). Não faz nenhuma requisição de rede, não lê nenhum dado da pessoa e não guarda nada: cada
 * resposta sai só do texto recebido e das falas da conversa aberta que a tela manda junto.
 *
 * É a implementação padrão da ficha `HELP_ASSISTANT_PROVIDER`. No produto ela dá lugar a um provedor que chama um
 * servidor da Nexus (ver o ponto de troca em `help-assistant.ts`).
 */
@Injectable({ providedIn: 'root' })
export class DemoHelpAssistantProvider implements HelpAssistantProvider {
  introduction(): AssistantReply {
    return ASSISTANT_INTRODUCTION;
  }

  reply(request: AssistantRequest): Promise<AssistantReply> {
    return Promise.resolve(demoReply(request.text, request.history));
  }
}
