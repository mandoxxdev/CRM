/**
 * Desempenho (29/12/2026): a lista das movimentacoes le as mais novas primeiro (ORDER BY created_at DESC LIMIT 200).
 * Sem indice em created_at, o plano era varrer o livro inteiro e ordenar num arquivo temporario (100 mil movimentos: ~60 ms;
 * com o indice, ~25 ms). O teste confere o indice, a coluna dele e que o plano da consulta da lista o usa.
 */
const assert = require('assert');
const sqlite3 = require('sqlite3');
const { initSchema } = require('../../services/almoxarifado/schema');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
}
const dbAll = (db, sql, p = []) => new Promise((ok, no) => db.all(sql, p, (e, r) => (e ? no(e) : ok(r))));

(async () => {
  console.log('\n━━ indiceListaMovimentacoes ━━');
  const db = new sqlite3.Database(':memory:');
  try {
    await initSchema(db);
    await test('o indice existe e e sobre created_at', async () => {
      const cols = await dbAll(db, "PRAGMA index_info('idx_mov_almox_created_at')");
      assert.deepStrictEqual(cols.map((c) => c.name), ['created_at']);
    });
    await test('a consulta da lista (mais novas primeiro, 200) usa o indice e nao ordena em arquivo temporario', async () => {
      const plano = (await dbAll(db, 'EXPLAIN QUERY PLAN SELECT m.* FROM movimentacoes_almoxarifado m ORDER BY m.created_at DESC LIMIT 200'))
        .map((l) => l.detail).join(' | ');
      assert.ok(/USING INDEX idx_mov_almox_created_at/.test(plano), plano);
      assert.ok(!/TEMP B-TREE/.test(plano), plano);
    });
  } finally { await new Promise((ok) => db.close(ok)); }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
