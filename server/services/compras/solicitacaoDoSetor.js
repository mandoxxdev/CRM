/**
 * Compras 1 (Etapa 375; B1848 a B1850) — a solicitacao de compra dos setores (material de escritorio; tabela `solicitacoes_compra`) que vira
 * pedido de compra. NAO e a solicitacao da reposicao do Almoxarifado (`solicitacoes_compra_almoxarifado`, `solicitacao_id` no pedido): no
 * corpo do pedido esta aqui vem como `solicitacao_setor_id`.
 *
 * - A ligacao e `solicitacoes_compra.pedido_id`. O pedido que vale e o que existe e nao esta cancelado; cancelado ou excluido, a solicitacao
 *   pode gerar outro. Tudo derivado na leitura: cancelar ou excluir o pedido nao precisa mexer na solicitacao.
 * - O item do pedido exige um material do cadastro do Almoxarifado, e o material de escritorio e outro cadastro. O que tem o MESMO nome (sem
 *   acento e sem caixa) de um so material ativo vem escolhido; o resto a tela lista para o comprador escolher. Nenhum material e criado aqui.
 */
const { dbGet, dbAll, dbRun } = require('../almoxarifado/db');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { isSystemAdmin } = require('../systemPermissions');
const pedidoCompraService = require('./pedidoCompraService');

const NAO_ENCONTRADA = 'Solicitação de compra não encontrada';
const ROTULO = { pendente: 'pendente', aprovada: 'aprovada', rejeitada: 'rejeitada', cancelada: 'cancelada' };
// Etapa 379 (RN-379.06, B1906): quem fez a solicitacao nao a aprova; o administrador do sistema pode. Rejeitar a propria continua.
const PROPRIA = 'Você fez esta solicitação e não pode aprová-la. Peça a outra pessoa do Compras.';
const naoAprovada = (s) => `A solicitação #${s.id} está ${ROTULO[s.status] || s.status}. Só a solicitação aprovada gera pedido.`;
const jaVirouPedido = (s) => `A solicitação #${s.id} já virou o pedido ${s.pedido_numero}. Para gerar outro, cancele esse pedido antes.`;

/** As colunas do pedido na leitura da solicitacao (`sc`), com o `LEFT JOIN` delas. Vem depois do `sc.*`: o id do pedido excluido le null. */
const COLUNAS_DO_PEDIDO = `p.id AS pedido_id, p.numero AS pedido_numero, p.status AS pedido_status,
  CASE WHEN sc.status = 'aprovada' AND (p.id IS NULL OR p.status = 'cancelado') THEN 1 ELSE 0 END AS pode_gerar_pedido`;
const JOIN_DO_PEDIDO = 'LEFT JOIN pedidos_compra p ON p.id = sc.pedido_id';

/** O id que veio na URL ou no corpo: so inteiro positivo ('12abc' nao e 12). */
function lerId(v) {
  const id = /^\d{1,15}$/.test(String(v)) ? Number(v) : 0;
  if (!id) throw recusa(NAO_ENCONTRADA, 404);
  return id;
}

async function lerSolicitacao(db, idBruto) {
  const s = await dbGet(db, `SELECT sc.*, ${COLUNAS_DO_PEDIDO} FROM solicitacoes_compra sc ${JOIN_DO_PEDIDO} WHERE sc.id = ?`, [lerId(idBruto)]);
  if (!s) throw recusa(NAO_ENCONTRADA, 404);
  return s;
}

/** A solicitacao que pode gerar pedido agora, ou a recusa com o motivo. */
async function exigirQueGerePedido(db, id) {
  const s = await lerSolicitacao(db, id);
  if (s.status !== 'aprovada') throw recusa(naoAprovada(s), 409);
  if (!s.pode_gerar_pedido) throw recusa(jaVirouPedido(s), 409);
  return s;
}

