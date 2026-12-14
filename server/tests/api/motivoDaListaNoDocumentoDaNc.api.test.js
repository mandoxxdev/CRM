/**
 * Etapa 353 (b) — o motivo da lista no documento da nao conformidade, lido do lancamento da liberacao (feature 01, D (348) 1).
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa353-motivo-da-lista-nas-devolucoes-e-na-nc.md
 *
 * Tudo pela rota HTTP (`/nao-conformidades`, `/:id`, `/:id/decidir` e o cadastro de motivos); o banco so monta a inspecao reprovada.
 *  RN-353.03 GET /nao-conformidades e GET /:id trazem motivo_da_lista_id e motivo_da_lista na NC aceita com motivo; null na aceita sem motivo,
 *            na decidida com outra decisao, na aberta e na manual aceita (sem lancamento)
 *  RN-353.02 desativado -> "Nome (desativado)"
 *
 * Executar: cd server && node tests/api/motivoDaListaNoDocumentoDaNc.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const ncService = require('../../services/almoxarifado/nonConformityService');
const stockService = require('../../services/almoxarifado/stockService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3531, nome: 'Admin E353b', role: 'admin', is_superadmin: 1, email: 'e353b@test.com' };
const QUALIDADE = { id: 3532, nome: 'Qualidade E353', role: 'usuario', perfil_almoxarifado: 'QUALIDADE', email: 'q353@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';
const BASE = '/api/almoxarifado/nao-conformidades';

let seq = 0;
const uniq = (p) => `${p}-${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 353 (b): motivo da lista no documento da nao conformidade ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  async function novaNc({ reprovada = 3, esperada = 10, materialId = null } = {}) {
    const mat = materialId
      ? (await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + ?, quantidade_bloqueada = quantidade_bloqueada + ? WHERE id = ?',
        [esperada, reprovada, materialId]), { lastID: materialId })
      : await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_bloqueada, ativo) VALUES (?,?,?,?,?,1)`,
      [uniq('E353-M'), 'Material E353', 'UN', esperada, reprovada]);
    const rec = await dbRun(db, 'INSERT INTO recebimentos_material_almoxarifado (numero, status, nota_fiscal) VALUES (?,?,?)',
      [uniq('E353-REC'), 'RECEBIDO', uniq('NF')]);
    const item = await dbRun(db, `INSERT INTO recebimentos_material_itens_almoxarifado
      (recebimento_id, material_id, quantidade_esperada, quantidade_recebida) VALUES (?,?,?,?)`, [rec.lastID, mat.lastID, esperada, esperada]);
    const insp = await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado
      (recebimento_item_id, conforme, quantidade_aprovada, quantidade_reprovada) VALUES (?,0,?,?)`, [item.lastID, esperada - reprovada, reprovada]);
    const doc = await ncService.abrirNaoConformidadeDeInspecao(db, QUALIDADE, insp.lastID);
    return { materialId: mat.lastID, inspecaoId: insp.lastID, nc: doc };
  }
  const decidir = async (id, body) => {
    const r = await request(app).post(`${BASE}/${id}/decidir`).send(body);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const daLista = async (id) => {
    const r = await request(app).get(`${BASE}?limite=500`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const itens = Array.isArray(r.body) ? r.body : r.body.itens;
    const nc = itens.find((x) => x.id === id);
    assert.ok(nc, `a NC ${id} nao veio na lista`);
    return nc;
  };
  const doGet = async (id) => {
    const r = await request(app).get(`${BASE}/${id}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const criarMotivo = async (nome, tipos = ['DESBLOQUEIO']) => {
    const r = await request(app).post(URL_MOT).send({ nome, tipos });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const motivo = await criarMotivo('Laudo aprovado E353');

  let ncComMotivo = null;

  await test('RN-353.03 NC aceita com motivo da lista: a lista e o GET /:id trazem o id e o nome', async () => {
    const f = await novaNc();
    await decidir(f.nc.id, { decisao: 'ACEITAR_SOB_DESVIO', justificativa: 'laudo anexo', motivo_id: motivo.id });
    for (const nc of [await daLista(f.nc.id), await doGet(f.nc.id)]) {
      assert.strictEqual(nc.motivo_da_lista_id, motivo.id, JSON.stringify(nc));
      assert.strictEqual(nc.motivo_da_lista, 'Laudo aprovado E353');
      assert.strictEqual(nc.justificativa, 'laudo anexo', 'a justificativa continua a da decisao');
    }
    ncComMotivo = f;
  });

  await test('RN-353.03 null: aceita sem motivo, devolvida, aberta, manual aceita — e um desbloqueio avulso do mesmo material nao conta', async () => {
    const semMotivo = await novaNc();
    await decidir(semMotivo.nc.id, { decisao: 'ACEITAR', justificativa: 'sem lista' });
    // um desbloqueio avulso com motivo da lista no mesmo material NAO e o da NC
    const avulso = await criarMotivo('Avulso E353', ['DESBLOQUEIO']);
    await stockService.registrarMovimentacao(db, ADMIN, {
      material_id: semMotivo.materialId, tipo: 'BLOQUEIO', quantidade: 1, motivo: 'Bloqueio avulso', justificativa: 'x' });
    await stockService.registrarMovimentacao(db, ADMIN, {
      material_id: semMotivo.materialId, tipo: 'DESBLOQUEIO', quantidade: 1, motivo: 'Desbloqueio avulso', justificativa: 'y' },
    { motivoIdDoCadastro: avulso.id });
    const devolvida = await novaNc();
    await decidir(devolvida.nc.id, { decisao: 'DEVOLVER', justificativa: 'volta' });
    const aberta = await novaNc();
    const base = await novaNc();
    const manual = await request(app).post(BASE).send({
      origem: 'INSPECAO', referencia_tipo: 'INSPECAO', referencia_id: base.inspecaoId, tipo: 'OUTRO', descricao: 'aberta a mao e353',
    });
    assert.strictEqual(manual.status, 201, JSON.stringify(manual.body));
    await decidir(manual.body.id, { decisao: 'ACEITAR', justificativa: 'manual', motivo_id: motivo.id });
    for (const id of [semMotivo.nc.id, devolvida.nc.id, aberta.nc.id, manual.body.id]) {
      const nc = await daLista(id);
      assert.ok('motivo_da_lista' in nc && 'motivo_da_lista_id' in nc, `a NC ${id} nao tem os campos`);
      assert.strictEqual(nc.motivo_da_lista, null, `NC ${id}: ${JSON.stringify(nc)}`);
      assert.strictEqual(nc.motivo_da_lista_id, null);
    }
  });

  await test('RN-353.03 duas NCs do mesmo material: cada documento com o seu (a com motivo e a sem)', async () => {
    const a = await novaNc();
    const b = await novaNc({ materialId: a.materialId });
    await decidir(a.nc.id, { decisao: 'ACEITAR', justificativa: 'com lista', motivo_id: motivo.id });
    await decidir(b.nc.id, { decisao: 'ACEITAR', justificativa: 'sem lista' });
    assert.strictEqual((await daLista(a.nc.id)).motivo_da_lista, 'Laudo aprovado E353');
    assert.strictEqual((await daLista(b.nc.id)).motivo_da_lista, null, 'a NC sem motivo herdou o da outra NC do mesmo material');
  });

  await test('RN-353.02 desativado: "Nome (desativado)"', async () => {
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${motivo.id}`)).status, 200);
    assert.strictEqual((await daLista(ncComMotivo.nc.id)).motivo_da_lista, 'Laudo aprovado E353 (desativado)');
    assert.strictEqual((await doGet(ncComMotivo.nc.id)).motivo_da_lista, 'Laudo aprovado E353 (desativado)');
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
