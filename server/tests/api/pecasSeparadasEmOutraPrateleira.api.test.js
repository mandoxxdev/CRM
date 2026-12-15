/**
 * Etapa 366 — as pecas ja separadas em OUTRA prateleira (a parte da Etapa 270, `partes_separacao_almoxarifado`) ficam guardadas tambem
 * (D (284) 1) no "Sai de" escolhido a mao por outro item da MESMA requisicao na entrega e (D (284) 2) na saida por numero de serie — a avulsa
 * (`fatiasDaSerieNaSaida`) e a parte automatica da entrega com serie (`fatiasDaSerieSemLote`).
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa366-pecas-separadas-no-sai-de-e-na-serie.md
 *
 * Executar: cd server && node tests/api/pecasSeparadasEmOutraPrateleira.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}

const ADMIN = { id: 1, nome: 'Admin', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

(async () => {
  console.log('\n=== Etapa 366: as pecas separadas em outra prateleira no "Sai de" e na serie ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: ADMIN });
  setUser(ADMIN);
  const loc = async (nome) => {
    const c = `E366${nome}-${++seq}`;
    return { id: (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, nome])).lastID, codigo: c };
  };
  const material = async ({ serie = false } = {}) => {
    const c = `E366-M${++seq}`;
    return { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_serie, controle_lote)
      VALUES (?, ?, 'UN', 0, 1, ?, 0)`, [c, `Mat ${c}`, serie ? 1 : 0])).lastID, codigo: c };
  };
  const entrar = async (m, destino, q, numeros) => {
    const r = await request(app).post(`${API}/movimentacoes/v2`).send({
      material_id: m.id, tipo: 'ENTRADA', quantidade: q, motivo: 'e366', localizacao_destino_id: destino,
      ...(numeros ? { series: numeros.map((n) => `${m.codigo}-${n}`) } : {}),
    });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  };
  const sid = async (m, n) => (await dbGet(db, 'SELECT id FROM series_almoxarifado WHERE material_id = ? AND numero = ?', [m.id, `${m.codigo}-${n}`])).id;
  const req = async (itens) => {
    const numero = `REQ-E366-${++seq}`;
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
  const saidas = async (reqId) => (await dbAll(db, `SELECT localizacao_origem_id loc, quantidade q FROM movimentacoes_almoxarifado
    WHERE requisicao_id = ? AND tipo = 'SAIDA' AND COALESCE(cancelado, 0) = 0 ORDER BY id`, [reqId])).map((x) => [x.loc, Number(x.q)]);
  const saldo = async (m, l) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id = ? AND lote_id IS NULL`, [m.id, l])).q);
  const livroDe = async (reqId) => Number((await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE requisicao_id = ?', [reqId])).n);

  // D (284) 1 — sem lote: A 3, B 3, padrao P 10. Uma requisicao, I1 8 (separa 3 de A, a origem, e 2 de B, a outra prateleira) e I2 3
  // (separado no automatico). B tem 3, e 2 delas sao do I1.
  const irmaos = async () => {
    const A = await loc('A'); const B = await loc('B'); const P = await loc('P'); const m = await material();
    await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    await entrar(m, A.id, 3); await entrar(m, B.id, 3); await entrar(m, P.id, 10);
    const r = await req([[m.id, 8], [m.id, 3]]);
    await ok(separar(r.id, [{ item_id: r.ids[0], quantidade_separada: 3, localizacao_origem_id: A.id }]));
    await ok(separar(r.id, [{ item_id: r.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    await ok(separar(r.id, [{ item_id: r.ids[1], quantidade_separada: 3 }]));
    return { A, B, P, m, r };
  };

  await test('[RN-366.01] o I2 escolhe "Sai de" B 3 (2 de B sao do I1) -> 400 antes de baixar; B 1 -> 200; o I1 entrega 5: 3 de A e 2 de B', async () => {
    const { A, B, m, r } = await irmaos();
    const antes = await livroDe(r.id);
    const x = await entregar(r.id, [{ item_id: r.ids[1], quantidade_atendida: 3, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, `${x.status} ${JSON.stringify(x.body)} saidas ${JSON.stringify(await saidas(r.id))}`);
    console.log(`      literal: ${x.body.error}`);
    assert.strictEqual(await livroDe(r.id), antes);
    assert.strictEqual(await saldo(m, B.id), 3);
    await ok(entregar(r.id, [{ item_id: r.ids[1], quantidade_atendida: 1, localizacao_origem_id: B.id }]));
    await ok(entregar(r.id, [{ item_id: r.ids[0], quantidade_atendida: 5 }]));
    assert.deepStrictEqual((await saidas(r.id)).slice(1), [[A.id, 3], [B.id, 2]]);
  });

  await test('[RN-366.02] na mesma entrega: o I1 no automatico (leva as 2 de B) e o I2 "Sai de" B 3 -> 400 antes de baixar; I2 B 1 -> 200', async () => {
    const { A, B, m, r } = await irmaos();
    const antes = await livroDe(r.id);
    const x = await entregar(r.id, [{ item_id: r.ids[0], quantidade_atendida: 5 },
      { item_id: r.ids[1], quantidade_atendida: 3, localizacao_origem_id: B.id }]);
    assert.strictEqual(x.status, 400, `${x.status} ${JSON.stringify(x.body)} saidas ${JSON.stringify(await saidas(r.id))}`);
    assert.strictEqual(await livroDe(r.id), antes);
    assert.strictEqual(await saldo(m, B.id), 3);
    await ok(entregar(r.id, [{ item_id: r.ids[0], quantidade_atendida: 5 },
      { item_id: r.ids[1], quantidade_atendida: 1, localizacao_origem_id: B.id }]));
    assert.strictEqual(await saldo(m, A.id), 0);
    assert.strictEqual(await saldo(m, B.id), 0);
  });

  await test('[RN-366.03] controle: o I1 escolhe "Sai de" B 2 (a parte dele) e o I2 "Sai de" B 1 -> 200 (a parte nao conta duas vezes)', async () => {
    const { B, m, r } = await irmaos();
    await ok(entregar(r.id, [{ item_id: r.ids[0], quantidade_atendida: 2, localizacao_origem_id: B.id },
      { item_id: r.ids[1], quantidade_atendida: 1, localizacao_origem_id: B.id }]));
    assert.strictEqual(await saldo(m, B.id), 0);
  });

  await test('[RN-366.04] controle: sem a outra prateleira (o I1 separa 5 de A), o I2 "Sai de" B 3 -> 200', async () => {
    const A = await loc('A'); const B = await loc('B'); const m = await material();
    await entrar(m, A.id, 5); await entrar(m, B.id, 3);
    const r = await req([[m.id, 5], [m.id, 3]]);
    await ok(separar(r.id, [{ item_id: r.ids[0], quantidade_separada: 5, localizacao_origem_id: A.id }]));
    await ok(separar(r.id, [{ item_id: r.ids[1], quantidade_separada: 3 }]));
    await ok(entregar(r.id, [{ item_id: r.ids[1], quantidade_atendida: 3, localizacao_origem_id: B.id }]));
    assert.strictEqual(await saldo(m, B.id), 0);
  });

  // D (284) 2 — serie sem lote, sem padrao: A 1 (A1), B 2 (B1, B2), C 1 (C1). R1 pede 3: separa 1 de A (a origem) e 2 de B (a outra prateleira).
  const comSerie = async ({ padrao = false } = {}) => {
    const A = await loc('SA'); const B = await loc('SB'); const C = await loc('SC'); const m = await material({ serie: true });
    await entrar(m, A.id, 1, ['A1']); await entrar(m, B.id, 2, ['B1', 'B2']); await entrar(m, C.id, 1, ['C1']);
    let P = null;
    if (padrao) {
      P = await loc('SP'); await entrar(m, P.id, 1, ['P1']);
      await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    }
    const r1 = await req([[m.id, 3]]);
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 1, localizacao_origem_id: A.id }]));
    await ok(separar(r1.id, [{ item_id: r1.ids[0], quantidade_separada: 2, localizacao_origem_id: B.id }]));
    return { A, B, C, P, m, r1 };
  };

  await test('[RN-366.05] saida avulsa da serie B1 (as 2 de B sao de R1; padrao P 1) -> como na origem guardada (B1626): o claim de sempre, B fica com 2', async () => {
    const { B, P, m } = await comSerie({ padrao: true });
    const x = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m.id, tipo: 'SAIDA', quantidade: 1, motivo: 'uso',
      justificativa: 'uso', serie_ids: [await sid(m, 'B1')] });
    assert.strictEqual(x.status, 201, JSON.stringify(x.body));
    assert.strictEqual(await saldo(m, B.id), 2);
    assert.strictEqual(await saldo(m, P.id), 0);
  });

  await test('[RN-366.05b] controle: a mesma saida com B livre (sem R1) -> sai de B, pela prateleira da serie', async () => {
    const B = await loc('SB'); const P = await loc('SP'); const m = await material({ serie: true });
    await entrar(m, B.id, 2, ['B1', 'B2']); await entrar(m, P.id, 1, ['P1']);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET localizacao_padrao_id = ? WHERE id = ?', [P.id, m.id]);
    const x = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m.id, tipo: 'SAIDA', quantidade: 1, motivo: 'uso',
      justificativa: 'uso', serie_ids: [await sid(m, 'B1')] });
    assert.strictEqual(x.status, 201, JSON.stringify(x.body));
    assert.deepStrictEqual([await saldo(m, B.id), await saldo(m, P.id)], [1, 1]);
  });

  await test('[RN-366.06] controle: saida avulsa da serie C1 (C livre) -> sai de C', async () => {
    const { C, m } = await comSerie();
    const x = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m.id, tipo: 'SAIDA', quantidade: 1, motivo: 'uso',
      justificativa: 'uso', serie_ids: [await sid(m, 'C1')] });
    assert.strictEqual(x.status, 201, JSON.stringify(x.body));
    assert.strictEqual(await saldo(m, C.id), 0);
  });

  await test('[RN-366.07] entrega de R2 (automatico) com a serie C1: sai de C, B fica com as 2 de R1; R1 entrega 1 de A e 2 de B', async () => {
    const { A, B, C, m, r1 } = await comSerie();
    const r2 = await req([[m.id, 1]]);
    await ok(separar(r2.id, [{ item_id: r2.ids[0], quantidade_separada: 1 }]));
    await ok(entregar(r2.id, [{ item_id: r2.ids[0], quantidade_atendida: 1, serie_ids: [await sid(m, 'C1')] }]));
    assert.deepStrictEqual(await saidas(r2.id), [[C.id, 1]]);
    assert.strictEqual(await saldo(m, B.id), 2);
    await ok(entregar(r1.id, [{ item_id: r1.ids[0], quantidade_atendida: 3, serie_ids: [await sid(m, 'A1'), await sid(m, 'B1'), await sid(m, 'B2')] }]));
    assert.strictEqual(await saldo(m, A.id), 0);
    assert.strictEqual(await saldo(m, B.id), 0);
  });

  terminou = true;
  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
