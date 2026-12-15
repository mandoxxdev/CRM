/**
 * Etapa 288 (C568) — a entrega do item separado de duas prateleiras confere antes de baixar.
 *
 * O item com outras prateleiras da caixa ('2p', Etapa 270) ficava fora das duas conferencias que a entrega faz antes da primeira baixa (o lote
 * so em prateleira bloqueada, Etapa 283; a padrao bloqueada, Etapas 277/278): com a prateleira da parte bloqueada, a '2p' nao tirava nada, o
 * automatico chegava ao lote so na bloqueada (ou a padrao bloqueada) e o motor recusava DEPOIS de baixar a primeira prateleira. Agora a
 * conferencia simula a '2p' e recusa antes; o teto do detalhe e da Fila sai da mesma simulacao.
 *
 * Cobre: RN-288.01 a .08 e .11 a .15 (.11 da revisao do plano; .12 a .14 dos controles positivos; .15 da revisao final).
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa288-entrega-de-duas-prateleiras.md
 * Executar: cd server && node tests/api/entregaDeDuasPrateleirasConfere.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 288', role: 'admin', is_superadmin: 1, email: 'a288@t.com' },
  ALMOX: { id: 28822, nome: 'Almox 288', role: 'user', email: 'x288@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 288: a entrega do item separado de duas prateleiras confere antes de baixar (C568) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM288', nome: 'Almox 288' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z288A-01'); const B02 = await loc('Z288B-02'); const X09 = await loc('Z288X-09');
  const C03 = await loc('Z288C-03'); const P01 = await loc('Z288P-01');

  const material = async ({ lote = true } = {}) => {
    const c = `E288-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, ?, 0, 0, ?)`, [c, c, lote ? 1 : 0, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
    motivo: 'e288', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E288-${++seq}`])).lastID;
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
  const livro = async (R, m) => (await dbAll(db, `SELECT l.codigo as loc, lt.codigo as lote, mv.quantidade q
      FROM movimentacoes_almoxarifado mv LEFT JOIN localizacoes_almoxarifado l ON l.id = mv.localizacao_origem_id
      LEFT JOIN lotes_almoxarifado lt ON lt.id = mv.lote_id
      WHERE mv.requisicao_id = ? AND mv.material_id = ? AND mv.tipo = 'SAIDA' ORDER BY mv.id`, [R, m.id]))
    .map((x) => [x.loc || null, x.lote || null, Number(x.q)]);
  const foto = async (R, m) => ({
    livro: await livro(R, m),
    fisico: Number((await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id])).q),
    linhas: (await dbAll(db, `SELECT localizacao_id, lote_id, quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ?
      ORDER BY localizacao_id, lote_id`, [m.id])).map((x) => [x.localizacao_id, x.lote_id, Number(x.quantidade)]),
    itens: (await dbAll(db, `SELECT COALESCE(quantidade_entregue, 0) e, origem_separacao_id o, quantidade_origem_separacao qo
      FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id`, [R])).map((x) => [Number(x.e), x.o, x.qo]),
    partes: (await dbAll(db, `SELECT p.localizacao_id, p.lote_id, p.quantidade FROM partes_separacao_almoxarifado p
      JOIN itens_requisicao_almoxarifado i ON i.id = p.item_requisicao_id WHERE i.requisicao_id = ? ORDER BY p.id`, [R]))
      .map((x) => [x.localizacao_id, x.lote_id, Number(x.quantidade)]),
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
    for (const L of [A01, B02, X09, C03, P01]) await bloquearLoc(L, 0); // eslint-disable-line no-await-in-loop
  };
  const BLOQ = (m, L) => `${m.nome}: Localização ${L.codigo} está bloqueada`;
  const itemDoDetalhe = async (R, itemId) => {
    const d = await ok(como('ALMOX').get(`${API}/requisicoes/${R}`));
    const it = (d.body.itens || []).find((x) => Number(x.id) === Number(itemId));
    assert.ok(it, `item ${itemId} no detalhe`);
    return it;
  };
  const naFila = async (R, itemId) => {
    const r = await ok(como('ALMOX').get(`${API}/fila-separacao`));
    const f = (Array.isArray(r.body) ? r.body : []).find((l) => Number(l.id) === Number(R));
    assert.ok(f, `requisicao ${R} na Fila`);
    const l = (f.itens || []).find((x) => Number(x.item_id) === Number(itemId));
    assert.ok(l, `item ${itemId} na Fila`);
    return Number(l.entregavel);
  };
  const semTeto = (it) => it.saldo_entregavel_lote === undefined || it.saldo_entregavel_lote === null;

  // o cenario base: L0 3 em A01, L1 2 em B02; um item de 5 separado 3 de (A01, L0) e 2 de (B02, L1) — a outra prateleira da caixa
  const montarBase = async ({ l1x09 = 0, maisItens = [], l2a01 = 0 } = {}) => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L0'); await entrar(m, B02.id, 2, 'L1');
    if (l1x09) await entrar(m, X09.id, l1x09, 'L1');
    if (l2a01) await entrar(m, A01.id, l2a01, 'L2');
    const { R, ids } = await reqDireta([[m.id, 5], ...maisItens.map((q) => [m.id, q])]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L0') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id, lote_id: await loteId(m, 'L1') }]);
    for (let k = 0; k < maisItens.length; k++) {
      // eslint-disable-next-line no-await-in-loop
      await separar(R, [{ item_id: ids[k + 1], quantidade_separada: maisItens[k] }]);
    }
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    assert.deepStrictEqual(partes.map((p) => [Number(p.localizacao_id), Number(p.lote_id)]), [[B02.id, await loteId(m, 'L1')]],
      'premissa: a outra prateleira da caixa');
    return { m, R, ids };
  };

  await test('[RN-288.01] (C568) B02 bloqueada depois: o um clique de 5 e recusado nomeando B02 ANTES de baixar (antes: A01 3 ja baixada)', async () => {
    const { m, R, ids } = await montarBase();
    await bloquearLoc(B02, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 5 }], BLOQ(m, B02));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.02] o L1 tambem em X09; X09 e B02 bloqueadas: a recusa nomeia X09 (a do motor), nada baixado', async () => {
    const { m, R, ids } = await montarBase({ l1x09: 3 });
    await bloquearLoc(B02, 1); await bloquearLoc(X09, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 5 }], BLOQ(m, X09));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.03] controle (nada de recusa nova): B02 livre -> 200 A01 3 e B02 2; L1 tambem em X09 livre com B02 bloqueada -> 200', async () => {
    const a = await montarBase();
    await ok(entregar(a.R, [{ item_id: a.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await livro(a.R, a.m), [[A01.codigo, 'L0', 3], [B02.codigo, 'L1', 2]]);
    const b = await montarBase({ l1x09: 3 });
    await bloquearLoc(B02, 1);
    try {
      await ok(entregar(b.R, [{ item_id: b.ids[0], quantidade_atendida: 5 }]));
      assert.deepStrictEqual(await livro(b.R, b.m), [[A01.codigo, 'L0', 3], [null, 'L1', 2]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.04] sem lote: padrao P01 bloqueada, B02 bloqueada depois: recusa nomeando P01 antes de baixar; B02 livre -> 200', async () => {
    const montar = async () => {
      const m = await material({ lote: false });
      await entrar(m, A01.id, 3); await entrar(m, B02.id, 2); await entrar(m, C03.id, 3);
      const { R, ids } = await reqDireta([[m.id, 5]]);
      await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id }]);
      await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id }]);
      return { m, R, ids };
    };
    const a = await montar();
    await bloquearLoc(B02, 1); await bloquearLoc(P01, 1);
    try {
      await recusa(a.R, a.m, [{ item_id: a.ids[0], quantidade_atendida: 5 }], BLOQ(a.m, P01));
    } finally { await desbloquearTudo(); }
    const b = await montar();
    await bloquearLoc(P01, 1);
    try {
      await ok(entregar(b.R, [{ item_id: b.ids[0], quantidade_atendida: 5 }]));
      assert.deepStrictEqual(await livro(b.R, b.m), [[A01.codigo, null, 3], [B02.codigo, null, 2]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.05] a previa da entrega (287) herda: no cenario da .01 devolve a frase (antes null); com B02 livre, null', async () => {
    const { m, R, ids } = await montarBase();
    assert.strictEqual(await requisitionService.previaDaEntrega(db, R, [{ item_id: ids[0], quantidade_atendida: 5 }]), null, 'controle');
    await bloquearLoc(B02, 1);
    try {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, [{ item_id: ids[0], quantidade_atendida: 5 }]), BLOQ(m, B02));
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.06] (fatia visivel) o detalhe e a Fila do cenario da .01 mostram 3 (a parte de A01); o um clique de 3 passa; B02 livre: sem o teto', async () => {
    const { m, R, ids } = await montarBase();
    assert.ok(semTeto(await itemDoDetalhe(R, ids[0])), 'controle: B02 livre, sem teto');
    await bloquearLoc(B02, 1);
    try {
      const it = await itemDoDetalhe(R, ids[0]);
      assert.deepStrictEqual([it.saldo_entregavel_lote, it.saldo_entregavel_lote_proprio], [3, 3]);
      assert.deepStrictEqual([Number(it.quantidade_entregavel), Number(it.saldo_entregavel)], [3, 3], 'o entregavel do detalhe (antes 5)');
      assert.strictEqual(await naFila(R, ids[0]), 3);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
      assert.deepStrictEqual(await livro(R, m), [[A01.codigo, 'L0', 3]]);
    } finally { await desbloquearTudo(); }
  });

  // Etapa 365 (C571, B1806): o teto do item sozinho passa a vir (o L1 tem peca em B02 bloqueada, que o automatico nao alcanca): 3 de A01 + as 3
  // do L1 em X09 = 6 (antes, sem lote so na bloqueada, nao vinha). O numero da janela continua 5 (o item) e 5 passa sem tocar B02.
  await test('[RN-288.07] (teto reescrito na Etapa 365) o L1 tambem em X09 livre com B02 bloqueada: o teto e 6 (A01 3 + X09 3, sem B02), o numero e 5, e 5 passa sem tocar B02', async () => {
    const { m, R, ids } = await montarBase({ l1x09: 3 });
    await bloquearLoc(B02, 1);
    try {
      const it = await itemDoDetalhe(R, ids[0]);
      assert.strictEqual(Number(it.saldo_entregavel_lote), 6, `teto ${it.saldo_entregavel_lote}`);
      assert.strictEqual(Number(it.quantidade_entregavel), 5);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 5 }]));
      assert.strictEqual((await livro(R, m)).reduce((s, x) => s + x[2], 0), 5);
      assert.strictEqual(Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id = ?', [m.id, B02.id])).q), 2, 'nada saiu de B02');
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.08] dois itens (5 com as duas prateleiras e 2 no automatico, L2 2 em A01): B02 bloqueada -> os dois juntos recusam antes de baixar; so o 2o passa', async () => {
    const { m, R, ids } = await montarBase({ maisItens: [2], l2a01: 2 });
    await bloquearLoc(B02, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 5 }, { item_id: ids[1], quantidade_atendida: 2 }], BLOQ(m, B02));
      await ok(entregar(R, [{ item_id: ids[1], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [[null, 'L2', 2]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.11] (Fase 2, achado 1) item 1 de duas prateleiras (B02 livre) e item 2 no automatico, L9 so em X09 bloqueada: a Fila mostra 5 e 0; os dois juntos recusam antes de baixar; o item 1 sozinho passa', async () => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L0'); await entrar(m, B02.id, 2, 'L1'); await entrar(m, X09.id, 3, 'L9');
    const { R, ids } = await reqDireta([[m.id, 5], [m.id, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L0') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 2 }]);
    await bloquearLoc(X09, 1);
    try {
      const it1 = await itemDoDetalhe(R, ids[0]);
      assert.deepStrictEqual([it1.saldo_entregavel_lote, it1.saldo_entregavel_lote_proprio], [5, 3], 'a 2p conta como automatico');
      assert.deepStrictEqual([await naFila(R, ids[0]), await naFila(R, ids[1])], [5, 0]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 5 }, { item_id: ids[1], quantidade_atendida: 2 }], BLOQ(m, X09));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 5 }]));
      assert.deepStrictEqual(await livro(R, m), [[A01.codigo, 'L0', 3], [B02.codigo, 'L1', 2]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.12] sem lote, padrao bloqueada: a 2p esvazia a maior linha (B02) e o automatico segue pelo endereco livre (X09) — 200, nada de recusa nova', async () => {
    const m = await material({ lote: false });
    await entrar(m, A01.id, 3); await entrar(m, B02.id, 5); await entrar(m, C03.id, 4); await entrar(m, X09.id, 2);
    const r2 = await reqDireta([[m.id, 4]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 4, localizacao_origem_id: C03.id }]); // a guarda de outra requisicao em C03
    const { R, ids } = await reqDireta([[m.id, 9]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 5, localizacao_origem_id: B02.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await bloquearLoc(P01, 1);
    try {
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 9 }]));
      assert.deepStrictEqual(await livro(R, m), [[A01.codigo, null, 3], [B02.codigo, null, 5], [X09.codigo, null, 1]]);
    } finally { await desbloquearTudo(); }
  });

  await test('[RN-288.13] a origem de um irmao no mesmo par da parte (B02, L1) tira antes da 2p: o que sobra vai ao automatico e chega ao L1 so em X09 bloqueada (o resto do lote) — recusa antes de baixar (pela E2); X09 livre: 200', async () => {
    const montar = async () => {
      const m = await material();
      await entrar(m, A01.id, 3, 'L0'); await entrar(m, B02.id, 3, 'L1'); await entrar(m, X09.id, 3, 'L1');
      const { R, ids } = await reqDireta([[m.id, 5], [m.id, 1]]);
      const l1 = await loteId(m, 'L1');
      await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L0') }]);
      await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id, lote_id: l1 }]);
      await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: B02.id, lote_id: l1 }]);
      // uma peca some de (B02, L1) depois da separacao (o par fica com 2 para a origem do irmao, 1, e a parte, 2)
      await dbRun(db, 'UPDATE estoque_saldo_almoxarifado SET quantidade = quantidade - 1 WHERE material_id = ? AND localizacao_id = ? AND lote_id = ?',
        [m.id, B02.id, l1]);
      await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual - 1 WHERE id = ?', [m.id]);
      return { m, R, ids };
    };
    const linhas = (ids) => [{ item_id: ids[0], quantidade_atendida: 5 }, { item_id: ids[1], quantidade_atendida: 1 }];
    const a = await montar();
    await bloquearLoc(X09, 1);
    try {
      // a conferencia do lote com caixa guardada (E2, Etapa 274) ja recusa antes — a simulacao da 2p nao a troca
      const num = (await dbGet(db, 'SELECT numero FROM requisicoes_almoxarifado WHERE id = ?', [a.R])).numero;
      await recusa(a.R, a.m, linhas(a.ids), `${a.m.nome}: não é possível entregar 5 un — faltam 1 un em lote que pode sair. O resto do lote L1 está `
        + `separado na caixa de ${num} ou em prateleira bloqueada ou sem endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira `
        + 'livre, ou entregue 1 un a menos.');
    } finally { await desbloquearTudo(); }
    const b = await montar();
    await ok(entregar(b.R, linhas(b.ids)));
    assert.deepStrictEqual(await livro(b.R, b.m), [[A01.codigo, 'L0', 3], [B02.codigo, 'L1', 1], [B02.codigo, 'L1', 1], [null, 'L1', 1]]);
  });

  await test('[RN-288.14] o lote da parte (L1) bloqueado depois da separacao: a conferencia do lote impedido (Etapa 206) recusa primeiro, antes de baixar — a simulacao da 2p nao muda a frase', async () => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L0'); await entrar(m, B02.id, 2, 'L1'); await entrar(m, X09.id, 3, 'L9');
    const { R, ids } = await reqDireta([[m.id, 5]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L0') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id, lote_id: await loteId(m, 'L1') }]);
    await dbRun(db, "UPDATE lotes_almoxarifado SET status = 'BLOQUEADO' WHERE id = ?", [await loteId(m, 'L1')]);
    await bloquearLoc(X09, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 5 }], `${m.nome}: não é possível entregar 5 un — faltam 2 un em lote que pode `
        + 'sair. Em lote impedido: L1 (bloqueado, 2 un). Libere o lote (mude o status ou libere o vencimento) ou entregue 2 un a menos.');
    } finally { await desbloquearTudo(); }
  });

  // Etapa 365 (C571, B1806; RN-365.08): reescrito — o automatico de 6 tirava 3 de A01 bloqueada. Agora o numero e o do item todo no automatico
  // fora da bloqueada (3, de B02), 6 recusa antes de baixar e 3 passa.
  await test('[RN-288.15] (Fase 5, achado 2; reescrito na Etapa 365) a origem (A01) bloqueada depois: o detalhe mostra 3 (o L0 fora da bloqueada), o automatico de 6 recusa antes de baixar (antes passava, 3 de A01) e o de 3 passa', async () => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L0'); await entrar(m, B02.id, 3, 'L0');
    const { R, ids } = await reqDireta([[m.id, 6]]);
    const l0 = await loteId(m, 'L0');
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: l0 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B02.id, lote_id: l0 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await bloquearLoc(A01, 1);
    try {
      const it = await itemDoDetalhe(R, ids[0]);
      assert.strictEqual(Number(it.quantidade_entregavel), 3, `entregavel ${it.quantidade_entregavel} teto ${it.saldo_entregavel_lote}`);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 6, origem_automatica: true }], BLOQ(m, A01));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3, origem_automatica: true }]));
      assert.strictEqual((await livro(R, m)).reduce((s, x) => s + x[2], 0), 3);
      assert.strictEqual(Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id = ?', [m.id, A01.id])).q), 3, 'nada saiu de A01');
    } finally { await desbloquearTudo(); }
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
