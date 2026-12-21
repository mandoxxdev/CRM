/**
 * Etapa 378 (B1870 -> B1888) — as buscas do Almoxarifado ignoram o acento: "oculos" acha "Óculos", "ÓCULOS" e "óculos"; "acao" acha
 * "AÇÃO"; "óculos integração" acha "Óculos Integração" (as duas letras acentuadas de caixas diferentes, o limite B1013).
 *
 * `condicaoDeBusca(..., { semAcento: true })` acrescenta, por coluna, um `GLOB` com uma classe por letra ("[oOóÓòÒôÔõÕöÖ]") — a coluna
 * nao e transformada (o REPLACE encadeado custava 20-30x a busca atual em 10 mil linhas; o GLOB, 3-6x). As formas antigas (LIKE) continuam
 * na condicao: nada que era achado deixa de ser. Sem a opcao (o resto do sistema) a condicao e a mesma de antes.
 *
 * Cuidado com teste vazio: cada busca e conferida contra a lista sem filtro, que tem as linhas de fora, e o "sem a opcao" prova que o
 * mesmo termo NAO achava antes.
 * Executar: cd server && node tests/api/buscaSemAcentoAlmoxarifado.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbAll } = require('../../services/almoxarifado/db');
const { condicaoDeBusca } = require('../../services/buscaSemCaixa');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const ADMIN = { id: 1, nome: 'Adm 378', role: 'admin', is_superadmin: 1, email: 'a378@t.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 378: as buscas do Almoxarifado ignoram o acento ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const get = (u, q) => request(app).get(u.startsWith('/api') ? u : `${API}${u}`).query(q || {});
  const mat = async (codigo, nome) => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
    VALUES (?,?,'UN',0,1)`, [codigo, nome])).lastID;
  const OC1 = await mat('OC1-378', 'Óculos de proteção');
  const OC2 = await mat('OC2-378', 'ÓCULOS AMPLA VISÃO');
  const OC3 = await mat('OC3-378', 'óculos incolor');
  const ACA = await mat('ACA-378', 'KIT AÇÃO RÁPIDA');
  const MIS = await mat('MIS-378', 'Óculos Integração');
  const SAO = await mat('SAO-378', 'CHAVE SÃO JORGE');
  const PCT = await mat('PCT-378', 'Arruela 100% inox');
  const OUT = await mat('OUT-378', 'Luva de raspa');
  const todos = [OC1, OC2, OC3, ACA, MIS, SAO, PCT, OUT];
  const ids = (r) => { assert.strictEqual(r.status, 200, JSON.stringify(r.body).slice(0, 300)); return r.body.map((x) => x.id).sort((a, b) => a - b); };
  const doCenario = (lista, cen) => lista.filter((id) => cen.includes(id));
  const s = (a) => [...a].sort((x, y) => x - y);

  // o termo -> o que tem de achar, entre os do cenario
  const CASOS = [
    ['oculos', [OC1, OC2, OC3, MIS]],
    ['OCULOS', [OC1, OC2, OC3, MIS]],
    ['óculos', [OC1, OC2, OC3, MIS]],
    ['acao', [ACA, MIS]], // "Integração" tambem tem "ação"
    ['ação rápida', [ACA]],
    ['óculos integração', [MIS]],
    ['são', [OC2, SAO]], // "VISÃO" tambem tem "SÃO"
    ['sao jorge', [SAO]],
    ['100%', [PCT]],
    ['luva', [OUT]],
    ['xyz', []],
  ];

  await test('[RN-378.01] a regua: sem a opcao a condicao e a de antes (o resto do sistema nao muda); com a opcao, um GLOB por coluna', async () => {
    const antes = condicaoDeBusca(['a', 'b'], 'oculos');
    assert.strictEqual(antes.sql, "(COALESCE(a, '') LIKE ? OR COALESCE(a, '') LIKE ? OR COALESCE(b, '') LIKE ? OR COALESCE(b, '') LIKE ?)");
    assert.deepStrictEqual(antes.params, ['%oculos%', '%OCULOS%', '%oculos%', '%OCULOS%']);
    const com = condicaoDeBusca(['a'], 'oç', { semAcento: true });
    assert.strictEqual(com.sql, "(COALESCE(a, '') LIKE ? OR COALESCE(a, '') LIKE ? OR COALESCE(a, '') GLOB ?)");
    assert.strictEqual(com.params[2], '*[oóòôõöOÓÒÔÕÖ][cçCÇ]*');
    // os curingas do GLOB no termo valem como texto
    assert.strictEqual(condicaoDeBusca(['a'], '*?[', { semAcento: true }).params.pop(), '*[*][?][[]*');
    assert.deepStrictEqual(condicaoDeBusca(['a'], '   ', { semAcento: true }), { sql: '', params: [] });
  });

  await test('[RN-378.01] controle: o mesmo termo, pela regua SEM a opcao, nao achava (o teste sabe falhar)', async () => {
    const c = condicaoDeBusca(['nome'], 'oculos');
    const r = await dbAll(db, `SELECT id FROM materiais_almoxarifado WHERE ${c.sql}`, c.params);
    assert.deepStrictEqual(doCenario(r.map((x) => x.id), todos), []);
    const m = condicaoDeBusca(['nome'], 'óculos integração');
    assert.deepStrictEqual(doCenario((await dbAll(db, `SELECT id FROM materiais_almoxarifado WHERE ${m.sql}`, m.params)).map((x) => x.id), todos), []);
  });

  await test('[RN-378.02] lista de materiais (Almoxarifado e Compras): sem acento, sem caixa; o resto continua', async () => {
    for (const url of [`${API}/materiais`, '/api/compras/materiais/cadastro']) {
      assert.deepStrictEqual(doCenario(ids(await get(url)), todos), s(todos), `${url} sem filtro`);
      for (const [termo, esperado] of CASOS) {
        // eslint-disable-next-line no-await-in-loop
        assert.deepStrictEqual(doCenario(ids(await get(url, { search: termo })), todos), s(esperado), `${url} search="${termo}"`);
      }
    }
  });

  const mov = async (m) => (await dbRun(db, `INSERT INTO movimentacoes_almoxarifado (material_id, tipo, quantidade, saldo_anterior,
    saldo_posterior, motivo, usuario_nome) VALUES (?, 'ENTRADA', 1, 0, 1, 'teste 378', ?)`, [m, m === OC1 ? 'JOSÉ CONCEIÇÃO' : 'outro 378'])).lastID;
  const movs = {}; for (const m of todos) movs[m] = await mov(m); // eslint-disable-line no-await-in-loop
  const movsDe = (ms) => s(ms.map((m) => movs[m]));

  await test('[RN-378.03] movimentacoes: busca de material sem acento; % continua texto', async () => {
    const cen = movsDe(todos);
    assert.deepStrictEqual(doCenario(ids(await get('/movimentacoes')), cen), cen);
    for (const [termo, esperado] of CASOS) {
      // eslint-disable-next-line no-await-in-loop
      assert.deepStrictEqual(doCenario(ids(await get('/movimentacoes', { busca: termo })), cen), movsDe(esperado), `busca="${termo}"`);
    }
    assert.deepStrictEqual(doCenario(ids(await get('/movimentacoes', { busca: '%' })), cen), movsDe([PCT]), 'o % sozinho nao e curinga');
    assert.deepStrictEqual(doCenario(ids(await get('/movimentacoes', { busca: '_culos' })), cen), [], 'o _ nao e curinga');
  });

  await test('[RN-378.04] relatorio Historico de movimentacoes: o usuario sem acento', async () => {
    const cen = movsDe(todos);
    const url = `${API}/relatorios/historico-movimentacoes`;
    for (const [termo, esperado] of [['jose conceicao', [OC1]], ['JOSÉ', [OC1]], ['conceiçao', [OC1]], ['outro 378', todos.filter((m) => m !== OC1)]]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await get(url, { usuario: termo });
      assert.deepStrictEqual(doCenario(ids(r), cen), movsDe(esperado), `usuario="${termo}"`);
    }
  });

  await test('[RN-378.05] devolucoes: busca de material sem acento', async () => {
    const dev = {}; for (const m of todos) { /* eslint-disable-next-line no-await-in-loop */
      dev[m] = (await dbRun(db, 'INSERT INTO devolucoes_material_almoxarifado (material_id, quantidade, motivo) VALUES (?, 1, ?)', [m, 'teste 378'])).lastID; }
    const cen = s(Object.values(dev));
    for (const [termo, esperado] of CASOS) {
      // eslint-disable-next-line no-await-in-loop
      assert.deepStrictEqual(doCenario(ids(await get('/devolucoes', { busca: termo })), cen), s(esperado.map((m) => dev[m])), `busca="${termo}"`);
    }
  });

  await test('[RN-378.06] historico de inspecoes e remessas: fornecedor/terceiro e material sem acento', async () => {
    const rec = async (numero, forn) => (await dbRun(db, 'INSERT INTO recebimentos_material_almoxarifado (numero, fornecedor_nome) VALUES (?, ?)', [numero, forn])).lastID;
    const insp = async (r, m) => {
      const item = (await dbRun(db, `INSERT INTO recebimentos_material_itens_almoxarifado (recebimento_id, material_id, quantidade_esperada,
        quantidade_recebida) VALUES (?, ?, 1, 1)`, [r, m])).lastID;
      return (await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado (recebimento_item_id, quantidade_aprovada, quantidade_reprovada,
        conforme, data_inspecao) VALUES (?, 1, 0, 1, '2026-12-20 12:00:00')`, [item])).lastID;
    };
    const i1 = await insp(await rec('REC-378-A', 'AÇOS PARANÁ LTDA'), OC1);
    const i2 = await insp(await rec('REC-378-B', 'Luvas do Sul'), OUT);
    const ci = [i1, i2];
    assert.deepStrictEqual(doCenario(ids(await get('/inspecoes/historico')), ci), ci);
    assert.deepStrictEqual(doCenario(ids(await get('/inspecoes/historico', { fornecedor: 'acos parana' })), ci), [i1]);
    assert.deepStrictEqual(doCenario(ids(await get('/inspecoes/historico', { fornecedor: 'Aços Paraná' })), ci), [i1]);

    const rem = async (numero, terceiro, m) => {
      const id = (await dbRun(db, `INSERT INTO remessas_terceiro_almoxarifado (numero, fornecedor_nome, status) VALUES (?, ?, 'ABERTA')`,
        [numero, terceiro])).lastID;
      await dbRun(db, 'INSERT INTO itens_remessa_terceiro_almoxarifado (remessa_id, material_id, quantidade) VALUES (?, ?, 1)', [id, m]);
      return id;
    };
    const t1 = await rem('REM-378-1', 'TORNEARIA ÁVILA', OC2);
    const t2 = await rem('REM-378-2', 'Galvanoplastia Silva', OUT);
    const ct = [t1, t2];
    assert.deepStrictEqual(doCenario(ids(await get('/remessas-terceiros')), ct), ct);
    assert.deepStrictEqual(doCenario(ids(await get('/remessas-terceiros', { terceiro: 'avila' })), ct), [t1]);
    assert.deepStrictEqual(doCenario(ids(await get('/remessas-terceiros', { busca: 'oculos' })), ct), [t1]);
    assert.deepStrictEqual(doCenario(ids(await get('/remessas-terceiros', { busca: 'luva' })), ct), [t2]);
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
