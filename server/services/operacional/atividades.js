/**
 * Fabrica 1 (Etapa 374; RN-FB.09 a 11, B1843) — corrigir a atividade em andamento (colaborador, OS e inicio) e finalizar. Fecha a C408.
 *
 * O contrato da Etapa 163 continua: so muda o campo que veio no corpo. O que e correcao (colaborador, OS, inicio, horas previstas) so vale
 * com a atividade em andamento; a concluida ainda aceita a descricao e as observacoes, como antes.
 */
const { dbGet, dbRun } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { montarSetParcial } = require('../../atualizacaoParcial');
const { recusa, dataValida, lerNumero, lerColaborador, idDaRota, igual, vazio, conferirVersao, gravarSeIgual } = require('./comum');

const NAO_ENCONTRADA = 'Atividade não encontrada';
const ALTERADA = 'Esta atividade foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';
const TOLERANCIA_MS = 5 * 60 * 1000; // o relogio do computador de quem registra

// Etapa 385 (RN-385.01, M1, B1922): a situacao so entre as que a tela usa (o filtro e o Finalizar); vazio continua sendo "em andamento"
// (RN-163.01). A concluida e a cancelada nao mudam mais de situacao: reabrir apagaria o fecho que ja contou (o colaborador liberado, as
// horas reais). Nenhuma regra pede reabrir (plano da Etapa 374); quem precisa continuar registra uma atividade nova.
const SITUACOES = ['em_andamento', 'concluida', 'cancelada'];
const FINAIS = { concluida: 'concluída', cancelada: 'cancelada' };
function lerSituacao(v) {
  if (vazio(v)) return 'em_andamento';
  if (!SITUACOES.includes(v)) throw recusa('Escolha a situação da atividade da lista (Em andamento, Concluída ou Cancelada).');
  return v;
}

/** O instante do inicio: a tela grava a hora de Brasilia em texto, sem fuso; com `Z` ou deslocamento, o proprio instante. */
function instante(texto) {
  const s = String(texto || '').trim().replace(' ', 'T');
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(s.slice(10))) return new Date(s).getTime();
  return new Date(`${s}Z`).getTime() - parseInt(diaLocal.modificadorDoFuso(), 10) * 60000;
}

function lerInicio(v) {
  if (vazio(v)) throw recusa('Informe a data e a hora de início.');
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/.test(v) || !dataValida(v.slice(0, 10))) throw recusa('Data e hora de início inválidas.');
  if (instante(v) > Date.now() + TOLERANCIA_MS) throw recusa('O início da atividade não pode ser no futuro.');
  return v;
}

async function lerOs(v, db) {
  if (vazio(v)) return null;
  const id = idDaRota(String(v));
  const os = id ? await dbGet(db, 'SELECT id FROM ordens_servico WHERE id = ?', [id]) : null;
  if (!os) throw recusa('OS não encontrada. Escolha uma da lista.');
  return id;
}

function lerHorasPrevistas(v) {
  if (vazio(v)) return null;
  const n = lerNumero(v);
  if (!(n >= 0)) throw recusa('As horas previstas não podem ser negativas.');
  return n || null;
}

const CORRECAO = { colaborador_id: (v, db) => lerColaborador(db, v), os_id: lerOs, data_inicio: lerInicio, horas_previstas: lerHorasPrevistas };
/** Mudou? O inicio compara o minuto (o formulario mostra sem segundos e sem fuso); 0 hora prevista e o mesmo que nenhuma. */
const mesmo = (campo, veio, gravado) => igual(veio, gravado)
  || (campo === 'data_inicio' && !vazio(veio) && Math.floor(instante(veio) / 60000) === Math.floor(instante(gravado) / 60000))
  || (campo === 'horas_previstas' && !Number(veio) && !Number(gravado) && !vazio(gravado));

const COM_NOMES = `SELECT ac.*, c.nome AS colaborador_nome, os.numero_os FROM atividades_colaboradores ac
  LEFT JOIN colaboradores c ON ac.colaborador_id = c.id LEFT JOIN ordens_servico os ON ac.os_id = os.id WHERE ac.id = ?`;

