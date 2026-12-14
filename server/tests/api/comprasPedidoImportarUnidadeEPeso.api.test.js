/**
 * Etapa 350 (RN-350.01 a 06, B145/B1750, D-339 respondida pelo Andre em 14/12/2026) — a planilha de importacao de pedidos aceita as colunas
 * OPCIONAIS de unidade de compra (kg, pç, m) e peso total (kg). Preenchidas: o pedido nasce com elas, validadas como na tela (RN-330: pç/m
 * exigem o peso; kg tem peso = quantidade). Valor invalido: a linha vai para `ignorados` com o motivo, e as outras do mesmo pedido entram.
 * Sem as colunas: a Etapa 339 (unidade sugerida, peso nao exigido).
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real).
 *
 * Executar: cd server && node tests/api/comprasPedidoImportarUnidadeEPeso.api.test.js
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

// Literais escritas aqui, e nao importadas: importar afirmaria "o servico concorda consigo mesmo".
const semPeso = (rotulo) => `unidade de compra ${rotulo} sem peso — informe o peso total (kg) na coluna Peso`;
const unidadeInvalida = (v) => `unidade de compra não reconhecida: "${v}" (use kg, pç ou m)`;
const pesoInvalido = (v) => `peso não reconhecido: "${v}" (informe o peso total em kg, maior que zero)`;

const SUPER = { id: 3500, nome: 'Super E350', role: 'admin', is_superadmin: 1, email: 'super350@test.com' };

(async () => {
  console.log('\n═══ Etapa 350 — unidade de compra e peso na planilha de importacao ═══\n');
  const { app, db, close } = await createTestApp({ user: SUPER });

  await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E350','44555666000350','ativo')");
  const CNPJ = '44.555.666/0003-50';
  let seq = 0;
  async function novoMaterial(unidade, pesoUnitario = null) {
    seq += 1;
    const codigo = `E350-M${seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, peso_unitario)
      VALUES (?,?,?,0,1,?)`, [codigo, `Material E350 ${seq}`, unidade, pesoUnitario])).lastID;
    return { id, codigo };
  }
  const linhas = (id) => dbAll(db, `SELECT material_id, unidade, unidade_compra, quantidade, peso_total
    FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY item_numero`, [id]);
  const importar = (ls) => request(app).post('/api/compras/pedidos/importar').send({ linhas: ls });

  const mKg = await novoMaterial('KG');
  const mPc = await novoMaterial('PC');
  const mM = await novoMaterial('M');
  const mUn = await novoMaterial('UN');
  const mChapa = await novoMaterial('PC', 7); // 7 kg por PC no cadastro (conversao da 349)

  console.log('RN-350.01 — colunas validas: o pedido nasce com elas');
  await test('(350a) [RN-350.01] pç + peso, m + peso, kg (peso = qtd, celula ignorada), "peça"/"metros"/"KG" e cabecalho em MAIUSCULA', async () => {
    const l = (codigo, qtd, un, peso) => ({ pedido: 'OC-E350A', cnpj: CNPJ, 'código': codigo, qtd, 'preço unitario': 5,
      'UNIDADE DE COMPRA': un, 'Peso (KG)': peso });
    const r = await importar([
      l(mPc.codigo, 4, 'pç', 9.2),
      l(mM.codigo, 6, 'm', '4,8'),
      l(mKg.codigo, 12, 'KG', 999),
      l(mUn.codigo, 3, 'Peça', '1.500'),
      l(mPc.codigo, 2, 'metros', '2,5 kg'),
    ]);
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    assert.deepStrictEqual(r.body.ignorados, [], `nada devia ser ignorado: ${JSON.stringify(r.body.ignorados)}`);
    assert.strictEqual(r.body.pedidos.length, 1);
    assert.deepStrictEqual((await linhas(r.body.pedidos[0].id)).map((x) => [x.material_id, x.unidade_compra, x.peso_total]), [
      [mPc.id, 'pc', 9.2], [mM.id, 'm', 4.8], [mKg.id, 'kg', 12], [mUn.id, 'pc', 1500], [mPc.id, 'm', 2.5],
    ]);
  });

  await test('(350a2) [RN-350.01] as outras grafias aceitas: "unidade_compra"/"peso_total", "un. compra"/"peso total (kg)", "Unid Compra"/"Peso"', async () => {
    const r = await importar([
      { pedido: 'OC-E350A2', cnpj: CNPJ, codigo: mPc.codigo, quantidade: 1, unidade_compra: 'pc', peso_total: 3 },
      { pedido: 'OC-E350A2', cnpj: CNPJ, codigo: mPc.codigo, quantidade: 1, 'un. compra': 'pc.', 'peso total (kg)': 4 },
      { pedido: 'OC-E350A2', cnpj: CNPJ, codigo: mPc.codigo, quantidade: 1, ' Unid Compra ': 'PC', Peso: 5 },
    ]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, []);
    assert.deepStrictEqual((await linhas(r.body.pedidos[0].id)).map((x) => [x.unidade_compra, x.peso_total]), [['pc', 3], ['pc', 4], ['pc', 5]]);
  });

  console.log('\nRN-350.02 a 04 — valor invalido: a linha vai para ignorados, as outras entram');
  await test('(350b) [RN-350.02][RN-350.03][RN-350.04] pç/m sem peso, unidade "caixa", peso "abc"/0/-2 -> ignorados com o motivo; a boa do mesmo pedido entra', async () => {
    const l = (codigo, un, peso) => ({ pedido: 'OC-E350B', cnpj: CNPJ, 'código': codigo, qtd: 2, 'unidade de compra': un, peso });
    const r = await importar([
      l(mPc.codigo, 'pç', ''),      // 1
      l(mM.codigo, 'M', ''),        // 2
      l(mPc.codigo, 'caixa', 3),    // 3
      l(mPc.codigo, 'pç', 'abc'),   // 4
      l(mPc.codigo, 'pç', 0),       // 5
      l(mPc.codigo, 'pç', '-2'),    // 6
      l(mPc.codigo, 'pç', 7),       // 7 boa
      l(mKg.codigo, 'un', ''),      // 8 "un" nao e unidade de compra
      l(mKg.codigo, 'kg', 'x'),     // 9 kg ignora o peso VALIDO; o invalido recusa como em qualquer unidade
    ]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, [
      { linha: 1, motivo: semPeso('pç') },
      { linha: 2, motivo: semPeso('m') },
      { linha: 3, motivo: unidadeInvalida('caixa') },
      { linha: 4, motivo: pesoInvalido('abc') },
      { linha: 5, motivo: pesoInvalido('0') },
      { linha: 6, motivo: pesoInvalido('-2') },
      { linha: 8, motivo: unidadeInvalida('un') },
      { linha: 9, motivo: pesoInvalido('x') },
    ]);
    assert.strictEqual(r.body.pedidos.length, 1, 'a linha boa do mesmo pedido entra');
    assert.deepStrictEqual((await linhas(r.body.pedidos[0].id)).map((x) => [x.material_id, x.unidade_compra, x.peso_total]), [[mPc.id, 'pc', 7]]);
  });

  await test('(350c) [RN-350.04] precedencia: material nao encontrado vem antes da unidade invalida; fornecedor antes do peso', async () => {
    const r = await importar([
      { pedido: 'OC-E350C', cnpj: CNPJ, codigo: 'NAO-EXISTE-E350', qtd: 1, 'unidade de compra': 'caixa' },
      { pedido: 'OC-E350C', cnpj: '00.000.000/0000-00', codigo: mPc.codigo, qtd: 1, 'unidade de compra': 'pç', peso: 'x' },
    ]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, [
      { linha: 1, motivo: 'material não encontrado pelo código NAO-EXISTE-E350' },
      { linha: 2, motivo: 'fornecedor não encontrado' },
    ]);
  });

  console.log('\nRN-350.05 — sem as colunas: a Etapa 339');
  await test('(350d) [RN-350.05] sem colunas / celula vazia -> sugerida sem peso; so o peso -> gravado na sugerida; a coluna "Unidade" (estoque) nao e lida', async () => {
    const r = await importar([
      { pedido: 'OC-E350D', cnpj: CNPJ, codigo: mPc.codigo, qtd: 3 },
      { pedido: 'OC-E350D', cnpj: CNPJ, codigo: mM.codigo, qtd: 3, 'unidade de compra': '  ', peso: '' },
      { pedido: 'OC-E350D', cnpj: CNPJ, codigo: mPc.codigo, qtd: 3, peso: 6.5 },
      { pedido: 'OC-E350D', cnpj: CNPJ, codigo: mKg.codigo, qtd: 4, Unidade: 'PC' },
    ]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, []);
    assert.deepStrictEqual((await linhas(r.body.pedidos[0].id)).map((x) => [x.material_id, x.unidade_compra, x.peso_total]), [
      [mPc.id, 'pc', null], [mM.id, 'm', null], [mPc.id, 'pc', 6.5], [mKg.id, 'kg', 4],
    ]);
  });

  console.log('\nRN-350.06 — integracao: importar -> recebimento converte (349)');
  await test('(350e) [RN-350.06] chapa (PC, 7 kg/PC) importada em 350 kg -> a -aux do recebimento devolve kg e o saldo 50 PC', async () => {
    const r = await importar([{ pedido: 'OC-E350E', cnpj: CNPJ, codigo: mChapa.codigo, qtd: 350, 'preço unitario': 9, 'unidade de compra': 'kg' }]);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, []);
    const aux = await request(app).get(`/api/almoxarifado/recebimentos-aux/pedidos-compra/${r.body.pedidos[0].id}/itens`);
    assert.strictEqual(aux.status, 200, JSON.stringify(aux.body));
    assert.strictEqual(aux.body.length, 1);
    assert.strictEqual(aux.body[0].unidade_compra, 'kg');
    assert.strictEqual(aux.body[0].unidade_difere, true);
    assert.strictEqual(aux.body[0].saldo_pendente, 50, 'saldo convertido para PC pelo peso do cadastro');
    assert.ok(aux.body[0].conversao && aux.body[0].conversao.peso_unitario === 7, JSON.stringify(aux.body[0].conversao));
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
