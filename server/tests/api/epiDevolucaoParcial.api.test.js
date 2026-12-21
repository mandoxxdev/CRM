/**
 * Etapa 377 (RN-377.09 a .16; B1866 a B1870; D (362) 1 e 4) — devolver so parte do EPI entregue e desfazer uma devolucao registrada por engano.
 *
 * - `POST /epi/entregas/:id/devolucao` aceita `quantidade` (ausente = tudo o que falta) e `devolvido_antes` (o que a tela mostrava).
 *   O teto e entregue - ja devolvido, conferido na trava do material e de novo no comando que grava.
 * - `POST /epi/devolucoes/:id/desfazer` (`desfazer_devolucao_epi`, so ADMINISTRADOR) estorna as duas pernas (bloqueio e entrada) sob a
 *   trava; falha no meio refaz as pernas; desbloqueio vivo depois da devolucao recusa.
 * - Corridas no molde do CLAUDE.md: o gancho so SINALIZA e SEGURA; o gesto concorrente sai do contexto do TESTE.
 *
 * Executar: cd server && node tests/api/epiDevolucaoParcial.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const sqlite3 = require('sqlite3');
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
const ALMOXARIFE = { id: 3771, nome: 'Almox E377', role: 'user', email: 'a377@test.com', perfil_almoxarifado: 'ALMOXARIFE' };
const GESTOR = { id: 3772, nome: 'Gestor E377', role: 'user', email: 'g377@test.com', perfil_almoxarifado: 'GESTOR' };
const PRODUCAO = { id: 3773, nome: 'Prod E377', role: 'user', email: 'p377@test.com' };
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
      epi_dias_uso) VALUES (?, ?, 'EPIs', 0, 1, ?, '2099-01-01', ?)`, [`EPI-377-${seq}`, `Luva 377 ${seq}`, `CA-377-${seq}`, dias])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'ENTRADA', quantidade: qtd, justificativa: 'carga' });
    return id;
  };
  const criarColab = async () => {
    seq += 1;
    return (await dbRun(db, "INSERT INTO colaboradores (nome, matricula, cpf, status, setor) VALUES (?, ?, ?, 'ativo', 'Solda')",
      [`Colab 377 ${seq}`, `M-377-${seq}`, String(37700000000 + seq)])).lastID;
  };
  const entregar = async (colabId, materialId, quantidade = 5) => {
    setUser(ADMIN);
    const c = await dbGet(db, 'SELECT matricula FROM colaboradores WHERE id = ?', [colabId]);
    const r = await request(app).post('/api/almoxarifado/epi/entregas')
      .field('colaborador_id', String(colabId)).field('material_id', String(materialId)).field('quantidade', String(quantidade))
      .field('confirmacao_matricula', c.matricula)
      .attach('assinatura', PNG_1PX, { filename: 'a.png', contentType: 'image/png' });
    assert.strictEqual(r.status, 201, `entrega: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const devolver = (entregaId, corpo = {}, user = ADMIN) => {
    setUser(user);
    return request(app).post(`/api/almoxarifado/epi/entregas/${entregaId}/devolucao`).send(corpo);
  };
  const desfazer = (devolucaoId, corpo = { motivo: 'Registrada na entrega errada' }, user = ADMIN) => {
    setUser(user);
    return request(app).post(`/api/almoxarifado/epi/devolucoes/${devolucaoId}/desfazer`).send(corpo);
  };
  const saldo = async (materialId) => {
    const m = await dbGet(db, `SELECT quantidade_atual AS fisico, COALESCE(quantidade_bloqueada, 0) AS bloqueado,
      (SELECT COALESCE(SUM(quantidade), 0) FROM estoque_saldo_almoxarifado s WHERE s.material_id = m.id) AS linhas
      FROM materiais_almoxarifado m WHERE id = ?`, [materialId]);
    return { fisico: Number(m.fisico), bloqueado: Number(m.bloqueado), linhas: Number(m.linhas) };
  };
  const cen = async (opc = {}) => {
    const mat = await criarEpi(opc);
    const col = await criarColab();
    const e = await entregar(col, mat, opc.entregue || 5);
    return { mat, col, e };
  };
  const daFicha = async (col, entregaId) => {
    setUser(ADMIN);
    const r = await request(app).get(`/api/almoxarifado/epi/ficha/${col}`);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body.entregas.find((x) => x.id === entregaId);
  };
  const vivas = async (entregaId) => Number((await dbGet(db, `SELECT COALESCE(SUM(d.quantidade), 0) AS s FROM devolucoes_epi_almoxarifado d
    WHERE d.entrega_id = ? AND NOT EXISTS (SELECT 1 FROM desfazimentos_devolucao_epi_almoxarifado x WHERE x.devolucao_id = d.id)`, [entregaId])).s);
  const segurar = (nome) => {
    let soltar; const segura = new Promise((res) => { soltar = res; });
    let sinal; const chegou = new Promise((res) => { sinal = res; });
    epiService.ganchos[nome] = async (x) => { epiService.ganchos[nome] = null; sinal(x); await segura; };
    return { chegou, soltar };
  };
  const pausa = (ms = 60) => new Promise((r) => setTimeout(r, ms));

  // ── a devolucao em parte ─────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-377.09] entregou 5: devolve 2, depois 3 — o saldo bloqueado acompanha e a ficha diz quanto voltou', async () => {
    const { mat, col, e } = await cen();
    assert.deepStrictEqual(await saldo(mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    const r1 = await devolver(e.id, { quantidade: 2 }, ALMOXARIFE);
    assert.strictEqual(r1.status, 201, JSON.stringify(r1.body));
    assert.strictEqual(r1.body.quantidade, 2);
    assert.deepStrictEqual(await saldo(mat), { fisico: 7, bloqueado: 2, linhas: 7 });
    let f = await daFicha(col, e.id);
    assert.strictEqual(f.quantidade_devolvida, 2);
    assert.strictEqual(f.devolvido_em, r1.body.devolvido_em);
    assert.deepStrictEqual(f.devolucoes.map((d) => [d.numero, d.quantidade, d.desfeita_em]), [[r1.body.numero, 2, null]]);
    const r2 = await devolver(e.id, {});
    assert.strictEqual(r2.status, 201, JSON.stringify(r2.body));
    assert.strictEqual(r2.body.quantidade, 3, 'sem quantidade = tudo o que falta');
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 5, linhas: 10 });
    f = await daFicha(col, e.id);
    assert.strictEqual(f.quantidade_devolvida, 5);
    assert.strictEqual(f.devolucoes.length, 2);
    const r3 = await devolver(e.id, { quantidade: 1 });
    assert.strictEqual(r3.status, 409);
    assert.strictEqual(r3.body.error, `A entrega ${e.numero} já foi devolvida em ${dataBr(r2.body.devolvido_em)}`);
  });

  await test('[RN-377.10] acima do que falta, acima do entregue e quantidade torta: recusa com a frase, nada se move', async () => {
    const { mat, e } = await cen();
    const invalida = 'A quantidade devolvida deve ser um número inteiro maior que zero';
    for (const q of [0, -1, 1.5, '', 'abc', null, true, [2], {}]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await devolver(e.id, { quantidade: q });
      assert.strictEqual(r.status, 400, `${JSON.stringify(q)}: ${r.status} ${JSON.stringify(r.body)}`);
      assert.strictEqual(r.body.error, invalida);
    }
    let r = await devolver(e.id, { quantidade: 6 });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, `A entrega ${e.numero} foi de 5: não dá para devolver 6`);
    assert.deepStrictEqual(await saldo(mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    assert.strictEqual((await devolver(e.id, { quantidade: 2 })).status, 201);
    r = await devolver(e.id, { quantidade: 4 });
    assert.strictEqual(r.status, 409);
    assert.strictEqual(r.body.error, `A entrega ${e.numero} foi de 5 e já voltaram 2: dá para devolver no máximo 3`);
    assert.deepStrictEqual(await saldo(mat), { fisico: 7, bloqueado: 2, linhas: 7 });
  });

  await test('[RN-377.11] corrida: duas devolucoes de 3 de uma entrega de 5 -> uma so passa, nunca 6', async () => {
    const { mat, e } = await cen();
    const g = segurar('antesDaGravacaoDaDevolucao');
    let rs;
    try {
      const a = devolver(e.id, { quantidade: 3 }).then((r) => r);
      await g.chegou;
      const b = devolver(e.id, { quantidade: 3 }).then((r) => r);
      await pausa();
      g.soltar();
      rs = await Promise.all([a, b]);
    } finally { g.soltar(); }
    assert.deepStrictEqual(rs.map((r) => r.status), [201, 409], JSON.stringify(rs.map((r) => r.body)));
    assert.strictEqual(rs[1].body.error, `A entrega ${e.numero} foi de 5 e já voltaram 3: dá para devolver no máximo 2`);
    assert.strictEqual(await vivas(e.id), 3);
    assert.deepStrictEqual(await saldo(mat), { fisico: 8, bloqueado: 3, linhas: 8 });
  });

  await test('[RN-377.11] dois cliques juntos na mesma devolucao de 2 (a tela manda o que mostrava): a segunda diz que a entrega mudou', async () => {
    const { mat, e } = await cen();
    const [a, b] = await Promise.all([devolver(e.id, { quantidade: 2, devolvido_antes: 0 }), devolver(e.id, { quantidade: 2, devolvido_antes: 0 })]);
    assert.deepStrictEqual([a.status, b.status].sort(), [201, 409], JSON.stringify([a.body, b.body]));
    const perdeu = a.status === 409 ? a : b;
    assert.strictEqual(perdeu.body.error, `A entrega ${e.numero} mudou: já voltaram 2. Confira a ficha antes de devolver de novo`);
    assert.deepStrictEqual(await saldo(mat), { fisico: 7, bloqueado: 2, linhas: 7 });
    const c = await devolver(e.id, { quantidade: 2, devolvido_antes: 2 });
    assert.strictEqual(c.status, 201, 'com a ficha relida, devolver mais 2 e legitimo');
  });

  await test('[RN-377.12] lista, filtro, relatorio e alerta de troca: em parte continua com o colaborador; tudo devolvido sai', async () => {
    const { mat, e } = await cen({ dias: 1 });
    const daqui = diaLocal.somarDiasISO(diaLocal.hojeLocalISO(), 5);
    const noAlerta = async () => (await epiTroca.listarTrocasDeEpi(db, { dias: 0, hoje: daqui })).find((l) => l.entrega_id === e.id);
    const lista = async (sit) => {
      setUser(ADMIN);
      const r = await request(app).get('/api/almoxarifado/epi/entregas').query({ material_id: mat, ...(sit ? { situacao: sit } : {}) });
      return r.body;
    };
    const d1 = (await devolver(e.id, { quantidade: 2 })).body;
    let l = await lista('COM_O_COLABORADOR');
    assert.deepStrictEqual(l.map((x) => [x.id, x.quantidade_devolvida, x.devolvido_em]), [[e.id, 2, d1.devolvido_em]]);
    assert.strictEqual((await lista('DEVOLVIDA')).length, 0);
    assert.strictEqual((await noAlerta()).quantidade_com_colaborador, 3);
    let rel = (await request(app).get('/api/almoxarifado/relatorios/epi-colaborador').query({ material_id: mat })).body;
    assert.strictEqual(rel.length, 1, 'uma linha por entrega, com qualquer numero de devolucoes');
    assert.strictEqual(rel[0].quantidade_devolvida, 2);
    await devolver(e.id, {});
    l = await lista();
    assert.strictEqual(l.length, 1, 'duas devolucoes nao duplicam a entrega na lista');
    assert.strictEqual(l[0].quantidade_devolvida, 5);
    assert.strictEqual((await lista('COM_O_COLABORADOR')).length, 0);
    assert.strictEqual((await lista('DEVOLVIDA')).length, 1);
    assert.strictEqual(await noAlerta(), undefined);
    rel = (await request(app).get('/api/almoxarifado/relatorios/epi-colaborador').query({ material_id: mat })).body;
    assert.deepStrictEqual(rel.map((x) => x.quantidade_devolvida), [5]);
  });

  // ── desfazer ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  await test('[RN-377.13] so o administrador desfaz; motivo obrigatorio; inexistente 404', async () => {
    const { mat, e } = await cen();
    const d = (await devolver(e.id, { quantidade: 2 })).body;
    for (const u of [ALMOXARIFE, GESTOR, PRODUCAO]) {
      // eslint-disable-next-line no-await-in-loop
      assert.strictEqual((await desfazer(d.id, undefined, u)).status, 403, u.nome);
    }
    for (const motivo of [undefined, '', '   ', 5]) {
      // eslint-disable-next-line no-await-in-loop
      const r = await desfazer(d.id, { motivo });
      assert.strictEqual(r.status, 400, JSON.stringify(motivo));
      assert.strictEqual(r.body.error, 'Informe o motivo para desfazer a devolução');
    }
    assert.strictEqual((await desfazer(d.id, { motivo: 'x'.repeat(501) })).body.error, 'O motivo deve ter no máximo 500 caracteres');
    const r = await desfazer(999999);
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.body.error, 'Devolução de EPI #999999 não encontrada');
    assert.deepStrictEqual(await saldo(mat), { fisico: 7, bloqueado: 2, linhas: 7 });
  });

  await test('[RN-377.14] desfazer: o fisico e o bloqueado voltam, a ficha volta ao colaborador, fica o registro, e da para devolver de novo', async () => {
    const { mat, col, e } = await cen({ dias: 1 });
    const d = (await devolver(e.id, {})).body;
    assert.deepStrictEqual(await saldo(mat), { fisico: 10, bloqueado: 5, linhas: 10 });
    const r = await desfazer(d.id);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(await saldo(mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    const f = await daFicha(col, e.id);
    assert.strictEqual(f.quantidade_devolvida, 0);
    assert.strictEqual(f.devolvido_em, null);
    assert.strictEqual(f.devolucoes[0].desfeita_motivo, 'Registrada na entrega errada');
    assert.strictEqual(f.devolucoes[0].desfeita_por_nome, 'Admin Teste');
    assert.strictEqual(f.devolucoes[0].desfeita_em, r.body.desfeito_em);
    const daqui = diaLocal.somarDiasISO(diaLocal.hojeLocalISO(), 5);
    assert.ok((await epiTroca.listarTrocasDeEpi(db, { dias: 0, hoje: daqui })).some((l) => l.entrega_id === e.id), 'volta ao alerta de troca');
    const pernas = await dbAll(db, `SELECT tipo, cancelado FROM movimentacoes_almoxarifado WHERE referencia = ? AND tipo <> 'ESTORNO'`, [d.numero]);
    assert.ok(pernas.length === 2 && pernas.every((p) => Number(p.cancelado) === 1), JSON.stringify(pernas));
    const dois = await desfazer(d.id);
    assert.strictEqual(dois.status, 409);
    assert.strictEqual(dois.body.error, `A devolução ${d.numero} já foi desfeita em ${dataBr(r.body.desfeito_em)}`);
    assert.strictEqual((await devolver(e.id, { quantidade: 1 })).status, 201);
    assert.deepStrictEqual(await saldo(mat), { fisico: 6, bloqueado: 1, linhas: 6 });
    const aud = await dbGet(db, "SELECT COUNT(*) AS c FROM auditoria_log_almoxarifado WHERE acao = 'DESFAZER_DEVOLUCAO_EPI' AND entidade_id = ?", [e.id]);
    assert.strictEqual(Number(aud.c), 1);
    const v = await request(app).get(`/api/almoxarifado/epi/entregas/${e.id}/verificar`);
    assert.deepStrictEqual(v.body, { integro: true });
  });

  await test('[RN-377.14] desfazer uma de duas partes tira so a dela', async () => {
    const { mat, e } = await cen();
    const d1 = (await devolver(e.id, { quantidade: 2 })).body;
    await devolver(e.id, { quantidade: 3 });
    assert.strictEqual((await desfazer(d1.id)).status, 200);
    assert.deepStrictEqual(await saldo(mat), { fisico: 8, bloqueado: 3, linhas: 8 });
    assert.strictEqual(await vivas(e.id), 3);
  });

  await test('[RN-377.15] ja desbloqueado: recusa — mesmo com outro bloqueio cobrindo; estornado o desbloqueio, desfaz', async () => {
    const { mat, e } = await cen();
    // outro bloqueio do mesmo EPI, de antes: o total bloqueado cobriria a conta, mas a peca devolvida pode ser a que saiu
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: mat, tipo: 'BLOQUEIO', quantidade: 4, motivo: 'avaria', justificativa: 'avaria' });
    const d = (await devolver(e.id, { quantidade: 2 })).body;
    const des = await stockService.registrarMovimentacao(db, ADMIN, { material_id: mat, tipo: 'DESBLOQUEIO', quantidade: 2, motivo: 'inspecionado', justificativa: 'ok' });
    const antes = await saldo(mat);
    assert.deepStrictEqual(antes, { fisico: 7, bloqueado: 4, linhas: 7 });
    const cod = (await dbGet(db, 'SELECT codigo FROM materiais_almoxarifado WHERE id = ?', [mat])).codigo;
    const r = await desfazer(d.id);
    assert.strictEqual(r.status, 409, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, `Não dá para desfazer a devolução ${d.numero}: o EPI ${cod} teve desbloqueio depois dela e a peça pode já ter sido usada. `
      + 'Se o desbloqueio foi engano, estorne-o em Movimentações e tente de novo');
    assert.deepStrictEqual(await saldo(mat), antes);
    await stockService.cancelarMovimentacao(db, ADMIN, des.id, 'engano');
    assert.strictEqual((await desfazer(d.id)).status, 200);
    assert.deepStrictEqual(await saldo(mat), { fisico: 5, bloqueado: 4, linhas: 5 });
  });

  await test('[RN-377.15] material inativo ou hoje com serie/lote: recusa antes de mexer no estoque', async () => {
    const { mat, e } = await cen();
    const d = (await devolver(e.id, { quantidade: 2 })).body;
    const antes = await saldo(mat);
    for (const col of ['controle_serie', 'controle_lote']) {
      // eslint-disable-next-line no-await-in-loop
      await dbRun(db, `UPDATE materiais_almoxarifado SET ${col} = 1 WHERE id = ?`, [mat]);
      // eslint-disable-next-line no-await-in-loop
      assert.strictEqual((await desfazer(d.id)).status, 400, col);
      // eslint-disable-next-line no-await-in-loop
      await dbRun(db, `UPDATE materiais_almoxarifado SET ${col} = 0 WHERE id = ?`, [mat]);
    }
    await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = 0 WHERE id = ?', [mat]);
    const r = await desfazer(d.id);
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, 'Material inativo não pode ser movimentado');
    await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = 1 WHERE id = ?', [mat]);
    assert.deepStrictEqual(await saldo(mat), antes);
    assert.strictEqual((await desfazer(d.id)).status, 200);
  });

  for (const [nome, gancho] of [['entre os dois estornos', 'entreOsEstornosDoDesfazer'], ['depois dos dois', 'antesDaGravacaoDoDesfazer']]) {
    // eslint-disable-next-line no-await-in-loop
    await test(`[RN-377.16] falha ${nome}: o estoque volta bloqueado como estava, nada desfeito, 500 com a frase; a nova tentativa passa`, async () => {
      const { mat, e } = await cen();
      const d = (await devolver(e.id, { quantidade: 2 })).body;
      const antes = await saldo(mat);
      epiService.ganchos[gancho] = async () => { throw new Error('falha simulada'); };
      let r;
      try { r = await desfazer(d.id); } finally { epiService.ganchos[gancho] = null; }
      assert.strictEqual(r.status, 500, JSON.stringify(r.body));
      assert.strictEqual(r.body.error, 'Não foi possível desfazer a devolução de EPI: nada mudou, a devolução continua valendo e o EPI '
        + 'continua na Quarentena. Pode tentar de novo. (falha simulada)');
      assert.deepStrictEqual(await saldo(mat), antes);
      assert.strictEqual(await vivas(e.id), 2);
      const ok = await desfazer(d.id);
      assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
      assert.deepStrictEqual(await saldo(mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    });
  }

  await test('[RN-377.16] corridas: desfazer x desfazer, desfazer x desbloqueio e desfazer x devolver', async () => {
    // dois desfazer
    let c = await cen();
    let d = (await devolver(c.e.id, { quantidade: 2 })).body;
    let g = segurar('antesDaGravacaoDoDesfazer');
    let a = desfazer(d.id).then((r) => r);
    await g.chegou;
    let b = desfazer(d.id).then((r) => r);
    await pausa(); g.soltar();
    let rs = await Promise.all([a, b]);
    assert.deepStrictEqual(rs.map((r) => r.status), [200, 409], JSON.stringify(rs.map((r) => r.body)));
    assert.deepStrictEqual(await saldo(c.mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    // o desbloqueio no meio espera a trava e ouve que nao ha bloqueado
    c = await cen();
    d = (await devolver(c.e.id, { quantidade: 2 })).body;
    g = segurar('entreOsEstornosDoDesfazer');
    a = desfazer(d.id).then((r) => r);
    await g.chegou;
    const des = stockService.registrarMovimentacao(db, ADMIN, { material_id: c.mat, tipo: 'DESBLOQUEIO', quantidade: 2, motivo: 'x', justificativa: 'x' })
      .then(() => 'passou', (err) => err.message);
    const saida = stockService.registrarMovimentacao(db, ADMIN, { material_id: c.mat, tipo: 'SAIDA', quantidade: 7, motivo: 'x', justificativa: 'x' })
      .then(() => 'passou', () => 'recusada');
    await pausa(); g.soltar();
    assert.strictEqual((await a).status, 200);
    assert.notStrictEqual(await des, 'passou');
    assert.strictEqual(await saida, 'recusada', 'a saida nao leva a peca no instante em que ela esta desbloqueada');
    assert.deepStrictEqual(await saldo(c.mat), { fisico: 5, bloqueado: 0, linhas: 5 });
    // devolver o que falta enquanto desfaz: espera e ve a entrega ja sem a devolucao
    c = await cen();
    d = (await devolver(c.e.id, { quantidade: 5 })).body;
    g = segurar('antesDaGravacaoDoDesfazer');
    a = desfazer(d.id).then((r) => r);
    await g.chegou;
    b = devolver(c.e.id, { quantidade: 5 }).then((r) => r);
    await pausa(); g.soltar();
    rs = await Promise.all([a, b]);
    assert.deepStrictEqual(rs.map((r) => r.status), [200, 201], JSON.stringify(rs.map((r) => r.body)));
    assert.deepStrictEqual(await saldo(c.mat), { fisico: 10, bloqueado: 5, linhas: 10 });
    assert.strictEqual(await vivas(c.e.id), 5);
  });

  await test('[RN-377.14] as pernas continuam sem estorno pelo livro (antes e depois de desfazer) e o registro do desfazer nao muda', async () => {
    const { e } = await cen();
    const d = (await devolver(e.id, { quantidade: 2 })).body;
    setUser(ADMIN);
    const r = await request(app).post(`/api/almoxarifado/movimentacoes/${d.movimentacao_entrada_id}/cancelar`).send({ motivo: 'x' });
    assert.strictEqual(r.status, 400);
    assert.ok(/devolução de EPI não pode ser estornado pelo livro/.test(r.body.error), r.body.error);
    const x = (await desfazer(d.id)).body;
    await assert.rejects(() => dbRun(db, "UPDATE desfazimentos_devolucao_epi_almoxarifado SET motivo = 'y' WHERE id = ?", [x.id]), /nao pode ser alterada/);
    await assert.rejects(() => dbRun(db, 'DELETE FROM desfazimentos_devolucao_epi_almoxarifado WHERE id = ?', [x.id]), /nao pode ser alterada/);
  });

  // ── a tabela antiga (uma devolucao por entrega) migra sem perder nada ───────────────────────────────────────────────────────────
  await test('[RN-377.09] banco de antes: a tabela com uma devolucao por entrega e refeita com as linhas, e a segunda subida nao mexe', async () => {
    const velho = new sqlite3.Database(':memory:');
    const { permitirDevolucaoDeEpiEmPartes } = require('../../services/almoxarifado/schema');
    await dbRun(velho, `CREATE TABLE devolucoes_epi_almoxarifado (id INTEGER PRIMARY KEY AUTOINCREMENT, numero TEXT UNIQUE NOT NULL,
      entrega_id INTEGER NOT NULL UNIQUE, entrega_numero TEXT NOT NULL, colaborador_id INTEGER NOT NULL, material_id INTEGER NOT NULL,
      quantidade REAL NOT NULL, movimentacao_entrada_id INTEGER NOT NULL, movimentacao_bloqueio_id INTEGER NOT NULL, observacao TEXT,
      devolvido_por INTEGER, devolvido_por_nome TEXT, devolvido_em TEXT NOT NULL)`);
    for (const ev of ['UPDATE', 'DELETE']) {
      // eslint-disable-next-line no-await-in-loop
      await dbRun(velho, `CREATE TRIGGER trg_devolucoes_epi_almoxarifado_sem_${ev.toLowerCase()} BEFORE ${ev} ON devolucoes_epi_almoxarifado
        BEGIN SELECT RAISE(ABORT, 'evidencia de assinatura nao pode ser alterada'); END`);
    }
    const ins = (id, n, ent) => dbRun(velho, `INSERT INTO devolucoes_epi_almoxarifado VALUES (?, ?, ?, 'EPI-A', 1, 1, 2, 10, 11, 'obs', 1, 'Ana', '2026-12-14T12:00:00.000Z')`, [id, n, ent]);
    await ins(4, 'DEVEPI-A', 7);
    await ins(9, 'DEVEPI-B', 8);
    const antes = await dbAll(velho, 'SELECT * FROM devolucoes_epi_almoxarifado ORDER BY id');
    await assert.rejects(() => ins(10, 'DEVEPI-C', 7), /UNIQUE/, 'controle: a tabela antiga recusa a segunda');
    await permitirDevolucaoDeEpiEmPartes(velho);
    assert.deepStrictEqual(await dbAll(velho, 'SELECT * FROM devolucoes_epi_almoxarifado ORDER BY id'), antes);
    await permitirDevolucaoDeEpiEmPartes(velho);
    assert.deepStrictEqual(await dbAll(velho, 'SELECT * FROM devolucoes_epi_almoxarifado ORDER BY id'), antes);
    const novo = await dbRun(velho, `INSERT INTO devolucoes_epi_almoxarifado (numero, entrega_id, entrega_numero, colaborador_id, material_id, quantidade,
      movimentacao_entrada_id, movimentacao_bloqueio_id, devolvido_em) VALUES ('DEVEPI-C', 7, 'EPI-A', 1, 1, 1, 1, 1, 'x')`);
    assert.strictEqual(novo.lastID, 10, 'a numeracao continua de onde estava');
    velho.close();
  });

  await t.close?.();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
