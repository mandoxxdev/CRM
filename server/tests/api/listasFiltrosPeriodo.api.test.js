/**
 * Etapa 377 (Almoxarifado 1, itens 1 e 2; D (353) 3; B1862 a B1865) — as listas do Almoxarifado filtram no servidor por material, por
 * fornecedor/terceiro onde existe e pelo periodo com as duas pontas (o dia de Brasilia do instante gravado em UTC).
 *
 * - GET /movimentacoes: `busca` (codigo ou nome do material) e o periodo lido pela regua comum (`services/periodo.js`): data torta ou
 *   inicial depois da final -> 400 com a frase da tela (antes: a lista vazia, sem aviso).
 * - GET /devolucoes: `busca` e periodo (antes so material_id).
 * - GET /inspecoes/historico: `fornecedor` (o nome gravado no recebimento) e periodo; a linha traz `fornecedor_nome`.
 * - GET /remessas-terceiros: `terceiro`, `busca` (material de algum item) e periodo.
 *
 * Cuidado com teste vazio: cada filtro e conferido contra a lista sem filtro, que tem as linhas de fora.
 * Executar: cd server && node tests/api/listasFiltrosPeriodo.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const ADMIN = { id: 1, nome: 'Adm 377l', role: 'admin', is_superadmin: 1, email: 'a377l@t.com' };
const API = '/api/almoxarifado';
const INVERTIDO = 'A data inicial (10/12/2026) é depois da data final (09/12/2026). Corrija o período.';

(async () => {
  console.log('\n=== Etapa 377: filtros de material, fornecedor e periodo nas listas ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const get = (u, q) => request(app).get(`${API}${u}`).query(q || {});
  const mat = async (codigo, nome) => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
    VALUES (?,?,'UN',0,1)`, [codigo, nome])).lastID;
  const PAR = await mat('PAR-377', 'Parafuso sextavado 100% aço');
  const LUV = await mat('LUV-377', 'Luva de raspa');
  // 01:30Z de 10/12 e 22h30 de 09/12 em Brasilia; 12:00Z de 10/12 e 10/12
  const ONTEM_TARDE = '2026-12-10 01:30:00'; const HOJE = '2026-12-10 12:00:00'; const ANTES = '2026-12-01 12:00:00';
  const mov = async (m, criado) => (await dbRun(db, `INSERT INTO movimentacoes_almoxarifado (material_id, tipo, quantidade, saldo_anterior,
    saldo_posterior, motivo, created_at) VALUES (?, 'ENTRADA', 1, 0, 1, 'teste 377', ?)`, [m, criado])).lastID;
  const m1 = await mov(PAR, ONTEM_TARDE); const m2 = await mov(LUV, HOJE); const m3 = await mov(PAR, ANTES);
  const ids = (r) => { assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r.body.map((x) => x.id).sort((a, b) => a - b); };

  await test('[RN-377.01] movimentacoes: busca pelo codigo e pelo nome, sem caixa (o acento conta, B1013); % vale como texto', async () => {
    assert.deepStrictEqual(ids(await get('/movimentacoes')), [m1, m2, m3]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: 'par-377' })), [m1, m3]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: 'LUVA DE' })), [m2]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: 'AÇO' })), [m1, m3]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: '100%' })), [m1, m3]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: '%' })), [m1, m3], 'o % sozinho nao pode ser curinga');
  });

  await test('[RN-377.02] movimentacoes: o periodo e o dia de Brasilia, as duas pontas valem, e o limite vem depois do filtro', async () => {
    assert.deepStrictEqual(ids(await get('/movimentacoes', { data_inicio: '2026-12-09', data_fim: '2026-12-09' })), [m1]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { data_inicio: '2026-12-10' })), [m2]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { data_fim: '2026-12-09' })), [m1, m3]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { busca: 'PAR', limit: 1 })), [m1]);
  });

  await test('[RN-377.02] movimentacoes: periodo invertido e data torta -> 400 com a frase (antes: 200 vazio)', async () => {
    const r = await get('/movimentacoes', { data_inicio: '2026-12-10', data_fim: '2026-12-09' });
    assert.deepStrictEqual([r.status, r.body.error], [400, INVERTIDO]);
    const t = await get('/movimentacoes', { data_inicio: '2026-02-30' });
    assert.deepStrictEqual([t.status, t.body.error], [400, 'Data inicial inválida. Use o formato AAAA-MM-DD.']);
  });

  await test('[RN-377.01] movimentacoes: os_id continua filtrando, e junto com a busca', async () => {
    await dbRun(db, 'UPDATE movimentacoes_almoxarifado SET os_id = 77 WHERE id IN (?, ?)', [m1, m2]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { os_id: 77 })), [m1, m2]);
    assert.deepStrictEqual(ids(await get('/movimentacoes', { os_id: 77, busca: 'luva' })), [m2]);
  });

  const dev = async (m, criado) => (await dbRun(db, `INSERT INTO devolucoes_material_almoxarifado (material_id, quantidade, motivo, created_at)
    VALUES (?, 1, 'teste 377', ?)`, [m, criado])).lastID;
  const d1 = await dev(PAR, ONTEM_TARDE); const d2 = await dev(LUV, HOJE); const d3 = await dev(PAR, ANTES);

  await test('[RN-377.03] devolucoes: busca de material e periodo no dia de Brasilia; invertido -> 400', async () => {
    assert.deepStrictEqual(ids(await get('/devolucoes')), [d1, d2, d3]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { busca: 'parafuso' })), [d1, d3]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { data_inicio: '2026-12-09', data_fim: '2026-12-09' })), [d1]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { busca: 'par', data_inicio: '2026-12-02' })), [d1]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { material_id: LUV })), [d2]);
    const r = await get('/devolucoes', { data_inicio: '2026-12-10', data_fim: '2026-12-09' });
    assert.deepStrictEqual([r.status, r.body.error], [400, INVERTIDO]);
  });

  await test('[RN-377.03] devolucoes: o motivo da lista (o da perna do livro), sozinho e com a busca; id torto -> 400', async () => {
    const mot = async (nome) => (await dbRun(db, `INSERT INTO motivos_movimentacao_almoxarifado (nome, nome_normalizado, tipos, ativo)
      VALUES (?, ?, '["DEVOLUCAO"]', 1)`, [nome, nome.toLowerCase()])).lastID;
    const sobra = await mot('Sobra de obra 377'); const defeito = await mot('Defeito 377');
    const perna = (d, m, motivo) => dbRun(db, `INSERT INTO movimentacoes_almoxarifado (material_id, tipo, quantidade, saldo_anterior, saldo_posterior, referencia, motivo_id)
      VALUES (?, 'ENTRADA_DEVOLUCAO', 1, 0, 1, ?, ?)`, [m, 'DEV-' + d, motivo]);
    await perna(d1, PAR, sobra); await perna(d2, LUV, defeito); await perna(d3, PAR, sobra);
    assert.deepStrictEqual(ids(await get('/devolucoes', { motivo_id: sobra })), [d1, d3]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { motivo_id: defeito })), [d2]);
    assert.deepStrictEqual(ids(await get('/devolucoes', { motivo_id: sobra, data_inicio: '2026-12-09', data_fim: '2026-12-09' })), [d1]);
    for (const torto of ['abc', '0', '-1', '1.5']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await get('/devolucoes', { motivo_id: torto });
      assert.deepStrictEqual([r.status, r.body.error], [400, 'Motivo da lista inválido'], torto);
    }
  });

  const receb = async (numero, fornecedor) => (await dbRun(db, `INSERT INTO recebimentos_material_almoxarifado (numero, fornecedor_nome)
    VALUES (?, ?)`, [numero, fornecedor])).lastID;
  const insp = async (rec, m, quando) => {
    const item = (await dbRun(db, `INSERT INTO recebimentos_material_itens_almoxarifado (recebimento_id, material_id, quantidade_esperada,
      quantidade_recebida) VALUES (?, ?, 1, 1)`, [rec, m])).lastID;
    return (await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado (recebimento_item_id, quantidade_aprovada, quantidade_reprovada,
      conforme, data_inspecao) VALUES (?, 1, 0, 1, ?)`, [item, quando])).lastID;
  };
  const rA = await receb('REC-377-A', 'Aços Paraná Ltda'); const rB = await receb('REC-377-B', 'Luvas do Sul');
  const i1 = await insp(rA, PAR, ONTEM_TARDE); const i2 = await insp(rB, LUV, HOJE); const i3 = await insp(rA, PAR, ANTES);

  await test('[RN-377.04] historico de inspecoes: fornecedor sem caixa, periodo, material; a linha traz o fornecedor', async () => {
    const todas = await get('/inspecoes/historico');
    assert.deepStrictEqual(ids(todas), [i1, i2, i3]);
    assert.strictEqual(todas.body.find((x) => x.id === i2).fornecedor_nome, 'Luvas do Sul');
    assert.deepStrictEqual(ids(await get('/inspecoes/historico', { fornecedor: 'aços paraná' })), [i1, i3]);
    assert.deepStrictEqual(ids(await get('/inspecoes/historico', { data_inicio: '2026-12-09', data_fim: '2026-12-09' })), [i1]);
    assert.deepStrictEqual(ids(await get('/inspecoes/historico', { fornecedor: 'aços', data_fim: '2026-12-05' })), [i3]);
    assert.deepStrictEqual(ids(await get('/inspecoes/historico', { material_id: LUV })), [i2]);
    const r = await get('/inspecoes/historico', { data_inicio: '2026-12-10', data_fim: '2026-12-09' });
    assert.deepStrictEqual([r.status, r.body.error], [400, INVERTIDO]);
  });

  const rem = async (numero, terceiro, criado, m) => {
    const id = (await dbRun(db, `INSERT INTO remessas_terceiro_almoxarifado (numero, fornecedor_nome, status, created_at) VALUES (?, ?, 'ABERTA', ?)`,
      [numero, terceiro, criado])).lastID;
    await dbRun(db, 'INSERT INTO itens_remessa_terceiro_almoxarifado (remessa_id, material_id, quantidade) VALUES (?, ?, 1)', [id, m]);
    return id;
  };
  const t1 = await rem('REM-377-1', 'Galvanoplastia Silva', ONTEM_TARDE, PAR);
  const t2 = await rem('REM-377-2', 'Tornearia Ávila', HOJE, LUV);
  const t3 = await rem('REM-377-3', 'Galvanoplastia Silva', ANTES, LUV);

  await test('[RN-377.05] remessas: terceiro, material de algum item e periodo; status continua; invertido -> 400', async () => {
    assert.deepStrictEqual(ids(await get('/remessas-terceiros')), [t1, t2, t3]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { terceiro: 'galvano' })), [t1, t3]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { terceiro: 'ÁVILA' })), [t2]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { busca: 'luv-377' })), [t2, t3]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { data_inicio: '2026-12-09', data_fim: '2026-12-09' })), [t1]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { terceiro: 'galvano', busca: 'luva', status: 'ABERTA' })), [t3]);
    assert.deepStrictEqual(ids(await get('/remessas-terceiros', { status: 'ENVIADA' })), []);
    const r = await get('/remessas-terceiros', { data_inicio: '2026-12-10', data_fim: '2026-12-09' });
    assert.deepStrictEqual([r.status, r.body.error], [400, INVERTIDO]);
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
