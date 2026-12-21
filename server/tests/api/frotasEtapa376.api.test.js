/**
 * Etapa 376 (Frota) — a viagem que nao voltou, o filtro por veiculo e periodo, todos os alertas no painel e o consumo alto da maquina.
 *
 *   RN-376.01  viagem em andamento ha MAIS de 24 h (relogio de Brasilia) gera o alerta 'viagem', com veiculo, motorista e desde quando;
 *              24 h exatas, nao. Saida so com o dia conta do fim do dia; sem saida, do lancamento (created_at, UTC)
 *   RN-376.02  so 'em_andamento'; veiculo excluido so quando a viagem ainda prende um motorista
 *   RN-376.03  Abastecimentos, Viagens e Manutencoes: ?veiculo_id, ?data_inicio, ?data_fim no servidor, com as pontas incluidas; torta
 *              ou invertida -> 400; o escopo do motorista continua valendo
 *   RN-376.04  viagem sem saida entra no periodo pelo dia (de Brasilia) do lancamento — na lista e na planilha
 *   RN-376.06  o painel devolve TODOS os alertas, criticos primeiro; o cartao conta os mesmos
 *   RN-376.07  consumo alto da maquina: L/h acima de 1,5x o esperado; menos de 5 h desde o anterior, ou anterior com data depois, nao conta
 *   RN-376.05  as datas das frases dos alertas em dd/mm/aaaa
 *
 * Plano: docs/superpowers/plans/2026-12-21-frotas-etapa376-alertas-filtros-datas.md
 * Executar: cd server && node tests/api/frotasEtapa376.api.test.js
 */
const assert = require('assert');
const XLSX = require('xlsx');
const { createFrotasTestApp, ADMIN, MOTORISTA, MOTORISTA2, CONSULTA } = require('../helpers/frotasTestApp');
const { dbRun, dbGet } = require('../../services/frotas/db');
const frotasService = require('../../services/frotas/frotasService');
const exportacaoService = require('../../services/frotas/exportacaoService');
const { hojeLocalISO, somarDiasISO } = require('../../services/diaLocal');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

// 21/12/2026 10:00 em Brasilia
const AGORA = new Date('2026-12-21T13:00:00Z');
const ok = (r, s = 200) => { assert.strictEqual(r.status, s, JSON.stringify(r.body)); return r.body; };

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const carA = ok(await gestor('post', '/api/frotas/veiculos', { placa: 'AAA0376', km_atual: 100 }), 201);
  const carB = ok(await gestor('post', '/api/frotas/veiculos', { placa: 'BBB0376', km_atual: 100 }), 201);
  const ana = ok(await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id }), 201);
  const bruno = ok(await gestor('post', '/api/frotas/motoristas', { nome: 'Bruno Motorista', usuario_id: MOTORISTA2.id }), 201);
  const viagem = async (c) => (await dbRun(ctx.db, `INSERT INTO frotas_viagens
    (veiculo_id, motorista_id, data_saida, data_retorno, destino, status, condutor_nome, created_at) VALUES (?,?,?,?,?,?,?,?)`,
  [c.veiculo_id, c.motorista_id ?? null, c.data_saida ?? null, c.data_retorno ?? null, c.destino ?? null, c.status || 'em_andamento',
    c.condutor_nome ?? null, c.created_at || '2026-12-21 12:00:00'])).lastID;
  const deViagem = async (agora = AGORA) => (await frotasService.getAlertas(ctx.db, hojeLocalISO(agora), agora)).filter((a) => a.tipo === 'viagem');
  return { ctx, db: ctx.db, gestor, carA, carB, ana, bruno, viagem, deViagem };
}

