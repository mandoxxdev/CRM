/**
 * Frota Etapa 12 — km, datas dos relatorios e CEP conferidos (E11, E15, C28).
 *
 *   RN-F12.01  km do gestor: numero finito >= 0 ou texto so com digitos e ponto; vazio = nao informado; o resto -> 400 'KM inválido'
 *   RN-F12.02  os campos: veiculo (km_atual; horimetro_atual -> 'Horímetro inválido'), abastecimento, viagem, registro, manutencao
 *   RN-F12.03  no PUT, o numero igual ao gravado passa sem conferencia (numero antigo nao trava a edicao)
 *   RN-F12.04  nao informado: POST vazio (veiculo 0); PUT da viagem e da manutencao mantem (antes '' gravava 0)
 *   RN-F12.05  data do periodo torta -> 400 'Data inicial/final inválida. Use o formato AAAA-MM-DD.'
 *   RN-F12.06  periodo invertido -> 400 'A data inicial (..) é depois da data final (..). Corrija o período.'
 *   RN-F12.07  vale para custos-por-veiculo, consumo e exportar.xlsx; Motorista continua 403
 *   RN-F12.09  CEP da empresa sem 8 digitos sai da linha da origem
 *   Integracao (T6): rota e servico
 *
 * Plano: docs/superpowers/plans/2026-11-30-frotas-etapa12-km-datas-e-cep-conferidos.md
 * Executar: cd server && node tests/api/frotasKmDatasECep.api.test.js
 */
const assert = require('assert');
const { createFrotasTestApp, ADMIN, MOTORISTA } = require('../helpers/frotasTestApp');
const { dbGet, dbRun } = require('../../services/frotas/db');
const frotasService = require('../../services/frotas/frotasService');
const portalService = require('../../services/frotas/portalService');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const KM = 'KM inválido';
const HOR = 'Horímetro inválido';
const INI = 'Data inicial inválida. Use o formato AAAA-MM-DD.';
const FIM = 'Data final inválida. Use o formato AAAA-MM-DD.';
const INV = (a, b) => `A data inicial (${a}) é depois da data final (${b}). Corrija o período.`;
const TORTOS = ['130,5', 'abc', '1e3', '0x10', ' ', -5, '-5', true, { a: 1 }, [10]];

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const car = (await gestor('post', '/api/frotas/veiculos', { placa: 'KMD0001', km_atual: 1000 })).body;
  const veic = () => dbGet(ctx.db, 'SELECT km_atual, horimetro_atual FROM frotas_veiculos WHERE id = ?', [car.id]);
  const conta = async (t) => (await dbGet(ctx.db, `SELECT COUNT(*) AS n FROM ${t}`)).n;
  return { ctx, gestor, car, veic, conta };
}

const recusa = (r, msg, rotulo) => {
  assert.strictEqual(r.status, 400, `${rotulo}: ${r.status} ${JSON.stringify(r.body)}`);
  assert.strictEqual(r.body.error, msg, rotulo);
};

// ── E11 ──────────────────────────────────────────────────────────────────────

test('RN-F12.01/02 POST: km torto -> 400 KM inválido e nada gravado, em cada rota do gestor', async () => {
  const { gestor, car, veic, conta } = await montar();
  const rotas = [
    ['/api/frotas/veiculos', 'frotas_veiculos', (v) => ({ placa: 'TRT0001', km_atual: v })],
    ['/api/frotas/abastecimentos', 'frotas_abastecimentos', (v) => ({ veiculo_id: car.id, litros: 10, data_abastecimento: '2026-11-01', km_abastecimento: v })],
    ['/api/frotas/viagens', 'frotas_viagens', (v) => ({ veiculo_id: car.id, km_saida: v })],
    ['/api/frotas/viagens', 'frotas_viagens', (v) => ({ veiculo_id: car.id, km_saida: 100, km_retorno: v })],
    ['/api/frotas/viagens', 'frotas_viagens', (v) => ({ veiculo_id: car.id, km_rodado: v })],
    ['/api/frotas/checklists', 'frotas_checklists', (v) => ({ veiculo_id: car.id, data_checklist: '2026-11-01', km: v })],
    ['/api/frotas/manutencoes', 'frotas_manutencoes', (v) => ({ veiculo_id: car.id, descricao: 'x', km_manutencao: v })],
    ['/api/frotas/manutencoes', 'frotas_manutencoes', (v) => ({ veiculo_id: car.id, descricao: 'x', proxima_revisao_km: v })],
  ];
  for (const [url, tabela, corpo] of rotas) {
    const antes = await conta(tabela);
    for (const torto of TORTOS) recusa(await gestor('post', url, corpo(torto)), KM, `${url} ${JSON.stringify(corpo(torto))}`);
    assert.strictEqual(await conta(tabela), antes, `${url}: nada gravado`);
  }
  assert.strictEqual((await veic()).km_atual, 1000, 'o km do veiculo nao mudou');
});

