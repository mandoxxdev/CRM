/**
 * Financeiro 2 (Etapa 373; RN-F2.06 a 08, B1834/B1835) — criar, editar e excluir um lancamento do fluxo de caixa ou uma conta bancaria.
 *
 * As mesmas regras das contas (contas.js): so grava o que mudou, confere no WHERE a versao que leu, e o que veio igual ao gravado nao e
 * validado de novo. O fluxo de caixa e lancado a mao: a baixa de uma conta NAO lanca aqui (B1834).
 */
const { dbGet, dbAll, dbRun } = require('../almoxarifado/db');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { AGORA, mesmoValor, dataValida, lerTexto, lerValor } = require('./campos');

const CENTAVOS = 'Informe o valor com no máximo duas casas depois da vírgula.';
const VALOR = { VALOR: 'Informe um valor maior que zero.', VALOR_MAXIMO: 'O valor máximo de um lançamento é R$ 999.999.999,99.', CENTAVOS };
const SALDO = { VALOR: 'Informe o saldo (0,00 se a conta estiver zerada).', VALOR_MAXIMO: 'O saldo máximo de uma conta bancária é R$ 999.999.999,99.', CENTAVOS };

const obrigatorio = (campo, frase) => (v) => { const t = lerTexto(v, campo); if (!t) throw recusa(frase); return t; };
const opcional = (campo) => (v) => lerTexto(v, campo);
function lerData(v) {
  if (v === null || v === undefined || v === '') throw recusa('Informe a data do lançamento.');
  if (!dataValida(v)) throw recusa('Data do lançamento inválida.');
  return v;
}
function lerTipo(v) {
  if (v !== 'entrada' && v !== 'saida') throw recusa('Escolha o tipo: entrada ou saída.');
  return v;
}

// a ordem dos campos e a ordem das recusas
const TIPOS = {
  'fluxo-caixa': {
    tabela: 'fluxo_caixa',
    naoEncontrado: 'Lançamento não encontrado. Atualize a lista.',
    alterado: 'Este lançamento foi alterado enquanto estava aberto aqui. Atualize a lista e tente de novo.',
    campos: {
      data: lerData, descricao: obrigatorio('descricao', 'Informe a descrição do lançamento.'), tipo: lerTipo, valor: (v) => lerValor(v, VALOR),
      categoria: opcional('categoria'), observacoes: opcional('observacoes'),
    },
    numeros: ['valor'],
  },
  bancos: {
    tabela: 'bancos',
    naoEncontrado: 'Conta bancária não encontrada. Atualize a lista.',
    alterado: 'Esta conta bancária foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.',
    campos: {
      nome: obrigatorio('nome', 'Informe o nome da conta bancária.'), banco: opcional('banco'), agencia: opcional('agencia'), conta: opcional('conta'),
      saldo: (v) => lerValor(v, SALDO, { comSinal: true }), tipo: opcional('tipo'),
    },
    numeros: ['saldo'],
  },
};

async function ler(db, t, id) {
  const linha = await dbGet(db, `SELECT * FROM ${t.tabela} WHERE id = ?`, [id]);
  if (!linha) throw recusa(t.naoEncontrado, 404);
  return linha;
}

async function criar(db, t, corpo) {
  const nomes = Object.keys(t.campos);
  const valores = nomes.map((k) => t.campos[k]((corpo || {})[k]));
  const r = await dbRun(db, `INSERT INTO ${t.tabela} (${nomes.join(', ')}, updated_at) VALUES (${nomes.map(() => '?').join(', ')}, ${AGORA})`, valores);
  return ler(db, t, r.lastID);
}

const igual = (t, campo, veio, gravado) => (t.numeros.includes(campo)
  ? mesmoValor(veio, gravado)
  : typeof veio === 'string' && veio.trim() === String(gravado === null || gravado === undefined ? '' : gravado).trim());

async function editar(db, t, id, corpo) {
  const c = corpo || {};
  const antes = await ler(db, t, id);
  const novo = {};
  for (const [campo, lerCampo] of Object.entries(t.campos)) {
    if (c[campo] !== undefined && !igual(t, campo, c[campo], antes[campo])) {
      const v = lerCampo(c[campo]);
      if (v !== antes[campo]) novo[campo] = v;
    }
  }
  if (c.updated_at !== undefined && (c.updated_at || null) !== (antes.updated_at || null)) throw recusa(t.alterado, 409);
  const mudou = Object.keys(novo);
  if (!mudou.length) return { antes, item: antes, mudou };
  const r = await dbRun(db, `UPDATE ${t.tabela} SET ${mudou.map((k) => `${k} = ?`).join(', ')}, updated_at = ${AGORA} WHERE id = ? AND updated_at IS ?`,
    [...mudou.map((k) => novo[k]), id, antes.updated_at]);
  if (!r.changes) {
    await ler(db, t, id); // 404 se foi excluido
    throw recusa(t.alterado, 409);
  }
  return { antes, item: await ler(db, t, id), mudou };
}

/** Devolve o que excluiu, para o registro; `null` quando nao existe (ou outro clique excluiu antes). */
async function excluir(db, t, id) {
  const linha = await dbGet(db, `SELECT * FROM ${t.tabela} WHERE id = ?`, [id]);
  const r = await dbRun(db, `DELETE FROM ${t.tabela} WHERE id = ?`, [id]);
  return r.changes ? linha : null;
}

/** As categorias ja usadas no fluxo de caixa e nas contas, para o campo sugerir. */
async function categorias(db) {
  const linhas = await dbAll(db, 'SELECT categoria AS v FROM fluxo_caixa UNION SELECT categoria FROM contas_pagar UNION SELECT categoria FROM contas_receber');
  const vistas = new Map();
  for (const { v } of linhas) {
    const texto = String(v || '').trim();
    if (texto && !vistas.has(texto.toLocaleLowerCase('pt-BR'))) vistas.set(texto.toLocaleLowerCase('pt-BR'), texto);
  }
  return [...vistas.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

module.exports = { TIPOS, ler, criar, editar, excluir, categorias };
