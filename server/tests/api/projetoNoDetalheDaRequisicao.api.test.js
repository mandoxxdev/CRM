/**
 * Etapa 294 (D (260) 2, B1698) — o detalhe da requisicao diz o projeto.
 *
 * Desde a Etapa 260 o formulario grava `projeto_id` (escolhido ou trazido da OS), mas o detalhe — `GET /api/almoxarifado/requisicoes/:id` (a
 * tela do almoxarifado) e `GET /api/requisicoes-material/:id` (a tela dos modulos) — devolvia so o id, e a tela nao mostrava nada. Agora as
 * duas devolvem `projeto_nome` e `projeto_da_os` (RN-294.05): o projeto gravado na requisicao; sem ele, o da OS cadastrada (a regua da Fila,
 * Etapa 255). `projeto_id` continua o gravado.
 *
 * Cuidado com teste vazio: o "sem projeto" (null) vem no mesmo cenario dos que TEM.
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa294-saiu-de-no-extrato-e-projeto-na-requisicao.md
 * Executar: cd server && node tests/api/projetoNoDetalheDaRequisicao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 294p', role: 'admin', is_superadmin: 1, email: 'a294p@t.com' };
const DONO = { id: 51, nome: 'Dono 294p', role: 'user', email: 'd294p@t.com', modulos: ['almoxarifado', 'comercial'] };

(async () => {
  console.log('\n=== Etapa 294: o projeto no detalhe da requisicao (D (260) 2) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  let seq = 0;
  const requisicao = async ({ projetoId = null, osId = null, osRef = null, solicitante = ADMIN } = {}) => (await dbRun(db,
    `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status, projeto_id, os_id, os_referencia)
     VALUES (?, ?, ?, 'PENDENTE', ?, ?, ?)`, [`RQ294P-${++seq}`, solicitante.id, solicitante.nome, projetoId, osId, osRef])).lastID;
  const detalhes = async (id) => {
    const a = await request(app).get(`/api/almoxarifado/requisicoes/${id}`);
    const m = await request(app).get(`/api/requisicoes-material/${id}`);
    assert.strictEqual(a.status, 200, `almoxarifado: ${JSON.stringify(a.body)}`);
    assert.strictEqual(m.status, 200, `modulos: ${JSON.stringify(m.body)}`);
    return [a.body, m.body];
  };

  await test('[RN-294.05] sem as tabelas core (projetos/ordens_servico): o detalhe abre, projeto_nome null', async () => {
    const id = await requisicao({ projetoId: 7, osRef: 'OS-X' });
    for (const d of await detalhes(id)) {
      assert.strictEqual(d.projeto_nome, null, JSON.stringify(d));
      assert.strictEqual(d.projeto_da_os, false);
      assert.strictEqual(d.projeto_id, 7, 'projeto_id continua o gravado');
    }
  });

  await dbRun(db, 'CREATE TABLE IF NOT EXISTS projetos (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER, nome TEXT, status TEXT)');
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL,
    cliente_id INTEGER, projeto_id INTEGER, status TEXT DEFAULT 'pendente')`);
  const PONTE = (await dbRun(db, "INSERT INTO projetos (nome, cliente_id) VALUES ('Ponte', 1)")).lastID;
  const GALPAO = (await dbRun(db, "INSERT INTO projetos (nome, cliente_id) VALUES ('Galpão', 1)")).lastID;
  const OS_GALPAO = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, projeto_id) VALUES ('E294-OS1', 1, ?)", [GALPAO])).lastID;

  await test('[RN-294.05] (a) projeto gravado -> o nome dele; (b) sem projeto, OS cadastrada com projeto -> o da OS, projeto_da_os; '
    + '(c) so a OS digitada -> null — nas duas rotas', async () => {
    const a = await requisicao({ projetoId: PONTE, osId: OS_GALPAO, osRef: 'E294-OS1' });
    const b = await requisicao({ osId: OS_GALPAO, osRef: 'E294-OS1' });
    const c = await requisicao({ osRef: 'OS digitada' });
    for (const d of await detalhes(a)) {
      assert.deepStrictEqual([d.projeto_nome, d.projeto_da_os, d.projeto_id], ['Ponte', false, PONTE], JSON.stringify(d));
    }
    for (const d of await detalhes(b)) {
      assert.deepStrictEqual([d.projeto_nome, d.projeto_da_os, d.projeto_id], ['Galpão', true, null], JSON.stringify(d));
    }
    for (const d of await detalhes(c)) {
      assert.deepStrictEqual([d.projeto_nome, d.projeto_da_os], [null, false], JSON.stringify(d));
    }
  });

  await test('[RN-294.05 (d), Fase 2 achado 1] OS do cliente 1 apontando projeto do cliente 2: null, como no formulario e na entrega '
    + '(a regua da 260) — a OS do mesmo cliente, na mesma rodada, diz o projeto', async () => {
    const OUTRO = (await dbRun(db, "INSERT INTO projetos (nome, cliente_id) VALUES ('Ampliação de outro', 2)")).lastID;
    const OS_X = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, projeto_id) VALUES ('E294-OS2', 1, ?)", [OUTRO])).lastID;
    const d = await requisicao({ osId: OS_X, osRef: 'E294-OS2' });
    const b = await requisicao({ osId: OS_GALPAO, osRef: 'E294-OS1' });
    for (const x of await detalhes(d)) assert.deepStrictEqual([x.projeto_nome, x.projeto_da_os], [null, false], JSON.stringify(x));
    for (const x of await detalhes(b)) assert.deepStrictEqual([x.projeto_nome, x.projeto_da_os], ['Galpão', true], JSON.stringify(x));
  });

  await test('[RN-294.05] projeto gravado que nao existe mais: projeto_nome null, projeto_da_os false; projeto_id continua', async () => {
    const id = await requisicao({ projetoId: 98765, osId: OS_GALPAO, osRef: 'E294-OS1' });
    for (const x of await detalhes(id)) {
      assert.deepStrictEqual([x.projeto_nome, x.projeto_da_os, x.projeto_id], [null, false, 98765], JSON.stringify(x));
    }
  });

  await test('[RN-294.05, Fase 5 achado 1] erro do banco ao ler o projeto: o detalhe responde 200 sem projeto, nas duas rotas', async () => {
    const id = await requisicao({ projetoId: PONTE });
    const original = db.get;
    db.get = function (sql, ...rest) {
      if (/FROM projetos WHERE id/.test(sql)) {
        const cb = rest[rest.length - 1];
        return process.nextTick(() => cb(new Error('SQLITE_BUSY simulado')));
      }
      return original.call(this, sql, ...rest);
    };
    try {
      for (const d of await detalhes(id)) {
        assert.deepStrictEqual([d.projeto_nome, d.projeto_da_os, d.projeto_id], [null, false, PONTE], JSON.stringify(d));
      }
    } finally { db.get = original; }
    const [a] = await detalhes(id);
    assert.strictEqual(a.projeto_nome, 'Ponte', 'premissa: sem o erro, o nome');
  });

  await test('[RN-294.05, Fase 5 achado 1] o helper rejeitando: as duas rotas respondem 200 sem projeto (nao ficam penduradas)', async () => {
    const requisitionService = require('../../services/almoxarifado/requisitionService');
    const id = await requisicao({ projetoId: PONTE });
    const original = requisitionService.projetoDoDetalhe;
    requisitionService.projetoDoDetalhe = () => Promise.reject(new Error('rejeitado'));
    try {
      const comPrazo = (p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('PENDURADO (5 s)')), 5000))]);
      const a = await comPrazo(request(app).get(`/api/almoxarifado/requisicoes/${id}`));
      const m = await comPrazo(request(app).get(`/api/requisicoes-material/${id}`));
      for (const r of [a, m]) {
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.deepStrictEqual([r.body.projeto_nome, r.body.projeto_da_os, r.body.id], [null, false, id]);
      }
    } finally { requisitionService.projetoDoDetalhe = original; }
  });

  await test('[RN-294.07] sem gate novo: o dono (sem perfil) le o detalhe dos modulos com o projeto; outro usuario continua 403', async () => {
    const id = await requisicao({ projetoId: PONTE, solicitante: DONO });
    setUser({ ...DONO });
    try {
      const r = await request(app).get(`/api/requisicoes-material/${id}`);
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(r.body.projeto_nome, 'Ponte');
      setUser({ id: 52, nome: 'Outro 294p', role: 'user', email: 'o294p@t.com', modulos: ['comercial'] });
      const r2 = await request(app).get(`/api/requisicoes-material/${id}`);
      assert.strictEqual(r2.status, 403, JSON.stringify(r2.body));
      assert.strictEqual(r2.body.projeto_nome, undefined);
    } finally { setUser({ ...ADMIN }); }
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
