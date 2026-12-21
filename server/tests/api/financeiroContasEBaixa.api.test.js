/**
 * Financeiro 1 (Etapa 372; B1825 a B1831) — criar, editar, dar baixa, desfazer e excluir contas a pagar e a receber, e o painel.
 *
 * Tudo pela rota, com o portao do modulo REAL (services/portaoDeModulo.js). As tabelas do nucleo sao criadas com a DDL de producao (index.js).
 * DEPENDE DO RELOGIO: o hoje e fixado em 14/12/2026 (23h30 de Brasilia; o dia UTC ja e 15) trocando `diaLocal.hojeLocalISO`, com guarda.
 *
 * Spec: specs/modulo-financeiro/01-contas-e-baixa/README.md (RN-F1.xx)
 * Executar: cd server && node tests/api/financeiroContasEBaixa.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun, dbGet, dbAll } = require('../../services/almoxarifado/db');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`);
  }
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const COM = { id: 10, nome: 'Fin Teste', role: 'user', email: 'fin@t.com' };
const SEM = { id: 11, nome: 'Sem Modulo', role: 'user', email: 'sem@t.com' };
const INSTANTE = new Date('2026-12-15T02:30:00Z');
const original = diaLocal.hojeLocalISO;

const conta = (tabela, pessoa, dataBaixa) => `CREATE TABLE IF NOT EXISTS ${tabela} (
  id INTEGER PRIMARY KEY AUTOINCREMENT, descricao TEXT NOT NULL, ${pessoa} TEXT, valor REAL NOT NULL, data_vencimento DATE, ${dataBaixa} DATE,
  status TEXT DEFAULT 'pendente', categoria TEXT, observacoes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`;
const DDL = [
  conta('contas_pagar', 'fornecedor', 'data_pagamento'), conta('contas_receber', 'cliente', 'data_recebimento'),
  `CREATE TABLE IF NOT EXISTS bancos (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, banco TEXT, agencia TEXT, conta TEXT, saldo REAL DEFAULT 0, tipo TEXT)`,
  `CREATE TABLE IF NOT EXISTS fluxo_caixa (id INTEGER PRIMARY KEY AUTOINCREMENT, data DATE NOT NULL, descricao TEXT NOT NULL, tipo TEXT NOT NULL, valor REAL NOT NULL, categoria TEXT)`,
  `CREATE TABLE IF NOT EXISTS logs_auditoria (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, usuario_nome TEXT, usuario_email TEXT, tipo TEXT NOT NULL,
    modulo TEXT, nome_modulo TEXT, acao TEXT, detalhes TEXT, ip_address TEXT, user_agent TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
  'CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY, nome TEXT, email TEXT)',
  "INSERT INTO usuarios VALUES (10, 'Fin Teste', 'fin@t.com')",
  'CREATE TABLE IF NOT EXISTS permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, grupo_id INTEGER, modulo TEXT, permissao INTEGER)',
  'CREATE TABLE IF NOT EXISTS grupos_permissoes (id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT, ativo INTEGER)',
  'CREATE TABLE IF NOT EXISTS usuarios_grupos (usuario_id INTEGER, grupo_id INTEGER)',
];

const CASOS = [
  { rota: 'contas-pagar', tabela: 'contas_pagar', pessoa: 'fornecedor', dataBaixa: 'data_pagamento', quitado: 'pago', feita: 'paga', data: 'data do pagamento', noPainel: 'despesasMensal', emAberto: 'contasPagar', grafico: 'despesa' },
  { rota: 'contas-receber', tabela: 'contas_receber', pessoa: 'cliente', dataBaixa: 'data_recebimento', quitado: 'recebido', feita: 'recebida', data: 'data do recebimento', noPainel: 'receitaMensal', emAberto: 'contasReceber', grafico: 'receita' },
];

(async () => {
  console.log('\n=== Financeiro 1: contas e baixa ===\n');
  let banco = null;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, setUser, close } = await createTestApp({ user: { ...COM }, checkModulePermission: portoes.checkModulePermission });
  banco = db;
  for (const sql of DDL) await dbRun(db, sql); // eslint-disable-line no-await-in-loop
  await dbRun(db, "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'financeiro', 1), (11, 'compras', 1)");
  diaLocal.hojeLocalISO = (agora) => original(agora || INSTANTE);

  const ped = (m, url, corpo) => { const r = request(app)[m](`/api/financeiro${url}`); return corpo === undefined ? r : r.send(corpo); };
  const recusa = async (p, status, frase) => {
    const r = await p;
    assert.deepStrictEqual([r.status, r.body.error], [status, frase]);
  };
  const painel = async (mes, ano = 2026) => (await ped('get', `/dashboard?mes=${mes}&ano=${ano}`)).body;

  try {
    await test('guarda: o hoje fixado e 14/12/2026', async () => { assert.strictEqual(diaLocal.hojeLocalISO(), '2026-12-14'); });

    for (const c of CASOS) {
      const url = `/${c.rota}`;
      const valida = (extra = {}) => ({ descricao: `ALUGUEL ${c.rota}`, [c.pessoa]: 'FULANO SA', valor: 1500.55, data_vencimento: '2026-12-10', categoria: 'FIXAS', observacoes: 'obs', ...extra });
      const nova = async (extra) => { const r = await ped('post', url, valida(extra)); assert.strictEqual(r.status, 201, JSON.stringify(r.body)); return r.body; };
      const linha = (id) => dbGet(db, `SELECT * FROM ${c.tabela} WHERE id = ?`, [id]);

      await test(`[RN-F1.01] ${c.rota}: cria pendente (o status do corpo nao vale), com a situacao calculada e o registro da alteracao`, async () => {
        const r = await nova({ descricao: '  ALUGUEL  ', status: c.quitado, [c.dataBaixa]: '2026-12-01' });
        assert.strictEqual(r.situacao, 'vencido');
        const l = await linha(r.id);
        assert.deepStrictEqual([l.descricao, l[c.pessoa], l.valor, l.data_vencimento, l.status, l[c.dataBaixa], l.categoria, l.observacoes],
          ['ALUGUEL', 'FULANO SA', 1500.55, '2026-12-10', 'pendente', null, 'FIXAS', 'obs']);
        const log = await dbGet(db, 'SELECT * FROM logs_auditoria ORDER BY id DESC LIMIT 1');
        assert.deepStrictEqual([log.usuario_id, log.usuario_nome, log.tipo, log.modulo, log.nome_modulo, log.acao], [10, 'Fin Teste', 'alteracao', 'financeiro', 'Financeiro', 'criar_conta']);
        assert.match(log.detalhes, /"ALUGUEL" criada: R\$ 1\.500,55, vencimento 10\/12\/2026\./);
      });

      await test(`[RN-F1.02] ${c.rota}: recusa sem descricao, valor e vencimento validos — e nada e gravado`, async () => {
        const antes = (await dbGet(db, `SELECT COUNT(*) n FROM ${c.tabela}`)).n;
        for (const d of [undefined, null, '', '   ']) await recusa(ped('post', url, valida({ descricao: d })), 400, 'Informe a descrição da conta.');
        await recusa(ped('post', url, valida({ descricao: { a: 1 } })), 400, 'A descrição tem um formato inválido.');
        await recusa(ped('post', url, valida({ descricao: 'X'.repeat(256) })), 400, 'A descrição pode ter no máximo 255 caracteres.');
        for (const v of [undefined, null, '', 0, -5, 'abc', '1.500,00', '1,5', true, [5], {}, 0.001]) {
          const r = await ped('post', url, valida({ valor: v }));
          assert.strictEqual(r.status, 400, `valor ${JSON.stringify(v)}`);
          assert.strictEqual(r.body.error, v === 0.001 ? 'Informe o valor com no máximo duas casas depois da vírgula.' : 'Informe um valor maior que zero.', `valor ${JSON.stringify(v)}`);
        }
        await recusa(ped('post', url, valida({ valor: 10.005 })), 400, 'Informe o valor com no máximo duas casas depois da vírgula.');
        await recusa(ped('post', url, valida({ valor: 1e12 })), 400, 'O valor máximo de uma conta é R$ 999.999.999,99.');
        for (const d of [undefined, null, '']) await recusa(ped('post', url, valida({ data_vencimento: d })), 400, 'Informe a data de vencimento.');
        for (const d of ['2026-02-30', '30/12/2026', '0026-12-21', '2026-12-10 10:00:00', 20261210, ['2026-12-10']]) {
          await recusa(ped('post', url, valida({ data_vencimento: d })), 400, 'Data de vencimento inválida.');
        }
        await recusa(ped('post', url, undefined), 400, 'Informe a descrição da conta.');
        assert.strictEqual((await dbGet(db, `SELECT COUNT(*) n FROM ${c.tabela}`)).n, antes);
      });

      await test(`[RN-F1.03] ${c.rota}: edita os campos; o ausente fica; o vazio limpa; sem mudanca nada grava nem registra`, async () => {
        const { id } = await nova({ valor: 0.1 });
        const r = await ped('put', `${url}/${id}`, { descricao: 'NOVA', valor: '250.5', data_vencimento: '2027-01-05', categoria: '' });
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        const l = await linha(id);
        assert.deepStrictEqual([l.descricao, l[c.pessoa], l.valor, l.data_vencimento, l.categoria, l.observacoes], ['NOVA', 'FULANO SA', 250.5, '2027-01-05', null, 'obs']);
        const log = await dbGet(db, 'SELECT * FROM logs_auditoria ORDER BY id DESC LIMIT 1');
        assert.match(log.detalhes, /descrição de "ALUGUEL [^"]+" para "NOVA"; categoria de "FIXAS" para vazio; valor de R\$ 0,10 para R\$ 250,50; vencimento de 10\/12\/2026 para 05\/01\/2027\./);
        const igual = await ped('put', `${url}/${id}`, { ...r.body });
        assert.strictEqual(igual.status, 200, JSON.stringify(igual.body));
        assert.strictEqual((await linha(id)).updated_at, l.updated_at);
        assert.strictEqual((await dbGet(db, 'SELECT MAX(id) m FROM logs_auditoria')).m, log.id);
        await recusa(ped('put', `${url}/${id}`, { descricao: ' ' }), 400, 'Informe a descrição da conta.');
        await recusa(ped('put', `${url}/${id}`, { valor: 0 }), 400, 'Informe um valor maior que zero.');
        await recusa(ped('put', `${url}/${id}`, { data_vencimento: '' }), 400, 'Informe a data de vencimento.');
      });

      await test(`[RN-F1.04] ${c.rota}: duas abas — a que abriu antes da mudanca da outra e recusada, na edicao e na baixa`, async () => {
        const aberta = await nova();
        assert.strictEqual((await ped('put', `${url}/${aberta.id}`, { valor: 99, updated_at: aberta.updated_at })).status, 200);
        const frase = 'Esta conta foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';
        await recusa(ped('put', `${url}/${aberta.id}`, { valor: 77, updated_at: aberta.updated_at }), 409, frase);
        await recusa(ped('post', `${url}/${aberta.id}/baixa`, { data: '2026-12-14', updated_at: aberta.updated_at }), 409, frase);
        assert.deepStrictEqual([(await linha(aberta.id)).valor, (await linha(aberta.id)).status], [99, 'pendente']);
      });

      await test(`[RN-F1.05] ${c.rota}: a baixa grava status e data; dois cliques ao mesmo tempo: um vale, o outro recebe a recusa`, async () => {
        const { id } = await nova();
        const rs = await Promise.all([1, 2, 3].map(() => ped('post', `${url}/${id}/baixa`, { data: '2026-12-13' })));
        assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 409, 409]);
        assert.ok(rs.filter((r) => r.status === 409).every((r) => r.body.error === `Esta conta já está ${c.feita}.`), JSON.stringify(rs.map((r) => r.body.error)));
        const l = await linha(id);
        assert.deepStrictEqual([l.status, l[c.dataBaixa], l.valor], [c.quitado, '2026-12-13', 1500.55]);
        const logs = await dbAll(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'dar_baixa' AND detalhes LIKE ?", [`% nº ${id} %`]);
        assert.strictEqual(logs.filter((x) => x.detalhes.includes(c.feita)).length, 1);
      });

      await test(`[RN-F1.05] ${c.rota}: o estado e conferido no proprio UPDATE/DELETE — a baixa que entra entre a leitura e a gravacao vence`, async () => {
        const gestos = [
          ['baixa', (id) => ped('post', `${url}/${id}/baixa`, { data: '2026-12-13' }), `Esta conta já está ${c.feita}.`],
          ['editar', (id) => ped('put', `${url}/${id}`, { valor: 9 }), `Esta conta já está ${c.feita}. Desfaça a baixa para mudar o valor ou o vencimento.`],
          ['excluir', (id) => ped('delete', `${url}/${id}`), `Esta conta já está ${c.feita}. Desfaça a baixa antes de excluir.`],
        ];
        const run = db.run;
        for (const [nome, gesto, frase] of gestos) {
          const { id } = await nova();
          let armado = true;
          db.run = function gancho(sql, ...resto) { // a outra aba grava depois da leitura deste pedido
            if (armado && (/^(UPDATE|DELETE FROM) contas_/.test(sql) || /^INSERT INTO financeiro_pagamentos/.test(sql))) { // Etapa 378: a baixa grava o pagamento
              armado = false;
              run.call(db, `UPDATE ${c.tabela} SET status = ?, ${c.dataBaixa} = '2026-12-01' WHERE id = ?`, [c.quitado, id]);
            }
            return run.call(db, sql, ...resto);
          };
          try { await recusa(gesto(id), 409, frase); } finally { db.run = run; }
          assert.strictEqual(armado, false, `o gancho disparou (${nome})`);
          const l = await linha(id);
          assert.deepStrictEqual([l[c.dataBaixa], l.valor], ['2026-12-01', 1500.55], nome);
        }
      });

      await test(`[RN-F1.06] ${c.rota}: a data da baixa — obrigatoria, de verdade e nao futura (hoje pelo dia de Brasilia)`, async () => {
        const { id } = await nova();
        const Data = c.data[0].toUpperCase() + c.data.slice(1);
        await recusa(ped('post', `${url}/${id}/baixa`, {}), 400, `Informe a ${c.data}.`);
        await recusa(ped('post', `${url}/${id}/baixa`, { data: '2026-11-31' }), 400, `${Data} inválida.`);
        await recusa(ped('post', `${url}/${id}/baixa`, { data: '2026-12-15' }), 400, `A ${c.data} não pode ser futura.`);
        assert.strictEqual((await linha(id)).status, 'pendente');
        assert.strictEqual((await ped('post', `${url}/${id}/baixa`, { data: '2026-12-14' })).status, 200);
      });

      await test(`[RN-F1.07] ${c.rota}: com baixa, valor e vencimento nao mudam (o resto muda) e a conta nao e excluida; desfeita, volta a poder`, async () => {
        const { id } = await nova();
        await ped('post', `${url}/${id}/baixa`, { data: '2026-12-13' });
        const frase = `Esta conta já está ${c.feita}. Desfaça a baixa para mudar o valor ou o vencimento.`;
        await recusa(ped('put', `${url}/${id}`, { valor: 1 }), 409, frase);
        await recusa(ped('put', `${url}/${id}`, { data_vencimento: '2026-12-11' }), 409, frase);
        const ok = await ped('put', `${url}/${id}`, { descricao: 'COM RECIBO', valor: 1500.55, data_vencimento: '2026-12-10' });
        assert.deepStrictEqual([ok.status, ok.body.descricao, ok.body.status], [200, 'COM RECIBO', c.quitado]);
        await recusa(ped('delete', `${url}/${id}`), 409, `Esta conta já está ${c.feita}. Desfaça a baixa antes de excluir.`);
        const d = await ped('post', `${url}/${id}/desfazer-baixa`, {});
        assert.deepStrictEqual([d.status, d.body.status, d.body.situacao, d.body[c.dataBaixa]], [200, 'pendente', 'vencido', null]);
        const log = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'desfazer_baixa' ORDER BY id DESC LIMIT 1");
        assert.match(log.detalhes, new RegExp(`estava ${c.feita} em 13/12/2026: R\\$ 1\\.500,55`));
        await recusa(ped('post', `${url}/${id}/desfazer-baixa`, {}), 409, `Esta conta não está ${c.feita}. Atualize a lista.`);
        assert.strictEqual((await ped('put', `${url}/${id}`, { valor: 1 })).status, 200);
        assert.strictEqual((await ped('delete', `${url}/${id}`)).status, 200);
        assert.strictEqual(await linha(id), undefined);
      });

      await test(`${c.rota}: cancelada nao recebe baixa; parcial e status vazio recebem`, async () => {
        const pelo = async (status) => (await dbRun(db, `INSERT INTO ${c.tabela} (descricao, valor, status) VALUES ('ANTIGA', 5, ?)`, [status])).lastID;
        await recusa(ped('post', `${url}/${await pelo('cancelado')}/baixa`, { data: '2026-12-13' }), 409, 'Esta conta está cancelada e não pode receber baixa.');
        for (const s of ['parcial', '', null]) assert.strictEqual((await ped('post', `${url}/${await pelo(s)}/baixa`, { data: '2026-12-13' })).status, 200, `status ${s}`);
      });

      await test(`${c.rota}: conta inexistente ou id torto — 404 em todas, sem tocar em outra`, async () => {
        const { id } = await nova();
        const nada = 'Conta não encontrada. Atualize a lista.';
        for (const x of ['999999', `${id}abc`, '0', '-1', '1e3']) {
          await recusa(ped('get', `${url}/${x}`), 404, nada);
          await recusa(ped('put', `${url}/${x}`, { descricao: 'Z' }), 404, nada);
          await recusa(ped('post', `${url}/${x}/baixa`, { data: '2026-12-13' }), 404, nada);
          await recusa(ped('post', `${url}/${x}/desfazer-baixa`, {}), 404, nada);
          await recusa(ped('delete', `${url}/${x}`), 404, nada);
        }
        assert.strictEqual((await linha(id)).status, 'pendente');
      });

      await test(`[RN-F1.09] ${c.rota}: as sugestoes trazem so nomes (cadastro ativo + ja usados, sem repetir por caixa) e categorias`, async () => {
        const cad = c.pessoa === 'fornecedor' ? 'fornecedores' : 'clientes';
        await dbRun(db, `INSERT INTO ${cad} (razao_social, status) VALUES ('ZEBRA LTDA', 'ativo'), ('fulano sa', 'ativo'), ('SUMIDO SA', 'inativo')`);
        const r = await ped('get', `${url}/sugestoes`);
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.deepStrictEqual(Object.keys(r.body), ['nomes', 'categorias']);
        assert.ok(r.body.nomes.every((n) => typeof n === 'string'));
        assert.deepStrictEqual([r.body.nomes.includes('ZEBRA LTDA'), r.body.nomes.includes('SUMIDO SA'), r.body.nomes.filter((n) => /fulano sa/i.test(n)).length], [true, false, 1]);
        assert.deepStrictEqual(r.body.categorias, ['FIXAS']);
      });

      await test(`[RN-F1.10] ${c.rota}: sem o modulo Financeiro, 403 em todas as portas (com o modulo, a mesma chamada passa)`, async () => {
        const { id } = await nova();
        const portas = () => [ped('get', url), ped('get', `${url}/sugestoes`), ped('get', `${url}/${id}`), ped('post', url, valida()), ped('put', `${url}/${id}`, { descricao: 'Z' }),
          ped('post', `${url}/${id}/baixa`, { data: '2026-12-13' }), ped('post', `${url}/${id}/desfazer-baixa`, {}), ped('delete', `${url}/${id}`), ped('get', '/dashboard'), ped('delete', '/bancos/1')];
        const n = (await dbGet(db, `SELECT COUNT(*) n FROM ${c.tabela}`)).n;
        setUser({ ...SEM });
        try {
          for (const p of portas()) await recusa(p, 403, 'Acesso negado ao módulo');
          setUser(null);
          for (const p of portas()) assert.strictEqual((await p).status, 401);
        } finally { setUser({ ...COM }); }
        assert.strictEqual((await dbGet(db, `SELECT COUNT(*) n FROM ${c.tabela}`)).n, n);
        assert.strictEqual((await linha(id)).status, 'pendente');
        assert.strictEqual((await ped('get', `${url}/${id}`)).status, 200);
      });

      await test(`[integracao] ${c.rota}: criar -> vencida -> baixa -> o painel soma no mes da baixa, uma vez -> desfazer -> volta`, async () => {
        await dbRun(db, `DELETE FROM ${c.tabela}`);
        const zero = await painel(12);
        assert.deepStrictEqual([zero[c.noPainel], zero[c.emAberto].count], [0, 0]);
        const { id, situacao } = await nova({ valor: 100.1, data_vencimento: '2026-11-20' });
        await nova({ valor: 200.2, data_vencimento: '2026-12-20' });
        assert.strictEqual(situacao, 'vencido');
        const aberta = await painel(12);
        assert.deepStrictEqual(aberta[c.emAberto], { total: 300.3, count: 2, vencidas: 1 });
        assert.strictEqual(aberta[c.noPainel], 0);

        assert.strictEqual((await ped('post', `${url}/${id}/baixa`, { data: '2026-12-02' })).status, 200);
        const [nov, dez, jan] = [await painel(11), await painel(12), await painel(1, 2027)];
        assert.deepStrictEqual([nov[c.noPainel], dez[c.noPainel], jan[c.noPainel]], [0, 100.1, 0], 'so no mes da baixa'); // antes, a recebida contava tambem em novembro
        assert.deepStrictEqual([dez.chartReceitasDespesas[10][c.grafico], dez.chartReceitasDespesas[11][c.grafico]], [0, 100.1], 'o grafico no mesmo mes do cartao');
        assert.deepStrictEqual(dez[c.emAberto], { total: 200.2, count: 1, vencidas: 0 });
        const lista = (await ped('get', `${url}?periodo=todos&status=${c.quitado}`)).body;
        assert.deepStrictEqual(lista.map((x) => [x.id, x.situacao]), [[id, c.quitado]]);

        await ped('post', `${url}/${id}/desfazer-baixa`, {});
        const volta = await painel(12);
        assert.deepStrictEqual([volta[c.noPainel], volta[c.emAberto]], [0, { total: 300.3, count: 2, vencidas: 1 }]);
        await dbRun(db, `DELETE FROM ${c.tabela}`);
      });
    }

    await test('[RN-F1.08] conta de nota: valor e fornecedor recusados; vencimento, categoria e baixa passam; o detalhe diz que e de nota', async () => {
      const id = (await dbRun(db, "INSERT INTO contas_pagar (descricao, fornecedor, valor, data_vencimento, status) VALUES ('NF 77', 'ACO SA', 321.129, '2026-12-01', 'pendente')")).lastID;
      await dbRun(db, "INSERT INTO recebimentos_material_almoxarifado (numero, contas_pagar_id) VALUES ('REC-F1', ?)", [id]);
      const frase = 'O valor e o fornecedor desta conta vêm da nota fiscal e não podem ser mudados aqui.';
      assert.strictEqual((await ped('get', `/contas-pagar/${id}`)).body.de_nota, true);
      await recusa(ped('put', `/contas-pagar/${id}`, { valor: 1 }), 409, frase);
      await recusa(ped('put', `/contas-pagar/${id}`, { fornecedor: 'OUTRO' }), 409, frase);
      const r = await ped('put', `/contas-pagar/${id}`, { fornecedor: 'ACO SA', valor: 321.13, data_vencimento: '2027-01-10', categoria: 'ACO' });
      assert.deepStrictEqual([r.status, r.body.valor, r.body.data_vencimento, r.body.categoria], [200, 321.129, '2027-01-10', 'ACO']);
      assert.strictEqual((await ped('post', `/contas-pagar/${id}/baixa`, { data: '2026-12-14' })).status, 200);
      // a conta a receber de mesmo id nao e "de nota"
      await dbRun(db, "INSERT INTO contas_receber (id, descricao, valor, data_vencimento) VALUES (?, 'REC', 5, '2026-12-01')", [id]);
      assert.strictEqual((await ped('get', `/contas-receber/${id}`)).body.de_nota, false);
    });

    await test('[RN-F1.11] painel: a baixa sem data vale no vencimento; categoria vazia e Outros numa fatia so; o mes de baixa com hora conta', async () => {
      await dbRun(db, 'DELETE FROM contas_pagar'); await dbRun(db, 'DELETE FROM contas_receber');
      const p = (valor, venc, pag, cat) => dbRun(db, "INSERT INTO contas_pagar (descricao, valor, data_vencimento, data_pagamento, status, categoria) VALUES ('P', ?, ?, ?, 'pago', ?)", [valor, venc, pag, cat]);
      await p(10, '2026-10-05', null, null); await p(20, '2026-10-31', '', ''); await p(5, '2026-01-01', '2026-10-31 23:00:00', 'ACO');
      await dbRun(db, "INSERT INTO contas_receber (descricao, valor, data_vencimento, status) VALUES ('R', 50, '2026-10-09', 'recebido'), ('A', 7, '2026-12-01', NULL), ('B', 8, '', 'pendente')");
      const out = await painel(10);
      assert.deepStrictEqual([out.despesasMensal, out.receitaMensal, out.lucroLiquido], [35, 50, 15]);
      assert.deepStrictEqual(out.chartCategorias.map((x) => [x.nome, x.valor]).sort(), [['ACO', 5], ['Outros', 30]]);
      assert.deepStrictEqual(out.contasReceber, { total: 15, count: 2, vencidas: 1 }); // status vazio conta como pendente, como na lista
      assert.strictEqual(out.despesasVariacao, 100, 'sem despesa no mes anterior: +100%, como na receita');
      const jan = await painel(1, 2027);
      assert.strictEqual(jan.receitaMensal, 0);
    });

    await test('fluxo de caixa e bancos: a exclusao continua; id torto e tipo desconhecido recusados', async () => {
      const id = (await dbRun(db, "INSERT INTO bancos (nome, saldo) VALUES ('B1', 10)")).lastID;
      await recusa(ped('delete', `/bancos/${id}abc`), 400, 'ID inválido');
      await recusa(ped('delete', '/constructor/1'), 400, 'Tipo inválido');
      await recusa(ped('delete', '/usuarios/1'), 400, 'Tipo inválido');
      assert.strictEqual((await ped('delete', `/bancos/${id}`)).status, 200);
      await recusa(ped('delete', `/bancos/${id}`), 404, 'Item não encontrado');
    });

    await test('[B1830] sem a tabela do registro, a conta e gravada do mesmo jeito', async () => {
      await dbRun(db, 'DROP TABLE logs_auditoria');
      const erro = console.error; console.error = () => {};
      try {
        assert.strictEqual((await ped('post', '/contas-pagar', { descricao: 'X', valor: 1, data_vencimento: '2026-12-10' })).status, 201);
      } finally { console.error = erro; }
    });
  } finally {
    diaLocal.hojeLocalISO = original;
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
