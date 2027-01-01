/**
 * Etapa 392 (Fabrica, item 1) — tirar a maquina da ordem de producao, pela rota, com o portao do modulo e o `requirePermission` da
 * Producao REAIS. Regra (RN-392.01): no PUT, `maquina_id` ausente mantem a maquina; `null` ou '' tira; um id que nao e de uma maquina
 * ativa e recusado com mensagem; a maquina ja gravada (mesmo desativada depois) continua aceita. No POST, a mesma recusa.
 * Molde: a OS da OP (lerOsDaOp, RN-FB.13 de fabricaPeloServidorReal.api.test.js).
 * Plano: docs/superpowers/plans/2027-01-01-crm-etapa392-maquina-relatorios-e-alerta.md
 * Executar: cd server && node tests/api/maquinaDaOp.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO'); process.exitCode = 1; } });

const LIDER = { id: 11, nome: 'Lider', role: 'user', email: 'l@t.com', admin_modulos: ['operacional'] };
const COMUM = { id: 10, nome: 'Comum', role: 'user', email: 'c@t.com' };
const SEM = { id: 13, nome: 'Sem', role: 'user', email: 's@t.com' };
const NAO_ACHOU = 'Máquina não encontrada. Escolha uma da lista.';
const DDL = [
  'CREATE TABLE IF NOT EXISTS ordens_servico (id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT, status TEXT)',
  'CREATE TABLE IF NOT EXISTS permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT, permissao INTEGER)',
  'CREATE TABLE IF NOT EXISTS grupos_permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, ativo INTEGER)',
  'CREATE TABLE IF NOT EXISTS usuarios_grupos (usuario_id INTEGER, grupo_id INTEGER)',
  "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'operacional', 1), (11, 'operacional', 1), (13, 'compras', 1)",
];

(async () => {
  console.log('\n=== Etapa 392: tirar a maquina da ordem de producao ===\n');
  let banco = null;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, close } = await createTestApp({ user: { ...LIDER } });
  banco = db;
  for (const sql of DDL) await dbRun(db, sql); // eslint-disable-line no-await-in-loop
  // as rotas da Producao nao moram no harness: montadas aqui, com o portao de modulo real e um auth trocavel
  let atual = { ...LIDER };
  const auth = (req, res, next) => { req.user = { ...atual }; next(); };
  require('../../routes/producao')(app, db, auth, portoes.checkModulePermission);
  await dbRun(db, 'SELECT 1');
  // o schema da Producao sobe em fundo: espera as maquinas semeadas
  for (let i = 0; i < 50 && !(await dbGet(db, "SELECT name FROM sqlite_master WHERE name = 'producao_ops'").catch(() => null)); i++) await new Promise((r) => setTimeout(r, 20)); // eslint-disable-line no-await-in-loop
  await request(app).get('/api/producao/meta');

  const ped = (m, url, corpo) => { const r = request(app)[m](`/api/producao${url}`); return corpo === undefined ? r : r.send(corpo); };
  const recusa = async (p, status, frase) => { const r = await p; assert.deepStrictEqual([r.status, r.body.error], [status, frase]); };
  const ok = async (p) => { const r = await p; assert.ok(r.status === 200 || r.status === 201, `${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  const como = async (u, fn) => { atual = { ...u }; try { return await fn(); } finally { atual = { ...LIDER }; } };
  const maq = async (codigo) => (await dbGet(db, 'SELECT id FROM producao_maquinas WHERE codigo = ?', [codigo])).id;
  const gravada = async (id) => (await dbGet(db, 'SELECT maquina_id FROM producao_ops WHERE id = ?', [id])).maquina_id;

  try {
    const m1 = await maq('CAL-01');
    const m2 = await maq('USI-01');

    await test('[RN-392.01] PUT: ausente mantem, outra maquina troca, null tira (e o nome some da resposta), "" tambem tira', async () => {
      const op = await ok(ped('post', '/ops', { produto_descricao: 'EIXO 392', maquina_id: String(m1) }));
      assert.deepStrictEqual([op.maquina_id, op.maquina_codigo], [m1, 'CAL-01']);
      assert.strictEqual((await ok(ped('put', `/ops/${op.id}`, { produto_descricao: 'EIXO 392 B' }))).maquina_id, m1, 'ausente mantem');
      assert.strictEqual((await ok(ped('put', `/ops/${op.id}`, { maquina_id: m2 }))).maquina_id, m2, 'outra troca');
      const sem = await ok(ped('put', `/ops/${op.id}`, { maquina_id: null, produto_descricao: 'EIXO 392 C' }));
      assert.deepStrictEqual([sem.maquina_id, sem.maquina_codigo, sem.produto_descricao], [null, null, 'EIXO 392 C'], 'null tira');
      assert.strictEqual(await gravada(op.id), null);
      await ok(ped('put', `/ops/${op.id}`, { maquina_id: m1 }));
      assert.strictEqual((await ok(ped('put', `/ops/${op.id}`, { maquina_id: '' }))).maquina_id, null, '"" tira');
    });

    await test('[RN-392.01] PUT e POST: maquina que nao existe, texto e maquina desativada recusados; a recusa nao mexe na OP', async () => {
      const op = await ok(ped('post', '/ops', { produto_descricao: 'TAMPA 392', maquina_id: m1 }));
      const m3 = await maq('PIN-01');
      await dbRun(db, 'UPDATE producao_maquinas SET ativo = 0 WHERE id = ?', [m3]);
      for (const v of [99999, `${m2}abc`, 'x', m3]) {
        await recusa(ped('put', `/ops/${op.id}`, { maquina_id: v, produto_descricao: 'MUDOU' }), 400, NAO_ACHOU); // eslint-disable-line no-await-in-loop
        await recusa(ped('post', '/ops', { produto_descricao: 'NOVA', maquina_id: v }), 400, NAO_ACHOU); // eslint-disable-line no-await-in-loop
      }
      const depois = await dbGet(db, 'SELECT maquina_id, produto_descricao FROM producao_ops WHERE id = ?', [op.id]);
      assert.deepStrictEqual([depois.maquina_id, depois.produto_descricao], [m1, 'TAMPA 392']);
      assert.strictEqual((await dbGet(db, "SELECT COUNT(*) n FROM producao_ops WHERE produto_descricao = 'NOVA'")).n, 0);
      // metade positiva: a POST sem maquina continua aceita
      assert.strictEqual((await ok(ped('post', '/ops', { produto_descricao: 'SEM MAQUINA 392' }))).maquina_id, null);
    });

    await test('[RN-392.01] a maquina ja gravada e desativada depois continua aceita ao salvar de novo (a tela manda o id que carregou)', async () => {
      const m4 = await maq('MON-02');
      const op = await ok(ped('post', '/ops', { produto_descricao: 'BASE 392', maquina_id: m4 }));
      await dbRun(db, 'UPDATE producao_maquinas SET ativo = 0 WHERE id = ?', [m4]);
      const r = await ok(ped('put', `/ops/${op.id}`, { maquina_id: String(m4), produto_descricao: 'BASE 392 B' }));
      assert.deepStrictEqual([r.maquina_id, r.produto_descricao], [m4, 'BASE 392 B']);
      assert.strictEqual((await ok(ped('put', `/ops/${op.id}`, { maquina_id: null }))).maquina_id, null);
    });

    await test('[RN-392.01] portao: quem nao e supervisor nao edita (403) e quem nao tem o modulo nao entra; o lider tira', async () => {
      const op = await ok(ped('post', '/ops', { produto_descricao: 'PORTAO 392', maquina_id: m1 }));
      const r = await como(COMUM, () => ped('put', `/ops/${op.id}`, { maquina_id: null }));
      assert.deepStrictEqual([r.status, r.body.acao], [403, 'gerenciar_ops']);
      assert.strictEqual((await como(SEM, () => ped('put', `/ops/${op.id}`, { maquina_id: null }))).status, 403);
      assert.strictEqual(await gravada(op.id), m1);
      assert.strictEqual((await ok(ped('put', `/ops/${op.id}`, { maquina_id: null }))).maquina_id, null);
    });
  } finally { await close(); }
  terminou = true;
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