const ocupar = (db, id) => dbRun(db, 'UPDATE colaboradores SET disponivel = 0 WHERE id = ?', [id]);
const liberarSeSemAtividade = (db, id) => dbRun(db, `UPDATE colaboradores SET disponivel = 1 WHERE id = ?
  AND NOT EXISTS (SELECT 1 FROM atividades_colaboradores WHERE colaborador_id = ? AND status = 'em_andamento')`, [id, id]);

async function criar(db, corpo) {
  const c = corpo || {};
  if (vazio(c.colaborador_id) || !c.tipo_atividade || vazio(c.data_inicio)) throw recusa('Colaborador, tipo de atividade e data de início são obrigatórios');
  const colaborador = await lerColaborador(db, c.colaborador_id);
  const os = await lerOs(c.os_id, db);
  const r = await dbRun(db, `INSERT INTO atividades_colaboradores (colaborador_id, os_id, item_id, tipo_atividade, descricao, status, data_inicio, horas_previstas, observacoes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [colaborador, os, c.item_id || null, c.tipo_atividade, c.descricao || null, lerSituacao(c.status), lerInicio(c.data_inicio), lerHorasPrevistas(c.horas_previstas), c.observacoes || null]);
  await ocupar(db, colaborador);
  return r.lastID;
}

async function atualizar(db, id, corpo) {
  const c = corpo && typeof corpo === 'object' ? corpo : {};
  const antes = await dbGet(db, COM_NOMES, [id]);
  if (!antes) throw recusa(NAO_ENCONTRADA, 404);
  conferirVersao(c, antes, ALTERADA);

  const correcao = {};
  for (const [campo, ler] of Object.entries(CORRECAO)) {
    if (c[campo] === undefined || mesmo(campo, c[campo], antes[campo])) continue; // eslint-disable-line no-continue
    if (antes.status !== 'em_andamento') throw recusa('Só a atividade em andamento pode ter o colaborador, a OS, o início ou as horas previstas corrigidos.', 409);
    const v = await ler(c[campo], db); // eslint-disable-line no-await-in-loop
    correcao[campo] = v;
  }
  if ('os_id' in correcao) correcao.item_id = null; // o item era da outra OS

  // Etapa 163 (RN-163.01, C407): o campo ausente nem entra no UPDATE; o presente e vazio vira nulo (status vazio = em_andamento)
  const parcial = montarSetParcial(c, {
    tipo_atividade: (v) => v,
    descricao: (v) => v || null,
    status: lerSituacao,
    data_fim: (v) => v || null,
    horas_reais: (v) => v || null,
    observacoes: (v) => v || null,
  });
  const novo = { ...Object.fromEntries(parcial.colunas.map((k, i) => [k, parcial.params[i]])), ...correcao };
  if ('status' in novo && FINAIS[antes.status] && novo.status !== antes.status) {
    throw recusa(`Esta atividade já está ${FINAIS[antes.status]} e não pode mudar de situação. Para continuar o trabalho, registre uma nova atividade.`, 409);
  }
  if (novo.status === 'concluida' && novo.data_fim && instante(novo.data_fim) < instante(correcao.data_inicio || antes.data_inicio)) {
    throw recusa('O início desta atividade está depois do fim. Corrija o início antes de finalizar.');
  }
  if (!await gravarSeIgual(db, 'atividades_colaboradores', antes, novo)) throw recusa(ALTERADA, 409);

  if (correcao.colaborador_id) {
    await ocupar(db, correcao.colaborador_id);
    await liberarSeSemAtividade(db, antes.colaborador_id);
  }
  if (novo.status === 'concluida' || novo.status === 'cancelada') await liberarSeSemAtividade(db, correcao.colaborador_id || antes.colaborador_id);
  const mudou = Object.keys(correcao).filter((k) => k !== 'item_id');
  return { antes, depois: mudou.length ? await dbGet(db, COM_NOMES, [id]) : antes, mudou };
}

module.exports = { criar, atualizar };
