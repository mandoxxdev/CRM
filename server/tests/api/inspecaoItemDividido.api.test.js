/**
 * Etapa 334 (RN-PC.18, 3a parte; B136) — a inspecao que aprova e a nao conformidade que aceita, num item de pedido DIVIDIDO entre destinos
 * (Etapa 324), seguem a divisao como a chegada direta da Etapa 332: OS primeiro (fila da OS, depois a reserva da OS), depois o departamento
 * (fila do departamento, depois a reserva do departamento), o resto livre (fila geral). A parte de cada liberacao fica gravada e a nota
 * seguinte da mesma linha a conta. Plano: docs/superpowers/plans/2026-12-12-compras-etapa334-inspecao-do-item-dividido.md
 *
 * Pelas ROTAS (pedido por `/api/compras/pedidos` com `destinos`, a nota pelas seis portas, `/recebimentos/itens/:id/inspecionar` com o
 * perfil QUALIDADE, `/nao-conformidades/:id/decidir`, requisicoes, estorno por `/movimentacoes/:id/cancelar`, `/reservas/:id/ajustar-destino`)
 * e pelo SERVICO (`partesDaLiberacao`, a OS encerrada sem o item).
 *
 * Executar: cd server && node tests/api/inspecaoItemDividido.api.test.js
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

const ADMIN = { id: 3341, nome: 'Admin E334', role: 'admin', is_superadmin: 1, email: 'e334a@test.com' };
const SOL = { id: 3342, nome: 'Solicitante E334', role: 'admin', is_superadmin: 1, email: 'e334s@test.com' };
const QUALIDADE = { id: 3343, nome: 'Inspetora E334', perfil_almoxarifado: 'QUALIDADE', email: 'e334q@test.com' };
const API = '/api/almoxarifado';
const EM_ESPERA = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'];
const PINTURA = 'Pintura E334';
const SOLDA = 'Solda E334';

(async () => {
  console.log('\n=== Etapa 334: inspecao e NC do item dividido ===\n');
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
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E334')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E334','33433433000134','ativo')")).lastID;

  let seq = 0;
  const novaOs = async (status = 'em_andamento') => {
    seq += 1;
    const numero = `E334-${seq}`;
    const id = (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, ?)', [numero, cli, status])).lastID;
    return { id, numero };
  };
  // critico = 1: a nota retem o item inteiro para inspecao; critico = 0: entra livre (a chegada da 332).
  const material = async ({ lote = 0 } = {}) => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id, material_critico,
       controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, 1, ?, ?)`, [`E334-M${seq}`, `Mat E334 ${seq}`, forn, lote, lote])).lastID;
  };
  const critico = (m, v) => dbRun(db, 'UPDATE materiais_almoxarifado SET material_critico = ? WHERE id = ?', [v, m]);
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
      nota_fiscal: `NF-E334-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E334',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: q, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const itemRec = (rec, m) => dbGet(db, 'SELECT * FROM recebimentos_material_itens_almoxarifado WHERE recebimento_id = ? AND material_id = ?', [rec, m]);
  const inspecionar = async (rec, m, a, r) => {
    const it = await itemRec(rec, m);
    const res = await as(QUALIDADE, () => request(app).post(`${API}/recebimentos/itens/${it.id}/inspecionar`)
      .send({ quantidade_aprovada: a, quantidade_reprovada: r, encaminhamento: r > 0 ? 'DEVOLVER' : undefined }));
    assert.strictEqual(res.status, 201, JSON.stringify(res.body));
    return res.body;
  };
  const ncDa = (inspecaoId) => dbGet(db, "SELECT * FROM nao_conformidades_almoxarifado WHERE referencia_tipo = 'INSPECAO' AND referencia_id = ?", [inspecaoId]);
  const aceitar = async (inspecaoId) => {
    const nc = await ncDa(inspecaoId);
    assert.ok(nc && nc.status === 'ABERTA', 'premissa: NC aberta automaticamente');
    const d = await as(QUALIDADE, () => request(app).post(`${API}/nao-conformidades/${nc.id}/decidir`)
      .send({ decisao: 'ACEITAR_SOB_DESVIO', justificativa: 'teste e334' }));
    assert.strictEqual(d.status, 200, JSON.stringify(d.body));
    assert.strictEqual(d.body.liberacao.efeito, 'LIBERADA', JSON.stringify(d.body.liberacao));
    return d.body;
  };
  const movEntrada = (rec) => dbGet(db, "SELECT * FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA'", [rec]);
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r, COALESCE(quantidade_em_inspecao,0) i
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  const partes = async (rec, m) => (await dbAll(db, `SELECT tipo, os_id, setor, quantidade FROM recebimento_itens_destinos_almoxarifado
    WHERE recebimento_item_id = ? ORDER BY id`, [(await itemRec(rec, m)).id])).map((p) => [p.tipo, p.os_id || p.setor || null, Number(p.quantidade)]);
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
  const estornar = async (rec) => request(app).post(`${API}/movimentacoes/${(await movEntrada(rec)).id}/cancelar`).send({ motivo: 'estorno e334' });

  // ══════════════ RN-334.01 (regressao) ══════════════
  await test('[RN-334.01] item SEM divisao, pedido sem OS: a inspecao aprova e a fila geral leva, como hoje; nada gravado na parte', async () => {
    const m = await material();
    const R = await esperando(m, 4, 'OS-GERAL-1');
    const rec = await receber(await pedido(m, 10, null), m, 10);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 0, i: 10 }, 'premissa: retido inteiro');
    await inspecionar(rec, m, 10, 0);
    assert.strictEqual(await holdReq(R), 4);
    assert.deepStrictEqual(await ativas("material_id = ? AND origem = 'MANUAL'", [m]), []);
    assert.deepStrictEqual(await partes(rec, m), []);
  });

  await test('[RN-334.01] item SEM divisao, pedido COM OS: o aprovado vira a reserva da OS do cabecalho, como hoje', async () => {
    const os = await novaOs();
    const m = await material();
    const rec = await receber(await pedido(m, 10, null, os.id), m, 10);
    await inspecionar(rec, m, 10, 0);
    assert.strictEqual(await daOs(m, os), 10);
    assert.deepStrictEqual(await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]), []);
  });

  // ══════════════ RN-334.02 / 06 / 10 ══════════════
  await test('[RN-334.02/06/10] OS 6 / Pintura 4 / estoque 5, nota de 15 retida: a inspecao aprova 15 -> fila da OS 2, reserva da OS 4, reserva do departamento 4 (nota, motivo), fila geral 3; tudo sob a trava', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 15, [dOs(os, 6), dSetor(PINTURA, 4), dEstoque(5)]);
    const daOsReq = await esperando(m, 2, os.numero);
    const geral = await esperando(m, 3, 'OS-GERAL-2');
    const rec = await receber(ped, m, 15);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral), await holdReq(daOsReq)], [0, 0, 0, 0],
      'premissa: o retido nao se distribui na chegada');
    const original = stockService.criarReservaSemTrava;
    const travado = [];
    stockService.criarReservaSemTrava = async (dbx, u, data, op = {}) => {
      if (op.setor_destino) travado.push(trava.travado(data.material_id));
      return original(dbx, u, data, op);
    };
    let r;
    try { r = await inspecionar(rec, m, 15, 0); } finally { stockService.criarReservaSemTrava = original; }
    assert.deepStrictEqual(travado, [true], 'RN-334.10: a reserva do departamento nasce dentro da secao da inspecao');
    assert.ok(!('lote_impedido' in r), 'a resposta da inspecao nao muda');
    assert.deepStrictEqual([await holdReq(daOsReq), await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [2, 4, 4, 3]);
    const [rs] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.deepStrictEqual([rs.origem, rs.setor_destino, Number(rs.quantidade), rs.recebimento_id, rs.requisicao_id, rs.expira_em, rs.observacoes],
      ['MANUAL', PINTURA, 4, rec, null, null, `Compra para o departamento ${PINTURA}`]);
    assert.deepStrictEqual(await partes(rec, m), [['os', os.id, 6], ['setor', PINTURA, 4], ['estoque', null, 5]], 'RN-334.04: a parte gravada');
    assert.deepStrictEqual(await mat(m), { q: 15, r: 13, i: 0 });
  });

  await test('[RN-334.06] a requisicao do departamento que ja esperava leva primeiro na liberacao; o resto vira a reserva do departamento', async () => {
    const m = await material();
    const ped = await pedido(m, 10, [dSetor(PINTURA, 10)]);
    const R = await esperando(m, 3, 'OS-PINT', PINTURA);
    const outra = await esperando(m, 2, 'OS-SOLDA', SOLDA);
    const rec = await receber(ped, m, 10);
    await inspecionar(rec, m, 10, 0);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA), await holdReq(outra)], [3, 7, 0]);
  });

  await test('[RN-334.06] departamento desativado e OS encerrada: a parte deles vai para a fila geral', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 4), dSetor(SOLDA, 6)]);
    const geral = await esperando(m, 10, 'OS-GERAL-3');
    const rec = await receber(ped, m, 10);
    await dbRun(db, "UPDATE ordens_servico SET status = 'concluido' WHERE id = ?", [os.id]);
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [SOLDA]);
    try {
      await inspecionar(rec, m, 10, 0);
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [SOLDA]);
    }
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, SOLDA), await holdReq(geral)], [0, 0, 10]);
  });

  await test('[RN-334.02] excedente: a linha OS 6 / Pintura 4 ja cheia pela inspecao; mais 2 liberados do mesmo item (servico) sao excedente -> livre; sem item: sem divisao', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const rec = await receber(ped, m, 10);
    await inspecionar(rec, m, 10, 0);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
    // eslint-disable-next-line global-require
    const rcs = require('../../services/almoxarifado/reservaChegadaService');
    assert.strictEqual(await trava.comLockDoMaterial(m, () => rcs.partesDaLiberacao(db, 0, m, 2)), null, 'sem item: sem divisao');
    const it = await itemRec(rec, m);
    const outro = await material();
    assert.strictEqual(await trava.comLockDoMaterial(outro, () => rcs.partesDaLiberacao(db, it.id, outro, 2)), null,
      'item de outro material: sem divisao (nada gravado)');
    const p2 = await trava.comLockDoMaterial(m, () => rcs.partesDaLiberacao(db, it.id, m, 2));
    assert.deepStrictEqual([[...p2.os], [...p2.setores], p2.livre], [[], [], 2], 'a linha ja esta cheia: os 2 sao excedente');
    assert.deepStrictEqual((await partes(rec, m)).slice(-1), [['excedente', null, 2]]);
    // Pela porta inteira: a liberacao de 2 (com o fisico) vai para a fila geral, nao para a OS nem para a Pintura.
    const geral = await esperando(m, 2, 'OS-GERAL-4');
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: m, tipo: 'ENTRADA', quantidade: 2, motivo: 'setup e334' });
    await rcs.reservarLiberacaoParaQuemEspera(db, ADMIN, { origem: 'INSPECAO', documento_id: 999, material_id: m, quantidade: 2,
      recebimento_id: rec, recebimento_item_id: it.id });
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [6, 4, 2]);
  });

  // ══════════════ RN-334.03 / 05 ══════════════
  await test('[RN-334.03] inspecao 7/3 -> OS 6 + Pintura 1; a NC aceita os 3 -> Pintura +3 (continua de onde a inspecao parou)', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const rec = await receber(ped, m, 10);
    const insp = await inspecionar(rec, m, 7, 3);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 1]);
    await aceitar(insp.id);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
    assert.deepStrictEqual(await partes(rec, m), [['os', os.id, 6], ['setor', PINTURA, 1], ['setor', PINTURA, 3]]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10, i: 0 });
  });

  await test('[RN-334.03] inspecao reprova tudo (0/10) e a NC aceita os 10: a cascata comeca do zero (OS 6, Pintura 4)', async () => {
    const os = await novaOs();
    const m = await material();
    const rec = await receber(await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]), m, 10);
    const insp = await inspecionar(rec, m, 0, 10);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 0]);
    await aceitar(insp.id);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  await test('[RN-334.04] a nota seguinte conta o que a inspecao liberou: 1a nota 5 inspecionada -> OS 5; 2a nota 5 livre -> OS 1 + Pintura 4', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const rec1 = await receber(ped, m, 5);
    await inspecionar(rec1, m, 5, 0);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [5, 0]);
    await critico(m, 0);
    await receber(ped, m, 5);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4], 'sem contar a inspecionada a 2a nota daria OS 5 de novo');
  });

  await test('[RN-334.05] o que esta em inspecao nao conta: 1a nota 5 retida; 2a nota 5 livre -> OS 5; a inspecao aprova 5 -> OS 1 + Pintura 4', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const rec1 = await receber(ped, m, 5);
    await critico(m, 0);
    await receber(ped, m, 5);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [5, 0], 'a 2a nota atende a OS antes');
    await inspecionar(rec1, m, 5, 0);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  await test('[RN-334.05] o reprovado que a NC nao aceitou nao conta: inspecao 2/8 -> OS 2; nota seguinte 8 livre -> OS 4 + Pintura 4', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 18, [dOs(os, 6), dSetor(PINTURA, 4), dEstoque(8)]);
    const rec1 = await receber(ped, m, 10);
    await inspecionar(rec1, m, 2, 8);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [2, 0], 'premissa');
    await critico(m, 0);
    await receber(ped, m, 8);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  // ══════════════ RN-334.07 ══════════════
  await test('[RN-334.07] sem desconto de retomada: nota com duas linhas da mesma OS (4 + 4), as duas retidas — a inspecao da 2a ainda reserva 4 para a OS', async () => {
    const os = await novaOs();
    const m = await material();
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente',
      itens: [{ material_id: m, quantidade: 4, valor_unitario: 1, destinos: [dOs(os, 4)] },
        { material_id: m, quantidade: 4, valor_unitario: 1, destinos: [dOs(os, 4)] }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    const linhas = (await dbAll(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.body.id])).map((x) => x.id);
    // A nota pelo SERVICO de processamento nao separa critico por item: retem os dois. Decide A primeiro, depois B.
    seq += 1;
    const itens = linhas.map((l) => ({ material_id: m, pedido_item_id: l, quantidade: 4, quantidade_recebida: 4 }));
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: p.body.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const rec = c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${rec}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      assert.strictEqual((await request(app).post(`${API}/recebimentos/${rec}/workflow`).send({ acao })).status, 200);
    }
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${rec}/fiscal`).send({
      nota_fiscal: `NF-E334-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E334',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: 8, itens,
    })).status, 200);
    assert.strictEqual((await request(app).post(`${API}/recebimentos/${rec}/workflow`).send({ acao: 'processar' })).status, 200);
    const its = await dbAll(db, 'SELECT id FROM recebimentos_material_itens_almoxarifado WHERE recebimento_id = ? ORDER BY id', [rec]);
    for (const it of its) {
      // eslint-disable-next-line no-await-in-loop
      const r = await as(QUALIDADE, () => request(app).post(`${API}/recebimentos/itens/${it.id}/inspecionar`)
        .send({ quantidade_aprovada: 4, quantidade_reprovada: 0 }));
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    }
    assert.strictEqual(await daOs(m, os), 8, 'o desconto da retomada (reservas da nota para a OS) zeraria a 2a');
  });

  // ══════════════ RN-334.08 ══════════════
  await test('[RN-334.08] lote do item BLOQUEADO + 10 livres de outra origem: a inspecao aprova 10 -> o departamento fica com a posse (5), a fila geral nao leva o livre alheio; a resposta diz o lote', async () => {
    const m = await material({ lote: 1 });
    const geral = await esperando(m, 10, 'OS-GERAL-6');
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: 10, motivo: 'e334', lote: 'L0' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    assert.strictEqual(await holdReq(geral), 0, 'premissa: a entrada manual nao distribui');
    const rec = await receber(await pedido(m, 10, [dSetor(PINTURA, 5), dEstoque(5)]), m, 10, { lote: 'L1' });
    const lt = await dbGet(db, "SELECT status FROM lotes_almoxarifado WHERE material_id = ? AND codigo = 'L1'", [m]);
    assert.strictEqual(lt.status, 'BLOQUEADO', 'premissa: o lote nasce bloqueado sem certificado');
    const r = await inspecionar(rec, m, 10, 0);
    assert.strictEqual(r.lote_impedido, 'L1');
    assert.deepStrictEqual([await doSetor(m, PINTURA), await holdReq(geral)], [5, 0]);
  });

  // ══════════════ RN-334.09 ══════════════
  await test('[RN-334.09] estorno da entrada inspecionada (aprovada inteira) solta a reserva do departamento e a da OS que a liberacao criou', async () => {
    const os = await novaOs();
    const m = await material();
    const rec = await receber(await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]), m, 10);
    await inspecionar(rec, m, 10, 0);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4], 'premissa');
    const e = await estornar(rec);
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 0]);
    assert.deepStrictEqual(await mat(m), { q: 0, r: 0, i: 0 });
  });

  await test('[RN-334.09] estorno recusado depois de soltar: a reserva do departamento da liberacao e recriada como do departamento', async () => {
    const m = await material();
    const rec = await receber(await pedido(m, 10, [dSetor(PINTURA, 10)]), m, 10);
    await inspecionar(rec, m, 10, 0);
    const [original] = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    const lib = await request(app).post(`${API}/reservas/${original.id}/liberar`).send({ quantidade: 3, motivo: 'teste e334' });
    assert.strictEqual(lib.status, 200, JSON.stringify(lib.body));
    const s = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'SAIDA', quantidade: 3, motivo: 'consumo e334', justificativa: 'consumo e334' });
    assert.ok([200, 201].includes(s.status), JSON.stringify(s.body));
    const e = await estornar(rec);
    assert.strictEqual(e.status, 400, JSON.stringify(e.body));
    const vivas = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.strictEqual(vivas.length, 1, JSON.stringify(vivas));
    assert.notStrictEqual(vivas[0].id, original.id);
    assert.deepStrictEqual([vivas[0].setor_destino, Number(vivas[0].quantidade), vivas[0].recebimento_id], [PINTURA, 7, rec]);
    assert.deepStrictEqual(await mat(m), { q: 7, r: 7, i: 0 });
  });

  // ══════════════ RN-334.01 (OS encerrada) ══════════════
  await test('[RN-334.01] a OS encerrada que solta a compra dela redistribui como hoje (sem item): fila geral, nada gravado de novo', async () => {
    const os = await novaOs();
    const m = await material();
    const rec = await receber(await pedido(m, 6, [dOs(os, 6)]), m, 6);
    await inspecionar(rec, m, 6, 0);
    assert.strictEqual(await daOs(m, os), 6, 'premissa');
    const antes = (await partes(rec, m)).length;
    const geral = await esperando(m, 6, 'OS-GERAL-5');
    await dbRun(db, "UPDATE ordens_servico SET status = 'cancelado' WHERE id = ?", [os.id]);
    // eslint-disable-next-line global-require
    await require('../../services/almoxarifado/osEncerradaService').liberarReservasDaOs(db, ADMIN, os.id, 'cancelado');
    assert.deepStrictEqual([await daOs(m, os), await holdReq(geral), (await partes(rec, m)).length], [0, 6, antes]);
  });

  // ══════════════ RN-334.11 + integracao ══════════════
  await test('[RN-334.11, integracao] inspecao 6/4 -> OS 6; NC aceita 4 -> Pintura 4; Ajustar 2 da Pintura para a OS; nota seguinte de 2 (livre) repoe a Pintura; estorno recusado (reprovado) deixa tudo', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 12, [dOs(os, 6), dSetor(PINTURA, 6)]);
    const rec = await receber(ped, m, 10);
    const insp = await inspecionar(rec, m, 6, 4);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 0]);
    await aceitar(insp.id);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
    const [rs] = await ativas('material_id = ? AND setor_destino = ?', [m, PINTURA]);
    const aj = await request(app).post(`${API}/reservas/${rs.id}/ajustar-destino`)
      .send({ quantidade: 2, para: { tipo: 'os', os_id: os.id }, motivo: 'pintura adiantou' });
    assert.strictEqual(aj.status, 200, JSON.stringify(aj.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [8, 2]);
    await critico(m, 0);
    await receber(ped, m, 2);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [8, 4], 'a nota seguinte repoe o destino que cedeu (RN-333.14)');
    const e = await estornar(rec);
    assert.strictEqual(e.status, 400, 'a entrada com reprovado nao se estorna (Etapa 71)');
    assert.deepStrictEqual(await mat(m), { q: 12, r: 12, i: 0 });
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
