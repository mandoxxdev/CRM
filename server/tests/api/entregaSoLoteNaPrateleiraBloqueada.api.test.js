/**
 * Etapa 289 (C567) — o "Sai de" so pelo lote (lote sem endereco), num lote que so tem saldo em prateleira bloqueada, e conferido antes da baixa.
 *
 * O pedaco com lote e sem endereco (passada 1 — escolhido pela API ou nascido do lote das series, o caminho da tela) ia ao motor depois das
 * passadas 0 baixadas; o motor confere o endereco de onde o lote comeca a sair (RN-239.01) e recusava DEPOIS de o outro item ter saido do
 * estoque. Agora a entrega simula as passadas 0 e 1 no lote e recusa antes, com a mesma frase. A lista de series marca a serie desse lote
 * (`lote_so_em_prateleira_bloqueada`), e a janela a apaga.
 *
 * Cobre: RN-289.01 a .07.
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa289-sai-de-pelo-lote-na-prateleira-bloqueada.md
 * Executar: cd server && node tests/api/entregaSoLoteNaPrateleiraBloqueada.api.test.js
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
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 289', role: 'admin', is_superadmin: 1, email: 'a289@t.com' },
  ALMOX: { id: 28922, nome: 'Almox 289', role: 'user', email: 'x289@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 289: o "Sai de" so pelo lote, num lote so em prateleira bloqueada, confere antes da baixa (C567) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...USERS.ADMIN } });
  setUser({ ...USERS.ADMIN });
  app.use((req, res, next) => { const k = req.headers['x-teste-usuario']; setUser({ ...(USERS[k] || USERS.ADMIN) }); next(); });
  const stack = app._router.stack; const mw = stack.pop();
  const iJson = stack.findIndex((l) => l.name === 'jsonParser');
  assert.ok(iJson >= 0, 'premissa: jsonParser na pilha');
  stack.splice(iJson + 1, 0, mw);
  const como = (k) => ({
    get: (u) => request(app).get(u).set('x-teste-usuario', k).then((x) => x),
    put: (u, b = {}) => request(app).put(u).set('x-teste-usuario', k).send(b).then((x) => x),
    post: (u, b = {}) => request(app).post(u).set('x-teste-usuario', k).send(b).then((x) => x),
  });
  const ok = async (p, st = 200) => { const r = await p; assert.strictEqual(r.status, st, JSON.stringify(r.body)); return r; };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0');
  await cfg('liberacao_valor_ativo', '0');

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM289', nome: 'Almox 289' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z289A-01'); const B01 = await loc('Z289B-01'); const C03 = await loc('Z289C-03');
  const X09 = await loc('Z289X-09'); const P01 = await loc('Z289P-01');

  const material = async ({ serie = 0, negativo = 0 } = {}) => {
    const c = `E289-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 1, ?, ?, ?)`, [c, c, serie, negativo, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote, series) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e289', localizacao_destino_id: destino, ...(lote ? { lote } : {}), ...(series ? { series } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const serieId = async (m, n) => (await dbGet(db, 'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, n])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E289-${++seq}`])).lastID;
    const ids = [];
    for (const [m, q] of itens) {
      // eslint-disable-next-line no-await-in-loop
      ids.push((await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada,
        quantidade_separada, quantidade_entregue, quantidade_atendida) VALUES (?,?,?,0,0,0)`, [R, m, q])).lastID);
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
  const foto = async (R, m) => ({
    livro: await livro(R),
    fisico: Number((await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id])).q),
    linhas: (await dbAll(db, `SELECT localizacao_id, lote_id, quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ?
      ORDER BY localizacao_id, lote_id`, [m.id])).map((x) => [x.localizacao_id, x.lote_id, Number(x.quantidade)]),
    itens: (await dbAll(db, `SELECT COALESCE(quantidade_entregue, 0) e, origem_separacao_id o, quantidade_origem_separacao qo
      FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id`, [R])).map((x) => [Number(x.e), x.o, x.qo]),
    series: (await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]))
      .map((x) => `${x.numero}:${x.status}`),
  });
  const recusa = async (R, m, linhas, esperado) => {
    const antes = await foto(R, m);
    const r = await entregar(R, linhas);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, esperado);
    assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
  };
  const bloquearLoc = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const desbloquearTudo = async () => {
    for (const L of [A01, B01, C03, X09, P01]) await bloquearLoc(L, 0); // eslint-disable-line no-await-in-loop
  };
  const BLOQ = (m, L) => `${m.nome}: Localização ${L.codigo} está bloqueada`;

  // o cenario base: L2 2 em A01, L1 1 so em B01; item 1 (2, separado de A01 — L2), item 2 (1, separado no automatico)
  const montarBase = async ({ serie = 0, negativo = 0, l1x09 = 0 } = {}) => {
    const m = await material({ serie, negativo });
    await entrar(m, A01.id, 2, 'L2', serie ? ['S1', 'S2'] : null);
    await entrar(m, B01.id, 1, 'L1', serie ? ['S3'] : null);
    if (l1x09) await entrar(m, X09.id, l1x09, 'L1', serie ? ['S4'] : null);
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1, lote_id: await loteId(m, 'L1') }];
    return { m, R, ids, payload };
  };

  await test('[RN-289.01] (C567) o item 2 so pelo lote L1, L1 so em B01 bloqueada: recusa nomeando B01 ANTES de baixar (antes: A01 L2 2 ja baixada)', async () => {
    const { m, R, payload } = await montarBase();
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, payload, BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.02] o caminho da tela: series S1 S2 (L2) e S3 (L1, B01 bloqueada), "Sai de" no automatico: recusa antes de baixar', async () => {
    const { m, R, ids } = await montarBase({ serie: 1 });
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: [await serieId(m, 'S1'), await serieId(m, 'S2')] },
        { item_id: ids[1], quantidade_atendida: 1, serie_ids: [await serieId(m, 'S3')] }], BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.03] a passada 0 drena o lote: L1 2 em A01 e 1 em B01 bloqueada; item 1 de (A01, L1), item 2 so pelo L1: recusa antes', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 1, 'L1');
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1]]);
    const l1 = await loteId(m, 'L1');
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: B01.id, lote_id: l1 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1, lote_id: l1 }], BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.04] dois so lote: L1 1 em A01 e 1 em B01 bloqueada, L2 2 em C03; o segundo so lote acharia so B01: recusa antes', async () => {
    const m = await material();
    await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 1, 'L1'); await entrar(m, C03.id, 2, 'L2');
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1], [m.id, 1]]);
    const l1 = await loteId(m, 'L1');
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: C03.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[2], quantidade_separada: 1, localizacao_origem_id: B01.id, lote_id: l1 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1, lote_id: l1 },
        { item_id: ids[2], quantidade_atendida: 1, lote_id: l1 }], BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.05] controle (nada de recusa nova): B01 livre; L1 tambem em X09 livre; saldo negativo — e (c), reescrito na Etapa 365: o lote que comeca numa livre recusa antes de baixar (antes saia inteiro, 1 de B01 — o C571)', async () => {
    const a = await montarBase();
    await ok(entregar(a.R, a.payload));
    assert.deepStrictEqual((await livro(a.R)).map((x) => [x[1], x[2]]), [['L2', 2], ['L1', 1]]);
    const b = await montarBase({ l1x09: 1 });
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(b.R, b.payload));
      assert.deepStrictEqual((await livro(b.R)).map((x) => [x[1], x[2]]), [['L2', 2], ['L1', 1]]);
    } finally { await desbloquearTudo(); }
    // (c) um so lote de 2, o L1 1 em A01 e 1 em B01 bloqueada: ate a Etapa 365 o lote comecava numa livre e saia inteiro (o C571); agora so 1
    // esta fora da bloqueada — recusa antes de baixar (B1806)
    const m = await material();
    await entrar(m, C03.id, 2, 'L2'); await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 1, 'L1');
    const c = await reqDireta([[m.id, 2], [m.id, 2]]);
    await separar(c.R, [{ item_id: c.ids[0], quantidade_separada: 2, localizacao_origem_id: C03.id, lote_id: await loteId(m, 'L2') }]);
    await separar(c.R, [{ item_id: c.ids[1], quantidade_separada: 2 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(c.R, m, [{ item_id: c.ids[0], quantidade_atendida: 2 }, { item_id: c.ids[1], quantidade_atendida: 2, lote_id: await loteId(m, 'L1') }],
        BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    // (d) material que aceita saldo negativo: o motor nao confere o endereco do lote
    const d = await montarBase({ negativo: 1 });
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(d.R, d.payload));
      assert.deepStrictEqual((await livro(d.R)).map((x) => [x[1], x[2]]), [['L2', 2], ['L1', 1]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.10] (Fase 2, achado 1) series do mesmo lote em dois itens: a de A01 esvazia o L1 livre, a de B01 (bloqueada) recusa antes', async () => {
    const m = await material({ serie: 1 });
    await entrar(m, C03.id, 2, 'L2', ['S1', 'S2']); await entrar(m, A01.id, 1, 'L1', ['SA']); await entrar(m, B01.id, 1, 'L1', ['SB']);
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1], [m.id, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: C03.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[2], quantidade_separada: 1 }]);
    const payload = async () => [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: [await serieId(m, 'S1'), await serieId(m, 'S2')] },
      { item_id: ids[1], quantidade_atendida: 1, serie_ids: [await serieId(m, 'SA')] },
      { item_id: ids[2], quantidade_atendida: 1, serie_ids: [await serieId(m, 'SB')] }];
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, await payload(), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, await payload())); // controle: B01 livre
  });

  await test('[RN-289.05e] (Fase 2, achado 2) a linha negativa nao conta: L1 1 em A01, -1 sem endereco, 1 em B01 bloqueada; o so lote de 1 passa', async () => {
    const m = await material();
    await entrar(m, C03.id, 2, 'L2'); await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 1, 'L1');
    const l1 = await loteId(m, 'L1');
    await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?, NULL, ?, -1)', [m.id, l1]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual - 1 WHERE id = ?', [m.id]);
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: C03.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1, lote_id: l1 }]));
      assert.deepStrictEqual((await livro(R)).map((x) => [x[1], x[2]]), [['L2', 2], ['L1', 1]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.11] (Fase 5, achado 1) saldo negativo com a padrao P01 bloqueada: o so lote recusa nomeando P01 ANTES de baixar; controle P01 livre', async () => {
    const { m, R, payload } = await montarBase({ negativo: 1 });
    await bloquearLoc(P01, 1);
    try {
      await recusa(R, m, payload, BLOQ(m, P01));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m, P01), 'a previa herda');
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, payload));
  });

  await test('[RN-289.06] a previa da entrega (Etapa 287) herda: devolve a frase da .01 (controle: null com B01 livre)', async () => {
    const { m, R, payload } = await montarBase();
    assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'controle');
    await bloquearLoc(B01, 1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-289.07] a lista de series marca a serie do lote so em prateleira bloqueada (lote_so_em_prateleira_bloqueada)', async () => {
    const marcas = async (m) => {
      const r = await ok(como('ALMOX').get(`${API}/materiais/${m.id}/series?status=EM_ESTOQUE`));
      return Object.fromEntries(r.body.map((s) => [s.numero, s.lote_so_em_prateleira_bloqueada]));
    };
    const { m } = await montarBase({ serie: 1 });
    const x = await montarBase({ serie: 1, l1x09: 1 });
    const n = await montarBase({ serie: 1, negativo: 1 });
    // serie sem lote, num material sem controle de lote, em B01
    const sid = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES ('E289-SL', 'E289-SL', 'un', 0, 0, 1, 0, 0.1, 0, 1, 0, ?)`, [P01.id])).lastID;
    await ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: sid, tipo: 'ENTRADA', quantidade: 1, motivo: 'e289',
      localizacao_destino_id: B01.id, series: ['T1'] }), 201);
    assert.deepStrictEqual(await marcas(m), { S1: false, S2: false, S3: false }, 'B01 livre');
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await marcas(m), { S1: false, S2: false, S3: true });
      assert.deepStrictEqual(await marcas(x.m), { S1: false, S2: false, S3: false, S4: false }, 'o L1 com saldo numa linha livre');
      assert.deepStrictEqual(await marcas(n.m), { S1: false, S2: false, S3: false }, 'material que aceita saldo negativo');
      assert.deepStrictEqual(await marcas({ id: sid }), { T1: false }, 'serie sem lote');
      await cfg('permite_saldo_negativo_global', '1'); // Fase 2, achado 3: a configuracao geral tambem
      try {
        assert.deepStrictEqual(await marcas(m), { S1: false, S2: false, S3: false }, 'saldo negativo pela configuracao geral');
      } finally { await cfg('permite_saldo_negativo_global', '0'); }
      assert.deepStrictEqual(await marcas(m), { S1: false, S2: false, S3: true }, 'controle: configuracao geral desligada');
      // a linha sem endereco conta como livre (a regra do motor)
      await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?, NULL, ?, 1)', [m.id, await loteId(m, 'L1')]);
      assert.deepStrictEqual(await marcas(m), { S1: false, S2: false, S3: false }, 'linha sem endereco');
    } finally { await desbloquearTudo(); }
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
