/**
 * Etapa 378 (Frota) — o filtro por veiculo e periodo do Checklist Diario e de Multas, e a planilha de um veiculo so.
 *
 *   RN-378.01  Checklist: ?veiculo_id, ?data_inicio, ?data_fim pela data do checklist (data_checklist), pontas incluidas; torta ou
 *              invertida -> 400; o escopo do motorista continua valendo
 *   RN-378.02  Multas: o mesmo, pelo dia da multa (diaDaMultaSql) — a data da infracao; sem ela, o dia de Brasilia do lancamento
 *   RN-378.03  planilha com ?veiculo_id: as cinco abas de lancamento (Viagens, Checklist, Abastecimentos, Manutencoes, Multas) so com o
 *              veiculo; Cadastro e Documentos inteiros (como no periodo); junta com o periodo; o nome do arquivo leva a placa;
 *              veiculo torto -> 400, inexistente -> 404; o excluido sai (o historico dele continua la)
 *
 * Molde: frotasEtapa376.api.test.js. Plano: docs/superpowers/plans/2026-12-21-frotas-etapa376-alertas-filtros-datas.md
 * Executar: cd server && node tests/api/frotasEtapa378.api.test.js
 */
const assert = require('assert');
const XLSX = require('xlsx');
const { createFrotasTestApp, ADMIN, MOTORISTA, CONSULTA } = require('../helpers/frotasTestApp');
const { dbRun } = require('../../services/frotas/db');
const exportacaoService = require('../../services/frotas/exportacaoService');
const { hojeLocalISO } = require('../../services/diaLocal');

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

const ok = (r, s = 200) => { assert.strictEqual(r.status, s, JSON.stringify(r.body)); return r.body; };
const DIAS = ['2026-11-30', '2026-12-01', '2026-12-15', '2026-12-31', '2027-01-01'];

async function montar() {
  const ctx = await createFrotasTestApp();
  const gestor = ctx.como(ADMIN);
  const carA = ok(await gestor('post', '/api/frotas/veiculos', { placa: 'AAA0378', km_atual: 100 }), 201);
  const carB = ok(await gestor('post', '/api/frotas/veiculos', { placa: 'BBB0378', km_atual: 100 }), 201);
  const ana = ok(await gestor('post', '/api/frotas/motoristas', { nome: 'Ana Motorista', usuario_id: MOTORISTA.id }), 201);
  const checklist = (c) => dbRun(ctx.db, `INSERT INTO frotas_checklists (veiculo_id, motorista_id, data_checklist, horario, tipo_registro)
    VALUES (?,?,?,?,?)`, [c.veiculo_id, c.motorista_id ?? null, c.data_checklist, c.horario || '08:00', 'inspecao']);
  const multa = (c) => dbRun(ctx.db, `INSERT INTO frotas_multas (veiculo_id, motorista_id, data_infracao, descricao, valor, created_at)
    VALUES (?,?,?,?,?,?)`, [c.veiculo_id, c.motorista_id ?? null, c.data_infracao ?? null, c.descricao || 'Excesso', 100,
    c.created_at || '2026-12-21 12:00:00']);
  return { ctx, db: ctx.db, gestor, carA, carB, ana, checklist, multa };
}

function abasDe(buffer) {
  const wb = XLSX.read(buffer);
  return Object.fromEntries(wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1 }).slice(1)]));
}

test('RN-378.01/02 Checklist e Multas: veiculo e periodo no servidor, com as pontas; torto e invertido 400', async () => {
  const { gestor, carA, carB, checklist, multa } = await montar();
  for (const v of [carA, carB]) {
    for (const d of DIAS) {
      await checklist({ veiculo_id: v.id, data_checklist: d });
      await multa({ veiculo_id: v.id, data_infracao: d });
    }
  }
  const campo = { checklists: 'data_checklist', multas: 'data_infracao' };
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
      [400, 'A data inicial (31/12/2026) é depois da data final (01/12/2026). Corrija o período.'], `${lista}: invertido`);
    assert.strictEqual((await gestor('get', `/api/frotas/${lista}?data_inicio=2026-02-30`)).status, 400, `${lista}: torto`);
  }
});

test('RN-378.02 multa sem data da infracao: o dia de Brasilia do lancamento', async () => {
  const { gestor, carA, multa } = await montar();
  // 01h UTC do dia 11 = 22h do dia 10 em Brasilia
  await multa({ veiculo_id: carA.id, data_infracao: null, created_at: '2026-12-11 01:00:00' });
  await multa({ veiculo_id: carA.id, data_infracao: '', created_at: '2026-12-11 01:00:00' });
  const n = async (d) => ok(await gestor('get', `/api/frotas/multas?data_inicio=${d}&data_fim=${d}`)).length;
  assert.deepStrictEqual([await n('2026-12-10'), await n('2026-12-11')], [2, 0]);
});

test('RN-378.01/02 o filtro nao abre o que e dos outros: o motorista filtra so os seus; Consulta filtra', async () => {
  const { ctx, carA, ana, checklist, multa } = await montar();
  await checklist({ veiculo_id: carA.id, motorista_id: ana.id, data_checklist: '2026-12-10' });
  await checklist({ veiculo_id: carA.id, data_checklist: '2026-12-10' });
  await multa({ veiculo_id: carA.id, motorista_id: ana.id, data_infracao: '2026-12-10' });
  await multa({ veiculo_id: carA.id, data_infracao: '2026-12-10' });
  for (const lista of ['checklists', 'multas']) {
    const url = `/api/frotas/${lista}?veiculo_id=${carA.id}&data_inicio=2026-12-10&data_fim=2026-12-10`;
    assert.deepStrictEqual(ok(await ctx.como(MOTORISTA)('get', url)).map((r) => r.motorista_id), [ana.id], lista);
    assert.strictEqual(ok(await ctx.como(CONSULTA)('get', url)).length, 2, lista);
  }
});

