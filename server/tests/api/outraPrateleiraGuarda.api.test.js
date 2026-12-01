/**
 * Etapa 284 — a peca separada de outra prateleira fica guardada (D (270) 1, B1669/B1670). As OUTRAS prateleiras da caixa de um item
 * (`partes_separacao_almoxarifado`, Etapa 270) entram na mesma conta de "separado para outra requisicao" que a origem do item ja usa —
 * so contra OUTRAS requisicoes.
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa284-outra-prateleira-guarda.md
 *
 * Executar: cd server && node tests/api/outraPrateleiraGuarda.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const requisitionService = require('../../services/almoxarifado/requisitionService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ')}`); });
}

const ADMIN = { id: 1, nome: 'Admin', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

(async () => {
  console.log('\n=== Etapa 284: a peca separada de outra prateleira fica guardada ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: ADMIN });
  setUser(ADMIN);
  const API = '/api/almoxarifado';
  const loc = async (nome) => {
    const c = `E284${nome}-${++seq}`;
    return { id: (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, nome])).lastID, codigo: c };
  };
  const material = async ({ lote = false } = {}) => {
    const c = `E284-M${++seq}`;
    return { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_serie, controle_lote)
      VALUES (?, ?, 'UN', 0, 1, 0, ?)`, [c, `Mat ${c}`, lote ? 1 : 0])).lastID, codigo: c };
  };
  const entrar = async (m, destino, q, lote) => {
    const r = await request(app).post(`${API}/movimentacoes/v2`).send({
      material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'e284', localizacao_destino_id: destino, ...(lote ? { lote } : {}),
    });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?', [m, codigo])).id;
  const req = async (itens) => {
    const numero = `REQ-E284-${++seq}`;
    const r = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [numero])).lastID;
    const ids = [];
    for (const [m, q] of itens) {
      ids.push((await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado
        (requisicao_id, material_id, quantidade_solicitada, quantidade_separada, quantidade_entregue, quantidade_atendida)
        VALUES (?,?,?,0,0,0)`, [r, m, q])).lastID);
    }
    return { id: r, ids, numero };
  };
  const separar = (reqId, itens) => request(app).put(`${API}/requisicoes/${reqId}/separacao`).send({ itens_separados: itens });
  const entregar = (reqId, itens) => request(app).put(`${API}/requisicoes/${reqId}/entregar`).send({ itens_atendidos: itens });
  const ok = async (p) => { const r = await p; assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r; };
  const saidas = async (reqId) => (await dbAll(db, `SELECT localizacao_origem_id loc, lote_id lote, quantidade q FROM movimentacoes_almoxarifado
    WHERE requisicao_id = ? AND tipo = 'SAIDA' AND COALESCE(cancelado, 0) = 0 ORDER BY id`, [reqId])).map((x) => [x.loc, x.lote, Number(x.q)]);
  const saldo = async (m, l, lote = null) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [m, l, lote])).q);
  const livroDe = async (reqId) => Number((await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE requisicao_id = ?', [reqId])).n);
  const saldosSaiDe = async (m, rq) => (await ok(request(app).get(`${API}/estoque/${m}/saldos${rq ? `?requisicao_id=${rq}` : ''}`))).body;
  // Base (sem lote): A 3, B 3, padrao P 10. R1 pede 8; separa 3 de A (a origem) e 2 de B (a outra prateleira).
  const base = async ({ a = 3, b = 3, p = 10, padrao = true } = {}) => {
    const A = await loc('A'); const B = await loc('B'); const P = await loc('P'); const m = await material();
    if (padrao) await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    await entrar(m.id, A.id, a); await entrar(m.id, B.id, b); if (p) await entrar(m.id, P.id, p);
    const r1 = await req([[m.id, 8]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    return { A, B, P, m, r1 };
  };

  await test('[RN-284.01] R2 separa 2 de B (R1 separou 2 de la; B tem 3) -> 400 com a frase do separado para outra requisicao; 1 -> 200', async () => {
    const { B, m, r1 } = await base();
    const r2 = await req([[m.id, 3]]);
    const x = await separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    assert.ok(x.body.error.includes(r1.numero), x.body.error);
    console.log(`      literal: ${x.body.error}`);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]));
  });

  await test('[RN-284.02] o "Sai de": B com separado_outras 2 e sobra 1 para R2 e sem requisicao; para R1 a parte dela nao conta', async () => {
    const { B, m, r1 } = await base();
    const r2 = await req([[m.id, 3]]);
    const linhaB = (rows) => rows.find((s) => Number(s.localizacao_id) === B.id);
    assert.deepStrictEqual([linhaB(await saldosSaiDe(m.id, r2.id)).separado_outras, linhaB(await saldosSaiDe(m.id, r2.id)).sobra], [2, 1]);
    assert.deepStrictEqual([linhaB(await saldosSaiDe(m.id)).separado_outras, linhaB(await saldosSaiDe(m.id)).sobra], [2, 1]);
    assert.deepStrictEqual([linhaB(await saldosSaiDe(m.id, r1.id)).separado_outras, linhaB(await saldosSaiDe(m.id, r1.id)).sobra], [0, 3]);
  });

  await test('[RN-284.03] R2 separado no automatico; entregar escolhendo B 2 -> 400, nada baixado; B 1 -> 200', async () => {
    const { B, m } = await base();
    const r2 = await req([[m.id, 3]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 3 }]));
    const antes = await livroDe(r2.id);
    const x = await entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 2, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    console.log(`      literal: ${x.body.error}`);
    assert.strictEqual(await livroDe(r2.id), antes);
    assert.strictEqual(await saldo(m.id, B.id), 3);
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 1, localizacao_origem_id: B.id }]));
  });

  await test('[RN-284.04] sem lote: o automatico de R2 nao leva as 2 de R1 em B; R1 entrega 5 -> 3 de A e 2 de B', async () => {
    // sem padrao: o claim de hoje tira da maior linha (B 5)
    const { A, B, m, r1 } = await base({ a: 3, b: 5, p: 0, padrao: false });
    const C = await loc('C'); await entrar(m.id, C.id, 3);
    const r2 = await req([[m.id, 4]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 4 }]));
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 4 }]));
    assert.ok(await saldo(m.id, B.id) >= 2, `B ficou com ${await saldo(m.id, B.id)}: ${JSON.stringify(await saidas(r2.id))}`);
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, null, 3], [B.id, null, 2]]);
  });

  await test('[RN-284.05] com lote: o automatico de R2 nao leva as 2 de R1 em (B, L1); R1 entrega 5 -> 3 de (A, L1) e 2 de (B, L1)', async () => {
    const A = await loc('LA'); const B = await loc('LB'); const C = await loc('LC'); const m = await material({ lote: true }); const c = `L1-${seq}`;
    await entrar(m.id, A.id, 3, c); await entrar(m.id, B.id, 5, c); await entrar(m.id, C.id, 3, c);
    const l1 = await loteId(m.id, c);
    const r1 = await req([[m.id, 8]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id, lote_id: l1 }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id, lote_id: l1 }]));
    const r2 = await req([[m.id, 4]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 4 }]));
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 4 }]));
    assert.ok(await saldo(m.id, B.id, l1) >= 2, `B ficou com ${await saldo(m.id, B.id, l1)}: ${JSON.stringify(await saidas(r2.id))}`);
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, l1, 3], [B.id, l1, 2]]);
  });

  await test('[RN-284.06] so a parte efetiva: R1 entrega 4 (B fica 2, a parte 1) -> R2 2 de B 400, 1 de B 200; R1 cancelada -> R2 separa 2', async () => {
    const { B, m, r1 } = await base();
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 4 }]));
    assert.strictEqual(await saldo(m.id, B.id), 2);
    const r2 = await req([[m.id, 3]]);
    const x = await separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]));
    const y = await base();
    const r3 = await req([[y.m.id, 3]]);
    assert.strictEqual((await separar(r3.id, [{ item_id: r3.ids[0], quantidade_separada: 2, localizacao_origem_id: y.B.id }])).status, 400);
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status = 'CANCELADO' WHERE id = ?", [y.r1.id]);
    await ok(separar(r3.id, [{ item_id: r3.ids[0], quantidade_separada: 2, localizacao_origem_id: y.B.id }]));
  });

  await test('[RN-284.06] a guarda le a parte limitada a caixa (a regua da 270), nao o numero gravado: gravado 5 com a caixa deixando 2', async () => {
    // nenhuma porta grava hoje a parte acima da caixa (quem encolhe a caixa regrava, B1644) — o dado e forcado para provar a regua de leitura
    const { B, m, r1 } = await base();
    await dbRun(db, 'UPDATE partes_separacao_almoxarifado SET quantidade = 5 WHERE item_requisicao_id = ?', [r1.ids[0]]);
    const r2 = await req([[m.id, 3]]);
    assert.strictEqual((await separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }])).status, 400);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]));
  });

  await test('[RN-284.07] nao vale contra a propria requisicao: o 2o item de R1 separa 1 de B (200); R1 entrega tudo de A e B', async () => {
    const A = await loc('OA'); const B = await loc('OB'); const m = await material();
    await entrar(m.id, A.id, 3); await entrar(m.id, B.id, 3);
    const r1 = await req([[m.id, 5], [m.id, 1]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[1], quantidade_separada: 1, localizacao_origem_id: B.id }]));
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }, { item_id: r1.ids[1], quantidade_atendida: 1 }]));
    assert.deepStrictEqual([await saldo(m.id, A.id), await saldo(m.id, B.id)], [0, 0]);
  });

  await test('[RN-284.07] a parte de R1 nao se desconta da propria entrega: R1 entrega 3 escolhendo A; depois um clique 2 -> as 2 saem de B', async () => {
    // a origem sai inteira na 1a entrega (a caixa fica so com a parte de B): na 2a, a '2p' le o livre de B sem a guarda da propria parte
    const { A, B, m, r1 } = await base();
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 3, localizacao_origem_id: A.id }]));
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 2 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, null, 3], [B.id, null, 2]]);
    assert.strictEqual(await saldo(m.id, B.id), 1);
  });

  await test('[RN-284.08] a dica da Fila de R2 nao manda buscar em B as pecas de R1 (B livre 3, C livre 4 -> C)', async () => {
    const { B, m } = await base({ a: 3, b: 5, p: 0, padrao: false });
    const C = await loc('C'); await entrar(m.id, C.id, 4);
    const r2 = await req([[m.id, 3]]);
    const it = (await ok(request(app).get(`${API}/requisicoes/${r2.id}/sugestao-coleta`))).body.itens[0];
    assert.ok(it.pegar_em, JSON.stringify(it));
    assert.strictEqual(it.pegar_em.localizacao_codigo, C.codigo, JSON.stringify(it.pegar_em));
    assert.notStrictEqual(it.pegar_em.localizacao_id, B.id);
  });

  await test('[RN-284.09] o Bloquear do lote nao oferece como livres as pecas de R1 em (B, L1)', async () => {
    const A = await loc('BA'); const B = await loc('BB'); const C = await loc('BC'); const D = await loc('BD');
    const m = await material({ lote: true }); const c1 = `B1-${seq}`; const c2 = `B2-${seq}`;
    await entrar(m.id, A.id, 3, c1); await entrar(m.id, B.id, 4, c1); await entrar(m.id, C.id, 3, c1); await entrar(m.id, D.id, 10, c2);
    const l1 = await loteId(m.id, c1);
    const r1 = await req([[m.id, 8]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id, lote_id: l1 }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id, lote_id: l1 }]));
    const r = await ok(request(app).get(`${API}/materiais/${m.id}/lotes-para-bloquear`));
    const l = r.body.lotes.find((x) => x.lote_id === l1);
    assert.strictEqual(l.livre, 5, JSON.stringify(r.body));
  });

  await test('[RN-284.10] integracao pela rota: R2 recusado em B; R1 entrega (3 de A, 2 de B); R2 separa de B livre; excluir R1 devolve A e B', async () => {
    const { A, B, P, m, r1 } = await base();
    const r2 = await req([[m.id, 3]]);
    assert.strictEqual((await separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 3, localizacao_origem_id: B.id }])).status, 400);
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, null, 3], [B.id, null, 2]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]));
    const x = await request(app).delete(`${API}/requisicoes/${r1.id}`).send({ justificativa: 'e284' });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    assert.deepStrictEqual([await saldo(m.id, A.id), await saldo(m.id, B.id), await saldo(m.id, P.id)], [3, 3, 10]);
  });

  await test('[RN-284.10] pelo SERVICO: separarRequisicao de R2 em B recusa enquanto R1 guarda; entregarRequisicao de R1 tira de A e B', async () => {
    const { A, B, m, r1 } = await base();
    const r2 = await req([[m.id, 3]]);
    await assert.rejects(
      requisitionService.separarRequisicao(db, r2.id, [{ item_id: r2.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }], ADMIN),
      (e) => e.status === 400 && e.message.includes(r1.numero),
    );
    await requisitionService.entregarRequisicao(db, r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }], ADMIN);
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, null, 3], [B.id, null, 2]]);
    await requisitionService.separarRequisicao(db, r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }], ADMIN);
  });

  // ── Fase 2 (revisor fresco) ───────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-284.11] parte de R1 num lote diferente da origem, o resto do lote sem endereco: a entrega de R2 e recusada pela E2, nada baixado', async () => {
    // Fase 2, achado 1: a parte transforma L1 em lote com guarda e o automatico pula a linha sem endereco; sem a parte na E2 a falta ia
    // sem lote (linha -3, so no 704b7749). Fase 5, achado 1 (B1672): ANTES da etapa (464b3612) a entrega de R2 passava, tirando da linha
    // sem endereco (sem tocar B) — esta recusa e nova; e a regra que ja valia para a ORIGEM de R1 no mesmo lote (declarada, D (284) 6).
    const A = await loc('EA'); const B = await loc('EB'); const m = await material({ lote: true }); const c0 = `L0-${seq}`; const c1 = `L1-${seq}`;
    await entrar(m.id, A.id, 3, c0); await entrar(m.id, B.id, 2, c1);
    const l0 = await loteId(m.id, c0); const l1 = await loteId(m.id, c1);
    await dbRun(db, `INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?, NULL, ?, 3)`, [m.id, l1]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + 3 WHERE id = ?', [m.id]);
    await dbRun(db, 'UPDATE lotes_almoxarifado SET quantidade_atual = COALESCE(quantidade_atual, 0) + 3 WHERE id = ?', [l1]).catch(() => {});
    const r1 = await req([[m.id, 5]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id, lote_id: l0 }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id, lote_id: l1 }]));
    const r2 = await req([[m.id, 3]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 3 }]));
    const semLoteAntes = Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND lote_id IS NULL', [m.id])).q);
    const x = await entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 3 }]);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    assert.ok(x.body.error.includes(r1.numero) && x.body.error.includes(c1), x.body.error);
    console.log(`      literal: ${x.body.error}`);
    assert.strictEqual(await livroDe(r2.id), 0);
    assert.strictEqual(Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND lote_id IS NULL', [m.id])).q), semLoteAntes);
    // R1 entrega a caixa: 3 de (A, L0) e 2 de (B, L1)
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, l0, 3], [B.id, l1, 2]]);
  });

  await test('[RN-284.12] a propria requisicao nao separa de B mais do que B tem: parte 2 + irmao 1 em B (3) -> a 2a rodada de B do item 1 e recusada', async () => {
    // achado 2 (D (270) 7): sem semear as outras prateleiras da propria requisicao, a parte ia a 3 e R1 guardava 4 em B com 3 fisicos
    const A = await loc('IA'); const B = await loc('IB'); const P = await loc('IP'); const m = await material();
    await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    await entrar(m.id, A.id, 3); await entrar(m.id, B.id, 3); await entrar(m.id, P.id, 10);
    const r1 = await req([[m.id, 8], [m.id, 1]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[1], quantidade_separada: 1, localizacao_origem_id: B.id }]));
    const x = await separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    console.log(`      literal: ${x.body.error}`);
    // a guarda de R1 em B continua 3 (2 + 1): R2 nao separa nada de B
    const r2 = await req([[m.id, 1]]);
    assert.strictEqual((await separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }])).status, 400);
    const linhaB = (await saldosSaiDe(m.id, r2.id)).find((s) => Number(s.localizacao_id) === B.id);
    assert.deepStrictEqual([linhaB.separado_outras, linhaB.sobra], [3, 0]);
  });

  await test('[RN-284.13] padrao bloqueada: a conferencia e a baixa sem lote leem a mesma guarda (fatias por endereco) -> 200, B 3 e C 1', async () => {
    // achado 5: a previa da padrao bloqueada (277/278) e a baixa sem lote tem de mandar a mesma requisicao; divergindo, uma recusa ou a
    // baixa vai ao motor sem endereco depois da previa passar
    const A = await loc('PA'); const B = await loc('PB'); const C = await loc('PC'); const P = await loc('PP'); const m = await material();
    await entrar(m.id, A.id, 3); await entrar(m.id, B.id, 5); await entrar(m.id, C.id, 3);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    const r1 = await req([[m.id, 8]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    const r2 = await req([[m.id, 4]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 4 }]));
    await dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = 1 WHERE id = ?', [P.id]);
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 4 }]));
    assert.deepStrictEqual(await saidas(r2.id), [[B.id, null, 3], [C.id, null, 1]]);
  });

  // ── Fase 5 (revisor fresco, sondas executadas) ─────────────────────────────────────────────────────────────────────────────────
  await test('[RN-284.14] a 2p de R1 nao leva a outra prateleira de R3 no mesmo lugar: B 3 (R1 2, R3 1), saida avulsa de 1 -> R1 tira 1 de B', async () => {
    // Fase 5, achado 2: sem a requisicao no livreDaParteNaEntrega a 2p de R1 levava as 2 e B ia a 0 (a peca de R3 junto)
    const { A, B, m, r1 } = await base();
    const C = await loc('C'); await entrar(m.id, C.id, 3);
    const r3 = await req([[m.id, 2]]);
    await ok(separar(r3.id, [{ item_id: r3.ids[0], quantidade_separada: 1, localizacao_origem_id: C.id }]));
    await ok(separar(r3.id, [{ item_id: r3.ids[0], quantidade_separada: 1, localizacao_origem_id: B.id }]));
    const s = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m.id, tipo: 'SAIDA', quantidade: 1, motivo: 'e284',
      justificativa: 'e284 saida avulsa', localizacao_origem_id: B.id });
    assert.strictEqual(s.status, 201, JSON.stringify(s.body));
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual((await saidas(r1.id)).slice(0, 2), [[A.id, null, 3], [B.id, null, 1]]);
    assert.strictEqual(await saldo(m.id, B.id), 1);
  });

  await test('[RN-284.15] R2 entrega escolhendo so o lote L1: sai das prateleiras do lote sem as 2 de R1 em B; R1 entrega 3 de A e 2 de B', async () => {
    // Fase 5, achado 3: sem a requisicao no fatiasDoSoLote a entrega de R2 tirava 5 de B (as 2 de R1 junto)
    const A = await loc('SA'); const B = await loc('SB'); const C = await loc('SC'); const m = await material({ lote: true }); const c = `S1-${seq}`;
    await entrar(m.id, A.id, 3, c); await entrar(m.id, B.id, 5, c); await entrar(m.id, C.id, 3, c);
    const l1 = await loteId(m.id, c);
    const r1 = await req([[m.id, 8]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id, lote_id: l1 }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id, lote_id: l1 }]));
    const r2 = await req([[m.id, 6]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 6 }]));
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 6, lote_id: l1 }]));
    assert.strictEqual(await saldo(m.id, B.id, l1), 2, JSON.stringify(await saidas(r2.id)));
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual(await saidas(r1.id), [[A.id, l1, 3], [B.id, l1, 2]]);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
