/**
 * Etapa 379 (RN-379.01/02, B1904) — usuario sem nenhuma permissao nao entra em modulo nenhum.
 *
 * Ate a 378 o usuario sem nenhuma linha de permissao entrava no Comercial (as listas "sem linha" de services/modulosSistema.js e de
 * client/src/constants/modulosMeta.js, B63/B949): o usuario recem-criado nascia vendo o Comercial, e revogar o ultimo modulo de alguem o
 * fazia GANHAR o Comercial. As listas agora sao vazias.
 *
 * Esta migracao roda UMA vez (marcada em `schema_migrations_nucleo`) e grava o Comercial como permissao DIRETA a quem dependia da regra
 * antiga — nao e administrador do sistema nem super, e nao tem nenhuma linha que a tela le (direta com grupo_id nulo ou de grupo ativo).
 * Assim ninguem perde o que via. Usuario criado depois do primeiro boot nao ganha nada: e o ponto da regra nova. Banco novo (sem
 * usuario nenhum) so marca.
 *
 * Reverter: voltar 'comercial' as quatro listas (e apagar as linhas gravadas aqui, se quiser — `acao = 'visualizar'`, como as da tela).
 */
const { bypassModuleRestrictions } = require('./systemPermissions');

const MIGRACAO = 'etapa379_comercial_explicito_sem_permissao';

const run = (db, sql, p = []) => new Promise((ok, ko) => db.run(sql, p, function feito(e) { return e ? ko(e) : ok(this); }));
const all = (db, sql, p = []) => new Promise((ok, ko) => db.all(sql, p, (e, r) => (e ? ko(e) : ok(r))));

// As linhas que a tela le (as do portao das propostas): de grupo ATIVO e as diretas com grupo_id nulo.
const SEM_LINHA_NA_TELA = `NOT EXISTS (SELECT 1 FROM permissoes p WHERE p.usuario_id = u.id AND p.grupo_id IS NULL)
  AND NOT EXISTS (SELECT 1 FROM usuarios_grupos ug JOIN grupos_permissoes g ON g.id = ug.grupo_id AND g.ativo = 1
                    JOIN permissoes p ON p.grupo_id = g.id WHERE ug.usuario_id = u.id)`;

/** Devolve `{ aplicada, concedidos }`: `aplicada` falso quando ja tinha rodado. */
async function migrarQuemDependiaDoComercialSemPermissao(db) {
  await run(db, `CREATE TABLE IF NOT EXISTS schema_migrations_nucleo (
    id TEXT PRIMARY KEY,
    aplicada_em DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  const feita = await all(db, 'SELECT 1 FROM schema_migrations_nucleo WHERE id = ?', [MIGRACAO]);
  if (feita.length) return { aplicada: false, concedidos: [] };

  // SELECT * e a regua do servidor em JS: em banco antigo a coluna is_superadmin pode nao existir ainda.
  const candidatos = await all(db, `SELECT u.* FROM usuarios u WHERE ${SEM_LINHA_NA_TELA} ORDER BY u.id`);
  const concedidos = [];
  for (const u of candidatos) {
    if (bypassModuleRestrictions(u)) continue;
    // O WHERE repete a condicao: rodar de novo no meio (queda entre a concessao e a marca) nao duplica.
    const r = await run(db, `INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao)
      SELECT ?, NULL, 'comercial', 'visualizar', 1 WHERE NOT EXISTS (SELECT 1 FROM permissoes p WHERE p.usuario_id = ? AND p.grupo_id IS NULL)`,
    [u.id, u.id]);
    if (r.changes) concedidos.push(u.id);
  }
  await run(db, 'INSERT OR IGNORE INTO schema_migrations_nucleo (id) VALUES (?)', [MIGRACAO]);
  return { aplicada: true, concedidos };
}

module.exports = { migrarQuemDependiaDoComercialSemPermissao, MIGRACAO };
