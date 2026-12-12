/**
 * Etapa 331 (RN-PC.20, RN-331.01 a 07) — os DEPARTAMENTOS, cadastrados pelo Compras (Compras -> Departamentos).
 *
 * A lista e a de `setores_requisicao_almoxarifado` (a mesma do campo Departamento da requisicao e do destino do item dividido do
 * pedido, Etapa 324). Ela nasce com os 14 do sistema (`SETORES_MODULO_SEED`: 9 ligados a um modulo, 5 de fabrica). O Compras
 * acrescenta os extras (`extra = 1`).
 *
 * O QUE CADA UM PODE (decisao B135):
 *  - ligado a modulo (`modulo_origem` nao nulo): nao renomeia nem desativa — e o setor padrao da requisicao do modulo
 *    (`getSetorByModulo`, que exige `ativo = 1`);
 *  - do sistema sem modulo (os 5 de fabrica): desativa e reativa, nao renomeia — o `ensureSetoresRequisicao` (a cada boot) e as
 *    permissoes padrao os acham pelo NOME;
 *  - do Compras: renomeia (so se ainda nao foi usado), desativa e reativa.
 *
 * O NOME e a chave de fato: `requisicoes_almoxarifado.departamento`/`.setor` e `itens_pedido_compra_destinos.setor` gravam texto.
 * Renomear um departamento ja usado deixaria os registros antigos com um nome que nao existe mais na lista (o filtro de material da
 * requisicao o trataria como desconhecido); propagar reescreveria o historico. Por isso o usado nao renomeia: desativa e cadastra
 * outro. A condicao de "nao usado" vai no proprio `UPDATE` (o molde da C218), nao so na conferencia antes.
 *
 * Nome repetido e comparado sem maiuscula/minuscula e sem acento (a `chaveDoNome`), contra ativos e desativados. Como o SQLite nao
 * tira acento, a conferencia e em JS — e as gravacoes passam por uma fila no processo (`emFila`, premissa de UM processo, C132),
 * senao dois cliques com "Solda" e "solda" passavam os dois.
 *
 * Sem exclusao: desativar tira das listas de escolha (pedido e requisicao), e o que ja foi gravado continua valido.
 */
const { dbGet, dbAll, dbRun } = require('../almoxarifado/db');
const { ensureSetoresRequisicao } = require('../almoxarifado/sectorMaterialService');

const NOME_MAX = 60;
const MSG = {
  vazio: 'Informe o nome do departamento.',
  longo: `O nome do departamento pode ter no máximo ${NOME_MAX} caracteres.`,
  repetido: 'Já existe um departamento com esse nome.',
  repetidoDesativado: 'Já existe um departamento desativado com esse nome — reative-o na lista.',
  naoEncontrado: 'Departamento não encontrado.',
  modulo: 'Este departamento é ligado a um módulo do sistema e não pode ser renomeado nem desativado.',
  sistema: 'Este departamento vem do sistema e não pode ser renomeado.',
  usado: 'Este departamento já foi usado em requisições ou pedidos de compra e não pode ser renomeado. Desative-o e cadastre um novo '
    + 'com o nome certo.',
  ativoInvalido: 'Informe se o departamento fica ativo (true ou false).',
};

