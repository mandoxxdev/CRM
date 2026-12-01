/**
 * Frota Etapa 14 — concluir a manutencao libera o veiculo.
 *
 *   RN-F14.01  PUT que tira de em_andamento devolve o veiculo a ativo (so se 'manutencao' e sem outra em andamento), no mesmo comando
 *   RN-F14.02  outra em andamento do mesmo veiculo segura
 *   RN-F14.03  o Status trocado a mao durante a manutencao fica
 *   RN-F14.04  PUT que passa para em_andamento poe o veiculo em manutencao
 *   RN-F14.05  so veiculo ativo entra (criar e editar); inativo/vendido ficam
 *   RN-F14.06  excluir a em andamento libera
 *   RN-F14.07  trocar o veiculo de uma em andamento: o antigo libera, o novo entra
 *   RN-F14.08  editar sem transicao nao mexe no veiculo
 *   RN-F14.09  veiculos_alterados na resposta de POST, PUT e DELETE (so o que ESTE pedido mudou)
 *   RN-F14.11  nao e autorizacao: Consulta 403; o motorista conclui a sua e libera
 *   Integracao (T3): portal recusa a saida -> gestor conclui pela rota -> a saida passa; cadastro aberto (RN-F13.02) fica ativo
 *
 * Plano: docs/superpowers/plans/2026-12-01-frotas-etapa14-fim-da-manutencao.md
 * Executar: cd server && node tests/api/frotasFimDaManutencao.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA, CONSULTA } = require('../helpers/frotasTestApp');
const { dbGet, dbRun } = require('../../services/frotas/db');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG_MUDOU = 'O status desta manutenção mudou enquanto ela estava aberta. Feche, abra de novo e confira.';
const MSG_PORTAL_MANUTENCAO = 'Veículo em manutenção. Fale com o gestor da frota.';

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const novoCarro = async (placa, extra = {}) => {
    const r = await gestor('post', '/api/frotas/veiculos', { placa, km_atual: 1000, ...extra });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const car = await novoCarro('MAN0001');
  const status = async (id = car.id) => (await dbGet(ctx.db, 'SELECT status FROM frotas_veiculos WHERE id = ?', [id])).status;
  const lancar = async (corpo = {}, quem = gestor) => {
    const r = await quem('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento', ...corpo });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  /** O que a tela manda: o formulario inteiro (a linha lida) + as mudancas. */
  const editar = (m, mud, quem = gestor) => quem('put', `/api/frotas/manutencoes/${m.id}`, { ...m, veiculos_alterados: undefined, ...mud });
  return { ctx, gestor, car, novoCarro, status, lancar, editar };
}

