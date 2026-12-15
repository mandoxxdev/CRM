/**
 * Etapa 285 (C566) — o detalhe da requisicao traz, por item, o entregavel NA ORDEM DO PEDIDO (`saldo_entregavel_na_ordem`), o mesmo numero da
 * Fila, quando dois itens do mesmo material dividem um lote com saldo so em prateleira bloqueada. A janela de entrega e o um clique pre-preenchem
 * por ele.
 *
 * Antes: o detalhe so trazia o teto de cada item SOZINHO e a tela dividia pela soma (4 e 1 no T6 da 283); a porta recusava os dois juntos (a 2a
 * baixa encontra o lote drenado so na bloqueada) sem baixar nada. A Fila ja mostrava 4 e 0 (Etapa 283, Fase 5).
 *
 * Cobre: RN-285.01 a .04, .07 e .08 (Fase 2).
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa285-entrega-dois-itens-mesmo-material.md
 * Executar: cd server && node tests/api/entregaNaOrdemDoDetalhe.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 274', role: 'admin', is_superadmin: 1, email: 'a285@t.com' },
  S: { id: 28521, nome: 'Solic 274', role: 'user', email: 's285@t.com' },
  ALMOX: { id: 28522, nome: 'Almox 285', role: 'user', email: 'x285@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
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
  console.log('\n=== Etapa 285: o entregavel na ordem do pedido no detalhe (C566) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM285', nome: 'Almox 285' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z285A-01'); const B01 = await loc('Z285B-01'); const P01 = await loc('Z285P-01'); const C01 = await loc('Z285C-01');

  const material = async ({ lote = true, negativo = false } = {}) => {
    const c = `E285-${++seq}`;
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
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E285-${++seq}`])).lastID;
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
  const BLOQ = (m) => `${m.nome}: Localização Z285B-01 está bloqueada`;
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


  // ---------------------------------------------------------------- Etapa 285
  // o detalhe por item: [quantidade_entregavel, saldo_entregavel_lote, saldo_entregavel_na_ordem (ou 'sem')]
  const doDetalhe = async (R) => {
    const d = await ok(como('ALMOX').get(`${API}/requisicoes/${R}`));
    return (d.body.itens || []).map((x) => ({
      id: Number(x.id), entregavel: Number(x.quantidade_entregavel),
      naOrdem: Object.prototype.hasOwnProperty.call(x, 'saldo_entregavel_na_ordem') ? x.saldo_entregavel_na_ordem : 'sem',
    }));
  };
  const naOrdem = async (R) => (await doDetalhe(R)).map((x) => x.naOrdem);
  const filaDe = async (R) => {
    const r = await ok(como('ALMOX').get(`${API}/fila-separacao`));
    const f = (Array.isArray(r.body) ? r.body : []).find((l) => Number(l.id) === Number(R));
    assert.ok(f, `requisicao ${R} na Fila`);
    return (f.itens || []).map((x) => Number(x.entregavel));
  };
  // o T6 da 283: L1 2 so em B01, L2 2 em A01 e 3 em B01, 2 sem lote; itens 4 e 3
  const montarT6 = async () => {
    const r = await montarLotes({ l2: 2, l2b01: 3, semLote: 2, itens: [4, 3] });
    await entrar(r.m, B01.id, 1, 'L1');
    return r;
  };
  // Etapa 365 (C571, B1806): o automatico nao tira mais da prateleira bloqueada — no T6 ele so alcanca as 2 do L2 em A01, a divisao do teto
  // somado ja da o que a porta aceita (2 e 0) e o campo nao vem. O cenario em que o campo ainda vem: L2 4 em A01 (e 3 em B01), itens 3 e 3 -> 3 e 1.
  const montarCampo = async () => {
    const r = await montarLotes({ l2: 4, l2b01: 3, semLote: 2, itens: [3, 3] });
    await entrar(r.m, B01.id, 1, 'L1');
    return r;
  };
  // o pre-preenchimento que a tela manda no um clique: cada item com o campo, os > 0
  const preenchido = (det) => det.filter((x) => typeof x.naOrdem === 'number' && x.naOrdem > 1e-9)
    .map((x) => ({ item_id: x.id, quantidade_atendida: x.naOrdem }));

  await test('[RN-285.01] (reescrito na Etapa 365) o T6: o automatico so alcanca as 2 do L2 em A01 — item sozinho 2 e 2, Fila 2 e 0, sem o campo (antes 4 e 0, com 2 de B01); com L2 4 em A01 e itens 3 e 3 o detalhe traz na ordem 3 e 1, e o que ele traz entrega', async () => {
    const { m, R, ids } = await montarT6();
    const c = await montarCampo();
    await bloquearLoc(B01, 1);
    try {
      const det = await doDetalhe(R);
      assert.deepStrictEqual(det.map((x) => [x.entregavel, x.naOrdem]), [[2, 'sem'], [2, 'sem']]);
      assert.deepStrictEqual(await filaDe(R), [2, 0]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 2]]);
      const detC = await doDetalhe(c.R);
      assert.deepStrictEqual(detC.map((x) => x.naOrdem), [3, 1]);
      assert.deepStrictEqual(detC.map((x) => x.entregavel), [3, 3], 'o item sozinho');
      await ok(entregar(c.R, preenchido(detC)));
      assert.deepStrictEqual(await livro(c.R, c.m), [['SAIDA', null, 'L2', 3], ['SAIDA', null, 'L2', 1]]);
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-285.02] (reescrito na Etapa 365) o caso da RN-283.08 (itens 1 e 2): a Fila mostra 1 e 0 e o detalhe nao precisa do campo (a divisao ja da 1 e 0); entregar 1 do primeiro passa', async () => {
    const { m, R, ids } = await montarLotes({ l2: 1, l2b01: 2, itens: [1, 2] });
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await naOrdem(R), ['sem', 'sem']);
      assert.deepStrictEqual(await filaDe(R), [1, 0]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L2', 1]]);
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-285.03] o numero do detalhe e o da Fila, item a item, nos dois cenarios', async () => {
    const a = await montarCampo(); // Etapa 365: o T6 e a RN-283.08 nao trazem mais o campo (RN-285.01/.02)
    await bloquearLoc(B01, 1);
    try {
      for (const { R } of [a]) {
        // eslint-disable-next-line no-await-in-loop
        const [det, fila] = [await naOrdem(R), await filaDe(R)];
        assert.deepStrictEqual(det, fila, `requisicao ${R}`);
        assert.ok(fila.some((x) => x > 0), 'metade positiva: a Fila mostra algo a entregar');
      }
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-285.04] o campo nao vem quando a regra nao vale: B01 livre; um item so; sem controle de lote; um item de duas prateleiras', async () => {
    // (a) B01 livre (Etapa 365: o cenario do campo)
    const a = await montarCampo();
    assert.deepStrictEqual(await naOrdem(a.R), ['sem', 'sem'], '(a) B01 livre');
    // (b) um item so (o S4 da 283)
    const b = await montarLotes({ l2: 2 });
    // (c) sem controle de lote, dois itens
    const mc = await material({ lote: false });
    await entrar(mc, A01.id, 5);
    const c = await reqDireta([[mc.id, 2], [mc.id, 2]]);
    await separar(c.R, [{ item_id: c.ids[0], quantidade_separada: 2 }]); await separar(c.R, [{ item_id: c.ids[1], quantidade_separada: 2 }]);
    // (d) item 1 separado de duas prateleiras (2 do L2 em A01, 1 sem lote em C01), item 2 automatico; L2 4 em A01 e 3 em B01 (os dois
    // itens com entregavel > 0, senao a divisao nem chega a exclusao)
    const md = await material();
    await entrar(md, B01.id, 2, 'L1'); await entrar(md, A01.id, 4, 'L2'); await entrar(md, B01.id, 3, 'L2');
    await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?,?,NULL,1)', [md.id, C01.id]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + 1 WHERE id = ?', [md.id]);
    const d = await reqDireta([[md.id, 3], [md.id, 3]]);
    await separar(d.R, [{ item_id: d.ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: await loteId(md, 'L2') }]);
    await separar(d.R, [{ item_id: d.ids[0], quantidade_separada: 1, localizacao_origem_id: C01.id }]);
    await separar(d.R, [{ item_id: d.ids[1], quantidade_separada: 3 }]);
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await naOrdem(b.R), ['sem'], '(b) um item so');
      assert.deepStrictEqual(await naOrdem(c.R), ['sem', 'sem'], '(c) sem controle de lote');
      assert.deepStrictEqual(await naOrdem(d.R), ['sem', 'sem'], '(d) item de duas prateleiras');
      assert.ok((await doDetalhe(d.R)).every((x) => x.entregavel > 0), "premissa do (d): os dois itens com entregavel");
      // metade positiva: o mesmo T6 com B01 bloqueada traz o campo
      assert.deepStrictEqual(await naOrdem(a.R), [3, 1], 'controle: o (a) com B01 bloqueada');
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-285.07] (cenario trocado na Etapa 365) integracao pela rota: detalhe -> o que ele pre-preenche -> entregar 200; o item sozinho somado (3 e 3) recusa antes de baixar; depois o item 2 mostra 0 sem o campo', async () => {
    const { m, R, ids } = await montarCampo();
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 3 }], BLOQ(m));
      const det = await doDetalhe(R);
      assert.deepStrictEqual(preenchido(det), [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 1 }]);
      await ok(entregar(R, preenchido(det)));
      const depois = await doDetalhe(R);
      assert.deepStrictEqual(depois.map((x) => [x.entregavel, x.naOrdem]), [[0, 'sem'], [0, 'sem']]);
      assert.deepStrictEqual(await filaDe(R), [0], "a Fila so lista o item 2 (o 1 foi todo entregue)");
      assert.strictEqual(Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id = ?', [m.id, B01.id])).q), 5, 'nada saiu de B01 (L1 2 e L2 3)');
    } finally { await bloquearLoc(B01, 0); }
    assert.strictEqual(await negativas(m), 0);
  });

  await test('[RN-285.08] (Fase 2, achado 1) a conta falhou: o detalhe abre (200) sem o campo, com o entregavel do item sozinho', async () => {
    const { R } = await montarCampo(); // Etapa 365: o cenario em que o campo vem
    const original = requisitionService.anotarEntregavelNaOrdem;
    requisitionService.anotarEntregavelNaOrdem = async (db2, itens) => { itens.forEach((i) => { i.saldo_entregavel_na_ordem = 99; }); throw new Error('sonda 285'); };
    const erro = console.error; console.error = () => {};
    await bloquearLoc(B01, 1);
    try {
      const det = await doDetalhe(R);
      assert.deepStrictEqual(det.map((x) => [x.entregavel, x.naOrdem]), [[3, 'sem'], [3, 'sem']]);
    } finally { requisitionService.anotarEntregavelNaOrdem = original; console.error = erro; await bloquearLoc(B01, 0); }
  });

  terminou = true;
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
