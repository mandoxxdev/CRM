/**
 * Etapa 326 (D (289) 2) — a serie de um lote cujas pecas em prateleira livre saem por OUTRO item da mesma entrega.
 *
 * A janela de entrega le as series ao abrir: `lote_so_em_prateleira_bloqueada` diz so o estado de agora. Com o L1 1 em A01 (livre) e 1 em B01
 * (bloqueada), o item 1 leva uma serie do L1 (o claim tira das livres primeiro: A01) e o item 2 com outra serie do L1 acha so B01 — a entrega
 * recusa (antes de baixar, desde a 289). A lista de series passa a dizer quanto do lote esta em prateleira livre (`lote_saldo_livre`), e a
 * janela desconta o que os itens anteriores da mesma entrega levam do lote.
 *
 * Cobre: RN-326.01 a .03 (servidor). A tela: client/src/components/almoxarifado/RequisicoesEntregaSerieDeLoteEsvaziado.test.js
 * Plano: docs/superpowers/plans/2026-12-10-almoxarifado-etapa326-serie-de-lote-esvaziado-na-mesma-entrega.md
 * Executar: cd server && node tests/api/entregaSerieDeLoteEsvaziadoNaMesmaEntrega.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const valueApprovalService = require('../../services/almoxarifado/requisitionValueApprovalService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 326', role: 'admin', is_superadmin: 1, email: 'a326@t.com' },
  ALMOX: { id: 32622, nome: 'Almox 326', role: 'user', email: 'x326@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 326: serie de lote esvaziado por outro item da mesma entrega (D (289) 2) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM326', nome: 'Almox 326' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z326A-01'); const B01 = await loc('Z326B-01'); const C03 = await loc('Z326C-03'); const P01 = await loc('Z326P-01');

  const material = async ({ negativo = 0, lote = 1 } = {}) => {
    const c = `E326-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, ?, 1, ?, ?)`, [c, c, lote, negativo, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote, series) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e326', localizacao_destino_id: destino, ...(lote ? { lote } : {}), series }), 201);
  const serieId = async (m, n) => (await dbGet(db, 'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, n])).id;
  const reqDireta = async (qtds, m) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E326-${++seq}`])).lastID;
    const ids = [];
    for (const q of qtds) {
      // eslint-disable-next-line no-await-in-loop
      ids.push((await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada,
        quantidade_separada, quantidade_entregue, quantidade_atendida) VALUES (?,?,?,0,0,0)`, [R, m.id, q])).lastID);
    }
    for (let k = 0; k < ids.length; k++) {
      // eslint-disable-next-line no-await-in-loop
      await ok(como('ALMOX').put(`${API}/requisicoes/${R}/separacao`, { itens_separados: [{ item_id: ids[k], quantidade_separada: qtds[k] }] }));
    }
    return { R, ids };
  };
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
    series: (await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]))
      .map((x) => `${x.numero}:${x.status}`),
  });
  const bloquearLoc = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const BLOQ = (m) => `${m.nome}: Localização ${B01.codigo} está bloqueada`;
  const listar = async (m) => {
    const r = await ok(como('ALMOX').get(`${API}/materiais/${m.id}/series?status=EM_ESTOQUE`));
    return Object.fromEntries(r.body.map((s) => [s.numero, [s.lote_saldo_livre, s.lote_saldo_positivo == null ? null : Number(s.lote_saldo_positivo),
      s.lote_so_em_prateleira_bloqueada]]));
  };
  // o cenario: L1 com SA em A01 (livre) e SB em B01; L2 com S1 e S2 em C03
  const montar = async (opts) => {
    const m = await material(opts);
    await entrar(m, A01.id, 1, 'L1', ['SA']); await entrar(m, B01.id, 1, 'L1', ['SB']); await entrar(m, C03.id, 2, 'L2', ['S1', 'S2']);
    return m;
  };

  await test('[RN-326.01] a lista de series diz quanto do lote esta em prateleira livre (lote_saldo_livre); null sem lote ou com saldo negativo', async () => {
    const m = await montar();
    const n = await montar({ negativo: 1 });
    const sl = await material({ lote: 0 });
    await entrar(sl, C03.id, 1, null, ['T1']);
    assert.deepStrictEqual(await listar(m), { S1: [2, 2, false], S2: [2, 2, false], SA: [2, 2, false], SB: [2, 2, false] }, 'B01 livre');
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await listar(m), { S1: [2, 2, false], S2: [2, 2, false], SA: [1, 2, false], SB: [1, 2, false] }, 'B01 bloqueada');
      assert.deepStrictEqual((await listar(n)).SA[0], null, 'material que aceita saldo negativo');
      await cfg('permite_saldo_negativo_global', '1');
      try {
        assert.deepStrictEqual((await listar(m)).SA[0], null, 'saldo negativo pela configuracao geral');
      } finally { await cfg('permite_saldo_negativo_global', '0'); }
      assert.deepStrictEqual((await listar(sl)).T1[0], null, 'serie sem lote');
      // a linha sem endereco conta como livre (a regra do motor), a negativa nao conta
      const l1 = (await dbGet(db, "SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = 'L1'", [m.id])).id;
      await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?, NULL, ?, 1)', [m.id, l1]);
      assert.deepStrictEqual((await listar(m)).SA, [2, 3, false], 'linha sem endereco');
      await dbRun(db, 'UPDATE estoque_saldo_almoxarifado SET quantidade = -1 WHERE material_id = ? AND localizacao_id IS NULL', [m.id]);
      assert.deepStrictEqual((await listar(m)).SA, [1, 2, false], 'linha negativa');
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-326.02] (D (289) 2) duas series do L1 em dois itens, com B01 bloqueada: recusa antes de baixar, em qualquer ordem das series', async () => {
    for (const [p1, p2] of [['SA', 'SB'], ['SB', 'SA']]) {
      // eslint-disable-next-line no-await-in-loop
      const m = await montar();
      // eslint-disable-next-line no-await-in-loop
      const { R, ids } = await reqDireta([1, 1], m);
      // eslint-disable-next-line no-await-in-loop
      const payload = [{ item_id: ids[0], quantidade_atendida: 1, serie_ids: [await serieId(m, p1)] },
        { item_id: ids[1], quantidade_atendida: 1, serie_ids: [await serieId(m, p2)] }];
      await bloquearLoc(B01, 1); // eslint-disable-line no-await-in-loop
      try {
        const antes = await foto(R, m); // eslint-disable-line no-await-in-loop
        const r = await entregar(R, payload); // eslint-disable-line no-await-in-loop
        assert.strictEqual(r.status, 400, `${p1}/${p2}: ${JSON.stringify(r.body)}`);
        assert.strictEqual(r.body.error, BLOQ(m));
        assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado'); // eslint-disable-line no-await-in-loop
        // o que a janela agora deixa marcar no item 2: uma serie do L2 -> passa
        // eslint-disable-next-line no-await-in-loop
        await ok(entregar(R, [payload[0], { item_id: ids[1], quantidade_atendida: 1, serie_ids: [await serieId(m, 'S1')] }]));
        assert.deepStrictEqual((await livro(R)).map((x) => [x[1], x[2]]), [['L1', 1], ['L2', 1]]); // eslint-disable-line no-await-in-loop
      } finally { await bloquearLoc(B01, 0); } // eslint-disable-line no-await-in-loop
    }
  });

  // Etapa 365 (C571, B1806): reescrito — as duas series do L1 no mesmo item passavam (o lote comecava na livre e o claim tirava SB de B01
  // bloqueada). Agora o L1 so tem 1 fora da bloqueada: recusa antes de baixar, como em dois itens.
  await test('[RN-326.03] (reescrito na Etapa 365) as duas series do L1 no MESMO item recusam antes de baixar (antes passavam, SB de B01 bloqueada — o C571); com B01 livre, em dois itens passam', async () => {
    const m = await montar();
    const { R, ids } = await reqDireta([2], m);
    await bloquearLoc(B01, 1);
    try {
      const r = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: [await serieId(m, 'SA'), await serieId(m, 'SB')] }]);
      assert.deepStrictEqual([r.status, r.body.error], [400, BLOQ(m)]);
      assert.strictEqual(Number((await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE requisicao_id = ?', [R])).n), 0, 'nada baixado');
    } finally { await bloquearLoc(B01, 0); }
    const m2 = await montar();
    const d = await reqDireta([1, 1], m2);
    await ok(entregar(d.R, [{ item_id: d.ids[0], quantidade_atendida: 1, serie_ids: [await serieId(m2, 'SA')] },
      { item_id: d.ids[1], quantidade_atendida: 1, serie_ids: [await serieId(m2, 'SB')] }]));
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
