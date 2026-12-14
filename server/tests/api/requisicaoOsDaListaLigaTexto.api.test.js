/**
 * Etapa 354 (T1, C426) — o texto da OS que casa com UMA OS cadastrada liga a requisicao a ela (RN-354.01 a RN-354.03, RN-354.08).
 *
 * A tela passou a escolher a OS so da lista (B1762); o servidor NAO recusa o texto (B1761 — a integracao manda o numero), mas, sem `os_id`,
 * procura a OS cujo numero casa com o texto pela regua da reserva (`reservaDaOs.chaveDaOs`): uma so -> grava o `os_id` e o numero dela;
 * nenhuma ou mais de uma -> o texto como hoje. Nas duas rotas, no rascunho e na copia.
 *
 * O harness nao tem `ordens_servico` (tabela core): o teste a cria depois de provar o caso sem ela.
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa354-os-da-lista-na-requisicao.md
 * Executar: cd server && node tests/api/requisicaoOsDaListaLigaTexto.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const requisitionCreateService = require('../../services/almoxarifado/requisitionCreateService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 3541, nome: 'Admin E354', role: 'admin', is_superadmin: 1, email: 'e354a@test.com' };
const SOL = { id: 3542, nome: 'Solicitante E354', role: 'admin', is_superadmin: 1, email: 'e354s@test.com' };
const COMERCIAL = { id: 3543, nome: 'Vendedor E354', role: 'usuario', email: 'e354c@test.com' };
const API = '/api/almoxarifado';

(async () => {
  console.log('\n═══ Etapa 354 T1: o texto que casa com uma OS cadastrada liga a requisicao ═══\n');
  const { app, db, setUser } = await createTestApp({ user: { ...ADMIN } });
  const as = async (u, fn) => { setUser({ ...u }); try { return await fn(); } finally { setUser({ ...ADMIN }); } };
  const cfg = (k, v) => dbRun(db, `INSERT INTO configuracoes_almoxarifado (chave, valor) VALUES (?,?)
    ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`, [k, v]);
  await cfg('liberacao_valor_ativo', '0');
  await cfg('aprovacao_automatica', '0');

  const forn = (await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Forn E354','35400000000354','ativo')")).lastID;
  let seq = 0;
  const material = async (q = 100) => {
    seq += 1;
    return (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, quantidade_minima, quantidade_maxima, custo_unitario, ativo, fornecedor_id)
      VALUES (?, ?, 'PC', ?, 0, 0, 10, 1, ?)`, [`E354-M${seq}`, `Mat E354 ${seq}`, q, forn])).lastID;
  };
  const linha = async (id) => ({ ...(await dbGet(db, 'SELECT os_id, os_referencia, status FROM requisicoes_almoxarifado WHERE id = ?', [id])) });
  const criarAlmox = async (body) => {
    const r = await as(SOL, () => request(app).post(`${API}/requisicoes`).send(body));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };
  const criarRm = async (body) => {
    const r = await as(COMERCIAL, () => request(app).post('/api/requisicoes-material').send({ setor: 'Comercial', ...body }));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    return r.body.id;
  };

  const M = await material();

  // ══════════ RN-354.03: sem a tabela core ══════════
  await test('[RN-354.03] sem a tabela ordens_servico: o texto e gravado como veio, os_id NULL (nao 500)', async () => {
    const id = await criarAlmox({ os_referencia: ' OS-354-A ', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: null, os_referencia: 'OS-354-A', status: 'PENDENTE' });
  });

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-12-14')`);
  const novaOs = async (numero, status = 'em_andamento') => ({
    id: (await dbRun(db, 'INSERT INTO ordens_servico (numero_os, status) VALUES (?, ?)', [numero, status])).lastID, numero,
  });
  const OSA = await novaOs('OS-354-A');
  const OSF = await novaOs('OS-354-F', 'concluida');
  // Duas OS com a MESMA chave ("354-d"): o texto "354-D" casa com as duas -> ambiguo.
  const OSD1 = await novaOs('OS-354-D');
  const OSD2 = await novaOs('354-D');
  await novaOs('OS-042');

  // ══════════ RN-354.01 ══════════
  await test('[RN-354.01] rota do almoxarifado, texto " os 354-a " (outra caixa, sem o hifen, espacos) -> os_id da OS-354-A e o numero dela', async () => {
    const id = await criarAlmox({ os_referencia: ' os 354-a ', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: OSA.id, os_referencia: 'OS-354-A', status: 'PENDENTE' });
  });

  await test('[RN-354.01] rota dos modulos (cesta pela API, usuario sem modulo): texto "OS-354-A" -> ligada', async () => {
    const id = await criarRm({ os_referencia: 'OS-354-A', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: OSA.id, os_referencia: 'OS-354-A', status: 'PENDENTE' });
  });

  await test('[RN-354.01] rascunho com o texto que casa -> ligado tambem', async () => {
    const id = await criarAlmox({ os_referencia: '354-a', salvar_rascunho: true, itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: OSA.id, os_referencia: 'OS-354-A', status: 'RASCUNHO' });
  });

  await test('[RN-354.03] OS concluida casa (a requisicao aceita OS fechada)', async () => {
    const id = await criarAlmox({ os_referencia: 'OS-354-F', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: OSF.id, os_referencia: 'OS-354-F', status: 'PENDENTE' });
  });

  await test('[RN-354.01] com os_id, o texto nao e procurado (vale o os_id, como na 172)', async () => {
    const id = await criarAlmox({ os_id: OSF.id, os_referencia: 'OS-354-A', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: OSF.id, os_referencia: 'OS-354-F', status: 'PENDENTE' });
  });

  await test('[RN-354.01] copia da requisicao ANTIGA (so texto, semeada por INSERT) cuja OS casa -> o rascunho sai ligado', async () => {
    const origem = (await dbRun(db, `INSERT INTO requisicoes_almoxarifado
      (numero, solicitante_id, solicitante_nome, os_referencia, os_id, status, tipo_requisicao, ativo)
      VALUES ('REQ-E354-ANTIGA', ?, ?, 'os-354-a', NULL, 'ENTREGUE', 'CONSUMO', 1)`, [SOL.id, SOL.nome])).lastID;
    await dbRun(db, 'INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada) VALUES (?, ?, 2)', [origem, M]);
    const r = await as(SOL, () => request(app).post(`${API}/requisicoes/${origem}/copiar`).send({}));
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    assert.deepStrictEqual(await linha(r.body.id), { os_id: OSA.id, os_referencia: 'OS-354-A', status: 'RASCUNHO' });
    assert.deepStrictEqual(await linha(origem), { os_id: null, os_referencia: 'os-354-a', status: 'ENTREGUE' }, 'a antiga nao muda');
  });

  // ══════════ RN-354.02 ══════════
  await test('[RN-354.02] texto que nao casa com nenhuma ("MANUT 22") -> o texto como veio, os_id NULL', async () => {
    const id = await criarAlmox({ os_referencia: ' MANUT 22 ', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: null, os_referencia: 'MANUT 22', status: 'PENDENTE' });
  });

  await test('[RN-354.02, C426] "42" com a OS "OS-042" cadastrada: zero a esquerda conta -> nao liga (a C426 fecha na tela, nao na API)', async () => {
    const id = await criarRm({ os_referencia: '42', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: null, os_referencia: '42', status: 'PENDENTE' });
  });

  await test('[RN-354.02] texto que casa com DUAS OS ("354-D" -> OS-354-D e 354-D) -> nao escolhe por ninguem: texto, os_id NULL', async () => {
    assert.ok(OSD1.id && OSD2.id);
    const id = await criarAlmox({ os_referencia: '354-D', itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: null, os_referencia: '354-D', status: 'PENDENTE' });
  });

  await test('[RN-354.02] sem texto e sem os_id: a RN-A de hoje (400 literal) no envio; o rascunho passa sem OS', async () => {
    const r = await as(SOL, () => request(app).post(`${API}/requisicoes`).send({ itens: [{ material_id: M, quantidade: 1 }] }));
    assert.deepStrictEqual([r.status, r.body.error],
      [400, 'Informe o número da OS: toda saída de material precisa estar vinculada a uma OS']);
    const id = await criarAlmox({ salvar_rascunho: true, itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(id), { os_id: null, os_referencia: null, status: 'RASCUNHO' });
  });

  await test('[RN-354.01] servico direto (sem o Zod): resolverOsDaRequisicao(db, null, "OS 354 A") nao casa (espaco nao e hifen); ("OS:354-A") casa', async () => {
    assert.deepStrictEqual(await requisitionCreateService.resolverOsDaRequisicao(db, null, 'OS 354 A'),
      { osId: null, osReferencia: 'OS 354 A' });
    assert.deepStrictEqual(await requisitionCreateService.resolverOsDaRequisicao(db, null, 'OS:354-A'),
      { osId: OSA.id, osReferencia: 'OS-354-A' });
  });

  // ══════════ RN-354.08: integracao — pedido da OS recebido, requisicao so com texto, OS renumerada, aprovar ══════════
  await test('[RN-354.08] a requisicao pela API so com o texto pega a reserva da OS na aprovacao MESMO com a OS renumerada (ficou o vinculo)', async () => {
    const os = await novaOs('OS-354-INT');
    const m = await material(0);
    const p = await request(app).post('/api/compras/pedidos').send({
      fornecedor_id: forn, status: 'pendente', os_id: os.id, itens: [{ material_id: m, quantidade: 5, valor_unitario: 1 }],
    });
    assert.strictEqual(p.status, 201, JSON.stringify(p.body));
    const linhaPed = (await dbGet(db, 'SELECT id FROM itens_pedido_compra WHERE pedido_id = ?', [p.body.id])).id;
    const itens = [{ material_id: m, pedido_item_id: linhaPed, quantidade: 5, quantidade_recebida: 5 }];
    const c = await request(app).post(`${API}/recebimentos`).send({ tipo_recebimento: 'PEDIDO_COMPRA', pedido_compra_id: p.body.id, itens });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    assert.strictEqual((await request(app).put(`${API}/recebimentos/${c.body.id}/conferir`).send({ itens })).status, 200);
    for (const acao of ['encaminhar_compras', 'finalizar_compras', 'iniciar_faturamento']) {
      // eslint-disable-next-line no-await-in-loop
      const w = await request(app).post(`${API}/recebimentos/${c.body.id}/workflow`).send({ acao });
      assert.strictEqual(w.status, 200, acao + JSON.stringify(w.body));
    }
    const f = await request(app).put(`${API}/recebimentos/${c.body.id}/fiscal`).send({
      nota_fiscal: 'NF-E354-1', fornecedor_id: forn, fornecedor_nome: 'Forn E354',
      data_emissao_nf: '2026-12-13', data_entrada_nf: '2026-12-14', valor_total_nota: 5, itens,
    });
    assert.strictEqual(f.status, 200, JSON.stringify(f.body));
    const pr = await request(app).post(`${API}/recebimentos/${c.body.id}/workflow`).send({ acao: 'processar' });
    assert.strictEqual(pr.status, 200, JSON.stringify(pr.body));
    const daOs = await dbAll(db, `SELECT id FROM reservas_material_almoxarifado
      WHERE material_id = ? AND origem = 'MANUAL' AND os_id = ? AND status = 'ATIVA'`, [m, os.id]);
    assert.strictEqual(daOs.length, 1, 'premissa: a nota virou a reserva da OS');

    const R = await criarRm({ os_referencia: 'os-354-int', itens: [{ material_id: m, quantidade: 3 }] });
    assert.strictEqual((await linha(R)).os_id, os.id);
    await dbRun(db, "UPDATE ordens_servico SET numero_os = 'OS-354-RENUMERADA' WHERE id = ?", [os.id]);
    const a = await request(app).put(`${API}/requisicoes/${R}/aprovar`).send({});
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.strictEqual(a.body.status, 'TOTALMENTE_RESERVADA', JSON.stringify(a.body));
    const daReq = await dbAll(db, "SELECT quantidade, os_id FROM reservas_material_almoxarifado WHERE requisicao_id = ? AND status = 'ATIVA'", [R]);
    assert.deepStrictEqual(daReq.map((x) => [Number(x.quantidade), x.os_id]), [[3, os.id]]);
  });

  // Consequencia declarada da B1761: ligada pelo texto, a requisicao passa pela conferencia do projeto com a OS (Etapa 260) — o mesmo 400 da OS
  // escolhida na lista. O texto que nao casa (sem OS) continua aceitando o projeto como antes.
  await test('[B1761, consequencia] texto que casa + projeto de outro cliente -> 400 da conferencia (como a OS escolhida); texto que nao casa passa', async () => {
    await dbRun(db, 'CREATE TABLE IF NOT EXISTS projetos (id INTEGER PRIMARY KEY AUTOINCREMENT, cliente_id INTEGER, nome TEXT, status TEXT)');
    const cliA = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente A E354')")).lastID;
    const cliB = (await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente B E354')")).lastID;
    const os = await novaOs('OS-354-PRJ');
    await dbRun(db, 'UPDATE ordens_servico SET cliente_id = ? WHERE id = ?', [cliA, os.id]);
    const prj = (await dbRun(db, "INSERT INTO projetos (cliente_id, nome, status) VALUES (?, 'Projeto B E354', 'ativo')", [cliB])).lastID;
    const r = await as(SOL, () => request(app).post(`${API}/requisicoes`).send({
      os_referencia: 'os-354-prj', projeto_id: prj, itens: [{ material_id: M, quantidade: 1 }] }));
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, 'O projeto escolhido é de outro cliente que o da OS OS-354-PRJ. Escolha um projeto do mesmo cliente ou deixe o campo vazio.');
    const ok = await criarAlmox({ os_referencia: 'MANUT 354', projeto_id: prj, itens: [{ material_id: M, quantidade: 1 }] });
    assert.deepStrictEqual(await linha(ok), { os_id: null, os_referencia: 'MANUT 354', status: 'PENDENTE' });
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
