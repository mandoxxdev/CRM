/** Etapa 375 (B1846, B1847): o texto do que ja chegou do pedido. A conta e do servidor (`recebido` na lista e no pedido aberto). */
const numero = (v) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });

export const recebidoDe = (recebido, pedido, unidade) => `${numero(recebido)} de ${numero(pedido)} ${unidade || ''}`.trim();

/** "40 de 100 kg"; com unidades diferentes no pedido, "1 de 3 itens (1 em parte)". */
export function textoDoRecebido(r) {
  if (!r || !r.itens) return '-';
  if (r.unidade !== null) return recebidoDe(r.recebido, r.pedido, r.unidade);
  return `${r.completos} de ${r.itens} itens${r.em_parte ? ` (${r.em_parte} em parte)` : ''}`;
}
