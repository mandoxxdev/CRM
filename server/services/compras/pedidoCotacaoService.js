/**
 * Etapa 367 (RN-367.01 a 07, B150) — o PEDIDO DE COTACAO: um nome e um prazo que agrupam as cotacoes recebidas para a mesma compra
 * ("Rolamentos do motor W22 — dezembro"). Versao simples: nada e enviado ao fornecedor; o comprador continua lancando as cotacoes
 * que recebe e liga cada uma ao pedido (`cotacoes.pedido_cotacao_id`).
 *
 * Molde do `cotacaoService`: a rota nao faz SQL, o servico lanca `erro(msg, status)` e a rota traduz `e.status`. A validacao e
 * aqui (nao Zod), para a literal sair limpa (sem o prefixo "Dados inválidos — campo:").
 *
 * Excluir so sem cotacao ligada (RN-367.04, B150 (2)): o caminho reversivel — nada se perde. O `DELETE` e CONDICIONAL (`NOT EXISTS`
 * cotacao ligada): uma ligacao que chegue entre a conferencia e o apagar faz o `DELETE` afetar 0 linhas e a resposta ser o 409, em vez
 * de deixar uma cotacao apontando para um pedido apagado. O caminho inverso (a cotacao ligada a um pedido apagado entre o
 * `assertPedidoCotacao` e o `UPDATE` da cotacao) nao e fechado — sem transacao, como o resto ate o Postgres; consequencia: a cotacao
 * mostra "-" no pedido de cotacao (declarado na G da etapa).
 */
const { dbRun, dbGet, dbAll } = require('../almoxarifado/db');
const { erro } = require('./pedidoCompraService');

const NOME_MAX = 120;
const PEDIDO_COTACAO_NAO_ENCONTRADO = 'Pedido de cotação não encontrado';
const PEDIDO_COTACAO_INVALIDO = 'Pedido de cotação inválido';
const NOME_OBRIGATORIO = 'Nome do pedido de cotação é obrigatório';
const NOME_LONGO = `Nome do pedido de cotação deve ter no máximo ${NOME_MAX} caracteres`;
const PRAZO_INVALIDO = 'Prazo do pedido de cotação inválido (use AAAA-MM-DD)';
const PEDIDO_COTACAO_EXCLUIDO = 'Pedido de cotação excluído';
const nomeRepetido = (nome) => `Já existe um pedido de cotação com o nome ${nome}`;
const comCotacoes = (nome, n) => (n === 1
  ? `O pedido de cotação ${nome} tem 1 cotação ligada — tire o pedido da cotação antes de excluir`
  : `O pedido de cotação ${nome} tem ${n} cotações ligadas — tire o pedido das cotações antes de excluir`);

const SELECT_LINHA = `SELECT p.id, p.nome, p.prazo, p.observacao, p.created_at, p.updated_at,
  (SELECT COUNT(*) FROM cotacoes c WHERE c.pedido_cotacao_id = p.id) AS qtd_cotacoes
  FROM pedidos_cotacao p`;

