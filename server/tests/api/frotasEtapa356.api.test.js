/**
 * Etapa 356 (Frota) — o consumo em Meus registros (D13) e o perfil do servidor em toda resposta (C22).
 *
 *   RN-356.04  GET /portal/meus-registros: cada abastecimento traz consumo_medio (km/L) e consumo_litros_hora (L/h) — o calculo do gestor
 *              (o anterior e procurado entre todas as linhas do veiculo, inclusive as que o gestor lancou); os mesmos numeros da lista
 *              do gestor
 *   RN-356.05  toda resposta do Frota leva o cabecalho X-Frota-Perfil (o perfil de quem pediu), exposto ao navegador — na lista (200) e
 *              no 403 do perfil
 *   Integracao (T5): o gestor tira o Administrador de Frota em Perfis de acesso (rota real) -> o pedido seguinte da pessoa, pelo login
 *              REAL (comLoginReal), ja leva CONSULTA no cabecalho; entrando pelo servico (definirPerfil) tambem
 *
 * Plano: docs/superpowers/plans/2026-12-14-frotas-etapa356-revisao-vigente-consumo-e-menu.md
 * Executar: cd server && node tests/api/frotasEtapa356.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, comLoginReal, ADMIN, MOTORISTA, CONSULTA } = require('../helpers/frotasTestApp');
const { dbRun } = require('../../services/frotas/db');
const perfisService = require('../../services/frotas/perfisService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const ana = ctx.como(MOTORISTA);
  assert.strictEqual((await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id })).status, 201);
  return { ctx, gestor, ana };
}

test('RN-356.04 Meus registros traz km/L do carro e L/h da maquina, iguais aos da lista do gestor', async () => {
  const { gestor, ana } = await montar();
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'CON0001', km_atual: 1000 })).body;
  const maq = (await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0356', tipo_medicao: 'horimetro', horimetro_atual: 100 })).body;
  // carro: 1000 -> 1400 km com 40 L = 10 km/L; o primeiro (sem anterior) fica sem consumo
  let r = await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: car.id, km: 1000, litros: 30, data: '2026-12-10' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  r = await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: car.id, km: 1400, litros: 40, data: '2026-12-12' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  // maquina: o anterior foi lancado pelo GESTOR (fora do escopo dela) — 100 h -> 108 h com 20 L = 2,5 L/h
  r = await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: maq.id, horimetro_abastecimento: 100, litros: 15, data_abastecimento: '2026-12-09' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  r = await ana('post', '/api/frotas/portal/abastecimentos', { veiculo_id: maq.id, horimetro: 108, litros: 20, data: '2026-12-13' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));

  const meus = await ana('get', '/api/frotas/portal/meus-registros');
  assert.strictEqual(meus.status, 200, JSON.stringify(meus.body));
  const par = (a) => [a.litros, a.consumo_medio, a.consumo_litros_hora];
  assert.deepStrictEqual(meus.body.abastecimentos.map(par), [[20, null, 2.5], [40, 10, null], [30, null, null]],
    'L/h da maquina contra o anterior do gestor; km/L do carro; o primeiro sem consumo');
  const lista = (await gestor('get', '/api/frotas/abastecimentos')).body;
  for (const a of meus.body.abastecimentos) {
    const g = lista.find((x) => x.id === a.id);
    assert.deepStrictEqual([a.consumo_medio, a.consumo_litros_hora], [g.consumo_medio, g.consumo_litros_hora], `o mesmo calculo do gestor (${a.id})`);
  }
});

test('RN-356.05 o cabecalho X-Frota-Perfil vai na lista (200), no 403 do perfil e e exposto ao navegador', async () => {
  const { ctx } = await montar();
  const lista = await ctx.como(CONSULTA)('get', '/api/frotas/veiculos');
  assert.strictEqual(lista.status, 200);
  assert.strictEqual(lista.headers['x-frota-perfil'], 'CONSULTA');
  assert.ok(/X-Frota-Perfil/.test(String(lista.headers['access-control-expose-headers'] || '')), 'exposto ao navegador');
  const recusa = await ctx.como(CONSULTA)('get', '/api/frotas/perfis-usuario');
  assert.strictEqual(recusa.status, 403);
  assert.strictEqual(recusa.headers['x-frota-perfil'], 'CONSULTA', 'o 403 tambem leva');
  assert.strictEqual((await ctx.como(ADMIN)('get', '/api/frotas/veiculos')).headers['x-frota-perfil'], 'ADMIN_FROTA');
  assert.strictEqual((await ctx.como(MOTORISTA)('get', '/api/frotas/portal/inicio')).headers['x-frota-perfil'], 'MOTORISTA');
});

test('Integracao (T5): tirar o Administrador de Frota pela rota -> o pedido seguinte (login real) leva CONSULTA; pelo servico tambem', async () => {
  const { ctx } = await montar();
  await dbRun(ctx.db, `INSERT INTO usuarios (id, nome, email, ativo, role, is_superadmin, admin_modulos, is_oculto) VALUES
    (6, 'Fabio AdminModulo', 'fabio@x.com', 1, 'usuario', 0, '["frota"]', 0),
    (7, 'Gina AdminModulo', 'gina@x.com', 1, 'usuario', 0, '["frota"]', 0)`);
  const login = await comLoginReal(ctx);
  const fabio = login.como(6);
  assert.strictEqual((await fabio('get', '/api/frotas/veiculos')).headers['x-frota-perfil'], 'ADMIN_FROTA', 'controle: ainda admin');
  const put = await ctx.como(ADMIN)('put', '/api/frotas/perfis-usuario/6', { perfil: 'CONSULTA' });
  assert.strictEqual(put.status, 200, JSON.stringify(put.body));
  const depois = await fabio('get', '/api/frotas/veiculos');
  assert.strictEqual(depois.status, 200, 'Consulta continua lendo a lista');
  assert.strictEqual(depois.headers['x-frota-perfil'], 'CONSULTA', 'o pedido seguinte ja leva o perfil novo');
  // pelo servico
  const gina = login.como(7);
  assert.strictEqual((await gina('get', '/api/frotas/destinos')).headers['x-frota-perfil'], 'ADMIN_FROTA');
  await perfisService.definirPerfil(ctx.db, 7, { perfil: 'MOTORISTA' }, ADMIN);
  assert.strictEqual((await gina('get', '/api/frotas/destinos')).headers['x-frota-perfil'], 'MOTORISTA');
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ok  ${nome}`); } catch (e) { failed += 1; console.log(`  FALHOU  ${nome}\n    ${e.stack}`); }
  }
  console.log(`\nfrotasEtapa356: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})();
