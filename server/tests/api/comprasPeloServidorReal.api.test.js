/**
 * Compras 1 (Etapa 375), pelo `index.js` de verdade (pasta vazia): o numero da OS sugerido ao comprador, a recusa do numero repetido e a
 * ligacao da solicitacao com o pedido num banco que acabou de nascer. As regras estao em comprasRecebidoSolicitacaoAviso.api.test.js.
 *
 * Executar: cd server && node tests/api/comprasPeloServidorReal.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const pessoa = async (k, modulo) => {
  const email = `${k}@t.com`;
  const id = (await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: k, email, senha: 'Senha!12', role: 'usuario' } })).body.id;
  await S.run("INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, ?, 'visualizar', 1)", [id, modulo]);
  return (await S.entrar(email, 'Senha!12')).body.token;
};
const proximo = (token) => S.pedir('GET', '/api/operacional/ordens-servico/proximo-numero', { token });
const criarOs = (token, numero_os) => S.pedir('POST', '/api/operacional/ordens-servico', { token, body: { numero_os, tipo_os: 'fabricacao', data_abertura: '2026-12-21' } });
let compras;

test('(a) o proximo numero e de quem cria a OS: Compras, Operacional e Comercial; os outros, 403. A lista de OS continua fechada ao Compras', async () => {
  compras = await pessoa('cmp', 'compras');
  for (const token of [compras, await pessoa('ope', 'operacional'), await pessoa('com', 'comercial')]) {
    const r = await proximo(token);
    assert.deepStrictEqual([r.status, r.body], [200, { proximo_numero: 'OS-001' }]);
  }
  assert.strictEqual((await proximo(await pessoa('alm', 'almoxarifado'))).status, 403);
  assert.strictEqual((await proximo()).status, 401);
  assert.strictEqual((await S.pedir('GET', '/api/operacional/ordens-servico', { token: compras })).status, 403);
});

test('(b) o repetido e recusado com o proximo livre, com outra caixa e com espacos; a sugestao pula os que ja existem', async () => {
  assert.strictEqual((await criarOs(compras, 'OS-007')).status, 200);
  assert.strictEqual((await proximo(compras)).body.proximo_numero, 'OS-008');
  assert.strictEqual((await criarOs(compras, 'OS-009')).status, 200);
  assert.strictEqual((await criarOs(compras, 'OS-008')).status, 200); // a ultima e a 008 e a 009 ja existe
  assert.strictEqual((await proximo(compras)).body.proximo_numero, 'OS-010');
  for (const [numero, dito] of [['OS-008', 'OS-008'], ['os-008', 'os-008'], [' OS-008 ', 'OS-008']]) {
    const r = await criarOs(compras, numero);
    assert.deepStrictEqual([r.status, r.body], [400, { error: `Já existe uma OS com o número ${dito}. O próximo número livre é OS-010.`, proximo_numero: 'OS-010' }]);
  }
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM ordens_servico")).n, 3);
});

test('(c) dois compradores salvam o mesmo numero ao mesmo tempo: um fica com ele, o outro recebe a frase', async () => {
  const r = await Promise.all([1, 2, 3, 4].map(() => criarOs(compras, 'OS-010')));
  assert.deepStrictEqual(r.map((x) => x.status).sort(), [200, 400, 400, 400]);
  r.filter((x) => x.status === 400).forEach((x) => assert.match(x.body.error, /^Já existe uma OS com o número OS-010\. O próximo número livre é OS-01[01]\.$/));
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM ordens_servico WHERE numero_os = 'OS-010'")).n, 1);
});

// Etapa 385 (RN-385.04, L4): a conferencia do repetido sem caixa e sem espacos vai no proprio INSERT — antes era uma leitura separada, e o
// UNIQUE da coluna conta a caixa: "OS-020" e "os-020" ao mesmo tempo passavam os dois
test('(c2) o mesmo numero com caixas e espacos diferentes, ao mesmo tempo: so um fica', async () => {
  for (let rodada = 0; rodada < 3; rodada += 1) {
    const n = 20 + rodada;
    const formas = [`OS-0${n}`, `os-0${n}`, ` OS-0${n} `, `Os-0${n}`];
    const r = await Promise.all(formas.map((numero) => criarOs(compras, numero)));
    assert.deepStrictEqual(r.map((x) => x.status).sort(), [200, 400, 400, 400], JSON.stringify(r.map((x) => x.body)));
    r.filter((x) => x.status === 400).forEach((x) => assert.match(x.body.error, /^Já existe uma OS com o número .*\. O próximo número livre é OS-\d+\.$/));
    assert.strictEqual((await S.get('SELECT COUNT(*) n FROM ordens_servico WHERE UPPER(TRIM(numero_os)) = ?', [`OS-0${n}`])).n, 1);
  }
});

test('(d) banco novo: a solicitacao aprovada vira pedido e a lista de pedidos traz o recebido', async () => {
  const forn = (await S.run("INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('F375', '55666777000376', 'ativo')")).lastID;
  const mat = (await S.run("INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES ('M375R', 'CANETA', 'UN', 0, 1)")).lastID;
  // Etapa 379 (RN-379.06): quem pede nao aprova — a solicitacao e de outra pessoa; a do proprio comprador e recusada
  const setor = await pessoa('eng379', 'engenharia');
  const propria = (await S.pedir('POST', '/api/solicitacoes-compra', { token: compras, body: { setor: 'Compras', itens: [{ nome: 'Toner', quantidade: 1 }] } })).body.id;
  assert.deepStrictEqual(await S.pedir('POST', `/api/compras/solicitacoes-compra/${propria}/decisao`, { token: compras, body: { acao: 'aprovar' } }).then((r) => [r.status, r.body.error]),
    [403, 'Você fez esta solicitação e não pode aprová-la. Peça a outra pessoa do Compras.']);
  const { id } = (await S.pedir('POST', '/api/solicitacoes-compra', { token: setor, body: { setor: 'Engenharia', itens: [{ nome: 'Caneta', quantidade: 3 }] } })).body;
  assert.strictEqual((await S.pedir('POST', `/api/compras/solicitacoes-compra/${id}/decisao`, { token: compras, body: { acao: 'aprovar' } })).status, 200);
  const dados = await S.pedir('GET', `/api/compras/solicitacoes-compra/${id}/para-pedido`, { token: compras });
  assert.strictEqual(dados.body.itens[0].material.id, mat);
  const corpo = { fornecedor_id: forn, solicitacao_setor_id: id, itens: [{ material_id: mat, quantidade: 3, valor_unitario: 1, unidade_compra: 'pc', peso_total: 1 }] };
  const p = await S.pedir('POST', '/api/compras/pedidos', { token: compras, body: corpo });
  assert.strictEqual(p.status, 201, JSON.stringify(p.body));
  assert.strictEqual((await S.pedir('POST', '/api/compras/pedidos', { token: compras, body: corpo })).status, 409);
  const [naLista] = (await S.pedir('GET', '/api/compras/pedidos', { token: compras })).body;
  assert.deepStrictEqual(naLista.recebido, { itens: 1, completos: 0, em_parte: 0, pedido: 3, recebido: 0, unidade: 'pç' });
  assert.strictEqual((await S.pedir('DELETE', `/api/compras/pedidos/${p.body.id}`, { token: compras })).status, 200);
  assert.strictEqual((await S.pedir('GET', `/api/compras/solicitacoes-compra/${id}`, { token: compras })).body.solicitacao.pode_gerar_pedido, 1);
});

(async () => {
  S = await subirIndex();
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  assert.doesNotMatch(S.log(), /Erro ao adicionar pedido_id/);
  await S.parar();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