/** AAAA-MM-DD de calendario (2026-02-30 recusa). */
function dataValida(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

function campos(dados) {
  const d = dados || {};
  const nome = typeof d.nome === 'string' ? d.nome.trim() : '';
  if (!nome) throw erro(NOME_OBRIGATORIO);
  if (nome.length > NOME_MAX) throw erro(NOME_LONGO);
  let prazo = d.prazo == null ? '' : String(d.prazo).trim();
  if (prazo && !dataValida(prazo)) throw erro(PRAZO_INVALIDO);
  if (!prazo) prazo = null;
  const obs = d.observacao == null ? '' : String(d.observacao).trim();
  return { nome, prazo, observacao: obs || null };
}

async function obter(db, id) {
  const linha = await dbGet(db, `${SELECT_LINHA} WHERE p.id = ?`, [id]);
  if (!linha) throw erro(PEDIDO_COTACAO_NAO_ENCONTRADO, 404);
  return linha;
}

async function listar(db) {
  return dbAll(db, `${SELECT_LINHA} ORDER BY p.id DESC`);
}

async function assertNomeLivre(db, nome, idAtual) {
  const outro = await dbGet(db, 'SELECT id FROM pedidos_cotacao WHERE LOWER(TRIM(nome)) = LOWER(?) AND id <> ?', [nome, idAtual || 0]);
  if (outro) throw erro(nomeRepetido(nome), 409);
}

async function criar(db, dados) {
  const c = campos(dados);
  await assertNomeLivre(db, c.nome, null);
  const r = await dbRun(db, 'INSERT INTO pedidos_cotacao (nome, prazo, observacao) VALUES (?, ?, ?)', [c.nome, c.prazo, c.observacao]);
  return obter(db, r.lastID);
}

async function atualizar(db, id, dados) {
  await obter(db, id); // 404 antes da validacao
  const c = campos(dados);
  await assertNomeLivre(db, c.nome, id);
  await dbRun(db, 'UPDATE pedidos_cotacao SET nome = ?, prazo = ?, observacao = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [c.nome, c.prazo, c.observacao, id]);
  return obter(db, id);
}

const mod = {};

async function excluir(db, id) {
  const p = await obter(db, id);
  if (p.qtd_cotacoes > 0) throw erro(comCotacoes(p.nome, p.qtd_cotacoes), 409);
  if (mod._ganchoAntesDeApagar) await mod._ganchoAntesDeApagar(); // so o teste (9) usa
  const r = await dbRun(db,
    'DELETE FROM pedidos_cotacao WHERE id = ? AND NOT EXISTS (SELECT 1 FROM cotacoes WHERE pedido_cotacao_id = ?)', [id, id]);
  if (!r.changes) {
    const atual = await obter(db, id); // 404 se sumiu no meio
    throw erro(comCotacoes(atual.nome, atual.qtd_cotacoes), 409);
  }
  return { message: PEDIDO_COTACAO_EXCLUIDO };
}

/**
 * RN-367.06 — o `pedido_cotacao_id` do corpo da cotacao. Devolve `undefined` (chave ausente: o PUT mantem, o POST grava NULL),
 * `null` (desliga) ou o id de um pedido EXISTENTE. Aceita o texto do select ("12"). Lanca 400 nos outros casos.
 */
async function resolverDaCotacao(db, dados) {
  if (!dados || !Object.prototype.hasOwnProperty.call(dados, 'pedido_cotacao_id')) return undefined;
  const v = dados.pedido_cotacao_id;
  if (v === null || v === '') return null;
  let n = null;
  if (typeof v === 'number' && Number.isInteger(v) && v > 0) n = v;
  else if (typeof v === 'string' && /^\s*\d+\s*$/.test(v) && Number(v) > 0) n = Number(v);
  if (n === null || !Number.isSafeInteger(n)) throw erro(PEDIDO_COTACAO_INVALIDO);
  const existe = await dbGet(db, 'SELECT id FROM pedidos_cotacao WHERE id = ?', [n]);
  if (!existe) throw erro(PEDIDO_COTACAO_NAO_ENCONTRADO);
  return n;
}

/** RN-367.07 — o `?pedido_cotacao_id=` da lista de cotacoes: undefined (sem filtro), o inteiro, ou 400. */
function filtroDaLista(valor) {
  if (valor === undefined || valor === '') return undefined;
  if (typeof valor !== 'string' || !/^\d+$/.test(valor) || Number(valor) <= 0) throw erro(PEDIDO_COTACAO_INVALIDO);
  return Number(valor);
}

Object.assign(mod, {
  listar, obter, criar, atualizar, excluir, resolverDaCotacao, filtroDaLista, _ganchoAntesDeApagar: null,
  NOME_MAX, PEDIDO_COTACAO_NAO_ENCONTRADO, PEDIDO_COTACAO_INVALIDO, NOME_OBRIGATORIO, NOME_LONGO, PRAZO_INVALIDO, PEDIDO_COTACAO_EXCLUIDO,
  nomeRepetido, comCotacoes,
});
module.exports = mod;
