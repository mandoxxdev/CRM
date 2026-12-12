/**
 * Etapa 332 (RN-PC.18, 1a parte; B136/B1709) — o recebimento do item do pedido DIVIDIDO entre destinos (Etapa 324): o que chega vai
 * primeiro para as OS do item (fila da OS, depois a reserva da OS), depois vira a RESERVA DO DEPARTAMENTO, e o resto fica livre (fila
 * geral). Plano: docs/superpowers/plans/2026-12-12-compras-etapa332-recebimento-do-item-dividido.md
 *
 * Pelas ROTAS (pedido por `/api/compras/pedidos` com `destinos`, a nota pelas seis portas, requisicoes, `/reservas/:id/liberar`,
 * `/reservas/:id/transferir`, estorno por `/movimentacoes/:id/cancelar`) e pelo SERVICO (a retomada, RN-332.08).
 *
 * Executar: cd server && node tests/api/recebimentoItemDividido.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const reservaChegadaService = require('../../services/almoxarifado/reservaChegadaService');
const stockService = require('../../services/almoxarifado/stockService');
const trava = require('../../services/almoxarifado/travaPorMaterial');
const { ensureSetoresRequisicao } = require('../../services/almoxarifado/sectorMaterialService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3321, nome: 'Admin E332', role: 'admin', is_superadmin: 1, email: 'e332a@test.com' };
const SOL = { id: 3322, nome: 'Solicitante E332', role: 'admin', is_superadmin: 1, email: 'e332s@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E332';
const SOLDA = 'Solda E332';

(async () => {
  console.log('\n=== Etapa 332: recebimento do item dividido ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  const as = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...ADMIN }); } };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');
  await cfg('reserva_dias_validade', '7'); // a reserva do departamento nao vence mesmo com a validade ligada

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-12')`);
  await ensureSetoresRequisicao(db);
  for (const nome of [PINTURA, SOLDA]) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, "INSERT INTO setores_requisicao_almoxarifado (nome, ativo, tipo_setor, extra, ordem) VALUES (?, 1, 'ambos', 1, 99)", [nome]);
  }
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E332')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E332','33233233000132','ativo')")).lastID;

  let seq = 0;
  const novaOs = async (status = 'em_andamento') => {
    seq += 1;
    const numero = `E332-${seq}`;
    const id = (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, ?)', [numero, cli, status])).lastID;
    return { id, numero };
  };
  const material = async ({ dono = null, lote = 0 } = {}) => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id,
       proprietario_cliente_id, controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, ?, ?, ?)`, [`E332-M${seq}`, `Mat E332 ${seq}`, forn, dono, lote, lote])).lastID;
  };
  const entradaManual = async (m, q) => {
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'setup e332' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
  };
  // destinos: [{ os }, { setor }, { estoque }] com quantidade
  const pedido = async (m, q, destinos, osCabecalho = null) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', ...(osCabecalho ? { os_id: osCabecalho } : {}),
      itens: [{ material_id: m, quantidade: q, valor_unitario: 1, ...(destinos ? { destinos } : {}) }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linha: (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id };
  };
  const dOs = (os, quantidade) => ({ tipo: 'os', os_id: os.id, quantidade });
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  const dEstoque = (quantidade) => ({ tipo: 'estoque', quantidade });
  const notaPronta = async (ped, m, q, { excedente = false, lote = null } = {}) => {
    seq += 1;
    const itens = [{ material_id: m, pedido_item_id: ped.linha, quantidade: q, quantidade_recebida: q, ...(lote ? { lote } : {}) }];
    const aut = excedente ? { autorizar_excedente: true } : {};
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: ped.id, itens, ...aut });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${id}/conferir`).send({ itens, ...aut })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao });
      assert.strictEqual(r.status, 200, acao + JSON.stringify(r.body));
    }
    const f = await request(app).put(`${API}/recebimentos/${id}/fiscal`).send({
      nota_fiscal: `NF-E332-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E332',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: q, itens, ...aut,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    return id;
  };
  const receber = async (ped, m, q, op) => {
    const rec = await notaPronta(ped, m, q, op);
    const p = await request(app).post(`${API}/recebimentos/${rec}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return rec;
  };
  const movEntrada = (rec) => dbGet(db, "SELECT * FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA'", [rec]);
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  const numeroRec = async (rec) => (await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [rec])).numero;
  const criar = async (m, q, osReferencia) => as(SOL, async () => {
    const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: osReferencia, itens: [{ material_id: m, quantidade: q }] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  });
  const esperando = async (m, q, osReferencia) => {
    const id = await criar(m, q, osReferencia);
    const r = await request(app).put(`${API}/requisicoes/${id}/aprovar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(EM_ESPERA.includes(r.body.status), 'premissa: sem saldo a aprovacao espera');
    return id;
  };

  // ══════════════ RN-332.01 (regressao) ══════════════
  await test('[RN-332.01] item SEM divisao, pedido sem OS: como hoje — a fila geral leva, nenhuma reserva de departamento nem da OS', async () => {
    const m = await material();
    const R = await esperando(m, 4, 'OS-GERAL-1');
    await receber(await pedido(m, 10, null), m, 10);
    assert.strictEqual(await holdReq(R), 4);
    assert.deepStrictEqual(await ativas("material_id = ? AND origem = 'MANUAL'", [m]), []);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 4 });
  });

  await test('[RN-332.01] item SEM divisao, pedido COM OS: como hoje — os 10 viram a reserva da OS do cabecalho', async () => {
    const os = await novaOs();
    const m = await material();
    await receber(await pedido(m, 10, null, os.id), m, 10);
    assert.strictEqual(await daOs(m, os), 10);
    assert.deepStrictEqual(await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]), []);
  });

  // ══════════════ RN-332.02 a 05 + RN-332.12 ══════════════
  await test('[RN-332.02/03/04/05, RN-332.12] 100 = OS 40 / Pintura 30 / estoque 30: requisicao da OS leva 10, reserva da OS 30, reserva do departamento 30 (MANUAL, nota, sem expiracao, motivo), a fila geral leva 5 do estoque; tudo sob a trava', async () => {
    const os = await novaOs();
    const m = await material();
    const geral = await esperando(m, 5, 'OS-GERAL-2');
    const daOsReq = await esperando(m, 10, os.numero);
    const ped = await pedido(m, 100, [dOs(os, 40), dSetor(PINTURA, 30), dEstoque(30)]);
    const original = stockService.criarReservaSemTrava;
    const travadoNaReservaDoSetor = [];
    stockService.criarReservaSemTrava = async (dbx, u, data, op = {}) => {
      if (op.setor_destino) travadoNaReservaDoSetor.push(trava.travado(data.material_id));
      return original(dbx, u, data, op);
    };
    let rec;
    try { rec = await receber(ped, m, 100); } finally { stockService.criarReservaSemTrava = original; }
    assert.deepStrictEqual(travadoNaReservaDoSetor, [true], 'RN-332.12: a reserva do departamento nasce dentro da secao da nota');
    assert.strictEqual(await holdReq(daOsReq), 10, 'a fila da OS primeiro');
    assert.strictEqual(await daOs(m, os), 30, 'o resto da parte da OS vira a reserva da OS');
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.ok(rs, 'nasceu a reserva do departamento');
    assert.deepStrictEqual([rs.origem, rs.setor_destino, Number(rs.quantidade), rs.recebimento_id, rs.requisicao_id, rs.os_id, rs.expira_em],
      ['MANUAL', PINTURA, 30, rec, null, null, null]);
    assert.strictEqual(rs.observacoes, `Compra para o departamento ${PINTURA}`);
    const mv = await dbGet(db, "SELECT motivo FROM movimentacoes_almoxarifado WHERE tipo = 'RESERVA' AND reserva_id = ?", [rs.id]);
    assert.strictEqual(mv.motivo, `Compra para o departamento ${PINTURA}`);
    assert.strictEqual(await holdReq(geral), 5, 'a fila geral leva do estoque geral');
    assert.deepStrictEqual(await mat(m), { q: 100, r: 75 });
    // A lista de reservas devolve o departamento (a tela le `setor_destino`).
    const lista = await request(app).get(`${API}/reservas`).query({ material_id: m });
    assert.strictEqual(lista.status, 200);
    assert.ok(lista.body.some((x) => x.setor_destino === PINTURA && x.id === rs.id), JSON.stringify(lista.body));
  });

  // ══════════════ RN-332.06 ══════════════
  await test('[RN-332.06] chegada parcial: 1a nota 50 -> OS 40 + Pintura 10; 2a nota 50 -> Pintura 20 + estoque 30 (a fila geral leva 8); a OS nao repete', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 100, [dOs(os, 40), dSetor(PINTURA, 30), dEstoque(30)]);
    const geral = await esperando(m, 8, 'OS-GERAL-3');
    await receber(ped, m, 50);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [40, 10, 0], 'depois da 1a nota');
    await receber(ped, m, 50);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [40, 30, 8], 'depois da 2a nota');
    assert.deepStrictEqual(await mat(m), { q: 100, r: 78 });
  });

  await test('[RN-332.06] dois departamentos e a ordem gravada: Solda 20 antes de Pintura 20; nota de 25 -> Solda 20, Pintura 5', async () => {
    const m = await material();
    const ped = await pedido(m, 40, [dSetor(SOLDA, 20), dSetor(PINTURA, 20)]);
    await receber(ped, m, 25);
    assert.deepStrictEqual([await doSetor(m, SOLDA), await doSetor(m, PINTURA)], [20, 5]);
  });

  await test('[RN-332.06] a OS vem antes do departamento mesmo gravada depois: Pintura 20 / OS 20, nota 20 -> OS 20, Pintura 0', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 40, [dSetor(PINTURA, 20), dOs(os, 20)]);
    await receber(ped, m, 20);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [20, 0]);
  });

  await test('[RN-332.06] a 1a nota estornada nao conta: a 2a nota volta a atender a OS', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 40, [dOs(os, 20), dSetor(PINTURA, 20)]);
    const rec1 = await receber(ped, m, 20);
    const e = await request(app).post(`${API}/movimentacoes/${(await movEntrada(rec1)).id}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.strictEqual(await daOs(m, os), 0, 'premissa: o estorno soltou a reserva da OS');
    await receber(ped, m, 20);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [20, 0]);
  });

  // ══════════════ RN-332.02 (excedente) ══════════════
  await test('[RN-332.02] excedente acima dos destinos vai para o estoque geral (a fila geral), nao para a OS do cabecalho; o departamento nao vai para a OS do cabecalho', async () => {
    const osCab = await novaOs();
    const m = await material();
    const ped = await pedido(m, 20, [dSetor(PINTURA, 20)], osCab.id);
    const geral = await esperando(m, 9, 'OS-GERAL-7');
    await receber(ped, m, 25, { excedente: true });
    assert.deepStrictEqual([await doSetor(m, PINTURA), await daOs(m, osCab), await holdReq(geral)], [20, 0, 5]);
  });

  // ══════════════ RN-332.07 ══════════════
  await test('[RN-332.07] OS do destino encerrada antes da chegada: a parte dela vai para a fila geral', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 30, [dOs(os, 20), dSetor(PINTURA, 10)]);
    const geral = await esperando(m, 15, 'OS-GERAL-4');
    await dbRun(db, "UPDATE ordens_servico SET status = 'concluida' WHERE id = ?", [os.id]);
    await receber(ped, m, 30);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [0, 10, 15]);
  });

  await test('[RN-332.07] departamento desativado antes da chegada: a parte dele vai para a fila geral', async () => {
    const m = await material();
    const ped = await pedido(m, 30, [dSetor(SOLDA, 30)]);
    const geral = await esperando(m, 12, 'OS-GERAL-5');
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [SOLDA]);
    try {
      await receber(ped, m, 30);
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [SOLDA]);
    }
    assert.deepStrictEqual([await doSetor(m, SOLDA), await holdReq(geral)], [0, 12]);
    assert.deepStrictEqual(await mat(m), { q: 30, r: 12 });
  });

  await test('[RN-332.07] material de cliente para departamento: nao reserva (a regra do dono recusaria a entrega sem OS/projeto)', async () => {
    const m = await material({ dono: cli });
    const ped = await pedido(m, 10, [dSetor(PINTURA, 10)]);
    await receber(ped, m, 10);
    assert.strictEqual(await doSetor(m, PINTURA), 0);
  });

  // ══════════════ RN-332.05 + lote impedido (Fase 2, achado 6) ══════════════
  await test('[RN-332.05, Fase 2 achado 6] nota toda em lote BLOQUEADO + 10 livres de ajuste: o departamento fica com a posse (5), a fila geral nao leva o ajuste (B1454)', async () => {
    const m = await material({ lote: 1 });
    const geral = await esperando(m, 10, 'OS-GERAL-10');
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: 10, motivo: 'e332', lote: 'L0' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    // A entrada manual nao distribui (D4 da 74): a requisicao continua esperando com 10 livres de outra origem.
    assert.strictEqual(await holdReq(geral), 0, 'premissa');
    await receber(await pedido(m, 10, [dSetor(PINTURA, 5), dEstoque(5)]), m, 10, { lote: 'L1' });
    const lt = await dbGet(db, "SELECT status FROM lotes_almoxarifado WHERE material_id = ? AND codigo = 'L1'", [m]);
    assert.strictEqual(lt.status, 'BLOQUEADO', 'premissa: o lote nasce bloqueado sem certificado');
    assert.deepStrictEqual([await doSetor(m, PINTURA), await holdReq(geral)], [5, 0]);
  });

  // ══════════════ RN-332.08 ══════════════
  await test('[RN-332.08] retomar a distribuicao da mesma nota (servico, duas vezes) nao reserva de novo para OS nem departamento', async () => {
    const os = await novaOs();
    const m = await material();
    const daOsReq = await esperando(m, 3, os.numero);
    const rec = await receber(await pedido(m, 30, [dOs(os, 10), dSetor(PINTURA, 20)]), m, 30);
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA)], [3, 7, 20], 'premissa');
    await entradaManual(m, 50); // saldo de outra origem: a retomada nao pode reserva-lo
    await reservaChegadaService.reservarChegadaParaQuemEspera(db, ADMIN, rec);
    await reservaChegadaService.reservarChegadaParaQuemEspera(db, ADMIN, rec);
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA)], [3, 7, 20]);
    assert.deepStrictEqual(await mat(m), { q: 80, r: 30 });
  });

  await test('[RN-332.08, Fase 2 achado 2] retomar a 1a nota DEPOIS da 2a: a cascata da 1a continua a dela (nao recomeca com a 2a)', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 100, [dOs(os, 40), dSetor(PINTURA, 30), dEstoque(30)]);
    const rec1 = await receber(ped, m, 50);
    await receber(ped, m, 50);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [40, 30], 'premissa');
    await reservaChegadaService.reservarChegadaParaQuemEspera(db, ADMIN, rec1);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [40, 30]);
    assert.deepStrictEqual(await mat(m), { q: 100, r: 70 });
  });

  await test('[RN-332.08, Fase 5] retomar a 1a nota antes da 2a nao grava a parte dela duas vezes: a 2a nota ainda leva Pintura 20 + estoque 30', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 100, [dOs(os, 40), dSetor(PINTURA, 30), dEstoque(30)]);
    const rec1 = await receber(ped, m, 50);
    await reservaChegadaService.reservarChegadaParaQuemEspera(db, ADMIN, rec1);
    await receber(ped, m, 50);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [40, 30]);
    assert.deepStrictEqual(await mat(m), { q: 100, r: 70 });
  });

  // ══════════════ RN-332.04 (Fase 2, achado 1) ══════════════
  await test('[RN-332.04, Fase 2 achado 1] a requisicao do departamento que ja esperava leva primeiro; o resto vira a reserva do departamento', async () => {
    const m = await material();
    const ped = await pedido(m, 30, [dSetor(PINTURA, 30)]);
    const R = await as(SOL, async () => {
      const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: 'OS-PINT', departamento: PINTURA,
        itens: [{ material_id: m, quantidade: 12 }] });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      return r.body.id;
    });
    const a = await request(app).put(`${API}/requisicoes/${R}/aprovar`).send({});
    assert.ok(EM_ESPERA.includes(a.body.status), JSON.stringify(a.body));
    const geral = await esperando(m, 5, 'OS-GERAL-8');
    await receber(ped, m, 30);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA), await holdReq(geral)], [12, 18, 0]);
  });

  // ══════════════ Fase 2, achado 4 ══════════════
  await test('[Fase 2 achado 4] a OS de um DESTINO encerra: o que ela soltou vai para a fila geral, nao para a OS do cabecalho', async () => {
    const osCab = await novaOs();
    const osDest = await novaOs();
    const m = await material();
    await receber(await pedido(m, 20, [dOs(osDest, 20)], osCab.id), m, 20);
    assert.deepStrictEqual([await daOs(m, osDest), await daOs(m, osCab)], [20, 0], 'premissa');
    const geral = await esperando(m, 7, 'OS-GERAL-9');
    await dbRun(db, "UPDATE ordens_servico SET status = 'cancelado' WHERE id = ?", [osDest.id]);
    // eslint-disable-next-line global-require
    await require('../../services/almoxarifado/osEncerradaService').liberarReservasDaOs(db, ADMIN, osDest.id, 'cancelado');
    assert.deepStrictEqual([await daOs(m, osDest), await daOs(m, osCab), await holdReq(geral)], [0, 0, 7]);
  });

  // ══════════════ RN-332.09 ══════════════
  await test('[RN-332.09] estorno da entrada solta a reserva do departamento e a da OS (motivo do estorno); fisico e reservado 0', async () => {
    const os = await novaOs();
    const m = await material();
    const rec = await receber(await pedido(m, 30, [dOs(os, 10), dSetor(PINTURA, 20)]), m, 30);
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const e = await request(app).post(`${API}/movimentacoes/${(await movEntrada(rec)).id}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    const depois = await dbGet(db, 'SELECT status, motivo_liberacao FROM reservas_material_almoxarifado WHERE id = ?', [rs.id]);
    assert.deepStrictEqual({ ...depois }, { status: 'LIBERADA', motivo_liberacao: `Estorno da entrada do recebimento ${await numeroRec(rec)}` });
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 0]);
    assert.deepStrictEqual(await mat(m), { q: 0, r: 0 });
  });

  await test('[RN-332.09] estorno com 50 livres de outra origem: ainda tira do departamento o que a nota deu (min(reserva, estornado))', async () => {
    const m = await material();
    await entradaManual(m, 50);
    const rec = await receber(await pedido(m, 20, [dSetor(PINTURA, 20)]), m, 20);
    const e = await request(app).post(`${API}/movimentacoes/${(await movEntrada(rec)).id}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.strictEqual(await doSetor(m, PINTURA), 0);
    assert.deepStrictEqual(await mat(m), { q: 50, r: 0 });
  });

  await test('[RN-332.09] estorno RECUSADO depois de soltar: a reserva do departamento e recriada como do departamento', async () => {
    const m = await material();
    const rec = await receber(await pedido(m, 20, [dSetor(PINTURA, 20)]), m, 20);
    const [original] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    // Consome 5 do fisico pela liberacao manual + saida avulsa: o estorno de 20 nao cabe (fisico 15).
    const lib = await request(app).post(`${API}/reservas/${original.id}/liberar`).send({ quantidade: 5, motivo: 'teste e332' });
    assert.strictEqual(lib.status, 200, JSON.stringify(lib.body));
    const s = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'SAIDA', quantidade: 5, motivo: 'consumo e332', justificativa: 'consumo e332' });
    assert.ok([200, 201].includes(s.status), JSON.stringify(s.body));
    const e = await request(app).post(`${API}/movimentacoes/${(await movEntrada(rec)).id}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 400, JSON.stringify(e.body));
    const vivas = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.strictEqual(vivas.length, 1, JSON.stringify(vivas));
    assert.notStrictEqual(vivas[0].id, original.id, 'a ativa e uma reserva NOVA (a original foi solta e recriada)');
    assert.deepStrictEqual([vivas[0].setor_destino, Number(vivas[0].quantidade), vivas[0].recebimento_id, vivas[0].expira_em, vivas[0].os_id],
      [PINTURA, 15, rec, null, null]);
    assert.strictEqual(vivas[0].observacoes,
      `Compra para o departamento ${PINTURA} — recriada após estorno recusado — recebimento ${await numeroRec(rec)}`);
    assert.deepStrictEqual(await mat(m), { q: 15, r: 15 });
  });

  // ══════════════ RN-332.10 ══════════════
  await test('[RN-332.10] a reserva do departamento sai pela liberacao manual (200, LIBERADA); transferir -> 400 com a literal', async () => {
    const m = await material();
    await receber(await pedido(m, 10, [dSetor(PINTURA, 10)]), m, 10);
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const t = await request(app).put(`${API}/reservas/${rs.id}/transferir`).send({ os_referencia: 'OUTRA' });
    assert.strictEqual(t.status, 400, JSON.stringify(t.body));
    assert.strictEqual(t.body.error,
      `A reserva ${rs.id} é do departamento ${PINTURA} e não pode ser transferida para outra OS ou projeto — libere-a para voltar ao estoque.`);
    const lib = await request(app).post(`${API}/reservas/${rs.id}/liberar`).send({ motivo: 'teste e332' });
    assert.strictEqual(lib.status, 200, JSON.stringify(lib.body));
    assert.strictEqual((await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [rs.id])).status, 'LIBERADA');
    assert.deepStrictEqual(await mat(m), { q: 10, r: 0 });
  });

  // ══════════════ T3 (integracao) ══════════════
  // ══════════════ Fase 5 (achados 1 e 2) — a parte de cada item por destino fica gravada ══════════════
  // pedido de duas linhas do mesmo material e nota com os dois itens (o molde de `pedido`/`receber`, com N linhas)
  const pedido2 = async (linhas) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente',
      itens: linhas.map((l) => ({ material_id: l.m, quantidade: l.q, valor_unitario: 1, ...(l.destinos ? { destinos: l.destinos } : {}) })),
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linhas: (await dbAll(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.body.id])).map((r) => r.id) };
  };
  const receber2 = async (ped, entradas) => {
    seq += 1;
    const itens = entradas.map((e) => ({ material_id: e.m, pedido_item_id: e.linha, quantidade: e.q, quantidade_recebida: e.q }));
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: ped.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${id}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      assert.strictEqual((await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao })).status, 200, acao);
    }
    const total = entradas.reduce((s, e) => s + e.q, 0);
    const f = await request(app).put(`${API}/recebimentos/${id}/fiscal`).send({
      nota_fiscal: `NF-E332-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E332',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: total, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const movDaLinha = async (rec, linha) => (await dbGet(db, `SELECT mv.id FROM recebimentos_material_itens_almoxarifado ri
    JOIN movimentacoes_almoxarifado mv ON mv.id = ri.movimentacao_entrada_id WHERE ri.recebimento_id = ? AND ri.pedido_item_id = ?`, [rec, linha])).id;
  const estornar = async (movId) => {
    const e = await request(app).post(`${API}/movimentacoes/${movId}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
  };

  await test('[Fase 5 achado 1] nota com a linha A dividida (Pintura 10) e a linha B sem divisao: estornar so B nao solta a reserva da Pintura', async () => {
    const m = await material();
    const ped = await pedido2([{ m, q: 10, destinos: [dSetor(PINTURA, 10)] }, { m, q: 10 }]);
    const rec = await receber2(ped, [{ m, linha: ped.linhas[0], q: 10 }, { m, linha: ped.linhas[1], q: 10 }]);
    assert.strictEqual(await doSetor(m, PINTURA), 10, 'premissa');
    await estornar(await movDaLinha(rec, ped.linhas[1]));
    assert.strictEqual(await doSetor(m, PINTURA), 10);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[Fase 5 achado 1] duas linhas divididas (A Pintura 10, B Solda 10): estornar A solta a Pintura, nao a Solda', async () => {
    const m = await material();
    const ped = await pedido2([{ m, q: 10, destinos: [dSetor(PINTURA, 10)] }, { m, q: 10, destinos: [dSetor(SOLDA, 10)] }]);
    const rec = await receber2(ped, [{ m, linha: ped.linhas[0], q: 10 }, { m, linha: ped.linhas[1], q: 10 }]);
    await estornar(await movDaLinha(rec, ped.linhas[0]));
    assert.deepStrictEqual([await doSetor(m, PINTURA), await doSetor(m, SOLDA)], [0, 10]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[Fase 5 achado 2] OS 5 / Pintura 5: nota1 5 (OS), nota2 5 (Pintura), estorno da nota1, reentrega de 5 -> a OS recebe a parte dela', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 5), dSetor(PINTURA, 5)]);
    const rec1 = await receber(ped, m, 5);
    await receber(ped, m, 5);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [5, 5], 'premissa');
    await estornar((await movEntrada(rec1)).id);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 5], 'premissa: o estorno soltou a da OS');
    await receber(ped, m, 5);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [5, 5]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[T3 integracao] pedido OS 40 / Pintura 30 / estoque 30 -> nota 50 -> nota 50 -> liberar o departamento -> estorno da 2a nota', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 100, [dOs(os, 40), dSetor(PINTURA, 30), dEstoque(30)]);
    const daOsReq = await esperando(m, 15, os.numero);
    const geral = await esperando(m, 10, 'OS-GERAL-6');
    await receber(ped, m, 50);
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [15, 25, 10, 0]);
    const rec2 = await receber(ped, m, 50);
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [15, 25, 30, 10]);
    assert.deepStrictEqual(await mat(m), { q: 100, r: 80 });
    const doSetorAgora = await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA]);
    const da2a = doSetorAgora.find((r) => r.recebimento_id === rec2);
    assert.ok(da2a && Number(da2a.quantidade) === 20, JSON.stringify(doSetorAgora));
    // O estorno da 2a nota (50): solta o departamento DESTA nota (20) e a fila geral se ajusta pelo que falta (Etapa 74).
    const e = await request(app).post(`${API}/movimentacoes/${(await movEntrada(rec2)).id}/cancelar`).send({ motivo: 'estorno e332' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA)], [15, 25, 10],
      'a 1a nota continua: OS e Pintura 10');
    const fis = await mat(m);
    assert.strictEqual(fis.q, 50);
    assert.ok(fis.r <= 50 + 1e-9, JSON.stringify(fis));
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
