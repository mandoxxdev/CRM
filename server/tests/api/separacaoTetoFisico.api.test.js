/**
 * Etapa 95 — a separacao nao aceita mais do que existe na prateleira (C169, D (60), features 05 com a 04 e a 07).
 *
 * Antes, o separavel de um item era `disponivel do material + reserva do item`: o separado ainda nao entregue nunca
 * era descontado — nem do proprio item (C1: pede 6, fisico 4, separou 4, separava +2) nem das outras requisicoes
 * (M2: duas requisicoes sem reserva separavam 4 cada com 4 fisicos) nem dos outros itens da mesma rodada (M4). A conta
 * nova e o TETO do item (plano, "Regras de negocio", forma da Fase 2):
 *   teto = max(0, r - c) + max(0, disp - csrOutros - max(0, c - r))
 * com disp = disponivel do motor (sem a reserva do item), r = reserva ativa do item, c = caixa do item (separado -
 * entregue) e csrOutros = caixa sem reserva dos outros itens ativos do material; arredondado a 1e-6.
 *
 * Usuarios reais por header (molde 92-94): S sem perfil (PRODUCAO) cria pela rota; ADMIN superadmin aprova pela rota e
 * da entrada solta (movimentacoes/v2 ENTRADA — sem reserva; a reserva na chegada e so da nota, D4 da 74); ALMOX e
 * ALMOX2 (ALMOXARIFE) separam, conferem, liberam e entregam. Material comum (exceto onde dito), custo 0,1.
 *
 * T0: RN-01, RN-02, RN-04, RN-06 (a)(b)(c) e os indices (B478). T0b: RN-07 (a segunda rodada da entrega, B477).
 * T2: RN-05 (a aprovacao nao reserva a caixa sem reserva de outro item, B469).
 * T1: RN-03 e RN-06 (d) (a fila e o detalhe dizem o que a porta aceita, B472; o entregavel da B477 no detalhe).
 * Casos `[95 RN-xx]`.
 * Plano: docs/superpowers/plans/2026-10-09-almoxarifado-etapa95-separacao-limitada-ao-fisico.md
 *
 * Executar: cd server && node tests/api/separacaoTetoFisico.api.test.js
 */
