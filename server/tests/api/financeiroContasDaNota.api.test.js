/**
 * Financeiro 2 (Etapa 373; B1832/B1833) — o vencimento e as parcelas da conta que nasce da nota, pela condicao de pagamento do pedido.
 *   RN-F2.01 o reconhecedor so aceita as formas claras; RN-F2.02 conta da emissao; RN-F2.03 centavos exatos;
 *   RN-F2.04 nao reconhecida: dia da entrada, observacao e aviso; RN-F2.05 retomada sem duplicar e sem meia lista.
 * Executar: cd server && node tests/api/financeiroContasDaNota.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { diasDaCondicao, parcelasDaNota } = require('../../services/financeiro/condicaoPagamento');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); }
}
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO'); process.exitCode = 1; } });
const ADMIN = { id: 1, nome: 'Adm F2', role: 'admin' };

(async () => {
  console.log('\n=== Financeiro 2: as contas da nota ===\n');

  await test('[RN-F2.01] as formas aceitas', async () => {
    const aceita = {
      '28 ddl': [28], '28DDL': [28], '45 D.D.L.': [45], '45 d.d.l': [45], '30 dias': [30], '30 DIAS': [30], '1 dia': [1], '28 DD': [28], '28/56 DDL': [28, 56],
      '30/60/90': [30, 60, 90], '30 / 60 / 90 dias': [30, 60, 90], '30, 60 e 90 dias': [30, 60, 90], '28-56-84 ddl': [28, 56, 84], '28 ddl / 56 ddl': [28, 56],
      '10/12 ddl': [10, 12], '7/14/21': [7, 14, 21], '15/30': [15, 30], '7/14 dias': [7, 14], 'À vista': [0], 'A VISTA': [0], 'avista': [0], 'Boleto 28 DDL': [28], '30/60 dias no boleto': [30, 60],
      '28 dias da emissão da nota': [28], ' 30  dias. ': [30],
    };
    for (const [t, d] of Object.entries(aceita)) assert.deepStrictEqual(diasDaCondicao(t), d, t);
  });

  await test('[RN-F2.01] o ambiguo nao vira data', async () => {
    for (const t of [null, undefined, '', ' ', 30, '30', '10/12', '12/26', '10/20', '05/10/12', '15/10/2026', '2026-12-15', '30%', '30% + 30 dias', '50/50', '60/30', '30/30', '30/60/45', '0', '0/30',
      'entrada + 30/60', '30 dias da entrega', '30 dias após o recebimento', '3x', '3x 30/60/90', '30/60/90 com 5% desconto', 'Boleto', 'PIX', 'Cartão de crédito',
      'À vista com desconto', 'antecipado', '28 ddl fora o mês', '400 dias', '1.000 dias', '30 dias ou à vista', '30//60 dias', '/30 dias', '30/60/', '-30 dias', '1/2 dias úteis', 'todo dia 10', '30 dias + 2']) {
      assert.strictEqual(diasDaCondicao(t), null, JSON.stringify(t));
    }
  });

  await test('[RN-F2.02/03] conta da emissao; a sobra dos centavos vai na ultima; a vista vence na entrada', async () => {
    const p = (total, condicao, emissao = '2026-01-30', entrada = '2026-02-05') => parcelasDaNota({ total, condicao, emissao, entrada });
    assert.deepStrictEqual(p(100, '30/60/90'), { parcelas: [{ vencimento: '2026-03-01', valor: 33.33 }, { vencimento: '2026-03-31', valor: 33.33 }, { vencimento: '2026-04-30', valor: 33.34 }], conferir: false });
    assert.deepStrictEqual(p(1234.57, '28 ddl').parcelas, [{ vencimento: '2026-02-27', valor: 1234.57 }]);
    assert.deepStrictEqual(p(10, 'à vista'), { parcelas: [{ vencimento: '2026-02-05', valor: 10 }], conferir: false });
    for (const total of [0.07, 19.99, 1000.01, 98765.43, 0.3]) {
      const x = p(total, '10/20/30/40/50/60/70 dias').parcelas;
      assert.strictEqual(x.length, 7);
      assert.strictEqual(x.reduce((s, y) => s + Math.round(y.valor * 100), 0), Math.round(total * 100), String(total));
      assert.ok(x.every((y) => y.valor > 0));
    }
    const naEntrada = { parcelas: [{ vencimento: '2026-02-05', valor: 100 }], conferir: true };
    assert.deepStrictEqual(p(100, 'Boleto'), naEntrada);
    assert.deepStrictEqual(p(100, '30 dias', '2026-02-06'), naEntrada, 'emissao depois da entrada: alguma das duas datas esta errada');
    assert.deepStrictEqual(p(100, '30 dias', '30/01/2026'), naEntrada, 'emissao ilegivel');
    assert.deepStrictEqual(p(0.02, '10/20/30 dias'), { parcelas: [{ vencimento: '2026-02-05', valor: 0.02 }], conferir: true });
  });

  const { app, db, close } = await createTestApp({ user: ADMIN });
  await dbRun(db, `CREATE TABLE IF NOT EXISTS contas_pagar (id INTEGER PRIMARY KEY AUTOINCREMENT, descricao TEXT NOT NULL, fornecedor TEXT, valor REAL NOT NULL, data_vencimento DATE,
    data_pagamento DATE, status TEXT DEFAULT 'pendente', categoria TEXT, observacoes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  const antiga = (await dbRun(db, "INSERT INTO contas_pagar (descricao, valor, data_vencimento) VALUES ('NF ANTIGA', 5, '2026-01-01')")).lastID;
  const mat = (await dbRun(db, "INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES ('F2-M', 'Mat F2', 'UN', 0, 1)")).lastID;
  let seq = 0;
  const nota = async (condicao, { valor = 100, pedido = true } = {}) => {
    seq += 1;
    const ped = pedido ? (await dbRun(db, 'INSERT INTO pedidos_compra (numero, condicao_pagamento) VALUES (?, ?)', [`PC-F2-${seq}`, condicao])).lastID : null;
    const id = (await dbRun(db, `INSERT INTO recebimentos_material_almoxarifado (numero, status, nota_fiscal, fornecedor_nome, data_emissao_nf, data_entrada_nf, valor_total_nota, pedido_compra_id)
      VALUES (?, 'EM_ENTRADA_NF', ?, 'ACO SA', '2026-08-01', '2026-08-04', ?, ?)`, [`REC-F2-${seq}`, `F2${seq}`, valor, ped])).lastID;
    await dbRun(db, 'INSERT INTO recebimentos_material_itens_almoxarifado (recebimento_id, material_id, quantidade_esperada, quantidade_recebida) VALUES (?,?,1,1)', [id, mat]);
    return id;
  };
  const processar = (id) => request(app).post(`/api/almoxarifado/recebimentos/${id}/processar`).send({});
  const contas = (id) => dbAll(db, 'SELECT * FROM contas_pagar WHERE recebimento_id = ? ORDER BY id', [id]);

  try {
    await test('[RN-F2.04] 30/60/90 pela rota: tres contas ligadas ao recebimento; a resposta e o detalhe dizem quantas; sem aviso', async () => {
      const id = await nota('30/60/90');
      const r = await processar(id);
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      const c = await contas(id);
      assert.deepStrictEqual(c.map((x) => [x.descricao, x.valor, x.data_vencimento, x.status]), [
        [`NF F2${seq} — REC-F2-${seq} (1/3)`, 33.33, '2026-08-31', 'pendente'], [`NF F2${seq} — REC-F2-${seq} (2/3)`, 33.33, '2026-09-30', 'pendente'], [`NF F2${seq} — REC-F2-${seq} (3/3)`, 33.34, '2026-10-30', 'pendente']]);
      assert.ok(c.every((x) => x.observacoes.includes('Condição: 30/60/90') && !x.observacoes.includes('Conferir')));
      assert.deepStrictEqual([r.body.contas_pagar_id, r.body.contas_pagar.map((x) => x.id), 'aviso_vencimento' in r.body], [c[0].id, c.map((x) => x.id), false]);
      const d = await request(app).get(`/api/almoxarifado/recebimentos/${id}`);
      assert.deepStrictEqual([d.body.contas_pagar_id, d.body.contas_pagar_quantidade], [c[0].id, 3]);
      // cada parcela e "de nota" no Financeiro, nao so a primeira
      for (const x of c) {
        assert.strictEqual((await request(app).get(`/api/financeiro/contas-pagar/${x.id}`)).body.de_nota, true);
        assert.strictEqual((await request(app).put(`/api/financeiro/contas-pagar/${x.id}`).send({ valor: 1 })).status, 409);
      }
    });

    await test('[RN-F2.04] 28 ddl: uma conta, sem numero de parcela; a resposta so com as chaves de sempre', async () => {
      const id = await nota('28 ddl');
      const r = await processar(id);
      const c = await contas(id);
      assert.deepStrictEqual(c.map((x) => [x.descricao, x.valor, x.data_vencimento]), [[`NF F2${seq} — REC-F2-${seq}`, 100, '2026-08-29']]);
      assert.deepStrictEqual(r.body, { success: true, status: 'PROCESSADO', contas_pagar_id: c[0].id });
    });

    await test('[RN-F2.04] nao reconhecida, pedido sem condicao e nota sem pedido: dia da entrada, observacao e aviso com o motivo', async () => {
      const fim = ' Acerte em Financeiro → Contas a Pagar.';
      const inicio = 'Confira o vencimento da conta a pagar: ficou em 04/08/2026, o dia da entrada, porque ';
      for (const [args, motivo] of [
        [['Boleto'], 'a condição de pagamento do pedido ("Boleto") não diz o prazo de forma clara.'],
        [[null], 'o pedido de compra está sem condição de pagamento.'],
        [[null, { pedido: false }], 'a nota não está ligada a um pedido de compra.'],
      ]) {
        const id = await nota(...args);
        const r = await processar(id);
        const [c, ...mais] = await contas(id);
        assert.deepStrictEqual([mais.length, c.data_vencimento, c.valor, /Conferir o vencimento$/.test(c.observacoes)], [0, '2026-08-04', 100, true]);
        assert.strictEqual(r.body.aviso_vencimento, inicio + motivo + fim);
      }
    });

    await test('[RN-F2.05] o processamento que cai depois das contas: a retomada reencontra as mesmas tres', async () => {
      const id = await nota('30/60/90', { valor: 90 });
      const run = db.run;
      let armado = true;
      db.run = function gancho(sql, ...resto) {
        if (armado && /status = 'PROCESSADO'/.test(sql)) { armado = false; const cb = resto[resto.length - 1]; return cb.call({}, new Error('caiu aqui')); }
        return run.call(db, sql, ...resto);
      };
      try { assert.strictEqual((await processar(id)).status >= 400, true); } finally { db.run = run; }
      assert.strictEqual(armado, false);
      const antes = await contas(id);
      assert.strictEqual(antes.length, 3, 'as contas ja estavam la quando caiu');
      const r = await processar(id);
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.deepStrictEqual((await contas(id)).map((x) => x.id), antes.map((x) => x.id));
      assert.strictEqual(r.body.contas_pagar_id, antes[0].id);
    });

    await test('[RN-F2.05] uma parcela que falha derruba todas (nunca meia lista); repetir cria as tres', async () => {
      const id = await nota('30/60/90', { valor: 60 });
      await dbRun(db, "CREATE TRIGGER f2 BEFORE INSERT ON contas_pagar WHEN NEW.descricao LIKE '%(3/3)' BEGIN SELECT RAISE(ABORT, 'x'); END");
      assert.ok((await processar(id)).status >= 400);
      assert.strictEqual((await contas(id)).length, 0);
      await dbRun(db, 'DROP TRIGGER f2');
      assert.strictEqual((await processar(id)).status, 200);
      assert.deepStrictEqual((await contas(id)).map((x) => x.valor), [20, 20, 20]);
    });

    await test('dois cliques em Processar: um passa, e so um jogo de parcelas; a conta antiga nao mudou', async () => {
      const id = await nota('30/60 dias');
      const rs = await Promise.all([processar(id), processar(id)]);
      assert.strictEqual(rs.filter((r) => r.status === 200).length, 1);
      assert.strictEqual((await contas(id)).length, 2);
      const a = await dbGet(db, 'SELECT * FROM contas_pagar WHERE id = ?', [antiga]);
      assert.deepStrictEqual([a.valor, a.data_vencimento, a.recebimento_id], [5, '2026-01-01', null]);
    });
  } finally { await close(); }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
