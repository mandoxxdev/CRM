/**
 * Etapa 325 (D (293) 1) — a localizacao padrao bloqueada no material COM LOTE que aceita saldo negativo, com parte guardada (de outra caixa)
 * em algum lote: a fila FEFO da parte automatica (`lotesParaOAutomatico`) mistura o lote com guarda (fatia com endereco, origem estrita —
 * passa) e o lote sem guarda (fatia sem endereco — o motor confere a PADRAO e recusa). A Etapa 293 deixava o material de fora da conferencia
 * antes da baixa quando QUALQUER lote tinha guarda, e a recusa vinha depois da parte da prateleira (e da fatia com endereco) baixadas.
 * Agora a conferencia recusa antes quando um pedaco automatico CERTAMENTE vai ao motor sem endereco:
 *  (a) pela soma: o que os pedacos automaticos do material pedem, ate ele, passa do que todos os lotes com guarda podem dar por prateleira;
 *  (b) pela fila: um lote sem guarda, certamente com saldo na hora do pedaco, vem na fila antes de lotes com guarda que nao cobrem o pedaco.
 *
 * Cobre: RN-325.01 a .06.
 * Plano: docs/superpowers/plans/2026-12-10-almoxarifado-etapa325-lote-saldo-negativo-com-guarda-na-padrao-bloqueada.md
 * Executar: cd server && node tests/api/entregaLoteSaldoNegativoComGuardaNaPadraoBloqueada.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const valueApprovalService = require('../../services/almoxarifado/requisitionValueApprovalService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 1200)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 325', role: 'admin', is_superadmin: 1, email: 'a325@t.com' },
  ALMOX: { id: 32522, nome: 'Almox 325', role: 'user', email: 'x325@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 325: lote + saldo negativo com guarda num lote, padrao bloqueada — recusa antes da baixa ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...USERS.ADMIN } });
  setUser({ ...USERS.ADMIN });
  app.use((req, res, next) => { const k = req.headers['x-teste-usuario']; setUser({ ...(USERS[k] || USERS.ADMIN) }); next(); });
  const stack = app._router.stack; const mw = stack.pop();
  const iJson = stack.findIndex((l) => l.name === 'jsonParser');
  assert.ok(iJson >= 0, 'premissa: jsonParser na pilha');
  stack.splice(iJson + 1, 0, mw);
  const como = (k) => ({
    put: (u, b = {}) => request(app).put(u).set('x-teste-usuario', k).send(b).then((x) => x),
    post: (u, b = {}) => request(app).post(u).set('x-teste-usuario', k).send(b).then((x) => x),
  });
  const ok = async (p, st = 200) => { const r = await p; assert.strictEqual(r.status, st, JSON.stringify(r.body)); return r; };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0');
  await cfg('liberacao_valor_ativo', '0');
  await cfg('permite_saldo_negativo_global', '0');

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM325', nome: 'Almox 325' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z325A-01'); const PB = await loc('Z325B-01'); const PP = await loc('Z325P-01');

  const material = async ({ negativo = 1 } = {}) => {
    const c = `E325-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 1, 0, ?, ?)`, [c, c, negativo, PP.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e325', localizacao_destino_id: destino, lote }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E325-${++seq}`])).lastID;
    const ids = [];
    for (const [m, q] of itens) {
      // eslint-disable-next-line no-await-in-loop
      ids.push((await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada,
        quantidade_separada, quantidade_entregue, quantidade_atendida) VALUES (?,?,?,0,0,0)`, [R, m.id, q])).lastID);
    }
    return { R, ids };
  };
  const separar = (R, linhas) => ok(como('ALMOX').put(`${API}/requisicoes/${R}/separacao`, { itens_separados: linhas }));
  const entregar = (R, linhas) => como('ALMOX').put(`${API}/requisicoes/${R}/entregar`, { itens_atendidos: linhas });
  const livro = async (R) => (await dbAll(db, `SELECT l.codigo as loc, lt.codigo as lote, mv.quantidade q
      FROM movimentacoes_almoxarifado mv LEFT JOIN localizacoes_almoxarifado l ON l.id = mv.localizacao_origem_id
      LEFT JOIN lotes_almoxarifado lt ON lt.id = mv.lote_id
      WHERE mv.requisicao_id = ? AND mv.tipo = 'SAIDA' ORDER BY mv.id`, [R]))
    .map((x) => [x.loc || null, x.lote || null, Number(x.q)]);
  // a foto do "nada baixado": livro da requisicao, e por material o fisico, as linhas (endereco x lote), o saldo dos lotes, as series, as
  // reservas e todas as movimentacoes do material; os itens da requisicao (entregue, origem e parte guardada)
  const foto = async (R, ms) => ({
    livro: await livro(R),
    mats: await Promise.all(ms.map(async (m) => ({
      fisico: Number((await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id])).q),
      linhas: (await dbAll(db, `SELECT localizacao_id, lote_id, quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ?
        ORDER BY localizacao_id, lote_id`, [m.id])).map((x) => [x.localizacao_id, x.lote_id, Number(x.quantidade)]),
      lotes: await dbAll(db, 'SELECT * FROM lotes_almoxarifado WHERE material_id = ? ORDER BY id', [m.id]),
      series: await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]),
      reservas: await dbAll(db, 'SELECT * FROM reservas_material_almoxarifado WHERE material_id = ? ORDER BY id', [m.id]),
      movs: Number((await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE material_id = ?', [m.id])).n),
    }))),
    itens: await dbAll(db, `SELECT COALESCE(quantidade_entregue, 0) e, quantidade_separada s, origem_separacao_id o,
      lote_separacao_id l, quantidade_origem_separacao qo FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id`, [R]),
    status: (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status,
  });
  const recusa = async (R, ms, linhas, esperado) => {
    const antes = await foto(R, ms);
    assert.ok(antes.mats[0].fisico > 0, 'premissa: ha estoque');
    const r = await entregar(R, linhas);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, esperado);
    const depois = await foto(R, ms);
    assert.deepStrictEqual(depois.livro, antes.livro, 'nada baixado (livro da requisicao)');
    assert.deepStrictEqual(depois, antes, 'nada baixado (fisico, linhas, lotes, series, reservas, itens)');
  };
  const bloquear = (v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, PP.id]);
  const BLOQ = (m) => `${m.nome}: Localização ${PP.codigo} está bloqueada`;

  // P1 (Fase 5 da 293): L1 2 em PA, L2 2 em PB; R2 separa 1 de (PA, L1); R: item de 3, separado 1 de (PB, L2) + 2 numa rodada automatica.
  // A fila do automatico: L1 (guarda de R2 -> so o livre 1 de PA, com endereco) e L2 (sem guarda -> 1 sem endereco -> a padrao).
  const montarP1 = async ({ negativo = 1, pa = 2 } = {}) => {
    const m = await material({ negativo });
    await entrar(m, PA.id, pa, 'L1'); await entrar(m, PB.id, 2, 'L2');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: await loteId(m, 'L1') }]);
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 3 }] };
  };

  await test('[RN-325.01] (D (293) 1) guarda de outra caixa em L1, o automatico passa para L2 sem endereco: recusa ANTES de baixar (antes: PB/L2 1 e PA/L1 1 baixadas)', async () => {
    const { m, R, payload } = await montarP1();
    await bloquear(1);
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); }
    await ok(entregar(R, payload)); // PP livre: passa (o pedaco sem endereco sai pela padrao, como antes)
    assert.deepStrictEqual(await livro(R), [[PB.codigo, 'L2', 1], [PA.codigo, 'L1', 1], [null, 'L2', 1]]);
  });

  await test('[RN-325.02] saldo negativo pela configuracao geral (cadastro sem): recusa ANTES de baixar', async () => {
    const { m, R, payload } = await montarP1({ negativo: 0 });
    await bloquear(1); await cfg('permite_saldo_negativo_global', '1');
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); await cfg('permite_saldo_negativo_global', '0'); }
  });

  await test('[RN-325.03] pela fila: o lote SEM guarda vence antes do lote com guarda que cobriria: recusa ANTES de baixar', async () => {
    // L1 2 em PA (sem guarda, vence primeiro); L2 3 em PB com 1 guardado por R2. Item de 2: 1 de (PA, L1) + 1 automatico -> a fila poe L1
    // (sobrou 1, sem guarda) antes de L2 (livre 2 por prateleira): o automatico sai de L1 sem endereco. Pela soma nao recusaria (1 <= 2).
    const m = await material();
    await entrar(m, PA.id, 2, 'L1'); await entrar(m, PB.id, 3, 'L2');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: await loteId(m, 'L2') }]);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await bloquear(1);
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); }
    await ok(entregar(R, payload));
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [null, 'L1', 1]]);
  });

  await test('[RN-325.04] tres itens: o 1o automatico cabe na prateleira guardada, o 2o passa da soma: recusa ANTES de baixar', async () => {
    // L1 2 em PA com 1 guardado por R2 (livre 1); L2 2 em PB sem guarda. Item 1: 1 de (PB, L2) escolhido na entrega; itens 2 e 3: 1
    // automatico cada. O 2 sai de PA/L1 por prateleira; o 3 so tem L2 (sem endereco). Pela soma: 2 > 1.
    const m = await material();
    await entrar(m, PA.id, 2, 'L1'); await entrar(m, PB.id, 2, 'L2');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: await loteId(m, 'L1') }]);
    // R: tres itens de 1, separados numa rodada automatica
    const r3 = await reqDireta([[m, 1], [m, 1], [m, 1]]);
    await separar(r3.R, r3.ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    const payload3 = [{ item_id: r3.ids[0], quantidade_atendida: 1, localizacao_origem_id: PB.id, lote_id: await loteId(m, 'L2') },
      { item_id: r3.ids[1], quantidade_atendida: 1 }, { item_id: r3.ids[2], quantidade_atendida: 1 }];
    // controle: so os itens 1 e 2 (o automatico de 1 cabe na prateleira guardada) -> a previa nao recusa
    await bloquear(1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, r3.R, payload3.slice(0, 2)), null, 'controle: so o 1o automatico');
    } finally { await bloquear(0); }
    await bloquear(1);
    try {
      await recusa(r3.R, [m], payload3, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, r3.R, payload3), BLOQ(m));
    } finally { await bloquear(0); }
  });

  await test('[RN-325.05] controles (nada de recusa nova): o lote com guarda cobre o automatico inteiro; PP livre; so a parte', async () => {
    // (a) PA 3 em L1 com 1 guardado por R2 (livre 2): o automatico de 2 sai todo por PA/L1, L2 nao e alcancado -> 200 com PP bloqueada
    const a = await montarP1({ pa: 3 });
    await bloquear(1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, a.R, a.payload), null);
      await ok(entregar(a.R, a.payload));
      assert.deepStrictEqual(await livro(a.R), [[PB.codigo, 'L2', 1], [PA.codigo, 'L1', 2]]);
    } finally { await bloquear(0); }
    // (b) PP livre: o P1 passa
    const b = await montarP1();
    assert.strictEqual(await requisitionService.previaDaEntrega(db, b.R, b.payload), null);
    await ok(entregar(b.R, b.payload));
    // (c) so a parte da prateleira (1 de PB/L2) com PP bloqueada -> 200
    const c = await montarP1();
    await bloquear(1);
    try {
      await ok(entregar(c.R, [{ item_id: c.ids[0], quantidade_atendida: 1 }]));
      assert.deepStrictEqual(await livro(c.R), [[PB.codigo, 'L2', 1]]);
    } finally { await bloquear(0); }
    // (d) sem saldo negativo (o motor confere o endereco do lote, nao a padrao): o P1 com PP bloqueada -> 200
    const d = await montarP1({ negativo: 0 });
    await bloquear(1);
    try {
      await ok(entregar(d.R, d.payload));
    } finally { await bloquear(0); }
  });

  await test('[RN-325.06] a previa herda: a frase no .01 (antes: null); null com a PP livre', async () => {
    const x = await montarP1();
    await bloquear(1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m));
    } finally { await bloquear(0); }
    assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), null);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