const assert = require('assert');
// Etapa 300 (D (299) 3, B1704): as recusas de saldo escrevem o numero em pt-BR (virgula na fracao, ponto no milhar)
const br = (n) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const { PERFIS } = require('../../services/almoxarifado/permissions');
const reservaChegadaService = require('../../services/almoxarifado/reservaChegadaService');
const requisitionService = require('../../services/almoxarifado/requisitionService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ')}`); });
}

const USERS = {
  ADMIN: { id: 1, nome: 'Adm 95', role: 'admin', is_superadmin: 1, email: 'a95@t.com' },
  S: { id: 9501, nome: 'Solic 95', role: 'user', email: 's95@t.com' }, // sem perfil = PRODUCAO
  ALMOX: { id: 9502, nome: 'Almox 95', role: 'user', email: 'x95@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
  ALMOX2: { id: 9503, nome: 'Almox2 95', role: 'user', email: 'y95@t.com', perfil_almoxarifado: PERFIS.ALMOXARIFE },
};
const API = '/api/almoxarifado';
let seq = 0;
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

// Literal S2 (plano, Contrato): forma inalterada; o `disponível` passa a ser o teto (B471).
const S2 = (nome, q, max, pend, disp) => `${nome}: não é possível separar ${br(q)} PC. Máximo: ${br(max)} (pendente: ${br(pend)}, disponível: ${br(disp)})`;

(async () => {
  console.log('\n=== Etapa 95: a separacao nao aceita mais do que existe na prateleira ===\n');
  const { app, db, setUser } = await createTestApp({ user: { ...USERS.ADMIN } });
  setUser({ ...USERS.ADMIN });
  app.use((req, res, next) => { const k = req.headers['x-teste-usuario']; setUser({ ...(USERS[k] || USERS.ADMIN) }); next(); });
  const stack = app._router.stack; const mw = stack.pop();
  const iJson = stack.findIndex((l) => l.name === 'jsonParser');
  assert.ok(iJson >= 0, 'premissa: jsonParser na pilha');
  stack.splice(iJson + 1, 0, mw);
  const como = (k) => ({
    get: (u) => request(app).get(u).set('x-teste-usuario', k).then((x) => x),
    post: (u, b = {}) => request(app).post(u).set('x-teste-usuario', k).send(b).then((x) => x),
    put: (u, b = {}) => request(app).put(u).set('x-teste-usuario', k).send(b).then((x) => x),
  });

  const nomes = new Map();
  const material = async (fisico = 0, critico = 0) => {
    const c = `E95-${++seq}`;
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, quantidade_atual, quantidade_minima,
        ativo, material_critico, custo_unitario) VALUES (?, ?, 'PC', ?, 0, 1, ?, 0.1)`, [c, c, fisico, critico])).lastID;
    nomes.set(id, c);
    return id;
  };
  const loc = async (n) => {
    const c = `E95L-${n}-${++seq}`;
    return { id: (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, n])).lastID, codigo: c };
  };
  // Pela rota do solicitante; itens: [[material, qtd], ...]
  const req = async (itens) => {
    const cr = await como('S').post('/api/requisicoes-material', {
      setor: 'Comercial', urgencia: 'NORMAL', os_referencia: 'OS-95',
      itens: itens.map(([m, q]) => ({ material_id: m, quantidade: q })),
    });
    assert.ok(cr.body.id, `criar: ${cr.status} ${JSON.stringify(cr.body)}`);
    const ids = (await dbAll(db, 'SELECT id FROM itens_requisicao_almoxarifado WHERE requisicao_id=? ORDER BY id', [cr.body.id])).map((r) => r.id);
    return { R: cr.body.id, ids };
  };
  const aprovar = async (R) => {
    const r = await como('ADMIN').put(`${API}/requisicoes/${R}/aprovar`, {});
    assert.strictEqual(r.status, 200, `aprovar: ${JSON.stringify(r.body)}`);
    return r;
  };
  const entrar = async (m, q, destino) => {
    const r = await como('ADMIN').post(`${API}/movimentacoes/v2`, {
      material_id: m, tipo: 'ENTRADA', quantidade: q, motivo: 'e95', ...(destino ? { localizacao_destino_id: destino } : {}),
    });
    assert.strictEqual(r.status, 201, `entrada: ${JSON.stringify(r.body)}`);
  };
  const separar = (R, pares, u = 'ALMOX') => como(u).put(`${API}/requisicoes/${R}/separar`, {
    itens_separados: pares.map(([item_id, q, origem]) => ({ item_id, quantidade_separada: q, ...(origem ? { localizacao_origem_id: origem } : {}) })),
  });
  const entregar = (R, pares, u = 'ALMOX') => como(u).put(`${API}/requisicoes/${R}/entregar`, {
    itens_atendidos: pares.map(([item_id, q]) => ({ item_id, quantidade_atendida: q })),
  });
  const ok = (r, msg = '') => assert.strictEqual(r.status, 200, `${msg} ${JSON.stringify(r.body)}`);
  const recusa = (r, literal) => {
    assert.strictEqual(r.status, 400, `esperava 400, veio ${r.status} ${JSON.stringify(r.body)}`);
    if (literal) assert.strictEqual(r.body.error, literal);
  };
  const item = (id) => dbGet(db, 'SELECT * FROM itens_requisicao_almoxarifado WHERE id=?', [id]);
  const reqRow = (R) => dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id=?', [R]);
  const rodadas = (R) => dbAll(db, 'SELECT * FROM separacoes_requisicao_almoxarifado WHERE requisicao_id=? ORDER BY id', [R]);
  const mat = (m) => dbGet(db, 'SELECT quantidade_atual, quantidade_reservada FROM materiais_almoxarifado WHERE id=?', [m]);
  const reservaAtiva = async (R) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade - COALESCE(quantidade_utilizada,0)),0) q
    FROM reservas_material_almoxarifado WHERE requisicao_id=? AND status='ATIVA'`, [R])).q);
  // "nada gravado": item, rodadas, status e conferencia iguais ao retrato
  const retrato = async (R, ids) => JSON.stringify({
    itens: await Promise.all(ids.map(async (i) => (await item(i)).quantidade_separada)),
    rodadas: (await rodadas(R)).length,
    req: (({ status, conferido_por_id }) => ({ status, conferido_por_id }))(await reqRow(R)),
  });

  // Cenarios da sonda 1 (pede 6, fisico 4). Com reserva: a entrada vem ANTES da aprovacao (a aprovacao reserva 4).
  const comReserva = async (fisico = 4, pede = 6, critico = 0) => {
    const m = await material(0, critico); await entrar(m, fisico);
    const a = await req([[m, pede]]); await aprovar(a.R);
    assert.strictEqual(await reservaAtiva(a.R), Math.min(fisico, pede), 'premissa: a aprovacao reservou');
    return { m, ...a };
  };
  // Sem reserva: aprovada sem estoque; o material chega solto depois.
  const semReserva = async (fisico = 4, pede = 6) => {
    const m = await material(0);
    const a = await req([[m, pede]]); await aprovar(a.R);
    await entrar(m, fisico);
    assert.strictEqual(await reservaAtiva(a.R), 0, 'premissa: sem reserva');
    return { m, ...a };
  };

  // ───────────────────────────── RN-01 ─────────────────────────────
  await test('[95 RN-01] C1 (o C169): reserva 4, separou 4 de 6 -> +2 recusado (Maximo: 0), nada gravado', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    const antes = await retrato(R, ids);
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
    assert.strictEqual(await retrato(R, ids), antes, 'a recusa nao grava nada');
  });

  await test('[95 RN-01] C2: reserva 4, separou 3 -> +2 recusado (Maximo: 1), +1 aceito', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 3]]));
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 1, 3, 1));
    ok(await separar(R, [[ids[0], 1]]));
  });

  await test('[95 RN-01] C3: legado PARCIALMENTE_RESERVADA com 4 separados (escritor direto) -> +2 recusado', async () => {
    const { m, R, ids } = await comReserva();
    assert.strictEqual((await reqRow(R)).status, 'PARCIALMENTE_RESERVADA', 'premissa');
    await dbRun(db, 'UPDATE itens_requisicao_almoxarifado SET quantidade_separada=4 WHERE id=?', [ids[0]]);
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
  });

  await test('[95 RN-01] C4: SEM reserva (4 chegam soltos), separou 4 -> +2 recusado', async () => {
    const { m, R, ids } = await semReserva();
    ok(await separar(R, [[ids[0], 4]]));
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
  });

  await test('[95 RN-01] C5: reserva 4, separou 4, entregou 2 (PARCIALMENTE_ATENDIDA) -> +2 recusado', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    ok(await entregar(R, [[ids[0], 2]]));
    assert.strictEqual((await reqRow(R)).status, 'PARCIALMENTE_ATENDIDA', 'premissa');
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
  });

  await test('[95 RN-01] C6: reserva 4, separou 4, +1 livre depois -> +2 recusado (Maximo: 1), +1 aceito', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    await entrar(m, 1);
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 1, 2, 1));
    ok(await separar(R, [[ids[0], 1]]));
  });

  await test('[95 RN-01] C7: sem reserva, separou 2 de 4 fisicos -> +3 recusado (Maximo: 2), +2 aceito', async () => {
    const { m, R, ids } = await semReserva();
    ok(await separar(R, [[ids[0], 2]]));
    recusa(await separar(R, [[ids[0], 3]]), S2(nomes.get(m), 3, 2, 4, 2));
    ok(await separar(R, [[ids[0], 2]]));
  });

  await test('[95 RN-01] M2: R1 e R2 sem reserva, R1 separa os 4 -> R2 separar 4 recusado (Maximo: 0); R1 entrega 4', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 4]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const antes = await retrato(b.R, b.ids);
    recusa(await separar(b.R, [[b.ids[0], 4]]), S2(nomes.get(m), 4, 0, 4, 0));
    assert.strictEqual(await retrato(b.R, b.ids), antes);
    ok(await entregar(a.R, [[a.ids[0], 4]]), 'a dona da caixa entrega');
  });

  await test('[95 RN-01] M5: dois itens do mesmo material sem reserva, em duas rodadas (4, depois 4) -> a 2a recusada', async () => {
    const m = await material(0);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    recusa(await separar(a.R, [[a.ids[1], 4]]), S2(nomes.get(m), 4, 0, 4, 0));
  });

  await test('[95 RN-01] E3 (critico): separa 4 de 4, ALMOX2 confere, +2 recusado e a conferencia fica intacta', async () => {
    const { m, R, ids } = await comReserva(4, 6, 1);
    ok(await separar(R, [[ids[0], 4]]));
    ok(await como('ALMOX2').put(`${API}/requisicoes/${R}/conferir-separacao`, {}), 'conferir');
    assert.strictEqual(Number((await reqRow(R)).conferido_por_id), USERS.ALMOX2.id, 'premissa');
    recusa(await separar(R, [[ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
    assert.strictEqual(Number((await reqRow(R)).conferido_por_id), USERS.ALMOX2.id, 'a recusa nao limpa a conferencia');
  });

  await test('[95 RN-01] (s6) R1 liberada para retirada com 4 na caixa sem reserva -> R2 separar 4 recusado', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 4]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    ok(await como('ALMOX').put(`${API}/requisicoes/${a.R}/liberar-retirada`, {}), 'liberar');
    assert.strictEqual((await reqRow(a.R)).status, 'PRONTA_PARA_RETIRADA', 'premissa');
    recusa(await separar(b.R, [[b.ids[0], 4]]), S2(nomes.get(m), 4, 0, 4, 0));
  });

  await test('[95 RN-01] P4 (Fase 2, I1): caixa de outra sem reserva nao come a RESERVA do item -> R3 separa os 4 reservados', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    await entrar(m, 4);
    const c = await req([[m, 4]]); await aprovar(c.R);
    assert.strictEqual(await reservaAtiva(c.R), 4, 'premissa: R3 reservou 4');
    // mudado na Etapa 97: a SAIDA avulsa que montava este estado levaria a caixa de A e agora recusa (corretamente,
    // B491); o estado e remontado pelo escritor de legado (o fisico baixa direto, como a 96 fez com o torto) e as
    // assercoes nao mudam.
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual - 4 WHERE id = ?', [m]);
    assert.deepStrictEqual(await mat(m), { quantidade_atual: 4, quantidade_reservada: 4 }, 'premissa: fisico 4, reservado 4');
    ok(await separar(c.R, [[c.ids[0], 4]]), 'R3 separa a propria reserva');
  });

  await test('[95 RN-01] decimal (Fase 2, I2): fisico 0,3, caixa de outra 0,1 -> 0,3 recusado (Maximo: 0.2), 0,2 aceito', async () => {
    const m = await material(0);
    const a = await req([[m, 0.1]]); await aprovar(a.R);
    const b = await req([[m, 0.3]]); await aprovar(b.R);
    await entrar(m, 0.3);
    ok(await separar(a.R, [[a.ids[0], 0.1]]));
    recusa(await separar(b.R, [[b.ids[0], 0.3]]), S2(nomes.get(m), 0.3, 0.2, 0.3, 0.2));
    ok(await separar(b.R, [[b.ids[0], 0.2]]), 'separar o teto exato');
  });

  await test('[95 RN-01] P1 (Fase 2, B1/B476): duas requisicoes sem reserva separam os mesmos 4 AO MESMO TEMPO -> so uma passa', async () => {
    const placar = [];
    for (let k = 0; k < 5; k++) {
      const m = await material(0);
      const a = await req([[m, 4]]); await aprovar(a.R);
      const b = await req([[m, 4]]); await aprovar(b.R);
      await entrar(m, 4);
      const [s1, s2] = await Promise.all([separar(a.R, [[a.ids[0], 4]], 'ALMOX'), separar(b.R, [[b.ids[0], 4]], 'ALMOX2')]);
      placar.push([s1.status, s2.status].sort().join('/'));
    }
    assert.deepStrictEqual(placar, Array(5).fill('200/400'), `rodadas: ${placar.join(' ')}`);
  });

  await test('[95 RN-01] guarda K1: reserva 4 de 4, separou 2 -> +2 aceito', async () => {
    const { R, ids } = await comReserva(4, 4);
    ok(await separar(R, [[ids[0], 2]]));
    ok(await separar(R, [[ids[0], 2]]));
  });

  await test('[95 RN-01] guarda K2: reserva total (fisico 10, pede 6), nada separado -> 6 aceito', async () => {
    const { R, ids } = await comReserva(10, 6);
    ok(await separar(R, [[ids[0], 6]]));
  });

  await test('[95 RN-01] guarda K3: reserva parcial (4 de 6), nada separado -> 4 aceito', async () => {
    const { R, ids } = await comReserva(4, 6);
    ok(await separar(R, [[ids[0], 4]]));
  });

  await test('[95 RN-01] guarda K4: a caixa de outra COBERTA pela reserva dela nao desconta duas vezes (fisico 8) -> 4 aceito', async () => {
    const m = await material(0); await entrar(m, 4);
    const a = await req([[m, 4]]); await aprovar(a.R);
    assert.strictEqual(await reservaAtiva(a.R), 4, 'premissa');
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const b = await req([[m, 4]]); await aprovar(b.R);
    assert.strictEqual(await reservaAtiva(b.R), 0, 'premissa: R2 sem reserva');
    await entrar(m, 4);
    ok(await separar(b.R, [[b.ids[0], 4]]));
  });

  await test('[95 RN-01] guarda M1: R1 reserva 4 de 4 e separa 4; R2 sem reserva -> separar 1 recusado', async () => {
    const m = await material(0); await entrar(m, 4);
    const a = await req([[m, 4]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const b = await req([[m, 4]]); await aprovar(b.R);
    recusa(await separar(b.R, [[b.ids[0], 1]]));
  });

  await test('[95 RN-01] guarda M6: dois itens, o 1o com reserva 4 de 4 e separado -> o 2o separar 1 recusado', async () => {
    const m = await material(0); await entrar(m, 4);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    recusa(await separar(a.R, [[a.ids[1], 1]]));
  });

  // ───────────────────────────── RN-02 ─────────────────────────────
  await test('[95 RN-02] M4: uma rodada, dois itens do mesmo material sem reserva, fisico 4: 4 + 4 recusado no 2o, nada gravado; 2 + 2 aceito', async () => {
    const m = await material(0);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    const antes = await retrato(a.R, a.ids);
    recusa(await separar(a.R, [[a.ids[0], 4], [a.ids[1], 4]]), S2(nomes.get(m), 4, 0, 4, 0));
    assert.strictEqual(await retrato(a.R, a.ids), antes, 'nada gravado');
    ok(await separar(a.R, [[a.ids[0], 2], [a.ids[1], 2]]));
  });

  await test('[95 RN-02] o mesmo item duas vezes no payload (4 + 1 com teto 4) -> recusado na 2a entrada', async () => {
    const { m, R, ids } = await semReserva(4, 6);
    recusa(await separar(R, [[ids[0], 4], [ids[0], 1]]), S2(nomes.get(m), 1, 0, 2, 0));
    assert.strictEqual(Number((await item(ids[0])).quantidade_separada), 0);
  });

  await test('[95 RN-02] guarda: cada item com a sua reserva (4 e 4, fisico 8) -> 4 + 4 aceito', async () => {
    const m = await material(0); await entrar(m, 8);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    assert.strictEqual(await reservaAtiva(a.R), 8, 'premissa');
    ok(await separar(a.R, [[a.ids[0], 4], [a.ids[1], 4]]));
  });

  // ───────────────────────────── RN-04 ─────────────────────────────
  await test('[95 RN-04] C2 separando 1 (o maximo real) grava maximo 1, nao divergente', async () => {
    const { R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 3]]));
    ok(await separar(R, [[ids[0], 1]]));
    const rs = await rodadas(R);
    const its = JSON.parse(rs[rs.length - 1].itens_json);
    assert.deepStrictEqual(its.map((x) => [x.maximo, x.divergente]), [[1, false]]);
  });

  // ───────────────────────────── RN-06 ─────────────────────────────
  await test('[95 RN-06 (a)] C1 depois da rodada recusada: entregar 4 -> PARCIALMENTE_ATENDIDA, fisico 0, item 4/4', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    recusa(await separar(R, [[ids[0], 2]]));
    ok(await entregar(R, [[ids[0], 4]]));
    assert.strictEqual((await reqRow(R)).status, 'PARCIALMENTE_ATENDIDA');
    assert.strictEqual(Number((await mat(m)).quantidade_atual), 0);
    const it = await item(ids[0]);
    assert.deepStrictEqual([Number(it.quantidade_separada), Number(it.quantidade_entregue)], [4, 4]);
  });

  await test('[95 RN-06 (a)] E1: segunda rodada sem separar (a propria reserva) -> 200 ENTREGUE como hoje', async () => {
    const m = await material(6);
    const a = await req([[m, 6]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 2]]));
    ok(await entregar(a.R, [[a.ids[0], 2]]));
    ok(await entregar(a.R, [[a.ids[0], 4]]));
    assert.strictEqual((await reqRow(a.R)).status, 'ENTREGUE');
  });

  await test('[95 RN-06 (a)] E2: o mesmo com material critico -> 400 como hoje', async () => {
    const m = await material(6, 1);
    const a = await req([[m, 6]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 2]]));
    ok(await como('ALMOX2').put(`${API}/requisicoes/${a.R}/conferir-separacao`, {}));
    ok(await entregar(a.R, [[a.ids[0], 2]]));
    const e = await entregar(a.R, [[a.ids[0], 4]]);
    recusa(e);
    assert.match(e.body.error, /material crítico só sai depois de separado e conferido/);
  });

  await test('[95 RN-06 (b)] O1: origem no mesmo par (com saldo em outro endereco, B474) -> a mesma mensagem da 59', async () => {
    const A = await loc('A'); const B = await loc('B'); const m = await material(0);
    await entrar(m, 4, A.id); await entrar(m, 10, B.id);
    const a = await req([[m, 10]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 4, A.id]]));
    recusa(await separar(a.R, [[a.ids[0], 2, A.id]]),
      `${nomes.get(m)}: O saldo em ${A.codigo} (0) não cobre a quantidade (2) — a saída tiraria de outros endereços`);
  });

  await test('[95 RN-06 (c)] L1: a liberacao da 75 distribui como hoje; quem espera separa os 2 livres e nao mais', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const b = await req([[m, 4]]);
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status='AGUARDANDO_ESTOQUE', aprovador_id=1 WHERE id=?", [b.R]);
    await entrar(m, 2);
    await reservaChegadaService.reservarLiberacaoParaQuemEspera(db, USERS.ADMIN, { material_id: m, quantidade: 2 });
    assert.strictEqual(await reservaAtiva(a.R), 2, 'como hoje (B475): o hold vai para quem tem caixa');
    assert.strictEqual(await reservaAtiva(b.R), 0);
    recusa(await separar(b.R, [[b.ids[0], 3]]), S2(nomes.get(m), 3, 2, 4, 2));
    ok(await separar(b.R, [[b.ids[0], 2]]), 'o hold de R1 cobre a caixa dela — os 2 que entraram continuam livres');
  });

  // ───────────────────────────── RN-07 (T0b, B477) ─────────────────────────────
  // P3: R2 (pede 6, reserva 2, separa 2, entrega 2 — PARCIALMENTE_ATENDIDA, fisico 0) e R1 (pede 4, sem reserva,
  // entrada solta de 4, separa 4). A "segunda rodada" de R2 entregava pelo disponivel + reserva, que contava a caixa
  // sem reserva de R1 como livre.
  const montarP3 = async (r1Separa) => {
    const m = await material(2);
    const b = await req([[m, 6]]); await aprovar(b.R);
    assert.strictEqual(await reservaAtiva(b.R), 2, 'premissa: R2 reservou 2');
    ok(await separar(b.R, [[b.ids[0], 2]])); ok(await entregar(b.R, [[b.ids[0], 2]]));
    assert.strictEqual((await reqRow(b.R)).status, 'PARCIALMENTE_ATENDIDA', 'premissa');
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    if (r1Separa) ok(await separar(a.R, [[a.ids[0], 4]]));
    return { m, a, b };
  };

  await test('[95 RN-07] P3: a segunda rodada de R2 nao leva a caixa sem reserva de R1 (400); R1 entrega a propria caixa', async () => {
    const { m, a, b } = await montarP3(true);
    const e = await entregar(b.R, [[b.ids[0], 4]]);
    recusa(e, `${nomes.get(m)}: não é possível entregar 4 PC. Máximo: 0 (pendente: 4, disponível: 4)`);
    ok(await entregar(a.R, [[a.ids[0], 4]]), 'R1 entrega a propria caixa');
    assert.strictEqual((await reqRow(a.R)).status, 'ENTREGUE');
  });

  await test('[95 RN-07] controle: sem a caixa de R1 (R1 nao separou), a mesma segunda rodada de R2 entrega 4', async () => {
    const { b } = await montarP3(false);
    ok(await entregar(b.R, [[b.ids[0], 4]]));
    assert.strictEqual((await reqRow(b.R)).status, 'ENTREGUE');
  });

  await test('[95 RN-07] parcial: R1 com 3 na caixa de 4 livres -> a segunda rodada de R2 entrega so 1 (2 recusado)', async () => {
    const m = await material(2);
    const b = await req([[m, 6]]); await aprovar(b.R);
    ok(await separar(b.R, [[b.ids[0], 2]])); ok(await entregar(b.R, [[b.ids[0], 2]]));
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 3]]));
    recusa(await entregar(b.R, [[b.ids[0], 2]]), `${nomes.get(m)}: não é possível entregar 2 PC. Máximo: 1 (pendente: 4, disponível: 4)`);
    ok(await entregar(b.R, [[b.ids[0], 1]]));
    ok(await entregar(a.R, [[a.ids[0], 3]]), 'R1 entrega a propria caixa');
  });

  // ───────────────────────────── RN-05 (T2, B469) ─────────────────────────────
  // M3: R1 (sem reserva) com os 4 fisicos na caixa; R2 criada e aprovada DEPOIS. A aprovacao reservava a caixa de R1
  // (o disponivel do motor nao sabe da caixa) e R1 nao entregava mais o que separou.
  const montarM3 = async (fisicoExtra = 0) => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    if (fisicoExtra) await entrar(m, fisicoExtra);
    const b = await req([[m, 4]]);
    return { m, a, b };
  };

  await test('[95 RN-05] M3 pela rota: a aprovacao de R2 nao reserva a caixa de R1; R1 entrega os 4 que separou', async () => {
    const { a, b } = await montarM3();
    await aprovar(b.R);
    assert.strictEqual(await reservaAtiva(b.R), 0, 'R2 nao reserva a caixa de R1');
    assert.ok(!['PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA'].includes((await reqRow(b.R)).status),
      `status pos-aprovacao de sempre (C172), veio ${(await reqRow(b.R)).status}`);
    ok(await entregar(a.R, [[a.ids[0], 4]]), 'a dona da caixa entrega');
    assert.strictEqual((await reqRow(a.R)).status, 'ENTREGUE');
  });

  await test('[95 RN-05] fisico 6 com a mesma caixa de 4: R2 reserva so os 2 livres', async () => {
    const { a, b } = await montarM3(2);
    await aprovar(b.R);
    assert.strictEqual(await reservaAtiva(b.R), 2);
    assert.strictEqual((await reqRow(b.R)).status, 'PARCIALMENTE_RESERVADA');
    ok(await entregar(a.R, [[a.ids[0], 4]]), 'a dona da caixa entrega');
  });

  await test('[95 RN-05] pelo servico: reservarItensAprovacao direto devolve reservas [] no M3', async () => {
    const { b } = await montarM3();
    const out = await requisitionService.reservarItensAprovacao(db, b.R, USERS.ADMIN, { numero: 'E95-M3' });
    assert.deepStrictEqual(out, { status: null, reservas: [] });
  });

  await test('[95 RN-05] guarda: sem caixa nenhuma, a aprovacao reserva como hoje (fisico 4, pede 4 -> 4)', async () => {
    const m = await material(0); await entrar(m, 4);
    const b = await req([[m, 4]]); await aprovar(b.R);
    assert.strictEqual(await reservaAtiva(b.R), 4);
    assert.strictEqual((await reqRow(b.R)).status, 'TOTALMENTE_RESERVADA');
  });

  await test('[95 RN-05] P5b (Fase 2, B2): a PROPRIA caixa sem reserva nao desconta — reserva 6, separa os 2 que faltam', async () => {
    // Legado da A45: pede 6, 4 na caixa sem reserva, em AGUARDANDO_APROVACAO_VALOR (escritor direto); fisico 6.
    const m = await material(0); await entrar(m, 6);
    const a = await req([[m, 6]]);
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status='AGUARDANDO_APROVACAO_VALOR' WHERE id=?", [a.R]);
    await dbRun(db, 'UPDATE itens_requisicao_almoxarifado SET quantidade_separada=4 WHERE id=?', [a.ids[0]]);
    const out = await requisitionService.reservarItensAprovacao(db, a.R, USERS.ADMIN, { numero: 'E95-P5b' });
    assert.deepStrictEqual([out.status, out.reservas.map((r) => r.quantidade)], ['TOTALMENTE_RESERVADA', [6]]);
    await dbRun(db, 'UPDATE requisicoes_almoxarifado SET status=? WHERE id=?', [out.status, a.R]);
    const o = await req([[m, 2]]); await aprovar(o.R);
    assert.strictEqual(await reservaAtiva(o.R), 0, 'outra requisicao nao reserva o que e de A');
    ok(await separar(a.R, [[a.ids[0], 2]]), 'A separa os 2 que reservou');
  });

  // ───────────────────────────── RN-03 (T1, B472) ─────────────────────────────
  // A fila (64) e o detalhe dizem o que a porta aceita: fila.itens[].separavel = detalhe.itens[].quantidade_separavel.
  const daFila = async (R) => (await como('ALMOX').get(`${API}/fila-separacao`)).body.find((l) => Number(l.id) === Number(R));
  const detalheItem = async (R, itemId) => {
    const d = await como('ALMOX').get(`${API}/requisicoes/${R}`);
    assert.strictEqual(d.status, 200, JSON.stringify(d.body));
    return d.body.itens.find((i) => Number(i.id) === Number(itemId));
  };
  const naFila = async (R, itemId) => {
    const l = await daFila(R);
    assert.ok(l, `a requisicao ${R} nao esta na fila`);
    const it = l.itens.find((i) => Number(i.item_id) === Number(itemId));
    assert.ok(it, `o item ${itemId} nao esta na linha da fila`);
    return { etapas: l.etapas, separavel: it.separavel };
  };
  // O numero da fila e do detalhe; e a porta: q aceito, q + 0,5 recusado (num estado em que q ainda cabe no pedido).
  const conferirTres = async (R, itemId, esperado, { porta = true } = {}) => {
    const f = await naFila(R, itemId);
    const d = await detalheItem(R, itemId);
    assert.deepStrictEqual([f.separavel, d.quantidade_separavel], [esperado, esperado], `fila/detalhe (etapas ${f.etapas})`);
    if (porta) {
      recusa(await separar(R, [[itemId, Math.round((esperado + 0.5) * 1e6) / 1e6]]));
      if (esperado > 0) ok(await separar(R, [[itemId, esperado]]), 'a porta aceita o numero da fila');
    }
    return f;
  };

  await test('[95 RN-03] C1: fila 0 (AGUARDANDO_SALDO + ENTREGAR, sem SEPARAR), detalhe 0; saldo_atual e entregavel de hoje (RN-06 d)', async () => {
    const { R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    const d = await detalheItem(R, ids[0]);
    assert.deepStrictEqual([d.saldo_separavel, d.quantidade_separavel, d.saldo_atual, d.quantidade_entregavel], [0, 0, 4, 4]);
    const f = await conferirTres(R, ids[0], 0);
    assert.ok(f.etapas.includes('AGUARDANDO_SALDO') && f.etapas.includes('ENTREGAR') && !f.etapas.includes('SEPARAR'), JSON.stringify(f.etapas));
  });

  await test('[95 RN-03] C1 depois de uma entrada de 2: SEPARAR com separavel 2 na fila e no detalhe', async () => {
    const { m, R, ids } = await comReserva();
    ok(await separar(R, [[ids[0], 4]]));
    await entrar(m, 2);
    const f = await conferirTres(R, ids[0], 2);
    assert.ok(f.etapas.includes('SEPARAR'), JSON.stringify(f.etapas));
  });

  await test('[95 RN-03] C2..C7: fila = detalhe = o que a porta aceita (1, 0, 0, 0, 1, 2)', async () => {
    const c2 = await comReserva(); ok(await separar(c2.R, [[c2.ids[0], 3]]));
    await conferirTres(c2.R, c2.ids[0], 1);
    const c3 = await comReserva();
    await dbRun(db, 'UPDATE itens_requisicao_almoxarifado SET quantidade_separada=4 WHERE id=?', [c3.ids[0]]);
    await conferirTres(c3.R, c3.ids[0], 0);
    const c4 = await semReserva(); ok(await separar(c4.R, [[c4.ids[0], 4]]));
    await conferirTres(c4.R, c4.ids[0], 0);
    const c5 = await comReserva(); ok(await separar(c5.R, [[c5.ids[0], 4]])); ok(await entregar(c5.R, [[c5.ids[0], 2]]));
    await conferirTres(c5.R, c5.ids[0], 0);
    const c6 = await comReserva(); ok(await separar(c6.R, [[c6.ids[0], 4]])); await entrar(c6.m, 1);
    await conferirTres(c6.R, c6.ids[0], 1);
    const c7 = await semReserva(); ok(await separar(c7.R, [[c7.ids[0], 2]]));
    await conferirTres(c7.R, c7.ids[0], 2);
  });

  await test('[95 RN-03] M2: R2 com ["AGUARDANDO_SALDO"] e separavel 0 na fila e no detalhe', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 4]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const f = await conferirTres(b.R, b.ids[0], 0);
    assert.deepStrictEqual(f.etapas, ['AGUARDANDO_SALDO']);
  });

  await test('[95 RN-03] M5: o 2o item do mesmo material (o 1o com os 4 na caixa) mostra 0 na fila e no detalhe', async () => {
    const m = await material(0);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    await conferirTres(a.R, a.ids[1], 0);
  });

  await test('[95 RN-03] P4 (Fase 2): R3 com reserva 4 mostra 4 na fila e no detalhe, e a porta aceita', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    await entrar(m, 4);
    const c = await req([[m, 4]]); await aprovar(c.R);
    // mudado na Etapa 97: a SAIDA avulsa que montava este estado levaria a caixa de A e agora recusa (corretamente,
    // B491); o estado e remontado pelo escritor de legado (o fisico baixa direto, como a 96 fez com o torto) e as
    // assercoes nao mudam.
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = quantidade_atual - 4 WHERE id = ?', [m]);
    const f = await naFila(c.R, c.ids[0]); const d = await detalheItem(c.R, c.ids[0]);
    assert.deepStrictEqual([f.separavel, d.quantidade_separavel], [4, 4]);
    ok(await separar(c.R, [[c.ids[0], 4]]));
  });

  await test('[95 RN-03] decimal (Fase 2): fila e detalhe dizem 0.2 (nao 0.19999999999999998)', async () => {
    const m = await material(0);
    const a = await req([[m, 0.1]]); await aprovar(a.R);
    const b = await req([[m, 0.3]]); await aprovar(b.R);
    await entrar(m, 0.3);
    ok(await separar(a.R, [[a.ids[0], 0.1]]));
    const f = await naFila(b.R, b.ids[0]); const d = await detalheItem(b.R, b.ids[0]);
    assert.deepStrictEqual([f.separavel, d.quantidade_separavel, d.saldo_separavel], [0.2, 0.2, 0.2]);
    ok(await separar(b.R, [[b.ids[0], 0.2]]));
  });

  await test('[95 RN-03] (B477) P3 no detalhe: a segunda rodada de R2 nao oferece a caixa de R1 (quantidade_entregavel 0)', async () => {
    const { a, b } = await montarP3(true);
    const d = await detalheItem(b.R, b.ids[0]);
    assert.strictEqual(d.quantidade_entregavel, 0);
    const dSem = await detalheItem(a.R, a.ids[0]);
    assert.strictEqual(dSem.quantidade_entregavel, 4, 'a dona da caixa continua com os 4 entregaveis');
  });

  await test('[95 RN-06 (d)] guarda: sem caixa nenhuma o detalhe mantem saldo_atual e quantidade_entregavel de hoje', async () => {
    const m = await material(0); await entrar(m, 10);
    const a = await req([[m, 6]]); await aprovar(a.R);
    ok(await separar(a.R, [[a.ids[0], 2]]));
    const d = await detalheItem(a.R, a.ids[0]);
    assert.deepStrictEqual([d.saldo_atual, d.quantidade_entregavel, d.saldo_separavel, d.quantidade_separavel], [10, 2, 8, 4]);
  });

  // ───────────────────────────── Fase 5 (revisao da entrega) ─────────────────────────────
  // Cada caso abaixo prende um achado de codigo da revisao ou uma sabotagem que a suite deixava verde (e95rv1/e95rv2).

  await test('[95 Fase 5] entrega x separacao AO MESMO TEMPO: a 2a rodada de R2 (entrega 4 sem separar) e R1 separando 4 -> so uma passa (5 rodadas, sem gancho)', async () => {
    const placar = [];
    for (let k = 0; k < 5; k++) {
      const m = await material(0); await entrar(m, 2);
      const r2 = await req([[m, 6]]); await aprovar(r2.R);
      ok(await separar(r2.R, [[r2.ids[0], 2]])); ok(await entregar(r2.R, [[r2.ids[0], 2]]));
      assert.strictEqual((await reqRow(r2.R)).status, 'PARCIALMENTE_ATENDIDA', 'premissa: segunda rodada');
      const r1 = await req([[m, 4]]); await aprovar(r1.R);
      await entrar(m, 4);
      const [e, s] = await Promise.all([entregar(r2.R, [[r2.ids[0], 4]], 'ALMOX2'), separar(r1.R, [[r1.ids[0], 4]], 'ALMOX')]);
      const fisico = Number((await mat(m)).quantidade_atual);
      const i1 = await item(r1.ids[0]);
      const caixaR1 = Number(i1.quantidade_separada || 0) - Number(i1.quantidade_entregue || 0);
      placar.push(`${e.status}/${s.status}${caixaR1 > fisico + 1e-9 ? ' fantasma' : ''}`);
    }
    assert.ok(placar.every((p) => p === '200/400' || p === '400/200'), `rodadas (entrega/separacao): ${placar.join(' ')}`);
  });

  await test('[95 Fase 5] aprovacao decimal: fisico 0,3, caixa sem reserva de outra 0,1, pede 0,2 -> reserva 0.2 e TOTALMENTE_RESERVADA', async () => {
    const m = await material(0);
    const r1 = await req([[m, 0.1]]); await aprovar(r1.R);
    await entrar(m, 0.3);
    ok(await separar(r1.R, [[r1.ids[0], 0.1]]));
    const r3 = await req([[m, 0.2]]); await aprovar(r3.R);
    const qs = (await dbAll(db, "SELECT quantidade FROM reservas_material_almoxarifado WHERE requisicao_id=? AND status='ATIVA'", [r3.R]))
      .map((x) => Number(x.quantidade));
    assert.deepStrictEqual(qs, [0.2]);
    assert.strictEqual((await reqRow(r3.R)).status, 'TOTALMENTE_RESERVADA');
  });

  await test('[95 Fase 5] o detalhe nao expoe a coluna crua caixa_sem_reserva_outros (fora do contrato); saldo_separavel e quantidade_separavel ficam', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 4]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 3]]));
    const d = await detalheItem(b.R, b.ids[0]);
    assert.ok(!Object.prototype.hasOwnProperty.call(d, 'caixa_sem_reserva_outros'), `chaves: ${Object.keys(d).join(',')}`);
    assert.deepStrictEqual([d.saldo_separavel, d.quantidade_separavel], [1, 1]);
  });

  await test('[95 Fase 5] (T1) P1 com R1 de dois materiais e o disputado sendo o de id MAIOR -> so uma passa (5 rodadas)', async () => {
    const placar = [];
    for (let k = 0; k < 5; k++) {
      const menor = await material(0); const maior = await material(0);
      assert.ok(maior > menor, 'premissa: o disputado tem o id maior');
      const a = await req([[menor, 1], [maior, 4]]); await aprovar(a.R);
      const b = await req([[maior, 4]]); await aprovar(b.R);
      await entrar(menor, 1); await entrar(maior, 4);
      const [s1, s2] = await Promise.all([separar(a.R, [[a.ids[0], 1], [a.ids[1], 4]], 'ALMOX'), separar(b.R, [[b.ids[0], 4]], 'ALMOX2')]);
      placar.push([s1.status, s2.status].sort().join('/'));
    }
    assert.deepStrictEqual(placar, Array(5).fill('200/400'), `rodadas: ${placar.join(' ')}`);
  });

  // PG: dois itens do MESMO material na MESMA requisicao. i1 pede 6, reserva 2, separa 2, entrega 2 (segunda rodada);
  // entram 4 soltos e i2 separa os 4 (caixa sem reserva do irmao). A entrega de i1 nao pode levar a caixa de i2.
  const reservaDoItem = async (i) => Number((await dbGet(db, `SELECT COALESCE(SUM(quantidade-COALESCE(quantidade_utilizada,0)),0) q
    FROM reservas_material_almoxarifado WHERE item_requisicao_id=? AND status='ATIVA'`, [i])).q);
  await test('[95 Fase 5] (T2) RN-07 com o irmao: i1 na 2a rodada nao leva a caixa sem reserva de i2 (400) e o detalhe diz entregavel 0', async () => {
    const m = await material(0); await entrar(m, 2);
    const a = await req([[m, 6], [m, 4]]); await aprovar(a.R);
    assert.deepStrictEqual([await reservaDoItem(a.ids[0]), await reservaDoItem(a.ids[1])], [2, 0], 'premissa: reservas');
    ok(await separar(a.R, [[a.ids[0], 2]])); ok(await entregar(a.R, [[a.ids[0], 2]]));
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[1], 4]]));
    assert.strictEqual((await detalheItem(a.R, a.ids[0])).quantidade_entregavel, 0);
    recusa(await entregar(a.R, [[a.ids[0], 4]]), `${nomes.get(m)}: não é possível entregar 4 PC. Máximo: 0 (pendente: 4, disponível: 4)`);
    ok(await entregar(a.R, [[a.ids[1], 4]]), 'i2 entrega a propria caixa');
  });

  await test('[95 Fase 5] (T3) M5, metade positiva: dois itens sem reserva, fisico 4 -> 2 do item 1, depois 2 do item 2 (200)', async () => {
    const m = await material(0);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 2]]));
    ok(await separar(a.R, [[a.ids[1], 2]]), 'a caixa do irmao conta uma vez so');
    recusa(await separar(a.R, [[a.ids[1], 1]]));
  });

  await test('[95 Fase 5] (T4) irmao com reserva cobrindo a caixa: reservas [4, 0], +4 soltos -> item 1 separa 4, depois item 2 separa 4 (200)', async () => {
    const m = await material(0); await entrar(m, 4);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    assert.deepStrictEqual([await reservaDoItem(a.ids[0]), await reservaDoItem(a.ids[1])], [4, 0], 'premissa: reservas');
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    ok(await separar(a.R, [[a.ids[1], 4]]), 'a caixa do item 1 esta coberta pela reserva dele');
  });

  await test('[95 Fase 5] (T4) a mesma guarda numa rodada so: reservas [4, 0], +4 soltos -> 4 + 4 (200)', async () => {
    const m = await material(0); await entrar(m, 4);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4], [a.ids[1], 4]]));
  });

  // STATUS_COM_CAIXA (B473) escrito por extenso aqui, de proposito: importar a constante faria o teste concordar com
  // qualquer sabotagem dela. Dentro: o separado ainda nao entregue continua retido; fora: a caixa volta a prateleira.
  await test('[95 Fase 5] (T5-T7) cada status: a caixa sem reserva de R1 retem o fisico para R2 so nos status com caixa', async () => {
    const DENTRO = ['APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA', 'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA',
      'EM_SEPARACAO', 'PARCIALMENTE_ATENDIDA', 'PRONTA_PARA_RETIRADA', 'AGUARDANDO_APROVACAO_VALOR'];
    const FORA = ['RASCUNHO', 'PENDENTE', 'REJEITADO', 'CANCELADO', 'ENTREGUE', 'ENCERRADA'];
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 4]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]]));
    const visto = [];
    for (const s of [...DENTRO, ...FORA]) {
      await dbRun(db, 'UPDATE requisicoes_almoxarifado SET status=? WHERE id=?', [s, a.R]); // escritor direto (legado)
      visto.push(`${s}:${(await detalheItem(b.R, b.ids[0])).quantidade_separavel}`);
    }
    assert.deepStrictEqual(visto, [...DENTRO.map((s) => `${s}:0`), ...FORA.map((s) => `${s}:4`)]);
  });

  // Etapa 102 (C204, B700): encerrar com material na caixa passou a ser recusado (E1) — a caixa continua retida. A B473
  // (a ENCERRADA nao retem) vale para o legado encerrado com caixa antes da 102, montado por SQL.
  await test('[95 Fase 5] (T5/T6) pelas rotas: R1 PARCIALMENTE_ATENDIDA com 2 na caixa retem (R2 separar 2 -> 400); encerrar -> E1 e continua retendo; a ENCERRADA de legado com caixa nao retem (200)', async () => {
    const m = await material(0);
    const a = await req([[m, 4]]); await aprovar(a.R);
    const b = await req([[m, 2]]); await aprovar(b.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[0], 4]])); ok(await entregar(a.R, [[a.ids[0], 2]]));
    assert.strictEqual((await reqRow(a.R)).status, 'PARCIALMENTE_ATENDIDA', 'premissa');
    recusa(await separar(b.R, [[b.ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
    const enc = await como('ADMIN').put(`${API}/requisicoes/${a.R}/encerrar`, { motivo: 'e95 fase 5' });
    assert.strictEqual(enc.status, 400, JSON.stringify(enc.body));
    assert.strictEqual(enc.body.error, 'Esta requisição tem material separado na caixa; entregue-o ou devolva-o à prateleira antes de encerrar.');
    assert.strictEqual((await reqRow(a.R)).status, 'PARCIALMENTE_ATENDIDA', 'a recusa nao encerrou');
    recusa(await separar(b.R, [[b.ids[0], 2]]), S2(nomes.get(m), 2, 0, 2, 0));
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status='ENCERRADA' WHERE id=?", [a.R]); // legado de antes da 102
    ok(await separar(b.R, [[b.ids[0], 2]]), 'a caixa de R1 encerrada voltou a prateleira (B473)');
  });

  await test('[95 Fase 5] (T8) aprovacao com a caixa do IRMAO: i2 com 4 na caixa sem reserva, fisico 4 -> reservas [0, 4]', async () => {
    const m = await material(0);
    const a = await req([[m, 4], [m, 4]]); await aprovar(a.R);
    await entrar(m, 4);
    ok(await separar(a.R, [[a.ids[1], 4]]));
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET status='AGUARDANDO_APROVACAO_VALOR' WHERE id=?", [a.R]); // legado
    await requisitionService.reservarItensAprovacao(db, a.R, USERS.ADMIN, { numero: 'E95-F5-T8' });
    assert.deepStrictEqual([await reservaDoItem(a.ids[0]), await reservaDoItem(a.ids[1])], [0, 4]);
  });

  // ───────────────────────────── B478 ─────────────────────────────
  // Fase 5 (T9): conferido pela COLUNA (PRAGMA index_info), nao so pelo nome — um indice com o nome certo na coluna
  // errada passava verde e a fila voltava a varrer a tabela.
  await test('[95 B478] os dois indices existem nas colunas certas (fila sem varredura: itens por material, reservas por item)', async () => {
    const colunas = async (t, nome) => {
      const idx = (await dbAll(db, `PRAGMA index_list(${t})`)).find((x) => x.name === nome);
      assert.ok(idx, `o indice ${nome} nao existe em ${t}`);
      return (await dbAll(db, `PRAGMA index_info(${nome})`)).map((x) => x.name);
    };
    assert.deepStrictEqual(await colunas('itens_requisicao_almoxarifado', 'idx_itens_req_almox_material'), ['material_id']);
    assert.deepStrictEqual(await colunas('reservas_material_almoxarifado', 'idx_reservas_almox_item_req'), ['item_requisicao_id']);
  });

  terminou = true;
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