test('RN-376.01 mais de 24 h aberta alerta, com veiculo, motorista e desde quando; 24 h exatas, nao', async () => {
  const { carA, carB, ana, viagem, deViagem } = await montar();
  assert.strictEqual(frotasService.HORAS_VIAGEM_SEM_RETORNO, 24);
  const id = await viagem({ veiculo_id: carA.id, motorista_id: ana.id, data_saida: '2026-12-20T09:59', destino: 'Cliente Sul' });
  await viagem({ veiculo_id: carB.id, data_saida: '2026-12-20T10:00' }); // 24 h exatas
  const r = await deViagem();
  assert.deepStrictEqual(r.map((a) => [a.titulo, a.descricao, a.severidade, a.referencia_id, a.veiculo_id, a.data, a.dias_restantes]), [[
    'Viagem aberta há mais de 24 horas — AAA0376',
    'Ana Motorista saiu em 20/12/2026 às 09:59 e ainda não registrou o retorno · Destino: Cliente Sul',
    'alto', id, carA.id, '2026-12-20', null]]);
  // um minuto depois a outra tambem
  assert.strictEqual((await deViagem(new Date(AGORA.getTime() + 60000))).length, 2);
});

test('RN-376.01 na virada da meia-noite: das 21h as 24h de Brasilia (o dia UTC ja e o seguinte) a conta nao adianta', async () => {
  const { carA, viagem, deViagem } = await montar();
  await viagem({ veiculo_id: carA.id, data_saida: '2026-12-20T23:30' });
  assert.strictEqual((await deViagem(new Date('2026-12-22T02:29:00Z'))).length, 0, '23h29 do dia 21');
  assert.strictEqual((await deViagem(new Date('2026-12-22T02:31:00Z'))).length, 1, '23h31 do dia 21');
});

test('RN-376.01 saida so com o dia conta do fim do dia; sem saida, do lancamento; data torta tambem; futura nao', async () => {
  const { carA, carB, viagem, deViagem, db } = await montar();
  await viagem({ veiculo_id: carA.id, data_saida: '2026-12-20', created_at: '2026-12-01 12:00:00' });
  assert.strictEqual((await deViagem()).length, 0, 'saiu ontem, sem hora: pode ter saido a noite');
  await dbRun(db, "UPDATE frotas_viagens SET data_saida = '2026-12-19'");
  assert.strictEqual((await deViagem())[0].descricao, 'Motorista não informado: saiu em 19/12/2026 e ainda não registrou o retorno');
  // 02h do dia 20 em UTC = 23h do dia 19 em Brasilia
  await viagem({ veiculo_id: carB.id, data_saida: null, created_at: '2026-12-20 02:00:00' });
  assert.strictEqual((await deViagem()).find((a) => a.veiculo_id === carB.id).descricao,
    'Motorista não informado: viagem lançada em 19/12/2026 às 23:00, sem a hora da saída, e ainda sem retorno');
  for (const torta of ['', 'ontem', '2026-02-30T10:00']) {
    await dbRun(db, 'UPDATE frotas_viagens SET data_saida = ? WHERE veiculo_id = ?', [torta, carB.id]);
    assert.strictEqual((await deViagem()).filter((a) => a.veiculo_id === carB.id).length, 1, `data torta: ${torta}`);
  }
  await dbRun(db, "UPDATE frotas_viagens SET data_saida = '2026-12-22T08:00' WHERE veiculo_id = ?", [carB.id]);
  assert.strictEqual((await deViagem()).filter((a) => a.veiculo_id === carB.id).length, 0, 'saida futura');
});

test('RN-376.02 so em andamento; retorno digitado sem concluir avisa o que falta; veiculo excluido so se prende um motorista', async () => {
  const { ctx, gestor, carA, carB, ana, bruno, viagem, deViagem } = await montar();
  for (const status of ['solicitada', 'aprovada', 'concluida', 'cancelada']) {
    await viagem({ veiculo_id: carA.id, motorista_id: ana.id, data_saida: '2026-12-10T08:00', status });
  }
  assert.deepStrictEqual(await deViagem(), []);
  await viagem({ veiculo_id: carA.id, motorista_id: ana.id, data_saida: '2026-12-10T08:00', data_retorno: '2026-12-10T12:00', condutor_nome: 'Caio' });
  assert.strictEqual((await deViagem())[0].descricao,
    'Ana Motorista saiu em 10/12/2026 às 08:00; retorno em 10/12/2026 às 12:00, mas a viagem não foi concluída · Condutor: Caio');
  await viagem({ veiculo_id: carB.id, motorista_id: bruno.id, data_saida: '2026-12-09T08:00' });
  ok(await gestor('delete', `/api/frotas/veiculos/${carB.id}`));
  const comMotorista = await deViagem();
  assert.deepStrictEqual(comMotorista.map((a) => a.titulo),
    ['Viagem aberta há mais de 24 horas — BBB0376 (veículo excluído)', 'Viagem aberta há mais de 24 horas — AAA0376'], 'a mais antiga primeiro');
  await dbRun(ctx.db, 'UPDATE frotas_viagens SET motorista_id = NULL WHERE veiculo_id = ?', [carB.id]);
  assert.strictEqual((await deViagem()).length, 1, 'sem motorista preso, o veiculo excluido nao alerta');
});

