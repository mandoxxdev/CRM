/**
 * Financeiro 2 (Etapa 373; RN-F2.09 a 11, B1836/B1837) — o relatorio de contas a pagar e a receber, em grupos com subtotal.
 *
 * Agrupado por pessoa (fornecedor/cliente), por vencimento (faixas a partir do hoje de Brasilia) ou por categoria. O periodo e pelo VENCIMENTO,
 * com as duas pontas incluidas; quem poe periodo deixa de fora a conta sem vencimento. "Vencida" segue a regua do painel: em aberto (parcial
 * inclusive) com vencimento antes de hoje. A cancelada so aparece quando pedida: somada com as outras, mostraria um total que ninguem deve.
 *
 * Etapa 378 (B1898, baixa em parte): cada conta traz `pago` (o principal ja abatido), `juros`, `desconto`, `valor_pago` (o que saiu ou
 * entrou de fato) e `falta`. Os totais `vencidas` e `a_vencer` passam a somar o que FALTA (a parcial entra so com o resto); `total`, o
 * do grupo e `baixadas` continuam pelo valor da conta. Novos: `pago`, `valor_pago` e `falta`.
 */
const { dbAll } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { statusDa, soData } = require('./contas');
const { centavos, dataValida } = require('./campos');
const pagamentos = require('./pagamentos');

const SITUACOES = ['aberto', 'vencidas', 'a_vencer', 'baixadas', 'canceladas', 'todas'];
const AGRUPAR = ['pessoa', 'vencimento', 'categoria'];
const FAIXAS = ['Vencidas', 'Vencem em até 7 dias', 'Vencem de 8 a 30 dias', 'Vencem de 31 a 60 dias', 'Vencem depois de 60 dias', 'Sem data de vencimento'];

/** `vencida`, `a_vencer`, `baixada` ou `cancelada`. */
function classeDa(conta, t, hoje) {
  const status = statusDa(conta);
  if (status === t.quitado) return 'baixada';
  if (status === 'cancelado') return 'cancelada';
  const venc = soData(conta.data_vencimento).trim();
  return venc && venc < hoje ? 'vencida' : 'a_vencer';
}
const ENTRA = {
  aberto: (c) => c === 'vencida' || c === 'a_vencer',
  vencidas: (c) => c === 'vencida',
  a_vencer: (c) => c === 'a_vencer',
  baixadas: (c) => c === 'baixada',
  canceladas: (c) => c === 'cancelada',
  todas: (c) => c !== 'cancelada',
};
const NO_TOTAL = { vencida: 'vencidas', a_vencer: 'a_vencer', baixada: 'baixadas', cancelada: 'canceladas' };

/** A faixa da conta: `[ordem, nome]`. */
function faixaDa(conta, t, hoje) {
  if (conta.classe === 'vencida') return [0, FAIXAS[0]];
  if (conta.classe === 'baixada') return [6, t.quitado === 'pago' ? 'Já pagas' : 'Já recebidas'];
  if (conta.classe === 'cancelada') return [7, 'Canceladas'];
  const venc = soData(conta.data_vencimento).trim();
  if (!venc) return [5, FAIXAS[5]];
  const i = [7, 30, 60].findIndex((n) => venc <= diaLocal.somarDiasISO(hoje, n));
  return i < 0 ? [4, FAIXAS[4]] : [i + 1, FAIXAS[i + 1]];
}

function lerData(v, nome) {
  if (v === undefined || v === '') return null;
  if (!dataValida(v)) throw recusa(`Data ${nome} inválida.`);
  return v;
}

