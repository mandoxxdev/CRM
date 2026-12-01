/**
 * Etapa 303 (Compras) — o pedido de compra e a cotacao recusam fornecedor INATIVO novo; o que ja esta gravado continua.
 * RN-303.01 a RN-303.05 (plano `docs/superpowers/plans/2026-12-01-compras-etapa303-fornecedor-inativo-no-pedido-e-na-cotacao.md`).
 *
 * Ate a Etapa 303 `assertFornecedor` so conferia que o fornecedor existia (D5 da Etapa 40, declarado): o formulario do pedido e o
 * da cotacao ofereciam o inativo e o servidor gravava 201. O "Gerar pedido" da cotacao (Etapa 41) e o vinculo fornecedor x material
 * (Etapa 212) ja recusavam. A regra mora no SERVICO, entao o cenario (5) prova que as tres portas que chamam `criarPedido` (rota,
 * importacao e "Gerar pedido") a herdam.
 *
 * Executar: cd server && node tests/api/comprasFornecedorInativo.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}
const ADMIN = { id: 303, nome: 'Admin E303', role: 'admin', is_superadmin: 1, email: 'admin303@test.com' };

// As literais do plano, VERBATIM.
const INATIVO_PEDIDO = 'Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido';
const INATIVO_COTACAO = 'Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo na cotação';
const INATIVO_GERAR = 'Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido';

(async () => {
  const { app, db, close } = await createTestApp({ user: ADMIN });
  const novoForn = async (nome, status, cnpj = null) => (await dbRun(db,
    'INSERT INTO fornecedores (razao_social, status, cnpj) VALUES (?, ?, ?)', [nome, status, cnpj])).lastID;
  const fAtivo = await novoForn('FORN ATIVO E303', 'ativo');
  const fInativo = await novoForn('FORN INATIVO E303', 'inativo');
  const fLegado = await novoForn('FORN LEGADO E303', null);
  const mat = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
    VALUES ('MAT-E303', 'Parafuso E303', 'UN', 0, 1)`)).lastID;
  const itens = [{ material_id: mat, quantidade: 2, valor_unitario: 3 }];
  const conta = async (tabela) => (await dbGet(db, `SELECT COUNT(*) AS n FROM ${tabela}`)).n;
  const inativar = (id) => dbRun(db, "UPDATE fornecedores SET status = 'inativo' WHERE id = ?", [id]);
  let seq = 0; const num = () => `COT-E303-${String(++seq).padStart(3, '0')}`;

  await test('(1) RN-303.01 POST pedido: inativo -> 400 literal e nada gravado; ativo e legado (NULL) -> 201; inexistente -> nao encontrado', async () => {
    const antes = await conta('pedidos_compra');
    const r = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fInativo, itens });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body, { error: INATIVO_PEDIDO });
    assert.strictEqual(await conta('pedidos_compra'), antes, 'a recusa nao pode deixar cabecalho gravado');
    const a = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fAtivo, itens });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    const l = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fLegado, itens });
    assert.strictEqual(l.status, 201, `status NULL (legado) conta como ativo: ${JSON.stringify(l.body)}`);
    const x = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: 999999, itens });
    assert.strictEqual(x.status, 400);
    assert.deepStrictEqual(x.body, { error: 'Fornecedor não encontrado' }, 'precedencia: existe -> ativo');
  });

  await test('(2) RN-303.02 PUT pedido: o MESMO fornecedor que ficou inativo -> 200; trocar para inativo -> 400 e nada muda; trocar para ativo -> 200', async () => {
    const fVira = await novoForn('FORN VIRA INATIVO E303', 'ativo');
    const p = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fVira, itens, observacoes: 'antes' });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    await inativar(fVira);
    const mesmo = await request(app).put(`/api/compras/pedidos/${p.body.id}`).send({ fornecedor_id: fVira, itens, observacoes: 'depois' });
    assert.strictEqual(mesmo.status, 200, `pedido antigo de fornecedor que ficou inativo continua salvando: ${JSON.stringify(mesmo.body)}`);
    assert.strictEqual((await dbGet(db, 'SELECT observacoes FROM pedidos_compra WHERE id = ?', [p.body.id])).observacoes, 'depois');
    const p2 = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fAtivo, itens, observacoes: 'p2' });
    const troca = await request(app).put(`/api/compras/pedidos/${p2.body.id}`).send({ fornecedor_id: fInativo, itens, observacoes: 'trocou' });
    assert.strictEqual(troca.status, 400, JSON.stringify(troca.body));
    assert.deepStrictEqual(troca.body, { error: INATIVO_PEDIDO });
    const gravado = await dbGet(db, 'SELECT fornecedor_id, observacoes FROM pedidos_compra WHERE id = ?', [p2.body.id]);
    assert.deepStrictEqual(gravado, { fornecedor_id: fAtivo, observacoes: 'p2' }, 'a recusa nao pode gravar nada');
    const volta = await request(app).put(`/api/compras/pedidos/${p.body.id}`).send({ fornecedor_id: fAtivo, itens });
    assert.strictEqual(volta.status, 200, JSON.stringify(volta.body));
    // Saiu do inativo para o ativo: voltar ao inativo agora e TROCAR, nao manter — recusa.
    const deNovo = await request(app).put(`/api/compras/pedidos/${p.body.id}`).send({ fornecedor_id: fVira, itens });
    assert.strictEqual(deNovo.status, 400, JSON.stringify(deNovo.body));
    assert.deepStrictEqual(deNovo.body, { error: INATIVO_PEDIDO });
  });

  await test('(3) RN-303.03 cotacao: POST inativo -> 400 literal e nada gravado; PUT mesmo fornecedor que ficou inativo -> 200; trocar para inativo -> 400', async () => {
    const antes = await conta('cotacoes');
    const r = await request(app).post('/api/compras/cotacoes').send({ numero: num(), fornecedor_id: fInativo });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body, { error: INATIVO_COTACAO });
    assert.strictEqual(await conta('cotacoes'), antes);
    const leg = await request(app).post('/api/compras/cotacoes').send({ numero: num(), fornecedor_id: fLegado });
    assert.strictEqual(leg.status, 201, JSON.stringify(leg.body));
    const fVira = await novoForn('FORN COT VIRA E303', 'ativo');
    const n = num();
    const c = await request(app).post('/api/compras/cotacoes').send({ numero: n, fornecedor_id: fVira, observacoes: 'antes' });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    await inativar(fVira);
    const mesmo = await request(app).put(`/api/compras/cotacoes/${c.body.id}`).send({ numero: n, fornecedor_id: fVira, observacoes: 'depois' });
    assert.strictEqual(mesmo.status, 200, JSON.stringify(mesmo.body));
    assert.strictEqual(mesmo.body.observacoes, 'depois');
    const n2 = num();
    const c2 = await request(app).post('/api/compras/cotacoes').send({ numero: n2, fornecedor_id: fAtivo });
    const troca = await request(app).put(`/api/compras/cotacoes/${c2.body.id}`).send({ numero: n2, fornecedor_id: fInativo });
    assert.strictEqual(troca.status, 400, JSON.stringify(troca.body));
    assert.deepStrictEqual(troca.body, { error: INATIVO_COTACAO });
    assert.strictEqual((await dbGet(db, 'SELECT fornecedor_id FROM cotacoes WHERE id = ?', [c2.body.id])).fornecedor_id, fAtivo);
  });

  await test('(4) RN-303.04 "Gerar pedido" da cotacao de fornecedor que ficou inativo: a literal DELE continua a que sai', async () => {
    const fVira = await novoForn('FORN GERAR E303', 'ativo');
    const c = await request(app).post('/api/compras/cotacoes').send({ numero: num(), fornecedor_id: fVira, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    await inativar(fVira);
    const antes = await conta('pedidos_compra');
    const g = await request(app).post(`/api/compras/cotacoes/${c.body.id}/gerar-pedido`).send({});
    assert.strictEqual(g.status, 400, JSON.stringify(g.body));
    assert.deepStrictEqual(g.body, { error: INATIVO_GERAR });
    assert.strictEqual(await conta('pedidos_compra'), antes);
  });

  await test('(5) RN-303.05 importacao: o grupo do inativo vai para ignorados com a literal; o do ativo entra (integracao: a regra mora no servico)', async () => {
    const fImpAtivo = await novoForn('FORN IMP ATIVO E303', 'ativo', '11222333000144');
    const fImpInativo = await novoForn('FORN IMP INATIVO E303', 'inativo', '44555666000177');
    const r = await request(app).post('/api/compras/pedidos/importar').send({ linhas: [
      { pedido: 'OC-1', cnpj: '11.222.333/0001-44', codigo: 'MAT-E303', quantidade: 1 },
      { pedido: 'OC-2', cnpj: '44.555.666/0001-77', codigo: 'MAT-E303', quantidade: 2 },
      { pedido: 'OC-2', cnpj: '44.555.666/0001-77', codigo: 'MAT-E303', quantidade: 3 },
    ] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.pedidos.length, 1, JSON.stringify(r.body));
    const gravado = await dbGet(db, 'SELECT fornecedor_id FROM pedidos_compra WHERE id = ?', [r.body.pedidos[0].id]);
    assert.strictEqual(gravado.fornecedor_id, fImpAtivo);
    assert.deepStrictEqual(r.body.ignorados, [
      { linha: 2, motivo: INATIVO_PEDIDO },
      { linha: 3, motivo: INATIVO_PEDIDO },
    ]);
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_compra WHERE fornecedor_id = ?', [fImpInativo])).n, 0);
  });

  await test('(6) B98 importacao com dois cadastros do mesmo CNPJ (o antigo inativo, o novo ativo): o pedido vai para o ATIVO', async () => {
    // Fase 5: o legado com caixa e espaco ('Inativo ') — um ORDER BY status cru o poria na frente do 'ativo' (I < a).
    const velho = await novoForn('FORN DUP VELHO E303', 'Inativo ', '77888999000122');
    const novo = await novoForn('FORN DUP NOVO E303', 'ativo', '77.888.999/0001-22');
    assert.ok(velho < novo, 'controle: o inativo e o MAIS ANTIGO (o que o ORDER BY id escolhia)');
    const r = await request(app).post('/api/compras/pedidos/importar').send({ linhas: [
      { pedido: 'OC-DUP', cnpj: '77888999000122', codigo: 'MAT-E303', quantidade: 4 },
    ] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.ignorados, []);
    assert.strictEqual(r.body.pedidos.length, 1);
    const gravado = await dbGet(db, 'SELECT fornecedor_id FROM pedidos_compra WHERE id = ?', [r.body.pedidos[0].id]);
    assert.strictEqual(gravado.fornecedor_id, novo);
  });

  await test('(7) RN-303.01/04 status legado com caixa e espaco ("Inativo "): pedido recusa e o "Gerar pedido" sai com a literal DELE', async () => {
    const fVira = await novoForn('FORN CAIXA E303', 'ativo');
    const c = await request(app).post('/api/compras/cotacoes').send({ numero: num(), fornecedor_id: fVira, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    await dbRun(db, "UPDATE fornecedores SET status = 'Inativo ' WHERE id = ?", [fVira]);
    const p = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: fVira, itens });
    assert.strictEqual(p.status, 400, JSON.stringify(p.body));
    assert.deepStrictEqual(p.body, { error: INATIVO_PEDIDO });
    const g = await request(app).post(`/api/compras/cotacoes/${c.body.id}/gerar-pedido`).send({});
    assert.strictEqual(g.status, 400, JSON.stringify(g.body));
    assert.deepStrictEqual(g.body, { error: INATIVO_GERAR });
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou`);
  process.exit(failed ? 1 : 0);
})();
