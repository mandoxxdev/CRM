/**
 * Fabrica 1 (Etapa 374; RN-FB.01 a 04, B1838/B1839) — registrar, corrigir, aprovar e rejeitar hora extra.
 *
 * So a pendente muda (desde a Etapa 388 a aprovada e a rejeitada reabrem, com motivo: `reabrir`). Aprovar, rejeitar, corrigir e reabrir conferem no WHERE a situacao e a versao lidas: de duas pessoas ao mesmo tempo, a segunda e recusada.
 */
const { dbGet, dbRun } = require('../almoxarifado/db');
const { AGORA } = require('../financeiro/campos');
const { recusa, dataValida, lerTexto, lerNumero, lerColaborador, igual, vazio, conferirVersao, gravarSeIgual } = require('./comum');

const TIPOS = ['normal', 'noturna', 'domingo', 'feriado'];
const VALOR_MAXIMO = 99999.99;
const NAO_ENCONTRADA = 'Registro de horas extras não encontrado. Atualize a lista.';
const ALTERADA = 'Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';

const situacao = (he) => he.status || 'pendente';
const total = (horas, valor) => Math.round(Number(horas) * Number(valor || 0) * 100) / 100;

const LEITORES = {
  colaborador_id: (v, db) => lerColaborador(db, v),
  data: (v) => { if (!dataValida(v)) throw recusa('Data da hora extra inválida.'); return v; },
  horas_extras: (v) => {
    const n = lerNumero(v);
    if (!(n > 0)) throw recusa('Informe a quantidade de horas, maior que zero.');
    if (n > 24) throw recusa('Um dia tem no máximo 24 horas extras.');
    return n;
  },
  tipo_hora_extra: (v) => {
    if (vazio(v)) return 'normal';
    if (!TIPOS.includes(v)) throw recusa('Escolha o tipo da hora extra da lista.');
    return v;
  },
  motivo: (v) => lerTexto(v, 2000, 'O motivo'),
  valor_hora_extra: (v) => {
    if (vazio(v)) return null;
    const n = lerNumero(v);
    if (!(n >= 0)) throw recusa('O valor por hora não pode ser negativo.');
    if (n > VALOR_MAXIMO) throw recusa('O valor por hora é alto demais. Confira o número.');
    return n;
  },
  observacoes: (v) => lerTexto(v, 2000, 'As observações'),
};

const COM_NOMES = `SELECT he.*, c.nome AS colaborador_nome, c.email AS colaborador_email, c.usuario_id AS colaborador_usuario_id FROM horas_extras he LEFT JOIN colaboradores c ON he.colaborador_id = c.id WHERE he.id = ?`;

// Etapa 379 (RN-379.05, B1905): ninguem aprova a propria hora extra — nem quem a lancou, nem o colaborador dela. O colaborador nao tem ligacao
// com usuario; a regua e o e-mail do cadastro do colaborador igual ao do usuario (sem caixa nem espaco; vazio nao casa com ninguem).
// Continuacao 3 (Etapa 381, B1916): o colaborador ligado a um usuario (`colaboradores.usuario_id`) e desse usuario, e so dele — a ligacao
// vence o e-mail; o e-mail fica de reserva para o colaborador sem ligacao (os antigos).
const LANCOU = 'Você lançou esta hora extra e não pode aprová-la. Peça a outro gestor.';
const E_SUA = 'Esta hora extra é sua e não pode ser aprovada por você. Peça a outro gestor.';
// Etapa 384 (RN-384.03, B1920): quem corrigiu a hora extra (a ultima correcao que mudou algo, `corrigido_por`) nao a aprova — corrigir e aprovar
// sozinho seria aprovar o proprio numero. Sem excecao para o administrador do sistema, como a propria (RN-379.05). Nula nas corrigidas antes.
const CORRIGIU = 'Quem corrigiu a hora extra não pode aprová-la. Peça a outro administrador.';
const emailLimpo = (v) => String(v == null ? '' : v).trim().toLowerCase();
/** 'lancou' | 'sua' | null — de quem pergunta. A linha precisa de `registrado_por`, `colaborador_usuario_id` e `colaborador_email`. */
function deQuemE(he, user) {
  if (!he || !user) return null;
  if (he.registrado_por != null && Number(he.registrado_por) === Number(user.id)) return 'lancou';
  if (he.colaborador_usuario_id != null) return Number(he.colaborador_usuario_id) === Number(user.id) ? 'sua' : null;
  const doColaborador = emailLimpo(he.colaborador_email);
  if (doColaborador && doColaborador === emailLimpo(user.email)) return 'sua';
  return null;
}
async function ler(db, id) {
  const he = await dbGet(db, COM_NOMES, [id]);
  if (!he) throw recusa(NAO_ENCONTRADA, 404);
  return he;
}

function exigirPendente(he, oQue) {
  const s = situacao(he);
  if (s !== 'pendente') throw recusa(`Esta hora extra já foi ${s === 'aprovado' ? 'aprovada' : 'rejeitada'} e não pode ser ${oQue}. Atualize a lista.`, 409);
}

async function criar(db, corpo, usuarioId = null) {
  const c = corpo || {};
  if (vazio(c.colaborador_id) || vazio(c.data) || vazio(c.horas_extras)) throw recusa('Colaborador, data e horas extras são obrigatórios');
  const novo = {};
  for (const [campo, lerCampo] of Object.entries(LEITORES)) novo[campo] = await lerCampo(c[campo], db); // eslint-disable-line no-await-in-loop
  novo.valor_total = total(novo.horas_extras, novo.valor_hora_extra);
  novo.registrado_por = usuarioId; // RN-379.05: quem esta logado; o corpo do pedido nao escolhe
  const colunas = Object.keys(novo);
  const r = await dbRun(db, `INSERT INTO horas_extras (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`, Object.values(novo));
  return r.lastID;
}

