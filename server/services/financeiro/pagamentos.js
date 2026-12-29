/**
 * Financeiro 3 (Etapa 378; RN-F3.xx, B1893 a B1899) — a baixa em parte: cada conta a pagar ou a receber tem os seus pagamentos.
 *
 * Um pagamento guarda a data, o PRINCIPAL (o que abate a conta), os juros/multa e o desconto, em CENTAVOS inteiros (o valor da conta e REAL:
 * comparar 0,1 + 0,2 com 0,3 em ponto flutuante ja errou centavo nesta base), e quem lancou. O valor pago de fato e
 * principal + juros - desconto. A situacao da conta sai da soma do principal:
 *
 *   nenhum pagamento -> pendente;  soma < valor -> parcial;  soma = valor -> pago/recebido (com a data do ultimo pagamento).
 *
 * A soma nunca passa do valor: o INSERT confere no proprio comando (INSERT ... SELECT ... WHERE soma + novo <= valor). Sem transacao (uma
 * conexao so, um comando de cada vez), dois pagamentos ao mesmo tempo nao estouram: o segundo le a soma que o primeiro ja gravou.
 *
 * A conta paga ANTES desta etapa nao tem linha aqui (B1894): ela vale como UM pagamento do valor todo, na data da baixa (sem a data, no
 * vencimento, como o painel ja fazia). Nada e gravado para ela: `PAGAMENTOS_EFETIVOS` e os resumos leem as duas formas.
 */
const { dbAll, dbRun } = require('../almoxarifado/db');
const { STATUS_OU_PENDENTE } = require('./situacao');

const TABELA = 'financeiro_pagamentos';

