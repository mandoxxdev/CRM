/**
 * Controle de Industrialização (Etapa 291, Comercial) — as tabelas `ind_*`.
 *
 * Decisões (spec: specs/modulo-comercial/01-controle-industrializacao/README.md):
 * - RN-291.01: número de nota, série, número de orçamento e código de produto são TEXT.
 * - RN-291.02: dinheiro em centavos inteiros (`*_centavos`), quantidade em ×10 000 inteiro (`*_milesimos`); o valor unitário fica em
 *   TEXTO com as casas do documento (até 10 no XML — Fase 2, achado 8: em centavos, 520 × 8,765 não fechava com o vProd). O SQLite
 *   não tem decimal; inteiro é exato.
 * - RN-291.03: `ind_nota_fiscal.chave_acesso` única (várias NULL são permitidas: nota digitada à mão ainda sem chave); documento único
 *   por ordem + SHA-256.
 * - O fornecedor é o do Compras (`fornecedores`): a nota guarda também o CNPJ e o nome do emitente do documento, para a nota de
 *   emitente ainda não cadastrado.
 */
const { dbRun, dbAll } = require('../compras/db');

const TABELAS = [
  `CREATE TABLE IF NOT EXISTS ind_ordem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE,
    cliente_id INTEGER NOT NULL,
    descricao TEXT,
    status TEXT NOT NULL DEFAULT 'aberta',
    data_abertura TEXT,
    valor_pedido_centavos INTEGER,
    valor_pedido_por INTEGER,
    valor_pedido_em TEXT,
    material_deduz_do_pedido INTEGER NOT NULL DEFAULT 1,
    deduz_por INTEGER,
    deduz_em TEXT,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ind_documento (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ordem_id INTEGER NOT NULL,
    nome_arquivo TEXT,
    tipo TEXT,
    finalidade TEXT,
    hash TEXT NOT NULL,
    caminho TEXT,
    tamanho INTEGER,
    status TEXT NOT NULL DEFAULT 'na_fila',
    mensagem TEXT,
    payload TEXT,
    nota_id INTEGER,
    orcamento_id INTEGER,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE (ordem_id, hash)
  )`,
  `CREATE TABLE IF NOT EXISTS ind_nota_fiscal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ordem_id INTEGER NOT NULL,
    documento_id INTEGER,
    fornecedor_id INTEGER,
    fornecedor_cnpj TEXT,
    fornecedor_nome TEXT,
    emitente_cnpj TEXT,
    emitente_nome TEXT,
    emitente_ie TEXT,
    destinatario_cnpj TEXT,
    destinatario_nome TEXT,
    entrega_cnpj TEXT,
    entrega_nome TEXT,
    numero TEXT,
    serie TEXT,
    chave_acesso TEXT UNIQUE,
    tipo TEXT NOT NULL DEFAULT 'venda',
    cfop TEXT,
    natureza TEXT,
    data_emissao TEXT,
    valor_produtos_centavos INTEGER NOT NULL DEFAULT 0,
    valor_desconto_centavos INTEGER NOT NULL DEFAULT 0,
    valor_ipi_centavos INTEGER NOT NULL DEFAULT 0,
    valor_frete_centavos INTEGER NOT NULL DEFAULT 0,
    valor_st_centavos INTEGER NOT NULL DEFAULT 0,
    valor_outros_centavos INTEGER NOT NULL DEFAULT 0,
    valor_total_centavos INTEGER NOT NULL DEFAULT 0,
    pedido_fornecedor TEXT,
    info_complementar TEXT,
    origem TEXT,
    confianca TEXT,
    divergencias TEXT,
    divergencias_aceitas TEXT,
    status TEXT NOT NULL DEFAULT 'extraido',
    revisado_por INTEGER,
    revisado_em TEXT,
    editado_por INTEGER,
    editado_em TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ind_nota_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nota_id INTEGER NOT NULL,
    sequencia INTEGER NOT NULL,
    codigo TEXT,
    descricao TEXT,
    ncm TEXT,
    cfop TEXT,
    unidade TEXT,
    quantidade_milesimos INTEGER NOT NULL DEFAULT 0,
    valor_unitario TEXT NOT NULL DEFAULT '0',
    valor_total_centavos INTEGER NOT NULL DEFAULT 0,
    valor_ipi_centavos INTEGER NOT NULL DEFAULT 0,
    orcamento_item_id INTEGER,
    vinculo_status TEXT NOT NULL DEFAULT 'sem_orcamento',
    vinculo_score REAL,
    vinculo_candidatos TEXT,
    UNIQUE (nota_id, sequencia)
  )`,
  `CREATE TABLE IF NOT EXISTS ind_orcamento (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ordem_id INTEGER NOT NULL,
    documento_id INTEGER,
    fornecedor_id INTEGER,
    fornecedor_nome TEXT,
    fornecedor_cnpj TEXT,
    numero TEXT,
    data_emissao TEXT,
    validade TEXT,
    condicao_pagamento TEXT,
    valor_mercadorias_centavos INTEGER NOT NULL DEFAULT 0,
    valor_ipi_centavos INTEGER NOT NULL DEFAULT 0,
    valor_total_centavos INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'extraido',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ind_orcamento_item (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    orcamento_id INTEGER NOT NULL,
    sequencia INTEGER NOT NULL,
    codigo TEXT,
    descricao TEXT,
    unidade TEXT,
    quantidade_milesimos INTEGER NOT NULL DEFAULT 0,
    valor_unitario TEXT NOT NULL DEFAULT '0',
    desconto_centavos INTEGER NOT NULL DEFAULT 0,
    valor_total_centavos INTEGER NOT NULL DEFAULT 0
  )`,
  // De-para aprendido (RN-291.17): vale entre ordens — o item de orçamento muda de id a cada ordem, então o que se guarda é o
  // código e a descrição normalizada do item de orçamento escolhido.
  `CREATE TABLE IF NOT EXISTS ind_depara (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fornecedor_chave TEXT NOT NULL,
    codigo_produto TEXT NOT NULL,
    orcamento_codigo TEXT,
    orcamento_descricao_norm TEXT,
    created_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE (fornecedor_chave, codigo_produto)
  )`,
  `CREATE TABLE IF NOT EXISTS ind_pagamento (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ordem_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    valor_centavos INTEGER NOT NULL,
    data TEXT NOT NULL,
    observacao TEXT,
    informado_por INTEGER,
    informado_em TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ind_apuracao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ordem_id INTEGER NOT NULL,
    versao INTEGER NOT NULL,
    snapshot TEXT NOT NULL,
    gerado_por INTEGER,
    gerado_em TEXT DEFAULT (datetime('now')),
    arquivo_xlsx TEXT,
    arquivo_pdf TEXT,
    UNIQUE (ordem_id, versao)
  )`,
  'CREATE INDEX IF NOT EXISTS idx_ind_documento_ordem ON ind_documento(ordem_id)',
  'CREATE INDEX IF NOT EXISTS idx_ind_nota_ordem ON ind_nota_fiscal(ordem_id)',
  'CREATE INDEX IF NOT EXISTS idx_ind_nota_item_nota ON ind_nota_item(nota_id)',
  'CREATE INDEX IF NOT EXISTS idx_ind_orcamento_ordem ON ind_orcamento(ordem_id)',
  'CREATE INDEX IF NOT EXISTS idx_ind_orcamento_item_orc ON ind_orcamento_item(orcamento_id)',
  'CREATE INDEX IF NOT EXISTS idx_ind_pagamento_ordem ON ind_pagamento(ordem_id)',
];

const pronto = new WeakMap();
/** Cria as tabelas uma vez por conexão (lazy, como a lista de preços). */
function garantirTabelas(db) {
  if (pronto.has(db)) return pronto.get(db);
  const p = (async () => {
    for (const sql of TABELAS) await dbRun(db, sql);
    return true;
  })();
  p.catch(() => pronto.delete(db));
  pronto.set(db, p);
  return p;
}

/** Os nomes das tabelas (para os testes conferirem que existem). */
async function tabelasExistentes(db) {
  const rows = await dbAll(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'ind_%' ORDER BY name");
  return rows.map((r) => r.name);
}

module.exports = { garantirTabelas, tabelasExistentes };
