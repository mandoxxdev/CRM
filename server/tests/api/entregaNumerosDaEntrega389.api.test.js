/**
 * Etapa 389 — a entrega e os numeros de "para entregar" em dois casos que ficavam de fora:
 *  (a) D (370) 1 — o material COM controle de lote cujo item foi separado de duas prateleiras SEM lote (a origem sem lote e outra prateleira
 *      da caixa) ficava fora de todas as conferencias antes da baixa: com a padrao bloqueada, a recusa vinha depois do primeiro item baixado.
 *  (b) D (371) 1 — o numero PROPRIO do item no automatico (sem origem), com saldo sem lote e a padrao bloqueada, prometia o que a entrega
 *      recusa (a Fila mostrava 0 e 1; a entrega nao aceita nada).
 *
 * Cobre: RN-389.01 a RN-389.05.
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa389-duas-prateleiras-e-fila-padrao.md
 * Executar: cd server && node tests/api/entregaNumerosDaEntrega389.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 389', role: 'admin', is_superadmin: 1, email: 'a389@t.com' },
  ALMOX: { id: 38922, nome: 'Almox 389', role: 'user', email: 'x389@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 389: duas prateleiras sem lote (D (370) 1) e o numero do automatico com a padrao bloqueada (D (371) 1) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM389', nome: 'Almox 389' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z389A-01'); const PB = await loc('Z389B-01'); const PX = await loc('Z389X-01'); const PP = await loc('Z389P-01');

  // material (sem serie, sem saldo negativo), padrao PP; `semLote` entra antes de ligar o controle de lote (se `comControle`)
  const montar = async (semLote, comLote = [], comControle = true) => {
    const c = `E389-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e389', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    if (comControle) await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E389-${++seq}`])).lastID;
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
      movs: Number((await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE material_id = ?', [m.id])).n),
    }))),
    itens: await dbAll(db, `SELECT COALESCE(quantidade_entregue, 0) e, quantidade_separada s, origem_separacao_id o,
      lote_separacao_id l, quantidade_origem_separacao qo FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id`, [R]),
    status: (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status,
  });
  const recusa = async (R, ms, linhas, esperado) => {
    const antes = await foto(R, ms);
    const r = await entregar(R, linhas);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, esperado);
    const depois = await foto(R, ms);
    assert.deepStrictEqual(depois.livro, antes.livro, 'nada baixado (livro da requisicao)');
    assert.deepStrictEqual(depois, antes, 'nada baixado (fisico, linhas, itens)');
  };
  const bloq = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const comBloqueio = async (Ls, fn) => {
    for (const L of Ls) await bloq(L, 1); // eslint-disable-line no-await-in-loop
    try { await fn(); } finally { for (const L of Ls) await bloq(L, 0); } // eslint-disable-line no-await-in-loop
  };
  const BLOQ = (m, L = PP) => `${m.nome}: Localização ${L.codigo} está bloqueada`;
  const numeros = async (R) => {
    const d = (await ok(como('ALMOX').get(`${API}/requisicoes/${R}`))).body.itens;
    const f = (await ok(como('ALMOX').get(`${API}/fila-separacao`))).body.find((x) => x.id === R);
    assert.ok(f, `requisicao ${R} na fila`);
    return { detalhe: d.map((i) => i.quantidade_entregavel), naOrdem: d.map((i) => i.saldo_entregavel_na_ordem), fila: f.itens.map((i) => i.entregavel) };
  };

  // ── (a) D (370) 1: o item separado de duas prateleiras sem lote num material com lote ─────────────────────────────────────────────
  // So saldo sem lote: A 4 e X 1. Item 1 separado de A 3 (origem) e de X 1 (outra prateleira da caixa), entrega 1 (sai da origem); item 2
  // separado sem origem, entrega 1 no automatico. A guarda que fica (A 2, X 1) e sem lote; o claim de sempre tiraria de A (3 depois do
  // item 1) sem levar guarda -> as fatias da 207 dao null -> o motor sem endereco confere a padrao (bloqueada).
  const montarDuas = async (comControle = true) => {
    const m = await montar([[PA, 4], [PX, 1]], [], comControle);
    const { R, ids } = await reqDireta([[m, 4], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const it = await dbGet(db, 'SELECT origem_separacao_id o, lote_separacao_id l FROM itens_requisicao_almoxarifado WHERE id = ?', [ids[0]]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id, quantidade FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    return { m, R, ids, it, partes, payload: [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }] };
  };

  await test('[RN-389.01] (D (370) 1) material com lote, item separado de A e X sem lote + um automatico, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const x = await montarDuas();
    assert.deepStrictEqual([x.it.o, x.it.l], [PA.id, null], 'premissa: a origem do item 1 e A sem lote');
    assert.deepStrictEqual(x.partes.map((p) => [p.localizacao_id, p.lote_id, Number(p.quantidade)]), [[PX.id, null, 1]], 'premissa: X sem lote na caixa');
    await comBloqueio([PP], async () => {
      await recusa(x.R, [x.m], x.payload, BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m), 'a previa herda');
    });
    await ok(entregar(x.R, x.payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(x.R))[0], [PA.codigo, null, 1]);
  });

  await test('[RN-389.02] (controle) o mesmo material SEM controle de lote ja recusava antes (a 278 com a \'2p\' simulada)', async () => {
    const x = await montarDuas(false);
    await comBloqueio([PP], () => recusa(x.R, [x.m], x.payload, BLOQ(x.m)));
  });

  // ── o lote so na prateleira bloqueada (283): o automatico do item 2 chega ao L1, que so esta em B (bloqueada) ───────────────────────
  // A 2 e X 1 sem lote, L1 1 em B. Item 1 separado de A 1 (origem) e X 1 (sem lote), entrega 1 da origem; item 2 automatico 1 -> o L1 so
  // em B. Antes: A 1 baixado e o 400 de B (a conferencia da 283 tambem deixava o material de fora).
  await test('[RN-389.03] o mesmo item de duas prateleiras sem lote + um automatico que chega ao lote so na bloqueada -> recusa ANTES de baixar', async () => {
    const m = await montar([[PA, 2], [PX, 1]], [[PB, 1, 'L1']]);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio([PB], async () => {
      await recusa(R, [m], payload, BLOQ(m, PB));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m, PB), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: B livre passa
    assert.deepStrictEqual(await livro(R), [[PA.codigo, null, 1], [null, 'L1', 1]]);
  });

  // ── controles: nada que passava passa a recusar ─────────────────────────────────────────────────────────────────────────────────
  // A 1 sem lote (origem) e X — L1 1 (outra prateleira da caixa); a caixa inteira (2) com a padrao bloqueada: A 1 pela origem, X L1 1 pela
  // '2p'; nada vai sem endereco.
  await test('[RN-389.04] (controle) origem sem lote + outra prateleira com lote, a caixa inteira com a padrao bloqueada -> 200', async () => {
    const m = await montar([[PA, 1]], [[PX, 1, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, null, 1], [PX.codigo, 'L1', 1]]);
  });

  // A 2 e X 1 sem lote; item 1 separado de A 2 (origem) e X 1, a caixa inteira (3): A 2 pela origem, X 1 pela '2p' (simulada agora, sem lote);
  // nada vai sem endereco, a padrao bloqueada nao importa.
  await test('[RN-389.05] (controle) a caixa inteira das duas prateleiras sem lote sai por elas com a padrao bloqueada -> 200', async () => {
    const m = await montar([[PA, 2], [PX, 1]]);
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 3 }];
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, null, 2], [PX.codigo, null, 1]]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
