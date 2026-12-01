/**
 * Etapa 293 (D (289) 3 e D (278) 2) — a localizacao padrao bloqueada, conferida antes da baixa em dois casos que ainda recusavam depois:
 *
 * (1) material COM LOTE que aceita saldo negativo (cadastro ou configuracao geral): a parte automatica sai pelas fatias de lote sem endereco
 *     (Etapa 197) e o motor confere a PADRAO em toda saida sem endereco desse material — so na hora do pedaco, depois da parte da prateleira
 *     (passada 0) baixada. Agora a conferencia antes da baixa (`soLoteAteABloqueada`) percorre esse automatico quando ele certamente vai sem
 *     endereco (nenhuma parte guardada no material que o faca sair por prateleira).
 * (2) material sem lote: a conferencia da padrao da Etapa 278 olhava so o PRIMEIRO automatico do material; o segundo, sem fatias por prateleira
 *     (Etapa 207), ia ao motor sem endereco depois do primeiro baixado. Agora todos, na ordem do laco, com o que os anteriores tiram.
 *
 * Cobre: RN-293.01 a .08 e .10 (Fase 2).
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa293-saldo-negativo-e-segundo-automatico-na-padrao-bloqueada.md
 * Executar: cd server && node tests/api/entregaPadraoBloqueadaSaldoNegativoESegundoAutomatico.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 293', role: 'admin', is_superadmin: 1, email: 'a293@t.com' },
  ALMOX: { id: 29322, nome: 'Almox 293', role: 'user', email: 'x293@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 293: a padrao bloqueada no saldo negativo com lote e no segundo automatico, conferida antes da baixa ===\n');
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
  await cfg('permite_saldo_negativo_global', '0');

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM293', nome: 'Almox 293' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z293A-01'); const B01 = await loc('Z293B-01'); const P01 = await loc('Z293P-01');

  const material = async ({ lote = 1, serie = 0, negativo = 0 } = {}) => {
    const c = `E293-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, ?, ?, ?, ?)`, [c, c, lote, serie, negativo, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote, series) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e293', localizacao_destino_id: destino, ...(lote ? { lote } : {}), ...(series ? { series } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const sids = async (m, nums) => Promise.all(nums.map(async (n) => (await dbGet(db,
    'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, n])).id));
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E293-${++seq}`])).lastID;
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
  const foto = async (R, ms) => ({
    livro: await livro(R),
    mats: await Promise.all(ms.map(async (m) => ({
      fisico: Number((await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id])).q),
      linhas: (await dbAll(db, `SELECT localizacao_id, lote_id, quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ?
        ORDER BY localizacao_id, lote_id`, [m.id])).map((x) => [x.localizacao_id, x.lote_id, Number(x.quantidade)]),
      series: (await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]))
        .map((x) => `${x.numero}:${x.status}`),
    }))),
    itens: (await dbAll(db, `SELECT COALESCE(quantidade_entregue, 0) e, origem_separacao_id o, quantidade_origem_separacao qo
      FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id`, [R])).map((x) => [Number(x.e), x.o, x.qo]),
  });
  const recusa = async (R, ms, linhas, esperado) => {
    const antes = await foto(R, ms);
    assert.ok(antes.mats[0].fisico > 0, 'premissa: ha estoque');
    const r = await entregar(R, linhas);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, esperado);
    assert.deepStrictEqual(await foto(R, ms), antes, 'nada baixado');
  };
  const bloquear = (v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, P01.id]);
  const BLOQ = (m) => `${m.nome}: Localização ${P01.codigo} está bloqueada`;

  // base (D (289) 3): lote, saldo negativo; L1 2 em A01, L2 2 em B01; um item de 2, separado 1 de (A01, L1) e 1 numa rodada automatica
  const montarBase = async ({ negativo = 1 } = {}) => {
    const m = await material({ negativo });
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L2');
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 2 }] };
  };

  await test('[RN-293.01] (D (289) 3) lote + saldo negativo, parte de A01 + automatico, padrao P01 bloqueada: recusa ANTES de baixar (antes: A01 L1 1 baixada)', async () => {
    const { m, R, payload } = await montarBase();
    await bloquear(1);
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); }
    await ok(entregar(R, payload)); // P01 livre: passa (o automatico sai pela padrao, como antes)
    assert.strictEqual((await livro(R)).length, 2);
  });

  await test('[RN-293.02] dois itens: "Sai de" A01 — L1 num e o outro no automatico: recusa ANTES de baixar', async () => {
    const m = await material({ negativo: 1 });
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L2');
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }, { item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') },
      { item_id: ids[1], quantidade_atendida: 1 }];
    await bloquear(1);
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); }
  });

  await test('[RN-293.03] saldo negativo pela configuracao geral (cadastro sem): recusa ANTES de baixar', async () => {
    const { m, R, payload } = await montarBase({ negativo: 0 });
    await bloquear(1); await cfg('permite_saldo_negativo_global', '1');
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); await cfg('permite_saldo_negativo_global', '0'); }
  });

  await test('[RN-293.04] controles (nada de recusa nova): P01 livre; sem saldo negativo; guarda no lote (sai pela prateleira); so a parte', async () => {
    // (a) P01 livre
    const a = await montarBase();
    await ok(entregar(a.R, a.payload));
    // (b) sem saldo negativo: o automatico sai pelo endereco do lote (A01 livre)
    const b = await montarBase({ negativo: 0 });
    await bloquear(1);
    try {
      await ok(entregar(b.R, b.payload));
      assert.deepStrictEqual(await livro(b.R), [[A01.codigo, 'L1', 1], [null, 'L1', 1]]);
    } finally { await bloquear(0); }
    // (c) guarda no lote: so L1, 3 em A01; R2 separa 1 de (A01, L1) -> o automatico sai pela prateleira guardada, com endereco
    const m = await material({ negativo: 1 });
    await entrar(m, A01.id, 3, 'L1');
    const l1 = await loteId(m, 'L1');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await bloquear(1);
    try {
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R), [[A01.codigo, 'L1', 1], [A01.codigo, 'L1', 1]]);
    } finally { await bloquear(0); }
    // (d) so a parte (1, da prateleira da separacao)
    const d = await montarBase();
    await bloquear(1);
    try {
      await ok(entregar(d.R, [{ item_id: d.ids[0], quantidade_atendida: 1 }]));
      assert.deepStrictEqual(await livro(d.R), [[A01.codigo, 'L1', 1]]);
    } finally { await bloquear(0); }
  });

  await test('[RN-293.05] (D (292) 3) o item sem serie no automatico ANTES do item com serie: a recusa nomeia o que o motor alcanca primeiro', async () => {
    const o = await material({ negativo: 0 });
    await entrar(o, A01.id, 2, 'L1');
    const m = await material({ serie: 1, negativo: 0 });
    await entrar(m, A01.id, 1, 'L1', ['S1']); await entrar(m, B01.id, 1, 'L1', ['S2']);
    const { R, ids } = await reqDireta([[o, 1], [m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 },
      { item_id: ids[1], quantidade_atendida: 2, serie_ids: await sids(m, ['S1', 'S2']) }];
    await bloquear(1); await cfg('permite_saldo_negativo_global', '1');
    try {
      await recusa(R, [o, m], payload, BLOQ(o));
    } finally { await bloquear(0); await cfg('permite_saldo_negativo_global', '0'); }
  });

  // base (D (278) 2): sem lote; A01 6 com 3 guardados por R2; B01 5 (ou 2); item 1 de 4 e item 2 de 1, numa rodada automatica cada
  const montar278 = async ({ b01 = 5, doisItens = true } = {}) => {
    const m = await material({ lote: 0 });
    await entrar(m, A01.id, 6); await entrar(m, B01.id, b01);
    const r2 = await reqDireta([[m, 3]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id }]);
    const { R, ids } = await reqDireta(doisItens ? [[m, 4], [m, 1]] : [[m, 4]]);
    await separar(R, ids.map((id, i) => ({ item_id: id, quantidade_separada: i === 0 ? 4 : 1 })));
    return { m, R, ids, payload: ids.map((id, i) => ({ item_id: id, quantidade_atendida: i === 0 ? 4 : 1 })) };
  };

  await test('[RN-293.06] (D (278) 2) o segundo automatico do material sem lote, sem fatias por prateleira: recusa ANTES de baixar (antes: A01 3 e B01 1)', async () => {
    const { m, R, payload } = await montar278();
    await bloquear(1);
    try {
      await recusa(R, [m], payload, BLOQ(m));
    } finally { await bloquear(0); }
  });

  await test('[RN-293.07] controles da 278: P01 livre; o segundo automatico tambem por prateleira; so o primeiro item', async () => {
    const a = await montar278();
    await ok(entregar(a.R, a.payload)); // (a) P01 livre
    const b = await montar278({ b01: 2 });
    await bloquear(1);
    try {
      await ok(entregar(b.R, b.payload)); // (b) o 2o automatico leva guarda -> fatia por prateleira
      assert.deepStrictEqual(await livro(b.R), [[A01.codigo, null, 3], [B01.codigo, null, 1], [B01.codigo, null, 1]]);
    } finally { await bloquear(0); }
    const c = await montar278({ doisItens: false });
    await bloquear(1);
    try {
      await ok(entregar(c.R, c.payload)); // (c) so o primeiro automatico, como antes
      assert.deepStrictEqual(await livro(c.R), [[A01.codigo, null, 3], [B01.codigo, null, 1]]);
    } finally { await bloquear(0); }
  });

  await test('[RN-293.10] (Fase 2, achado 1) o 2o automatico do sem lote nao passa na frente de um item anterior no laco: nomeia o anterior', async () => {
    // item 1: material O com lote e saldo negativo, todo automatico (o motor o alcanca primeiro); itens 2 e 3: o cenario do .06 no material S
    const o = await material({ negativo: 1 });
    await entrar(o, A01.id, 2, 'L1');
    const s = await material({ lote: 0 });
    await entrar(s, A01.id, 6); await entrar(s, B01.id, 5);
    const r2 = await reqDireta([[s, 3]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id }]);
    const { R, ids } = await reqDireta([[o, 1], [s, 4], [s, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }, { item_id: ids[1], quantidade_separada: 4 },
      { item_id: ids[2], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 4 },
      { item_id: ids[2], quantidade_atendida: 1 }];
    await bloquear(1);
    try {
      await recusa(R, [o, s], payload, BLOQ(o));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(o));
    } finally { await bloquear(0); }
  });

  await test('[RN-293.08] a previa herda: a frase no .01 e no .06; null nos controles', async () => {
    const x = await montarBase();
    const y = await montar278();
    await bloquear(1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, y.R, y.payload), BLOQ(y.m));
    } finally { await bloquear(0); }
    assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), null);
    assert.strictEqual(await requisitionService.previaDaEntrega(db, y.R, y.payload), null);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
