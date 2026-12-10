/**
 * Etapa 318 (RN-318.01 a 06, B125) — numero do pedido de compra so com digitos, sequencial (000001, 000002…).
 *
 * Pedido do Compras (03/12/2026, item 11): "O pedido passa a ter numero sequencial (000001, 000002…), continuando dos
 * pedidos que ja existem, sem repetir." O pedido NOVO pega `1 + MAIOR(maior numero so de digitos, quantos pedidos tem
 * numero antigo, ultimo numero ja entregue)` do contador `numeracao_sequencial` (nunca volta, nem depois de apagar); os
 * `PC-…` antigos ficam como estao e a busca os acha.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real): POST do pedido, gerar-pedido da cotacao, importacao
 * por planilha, lista com `?search=`.
 *
 * Executar: cd server && node tests/api/comprasPedidoNumeracao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 318, nome: 'Compradora E318', role: 'admin', is_superadmin: 1, email: 'compradora318@test.com' };

/** Monta um app NOVO (banco vazio) com um fornecedor e um gerador de pedido pela rota. */
async function montar() {
  const ctx = await createTestApp({ user: ADMIN });
  const { app, db } = ctx;
  const forn = (await dbRun(db, `INSERT INTO fornecedores (razao_social, cnpj, status)
    VALUES ('Fornecedor E318','31831831000118','ativo')`)).lastID;
  let seq = 0;
  async function novoMaterial() {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,'PC',0,1)`, [`MAT-E318-${seq}`, `Chapa E318 ${seq}`])).lastID;
  }
  const postPedido = async (extra = {}) => request(app).post('/api/compras/pedidos').send({
    fornecedor_id: forn, itens: [{ material_id: await novoMaterial(), quantidade: 2, valor_unitario: 3 }], ...extra,
  });
  async function novoPedido(extra) {
    const r = await postPedido(extra);
    assert.strictEqual(r.status, 201, `fixture: POST do pedido ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  }
  const legado = (numero) => dbRun(db, `INSERT INTO pedidos_compra (numero, fornecedor_id, status, data_pedido)
    VALUES (?, ?, 'pendente', '2026-11-01')`, [numero, forn]);
  const buscar = async (termo) => (await request(app).get(`/api/compras/pedidos?search=${encodeURIComponent(termo)}`)).body;
  return { ...ctx, forn, novoMaterial, postPedido, novoPedido, legado, buscar };
}

