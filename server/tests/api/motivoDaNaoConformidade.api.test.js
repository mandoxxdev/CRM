/**
 * Etapa 348 — o motivo da lista na decisao da nao conformidade (feature 01, D (341) 1, 5a fatia).
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa348-motivo-da-lista-na-nao-conformidade.md
 *
 * Tudo pela rota HTTP `/decidir` (o banco so monta a inspecao reprovada e confere o livro).
 *  RN-348.01 Aceitar/Aceitar sob desvio com motivo_id grava, no DESBLOQUEIO da liberacao, motivo_id, o motivo fixo
 *            "Liberação por não conformidade" e "Nome — justificativa"; a NC guarda a justificativa como digitada
 *  RN-348.02 o estorno dessa liberacao continua recusado (a recusa casa pelo motivo fixo)
 *  RN-348.03 recusas (400, nada decidido, nada liberado): as literais da Etapa 66 e a decisao que nao libera
 *  RN-348.04 sem motivo_id, como antes (motivo_id nulo, justificativa da decisao)
 *  RN-348.05 Aceitar que nao libera (NC manual): o motivo e julgado e nada vai ao livro
 *  RN-348.06 o Historico filtrado pelo motivo traz a liberacao; Movimentacoes por motivo conta-a
 *
 * Executar: cd server && node tests/api/motivoDaNaoConformidade.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const ncService = require('../../services/almoxarifado/nonConformityService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 348, nome: 'Admin E348', role: 'admin', is_superadmin: 1, email: 'e348@test.com' };
const QUALIDADE = { id: 3481, nome: 'Qualidade E348', role: 'usuario', perfil_almoxarifado: 'QUALIDADE', email: 'q348@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';
const BASE = '/api/almoxarifado/nao-conformidades';

let seq = 0;
const uniq = (p) => `${p}-${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 348: motivo da lista na decisao da nao conformidade ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  async function novaNc({ reprovada = 3, esperada = 10 } = {}) {
    const mat = await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_bloqueada, ativo) VALUES (?,?,?,?,?,1)`,
    [uniq('E348-M'), 'Material E348', 'UN', esperada, reprovada]);
    const rec = await dbRun(db, 'INSERT INTO recebimentos_material_almoxarifado (numero, status, nota_fiscal) VALUES (?,?,?)',
      [uniq('E348-REC'), 'RECEBIDO', uniq('NF')]);
    const item = await dbRun(db, `INSERT INTO recebimentos_material_itens_almoxarifado
      (recebimento_id, material_id, quantidade_esperada, quantidade_recebida) VALUES (?,?,?,?)`, [rec.lastID, mat.lastID, esperada, esperada]);
    const insp = await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado
      (recebimento_item_id, conforme, quantidade_aprovada, quantidade_reprovada) VALUES (?,0,?,?)`, [item.lastID, esperada - reprovada, reprovada]);
    const doc = await ncService.abrirNaoConformidadeDeInspecao(db, QUALIDADE, insp.lastID);
    return { materialId: mat.lastID, inspecaoId: insp.lastID, nc: doc };
  }
  const decidir = (id, body) => request(app).post(`${BASE}/${id}/decidir`).send(body);
  const bloqueado = async (id) => Number((await dbGet(db, 'SELECT quantidade_bloqueada FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_bloqueada) || 0;
  const desbloqueios = (id) => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'DESBLOQUEIO' ORDER BY id", [id]);
  const ncDoBanco = (id) => dbGet(db, 'SELECT * FROM nao_conformidades_almoxarifado WHERE id = ?', [id]);

  const criarMotivo = async (nome, tipos) => {
    const r = await request(app).post(URL_MOT).send({ nome, tipos });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const motDesb = await criarMotivo('Laudo aprovado E348', ['DESBLOQUEIO']);
  const motBloq = await criarMotivo('Avaria E348', ['BLOQUEIO']);
  const motInativo = await criarMotivo('Antigo E348', ['DESBLOQUEIO']);
  assert.strictEqual((await request(app).delete(`${URL_MOT}/${motInativo.id}`)).status, 200);

  let liberacaoComMotivo = null;

  await test('RN-348.01 Aceitar sob desvio com motivo_id grava motivo_id, o motivo fixo e "Nome — justificativa"', async () => {
    const f = await novaNc({ reprovada: 3 });
    setUser({ ...QUALIDADE });
    const r = await decidir(f.nc.id, { decisao: 'ACEITAR_SOB_DESVIO', justificativa: '  laudo anexo  ', motivo_id: motDesb.id });
    setUser({ ...ADMIN });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.liberacao.efeito, 'LIBERADA', JSON.stringify(r.body.liberacao));
    assert.strictEqual(await bloqueado(f.materialId), 0);
    const [d] = await desbloqueios(f.materialId);
    assert.ok(d, 'a liberacao nao gravou DESBLOQUEIO');
    assert.strictEqual(d.motivo_id, motDesb.id);
    assert.strictEqual(d.motivo, 'Liberação por não conformidade');
    assert.strictEqual(d.justificativa, 'Laudo aprovado E348 — laudo anexo');
    assert.strictEqual(d.documento_vinculado, f.nc.numero);
    assert.strictEqual((await ncDoBanco(f.nc.id)).justificativa, 'laudo anexo', 'a NC tem de guardar a justificativa como digitada');
    liberacaoComMotivo = { ...f, mov: d };
  });

  await test('RN-348.01 Aceitar com motivo_id tambem grava o id', async () => {
    const f = await novaNc({ reprovada: 2 });
    const r = await decidir(f.nc.id, { decisao: 'ACEITAR', justificativa: 'conferido', motivo_id: motDesb.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const [d] = await desbloqueios(f.materialId);
    assert.strictEqual(d.motivo_id, motDesb.id);
    assert.strictEqual(d.justificativa, 'Laudo aprovado E348 — conferido');
  });

  await test('RN-348.02 o estorno da liberacao com motivo da lista continua recusado', async () => {
    const r = await request(app).post(`/api/almoxarifado/movimentacoes/${liberacaoComMotivo.mov.id}/cancelar`).send({ motivo: 'tentativa e348' });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.ok(/Liberação por não conformidade não pode ser estornada/.test(r.body.error), r.body.error);
    assert.strictEqual(await bloqueado(liberacaoComMotivo.materialId), 0);
  });

  await test('RN-348.03 recusas (400): as literais da Etapa 66 e a decisao que nao libera; nada decidido nem liberado', async () => {
    const f = await novaNc({ reprovada: 3 });
    const casos = [
      [{ decisao: 'ACEITAR', justificativa: 'x', motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ decisao: 'ACEITAR', justificativa: 'x', motivo_id: -1 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ decisao: 'ACEITAR', justificativa: 'x', motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ decisao: 'ACEITAR', justificativa: 'x', motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ decisao: 'ACEITAR', justificativa: 'x', motivo_id: motBloq.id }, `O motivo "${motBloq.nome}" não serve para movimentação do tipo DESBLOQUEIO`],
      [{ decisao: 'DEVOLVER', justificativa: 'x', motivo_id: motDesb.id }, 'O motivo da lista só vale para Aceitar ou Aceitar sob desvio'],
      [{ decisao: 'SUCATEAR', justificativa: 'x', motivo_id: motDesb.id }, 'O motivo da lista só vale para Aceitar ou Aceitar sob desvio'],
      // os obrigatorios continuam primeiro
      [{ decisao: 'ACEITAR', justificativa: '', motivo_id: 'abc' }, 'Justificativa é obrigatória para decidir a não conformidade'],
      [{ decisao: 'XX', justificativa: 'x', motivo_id: 'abc' }, 'Decisão inválida'],
    ];
    for (const [body, msg] of casos) {
      const r = await decidir(f.nc.id, body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual((await ncDoBanco(f.nc.id)).status, 'ABERTA', 'uma recusa decidiu a NC');
    assert.strictEqual(await bloqueado(f.materialId), 3, 'uma recusa liberou o material');
    assert.strictEqual((await desbloqueios(f.materialId)).length, 0, 'uma recusa gravou DESBLOQUEIO');
  });

  await test('RN-348.04 sem motivo_id a decisao e como antes (motivo_id nulo, a justificativa da decisao)', async () => {
    const f = await novaNc({ reprovada: 1 });
    const r = await decidir(f.nc.id, { decisao: 'ACEITAR', justificativa: 'sem lista e348', motivo_id: null });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const [d] = await desbloqueios(f.materialId);
    assert.strictEqual(d.motivo_id, null);
    assert.strictEqual(d.motivo, 'Liberação por não conformidade');
    assert.strictEqual(d.justificativa, 'sem lista e348');
  });

  await test('RN-348.05 Aceitar numa NC manual (nao libera): o motivo e julgado e nada vai ao livro', async () => {
    const f = await novaNc({ reprovada: 3 });
    const manual = await request(app).post(BASE).send({
      origem: 'INSPECAO', referencia_tipo: 'INSPECAO', referencia_id: f.inspecaoId, tipo: 'OUTRO', descricao: 'aberta a mao e348',
    });
    assert.strictEqual(manual.status, 201, JSON.stringify(manual.body));
    const ruim = await decidir(manual.body.id, { decisao: 'ACEITAR', justificativa: 'x', motivo_id: motBloq.id });
    assert.strictEqual(ruim.status, 400, JSON.stringify(ruim.body));
    const r = await decidir(manual.body.id, { decisao: 'ACEITAR', justificativa: 'manual e348', motivo_id: motDesb.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.liberacao.efeito, 'SEM_BLOQUEIO', JSON.stringify(r.body.liberacao));
    assert.strictEqual((await desbloqueios(f.materialId)).length, 0);
    assert.strictEqual(await bloqueado(f.materialId), 3);
  });

  await test('RN-348.06 o Historico filtrado pelo motivo traz a liberacao; Movimentacoes por motivo conta-a', async () => {
    const h = await request(app).get('/api/almoxarifado/relatorios/historico-movimentacoes')
      .query({ material_id: liberacaoComMotivo.materialId, motivo_id: motDesb.id });
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    assert.deepStrictEqual(h.body.map((x) => x.id), [liberacaoComMotivo.mov.id], JSON.stringify(h.body.map((x) => [x.id, x.tipo])));
    const m = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motDesb.id });
    assert.strictEqual(m.status, 200, JSON.stringify(m.body));
    assert.strictEqual(m.body.length, 1, JSON.stringify(m.body));
    assert.strictEqual(m.body[0].tipo, 'DESBLOQUEIO');
    assert.strictEqual(m.body[0].lancamentos, 2, JSON.stringify(m.body)); // Aceitar sob desvio + Aceitar
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
