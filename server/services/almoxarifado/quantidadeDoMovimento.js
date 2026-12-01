/**
 * Etapa 296 (D (295) 1, RN-296.04/.06, B1700) — o numero de uma movimentacao como as telas mostram, para o relatorio Historico de
 * movimentacoes e a planilha.
 *
 * COPIA, em outro runtime, da regua do cliente `client/src/components/almoxarifado/quantidadeDoMovimento.js` (Etapa 295, `numero`): o AJUSTE
 * (e o AJUSTE_INVENTARIO) grava em `quantidade` o NOVO TOTAL; com o saldo mudando, o numero e |depois − antes|; com o total parado
 * (transferencia, bloqueio), a quantidade gravada. O servidor nao importa o ESM do cliente; os testes `historicoNumeroDoAjuste.api.test.js`
 * (RN-296.06) e `estornoDoAjusteParado.api.test.js` (RN-300.04) leem o arquivo do cliente e comparam as duas numa tabela de casos — mudar uma
 * sem a outra fica vermelho.
 */
const { dbAll } = require('./db');

const TIPOS_AJUSTE = ['AJUSTE', 'AJUSTE_INVENTARIO'];

function numeroDoMovimento(m) {
  const delta = Math.round(((Number(m.saldo_posterior) || 0) - (Number(m.saldo_anterior) || 0)) * 1e6) / 1e6;
  // Etapa 296 (Fase 5): o Ajuste que nao muda o total grava o total (ou a prateleira) — nao moveu nada: 0, nao a gravada.
  // Etapa 300 (D (298) 2, RN-300.01, B1704): o ESTORNO desse Ajuste copia o total e tambem fica parado — conta pelo tipo do original
  // (`tipo_original`, de `anexarTipoDoOriginal`); sem original achado, a gravada, como antes.
  if (delta === 0) {
    const tipo = m.tipo === 'ESTORNO' ? m.tipo_original : m.tipo;
    return TIPOS_AJUSTE.includes(tipo) ? 0 : m.quantidade;
  }
  return Math.abs(delta);
}

/**
 * Etapa 300 (D (298) 2, RN-300.03, B1704) — o tipo do movimento que cada linha ESTORNO desfez, em `tipo_original` (null nas outras linhas e no
 * estorno sem original achado). O vinculo e `movimento_estorno_id` no original (gravado so quando o estorno concluiu). Uma consulta por bloco de
 * ate 500 estornos (sem N+1; sem indice na coluna, mas so as linhas ESTORNO entram). Aditivo, so leitura — as portas do painel, da tela
 * Movimentacoes, do Extrato e do relatorio (que apaga o campo depois de contar).
 */
async function anexarTipoDoOriginal(db, rows) {
  if (!Array.isArray(rows)) return rows;
  const ids = rows.filter((r) => r && r.tipo === 'ESTORNO').map((r) => r.id);
  const porEstorno = new Map();
  for (let i = 0; i < ids.length; i += 500) {
    const bloco = ids.slice(i, i + 500);
    // eslint-disable-next-line no-await-in-loop
    const originais = await dbAll(db, `SELECT movimento_estorno_id, tipo FROM movimentacoes_almoxarifado
      WHERE movimento_estorno_id IN (${bloco.map(() => '?').join(',')})`, bloco);
    for (const o of originais) porEstorno.set(o.movimento_estorno_id, o.tipo);
  }
  for (const r of rows) if (r) r.tipo_original = r.tipo === 'ESTORNO' ? (porEstorno.get(r.id) ?? null) : null;
  return rows;
}

/**
 * Etapa 300 (D (299) 3, RN-300.04/.05, B1704) — COPIA do `numeroPtBr` do cliente (Etapa 296): fracao com virgula, milhar com ponto ("1,5",
 * "1.500"), ate 6 casas, o zero sem sinal. Para o TEXTO das mensagens (as recusas de saldo); nunca para campo numerico do JSON.
 */
function numeroPtBr(n) {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const r = Math.round(v * 1e6) / 1e6;
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { maximumFractionDigits: 6 });
}

/** Etapa 300 — COPIA do `numeroPtBrFixo` do cliente (Etapa 298): numero fixo de casas em pt-BR ("10,00", "92,31"). */
function numeroPtBrFixo(n, casas) {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const r = Number(v.toFixed(casas));
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

module.exports = { numeroDoMovimento, anexarTipoDoOriginal, numeroPtBr, numeroPtBrFixo };