function erro(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

/** Aparado, com os espacos internos repetidos reduzidos a um. */
function limparNome(nome) {
  return String(nome == null ? '' : nome).trim().replace(/\s+/g, ' ');
}

/** A chave do "repetido": sem caixa e sem acento. */
function chaveDoNome(nome) {
  return limparNome(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// O departamento "usado": um registro que grava o NOME dele. TRIM + NOCASE porque a requisicao grava o texto que veio.
const EM_USO_SQL = `(EXISTS (SELECT 1 FROM requisicoes_almoxarifado r
      WHERE TRIM(r.departamento) = s.nome COLLATE NOCASE OR TRIM(r.setor) = s.nome COLLATE NOCASE)
   OR EXISTS (SELECT 1 FROM itens_pedido_compra_destinos d WHERE d.setor = s.nome COLLATE NOCASE))`;

const SELECT_SQL = `SELECT s.id, s.nome, s.modulo_origem, s.ativo, COALESCE(s.extra, 0) AS extra, s.ordem, ${EM_USO_SQL} AS em_uso
  FROM setores_requisicao_almoxarifado s`;

function formatar(l) {
  if (!l) return l;
  const extra = Number(l.extra) === 1 ? 1 : 0;
  return {
    id: l.id,
    nome: l.nome,
    modulo_origem: l.modulo_origem || null,
    ativo: Number(l.ativo) === 1 ? 1 : 0,
    extra,
    ordem: l.ordem,
    origem: l.modulo_origem ? 'modulo' : (extra ? 'compras' : 'sistema'),
    em_uso: Number(l.em_uso) === 1,
  };
}

let fila = Promise.resolve();
function emFila(fn) {
  const vez = fila.then(fn, fn);
  fila = vez.catch(() => {});
  return vez;
}

function idValido(id) {
  return /^[1-9]\d*$/.test(String(id == null ? '' : id).trim()) ? Number(id) : null;
}

async function ler(db, id) {
  return formatar(await dbGet(db, `${SELECT_SQL} WHERE s.id = ?`, [id]));
}

async function listar(db) {
  await ensureSetoresRequisicao(db);
  return (await dbAll(db, `${SELECT_SQL} ORDER BY s.ordem, s.nome`)).map(formatar);
}

/** Valida o nome e confere o repetido (ignorando `ignorarId`). Devolve o nome limpo. */
async function validarNome(db, nome, ignorarId = null) {
  const limpo = limparNome(nome);
  if (!limpo) throw erro(400, MSG.vazio);
  if (limpo.length > NOME_MAX) throw erro(400, MSG.longo);
  const chave = chaveDoNome(limpo);
  const todos = await dbAll(db, 'SELECT id, nome, ativo FROM setores_requisicao_almoxarifado');
  const igual = todos.find((t) => t.id !== ignorarId && chaveDoNome(t.nome) === chave);
  if (igual) throw erro(400, Number(igual.ativo) === 1 ? MSG.repetido : MSG.repetidoDesativado);
  return limpo;
}

function criar(db, nome) {
  return emFila(async () => {
    await ensureSetoresRequisicao(db);
    const limpo = await validarNome(db, nome);
    // `tipo_setor = 'ambos'` (B135): a requisicao com departamento do Compras nao filtra material por tipo de uso.
    const r = await dbRun(db, `INSERT INTO setores_requisicao_almoxarifado (nome, codigo, modulo_origem, tipo_setor, ativo, ordem, extra)
      SELECT ?, NULL, NULL, 'ambos', 1, COALESCE(MAX(ordem), 0) + 1, 1 FROM setores_requisicao_almoxarifado`, [limpo]);
    return ler(db, r.lastID);
  });
}

function renomear(db, idBruto, nome) {
  return emFila(async () => {
    await ensureSetoresRequisicao(db);
    const id = idValido(idBruto);
    const atual = id ? await ler(db, id) : null;
    if (!atual) throw erro(404, MSG.naoEncontrado);
    if (atual.origem === 'modulo') throw erro(400, MSG.modulo);
    if (atual.origem === 'sistema') throw erro(400, MSG.sistema);
    if (atual.em_uso) throw erro(400, MSG.usado);
    const limpo = await validarNome(db, nome, id);
    // A conferencia de "nao usado" e de "do Compras" volta no proprio comando: uma requisicao gravada na janela nao fica orfa.
    const r = await dbRun(db, `UPDATE setores_requisicao_almoxarifado SET nome = ?
      WHERE id = ? AND COALESCE(extra, 0) = 1 AND modulo_origem IS NULL
        AND NOT ${EM_USO_SQL.replace(/s\.nome/g, 'setores_requisicao_almoxarifado.nome')}`, [limpo, id]);
    if (r.changes === 0) throw erro(400, MSG.usado);
    return { departamento: await ler(db, id), anterior: atual };
  });
}

function lerAtivo(valor) {
  if (valor === true || valor === 1 || valor === '1' || valor === 'true') return 1;
  if (valor === false || valor === 0 || valor === '0' || valor === 'false') return 0;
  return null;
}

function mudarAtivo(db, idBruto, valor) {
  return emFila(async () => {
    await ensureSetoresRequisicao(db);
    const ativo = lerAtivo(valor);
    if (ativo === null) throw erro(400, MSG.ativoInvalido);
    const id = idValido(idBruto);
    const atual = id ? await ler(db, id) : null;
    if (!atual) throw erro(404, MSG.naoEncontrado);
    if (atual.origem === 'modulo') throw erro(400, MSG.modulo);
    if (atual.ativo === ativo) return { departamento: atual, mudou: false };
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = ? WHERE id = ? AND modulo_origem IS NULL', [ativo, id]);
    return { departamento: await ler(db, id), anterior: atual, mudou: true };
  });
}

module.exports = { MSG, NOME_MAX, limparNome, chaveDoNome, listar, criar, renomear, mudarAtivo };
