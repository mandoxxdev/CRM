/**
 * Etapa 364 (b) — B141 (3) do Compras, B149: a reserva de posse de OUTRO dono (OS ou departamento) cuja nota trouxe o material num lote hoje
 * impedido contava duas vezes na fila da OS e na do departamento (no reservado e no impedido): com a posse da Solda sobre L1 bloqueado, a nota
 * seguinte da Pintura, no L2 bom, virava posse da Pintura e a requisicao da Pintura que esperava ficava com 0. Agora ela tambem abona, somada
 * ao abono do proprio dono, ate o impedido.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa364-os-reaberta-e-lote-bloqueado.md (RN-364.09, RN-364.10)
 * Harness: o de abonoDoDepartamento.api.test.js (Etapa 337) — pedido com `destinos`, a nota pelas seis portas, o certificado que bloqueia o lote.
 *
 * Executar: cd server && node tests/api/abonoDeOutroDono.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');
const trava = require('../../services/almoxarifado/travaPorMaterial');
const { ensureSetoresRequisicao } = require('../../services/almoxarifado/sectorMaterialService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3371, nome: 'Admin E337', role: 'admin', is_superadmin: 1, email: 'e337a@test.com' };
const SOL = { id: 3372, nome: 'Solicitante E337', role: 'admin', is_superadmin: 1, email: 'e337s@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E337';
const SOLDA = 'Solda E337';

(async () => {
  console.log('\n=== Etapa 364 (b): a posse de outro dono sobre o lote bloqueado nao conta duas vezes ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  const as = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...ADMIN }); } };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');
  await cfg('inspecao_material_critico', '1');

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-12')`);
  await ensureSetoresRequisicao(db);
  for (const nome of [PINTURA, SOLDA]) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, "INSERT INTO setores_requisicao_almoxarifado (nome, ativo, tipo_setor, extra, ordem) VALUES (?, 1, 'ambos', 1, 99)", [nome]);
  }
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E337')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E337','33733733000137','ativo')")).lastID;

  let seq = 0;
  const novaOs = async () => {
    seq += 1;
    const numero = `E337-${seq}`;
    const id = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, 'em_andamento')", [numero, cli])).lastID;
    return { id, numero };
  };
  // Controle de lote e de certificado, sem inspecao: a nota entra livre e o lote nasce BLOQUEADO (sem certificado).
  const material = async () => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id, material_critico,
       controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, 0, 1, 1)`, [`E337-M${seq}`, `Mat E337 ${seq}`, forn])).lastID;
  };
  // Desligado o certificado, o lote NOVO da nota seguinte nasce ATIVO; o lote que ja existe (L1) continua BLOQUEADO.
  const semCertificado = (m) => dbRun(db, 'UPDATE materiais_almoxarifado SET controle_certificado = 0 WHERE id = ?', [m]);
  const pedido = async (m, q, destinos) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', itens: [{ material_id: m, quantidade: q, valor_unitario: 1, ...(destinos ? { destinos } : {}) }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linha: (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id };
  };
  const dOs = (os, quantidade) => ({ tipo: 'os', os_id: os.id, quantidade });
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  // `linhas`: [[quantidade, lote], ...] — todas da mesma linha do pedido.
  const receber = async (ped, m, linhas) => {
    seq += 1;
    const itens = linhas.map(([q, lote]) => ({ material_id: m, pedido_item_id: ped.linha, quantidade: q, quantidade_recebida: q, lote }));
    const total = linhas.reduce((s, [q]) => s + q, 0);
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: ped.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    const cf = await request(app).put(`${API}/recebimentos/${id}/conferir`).send({ itens });
    assert.strictEqual(cf.status, 200, JSON.stringify(cf.body));
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao });
      assert.strictEqual(r.status, 200, acao + JSON.stringify(r.body));
    }
    const f = await request(app).put(`${API}/recebimentos/${id}/fiscal`).send({
      nota_fiscal: `NF-E337-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E337',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: total, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const lote = (m, codigo) => dbGet(db, 'SELECT * FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?', [m, codigo]);
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor = PINTURA) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const statusReq = async (reqId) => (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [reqId])).status;
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  const coerente = async (m) => { // o reservado do material = a soma das reservas ATIVAS
    const soma = (await ativas('material_id = ?', [m])).reduce((s, r) => s + saldo(r), 0);
    assert.ok(Math.abs(soma - (await mat(m)).r) < 1e-9, `reservado ${(await mat(m)).r} x soma ${soma}`);
  };
  const esperando = async (m, q, osReferencia, departamento) => {
    const id = await as(SOL, async () => {
      const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: osReferencia, ...(departamento ? { departamento } : {}),
        itens: [{ material_id: m, quantidade: q }] });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      return r.body.id;
    });
    const a = await request(app).put(`${API}/requisicoes/${id}/aprovar`).send({});
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.ok(EM_ESPERA.includes(a.body.status), `premissa: sem saldo a aprovacao espera (${a.body.status})`);
    return id;
  };
  const ajustar = (id, corpo) => request(app).post(`${API}/reservas/${id}/ajustar-destino`).send(corpo);

  // ══════════════ RN-364.09: a posse da Solda sobre L1 (a RN-337.04 que travava o limite) ══════════════
  await test('[RN-364.09] Solda 4 sobre L1 bloqueado + nota 2 da Pintura 4 no L2 bom -> a requisicao da Pintura leva 4; nenhuma posse nova da Pintura', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(SOLDA, 4), dSetor(PINTURA, 4)]);
    const Rsolda = await esperando(m, 4, 'OS-SOLDA-364', SOLDA);
    const Rpint = await esperando(m, 4, 'OS-PINT-364', PINTURA);
    await receber(ped, m, [[4, 'L1']]);
    assert.deepStrictEqual([await doSetor(m, SOLDA), await doSetor(m, PINTURA), await holdReq(Rsolda)], [4, 0, 0],
      'premissa: a nota 1 vai inteira para a Solda, sobre L1 bloqueado');
    await semCertificado(m);
    const rec2 = await receber(ped, m, [[4, 'L2']]);
    assert.deepStrictEqual([(await lote(m, 'L1')).status, (await lote(m, 'L2')).status], ['BLOQUEADO', 'ATIVO'], 'premissa: os lotes');
    assert.deepStrictEqual([await holdReq(Rpint), await holdReq(Rsolda), await doSetor(m, PINTURA), await doSetor(m, SOLDA)], [4, 0, 0, 4],
      '[holdPintura, holdSolda, possePintura, posseSolda]');
    assert.strictEqual(await statusReq(Rpint), 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual((await ativas('requisicao_id = ?', [Rpint])).map((x) => x.recebimento_id), [rec2], 'a reserva leva a marca da nota 2');
    await coerente(m);
  });

  // ══════════════ RN-364.09: a posse de uma OS sobre L1, a fila da Pintura ══════════════
  await test('[RN-364.09] OS 4 sobre L1 bloqueado + nota 2 da Pintura 4 no L2 bom -> a requisicao da Pintura leva 4; a posse da OS fica', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 8, [dOs(os, 4), dSetor(PINTURA, 4)]);
    const Rpint = await esperando(m, 4, 'OS-PINT-364B', PINTURA);
    await receber(ped, m, [[4, 'L1']]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [4, 0], 'premissa: a nota 1 vai para a OS, sobre L1 bloqueado');
    await semCertificado(m);
    await receber(ped, m, [[4, 'L2']]);
    assert.deepStrictEqual([await holdReq(Rpint), await doSetor(m, PINTURA), await daOs(m, os)], [4, 0, 4], '[holdPintura, possePintura, posseOs]');
    await coerente(m);
  });

  // ══════════════ RN-364.09: a posse da Pintura sobre L1, a fila da OS ══════════════
  await test('[RN-364.09] Pintura 4 sobre L1 bloqueado + nota 2 da OS 4 no L2 bom -> a requisicao da OS leva 4', async () => {
    const os = await novaOs();
    const m = await material();
    // dois pedidos: na cascata a OS vem antes do departamento (RN-337.03), entao a nota 1 tem de ser de um pedido so da Pintura.
    const pedPint = await pedido(m, 4, [dSetor(PINTURA, 4)]);
    const pedOs = await pedido(m, 4, [dOs(os, 4)]);
    const Ros = await as(SOL, async () => {
      const r = await request(app).post(`${API}/requisicoes`).send({ os_id: os.id, itens: [{ material_id: m, quantidade: 4 }] });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      return r.body.id;
    });
    const a = await request(app).put(`${API}/requisicoes/${Ros}/aprovar`).send({});
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.ok(EM_ESPERA.includes(a.body.status), `premissa: espera (${a.body.status})`);
    await receber(pedPint, m, [[4, 'L1']]);
    assert.deepStrictEqual([await doSetor(m, PINTURA), await daOs(m, os), await holdReq(Ros)], [4, 0, 0], 'premissa: a nota 1 vai para a Pintura, sobre L1');
    await semCertificado(m);
    await receber(pedOs, m, [[4, 'L2']]);
    assert.deepStrictEqual([await holdReq(Ros), await daOs(m, os), await doSetor(m, PINTURA)], [4, 0, 4], '[holdOs, posseOs, possePintura]');
    await coerente(m);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
