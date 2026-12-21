/**
 * Etapa 377 (Almoxarifado 1, item 3; D (354) 4; RN-377.06/.07; B1866) — editar o rascunho da requisicao.
 *
 * PUT /api/almoxarifado/requisicoes/:id/rascunho troca o cabecalho e os itens com o corpo e as validacoes da criacao. So o dono ou o
 * administrador, so em RASCUNHO, numa transacao (o rascunho nunca fica com metade dos itens) e na trava por requisicao, a mesma do envio,
 * que passou a gravar so se ainda for RASCUNHO.
 *
 * Corrida com gancho: o gesto concorrente sai do contexto do teste (nao de dentro do gancho), molde de exclusaoSerieQueVoltou RN-15.
 * Executar: cd server && node tests/api/rascunhoEdicao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const criacao = require('../../services/almoxarifado/requisitionCreateService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const ADMIN = { id: 1, nome: 'Adm 377r', role: 'admin', is_superadmin: 1, email: 'a377r@t.com' };
const DONO = { id: 3771, nome: 'Dono 377', role: 'user', email: 'd377@t.com' }; // sem perfil = PRODUCAO (requisita)
const OUTRO = { id: 3772, nome: 'Outro 377', role: 'user', email: 'o377@t.com' };
const API = '/api/almoxarifado/requisicoes';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  console.log('\n=== Etapa 377: editar o rascunho da requisicao ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...DONO } });
  await dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES ('aprovacao_automatica', '0')
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`);
  const mat = async (codigo, extra = '') => (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, ativo,
    controle_serie) VALUES (?, ?, 'UN', 10, 1, ${extra === 'serie' ? 1 : 0})`, [codigo, `Material ${codigo}`])).lastID;
  const A = await mat('RA-1'); const B = await mat('RA-2'); const C = await mat('RA-3'); const S = await mat('RA-S', 'serie');
  const INATIVO = await mat('RA-X'); await dbRun(db, 'UPDATE materiais_almoxarifado SET ativo = 0 WHERE id = ?', [INATIVO]);
  const como = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...DONO }); } };
  const rascunho = async (itens = [{ material_id: A, quantidade: 2 }, { material_id: B, quantidade: 1 }]) => {
    const r = await request(app).post(API).send({ salvar_rascunho: true, urgencia: 'NORMAL', observacoes: 'antes', itens });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body;
  };
  const itensDe = (id) => dbAll(db, 'SELECT material_id, quantidade_solicitada AS q, observacoes FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id', [id]);
  const editar = (id, corpo) => request(app).put(`${API}/${id}/rascunho`).send(corpo);
  const NOVO = { urgencia: 'URGENTE', justificativa_urgencia: 'parada de linha', observacoes: 'depois', os_referencia: 'OS-377',
    itens: [{ material_id: C, quantidade: '1.0000004', observacoes: 'trocar' }, { material_id: A, quantidade: 5 }] };

  await test('[RN-377.06] o dono edita: cabecalho e itens trocados de uma vez, quantidade arredondada como na criacao, continua rascunho', async () => {
    const r0 = await rascunho();
    const r = await editar(r0.id, { ...NOVO, salvar_rascunho: false });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body, { id: r0.id, numero: r0.numero, status: 'RASCUNHO' });
    const req = await dbGet(db, 'SELECT status, urgencia, justificativa_urgencia, observacoes, os_referencia FROM requisicoes_almoxarifado WHERE id = ?', [r0.id]);
    assert.deepStrictEqual(req, { status: 'RASCUNHO', urgencia: 'URGENTE', justificativa_urgencia: 'parada de linha', observacoes: 'depois', os_referencia: 'OS-377' });
    assert.deepStrictEqual(await itensDe(r0.id), [{ material_id: C, q: 1, observacoes: 'trocar' }, { material_id: A, q: 5, observacoes: null }]);
    const aud = await dbGet(db, "SELECT acao, usuario_id FROM auditoria_log_almoxarifado WHERE entidade = 'requisicao' AND entidade_id = ? AND acao = 'EDICAO'", [r0.id]);
    assert.deepStrictEqual(aud, { acao: 'EDICAO', usuario_id: DONO.id });
  });

  await test('[RN-377.06] as validacoes da criacao: inativo, urgencia, fracao de serie, emergencial, OS inexistente — e nada muda', async () => {
    const r0 = await rascunho();
    const antes = await itensDe(r0.id);
    const casos = [
      [{ itens: [{ material_id: INATIVO, quantidade: 1 }] }, 400, `Material(is) inexistente(s) ou inativo(s): ${INATIVO}`],
      [{ urgencia: 'urgente', itens: [{ material_id: A, quantidade: 1 }] }, 400, 'Urgência inválida: urgente'],
      [{ itens: [{ material_id: A, quantidade: 0 }] }, 400, null],
      [{ tipo_requisicao: 'EMERGENCIAL', itens: [{ material_id: A, quantidade: 1 }] }, 400, null],
      [{ os_id: 999999, itens: [{ material_id: A, quantidade: 1 }] }, 400, null],
      [{ itens: [] }, 400, null],
    ];
    for (const [corpo, status, msg] of casos) {
      // eslint-disable-next-line no-await-in-loop
      const r = await editar(r0.id, corpo);
      assert.strictEqual(r.status, status, `${JSON.stringify(corpo)} -> ${r.status} ${JSON.stringify(r.body)}`);
      if (msg) assert.strictEqual(r.body.error, msg);
      // eslint-disable-next-line no-await-in-loop
      assert.deepStrictEqual(await itensDe(r0.id), antes, `${JSON.stringify(corpo)} mexeu nos itens`);
    }
    const serie = await editar(r0.id, { itens: [{ material_id: S, quantidade: 1.5 }] });
    assert.strictEqual(serie.status, 400, JSON.stringify(serie.body));
    assert.ok(/série/i.test(serie.body.error), serie.body.error);
  });

  await test('[RN-377.06] quem pode: outro usuario 403 com a frase; o administrador edita o rascunho do dono; inexistente 404', async () => {
    const r0 = await rascunho();
    const r = await como(OUTRO, () => editar(r0.id, NOVO));
    assert.deepStrictEqual([r.status, r.body.error], [403, 'Apenas o solicitante pode editar o rascunho']);
    const adm = await como(ADMIN, () => editar(r0.id, NOVO));
    assert.strictEqual(adm.status, 200, JSON.stringify(adm.body));
    const nada = await editar(999999, NOVO);
    assert.deepStrictEqual([nada.status, nada.body.error], [404, 'Requisição não encontrada']);
  });

  await test('[RN-377.06] fora do rascunho: 409 com a frase e nada muda', async () => {
    const r0 = await rascunho();
    const env = await request(app).post(`${API}/${r0.id}/enviar`).send({});
    assert.notStrictEqual(env.status, 200, 'premissa: sem OS o envio e recusado');
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET os_referencia = 'OS-377' WHERE id = ?", [r0.id]);
    const ok = await request(app).post(`${API}/${r0.id}/enviar`).send({});
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    const antes = await itensDe(r0.id);
    const r = await editar(r0.id, NOVO);
    assert.deepStrictEqual([r.status, r.body.error], [409, `A requisição ${r0.numero} não é mais rascunho: não dá para editar. Atualize a tela para ver como ela está.`]);
    assert.deepStrictEqual(await itensDe(r0.id), antes);
  });

  await test('[RN-377.07] editar e enviar juntos: o envio espera a edicao e manda os itens novos', async () => {
    const r0 = await rascunho();
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET os_referencia = 'OS-377' WHERE id = ?", [r0.id]);
    let soltar; const segurando = new Promise((r) => { soltar = r; }); let chegou;
    const chegada = new Promise((r) => { chegou = r; });
    criacao.antesDaGravacaoDoRascunho = async (id) => { if (id === r0.id) { chegou(); await segurando; } };
    try {
      const ed = editar(r0.id, NOVO).then((x) => x);
      await chegada;
      const env = request(app).post(`${API}/${r0.id}/enviar`).send({}).then((x) => x);
      await esperar(150);
      assert.strictEqual((await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [r0.id])).status, 'RASCUNHO',
        'o envio passou na frente da edicao');
      soltar();
      const [re, rv] = [await ed, await env];
      assert.strictEqual(re.status, 200, JSON.stringify(re.body));
      assert.strictEqual(rv.status, 200, JSON.stringify(rv.body));
      assert.deepStrictEqual((await itensDe(r0.id)).map((i) => i.material_id), [C, A]);
    } finally { criacao.antesDaGravacaoDoRascunho = null; }
  });

  await test('[RN-377.07] o estado muda por fora da trava no meio da edicao (cancelamento): 409 e nenhum item trocado', async () => {
    const r0 = await rascunho();
    const antes = await itensDe(r0.id);
    criacao.antesDaGravacaoDoRascunho = async (id) => {
      if (id === r0.id) await dbRun(db, "UPDATE requisicoes_almoxarifado SET status = 'CANCELADO' WHERE id = ?", [r0.id]);
    };
    try {
      const r = await editar(r0.id, NOVO);
      assert.deepStrictEqual([r.status, r.body.error], [409, `A requisição ${r0.numero} não é mais rascunho: não dá para editar. Atualize a tela para ver como ela está.`]);
      assert.deepStrictEqual(await itensDe(r0.id), antes);
      assert.strictEqual((await dbGet(db, 'SELECT observacoes FROM requisicoes_almoxarifado WHERE id = ?', [r0.id])).observacoes, 'antes');
    } finally { criacao.antesDaGravacaoDoRascunho = null; }
  });

  await test('[RN-377.06] a falha no meio da troca desfaz tudo: o rascunho fica com os itens e o cabecalho de antes', async () => {
    const r0 = await rascunho();
    const antes = await itensDe(r0.id);
    await dbRun(db, `CREATE TRIGGER t377_falha BEFORE INSERT ON itens_requisicao_almoxarifado WHEN NEW.material_id = ${C}
      BEGIN SELECT RAISE(ABORT, 'falha de teste 377'); END`);
    try {
      const r = await editar(r0.id, NOVO);
      assert.strictEqual(r.status, 500, JSON.stringify(r.body));
      assert.deepStrictEqual(await itensDe(r0.id), antes);
      assert.strictEqual((await dbGet(db, 'SELECT observacoes FROM requisicoes_almoxarifado WHERE id = ?', [r0.id])).observacoes, 'antes');
    } finally { await dbRun(db, 'DROP TRIGGER t377_falha'); }
    const depois = await editar(r0.id, NOVO);
    assert.strictEqual(depois.status, 200, 'a conexao ficou com transacao aberta');
  });

  await test('[RN-377.07] dois envios juntos: um envia, o outro ouve que nao e mais rascunho (antes os dois disparavam)', async () => {
    const r0 = await rascunho();
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET os_referencia = 'OS-377' WHERE id = ?", [r0.id]);
    const [x, y] = await Promise.all([request(app).post(`${API}/${r0.id}/enviar`).send({}), request(app).post(`${API}/${r0.id}/enviar`).send({})]);
    const st = [x.status, y.status].sort();
    assert.deepStrictEqual(st, [200, 400], JSON.stringify([x.body, y.body]));
    assert.strictEqual([x, y].find((z) => z.status === 400).body.error, 'Apenas rascunhos podem ser enviados');
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