test('RN-F12.01 POST: o que vale passa (numero, texto de digitos, decimal com ponto, espacos, zero)', async () => {
  const { gestor, car } = await montar();
  for (const [v, esperado] of [[1200, 1200], ['1300', 1300], [' 1400.5 ', 1400.5], [0, 0]]) {
    const r = await gestor('post', '/api/frotas/abastecimentos', {
      veiculo_id: car.id, litros: 10, data_abastecimento: '2026-11-01', km_abastecimento: v,
      confirmar_km_menor: true, // Etapa 357 (B36): o 0 e menor que o atual — aqui se prova a leitura do numero, nao a pergunta
    });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.km_abastecimento, esperado);
  }
  const m = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', km_manutencao: '1500', proxima_revisao_km: '11500' });
  assert.strictEqual(m.status, 201);
  assert.deepStrictEqual([m.body.km_manutencao, m.body.proxima_revisao_km], [1500, 11500]);
  const vg = await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: '1500', km_retorno: '1600' });
  assert.strictEqual(vg.status, 201);
  assert.deepStrictEqual([vg.body.km_saida, vg.body.km_retorno, vg.body.km_rodado], [1500, 1600, 100]);
  const ck = await gestor('post', '/api/frotas/checklists', { veiculo_id: car.id, data_checklist: '2026-11-01', km: '1700' });
  assert.strictEqual(ck.status, 201);
  assert.strictEqual(ck.body.km, 1700);
});

test('RN-F12.02 cadastro do veiculo: horimetro torto -> 400 Horímetro inválido (POST e PUT); km torto no PUT nao apaga o km', async () => {
  const { gestor, car, veic, conta } = await montar();
  const antes = await conta('frotas_veiculos');
  recusa(await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0001', tipo_medicao: 'horimetro', horimetro_atual: 'abc' }), HOR, 'POST horimetro');
  assert.strictEqual(await conta('frotas_veiculos'), antes);
  recusa(await gestor('put', `/api/frotas/veiculos/${car.id}`, { cor: 'azul', km_atual: 'abc' }), KM, 'PUT km sem lidas');
  recusa(await gestor('put', `/api/frotas/veiculos/${car.id}`, {
    cor: 'azul', km_atual: '130,5', leituras_lidas: { km_atual: 1000, horimetro_atual: 0 },
  }), KM, 'PUT km com lidas');
  recusa(await gestor('put', `/api/frotas/veiculos/${car.id}`, { cor: 'azul', horimetro_atual: -1 }), HOR, 'PUT horimetro');
  const v = await veic();
  assert.deepStrictEqual([v.km_atual, v.horimetro_atual], [1000, 0], 'o km nao virou NULL (antes apagava)');
  const ok = await gestor('put', `/api/frotas/veiculos/${car.id}`, { km_atual: '1100' });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual((await veic()).km_atual, 1100);
});

// Etapa 357 (B36): as manutencoes de km 1100 abaixo dos 1200 da viagem confirmam (`confirmar_km_menor`) — aqui se prova o PUT.
test('RN-F12.01/02 PUT: km torto -> 400 nas quatro rotas e o gravado fica', async () => {
  const { gestor, car, ctx } = await montar();
  const ab = (await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-11-01', km_abastecimento: 1100 })).body;
  const vg = (await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 1100, km_retorno: 1200 })).body;
  const mt = (await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', km_manutencao: 1100, proxima_revisao_km: 2000, confirmar_km_menor: true })).body;
  for (const torto of TORTOS) {
    recusa(await gestor('put', `/api/frotas/abastecimentos/${ab.id}`, { km_abastecimento: torto }), KM, `abast ${JSON.stringify(torto)}`);
    recusa(await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_retorno: torto }), KM, `viagem ret ${JSON.stringify(torto)}`);
    recusa(await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_saida: torto }), KM, `viagem saida ${JSON.stringify(torto)}`);
    recusa(await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_rodado: torto }), KM, `viagem rodado ${JSON.stringify(torto)}`);
    recusa(await gestor('put', `/api/frotas/manutencoes/${mt.id}`, { km_manutencao: torto }), KM, `manut ${JSON.stringify(torto)}`);
    recusa(await gestor('put', `/api/frotas/manutencoes/${mt.id}`, { proxima_revisao_km: torto }), KM, `manut prox ${JSON.stringify(torto)}`);
  }
  assert.strictEqual((await dbGet(ctx.db, 'SELECT km_abastecimento FROM frotas_abastecimentos WHERE id = ?', [ab.id])).km_abastecimento, 1100);
  const v2 = await dbGet(ctx.db, 'SELECT km_saida, km_retorno, km_rodado FROM frotas_viagens WHERE id = ?', [vg.id]);
  assert.deepStrictEqual([v2.km_saida, v2.km_retorno, v2.km_rodado], [1100, 1200, 100]);
  const m2 = await dbGet(ctx.db, 'SELECT km_manutencao, proxima_revisao_km FROM frotas_manutencoes WHERE id = ?', [mt.id]);
  assert.deepStrictEqual([m2.km_manutencao, m2.proxima_revisao_km], [1100, 2000]);
  // o 404 vem antes do 400
  const nf = await gestor('put', '/api/frotas/viagens/99999', { km_saida: 'abc' });
  assert.strictEqual(nf.status, 404);
});