test('RN-376.03 filtro por veiculo e periodo nas tres listas, com as pontas; torto e invertido 400', async () => {
  const { ctx, gestor, carA, carB, viagem } = await montar();
  for (const v of [carA, carB]) {
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-15', '2026-12-31', '2027-01-01']) {
      await dbRun(ctx.db, 'INSERT INTO frotas_abastecimentos (veiculo_id, data_abastecimento, litros, valor_total) VALUES (?,?,1,1)', [v.id, d]);
      await dbRun(ctx.db, "INSERT INTO frotas_manutencoes (veiculo_id, data_manutencao, descricao, tipo) VALUES (?,?,'X','corretiva')", [v.id, d]);
      await viagem({ veiculo_id: v.id, data_saida: `${d}T23:59`, status: 'concluida' });
    }
  }
  const campo = { abastecimentos: 'data_abastecimento', manutencoes: 'data_manutencao', viagens: 'data_saida' };
  for (const lista of Object.keys(campo)) {
    const pede = async (q) => ok(await gestor('get', `/api/frotas/${lista}?${q}`)).map((r) => [r.veiculo_id, r[campo[lista]].slice(0, 10)]);
    assert.strictEqual((await pede('')).length, 10, `${lista}: sem filtro, tudo`);
    assert.deepStrictEqual(await pede(`veiculo_id=${carA.id}&data_inicio=2026-12-01&data_fim=2026-12-31`),
      [[carA.id, '2026-12-31'], [carA.id, '2026-12-15'], [carA.id, '2026-12-01']], `${lista}: pontas incluidas`);
    assert.strictEqual((await pede('data_inicio=2026-12-31')).length, 4, `${lista}: so a inicial`);
    assert.strictEqual((await pede('data_fim=2026-12-01')).length, 4, `${lista}: so a final`);
    assert.strictEqual((await pede('data_inicio=2026-12-15&data_fim=2026-12-15')).length, 2, `${lista}: um dia so`);
    const inv = await gestor('get', `/api/frotas/${lista}?data_inicio=2026-12-31&data_fim=2026-12-01`);
    assert.deepStrictEqual([inv.status, inv.body.error],
      [400, 'A data inicial (31/12/2026) é depois da data final (01/12/2026). Corrija o período.']);
    assert.strictEqual((await gestor('get', `/api/frotas/${lista}?data_inicio=2026-02-30`)).status, 400);
  }
});

test('RN-376.03 o filtro nao abre o que e dos outros: o motorista filtra so os seus; Consulta filtra', async () => {
  const { ctx, carA, ana, bruno, viagem } = await montar();
  await viagem({ veiculo_id: carA.id, motorista_id: ana.id, data_saida: '2026-12-10T08:00', status: 'concluida' });
  await viagem({ veiculo_id: carA.id, motorista_id: bruno.id, data_saida: '2026-12-10T09:00', status: 'concluida' });
  const url = `/api/frotas/viagens?veiculo_id=${carA.id}&data_inicio=2026-12-10&data_fim=2026-12-10`;
  assert.deepStrictEqual(ok(await ctx.como(MOTORISTA)('get', url)).map((r) => r.motorista_id), [ana.id]);
  assert.strictEqual(ok(await ctx.como(CONSULTA)('get', url)).length, 2);
  assert.strictEqual((await ctx.como(MOTORISTA)('get', '/api/frotas/alertas')).status, 403);
});

