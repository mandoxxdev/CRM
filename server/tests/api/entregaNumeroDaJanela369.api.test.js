/**
 * Etapa 369 (D (285) 1; B1813) — o numero que o detalhe e a Fila mostram para entregar (o teto do item, `saldo_entregavel_lote`) quando a
 * prateleira de onde o item foi separado esta bloqueada: a janela manda o item no automatico (C570) e a conta "a parte sai da origem" prometia
 * o que a entrega recusa. Agora o numero e o do item todo no automatico (a regra que a Etapa 365 ja usava para o item de varias prateleiras).
 *
 * Cobre: RN-369.01 a RN-369.04 (as RN-369.05 a .09 sao da tela: client RequisicoesEntregaSerieDoLoteSaiDeEMesmoItem.test.js).
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa369-numero-da-janela-e-series.md
 * Executar: cd server && node tests/api/entregaNumeroDaJanela369.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const valueApprovalService = require('../../services/almoxarifado/requisitionValueApprovalService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 1200)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 369', role: 'admin', is_superadmin: 1, email: 'a369@t.com' },
  ALMOX: { id: 36922, nome: 'Almox 369', role: 'user', email: 'x369@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 369: o numero da janela com a prateleira da separacao bloqueada (D (285) 1) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM369', nome: 'Almox 369' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z369A-01'); const PB = await loc('Z369B-01'); const PX = await loc('Z369X-01'); const PP = await loc('Z369P-01');

  const material = async () => {
    const c = `E369-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 1, 0, 0, ?)`, [c, c, PP.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA',
    quantidade: q, motivo: 'e369', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E369-${++seq}`])).lastID;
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
  const bloq = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  // o numero do detalhe (o entregavel do item e o teto pelo lote) e o da Fila
  const numeros = async (R) => {
    const d = (await ok(como('ALMOX').get(`${API}/requisicoes/${R}`))).body.itens[0];
    const f = (await ok(como('ALMOX').get(`${API}/fila-separacao`))).body.find((x) => x.id === R);
    assert.ok(f, `requisicao ${R} na fila`);
    return { entregavel: d.quantidade_entregavel, lote: d.saldo_entregavel_lote, fila: f.itens[0].entregavel, bloqueada: d.origem_separacao_bloqueada };
  };
  // a janela manda o item no automatico quando a prateleira da separacao esta bloqueada (C570)
  const pelaJanela = (id, q) => [{ item_id: id, quantidade_atendida: q, origem_automatica: true }];

  // C1: L1 so em X (2); o item de 1 separado de (X, L1); X bloqueada depois
  const montarC1 = async ({ guardaDeOutra = false, semLote = 0 } = {}) => {
    const m = await material();
    await entrar(m, PX.id, guardaDeOutra ? 3 : 2, 'L1');
    if (semLote) {
      await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 0 WHERE id = ?', [m.id]);
      await entrar(m, PB.id, semLote);
      await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    }
    const L1 = await loteId(m, 'L1');
    if (guardaDeOutra) {
      const r2 = await reqDireta([[m, 1]]);
      await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    }
    const { R, ids } = await reqDireta([[m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 }]);
    return { m, R, ids };
  };

  await test('[RN-369.01] o lote so na prateleira bloqueada da separacao: o detalhe e a Fila mostram 0 (antes: 1, e o Confirmar recusava)', async () => {
    const { R, ids } = await montarC1();
    assert.deepStrictEqual(await numeros(R), { entregavel: 1, lote: undefined, fila: 1, bloqueada: false }, 'controle: X livre, a parte sai de la (sem teto)');
    await bloq(PX, 1);
    try {
      assert.deepStrictEqual(await numeros(R), { entregavel: 0, lote: 0, fila: 0, bloqueada: true });
      const r = await entregar(R, pelaJanela(ids[0], 1));
      assert.strictEqual(r.status, 400, 'a entrega recusa o 1 que o numero de antes prometia');
    } finally { await bloq(PX, 0); }
  });

  await test('[RN-369.02] o mesmo com o resto do lote guardado por outra requisicao: 0 (antes: 1)', async () => {
    const { R, ids } = await montarC1({ guardaDeOutra: true });
    await bloq(PX, 1);
    try {
      assert.deepStrictEqual(await numeros(R), { entregavel: 0, lote: 0, fila: 0, bloqueada: true });
      assert.strictEqual((await entregar(R, pelaJanela(ids[0], 1))).status, 400);
    } finally { await bloq(PX, 0); }
  });

  await test('[RN-369.03] X 2 (L1) e A 1 (L2), item de 2 separado de (X, L1): mostra 1 (antes: 2) e o 1 passa; o 2 recusa', async () => {
    const m = await material();
    await entrar(m, PX.id, 2, 'L1'); await entrar(m, PA.id, 1, 'L2');
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: await loteId(m, 'L1') }]);
    await bloq(PX, 1);
    try {
      assert.deepStrictEqual(await numeros(R), { entregavel: 1, lote: 1, fila: 1, bloqueada: true });
      assert.strictEqual((await entregar(R, pelaJanela(ids[0], 2))).status, 400, 'o 2 de antes: recusado');
      await ok(entregar(R, pelaJanela(ids[0], 1)));
    } finally { await bloq(PX, 0); }
  });

  await test('[RN-369.04] (controle) saldo antigo sem lote no material: o numero e o de antes (o automatico alcanca a linha sem lote) e passa', async () => {
    const { R, ids } = await montarC1({ guardaDeOutra: true, semLote: 1 });
    await bloq(PX, 1);
    try {
      const n = await numeros(R);
      assert.strictEqual(n.entregavel, 1, JSON.stringify(n));
      await ok(entregar(R, pelaJanela(ids[0], 1)));
    } finally { await bloq(PX, 0); }
  });

  await test('[RN-369.04b] (Fase 5, revisao) L1 2 so na X bloqueada + 2 sem lote na padrao livre, item de 2: o numero nao cai a 0 — a entrega de 1 passa', async () => {
    const m = await material();
    await entrar(m, PX.id, 2, 'L1');
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 0 WHERE id = ?', [m.id]);
    await entrar(m, PP.id, 2);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: await loteId(m, 'L1') }]);
    await bloq(PX, 1);
    try {
      const n = await numeros(R);
      assert.ok(n.entregavel >= 1 && n.fila >= 1, `nao pode mostrar menos do que a entrega aceita: ${JSON.stringify(n)}`);
      await ok(entregar(R, pelaJanela(ids[0], 1)));
    } finally { await bloq(PX, 0); }
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
