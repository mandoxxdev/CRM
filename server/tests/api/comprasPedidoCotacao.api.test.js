/**
 * Etapa 367 — pedido de cotacao (versao simples, B150). RN-367.01 a RN-367.08 (o 08 e de tela; aqui so a parte do servidor: o
 * filtro devolve todas as cotacoes do pedido, a fonte dos ids da comparacao).
 *
 * Contrato: `docs/superpowers/plans/2026-12-14-compras-etapa367-pedido-de-cotacao.md`. As literais vem do servico
 * (`pedidoCotacaoService`) — um grep acha um dono so.
 *
 * Executar: cd server && node tests/api/comprasPedidoCotacao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const P = require('../../services/compras/pedidoCotacaoService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}
const ADMIN = { id: 98, nome: 'Admin E367', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const BASE = '/api/compras/pedidos-cotacao';

(async () => {
  const { app, db, close } = await createTestApp({ user: ADMIN });
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, status) VALUES ('Forn E367', 'ativo')")).lastID;
  const criar = (b) => request(app).post(BASE).send(b);
  const listar = () => request(app).get(BASE);
  const obter = (id) => request(app).get(`${BASE}/${id}`);
  const editar = (id, b) => request(app).put(`${BASE}/${id}`).send(b);
  const excluir = (id) => request(app).delete(`${BASE}/${id}`);
  let seq = 0; const num = () => `COT-E367-${String(++seq).padStart(3, '0')}`;
  const novaCotacao = (extra) => request(app).post('/api/compras/cotacoes').send({ numero: num(), fornecedor_id: forn, ...extra });

  await test('(1) RN-367.01 criar: 201 com nome aparado, prazo e observacao; GET /:id devolve a mesma linha', async () => {
    const r = await criar({ nome: '  Rolamentos W22 — dezembro  ', prazo: '2026-12-20', observacao: '  trocar os do motor  ' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.nome, 'Rolamentos W22 — dezembro');
    assert.strictEqual(r.body.prazo, '2026-12-20');
    assert.strictEqual(r.body.observacao, 'trocar os do motor');
    assert.strictEqual(r.body.qtd_cotacoes, 0);
    const g = await obter(r.body.id);
    assert.strictEqual(g.status, 200);
    assert.deepStrictEqual(g.body, r.body);
    const semPrazo = await criar({ nome: 'Sem prazo E367', prazo: '', observacao: '' });
    assert.strictEqual(semPrazo.status, 201, JSON.stringify(semPrazo.body));
    assert.strictEqual(semPrazo.body.prazo, null);
    assert.strictEqual(semPrazo.body.observacao, null);
  });

  await test('(2) RN-367.01 recusas com a literal: sem nome, nome so espacos, nome com 121, prazo 20/12/2026 e 2026-02-30', async () => {
    const antes = (await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_cotacao')).n;
    for (const [corpo, msg] of [
      [{}, 'Nome do pedido de cotação é obrigatório'],
      [{ nome: '   ' }, 'Nome do pedido de cotação é obrigatório'],
      [{ nome: 'x'.repeat(121) }, 'Nome do pedido de cotação deve ter no máximo 120 caracteres'],
      [{ nome: 'Prazo BR', prazo: '20/12/2026' }, 'Prazo do pedido de cotação inválido (use AAAA-MM-DD)'],
      [{ nome: 'Prazo 30/02', prazo: '2026-02-30' }, 'Prazo do pedido de cotação inválido (use AAAA-MM-DD)'],
      [{ nome: 42 }, 'Nome do pedido de cotação é obrigatório'],
    ]) {
      const r = await criar(corpo);
      assert.strictEqual(r.status, 400, `${JSON.stringify(corpo)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg);
    }
    const ok120 = await criar({ nome: 'y'.repeat(120) });
    assert.strictEqual(ok120.status, 201, 'o limite e 120 inclusive');
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_cotacao')).n, antes + 1, 'nenhuma recusa gravou');
  });

  await test('(3) RN-367.01/03 nome repetido sem caixa -> 409 com o nome; o proprio nome na edicao passa', async () => {
    const a = await criar({ nome: 'Parafusos Inox' });
    const r = await criar({ nome: '  PARAFUSOS inox ' });
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Já existe um pedido de cotação com o nome PARAFUSOS inox');
    const b = await criar({ nome: 'Correias' });
    const e = await editar(b.body.id, { nome: 'parafusos INOX' });
    assert.strictEqual(e.status, 409, JSON.stringify(e.body));
    assert.strictEqual(e.body.error, 'Já existe um pedido de cotação com o nome parafusos INOX');
    const proprio = await editar(a.body.id, { nome: 'Parafusos INOX', prazo: '2026-12-31', observacao: 'urgente' });
    assert.strictEqual(proprio.status, 200, JSON.stringify(proprio.body));
    assert.strictEqual(proprio.body.nome, 'Parafusos INOX');
    assert.strictEqual(proprio.body.prazo, '2026-12-31');
    assert.strictEqual(proprio.body.observacao, 'urgente');
  });

  await test('(4) RN-367.03 editar: 404 inexistente; 400 com a literal; prazo vazio limpa', async () => {
    const r404 = await editar(999999, { nome: 'X' });
    assert.strictEqual(r404.status, 404);
    assert.strictEqual(r404.body.error, 'Pedido de cotação não encontrado');
    assert.strictEqual((await obter(999999)).body.error, 'Pedido de cotação não encontrado');
    const a = await criar({ nome: 'Editar E367', prazo: '2026-12-01' });
    const bad = await editar(a.body.id, { nome: '' });
    assert.strictEqual(bad.status, 400);
    assert.strictEqual(bad.body.error, 'Nome do pedido de cotação é obrigatório');
    const limpo = await editar(a.body.id, { nome: 'Editar E367', prazo: '' });
    assert.strictEqual(limpo.status, 200);
    assert.strictEqual(limpo.body.prazo, null);
  });

  await test('(5) RN-367.06 ligar na criacao e na edicao; PUT sem a chave MANTEM; null e "" desligam; GET /cotacoes/:id traz o nome', async () => {
    const pc = await criar({ nome: 'Ligar E367' });
    const c = await novaCotacao({ pedido_cotacao_id: pc.body.id });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    assert.strictEqual(c.body.pedido_cotacao_id, pc.body.id);
    assert.strictEqual(c.body.pedido_cotacao_nome, 'Ligar E367');
    const semChave = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn });
    assert.strictEqual(semChave.status, 200, JSON.stringify(semChave.body));
    assert.strictEqual(semChave.body.pedido_cotacao_id, pc.body.id, 'PUT sem a chave nao desliga');
    const nulo = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn, pedido_cotacao_id: null });
    assert.strictEqual(nulo.body.pedido_cotacao_id, null);
    assert.strictEqual(nulo.body.pedido_cotacao_nome, null);
    const religa = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn, pedido_cotacao_id: String(pc.body.id) });
    assert.strictEqual(religa.status, 200, JSON.stringify(religa.body));
    assert.strictEqual(religa.body.pedido_cotacao_id, pc.body.id, '"N" (texto de select) liga');
    const vazio = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn, pedido_cotacao_id: '' });
    assert.strictEqual(vazio.body.pedido_cotacao_id, null);
    const g = await request(app).get(`/api/compras/cotacoes/${c.body.id}`);
    assert.ok('pedido_cotacao_nome' in g.body);
    const semPedido = await novaCotacao({});
    assert.strictEqual(semPedido.body.pedido_cotacao_id, null);
  });

  await test('(6) RN-367.06 recusas: inexistente e invalido -> 400, nada gravado', async () => {
    const antes = (await dbGet(db, 'SELECT COUNT(*) AS n FROM cotacoes')).n;
    const r = await novaCotacao({ pedido_cotacao_id: 999999 });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Pedido de cotação não encontrado');
    for (const v of ['abc', -1, 0, 1.5, { id: 1 }]) {
      const x = await novaCotacao({ pedido_cotacao_id: v });
      assert.strictEqual(x.status, 400, `${JSON.stringify(v)} -> ${x.status}`);
      assert.strictEqual(x.body.error, 'Pedido de cotação inválido');
    }
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS n FROM cotacoes')).n, antes);
    const c = await novaCotacao({});
    const e = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn, pedido_cotacao_id: 999999 });
    assert.strictEqual(e.status, 400);
    assert.strictEqual(e.body.error, 'Pedido de cotação não encontrado');
  });

  await test('(7) RN-367.07 filtro: so as do pedido, combina com status; invalido -> 400; a lista traz o nome', async () => {
    const pa = await criar({ nome: 'Filtro A E367' });
    const pb = await criar({ nome: 'Filtro B E367' });
    const a1 = await novaCotacao({ pedido_cotacao_id: pa.body.id });
    const a2 = await novaCotacao({ pedido_cotacao_id: pa.body.id, status: 'rejeitado' });
    await novaCotacao({ pedido_cotacao_id: pb.body.id });
    await novaCotacao({});
    const r = await request(app).get('/api/compras/cotacoes').query({ pedido_cotacao_id: pa.body.id });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(r.body.map((c) => c.id).sort(), [a1.body.id, a2.body.id].sort());
    assert.ok(r.body.every((c) => c.pedido_cotacao_nome === 'Filtro A E367'));
    const st = await request(app).get('/api/compras/cotacoes').query({ pedido_cotacao_id: pa.body.id, status: 'rejeitado' });
    assert.deepStrictEqual(st.body.map((c) => c.id), [a2.body.id]);
    for (const v of ['abc', '0', '-2', '1.5']) {
      const bad = await request(app).get('/api/compras/cotacoes').query({ pedido_cotacao_id: v });
      assert.strictEqual(bad.status, 400, `${v} -> ${bad.status}`);
      assert.strictEqual(bad.body.error, 'Pedido de cotação inválido');
    }
    const todas = await request(app).get('/api/compras/cotacoes');
    assert.ok(todas.body.length >= 4, 'sem o filtro, todas');
    const l = await listar();
    const linhaA = l.body.find((p) => p.id === pa.body.id);
    assert.strictEqual(linhaA.qtd_cotacoes, 2, 'RN-367.02 qtd_cotacoes');
  });

  await test('(8) RN-367.04 excluir: com cotacao -> 409 (singular e plural) e nada muda; sem -> 200; 404; rota propria, nao o generico', async () => {
    const p1 = await criar({ nome: 'Excluir 1 E367' });
    const c1 = await novaCotacao({ pedido_cotacao_id: p1.body.id });
    const r1 = await excluir(p1.body.id);
    assert.strictEqual(r1.status, 409, JSON.stringify(r1.body));
    assert.strictEqual(r1.body.error, 'O pedido de cotação Excluir 1 E367 tem 1 cotação ligada — tire o pedido da cotação antes de excluir');
    await novaCotacao({ pedido_cotacao_id: p1.body.id });
    const r2 = await excluir(p1.body.id);
    assert.strictEqual(r2.body.error, 'O pedido de cotação Excluir 1 E367 tem 2 cotações ligadas — tire o pedido das cotações antes de excluir');
    assert.ok(await dbGet(db, 'SELECT id FROM pedidos_cotacao WHERE id = ?', [p1.body.id]), 'o pedido continua');
    assert.strictEqual((await dbGet(db, 'SELECT pedido_cotacao_id FROM cotacoes WHERE id = ?', [c1.body.id])).pedido_cotacao_id, p1.body.id);
    const p2 = await criar({ nome: 'Excluir 2 E367' });
    const ok = await excluir(p2.body.id);
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    assert.deepStrictEqual(ok.body, { message: 'Pedido de cotação excluído' });
    assert.strictEqual((await obter(p2.body.id)).status, 404);
    const de = await excluir(p2.body.id);
    assert.strictEqual(de.status, 404);
    assert.strictEqual(de.body.error, 'Pedido de cotação não encontrado');
  });

  await test('(9) RN-367.04 DELETE condicional: cotacao ligada por baixo (depois da conferencia) -> 409, o pedido fica', async () => {
    const p = await criar({ nome: 'Corrida E367' });
    const c = await novaCotacao({});
    const original = P._ganchoAntesDeApagar;
    P._ganchoAntesDeApagar = async () => { await dbRun(db, 'UPDATE cotacoes SET pedido_cotacao_id = ? WHERE id = ?', [p.body.id, c.body.id]); };
    try {
      const r = await excluir(p.body.id);
      assert.strictEqual(r.status, 409, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, 'O pedido de cotação Corrida E367 tem 1 cotação ligada — tire o pedido da cotação antes de excluir');
    } finally { P._ganchoAntesDeApagar = original; }
    assert.ok(await dbGet(db, 'SELECT id FROM pedidos_cotacao WHERE id = ?', [p.body.id]));
  });

  await test('(10) integracao: criar pedido -> 3 cotacoes ligadas -> filtro -> gerar pedido de uma -> excluir a outra -> desligar a ultima -> excluir o pedido', async () => {
    const mat = (await dbRun(db, "INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES ('E367-M1', 'Rolamento 6205', 'PC', 0, 1)")).lastID;
    const p = await criar({ nome: 'Integracao E367', prazo: '2026-12-01' });
    const ids = [];
    for (let i = 0; i < 3; i += 1) {
      const c = await novaCotacao({ pedido_cotacao_id: p.body.id, itens: [{ material_id: mat, quantidade: 2, valor_unitario: 10 + i }] });
      assert.strictEqual(c.status, 201, JSON.stringify(c.body));
      ids.push(c.body.id);
    }
    const f = await request(app).get('/api/compras/cotacoes').query({ pedido_cotacao_id: p.body.id });
    assert.deepStrictEqual(f.body.map((c) => c.id).sort(), [...ids].sort());
    const gp = await request(app).post(`/api/compras/cotacoes/${ids[0]}/gerar-pedido`);
    assert.strictEqual(gp.status, 201, JSON.stringify(gp.body));
    const conv = await request(app).get(`/api/compras/cotacoes/${ids[0]}`);
    assert.strictEqual(conv.body.pedido_cotacao_id, p.body.id, 'gerar o pedido de compra nao tira a cotacao do pedido de cotacao');
    assert.strictEqual((await request(app).delete(`/api/compras/cotacoes/${ids[1]}`)).status, 200);
    const c3 = await request(app).get(`/api/compras/cotacoes/${ids[2]}`);
    const des = await request(app).put(`/api/compras/cotacoes/${ids[2]}`).send({
      numero: c3.body.numero, fornecedor_id: forn, pedido_cotacao_id: null,
      itens: c3.body.itens.map((it) => ({ material_id: it.material_id, quantidade: it.quantidade, valor_unitario: it.valor_unitario })),
    });
    assert.strictEqual(des.status, 200, JSON.stringify(des.body));
    const ainda = await excluir(p.body.id);
    assert.strictEqual(ainda.status, 409, 'a convertida continua ligada');
    assert.strictEqual(ainda.body.error, 'O pedido de cotação Integracao E367 tem 1 cotação ligada — tire o pedido da cotação antes de excluir');
    // A convertida nao se edita (409 da Etapa 41); para excluir o pedido de cotacao, exclui-se o pedido de compra (libera a cotacao) e
    // desliga-se a cotacao.
    assert.strictEqual((await request(app).delete(`/api/compras/pedidos/${gp.body.id}`)).status, 200);
    const livre = await request(app).get(`/api/compras/cotacoes/${ids[0]}`);
    assert.strictEqual(livre.body.pedido_id, null);
    const des0 = await request(app).put(`/api/compras/cotacoes/${ids[0]}`).send({ numero: livre.body.numero, fornecedor_id: forn, pedido_cotacao_id: null });
    assert.strictEqual(des0.status, 200, JSON.stringify(des0.body));
    assert.strictEqual((await excluir(p.body.id)).status, 200);
  });

  await test('(11) Fase 2 (6) ligacao orfa (pedido apagado por SQL) le como null, e o PUT da tela (sem a chave) limpa em vez de 400', async () => {
    const c = await novaCotacao({});
    await dbRun(db, 'UPDATE cotacoes SET pedido_cotacao_id = 999998 WHERE id = ?', [c.body.id]);
    const g = await request(app).get(`/api/compras/cotacoes/${c.body.id}`);
    assert.strictEqual(g.body.pedido_cotacao_id, null);
    assert.strictEqual(g.body.pedido_cotacao_nome, null);
    const s = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: c.body.numero, fornecedor_id: forn });
    assert.strictEqual(s.status, 200, JSON.stringify(s.body));
    assert.strictEqual((await dbGet(db, 'SELECT pedido_cotacao_id FROM cotacoes WHERE id = ?', [c.body.id])).pedido_cotacao_id, null);
  });

  await test('(12) RN-367.08 a lista desempata por id: cotacoes do mesmo segundo saem da mais nova para a mais antiga', async () => {
    const p = await criar({ nome: 'Ordem E367' });
    const ids = [];
    for (let i = 0; i < 4; i += 1) ids.push((await novaCotacao({ pedido_cotacao_id: p.body.id })).body.id);
    await dbRun(db, "UPDATE cotacoes SET created_at = '2026-12-14 10:00:00' WHERE pedido_cotacao_id = ?", [p.body.id]);
    const r = await request(app).get('/api/compras/cotacoes').query({ pedido_cotacao_id: p.body.id });
    assert.deepStrictEqual(r.body.map((c) => c.id), [...ids].reverse());
  });

  await test('(13) portao: sem o modulo Compras as 5 rotas respondem 403 (o mesmo portao da cotacao); com ele, 200/201', async () => {
    const checkModulo = (modulo) => (req, res, next) => (((req.user && req.user.modulos) || []).includes(modulo)
      ? next() : res.status(403).json({ error: 'MODULO', modulo }));
    const SEM = { id: 367, nome: 'Sem Compras E367', role: 'user', email: 'sem367@test.com', modulos: ['almoxarifado'] };
    const outro = await createTestApp({ user: SEM, checkModulePermission: checkModulo });
    try {
      const a = outro.app;
      for (const r of [request(a).get(BASE), request(a).get(`${BASE}/1`), request(a).post(BASE).send({ nome: 'X' }),
        request(a).put(`${BASE}/1`).send({ nome: 'X' }), request(a).delete(`${BASE}/1`)]) {
        const resp = await r;
        assert.strictEqual(resp.status, 403, `${resp.req.method} ${resp.req.path} -> ${resp.status}`);
        assert.strictEqual(resp.body.modulo, 'compras');
      }
      outro.setUser({ ...SEM, modulos: ['compras'] });
      const ok = await request(a).post(BASE).send({ nome: 'Com Compras E367' });
      assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
      assert.strictEqual((await request(a).get(BASE)).status, 200);
    } finally { await outro.close(); }
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
