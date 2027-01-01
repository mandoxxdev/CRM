/**
 * Etapa 395 — os casos que sobraram da separacao (itens 10 a 13 da estimativa de 01/01/2027):
 *  (a) D (390) 1 — o material que ACEITA SALDO NEGATIVO, com lote e guarda num lote, e um item separado de outras prateleiras da caixa
 *      ('2p'): a fila seguida da 368 deixava o material de fora e a recusa da padrao bloqueada vinha depois da primeira baixa.
 *  (b) D (368) 3 — o mesmo material com guarda SEM lote que conta: fora de toda conferencia (recusa depois de baixar).
 *  (c) D (368) 1 e D (370) 2 — o "so o lote" (lote escolhido sem endereco) na fila seguida: o material saia da conta.
 *  (d) D (371) 3 — o custo das previas: a mesma previa repetida numa leitura (Fila, detalhe) responde uma vez.
 *  (e) D (288) 1 e D (391) 2 — dois itens do mesmo material, um de outras prateleiras: o numero "o que sai junto" com a padrao bloqueada.
 *
 * Cobre: RN-395.01 em diante.
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa395-saldo-negativo-fila-seguida-e-previas.md
 * Executar: cd server && node tests/api/entregaSaldoNegativoEFila395.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 395', role: 'admin', is_superadmin: 1, email: 'a395@t.com' },
  ALMOX: { id: 39522, nome: 'Almox 395', role: 'user', email: 'x395@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 395: o saldo negativo com outras prateleiras e guarda sem lote, a fila seguida, o custo das previas e o que sai junto ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM395', nome: 'Almox 395' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z395A-01'); const PB = await loc('Z395B-01'); const PC = await loc('Z395C-01'); const PX = await loc('Z395X-01'); const PP = await loc('Z395P-01');

  // material (sem serie; `negativo` liga o saldo negativo), padrao PP; `semLote` entra antes de ligar o controle de lote (se `comControle`)
  const montar = async (semLote, comLote = [], comControle = true, negativo = true) => {
    const c = `E395-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, ?, ?)`, [c, c, negativo ? 1 : 0, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e395', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    if (comControle) await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E395-${++seq}`])).lastID;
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

  // ── (a) D (390) 1: saldo negativo, guarda num lote, item de outras prateleiras ('2p'), a padrao bloqueada ─────────────────────────────
  // P 2 sem lote, L1 em A (1 guardado por outra requisicao). Item de 3 separado de A — L1 1 (origem) e de P 1 sem lote (outra prateleira da
  // caixa, a propria padrao); entrega 2. P bloqueada: a '2p' nao tira de P; o L1 nao tem livre -> o resto vai ao motor sem endereco, que no
  // saldo negativo confere a padrao. Antes: A — L1 1 baixado e o 400.
  const montarNeg2p = async (qL1) => {
    const m = await montar([[PP, 2]], [[PA, qL1, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id, quantidade FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    assert.deepStrictEqual(partes.map((p) => [p.localizacao_id, p.lote_id, Number(p.quantidade)]), [[PP.id, null, 1]], 'premissa: P sem lote na caixa');
    return { m, R, ids };
  };
  await test('[RN-395.01] (D (390) 1) saldo negativo + guarda num lote + outra prateleira, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const { m, R, ids } = await montarNeg2p(2);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa, pelas duas prateleiras da caixa
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PP.codigo, null, 1]]);
  });
  // Controle: L1 3 em A — sobra 1 livre do L1 em A depois da origem; o automatico sai por ali (com endereco) e a padrao nao e consultada.
  await test('[RN-395.02] (controle) o lote guardado cobre o automatico -> a entrega passa com a padrao bloqueada', async () => {
    const { m, R, ids } = await montarNeg2p(3);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa aceita');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PA.codigo, 'L1', 1]]);
    assert.ok(m.id);
  });
  // A fila conta o que a '2p' tira de cada (lote, endereco). L1 2 em A (1 guardado por outra requisicao), L2 1 em X, B 1 sem lote. Item 1
  // separado de X — L2 1 (origem) e de A — L1 1 (outra prateleira); item 2 separado sem origem, 1. Entregando tudo: X — L2 1, A — L1 1 ('2p');
  // o item 2 acha o L1 sem livre e o L2 vazio -> o resto vai ao motor sem endereco -> a padrao recusa. Sem descontar a '2p' do L1, a fila
  // achava 1 livre no L1 (por endereco) e deixava passar: a recusa vinha depois de X e A baixados.
  await test('[RN-395.03] (D (390) 1) a fila do saldo negativo desconta o que a \'2p\' tira do lote guardado -> recusa ANTES', async () => {
    const m = await montar([[PB, 1]], [[PA, 2, 'L1'], [PX, 1, 'L2']]);
    const L1 = await loteId(m, 'L1'); const L2 = await loteId(m, 'L2');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L2 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(R)).slice(0, 2), [[PX.codigo, 'L2', 1], [PA.codigo, 'L1', 1]]);
  });

  // ── (b) D (368) 3: saldo negativo com guarda SEM lote que conta, a padrao bloqueada ───────────────────────────────────────────────────
  // Material com lote, so saldo sem lote: X 2 (1 guardado por outra requisicao) e B `qB`. Item 1 separado de X 1 (origem), item 2 sem origem;
  // entrega 1 e 1. Depois da origem, X fica 1 (guardado) e B qB.
  const montarNegSemLote = async (qB, comLote = []) => {
    const m = await montar([[PX, 2], [PB, qB]], comLote);
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }] };
  };
  // B 2: o claim do automatico tira de B (a maior) sem levar a guarda de X -> sem fatias da 207 -> o motor sem endereco confere a padrao.
  await test('[RN-395.04] (D (368) 3) saldo negativo + guarda sem lote, o automatico vai ao motor sem endereco -> recusa ANTES', async () => {
    const { m, R, payload } = await montarNegSemLote(2);
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload));
    assert.deepStrictEqual(await livro(R), [[PX.codigo, null, 1], [null, null, 1]]);
  });
  // B 1: empate com X (1) -> o claim comecaria por X (o id menor) e levaria a guarda -> as fatias da 207 tiram de B, com endereco.
  await test('[RN-395.05] (controle) saldo negativo + guarda sem lote, as fatias da 207 cobrem -> a entrega passa com a padrao bloqueada', async () => {
    const { R, payload } = await montarNegSemLote(1);
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa aceita');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PX.codigo, null, 1], [PB.codigo, null, 1]]);
  });
  // O mesmo do .05 com L1 1 em A sem guarda: o automatico tira primeiro do L1 (FEFO), pelo lote sem endereco -> a padrao.
  await test('[RN-395.06] (D (368) 3) saldo negativo + guarda sem lote + lote sem guarda: a fatia pelo lote vai a padrao -> recusa ANTES', async () => {
    const { m, R, payload } = await montarNegSemLote(1, [[PA, 1, 'L1']]);
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload));
    assert.deepStrictEqual(await livro(R), [[PX.codigo, null, 1], [null, 'L1', 1]]);
  });
  // Com guarda num lote tambem (o ramo da 325): L1 2 em A com 1 guardado por outra requisicao; item 1 separado de A — L1 1 (origem), o L1 fica
  // sem livre; item 2 sem origem. X 1 sem lote guardado por outra requisicao e B `qB` (B 2: o claim tira de B sem levar a guarda;
  // B 1: empate, o claim comecaria por X e levaria a guarda -> as fatias da 207 tiram de B).
  const montarNegLinhas = async (qB) => {
    const m = await montar([[PX, 1], [PB, qB]], [[PA, 2, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const r0 = await reqDireta([[m, 1], [m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 },
      { item_id: r0.ids[1], quantidade_separada: 1, localizacao_origem_id: PX.id }]);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, payload: [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }] };
  };
  await test('[RN-395.07] (D (368) 3) saldo negativo + guarda num lote e sem lote, o resto vai ao motor sem endereco -> recusa ANTES', async () => {
    const { m, R, payload } = await montarNegLinhas(2);
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload));
    assert.deepStrictEqual((await livro(R))[0], [PA.codigo, 'L1', 1]);
  });
  await test('[RN-395.08] (controle) saldo negativo + guarda num lote e sem lote, as fatias da 207 cobrem -> passa com a padrao bloqueada', async () => {
    const { R, payload } = await montarNegLinhas(1);
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa aceita');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PB.codigo, null, 1]]);
  });

  // ── (c) D (368) 1 e D (370) 2: o "so o lote" na fila seguida (sem saldo negativo) ─────────────────────────────────────────────────────
  // A 2 e C 2 sem lote; L1 `qL1` em X (1 guardado por outra requisicao). Item 1 de 3 separado de A 2 (origem sem lote), entrega 1 escolhendo
  // so o lote L1 (sem endereco): sai de X pelas fatias do so lote (267) e a parte de A que fica (1) e guarda sem lote. Item 2 sem origem, 1.
  const montarSoLote = async (qL1, negativo = false) => {
    const m = await montar([[PA, 2], [PC, 2]], [[PX, qL1, 'L1']], true, negativo);
    const L1 = await loteId(m, 'L1');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    const { R, ids } = await reqDireta([[m, 3], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, payload: [{ item_id: ids[0], quantidade_atendida: 1, lote_id: L1 }, { item_id: ids[1], quantidade_atendida: 1 }] };
  };
  // L1 2: o so lote leva o livre do L1 -> o automatico vai ao resto sem lote; o claim tira de A sem levar a guarda -> o motor sem endereco
  // confere a padrao. Antes: X — L1 1 baixado e o 400.
  await test('[RN-395.09] (D (368) 1) o so lote com guarda num lote e sem lote, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const { m, R, payload } = await montarSoLote(2);
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload));
    assert.deepStrictEqual((await livro(R))[0], [PX.codigo, 'L1', 1]);
  });
  await test('[RN-395.10] (controle) o so lote deixa livre no L1 -> o automatico sai do L1 por X e a entrega passa com a padrao bloqueada', async () => {
    const { R, payload } = await montarSoLote(3);
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa aceita');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PX.codigo, 'L1', 1], [PX.codigo, 'L1', 1]]);
  });

  // O mesmo com saldo negativo: o so lote ja recusa antes pela padrao (a conferencia da 289, Fase 5 — no saldo negativo o motor confere a
  // padrao na saida pelo lote sem endereco), mesmo quando ele sairia pelas prateleiras do lote guardado (D (395) 2). Fica registrado aqui.
  await test('[RN-395.11] (saldo negativo) o so lote com a padrao bloqueada recusa antes de baixar, com ou sem livre no lote', async () => {
    for (const q of [2, 3]) {
      const { m, R, payload } = await montarSoLote(q, true); // eslint-disable-line no-await-in-loop
      await comBloqueio([PP], async () => { // eslint-disable-line no-await-in-loop
        await recusa(R, [m], payload, BLOQ(m));
        assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
      });
      await ok(entregar(R, payload)); // eslint-disable-line no-await-in-loop
      assert.deepStrictEqual((await livro(R))[0], [PX.codigo, 'L1', 1]); // eslint-disable-line no-await-in-loop
    }
  });

  // ── (d) D (371) 3: o custo das previas numa leitura ─────────────────────────────────────────────────────────────────────────────────────
  // O cenario do RN-391.05 (sem saldo negativo): A 2 e C 3 sem lote (1 de A guardado por outra requisicao), L2 1 em C, dois itens de 1 sem
  // origem, P bloqueada. A conferencia na ordem (287) pergunta [1, 1] (recusa), [1] (passa) e de novo [1, 1] — a mesma previa. Dentro da
  // leitura (GET da Fila e do detalhe) ela responde uma vez; os numeros sao os mesmos (1 e 0).
  const contarPrevias = async (R, fn) => {
    const orig = requisitionService.previaDaEntrega; const vistas = new Map();
    requisitionService.previaDaEntrega = async (d, rid, itens) => {
      if (Number(rid) === Number(R)) { const k = JSON.stringify(itens); vistas.set(k, (vistas.get(k) || 0) + 1); }
      return orig(d, rid, itens);
    };
    try { await fn(); } finally { requisitionService.previaDaEntrega = orig; }
    return vistas;
  };
  await test('[RN-395.12] (D (371) 3) a mesma previa numa leitura responde uma vez: Fila e detalhe sem pergunta repetida, os numeros iguais', async () => {
    const m = await montar([[PA, 2], [PC, 3]], [[PC, 1, 'L2']], true, false);
    const g = await reqDireta([[m, 1]]);
    await separar(g.R, [{ item_id: g.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id }]);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await comBloqueio([PP], async () => {
      const soFila = await contarPrevias(R, async () => { await ok(como('ALMOX').get(`${API}/fila-separacao`)); });
      assert.deepStrictEqual([...soFila].filter(([, v]) => v > 1), [], `pergunta repetida na Fila: ${JSON.stringify([...soFila])}`);
      const soDetalhe = await contarPrevias(R, async () => { await ok(como('ALMOX').get(`${API}/requisicoes/${R}`)); });
      assert.deepStrictEqual([...soDetalhe].filter(([, v]) => v > 1), [], `pergunta repetida no detalhe: ${JSON.stringify([...soDetalhe])}`);
      let n;
      const naFila = await contarPrevias(R, async () => { n = await numeros(R); });
      assert.deepStrictEqual(n.fila, [1, 0], JSON.stringify(n));
      assert.deepStrictEqual(n.naOrdem, [1, 0], JSON.stringify(n));
      assert.ok(naFila.size >= 2, `premissa: a leitura pergunta a entrega (${JSON.stringify([...naFila])})`);
      // o detalhe e a Fila sao duas leituras: cada pergunta aparece no maximo duas vezes (uma em cada), nunca mais
      assert.deepStrictEqual([...naFila].filter(([, v]) => v > 2), [], `pergunta repetida: ${JSON.stringify([...naFila])}`);
      // fora da leitura (a entrega, a previa avulsa) nao ha memo: a mesma pergunta duas vezes vai duas vezes a entrega
      const fora = await contarPrevias(R, async () => {
        await requisitionService.previaDaEntrega(db, R, [{ item_id: ids[0], quantidade_atendida: 1 }]);
        await requisitionService.previaDaEntrega(db, R, [{ item_id: ids[0], quantidade_atendida: 1 }]);
      });
      assert.deepStrictEqual([...fora.values()], [2]);
      await recusa(R, [m], [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
    });
  });

  // ── (e) D (288) 1 e D (391) 2: dois itens do mesmo material, um deles de duas prateleiras ('2p'), a padrao bloqueada ────────────────────
  // P 2 sem lote (a padrao), L2 `qL2` em X. Item 1 de 3 separado 2 sem origem; item 2 de 3 separado de P 1 (origem sem lote) e de X — L2 1
  // (outra prateleira). P bloqueada: a janela manda o item 2 no automatico (a origem bloqueada). Sozinho, cada um sai pelo L2 (2). Juntos, o
  // L2 acaba no item 1 e o resto do item 2 vai sem lote a P -> a padrao recusa. A Fila mostrava 2 e 2 e o detalhe nao tinha o numero "o que
  // sai junto".
  const montarDoisCom2p = async (qL2) => {
    const m = await montar([[PP, 2]], [[PX, qL2, 'L2']], true, false);
    const L2 = await loteId(m, 'L2');
    const { R, ids } = await reqDireta([[m, 3], [m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L2 }]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id, quantidade FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[1]]);
    assert.deepStrictEqual(partes.map((p) => [p.localizacao_id, Number(p.quantidade)]), [[PX.id, 1]], 'premissa: X — L2 na caixa do item 2');
    const linha = (a, b) => [[ids[0], a, false], [ids[1], b, true]].filter((x) => x[1] > 0)
      .map(([id, q, auto]) => ({ item_id: id, quantidade_atendida: q, ...(auto ? { origem_automatica: true } : {}) }));
    return { m, R, ids, linha };
  };
  await test('[RN-395.13] (D (288) 1) dois itens, um de duas prateleiras, padrao bloqueada: a Fila e o detalhe na ordem 2 e 0 (antes 2 e 2)', async () => {
    const { m, R, linha } = await montarDoisCom2p(2);
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.detalhe, [2, 2], `cada um sozinho: ${JSON.stringify(n)}`);
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, linha(2, 0)), null, 'o item 1 sozinho passa');
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, linha(0, 2)), null, 'o item 2 sozinho passa');
      assert.deepStrictEqual(n.fila, [2, 0], `Fila: ${JSON.stringify(n)}`);
      assert.deepStrictEqual(n.naOrdem, [2, 0], `o que sai junto: ${JSON.stringify(n)}`);
      await recusa(R, [m], linha(2, 2), BLOQ(m)); // os numeros de antes, juntos: recusa antes de baixar
      await recusa(R, [m], linha(2, 1), BLOQ(m)); // 1 a mais que a ordem tambem
      await ok(entregar(R, linha(2, 0)));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L2', 2]]); // o lote sem guarda sai pelo lote (o claim tira de X)
  });
  // Controle: L2 4 cobre os dois juntos -> a Fila fica 2 e 2 e os dois saem com a padrao bloqueada.
  await test('[RN-395.14] (controle) o lote cobre os dois juntos: a Fila e o detalhe 2 e 2, e a entrega dos dois passa', async () => {
    const { R, linha } = await montarDoisCom2p(4);
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.fila, [2, 2], JSON.stringify(n));
      assert.deepStrictEqual(n.naOrdem, [2, 2], JSON.stringify(n));
      await ok(entregar(R, linha(2, 2)));
    });
    assert.deepStrictEqual((await livro(R)).reduce((s, x) => s + x[2], 0), 4);
  });
  // Controle: a padrao livre — o material nao entra na conferencia (o campo nao vem), a Fila 2 e 2, os dois saem.
  await test('[RN-395.15] (controle) a padrao livre: o campo da ordem nao vem e a Fila fica 2 e 2', async () => {
    const { R, ids } = await montarDoisCom2p(2);
    const n = await numeros(R);
    assert.deepStrictEqual(n.fila, [2, 2], JSON.stringify(n));
    assert.deepStrictEqual(n.naOrdem, [undefined, undefined], JSON.stringify(n));
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 2 }]));
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
