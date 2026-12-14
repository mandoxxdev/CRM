/**
 * Etapa 349 (RN-349.01 a 05, B144/B1749, D-330 e D-338 respondidas pelo Andre em 14/12/2026) — o recebimento pelo pedido CONVERTE pelo
 * peso a quantidade comprada em outra unidade e avisa a unidade de estoque que nao e peca (PAR, CX, L...) comprada em pç.
 *
 * A regra mora numa funcao so (`conversaoPeloPeso`, services/compras/unidadeDeCompra.js): kg por unidade de compra (1 em kg; peso_total ÷
 * quantidade em pç/m) ÷ kg por unidade do estoque (1 em KG; peso_unitario do CADASTRO do material). Sem um dos dois: sem conversao, so o
 * aviso da 338. Com conversao, o saldo que o recebimento enxerga vira a unidade do estoque (peca: para cima ao inteiro) e a entrada fisica
 * baixa na linha do pedido a quantidade ÷ fator — o pedido continua contando na unidade em que foi comprado.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real): pedido pelo `POST /api/compras/pedidos`, recebimento pelo payload da
 * tela, o workflow inteiro ate `processar`, e o estorno pelo `POST /movimentacoes/:id/cancelar`.
 *
 * Executar: cd server && node tests/api/recebimentoConversaoPeloPeso.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { conversaoPeloPeso, unidadeDeCompraDifereDoEstoque } = require('../../services/compras/unidadeDeCompra');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const SUPER = { id: 3490, nome: 'Super E349', role: 'admin', is_superadmin: 1, email: 'super349@test.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n═══ Etapa 349 — conversao pelo peso no recebimento e aviso de par/caixa/litro ═══\n');
  const { app, db, close } = await createTestApp({ user: SUPER });
  const ok = (r, status, oque) => {
    assert.strictEqual(r.status, status, `${oque}: esperava ${status}, veio ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  await dbRun(db, `CREATE TABLE IF NOT EXISTS contas_pagar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    descricao TEXT NOT NULL, fornecedor TEXT, valor REAL NOT NULL, data_vencimento DATE,
    data_pagamento DATE, status TEXT DEFAULT 'pendente', categoria TEXT, observacoes TEXT
  )`);

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E349','44555666000349','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial(unidade, pesoUnitario) {
    seq += 1;
    const codigo = `E349-M${seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, peso_unitario)
      VALUES (?,?,?,0,1,?)`, [codigo, `Material E349 ${seq}`, unidade, pesoUnitario == null ? null : pesoUnitario])).lastID;
    return { id, codigo };
  }
  /** `linhas`: [{ estoque, pesoUnitario, compra, quantidade, peso, preco }] -> pedido aprovado pela rota real. */
  async function novoPedido(linhas) {
    const itens = [];
    const mats = [];
    for (const l of linhas) {
      const m = await novoMaterial(l.estoque, l.pesoUnitario);
      mats.push(m);
      const it = { material_id: m.id, quantidade: l.quantidade, valor_unitario: l.preco == null ? 10 : l.preco };
      if (l.compra !== undefined) it.unidade_compra = l.compra;
      if (l.peso !== undefined) it.peso_total = l.peso;
      itens.push(it);
    }
    const p = ok(await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, status: 'aprovado', itens }), 201, 'POST pedido');
    const linha = (m) => p.itens.find((i) => i.material_id === m.id).id;
    return { id: p.id, numero: p.numero, mats, linha };
  }
  const itensDoPedido = async (id) => ok(await request(app).get(`${API}/recebimentos-aux/pedidos-compra/${id}/itens`), 200, 'GET -aux');
  const daLinha = (body, m) => body.find((l) => Number(l.material_id) === Number(m.id));
  const itemDaTela = (m, linhaId, q) => ({ material_id: m.id, pedido_item_id: linhaId, quantidade: q, quantidade_recebida: q });
  const postRecebimento = (pedido, itens) => request(app).post(`${API}/recebimentos`).send({
    tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: pedido.id, itens,
  });
  let nf = 0;
  async function levarAteProcessado(rec) {
    nf += 1;
    const wf = async (acao) => ok(await request(app).post(`${API}/recebimentos/${rec}/workflow`).send({ acao }), 200, `workflow ${acao}`);
    await wf('iniciar_conferencia');
    const itensRec = await dbAll(db, `SELECT id, quantidade_recebida FROM recebimentos_material_itens_almoxarifado
      WHERE recebimento_id = ? ORDER BY id`, [rec]);
    ok(await request(app).put(`${API}/recebimentos/${rec}/conferir`)
      .send({ itens: itensRec.map((i) => ({ id: i.id, quantidade_recebida: i.quantidade_recebida })) }), 200, 'conferir');
    await wf('finalizar_conferencia');
    await wf('encaminhar_compras');
    await wf('finalizar_compras');
    await wf('iniciar_faturamento');
    ok(await request(app).put(`${API}/recebimentos/${rec}/fiscal`).send({
      nota_fiscal: `NF-E349-${nf}`, data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: 100,
    }), 200, 'PUT fiscal');
    const proc = ok(await request(app).post(`${API}/recebimentos/${rec}/processar`).send({}), 200, 'processar');
    assert.strictEqual(proc.status, 'PROCESSADO');
  }
  const recebidaDaLinha = async (linhaId) => (await dbGet(db,
    'SELECT quantidade_recebida FROM itens_pedido_compra WHERE id = ?', [linhaId])).quantidade_recebida;
  const statusDoPedido = async (id) => (await dbGet(db, 'SELECT status FROM pedidos_compra WHERE id = ?', [id])).status;
  const estoqueDe = async (m) => (await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [m.id])).quantidade_atual;
  const itensDoRecebimento = (rec) => dbAll(db, `SELECT quantidade_esperada, quantidade_recebida, valor_unitario
    FROM recebimentos_material_itens_almoxarifado WHERE recebimento_id = ? ORDER BY id`, [rec]);

  console.log('RN-349.01 — D-338: unidade de estoque que nao e peca, comprada em pç, avisa');
  await test('(349a) [RN-349.01] PAR, CX, L e M² em pç diferem; UN, PC, PÇ, PCS, UND em pç nao', async () => {
    const vistos = ['PAR', 'CX', 'L', 'M²', 'UN', 'PC', 'PÇ', 'pcs', 'UND', ' un '].map((u) => [u, unidadeDeCompraDifereDoEstoque('pc', u)]);
    assert.deepStrictEqual(vistos, [
      ['PAR', true], ['CX', true], ['L', true], ['M²', true],
      ['UN', false], ['PC', false], ['PÇ', false], ['pcs', false], ['UND', false], [' un ', false],
    ]);
    // Pela rota: PAR comprado em pç avisa (a 338 dizia que nao), UN em pç nao.
    const p = await novoPedido([
      { estoque: 'PAR', compra: 'pc', quantidade: 2, peso: 1 },
      { estoque: 'UN', compra: 'pc', quantidade: 4, peso: 2 },
    ]);
    const body = await itensDoPedido(p.id);
    assert.strictEqual(daLinha(body, p.mats[0]).unidade_difere, true, 'PAR em pç');
    assert.strictEqual(daLinha(body, p.mats[1]).unidade_difere, false, 'UN em pç');
  });

  console.log('\nRN-349.02 — a conversao pelo peso, numa funcao so');
  await test('(349b) [RN-349.02] fatores: PC+kg 7 kg/PC; KG+pç 480,5 kg em 12; PAR+pç 5 kg em 10 com 1 kg/PAR; sem peso e sem diferenca -> null', async () => {
    const pcKg = conversaoPeloPeso({ unidadeCompra: 'kg', unidadeEstoque: 'PC', quantidade: 350, pesoTotal: 350, pesoUnitario: 7 });
    assert.ok(pcKg && Math.abs(pcKg.fator - 1 / 7) < 1e-12, JSON.stringify(pcKg));
    assert.strictEqual(pcKg.peso_do_pedido, false);
    assert.strictEqual(pcKg.peso_unitario, 7);
    const kgPc = conversaoPeloPeso({ unidadeCompra: 'pc', unidadeEstoque: 'KG', quantidade: 12, pesoTotal: 480.5, pesoUnitario: 3 });
    assert.ok(kgPc && Math.abs(kgPc.fator - 480.5 / 12) < 1e-12, JSON.stringify(kgPc));
    assert.strictEqual(kgPc.peso_do_pedido, true);
    assert.strictEqual(kgPc.peso_unitario, null, 'estoque em KG nao usa o peso do cadastro');
    const par = conversaoPeloPeso({ unidadeCompra: 'pc', unidadeEstoque: 'PAR', quantidade: 10, pesoTotal: 5, pesoUnitario: 1 });
    assert.ok(par && Math.abs(par.fator - 0.5) < 1e-12, JSON.stringify(par));
    assert.strictEqual(conversaoPeloPeso({ unidadeCompra: 'kg', unidadeEstoque: 'PC', quantidade: 350, pesoTotal: 350, pesoUnitario: null }), null);
    assert.strictEqual(conversaoPeloPeso({ unidadeCompra: 'kg', unidadeEstoque: 'PC', quantidade: 350, pesoTotal: 350, pesoUnitario: 0 }), null);
    assert.strictEqual(conversaoPeloPeso({ unidadeCompra: 'pc', unidadeEstoque: 'KG', quantidade: 12, pesoTotal: null, pesoUnitario: 3 }), null);
    assert.strictEqual(conversaoPeloPeso({ unidadeCompra: 'pc', unidadeEstoque: 'UN', quantidade: 12, pesoTotal: 10, pesoUnitario: 1 }), null,
      'nao difere: sem conversao');
    assert.strictEqual(conversaoPeloPeso({ unidadeCompra: null, unidadeEstoque: 'PC', quantidade: 12, pesoTotal: 10, pesoUnitario: 1 }), null,
      'linha sem unidade de compra: sem conversao');
  });

  console.log('\nRN-349.03 — a rota -aux devolve o saldo na unidade do estoque e a conta');
  await test('(349c) [RN-349.03] PC comprado em 350 kg, 7 kg/PC: saldo 50 PC; KG comprado em 12 pç/480,5 kg: saldo 480,5; sem peso: como antes', async () => {
    const p = await novoPedido([
      { estoque: 'PC', pesoUnitario: 7, compra: 'kg', quantidade: 350 },
      { estoque: 'KG', compra: 'pc', quantidade: 12, peso: 480.5 },
      { estoque: 'PC', pesoUnitario: null, compra: 'kg', quantidade: 70 },
      { estoque: 'UN', pesoUnitario: 2, compra: 'pc', quantidade: 4, peso: 8 },
    ]);
    const body = await itensDoPedido(p.id);
    const chapa = daLinha(body, p.mats[0]);
    assert.strictEqual(chapa.saldo_pendente, 50);
    assert.strictEqual(chapa.saldo_pendente_material, 50);
    assert.strictEqual(chapa.quantidade, 350, 'a quantidade comprada continua na unidade de compra');
    assert.strictEqual(chapa.unidade_difere, true);
    assert.deepStrictEqual({ ...chapa.conversao, fator: Number(chapa.conversao.fator.toFixed(9)) },
      { fator: Number((1 / 7).toFixed(9)), peso_do_pedido: false, peso_unitario: 7 });
    const barra = daLinha(body, p.mats[1]);
    assert.strictEqual(barra.saldo_pendente, 480.5);
    assert.strictEqual(barra.saldo_pendente_material, 480.5);
    assert.strictEqual(barra.conversao.peso_do_pedido, true);
    assert.strictEqual(barra.conversao.peso_unitario, null);
    const semPeso = daLinha(body, p.mats[2]);
    assert.strictEqual(semPeso.conversao, null);
    assert.strictEqual(semPeso.unidade_difere, true, 'sem peso: so o aviso');
    assert.strictEqual(semPeso.saldo_pendente, 70, 'sem peso: o saldo continua o da linha');
    const igual = daLinha(body, p.mats[3]);
    assert.strictEqual(igual.conversao, null);
    assert.strictEqual(igual.saldo_pendente, 4);
    for (const l of body) assert.ok(!('valor_unitario' in l), `sem preco: ${JSON.stringify(l)}`);
  });

  await test('(349d) [RN-349.03] peca arredonda para cima: 350 kg a 7,3 kg/PC = 47,95 -> 48; KG nao arredonda', async () => {
    const p = await novoPedido([
      { estoque: 'PC', pesoUnitario: 7.3, compra: 'kg', quantidade: 350 },
      { estoque: 'KG', compra: 'm', quantidade: 3, peso: 10 },
    ]);
    const body = await itensDoPedido(p.id);
    assert.strictEqual(daLinha(body, p.mats[0]).saldo_pendente, 48);
    assert.strictEqual(daLinha(body, p.mats[1]).saldo_pendente, 10);
  });

  console.log('\nRN-349.04/05 — o POST, a entrada fisica e o estorno, pelas rotas');
  await test('(349e) [RN-349.04][RN-349.05] chapa 350 kg (7 kg/PC): 51 PC e excedente; 50 PC entra, o pedido baixa 350 kg e fecha; o estorno reabre', async () => {
    const p = await novoPedido([{ estoque: 'PC', pesoUnitario: 7, compra: 'kg', quantidade: 350, preco: 10 }]);
    const chapa = p.mats[0];
    const linha = p.linha(chapa);
    const recusa = await postRecebimento(p, [itemDaTela(chapa, linha, 51)]);
    assert.strictEqual(recusa.status, 400, `51 PC passa de 50: ${JSON.stringify(recusa.body)}`);
    const rec = ok(await postRecebimento(p, [itemDaTela(chapa, linha, 50)]), 201, 'POST 50 PC').id;
    const [item] = await itensDoRecebimento(rec);
    assert.strictEqual(item.quantidade_esperada, 50, 'a esperada e o saldo convertido');
    assert.strictEqual(item.quantidade_recebida, 50);
    assert.strictEqual(item.valor_unitario, 70, 'o preco herdado do pedido vira por PC (R$ 10/kg x 7 kg)');
    await levarAteProcessado(rec);
    assert.strictEqual(await estoqueDe(chapa), 50, 'o estoque recebe 50 PC');
    assert.strictEqual(await recebidaDaLinha(linha), 350, 'a linha do pedido baixa 350 kg (50 x 7)');
    assert.strictEqual(String(await statusDoPedido(p.id)).toLowerCase(), 'recebido', 'o pedido fecha');
    assert.deepStrictEqual(await itensDoPedido(p.id), [], 'nada mais a receber');

    const mov = await dbGet(db, `SELECT id FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA'`, [rec]);
    assert.ok(mov, 'a entrada de compra tem de existir');
    ok(await request(app).post(`${API}/movimentacoes/${mov.id}/cancelar`).send({ motivo: 'lancado errado' }), 200, 'estorno');
    assert.strictEqual(await recebidaDaLinha(linha), 0, 'o estorno desconta os 350 kg');
    assert.notStrictEqual(String(await statusDoPedido(p.id)).toLowerCase(), 'recebido', 'o pedido reabre');
    assert.strictEqual(daLinha(await itensDoPedido(p.id), chapa).saldo_pendente, 50, 'volta a oferecer 50 PC');
  });

  await test('(349f) [RN-349.04][RN-349.05] barra KG comprada em 12 pç/480,5 kg: 480,5 KG entra e a linha baixa 12 pç; parcial baixa proporcional', async () => {
    const p = await novoPedido([{ estoque: 'KG', compra: 'pc', quantidade: 12, peso: 480.5 }]);
    const barra = p.mats[0];
    const linha = p.linha(barra);
    const rec1 = ok(await postRecebimento(p, [itemDaTela(barra, linha, 120.125)]), 201, 'POST 120,125 KG').id;
    await levarAteProcessado(rec1);
    assert.strictEqual(await recebidaDaLinha(linha), 3, '120,125 kg = 3 pç');
    assert.strictEqual(daLinha(await itensDoPedido(p.id), barra).saldo_pendente, 360.375, 'faltam 9 pç = 360,375 KG');
    const rec2 = ok(await postRecebimento(p, [itemDaTela(barra, linha, 360.375)]), 201, 'POST 360,375 KG').id;
    await levarAteProcessado(rec2);
    assert.strictEqual(await recebidaDaLinha(linha), 12);
    assert.strictEqual(await estoqueDe(barra), 480.5);
    assert.strictEqual(String(await statusDoPedido(p.id)).toLowerCase(), 'recebido');
  });

  await test('(349g) [RN-349.05] linha sem conversao continua somando a quantidade do estoque (UN em pç; PC em kg sem peso)', async () => {
    const p = await novoPedido([
      { estoque: 'UN', pesoUnitario: 2, compra: 'pc', quantidade: 4, peso: 8 },
      { estoque: 'PC', pesoUnitario: null, compra: 'kg', quantidade: 70 },
    ]);
    const [un, pc] = p.mats;
    const rec = ok(await postRecebimento(p, [itemDaTela(un, p.linha(un), 4), itemDaTela(pc, p.linha(pc), 10)]), 201, 'POST').id;
    await levarAteProcessado(rec);
    assert.strictEqual(await recebidaDaLinha(p.linha(un)), 4);
    assert.strictEqual(await recebidaDaLinha(p.linha(pc)), 10, 'sem peso no cadastro: soma como antes');
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed ? 1 : 0);
})();