test('RN-F12.03 PUT: numero gravado antes da regua (negativo) volta no formulario e nao trava a edicao', async () => {
  const { gestor, car, ctx } = await montar();
  const mt = (await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', km_manutencao: 1100 })).body;
  await dbRun(ctx.db, 'UPDATE frotas_manutencoes SET proxima_revisao_km = -5 WHERE id = ?', [mt.id]);
  const r = await gestor('put', `/api/frotas/manutencoes/${mt.id}`, { descricao: 'troca de oleo', km_manutencao: 1100, proxima_revisao_km: -5 });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.deepStrictEqual([r.body.descricao, r.body.proxima_revisao_km], ['troca de oleo', -5]);
  // mudar para outro negativo nao passa
  recusa(await gestor('put', `/api/frotas/manutencoes/${mt.id}`, { proxima_revisao_km: -6 }), KM, 'outro negativo');
  // a mesma regra no veiculo (sem leituras_lidas) e na viagem
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET km_atual = -3 WHERE id = ?', [car.id]);
  const v = await gestor('put', `/api/frotas/veiculos/${car.id}`, { cor: 'verde', km_atual: -3 });
  assert.strictEqual(v.status, 200, JSON.stringify(v.body));
  const vg = (await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 10 })).body;
  await dbRun(ctx.db, 'UPDATE frotas_viagens SET km_saida = -1 WHERE id = ?', [vg.id]);
  const rv = await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_saida: '-1', finalidade: 'entrega' });
  assert.strictEqual(rv.status, 200, JSON.stringify(rv.body));
  assert.strictEqual(rv.body.finalidade, 'entrega');
});

