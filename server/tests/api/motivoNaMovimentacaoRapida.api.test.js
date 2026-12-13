/**
 * Etapa 341 — o motivo do CADASTRO na movimentacao rapida da tela de Materiais (a v1, `POST /api/almoxarifado/movimentacoes`).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa341-motivo-na-movimentacao-rapida.md (RN-341.01 a .04; B1718, B1719).
 *
 * Antes da 341 a v1 montava os params do motor a mao e o `motivo_id` do body nao chegava ao motor (RN-07 da Etapa 66): a entrada e a
 * saida rapidas so tinham texto livre e nao entravam no relatorio "Movimentacoes por motivo" (Etapa 340).
 *
 * Executar: cd server && node tests/api/motivoNaMovimentacaoRapida.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbGet, dbRun } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 341, nome: 'Admin Etapa341', role: 'admin', is_superadmin: 1, email: 'e341@test.com' };
const ALMOXARIFE = { id: 3418, nome: 'Almoxarife E341', perfil_almoxarifado: 'ALMOXARIFE' };

const FORMATO = 'motivo_id deve ser um número inteiro positivo';
const OS_DOIS = 'Informe o motivo do cadastro (motivo_id) ou o motivo digitado (motivo), não os dois';
const NAO_ENCONTRADO = 'Motivo de movimentação não encontrado';
const OBRIGATORIO = 'Motivo é obrigatório para saída e ajuste';
const desativado = (nome) => `O motivo "${nome}" está desativado`;
const naoServe = (nome, tipo) => `O motivo "${nome}" não serve para movimentação do tipo ${tipo}`;

let seq = 0;
const uniq = (p) => `${p} ${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 341: motivo do cadastro na movimentacao rapida (v1) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });

  // Material sem lote nem serie, com localizacao padrao e 50 de saldo entrado pela v1 (o caminho da tela).
  const material = async () => {
    const c = `E341-L${++seq}`;
    const P = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, c])).lastID;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES (?, 'Mat E341', 'UN', 0, 1, 'ACO', ?)`,
    [`E341-M${++seq}`, P])).lastID;
    const r = await v1({ material_id: id, tipo: 'ENTRADA', quantidade: 50, motivo: 'setup' });
    assert.strictEqual(r.status, 201, `setup ENTRADA: ${JSON.stringify(r.body)}`);
    return id;
  };
  const criarMotivo = async (nome, tipos) => {
    setUser({ ...ADMIN });
    const r = await request(app).post('/api/almoxarifado/motivos-movimentacao').send({ nome, tipos });
    assert.strictEqual(r.status, 201, `setup motivo: ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const v1 = (body) => request(app).post('/api/almoxarifado/movimentacoes').send(body);
  const ultimo = (m) => dbGet(db, 'SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? ORDER BY id DESC LIMIT 1', [m]);
  const estado = async (m) => ({
    n: (await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE material_id = ?', [m])).n,
    saldo: (await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m])).q,
  });
  const recusa = (r, literal) => {
    assert.strictEqual(r.status, 400, `esperava 400 "${literal}", veio ${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, literal);
  };

  const consumo = await criarMotivo(uniq('Consumo na manutencao'), ['SAIDA']);
  const acerto = await criarMotivo(uniq('Acerto de contagem'), ['AJUSTE']);
  const doacao = await criarMotivo(uniq('Doacao recebida'), ['ENTRADA']);
  const inativo = await criarMotivo(uniq('Antigo E341'), ['SAIDA']);
  await request(app).delete(`/api/almoxarifado/motivos-movimentacao/${inativo.id}`);

  await test('[RN-341.01] SAIDA com motivo_id e sem texto → 201; livro com id, nome e justificativa; a resposta diz o nome (B1719)', async () => {
    setUser({ ...ALMOXARIFE });
    const m = await material();
    const r = await v1({ material_id: m, tipo: 'SAIDA', quantidade: 5, motivo_id: consumo.id, referencia: 'OS-1' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.motivo, consumo.nome);
    assert.strictEqual(r.body.motivo_id, consumo.id);
    const l = await ultimo(m);
    assert.strictEqual(l.motivo_id, consumo.id);
    assert.strictEqual(l.motivo, consumo.nome);
    assert.strictEqual(l.justificativa, consumo.nome);
    assert.strictEqual(l.referencia, 'OS-1');
    assert.strictEqual((await estado(m)).saldo, 45);
  });

  await test('[RN-341.01] AJUSTE com motivo_id e complemento → justificativa "Nome — complemento"; ENTRADA com motivo_id → 201', async () => {
    setUser({ ...ALMOXARIFE });
    const m = await material();
    const r = await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 42, motivo_id: acerto.id, justificativa: ' caixa amassada ' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    const l = await ultimo(m);
    assert.strictEqual(l.motivo_id, acerto.id);
    assert.strictEqual(l.justificativa, `${acerto.nome} — caixa amassada`);
    assert.strictEqual((await estado(m)).saldo, 42);
    const e = await v1({ material_id: m, tipo: 'ENTRADA', quantidade: 3, motivo_id: doacao.id });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    assert.strictEqual((await ultimo(m)).motivo_id, doacao.id);
  });

  await test('[RN-341.02] motivo_id recusado → 400 com a literal da Etapa 66 e nada muda (B1718: texto + id = "os dois")', async () => {
    setUser({ ...ALMOXARIFE });
    const m = await material();
    const antes = await estado(m);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: String(consumo.id) }), FORMATO);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: 0 }), FORMATO);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: consumo.id, motivo: 'texto' }), OS_DOIS);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: 99999999 }), NAO_ENCONTRADO);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: inativo.id }), desativado(inativo.nome));
    recusa(await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 1, motivo_id: consumo.id }), naoServe(consumo.nome, 'AJUSTE'));
    assert.deepStrictEqual(await estado(m), antes);
  });

  await test('[RN-341.03] sem motivo_id: igual a antes — texto livre grava motivo_id NULL; SAIDA sem texto e motivo_id null → 400', async () => {
    setUser({ ...ALMOXARIFE });
    const m = await material();
    const r = await v1({ material_id: m, tipo: 'SAIDA', quantidade: 2, motivo: 'Uso interno', justificativa: 'ignorada' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.strictEqual(r.body.motivo, 'Uso interno');
    assert.ok(!('motivo_id' in r.body), 'sem o cadastro, a resposta fica com as chaves de antes (RN-202.08)');
    const l = await ultimo(m);
    assert.strictEqual(l.motivo_id, null);
    assert.strictEqual(l.motivo, 'Uso interno');
    assert.strictEqual(l.justificativa, 'Uso interno');
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1 }), OBRIGATORIO);
    recusa(await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 1, motivo_id: null }), OBRIGATORIO);
  });

  await test('[RN-341.04] integracao pela rota: a saida rapida com motivo do cadastro entra no relatorio "Movimentacoes por motivo"', async () => {
    setUser({ ...ALMOXARIFE });
    const m = await material();
    const motivo = await criarMotivo(uniq('Teste relatorio E341'), ['SAIDA']);
    setUser({ ...ALMOXARIFE });
    assert.strictEqual((await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: motivo.id })).status, 201);
    assert.strictEqual((await v1({ material_id: m, tipo: 'SAIDA', quantidade: 2, motivo_id: motivo.id })).status, 201);
    const rel = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo').query({ motivo_id: motivo.id });
    assert.strictEqual(rel.status, 200, JSON.stringify(rel.body));
    const linhas = rel.body.filter((x) => x.motivo_id === motivo.id);
    assert.strictEqual(linhas.length, 1, JSON.stringify(rel.body));
    assert.strictEqual(linhas[0].tipo, 'SAIDA');
    assert.strictEqual(linhas[0].lancamentos, 2);
    assert.strictEqual(linhas[0].materiais, 1);
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
