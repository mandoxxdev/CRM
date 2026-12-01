/**
 * Frota Etapa 13 — salvar o cadastro nao volta mais o Status (C29).
 *
 *   RN-F13.01  leituras_lidas.status: texto = o lido; null/'' = ativo; outro tipo -> 400
 *   RN-F13.02  Status nao mexido (vazio ou igual ao lido) nao e gravado: a manutencao lancada no meio fica
 *   RN-F13.03  mexido sobre o mesmo Status grava
 *   RN-F13.04  mexido sobre Status que mudou -> 409 LEITURA_MUDOU, nada gravado; leituras_atuais traz o status
 *   RN-F13.05  mexido igual ao gravado -> 200
 *   RN-F13.06  a conferencia vai no UPDATE: manutencao em andamento no meio (gancho) -> 409
 *   RN-F13.07  o Status que seria gravado tem de ser da lista -> 400 'Status inválido' (PUT e POST); igual ao gravado passa
 *   RN-F13.08  sem leituras_lidas.status, o de hoje
 *   RN-F13.09  nao e autorizacao: Consulta e Motorista continuam 403
 *   Integracao (T3): o motorista lanca a manutencao pela rota; gestor salva a cor; muda o Status -> 409 -> salva de novo
 *
 * Plano: docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md
 * Executar: cd server && node tests/api/frotasStatusDoCadastro.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA, CONSULTA } = require('../helpers/frotasTestApp');
const { dbGet, dbRun } = require('../../services/frotas/db');
const frotasService = require('../../services/frotas/frotasService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const MSG_STATUS = (s) => `O status deste veículo mudou para ${s} enquanto o cadastro estava aberto. Confira e salve de novo.`;
const MSG_KM = (n) => `O KM atual deste veículo mudou para ${n} km enquanto o cadastro estava aberto. Confira o número e salve de novo.`;
const MSG_LIDAS = 'Leituras lidas inválidas';
const MSG_STATUS_INVALIDO = 'Status inválido';

/** Gestor e um carro (ativo, km 1800, branco). */
async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'STA0001', km_atual: 1800, cor: 'branco' })).body;
  const veic = () => dbGet(ctx.db, 'SELECT status, cor, km_atual FROM frotas_veiculos WHERE id = ?', [car.id]);
  const lerDaLista = async () => (await gestor('get', '/api/frotas/veiculos')).body.find((x) => x.id === car.id);
  const manutencaoEmAndamento = async (quem = gestor) => {
    const r = await quem('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  /** O corpo que a tela manda: o formulario inteiro (o lido) + as mudancas + leituras_lidas do que leu. */
  const corpo = (lido, mudancas = {}, lidas = { status: lido.status ?? 'ativo' }) => ({
    ...lido, ...mudancas,
    leituras_lidas: { km_atual: lido.km_atual, horimetro_atual: lido.horimetro_atual, ...lidas },
  });
  const salvar = (body) => gestor('put', `/api/frotas/veiculos/${car.id}`, body);
  return { ctx, gestor, car, veic, lerDaLista, manutencaoEmAndamento, corpo, salvar };
}

test('RN-F13.02 nao mexido: manutencao em andamento lancada com o cadastro aberto fica depois de salvar a cor', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  assert.strictEqual(lido.status, 'ativo');
  await manutencaoEmAndamento();
  assert.strictEqual((await veic()).status, 'manutencao', 'controle: a manutencao pos o veiculo em manutencao');
  const r = await salvar(corpo(lido, { cor: 'azul' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = await veic();
  assert.strictEqual(v.cor, 'azul', 'o resto do cadastro grava');
  assert.strictEqual(v.status, 'manutencao', 'C29: o Status nao volta a ativo');
});

test('RN-F13.02 Status vazio ou nulo no corpo mantem a coluna (com e sem leitura lida)', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  await manutencaoEmAndamento();
  assert.strictEqual((await salvar(corpo(lido, { status: null, cor: 'azul' }))).status, 200);
  assert.strictEqual((await veic()).status, 'manutencao');
  const semLidas = { ...lido, status: '', cor: 'verde' };
  assert.strictEqual((await salvar(semLidas)).status, 200);
  const v = await veic();
  assert.strictEqual(v.status, 'manutencao', "'' sem leitura lida mantem (antes gravava '')");
  assert.strictEqual(v.cor, 'verde');
});

test('RN-F13.03 mexido sobre o mesmo Status grava (fim da manutencao: manutencao -> ativo)', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  await manutencaoEmAndamento();
  const lido = await lerDaLista();
  assert.strictEqual(lido.status, 'manutencao');
  const r = await salvar(corpo(lido, { status: 'ativo' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic()).status, 'ativo');
});

test('RN-F13.04 mexido sobre Status que mudou -> 409 literal, leituras_atuais com o status, nada gravado (nem a cor)', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  await manutencaoEmAndamento();
  const r = await salvar(corpo(lido, { status: 'inativo', cor: 'azul' }));
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body, {
    error: MSG_STATUS('Manutenção'), code: 'LEITURA_MUDOU', leituras_atuais: { km_atual: 1800, horimetro_atual: 0, status: 'manutencao' },
  });
  const v = await veic();
  assert.strictEqual(v.status, 'manutencao');
  assert.strictEqual(v.cor, 'branco', 'nada gravado');
});

