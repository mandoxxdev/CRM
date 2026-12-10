/**
 * Etapa 309 (Compras), B132 — a busca de fornecedor pelo CNPJ ignora a pontuacao.
 *
 * A ficha do fornecedor (desde a Etapa 34) e a janela do grupo homologado (desde a 309) gravam o CNPJ com a mascara
 * ("11.222.333/0001-81"). A busca comparava o texto cru com LIKE: quem digitava so os 14 digitos ("11222333000181") nao achava
 * ninguem. Agora a coluna entra tambem sem `.`, `/`, `-` e espaco (`semPontuacaoSql` de `services/buscaSemCaixa.js`), nas duas
 * buscas de fornecedor: a lista do Compras (`GET /api/compras/fornecedores?search`) e a do recebimento do almoxarifado
 * (`GET /api/almoxarifado/recebimentos-aux/fornecedores?search`, que tambem passa a achar o CPF so pelos digitos).
 *
 *   (309-b1) lista do Compras: so digitos, inteiro ou pedaco, acha o mascarado e o legado com espacos; o mascarado continua
 *            achado mascarado; nao acha quem tem outro CNPJ.
 *   (309-b2) recebimento: o mesmo, mais o CPF so pelos digitos.
 *   (309-b3) o termo com letra nao passa a achar CNPJ por causa da coluna sem pontuacao (controle).
 *
 * Executar: cd server && node tests/api/buscaFornecedorCnpjSoDigitos.api.test.js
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

const ADMIN = { id: 1, nome: 'Admin', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };

(async () => {
  console.log('\n═══ Etapa 309 — busca de fornecedor pelo CNPJ so com digitos (API) ═══\n');
  const { app, db, close } = await createTestApp({ user: ADMIN });

  const ins = async (razao, cnpj, cpf = null) => (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, cpf, status) VALUES (?, ?, ?, 'ativo')", [razao, cnpj, cpf])).lastID;
  const MASCARADO = await ins('MASCARADO LTDA', '11.222.333/0001-81');
  const ESPACOS = await ins('LEGADO ESPACOS', '11 222 333 0001 81');
  const OUTRO = await ins('OUTRO CNPJ SA', '11.444.777/0001-61');
  const PF = await ins('PESSOA FISICA', null, '529.982.247-25');

  const compras = async (search) => {
    const r = await request(app).get('/api/compras/fornecedores').query({ search });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.map((f) => f.id).sort((a, b) => a - b);
  };
  const recebimento = async (search) => {
    const r = await request(app).get('/api/almoxarifado/recebimentos-aux/fornecedores').query({ search });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.map((f) => f.id).sort((a, b) => a - b);
  };

  for (const [nome, buscar] of [['lista do Compras', compras], ['recebimento do almoxarifado', recebimento]]) {
    const tag = nome === 'lista do Compras' ? '309-b1' : '309-b2';
    await test(`(${tag}) ${nome}: "11222333000181" acha o mascarado e o legado com espacos, nao o outro CNPJ`, async () => {
      assert.deepStrictEqual(await buscar('11222333000181'), [MASCARADO, ESPACOS]);
    });
    await test(`(${tag}) ${nome}: pedaco so de digitos "3330001" acha os mesmos dois`, async () => {
      assert.deepStrictEqual(await buscar('3330001'), [MASCARADO, ESPACOS]);
    });
    await test(`(${tag}) ${nome}: o termo mascarado "11.222.333/0001-81" continua achando o mascarado`, async () => {
      assert.deepStrictEqual(await buscar('11.222.333/0001-81'), [MASCARADO]);
    });
    await test(`(${tag}) ${nome}: "11444777000161" acha so o outro CNPJ`, async () => {
      assert.deepStrictEqual(await buscar('11444777000161'), [OUTRO]);
    });
    await test(`(${tag}) ${nome}: CPF so pelos digitos "52998224725" acha a pessoa fisica`, async () => {
      assert.deepStrictEqual(await buscar('52998224725'), [PF]);
    });
  }

  await test('(309-b3) controle: termo com letra ("LTDA") acha pela razao social, nao por CNPJ', async () => {
    assert.deepStrictEqual(await compras('LTDA'), [MASCARADO]);
    assert.deepStrictEqual(await recebimento('LTDA'), [MASCARADO]);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
