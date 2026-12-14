/**
 * Etapa 338 (RN-338.01 a 04, B142/B1715, D-330) — a rota de ITENS do pedido no recebimento passa a dizer a unidade de compra, o peso total,
 * a unidade do estoque e se as duas DIFEREM, para a tela avisar (sem converter, sem bloquear).
 *
 * A regua (decisao 1 do plano): a unidade do estoque vira uma CLASSE — KG -> kg; M/MT/MTS/METRO/METROS -> m; o resto -> pç — a mesma da
 * sugestao da tela do pedido. Avisa quando a unidade de compra nao e a classe. O preco continua fora (regua da Etapa 42).
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real). O pedido nasce pelo `POST /api/compras/pedidos` (o caminho de producao,
 * que grava `unidade_compra`/`peso_total` e copia a `unidade` do material); so o cenario (338e) mexe no material depois, por SQL, para
 * provar que a regua le a unidade ATUAL do material.
 *
 * Executar: cd server && node tests/api/recebimentoAvisoDeUnidade.api.test.js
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

const SUPER = { id: 3380, nome: 'Super E338', role: 'admin', is_superadmin: 1, email: 'super338@test.com' };
// Sem perfil do almoxarifado: cai no fallback PRODUCAO — a rota e so `auth`, e e exatamente quem nao pode ver preco.
const CHAO = { id: 3381, nome: 'Chao E338', role: 'usuario', email: 'chao338@test.com' };

(async () => {
  console.log('\n═══ Etapa 338 — o recebimento sabe quando o item foi comprado em outra unidade ═══\n');
  const { app, db, setUser, close } = await createTestApp({ user: SUPER });

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E338','44555666000338','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial(unidade) {
    seq += 1;
    const codigo = `E338-M${seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, peso_unitario)
      VALUES (?,?,?,0,1,1.5)`, [codigo, `Material E338 ${seq}`, unidade])).lastID;
    return { id, codigo };
  }
  /** `linhas`: [{ unidade do material, unidade_compra, quantidade, peso_total }] -> pedido aprovado pela rota real. */
  async function novoPedido(linhas) {
    const itens = [];
    const mats = [];
    for (const l of linhas) {
      const m = await novoMaterial(l.estoque);
      mats.push(m);
      const it = { material_id: m.id, quantidade: l.quantidade, valor_unitario: 98765.432 };
      if (l.compra !== undefined) it.unidade_compra = l.compra;
      if (l.peso !== undefined) it.peso_total = l.peso;
      itens.push(it);
    }
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, status: 'aprovado', itens });
    assert.strictEqual(r.status, 201, `POST /compras/pedidos: ${r.status} ${JSON.stringify(r.body)}`);
    return { id: r.body.id, mats };
  }
  const itensDoPedido = (id) => request(app).get(`/api/almoxarifado/recebimentos-aux/pedidos-compra/${id}/itens`);
  const daLinha = (body, materialId) => body.find((l) => Number(l.material_id) === Number(materialId));

  console.log('RN-338.01/02 — os campos novos e a regua por classe');
  await test('(338a) [RN-338.01][RN-338.02] chapa PC comprada em 350 kg: unidade_compra kg, peso 350, estoque PC, difere', async () => {
    const p = await novoPedido([{ estoque: 'PC', compra: 'kg', quantidade: 350 }]);
    const r = await itensDoPedido(p.id);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const l = daLinha(r.body, p.mats[0].id);
    assert.ok(l, `a linha do material tem de estar na resposta: ${JSON.stringify(r.body)}`);
    assert.strictEqual(l.unidade_compra, 'kg');
    assert.strictEqual(l.peso_total, 350);
    assert.strictEqual(l.unidade_estoque, 'PC');
    assert.strictEqual(l.unidade_difere, true);
    assert.strictEqual(l.quantidade, 350);
    // O que ja existia continua: a unidade da linha (a que a tela mostra ao lado do campo) e o saldo.
    assert.strictEqual(l.unidade, 'PC');
    // Etapa 349 (RN-349.03, D-330 respondida em 14/12/2026): este afirmava `saldo_pendente` 350 — o comportamento SEM conversao da 338.
    // Desde a 349 o material com peso no cadastro (a fixture da 1,5 kg/PC) converte: 350 kg ÷ 1,5 = 233,3 -> 234 PC (peca, para cima).
    // A linha sem peso no cadastro continua com o saldo da linha (recebimentoConversaoPeloPeso, 349c).
    assert.strictEqual(l.saldo_pendente, 234);
  });

  await test('(338b) [RN-338.02] difere: KG em pç, KG em m, M em kg, G em kg, M² em m', async () => {
    const p = await novoPedido([
      { estoque: 'KG', compra: 'pc', quantidade: 12, peso: 480.5 },
      { estoque: 'KG', compra: 'm', quantidade: 6, peso: 30 },
      { estoque: 'M', compra: 'kg', quantidade: 20 },
      { estoque: 'G', compra: 'kg', quantidade: 2 },
      { estoque: 'M²', compra: 'm', quantidade: 9, peso: 18 },
    ]);
    const r = await itensDoPedido(p.id);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const vistos = p.mats.map((m) => { const l = daLinha(r.body, m.id); return [l.unidade_estoque, l.unidade_compra, l.unidade_difere]; });
    assert.deepStrictEqual(vistos, [
      ['KG', 'pc', true], ['KG', 'm', true], ['M', 'kg', true], ['G', 'kg', true], ['M²', 'm', true],
    ]);
    assert.strictEqual(daLinha(r.body, p.mats[0].id).peso_total, 480.5);
  });

  await test('(338c) [RN-338.02] NAO difere: UN em pç, PC em pç, KG em kg, MT em m; PAR em pç DIFERE desde a 349 (D-338)', async () => {
    const p = await novoPedido([
      { estoque: 'UN', compra: 'pç', quantidade: 4, peso: 9.2 },
      { estoque: 'PC', compra: 'PC', quantidade: 5, peso: 10 },
      { estoque: 'KG', compra: 'KG', quantidade: 35.5 },
      { estoque: 'MT', compra: 'm', quantidade: 6, peso: 4.8 },
      { estoque: 'PAR', compra: 'pc', quantidade: 2, peso: 1 },
    ]);
    const r = await itensDoPedido(p.id);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const vistos = p.mats.map((m) => { const l = daLinha(r.body, m.id); return [l.unidade_estoque, l.unidade_compra, l.unidade_difere]; });
    assert.deepStrictEqual(vistos, [
      // Etapa 349 (RN-349.01, D-338 respondida em 14/12/2026): PAR em pç era `false` (a classe pç engolia tudo) — agora so as unidades
      // de peca (UN, PC, PÇ, PCS, UND...) sao a mesma coisa que pç.
      ['UN', 'pc', false], ['PC', 'pc', false], ['KG', 'kg', false], ['MT', 'm', false], ['PAR', 'pc', true],
    ]);
  });

  await test('(338d) [RN-338.02] linha sem unidade de compra (regime antigo) nao difere; unidade_compra e peso nulos', async () => {
    // Metade positiva no mesmo pedido: a linha nova ao lado DIFERE — prova que a resposta nao vem toda `false`.
    const p = await novoPedido([
      { estoque: 'PC', quantidade: 7 },
      { estoque: 'PC', compra: 'kg', quantidade: 70 },
    ]);
    const r = await itensDoPedido(p.id);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const antiga = daLinha(r.body, p.mats[0].id);
    assert.strictEqual(antiga.unidade_compra, null);
    assert.strictEqual(antiga.peso_total, null);
    assert.strictEqual(antiga.unidade_estoque, 'PC');
    assert.strictEqual(antiga.unidade_difere, false);
    assert.strictEqual(daLinha(r.body, p.mats[1].id).unidade_difere, true);
  });

  console.log('\nRN-338.03 — a unidade do estoque e a do material AGORA');
  await test('(338e) [RN-338.03] material PC passou a KG depois do pedido em kg: estoque KG, nao difere; a unidade da linha continua PC', async () => {
    const p = await novoPedido([{ estoque: 'PC', compra: 'kg', quantidade: 40 }]);
    let r = await itensDoPedido(p.id);
    assert.strictEqual(daLinha(r.body, p.mats[0].id).unidade_difere, true, 'premissa: antes da troca, difere');
    await dbRun(db, "UPDATE materiais_almoxarifado SET unidade = 'KG' WHERE id = ?", [p.mats[0].id]);
    r = await itensDoPedido(p.id);
    const l = daLinha(r.body, p.mats[0].id);
    assert.strictEqual(l.unidade_estoque, 'KG');
    assert.strictEqual(l.unidade_difere, false);
    assert.strictEqual(l.unidade, 'PC', 'a unidade da linha (foto do dia do pedido) nao muda');
  });

  console.log('\nRN-338.04 — o preco continua fora, inclusive para quem nao tem perfil');
  await test('(338f) [RN-338.04] usuario sem perfil (PRODUCAO): 200 com os campos novos e SEM valor_unitario', async () => {
    const p = await novoPedido([{ estoque: 'PC', compra: 'kg', quantidade: 350 }]);
    setUser(CHAO);
    try {
      const r = await itensDoPedido(p.id);
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.ok(r.body.length > 0, 'a resposta tem de trazer a linha');
      for (const l of r.body) {
        assert.ok(!('valor_unitario' in l), `valor_unitario vazou: ${JSON.stringify(l)}`);
        assert.ok(!JSON.stringify(l).includes('98765'), `o preco vazou em algum campo: ${JSON.stringify(l)}`);
      }
      assert.strictEqual(daLinha(r.body, p.mats[0].id).unidade_difere, true);
    } finally { setUser(SUPER); }
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed ? 1 : 0);
})();
