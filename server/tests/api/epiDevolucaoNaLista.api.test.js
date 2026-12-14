/**
 * Etapa 363 (RN-363.01 a 03; B1798 a B1800) — a devolucao de EPI na lista Entregas e no relatorio "EPI por colaborador".
 *
 * - `GET /api/almoxarifado/epi/entregas` devolve `devolvido_em` por linha (ISO | null); a ficha continua com as chaves dela (sem duplicar).
 * - Filtro `situacao` (COM_O_COLABORADOR | DEVOLVIDA) em `filtroDasEntregas` — a fonte unica da lista e do relatorio.
 * - O relatorio `epi-colaborador` ganha a coluna `devolvido_em` (formato do banco na consulta, Brasilia na planilha).
 *
 * Executar: cd server && node tests/api/epiDevolucaoNaLista.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const { wrapDatabase } = require('../../services/sqliteConcurrency');
const stockService = require('../../services/almoxarifado/stockService');
const diaLocal = require('../../services/diaLocal');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
  }
}

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => { callback(null, Buffer.from(data, 'binary')); });
}
const planilha = (buf) => {
  const wb = XLSX.read(buf, { type: 'buffer' });
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
};

const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };

(async () => {
  const t = await createTestApp({ user: ADMIN });
  const { app, db, setUser } = t;
  wrapDatabase(db);

  const mat = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, categoria, quantidade_atual, ativo, ca_numero, ca_validade)
    VALUES ('EPI-363-1', 'Luva 363', 'EPIs', 0, 1, 'CA-363', '2099-01-01')`)).lastID;
  await stockService.registrarMovimentacao(db, ADMIN, { material_id: mat, tipo: 'ENTRADA', quantidade: 20, justificativa: 'carga' });
  const col = (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES ('Colab 363', 'M-363', '36300000001', 'ativo', 'Solda')")).lastID;
  const col2 = (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES ('Outro 363', 'M-363-2', '36300000002', 'ativo', 'Solda')")).lastID;

  const entregar = async (colabId, matricula) => {
    setUser(ADMIN);
    const r = await request(app).post('/api/almoxarifado/epi/entregas')
      .field('colaborador_id', String(colabId)).field('material_id', String(mat)).field('quantidade', '1')
      .field('confirmacao_matricula', matricula)
      .attach('assinatura', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    assert.strictEqual(r.status, 201, `entrega: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const eDevolvida = await entregar(col, 'M-363');
  const eComEle = await entregar(col, 'M-363');
  const eOutro = await entregar(col2, 'M-363-2');
  const dev = await request(app).post(`/api/almoxarifado/epi/entregas/${eDevolvida.id}/devolucao`).send({});
  assert.strictEqual(dev.status, 201, JSON.stringify(dev.body));
  const gravada = await dbGet(db, 'SELECT devolvido_em FROM devolucoes_epi_almoxarifado WHERE entrega_id = ?', [eDevolvida.id]);

  const lista = async (qs = '') => {
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/epi/entregas${qs}`);
    assert.strictEqual(r.status, 200, `${qs}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const relatorio = async (qs = '') => {
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/relatorios/epi-colaborador${qs}`);
    assert.strictEqual(r.status, 200, `${qs}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const numeros = (linhas) => linhas.map((l) => l.numero).sort();

  await test('[RN-363.01] a lista devolve devolvido_em: o instante da devolucao na devolvida, null nas outras', async () => {
    const linhas = await lista();
    const por = (n) => linhas.find((l) => l.numero === n);
    assert.ok(gravada && gravada.devolvido_em, 'a devolucao nao foi gravada');
    assert.strictEqual(por(eDevolvida.numero).devolvido_em, gravada.devolvido_em);
    assert.ok('devolvido_em' in por(eComEle.numero), JSON.stringify(por(eComEle.numero)));
    assert.strictEqual(por(eComEle.numero).devolvido_em, null);
    assert.strictEqual(por(eOutro.numero).devolvido_em, null);
  });

  await test('[RN-363.01] a ficha continua com as chaves dela: devolvido_em uma vez so, com o mesmo valor', async () => {
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/epi/ficha/${col}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const e = r.body.entregas.find((x) => x.numero === eDevolvida.numero);
    assert.strictEqual(e.devolvido_em, gravada.devolvido_em);
    assert.strictEqual(Object.keys(e).filter((k) => k === 'devolvido_em').length, 1);
  });

  await test('[RN-363.02] situacao=COM_O_COLABORADOR: so as nao devolvidas; DEVOLVIDA: so a devolvida; invalido ou ausente: todas', async () => {
    assert.deepStrictEqual(numeros(await lista('?situacao=COM_O_COLABORADOR')), [eComEle.numero, eOutro.numero].sort());
    assert.deepStrictEqual(numeros(await lista('?situacao=DEVOLVIDA')), [eDevolvida.numero]);
    assert.strictEqual((await lista('?situacao=QUALQUER')).length, 3);
    assert.strictEqual((await lista()).length, 3);
  });

  await test('[RN-363.02] a situacao combina com o colaborador (AND)', async () => {
    assert.deepStrictEqual(numeros(await lista(`?situacao=COM_O_COLABORADOR&colaborador_id=${col}`)), [eComEle.numero]);
    assert.deepStrictEqual(numeros(await lista(`?situacao=DEVOLVIDA&colaborador_id=${col2}`)), []);
  });

  await test('[RN-363.03] relatorio: devolvido_em no formato do banco na devolvida, null nas outras; ?situacao= filtra igual', async () => {
    const linhas = await relatorio();
    const por = (n) => linhas.find((l) => l.numero === n);
    const esperado = gravada.devolvido_em.replace('T', ' ').slice(0, 19);
    assert.strictEqual(por(eDevolvida.numero).devolvido_em, esperado);
    assert.strictEqual(por(eComEle.numero).devolvido_em, null);
    assert.deepStrictEqual(numeros(await relatorio('?situacao=DEVOLVIDA')), [eDevolvida.numero]);
    assert.deepStrictEqual(numeros(await relatorio('?situacao=COM_O_COLABORADOR')), [eComEle.numero, eOutro.numero].sort());
  });

  await test('[RN-363.03] planilha: "Devolvido em" em Brasilia na devolvida, vazia nas outras', async () => {
    setUser(ADMIN);
    const r = await request(app).get('/api/almoxarifado/relatorios/epi-colaborador/export').buffer().parse(binaryParser);
    assert.strictEqual(r.status, 200, `export ${r.status}`);
    const linhas = planilha(r.body);
    const iNum = linhas[0].indexOf('Número');
    const iDev = linhas[0].indexOf('Devolvido em');
    assert.ok(iDev >= 0, JSON.stringify(linhas[0]));
    const daDevolvida = linhas.find((l) => l[iNum] === eDevolvida.numero);
    const daOutra = linhas.find((l) => l[iNum] === eComEle.numero);
    assert.strictEqual(daDevolvida[iDev], diaLocal.instanteDoBancoNoFuso(gravada.devolvido_em.replace('T', ' ').slice(0, 19)));
    assert.ok(!daOutra[iDev], `a nao devolvida saiu com "${daOutra[iDev]}"`);
  });

  console.log(`\nepiDevolucaoNaLista: ${passed} ok, ${failed} falha(s)`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
