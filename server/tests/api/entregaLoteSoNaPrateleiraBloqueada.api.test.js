/**
 * Etapa 283 (D (275) 1, C565) — o entregavel do detalhe e da Fila e a conferencia da entrega com um lote que SO tem saldo em prateleira
 * bloqueada (sem guarda).
 *
 * Antes: o automatico poe esse lote no fim da fila (Etapa 239) e o motor o recusa ("Localizacao X esta bloqueada", RN-239.01); o resto sem
 * lote nunca e alcancado. O detalhe e a Fila nao descontavam esse lote (sem lote impedido nem guarda de outra caixa, o teto era null) e
 * ofereciam o que a porta recusava (S1: 1; S3: 2) — e, com outro lote livre cobrindo so parte, a porta recusava DEPOIS de baixar o lote livre
 * (S4: 400 com 2 baixadas, entregue 2). Agora o teto e a conferencia usam a mesma conta ("cabe antes da bloqueada") e a recusa vem antes.
 *
 * Cobre: RN-283.01 a .15 (.12 a .15: Fase 5).
 * Plano: docs/superpowers/plans/2026-11-30-almoxarifado-etapa283-entrega-de-lote-so-em-prateleira-bloqueada.md
 * Executar: cd server && node tests/api/entregaLoteSoNaPrateleiraBloqueada.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const valueApprovalService = require('../../services/almoxarifado/requisitionValueApprovalService');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 274', role: 'admin', is_superadmin: 1, email: 'a274@t.com' },
  S: { id: 27421, nome: 'Solic 274', role: 'user', email: 's274@t.com' },
  ALMOX: { id: 27422, nome: 'Almox 274', role: 'user', email: 'x274@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
const dia = (n) => diaLocal.somarDiasISO(diaLocal.hojeLocalISO(), n);
const tela = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

// Espioes (RN-206.10 b): a alcada de valor e a notificacao, pelo objeto do modulo — a entrega chama `valueApprovalService.verificarBloqueioLiberacao`.
const alcadas = [];
const verificarOriginal = valueApprovalService.verificarBloqueioLiberacao;
valueApprovalService.verificarBloqueioLiberacao = async (db, id) => { alcadas.push(Number(id)); return verificarOriginal(db, id); };
const notificados = [];
valueApprovalService.notificarAprovadoresValor = async (db, req) => { notificados.push(Number(req && req.id)); };

(async () => {
  console.log('\n=== Etapa 283: lote so em prateleira bloqueada - detalhe, Fila e entrega (D (275) 1, C565) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...USERS.ADMIN } });
  setUser({ ...USERS.ADMIN });
  app.use((req, res, next) => { const k = req.headers['x-teste-usuario']; setUser({ ...(USERS[k] || USERS.ADMIN) }); next(); });
  const stack = app._router.stack; const mw = stack.pop();
  const iJson = stack.findIndex((l) => l.name === 'jsonParser');
  assert.ok(iJson >= 0, 'premissa: jsonParser na pilha');
  stack.splice(iJson + 1, 0, mw);
  const como = (k) => ({
    get: (u) => request(app).get(u).set('x-teste-usuario', k).then((x) => x),
    post: (u, b = {}) => request(app).post(u).set('x-teste-usuario', k).send(b).then((x) => x),
    put: (u, b = {}) => request(app).put(u).set('x-teste-usuario', k).send(b).then((x) => x),
  });
  const ok = async (p, st = 200) => { const r = await p; assert.strictEqual(r.status, st, JSON.stringify(r.body)); return r; };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0');
  await cfg('liberacao_valor_ativo', '0');

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM274', nome: 'Almox 274' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z274A-01'); const B01 = await loc('Z274B-01'); const P01 = await loc('Z274P-01'); const C01 = await loc('Z274C-01');

  const material = async ({ lote = true, negativo = false } = {}) => {
    const c = `E274-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, ?, 0, ?, ?)`, [c, c, lote ? 1 : 0, negativo ? 1 : 0, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
    motivo: 'e273', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const validade = async (m, codigo, data) => dbRun(db, 'UPDATE lotes_almoxarifado SET data_validade = ? WHERE id = ?',
    [data, await loteId(m, codigo)]);
  const statusRota = async (m, codigo, st) => ok(como('ADMIN').put(`${API}/lotes/${await loteId(m, codigo)}/status`,
    { status: st, justificativa: 'teste 273' }));
  // requisicao gravada direto (APROVADO, sem reserva) — para varios itens do mesmo material
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E274-${++seq}`])).lastID;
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
  const retrato = async (m) => {
    const linhas = await dbAll(db, `SELECT l.codigo as loc, lt.codigo as lote, s.quantidade q FROM estoque_saldo_almoxarifado s
        LEFT JOIN localizacoes_almoxarifado l ON l.id = s.localizacao_id LEFT JOIN lotes_almoxarifado lt ON lt.id = s.lote_id
        WHERE s.material_id = ? ORDER BY l.codigo, lt.codigo`, [m.id]);
    const fis = await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id]);
    return { linhas: linhas.filter((x) => Math.abs(Number(x.q)) > 1e-9).map((x) => `${x.loc}/${x.lote || '-'}=${Number(x.q)}`), fisico: Number(fis.q) };
  };
  const livro = async (R, m) => (await dbAll(db, `SELECT mv.tipo, l.codigo as loc, lt.codigo as lote, mv.quantidade q
      FROM movimentacoes_almoxarifado mv LEFT JOIN localizacoes_almoxarifado l ON l.id = COALESCE(mv.localizacao_origem_id, mv.localizacao_destino_id)
      LEFT JOIN lotes_almoxarifado lt ON lt.id = mv.lote_id
      WHERE mv.requisicao_id = ? AND mv.material_id = ? AND mv.tipo IN ('SAIDA', 'ENTRADA') ORDER BY mv.id`, [R, m.id]))
    .map((x) => [x.tipo, x.loc || null, x.lote || null, Number(x.q)]);
  const negativas = async (m) => (await dbAll(db, 'SELECT quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ? AND quantidade < -1e-9',
    [m.id])).length;
  // "nada baixado": livro, retrato, entregue, status e substituicoes
  const foto = async (R, m) => ({
    livro: await livro(R, m),
    retrato: await retrato(m),
    entregue: (await dbAll(db, 'SELECT COALESCE(quantidade_entregue, 0) q FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id', [R]))
      .map((x) => Number(x.q)),
    status: (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status,
    subs: (await dbGet(db, 'SELECT COUNT(*) n FROM substituicoes_origem_requisicao WHERE requisicao_id = ?', [R])).n,
  });
  const recusa = async (R, m, linhas, esperado) => {
    const antes = await foto(R, m);
    const r = await entregar(R, linhas);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, esperado);
    const depois = await foto(R, m);
    assert.deepStrictEqual(depois, antes, 'nada baixado');
    assert.deepStrictEqual(depois.livro, [], 'livro vazio');
    return r;
  };
  // E2 (contrato congelado no plano)
  const E2 = (mat, n, f, lotes, reqs, nada) => `${mat}: não é possível entregar ${n} un — faltam ${f} un em lote que pode sair. O resto `
    + `${lotes.length > 1 ? 'dos lotes' : 'do lote'} ${lotes.join(', ')} está separado ${reqs.length > 1 ? 'nas caixas de' : 'na caixa de'} `
    + `${reqs.join(', ')} ou em prateleira bloqueada ou sem endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira `
    + `livre, ou ${nada ? 'nada sai deste material' : `entregue ${f} un a menos`}.`;
  const numero = async (R) => (await dbGet(db, 'SELECT numero FROM requisicoes_almoxarifado WHERE id = ?', [R])).numero;
  const bloquearLoc = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  // L1 3 em A01 (a R1 guarda as 3) e 1 em B01; R2 (q) separada sem origem
  const montar = async ({ q = 1, l2 = 0 } = {}) => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L1');
    await entrar(m, B01.id, 1, 'L1');
    if (l2) await entrar(m, P01.id, l2, 'L2');
    const l1 = await loteId(m, 'L1');
    const a = await reqDireta([[m.id, 3]]);
    await separar(a.R, [{ item_id: a.ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: l1 }]);
    const b = await reqDireta([[m.id, q]]);
    await separar(b.R, [{ item_id: b.ids[0], quantidade_separada: q }]);
    return { m, l1, R1: a.R, R2: b.R, item: b.ids[0], item1: a.ids[0], n1: await numero(a.R) };
  };
  const detalhe = async (R, itemId) => {
    const d = await ok(como('ALMOX').get(`${API}/requisicoes/${R}`));
    const it = (d.body.itens || []).find((x) => Number(x.id) === Number(itemId));
    assert.ok(it, `item ${itemId} no detalhe`);
    return [Number(it.quantidade_entregavel), Number(it.saldo_entregavel)];
  };
  const naFila = async (R, itemId) => {
    const r = await ok(como('ALMOX').get(`${API}/fila-separacao`));
    const f = (Array.isArray(r.body) ? r.body : []).find((l) => Number(l.id) === Number(R));
    assert.ok(f, `requisicao ${R} na Fila`);
    const l = (f.itens || []).find((x) => Number(x.item_id) === Number(itemId));
    assert.ok(l, `item ${itemId} na Fila`);
    return { entregavel: Number(l.entregavel), etapas: f.etapas || null };
  };

  // ---------------------------------------------------------------- RN-274.01
  // o cenario da RN-274.04: item 1 com 3 de (A01, L1), item 2 de 1 sem origem; a ultima peca do L1 em B01 (`b01`: 'bloqueada' | 'livre' |
  // 'semEndereco')
  const montarJuntos = async (b01 = 'bloqueada') => {
    const m = await material();
    await entrar(m, A01.id, 3, 'L1'); await entrar(m, B01.id, 1, 'L1');
    if (b01 === 'semEndereco') {
      await dbRun(db, 'UPDATE estoque_saldo_almoxarifado SET localizacao_id = NULL WHERE material_id = ? AND localizacao_id = ?', [m.id, B01.id]);
    }
    const l1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m.id, 3], [m.id, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id, lote_id: l1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    return { m, R, ids };
  };
  const juntos = (ids) => [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 1 }];
  const mostra = async (R, it) => [...(await detalhe(R, it)), (await naFila(R, it)).entregavel];
  const BLOQ = (m) => `${m.nome}: Localização Z274B-01 está bloqueada`;
  // L1 1 so em B01; `l2` em A01 (e `l2b01` em B01); `semLote` sem lote em A01; requisicao com `itens` no automatico
  const montarLotes = async ({ l2 = 0, l2b01 = 0, semLote = 0, itens = [3] } = {}) => {
    const m = await material();
    await entrar(m, B01.id, 1, 'L1');
    if (l2) await entrar(m, A01.id, l2, 'L2');
    if (l2b01) await entrar(m, B01.id, l2b01, 'L2');
    if (semLote) {
      await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?,?,NULL,?)', [m.id, A01.id, semLote]);
      await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + ? WHERE id = ?', [semLote, m.id]);
    }
    const { R, ids } = await reqDireta(itens.map((q) => [m.id, q]));
    for (let i = 0; i < ids.length; i++) {
      // eslint-disable-next-line no-await-in-loop
      await separar(R, [{ item_id: ids[i], quantidade_separada: itens[i] }]);
    }
    return { m, R, ids };
  };

  // ---------------------------------------------------------------- RN-283.01 (S1, o D (275) 1)
  await test('[RN-283.01] depois de entregar o item 1, o item 2 (so o L1 em B01 bloqueada) mostra 0 no detalhe e na Fila; a entrega recusa como antes, nada baixado', async () => {
    const { m, R, ids } = await montarJuntos();
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
      assert.deepStrictEqual(await mostra(R, ids[1]), [0, 0, 0]);
      const antes = await foto(R, m);
      const r = await entregar(R, [{ item_id: ids[1], quantidade_atendida: 1 }]);
      assert.deepStrictEqual([r.status, r.body.error], [400, BLOQ(m)]);
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
    } finally { await bloquearLoc(B01, 0); }
  });
  // ---------------------------------------------------------------- RN-283.05 (controle)
  await test('[RN-283.05] o mesmo com B01 livre: o item 2 mostra 1 e entrega (1 do L1)', async () => {
    const { m, R, ids } = await montarJuntos('livre');
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
    assert.deepStrictEqual(await mostra(R, ids[1]), [1, 1, 1]);
    await ok(entregar(R, [{ item_id: ids[1], quantidade_atendida: 1 }]));
    assert.deepStrictEqual(await livro(R, m), [['SAIDA', 'Z274A-01', 'L1', 3], ['SAIDA', null, 'L1', 1]]);
  });

  // ---------------------------------------------------------------- RN-283.02 (S4, C565)
  await test('[RN-283.02] L1 so em B01 bloqueada + L2 2 livre, requisicao de 3: mostra 2; entregar 3 recusa ANTES de baixar (antes: 2 baixadas); entregar 2 sai do L2', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2 });
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [2, 2, 2]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 2]]);
    } finally { await bloquearLoc(B01, 0); }
    assert.strictEqual(await negativas(m), 0);
  });

  // ---------------------------------------------------------------- RN-283.03 (S3)
  await test('[RN-283.03] L1 so em B01 bloqueada + 2 sem lote: o sem lote nao conta — mostra 0; a entrega de 2 recusa, nada baixado', async () => {
    const { m, R, ids } = await montarLotes({ semLote: 2, itens: [2] });
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [0, 0, 0]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2 }], BLOQ(m));
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-283.04 (S2, controle)
  // Etapa 365 (C571, B1806): reescrito — este cenario travava o C571 (entregava 3 do L2, 1 delas de B01 bloqueada). Agora o automatico tira
  // so as 2 do L2 em A01: mostra 2; entregar 3 recusa antes de baixar; 2 sai do L2.
  await test('[RN-283.04] (reescrito na Etapa 365) L2 2 em A01 + 1 em B01 bloqueada (comeca livre) e L1 so em B01: mostra 2; entregar 3 recusa antes de baixar (antes: 3 do L2, 1 de B01); 2 sai do L2', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2, l2b01: 1 });
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [2, 2, 2]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 2]]);
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-283.06 (integracao, dois itens)
  await test('[RN-283.06] dois itens (2 e 1) com o L2 2 livre: juntos recusam antes de baixar; so o primeiro entrega; o segundo passa a mostrar 0', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2, itens: [2, 1] });
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 2 }, { item_id: ids[1], quantidade_atendida: 1 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 2]]);
      assert.deepStrictEqual(await mostra(R, ids[1]), [0, 0, 0]);
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-283.07 (precedencia)
  await test('[RN-283.07] com um lote impedido (L0 bloqueado) a frase da 206 continua vindo primeiro, nada baixado', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2 });
    await entrar(m, A01.id, 1, 'L0');
    await statusRota(m, 'L0', 'BLOQUEADO');
    await bloquearLoc(B01, 1);
    try {
      const antes = await foto(R, m);
      const r = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]);
      assert.strictEqual(r.status, 400);
      assert.ok(/em lote que pode sair\. Em lote impedido: L0/.test(r.body.error), r.body.error);
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
    } finally { await bloquearLoc(B01, 0); }
  });
  // ---------------------------------------------------------------- Fase 2 (revisor fresco, achados 1 a 4)
  await test('[RN-283.08] (achado 1) L1 so em B01 + L2 1 em A01 e 2 em B01; dois itens (1 e 2): juntos recusam ANTES de baixar (o 1o drena a livre do L2; antes: 1 baixada)', async () => {
    const { m, R, ids } = await montarLotes({ l2: 1, l2b01: 2, itens: [1, 2] });
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 2 }], BLOQ(m));
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.08b] (achado 1; reescrito na Etapa 365) so o L2, 1 em A01 e 2 em B01 (nenhum lote so na bloqueada de saida); dois itens (1 e 2): recusa antes de baixar; um item de 3 tambem (antes entregava, 2 de B01), e 1 sai', async () => {
    const m = await material();
    await entrar(m, A01.id, 1, 'L2'); await entrar(m, B01.id, 2, 'L2');
    const a = await reqDireta([[m.id, 1], [m.id, 2]]);
    await separar(a.R, [{ item_id: a.ids[0], quantidade_separada: 1 }]); await separar(a.R, [{ item_id: a.ids[1], quantidade_separada: 2 }]);
    const m2 = await material();
    await entrar(m2, A01.id, 1, 'L2'); await entrar(m2, B01.id, 2, 'L2');
    const b = await reqDireta([[m2.id, 3]]);
    await separar(b.R, [{ item_id: b.ids[0], quantidade_separada: 3 }]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(a.R, m, [{ item_id: a.ids[0], quantidade_atendida: 1 }, { item_id: a.ids[1], quantidade_atendida: 2 }], BLOQ(m));
      // Etapa 365 (C571, B1806): reescrito — o item de 3 entregava as 3 do L2, 2 de B01 bloqueada. Agora mostra 1 e recusa 3 antes de baixar.
      assert.deepStrictEqual(await mostra(b.R, b.ids[0]), [1, 1, 1]);
      await recusa(b.R, m2, [{ item_id: b.ids[0], quantidade_atendida: 3 }], BLOQ(m2));
      await ok(entregar(b.R, [{ item_id: b.ids[0], quantidade_atendida: 1 }]));
      assert.deepStrictEqual(await livro(b.R, m2), [['SAIDA', null, 'L2', 1]]);
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.09] (achado 2) o caso da RN-283.02 com o material aceitando saldo negativo: como antes — mostra 3 e entrega 3 (o motor nao confere o endereco do lote)', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2 });
    await dbRun(db, 'UPDATE materiais_almoxarifado SET permite_saldo_negativo = 1 WHERE id = ?', [m.id]);
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [3, 3, 3]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.10] (achado 3) L1 so em B01 com a peca retida (bloqueio no lote) + 2 sem lote: o automatico pula o L1 e tira do sem lote — mostra 2 e entrega 2 (como antes)', async () => {
    const { m, R, ids } = await montarLotes({ semLote: 2, itens: [2] });
    await ok(como('ADMIN').post(`${API}/materiais/${m.id}/bloquear`, { quantidade: 1, justificativa: 'avaria 283', lote_id: await loteId(m, 'L1') }));
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [2, 2, 2]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.11] (achado 4) o caso da RN-283.03 com um lote impedido (L0): o detalhe e a Fila tambem mostram 0 (antes 2)', async () => {
    const { m, R, ids } = await montarLotes({ semLote: 2, itens: [2] });
    await entrar(m, A01.id, 1, 'L0');
    await statusRota(m, 'L0', 'BLOQUEADO');
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [0, 0, 0]);
    } finally { await bloquearLoc(B01, 0); }
  });


  // ---------------------------------------------------------------- Fase 5 (revisor fresco: T1, T6, T5)
  const filaDe = async (R) => {
    const r = await ok(como('ALMOX').get(`${API}/fila-separacao`));
    const f = (Array.isArray(r.body) ? r.body : []).find((l) => Number(l.id) === Number(R));
    assert.ok(f, `requisicao ${R} na Fila`);
    return (f.itens || []).map((x) => Number(x.entregavel));
  };
  await test('[RN-283.12] (Fase 5, T1) separado de duas prateleiras — 2 do L2 em A01 e 1 SEM lote em C01 — com o L1 so em B01 bloqueada: mostra 3 e entrega 3 (a outra prateleira sai pelo endereco)', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L2'); await entrar(m, B01.id, 1, 'L1');
    await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?,?,NULL,1)', [m.id, C01.id]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + 1 WHERE id = ?', [m.id]);
    const { R, ids } = await reqDireta([[m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: C01.id }]);
    const partes = await dbAll(db, 'SELECT localizacao_id, lote_id FROM partes_separacao_almoxarifado WHERE item_requisicao_id = ?', [ids[0]]);
    assert.deepStrictEqual(partes.map((p) => [Number(p.localizacao_id), p.lote_id]), [[C01.id, null]], 'premissa: a outra prateleira da caixa');
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [3, 3, 3]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
      assert.deepStrictEqual((await livro(R, m)).map((x) => x.join('/')).sort(), ['SAIDA/Z274A-01/L2/2', 'SAIDA/Z274C-01//1'].sort());
    } finally { await bloquearLoc(B01, 0); }
  });
  // Etapa 365 (C571, B1806): reescrito — a Fila mostrava 4 e 0 e a entrega de 4 tirava 2 de B01 bloqueada. Agora o automatico so alcanca as 2
  // do L2 em A01: a Fila mostra 2 e 0; 4 recusa antes de baixar; 2 entrega.
  await test('[RN-283.13] (Fase 5, T6; reescrito na Etapa 365) dois itens (4 e 3): L1 2 so em B01, L2 2 em A01 e 3 em B01, 2 sem lote — a Fila mostra 2 e 0 (antes 4 e 0, 2 delas de B01); o que ela mostra entrega', async () => {
    const { m, R, ids } = await montarLotes({ l2: 2, l2b01: 3, semLote: 2, itens: [4, 3] });
    await entrar(m, B01.id, 1, 'L1'); // o L1 fica com 2, so em B01
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await filaDe(R), [2, 0]);
      assert.deepStrictEqual(await detalhe(R, ids[1]), [2, 2], 'o detalhe mostra o item sozinho');
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 4 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 2]]);
      assert.strictEqual((await naFila(R, ids[1])).entregavel, 0);
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.13b] (Fase 5, T6; reescrito na Etapa 365) o caso da RN-283.08 (itens 1 e 2): a Fila mostra 1 e 0; o segundo, sozinho, recusa 2 antes de baixar (antes entregava, 1 de B01) e entrega 1', async () => {
    const { m, R, ids } = await montarLotes({ l2: 1, l2b01: 2, itens: [1, 2] });
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await filaDe(R), [1, 0]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
      assert.strictEqual((await naFila(R, ids[1])).entregavel, 0);
    } finally { await bloquearLoc(B01, 0); }
    const n = await montarLotes({ l2: 1, l2b01: 2, itens: [1, 2] });
    await bloquearLoc(B01, 1);
    try {
      await recusa(n.R, n.m, [{ item_id: n.ids[1], quantidade_atendida: 2 }], BLOQ(n.m));
      await ok(entregar(n.R, [{ item_id: n.ids[1], quantidade_atendida: 1 }]));
      assert.deepStrictEqual(await livro(n.R, n.m), [['SAIDA', null, 'L2', 1]]);
    } finally { await bloquearLoc(B01, 0); }
  });
  await test('[RN-283.14] (Fase 5, T5) o lote so na bloqueada em OUTRA prateleira (C01): L1 1 so em C01 (vence antes), L2 1 em A01 e 2 em B01, as duas bloqueadas; itens 1 e 2 juntos: a recusa nomeia C01 (a do motor), nada baixado', async () => {
    const m = await material();
    await entrar(m, C01.id, 1, 'L1'); await entrar(m, A01.id, 1, 'L2'); await entrar(m, B01.id, 2, 'L2');
    await validade(m, 'L1', dia(30)); await validade(m, 'L2', dia(60));
    const { R, ids } = await reqDireta([[m.id, 1], [m.id, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]); await separar(R, [{ item_id: ids[1], quantidade_separada: 2 }]);
    await bloquearLoc(B01, 1); await bloquearLoc(C01, 1);
    try {
      assert.deepStrictEqual(await filaDe(R), [1, 0]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 1 }, { item_id: ids[1], quantidade_atendida: 2 }],
        `${m.nome}: Localização Z274C-01 está bloqueada`);
    } finally { await bloquearLoc(B01, 0); await bloquearLoc(C01, 0); }
  });
  await test('[RN-283.15] (Fase 5) o S4 com a bloqueada em C01 (nao B01): mostra 2; entregar 3 recusa nomeando C01, nada baixado', async () => {
    const m = await material();
    await entrar(m, C01.id, 1, 'L1'); await entrar(m, A01.id, 2, 'L2');
    const { R, ids } = await reqDireta([[m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3 }]);
    await bloquearLoc(C01, 1);
    try {
      assert.deepStrictEqual(await mostra(R, ids[0]), [2, 2, 2]);
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3 }], `${m.nome}: Localização Z274C-01 está bloqueada`);
    } finally { await bloquearLoc(C01, 0); }
  });

  terminou = true;
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
