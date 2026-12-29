/**
 * Etapa 66 — motivo de movimentacao como CADASTRO (feature 01, requisito 4.3).
 *
 * Plano: docs/superpowers/plans/2026-10-01-almoxarifado-etapa66-motivos-de-movimentacao.md
 * (a secao "Fase 2 — revisao do plano" prevalece sobre o texto anterior dele).
 *
 * A regra mora AQUI e a rota so traduz HTTP — mesma divisao do nonConformityService: o servico
 * lanca com `.status` + a mensagem literal do contrato, e a rota nao revalida nada (duplicar a
 * regua e como a mensagem literal se parte em duas).
 *
 * ── DECISOES (letra B do documento de novidades) ─────────────────────────────────────────────
 *  - D3: os tipos a que o motivo serve ficam numa coluna JSON (`tipos TEXT`) na propria linha. Sem
 *    transacao utilizavel nesta base, uma tabela de juncao (DELETE + INSERTs no PUT) poderia ficar
 *    pela metade e deixar um motivo sem tipos; uma linha so e atomica.
 *  - D6 revista na Fase 2: unicidade por `nome_normalizado` (trim + NFC + minusculas pt-BR) com
 *    UNIQUE, e nao `COLLATE NOCASE` — que so dobra ASCII ("Manutenção" x "MANUTENÇÃO" entrariam os
 *    dois) e nao existe no Postgres para onde a base vai migrar.
 *  - D8: o tipo e comparado EXATO — `AJUSTE` nao casa com `AJUSTE_POSITIVO`.
 *  - Filtro por tipo e ordenacao em JS, nao em `json_each`/ORDER BY: a lista e pequena (cadastro
 *    do admin) e a regua fica igual no SQLite e no Postgres.
 */
const { dbAll, dbGet, dbRun } = require('./db');
// Resolvido na hora da chamada (e nao desestruturado): o stub de auditoria dos testes da RN-02
// da Etapa 19 so alcanca chamadas feitas por `audit.registrarAuditoria(...)`.
const audit = require('./audit');
const { TIPOS_MOVIMENTO_ROTA } = require('./schemas');
const { TIPOS_MOVIMENTO } = require('./schema');

const TABELA = 'motivos_movimentacao_almoxarifado';

