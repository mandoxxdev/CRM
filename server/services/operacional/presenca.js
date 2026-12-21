/**
 * Fabrica 1 (Etapa 374; RN-FB.05 a 08, B1838, B1840 a B1842) — registrar e corrigir a presenca, e a conta das horas do dia.
 *
 * Registrar de novo o mesmo colaborador no mesmo dia COMPLETA o que estava vazio (a entrada de manha, a saida a tarde) e nao troca o que ja
 * esta gravado: antes a linha inteira era substituida, o que seria corrigir sem ser administrador (B1840).
 */
const { dbGet, dbRun } = require('../almoxarifado/db');
const { recusa, dataValida, lerTexto, lerColaborador, igual, vazio, conferirVersao, gravarSeIgual } = require('./comum');
const { AGORA } = require('../financeiro/campos');

const SITUACOES = ['presente', 'ausente', 'atraso', 'ferias', 'licenca'];
const COM_HORARIO = ['presente', 'atraso'];
const HORARIOS = { hora_entrada: 'entrada', hora_saida_almoco: 'saída do almoço', hora_entrada_almoco: 'retorno do almoço', hora_saida: 'saída' };
const JORNADA = 8 * 60;
const TURNO_MAXIMO = 13 * 60; // 17:00 -> 08:00 e troca de campo; 19:00 -> 07:00 e turno da noite (B1842)
const NAO_ENCONTRADA = 'Registro de presença não encontrado. Atualize a lista.';
const ALTERADA = 'Este registro de presença foi alterado enquanto estava aberto aqui. Atualize a lista e tente de novo.';
const JA_EXISTE = 'Este colaborador já tem um registro de presença neste dia.';
const JA_GRAVADO = `${JA_EXISTE} Só o que está em branco pode ser completado; para mudar o resto, peça ao administrador do sistema ou do Operacional.`;

const CAMPOS = ['colaborador_id', 'data', ...Object.keys(HORARIOS), 'status', 'motivo_ausencia', 'observacoes'];
const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

const LEITORES = {
  colaborador_id: (v, db) => lerColaborador(db, v),
  data: (v) => { if (!dataValida(v)) throw recusa('Data da presença inválida.'); return v; },
  status: (v) => {
    if (vazio(v)) return 'presente';
    if (!SITUACOES.includes(v)) throw recusa('Escolha a situação da lista.');
    return v;
  },
  motivo_ausencia: (v) => lerTexto(v, 500, 'O motivo da ausência'),
  observacoes: (v) => lerTexto(v, 2000, 'As observações'),
};
for (const [campo, nome] of Object.entries(HORARIOS)) {
  LEITORES[campo] = (v) => {
    if (vazio(v)) return null;
    if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v)) throw recusa(`Horário inválido: ${nome}.`);
    return v.slice(0, 5);
  };
}

/**
 * As horas do dia, pelo registro inteiro. A saida antes da entrada e o turno que passa da meia-noite. O almoco e o tempo entre a SAIDA e o
 * RETORNO (a conta antiga trocava os dois e somava a hora do almoco no lugar de descontar).
 */
function calcularHoras(p) {
  const [entrada, saida, foi, voltou] = [p.hora_entrada, p.hora_saida, p.hora_saida_almoco, p.hora_entrada_almoco];
  if (!entrada) {
    if (saida || foi || voltou) throw recusa('Informe a hora de entrada.');
    return { horas_trabalhadas: 0, horas_extras: 0 };
  }
  const depoisDaEntrada = (h) => (minutos(h) - minutos(entrada) + 1440) % 1440;
  if (foi && voltou && depoisDaEntrada(voltou) <= depoisDaEntrada(foi)) throw recusa('O retorno do almoço precisa ser depois da saída para o almoço.');
  if (!saida) return { horas_trabalhadas: 0, horas_extras: 0 };
  const turno = depoisDaEntrada(saida);
  if (turno === 0 || turno > TURNO_MAXIMO) {
    throw recusa(minutos(saida) <= minutos(entrada)
      ? 'A saída está antes da entrada. Confira os horários; um turno que passa da meia-noite pode ter até 13 horas.'
      : 'O turno passa de 13 horas. Confira os horários.');
  }
  if (Boolean(foi) !== Boolean(voltou)) throw recusa('Informe a saída e o retorno do almoço, ou deixe os dois em branco.');
  let almoco = 0;
  if (foi) {
    if (!depoisDaEntrada(foi) || depoisDaEntrada(voltou) >= turno) throw recusa('O almoço precisa ficar entre a entrada e a saída.');
    almoco = depoisDaEntrada(voltou) - depoisDaEntrada(foi);
  }
  const trabalhados = turno - almoco;
  return { horas_trabalhadas: trabalhados / 60, horas_extras: Math.max(0, trabalhados - JORNADA) / 60 };
}

