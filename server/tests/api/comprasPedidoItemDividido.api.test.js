/**
 * Etapa 324 (item 17 da estimativa de 10/12/2026, 1a parte; B131) — um item do pedido de compra DIVIDIDO entre destinos (OS,
 * departamento, estoque geral). Plano: `docs/superpowers/plans/2026-12-10-compras-etapa324-item-dividido-entre-destinos.md`.
 *
 * Pelas rotas reais (`POST/PUT/GET/DELETE /api/compras/pedidos`, `/documento`, `/historico`, `/aux/setores`):
 * - (324a) o exemplo do cliente: 100 kg a R$ 20 -> OS 1897 40 (R$ 800), OS 1898 30 (R$ 600), Estoque geral 30 (R$ 600);
 * - (324b) a soma diferente da quantidade -> 400 com a literal, nada gravado;
 * - (324c) OS encerrada ou inexistente -> 400; a OS do cabecalho passa mesmo encerrada;
 * - (324d) departamento da lista passa; fora dela -> 400; `GET /aux/setores` devolve a lista;
 * - (324e) as outras recusas (estoque 2x, destino repetido, quantidade 0, tipo, OS faltando, OS do item junto);
 * - (324f) `PUT` substitui os destinos; `PUT` sem destinos desfaz a divisao (nenhuma linha sobra);
 * - (324g) no `PUT`, a OS que ja estava num destino deste pedido passa mesmo encerrada depois; OS encerrada nova nao;
 * - (324h) item sem destinos = como antes (a OS do item, `destinos: []`);
 * - (324i) o documento do fornecedor continua com UMA linha, sem os destinos;
 * - (324j) com a FK ligada (producao), o `PUT` e o excluir apagam os destinos antes das linhas;
 * - (324k) o historico da edicao cita a mudanca dos destinos.
 *
 * Executar: cd server && node tests/api/comprasPedidoItemDividido.api.test.js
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

const ADMIN = { id: 3241, nome: 'Admin E324', role: 'admin', is_superadmin: 1, email: 'e324@test.com' };
const textoDoHtml = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

(async () => {
  const { app, db, close } = await createTestApp({ user: { ...ADMIN } });

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-10')`);
  const os = async (numero, status = 'em_andamento') => (await dbRun(db,
    'INSERT INTO ordens_servico (numero_os, status) VALUES (?, ?)', [numero, status])).lastID;
  const os1897 = await os('1897');
  const os1898 = await os('1898');
  const os1899 = await os('1899', 'concluida');
  const os1900 = await os('1900', 'concluida');

  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('FORNECEDOR E324','32432432000124','ativo')")).lastID;
  const chapa = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, ativo, quantidade_atual, custo_unitario)
    VALUES ('E324-CHAPA','Chapa E324','KG',1,0,0)`)).lastID;
  const paraf = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, ativo, quantidade_atual, custo_unitario)
    VALUES ('E324-PARAF','Parafuso E324','PC',1,0,0)`)).lastID;

  const exemplo = () => [
    { tipo: 'os', os_id: os1897, quantidade: 40 },
    { tipo: 'os', os_id: os1898, quantidade: 30 },
    { tipo: 'estoque', quantidade: 30 },
  ];
  const itemChapa = (destinos, extra = {}) => ({ material_id: chapa, quantidade: 100, valor_unitario: 20, destinos, ...extra });
  const payload = (itens, extra = {}) => ({ fornecedor_id: forn, itens, ...extra });
  const contar = async () => ({
    p: (await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_compra')).n,
    i: (await dbGet(db, 'SELECT COUNT(*) AS n FROM itens_pedido_compra')).n,
    d: (await dbGet(db, 'SELECT COUNT(*) AS n FROM itens_pedido_compra_destinos')).n,
  });
  const resumo = (destinos) => destinos.map((d) => `${d.tipo}|${d.os_numero || ''}|${d.setor || ''}|${d.quantidade}|${d.custo}`);
  const recusa = async (itens, literal, extra = {}) => {
    const antes = await contar();
    const r = await request(app).post('/api/compras/pedidos').send(payload(itens, extra));
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, literal);
    assert.deepStrictEqual(await contar(), antes, 'gravou alguma coisa');
  };

  console.log('\n═══ Etapa 324 — item do pedido dividido entre destinos ═══\n');

  let pid;
  await test('(324a) [RN-324.01/04] o exemplo do cliente: 3 destinos gravados, com o custo de cada parte; GET devolve igual', async () => {
    const r = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(exemplo())]));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    pid = r.body.id;
    const esperado = ['os|1897||40|800', 'os|1898||30|600', 'estoque|||30|600'];
    assert.deepStrictEqual(resumo(r.body.itens[0].destinos), esperado);
    const g = await request(app).get(`/api/compras/pedidos/${pid}`);
    assert.deepStrictEqual(resumo(g.body.itens[0].destinos), esperado);
    assert.deepStrictEqual(g.body.itens[0].destinos.map((d) => d.os_id), [os1897, os1898, null]);
    assert.strictEqual(g.body.totais.total_produtos, 2000);
    assert.strictEqual(g.body.itens.length, 1, 'o item continua um so');
    const linhas = await dbAll(db, `SELECT d.tipo, d.os_id, d.os_numero, d.quantidade, d.ordem FROM itens_pedido_compra_destinos d
      JOIN itens_pedido_compra i ON i.id = d.item_id WHERE i.pedido_id = ? ORDER BY d.ordem`, [pid]);
    assert.deepStrictEqual(linhas.map((l) => `${l.ordem}:${l.tipo}:${l.os_id || ''}:${l.os_numero || ''}:${l.quantidade}`),
      [`1:os:${os1897}:1897:40`, `2:os:${os1898}:1898:30`, '3:estoque:::30']);
  });

  await test('(324b) [RN-324.02] a soma dos destinos diferente da quantidade do item -> 400 com a literal, nada gravado', async () => {
    const d = exemplo(); d[2].quantidade = 20;
    await recusa([itemChapa(d)],
      'Os destinos do item E324-CHAPA somam 90 e o item tem 100: a soma dos destinos deve ser igual à quantidade do item.');
    const mais = exemplo(); mais[2].quantidade = 30.5;
    await recusa([itemChapa(mais)],
      'Os destinos do item E324-CHAPA somam 100,5 e o item tem 100: a soma dos destinos deve ser igual à quantidade do item.');
  });

  await test('(324c) [RN-324.02] OS encerrada ou inexistente -> 400; a OS do cabecalho passa mesmo encerrada', async () => {
    await recusa([itemChapa([{ tipo: 'os', os_id: os1899, quantidade: 100 }])],
      'OS do destino não cadastrada ou encerrada: 1899. Escolha uma OS da lista.');
    await recusa([itemChapa([{ tipo: 'os', os_id: 999999, quantidade: 100 }])],
      'OS do destino não cadastrada ou encerrada: #999999. Escolha uma OS da lista.');
    // A OS do cabecalho encerrada nao entra pelo POST (Etapa 171) — o caminho e o PUT de um pedido que ja a tem.
    const base = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(undefined)], { os_id: os1897 }));
    assert.strictEqual(base.status, 201, JSON.stringify(base.body));
    await dbRun(db, "UPDATE pedidos_compra SET os_id = ? WHERE id = ?", [os1899, base.body.id]);
    const r = await request(app).put(`/api/compras/pedidos/${base.body.id}`).send(payload([itemChapa([
      { tipo: 'os', os_id: os1899, quantidade: 60 }, { tipo: 'estoque', quantidade: 40 }])], { os_id: os1899 }));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(resumo(r.body.itens[0].destinos), ['os|1899||60|1200', 'estoque|||40|800']);
  });

  await test('(324d) [RN-324.02] departamento da lista passa; fora dela -> 400; GET /aux/setores devolve a lista', async () => {
    const s = await request(app).get('/api/compras/aux/setores');
    assert.strictEqual(s.status, 200, JSON.stringify(s.body));
    assert.ok(s.body.some((x) => x.nome === 'Engenharia'), JSON.stringify(s.body));
    assert.deepStrictEqual(Object.keys(s.body[0]).sort(), ['id', 'nome']);
    const r = await request(app).post('/api/compras/pedidos').send(payload([itemChapa([
      { tipo: 'setor', setor: ' Engenharia ', quantidade: 25 }, { tipo: 'os', os_id: os1897, quantidade: 75 }])]));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(resumo(r.body.itens[0].destinos), ['setor||Engenharia|25|500', 'os|1897||75|1500']);
    await recusa([itemChapa([{ tipo: 'setor', setor: 'Marte', quantidade: 100 }])],
      'Departamento não cadastrado: Marte. Escolha um da lista.');
  });

  await test('(324e) [RN-324.02] estoque 2x, destino repetido, quantidade 0, tipo invalido, OS faltando, OS do item junto -> 400', async () => {
    await recusa([itemChapa([{ tipo: 'estoque', quantidade: 50 }, { tipo: 'estoque', quantidade: 50 }])],
      'O estoque geral só pode aparecer uma vez nos destinos do item.');
    await recusa([itemChapa([{ tipo: 'os', os_id: os1897, quantidade: 50 }, { tipo: 'os', os_id: os1897, quantidade: 50 }])],
      'Destino repetido no item: OS 1897. Junte as quantidades numa linha só.');
    await recusa([itemChapa([{ tipo: 'os', os_id: os1897, quantidade: 0 }, { tipo: 'estoque', quantidade: 100 }])],
      'A quantidade de cada destino deve ser maior que zero.');
    await recusa([itemChapa([{ tipo: 'filial', quantidade: 100 }])],
      'Destino do item inválido: escolha OS, departamento ou estoque geral.');
    await recusa([itemChapa([{ tipo: 'os', quantidade: 100 }])], 'Escolha a OS do destino.');
    await recusa([itemChapa([{ tipo: 'setor', setor: '  ', quantidade: 100 }])], 'Escolha o departamento do destino.');
    await recusa([itemChapa(exemplo(), { os_texto: '1897' })],
      'Item dividido entre destinos não leva a OS do item: a OS vai em cada destino.');
    await recusa([itemChapa('40 kg na OS')], 'Destinos do item inválidos.');
  });

  await test('(324f) [RN-324.03] PUT substitui os destinos; PUT sem destinos desfaz a divisao (nenhuma linha sobra)', async () => {
    const r = await request(app).put(`/api/compras/pedidos/${pid}`).send(payload([itemChapa([
      { tipo: 'os', os_id: os1897, quantidade: 50 }, { tipo: 'estoque', quantidade: 50 }])]));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(resumo(r.body.itens[0].destinos), ['os|1897||50|1000', 'estoque|||50|1000']);
    const doPedido = async () => (await dbGet(db, `SELECT COUNT(*) AS n FROM itens_pedido_compra_destinos
      WHERE item_id NOT IN (SELECT id FROM itens_pedido_compra)`)).n;
    assert.strictEqual(await doPedido(), 0, 'sobrou destino de linha apagada');
    const sem = await request(app).put(`/api/compras/pedidos/${pid}`).send(payload([itemChapa(undefined)]));
    assert.strictEqual(sem.status, 200, JSON.stringify(sem.body));
    assert.deepStrictEqual(sem.body.itens[0].destinos, []);
    assert.strictEqual((await dbGet(db, `SELECT COUNT(*) AS n FROM itens_pedido_compra_destinos d
      JOIN itens_pedido_compra i ON i.id = d.item_id WHERE i.pedido_id = ?`, [pid])).n, 0);
    assert.strictEqual(await doPedido(), 0);
  });

  await test('(324g) [RN-324.02] no PUT, OS ja gravada num destino passa mesmo encerrada depois; OS encerrada nova nao', async () => {
    const osViva = await os('E324-VIVA');
    const c = await request(app).post('/api/compras/pedidos').send(payload([itemChapa([
      { tipo: 'os', os_id: osViva, quantidade: 70 }, { tipo: 'estoque', quantidade: 30 }])]));
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    await dbRun(db, "UPDATE ordens_servico SET status = 'encerrada' WHERE id = ?", [osViva]);
    const r = await request(app).put(`/api/compras/pedidos/${c.body.id}`).send(payload([itemChapa([
      { tipo: 'os', os_id: osViva, quantidade: 60 }, { tipo: 'estoque', quantidade: 40 }])]));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const n = await request(app).put(`/api/compras/pedidos/${c.body.id}`).send(payload([itemChapa([
      { tipo: 'os', os_id: os1900, quantidade: 60 }, { tipo: 'estoque', quantidade: 40 }])]));
    assert.strictEqual(n.status, 400, JSON.stringify(n.body));
    assert.strictEqual(n.body.error, 'OS do destino não cadastrada ou encerrada: 1900. Escolha uma OS da lista.');
    const g = await request(app).get(`/api/compras/pedidos/${c.body.id}`);
    assert.deepStrictEqual(resumo(g.body.itens[0].destinos), ['os|E324-VIVA||60|1200', 'estoque|||40|800'], 'o 400 mexeu');
  });

  await test('(324h) [RN-324.01] item sem destinos = como antes: a OS do item continua, destinos []', async () => {
    const r = await request(app).post('/api/compras/pedidos').send(payload([
      { material_id: paraf, quantidade: 10, valor_unitario: 2, os_texto: '1898' },
      itemChapa([]),
    ]));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.itens[0].os_texto, '1898');
    assert.deepStrictEqual(r.body.itens.map((i) => i.destinos), [[], []]);
  });

  await test('(324i) [RN-324.06] o documento do fornecedor continua com UMA linha para o item dividido, sem os destinos', async () => {
    const c = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(exemplo())]));
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const d = await request(app).get(`/api/compras/pedidos/${c.body.id}/documento`);
    assert.strictEqual(d.status, 200);
    const tbody = (d.text.match(/<table class="itens">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/) || ['', ''])[1];
    assert.ok(tbody.includes('E324'), 'premissa: achou a tabela de itens');
    assert.strictEqual((tbody.match(/<tr/g) || []).length, 1, 'o item virou mais de uma linha no documento');
    const t = textoDoHtml(d.text);
    for (const proibido of ['1897', '1898', 'Estoque geral', 'destino']) assert.ok(!t.includes(proibido), `documento mostra ${proibido}`);
  });

  await test('(324j) com a FK LIGADA (como em producao): PUT e excluir apagam os destinos antes das linhas', async () => {
    const c = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(exemplo())]));
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const antes = (await contar()).d;
    await dbRun(db, 'PRAGMA foreign_keys = ON');
    let r;
    try {
      const p = await request(app).put(`/api/compras/pedidos/${c.body.id}`).send(payload([itemChapa(exemplo())]));
      assert.strictEqual(p.status, 200, JSON.stringify(p.body));
      r = await request(app).delete(`/api/compras/pedidos/${c.body.id}`);
    } finally {
      await dbRun(db, 'PRAGMA foreign_keys = OFF');
    }
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual((await contar()).d, antes - 3);
    // E com a FK DESLIGADA (o harness, ou uma conexao sem o PRAGMA): sem o ON DELETE CASCADE, so o servico apaga os destinos.
    const c2 = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(exemplo())]));
    assert.strictEqual(c2.status, 201, JSON.stringify(c2.body));
    assert.strictEqual((await request(app).delete(`/api/compras/pedidos/${c2.body.id}`)).status, 200);
    assert.strictEqual((await contar()).d, antes - 3, 'sobrou destino do pedido excluido com a FK desligada');
    assert.strictEqual((await dbGet(db, `SELECT COUNT(*) AS n FROM itens_pedido_compra_destinos
      WHERE item_id NOT IN (SELECT id FROM itens_pedido_compra)`)).n, 0);
  });

  await test('(324k) [RN-324.05] o historico da edicao cita a mudanca dos destinos', async () => {
    const c = await request(app).post('/api/compras/pedidos').send(payload([itemChapa(exemplo())]));
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const r = await request(app).put(`/api/compras/pedidos/${c.body.id}`).send(payload([itemChapa([
      { tipo: 'os', os_id: os1897, quantidade: 70 }, { tipo: 'estoque', quantidade: 30 }])]));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const h = await request(app).get(`/api/compras/pedidos/${c.body.id}/historico`);
    assert.strictEqual(h.status, 200);
    const edicao = h.body.find((l) => l.acao === 'EDICAO');
    assert.ok(edicao, JSON.stringify(h.body));
    const m = edicao.mudancas.find((x) => /destinos/.test(x.campo));
    assert.ok(m, JSON.stringify(edicao.mudancas));
    assert.strictEqual(m.campo, 'Item E324-CHAPA — destinos');
    assert.strictEqual(m.de, 'OS 1897: 40; OS 1898: 30; Estoque geral: 30');
    assert.strictEqual(m.para, 'OS 1897: 70; Estoque geral: 30');
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