test('RN-F14.01 concluir pelo PUT (formulario inteiro) devolve o veiculo a ativo; resposta com veiculos_alterados', async () => {
  const { car, status, lancar, editar } = await montar();
  const m = await lancar();
  assert.strictEqual(await status(), 'manutencao', 'controle: em andamento poe em manutencao');
  assert.deepStrictEqual(m.veiculos_alterados, [{ id: car.id, placa: 'MAN0001', status: 'manutencao' }], 'RN-F14.09 no POST');
  const r = await editar(m, { status: 'concluida', custo: 300 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.status, 'concluida');
  assert.strictEqual(r.body.custo, 300);
  assert.strictEqual(await status(), 'ativo', 'concluida libera');
  assert.deepStrictEqual(r.body.veiculos_alterados, [{ id: car.id, placa: 'MAN0001', status: 'ativo' }]);
});

test('RN-F14.01 voltar para Planejada tambem libera', async () => {
  const { status, lancar, editar } = await montar();
  const m = await lancar();
  const r = await editar(m, { status: 'agendada' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(await status(), 'ativo');
});

test('RN-F14.02 com outra em andamento, concluir uma nao libera; concluir a segunda libera', async () => {
  const { car, status, lancar, editar } = await montar();
  const m1 = await lancar();
  const m2 = await lancar({ descricao: 'Pneu' });
  assert.deepStrictEqual(m2.veiculos_alterados, [], 'ja estava em manutencao: nada mudou neste pedido');
  const r1 = await editar(m1, { status: 'concluida' });
  assert.strictEqual(r1.status, 200);
  assert.strictEqual(await status(), 'manutencao', 'a outra em andamento segura');
  assert.deepStrictEqual(r1.body.veiculos_alterados, []);
  assert.deepStrictEqual(r1.body.veiculos_mantidos, [{ id: car.id, placa: 'MAN0001' }], 'RN-F14.12 a resposta diz que a outra segura');
  const r2 = await editar(m2, { status: 'concluida' });
  assert.strictEqual(await status(), 'ativo');
  assert.strictEqual(r2.body.veiculos_alterados.length, 1);
});

test('RN-F14.03 o Status trocado a mao durante a manutencao fica (inativo e vendido)', async () => {
  const { ctx, car, novoCarro, status, lancar, editar } = await montar();
  const m = await lancar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'inativo' WHERE id = ?", [car.id]);
  const r = await editar(m, { status: 'concluida' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(await status(), 'inativo', 'nao reativa o inativo');
  assert.deepStrictEqual(r.body.veiculos_alterados, []);
  const outro = await novoCarro('MAN0002');
  const m2 = await lancar({ veiculo_id: outro.id });
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'vendido' WHERE id = ?", [outro.id]);
  await editar(m2, { status: 'concluida' });
  assert.strictEqual(await status(outro.id), 'vendido', 'nao reativa o vendido');
});

test('RN-F14.04 editar de Planejada para em andamento poe o veiculo em manutencao', async () => {
  const { car, status, lancar, editar } = await montar();
  const m = await lancar({ status: 'agendada' });
  assert.strictEqual(await status(), 'ativo', 'controle: planejada nao poe em manutencao');
  assert.deepStrictEqual(m.veiculos_alterados, []);
  const r = await editar(m, { status: 'em_andamento' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(await status(), 'manutencao');
  assert.deepStrictEqual(r.body.veiculos_alterados, [{ id: car.id, placa: 'MAN0001', status: 'manutencao' }]);
});

test('RN-F14.05 so veiculo ativo entra: criar e editar com inativo/vendido nao mudam o Status', async () => {
  const { novoCarro, status, lancar, editar } = await montar();
  const inativo = await novoCarro('MAN0003', { status: 'inativo' });
  const vendido = await novoCarro('MAN0004', { status: 'vendido' });
  assert.strictEqual(await status(inativo.id), 'inativo', 'controle: cadastrado inativo');
  const m1 = await lancar({ veiculo_id: inativo.id });
  assert.strictEqual(await status(inativo.id), 'inativo', 'criar em andamento nao poe o inativo em manutencao (antes punha)');
  assert.deepStrictEqual(m1.veiculos_alterados, []);
  const m2 = await lancar({ veiculo_id: vendido.id, status: 'agendada' });
  const r = await editar(m2, { status: 'em_andamento' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(await status(vendido.id), 'vendido');
  // e o vendido nunca volta a ativo pela conclusao
  await editar({ ...m2, status: 'em_andamento' }, { status: 'concluida' });
  assert.strictEqual(await status(vendido.id), 'vendido');
});

test('RN-F14.05 Status vazio conta como ativo (a regua da Etapa 13)', async () => {
  const { ctx, car, status, lancar } = await montar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = ' ' WHERE id = ?", [car.id]);
  await lancar();
  assert.strictEqual(await status(), 'manutencao');
});

test('RN-F14.06 excluir a em andamento libera; excluir a planejada nao mexe; DELETE com veiculos_alterados', async () => {
  const { gestor, car, status, lancar } = await montar();
  const m = await lancar();
  const p = await lancar({ status: 'agendada', descricao: 'Revisao' });
  const r0 = await gestor('delete', `/api/frotas/manutencoes/${p.id}`);
  assert.strictEqual(r0.status, 200);
  assert.deepStrictEqual(r0.body, { success: true, veiculos_alterados: [], veiculos_mantidos: [] });
  assert.strictEqual(await status(), 'manutencao', 'excluir a planejada nao libera');
  const r = await gestor('delete', `/api/frotas/manutencoes/${m.id}`);
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body, { success: true, veiculos_alterados: [{ id: car.id, placa: 'MAN0001', status: 'ativo' }], veiculos_mantidos: [] });
  assert.strictEqual(await status(), 'ativo');
  const r2 = await gestor('delete', '/api/frotas/manutencoes/99999');
  assert.deepStrictEqual(r2.body, { success: true, veiculos_alterados: [], veiculos_mantidos: [] }, 'inexistente: 200 como hoje');
});

test('RN-F14.07 trocar o veiculo de uma em andamento: o antigo libera, o novo entra', async () => {
  const { car, novoCarro, status, lancar, editar } = await montar();
  const outro = await novoCarro('MAN0005');
  const m = await lancar();
  const r = await editar(m, { veiculo_id: outro.id });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(await status(car.id), 'ativo', 'o antigo libera');
  assert.strictEqual(await status(outro.id), 'manutencao', 'o novo entra');
  const porId = Object.fromEntries(r.body.veiculos_alterados.map((v) => [v.id, v.status]));
  assert.deepStrictEqual(porId, { [car.id]: 'ativo', [outro.id]: 'manutencao' });
});

test('RN-F14.08 editar o custo de uma em andamento com o veiculo liberado a mao nao o devolve a manutencao', async () => {
  const { ctx, car, status, lancar, editar } = await montar();
  const m = await lancar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'ativo' WHERE id = ?", [car.id]);
  const r = await editar(m, { custo: 500 });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(await status(), 'ativo');
  assert.deepStrictEqual(r.body.veiculos_alterados, []);
  // e concluir uma ja concluida nao libera um veiculo posto em manutencao a mao
  const c = await lancar({ status: 'concluida', descricao: 'Lavagem' });
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'manutencao' WHERE id = ?", [car.id]);
  await dbRun(ctx.db, "UPDATE frotas_manutencoes SET status = 'concluida' WHERE id = ?", [m.id]);
  await editar(c, { custo: 10 });
  assert.strictEqual(await status(), 'manutencao', 'sem transicao, nada');
});

test('RN-F14.01 a conferencia vai no comando: outra em andamento gravada depois da leitura segura o veiculo', async () => {
  const { ctx, car, status, lancar, editar } = await montar();
  const m = await lancar();
  // uma em andamento gravada direto no banco (sem passar pelo servico): o comando de liberar tem de ve-la
  await dbRun(ctx.db, "INSERT INTO frotas_manutencoes (veiculo_id, tipo, descricao, status) VALUES (?, 'corretiva', 'Outra', 'em_andamento')", [car.id]);
  await editar(m, { status: 'concluida' });
  assert.strictEqual(await status(), 'manutencao');
});

test('RN-F14.07/08 (Fase 2) veiculo_id em texto igual ao gravado nao conta como troca de veiculo', async () => {
  const { ctx, car, status, lancar, editar } = await montar();
  const m = await lancar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'ativo' WHERE id = ?", [car.id]);
  const r = await editar(m, { veiculo_id: String(car.id), custo: 50 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(await status(), 'ativo', 'o mesmo veiculo em texto nao o devolve a manutencao');
  assert.deepStrictEqual(r.body.veiculos_alterados, []);
});

test('RN-F14.12 excluir com outra em andamento: o veiculo fica e a resposta diz por que; sem outra, nada em mantidos', async () => {
  const { gestor, car, status, lancar } = await montar();
  const m1 = await lancar();
  await lancar({ descricao: 'Pneu' });
  const r = await gestor('delete', `/api/frotas/manutencoes/${m1.id}`);
  assert.deepStrictEqual(r.body, { success: true, veiculos_alterados: [], veiculos_mantidos: [{ id: car.id, placa: 'MAN0001' }] });
  assert.strictEqual(await status(), 'manutencao');
});

test('RN-F14.11 Consulta continua 403 no PUT e no DELETE; nada muda', async () => {
  const { ctx, status, lancar, editar, gestor } = await montar();
  const m = await lancar();
  const r = await editar(m, { status: 'concluida' }, ctx.como(CONSULTA));
  assert.strictEqual(r.status, 403);
  const d = await ctx.como(CONSULTA)('delete', `/api/frotas/manutencoes/${m.id}`);
  assert.strictEqual(d.status, 403);
  assert.strictEqual(await status(), 'manutencao');
  assert.strictEqual((await gestor('get', '/api/frotas/manutencoes')).body[0].status, 'em_andamento');
});

test('RN-F14.11 (Fase 5, 1) o motorista conclui a que lancou, mas so o gestor libera o veiculo; o gestor conclui a do motorista e libera', async () => {
  const { ctx, gestor, status, lancar, editar } = await montar();
  const ana = ctx.como(MOTORISTA);
  const m = await lancar({}, ana);
  assert.strictEqual(await status(), 'manutencao', 'o motorista continua pondo em manutencao (como antes)');
  const r = await editar(m, { status: 'concluida' }, ana);
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.status, 'concluida', 'a manutencao do motorista grava');
  assert.strictEqual(await status(), 'manutencao', 'o veiculo fica: so o gestor libera');
  assert.deepStrictEqual([r.body.veiculos_alterados, r.body.veiculos_mantidos], [[], []]);
  // o gestor reabre e conclui: libera
  const m2 = await lancar({ descricao: 'Pneu' }, ana);
  const r2 = await editar(m2, { status: 'concluida' });
  assert.strictEqual(r2.status, 200);
  assert.strictEqual(await status(), 'ativo');
  const ok = await gestor('get', '/api/frotas/manutencoes');
  assert.strictEqual(ok.status, 200);
});

test('RN-F14.11 (Fase 5, 1) o motorista nao desfaz o "manutencao" posto a mao pelo gestor (criar em andamento + concluir) e o portal continua recusando', async () => {
  const { ctx, gestor, car, status, lancar, editar } = await montar();
  assert.strictEqual((await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id })).status, 201);
  const lido = (await gestor('get', '/api/frotas/veiculos')).body.find((x) => x.id === car.id);
  const rv = await gestor('put', `/api/frotas/veiculos/${car.id}`, { ...lido, status: 'manutencao' });
  assert.strictEqual(rv.status, 200, JSON.stringify(rv.body));
  const ana = ctx.como(MOTORISTA);
  const m = await lancar({}, ana);
  await editar(m, { status: 'concluida' }, ana);
  assert.strictEqual(await status(), 'manutencao');
  const saida = await ana('post', '/api/frotas/portal/registros', {
    tipo: 'saida', veiculo_id: car.id, km: 1000, data: '2026-12-01', horario: '07:15', nivel_combustivel: 'cheio',
    itens: todosOk(), origem: 'GMP', destino: 'Cliente Z', finalidade: 'Entrega',
  });
  assert.strictEqual(saida.status, 409, JSON.stringify(saida.body));
  assert.strictEqual(saida.body.error, MSG_PORTAL_MANUTENCAO);
});

test('RN-F14.13 (Fase 5, 2) o formulario velho gravado depois da conclusao: 409 literal, nada gravado; o veiculo e a manutencao batem', async () => {
  const { ctx, car, status, lancar, editar } = await montar();
  const m = await lancar();
  // gancho: entre a leitura da manutencao e a gravacao, outra pessoa conclui (o status muda no banco e o veiculo e liberado)
  const orig = ctx.db.get;
  let disparou = false;
  ctx.db.get = function (sql, params, cb) {
    return orig.call(this, sql, params, (e, row) => {
      if (!disparou && /SELECT \* FROM frotas_manutencoes WHERE id = \?/.test(sql)) {
        disparou = true;
        ctx.db.run("UPDATE frotas_manutencoes SET status = 'concluida' WHERE id = ?", [m.id], () => {
          ctx.db.run("UPDATE frotas_veiculos SET status = 'ativo' WHERE id = ?", [car.id], () => cb(e, row));
        });
        return;
      }
      cb(e, row);
    });
  };
  const r = await editar(m, { custo: 50 }); // o formulario aberto antes: status em andamento
  ctx.db.get = orig;
  assert.ok(disparou, 'controle: o gancho rodou');
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body, { error: MSG_MUDOU, code: 'MANUTENCAO_MUDOU' });
  const gravada = await dbGet(ctx.db, 'SELECT status, custo FROM frotas_manutencoes WHERE id = ?', [m.id]);
  assert.deepStrictEqual({ ...gravada }, { status: 'concluida', custo: 0 }, 'nada gravado: nao volta a em andamento');
  assert.strictEqual(await status(), 'ativo');
  // abrir de novo e salvar: grava
  const r2 = await editar({ ...m, status: 'concluida' }, { custo: 50 });
  assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
});

test('RN-F14.13 editar uma manutencao excluida no meio: 404 "Manutenção não encontrada"', async () => {
  const { ctx, lancar, editar } = await montar();
  const m = await lancar({ status: 'agendada' });
  const orig = ctx.db.get;
  let disparou = false;
  ctx.db.get = function (sql, params, cb) {
    return orig.call(this, sql, params, (e, row) => {
      if (!disparou && /SELECT \* FROM frotas_manutencoes WHERE id = \?/.test(sql)) {
        disparou = true;
        ctx.db.run('DELETE FROM frotas_manutencoes WHERE id = ?', [m.id], () => cb(e, row));
        return;
      }
      cb(e, row);
    });
  };
  const r = await editar(m, { custo: 5 });
  ctx.db.get = orig;
  assert.ok(disparou);
  assert.strictEqual(r.status, 404, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, 'Manutenção não encontrada');
});

const { ITENS_CHECKLIST } = require('../../services/frotas/schema');
const todosOk = () => Object.fromEntries(ITENS_CHECKLIST.map((i) => [i.chave, 'OK']));

test('Integracao T3: o portal recusa a saida; o gestor conclui pela rota; a saida passa; o cadastro aberto fica ativo', async () => {
  const { ctx, gestor, car, status, lancar, editar } = await montar();
  const ana = (await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id })).body;
  assert.ok(ana.id, JSON.stringify(ana));
  // o gestor abre o cadastro do veiculo (le ativo)
  const lido = (await gestor('get', '/api/frotas/veiculos')).body.find((x) => x.id === car.id);
  const m = await lancar();
  const saida = () => ctx.como(MOTORISTA)('post', '/api/frotas/portal/registros', {
    tipo: 'saida', veiculo_id: car.id, km: 1000, data: '2026-12-01', horario: '07:15', nivel_combustivel: 'cheio',
    itens: todosOk(), origem: 'GMP', destino: 'Cliente Z', finalidade: 'Entrega',
  });
  const r1 = await saida();
  assert.strictEqual(r1.status, 409, JSON.stringify(r1.body));
  assert.strictEqual(r1.body.error, MSG_PORTAL_MANUTENCAO);
  // o gestor abre a manutencao pela lista e conclui (o formulario inteiro, como a tela)
  const daLista = (await gestor('get', '/api/frotas/manutencoes')).body.find((x) => x.id === m.id);
  const r2 = await editar(daLista, { status: 'concluida' });
  assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
  assert.deepStrictEqual(r2.body.veiculos_alterados, [{ id: car.id, placa: 'MAN0001', status: 'ativo' }]);
  // o cadastro aberto antes (Status lido 'ativo') salva so a cor: fica ativo (RN-F13.02)
  const rc = await gestor('put', `/api/frotas/veiculos/${car.id}`, {
    ...lido, cor: 'azul', leituras_lidas: { km_atual: lido.km_atual, horimetro_atual: lido.horimetro_atual, status: lido.status },
  });
  assert.strictEqual(rc.status, 200, JSON.stringify(rc.body));
  assert.strictEqual(await status(), 'ativo');
  const r3 = await saida();
  assert.strictEqual(r3.status, 201, JSON.stringify(r3.body));
  // o painel conta o veiculo como ativo
  const painel = (await gestor('get', '/api/frotas/dashboard?refresh=1')).body;
  assert.strictEqual(painel.veiculosManutencao, 0, JSON.stringify(painel));
});

(async () => {
  console.log('\nFrota Etapa 14 — concluir a manutencao libera o veiculo\n');
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.stack || e.message}`); }
  }
  console.log(`\nResultado: ${passed} passou, ${failed} falhou\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
