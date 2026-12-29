/**
 * Etapa 340 (feature 01, item aberto dos motivos da Etapa 66; RN-340.01..RN-340.08) — chave `movimentacoes-por-motivo` do registro.
 *
 * Medido na Fase 0: so os ajustes (`ajustes-por-motivo`, Etapa 67) e as perdas (`perdas-por-motivo`, Etapa 129) tinham relatorio por
 * motivo; as saidas, entradas manuais, transferencias e o retrabalho com motivo do cadastro so apareciam linha a linha no Historico.
 * A chave le o LIVRO: lancamentos com `motivo_id`, nao estornados, sem o ESTORNO; uma linha por motivo x tipo. Fixture crua no livro
 * para as regras de leitura; o cenario (I) entra PELA ROTA (v2 com motivo_id, /cancelar) e confere a paridade com os dois irmaos.
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa340-movimentacoes-por-motivo.md
 * Executar: cd server && node tests/api/relatorioMovimentacoesPorMotivo.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const XLSX = require('xlsx');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const { RELATORIOS } = require('../../services/almoxarifado/reportRegistry');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 600)}`); });
}
const ADMIN = { id: 1, nome: 'Admin Teste', role: 'admin', is_superadmin: 1, email: 'admin@test.com' };
const ALMOXARIFE = { id: 3, nome: 'Almoxarife', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'almox@test.com' };
const SEM_PERFIL = { id: 3409, nome: 'Chao de Fabrica E340' };
const CHAVE = 'movimentacoes-por-motivo';
const URL_REL = `/api/almoxarifado/relatorios/${CHAVE}`;
// Etapa 386: as frases escritas (era `Parâmetro "${p}" deve ser ...`, com o nome do parametro).
const formato = (p) => ({ motivo_id: 'Motivo: valor inválido (escolha um da lista)', material_id: 'Material: valor inválido (escolha um da lista)' })[p];

function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => { callback(null, Buffer.from(data, 'binary')); });
}

(async () => {
  const { app, db, setUser, close } = await createTestApp({ user: ADMIN });
  let seq = 0;
  const material = async ({ cliente = null, ativo = 1 } = {}) => (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, ativo, proprietario_cliente_id)
     VALUES (?, ?, 'UN', 0, ?, ?)`, [`MPM340-${++seq}`, `MPM340-${seq}`, ativo, cliente])).lastID;
  const motivo = async (nome, ativo = 1) => (await dbRun(db, `INSERT INTO motivos_movimentacao_almoxarifado (nome, nome_normalizado, tipos, ativo)
    VALUES (?, ?, '["SAIDA_PRODUCAO","TRANSFERENCIA","PERDA","AJUSTE_NEGATIVO"]', ?)`, [nome, `${nome.toLowerCase()}-${++seq}`, ativo])).lastID;
  const mov = async (materialId, tipo, { motivoId = null, motivoTexto = null, cancelado = 0, createdAt = null } = {}) => (await dbRun(db,
    `INSERT INTO movimentacoes_almoxarifado (material_id, tipo, quantidade, saldo_anterior, saldo_posterior, usuario_id, cancelado,
       motivo, motivo_id, created_at)
     VALUES (?,?,1,0,0,1,?,?,?, COALESCE(?, CURRENT_TIMESTAMP))`,
    [materialId, tipo, cancelado, motivoTexto, motivoId, createdAt])).lastID;
  const rel = async (qs = '', user = ADMIN) => {
    setUser(user);
    const r = await request(app).get(`${URL_REL}${qs}`);
    setUser(ADMIN);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.ok(Array.isArray(r.body), JSON.stringify(r.body));
    return r.body;
  };

  console.log('\n=== Etapa 340: movimentacoes por motivo (feature 01/21) ===\n');

  await test('[RN-340.01/RN-340.07] uma linha por motivo x tipo, com lancamentos, materiais, ultimo_em, o nome do tipo e a ordem', async () => {
    const MOT = await motivo('Manutencao E340');
    const a = await material();
    const b = await material();
    await mov(a, 'SAIDA_PRODUCAO', { motivoId: MOT, createdAt: '2026-05-01 10:00:00' });
    await mov(a, 'SAIDA_PRODUCAO', { motivoId: MOT, createdAt: '2026-05-03 10:00:00' });
    await mov(b, 'SAIDA_PRODUCAO', { motivoId: MOT, createdAt: '2026-05-02 10:00:00' });
    await mov(b, 'TRANSFERENCIA', { motivoId: MOT, createdAt: '2026-05-02 11:00:00' });
    const rows = (await rel(`?motivo_id=${MOT}`));
    assert.deepStrictEqual(rows.map((l) => [l.motivo_id, l.motivo, l.tipo, l.tipo_nome, l.lancamentos, l.materiais, l.ultimo_em]), [
      [MOT, 'Manutencao E340', 'SAIDA_PRODUCAO', 'Saída para produção', 3, 2, '2026-05-03 10:00:00'],
      [MOT, 'Manutencao E340', 'TRANSFERENCIA', 'Transferência', 1, 1, '2026-05-02 11:00:00'],
    ], JSON.stringify(rows));
    assert.ok(rows.every((l) => !('quantidade' in l)), 'a quantidade nao e somada (unidades diferentes)');
  });

  await test('[RN-340.01/RN-340.03] estornada, ESTORNO e sem motivo do cadastro (mesmo com o texto igual ao nome) ficam fora', async () => {
    const MOT = await motivo('Fora E340');
    const m = await material();
    await mov(m, 'PERDA', { motivoId: MOT });
    await mov(m, 'PERDA', { motivoId: MOT, cancelado: 1 });
    await mov(m, 'ESTORNO', { motivoId: MOT });
    await mov(m, 'SAIDA_PRODUCAO', { motivoTexto: 'Fora E340' });
    await mov(m, 'SAIDA_PRODUCAO');
    const rows = await rel(`?material_id=${m}`);
    assert.deepStrictEqual(rows.map((l) => [l.motivo, l.tipo, l.lancamentos]), [['Fora E340', 'PERDA', 1]], JSON.stringify(rows));
  });

  await test('[RN-340.02] nome ATUAL (renomear junta), " (desativado)" e "Motivo #id"; desempate pelo motivo e pelo tipo', async () => {
    const MOT = await motivo('Antigo E340');
    const m = await material();
    await mov(m, 'SAIDA_PRODUCAO', { motivoId: MOT });
    await mov(m, 'SAIDA_PRODUCAO', { motivoId: 9876540 });
    await mov(m, 'PERDA', { motivoId: MOT });
    await mov(m, 'PERDA', { motivoId: MOT });
    await dbRun(db, "UPDATE motivos_movimentacao_almoxarifado SET nome = 'Renomeado E340', ativo = 0 WHERE id = ?", [MOT]);
    const rows = await rel(`?material_id=${m}`);
    // mais lancamentos primeiro (a PERDA com 2), depois o motivo, depois o codigo do tipo
    assert.deepStrictEqual(rows.map((l) => [l.motivo, l.tipo, l.lancamentos]), [
      ['Renomeado E340 (desativado)', 'PERDA', 2],
      ['Motivo #9876540', 'SAIDA_PRODUCAO', 1],
      ['Renomeado E340 (desativado)', 'SAIDA_PRODUCAO', 1],
    ], JSON.stringify(rows));
  });

  await test('[RN-340.04] material de cliente fora; material inativado conta', async () => {
    const MOT = await motivo('Dono E340');
    await dbRun(db, "INSERT INTO clientes (razao_social) VALUES ('Cliente E340')").catch(() => {});
    const cli = (await dbGet(db, 'SELECT id FROM clientes ORDER BY id DESC LIMIT 1')) || { id: 1 };
    const doCliente = await material({ cliente: cli.id });
    const inativo = await material({ ativo: 0 });
    await mov(doCliente, 'SAIDA_PRODUCAO', { motivoId: MOT });
    await mov(inativo, 'SAIDA_PRODUCAO', { motivoId: MOT });
    const rows = await rel(`?motivo_id=${MOT}`);
    assert.deepStrictEqual(rows.map((l) => [l.lancamentos, l.materiais]), [[1, 1]], 'o cliente entrou ou o inativo saiu');
  });

  await test('[RN-340.05] periodo pelo DIA de Brasilia; motivo_id e material_id validados (400 com a literal); vazio nao filtra', async () => {
    const MOT = await motivo('Periodo E340');
    const m = await material();
    await mov(m, 'PERDA', { motivoId: MOT, createdAt: '2026-01-11 02:59:59' }); // 10/01 23:59:59 em Brasilia
    await mov(m, 'PERDA', { motivoId: MOT, createdAt: '2026-01-11 03:00:00' }); // 11/01 00:00:00 em Brasilia
    await mov(m, 'PERDA', { motivoId: MOT, createdAt: '2026-01-11 03:00:01' });
    const n = async (qs) => (await rel(`?motivo_id=${MOT}${qs}`)).reduce((s, l) => s + l.lancamentos, 0);
    assert.strictEqual(await n('&data_inicio=2026-01-11&data_fim=2026-01-11'), 2);
    assert.strictEqual(await n('&data_inicio=2026-01-10&data_fim=2026-01-10'), 1);
    assert.strictEqual(await n('&data_fim=2026-01-10'), 1);
    assert.strictEqual(await n(''), 3);
    for (const p of ['motivo_id', 'material_id']) {
      for (const bruto of ['abc', '0', '-1', '1.5']) {
        const r = await request(app).get(`${URL_REL}?${p}=${bruto}`);
        assert.strictEqual(r.status, 400, `${p}=${bruto}: ${JSON.stringify(r.body)}`);
        assert.strictEqual(r.body.error, formato(p));
      }
      const vazio = await request(app).get(`${URL_REL}?${p}=`);
      assert.strictEqual(vazio.status, 200, `${p} vazio: ${JSON.stringify(vazio.body)}`);
    }
    // o filtro de material isola: outro material com o mesmo motivo nao entra
    const outro = await material();
    await mov(outro, 'PERDA', { motivoId: MOT });
    assert.strictEqual(await n(`&material_id=${m}`), 3);
    assert.strictEqual(await n(''), 4);
  });

  await test('[RN-340.06] sem gate: almoxarife e sem perfil veem na lista e abrem; export com exatamente as colunas', async () => {
    for (const u of [ALMOXARIFE, SEM_PERFIL]) {
      setUser(u);
      const lista = await request(app).get('/api/almoxarifado/relatorios');
      assert.strictEqual(lista.status, 200, JSON.stringify(lista.body));
      const item = lista.body.relatorios.find((x) => x.tipo === CHAVE);
      assert.ok(item, `${u.nome}: a chave nao aparece na lista`);
      assert.strictEqual(item.titulo, 'Movimentações por motivo');
      await rel('', u);
    }
    setUser(ADMIN);
    const MOT = await motivo('Planilha E340');
    const m = await material();
    await mov(m, 'TRANSFERENCIA', { motivoId: MOT });
    const x = await request(app).get(`${URL_REL}/export?motivo_id=${MOT}`).buffer().parse(binaryParser);
    assert.strictEqual(x.status, 200);
    const wb = XLSX.read(x.body, { type: 'buffer' });
    const linhas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    assert.deepStrictEqual(linhas[0], RELATORIOS[CHAVE].colunas.map((c) => c.rotulo));
    assert.deepStrictEqual(linhas[1].slice(1, 6), ['Planilha E340', 'Transferência', 'TRANSFERENCIA', 1, 1], JSON.stringify(linhas));
  });

  await test('[RN-340.07] registro: titulo, categoria, gate, params, colunas e a nota', async () => {
    const e = RELATORIOS[CHAVE];
    assert.ok(e, `chave ${CHAVE} nao declarada`);
    assert.strictEqual(e.titulo, 'Movimentações por motivo');
    assert.strictEqual(e.categoria, 'Movimentações');
    assert.strictEqual(e.acao, null);
    assert.strictEqual(e.exportavel, true);
    assert.strictEqual(e.limite, null);
    assert.deepStrictEqual(e.params.map((p) => [p.nome, p.tipo]),
      [['data_inicio', 'date'], ['data_fim', 'date'], ['motivo_id', 'select'], ['material_id', 'number']]);
    assert.strictEqual(e.params[2].opcoes_url, '/almoxarifado/motivos-movimentacao?todos=1');
    assert.deepStrictEqual(e.colunas.map((c) => c.chave),
      ['motivo_id', 'motivo', 'tipo_nome', 'tipo', 'lancamentos', 'materiais', 'ultimo_em']);
    for (const frase of ['motivo do cadastro', 'estornad', 'nome ATUAL', 'clientes ficam fora', 'Histórico de movimentações', 'Brasília']) {
      assert.ok(e.nota.includes(frase), `a nota nao diz "${frase}": ${e.nota}`);
    }
  });

  await test('[RN-340.08, integracao pela rota] v2 com motivo -> o relatorio conta; /cancelar tira; bate com Ajustes e Perdas por motivo', async () => {
    setUser(ADMIN);
    const loc = (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', ['E340-L', 'E340-L'])).lastID;
    const m = (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES ('E340-ROTA', 'Mat E340 rota', 'UN', 0, 1, 'ACO', ?)`,
    [loc])).lastID;
    const cad = await request(app).post('/api/almoxarifado/motivos-movimentacao').send({ nome: 'Avaria E340', tipos: ['AJUSTE', 'PERDA'] });
    assert.strictEqual(cad.status, 201, JSON.stringify(cad.body));
    const MOT = cad.body.id;
    const v2 = async (body) => {
      const r = await request(app).post('/api/almoxarifado/movimentacoes/v2').send({ material_id: m, ...body });
      assert.strictEqual(r.status, 201, JSON.stringify(r.body));
      return r.body;
    };
    await v2({ tipo: 'ENTRADA', quantidade: 50, localizacao_destino_id: loc, motivo: 'setup e340' });
    await v2({ tipo: 'PERDA', quantidade: 2, localizacao_origem_id: loc, motivo_id: MOT });
    await v2({ tipo: 'PERDA', quantidade: 3, localizacao_origem_id: loc, motivo_id: MOT });
    await v2({ tipo: 'AJUSTE', quantidade: 40, localizacao_origem_id: loc, motivo_id: MOT });
    const porTipo = async () => Object.fromEntries((await rel(`?material_id=${m}`)).map((l) => [l.tipo, l.lancamentos]));
    const antes = await porTipo();
    assert.strictEqual(antes.PERDA, 2, JSON.stringify(antes));
    const ajustesAqui = Object.entries(antes).filter(([t]) => t.startsWith('AJUSTE')).reduce((s, [, n]) => s + n, 0);
    assert.strictEqual(ajustesAqui, 1, JSON.stringify(antes));
    assert.strictEqual(Object.keys(antes).length, 2, `a ENTRADA sem motivo do cadastro entrou: ${JSON.stringify(antes)}`);
    // paridade com os irmaos, no mesmo recorte
    const irmao = async (chave) => (await request(app).get(`/api/almoxarifado/relatorios/${chave}?material_id=${m}`)).body
      .filter((l) => l.motivo_id === MOT);
    assert.strictEqual((await irmao('ajustes-por-motivo')).reduce((s, l) => s + l.ajustes, 0), ajustesAqui);
    assert.strictEqual((await irmao('perdas-por-motivo')).reduce((s, l) => s + l.lancamentos, 0), antes.PERDA);
    // estornar uma perda pela rota: ela sai, e o ESTORNO nao entra
    const ultimaPerda = await dbGet(db, "SELECT id FROM movimentacoes_almoxarifado WHERE material_id = ? AND tipo = 'PERDA' ORDER BY id DESC LIMIT 1", [m]);
    const c = await request(app).post(`/api/almoxarifado/movimentacoes/${ultimaPerda.id}/cancelar`).send({ motivo: 'engano e340' });
    assert.ok([200, 201].includes(c.status), JSON.stringify(c.body));
    const depois = await porTipo();
    assert.strictEqual(depois.PERDA, 1, JSON.stringify(depois));
    assert.ok(!('ESTORNO' in depois), JSON.stringify(depois));
    assert.strictEqual((await irmao('perdas-por-motivo')).reduce((s, l) => s + l.lancamentos, 0), depois.PERDA);
  });

  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  await close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