// Etapa 344 (B1727, RN-344.01): os tipos a que um motivo pode servir — os da rota generica e o ESTORNO (a janela de estorno usa a
// lista). Etapa 345 (B1731, RN-345.01): e o BLOQUEIO (a janela Bloquear material da tela de Inspecoes). A ESCOLHA DA LISTA
// OBRIGATORIA continua so com TIPOS_MOVIMENTO_ROTA (B1728, B1731): o estorno e o bloqueio ficam fora dela.
// Etapa 346 (B1735, RN-346.01): e o DESBLOQUEIO (a mesma janela, no Desbloquear material) — tambem fora da obrigatoria.
// Etapa 347 (B1739): a DEVOLUCAO NAO entra aqui — ja e um dos 15 da rota (o tipo simples da v2); a tela de Devolucoes julga por ele.
// Etapa 352 (B1752, RN-352.01): e o AJUSTE_INVENTARIO (a conclusao da contagem do inventario) — tipo DEDICADO: a rota generica continua a
// recusa-lo; so o cadastro o conhece. Diferente dos tres de cima, ele ENTRA na escolha da lista obrigatoria (B1753, TIPOS_OBRIGATORIAVEIS).
const TIPOS_DE_MOTIVO = Object.freeze([...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);

// Etapa 352 (B1753, RN-352.05): os tipos que a "Escolha da lista obrigatoria" aceita — os 15 da rota (as tres portas manuais) e o
// AJUSTE_INVENTARIO (a conclusao da contagem com ajustes, conferida na propria rota).
// Etapa 360 (B1778, RN-360.01): e os gestos que ja tinham a lista opcional — ESTORNO (rota /cancelar), BLOQUEIO e DESBLOQUEIO (os avulsos
// da tela de Inspecoes) — e a marcacao da tela de Devolucoes, DEVOLUCAO_DE_MATERIAL: NAO e tipo de motivo (a lista dela e a de DEVOLUCAO,
// B1739); e uma chave a parte porque DEVOLUCAO ja quer dizer a movimentacao feita a mao, e quem a marcou nao escolheu travar a tela.
const MARCACAO_DEVOLUCAO = 'DEVOLUCAO_DE_MATERIAL';
const TIPOS_OBRIGATORIAVEIS = Object.freeze([...TIPOS_MOVIMENTO_ROTA, 'AJUSTE_INVENTARIO', 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO',
  MARCACAO_DEVOLUCAO]);
// Etapa 360 (B1780): de qual tipo sao os motivos que satisfazem cada marcacao (so a da devolucao difere do proprio nome).
const tipoDaLista = (marcacao) => (marcacao === MARCACAO_DEVOLUCAO ? 'DEVOLUCAO' : marcacao);

const MSG = Object.freeze({
  NOME_OBRIGATORIO: 'Nome é obrigatório',
  TIPOS_OBRIGATORIOS: 'Informe ao menos um tipo de movimentação',
  tipoInvalido: (t) => `Tipo de movimentação inválido para motivo: ${t}`,
  DUPLICADO: 'Já existe um motivo com este nome',
  DUPLICADO_INATIVO: 'Já existe um motivo desativado com este nome — reative-o',
  NAO_ENCONTRADO: 'Motivo de movimentação não encontrado',
  ATIVO_INVALIDO: 'ativo deve ser 0 ou 1',
  // Mesma frase que o motor usa para tipo forjado (stockService.registrarMovimentacao).
  TIPO_FILTRO_INVALIDO: 'Tipo de movimento inválido',
});

const erro = (status, message) => Object.assign(new Error(message), { status });

// Fase 5 (M1): caracteres invisiveis (zero-width, BOM, word joiner) saem, e todo espaco interno
// (inclusive o nao-quebravel) vira um so — "Avaria  manuseio", "Avaria manuseio" e
// "Avaria manuseio​" eram tres motivos que a lista mostrava iguais, e "​" passava como nome.
const limparNome = (nome) => String(nome).replace(/[​-‍⁠﻿]/g, '')
  .replace(/\s+/g, ' ').trim().normalize('NFC');

/** Chave de unicidade: "Manutenção", "MANUTENÇÃO" e a forma NFD do mesmo nome dao a mesma. */
function normalizarNome(nome) {
  return limparNome(nome).toLocaleLowerCase('pt-BR');
}

function validarNome(nome) {
  // So texto: `String(42)` e `String({})` virariam nome "42"/"[object Object]" em silencio.
  if (typeof nome !== 'string' || !limparNome(nome)) throw erro(400, MSG.NOME_OBRIGATORIO);
  return limparNome(nome);
}

/** Lista nao vazia, cada um da rota generica; repetidos saem em silencio, ordem preservada. */
function validarTipos(tipos) {
  if (!Array.isArray(tipos) || tipos.length === 0) throw erro(400, MSG.TIPOS_OBRIGATORIOS);
  const invalido = tipos.find((t) => !TIPOS_DE_MOTIVO.includes(t));
  if (invalido !== undefined) throw erro(400, MSG.tipoInvalido(invalido));
  return [...new Set(tipos)];
}

/** `ativo` so 0|1 (numero ou booleano). O molde de categorias aceita "0" como 1 — nao copiado. */
function validarAtivo(ativo) {
  if (ativo === 0 || ativo === 1) return ativo;
  if (ativo === true || ativo === false) return ativo ? 1 : 0;
  throw erro(400, MSG.ATIVO_INVALIDO);
}

function paraContrato(row) {
  let tipos = [];
  try { tipos = JSON.parse(row.tipos); } catch (e) { tipos = []; }
  return { id: row.id, nome: row.nome, tipos: Array.isArray(tipos) ? tipos : [], ativo: row.ativo ? 1 : 0 };
}

const resumo = (m) => ({ nome: m.nome, tipos: m.tipos, ativo: m.ativo });

async function auditar(db, payload, contexto) {
  // Best-effort (Etapa 19, RN-02): quando isto roda o efeito ja esta no banco.
  try {
    await audit.registrarAuditoria(db, payload);
  } catch (e) {
    console.error(`[almoxarifado] Falha ao registrar auditoria de ${contexto}:`, e.message);
  }
}

/**
 * A colisao e detectada pelo BANCO (indice UNIQUE em `nome_normalizado`), nao por SELECT previo —
 * SELECT-depois-INSERT tem janela de corrida. O SELECT aqui so escolhe QUAL das duas mensagens
 * dizer: a do desativado ensina o caminho (reativar), em vez de deixar o admin achar que o nome
 * esta "sumido mas ocupado".
 */
async function traduzirColisao(db, e, nomeNormalizado) {
  if (!/UNIQUE constraint/i.test(e.message)) throw e;
  const existente = await dbGet(db, `SELECT ativo FROM ${TABELA} WHERE nome_normalizado = ?`, [nomeNormalizado]);
  throw erro(400, existente && !existente.ativo ? MSG.DUPLICADO_INATIVO : MSG.DUPLICADO);
}

async function obterMotivo(db, id) {
  const row = await dbGet(db, `SELECT * FROM ${TABELA} WHERE id = ?`, [id]);
  return row ? paraContrato(row) : null;
}

/**
 * `todos` traz os inativos (a aba de Configuracoes precisa deles para reativar). `tipo` traz so os
 * ATIVOS que servem ao tipo e IGNORA `todos` — e a lista da tela de movimentacao, onde motivo
 * desativado nao pode ser oferecido.
 */
async function listarMotivos(db, { todos = false, tipo } = {}) {
  if (tipo !== undefined && !TIPOS_DE_MOTIVO.includes(tipo)) throw erro(400, MSG.TIPO_FILTRO_INVALIDO);
  const incluiInativos = todos && tipo === undefined;
  const rows = await dbAll(db, `SELECT * FROM ${TABELA}${incluiInativos ? '' : ' WHERE ativo = 1'}`);
  return rows.map(paraContrato)
    .filter((m) => tipo === undefined || m.tipos.includes(tipo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }) || a.id - b.id);
}

