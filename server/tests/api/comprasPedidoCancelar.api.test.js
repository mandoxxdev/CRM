/**
 * Etapa 317 (RN-317.01 a 06, B124) — cancelar o pedido de compra com motivo, sem apagar.
 *
 * Pedido do Compras (03/12/2026, item 10): "Cancelar pede o motivo e guarda quem cancelou e quando. O pedido cancelado
 * continua na lista para consulta." A porta nova `POST /api/compras/pedidos/:id/cancelar` { motivo } e a UNICA que poe
 * `cancelado`; as outras (POST, PUT, PATCH /status) recusam mudar para `cancelado` com a literal que aponta o botao.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real), do POST que cria ate o GET e a lista.
 *
 * Executar: cd server && node tests/api/comprasPedidoCancelar.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

// Literais escritas aqui, e nao importadas do servico: importar afirmaria "o servico concorda consigo mesmo".
const MOTIVO_OBRIGATORIO = 'Informe o motivo do cancelamento (pelo menos 5 caracteres).';
const PELO_BOTAO = 'Para cancelar, use o botão Cancelar e informe o motivo.';
const jaCancelado = (numero) => `Pedido de compra ${numero} já está cancelado`;

const ADMIN = { id: 317, nome: 'Compradora E317', role: 'admin', is_superadmin: 1, email: 'compradora317@test.com' };

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E317','33444555000166','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial() {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,'PC',0,1)`, [`MAT-E317-${seq}`, `Chapa E317 ${seq}`])).lastID;
  }
  async function novoPedido(extra = {}) {
    const materialId = await novoMaterial();
    const r = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, itens: [{ material_id: materialId, quantidade: 10, valor_unitario: 5 }], ...extra,
    });
    assert.strictEqual(r.status, 201, `fixture: POST do pedido ${r.status} ${JSON.stringify(r.body)}`);
    return { pedido: r.body, materialId };
  }
  const cancelar = (id, corpo) => request(app).post(`/api/compras/pedidos/${id}/cancelar`).send(corpo);
  const cabecalho = (id) => dbGet(db, `SELECT status, cancelado_motivo, cancelado_por, cancelado_por_nome, cancelado_em
    FROM pedidos_compra WHERE id = ?`, [id]);
  const trilhas = (id) => dbAll(db, `SELECT acao, usuario_nome, dados_anteriores, dados_novos FROM auditoria_log_almoxarifado
    WHERE entidade = 'pedido_compra' AND entidade_id = ? ORDER BY id`, [id]);

  await test('(317a) [RN-317.01/02/03] criar -> cancelar com motivo -> GET e lista mostram cancelado, motivo, quem e quando; trilha gravada', async () => {
    const { pedido } = await novoPedido({ status: 'enviado' });
    const r = await cancelar(pedido.id, { motivo: '  Fornecedor sem prazo para entregar  ' });
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.status, 'cancelado', JSON.stringify(r.body));
    assert.strictEqual(r.body.cancelado_motivo, 'Fornecedor sem prazo para entregar', 'o motivo nao foi gravado sem os espacos das pontas');

    const g = await request(app).get(`/api/compras/pedidos/${pedido.id}`);
    assert.strictEqual(g.status, 200);
    assert.strictEqual(g.body.status, 'cancelado');
    assert.strictEqual(g.body.cancelado_motivo, 'Fornecedor sem prazo para entregar');
    assert.strictEqual(g.body.cancelado_por, ADMIN.id);
    assert.strictEqual(g.body.cancelado_por_nome, ADMIN.nome);
    assert.ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(g.body.cancelado_em)), `cancelado_em: ${g.body.cancelado_em}`);
    assert.strictEqual(g.body.itens.length, 1, 'cancelar apagou as linhas');

    const lista = (await request(app).get('/api/compras/pedidos')).body;
    const linha = lista.find((p) => p.id === pedido.id);
    assert.ok(linha, 'o pedido cancelado sumiu da lista');
    assert.strictEqual(linha.status, 'cancelado');
    assert.strictEqual(linha.cancelado_motivo, 'Fornecedor sem prazo para entregar');
    assert.strictEqual(linha.cancelado_por_nome, ADMIN.nome);
    const filtrada = (await request(app).get('/api/compras/pedidos?status=cancelado')).body;
    assert.ok(filtrada.some((p) => p.id === pedido.id), 'o filtro Cancelado nao acha o pedido');

    const t = await trilhas(pedido.id);
    const ultima = t[t.length - 1];
    assert.ok(ultima, 'sem trilha do cancelamento');
    assert.strictEqual(ultima.acao, 'STATUS_MANUAL_ALTERADO');
    assert.strictEqual(ultima.usuario_nome, ADMIN.nome);
    assert.deepStrictEqual(JSON.parse(ultima.dados_anteriores), { status: 'enviado' });
    assert.deepStrictEqual(JSON.parse(ultima.dados_novos), { status: 'cancelado', motivo: 'Fornecedor sem prazo para entregar' });
  });

  await test('(317b) [RN-317.01] sem motivo, motivo curto ou so espacos -> 400 com a literal, e nada muda', async () => {
    const { pedido } = await novoPedido();
    for (const corpo of [{}, { motivo: '' }, { motivo: '   ' }, { motivo: 'abcd' }, { motivo: '  ab  ' }, { motivo: 12345 }]) {
      const r = await cancelar(pedido.id, corpo);
      assert.strictEqual(r.status, 400, `corpo ${JSON.stringify(corpo)}: ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, MOTIVO_OBRIGATORIO, `corpo ${JSON.stringify(corpo)}: literal`);
    }
    const c = await cabecalho(pedido.id);
    assert.strictEqual(c.status, 'pendente', JSON.stringify(c));
    assert.strictEqual(c.cancelado_motivo, null, JSON.stringify(c));
    // Metade positiva: 5 caracteres exatos passam.
    assert.strictEqual((await cancelar(pedido.id, { motivo: 'abcde' })).status, 200);
  });

  await test('(317c) [RN-317.03] ja cancelado -> 409 e o motivo do primeiro fica; dois ao mesmo tempo -> um 200 e um 409', async () => {
    const { pedido } = await novoPedido();
    assert.strictEqual((await cancelar(pedido.id, { motivo: 'Primeiro motivo' })).status, 200);
    const r = await cancelar(pedido.id, { motivo: 'Segundo motivo' });
    assert.strictEqual(r.status, 409, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, jaCancelado(pedido.numero));
    assert.strictEqual((await cabecalho(pedido.id)).cancelado_motivo, 'Primeiro motivo');

    const { pedido: p2 } = await novoPedido();
    const rs = await Promise.all([cancelar(p2.id, { motivo: 'Motivo A corrida' }), cancelar(p2.id, { motivo: 'Motivo B corrida' })]);
    assert.deepStrictEqual(rs.map((x) => x.status).sort(), [200, 409], rs.map((x) => `${x.status} ${JSON.stringify(x.body)}`).join(' | '));
    const vencedor = rs.find((x) => x.status === 200).body.cancelado_motivo;
    assert.strictEqual((await cabecalho(p2.id)).cancelado_motivo, vencedor, 'o perdedor sobrescreveu o motivo');
  });

  await test('(317d) [RN-317.04] POST, PUT e PATCH nao poem cancelado -> 400 apontando o botao; reescrever o cancelado gravado passa', async () => {
    const { pedido, materialId } = await novoPedido();
    const corpoPut = { fornecedor_id: forn, itens: [{ material_id: materialId, quantidade: 3, valor_unitario: 5 }] };

    const criar = await request(app).post('/api/compras/pedidos').send({ ...corpoPut, status: 'cancelado' });
    assert.strictEqual(criar.status, 400, `POST: ${criar.status} ${JSON.stringify(criar.body)}`);
    assert.strictEqual(criar.body.error, PELO_BOTAO);
    const put = await request(app).put(`/api/compras/pedidos/${pedido.id}`).send({ ...corpoPut, status: 'cancelado' });
    assert.strictEqual(put.status, 400, `PUT: ${put.status} ${JSON.stringify(put.body)}`);
    assert.strictEqual(put.body.error, PELO_BOTAO);
    const patch = await request(app).patch(`/api/compras/pedidos/${pedido.id}/status`).send({ status: 'cancelado' });
    assert.strictEqual(patch.status, 400, `PATCH: ${patch.status} ${JSON.stringify(patch.body)}`);
    assert.strictEqual(patch.body.error, PELO_BOTAO);
    assert.strictEqual((await cabecalho(pedido.id)).status, 'pendente', 'uma das portas gravou cancelado');

    // Metade positiva: o pedido cancelado pelo botao, editado com o MESMO status (o formulario manda o que leu), passa.
    assert.strictEqual((await cancelar(pedido.id, { motivo: 'Comprado em outro pedido' })).status, 200);
    const put2 = await request(app).put(`/api/compras/pedidos/${pedido.id}`).send({ ...corpoPut, status: 'cancelado' });
    assert.strictEqual(put2.status, 200, `PUT do cancelado: ${put2.status} ${JSON.stringify(put2.body)}`);
    const patch2 = await request(app).patch(`/api/compras/pedidos/${pedido.id}/status`).send({ status: 'cancelado' });
    assert.strictEqual(patch2.status, 200, `PATCH do cancelado: ${patch2.status} ${JSON.stringify(patch2.body)}`);
    const c = await cabecalho(pedido.id);
    assert.strictEqual(c.cancelado_motivo, 'Comprado em outro pedido', 'editar o cancelado apagou o motivo');
  });

  await test('(317e) [RN-317.05] com recebimento o cancelamento e aceito e nao toca nas linhas', async () => {
    const { pedido, materialId } = await novoPedido();
    const linha = await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id]);
    const rec = await request(app).post('/api/almoxarifado/recebimentos').send({
      tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: pedido.id,
      itens: [{ material_id: materialId, pedido_item_id: linha.id, quantidade: 4, quantidade_recebida: 4 }],
    });
    assert.strictEqual(rec.status, 201, `fixture recebimento: ${JSON.stringify(rec.body)}`);
    await dbRun(db, 'UPDATE itens_pedido_compra SET quantidade_recebida = 4 WHERE id = ?', [linha.id]);

    const r = await cancelar(pedido.id, { motivo: 'Saldo nao vira mais' });
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    const depois = await dbAll(db, 'SELECT id, quantidade_recebida FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id]);
    assert.deepStrictEqual(depois, [{ id: linha.id, quantidade_recebida: 4 }], 'cancelar tocou nas linhas');
  });

  await test('(317f) [RN-317.06] a cotacao e a solicitacao continuam ligadas ao pedido cancelado', async () => {
    const materialId = await novoMaterial();
    const cot = await request(app).post('/api/compras/cotacoes').send({
      numero: 'COT-E317-1', fornecedor_id: forn, itens: [{ material_id: materialId, quantidade: 2, valor_unitario: 7 }],
    });
    assert.strictEqual(cot.status, 201, JSON.stringify(cot.body));
    const ger = await request(app).post(`/api/compras/cotacoes/${cot.body.id}/gerar-pedido`).send();
    assert.strictEqual(ger.status, 201, JSON.stringify(ger.body));
    const sol = (await dbRun(db, `INSERT INTO solicitacoes_compra_almoxarifado (material_id, quantidade, status, pedido_compra_id)
      VALUES (?, 2, 'VINCULADO', ?)`, [materialId, ger.body.id])).lastID;

    assert.strictEqual((await cancelar(ger.body.id, { motivo: 'Preco mudou' })).status, 200);
    assert.strictEqual((await dbGet(db, 'SELECT pedido_id FROM cotacoes WHERE id = ?', [cot.body.id])).pedido_id, ger.body.id,
      'cancelar soltou a cotacao');
    assert.deepStrictEqual(await dbGet(db, 'SELECT status, pedido_compra_id FROM solicitacoes_compra_almoxarifado WHERE id = ?', [sol]),
      { status: 'VINCULADO', pedido_compra_id: ger.body.id }, 'cancelar soltou a solicitacao');
  });

  await test('(317g) pedido que nao existe -> 404; sem usuario -> 401', async () => {
    const r = await cancelar(999999, { motivo: 'Motivo qualquer' });
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.body.error, 'Pedido de compra não encontrado');
    const { pedido } = await novoPedido();
    setUser(null);
    assert.strictEqual((await cancelar(pedido.id, { motivo: 'Motivo qualquer' })).status, 401);
    setUser(ADMIN);
    assert.strictEqual((await cabecalho(pedido.id)).status, 'pendente');
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
