/**
 * Etapa 370 — a guarda sem lote na conferencia da padrao bloqueada do material COM controle de lote (D (368) 2, B1812).
 *
 * O resto que os lotes nao cobrem vai sem lote: com guarda sem lote de outra caixa, pelas fatias por endereco da Etapa 207 quando a baixa de
 * sempre levaria a guarda; senao ao motor sem endereco, que confere a padrao. Ate a Etapa 369 a conferencia antes da baixa (B1812) ficava de
 * fora sempre que havia guarda sem lote — mesmo quando a baixa nao chegava a ela — e a recusa vinha com o "Sai de" ja baixado.
 *
 * Cobre: RN-370.01 a RN-370.09.
 * Plano: docs/superpowers/plans/2026-12-15-almoxarifado-etapa370-guarda-sem-lote-na-padrao.md
 * Executar: cd server && node tests/api/entregaGuardaSemLoteNaPadrao370.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 370', role: 'admin', is_superadmin: 1, email: 'a370@t.com' },
  ALMOX: { id: 37022, nome: 'Almox 370', role: 'user', email: 'x370@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 370: a guarda sem lote na conferencia da padrao bloqueada (D (368) 2) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM370', nome: 'Almox 370' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z370A-01'); const PB = await loc('Z370B-01'); const PC = await loc('Z370C-01');
  const PX = await loc('Z370X-01'); const PP = await loc('Z370P-01');

  // material com controle de lote (sem serie, sem saldo negativo), padrao PP (sem saldo nela)
  const material = async () => {
    const c = `E370-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID;
    return { id, nome: c };
  };
  const setLote = (m, v) => dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = ? WHERE id = ?', [v, m.id]);
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e370', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  // saldo antigo sem lote (entrou antes do controle de lote) e, depois, os lotes
  const montar = async (semLote, comLote = []) => {
    const m = await material();
    for (const [L, q] of semLote) await entrar(m, L.id, q); // eslint-disable-line no-await-in-loop
    await setLote(m, 1);
    for (const [L, q, lote] of comLote) await entrar(m, L.id, q, lote); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E370-${++seq}`])).lastID;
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
  // outra requisicao que guarda `q` sem lote em L (a guarda sem lote de outra caixa)
  const guardarSemLote = async (m, L, q) => {
    const r2 = await reqDireta([[m, q]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: q, localizacao_origem_id: L.id }]);
    const it = await dbGet(db, 'SELECT origem_separacao_id o, lote_separacao_id l FROM itens_requisicao_almoxarifado WHERE id = ?', [r2.ids[0]]);
    assert.deepStrictEqual([it.o, it.l], [L.id, null], 'premissa: a guarda de R2 e sem lote');
    return r2;
  };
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
  const comBloqueio = async (L, fn) => { await bloq(L, 1); try { await fn(); } finally { await bloq(L, 0); } };
  const BLOQ = (m, L = PP) => `${m.nome}: Localização ${L.codigo} está bloqueada`;

  // ── (a) o caso da revisao da 368: so saldo sem lote, B 1 (guardado por R2) e A 4; "Sai de" A 1 + automatico 1 ─────────────────────
  // O automatico nao tem lote: o resto (1) vai sem lote. Com a guarda em B, as fatias da 207 simulam o claim: a maior linha (A, 3 depois do
  // "Sai de") cobre sem levar guarda -> null -> o motor sem endereco confere a padrao (bloqueada). Antes: A 1 baixado e o 400.
  const montarA = async () => {
    const m = await montar([[PB, 1], [PA, 4]]);
    await guardarSemLote(m, PB, 1);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 1, localizacao_origem_id: PA.id },
      { item_id: ids[1], quantidade_atendida: 1 }] };
  };

  await test('[RN-370.01] so saldo sem lote com guarda sem lote de outra caixa: "Sai de" A 1 + automatico 1, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const x = await montarA();
    await comBloqueio(PP, async () => {
      await recusa(x.R, [x.m], x.payload, BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m), 'a previa herda');
    });
    await ok(entregar(x.R, x.payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(x.R)).map((l) => l[2]), [1, 1]);
    assert.deepStrictEqual((await livro(x.R))[0], [PA.codigo, null, 1]);
  });

  // ── (b) o item separado de X entregando menos que a caixa (a parte que fica e guarda sem lote) e outro item no automatico ────────────
  // X 2 e B 3 sem lote. Item 1 separado de X (2), entrega 1 da origem: a parte que fica (1) e guarda sem lote em X. Item 2 automatico 1: o
  // claim tira da maior (B 3) sem levar guarda -> null -> o motor sem endereco confere a padrao. Antes: X 1 baixado e o 400.
  const montarB = async () => {
    const m = await montar([[PX, 2], [PB, 3]]);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }] };
  };

  await test('[RN-370.02] o item separado de X entregando menos que a caixa + um automatico, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const x = await montarB();
    await comBloqueio(PP, async () => {
      await recusa(x.R, [x.m], x.payload, BLOQ(x.m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, x.R, x.payload), BLOQ(x.m), 'a previa herda');
    });
    await ok(entregar(x.R, x.payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(x.R))[0], [PX.codigo, null, 1]);
  });

  // ── (c) controle: a baixa CHEGA a guarda e as fatias cobrem -> sai por prateleira, sem conferir a padrao (200 antes e depois) ─────────
  // B 2 (os 2 guardados por R2), C 1. Automatico 1: o claim comecaria pela maior (B) e levaria a guarda -> as fatias tiram de C.
  await test('[RN-370.03] (controle) a baixa chegaria a guarda e o livre de outra prateleira cobre: sai por C com a padrao bloqueada (200)', async () => {
    const m = await montar([[PB, 2], [PC, 1]]);
    await guardarSemLote(m, PB, 2);
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 }];
    await comBloqueio(PP, async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PC.codigo, null, 1]]);
  });

  // ── (d) controle: o lote cobre o automatico — o resto sem lote nao existe (a guarda sem lote nao importa) ─────────────────────────
  await test('[RN-370.04] (controle) o lote cobre o automatico: com guarda sem lote e a padrao bloqueada, 200 pelo lote', async () => {
    const m = await montar([[PB, 1], [PC, 3]], [[PA, 1, 'L1']]);
    await guardarSemLote(m, PB, 1);
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await comBloqueio(PP, () => ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }])));
    assert.deepStrictEqual((await livro(R)).map((l) => [l[1], l[2]]), [['L1', 1]]);
  });

  // ── (e) lote com guarda (a fila seguida) + guarda sem lote: L1 A 2 (1 guardado por R3), B 1 sem lote guardado por R2, C 3 sem lote ─────
  // Automatico de 2: L1 cede o livre (1), o resto (1) vai sem lote; o claim tira da maior (C 3) sem levar guarda -> null -> a padrao.
  const montarE = async () => {
    const m = await montar([[PB, 1], [PC, 3]], [[PA, 2, 'L1']]);
    const L1 = await loteId(m, 'L1');
    await guardarSemLote(m, PB, 1);
    const r3 = await reqDireta([[m, 1]]);
    await separar(r3.R, [{ item_id: r3.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    return { m, L1 };
  };

  await test('[RN-370.05] lote com guarda + guarda sem lote: o automatico de 2 passa do livre do lote, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const { m } = await montarE();
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio(PP, async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    // controle: o automatico de 1 (o livre do lote cobre) passa com a padrao bloqueada
    await comBloqueio(PP, () => ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }])));
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1]]);
  });

  // ── (f) controle: o resto sem lote chega a guarda e as fatias cobrem (lote + guarda sem lote) -> 200 por prateleira ──────────────────
  // L1 A 1 (sem guarda), B 2 sem lote (os 2 guardados por R2), C 1 sem lote. Automatico de 2: L1 1 + o resto 1 -> o claim levaria a guarda
  // de B -> fatia em C.
  await test('[RN-370.06] (controle) lote + resto sem lote que chega a guarda e as fatias cobrem: 200 com a padrao bloqueada', async () => {
    const m = await montar([[PB, 2], [PC, 1]], [[PA, 1, 'L1']]);
    await guardarSemLote(m, PB, 2);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio(PP, async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual((await livro(R)).map((l) => [l[1], l[2]]), [['L1', 1], [null, 1]]);
    assert.deepStrictEqual((await livro(R))[1], [PC.codigo, null, 1]);
  });

  // ── (g) controle: o "Sai de" sem lote muda a ordem do claim. A 2 e B 2 (os 2 guardados por R2). "Sai de" A 1 + automatico 1: depois do
  // "Sai de", A fica com 1 e o claim comecaria por B (a maior) e levaria a guarda -> a fatia sai de A (livre 1). Lido sem descontar o "Sai
  // de", A 2 viria primeiro (desempate pelo id) sem levar guarda -> recusaria uma entrega que passa.
  await test('[RN-370.07] (controle) o "Sai de" sem lote desconta antes das fatias: A 2 + B 2 guardado, "Sai de" A 1 + automatico 1 -> 200 com a padrao bloqueada', async () => {
    const m = await montar([[PA, 2], [PB, 2]]);
    await guardarSemLote(m, PB, 2);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    const payload = [{ item_id: ids[0], quantidade_atendida: 1, localizacao_origem_id: PA.id }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio(PP, async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, null, 1], [PA.codigo, null, 1]]);
  });

  // ── (h) dois automaticos: o 1o leva o livre de C pela fatia, o 2o nao tem mais livre usavel -> null -> a padrao. B 2 (guardados), C 1,
  // X 1 (bloqueada na entrega: fora das fatias). ───────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-370.08] dois automaticos: o 1o sai de C pela fatia, o 2o ja nao tem livre fora da guarda, padrao bloqueada -> recusa ANTES de baixar', async () => {
    const m = await montar([[PB, 2], [PC, 1], [PX, 1]]);
    await guardarSemLote(m, PB, 2);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1 })));
    const payload = ids.map((id) => ({ item_id: id, quantidade_atendida: 1 }));
    await comBloqueio(PX, () => comBloqueio(PP, async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload.slice(0, 1)), null, 'controle: so o 1o passa');
    }));
    await comBloqueio(PX, () => ok(entregar(R, payload))); // controle: a padrao livre passa (o 2o sai sem endereco)
    assert.deepStrictEqual((await livro(R))[0], [PC.codigo, null, 1]);
  });

  // ── (i) Fase 5 (revisao, reproduzido): o que as outras prateleiras da caixa ('2p') tiram da linha sem lote conta antes das fatias. B 2 e
  // C 2 sem lote (C guardado por R2), L1 A 1. Item 1 separado de A — L1 1 e de B 1 (sem lote), entrega 2; item 2 automatico 1. A '2p' tira 1
  // de B; depois dela o claim comecaria por C (a maior) e levaria a guarda -> a fatia sai de B. Lido sem a '2p', B 2 viria primeiro (desempate
  // pelo id) sem levar guarda -> recusaria uma entrega que passa.
  await test('[RN-370.09] (controle) a outra prateleira sem lote da caixa conta antes das fatias: 200 com a padrao bloqueada', async () => {
    const m = await montar([[PB, 2], [PC, 2]], [[PA, 1, 'L1']]);
    const L1 = await loteId(m, 'L1');
    await guardarSemLote(m, PC, 2);
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio(PP, async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PB.codigo, null, 1], [PB.codigo, null, 1]]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
