/**
 * Etapa 306 (RN-306.05/06, B106) — o formato do e-mail da ficha do fornecedor. Só aviso: o servidor não confere formato
 * (`server/services/compras/schemas.js`, "sem `.email()`"), e o cadastro antigo salva como está.
 *
 * Vários endereços separados por `;` ou `,` são aceitos — cada pedaço é conferido sozinho.
 */
// Um `@`, nada de espaço, domínio com ponto e sem ponto no começo, no fim ou repetido.
const FORMATO_EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function emailsForaDoFormato(texto) {
  return String(texto || '')
    .split(/[;,]/)
    .map((p) => p.trim())
    .filter((p) => p !== '' && !FORMATO_EMAIL.test(p));
}

export const avisoEmailForaDoFormato = (pedacos) => `E-mail fora do formato: ${pedacos.join(', ')}. Confira antes de salvar.`;