async function corrigir(db, id, corpo, usuarioId = null) {
  const c = corpo || {};
  const antes = await ler(db, id);
  exigirPendente(antes, 'corrigida');
  conferirVersao(c, antes, ALTERADA);
  const novo = {};
  for (const [campo, lerCampo] of Object.entries(LEITORES)) {
    if (c[campo] !== undefined && !igual(c[campo], antes[campo])) novo[campo] = await lerCampo(c[campo], db); // eslint-disable-line no-await-in-loop
  }
  const mudou = Object.keys(novo).filter((k) => !igual(novo[k], antes[k]));
  if (!mudou.length) return { antes, depois: antes, mudou };
  const valor = 'valor_hora_extra' in novo ? novo.valor_hora_extra : antes.valor_hora_extra;
  novo.valor_total = total(novo.horas_extras || antes.horas_extras, valor);
  novo.corrigido_por = usuarioId; // RN-384.03: quem esta logado; so quando a correcao mudou algo
  if (!await gravarSeIgual(db, 'horas_extras', antes, novo)) await recusarPorMudanca(db, id, 'corrigida');
  return { antes, depois: await ler(db, id), mudou };
}

/** A gravacao nao casou: diz por que (outra pessoa aprovou, rejeitou, corrigiu ou o registro sumiu). */
async function recusarPorMudanca(db, id, oQue) {
  exigirPendente(await ler(db, id), oQue);
  throw recusa(ALTERADA, 409);
}

async function aprovar(db, id, user, corpo) {
  const usuarioId = user.id;
  const antes = await ler(db, id);
  exigirPendente(antes, 'aprovada');
  const propria = deQuemE(antes, user);
  if (propria) throw recusa(propria === 'lancou' ? LANCOU : E_SUA, 403);
  conferirVersao(corpo || {}, antes, ALTERADA);
  // RN-384.03: a tela velha recebe antes o "foi alterada"; a versao conferida na gravacao garante que quem corrigiu e o que foi lido aqui
  if (antes.corrigido_por != null && Number(antes.corrigido_por) === Number(usuarioId)) throw recusa(CORRIGIU, 403);
  if (!await gravarSeIgual(db, 'horas_extras', antes, { status: 'aprovado', aprovado_por: usuarioId })) await recusarPorMudanca(db, id, 'aprovada');
  return antes;
}

async function rejeitar(db, id, usuarioId, corpo) {
  const c = corpo || {};
  const antes = await ler(db, id);
  exigirPendente(antes, 'rejeitada');
  const motivo = lerTexto(c.motivo, 500, 'O motivo da rejeição');
  if (!motivo) throw recusa('Informe o motivo da rejeição.');
  conferirVersao(c, antes, ALTERADA);
  if (!await gravarSeIgual(db, 'horas_extras', antes, { status: 'rejeitado', motivo_rejeicao: motivo, rejeitado_por: usuarioId })) {
    await recusarPorMudanca(db, id, 'rejeitada');
  }
  return { antes, motivo };
}

// Etapa 388 (B1839, opcao b; RN-388.02 a 06): o administrador reabre a aprovada ou a rejeitada por engano, com motivo. Volta a pendente, sem a
// decisao antiga (quem aprovou, quem rejeitou e o motivo da rejeicao ficam em Logs), e com quem reabriu, quando e o motivo. Depois valem as
// regras de sempre: corrigir, aprovar (quem corrigiu nao aprova, RN-384.03; a propria nao, RN-379.05) e rejeitar. Reabrir nao e corrigir:
// nao grava `corrigido_por` (o `corrigido_por` de antes fica). Descartado: reabrir so a rejeitada (a aprovada por engano e o caso que mais custa).
const MOTIVO_MINIMO = 5;
const SEM_MOTIVO_REABERTURA = `Informe o motivo da reabertura (pelo menos ${MOTIVO_MINIMO} caracteres).`;
const PENDENTE_NAO_REABRE = 'Esta hora extra está pendente e não precisa ser reaberta. Atualize a lista.';
const DECIDIDAS = "('aprovado', 'rejeitado')";

async function reabrir(db, id, usuarioId, corpo) {
  const c = corpo || {};
  const antes = await ler(db, id);
  if (situacao(antes) === 'pendente') throw recusa(PENDENTE_NAO_REABRE, 409);
  const motivo = lerTexto(c.motivo, 500, 'O motivo da reabertura');
  if (!motivo || motivo.length < MOTIVO_MINIMO) throw recusa(SEM_MOTIVO_REABERTURA);
  conferirVersao(c, antes, ALTERADA);
  // RN-388.06: o estado e a versao lidos no WHERE — de duas reaberturas (ou reabrir e decidir de novo) ao mesmo tempo, uma so grava
  const r = await dbRun(db, `UPDATE horas_extras SET status = 'pendente', aprovado_por = NULL, rejeitado_por = NULL, motivo_rejeicao = NULL,
      reaberto_por = ?, reaberto_em = ${AGORA}, motivo_reabertura = ?, updated_at = ${AGORA}
    WHERE id = ? AND status IN ${DECIDIDAS} AND updated_at IS ?`, [usuarioId, motivo, antes.id, antes.updated_at]);
  if (!r.changes) {
    await ler(db, id); // sumiu no meio: 404
    throw recusa(ALTERADA, 409);
  }
  return { antes, motivo, estava: situacao(antes) === 'aprovado' ? 'aprovada' : 'rejeitada' };
}

module.exports = { criar, corrigir, aprovar, rejeitar, reabrir, deQuemE };
