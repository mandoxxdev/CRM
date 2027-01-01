/**
 * Etapa 394 — os numeros de "para entregar" da separacao que sobraram:
 *  (a) D (371) 2 — a fracao: a busca do maior que a entrega aceita andava nas casas decimais da caixa (ou do numero conferido) — caixa de
 *      1 kg em que a entrega aceita 0,5 mostrava 0. Agora anda nas casas das quantidades do material (saldo, caixas, partes, reservas).
 *  (b) D (366) 1 — o irmao que, na mesma entrega, escolhe OUTRO lugar no "Sai de": a conta das outras prateleiras dos irmaos no par (B1807)
 *      contava a parte dele inteira e recusava a mais; agora conta o que fica dele no par depois da entrega (B1947).
 *
 * Cobre: RN-394.01 em diante.
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa394-fracao-e-janela-do-irmao.md
 * Executar: cd server && node tests/api/entregaFracaoEJanelaDoIrmao394.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 394', role: 'admin', is_superadmin: 1, email: 'a394@t.com' },
  ALMOX: { id: 39422, nome: 'Almox 394', role: 'user', email: 'x394@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 394: a fracao e a janela do irmao ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM394', nome: 'Almox 394' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z394A-01'); const PB = await loc('Z394B-01'); const PC = await loc('Z394C-01'); const PX = await loc('Z394X-01'); const PP = await loc('Z394P-01');

  // material (sem serie, sem saldo negativo), padrao PP; `semLote` entra antes de ligar o controle de lote (se `comControle`)
  const montar = async (semLote, comLote = [], comControle = true) => {
    const c = `E394-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'kg', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e394', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    if (comControle) await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E394-${++seq}`])).lastID;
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
  const pelaJanela = (id, q) => ({ item_id: id, quantidade_atendida: q, origem_automatica: true });
  const guardar = async (m, L, q, lote) => {
    const g = await reqDireta([[m, q]]);
    await separar(g.R, [{ item_id: g.ids[0], quantidade_separada: q, localizacao_origem_id: L.id, ...(lote ? { lote_id: lote } : {}) }]);
  };

  // ── (a) D (371) 2: a fracao ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // O RN-371.01 pela metade, em kg: L1 1 em X (o item de 1 separado de X — L1), L1 0,5 em A guardado por outra requisicao, 0,5 sem lote em B.
  // X bloqueada: a entrega (como a janela manda, no automatico) aceita 0,5 — o sem lote. A busca andava nas casas da caixa (1 -> inteiros): 0.
  await test('[RN-394.01] (D (371) 2) caixa de 1 kg em que a entrega aceita 0,5: o detalhe e a Fila mostram 0,5 (antes 0); 0,75 recusa, 0,5 sai', async () => {
    const m = await montar([[PB, 0.5]], [[PX, 1, 'L1'], [PA, 0.5, 'L1']]);
    const L1 = await loteId(m, 'L1');
    await guardar(m, PA, 0.5, L1);
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await comBloqueio([PX], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[0.5], [0.5]], JSON.stringify(n));
      assert.notStrictEqual(await requisitionService.previaDaEntrega(db, R, [pelaJanela(ids[0], 0.75)]), null, 'o 0,75: recusado');
      await ok(entregar(R, [pelaJanela(ids[0], 0.5)]));
    });
    assert.deepStrictEqual(await livro(R), [[null, null, 0.5]], 'o sem lote (o motor escolhe a linha)');
  });

  // ── o mesmo na ordem (a conferencia dos irmaos pela previa, B1938): o RN-391.05 com o L2 1,5 em C ────────────────────────────────────
  // Dois itens de 1 sem origem; A 2 (1 guardado por outra requisicao) e C 3 sem lote; L2 1,5 em C; P bloqueada. Juntos a entrega aceita 1 e 0,5.
  await test('[RN-394.02] (D (371) 2) dois itens de 1 que juntos a entrega aceita 1 e 0,5: o detalhe na ordem e a Fila 1 e 0,5 (antes 1 e 0)', async () => {
    const m = await montar([[PA, 2], [PC, 3]], [[PC, 1.5, 'L2']]);
    await guardar(m, PA, 1);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const linha = (a, b) => [[ids[0], a], [ids[1], b]].filter((x) => x[1] > 0).map(([id, q]) => ({ item_id: id, quantidade_atendida: q }));
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.naOrdem, n.fila], [[1, 0.5], [1, 0.5]], JSON.stringify(n));
      assert.notStrictEqual(await requisitionService.previaDaEntrega(db, R, linha(1, 0.75)), null, 'o 1 e 0,75: recusado');
      await ok(entregar(R, linha(1, 0.5)));
    });
  });

  // controle: com a caixa inteira aceita, a busca nao roda e o numero e o de antes (1 kg)
  await test('[RN-394.03] (controle) a mesma caixa de 1 kg com o L1 1 em A livre: mostra 1 e o 1 sai', async () => {
    const m = await montar([[PB, 0.5]], [[PX, 1, 'L1'], [PA, 1, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await comBloqueio([PX], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await ok(entregar(R, [pelaJanela(ids[0], 1)]));
    });
  });


  // ── (b) D (366) 1: o irmao que, na mesma entrega, escolhe OUTRO lugar no "Sai de" ─────────────────────────────────────────────────────
  // Sem lote: A 3, B 3, C 5, padrao P 10. I1 de 8 separa 3 de A (a origem) e 2 de B (a outra prateleira); I2 de 3 no automatico. Quem tira da
  // caixa sem dizer de onde tira primeiro o que nao tem prateleira, depois as outras partes, por ultimo a origem (RN-196.08, RN-270.03): o I1 que
  // entrega 1 de C fica com 1 das 2 de B; o que entrega 2 ou mais de C, com 0. A conta dos irmaos no "Sai de" (B1807) contava as 2 inteiras.
  const irmaosEmB = async () => {
    const m = await montar([[PA, 3], [PB, 3], [PC, 5], [PP, 10]], [], false);
    const { R, ids } = await reqDireta([[m, 8], [m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PB.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    const saldoEm = async (L) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ?`, [m.id, L.id])).q);
    return { m, R, ids, saldoEm };
  };
  const saiDe = (id, q, L) => ({ item_id: id, quantidade_atendida: q, localizacao_origem_id: L.id });
  await test('[RN-394.04] (D (366) 1) o I1 entrega a caixa inteira de C e o I2 "Sai de" B 3 na mesma entrega: 200 (antes 400 — as 2 de B do I1 contavam)', async () => {
    const { R, ids, saldoEm } = await irmaosEmB();
    await ok(entregar(R, [saiDe(ids[0], 5, PC), saiDe(ids[1], 3, PB)]));
    assert.deepStrictEqual([await saldoEm(PA), await saldoEm(PB), await saldoEm(PC)], [3, 0, 0]);
  });
  await test('[RN-394.05] (D (366) 1) o I1 entrega 1 de C: fica com 1 de B — o I2 "Sai de" B 3 recusa antes de baixar, B 2 sai', async () => {
    const { m, R, ids, saldoEm } = await irmaosEmB();
    const r = await entregar(R, [saiDe(ids[0], 1, PC), saiDe(ids[1], 3, PB)]);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    console.log(`      literal: ${r.body.error}`);
    assert.deepStrictEqual(await livro(R), [], 'nada baixado');
    await ok(entregar(R, [saiDe(ids[0], 1, PC), saiDe(ids[1], 2, PB)]));
    assert.deepStrictEqual([await saldoEm(PB), await saldoEm(PC)], [1, 4]);
    // a parte que ficou e mesmo do I1: ele a entrega de B (o automatico, a '2p')
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 4 }]));
    assert.deepStrictEqual([await saldoEm(PA), await saldoEm(PB)], [0, 0], `livro ${JSON.stringify(await livro(R))} ${m.nome}`);
  });
  // a 1a outra prateleira do I1 e C, a 2a e B: o "Sai de" C (outra prateleira DELE) consome a parte de D primeiro (Etapa 270, Fase 5,
  // achado 1) — as 2 de B continuam dele. Encolher pela regra do "sem prateleira -> da ultima" levaria B e a guarda ficaria acima do saldo.
  await test('[RN-394.05b] (D (366) 1) o I1 entrega 1 de C, a outra prateleira DELE: as 2 de B ficam — o I2 "Sai de" B 2 recusa, B 1 sai; B fica com as 2 do I1', async () => {
    const m = await montar([[PA, 3], [PB, 3], [PC, 1], [PP, 10]], [], false);
    const { R, ids } = await reqDireta([[m, 8], [m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: PA.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PC.id }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PB.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    const saldoEm = async (L) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND localizacao_id = ?`, [m.id, L.id])).q);
    const r = await entregar(R, [saiDe(ids[0], 1, PC), saiDe(ids[1], 2, PB)]);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.deepStrictEqual(await livro(R), [], 'nada baixado');
    await ok(entregar(R, [saiDe(ids[0], 1, PC), saiDe(ids[1], 1, PB)]));
    assert.deepStrictEqual([await saldoEm(PB), await saldoEm(PC)], [2, 0]);
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 5 }])); // o I1 leva as 2 de B (a '2p') e as 3 de A
    assert.deepStrictEqual([await saldoEm(PA), await saldoEm(PB)], [0, 0]);
  });
  await test('[RN-394.06] (controle) o I1 entrega 2 de A (a propria origem): as 2 de B continuam dele — o I2 "Sai de" B 3 recusa, B 1 sai', async () => {
    const { R, ids, saldoEm } = await irmaosEmB();
    const r = await entregar(R, [saiDe(ids[0], 2, PA), saiDe(ids[1], 3, PB)]);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.deepStrictEqual(await livro(R), [], 'nada baixado');
    await ok(entregar(R, [saiDe(ids[0], 2, PA), saiDe(ids[1], 1, PB)]));
    assert.deepStrictEqual([await saldoEm(PA), await saldoEm(PB)], [1, 2]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
