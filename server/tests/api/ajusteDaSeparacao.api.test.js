/**
 * Etapa 333 (RN-PC.18, 2a parte; RN-333.10 a .22) — o AJUSTE DA SEPARACAO: o Almoxarifado passa quantidade da reserva da chegada de um
 * item dividido (a da OS ou a do departamento) para outro destino do mesmo item ou para o estoque. Plano:
 * docs/superpowers/plans/2026-12-12-compras-etapa333-reserva-do-departamento.md
 *
 * Pelas ROTAS (`GET /reservas/:id/destinos-do-ajuste`, `POST /reservas/:id/ajustar-destino`, pedido, nota, requisicao, estorno,
 * transferir) e o teste de corrida com GANCHO (RN-333.18; molde do CLAUDE.md: o gancho so sinaliza e segura, o gesto concorrente sai do
 * contexto do teste). Inclui o cenario de integracao da T4.
 *
 * Executar: cd server && node tests/api/ajusteDaSeparacao.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');
const ajuste = require('../../services/almoxarifado/ajusteDaSeparacao');
const trava = require('../../services/almoxarifado/travaPorMaterial');
const { ensureSetoresRequisicao } = require('../../services/almoxarifado/sectorMaterialService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3341, nome: 'Admin E333b', role: 'admin', is_superadmin: 1, email: 'e333ba@test.com' };
const SOL = { id: 3342, nome: 'Solicitante E333b', role: 'admin', is_superadmin: 1, email: 'e333bs@test.com' };
const ALMOXARIFE = { id: 3343, nome: 'Almox E333b', role: 'user', perfil_almoxarifado: 'ALMOXARIFE', email: 'e333bx@test.com' };
const GESTOR = { id: 3344, nome: 'Gestor E333b', role: 'user', perfil_almoxarifado: 'GESTOR', email: 'e333bg@test.com' };
const SEM_PERFIL = { id: 3345, nome: 'Chao E333b', role: 'user', email: 'e333bc@test.com' };
const API = '/api/almoxarifado';
const PINTURA = 'Pintura E333b';
const SOLDA = 'Solda E333b';
const CALDEIRARIA = 'Caldeiraria E333b';

(async () => {
  console.log('\n=== Etapa 333: ajuste da separacao ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });
  const as = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...ADMIN }); } };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-12')`);
  await ensureSetoresRequisicao(db);
  for (const nome of [PINTURA, SOLDA, CALDEIRARIA]) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, "INSERT INTO setores_requisicao_almoxarifado (nome, ativo, tipo_setor, extra, ordem) VALUES (?, 1, 'ambos', 1, 99)", [nome]);
  }
  const cli = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E333b')")).lastID;
  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E333b','33333344000134','ativo')")).lastID;

  let seq = 0;
  const novaOs = async (status = 'em_andamento') => {
    seq += 1;
    const numero = `E333B-${seq}`;
    const id = (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, cliente_id, status) VALUES (?, ?, ?)', [numero, cli, status])).lastID;
    return { id, numero };
  };
  const material = async ({ dono = null } = {}) => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id,
       proprietario_cliente_id, controle_lote, controle_certificado)
      VALUES (?, ?, 'PC', 0, 0, 0, 10, 1, ?, ?, 0, 0)`, [`E333B-M${seq}`, `Mat E333b ${seq}`, forn, dono])).lastID;
  };
  // linhas: [{ q, destinos }] — um pedido com uma ou mais linhas do mesmo material
  const pedidoLinhas = async (m, linhas) => {
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente',
      itens: linhas.map((l) => ({ material_id: m, quantidade: l.q, valor_unitario: 1, destinos: l.destinos })),
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    const ids = (await dbAll(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY id', [p.body.id])).map((x) => x.id);
    return { id: p.body.id, linhas: ids, linha: ids[0] };
  };
  const pedido = (m, q, destinos) => pedidoLinhas(m, [{ q, destinos }]);
  const dOs = (os, quantidade) => ({ tipo: 'os', os_id: os.id, quantidade });
  const dSetor = (setor, quantidade) => ({ tipo: 'setor', setor, quantidade });
  // itens: [{ linha, q }] (padrao: a 1a linha com q)
  const receber = async (ped, m, q, itensNota = null) => {
    seq += 1;
    const itens = (itensNota || [{ linha: ped.linha, q }]).map((x) => ({ material_id: m, pedido_item_id: x.linha, quantidade: x.q, quantidade_recebida: x.q }));
    const total = itens.reduce((s, x) => s + x.quantidade, 0);
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: ped.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const id = c.body.id;
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${id}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const r = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao });
      assert.strictEqual(r.status, 200, acao + JSON.stringify(r.body));
    }
    const f = await request(app).put(`${API}/recebimentos/${id}/fiscal`).send({
      nota_fiscal: `NF-E333B-${seq}`, fornecedor_id: forn, fornecedor_nome: 'Forn E333b',
      data_emissao_nf: '2026-12-10', data_entrada_nf: '2026-12-11', valor_total_nota: total, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const p = await request(app).post(`${API}/recebimentos/${id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(p.status, 200, JSON.stringify(p.body));
    return id;
  };
  const movEntrada = (rec) => dbAll(db, "SELECT * FROM movimentacoes_almoxarifado WHERE recebimento_id = ? AND tipo = 'ENTRADA_COMPRA' ORDER BY id", [rec]);
  const saldo = (r) => Number(r.quantidade) - Number(r.quantidade_utilizada || 0);
  const ativas = (sql, params) => dbAll(db, `SELECT * FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND ${sql} ORDER BY id`, params);
  const doSetor = async (m, setor) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor])).reduce((s, r) => s + saldo(r), 0);
  const daOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id])).reduce((s, r) => s + saldo(r), 0);
  const holdReq = async (reqId) => (await ativas('requisicao_id = ?', [reqId])).reduce((s, r) => s + saldo(r), 0);
  const mat = async (m) => ({ ...(await dbGet(db, `SELECT quantidade_atual q, COALESCE(quantidade_reservada,0) r
    FROM materiais_almoxarifado WHERE id = ?`, [m])) });
  const coerente = async (m) => { // o reservado do material = a soma das reservas ATIVAS
    const soma = (await ativas('material_id = ?', [m])).reduce((s, r) => s + saldo(r), 0);
    assert.ok(Math.abs(soma - (await mat(m)).r) < 1e-9, `reservado ${(await mat(m)).r} x soma ${soma}`);
  };
  const reservaDoSetor = async (m, setor = PINTURA) => (await ativas('material_id = ? AND setor_destino = ?', [m, setor]))[0];
  const reservaDaOs = async (m, os) => (await ativas("material_id = ? AND origem = 'MANUAL' AND os_id = ?", [m, os.id]))[0];
  const ajustar = (id, corpo) => request(app).post(`${API}/reservas/${id}/ajustar-destino`).send(corpo);
  const criar = async (m, q, { departamento = null, os = 'OS-QUALQUER' } = {}) => as(SOL, async () => {
    const r = await request(app).post(`${API}/requisicoes`).send({ os_referencia: os, ...(departamento ? { departamento } : {}),
      itens: [{ material_id: m, quantidade: q }] });
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  });
  const aprovar = async (id) => {
    const r = await request(app).put(`${API}/requisicoes/${id}/aprovar`).send({});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const statusReq = async (id) => (await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [id])).status;
  // o cenario base: pedido OS 6 / Pintura 4, nota de 10
  const base = async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    const rec = await receber(ped, m, 10);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4], 'premissa');
    return { os, m, ped, rec };
  };

  // ══════════════ RN-333.13 ══════════════
  await test('[RN-333.13, RN-333.17] Pintura -> OS 2: a da Pintura fica 2, nasce a da OS de 2 com a marca da nota e sem prazo; fisico e reservado iguais; auditoria AJUSTE_DESTINO', async () => {
    const { os, m, rec } = await base();
    const rs = await reservaDoSetor(m);
    const r = await ajustar(rs.id, { quantidade: 2, para: { tipo: 'os', os_id: os.id }, motivo: 'a OS precisa antes' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual([r.body.reserva_origem.saldo, r.body.reserva_origem.status, r.body.reserva_nova.quantidade, r.body.reserva_nova.tipo],
      [2, 'ATIVA', 2, 'os']);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [8, 2]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
    const nova = await dbGet(db, 'SELECT * FROM reservas_material_almoxarifado WHERE id = ?', [r.body.reserva_nova.id]);
    assert.deepStrictEqual([nova.origem, nova.os_id, nova.os_referencia, nova.recebimento_id, nova.expira_em, nova.setor_destino],
      ['MANUAL', os.id, os.numero, rec, null, null]);
    assert.strictEqual(nova.observacoes, `Compra para a OS ${os.numero} — ajuste da separação (reserva ${rs.id}): a OS precisa antes`);
    const orig = await dbGet(db, 'SELECT motivo_liberacao FROM reservas_material_almoxarifado WHERE id = ?', [rs.id]);
    assert.strictEqual(orig.motivo_liberacao, `Ajuste da separação: 2 para a OS ${os.numero} — a OS precisa antes`);
    const aud = await dbGet(db, "SELECT * FROM auditoria_log_almoxarifado WHERE entidade = 'reserva' AND entidade_id = ? AND acao = 'AJUSTE_DESTINO'", [rs.id]);
    assert.ok(aud, 'auditoria gravada');
    assert.ok(JSON.stringify(aud).includes('a OS precisa antes'), JSON.stringify(aud));
    await coerente(m);
  });

  await test('[RN-333.13] OS -> Pintura com o saldo inteiro (6): a da OS sai LIBERADA, a Pintura fica com 10', async () => {
    const { os, m } = await base();
    const ro = await reservaDaOs(m, os);
    const r = await ajustar(ro.id, { quantidade: 6, para: { tipo: 'setor', setor: PINTURA }, motivo: 'OS adiada' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.reserva_origem.status, 'LIBERADA');
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 10]);
    await coerente(m);
  });

  // ══════════════ RN-333.15 ══════════════
  await test('[RN-333.15] Pintura -> estoque 1: a Pintura fica 3, o reservado cai 1; nao distribui (a requisicao geral que espera continua sem nada) e nao mexe na parte gravada', async () => {
    const { m } = await base();
    const geral = await criar(m, 1);
    await aprovar(geral);
    assert.strictEqual(await holdReq(geral), 0, 'premissa: sem livre a geral espera');
    const partesAntes = (await dbGet(db, 'SELECT COUNT(*) n FROM recebimento_itens_destinos_almoxarifado')).n;
    const rs = await reservaDoSetor(m);
    const r = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'estoque' }, motivo: 'sobrou' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.strictEqual(r.body.reserva_nova, null);
    assert.deepStrictEqual([await doSetor(m, PINTURA), await holdReq(geral)], [3, 0]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 9 });
    assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM recebimento_itens_destinos_almoxarifado')).n, partesAntes);
  });

  // ══════════════ RN-333.21 (Fase 2, A2) ══════════════
  await test('[RN-333.21] a requisicao da Pintura aprovada antes (converteu 4, espera 2): OS -> Pintura 3 da 2 a ela (fica TOTALMENTE_RESERVADA) e 1 vira reserva da Pintura', async () => {
    const { os, m } = await base();
    const R = await criar(m, 6, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'PARCIALMENTE_RESERVADA', JSON.stringify(a));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [4, 0], 'premissa');
    const ro = await reservaDaOs(m, os);
    const r = await ajustar(ro.id, { quantidade: 3, para: { tipo: 'setor', setor: PINTURA }, motivo: 'a Pintura parou' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.fila.map((f) => [f.requisicao_id, f.quantidade]), [[R, 2]]);
    assert.strictEqual(r.body.reserva_nova.quantidade, 1);
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA), await daOs(m, os)], [6, 1, 3]);
    assert.strictEqual(await statusReq(R), 'TOTALMENTE_RESERVADA', 'o status foi recalculado depois de soltar a trava');
    await coerente(m);
  });

  await test('[RN-333.21] a requisicao da OS aprovada antes (sem reserva): Pintura -> OS 3 vai a ela; a requisicao de OUTRA OS nao leva', async () => {
    const { os, m } = await base();
    const outra = await novaOs();
    const RO = await criar(m, 9, { os: os.numero });
    await aprovar(RO); // converte os 6 da OS, espera 3
    assert.deepStrictEqual([await holdReq(RO), await daOs(m, os)], [6, 0], 'premissa');
    const RX = await criar(m, 3, { os: outra.numero });
    await aprovar(RX);
    const rs = await reservaDoSetor(m);
    const r = await ajustar(rs.id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'a OS precisa' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual([await holdReq(RO), await holdReq(RX), await doSetor(m, PINTURA)], [9, 0, 1]);
    assert.strictEqual(r.body.reserva_nova, null);
    await coerente(m);
  });

  // ══════════════ RN-333.14 ══════════════
  await test('[RN-333.14] o estorno da nota depois do ajuste solta tambem a reserva nova (a parte acompanhou): fisico e reservado 0', async () => {
    const { os, m, rec } = await base();
    const rs = await reservaDoSetor(m);
    assert.strictEqual((await ajustar(rs.id, { quantidade: 2, para: { tipo: 'os', os_id: os.id }, motivo: 'x' })).status, 200);
    const [mv] = await movEntrada(rec);
    const e = await request(app).post(`${API}/movimentacoes/${mv.id}/cancelar`).send({ motivo: 'estorno e333b' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [0, 0]);
    assert.deepStrictEqual(await mat(m), { q: 0, r: 0 });
  });

  await test('[RN-333.14] a nota seguinte repoe o destino que cedeu: OS 6 / Pintura 4; nota 1 de 6 (OS 6); OS -> Pintura 2; nota 2 de 4 -> OS 2 e Pintura 2', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]);
    await receber(ped, m, 6);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 0], 'premissa');
    const ro = await reservaDaOs(m, os);
    assert.strictEqual((await ajustar(ro.id, { quantidade: 2, para: { tipo: 'setor', setor: PINTURA }, motivo: 'urgente' })).status, 200);
    await receber(ped, m, 4);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
  });

  await test('[RN-333.14] retomar a distribuicao da nota (servico) depois de um ajuste nao reserva de novo (a parte e somada por destino)', async () => {
    const { os, m, rec } = await base();
    const rs = await reservaDoSetor(m);
    assert.strictEqual((await ajustar(rs.id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'x' })).status, 200);
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: 20, motivo: 'outra origem' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    // eslint-disable-next-line global-require
    await require('../../services/almoxarifado/reservaChegadaService').reservarChegadaParaQuemEspera(db, ADMIN, rec);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [9, 1]);
    assert.deepStrictEqual(await mat(m), { q: 30, r: 10 });
  });

  // ══════════════ RN-333.12 + RN-333.19 (leitura dos destinos) ══════════════
  await test('[RN-333.12] destinos do ajuste da reserva da Pintura: a OS da divisao e o estoque (sem a Pintura); a Solda desativada aparece indisponivel com a literal', async () => {
    const os = await novaOs();
    const m = await material();
    await receber(await pedido(m, 12, [dOs(os, 6), dSetor(PINTURA, 4), dSetor(SOLDA, 2)]), m, 12);
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [SOLDA]);
    try {
      const rs = await reservaDoSetor(m);
      const g = await as(SEM_PERFIL, () => request(app).get(`${API}/reservas/${rs.id}/destinos-do-ajuste`));
      assert.strictEqual(g.status, 200, JSON.stringify(g.body));
      assert.deepStrictEqual([g.body.saldo, g.body.origem.tipo, g.body.origem.setor], [4, 'setor', PINTURA]);
      assert.deepStrictEqual(g.body.destinos.map((d) => [d.tipo, d.os_id || d.setor || null, d.disponivel]),
        [['os', os.id, true], ['setor', SOLDA, false], ['estoque', null, true]]);
      assert.strictEqual(g.body.destinos[1].motivo, `O departamento ${SOLDA} está desativado — não recebe mais reserva.`);
      assert.strictEqual(g.body.destinos[0].numero_os, os.numero);
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [SOLDA]);
    }
  });

  // ══════════════ RN-333.10 ══════════════
  await test('[RN-333.10] perfil: ALMOXARIFE ajusta; GESTOR e usuario sem perfil (PRODUCAO) tomam 403', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const corpo = { quantidade: 1, para: { tipo: 'os', os_id: os.id }, motivo: 'perfil' };
    assert.strictEqual((await as(GESTOR, () => ajustar(rs.id, corpo))).status, 403);
    assert.strictEqual((await as(SEM_PERFIL, () => ajustar(rs.id, corpo))).status, 403);
    const ok = await as(ALMOXARIFE, () => ajustar(rs.id, corpo));
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [7, 3]);
  });

  // ══════════════ RN-333.11 / RN-333.14 recusas literais ══════════════
  await test('[RN-333.11] (1) reserva manual comum e reserva de requisicao: "nao veio de uma nota" — use Transferir ou Liberar', async () => {
    const m = await material();
    const e = await request(app).post(`${API}/movimentacoes/v2`).send({ material_id: m, tipo: 'ENTRADA', quantidade: 10, motivo: 'e333b' });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    const man = await request(app).post(`${API}/reservas`).send({ material_id: m, quantidade: 2, os_referencia: 'OS-MAN' });
    assert.strictEqual(man.status, 201, JSON.stringify(man.body));
    const r1 = await ajustar(man.body.id, { quantidade: 1, para: { tipo: 'estoque' }, motivo: 'x' });
    assert.deepStrictEqual([r1.status, r1.body.error], [400,
      `A reserva ${man.body.id} não veio de uma nota de compra para uma OS ou departamento — use Transferir ou Liberar.`]);
    const R = await criar(m, 3);
    await aprovar(R);
    const [rr] = await ativas('requisicao_id = ?', [R]);
    const r2 = await ajustar(rr.id, { quantidade: 1, para: { tipo: 'estoque' }, motivo: 'x' });
    assert.strictEqual(r2.status, 400);
    assert.ok(r2.body.error.startsWith(`A reserva ${rr.id} não veio de uma nota`), r2.body.error);
    const g = await request(app).get(`${API}/reservas/${rr.id}/destinos-do-ajuste`);
    assert.strictEqual(g.status, 400);
    assert.strictEqual((await ajustar(999999, { quantidade: 1, para: { tipo: 'estoque' }, motivo: 'x' })).status, 404);
  });

  await test('[RN-333.14] (2) reserva ja convertida (LIBERADA): "nao esta mais ativa (LIBERADA) — atualize a lista"', async () => {
    const { m } = await base();
    const rs = await reservaDoSetor(m);
    const R = await criar(m, 4, { departamento: PINTURA });
    await aprovar(R); // consome a reserva da Pintura inteira
    const r = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'estoque' }, motivo: 'x' });
    assert.deepStrictEqual([r.status, r.body.error], [400, `A reserva ${rs.id} não está mais ativa (LIBERADA) — atualize a lista.`]);
  });

  await test('[RN-333.14] (3) sem motivo, (4) quantidade 0/texto, (5) acima do saldo — literais', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const para = { tipo: 'os', os_id: os.id };
    const r3 = await ajustar(rs.id, { quantidade: 1, para, motivo: '   ' });
    assert.deepStrictEqual([r3.status, r3.body.error], [400, 'Informe o motivo do ajuste.']);
    for (const q of [0, -1, 'abc', null]) {
      // eslint-disable-next-line no-await-in-loop
      const r4 = await ajustar(rs.id, { quantidade: q, para, motivo: 'm' });
      assert.deepStrictEqual([r4.status, r4.body.error], [400, 'Informe a quantidade a passar (maior que zero).'], String(q));
    }
    const r5 = await ajustar(rs.id, { quantidade: 4.5, para, motivo: 'm' });
    assert.deepStrictEqual([r5.status, r5.body.error], [400, 'A quantidade (4,5) é maior que a reservada nesta reserva (4).']);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  await test('[RN-333.14] (6) destino = origem (caixa diferente) e (7) fora da divisao (outra OS, a Solda, tipo invalido) — literais', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const r6 = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'setor', setor: '  pintura e333B ' }, motivo: 'm' });
    assert.deepStrictEqual([r6.status, r6.body.error], [400, `A reserva ${rs.id} já é do departamento ${PINTURA} — escolha outro destino.`]);
    const ro = await reservaDaOs(m, os);
    const r6b = await ajustar(ro.id, { quantidade: 1, para: { tipo: 'os', os_id: os.id }, motivo: 'm' });
    assert.deepStrictEqual([r6b.status, r6b.body.error], [400, `A reserva ${ro.id} já é da OS ${os.numero} — escolha outro destino.`]);
    const fora = 'O destino escolhido não é um dos destinos deste item no pedido de compra — escolha uma OS ou um departamento da divisão, ou o estoque.';
    const outra = await novaOs();
    for (const para of [{ tipo: 'os', os_id: outra.id }, { tipo: 'setor', setor: SOLDA }, { tipo: 'xyz' }, { tipo: 'setor', setor: '' }]) {
      // eslint-disable-next-line no-await-in-loop
      const r7 = await ajustar(rs.id, { quantidade: 1, para, motivo: 'm' });
      assert.deepStrictEqual([r7.status, r7.body.error], [400, fora], JSON.stringify(para));
    }
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  await test('[RN-333.14] (8) OS do destino encerrada e (9) departamento do destino desativado — literais, nada muda', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const ro = await reservaDaOs(m, os);
    await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 0 WHERE nome = ?', [PINTURA]);
    try {
      const r9 = await ajustar(ro.id, { quantidade: 1, para: { tipo: 'setor', setor: PINTURA }, motivo: 'm' });
      assert.deepStrictEqual([r9.status, r9.body.error], [400, `O departamento ${PINTURA} está desativado — não recebe mais reserva.`]);
    } finally {
      await dbRun(db, 'UPDATE setores_requisicao_almoxarifado SET ativo = 1 WHERE nome = ?', [PINTURA]);
    }
    await dbRun(db, "UPDATE ordens_servico SET status = 'cancelado' WHERE id = ?", [os.id]);
    const r8 = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'os', os_id: os.id }, motivo: 'm' });
    assert.deepStrictEqual([r8.status, r8.body.error], [400, `A OS ${os.numero} está encerrada (cancelado) — não recebe mais reserva.`]);
    assert.deepStrictEqual([await doSetor(m, PINTURA)], [4]);
  });

  await test('[RN-333.14] (10) material de cliente para departamento: a reserva da OS do cliente nao passa para a Pintura', async () => {
    const os = await novaOs();
    const m = await material({ dono: cli });
    await receber(await pedido(m, 10, [dOs(os, 6), dSetor(PINTURA, 4)]), m, 10);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 0], 'premissa: material de cliente nao reserva para departamento');
    const ro = await reservaDaOs(m, os);
    const codigo = (await dbGet(db, 'SELECT codigo FROM materiais_almoxarifado WHERE id = ?', [m])).codigo;
    const r = await ajustar(ro.id, { quantidade: 1, para: { tipo: 'setor', setor: PINTURA }, motivo: 'm' });
    assert.deepStrictEqual([r.status, r.body.error], [400, `O material ${codigo} é de cliente — não pode ficar reservado para um departamento.`]);
  });

  await test('[Fase 2 A1] (11) livre de caixa negativo: recusa antes de soltar a origem (nada muda)', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    await dbRun(db, 'UPDATE materiais_almoxarifado SET quantidade_atual = 8 WHERE id = ?', [m]); // forca o livre a -2
    const codigo = (await dbGet(db, 'SELECT codigo FROM materiais_almoxarifado WHERE id = ?', [m])).codigo;
    const r = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'os', os_id: os.id }, motivo: 'm' });
    assert.deepStrictEqual([r.status, r.body.error], [400, `O livre do material ${codigo} está negativo (-2): há mais material separado para `
      + 'requisições do que livre — entregue ou devolva o separado antes de ajustar.']);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
  });

  await test('[Fase 2 A3] (12) a parte acompanha item a item: Pintura 6 de duas linhas (A: OS 4 + Pintura 2; B: Pintura 4 + Solda 2) -> Solda so ate 4', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedidoLinhas(m, [{ q: 6, destinos: [dOs(os, 4), dSetor(PINTURA, 2)] }, { q: 6, destinos: [dSetor(PINTURA, 4), dSetor(SOLDA, 2)] }]);
    await receber(ped, m, 12, [{ linha: ped.linhas[0], q: 6 }, { linha: ped.linhas[1], q: 6 }]);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await doSetor(m, SOLDA)], [4, 6, 2], 'premissa');
    const rs = await reservaDoSetor(m);
    const r = await ajustar(rs.id, { quantidade: 5, para: { tipo: 'setor', setor: SOLDA }, motivo: 'm' });
    assert.deepStrictEqual([r.status, r.body.error], [400, `Só 4 desta reserva veio de itens que têm o departamento ${SOLDA} na divisão do pedido — passe no máximo 4.`]);
    const ok = await ajustar(rs.id, { quantidade: 4, para: { tipo: 'setor', setor: SOLDA }, motivo: 'm' });
    assert.strictEqual(ok.status, 200, JSON.stringify(ok.body));
    // a parte gravada: o -4/+4 so no item B
    const linhasB = await dbAll(db, `SELECT rd.tipo, rd.setor, rd.quantidade FROM recebimento_itens_destinos_almoxarifado rd
      JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = rd.recebimento_item_id WHERE ri.pedido_item_id = ? ORDER BY rd.id`, [ped.linhas[1]]);
    assert.deepStrictEqual(linhasB.map((l) => [l.setor, Number(l.quantidade)]), [[PINTURA, 4], [SOLDA, 2], [PINTURA, -4], [SOLDA, 4]]);
    assert.deepStrictEqual([await doSetor(m, PINTURA), await doSetor(m, SOLDA)], [2, 6]);
  });

  // ══════════════ RN-333.16 ══════════════
  await test('[RN-333.16] a reserva do destino falha depois de soltar a origem: a origem volta (como do departamento) e o erro sobe', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const original = stockService.criarReservaSemTrava;
    stockService.criarReservaSemTrava = async (dbx, u, data, op = {}) => {
      if (/^Ajuste da separação/.test(String(op.motivo))) throw new Error('falha simulada e333b');
      return original(dbx, u, data, op);
    };
    let r;
    try { r = await ajustar(rs.id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { stockService.criarReservaSemTrava = original; }
    assert.strictEqual(r.status, 500, JSON.stringify(r.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [6, 4]);
    const vivas = await ativas('material_id = ? AND setor_destino IS NOT NULL', [m]);
    assert.ok(vivas.every((v) => v.expira_em === null && v.recebimento_id === rs.recebimento_id), JSON.stringify(vivas));
    await coerente(m);
  });

  await test('[RN-333.16] a OS do destino encerra no meio (depois da conferencia): a nova sai solta, a origem volta, 400 com a literal da OS encerrada', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const original = ajuste.depoisDeLiberarAOrigem;
    ajuste.depoisDeLiberarAOrigem = async () => { await dbRun(db, "UPDATE ordens_servico SET status = 'concluido' WHERE id = ?", [os.id]); };
    let r;
    try { r = await ajustar(rs.id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { ajuste.depoisDeLiberarAOrigem = original; }
    assert.deepStrictEqual([r.status, r.body.error], [400, `A OS ${os.numero} está encerrada (concluido) — não recebe mais reserva.`]);
    assert.strictEqual(await doSetor(m, PINTURA), 4);
    await coerente(m);
  });

  await test('[Fase 2 A7] a origem solta por outra porta no meio: a literal (2), nao a frase do motor', async () => {
    const { os, m } = await base();
    const rs = await reservaDoSetor(m);
    const original = stockService.liberarReserva;
    let primeira = true;
    stockService.liberarReserva = async (dbx, u, id, q, op = {}) => {
      if (primeira && Number(id) === Number(rs.id)) {
        primeira = false;
        await original(dbx, u, id, null, { motivo: 'liberada por outra porta' }); // a OS/Liberar soltou sem a trava
      }
      return original(dbx, u, id, q, op);
    };
    let r;
    try { r = await ajustar(rs.id, { quantidade: 1, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { stockService.liberarReserva = original; }
    assert.deepStrictEqual([r.status, r.body.error], [400, `A reserva ${rs.id} não está mais ativa (LIBERADA) — atualize a lista.`]);
    assert.strictEqual(await daOs(m, os), 6);
  });

  // ══════════════ Fase 5 (revisao adversarial) ══════════════
  await test('[Fase 5, achado 1] a OS do destino encerra no meio e a requisicao dela esperava: a fila nao fica com nada, a Pintura volta inteira, 400', async () => {
    const { os, m } = await base();
    const RO = await criar(m, 9, { os: os.numero });
    await aprovar(RO);
    assert.strictEqual(await holdReq(RO), 6, 'premissa: converteu 6, espera 3');
    const rs = await reservaDoSetor(m);
    const original = ajuste.depoisDeLiberarAOrigem;
    ajuste.depoisDeLiberarAOrigem = async () => { await dbRun(db, "UPDATE ordens_servico SET status = 'concluido' WHERE id = ?", [os.id]); };
    let r;
    try { r = await ajustar(rs.id, { quantidade: 4, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { ajuste.depoisDeLiberarAOrigem = original; }
    assert.deepStrictEqual([r.status, r.body.error], [400, `A OS ${os.numero} está encerrada (concluido) — não recebe mais reserva.`]);
    assert.deepStrictEqual([await holdReq(RO), await doSetor(m, PINTURA)], [6, 4], 'nada mudou');
    assert.strictEqual(await statusReq(RO), 'PARCIALMENTE_RESERVADA');
    const aud = await dbGet(db, "SELECT COUNT(*) n FROM auditoria_log_almoxarifado WHERE acao = 'AJUSTE_DESTINO' AND entidade_id = ?", [rs.id]);
    assert.strictEqual(aud.n, 0);
    await coerente(m);
    // a fila leva TUDO (3 = o que a requisicao espera; nao sobra reserva nova): a OS que encerrou no meio tambem nao fica com nada
    await dbRun(db, "UPDATE ordens_servico SET status = 'em_andamento' WHERE id = ?", [os.id]);
    ajuste.depoisDeLiberarAOrigem = async () => { await dbRun(db, "UPDATE ordens_servico SET status = 'concluido' WHERE id = ?", [os.id]); };
    let r2;
    try { r2 = await ajustar((await reservaDoSetor(m)).id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { ajuste.depoisDeLiberarAOrigem = original; }
    assert.deepStrictEqual([r2.status, r2.body.error], [400, `A OS ${os.numero} está encerrada (concluido) — não recebe mais reserva.`]);
    assert.deepStrictEqual([await holdReq(RO), await doSetor(m, PINTURA)], [6, 4], 'nada mudou (fila levaria tudo)');
    await coerente(m);
  });

  await test('[Fase 5, achado 1] a reserva do destino falha depois de a fila levar 3: a fila e desfeita e a Pintura volta com os 4', async () => {
    const { os, m } = await base();
    const RO = await criar(m, 9, { os: os.numero });
    await aprovar(RO);
    const rs = await reservaDoSetor(m);
    const original = stockService.criarReservaSemTrava;
    stockService.criarReservaSemTrava = async (dbx, u, data, op = {}) => {
      if (/^Ajuste da separação/.test(String(op.motivo))) throw new Error('falha simulada e333b f5');
      return original(dbx, u, data, op);
    };
    let r;
    try { r = await ajustar(rs.id, { quantidade: 4, para: { tipo: 'os', os_id: os.id }, motivo: 'm' }); } finally { stockService.criarReservaSemTrava = original; }
    assert.strictEqual(r.status, 500, JSON.stringify(r.body));
    assert.deepStrictEqual([await holdReq(RO), await doSetor(m, PINTURA)], [6, 4]);
    await coerente(m);
  });

  await test('[Fase 5, achado 2] dois itens na nota, o A estornado: o ajuste mexe so na parte do B, e o estorno do B solta tudo', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedidoLinhas(m, [{ q: 6, destinos: [dOs(os, 3), dSetor(PINTURA, 3)] }, { q: 6, destinos: [dOs(os, 3), dSetor(PINTURA, 3)] }]);
    const rec = await receber(ped, m, 12, [{ linha: ped.linhas[0], q: 6 }, { linha: ped.linhas[1], q: 6 }]);
    const [mvA, mvB] = await movEntrada(rec);
    const eA = await request(app).post(`${API}/movimentacoes/${mvA.id}/cancelar`).send({ motivo: 'estorno A' });
    assert.strictEqual(eA.status, 200, JSON.stringify(eA.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [3, 3], 'premissa');
    const rs = await reservaDoSetor(m);
    const r = await ajustar(rs.id, { quantidade: 3, para: { tipo: 'os', os_id: os.id }, motivo: 'm' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body.reserva_origem, { id: rs.id, saldo: 0, status: 'LIBERADA' }, 'achado 3: saldo 0 quando sai inteira');
    const ajustes = await dbAll(db, `SELECT ri.pedido_item_id linha, rd.quantidade FROM recebimento_itens_destinos_almoxarifado rd
      JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = rd.recebimento_item_id WHERE ri.recebimento_id = ? AND rd.quantidade < 0`, [rec]);
    assert.deepStrictEqual(ajustes.map((x) => [x.linha, Number(x.quantidade)]), [[ped.linhas[1], -3]], 'o -3 no item vivo');
    const eB = await request(app).post(`${API}/movimentacoes/${mvB.id}/cancelar`).send({ motivo: 'estorno B' });
    assert.strictEqual(eB.status, 200, JSON.stringify(eB.body));
    assert.deepStrictEqual(await mat(m), { q: 0, r: 0 });
  });

  // ══════════════ RN-333.22 ══════════════
  await test('[RN-333.22] Transferir a reserva da OS que veio da divisao: recusado com a literal (use Ajustar); a da OS do cabecalho continua transferivel', async () => {
    const { os, m } = await base();
    const ro = await reservaDaOs(m, os);
    const outra = await novaOs();
    const t = await request(app).put(`${API}/reservas/${ro.id}/transferir`).send({ os_id: outra.id, os_referencia: outra.numero });
    assert.deepStrictEqual([t.status, t.body.error], [400,
      `A reserva ${ro.id} é da OS ${os.numero} pela divisão do pedido de compra — use Ajustar para passá-la a outro destino do item.`]);
    // pedido SEM divisao, com OS no cabecalho: a reserva da OS continua transferivel (regressao)
    const m2 = await material();
    const p2 = await request(app).post('/api/compras/pedidos').send({ fornecedor_id: forn, status: 'pendente', os_id: os.id,
      itens: [{ material_id: m2, quantidade: 5, valor_unitario: 1 }] });
    assert.strictEqual(p2.status, 201, JSON.stringify(p2.body));
    const linha = (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p2.body.id])).id;
    await receber({ id: p2.body.id, linha }, m2, 5);
    const ro2 = await reservaDaOs(m2, os);
    const t2 = await request(app).put(`${API}/reservas/${ro2.id}/transferir`).send({ os_id: outra.id, os_referencia: outra.numero });
    assert.strictEqual(t2.status, 200, JSON.stringify(t2.body));
  });

  // ══════════════ RN-333.18 — corrida com gancho ══════════════
  await test('[RN-333.18] corrida: a aprovacao de uma requisicao geral disparada no meio do ajuste (origem ja solta) espera a trava e nao leva o que ia para a OS', async () => {
    const { os, m } = await base();
    const geral = await criar(m, 4);
    const rs = await reservaDoSetor(m);
    let sinal; const chegou = new Promise((res) => { sinal = res; });
    let soltar; const segura = new Promise((res) => { soltar = res; });
    const original = ajuste.depoisDeLiberarAOrigem;
    ajuste.depoisDeLiberarAOrigem = async () => { sinal(); await segura; };
    let rAj;
    let rAp;
    try {
      const pAj = ajustar(rs.id, { quantidade: 4, para: { tipo: 'os', os_id: os.id }, motivo: 'corrida' }).then((x) => { rAj = x; });
      await chegou; // do contexto do TESTE (nao de dentro do gancho)
      assert.ok(trava.travado(m), 'premissa: o ajuste segura a trava do material');
      const pAp = request(app).put(`${API}/requisicoes/${geral}/aprovar`).send({}).then((x) => { rAp = x; });
      await new Promise((res) => { setTimeout(res, 150); });
      soltar();
      await Promise.all([pAj, pAp]);
    } finally { ajuste.depoisDeLiberarAOrigem = original; }
    assert.strictEqual(rAj.status, 200, JSON.stringify(rAj.body));
    assert.strictEqual(rAp.status, 200, JSON.stringify(rAp.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(geral)], [10, 0, 0]);
    await coerente(m);
  });

  // ══════════════ T4 — integracao (pela rota de ponta a ponta) ══════════════
  await test('[T4 integracao] pedido OS 12 / Pintura 8: nota 1 (10) -> OS 10; ajuste OS -> Pintura 3; requisicao da Pintura (5) converte 3 e espera 2; nota 2 (10) da 2 a ela, repoe OS 5 e Pintura 3; estorno da nota 2 solta o que e dela', async () => {
    const os = await novaOs();
    const m = await material();
    const ped = await pedido(m, 20, [dOs(os, 12), dSetor(PINTURA, 8)]);
    await receber(ped, m, 10);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [10, 0], 'nota 1');
    const ro = await reservaDaOs(m, os);
    assert.strictEqual((await ajustar(ro.id, { quantidade: 3, para: { tipo: 'setor', setor: PINTURA }, motivo: 'pintura antes' })).status, 200);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA)], [7, 3], 'depois do ajuste');
    const R = await criar(m, 5, { departamento: PINTURA });
    const a = await aprovar(R);
    assert.strictEqual(a.status, 'PARCIALMENTE_RESERVADA', JSON.stringify(a));
    assert.deepStrictEqual([await holdReq(R), await doSetor(m, PINTURA)], [3, 0], 'a requisicao converteu');
    const rec2 = await receber(ped, m, 10);
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(R)], [12, 3, 5], 'nota 2');
    assert.strictEqual(await statusReq(R), 'TOTALMENTE_RESERVADA');
    await coerente(m);
    const [mv2] = await movEntrada(rec2);
    const e = await request(app).post(`${API}/movimentacoes/${mv2.id}/cancelar`).send({ motivo: 'estorno t4' });
    assert.strictEqual(e.status, 200, JSON.stringify(e.body));
    assert.deepStrictEqual([await daOs(m, os), await doSetor(m, PINTURA), await holdReq(R)], [7, 0, 3], 'depois do estorno da nota 2');
    assert.deepStrictEqual(await mat(m), { q: 10, r: 10 });
    await coerente(m);
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
