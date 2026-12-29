/**
 * Ciclo de vida do lote (Etapa 6).
 *
 * Este servico e o UNICO dono da tabela lotes_almoxarifado. Motivo: a Etapa 5 mostrou o custo de
 * ter duas escritas na mesma coluna de retencao (receiptService escrevia direto e o motor tambem),
 * e a correcao foi centralizar. Aqui a regra nasce centralizada.
 *
 * Mudar status de lote NAO e movimentacao de estoque: nenhuma quantidade muda de lugar, e emitir
 * um BLOQUEIO somaria em materiais_almoxarifado.quantidade_bloqueada, contando a mesma retencao
 * duas vezes. O rastro vai para auditoria_log_almoxarifado com entidade = 'lote'.
 */
const { dbRun, dbGet, dbAll } = require('./db');
const diaLocal = require('../diaLocal');
// Etapa 33: a URL do certificado passa a ser MINADA pelo servidor, no ponto unico do modulo.
const { materialPhotoUrl } = require('./materialPhoto');
const { livreDeCaixaSql, caixaSemReservaSql } = require('./caixaSql'); // Etapa 241 (RN-241.01)
const Q = require('./quantidade');
const { registrarAuditoria, registrarAuditoriaDoAto } = require('./audit');
const { validarData } = require('./auditFiltros');
// Etapa 191 (RN-191.12): pelo OBJETO, como seriesService — os testes espiam `naTravaDoMaterial`
const trava = require('./travaPorMaterial');
// Etapa 191 (RN-191.10): a regua da caixa direto da maquina de estados — `requisitionService` importa este arquivo (ciclo)
const { STATUS_COM_CAIXA } = require('./requisitionStateMachine');

const STATUS_LOTE = ['ATIVO', 'BLOQUEADO', 'REPROVADO'];

function erro(msg, status = 400) {
  return Object.assign(new Error(msg), { status });
}

// ── Etapa 190 (C450) — a validade do lote informada na Entrada manual ─────────────────────────────────────────────────────
/**
 * `AAAA-MM-DD` -> `DD/MM/AAAA` so trocando os campos (sem `new Date`: a licao da Etapa 170 — o fuso do processo nao entra numa data
 * que e so data). Fase 2 (M-2): o recebimento nao normaliza `data_validade_lote` (pode vir `2027-03-31 00:00:00`) — o que nao casa
 * `^\d{4}-\d{2}-\d{2}` sai como foi gravado, em vez de virar uma data inventada.
 */
