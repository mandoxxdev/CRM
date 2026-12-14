/**
 * Etapa 344 — o motivo da lista no estorno (feature 01, D (341) 1, 1a fatia).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa344-motivo-da-lista-no-estorno.md
 *
 * Tudo pelas rotas HTTP (o banco so monta localizacao/material e confere o livro).
 *  RN-344.01 o cadastro aceita ESTORNO; ?tipo=ESTORNO lista; /tipos traz os 15 + ESTORNO
 *  RN-344.02 a escolha da lista obrigatoria recusava ESTORNO; aceita desde a Etapa 360
 *  RN-344.03 estorno com motivo_id grava motivo_id e o texto "Nome — complemento"
 *  RN-344.04 recusas com as literais da Etapa 66, sem estornar nada
 *  RN-344.05 sem motivo_id, como antes
 *  RN-344.06 o Historico filtrado pelo motivo traz o ESTORNO; Movimentacoes por motivo nao
 *
 * Executar: cd server && node tests/api/motivoDoEstorno.api.test.js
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

const ADMIN = { id: 344, nome: 'Admin E344', role: 'admin', is_superadmin: 1, email: 'e344@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';

(async () => {
  console.log('\n=== Etapa 344: motivo da lista no estorno ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  const loc = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', ['E344-L', 'E344-L'])).lastID;
  const matId = (await dbRun(db, `INSERT INTO materiais_almoxarifado
    (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES (?, 'Mat E344', 'UN', 0, 1, 'ACO', ?)`,
  ['E344-M', loc])).lastID;

  const entrada = async (q = 1) => {
    const r = await request(app).post('/api/almoxarifado/movimentacoes/v2')
      .send({ material_id: matId, tipo: 'ENTRADA', quantidade: q, localizacao_destino_id: loc, motivo: 'setup e344' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };
  const cancelar = (id, body) => request(app).post(`/api/almoxarifado/movimentacoes/${id}/cancelar`).send(body);
  const saldo = async () => Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [matId])).quantidade_atual);
  const linha = (id) => dbGet(db, 'SELECT * FROM movimentacoes_almoxarifado WHERE id = ?', [id]);
  const estornoDe = (id) => dbGet(db, 'SELECT * FROM movimentacoes_almoxarifado WHERE documento_vinculado = ? AND tipo = ?', [`ESTORNO-${id}`, 'ESTORNO']);

  let motEstorno = null; let motPerda = null; let motInativo = null;

  await test('RN-344.01 o cadastro aceita ESTORNO (POST e PUT) e ?tipo=ESTORNO lista so os ativos dele', async () => {
    const a = await request(app).post(URL_MOT).send({ nome: 'Lancado em duplicidade E344', tipos: ['ESTORNO'] });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    assert.deepStrictEqual(a.body.tipos, ['ESTORNO']);
    motEstorno = a.body;
    const p = await request(app).post(URL_MOT).send({ nome: 'Avaria E344', tipos: ['PERDA'] });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    motPerda = p.body;
    const i = await request(app).post(URL_MOT).send({ nome: 'Antigo E344', tipos: ['PERDA'] });
    assert.strictEqual(i.status, 201, JSON.stringify(i.body));
    const put = await request(app).put(`${URL_MOT}/${i.body.id}`).send({ tipos: ['PERDA', 'ESTORNO'] });
    assert.strictEqual(put.status, 200, JSON.stringify(put.body));
    assert.deepStrictEqual(put.body.tipos, ['PERDA', 'ESTORNO']);
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${i.body.id}`)).status, 200);
    motInativo = { ...put.body, ativo: 0 };
    const l = await request(app).get(URL_MOT).query({ tipo: 'ESTORNO' });
    assert.strictEqual(l.status, 200, JSON.stringify(l.body));
    assert.deepStrictEqual(l.body.map((m) => m.id), [motEstorno.id], JSON.stringify(l.body));
  });

  // Etapa 345 (B1731, RN-345.01): o BLOQUEIO entrou depois do ESTORNO — o /tipos passou a 17. Etapa 346 (B1735): o DESBLOQUEIO depois dele — 18.
  await test('RN-344.01 GET /tipos traz os 15 da rota generica, ESTORNO, (Etapa 345) BLOQUEIO e (Etapa 346) DESBLOQUEIO', async () => {
    const r = await request(app).get(`${URL_MOT}/tipos`);
    assert.strictEqual(r.status, 200);
    const { TIPOS_MOVIMENTO_ROTA } = require('../../services/almoxarifado/schemas');
    assert.deepStrictEqual(r.body, [...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(r.body.length, 19); // Etapa 352: + AJUSTE_INVENTARIO
  });

  // Etapa 360 (B1778): a recusa de marcar ESTORNO foi revogada — o tipo entrou na escolha da lista obrigatoria, desligado por padrao
  // (as recusas do estorno marcado estao em motivoObrigatorioNosGestos.api.test.js).
  await test('RN-344.02 (Etapa 360) a escolha da lista obrigatoria aceita marcar ESTORNO, e desmarcar volta ao de antes', async () => {
    const r = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: ['ESTORNO'] });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.tipos, ['ESTORNO']);
    const z = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: [] });
    assert.strictEqual(z.status, 200, JSON.stringify(z.body));
  });

  await test('RN-344.03 estorno com motivo_id + complemento grava motivo_id e "Nome — complemento"', async () => {
    const id = await entrada(3);
    const antes = await saldo();
    const r = await cancelar(id, { motivo_id: motEstorno.id, justificativa: '  nota 123 lancada duas vezes ' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(await saldo(), antes - 3);
    const orig = await linha(id);
    assert.strictEqual(orig.cancelado, 1);
    assert.strictEqual(orig.cancelamento_motivo, 'Lancado em duplicidade E344 — nota 123 lancada duas vezes');
    const est = await estornoDe(id);
    assert.ok(est, 'sem linha ESTORNO');
    assert.strictEqual(est.motivo_id, motEstorno.id);
    assert.strictEqual(est.justificativa, 'Lancado em duplicidade E344 — nota 123 lancada duas vezes');
  });

  await test('RN-344.03 sem complemento o texto e so o nome', async () => {
    const id = await entrada(1);
    const r = await cancelar(id, { motivo_id: motEstorno.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const est = await estornoDe(id);
    assert.strictEqual(est.motivo_id, motEstorno.id);
    assert.strictEqual(est.justificativa, 'Lancado em duplicidade E344');
    assert.strictEqual((await linha(id)).cancelamento_motivo, 'Lancado em duplicidade E344');
  });

  await test('RN-344.04 recusas com as literais da Etapa 66 e nada estornado', async () => {
    const id = await entrada(2);
    const casos = [
      [{ motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ motivo_id: 0 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ motivo_id: motEstorno.id, motivo: 'texto junto' }, 'Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois'],
      [{ motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ motivo_id: motPerda.id }, `O motivo "${motPerda.nome}" não serve para movimentação do tipo ESTORNO`],
      [{ motivo_id: motEstorno.id, justificativa: { a: 1 } }, 'justificativa deve ser texto'],
      [{}, 'Dados inválidos — motivo: motivo é obrigatório'],
      [{ motivo: '' }, 'Dados inválidos — motivo: motivo é obrigatório'],
    ];
    const antes = await saldo();
    for (const [body, msg] of casos) {
      const r = await cancelar(id, body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual(await saldo(), antes, 'uma recusa mexeu no saldo');
    assert.strictEqual((await linha(id)).cancelado, 0, 'uma recusa estornou');
    assert.ok(!(await estornoDe(id)), 'uma recusa gravou ESTORNO');
  });

  await test('RN-344.05 sem motivo_id o estorno e como antes (texto, motivo_id nulo)', async () => {
    const id = await entrada(1);
    const r = await cancelar(id, { motivo: 'digitado e344' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const est = await estornoDe(id);
    assert.strictEqual(est.motivo_id, null);
    assert.strictEqual(est.justificativa, 'digitado e344');
  });

  await test('RN-344.06 o Historico filtrado pelo motivo traz o ESTORNO; Movimentacoes por motivo nao', async () => {
    const h = await request(app).get('/api/almoxarifado/relatorios/historico-movimentacoes').query({ material_id: matId, motivo_id: motEstorno.id });
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    assert.strictEqual(h.body.filter((x) => x.tipo === 'ESTORNO').length, 2, JSON.stringify(h.body.map((x) => [x.id, x.tipo])));
    const m = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motEstorno.id });
    assert.strictEqual(m.status, 200, JSON.stringify(m.body));
    assert.deepStrictEqual(m.body, [], JSON.stringify(m.body));
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
