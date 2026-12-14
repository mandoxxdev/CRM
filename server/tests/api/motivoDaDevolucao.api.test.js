/**
 * Etapa 347 — o motivo da lista na devolucao (feature 01, D (341) 1, 4a fatia). O codigo fixo (SOBRA_PROJETO...) continua obrigatorio;
 * o motivo do cadastro e um complemento opcional (B1740).
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa347-motivo-da-lista-na-devolucao.md
 *
 * Tudo pelas rotas HTTP (o banco so monta material e confere o livro).
 *  RN-347.01 o cadastro ja aceita DEVOLUCAO (um dos 15 da rota, o tipo simples da v2); /tipos continua com 18, sem repetir
 *  RN-347.02 a lista obrigatoria marcada em DEVOLUCAO vale so para a movimentacao manual, nao para a tela de Devolucoes
 *  RN-347.03 ESTOQUE com motivo_id: a ENTRADA_DEVOLUCAO grava o id, o codigo no motivo e "Nome — observacoes"; a devolucao guarda o codigo
 *  RN-347.04 QUARENTENA (o BLOQUEIO nao leva o id), SUCATA (as duas pernas levam), RETRABALHO (leva)
 *  RN-347.05 recusas com as literais da Etapa 66, nada gravado
 *  RN-347.06 sem motivo_id, como antes
 *  RN-347.07 o Historico filtrado pelo motivo traz as pernas; Movimentacoes por motivo conta-as
 *
 * Executar: cd server && node tests/api/motivoDaDevolucao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 347, nome: 'Admin E347', role: 'admin', is_superadmin: 1, email: 'e347@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';
const URL_DEV = '/api/almoxarifado/devolucoes';

(async () => {
  console.log('\n=== Etapa 347: motivo da lista na devolucao ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  let seq = 0;
  const novoMaterial = async (qtd = 100) => {
    seq += 1;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote)
      VALUES (?, ?, 'UN', ?, 1, 0)`, [`E347-${seq}`, `Material E347 ${seq}`, qtd])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'SAIDA', quantidade: 10, justificativa: 'entrega e347' });
    return id;
  };
  const saldo = async (id) => Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_atual);
  const pernas = (id) => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? AND referencia LIKE 'DEV-%' ORDER BY id", [id]);
  const devolucoes = (id) => dbAll(db, 'SELECT * FROM devolucoes_material_almoxarifado WHERE material_id = ? ORDER BY id', [id]);
  const devolver = (body) => request(app).post(URL_DEV).send(body);

  let motDev = null; let motBloq = null; let motInativo = null;

  await test('RN-347.01 o cadastro ja aceita DEVOLUCAO (POST e PUT) e ?tipo=DEVOLUCAO lista so os ativos dele', async () => {
    const a = await request(app).post(URL_MOT).send({ nome: 'Fim de obra E347', tipos: ['DEVOLUCAO'] });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    assert.deepStrictEqual(a.body.tipos, ['DEVOLUCAO']);
    motDev = a.body;
    const b = await request(app).post(URL_MOT).send({ nome: 'Avaria E347', tipos: ['BLOQUEIO'] });
    assert.strictEqual(b.status, 201, JSON.stringify(b.body));
    motBloq = b.body;
    const i = await request(app).post(URL_MOT).send({ nome: 'Antigo E347', tipos: ['PERDA'] });
    assert.strictEqual(i.status, 201, JSON.stringify(i.body));
    const put = await request(app).put(`${URL_MOT}/${i.body.id}`).send({ tipos: ['PERDA', 'DEVOLUCAO'] });
    assert.strictEqual(put.status, 200, JSON.stringify(put.body));
    assert.deepStrictEqual(put.body.tipos, ['PERDA', 'DEVOLUCAO']);
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${i.body.id}`)).status, 200);
    motInativo = { ...put.body, ativo: 0 };
    const l = await request(app).get(URL_MOT).query({ tipo: 'DEVOLUCAO' });
    assert.strictEqual(l.status, 200, JSON.stringify(l.body));
    assert.deepStrictEqual(l.body.map((m) => m.id), [motDev.id], JSON.stringify(l.body));
  });

  await test('RN-347.01 GET /tipos sem repeticao (18; 19 desde a Etapa 352): DEVOLUCAO ja e um dos 15 da rota (o tipo simples da v2)', async () => {
    const r = await request(app).get(`${URL_MOT}/tipos`);
    assert.strictEqual(r.status, 200);
    const { TIPOS_MOVIMENTO_ROTA } = require('../../services/almoxarifado/schemas');
    assert.ok(TIPOS_MOVIMENTO_ROTA.includes('DEVOLUCAO'));
    assert.deepStrictEqual(r.body, [...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(r.body.length, 19); // Etapa 352: + AJUSTE_INVENTARIO
    assert.strictEqual(new Set(r.body).size, 19);
  });

  await test('RN-347.02 a lista obrigatoria marcada em DEVOLUCAO nao vale para a tela de Devolucoes (sem motivo_id continua 201)', async () => {
    const o = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: ['DEVOLUCAO'] });
    assert.strictEqual(o.status, 200, JSON.stringify(o.body));
    try {
      const m = await novoMaterial();
      const r = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO' });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      // A movimentacao manual de DEVOLUCAO, essa sim, continua exigindo (a regra da Etapa 342 nao mudou).
      const v2 = await request(app).post('/api/almoxarifado/movimentacoes/v2')
        .send({ material_id: m, tipo: 'DEVOLUCAO', quantidade: 1, motivo: 'texto e347' });
      assert.strictEqual(v2.status, 400, JSON.stringify(v2.body));
    } finally {
      const z = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: [] });
      assert.strictEqual(z.status, 200, JSON.stringify(z.body));
    }
  });

  const matEst = await novoMaterial();
  await test('RN-347.03 ESTOQUE com motivo_id + observacoes: id e "Nome — observacoes" no livro, o codigo no motivo e na devolucao', async () => {
    const antes = await saldo(matEst);
    const r = await devolver({ material_id: matEst, quantidade: 2, motivo: 'SOBRA_PROJETO', motivo_id: motDev.id,
      observacoes: '  sobrou da obra 12 ' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(await saldo(matEst), antes + 2);
    const [p] = await pernas(matEst);
    assert.strictEqual(p.tipo, 'ENTRADA_DEVOLUCAO');
    assert.strictEqual(p.motivo_id, motDev.id);
    assert.strictEqual(p.motivo, 'SOBRA_PROJETO');
    assert.strictEqual(p.justificativa, 'Fim de obra E347 — sobrou da obra 12');
    const [d] = await devolucoes(matEst);
    assert.strictEqual(d.motivo, 'SOBRA_PROJETO');
    assert.strictEqual(d.observacoes, '  sobrou da obra 12 ');
  });

  await test('RN-347.03 sem observacoes a justificativa e so o nome', async () => {
    const r = await devolver({ material_id: matEst, quantidade: 1, motivo: 'NAO_UTILIZADO', motivo_id: motDev.id });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const l = await pernas(matEst);
    const p = l[l.length - 1];
    assert.strictEqual(p.motivo_id, motDev.id);
    assert.strictEqual(p.motivo, 'NAO_UTILIZADO');
    assert.strictEqual(p.justificativa, 'Fim de obra E347');
  });

  await test('RN-347.04 QUARENTENA: a entrada leva o id, o BLOQUEIO da quarentena nao', async () => {
    const m = await novoMaterial();
    const r = await devolver({ material_id: m, quantidade: 3, motivo: 'DANIFICADO', destino: 'QUARENTENA', motivo_id: motDev.id });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const l = await pernas(m);
    assert.deepStrictEqual(l.map((x) => [x.tipo, x.motivo_id]), [['ENTRADA_DEVOLUCAO', motDev.id], ['BLOQUEIO', null]]);
    assert.strictEqual(l[1].motivo, 'Devolução para quarentena');
    assert.strictEqual(l[0].justificativa, 'Fim de obra E347');
  });

  await test('RN-347.04 SUCATA: a entrada e a SUCATA levam o id e o nome', async () => {
    const m = await novoMaterial();
    const antes = await saldo(m);
    const r = await devolver({ material_id: m, quantidade: 2, motivo: 'SUCATA', destino: 'SUCATA', motivo_id: motDev.id, observacoes: 'quebrou' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(await saldo(m), antes, 'a sucata da devolucao mexeu no saldo');
    const l = await pernas(m);
    assert.deepStrictEqual(l.map((x) => [x.tipo, x.motivo_id, x.motivo, x.justificativa]), [
      ['ENTRADA_DEVOLUCAO', motDev.id, 'SUCATA', 'Fim de obra E347 — quebrou'],
      ['SUCATA', motDev.id, 'SUCATA', 'Fim de obra E347 — quebrou'],
    ]);
  });

  await test('RN-347.04 RETRABALHO: a perna leva o id e a justificativa', async () => {
    const m = await novoMaterial();
    const r = await devolver({ material_id: m, quantidade: 1, motivo: 'RECUPERAVEL', destino: 'RETRABALHO', motivo_id: motDev.id });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const l = await pernas(m);
    assert.deepStrictEqual(l.map((x) => [x.tipo, x.motivo_id, x.motivo, x.justificativa]), [
      ['RETRABALHO', motDev.id, 'RECUPERAVEL', 'Fim de obra E347'],
    ]);
  });

  await test('RN-347.05 recusas com as literais da Etapa 66 e nada gravado', async () => {
    const m = await novoMaterial();
    const casos = [
      [{ motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ motivo_id: -3 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ motivo_id: motBloq.id }, `O motivo "${motBloq.nome}" não serve para movimentação do tipo DEVOLUCAO`],
      [{ motivo_id: motDev.id, motivo: undefined }, 'material_id, quantidade e motivo são obrigatórios'],
    ];
    const antes = await saldo(m);
    for (const [extra, msg] of casos) {
      const body = { material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO', ...extra };
      const r = await devolver(body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual(await saldo(m), antes, 'uma recusa mexeu no saldo');
    assert.strictEqual((await pernas(m)).length, 0, 'uma recusa gravou no livro');
    assert.strictEqual((await devolucoes(m)).length, 0, 'uma recusa gravou a devolucao');
  });

  await test('RN-347.06 sem motivo_id a devolucao e como antes (motivo_id nulo, justificativa = observacoes)', async () => {
    const m = await novoMaterial();
    const r = await devolver({ material_id: m, quantidade: 1, motivo: 'ITEM_ERRADO', observacoes: 'veio trocado' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const [p] = await pernas(m);
    assert.strictEqual(p.motivo_id, null);
    assert.strictEqual(p.motivo, 'ITEM_ERRADO');
    assert.strictEqual(p.justificativa, 'veio trocado');
  });

  await test('RN-347.07 o Historico filtrado pelo motivo traz as pernas; Movimentacoes por motivo conta-as', async () => {
    const h = await request(app).get('/api/almoxarifado/relatorios/historico-movimentacoes').query({ material_id: matEst, motivo_id: motDev.id });
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    assert.strictEqual(h.body.filter((x) => x.tipo === 'ENTRADA_DEVOLUCAO').length, 2, JSON.stringify(h.body.map((x) => [x.id, x.tipo])));
    const r = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motDev.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const porTipo = Object.fromEntries(r.body.map((x) => [x.tipo, x.lancamentos]));
    // ESTOQUE x2, QUARENTENA (so a entrada), SUCATA (entrada + sucata) = 4 entradas e 1 sucata; RETRABALHO 1.
    assert.deepStrictEqual(porTipo, { ENTRADA_DEVOLUCAO: 4, SUCATA: 1, RETRABALHO: 1 }, JSON.stringify(r.body));
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
