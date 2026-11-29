/**
 * As frases de resultado do aplicativo do cuidador, em uma só lista: o "Copiar" (UX A.2.16, AC-CG-139, 161, 169), usado
 * por "Fale conosco", pela Ajuda agora, pelo Cartão, pela ficha do profissional e pela Família, e a frase ÚNICA de falha
 * de sistema (docs/22-rodada-ux.md, F.6, AC-R27-161).
 * Quem copia é `copyOrSelect` (`shared/ui/util/clipboard.ts`): se o navegador negar, o elemento fica selecionado.
 */
export const NUMBER_COPIED = 'Número copiado.';
export const EMAIL_COPIED = 'E-mail copiado.';
/** Com a área de transferência negada, o número fica selecionado e esta frase diz como copiar à mão. */
export const COPY_NUMBER_FAILED = 'Não foi possível copiar. Mantenha o dedo sobre o número e escolha Copiar.';
export const COPY_EMAIL_FAILED = 'Não foi possível copiar. Mantenha o dedo sobre o e-mail e escolha Copiar.';
export const COPY_TEXT_FAILED = 'Não foi possível copiar. Mantenha o dedo sobre o texto e escolha Copiar.';

/** As ações que a frase única de falha de sistema conhece (o verbo entra depois de "Não foi possível"). */
export type FailureAction =
  | 'salvar'
  | 'registrar'
  | 'enviar'
  | 'copiar'
  | 'marcar a conversa'
  | 'registrar a sua saída'
  | 'alterar o plano'
  | 'registrar o pedido'
  | 'retirar o pedido'
  | 'baixar o arquivo';

/**
 * A frase única de falha de sistema: "Não foi possível {ação}. Tente novamente. Se o problema continuar, fale conosco."
 * Toda tela usa esta função quando a falha não é de um campo e a causa é desconhecida. NUNCA mostre a mensagem crua de
 * uma exceção: só o texto de um erro de domínio conhecido (`MedicationError`, `DoseCheckError`...) pode ir para a tela.
 */
export function failureText(action: FailureAction = 'salvar'): string {
  return `Não foi possível ${action}. Tente novamente. Se o problema continuar, fale conosco.`;
}
