/**
 * Financeiro 1 (B1829) — os numeros do Painel Financeiro. Saiu do `index.js` (que nenhum teste carrega) para ganhar uma regra so do mes:
 *
 *   a conta paga ou recebida conta UMA vez, no mes da baixa (data do pagamento/recebimento); sem essa data, no do vencimento.
 *
 * Antes: a recebida contava pela data do recebimento OU do vencimento — a que venceu em novembro e foi recebida em dezembro somava nos dois
 * meses; e o grafico a punha no mes do vencimento, diferente do cartao. A paga sem data nao contava em mes nenhum.
 *
 * Etapa 378 (B1895, baixa em parte): o que conta no mes e cada PAGAMENTO, no mes da sua data, pelo valor pago de fato (principal + juros -
 * desconto). A conta paga antes da 378 vale como um pagamento do valor todo, como acima. O "em aberto" dos cartoes e o que FALTA pagar.
 *
 * O que NAO mudou (Etapa 164): a receita do grafico soma tambem as pendentes e parciais com vencimento ate hoje; as vencidas dos cartoes
 * contam pendentes e parciais; hoje/mes/ano padrao de Brasilia; `mes` fora de 1 a 12 passa como veio.
 */
const { dbGet, dbAll } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { STATUS_OU_PENDENTE } = require('./situacao');
const pagamentos = require('./pagamentos');
const { TIPOS } = require('./contas');

const NOMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const dois = (n) => String(n).padStart(2, '0');
const arredondar = (v) => Math.round((Number(v) || 0) * 100) / 100;
const variacaoDe = (atual, antes) => (antes > 0 ? ((atual - antes) / antes) * 100 : (atual > 0 ? 100 : 0));

const RECEBER = TIPOS['contas-receber'];
const PAGAR = TIPOS['contas-pagar'];
const EM_ABERTO = `${STATUS_OU_PENDENTE} IN ('pendente', 'parcial')`;
const VENCE_EM = 'substr(data_vencimento, 1, 10)';

async function painelDoFinanceiro(db, query = {}) {
  const hoje = diaLocal.hojeLocalISO();
  const ano = parseInt(query.ano, 10) || Number(hoje.slice(0, 4));
  const mesPedido = parseInt(query.mes, 10);
  const mes = Number.isNaN(mesPedido) ? Number(hoje.slice(5, 7)) : mesPedido;
  const anoMes = `${ano}-${dois(mes)}`;
  const anoMesAnterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${dois(mes - 1)}`;

  await pagamentos.garantirPagamentos(db);
  // centavos -> reais (as somas sao de inteiros: sem o erro de ponto flutuante)
  const soma = async (t, noMes) => arredondar(((await dbGet(db,
    `SELECT SUM(valor_pago) AS total FROM (${pagamentos.pagamentosEfetivos(t)}) WHERE substr(dia, 1, 7) = ?`, [noMes])).total || 0) / 100);
  /** O que falta das contas em aberto (pendente e parcial): a parcial entra so com o que falta. */
  const FALTA = (t) => `(${pagamentos.valorCentavos('a')} - ${pagamentos.somaPrincipal(t, 'a')})`;
  const emAberto = async (t) => {
    const l = await dbGet(db, `SELECT SUM(${FALTA(t)}) AS total, COUNT(*) AS count,
      SUM(CASE WHEN TRIM(COALESCE(data_vencimento, '')) <> '' AND ${VENCE_EM} < ? THEN 1 ELSE 0 END) AS vencidas
      FROM ${t.tabela} a WHERE ${EM_ABERTO}`, [hoje]);
    return { total: arredondar((l.total || 0) / 100), count: l.count, vencidas: l.vencidas || 0 };
  };

  const [receitaMensal, receitaMesAnt, despesasMensal, despesasMesAnt, contasReceber, contasPagar, saldo, receitas, despesas, categorias] = await Promise.all([
    soma(RECEBER, anoMes),
    soma(RECEBER, anoMesAnterior),
    soma(PAGAR, anoMes),
    soma(PAGAR, anoMesAnterior),
    emAberto(RECEBER),
    emAberto(PAGAR),
    dbGet(db, 'SELECT SUM(saldo) AS total FROM bancos'),
    // a receita do grafico: o que entrou, no mes de cada recebimento, mais o que falta das em aberto vencidas ate hoje, no mes do vencimento
    dbAll(db, `SELECT substr(em, 6, 2) AS mes, SUM(centavos) / 100.0 AS total FROM (
        SELECT valor_pago AS centavos, dia AS em FROM (${pagamentos.pagamentosEfetivos(RECEBER)})
        UNION ALL
        SELECT ${FALTA(RECEBER)}, ${VENCE_EM} FROM contas_receber a WHERE ${EM_ABERTO} AND ${VENCE_EM} <= ?
      ) WHERE substr(em, 1, 4) = ? GROUP BY 1`, [hoje, String(ano)]),
    dbAll(db, `SELECT substr(dia, 6, 2) AS mes, SUM(valor_pago) / 100.0 AS total FROM (${pagamentos.pagamentosEfetivos(PAGAR)})
      WHERE substr(dia, 1, 4) = ? GROUP BY 1`, [String(ano)]),
    dbAll(db, `SELECT COALESCE(NULLIF(TRIM(categoria), ''), 'Outros') AS nome, SUM(valor_pago) / 100.0 AS total
      FROM (${pagamentos.pagamentosEfetivos(PAGAR)}) WHERE substr(dia, 1, 7) = ? GROUP BY 1`, [anoMes]),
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
