/**
 * Etapa 333 (RN-PC.18, 2a parte; RN-333.01 a .08) — a requisicao do DEPARTAMENTO converte, na aprovacao, a reserva do departamento que a
 * chegada do item dividido criou (Etapa 332), no molde da reserva da OS (Etapa 171). Plano:
 * docs/superpowers/plans/2026-12-12-compras-etapa333-reserva-do-departamento.md
 *
 * Pelas ROTAS (pedido dividido, nota pelas seis portas, requisicao, `/aprovar`, separar e entregar) e pelo SERVICO
 * (`prepararPosAprovacao` + `desfazerReservas`, a aprovacao que perde).
 *
 * Executar: cd server && node tests/api/reservaDoSetorNaAprovacao.api.test.js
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

const ADMIN = { id: 3331, nome: 'Admin E333', role: 'admin', is_superadmin: 1, email: 'e333a@test.com' };
const SOL = { id: 3332, nome: 'Solicitante E333', role: 'admin', is_superadmin: 1, email: 'e333s@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E333';
const SOLDA = 'Solda E333';

(async () => {
  console.log('\n=== Etapa 333: a requisicao do departamento converte a reserva do departamento ===\n');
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
  for (const nome of [PINTURA, SOLDA]) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, "INSERT INTO setores_requisicao_almoxarifado (nome, ativo, tipo_setor, extra, ordem) VALUES (?, 1, 'ambos', 1, 99)", [nome]);
  }
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E333')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E333','33333333000133','ativo')")).lastID;

  let seq = 0;
  const novaOs = async (status = 'em_andamento') => {
    seq += 1;
    const numero = `E333-${seq}`;
    const id = (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, ?)', [numero, cli, status])).lastID;
    return { id, numero };
  };
  const material = async ({ lote = 0 } = {}) => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id,
       controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, ?, ?)`, [`E333-M${seq}`, `Mat E333 ${seq}`, forn, lote, lote])).lastID;
  };
  const entradaManual = async (m, q, extra = {}) => {
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'setup e333', ...extra });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
  };
  const pedido = async (m, q, destinos) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', itens: [{ material_id: m, quantidade: q, valor_unitario: 1, destinos }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linha: (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id };
  };
  const dOs = (os, quantidade) => ({ tipo: 'os', os_id: os.id, quantidade });
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  const dEstoque = (quantidade) => ({ tipo: 'estoque', quantidade });
  const receber = async (ped, m, q, { lote = null } = {}) => {
    seq += 1;
    const itens = [{ material_id: m, pedido_item_id: ped.linha, quantidade: q, quantidade_recebida: q, ...(lote ? { lote } : {}) }];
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
      nota_fiscal: `NF-E333-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E333',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: q, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  // requisicao (do departamento, da OS, ou dos dois), ainda PENDENTE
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
  const doDepartamento = async (m, q, setor = PINTURA) => { // reserva do departamento de q, pela chegada
    await receber(await pedido(m, q, [dSetor(setor, q)]), m, q);
    assert.strictEqual(await doSetor(m, setor), q, 'premissa: a chegada reservou para o departamento');
  };

  // ══════════════ RN-333.01 ══════════════
  await test('[RN-333.01] requisicao da Pintura (4) aprovada converte 4 da reserva da Pintura (10): hold 4, a da Pintura fica 6, reservado total 10, motivo da conversao', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA', JSON.stringify(a));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 6]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
    const numero = (await dbGet(db, 'SELECT numero FROM requisicoes_almoxarifado WHERE id = ?', [R])).numero;
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const mv = await dbGet(db, "SELECT motivo FROM movimentacoes_almoxarifado WHERE tipo = 'LIBERACAO_RESERVA' AND reserva_id = ?", [rs.id]);
    assert.strictEqual(mv.motivo, `Reserva do departamento ${PINTURA} convertida na requisição ${numero}`);
    assert.ok(Array.isArray(a.reservas) && a.reservas[0].setor_convertida && a.reservas[0].setor_convertida[0].quantidade === 4,
      JSON.stringify(a.reservas));
  });

  await test('[RN-333.01] o departamento casa sem caixa e sem acento ("pintura e333"), e a requisicao da Pintura leva tudo: a reserva sai LIBERADA com o motivo da conversao', async () => {
    const m = await material();
    await doDepartamento(m, 5);
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    // a requisicao grava o nome como veio; a tabela de setores tem o nome com caixa
    const R = await criar(m, 5, { departamento: PINTURA });
    await dbRun(db, 'UPDATE requisicoes_almoxarifado SET departamento = ? WHERE id = ?', ['  pintura   E333 ', R]);
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA');
    const orig = await dbGet(db, 'SELECT status, motivo_liberacao FROM reservas_material_almoxarifado WHERE id = ?', [rs.id]);
    assert.strictEqual(orig.status, 'LIBERADA');
    assert.ok(/^Convertida na reserva da requisição /.test(orig.motivo_liberacao), orig.motivo_liberacao);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [5, 0]);
  });

  await test('[RN-333.01] mais antigas primeiro: notas de 3 e 5 para a Pintura, requisicao de 4 -> a 1a (3) sai inteira, a 2a fica com 4', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(PINTURA, 8)]);
    await receber(ped, m, 3);
    await receber(ped, m, 5);
    const [r1, r2] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.deepStrictEqual([saldo(r1), saldo(r2)], [3, 5], 'premissa');
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    const v1 = await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [r1.id]);
    const v2 = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [r2.id]);
    assert.deepStrictEqual([v1.status, v2.status, saldo(v2)], ['LIBERADA', 'ATIVA', 4]);
    assert.strictEqual(await holdReq(R), 4);
  });

  await test('[RN-333.01] a requisicao da Pintura com livre de outra origem usa a reserva da Pintura antes do livre (o livre fica para os outros)', async () => {
    const m = await material();
    await doDepartamento(m, 6);
    await entradaManual(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 2]);
    assert.deepStrictEqual(await mat(m), { q: 16, r: 6 });
  });

  await test('[RN-333.01] requisicao SO do departamento (a antiga, sem OS nenhuma — hoje a criacao exige a OS) converte a reserva da Pintura', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 3, { departamento: PINTURA });
    await dbRun(db, 'UPDATE requisicoes_almoxarifado SET os_referencia = NULL, os_id = NULL WHERE id = ?', [R]);
    const row = await dbGet(db, 'SELECT os_referencia, os_id FROM requisicoes_almoxarifado WHERE id = ?', [R]);
    assert.ok(!row.os_referencia && !row.os_id, `premissa: sem OS ${JSON.stringify(row)}`);
    await aprovar(R);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [3, 7]);
  });

  // Fase 5 (achado 4): as outras duas portas de aprovacao (o plano prometia; so /aprovar e o servico estavam cobertos)
  await test('[RN-333.01, Fase 5] a aprovacao AUTOMATICA converte a reserva da Pintura (hold 4, a da Pintura fica 6)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    await cfg('aprovacao_automatica', '1');
    let R;
    try { R = await criar(m, 4, { departamento: PINTURA }); } finally { await cfg('aprovacao_automatica', '0'); }
    assert.strictEqual((await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status, 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 6]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[RN-333.01, Fase 5] /aprovar-valor (alcada de valor) converte a reserva da Pintura', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    await cfg('liberacao_valor_ativo', '1'); await cfg('liberacao_valor_limite', '1');
    await cfg('liberacao_valor_aprovadores', JSON.stringify([ADMIN.id]));
    try {
      const R = await criar(m, 3, { departamento: PINTURA }); // 3 x o custo (a nota entrou a 1) > 1
      await request(app).put(`${API}/requisicoes/${R}/aprovar`).send({});
      assert.strictEqual((await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status, 'AGUARDANDO_APROVACAO_VALOR', 'premissa');
      assert.strictEqual(await holdReq(R), 0, 'premissa: sem hold antes do valor');
      const v = await request(app).put(`${API}/requisicoes/${R}/aprovar-valor`).send({});
      assert.strictEqual(v.status, 200, JSON.stringify(v.body));
      assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [3, 7]);
      assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
    } finally { await cfg('liberacao_valor_ativo', '0'); }
  });

  // ══════════════ RN-333.02 ══════════════
  await test('[RN-333.02] requisicao da Solda e requisicao sem departamento nao tocam a reserva da Pintura (sem livre: esperam)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const S = await criar(m, 4, { departamento: SOLDA });
    const N = await criar(m, 4);
    assert.ok(EM_ESPERA.includes((await aprovar(S)).status));
    assert.ok(EM_ESPERA.includes((await aprovar(N)).status));
    assert.deepStrictEqual([await holdReq(S), await holdReq(N), await doSetor(m, PINTURA)], [0, 0, 10]);
  });

  // ══════════════ RN-333.03 ══════════════
  await test('[RN-333.03] requisicao da OS E da Pintura (5): converte a reserva da OS (3) primeiro, depois 2 da Pintura (fica 1)', async () => {
    const os = await novaOs();
    const m = await material();
    await receber(await pedido(m, 6, [dOs(os, 3), dSetor(PINTURA, 3)]), m, 6);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [3, 3], 'premissa');
    const R = await criar(m, 5, { departamento: PINTURA, os: os.numero });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA');
    assert.deepStrictEqual([await holdReq(R), await daOs(m, os), await doSetor(m, PINTURA)], [5, 0, 1]);
    assert.deepStrictEqual(await mat(m), { q: 6, r: 6 });
  });

  // ══════════════ RN-333.04 ══════════════
  await test('[RN-333.04] a aprovacao que perde (servico: prepara e desfaz) devolve o convertido como reserva da Pintura (nome, nota, sem prazo)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const [orig] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const R = await criar(m, 4, { departamento: PINTURA });
    const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [R]);
    await requisitionService.comTravaDaRequisicao(db, R, async () => {
      const pos = await requisitionService.prepararPosAprovacao(db, R, ADMIN, reqRow);
      assert.strictEqual(await holdReq(R), 4, 'premissa: converteu');
      await requisitionService.desfazerReservas(db, ADMIN, pos.reservas);
    });
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [0, 10]);
    const vivas = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const nova = vivas.find((v) => v.id !== orig.id);
    assert.ok(nova, JSON.stringify(vivas));
    assert.deepStrictEqual([nova.setor_destino, Number(nova.quantidade), nova.recebimento_id, nova.expira_em, nova.origem],
      [PINTURA, 4, orig.recebimento_id, null, 'MANUAL']);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[RN-333.04] a reserva da requisicao que falha devolve o convertido a Pintura (a requisicao fica sem hold)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    const original = stockService.criarReserva;
    stockService.criarReserva = async (dbx, u, data, op = {}) => {
      if (op.requisicao_id) throw new Error('falha simulada e333');
      return original(dbx, u, data, op);
    };
    try { await aprovar(R); } finally { stockService.criarReserva = original; }
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [0, 10]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  // ══════════════ RN-333.05 ══════════════
  await test('[RN-333.05] a Pintura desativada DEPOIS de criar a requisicao: a aprovacao converte mesmo assim (o nome gravado manda)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [PINTURA]);
    try {
      await aprovar(R);
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [PINTURA]);
    }
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 6]);
  });

  // ══════════════ RN-333.06 ══════════════
  await test('[RN-333.06] reserva da Pintura (8) sobre lote BLOQUEADO + 4 livres bons: a requisicao da Pintura (4) reserva os 4 bons (o abono conta a reserva propria)', async () => {
    const m = await material({ lote: 1 });
    await entradaManual(m, 4, { lote: 'BOM' });
    await receber(await pedido(m, 8, [dSetor(PINTURA, 8)]), m, 8, { lote: 'RUIM' });
    const lt = await dbGet(db, "SELECT status FROM lotes_almoxarifado WHERE material_id = ? AND codigo = 'RUIM'", [m]);
    assert.strictEqual(lt.status, 'BLOQUEADO', 'premissa: o lote da nota nasce bloqueado sem certificado');
    assert.strictEqual(await doSetor(m, PINTURA), 8, 'premissa: a posse sobre o bloqueado');
    const R = await criar(m, 4, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'TOTALMENTE_RESERVADA', JSON.stringify(a));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 4]);
    assert.deepStrictEqual(await mat(m), { q: 12, r: 8 });
  });

  // ══════════════ RN-333.07 ══════════════
  await test('[RN-333.07] a conversao da reserva do departamento roda dentro da secao da trava do material', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    const original = stockService.liberarReserva;
    const travado = [];
    stockService.liberarReserva = async (dbx, u, id, q, op = {}) => {
      if (/departamento/.test(String(op.motivoMovimentacao))) travado.push(trava.travado(m));
      return original(dbx, u, id, q, op);
    };
    try { await aprovar(R); } finally { stockService.liberarReserva = original; }
    assert.deepStrictEqual(travado, [true]);
  });

  // ══════════════ RN-333.08 + o ultimo gesto ══════════════
  await test('[RN-333.01, ultimo gesto] a requisicao da Pintura separa e entrega o que converteu; a reserva da Pintura continua com o resto', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    const it = (await dbGet(db, 'SELECT id FROM itens_requisicao_almoxarifado WHERE requisicao_id = ?', [R])).id;
    const sep = await request(app).put(`${API}/requisicoes/${R}/separar`).send({ itens_separados: [{ item_id: it, quantidade_separada: 4 }] });
    assert.strictEqual(sep.status, 200, JSON.stringify(sep.body));
    const ent = await request(app).put(`${API}/requisicoes/${R}/entregar`).send({ itens_atendidos: [{ item_id: it, quantidade_atendida: 4 }] });
    assert.strictEqual(ent.status, 200, JSON.stringify(ent.body));
    assert.deepStrictEqual([await doSetor(m, PINTURA)], [6]);
    assert.deepStrictEqual(await mat(m), { q: 6, r: 6 });
  });

  await test('[RN-333.01, ultimo gesto] cancelar a requisicao da Pintura depois de aprovar: o hold dela vai ao livre (como a da OS: a conversao e definitiva)', async () => {
    const m = await material();
    await doDepartamento(m, 10);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R);
    const c = await as(SOL, () => request(app).put(`${API}/requisicoes/${R}/cancelar`).send({ motivo: 'nao precisa mais' }));
    assert.strictEqual(c.status, 200, JSON.stringify(c.body));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [0, 6]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 6 });
  });

  // ══════════════ RN-333.20 ══════════════
  await test('[RN-333.20] o alerta "Reserva parada" da reserva do departamento diz o departamento; a da OS fica como era', async () => {
    // eslint-disable-next-line global-require
    const { ALERT_REGISTRY } = require('../../services/almoxarifado/alertRegistry');
    const entrada = ALERT_REGISTRY.find((a) => a.chave === 'RESERVA_PARADA');
    const base = { id: 7, material_codigo: 'M1', material_nome: 'Chapa', quantidade: 4, material_unidade: 'PC', created_at: '2026-11-01', expira_em: null };
    assert.strictEqual(entrada.corpo({ ...base, setor_destino: PINTURA }),
      `Reserva: #7\nMaterial: M1 — Chapa\nQuantidade: 4 PC\nDepartamento: ${PINTURA}\nCriada em: 2026-11-01\nExpira em: -`);
    assert.strictEqual(entrada.corpo({ ...base, setor_destino: null }),
      'Reserva: #7\nMaterial: M1 — Chapa\nQuantidade: 4 PC\nCriada em: 2026-11-01\nExpira em: -');
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
