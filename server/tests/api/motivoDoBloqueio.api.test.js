/**
 * Etapa 345 — o motivo da lista no bloqueio avulso (feature 01, D (341) 1, 2a fatia).
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa345-motivo-da-lista-no-bloqueio.md
 *
 * Tudo pelas rotas HTTP (o banco so monta localizacao/material e confere o livro).
 *  RN-345.01 o cadastro aceita BLOQUEIO; ?tipo=BLOQUEIO lista; /tipos traz os 15 + ESTORNO + BLOQUEIO
 *  RN-345.02 a escolha da lista obrigatoria recusava BLOQUEIO; aceita desde a Etapa 360
 *  RN-345.03 bloqueio com motivo_id grava motivo_id, motivo "Bloqueio avulso" e "Nome — complemento"
 *  RN-345.04 recusas com as literais da Etapa 66, sem bloquear nada
 *  RN-345.05 sem motivo_id, como antes (justificativa obrigatoria, motivo_id nulo)
 *  RN-345.06 o Historico filtrado pelo motivo traz o BLOQUEIO; Movimentacoes por motivo conta-o
 *
 * Executar: cd server && node tests/api/motivoDoBloqueio.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 345, nome: 'Admin E345', role: 'admin', is_superadmin: 1, email: 'e345@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';

(async () => {
  console.log('\n=== Etapa 345: motivo da lista no bloqueio avulso ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  const loc = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', ['E345-L', 'E345-L'])).lastID;
  const matId = (await dbRun(db, `INSERT INTO materiais_almoxarifado
    (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES (?, 'Mat E345', 'UN', 0, 1, 'ACO', ?)`,
  ['E345-M', loc])).lastID;
  const ent = await request(app).post('/api/almoxarifado/movimentacoes/v2')
    .send({ material_id: matId, tipo: 'ENTRADA', quantidade: 20, localizacao_destino_id: loc, motivo: 'setup e345' });
  assert.strictEqual(ent.status, 201, JSON.stringify(ent.body));

  const bloquear = (body) => request(app).post(`/api/almoxarifado/materiais/${matId}/bloquear`).send(body);
  const bloqueado = async () => Number((await dbGet(db, 'SELECT quantidade_bloqueada FROM materiais_almoxarifado WHERE id = ?', [matId])).quantidade_bloqueada) || 0;
  const bloqueios = () => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'BLOQUEIO' ORDER BY id", [matId]);
  const ultimoBloqueio = async () => { const l = await bloqueios(); return l[l.length - 1]; };

  let motBloq = null; let motPerda = null; let motInativo = null;

  await test('RN-345.01 o cadastro aceita BLOQUEIO (POST e PUT) e ?tipo=BLOQUEIO lista so os ativos dele', async () => {
    const a = await request(app).post(URL_MOT).send({ nome: 'Avaria na prateleira E345', tipos: ['BLOQUEIO'] });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    assert.deepStrictEqual(a.body.tipos, ['BLOQUEIO']);
    motBloq = a.body;
    const p = await request(app).post(URL_MOT).send({ nome: 'Perda E345', tipos: ['PERDA'] });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    motPerda = p.body;
    const i = await request(app).post(URL_MOT).send({ nome: 'Antigo E345', tipos: ['PERDA'] });
    assert.strictEqual(i.status, 201, JSON.stringify(i.body));
    const put = await request(app).put(`${URL_MOT}/${i.body.id}`).send({ tipos: ['PERDA', 'BLOQUEIO'] });
    assert.strictEqual(put.status, 200, JSON.stringify(put.body));
    assert.deepStrictEqual(put.body.tipos, ['PERDA', 'BLOQUEIO']);
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${i.body.id}`)).status, 200);
    motInativo = { ...put.body, ativo: 0 };
    const l = await request(app).get(URL_MOT).query({ tipo: 'BLOQUEIO' });
    assert.strictEqual(l.status, 200, JSON.stringify(l.body));
    assert.deepStrictEqual(l.body.map((m) => m.id), [motBloq.id], JSON.stringify(l.body));
  });

  // Etapa 346 (B1735, RN-346.01): o DESBLOQUEIO entrou depois do BLOQUEIO — o /tipos passou a 18.
  await test('RN-345.01 GET /tipos traz os 15 da rota generica, ESTORNO, BLOQUEIO e (Etapa 346) DESBLOQUEIO', async () => {
    const r = await request(app).get(`${URL_MOT}/tipos`);
    assert.strictEqual(r.status, 200);
    const { TIPOS_MOVIMENTO_ROTA } = require('../../services/almoxarifado/schemas');
    assert.deepStrictEqual(r.body, [...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(r.body.length, 19); // Etapa 352: + AJUSTE_INVENTARIO
  });

  // Etapa 360 (B1778): a recusa de marcar BLOQUEIO foi revogada — o tipo entrou na escolha da lista obrigatoria, desligado por padrao
  // (as recusas do bloqueio marcado estao em motivoObrigatorioNosGestos.api.test.js).
  await test('RN-345.02 (Etapa 360) a escolha da lista obrigatoria aceita marcar BLOQUEIO, e desmarcar volta ao de antes', async () => {
    const r = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: ['BLOQUEIO'] });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.tipos, ['BLOQUEIO']);
    const z = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: [] });
    assert.strictEqual(z.status, 200, JSON.stringify(z.body));
  });

  await test('RN-345.03 bloqueio com motivo_id + complemento grava motivo_id, "Bloqueio avulso" e "Nome — complemento"', async () => {
    const antes = await bloqueado();
    const r = await bloquear({ quantidade: 2, motivo_id: motBloq.id, justificativa: '  caixa amassada ' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(await bloqueado(), antes + 2);
    const b = await ultimoBloqueio();
    assert.strictEqual(b.motivo_id, motBloq.id);
    assert.strictEqual(b.motivo, 'Bloqueio avulso');
    assert.strictEqual(b.justificativa, 'Avaria na prateleira E345 — caixa amassada');
  });

  await test('RN-345.03 sem complemento a justificativa e so o nome', async () => {
    const r = await bloquear({ quantidade: 1, motivo_id: motBloq.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const b = await ultimoBloqueio();
    assert.strictEqual(b.motivo_id, motBloq.id);
    assert.strictEqual(b.motivo, 'Bloqueio avulso');
    assert.strictEqual(b.justificativa, 'Avaria na prateleira E345');
  });

  await test('RN-345.04 recusas com as literais da Etapa 66 e nada bloqueado', async () => {
    const casos = [
      [{ quantidade: 1, motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ quantidade: 1, motivo_id: 0 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ quantidade: 1, motivo_id: motBloq.id, motivo: 'texto junto' }, 'Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois'],
      [{ quantidade: 1, motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ quantidade: 1, motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ quantidade: 1, motivo_id: motPerda.id }, `O motivo "${motPerda.nome}" não serve para movimentação do tipo BLOQUEIO`],
      [{ quantidade: 1, motivo_id: motBloq.id, justificativa: { a: 1 } }, 'justificativa deve ser texto'],
      [{ quantidade: 0, motivo_id: motBloq.id }, 'Quantidade é obrigatória para bloqueio e tem de ser um número maior que zero'],
    ];
    const antes = await bloqueado();
    const linhasAntes = (await bloqueios()).length;
    for (const [body, msg] of casos) {
      const r = await bloquear(body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual(await bloqueado(), antes, 'uma recusa mexeu no bloqueado');
    assert.strictEqual((await bloqueios()).length, linhasAntes, 'uma recusa gravou BLOQUEIO');
  });

  await test('RN-345.05 sem motivo_id o bloqueio e como antes (justificativa obrigatoria, motivo_id nulo)', async () => {
    const semJust = await bloquear({ quantidade: 1 });
    assert.strictEqual(semJust.status, 400, JSON.stringify(semJust.body));
    assert.strictEqual(semJust.body.error, 'Justificativa é obrigatória para bloqueio');
    const r = await bloquear({ quantidade: 1, justificativa: 'digitado e345' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const b = await ultimoBloqueio();
    assert.strictEqual(b.motivo_id, null);
    assert.strictEqual(b.motivo, 'Bloqueio avulso');
    assert.strictEqual(b.justificativa, 'digitado e345');
  });

  await test('RN-345.06 o Historico filtrado pelo motivo traz o BLOQUEIO; Movimentacoes por motivo conta-o', async () => {
    const h = await request(app).get('/api/almoxarifado/relatorios/historico-movimentacoes').query({ material_id: matId, motivo_id: motBloq.id });
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    assert.strictEqual(h.body.filter((x) => x.tipo === 'BLOQUEIO').length, 2, JSON.stringify(h.body.map((x) => [x.id, x.tipo])));
    const m = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motBloq.id });
    assert.strictEqual(m.status, 200, JSON.stringify(m.body));
    assert.strictEqual(m.body.length, 1, JSON.stringify(m.body));
    assert.strictEqual(m.body[0].tipo, 'BLOQUEIO');
    assert.strictEqual(m.body[0].tipo_nome, 'Bloqueio');
    assert.strictEqual(m.body[0].lancamentos, 2);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
