/**
 * Etapa 365 (C571, D (292) 1; B1806) — a parte automatica da entrega nao tira peca de prateleira bloqueada.
 *
 * Antes: um lote que comecava numa prateleira livre saia inteiro numa saida so (o claim do motor drena a livre e depois a bloqueada — Etapas
 * 239/283), e a entrega nao era monotona: o lote so na bloqueada era recusado, o que comecava numa livre levava a peca da bloqueada. Decidido pelo
 * Andre em 14/12 (reversivel): o automatico tira o lote so das prateleiras liberadas (o lote sai em pedacos, e o que falta vem dos outros lotes);
 * se nao ha o suficiente fora das prateleiras bloqueadas, a entrega recusa ANTES de baixar qualquer coisa, com a frase de sempre
 * ("⟨material⟩: Localização ⟨X⟩ está bloqueada").
 *
 * Cobre: RN-365.01 a .08.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa365-entrega-pula-prateleira-bloqueada.md
 * Executar: cd server && node tests/api/entregaAutomaticaPulaPrateleiraBloqueada.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 365', role: 'admin', is_superadmin: 1, email: 'a365@t.com' },
  ALMOX: { id: 36522, nome: 'Almox 365', role: 'user', email: 'x365@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
const dia = (n) => diaLocal.somarDiasISO(diaLocal.hojeLocalISO(), n);
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

(async () => {
  console.log('\n=== Etapa 365: o automatico da entrega pula a prateleira bloqueada (C571, D (292) 1) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM365', nome: 'Almox 365' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z365A-01'); const B01 = await loc('Z365B-01'); const C01 = await loc('Z365C-01'); const P01 = await loc('Z365P-01');

  const material = async ({ negativo = false, serie = false } = {}) => {
    const c = `E365-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 1, ?, ?, ?)`, [c, c, serie ? 1 : 0, negativo ? 1 : 0, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote, series) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e365', localizacao_destino_id: destino, lote, ...(series ? { series } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const validade = async (m, codigo, data) => dbRun(db, 'UPDATE lotes_almoxarifado SET data_validade = ? WHERE id = ?',
    [data, await loteId(m, codigo)]);
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E365-${++seq}`])).lastID;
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
    return { linhas: linhas.filter((x) => Math.abs(Number(x.q)) > 1e-9).map((x) => `${x.loc || '-'}/${x.lote || '-'}=${Number(x.q)}`),
      fisico: Number(fis.q) };
  };
  const livro = async (R, m) => (await dbAll(db, `SELECT mv.tipo, l.codigo as loc, lt.codigo as lote, mv.quantidade q
      FROM movimentacoes_almoxarifado mv LEFT JOIN localizacoes_almoxarifado l ON l.id = COALESCE(mv.localizacao_origem_id, mv.localizacao_destino_id)
      LEFT JOIN lotes_almoxarifado lt ON lt.id = mv.lote_id
      WHERE mv.requisicao_id = ? AND mv.material_id = ? AND mv.tipo IN ('SAIDA', 'ENTRADA') ORDER BY mv.id`, [R, m.id]))
    .map((x) => [x.tipo, x.loc || null, x.lote || null, Number(x.q)]);
  const naBloqueada = async (m) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id = ?`, [m.id, B01.id])).q);
  const negativas = async (m) => (await dbAll(db, 'SELECT quantidade FROM estoque_saldo_almoxarifado WHERE material_id = ? AND quantidade < -1e-9',
    [m.id])).length;
  const foto = async (R, m) => ({
    livro: await livro(R, m),
    retrato: await retrato(m),
    entregue: (await dbAll(db, 'SELECT COALESCE(quantidade_entregue, 0) q FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id', [R]))
      .map((x) => Number(x.q)),
    status: (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status,
    series: (await dbAll(db, 'SELECT numero, status FROM series_almoxarifado WHERE material_id = ? ORDER BY numero', [m.id]))
      .map((x) => `${x.numero}:${x.status}`),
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
  const bloquearLoc = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const BLOQ = (m) => `${m.nome}: Localização Z365B-01 está bloqueada`;
  const detalhe = async (R, itemId) => {
    const d = await ok(como('ALMOX').get(`${API}/requisicoes/${R}`));
    const it = (d.body.itens || []).find((x) => Number(x.id) === Number(itemId));
    assert.ok(it, `item ${itemId} no detalhe`);
    return Number(it.quantidade_entregavel);
  };
  const naFila = async (R, itemId) => {
    const r = await ok(como('ALMOX').get(`${API}/fila-separacao`));
    const f = (Array.isArray(r.body) ? r.body : []).find((l) => Number(l.id) === Number(R));
    assert.ok(f, `requisicao ${R} na Fila`);
    const l = (f.itens || []).find((x) => Number(x.item_id) === Number(itemId));
    assert.ok(l, `item ${itemId} na Fila`);
    return Number(l.entregavel);
  };
  // separa cada item numa rodada automatica (sem origem), na ordem
  const separarAuto = async (R, ids, qs) => {
    for (let i = 0; i < ids.length; i++) {
      // eslint-disable-next-line no-await-in-loop
      await separar(R, [{ item_id: ids[i], quantidade_separada: qs[i] }]);
    }
  };

  // ---------------------------------------------------------------- RN-365.01 (o C571, um lote so)
  await test('[RN-365.01] L1 2 em A01 e 2 em B01 (bloqueada depois de separar), item de 4: mostra 2; entregar 4 recusa ANTES de baixar (antes: 200 com 2 tiradas de B01); entregar 2 sai de A01', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L1');
    const { R, ids } = await reqDireta([[m.id, 4]]);
    await separarAuto(R, ids, [4]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 4 }], BLOQ(m));
      assert.deepStrictEqual([await detalhe(R, ids[0]), await naFila(R, ids[0])], [2, 2], 'a tela mostra o que sai fora da bloqueada');
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3 }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L1', 2]]);
      assert.strictEqual(await naBloqueada(m), 2, 'nada saiu da prateleira bloqueada');
      assert.deepStrictEqual((await retrato(m)).linhas, ['Z365B-01/L1=2']);
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-365.02 (o lote sai em pedacos)
  await test('[RN-365.02] L1 (vence antes) 1 em A01 e 2 em B01 bloqueada, L2 2 em C01: item de 3 sai 1 do L1 e 2 do L2 (antes: as 3 do L1, 2 de B01)', async () => {
    const m = await material();
    await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 2, 'L1'); await entrar(m, C01.id, 2, 'L2');
    await validade(m, 'L1', dia(30)); await validade(m, 'L2', dia(60));
    const { R, ids } = await reqDireta([[m.id, 3]]);
    await separarAuto(R, ids, [3]);
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual([await detalhe(R, ids[0]), await naFila(R, ids[0])], [3, 3]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L1', 1], ['SAIDA', null, 'L2', 2]]);
      assert.strictEqual(await naBloqueada(m), 2, 'nada saiu da prateleira bloqueada');
      assert.strictEqual(await negativas(m), 0);
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-365.03 (a nao monotonia do C571)
  await test('[RN-365.03] L1 (vence antes) 1 em A01 e 1 em B01 bloqueada, L2 1 em A01, 1 sem lote; itens X e Y=2: X=1 (3) e X=2 (4) recusam os dois antes de baixar (antes: 3 recusava e 4 passava, tirando 1 de B01)', async () => {
    const montar = async (x) => {
      const m = await material();
      await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 1, 'L1'); await entrar(m, A01.id, 1, 'L2');
      await validade(m, 'L1', dia(30)); await validade(m, 'L2', dia(60));
      await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?,?,NULL,1)', [m.id, C01.id]);
      await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + 1 WHERE id = ?', [m.id]);
      const { R, ids } = await reqDireta([[m.id, x], [m.id, 2]]);
      await separarAuto(R, ids, [x, 2]);
      return { m, R, ids };
    };
    const a = await montar(1); const b = await montar(2);
    await bloquearLoc(B01, 1);
    try {
      await recusa(a.R, a.m, [{ item_id: a.ids[0], quantidade_atendida: 1 }, { item_id: a.ids[1], quantidade_atendida: 2 }], BLOQ(a.m));
      await recusa(b.R, b.m, [{ item_id: b.ids[0], quantidade_atendida: 2 }, { item_id: b.ids[1], quantidade_atendida: 2 }], BLOQ(b.m));
      // o que cabe fora da bloqueada (L1 1, L2 1) sai
      await ok(entregar(b.R, [{ item_id: b.ids[0], quantidade_atendida: 2 }]));
      assert.deepStrictEqual(await livro(b.R, b.m), [['SAIDA', null, 'L1', 1], ['SAIDA', null, 'L2', 1]]);
      assert.strictEqual(await naBloqueada(b.m), 1);
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-365.04 (controle: nada bloqueado)
  await test('[RN-365.04] (controle) o caso da RN-365.01 com B01 livre: mostra 4 e entrega 4 (uma saida pelo lote)', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L1');
    const { R, ids } = await reqDireta([[m.id, 4]]);
    await separarAuto(R, ids, [4]);
    assert.strictEqual(await detalhe(R, ids[0]), 4);
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 4 }]));
    assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, 'L1', 4]]);
  });

  // ---------------------------------------------------------------- RN-365.05 (material que aceita saldo negativo: como antes)
  await test('[RN-365.05] (fora, como antes) o caso da RN-365.01 num material que aceita saldo negativo: entrega 4', async () => {
    const m = await material({ negativo: true });
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L1');
    const { R, ids } = await reqDireta([[m.id, 4]]);
    await separarAuto(R, ids, [4]);
    await bloquearLoc(B01, 1);
    try {
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 4 }]));
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-365.06 (D (292) 1, a serie no automatico)
  await test('[RN-365.06] (D (292) 1) serie: L1 S1 em A01 e S2 em B01 bloqueada, item de 2 separado 1 de (A01, L1) e 1 no automatico; entregue [S1, S2] todo no automatico: recusa antes de baixar (antes: 200, a 2a peca de B01); com S3 em C01 livre passa sem tocar B01', async () => {
    const montar = async (c01) => {
      const m = await material({ serie: true });
      await entrar(m, A01.id, 1, 'L1', ['S1']); await entrar(m, B01.id, 1, 'L1', ['S2']);
      if (c01) await entrar(m, C01.id, 1, 'L1', ['S3']);
      const { R, ids } = await reqDireta([[m.id, 2]]);
      await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
      await separar(R, [{ item_id: ids[0], quantidade_separada: 1 }]);
      const s = (await dbAll(db, `SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero IN ('S1', 'S2') ORDER BY numero`, [m.id]))
        .map((x) => x.id);
      return { m, R, ids, payload: [{ item_id: ids[0], quantidade_atendida: 2, serie_ids: s, origem_automatica: true,
        motivo_substituicao: 'teste 365' }] };
    };
    const a = await montar(false); const b = await montar(true);
    await bloquearLoc(B01, 1);
    try {
      await recusa(a.R, a.m, a.payload, BLOQ(a.m));
      await ok(entregar(b.R, b.payload));
      assert.strictEqual(await naBloqueada(b.m), 1, 'nada saiu da prateleira bloqueada (a linha de B01)');
    } finally { await bloquearLoc(B01, 0); }
  });

  // ---------------------------------------------------------------- RN-365.07 (o so lote escolhido a mao)
  await test('[RN-365.07] o "Sai de" so pelo lote (sem prateleira): L1 2 em A01 e 2 em B01 bloqueada, entregar 3 escolhendo o L1 recusa antes de baixar (antes: 200 com 1 de B01); 2 passa', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, B01.id, 2, 'L1');
    const l1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m.id, 3]]);
    await separarAuto(R, ids, [3]);
    await bloquearLoc(B01, 1);
    try {
      await recusa(R, m, [{ item_id: ids[0], quantidade_atendida: 3, lote_id: l1, motivo_substituicao: 'teste 365' }], BLOQ(m));
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2, lote_id: l1, motivo_substituicao: 'teste 365' }]));
      assert.strictEqual(await naBloqueada(m), 2, 'nada saiu da prateleira bloqueada');
    } finally { await bloquearLoc(B01, 0); }
  });

  terminou = true;
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
