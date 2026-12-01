/**
 * Etapa 295 (D (294) 2, B1699) — a Fila de separacao com a regua do projeto do mesmo cliente.
 *
 * Desde a Etapa 255 a Fila diz o projeto da requisicao; sem ele, o da OS cadastrada (`lerProjetosDaFila`) — sem conferir o cliente. O
 * formulario, a criacao (Etapa 260) e o detalhe (Etapa 294) so contam o projeto da OS quando ele e do MESMO cliente da OS
 * (`projetosAux.projetoDaOsSql`). Com a OS do cliente 1 apontando um projeto do cliente 2, a Fila dizia "Projeto: <de 2>" e o filtro
 * Projeto a punha nele; o detalhe dizia "—". Agora a Fila usa a mesma regua (RN-295.01/02).
 *
 * Cuidado com teste vazio: o "sem projeto" (null) vem no mesmo cenario dos que TEM (o mesmo cliente, na mesma leitura da Fila).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md
 * Executar: cd server && node tests/api/filaProjetoMesmoCliente.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const requisitionService = require('../../services/almoxarifado/requisitionService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 295', role: 'admin', is_superadmin: 1, email: 'a295@t.com' };
const ALMOX = { id: 29501, nome: 'Almox 295', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 295: o projeto da Fila de separacao pela regua do mesmo cliente (D (294) 2) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: ADMIN });
  setUser(ADMIN);
  let seq = 0;

  await dbRun(db, 'CREATE TABLE IF NOT EXISTS projetos (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER, nome TEXT, status TEXT)');
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL,
    cliente_id INTEGER, projeto_id INTEGER, status TEXT DEFAULT 'pendente')`);
  const projeto = async (nome, cliente) => (await dbRun(db, 'INSERT INTO projetos (nome, cliente_id) VALUES (?, ?)', [nome, cliente])).lastID;
  const os = async (cliente, projetoId) => (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, cliente_id, projeto_id) VALUES (?, ?, ?)',
    [`E295-OS${++seq}`, cliente, projetoId])).lastID;
  const req = async ({ projetoId = null, osId = null } = {}) => {
    const m = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?, ?, 'UN', 10, 1)`, [`E295-M${++seq}`, `Mat 295 ${seq}`])).lastID;
    const r = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status, urgencia,
        created_at, ativo, projeto_id, os_id) VALUES (?, 1, 'Sol', 'APROVADO', 'NORMAL', ?, 1, ?, ?)`,
    [`REQ-E295-${++seq}`, `2026-09-01 10:00:${String(seq % 60).padStart(2, '0')}`, projetoId, osId])).lastID;
    await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada, quantidade_separada,
        quantidade_entregue, quantidade_atendida) VALUES (?, ?, 2, 0, 0, 0)`, [r, m]);
    return r;
  };
  const fila = async () => {
    setUser(ALMOX);
    const r = await request(app).get(`${API}/fila-separacao`);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, `fila: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const par = (lista, id) => {
    const r = lista.find((x) => x.id === id);
    assert.ok(r, `requisicao ${id} fora da fila`);
    return [r.projeto_id, r.projeto_nome];
  };

  const PONTE = await projeto('Ponte', 1);
  const DE_OUTRO = await projeto('Ampliação de outro', 2);
  const INTERNO = await projeto('Interno', null);
  const SOLTO = await projeto('Sem cliente', null);
  const APAGADO = await projeto('Apagado', 1);

  const a = await req({ osId: await os(1, PONTE) });
  const b = await req({ osId: await os(1, DE_OUTRO) });
  const c = await req({ osId: await os(null, SOLTO) });
  const d = await req({ osId: await os(1, INTERNO) });
  const osApagado = await os(1, APAGADO);
  const e = await req({ osId: osApagado });
  await dbRun(db, 'DELETE FROM projetos WHERE id = ?', [APAGADO]);
  const gravado = await req({ projetoId: DE_OUTRO, osId: await os(1, PONTE) });

  await test('[RN-295.01] pela rota: (a) OS e projeto do mesmo cliente -> o projeto; (b) projeto de outro cliente -> null; (c) os dois sem '
    + 'cliente -> o projeto; (d) OS com cliente, projeto sem -> null; (e) projeto apagado -> null', async () => {
    const lista = await fila();
    assert.deepStrictEqual(par(lista, a), [PONTE, 'Ponte'], '(a)');
    assert.deepStrictEqual(par(lista, b), [null, null], '(b) o projeto de outro cliente');
    assert.deepStrictEqual(par(lista, c), [SOLTO, 'Sem cliente'], '(c)');
    assert.deepStrictEqual(par(lista, d), [null, null], '(d)');
    assert.deepStrictEqual(par(lista, e), [null, null], '(e)');
  });

  await test('[RN-295.01] o projeto gravado na requisicao vence o da OS, sem conferir cliente (como antes e como o detalhe)', async () => {
    assert.deepStrictEqual(par(await fila(), gravado), [DE_OUTRO, 'Ampliação de outro']);
  });

  await test('[RN-295.01] pelo servico (listarFilaSeparacao): a mesma regua', async () => {
    const lista = await requisitionService.listarFilaSeparacao(db, ALMOX);
    assert.deepStrictEqual(par(lista, a), [PONTE, 'Ponte'], '(a)');
    assert.deepStrictEqual(par(lista, b), [null, null], '(b)');
  });

  await test('[RN-295.02] paridade com o detalhe da requisicao (GET /requisicoes/:id): o mesmo projeto da OS, ou nenhum', async () => {
    const lista = await fila();
    for (const [id, nome] of [[a, 'Ponte'], [b, null], [c, 'Sem cliente'], [d, null], [e, null]]) {
      const det = await request(app).get(`${API}/requisicoes/${id}`);
      assert.strictEqual(det.status, 200, JSON.stringify(det.body));
      assert.strictEqual(det.body.projeto_nome, nome, `detalhe ${id}`);
      assert.strictEqual(par(lista, id)[1], nome, `fila ${id}`);
    }
  });

  await test('[RN-295.07] a Fila continua aberta ao almoxarife (sem gate novo) e responde sem as colunas de cliente', async () => {
    await dbRun(db, 'DROP TABLE projetos');
    await dbRun(db, 'CREATE TABLE projetos (id INTEGER PRIMARY KEY, nome TEXT)'); // sem cliente_id: conta como igual (0 = 0)
    await dbRun(db, 'INSERT INTO projetos (id, nome) VALUES (?, ?), (?, ?)', [PONTE, 'Ponte', DE_OUTRO, 'Ampliação de outro']);
    const lista = await fila();
    assert.deepStrictEqual(par(lista, b), [null, null], '(b) sem cliente_id no projeto, a OS do cliente 1 nao casa (1 <> 0)');
    await dbRun(db, 'UPDATE ordens_servico SET cliente_id = NULL');
    const depois = await fila();
    assert.deepStrictEqual(par(depois, b), [DE_OUTRO, 'Ampliação de outro'], '(b) os dois sem cliente: o projeto');
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  terminou = true;
  await close();
  process.exit(failed ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
