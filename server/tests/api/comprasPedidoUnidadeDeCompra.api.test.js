/**
 * Etapa 330 (RN-PC.19; RN-330.01 a 06, B134) — a unidade de compra do item (kg, pç, m), o preco nessa unidade e o peso total (kg).
 *
 * Resposta do Compras (12/12/2026, pergunta 1): ha fornecedor que cobra por peca, mas o peso tem de ser informado mesmo assim; ha peca
 * comprada por metro que tambem tem kg. O item guarda a unidade de compra, a quantidade e o preco nela, e o peso total sempre.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real).
 *
 * Executar: cd server && node tests/api/comprasPedidoUnidadeDeCompra.api.test.js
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

// Literais escritas aqui, e nao importadas: importar afirmaria "o servico concorda consigo mesmo".
const semPeso = (codigos) => `Itens sem peso: ${codigos} — informe o peso total (kg) de cada item.`;
// Continuacao 3 (Etapa 381, B1917): as frases do 330c dizem o campo como a tela ("unidade_compra deve ser ..." citava a coluna); escritas no teste

const SUPER = { id: 3300, nome: 'Super E330', role: 'admin', is_superadmin: 1, email: 'super330@test.com' };

(async () => {
  console.log('\n═══ Etapa 330 — unidade de compra e peso total do item do pedido ═══\n');
  const { app, db, close } = await createTestApp({ user: SUPER });

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E330','44555666000330','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial(unidade = 'PC') {
    seq += 1;
    const codigo = `E330-M${seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, peso_unitario)
      VALUES (?,?,?,0,1,1.5)`, [codigo, `Material E330 ${seq}`, unidade])).lastID;
    return { id, codigo };
  }
  const post = (corpo) => request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, ...corpo });
  const put = (id, corpo) => request(app).put(`/api/compras/pedidos/${id}`).send({ fornecedor_id: forn, ...corpo });
  const contarPedidos = async () => (await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_compra')).n;
  const linhas = (id) => dbAll(db, `SELECT material_id, unidade, unidade_compra, quantidade, valor_unitario, peso_total, peso_unitario
    FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY item_numero`, [id]);
  const historico = async (id) => (await request(app).get(`/api/compras/pedidos/${id}/historico`)).body;
  const frases = (linha) => linha.mudancas.map((m) => `${m.campo}: ${m.de === null ? '∅' : m.de} → ${m.para === null ? '∅' : m.para}`);

  console.log('RN-330.01 — pç e m exigem o peso total, com a literal que nomeia os itens');
  await test('(330a) [RN-330.01] POST com pç e m sem peso -> 400 com os dois codigos; nada gravado', async () => {
    const a = await novoMaterial();
    const b = await novoMaterial('M');
    const c = await novoMaterial('KG');
    const antes = await contarPedidos();
    const r = await post({ itens: [
      { material_id: a.id, quantidade: 3, valor_unitario: 10, unidade_compra: 'pc' },
      { material_id: c.id, quantidade: 7, valor_unitario: 2, unidade_compra: 'kg' },
      { material_id: b.id, quantidade: 6, valor_unitario: 4, unidade_compra: 'm', peso_total: '' },
    ] });
    assert.strictEqual(r.status, 400, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, semPeso(`${a.codigo}, ${b.codigo}`));
    assert.strictEqual(await contarPedidos(), antes, 'gravou o pedido recusado');
  });

  await test('(330b) [RN-330.01] o mesmo material sem peso em duas linhas aparece uma vez', async () => {
    const a = await novoMaterial();
    const r = await post({ itens: [
      { material_id: a.id, quantidade: 1, unidade_compra: 'pç' },
      { material_id: a.id, quantidade: 2, unidade_compra: 'PC' },
    ] });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, semPeso(a.codigo));
  });

  await test('(330c) [contrato] unidade fora da lista e peso zero -> 400 do Zod com a literal', async () => {
    const a = await novoMaterial();
    let r = await post({ itens: [{ material_id: a.id, quantidade: 1, unidade_compra: 'cx', peso_total: 2 }] });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, 'Dados inválidos — Unidade de compra (item 1): a unidade de compra deve ser kg, pç ou m');
    r = await post({ itens: [{ material_id: a.id, quantidade: 1, unidade_compra: 'pc', peso_total: 0 }] });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, 'Dados inválidos — Peso total (item 1): o peso total deve ser maior que zero');
  });

  console.log('\nRN-330.02/04 — kg: peso = quantidade; o GET devolve unidade de compra e peso; total = quantidade x preco');
  let pedido;
  let mPc; let mKg; let mM;
  await test('(330d) [RN-330.02][RN-330.04] POST pç (com peso), kg (peso do corpo ignorado) e m -> 201, gravado e devolvido', async () => {
    mPc = await novoMaterial('UN');
    mKg = await novoMaterial('KG');
    mM = await novoMaterial('M');
    const r = await post({ status: 'aprovado', itens: [
      { material_id: mPc.id, quantidade: 4, valor_unitario: 12.5, unidade_compra: 'pç', peso_total: 9.2 },
      { material_id: mKg.id, quantidade: 35.5, valor_unitario: 8, unidade_compra: 'kg', peso_total: 999 },
      { material_id: mM.id, quantidade: 6, valor_unitario: 3, unidade_compra: 'm', peso_total: 4.8 },
    ] });
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    pedido = r.body;
    const gravadas = await linhas(pedido.id);
    assert.deepStrictEqual(gravadas.map((l) => [l.unidade_compra, l.peso_total]), [['pc', 9.2], ['kg', 35.5], ['m', 4.8]]);
    // A unidade do estoque (a que o recebimento le) nao muda.
    assert.deepStrictEqual(gravadas.map((l) => l.unidade), ['UN', 'KG', 'M']);
    assert.deepStrictEqual(r.body.itens.map((i) => [i.unidade_compra, i.peso_total]), [['pc', 9.2], ['kg', 35.5], ['m', 4.8]]);
    assert.deepStrictEqual(r.body.itens.map((i) => i.valor_linha), [50, 284, 18]);
    assert.strictEqual(r.body.totais.total_produtos, 352);
  });

  console.log('\nRN-330.03 — item sem unidade de compra e o regime antigo (peso opcional)');
  let antigo;
  await test('(330e) [RN-330.03] POST sem unidade_compra e sem peso -> 201 (cotacao, importacao, pedido antigo)', async () => {
    const a = await novoMaterial();
    const r = await post({ itens: [{ material_id: a.id, quantidade: 2, valor_unitario: 5 }] });
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    const [l] = await linhas(r.body.id);
    assert.strictEqual(l.unidade_compra, null);
    assert.strictEqual(l.peso_total, null);
    assert.strictEqual(l.peso_unitario, 1.5, 'o peso unitario continua nascendo do material');
    antigo = { id: r.body.id, m: a };
  });

  await test('(330f) [RN-330.03] PUT do pedido antigo: linha antiga sem peso passa; linha nova em pç sem peso recusa; com peso passa', async () => {
    const novo = await novoMaterial();
    const linhaAntiga = { material_id: antigo.m.id, quantidade: 2, valor_unitario: 5 };
    let r = await put(antigo.id, { itens: [linhaAntiga] });
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    r = await put(antigo.id, { itens: [linhaAntiga, { material_id: novo.id, quantidade: 1, valor_unitario: 3, unidade_compra: 'pc' }] });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, semPeso(novo.codigo));
    assert.strictEqual((await linhas(antigo.id)).length, 1, 'o PUT recusado mexeu nas linhas');
    r = await put(antigo.id, { itens: [linhaAntiga, { material_id: novo.id, quantidade: 1, valor_unitario: 3, unidade_compra: 'pc', peso_total: 0.4 }] });
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.deepStrictEqual((await linhas(antigo.id)).map((l) => [l.unidade_compra, l.peso_total]), [[null, null], ['pc', 0.4]]);
  });

  console.log('\nRN-330.05/06 — historico e reaprovacao');
  await test('(330g) [RN-330.05][RN-330.06] PUT do aprovado trocando pç -> kg volta para aprovacao (quantidade) e o historico diz unidade e peso', async () => {
    const r = await put(pedido.id, { status: 'aprovado', itens: [
      { material_id: mPc.id, quantidade: 4, valor_unitario: 12.5, unidade_compra: 'kg' },
      { material_id: mKg.id, quantidade: 35.5, valor_unitario: 8, unidade_compra: 'kg' },
      { material_id: mM.id, quantidade: 6, valor_unitario: 3, unidade_compra: 'm', peso_total: 4.8 },
    ] });
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.voltou_para_aprovacao, true, 'trocar a unidade de compra nao fez o pedido voltar');
    const volta = await dbGet(db, `SELECT dados_novos FROM auditoria_log_almoxarifado
      WHERE entidade = 'pedido_compra' AND entidade_id = ? AND acao = 'PEDIDO_VOLTOU_PARA_APROVACAO'`, [pedido.id]);
    assert.ok(volta && JSON.parse(volta.dados_novos).motivo === 'Voltou para aprovação: mudou a quantidade de um item.', volta && volta.dados_novos);
    const h = await historico(pedido.id);
    const edicao = h.find((x) => x.acao === 'EDICAO');
    assert.deepStrictEqual(frases(edicao).filter((f) => f.startsWith(`Item ${mPc.codigo}`)), [
      `Item ${mPc.codigo} — unidade de compra: pç → kg`,
      `Item ${mPc.codigo} — peso total (kg): 9,200 → 4,000`,
    ]);
  });

  await test('(330h) [RN-330.06] o aprovado salvo com a mesma unidade e outro peso NAO volta (peso nao e valor nem quantidade)', async () => {
    await dbRun(db, "UPDATE pedidos_compra SET status = 'aprovado' WHERE id = ?", [pedido.id]);
    const r = await put(pedido.id, { status: 'aprovado', itens: [
      { material_id: mPc.id, quantidade: 4, valor_unitario: 12.5, unidade_compra: 'kg' },
      { material_id: mKg.id, quantidade: 35.5, valor_unitario: 8, unidade_compra: 'kg' },
      { material_id: mM.id, quantidade: 6, valor_unitario: 3, unidade_compra: 'm', peso_total: 5.1 },
    ] });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.voltou_para_aprovacao, false);
  });

  console.log('\nRN-330.04 — o documento do fornecedor');
  await test('(330i) [RN-330.04] documento do pedido novo: coluna Un com kg/pç/m e "Peso (kg)" com o peso total', async () => {
    const m1 = await novoMaterial('UN');
    const r0 = await post({ itens: [
      { material_id: m1.id, quantidade: 3, valor_unitario: 1, unidade_compra: 'pc', peso_total: 12.345 },
    ] });
    assert.strictEqual(r0.status, 201);
    const html = (await request(app).get(`/api/compras/pedidos/${r0.body.id}/documento`)).text;
    assert.ok(html.includes('<th class="r">Peso (kg)</th>'), 'cabecalho do peso total');
    assert.ok(!html.includes('Peso Un (kg)'), 'o pedido novo ainda diz peso unitario');
    assert.ok(html.includes('<td class="c">pç</td>'), 'a unidade de compra no documento');
    assert.ok(html.includes('12,345'), 'o peso total no documento');
  });

  await test('(330j) [RN-330.04] documento do pedido antigo continua "Peso Un (kg)" com o peso unitario e a unidade antiga', async () => {
    const html = (await request(app).get(`/api/compras/pedidos/${antigo.id}/documento`)).text;
    // O antigo ganhou uma linha em pç no (330f): o pedido passa a mostrar o peso total. Um pedido TODO antigo:
    const a = await novoMaterial('UN');
    const r0 = await post({ itens: [{ material_id: a.id, quantidade: 2, valor_unitario: 5 }] });
    const htmlAntigo = (await request(app).get(`/api/compras/pedidos/${r0.body.id}/documento`)).text;
    assert.ok(htmlAntigo.includes('<th class="r">Peso Un (kg)</th>'), 'o pedido antigo perdeu o peso unitario');
    assert.ok(htmlAntigo.includes('<td class="c">UN</td>'), 'a unidade antiga sumiu');
    assert.ok(htmlAntigo.includes('1,500'), 'o peso unitario do material');
    assert.ok(html.includes('<th class="r">Peso (kg)</th>'), 'o pedido misto mostra o peso total');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
