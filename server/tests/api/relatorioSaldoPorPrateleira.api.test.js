/**
 * Etapa 393 (item 5; RN-393.01 a RN-393.06) — chave `saldo-por-prateleira` do registro de relatorios.
 *
 * Quanto ha de cada material em cada prateleira (e lote), com planilha. As linhas sao as de `stockService.consultarSaldosPorLocalizacao`
 * — a mesma funcao que responde `GET /estoque/:id/saldos`, lida pelo "Sai de" da separacao e da entrega. O relatorio CONFERE a soma das
 * linhas com o fisico do material (`quantidade_atual`): o que o registro de prateleiras nao explica sai numa linha propria,
 * "Diferenca do fisico", nunca escondida.
 *
 * A MEDIDA da etapa (RN-393.03): o motor inteiro pela rota (entrada com e sem prateleira, saida com e sem origem, transferencia, ajuste
 * com e sem prateleira, estorno, separacao de duas prateleiras e entrega) — depois de cada gesto, a soma das prateleiras bate com o
 * fisico em todo material e o relatorio e a rota da separacao dizem as mesmas linhas. O controle: o material legado (fisico sem linha) e a
 * linha desatualizada aparecem com a diferenca.
 *
 * Plano: docs/superpowers/plans/2027-01-01-crm-etapa393-saldo-por-prateleira-e-docs.md
 * Executar: cd server && node tests/api/relatorioSaldoPorPrateleira.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { RELATORIOS } = require('../../services/almoxarifado/reportRegistry');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}
const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const SEM_PERFIL = { id: 3931, nome: 'Chao de Fabrica E393' };
const CHAVE = 'saldo-por-prateleira';
const URL_REL = `/api/almoxarifado/relatorios/${CHAVE}`;
const SEM_PRATELEIRA = 'Sem prateleira';
const DIFERENCA = 'Diferença do físico';

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => { callback(null, Buffer.from(data, 'binary')); });
}

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });
  let seq = 0;
  const loc = async (c) => (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?, ?, 1)', [c, `e393 ${c}`])).lastID;
  const material = async (codigo, { lote = false, fisico = 0, ativo = 1, cliente = null, padrao = null } = {}) => (await dbRun(db,
    `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote, proprietario_cliente_id, localizacao_padrao_id)
     VALUES (?, ?, 'UN', ?, ?, ?, ?, ?)`, [codigo, `Mat ${codigo}`, fisico, ativo, lote ? 1 : 0, cliente, padrao])).lastID;
  const mov = async (body) => {
    setUser(ADMIN);
    const r = await request(app).post('/api/almoxarifado/movimentacoes/v2').send({ motivo: 'e393', justificativa: 'e393', ...body });
    assert.strictEqual(r.status, 201, `${body.tipo}: ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const estornar = async (id) => {
    const r = await request(app).post(`/api/almoxarifado/movimentacoes/${id}/cancelar`).send({ motivo: 'estorno e393' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  };
  const rel = async (user = ADMIN) => {
    setUser(user);
    const r = await request(app).get(URL_REL);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(Array.isArray(r.body), JSON.stringify(r.body));
    return r.body;
  };
  const doMaterial = async (codigo) => (await rel()).filter((l) => l.material_codigo === codigo)
    .map((l) => [l.prateleira, l.lote, l.quantidade, l.fisico_material]);
  // A conferencia automatica (RN-393.03): em TODO material do relatorio, soma das linhas = fisico; nenhuma "Diferenca do fisico" nos
  // materiais que so o motor mexeu; e as linhas de cada um sao as da rota que a separacao e a entrega leem (GET /estoque/:id/saldos).
  const conferir = async (gesto, codigosDoMotor) => {
    const rows = await rel();
    const porMaterial = new Map();
    for (const l of rows) {
      if (!porMaterial.has(l.material_codigo)) porMaterial.set(l.material_codigo, []);
      porMaterial.get(l.material_codigo).push(l);
    }
    for (const codigo of codigosDoMotor) {
      const m = await dbGet(db, 'SELECT id, quantidade_atual FROM materiais_almoxarifado WHERE codigo = ?', [codigo]);
      const linhas = porMaterial.get(codigo) || [];
      const soma = Math.round(linhas.reduce((s, l) => s + Number(l.quantidade), 0) * 1e6) / 1e6;
      assert.strictEqual(soma, Number(m.quantidade_atual), `${gesto}: ${codigo} soma das prateleiras ${soma} x fisico ${m.quantidade_atual}`);
      assert.ok(!linhas.some((l) => l.prateleira === DIFERENCA), `${gesto}: ${codigo} com Diferenca do fisico: ${JSON.stringify(linhas)}`);
      const tela = (await request(app).get(`/api/almoxarifado/estoque/${m.id}/saldos`)).body;
      assert.ok(Array.isArray(tela), JSON.stringify(tela));
      const daTela = tela.filter((s) => Math.abs(Number(s.quantidade)) > 1e-9)
        .map((s) => [s.localizacao_codigo || SEM_PRATELEIRA, s.lote || null, Number(s.quantidade)]).map(String).sort();
      assert.deepStrictEqual(linhas.map((l) => [l.prateleira, l.lote, Number(l.quantidade)]).map(String).sort(), daTela,
        `${gesto}: ${codigo} relatorio x GET /estoque/:id/saldos`);
    }
    for (const [codigo, linhas] of porMaterial) {
      const fisico = Number(linhas[0].fisico_material);
      const soma = Math.round(linhas.reduce((s, l) => s + Number(l.quantidade), 0) * 1e6) / 1e6;
      assert.strictEqual(soma, fisico, `${gesto}: ${codigo} (com a diferenca) nao fecha com o fisico`);
    }
  };

  console.log('\n=== Etapa 393: saldo por prateleira ===\n');

  const A = await loc('E393-A-2'); const B = await loc('E393-A-10'); const P = await loc('E393-P');
  const M = await material('E393-M', { padrao: P });
  const ML = await material('E393-ML', { lote: true });
  const MN = await material('E393-MN'); // sem padrao: a entrada sem destino vai para a linha sem prateleira
  const MOTOR = ['E393-M', 'E393-ML', 'E393-MN'];

  await test('[RN-393.03] MEDIDA: depois de cada gesto do motor pela rota, a soma das prateleiras bate com o fisico e com a rota da separacao', async () => {
    const passo = async (gesto, fn) => { await fn(); await conferir(gesto, MOTOR); };
    await passo('entrada em A', () => mov({ material_id: M, tipo: 'ENTRADA', quantidade: 10, localizacao_destino_id: A }));
    await passo('entrada em B', () => mov({ material_id: M, tipo: 'ENTRADA', quantidade: 5, localizacao_destino_id: B }));
    await passo('entrada sem destino (vai para a padrao)', () => mov({ material_id: M, tipo: 'ENTRADA', quantidade: 3 }));
    await passo('entrada sem destino e sem padrao', () => mov({ material_id: MN, tipo: 'ENTRADA', quantidade: 4 }));
    await passo('entrada com lote', () => mov({ material_id: ML, tipo: 'ENTRADA', quantidade: 6, lote: 'L393', localizacao_destino_id: A }));
    await passo('entrada com outro lote', () => mov({ material_id: ML, tipo: 'ENTRADA', quantidade: 2, lote: 'L394', localizacao_destino_id: B }));
    await passo('saida com origem', () => mov({ material_id: M, tipo: 'SAIDA', quantidade: 2, localizacao_origem_id: A }));
    const saida = await mov({ material_id: M, tipo: 'SAIDA', quantidade: 4 });
    await conferir('saida sem origem', MOTOR);
    const transf = await mov({ material_id: M, tipo: 'TRANSFERENCIA', quantidade: 3, localizacao_origem_id: A, localizacao_destino_id: B });
    await conferir('transferencia', MOTOR);
    await passo('estorno da transferencia', () => estornar(transf.id));
    await passo('ajuste com prateleira', () => mov({ material_id: M, tipo: 'AJUSTE', quantidade: 1, localizacao_destino_id: B }));
    await passo('ajuste sem prateleira', () => mov({ material_id: M, tipo: 'AJUSTE', quantidade: 6 }));
    const L393 = (await dbGet(db, "SELECT id FROM lotes_almoxarifado WHERE codigo = 'L393'")).id;
    await passo('saida com lote', () => mov({ material_id: ML, tipo: 'SAIDA', quantidade: 1, lote_id: L393, localizacao_origem_id: A }));
    await passo('estorno da saida', () => estornar(saida.id));
    // separacao de duas prateleiras e a entrega, pelas rotas da requisicao
    const linhasM = await dbAll(db, 'SELECT localizacao_id l, quantidade q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND quantidade > 0', [M]);
    assert.ok(linhasM.length >= 2, `metade positiva: M tem duas prateleiras com saldo ${JSON.stringify(linhasM)}`);
    const r = (await dbRun(db, "INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status) VALUES ('REQ-E393', 1, 'Sol', 'APROVADO')")).lastID;
    const item = (await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado
      (requisicao_id, material_id, quantidade_solicitada, quantidade_separada, quantidade_entregue, quantidade_atendida) VALUES (?, ?, 2, 0, 0, 0)`, [r, M])).lastID;
    for (const l of linhasM.slice(0, 2)) {
      const s = await request(app).put(`/api/almoxarifado/requisicoes/${r}/separacao`)
        .send({ itens_separados: [{ item_id: item, quantidade_separada: 1, localizacao_origem_id: l.l }] });
      assert.strictEqual(s.status, 200, JSON.stringify(s.body));
      await conferir('separacao', MOTOR);
    }
    const e = await request(app).put(`/api/almoxarifado/requisicoes/${r}/entregar`).send({ itens_atendidos: [{ item_id: item, quantidade_atendida: 2 }] });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    await conferir('entrega de duas prateleiras', MOTOR);
    assert.ok((await rel()).some((l) => l.material_codigo === 'E393-M'), 'metade positiva: M no relatorio');
  });

  await test('[RN-393.01/.02] uma linha por material, prateleira e lote; a linha sem prateleira diz "Sem prateleira"; ordem pela prateleira', async () => {
    const C = await material('E393-ORD');
    await mov({ material_id: C, tipo: 'ENTRADA', quantidade: 1, localizacao_destino_id: B });
    await mov({ material_id: C, tipo: 'ENTRADA', quantidade: 2, localizacao_destino_id: A });
    await mov({ material_id: C, tipo: 'ENTRADA', quantidade: 3 });
    // A-2 antes de A-10 (numero como numero), a sem prateleira por ultimo
    assert.deepStrictEqual(await doMaterial('E393-ORD'), [['E393-A-2', null, 2, 6], ['E393-A-10', null, 1, 6], [SEM_PRATELEIRA, null, 3, 6]]);
    assert.deepStrictEqual(await doMaterial('E393-MN'), [[SEM_PRATELEIRA, null, 4, 4]]);
    const lotes = await doMaterial('E393-ML');
    assert.deepStrictEqual(lotes, [['E393-A-2', 'L393', 5, 7], ['E393-A-10', 'L394', 2, 7]]);
  });

  await test('[RN-393.03] CONTROLE: o fisico sem linha e a linha desatualizada saem na "Diferenca do fisico" (nunca escondida, pode ser negativa)', async () => {
    await material('E393-LEG', { fisico: 5 }); // o legado: fisico gravado antes do registro de prateleiras
    const D = await material('E393-DIV');
    await mov({ material_id: D, tipo: 'ENTRADA', quantidade: 1, localizacao_destino_id: A });
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = 4 WHERE id = ?', [D]); // fisico mexido fora do motor
    const N = await material('E393-NEG');
    await mov({ material_id: N, tipo: 'ENTRADA', quantidade: 3, localizacao_destino_id: B });
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = 1 WHERE id = ?', [N]);
    await material('E393-ZERO'); // sem linha e sem fisico: nao aparece
    assert.deepStrictEqual(await doMaterial('E393-LEG'), [[DIFERENCA, null, 5, 5]]);
    assert.deepStrictEqual(await doMaterial('E393-DIV'), [['E393-A-2', null, 1, 4], [DIFERENCA, null, 3, 4]]);
    assert.deepStrictEqual(await doMaterial('E393-NEG'), [['E393-A-10', null, 3, 1], [DIFERENCA, null, -2, 1]]);
    assert.deepStrictEqual(await doMaterial('E393-ZERO'), []);
    await conferir('com os legados', MOTOR); // todos fecham com o fisico, e os do motor sem diferenca
  });

  await test('[RN-393.02b] material com lote, ajuste do saldo total sem prateleira: a prateleira fica com o lote e a baixa sai em "Sem prateleira" negativa (declarado, C (393))', async () => {
    const S = await material('E393-LAJ', { lote: true });
    await mov({ material_id: S, tipo: 'ENTRADA', quantidade: 6, lote: 'L395', localizacao_destino_id: A });
    await mov({ material_id: S, tipo: 'AJUSTE', quantidade: 3 });
    assert.deepStrictEqual(await doMaterial('E393-LAJ'), [['E393-A-2', 'L395', 6, 3], [SEM_PRATELEIRA, null, -3, 3]]);
    assert.match(RELATORIOS[CHAVE].nota, /"Sem prateleira" NEGATIVA/);
  });

  await test('[RN-393.04] material inativo fica fora; material de cliente entra com o nome do cliente; linha zerada some', async () => {
    const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E393 LTDA')")).lastID;
    const MC = await material('E393-CLI', { cliente: cli });
    await mov({ material_id: MC, tipo: 'ENTRADA', quantidade: 2, localizacao_destino_id: A });
    const MI = await material('E393-INA');
    await mov({ material_id: MI, tipo: 'ENTRADA', quantidade: 2, localizacao_destino_id: A });
    await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = 0 WHERE id = ?', [MI]);
    const MZ = await material('E393-ZER');
    await mov({ material_id: MZ, tipo: 'ENTRADA', quantidade: 2, localizacao_destino_id: A });
    await mov({ material_id: MZ, tipo: 'SAIDA', quantidade: 2, localizacao_origem_id: A });
    const rows = await rel();
    const c = rows.find((l) => l.material_codigo === 'E393-CLI');
    assert.ok(c, JSON.stringify(rows.map((l) => l.material_codigo)));
    assert.strictEqual(c.cliente, 'Cliente E393 LTDA');
    assert.strictEqual(rows.find((l) => l.material_codigo === 'E393-M').cliente, null);
    assert.ok(!rows.some((l) => l.material_codigo === 'E393-INA'), 'inativo');
    assert.ok(!rows.some((l) => l.material_codigo === 'E393-ZER'), 'zerado');
  });

  await test('[RN-393.05] registro: categoria Estoque, sem gate (como o Saldo por lote), na lista de quem nao tem perfil', async () => {
    const e = RELATORIOS[CHAVE];
    assert.deepStrictEqual([e.titulo, e.categoria, e.acao, e.exportavel, e.limite], ['Saldo por prateleira', 'Estoque', null, true, null]);
    setUser(SEM_PERFIL);
    const lista = await request(app).get('/api/almoxarifado/relatorios');
    setUser(ADMIN);
    assert.ok(lista.body.relatorios.some((r) => r.tipo === CHAVE), 'na lista');
    assert.ok((await rel(SEM_PERFIL)).length > 0);
  });

  await test('[RN-393.06] planilha: o cabecalho pelas colunas do registro e as mesmas linhas da tela', async () => {
    const r = await request(app).get(`${URL_REL}/export`).buffer(true).parse(binaryParser);
    assert.strictEqual(r.status, 200);
    const folha = XLSX.read(r.body, { type: 'buffer' });
    const linhas = XLSX.utils.sheet_to_json(folha.Sheets[folha.SheetNames[0]], { header: 1 });
    assert.deepStrictEqual(linhas[0], ['Código', 'Material', 'Cliente', 'Prateleira', 'Lote', 'Quantidade', 'Físico total do material']);
    assert.deepStrictEqual(linhas[0], RELATORIOS[CHAVE].colunas.map((c) => c.rotulo));
    const tela = await rel();
    assert.strictEqual(linhas.length - 1, tela.length);
    const leg = linhas.find((l) => l[0] === 'E393-LEG');
    assert.deepStrictEqual([leg[3], leg[5], leg[6]], [DIFERENCA, 5, 5]);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