/** Quem nao veio nao tem horario; quem veio no horario nao tem motivo de ausencia. */
function arrumar(p) {
  const r = { ...p };
  if (!COM_HORARIO.includes(r.status)) for (const h of Object.keys(HORARIOS)) r[h] = null;
  if (r.status === 'presente') r.motivo_ausencia = null;
  return { ...r, ...calcularHoras(r) };
}

const COM_NOMES = 'SELECT cp.*, c.nome AS colaborador_nome FROM controle_presenca cp LEFT JOIN colaboradores c ON cp.colaborador_id = c.id';
const doDia = (db, p) => dbGet(db, `${COM_NOMES} WHERE cp.colaborador_id = ? AND cp.data = ?`, [p.colaborador_id, p.data]);
async function ler(db, id) {
  const p = await dbGet(db, `${COM_NOMES} WHERE cp.id = ?`, [id]);
  if (!p) throw recusa(NAO_ENCONTRADA, 404);
  return p;
}

const mesmoHorario = (campo, a, b) => campo in HORARIOS && !vazio(a) && !vazio(b) && String(a).slice(0, 5) === String(b).slice(0, 5);
const mesmo = (campo, a, b) => igual(a, b) || mesmoHorario(campo, a, b);

async function registrar(db, corpo) {
  const c = corpo || {};
  if (vazio(c.colaborador_id) || vazio(c.data)) throw recusa('Colaborador e data são obrigatórios');
  const veio = {};
  for (const campo of CAMPOS) veio[campo] = await LEITORES[campo](c[campo], db); // eslint-disable-line no-await-in-loop
  const jaTem = await doDia(db, veio);
  if (!jaTem) {
    const novo = arrumar(veio);
    const colunas = Object.keys(novo);
    const r = await dbRun(db, `INSERT INTO controle_presenca (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})
      ON CONFLICT(colaborador_id, data) DO NOTHING`, Object.values(novo));
    if (!r.changes) throw recusa(ALTERADA, 409); // outro registro do mesmo dia entrou no meio
    return { id: r.lastID, registro: novo };
  }
  const junto = {};
  // o formulario abre em *Presente*: completar a saida de quem chegou atrasado nao e trocar a situacao
  if (COM_HORARIO.includes(jaTem.status) && COM_HORARIO.includes(veio.status)) veio.status = jaTem.status;
  for (const campo of CAMPOS) {
    if (!vazio(jaTem[campo]) && !vazio(veio[campo]) && !mesmo(campo, veio[campo], jaTem[campo])) throw recusa(JA_GRAVADO, 409);
    junto[campo] = vazio(jaTem[campo]) ? veio[campo] : jaTem[campo];
  }
  const completo = arrumar(junto);
  if (!await gravarSeIgual(db, 'controle_presenca', jaTem, completo)) throw recusa(ALTERADA, 409);
  return { id: jaTem.id, registro: completo };
}

async function corrigir(db, id, corpo) {
  const c = corpo || {};
  const antes = await ler(db, id);
  conferirVersao(c, antes, ALTERADA);
  const depoisDeLer = {};
  for (const campo of CAMPOS) {
    depoisDeLer[campo] = c[campo] === undefined || mesmo(campo, c[campo], antes[campo])
      ? antes[campo] : await LEITORES[campo](c[campo], db); // eslint-disable-line no-await-in-loop
  }
  const novo = arrumar(depoisDeLer);
  const mudou = [...CAMPOS, 'horas_trabalhadas', 'horas_extras'].filter((k) => !mesmo(k, novo[k], antes[k]) && !(vazio(antes[k]) && novo[k] === 0));
  if (!mudou.length) return { antes, depois: antes, mudou };
  if (mudou.includes('colaborador_id') || mudou.includes('data')) {
    const outro = await doDia(db, novo);
    if (outro && outro.id !== antes.id) throw recusa(JA_EXISTE, 409);
  }
  const gravou = await dbRun(db, `UPDATE OR IGNORE controle_presenca SET ${mudou.map((k) => `${k} = ?`).join(', ')}, updated_at = ${AGORA}
    WHERE id = ? AND updated_at IS ?`, [...mudou.map((k) => novo[k]), id, antes.updated_at]);
  if (!gravou.changes) { await ler(db, id); throw recusa(ALTERADA, 409); }
  return { antes, depois: await ler(db, id), mudou };
}

module.exports = { registrar, corrigir, calcularHoras };