test('RN-376.04 viagem sem saida: o dia de Brasilia do lancamento, na lista e na planilha', async () => {
  const { ctx, gestor, carA, viagem } = await montar();
  // 01h UTC do dia 11 = 22h do dia 10 em Brasilia
  await viagem({ veiculo_id: carA.id, data_saida: null, status: 'solicitada', created_at: '2026-12-11 01:00:00' });
  const n = async (d) => ok(await gestor('get', `/api/frotas/viagens?data_inicio=${d}&data_fim=${d}`)).length;
  assert.deepStrictEqual([await n('2026-12-10'), await n('2026-12-11')], [1, 0]);
  const aba = async (d) => {
    const { buffer } = await exportacaoService.exportarPlanilha(ctx.db, { data_inicio: d, data_fim: d });
    return XLSX.utils.sheet_to_json(XLSX.read(buffer).Sheets['Viagens e KM'], { header: 1 }).slice(1).map((l) => l[0]);
  };
  assert.deepStrictEqual([await aba('2026-12-10'), await aba('2026-12-11')], [['2026-12-10'], []]);
});

test('RN-376.05 a frase da CNH traz a data em dia/mes/ano', async () => {
  const { ctx, ana } = await montar();
  await dbRun(ctx.db, "UPDATE frotas_motoristas SET cnh_validade = '2026-12-31', cnh_categoria = 'D' WHERE id = ?", [ana.id]);
  const a = (await frotasService.getAlertas(ctx.db, '2026-12-21', AGORA)).find((x) => x.tipo === 'cnh');
  assert.strictEqual(a.descricao, 'Categoria D vence em 31/12/2026');
});

test('RN-376.06 o painel traz todos os alertas, criticos primeiro, e o cartao conta os mesmos', async () => {
  const { ctx, gestor, carA } = await montar();
  const hoje = hojeLocalISO();
  for (let i = 0; i < 18; i += 1) {
    await dbRun(ctx.db, "INSERT INTO frotas_multas (veiculo_id, descricao, valor, status_pagamento, data_vencimento) VALUES (?,?,1,'pendente',?)", [carA.id, `M${i}`, hoje]);
  }
  await dbRun(ctx.db, "INSERT INTO frotas_documentos (veiculo_id, tipo, data_vencimento, status) VALUES (?,'ipva',?,'ativo')", [carA.id, somarDiasISO(hoje, -3)]);
  const p = ok(await gestor('get', '/api/frotas/dashboard?refresh=1'));
  assert.deepStrictEqual([p.alertasCount, p.alertas.length, p.alertas[0].severidade], [19, 19, 'critico']);
});

test('RN-376.07 a regua do consumo alto: acima de 1,5x; no limite, sem esperado e intervalo curto, nao', () => {
  const f = frotasService.consumoMaquinaAcimaDoEsperado;
  assert.deepStrictEqual([frotasService.LIMIAR_CONSUMO_ALTO_MAQUINA, frotasService.HORAS_MINIMAS_CONSUMO_ALTO], [1.5, 5]);
  const c = (lh, horas = 10, extra = {}) => ({ consumo_litros_hora: lh, horas_desde_anterior: horas, anterior_depois: false, ...extra });
  assert.deepStrictEqual([
    f(c(6.01), 4), f(c(6), 4), f(c(9, 4.9), 4), f(c(9, 5), 4), f(c(9), null), f(c(9), 0), f(c(null), 4), f(c(9, 10, { anterior_depois: true }), 4),
    f(null, 4),
  ], [true, false, false, true, false, false, false, false, false]);
});

