/**
 * Etapa 291 — a conta do Controle de Industrialização (RN-291.10 a .14), escrita ANTES da implementação, como o pedido manda ("peça os
 * testes antes de aceitar a implementação dos cálculos: é a única parte em que um erro silencioso vira um número errado na mão do
 * cliente"). Casos de borda da página 6 do pedido. A função é pura: os valores em centavos inteiros (RN-291.02).
 *
 * Executar: cd server && node tests/api/industrializacaoApuracao.api.test.js
 */
const assert = require('assert');
const { apurar } = require('../../services/industrializacao/apuracao');

let passed = 0; let failed = 0;
function test(nome, fn) {
  try { fn(); passed += 1; console.log('  ✓ ' + nome); } catch (e) { failed += 1; console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

const ordem = (valor_pedido_centavos, deduz = 1) => ({ valor_pedido_centavos, material_deduz_do_pedido: deduz });
const nota = (id, tipo, total) => ({ id, tipo, valor_total_centavos: tipo === 'devolucao' ? -Math.abs(total) : total });
const item = (id, nota_id, orcamento_item_id, qtd, total, status) => ({
  id, nota_id, orcamento_item_id, quantidade_milesimos: qtd * 10000, valor_total_centavos: total,
  vinculo_status: status || (orcamento_item_id ? 'confirmado' : 'sem_orcamento'), descricao: `ITEM ${id}`,
});
const orcItem = (id, qtd, total, descricao = `ORC ${id}`) => ({ id, quantidade_milesimos: qtd * 10000, valor_total_centavos: total, descricao });

test('[RN-291.10/.11] bruto, devolucoes (negativas), liquido, pago e saldo a pagar', () => {
  const r = apurar({
    ordem: ordem(1000000),
    notas: [nota(1, 'venda', 300000), nota(2, 'venda', 200000), nota(3, 'devolucao', 50000)],
    pagamentos: [{ tipo: 'entrada', valor_centavos: 100000 }, { tipo: 'parcela', valor_centavos: 50000 }],
    orcamentos: [], itensNota: [],
  });
  assert.deepStrictEqual(
    [r.material_bruto, r.devolucoes, r.material_liquido, r.total_pago, r.saldo_a_pagar],
    [500000, -50000, 450000, 150000, 1000000 - 150000 - 450000],
  );
});

test('[RN-291.13] devolucao parcial seguida de refaturamento pelo valor exato: as tres notas contam e se anulam', () => {
  const r = apurar({
    ordem: ordem(500000),
    notas: [nota(1, 'venda', 100000), nota(2, 'devolucao', 30000), nota(3, 'venda', 30000)],
    pagamentos: [], orcamentos: [], itensNota: [],
  });
  assert.strictEqual(r.material_bruto, 130000);
  assert.strictEqual(r.devolucoes, -30000);
  assert.strictEqual(r.material_liquido, 100000, 'o refaturamento e a devolucao se anulam, o material fica o da primeira venda');
  assert.strictEqual(r.quantidade_notas, 3, 'nenhuma nota some');
});

test('[RN-291.10] remessa nao entra no material', () => {
  const r = apurar({ ordem: ordem(100000), notas: [nota(1, 'venda', 10000), nota(2, 'remessa', 99999)], pagamentos: [], orcamentos: [], itensNota: [] });
  assert.strictEqual(r.material_liquido, 10000);
});

test('[RN-291.11] material corre por fora (deduz = 0): saldo = pedido - pago, o material fica so como controle', () => {
  const r = apurar({ ordem: ordem(100000, 0), notas: [nota(1, 'venda', 40000)], pagamentos: [{ tipo: 'entrada', valor_centavos: 10000 }], orcamentos: [], itensNota: [] });
  assert.strictEqual(r.saldo_a_pagar, 90000);
  assert.strictEqual(r.material_liquido, 40000);
});

test('[RN-291.11] sem valor do pedido: saldo nulo (pendencia), nunca um numero inventado', () => {
  const r = apurar({ ordem: ordem(null), notas: [nota(1, 'venda', 40000)], pagamentos: [], orcamentos: [], itensNota: [] });
  assert.strictEqual(r.saldo_a_pagar, null);
  assert.ok(r.pendencias.includes('valor_pedido'));
});

test('[RN-291.10] nota com desconto no rodape: a conta usa o TOTAL da nota, nao a soma dos itens', () => {
  const r = apurar({
    ordem: ordem(100000),
    notas: [nota(1, 'venda', 90000)], // itens somam 1000,00; desconto 100,00 no rodape
    pagamentos: [], orcamentos: [],
    itensNota: [item(1, 1, null, 1, 60000), item(2, 1, null, 1, 40000)],
  });
  assert.strictEqual(r.material_bruto, 90000);
});

test('[RN-291.12/.14] total orcado, diferenca, saldo por item acumulado entre notas e negativo quando faturado acima', () => {
  const r = apurar({
    ordem: ordem(5000000),
    notas: [nota(1, 'venda', 300000), nota(2, 'venda', 300000)],
    pagamentos: [],
    orcamentos: [{ id: 10, valor_total_centavos: 400000, itens: [orcItem(101, 260, 260000), orcItem(102, 10, 140000)] }],
    itensNota: [
      item(1, 1, 101, 260, 260000), // 260 kg na primeira nota
      item(2, 2, 101, 260, 260000), // mais 260 kg: 520 faturados contra 260 orcados
      item(3, 1, 102, 4, 40000), // o mesmo item em duas notas, parcial
      item(4, 2, 102, 3, 30000),
      item(5, 2, null, 1, 10000), // fora de orcamento
    ],
  });
  assert.strictEqual(r.total_orcado, 400000);
  assert.strictEqual(r.diferenca, 600000 - 400000, 'positiva nao e erro');
  const s101 = r.saldos_orcamento.find((s) => s.orcamento_item_id === 101);
  const s102 = r.saldos_orcamento.find((s) => s.orcamento_item_id === 102);
  assert.deepStrictEqual([s101.orcado_milesimos, s101.faturado_milesimos, s101.saldo_milesimos], [2600000, 5200000, -2600000]);
  assert.deepStrictEqual([s102.faturado_milesimos, s102.saldo_milesimos], [70000, 30000], 'acumulado entre notas, nao por nota');
  const acima = r.fora_do_orcado.filter((f) => f.motivo === 'acima_do_orcado');
  const sem = r.fora_do_orcado.filter((f) => f.motivo === 'sem_orcamento');
  assert.deepStrictEqual(acima.map((f) => f.orcamento_item_id), [101]);
  assert.deepStrictEqual(sem.map((f) => f.nota_item_id), [5]);
});

test('[RN-291.14] item de nota de devolucao baixa o faturado do item do orcamento', () => {
  const r = apurar({
    ordem: ordem(100000),
    notas: [nota(1, 'venda', 100000), nota(2, 'devolucao', 30000)],
    pagamentos: [],
    orcamentos: [{ id: 10, valor_total_centavos: 100000, itens: [orcItem(101, 10, 100000)] }],
    itensNota: [item(1, 1, 101, 10, 100000), item(2, 2, 101, 3, 30000)],
  });
  const s = r.saldos_orcamento.find((x) => x.orcamento_item_id === 101);
  assert.deepStrictEqual([s.faturado_milesimos, s.saldo_milesimos], [70000, 30000]);
});

test('[RN-291.16] item sem orcamento nao bloqueia a apuracao (o saldo sai mesmo assim)', () => {
  const r = apurar({ ordem: ordem(100000), notas: [nota(1, 'venda', 10000)], pagamentos: [], orcamentos: [], itensNota: [item(1, 1, null, 1, 10000)] });
  assert.strictEqual(r.saldo_a_pagar, 90000);
  assert.strictEqual(r.fora_do_orcado.length, 1);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