function dataValidadeBR(valor) {
  const s = valor == null ? '' : String(valor);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

/** As literais do contrato (plano da Etapa 190, "Contrato" + "Emendas da Fase 2") — o manual cita estas frases. */
const MSG_VALIDADE = {
  FORMATO: 'A validade do lote deve ser uma data no formato AAAA-MM-DD (ex.: 2027-03-31).',
  // Fix-round da Fase 5 (achado 4): `0202-03-31` (digitacao), `0000-01-01` e `9999-12-31` passavam e o lote ficava preso com a data
  ANO: 'A validade do lote deve ter o ano entre 2000 e 2100 — confira a data digitada (ex.: 2027-03-31).',
  SO_ENTRADA: 'A validade do lote só pode ser informada numa entrada — numa saída, transferência ou ajuste o lote já existe e a '
    + 'validade é a dele.',
  SEM_LOTE: 'Informe o lote para gravar a validade — a validade é do lote.',
  CONFLITO: (codigo, dataISO) => `O lote ${codigo} já tem validade ${dataValidadeBR(dataISO)}. A validade é do lote, não da entrada: `
    + 'deixe o campo em branco ou informe a mesma data. Se a validade gravada está errada, corrija-a em Lotes e Séries → "Corrigir validade".', // Etapa 191 (RN-191.11, B1298): a porta existe
  AVISO_PREENCHIDA: (codigo, dataISO) => `O lote ${codigo} não tinha validade; ela foi gravada agora (${dataValidadeBR(dataISO)}) e `
    + 'vale também para o saldo que já estava nele.',
  AVISO_VENCIDO: (codigo, dataISO) => `O lote ${codigo} entrou já vencido (validade ${dataValidadeBR(dataISO)}). A saída para consumo `
    + 'fica bloqueada até liberar o vencimento na tela de Lotes e Séries.',
  // Fix-round da Fase 5 (achado 1): o lote vencido que JA tem o vencimento liberado — a saida passa; dizer "fica bloqueada" era falso
  AVISO_VENCIDO_LIBERADO: (codigo, dataISO) => `O lote ${codigo} entrou já vencido (validade ${dataValidadeBR(dataISO)}); o `
    + 'vencimento já foi liberado para consumo.',
  AVISO_CORRIDA: (codigo, dataISO) => `A validade do lote ${codigo} foi gravada por outra operação (${dataValidadeBR(dataISO)}) enquanto `
    + 'esta entrada era registrada; a entrada valeu e a validade do lote não foi alterada.',
  AVISO_FALHA: (codigo, dataISO) => `A entrada foi registrada, mas a validade do lote ${codigo} não pôde ser gravada `
    + `(${dataValidadeBR(dataISO)}). Não repita a entrada; corrija a validade em Lotes e Séries → "Corrigir validade".`, // Etapa 191 (RN-191.11)
  AVISO_REDEFINIDA: (codigo, antigaISO, novaISO) => `O lote ${codigo} estava vazio com a validade ${dataValidadeBR(antigaISO)}; ela foi `
    + `trocada por ${dataValidadeBR(novaISO)}.`,
  // ── Etapa 191 — corrigir a validade de um lote que ja tem saldo (`PUT /lotes/:id/validade`, contrato do plano da 191) ──
  OBRIGATORIA: 'Informe a nova validade do lote (AAAA-MM-DD).',
  JUSTIFICATIVA: 'Informe a justificativa da correção da validade — ela fica na auditoria do lote.',
  VISTA_OBRIGATORIA: 'Informe a validade que a tela mostrava (validade_vista: AAAA-MM-DD, ou null se o lote não tinha validade).',
  MUDOU: (codigo, atualISO) => `A validade do lote ${codigo} mudou enquanto a tela estava aberta (agora `
    + `${atualISO == null || atualISO === '' ? 'sem validade' : dataValidadeBR(atualISO)}). Recarregue e confira antes de corrigir.`,
  MESMA: (codigo, dataISO) => `O lote ${codigo} já tem a validade ${dataValidadeBR(dataISO)}. Nada a corrigir.`,
  // Avisos da correcao (RN-191.10, nesta ordem). Fase 2, achados 2 e 3: a etiqueta do recebimento le a nota, e a entrega com
  // origem vencida nao fica presa (outro lote, com a substituicao registrada)
  AVISO_LIBERACAO_ANULADA: (codigo) => `O lote ${codigo} tinha o vencimento liberado para a validade anterior; a liberação foi `
    + 'anulada. Se ele ainda pode ser usado, libere o vencimento de novo.',
  AVISO_CORRIGIDA_VENCIDO: (codigo, dataISO) => `Com a validade corrigida (${dataValidadeBR(dataISO)}), o lote ${codigo} está `
    + 'vencido: a saída para consumo fica bloqueada até liberar o vencimento.',
  AVISO_SEPARACAO: (codigo, n) => `Há ${n} item(ns) de requisição separado(s) do lote ${codigo} ainda não entregue(s); a entrega `
    + 'pela origem planejada vai recusar o lote vencido — libere o vencimento ou entregue escolhendo outro lote (a troca fica registrada).',
  AVISO_ETIQUETA: (codigo, antigaISO) => `As etiquetas já impressas do lote ${codigo} mostram a validade antiga `
    + `(${dataValidadeBR(antigaISO)}) — reimprima pela tela Lotes e Séries (a etiqueta do recebimento usa a data da nota).`,
  // ── Etapa 194 — a validade da nota no recebimento (RN-194.02/03/05/06; Fase 2, achados 3, 4 e 5) ──
  PREVIA_PREENCHER: (codigo, notaISO) => `O lote ${codigo} não tem validade; ao processar, ele recebe a validade da nota `
    + `(${dataValidadeBR(notaISO)}). Confira a data antes de processar.`
    + (isVencido({ data_validade: notaISO }) ? ' Essa data já venceu: o saldo do lote fica bloqueado para consumo.' : ''),
  PREVIA_DIVERGENTE: (codigo, loteISO, notaISO) => `O lote ${codigo} já tem validade ${dataValidadeBR(loteISO)}, e a nota informa `
    + `${dataValidadeBR(notaISO)}. Ao processar, a validade do lote é mantida — confira a data da nota em Dados fiscais; se a do lote `
    + 'está errada, corrija-a em Lotes e Séries → "Corrigir validade".'
    + ' A etiqueta do recebimento sai com a data da nota — imprima a do lote em Lotes e Séries.',
  PREVIA_DUAS_NA_NOTA: (codigo, datasISO) => `Esta nota traz o lote ${codigo} com validades diferentes `
    + `(${datasISO.map(dataValidadeBR).join(', ')}). O lote fica com uma só — confira as datas em Dados fiscais antes de processar.`,
  PREVIA_LEGADO: (codigo) => `O lote ${codigo} tem a validade em branco (cadastro antigo) e a nota não consegue preenchê-la — `
    + 'informe-a em Lotes e Séries → "Corrigir validade".',
  NOTA_DIVERGENTE: (codigo, loteISO, notaISO) => `O lote ${codigo} já tinha validade ${dataValidadeBR(loteISO)}; a nota informou `
    + `${dataValidadeBR(notaISO)}. A validade do lote foi mantida — se a da nota é a certa, corrija-a em Lotes e Séries → `
    + '"Corrigir validade". A etiqueta do recebimento sai com a data da nota — imprima a do lote em Lotes e Séries.',
  NOTA_INVALIDA: (codigo, valor) => `A validade da nota para o lote ${codigo} (${valor}) não é uma data válida; o lote continua sem `
    + 'validade — informe-a em Lotes e Séries → "Corrigir validade".',
};

/**
 * A data de lote como o item do recebimento a guarda (o `/fiscal` grava cru: `' 2027-01-31 '`, `2027-01-31 00:00:00`, `31/01/2027`
 * passam). Apara; o texto INTEIRO tem de ser a data (hora ISO ou com espaco opcional) ou `DD/MM/AAAA` -> `AAAA-MM-DD`; o resto sai
 * aparado como veio. Era `dataDoItem` do receiptService (Etapa 130, Fase 5 r1 M2) — mudou para ca na Etapa 194 (Fase 2, achado 2)
 * para a regua da validade da nota usar a MESMA normalizacao do eco do `/fiscal`; o receiptService a usa por aqui.
 */
function dataDoTextoDoItem(v) {
  const t = v === undefined || v === null ? '' : String(v).trim();
  let m = /^(\d{4}-\d{2}-\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(t);
  if (m) return m[1];
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : t;
}

/**
 * Etapa 194 (RN-194.01, com a Fase 2, achados 2 e 3) — a regua UNICA da validade da nota contra o lote que ja existe. Pura.
 * Os dois lados passam por `dataDoTextoDoItem`. Nesta ordem: nota vazia -> NADA; lote ausente -> NADA; lote `null` -> a nota passa
 * em `validarDataValidade` -> PREENCHER (o ISO), senao INVALIDA (o texto como gravado); lote `''` (legado) -> LEGADO (a guarda do
 * preencher e `IS NULL`: prometer preencher e dar AVISO_FALHA era o achado 3); iguais -> NADA; senao DIVERGENTE (`loteISO` como
 * gravado, `notaISO` normalizada). O lote novo nasce com a data da nota NORMALIZADA (ou sem validade, se ela nao e valida) e cai em
 * "iguais" ou INVALIDA — ate a Fase 5 da 194 este comentario dizia "com o texto da nota": era o texto cru, e "15/12/2030" virava validade (G1).
 */
// As acoes pelo objeto, e nao como literal de texto depois de "acao:": a guarda de rotulos da auditoria (auditLabels.api.test.js) varre
// esse padrao nos servicos como verbo gravavel — estas sao decisoes da regua, nunca vao para a trilha.
const DECISAO_VALIDADE = Object.freeze({ NADA: 'NADA', PREENCHER: 'PREENCHER', INVALIDA: 'INVALIDA', LEGADO: 'LEGADO', DIVERGENTE: 'DIVERGENTE' });
function avaliarValidadeDaNota(lote, valorNota) {
  const nota = dataDoTextoDoItem(valorNota);
  if (!nota || !lote) return { acao: DECISAO_VALIDADE.NADA };
  if (lote.data_validade === undefined || lote.data_validade === null) {
    try {
      validarDataValidade(nota);
      return { acao: DECISAO_VALIDADE.PREENCHER, data: nota };
    } catch (e) {
      return { acao: DECISAO_VALIDADE.INVALIDA, valor: valorNota };
    }
  }
  const doLote = dataDoTextoDoItem(lote.data_validade);
  if (!doLote) return { acao: DECISAO_VALIDADE.LEGADO, data: nota };
  if (doLote === nota) return { acao: DECISAO_VALIDADE.NADA };
  return { acao: DECISAO_VALIDADE.DIVERGENTE, loteISO: lote.data_validade, notaISO: nota };
}

/**
 * RN-190.02: `""`, `null` e ausente = "nao informado". Qualquer outra coisa tem de ser string `AAAA-MM-DD` de data que existe — a regua
 * de `auditFiltros.validarData` (numero, array e `2027-02-30` recusam) — senao 400 `FORMATO`.
 */
function validarDataValidade(valor) {
  if (valor === undefined || valor === null || valor === '') return { informada: false };
  if (!validarData(valor).ok) throw erro(MSG_VALIDADE.FORMATO);
  // Fix-round da Fase 5 (achado 4, B1280): ano fora de 2000-2100 e erro de digitacao, nao validade — recusa antes de qualquer efeito
  const ano = Number(valor.slice(0, 4));
  if (ano < 2000 || ano > 2100) throw erro(MSG_VALIDADE.ANO);
  return { informada: true, data: valor };
}

/**
 * Vencimento e SEMPRE derivado — ver a nota no CREATE TABLE. Etapa 163 (RN-163.06, C406, B1042): o padrao do `hoje` e o dia de Brasilia
 * (era o `toISOString`, o dia UTC — das 21h a meia-noite o lote que vence hoje ja nao saia). E porta de saldo (a saida do motor e a
 * separacao recusam lote vencido): so a data mudou — as guardas, a ordem delas e a trava ficam como estavam.
 */
function isVencido(lote, hojeISO) {
  if (!lote || !lote.data_validade) return false;
  const hoje = hojeISO || diaLocal.hojeLocalISO();
  return String(lote.data_validade).slice(0, 10) < hoje;
}

async function getLote(db, loteId) {
  if (!loteId) return undefined;
  return dbGet(db, 'SELECT * FROM lotes_almoxarifado WHERE id = ?', [loteId]);
}

async function getLotePorCodigo(db, materialId, codigo) {
  if (!materialId || !codigo) return undefined;
  return dbGet(db, 'SELECT * FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [materialId, String(codigo).trim()]);
}

/**
 * Idempotente por (material_id, codigo). Se o lote ja existe, devolve o existente SEM sobrescrever:
 * o segundo recebimento do mesmo lote nao pode reescrever a validade que veio no primeiro.
 */
async function criarOuObterLote(db, user, dados) {
  const materialId = dados?.material_id;
  const codigo = dados?.codigo == null ? '' : String(dados.codigo).trim();
  // Etapa 382 (B1919): eram 'material_id obrigatorio para criar lote' e 'codigo do lote obrigatorio'.
  if (!materialId) throw erro('Material: campo obrigatório para criar o lote');
  if (!codigo) throw erro('Código do lote: campo obrigatório');

  const existente = await getLotePorCodigo(db, materialId, codigo);
  if (existente) return existente;

  let status = 'ATIVO';
  if (dados.status != null) {
    if (!STATUS_LOTE.includes(dados.status)) {
      // Continuacao 3 (Etapa 381, B1917): as situacoes como a tela de Lotes as mostra, nao o codigo
      throw erro('Situação do lote inválida. Use Ativo, Bloqueado ou Reprovado.');
    }
    status = dados.status;
  }
  const r = await dbRun(db, `INSERT INTO lotes_almoxarifado
    (material_id, codigo, fornecedor_id, fornecedor_nome, corrida, data_fabricacao, data_validade,
     status, status_motivo, recebimento_id, recebimento_item_id, nota_fiscal, observacoes, created_por)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
    materialId, codigo,
    dados.fornecedor_id || null, dados.fornecedor_nome || null,
    dados.corrida || null, dados.data_fabricacao || null, dados.data_validade || null,
    status, dados.status_motivo || null,
    dados.recebimento_id || null, dados.recebimento_item_id || null,
    dados.nota_fiscal || null, dados.observacoes || null,
    user?.id || null,
  ]);

  const criado = await getLote(db, r.lastID);
  await registrarAuditoria(db, {
    entidade: 'lote', entidade_id: criado.id, acao: 'CRIACAO',
    usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
    dados_novos: {
      codigo: criado.codigo, material_id: criado.material_id, status: criado.status,
      // Etapa 190 (RN-190.04): a validade com que o lote nasceu (null quando nao veio)
      data_validade: criado.data_validade == null ? null : criado.data_validade,
    },
    justificativa: dados.status_motivo || null,
  });
  return criado;
}

/**
 * Etapa 190 (RN-190.05/08, B1273/B1274): a Entrada manual preenche a validade de um lote que nao tinha. Guarda `IS NULL` no WHERE:
 * quem gravou a validade entre a leitura do motor e esta escrita vence, e a funcao devolve a que esta gravada (`atual`) em vez de
 * sobrescrever. O motor chama POR ESTE OBJETO DO MODULO (o teste de corrida substitui a funcao). A auditoria nao derruba (o livro ja
 * gravou a entrada). Erro do UPDATE propaga — quem chama (o motor, depois do livro) e que nao deixa a falha virar 500 (Fase 2, I-1).
 */
async function preencherValidadeSeVazia(db, user, loteId, dataISO, { movimentoId = null, anterior = null } = {}) {
  // Etapa 269 (C460, B1642): a validade em branco (cadastro antigo) tambem e "sem validade" — a guarda casa as duas; `anterior` e o que o
  // motor leu (null ou o branco), para a auditoria dizer o que havia.
  const claim = await dbGet(db, `UPDATE lotes_almoxarifado SET data_validade = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND (data_validade IS NULL OR TRIM(data_validade) = '') RETURNING id`, [dataISO, loteId]);
  if (!claim) {
    const atual = await getLote(db, loteId);
    return { preenchida: false, atual: atual ? atual.data_validade : null };
  }
  await registrarAuditoriaDoAto(db, {
    entidade: 'lote', entidade_id: loteId, acao: 'VALIDADE_PREENCHIDA',
    usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
    dados_anteriores: { data_validade: anterior },
    dados_novos: { data_validade: dataISO, movimento_id: movimentoId },
  });
  return { preenchida: true };
}

/**
 * Etapa 190 (RN-190.06b, Fase 2 I-2): o lote VAZIO — nenhum movimento vivo com ele (o ESTORNO nao conta: e o desfazer de um que ja
 * morreu), nenhuma linha de saldo diferente de zero e nenhuma serie presente. E o lote que so existe por uma entrada recusada depois
 * de cria-lo (B1275) ou estornada: a validade dele nao esta na historia de nada, e a entrada seguinte pode corrigi-la.
 */
async function loteEstaVazio(db, loteId) {
  const r = await dbGet(db, `SELECT
      (SELECT COUNT(*) FROM movimentacoes_almoxarifado WHERE lote_id = ? AND cancelado = 0 AND tipo <> 'ESTORNO') AS movs,
      (SELECT COUNT(*) FROM estoque_saldo_almoxarifado WHERE lote_id = ? AND ABS(quantidade) > ?) AS saldos,
      (SELECT COUNT(*) FROM series_almoxarifado WHERE lote_id = ? AND status IN ('EM_ESTOQUE', 'BLOQUEADA')) AS series`,
  [loteId, loteId, EPS_SALDO, loteId]);
  return Number(r.movs) === 0 && Number(r.saldos) === 0 && Number(r.series) === 0;
}

/**
 * Etapa 190 (RN-190.06b): troca a validade de um lote vazio, guardada contra a que o motor leu (`WHERE data_validade = antiga`). A
 * liberacao de vencimento era DAQUELA validade (ela guarda contra a data — `liberarVencimento`), entao e zerada junto. Perdeu o
 * UPDATE -> devolve a gravada (`atual`), como o preenchimento.
 */
async function redefinirValidadeDoLoteVazio(db, user, loteId, antigaISO, novaISO, { movimentoId = null } = {}) {
  // Fase 5 (F2): a guarda tambem contra a liberacao lida — `liberarVencimento` nao pega a trava, e uma liberacao gravada entre a
  // releitura e o UPDATE seria zerada sem constar na auditoria (`liberacao_anulada: false`) nem no aviso. Nao casar = 409 `MUDOU`.
  // Descartado: `liberarVencimento` sob a trava (porta antiga, fora do escopo desta etapa; a guarda basta para nao apagar calado).
  // Etapa 220 (B1461): `liberarVencimento` PEGA a trava desde entao — a guarda fica (defesa; quem chama de fora da secao do motor).
  const claim = await dbGet(db, `UPDATE lotes_almoxarifado SET data_validade = ?, vencimento_liberado_em = NULL,
      vencimento_liberado_por = NULL, vencimento_liberado_motivo = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND data_validade = ? RETURNING id`, [novaISO, loteId, antigaISO]);
  if (!claim) {
    const atual = await getLote(db, loteId);
    return { redefinida: false, atual: atual ? atual.data_validade : null };
  }
  await registrarAuditoriaDoAto(db, {
    entidade: 'lote', entidade_id: loteId, acao: 'VALIDADE_REDEFINIDA',
    usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
    dados_anteriores: { data_validade: antigaISO },
    dados_novos: { data_validade: novaISO, movimento_id: movimentoId },
  });
  return { redefinida: true };
}

/**
 * Guarda no WHERE, como o resto do modulo: se o lote sumiu entre a leitura e a escrita, o UPDATE
 * nao casa e a funcao falha em vez de reportar sucesso sobre nada.
 */
async function mudarStatusLote(db, user, loteId, novoStatus, justificativa) {
  const motivo = justificativa == null ? '' : String(justificativa).trim();
  if (!STATUS_LOTE.includes(novoStatus)) {
    throw erro('Situação do lote inválida. Use Ativo, Bloqueado ou Reprovado.');
  }
  if (!motivo) throw erro('justificativa obrigatoria para mudar o status do lote');

  const fora = await getLote(db, loteId);
  if (!fora) throw erro('Lote nao encontrado', 404);

  // Etapa 220 (C523, B1461): a releitura, o UPDATE, a auditoria e (na liberacao) a distribuicao sob a trava do material do lote —
  // bloquear no meio de uma reserva (nota, aprovacao) esperava ninguem. O `material_id` lido fora so acha a trava: ele nao muda.
  return comTravaDoLote(db, user, fora, async (pend) => {
    const anterior = await getLote(db, loteId);
    if (!anterior) throw erro('Lote nao encontrado', 404);
    const antesImpedido = await rcs().loteImpedidoAgora(db, loteId);

    const claim = await dbGet(db, `UPDATE lotes_almoxarifado
      SET status = ?, status_motivo = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = ?
      RETURNING id`, [novoStatus, motivo, loteId, anterior.status]);
    if (!claim) throw erro('O status do lote mudou durante a operacao. Recarregue e tente de novo.', 409);

    // Etapa 121 (C252, B784): o status ja mudou — a falha da Auditoria vai ao log e nao derruba o ato
    await registrarAuditoriaDoAto(db, {
      entidade: 'lote', entidade_id: loteId, acao: 'MUDANCA_STATUS',
      usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
      dados_anteriores: { status: anterior.status, status_motivo: anterior.status_motivo },
      dados_novos: { status: novoStatus, status_motivo: motivo },
      justificativa: motivo,
    });
    return antesImpedido ? rcs().reservarLoteLiberadoSobTrava(db, user, anterior, pend) : null;
  });
}

// ── Etapa 220 (C480 + C523) — os tres escritores do status do lote sob a trava do material, com a distribuicao da liberacao ─────────
/** Require lazy: `reservaChegadaService` puxa o motor, que puxa este arquivo. */
function rcs() {
  // eslint-disable-next-line global-require
  return require('./reservaChegadaService');
}

/**
 * Roda `gesto(pendencia)` sob `naTravaDoMaterial(lote.material_id)` (molde `corrigirValidadeDoLote`). O `gesto` devolve o resultado da
 * distribuicao (`reservarLoteLiberadoSobTrava`) ou `null`; o recalculo da 76 e o aviso da 75 rodam DEPOIS de soltar
 * (`concluirPendencia`, no `finally` fora da secao). Devolve o lote relido + `reservado_para_quem_esperava` (B1465).
 */
async function comTravaDoLote(db, user, lote, gesto) {
  const pend = rcs().novaPendencia();
  let resultado = null;
  try {
    resultado = await trava.naTravaDoMaterial(lote.material_id, () => gesto(pend));
  } finally {
    await rcs().concluirPendencia(db, user, pend);
  }
  const atual = await getLote(db, lote.id);
  return { ...atual, reservado_para_quem_esperava: await rcs().resumoDaReservaDoLote(db, lote.material_id, resultado) };
}

/** A resposta "nada reservado" (o certificado que nao liberou o lote — B1465). */
async function reservaVaziaDoLote(db, materialId) {
  return rcs().resumoDaReservaDoLote(db, materialId, null);
}

/**
 * Libera o BLOQUEIO especificamente causado por falta de certificado — usado pela rota de upload
 * do certificado (Etapa 6, Task 5). NAO reaproveita mudarStatusLote aqui: aquela funcao guarda
 * contra o status que ELA MESMA acabou de ler (correto para detectar concorrencia durante a
 * PROPRIA execucao), mas nao protege contra um chamador que decidiu ANTES, com uma leitura
 * separada, se deveria liberar. Achado do review (Task 5, fix round 1): a rota lia o lote, media
 * outro `await` (gravar o arquivo), e SO DEPOIS chamava mudarStatusLote com base na leitura velha
 * — se o lote fosse reprovado nesse intervalo, mudarStatusLote via o status ATUAL (REPROVADO),
 * casava o proprio WHERE contra ele e aplicava a troca pra ATIVO mesmo assim, porque a pre-condicao
 * de negocio ("estava bloqueado por falta de certificado") nunca fazia parte do WHERE. Aqui a
 * pre-condicao INTEIRA mora no WHERE de um UNICO UPDATE — nao ha leitura-decide-escreve para
 * uma mudanca de estado externo atravessar. Devolve null quando a condicao nao bate (lote
 * reprovado, ou bloqueado por outro motivo, ou ja ativo) em vez de lancar: a rota so quer saber
 * se liberou ou nao, e "nao liberou" nao e erro.
 */
async function liberarBloqueioPorCertificado(db, user, loteId, justificativa) {
  const motivo = justificativa == null ? '' : String(justificativa).trim();
  if (!motivo) throw erro('justificativa obrigatoria para liberar o lote');

  const fora = await getLote(db, loteId);
  if (!fora) throw erro('Lote nao encontrado', 404);

  // Etapa 220 (C523 + C480): sob a trava do material do lote; liberou -> reserva para quem esperava, na mesma secao
  let liberou = false;
  const r = await comTravaDoLote(db, user, fora, async (pend) => {
    const anterior = await getLote(db, loteId);
    if (!anterior) throw erro('Lote nao encontrado', 404);
    const antesImpedido = await rcs().loteImpedidoAgora(db, loteId);
    const claim = await dbGet(db, `UPDATE lotes_almoxarifado
      SET status = 'ATIVO', status_motivo = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = 'BLOQUEADO' AND status_motivo LIKE '%certificado%'
      RETURNING id`, [motivo, loteId]);
    if (!claim) return null;
    liberou = true;

    // Etapa 121 (C252, B784): o certificado e a liberacao ja estao gravados — a falha da Auditoria nao derruba a rota
    await registrarAuditoriaDoAto(db, {
      entidade: 'lote', entidade_id: loteId, acao: 'MUDANCA_STATUS',
      usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
      dados_anteriores: { status: anterior.status, status_motivo: anterior.status_motivo },
      dados_novos: { status: 'ATIVO', status_motivo: motivo },
      justificativa: motivo,
    });
    return antesImpedido ? rcs().reservarLoteLiberadoSobTrava(db, user, anterior, pend) : null;
  });
  return liberou ? r : null;
}

/** Vencimento liberado e um fato datado e assinado — NAO desvence o lote (isVencido nao olha isto). */
function vencimentoLiberado(lote) {
  return !!(lote && lote.vencimento_liberado_em);
}

/**
 * Reaproveita o fluxo de bloqueio/desbloqueio da Etapa 5 (guarda no WHERE, justificativa
 * obrigatoria, auditoria), mas NAO e mudanca de status: sao eixos independentes de proposito
 * (regra 3 da task) — um lote BLOQUEADO ou REPROVADO continua barrado na saida mesmo com o
 * vencimento liberado. Quem faz esse encadeamento e a guarda em stockService, checando status
 * antes de vencimento.
 */
async function liberarVencimento(db, user, loteId, justificativa) {
  const motivo = justificativa == null ? '' : String(justificativa).trim();
  if (!motivo) throw erro('justificativa obrigatoria para liberar o vencimento do lote');

  const fora = await getLote(db, loteId);
  if (!fora) throw erro('Lote nao encontrado', 404);

  // Etapa 220 (C523 + C480): sob a trava do material do lote (antes so a correcao de validade pegava — a guarda dela contra a liberacao
  // lida, Fase 5 F2 da 191, continua); liberou o que prendia -> reserva para quem esperava, na mesma secao.
  return comTravaDoLote(db, user, fora, async (pend) => {
    const anterior = await getLote(db, loteId);
    if (!anterior) throw erro('Lote nao encontrado', 404);
    if (!isVencido(anterior)) throw erro('Lote nao esta vencido; nao ha vencimento para liberar');
    const antesImpedido = await rcs().loteImpedidoAgora(db, loteId);

    // Guarda no WHERE contra data_validade (a mesma fonte que isVencido leu acima), nao read-then-
    // write: se o lote mudou entre a leitura e a escrita, o UPDATE nao casa e falha em vez de
    // reportar sucesso sobre um estado que ja nao e o que foi checado.
    const claim = await dbGet(db, `UPDATE lotes_almoxarifado
      SET vencimento_liberado_em = CURRENT_TIMESTAMP, vencimento_liberado_por = ?,
          vencimento_liberado_motivo = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND data_validade = ?
      RETURNING id`, [user?.id || null, motivo, loteId, anterior.data_validade]);
    if (!claim) throw erro('O lote mudou durante a operacao. Recarregue e tente de novo.', 409);

    const atualizado = await getLote(db, loteId);
    // Etapa 121 (C252, B784): a liberacao ja esta gravada — a falha da Auditoria vai ao log e nao derruba o ato
    await registrarAuditoriaDoAto(db, {
      entidade: 'lote', entidade_id: loteId, acao: 'LIBERACAO_VENCIMENTO',
      usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
      dados_anteriores: { vencimento_liberado_em: anterior.vencimento_liberado_em },
      dados_novos: { vencimento_liberado_em: atualizado.vencimento_liberado_em, vencimento_liberado_motivo: motivo },
      justificativa: motivo,
    });
    return antesImpedido ? rcs().reservarLoteLiberadoSobTrava(db, user, anterior, pend) : null;
  });
}

// ── Etapa 191 — corrigir a validade de um lote (com saldo ou nao) ────────────────────────────────────────────────────────────
/** A regua do `isVencido`: so a parte de data. `null`/ausente fica `null` (so casa `null`). */
function validadeNormalizada(valor) {
  return valor === undefined || valor === null || valor === '' ? null : String(valor).slice(0, 10); // Fase 5 (F3): '' legado = sem validade
}

/**
 * Recusas de payload ANTES de ler o lote (molde `mudarStatusLote`/`liberarVencimento`), na ordem do contrato: data obrigatoria ->
 * formato -> ano -> justificativa -> `validade_vista` presente. A vista NAO e validada como data (Fase 2, achado 1): a gravada pode
 * ser lixo do recebimento (`31/03/2027`) e a correcao existe justamente para ela.
 */
function validarPayloadCorrecao({ data_validade, validade_vista, justificativa } = {}) {
  if (data_validade === undefined || data_validade === null || data_validade === '') throw erro(MSG_VALIDADE.OBRIGATORIA);
  const { data } = validarDataValidade(data_validade);
  const motivo = justificativa == null ? '' : String(justificativa).trim();
  if (!motivo) throw erro(MSG_VALIDADE.JUSTIFICATIVA);
  if (validade_vista === undefined || (validade_vista !== null && typeof validade_vista !== 'string')) {
    throw erro(MSG_VALIDADE.VISTA_OBRIGATORIA);
  }
  return { nova: data, vista: validadeNormalizada(validade_vista), motivo };
}

/**
 * Dentro da secao do material: rele o lote (404), confere a vista (409 `MUDOU`) e a mesma data (400 `MESMA`), grava com guarda
 * contra a lida (`IS ?` — casa `NULL`) e audita. Mudar a data SEMPRE zera a liberacao de vencimento (RN-191.08, B1292): ela era
 * uma assinatura sobre a data antiga — se nao havia, zerar nulo e inocuo.
 */
async function corrigirValidadeDoLoteSemTrava(db, user, loteFora, { nova, vista, motivo }, pend = null) {
  const loteId = loteFora.id;
  const antes = await getLote(db, loteId); // releitura dentro da secao: o lido fora pode ter mudado na fila da trava
  if (!antes) throw erro('Lote nao encontrado', 404);
  const gravada = validadeNormalizada(antes.data_validade);
  if (gravada !== vista) throw erro(MSG_VALIDADE.MUDOU(antes.codigo, antes.data_validade), 409);
  if (gravada === nova) throw erro(MSG_VALIDADE.MESMA(antes.codigo, antes.data_validade));
  // Etapa 220 (Fase 5, B1468): corrigir a validade de um lote vencido para o futuro tambem o libera — e a 4a porta da C480
  const antesImpedido = pend ? await rcs().loteImpedidoAgora(db, loteId) : false;

  const claim = await dbGet(db, `UPDATE lotes_almoxarifado SET data_validade = ?, vencimento_liberado_em = NULL,
      vencimento_liberado_por = NULL, vencimento_liberado_motivo = NULL, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND data_validade IS ? AND vencimento_liberado_em IS ? RETURNING id`,
    [nova, loteId, antes.data_validade, antes.vencimento_liberado_em]);
  if (!claim) {
    const atual = await getLote(db, loteId);
    throw erro(MSG_VALIDADE.MUDOU(antes.codigo, atual ? atual.data_validade : null), 409);
  }

  const liberacaoAnulada = !!antes.vencimento_liberado_em;
  // Fase 2, achado 4 (B1289): sem segundo aprovador, o rastro de "estava vencido e voltou a sair" fica na auditoria
  const desvencido = isVencido(antes) && !isVencido({ data_validade: nova });
  // Etapa 121 (C252): a validade ja mudou — a falha da Auditoria vai ao log e nao derruba o ato
  await registrarAuditoriaDoAto(db, {
    entidade: 'lote', entidade_id: loteId, acao: 'VALIDADE_CORRIGIDA',
    usuario_id: user?.id, usuario_nome: user?.nome || user?.email,
    dados_anteriores: {
      data_validade: antes.data_validade, vencimento_liberado_em: antes.vencimento_liberado_em,
      vencimento_liberado_por: antes.vencimento_liberado_por, vencimento_liberado_motivo: antes.vencimento_liberado_motivo,
    },
    dados_novos: { data_validade: nova, liberacao_anulada: liberacaoAnulada, desvencido },
    justificativa: motivo,
  });
  const reservou = antesImpedido ? await rcs().reservarLoteLiberadoSobTrava(db, user, antes, pend) : null;
  return { antes, liberacaoAnulada, reservou };
}

/**
 * RN-191.10: itens separados DESTE lote e ainda nao entregues, de requisicao ativa que retem caixa — a regua de
 * `requisitionService.lerDadosDaColeta` (separado - entregue, com o legado `quantidade_atendida`). Conta itens, nao quantidade.
 */
async function contarSeparadoPendenteDoLote(db, loteId) {
  const statusCaixa = STATUS_COM_CAIXA.map(() => '?').join(',');
  const r = await dbGet(db, `SELECT COUNT(*) as n
    FROM itens_requisicao_almoxarifado ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.lote_separacao_id = ?
      AND COALESCE(ir.quantidade_separada, 0) - COALESCE(ir.quantidade_entregue, ir.quantidade_atendida, 0) > 0
      AND COALESCE(r.ativo, 1) = 1 AND r.status IN (${statusCaixa})`, [loteId, ...STATUS_COM_CAIXA]);
  return Number(r && r.n) || 0;
}

/**
 * Fase 2, achado 5 (B1297): o e-mail "Lote vencendo" ainda PENDENTE com a data antiga sairia depois da correcao (o envio nao
 * rele o lote) — vira FALHA com o motivo, pela dona da fila (`suprimirNotificacaoLoteVencendo`). A linha ja ENVIADA fica.
 * Require lazy: a fila puxa o resto do modulo. Falha aqui vai ao log — a correcao ja gravou.
 */
async function retirarLoteVencendoPendente(db, loteId, antiga) {
  try {
    await require('./notificationQueueService').suprimirNotificacaoLoteVencendo(db, loteId, antiga);
  } catch (e) {
    console.warn(`[almoxarifado] retirar o aviso de lote vencendo pendente falhou (lote ${loteId}): ${e.message}`);
  }
}

/**
 * RN-191.01: `PUT /lotes/:id/validade`. Payload validado fora de tudo; `:id` nao inteiro -> 404 (depois do payload: a ordem do
 * contrato). RN-191.12 (B1291): a releitura, as conferencias, o UPDATE e a auditoria rodam sob a trava do material — a validade
 * decide qual lote pode sair, e a saida do motor, a separacao/entrega e a Entrada da 190 a leem sob a trava. A contagem de
 * separacao, o e-mail pendente e a resposta ficam fora. Devolve `{ lote, avisos }`.
 */
async function corrigirValidadeDoLote(db, user, loteId, payload) {
  const dados = validarPayloadCorrecao(payload || {});
  const id = Number(loteId);
  const lote = Number.isInteger(id) && id > 0 ? await getLote(db, id) : undefined;
  if (!lote) throw erro('Lote nao encontrado', 404);
  // Etapa 220 (Fase 5, B1468): o lote vencido corrigido para o futuro reserva para quem esperava, na mesma secao; o recalculo e o
  // aviso depois de soltar. A resposta ganha `reservado_para_quem_esperava` (aditivo).
  const pend = rcs().novaPendencia();
  let r;
  try {
    r = await trava.naTravaDoMaterial(lote.material_id, () => corrigirValidadeDoLoteSemTrava(db, user, lote, dados, pend));
  } finally {
    await rcs().concluirPendencia(db, user, pend);
  }
  const { antes, liberacaoAnulada, reservou } = r;

  if (validadeNormalizada(antes.data_validade) != null) await retirarLoteVencendoPendente(db, id, antes.data_validade);

  const avisos = [];
  if (liberacaoAnulada) avisos.push(MSG_VALIDADE.AVISO_LIBERACAO_ANULADA(antes.codigo));
  if (isVencido({ data_validade: dados.nova })) {
    avisos.push(MSG_VALIDADE.AVISO_CORRIGIDA_VENCIDO(antes.codigo, dados.nova));
    const n = await contarSeparadoPendenteDoLote(db, id);
    if (n > 0) avisos.push(MSG_VALIDADE.AVISO_SEPARACAO(antes.codigo, n));
  }
  if (validadeNormalizada(antes.data_validade) != null) avisos.push(MSG_VALIDADE.AVISO_ETIQUETA(antes.codigo, antes.data_validade));
  return {
    lote: await getLote(db, id), avisos,
    reservado_para_quem_esperava: await rcs().resumoDaReservaDoLote(db, lote.material_id, reservou),
  };
}

/**
 * Ordem FEFO: elegiveis primeiro, depois validade crescente com nulos por ultimo, depois codigo.
 * Lote nao elegivel (bloqueado, reprovado, vencido) NAO some da lista — vai para o fim. Esconder
 * faz o operador procurar material que o sistema decidiu nao mostrar.
 *
 * `elegivel` segue a MESMA ordem de checagem que o motor usa em stockService antes de aceitar uma
 * SAIDA: status primeiro (BLOQUEADO/REPROVADO nunca elegivel, mesmo com vencimento liberado —
 * sao eixos independentes, ver o comentario de liberarVencimento acima), vencimento depois (vencido
 * SEM liberacao nao e elegivel; vencido COM liberacao passa a ser). A liberacao NAO desvence o
 * lote — por isso `vencido` continua true na linha mesmo depois de liberado; `vencimento_liberado`
 * e o campo que diz que a saida de consumo esta credenciada apesar do vencimento.
 */
/**
 * Etapa 241 (RN-241.01), extraida na Etapa 242 (RN-242.01): o maximo que sai do MATERIAL numa saida avulsa, na regua do motor.
 * Sem saldo negativo efetivo (o do material ou o global): max(0, livreDeCaixaSql). Com negativo e caixa separada sem reserva:
 * max(0, fisico - caixa). Com negativo e sem caixa: null (o motor nao limita). Material inexistente: null.
 * Le a lista de lotes (`livre_do_material`) e a posicao do cliente (`livre`).
 */
async function livreDoMaterialParaSaida(db, materialId) {
  const mat = await dbGet(db, `SELECT COALESCE(permite_saldo_negativo, 0) AS neg, ${livreDeCaixaSql()} AS livre,
      ${caixaSemReservaSql('materiais_almoxarifado.id')} AS caixa, quantidade_atual AS fisico
    FROM materiais_almoxarifado WHERE id = ?`, [materialId]);
  const negativoGlobal = ((await dbGet(db,
    "SELECT valor FROM configuracoes_almoxarifado WHERE chave = 'permite_saldo_negativo_global'")) || {}).valor === '1';
  const permiteNegativo = !!mat && (Number(mat.neg) === 1 || negativoGlobal);
  const caixa = mat ? Q.qtd(Number(mat.caixa) || 0) : 0;
  let livreDoMaterial = null;
  if (mat && !permiteNegativo) livreDoMaterial = Q.qtd(Math.max(0, Number(mat.livre) || 0));
  else if (mat && caixa > Q.QTD_FOLGA) livreDoMaterial = Q.qtd(Math.max(0, (Number(mat.fisico) || 0) - caixa));
  return { livreDoMaterial, permiteNegativo };
}

async function listarLotesDoMaterial(db, materialId, { apenasComSaldo = false } = {}) {
  const linhas = await dbAll(db, `
    SELECT l.*, COALESCE((
      SELECT SUM(s.quantidade) FROM estoque_saldo_almoxarifado s WHERE s.lote_id = l.id
    ), 0) as saldo,
    -- Etapa 241 (Fase 5, achado 3): o claim do lote le so as linhas POSITIVAS do lote (claimSaldoDoLote); o saldo soma tambem a
    -- linha negativa de legado. O teto do livre e o do claim.
    COALESCE((
      SELECT SUM(s.quantidade) FROM estoque_saldo_almoxarifado s WHERE s.lote_id = l.id AND s.quantidade > 0
    ), 0) as saldo_positivo_241
    FROM lotes_almoxarifado l
    WHERE l.material_id = ?`, [materialId]);

  // Etapa 241 (C542, RN-241.01): o livre de cada lote numa saida avulsa. A reserva nao tem lote (C526), entao o servidor nao sabe o
  // "livre do lote" — sabe o maximo que sai dele: min(saldo do lote, livre do material), com o livre na MESMA regua que o motor confere
  // antes do claim do lote (`livreDeCaixaSql`: disponivel menos a caixa separada sem reserva). Aditivo — os seletores continuam lendo
  // `saldo`. Com saldo negativo permitido — o EFETIVO, o do material ou a configuracao global, como o motor (Fase 5, achado 1: so o do
  // material apagava o Confirmar de uma devolucao que o motor aceitava) — o motor nao confere a reserva nem a linha do lote
  // (`livreParaSaida`): sem caixa, nao limita (null); com caixa, limita a fisico - caixa, sem o teto do lote (Fase 5, achado 2).
  // Etapa 242 (RN-242.01): a conta foi para `livreDoMaterialParaSaida`, que a posicao do cliente tambem le (o mesmo numero nas duas).
  const { livreDoMaterial, permiteNegativo } = await livreDoMaterialParaSaida(db, materialId);
  // Etapa 264 (RN-264.05, B1623): o livre do lote na regua da saida manual (RN-264.01, `situacaoDosLotes`: saldo − em inspecao − retido) —
  // so onde o motor confere: controle de lote, sem serie, sem saldo negativo efetivo. `bloqueado_no_lote` e o retido (0 nos outros).
  const mat264 = await dbGet(db, 'SELECT controle_lote, controle_serie FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  const sitLotes = mat264 && Number(mat264.controle_lote) === 1 && Number(mat264.controle_serie) !== 1 && !permiteNegativo
    // eslint-disable-next-line global-require
    ? await require('./retidoDoLote').situacaoDosLotes(db, materialId) : new Map();
  const livreDoLote = (saldoPositivo, loteId) => {
    if (livreDoMaterial == null) return null;
    if (permiteNegativo) return livreDoMaterial; // o motor nao confere a linha do lote com negativo
    const sit = sitLotes.get(Number(loteId));
    const presa = sit && sit.retido + sit.inspecao > Q.QTD_FOLGA;
    return Q.qtd(Math.max(0, Math.min(Number(saldoPositivo) || 0, livreDoMaterial, presa ? sit.livre : Infinity)));
  };

  const hoje = diaLocal.hojeLocalISO(); // Etapa 163 (RN-163.06): a mesma regua do isVencido, lida uma vez para a lista toda
  const comFlags = linhas
    .map(({ saldo_positivo_241: saldoPositivo, ...l }) => {
      const vencido = isVencido(l, hoje);
      const liberado = vencimentoLiberado(l);
      return {
        ...l,
        vencido,
        vencimento_liberado: liberado,
        elegivel: l.status === 'ATIVO' && (!vencido || liberado),
        livre: livreDoLote(saldoPositivo, l.id),
        bloqueado_no_lote: sitLotes.has(Number(l.id)) ? sitLotes.get(Number(l.id)).retido : 0,
        livre_do_material: livreDoMaterial,
        // Etapa 33 (C42): a tela montava esta URL a partir de `certificado_arquivo` CRU, e URL
        // montada no client nao tem assinatura — o link do certificado daria 404. Quem mina a URL
        // e o servidor, sempre. `null` quando nao ha certificado: a tela ja testa a existencia
        // antes de desenhar o link.
        certificado_url: l.certificado_arquivo ? materialPhotoUrl(l.certificado_arquivo) : null,
      };
    })
    .filter((l) => !apenasComSaldo || l.saldo > 0);

  comFlags.sort((a, b) => {
    if (a.elegivel !== b.elegivel) return a.elegivel ? -1 : 1;
    const va = a.data_validade || '9999-12-31';
    const vb = b.data_validade || '9999-12-31';
    if (va !== vb) return va < vb ? -1 : 1;
    return String(a.codigo).localeCompare(String(b.codigo));
  });
  return comFlags;
}

// ── Etapa 50 (C71): o físico e o "sem lote atribuído" ────────────────────────────────────────
// O saldo de um lote é o ATRIBUÍDO a ele: os fluxos isentos de lote (entrega de requisição, ajuste
// absoluto, internos) gravam na linha `lote_id NULL`, e o lote pode mostrar 100 com o material em 70.
// Esta é a FONTE ÚNICA da conta do resíduo — o relatório "Saldo por lote" (Etapa 49) e a tela de
// Lotes usam as duas funções abaixo, e por isso não podem divergir.
const EPS_SALDO = 1e-9;

/** Arredonda a 6 casas ANTES de comparar — um resíduo de 1e-8 não vira linha "0". */
function residualSemLote(fisico, somaLotes) {
  const r = Math.round(((Number(fisico) || 0) - (Number(somaLotes) || 0)) * 1e6) / 1e6;
  return Math.abs(r) > EPS_SALDO ? r : 0;
}

/**
 * Resumo de um material para a tela de Lotes: `{ fisico, soma_lotes, sem_lote_atribuido }`.
 * O resíduo só é informado nos MESMOS materiais que o relatório mostra (Fase 2 da Etapa 50):
 * ativo E (tem saldo em algum lote OU tem controle de lote com físico ≠ 0). Fora disso, 0 — senão
 * material sem controle e sem lote mostraria o físico inteiro como "sem lote", e o relatório não.
 * A soma é a do relatório: saldo com lote que EXISTE (JOIN lotes), pelo material do saldo.
 */
async function resumoLotesDoMaterial(db, materialId) {
  const m = await dbGet(db, 'SELECT id, ativo, controle_lote, quantidade_atual FROM materiais_almoxarifado WHERE id = ?',
    [materialId]);
  if (!m) throw Object.assign(new Error('Material não encontrado'), { status: 404 });
  const s = await dbGet(db, `SELECT COUNT(*) as n, COALESCE(SUM(s.quantidade), 0) as soma
    FROM estoque_saldo_almoxarifado s
    JOIN lotes_almoxarifado l ON l.id = s.lote_id
    WHERE s.material_id = ?`, [materialId]);
  const fisico = Number(m.quantidade_atual) || 0;
  // Fase 5 (M2): a soma CRUA vai para o residuo, como no relatorio - arredondar antes divergia na 7a casa.
  const somaLotes = Number(s.soma) || 0;
  const exibe = Number(m.ativo) === 1
    && (Number(s.n) > 0 || (Number(m.controle_lote) === 1 && Math.abs(fisico) > EPS_SALDO));
  return {
    fisico,
    soma_lotes: Math.round(somaLotes * 1e6) / 1e6,
    sem_lote_atribuido: exibe ? residualSemLote(fisico, somaLotes) : 0,
  };
}

/**
 * Etapa 249 (C500, RN-249.02/.09/.11) — quanto cada lote do material tem LIVRE PARA BLOQUEAR (o Bloquear Material indicando o lote). Uma
 * regua so: a guarda do motor (ramo BLOQUEIO avulso com lote) e a rota `GET /materiais/:id/lotes-para-bloquear` leem esta funcao.
 *   livre = MAX(0, fisico livre do lote (saldo − em inspecao no lote) − quarentena/avulso do lote (livro) − reprovado do lote (inspecao)
 *               − em terceiros do lote (remessa) − o guardado nas caixas vivas de TODAS as requisicoes no lote)
 * As parcelas CRUAS de `retidoDoLote` — sem o corte "tudo ou nada" da familia (B1436) que a entrega usa (Fase 2, achado 1: com a familia
 * da reprovacao caida, a regua da entrega deixava bloquear a peca reprovada). A caixa conta inteira, com ou sem reserva (Fase 2 achado 4;
 * a guarda do material so tira a caixa SEM reserva — declarado, B). Reservado nao conta (a reserva nao tem lote, C526).
 * So material com controle de lote e sem serie (RN-249.11): nos outros nenhum leitor respeita o lote do bloqueio -> `lotes: []`.
 * Material inexistente -> null. So le (sem trava: quem chama segura a do material, o motor). `require` preguicoso (sem ciclo).
 */
async function lotesParaBloquear(db, materialId) {
  const rdl = require('./retidoDoLote');
  // Fase 5 (achado 1): o livre de cada lote e limitado pelo BLOQUEAVEL do material (a guarda do motor vem antes da do lote) — sem isto, com
  // bloqueio sem lote no material o GET prometia o lote inteiro e o motor recusava pela guarda do material.
  const mat = await dbGet(db, `SELECT id, controle_lote, controle_serie, ${require('./caixaSql').bloqueavelAvulsoSql('lpb_mat')} AS bloqueavel
    FROM materiais_almoxarifado lpb_mat WHERE lpb_mat.id = ?`, [materialId]);
  if (!mat) return null;
  const material_id = Number(mat.id);
  if (Number(mat.controle_lote) !== 1 || Number(mat.controle_serie) === 1) return { material_id, lotes: [] };
  const linhas = await dbAll(db, `SELECT lpb_l.id AS lote_id, lpb_l.codigo,
      COALESCE((SELECT SUM(lpb_s.quantidade) FROM estoque_saldo_almoxarifado lpb_s
        WHERE lpb_s.material_id = lpb_m.id AND lpb_s.lote_id = lpb_l.id), 0) AS saldo,
      ${rdl.fisicoLivreDoLoteSql('lpb_m', 'lpb_l')} - ${rdl.quarentenaDoLoteSql('lpb_m', 'lpb_l')} - ${rdl.reprovadoDoLoteSql('lpb_l')}
        - ${rdl.terceirosDoLoteSql('lpb_m', 'lpb_l')} AS bruto
    FROM lotes_almoxarifado lpb_l JOIN materiais_almoxarifado lpb_m ON lpb_m.id = lpb_l.material_id
    WHERE lpb_l.material_id = ? ORDER BY lpb_l.codigo, lpb_l.id`, [material_id]);
  const { guardadoNoLoteDeOutras } = require('./requisitionService');
  const lotes = [];
  for (const l of linhas) {
    const saldo = Q.qtd(Number(l.saldo) || 0);
    if (saldo <= Q.QTD_FOLGA) continue;
    const guardado = await guardadoNoLoteDeOutras(db, material_id, l.lote_id, null);
    const doLote = Math.max(0, (Number(l.bruto) || 0) - guardado);
    lotes.push({ lote_id: Number(l.lote_id), codigo: l.codigo, saldo,
      livre: Q.qtd(Math.max(0, Math.min(doLote, Number(mat.bloqueavel) || 0))) });
  }
  return { material_id, lotes };
}

module.exports = {
  STATUS_LOTE, isVencido, getLote, getLotePorCodigo, criarOuObterLote, mudarStatusLote,
  vencimentoLiberado, liberarVencimento, liberarBloqueioPorCertificado, listarLotesDoMaterial,
  livreDoMaterialParaSaida, // Etapa 242 (RN-242.01)
  lotesParaBloquear, // Etapa 249 (C500)
  reservaVaziaDoLote, // Etapa 220 (B1465)
  EPS_SALDO, residualSemLote, resumoLotesDoMaterial,
  MSG_VALIDADE, dataValidadeBR, validarDataValidade, preencherValidadeSeVazia, loteEstaVazio, redefinirValidadeDoLoteVazio,
  corrigirValidadeDoLote, corrigirValidadeDoLoteSemTrava, // Etapa 191
  dataDoTextoDoItem, avaliarValidadeDaNota, contarSeparadoPendenteDoLote, // Etapa 194
};
