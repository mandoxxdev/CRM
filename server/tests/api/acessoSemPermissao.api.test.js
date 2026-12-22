/**
 * Etapa 379 (RN-379.01/02, B1904) — usuario sem nenhuma permissao nao entra em modulo nenhum, e quem ja existia e dependia da regra
 * antiga ganha o Comercial explicito UMA vez.
 *
 * Parte 1: a migracao com banco em memoria (quem ganha, quem nao ganha, rodar de novo, usuario criado depois, banco novo).
 * Parte 2: a regua da tela no servidor (`temModuloComoATela`) sem linha nenhuma.
 * Parte 3: o servidor de verdade (index.js) subindo sobre um banco "antigo" — a fiacao da migracao no boot e o usuario novo criado pela
 * rota de usuarios sem modulo nenhum.
 *
 * Executar: cd server && node tests/api/acessoSemPermissao.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sqlite3 = require('sqlite3');
const bcrypt = require('bcryptjs');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); }
}
const run = (db, sql, p = []) => new Promise((ok, ko) => db.run(sql, p, function feito(e) { return e ? ko(e) : ok(this); }));
const all = (db, sql, p = []) => new Promise((ok, ko) => db.all(sql, p, (e, r) => (e ? ko(e) : ok(r))));

// DDL de producao (index.js) das tabelas que a migracao le; usuarios SEM is_superadmin (banco antigo) de proposito.
async function bancoComTabelas(arquivo = ':memory:', { comSuper = true } = {}) {
  const db = new sqlite3.Database(arquivo);
  await run(db, `CREATE TABLE usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, email TEXT UNIQUE NOT NULL, senha TEXT NOT NULL,
    cargo TEXT, role TEXT DEFAULT 'usuario', ativo INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  if (comSuper) await run(db, 'ALTER TABLE usuarios ADD COLUMN is_superadmin INTEGER DEFAULT 0');
  await run(db, `CREATE TABLE permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT NOT NULL,
    acao TEXT NOT NULL, permissao INTEGER DEFAULT 0, restricao_cliente_id INTEGER, restricao_regiao TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  await run(db, `CREATE TABLE grupos_permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL UNIQUE, descricao TEXT, ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  await run(db, `CREATE TABLE usuarios_grupos (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, grupo_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP, UNIQUE(usuario_id, grupo_id))`);
  return db;
}

(async () => {
  console.log('\n═══ Etapa 379: usuario sem permissao nenhuma ═══\n');
  const { migrarQuemDependiaDoComercialSemPermissao, MIGRACAO } = require('../../services/acessoSemPermissao');
  const { temModuloComoATela } = require('../../services/portaoDasPropostas');
  const comercialDe = async (db) => (await all(db, "SELECT usuario_id FROM permissoes WHERE modulo = 'comercial' AND grupo_id IS NULL ORDER BY usuario_id"))
    .map((r) => r.usuario_id);

  // 1 sem nada · 2 direta de compras · 3 role admin sem nada · 4 super sem nada · 5 grupo ATIVO sem linha · 6 grupo ativo com almoxarifado
  // 7 so em grupo INATIVO (com linha) · 8 direta com permissao 0 · 9 inativo sem nada
  const db = await bancoComTabelas();
  const u = [[1, 'usuario', 0], [2, 'usuario', 0], [3, 'admin', 0], [4, 'usuario', 1], [5, 'usuario', 0], [6, 'usuario', 0], [7, 'usuario', 0],
    [8, 'usuario', 0], [9, 'usuario', 0]];
  for (const [id, role, sup] of u) {
    await run(db, 'INSERT INTO usuarios (id, nome, email, senha, role, is_superadmin, ativo) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, `U${id}`, `u${id}@t`, 'x', role, sup, id === 9 ? 0 : 1]);
  }
  await run(db, "INSERT INTO grupos_permissoes (id, nome, ativo) VALUES (10, 'Vazio', 1), (11, 'Almox', 1), (12, 'Inativo', 0)");
  await run(db, 'INSERT INTO usuarios_grupos (usuario_id, grupo_id) VALUES (5, 10), (6, 11), (7, 12)');
  await run(db, "INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (2, NULL, 'compras', 'visualizar', 1), (8, NULL, 'comercial', 'visualizar', 0)");
  await run(db, "INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (NULL, 11, 'almoxarifado', 'visualizar', 1), (NULL, 12, 'compras', 'visualizar', 1)");

  await test('[RN-379.02] a migracao grava o Comercial a quem nao tinha linha nenhuma (1, 5, 7, 9) — nunca a admin, super, quem ja tem linha', async () => {
    const r = await migrarQuemDependiaDoComercialSemPermissao(db);
    assert.deepStrictEqual(r, { aplicada: true, concedidos: [1, 5, 7, 9] });
    assert.deepStrictEqual(await comercialDe(db), [1, 5, 7, 8, 9], 'o 8 continua so com a linha de permissao 0 dele');
    const linha = (await all(db, 'SELECT usuario_id, grupo_id, modulo, acao, permissao FROM permissoes WHERE usuario_id = 1'));
    assert.deepStrictEqual(linha, [{ usuario_id: 1, grupo_id: null, modulo: 'comercial', acao: 'visualizar', permissao: 1 }]);
    assert.deepStrictEqual((await all(db, 'SELECT permissao FROM permissoes WHERE usuario_id = 8')), [{ permissao: 0 }]);
  });

  await test('[RN-379.02] rodar de novo nao faz nada — e o usuario criado DEPOIS nao ganha o Comercial', async () => {
    const antes = (await all(db, 'SELECT COUNT(*) n FROM permissoes'))[0].n;
    await run(db, "INSERT INTO usuarios (id, nome, email, senha, role) VALUES (20, 'Novo', 'novo@t', 'x', 'usuario')");
    assert.deepStrictEqual(await migrarQuemDependiaDoComercialSemPermissao(db), { aplicada: false, concedidos: [] });
    assert.strictEqual((await all(db, 'SELECT COUNT(*) n FROM permissoes'))[0].n, antes);
    assert.deepStrictEqual(await all(db, 'SELECT * FROM permissoes WHERE usuario_id = 20'), []);
    assert.deepStrictEqual(await all(db, 'SELECT id FROM schema_migrations_nucleo'), [{ id: MIGRACAO }]);
  });

  await test('[RN-379.02] banco sem a coluna de super (antigo) e banco novo sem usuario: marca e nao quebra', async () => {
    const velho = await bancoComTabelas(':memory:', { comSuper: false });
    await run(velho, "INSERT INTO usuarios (id, nome, email, senha, role) VALUES (1, 'A', 'a@t', 'x', 'usuario'), (2, 'B', 'b@t', 'x', 'admin')");
    assert.deepStrictEqual(await migrarQuemDependiaDoComercialSemPermissao(velho), { aplicada: true, concedidos: [1] });
    velho.close();
    const novo = await bancoComTabelas();
    assert.deepStrictEqual(await migrarQuemDependiaDoComercialSemPermissao(novo), { aplicada: true, concedidos: [] });
    await run(novo, "INSERT INTO usuarios (id, nome, email, senha, role) VALUES (1, 'Depois', 'd@t', 'x', 'usuario')");
    assert.deepStrictEqual(await migrarQuemDependiaDoComercialSemPermissao(novo), { aplicada: false, concedidos: [] });
    assert.deepStrictEqual(await comercialDe(novo), []);
    novo.close();
  });

  await test('[RN-379.01] a regua da tela no servidor: sem linha nenhuma, nenhum modulo; administrador e super continuam entrando', () => {
    const comum = { id: 7, role: 'usuario' };
    for (const m of ['comercial', 'frota', 'compras', 'operacional']) assert.strictEqual(temModuloComoATela(comum, [], [m]), false, m);
    assert.strictEqual(temModuloComoATela(comum, [], ['comercial', 'frota']), false);
    assert.strictEqual(temModuloComoATela({ id: 1, role: 'admin' }, [], ['comercial']), true);
    assert.strictEqual(temModuloComoATela({ id: 1, role: 'usuario', is_superadmin: 1 }, [], ['frota']), true);
    assert.strictEqual(temModuloComoATela(comum, [{ modulo: 'comercial', permissao: 1 }], ['comercial']), true, 'a metade positiva');
  });
  db.close();

  // ── Parte 3: o index.js de verdade sobre um banco "antigo" ──
  const { subirIndex } = require('../helpers/indexReal');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-379-'));
  const antigo = await bancoComTabelas(path.join(pasta, 'database.sqlite'));
  const SENHA = 'Antiga!379';
  await run(antigo, 'INSERT INTO usuarios (id, nome, email, senha, role) VALUES (50, ?, ?, ?, ?), (51, ?, ?, ?, ?)',
    ['ANTIGO', 'antigo379@t.com', bcrypt.hashSync(SENHA, 10), 'usuario', 'SO COMPRAS', 'compras379@t.com', bcrypt.hashSync(SENHA, 10), 'usuario']);
  await run(antigo, "INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (51, NULL, 'compras', 'visualizar', 1)");
  await new Promise((ok) => antigo.close(ok));

  let S = null;
  try {
    S = await subirIndex({ CRM_DATA_DIR: pasta });
    const entra = async (email) => { const r = await S.entrar(email, SENHA); assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r.body.token; };
    const comercial = async (token) => (await S.pedir('GET', '/api/comercial/ordens-servico', { token })).status;

    await test('[RN-379.02] pelo servidor de verdade: o usuario antigo sem permissao continua no Comercial (a migracao rodou no boot)', async () => {
      assert.strictEqual(await comercial(await entra('antigo379@t.com')), 200);
      const linhas = await new Promise((ok, ko) => { const d = new sqlite3.Database(path.join(pasta, 'database.sqlite')); d.all('SELECT usuario_id, modulo FROM permissoes WHERE usuario_id IN (50, 51) ORDER BY usuario_id', (e, r) => { d.close(); return e ? ko(e) : ok(r); }); });
      assert.deepStrictEqual(linhas, [{ usuario_id: 50, modulo: 'comercial' }, { usuario_id: 51, modulo: 'compras' }]);
      assert.ok(/Comercial explicito para 1 usuario/.test(S.log()), 'o boot registra quantos ganharam');
    });

    await test('[RN-379.01] pelo servidor de verdade: quem tem so Compras nao entra no Comercial; o usuario criado agora, sem modulo, tambem nao', async () => {
      assert.strictEqual(await comercial(await entra('compras379@t.com')), 403);
      const c = await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: 'NOVO 379', email: 'novo379@t.com', senha: SENHA, cargo: 'X', role: 'usuario' } });
      assert.strictEqual(c.status, 200, JSON.stringify(c.body));
      const t = await entra('novo379@t.com');
      assert.strictEqual(await comercial(t), 403);
      assert.strictEqual((await S.pedir('GET', '/api/operacional/horas-extras', { token: t })).status, 403);
      assert.strictEqual(await comercial(S.token), 200, 'o administrador continua entrando');
    });
  } finally {
    if (S) await S.parar();
    for (let i = 0; i < 10; i += 1) { try { fs.rmSync(pasta, { recursive: true, force: true }); break; } catch (_) { await new Promise((r) => setTimeout(r, 300)); } }
  }

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
