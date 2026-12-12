/**
 * Etapa 331 (RN-PC.20; item 3 da estimativa de 12/12/2026) — Compras -> Departamentos: cadastrar, renomear, desativar e reativar os
 * departamentos (`setores_requisicao_almoxarifado`). Plano: `docs/superpowers/plans/2026-12-12-compras-etapa331-departamentos.md`.
 *
 * Pelas rotas reais, com a porta do cadastro do Compras (`portaCompras.leitura` / `portaCompras.cadastro`):
 * - (331a) RN-331.01 a lista traz todos, com origem e uso;
 * - (331b) RN-331.02 cadastrar: nome aparado, vazio, longo, repetido sem caixa/acento (ativo e desativado);
 * - (331c) RN-331.03 renomear: so o do Compras nao usado; ligado a modulo, do sistema, usado, inexistente;
 * - (331d) RN-331.04 desativar/reativar: o ligado a modulo nao; o de fabrica e o do Compras sim; corpo invalido; idempotente;
 * - (331e) RN-331.07 quem nao administra o Compras -> 403, nada gravado; auditoria grava a pessoa;
 * - (331f) RN-331.06 o boot (`ensureSetoresRequisicao`) nao mexe no do Compras nem reativa o do sistema desativado;
 * - (331g) RN-331.05 integracao: extra vira destino de item -> renomear recusa (usado) -> desativar some das listas -> editar o pedido
 *   com o destino gravado continua 200 -> reativar volta;
 * - (331h) RN-331.03 o uso pela requisicao (departamento e setor) tambem trava o renomear;
 * - (331i) duas gravacoes simultaneas com o mesmo nome sem caixa: so uma passa.
 *
 * Executar: cd server && node tests/api/comprasDepartamentos.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { ensureSetoresRequisicao, SETORES_MODULO_SEED } = require('../../services/almoxarifado/sectorMaterialService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const LITERAL_403 = 'Sem permissão para esta operação';
const MSG = {
  vazio: 'Informe o nome do departamento.',
  longo: 'O nome do departamento pode ter no máximo 60 caracteres.',
  repetido: 'Já existe um departamento com esse nome.',
  repetidoDesativado: 'Já existe um departamento desativado com esse nome — reative-o na lista.',
  naoEncontrado: 'Departamento não encontrado.',
  modulo: 'Este departamento é ligado a um módulo do sistema e não pode ser renomeado nem desativado.',
  sistema: 'Este departamento vem do sistema e não pode ser renomeado.',
  usado: 'Este departamento já foi usado em requisições ou pedidos de compra e não pode ser renomeado. Desative-o e cadastre um novo '
    + 'com o nome certo.',
  ativoInvalido: 'Informe se o departamento fica ativo (true ou false).',
};
const SUPER = { id: 1, nome: 'Super', role: 'usuario', is_superadmin: 1, email: 'super@test.com' };
const ADMIN_COMPRAS = { id: 3311, nome: 'Chefe de Compras', role: 'usuario', admin_modulos: ['compras'], email: 'chefe331@test.com' };
const COMPRADOR = { id: 3312, nome: 'Comprador', role: 'usuario', perfil_almoxarifado: 'COMPRAS', email: 'comp331@test.com' };
const ALMOXARIFE = { id: 3313, nome: 'Almoxarife', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'alm331@test.com' };
const BASE = '/api/compras/departamentos';

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: SUPER });
  const as = async (u, fn) => { setUser(u); return fn(); };
  const lista = async () => (await as(ADMIN_COMPRAS, () => request(app).get(BASE))).body;
  const porNome = async (nome) => (await lista()).find((d) => d.nome === nome);
  const contar = async () => (await dbGet(db, 'SELECT COUNT(*) AS n FROM setores_requisicao_almoxarifado')).n;
  const recusa = async (fn, status, literal) => {
    const antes = await dbAll(db, 'SELECT * FROM setores_requisicao_almoxarifado ORDER BY id');
    const r = await as(ADMIN_COMPRAS, fn);
    assert.deepStrictEqual([r.status, r.body.error], [status, literal], JSON.stringify(r.body));
    assert.deepStrictEqual(await dbAll(db, 'SELECT * FROM setores_requisicao_almoxarifado ORDER BY id'), antes, 'gravou alguma coisa');
  };

  console.log('\n═══ Etapa 331 — Compras → Departamentos ═══\n');

  await test('(331a) [RN-331.01] a lista traz os 14 do sistema com origem (modulo/sistema), ativo e em_uso', async () => {
    const r = await as(ADMIN_COMPRAS, () => request(app).get(BASE));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.length, 14);
    const eng = r.body.find((d) => d.nome === 'Engenharia');
    assert.deepStrictEqual([eng.origem, eng.modulo_origem, eng.ativo, eng.extra, eng.em_uso], ['modulo', 'engenharia', 1, 0, false]);
    const cald = r.body.find((d) => d.nome === 'Caldeiraria');
    assert.deepStrictEqual([cald.origem, cald.modulo_origem], ['sistema', null]);
    assert.strictEqual(r.body[0].nome, 'Engenharia', 'ordem do cadastro');
  });

  let pintura;
  await test('(331b) [RN-331.02] cadastrar: aparado, depois dos do sistema, extra, ambos; repetido sem caixa/acento recusa', async () => {
    let r = await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: '   Pintura    industrial  ' }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    pintura = r.body;
    assert.deepStrictEqual([pintura.nome, pintura.origem, pintura.extra, pintura.ativo, pintura.modulo_origem, pintura.em_uso],
      ['Pintura industrial', 'compras', 1, 1, null, false]);
    const linha = await dbGet(db, 'SELECT tipo_setor, ordem FROM setores_requisicao_almoxarifado WHERE id = ?', [pintura.id]);
    assert.strictEqual(linha.tipo_setor, 'ambos');
    assert.ok(linha.ordem > 14, `ordem ${linha.ordem}`);
    await recusa(() => request(app).post(BASE).send({ nome: '   ' }), 400, MSG.vazio);
    await recusa(() => request(app).post(BASE).send({}), 400, MSG.vazio);
    await recusa(() => request(app).post(BASE).send({ nome: 'x'.repeat(61) }), 400, MSG.longo);
    await recusa(() => request(app).post(BASE).send({ nome: 'PINTURA INDUSTRIAL' }), 400, MSG.repetido);
    await recusa(() => request(app).post(BASE).send({ nome: 'manutencao' }), 400, MSG.repetido);
    await recusa(() => request(app).post(BASE).send({ nome: 'Eletrica' }), 400, MSG.repetido);
    r = await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'y'.repeat(60) }));
    assert.strictEqual(r.status, 201, '60 caracteres passa');
  });

  await test('(331b2) [RN-331.02] repetido de um desativado -> literal de reativar', async () => {
    const r = await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'Jateamento' }));
    assert.strictEqual(r.status, 201);
    const d = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${r.body.id}/ativo`).send({ ativo: false }));
    assert.deepStrictEqual([d.status, d.body.ativo], [200, 0], JSON.stringify(d.body));
    await recusa(() => request(app).post(BASE).send({ nome: 'jateamento' }), 400, MSG.repetidoDesativado);
  });

  await test('(331c) [RN-331.03] renomear: o do Compras sim; modulo, sistema, inexistente, repetido e vazio recusam', async () => {
    let r = await as(ADMIN_COMPRAS, () => request(app).put(`${BASE}/${pintura.id}`).send({ nome: 'Pintura' }));
    assert.deepStrictEqual([r.status, r.body.nome], [200, 'Pintura'], JSON.stringify(r.body));
    r = await as(ADMIN_COMPRAS, () => request(app).put(`${BASE}/${pintura.id}`).send({ nome: 'PINTURA' }));
    assert.deepStrictEqual([r.status, r.body.nome], [200, 'PINTURA'], 'o proprio nao conta como repetido');
    const eng = await porNome('Engenharia');
    const cald = await porNome('Caldeiraria');
    await recusa(() => request(app).put(`${BASE}/${eng.id}`).send({ nome: 'Engenharia Nova' }), 400, MSG.modulo);
    await recusa(() => request(app).put(`${BASE}/${cald.id}`).send({ nome: 'Caldeiraria Pesada' }), 400, MSG.sistema);
    await recusa(() => request(app).put(`${BASE}/99999`).send({ nome: 'X' }), 404, MSG.naoEncontrado);
    await recusa(() => request(app).put(`${BASE}/abc`).send({ nome: 'X' }), 404, MSG.naoEncontrado);
    await recusa(() => request(app).put(`${BASE}/${pintura.id}`).send({ nome: 'Usinagem' }), 400, MSG.repetido);
    await recusa(() => request(app).put(`${BASE}/${pintura.id}`).send({ nome: ' ' }), 400, MSG.vazio);
    await recusa(() => request(app).put(`${BASE}/${pintura.id}`).send({ nome: 'jateamento' }), 400, MSG.repetidoDesativado);
  });

  await test('(331d) [RN-331.04] desativar/reativar: modulo recusa; fabrica e do Compras sim; corpo invalido; ja no estado -> 200', async () => {
    const prod = await porNome('Produção');
    const cald = await porNome('Caldeiraria');
    await recusa(() => request(app).patch(`${BASE}/${prod.id}/ativo`).send({ ativo: false }), 400, MSG.modulo);
    await recusa(() => request(app).patch(`${BASE}/${cald.id}/ativo`).send({}), 400, MSG.ativoInvalido);
    await recusa(() => request(app).patch(`${BASE}/${cald.id}/ativo`).send({ ativo: 'talvez' }), 400, MSG.ativoInvalido);
    await recusa(() => request(app).patch(`${BASE}/99999/ativo`).send({ ativo: false }), 404, MSG.naoEncontrado);
    let r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${cald.id}/ativo`).send({ ativo: false }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 0], JSON.stringify(r.body));
    const audAntes = (await dbGet(db, "SELECT COUNT(*) AS n FROM auditoria_log_almoxarifado WHERE entidade = 'departamento'")).n;
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${cald.id}/ativo`).send({ ativo: 0 }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 0]);
    const audDepois = (await dbGet(db, "SELECT COUNT(*) AS n FROM auditoria_log_almoxarifado WHERE entidade = 'departamento'")).n;
    assert.strictEqual(audDepois, audAntes, 'ja desativado nao audita de novo');
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${cald.id}/ativo`).send({ ativo: true }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 1]);
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${pintura.id}/ativo`).send({ ativo: 0 }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 0]);
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${pintura.id}/ativo`).send({ ativo: 1 }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 1]);
  });

  await test('(331e) [RN-331.07] quem nao administra o Compras -> 403 na leitura e na gravacao; o admin do sistema grava; auditoria', async () => {
    const antes = await contar();
    const cald = await porNome('Caldeiraria');
    for (const u of [COMPRADOR, ALMOXARIFE]) {
      let r = await as(u, () => request(app).get(BASE));
      assert.deepStrictEqual([r.status, r.body.error], [403, LITERAL_403], `${u.nome} GET`);
      r = await as(u, () => request(app).post(BASE).send({ nome: 'Nao pode' }));
      assert.deepStrictEqual([r.status, r.body.error], [403, LITERAL_403], `${u.nome} POST`);
      r = await as(u, () => request(app).put(`${BASE}/${pintura.id}`).send({ nome: 'Nao pode' }));
      assert.deepStrictEqual([r.status, r.body.error], [403, LITERAL_403], `${u.nome} PUT`);
      r = await as(u, () => request(app).patch(`${BASE}/${cald.id}/ativo`).send({ ativo: false }));
      assert.deepStrictEqual([r.status, r.body.error], [403, LITERAL_403], `${u.nome} PATCH`);
    }
    assert.strictEqual(await contar(), antes);
    assert.strictEqual((await porNome('Caldeiraria')).ativo, 1);
    const r = await as(SUPER, () => request(app).post(BASE).send({ nome: 'Ferramentaria' }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const aud = await dbGet(db, `SELECT usuario_id, acao FROM auditoria_log_almoxarifado
      WHERE entidade = 'departamento' AND entidade_id = ? ORDER BY id`, [pintura.id]);
    assert.deepStrictEqual(aud, { usuario_id: ADMIN_COMPRAS.id, acao: 'CRIACAO' }, 'a auditoria grava a pessoa');
  });

  await test('(331f) [RN-331.06] o ensureSetoresRequisicao nao mexe no do Compras nem reativa o de fabrica desativado', async () => {
    const usin = await porNome('Usinagem');
    await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${usin.id}/ativo`).send({ ativo: false }));
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ordem = 77 WHERE id = ?', [pintura.id]);
    const antes = await dbGet(db, 'SELECT * FROM setores_requisicao_almoxarifado WHERE id = ?', [pintura.id]);
    await ensureSetoresRequisicao(db);
    await ensureSetoresRequisicao(db);
    assert.deepStrictEqual(await dbGet(db, 'SELECT * FROM setores_requisicao_almoxarifado WHERE id = ?', [pintura.id]), antes);
    assert.strictEqual((await dbGet(db, 'SELECT ativo FROM setores_requisicao_almoxarifado WHERE id = ?', [usin.id])).ativo, 0);
    assert.strictEqual(await contar(), (await lista()).length);
    // Um nome novo no seed (versao futura) igual a um extra: o boot nao o toma para o sistema.
    SETORES_MODULO_SEED.push([antes.nome, 'XX', 'modulo_futuro', 'industrial', 99]);
    try { await ensureSetoresRequisicao(db); } finally { SETORES_MODULO_SEED.pop(); }
    assert.deepStrictEqual(await dbGet(db, 'SELECT * FROM setores_requisicao_almoxarifado WHERE id = ?', [pintura.id]), antes,
      'o boot tomou o extra de nome igual ao seed');
    await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${usin.id}/ativo`).send({ ativo: true }));
  });

  await test('(331g) [RN-331.05 integracao] destino do pedido -> renomear recusa -> desativar some das listas -> pedido salva -> reativar', async () => {
    const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('FORN E331','33133133000131','ativo')")).lastID;
    const chapa = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, ativo, quantidade_atual, custo_unitario)
      VALUES ('E331-CHAPA','Chapa E331','KG',1,0,0)`)).lastID;
    const caldeira = (await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'Caldeira 2' }))).body;
    assert.strictEqual((await porNome('Caldeira 2')).em_uso, false);
    const itens = [{ material_id: chapa, quantidade: 100, valor_unitario: 10,
      destinos: [{ tipo: 'setor', setor: 'Caldeira 2', quantidade: 60 }, { tipo: 'estoque', quantidade: 40 }] }];
    let r = await as(SUPER, () => request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, itens }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const pid = r.body.id;
    assert.strictEqual((await porNome('Caldeira 2')).em_uso, true);
    await recusa(() => request(app).put(`${BASE}/${caldeira.id}`).send({ nome: 'Caldeira Dois' }), 400, MSG.usado);
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${caldeira.id}/ativo`).send({ ativo: false }));
    assert.deepStrictEqual([r.status, r.body.ativo], [200, 0]);
    const aux = await as(SUPER, () => request(app).get('/api/compras/aux/setores'));
    assert.ok(!aux.body.some((s) => s.nome === 'Caldeira 2'), 'saiu do select do pedido');
    assert.ok(aux.body.some((s) => s.nome === 'Engenharia'), 'metade positiva: a lista veio');
    const almox = await as(SUPER, () => request(app).get('/api/almoxarifado/setores-requisicao'));
    assert.ok(!almox.body.some((s) => s.nome === 'Caldeira 2'), 'saiu do select da requisicao');
    assert.ok(almox.body.some((s) => s.nome === 'Engenharia'));
    r = await as(SUPER, () => request(app).put(`/api/compras/pedidos/${pid}`).send({ fornecedor_id: forn, itens }));
    assert.strictEqual(r.status, 200, `o destino gravado continua valido: ${JSON.stringify(r.body)}`);
    r = await as(SUPER, () => request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, itens }));
    assert.deepStrictEqual([r.status, r.body.error], [400, 'Departamento desativado: Caldeira 2. Escolha um da lista.'], 'pedido NOVO com o desativado');
    r = await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${caldeira.id}/ativo`).send({ ativo: true }));
    assert.strictEqual(r.body.ativo, 1);
    const aux2 = await as(SUPER, () => request(app).get('/api/compras/aux/setores'));
    assert.ok(aux2.body.some((s) => s.nome === 'Caldeira 2'), 'reativado volta');
  });

  await test('(331h) [RN-331.03] usado por requisicao (departamento ou setor) tambem trava o renomear', async () => {
    const a = (await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'Dep A' }))).body;
    const b = (await as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'Dep B' }))).body;
    await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, departamento)
      VALUES ('REQ-331A', 1, 'X', 'Dep A')`);
    await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, setor)
      VALUES ('REQ-331B', 1, 'X', 'Dep B')`);
    await recusa(() => request(app).put(`${BASE}/${a.id}`).send({ nome: 'Dep A2' }), 400, MSG.usado);
    await recusa(() => request(app).put(`${BASE}/${b.id}`).send({ nome: 'Dep B2' }), 400, MSG.usado);
    assert.strictEqual((await porNome('Dep A')).em_uso, true);
    assert.strictEqual((await porNome('Dep B')).em_uso, true);
  });

  await test('(331i) dois cadastros simultaneos com o mesmo nome sem caixa: um 201, um 400', async () => {
    const [r1, r2] = await Promise.all([
      as(ADMIN_COMPRAS, () => request(app).post(BASE).send({ nome: 'Solda Leve' })),
      request(app).post(BASE).send({ nome: 'solda leve' }),
    ]);
    assert.deepStrictEqual([r1.status, r2.status].sort(), [201, 400], `${JSON.stringify(r1.body)} ${JSON.stringify(r2.body)}`);
    const n = (await dbAll(db, "SELECT id FROM setores_requisicao_almoxarifado WHERE LOWER(nome) = 'solda leve'")).length;
    assert.strictEqual(n, 1);
  });

  await test('(331j) [RN-331.05] requisicao nova (ou copia) com departamento desativado -> 400 que nomeia o departamento', async () => {
    const mat = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, ativo, quantidade_atual) VALUES ('E331-REQ','Req E331','PC',1,10)`)).lastID;
    const qual = await porNome('Qualidade');
    await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${qual.id}/ativo`).send({ ativo: false }));
    const corpo = { os_referencia: 'OS 331', departamento: 'Qualidade', itens: [{ material_id: mat, quantidade: 1 }] };
    let r = await as(SUPER, () => request(app).post('/api/almoxarifado/requisicoes').send(corpo));
    assert.deepStrictEqual([r.status, r.body.error], [400, 'O departamento Qualidade está desativado. Escolha outro departamento.'], JSON.stringify(r.body));
    await as(ADMIN_COMPRAS, () => request(app).patch(`${BASE}/${qual.id}/ativo`).send({ ativo: true }));
    r = await as(SUPER, () => request(app).post('/api/almoxarifado/requisicoes').send(corpo));
    assert.notStrictEqual(r.body.error, 'O departamento Qualidade está desativado. Escolha outro departamento.', 'reativado passa da regua');
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
