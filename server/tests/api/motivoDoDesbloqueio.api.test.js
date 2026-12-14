/**
 * Etapa 346 — o motivo da lista no desbloqueio avulso (feature 01, D (341) 1, 3a fatia). Espelho da Etapa 345.
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa346-motivo-da-lista-no-desbloqueio.md
 *
 * Tudo pelas rotas HTTP (o banco so monta localizacao/material e confere o livro).
 *  RN-346.01 o cadastro aceita DESBLOQUEIO; ?tipo=DESBLOQUEIO lista; /tipos traz os 15 + ESTORNO + BLOQUEIO + DESBLOQUEIO
 *  RN-346.02 a escolha da lista obrigatoria recusava DESBLOQUEIO; aceita desde a Etapa 360
 *  RN-346.03 desbloqueio com motivo_id grava motivo_id, motivo "Desbloqueio avulso" e "Nome — complemento" (com e sem lote)
 *  RN-346.04 recusas com as literais da Etapa 66, sem desbloquear nada
 *  RN-346.05 sem motivo_id, como antes (justificativa obrigatoria, motivo_id nulo)
 *  RN-346.06 o Historico filtrado pelo motivo traz o DESBLOQUEIO; Movimentacoes por motivo conta-o
 *  RN-346.07 motivo cadastrado com o nome da liberacao por NC nao vira liberacao por NC: o estorno continua aceito
 *
 * Executar: cd server && node tests/api/motivoDoDesbloqueio.api.test.js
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

const ADMIN = { id: 346, nome: 'Admin E346', role: 'admin', is_superadmin: 1, email: 'e346@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';

(async () => {
  console.log('\n=== Etapa 346: motivo da lista no desbloqueio avulso ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  const loc = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', ['E346-L', 'E346-L'])).lastID;
  const novoMaterial = async (codigo, lote = 0) => (await dbRun(db, `INSERT INTO materiais_almoxarifado
    (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, controle_lote, localizacao_padrao_id) VALUES (?, ?, 'UN', 0, 1, 'ACO', ?, ?)`,
  [codigo, codigo, lote, loc])).lastID;
  const entrar = async (id, q, lote) => {
    const r = await request(app).post('/api/almoxarifado/movimentacoes/v2')
      .send({ material_id: id, tipo: 'ENTRADA', quantidade: q, localizacao_destino_id: loc, motivo: 'setup e346', ...(lote ? { lote } : {}) });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  const matId = await novoMaterial('E346-M');
  await entrar(matId, 20);
  const blq = await request(app).post(`/api/almoxarifado/materiais/${matId}/bloquear`).send({ quantidade: 15, justificativa: 'setup e346' });
  assert.strictEqual(blq.status, 200, JSON.stringify(blq.body));

  const desbloquear = (body, id = matId) => request(app).post(`/api/almoxarifado/materiais/${id}/desbloquear`).send(body);
  const bloqueado = async (id = matId) => Number((await dbGet(db, 'SELECT quantidade_bloqueada FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_bloqueada) || 0;
  const desbloqueios = (id = matId) => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'DESBLOQUEIO' ORDER BY id", [id]);
  const ultimoDesbloqueio = async (id = matId) => { const l = await desbloqueios(id); return l[l.length - 1]; };

  let motDesb = null; let motBloq = null; let motInativo = null;

  await test('RN-346.01 o cadastro aceita DESBLOQUEIO (POST e PUT) e ?tipo=DESBLOQUEIO lista so os ativos dele', async () => {
    const a = await request(app).post(URL_MOT).send({ nome: 'Avaria descartada E346', tipos: ['DESBLOQUEIO'] });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    assert.deepStrictEqual(a.body.tipos, ['DESBLOQUEIO']);
    motDesb = a.body;
    const b = await request(app).post(URL_MOT).send({ nome: 'Avaria E346', tipos: ['BLOQUEIO'] });
    assert.strictEqual(b.status, 201, JSON.stringify(b.body));
    motBloq = b.body;
    const i = await request(app).post(URL_MOT).send({ nome: 'Antigo E346', tipos: ['PERDA'] });
    assert.strictEqual(i.status, 201, JSON.stringify(i.body));
    const put = await request(app).put(`${URL_MOT}/${i.body.id}`).send({ tipos: ['PERDA', 'DESBLOQUEIO'] });
    assert.strictEqual(put.status, 200, JSON.stringify(put.body));
    assert.deepStrictEqual(put.body.tipos, ['PERDA', 'DESBLOQUEIO']);
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${i.body.id}`)).status, 200);
    motInativo = { ...put.body, ativo: 0 };
    const l = await request(app).get(URL_MOT).query({ tipo: 'DESBLOQUEIO' });
    assert.strictEqual(l.status, 200, JSON.stringify(l.body));
    assert.deepStrictEqual(l.body.map((m) => m.id), [motDesb.id], JSON.stringify(l.body));
  });

  await test('RN-346.01 GET /tipos traz os 15 da rota generica, ESTORNO, BLOQUEIO e DESBLOQUEIO por ultimo', async () => {
    const r = await request(app).get(`${URL_MOT}/tipos`);
    assert.strictEqual(r.status, 200);
    const { TIPOS_MOVIMENTO_ROTA } = require('../../services/almoxarifado/schemas');
    assert.deepStrictEqual(r.body, [...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(r.body.length, 19); // Etapa 352: + AJUSTE_INVENTARIO
  });

  // Etapa 360 (B1778): a recusa de marcar DESBLOQUEIO foi revogada — o tipo entrou na escolha da lista obrigatoria, desligado por padrao
  // (as recusas do desbloqueio marcado estao em motivoObrigatorioNosGestos.api.test.js).
  await test('RN-346.02 (Etapa 360) a escolha da lista obrigatoria aceita marcar DESBLOQUEIO, e desmarcar volta ao de antes', async () => {
    const r = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: ['DESBLOQUEIO'] });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.tipos, ['DESBLOQUEIO']);
    const z = await request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos: [] });
    assert.strictEqual(z.status, 200, JSON.stringify(z.body));
  });

  await test('RN-346.03 desbloqueio com motivo_id + complemento grava motivo_id, "Desbloqueio avulso" e "Nome — complemento"', async () => {
    const antes = await bloqueado();
    const r = await desbloquear({ quantidade: 2, motivo_id: motDesb.id, justificativa: '  conferido pelo encarregado ' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(await bloqueado(), antes - 2);
    const d = await ultimoDesbloqueio();
    assert.strictEqual(d.motivo_id, motDesb.id);
    assert.strictEqual(d.motivo, 'Desbloqueio avulso');
    assert.strictEqual(d.justificativa, 'Avaria descartada E346 — conferido pelo encarregado');
  });

  await test('RN-346.03 sem complemento a justificativa e so o nome', async () => {
    const r = await desbloquear({ quantidade: 1, motivo_id: motDesb.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const d = await ultimoDesbloqueio();
    assert.strictEqual(d.motivo_id, motDesb.id);
    assert.strictEqual(d.motivo, 'Desbloqueio avulso');
    assert.strictEqual(d.justificativa, 'Avaria descartada E346');
  });

  await test('RN-346.03 com lote_id o motivo da lista grava e o lote sai do bloqueado daquele lote', async () => {
    const m = await novoMaterial('E346-LOTE', 1);
    await entrar(m, 4, 'L1');
    const l1 = (await dbGet(db, "SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = 'L1'", [m])).id;
    const b = await request(app).post(`/api/almoxarifado/materiais/${m}/bloquear`).send({ quantidade: 3, justificativa: 'e346', lote_id: l1 });
    assert.strictEqual(b.status, 200, JSON.stringify(b.body));
    const r = await desbloquear({ quantidade: 2, motivo_id: motDesb.id, lote_id: l1 }, m);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const d = await ultimoDesbloqueio(m);
    assert.strictEqual(d.motivo_id, motDesb.id);
    assert.strictEqual(d.lote_id, l1);
    assert.strictEqual(d.justificativa, 'Avaria descartada E346');
    const porLote = await request(app).get(`/api/almoxarifado/materiais/${m}/bloqueado-por-lote`);
    assert.strictEqual(porLote.status, 200, JSON.stringify(porLote.body));
    assert.deepStrictEqual(porLote.body.lotes.map((l) => [l.codigo, Number(l.quantidade)]), [['L1', 1]]);
  });

  await test('RN-346.04 recusas com as literais da Etapa 66 e nada desbloqueado', async () => {
    const casos = [
      [{ quantidade: 1, motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ quantidade: 1, motivo_id: -3 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ quantidade: 1, motivo_id: motDesb.id, motivo: 'texto junto' }, 'Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois'],
      [{ quantidade: 1, motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ quantidade: 1, motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ quantidade: 1, motivo_id: motBloq.id }, `O motivo "${motBloq.nome}" não serve para movimentação do tipo DESBLOQUEIO`],
      [{ quantidade: 1, motivo_id: motDesb.id, justificativa: 7 }, 'justificativa deve ser texto'],
      [{ quantidade: 0, motivo_id: motDesb.id }, 'Quantidade é obrigatória para desbloqueio e tem de ser um número maior que zero'],
    ];
    const antes = await bloqueado();
    const linhasAntes = (await desbloqueios()).length;
    for (const [body, msg] of casos) {
      const r = await desbloquear(body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual(await bloqueado(), antes, 'uma recusa mexeu no bloqueado');
    assert.strictEqual((await desbloqueios()).length, linhasAntes, 'uma recusa gravou DESBLOQUEIO');
  });

  await test('RN-346.05 sem motivo_id o desbloqueio e como antes (justificativa obrigatoria, motivo_id nulo)', async () => {
    const semJust = await desbloquear({ quantidade: 1 });
    assert.strictEqual(semJust.status, 400, JSON.stringify(semJust.body));
    assert.strictEqual(semJust.body.error, 'Justificativa é obrigatória para desbloqueio');
    const r = await desbloquear({ quantidade: 1, justificativa: 'digitado e346' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const d = await ultimoDesbloqueio();
    assert.strictEqual(d.motivo_id, null);
    assert.strictEqual(d.motivo, 'Desbloqueio avulso');
    assert.strictEqual(d.justificativa, 'digitado e346');
  });

  await test('RN-346.06 o Historico filtrado pelo motivo traz o DESBLOQUEIO; Movimentacoes por motivo conta-o', async () => {
    const h = await request(app).get('/api/almoxarifado/relatorios/historico-movimentacoes').query({ material_id: matId, motivo_id: motDesb.id });
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    assert.strictEqual(h.body.filter((x) => x.tipo === 'DESBLOQUEIO').length, 2, JSON.stringify(h.body.map((x) => [x.id, x.tipo])));
    const m = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motDesb.id });
    assert.strictEqual(m.status, 200, JSON.stringify(m.body));
    assert.strictEqual(m.body.length, 1, JSON.stringify(m.body));
    assert.strictEqual(m.body[0].tipo, 'DESBLOQUEIO');
    assert.strictEqual(m.body[0].tipo_nome, 'Desbloqueio');
    assert.strictEqual(m.body[0].lancamentos, 3, JSON.stringify(m.body)); // dois do material sem lote + um do material com lote
  });

  await test('RN-346.07 motivo com o nome da liberacao por NC grava "Desbloqueio avulso" e o estorno continua aceito', async () => {
    const c = await request(app).post(URL_MOT).send({ nome: 'Liberação por não conformidade', tipos: ['DESBLOQUEIO'] });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const r = await desbloquear({ quantidade: 1, motivo_id: c.body.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const d = await ultimoDesbloqueio();
    // O estorno primeiro: e a consequencia que o usuario ve (a recusa da liberacao por NC casa pelo `motivo`).
    const antes = await bloqueado();
    const e = await request(app).post(`/api/almoxarifado/movimentacoes/${d.id}/cancelar`).send({ motivo: 'lancado errado e346' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.strictEqual(await bloqueado(), antes + 1, 'o estorno do desbloqueio nao voltou o bloqueado');
    assert.strictEqual(d.motivo_id, c.body.id);
    assert.strictEqual(d.motivo, 'Desbloqueio avulso');
    assert.strictEqual(d.justificativa, 'Liberação por não conformidade');
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
