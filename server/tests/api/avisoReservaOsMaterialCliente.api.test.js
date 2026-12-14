/**
 * Etapa 355 (a), C430 — a nota de PEDIDO com OS cujo material e de outro cliente (ou a OS sem cliente) entra livre e a reserva da OS nao
 * nasce (B1153/B1154); ate aqui isso so ia para o log do servidor. Agora a resposta do processamento diz (RN-355.01/02, B1765):
 * `avisos_reserva_os: ["<frase do dono> — o material entrou livre, sem reserva para a OS <n>."]`, so quando ha.
 *
 * Pelas tres portas que processam a nota: `POST /recebimentos/:id/processar` (a da tela), `POST /workflow` com `acao: 'processar'` e
 * `POST /aprovar` (que, numa nota em entrada fiscal, processa). O harness nao tem `ordens_servico` (tabela core): o teste a cria.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa355-aviso-do-material-de-cliente-e-filtro-baixo.md
 * Executar: cd server && node tests/api/avisoReservaOsMaterialCliente.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); });
}

const ADMIN = { id: 3551, nome: 'Admin E355', role: 'admin', is_superadmin: 1, email: 'e355a@test.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 355 (a): o aviso da nota de material de cliente que nao reservou para a OS ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-14')`);
  const cliA = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Metalurgica X E355')")).lastID;
  const cliB = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Industria Y E355')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E355','35500000000355','ativo')")).lastID;

  let seq = 0;
  const novaOs = async (clienteId) => {
    seq += 1;
    const numero = `E355-OS${seq}`;
    return { id: (await dbRun(db, "INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, 'em_andamento')",
      [numero, clienteId])).lastID, numero };
  };
  const material = async (cliente = null) => {
    seq += 1;
    const codigo = `E355-M${seq}`;
    return { id: (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id, proprietario_cliente_id)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, ?)`, [codigo, codigo, forn, cliente])).lastID, codigo };
  };
  /** Pedido com OS -> recebimento -> ate a entrada fiscal. Devolve o id do recebimento. */
  const notaDoPedido = async (m, q, osId, { ateFiscal = true } = {}) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', os_id: osId, itens: [{ material_id: m, quantidade: q, valor_unitario: 1 }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    const linha = (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id;
    const itens = [{ material_id: m, pedido_item_id: linha, quantidade: q, quantidade_recebida: q }];
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: p.body.id, itens,
      ...(ateFiscal ? {} : { nota_fiscal: `NF-E355-D${m}` }) }); // o ramo direto da entrada no material de cliente exige o documento
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    if (!ateFiscal) return c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${c.body.id}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const w = await request(app).post(`${API}/recebimentos/${c.body.id}/workflow`).send({ acao });
      assert.strictEqual(w.status, 200, acao + JSON.stringify(w.body));
    }
    seq += 1;
    const f = await request(app).put(`${API}/recebimentos/${c.body.id}/fiscal`).send({
      nota_fiscal: `NF-E355-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E355',
      data_emissao_nf: '2026-12-13', data_entrada_nf: '2026-12-14', valor_total_nota: q, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    return c.body.id;
  };
  const reservasDaOs = (m) => dbAll(db, "SELECT id FROM reservas_material_almoxarifado WHERE material_id = ? AND origem = 'MANUAL' AND os_id IS NOT NULL AND status = 'ATIVA'", [m]);

  await test('[RN-355.01] /processar: material do cliente A, pedido da OS do cliente B -> 200, entra livre e o aviso com a frase do dono', async () => {
    const os = await novaOs(cliB);
    const m = await material(cliA);
    const rec = await notaDoPedido(m.id, 3, os.id);
    const r = await request(app).post(`${API}/recebimentos/${rec}/processar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.avisos_reserva_os, [
      `Material ${m.codigo} pertence ao cliente Metalurgica X E355, mas a OS ${os.numero} é do cliente Industria Y E355`
        + ` — o material entrou livre, sem reserva para a OS ${os.numero}.`,
    ]);
    assert.strictEqual((await reservasDaOs(m.id)).length, 0, 'como antes: sem reserva da OS');
  });

  await test('[RN-355.01] /workflow processar: a OS sem cliente -> o aviso "não tem cliente"', async () => {
    const os = await novaOs(null);
    const m = await material(cliA);
    const rec = await notaDoPedido(m.id, 2, os.id);
    const r = await request(app).post(`${API}/recebimentos/${rec}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.avisos_reserva_os, [
      `Material ${m.codigo} pertence ao cliente Metalurgica X E355, mas a OS ${os.numero} não tem cliente`
        + ` — o material entrou livre, sem reserva para a OS ${os.numero}.`,
    ]);
  });

  await test('[RN-355.01] /aprovar (que processa a nota em entrada fiscal) tambem traz o aviso', async () => {
    const os = await novaOs(cliB);
    const m = await material(cliA);
    const rec = await notaDoPedido(m.id, 1, os.id);
    const r = await request(app).post(`${API}/recebimentos/${rec}/aprovar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual((r.body.avisos_reserva_os || []).length, 1, JSON.stringify(r.body));
    assert.ok(r.body.avisos_reserva_os[0].endsWith(`sem reserva para a OS ${os.numero}.`), r.body.avisos_reserva_os[0]);
  });

  await test('[RN-355.01] /aprovar DIRETO (o recebimento como criado, ramo `concluirAprovacaoDiretaSobTrava`) tambem traz o aviso', async () => {
    const os = await novaOs(cliB);
    const m = await material(cliA);
    const rec = await notaDoPedido(m.id, 2, os.id, { ateFiscal: false });
    const r = await request(app).post(`${API}/recebimentos/${rec}/aprovar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual((await dbGet(db, 'SELECT status FROM recebimentos_material_almoxarifado WHERE id = ?', [rec])).status, 'APROVADO',
      'tem de ser o ramo direto (APROVADO), nao o que delega para processarNota');
    assert.deepStrictEqual(r.body, { success: true, avisos_reserva_os: [
      `Material ${m.codigo} pertence ao cliente Metalurgica X E355, mas a OS ${os.numero} é do cliente Industria Y E355`
        + ` — o material entrou livre, sem reserva para a OS ${os.numero}.`] });
    assert.strictEqual((await reservasDaOs(m.id)).length, 0);
  });

  await test('[RN-355.02] material do MESMO cliente da OS: reserva para a OS e a resposta NAO tem a chave', async () => {
    const os = await novaOs(cliA);
    const m = await material(cliA);
    const rec = await notaDoPedido(m.id, 4, os.id);
    const r = await request(app).post(`${API}/recebimentos/${rec}/processar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(!('avisos_reserva_os' in r.body), JSON.stringify(r.body));
    assert.strictEqual((await reservasDaOs(m.id)).length, 1, 'a reserva da OS nasceu');
  });

  await test('[RN-355.02] material proprio com a OS de um cliente: reserva e sem a chave', async () => {
    const os = await novaOs(cliB);
    const m = await material(null);
    const rec = await notaDoPedido(m.id, 2, os.id);
    const r = await request(app).post(`${API}/recebimentos/${rec}/processar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(!('avisos_reserva_os' in r.body), JSON.stringify(r.body));
    assert.strictEqual((await reservasDaOs(m.id)).length, 1);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