const prontas = new WeakMap();
/** A tabela nasce aqui (e nao no index.js): os testes e o banco de producao passam pelo mesmo lugar. Idempotente, uma vez por banco. */
function garantirPagamentos(db) {
  if (!prontas.has(db)) {
    const p = (async () => {
      await dbRun(db, `CREATE TABLE IF NOT EXISTS ${TABELA} (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conta_tipo TEXT NOT NULL,
        conta_id INTEGER NOT NULL,
        data TEXT NOT NULL,
        principal_centavos INTEGER NOT NULL,
        juros_centavos INTEGER NOT NULL DEFAULT 0,
        desconto_centavos INTEGER NOT NULL DEFAULT 0,
        usuario_id INTEGER,
        usuario_nome TEXT,
        created_at TEXT DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now'))
      )`);
      await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_${TABELA}_conta ON ${TABELA} (conta_tipo, conta_id)`);
    })();
    p.catch(() => prontas.delete(db)); // falhou: a proxima chamada tenta de novo
    prontas.set(db, p);
  }
  return prontas.get(db);
}

/** O valor da conta em centavos, no SQL (`alias.valor` e REAL). */
const valorCentavos = (a) => `CAST(ROUND(${a}.valor * 100) AS INTEGER)`;
const dosPagamentos = (t, a) => `FROM ${TABELA} p WHERE p.conta_tipo = '${t.tabela}' AND p.conta_id = ${a}.id`;
/** Soma do principal lancado (sem a conta antiga). */
const somaPrincipal = (t, a) => `(SELECT COALESCE(SUM(p.principal_centavos), 0) ${dosPagamentos(t, a)})`;
const temPagamento = (t, a) => `EXISTS (SELECT 1 ${dosPagamentos(t, a)})`;
/** A conta paga antes da Etapa 378: quitada e sem linha de pagamento. */
const quitadaAntiga = (t, a) => `(${STATUS_OU_PENDENTE.replace('status', `${a}.status`)} = '${t.quitado}' AND NOT ${temPagamento(t, a)})`;

/** O principal ja pago, em centavos: a soma das linhas; a conta antiga quitada vale o valor todo. */
const pagoCentavos = (t, a) => `(CASE WHEN ${quitadaAntiga(t, a)} THEN ${valorCentavos(a)} ELSE ${somaPrincipal(t, a)} END)`;

/**
 * As colunas do resumo, para um SELECT sobre a tabela da conta com o alias `a`: `pago` (principal), `juros`, `desconto`, `valor_pago`
 * (o que saiu ou entrou de fato), `falta` (zero na cancelada e na quitada) e `pagamentos_qtd` (a conta antiga quitada conta 1).
 */
function colunasDoResumo(t, a) {
  const soma = (col) => `(SELECT COALESCE(SUM(p.${col}), 0) ${dosPagamentos(t, a)})`;
  const pago = pagoCentavos(t, a);
  const valorPago = `(CASE WHEN ${quitadaAntiga(t, a)} THEN ${valorCentavos(a)} ELSE ${soma('principal_centavos')} + ${soma('juros_centavos')} - ${soma('desconto_centavos')} END)`;
  const status = STATUS_OU_PENDENTE.replace('status', `${a}.status`);
  return [
    `${pago} / 100.0 AS pago`,
    `${soma('juros_centavos')} / 100.0 AS juros`,
    `${soma('desconto_centavos')} / 100.0 AS desconto`,
    `${valorPago} / 100.0 AS valor_pago`,
    `(CASE WHEN ${status} IN ('cancelado', '${t.quitado}') THEN 0 ELSE MAX(${valorCentavos(a)} - ${pago}, 0) END) / 100.0 AS falta`,
    `(CASE WHEN ${quitadaAntiga(t, a)} THEN 1 ELSE (SELECT COUNT(*) ${dosPagamentos(t, a)}) END) AS pagamentos_qtd`,
    // Etapa 385 (RN-385.03): o pagamento mais novo que a lista conhece (nulo sem pagamento) — o Desfazer baixa o manda de volta
    `(SELECT MAX(p.id) ${dosPagamentos(t, a)}) AS ultimo_pagamento_id`,
  ].join(', ');
}

/**
 * Os pagamentos de verdade de uma tabela, para o painel: as linhas e, para a conta antiga quitada, uma linha do valor todo no dia da baixa
 * (sem ele, no vencimento). Colunas: conta_id, dia (AAAA-MM-DD), principal, valor_pago (em centavos) e a categoria da conta.
 */
function pagamentosEfetivos(t) {
  const diaAntigo = `substr(COALESCE(NULLIF(TRIM(c.${t.dataBaixa}), ''), c.data_vencimento), 1, 10)`;
  // Etapa 380 (relatorio pelo dia do pagamento): + o id do pagamento (nulo na antiga), juros, desconto, descricao e pessoa da conta, e
  // `antiga` (1 = a conta quitada antes da 378, sem linha). Quem le escolhe as colunas: o painel continua lendo so as de antes.
  return `SELECT c.id AS conta_id, substr(p.data, 1, 10) AS dia, p.principal_centavos AS principal,
      p.principal_centavos + p.juros_centavos - p.desconto_centavos AS valor_pago, c.categoria AS categoria,
      p.id AS pagamento_id, p.juros_centavos AS juros, p.desconto_centavos AS desconto, c.descricao AS descricao, c.${t.pessoa} AS pessoa,
      0 AS antiga
    FROM ${TABELA} p JOIN ${t.tabela} c ON c.id = p.conta_id WHERE p.conta_tipo = '${t.tabela}'
    UNION ALL
    SELECT c.id, ${diaAntigo}, ${valorCentavos('c')}, ${valorCentavos('c')}, c.categoria, NULL, 0, 0, c.descricao, c.${t.pessoa}, 1
    FROM ${t.tabela} c WHERE ${quitadaAntiga(t, 'c')}`;
}

/**
 * Refaz a situacao da conta a partir dos pagamentos (depois de lancar ou desfazer um). Le a verdade a cada vez, entao dois recalculos
 * em qualquer ordem chegam ao mesmo lugar. A cancelada e a antiga quitada sem linha nao passam por aqui (o WHERE as deixa como estao).
 */
async function recalcular(db, t, id, agora) {
  const soma = somaPrincipal(t, t.tabela);
  const cheia = `${soma} >= ${valorCentavos(t.tabela)}`;
  await dbRun(db, `UPDATE ${t.tabela} SET
      status = CASE WHEN ${cheia} THEN '${t.quitado}' WHEN ${soma} > 0 THEN 'parcial' ELSE 'pendente' END,
      ${t.dataBaixa} = CASE WHEN ${cheia} THEN (SELECT MAX(p.data) ${dosPagamentos(t, t.tabela)}) ELSE NULL END,
      updated_at = ${agora}
    WHERE id = ? AND ${STATUS_OU_PENDENTE} <> 'cancelado'`, [id]);
}

/** Os pagamentos da conta, do mais antigo ao mais novo, em reais. */
async function listar(db, t, id) {
  const linhas = await dbAll(db, `SELECT id, data, principal_centavos, juros_centavos, desconto_centavos, usuario_nome, created_at
    FROM ${TABELA} WHERE conta_tipo = ? AND conta_id = ? ORDER BY id`, [t.tabela, id]);
  return linhas.map((l) => ({
    id: l.id,
    data: l.data,
    principal: l.principal_centavos / 100,
    juros: l.juros_centavos / 100,
    desconto: l.desconto_centavos / 100,
    valor_pago: (l.principal_centavos + l.juros_centavos - l.desconto_centavos) / 100,
    usuario_nome: l.usuario_nome,
    created_at: l.created_at,
  }));
}

module.exports = {
  TABELA, garantirPagamentos, colunasDoResumo, pagamentosEfetivos, recalcular, listar, valorCentavos, somaPrincipal, temPagamento, quitadaAntiga,
};
