/**
 * Etapa 367 (RN-367.05 e 08, B150) — o que a tela Pedidos de cotação, a aba Cotações e o formulário da cotação dividem: o prazo vencido,
 * o filtro pela URL e os ids da comparação do pedido. Puro.
 * (Nome diferente de `PedidosDeCotacao.js` de propósito: no Windows `pedidosDeCotacao.js` e a tela seriam o MESMO arquivo.)
 */
import { MIN_COMPARAR, MAX_COMPARAR } from './comparacaoDeCotacoes';

export const LITERAL_PRAZO_VENCIDO = 'Prazo vencido';
export const LITERAL_POUCAS_PARA_COMPARAR = 'O pedido precisa de pelo menos 2 cotações para comparar';
export const LITERAL_COMPARAR_DO_PEDIDO = 'Comparar as cotações deste pedido';
export const avisoMaisDeSeis = (n) => `O pedido tem ${n} cotações; a comparação abriu as ${MAX_COMPARAR} mais recentes. `
  + 'Para escolher outras, marque-as na lista e use "Comparar cotações".';

/** Data LOCAL (nunca `toISOString()`, que é UTC: das 21h à meia-noite viraria amanhã). */
export const hojeLocalISO = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** RN-367.05: vencido = prazo ANTES de hoje; o próprio dia do prazo ainda vale. Sem prazo, nunca vence. */
export function prazoVencido(prazo, hojeISO) {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(prazo || ''));
  return Boolean(m && hojeISO && m[1] < hojeISO);
}

/** O nome no select do filtro e do formulário, com o aviso do vencido. */
export const rotuloDoPedidoDeCotacao = (p, hojeISO) => (prazoVencido(p.prazo, hojeISO) ? `${p.nome} — prazo vencido` : p.nome);

/** O filtro vive na URL (`?pedido_cotacao=N`): inteiro positivo ou null (lixo na URL = sem filtro, nunca um 400 do servidor). */
export function pedidoDaBusca(search) {
  const v = new URLSearchParams(search || '').get('pedido_cotacao') || '';
  return /^\d+$/.test(v) && Number(v) > 0 ? Number(v) : null;
}
export const urlDaAbaDoPedido = (id) => (id ? `/compras/cotacoes?pedido_cotacao=${id}` : '/compras/cotacoes');

/**
 * RN-367.08: os ids da comparação, na ordem da lista do servidor (cadastro mais novo primeiro). Mais de 6 → os 6 primeiros e o aviso
 * (B150 (5)); menos de 2 → `erro`.
 */
export function idsParaComparar(cotacoes) {
  const ids = (Array.isArray(cotacoes) ? cotacoes : []).map((c) => c.id);
  if (ids.length < MIN_COMPARAR) return { ids: [], erro: LITERAL_POUCAS_PARA_COMPARAR, aviso: null };
  if (ids.length > MAX_COMPARAR) return { ids: ids.slice(0, MAX_COMPARAR), erro: null, aviso: avisoMaisDeSeis(ids.length) };
  return { ids, erro: null, aviso: null };
}
