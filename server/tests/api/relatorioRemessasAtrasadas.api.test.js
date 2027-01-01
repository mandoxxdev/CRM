/**
 * Etapa 392 (item 2; RN-392.02 a RN-392.04) — chave `remessas-atrasadas` do registro de relatorios.
 *
 * A regua de "vencida" e a UNICA que ja existia na lista de remessas (thirdPartyService.listarRemessas, selo e filtro ?vencidas=1, que o
 * lembrete por e-mail tambem usa): prazo preenchido, status ENVIADA ou RETORNO_PARCIAL e prazo antes do hoje de Brasilia. O relatorio
 * abre a remessa em itens: uma linha por item com saldo ainda no terceiro, com os dias de atraso. Fixture crua para as regras de leitura;
 * a paridade entra PELA ROTA da lista (?vencidas=1) e pela planilha.
 *
 * Plano: docs/superpowers/plans/2027-01-01-crm-etapa392-maquina-relatorios-e-alerta.md
 * Executar: cd server && node tests/api/relatorioRemessasAtrasadas.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const { RELATORIOS } = require('../../services/almoxarifado/reportRegistry');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); });
}
const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const SEM_PERFIL = { id: 3921, nome: 'Chao de Fabrica E392' };
const CHAVE = 'remessas-atrasadas';
const URL_REL = `/api/almoxarifado/relatorios/${CHAVE}`;
const HOJE = diaLocal.hojeLocalISO();
const dia = (n) => diaLocal.somarDiasISO(HOJE, n);

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => { callback(null, Buffer.from(data, 'binary')); });
}

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });
  let seq = 0;
  const material = async (nome) => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
     VALUES (?, ?, 'KG', 0, 1)`, [`RA392-${++seq}`, nome])).lastID;
  const remessa = async ({ status = 'ENVIADA', prazo = null, terceiro = 'GALVANIZA LTDA' } = {}) => (await dbRun(db,
    `INSERT INTO remessas_terceiro_almoxarifado (numero, fornecedor_nome, tipo_servico, prazo_previsto, status, enviado_em)
     VALUES (?, ?, 'GALVANIZACAO', ?, ?, '2026-11-02 14:00:00')`, [`REM-392-${++seq}`, terceiro, prazo, status])).lastID;
  const item = async (rem, mat, quantidade, retornada = 0, enviadoEm = '2026-11-03 13:30:00') => (await dbRun(db,
    `INSERT INTO itens_remessa_terceiro_almoxarifado (remessa_id, material_id, quantidade, quantidade_retornada, enviado_em)
     VALUES (?,?,?,?,?)`, [rem, mat, quantidade, retornada, enviadoEm])).lastID;
  const rel = async (user = ADMIN) => {
    setUser(user);
    const r = await request(app).get(URL_REL);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(Array.isArray(r.body), JSON.stringify(r.body));
    return r.body;
  };

  console.log('\n=== Etapa 392: remessas a terceiros atrasadas ===\n');

  const chapa = await material('CHAPA 392');
  const perfil = await material('PERFIL 392');
  const atrasada = await remessa({ prazo: dia(-1) });
  const iChapa = await item(atrasada, chapa, 5, 2);
  const parcial = await remessa({ status: 'RETORNO_PARCIAL', prazo: dia(-10), terceiro: 'PINTURA SA' });
  await item(parcial, chapa, 4, 4); // ja voltou inteiro: fora
  const iPerfil = await item(parcial, perfil, 3, 0, null); // sem data no item: a do envio da remessa
  // fora: prazo hoje, no futuro, sem prazo, encerrada, cancelada, aberta (nao saiu)
  for (const r of [{ prazo: HOJE }, { prazo: dia(3) }, { prazo: null }, { status: 'ENCERRADA', prazo: dia(-5) },
    { status: 'CANCELADA', prazo: dia(-5) }, { status: 'ABERTA', prazo: dia(-5) }]) {
    await item(await remessa(r), chapa, 1); // eslint-disable-line no-await-in-loop
  }

  await test('[RN-392.02] uma linha por item com saldo no terceiro: para quem, o que, quanto falta, saida, prazo e dias de atraso', async () => {
    const rows = await rel();
    assert.deepStrictEqual(rows.map((l) => [l.item_id, l.remessa_numero, l.fornecedor_nome, l.material_nome, l.quantidade_no_terceiro, l.unidade,
      l.enviado_em, l.prazo_previsto, l.dias_atraso]), [
      [iPerfil, 'REM-392-4', 'PINTURA SA', 'PERFIL 392', 3, 'KG', '2026-11-02 14:00:00', dia(-10), 10],
      [iChapa, 'REM-392-3', 'GALVANIZA LTDA', 'CHAPA 392', 3, 'KG', '2026-11-03 13:30:00', dia(-1), 1],
    ], JSON.stringify(rows));
  });

  await test('[RN-392.03] a regua e a da lista de remessas: as remessas do relatorio sao as vencidas de GET /remessas-terceiros?vencidas=1', async () => {
    const lista = await request(app).get('/api/almoxarifado/remessas-terceiros?vencidas=1');
    assert.strictEqual(lista.status, 200);
    const vencidas = lista.body.map((r) => r.id).sort((a, b) => a - b);
    assert.deepStrictEqual(vencidas, [atrasada, parcial], 'metade positiva: a lista acha as duas');
    const doRel = [...new Set((await rel()).map((l) => l.remessa_id))].sort((a, b) => a - b);
    assert.deepStrictEqual(doRel, vencidas);
    // a que volta inteira sai dos dois
    await dbRun(db, 'UPDATE itens_remessa_terceiro_almoxarifado SET quantidade_retornada = 5 WHERE id = ?', [iChapa]);
    await dbRun(db, "UPDATE remessas_terceiro_almoxarifado SET status = 'ENCERRADA' WHERE id = ?", [atrasada]);
    assert.deepStrictEqual((await rel()).map((l) => l.item_id), [iPerfil]);
    await dbRun(db, 'UPDATE itens_remessa_terceiro_almoxarifado SET quantidade_retornada = 2 WHERE id = ?', [iChapa]);
    await dbRun(db, "UPDATE remessas_terceiro_almoxarifado SET status = 'ENVIADA' WHERE id = ?", [atrasada]);
  });

  await test('[RN-392.04] registro: categoria Terceiros e clientes, sem gate (a lista de remessas e aberta ao modulo), na lista de quem nao tem perfil', async () => {
    const e = RELATORIOS[CHAVE];
    assert.deepStrictEqual([e.titulo, e.categoria, e.acao, e.exportavel, e.limite], ['Remessas a terceiros atrasadas', 'Terceiros e clientes', null, true, null]);
    setUser(SEM_PERFIL);
    const lista = await request(app).get('/api/almoxarifado/relatorios');
    setUser(ADMIN);
    assert.ok(lista.body.relatorios.some((r) => r.tipo === CHAVE), 'na lista');
    assert.strictEqual((await rel(SEM_PERFIL)).length, 2);
  });

  await test('[RN-392.02] planilha: o cabecalho pelas colunas do registro e as mesmas linhas da tela', async () => {
    const r = await request(app).get(`${URL_REL}/export`).buffer(true).parse(binaryParser);
    assert.strictEqual(r.status, 200);
    const folha = XLSX.read(r.body, { type: 'buffer' });
    const linhas = XLSX.utils.sheet_to_json(folha.Sheets[folha.SheetNames[0]], { header: 1 });
    assert.deepStrictEqual(linhas[0], RELATORIOS[CHAVE].colunas.map((c) => c.rotulo));
    assert.deepStrictEqual(linhas[0], ['Remessa', 'Para quem', 'Código', 'Material', 'No terceiro', 'Unidade', 'Saída', 'Prazo', 'Dias de atraso']);
    assert.strictEqual(linhas.length - 1, 2);
    assert.deepStrictEqual(linhas.slice(1).map((l) => [l[1], l[8]]), [['PINTURA SA', 10], ['GALVANIZA LTDA', 1]]);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
