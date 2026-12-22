/**
 * Compras 1 (Etapa 375): (a) quanto ja chegou de cada pedido; (b) a solicitacao de um setor (material de escritorio) aprovada que vira pedido;
 * (c) o aviso a quem recebe um pedido que o Compras nao aprovou; (d) o nome e o prazo do pedido de cotacao na cotacao.
 * Pelas rotas reais; o recebimento passa por todas as portas dele. O numero da OS esta em comprasPeloServidorReal.api.test.js.
 *
 * Executar: cd server && node tests/api/comprasRecebidoSolicitacaoAviso.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { resumirRecebido } = require('../../services/compras/recebidoDoPedido');
const aviso = require('../../services/compras/avisoDeAprovacao');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
const ADMIN = { id: 1, nome: 'Compradora E375', role: 'admin', is_superadmin: 1, email: 'c375@test.com' };

(async () => {
  let banco;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, setUser, close } = await createTestApp({ user: { ...ADMIN }, checkModulePermission: portoes.checkModulePermission });
  banco = db;
  // Tabelas do index.js que o harness nao tem.
  await dbRun(db, "CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, nome TEXT, email TEXT, role TEXT, ativo INTEGER DEFAULT 1)");
  await dbRun(db, 'CREATE TABLE IF NOT EXISTS permissoes (id INTEGER PRIMARY KEY, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT, acao TEXT, permissao INTEGER)');
  await dbRun(db, 'CREATE TABLE IF NOT EXISTS usuarios_grupos (usuario_id INTEGER, grupo_id INTEGER)');
  await dbRun(db, 'CREATE TABLE IF NOT EXISTS grupos_permissoes (id INTEGER PRIMARY KEY, nome TEXT, ativo INTEGER DEFAULT 1)');
  await dbRun(db, 'CREATE TABLE IF NOT EXISTS materiais_escritorio (id INTEGER PRIMARY KEY, nome TEXT, foto TEXT)');
  await dbRun(db, "INSERT OR IGNORE INTO usuarios (id, nome, email, role) VALUES (1, 'Compradora E375', 'c375@test.com', 'admin'), (2, 'Engenheiro E375', 'e375@test.com', 'usuario')");
  await dbRun(db, "INSERT INTO permissoes (usuario_id, modulo, acao, permissao) VALUES (2, 'engenharia', 'visualizar', 1)");

  const ped = async (m, url, corpo, status) => {
    const r = request(app)[m](`/api${url}`);
    const x = await (corpo === undefined ? r : r.send(corpo));
    if (status) assert.strictEqual(x.status, status, `${m} ${url}: ${x.status} ${JSON.stringify(x.body)}`);
    return x.body;
  };
  const recusa = async (m, url, corpo, status, frase) => {
    const r = await request(app)[m](`/api${url}`).send(corpo);
    assert.deepStrictEqual([r.status, r.body.error], [status, frase]);
  };
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('FORNECEDOR E375', '55666777000375', 'ativo')")).lastID;
  let seq = 0;
  const material = async (unidade = 'PC', nome = null, ativo = 1) => {
    seq += 1;
    return (await dbRun(db, 'INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES (?, ?, ?, 0, ?)',
      [`M375-${seq}`, nome || `Material E375 ${seq}`, unidade, ativo])).lastID;
  };
  const item = (id, quantidade, unidade) => ({ material_id: id, quantidade, valor_unitario: 2, ...(unidade ? { unidade_compra: unidade, peso_total: 1 } : {}) });
  const pedido = (itens, extra = {}) => ped('post', '/compras/pedidos', { fornecedor_id: forn, itens, ...extra }, 201);
  const daLista = async (id, params = '') => (await ped('get', `/compras/pedidos${params}`, undefined, 200)).find((p) => p.id === id);
  async function receber(p, quantidades) {
    const linhas = await dbAll(db, 'SELECT id, material_id FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.id]);
    const itens = linhas.map((l, i) => ({ material_id: l.material_id, pedido_item_id: l.id, quantidade: quantidades[i], quantidade_recebida: quantidades[i] }))
      .filter((l) => l.quantidade > 0);
    const rec = await ped('post', '/almoxarifado/recebimentos', { tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: p.id, itens }, 201);
    await ped('put', `/almoxarifado/recebimentos/${rec.id}/conferir`, { itens }, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) await ped('post', `/almoxarifado/recebimentos/${rec.id}/workflow`, { acao }, 200);
    await ped('put', `/almoxarifado/recebimentos/${rec.id}/fiscal`, { nota_fiscal: `NF-${rec.id}`, fornecedor_id: forn, fornecedor_nome: 'F', data_emissao_nf: '2026-12-01',
      data_entrada_nf: '2026-12-02', valor_total_nota: 10, itens }, 200);
    await ped('post', `/almoxarifado/recebimentos/${rec.id}/workflow`, { acao: 'processar' }, 200);
  }

  console.log('\n(a) quanto ja chegou');
  await test('(a1) recebeu 40 de 100: a lista e o pedido aberto dizem o mesmo; antes de receber, 0 de 100', async () => {
    const m = await material('KG');
    const p = await pedido([item(m, 100, 'kg')]);
    assert.deepStrictEqual((await daLista(p.id)).recebido, { itens: 1, completos: 0, em_parte: 0, pedido: 100, recebido: 0, unidade: 'kg' });
    await receber(p, [40]);
    const esperado = { itens: 1, completos: 0, em_parte: 1, pedido: 100, recebido: 40, unidade: 'kg' };
    assert.deepStrictEqual((await daLista(p.id)).recebido, esperado);
    const aberto = await ped('get', `/compras/pedidos/${p.id}`, undefined, 200);
    assert.deepStrictEqual(aberto.recebido, esperado);
    assert.deepStrictEqual([aberto.itens[0].quantidade_recebida, aberto.itens[0].quantidade], [40, 100]);
    await receber(p, [60]);
    assert.deepStrictEqual((await daLista(p.id)).recebido, { ...esperado, completos: 1, em_parte: 0, recebido: 100 });
  });
  await test('(a2) unidades diferentes nao se somam: conta os itens completos', async () => {
    const p = await pedido([item(await material('KG'), 100, 'kg'), item(await material('PC'), 5, 'pc'), item(await material('M'), 8, 'm')]);
    await receber(p, [30, 5, 0]);
    assert.deepStrictEqual((await daLista(p.id)).recebido, { itens: 3, completos: 1, em_parte: 1, pedido: null, recebido: null, unidade: null });
  });
  await test('(a3) a conta: excesso de um nao paga a falta de outro, o mesmo material em duas linhas, residuo de decimal, linha sem material', async () => {
    const l = (material_id, quantidade, quantidade_recebida, unidade = 'UN') => ({ material_id, quantidade, quantidade_recebida, unidade });
    assert.deepStrictEqual(resumirRecebido([l(1, 10, 25), l(2, 10, 0)]), { itens: 2, completos: 1, em_parte: 0, pedido: 20, recebido: 10, unidade: 'UN' });
    assert.deepStrictEqual(resumirRecebido([l(1, 10, 12), l(1, 10, 8)]), { itens: 2, completos: 2, em_parte: 0, pedido: 20, recebido: 20, unidade: 'UN' });
    assert.strictEqual(resumirRecebido([l(1, 20.1, 2.2 + 17.9)]).completos, 1);
    assert.deepStrictEqual(resumirRecebido([l(null, 1, 0), l(1, 3, 0, 'un')]), { itens: 1, completos: 0, em_parte: 0, pedido: 3, recebido: 0, unidade: 'un' });
    assert.deepStrictEqual(resumirRecebido([]), { itens: 0, completos: 0, em_parte: 0, pedido: 0, recebido: 0, unidade: '' });
  });
  await test('(a4) a lista le os itens com uma consulta, com 1 ou com muitos pedidos, e vale com o filtro', async () => {
    const m = await material('PC');
    for (let i = 0; i < 5; i += 1) await pedido([item(m, 1, 'pc')]);
    const original = db.all.bind(db);
    let consultas = 0;
    db.all = (sql, ...resto) => { if (/FROM itens_pedido_compra WHERE pedido_id/.test(sql)) consultas += 1; return original(sql, ...resto); };
    try {
      const lista = await ped('get', '/compras/pedidos', undefined, 200);
      assert.ok(lista.length >= 7 && lista.every((p) => p.recebido.itens >= 1), 'todo pedido da lista tem o resumo');
      assert.strictEqual(consultas, 1);
    } finally { delete db.all; }
    assert.deepStrictEqual(await ped('get', '/compras/pedidos?search=nao-existe-375', undefined, 200), []);
  });

  console.log('\n(b) solicitacao de um setor -> pedido');
  const solicitar = async (itens, decisao = 'aprovar') => {
    const s = await ped('post', '/solicitacoes-compra', { setor: 'Engenharia', titulo: 'Escritorio', itens }, 200);
    if (decisao) await ped('post', `/compras/solicitacoes-compra/${s.id}/decisao`, { acao: decisao }, 200);
    return s.id;
  };
  const naLista = async (id) => (await ped('get', '/compras/solicitacoes-compra', undefined, 200)).solicitacoes.find((s) => s.id === id);
  const caneta = await material('UN', 'CANETA AZUL');

  await test('(b1) os dados para o pedido: o material de mesmo nome vem escolhido; repetido, inativo ou inexistente fica para escolher; nada e criado', async () => {
    await material('UN', 'Papel A4'); await material('UN', 'PAPEL A4');
    await material('UN', 'GRAMPEADOR', 0);
    const antes = await dbGet(db, 'SELECT (SELECT COUNT(*) FROM materiais_almoxarifado) m, (SELECT COUNT(*) FROM pedidos_compra) p');
    const id = await solicitar([
      { nome: 'Caneta  azul', quantidade: 12, unidade: 'cx', valor_unitario: 1.5 }, { nome: 'papel a4', quantidade: 2 },
      { nome: 'Grampeador', quantidade: 1 }, { nome: 'Clipe', quantidade: 3 }]);
    const r = await ped('get', `/compras/solicitacoes-compra/${id}/para-pedido`, undefined, 200);
    assert.deepStrictEqual(r.solicitacao, { id, setor: 'Engenharia', titulo: 'Escritorio' });
    assert.deepStrictEqual(r.itens.map((i) => [i.nome, i.quantidade, i.unidade, i.valor_unitario, i.material && i.material.id]),
      [['Caneta  azul', 12, 'cx', 1.5, caneta], ['papel a4', 2, null, null, null], ['Grampeador', 1, null, null, null], ['Clipe', 3, null, null, null]]);
    assert.deepStrictEqual(await dbGet(db, 'SELECT (SELECT COUNT(*) FROM materiais_almoxarifado) m, (SELECT COUNT(*) FROM pedidos_compra) p'), antes);
  });
  await test('(b2) o pedido nasce ligado; aparece na lista, no detalhe, nas minhas e no pedido; outro e recusado; cancelado ou excluido, pode gerar outro', async () => {
    const id = await solicitar([{ nome: 'Caneta azul', quantidade: 12 }]);
    assert.strictEqual((await naLista(id)).pode_gerar_pedido, 1);
    const corpo = { fornecedor_id: forn, itens: [item(caneta, 12, 'pc')], solicitacao_setor_id: id };
    const p = await ped('post', '/compras/pedidos', corpo, 201);
    const resumo = (s) => [s.pedido_id, s.pedido_numero, s.pedido_status, s.pode_gerar_pedido];
    const ligado = [p.id, p.numero, 'pendente', 0];
    assert.deepStrictEqual(resumo(await naLista(id)), ligado);
    assert.deepStrictEqual(resumo((await ped('get', `/compras/solicitacoes-compra/${id}`, undefined, 200)).solicitacao), ligado);
    assert.deepStrictEqual(resumo((await ped('get', '/solicitacoes-compra/minhas', undefined, 200)).solicitacoes.find((s) => s.id === id)), ligado);
    assert.deepStrictEqual((await ped('get', `/compras/pedidos/${p.id}`, undefined, 200)).solicitacao_setor, { id, setor: 'Engenharia' });
    const jaVirou = `A solicitação #${id} já virou o pedido ${p.numero}. Para gerar outro, cancele esse pedido antes.`;
    const antes = (await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n;
    await recusa('post', '/compras/pedidos', corpo, 409, jaVirou);
    await recusa('get', `/compras/solicitacoes-compra/${id}/para-pedido`, undefined, 409, jaVirou);
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n, antes);

    await ped('post', `/compras/pedidos/${p.id}/cancelar`, { motivo: 'comprou errado' }, 200);
    assert.strictEqual((await naLista(id)).pode_gerar_pedido, 1);
    const p2 = await ped('post', '/compras/pedidos', corpo, 201);
    assert.strictEqual((await naLista(id)).pedido_id, p2.id);
    assert.strictEqual((await ped('get', `/compras/pedidos/${p.id}`, undefined, 200)).solicitacao_setor, null);
    await ped('delete', `/compras/pedidos/${p2.id}`, undefined, 200);
    assert.deepStrictEqual(resumo(await naLista(id)), [null, null, null, 1]);
  });
  await test('(b3) dois pedidos da mesma solicitacao ao mesmo tempo: um nasce, o outro e desfeito com a recusa', async () => {
    const id = await solicitar([{ nome: 'Caneta azul', quantidade: 1 }]);
    const corpo = { fornecedor_id: forn, itens: [item(caneta, 1, 'pc')], solicitacao_setor_id: id };
    const antes = (await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n;
    const r = await Promise.all([1, 2, 3].map(() => request(app).post('/api/compras/pedidos').send(corpo)));
    assert.deepStrictEqual(r.map((x) => x.status).sort(), [201, 409, 409]);
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n, antes + 1);
    const vivo = r.find((x) => x.status === 201).body;
    assert.strictEqual((await naLista(id)).pedido_id, vivo.id);
    r.filter((x) => x.status === 409).forEach((x) => assert.strictEqual(x.body.error, `A solicitação #${id} já virou o pedido ${vivo.numero}. Para gerar outro, cancele esse pedido antes.`));
  });
  await test('(b4) so a aprovada gera pedido; id que nao existe ou "12abc" nao cria nada', async () => {
    const pendente = await solicitar([{ nome: 'Caneta azul', quantidade: 1 }], null);
    const rejeitada = await solicitar([{ nome: 'Caneta azul', quantidade: 1 }], 'rejeitar');
    const aprovada = await solicitar([{ nome: 'Caneta azul', quantidade: 1 }]);
    const antes = (await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n;
    const criar = (v, status, frase) => recusa('post', '/compras/pedidos', { fornecedor_id: forn, itens: [item(caneta, 1, 'pc')], solicitacao_setor_id: v }, status, frase);
    await criar(pendente, 409, `A solicitação #${pendente} está pendente. Só a solicitação aprovada gera pedido.`);
    await criar(rejeitada, 409, `A solicitação #${rejeitada} está rejeitada. Só a solicitação aprovada gera pedido.`);
    for (const v of [999999, `${aprovada}abc`, 0, -1, '', {}]) await criar(v, 404, 'Solicitação de compra não encontrada');
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM pedidos_compra')).n, antes);
    for (const url of ['999999', `${aprovada}abc`]) {
      await recusa('get', `/compras/solicitacoes-compra/${url}`, undefined, 404, 'Solicitação de compra não encontrada');
      await recusa('get', `/compras/solicitacoes-compra/${url}/para-pedido`, undefined, 404, 'Solicitação de compra não encontrada');
      await recusa('post', `/compras/solicitacoes-compra/${url}/decisao`, { acao: 'aprovar' }, 404, 'Solicitação de compra não encontrada');
    }
  });
  await test('(b5) a decisao vale uma vez: quem estava com a tela velha recebe a recusa e a trilha fica com uma decisao so', async () => {
    const id = await solicitar([{ nome: 'Caneta azul', quantidade: 1 }], null);
    await recusa('post', `/compras/solicitacoes-compra/${id}/decisao`, { acao: 'talvez' }, 400, 'Ação inválida');
    assert.strictEqual((await naLista(id)).status, 'pendente');
    await ped('post', `/compras/solicitacoes-compra/${id}/decisao`, { acao: 'aprovar' }, 200);
    await recusa('post', `/compras/solicitacoes-compra/${id}/decisao`, { acao: 'rejeitar', motivo: 'x' }, 409, `A solicitação #${id} já está aprovada. Atualize a tela.`);
    const s = await naLista(id);
    assert.deepStrictEqual([s.status, s.ultima_acao, s.decisor_nome], ['aprovada', 'aprovar', 'Compradora E375']);
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM solicitacoes_compra_decisoes WHERE solicitacao_id = ?', [id])).n, 1);
  });
  await test('[RN-379.06] quem fez a solicitacao nao a aprova (rejeitar a propria pode); outra pessoa do Compras aprova; o administrador aprova a propria', async () => {
    const COMPRADOR = { id: 3, nome: 'Comprador E379', role: 'usuario', email: 'k379@test.com' };
    await dbRun(db, "INSERT OR IGNORE INTO usuarios (id, nome, email, role) VALUES (3, 'Comprador E379', 'k379@test.com', 'usuario')");
    await dbRun(db, "INSERT INTO permissoes (usuario_id, modulo, acao, permissao) VALUES (3, 'compras', 'visualizar', 1)");
    const PROPRIA = 'Você fez esta solicitação e não pode aprová-la. Peça a outra pessoa do Compras.';
    setUser({ ...COMPRADOR });
    try {
      const { id } = await ped('post', '/solicitacoes-compra', { setor: 'Compras', itens: [{ nome: 'Toner', quantidade: 1 }] }, 200);
      await recusa('post', `/compras/solicitacoes-compra/${id}/decisao`, { acao: 'aprovar' }, 403, PROPRIA);
      assert.strictEqual((await naLista(id)).status, 'pendente');
      assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM solicitacoes_compra_decisoes WHERE solicitacao_id = ?', [id])).n, 0);
      const outra = (await ped('post', '/solicitacoes-compra', { setor: 'Compras', itens: [{ nome: 'Papel', quantidade: 1 }] }, 200)).id;
      await ped('post', `/compras/solicitacoes-compra/${outra}/decisao`, { acao: 'rejeitar', motivo: 'PEDI ERRADO' }, 200);
      assert.strictEqual((await naLista(outra)).status, 'rejeitada');
      // a de outra pessoa o comprador aprova
      await dbRun(db, "INSERT OR IGNORE INTO usuarios (id, nome, email, role) VALUES (4, 'Outra E379', 'o379@test.com', 'usuario')");
      setUser({ id: 4, nome: 'Outra E379', role: 'usuario', email: 'o379@test.com' });
      const doEngenheiro = (await ped('post', '/solicitacoes-compra', { setor: 'Engenharia', itens: [{ nome: 'Lapis', quantidade: 1 }] }, 200)).id;
      setUser({ ...COMPRADOR });
      await ped('post', `/compras/solicitacoes-compra/${doEngenheiro}/decisao`, { acao: 'aprovar' }, 200);
      setUser({ ...ADMIN });
      await ped('post', `/compras/solicitacoes-compra/${id}/decisao`, { acao: 'aprovar' }, 200);
      const daAdmin = (await ped('post', '/solicitacoes-compra', { setor: 'Compras', itens: [{ nome: 'Fita', quantidade: 1 }] }, 200)).id;
      await ped('post', `/compras/solicitacoes-compra/${daAdmin}/decisao`, { acao: 'aprovar' }, 200);
    } finally { setUser({ ...ADMIN }); }
  });
  await test('(b6) sem o modulo Compras: pede e ve as suas, mas nao ve a fila, nao decide e nao gera pedido', async () => {
    setUser({ id: 2, nome: 'Engenheiro E375', role: 'usuario', email: 'e375@test.com' });
    try {
      const { id } = await ped('post', '/solicitacoes-compra', { setor: 'Engenharia', itens: [{ nome: 'Clipe', quantidade: 1 }] }, 200);
      assert.deepStrictEqual((await ped('get', '/solicitacoes-compra/minhas', undefined, 200)).solicitacoes.map((s) => s.id), [id]);
      for (const [m, url, corpo] of [['get', ''], ['get', `/${id}`], ['get', `/${id}/para-pedido`], ['post', `/${id}/decisao`, { acao: 'aprovar' }]]) {
        await ped(m, `/compras/solicitacoes-compra${url}`, corpo, 403);
      }
      await ped('post', '/compras/pedidos', { fornecedor_id: forn, itens: [item(caneta, 1, 'pc')], solicitacao_setor_id: id }, 403);
    } finally { setUser({ ...ADMIN }); }
  });

  console.log('\n(c) aviso ao receber pedido que nao foi aprovado');
  const avisoDe = async (p) => (await ped('get', `/almoxarifado/recebimentos-aux/pedidos-compra/${p.id}`, undefined, 200)).aviso_aprovacao;
  await test('(c1) ninguem aprova pedidos: o pendente nao avisa. O cancelado avisa sempre', async () => {
    await dbRun(db, "UPDATE pedidos_compra SET status = 'pendente' WHERE status IN ('aprovado', 'rejeitado')");
    const p = await pedido([item(caneta, 1, 'pc')]);
    assert.strictEqual(await avisoDe(p), null);
    await ped('post', `/compras/pedidos/${p.id}/cancelar`, { motivo: 'desistiu' }, 200);
    assert.strictEqual(await avisoDe(p), aviso.AVISO_CANCELADO);
  });
  await test('(c2) com a aprovacao em uso: pendente e recusado avisam; aprovado e enviado, nao; o recebimento continua aceito', async () => {
    const [pendente, aprovado, recusado] = [await pedido([item(caneta, 2, 'pc')]), await pedido([item(caneta, 1, 'pc')]), await pedido([item(caneta, 1, 'pc')])];
    const status = (p, s) => ped('patch', `/compras/pedidos/${p.id}/status`, { status: s }, 200);
    await status(recusado, 'rejeitado');
    assert.strictEqual(await avisoDe(recusado), aviso.AVISO_RECUSADO);
    await status(recusado, 'pendente');
    await status(aprovado, 'aprovado');
    assert.strictEqual(await avisoDe(aprovado), null);
    assert.strictEqual(await avisoDe(pendente), aviso.AVISO_PENDENTE);
    await status(aprovado, 'enviado'); // nenhum pedido esta aprovado agora: a trilha ainda diz que a aprovacao e usada
    assert.strictEqual((await dbGet(db, "SELECT COUNT(*) n FROM pedidos_compra WHERE status IN ('aprovado', 'rejeitado')")).n, 0);
    assert.deepStrictEqual([await avisoDe(aprovado), await avisoDe(pendente)], [null, aviso.AVISO_PENDENTE]);
    await receber(pendente, [1]);
    assert.strictEqual((await daLista(pendente.id)).recebido.recebido, 1);
  });
  await test('(c3) a aprovacao usada ha mais de 90 dias nao conta', async () => {
    const p = await pedido([item(caneta, 1, 'pc')]);
    assert.strictEqual(await avisoDe(p), aviso.AVISO_PENDENTE);
    await dbRun(db, "UPDATE auditoria_log_almoxarifado SET created_at = datetime('now', '-91 days') WHERE entidade = 'pedido_compra'");
    assert.strictEqual(await avisoDe(p), null);
  });

  await test('(d) a cotacao traz o nome e o prazo do pedido de cotacao', async () => {
    const pc = await ped('post', '/compras/pedidos-cotacao', { nome: 'Chapas de dezembro', prazo: '2026-12-30' }, 201);
    const c = await ped('post', '/compras/cotacoes', { numero: 'COT-375', fornecedor_id: forn, pedido_cotacao_id: pc.id }, 201);
    const lida = await ped('get', `/compras/cotacoes/${c.id}`, undefined, 200);
    assert.deepStrictEqual([lida.pedido_cotacao_nome, lida.pedido_cotacao_prazo], [pc.nome, '2026-12-30']);
  });

  await test('(e) do comeco ao fim: solicitacao aprovada -> pedido -> recebido em duas entregas -> a lista fecha a conta', async () => {
    const id = await solicitar([{ nome: 'Caneta azul', quantidade: 10 }]);
    const [linha] = (await ped('get', `/compras/solicitacoes-compra/${id}/para-pedido`, undefined, 200)).itens;
    const p = await pedido([item(linha.material.id, linha.quantidade, 'pc')], { solicitacao_setor_id: id });
    await receber(p, [4]);
    assert.deepStrictEqual([(await daLista(p.id)).recebido.recebido, (await daLista(p.id)).recebido.pedido], [4, 10]);
    await receber(p, [6]);
    const fim = await daLista(p.id);
    assert.deepStrictEqual([fim.status, fim.recebido.completos, (await naLista(id)).pedido_status], ['recebido', 1, 'recebido']);
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
