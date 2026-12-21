/**
 * Compras 1 (Etapa 375; B1846, B1847) — quanto ja chegou de cada pedido de compra, para a lista e para o pedido aberto.
 *
 * - A quantidade do pedido e a recebida estao na mesma unidade, a de COMPRA: o recebimento baixa a linha nela (B144, Etapa 349).
 * - Uma unidade so no pedido inteiro: a soma ("40 de 100 kg"). Unidades diferentes nao se somam: contam-se os itens completos.
 * - Completo e por MATERIAL, a mesma regua do recebimento (`pedidoCompraSaldoSql`): o excesso de um material nao paga a falta de outro, e
 *   por isso o recebido da soma tambem para no pedido de cada material.
 * - Linha sem material (frete, servico) nao entra no estoque e fica fora, como na regua do recebimento.
 */
const { dbAll } = require('../almoxarifado/db');
const { EPSILON_DIVERGENCIA } = require('../almoxarifado/divergencia');
const { rotuloDaUnidadeDeCompra } = require('./unidadeDeCompra');

const seisCasas = (v) => Math.round(v * 1e6) / 1e6;
const unidadeDaLinha = (l) => rotuloDaUnidadeDeCompra(l.unidade_compra) || String(l.unidade || '').trim();

/** `{ itens, completos, em_parte, pedido, recebido, unidade }`; `pedido`, `recebido` e `unidade` sao null com unidades diferentes. */
function resumirRecebido(linhas) {
  const materiais = new Map();
  const unidades = new Map();
  for (const l of linhas) {
    if (l.material_id === null || l.material_id === undefined) continue;
    const m = materiais.get(l.material_id) || { linhas: 0, pedido: 0, recebido: 0 };
    m.linhas += 1;
    m.pedido += Number(l.quantidade) || 0;
    m.recebido += Number(l.quantidade_recebida) || 0;
    materiais.set(l.material_id, m);
    const unidade = unidadeDaLinha(l);
    if (!unidades.has(unidade.toLowerCase())) unidades.set(unidade.toLowerCase(), unidade);
  }
  const r = { itens: 0, completos: 0, em_parte: 0, pedido: 0, recebido: 0, unidade: [...unidades.values()][0] || '' };
  for (const m of materiais.values()) {
    r.itens += m.linhas;
    if (m.pedido > 0 && m.pedido - m.recebido <= EPSILON_DIVERGENCIA) r.completos += m.linhas;
    else if (m.recebido > EPSILON_DIVERGENCIA) r.em_parte += m.linhas;
    r.pedido += m.pedido;
    r.recebido += Math.min(m.pedido, Math.max(0, m.recebido));
  }
  if (unidades.size > 1) return { ...r, pedido: null, recebido: null, unidade: null };
  return { ...r, pedido: seisCasas(r.pedido), recebido: seisCasas(r.recebido) };
}

/** O resumo de cada pedido da lista, com UMA consulta para todos: Map(id do pedido -> resumo). */
async function recebidoDosPedidos(db, ids) {
  if (!ids.length) return new Map();
  const linhas = await dbAll(db, `SELECT pedido_id, material_id, quantidade, quantidade_recebida, unidade, unidade_compra
    FROM itens_pedido_compra WHERE pedido_id IN (SELECT value FROM json_each(?)) ORDER BY item_numero, id`, [JSON.stringify(ids)]);
  const porPedido = new Map(ids.map((id) => [id, []]));
  linhas.forEach((l) => porPedido.get(l.pedido_id).push(l));
  return new Map([...porPedido].map(([id, itens]) => [id, resumirRecebido(itens)]));
}

/**
 * Etapa 378 (B1878): o pedido ainda tem o que receber — algum item com material nao completo (`completos < itens`, a regua acima) e o pedido
 * nao foi cancelado nem rejeitado (nesses nao se espera mais nada). Sem item com material (`itens` 0) nao ha o que esperar no estoque.
 * O status `recebido` NAO sai: se ele tem item nao completo, a falta e real e e justamente o que o filtro existe para mostrar.
 */
const STATUS_SEM_ESPERA = ['cancelado', 'rejeitado'];
function faltaReceber(pedido) {
  const r = pedido && pedido.recebido;
  return Boolean(r && r.itens > 0 && r.completos < r.itens && !STATUS_SEM_ESPERA.includes(pedido.status));
}

module.exports = { resumirRecebido, recebidoDosPedidos, faltaReceber };