test('RN-376.07 no banco: anterior lancado com data depois do proprio (horimetro trocado) nao vira alerta de consumo alto', async () => {
  const { ctx, gestor } = await montar();
  const maq = ok(await gestor('post', '/api/frotas/veiculos', { placa: 'MAQ0376', tipo_medicao: 'horimetro', consumo_lh_esperado: 4 }), 201);
  const abast = (d, h, l) => dbRun(ctx.db, `INSERT INTO frotas_abastecimentos (veiculo_id, data_abastecimento, litros, valor_total, horimetro_abastecimento)
    VALUES (?,?,?,1,?)`, [maq.id, d, l, h]);
  const consumo = async () => (await frotasService.getAlertas(ctx.db, '2026-12-21', AGORA)).filter((a) => a.tipo === 'consumo').map((a) => [a.titulo, a.descricao]);
  await abast('2026-12-10', 100, 40);
  await abast('2026-12-05', 110, 80); // 8 L/h contra um "anterior" que e do dia 10: a ordem das horas nao bate com a das datas
  assert.deepStrictEqual(await consumo(), []);
  await dbRun(ctx.db, "UPDATE frotas_abastecimentos SET data_abastecimento = '2026-12-12' WHERE horimetro_abastecimento = 110");
  assert.deepStrictEqual(await consumo(), [['Consumo alto — MAQ0376',
    'Abastecimento de 12/12/2026: 8,00 L/h (esperado 4,00 L/h). Confira se há vazamento ou erro de digitação']]);
  await dbRun(ctx.db, 'UPDATE frotas_veiculos SET consumo_lh_esperado = NULL WHERE id = ?', [maq.id]);
  assert.deepStrictEqual(await consumo(), [], 'sem o consumo esperado, nada');
});

test('Integracao: saida pelo portal esquecida -> alerta no painel -> a lista filtrada acha a viagem -> retorno -> alerta some e o carro sai de novo', async () => {
  const { ctx, gestor, carA, ana, bruno } = await montar();
  const { ITENS_CHECKLIST } = require('../../services/frotas/schema');
  const itens = Object.fromEntries(ITENS_CHECKLIST.map((i) => [i.chave, 'OK']));
  const deAna = ctx.como(MOTORISTA);
  const destino = ok(await gestor('post', '/api/frotas/destinos', { nome: 'Cliente Norte', logradouro: 'Rua A', numero: '1', bairro: 'Centro', cidade: 'Dourados', uf: 'MS' }), 201);
  ok(await deAna('post', '/api/frotas/portal/registros', { tipo: 'saida', veiculo_id: carA.id, km: 100, nivel_combustivel: '1/2', itens, destino_id: destino.id, finalidade: 'Entrega' }), 201);
  const painel = async () => ok(await gestor('get', '/api/frotas/dashboard?refresh=1')).alertas.filter((a) => a.tipo === 'viagem');
  assert.deepStrictEqual(await painel(), [], 'recem-saida nao alerta');
  const tresDias = somarDiasISO(hojeLocalISO(), -3);
  await dbRun(ctx.db, 'UPDATE frotas_viagens SET data_saida = ?', [`${tresDias}T08:00`]); // o tempo passou
  const [a] = await painel();
  assert.strictEqual(a.motorista_nome, 'Ana Motorista');
  // o que o botao "Ver viagem" pede
  const lista = ok(await gestor('get', `/api/frotas/viagens?veiculo_id=${a.veiculo_id}&status=em_andamento`));
  assert.deepStrictEqual(lista.map((v) => [v.id, v.motorista_id]), [[a.referencia_id, ana.id]]);
  // outro motorista nao consegue o carro enquanto a viagem esta aberta
  const deBruno = ctx.como(MOTORISTA2);
  const saidaBruno = { tipo: 'saida', veiculo_id: carA.id, km: 150, nivel_combustivel: '1/2', itens, destino_id: destino.id, finalidade: 'Entrega' };
  assert.strictEqual((await deBruno('post', '/api/frotas/portal/registros', saidaBruno)).status, 409);
  ok(await gestor('put', `/api/frotas/viagens/${a.referencia_id}`, { data_retorno: `${tresDias}T12:00`, km_retorno: 150, status: 'concluida' }));
  const semRefresh = ok(await gestor('get', '/api/frotas/dashboard')).alertas.filter((x) => x.tipo === 'viagem');
  assert.deepStrictEqual(semRefresh, [], 'sem o refresh: concluir a viagem limpa o cache do painel');
  ok(await deBruno('post', '/api/frotas/portal/registros', saidaBruno), 201);
  const nova = await dbGet(ctx.db, "SELECT motorista_id FROM frotas_viagens WHERE status = 'em_andamento'");
  assert.strictEqual(nova.motorista_id, bruno.id);
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ok  ${nome}`); } catch (e) { failed += 1; console.log(`  FALHOU  ${nome}\n    ${e.stack}`); }
  }
  console.log(`\nfrotasEtapa376: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})();
