/**
 * Etapa 320 (RN-320.01 a 05, B127) — aprovar ou rejeitar o pedido de compra so por quem aprova.
 *
 * Pedido do Compras (03/12/2026, item 13): "So quem tiver a autorizacao aprova o pedido. Pedido recusado volta para correcao."
 * Regua (B127, reversivel): administrador do modulo Compras (`admin_modulos` com 'compras') ou do sistema (superadmin, role admin).
 * As tres portas que gravam status (POST, PUT, PATCH /status) recusam MUDAR para `aprovado`/`rejeitado` a quem nao passa — 403 com a
 * literal, nada gravado; reescrever o status gravado e sair dele passam; cotacao, importacao e o recebimento automatico seguem.
 *
 * Tudo pela ROTA REAL (`createTestApp`, `requirePermission` real), trocando o usuario com `setUser`.
 *
 * Executar: cd server && node tests/api/comprasPedidoAprovacao.api.test.js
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

// Literal escrita aqui, e nao importada: importar afirmaria "o servico concorda consigo mesmo".
const SO_QUEM_APROVA = 'Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou recusar.';

const SUPER = { id: 320, nome: 'Super E320', role: 'admin', is_superadmin: 1, email: 'super320@test.com' };
const ADMIN_SISTEMA = { id: 321, nome: 'Admin Sistema E320', role: 'admin', email: 'adm320@test.com' };
const ADMIN_COMPRAS = { id: 322, nome: 'Chefe de Compras E320', role: 'usuario', admin_modulos: ['compras'], email: 'chefe320@test.com' };
const ADMIN_COMPRAS_TEXTO = { ...ADMIN_COMPRAS, id: 323, admin_modulos: '["compras"]' };
const COMPRADOR = { id: 324, nome: 'Comprador E320', role: 'usuario', email: 'comprador320@test.com' };
const ADMIN_FROTA = { id: 325, nome: 'Chefe da Frota E320', role: 'usuario', admin_modulos: ['frota'], email: 'frota320@test.com' };

function diasDeHoje(n) {
  const [a, m, d] = hojeLocalISO().split('-').map(Number);
  const dt = new Date(a, m - 1, d + n);
  return [dt.getFullYear(), String(dt.getMonth() + 1).padStart(2, '0'), String(dt.getDate()).padStart(2, '0')].join('-');
}

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: SUPER });
  const como = async (u, fn) => { setUser(u); try { return await fn(); } finally { setUser(SUPER); } };

  const forn = (await dbRun(db,
    "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E320','44555666000177','ativo')")).lastID;
  let seq = 0;
  async function novoMaterial() {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES (?,?,'PC',0,1)`, [`MAT-E320-${seq}`, `Chapa E320 ${seq}`])).lastID;
  }
  const corpo = (materialId, extra = {}) => ({
    fornecedor_id: forn, itens: [{ material_id: materialId, quantidade: 10, valor_unitario: 5 }], ...extra,
  });
  /** Pedido criado pelo SUPER (fixture), no status pedido. */
  async function novoPedido(status = 'pendente') {
    const materialId = await novoMaterial();
    const r = await request(app).post('/api/compras/pedidos').send(corpo(materialId, { status }));
    assert.strictEqual(r.status, 201, `fixture: POST do pedido ${r.status} ${JSON.stringify(r.body)}`);
    return { pedido: r.body, materialId };
  }
  const put = (id, materialId, extra) => request(app).put(`/api/compras/pedidos/${id}`).send(corpo(materialId, extra));
  const patch = (id, status) => request(app).patch(`/api/compras/pedidos/${id}/status`).send({ status });
  const cabecalho = (id) => dbGet(db, 'SELECT status, observacoes, updated_at FROM pedidos_compra WHERE id = ?', [id]);
  const trilhas = (id) => dbAll(db, "SELECT acao FROM auditoria_log_almoxarifado WHERE entidade = 'pedido_compra' AND entidade_id = ? ORDER BY id", [id]);
  const contaPedidos = async () => (await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_compra')).n;
  const historico = async (id) => {
    const r = await request(app).get(`/api/compras/pedidos/${id}/historico`);
    assert.strictEqual(r.status, 200, `historico ${r.status}`);
    return r.body;
  };

  await test('(320a) [RN-320.01/04] admin do Compras aprova pelo PATCH e rejeita pelo PUT; o historico diz Pedido aprovado / Pedido rejeitado, por ele', async () => {
    const { pedido, materialId } = await novoPedido();
    const a = await como(ADMIN_COMPRAS, () => patch(pedido.id, 'aprovado'));
    assert.strictEqual(a.status, 200, `${a.status} ${JSON.stringify(a.body)}`);
    assert.strictEqual((await cabecalho(pedido.id)).status, 'aprovado');
    const r = await como(ADMIN_COMPRAS, () => put(pedido.id, materialId, { status: 'rejeitado', observacoes: 'Preco acima do combinado' }));
    assert.strictEqual(r.status, 200, `${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual((await cabecalho(pedido.id)).status, 'rejeitado');
    const h = await historico(pedido.id);
    const rotulos = h.map((l) => l.rotulo);
    assert.deepStrictEqual(rotulos, ['Pedido rejeitado', 'Pedido aprovado', 'Pedido criado'], JSON.stringify(rotulos));
    assert.strictEqual(h[0].usuario_nome, ADMIN_COMPRAS.nome);
    assert.strictEqual(h[1].usuario_nome, ADMIN_COMPRAS.nome);
    assert.ok(h[0].mudancas.some((m) => m.campo === 'Status' && m.de === 'Aprovado' && m.para === 'Rejeitado'), JSON.stringify(h[0].mudancas));
    assert.ok(h[0].mudancas.some((m) => m.campo === 'Observações' && m.para === 'Preco acima do combinado'), 'o motivo da recusa (observacoes) nao ficou no historico');
  });

  await test('(320b) [RN-320.01] admin do Compras com admin_modulos em texto, admin do sistema e superadmin aprovam/rejeitam nas tres portas', async () => {
    for (const u of [ADMIN_COMPRAS_TEXTO, ADMIN_SISTEMA, SUPER]) {
      const m1 = await novoMaterial();
      // Etapa 384 (RN-384.01): o chefe do Compras nao aprova o que ele mesmo criou — o pedido dele nasce do superadmin
      const criado = await como(u === ADMIN_COMPRAS_TEXTO ? SUPER : u, () => request(app).post('/api/compras/pedidos').send(corpo(m1, { status: 'aprovado' })));
      assert.strictEqual(criado.status, 201, `${u.nome} POST aprovado: ${criado.status} ${JSON.stringify(criado.body)}`);
      assert.strictEqual((await cabecalho(criado.body.id)).status, 'aprovado');
      const rej = await como(u, () => patch(criado.body.id, 'rejeitado'));
      assert.strictEqual(rej.status, 200, `${u.nome} PATCH rejeitado: ${rej.status}`);
      const apr = await como(u, () => put(criado.body.id, m1, { status: 'aprovado' }));
      assert.strictEqual(apr.status, 200, `${u.nome} PUT aprovado: ${apr.status} ${JSON.stringify(apr.body)}`);
      assert.strictEqual((await cabecalho(criado.body.id)).status, 'aprovado');
    }
  });

  await test('(320c) [RN-320.01] comprador sem a regua: POST aprovado/rejeitado -> 403 com a literal e nenhum pedido criado', async () => {
    for (const u of [COMPRADOR, ADMIN_FROTA]) {
      for (const status of ['aprovado', 'rejeitado', 'APROVADO']) {
        const antes = await contaPedidos();
        const m = await novoMaterial();
        const r = await como(u, () => request(app).post('/api/compras/pedidos').send(corpo(m, { status })));
        if (status === 'APROVADO') {
          // o Zod recusa o status fora da lista antes (400) — o que importa e nao gravar
          assert.notStrictEqual(r.status, 201, `${u.nome} ${status}: ${r.status}`);
        } else {
          assert.strictEqual(r.status, 403, `${u.nome} ${status}: ${r.status} ${JSON.stringify(r.body)}`);
          assert.strictEqual(r.body.error, SO_QUEM_APROVA);
        }
        assert.strictEqual(await contaPedidos(), antes, `${u.nome} ${status}: o pedido foi criado mesmo recusado`);
      }
    }
  });

  await test('(320d) [RN-320.01] comprador sem a regua: PUT e PATCH para aprovado/rejeitado -> 403 com a literal; status, observacoes e trilha intactos', async () => {
    const { pedido, materialId } = await novoPedido('em_analise');
    const antes = await cabecalho(pedido.id);
    const trilhaAntes = (await trilhas(pedido.id)).length;
    for (const status of ['aprovado', 'rejeitado']) {
      const p = await como(COMPRADOR, () => put(pedido.id, materialId, { status, observacoes: 'mudou junto' }));
      assert.strictEqual(p.status, 403, `PUT ${status}: ${p.status} ${JSON.stringify(p.body)}`);
      assert.strictEqual(p.body.error, SO_QUEM_APROVA);
      const q = await como(COMPRADOR, () => patch(pedido.id, status));
      assert.strictEqual(q.status, 403, `PATCH ${status}: ${q.status} ${JSON.stringify(q.body)}`);
      assert.strictEqual(q.body.error, SO_QUEM_APROVA);
    }
    assert.deepStrictEqual(await cabecalho(pedido.id), antes, 'o pedido mudou mesmo com a recusa');
    assert.strictEqual((await trilhas(pedido.id)).length, trilhaAntes, 'a recusa deixou trilha');
  });

  await test('(320e) [RN-320.02] comprador edita o pedido aprovado mantendo o status (passa, continua aprovado); tira do aprovado e volta o rejeitado para pendente', async () => {
    const { pedido, materialId } = await novoPedido();
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(pedido.id, 'aprovado'))).status, 200);
    const ed = await como(COMPRADOR, () => put(pedido.id, materialId, { status: 'aprovado', observacoes: 'Entregar na portaria 2' }));
    assert.strictEqual(ed.status, 200, `${ed.status} ${JSON.stringify(ed.body)}`);
    const c = await cabecalho(pedido.id);
    assert.strictEqual(c.status, 'aprovado');
    assert.strictEqual(c.observacoes, 'Entregar na portaria 2');
    assert.strictEqual((await como(COMPRADOR, () => patch(pedido.id, 'aprovado'))).status, 200, 'PATCH reescrevendo o mesmo aprovado');
    assert.strictEqual((await como(COMPRADOR, () => patch(pedido.id, 'enviado'))).status, 200, 'aprovado -> enviado pelo comprador');
    assert.strictEqual((await cabecalho(pedido.id)).status, 'enviado');

    // "Recusado volta para correcao": o comprador corrige o rejeitado e o devolve a pendente (nova aprovacao).
    const { pedido: p2, materialId: m2 } = await novoPedido();
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(p2.id, 'rejeitado'))).status, 200);
    const corr = await como(COMPRADOR, () => request(app).put(`/api/compras/pedidos/${p2.id}`).send({
      fornecedor_id: forn, status: 'pendente', itens: [{ material_id: m2, quantidade: 8, valor_unitario: 4.5 }],
    }));
    assert.strictEqual(corr.status, 200, `${corr.status} ${JSON.stringify(corr.body)}`);
    assert.strictEqual((await cabecalho(p2.id)).status, 'pendente');
    const reap = await como(COMPRADOR, () => patch(p2.id, 'aprovado'));
    assert.strictEqual(reap.status, 403, 'o comprador nao pode reaprovar o pedido corrigido');
  });

  await test('(320f) [RN-320.03] minhas-permissoes do Compras diz aprovar_pedido para cada usuario', async () => {
    const esperado = [[SUPER, true], [ADMIN_SISTEMA, true], [ADMIN_COMPRAS, true], [ADMIN_COMPRAS_TEXTO, true], [COMPRADOR, false], [ADMIN_FROTA, false]];
    for (const [u, pode] of esperado) {
      const r = await como(u, () => request(app).get('/api/compras/materiais/aux/minhas-permissoes'));
      assert.strictEqual(r.status, 200, `${u.nome}: ${r.status}`);
      assert.strictEqual(r.body.acoes.aprovar_pedido, pode, `${u.nome}: ${JSON.stringify(r.body)}`);
    }
  });

  await test('(320g) [RN-320.05] portas automaticas seguem para o comprador: gerar pedido da cotacao e importacao nascem pendentes', async () => {
    const m = await novoMaterial();
    const cot = await como(COMPRADOR, () => request(app).post('/api/compras/cotacoes').send({
      numero: 'COT-E320-001', fornecedor_id: forn, itens: [{ material_id: m, quantidade: 3, valor_unitario: 7 }],
    }));
    assert.strictEqual(cot.status, 201, `cotacao: ${cot.status} ${JSON.stringify(cot.body)}`);
    const g = await como(COMPRADOR, () => request(app).post(`/api/compras/cotacoes/${cot.body.id}/gerar-pedido`).send());
    assert.strictEqual(g.status, 201, `gerar-pedido: ${g.status} ${JSON.stringify(g.body)}`);
    assert.strictEqual((await cabecalho(g.body.id)).status, 'pendente');

    const imp = await como(COMPRADOR, () => request(app).post('/api/compras/pedidos/importar').send({
      linhas: [{ pedido: 'OC-E320', cnpj: '44.555.666/0001-77', 'código': `MAT-E320-${seq}`, qtd: 2, preco: 3, status: 'aprovado' }],
    }));
    assert.strictEqual(imp.status, 201, `importar: ${imp.status} ${JSON.stringify(imp.body)}`);
    assert.strictEqual((imp.body.pedidos || []).length, 1, JSON.stringify(imp.body));
    assert.strictEqual((await cabecalho(imp.body.pedidos[0].id)).status, 'pendente');
  });

  await test('(320h) [RN-320.05] o recebimento do almoxarifado fecha o pedido aprovado em recebido (status automatico, sem a regua)', async () => {
    const { pedido, materialId } = await novoPedido();
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(pedido.id, 'aprovado'))).status, 200);
    const linha = (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [pedido.id])).id;
    const itens = [{ material_id: materialId, pedido_item_id: linha, quantidade: 10, quantidade_recebida: 10 }];
    const criado = await request(app).post('/api/almoxarifado/recebimentos').send({
      tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: pedido.id, itens,
    });
    assert.strictEqual(criado.status, 201, `POST /recebimentos: ${JSON.stringify(criado.body)}`);
    const recId = criado.body.id;
    assert.strictEqual((await request(app).put(`/api/almoxarifado/recebimentos/${recId}/conferir`).send({ itens })).status, 200, 'conferir');
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      assert.strictEqual((await request(app).post(`/api/almoxarifado/recebimentos/${recId}/workflow`).send({ acao })).status, 200, acao);
    }
    assert.strictEqual((await request(app).put(`/api/almoxarifado/recebimentos/${recId}/fiscal`).send({
      nota_fiscal: `NF-E320-${recId}`, fornecedor_id: forn, fornecedor_nome: 'Fornecedor E320',
      data_emissao_nf: diasDeHoje(-2), data_entrada_nf: diasDeHoje(-1), valor_total_nota: 50, itens,
    })).status, 200, 'fiscal');
    const proc = await request(app).post(`/api/almoxarifado/recebimentos/${recId}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(proc.status, 200, `processar: ${JSON.stringify(proc.body)}`);
    assert.strictEqual((await cabecalho(pedido.id)).status, 'recebido', 'o recebimento nao fechou o pedido aprovado');
    assert.ok((await trilhas(pedido.id)).some((t) => t.acao === 'STATUS_AUTOMATICO_RECEBIDO'));
  });

  // Etapa 384 (RN-384.01): quem criou o pedido nao o aprova (a mesma regra da solicitacao, RN-379.06); o administrador do sistema pode.
  const PROPRIO = 'Você criou este pedido de compra e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras.';
  const OUTRO_CHEFE = { ...ADMIN_COMPRAS, id: 326, nome: 'Outro Chefe E384', email: 'chefe384@test.com' };
  async function pedidoDe(u, status = 'pendente') {
    const materialId = await novoMaterial();
    const r = await como(u, () => request(app).post('/api/compras/pedidos').send(corpo(materialId, { status })));
    return { r, materialId };
  }

  await test('(384a) [RN-384.01] o POST grava quem criou; o chefe que criou nao aprova pelo PATCH nem pelo PUT (403 literal, nada gravado); outro chefe aprova', async () => {
    const { r, materialId } = await pedidoDe(ADMIN_COMPRAS);
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual((await dbGet(db, 'SELECT criado_por FROM pedidos_compra WHERE id = ?', [r.body.id])).criado_por, ADMIN_COMPRAS.id);
    // Seguranca 1: a tela esconde Aprovado de quem criou lendo `criado_por` do detalhe (o contrato que ela consome)
    const detalhe = await como(ADMIN_COMPRAS, () => request(app).get(`/api/compras/pedidos/${r.body.id}`));
    assert.deepStrictEqual([detalhe.status, detalhe.body.criado_por], [200, ADMIN_COMPRAS.id], JSON.stringify(detalhe.body).slice(0, 300));
    const antes = await cabecalho(r.body.id);
    const p = await como(ADMIN_COMPRAS, () => patch(r.body.id, 'aprovado'));
    assert.deepStrictEqual([p.status, p.body.error], [403, PROPRIO]);
    const u = await como(ADMIN_COMPRAS, () => put(r.body.id, materialId, { status: 'aprovado', observacoes: 'mudou' }));
    assert.deepStrictEqual([u.status, u.body.error], [403, PROPRIO]);
    assert.deepStrictEqual(await cabecalho(r.body.id), antes, 'nada gravado');
    // rejeitar o proprio continua (o pedido volta para correcao)
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(r.body.id, 'rejeitado'))).status, 200);
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(r.body.id, 'pendente'))).status, 200);
    assert.strictEqual((await como(OUTRO_CHEFE, () => patch(r.body.id, 'aprovado'))).status, 200);
    assert.strictEqual((await cabecalho(r.body.id)).status, 'aprovado');
  });

  await test('(384b) [RN-384.01] o pedido nao nasce aprovado pelo chefe que o cria (403 literal, nada criado); o administrador do sistema pode', async () => {
    const n = await contaPedidos();
    const { r } = await pedidoDe(ADMIN_COMPRAS, 'aprovado');
    assert.deepStrictEqual([r.status, r.body.error], [403, PROPRIO]);
    assert.strictEqual(await contaPedidos(), n, 'nada criado');
    const sis = await pedidoDe(ADMIN_SISTEMA, 'aprovado');
    assert.strictEqual(sis.r.status, 201, JSON.stringify(sis.r.body));
    const doSis = await pedidoDe(ADMIN_SISTEMA);
    assert.strictEqual((await como(ADMIN_SISTEMA, () => patch(doSis.r.body.id, 'aprovado'))).status, 200);
  });

  await test('(384c) [RN-384.01] o pedido antigo (sem quem criou) segue a regra de antes: o chefe aprova', async () => {
    const { r } = await pedidoDe(ADMIN_COMPRAS);
    await dbRun(db, 'UPDATE pedidos_compra SET criado_por = NULL WHERE id = ?', [r.body.id]);
    assert.strictEqual((await como(ADMIN_COMPRAS, () => patch(r.body.id, 'aprovado'))).status, 200);
  });

  await close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
