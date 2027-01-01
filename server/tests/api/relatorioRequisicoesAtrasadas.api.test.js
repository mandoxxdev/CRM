/**
 * Etapa 392 (item 3; RN-392.05 a RN-392.07) — chave `requisicoes-atrasadas` do registro de relatorios.
 *
 * A regra e a do alerta REQUISICAO_ATRASADA (alertRegistry): data de necessidade preenchida e antes do hoje de Brasilia, requisicao ativa,
 * status fora de RASCUNHO e dos terminais (o conjunto derivado da maquina de estados, STATUS_REQUISICAO_ATRASAVEL). A consulta mora numa
 * funcao so (`listarRequisicoesAtrasadas`), lida pelo cartao e pelo relatorio; o teste confere que os dois devolvem as mesmas requisicoes,
 * pela central de verdade.
 *
 * Plano: docs/superpowers/plans/2027-01-01-crm-etapa392-maquina-relatorios-e-alerta.md
 * Executar: cd server && node tests/api/relatorioRequisicoesAtrasadas.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const { RELATORIOS } = require('../../services/almoxarifado/reportRegistry');
const alertRegistry = require('../../services/almoxarifado/alertRegistry');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); });
}
const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const SEM_PERFIL = { id: 3922, nome: 'Chao de Fabrica E392' };
const CHAVE = 'requisicoes-atrasadas';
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
  const requisicao = async ({ status = 'PENDENTE', necessidade = null, ativo = 1, departamento = 'CALDEIRARIA' } = {}) => (await dbRun(db,
    `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, departamento, os_referencia, urgencia, status, data_necessidade, ativo)
     VALUES (?, 7, 'JOAO 392', ?, 'OS-392', 'URGENTE', ?, ?, ?)`, [`REQ-392-${++seq}`, departamento, status, necessidade, ativo])).lastID;
  const rel = async (user = ADMIN) => {
    setUser(user);
    const r = await request(app).get(URL_REL);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(Array.isArray(r.body), JSON.stringify(r.body));
    return r.body;
  };

  console.log('\n=== Etapa 392: requisicoes atrasadas ===\n');

  const pendente = await requisicao({ necessidade: dia(-2) });
  const aprovada = await requisicao({ status: 'APROVADO', necessidade: dia(-7), departamento: 'USINAGEM' });
  const separando = await requisicao({ status: 'EM_SEPARACAO', necessidade: dia(-1) });
  // fora: rascunho, entregue, cancelada, rejeitada, encerrada, necessidade hoje, no futuro, sem data, excluida
  for (const r of [{ status: 'RASCUNHO', necessidade: dia(-3) }, { status: 'ENTREGUE', necessidade: dia(-3) }, { status: 'CANCELADO', necessidade: dia(-3) },
    { status: 'REJEITADO', necessidade: dia(-3) }, { status: 'ENCERRADA', necessidade: dia(-3) }, { necessidade: HOJE }, { necessidade: dia(4) }, {},
    { necessidade: dia(-3), ativo: 0 }]) {
    await requisicao(r); // eslint-disable-line no-await-in-loop
  }

  await test('[RN-392.05] uma linha por requisicao atrasada: numero, quem pediu, departamento, OS, urgencia, status, necessidade e dias de atraso', async () => {
    const rows = await rel();
    assert.deepStrictEqual(rows.map((l) => [l.id, l.numero, l.solicitante_nome, l.departamento, l.os_referencia, l.urgencia, l.status, l.data_necessidade, l.dias_atraso]), [
      [aprovada, 'REQ-392-2', 'JOAO 392', 'USINAGEM', 'OS-392', 'URGENTE', 'APROVADO', dia(-7), 7],
      [pendente, 'REQ-392-1', 'JOAO 392', 'CALDEIRARIA', 'OS-392', 'URGENTE', 'PENDENTE', dia(-2), 2],
      [separando, 'REQ-392-3', 'JOAO 392', 'CALDEIRARIA', 'OS-392', 'URGENTE', 'EM_SEPARACAO', dia(-1), 1],
    ], JSON.stringify(rows));
  });

  await test('[RN-392.06] a regra e a do alerta: as requisicoes do relatorio sao as do cartao Requisicao atrasada da central', async () => {
    const central = await request(app).get('/api/almoxarifado/alertas/central');
    assert.strictEqual(central.status, 200);
    const cartao = central.body.alertas.find((a) => a.chave === 'REQUISICAO_ATRASADA');
    assert.ok(cartao && !cartao.erro, JSON.stringify(cartao));
    assert.deepStrictEqual(cartao.linhas.map((l) => l.id), [aprovada, pendente, separando], 'metade positiva: o cartao acha as tres');
    assert.deepStrictEqual((await rel()).map((l) => l.id), cartao.linhas.map((l) => l.id));
    // uma entregue sai dos dois
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status = 'ENTREGUE' WHERE id = ?", [separando]);
    const depois = (await request(app).get('/api/almoxarifado/alertas/central')).body.alertas.find((a) => a.chave === 'REQUISICAO_ATRASADA');
    assert.deepStrictEqual((await rel()).map((l) => l.id), depois.linhas.map((l) => l.id));
    assert.deepStrictEqual(depois.linhas.map((l) => l.id), [aprovada, pendente]);
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status = 'EM_SEPARACAO' WHERE id = ?", [separando]);
  });

  await test('[RN-392.06] o cartao e o relatorio leem a mesma funcao (o listar do alerta e a funcao exportada)', async () => {
    const entrada = alertRegistry.ALERT_REGISTRY.find((e) => e.chave === 'REQUISICAO_ATRASADA');
    const doAlerta = await entrada.listar(db, {});
    const daFuncao = await alertRegistry.listarRequisicoesAtrasadas(db);
    assert.deepStrictEqual(doAlerta.map((l) => l.id), daFuncao.map((l) => l.id));
    assert.strictEqual(doAlerta.length, 3);
  });

  await test('[RN-392.07] registro: categoria Movimentacoes, sem gate (a lista de requisicoes e aberta ao modulo), na lista de quem nao tem perfil', async () => {
    const e = RELATORIOS[CHAVE];
    assert.deepStrictEqual([e.titulo, e.categoria, e.acao, e.exportavel, e.limite], ['Requisições atrasadas', 'Movimentações', null, true, null]);
    setUser(SEM_PERFIL);
    const lista = await request(app).get('/api/almoxarifado/relatorios');
    setUser(ADMIN);
    assert.ok(lista.body.relatorios.some((r) => r.tipo === CHAVE), 'na lista');
    assert.strictEqual((await rel(SEM_PERFIL)).length, 3);
  });

  await test('[RN-392.05] planilha: o cabecalho pelas colunas do registro e as mesmas linhas da tela', async () => {
    const r = await request(app).get(`${URL_REL}/export`).buffer(true).parse(binaryParser);
    assert.strictEqual(r.status, 200);
    const folha = XLSX.read(r.body, { type: 'buffer' });
    const linhas = XLSX.utils.sheet_to_json(folha.Sheets[folha.SheetNames[0]], { header: 1 });
    assert.deepStrictEqual(linhas[0], ['Requisição', 'Solicitante', 'Departamento', 'OS', 'Urgência', 'Status', 'Necessária em', 'Dias de atraso']);
    assert.deepStrictEqual(linhas[0], RELATORIOS[CHAVE].colunas.map((c) => c.rotulo));
    assert.deepStrictEqual(linhas.slice(1).map((l) => [l[0], l[7]]), [['REQ-392-2', 7], ['REQ-392-1', 2], ['REQ-392-3', 1]]);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
