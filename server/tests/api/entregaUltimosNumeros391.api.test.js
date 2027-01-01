/**
 * Etapa 391 — os ultimos numeros de "para entregar" da separacao:
 *  (a) D (389) 2 — o teto do item com origem SEM lote e outras prateleiras da caixa ('2p') num material com lote: era null (o numero de
 *      antes, o disponivel) e o detalhe e a Fila ofereciam o que a entrega recusava.
 *  (b) D (390) 2 — dois itens do mesmo material, cada um aceito sozinho, que juntos a entrega recusava.
 *
 * Cobre: RN-391.01 em diante.
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa391-ultimos-numeros.md
 * Executar: cd server && node tests/api/entregaUltimosNumeros391.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 391', role: 'admin', is_superadmin: 1, email: 'a391@t.com' },
  ALMOX: { id: 39122, nome: 'Almox 391', role: 'user', email: 'x391@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 391: a origem sem lote com outras prateleiras (D (389) 2) e dois itens do mesmo material (D (390) 2) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM391', nome: 'Almox 391' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z391A-01'); const PB = await loc('Z391B-01'); const PC = await loc('Z391C-01'); const PX = await loc('Z391X-01'); const PP = await loc('Z391P-01');

  // material (sem serie, sem saldo negativo), padrao PP; `semLote` entra antes de ligar o controle de lote (se `comControle`)
  const montar = async (semLote, comLote = [], comControle = true) => {
    const c = `E391-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e391', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    if (comControle) await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E391-${++seq}`])).lastID;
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


  // ── (a) D (389) 2: o teto do item com origem SEM lote e outras prateleiras da caixa ('2p'), num material com lote ─────────────────────
  // A 3 e P 3 sem lote; L2 3 so em B. Item de 3 separado de A 1 sem lote (origem) e de P 2 sem lote (outra prateleira). P e B bloqueadas: a
  // origem sai (A 1); a '2p' nao tira de P; o resto vai ao automatico e o unico lote (L2) esta so na B bloqueada. O numero e 1 (antes 3).
  await test('[RN-391.01] (D (389) 2) origem sem lote + outra prateleira bloqueada, o lote so na bloqueada: detalhe e Fila 1 (antes 3)', async () => {
    const m = await montar([[PA, 3], [PP, 3]], [[PB, 3, 'L2']]);
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PP.id }]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id, quantidade FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    assert.deepStrictEqual(partes.map((p) => [p.localizacao_id, p.lote_id, Number(p.quantidade)]), [[PP.id, null, 2]], 'premissa: P sem lote na caixa');
    const linha = (n) => [{ item_id: ids[0], quantidade_atendida: n }];
    await comBloqueio([PP, PB], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(R, [m], linha(2), BLOQ(m, PB));
      await ok(entregar(R, linha(1)));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, null, 1]]);
  });

  // A 2, B 3 e P 2 sem lote; L1 1 em A. Item de 3 separado de P 2 sem lote (origem: a propria padrao) e de A — L1 1 (outra prateleira). P
  // bloqueada: a janela manda o item no automatico (origem bloqueada) — o L1 da 1; o resto sem lote vai ao motor sem endereco e a padrao
  // recusa. O numero e 1 (antes 3).
  const montarPadrao = async () => {
    const m = await montar([[PA, 2], [PB, 3], [PP, 2]], [[PA, 1, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PP.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    return { m, R, linha: (n, auto = true) => [{ item_id: ids[0], quantidade_atendida: n, ...(auto ? { origem_automatica: true } : {}) }] };
  };
  await test('[RN-391.02] (D (389) 2) origem sem lote na padrao bloqueada + outra prateleira num lote: detalhe e Fila 1 (antes 3)', async () => {
    const { m, R, linha } = await montarPadrao();
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(R, [m], linha(2), BLOQ(m));
      await ok(entregar(R, linha(1)));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L1', 1]]);
  });

  await test('[RN-391.03] (controle) o mesmo com a padrao livre: o numero e a caixa (3) e a entrega tira a caixa inteira', async () => {
    const { R, linha } = await montarPadrao();
    const n = await numeros(R);
    assert.deepStrictEqual([n.detalhe, n.fila], [[3], [3]], JSON.stringify(n));
    await ok(entregar(R, linha(3, false)));
    assert.deepStrictEqual(await livro(R), [[PP.codigo, null, 2], [PA.codigo, 'L1', 1]]);
  });

  // controle (medido na sonda): B 3 e P 1 sem lote; L2 1 em X, todo guardado por outra requisicao. Item de 2 separado de P 1 (origem, a padrao)
  // e de B 1 (outra prateleira). P bloqueada: entregando 1 a guarda da origem fica (a troca e 0) e o resto sem lote sai por B pelas fatias da
  // 207. O numero e 1, nao 0: a conta do automatico (B1934) solta a guarda do item e dava 0, abaixo do que a entrega aceita (por isso a previa).
  await test('[RN-391.04] (controle) a guarda da propria origem que fica muda o caminho: o numero e 1 (a conta dava 0) e a entrega tira de B', async () => {
    const m = await montar([[PB, 3], [PP, 1]], [[PX, 1, 'L2']]);
    const L2 = await loteId(m, 'L2');
    const g = await reqDireta([[m, 1]]);
    await separar(g.R, [{ item_id: g.ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L2 }]);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PB.id }]);
    const linha = (n) => [{ item_id: ids[0], quantidade_atendida: n, origem_automatica: true }];
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(R, [m], linha(2), BLOQ(m));
      await ok(entregar(R, linha(1)));
    });
    assert.deepStrictEqual(await livro(R), [[PB.codigo, null, 1]]);
  });

  // ── (b) D (390) 2: dois itens do mesmo material, cada um aceito sozinho, que juntos a entrega recusava ───────────────────────────────
  // A 2 e C 3 sem lote (1 de A guardado por outra requisicao); L2 1 em C. Dois itens de 1 sem origem, P bloqueada. Sozinho, cada um sai pelo
  // L2. Juntos, o segundo acha os lotes vazios e o resto sem lote vai ao motor sem endereco (o claim tira de C sem levar a guarda) -> a padrao
  // recusa. A Fila mostrava 1 e 1.
  const guardarSemLote = async (m, L, q) => {
    const g = await reqDireta([[m, q]]);
    await separar(g.R, [{ item_id: g.ids[0], quantidade_separada: q, localizacao_origem_id: L.id }]);
  };
  const montarDois = async (l2 = 1) => {
    const m = await montar([[PA, 2], [PC, 3]], [[PC, l2, 'L2']]);
    await guardarSemLote(m, PA, 1);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, ids, linha: (a, b) => [[ids[0], a], [ids[1], b]].filter((x) => x[1] > 0).map(([id, q]) => ({ item_id: id, quantidade_atendida: q })) };
  };
  await test('[RN-391.05] (D (390) 2) dois itens aceitos sozinhos que a padrao bloqueada recusa juntos: a Fila e o detalhe na ordem 1 e 0 (antes 1 e 1)', async () => {
    const { m, R, linha } = await montarDois();
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.naOrdem, n.fila], [[1, 1], [1, 0], [1, 0]], JSON.stringify(n));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, linha(0, 1)), null, 'premissa: o item 2 sozinho passa');
      await recusa(R, [m], linha(1, 1), BLOQ(m));
      await ok(entregar(R, linha(1, 0)));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L2', 1]]);
  });

  await test('[RN-391.06] (controle) o mesmo com a padrao livre: a Fila fica 1 e 1 e a entrega aceita os dois', async () => {
    const { R, linha } = await montarDois();
    const n = await numeros(R);
    assert.deepStrictEqual([n.naOrdem, n.fila], [[undefined, undefined], [1, 1]], `a padrao livre: o campo nao vem (como antes) ${JSON.stringify(n)}`);
    await ok(entregar(R, linha(1, 1)));
    assert.strictEqual((await livro(R)).length, 2);
  });

  await test('[RN-391.07] (controle) os lotes cobrem os dois (L2 2): com a padrao bloqueada a Fila fica 1 e 1 e a entrega aceita os dois', async () => {
    const { R, linha } = await montarDois(2);
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.naOrdem, n.fila], [[1, 1], [1, 1]], JSON.stringify(n));
      await ok(entregar(R, linha(1, 1)));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L2', 1], [null, 'L2', 1]]);
  });

  // L1 2 em X; P 3 sem lote (1 guardado por outra requisicao). Item 1 de 1 separado de P (a padrao), item 2 de 2 sem origem. P bloqueada: o
  // item 1 vai no automatico (a janela) e tira 1 do L1; o item 2 acha 1. A Fila mostrava 1 e 2 (cada um sozinho passa) e juntos a entrega
  // recusava.
  await test('[RN-391.08] (D (390) 2) a origem na padrao bloqueada e o irmao no automatico: a Fila 1 e 1 (antes 1 e 2), e 1 + 2 recusa antes', async () => {
    const m = await montar([[PP, 3]], [[PX, 2, 'L1']]);
    await guardarSemLote(m, PP, 1);
    const { R, ids } = await reqDireta([[m, 1], [m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 2 }]);
    const linha = (a, b) => [{ item_id: ids[0], quantidade_atendida: a, origem_automatica: true }, { item_id: ids[1], quantidade_atendida: b }];
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.fila, [1, 1], JSON.stringify(n));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, [linha(0, 2)[1]]), null, 'premissa: o item 2 sozinho passa com 2');
      await recusa(R, [m], linha(1, 2), BLOQ(m));
      await ok(entregar(R, linha(1, 1)));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L1', 1], [null, 'L1', 1]]);
  });
  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
