/**
 * Financeiro 1 (Etapa 372; B1825 a B1831) — criar, editar, dar baixa, desfazer a baixa e excluir uma conta a pagar ou a receber.
 *
 * Um motor so para as duas tabelas (`TIPOS`): muda o nome da pessoa (fornecedor/cliente), a coluna da data da baixa e as palavras das
 * mensagens. As regras:
 *   - toda gravacao confere no WHERE o estado que leu (`status` e `updated_at`): dois cliques ou duas abas nao gravam por cima um do outro;
 *     quem perde recebe a recusa que vale para o estado NOVO (relido);
 *   - conta com baixa: valor e vencimento so mudam depois de desfazer a baixa; excluir tambem;
 *   - conta gerada por nota fiscal (`recebimentos_material_almoxarifado.contas_pagar_id`): valor e fornecedor vem da nota e nao mudam aqui;
 *   - `updated_at` com milesimos: em segundos, duas gravacoes do mesmo segundo pareceriam a mesma versao.
 * O sqlite aqui nao tem transacao por pedido (uma conexao so): por isso a conferencia vai no proprio UPDATE/DELETE.
 */
const { dbGet, dbAll, dbRun } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { STATUS_OU_PENDENTE, SITUACAO_SQL } = require('./situacao');

const TIPOS = {
  'contas-pagar': {
    tabela: 'contas_pagar', pessoa: 'fornecedor', dataBaixa: 'data_pagamento', quitado: 'pago',
    nome: 'Conta a pagar', feita: 'paga', data: 'data do pagamento', cadastro: 'fornecedores',
  },
  'contas-receber': {
    tabela: 'contas_receber', pessoa: 'cliente', dataBaixa: 'data_recebimento', quitado: 'recebido',
    nome: 'Conta a receber', feita: 'recebida', data: 'data do recebimento', cadastro: 'clientes',
  },
};
const VALOR_MAXIMO = 999999999.99;
const AGORA = "strftime('%Y-%m-%d %H:%M:%f', 'now')";
const LIMITES = { descricao: [255, 'A descrição'], fornecedor: [255, 'O fornecedor'], cliente: [255, 'O cliente'], categoria: [100, 'A categoria'], observacoes: [2000, 'As observações'] };

const M = {
  NAO_ENCONTRADA: 'Conta não encontrada. Atualize a lista.',
  ALTERADA: 'Esta conta foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.',
  DESCRICAO: 'Informe a descrição da conta.',
  VALOR: 'Informe um valor maior que zero.',
  CENTAVOS: 'Informe o valor com no máximo duas casas depois da vírgula.',
  VALOR_MAXIMO: 'O valor máximo de uma conta é R$ 999.999.999,99.',
  VENCIMENTO: 'Informe a data de vencimento.',
  VENCIMENTO_INVALIDO: 'Data de vencimento inválida.',
  NOTA: 'O valor e o fornecedor desta conta vêm da nota fiscal e não podem ser mudados aqui.',
  JA_BAIXADA: (t) => `Esta conta já está ${t.feita}.`,
  BAIXADA_EDITAR: (t) => `Esta conta já está ${t.feita}. Desfaça a baixa para mudar o valor ou o vencimento.`,
  BAIXADA_EXCLUIR: (t) => `Esta conta já está ${t.feita}. Desfaça a baixa antes de excluir.`,
  CANCELADA: 'Esta conta está cancelada e não pode receber baixa.',
  SEM_BAIXA: (t) => `Esta conta não está ${t.feita}. Atualize a lista.`,
  DATA: (t) => `Informe a ${t.data}.`,
  DATA_INVALIDA: (t) => `${t.data[0].toUpperCase()}${t.data.slice(1)} inválida.`,
  DATA_FUTURA: (t) => `A ${t.data} não pode ser futura.`,
};

const statusDa = (c) => String(c.status || '').trim() || 'pendente';
const centavos = (v) => Math.round(Number(v) * 100);
const mesmoValor = (veio, gravado) => (typeof veio === 'number' || (typeof veio === 'string' && veio.trim() !== '')) && centavos(veio) === centavos(gravado);
const soData = (v) => (v ? String(v).slice(0, 10) : '');

/** `AAAA-MM-DD` de verdade, entre 2000 e 2100 (o campo de data aceita "0026-12-21" no meio da digitacao). */
function dataValida(v) {
  return typeof v === 'string' && /^(20\d{2}|2100)-/.test(v) && diaLocal.somarDiasISO(v, 0) === v;
}

function lerTexto(v, campo) {
  if (v === null || v === undefined) return null;
  const [maximo, nome] = LIMITES[campo];
  if (typeof v !== 'string') throw recusa(`${nome} tem um formato inválido.`);
  const texto = v.trim();
  if (texto.length > maximo) throw recusa(`${nome} pode ter no máximo ${maximo} caracteres.`);
  return texto || null;
}

