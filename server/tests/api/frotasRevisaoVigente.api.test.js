/**
 * Etapa 356 (Frota, C412) — a revisao que vale e a mais recente de cada veiculo.
 *
 *   RN-356.01  so a manutencao mais recente com proxima revisao (data_manutencao maior; empate, id maior) alerta e conta no cartao
 *              "Manutenção vencida"; a antiga, vencida, para de alertar quando o veiculo ja tem uma mais nova
 *   RN-356.02  a planejada (agendada) nao cala a feita; sem nenhuma feita, a planejada mais recente vale
 *
 * Plano: docs/superpowers/plans/2026-12-14-frotas-etapa356-revisao-vigente-consumo-e-menu.md
 * Executar: cd server && node tests/api/frotasRevisaoVigente.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN } = require('../helpers/frotasTestApp');
const frotasService = require('../../services/frotas/frotasService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const veiculo = async (placa, km) => {
    const r = await gestor('post', '/api/frotas/veiculos', { placa, km_atual: km });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const revisao = async (v, extra) => {
    const r = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: v.id, descricao: 'Revisao', ...extra });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const alertasDe = async (placa) => {
    const r = await gestor('get', '/api/frotas/alertas');
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.filter((a) => a.tipo === 'manutencao' && a.titulo === `Manutenção — ${placa}`);
  };
  const cartao = async () => {
    ctx.limparCacheDashboard();
    const r = await gestor('get', '/api/frotas/dashboard?refresh=1');
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.manutencoesVencidas;
  };
  return { ctx, gestor, veiculo, revisao, alertasDe, cartao };
}

test('RN-356.01 a revisao antiga vencida para de alertar quando o mesmo veiculo tem uma mais nova (alerta e cartao)', async () => {
  const { veiculo, revisao, alertasDe, cartao } = await montar();
  const car = await veiculo('REV0001', 12000);
  const antiga = await revisao(car, { data_manutencao: '2026-06-01', proxima_revisao_km: 10000 });
  const so = await alertasDe('REV0001');
  assert.deepStrictEqual(so.map((a) => [a.referencia_id, a.severidade]), [[antiga.id, 'critico']], 'controle: sozinha, a antiga alerta');
  assert.strictEqual(await cartao(), 1, 'controle: o cartao conta o carro');
  const nova = await revisao(car, { data_manutencao: '2026-12-01', proxima_revisao_km: 20000 });
  assert.deepStrictEqual(await alertasDe('REV0001'), [], 'a nova (proxima 20.000, faltam 8.000) vale: nada alerta');
  assert.strictEqual(await cartao(), 0, 'o cartao tambem deixa de contar');
  // metade positiva: a vigente, quando vence, alerta — e e ela (a nova) que aparece
  const outro = await veiculo('REV0002', 19800);
  await revisao(outro, { data_manutencao: '2026-06-01', proxima_revisao_km: 50000 });
  const vencendo = await revisao(outro, { data_manutencao: '2026-12-01', proxima_revisao_km: 20000 });
  assert.deepStrictEqual((await alertasDe('REV0002')).map((a) => a.referencia_id), [vencendo.id], 'a mais nova, a 200 km, alerta');
  assert.ok(nova.id);
});

test('RN-356.01 a mais recente e pela data da manutencao, nao pela ordem de lancamento; empate pela ultima lancada', async () => {
  const { veiculo, revisao, alertasDe } = await montar();
  const car = await veiculo('REV0003', 12000);
  await revisao(car, { data_manutencao: '2026-12-01', proxima_revisao_km: 20000 });
  // lancada depois, mas feita antes (lancamento atrasado): nao vale
  await revisao(car, { data_manutencao: '2026-05-01', proxima_revisao_km: 10000 });
  assert.deepStrictEqual(await alertasDe('REV0003'), [], 'a de dezembro vale, mesmo lancada antes');
  const outro = await veiculo('REV0004', 12000);
  await revisao(outro, { data_manutencao: '2026-12-01', proxima_revisao_km: 30000 });
  const ultima = await revisao(outro, { data_manutencao: '2026-12-01', proxima_revisao_km: 11000 });
  assert.deepStrictEqual((await alertasDe('REV0004')).map((a) => a.referencia_id), [ultima.id], 'mesmo dia: a ultima lancada vale');
});

test('RN-356.01 manutencao sem proxima revisao (uma corretiva) nao cala a revisao', async () => {
  const { veiculo, revisao, alertasDe } = await montar();
  const car = await veiculo('REV0005', 12000);
  const rev = await revisao(car, { data_manutencao: '2026-06-01', proxima_revisao_km: 10000 });
  await revisao(car, { data_manutencao: '2026-12-01', tipo: 'corretiva', descricao: 'Pneu' });
  assert.deepStrictEqual((await alertasDe('REV0005')).map((a) => a.referencia_id), [rev.id]);
});

test('RN-356.02 a planejada nao cala a feita; sem feita, a planejada mais recente vale', async () => {
  const { veiculo, revisao, alertasDe, cartao } = await montar();
  const car = await veiculo('REV0006', 12000);
  const feita = await revisao(car, { data_manutencao: '2026-06-01', proxima_revisao_km: 10000, status: 'concluida' });
  await revisao(car, { data_manutencao: '2026-12-20', proxima_revisao_km: 20000, status: 'agendada' });
  assert.deepStrictEqual((await alertasDe('REV0006')).map((a) => a.referencia_id), [feita.id], 'a planejada nao tira o alerta da feita');
  assert.strictEqual(await cartao(), 1);
  const so = await veiculo('REV0007', 12000);
  await revisao(so, { data_manutencao: '2026-06-01', proxima_revisao_km: 30000, status: 'agendada' });
  const planejada = await revisao(so, { data_manutencao: '2026-07-01', proxima_revisao_km: 11000, status: 'agendada' });
  assert.deepStrictEqual((await alertasDe('REV0007')).map((a) => a.referencia_id), [planejada.id], 'so planejadas: a mais recente');
});

test('RN-356.01 pelo servico (getAlertas com o hoje fixo): revisao por data, a antiga vencida some', async () => {
  const { ctx, veiculo, revisao } = await montar();
  const car = await veiculo('REV0008', 100);
  await revisao(car, { data_manutencao: '2026-01-10', proxima_revisao_data: '2026-07-10' });
  const hoje = '2026-12-14';
  const de = async () => (await frotasService.getAlertas(ctx.db, hoje)).filter((a) => a.tipo === 'manutencao' && a.titulo.endsWith('REV0008'));
  assert.strictEqual((await de()).length, 1, 'controle: a de julho venceu');
  await revisao(car, { data_manutencao: '2026-07-12', proxima_revisao_data: '2027-01-12' });
  assert.deepStrictEqual(await de(), [], 'a nova (janeiro de 2027, fora dos 15 dias) vale');
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ok  ${nome}`); } catch (e) { failed += 1; console.log(`  FALHOU  ${nome}\n    ${e.stack}`); }
  }
  console.log(`\nfrotasRevisaoVigente: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})();