(async () => {
  const abertos = [];
  try {
    await test('(318a) [RN-318.01/02] banco sem pedido: o primeiro e 000001, o segundo 000002; o GET devolve o mesmo; numero do payload e ignorado', async () => {
      const t = await montar(); abertos.push(t);
      const p1 = await t.novoPedido({ numero: 'DIGITADO-1' });
      const p2 = await t.novoPedido();
      assert.strictEqual(p1.numero, '000001', `primeiro: ${p1.numero}`);
      assert.strictEqual(p2.numero, '000002', `segundo: ${p2.numero}`);
      const g = await request(t.app).get(`/api/compras/pedidos/${p1.id}`);
      assert.strictEqual(g.body.numero, '000001');
    });

    await test('(318b) [RN-318.03] 8 pedidos criados AO MESMO TEMPO: 8 numeros diferentes e seguidos, nenhum 500', async () => {
      const t = await montar(); abertos.push(t);
      await t.novoPedido(); // 000001
      const rs = await Promise.all(Array.from({ length: 8 }, () => t.postPedido()));
      rs.forEach((r) => assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`));
      const numeros = rs.map((r) => r.body.numero).sort();
      assert.deepStrictEqual(numeros, ['000002', '000003', '000004', '000005', '000006', '000007', '000008', '000009'],
        `numeros da corrida: ${JSON.stringify(numeros)}`);
      const banco = await dbAll(t.db, 'SELECT numero FROM pedidos_compra ORDER BY numero');
      assert.strictEqual(new Set(banco.map((b) => b.numero)).size, 9, 'numero repetido no banco');
    });

    await test('(318c) [RN-318.02/06] com pedidos antigos PC-…: a sequencia continua depois deles; a busca acha o antigo e o novo', async () => {
      const t = await montar(); abertos.push(t);
      await t.legado('PC-MIK2H7Q0AB12CD34');
      await t.legado('PC-MIK2H7Q1EF56GH78');
      await t.legado('PC-MIK2H7Q2IJ90KL12');
      const novo = await t.novoPedido();
      assert.strictEqual(novo.numero, '000004', `com 3 antigos o primeiro novo e 000004, veio ${novo.numero}`);
      const outro = await t.novoPedido();
      assert.strictEqual(outro.numero, '000005', `depois: ${outro.numero}`);
      const antigos = await dbAll(t.db, "SELECT numero FROM pedidos_compra WHERE numero LIKE 'PC-%' ORDER BY id");
      assert.deepStrictEqual(antigos.map((a) => a.numero), ['PC-MIK2H7Q0AB12CD34', 'PC-MIK2H7Q1EF56GH78', 'PC-MIK2H7Q2IJ90KL12'],
        'o numero antigo mudou');
      const achouAntigo = await t.buscar('PC-MIK2H7Q1');
      assert.deepStrictEqual(achouAntigo.map((p) => p.numero), ['PC-MIK2H7Q1EF56GH78'], JSON.stringify(achouAntigo.map((p) => p.numero)));
      const achouNovo = await t.buscar('000004');
      assert.deepStrictEqual(achouNovo.map((p) => p.numero), ['000004'], JSON.stringify(achouNovo.map((p) => p.numero)));
    });

    await test('(318d) [RN-318.02] parte do MAIOR numero so de digitos; numero curto ou com letra conta como antigo', async () => {
      const t = await montar(); abertos.push(t);
      await t.legado('000050');
      await t.legado('123'); // curto: nao e da sequencia
      await t.legado('000900A'); // 6 digitos e letra (CAST daria 900): nao e da sequencia
      const novo = await t.novoPedido();
      assert.strictEqual(novo.numero, '000051', `depois do 000050 vem 000051, veio ${novo.numero}`);
    });

    await test('(318e) [RN-318.05] gerar pedido da cotacao e importar planilha pegam o proximo numero da mesma sequencia', async () => {
      const t = await montar(); abertos.push(t);
      const p1 = await t.novoPedido();
      assert.strictEqual(p1.numero, '000001');
      const m = await t.novoMaterial();
      const c = await request(t.app).post('/api/compras/cotacoes').send({
        numero: 'COT-E318-1', fornecedor_id: t.forn, itens: [{ material_id: m, quantidade: 1, valor_unitario: 4 }],
      });
      assert.strictEqual(c.status, 201, JSON.stringify(c.body));
      const g = await request(t.app).post(`/api/compras/cotacoes/${c.body.id}/gerar-pedido`).send();
      assert.strictEqual(g.status, 201, JSON.stringify(g.body));
      assert.strictEqual(g.body.numero, '000002', `cotacao -> pedido: ${g.body.numero}`);

      await dbRun(t.db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
        VALUES ('MAT-E318-IMP','Rebite E318','PC',0,1)`);
      const imp = await request(t.app).post('/api/compras/pedidos/importar').send({ linhas: [
        { pedido: 'OC-1', cnpj: '31.831.831/0001-18', 'código': 'MAT-E318-IMP', qtd: 1, 'preço unitario': 2 },
        { pedido: 'OC-2', cnpj: '31.831.831/0001-18', 'código': 'MAT-E318-IMP', qtd: 3, 'preço unitario': 2 },
      ] });
      assert.strictEqual(imp.status, 201, JSON.stringify(imp.body));
      assert.deepStrictEqual(imp.body.pedidos.map((p) => p.numero), ['000003', '000004'], JSON.stringify(imp.body.pedidos));
    });

    await test('(318f) [RN-318.06] o documento do pedido leva o numero novo', async () => {
      const t = await montar(); abertos.push(t);
      const p = await t.novoPedido();
      const doc = await request(t.app).get(`/api/compras/pedidos/${p.id}/documento`);
      assert.strictEqual(doc.status, 200, `${doc.status}`);
      assert.ok(String(doc.text).includes('000001'), 'o documento nao mostra 000001');
    });

    await test('(318g) [RN-318.03] apagar o pedido de numero mais alto NAO devolve o numero: o proximo segue a conta', async () => {
      const t = await montar(); abertos.push(t);
      await t.novoPedido(); // 000001
      const p2 = await t.novoPedido(); // 000002
      const del = await request(t.app).delete(`/api/compras/pedidos/${p2.id}`);
      assert.strictEqual(del.status, 200, `${del.status} ${JSON.stringify(del.body)}`);
      const p3 = await t.novoPedido();
      assert.strictEqual(p3.numero, '000003', `o numero do apagado voltou: ${p3.numero}`);
    });

    await test('(318h) [RN-318.04] o pedido que falha ao gravar devolve o numero: o seguinte nao deixa buraco', async () => {
      const t = await montar(); abertos.push(t);
      await t.novoPedido(); // 000001
      await dbRun(t.db, `CREATE TRIGGER falha_e318 BEFORE INSERT ON pedidos_compra WHEN NEW.observacoes = 'FALHA E318'
        BEGIN SELECT RAISE(ABORT, 'falha forjada E318'); END`);
      const r = await t.postPedido({ observacoes: 'FALHA E318' });
      assert.ok(r.status >= 400, `a gravacao forjada devia falhar, veio ${r.status}`);
      await dbRun(t.db, 'DROP TRIGGER falha_e318');
      const p = await t.novoPedido();
      assert.strictEqual(p.numero, '000002', `depois da falha o seguinte e 000002, veio ${p.numero}`);
    });
  } finally {
    for (const t of abertos) { try { await t.close(); } catch (_) { /* ignora */ } }
  }

  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})();