/** Numero, ou texto so com ponto decimal ("1500.50"). O formato brasileiro e lido na tela: aqui "1.500" seria ambiguo. */
function lerValor(v) {
  const n = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
  if (!Number.isFinite(n) || n <= 0) throw recusa(M.VALOR);
  if (n > VALOR_MAXIMO) throw recusa(M.VALOR_MAXIMO);
  const redondo = centavos(n) / 100;
  if (Math.abs(redondo - n) > 1e-6) throw recusa(M.CENTAVOS);
  return redondo;
}

function lerVencimento(v) {
  if (v === null || v === undefined || v === '') throw recusa(M.VENCIMENTO);
  if (!dataValida(v)) throw recusa(M.VENCIMENTO_INVALIDO);
  return v;
}

async function ehDeNota(db, t, { id, recebimento_id }) {
  if (t.tabela !== 'contas_pagar') return false;
  if (recebimento_id) return true; // desde a Etapa 373, toda parcela; as de antes, pelo recebimento, abaixo
  // o schema do almoxarifado cria a tabela em segundo plano na subida: sem ela, nao ha nota
  const existe = await dbGet(db, "SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'recebimentos_material_almoxarifado'");
  if (!existe) return false;
  return Boolean(await dbGet(db, 'SELECT 1 AS n FROM recebimentos_material_almoxarifado WHERE contas_pagar_id = ? LIMIT 1', [id]));
}

async function ler(db, t, id) {
  const conta = await dbGet(db, `SELECT *, ${SITUACAO_SQL} AS situacao FROM ${t.tabela} WHERE id = ?`, [diaLocal.hojeLocalISO(), id]);
  if (!conta) throw recusa(M.NAO_ENCONTRADA, 404);
  return conta;
}

async function detalhe(db, t, id) {
  const conta = await ler(db, t, id);
  return { ...conta, de_nota: await ehDeNota(db, t, conta) };
}

/** A versao que a tela abriu (`updated_at`, opcional): se a conta mudou depois, recusa em vez de gravar por cima. */
function conferirVersao(corpo, atual) {
  if (corpo && corpo.updated_at !== undefined && (corpo.updated_at || null) !== (atual.updated_at || null)) throw recusa(M.ALTERADA, 409);
}

async function criar(db, t, corpo) {
  const c = corpo || {};
  const descricao = lerTexto(c.descricao, 'descricao');
  if (!descricao) throw recusa(M.DESCRICAO);
  const valor = lerValor(c.valor);
  const vencimento = lerVencimento(c.data_vencimento);
  const r = await dbRun(db, `INSERT INTO ${t.tabela} (descricao, ${t.pessoa}, valor, data_vencimento, status, categoria, observacoes, updated_at)
    VALUES (?, ?, ?, ?, 'pendente', ?, ?, ${AGORA})`,
  [descricao, lerTexto(c[t.pessoa], t.pessoa), valor, vencimento, lerTexto(c.categoria, 'categoria'), lerTexto(c.observacoes, 'observacoes')]);
  return detalhe(db, t, r.lastID);
}

/** Campo ausente fica como esta. O que veio igual ao gravado nao e validado nem regravado (a conta antiga com um dado torto continua editavel). */
async function editar(db, t, id, corpo) {
  const c = corpo || {};
  const atual = await detalhe(db, t, id);
  const novo = {};
  const veio = (campo) => c[campo] !== undefined;

  for (const campo of ['descricao', t.pessoa, 'categoria', 'observacoes']) {
    if (veio(campo)) {
      const texto = lerTexto(c[campo], campo);
      if (texto !== (String(atual[campo] || '').trim() || null)) novo[campo] = texto;
    }
  }
  if ('descricao' in novo && !novo.descricao) throw recusa(M.DESCRICAO);
  if (veio('valor') && !mesmoValor(c.valor, atual.valor)) novo.valor = c.valor;
  if (veio('data_vencimento') && soData(c.data_vencimento) !== soData(atual.data_vencimento)) novo.data_vencimento = c.data_vencimento;

  if (atual.de_nota && ('valor' in novo || t.pessoa in novo)) throw recusa(M.NOTA, 409);
  if (statusDa(atual) === t.quitado && ('valor' in novo || 'data_vencimento' in novo)) throw recusa(M.BAIXADA_EDITAR(t), 409);
  if ('valor' in novo) novo.valor = lerValor(novo.valor);
  if ('data_vencimento' in novo) novo.data_vencimento = lerVencimento(novo.data_vencimento);
  else if (veio('data_vencimento') && !soData(atual.data_vencimento) && statusDa(atual) !== t.quitado) throw recusa(M.VENCIMENTO);
  conferirVersao(c, atual);

  const campos = Object.keys(novo);
  if (!campos.length) return { antes: atual, conta: atual, mudou: [] };
  const r = await dbRun(db, `UPDATE ${t.tabela} SET ${campos.map((k) => `${k} = ?`).join(', ')}, updated_at = ${AGORA}
    WHERE id = ? AND status IS ? AND updated_at IS ?`, [...campos.map((k) => novo[k]), id, atual.status, atual.updated_at]);
  if (!r.changes) {
    const agora = await ler(db, t, id); // 404 se foi excluida
    if (statusDa(agora) === t.quitado && ('valor' in novo || 'data_vencimento' in novo)) throw recusa(M.BAIXADA_EDITAR(t), 409);
    throw recusa(M.ALTERADA, 409);
  }
  return { antes: atual, conta: await detalhe(db, t, id), mudou: campos };
}