async function criarMotivo(db, body, autor = {}) {
  const nome = validarNome(body?.nome);
  const tipos = validarTipos(body?.tipos);
  const nomeNormalizado = normalizarNome(nome);
  let r;
  try {
    r = await dbRun(db, `INSERT INTO ${TABELA} (nome, nome_normalizado, tipos, ativo) VALUES (?, ?, ?, 1)`,
      [nome, nomeNormalizado, JSON.stringify(tipos)]);
  } catch (e) {
    await traduzirColisao(db, e, nomeNormalizado);
  }
  const criado = { id: r.lastID, nome, tipos, ativo: 1 };
  await auditar(db, {
    entidade: 'motivo_movimentacao', entidade_id: criado.id, acao: 'CRIACAO', ...autor,
    dados_novos: resumo(criado),
  }, 'criacao de motivo de movimentacao');
  return criado;
}

/** Preserve-when-omitted nos tres campos: `undefined` mantem; `null` e valor (e recusado). */
async function atualizarMotivo(db, id, body = {}, autor = {}) {
  const atual = await obterMotivo(db, id);
  if (!atual) throw erro(404, MSG.NAO_ENCONTRADO);
  const nome = body.nome === undefined ? atual.nome : validarNome(body.nome);
  const tipos = body.tipos === undefined ? atual.tipos : validarTipos(body.tipos);
  const ativo = body.ativo === undefined ? atual.ativo : validarAtivo(body.ativo);
  const nomeNormalizado = normalizarNome(nome);
  try {
    await dbRun(db, `UPDATE ${TABELA} SET nome = ?, nome_normalizado = ?, tipos = ?, ativo = ?,
      updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [nome, nomeNormalizado, JSON.stringify(tipos), ativo, atual.id]);
  } catch (e) {
    await traduzirColisao(db, e, nomeNormalizado);
  }
  // Editar os tipos de um motivo ja usado NAO reescreve o livro: a linha antiga guarda o texto e
  // o `motivo_id` do momento (D2).
  const novo = { id: atual.id, nome, tipos, ativo };
  await auditar(db, {
    entidade: 'motivo_movimentacao', entidade_id: atual.id, acao: 'EDICAO', ...autor,
    dados_anteriores: resumo(atual), dados_novos: resumo(novo),
  }, 'edicao de motivo de movimentacao');
  return novo;
}

/** Soft delete. `changes === 0` separa inexistente (404) de ja inativo (200 idempotente, sem auditar). */
async function desativarMotivo(db, id, autor = {}) {
  const anterior = await obterMotivo(db, id);
  const r = await dbRun(db, `UPDATE ${TABELA} SET ativo = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND ativo = 1`, [id]);
  if (r.changes === 0) {
    if (!anterior) throw erro(404, MSG.NAO_ENCONTRADO);
    return { success: true, ja_inativo: true };
  }
  await auditar(db, {
    entidade: 'motivo_movimentacao', entidade_id: anterior.id, acao: 'EXCLUSAO', ...autor,
    dados_anteriores: resumo(anterior), dados_novos: resumo({ ...anterior, ativo: 0 }),
  }, 'desativacao de motivo de movimentacao');
  return { success: true };
}

// ── Uso na movimentacao (Etapa 66, T2) ─────────────────────────────────────────────────────────

const MSG_USO = Object.freeze({
  // Etapa 382 (B1919): o campo como a tela o chama, nao o nome da coluna (era 'motivo_id deve ser um número inteiro positivo'
  // e 'Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois').
  FORMATO: 'Motivo: valor inválido (escolha um da lista)',
  OS_DOIS: 'Informe o motivo da lista ou o motivo digitado, não os dois',
  NAO_ENCONTRADO: MSG.NAO_ENCONTRADO,
  desativado: (nome) => `O motivo "${nome}" está desativado`,
  naoServe: (nome, tipo) => `O motivo "${nome}" não serve para movimentação do tipo ${tipo}`,
  // Fase 5 (M4): a `/transferencias` nao passa pelo Zod — `{a:1}` virava "Nome — [object Object]".
  COMPLEMENTO: 'Justificativa: deve ser texto', // Etapa 386 (RN-386.01): era 'justificativa deve ser texto'
  // Etapa 348 (B1746): o motivo da lista na decisao da NC so vale onde ha liberacao.
  SO_NA_LIBERACAO_NC: 'O motivo da lista só vale para Aceitar ou Aceitar sob desvio',
  // Etapa 352 (B1754): na conclusao do inventario, o motivo da lista so vale onde ha lancamento (aplicar_ajustes).
  SO_AO_APLICAR_AJUSTES: 'O motivo da lista só vale ao aplicar os ajustes',
});

const textoPreenchido = (v) => v !== undefined && v !== null && String(v).trim() !== '';

/**
 * Chamado no TOPO de `stockService.registrarMovimentacao`, ANTES da desestruturacao dos params
 * (revisao da Fase 2): o motor le `motivo` e `justificativa` dos params para a regra "exige
 * justificativa", para o livro, a auditoria e a fila de notificacao — reatribuir depois da
 * desestruturacao deixaria metade desses leitores com o valor antigo.
 *
 * Por estar no MOTOR, vale em toda porta que chega com `motivo_id`: v2 (o schema o declara como
 * `z.unknown()` de proposito, sem validar), `/transferencias` (body cru) e chamada direta. A
 * checagem de formato mora aqui para as duas rotas darem a MESMA mensagem (precedente da Etapa 56,
 * `codigo_lido_*`).
 *
 * Devolve params NOVOS (nunca muta os do chamador). Sem `motivo_id` (ausente ou `null`), devolve os
 * params com `motivo_id: null` e o resto intocado — o texto livre de hoje passa identico (RN-07).
 *
 * Tipo invalido NAO e julgado aqui: os params voltam como vieram e o motor recusa logo em seguida
 * com a mensagem de hoje ('Tipo de movimento inválido'). Ordem fixa do contrato: tipo primeiro.
 */
async function resolverMotivoDoCadastro(db, params) {
  if (!params || typeof params !== 'object') return params;
  const { motivo_id: bruto, tipo } = params;
  if (bruto === undefined || bruto === null) return { ...params, motivo_id: null };
  if (!TIPOS_MOVIMENTO.includes(tipo) || tipo === 'ESTORNO') return params;
  const { motivo, texto } = await validarMotivoDoTipo(db, params, tipo);
  return { ...params, motivo_id: motivo.id, motivo: motivo.nome, justificativa: texto };
}

/**
 * A regua do motivo do cadastro para um tipo (Etapa 66), extraida na Etapa 344 para o estorno usar a mesma. `params` traz
 * `motivo_id` (ja sabido presente), `motivo` (texto digitado — junto com o id e recusado) e `justificativa` (o complemento).
 * Devolve o motivo e o texto "Nome" ou "Nome — complemento".
 */
async function validarMotivoDoTipo(db, params, tipo) {
  const bruto = params.motivo_id;
  if (typeof bruto !== 'number' || !Number.isInteger(bruto) || bruto <= 0) throw erro(400, MSG_USO.FORMATO);
  // D4: os dois juntos sao recusados em vez de o cadastro "ganhar" calado. So espacos = vazio.
  if (textoPreenchido(params.motivo)) throw erro(400, MSG_USO.OS_DOIS);
  if (params.justificativa !== undefined && params.justificativa !== null && typeof params.justificativa !== 'string') {
    throw erro(400, MSG_USO.COMPLEMENTO);
  }
  const motivo = await obterMotivo(db, bruto);
  if (!motivo) throw erro(400, MSG_USO.NAO_ENCONTRADO);
  if (!motivo.ativo) throw erro(400, MSG_USO.desativado(motivo.nome));
  if (!motivo.tipos.includes(tipo)) throw erro(400, MSG_USO.naoServe(motivo.nome, tipo));

  // RN-05: o livro grava o NOME DO MOMENTO (D2) e a justificativa leva o nome — e por isso satisfaz
  // "exige justificativa", a regra 'qualquer' da SAIDA e a do emergencial, como o texto copiado
  // pela tela ja satisfazia. O complemento livre vem em `justificativa`; vazio nao grava "Nome — ".
  const complemento = textoPreenchido(params.justificativa) ? String(params.justificativa).trim() : '';
  return { motivo, texto: complemento ? `${motivo.nome} — ${complemento}` : motivo.nome };
}

/**
 * Etapa 344 (B1729, RN-344.03/.04): o motivo do cadastro no estorno. Chamado pela ROTA `/movimentacoes/:id/cancelar`, ANTES do
 * servico — fora da trava por material; o servico so grava o id pronto no INSERT da linha ESTORNO, dentro da secao, sem mudar a
 * ordem do claim. Sem `motivo_id` (ausente ou null), devolve o texto digitado e id nulo (o estorno de antes, RN-344.05).
 */
async function resolverMotivoDoEstorno(db, body) {
  const b = body || {};
  if (b.motivo_id === undefined || b.motivo_id === null) return { motivo: b.motivo, motivoId: null };
  const { motivo, texto } = await validarMotivoDoTipo(db, b, 'ESTORNO');
  return { motivo: texto, motivoId: motivo.id };
}

/**
 * Etapa 345 (B1732, RN-345.03/.04): o motivo do cadastro no bloqueio AVULSO. Chamado por `inspectionService.bloquearMaterial`,
 * ANTES do motor — fora da trava por material. Devolve `null` sem `motivo_id` (ausente ou null: o bloqueio de antes, RN-345.05);
 * com ele, o id e a justificativa "Nome" ou "Nome — complemento". O `motivo` do livro continua "Bloqueio avulso" (o servico o fixa).
 */
async function resolverMotivoDoBloqueio(db, body) {
  return resolverMotivoDaRetencaoAvulsa(db, body, 'BLOQUEIO');
}

/**
 * Etapa 346 (B1736, RN-346.03/.04): o motivo do cadastro no desbloqueio AVULSO — o espelho do bloqueio, chamado por
 * `inspectionService.desbloquearMaterial` antes do motor. O `motivo` do livro continua "Desbloqueio avulso" (o servico o fixa): e o
 * que impede um motivo cadastrado com o nome da liberacao por NC de cair na recusa do estorno (RN-346.07).
 */
async function resolverMotivoDoDesbloqueio(db, body) {
  return resolverMotivoDaRetencaoAvulsa(db, body, 'DESBLOQUEIO');
}

/**
 * Etapa 347 (B1740, B1741, RN-347.03/.05): o motivo do cadastro na DEVOLUCAO — complemento OPCIONAL do codigo fixo (`motivo`, que continua
 * obrigatorio e vai ao livro). Chamado por `returnService.registrarDevolucao` ANTES do INSERT da devolucao — fora da trava por material.
 * So o `motivo_id` e julgado: o codigo em `motivo` NAO conta como "os dois" (ele e obrigatorio aqui). O complemento e `observacoes`.
 * Devolve `null` sem `motivo_id` (ausente ou null: a devolucao de antes, RN-347.06); com ele, o id e a justificativa das pernas.
 */
async function resolverMotivoDaDevolucao(db, body) {
  const b = body || {};
  if (b.motivo_id === undefined || b.motivo_id === null) return null;
  const { motivo } = await validarMotivoDoTipo(db, { motivo_id: b.motivo_id }, 'DEVOLUCAO');
  const complemento = textoPreenchido(b.observacoes) ? String(b.observacoes).trim() : '';
  return { justificativa: complemento ? `${motivo.nome} — ${complemento}` : motivo.nome, motivoId: motivo.id };
}

/**
 * Etapa 348 (B1746, B1747, RN-348.01/.03): o motivo do cadastro na DECISAO DA NAO CONFORMIDADE que libera (Aceitar, Aceitar sob desvio) —
 * complemento OPCIONAL da justificativa (que continua obrigatoria e fica na NC como digitada). Chamado por
 * `nonConformityService.decidirNaoConformidade` ANTES de ler a NC e da trava. Julgado contra DESBLOQUEIO (o tipo do lancamento da liberacao);
 * o `motivo` do lancamento continua fixo (a recusa do estorno casa por ele, B1736). Devolve `null` sem `motivo_id` (ausente ou null:
 * a decisao de antes, RN-348.04); com ele, o id e a justificativa do lancamento "Nome — justificativa".
 */
async function resolverMotivoDaLiberacaoNc(db, dados, decisoesQueLiberam) {
  const b = dados || {};
  if (b.motivo_id === undefined || b.motivo_id === null) return null;
  if (!decisoesQueLiberam.includes(b.decisao)) throw erro(400, MSG_USO.SO_NA_LIBERACAO_NC);
  const { motivo } = await validarMotivoDoTipo(db, { motivo_id: b.motivo_id }, 'DESBLOQUEIO');
  const complemento = textoPreenchido(b.justificativa) ? String(b.justificativa).trim() : '';
  return { justificativa: complemento ? `${motivo.nome} — ${complemento}` : motivo.nome, motivoId: motivo.id };
}

/**
 * Etapa 352 (B1754, RN-352.02/.03): o motivo do cadastro na CONCLUSAO DA CONTAGEM DO INVENTARIO — complemento da `justificativa_ajuste` (que
 * continua obrigatoria e fica na conferencia como digitada). Chamado pela ROTA `PUT /conferencias/:id/concluir` depois do 403 e da justificativa,
 * ANTES de ler a conferencia e da `comLockDosMateriais`. Julgado contra AJUSTE_INVENTARIO; o `motivo` de cada ajuste continua "Ajuste de
 * conferencia <numero>" (a rota o fixa). Devolve `null` sem `motivo_id` (ausente ou null: a conclusao de antes, RN-352.04); com ele e sem
 * `aplicar_ajustes`, 400 (nao ha lancamento para guardar o motivo); com os dois, o id e a justificativa "Nome — justificativa".
 */
async function resolverMotivoDoInventario(db, body) {
  const b = body || {};
  if (b.motivo_id === undefined || b.motivo_id === null) return null;
  if (!b.aplicar_ajustes) throw erro(400, MSG_USO.SO_AO_APLICAR_AJUSTES);
  const { motivo } = await validarMotivoDoTipo(db, { motivo_id: b.motivo_id }, 'AJUSTE_INVENTARIO');
  const complemento = textoPreenchido(b.justificativa_ajuste) ? String(b.justificativa_ajuste).trim() : '';
  return { justificativa: complemento ? `${motivo.nome} — ${complemento}` : motivo.nome, motivoId: motivo.id };
}

/** O miolo comum do bloqueio e do desbloqueio avulsos: null sem motivo_id; senao o id e a justificativa "Nome" ou "Nome — complemento". */
async function resolverMotivoDaRetencaoAvulsa(db, body, tipo) {
  const b = body || {};
  if (b.motivo_id === undefined || b.motivo_id === null) return null;
  const { motivo, texto } = await validarMotivoDoTipo(db, b, tipo);
  return { justificativa: texto, motivoId: motivo.id };
}

// ── Motivo da lista obrigatorio por tipo (Etapa 342, B1720 a B1723) ─────────────────────────────
//
// Uma chave so em `configuracoes_almoxarifado` (texto JSON, lista de tipos; nasce '[]' = desligado), gravada pela rota propria do
// cadastro de motivos (`PUT /motivos-movimentacao/obrigatorios`, gate `configurar`). A conferencia (`exigirMotivoDaLista`) e chamada
// SO pelas tres portas MANUAIS (v1, v2, /transferencias) e NUNCA pelo motor: requisicao, recebimento, inventario e estorno chamam
// `registrarMovimentacao` direto e nao podem passar a ser recusados por uma regra de tela.
// Etapa 352: tambem a conclusao do inventario (AJUSTE_INVENTARIO). Etapa 360 (B1779): e os gestos de tela com lista — a rota do estorno
// (antes do servico e da trava), `bloquearMaterial`/`desbloquearMaterial` e `registrarDevolucao` (antes do motor/INSERT). Os estornos,
// bloqueios e desbloqueios que o PROPRIO sistema faz chamam o motor direto e continuam fora.

const CHAVE_OBRIGATORIOS = 'motivo_cadastro_obrigatorio_tipos';
const DESCRICAO_OBRIGATORIOS = 'Tipos de movimentacao em que a movimentacao manual exige o motivo da lista (JSON; [] = desligado)';

const MSG_OBRIGATORIO = Object.freeze({
  NAO_LISTA: 'tipos deve ser uma lista de tipos de movimentação',
  // Etapa 360 (B1780): a marcacao da tela de Devolucoes fala da devolucao, nao de um "tipo" que o usuario nao ve.
  exige: (tipo) => (tipo === MARCACAO_DEVOLUCAO
    ? 'A devolução de material exige escolher o motivo da lista de motivos cadastrados'
    : `Movimentação do tipo ${tipo} exige escolher o motivo da lista de motivos cadastrados`),
  semMotivo: (tipo) => (tipo === MARCACAO_DEVOLUCAO
    ? 'A devolução de material exige escolher o motivo da lista, mas não há motivo ativo do tipo DEVOLUCAO — '
    : `Movimentação do tipo ${tipo} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `)
    + 'cadastre um em Configurações → Motivos de Movimentação',
  pelaAba: `Configuração "${CHAVE_OBRIGATORIOS}" só pode ser alterada em Configurações → Motivos de Movimentação`,
});

/**
 * Os tipos marcados. Falha ABERTA: chave ausente ou valor corrompido = nenhum tipo (as portas seguem como antes da 342) — a gravacao
 * valida, entao so um UPDATE a mao chega aqui. Tipo que saiu de TIPOS_MOVIMENTO_ROTA tambem sai da lista.
 */
async function lerTiposObrigatorios(db) {
  const linha = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [CHAVE_OBRIGATORIOS]);
  if (!linha) return [];
  try {
    const lista = JSON.parse(linha.valor);
    if (!Array.isArray(lista)) throw new Error('nao e lista');
    return TIPOS_OBRIGATORIAVEIS.filter((t) => lista.includes(t));
  } catch (e) {
    console.error(`[almoxarifado] ${CHAVE_OBRIGATORIOS} ilegivel (${e.message}) — tratado como desligado`);
    return [];
  }
}

/** B1723: marcar um tipo sem motivo ativo e permitido (a tela avisa). Lista vazia desliga. Audita so quando muda. */
async function salvarTiposObrigatorios(db, body, autor = {}) {
  const bruto = body ? body.tipos : undefined;
  if (!Array.isArray(bruto)) throw erro(400, MSG_OBRIGATORIO.NAO_LISTA);
  const invalido = bruto.find((t) => !TIPOS_OBRIGATORIAVEIS.includes(t));
  if (invalido !== undefined) throw erro(400, MSG.tipoInvalido(invalido));
  const tipos = TIPOS_OBRIGATORIAVEIS.filter((t) => bruto.includes(t));
  const linha = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [CHAVE_OBRIGATORIOS]);
  const novo = JSON.stringify(tipos);
  await dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor, descricao, updated_at, updated_by)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, updated_at = CURRENT_TIMESTAMP, updated_by = excluded.updated_by`,
  [CHAVE_OBRIGATORIOS, novo, DESCRICAO_OBRIGATORIOS, autor.usuario_nome || null]);
  const anterior = linha ? linha.valor : null;
  if (anterior !== novo) {
    await auditar(db, {
      entidade: 'configuracao', entidade_id: null, acao: 'EDICAO', ...autor,
      dados_anteriores: { [CHAVE_OBRIGATORIOS]: anterior }, dados_novos: { [CHAVE_OBRIGATORIOS]: novo },
    }, 'motivo da lista obrigatorio');
  }
  return { tipos };
}

/**
 * B1721: com o tipo marcado, o corpo da porta manual tem de trazer `motivo_id` (ausente ou `null` = sem). Com `motivo_id`, quem julga
 * e o motor (as literais da Etapa 66). B1722: sem nenhum motivo ATIVO que sirva ao tipo, a literal diz para cadastrar.
 */
async function exigirMotivoDaLista(db, tipo, body) {
  const temId = body && body.motivo_id !== undefined && body.motivo_id !== null;
  if (temId) return;
  const marcados = await lerTiposObrigatorios(db);
  if (!marcados.includes(tipo)) return;
  const ativos = await listarMotivos(db, { tipo: tipoDaLista(tipo) });
  throw erro(400, ativos.length ? MSG_OBRIGATORIO.exige(tipo) : MSG_OBRIGATORIO.semMotivo(tipo));
}

module.exports = {
  TIPOS_DE_MOTIVO,
  resolverMotivoDoEstorno,
  resolverMotivoDoBloqueio,
  resolverMotivoDoDesbloqueio,
  resolverMotivoDaDevolucao,
  resolverMotivoDaLiberacaoNc,
  resolverMotivoDoInventario,
  TIPOS_OBRIGATORIAVEIS,
  MSG,
  MSG_USO,
  MSG_OBRIGATORIO,
  CHAVE_OBRIGATORIOS,
  DESCRICAO_OBRIGATORIOS,
  MARCACAO_DEVOLUCAO,
  lerTiposObrigatorios,
  salvarTiposObrigatorios,
  exigirMotivoDaLista,
  resolverMotivoDoCadastro,
  normalizarNome,
  listarMotivos,
  obterMotivo,
  criarMotivo,
  atualizarMotivo,
  desativarMotivo,
};
