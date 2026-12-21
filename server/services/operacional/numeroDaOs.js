/**
 * Compras 1 (Etapa 375; B1854, B1855) — o numero da OS: a sugestao do proximo e a recusa do repetido. Moravam no `server/index.js`.
 * A sugestao nao reserva o numero: dois que abrem a janela juntos veem o mesmo, o primeiro que salva fica com ele e o segundo recebe a
 * recusa com o proximo livre.
 */
const { dbGet, dbAll } = require('../almoxarifado/db');

const chave = (v) => String(v).trim().toUpperCase();

/** O numero da ultima OS + 1, no formato OS-001, pulando os que ja existem. */
async function proximoNumeroDaOs(db) {
  const ultima = await dbGet(db, 'SELECT numero_os FROM ordens_servico ORDER BY id DESC LIMIT 1');
  const usados = new Set((await dbAll(db, 'SELECT numero_os FROM ordens_servico')).map((o) => chave(o.numero_os)));
  const digitos = ultima && String(ultima.numero_os).match(/\d+/);
  let n = digitos ? Number(digitos[0]) + 1 : 1;
  const numero = () => `OS-${String(n).padStart(3, '0')}`;
  while (usados.has(numero())) n += 1;
  return numero();
}

const numeroJaExiste = async (db, numero) => Boolean(await dbGet(db,
  'SELECT id FROM ordens_servico WHERE UPPER(TRIM(numero_os)) = UPPER(?) LIMIT 1', [String(numero).trim()]));

/** O corpo da recusa: a frase e o proximo livre, para a tela oferecer. */
async function recusaDoNumeroRepetido(db, numero) {
  const proximo = await proximoNumeroDaOs(db);
  return { error: `Já existe uma OS com o número ${String(numero).trim()}. O próximo número livre é ${proximo}.`, proximo_numero: proximo };
}

module.exports = { proximoNumeroDaOs, numeroJaExiste, recusaDoNumeroRepetido };
