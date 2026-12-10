/**
 * Etapa 328 (Frota D22) — o portal com a lista de veiculos atualizada. A tela rele o /portal/inicio ao abrir a Saida; este arquivo
 * prova pela rota real o que ela consome e a recusa de quem ficou com a lista velha.
 *
 *   RN-328.04  o /portal/inicio relido depois da manutencao em andamento traz o veiculo com status 'manutencao' (e de volta 'ativo'
 *              depois da conclusao) — e o que a tela usa para marcar "(em manutenção — indisponível)"
 *   RN-328.05  a Saida com a lista velha (veiculo escolhido antes da manutencao) e recusada: 409 "Veículo em manutenção. Fale com o
 *              gestor da frota.", nenhum registro nem viagem gravados
 *
 * Plano: docs/superpowers/plans/2026-12-10-frotas-etapa328-portal-veiculos-atualizados.md
 * Executar: cd server && node tests/api/frotasPortalVeiculosAtualizados.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA } = require('../helpers/frotasTestApp');
const { dbGet } = require('../../services/frotas/db');
const { ITENS_CHECKLIST } = require('../../services/frotas/schema');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG_PORTAL_MANUTENCAO = 'Veículo em manutenção. Fale com o gestor da frota.';
const todosOk = () => Object.fromEntries(ITENS_CHECKLIST.map((i) => [i.chave, 'OK']));

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const ana = ctx.como(MOTORISTA);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'POV0001', km_atual: 1000 })).body;
  assert.strictEqual((await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id })).status, 201);
  const destino = (await gestor('post', '/api/frotas/destinos', { nome: 'Cliente Z', sem_endereco: true })).body;
  const doInicio = async () => {
    const r = await ana('get', '/api/frotas/portal/inicio');
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.veiculos.find((v) => v.id === car.id);
  };
  const saida = () => ana('post', '/api/frotas/portal/registros', {
    tipo: 'saida', veiculo_id: car.id, km: 1000, data: '2026-12-10', horario: '07:15', nivel_combustivel: 'cheio',
    itens: todosOk(), destino_id: destino.id, finalidade: 'Entrega',
  });
  const contar = async (tabela) => (await dbGet(ctx.db, `SELECT COUNT(*) AS n FROM ${tabela}`)).n;
  return { ctx, gestor, ana, car, doInicio, saida, contar };
}

test('RN-328.04 o /portal/inicio relido acompanha a manutencao (manutencao -> ativo)', async () => {
  const { gestor, car, doInicio } = await montar();
  assert.strictEqual((await doInicio()).status, 'ativo', 'controle: a lista da abertura do painel');
  const m = (await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' })).body;
  assert.strictEqual((await doInicio()).status, 'manutencao', 'relida depois da manutencao em andamento');
  const r = await gestor('put', `/api/frotas/manutencoes/${m.id}`, { ...m, veiculos_alterados: undefined, veiculos_mantidos: undefined, status: 'concluida' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await doInicio()).status, 'ativo', 'relida depois da conclusao');
});

test('RN-328.05 a Saida com a lista velha e recusada com a frase literal; nada gravado; depois da conclusao passa', async () => {
  const { gestor, car, doInicio, saida, contar } = await montar();
  assert.strictEqual((await doInicio()).status, 'ativo'); // o motorista abriu o painel: o carro estava livre
  const m = (await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' })).body;
  const r = await saida(); // escolheu o carro na lista velha
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, MSG_PORTAL_MANUTENCAO);
  assert.strictEqual(await contar('frotas_checklists'), 0, 'nenhum registro');
  assert.strictEqual(await contar('frotas_viagens'), 0, 'nenhuma viagem');
  await gestor('put', `/api/frotas/manutencoes/${m.id}`, { ...m, veiculos_alterados: undefined, veiculos_mantidos: undefined, status: 'concluida' });
  const ok = await saida();
  assert.strictEqual(ok.status, 201, `controle: liberado, a saida passa — ${JSON.stringify(ok.body)}`);
});

(async () => {
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ok  ${name}`); } catch (e) { failed++; console.log(`  FALHOU  ${name}\n        ${e.message}`); }
  }
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed ? 1 : 0);
})();
