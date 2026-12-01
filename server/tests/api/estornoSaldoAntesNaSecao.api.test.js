/**
 * Etapa 295 (Fase 5, achado 1; B1699) — o livro do estorno le o "saldo antes" DENTRO da secao da trava do material.
 *
 * `cancelarMovimentacao` lia o material antes da trava e gravava `saldo_anterior` do ESTORNO com esse valor; o ramo do Ajuste (e o da Saida,
 * que soma a quantidade nesse valor) nao o reliam. Uma Saida do mesmo material entre a leitura e a secao deixava o livro errado: Entrada 10,
 * Ajuste para 7, Saida de 2 no meio, estorno do Ajuste -> ESTORNO 7 -> 8 (o total foi de 5 para 8). Desde a Etapa 295 as telas mostram o
 * numero do movimento por |saldo depois - saldo antes| (RN-295.05): o livro errado virava "+1" na tela. O defeito do livro e anterior a 295.
 *
 * A Saida concorrente roda pelo gancho em `naTravaDoMaterial`, ANTES de chamar a original (fora de qualquer secao — o contexto do teste).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md
 * Executar: cd server && node tests/api/estornoSaldoAntesNaSecao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const trava = require('../../services/almoxarifado/travaPorMaterial');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 295e', role: 'admin', is_superadmin: 1, email: 'a295e@t.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 295 (Fase 5): o saldo antes do estorno lido dentro da trava ===\n');
  const { app, db } = await createTestApp({ user: { ...ADMIN } });
  let seq = 0;
  const material = async () => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo,
    controle_lote, controle_serie, permite_saldo_negativo, custo_unitario) VALUES (?, ?, 'UN', 0, 1, 0, 0, 0, 1)`,
  [`E295E-${++seq}`, `E295E-${seq}`])).lastID;
  const mov = async (m, tipo, q) => {
    const r = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo, quantidade: q, motivo: 'teste 295e',
      justificativa: 'teste 295e' });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  // estorna `alvo` com uma Saida de `q` do mesmo material entrando logo antes da secao da trava do estorno
  const estornarComSaidaNoMeio = async (m, alvo, q) => {
    const orig = trava.naTravaDoMaterial;
    let armado = true;
    trava.naTravaDoMaterial = async function (...args) {
      if (armado) { armado = false; trava.naTravaDoMaterial = orig; await mov(m, 'SAIDA', q); }
      return orig.apply(this, args);
    };
    try {
      const r = await request(app).post(`${API}/movimentacoes/${alvo}/cancelar`).send({ motivo: 'teste 295e estorno' });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.strictEqual(armado, false, 'o gancho nao disparou (o estorno nao passou pela trava)');
    } finally { trava.naTravaDoMaterial = orig; }
    return dbGet(db, `SELECT quantidade, saldo_anterior, saldo_posterior FROM movimentacoes_almoxarifado
      WHERE material_id = ? AND tipo = 'ESTORNO' ORDER BY id DESC LIMIT 1`, [m]);
  };
  const total = async (m) => (await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [m])).quantidade_atual;

  await test('estorno do Ajuste (10 -> 7) com uma Saida de 2 no meio: o livro diz 5 -> 8, o que o total fez (antes: 7 -> 8)', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 10);
    const aj = await mov(m, 'AJUSTE', 7);
    const e = await estornarComSaidaNoMeio(m, aj, 2);
    assert.strictEqual(await total(m), 8, 'premissa: o estorno desfaz a diferenca (+3)');
    assert.deepStrictEqual([e.saldo_anterior, e.saldo_posterior], [5, 8]);
  });

  await test('estorno da Saida de 4 com uma Saida de 1 no meio: o livro diz 5 -> 9 (antes: 6 -> 10, com o total em 9)', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 10);
    const s = await mov(m, 'SAIDA', 4);
    const e = await estornarComSaidaNoMeio(m, s, 1);
    assert.strictEqual(await total(m), 9);
    assert.deepStrictEqual([e.saldo_anterior, e.saldo_posterior], [5, 9]);
  });

  await test('sem nada no meio: o estorno do Ajuste continua 7 -> 10 (o controle)', async () => {
    const m = await material();
    await mov(m, 'ENTRADA', 10);
    const aj = await mov(m, 'AJUSTE', 7);
    const r = await request(app).post(`${API}/movimentacoes/${aj}/cancelar`).send({ motivo: 'teste 295e controle' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const e = await dbGet(db, `SELECT saldo_anterior, saldo_posterior FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'ESTORNO'`, [m]);
    assert.deepStrictEqual([e.saldo_anterior, e.saldo_posterior], [7, 10]);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  terminou = true;
  process.exit(failed ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
