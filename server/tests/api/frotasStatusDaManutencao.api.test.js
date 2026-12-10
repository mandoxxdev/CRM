/**
 * Etapa 327 (Frota D21) — o status da manutencao conferido ao salvar.
 *
 *   RN-327.01  POST: status fora de agendada / em_andamento / concluida -> 400 com os tres aceitos, nada gravado; vazio -> concluida;
 *              aparado (' em_andamento ') grava o da lista e poe o veiculo em manutencao
 *   RN-327.02  PUT: status trocado para fora da lista -> 400, nada gravado (nem o resto do formulario, nem o veiculo)
 *   RN-327.03  PUT: manutencao antiga com status fora da lista continua editavel sem trocar o status (igual ao gravado passa); vazio mantem
 *   RN-327.04  PUT: trocar o antigo para um da lista grava; a regua de sempre (RN-F14.13) continua
 *
 * Plano: docs/superpowers/plans/2026-12-10-frotas-etapa327-status-da-manutencao.md
 * Executar: cd server && node tests/api/frotasStatusDaManutencao.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA } = require('../helpers/frotasTestApp');
const { dbGet, dbRun } = require('../../services/frotas/db');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG = 'Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída).';

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'SMA0001', km_atual: 1000 })).body;
  const veic = async () => (await dbGet(ctx.db, 'SELECT status FROM frotas_veiculos WHERE id = ?', [car.id])).status;
  const contar = async () => (await dbGet(ctx.db, 'SELECT COUNT(*) AS n FROM frotas_manutencoes')).n;
  const lancar = (corpo = {}, quem = gestor) => quem('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Freio', ...corpo });
  const editar = (m, mud, quem = gestor) => quem('put', `/api/frotas/manutencoes/${m.id}`, { ...m, veiculos_alterados: undefined, veiculos_mantidos: undefined, ...mud });
  const ler = async (id) => dbGet(ctx.db, 'SELECT * FROM frotas_manutencoes WHERE id = ?', [id]);
  return { ctx, gestor, car, veic, contar, lancar, editar, ler };
}

test('RN-327.01 POST com status fora da lista -> 400 literal, nada gravado, veiculo fica ativo', async () => {
  const { veic, contar, lancar } = await montar();
  for (const s of ['em andamento', 'Concluida', 'cancelada', 'EM_ANDAMENTO', '   ', 5]) {
    const r = await lancar({ status: s });
    assert.strictEqual(r.status, 400, `status ${JSON.stringify(s)}: ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, MSG, `mensagem literal para ${JSON.stringify(s)}`);
  }
  assert.strictEqual(await contar(), 0, 'nada gravado');
  assert.strictEqual(await veic(), 'ativo');
});

test('RN-327.01 POST: os tres da lista gravam; vazio/ausente -> concluida; aparado grava o da lista e poe em manutencao', async () => {
  const { veic, lancar } = await montar();
  for (const s of ['agendada', 'concluida']) {
    const r = await lancar({ status: s });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.status, s);
  }
  for (const s of [undefined, null, '']) {
    const r = await lancar({ status: s });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.status, 'concluida', `vazio ${JSON.stringify(s)} -> concluida`);
  }
  assert.strictEqual(await veic(), 'ativo', 'controle: nenhuma em andamento ainda');
  const r = await lancar({ status: ' em_andamento ' });
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  assert.strictEqual(r.body.status, 'em_andamento', 'gravado aparado');
  assert.strictEqual(await veic(), 'manutencao', 'aparado conta como em andamento');
});

test('RN-327.02 PUT trocando para fora da lista -> 400 literal; nada do formulario gravado, veiculo nao mexe', async () => {
  const { veic, lancar, editar, ler } = await montar();
  const m = (await lancar({ status: 'em_andamento' })).body;
  assert.strictEqual(await veic(), 'manutencao');
  const r = await editar(m, { status: 'finalizada', custo: 999 });
  assert.strictEqual(r.status, 400, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, MSG);
  const depois = await ler(m.id);
  assert.strictEqual(depois.status, 'em_andamento');
  assert.strictEqual(depois.custo, 0, 'o custo nao gravou');
  assert.strictEqual(await veic(), 'manutencao', 'o veiculo continua em manutencao (nao contou como saida de em andamento)');
});

test('RN-327.03 PUT de manutencao antiga com status fora da lista: editar o resto sem trocar o status grava (o antigo fica)', async () => {
  const { ctx, lancar, editar, ler } = await montar();
  const m = (await lancar({ status: 'concluida' })).body;
  await dbRun(ctx.db, "UPDATE frotas_manutencoes SET status = 'Finalizada ' WHERE id = ?", [m.id]);
  const antiga = await ler(m.id);
  let r = await editar(antiga, { custo: 250 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await ler(m.id)).status, 'Finalizada ', 'o antigo fica como estava');
  assert.strictEqual((await ler(m.id)).custo, 250);
  r = await editar(antiga, { status: 'Finalizada', custo: 260 }); // a tela pode mandar aparado
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await ler(m.id)).status, 'Finalizada ');
  r = await editar(await ler(m.id), { status: '', custo: 270 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await ler(m.id)).status, 'Finalizada ', "'' mantem (antes gravava '')");
  r = await editar(await ler(m.id), { status: 'Cancelada' });
  assert.strictEqual(r.status, 400, 'trocar para outro texto fora da lista recusa');
  assert.strictEqual(r.body.error, MSG);
});

test('RN-327.04 PUT trocando o antigo para um da lista grava; o motorista tambem passa pela regua', async () => {
  const { ctx, veic, lancar, editar, ler } = await montar();
  const m = (await lancar({ status: 'concluida' })).body;
  await dbRun(ctx.db, "UPDATE frotas_manutencoes SET status = 'antigo' WHERE id = ?", [m.id]);
  const r = await editar(await ler(m.id), { status: 'em_andamento' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await ler(m.id)).status, 'em_andamento');
  assert.strictEqual(await veic(), 'manutencao', 'a transicao da Etapa 14 continua');
  const motorista = ctx.como(MOTORISTA);
  const rm = await motorista('post', '/api/frotas/manutencoes', { veiculo_id: m.veiculo_id, descricao: 'Pneu', status: 'pendente' });
  assert.strictEqual(rm.status, 400, JSON.stringify(rm.body));
  assert.strictEqual(rm.body.error, MSG);
});

(async () => {
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ok  ${name}`); } catch (e) { failed++; console.log(`  FALHOU  ${name}\n        ${e.message}`); }
  }
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed ? 1 : 0);
})();