test('RN-F12.04 nao informado: PUT da viagem e da manutencao com "" mantem (antes gravava 0); POST vazio fica vazio; veiculo 0', async () => {
  const { gestor, car } = await montar();
  const vg = (await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: 1100, km_retorno: 1200 })).body;
  const r = await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_saida: '', km_retorno: '' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual([r.body.km_saida, r.body.km_retorno], [1100, 1200], 'antes: km_saida 0');
  const mt = (await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', km_manutencao: 1100, proxima_revisao_km: 2000, confirmar_km_menor: true })).body;
  const rm = await gestor('put', `/api/frotas/manutencoes/${mt.id}`, { km_manutencao: '', proxima_revisao_km: '' });
  assert.deepStrictEqual([rm.body.km_manutencao, rm.body.proxima_revisao_km], [1100, 2000]);
  const nv = await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: '' });
  assert.strictEqual(nv.status, 201);
  assert.strictEqual(nv.body.km_saida, null, 'antes: 0');
  const nm = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'y', km_manutencao: '' });
  assert.strictEqual(nm.body.km_manutencao, null);
  const v = await gestor('post', '/api/frotas/veiculos', { placa: 'VAZ0001', km_atual: '', horimetro_atual: null });
  assert.strictEqual(v.status, 201);
  assert.deepStrictEqual([v.body.km_atual, v.body.horimetro_atual, v.body.tipo_medicao, v.body.combustivel], [0, 0, 'km', 'diesel']);
  const mq = await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0002', tipo_medicao: 'horimetro', horimetro_atual: '120.5', combustivel: 'gasolina' });
  assert.deepStrictEqual([mq.body.horimetro_atual, mq.body.tipo_medicao, mq.body.combustivel], [120.5, 'horimetro', 'gasolina'], 'as colunas vizinhas no lugar');
  // abastecimento: '' no PUT apaga (o de hoje)
  const ab = (await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-11-01', km_abastecimento: 1300 })).body;
  const ra = await gestor('put', `/api/frotas/abastecimentos/${ab.id}`, { km_abastecimento: '' });
  assert.strictEqual(ra.body.km_abastecimento, null);
});

test('RN-F12.02 a manutencao sobe o km do veiculo com o numero conferido', async () => {
  const { gestor, car, veic } = await montar();
  const r = await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', km_manutencao: ' 1500 ' });
  assert.strictEqual(r.status, 201);
  assert.strictEqual((await veic()).km_atual, 1500);
});

// ── E15 ──────────────────────────────────────────────────────────────────────

const ROTAS_PERIODO = ['/api/frotas/relatorios/custos-por-veiculo', '/api/frotas/relatorios/consumo', '/api/frotas/exportar.xlsx'];

test('RN-F12.05 data torta -> 400 com a literal (inicial primeiro), nas tres rotas', async () => {
  const { gestor } = await montar();
  for (const url of ROTAS_PERIODO) {
    for (const torta of ['outubro', '2026-02-30', '01/11/2026', '2026-13-01', '2026-1-01', '20261101']) {
      recusa(await gestor('get', `${url}?data_inicio=${encodeURIComponent(torta)}`), INI, `${url} ini ${torta}`);
      recusa(await gestor('get', `${url}?data_fim=${encodeURIComponent(torta)}`), FIM, `${url} fim ${torta}`);
    }
    recusa(await gestor('get', `${url}?data_inicio=2026-11-01&data_inicio=2026-11-02`), INI, `${url} lista`);
    recusa(await gestor('get', `${url}?data_inicio=x&data_fim=y`), INI, `${url} as duas tortas`);
  }
});

test('RN-F12.06 invertido -> 400 com as datas em DD/MM/AAAA; mesmo dia e uma data so passam', async () => {
  const { gestor } = await montar();
  for (const url of ROTAS_PERIODO) {
    recusa(await gestor('get', `${url}?data_inicio=2026-11-30&data_fim=2026-11-01`), INV('30/11/2026', '01/11/2026'), url);
    for (const q of ['data_inicio=2026-11-01&data_fim=2026-11-01', 'data_inicio=2026-11-01', 'data_fim=2026-11-01',
      'data_inicio=&data_fim=', 'data_inicio=2026-11-01T10:00&data_fim=2026-11-01', '']) {
      const r = await gestor('get', `${url}?${q}`);
      assert.strictEqual(r.status, 200, `${url}?${q}: ${r.status} ${JSON.stringify(r.body)}`);
    }
  }
});

