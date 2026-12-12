/**
 * Etapa 336 (RN-PC.18, 5a parte; RN-336.01 a .14) — o estorno da nota depois que a requisicao usou a reserva da OS ou do departamento na
 * aprovacao (limite B137). A reserva da aprovacao nasce repartida por nota (a marca `recebimento_id`), e o estorno da nota a solta como
 * solta a da chegada. Plano: docs/superpowers/plans/2026-12-12-compras-etapa336-estorno-apos-conversao.md
 *
 * Pelas ROTAS (pedido dividido / pedido com OS no cabecalho, nota pelas seis portas, requisicao, `/aprovar`, `/aprovar-valor`, aprovacao
 * automatica, separar, `POST /movimentacoes/:id/cancelar`) e pelo SERVICO (`prepararPosAprovacao` + `desfazerReservas`; as funcoes puras).
 *
 * Executar: cd server && node tests/api/estornoAposConversao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const stockService = require('../../services/almoxarifado/stockService');
const trava = require('../../services/almoxarifado/travaPorMaterial');
const { ensureSetoresRequisicao } = require('../../services/almoxarifado/sectorMaterialService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3361, nome: 'Admin E336', role: 'admin', is_superadmin: 1, email: 'e336a@test.com' };
const SOL = { id: 3362, nome: 'Solicitante E336', role: 'admin', is_superadmin: 1, email: 'e336s@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E336';

(async () => {
  console.log('\n=== Etapa 336: o estorno da nota depois da conversao na aprovacao ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  const as = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...ADMIN }); } };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-12')`);
  await ensureSetoresRequisicao(db);
  await dbRun(db, "INSERT INTO setores_requisicao_almoxarifado (nome, ativo, tipo_setor, extra, ordem) VALUES (?, 1, 'ambos', 1, 99)", [PINTURA]);
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E336')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E336','33633633000136','ativo')")).lastID;

  let seq = 0;
  const novaOs = async () => {
    seq += 1;
    const numero = `E336-${seq}`;
    const id = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, 'em_andamento')", [numero, cli])).lastID;
    return { id, numero };
  };
  const material = async () => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?)`, [`E336-M${seq}`, `Mat E336 ${seq}`, forn])).lastID;
  };
  const entradaManual = async (m, q) => {
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'setup e336' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
  };
  // pedido com destinos na linha (item dividido) ou com a OS no cabecalho
  const pedido = async (m, q, { destinos = null, osId = null } = {}) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', ...(osId ? { os_id: osId } : {}),
      itens: [{ material_id: m, quantidade: q, valor_unitario: 1, ...(destinos ? { destinos } : {}) }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linha: (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id };
  };
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  const receber = async (ped, m, q) => {
    seq += 1;
    const itens = [{ material_id: m, pedido_item_id: ped.linha, quantidade: q, quantidade_recebida: q }];
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: ped.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${id}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao });
      assert.strictEqual(r.status, 200, acao + JSON.stringify(r.body));
    }
    const f = await request(app).put(`${API}/recebimentos/${id}/fiscal`).send({
      nota_fiscal: `NF-E336-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E336',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: q, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const movEntrada = (rec) => dbGet(db, "SELECT * FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA'", [rec]);
  const estornar = async (rec) => request(app).post(`${API}/movimentacoes/${(await movEntrada(rec)).id}/cancelar`).send({ motivo: 'estorno e336' });
  const numeroRec = async (rec) => (await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [rec])).numero;
  const numeroReq = async (R) => (await dbGet(db, 'SELECT numero FROM requisicoes_almoxarifado WHERE id = ?', [R])).numero;
  const st = async (R) => (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status;
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m) => (await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  // as reservas ATIVAS da requisicao: [quantidade, recebimento_id] na ordem de criacao
  const partesReq = async (R) => (await ativas('requisicao_id = ?', [R])).map((r) => [saldo(r), r.recebimento_id]);
  const holdReq = async (R) => (await ativas('requisicao_id = ?', [R])).reduce((s, r) => s + saldo(r), 0);
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  const criar = async (m, q, { departamento = null, os = 'OS-QUALQUER' } = {}) => as(SOL, async () => {
    const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: os, ...(departamento ? { departamento } : {}),
      itens: [{ material_id: m, quantidade: q }] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  });
  const aprovar = async (id) => {
    const r = await request(app).put(`${API}/requisicoes/${id}/aprovar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const doDepartamento = async (m, q) => { // reserva da Pintura de q, pela chegada da nota do pedido dividido
    const rec = await receber(await pedido(m, q, { destinos: [dSetor(PINTURA, q)] }), m, q);
    assert.strictEqual(await doSetor(m), q, 'premissa: a chegada reservou para o departamento');
    return rec;
  };

  // ══════════════ RN-336.05 (puro) ══════════════
  await test('[RN-336.05] puro: pedacos A 3 e B 2 com aReservar 4 -> fica A 3 e B 1, o excesso (B 1) volta; partes A 3, B 1, sem livre', async () => {
    const conv = [{ reserva_id: 1, quantidade: 3, recebimento_id: 10, setor_destino: 'X' }, { reserva_id: 2, quantidade: 2, recebimento_id: 20, setor_destino: 'X' }];
    const { ficou, excesso } = requisitionService.ficouDaConversao(conv, 4);
    assert.deepStrictEqual(ficou.map((c) => [c.recebimento_id, c.quantidade]), [[10, 3], [20, 1]]);
    assert.deepStrictEqual(excesso.map((c) => [c.recebimento_id, c.quantidade]), [[20, 1]]);
    assert.deepStrictEqual(requisitionService.partesPorNota(ficou, 4), [{ recebimento_id: 10, quantidade: 3 }, { recebimento_id: 20, quantidade: 1 }]);
    // dois pedacos da mesma nota somam; o livre vai por ultimo, sem marca; 0,1 + 0,2 = 0,3 sem resto de ponto flutuante
    assert.deepStrictEqual(requisitionService.partesPorNota([{ quantidade: 1, recebimento_id: 7 }, { quantidade: 2, recebimento_id: 7 }], 5),
      [{ recebimento_id: 7, quantidade: 3 }, { recebimento_id: null, quantidade: 2 }]);
    assert.deepStrictEqual(requisitionService.partesPorNota([{ quantidade: 0.1, recebimento_id: 7 }, { quantidade: 0.2, recebimento_id: 8 }], 0.3),
      [{ recebimento_id: 7, quantidade: 0.1 }, { recebimento_id: 8, quantidade: 0.2 }]);
    assert.deepStrictEqual(requisitionService.partesPorNota([], 4), [{ recebimento_id: null, quantidade: 4 }]);
  });

  // ══════════════ RN-336.01 / .04 ══════════════
  await test('[RN-336.01, RN-336.04] Pintura 4 (nota A) + 2 livres, requisicao da Pintura de 6 -> 4 com a marca de A + 2 sem marca; resposta: uma entrada, soma 6, partes', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA', JSON.stringify(a));
    assert.deepStrictEqual(await partesReq(R), [[4, A], [2, null]]);
    assert.deepStrictEqual([await doSetor(m), await mat(m)], [0, { q: 6, r: 6 }]);
    assert.strictEqual(a.reservas.length, 1, JSON.stringify(a.reservas));
    const [x] = a.reservas;
    const ids = (await ativas('requisicao_id = ?', [R])).map((r) => r.id);
    assert.deepStrictEqual([x.reserva_id, x.quantidade, x.setor_convertida.map((c) => c.quantidade)], [ids[0], 6, [4]]);
    assert.deepStrictEqual(x.partes, [{ reserva_id: ids[0], quantidade: 4, recebimento_id: A }, { reserva_id: ids[1], quantidade: 2, recebimento_id: null }]);
    const aud = await dbGet(db, `SELECT dados_novos FROM auditoria_log_almoxarifado
      WHERE entidade = 'requisicao' AND entidade_id = ? AND acao = 'APROVACAO' ORDER BY id DESC`, [R]);
    assert.ok(aud, 'premissa: a Auditoria da aprovacao existe');
    assert.deepStrictEqual(JSON.parse(aud.dados_novos).reservas, a.reservas, 'a Auditoria grava o mesmo objeto');
  });

  await test('[RN-336.02] notas A 3 e B 5 para a Pintura, requisicao de 6 -> 3 (A) + 3 (B); a Pintura fica com 2 (B)', async () => {
    const m = await material();
    const ped = await pedido(m, 8, { destinos: [dSetor(PINTURA, 8)] });
    const A = await receber(ped, m, 3);
    const B = await receber(ped, m, 5);
    assert.strictEqual(await doSetor(m), 8, 'premissa');
    const R = await criar(m, 6, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.deepStrictEqual(await partesReq(R), [[3, A], [3, B]]);
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino IS NOT NULL', [m])).map((r) => [saldo(r), r.recebimento_id]), [[2, B]]);
    assert.deepStrictEqual(a.reservas[0].partes.map((p) => [p.quantidade, p.recebimento_id]), [[3, A], [3, B]]);
    assert.deepStrictEqual(await mat(m), { q: 8, r: 8 });
  });

  await test('[RN-336.03] requisicao sem reserva propria (so livre): uma reserva sem marca, a resposta sem `partes` (como hoje)', async () => {
    const m = await material();
    await entradaManual(m, 5);
    const R = await criar(m, 3);
    const a = await aprovar(R);
    assert.deepStrictEqual(await partesReq(R), [[3, null]]);
    assert.deepStrictEqual(Object.keys(a.reservas[0]).sort(), ['item_id', 'quantidade', 'reserva_id']);
  });

  await test('[RN-336.03] a conversao de uma nota so (Pintura 4, requisicao 4): uma reserva, com a marca, a resposta sem `partes`', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    const R = await criar(m, 4, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.deepStrictEqual(await partesReq(R), [[4, A]]);
    assert.deepStrictEqual(Object.keys(a.reservas[0]).sort(), ['item_id', 'quantidade', 'reserva_id', 'setor_convertida']);
  });

  await test('[RN-336.04] aprovacao AUTOMATICA reparte por nota (4 A + 2 sem marca)', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    await cfg('aprovacao_automatica', '1');
    let R;
    try { R = await criar(m, 6, { departamento: PINTURA }); } finally { await cfg('aprovacao_automatica', '0'); }
    assert.strictEqual(await st(R), 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual(await partesReq(R), [[4, A], [2, null]]);
  });

  await test('[RN-336.04] /aprovar-valor reparte por nota e responde uma entrada por item com `partes`', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    await cfg('liberacao_valor_ativo', '1'); await cfg('liberacao_valor_limite', '1');
    await cfg('liberacao_valor_aprovadores', JSON.stringify([ADMIN.id]));
    try {
      const R = await criar(m, 6, { departamento: PINTURA });
      await request(app).put(`${API}/requisicoes/${R}/aprovar`).send({});
      assert.strictEqual(await st(R), 'AGUARDANDO_APROVACAO_VALOR', 'premissa');
      const v = await request(app).put(`${API}/requisicoes/${R}/aprovar-valor`).send({});
      assert.strictEqual(v.status, 200, JSON.stringify(v.body));
      assert.deepStrictEqual(await partesReq(R), [[4, A], [2, null]]);
      assert.strictEqual(v.body.reservas.length, 1, JSON.stringify(v.body));
      assert.deepStrictEqual([v.body.reservas[0].quantidade, v.body.reservas[0].partes.length], [6, 2]);
    } finally { await cfg('liberacao_valor_ativo', '0'); }
  });

  // ══════════════ RN-336.05 (pela rota) ══════════════
  await test('[RN-336.05] Pintura 0,1 (A) + 0,2 (B), requisicao de 0,3 -> 0,1 (A) + 0,2 (B), sem parte do livre; reservado 0,3', async () => {
    const m = await material();
    const ped = await pedido(m, 0.3, { destinos: [dSetor(PINTURA, 0.3)] });
    const A = await receber(ped, m, 0.1);
    const B = await receber(ped, m, 0.2);
    const R = await criar(m, 0.3, { departamento: PINTURA });
    await aprovar(R);
    assert.deepStrictEqual(await partesReq(R), [[0.1, A], [0.2, B]]);
    assert.deepStrictEqual([await doSetor(m), Number((await mat(m)).r.toFixed(6))], [0, 0.3]);
  });

  // ══════════════ RN-336.06 / .07 ══════════════
  await test('[RN-336.06] a aprovacao que perde (servico): as duas partes saem; a Pintura volta a 4 com a marca de A; reservado volta a 4', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [R]);
    await requisitionService.comTravaDaRequisicao(db, R, async () => {
      const pos = await requisitionService.prepararPosAprovacao(db, R, ADMIN, reqRow);
      assert.deepStrictEqual(await partesReq(R), [[4, A], [2, null]], 'premissa: repartiu');
      await requisitionService.desfazerReservas(db, ADMIN, pos.reservas);
    });
    assert.deepStrictEqual(await partesReq(R), []);
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino IS NOT NULL', [m])).map((r) => [saldo(r), r.recebimento_id]), [[4, A]]);
    assert.deepStrictEqual(await mat(m), { q: 6, r: 4 });
  });

  await test('[RN-336.06] a parte do livre que nao solta (W1): a parte de A sai e A volta a Pintura; a do livre fica (sem recriar nada a mais)', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [R]);
    const original = stockService.liberarReserva;
    await requisitionService.comTravaDaRequisicao(db, R, async () => {
      const pos = await requisitionService.prepararPosAprovacao(db, R, ADMIN, reqRow);
      const livreId = pos.reservas[0].partes[1].reserva_id;
      stockService.liberarReserva = async (dbx, u, id, q, op) => {
        if (id === livreId) throw new Error('falha simulada e336');
        return original(dbx, u, id, q, op);
      };
      try { await requisitionService.desfazerReservas(db, ADMIN, pos.reservas); } finally { stockService.liberarReserva = original; }
    });
    assert.deepStrictEqual(await partesReq(R), [[2, null]]);
    assert.deepStrictEqual(await doSetor(m), 4);
    assert.deepStrictEqual(await mat(m), { q: 6, r: 6 });
  });

  await test('[RN-336.06] a parte de A que nao solta (W1): a do livre sai e A NAO volta a Pintura (sem hold em dobro)', async () => {
    const m = await material();
    await doDepartamento(m, 4);
    await entradaManual(m, 10); // livre de sobra: recriar a Pintura caberia
    const R = await criar(m, 6, { departamento: PINTURA });
    const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [R]);
    const original = stockService.liberarReserva;
    let A;
    await requisitionService.comTravaDaRequisicao(db, R, async () => {
      const pos = await requisitionService.prepararPosAprovacao(db, R, ADMIN, reqRow);
      const parteA = pos.reservas[0].partes[0];
      A = parteA.recebimento_id;
      stockService.liberarReserva = async (dbx, u, id, q, op) => {
        if (id === parteA.reserva_id) throw new Error('falha simulada e336');
        return original(dbx, u, id, q, op);
      };
      try { await requisitionService.desfazerReservas(db, ADMIN, pos.reservas); } finally { stockService.liberarReserva = original; }
    });
    assert.deepStrictEqual(await partesReq(R), [[4, A]]);
    assert.deepStrictEqual(await doSetor(m), 0);
    assert.deepStrictEqual(await mat(m), { q: 14, r: 4 });
  });

  await test('[RN-336.07] a 2a parte que falha ao criar: a 1a sai, a Pintura volta a 4, a requisicao fica sem hold (o item conta como nao reservado)', async () => {
    const m = await material();
    await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    const original = stockService.criarReserva;
    let n = 0;
    stockService.criarReserva = async (dbx, u, data, op = {}) => {
      if (op.requisicao_id) { n += 1; if (n === 2) throw new Error('falha simulada e336'); }
      return original(dbx, u, data, op);
    };
    let a;
    try { a = await aprovar(R); } finally { stockService.criarReserva = original; }
    assert.strictEqual(n, 2, 'premissa: duas partes tentadas');
    assert.deepStrictEqual([await holdReq(R), await doSetor(m)], [0, 4]);
    assert.deepStrictEqual(await mat(m), { q: 6, r: 4 });
    assert.deepStrictEqual(a.reservas, []);
  });

  await test('[RN-336.07] a 2a parte falha e a 1a nao solta (W1): a 1a fica com a requisicao e A NAO volta a Pintura (sem hold em dobro)', async () => {
    const m = await material();
    await doDepartamento(m, 4);
    await entradaManual(m, 10); // livre de sobra: recriar a Pintura caberia (o hold em dobro seria possivel)
    const R = await criar(m, 6, { departamento: PINTURA });
    const origCriar = stockService.criarReserva;
    const origLiberar = stockService.liberarReserva;
    let n = 0; let primeira = null;
    stockService.criarReserva = async (dbx, u, data, op = {}) => {
      if (op.requisicao_id) { n += 1; if (n === 2) throw new Error('falha simulada e336'); }
      const r = await origCriar(dbx, u, data, op);
      if (op.requisicao_id && n === 1) primeira = r.id;
      return r;
    };
    stockService.liberarReserva = async (dbx, u, id, q, op) => {
      if (id === primeira) throw new Error('falha simulada e336 (soltar)');
      return origLiberar(dbx, u, id, q, op);
    };
    try { await aprovar(R); } finally { stockService.criarReserva = origCriar; stockService.liberarReserva = origLiberar; }
    assert.deepStrictEqual([await holdReq(R), await doSetor(m)], [4, 0]);
    assert.deepStrictEqual(await mat(m), { q: 14, r: 4 });
  });

  // ══════════════ RN-336.08 / .09 — o estorno pela rota ══════════════
  await test('[RN-336.08] pela rota: pedido dividido (Pintura 4) -> nota -> requisicao da Pintura aprovada -> estorno 200; a reserva sai com o motivo; a requisicao volta a esperar', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    const R = await criar(m, 4, { departamento: PINTURA });
    assert.strictEqual((await aprovar(R)).status, 'TOTALMENTE_RESERVADA');
    const [rs] = await ativas('requisicao_id = ?', [R]);
    const e = await estornar(A);
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    const depois = await dbGet(db, 'SELECT status, motivo_liberacao FROM reservas_material_almoxarifado WHERE id = ?', [rs.id]);
    assert.deepStrictEqual([depois.status, depois.motivo_liberacao], ['LIBERADA', `Estorno da entrada do recebimento ${await numeroRec(A)}`]);
    assert.ok(EM_ESPERA.includes(await st(R)), await st(R));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m), await mat(m)], [0, 0, { q: 0, r: 0 }]);
  });

  await test('[RN-336.09] pela rota: pedido com OS no cabecalho (10) -> nota -> requisicao da OS de 6 aprovada -> estorno 200; a OS (4) e a requisicao (6) soltam', async () => {
    const os = await novaOs();
    const m = await material();
    const A = await receber(await pedido(m, 10, { osId: os.id }), m, 10);
    assert.strictEqual(await daOs(m, os), 10, 'premissa: a reserva da OS');
    const R = await criar(m, 6, { os: os.numero });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual([await partesReq(R), await daOs(m, os)], [[[6, A]], 4]);
    assert.ok(a.reservas[0].os_convertida, JSON.stringify(a.reservas));
    const e = await estornar(A);
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.ok(EM_ESPERA.includes(await st(R)), await st(R));
    assert.deepStrictEqual([await holdReq(R), await daOs(m, os), await mat(m)], [0, 0, { q: 0, r: 0 }]);
  });

  // ══════════════ RN-336.10 / .11 ══════════════
  await test('[RN-336.10] so o necessario: Pintura 4 (A), requisicao 4 aprovada, depois 2 avulsos; estorno de A solta 2 (fica 2); PARCIALMENTE_RESERVADA', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    await entradaManual(m, 2);
    const e = await estornar(A);
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual(await holdReq(R), 2);
    assert.strictEqual(await st(R), 'PARCIALMENTE_RESERVADA');
    assert.deepStrictEqual(await mat(m), { q: 2, r: 2 });
  });

  await test('[RN-336.11] so a parte da nota: 4 (A) + 2 sem marca; estorno de A -> a parte de A sai, a do livre (2) fica; PARCIALMENTE_RESERVADA', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    await aprovar(R);
    const e = await estornar(A);
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual(await partesReq(R), [[2, null]]);
    assert.strictEqual(await st(R), 'PARCIALMENTE_RESERVADA');
    assert.deepStrictEqual(await mat(m), { q: 2, r: 2 });
  });

  // ══════════════ RN-336.12 / .13 ══════════════
  await test('[RN-336.12] o estorno que falha depois de soltar (livro forcado): a falha original; a parte da requisicao recriada com a marca; o status volta', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    const mov = await movEntrada(A);
    await dbRun(db, `CREATE TRIGGER e336_falha_estorno BEFORE INSERT ON movimentacoes_almoxarifado
      WHEN NEW.tipo = 'ESTORNO' BEGIN SELECT RAISE(ABORT, 'e336 livro forcado'); END`);
    let e;
    try { e = await estornar(A); } finally { await dbRun(db, 'DROP TRIGGER IF EXISTS e336_falha_estorno'); }
    assert.ok(e.status >= 400, `${e.status} ${JSON.stringify(e.body)}`);
    assert.match(String(e.body.error), /e336 livro forcado/);
    assert.deepStrictEqual(await partesReq(R), [[4, A]]);
    const [nova] = await ativas('requisicao_id = ?', [R]);
    assert.match(String(nova.observacoes), /recriada após estorno recusado/);
    assert.strictEqual(await st(R), 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual(await mat(m), { q: 4, r: 4 });
    assert.strictEqual(Number((await dbGet(db, 'SELECT cancelado FROM movimentacoes_almoxarifado WHERE id = ?', [mov.id])).cancelado), 0);
  });

  await test('[RN-336.13] a requisicao da Pintura que ja separou nao perde a reserva: estorno recusado com a literal; a reserva continua', async () => {
    const m = await material();
    const A = await doDepartamento(m, 4);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    const it = (await dbGet(db, 'SELECT id FROM itens_requisicao_almoxarifado WHERE requisicao_id = ?', [R])).id;
    const sep = await request(app).put(`${API}/requisicoes/${R}/separar`).send({ itens_separados: [{ item_id: it, quantidade_separada: 4 }] });
    assert.strictEqual(sep.status, 200, JSON.stringify(sep.body));
    const e = await estornar(A);
    assert.strictEqual(e.status, 400, JSON.stringify(e.body));
    assert.strictEqual(e.body.error,
      `Não é possível estornar: o material está reservado para requisições (${await numeroReq(R)}) — libere as reservas antes de estornar`);
    assert.deepStrictEqual([await partesReq(R), await mat(m)], [[[4, A]], { q: 4, r: 4 }]);
  });

  // ══════════════ RN-336.14 ══════════════
  await test('[RN-336.14] as partes nascem dentro da secao da trava do material da aprovacao', async () => {
    const m = await material();
    await doDepartamento(m, 4);
    await entradaManual(m, 2);
    const R = await criar(m, 6, { departamento: PINTURA });
    const original = stockService.criarReserva;
    const travado = [];
    stockService.criarReserva = async (dbx, u, data, op = {}) => {
      if (op.requisicao_id) travado.push(trava.travado(m));
      return original(dbx, u, data, op);
    };
    try { await aprovar(R); } finally { stockService.criarReserva = original; }
    assert.deepStrictEqual(travado, [true, true]);
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
