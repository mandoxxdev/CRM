/**
 * Etapa 371 — o numero de "para entregar" (detalhe e Fila) do item separado de uma prateleira que foi bloqueada:
 *  (a) com saldo SEM lote no material (D (369) 4 e D (369) 1, B1816) — o numero de antes ("a parte sai da origem") prometia o que a entrega
 *      recusa; agora e o que a previa da propria entrega aceita para o item sozinho, como a janela o manda (no automatico);
 *  (b) dois itens do mesmo material separados da prateleira bloqueada (D (369) 5, B1817) — a Fila contava a parte de cada um como saindo
 *      de la; agora a parte disputa os lotes (o automatico), como na entrega.
 *
 * Cobre: RN-371.01 a RN-371.09.
 * Plano: docs/superpowers/plans/2026-12-15-almoxarifado-etapa371-numero-com-saldo-sem-lote-e-fila.md
 * Executar: cd server && node tests/api/entregaNumeroComSaldoSemLote371.api.test.js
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
  ADMIN: { id: 1, nome: 'Adm 371', role: 'admin', is_superadmin: 1, email: 'a371@t.com' },
  ALMOX: { id: 37122, nome: 'Almox 371', role: 'user', email: 'x371@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 371: o numero com saldo sem lote e a Fila com dois itens da prateleira bloqueada (D (369) 4, 1 e 5) ===\n');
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

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM371', nome: 'Almox 371' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const PA = await loc('Z371A-01'); const PB = await loc('Z371B-01'); const PX = await loc('Z371X-01'); const PP = await loc('Z371P-01');

  // material com controle de lote (sem serie, sem saldo negativo), padrao PP; `semLote` entra antes de ligar o controle
  const montar = async (semLote, comLote) => {
    const c = `E371-${++seq}`;
    const m = { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, 0, 0.1, 0, 0, 0, ?)`, [c, c, PP.id])).lastID, nome: c };
    const entrar = (d, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
      motivo: 'e371', localizacao_destino_id: d, ...(lote ? { lote } : {}) }), 201);
    for (const [L, q] of semLote) await entrar(L.id, q); // eslint-disable-line no-await-in-loop
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [m.id]);
    for (const [L, q, l] of comLote) await entrar(L.id, q, l); // eslint-disable-line no-await-in-loop
    return m;
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E371-${++seq}`])).lastID;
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
  const comBloqueio = async (Ls, fn) => {
    for (const L of Ls) await bloq(L, 1); // eslint-disable-line no-await-in-loop
    try { await fn(); } finally { for (const L of Ls) await bloq(L, 0); } // eslint-disable-line no-await-in-loop
  };
  // o numero do detalhe (entregavel, teto pelo lote, na ordem) e o da Fila, por item
  const numeros = async (R) => {
    const d = (await ok(como('ALMOX').get(`${API}/requisicoes/${R}`))).body.itens;
    const f = (await ok(como('ALMOX').get(`${API}/fila-separacao`))).body.find((x) => x.id === R);
    assert.ok(f, `requisicao ${R} na fila`);
    return { detalhe: d.map((i) => i.quantidade_entregavel), naOrdem: d.map((i) => i.saldo_entregavel_na_ordem), fila: f.itens.map((i) => i.entregavel) };
  };
  // a janela manda o item no automatico quando a prateleira da separacao esta bloqueada (C570)
  const pelaJanela = (id, q) => ({ item_id: id, quantidade_atendida: q, origem_automatica: true });
  // um item de 2 separado de (X, L1) — o L1 em X 2 e o que mais vier
  const umItemDeX = async (semLote, comLote, antes) => {
    const m = await montar(semLote, [[PX, 2, 'L1'], ...comLote]);
    const L1 = await loteId(m, 'L1');
    if (antes) await antes(m, L1);
    const { R, ids } = await reqDireta([[m, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 }]);
    return { m, R, id: ids[0] };
  };

  // ── (a) saldo sem lote no material ───────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-371.01] (D (369) 4) o resto do L1 guardado por outra requisicao numa prateleira livre + 1 sem lote: mostra 1 (antes: 2); o 2 recusa, o 1 sai', async () => {
    const x = await umItemDeX([[PB, 1]], [[PA, 1, 'L1']], async (m, L1) => {
      const r2 = await reqDireta([[m, 1]]);
      await separar(r2.R, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: PA.id, lote_id: L1 }]);
    });
    assert.deepStrictEqual((await numeros(x.R)).fila, [2], 'controle: X livre, o numero de antes (a parte sai da origem)');
    await comBloqueio([PX], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]]);
      assert.strictEqual((await entregar(x.R, [pelaJanela(x.id, 2)])).status, 400, 'o 2 de antes: recusado');
      await ok(entregar(x.R, [pelaJanela(x.id, 1)]));
    });
  });

  await test('[RN-371.02] (D (369) 1) a padrao tambem bloqueada: o resto sem lote nao sai — mostra 0 (antes: 2) e o 1 recusa', async () => {
    const x = await umItemDeX([[PB, 2]], []);
    await comBloqueio([PX, PP], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[0], [0]]);
      assert.strictEqual((await entregar(x.R, [pelaJanela(x.id, 1)])).status, 400);
    });
  });

  await test('[RN-371.03] L2 1 numa livre + 1 sem lote, padrao bloqueada: mostra 1 (antes: 2); o 2 recusa, o 1 sai', async () => {
    const x = await umItemDeX([[PB, 1]], [[PA, 1, 'L2']]);
    await comBloqueio([PX, PP], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]]);
      assert.strictEqual((await entregar(x.R, [pelaJanela(x.id, 2)])).status, 400);
      await ok(entregar(x.R, [pelaJanela(x.id, 1)]));
    });
  });

  await test('[RN-371.04] o L1 so na X bloqueada + 2 sem lote, padrao livre: mostra 1 (antes: 2); o 2 recusa, o 1 sai; com X livre, 2 e sai', async () => {
    const x = await umItemDeX([[PB, 2]], []);
    await comBloqueio([PX], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual([n.detalhe, n.fila], [[1], [1]]);
      assert.strictEqual((await entregar(x.R, [pelaJanela(x.id, 2)])).status, 400);
    });
    const y = await umItemDeX([[PB, 2]], []);
    assert.deepStrictEqual((await numeros(y.R)).fila, [2], 'controle: X livre');
    await ok(entregar(y.R, [{ item_id: y.id, quantidade_atendida: 2 }]));
  });

  // ── (b) dois itens do mesmo material separados da prateleira bloqueada ───────────────────────────────────────────────────────────────
  const doisItensDeX = async (comLote) => {
    const m = await montar([], [[PX, 2, 'L1'], ...comLote]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 1], [m, 1]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 1, localizacao_origem_id: PX.id, lote_id: L1 })));
    return { m, R, ids };
  };

  await test('[RN-371.05] (D (369) 5) dois itens de 1 separados de (X, L1), X bloqueada, L2 1 numa livre: a Fila mostra 1 e 0 (antes: 1 e 1); os dois juntos recusam', async () => {
    const x = await doisItensDeX([[PA, 1, 'L2']]);
    await comBloqueio([PX], async () => {
      const n = await numeros(x.R);
      assert.deepStrictEqual(n.fila, [1, 0]);
      assert.deepStrictEqual(n.naOrdem, [1, 0], 'o detalhe (na ordem, pela previa) ja dizia 1 e 0');
      assert.strictEqual((await entregar(x.R, x.ids.map((id) => pelaJanela(id, 1)))).status, 400, 'os dois juntos: recusado');
      await ok(entregar(x.R, [pelaJanela(x.ids[0], 1)]));
    });
  });

  await test('[RN-371.06] (controle) o mesmo com L1 1 em A e L2 1 em B (livres): a Fila mostra 1 e 1 e os dois juntos saem', async () => {
    const x = await doisItensDeX([[PA, 1, 'L1'], [PB, 1, 'L2']]);
    await comBloqueio([PX], async () => {
      assert.deepStrictEqual((await numeros(x.R)).fila, [1, 1]);
      await ok(entregar(x.R, x.ids.map((id) => pelaJanela(id, 1))));
    });
  });

  // ── Fase 5 (revisao, reproduzido): itens de 2 — cada um segura parte da caixa no automatico (`parte - troca`) e o L1 sai da fila ──────────
  await test('[RN-371.07] (Fase 5) dois itens de 2 separados de (X, L1), L1 X 4, L2 A 1, X bloqueada: a Fila mostra 1 e 0 (antes: 1 e 1) e os dois juntos recusam', async () => {
    const m = await montar([], [[PX, 4, 'L1'], [PA, 1, 'L2']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 2], [m, 2]]);
    await separar(R, ids.map((id) => ({ item_id: id, quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 })));
    await comBloqueio([PX], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.naOrdem, [1, 0], 'o detalhe (na ordem)');
      assert.deepStrictEqual(n.fila, [1, 0]);
      assert.strictEqual((await entregar(R, ids.map((id) => pelaJanela(id, 1)))).status, 400, 'os dois juntos: recusado');
    });
  });

  // ── Fase 5 (revisao, reproduzido — regressao no detalhe): o item de X cai a 0 e o irmao no automatico ficava sozinho, fora da conta "na ordem"
  // 1 sem lote na padrao P; L1 X 3; item 1 de 2 separado de (X, L1), item 2 de 1 sem origem; X e P bloqueadas -> a entrega nao aceita nada.
  await test('[RN-371.08] (Fase 5) o irmao no automatico continua conferido pela previa: o detalhe na ordem mostra 0 e 0 (a entrega nao aceita nada)', async () => {
    const m = await montar([[PP, 1]], [[PX, 3, 'L1']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await comBloqueio([PX, PP], async () => {
      const n = await numeros(R);
      // Etapa 389 (B1934, RN-389.06): o item 2 (sem origem) passou a mostrar 0 tambem sozinho; com os dois a 0 a simulacao na ordem nao
      // roda e o campo nao vem — a janela pre-preenche o menor (0). Esta assercao dizia `naOrdem` [0, 0] e caiu com a 389 sem defeito.
      assert.ok(n.naOrdem.every((x) => x == null || x === 0), `o detalhe na ordem (o que a janela pre-preenche): ${JSON.stringify(n)}`);
      assert.deepStrictEqual(n.detalhe, [0, 0], `o detalhe: ${JSON.stringify(n)}`);
      assert.strictEqual((await entregar(R, [{ item_id: ids[1], quantidade_atendida: 1 }])).status, 400, 'premissa: o irmao sozinho e recusado');
    });
  });

  // ── controle: com saldo sem lote no material (padrao livre) o automatico o alcanca — a Fila nao limita pelos lotes ─────────────────────
  // L1 X 3, L2 A 1, 2 sem lote na padrao livre. Item 1 de 2 separado de (X, L1) (mostra 1: entregando 1 a guarda que fica tira o L1 da fila),
  // item 2 de 1 no automatico. Juntos: o item 1 leva L2, o item 2 vai ao sem lote -> 1 e 1 saem. Limitar pelos lotes daria 1 e 0.
  await test('[RN-371.09] (controle) com saldo sem lote na padrao livre a Fila nao limita pelos lotes: 1 e 1, e os dois juntos saem', async () => {
    const m = await montar([[PP, 2]], [[PX, 3, 'L1'], [PA, 1, 'L2']]);
    const L1 = await loteId(m, 'L1');
    const { R, ids } = await reqDireta([[m, 2], [m, 1]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: PX.id, lote_id: L1 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 1 }]);
    await comBloqueio([PX], async () => {
      const n = await numeros(R);
      assert.deepStrictEqual(n.fila, [1, 1], JSON.stringify(n));
      await ok(entregar(R, [pelaJanela(ids[0], 1), { item_id: ids[1], quantidade_atendida: 1 }]));
    });
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
