/**
 * Etapa 339 (RN-339.01 a 06, B143, D-330) — o pedido GERADO DA COTACAO e o IMPORTADO DE PLANILHA nascem com a unidade de compra sugerida
 * (a classe da unidade do estoque da Etapa 338: KG -> kg, M/MT -> m, o resto -> pç), sem exigir o peso nesses dois caminhos; o POST/PUT da
 * tela continua exigindo (RN-330.01).
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real).
 *
 * Executar: cd server && node tests/api/comprasPedidoUnidadeSugerida.api.test.js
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

// Literal escrita aqui, e nao importada: importar afirmaria "o servico concorda consigo mesmo".
const semPeso = (codigos) => `Itens sem peso: ${codigos} — informe o peso total (kg) de cada item.`;

const SUPER = { id: 3390, nome: 'Super E339', role: 'admin', is_superadmin: 1, email: 'super339@test.com' };

(async () => {
  console.log('\n═══ Etapa 339 — unidade de compra sugerida no pedido da cotacao e da planilha ═══\n');
  const { app, db, close } = await createTestApp({ user: SUPER });

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E339','44555666000339','ativo')")).lastID;
  const CNPJ = '44.555.666/0003-39';
  let seq = 0;
  async function novoMaterial(unidade) {
    seq += 1;
    const codigo = `E339-M${seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,?,0,1)`, [codigo, `Material E339 ${seq}`, unidade])).lastID;
    return { id, codigo };
  }
  const linhas = (id) => dbAll(db, `SELECT material_id, unidade, unidade_compra, quantidade, peso_total
    FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY item_numero`, [id]);
  let cot = 0;
  async function gerarDaCotacao(itens) {
    cot += 1;
    const c = await request(app).post('/api/compras/cotacoes').send({ numero: `COT-E339-${cot}`, fornecedor_id: forn, itens });
    assert.strictEqual(c.status, 201, `fixture cotacao: ${JSON.stringify(c.body)}`);
    return request(app).post(`/api/compras/cotacoes/${c.body.id}/gerar-pedido`).send();
  }

  const mKg = await novoMaterial('KG');
  const mPc = await novoMaterial('PC');
  const mM = await novoMaterial('M');
  const mUn = await novoMaterial('UN');
  const mMt = await novoMaterial('MT');
  const mCx = await novoMaterial('CX');

  console.log('RN-339.01 — o pedido gerado da cotacao');
  let gerado;
  await test('(339a) [RN-339.01] gerar-pedido pela rota: KG->kg (peso = qtd), PC->pc, M->m, UN->pc, MT->m sem peso e sem 400', async () => {
    const r = await gerarDaCotacao([
      { material_id: mKg.id, quantidade: 35.5, valor_unitario: 8 },
      { material_id: mPc.id, quantidade: 4, valor_unitario: 10 },
      { material_id: mM.id, quantidade: 6, valor_unitario: 3 },
      { material_id: mUn.id, quantidade: 2, valor_unitario: 1 },
      { material_id: mMt.id, quantidade: 9, valor_unitario: 2 },
    ]);
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    gerado = r.body;
    assert.deepStrictEqual((await linhas(gerado.id)).map((l) => [l.material_id, l.unidade_compra, l.peso_total]), [
      [mKg.id, 'kg', 35.5], [mPc.id, 'pc', null], [mM.id, 'm', null], [mUn.id, 'pc', null], [mMt.id, 'm', null],
    ]);
    const lido = await request(app).get(`/api/compras/pedidos/${gerado.id}`);
    assert.deepStrictEqual(lido.body.itens.map((i) => [i.unidade_compra, i.peso_total]),
      [['kg', 35.5], ['pc', null], ['m', null], ['pc', null], ['m', null]], 'o GET do pedido devolve a unidade sugerida');
    assert.strictEqual(lido.body.status, 'pendente', 'o pedido gerado nasce pendente');
  });

  console.log('\nRN-339.02 — o pedido importado de planilha');
  await test('(339b) [RN-339.02] importar pela rota: KG->kg (peso = qtd), PC->pc, M->m, CX->pc; nada ignorado por peso', async () => {
    const linha = (codigo, qtd) => ({ pedido: 'OC-E339', cnpj: CNPJ, 'código': codigo, qtd, 'preço unitario': 5 });
    const r = await request(app).post('/api/compras/pedidos/importar').send({ linhas: [
      linha(mKg.codigo, 12), linha(mPc.codigo, 3), linha(mM.codigo, 7.5), linha(mCx.codigo, 2),
    ] });
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    assert.deepStrictEqual(r.body.ignorados, [], `nada devia ser ignorado: ${JSON.stringify(r.body.ignorados)}`);
    assert.strictEqual(r.body.pedidos.length, 1);
    assert.deepStrictEqual((await linhas(r.body.pedidos[0].id)).map((l) => [l.material_id, l.unidade, l.unidade_compra, l.peso_total]), [
      [mKg.id, 'KG', 'kg', 12], [mPc.id, 'PC', 'pc', null], [mM.id, 'M', 'm', null], [mCx.id, 'CX', 'pc', null],
    ]);
  });

  console.log('\nRN-339.03/04 — a tela continua exigindo o peso');
  await test('(339c) [RN-339.03] POST /pedidos (a tela) com pç sem peso -> 400 com a literal; chave estranha no corpo nao isenta; sem unidade = regime antigo', async () => {
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, sugerirUnidadeDeCompra: true, sugerida: true, itens: [
      { material_id: mPc.id, quantidade: 3, valor_unitario: 10, unidade_compra: 'pc' },
    ] });
    assert.strictEqual(r.status, 400, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, semPeso(mPc.codigo));
    const antigo = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, itens: [
      { material_id: mPc.id, quantidade: 3, valor_unitario: 10 },
    ] });
    assert.strictEqual(antigo.status, 201, JSON.stringify(antigo.body));
    assert.deepStrictEqual((await linhas(antigo.body.id)).map((l) => [l.unidade_compra, l.peso_total]), [[null, null]],
      'o POST direto sem unidade de compra continua no regime antigo (a sugestao e so da cotacao e da planilha)');
  });

  await test('(339d) [RN-339.04] PUT do pedido gerado devolvendo pç/m sugeridos sem peso -> 400; com o peso -> 200 e gravado', async () => {
    const corpo = (pesoPc, pesoM) => ({ fornecedor_id: forn, itens: [
      { material_id: mKg.id, quantidade: 35.5, valor_unitario: 8, unidade_compra: 'kg' },
      { material_id: mPc.id, quantidade: 4, valor_unitario: 10, unidade_compra: 'pc', peso_total: pesoPc },
      { material_id: mM.id, quantidade: 6, valor_unitario: 3, unidade_compra: 'm', peso_total: pesoM },
    ] });
    const r = await request(app).put(`/api/compras/pedidos/${gerado.id}`).send(corpo('', null));
    assert.strictEqual(r.status, 400, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, semPeso(`${mPc.codigo}, ${mM.codigo}`));
    const ok = await request(app).put(`/api/compras/pedidos/${gerado.id}`).send(corpo(9.2, 4.8));
    assert.strictEqual(ok.status, 200, `${ok.status} ${JSON.stringify(ok.body)}`);
    assert.deepStrictEqual((await linhas(gerado.id)).map((l) => [l.unidade_compra, l.peso_total]), [['kg', 35.5], ['pc', 9.2], ['m', 4.8]]);
  });

  console.log('\nRN-339.05/06 — reaprovacao, documento e recebimento (integracao pela rota)');
  await test('(339e) [RN-339.05][RN-339.06] gerar -> aprovar (PATCH) -> PUT com a mesma unidade e o peso NAO volta -> documento Peso (kg) com "—" -> -aux sem aviso', async () => {
    const g = await gerarDaCotacao([
      { material_id: mPc.id, quantidade: 5, valor_unitario: 10 },
      { material_id: mKg.id, quantidade: 2, valor_unitario: 7 },
    ]);
    assert.strictEqual(g.status, 201, JSON.stringify(g.body));
    const html = (await request(app).get(`/api/compras/pedidos/${g.body.id}/documento`)).text;
    assert.ok(html.includes('<th class="r">Peso (kg)</th>'), 'o pedido gerado tem de sair com o peso total');
    assert.ok(!html.includes('Peso Un (kg)'), 'o pedido gerado ainda sai com o peso unitario');
    assert.ok(html.includes('<td class="c">pç</td>'), 'a unidade de compra sugerida no documento');
    assert.ok(html.includes('<td class="r">—</td>'), 'o peso vazio do pç sai como —');
    const aux = await request(app).get(`/api/almoxarifado/recebimentos-aux/pedidos-compra/${g.body.id}/itens`);
    assert.strictEqual(aux.status, 200, JSON.stringify(aux.body));
    assert.deepStrictEqual(aux.body.map((l) => [l.material_id, l.unidade_compra, l.unidade_difere]),
      [[mPc.id, 'pc', false], [mKg.id, 'kg', false]], 'a sugerida e a classe do estoque: nao avisa');
    const ap = await request(app).patch(`/api/compras/pedidos/${g.body.id}/status`).send({ status: 'aprovado' });
    assert.strictEqual(ap.status, 200, `aprovar pela lista: ${ap.status} ${JSON.stringify(ap.body)}`);
    const put = await request(app).put(`/api/compras/pedidos/${g.body.id}`).send({ fornecedor_id: forn, status: 'aprovado', itens: [
      { material_id: mPc.id, quantidade: 5, valor_unitario: 10, unidade_compra: 'pc', peso_total: 20 },
      { material_id: mKg.id, quantidade: 2, valor_unitario: 7, unidade_compra: 'kg' },
    ] });
    assert.strictEqual(put.status, 200, `${put.status} ${JSON.stringify(put.body)}`);
    assert.strictEqual(put.body.voltou_para_aprovacao, false, 'informar o peso na unidade sugerida nao pode pedir nova aprovacao');
    assert.strictEqual(put.body.status, 'aprovado');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  await close();
  process.exit(failed ? 1 : 0);
})();
