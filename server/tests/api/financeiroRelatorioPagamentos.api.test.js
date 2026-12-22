/**
 * Continuacao 2 (Etapa 380, item 2; RN-F4.01 a F4.05) — o relatorio pelo dia do pagamento: "quanto paguei (ou recebi) em dezembro".
 *
 * Fonte: os pagamentos da Etapa 378 (`financeiro_pagamentos`) e, para a conta quitada antes dela (sem linha de pagamento), um pagamento do
 * valor todo no dia da baixa — sem a data da baixa, no vencimento (B1894, a mesma regua do painel).
 *
 * Tudo pela rota, com o portao do modulo REAL. As tabelas do nucleo com a DDL de producao (como financeiroBaixaParcial); a dos pagamentos
 * nasce no servico. Os valores esperados estao escritos no teste.
 *
 * Executar: cd server && node tests/api/financeiroRelatorioPagamentos.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { criarPortoesDeModulo } = require('../../services/portaoDeModulo');
const { dbRun } = require('../../services/almoxarifado/db');

let passed = 0; let failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
    failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
  }
}
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const COM = { id: 10, nome: 'Fin Teste', role: 'user', email: 'fin@t.com' };
const SEM = { id: 11, nome: 'Sem Modulo', role: 'user', email: 'sem@t.com' };

const conta = (tabela, pessoa, dataBaixa) => `CREATE TABLE IF NOT EXISTS ${tabela} (
  id INTEGER PRIMARY KEY AUTOINCREMENT, descricao TEXT NOT NULL, ${pessoa} TEXT, valor REAL NOT NULL, data_vencimento DATE, ${dataBaixa} DATE,
  status TEXT DEFAULT 'pendente', categoria TEXT, observacoes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`;
const DDL = [
  conta('contas_pagar', 'fornecedor', 'data_pagamento'), conta('contas_receber', 'cliente', 'data_recebimento'),
  'ALTER TABLE contas_pagar ADD COLUMN recebimento_id INTEGER',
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
  { rota: 'contas-pagar', rel: 'pagamentos-pagar', tabela: 'contas_pagar', pessoa: 'fornecedor', dataBaixa: 'data_pagamento', quitado: 'pago' },
  { rota: 'contas-receber', rel: 'pagamentos-receber', tabela: 'contas_receber', pessoa: 'cliente', dataBaixa: 'data_recebimento', quitado: 'recebido' },
];

(async () => {
  console.log('\n=== Financeiro 4: relatorio pelo dia do pagamento ===\n');
  let banco = null;
  const portoes = criarPortoesDeModulo({ getDb: () => banco, registrar: () => {} });
  const { app, db, setUser, close } = await createTestApp({ user: { ...COM }, checkModulePermission: portoes.checkModulePermission });
  banco = db;
  for (const sql of DDL) await dbRun(db, sql); // eslint-disable-line no-await-in-loop
  await dbRun(db, "INSERT INTO permissoes (usuario_id, modulo, permissao) VALUES (10, 'financeiro', 1), (11, 'compras', 1)");
  const ped = (m, url, corpo) => { const r = request(app)[m](`/api/financeiro${url}`); return corpo === undefined ? r : r.send(corpo); };
  const resumo = (p) => [p.dia, p.descricao, p.pessoa, p.principal, p.juros, p.desconto, p.valor_pago, p.antiga];

  try {
    for (const c of CASOS) {
      const nova = async (descricao, pessoa, valor, venc, categoria) => {
        const r = await ped('post', `/${c.rota}`, { descricao, [c.pessoa]: pessoa, valor, data_vencimento: venc, categoria });
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        return r.body.id;
      };
      // A: 1000, paga 400 em 25/11 e 600 + 12,50 de juros - 2,50 de desconto em 05/12
      const A = await nova(`A ${c.rel}`, 'ACO SA', 1000, '2026-11-20', 'FIXAS');
      assert.strictEqual((await ped('post', `/${c.rota}/${A}/baixa`, { data: '2026-11-25', valor: 400 })).status, 200);
      const pa2 = await ped('post', `/${c.rota}/${A}/baixa`, { data: '2026-12-05', valor: 600, juros: 12.5, desconto: 2.5 });
      assert.strictEqual(pa2.status, 200, JSON.stringify(pa2.body));
      // B: quitada antes da 378 (sem linha de pagamento), baixa em 03/12; C: antiga sem data da baixa, vencimento 08/12; D: em aberto
      await dbRun(db, `INSERT INTO ${c.tabela} (descricao, ${c.pessoa}, valor, data_vencimento, ${c.dataBaixa}, status, categoria)
        VALUES ('B ${c.rel}', 'aço sa', 500, '2026-11-30', '2026-12-03', '${c.quitado}', 'FIXAS'),
               ('C ${c.rel}', 'BETA', 300, '2026-12-08', NULL, '${c.quitado}', NULL),
               ('D ${c.rel}', 'BETA', 900, '2026-12-09', NULL, 'pendente', NULL),
               ('E ${c.rel}', 'BETA', 70, '2026-11-02', '2026-11-30', '${c.quitado}', NULL)`);

      await test(`[RN-F4.01/02] ${c.rel}: dezembro por dia — o pagamento do dia, a antiga no dia da baixa e, sem ele, no vencimento`, async () => {
        const r = await ped('get', `/relatorios/${c.rel}?de=2026-12-01&ate=2026-12-31&agrupar=dia`);
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.deepStrictEqual(r.body.grupos.map((g) => [g.nome, g.quantidade, g.total]),
          [['03/12/2026', 1, 500], ['05/12/2026', 1, 610], ['08/12/2026', 1, 300]]);
        assert.deepStrictEqual(r.body.grupos.flatMap((g) => g.pagamentos.map(resumo)), [
          ['2026-12-03', `B ${c.rel}`, 'aço sa', 500, 0, 0, 500, true],
          ['2026-12-05', `A ${c.rel}`, 'ACO SA', 600, 12.5, 2.5, 610, false],
          ['2026-12-08', `C ${c.rel}`, 'BETA', 300, 0, 0, 300, true],
        ]);
        assert.deepStrictEqual(r.body.totais, { quantidade: 3, principal: 1400, juros: 12.5, desconto: 2.5, valor_pago: 1410 });
        assert.deepStrictEqual([r.body.de, r.body.ate, r.body.agrupar], ['2026-12-01', '2026-12-31', 'dia']);
      });

      await test(`[RN-F4.01] ${c.rel}: novembro só tem a primeira parte de A e a antiga E (a conta em aberto nunca entra)`, async () => {
        const r = await ped('get', `/relatorios/${c.rel}?de=2026-11-01&ate=2026-11-30&agrupar=pessoa`);
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        assert.deepStrictEqual(r.body.grupos.map((g) => [g.nome, g.quantidade, g.total]), [['ACO SA', 1, 400], ['BETA', 1, 70]]);
        assert.strictEqual(r.body.totais.valor_pago, 470);
      });

      await test(`[RN-F4.03] ${c.rel}: por categoria (a sem nome vira "Sem categoria"); sem agrupar, é por dia`, async () => {
        const p = (await ped('get', `/relatorios/${c.rel}?de=2026-12-01&ate=2026-12-31&agrupar=categoria`)).body;
        assert.deepStrictEqual(p.grupos.map((g) => [g.nome, g.quantidade, g.total]), [['FIXAS', 2, 1110], ['Sem categoria', 1, 300]]);
        const q = (await ped('get', `/relatorios/${c.rel}?de=2026-12-01&ate=2026-12-31`)).body;
        assert.strictEqual(q.agrupar, 'dia', 'o padrão é por dia');
      });

      await test(`[RN-F4.04] ${c.rel}: período obrigatório, data inválida, invertido e agrupamento inválido -> 400 com a frase`, async () => {
        const recusa = async (q, frase) => {
          const r = await ped('get', `/relatorios/${c.rel}${q}`);
          assert.deepStrictEqual([r.status, r.body.error], [400, frase], q);
        };
        await recusa('', 'Informe o período: a data inicial e a data final.');
        await recusa('?de=2026-12-01', 'Informe o período: a data inicial e a data final.');
        await recusa('?de=2026-13-01&ate=2026-12-31', 'Data inicial inválida.');
        await recusa('?de=2026-12-31&ate=2026-12-01', 'A data inicial não pode ser depois da final.');
        await recusa('?de=2026-12-01&ate=2026-12-31&agrupar=vencimento', 'Agrupamento inválido.');
        // metade positiva: o mesmo período, bem escrito, responde
        assert.strictEqual((await ped('get', `/relatorios/${c.rel}?de=2026-12-01&ate=2026-12-01`)).status, 200);
      });

      await test(`[RN-F4.05] ${c.rel}: desfazer o pagamento de 05/12 o tira do relatório de dezembro (B: o mês fechado pode mudar)`, async () => {
        await ped('delete', `/${c.rota}/${A}/pagamentos/${pa2.body.pagamento.id}`);
        const r = (await ped('get', `/relatorios/${c.rel}?de=2026-12-01&ate=2026-12-31`)).body;
        assert.deepStrictEqual(r.grupos.map((g) => g.nome), ['03/12/2026', '08/12/2026']);
        assert.strictEqual(r.totais.valor_pago, 800);
      });
    }

    await test('[RN-F4.04] portão do módulo: sem o Financeiro -> 403', async () => {
      setUser({ ...SEM });
      const r = await ped('get', '/relatorios/pagamentos-pagar?de=2026-12-01&ate=2026-12-31');
      assert.strictEqual(r.status, 403, JSON.stringify(r.body));
      setUser({ ...COM });
    });
  } finally {
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
