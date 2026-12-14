/**
 * Etapa 359 (T1, B33 b; RN-359.01 a 04, B1773/B1774) — o perfil Gestor le a trilha do inventario, so leitura.
 *
 * A trilha (`GET /api/almoxarifado/auditoria` e `/auditoria/opcoes`) exigia `configurar` (= so ADMINISTRADOR): o Gestor que conduz e conclui o
 * inventario nao via o proprio registro. Agora a acao `ler_trilha_inventario` (ADMINISTRADOR, GESTOR) abre as duas rotas SO para as linhas
 * `entidade = 'conferencia'` — o filtro e forcado no servidor, e pedir outra entidade e 403 (lista vazia pareceria "nada aconteceu").
 * Quem tem `configurar` le tudo, como antes. Os outros perfis: o 403 de antes, nomeando `configurar`.
 *
 * As linhas de conferencia nascem pela ROTA de verdade (abrir e cancelar uma conferencia); as de outras entidades, por INSERT.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa359-trilha-do-inventario-setores-e-configuracao.md
 * Executar: cd server && node tests/api/trilhaInventarioGestor.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const { ACAO_PERFIS, can } = require('../../services/almoxarifado/permissions');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const ADMIN = { id: 1, nome: 'Adm 359', role: 'admin', is_superadmin: 1, email: 'a359@t.com' };
const usuario = (id, perfil) => ({ id, nome: `U ${perfil || 'sem'}`, role: 'usuario', email: `u${id}@t.com`, ...(perfil ? { perfil_almoxarifado: perfil } : {}) });
const GESTOR = usuario(81, 'GESTOR');
const ADMINISTRADOR = usuario(80, 'ADMINISTRADOR');
const SEM_CONFIGURAR = [
  ['ALMOXARIFE', usuario(82, 'ALMOXARIFE')], ['COMPRAS', usuario(83, 'COMPRAS')], ['PRODUCAO', usuario(84, 'PRODUCAO')],
  ['ENGENHARIA', usuario(85, 'ENGENHARIA')], ['CONSULTA', usuario(86, 'CONSULTA')], ['QUALIDADE', usuario(87, 'QUALIDADE')],
  ['(sem perfil -> PRODUCAO)', usuario(88, null)],
];
const LITERAL_SO_INVENTARIO = 'Seu perfil lê só a trilha do inventário (conferências)';

(async () => {
  console.log('\n=== Etapa 359: o Gestor le a trilha do inventario (B33 b) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  const get = (u, q) => request(app).get(u).query(q || {});
  try {
    // ── preparo: uma conferencia aberta e cancelada pela rota (2 linhas de conferencia) + linhas de outras entidades ──
    setUser({ ...ADMIN });
    const mat = await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, custo_unitario, ativo)
      VALUES ('T359-1', 'Material trilha 359', 'UN', 10, 5, 1)`);
    const conf = await request(app).post('/api/almoxarifado/conferencias').send({});
    assert.strictEqual(conf.status, 201, JSON.stringify(conf.body));
    const confId = conf.body.id;
    const canc = await request(app).put(`/api/almoxarifado/conferencias/${confId}/cancelar`).send({ motivo: 'Aberta por engano 359' });
    assert.ok([200, 201].includes(canc.status), `cancelar: ${canc.status} ${JSON.stringify(canc.body)}`);
    await dbRun(db, `INSERT INTO auditoria_log_almoxarifado (entidade, entidade_id, acao, usuario_id, usuario_nome, dados_novos)
      VALUES ('material', ?, 'EDICAO', 99, 'Quem mexeu no custo', '{"custo_unitario":7}')`, [mat.lastID]);
    await dbRun(db, `INSERT INTO auditoria_log_almoxarifado (entidade, entidade_id, acao, usuario_id, usuario_nome)
      VALUES ('setor_permissao', 1, 'EDICAO', 98, 'Quem mexeu no acesso')`);
    // quem abriu a conferencia mexe depois em outra entidade: a opcao dele (o nome da linha mais recente) tem de vir da linha de conferencia
    await dbRun(db, `INSERT INTO auditoria_log_almoxarifado (entidade, entidade_id, acao, usuario_id, usuario_nome)
      VALUES ('material', ?, 'EDICAO', ?, 'Adm 359 depois')`, [mat.lastID, ADMIN.id]);
    const nConf = (await dbGet(db, "SELECT COUNT(*) AS n FROM auditoria_log_almoxarifado WHERE entidade = 'conferencia'")).n;
    const nOutras = (await dbGet(db, "SELECT COUNT(*) AS n FROM auditoria_log_almoxarifado WHERE entidade <> 'conferencia'")).n;

    await test('preparo: ha linhas de conferencia (pela rota) e de outras entidades', async () => {
      assert.ok(nConf >= 2, `conferencia: ${nConf}`);
      assert.ok(nOutras >= 2, `outras: ${nOutras}`);
    });

    await test('[RN-359.01] a acao ler_trilha_inventario e [ADMINISTRADOR, GESTOR]; o Gestor continua SEM configurar', async () => {
      assert.deepStrictEqual(ACAO_PERFIS.ler_trilha_inventario, ['ADMINISTRADOR', 'GESTOR']);
      assert.strictEqual(can(GESTOR, 'configurar'), false);
    });

    await test('[RN-359.01] GESTOR le a trilha: 200, SO as linhas de conferencia (sem filtro de entidade e com entidade=conferencia)', async () => {
      setUser({ ...GESTOR });
      for (const q of [{}, { entidade: 'conferencia' }, { entidade_id: confId }]) {
        // eslint-disable-next-line no-await-in-loop
        const r = await get('/api/almoxarifado/auditoria', q);
        assert.strictEqual(r.status, 200, `${JSON.stringify(q)}: ${r.status} ${JSON.stringify(r.body)}`);
        assert.ok(r.body.itens.length >= 2, `${JSON.stringify(q)}: trouxe ${r.body.itens.length}`);
        assert.deepStrictEqual([...new Set(r.body.itens.map((i) => i.entidade))], ['conferencia'], JSON.stringify(q));
        if (!q.entidade_id) assert.strictEqual(r.body.total, nConf);
      }
    });

    await test('[RN-359.02] GESTOR pedindo outra entidade: 403 com a frase, nunca lista vazia', async () => {
      setUser({ ...GESTOR });
      for (const entidade of ['material', 'setor_permissao', 'requisicao']) {
        // eslint-disable-next-line no-await-in-loop
        const r = await get('/api/almoxarifado/auditoria', { entidade });
        assert.strictEqual(r.status, 403, `${entidade}: ${r.status}`);
        assert.strictEqual(r.body.error, LITERAL_SO_INVENTARIO);
      }
    });

    await test('[RN-359.03] GESTOR nas opcoes dos filtros: so Conferencia, e as acoes e pessoas das linhas de conferencia', async () => {
      setUser({ ...GESTOR });
      const r = await get('/api/almoxarifado/auditoria/opcoes');
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
      assert.deepStrictEqual(r.body.entidades.map((e) => e.valor), ['conferencia']);
      const nomes = r.body.usuarios.map((u) => u.nome);
      assert.ok(!nomes.includes('Quem mexeu no custo') && !nomes.includes('Quem mexeu no acesso'), JSON.stringify(nomes));
      assert.deepStrictEqual(r.body.usuarios, [{ id: ADMIN.id, nome: ADMIN.nome }], 'quem abriu a conferencia aparece, com o nome da linha de conferencia');
      const verbos = r.body.acoes.flatMap((a) => a.verbos);
      assert.ok(verbos.includes('CANCELAMENTO'), JSON.stringify(verbos));
      assert.ok(!verbos.includes('EDICAO'), `EDICAO so existe fora da conferencia: ${JSON.stringify(verbos)}`);
    });

    await test('[RN-359.04] ADMINISTRADOR le tudo, como antes (lista e opcoes)', async () => {
      setUser({ ...ADMINISTRADOR });
      const r = await get('/api/almoxarifado/auditoria');
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.body.total, nConf + nOutras);
      const m = await get('/api/almoxarifado/auditoria', { entidade: 'material' });
      assert.strictEqual(m.status, 200);
      assert.strictEqual(m.body.itens.length, 2);
      const o = await get('/api/almoxarifado/auditoria/opcoes');
      assert.ok(o.body.entidades.map((e) => e.valor).includes('material'));
    });

    for (const [rotulo, u] of SEM_CONFIGURAR) {
      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-359.04] ${rotulo}: 403 nomeando configurar, na lista e nas opcoes`, async () => {
        setUser({ ...u });
        for (const url of ['/api/almoxarifado/auditoria', '/api/almoxarifado/auditoria/opcoes']) {
          // eslint-disable-next-line no-await-in-loop
          const r = await get(url, { entidade: 'conferencia' });
          assert.strictEqual(r.status, 403, `${url}: ${r.status}`);
          assert.strictEqual(r.body.error, 'Sem permissão para esta operação');
          assert.strictEqual(r.body.acao, 'configurar');
        }
      });
    }

    await test('[RN-359.01] so leitura: o Gestor continua sem as gravacoes de configuracao', async () => {
      setUser({ ...GESTOR });
      const r = await request(app).put('/api/almoxarifado/configuracoes').send({ dias_alerta: 10 });
      assert.strictEqual(r.status, 403, `${r.status} ${JSON.stringify(r.body)}`);
      const m = await get('/api/almoxarifado/minhas-permissoes');
      assert.strictEqual(m.body.acoes.ler_trilha_inventario, true);
      assert.strictEqual(m.body.acoes.configurar, false);
    });
  } finally {
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