const nomeNormalizado = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** O que a tela precisa para abrir o pedido novo preenchido. So leitura. */
async function dadosParaOPedido(db, id) {
  const s = await exigirQueGerePedido(db, id);
  const itens = await dbAll(db, 'SELECT id, nome, descricao, unidade, quantidade, valor_unitario FROM solicitacoes_compra_itens WHERE solicitacao_id = ? ORDER BY id', [s.id]);
  const porNome = new Map();
  const materiais = await dbAll(db, `SELECT id, codigo, COALESCE(nome, descricao) AS descricao, unidade, ncm, peso_unitario, ipi_percentual
    FROM materiais_almoxarifado WHERE COALESCE(ativo, 1) = 1`);
  materiais.forEach((m) => { const n = nomeNormalizado(m.descricao); porNome.set(n, porNome.has(n) ? null : m); });
  return {
    solicitacao: { id: s.id, setor: s.setor, titulo: s.titulo },
    itens: itens.map((it) => ({ ...it, material: porNome.get(nomeNormalizado(it.nome)) || null })),
  };
}

/**
 * Cria o pedido e o liga a solicitacao. Quem decide e o `WHERE` da ligacao: de dois pedidos da mesma solicitacao ao mesmo tempo, um liga; o
 * outro e desfeito e recebe a recusa (o mesmo desenho do pedido gerado da cotacao).
 */
async function criarPedidoDaSolicitacao(db, dados, user) {
  const s = await exigirQueGerePedido(db, dados.solicitacao_setor_id);
  const pedido = await pedidoCompraService.criarPedido(db, dados, user);
  const r = await dbRun(db, `UPDATE solicitacoes_compra SET pedido_id = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = 'aprovada'
      AND NOT EXISTS (SELECT 1 FROM pedidos_compra p WHERE p.id = solicitacoes_compra.pedido_id AND p.status <> 'cancelado')`, [pedido.id, s.id]);
  if (r.changes) return pedido;
  await pedidoCompraService.excluirPedido(db, pedido.id, user);
  await exigirQueGerePedido(db, s.id);
  throw recusa(`A solicitação #${s.id} mudou enquanto o pedido era salvo. Atualize a tela e tente de novo.`, 409);
}

/** Aprova ou rejeita. So a pendente: a decisao de quem chegou primeiro nao e trocada pela de quem estava com a tela velha. */
async function decidir(db, idBruto, { acao, motivo }, user) {
  const usuarioId = user.id;
  const id = lerId(idBruto);
  const status = { aprovar: 'aprovada', rejeitar: 'rejeitada' }[acao];
  if (!status) throw recusa('Ação inválida');
  // RN-379.06: a conferencia vai no proprio UPDATE (quem pediu nao muda entre a leitura e a gravacao, mas assim nao ha leitura a mais).
  const outroAprova = status === 'aprovada' && !isSystemAdmin(user);
  const r = await dbRun(db, `UPDATE solicitacoes_compra SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pendente'
    ${outroAprova ? 'AND solicitante_usuario_id IS NOT ?' : ''}`, outroAprova ? [status, id, usuarioId] : [status, id]);
  if (!r.changes) {
    const s = await lerSolicitacao(db, id);
    if (outroAprova && s.status === 'pendente' && Number(s.solicitante_usuario_id) === Number(usuarioId)) throw recusa(PROPRIA, 403);
    throw recusa(`A solicitação #${s.id} já está ${ROTULO[s.status] || s.status}. Atualize a tela.`, 409);
  }
  await dbRun(db, 'INSERT INTO solicitacoes_compra_decisoes (solicitacao_id, decisor_usuario_id, acao, motivo) VALUES (?, ?, ?, ?)',
    [id, usuarioId, acao, String(motivo || '').trim() || null]);
  return { message: 'Decisão registrada', status };
}

module.exports = { COLUNAS_DO_PEDIDO, JOIN_DO_PEDIDO, lerSolicitacao, dadosParaOPedido, criarPedidoDaSolicitacao, decidir, NAO_ENCONTRADA };
