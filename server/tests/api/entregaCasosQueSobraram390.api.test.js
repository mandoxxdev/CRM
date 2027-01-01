/**
 * Etapa 390 — dois casos que sobraram da 389 na entrega e nos numeros de "para entregar":
 *  (a) D (389) 1 — a entrega que TIRAVA pecas antes de recusar: material com lote, guarda num lote (a fila seguida da B1812/370) e um item
 *      separado de outras prateleiras da caixa ('2p'). A conferencia da padrao bloqueada deixava o material de fora e a recusa vinha depois
 *      da primeira baixa.
 *  (b) D (389) 3 — o numero do item no automatico com guarda sem lote que conta e a padrao bloqueada.
 *
 * Cobre: RN-390.01 em diante.
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa390-casos-que-sobraram.md
 * Executar: cd server && node tests/api/entregaCasosQueSobraram390.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 390', role: 'admin', is_superadmin: 1, email: 'a390@t.com' },
  ALMOX: { id: 39022, nome: 'Almox 390', role: 'user', email: 'x390@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 390: a entrega que tirava antes de recusar (D (389) 1) e o numero com guarda sem lote (D (389) 3) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM390', nome: 'Almox 390' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z390A-01'); const PB = await loc('Z390B-01'); const PC = await loc('Z390C-01'); const PX = await loc('Z390X-01'); const PP = await loc('Z390P-01');

  // material (sem serie, sem saldo negativo), padrao PP; `semLote` entra antes de ligar o controle de lote (se `comControle`)
  const montar = async (semLote, comLote = [], comControle = true) => {
    const c = `E390-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e390', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    if (comControle) await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E390-${++seq}`])).lastID;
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

  // ── (a) D (389) 1: guarda num lote (a fila seguida) + um item de outras prateleiras ('2p'), a padrao bloqueada ─────────────────────
  // C 2 sem lote (1 guardado por outra requisicao), L1 2 em A. Item 1 separado de A — L1 2 (origem) e de C 1 sem lote (outra prateleira),
  // entrega 1 da origem; item 2 separado sem origem, entrega 1. O L1 que sobra (1) e a guarda que fica do item 1; o sem lote de C esta todo
  // guardado -> o automatico do item 2 vai ao motor sem endereco, que confere a padrao. Antes: A — L1 1 baixado e o 400 da padrao.
  await test('[RN-390.01] (D (389) 1) origem num lote + outra prateleira sem lote + guarda sem lote de outra requisicao, padrao bloqueada -> recusa ANTES', async () => {
    const m = await montar([[PC, 3]], [[PA, 2, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PC.id }]);
    const { R, ids } = await reqDireta([[m, 4], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PC.id }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id, quantidade FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    assert.deepStrictEqual(partes.map((p) => [p.localizacao_id, p.lote_id, Number(p.quantidade)]), [[PC.id, null, 1]], 'premissa: C sem lote na caixa');
    const payload = [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(R))[0], [PA.codigo, 'L1', 1]);
  });

  // B 2 e P 1 sem lote, L2 2 em A (1 guardado por outra requisicao). Item de 6 separado de A — L2 1 (origem) e de P 1 sem lote (a propria
  // padrao, outra prateleira da caixa); entrega 2. P bloqueada: a '2p' nao tira de P, o L2 nao tem livre -> o resto vai sem lote ao motor
  // sem endereco, que confere a padrao. Antes: A — L2 1 baixado e o 400.
  await test('[RN-390.02] (D (389) 1) a outra prateleira sem lote e a propria padrao bloqueada, guarda num lote de outra requisicao -> recusa ANTES', async () => {
    const m = await montar([[PB, 2], [PP, 1]], [[PA, 2, 'L2']]);
    const L2 = await loteId(m, 'L2');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L2 }]);
    const { R, ids } = await reqDireta([[m, 6]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L2 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }];
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa, pelas duas prateleiras da caixa
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L2', 1], [PP.codigo, null, 1]]);
  });

  // A fila conta o que a '2p' tira de cada (lote, endereco). B 2 sem lote; L1 3 em A (1 guardado por outra requisicao), L2 1 em X. Item 1
  // separado de A — L1 1 (origem) e de X — L2 1 (outra prateleira); item 2 separado sem origem, 2. Entregando tudo: A — L1 1, X — L2 1 ('2p');
  // o item 2 acha L1 1 e o L2 ja vazio -> 1 sem lote ao motor sem endereco -> a padrao recusa. Sem descontar a '2p' do L2, a fila achava 2.
  const montarFila = async () => {
    const m = await montar([[PB, 2]], [[PA, 3, 'L1'], [PX, 1, 'L2']]);
    const L1 = await loteId(m, 'L1'); const L2 = await loteId(m, 'L2');
    const r0 = await reqDireta([[m, 1]]);
    await separar(r0.R, [{ item_id: r0.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    const { R, ids } = await reqDireta([[m, 2], [m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L2 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 2 }]);
    return { m, R, ids };
  };
  await test('[RN-390.03] (D (389) 1) a fila desconta o que a \'2p\' tira do lote dela: o item 2 passa do que sobra -> recusa ANTES', async () => {
    const { m, R, ids } = await montarFila();
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 2 }];
    await comBloqueio([PP], async () => {
      await recusa(R, [m], payload, BLOQ(m));
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), BLOQ(m), 'a previa herda');
    });
    await ok(entregar(R, payload)); // controle: a padrao livre passa
    assert.deepStrictEqual((await livro(R)).slice(0, 2), [[PA.codigo, 'L1', 1], [PX.codigo, 'L2', 1]]);
  });

  await test('[RN-390.04] (controle) o mesmo com o item 2 pedindo o que o L1 ainda cobre (1) -> 200 com a padrao bloqueada', async () => {
    const { R, ids } = await montarFila();
    const payload = [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1 }];
    await comBloqueio([PP], async () => {
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, payload), null, 'a previa nao recusa');
      await ok(entregar(R, payload));
    });
    assert.deepStrictEqual(await livro(R), [[PA.codigo, 'L1', 1], [PX.codigo, 'L2', 1], [PA.codigo, 'L1', 1]]);
  });

  // ── (b) D (389) 3: o numero do item no automatico com guarda sem lote que conta e a padrao bloqueada ───────────────────────────────
  // O item sozinho, sem origem: os lotes primeiro; o resto sem lote sai pelas fatias da 207 (por prateleira) so quando o claim de sempre levaria
  // a guarda e as prateleiras livres cobrem — senao vai ao motor sem endereco e a padrao (bloqueada) recusa. Antes, com guarda sem lote, o
  // numero era o disponivel.
  const guardar = async (m, L, q) => {
    const g = await reqDireta([[m, q]]);
    await separar(g.R, [{ item_id: g.ids[0], quantidade_separada: q, localizacao_origem_id: L.id }]);
  };
  const itemSozinho = async (m, q) => {
    const { R, ids } = await reqDireta([[m, q]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: q }]);
    return { R, id: ids[0], linha: (n) => [{ item_id: ids[0], quantidade_atendida: n }] };
  };

  // L1 1 em A; B 3 sem lote (livre), C 1 guardado por outra requisicao. Item de 2: o L1 da 1; o resto (1) o claim tira de B (a maior, livre),
  // sem levar guarda -> uma baixa sem endereco -> a padrao recusa. O numero e 1 (antes 2).
  await test('[RN-390.05] (D (389) 3) o resto sem lote que o claim tira sem levar guarda vai a padrao: o numero e o que os lotes dao (1, antes 2)', async () => {
    const m = await montar([[PB, 3], [PC, 1]], [[PA, 1, 'L1']]);
    await guardar(m, PC, 1);
    const x = await itemSozinho(m, 2);
    await comBloqueio([PP], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(x.R, [m], x.linha(2), BLOQ(m));
      await ok(entregar(x.R, x.linha(1)));
    });
    assert.deepStrictEqual(await livro(x.R), [[null, 'L1', 1]]);
  });

  // L1 1 em A; B 2 sem lote todo guardado por outra requisicao, C 1 livre, X 1 livre numa prateleira bloqueada. Item de 3: o L1 da 1; o resto
  // (2) o claim tiraria de B (leva a guarda) -> as fatias da 207, mas as livres usaveis (C 1) nao cobrem 2 -> a padrao. Com resto 1 as fatias
  // cobrem (C). O numero e 2 (antes 3).
  await test('[RN-390.06] (D (389) 3) as prateleiras livres cobrem so parte do resto: o numero e os lotes + o que elas dao (2, antes 3)', async () => {
    const m = await montar([[PB, 2], [PC, 1], [PX, 1]], [[PA, 1, 'L1']]);
    await guardar(m, PB, 2);
    const x = await itemSozinho(m, 3);
    await comBloqueio([PP, PX], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[2], [2]], JSON.stringify(n));
      await recusa(x.R, [m], x.linha(3), BLOQ(m));
      await ok(entregar(x.R, x.linha(2)));
    });
    assert.deepStrictEqual(await livro(x.R), [[null, 'L1', 1], [PC.codigo, null, 1]]);
  });

  // L1 1 em A; B 3 sem lote com 1 guardado por outra requisicao, X 1 livre numa prateleira bloqueada. Item de 4: o resto da caixa (3) leva a
  // guarda, mas as livres usaveis (B 2) nao cobrem; o resto 2 o claim tira de B sem levar guarda -> a padrao. Nenhum resto passa: o numero e 1
  // (antes 4). A conta nao e monotona no resto — por isso os degraus.
  await test('[RN-390.07] (D (389) 3) nenhum resto passa (as livres nao cobrem o que leva guarda): o numero e so o dos lotes (1, antes 4)', async () => {
    const m = await montar([[PB, 3], [PX, 1]], [[PA, 1, 'L1']]);
    await guardar(m, PB, 1);
    const x = await itemSozinho(m, 4);
    await comBloqueio([PP, PX], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(x.R, [m], x.linha(2), BLOQ(m));
      await recusa(x.R, [m], x.linha(4), BLOQ(m));
      await ok(entregar(x.R, x.linha(1)));
    });
    const n = await numeros(x.R); // controle: a padrao e X livres
    assert.deepStrictEqual(n.detalhe, [3], `controle: ${JSON.stringify(n)}`);
  });

  // controle: L1 1 em A; B 2 sem lote guardado por outra requisicao, C 1 livre. Item de 2: o resto (1) leva a guarda e C cobre -> a caixa
  // inteira passa com a padrao bloqueada; o numero fica o de antes (2).
  await test('[RN-390.08] (controle) o resto leva a guarda e as livres cobrem: a caixa inteira (2) passa com a padrao bloqueada', async () => {
    const m = await montar([[PB, 2], [PC, 1]], [[PA, 1, 'L1']]);
    await guardar(m, PB, 2);
    const x = await itemSozinho(m, 2);
    await comBloqueio([PP], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[2], [2]], JSON.stringify(n));
      await ok(entregar(x.R, x.linha(2)));
    });
    assert.deepStrictEqual(await livro(x.R), [[null, 'L1', 1], [PC.codigo, null, 1]]);
  });

  // controle (medido na sonda): L1 1 e L2 1 em A; C 1 e P 1 sem lote. Item 1 de 1 sem origem; item 2 de 1 separado de P (a padrao, guarda sem
  // lote). P bloqueada: o item 1 sai inteiro pelos lotes — o numero dele fica o de antes, fora da divisao do teto do material. Devolvendo o
  // que os lotes dao, ele entrava na divisao com o teto da previa do item 2 (371) e a Fila caia a 1 e 0 com a entrega aceitando os dois.
  await test('[RN-390.09] (controle) o item que sai inteiro pelos lotes nao entra na divisao do teto: a Fila fica 1 e 1 e a entrega aceita os dois', async () => {
    const m = await montar([[PC, 1], [PP, 1]], [[PA, 1, 'L1'], [PA, 1, 'L2']]);
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1, localizacao_origem_id: PP.id }]);
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.fila, [1, 1], JSON.stringify(n));
      const juntos = [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 1, origem_automatica: true }];
      assert.strictEqual(await requisitionService.previaDaEntrega(db, R, juntos), null, 'a previa aceita os dois');
      await ok(entregar(R, juntos));
    });
    assert.strictEqual((await livro(R)).length, 2);
  });
  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
