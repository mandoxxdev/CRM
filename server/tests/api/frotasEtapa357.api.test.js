/**
 * Etapa 357 (Frota) — o km menor pergunta nas telas do gestor (B36/D10) e o consumo esperado da maquina (D12).
 *
 *   RN-357.01  criar pelo gestor (abastecimento, viagem, manutencao) com leitura menor que a atual -> 409 com o code e a frase do portal;
 *              nada gravado. km contra km_atual, horimetro contra horimetro_atual; na viagem, a ultima leitura (retorno; senao saida)
 *   RN-357.02  o mesmo corpo com confirmar_km_menor: true grava; outro valor (string 'true') nao confirma
 *   RN-357.03  editar (PUT) nao pergunta
 *   RN-357.04  o motorista pela rota do gestor tambem leva a pergunta (B37 mudou); o portal pergunta uma vez so
 *   RN-357.05  as recusas duras vem antes (litros 400, retorno menor que a saida 400)
 *   RN-357.07  consumo_lh_esperado: opcional; vazio grava nulo e apaga no PUT; > 0 grava; o resto 400 "Consumo esperado (L/h) inválido"
 *   RN-357.08  alerta "Consumo baixo" da maquina: abastecimento com L/h < 50% do esperado (consumoMaquinaAbaixoDoEsperado); sem o
 *              esperado, nada; no limiar (50%), nada
 *   Integracao (T5): maquina cadastrada com o esperado -> abastecimento do gestor (com a pergunta e a confirmacao) e do portal -> alerta
 *              no painel; apagar o esperado pelo PUT -> some
 *
 * Plano: docs/superpowers/plans/2026-12-14-frotas-etapa357-km-menor-no-gestor-e-consumo-da-maquina.md
 * Executar: cd server && node tests/api/frotasEtapa357.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA } = require('../helpers/frotasTestApp');
const { dbGet } = require('../../services/frotas/db');
const frotasService = require('../../services/frotas/frotasService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG_KM = 'KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de salvar.';
const MSG_HOR = 'Horímetro menor que o atual do veículo (125 h). Confira o painel antes de salvar.';

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const ana = ctx.como(MOTORISTA);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'KMG0001', km_atual: 1800 })).body;
  const maq = (await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0357', tipo_medicao: 'horimetro', horimetro_atual: 125 })).body;
  const mot = (await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id })).body;
  const contar = async (tabela) => (await dbGet(ctx.db, `SELECT COUNT(*) AS n FROM ${tabela}`)).n;
  const veic = async (id) => dbGet(ctx.db, 'SELECT km_atual, horimetro_atual FROM frotas_veiculos WHERE id = ?', [id]);
  return { ctx, gestor, ana, car, maq, mot, contar, veic };
}
const recusa = (r, code, msg) => {
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.deepStrictEqual([r.body.code, r.body.error], [code, msg]);
};

test('RN-357.01/02 abastecimento do gestor: km menor pergunta, nada gravado; confirmado grava', async () => {
  const { gestor, car, contar, veic } = await montar();
  const corpo = { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-12-01', km_abastecimento: 900 };
  recusa(await gestor('post', '/api/frotas/abastecimentos', corpo), 'KM_MENOR_QUE_ATUAL', MSG_KM);
  assert.strictEqual(await contar('frotas_abastecimentos'), 0, 'nada gravado');
  recusa(await gestor('post', '/api/frotas/abastecimentos', { ...corpo, confirmar_km_menor: 'true' }), 'KM_MENOR_QUE_ATUAL', MSG_KM);
  const ok = await gestor('post', '/api/frotas/abastecimentos', { ...corpo, confirmar_km_menor: true });
  assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
  assert.strictEqual((await veic(car.id)).km_atual, 1800, 'o km do veiculo nao desce');
  // metade positiva: igual ou maior nao pergunta
  const igual = await gestor('post', '/api/frotas/abastecimentos', { ...corpo, km_abastecimento: 1800, data_abastecimento: '2026-12-02' });
  assert.strictEqual(igual.status, 201, JSON.stringify(igual.body));
});

test('RN-357.01 a maquina: horimetro menor pergunta com a frase do horimetro', async () => {
  const { gestor, maq, contar } = await montar();
  const corpo = { veiculo_id: maq.id, litros: 10, data_abastecimento: '2026-12-01', horimetro_abastecimento: 100 };
  recusa(await gestor('post', '/api/frotas/abastecimentos', corpo), 'HORIMETRO_MENOR_QUE_ATUAL', MSG_HOR);
  assert.strictEqual(await contar('frotas_abastecimentos'), 0);
  assert.strictEqual((await gestor('post', '/api/frotas/abastecimentos', { ...corpo, confirmar_km_menor: true })).status, 201);
});

test('RN-357.01 viagem: vale a ultima leitura (retorno; sem ele, a saida); manutencao: o km da manutencao', async () => {
  const { gestor, car, contar } = await montar();
  // retorno 1900 >= 1800: a saida menor (1500) nao pergunta — a ultima leitura e a que conta
  const longa = await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, status: 'concluida', km_saida: 1500, km_retorno: 1900 });
  assert.strictEqual(longa.status, 201, JSON.stringify(longa.body));
  // agora o carro esta em 1900: so com a saida menor pergunta
  recusa(await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 1000 }), 'KM_MENOR_QUE_ATUAL',
    'KM menor que o atual do veículo (1.900 km). Confira o hodômetro antes de salvar.');
  recusa(await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, status: 'concluida', km_saida: 1000, km_retorno: 1200 }),
    'KM_MENOR_QUE_ATUAL', 'KM menor que o atual do veículo (1.900 km). Confira o hodômetro antes de salvar.');
  assert.strictEqual(await contar('frotas_viagens'), 1, 'so a primeira gravou');
  assert.strictEqual((await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 1000, confirmar_km_menor: true })).status, 201);
  recusa(await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Oleo', km_manutencao: 1000 }), 'KM_MENOR_QUE_ATUAL',
    'KM menor que o atual do veículo (1.900 km). Confira o hodômetro antes de salvar.');
  assert.strictEqual(await contar('frotas_manutencoes'), 0);
  const conf = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Oleo', km_manutencao: 1000, confirmar_km_menor: true });
  assert.strictEqual(conf.status, 201, JSON.stringify(conf.body));
  // a proxima revisao e futura: nao conta
  const prox = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Revisao', proxima_revisao_km: 100 });
  assert.strictEqual(prox.status, 201, JSON.stringify(prox.body));
});

test('RN-357.03 editar (PUT) nao pergunta', async () => {
  const { gestor, car } = await montar();
  const a = (await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-12-01', km_abastecimento: 1800 })).body;
  const r = await gestor('put', `/api/frotas/abastecimentos/${a.id}`, { km_abastecimento: 1700 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.km_abastecimento, 1700);
});

test('RN-357.04 o motorista pela rota do gestor tambem leva a pergunta; o portal pergunta uma vez so', async () => {
  const { ana, car, contar } = await montar();
  recusa(await ana('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-12-01', km_abastecimento: 900 }),
    'KM_MENOR_QUE_ATUAL', MSG_KM);
  const portal = { veiculo_id: car.id, km: 900, litros: 10, data: '2026-12-01' };
  recusa(await ana('post', '/api/frotas/portal/abastecimentos', portal), 'KM_MENOR_QUE_ATUAL', MSG_KM);
  const ok = await ana('post', '/api/frotas/portal/abastecimentos', { ...portal, confirmar_km_menor: true });
  assert.strictEqual(ok.status, 201, 'a confirmacao do portal basta (o servico nao pergunta de novo)');
  assert.strictEqual(await contar('frotas_abastecimentos'), 1);
});

test('RN-357.05 as recusas duras vem antes da pergunta', async () => {
  const { gestor, car } = await montar();
  const semLitros = await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: -1, data_abastecimento: '2026-12-01', km_abastecimento: 900 });
  assert.strictEqual(semLitros.status, 400, JSON.stringify(semLitros.body));
  const torto = await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 900, km_retorno: 800 });
  assert.strictEqual(torto.status, 400, JSON.stringify(torto.body));
  assert.match(torto.body.error, /menor que o KM da saída/);
});

test('RN-357.07 consumo esperado (L/h): opcional, apaga no PUT, recusa o torto', async () => {
  const { gestor, maq } = await montar();
  assert.strictEqual((await gestor('get', `/api/frotas/veiculos/${maq.id}`)).body.consumo_lh_esperado, null, 'nasce vazio');
  let r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, { consumo_lh_esperado: '4.5' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.consumo_lh_esperado, 4.5);
  r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, { modelo: 'Retro' });
  assert.strictEqual(r.body.consumo_lh_esperado, 4.5, 'ausente mantem');
  for (const torto of ['abc', '4,5', -1, 0]) {
    const x = await gestor('put', `/api/frotas/veiculos/${maq.id}`, { consumo_lh_esperado: torto });
    assert.deepStrictEqual([x.status, x.body.error], [400, 'Consumo esperado (L/h) inválido'], `torto: ${torto}`);
  }
  r = await gestor('put', `/api/frotas/veiculos/${maq.id}`, { consumo_lh_esperado: null });
  assert.strictEqual(r.body.consumo_lh_esperado, null, 'null apaga');
  const novo = await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0358', tipo_medicao: 'horimetro', consumo_lh_esperado: 6 });
  assert.strictEqual(novo.body.consumo_lh_esperado, 6);
  assert.strictEqual((await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0359', consumo_lh_esperado: 'x' })).status, 400);
});

test('RN-357.08 a regra do limiar numa funcao so: abaixo de 50% alerta; no limiar e sem esperado, nao', async () => {
  const f = frotasService.consumoMaquinaAbaixoDoEsperado;
  assert.strictEqual(frotasService.LIMIAR_CONSUMO_MAQUINA, 0.5);
  assert.deepStrictEqual([f(1.99, 4), f(2, 4), f(3, 4), f(1, null), f(null, 4), f(1, 0)], [true, false, false, false, false, false]);
});

test('Integracao (T5): maquina com esperado -> abastecimentos (gestor com a pergunta, portal) -> alerta no painel; apagar o esperado -> some', async () => {
  const { ctx, gestor, ana, maq } = await montar();
  await gestor('put', `/api/frotas/veiculos/${maq.id}`, { consumo_lh_esperado: 4 });
  const hoje = require('../../services/diaLocal').hojeLocalISO();
  const dia = (n) => { const d = new Date(`${hoje}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  // gestor: 125 h (o atual) — sem pergunta; o portal: 135 h com 8 L
  assert.strictEqual((await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: maq.id, litros: 30, data_abastecimento: dia(10), horimetro_abastecimento: 125 })).status, 201);
  assert.strictEqual((await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: maq.id, horimetro: 135, litros: 8, data: dia(2) })).status, 201);
  // um lancamento atrasado pelo gestor: pergunta; confirmado, 130 h com 12 L entre 125 e 135 (12 / 5 = 2,4 L/h, acima do limiar de 2);
  // o de 135 h passa a contar 5 h: 8 / 5 = 1,6 L/h (< 2) -> alerta
  const atrasado = { veiculo_id: maq.id, litros: 12, data_abastecimento: dia(5), horimetro_abastecimento: 130 };
  recusa(await gestor('post', '/api/frotas/abastecimentos', atrasado), 'HORIMETRO_MENOR_QUE_ATUAL',
    'Horímetro menor que o atual do veículo (135 h). Confira o painel antes de salvar.');
  assert.strictEqual((await gestor('post', '/api/frotas/abastecimentos', { ...atrasado, confirmar_km_menor: true })).status, 201);
  ctx.limparCacheDashboard();
  const painel = (await gestor('get', '/api/frotas/dashboard?refresh=1')).body;
  const consumo = painel.alertas.filter((a) => a.tipo === 'consumo' && a.titulo === 'Consumo baixo — MAQ0357');
  const [dd, mm, aa] = [dia(2).slice(8, 10), dia(2).slice(5, 7), dia(2).slice(0, 4)];
  assert.deepStrictEqual(consumo.map((a) => [a.severidade, a.descricao]),
    [['medio', `Abastecimento de ${dd}/${mm}/${aa}: 1,60 L/h (esperado 4,00 L/h)`]], 'so o de 135 h (o de 130 h, 2,4 L/h, nao)');
  // apagar o esperado pelo PUT (a tela manda null): o alerta some
  assert.strictEqual((await gestor('put', `/api/frotas/veiculos/${maq.id}`, { consumo_lh_esperado: null })).status, 200);
  ctx.limparCacheDashboard();
  const depois = (await gestor('get', '/api/frotas/dashboard?refresh=1')).body.alertas.filter((a) => a.tipo === 'consumo');
  assert.deepStrictEqual(depois, [], 'sem o esperado, sem alerta');
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ok  ${nome}`); } catch (e) { failed += 1; console.log(`  FALHOU  ${nome}\n    ${e.stack}`); }
  }
  console.log(`\nfrotasEtapa357: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})();