async function relatorioDeContas(db, t, query = {}) {
  const situacao = query.situacao || 'aberto';
  const agrupar = query.agrupar || 'pessoa';
  if (!SITUACOES.includes(situacao)) throw recusa('Situação inválida.');
  if (!AGRUPAR.includes(agrupar)) throw recusa('Agrupamento inválido.');
  const de = lerData(query.de, 'inicial');
  const ate = lerData(query.ate, 'final');
  if (de && ate && de > ate) throw recusa('A data inicial não pode ser depois da final.');

  const hoje = diaLocal.hojeLocalISO();
  const VENCE = "substr(TRIM(COALESCE(data_vencimento, '')), 1, 10)";
  await pagamentos.garantirPagamentos(db);
  const linhas = await dbAll(db, `SELECT id, descricao, ${t.pessoa} AS pessoa, valor, data_vencimento, ${t.dataBaixa} AS data_baixa, status, categoria,
      ${pagamentos.colunasDoResumo(t, 'a')}
    FROM ${t.tabela} a WHERE ${VENCE} >= ? AND ${VENCE} <= ? AND (${VENCE} <> '' OR ?)
    ORDER BY COALESCE(NULLIF(${VENCE}, ''), '9999'), id`, [de || '', ate || '9999', !de && !ate ? 1 : 0]);

  const grupos = new Map();
  const totais = { quantidade: 0, total: 0, vencidas: 0, a_vencer: 0, baixadas: 0, canceladas: 0, pago: 0, valor_pago: 0, falta: 0 };
  for (const linha of linhas.map((l) => ({ ...l, classe: classeDa(l, t, hoje) })).filter((l) => ENTRA[situacao](l.classe))) {
    const [ordem, escrito] = agrupar === 'vencimento' ? faixaDa(linha, t, hoje) : [0, String(linha[agrupar] || '').trim().replace(/\s+/g, ' ')];
    const chave = escrito.toLocaleLowerCase('pt-BR'); // "Aço SA" e "AÇO SA" sao a mesma pessoa
    if (!grupos.has(chave)) {
      const semNome = agrupar === 'categoria' ? 'Sem categoria' : `Sem ${t.pessoa}`;
      grupos.set(chave, { nome: escrito || semNome, ordem: escrito ? ordem : 1, quantidade: 0, total: 0, contas: [] });
    }
    const g = grupos.get(chave);
    const valor = centavos(linha.valor) || 0;
    g.quantidade += 1;
    g.total += valor;
    g.contas.push(linha);
    totais.quantidade += 1;
    totais.total += valor;
    const falta = centavos(linha.falta) || 0;
    totais[NO_TOTAL[linha.classe]] += ['vencida', 'a_vencer'].includes(linha.classe) ? falta : valor;
    if (linha.classe !== 'cancelada') {
      totais.pago += centavos(linha.pago) || 0;
      totais.valor_pago += centavos(linha.valor_pago) || 0;
      totais.falta += falta;
    }
  }
  const { quantidade, ...somas } = totais;
  return {
    hoje, situacao, agrupar, de, ate,
    totais: { quantidade, ...Object.fromEntries(Object.entries(somas).map(([k, v]) => [k, v / 100])) },
    grupos: [...grupos.values()]
      .sort((a, b) => a.ordem - b.ordem || b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((g) => ({ nome: g.nome, quantidade: g.quantidade, total: g.total / 100, contas: g.contas })),
  };
}

/**
 * Etapa 380 (continuacao 2; RN-F4.01 a F4.05) — o relatorio pelo DIA DO PAGAMENTO: "quanto paguei (ou recebi) em dezembro". Cada linha e um
 * pagamento da Etapa 378, no dia dele; a conta quitada antes dela (sem linha de pagamento) vale um pagamento do valor todo no dia da baixa e,
 * sem a data da baixa, no vencimento (B1894, a regua do painel: `pagamentos.pagamentosEfetivos`). A conta em aberto sem pagamento nao entra.
 * Periodo obrigatorio (as duas pontas, incluidas). Desfazer um pagamento apaga a linha: o relatorio de um mes ja fechado muda (B1912).
 * Totais em centavos inteiros: principal, juros, desconto e valor pago (principal + juros - desconto); o total do grupo e o valor pago.
 */
const AGRUPAR_PAGAMENTOS = ['dia', 'pessoa', 'categoria'];

async function relatorioDePagamentos(db, t, query = {}) {
  const agrupar = query.agrupar || 'dia';
  if (!AGRUPAR_PAGAMENTOS.includes(agrupar)) throw recusa('Agrupamento inválido.');
  const de = lerData(query.de, 'inicial');
  const ate = lerData(query.ate, 'final');
  if (!de || !ate) throw recusa('Informe o período: a data inicial e a data final.');
  if (de > ate) throw recusa('A data inicial não pode ser depois da final.');

  await pagamentos.garantirPagamentos(db);
  const linhas = await dbAll(db, `SELECT * FROM (${pagamentos.pagamentosEfetivos(t)}) WHERE dia >= ? AND dia <= ?
    ORDER BY dia, conta_id, COALESCE(pagamento_id, 0)`, [de, ate]);

  const grupos = new Map();
  const totais = { quantidade: 0, principal: 0, juros: 0, desconto: 0, valor_pago: 0 };
  for (const l of linhas) {
    const escrito = agrupar === 'dia'
      ? l.dia.split('-').reverse().join('/')
      : String(l[agrupar] || '').trim().replace(/\s+/g, ' ');
    const chave = escrito.toLocaleLowerCase('pt-BR');
    if (!grupos.has(chave)) {
      const semNome = agrupar === 'categoria' ? 'Sem categoria' : `Sem ${t.pessoa}`;
      grupos.set(chave, { nome: escrito || semNome, ordem: escrito ? 0 : 1, quantidade: 0, total: 0, pagamentos: [] });
    }
    const g = grupos.get(chave);
    g.quantidade += 1;
    g.total += l.valor_pago;
    g.pagamentos.push({
      id: l.pagamento_id, conta_id: l.conta_id, dia: l.dia, descricao: l.descricao, pessoa: l.pessoa, categoria: l.categoria,
      principal: l.principal / 100, juros: l.juros / 100, desconto: l.desconto / 100, valor_pago: l.valor_pago / 100, antiga: l.antiga === 1,
    });
    totais.quantidade += 1;
    totais.principal += l.principal;
    totais.juros += l.juros;
    totais.desconto += l.desconto;
    totais.valor_pago += l.valor_pago;
  }
  const { quantidade, ...somas } = totais;
  const lista = [...grupos.values()];
  // por dia: na ordem do calendario (as linhas ja vem por dia); por pessoa/categoria: o maior total primeiro, como o relatorio de contas
  if (agrupar !== 'dia') lista.sort((a, b) => a.ordem - b.ordem || b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  return {
    hoje: diaLocal.hojeLocalISO(), agrupar, de, ate,
    totais: { quantidade, ...Object.fromEntries(Object.entries(somas).map(([k, v]) => [k, v / 100])) },
    grupos: lista.map((g) => ({ nome: g.nome, quantidade: g.quantidade, total: g.total / 100, pagamentos: g.pagamentos })),
  };
}

module.exports = { relatorioDeContas, relatorioDePagamentos };
