/**
 * Etapa 368 — a entrega recusa ANTES de baixar nos casos que as conferencias da padrao bloqueada (Etapas 277/278/293/325) e do lote so em
 * prateleira bloqueada (Etapa 283/288) ainda deixavam de fora (letra D: (278) 1, (288) 2, (325) 1, (326) 1).
 *
 * Cobre: RN-368.01 a RN-368.08.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa368-recusar-antes-de-baixar.md
 * Executar: cd server && node tests/api/entregaRecusaAntesDeBaixar368.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 368', role: 'admin', is_superadmin: 1, email: 'a368@t.com' },
  ALMOX: { id: 36822, nome: 'Almox 368', role: 'user', email: 'x368@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 368: a entrega recusa antes de baixar (D (278) 1, D (288) 2, D (325) 1, D (326) 1) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM368', nome: 'Almox 368' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z368A-01'); const PB = await loc('Z368B-01'); const PC = await loc('Z368C-01');
  const PX = await loc('Z368X-01'); const PP = await loc('Z368P-01');

  const material = async ({ lote = 1, negativo = 0, serie = 0 } = {}) => {
    const c = `E368-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, ?, ?, ?, ?)`, [c, c, lote, serie, negativo, PP.id])).lastID;
    return { id, nome: c };
  };
  const setLote = (m, v) => dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = ? WHERE id = ?', [v, m.id]);
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e368', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E368-${++seq}`])).lastID;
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
      series: await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]),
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
    assert.deepStrictEqual(depois, antes, 'nada baixado (fisico, linhas, series, itens)');
  };
  const bloq = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const comBloqueio = async (L, fn) => { await bloq(L, 1); try { await fn(); } finally { await bloq(L, 0); } };
  const BLOQ = (m, L = PP) => `${m.nome}: Localização ${L.codigo} está bloqueada`;

  // ── D (278) 1: material SEM controle de lote que tem linha com lote (o controle foi desligado depois da entrada) ─────────────
  // A: L1 2 (linha com lote); B: 3 sem lote. Dois itens de 1, separados no automatico. Item 1 "Sai de" A — L1 (ou so o lote L1), item 2
  // no automatico: sem guarda sem lote, o automatico vai ao motor sem endereco e o motor confere a padrao (bloqueada).
  const montar278 = async () => {
    const m = await material({ lote: 1 });
    await entrar(m, PA.id, 2, 'L1');
    await setLote(m, 0);
    await entrar(m, PB.id, 3);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    return { m, R, ids, L1: await loteId(m, 'L1') };
  };

  await test('[RN-368.01] (D (278) 1) material sem controle de lote, item 1 "Sai de" A — L1, item 2 no automatico, padrao bloqueada: recusa ANTES de baixar', async () => {
    const x = await montar278();
    const payload = [{ item_id: x.ids[0], quantidade_atendida: 1, localizacao_origem_id: PA.id, lote_id: x.L1 },
      { item_id: x.ids[1], quantidade_atendida: 1 }];
    await comBloqueio(PP, async () => {
      await recusa(x.R, [x.m], payload, BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, payload), BLOQ(x.m), 'a previa herda');
    });
    await ok(entregar(x.R, payload)); // controle: a padrao livre passa
    assert.deepStrictEqual(await livro(x.R), [[PA.codigo, 'L1', 1], [null, null, 1]]);
  });

  await test('[RN-368.02] (D (278) 1) o mesmo com so o lote L1 (sem prateleira) no item 1: recusa ANTES de baixar', async () => {
    const x = await montar278();
    const payload = [{ item_id: x.ids[0], quantidade_atendida: 1, lote_id: x.L1 }, { item_id: x.ids[1], quantidade_atendida: 1 }];
    await comBloqueio(PP, () => recusa(x.R, [x.m], payload, BLOQ(x.m)));
    await ok(entregar(x.R, payload));
  });

  await test('[RN-368.03] (controle) sem o item no automatico: o "Sai de" com lote sozinho passa com a padrao bloqueada', async () => {
    const x = await montar278();
    await comBloqueio(PP, () => ok(entregar(x.R, [{ item_id: x.ids[0], quantidade_atendida: 1, localizacao_origem_id: PA.id, lote_id: x.L1 }])));
    assert.deepStrictEqual(await livro(x.R), [[PA.codigo, 'L1', 1]]);
  });

  // ── D (288) 2: item separado de duas prateleiras ('2p') e outro item do mesmo material por so o lote ───────────────────────
  // Lote, sem saldo negativo. L1: A 1, B 1; L2: X 2 (X bloqueada depois). Item 1 de 3: 1 de (A, L1), 1 de (B, L1), 1 automatico.
  // Item 2 de 1: so o lote L1 na entrega. O so lote tira B (a unica livre de L1 depois da passada 0), a '2p' do item 1 nao acha nada e o
  // automatico (2) chega a L2, so na X bloqueada: antes recusava com A/L1 e B/L1 baixadas.
  const montar288 = async () => {
    const m = await material({ lote: 1 });
    await entrar(m, PA.id, 1, 'L1'); await entrar(m, PB.id, 1, 'L1'); await entrar(m, PX.id, 2, 'L2');
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 3], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }, { item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, ids, L1 };
  };

  await test('[RN-368.04] (D (288) 2) item de duas prateleiras + outro item por so o lote, o automatico chega ao lote so na bloqueada: recusa ANTES de baixar', async () => {
    const x = await montar288();
    const payload = [{ item_id: x.ids[0], quantidade_atendida: 3 }, { item_id: x.ids[1], quantidade_atendida: 1, lote_id: x.L1 }];
    await comBloqueio(PX, () => recusa(x.R, [x.m], payload, BLOQ(x.m, PX)));
  });

  await test('[RN-368.05] (controle) o mesmo com X livre passa; e sem o item do so lote, com X bloqueada, a parte das duas prateleiras sai', async () => {
    const x = await montar288();
    await ok(entregar(x.R, [{ item_id: x.ids[0], quantidade_atendida: 3 }, { item_id: x.ids[1], quantidade_atendida: 1, lote_id: x.L1 }]));
    const y = await montar288();
    await comBloqueio(PX, () => ok(entregar(y.R, [{ item_id: y.ids[0], quantidade_atendida: 2 }])));
    assert.deepStrictEqual(await livro(y.R), [[PA.codigo, 'L1', 1], [PB.codigo, 'L1', 1]]);
  });

  // ── D (325) 1: material com lote que aceita saldo negativo, padrao bloqueada, guarda num lote ──────────────────────────────
  // (a) o lote sem guarda com parte numa prateleira bloqueada: L1 (sem guarda) A 1 + X 1 (X bloqueada); L2 B 3, 1 guardado por R2.
  // R: item de 3: 1 de (B, L2) + 2 automatico. A fila poe L1 (sem guarda) primeiro: a fatia sem endereco -> a padrao recusa, depois de B/L2.
  const montar325a = async () => {
    const m = await material({ lote: 1, negativo: 1 });
    await entrar(m, PA.id, 1, 'L1'); await entrar(m, PX.id, 1, 'L1'); await entrar(m, PB.id, 3, 'L2');
    const L2 = await loteId(m, 'L2');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 3 }] };
  };

  await test('[RN-368.06] (D (325) 1 a) saldo negativo: o lote sem guarda com peca numa prateleira bloqueada vem primeiro na fila: recusa ANTES de baixar', async () => {
    const x = await montar325a();
    await bloq(PX, 1);
    try {
      await comBloqueio(PP, async () => {
        await recusa(x.R, [x.m], x.payload, BLOQ(x.m));
        assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m), 'a previa herda');
      });
    } finally { await bloq(PX, 0); }
  });

  // (b) o lote sem guarda que os automaticos anteriores nao esvaziam: L1 (guarda de R2) A 2, 1 guardado (livre 1); L2 (sem guarda) B 1;
  // L3 (guarda de R2) C 5, 1 guardado. Dois itens de 1 no automatico: o 1o sai de A/L1 por prateleira, o 2o chega a L2 (sem endereco) ->
  // a padrao recusa, com o 1o baixado. A regra da soma (2 <= 1 + 4) e a da fila (L2 "talvez esvaziado pelo 1o") nao afirmavam.
  const montar325b = async () => {
    const m = await material({ lote: 1, negativo: 1 });
    await entrar(m, PA.id, 2, 'L1'); await entrar(m, PB.id, 1, 'L2'); await entrar(m, PC.id, 5, 'L3');
    const r2 = await reqDireta([[m, 1], [m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: await loteId(m, 'L1') },
      { item_id: r2.ids[1], quantidade_separada: 1, localizacao_origem_id: PC.id, lote_id: await loteId(m, 'L3') }]);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    return { m, R, ids, payload: ids.map((id) => ({ item_id: id, quantidade_atendida: 1 })) };
  };

  await test('[RN-368.07] (D (325) 1 b) saldo negativo: o 2o automatico chega ao lote sem guarda que o 1o nao esvaziou: recusa ANTES de baixar', async () => {
    const x = await montar325b();
    await comBloqueio(PP, async () => {
      await recusa(x.R, [x.m], x.payload, BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload.slice(0, 1)), null, 'controle: so o 1o automatico passa');
    });
  });

  await test('[RN-368.08] (controles) PP livre passa nos dois; so o 1o automatico (cabe em A/L1) passa com PP bloqueada', async () => {
    const a = await montar325a();
    await ok(entregar(a.R, a.payload));
    const b = await montar325b();
    await ok(entregar(b.R, b.payload));
    const c = await montar325b();
    await comBloqueio(PP, () => ok(entregar(c.R, c.payload.slice(0, 1))));
    assert.deepStrictEqual(await livro(c.R), [[PA.codigo, 'L1', 1]]);
  });

  await test('[RN-368.09] (controles da fila seguida) o lote com guarda cobre os dois automaticos, ou o lote sem guarda vem depois: 200 com PP bloqueada', async () => {
    // (a) o .07 com A 3 (2 livres): os dois automaticos saem de A/L1 por prateleira, L2 nao e alcancado
    const m = await material({ lote: 1, negativo: 1 });
    await entrar(m, PA.id, 3, 'L1'); await entrar(m, PB.id, 1, 'L2'); await entrar(m, PC.id, 5, 'L3');
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: await loteId(m, 'L1') }]);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    await comBloqueio(PP, () => ok(entregar(R, ids.map((id) => ({ item_id: id, quantidade_atendida: 1 })))));
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PA.codigo, 'L1', 1]]);
    // (b) o .06 com L2 vencendo antes de L1 (validade; sem validade vem por ultimo): o automatico de 2 sai todo de B/L2 (B 4: 1 da parte,
    // 1 guardado por R2, 2 livres) -> 200, L1 (o lote sem guarda com peca na X bloqueada) nao e alcancado.
    const n = await material({ lote: 1, negativo: 1 });
    await entrar(n, PA.id, 1, 'L1'); await entrar(n, PX.id, 1, 'L1'); await entrar(n, PB.id, 4, 'L2');
    await dbRun(db, "UPDATE lotes_almoxarifado SET data_validade = '2030-12-31' WHERE material_id = ? AND codigo = 'L2'", [n.id]);
    const L2 = await loteId(n, 'L2');
    const q2 = await reqDireta([[n, 1]]);
    await separar(q2.R, [{ item_id: q2.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    const q = await reqDireta([[n, 3]]);
    await separar(q.R, [{ item_id: q.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    await separar(q.R, [{ item_id: q.ids[0], quantidade_separada: 2 }]);
    await bloq(PX, 1);
    try {
      await comBloqueio(PP, () => ok(entregar(q.R, [{ item_id: q.ids[0], quantidade_atendida: 3 }])));
    } finally { await bloq(PX, 0); }
    assert.deepStrictEqual(await livro(q.R), [[PB.codigo, 'L2', 1], [PB.codigo, 'L2', 2]]);
  });

  await test('[RN-368.11] (a parte da prateleira conta na fila) L2 vence antes, B 3 (1 da parte, 1 guardado por R2): o automatico de 2 tira 1 de B e chega a L1 -> recusa ANTES de baixar', async () => {
    const n = await material({ lote: 1, negativo: 1 });
    await entrar(n, PA.id, 1, 'L1'); await entrar(n, PX.id, 1, 'L1'); await entrar(n, PB.id, 3, 'L2');
    await dbRun(db, "UPDATE lotes_almoxarifado SET data_validade = '2030-12-31' WHERE material_id = ? AND codigo = 'L2'", [n.id]);
    const L2 = await loteId(n, 'L2');
    const q2 = await reqDireta([[n, 1]]);
    await separar(q2.R, [{ item_id: q2.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    const q = await reqDireta([[n, 3]]);
    await separar(q.R, [{ item_id: q.ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id, lote_id: L2 }]);
    await separar(q.R, [{ item_id: q.ids[0], quantidade_separada: 2 }]);
    await bloq(PX, 1);
    try {
      await comBloqueio(PP, () => recusa(q.R, [n], [{ item_id: q.ids[0], quantidade_atendida: 3 }], BLOQ(n)));
    } finally { await bloq(PX, 0); }
  });

  // ── D (326) 1: a serie de um lote que o item de cima esvazia pelo "Sai de" ou pela parte da separacao (medido pela rota) ──────────
  // Serie e lote: L1 com SA em A (livre) e SB em X; L2 com S1 em C. Dois itens de 1. O item 1 tira SA de A/L1 (escolhido na entrega, ou
  // a parte da separacao); o item 2 com SB sai pelo lote das series sem endereco -> so a X (bloqueada). A entrega ja recusava ANTES (a
  // conferencia do so lote, Etapa 289, desconta o par exato): o que faltava era so a janela (Etapa 369).
  await test('[RN-368.12] (D (326) 1, pela rota) o item de cima esvazia a parte livre do lote pelo "Sai de" ou pela separacao: recusa ANTES de baixar', async () => {
    for (const modo of ['saiDe', 'separacao']) {
      const m = await material({ lote: 1, serie: 1 });
      // eslint-disable-next-line no-await-in-loop
      await ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: 1, motivo: 'e368',
        localizacao_destino_id: PA.id, lote: 'L1', series: ['SA'] }), 201);
      await ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: 1, motivo: 'e368', // eslint-disable-line no-await-in-loop
        localizacao_destino_id: PX.id, lote: 'L1', series: ['SB'] }), 201);
      await ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: 1, motivo: 'e368', // eslint-disable-line no-await-in-loop
        localizacao_destino_id: PC.id, lote: 'L2', series: ['S1'] }), 201);
      const L1 = await loteId(m, 'L1'); // eslint-disable-line no-await-in-loop
      const sid = async (n) => (await dbGet(db, 'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, n])).id;
      const { R, ids } = await reqDireta([[m, 1], [m, 1]]); // eslint-disable-line no-await-in-loop
      await separar(R, [{ item_id: ids[0], quantidade_separada: 1, // eslint-disable-line no-await-in-loop
        ...(modo === 'separacao' ? { localizacao_origem_id: PA.id, lote_id: L1 } : {}) }]);
      await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]); // eslint-disable-line no-await-in-loop
      const payload = [{ item_id: ids[0], quantidade_atendida: 1, serie_ids: [await sid('SA')], // eslint-disable-line no-await-in-loop
        ...(modo === 'saiDe' ? { localizacao_origem_id: PA.id, lote_id: L1 } : {}) },
      { item_id: ids[1], quantidade_atendida: 1, serie_ids: [await sid('SB')] }]; // eslint-disable-line no-await-in-loop
      await comBloqueio(PX, () => recusa(R, [m], payload, BLOQ(m, PX))); // eslint-disable-line no-await-in-loop
      // controle: SB trocada por S1 (L2) passa
      payload[1].serie_ids = [await sid('S1')]; // eslint-disable-line no-await-in-loop
      await comBloqueio(PX, () => ok(entregar(R, payload))); // eslint-disable-line no-await-in-loop
    }
  });

  // ── D (277) 2 / D (278) 1: material COM controle de lote cuja parte automatica passa do que os lotes tem (saldo antigo sem lote) ─────
  // B 3 sem lote (entrou antes do controle de lote), A L1 2. O resto que os lotes nao cobrem vai sem lote e sem endereco -> a padrao.
  const montarResto = async ({ a = 2 } = {}) => {
    const m = await material({ lote: 0 });
    await entrar(m, PB.id, 3);
    await setLote(m, 1);
    await entrar(m, PA.id, a, 'L1');
    return { m, L1: await loteId(m, 'L1') };
  };

  await test('[RN-368.13] (D (277) 2) lote: "Sai de" A — L1 2 e um automatico de 2 que passa dos lotes, padrao bloqueada: recusa ANTES de baixar (antes: A/L1 2 baixadas)', async () => {
    const { m, L1 } = await montarResto();
    const { R, ids } = await reqDireta([[m, 2], [m, 2]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 2 })));
    const payload = [{ item_id: ids[0], quantidade_atendida: 2, localizacao_origem_id: PA.id, lote_id: L1 }, { item_id: ids[1], quantidade_atendida: 2 }];
    await comBloqueio(PP, async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa (o resto sai sem lote, como antes)
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 2], [null, null, 2]]);
  });

  await test('[RN-368.14] (D (277) 2) um item so: o automatico de 2 com L1 1 (antes: L1 1 baixado e a recusa no resto)', async () => {
    const { m } = await montarResto({ a: 1 });
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    await comBloqueio(PP, () => recusa(R, [m], [{ item_id: ids[0], quantidade_atendida: 2 }], BLOQ(m)));
    // controles: o automatico de 1 (o lote cobre) passa com a padrao bloqueada
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1 }]);
    await comBloqueio(PP, () => ok(entregar(r2.R, [{ item_id: r2.ids[0], quantidade_atendida: 1 }])));
    assert.deepStrictEqual(await livro(r2.R), [[null, 'L1', 1]]);
  });

  await test('[RN-368.15] (D (277) 2, lote com guarda) a fila seguida: L1 em A 3 com 1 guardado por R2, dois automaticos de 1 e de 2 -> o 2o passa dos lotes: recusa ANTES', async () => {
    const { m, L1 } = await montarResto({ a: 3 });
    const r2 = await reqDireta([[m, 1]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    const { R, ids } = await reqDireta([[m, 1], [m, 2]]);
    await separar(R, ids.map((id, i) => ({ item_id: id, quantidade_separada: i + 1 })));
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 2 }];
    await comBloqueio(PP, () => recusa(R, [m], payload, BLOQ(m)));
    // controle: so o 1o e 1 do 2o (cabem nos 2 livres de A/L1) -> 200 por prateleira
    await comBloqueio(PP, () => ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }])));
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PA.codigo, 'L1', 1]]);
  });

  await test('[RN-368.10] (controle da \'2p\' com so o lote) L1 com mais uma prateleira livre: o automatico nao chega a L2 -> 200 com X bloqueada', async () => {
    const x = await montar288();
    await entrar(x.m, PC.id, 2, 'L1');
    await comBloqueio(PX, () => ok(entregar(x.R, [{ item_id: x.ids[0], quantidade_atendida: 3 },
      { item_id: x.ids[1], quantidade_atendida: 1, lote_id: x.L1 }])));
    const saiu = (await livro(x.R)).reduce((s, l) => s + l[2], 0);
    assert.strictEqual(saiu, 4);
    assert.ok((await livro(x.R)).every((l) => l[1] === 'L1'), 'tudo de L1');
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
