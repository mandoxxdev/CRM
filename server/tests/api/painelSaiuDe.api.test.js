/**
 * Etapa 295 (D (294) 1, B1699) — o "Saiu de" no cartao Ultimas movimentacoes do painel inicial do almoxarifado.
 *
 * O `GET /api/almoxarifado/dashboard` devolvia as 10 ultimas movimentacoes sem `prateleiras` (o registro de onde a Saida e o Ajuste tiraram as
 * pecas, Etapas 256/257/261). Agora passa pelo mesmo helper da tela Movimentacoes, do extrato e do relatorio (`anexarPrateleirasDaBaixa`) —
 * RN-295.03 — e, se a leitura falhar, o painel responde sem o "Saiu de" em vez de cair inteiro (RN-295.06).
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md
 * Executar: cd server && node tests/api/painelSaiuDe.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 295p', role: 'admin', is_superadmin: 1, email: 'a295p@t.com' };
const PRODUCAO = { id: 29502, nome: 'Chao 295', role: 'usuario', modulos: ['almoxarifado'] };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n=== Etapa 295: o "Saiu de" no painel inicial (D (294) 1) ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const post = (u, b = {}) => request(app).post(u).send(b);
  const alm = await post(`${API}/almoxarifados`, { codigo: 'ALM295', nome: 'A295' });
  const loc = async (codigo) => {
    await post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A = await loc('A295'); const B = await loc('B295');
  const m = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo, controle_lote,
    controle_serie, permite_saldo_negativo, localizacao_padrao_id, custo_unitario) VALUES ('PS295','PS295','UN',0,1,0,0,0,?,1)`, [A.id])).lastID;
  const mov = async (tipo, q, extra = {}) => {
    const r = await post(`${API}/movimentacoes/v2`, { material_id: m, tipo, quantidade: q, motivo: 'teste 295', justificativa: 'teste 295',
      ...extra });
    assert.strictEqual(r.status, 201, `${tipo} de premissa: ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const e1 = await mov('ENTRADA', 3);
  await mov('ENTRADA', 5, { localizacao_destino_id: B.id });
  const s = await mov('SAIDA', 6);
  const painel = async () => {
    const r = await request(app).get(`${API}/dashboard`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const texto = (p) => p.map((x) => `${x.padrao ? 'padrao' : (x.codigo || 'sem')} ${x.quantidade}`).join(' · ');

  await test('[RN-295.03] o painel: a Saida automatica de 6 com A 3 e B 5 diz A 3 · B 3; a Entrada, [] (antes: sem `prateleiras`)', async () => {
    const ult = new Map((await painel()).ultimasMovimentacoes.map((x) => [x.id, x]));
    assert.ok(ult.has(s) && ult.has(e1), 'os movimentos fora das ultimas');
    assert.ok(Array.isArray(ult.get(s).prateleiras), 'a Saida do painel nao tem `prateleiras`');
    assert.strictEqual(texto(ult.get(s).prateleiras), 'A295 3 · B295 3');
    assert.strictEqual(ult.get(s).prateleiras[0].localizacao_id, A.id);
    assert.deepStrictEqual(ult.get(e1).prateleiras, [], 'a Entrada nao tem baixa');
  });

  await test('[RN-295.03] paridade: o Ajuste do total e a Saida, campo a campo iguais ao GET /movimentacoes', async () => {
    const aj = await mov('AJUSTE', 1); // total 2 -> 1 (A 0, B 2)
    const ult = new Map((await painel()).ultimasMovimentacoes.map((x) => [x.id, x]));
    const r = await request(app).get(`${API}/movimentacoes`).query({ material_id: m });
    assert.strictEqual(r.status, 200);
    const tela = new Map(r.body.map((x) => [x.id, x]));
    assert.ok(ult.has(aj), 'o Ajuste fora das ultimas');
    for (const id of [s, aj, e1]) assert.deepStrictEqual(ult.get(id).prateleiras, tela.get(id).prateleiras, `movimento ${id}`);
    assert.ok(tela.get(aj).prateleiras.length > 0, 'premissa: o Ajuste da tela tem registro');
  });

  await test('[RN-295.07] sem gate novo: quem abre o painel (chao de fabrica, so o modulo) continua abrindo, com o "Saiu de"', async () => {
    setUser(PRODUCAO);
    const r = await request(app).get(`${API}/dashboard`);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const saida = r.body.ultimasMovimentacoes.find((x) => x.id === s);
    assert.strictEqual(texto(saida.prateleiras), 'A295 3 · B295 3');
  });

  await test('[RN-295.06] a leitura das prateleiras falhando: 200, o resto do painel intacto, `prateleiras: []`', async () => {
    await dbRun(db, 'ALTER TABLE ajuste_linhas_drenadas_almoxarifado RENAME TO ajuste_linhas_drenadas_fora_295');
    const erros = []; const orig = console.error;
    console.error = (...a) => { erros.push(a.join(' ')); };
    let body;
    try { body = await painel(); } finally { console.error = orig; }
    await dbRun(db, 'ALTER TABLE ajuste_linhas_drenadas_fora_295 RENAME TO ajuste_linhas_drenadas_almoxarifado');
    assert.ok(body.ultimasMovimentacoes.length >= 3, 'as ultimas sumiram');
    assert.ok(body.ultimasMovimentacoes.every((x) => Array.isArray(x.prateleiras) && x.prateleiras.length === 0), 'prateleiras nao zeradas');
    assert.ok(Array.isArray(body.graficoMovimentacoes), 'a leitura seguinte (grafico) nao rodou');
    assert.ok(erros.some((x) => x.includes('painel')), `o erro nao foi ao log: ${erros.join(' | ')}`);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  terminou = true;
  process.exit(failed ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
