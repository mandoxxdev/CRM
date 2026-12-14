/**
 * Etapa 359 (T3, B41; RN-359.06, B1776) — a lista de setores de requisicao so diz QUANTAS regras de material cada setor tem para quem administra.
 *
 * `GET /api/almoxarifado/setores-requisicao` e lida pela tela de requisicao (o campo Departamento — qualquer usuario do modulo) e pela aba
 * Setores de Configuracoes (o administrador). Ate a 359 todo mundo recebia `qtd_permissoes`: da para saber quais setores tem lista de
 * materiais explicita e quais estao abertos — o mesmo reconhecimento que fez a leitura do mapa (`/:id/permissoes`) exigir administrador (B39).
 * Agora o campo so vai para quem passa no MESMO gate do mapa: `isSystemAdmin || canConfigureAlmox`.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa359-trilha-do-inventario-setores-e-configuracao.md
 * Executar: cd server && node tests/api/setoresContagemSoAdmin.api.test.js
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

const COM_CONTAGEM = [
  ['Super Administrador', { id: 1, nome: 'Super', role: 'usuario', is_superadmin: 1, email: 's@t.com' }],
  ['administrador do sistema (role admin)', { id: 2, nome: 'Admin sistema', role: 'admin', email: 'as@t.com' }],
  ['administrador do modulo', { id: 3, nome: 'Admin modulo', role: 'usuario', admin_modulos: '["almoxarifado"]', email: 'am@t.com' }],
  ['perfil ADMINISTRADOR', { id: 4, nome: 'Perfil adm', role: 'usuario', perfil_almoxarifado: 'ADMINISTRADOR', email: 'pa@t.com' }],
];
const SEM_CONTAGEM = [
  ['GESTOR', { id: 5, nome: 'Gestor', role: 'usuario', perfil_almoxarifado: 'GESTOR', email: 'g@t.com' }],
  ['ALMOXARIFE', { id: 6, nome: 'Almox', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'al@t.com' }],
  ['sem perfil (PRODUCAO)', { id: 7, nome: 'Chao', role: 'usuario', email: 'c@t.com' }],
  ['administrador de OUTRO modulo', { id: 8, nome: 'Admin compras', role: 'usuario', admin_modulos: '["compras"]', email: 'ac@t.com' }],
];

(async () => {
  console.log('\n=== Etapa 359: a contagem dos setores so para quem administra (B41) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...COM_CONTAGEM[0][1] } });
  const listar = async (u) => { setUser({ ...u }); return request(app).get('/api/almoxarifado/setores-requisicao'); };
  try {
    // preparo: a lista semeada + uma regra num setor (a contagem 1 tem de aparecer para quem administra)
    const primeira = await listar(COM_CONTAGEM[0][1]);
    assert.strictEqual(primeira.status, 200, JSON.stringify(primeira.body));
    const setor = primeira.body[0];
    const fam = await dbRun(db, "INSERT INTO familias_material_almoxarifado (nome, codigo) VALUES ('Fam 359', 'F359')");
    await dbRun(db, 'INSERT INTO setor_material_permitido (setor_id, familia_id) VALUES (?, ?)', [setor.id, fam.lastID]);
    const n = (await dbGet(db, 'SELECT COUNT(*) AS n FROM setor_material_permitido WHERE setor_id = ?', [setor.id])).n;

    for (const [rotulo, u] of COM_CONTAGEM) {
      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-359.06] ${rotulo}: a lista traz qtd_permissoes (o setor com regra diz ${n})`, async () => {
        const r = await listar(u);
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.ok(r.body.length >= 2, 'a lista semeada');
        assert.ok(r.body.every((s) => typeof s.qtd_permissoes === 'number'), JSON.stringify(r.body[0]));
        assert.strictEqual(r.body.find((s) => s.id === setor.id).qtd_permissoes, n);
      });
    }

    for (const [rotulo, u] of SEM_CONTAGEM) {
      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-359.06] ${rotulo}: a lista vem (nome e id para o Departamento) SEM qtd_permissoes`, async () => {
        const r = await listar(u);
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.ok(r.body.length >= 2, 'a lista continua vindo');
        assert.ok(r.body.every((s) => s.id && s.nome), 'id e nome em cada setor');
        assert.ok(r.body.every((s) => !('qtd_permissoes' in s)), JSON.stringify(r.body.find((s) => 'qtd_permissoes' in s)));
      });
    }
  } finally {
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
