/**
 * Fabrica 1 (Etapa 374; RN-FB.01 a 04, B1838/B1839) — registrar, corrigir, aprovar e rejeitar hora extra.
 *
 * So a pendente muda. Aprovar, rejeitar e corrigir conferem no WHERE a situacao e a versao lidas: de duas pessoas ao mesmo tempo, a segunda e recusada.
 */
const { dbGet, dbRun } = require('../almoxarifado/db');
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

const COM_NOMES = `SELECT he.*, c.nome AS colaborador_nome FROM horas_extras he LEFT JOIN colaboradores c ON he.colaborador_id = c.id WHERE he.id = ?`;
async function ler(db, id) {
  const he = await dbGet(db, COM_NOMES, [id]);
  if (!he) throw recusa(NAO_ENCONTRADA, 404);
  return he;
}

function exigirPendente(he, oQue) {
  const s = situacao(he);
  if (s !== 'pendente') throw recusa(`Esta hora extra já foi ${s === 'aprovado' ? 'aprovada' : 'rejeitada'} e não pode ser ${oQue}. Atualize a lista.`, 409);
}

async function criar(db, corpo) {
  const c = corpo || {};
  if (vazio(c.colaborador_id) || vazio(c.data) || vazio(c.horas_extras)) throw recusa('Colaborador, data e horas extras são obrigatórios');
  const novo = {};
  for (const [campo, lerCampo] of Object.entries(LEITORES)) novo[campo] = await lerCampo(c[campo], db); // eslint-disable-line no-await-in-loop
  novo.valor_total = total(novo.horas_extras, novo.valor_hora_extra);
  const colunas = Object.keys(novo);
  const r = await dbRun(db, `INSERT INTO horas_extras (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`, Object.values(novo));
  return r.lastID;
}

async function corrigir(db, id, corpo) {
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
  if (!await gravarSeIgual(db, 'horas_extras', antes, novo)) await recusarPorMudanca(db, id, 'corrigida');
  return { antes, depois: await ler(db, id), mudou };
}

/** A gravacao nao casou: diz por que (outra pessoa aprovou, rejeitou, corrigiu ou o registro sumiu). */
async function recusarPorMudanca(db, id, oQue) {
  exigirPendente(await ler(db, id), oQue);
  throw recusa(ALTERADA, 409);
}

async function aprovar(db, id, usuarioId, corpo) {
  const antes = await ler(db, id);
  exigirPendente(antes, 'aprovada');
  conferirVersao(corpo || {}, antes, ALTERADA);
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

module.exports = { criar, corrigir, aprovar, rejeitar };