test('RN-F13.04 depois do 409, salvar de novo com o lido novo grava a escolha do gestor', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  await manutencaoEmAndamento();
  const r = await salvar(corpo(lido, { status: 'inativo' }));
  assert.strictEqual(r.status, 409);
  const r2 = await salvar({ ...lido, status: 'inativo', leituras_lidas: r.body.leituras_atuais });
  assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
  assert.strictEqual((await veic()).status, 'inativo');
});

test('RN-F13.04 km e Status em conflito: a mensagem do km, leituras_atuais com os tres; Status fora da lista sai como gravado', async () => {
  const { ctx, lerDaLista, corpo, salvar, car } = await montar();
  const lido = await lerDaLista();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'baixado', km_atual = 2500 WHERE id = ?", [car.id]);
  const r = await salvar(corpo(lido, { status: 'vendido', km_atual: 1900 }));
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, MSG_KM('2.500'));
  assert.deepStrictEqual(r.body.leituras_atuais, { km_atual: 2500, horimetro_atual: 0, status: 'baixado' });
  const r2 = await salvar(corpo(lido, { status: 'vendido' }));
  assert.strictEqual(r2.status, 409);
  assert.strictEqual(r2.body.error, MSG_STATUS('baixado'), 'fora da lista: o texto gravado');
});