test('RN-F12.07 o periodo filtra como antes; Motorista continua 403 antes do 400', async () => {
  const { gestor, car, ctx } = await montar();
  await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, valor_total: 50, data_abastecimento: '2026-11-10', km_abastecimento: 1100 });
  const dentro = await gestor('get', '/api/frotas/relatorios/consumo?data_inicio=2026-11-01&data_fim=2026-11-30');
  assert.strictEqual(dentro.body.length, 1);
  const fora = await gestor('get', '/api/frotas/relatorios/consumo?data_inicio=2026-11-11');
  assert.strictEqual(fora.body.length, 0);
  const ana = ctx.como(MOTORISTA);
  for (const url of ROTAS_PERIODO) assert.strictEqual((await ana('get', `${url}?data_inicio=outubro`)).status, 403, url);
  // pelo servico tambem
  await assert.rejects(() => frotasService.relatorioConsumo(ctx.db, { data_inicio: '2026-11-30', data_fim: '2026-11-01' }),
    (e) => e.status === 400 && e.message === INV('30/11/2026', '01/11/2026'));
  await assert.rejects(() => frotasService.relatorioCustosPorVeiculo(ctx.db, { data_fim: 'ontem' }), (e) => e.status === 400 && e.message === FIM);
});

// ── C28 ──────────────────────────────────────────────────────────────────────

test('RN-F12.09 CEP da empresa sem 8 digitos sai da linha da origem; com 8 sai formatado', async () => {
  const { ctx, gestor } = await montar();
  await dbRun(ctx.db, 'CREATE TABLE IF NOT EXISTS configuracoes (id INTEGER PRIMARY KEY AUTOINCREMENT, chave TEXT UNIQUE NOT NULL, valor TEXT)');
  const config = (k, v) => dbRun(ctx.db, 'INSERT OR REPLACE INTO configuracoes (chave, valor) VALUES (?, ?)', [k, v]);
  await config('empresa_endereco', 'Av. Angelo Demarchi 130');
  await config('empresa_cidade', 'São Bernardo do Campo');
  await config('empresa_estado', 'SP');
  const BASE = 'Av. Angelo Demarchi 130, São Bernardo do Campo/SP';
  for (const torto of ['123', 'CEP 123', '0984410', '098441000', 'abc']) {
    await config('empresa_cep', torto);
    assert.strictEqual((await gestor('get', '/api/frotas/meta')).body.origemEndereco, BASE, `CEP ${torto}`);
  }
  for (const bom of ['09844100', '09844-100', '09.844-100']) {
    await config('empresa_cep', bom);
    assert.strictEqual((await gestor('get', '/api/frotas/meta')).body.origemEndereco, `${BASE}, CEP 09844-100`, `CEP ${bom}`);
  }
});

// ── Integracao (T6) ──────────────────────────────────────────────────────────

test('T6 (a) pela rota: gestor edita a viagem mandando o formulario inteiro; km torto 400 e o km do veiculo nao muda', async () => {
  const { gestor, car, veic } = await montar();
  const vg = (await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id, km_saida: '1000', km_retorno: '1250', destino: 'A' })).body;
  assert.strictEqual((await veic()).km_atual, 1250);
  const lida = (await gestor('get', '/api/frotas/viagens')).body.find((x) => x.id === vg.id);
  const form = { veiculo_id: lida.veiculo_id, km_saida: lida.km_saida, km_retorno: lida.km_retorno, destino: 'B', finalidade: null };
  const ok = await gestor('put', `/api/frotas/viagens/${vg.id}`, form);
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual([ok.body.destino, ok.body.km_saida, ok.body.km_retorno], ['B', 1000, 1250]);
  recusa(await gestor('put', `/api/frotas/viagens/${vg.id}`, { ...form, km_retorno: '1300,5' }), KM, 'virgula');
  assert.strictEqual((await veic()).km_atual, 1250, 'o MAX do veiculo nao recebeu nada');
  const ok2 = await gestor('put', `/api/frotas/viagens/${vg.id}`, { ...form, km_retorno: '1300.5' });
  assert.strictEqual(ok2.status, 200);
  assert.strictEqual((await veic()).km_atual, 1300.5);
});

test('T6 (b) relatorio invertido 400; o mesmo periodo corrigido 200 com a linha', async () => {
  const { gestor, car } = await montar();
  await gestor('post', '/api/frotas/manutencoes', { veiculo_id: car.id, descricao: 'x', custo: 300, data_manutencao: '2026-11-15' });
  recusa(await gestor('get', '/api/frotas/relatorios/custos-por-veiculo?data_inicio=2026-11-30&data_fim=2026-11-01'), INV('30/11/2026', '01/11/2026'), 'inv');
  const r = await gestor('get', '/api/frotas/relatorios/custos-por-veiculo?data_inicio=2026-11-01&data_fim=2026-11-30');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.find((x) => x.id === car.id).custo_manutencao, 300);
});

