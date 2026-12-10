/**
 * Etapa 322 (RN-322.04 a 06, B129) — copiar um pedido de compra anterior.
 *
 * Pedido do Compras (03/12/2026, item 15): "Um botao cria um pedido novo a partir de um anterior, com fornecedor, itens e condicoes."
 * A copia e da TELA: ela le o pedido de origem pelo `GET /api/compras/pedidos/:id`, preenche o formulario novo e so grava no
 * `POST` normal. O servidor ganhou uma coisa so: `material_ativo` (0|1) em cada item do `GET /:id`, para a tela deixar de fora o
 * material desativado (ou apagado) desde a origem. Este arquivo mede isso e que o pedido copiado nasce como qualquer pedido novo.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real).
 *
 * Executar: cd server && node tests/api/comprasPedidoCopiar.api.test.js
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

const SUPER = { id: 3220, nome: 'Super E322', role: 'admin', is_superadmin: 1, email: 'super322@test.com' };

(async () => {
  const { app, db, close } = await createTestApp({ user: SUPER });

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E322','44555666000322','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial(ativo = 1) {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,'PC',0,?)`, [`MAT-E322-${seq}`, `Chapa E322 ${seq}`, ativo])).lastID;
  }
  const item = (materialId, extra = {}) => ({ material_id: materialId, quantidade: 10, valor_unitario: 5, ...extra });
  async function novoPedido(itens, extra = {}) {
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, itens, ...extra });
    assert.strictEqual(r.status, 201, `fixture: POST do pedido ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  }
  const detalhe = async (id) => {
    const r = await request(app).get(`/api/compras/pedidos/${id}`);
    assert.strictEqual(r.status, 200, `GET /${id} ${r.status}`);
    return r.body;
  };

  await test('(322a) [RN-322.04] o GET /:id diz, por item, se o material ainda esta ativo: ativo 1, desativado 0, legado sem marca 1', async () => {
    const ativo = await novoMaterial(1);
    const desativado = await novoMaterial(1);
    const legado = await novoMaterial(1);
    const p = await novoPedido([item(ativo), item(desativado), item(legado)]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = 0 WHERE id = ?', [desativado]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = NULL WHERE id = ?', [legado]);
    const d = await detalhe(p.id);
    const porMaterial = Object.fromEntries(d.itens.map((it) => [it.material_id, it.material_ativo]));
    assert.deepStrictEqual(porMaterial, { [ativo]: 1, [desativado]: 0, [legado]: 1 }, JSON.stringify(porMaterial));
    // O resto do item continua igual (aditivo).
    assert.strictEqual(d.itens[0].quantidade, 10);
    assert.strictEqual(d.itens[0].valor_unitario, 5);
  });

  await test('(322b) [RN-322.04] material que nao existe mais no cadastro: material_ativo 0, e o GET continua respondendo', async () => {
    const some = await novoMaterial(1);
    const p = await novoPedido([item(some)]);
    await dbRun(db, 'PRAGMA foreign_keys = OFF');
    await dbRun(db, 'DELETE FROM materiais_almoxarifado WHERE id = ?', [some]);
    const d = await detalhe(p.id);
    assert.strictEqual(d.itens.length, 1);
    assert.strictEqual(d.itens[0].material_ativo, 0);
  });

  await test('(322c) [RN-322.05/06] o pedido copiado nasce como qualquer pedido novo: numero novo, Pendente, historico "Pedido criado"; a origem nao muda', async () => {
    const m1 = await novoMaterial(1);
    const m2 = await novoMaterial(1);
    const origem = await novoPedido([item(m1, { ipi_percentual: 10, observacao: 'Pintura' }), item(m2, { quantidade: 3, valor_unitario: 7 })], {
      status: 'aprovado', condicao_pagamento: 'Boleto', contato: 'Sr. Paulo', valor_frete: 80, observacoes: 'Origem',
    });
    const antes = await dbGet(db, 'SELECT * FROM pedidos_compra WHERE id = ?', [origem.id]);
    const o = await detalhe(origem.id);
    // O que a tela manda ao salvar a copia: o formulario preenchido pela origem, sem numero, datas da origem nem status.
    const r = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: o.fornecedor_id, os_id: null, os_texto: null, status: 'pendente', observacoes: o.observacoes,
      condicao_pagamento: o.condicao_pagamento, contato: o.contato, valor_frete: o.valor_frete,
      itens: o.itens.map((it) => ({
        material_id: it.material_id, quantidade: it.quantidade, valor_unitario: it.valor_unitario,
        ipi_percentual: it.ipi_percentual, observacao: it.observacao || '', os_texto: null,
      })),
    });
    assert.strictEqual(r.status, 201, `${r.status} ${JSON.stringify(r.body)}`);
    assert.notStrictEqual(r.body.id, origem.id);
    assert.notStrictEqual(r.body.numero, origem.numero);
    const c = await detalhe(r.body.id);
    assert.strictEqual(c.status, 'pendente');
    assert.strictEqual(c.condicao_pagamento, 'Boleto');
    assert.strictEqual(c.valor_frete, 80);
    assert.deepStrictEqual(c.itens.map((it) => [it.material_id, it.quantidade, it.valor_unitario, it.ipi_percentual, it.quantidade_recebida]),
      [[m1, 10, 5, 10, 0], [m2, 3, 7, 0, 0]]);
    const h = await request(app).get(`/api/compras/pedidos/${r.body.id}/historico`);
    assert.deepStrictEqual(h.body.map((l) => l.rotulo), ['Pedido criado']);
    const depois = await dbGet(db, 'SELECT * FROM pedidos_compra WHERE id = ?', [origem.id]);
    assert.deepStrictEqual(depois, antes, 'a origem mudou');
    const trilhasOrigem = await dbAll(db, "SELECT acao FROM auditoria_log_almoxarifado WHERE entidade = 'pedido_compra' AND entidade_id = ?", [origem.id]);
    assert.deepStrictEqual(trilhasOrigem.map((t) => t.acao), ['CRIACAO']);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
