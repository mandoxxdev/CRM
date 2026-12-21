/** Etapa 375 (B1848 a B1850): a solicitação de compra de um setor (material de escritório) que vira pedido de compra. */
const STATUS = {
  pendente: 'pendente', aprovado: 'aprovado', rejeitado: 'rejeitado', em_analise: 'em análise', enviado: 'enviado', recebido: 'recebido', cancelado: 'cancelado',
};

export const LITERAL_FALHA_SOLICITACAO = 'Não foi possível carregar a solicitação.';
export const urlDoPedidoNovo = (id) => `/compras/pedidos/novo?solicitacao_setor=${id}`;

/** "Pedido 000123 (pendente)" */
export const rotuloDoPedido = (s) => `Pedido ${s.pedido_numero} (${STATUS[s.pedido_status] || s.pedido_status})`;

/** "3 cx" */
export const quantidadePedida = (it) => `${Number(it.quantidade).toLocaleString('pt-BR')} ${it.unidade || ''}`.trim();

/** Quem pediu em caixa e o cadastro controla em unidade: o número veio copiado, e só o comprador sabe quantas são. */
export function avisosDeUnidade(itens) {
  const u = (v) => String(v || '').trim().toUpperCase();
  return itens.filter((it) => u(it.unidade) && u(it.unidade) !== u(it.material.unidade))
    .map((it) => `Confira a quantidade de ${it.nome}: a solicitação pede ${quantidadePedida(it)} e o material é controlado em ${it.material.unidade}.`);
}
