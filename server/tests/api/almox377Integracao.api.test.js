/**
 * Etapa 377 (Almoxarifado 1) — integracao cruzando os itens: a devolucao parcial de EPI e o desfazer (item 6) aparecem no livro de
 * movimentacoes filtrado por material e periodo (item 1), e somem do filtro de outro material; o periodo invertido recusa.
 *
 * Executar: cd server && node tests/api/almox377Integracao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const { wrapDatabase } = require('../../services/sqliteConcurrency');
const stockService = require('../../services/almoxarifado/stockService');
const diaLocal = require('../../services/diaLocal');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
  }
}
const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };

(async () => {
  const { app, db, setUser } = await createTestApp({ user: ADMIN });
  wrapDatabase(db);
  setUser(ADMIN);
  const criarEpi = async (codigo, nome) => {
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, categoria, quantidade_atual, ativo, ca_numero, ca_validade)
      VALUES (?, ?, 'EPIs', 0, 1, ?, '2099-01-01')`, [codigo, nome, `CA-${codigo}`])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'ENTRADA', quantidade: 10, justificativa: 'carga' });
    return id;
  };
  const hoje = diaLocal.hojeLocalISO();
  const livro = async (q) => {
    const r = await request(app).get('/api/almoxarifado/movimentacoes').query(q);
    return r;
  };

  await test('[RN-377.01 x RN-377.13] devolver 2 de 5 e desfazer: o livro filtrado pelo material e por hoje mostra as pernas e os estornos', async () => {
    const luva = await criarEpi('EPI-INT-1', 'Luva Integração 377');
    const outro = await criarEpi('EPI-INT-2', 'Óculos Integração 377');
    const col = (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES ('Colab Int', 'M-INT-1', '37799900001', 'ativo', 'Solda')")).lastID;
    const e = await request(app).post('/api/almoxarifado/epi/entregas')
      .field('colaborador_id', String(col)).field('material_id', String(luva)).field('quantidade', '5').field('confirmacao_matricula', 'M-INT-1')
      .attach('assinatura', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    const d = await request(app).post(`/api/almoxarifado/epi/entregas/${e.body.id}/devolucao`).send({ quantidade: 2 });
    assert.strictEqual(d.status, 201, JSON.stringify(d.body));
    const antes = (await livro({ busca: 'integração 377', data_inicio: hoje, data_fim: hoje })).body;
    const x = await request(app).post(`/api/almoxarifado/epi/devolucoes/${d.body.id}/desfazer`).send({ motivo: 'Registrada na entrega errada' });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));

    const r = await livro({ busca: 'luva integração', data_inicio: hoje, data_fim: hoje });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(r.body.length > 0);
    assert.ok(r.body.every((m) => m.material_id === luva), 'so a luva');
    const novos = r.body.filter((m) => !antes.some((a) => a.id === m.id));
    assert.ok(novos.length >= 2, `o desfazer gravou movimentos no livro do material: ${JSON.stringify(novos.map((m) => m.tipo))}`);
    const m = await dbGet(db, 'SELECT quantidade_atual AS f, COALESCE(quantidade_bloqueada, 0) AS b FROM materiais_almoxarifado WHERE id = ?', [luva]);
    assert.deepStrictEqual([Number(m.f), Number(m.b)], [5, 0]);

    const so = await livro({ busca: 'Óculos Integração' /* misturado com duas acentuadas de caixas diferentes so pela mesma grafia (limite B1013) */, data_inicio: hoje, data_fim: hoje });
    assert.ok(so.body.length > 0 && so.body.every((mv) => mv.material_id === outro));
    const ontem = new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10);
    assert.strictEqual((await livro({ busca: 'luva integração', data_inicio: ontem, data_fim: ontem })).body.length, 0);
  });

  await test('[RN-377.02] periodo invertido no livro: 400 com a frase da tela', async () => {
    const r = await livro({ data_inicio: '2026-12-10', data_fim: '2026-12-01' });
    assert.strictEqual(r.status, 400);
    assert.ok(/data inicial/i.test(r.body.error), r.body.error);
  });

  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
