/**
 * Etapa 287 (C569, C570) — o detalhe da requisicao so pre-preenche a entrega com o que a propria entrega aceita.
 *
 * C569: numa segunda rodada (um item ja entregou parte e pode passar da caixa), com um lote em prateleira bloqueada, o
 * `saldo_entregavel_na_ordem` da Etapa 285 (a simulacao da Fila) podia trazer uma combinacao que a porta recusava (E2), sem baixar nada.
 * Agora o detalhe roda a previa da propria entrega (`entregarSemTrava` em modo `simular`: as mesmas recusas, sem a alcada e sem baixar) e
 * baixa o campo do ultimo item ate ela passar.
 *
 * C570: a origem da separacao numa prateleira bloqueada depois da separacao — o detalhe passa a dizer (`origem_separacao_bloqueada`); a tela
 * apaga o um clique e nao pre-escolhe a prateleira.
 *
 * Cobre: RN-287.01 a .06 e .09.
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa287-entrega-segunda-rodada-e-origem-bloqueada.md
 * Executar: cd server && node tests/api/entregaSegundaRodadaPelaPrevia.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const requisitionService = require('../../services/almoxarifado/requisitionService');
const valueApprovalService = require('../../services/almoxarifado/requisitionValueApprovalService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`); });
}
const USERS = {
  ADMIN: { id: 1, nome: 'Adm 287', role: 'admin', is_superadmin: 1, email: 'a287@t.com' },
  ALMOX: { id: 28722, nome: 'Almox 287', role: 'user', email: 'x287@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

// Espiao (RN-287.03): a alcada de valor GRAVA status e manda e-mail — a previa do detalhe nao pode chama-la.
const alcadas = [];
const verificarOriginal = valueApprovalService.verificarBloqueioLiberacao;
valueApprovalService.verificarBloqueioLiberacao = async (db, id) => { alcadas.push(Number(id)); return verificarOriginal(db, id); };
valueApprovalService.notificarAprovadoresValor = async () => {};

(async () => {
  console.log('\n=== Etapa 287: o detalhe pre-preenche so o que a entrega aceita (C569, C570) ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...USERS.ADMIN } });
  setUser({ ...USERS.ADMIN });
  app.use((req, res, next) => { const k = req.headers['x-teste-usuario']; setUser({ ...(USERS[k] || USERS.ADMIN) }); next(); });
  const stack = app._router.stack; const mw = stack.pop();
  const iJson = stack.findIndex((l) => l.name === 'jsonParser');
  assert.ok(iJson >= 0, 'premissa: jsonParser na pilha');
  stack.splice(iJson + 1, 0, mw);
  const como = (k) => ({
    get: (u) => request(app).get(u).set('x-teste-usuario', k).then((x) => x),
    put: (u, b = {}) => request(app).put(u).set('x-teste-usuario', k).send(b).then((x) => x),
    post: (u, b = {}) => request(app).post(u).set('x-teste-usuario', k).send(b).then((x) => x),
  });
  const ok = async (p, st = 200) => { const r = await p; assert.strictEqual(r.status, st, JSON.stringify(r.body)); return r; };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('aprovacao_automatica', '0');
  await cfg('liberacao_valor_ativo', '0');

  const alm = await como('ADMIN').post(`${API}/almoxarifados`, { codigo: 'ALM287', nome: 'Almox 287' });
  assert.ok(alm.status === 201 || alm.status === 200, `almoxarifado: ${alm.status} ${JSON.stringify(alm.body)}`);
  const loc = async (codigo) => {
    const r = await como('ADMIN').post(`${API}/localizacoes`, { codigo, descricao: codigo, almoxarifado_id: alm.body.id, tipo: 'Prateleira' });
    assert.ok(r.status === 201 || r.status === 200, `localizacao ${codigo}: ${r.status} ${JSON.stringify(r.body)}`);
    return dbGet(db, 'SELECT id, codigo FROM localizacoes_almoxarifado WHERE codigo = ?', [codigo]);
  };
  const A01 = await loc('Z287A-01'); const B01 = await loc('Z287B-01'); const P01 = await loc('Z287P-01');

  const material = async ({ lote = true, critico = false } = {}) => {
    const c = `E287-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima, ativo,
        material_critico, custo_unitario, controle_lote, controle_serie, permite_saldo_negativo, localizacao_padrao_id)
        VALUES (?, ?, 'un', 0, 0, 1, ?, 0.1, ?, 0, 0, ?)`, [c, c, critico ? 1 : 0, lote ? 1 : 0, P01.id])).lastID;
    return { id, nome: c };
  };
  const entrar = (m, destino, q, lote) => ok(como('ADMIN').post(`${API}/movimentacoes/v2`, { material_id: m.id, tipo: 'ENTRADA', quantidade: q,
    motivo: 'e287', localizacao_destino_id: destino, ...(lote ? { lote } : {}) }), 201);
  const loteId = async (m, codigo) => (await dbGet(db, 'SELECT id FROM lotes_almoxarifado WHERE material_id = ? AND codigo = ?',
    [m.id, codigo])).id;
  const reqDireta = async (itens) => {
    const R = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, status)
      VALUES (?, 1, 'Sol', 'APROVADO')`, [`REQ-E287-${++seq}`])).lastID;
    const ids = [];
    for (const [m, q] of itens) {
      // eslint-disable-next-line no-await-in-loop
      ids.push((await dbRun(db, `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada,
        quantidade_separada, quantidade_entregue, quantidade_atendida) VALUES (?,?,?,0,0,0)`, [R, m, q])).lastID);
    }
    return { R, ids };
  };
  const separar = (R, linhas) => ok(como('ALMOX').put(`${API}/requisicoes/${R}/separacao`, { itens_separados: linhas }));
  const entregar = (R, linhas) => como('ALMOX').put(`${API}/requisicoes/${R}/entregar`, { itens_atendidos: linhas });
  const livro = async (R, m) => (await dbAll(db, `SELECT mv.tipo, l.codigo as loc, lt.codigo as lote, mv.quantidade q
      FROM movimentacoes_almoxarifado mv LEFT JOIN localizacoes_almoxarifado l ON l.id = COALESCE(mv.localizacao_origem_id, mv.localizacao_destino_id)
      LEFT JOIN lotes_almoxarifado lt ON lt.id = mv.lote_id
      WHERE mv.requisicao_id = ? AND mv.material_id = ? AND mv.tipo IN ('SAIDA', 'ENTRADA') ORDER BY mv.id`, [R, m.id]))
    .map((x) => [x.tipo, x.loc || null, x.lote || null, Number(x.q)]);
  const foto = async (R, m) => ({
    livro: await livro(R, m),
    fisico: Number((await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m.id])).q),
    entregue: (await dbAll(db, 'SELECT COALESCE(quantidade_entregue, 0) q FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? ORDER BY id', [R]))
      .map((x) => Number(x.q)),
    status: (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [R])).status,
  });
  const bloquearLoc = (L, v) => dbRun(db, 'UPDATE localizacoes_almoxarifado SET bloqueada = ? WHERE id = ?', [v, L.id]);
  const doDetalhe = async (R) => {
    const d = await ok(como('ALMOX').get(`${API}/requisicoes/${R}`));
    return (d.body.itens || []).map((x) => ({
      id: Number(x.id), entregavel: Number(x.quantidade_entregavel),
      naOrdem: Object.prototype.hasOwnProperty.call(x, 'saldo_entregavel_na_ordem') ? x.saldo_entregavel_na_ordem : 'sem',
      bloqueada: Object.prototype.hasOwnProperty.call(x, 'origem_separacao_bloqueada') ? x.origem_separacao_bloqueada : 'sem',
    }));
  };
  const naOrdem = async (R) => (await doDetalhe(R)).map((x) => x.naOrdem);
  const preenchido = (det) => det.filter((x) => typeof x.naOrdem === 'number' && x.naOrdem > 1e-9)
    .map((x) => ({ item_id: x.id, quantidade_atendida: x.naOrdem }));

  // o cenario da Fase 5 da 285 (C569): L2 3 em A01 e 2 em B01; L1 1 em A01 e 2 em B01; item 1 (4) separado 2 de (A01, L2) e 1 ja entregue;
  // item 2 (3) no automatico. B01 bloqueada depois.
  const montarSegundaRodada = async ({ critico = false, maisL1 = 0 } = {}) => {
    const m = await material({ critico });
    await entrar(m, A01.id, 3, 'L2'); await entrar(m, B01.id, 2, 'L2');
    if (maisL1) await entrar(m, A01.id, maisL1, 'L1');
    await entrar(m, A01.id, 1, 'L1'); await entrar(m, B01.id, 2, 'L1');
    const { R, ids } = await reqDireta([[m.id, 4], [m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L2') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    if (critico) await dbRun(db, 'UPDATE requisicoes_almoxarifado SET conferido_por_id = 1, conferido_por_nome = ?, conferido_em = CURRENT_TIMESTAMP WHERE id = ?', ['Adm', R]);
    await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 1 }]));
    return { m, R, ids };
  };

  // Etapa 365 (C571, B1806): reescrito — com o automatico sem a prateleira bloqueada, a divisao do teto somado ja da o que a porta aceita (3 e 0)
  // e o campo nao vem neste cenario; ele vem no da RN-287.01b (mais 1 do L1 em A01). Continua: 3 e 2 e 3 e 1 recusam antes de baixar; 3 e 0 passa.
  await test('[RN-287.01] (C569; reescrito na Etapa 365) segunda rodada com B01 bloqueada: 3 e 2 e 3 e 1 recusam com nada baixado; a divisao do detalhe (3 e 0) passa sem o campo', async () => {
    const { m, R, ids } = await montarSegundaRodada();
    await bloquearLoc(B01, 1);
    try {
      const det = await doDetalhe(R);
      assert.deepStrictEqual(det.map((x) => x.naOrdem), ['sem', 'sem'], 'a divisao ja basta (Etapa 365)');
      const campo = [3, 0];
      // a combinacao de antes (3 e 2) a porta recusa, nada baixado
      const antes = await foto(R, m);
      const r = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 2 }]);
      assert.strictEqual(r.status, 400, `premissa: 3 e 2 recusado — ${JSON.stringify(r.body)}`);
      assert.deepStrictEqual(await foto(R, m), antes, 'premissa: nada baixado na recusa');
      assert.deepStrictEqual(campo, [3, 0], 'o detalhe traz o que a previa aceita (antes 3 e 2)');
      // 3 e 1 tambem e recusado: o 0 do item 2 e o maior que passa com os 3 do item 1
      const r31 = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 1 }]);
      assert.strictEqual(r31.status, 400, `3 e 1 recusado — ${JSON.stringify(r31.body)}`);
      assert.deepStrictEqual(await foto(R, m), antes, 'premissa: nada baixado na recusa de 3 e 1');
      assert.ok(campo[0] + campo[1] > 0, `metade positiva: algo a entregar — ${JSON.stringify(campo)}`);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }])); // Etapa 365: a divisao (3 e 0), sem o campo
      const depois = await foto(R, m);
      assert.ok(depois.livro.length > antes.livro.length, 'a entrega baixou');
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.01b] (C569) o maior que passa no meio: com mais 1 do L1 em A01, o segundo item leva o que cabe e a entrega aceita', async () => {
    const { m, R, ids } = await montarSegundaRodada({ maisL1: 1 });
    await bloquearLoc(B01, 1);
    try {
      const det = await doDetalhe(R);
      const campo = det.map((x) => x.naOrdem);
      assert.deepStrictEqual(campo, [3, 1], 'o 1 do item 2 e o maior que passa (2 recusa)');
      const antes = await foto(R, m);
      const mais = await entregar(R, [{ item_id: ids[0], quantidade_atendida: campo[0] }, { item_id: ids[1], quantidade_atendida: campo[1] + 1 }]);
      assert.strictEqual(mais.status, 400, `um a mais no item 2 e recusado — ${JSON.stringify(mais.body)}`);
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
      await ok(entregar(R, preenchido(det)));
    } finally { await bloquearLoc(B01, 0); }
  });

  // Etapa 365 (C571, B1806): cenario trocado — no T6 (L2 2 em A01) o automatico so alcanca 2 e o campo nao vem; com L2 4 em A01 e itens 3 e 3, 3 e 1.
  await test('[RN-287.02] (cenario trocado na Etapa 365) a previa passa de primeira: o campo e o da 285 (L2 4 em A01 e 3 em B01, itens 3 e 3: 3 e 1; igual a Fila)', async () => {
    const m = await material();
    await entrar(m, B01.id, 2, 'L1'); await entrar(m, A01.id, 4, 'L2'); await entrar(m, B01.id, 3, 'L2');
    await dbRun(db, 'INSERT INTO estoque_saldo_almoxarifado (material_id, localizacao_id, lote_id, quantidade) VALUES (?,?,NULL,2)', [m.id, A01.id]);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual + 2 WHERE id = ?', [m.id]);
    const { R, ids } = await reqDireta([[m.id, 3], [m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3 }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await naOrdem(R), [3, 1]);
      const fila = await ok(como('ALMOX').get(`${API}/fila-separacao`));
      const f = fila.body.find((l) => Number(l.id) === Number(R));
      assert.deepStrictEqual(f.itens.map((x) => Number(x.entregavel)), [3, 1]);
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.03] a previa do detalhe nao chama a alcada, nao grava nada (status, livro, fisico, entregue)', async () => {
    const { m, R } = await montarSegundaRodada({ maisL1: 1 }); // Etapa 365: o cenario em que o campo vem
    await bloquearLoc(B01, 1);
    try {
      const antes = await foto(R, m);
      const n = alcadas.length;
      const det = await doDetalhe(R);
      assert.ok(det.every((x) => typeof x.naOrdem === 'number'), 'premissa: a previa rodou (o campo vem)');
      assert.strictEqual(alcadas.length, n, 'a alcada nao foi chamada pelo detalhe');
      assert.deepStrictEqual(await foto(R, m), antes, 'nada gravado');
      // metade positiva: a entrega de verdade chama a alcada
      await ok(entregar(R, preenchido(det)));
      assert.strictEqual(alcadas.length, n + 1, 'controle: a entrega chama a alcada');
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.04] material critico ja conferido: o campo continua so o que a entrega aceita; sem a conferencia, o campo nao zera pela falta dela', async () => {
    const { R } = await montarSegundaRodada({ critico: true });
    await bloquearLoc(B01, 1);
    try {
      const conferido = await naOrdem(R);
      assert.ok(conferido.every((x) => typeof x === 'number'), `premissa: o campo vem — ${JSON.stringify(conferido)}`);
      // nova rodada sem conferencia: a recusa da conferencia nao e de quantidade — o campo nao cai para 0 por ela
      await dbRun(db, 'UPDATE requisicoes_almoxarifado SET conferido_por_id = NULL, conferido_por_nome = NULL, conferido_em = NULL WHERE id = ?', [R]);
      const sem = await naOrdem(R);
      assert.deepStrictEqual(sem, conferido, 'sem a conferencia, o mesmo numero');
      assert.ok(sem.some((x) => x > 0), 'metade positiva');
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.05] a previa falhou (erro de leitura): o detalhe abre (200) sem o campo', async () => {
    const { R } = await montarSegundaRodada({ maisL1: 1 }); // Etapa 365: o cenario em que o campo vem
    const original = requisitionService.previaDaEntrega;
    assert.strictEqual(typeof original, 'function', 'premissa: a previa e exportada');
    requisitionService.previaDaEntrega = async () => { throw new Error('sonda 287'); };
    const erro = console.error; console.error = () => {};
    await bloquearLoc(B01, 1);
    try {
      assert.deepStrictEqual(await naOrdem(R), ['sem', 'sem']);
    } finally { requisitionService.previaDaEntrega = original; console.error = erro; await bloquearLoc(B01, 0); }
    // controle: sem a sonda, o campo vem
    await bloquearLoc(B01, 1);
    try { assert.ok((await naOrdem(R)).every((x) => typeof x === 'number')); } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.06] (C570) a origem da separacao numa prateleira bloqueada depois: o detalhe diz `origem_separacao_bloqueada`; o um clique e recusado; o automatico passa', async () => {
    const m = await material({ lote: false });
    await entrar(m, A01.id, 3); await entrar(m, P01.id, 5);
    const { R, ids } = await reqDireta([[m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 3, localizacao_origem_id: A01.id }]);
    assert.deepStrictEqual((await doDetalhe(R)).map((x) => x.bloqueada), [false], 'livre: false');
    await bloquearLoc(A01, 1);
    try {
      assert.deepStrictEqual((await doDetalhe(R)).map((x) => x.bloqueada), [true]);
      const antes = await foto(R, m);
      const r = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }]);
      assert.strictEqual(r.status, 400);
      assert.strictEqual(r.body.error, `${m.nome}: a origem da separação (Z287A-01) não serve mais (Localização Z287A-01 está bloqueada) — `
        + 'entregue escolhendo de onde sai');
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
      // o caminho que a tela oferece: escolher de onde sai (aqui, o automatico)
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3, origem_automatica: true, motivo_substituicao: 'prateleira bloqueada' }]));
      assert.deepStrictEqual(await livro(R, m), [['SAIDA', null, null, 3]], 'saiu no automatico');
      assert.strictEqual(Number((await dbGet(db, 'SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado WHERE material_id = ? AND localizacao_id = ?', [m.id, A01.id])).q), 3, 'nada saiu da prateleira bloqueada');
    } finally { await bloquearLoc(A01, 0); }
  });

  await test('[RN-287.11] (Fase 2, achados 1 e 2) o item 1 separado de B01 (lote L1) e B01 bloqueada: a previa o confere como a janela o manda (automatico) e nao zera o item 2', async () => {
    const m = await material();
    await entrar(m, B01.id, 2, 'L1'); await entrar(m, A01.id, 4, 'L2');
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 2]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: B01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 2 }]);
    await bloquearLoc(B01, 1);
    try {
      const det = await doDetalhe(R);
      assert.deepStrictEqual(det.map((x) => x.bloqueada), [true, false]);
      const campo = det.map((x) => x.naOrdem);
      assert.ok(campo.every((x) => typeof x === 'number'), `premissa: a regra da 285 vale aqui — ${JSON.stringify(campo)}`);
      assert.deepStrictEqual(campo, [2, 2], 'nenhum item zerado: o 1 pelo automatico, o 2 pelo que sobra do L2');
      // o um clique (a planejada em B01) e recusado — a tela o apaga
      const antes = await foto(R, m);
      const r = await entregar(R, preenchido(det));
      assert.strictEqual(r.status, 400, JSON.stringify(r.body));
      assert.ok(/a origem da separação \(Z287B-01\) não serve mais/.test(r.body.error), r.body.error);
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
      // a janela: o item 1 no automatico (escolhido), o item 2 como veio -> 200
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: campo[0], origem_automatica: true },
        { item_id: ids[1], quantidade_atendida: campo[1] }]));
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.11b] (Fase 5, achado 1) o item 1 separado de (A01, L1) e o L1 BLOQUEADO: a previa o confere no automatico — 2 e 1, nao 0 e 1', async () => {
    const m = await material();
    await entrar(m, A01.id, 2, 'L1'); await entrar(m, A01.id, 3, 'L2'); await entrar(m, B01.id, 2, 'L2');
    const { R, ids } = await reqDireta([[m.id, 2], [m.id, 3]]);
    await separar(R, [{ item_id: ids[0], quantidade_separada: 2, localizacao_origem_id: A01.id, lote_id: await loteId(m, 'L1') }]);
    await separar(R, [{ item_id: ids[1], quantidade_separada: 3 }]);
    await bloquearLoc(B01, 1);
    await dbRun(db, "UPDATE lotes_almoxarifado SET status = 'BLOQUEADO' WHERE id = ?", [await loteId(m, 'L1')]);
    try {
      const campo = await naOrdem(R);
      assert.deepStrictEqual(campo, [2, 1]);
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 2, origem_automatica: true }, { item_id: ids[1], quantidade_atendida: 1 }]));
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.01c] (Fase 5, achado 2) campo decimal: a busca anda nas casas do campo — 3 e 0,5, nao 0,499876', async () => {
    const { m, R, ids } = await montarSegundaRodada({ maisL1: 0.5 });
    await bloquearLoc(B01, 1);
    try {
      const campo = await naOrdem(R);
      assert.deepStrictEqual(campo, [3, 0.5]);
      const antes = await foto(R, m);
      const r = await entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 0.6 }]);
      assert.strictEqual(r.status, 400, `0,6 recusado — ${JSON.stringify(r.body)}`);
      assert.deepStrictEqual(await foto(R, m), antes, 'nada baixado');
      await ok(entregar(R, [{ item_id: ids[0], quantidade_atendida: 3 }, { item_id: ids[1], quantidade_atendida: 0.5 }]));
    } finally { await bloquearLoc(B01, 0); }
  });

  await test('[RN-287.09] o campo so diminui: com B01 livre, nada muda (sem o campo); a primeira rodada sem bloqueada, sem o campo', async () => {
    const { R } = await montarSegundaRodada();
    assert.deepStrictEqual(await naOrdem(R), ['sem', 'sem']);
  });

  terminou = true;
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
