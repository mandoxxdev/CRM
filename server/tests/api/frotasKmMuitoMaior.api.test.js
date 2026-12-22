/**
 * Continuacao 2 (Etapa 380, item 5; C16 da Frota) — no portal, o km (ou horimetro) MUITO MAIOR que o ultimo registrado pergunta antes de
 * gravar, como o menor (RN-F3.01). Um km digitado a mais (18.000 num carro de 1.800) virava o km_atual do veiculo e todo lancamento certo
 * depois perguntava "KM menor que o atual".
 *
 *   RN-380.05  salto acima do limite (KM_SALTO_QUE_PERGUNTA = 2.000 km; HORAS_SALTO_QUE_PERGUNTA = 200 h) -> 409 com code proprio, nada gravado
 *   RN-380.06  confirmar_km_menor: true (so o booleano, o mesmo campo do menor) grava; o veiculo sobe para o numero confirmado
 *   RN-380.07  nao pergunta: no limite exato, no primeiro lancamento (atual 0), nas telas do gestor; as recusas duras vem antes (RN-F3.03)
 *
 * Os numeros e as frases estao escritos no teste (nao montados a partir da constante).
 * Executar: cd server && node tests/api/frotasKmMuitoMaior.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA } = require('../helpers/frotasTestApp');
const { dbGet } = require('../../services/frotas/db');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const CHAVES = ['pneus_estepe', 'farois_lanternas', 'setas_luz_freio', 'parabrisa_vidros', 'espelhos_retrovisores',
  'limpadores_agua', 'oleo_motor', 'arrefecimento', 'freios', 'buzina_cintos', 'documentos_equipamentos', 'carroceria_carga'];
const todosOk = () => Object.fromEntries(CHAVES.map((k) => [k, 'OK']));

let ctx;
const ana = (m, u, c) => ctx.como(MOTORISTA)(m, u, c);
const gestor = (m, u, c) => ctx.como(ADMIN)(m, u, c);
const conta = async (sql, p = []) => (await dbGet(ctx.db, sql, p)).n;
const veic = (id) => dbGet(ctx.db, 'SELECT km_atual, horimetro_atual FROM frotas_veiculos WHERE id = ?', [id]);
let seq = 0;
const veiculo = async (extra) => {
  const r = await gestor('post', '/api/frotas/veiculos', { placa: `KMM${String(++seq).padStart(4, '0')}`, ...extra });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  return r.body;
};

test('RN-380.05 inspeção: 3.801 num carro de 1.800 -> 409 com a frase e o code, nada gravado; 3.800 (2.000 a mais, o limite) passa', async () => {
  const v = await veiculo({ km_atual: 1800 });
  const antes = await conta('SELECT COUNT(*) n FROM frotas_checklists WHERE veiculo_id = ?', [v.id]);
  const r = await ana('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: v.id, km: 3801, itens: todosOk() });
  assert.deepStrictEqual([r.status, r.body], [409, {
    error: 'KM muito maior que o último registrado no veículo: 3.801 km digitados, 1.800 km registrados (2.001 km a mais). '
      + 'Confira o hodômetro antes de salvar.',
    code: 'KM_MUITO_MAIOR_QUE_ATUAL',
  }]);
  assert.strictEqual(await conta('SELECT COUNT(*) n FROM frotas_checklists WHERE veiculo_id = ?', [v.id]), antes, 'nada gravado');
  assert.strictEqual((await veic(v.id)).km_atual, 1800);
  const limite = await ana('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: v.id, km: 3800, itens: todosOk() });
  assert.strictEqual(limite.status, 201, JSON.stringify(limite.body));
});

test('RN-380.06 abastecimento: 18.000 num carro de 1.800 pergunta; "true", 1 e "sim" não confirmam; true grava e o veículo sobe', async () => {
  const v = await veiculo({ km_atual: 1800 });
  const antes = await conta('SELECT COUNT(*) n FROM frotas_abastecimentos');
  const corpo = { veiculo_id: v.id, km: 18000, litros: 30 };
  const r = await ana('post', '/api/frotas/portal/abastecimentos', corpo);
  assert.deepStrictEqual([r.status, r.body.code], [409, 'KM_MUITO_MAIOR_QUE_ATUAL']);
  assert.strictEqual(r.body.error, 'KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados '
    + '(16.200 km a mais). Confira o hodômetro antes de salvar.');
  for (const torto of ['true', 1, 'sim']) {
    const t = await ana('post', '/api/frotas/portal/abastecimentos', { ...corpo, confirmar_km_menor: torto });
    assert.strictEqual(t.status, 409, `confirmar ${JSON.stringify(torto)} -> ${t.status}`);
  }
  assert.strictEqual(await conta('SELECT COUNT(*) n FROM frotas_abastecimentos'), antes, 'nada gravado');
  const ok = await ana('post', '/api/frotas/portal/abastecimentos', { ...corpo, confirmar_km_menor: true });
  assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
  assert.strictEqual((await veic(v.id)).km_atual, 18000, 'o confirmado vira o km do veículo');
});

test('RN-380.05/06 saída e retorno: os dois perguntam; confirmados, gravam; a recusa dura do retorno vem antes da pergunta', async () => {
  const v = await veiculo({ km_atual: 5000 });
  const saida = { tipo: 'saida', veiculo_id: v.id, km: 9000, itens: todosOk() };
  const s1 = await ana('post', '/api/frotas/portal/registros', saida);
  assert.deepStrictEqual([s1.status, s1.body.code], [409, 'KM_MUITO_MAIOR_QUE_ATUAL']);
  assert.strictEqual(await conta("SELECT COUNT(*) n FROM frotas_viagens WHERE veiculo_id = ? AND status = 'em_andamento'", [v.id]), 0);
  const s2 = await ana('post', '/api/frotas/portal/registros', { ...saida, confirmar_km_menor: true });
  assert.strictEqual(s2.status, 201, JSON.stringify(s2.body));
  // retorno: 8.000 e menor que a saída (9.000) -> 400 duro, mesmo confirmado (RN-F3.03)
  const dura = await ana('post', '/api/frotas/portal/registros', { tipo: 'retorno', km: 8000, itens: todosOk(), confirmar_km_menor: true });
  assert.strictEqual(dura.status, 400, JSON.stringify(dura.body));
  const r1 = await ana('post', '/api/frotas/portal/registros', { tipo: 'retorno', km: 11500, itens: todosOk() });
  assert.deepStrictEqual([r1.status, r1.body.code], [409, 'KM_MUITO_MAIOR_QUE_ATUAL']);
  assert.strictEqual(await conta("SELECT COUNT(*) n FROM frotas_viagens WHERE veiculo_id = ? AND status = 'em_andamento'", [v.id]), 1);
  const r2 = await ana('post', '/api/frotas/portal/registros', { tipo: 'retorno', km: 11500, itens: todosOk(), confirmar_km_menor: true });
  assert.strictEqual(r2.status, 201, JSON.stringify(r2.body));
  assert.strictEqual((await veic(v.id)).km_atual, 11500);
});

test('RN-380.07 primeiro lançamento (km atual 0) não pergunta: 50.000 grava direto', async () => {
  const v = await veiculo({});
  assert.strictEqual(Number((await veic(v.id)).km_atual) || 0, 0);
  const r = await ana('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: v.id, km: 50000, itens: todosOk() });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  assert.strictEqual((await veic(v.id)).km_atual, 50000);
});

test('RN-380.05 horímetro: 321 h numa máquina de 120 h -> 409 HORIMETRO_MUITO_MAIOR_QUE_ATUAL; 320 h (200 a mais) passa', async () => {
  const m = await veiculo({ tipo_medicao: 'horimetro', horimetro_atual: 120 });
  const r = await ana('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: m.id, horimetro: 321, itens: todosOk() });
  assert.deepStrictEqual([r.status, r.body], [409, {
    error: 'Horímetro muito maior que o último registrado no veículo: 321 h digitadas, 120 h registradas (201 h a mais). '
      + 'Confira o painel antes de salvar.',
    code: 'HORIMETRO_MUITO_MAIOR_QUE_ATUAL',
  }]);
  const ok = await ana('post', '/api/frotas/portal/registros', { tipo: 'inspecao', veiculo_id: m.id, horimetro: 320, itens: todosOk() });
  assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
});

test('RN-380.07 as telas do gestor não perguntam o salto (só o menor, Etapa 357): 18.000 num carro de 1.800 grava', async () => {
  const v = await veiculo({ km_atual: 1800 });
  const r = await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: v.id, km_abastecimento: 18000, litros: 30, data_abastecimento: '2026-12-20' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
});

(async () => {
  ctx = await createFrotasTestApp();
  await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: 2 });
  console.log('\nEtapa 380 — km muito maior que o ultimo pergunta no portal\n');
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
  }
  terminou = true;
  console.log(`\nResultado: ${passed} passou, ${failed} falhou\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