function conferirBaixa(t, conta) {
  if (statusDa(conta) === t.quitado) throw recusa(M.JA_BAIXADA(t), 409);
  if (statusDa(conta) === 'cancelado') throw recusa(M.CANCELADA, 409);
}

async function darBaixa(db, t, id, corpo) {
  const data = corpo && corpo.data;
  const atual = await ler(db, t, id);
  conferirBaixa(t, atual); // antes da data: o segundo clique ouve o que importa
  if (data === null || data === undefined || data === '') throw recusa(M.DATA(t));
  if (!dataValida(data)) throw recusa(M.DATA_INVALIDA(t));
  if (data > diaLocal.hojeLocalISO()) throw recusa(M.DATA_FUTURA(t));
  conferirVersao(corpo, atual);
  const r = await dbRun(db, `UPDATE ${t.tabela} SET status = ?, ${t.dataBaixa} = ?, updated_at = ${AGORA}
    WHERE id = ? AND ${STATUS_OU_PENDENTE} NOT IN (?, 'cancelado') AND updated_at IS ?`, [t.quitado, data, id, t.quitado, atual.updated_at]);
  if (!r.changes) {
    conferirBaixa(t, await ler(db, t, id));
    throw recusa(M.ALTERADA, 409);
  }
  return ler(db, t, id);
}

async function desfazerBaixa(db, t, id) {
  const antes = await ler(db, t, id);
  if (statusDa(antes) !== t.quitado) throw recusa(M.SEM_BAIXA(t), 409);
  const r = await dbRun(db, `UPDATE ${t.tabela} SET status = 'pendente', ${t.dataBaixa} = NULL, updated_at = ${AGORA}
    WHERE id = ? AND ${STATUS_OU_PENDENTE} = ?`, [id, t.quitado]);
  if (!r.changes) {
    await ler(db, t, id);
    throw recusa(M.SEM_BAIXA(t), 409);
  }
  return { antes, conta: await ler(db, t, id) };
}

async function excluir(db, t, id) {
  const conta = await ler(db, t, id);
  if (statusDa(conta) === t.quitado) throw recusa(M.BAIXADA_EXCLUIR(t), 409);
  const r = await dbRun(db, `DELETE FROM ${t.tabela} WHERE id = ? AND ${STATUS_OU_PENDENTE} <> ?`, [id, t.quitado]);
  if (!r.changes) {
    await ler(db, t, id);
    throw recusa(M.BAIXADA_EXCLUIR(t), 409);
  }
  return conta;
}

/**
 * As sugestoes do formulario: SO nomes (razao social dos cadastros ativos + os nomes ja usados nas contas) e as categorias ja usadas. O
 * Financeiro nao ganha acesso as listas de fornecedores e de clientes, que trazem contato, CNPJ e endereco (B1826).
 */
async function sugestoes(db, t) {
  const distintos = (linhas) => {
    const vistos = new Map();
    for (const { v } of linhas) {
      const texto = String(v || '').trim();
      const chave = texto.toLocaleLowerCase('pt-BR');
      if (texto && !vistos.has(chave)) vistos.set(chave, texto);
    }
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  };
  const [cadastrados, usados, categorias] = await Promise.all([
    dbAll(db, `SELECT razao_social AS v FROM ${t.cadastro} WHERE COALESCE(status, 'ativo') = 'ativo'`),
    dbAll(db, `SELECT DISTINCT ${t.pessoa} AS v FROM ${t.tabela}`),
    dbAll(db, `SELECT DISTINCT categoria AS v FROM ${t.tabela}`),
  ]);
  return { nomes: distintos([...cadastrados, ...usados]), categorias: distintos(categorias) };
}

module.exports = { TIPOS, M, detalhe, criar, editar, darBaixa, desfazerBaixa, excluir, sugestoes, statusDa, soData };
