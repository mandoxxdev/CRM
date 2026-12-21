/**
 * Compras (Etapa 378; B1846, B1847, B1878): o filtro "Falta receber" da lista de pedidos de compra — `?falta_receber=1`.
 * Fica o pedido com algum item ainda nao completo (`recebido.completos < recebido.itens`, a regua da Etapa 375) e que nao foi cancelado
 * nem rejeitado. Mesmo lugar do "Só atrasados" (`?atrasados=1`): o servidor filtra depois de montar a linha, e os dois se somam.
 * As quantidades recebidas sao gravadas direto na linha do item: o caminho real do recebimento ate elas e o de
 * comprasRecebidoSolicitacaoAviso.api.test.js (a); aqui o que se mede e o filtro.
 *
 * Executar: cd server && node tests/api/comprasPedidoFaltaReceber.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun } = require('../../services/almoxarifado/db');
const { faltaReceber } = require('../../services/compras/recebidoDoPedido');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
const ADMIN = { id: 1, nome: 'Compradora E378', role: 'admin', is_superadmin: 1, email: 'c378@test.com' };

(async () => {
  const { app, db, close } = await createTestApp({ user: { ...ADMIN } });

  const ped = async (m, url, corpo, status) => {
    const r = request(app)[m](`/api${url}`);
    const x = await (corpo === undefined ? r : r.send(corpo));
    if (status) assert.strictEqual(x.status, status, `${m} ${url}: ${x.status} ${JSON.stringify(x.body)}`);
    return x.body;
  };
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('FORNECEDOR E378', '55666777000378', 'ativo')")).lastID;
  let seq = 0;
  const material = async () => {
    seq += 1;
    return (await dbRun(db, 'INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo) VALUES (?, ?, ?, 0, 1)',
      [`M378-${seq}`, `Material E378 ${seq}`, 'PC'])).lastID;
  };
  /** Pedido com um item por quantidade; `recebidas` grava o que ja chegou de cada linha; `status` e `previsao` gravados direto. */
  async function pedido(quantidades, recebidas, { status = 'aprovado', previsao = null } = {}) {
    const itens = [];
    for (const q of quantidades) itens.push({ material_id: await material(), quantidade: q, valor_unitario: 2 });
    const p = await ped('post', '/compras/pedidos', { fornecedor_id: forn, itens }, 201);
    const linhas = await new Promise((ok, erro) => db.all('SELECT id FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.id], (e, r) => (e ? erro(e) : ok(r))));
    for (let i = 0; i < linhas.length; i += 1) await dbRun(db, 'UPDATE itens_pedido_compra SET quantidade_recebida = ? WHERE id = ?', [recebidas[i], linhas[i].id]);
    await dbRun(db, 'UPDATE pedidos_compra SET status = ?, previsao_entrega = ? WHERE id = ?', [status, previsao, p.id]);
    return p.id;
  }
  const ids = async (params) => (await ped('get', `/compras/pedidos${params}`, undefined, 200)).map((p) => p.id);
  const so = (lista, meus) => lista.filter((id) => meus.includes(id)).sort((a, b) => a - b);

  const nada = await pedido([10], [0]);                                   // 0 de 10: falta
  const emParte = await pedido([10, 5], [4, 5]);                          // 1 de 2 itens completos: falta
  const completo = await pedido([10, 5], [10, 5]);                        // tudo chegou: nao falta
  const aMais = await pedido([10], [12]);                                 // chegou a mais: completo, nao falta
  const cancelado = await pedido([10], [0], { status: 'cancelado' });     // falta, mas cancelado: fora
  const rejeitado = await pedido([10], [3], { status: 'rejeitado' });     // falta, mas rejeitado: fora
  const pendente = await pedido([10], [0], { status: 'pendente' });       // falta e ainda nao aprovado: dentro
  const atrasadoFalta = await pedido([10], [2], { previsao: '2020-01-10' });
  const atrasadoCompleto = await pedido([10], [10], { previsao: '2020-01-10' }); // atrasado pela previsao, mas tudo chegou
  const meus = [nada, emParte, completo, aMais, cancelado, rejeitado, pendente, atrasadoFalta, atrasadoCompleto];

  console.log('\n(378) Falta receber na lista de pedidos');
  await test('(1) ?falta_receber=1 deixa so quem tem item nao completo e nao foi cancelado nem rejeitado', async () => {
    assert.deepStrictEqual(so(await ids('?falta_receber=1'), meus), [nada, emParte, pendente, atrasadoFalta].sort((a, b) => a - b));
  });
  await test('(2) sem a chave, ou com outro valor que nao "1", a lista vem inteira (como o atrasados)', async () => {
    const todos = [...meus].sort((a, b) => a - b);
    assert.deepStrictEqual(so(await ids(''), meus), todos);
    assert.deepStrictEqual(so(await ids('?falta_receber=0'), meus), todos);
    assert.deepStrictEqual(so(await ids('?falta_receber=true'), meus), todos);
  });
  await test('(3) soma com o Só atrasados (que olha a previsao): os dois juntos deixam so o atrasado que ainda falta', async () => {
    const atrasados = so(await ids('?atrasados=1'), meus);
    assert.ok(atrasados.includes(atrasadoFalta), `o atrasado com falta esta no Só atrasados: ${atrasados}`);
    assert.ok(atrasados.includes(atrasadoCompleto), 'o Só atrasados olha a previsao, nao o que chegou: o completo atrasado esta nele');
    assert.ok(!atrasados.includes(nada), 'sem previsao nao e atrasado');
    assert.deepStrictEqual(so(await ids('?atrasados=1&falta_receber=1'), meus), [atrasadoFalta]);
  });
  await test('(4) soma com o status e a busca: aprovado + falta nao traz o pendente', async () => {
    const r = so(await ids('?status=aprovado&falta_receber=1'), meus);
    assert.deepStrictEqual(r, [nada, emParte, atrasadoFalta].sort((a, b) => a - b));
  });
  await test('(5) a regra: sem resumo ou sem item com material nao "falta receber"; cancelado e rejeitado nunca', () => {
    const r = (itens, completos) => ({ itens, completos, em_parte: 0, pedido: 0, recebido: 0, unidade: '' });
    assert.deepStrictEqual([
      faltaReceber({ status: 'aprovado', recebido: r(2, 1) }),
      faltaReceber({ status: 'enviado', recebido: r(1, 0) }),
      faltaReceber({ status: 'recebido', recebido: r(1, 0) }),
      faltaReceber({ status: 'aprovado', recebido: r(2, 2) }),
      faltaReceber({ status: 'aprovado', recebido: r(0, 0) }),
      faltaReceber({ status: 'aprovado' }),
      faltaReceber({ status: 'cancelado', recebido: r(1, 0) }),
      faltaReceber({ status: 'rejeitado', recebido: r(1, 0) }),
    ], [true, true, true, false, false, false, false, false]);
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
