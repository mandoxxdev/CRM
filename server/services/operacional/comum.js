/** O que as telas de pessoas da Fabrica (hora extra, presenca e atividade) tem em comum: quem corrige, a leitura dos campos e a gravacao. */
const { dbGet, dbRun } = require('../almoxarifado/db');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { isSystemAdmin, isModuleAdmin } = require('../systemPermissions');
const { AGORA, dataValida } = require('../financeiro/campos');

/** O administrador do sistema ou o do modulo Operacional: ve CPF e salario, corrige e rejeita hora extra, corrige presenca (B1838). */
const administraColaboradores = (user) => isSystemAdmin(user) || isModuleAdmin(user, 'operacional');

function exigirQuemAdministra(frase) {
  return (req, res, next) => (administraColaboradores(req.user) ? next() : res.status(403).json({ error: frase }));
}

/** O id da URL: so digitos (o SQLite e o `parseInt` leem '12abc' de jeitos diferentes). Outra coisa = nao existe. */
const idDaRota = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : 0);

function lerTexto(v, maximo, nome) {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') throw recusa(`${nome} tem um formato inválido.`);
  const texto = v.trim();
  if (texto.length > maximo) throw recusa(`${nome} pode ter no máximo ${maximo} caracteres.`);
  return texto || null;
}

/** Numero, ou texto so com ponto decimal (o que o campo numerico da tela manda). O resto -> NaN. */
const lerNumero = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN));

async function lerColaborador(db, v) {
  const id = idDaRota(String(v));
  const c = id ? await dbGet(db, 'SELECT id FROM colaboradores WHERE id = ?', [id]) : null;
  if (!c) throw recusa('Colaborador não encontrado. Escolha um da lista.');
  return id;
}

const vazio = (v) => v === null || v === undefined || v === '';
/** O que a tela mandou e o que ja esta gravado? "2" e 2 sao iguais; vazio e nulo tambem. */
const igual = (veio, gravado) => (vazio(veio) ? vazio(gravado) : !vazio(gravado) && String(veio).trim() === String(gravado).trim());

/** A versao que a tela abriu ainda e a gravada? Sem `updated_at` no corpo, nao confere. */
function conferirVersao(corpo, linha, frase) {
  if (corpo.updated_at !== undefined && (corpo.updated_at || null) !== (linha.updated_at || null)) throw recusa(frase, 409);
}

/** Grava so se a linha ainda e a que foi lida; `false` = alguem mudou (ou excluiu) no meio. */
async function gravarSeIgual(db, tabela, linha, novo) {
  const colunas = Object.keys(novo);
  const r = await dbRun(db, `UPDATE ${tabela} SET ${[...colunas.map((c) => `${c} = ?`), `updated_at = ${AGORA}`].join(', ')} WHERE id = ? AND updated_at IS ?`,
    [...colunas.map((c) => novo[c]), linha.id, linha.updated_at]);
  return r.changes > 0;
}

module.exports = {
  administraColaboradores, exigirQuemAdministra, idDaRota, lerTexto, lerNumero, lerColaborador, igual, vazio, conferirVersao, gravarSeIgual, dataValida, recusa,
};
