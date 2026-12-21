/**
 * Etapa 377 (Almoxarifado 1, item 4; D (270) 3; RN-377.08; B1867) — a Fila de separacao diz de onde a caixa foi separada, prateleira a
 * prateleira com a quantidade de cada (`separado_de`). Ate aqui a linha da fila so trazia a primeira (`origem_separacao_codigo`); o detalhe
 * ja tinha as outras (`partes_separacao`, Etapa 270). O "a entregar" e o entregavel nao mudam (Etapas 365 a 371).
 *
 * Executar: cd server && node tests/api/filaSeparadoDeDuasPrateleiras.api.test.js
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
const ADMIN = { id: 1, nome: 'Admin', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
let seq = 0;

(async () => {
  console.log('\n=== Etapa 377: a fila mostra as duas prateleiras da caixa ===\n');
  const { app, db } = await createTestApp({ user: ADMIN });
  const loc = async (nome) => {
    const c = `E377-${nome}-${++seq}`;
    return { id: (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, nome])).lastID, codigo: c };
  };
  const material = async () => {
    const c = `E377F-M${++seq}`;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES (?, ?, 'UN', 0, 1)`, [c, c])).lastID;
  };
  const entrar = async (m, destino, q) => {
    const r = await request(app).post('/api/almoxarifado/movimentacoes/v2').send({ material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'e377', localizacao_destino_id: destino });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  const req = async (m, q) => {
    const r = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status) VALUES (?, 1, 'Sol', 'APROVADO')`,
      [`REQ-E377F-${++seq}`])).lastID;
    const item = (await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada, quantidade_separada,
      quantidade_entregue, quantidade_atendida) VALUES (?,?,?,0,0,0)`, [r, m, q])).lastID;
    return { id: r, item };
  };
  const separar = async (reqId, itens) => {
    const r = await request(app).put(`/api/almoxarifado/requisicoes/${reqId}/separacao`).send({ itens_separados: itens });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  };
  const linhaDaFila = async (reqId, itemId) => {
    const r = await request(app).get('/api/almoxarifado/fila-separacao');
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const req = (r.body.requisicoes || r.body).find((x) => x.id === reqId);
    assert.ok(req, `a requisicao ${reqId} nao esta na fila`);
    return req.itens.find((i) => i.item_id === itemId);
  };

  await test('[RN-377.08] separada de A (3) e depois de B (2): a fila diz as duas, com a quantidade de cada; o a entregar continua 5', async () => {
    const A = await loc('A'); const B = await loc('B'); const m = await material();
    await entrar(m, A.id, 5); await entrar(m, B.id, 5);
    const r = await req(m, 8);
    await separar(r.id, [{ item_id: r.item, quantidade_separada: 3, localizacao_origem_id: A.id }]);
    await separar(r.id, [{ item_id: r.item, quantidade_separada: 2, localizacao_origem_id: B.id }]);
    const l = await linhaDaFila(r.id, r.item);
    assert.deepStrictEqual(l.separado_de, [{ codigo: A.codigo, lote_codigo: null, quantidade: 3 }, { codigo: B.codigo, lote_codigo: null, quantidade: 2 }]);
    assert.strictEqual(l.origem_separacao_codigo, A.codigo, 'o campo de antes continua');
    assert.strictEqual(l.a_entregar, 5);
  });

  await test('[RN-377.08] uma prateleira so: uma linha; nada separado: lista vazia', async () => {
    const A = await loc('A'); const m = await material();
    await entrar(m, A.id, 5);
    const r = await req(m, 4);
    assert.deepStrictEqual((await linhaDaFila(r.id, r.item)).separado_de, []);
    await separar(r.id, [{ item_id: r.item, quantidade_separada: 2, localizacao_origem_id: A.id }]);
    assert.deepStrictEqual((await linhaDaFila(r.id, r.item)).separado_de, [{ codigo: A.codigo, lote_codigo: null, quantidade: 2 }]);
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
