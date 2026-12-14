/**
 * Etapa 353 (a) — o motivo da lista na lista de devolucoes, lido do lancamento (feature 01, D (347) 1).
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa353-motivo-da-lista-nas-devolucoes-e-na-nc.md
 *
 * Tudo pela rota HTTP (`POST/GET /devolucoes` e o cadastro de motivos).
 *  RN-353.01 cada linha de GET /devolucoes traz motivo_da_lista_id e motivo_da_lista (nome do cadastro) — ESTOQUE, QUARENTENA (pela entrada),
 *            SUCATA e RETRABALHO; sem motivo da lista, os dois null
 *  RN-353.02 desativado -> "Nome (desativado)"; renomeado -> o nome novo
 *
 * Executar: cd server && node tests/api/motivoDaListaNasDevolucoes.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3530, nome: 'Admin E353', role: 'admin', is_superadmin: 1, email: 'e353@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';
const URL_DEV = '/api/almoxarifado/devolucoes';

(async () => {
  console.log('\n=== Etapa 353 (a): motivo da lista na lista de devolucoes ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  let seq = 0;
  const novoMaterial = async () => {
    seq += 1;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote)
      VALUES (?, ?, 'UN', 100, 1, 0)`, [`E353-${seq}`, `Material E353 ${seq}`])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'SAIDA', quantidade: 10, justificativa: 'entrega e353' });
    return id;
  };
  const devolver = async (body) => {
    const r = await request(app).post(URL_DEV).send(body);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const linhaDa = async (materialId) => {
    const r = await request(app).get(`${URL_DEV}?material_id=${materialId}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.length, 1, JSON.stringify(r.body));
    return r.body[0];
  };
  const criarMotivo = async (nome) => {
    const r = await request(app).post(URL_MOT).send({ nome, tipos: ['DEVOLUCAO'] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const motivo = await criarMotivo('Fim de obra E353');

  await test('RN-353.01 ESTOQUE, QUARENTENA, SUCATA e RETRABALHO com motivo da lista trazem o id e o nome', async () => {
    for (const destino of ['ESTOQUE', 'QUARENTENA', 'SUCATA', 'RETRABALHO']) {
      const m = await novoMaterial();
      await devolver({ material_id: m, quantidade: 2, motivo: 'SOBRA_PROJETO', destino, motivo_id: motivo.id, observacoes: `obs ${destino}` });
      const l = await linhaDa(m);
      assert.strictEqual(l.motivo_da_lista_id, motivo.id, `${destino}: ${JSON.stringify(l)}`);
      assert.strictEqual(l.motivo_da_lista, 'Fim de obra E353', `${destino}: ${JSON.stringify(l)}`);
      assert.strictEqual(l.motivo, 'SOBRA_PROJETO', 'o codigo de sempre continua');
    }
  });

  await test('RN-353.01 sem motivo da lista (e a devolucao antiga) traz os dois null', async () => {
    const m = await novoMaterial();
    await devolver({ material_id: m, quantidade: 1, motivo: 'NAO_UTILIZADO' });
    const l = await linhaDa(m);
    assert.ok('motivo_da_lista' in l && 'motivo_da_lista_id' in l, `a linha nao tem os campos: ${JSON.stringify(l)}`);
    assert.strictEqual(l.motivo_da_lista_id, null);
    assert.strictEqual(l.motivo_da_lista, null);
    // a lista inteira (sem filtro) tambem traz o campo em cada linha
    const todas = await request(app).get(URL_DEV);
    assert.ok(todas.body.length >= 5);
    assert.ok(todas.body.every((d) => 'motivo_da_lista' in d));
    assert.strictEqual(todas.body.filter((d) => d.motivo_da_lista === 'Fim de obra E353').length, 4);
  });

  await test('RN-353.01 duas devolucoes do mesmo material: cada linha com o seu (a com motivo e a sem)', async () => {
    const m = await novoMaterial();
    const com = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO', motivo_id: motivo.id });
    const sem = await devolver({ material_id: m, quantidade: 1, motivo: 'NAO_UTILIZADO' });
    const r = await request(app).get(`${URL_DEV}?material_id=${m}`);
    const porId = new Map(r.body.map((d) => [d.id, d]));
    assert.strictEqual(porId.get(com.id).motivo_da_lista, 'Fim de obra E353', JSON.stringify(r.body));
    assert.strictEqual(porId.get(sem.id).motivo_da_lista, null, `a devolucao sem motivo herdou o da outra: ${JSON.stringify(r.body)}`);
  });

  await test('RN-353.02 renomeado mostra o nome novo; desativado ganha "(desativado)"', async () => {
    const outro = await criarMotivo('Sobra de corte E353');
    const m = await novoMaterial();
    await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO', motivo_id: outro.id });
    assert.strictEqual((await request(app).put(`${URL_MOT}/${outro.id}`).send({ nome: 'Retalho E353' })).status, 200);
    assert.strictEqual((await linhaDa(m)).motivo_da_lista, 'Retalho E353');
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${outro.id}`)).status, 200);
    assert.strictEqual((await linhaDa(m)).motivo_da_lista, 'Retalho E353 (desativado)');
    assert.strictEqual((await linhaDa(m)).motivo_da_lista_id, outro.id);
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
