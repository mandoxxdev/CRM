/**
 * Etapa 352 — o motivo da lista na conclusao da contagem do inventario (feature 01, D (341) 1, 6a fatia).
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa352-motivo-da-lista-no-inventario.md
 *
 * Tudo pela rota HTTP (`/conferencias/:id/concluir`, o cadastro de motivos e a obrigatoria); o banco so monta o material e confere o livro.
 *  RN-352.01 o cadastro aceita AJUSTE_INVENTARIO; /tipos com 19
 *  RN-352.02 concluir com aplicar_ajustes e motivo_id grava, em CADA AJUSTE_INVENTARIO, o id, o motivo fixo e "Nome — justificativa"
 *  RN-352.03 recusas (400, nada ajustado, conferencia ABERTO)
 *  RN-352.04 sem motivo_id, como antes
 *  RN-352.05 a escolha da lista obrigatoria vale para AJUSTE_INVENTARIO (so com aplicar_ajustes)
 *  RN-352.06 Historico, Movimentacoes por motivo e Ajustes por motivo encontram o ajuste
 *
 * Executar: cd server && node tests/api/motivoDoInventario.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { TIPOS_MOVIMENTO_ROTA } = require('../../services/almoxarifado/schemas');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 352, nome: 'Admin E352', role: 'admin', is_superadmin: 1, email: 'e352@test.com' };
const GESTOR = { id: 3521, nome: 'Gestor E352', role: 'usuario', perfil_almoxarifado: 'GESTOR', email: 'g352@test.com' };
const ALMOXARIFE = { id: 3522, nome: 'Almoxarife E352', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'a352@test.com' };
const URL_MOT = '/api/almoxarifado/motivos-movimentacao';
const CONF = '/api/almoxarifado/conferencias';

let seq = 0;
const uniq = (p) => `${p}-${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 352: motivo da lista na conclusao do inventario ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  setUser({ ...ADMIN });

  // Cada cenario desativa os materiais dos anteriores: a conferencia sem filtro pega todo material ativo.
  async function novoCenario(quantidades) {
    await dbRun(db, "UPDATE materiais_almoxarifado SET ativo = 0 WHERE codigo LIKE 'E352-%'");
    const mats = [];
    for (const q of quantidades) {
      const m = await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo)
        VALUES (?,?,?,?,1)`, [uniq('E352-M'), 'Material E352', 'UN', q]);
      mats.push(m.lastID);
    }
    const c = await request(app).post(CONF).send({ tolerancia_percentual: 1000 });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    for (const id of mats) {
      const item = await dbGet(db, 'SELECT * FROM itens_conferencia_almoxarifado WHERE conferencia_id = ? AND material_id = ?', [c.body.id, id]);
      assert.ok(item, 'o material nao entrou na conferencia');
      const q = Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_atual);
      const r = await request(app).put(`${CONF}/${c.body.id}/item/${item.id}`).send({ quantidade_contada: q - 1 });
      assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    }
    return { conf: c.body, mats };
  }
  const concluir = (id, body) => request(app).put(`${CONF}/${id}/concluir`).send(body);
  const ajustes = (materialId) => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'AJUSTE_INVENTARIO' ORDER BY id", [materialId]);
  const confDoBanco = (id) => dbGet(db, 'SELECT * FROM conferencias_almoxarifado WHERE id = ?', [id]);
  const saldo = async (id) => Number((await dbGet(db, 'SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?', [id])).quantidade_atual);

  const criarMotivo = async (nome, tipos) => {
    const r = await request(app).post(URL_MOT).send({ nome, tipos });
    assert.strictEqual(r.status, 201, `${nome}: ${JSON.stringify(r.body)}`);
    return r.body;
  };

  let motInv = null;
  let motAjuste = null;
  let motInativo = null;

  await test('RN-352.01 o cadastro aceita AJUSTE_INVENTARIO; ?tipo= lista; /tipos com 19 (AJUSTE_INVENTARIO por ultimo)', async () => {
    motInv = await criarMotivo('Erro de contagem E352', ['AJUSTE_INVENTARIO']);
    assert.deepStrictEqual(motInv.tipos, ['AJUSTE_INVENTARIO']);
    motAjuste = await criarMotivo('Avulso E352', ['AJUSTE']);
    motInativo = await criarMotivo('Antigo E352', ['AJUSTE_INVENTARIO']);
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${motInativo.id}`)).status, 200);
    const l = await request(app).get(`${URL_MOT}?tipo=AJUSTE_INVENTARIO`);
    assert.strictEqual(l.status, 200, JSON.stringify(l.body));
    assert.deepStrictEqual(l.body.map((m) => m.id), [motInv.id]);
    const t = await request(app).get(`${URL_MOT}/tipos`);
    assert.deepStrictEqual(t.body, [...TIPOS_MOVIMENTO_ROTA, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']);
    assert.strictEqual(t.body.length, 19);
  });

  let ajusteComMotivo = null;

  await test('RN-352.02 concluir com motivo_id grava, em CADA ajuste, o id, o motivo fixo e "Nome — justificativa"', async () => {
    const { conf, mats } = await novoCenario([10, 20]);
    setUser({ ...GESTOR });
    let r;
    try { r = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: '  recontado no turno  ', motivo_id: motInv.id }); } finally { setUser({ ...ADMIN }); }
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.ajustesAplicados, 2, JSON.stringify(r.body));
    for (const [i, id] of mats.entries()) {
      const [a] = await ajustes(id);
      assert.ok(a, `o material ${i} nao ganhou AJUSTE_INVENTARIO`);
      assert.strictEqual(a.motivo_id, motInv.id, `o ajuste ${i} nao levou o id`);
      assert.strictEqual(a.motivo, `Ajuste de conferência ${conf.numero}`);
      assert.strictEqual(a.justificativa, 'Erro de contagem E352 — recontado no turno');
      assert.strictEqual(a.referencia, conf.numero);
    }
    assert.strictEqual(await saldo(mats[0]), 9);
    assert.strictEqual(await saldo(mats[1]), 19);
    const c = await confDoBanco(conf.id);
    assert.strictEqual(c.status, 'CONCLUIDO');
    assert.strictEqual(c.justificativa_ajuste, '  recontado no turno  ', 'a conferencia guarda a justificativa como digitada');
    [ajusteComMotivo] = await ajustes(mats[0]);
  });

  await test('RN-352.03 recusas (400): as literais da Etapa 66 e o motivo sem aplicar; nada ajustado, conferencia ABERTO', async () => {
    const { conf, mats } = await novoCenario([10]);
    const casos = [
      [{ aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: 'abc' }, 'motivo_id deve ser um número inteiro positivo'],
      [{ aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: 0 }, 'motivo_id deve ser um número inteiro positivo'],
      [{ aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: 999999 }, 'Motivo de movimentação não encontrado'],
      [{ aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: motInativo.id }, `O motivo "${motInativo.nome}" está desativado`],
      [{ aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: motAjuste.id },
        `O motivo "${motAjuste.nome}" não serve para movimentação do tipo AJUSTE_INVENTARIO`],
      [{ aplicar_ajustes: false, motivo_id: motInv.id }, 'O motivo da lista só vale ao aplicar os ajustes'],
      [{ motivo_id: motInv.id }, 'O motivo da lista só vale ao aplicar os ajustes'],
      // a justificativa continua primeiro
      [{ aplicar_ajustes: true, justificativa_ajuste: 'abc', motivo_id: 'abc' }, 'Justificativa deve ter pelo menos 5 caracteres'],
    ];
    for (const [body, msg] of casos) {
      const r = await concluir(conf.id, body);
      assert.strictEqual(r.status, 400, `${JSON.stringify(body)} -> ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, msg, `${JSON.stringify(body)} veio ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual((await confDoBanco(conf.id)).status, 'ABERTO', 'uma recusa concluiu a conferencia');
    assert.strictEqual((await ajustes(mats[0])).length, 0, 'uma recusa gravou ajuste');
    assert.strictEqual(await saldo(mats[0]), 10);
    // o 403 de ajustar_estoque (o almoxarife conta mas nao ajusta) vem antes do motivo
    setUser({ ...ALMOXARIFE });
    let p;
    try { p = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: 'abc' }); } finally { setUser({ ...ADMIN }); }
    assert.strictEqual(p.status, 403, JSON.stringify(p.body));
  });

  await test('RN-352.04 sem motivo_id (ausente ou null) e como antes', async () => {
    const { conf, mats } = await novoCenario([10]);
    const r = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: 'sem lista e352', motivo_id: null });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const [a] = await ajustes(mats[0]);
    assert.strictEqual(a.motivo_id, null);
    assert.strictEqual(a.motivo, `Ajuste de conferência ${conf.numero}`);
    assert.strictEqual(a.justificativa, 'sem lista e352');
  });

  await test('RN-352.05 a escolha da lista obrigatoria vale para AJUSTE_INVENTARIO (so ao aplicar ajustes)', async () => {
    const obrig = (tipos) => request(app).put(`${URL_MOT}/obrigatorios`).send({ tipos });
    // Etapa 360 (B1778): ESTORNO passou a ser marcavel; o tipo de fora e agora o SUCATA (tipo dedicado, nao e da rota nem do cadastro).
    const recusaFora = await obrig(['AJUSTE_INVENTARIO', 'SUCATA']);
    assert.strictEqual(recusaFora.status, 400, JSON.stringify(recusaFora.body));
    assert.strictEqual(recusaFora.body.error, 'Tipo de movimentação inválido para motivo: SUCATA');
    const ok = await obrig(['AJUSTE_INVENTARIO', 'SAIDA']);
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    assert.deepStrictEqual(ok.body.tipos, ['SAIDA', 'AJUSTE_INVENTARIO']);
    assert.deepStrictEqual((await request(app).get(`${URL_MOT}/obrigatorios`)).body.tipos, ['SAIDA', 'AJUSTE_INVENTARIO']);

    const { conf, mats } = await novoCenario([10]);
    const sem = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: 'conferido' });
    assert.strictEqual(sem.status, 400, JSON.stringify(sem.body));
    assert.strictEqual(sem.body.error, 'Movimentação do tipo AJUSTE_INVENTARIO exige escolher o motivo da lista de motivos cadastrados');
    assert.strictEqual((await confDoBanco(conf.id)).status, 'ABERTO');
    assert.strictEqual((await ajustes(mats[0])).length, 0);

    // sem motivo ativo do tipo: a outra literal
    assert.strictEqual((await request(app).delete(`${URL_MOT}/${motInv.id}`)).status, 200);
    const semAtivo = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: 'conferido' });
    assert.strictEqual(semAtivo.body.error, 'Movimentação do tipo AJUSTE_INVENTARIO exige escolher o motivo da lista, mas não há motivo ativo para '
      + 'este tipo — cadastre um em Configurações → Motivos de Movimentação');
    assert.strictEqual((await request(app).put(`${URL_MOT}/${motInv.id}`).send({ ativo: 1 })).status, 200);

    const com = await concluir(conf.id, { aplicar_ajustes: true, justificativa_ajuste: 'conferido', motivo_id: motInv.id });
    assert.strictEqual(com.status, 200, JSON.stringify(com.body));
    assert.strictEqual((await ajustes(mats[0]))[0].motivo_id, motInv.id);

    // sem aplicar ajustes nao ha lancamento: a obrigatoria nao pega
    const outro = await novoCenario([10]);
    const fechar = await concluir(outro.conf.id, { aplicar_ajustes: false });
    assert.strictEqual(fechar.status, 200, JSON.stringify(fechar.body));
    assert.strictEqual(await saldo(outro.mats[0]), 10);
    assert.strictEqual((await obrig([])).status, 200);
  });

  await test('RN-352.06 Historico filtrado, Movimentacoes por motivo e Ajustes por motivo encontram o ajuste', async () => {
    const h = await request(app).get(`/api/almoxarifado/relatorios/historico-movimentacoes?motivo_id=${motInv.id}`);
    assert.strictEqual(h.status, 200, JSON.stringify(h.body));
    const linhas = Array.isArray(h.body) ? h.body : (h.body.dados || h.body.linhas || h.body.rows || []);
    assert.ok(linhas.some((l) => l.id === ajusteComMotivo.id), `o Historico nao trouxe o ajuste: ${JSON.stringify(h.body).slice(0, 300)}`);
    const mpm = await request(app).get('/api/almoxarifado/relatorios/movimentacoes-por-motivo');
    assert.strictEqual(mpm.status, 200, JSON.stringify(mpm.body));
    const lm = (Array.isArray(mpm.body) ? mpm.body : mpm.body.dados || mpm.body.linhas || [])
      .find((l) => l.motivo_id === motInv.id && l.tipo === 'AJUSTE_INVENTARIO');
    assert.ok(lm, `Movimentacoes por motivo sem a linha: ${JSON.stringify(mpm.body).slice(0, 400)}`);
    const apm = await request(app).get('/api/almoxarifado/relatorios/ajustes-por-motivo');
    assert.strictEqual(apm.status, 200, JSON.stringify(apm.body));
    const la = (Array.isArray(apm.body) ? apm.body : apm.body.dados || apm.body.linhas || [])
      .find((l) => l.motivo_id === motInv.id);
    assert.ok(la, `Ajustes por motivo sem a linha: ${JSON.stringify(apm.body).slice(0, 400)}`);
    assert.strictEqual(la.origem, 'Cadastro');
    assert.strictEqual(la.motivo, 'Erro de contagem E352');
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
