/**
 * Etapa 319 (RN-319.01 a 05, B126) — o HISTORICO de alteracoes do pedido de compra.
 *
 * Pedido do Compras (03/12/2026, item 12): "Cada pedido mostra o que mudou, quem mudou, a data e a hora." Criar, editar e excluir
 * passam a deixar trilha (`CRIACAO`/`EDICAO`/`EXCLUSAO`, entidade `pedido_compra`); a rota `GET /api/compras/pedidos/:id/historico`
 * le a trilha do pedido em portugues, da mais nova para a mais antiga.
 *
 * Tudo pela ROTA REAL (`createTestApp`). Literais escritas aqui, nao importadas do servico.
 *
 * Executar: cd server && node tests/api/comprasPedidoHistorico.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbAll } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const COMPRADORA = { id: 319, nome: 'Compradora E319', role: 'admin', is_superadmin: 1, email: 'compradora319@test.com', modulos: ['compras'] };
const OUTRA = { id: 320, nome: 'Comprador Dois E319', role: 'admin', is_superadmin: 1, email: 'comprador320@test.com', modulos: ['compras'] };

(async () => {
  // A camada do modulo de verdade: confere `user.modulos` (molde do G1 de comprasMaterialSemEstoque).
  const checkModulo = (modulo) => (req, res, next) => (((req.user && req.user.modulos) || []).includes(modulo)
    ? next() : res.status(403).json({ error: 'MODULO', modulo }));
  const { app, db, setUser, close } = await createTestApp({ user: COMPRADORA, checkModulePermission: checkModulo });

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-10')`);
  const os1 = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, status) VALUES ('E319-OS-1', 'em_andamento')")).lastID;
  const os2 = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, status) VALUES ('E319-OS-2', 'em_andamento')")).lastID;
  const fornA = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Aços E319 Ltda','31931931000101','ativo')")).lastID;
  const fornB = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Parafusos E319 SA','31931931000202','ativo')")).lastID;
  const mat = async (codigo) => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
    VALUES (?,?,'PC',0,1)`, [codigo, `Material ${codigo}`])).lastID;
  const m1 = await mat('E319-M1');
  const m2 = await mat('E319-M2');
  const m3 = await mat('E319-M3');

  const corpoBase = () => ({
    fornecedor_id: fornA,
    os_id: os1,
    data_pedido: '2026-12-01',
    previsao_entrega: '2026-12-20',
    status: 'pendente',
    observacoes: 'Entregar na portaria 2',
    condicao_pagamento: '28 dias',
    itens: [
      { material_id: m1, quantidade: 2, valor_unitario: 10, ipi_percentual: 0 },
      { material_id: m2, quantidade: 4, valor_unitario: 1.5, ipi_percentual: 5 },
    ],
  });
  const criar = async (corpo = corpoBase()) => {
    const r = await request(app).post('/api/compras/pedidos').send(corpo);
    assert.strictEqual(r.status, 201, `fixture: POST ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const historico = async (id) => {
    const r = await request(app).get(`/api/compras/pedidos/${id}/historico`);
    assert.strictEqual(r.status, 200, `historico: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const frases = (linha) => linha.mudancas.map((m) => `${m.campo}: ${m.de === null ? '∅' : m.de} → ${m.para === null ? '∅' : m.para}`);

  await test('(319a) [RN-319.01/05] criar -> 1 linha "Pedido criado", de quem criou, com o resumo e a data', async () => {
    const p = await criar();
    const h = await historico(p.id);
    assert.strictEqual(h.length, 1, JSON.stringify(h));
    const l = h[0];
    assert.strictEqual(l.acao, 'CRIACAO');
    assert.strictEqual(l.rotulo, 'Pedido criado');
    assert.strictEqual(l.usuario_nome, COMPRADORA.nome);
    assert.ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(String(l.criado_em)), `criado_em: ${l.criado_em}`);
    assert.deepStrictEqual(frases(l), [
      `Número: ∅ → ${p.numero}`,
      'Fornecedor: ∅ → Aços E319 Ltda',
      'Itens: ∅ → 2',
      'Valor total: ∅ → R$ 26,30',
      'Status: ∅ → Pendente',
    ]);
  });

  await test('(319b) [RN-319.02] PUT que muda cabecalho e itens -> "Pedido alterado" com a diferenca exata, de quem editou', async () => {
    const p = await criar();
    setUser(OUTRA);
    const corpo = {
      ...corpoBase(),
      fornecedor_id: fornB,
      os_id: os2,
      previsao_entrega: '2026-12-31',
      observacoes: '',
      valor_frete: 12.5,
      itens: [
        { material_id: m2, quantidade: 4, valor_unitario: 1.75, ipi_percentual: 10, os_texto: 'E319-OS-1' }, // reordenado e mudado
        { material_id: m3, quantidade: 1, valor_unitario: 100 },                                            // incluido
      ],                                                                                                       // m1 retirado
    };
    const r = await request(app).put(`/api/compras/pedidos/${p.id}`).send(corpo);
    setUser(COMPRADORA);
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    const h = await historico(p.id);
    assert.deepStrictEqual(h.map((x) => x.acao), ['EDICAO', 'CRIACAO'], 'ordem: a mais nova primeiro');
    assert.strictEqual(h[0].rotulo, 'Pedido alterado');
    assert.strictEqual(h[0].usuario_nome, OUTRA.nome);
    assert.deepStrictEqual(frases(h[0]), [
      'Fornecedor: Aços E319 Ltda → Parafusos E319 SA',
      'OS: E319-OS-1 → E319-OS-2',
      'Previsão de entrega: 20/12/2026 → 31/12/2026',
      'Observações: Entregar na portaria 2 → ∅',
      'Frete (R$): R$ 0,00 → R$ 12,50',
      'Item E319-M2 — preço unitário: R$ 1,50 → R$ 1,75',
      'Item E319-M2 — IPI: 5% → 10%',
      'Item E319-M2 — OS do item: ∅ → E319-OS-1',
      'Item E319-M3: ∅ → incluído — quantidade 1, preço unitário R$ 100,00',
      'Item E319-M1: quantidade 2, preço unitário R$ 10,00 → retirado do pedido',
    ]);
  });

  await test('(319c) [RN-319.02] PUT so com a quantidade -> uma mudanca; PUT sem mudar nada -> nenhuma linha nova', async () => {
    const p = await criar();
    const corpo = corpoBase();
    corpo.itens[0].quantidade = 5;
    assert.strictEqual((await request(app).put(`/api/compras/pedidos/${p.id}`).send(corpo)).status, 200);
    let h = await historico(p.id);
    assert.strictEqual(h.length, 2);
    assert.deepStrictEqual(frases(h[0]), ['Item E319-M1 — quantidade: 2 → 5']);
    // O mesmo corpo de novo (e o que o formulario manda quando so clica em Salvar).
    assert.strictEqual((await request(app).put(`/api/compras/pedidos/${p.id}`).send(corpo)).status, 200);
    h = await historico(p.id);
    assert.strictEqual(h.length, 2, `editar sem mudar gravou linha: ${JSON.stringify(h[0])}`);
  });

  await test('(319d) [RN-319.05] troca de status e cancelamento aparecem no historico, em portugues', async () => {
    const p = await criar();
    assert.strictEqual((await request(app).patch(`/api/compras/pedidos/${p.id}/status`).send({ status: 'enviado' })).status, 200);
    assert.strictEqual((await request(app).post(`/api/compras/pedidos/${p.id}/cancelar`).send({ motivo: 'Fornecedor sem prazo' })).status, 200);
    const h = await historico(p.id);
    assert.deepStrictEqual(h.map((x) => x.rotulo), ['Pedido cancelado', 'Status alterado', 'Pedido criado']);
    assert.deepStrictEqual(frases(h[1]), ['Status: Pendente → Enviado']);
    assert.deepStrictEqual(frases(h[0]), ['Status: Enviado → Cancelado', 'Motivo: ∅ → Fornecedor sem prazo']);
    assert.ok(h.every((x) => x.usuario_nome === COMPRADORA.nome), JSON.stringify(h.map((x) => x.usuario_nome)));
  });

  await test('(319e) [RN-319.03] excluir grava "EXCLUSAO" com o resumo; o historico do pedido apagado e 404', async () => {
    const p = await criar();
    const d = await request(app).delete(`/api/compras/pedidos/${p.id}`);
    assert.strictEqual(d.status, 200, `${d.status} ${JSON.stringify(d.body)}`);
    const linhas = await dbAll(db, `SELECT acao, usuario_nome, dados_anteriores FROM auditoria_log_almoxarifado
      WHERE entidade = 'pedido_compra' AND entidade_id = ? ORDER BY id`, [p.id]);
    assert.deepStrictEqual(linhas.map((l) => l.acao), ['CRIACAO', 'EXCLUSAO']);
    assert.strictEqual(linhas[1].usuario_nome, COMPRADORA.nome);
    assert.deepStrictEqual(JSON.parse(linhas[1].dados_anteriores), {
      'Número': p.numero, Fornecedor: 'Aços E319 Ltda', Itens: 2, 'Valor total': 'R$ 26,30', Status: 'Pendente',
    });
    const r = await request(app).get(`/api/compras/pedidos/${p.id}/historico`);
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.body.error, 'Pedido de compra não encontrado');
  });

  await test('(319f) [RN-319.05] gate: sem o modulo compras -> 403; pedido inexistente -> 404', async () => {
    const p = await criar();
    setUser({ ...COMPRADORA, modulos: ['almoxarifado'] });
    const r = await request(app).get(`/api/compras/pedidos/${p.id}/historico`);
    setUser(COMPRADORA);
    assert.strictEqual(r.status, 403, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.modulo, 'compras');
    assert.strictEqual((await request(app).get('/api/compras/pedidos/999999/historico')).status, 404);
  });

  await test('(319g) [RN-319.04] a trilha falhando nao derruba criar, editar nem excluir (a resposta segue, o ato fica gravado)', async () => {
    const original = db.run;
    let falhas = 0;
    db.run = function (sql, params, cb) {
      if (typeof params === 'function') { cb = params; params = []; }
      if (typeof sql === 'string' && sql.includes('INSERT INTO auditoria_log_almoxarifado') && Array.isArray(params)
        && params[0] === 'pedido_compra' && ['CRIACAO', 'EDICAO', 'EXCLUSAO'].includes(params[2])) {
        falhas += 1;
        setImmediate(() => cb.call({}, new Error(`falha forcada da auditoria pedido_compra/${params[2]} (teste)`)));
        return this;
      }
      return original.call(db, sql, params, cb);
    };
    const warn = console.warn; console.warn = () => {};
    try {
      const c = await request(app).post('/api/compras/pedidos').send(corpoBase());
      assert.strictEqual(c.status, 201, `criar: ${c.status} ${JSON.stringify(c.body)}`);
      const corpo = corpoBase(); corpo.itens[0].quantidade = 9;
      const e = await request(app).put(`/api/compras/pedidos/${c.body.id}`).send(corpo);
      assert.strictEqual(e.status, 200, `editar: ${e.status} ${JSON.stringify(e.body)}`);
      assert.strictEqual(e.body.itens[0].quantidade, 9, 'a edicao nao ficou gravada');
      const d = await request(app).delete(`/api/compras/pedidos/${c.body.id}`);
      assert.strictEqual(d.status, 200, `excluir: ${d.status} ${JSON.stringify(d.body)}`);
      assert.strictEqual(falhas, 3, `a falha nao foi injetada nas tres trilhas (${falhas}) — teste vazio`);
      const sobrou = await dbAll(db, 'SELECT id FROM pedidos_compra WHERE id = ?', [c.body.id]);
      assert.strictEqual(sobrou.length, 0, 'a exclusao nao aconteceu');
    } finally {
      db.run = original; console.warn = warn;
    }
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
