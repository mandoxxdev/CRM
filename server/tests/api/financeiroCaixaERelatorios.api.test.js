/**
 * Financeiro 2 (Etapa 373; B1834 a B1837) — fluxo de caixa, bancos e o relatorio de contas, pela rota, com o portao do modulo REAL.
 * DEPENDE DO RELOGIO: o hoje e fixado em 14/12/2026 (23h30 de Brasilia; o dia UTC ja e 15), com guarda.
 * Spec: specs/modulo-financeiro/02-fluxo-de-caixa-e-bancos e 04-relatorios.
 * Executar: cd server && node tests/api/financeiroCaixaERelatorios.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); }
}
let terminou = false;
process.on('exit', (code) => { if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO'); process.exitCode = 1; } });

const COM = { id: 10, nome: 'Fin Teste', role: 'user', email: 'fin@t.com' };
const SEM = { id: 11, nome: 'Sem Modulo', role: 'user', email: 'sem@t.com' };
const original = diaLocal.hojeLocalISO;
const originalPeriodo = diaLocal.inicioDoPeriodoLocalISO;
const INSTANTE = new Date('2026-12-15T02:30:00Z');
const DATAS = 'created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP';
const conta = (tabela, pessoa, baixa) => `CREATE TABLE IF NOT EXISTS ${tabela} (id INTEGER PRIMARY KEY AUTOINCREMENT, descricao TEXT NOT NULL, ${pessoa} TEXT, valor REAL NOT NULL,
  data_vencimento DATE, ${baixa} DATE, status TEXT DEFAULT 'pendente', categoria TEXT, observacoes TEXT, ${DATAS})`;
const DDL = [
  conta('contas_pagar', 'fornecedor', 'data_pagamento'), conta('contas_receber', 'cliente', 'data_recebimento'),
  `CREATE TABLE IF NOT EXISTS bancos (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, banco TEXT, agencia TEXT, conta TEXT, saldo REAL DEFAULT 0, tipo TEXT, ${DATAS})`,
  `CREATE TABLE IF NOT EXISTS fluxo_caixa (id INTEGER PRIMARY KEY AUTOINCREMENT, data DATE NOT NULL, descricao TEXT NOT NULL, tipo TEXT NOT NULL, valor REAL NOT NULL, categoria TEXT, observacoes TEXT, ${DATAS})`,
  `CREATE TABLE IF NOT EXISTS logs_auditoria (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, usuario_nome TEXT, usuario_email TEXT, tipo TEXT NOT NULL,
    modulo TEXT, nome_modulo TEXT, acao TEXT, detalhes TEXT, ip_address TEXT, user_agent TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, nome TEXT, email TEXT)',
  "INSERT INTO usuarios VALUES (10, 'Fin Teste', 'fin@t.com')",
  'CREATE TABLE IF NOT EXISTS permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT, permissao INTEGER)',
  'CREATE TABLE IF NOT EXISTS grupos_permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, ativo INTEGER)',
  'CREATE TABLE IF NOT EXISTS usuarios_grupos (usuario_id INTEGER, grupo_id INTEGER)',
  "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'financeiro', 1), (11, 'compras', 1)",
];

(async () => {
  console.log('\n=== Financeiro 2: fluxo de caixa, bancos e relatorio ===\n');
  let banco = null;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, setUser, close } = await createTestApp({ user: { ...COM }, checkModulePermission: portoes.checkModulePermission });
  banco = db;
  for (const sql of DDL) await dbRun(db, sql); // eslint-disable-line no-await-in-loop
  diaLocal.hojeLocalISO = (agora) => original(agora || INSTANTE);
  diaLocal.inicioDoPeriodoLocalISO = (p, agora) => originalPeriodo(p, agora || INSTANTE);

  const ped = (m, url, corpo) => { const r = request(app)[m](`/api/financeiro${url}`); return corpo === undefined ? r : r.send(corpo); };
  const recusa = async (p, status, frase) => { const r = await p; assert.deepStrictEqual([r.status, r.body.error], [status, frase]); };
  const ultimoLog = () => dbGet(db, 'SELECT * FROM logs_auditoria ORDER BY id DESC LIMIT 1');
  const quantos = async (tabela) => (await dbGet(db, `SELECT COUNT(*) n FROM ${tabela}`)).n;
  const FLUXO = { data: '2026-12-10', descricao: 'VENDA DE SUCATA', tipo: 'entrada', valor: 350.5, categoria: 'OUTRAS', observacoes: '' };
  const BANCO = { nome: 'CONTA PRINCIPAL', banco: 'BANCO X', agencia: '0001', conta: '12345-6', saldo: -1250.75, tipo: 'CONTA CORRENTE' };
  const nova = async (url, corpo) => { const r = await ped('post', url, corpo); assert.strictEqual(r.status, 201, JSON.stringify(r.body)); return r.body; };

  try {
    await test('guarda: o hoje fixado e 14/12/2026', async () => { assert.strictEqual(diaLocal.hojeLocalISO(), '2026-12-14'); });

    await test('[RN-F2.06] fluxo: cria, aparece na lista, e o registro da alteracao diz quem e o que', async () => {
      const l = await nova('/fluxo-caixa', { ...FLUXO, descricao: '  VENDA DE SUCATA ' });
      assert.deepStrictEqual([l.data, l.descricao, l.tipo, l.valor, l.categoria, l.observacoes], ['2026-12-10', 'VENDA DE SUCATA', 'entrada', 350.5, 'OUTRAS', null]);
      assert.ok((await ped('get', '/fluxo-caixa?periodo=mes')).body.some((x) => x.id === l.id));
      const log = await ultimoLog();
      assert.deepStrictEqual([log.usuario_id, log.tipo, log.modulo, log.acao, log.detalhes],
        [10, 'alteracao', 'financeiro', 'criar_lancamento', `Lançamento do fluxo de caixa nº ${l.id} "VENDA DE SUCATA" criado: entrada de R$ 350,50 em 10/12/2026.`]);
    });

    await test('[RN-F2.06] fluxo: recusas na ordem do formulario, e nada e gravado', async () => {
      const antes = await quantos('fluxo_caixa');
      const post = (extra) => ped('post', '/fluxo-caixa', { ...FLUXO, ...extra });
      for (const data of [undefined, null, '']) await recusa(post({ data }), 400, 'Informe a data do lançamento.');
      for (const data of ['2026-02-30', '10/12/2026', '0026-12-10', 20261210, ['2026-12-10']]) await recusa(post({ data }), 400, 'Data do lançamento inválida.');
      for (const descricao of [undefined, '', '  ']) await recusa(post({ descricao }), 400, 'Informe a descrição do lançamento.');
      await recusa(post({ descricao: {} }), 400, 'A descrição tem um formato inválido.');
      for (const tipo of [undefined, '', 'Entrada', 'transferencia', ['entrada']]) await recusa(post({ tipo }), 400, 'Escolha o tipo: entrada ou saída.');
      for (const valor of [undefined, null, '', 0, -5, 'abc', '1.500,00', true, [5]]) await recusa(post({ valor }), 400, 'Informe um valor maior que zero.');
      await recusa(post({ valor: 10.005 }), 400, 'Informe o valor com no máximo duas casas depois da vírgula.');
      await recusa(post({ valor: 1e12 }), 400, 'O valor máximo de um lançamento é R$ 999.999.999,99.');
      await recusa(ped('post', '/fluxo-caixa'), 400, 'Informe a data do lançamento.');
      assert.strictEqual(await quantos('fluxo_caixa'), antes);
    });

    await test('[RN-F2.07] banco: saldo negativo e zero valem; vazio, texto e casas demais recusados', async () => {
      const b = await nova('/bancos', BANCO);
      assert.deepStrictEqual([b.nome, b.banco, b.agencia, b.conta, b.saldo, b.tipo], ['CONTA PRINCIPAL', 'BANCO X', '0001', '12345-6', -1250.75, 'CONTA CORRENTE']);
      assert.strictEqual((await ultimoLog()).detalhes, `Conta bancária nº ${b.id} "CONTA PRINCIPAL" criada: saldo -R$ 1.250,75.`);
      const zero = await nova('/bancos', { nome: 'COFRE', saldo: 0 });
      assert.deepStrictEqual([zero.saldo, zero.banco, zero.tipo], [0, null, null]);
      const antes = await quantos('bancos');
      await recusa(ped('post', '/bancos', { ...BANCO, nome: ' ' }), 400, 'Informe o nome da conta bancária.');
      for (const saldo of [undefined, null, '', 'abc', '1.500,00', true]) await recusa(ped('post', '/bancos', { ...BANCO, saldo }), 400, 'Informe o saldo (0,00 se a conta estiver zerada).');
      await recusa(ped('post', '/bancos', { ...BANCO, saldo: -10.005 }), 400, 'Informe o valor com no máximo duas casas depois da vírgula.');
      await recusa(ped('post', '/bancos', { ...BANCO, saldo: -1e12 }), 400, 'O saldo máximo de uma conta bancária é R$ 999.999.999,99.');
      await recusa(ped('post', '/bancos', { ...BANCO, agencia: '1'.repeat(31) }), 400, 'A agência pode ter no máximo 30 caracteres.');
      assert.strictEqual(await quantos('bancos'), antes);
      assert.strictEqual((await ped('get', '/dashboard')).body.saldoBancario, -1250.75, 'o painel soma o saldo negativo');
    });

    for (const [rota, tabela, base, campo, valorNovo, frases] of [
      ['/fluxo-caixa', 'fluxo_caixa', FLUXO, 'valor', 99.9, ['Lançamento não encontrado. Atualize a lista.', 'Este lançamento foi alterado enquanto estava aberto aqui. Atualize a lista e tente de novo.', 'valor de R$ 350,50 para R$ 99,90', 'editar_lancamento']],
      ['/bancos', 'bancos', BANCO, 'saldo', -99.9, ['Conta bancária não encontrada. Atualize a lista.', 'Esta conta bancária foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.', 'saldo de -R$ 1.250,75 para -R$ 99,90', 'editar_banco']],
    ]) {
      await test(`[RN-F2.08] ${rota}: edita so o que mudou; a versao velha e o id inexistente recusados; sem mudanca, sem registro`, async () => {
        const x = await nova(rota, base);
        const aberta = (await ped('get', `${rota}/${x.id}`)).body;
        const r = await ped('put', `${rota}/${x.id}`, { [campo]: valorNovo, updated_at: aberta.updated_at });
        assert.deepStrictEqual([r.status, r.body[campo]], [200, valorNovo]);
        const log = await ultimoLog();
        assert.strictEqual(log.acao, frases[3]);
        assert.ok(log.detalhes.endsWith(`: ${frases[2]}.`), log.detalhes);
        assert.deepStrictEqual({ ...r.body, [campo]: 0, updated_at: 0 }, { ...x, [campo]: 0, updated_at: 0 }, 'o resto ficou como estava');
        await recusa(ped('put', `${rota}/${x.id}`, { [campo]: 1, updated_at: aberta.updated_at }), 409, frases[1]);
        const logs = await quantos('logs_auditoria');
        assert.strictEqual((await ped('put', `${rota}/${x.id}`, r.body)).status, 200);
        assert.strictEqual(await quantos('logs_auditoria'), logs, 'salvar sem mudar nada nao registra');
        for (const id of ['999999', 'abc', `${x.id}abc`]) {
          await recusa(ped('get', `${rota}/${id}`), 404, frases[0]);
          await recusa(ped('put', `${rota}/${id}`, { [campo]: 1 }), 404, frases[0]);
        }
      });

      await test(`[RN-F2.08] ${rota}: duas edicoes ao mesmo tempo — uma grava, a outra e recusada`, async () => {
        const x = await nova(rota, base);
        const rs = await Promise.all([10, 20].map((v) => ped('put', `${rota}/${x.id}`, { [campo]: v, updated_at: x.updated_at })));
        assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 409]);
        assert.strictEqual((await dbGet(db, `SELECT ${campo} v FROM ${tabela} WHERE id = ?`, [x.id])).v, rs.find((r) => r.status === 200).body[campo]);
      });

      await test(`[RN-F2.08] ${rota}: excluir registra o que havia; dois cliques, um registro`, async () => {
        const x = await nova(rota, base);
        const logs = await quantos('logs_auditoria');
        const rs = await Promise.all([1, 2].map(() => ped('delete', `${rota}/${x.id}`)));
        assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 404]);
        assert.strictEqual(await quantos('logs_auditoria'), logs + 1);
        assert.match((await ultimoLog()).detalhes, rota === '/bancos' ? /"CONTA PRINCIPAL" excluída: saldo -R\$ 1\.250,75\.$/ : /"VENDA DE SUCATA" excluído: entrada de R\$ 350,50 em 10\/12\/2026\.$/);
      });
    }

    await test('fluxo: o periodo e a ordem de antes, e as categorias para sugerir', async () => {
      await dbRun(db, 'DELETE FROM fluxo_caixa');
      for (const data of ['2026-11-30', '2026-12-01', '2026-12-31']) await nova('/fluxo-caixa', { ...FLUXO, data });
      assert.deepStrictEqual((await ped('get', '/fluxo-caixa?periodo=mes')).body.map((x) => x.data), ['2026-12-31', '2026-12-01']);
      assert.strictEqual((await ped('get', '/fluxo-caixa?periodo=todos')).body.length, 3);
      await nova('/contas-pagar', { descricao: 'X', valor: 1, data_vencimento: '2026-12-10', categoria: 'Outras' });
      await nova('/contas-pagar', { descricao: 'X', valor: 1, data_vencimento: '2026-12-10', categoria: 'ALUGUEL' });
      assert.deepStrictEqual((await ped('get', '/fluxo-caixa/sugestoes')).body.categorias.map((c) => c.toUpperCase()), ['ALUGUEL', 'OUTRAS']);
    });

    for (const c of [
      { rota: '/contas-pagar', tabela: 'contas_pagar', pessoa: 'fornecedor', quitado: 'pago', ja: 'Já pagas' },
      { rota: '/contas-receber', tabela: 'contas_receber', pessoa: 'cliente', quitado: 'recebido', ja: 'Já recebidas' },
    ]) {
      const rel = async (q = '') => { const r = await ped('get', `/relatorios${c.rota}${q}`); assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r.body; };
      const nomes = (r) => r.grupos.map((g) => [g.nome, g.quantidade, g.total]);

      await test(`[RN-F2.09] relatorio${c.rota}: por vencimento, cada faixa com as suas pontas; os totais em centavos exatos`, async () => {
        await dbRun(db, `DELETE FROM ${c.tabela}`);
        const contas = [ // [descricao, pessoa, valor, vencimento, status, categoria]; hoje = 14/12
          ['ONTEM', 'Aço SA', 0.1, '2026-12-13', 'pendente', 'MATERIAL'], ['HOJE', 'AÇO SA', 0.2, '2026-12-14', 'pendente', 'Material'],
          ['D7', 'LUZ', 1, '2026-12-21', 'pendente', 'FIXAS'], ['D8', 'LUZ', 2, '2026-12-22', '', 'FIXAS'], ['D30', 'LUZ', 4, '2027-01-13', null, null],
          ['D31', '', 8, '2027-01-14', 'pendente', ''], ['D60', null, 16, '2027-02-12', 'pendente', 'FIXAS'], ['D61', 'LUZ', 32, '2027-02-13', 'pendente', 'FIXAS'],
          ['SEM', 'LUZ', 64, null, 'pendente', 'FIXAS'], ['PARCIAL', 'LUZ', 128, '2026-12-01', 'parcial', 'FIXAS'],
          ['QUITADA', 'LUZ', 256, '2026-12-01', c.quitado, 'FIXAS'], ['CANCELADA', 'LUZ', 512, '2026-12-01', 'cancelado', 'FIXAS'],
        ];
        for (const x of contas) await dbRun(db, `INSERT INTO ${c.tabela} (descricao, ${c.pessoa}, valor, data_vencimento, status, categoria) VALUES (?,?,?,?,?,?)`, x);
        const r = await rel('?agrupar=vencimento');
        assert.deepStrictEqual(nomes(r), [['Vencidas', 2, 128.1], ['Vencem em até 7 dias', 2, 1.2], ['Vencem de 8 a 30 dias', 2, 6], ['Vencem de 31 a 60 dias', 2, 24], ['Vencem depois de 60 dias', 1, 32], ['Sem data de vencimento', 1, 64]]);
        // Etapa 378 (B1898): mais pago, valor_pago e falta; sem pagamento lancado, falta = o valor
        assert.deepStrictEqual(r.totais, { quantidade: 10, total: 255.3, vencidas: 128.1, a_vencer: 127.2, baixadas: 0, canceladas: 0, pago: 0, valor_pago: 0, falta: 255.3 });
        assert.deepStrictEqual(r.grupos[0].contas.map((x) => x.descricao), ['PARCIAL', 'ONTEM'], 'dentro do grupo, a mais antiga primeiro');
        assert.deepStrictEqual(nomes(await rel('?agrupar=vencimento&situacao=todas')).slice(-1), [[c.ja, 1, 256]]);
        assert.deepStrictEqual(nomes(await rel('?agrupar=vencimento&situacao=canceladas')), [['Canceladas', 1, 512]]);
      });

      await test(`[RN-F2.10] relatorio${c.rota}: por pessoa e por categoria — maiuscula e minuscula juntas, maior total primeiro, sem nome no fim`, async () => {
        const pessoas = nomes(await rel());
        assert.deepStrictEqual(pessoas.map(([n, q, t]) => [n.toUpperCase(), q, t]), [['LUZ', 6, 231], ['AÇO SA', 2, 0.3], [`SEM ${c.pessoa.toUpperCase()}`, 2, 24]]);
        assert.deepStrictEqual(nomes(await rel('?agrupar=categoria')).map(([n, q, t]) => [n.toUpperCase(), q, t]), [['FIXAS', 6, 243], ['MATERIAL', 2, 0.3], ['SEM CATEGORIA', 2, 12]]);
      });

      await test(`[RN-F2.11] relatorio${c.rota}: situacao e periodo (as duas pontas entram); recusa o que nao entende`, async () => {
        const total = async (q) => (await rel(q)).totais.total;
        assert.deepStrictEqual([await total('?situacao=vencidas'), await total('?situacao=a_vencer'), await total('?situacao=baixadas'), await total('?situacao=canceladas'), await total('?situacao=todas')],
          [128.1, 127.2, 256, 512, 511.3]);
        assert.strictEqual(await total('?de=2026-12-14&ate=2026-12-21'), 1.2);
        assert.strictEqual(await total('?de=2027-02-13'), 32);
        assert.strictEqual(await total('?ate=2026-12-13'), 128.1, 'a conta sem vencimento fica fora quando ha periodo');
        assert.deepStrictEqual((await rel('?de=2030-01-01')).grupos, []);
        const url = `/relatorios${c.rota}`;
        await recusa(ped('get', `${url}?situacao=x`), 400, 'Situação inválida.');
        await recusa(ped('get', `${url}?agrupar=constructor`), 400, 'Agrupamento inválido.');
        await recusa(ped('get', `${url}?de=2026-02-30`), 400, 'Data inicial inválida.');
        await recusa(ped('get', `${url}?ate=0026-01-01`), 400, 'Data final inválida.');
        await recusa(ped('get', `${url}?de=2026-12-15&ate=2026-12-14`), 400, 'A data inicial não pode ser depois da final.');
        await recusa(ped('get', `${url}?de=2026-12-15&de=2026-12-16`), 400, 'Data inicial inválida.');
      });
    }

    await test('portao: sem o modulo Financeiro, nenhuma das rotas novas responde nem grava', async () => {
      const antes = [await quantos('fluxo_caixa'), await quantos('bancos')];
      setUser({ ...SEM });
      try {
        for (const [m, url] of [['get', '/fluxo-caixa'], ['get', '/fluxo-caixa/sugestoes'], ['get', '/fluxo-caixa/1'], ['post', '/fluxo-caixa'], ['put', '/fluxo-caixa/1'], ['delete', '/fluxo-caixa/1'],
          ['get', '/bancos'], ['get', '/bancos/1'], ['post', '/bancos'], ['put', '/bancos/1'], ['delete', '/bancos/1'], ['get', '/relatorios/contas-pagar'], ['get', '/relatorios/contas-receber']]) {
          assert.strictEqual((await ped(m, url, m === 'get' ? undefined : { ...FLUXO, ...BANCO })).status, 403, `${m} ${url}`);
        }
      } finally { setUser({ ...COM }); }
      assert.deepStrictEqual([await quantos('fluxo_caixa'), await quantos('bancos')], antes);
    });

    await test('[RN-F2.08] a baixa de uma conta nao lanca no fluxo de caixa nem mexe no saldo do banco (B1834)', async () => {
      const foto = async () => [await dbAll(db, 'SELECT * FROM fluxo_caixa'), await dbAll(db, 'SELECT * FROM bancos')];
      const antes = await foto();
      const c = await nova('/contas-pagar', { descricao: 'LUZ', valor: 10, data_vencimento: '2026-12-10' });
      assert.strictEqual((await ped('post', `/contas-pagar/${c.id}/baixa`, { data: '2026-12-14' })).status, 200);
      assert.deepStrictEqual(await foto(), antes);
    });

    // Etapa 384 (RN-384.05): a falha das listas sai com a frase simples; o texto do banco fica so no log do servidor (era err.message)
    await test('[RN-384.05] as listas de contas, do fluxo de caixa e dos bancos: a falha do banco sai com a frase simples', async () => {
      const FALHA = 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.';
      const erro = console.error; console.error = () => {};
      try {
        for (const [tabela, url] of [['contas_pagar', '/contas-pagar'], ['contas_receber', '/contas-receber'], ['fluxo_caixa', '/fluxo-caixa'], ['bancos', '/bancos']]) {
          assert.strictEqual((await ped('get', url)).status, 200, `${url} antes de quebrar`);
          await dbRun(db, `ALTER TABLE ${tabela} RENAME TO ${tabela}_fora`);
          try {
            const r = await ped('get', url);
            assert.deepStrictEqual([r.status, r.body], [500, { error: FALHA }], url);
          } finally { await dbRun(db, `ALTER TABLE ${tabela}_fora RENAME TO ${tabela}`); }
        }
      } finally { console.error = erro; }
    });
  } finally { diaLocal.hojeLocalISO = original; diaLocal.inicioDoPeriodoLocalISO = originalPeriodo; await close(); }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
