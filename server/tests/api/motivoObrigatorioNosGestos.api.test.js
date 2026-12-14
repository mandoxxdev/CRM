/**
 * Etapa 360 — a escolha da lista obrigatoria tambem no estorno, no bloqueio, no desbloqueio e na devolucao.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa360-lista-obrigatoria-nos-gestos.md
 *
 * Tudo pelas rotas HTTP (o banco so monta material/NC e confere saldo e livro).
 *  RN-360.01 PUT /obrigatorios aceita ESTORNO, BLOQUEIO, DESBLOQUEIO e DEVOLUCAO_DE_MATERIAL; nasce vazia; ordem fixa
 *  RN-360.02 ESTORNO marcado: estorno so com texto -> 400, nada estornado; com motivo_id -> 200; sem motivo ativo -> semMotivo
 *  RN-360.03 BLOQUEIO / DESBLOQUEIO marcados: so justificativa -> 400, bloqueado igual; com motivo_id -> 200
 *  RN-360.04 DEVOLUCAO_DE_MATERIAL marcado: sem motivo_id -> 400 (frase da devolucao), nada gravado; com motivo_id -> 201
 *  RN-360.05 cada marcacao so vale para o seu gesto (e DESBLOQUEIO nao pega a decisao da NC, B1781)
 *
 * Executar: cd server && node tests/api/motivoObrigatorioNosGestos.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');
const ncService = require('../../services/almoxarifado/nonConformityService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 360, nome: 'Admin E360', role: 'admin', is_superadmin: 1, email: 'e360@test.com' };
const QUALIDADE = { id: 3601, nome: 'Qualidade E360', role: 'usuario', perfil_almoxarifado: 'QUALIDADE', email: 'q360@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';

const exige = (t) => `Movimentação do tipo ${t} exige escolher o motivo da lista de motivos cadastrados`;
const semMotivo = (t) => `Movimentação do tipo ${t} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `
  + 'cadastre um em Configurações → Motivos de Movimentação';
const EXIGE_DEV = 'A devolução de material exige escolher o motivo da lista de motivos cadastrados';
const SEM_MOTIVO_DEV = 'A devolução de material exige escolher o motivo da lista, mas não há motivo ativo do tipo DEVOLUCAO — '
  + 'cadastre um em Configurações → Motivos de Movimentação';

let seq = 0;
const uniq = (p) => `${p}-${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 360: lista obrigatoria no estorno, bloqueio, desbloqueio e devolucao ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  const loc = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', ['E360-L', 'E360-L'])).lastID;
  const novoMaterial = async () => (await dbRun(db, `INSERT INTO materiais_almoxarifado
    (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES (?, ?, 'UN', 0, 1, 'ACO', ?)`,
  [uniq('E360-M'), 'Mat E360', loc])).lastID;
  const entrada = async (matId, q) => {
    const r = await request(app).post('/api/almoxarifado/movimentacoes/v2')
      .send({ material_id: matId, tipo: 'ENTRADA', quantidade: q, localizacao_destino_id: loc, motivo: 'setup e360' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };
  const mat = await novoMaterial();
  await entrada(mat, 40);
  const saldo = async (id = mat) => Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_atual);
  const bloqueado = async (id = mat) => Number((await dbGet(db, 'SELECT quantidade_bloqueada FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_bloqueada) || 0;
  const contar = async (tipo, id = mat) => (await dbAll(db, 'SELECT id FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = ?', [id, tipo])).length;
  const marcar = (tipos) => request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos });
  const ligar = async (tipos) => { const r = await marcar(tipos); assert.strictEqual(r.status, 200, `marcar ${tipos}: ${JSON.stringify(r.body)}`); };
  const desligar = async () => assert.strictEqual((await marcar([])).status, 200);
  const cancelar = (id, body) => request(app).post(`/api/almoxarifado/movimentacoes/${id}/cancelar`).send(body);
  const bloquear = (body) => request(app).post(`/api/almoxarifado/materiais/${mat}/bloquear`).send(body);
  const desbloquear = (body) => request(app).post(`/api/almoxarifado/materiais/${mat}/desbloquear`).send(body);
  const devolver = (body) => request(app).post('/api/almoxarifado/devolucoes').send(body);
  const devolucoesDe = (id) => dbAll(db, 'SELECT id FROM devolucoes_material_almoxarifado WHERE material_id = ?', [id]);
  const criarMotivo = async (nome, tipos) => {
    const r = await request(app).post(URL_MOT).send({ nome, tipos });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const desativar = async (m) => assert.strictEqual((await request(app).delete(`${URL_MOT}/${m.id}`)).status, 200);
  const reativar = async (m) => assert.strictEqual((await request(app).put(`${URL_MOT}/${m.id}`).send({ ativo: 1 })).status, 200);

  const motEst = await criarMotivo('Lancado errado E360', ['ESTORNO']);
  const motBloq = await criarMotivo('Avaria E360', ['BLOQUEIO']);
  const motDesb = await criarMotivo('Laudo ok E360', ['DESBLOQUEIO']);
  const motDev = await criarMotivo('Fim de obra E360', ['DEVOLUCAO']);

  await test('RN-360.01 a lista nasce vazia e o PUT aceita as quatro marcacoes novas, na ordem fixa', async () => {
    const g = await request(app).get(`${URL_MOT}/obrigatorios`);
    assert.strictEqual(g.status, 200, JSON.stringify(g.body));
    assert.deepStrictEqual(g.body.tipos, []);
    const r = await marcar(['DEVOLUCAO_DE_MATERIAL', 'DESBLOQUEIO', 'SAIDA', 'ESTORNO', 'BLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.tipos, ['SAIDA', 'AJUSTE_INVENTARIO', 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'DEVOLUCAO_DE_MATERIAL']);
    assert.deepStrictEqual((await request(app).get(`${URL_MOT}/obrigatorios`)).body.tipos, r.body.tipos);
    const x = await marcar(['ESTORNO', 'XYZ']);
    assert.strictEqual(x.status, 400, JSON.stringify(x.body));
    assert.strictEqual(x.body.error, 'Tipo de movimentação inválido para motivo: XYZ');
    await desligar();
  });

  await test('RN-360.02 ESTORNO marcado: o estorno so com texto e recusado antes de mexer em estoque; com motivo_id passa', async () => {
    const id = await entrada(mat, 3);
    await ligar(['ESTORNO']);
    try {
      const antes = await saldo();
      const estornosAntes = await contar('ESTORNO');
      const r = await cancelar(id, { motivo: 'digitado e360' });
      assert.strictEqual(r.status, 400, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, exige('ESTORNO'));
      assert.strictEqual(await saldo(), antes, 'a recusa mexeu no saldo');
      assert.strictEqual(await contar('ESTORNO'), estornosAntes, 'a recusa gravou ESTORNO');
      assert.strictEqual((await dbGet(db, 'SELECT cancelado FROM movimentacoes_almoxarifado WHERE id = ?', [id])).cancelado, 0);
      // o motivo_id ruim continua com a literal da Etapa 66 (o resolver vem antes)
      const ruim = await cancelar(id, { motivo_id: motBloq.id });
      assert.strictEqual(ruim.body.error, `O motivo "${motBloq.nome}" não serve para movimentação do tipo ESTORNO`);
      // sem motivo ativo do tipo: a outra literal
      await desativar(motEst);
      const sem = await cancelar(id, { motivo: 'digitado e360' });
      assert.strictEqual(sem.status, 400, JSON.stringify(sem.body));
      assert.strictEqual(sem.body.error, semMotivo('ESTORNO'));
      await reativar(motEst);
      const ok = await cancelar(id, { motivo_id: motEst.id });
      assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
      assert.strictEqual(await saldo(), antes - 3);
    } finally { await desligar(); }
    const id2 = await entrada(mat, 1);
    const livre = await cancelar(id2, { motivo: 'digitado e360' });
    assert.strictEqual(livre.status, 200, `desmarcado, o texto volta a valer: ${JSON.stringify(livre.body)}`);
  });

  await test('RN-360.03 BLOQUEIO marcado: o bloqueio so com justificativa e recusado; com motivo_id passa', async () => {
    await ligar(['BLOQUEIO']);
    try {
      const antes = await bloqueado();
      const n = await contar('BLOQUEIO');
      const r = await bloquear({ quantidade: 2, justificativa: 'digitado e360' });
      assert.strictEqual(r.status, 400, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, exige('BLOQUEIO'));
      const q = await bloquear({ quantidade: 0, justificativa: 'digitado e360' });
      assert.strictEqual(q.body.error, 'Quantidade é obrigatória para bloqueio e tem de ser um número maior que zero');
      await desativar(motBloq);
      const sem = await bloquear({ quantidade: 2, justificativa: 'digitado e360' });
      assert.strictEqual(sem.body.error, semMotivo('BLOQUEIO'));
      await reativar(motBloq);
      assert.strictEqual(await bloqueado(), antes, 'a recusa bloqueou');
      assert.strictEqual(await contar('BLOQUEIO'), n, 'a recusa gravou BLOQUEIO');
      const ok = await bloquear({ quantidade: 5, motivo_id: motBloq.id });
      assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
      assert.strictEqual(await bloqueado(), antes + 5);
    } finally { await desligar(); }
  });

  await test('RN-360.03 DESBLOQUEIO marcado: o desbloqueio so com justificativa e recusado; com motivo_id passa', async () => {
    await ligar(['DESBLOQUEIO']);
    try {
      const antes = await bloqueado();
      assert.ok(antes >= 2, `precisa de bloqueado para o cenario (tem ${antes})`);
      const n = await contar('DESBLOQUEIO');
      const r = await desbloquear({ quantidade: 1, justificativa: 'digitado e360' });
      assert.strictEqual(r.status, 400, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, exige('DESBLOQUEIO'));
      await desativar(motDesb);
      const sem = await desbloquear({ quantidade: 1, justificativa: 'digitado e360' });
      assert.strictEqual(sem.body.error, semMotivo('DESBLOQUEIO'));
      await reativar(motDesb);
      assert.strictEqual(await bloqueado(), antes, 'a recusa desbloqueou');
      assert.strictEqual(await contar('DESBLOQUEIO'), n, 'a recusa gravou DESBLOQUEIO');
      const ok = await desbloquear({ quantidade: 1, motivo_id: motDesb.id });
      assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
      assert.strictEqual(await bloqueado(), antes - 1);
    } finally { await desligar(); }
  });

  await test('RN-360.04 DEVOLUCAO_DE_MATERIAL marcado: a devolucao sem motivo_id e recusada antes de gravar; com motivo_id passa', async () => {
    const m = await novoMaterial();
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = 100 WHERE id = ?', [m]);
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: m, tipo: 'SAIDA', quantidade: 10, justificativa: 'entrega e360' });
    await ligar(['DEVOLUCAO_DE_MATERIAL']);
    try {
      const antes = await saldo(m);
      const r = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO', observacoes: 'sobrou' });
      assert.strictEqual(r.status, 400, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, EXIGE_DEV);
      await desativar(motDev);
      const sem = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO' });
      assert.strictEqual(sem.body.error, SEM_MOTIVO_DEV);
      await reativar(motDev);
      assert.strictEqual((await devolucoesDe(m)).length, 0, 'a recusa gravou devolucao');
      assert.strictEqual(await saldo(m), antes, 'a recusa mexeu no saldo');
      // o codigo fixo continua obrigatorio e vem antes
      const semCodigo = await devolver({ material_id: m, quantidade: 1, motivo_id: motDev.id });
      assert.strictEqual(semCodigo.body.error, 'material_id, quantidade e motivo são obrigatórios');
      const ok = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO', motivo_id: motDev.id });
      assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
      assert.strictEqual(await saldo(m), antes + 1);
    } finally { await desligar(); }
  });

  await test('RN-360.05 cada marcacao vale so para o seu gesto', async () => {
    const m = await novoMaterial();
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = 50 WHERE id = ?', [m]);
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: m, tipo: 'SAIDA', quantidade: 5, justificativa: 'entrega e360' });
    // ESTORNO e DEVOLUCAO (a da Nova Movimentacao) marcados: bloqueio, desbloqueio e a tela de Devolucoes seguem livres
    await ligar(['ESTORNO', 'DEVOLUCAO']);
    try {
      assert.strictEqual((await bloquear({ quantidade: 1, justificativa: 'livre e360' })).status, 200);
      assert.strictEqual((await desbloquear({ quantidade: 1, justificativa: 'livre e360' })).status, 200);
      const d = await devolver({ material_id: m, quantidade: 1, motivo: 'SOBRA_PROJETO' });
      assert.strictEqual(d.status, 201, JSON.stringify(d.body));
    } finally { await desligar(); }
    // BLOQUEIO e DEVOLUCAO_DE_MATERIAL marcados: o estorno segue livre
    await ligar(['BLOQUEIO', 'DESBLOQUEIO', 'DEVOLUCAO_DE_MATERIAL']);
    try {
      const id = await entrada(mat, 1);
      assert.strictEqual((await cancelar(id, { motivo: 'livre e360' })).status, 200);
    } finally { await desligar(); }
  });

  await test('RN-360.05 (B1781) DESBLOQUEIO marcado nao pega a decisao da nao conformidade', async () => {
    const m = (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_bloqueada, ativo) VALUES (?,?,?,?,?,1)`, [uniq('E360-NC'), 'NC E360', 'UN', 10, 3])).lastID;
    const rec = await dbRun(db, 'INSERT INTO recebimentos_material_almoxarifado (numero, status, nota_fiscal) VALUES (?,?,?)',
      [uniq('E360-REC'), 'RECEBIDO', uniq('NF')]);
    const item = await dbRun(db, `INSERT INTO recebimentos_material_itens_almoxarifado
      (recebimento_id, material_id, quantidade_esperada, quantidade_recebida) VALUES (?,?,?,?)`, [rec.lastID, m, 10, 10]);
    const insp = await dbRun(db, `INSERT INTO inspecoes_recebimento_almoxarifado
      (recebimento_item_id, conforme, quantidade_aprovada, quantidade_reprovada) VALUES (?,0,?,?)`, [item.lastID, 7, 3]);
    const nc = await ncService.abrirNaoConformidadeDeInspecao(db, QUALIDADE, insp.lastID);
    await ligar(['DESBLOQUEIO']);
    try {
      const r = await request(app).post(`/api/almoxarifado/nao-conformidades/${nc.id}/decidir`)
        .send({ decisao: 'ACEITAR', justificativa: 'sem lista e360' });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(await bloqueado(m), 0);
    } finally { await desligar(); }
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
