/**
 * Etapa 329 (RN-PC.13b; RN-329.01 a 04, B133) — pedido de compra APROVADO que muda valor, quantidade ou fornecedor volta para aprovacao.
 *
 * Resposta do Compras (12/12/2026, pergunta 7): "Pedido aprovado alterado volta para aprovacao? Sim, quando muda o valor, a quantidade
 * ou o fornecedor." Ate a 328 o PUT mantinha `aprovado` em qualquer edicao (B127 tinha descartado a volta).
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real), trocando o usuario com `setUser`.
 *
 * Executar: cd server && node tests/api/comprasPedidoReaprovacao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { hojeLocalISO } = require('../../services/compras/pedidoCompraService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

// Literais escritas aqui, e nao importadas: importar afirmaria "o servico concorda consigo mesmo".
const ROTULO = 'Pedido voltou para aprovação';
const motivo = (lista) => `Voltou para aprovação: mudou ${lista}.`;

const SUPER = { id: 3290, nome: 'Super E329', role: 'admin', is_superadmin: 1, email: 'super329@test.com' };
const ADMIN_COMPRAS = { id: 3291, nome: 'Chefe de Compras E329', role: 'usuario', admin_modulos: ['compras'], email: 'chefe329@test.com' };
const COMPRADOR = { id: 3292, nome: 'Comprador E329', role: 'usuario', email: 'comprador329@test.com' };

function diasDeHoje(n) {
  const [a, m, d] = hojeLocalISO().split('-').map(Number);
  const dt = new Date(a, m - 1, d + n);
  return [dt.getFullYear(), String(dt.getMonth() + 1).padStart(2, '0'), String(dt.getDate()).padStart(2, '0')].join('-');
}

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: SUPER });
  const como = async (u, fn) => { setUser(u); try { return await fn(); } finally { setUser(SUPER); } };

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E329','44555666000329','ativo')")).lastID;
  const forn2 = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Outro Fornecedor E329','44555666001329','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial() {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,'PC',0,1)`, [`MAT-E329-${seq}`, `Chapa E329 ${seq}`])).lastID;
  }
  const item = (materialId, extra = {}) => ({ material_id: materialId, quantidade: 10, valor_unitario: 5, ...extra });
  /** Pedido aprovado (criado pelo SUPER, que aprova), com dois materiais. */
  async function pedidoAprovado() {
    const m1 = await novoMaterial();
    const m2 = await novoMaterial();
    const r = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'aprovado', observacoes: 'original', itens: [item(m1), item(m2, { quantidade: 4, valor_unitario: 2.5 })],
    });
    assert.strictEqual(r.status, 201, `fixture: POST ${r.status} ${JSON.stringify(r.body)}`);
    return { id: r.body.id, m1, m2 };
  }
  /** O corpo que a tela manda ao salvar o pedido aberto sem mexer em nada. */
  const corpoIgual = (p, extra = {}) => ({
    fornecedor_id: forn, status: 'aprovado', observacoes: 'original',
    itens: [item(p.m1), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })], ...extra,
  });
  const put = (id, corpo) => request(app).put(`/api/compras/pedidos/${id}`).send(corpo);
  const statusDe = async (id) => (await dbGet(db, 'SELECT status FROM pedidos_compra WHERE id = ?', [id])).status;
  const linhasVolta = (id) => dbAll(db, `SELECT * FROM auditoria_log_almoxarifado
    WHERE entidade = 'pedido_compra' AND entidade_id = ? AND acao = 'PEDIDO_VOLTOU_PARA_APROVACAO' ORDER BY id`, [id]);
  const historico = async (id) => {
    const r = await request(app).get(`/api/compras/pedidos/${id}/historico`);
    assert.strictEqual(r.status, 200, `historico ${r.status}`);
    return r.body;
  };
  /** Confere: 200, `pendente` gravado, `voltou_para_aprovacao` true e UMA linha da volta com o motivo esperado. */
  async function confereVolta(id, r, lista) {
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(await statusDe(id), 'pendente', 'o pedido aprovado alterado continuou aprovado');
    assert.strictEqual(r.body.status, 'pendente', 'a resposta nao trouxe o status novo');
    assert.strictEqual(r.body.voltou_para_aprovacao, true, 'a resposta nao disse que voltou para aprovacao');
    const v = await linhasVolta(id);
    assert.strictEqual(v.length, 1, `linhas da volta: ${v.length}`);
    assert.strictEqual(JSON.parse(v[0].dados_novos).motivo, motivo(lista));
  }
  async function confereMantido(id, r, statusEsperado = 'aprovado') {
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(await statusDe(id), statusEsperado, `o status foi para ${await statusDe(id)}`);
    assert.strictEqual(r.body.voltou_para_aprovacao, false, 'voltou_para_aprovacao deveria ser false');
    assert.strictEqual((await linhasVolta(id)).length, 0, 'gravou a linha da volta sem volta');
  }

  await test('(329a) [RN-329.01/03/04] trocar o fornecedor do pedido aprovado -> pendente, linha "voltou para aprovacao" com o motivo', async () => {
    const p = await pedidoAprovado();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { fornecedor_id: forn2 })));
    await confereVolta(p.id, r, 'o fornecedor');
    const h = await historico(p.id);
    assert.strictEqual(h[0].rotulo, ROTULO, JSON.stringify(h.map((l) => l.rotulo)));
    assert.strictEqual(h[0].usuario_nome, COMPRADOR.nome);
    assert.ok(h[0].mudancas.some((m) => m.campo === 'Status' && m.de === 'Aprovado' && m.para === 'Pendente'), JSON.stringify(h[0].mudancas));
    assert.ok(h[0].mudancas.some((m) => m.campo === 'Motivo' && m.para === motivo('o fornecedor')), JSON.stringify(h[0].mudancas));
    // a EDICAO (319) continua, com o de/para do status junto
    assert.strictEqual(h[1].rotulo, 'Pedido alterado');
    assert.ok(h[1].mudancas.some((m) => m.campo === 'Status' && m.para === 'Pendente'), JSON.stringify(h[1].mudancas));
  });

  await test('(329b) [RN-329.01] mudar a quantidade de um item (mesmo total? nao: total muda junto) -> motivo quantidade e valor total', async () => {
    const p = await pedidoAprovado();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { itens: [item(p.m1, { quantidade: 12 }), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereVolta(p.id, r, 'a quantidade de um item e o valor total');
  });

  await test('(329c) [RN-329.01] quantidade e preco trocados com o MESMO total -> volta pela quantidade', async () => {
    const p = await pedidoAprovado();
    // 10 x 5 = 50 -> 20 x 2,5 = 50
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { itens: [item(p.m1, { quantidade: 20, valor_unitario: 2.5 }), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereVolta(p.id, r, 'a quantidade de um item');
  });

  await test('(329d) [RN-329.01] so o preco (valor total) muda -> volta pelo valor total', async () => {
    const p = await pedidoAprovado();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { itens: [item(p.m1, { valor_unitario: 5.1 }), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereVolta(p.id, r, 'o valor total');
  });

  await test('(329e) [RN-329.01] frete muda o valor total -> volta; centavo fracionado abaixo de meio centavo nao volta', async () => {
    const p = await pedidoAprovado();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { valor_frete: 30 })));
    await confereVolta(p.id, r, 'o valor total');

    const q = await pedidoAprovado();
    // 10 x 5,0001 = 50,001 -> total 60,001 contra 60: diferenca de um decimo de centavo
    const s = await como(COMPRADOR, () => put(q.id, corpoIgual(q, { itens: [item(q.m1, { valor_unitario: 5.0001 }), item(q.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereMantido(q.id, s);
  });

  await test('(329f) [RN-329.01] item incluido, item retirado e material trocado -> volta pelos itens', async () => {
    const p = await pedidoAprovado();
    const m3 = await novoMaterial();
    const inc = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { itens: [item(p.m1), item(p.m2, { quantidade: 4, valor_unitario: 2.5 }), item(m3, { quantidade: 1, valor_unitario: 0 })] })));
    // preco 0: o total nao muda, so os itens
    await confereVolta(p.id, inc, 'os itens (incluído ou retirado)');

    const q = await pedidoAprovado();
    const ret = await como(COMPRADOR, () => put(q.id, corpoIgual(q, { itens: [item(q.m1)] })));
    await confereVolta(q.id, ret, 'os itens (incluído ou retirado) e o valor total');

    const t = await pedidoAprovado();
    const m4 = await novoMaterial();
    const troca = await como(COMPRADOR, () => put(t.id, corpoIgual(t, { itens: [item(t.m1), item(m4, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereVolta(t.id, troca, 'os itens (incluído ou retirado)');
  });

  await test('(329g) [RN-329.01] tudo junto -> motivo na ordem fornecedor, itens, quantidade, valor total', async () => {
    const p = await pedidoAprovado();
    const m3 = await novoMaterial();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, {
      fornecedor_id: forn2, itens: [item(p.m1, { quantidade: 11 }), item(m3, { quantidade: 4, valor_unitario: 2.5 })],
    })));
    await confereVolta(p.id, r, 'o fornecedor, os itens (incluído ou retirado), a quantidade de um item e o valor total');
  });

  await test('(329h) [RN-329.02] observacao, entrega, datas e ordem das linhas nao mexem na aprovacao', async () => {
    const p = await pedidoAprovado();
    const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, {
      observacoes: 'Entregar na portaria 2', local_entrega: 'Portaria 2', previsao_entrega: diasDeHoje(10),
      itens: [item(p.m2, { quantidade: 4, valor_unitario: 2.5, observacao: 'urgente' }), item(p.m1)],
    })));
    await confereMantido(p.id, r);
    // sem status no corpo tambem mantem
    const corpo = corpoIgual(p, { observacoes: 'de novo' });
    delete corpo.status;
    await confereMantido(p.id, await como(COMPRADOR, () => put(p.id, corpo)));
  });

  await test('(329i) [RN-329.01, B133] quem aprova editando o valor tambem volta a pendente (mesmo mandando aprovado) e aprova de novo depois', async () => {
    const p = await pedidoAprovado();
    const r = await como(ADMIN_COMPRAS, () => put(p.id, corpoIgual(p, { itens: [item(p.m1, { valor_unitario: 6 }), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    await confereVolta(p.id, r, 'o valor total');
    const de = await como(ADMIN_COMPRAS, () => request(app).patch(`/api/compras/pedidos/${p.id}/status`).send({ status: 'aprovado' }));
    assert.strictEqual(de.status, 200);
    assert.strictEqual(await statusDe(p.id), 'aprovado');
    // salvar de novo sem mudar valor: continua aprovado
    const igual = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { itens: [item(p.m1, { valor_unitario: 6 }), item(p.m2, { quantidade: 4, valor_unitario: 2.5 })] })));
    assert.strictEqual(igual.status, 200);
    assert.strictEqual(await statusDe(p.id), 'aprovado');
    assert.strictEqual((await linhasVolta(p.id)).length, 1);
  });

  await test('(329j) [RN-329.01] corpo enviado/recebido com mudanca de valor -> pendente; rejeitado pelo aprovador e pendente explicito sao respeitados', async () => {
    for (const st of ['enviado', 'recebido']) {
      const p = await pedidoAprovado();
      const r = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { status: st, valor_frete: 1 })));
      await confereVolta(p.id, r, 'o valor total');
    }
    const p = await pedidoAprovado();
    const rej = await como(ADMIN_COMPRAS, () => put(p.id, corpoIgual(p, { status: 'rejeitado', valor_frete: 1 })));
    await confereMantido(p.id, rej, 'rejeitado');
    const q = await pedidoAprovado();
    const pen = await como(COMPRADOR, () => put(q.id, corpoIgual(q, { status: 'pendente', valor_frete: 1 })));
    await confereMantido(q.id, pen, 'pendente');
  });

  await test('(329k) [RN-329.01/02] gravado enviado (aprovado -> enviado pelo PATCH) e mudar o valor -> pendente; gravado pendente ou rejeitado nao e afetado', async () => {
    const e = await pedidoAprovado();
    assert.strictEqual((await como(COMPRADOR, () => request(app).patch(`/api/compras/pedidos/${e.id}/status`).send({ status: 'enviado' }))).status, 200);
    await confereVolta(e.id, await como(COMPRADOR, () => put(e.id, corpoIgual(e, { status: 'enviado', valor_frete: 9 }))), 'o valor total');
    const p = await pedidoAprovado();
    await dbRun(db, "UPDATE pedidos_compra SET status = 'pendente' WHERE id = ?", [p.id]);
    await confereMantido(p.id, await como(COMPRADOR, () => put(p.id, corpoIgual(p, { status: 'pendente', valor_frete: 9 }))), 'pendente');
    const q = await pedidoAprovado();
    await dbRun(db, "UPDATE pedidos_compra SET status = 'rejeitado' WHERE id = ?", [q.id]);
    await confereMantido(q.id, await como(COMPRADOR, () => put(q.id, corpoIgual(q, { status: 'rejeitado', valor_frete: 9 }))), 'rejeitado');
  });

  await test('(329m) [RN-329.01] pedido legado com valor_total gravado desatualizado: editar so a observacao nao volta (o total e recalculado dos dois lados)', async () => {
    const p = await pedidoAprovado();
    await dbRun(db, 'UPDATE pedidos_compra SET valor_total = 12.34 WHERE id = ?', [p.id]);
    await confereMantido(p.id, await como(COMPRADOR, () => put(p.id, corpoIgual(p, { observacoes: 'so a observacao' }))));
  });

  await test('(329n) [RN-329.01] o mesmo material em duas linhas: trocar a ordem nao volta; mudar uma das duas quantidades volta', async () => {
    const m = await novoMaterial();
    const r = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'aprovado', itens: [item(m, { quantidade: 3 }), item(m, { quantidade: 7 })],
    });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const corpo = (a, b) => ({ fornecedor_id: forn, status: 'aprovado', itens: [item(m, { quantidade: a }), item(m, { quantidade: b })] });
    await confereMantido(r.body.id, await como(COMPRADOR, () => put(r.body.id, corpo(7, 3))));
    await confereVolta(r.body.id, await como(COMPRADOR, () => put(r.body.id, corpo(7, 4))), 'a quantidade de um item e o valor total');
  });

  await test('(329l) [integracao] volta -> comprador nao reaprova (403) -> quem aprova aprova -> o recebimento fecha o pedido; editar depois do recebimento continua recusado', async () => {
    const p = await pedidoAprovado();
    await confereVolta(p.id, await como(COMPRADOR, () => put(p.id, corpoIgual(p, { fornecedor_id: forn2 }))), 'o fornecedor');
    const { numero } = await dbGet(db, 'SELECT numero FROM pedidos_compra WHERE id = ?', [p.id]);
    const nega = await como(COMPRADOR, () => request(app).patch(`/api/compras/pedidos/${p.id}/status`).send({ status: 'aprovado' }));
    assert.strictEqual(nega.status, 403, 'o comprador reaprovou o pedido que voltou');
    assert.strictEqual((await como(ADMIN_COMPRAS, () => request(app).patch(`/api/compras/pedidos/${p.id}/status`).send({ status: 'aprovado' }))).status, 200);
    const linhas = await dbAll(db, 'SELECT id, material_id, quantidade FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.id]);
    const itens = linhas.map((l) => ({ material_id: l.material_id, pedido_item_id: l.id, quantidade: l.quantidade, quantidade_recebida: l.quantidade }));
    const criado = await request(app).post('/api/almoxarifado/recebimentos').send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: p.id, itens });
    assert.strictEqual(criado.status, 201, `POST /recebimentos: ${JSON.stringify(criado.body)}`);
    const recId = criado.body.id;
    // com documento de recebimento vinculado, o PUT continua recusado como antes (a regra nova nao abre a porta)
    const bloqueado = await como(COMPRADOR, () => put(p.id, corpoIgual(p, { fornecedor_id: forn2, valor_frete: 5 })));
    assert.strictEqual(bloqueado.status, 400, `PUT com recebimento: ${bloqueado.status} ${JSON.stringify(bloqueado.body)}`);
    assert.strictEqual(bloqueado.body.error, `Pedido de compra ${numero} já teve recebimento — não pode mais ser editado`);
    assert.strictEqual(await statusDe(p.id), 'aprovado');
    assert.strictEqual((await request(app).put(`/api/almoxarifado/recebimentos/${recId}/conferir`).send({ itens })).status, 200, 'conferir');
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      assert.strictEqual((await request(app).post(`/api/almoxarifado/recebimentos/${recId}/workflow`).send({ acao })).status, 200, acao);
    }
    assert.strictEqual((await request(app).put(`/api/almoxarifado/recebimentos/${recId}/fiscal`).send({
      nota_fiscal: `NF-E329-${recId}`, fornecedor_id: forn2, fornecedor_nome: 'Outro Fornecedor E329',
      data_emissao_nf: diasDeHoje(-2), data_entrada_nf: diasDeHoje(-1), valor_total_nota: 60, itens,
    })).status, 200, 'fiscal');
    const proc = await request(app).post(`/api/almoxarifado/recebimentos/${recId}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(proc.status, 200, `processar: ${JSON.stringify(proc.body)}`);
    assert.strictEqual(await statusDe(p.id), 'recebido');
    assert.strictEqual((await linhasVolta(p.id)).length, 1);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
