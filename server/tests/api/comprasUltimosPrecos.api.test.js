/**
 * Etapa 308 (Compras) — o ultimo preco comprado de cada material, para o formulario do pedido e da cotacao.
 * RN-308.01, 02 e 07 (plano `docs/superpowers/plans/2026-12-01-compras-etapa308-ultimo-preco-no-pedido-e-na-cotacao.md`).
 *
 * `GET /api/compras/pedidos-aux/ultimos-precos?materiais=1,2&fornecedor_id=5&excluir_pedido=7` — portao do pedido
 * (`checkModulePermission('compras')`), nao o do cadastro (B111). So pedido entra (B109): cotacao e oferta.
 *
 * Executar: cd server && node tests/api/comprasUltimosPrecos.api.test.js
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
const ADMIN = { id: 308, nome: 'Admin E308', role: 'admin', is_superadmin: 1, email: 'admin308@test.com', modulos: ['compras'] };
const URL = '/api/compras/pedidos-aux/ultimos-precos';
const MAXIMO = 'No máximo 200 materiais por consulta';

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });
  const novoForn = async (razao, fantasia = null) => (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, nome_fantasia, status) VALUES (?, ?, 'ativo')", [razao, fantasia])).lastID;
  const novoMat = async (codigo, unidade = 'UN') => (await dbRun(db, `INSERT INTO materiais_almoxarifado
    (codigo, nome, unidade, quantidade_atual, ativo) VALUES (?, ?, ?, 0, 1)`, [codigo, `Material ${codigo}`, unidade])).lastID;
  const fA = await novoForn('FORN A E308 LTDA', 'FORN A');
  const fB = await novoForn('FORN B E308 LTDA', null);
  // Pedido pela ROTA real (integracao: o que a tela grava e o que a leitura acha).
  const pedido = async (fornecedor, data, itens, extra = {}) => {
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fornecedor, data_pedido: data, itens, ...extra });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const ler = (q) => request(app).get(URL).query(q);

  const m1 = await novoMat('E308-1');
  const m2 = await novoMat('E308-2', 'CX');
  const mNunca = await novoMat('E308-3');

  const p1 = await pedido(fA, '2026-11-01', [{ material_id: m1, quantidade: 1, valor_unitario: 10 }]);
  const p2 = await pedido(fB, '2026-11-05', [{ material_id: m1, quantidade: 2, valor_unitario: 11 }, { material_id: m2, quantidade: 1, valor_unitario: 40 }]);
  const p3 = await pedido(fA, '2026-11-03', [{ material_id: m1, quantidade: 3, valor_unitario: 12.5 }]);

  await test('(308a) RN-308.01 o ultimo e o pedido de data mais recente, de qualquer fornecedor, com a forma do contrato', async () => {
    const r = await ler({ materiais: `${m1},${m2},${mNunca}` });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(Object.keys(r.body).sort(), [String(m1), String(m2)].sort(), 'material nunca comprado nao aparece');
    assert.deepStrictEqual(r.body[m1].ultimo, {
      pedido_id: p2.id, numero: p2.numero, data: '2026-11-05', fornecedor_id: fB, fornecedor_nome: 'FORN B E308 LTDA',
      valor_unitario: 11, unidade: 'UN',
    });
    assert.strictEqual(r.body[m1].do_fornecedor, null, 'sem fornecedor_id, do_fornecedor e null');
    assert.strictEqual(r.body[m2].ultimo.unidade, 'CX');
    assert.strictEqual(r.body[m2].ultimo.valor_unitario, 40);
  });

  await test('(308b) RN-308.02 do_fornecedor: o ultimo do fornecedor pedido (p3, 03/11), com o nome fantasia; o geral continua o p2', async () => {
    const r = await ler({ materiais: String(m1), fornecedor_id: fA });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body[m1].do_fornecedor.pedido_id, p3.id);
    assert.strictEqual(r.body[m1].do_fornecedor.valor_unitario, 12.5);
    assert.strictEqual(r.body[m1].do_fornecedor.fornecedor_nome, 'FORN A');
    assert.strictEqual(r.body[m1].ultimo.pedido_id, p2.id);
    const semCompra = await ler({ materiais: String(m2), fornecedor_id: fA });
    assert.strictEqual(semCompra.body[m2].do_fornecedor, null, 'o fornecedor nunca vendeu m2');
    assert.strictEqual(semCompra.body[m2].ultimo.pedido_id, p2.id);
  });

  await test('(308c) RN-308.01 excluir_pedido tira o pedido em edicao (o geral e o do fornecedor)', async () => {
    const r = await ler({ materiais: String(m1), fornecedor_id: fB, excluir_pedido: p2.id });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body[m1].ultimo.pedido_id, p3.id, 'sem o p2, o mais recente e o p3');
    assert.strictEqual(r.body[m1].do_fornecedor, null, 'o B so tinha o p2');
    assert.strictEqual(r.body[m2], undefined, 'm2 so estava no p2');
  });

  await test('(308d) RN-308.01 cancelado e rejeitado (com caixa e espaco) nao contam; pendente e recebido contam', async () => {
    const m = await novoMat('E308-4');
    const velho = await pedido(fA, '2026-10-01', [{ material_id: m, quantidade: 1, valor_unitario: 7 }]);
    const canc = await pedido(fA, '2026-10-10', [{ material_id: m, quantidade: 1, valor_unitario: 70 }]);
    const rej = await pedido(fA, '2026-10-11', [{ material_id: m, quantidade: 1, valor_unitario: 71 }]);
    await dbRun(db, "UPDATE pedidos_compra SET status = ' Cancelado ' WHERE id = ?", [canc.id]);
    await dbRun(db, "UPDATE pedidos_compra SET status = 'REJEITADO' WHERE id = ?", [rej.id]);
    let r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, velho.id, JSON.stringify(r.body));
    await dbRun(db, "UPDATE pedidos_compra SET status = 'recebido' WHERE id = ?", [rej.id]);
    r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, rej.id, 'recebido conta');
  });

  await test('(308e) RN-308.01 linha sem preco (0) nao e referencia; data NULL usa a de criacao; empate de data pelo id maior', async () => {
    const m = await novoMat('E308-5');
    const comPreco = await pedido(fA, '2026-09-01', [{ material_id: m, quantidade: 1, valor_unitario: 5 }]);
    await pedido(fA, '2026-09-20', [{ material_id: m, quantidade: 1, valor_unitario: 0 }]);
    let r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, comPreco.id, 'o de preco 0 e mais novo, mas nao conta');
    const semData = await pedido(fA, '2026-09-02', [{ material_id: m, quantidade: 1, valor_unitario: 6 }]);
    await dbRun(db, "UPDATE pedidos_compra SET data_pedido = NULL, created_at = '2026-09-10 08:00:00' WHERE id = ?", [semData.id]);
    r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, semData.id, 'sem data_pedido, vale a data de criacao (10/09)');
    assert.strictEqual(r.body[m].ultimo.data, '2026-09-10');
    const mesmoDia = await pedido(fB, '2026-09-10', [{ material_id: m, quantidade: 1, valor_unitario: 8 }]);
    r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, mesmoDia.id, 'empate de data: o pedido de id maior');
  });

  await test('(308e2) Fase 2 (2)(5): data_pedido vazia ou em branco (legado) vale a data de criacao em Brasilia (-3 h)', async () => {
    const m = await novoMat('E308-6');
    const datado = await pedido(fA, '2026-08-10', [{ material_id: m, quantidade: 1, valor_unitario: 4 }]);
    const vazio = await pedido(fA, '2026-08-01', [{ material_id: m, quantidade: 1, valor_unitario: 9 }]);
    // 01:30 UTC de 15/08 = 22:30 de 14/08 em Brasilia.
    await dbRun(db, "UPDATE pedidos_compra SET data_pedido = '  ', created_at = '2026-08-15 01:30:00' WHERE id = ?", [vazio.id]);
    const r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, vazio.id, 'data em branco nao pode ir para o fim da fila');
    assert.strictEqual(r.body[m].ultimo.data, '2026-08-14', 'a data de criacao no dia de Brasilia, nao em UTC');
    assert.ok(datado.id);
  });

  await test('(308e3) Fase 2 (3): materiais repetido na query (materiais=1&materiais=2) e materiais[] tambem sao lidos', async () => {
    const r = await request(app).get(`${URL}?materiais=${m1}&materiais=${m2}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(Object.keys(r.body).sort(), [String(m1), String(m2)].sort());
    const r2 = await request(app).get(`${URL}?materiais[]=${m1}&materiais[]=${m2}`);
    assert.deepStrictEqual(Object.keys(r2.body).sort(), [String(m1), String(m2)].sort(), JSON.stringify(r2.body));
  });

  await test('(308e4) Fase 5 (2): preco gravado como TEXTO (legado: "12,50" ou vazio) nao e referencia — texto e sempre > 0 no SQLite', async () => {
    const m = await novoMat('E308-7');
    const bom = await pedido(fA, '2026-07-01', [{ material_id: m, quantidade: 1, valor_unitario: 3 }]);
    const virgula = await pedido(fA, '2026-07-10', [{ material_id: m, quantidade: 1, valor_unitario: 4 }]);
    const vazio = await pedido(fA, '2026-07-11', [{ material_id: m, quantidade: 1, valor_unitario: 5 }]);
    await dbRun(db, "UPDATE itens_pedido_compra SET valor_unitario = '12,50' WHERE pedido_id = ?", [virgula.id]);
    await dbRun(db, "UPDATE itens_pedido_compra SET valor_unitario = '' WHERE pedido_id = ?", [vazio.id]);
    const r = await ler({ materiais: String(m) });
    assert.strictEqual(r.body[m].ultimo.pedido_id, bom.id, JSON.stringify(r.body));
    assert.strictEqual(r.body[m].ultimo.valor_unitario, 3);
  });

  await test('(308f) RN-308.07 materiais ausente, vazio ou lixo -> 200 {}; ids invalidos ignorados; fornecedor/excluir invalidos = ausentes', async () => {
    for (const q of [{}, { materiais: '' }, { materiais: 'abc,-1,0,1.5' }]) {
      const r = await ler(q);
      assert.strictEqual(r.status, 200, JSON.stringify(q));
      assert.deepStrictEqual(r.body, {}, JSON.stringify(q));
    }
    const r = await ler({ materiais: `x,${m1}, ${m1}`, fornecedor_id: 'abc', excluir_pedido: '-3' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(Object.keys(r.body), [String(m1)]);
    assert.strictEqual(r.body[m1].ultimo.pedido_id, p2.id);
    assert.strictEqual(r.body[m1].do_fornecedor, null);
  });

  await test('(308g) RN-308.07 200 ids distintos passam; 201 -> 400 com a literal', async () => {
    const duzentos = Array.from({ length: 200 }, (_, i) => i + 100000);
    const ok = await ler({ materiais: [...duzentos, ...duzentos].join(',') });
    assert.strictEqual(ok.status, 200, 'repetido nao conta duas vezes');
    const r = await ler({ materiais: [...duzentos, 999999].join(',') });
    assert.strictEqual(r.status, 400);
    assert.deepStrictEqual(r.body, { error: MAXIMO });
  });

  await test('(308h) RN-308.07 sem login -> 401; so leitura (nada gravado)', async () => {
    const antes = (await request(app).get('/api/compras/pedidos')).body.length;
    setUser(null);
    const r = await ler({ materiais: String(m1) });
    assert.strictEqual(r.status, 401);
    setUser(ADMIN);
    assert.strictEqual((await request(app).get('/api/compras/pedidos')).body.length, antes);
  });

  await close();

  // RN-308.07 / B111: o portao e o do MODULO Compras (o do pedido), nao o do cadastro de material.
  const checkModulo = (modulo) => (req, res, next) => ((req.user && req.user.modulos) || []).includes(modulo)
    ? next() : res.status(403).json({ error: 'MODULO', modulo });
  const COMPRADOR = { id: 309, nome: 'Comprador E308', role: 'user', email: 'comp308@test.com', modulos: ['compras'] };
  const h = await createTestApp({ user: COMPRADOR, checkModulePermission: checkModulo });
  await test('(308i) RN-308.07 comprador comum do modulo Compras le (200); sem o modulo -> 403 do portao de compras', async () => {
    const ok = await request(h.app).get(URL).query({ materiais: '1' });
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    h.setUser({ ...COMPRADOR, modulos: ['almoxarifado'] });
    const nao = await request(h.app).get(URL).query({ materiais: '1' });
    assert.strictEqual(nao.status, 403);
    assert.deepStrictEqual(nao.body, { error: 'MODULO', modulo: 'compras' });
  });
  await h.close();

  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