test('RN-F13.04 cada nome do Status como no filtro da lista; NULL gravado e ativo', async () => {
  const { ctx, lerDaLista, corpo, salvar, car } = await montar();
  const lido = await lerDaLista(); // ativo
  for (const [gravado, nome] of [['inativo', 'Inativo'], ['vendido', 'Vendido'], ['manutencao', 'Manutenção']]) {
    await dbRun(ctx.db, 'UPDATE frotas_veiculos SET status = ? WHERE id = ?', [gravado, car.id]);
    const r = await salvar(corpo(lido, { status: gravado === 'inativo' ? 'vendido' : 'inativo' }));
    assert.strictEqual(r.status, 409, `${gravado}: ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, MSG_STATUS(nome));
  }
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET status = NULL WHERE id = ?', [car.id]);
  const r = await salvar(corpo({ ...lido, status: null }, { status: 'inativo' }, { status: 'vendido' }));
  assert.strictEqual(r.status, 409);
  assert.strictEqual(r.body.error, MSG_STATUS('Ativo'), 'NULL = ativo');
  assert.strictEqual(r.body.leituras_atuais.status, 'ativo');
});

test('RN-F13.01 lido nulo/vazio = ativo: veiculo com Status NULL, a tela le ativo e salva a cor sem mexer -> 200, coluna NULL', async () => {
  const { ctx, veic, lerDaLista, salvar, car } = await montar();
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET status = NULL WHERE id = ?', [car.id]);
  const lido = await lerDaLista();
  for (const statusLido of [null, '', 'ativo']) {
    const r = await salvar({ ...lido, status: 'ativo', cor: 'azul', leituras_lidas: { status: statusLido } });
    assert.strictEqual(r.status, 200, `${statusLido}: ${JSON.stringify(r.body)}`);
    assert.strictEqual((await veic()).status, null, 'nao mexido: a coluna fica');
  }
  // mexido sobre NULL (= ativo) grava
  const r = await salvar({ ...lido, status: 'inativo', leituras_lidas: { status: null } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic()).status, 'inativo');
});

test('RN-F13.01 leituras_lidas.status de outro tipo -> 400, nada gravado', async () => {
  const { veic, lerDaLista, salvar } = await montar();
  const lido = await lerDaLista();
  for (const ruim of [1, true, { a: 1 }, ['ativo']]) {
    const r = await salvar({ ...lido, cor: 'azul', leituras_lidas: { status: ruim } });
    assert.strictEqual(r.status, 400, `${JSON.stringify(ruim)}: ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, MSG_LIDAS);
  }
  assert.strictEqual((await veic()).cor, 'branco');
  // texto com espacos: aparado
  const ok = await salvar({ ...lido, status: 'ativo', cor: 'azul', leituras_lidas: { status: '  ativo ' } });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
});

