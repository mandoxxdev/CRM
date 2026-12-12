/**
 * Etapa 329 (RN-PC.13b; RN-329.01 a 04, B133) — pedido de compra APROVADO que muda valor, quantidade ou fornecedor volta para aprovacao.
 *
 * Resposta do Compras (12/12/2026, pergunta 7): "Sim, quando muda o valor, a quantidade ou o fornecedor." A Etapa 320 (B127) tinha
 * descartado a volta; a resposta mudou a decisao.
 *
 * - RN-329.01: o `PUT` (`atualizarPedido`) compara, ANTES de escrever, o RETRATO do gravado com o do corpo: fornecedor, quantidade por
 *   material (multiconjunto, 6 casas — o mesmo material em duas linhas casa pela lista ordenada, nao pela posicao) e o valor total
 *   RECALCULADO dos dois lados pela mesma conta (`calcularTotaisPedido`, em centavos). Recalcular o gravado, e nao ler `valor_total`,
 *   evita a volta falsa do pedido legado com total gravado desatualizado (importados antes da Etapa 39, G13): editar so a observacao dele
 *   nao pode mandar para aprovacao. Mudou algo, o status gravado e de "aprovado ou depois" (`aprovado`, `enviado`, `recebido` — este so
 *   o manual, sem recebimento, porque o PUT de pedido recebido e recusado antes) e o status final tambem -> `pendente`, gravado NO MESMO
 *   `UPDATE` do cabecalho (sem transacao no modulo: um `UPDATE` separado depois das linhas deixaria, se algo falhasse no meio, o pedido
 *   aprovado com os valores novos). Vale para quem aprova tambem (B133).
 *   `enviado` gravado entra porque o comprador passa aprovado -> enviado pelo PATCH (a 320 nao barra) e, sem ele, editaria o valor em dois
 *   gestos sem nova aprovacao (achado da revisao do plano).
 * - RN-329.02: status do corpo `pendente`/`em_analise`/`rejeitado` e respeitado (decisao explicita, sem a linha da volta); pedido gravado
 *   `pendente`/`em_analise`/`rejeitado`/`cancelado` nao e afetado.
 * - RN-329.03: a linha `PEDIDO_VOLTOU_PARA_APROVACAO` na trilha do pedido, com o motivo; nao-fatal (`registrarAuditoriaDoAto`).
 */
const { dbAll } = require('../almoxarifado/db');
const { registrarAuditoriaDoAto } = require('../almoxarifado/audit');
const { calcularTotaisPedido } = require('./pedidoTotais');
const { normalizarUnidadeDeCompra } = require('./unidadeDeCompra');

const ROTULO_VOLTOU = 'Pedido voltou para aprovação';
/** "Aprovado ou depois dele": a mudanca de valor nao atravessa a aprovacao. */
const STATUS_APROVADO_OU_DEPOIS = ['aprovado', 'enviado', 'recebido'];

/** Na ordem em que o motivo os cita. */
const MOTIVO = {
  fornecedor: 'o fornecedor',
  itens: 'os itens (incluído ou retirado)',
  quantidade: 'a quantidade de um item',
  valor: 'o valor total',
};

const normalizar = (s) => String(s == null ? '' : s).trim().toLowerCase();
const centavos = (v) => Math.round((Number(v) || 0) * 100);
const qtd = (v) => Number((Number(v) || 0).toFixed(6));
const unidadeDaLinha = (l) => normalizarUnidadeDeCompra(l.unidade_compra) || '';

/** `{ fornecedor_id, centavos, itens: Map<material_id, number[] ordenado> }` a partir de linhas e encargos. */
function retrato(fornecedorId, linhas, encargos) {
  const itens = new Map();
  for (const l of linhas) {
    const k = String(l.material_id);
    if (!itens.has(k)) itens.set(k, []);
    // Etapa 330 (RN-330.06, B134): a quantidade vai com a unidade de compra — a mesma quantidade em outra unidade e outra quantidade.
    itens.get(k).push(`${unidadeDaLinha(l)}|${qtd(l.quantidade)}`);
  }
  for (const lista of itens.values()) lista.sort();
  return {
    fornecedor_id: fornecedorId == null || fornecedorId === '' ? null : Number(fornecedorId),
    centavos: centavos(calcularTotaisPedido(linhas, encargos).totais.total_geral),
    itens,
  };
}

/** O retrato do GRAVADO, so quando o status gravado e de "aprovado ou depois" (os outros nao sao afetados). */
async function retratoDoGravado(db, pedido, encargosGravados) {
  if (!STATUS_APROVADO_OU_DEPOIS.includes(normalizar(pedido.status))) return null;
  const linhas = await dbAll(db, `SELECT material_id, quantidade, valor_unitario, ipi_percentual, unidade_compra
    FROM itens_pedido_compra WHERE pedido_id = ?`, [pedido.id]);
  return retrato(pedido.fornecedor_id, linhas, encargosGravados);
}

/** As chaves de `MOTIVO` que mudaram entre os dois retratos, na ordem do motivo. */
function motivosDaVolta(antes, depois) {
  const motivos = [];
  if (antes.fornecedor_id !== depois.fornecedor_id) motivos.push('fornecedor');
  const mesmosMateriais = antes.itens.size === depois.itens.size
    && [...antes.itens.keys()].every((k) => depois.itens.has(k) && depois.itens.get(k).length === antes.itens.get(k).length);
  if (!mesmosMateriais) motivos.push('itens');
  const quantidadeMudou = [...antes.itens.entries()].some(([k, lista]) => {
    const nova = depois.itens.get(k);
    return nova && nova.length === lista.length && lista.some((q, i) => q !== nova[i]);
  });
  if (quantidadeMudou) motivos.push('quantidade');
  if (antes.centavos !== depois.centavos) motivos.push('valor');
  return motivos;
}

function juntar(partes) {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}`;
}

const textoDoMotivo = (motivos) => `Voltou para aprovação: mudou ${juntar(motivos.map((m) => MOTIVO[m]))}.`;

/**
 * O motivo da volta (texto) ou `null`. `retratoAntes` nulo = status gravado fora de "aprovado ou depois". O status final e o do corpo,
 * ou o gravado se ausente; fora de "aprovado ou depois" (pendente, em analise, rejeitado) a decisao explicita e respeitada.
 */
function motivoDaVolta(retratoAntes, statusFinal, fornecedorId, itensResolvidos, encargos) {
  if (!retratoAntes) return null;
  if (!STATUS_APROVADO_OU_DEPOIS.includes(normalizar(statusFinal))) return null;
  const motivos = motivosDaVolta(retratoAntes, retrato(fornecedorId, itensResolvidos, encargos));
  return motivos.length ? textoDoMotivo(motivos) : null;
}

/** A linha da volta na trilha do pedido; nao derruba o 200. */
async function registrarVolta(db, pedido, motivo, user) {
  return registrarAuditoriaDoAto(db, {
    entidade: 'pedido_compra',
    entidade_id: pedido.id,
    acao: 'PEDIDO_VOLTOU_PARA_APROVACAO',
    usuario_id: user && user.id,
    usuario_nome: user && (user.nome || user.email),
    dados_anteriores: { status: pedido.status },
    dados_novos: { status: 'pendente', motivo },
    justificativa: `Pedido ${pedido.numero || pedido.id}: ${motivo}`,
  });
}

module.exports = {
  ROTULO_VOLTOU, STATUS_APROVADO_OU_DEPOIS, MOTIVO,
  retrato, retratoDoGravado, motivosDaVolta, textoDoMotivo, motivoDaVolta, registrarVolta,
};
