/**
 * Etapa 323 (RN-323.01 a 03, B130) — o IPI do cadastro do material, que o pedido de compra sugere.
 *
 * Pedido do Compras (03/12/2026, item 16): "O material ganha o IPI no cadastro, e o pedido ja sugere essa aliquota, que continua
 * podendo ser trocada." O servidor ganhou: a coluna `materiais_almoxarifado.ipi_percentual` (NULL = sem IPI no cadastro), aceita
 * pelo `MaterialSchema` (0 a 100, ate 2 casas; fora disso 400 com a literal), gravada so pela porta do Compras (regra "cadastro e do
 * Compras": a porta do Almoxarifado recusa) e devolvida pela busca do pedido (`GET /api/compras/materiais`). A sugestao em si e da
 * tela (o item nasce com o IPI do material); o pedido grava o IPI que o item levar, como antes.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real).
 *
 * Executar: cd server && node tests/api/comprasIpiDoMaterial.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3230, nome: 'Admin E323', role: 'admin', is_superadmin: 1, email: 'admin323@test.com' };
const ADMIN_COMPRAS = { id: 3231, nome: 'Chefe de Compras E323', role: 'usuario', admin_modulos: ['compras'], email: 'chefe323@test.com' };
const ALMOXARIFE = { id: 3232, nome: 'Almoxarife E323', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'almox323@test.com' };

const LITERAL = 'Dados inválidos — Percentual de IPI: IPI deve estar entre 0 e 100, com até 2 casas decimais';

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });
  const as = async (u, fn) => { setUser(u); return fn(); };

  const FAM = (await dbRun(db, "INSERT INTO familias_material_almoxarifado (codigo, nome, ativo) VALUES ('IPI','Familia E323',1)")).lastID;
  let seq = 0;
  const corpo = (over = {}) => {
    seq += 1;
    return { codigo: `IPI-E323-${seq}`, nome: `Chapa E323 ${seq}`, unidade: 'PC', categoria: 'OUTROS', familia_id: FAM, ...over };
  };
  const criar = async (over) => {
    const r = await as(ADMIN_COMPRAS, () => request(app).post('/api/compras/materiais/cadastro').send(corpo(over)));
    assert.strictEqual(r.status, 201, `fixture: POST ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const ipiGravado = async (id) => (await dbGet(db, 'SELECT ipi_percentual FROM materiais_almoxarifado WHERE id = ?', [id])).ipi_percentual;

  await test('(323a) [RN-323.01] grava e le o IPI pela porta do Compras: 6,5 no POST, 3,25 no PUT, null limpa, vazio preserva, sem IPI = NULL', async () => {
    const m = await criar({ ipi_percentual: 6.5 });
    assert.strictEqual(m.ipi_percentual, 6.5, JSON.stringify(m));
    assert.strictEqual(await ipiGravado(m.id), 6.5);
    const detalhe = await as(ADMIN_COMPRAS, () => request(app).get(`/api/compras/materiais/cadastro/${m.id}`));
    assert.strictEqual(detalhe.status, 200);
    assert.strictEqual(detalhe.body.ipi_percentual, 6.5);
    let r = await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`).send({ ipi_percentual: '3.25' }));
    assert.strictEqual(r.status, 200, `PUT ${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(await ipiGravado(m.id), 3.25);
    r = await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`).send({ ipi_percentual: '' }));
    assert.strictEqual(r.status, 200);
    assert.strictEqual(await ipiGravado(m.id), 3.25, 'vazio e "ausente": preserva');
    r = await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`).send({ ipi_percentual: null }));
    assert.strictEqual(r.status, 200);
    assert.strictEqual(await ipiGravado(m.id), null, 'null limpa');
    const sem = await criar({});
    assert.strictEqual(await ipiGravado(sem.id), null);
    const zero = await criar({ ipi_percentual: 0 });
    assert.strictEqual(await ipiGravado(zero.id), 0, '0 e um IPI (isento), nao "sem IPI"');
  });

  await test('(323b) [RN-323.02] fora de 0 a 100, mais de 2 casas ou texto: 400 com a literal, nada gravado (POST e PUT)', async () => {
    const antes = (await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c;
    for (const v of [-1, 100.01, 101, 5.555, 'abc']) {
      const r = await as(ADMIN_COMPRAS, () => request(app).post('/api/compras/materiais/cadastro').send(corpo({ ipi_percentual: v })));
      assert.strictEqual(r.status, 400, `POST ${v}: ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, LITERAL, `POST ${v}`);
    }
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c, antes);
    const m = await criar({ ipi_percentual: 10 });
    const r = await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`).send({ ipi_percentual: 150 }));
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, LITERAL);
    assert.strictEqual(await ipiGravado(m.id), 10);
    // As bordas passam.
    const cem = await criar({ ipi_percentual: 100 });
    assert.strictEqual(await ipiGravado(cem.id), 100);
    const duas = await criar({ ipi_percentual: '9.75' });
    assert.strictEqual(await ipiGravado(duas.id), 9.75);
  });

  await test('(323c) [RN-323.01] a porta do Almoxarifado nao grava o IPI (cadastro e do Compras): POST 403 e PUT 403, nada muda', async () => {
    const m = await criar({ ipi_percentual: 5 });
    const antes = (await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c;
    const p = await as(ALMOXARIFE, () => request(app).post('/api/almoxarifado/materiais').send(corpo({ ipi_percentual: 5 })));
    assert.strictEqual(p.status, 403, `POST almox ${p.status} ${JSON.stringify(p.body)}`);
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS c FROM materiais_almoxarifado')).c, antes);
    const u = await as(ALMOXARIFE, () => request(app).put(`/api/almoxarifado/materiais/${m.id}`).send({ ipi_percentual: 15 }));
    assert.strictEqual(u.status, 403, `PUT almox ${u.status} ${JSON.stringify(u.body)}`);
    assert.strictEqual(await ipiGravado(m.id), 5);
    // A consulta do Almoxarifado le o campo.
    const g = await as(ALMOXARIFE, () => request(app).get(`/api/almoxarifado/materiais/${m.id}`));
    assert.strictEqual(g.status, 200);
    assert.strictEqual(g.body.ipi_percentual, 5);
  });

  await test('(323d) [RN-323.03] a busca do pedido devolve o IPI do cadastro: 6,5 no que tem, null no que nao tem', async () => {
    const com = await criar({ ipi_percentual: 6.5, nome: 'Busca IPI com E323' });
    const sem = await criar({ nome: 'Busca IPI sem E323' });
    const r = await as(ADMIN, () => request(app).get('/api/compras/materiais').query({ search: 'Busca IPI' }));
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    const porId = Object.fromEntries(r.body.map((m) => [m.id, m]));
    assert.ok(porId[com.id] && porId[sem.id], JSON.stringify(r.body));
    assert.ok('ipi_percentual' in porId[sem.id], 'a chave vem mesmo sem IPI');
    assert.strictEqual(porId[com.id].ipi_percentual, 6.5);
    assert.strictEqual(porId[sem.id].ipi_percentual, null);
  });

  await test('(323e) [RN-323.01] o formulario que leu o IPI antigo nao desfaz o IPI mudado por outra pessoa: 409 com "IPI"', async () => {
    const m = await criar({ ipi_percentual: 5 });
    await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`).send({ ipi_percentual: 10 }));
    const r = await as(ADMIN_COMPRAS, () => request(app).put(`/api/compras/materiais/cadastro/${m.id}`)
      .send({ nome: 'Renomeado E323', ipi_percentual: 5, campos_lidos: { ipi_percentual: 5 } }));
    assert.strictEqual(r.status, 409, `${r.status} ${JSON.stringify(r.body)}`);
    assert.ok(/"IPI"/.test(r.body.error), r.body.error);
    assert.strictEqual(await ipiGravado(m.id), 10);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