test('RN-F13.05 mexido igual ao gravado passa (o gestor escolheu o mesmo que mudou no meio)', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  await manutencaoEmAndamento();
  const r = await salvar(corpo(lido, { status: 'manutencao', cor: 'azul' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const v = await veic();
  assert.strictEqual(v.status, 'manutencao');
  assert.strictEqual(v.cor, 'azul');
});

test('RN-F13.06 manutencao em andamento entre a leitura do servico e o UPDATE (gancho): 409, nada gravado', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  const lido = await lerDaLista();
  frotasService._ganchos.antesDoUpdateVeiculo = async () => {
    frotasService._ganchos.antesDoUpdateVeiculo = null;
    await frotasService.createManutencao(ctx.db, { id: 1 }, { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' });
  };
  try {
    const r = await salvar(corpo(lido, { status: 'inativo', cor: 'azul' }));
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, MSG_STATUS('Manutenção'));
    assert.strictEqual(r.body.leituras_atuais.status, 'manutencao');
    const v = await veic();
    assert.strictEqual(v.status, 'manutencao', 'o Status da manutencao fica');
    assert.strictEqual(v.cor, 'branco');
  } finally { frotasService._ganchos.antesDoUpdateVeiculo = null; }
});

test('RN-F13.06 nao mexido com manutencao no meio (gancho): 200 e o Status da manutencao fica', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  const lido = await lerDaLista();
  frotasService._ganchos.antesDoUpdateVeiculo = async () => {
    frotasService._ganchos.antesDoUpdateVeiculo = null;
    await frotasService.createManutencao(ctx.db, { id: 1 }, { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' });
  };
  try {
    const r = await salvar(corpo(lido, { cor: 'azul' }));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const v = await veic();
    assert.strictEqual(v.status, 'manutencao');
    assert.strictEqual(v.cor, 'azul');
  } finally { frotasService._ganchos.antesDoUpdateVeiculo = null; }
});

test('RN-F13.07 Status fora da lista no que seria gravado -> 400, nada gravado (com e sem leitura lida); PUT e POST', async () => {
  const { gestor, veic, lerDaLista, corpo, salvar } = await montar();
  const lido = await lerDaLista();
  for (const ruim of ['parado', 'ATIVO', 5, true, { a: 1 }]) {
    const r1 = await salvar(corpo(lido, { status: ruim, cor: 'azul' }));
    assert.strictEqual(r1.status, 400, `com lidas ${JSON.stringify(ruim)}: ${JSON.stringify(r1.body)}`);
    assert.strictEqual(r1.body.error, MSG_STATUS_INVALIDO);
    const r2 = await salvar({ ...lido, status: ruim, cor: 'azul' });
    assert.strictEqual(r2.status, 400, `sem lidas ${JSON.stringify(ruim)}: ${JSON.stringify(r2.body)}`);
    assert.strictEqual(r2.body.error, MSG_STATUS_INVALIDO);
  }
  const v = await veic();
  assert.strictEqual(v.status, 'ativo');
  assert.strictEqual(v.cor, 'branco');
  const p = await gestor('post', '/api/frotas/veiculos', { placa: 'STA0002', status: 'parado' });
  assert.strictEqual(p.status, 400, JSON.stringify(p.body));
  assert.strictEqual(p.body.error, MSG_STATUS_INVALIDO);
  for (const [s, esperado] of [[undefined, 'ativo'], ['', 'ativo'], [null, 'ativo'], [' vendido ', 'vendido'], ['inativo', 'inativo']]) {
    const placa = `STB${String(Math.floor(Math.random() * 9000) + 1000)}`;
    const ok = await gestor('post', '/api/frotas/veiculos', { placa, status: s });
    assert.strictEqual(ok.status, 201, `${s}: ${JSON.stringify(ok.body)}`);
    assert.strictEqual(ok.body.status, esperado);
  }
});

test('RN-F13.07 Status antigo fora da lista igual ao gravado passa (nao trava a edicao do resto); trocar por um da lista grava', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = 'baixado' WHERE id = ?", [car.id]);
  const lido = await lerDaLista();
  assert.strictEqual((await salvar(corpo(lido, { cor: 'azul' }))).status, 200, 'com lidas');
  assert.strictEqual((await salvar({ ...lido, cor: 'verde' })).status, 200, 'sem lidas (igual ao gravado)');
  let v = await veic();
  assert.strictEqual(v.status, 'baixado');
  assert.strictEqual(v.cor, 'verde');
  const r = await salvar(corpo(lido, { status: 'ativo' }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  v = await veic();
  assert.strictEqual(v.status, 'ativo');
});

test('Fase5-1 corrida com km e Status mexidos, so o Status mudou no meio (gancho): a mensagem e a do Status, nao a do km', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  const lido = await lerDaLista();
  frotasService._ganchos.antesDoUpdateVeiculo = async () => {
    frotasService._ganchos.antesDoUpdateVeiculo = null;
    await frotasService.createManutencao(ctx.db, { id: 1 }, { veiculo_id: car.id, descricao: 'Freio', status: 'em_andamento' });
  };
  try {
    const r = await salvar(corpo(lido, { km_atual: 1900, status: 'inativo' }));
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, MSG_STATUS('Manutenção'), 'o km nao mudou: a mensagem do km apontava o numero lido');
    const v = await veic();
    assert.strictEqual(v.status, 'manutencao');
    assert.strictEqual(v.km_atual, 1800);
  } finally { frotasService._ganchos.antesDoUpdateVeiculo = null; }
});

test('Fase5-2 Status gravado so com espacos (antigo): salvar a cor sem mexer -> 200; enviado so com espacos = vazio', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = ' ' WHERE id = ?", [car.id]);
  const lido = await lerDaLista();
  const r = await salvar(corpo(lido, { cor: 'azul' }, { status: lido.status }));
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const r2 = await salvar({ ...lido, status: '   ', cor: 'verde' });
  assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
  const v = await veic();
  assert.strictEqual(v.cor, 'verde');
  assert.strictEqual(v.status, ' ', 'nao mexido: a coluna fica');
});

test('Fase5-3 Status gravado com espacos nas pontas (antigo): mexido grava; mudou no meio -> 409 com o nome, e salvar de novo passa', async () => {
  const { ctx, veic, lerDaLista, corpo, salvar, car } = await montar();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = ' manutencao' WHERE id = ?", [car.id]);
  const lido = await lerDaLista();
  const ok = await salvar(corpo(lido, { status: 'ativo' }, { status: lido.status }));
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
  assert.strictEqual((await veic()).status, 'ativo');
  const lido2 = await lerDaLista();
  await dbRun(ctx.db, "UPDATE frotas_veiculos SET status = ' manutencao ' WHERE id = ?", [car.id]);
  const r = await salvar(corpo(lido2, { status: 'inativo' }));
  assert.strictEqual(r.status, 409, JSON.stringify(r.body));
  assert.strictEqual(r.body.error, MSG_STATUS('Manutenção'));
  assert.strictEqual(r.body.leituras_atuais.status, 'manutencao');
  const r2 = await salvar({ ...lido2, status: 'inativo', leituras_lidas: r.body.leituras_atuais });
  assert.strictEqual(r2.status, 200, JSON.stringify(r2.body));
  assert.strictEqual((await veic()).status, 'inativo');
});

test('RN-F13.08 sem leituras_lidas.status (chave parcial ou ausente): o de hoje — o enviado grava por cima', async () => {
  const { veic, lerDaLista, manutencaoEmAndamento, salvar } = await montar();
  const lido = await lerDaLista();
  await manutencaoEmAndamento();
  const r = await salvar({ ...lido, cor: 'azul', leituras_lidas: { km_atual: lido.km_atual } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic()).status, 'ativo', 'API antiga: grava o corpo');
});

test('RN-F13.09 nao e autorizacao: Consulta e Motorista continuam 403', async () => {
  const { ctx, veic, lerDaLista, corpo } = await montar();
  const lido = await lerDaLista();
  for (const u of [CONSULTA, MOTORISTA]) {
    const r = await ctx.como(u)('put', `/api/frotas/veiculos/${lido.id}`, corpo(lido, { status: 'inativo' }));
    assert.strictEqual(r.status, 403, JSON.stringify(r.body));
  }
  assert.strictEqual((await veic()).status, 'ativo');
});

test('T3 integracao pela rota: o motorista lanca a manutencao; gestor salva a cor (fica); muda o Status -> 409 -> salva de novo', async () => {
  const { ctx, gestor, veic, lerDaLista, manutencaoEmAndamento, salvar } = await montar();
  await gestor('post', '/api/frotas/motoristas', { nome: 'Ana', usuario_id: 2 });
  const lido = await lerDaLista();
  // o que a tela manda: leituras_lidas com os tres campos do formulario
  const daTela = (mud, lidas) => ({ ...lido, ...mud, leituras_lidas: lidas || { km_atual: lido.km_atual, horimetro_atual: lido.horimetro_atual, status: lido.status } });
  await manutencaoEmAndamento(ctx.como(MOTORISTA));
  assert.strictEqual((await veic()).status, 'manutencao', 'controle: a manutencao do motorista pos o veiculo em manutencao');
  const r1 = await salvar(daTela({ cor: 'azul' }));
  assert.strictEqual(r1.status, 200, JSON.stringify(r1.body));
  assert.strictEqual((await veic()).status, 'manutencao');
  const r2 = await salvar(daTela({ cor: 'azul', status: 'inativo' }));
  assert.strictEqual(r2.status, 409, JSON.stringify(r2.body));
  assert.strictEqual(r2.body.error, MSG_STATUS('Manutenção'));
  const r3 = await salvar(daTela({ cor: 'azul', status: 'inativo' }, r2.body.leituras_atuais));
  assert.strictEqual(r3.status, 200, JSON.stringify(r3.body));
  assert.strictEqual((await veic()).status, 'inativo');
  assert.strictEqual(r3.body.status, 'inativo', 'a resposta traz o veiculo gravado');
});

(async () => {
  console.log('\nFrota Etapa 13 — o Status do cadastro (C29)\n');
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.stack || e.message}`); }
  }
  console.log(`\nResultado: ${passed} passou, ${failed} falhou\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
