/**
 * Etapa 351 (linha 9 do mapa do Compras, respondida pelo Andre em 14/12/2026, B1751/B146): numero de serie e numero de controle
 * (o codigo de patrimonio da etiqueta) obrigatorios na ferramenta NOVA; a antiga sem serie continua, com aviso, e se completa pelo PUT.
 *
 * Executar: cd server && node tests/api/ferramentaSerieObrigatoria.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { emprestarComTermo } = require('../helpers/termoFerramenta');
const { dbGet, dbRun, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const contar = async (db) => (await dbGet(db, 'SELECT COUNT(*) n FROM ferramentas_almoxarifado')).n;
// a antiga: cadastrada antes da regra, sem serie (o INSERT direto e o unico jeito de nascer sem ela agora)
async function antigaSemSerie(db, codigo, serie = null) {
  const r = await dbRun(db, `INSERT INTO ferramentas_almoxarifado (codigo_patrimonio, nome, numero_serie) VALUES (?, ?, ?)`,
    [codigo, `Antiga ${codigo}`, serie]);
  return r.lastID;
}

(async () => {
  await test('RN-351.01: POST sem numero_serie (ausente, null, so espacos) -> 400 literal e nada gravado; com serie -> 201', async () => {
    const { app, db, close } = await createTestApp();
    const antes = await contar(db);
    for (const extra of [{}, { numero_serie: null }, { numero_serie: '   ' }]) {
      const r = await request(app).post('/api/almoxarifado/ferramentas')
        .send({ codigo_patrimonio: 'PAT-351-A', nome: 'Paquimetro', ...extra }).expect(400);
      assert.strictEqual(r.body.error, 'Informe o número de série da ferramenta', JSON.stringify(extra));
    }
    assert.strictEqual(await contar(db), antes);
    const ok = await request(app).post('/api/almoxarifado/ferramentas')
      .send({ codigo_patrimonio: 'PAT-351-A', nome: 'Paquimetro', numero_serie: 'NS-1' }).expect(201);
    assert.ok(ok.body.id);
    await close();
  });

  await test('RN-351.02: POST com patrimonio so de espacos -> 400 literal; serie e patrimonio gravados aparados', async () => {
    const { app, db, close } = await createTestApp();
    const r = await request(app).post('/api/almoxarifado/ferramentas')
      .send({ codigo_patrimonio: '   ', nome: 'Paquimetro', numero_serie: 'NS-1' }).expect(400);
    assert.strictEqual(r.body.error, 'Informe o código de patrimônio');
    const ok = await request(app).post('/api/almoxarifado/ferramentas')
      .send({ codigo_patrimonio: '  PAT-351-B ', nome: 'Paquimetro', numero_serie: '  NS-2  ' }).expect(201);
    const l = await dbGet(db, 'SELECT codigo_patrimonio, numero_serie FROM ferramentas_almoxarifado WHERE id = ?', [ok.body.id]);
    assert.strictEqual(l.codigo_patrimonio, 'PAT-351-B');
    assert.strictEqual(l.numero_serie, 'NS-2');
    await close();
  });

  await test('RN-351.03: PUT da antiga sem serie passa sem ela (sem a chave, null, vazio); com valor completa aparado', async () => {
    const { app, db, close } = await createTestApp();
    const id = await antigaSemSerie(db, 'ANT-1');
    await request(app).put(`/api/almoxarifado/ferramentas/${id}`).send({ nome: 'Antiga revisada' }).expect(200);
    await request(app).put(`/api/almoxarifado/ferramentas/${id}`).send({ nome: 'Antiga 2', numero_serie: null }).expect(200);
    await request(app).put(`/api/almoxarifado/ferramentas/${id}`).send({ nome: 'Antiga 3', numero_serie: '  ' }).expect(200);
    let l = await dbGet(db, 'SELECT nome, numero_serie FROM ferramentas_almoxarifado WHERE id = ?', [id]);
    assert.strictEqual(l.nome, 'Antiga 3');
    assert.ok(l.numero_serie == null || l.numero_serie === '', `serie inesperada: ${l.numero_serie}`);
    await request(app).put(`/api/almoxarifado/ferramentas/${id}`).send({ numero_serie: ' NS-ANT ' }).expect(200);
    l = await dbGet(db, 'SELECT numero_serie FROM ferramentas_almoxarifado WHERE id = ?', [id]);
    assert.strictEqual(l.numero_serie, 'NS-ANT');
    await close();
  });

  await test('RN-351.04: PUT que apaga a serie gravada -> 400 literal e a serie fica; sem a chave -> 200', async () => {
    const { app, db, close } = await createTestApp();
    const c = await request(app).post('/api/almoxarifado/ferramentas')
      .send({ codigo_patrimonio: 'PAT-351-C', nome: 'Torquimetro', numero_serie: 'NS-3' }).expect(201);
    for (const v of [null, '', '   ']) {
      const r = await request(app).put(`/api/almoxarifado/ferramentas/${c.body.id}`)
        .send({ nome: 'Outro nome', numero_serie: v }).expect(400);
      assert.strictEqual(r.body.error, 'O número de série não pode ficar em branco', JSON.stringify(v));
    }
    let l = await dbGet(db, 'SELECT nome, numero_serie FROM ferramentas_almoxarifado WHERE id = ?', [c.body.id]);
    assert.strictEqual(l.numero_serie, 'NS-3');
    assert.strictEqual(l.nome, 'Torquimetro');
    await request(app).put(`/api/almoxarifado/ferramentas/${c.body.id}`).send({ nome: 'Torquimetro 2' }).expect(200);
    await request(app).put(`/api/almoxarifado/ferramentas/${c.body.id}`).send({ numero_serie: 'NS-3B' }).expect(200);
    l = await dbGet(db, 'SELECT nome, numero_serie FROM ferramentas_almoxarifado WHERE id = ?', [c.body.id]);
    assert.strictEqual(l.nome, 'Torquimetro 2');
    assert.strictEqual(l.numero_serie, 'NS-3B');
    await close();
  });

  await test('RN-351.05: PUT com patrimonio so de espacos -> 400 literal; o patrimonio fica', async () => {
    const { app, db, close } = await createTestApp();
    const id = await antigaSemSerie(db, 'ANT-5');
    const r = await request(app).put(`/api/almoxarifado/ferramentas/${id}`).send({ codigo_patrimonio: '  ' }).expect(400);
    assert.strictEqual(r.body.error, 'Informe o código de patrimônio');
    const l = await dbGet(db, 'SELECT codigo_patrimonio FROM ferramentas_almoxarifado WHERE id = ?', [id]);
    assert.strictEqual(l.codigo_patrimonio, 'ANT-5');
    await close();
  });

  await test('RN-351.06: GET ?sem_numero_serie=1 traz so as ativas sem serie (nula ou em branco); sem o parametro, todas', async () => {
    const { app, db, close } = await createTestApp();
    const nula = await antigaSemSerie(db, 'ANT-N');
    const branca = await antigaSemSerie(db, 'ANT-B', '  ');
    const com = await antigaSemSerie(db, 'ANT-C', 'NS-C');
    const inativa = await antigaSemSerie(db, 'ANT-I');
    await dbRun(db, 'UPDATE ferramentas_almoxarifado SET ativo = 0 WHERE id = ?', [inativa]);
    const filtrada = await request(app).get('/api/almoxarifado/ferramentas?sem_numero_serie=1').expect(200);
    const ids = filtrada.body.map((f) => f.id).sort((a, b) => a - b);
    assert.deepStrictEqual(ids, [nula, branca].sort((a, b) => a - b));
    const todas = await request(app).get('/api/almoxarifado/ferramentas').expect(200);
    for (const id of [nula, branca, com]) assert.ok(todas.body.some((f) => f.id === id), `faltou ${id} sem o filtro`);
    await close();
  });

  await test('RN-351.09 (integracao): nova com serie edita, empresta e fica fora do filtro; a antiga completa e sai do filtro', async () => {
    const { app, db, close } = await createTestApp();
    const nova = (await request(app).post('/api/almoxarifado/ferramentas')
      .send({ codigo_patrimonio: 'PAT-351-INT', nome: 'Furadeira', numero_serie: 'NS-INT' }).expect(201)).body.id;
    await request(app).put(`/api/almoxarifado/ferramentas/${nova}`).send({ nome: 'Furadeira de impacto' }).expect(200);
    await emprestarComTermo(app, db, nova, { colaborador_nome: 'Ana' }).expect(201);
    const antiga = await antigaSemSerie(db, 'ANT-INT');
    let filtro = (await request(app).get('/api/almoxarifado/ferramentas?sem_numero_serie=1').expect(200)).body.map((f) => f.id);
    assert.ok(!filtro.includes(nova), 'a nova com serie apareceu no filtro');
    assert.ok(filtro.includes(antiga), 'a antiga sem serie nao apareceu no filtro');
    await request(app).put(`/api/almoxarifado/ferramentas/${antiga}`).send({ numero_serie: 'NS-COMPLETA' }).expect(200);
    filtro = (await request(app).get('/api/almoxarifado/ferramentas?sem_numero_serie=1').expect(200)).body.map((f) => f.id);
    assert.ok(!filtro.includes(antiga), 'a antiga completada continuou no filtro');
    const rows = await dbAll(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [nova]);
    assert.strictEqual(rows[0].status, 'EMPRESTADA');
    await close();
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