test('RN-378.03 planilha de um veiculo: as cinco abas de lancamento so com ele; Cadastro e Documentos inteiros; junta com o periodo', async () => {
  const { ctx, db, carA, carB, checklist, multa } = await montar();
  for (const v of [carA, carB]) {
    for (const d of ['2026-12-01', '2026-12-15']) {
      await checklist({ veiculo_id: v.id, data_checklist: d });
      await multa({ veiculo_id: v.id, data_infracao: d });
      await dbRun(db, 'INSERT INTO frotas_abastecimentos (veiculo_id, data_abastecimento, litros, valor_total) VALUES (?,?,1,1)', [v.id, d]);
      await dbRun(db, "INSERT INTO frotas_manutencoes (veiculo_id, data_manutencao, descricao, tipo) VALUES (?,?,'X','corretiva')", [v.id, d]);
      await dbRun(db, "INSERT INTO frotas_viagens (veiculo_id, data_saida, status) VALUES (?,?,'concluida')", [v.id, `${d}T08:00`]);
    }
    await dbRun(db, "INSERT INTO frotas_documentos (veiculo_id, tipo, data_vencimento, status) VALUES (?,'crlv','2027-06-01','ativo')", [v.id]);
  }
  // [aba, coluna da placa]
  const LANCAMENTO = [['Viagens e KM', 1], ['Checklist', 3], ['Abastecimentos', 1], ['Manutenções', 1], ['Multas', 1]];
  const placas = (abas, aba, col) => abas[aba].map((l) => l[col]);
  const tudo = abasDe((await exportacaoService.exportarPlanilha(db, {})).buffer);
  for (const [aba, col] of LANCAMENTO) assert.strictEqual(placas(tudo, aba, col).length, 4, `${aba}: sem filtro, os dois`);

  const { buffer, nomeArquivo } = await exportacaoService.exportarPlanilha(db, { veiculo_id: String(carA.id) });
  const soA = abasDe(buffer);
  for (const [aba, col] of LANCAMENTO) {
    assert.deepStrictEqual(placas(soA, aba, col), ['AAA0378', 'AAA0378'], `${aba}: so o veiculo pedido`);
  }
  assert.deepStrictEqual(placas(soA, 'Cadastro Frota', 0), ['AAA0378', 'BBB0378'], 'Cadastro inteiro');
  assert.deepStrictEqual(placas(soA, 'Documentos', 0), ['AAA0378', 'BBB0378'], 'Documentos inteiros');
  assert.strictEqual(nomeArquivo, `controle-de-frota-AAA0378-${hojeLocalISO()}.xlsx`);

  const comPeriodo = abasDe((await exportacaoService.exportarPlanilha(db,
    { veiculo_id: carB.id, data_inicio: '2026-12-15', data_fim: '2026-12-15' })).buffer);
  for (const [aba, col] of LANCAMENTO) assert.deepStrictEqual(placas(comPeriodo, aba, col), ['BBB0378'], `${aba}: veiculo + periodo`);

  // pela rota: o veiculo chega ao servico e da nome ao arquivo
  const binario = (res, cb) => { const p = []; res.on('data', (c) => p.push(c)); res.on('end', () => cb(null, Buffer.concat(p))); };
  ctx.setUser(ADMIN);
  const r = await ctx.req('get', `/api/frotas/exportar.xlsx?veiculo_id=${carB.id}`).buffer(true).parse(binario);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers['content-disposition'], `attachment; filename="controle-de-frota-BBB0378-${hojeLocalISO()}.xlsx"`);
  assert.deepStrictEqual(placas(abasDe(r.body), 'Multas', 1), ['BBB0378', 'BBB0378']);
});

test('RN-378.03 planilha: veiculo torto 400, inexistente 404; o excluido sai com o historico', async () => {
  const { ctx, db, gestor, carA, checklist } = await montar();
  ctx.setUser(ADMIN);
  for (const torto of ['abc', '0', '-1', '1.5']) {
    const r = await gestor('get', `/api/frotas/exportar.xlsx?veiculo_id=${encodeURIComponent(torto)}`);
    assert.deepStrictEqual([r.status, r.body.error], [400, 'Veículo inválido.'], `torto: ${torto}`);
  }
  const r404 = await gestor('get', '/api/frotas/exportar.xlsx?veiculo_id=99999');
  assert.deepStrictEqual([r404.status, r404.body.error], [404, 'Veículo não encontrado.']);
  await checklist({ veiculo_id: carA.id, data_checklist: '2026-12-01' });
  ok(await gestor('delete', `/api/frotas/veiculos/${carA.id}`));
  const abas = abasDe((await exportacaoService.exportarPlanilha(db, { veiculo_id: carA.id })).buffer);
  assert.deepStrictEqual(abas.Checklist.map((l) => l[3]), ['AAA0378'], 'o excluido continua com o historico');
  const sem = await exportacaoService.exportarPlanilha(db, { veiculo_id: '' });
  assert.strictEqual(sem.nomeArquivo, `controle-de-frota-${hojeLocalISO()}.xlsx`, 'vazio = todos, nome de sempre');
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed += 1; console.log(`  ok  ${nome}`); } catch (e) { failed += 1; console.log(`  FALHOU  ${nome}\n    ${e.stack}`); }
  }
  console.log(`\nfrotasEtapa378: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})();
