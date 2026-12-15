/**
 * Etapa 292 (D (289) 1) — a parte AUTOMATICA de um item com serie e lote, num lote que (depois do que sai antes na mesma entrega) so tem saldo
 * em prateleira bloqueada, e conferida antes da baixa.
 *
 * O item com a origem planejada aplicada a parte (caixa maior que a parte, ou a segunda rodada acima do separado) sai em dois pedacos: a parte
 * da origem (passada 0, par exato) e o resto automatico (passada 2) com o lote das series e sem endereco. O motor confere o endereco de onde o
 * lote comeca a sair (RN-239.01) so na hora do pedaco automatico — depois da passada 0 baixada (400 com estoque movido). Agora a simulacao da
 * 289 (`soLoteAteABloqueada`) percorre tambem esses pedacos, depois dos da passada 1, e recusa antes, com a mesma frase.
 *
 * Cobre: RN-292.01 a .07 e .09 (Fase 2).
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa292-parte-automatica-da-serie-na-prateleira-bloqueada.md
 * Executar: cd server && node tests/api/entregaSerieAutomaticaNaPrateleiraBloqueada.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 292', role: 'admin', is_superadmin: 1, email: 'a292@t.com' },
  ALMOX: { id: 29222, nome: 'Almox 292', role: 'user', email: 'x292@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 292: a parte automatica do item com serie e lote confere a prateleira bloqueada antes da baixa (D (289) 1) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM292', nome: 'Almox 292' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z292A-01'); const B01 = await loc('Z292B-01');
  const X09 = await loc('Z292X-09'); const P01 = await loc('Z292P-01');

  const material = async ({ negativo = 0 } = {}) => {
    const c = `E292-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 1, 1, ?, ?)`, [c, c, negativo, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote, series) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e292', localizacao_destino_id: destino, lote, series }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const serieId = async (m, n) => (await dbGet(db, 'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, n])).id;
  const sids = async (m, nums) => Promise.all(nums.map((n) => serieId(m, n)));
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E292-${++seq}`])).lastID;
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
    for (const L of [A01, B01, X09, P01]) await bloquearLoc(L, 0); // eslint-disable-line no-await-in-loop
  };
  const BLOQ = (m, L) => `${m.nome}: Localização ${L.codigo} está bloqueada`;

  // o cenario base: L1 S1 em A01, S2 em B01; um item de 2, separado 1 de (A01, L1) e 1 numa rodada automatica
  const montarBase = async ({ negativo = 0, x09 = 0 } = {}) => {
    const m = await material({ negativo });
    await entrar(m, A01.id, 1, 'L1', ['S1']); await entrar(m, B01.id, 1, 'L1', ['S2']);
    if (x09) await entrar(m, X09.id, 1, 'L1', ['S3']);
    const { R, ids } = await reqDireta([[m.id, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: await sids(m, ['S1', 'S2']) }];
    return { m, R, ids, payload };
  };

  await test('[RN-292.01] (D (289) 1) a parte automatica so acha o L1 em B01 bloqueada: recusa nomeando B01 ANTES de baixar (antes: A01 L1 1 ja baixada)', async () => {
    const { m, R, payload } = await montarBase();
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, payload, BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-292.02] a passada 1 de outro item drena o L1 livre (X09) antes do automatico: recusa antes; controle sem o outro item: 200', async () => {
    const m = await material();
    await entrar(m, A01.id, 1, 'L1', ['S1']); await entrar(m, B01.id, 1, 'L1', ['S2']); await entrar(m, X09.id, 1, 'L1', ['S3']);
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: await sids(m, ['S1', 'S2']) },
        { item_id: ids[1], quantidade_atendida: 1, serie_ids: await sids(m, ['S3']) }], BLOQ(m, B01));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: await sids(m, ['S1', 'S2']) }]));
      assert.deepStrictEqual(await livro(R), [[A01.codigo, 'L1', 1], [null, 'L1', 1]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-292.03] dois automaticos com serie no mesmo lote: o do item 1 leva X09, o do item 2 so acha B01 bloqueada: recusa antes', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1', ['S1', 'S2']); await entrar(m, X09.id, 1, 'L1', ['S3']); await entrar(m, B01.id, 1, 'L1', ['S4']);
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 2]]);
    const l1 = await loteId(m, 'L1');
    for (const id of ids) {
      // eslint-disable-next-line no-await-in-loop
      await separar(R, [{ item_id: id, quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
      // eslint-disable-next-line no-await-in-loop
      await separar(R, [{ item_id: id, quantidade_separada: 1 }]);
    }
    const payload = async () => [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: await sids(m, ['S1', 'S3']) },
      { item_id: ids[1], quantidade_atendida: 2, serie_ids: await sids(m, ['S2', 'S4']) }];
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, await payload(), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, await payload())); // controle: B01 livre
  });

  await test('[RN-292.04] controle (nada de recusa nova): B01 livre; L1 tambem em X09 livre; saldo negativo — e (c), reescrito na Etapa 365: o lote que comeca numa livre recusa antes de baixar (antes passava, S3 de B01 — o C571)', async () => {
    const a = await montarBase();
    await ok(entregar(a.R, a.payload));
    assert.deepStrictEqual(await livro(a.R), [[A01.codigo, 'L1', 1], [null, 'L1', 1]]);
    const b = await montarBase({ x09: 1 });
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(b.R, b.payload));
      assert.deepStrictEqual(await livro(b.R), [[A01.codigo, 'L1', 1], [null, 'L1', 1]]);
      const linhas = await dbAll(db, 'SELECT localizacao_id, quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ? ORDER BY localizacao_id',
        [b.m.id]);
      assert.deepStrictEqual(linhas.map((x) => [x.localizacao_id, Number(x.quantidade)]), [[A01.id, 0], [B01.id, 1], [X09.id, 0]],
        'o automatico saiu de X09');
    } finally { await desbloquearTudo(); }
    // (c) o L1 2 em A01 e 1 em B01 bloqueada; item de 3 separado 1 de A01 e 2 numa rodada automatica. Ate a Etapa 365 o automatico tirava A01 e
    // depois B01 (o C571); agora so 1 do L1 esta fora da bloqueada para as 2 do automatico: recusa antes de baixar (B1806)
    const m = await material();
    await entrar(m, A01.id, 2, 'L1', ['S1', 'S2']); await entrar(m, B01.id, 1, 'L1', ['S3']);
    const c = await reqDireta([[m.id, 3]]);
    await separar(c.R, [{ item_id: c.ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(c.R, [{ item_id: c.ids[0], quantidade_separada: 2 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(c.R, m, [{ item_id: c.ids[0], quantidade_atendida: 3, serie_ids: await sids(m, ['S1', 'S2', 'S3']) }], BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    // (d) material que aceita saldo negativo: o motor nao confere o endereco do lote
    const d = await montarBase({ negativo: 1 });
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(d.R, d.payload));
      assert.deepStrictEqual(await livro(d.R), [[A01.codigo, 'L1', 1], [null, 'L1', 1]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-292.05] saldo negativo com a padrao P01 bloqueada: recusa nomeando P01 ANTES de baixar; controle P01 livre', async () => {
    const { m, R, payload } = await montarBase({ negativo: 1 });
    await bloquearLoc(P01, 1);
    try {
      await recusa(R, m, payload, BLOQ(m, P01));
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, payload));
  });

  await test('[RN-292.06] a previa da entrega (Etapa 287) herda: devolve a frase da .01 (controle: null com B01 livre)', async () => {
    const { m, R, payload } = await montarBase();
    assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'controle');
    await bloquearLoc(B01, 1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-292.07] segunda rodada acima do separado: a parte da origem e o automatico so em B01 bloqueada: recusa antes', async () => {
    const m = await material();
    await entrar(m, A01.id, 1, 'L1', ['S1']); await entrar(m, B01.id, 1, 'L1', ['S2']);
    const { R, ids } = await reqDireta([[m.id, 3]]);
    const l1 = await loteId(m, 'L1');
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1, serie_ids: await sids(m, ['S1']) }]));
    await entrar(m, A01.id, 1, 'L1', ['S5']);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    const payload = async () => [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: await sids(m, ['S5', 'S2']) }];
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, await payload(), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, await payload())); // controle: B01 livre
    assert.deepStrictEqual(await livro(R), [[A01.codigo, 'L1', 1], [A01.codigo, 'L1', 1], [null, 'L1', 1]]);
  });

  await test('[RN-292.09] (Fase 2) o "Sai de" confirmado pela etiqueta lida (passada 0 com leitura) tambem esvazia o lote antes do automatico: recusa antes', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1', ['S1', 'S2']); await entrar(m, B01.id, 1, 'L1', ['S3']);
    const { R, ids } = await reqDireta([[m.id, 1], [m.id, 2]]);
    const l1 = await loteId(m, 'L1');
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = async () => [{ item_id: ids[0], quantidade_atendida: 1, localizacao_origem_id: A01.id, lote_id: l1,
      codigo_lido_origem: A01.codigo, serie_ids: await sids(m, ['S1']) },
    { item_id: ids[1], quantidade_atendida: 2, serie_ids: await sids(m, ['S2', 'S3']) }];
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, await payload(), BLOQ(m, B01));
    } finally { await desbloquearTudo(); }
    await ok(entregar(R, await payload())); // controle: B01 livre
    assert.deepStrictEqual(await livro(R), [[A01.codigo, 'L1', 1], [A01.codigo, 'L1', 1], [null, 'L1', 1]]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
