/**
 * Compras 1 (Etapa 375; B1851, B1852) — o aviso a quem recebe o material de um pedido que o Compras nao aprovou. So avisa: o recebimento
 * segue igual.
 *
 * Nao existe chave "usar aprovacao". Avisar em todo pedido *Pendente* ensinaria a ignorar o aviso onde ninguem aprova pedidos; por isso o
 * pendente so avisa quando a aprovacao esta EM USO: algum pedido foi aprovado ou recusado nos ultimos 90 dias. O recusado e o cancelado
 * avisam sempre: alguem decidiu aquele pedido.
 */
const { dbGet } = require('../almoxarifado/db');

const DIAS_EM_USO = 90;
const AVISO_PENDENTE = 'Este pedido ainda não foi aprovado pelo Compras. Você pode receber, mas avise o Compras.';
const AVISO_RECUSADO = 'Este pedido foi recusado na aprovação do Compras. Você pode receber, mas confirme com o Compras antes.';
const AVISO_CANCELADO = 'Este pedido foi cancelado pelo Compras. Você pode receber, mas confirme com o Compras antes.';

/** Pelo status de hoje ou pela trilha: o pedido aprovado que depois virou *Enviado* ou *Recebido* tambem conta. */
async function aprovacaoEmUso(db) {
  const r = await dbGet(db, `SELECT
      EXISTS (SELECT 1 FROM pedidos_compra WHERE LOWER(TRIM(status)) IN ('aprovado', 'rejeitado')
        AND COALESCE(updated_at, created_at) >= datetime('now', ?))
      OR EXISTS (SELECT 1 FROM auditoria_log_almoxarifado WHERE entidade = 'pedido_compra' AND created_at >= datetime('now', ?)
        AND (dados_novos LIKE '%"status":"aprovado"%' OR dados_novos LIKE '%"status":"rejeitado"%')) AS em_uso`,
  [`-${DIAS_EM_USO} days`, `-${DIAS_EM_USO} days`]);
  return r.em_uso === 1;
}

/** A frase, ou null quando nao ha o que avisar. */
async function avisoDeAprovacao(db, status) {
  const s = String(status || 'pendente').trim().toLowerCase();
  if (s === 'rejeitado') return AVISO_RECUSADO;
  if (s === 'cancelado') return AVISO_CANCELADO;
  if (['pendente', 'em_analise'].includes(s) && await aprovacaoEmUso(db)) return AVISO_PENDENTE;
  return null;
}

module.exports = { avisoDeAprovacao, aprovacaoEmUso, AVISO_PENDENTE, AVISO_RECUSADO, AVISO_CANCELADO };
