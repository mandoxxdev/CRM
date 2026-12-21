/**
 * Financeiro 2 (RN-F2.04/05, B1833) — as contas a pagar que nascem da nota, amarradas ao recebimento pela coluna `recebimento_id`.
 *
 * Todas as parcelas entram num INSERT so (ou todas, ou nenhuma), que tambem confere se o recebimento ja tem contas: se o processamento
 * cair entre a conta e o "Processado", a retomada encontra as que ja existem em vez de criar outras.
 */
const { dbAll, dbGet, dbRun } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { parcelasDaNota } = require('./condicaoPagamento');

const CONFERIR = 'Conferir o vencimento';

/** A coluna nasce na subida (index.js); aqui de novo, para nao depender da ordem. Idempotente. */
async function garantirVinculo(db) {
  const colunas = await dbAll(db, 'PRAGMA table_info(contas_pagar)');
  if (!colunas.length) return false;
  if (!colunas.some((c) => c.name === 'recebimento_id')) {
    await dbRun(db, 'ALTER TABLE contas_pagar ADD COLUMN recebimento_id INTEGER').catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
  }
  return true;
}

const contasDoRecebimento = (db, recebimentoId) => dbAll(db,
  'SELECT id, valor, data_vencimento, observacoes FROM contas_pagar WHERE recebimento_id = ? ORDER BY id', [recebimentoId]);

/** A falha ao ler o pedido nao pode travar a nota, que ja deu entrada no estoque: vale como "sem condicao", e a tela pede para conferir. */
async function condicaoDoPedido(db, pedidoId) {
  if (!pedidoId) return null;
  try {
    const p = await dbGet(db, 'SELECT * FROM pedidos_compra WHERE id = ?', [pedidoId]);
    return (p && p.condicao_pagamento) || null;
  } catch (e) {
    console.warn('[financeiro] condição de pagamento do pedido não lida:', e.message);
    return null;
  }
}

/** Cria (ou reencontra) as contas da nota. Sem a tabela do Financeiro -> `null`. */
async function gerarContasDaNota(db, rec) {
  if (!(await garantirVinculo(db))) return null;
  const condicao = await condicaoDoPedido(db, rec.pedido_compra_id);
  const { parcelas, conferir } = parcelasDaNota({ total: rec.valor_total_nota, condicao, emissao: rec.data_emissao_nf, entrada: rec.data_entrada_nf });
  const descricao = `NF ${rec.nota_fiscal}${rec.nota_serie ? `/${rec.nota_serie}` : ''} — ${rec.numero}`;
  const observacoes = [
    `Recebimento ${rec.numero}`,
    rec.chave_nfe ? `Chave NF-e: ${rec.chave_nfe}` : null,
    rec.pedido_compra_numero ? `Pedido: ${rec.pedido_compra_numero}` : null,
    condicao ? `Condição: ${String(condicao).trim()}` : null,
    conferir ? CONFERIR : null,
  ].filter(Boolean).join(' | ');
  const linhas = parcelas.map((p, i) => [
    parcelas.length > 1 ? `${descricao} (${i + 1}/${parcelas.length})` : descricao,
    rec.fornecedor_nome || rec.fornecedor_cnpj || 'Fornecedor', p.valor, p.vencimento, 'pendente', 'Material/Compras', observacoes, rec.id,
  ]);
  await dbRun(db, `INSERT INTO contas_pagar (descricao, fornecedor, valor, data_vencimento, status, categoria, observacoes, recebimento_id)
    SELECT * FROM (VALUES ${linhas.map(() => '(?,?,?,?,?,?,?,?)').join(', ')})
    WHERE NOT EXISTS (SELECT 1 FROM contas_pagar WHERE recebimento_id = ?)`, [...linhas.flat(), rec.id]);
  const contas = await contasDoRecebimento(db, rec.id);
  const aConferir = contas.find((c) => String(c.observacoes || '').includes(CONFERIR));
  return {
    contas: contas.map(({ id, valor, data_vencimento }) => ({ id, valor, data_vencimento })),
    aviso: aConferir ? avisoDeConferir(aConferir, rec, condicao) : null,
  };
}

function avisoDeConferir(conta, rec, condicao) {
  const dia = diaLocal.dataDoBancoBR(String(conta.data_vencimento || '').slice(0, 10));
  let motivo = 'a nota não está ligada a um pedido de compra';
  if (rec.pedido_compra_id) {
    motivo = condicao ? `a condição de pagamento do pedido ("${String(condicao).trim()}") não diz o prazo de forma clara` : 'o pedido de compra está sem condição de pagamento';
    if (condicao && require('./condicaoPagamento').diasDaCondicao(condicao)) motivo = 'a data de emissão da nota não serve para contar o prazo';
  }
  return `Confira o vencimento da conta a pagar: ficou em ${dia}, o dia da entrada, porque ${motivo}. Acerte em Financeiro → Contas a Pagar.`;
}

/** Quantas contas o recebimento tem (0 sem a coluna): a tela diz "3 contas a pagar", nao so a primeira. */
async function quantidadeDeContas(db, recebimentoId) {
  try {
    return (await dbGet(db, 'SELECT COUNT(*) AS n FROM contas_pagar WHERE recebimento_id = ?', [recebimentoId])).n;
  } catch (e) {
    return 0; // banco sem o Financeiro ou sem a coluna: a tela mostra a conta como antes
  }
}

module.exports = { gerarContasDaNota, quantidadeDeContas, CONFERIR };