// ── Fase 5 (revisao adversarial) ─────────────────────────────────────────────

test('Fase 5 (1) RN-F11.02 x RN-F12.03: km antigo negativo nao mexido + motorista lancou no meio -> 200, o do motorista fica', async () => {
  const { ctx, gestor, car, veic } = await montar();
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET km_atual = -5 WHERE id = ?', [car.id]);
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET km_atual = 1200 WHERE id = ?', [car.id]); // o portal, com o cadastro aberto
  const r = await gestor('put', `/api/frotas/veiculos/${car.id}`, { cor: 'azul', km_atual: -5, leituras_lidas: { km_atual: -5, horimetro_atual: 0 } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual((await veic()).km_atual, 1200);
  // mexido para outro negativo continua recusado
  recusa(await gestor('put', `/api/frotas/veiculos/${car.id}`, { km_atual: -6, leituras_lidas: { km_atual: -5 } }), KM, 'mexido torto');
});

test('Fase 5 (2) RN-F12.05: texto depois da data, ou hora impossivel -> 400; hora de verdade passa', async () => {
  const { gestor } = await montar();
  for (const url of ROTAS_PERIODO) {
    for (const torta of ['2026-11-01x', '2026-11-01 lixo', '2026-11-01T99:99', '2026-11-01T10:60', '2026-11-01T']) {
      recusa(await gestor('get', `${url}?data_inicio=${encodeURIComponent(torta)}`), INI, `${url} ${torta}`);
    }
    for (const boa of ['2026-11-01T10:00', '2026-11-01 23:59:59', '2026-11-01T10:00:00.000Z']) {
      assert.strictEqual((await gestor('get', `${url}?data_inicio=${encodeURIComponent(boa)}`)).status, 200, `${url} ${boa}`);
    }
  }
});

test('Fase 5 (4b) RN-F12.03: km 0 digitado sobre gravado vazio grava 0 (nao vira nao informado)', async () => {
  const { gestor, car } = await montar();
  const ab = (await gestor('post', '/api/frotas/abastecimentos', { veiculo_id: car.id, litros: 10, data_abastecimento: '2026-11-01' })).body;
  assert.strictEqual(ab.km_abastecimento, null);
  const r = await gestor('put', `/api/frotas/abastecimentos/${ab.id}`, { km_abastecimento: 0 });
  assert.strictEqual(r.body.km_abastecimento, 0);
  const vg = (await gestor('post', '/api/frotas/viagens', { veiculo_id: car.id })).body;
  const rv = await gestor('put', `/api/frotas/viagens/${vg.id}`, { km_saida: '0' });
  assert.strictEqual(rv.body.km_saida, 0);
});

test('T6 (c) pelo servico: CEP torto fora da origem do portal tambem', async () => {
  const { ctx, gestor } = await montar();
  await gestor('post', '/api/frotas/motoristas', { nome: 'Ana', usuario_id: 2 });
  await dbRun(ctx.db, 'CREATE TABLE IF NOT EXISTS configuracoes (id INTEGER PRIMARY KEY AUTOINCREMENT, chave TEXT UNIQUE NOT NULL, valor TEXT)');
  await dbRun(ctx.db, "INSERT INTO configuracoes (chave, valor) VALUES ('empresa_cidade', 'Santo André'), ('empresa_cep', '0912')");
  assert.strictEqual(await frotasService.enderecoDaOrigem(ctx.db), 'Santo André');
  assert.deepStrictEqual((await portalService.inicio(ctx.db, MOTORISTA)).origem, { nome: 'GMP', endereco: 'Santo André' });
});

(async () => {
  console.log('\nFrota Etapa 12 — km, datas dos relatorios e CEP conferidos (E11, E15, C28)\n');
  for (const [name, fn] of testes) {
    try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
  }
  console.log(`\nResultado: ${passed} passou, ${failed} falhou\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
