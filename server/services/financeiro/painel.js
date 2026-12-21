/**
 * Financeiro 1 (B1829) — os numeros do Painel Financeiro. Saiu do `index.js` (que nenhum teste carrega) para ganhar uma regra so do mes:
 *
 *   a conta paga ou recebida conta UMA vez, no mes da baixa (data do pagamento/recebimento); sem essa data, no do vencimento.
 *
 * Antes: a recebida contava pela data do recebimento OU do vencimento — a que venceu em novembro e foi recebida em dezembro somava nos dois
 * meses; e o grafico a punha no mes do vencimento, diferente do cartao. A paga sem data nao contava em mes nenhum.
 *
 * O que NAO mudou (Etapa 164): a receita do grafico soma tambem as pendentes e parciais com vencimento ate hoje; as vencidas dos cartoes
 * contam pendentes e parciais; hoje/mes/ano padrao de Brasilia; `mes` fora de 1 a 12 passa como veio.
 */
const { dbGet, dbAll } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { STATUS_OU_PENDENTE } = require('./situacao');

const NOMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const dois = (n) => String(n).padStart(2, '0');
const arredondar = (v) => Math.round((Number(v) || 0) * 100) / 100;
const variacaoDe = (atual, antes) => (antes > 0 ? ((atual - antes) / antes) * 100 : (atual > 0 ? 100 : 0));

/** `AAAA-MM-DD` em que a conta com baixa entra na conta do mes. */
const diaDaBaixa = (coluna) => `substr(COALESCE(NULLIF(TRIM(${coluna}), ''), data_vencimento), 1, 10)`;
const RECEBIDA_EM = diaDaBaixa('data_recebimento');
const PAGA_EM = diaDaBaixa('data_pagamento');
const EM_ABERTO = `${STATUS_OU_PENDENTE} IN ('pendente', 'parcial')`;
const VENCE_EM = 'substr(data_vencimento, 1, 10)';

async function painelDoFinanceiro(db, query = {}) {
  const hoje = diaLocal.hojeLocalISO();
  const ano = parseInt(query.ano, 10) || Number(hoje.slice(0, 4));
  const mesPedido = parseInt(query.mes, 10);
  const mes = Number.isNaN(mesPedido) ? Number(hoje.slice(5, 7)) : mesPedido;
  const anoMes = `${ano}-${dois(mes)}`;
  const anoMesAnterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${dois(mes - 1)}`;

  const soma = async (tabela, emQueDia, quitado, noMes) => arredondar((await dbGet(db,
    `SELECT SUM(valor) AS total FROM ${tabela} WHERE status = ? AND substr(${emQueDia}, 1, 7) = ?`, [quitado, noMes])).total);
  const emAberto = async (tabela) => {
    const l = await dbGet(db, `SELECT SUM(valor) AS total, COUNT(*) AS count,
      SUM(CASE WHEN TRIM(COALESCE(data_vencimento, '')) <> '' AND ${VENCE_EM} < ? THEN 1 ELSE 0 END) AS vencidas
      FROM ${tabela} WHERE ${EM_ABERTO}`, [hoje]);
    return { total: arredondar(l.total), count: l.count, vencidas: l.vencidas || 0 };
  };

  const [receitaMensal, receitaMesAnt, despesasMensal, despesasMesAnt, contasReceber, contasPagar, saldo, receitas, despesas, categorias] = await Promise.all([
    soma('contas_receber', RECEBIDA_EM, 'recebido', anoMes),
    soma('contas_receber', RECEBIDA_EM, 'recebido', anoMesAnterior),
    soma('contas_pagar', PAGA_EM, 'pago', anoMes),
    soma('contas_pagar', PAGA_EM, 'pago', anoMesAnterior),
    emAberto('contas_receber'),
    emAberto('contas_pagar'),
    dbGet(db, 'SELECT SUM(saldo) AS total FROM bancos'),
    dbAll(db, `SELECT substr(em, 6, 2) AS mes, SUM(valor) AS total FROM (
        SELECT valor, CASE WHEN status = 'recebido' THEN ${RECEBIDA_EM} ELSE ${VENCE_EM} END AS em FROM contas_receber
        WHERE status = 'recebido' OR (${EM_ABERTO} AND ${VENCE_EM} <= ?)
      ) WHERE substr(em, 1, 4) = ? GROUP BY 1`, [hoje, String(ano)]),
    dbAll(db, `SELECT substr(${PAGA_EM}, 6, 2) AS mes, SUM(valor) AS total FROM contas_pagar
      WHERE status = 'pago' AND substr(${PAGA_EM}, 1, 4) = ? GROUP BY 1`, [String(ano)]),
    dbAll(db, `SELECT COALESCE(NULLIF(TRIM(categoria), ''), 'Outros') AS nome, SUM(valor) AS total FROM contas_pagar
      WHERE status = 'pago' AND substr(${PAGA_EM}, 1, 7) = ? GROUP BY 1`, [anoMes]),
  ]);

  const porMes = (linhas) => Object.fromEntries(linhas.map((l) => [l.mes, arredondar(l.total)]));
  const receitaPorMes = porMes(receitas);
  const despesaPorMes = porMes(despesas);
  const chartReceitasDespesas = NOMES.map((nome, i) => ({
    mes: dois(i + 1), nome, receita: receitaPorMes[dois(i + 1)] || 0, despesa: despesaPorMes[dois(i + 1)] || 0,
  }));
  let acumulado = 0;
  const chartSaldo = chartReceitasDespesas.map((m) => {
    acumulado = arredondar(acumulado + m.receita - m.despesa);
    return { mes: m.nome, saldo: acumulado };
  });
  const totalCategorias = categorias.reduce((s, c) => s + (Number(c.total) || 0), 0);
  const lucroLiquido = arredondar(receitaMensal - despesasMensal);
  const lucroMesAnt = arredondar(receitaMesAnt - despesasMesAnt);

  return {
    receitaMensal,
    despesasMensal,
    lucroLiquido,
    receitaVariacao: variacaoDe(receitaMensal, receitaMesAnt),
    despesasVariacao: variacaoDe(despesasMensal, despesasMesAnt),
    lucroVariacao: lucroMesAnt !== 0 ? ((lucroLiquido - lucroMesAnt) / Math.abs(lucroMesAnt)) * 100 : (lucroLiquido > 0 ? 100 : 0),
    contasReceber,
    contasPagar,
    saldoBancario: arredondar(saldo && saldo.total),
    saldoVariacao: 0,
    chartReceitasDespesas,
    chartSaldo,
    chartCategorias: categorias.map((c) => ({
      nome: c.nome, valor: arredondar(c.total), percentual: totalCategorias > 0 ? (c.total / totalCategorias) * 100 : 0,
    })),
    mes,
    ano,
  };
}

module.exports = { painelDoFinanceiro };
