/**
 * Etapa 308 (Compras) — o ultimo preco comprado de cada material, para o formulario do pedido e da cotacao (RN-308.01, 02 e 07).
 *
 * So PEDIDO entra (B109): cotacao e oferta, inclusive rejeitada. Pedido cancelado ou rejeitado (status sem caixa e sem espaco) fora,
 * linha sem preco (valor_unitario <= 0) fora. Ordem: data do pedido (sem ela, a de criacao), depois id do pedido e da linha, todos
 * decrescentes. `excluirPedido` tira o pedido em edicao. Leitura pura.
 */
const { dbAll } = require('../almoxarifado/db');

const MAXIMO_MATERIAIS = 200;
const MSG_MAXIMO = `No máximo ${MAXIMO_MATERIAIS} materiais por consulta`;

/** Inteiro positivo, ou null. */
function idValido(v) {
  const s = String(v == null ? '' : v).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** `"1, 2,x,2"` -> [1, 2] (distintos, na ordem; o que nao e inteiro positivo e ignorado). */
function lerIds(texto) {
  const vistos = new Set();
  for (const parte of String(texto == null ? '' : texto).split(',')) {
    const n = idValido(parte);
    if (n != null) vistos.add(n);
  }
  return [...vistos];
}

/**
 * A data de um documento de compra (pedido, cotacao) em SQL; vazia, em branco ou NULL (o formulario antigo mandava '' — Fase 2 (2) da
 * 308) vale a data de criacao no dia de Brasilia (`created_at` e UTC; -3 h, Brasilia sem horario de verao — Fase 2 (5)); so o dia
 * (10 caracteres). Etapa 309 (RN-309.01, G19): a mesma expressao serve o historico de precos do material (`fornecedoresDoMaterial`).
 */
const dataDoDocumentoSql = (alias, coluna) =>
  `substr(COALESCE(NULLIF(TRIM(${alias}.${coluna}), ''), date(${alias}.created_at, '-3 hours')), 1, 10)`;

const DATA_DO_PEDIDO = dataDoDocumentoSql('p', 'data_pedido');

const SELECT_LINHA = `SELECT i.material_id, p.id AS pedido_id, p.numero,
    ${DATA_DO_PEDIDO} AS data,
    p.fornecedor_id, COALESCE(NULLIF(TRIM(f.nome_fantasia), ''), f.razao_social) AS fornecedor_nome,
    i.valor_unitario, i.unidade,
    ROW_NUMBER() OVER (PARTITION BY i.material_id
      ORDER BY ${DATA_DO_PEDIDO} DESC, p.id DESC, i.id DESC) AS ordem
  FROM itens_pedido_compra i
  JOIN pedidos_compra p ON p.id = i.pedido_id
  LEFT JOIN fornecedores f ON f.id = p.fornecedor_id`;

async function maisRecentes(db, materiais, { fornecedorId, excluirPedido }) {
  const marcas = materiais.map(() => '?').join(',');
  const params = [...materiais];
  let filtro = '';
  if (fornecedorId != null) { filtro += ' AND p.fornecedor_id = ?'; params.push(fornecedorId); }
  if (excluirPedido != null) { filtro += ' AND p.id <> ?'; params.push(excluirPedido); }
  const linhas = await dbAll(db, `SELECT * FROM (${SELECT_LINHA}
      WHERE i.material_id IN (${marcas}) AND typeof(i.valor_unitario) IN ('integer', 'real') AND i.valor_unitario > 0
        AND LOWER(TRIM(COALESCE(p.status, ''))) NOT IN ('cancelado', 'rejeitado')${filtro}
    ) WHERE ordem = 1`, params);
  const mapa = new Map();
  for (const l of linhas) {
    mapa.set(l.material_id, {
      pedido_id: l.pedido_id,
      numero: l.numero,
      data: l.data,
      fornecedor_id: l.fornecedor_id,
      fornecedor_nome: l.fornecedor_nome,
      valor_unitario: l.valor_unitario,
      unidade: l.unidade,
    });
  }
  return mapa;
}

/**
 * @returns {Promise<Object<string, {ultimo: object, do_fornecedor: object|null}>>} so os materiais com alguma compra.
 */
async function ultimosPrecos(db, { materiais, fornecedorId = null, excluirPedido = null }) {
  if (!materiais.length) return {};
  if (materiais.length > MAXIMO_MATERIAIS) {
    const e = new Error(MSG_MAXIMO); e.status = 400; throw e;
  }
  const geral = await maisRecentes(db, materiais, { excluirPedido });
  const doFornecedor = fornecedorId != null ? await maisRecentes(db, materiais, { fornecedorId, excluirPedido }) : new Map();
  const resposta = {};
  for (const [materialId, ultimo] of geral) {
    resposta[materialId] = { ultimo, do_fornecedor: doFornecedor.get(materialId) || null };
  }
  return resposta;
}

/** Handler da rota (`req.query`: materiais, fornecedor_id, excluir_pedido). */
function criarHandler(db) {
  return async (req, res) => {
    try {
      res.json(await ultimosPrecos(db, {
        materiais: lerIds(req.query.materiais),
        fornecedorId: idValido(req.query.fornecedor_id),
        excluirPedido: idValido(req.query.excluir_pedido),
      }));
    } catch (e) {
      res.status(e.status || 500).json({ error: e.message });
    }
  };
}

module.exports = { ultimosPrecos, lerIds, idValido, criarHandler, dataDoDocumentoSql, MAXIMO_MATERIAIS, MSG_MAXIMO };
