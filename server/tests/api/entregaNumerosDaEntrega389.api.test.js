/**
 * Etapa 389 — a entrega e os numeros de "para entregar" em dois casos que ficavam de fora:
 *  (a) D (370) 1 — o material COM controle de lote cujo item foi separado de duas prateleiras SEM lote (a origem sem lote e outra prateleira
 *      da caixa) ficava fora de todas as conferencias antes da baixa: com a padrao bloqueada, a recusa vinha depois do primeiro item baixado.
 *  (b) D (371) 1 — o numero PROPRIO do item no automatico (sem origem), com saldo sem lote e a padrao bloqueada, prometia o que a entrega
 *      recusa (a Fila mostrava 0 e 1; a entrega nao aceita nada).
 *
 * Cobre: RN-389.01 a RN-389.09.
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
  const PA = await loc('Z389A-01'); const PB = await loc('Z389B-01'); const PC = await loc('Z389C-01'); const PX = await loc('Z389X-01'); const PP = await loc('Z389P-01');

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

  // ── (b) D (371) 1: o numero PROPRIO do item no automatico (sem origem) com saldo sem lote e a padrao bloqueada ─────────────────────
  // O automatico tira primeiro dos lotes; o que eles nao cobrem vai sem lote e, sem guarda sem lote que conte, ao motor sem endereco — que
  // confere a padrao. Com ela bloqueada, o numero do item e o que os lotes dao numa baixa (antes: null, o numero de antes).
  // O caso do RN-371.08: 1 sem lote na padrao P; L1 X 3; item 1 de 2 separado de X — L1, item 2 de 1 sem origem; X e P bloqueadas.
  await test('[RN-389.06] (D (371) 1) o item sem origem com saldo sem lote e a padrao bloqueada: Fila 0 e 0 (antes 0 e 1) e o detalhe 0', async () => {
    const m = await montar([[PP, 1]], [[PX, 3, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await comBloqueio([PX, PP], async () => {
      const n = await numeros(R);
      // o detalhe na ordem ja dizia 0 e 0; com os dois a 0 a simulacao nao roda e o campo nao vem (a tela usa o menor: 0)
      assert.ok(n.naOrdem.every((x) => x == null || x === 0), `na ordem: ${JSON.stringify(n)}`);
      assert.deepStrictEqual(n.fila, [0, 0], `a Fila: ${JSON.stringify(n)}`);
      assert.deepStrictEqual(n.detalhe, [0, 0], `o detalhe: ${JSON.stringify(n)}`);
      await recusa(R, [m], [{ item_id: ids[1], quantidade_atendida: 1 }], BLOQ(m));
    });
    const n = await numeros(R); // controle: a padrao e X livres
    assert.deepStrictEqual(n.fila, [2, 1], `controle: ${JSON.stringify(n)}`);
  });

  // L1 1 em A (livre) e 2 sem lote em B; item de 2 sem origem. A padrao bloqueada: o automatico leva o L1 (1) e o resto (1) vai ao motor sem
  // endereco -> recusa. O numero e 1 (antes 2); entregar 2 recusa antes de baixar, 1 sai pelo L1. Com a padrao livre: 2, e o 2 sai.
  await test('[RN-389.07] o item sozinho no automatico: L1 1 + 2 sem lote, padrao bloqueada -> detalhe e Fila 1 (antes 2); 2 recusa, 1 sai', async () => {
    const m = await montar([[PB, 2]], [[PA, 1, 'L1']]);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2 }]);
    assert.deepStrictEqual((await numeros(R)).fila, [2], 'controle: a padrao livre, 2');
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await recusa(R, [m], [{ item_id: ids[0], quantidade_atendida: 2 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
    });
    assert.deepStrictEqual(await livro(R), [[null, 'L1', 1]]);
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }])); // controle: a padrao livre, o resto sem lote sai
  });

  // controle: com guarda sem lote que conta (B 2, os 2 guardados por outra requisicao) o resto pode sair pelas fatias da 207 (por
  // prateleira, C 1) — o numero fica o de antes (1) e a entrega passa com a padrao bloqueada.
  await test('[RN-389.08] (controle) com guarda sem lote de outra requisicao o numero fica o de antes: 1, e o 1 sai por C com a padrao bloqueada', async () => {
    const m = await montar([[PB, 2], [PX, 1]]);
    const r2 = await reqDireta([[m, 2]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: PB.id }]);
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
    await comBloqueio([PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]], JSON.stringify(n));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
    });
    assert.deepStrictEqual(await livro(R), [[PX.codigo, null, 1]]);
  });

  // controle da 371 (RN-371.08) que a B1934 nao alcanca: B 4 sem lote com 2 separadas para outra requisicao, C 1 livre. O resto sem lote so sai
  // pelas prateleiras (as fatias da 207) quando passa de 2 (antes disso o claim nao leva a guarda e a padrao recusa) e ate 3 (o livre de B e C): o
  // item 1 da prateleira bloqueada (2, no automatico) fica 0; o item 2 de 3 sai inteiro e fica com o numero de antes (3). O item 1 a 0 continua
  // contando como irmao: o detalhe na ordem vem (0 e 3), conferido pela previa. (Com a B1934 o RN-371.08 deixou de provar essa linha: o item 2 ja
  // mostra 0 sozinho.) *(Ate a Etapa 390 o cenario era P 1 e C 1 guardado: o item 2 sozinho mostrava 1 e a entrega recusava — a D (389) 3. Desde a
  // B1936 ele mostra 0 sozinho e a linha ficava de novo sem prova; o cenario passou a um item 2 que a entrega aceita.)*
  await test('[RN-389.09] (controle) o irmao a 0 da prateleira bloqueada continua contando, com guarda sem lote: o detalhe na ordem 0 e 3', async () => {
    const m = await montar([[PB, 4], [PC, 1]], [[PX, 3, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const r2 = await reqDireta([[m, 2]]);
    await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: PB.id }]);
    const { R, ids } = await reqDireta([[m, 2], [m, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    await comBloqueio([PX, PP], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.detalhe, [0, 3], `premissa: o item 2 sozinho fica com o numero de antes: ${JSON.stringify(n)}`);
      assert.deepStrictEqual(n.naOrdem, [0, 3], `o detalhe na ordem (o que a janela pre-preenche): ${JSON.stringify(n)}`);
      await ok(entregar(R, [{ item_id: ids[1], quantidade_atendida: 3 }]));
    });
    assert.deepStrictEqual(await livro(R), [[PB.codigo, null, 2], [PC.codigo, null, 1]]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
