/**
 * Etapa 342 — o motivo da LISTA obrigatorio por tipo de movimentacao, configuravel e desligado por padrao (feature 01, 1a parte).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa342-motivo-da-lista-obrigatorio.md (RN-342.01 a .07; B1720 a B1723).
 *
 * A conferencia vale SO nas tres portas manuais (v1 `POST /movimentacoes`, v2 `POST /movimentacoes/v2`, `POST /transferencias`) e NUNCA
 * no motor: requisicao, recebimento, inventario e estorno chamam `registrarMovimentacao` e nao podem passar a ser recusados. Por isso
 * a integracao entra pela rota (configurar -> movimentar nas tres portas -> estornar) e pelo servico (o motor direto continua gravando).
 *
 * Executar: cd server && node tests/api/motivoDaListaObrigatorio.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbGet, dbRun } = require('../../services/almoxarifado/db');
const stockService = require('../../services/almoxarifado/stockService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 342, nome: 'Admin Etapa342', role: 'admin', is_superadmin: 1, email: 'e342@test.com' };
const ALMOXARIFE = { id: 3428, nome: 'Almoxarife E342', perfil_almoxarifado: 'ALMOXARIFE' };

const CHAVE = 'motivo_cadastro_obrigatorio_tipos';
const exige = (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista de motivos cadastrados`;
const semMotivo = (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `
  + 'cadastre um em Configurações → Motivos de Movimentação';
const NAO_LISTA = 'tipos deve ser uma lista de tipos de movimentação';
const tipoInvalido = (t) => `Tipo de movimentação inválido para motivo: ${t}`;
const PELA_ABA = `Configuração "${CHAVE}" só pode ser alterada em Configurações → Motivos de Movimentação`;
const OBRIGATORIO_V1 = 'Motivo é obrigatório para saída e ajuste';

let seq = 0;
const uniq = (p) => `${p} ${Date.now() % 1000000}-${++seq}`;

(async () => {
  console.log('\n=== Etapa 342: motivo da lista obrigatorio por tipo ===\n');
  const { app, db, close, setUser } = await createTestApp({ user: { ...ADMIN } });

  const loc = async () => {
    const c = `E342-L${++seq}`;
    return (await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, ativo) VALUES (?,?,1)', [c, c])).lastID;
  };
  const v1 = (body) => request(app).post('/api/almoxarifado/movimentacoes').send(body);
  const v2 = (body) => request(app).post('/api/almoxarifado/movimentacoes/v2').send(body);
  const transf = (body) => request(app).post('/api/almoxarifado/transferencias').send(body);
  const obrigatorios = (tipos) => request(app).put('/api/almoxarifado/motivos-movimentacao/obrigatorios').send({ tipos });
  // Material sem lote nem serie, localizacao padrao P, 50 de saldo — entrado ANTES de qualquer tipo marcado.
  const material = async () => {
    const P = await loc();
    const id = (await dbRun(db, `INSERT INTO materiais_almoxarifado
      (codigo, nome, unidade, quantidade_atual, ativo, tipo_material, localizacao_padrao_id) VALUES (?, 'Mat E342', 'UN', 0, 1, 'ACO', ?)`,
    [`E342-M${++seq}`, P])).lastID;
    await stockService.registrarMovimentacao(db, ADMIN, { material_id: id, tipo: 'ENTRADA', quantidade: 50, motivo: 'setup',
      justificativa: 'setup' });
    return { id, P };
  };
  const criarMotivo = async (nome, tipos) => {
    setUser({ ...ADMIN });
    const r = await request(app).post('/api/almoxarifado/motivos-movimentacao').send({ nome, tipos });
    assert.strictEqual(r.status, 201, `setup motivo: ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const marcar = async (tipos) => {
    setUser({ ...ADMIN });
    const r = await obrigatorios(tipos);
    assert.strictEqual(r.status, 200, `marcar ${tipos}: ${r.status} ${JSON.stringify(r.body)}`);
  };
  const ultimo = (m) => dbGet(db, 'SELECT * FROM movimentacoes_almoxarifado WHERE material_id = ? ORDER BY id DESC LIMIT 1', [m]);
  const estado = async (m) => ({
    n: (await dbGet(db, 'SELECT COUNT(*) n FROM movimentacoes_almoxarifado WHERE material_id = ?', [m])).n,
    saldo: (await dbGet(db, 'SELECT quantidade_atual q FROM materiais_almoxarifado WHERE id = ?', [m])).q,
  });
  const recusa = (r, literal) => {
    assert.strictEqual(r.status, 400, `esperava 400 "${literal}", veio ${r.status} ${JSON.stringify(r.body)}`);
    assert.strictEqual(r.body.error, literal);
  };

  const consumo = await criarMotivo(uniq('Consumo E342'), ['SAIDA']);
  const doacao = await criarMotivo(uniq('Doacao E342'), ['ENTRADA']);
  const arrumacao = await criarMotivo(uniq('Arrumacao E342'), ['TRANSFERENCIA']);
  const perda = await criarMotivo(uniq('Perda E342'), ['PERDA']);

  await test('[RN-342.01] desligado por padrao: a chave nasce "[]", o GET diz [] e as tres portas aceitam o texto livre', async () => {
    const linha = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [CHAVE]);
    assert.ok(linha, 'a chave tem de ser semeada');
    assert.strictEqual(linha.valor, '[]');
    setUser({ ...ALMOXARIFE });
    const g = await request(app).get('/api/almoxarifado/motivos-movimentacao/obrigatorios');
    assert.strictEqual(g.status, 200, JSON.stringify(g.body));
    assert.deepStrictEqual(g.body, { tipos: [] });
    const { id: m, P } = await material();
    const B = await loc();
    assert.strictEqual((await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'texto' })).status, 201);
    assert.strictEqual((await v2({ material_id: m, tipo: 'PERDA', quantidade: 1, motivo: 'texto', justificativa: 'texto' })).status, 201);
    const t = await transf({ material_id: m, quantidade: 1, localizacao_origem_id: P, localizacao_destino_id: B, motivo: 'texto' });
    assert.strictEqual(t.status, 201, JSON.stringify(t.body));
  });

  await test('[RN-342.06] PUT so com configurar; recusas literais; repetidos saem, ordem do servidor; GET aberto ao almoxarife; audita', async () => {
    setUser({ ...ALMOXARIFE });
    assert.strictEqual((await obrigatorios(['SAIDA'])).status, 403);
    setUser({ ...ADMIN });
    recusa(await obrigatorios('SAIDA'), NAO_LISTA);
    recusa(await request(app).put('/api/almoxarifado/motivos-movimentacao/obrigatorios').send({}), NAO_LISTA);
    // Etapa 360 (B1778): ESTORNO passou a ser marcavel — o tipo de fora da lista agora e o SUCATA (tipo dedicado, nao e da rota).
    recusa(await obrigatorios(['SAIDA', 'SUCATA']), tipoInvalido('SUCATA'));
    recusa(await obrigatorios(['XYZ']), tipoInvalido('XYZ'));
    const antes = (await dbGet(db, "SELECT COUNT(*) n FROM auditoria_log_almoxarifado WHERE entidade = 'configuracao'")).n;
    const r = await obrigatorios(['TRANSFERENCIA', 'SAIDA', 'SAIDA', 'ENTRADA']);
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(r.body, { tipos: ['TRANSFERENCIA', 'ENTRADA', 'SAIDA'] }, 'ordem de TIPOS_MOVIMENTO_ROTA, sem repetidos');
    const linha = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [CHAVE]);
    assert.deepStrictEqual(JSON.parse(linha.valor), ['TRANSFERENCIA', 'ENTRADA', 'SAIDA']);
    const aud = await dbGet(db, "SELECT * FROM auditoria_log_almoxarifado WHERE entidade = 'configuracao' ORDER BY id DESC LIMIT 1");
    assert.strictEqual((await dbGet(db, "SELECT COUNT(*) n FROM auditoria_log_almoxarifado WHERE entidade = 'configuracao'")).n, antes + 1);
    assert.ok(String(aud.dados_novos).includes(CHAVE), `auditoria sem a chave: ${aud.dados_novos}`);
    // Mesmo conjunto de novo: nao audita.
    assert.strictEqual((await obrigatorios(['SAIDA', 'ENTRADA', 'TRANSFERENCIA'])).status, 200);
    assert.strictEqual((await dbGet(db, "SELECT COUNT(*) n FROM auditoria_log_almoxarifado WHERE entidade = 'configuracao'")).n, antes + 1);
    setUser({ ...ALMOXARIFE });
    const g = await request(app).get('/api/almoxarifado/motivos-movimentacao/obrigatorios');
    assert.deepStrictEqual(g.body, { tipos: ['TRANSFERENCIA', 'ENTRADA', 'SAIDA'] });
    await marcar([]);
  });

  await test('[RN-342.02] tipo marcado: as tres portas sem motivo_id (ausente ou null, com texto ou sem) -> 400 literal; nada muda', async () => {
    const { id: m, P } = await material();
    const B = await loc();
    await marcar(['SAIDA', 'PERDA', 'TRANSFERENCIA', 'AJUSTE']);
    setUser({ ...ALMOXARIFE });
    const antes = await estado(m);
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'texto' }), exige('SAIDA'));
    // Antes da exigencia antiga da v1 ("Motivo e obrigatorio para saida e ajuste"): a literal nova diz o que fazer.
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1 }), exige('SAIDA'));
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'texto', motivo_id: null }), exige('SAIDA'));
    recusa(await v2({ material_id: m, tipo: 'PERDA', quantidade: 1, motivo: 'texto', justificativa: 'texto' }),
      exige('PERDA'));
    recusa(await v2({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'texto', justificativa: 'texto', motivo_id: null }),
      exige('SAIDA'));
    recusa(await transf({ material_id: m, quantidade: 1, localizacao_origem_id: P, localizacao_destino_id: B, motivo: 'texto' }),
      exige('TRANSFERENCIA'));
    assert.deepStrictEqual(await estado(m), antes, 'uma recusa mexeu no livro ou no saldo');
    await marcar([]);
  });

  await test('[RN-342.04] tipo marcado com motivo_id valido -> 201 nas tres portas; tipo nao marcado continua no texto livre', async () => {
    const { id: m, P } = await material();
    const B = await loc();
    await marcar(['SAIDA', 'PERDA', 'TRANSFERENCIA']);
    setUser({ ...ALMOXARIFE });
    const a = await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: consumo.id });
    assert.strictEqual(a.status, 201, JSON.stringify(a.body));
    assert.strictEqual((await ultimo(m)).motivo_id, consumo.id);
    const b = await v2({ material_id: m, tipo: 'PERDA', quantidade: 1, motivo_id: perda.id });
    assert.strictEqual(b.status, 201, JSON.stringify(b.body));
    assert.strictEqual((await ultimo(m)).motivo_id, perda.id);
    const c = await transf({ material_id: m, quantidade: 1, localizacao_origem_id: P, localizacao_destino_id: B, motivo_id: arrumacao.id });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    assert.strictEqual((await ultimo(m)).motivo_id, arrumacao.id);
    // AJUSTE e ENTRADA nao marcados: o texto livre de antes (e a exigencia antiga da v1 continua).
    assert.strictEqual((await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 40, motivo: 'contagem' })).status, 201);
    assert.strictEqual((await v1({ material_id: m, tipo: 'ENTRADA', quantidade: 2 })).status, 201);
    recusa(await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 40 }), OBRIGATORIO_V1);
    // Com motivo_id, quem julga e o motor (a regua da Etapa 66): o do tipo errado continua recusado.
    recusa(await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo_id: doacao.id }),
      `O motivo "${doacao.nome}" não serve para movimentação do tipo SAIDA`);
    await marcar([]);
  });

  await test('[RN-342.03] tipo marcado sem nenhum motivo ativo para ele -> 400 com a literal que manda cadastrar (B1722)', async () => {
    const { id: m } = await material();
    await marcar(['AJUSTE', 'DEVOLUCAO']);
    setUser({ ...ALMOXARIFE });
    const antes = await estado(m);
    recusa(await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 10, motivo: 'contagem' }), semMotivo('AJUSTE'));
    recusa(await v1({ material_id: m, tipo: 'DEVOLUCAO', quantidade: 1, motivo: 'volta' }), semMotivo('DEVOLUCAO'));
    // Desativado nao conta: um motivo so de DEVOLUCAO, desativado, mantem a literal de "sem motivo".
    const velho = await criarMotivo(uniq('Devolucao velha E342'), ['DEVOLUCAO']);
    setUser({ ...ADMIN });
    await request(app).delete(`/api/almoxarifado/motivos-movimentacao/${velho.id}`);
    setUser({ ...ALMOXARIFE });
    recusa(await v1({ material_id: m, tipo: 'DEVOLUCAO', quantidade: 1, motivo: 'volta' }), semMotivo('DEVOLUCAO'));
    assert.deepStrictEqual(await estado(m), antes);
    // Cadastrado um ativo, volta a literal comum.
    await criarMotivo(uniq('Acerto E342'), ['AJUSTE']);
    setUser({ ...ALMOXARIFE });
    recusa(await v1({ material_id: m, tipo: 'AJUSTE', quantidade: 10, motivo: 'contagem' }), exige('AJUSTE'));
    await marcar([]);
  });

  await test('[RN-342.05] o motor nao confere: servico direto com texto grava; o estorno pela rota passa com ENTRADA e SAIDA marcados', async () => {
    const { id: m } = await material();
    await marcar(['ENTRADA', 'SAIDA']);
    setUser({ ...ALMOXARIFE });
    const s = await v1({ material_id: m, tipo: 'SAIDA', quantidade: 3, motivo_id: consumo.id });
    assert.strictEqual(s.status, 201, JSON.stringify(s.body));
    const e = await v1({ material_id: m, tipo: 'ENTRADA', quantidade: 4, motivo_id: doacao.id });
    assert.strictEqual(e.status, 201, JSON.stringify(e.body));
    // Servico direto (o caminho da requisicao, do recebimento, do inventario): texto livre, sem motivo_id.
    const r = await stockService.registrarMovimentacao(db, ADMIN, { material_id: m, tipo: 'SAIDA', quantidade: 2, motivo: 'Requisicao X',
      justificativa: 'Requisicao X' });
    assert.ok(r && r.id, 'o motor tem de gravar sem motivo_id');
    assert.strictEqual((await ultimo(m)).motivo, 'Requisicao X');
    setUser({ ...ADMIN });
    for (const id of [s.body.id, e.body.id]) {
      const c = await request(app).post(`/api/almoxarifado/movimentacoes/${id}/cancelar`).send({ motivo: 'lancado errado' });
      assert.strictEqual(c.status, 200, `estorno ${id}: ${JSON.stringify(c.body)}`);
    }
    assert.strictEqual((await estado(m)).saldo, 48, '50 - 3 + 4 - 2 + 3 - 4');
    await marcar([]);
  });

  await test('[RN-342.07] PUT /configuracoes recusa a chave apontando a aba; a lista fica como estava', async () => {
    await marcar(['SAIDA']);
    setUser({ ...ADMIN });
    recusa(await request(app).put('/api/almoxarifado/configuracoes').send({ [CHAVE]: '["AJUSTE"]' }), PELA_ABA);
    const linha = await dbGet(db, 'SELECT valor FROM configuracoes_almoxarifado WHERE chave = ?', [CHAVE]);
    assert.deepStrictEqual(JSON.parse(linha.valor), ['SAIDA']);
    // Metade positiva: outra chave continua gravando pelo PUT generico.
    assert.strictEqual((await request(app).put('/api/almoxarifado/configuracoes').send({ prefixo_requisicao: 'REQ' })).status, 200);
    await marcar([]);
  });

  await test('[RN-342.06] valor corrompido no banco: GET diz [] e as portas falham ABERTO (texto livre passa)', async () => {
    await dbRun(db, 'UPDATE configuracoes_almoxarifado SET valor = ? WHERE chave = ?', ['{quebrado', CHAVE]);
    setUser({ ...ALMOXARIFE });
    const g = await request(app).get('/api/almoxarifado/motivos-movimentacao/obrigatorios');
    assert.strictEqual(g.status, 200);
    assert.deepStrictEqual(g.body, { tipos: [] });
    const { id: m } = await material();
    assert.strictEqual((await v1({ material_id: m, tipo: 'SAIDA', quantidade: 1, motivo: 'texto' })).status, 201);
    await marcar([]);
  });

  await close();
  console.log(`\n${passed} passou, ${failed} falhou\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
