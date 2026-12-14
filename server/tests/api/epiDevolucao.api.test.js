/**
 * Etapa 362 (RN-362.01 a 10; B1790 a B1797) — a devolucao de EPI.
 *
 * - `POST /api/almoxarifado/epi/entregas/:id/devolucao` (`entregar_epi`): a entrega inteira volta para a QUARENTENA — as duas pernas da
 *   devolucao comum (ENTRADA_DEVOLUCAO + BLOQUEIO) com a referencia `DEVEPI-…`, sob uma trava do material — e a devolucao fica numa tabela
 *   propria, append-only, gravada por `INSERT … WHERE NOT EXISTS`.
 * - A ficha devolve `devolvido_em`; o alerta de troca deixa de mostrar a entrega devolvida.
 * - A saida da entrega continua recusada no estorno e na devolucao comum; as pernas da devolucao de EPI nao se estornam pelo livro.
 * - Corridas no molde do CLAUDE.md: o gancho so SINALIZA e SEGURA a gravacao; o gesto concorrente e disparado do contexto do TESTE.
 *
 * Executar: cd server && node tests/api/epiDevolucao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { wrapDatabase } = require('../../services/sqliteConcurrency');
const stockService = require('../../services/almoxarifado/stockService');
const diaLocal = require('../../services/diaLocal');

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e && e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
  }
}

const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const ALMOXARIFE = { id: 3621, nome: 'Almox E362', role: 'user', email: 'a362@test.com', perfil_almoxarifado: 'ALMOXARIFE' };
const COMPRAS = { id: 3622, nome: 'Compras E362', role: 'user', email: 'c362@test.com', perfil_almoxarifado: 'COMPRAS' };
const GESTOR = { id: 3623, nome: 'Gestor E362', role: 'user', email: 'g362@test.com', perfil_almoxarifado: 'GESTOR' };
const PRODUCAO = { id: 3624, nome: 'Prod E362', role: 'user', email: 'p362@test.com' };

const MSG_ESTORNO_SAIDA = 'Saída de entrega de EPI não pode ser estornada pelo livro — a ficha do colaborador continuaria dizendo que recebeu';
const MSG_DEVOLUCAO_SAIDA = 'Saída de entrega de EPI não pode ser devolvida — a ficha do colaborador continuaria dizendo que recebeu';
const MSG_ESTORNO_PERNA = 'Movimento da devolução de EPI não pode ser estornado pelo livro — a ficha do colaborador continuaria dizendo que devolveu';
const dataBr = (iso) => { const d = diaLocal.hojeLocalISO(new Date(iso)); return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; };

(async () => {
  const t = await createTestApp({ user: ADMIN });
  const { app, db, setUser } = t;
  wrapDatabase(db);
  const epiService = require('../../services/almoxarifado/epiService');
  const epiTroca = require('../../services/almoxarifado/epiTroca');

  let seq = 0;
  const criarEpi = async ({ dias = null, qtd = 10 } = {}) => {
    seq += 1;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, categoria, quantidade_atual, ativo, ca_numero, ca_validade,
      epi_dias_uso) VALUES (?, ?, 'EPIs', 0, 1, ?, '2099-01-01', ?)`, [`EPI-362-${seq}`, `Luva 362 ${seq}`, `CA-362-${seq}`, dias])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'ENTRADA', quantidade: qtd, justificativa: 'carga' });
    return id;
  };
  const criarColab = async () => {
    seq += 1;
    return (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES (?, ?, ?, 'ativo', 'Solda')",
      [`Colab 362 ${seq}`, `M-362-${seq}`, String(36200000000 + seq)])).lastID;
  };
  const entregar = async (colabId, materialId, quantidade = 2) => {
    setUser(ADMIN);
    const c = await dbGet(db, 'SELECT matricula FROM colaboradores WHERE id = ?', [colabId]);
    const r = await request(app).post('/api/almoxarifado/epi/entregas')
      .field('colaborador_id', String(colabId)).field('material_id', String(materialId)).field('quantidade', String(quantidade))
      .field('confirmacao_matricula', c.matricula)
      .attach('assinatura', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    assert.strictEqual(r.status, 201, `entrega: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const devolver = (entregaId, user = ADMIN, corpo = {}) => {
    setUser(user);
    return request(app).post(`/api/almoxarifado/epi/entregas/${entregaId}/devolucao`).send(corpo);
  };
  const saldo = async (materialId) => {
    const m = await dbGet(db, 'SELECT quantidade_atual AS fisico, COALESCE(quantidade_bloqueada, 0) AS bloqueado FROM materiais_almoxarifado WHERE id = ?',
      [materialId]);
    return { fisico: Number(m.fisico), bloqueado: Number(m.bloqueado) };
  };
  const pernas = (numero) => dbAll(db, 'SELECT id, tipo, quantidade, cancelado, documento_vinculado, justificativa FROM movimentacoes_almoxarifado WHERE referencia = ? ORDER BY id',
    [numero]);
  const devolucoesDa = async (entregaId) => (await dbGet(db, 'SELECT COUNT(*) AS c FROM devolucoes_epi_almoxarifado WHERE entrega_id = ?',
    [entregaId])).c;
  const limparGanchos = () => { epiService.ganchos.antesDaGravacaoDaDevolucao = null; };

  // ── RN-362.01: quem pode ──────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.01] PRODUCAO, COMPRAS e GESTOR -> 403 e nada gravado; ALMOXARIFE devolve (201)', async () => {
    const mat = await criarEpi();
    const col = await criarColab();
    const e = await entregar(col, mat);
    for (const u of [PRODUCAO, COMPRAS, GESTOR]) {
      const r = await devolver(e.id, u);
      assert.strictEqual(r.status, 403, `${u.nome}: ${r.status} ${JSON.stringify(r.body)}`);
    }
    assert.strictEqual(await devolucoesDa(e.id), 0);
    assert.deepStrictEqual(await saldo(mat), { fisico: 8, bloqueado: 0 });
    const ok = await devolver(e.id, ALMOXARIFE);
    assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
  });

  // ── RN-362.02: a devolucao total para a quarentena ───────────────────────────────────────────────────────────────────────────
  let entregaFicha; let colabFicha; let matFicha; let devFicha;
  await test('[RN-362.02] devolucao total: fisico +2, bloqueado +2 (quarentena), duas pernas DEVEPI- e a resposta do contrato', async () => {
    matFicha = await criarEpi({ dias: 30 });
    colabFicha = await criarColab();
    entregaFicha = await entregar(colabFicha, matFicha, 2);
    assert.deepStrictEqual(await saldo(matFicha), { fisico: 8, bloqueado: 0 });
    const r = await devolver(entregaFicha.id, ADMIN, { observacao: 'Luva rasgada no dedo' });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    devFicha = r.body;
    assert.deepStrictEqual(Object.keys(r.body).sort(), ['devolvido_em', 'entrega_id', 'entrega_numero', 'id', 'movimentacao_bloqueio_id',
      'movimentacao_entrada_id', 'numero', 'quantidade'].sort());
    assert.ok(/^DEVEPI-/.test(r.body.numero), r.body.numero);
    assert.strictEqual(r.body.entrega_id, entregaFicha.id);
    assert.strictEqual(r.body.entrega_numero, entregaFicha.numero);
    assert.strictEqual(r.body.quantidade, 2);
    assert.deepStrictEqual(await saldo(matFicha), { fisico: 10, bloqueado: 2 }, 'o EPI voltou bloqueado: o disponivel nao muda');
    const ps = await pernas(r.body.numero);
    assert.deepStrictEqual(ps.map((p) => [p.tipo, Number(p.quantidade), Number(p.cancelado || 0)]),
      [['ENTRADA_DEVOLUCAO', 2, 0], ['BLOQUEIO', 2, 0]]);
    assert.deepStrictEqual([r.body.movimentacao_entrada_id, r.body.movimentacao_bloqueio_id], ps.map((p) => p.id));
    assert.strictEqual(ps[0].documento_vinculado, entregaFicha.numero);
    assert.strictEqual(ps[0].justificativa, `Devolução de EPI ${entregaFicha.numero}`, 'sem o nome do colaborador (Etapa 181)');
    const linha = await dbGet(db, 'SELECT * FROM devolucoes_epi_almoxarifado WHERE id = ?', [r.body.id]);
    assert.strictEqual(linha.observacao, 'Luva rasgada no dedo');
    assert.strictEqual(linha.devolvido_por_nome, 'Admin Teste');
    assert.strictEqual(Number(linha.movimentacao_entrada_id), ps[0].id);
  });

  // ── RN-362.03: uma vez so ─────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.03] a segunda devolucao da mesma entrega -> 409 com a data, nada no livro nem no saldo', async () => {
    const r = await devolver(entregaFicha.id);
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, `A entrega ${entregaFicha.numero} já foi devolvida em ${dataBr(devFicha.devolvido_em)}`);
    assert.strictEqual(await devolucoesDa(entregaFicha.id), 1);
    assert.deepStrictEqual(await saldo(matFicha), { fisico: 10, bloqueado: 2 });
    const doLivro = await dbGet(db, "SELECT COUNT(*) AS c FROM movimentacoes_almoxarifado WHERE referencia LIKE 'DEVEPI-%' AND material_id = ?",
      [matFicha]);
    assert.strictEqual(doLivro.c, 2);
  });

  await test('[RN-362.03] corrida: a segunda devolucao disparada (do teste) enquanto a primeira segura a gravacao -> 409, uma devolucao so', async () => {
    const mat = await criarEpi();
    const col = await criarColab();
    const e = await entregar(col, mat, 3);
    let soltar; const segura = new Promise((res) => { soltar = res; });
    let sinal; const chegou = new Promise((res) => { sinal = res; });
    epiService.ganchos.antesDaGravacaoDaDevolucao = async () => { sinal(); await segura; };
    try {
      const primeira = devolver(e.id).then((r) => r);
      await chegou;
      limparGanchos();
      setUser(ADMIN);
      const segunda = request(app).post(`/api/almoxarifado/epi/entregas/${e.id}/devolucao`).send({}).then((r) => r);
      await new Promise((res) => setTimeout(res, 60));
      soltar();
      const [r1, r2] = await Promise.all([primeira, segunda]);
      assert.strictEqual(r1.status, 201, JSON.stringify(r1.body));
      assert.strictEqual(r2.status, 409, JSON.stringify(r2.body));
      assert.ok(/já foi devolvida em/.test(r2.body.error), r2.body.error);
    } finally { limparGanchos(); soltar(); }
    assert.strictEqual(await devolucoesDa(e.id), 1);
    const livro = await dbAll(db, "SELECT tipo FROM movimentacoes_almoxarifado WHERE material_id = ? AND (referencia LIKE 'DEVEPI-%' OR tipo = 'ESTORNO') ORDER BY id",
      [mat]);
    assert.deepStrictEqual(livro.map((l) => l.tipo), ['ENTRADA_DEVOLUCAO', 'BLOQUEIO'], 'a segunda nao moveu nada (nem perna, nem estorno)');
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 3 });
  });

  // ── RN-362.04: a ficha e a tabela append-only ──────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.04] a ficha devolve devolvido_em (instante da devolucao) na devolvida e null na outra', async () => {
    const outra = await entregar(colabFicha, matFicha, 1);
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/epi/ficha/${colabFicha}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const porId = Object.fromEntries(r.body.entregas.map((x) => [x.id, x]));
    assert.strictEqual(porId[entregaFicha.id].devolvido_em, devFicha.devolvido_em);
    assert.strictEqual(porId[outra.id].devolvido_em, null);
    assert.ok(Object.prototype.hasOwnProperty.call(porId[outra.id], 'devolvido_em'));
  });

  await test('[RN-362.04] a devolucao e append-only: UPDATE e DELETE abortam', async () => {
    await assert.rejects(() => dbRun(db, 'UPDATE devolucoes_epi_almoxarifado SET observacao = ? WHERE id = ?', ['x', devFicha.id]),
      /nao pode ser alterada/);
    await assert.rejects(() => dbRun(db, 'DELETE FROM devolucoes_epi_almoxarifado WHERE id = ?', [devFicha.id]), /nao pode ser alterada/);
    assert.strictEqual(await devolucoesDa(entregaFicha.id), 1);
  });

  // ── RN-362.05: o alerta de troca ─────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.05] a entrega vencida sai do alerta de troca depois de devolvida (e a nao devolvida continua)', async () => {
    const mat = await criarEpi({ dias: 1 });
    const colA = await criarColab();
    const colB = await criarColab();
    const eA = await entregar(colA, mat, 1);
    const eB = await entregar(colB, mat, 1);
    const daqui = diaLocal.somarDiasISO(diaLocal.hojeLocalISO(), 5);
    const antes = await epiTroca.listarTrocasDeEpi(db, { dias: 0, hoje: daqui });
    assert.ok(antes.some((l) => l.entrega_id === eA.id), 'A vencida no alerta antes da devolucao');
    assert.ok(antes.some((l) => l.entrega_id === eB.id), 'B vencida no alerta');
    assert.strictEqual((await devolver(eA.id)).status, 201);
    const depois = await epiTroca.listarTrocasDeEpi(db, { dias: 0, hoje: daqui });
    assert.ok(!depois.some((l) => l.entrega_id === eA.id), 'a devolvida saiu do alerta');
    assert.ok(depois.some((l) => l.entrega_id === eB.id), 'a nao devolvida continua');
  });

  // ── RN-362.06: a saida da entrega continua recusada ──────────────────────────────────────────────────────────────────────────
  await test('[RN-362.06] a saida da entrega devolvida: estorno e devolucao comum continuam recusados (literais de antes), saldo intacto', async () => {
    setUser(ADMIN);
    const est = await request(app).post(`/api/almoxarifado/movimentacoes/${entregaFicha.movimentacao_id}/cancelar`).send({ motivo: 'engano' });
    assert.strictEqual(est.status, 400, JSON.stringify(est.body));
    assert.strictEqual(est.body.error, MSG_ESTORNO_SAIDA);
    const dev = await request(app).post('/api/almoxarifado/devolucoes').send({
      material_id: matFicha, quantidade: 1, motivo: 'NAO_UTILIZADO', destino: 'ESTOQUE', movimentacao_saida_id: entregaFicha.movimentacao_id,
    });
    assert.strictEqual(dev.status, 400, JSON.stringify(dev.body));
    assert.strictEqual(dev.body.error, MSG_DEVOLUCAO_SAIDA);
    const s = await saldo(matFicha);
    assert.strictEqual(s.bloqueado, 2);
  });

  // ── RN-362.07: as pernas nao se estornam; a referencia e reservada; corrida ────────────────────────────────────────────────────
  await test('[RN-362.07] estornar a ENTRADA_DEVOLUCAO ou o BLOQUEIO da devolucao de EPI -> 400 com a literal, nada muda', async () => {
    const antes = await saldo(matFicha);
    setUser(ADMIN);
    for (const id of [devFicha.movimentacao_entrada_id, devFicha.movimentacao_bloqueio_id]) {
      const r = await request(app).post(`/api/almoxarifado/movimentacoes/${id}/cancelar`).send({ motivo: 'engano' });
      assert.strictEqual(r.status, 400, `${id}: ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, MSG_ESTORNO_PERNA);
      assert.strictEqual(Number((await dbGet(db, 'SELECT cancelado FROM movimentacoes_almoxarifado WHERE id = ?', [id])).cancelado || 0), 0);
    }
    assert.deepStrictEqual(await saldo(matFicha), antes);
  });

  await test('[RN-362.07] a referencia DEVEPI- digitada noutra porta (Entrada avulsa / Bloqueio) -> 400, nada gravado', async () => {
    const mat = await criarEpi();
    for (const tipo of ['ENTRADA', 'BLOQUEIO']) {
      await assert.rejects(() => stockService.registrarMovimentacao(db, ADMIN, { material_id: mat, tipo, quantidade: 1,
        referencia: 'DEVEPI-FALSA', justificativa: 'x' }), (e) => {
        assert.strictEqual(e.status, 400);
        assert.strictEqual(e.message, 'A referência DEVEPI-FALSA é reservada às devoluções de EPI — ela só é registrada pela devolução na ficha de EPI.');
        return true;
      });
    }
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 0 });
  });

  await test('[RN-362.07] corrida: o estorno da entrada disparado (do teste) enquanto a devolucao segura a gravacao -> recusado, saldo fecha', async () => {
    const mat = await criarEpi();
    const col = await criarColab();
    const e = await entregar(col, mat, 2);
    let soltar; const segura = new Promise((res) => { soltar = res; });
    let sinal; const chegou = new Promise((res) => { sinal = res; });
    epiService.ganchos.antesDaGravacaoDaDevolucao = async ({ movimentacaoEntradaId }) => { sinal(movimentacaoEntradaId); await segura; };
    let estorno;
    try {
      const dev = devolver(e.id).then((r) => r);
      const entradaId = await chegou;
      limparGanchos();
      setUser(ADMIN);
      estorno = request(app).post(`/api/almoxarifado/movimentacoes/${entradaId}/cancelar`).send({ motivo: 'engano' }).then((r) => r);
      await new Promise((res) => setTimeout(res, 60));
      soltar();
      const [rd, re] = await Promise.all([dev, estorno]);
      assert.strictEqual(rd.status, 201, JSON.stringify(rd.body));
      assert.strictEqual(re.status, 400, JSON.stringify(re.body));
      assert.strictEqual(re.body.error, MSG_ESTORNO_PERNA);
    } finally { limparGanchos(); soltar(); }
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 2 }, 'o EPI devolvido continua no fisico e bloqueado');
    const est = await dbGet(db, "SELECT COUNT(*) AS c FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'ESTORNO'", [mat]);
    assert.strictEqual(est.c, 0);
  });

  // ── RN-362.08: compensacao ───────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.08] a gravacao falha depois das pernas -> as duas estornadas, nada da devolucao, saldo de volta, 500 literal; depois devolve', async () => {
    const mat = await criarEpi();
    const col = await criarColab();
    const e = await entregar(col, mat, 2);
    epiService.ganchos.antesDaGravacaoDaDevolucao = async () => { throw new Error('falha simulada'); };
    let r;
    try { r = await devolver(e.id); } finally { limparGanchos(); }
    assert.strictEqual(r.status, 500, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'Não foi possível gravar a devolução de EPI — nada foi gravado: o EPI voltou a constar como entregue. '
      + 'Pode tentar de novo. (falha simulada)');
    assert.strictEqual(await devolucoesDa(e.id), 0);
    assert.deepStrictEqual(await saldo(mat), { fisico: 8, bloqueado: 0 });
    const ps = await dbAll(db, "SELECT tipo, cancelado FROM movimentacoes_almoxarifado WHERE material_id = ? AND referencia LIKE 'DEVEPI-%' ORDER BY id",
      [mat]);
    assert.deepStrictEqual(ps.map((p) => [p.tipo, Number(p.cancelado)]), [['ENTRADA_DEVOLUCAO', 1], ['BLOQUEIO', 1], ['ESTORNO', 0], ['ESTORNO', 0]],
      'as duas pernas estornadas pela compensacao');
    const ok = await devolver(e.id);
    assert.strictEqual(ok.status, 201, `a nova tentativa passa: ${JSON.stringify(ok.body)}`);
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 2 });
  });

  // ── RN-362.09: recusas ───────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.09] entrega inexistente -> 404; observacao > 500 -> 400; EPI hoje com serie/lote -> 400; nada gravado', async () => {
    let r = await devolver(99999999);
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.body.error, 'Entrega de EPI #99999999 não encontrada');
    const mat = await criarEpi();
    const col = await criarColab();
    const e = await entregar(col, mat, 1);
    r = await devolver(e.id, ADMIN, { observacao: 'x'.repeat(501) });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, 'Observação deve ter no máximo 500 caracteres');
    const cod = (await dbGet(db, 'SELECT codigo FROM materiais_almoxarifado WHERE id = ?', [mat])).codigo;
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 1 WHERE id = ?', [mat]);
    r = await devolver(e.id);
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, `EPI ${cod} com controle de série/lote não é suportado nesta etapa`);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET controle_lote = 0 WHERE id = ?', [mat]);
    assert.strictEqual(await devolucoesDa(e.id), 0);
    assert.deepStrictEqual(await saldo(mat), { fisico: 9, bloqueado: 0 });
  });

  // ── RN-362.10: a entrega continua integra ─────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-362.10] depois da devolucao a entrega verifica integra e a cadeia tambem', async () => {
    setUser(ADMIN);
    const v = await request(app).get(`/api/almoxarifado/epi/entregas/${entregaFicha.id}/verificar`);
    assert.deepStrictEqual(v.body, { integro: true });
    const c = await request(app).get('/api/almoxarifado/evidencias/cadeia/verificar');
    assert.strictEqual(c.status, 200);
    assert.strictEqual(c.body.integra, true, JSON.stringify(c.body).slice(0, 400));
  });

  await t.close?.();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
