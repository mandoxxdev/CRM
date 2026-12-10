/**
 * Etapa 214 (Compras) — RN-214.01/02: o historico de precos cotados e comprados do material, por fornecedor.
 * Cenarios pela rota, com a porta do cadastro do Compras real (`portaCompras.leitura`).
 *
 * Executar: cd server && node tests/api/historicoDePrecos.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const SUPER = { id: 1, nome: 'Super', role: 'usuario', is_superadmin: 1, email: 'super@test.com' };
const ADMIN_COMPRAS = { id: 3, nome: 'Chefe de Compras', role: 'usuario', admin_modulos: ['compras'], email: 'chefe@test.com' };
const ALMOXARIFE = { id: 4, nome: 'Almoxarife', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'almox@test.com' };

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: SUPER });
  const fornecedor = async (razao, fantasia = null) => (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, nome_fantasia, status) VALUES (?, ?, 'ativo')", [razao, fantasia])).lastID;
  const material = async (codigo) => (await dbRun(db,
    "INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES (?, 'Chapa E214', 'KG', 0, 1)", [codigo])).lastID;
  const url = (m) => `/api/compras/materiais/cadastro/${m}/historico-precos`;
  let seq = 0;
  const cotar = async (f, m, preco, extra = {}) => {
    const r = await request(app).post('/api/compras/cotacoes').send({ numero: `COT-E214-${++seq}`, fornecedor_id: f, itens: [{ material_id: m, quantidade: 2, valor_unitario: preco }], ...extra });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const pedir = async (f, m, preco, extra = {}) => {
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: f, itens: [{ material_id: m, quantidade: 3, valor_unitario: preco }], ...extra });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };

  const FA = await fornecedor('Aços Alfa Ltda', 'Alfa');
  const FB = await fornecedor('Beta Metais SA');

  await test('[RN-214.01 integracao] cotar -> gerar pedido: o historico tem o preco cotado e o comprado, mais recente primeiro', async () => {
    const M = await material('GMP-214-1');
    const c = await cotar(FA, M, 45.9, { data_cotacao: '2026-11-01' });
    const g = await request(app).post(`/api/compras/cotacoes/${c.id}/gerar-pedido`).send();
    assert.strictEqual(g.status, 201, JSON.stringify(g.body));
    await cotar(FB, M, 50, { data_cotacao: '2026-10-20' });
    const r = await request(app).get(url(M));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.map((l) => [l.origem, l.fornecedor_nome, l.valor_unitario]),
      [['pedido', 'Alfa', 45.9], ['cotacao', 'Alfa', 45.9], ['cotacao', 'Beta Metais SA', 50]]);
    const p = r.body[0];
    assert.deepStrictEqual([p.documento_id, p.numero, p.quantidade, p.unidade, p.fornecedor_id], [g.body.id, g.body.numero, 2, 'KG', FA]);
    assert.strictEqual(r.body[2].data, '2026-10-20');
  });

  await test('[RN-214.02] fora: cotacao cancelada, pedido cancelado e rejeitado; dentro: cotacao rejeitada (com o status)', async () => {
    const M = await material('GMP-214-2');
    const cc = await cotar(FA, M, 10);
    await dbRun(db, "UPDATE cotacoes SET status = 'cancelado' WHERE id = ?", [cc.id]);
    await cotar(FB, M, 11, { status: 'rejeitado' });
    const p1 = await pedir(FA, M, 12);
    const p2 = await pedir(FA, M, 13);
    const p3 = await pedir(FB, M, 14);
    await dbRun(db, "UPDATE pedidos_compra SET status = 'cancelado' WHERE id = ?", [p1.id]);
    await dbRun(db, "UPDATE pedidos_compra SET status = 'rejeitado' WHERE id = ?", [p2.id]);
    const r = await request(app).get(url(M));
    assert.strictEqual(r.status, 200);
    const vistos = r.body.map((l) => [l.origem, l.valor_unitario, l.status]).sort((a, b) => a[1] - b[1]);
    assert.deepStrictEqual(vistos, [['cotacao', 11, 'rejeitado'], ['pedido', 14, p3.status]]);
  });

  await test('[RN-214.01] so as linhas DESTE material; material sem preco -> []; inexistente -> 404', async () => {
    const M = await material('GMP-214-3');
    const OUTRO = await material('GMP-214-4');
    await pedir(FA, OUTRO, 99);
    let r = await request(app).get(url(M));
    assert.deepStrictEqual([r.status, r.body], [200, []]);
    r = await request(app).get(url(999999));
    assert.deepStrictEqual([r.status, r.body.error], [404, 'Material não encontrado']);
  });

  await test('[RN-214.01] porta: admin do Compras le; almoxarife -> 403', async () => {
    const M = await material('GMP-214-5');
    await pedir(FA, M, 7);
    setUser(ADMIN_COMPRAS);
    let r = await request(app).get(url(M));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.length, 1);
    setUser(ALMOXARIFE);
    r = await request(app).get(url(M));
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
    setUser(SUPER);
  });

  // ── Etapa 309 (G19) — a data do documento com a regua do ultimo preco (RN-309.01), preco ilegivel fora (RN-309.02), status sem caixa ──
  await test('[RN-309.01 integracao] pedido e cotacao com data em branco/NULL usam a criacao no dia de Brasilia e ficam no lugar certo', async () => {
    const M = await material('GMP-309-1');
    const novo = await pedir(FA, M, 30, { data_pedido: '2026-11-25' });
    const branco = await pedir(FB, M, 20);
    const cotNula = await cotar(FA, M, 15);
    const cotVazia = await cotar(FB, M, 18);
    const velho = await pedir(FA, M, 10, { data_pedido: '2026-11-10' });
    // Legado: o formulario antigo mandava '' (ou espacos); created_at e UTC — 01:30 UTC de 20/11 e 22:30 de 19/11 em Brasilia.
    await dbRun(db, "UPDATE pedidos_compra SET data_pedido = '  ', created_at = '2026-11-20 01:30:00' WHERE id = ?", [branco.id]);
    await dbRun(db, "UPDATE cotacoes SET data_cotacao = NULL, created_at = '2026-11-15 02:59:00' WHERE id = ?", [cotNula.id]);
    await dbRun(db, "UPDATE cotacoes SET data_cotacao = '', created_at = '2026-11-12 12:00:00' WHERE id = ?", [cotVazia.id]);
    const r = await request(app).get(url(M));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.map((l) => [l.origem, l.documento_id, l.data]), [
      ['pedido', novo.id, '2026-11-25'],
      ['pedido', branco.id, '2026-11-19'],
      ['cotacao', cotNula.id, '2026-11-14'],
      ['cotacao', cotVazia.id, '2026-11-12'],
      ['pedido', velho.id, '2026-11-10'],
    ]);
  });

  await test('[RN-309.01] data com horario gravado sai so com o dia (10 caracteres), e o desempate continua pedido antes de cotacao', async () => {
    const M = await material('GMP-309-2');
    const p = await pedir(FA, M, 40);
    const c = await cotar(FA, M, 41);
    await dbRun(db, "UPDATE pedidos_compra SET data_pedido = '2026-11-05 14:00:00' WHERE id = ?", [p.id]);
    await dbRun(db, "UPDATE cotacoes SET data_cotacao = '2026-11-05' WHERE id = ?", [c.id]);
    const r = await request(app).get(url(M));
    assert.deepStrictEqual(r.body.map((l) => [l.origem, l.data]), [['pedido', '2026-11-05'], ['cotacao', '2026-11-05']]);
  });

  await test('[RN-309.02] preco gravado como texto que nao e numero fica fora (pedido e cotacao); NULL e zero continuam', async () => {
    const M = await material('GMP-309-3');
    const pv = await pedir(FA, M, 50);
    const pz = await pedir(FA, M, 51);
    const pn = await pedir(FA, M, 52);
    const cv = await cotar(FA, M, 53);
    const bom = await cotar(FB, M, 54);
    await dbRun(db, "UPDATE itens_pedido_compra SET valor_unitario = '12,50' WHERE pedido_id = ?", [pv.id]);
    await dbRun(db, "UPDATE itens_pedido_compra SET valor_unitario = 0 WHERE pedido_id = ?", [pz.id]);
    await dbRun(db, 'UPDATE itens_pedido_compra SET valor_unitario = NULL WHERE pedido_id = ?', [pn.id]);
    await dbRun(db, "UPDATE itens_cotacao SET valor_unitario = '' WHERE cotacao_id = ?", [cv.id]);
    const r = await request(app).get(url(M));
    assert.strictEqual(r.status, 200);
    const vistos = r.body.map((l) => `${l.origem}:${l.documento_id}:${l.valor_unitario}`).sort();
    assert.deepStrictEqual(vistos, [`cotacao:${bom.id}:54`, `pedido:${pn.id}:null`, `pedido:${pz.id}:0`].sort());
  });

  await test('[RN-309.03] status com caixa ou espaco: cotacao "Cancelado" e pedidos " rejeitado "/"CANCELADO" fora; "Rejeitado" de cotacao entra', async () => {
    const M = await material('GMP-309-4');
    const c1 = await cotar(FA, M, 60);
    const c2 = await cotar(FA, M, 61);
    const p1 = await pedir(FA, M, 62);
    const p2 = await pedir(FA, M, 63);
    const p3 = await pedir(FA, M, 64);
    await dbRun(db, "UPDATE cotacoes SET status = 'Cancelado' WHERE id = ?", [c1.id]);
    await dbRun(db, "UPDATE cotacoes SET status = 'Rejeitado' WHERE id = ?", [c2.id]);
    await dbRun(db, "UPDATE pedidos_compra SET status = ' rejeitado ' WHERE id = ?", [p1.id]);
    await dbRun(db, "UPDATE pedidos_compra SET status = 'CANCELADO' WHERE id = ?", [p2.id]);
    const r = await request(app).get(url(M));
    assert.deepStrictEqual(r.body.map((l) => `${l.origem}:${l.documento_id}`).sort(), [`cotacao:${c2.id}`, `pedido:${p3.id}`].sort());
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
