/**
 * Continuacao 3 (Etapa 381, item 1; B1916) — o colaborador ligado ao usuario do sistema (`colaboradores.usuario_id`).
 *
 * So quem administra o Operacional liga, troca e desliga (quem decide e a rota; aqui so a leitura e a frase). Um usuario liga a no
 * maximo um colaborador: a conferencia vai no PROPRIO comando (`INSERT ... SELECT ... WHERE NOT EXISTS` e `UPDATE ... WHERE NOT EXISTS`),
 * sem transacao — o SQLite grava um comando de cada vez, entao de dois cadastros ao mesmo tempo so um liga; o outro recebe o 409.
 * Descartado: indice unico parcial (o 409 precisaria traduzir o erro do banco, e um banco com duas ligacoes antigas nao subiria o indice).
 */
const { dbGet } = require('../almoxarifado/db');
const { recusa, vazio } = require('./comum');

const NAO_ENCONTRADO = 'Usuário do sistema não encontrado. Escolha um da lista.';

/** O valor do corpo -> `undefined` (nao veio: mantem), `null` (desligar) ou o id de um usuario que existe. */
async function lerUsuarioDoSistema(db, v) {
  if (v === undefined) return undefined;
  if (vazio(v)) return null;
  const id = /^\d{1,15}$/.test(String(v).trim()) ? Number(String(v).trim()) : 0;
  const u = id ? await dbGet(db, 'SELECT id FROM usuarios WHERE id = ?', [id]) : null;
  if (!u) throw recusa(NAO_ENCONTRADO);
  return id;
}

/** O 409 de quem ja tem o usuario (o comando nao gravou por causa da ligacao). */
async function recusaDaLigacao(db, usuarioId, foraDe = 0) {
  const c = await dbGet(db, 'SELECT nome FROM colaboradores WHERE usuario_id = ? AND id <> ? ORDER BY id LIMIT 1', [usuarioId, foraDe]);
  return recusa(c ? `Este usuário já está ligado ao colaborador ${c.nome}.` : 'Este usuário já está ligado a outro colaborador.', 409);
}

module.exports = { lerUsuarioDoSistema, recusaDaLigacao, NAO_ENCONTRADO };
