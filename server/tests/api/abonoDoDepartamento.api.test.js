/**
 * Etapa 337 (RN-PC.18, B139 (4)) — a chegada da nota e o *Ajustar* (ajuste da separacao) contam a reserva do DEPARTAMENTO sobre outro lote
 * ainda impedido (o abono do lote impedido, como a liberacao do lote ja contava desde a 335 e a fila da OS desde a 230, B1516).
 * Plano: docs/superpowers/plans/2026-12-12-compras-etapa337-abono-do-departamento.md
 *
 * Pelas ROTAS: pedido por `/api/compras/pedidos` com `destinos`, a nota pelas seis portas (material com controle de lote e de certificado:
 * o lote nasce BLOQUEADO; desligar o certificado faz o lote da nota seguinte nascer ATIVO), requisicoes pela rota (criar + aprovar: esperam
 * sem saldo), `POST /reservas/:id/ajustar-destino`.
 *
 * Executar: cd server && node tests/api/abonoDoDepartamento.api.test.js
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
  console.log('\n=== Etapa 337: a chegada e o Ajustar contam a reserva do departamento sobre outro lote bloqueado ===\n');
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

  // ══════════════ RN-337.01 (a chegada) ══════════════
  await test('[RN-337.01] duas notas da Pintura: 4 em L1 (bloqueado) e depois 4 em L2 (bom); a Pintura espera 4 -> a 2a chegada reserva 4 para a requisicao', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(PINTURA, 8)]);
    const R = await esperando(m, 4, 'OS-PINT-1', PINTURA);
    const rec1 = await receber(ped, m, [[4, 'L1']]);
    assert.deepStrictEqual([await doSetor(m), await holdReq(R)], [4, 0], 'premissa: com L1 bloqueado a chegada deixa a posse com a Pintura');
    await semCertificado(m);
    const rec2 = await receber(ped, m, [[4, 'L2']]);
    assert.deepStrictEqual([(await lote(m, 'L1')).status, (await lote(m, 'L2')).status], ['BLOQUEADO', 'ATIVO'], 'premissa: os lotes');
    assert.strictEqual(await holdReq(R), 4, 'a requisicao da Pintura continuou esperando com o material bom na prateleira');
    assert.strictEqual(await statusReq(R), 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).map((x) => [x.recebimento_id, saldo(x)]),
      [[rec1, 4]], 'a posse da 1a nota (sobre L1) fica; a 2a nota foi inteira para a requisicao');
    assert.deepStrictEqual((await ativas('requisicao_id = ?', [R])).map((x) => x.recebimento_id), [rec2], 'a reserva leva a marca da 2a nota');
    await coerente(m);
  });

  // ══════════════ RN-337.03 (o Ajustar) ══════════════
  // Etapa 364 (B149 do Compras): ate a 363 a chegada deixava a requisicao com 0 (a posse da OS, da MESMA nota com L1 bloqueado, contava duas
  // vezes) e o Ajustar levava 4 a ela. Agora a chegada ja entrega o bom (o `foraRestante` da cascata passa os 4 de L2 a fila da Pintura) e o
  // Ajustar da posse da OS so tem o bloqueado a oferecer: vira posse da Pintura. A requisicao pede 8 para o Ajustar ainda ter fila.
  await test('[RN-337.03] Ajustar OS -> Pintura com L1 bloqueado: OS 4 / Pintura 4, nota de 4 em L1 (bloqueado) + 4 em L2 (bom); a Pintura espera 8 -> a chegada leva o bom, o ajuste vira posse', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 8, [dOs(os, 4), dSetor(PINTURA, 4)]);
    const R = await esperando(m, 8, 'OS-PINT-3', PINTURA);
    await semCertificado(m);
    await dbRun(db, "INSERT INTO lotes_almoxarifado (material_id, codigo, status) VALUES (?, 'L1', 'BLOQUEADO')", [m]);
    await receber(ped, m, [[4, 'L1'], [4, 'L2']]);
    assert.deepStrictEqual([(await lote(m, 'L1')).status, (await lote(m, 'L2')).status], ['BLOQUEADO', 'ATIVO'], 'premissa: os lotes');
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m), await holdReq(R)], [4, 0, 4],
      'premissa (Etapa 364): a OS fica com a posse; a requisicao da Pintura leva os 4 bons da nota');
    const ro = (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id]))[0];
    const r = await ajustar(ro.id, { quantidade: 4, para: { tipo: 'setor', setor: PINTURA }, motivo: 'a OS parou' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.fila.map((f) => [f.requisicao_id, f.quantidade]), [], 'so resta o bloqueado: a fila nao leva');
    assert.ok(r.body.reserva_nova, JSON.stringify(r.body));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m), await daOs(m, os)], [4, 4, 0]);
    assert.strictEqual(await statusReq(R), 'PARCIALMENTE_RESERVADA');
    await coerente(m);
  });

  // ══════════════ RN-337.02 (o teto da fila, B1454) ══════════════
  await test('[RN-337.02] o teto da fila na chegada: 10 de entrada avulsa num lote bom + a nota 2 com 2 em L2 (bom) e 2 em L1 (bloqueado) -> a requisicao leva 2, nao 4', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(PINTURA, 8)]);
    const R = await esperando(m, 4, 'OS-PINT-2', PINTURA);
    const rec1 = await receber(ped, m, [[4, 'L1']]);
    await semCertificado(m);
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: 10, lote: 'L9', motivo: 'setup e337' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m)], [0, 4], 'premissa: a entrada avulsa nao distribui e a Pintura tem a da nota 1');
    const rec2 = await receber(ped, m, [[2, 'L2'], [2, 'L1']]);
    assert.deepStrictEqual([(await lote(m, 'L1')).status, (await lote(m, 'L2')).status, (await lote(m, 'L9')).status],
      ['BLOQUEADO', 'ATIVO', 'ATIVO'], 'premissa: os lotes');
    assert.strictEqual(await holdReq(R), 2, 'a fila so leva o que a nota trouxe fora de lote impedido (o teto, B1454)');
    assert.strictEqual(await statusReq(R), 'PARCIALMENTE_RESERVADA');
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).map((x) => [x.recebimento_id, saldo(x)]),
      [[rec1, 4], [rec2, 2]], 'o resto da parte da Pintura vira reserva dela');
    await coerente(m);
  });

  // ══════════════ RN-337.04 (so o mesmo departamento) ══════════════
  await test('[RN-337.04] o abono e do dono: a reserva da Solda sobre L1 nao abona a fila da Pintura; e a requisicao da Solda nao leva a parte da Pintura', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(SOLDA, 4), dSetor(PINTURA, 4)]);
    const Rsolda = await esperando(m, 4, 'OS-SOLDA-4', SOLDA);
    const Rpint = await esperando(m, 4, 'OS-PINT-4', PINTURA);
    await receber(ped, m, [[4, 'L1']]);
    assert.deepStrictEqual([await doSetor(m, SOLDA), await doSetor(m, PINTURA), await holdReq(Rsolda)], [4, 0, 0],
      'premissa: a nota 1 vai inteira para a Solda (primeira na divisao), sobre L1 bloqueado');
    await semCertificado(m);
    await receber(ped, m, [[4, 'L2']]);
    // Ate a 363 travava o limite (B1714 / P2 do plano, B141 (3)): [0, 0, 4, 4] — a reserva de OUTRO dono sobre o lote impedido contava duas
    // vezes. Desde a Etapa 364 (B149) ela abona: a requisicao da Pintura leva os 4 bons; a da Solda continua sem a parte da Pintura.
    assert.deepStrictEqual([await holdReq(Rpint), await holdReq(Rsolda), await doSetor(m, PINTURA), await doSetor(m, SOLDA)], [4, 0, 0, 4]);
    await coerente(m);
  });

  // ══════════════ RN-337.05 / .06 (o estorno acha a reserva; a trava) ══════════════
  await test('[RN-337.05, RN-337.06] a reserva da requisicao nasce dentro da trava; o estorno da nota 2 a solta (200) e a requisicao volta a esperar; a da Pintura da nota 1 fica', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(PINTURA, 8)]);
    const R = await esperando(m, 4, 'OS-PINT-5', PINTURA);
    const rec1 = await receber(ped, m, [[4, 'L1']]);
    await semCertificado(m);
    const cri = stockService.criarReserva;
    const visto = [];
    stockService.criarReserva = async (dbx, u, data, op) => {
      if (Number(data.material_id) === Number(m) && op && op.requisicao_id) visto.push(trava.travado(m));
      return cri(dbx, u, data, op);
    };
    let rec2;
    try { rec2 = await receber(ped, m, [[4, 'L2']]); } finally { stockService.criarReserva = cri; }
    assert.deepStrictEqual(visto, [true], 'RN-337.06: a reserva da requisicao nasceu dentro da trava');
    assert.strictEqual(await holdReq(R), 4, 'premissa: RN-337.01');
    const [mv] = await dbAll(db, "SELECT id FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA' ORDER BY id", [rec2]);
    const est = await request(app).post(`${API}/movimentacoes/${mv.id}/cancelar`).send({ motivo: 'estorno e337' });
    assert.strictEqual(est.status, 200, JSON.stringify(est.body));
    assert.strictEqual(await holdReq(R), 0);
    assert.ok(EM_ESPERA.includes(await statusReq(R)), await statusReq(R));
    assert.deepStrictEqual((await ativas('material_id = ?', [m])).map((x) => [x.recebimento_id, x.setor_destino, saldo(x)]), [[rec1, PINTURA, 4]]);
    assert.deepStrictEqual(await mat(m), { q: 4, r: 4 });
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
