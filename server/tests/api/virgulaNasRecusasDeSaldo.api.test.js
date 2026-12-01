/**
 * Etapa 300 (D (299) 3, B1704) — as recusas de saldo e a recontagem da conferencia escrevem a fracao com virgula.
 *
 * As telas do almoxarifado escrevem "2,5" desde as Etapas 296-299; as recusas que vem do servidor ainda diziam "Disponível: 2.5 UN". Agora o
 * TEXTO passa pelo `numeroPtBr` do servidor (copia do cliente, paridade em estornoDoAjusteParado RN-300.04): virgula na fracao, ponto no milhar,
 * ate seis casas. Nenhum campo numerico do JSON muda; o status e o mesmo.
 *
 * RN-300.05 (as recusas de saldo), RN-300.06 (a recontagem), RN-300.08 (o que nao muda).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa300-estorno-do-ajuste-e-virgula-nas-mensagens.md
 * Executar: cd server && node tests/api/virgulaNasRecusasDeSaldo.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const caixaSql = require('../../services/almoxarifado/caixaSql');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 300v', role: 'admin', is_superadmin: 1, email: 'a300v@t.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 300: a virgula nas recusas de saldo e na recontagem (D (299) 3) ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);

  // RN-300.06 primeiro: a conferencia sem filtro abre todos os materiais ativos; so o contado entra na recusa.
  await test('[RN-300.06] recontagem: "MAT - 10,00% (limite 2,5%)" com tolerancia fracionada', async () => {
    const mat = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
      VALUES ('VR300-C', 'Conferido 300', 'UN', 100, 1)`)).lastID;
    const conf = await post(`${API}/conferencias`, { tolerancia_percentual: 2.5 });
    assert.strictEqual(conf.status, 201, JSON.stringify(conf.body));
    const item = await dbGet(db, 'SELECT id FROM itens_conferencia_almoxarifado WHERE conferencia_id = ? AND material_id = ?', [conf.body.id, mat]);
    const c = await request(app).put(`${API}/conferencias/${conf.body.id}/item/${item.id}`).send({ quantidade_contada: 90 });
    assert.ok([200, 201].includes(c.status), JSON.stringify(c.body));
    const r = await request(app).put(`${API}/conferencias/${conf.body.id}/concluir`).send({});
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Recontagem necessária antes de concluir: VR300-C - 10,00% (limite 2,5%)');
  });

  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM300V', nome: 'A300V' });
  await post(`${API}/localizacoes`, { codigo: 'A300V', descricao: 'A300V', almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
  const A = await dbGet(db, "SELECT id FROM localizacoes_almoxarifado WHERE codigo = 'A300V'");
  let seq = 0;
  const material = async (inicial) => {
    const c = `VR300-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
      controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES (?,?,'UN',0,1,0,0,0,?,1)`, [c, c, A.id])).lastID;
    if (inicial) {
      const e = await post(`${API}/movimentacoes/v2`, { material_id: id, tipo: 'ENTRADA', quantidade: inicial, motivo: 't300', justificativa: 't300' });
      assert.strictEqual(e.status, 201, `premissa: entrada ${JSON.stringify(e.body)}`);
    }
    return id;
  };
  const movimentar = (m, tipo, q) => post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 't300', justificativa: 't300' });
  const fisico = async (m) => Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [m])).quantidade_atual);

  await test('[RN-300.05] Saida acima do saldo: "Saldo insuficiente. Disponível: 2,5 UN"; nada gravado', async () => {
    const m = await material(2.5);
    const r = await movimentar(m, 'SAIDA', 2.6);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Saldo insuficiente. Disponível: 2,5 UN');
    assert.strictEqual(await fisico(m), 2.5);
  });

  await test('[RN-300.05] o milhar com ponto e a fracao com virgula: "Disponível: 1.500,25 UN"', async () => {
    const m = await material(1500.25);
    const r = await movimentar(m, 'SAIDA', 1600);
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Saldo insuficiente. Disponível: 1.500,25 UN');
  });

  await test('[RN-300.05] Bloqueio acima do livre: "Saldo disponível insuficiente para bloquear: 2,5 UN"', async () => {
    const m = await material(2.5);
    const r = await post(`${API}/materiais/${m}/bloquear`, { quantidade: 3, motivo: "t300", justificativa: "teste da etapa 300" });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Saldo disponível insuficiente para bloquear: 2,5 UN');
  });

  await test('[RN-300.05] Desbloqueio acima do bloqueado: "Quantidade bloqueada insuficiente: 1,5"', async () => {
    const m = await material(5);
    const b = await post(`${API}/materiais/${m}/bloquear`, { quantidade: 1.5, motivo: "t300", justificativa: "teste da etapa 300" });
    assert.strictEqual(b.status, 200, `premissa: bloqueio ${JSON.stringify(b.body)}`);
    const r = await post(`${API}/materiais/${m}/desbloquear`, { quantidade: 2, motivo: "t300", justificativa: "teste da etapa 300" });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Quantidade bloqueada insuficiente: 1,5');
  });

  await test('[RN-300.05] reserva manual acima do livre: "Saldo disponível insuficiente: 2,5"', async () => {
    const m = await material(2.5);
    const r = await post(`${API}/reservas`, { material_id: m, quantidade: 3, motivo: 't300' });
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Saldo disponível insuficiente: 2,5');
  });

  await test('[RN-300.05] o sufixo da caixa: "— 1,5 UN estão separados para a requisição R-1"', async () => {
    const s = caixaSql.sufixoCaixa({ caixa: 1.5, requisicoes: ['R-1'] }, 'UN');
    assert.ok(s.startsWith(' — 1,5 UN estão separados para a requisição R-1 e só saem pela entrega'), s);
    assert.strictEqual(caixaSql.sufixoCaixa({ caixa: 2, requisicoes: ['R-1'] }, 'UN').slice(0, 10), ' — 2 UN es', 'o inteiro igual');
  });

  await test('[RN-300.08] o JSON numerico nao muda: o saldo do material continua numero', async () => {
    const m = await material(2.5);
    const r = await request(app).get(`${API}/materiais/${m}/extrato`);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(typeof r.body.material.quantidade_atual, 'number');
    assert.strictEqual(r.body.material.quantidade_atual, 2.5);
  });

  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
