/**
 * Vínculo item da nota × item do orçamento (Etapa 291, RN-291.16/.17 e Fase 2, achados 4, 5 e 15).
 *
 * Ordem da decisão para cada item de nota (que não seja de remessa nem já `confirmado`):
 *   1. de-para aprendido (fornecedor + código do produto → código/descrição do item de orçamento), resolvido DENTRO dos orçamentos
 *      desta ordem: um destino → `automatico` (unidade diferente → `sugerido`); vários → `sugerido`;
 *   2. pontuação: dimensões > descrição > quantidade > valor unitário (0 a 1). Melhor ≥ 0,75 e sozinho acima disso → `automatico`;
 *      ≥ 0,45 → `sugerido` (o item fica SEM orçamento até alguém confirmar: sugestão não mexe no saldo); abaixo → `sem_orcamento`.
 * Só concorrem os orçamentos da mesma ordem e do mesmo fornecedor (chave = CNPJ, senão id do Compras, senão nome normalizado).
 */
const { dbRun, dbGet, dbAll } = require('../compras/db');
const { paraMilesimos } = require('./numeros');

const LIMITE_AUTOMATICO = 0.75;
const LIMITE_SUGERIDO = 0.45;

const normalizar = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toUpperCase()
  .replace(/(\d),(\d)/g, '$1.$2')
  .replace(/[^A-Z0-9.]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const soDigitos = (s) => String(s == null ? '' : s).replace(/\D/g, '');

/** Números da descrição (dimensões: "CHAPA 3/16 X 1200 X 3000" → 3, 16, 1200, 3000), sem zeros à esquerda. */
function dimensoes(desc) {
  const t = normalizar(desc);
  const nums = t.match(/\d+(?:\.\d+)?/g) || [];
  return nums.map((n) => String(Number(n)));
}

/** Palavras da descrição (sem números e sem as muito curtas). */
function palavras(desc) {
  return normalizar(desc).split(' ').filter((w) => w.length >= 2 && !/\d/.test(w));
}

function jaccard(a, b) {
  const A = new Set(a); const B = new Set(b);
  if (A.size === 0 && B.size === 0) return null;
  let inter = 0;
  A.forEach((x) => { if (B.has(x)) inter += 1; });
  const uniao = new Set([...A, ...B]).size;
  return uniao === 0 ? 0 : inter / uniao;
}

const proximidade = (a, b) => {
  const x = Math.abs(Number(a) || 0); const y = Math.abs(Number(b) || 0);
  if (x === 0 && y === 0) return null;
  return 1 - Math.abs(x - y) / Math.max(x, y);
};

const unitarioNum = (v) => {
  const m = paraMilesimos(v);
  return m == null ? 0 : m;
};

/** Pontuação 0–1 entre um item de nota e um item de orçamento (pura, para os testes). */
function pontuar(itemNota, itemOrc) {
  if (itemNota.codigo && itemOrc.codigo && normalizar(itemNota.codigo) === normalizar(itemOrc.codigo)) return 1;
  const partes = [
    [0.4, jaccard(dimensoes(itemNota.descricao), dimensoes(itemOrc.descricao))],
    [0.35, jaccard(palavras(itemNota.descricao), palavras(itemOrc.descricao))],
    [0.1, proximidade(itemNota.quantidade_milesimos, itemOrc.quantidade_milesimos)],
    [0.15, proximidade(unitarioNum(itemNota.valor_unitario), unitarioNum(itemOrc.valor_unitario))],
  ].filter(([, v]) => v != null);
  const pesos = partes.reduce((s, [p]) => s + p, 0);
  if (pesos === 0) return 0;
  return Math.round((partes.reduce((s, [p, v]) => s + p * v, 0) / pesos) * 1000) / 1000;
}

const mesmaUnidade = (a, b) => !a || !b || normalizar(a) === normalizar(b);

/** Chave do fornecedor (achado 15): CNPJ, senão id do Compras, senão nome normalizado. */
function chaveFornecedor({ fornecedor_cnpj, fornecedor_id, fornecedor_nome }) {
  const cnpj = soDigitos(fornecedor_cnpj);
  if (cnpj) return `cnpj:${cnpj}`;
  if (fornecedor_id) return `id:${fornecedor_id}`;
  const nome = normalizar(fornecedor_nome);
  return nome ? `nome:${nome}` : null;
}

function mesmoFornecedor(nota, orc) {
  const cn = soDigitos(nota.fornecedor_cnpj); const co = soDigitos(orc.fornecedor_cnpj);
  if (cn && co) return cn === co;
  if (nota.fornecedor_id && orc.fornecedor_id) return Number(nota.fornecedor_id) === Number(orc.fornecedor_id);
  const nn = normalizar(nota.fornecedor_nome); const no = normalizar(orc.fornecedor_nome);
  return Boolean(nn && no && (nn === no || nn.startsWith(no) || no.startsWith(nn)));
}

/**
 * Decide o vínculo de um item (puro): recebe os itens de orçamento candidatos (já do mesmo fornecedor) e o de-para, se houver.
 * Devolve { orcamento_item_id, vinculo_status, vinculo_score, candidatos: [{ orcamento_item_id, score }] }.
 */
function decidir(itemNota, itensOrc, depara) {
  const ranking = itensOrc
    .map((oi) => ({ orcamento_item_id: oi.id, score: pontuar(itemNota, oi), unidade: oi.unidade }))
    .sort((a, b) => b.score - a.score);
  const candidatos = ranking.slice(0, 5).map(({ orcamento_item_id, score }) => ({ orcamento_item_id, score }));

  if (depara) {
    const destinos = itensOrc.filter((oi) => (depara.orcamento_codigo && normalizar(oi.codigo) === normalizar(depara.orcamento_codigo))
      || (!depara.orcamento_codigo && depara.orcamento_descricao_norm && normalizar(oi.descricao) === depara.orcamento_descricao_norm));
    if (destinos.length === 1) {
      const d = destinos[0];
      const status = mesmaUnidade(itemNota.unidade, d.unidade) ? 'automatico' : 'sugerido';
      return {
        orcamento_item_id: status === 'automatico' ? d.id : null, vinculo_status: status, vinculo_score: 1,
        candidatos: [{ orcamento_item_id: d.id, score: 1, origem: 'depara' }, ...candidatos.filter((c) => c.orcamento_item_id !== d.id)].slice(0, 5),
      };
    }
    if (destinos.length > 1) {
      return {
        orcamento_item_id: null, vinculo_status: 'sugerido', vinculo_score: 1,
        candidatos: destinos.map((d) => ({ orcamento_item_id: d.id, score: 1, origem: 'depara' })),
      };
    }
  }

  const melhor = ranking[0];
  if (!melhor || melhor.score < LIMITE_SUGERIDO) {
    return { orcamento_item_id: null, vinculo_status: 'sem_orcamento', vinculo_score: melhor ? melhor.score : null, candidatos };
  }
  const empatados = ranking.filter((r) => r.score >= LIMITE_AUTOMATICO).length;
  if (melhor.score >= LIMITE_AUTOMATICO && empatados === 1 && mesmaUnidade(itemNota.unidade, melhor.unidade)) {
    return { orcamento_item_id: melhor.orcamento_item_id, vinculo_status: 'automatico', vinculo_score: melhor.score, candidatos };
  }
  return { orcamento_item_id: null, vinculo_status: 'sugerido', vinculo_score: melhor.score, candidatos };
}

/** Os orçamentos da ordem com os itens. */
async function orcamentosDaOrdem(db, ordemId) {
  const orcs = await dbAll(db, 'SELECT * FROM ind_orcamento WHERE ordem_id = ? ORDER BY id', [ordemId]);
  const itens = orcs.length
    ? await dbAll(db, `SELECT * FROM ind_orcamento_item WHERE orcamento_id IN (${orcs.map(() => '?').join(',')}) ORDER BY orcamento_id, sequencia`, orcs.map((o) => o.id))
    : [];
  return orcs.map((o) => ({ ...o, itens: itens.filter((i) => i.orcamento_id === o.id) }));
}

/** Reassocia ao cadastro do Compras, pelo CNPJ, as notas e os orçamentos desta ordem ainda sem fornecedor (achado 15). */
async function reassociarFornecedores(db, ordemId) {
  for (const tabela of ['ind_nota_fiscal', 'ind_orcamento']) {
    const linhas = await dbAll(db, `SELECT id, fornecedor_cnpj FROM ${tabela} WHERE ordem_id = ? AND fornecedor_id IS NULL AND fornecedor_cnpj IS NOT NULL`, [ordemId]);
    for (const l of linhas) {
      const f = await acharFornecedorPorCnpj(db, l.fornecedor_cnpj);
      if (f) await dbRun(db, `UPDATE ${tabela} SET fornecedor_id = ? WHERE id = ?`, [f.id, l.id]);
    }
  }
}

/** O fornecedor do Compras com este CNPJ (comparando só os dígitos). */
async function acharFornecedorPorCnpj(db, cnpj) {
  const d = soDigitos(cnpj);
  if (!d) return null;
  try {
    return await dbGet(db, `SELECT id, razao_social, nome_fantasia FROM fornecedores
      WHERE REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(cnpj, ''), '.', ''), '/', ''), '-', ''), ' ', '') = ? LIMIT 1`, [d]);
  } catch (e) {
    if (/no such table/.test(e.message)) return null;
    throw e;
  }
}

/** Refaz o vínculo dos itens das notas indicadas (ou de todas da ordem). Não mexe em `confirmado` nem em remessa. */
async function vincularOrdem(db, ordemId, { notaIds = null } = {}) {
  await reassociarFornecedores(db, ordemId);
  const orcs = await orcamentosDaOrdem(db, ordemId);
  const notas = await dbAll(db, `SELECT * FROM ind_nota_fiscal WHERE ordem_id = ?${notaIds ? ` AND id IN (${notaIds.map(() => '?').join(',')})` : ''}`,
    notaIds ? [ordemId, ...notaIds] : [ordemId]);
  const conta = { automaticos: 0, sugeridos: 0, sem_orcamento: 0, confirmados: 0 };
  for (const nota of notas) {
    const itens = await dbAll(db, 'SELECT * FROM ind_nota_item WHERE nota_id = ? ORDER BY sequencia', [nota.id]);
    if (nota.tipo === 'remessa') {
      // remessa fica fora do vínculo e do faturado (achado 1): limpa o que não foi decidido por alguém
      await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = NULL, vinculo_status = 'sem_orcamento', vinculo_score = NULL, vinculo_candidatos = NULL WHERE nota_id = ? AND vinculo_status <> 'confirmado'", [nota.id]);
      continue;
    }
    const itensOrc = orcs.filter((o) => mesmoFornecedor(nota, o)).flatMap((o) => o.itens);
    const chave = chaveFornecedor(nota);
    for (const it of itens) {
      if (it.vinculo_status === 'confirmado') { conta.confirmados += 1; continue; }
      const depara = chave && it.codigo
        ? await dbGet(db, 'SELECT * FROM ind_depara WHERE fornecedor_chave = ? AND codigo_produto = ?', [chave, normalizar(it.codigo)])
        : null;
      const d = decidir(it, itensOrc, depara);
      await dbRun(db, 'UPDATE ind_nota_item SET orcamento_item_id = ?, vinculo_status = ?, vinculo_score = ?, vinculo_candidatos = ? WHERE id = ?',
        [d.orcamento_item_id, d.vinculo_status, d.vinculo_score, JSON.stringify(d.candidatos), it.id]);
      if (d.vinculo_status === 'automatico') conta.automaticos += 1;
      else if (d.vinculo_status === 'sugerido') conta.sugeridos += 1;
      else conta.sem_orcamento += 1;
    }
  }
  return conta;
}

const erro = (status, message) => Object.assign(new Error(message), { status });

/** O item da nota com a nota (para as rotas). */
async function itemComNota(db, itemId) {
  const it = await dbGet(db, `SELECT i.*, n.ordem_id, n.fornecedor_cnpj, n.fornecedor_id, n.fornecedor_nome, n.tipo AS nota_tipo
    FROM ind_nota_item i JOIN ind_nota_fiscal n ON n.id = i.nota_id WHERE i.id = ?`, [itemId]);
  if (!it) throw erro(404, 'Item não encontrado.');
  return it;
}

/**
 * Decisão de alguém (RN-291.17, achado 4): liga o item ao item de orçamento — ou a nenhum (null) — e marca `confirmado`.
 * Ligando, grava o de-para (fornecedor + código do produto → código e descrição do item escolhido). Desligando, não grava.
 */
async function confirmarVinculo(db, itemId, orcamentoItemId, userId) {
  const it = await itemComNota(db, itemId);
  if (orcamentoItemId == null) {
    await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = NULL, vinculo_status = 'confirmado', vinculo_score = NULL WHERE id = ?", [itemId]);
    return { ok: true, status: 'confirmado', orcamento_item_id: null };
  }
  const oi = await dbGet(db, `SELECT oi.*, o.ordem_id FROM ind_orcamento_item oi JOIN ind_orcamento o ON o.id = oi.orcamento_id WHERE oi.id = ?`, [orcamentoItemId]);
  if (!oi || Number(oi.ordem_id) !== Number(it.ordem_id)) throw erro(400, 'Este item de orçamento não é desta ordem.');
  await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = ?, vinculo_status = 'confirmado', vinculo_score = 1 WHERE id = ?", [oi.id, itemId]);
  const chave = chaveFornecedor(it);
  if (chave && it.codigo) {
    await dbRun(db, `INSERT INTO ind_depara (fornecedor_chave, codigo_produto, orcamento_codigo, orcamento_descricao_norm, created_by)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (fornecedor_chave, codigo_produto) DO UPDATE SET orcamento_codigo = excluded.orcamento_codigo,
        orcamento_descricao_norm = excluded.orcamento_descricao_norm, created_by = excluded.created_by, created_at = datetime('now')`,
    [chave, normalizar(it.codigo), oi.codigo ? normalizar(oi.codigo) : null, normalizar(oi.descricao), userId || null]);
  }
  return { ok: true, status: 'confirmado', orcamento_item_id: oi.id };
}

/** Os candidatos de um item, com a pontuação e o que o usuário precisa ver para escolher. */
async function candidatosDoItem(db, itemId) {
  const it = await itemComNota(db, itemId);
  const orcs = await orcamentosDaOrdem(db, it.ordem_id);
  const nota = { fornecedor_cnpj: it.fornecedor_cnpj, fornecedor_id: it.fornecedor_id, fornecedor_nome: it.fornecedor_nome };
  const doFornecedor = orcs.filter((o) => mesmoFornecedor(nota, o));
  const lista = [];
  (doFornecedor.length ? doFornecedor : orcs).forEach((o) => o.itens.forEach((oi) => lista.push({
    orcamento_item_id: oi.id, orcamento_id: o.id, orcamento_numero: o.numero, fornecedor_nome: o.fornecedor_nome,
    codigo: oi.codigo, descricao: oi.descricao, unidade: oi.unidade, quantidade_milesimos: oi.quantidade_milesimos,
    valor_unitario: oi.valor_unitario, score: pontuar(it, oi), mesmo_fornecedor: doFornecedor.includes(o),
  })));
  return lista.sort((a, b) => b.score - a.score);
}

module.exports = {
  normalizar, pontuar, decidir, chaveFornecedor, mesmoFornecedor, acharFornecedorPorCnpj,
  vincularOrdem, confirmarVinculo, candidatosDoItem, orcamentosDaOrdem, LIMITE_AUTOMATICO, LIMITE_SUGERIDO,
};
