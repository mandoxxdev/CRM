/**
 * Etapa 335 (RN-PC.18, 4a parte; B136) — liberar um lote BLOQUEADO passa a reserva da OS de um DESTINO de item dividido (Etapa 324) e a
 * reserva do DEPARTAMENTO (Etapa 332) a requisicao desse destino que ja esperava — como a Etapa 230 fazia so com a OS do cabecalho da nota.
 * Ordem OS -> departamento, um teto so (o livre do lote), a sobra recriada como era, a parte gravada sem mudar, o resto para a fila geral.
 * Plano: docs/superpowers/plans/2026-12-12-compras-etapa335-lote-liberado-do-item-dividido.md
 *
 * Pelas ROTAS: pedido por `/api/compras/pedidos` com `destinos`, a nota pelas seis portas (o lote nasce BLOQUEADO: material com controle de
 * lote e de certificado), requisicoes pela rota (criar + aprovar: esperam sem saldo), `PUT /lotes/:id/status` com `ATIVO`.
 *
 * Executar: cd server && node tests/api/loteLiberadoItemDividido.api.test.js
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

const ADMIN = { id: 3351, nome: 'Admin E335', role: 'admin', is_superadmin: 1, email: 'e335a@test.com' };
const SOL = { id: 3352, nome: 'Solicitante E335', role: 'admin', is_superadmin: 1, email: 'e335s@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E335';
const SOLDA = 'Solda E335';

(async () => {
  console.log('\n=== Etapa 335: liberar o lote passa a reserva da OS de destino e a do departamento ===\n');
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
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E335')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E335','33533533000135','ativo')")).lastID;

  let seq = 0;
  const novaOs = async () => {
    seq += 1;
    const numero = `E335-${seq}`;
    const id = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, 'em_andamento')", [numero, cli])).lastID;
    return { id, numero };
  };
  // Controle de lote e de certificado, sem inspecao: a nota entra livre e o lote nasce BLOQUEADO (sem certificado).
  const material = async () => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id, material_critico,
       controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, 0, 1, 1)`, [`E335-M${seq}`, `Mat E335 ${seq}`, forn])).lastID;
  };
  const pedido = async (m, q, destinos) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', itens: [{ material_id: m, quantidade: q, valor_unitario: 1, ...(destinos ? { destinos } : {}) }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    return { id: p.body.id, linha: (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id };
  };
  const dOs = (os, quantidade) => ({ tipo: 'os', os_id: os.id, quantidade });
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  const dEstoque = (quantidade) => ({ tipo: 'estoque', quantidade });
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
      nota_fiscal: `NF-E335-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E335',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: total, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const lote = (m, codigo) => dbGet(db, 'SELECT * FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?', [m, codigo]);
  const liberarLote = async (m, codigo) => {
    const lt = await lote(m, codigo);
    assert.strictEqual(lt.status, 'BLOQUEADO', `premissa: o lote ${codigo} nasce bloqueado sem certificado`);
    const r = await request(app).put(`${API}/lotes/${lt.id}/status`).send({ status: 'ATIVO', justificativa: 'certificado chegou e335' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const statusReq = async (reqId) => (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [reqId])).status;
  const partesDaNota = async (rec) => (await dbAll(db, `SELECT rd.recebimento_item_id, rd.tipo, rd.os_id, rd.setor, rd.quantidade
    FROM recebimento_itens_destinos_almoxarifado rd JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = rd.recebimento_item_id
    WHERE ri.recebimento_id = ? ORDER BY rd.id`, [rec])).map((p) => [p.recebimento_item_id, p.tipo, p.os_id || p.setor || null, Number(p.quantidade)]);
  const esperando = async (m, q, osReferencia, departamento) => {
    const id = await as(SOL, async () => {
      const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: osReferencia, ...(departamento ? { departamento } : {}),
        itens: [{ material_id: m, quantidade: q }] });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      return r.body.id;
    });
    const a = await request(app).put(`${API}/requisicoes/${id}/aprovar`).send({});
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.ok(EM_ESPERA.includes(a.body.status), 'premissa: sem saldo a aprovacao espera');
    return id;
  };

  // ══════════════ RN-335.02 / 03 / 06 / 11 (integracao pela rota) ══════════════
  await test('[RN-335.02/03/06/11] OS de destino 6 / Pintura 4, nota de 10 em L1 bloqueado; a OS espera 4 e a Pintura 3 -> liberar L1 pela rota: OS 4 e Pintura 3 reservadas com a marca da nota, a posse fica com 2 e 1, a parte gravada nao muda', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const Ros = await esperando(m, 4, os.numero);
    const Rpint = await esperando(m, 3, 'OS-PINT-1', PINTURA);
    const rec = await receber(ped, m, [[10, 'L1']]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(Ros), await holdReq(Rpint)], [6, 4, 0, 0],
      'premissa: com o lote bloqueado a chegada deixa a posse com a OS e o departamento e as filas sem nada');
    const partesAntes = await partesDaNota(rec);
    const r = await liberarLote(m, 'L1');
    assert.deepStrictEqual([await holdReq(Ros), await holdReq(Rpint)], [4, 3], 'a requisicao do destino continuou esperando com o lote liberado');
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [2, 1], 'a posse que ninguem pediu fica com o destino');
    assert.deepStrictEqual([await statusReq(Ros), await statusReq(Rpint)], ['TOTALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA']);
    assert.strictEqual(r.reservado_para_quem_esperava.quantidade, 7, JSON.stringify(r.reservado_para_quem_esperava));
    assert.deepStrictEqual(await partesDaNota(rec), partesAntes, 'RN-335.06: a parte gravada do item nao muda');
    const marcas = (await ativas('requisicao_id IN (?, ?)', [Ros, Rpint])).map((x) => x.recebimento_id);
    assert.deepStrictEqual(marcas, [rec, rec], 'RN-335.06: a reserva da requisicao leva a marca da nota');
  });

  await test('[RN-335.03] so a requisicao DO departamento leva (a da Solda nao), e o departamento desativado depois continua casando', async () => {
    const m = await material();
    const ped = await pedido(m, 10, [dSetor(PINTURA, 10)]);
    const Rsolda = await esperando(m, 3, 'OS-SOLDA-2', SOLDA);
    const Rpint = await esperando(m, 2, 'OS-PINT-2', PINTURA);
    await receber(ped, m, [[10, 'L1']]);
    assert.deepStrictEqual([await doSetor(m, PINTURA), await holdReq(Rpint)], [10, 0], 'premissa');
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [PINTURA]);
    try {
      await liberarLote(m, 'L1');
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [PINTURA]);
    }
    assert.deepStrictEqual([await holdReq(Rpint), await holdReq(Rsolda), await doSetor(m, PINTURA)], [2, 0, 8]);
  });

  // ══════════════ RN-335.04 ══════════════
  await test('[RN-335.04] ordem e teto unico: OS 6 em L1 e Pintura 4 em L2 (mesma nota, mesma linha); a Pintura (mais antiga) e a OS esperam 4 cada; L2 ativo a parte; liberar L1 (6) -> OS 4, Pintura 2', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const Rpint = await esperando(m, 4, 'OS-PINT-3', PINTURA);
    const Ros = await esperando(m, 4, os.numero);
    const rec = await receber(ped, m, [[6, 'L1'], [4, 'L2']]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4], 'premissa: a posse da nota');
    assert.deepStrictEqual((await partesDaNota(rec)).map((p) => p.slice(1)), [['os', os.id, 6], ['setor', PINTURA, 4]], 'premissa: a cascata');
    // L2 passa a ativo SEM a liberacao (isola o teto do L1): nenhuma distribuicao roda aqui.
    await dbRun(db, "UPDATE lotes_almoxarifado SET status = 'ATIVO' WHERE id = ?", [(await lote(m, 'L2')).id]);
    assert.strictEqual(await holdReq(Rpint), 0, 'premissa');
    await liberarLote(m, 'L1');
    assert.deepStrictEqual([await holdReq(Ros), await holdReq(Rpint)], [4, 2], 'a OS vem antes do departamento e o teto do lote e um so');
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [2, 2]);
  });

  // ══════════════ RN-335.05 ══════════════
  await test('[RN-335.05] a fila do destino nao leva (a reserva da requisicao falha): a sobra volta como reserva da OS e do departamento, com a marca da nota', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 8, [dOs(os, 4), dSetor(PINTURA, 4)]);
    const Ros = await esperando(m, 2, os.numero);
    const Rpint = await esperando(m, 3, 'OS-PINT-4', PINTURA);
    const rec = await receber(ped, m, [[8, 'L1']]);
    const original = stockService.criarReserva;
    stockService.criarReserva = async (dbx, u, data, op = {}) => {
      if (op && op.requisicao_id && Number(data.material_id) === Number(m)) throw new Error('falha simulada e335');
      return original(dbx, u, data, op);
    };
    try { await liberarLote(m, 'L1'); } finally { stockService.criarReserva = original; }
    assert.deepStrictEqual([await holdReq(Ros), await holdReq(Rpint)], [0, 0], 'premissa: a fila nao levou');
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [4, 4], 'a sobra nao voltou para o destino');
    const recriadaSetor = (await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).slice(-1)[0];
    assert.deepStrictEqual([recriadaSetor.origem, saldo(recriadaSetor), recriadaSetor.recebimento_id, recriadaSetor.requisicao_id, recriadaSetor.expira_em,
      recriadaSetor.os_id, recriadaSetor.observacoes],
    ['MANUAL', 3, rec, null, null, null, `Compra para o departamento ${PINTURA} — não coube na requisição do departamento na liberação do lote L1`]);
    const recriadaOs = (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).slice(-1)[0];
    assert.deepStrictEqual([saldo(recriadaOs), recriadaOs.recebimento_id, recriadaOs.os_referencia], [2, rec, os.numero]);
  });

  // ══════════════ RN-335.07 ══════════════
  await test('[RN-335.07] OS 4 / Pintura 3 / estoque 3; a OS espera 2, a Pintura 1, a fila geral 5 -> liberar L1: 2, 1 e so 3 para a fila geral (a posse fica)', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 4), dSetor(PINTURA, 3), dEstoque(3)]);
    const Ros = await esperando(m, 2, os.numero);
    const Rpint = await esperando(m, 1, 'OS-PINT-5', PINTURA);
    const Rgeral = await esperando(m, 5, 'OS-GERAL-5');
    await receber(ped, m, [[10, 'L1']]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(Rgeral)], [4, 3, 0], 'premissa');
    const r = await liberarLote(m, 'L1');
    assert.deepStrictEqual([await holdReq(Ros), await holdReq(Rpint), await holdReq(Rgeral)], [2, 1, 3]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [2, 2]);
    assert.strictEqual(r.reservado_para_quem_esperava.quantidade, 6);
  });

  // ══════════════ RN-335.08 ══════════════
  await test('[RN-335.08] sem ninguem do departamento esperando: a reserva do departamento fica intacta (mesmo id, sem liberacao); a fila geral nao a leva', async () => {
    const m = await material();
    const ped = await pedido(m, 4, [dSetor(PINTURA, 4)]);
    const Rgeral = await esperando(m, 4, 'OS-GERAL-6');
    await receber(ped, m, [[4, 'L1']]);
    const [antes] = await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA]);
    await liberarLote(m, 'L1');
    const depois = await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA]);
    assert.deepStrictEqual(depois.map((x) => [x.id, saldo(x)]), [[antes.id, 4]]);
    const lib = await dbGet(db, "SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE reserva_id = ? AND tipo = 'LIBERACAO_RESERVA'", [antes.id]);
    assert.strictEqual(Number(lib.n), 0);
    assert.strictEqual(await holdReq(Rgeral), 0);
  });

  // ══════════════ RN-335.09 ══════════════
  await test('[RN-335.09] abono do departamento: duas notas de 4 (L1 e L2 bloqueados), Pintura 4 + 4; a Pintura espera 4; liberar L1 -> leva 4 (sem o abono a reserva sobre L2 contava duas vezes)', async () => {
    const m = await material();
    const ped = await pedido(m, 8, [dSetor(PINTURA, 8)]);
    const Rpint = await esperando(m, 4, 'OS-PINT-7', PINTURA);
    const rec1 = await receber(ped, m, [[4, 'L1']]);
    const rec2 = await receber(ped, m, [[4, 'L2']]);
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).map((x) => [x.recebimento_id, saldo(x)]),
      [[rec1, 4], [rec2, 4]], 'premissa: a posse das duas notas');
    await liberarLote(m, 'L1');
    assert.strictEqual(await holdReq(Rpint), 4);
    assert.deepStrictEqual((await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA])).map((x) => [x.recebimento_id, saldo(x)]),
      [[rec2, 4]], 'a reserva da nota do lote ainda bloqueado fica');
  });

  // ══════════════ RN-335.10 ══════════════
  await test('[RN-335.10] soltar e reservar para o destino acontecem dentro da trava do material', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 6, [dOs(os, 3), dSetor(PINTURA, 3)]);
    await esperando(m, 2, os.numero);
    await esperando(m, 2, 'OS-PINT-8', PINTURA);
    await receber(ped, m, [[6, 'L1']]);
    const lib = stockService.liberarReserva;
    const cri = stockService.criarReserva;
    const visto = [];
    stockService.liberarReserva = async (...a) => { visto.push(['liberar', trava.travado(m)]); return lib(...a); };
    stockService.criarReserva = async (dbx, u, data, op) => {
      if (Number(data.material_id) === Number(m)) visto.push(['reservar', trava.travado(m)]);
      return cri(dbx, u, data, op);
    };
    try { await liberarLote(m, 'L1'); } finally { stockService.liberarReserva = lib; stockService.criarReserva = cri; }
    assert.deepStrictEqual(visto, [['liberar', true], ['reservar', true], ['liberar', true], ['reservar', true]]);
  });

  // ══════════════ RN-335.01 ══════════════
  await test('[RN-335.01] item dividido so com o estoque geral: liberar o lote vai para a fila geral, como hoje', async () => {
    const m = await material();
    const ped = await pedido(m, 4, [dEstoque(4)]);
    const Rgeral = await esperando(m, 4, 'OS-GERAL-9');
    await receber(ped, m, [[4, 'L1']]);
    assert.strictEqual(await holdReq(Rgeral), 0, 'premissa: o lote bloqueado nao vai a fila');
    await liberarLote(m, 'L1');
    assert.strictEqual(await holdReq(Rgeral), 4);
    assert.deepStrictEqual(await ativas("material_id = ? AND origem = 'MANUAL'", [m]), []);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
