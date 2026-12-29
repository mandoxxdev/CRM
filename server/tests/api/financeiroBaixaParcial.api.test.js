/**
 * Financeiro 3 (Etapa 378; RN-F3.01 a F3.12, B1893 a B1899) — a baixa em parte, juros/multa e desconto, desfazer um pagamento, a conta paga
 * antes da etapa, e o painel e o relatorio pelo que entrou de verdade no mes de cada pagamento.
 *
 * Tudo pela rota, com o portao do modulo REAL. As tabelas do nucleo com a DDL de producao (index.js); a dos pagamentos nasce no servico.
 * DEPENDE DO RELOGIO: o hoje e fixado em 14/12/2026 (23h30 de Brasilia; o dia UTC ja e 15) trocando `diaLocal.hojeLocalISO`, com guarda.
 *
 * Spec: specs/modulo-financeiro/03-baixa-parcial/README.md (RN-F3.xx)
 * Executar: cd server && node tests/api/financeiroBaixaParcial.api.test.js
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
    failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 900)}`);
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
  'ALTER TABLE contas_pagar ADD COLUMN recebimento_id INTEGER',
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
  { rota: 'contas-pagar', tabela: 'contas_pagar', pessoa: 'fornecedor', dataBaixa: 'data_pagamento', quitado: 'pago', feita: 'paga', verbo: 'pagar', lanc: 'pagamento', noPainel: 'despesasMensal', emAberto: 'contasPagar', grafico: 'despesa' },
  { rota: 'contas-receber', tabela: 'contas_receber', pessoa: 'cliente', dataBaixa: 'data_recebimento', quitado: 'recebido', feita: 'recebida', verbo: 'receber', lanc: 'recebimento', noPainel: 'receitaMensal', emAberto: 'contasReceber', grafico: 'receita' },
];

(async () => {
  console.log('\n=== Financeiro 3: baixa em parte, juros e desconto ===\n');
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
      const nova = async (extra = {}) => {
        const r = await ped('post', url, { descricao: `CONTA ${c.rota}`, [c.pessoa]: 'FULANO', valor: 1000, data_vencimento: '2026-12-20', categoria: 'FIXAS', ...extra });
        assert.strictEqual(r.status, 201, JSON.stringify(r.body));
        return r.body;
      };
      const pagar = (id, corpo) => ped('post', `${url}/${id}/baixa`, corpo);
      const linha = (id) => dbGet(db, `SELECT * FROM ${c.tabela} WHERE id = ?`, [id]);
      const daLista = async (id) => (await ped('get', `${url}?periodo=todos`)).body.find((x) => x.id === id);

      await test(`[RN-F3.01] ${c.rota}: pagar em parte deixa a conta parcial; a lista e o detalhe dizem quanto foi e quanto falta; completar quita com a data do ultimo`, async () => {
        const { id } = await nova();
        const r1 = await pagar(id, { data: '2026-12-01', valor: 400 });
        assert.strictEqual(r1.status, 200, JSON.stringify(r1.body));
        assert.deepStrictEqual([r1.body.status, r1.body.pago, r1.body.falta, r1.body.pagamentos_qtd, r1.body[c.dataBaixa]], ['parcial', 400, 600, 1, null]);
        assert.deepStrictEqual([r1.body.pagamento.principal, r1.body.pagamento.data, r1.body.pagamento.usuario_nome], [400, '2026-12-01', 'Fin Teste']);
        const l = await daLista(id);
        assert.deepStrictEqual([l.situacao, l.pago, l.falta, l.valor_pago, l.pagamentos_qtd], ['parcial', 400, 600, 400, 1]);
        const r2 = await pagar(id, { data: '2026-12-10', valor: 600 });
        assert.deepStrictEqual([r2.status, r2.body.status, r2.body.falta, r2.body[c.dataBaixa], r2.body.pagamentos.length], [200, c.quitado, 0, '2026-12-10', 2]);
        const log = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'dar_baixa' ORDER BY id DESC LIMIT 1");
        assert.match(log.detalhes, new RegExp(`nº ${id} "CONTA ${c.rota}": ${c.lanc} de R\\$ 600,00 em 10/12/2026; ${c.feita}\\.$`));
        const log1 = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'dar_baixa' ORDER BY id DESC LIMIT 1 OFFSET 1");
        assert.match(log1.detalhes, /: .* de R\$ 400,00 em 01\/12\/2026; falta R\$ 600,00\.$/);
      });

      await test(`[RN-F3.02] ${c.rota}: sem valor, o pagamento e do que falta (a baixa total de antes); com um so, a conta fica como era`, async () => {
        const { id } = await nova();
        assert.strictEqual((await pagar(id, { data: '2026-12-02', valor: '250.50' })).status, 200);
        const r = await pagar(id, { data: '2026-12-03' });
        assert.deepStrictEqual([r.status, r.body.status, r.body.pagamento.principal, r.body.falta], [200, c.quitado, 749.5, 0]);
        const so = await nova();
        const r2 = await pagar(so.id, { data: '2026-12-13' });
        assert.deepStrictEqual([r2.body.status, r2.body[c.dataBaixa], r2.body.pagamento.principal, r2.body.pagamentos_qtd], [c.quitado, '2026-12-13', 1000, 1]);
      });

      await test(`[RN-F3.03] ${c.rota}: o valor nao passa do que falta; zero, negativo, texto e tres casas recusados — e nada e gravado`, async () => {
        const { id } = await nova();
        await pagar(id, { data: '2026-12-01', valor: 400 });
        await recusa(pagar(id, { data: '2026-12-01', valor: 600.01 }), 409, `O valor passa do que falta ${c.verbo}: R$ 600,00.`);
        for (const v of [0, -1, 'abc', '1,5', true, {}]) await recusa(pagar(id, { data: '2026-12-01', valor: v }), 400, `Informe o valor do ${c.lanc}, maior que zero.`);
        await recusa(pagar(id, { data: '2026-12-01', valor: 1.001 }), 400, 'Informe o valor com no máximo duas casas depois da vírgula.');
        await recusa(pagar(id, { data: '2026-12-01', valor: 1e12 }), 400, 'O valor máximo de uma conta é R$ 999.999.999,99.');
        const l = await daLista(id);
        assert.deepStrictEqual([l.pago, l.falta, l.pagamentos_qtd], [400, 600, 1]);
      });

      await test(`[RN-F3.04] ${c.rota}: juros/multa e desconto — o valor pago e principal + juros - desconto; o principal e o que abate`, async () => {
        const { id } = await nova();
        const r = await pagar(id, { data: '2026-12-05', valor: 600, juros: 12.34, desconto: 2.3 });
        assert.deepStrictEqual([r.status, r.body.pagamento.valor_pago, r.body.pago, r.body.juros, r.body.desconto, r.body.valor_pago, r.body.falta],
          [200, 610.04, 600, 12.34, 2.3, 610.04, 400]);
        await recusa(pagar(id, { data: '2026-12-05', valor: 10, juros: -1 }), 400, 'Os juros ou a multa não podem ser negativos.');
        await recusa(pagar(id, { data: '2026-12-05', valor: 10, juros: 0.001 }), 400, 'Informe os juros ou a multa com no máximo duas casas depois da vírgula.');
        await recusa(pagar(id, { data: '2026-12-05', valor: 10, desconto: -1 }), 400, 'O desconto não pode ser negativo.');
        await recusa(pagar(id, { data: '2026-12-05', valor: 10, desconto: 0.001 }), 400, 'Informe o desconto com no máximo duas casas depois da vírgula.');
        await recusa(pagar(id, { data: '2026-12-05', valor: 10, juros: 1, desconto: 11.01 }), 400, 'O desconto não pode ser maior que o valor mais os juros.');
        assert.strictEqual((await pagar(id, { data: '2026-12-05', valor: 10, juros: 1, desconto: 11 })).status, 200, 'desconto igual ao valor mais os juros: pago zero');
        const log = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'dar_baixa' AND detalhes LIKE '%juros%' ORDER BY id DESC LIMIT 1");
        assert.match(log.detalhes, /juros R\$ 1,00; desconto R\$ 11,00; (pago|recebido) R\$ 0,00\)/);
      });

      await test(`[RN-F3.05] ${c.rota}: centavos — 0,10 + 0,20 quita a conta de 0,30 (somas em centavos inteiros)`, async () => {
        const { id } = await nova({ valor: 0.3 });
        await pagar(id, { data: '2026-12-01', valor: 0.1 });
        const r = await pagar(id, { data: '2026-12-01', valor: 0.2 });
        assert.deepStrictEqual([r.body.status, r.body.falta, r.body.pago], [c.quitado, 0, 0.3]);
      });

      await test(`[RN-F3.06] ${c.rota}: dois pagamentos ao mesmo tempo — o segundo e recusado se estourar, conferido no proprio INSERT`, async () => {
        const { id } = await nova();
        const rs = await Promise.all([pagar(id, { data: '2026-12-01', valor: 700 }), pagar(id, { data: '2026-12-01', valor: 700 })]);
        assert.deepStrictEqual(rs.map((x) => x.status).sort(), [200, 409]);
        assert.strictEqual(rs.find((x) => x.status === 409).body.error, `O valor passa do que falta ${c.verbo}: R$ 300,00.`);
        // o outro entra ENTRE a leitura deste pedido e o INSERT dele (o gancho): sem a conferencia no comando, a soma passaria do valor
        const b = await nova();
        const run = db.run;
        let armado = true;
        db.run = function gancho(sql, ...resto) {
          if (armado && /^INSERT INTO financeiro_pagamentos/.test(sql)) {
            armado = false;
            run.call(db, 'INSERT INTO financeiro_pagamentos (conta_tipo, conta_id, data, principal_centavos) VALUES (?, ?, ?, ?)', [c.tabela, b.id, '2026-12-01', 50000]);
          }
          return run.call(db, sql, ...resto);
        };
        try {
          await recusa(pagar(b.id, { data: '2026-12-01', valor: 600 }), 409, `O valor passa do que falta ${c.verbo}: R$ 500,00.`);
        } finally { db.run = run; }
        assert.strictEqual(armado, false, 'o gancho disparou');
        const soma = await dbGet(db, 'SELECT SUM(principal_centavos) s FROM financeiro_pagamentos WHERE conta_tipo = ? AND conta_id = ?', [c.tabela, b.id]);
        assert.strictEqual(soma.s, 50000);
      });

      await test(`[RN-F3.07] ${c.rota}: a data — obrigatoria e nao futura; a de um mes anterior vale`, async () => {
        const { id } = await nova();
        await recusa(pagar(id, { valor: 10 }), 400, `Informe a data do ${c.lanc}.`);
        await recusa(pagar(id, { data: '2026-12-15', valor: 10 }), 400, `A data do ${c.lanc} não pode ser futura.`);
        assert.strictEqual((await pagar(id, { data: '2026-10-31', valor: 10 })).status, 200);
      });

      await test(`[RN-F3.08] ${c.rota}: com pagamento lancado, valor e vencimento nao mudam e a conta nao e excluida; descricao muda`, async () => {
        const { id } = await nova();
        await pagar(id, { data: '2026-12-01', valor: 100 });
        await recusa(ped('put', `${url}/${id}`, { valor: 2000 }), 409, `Esta conta já tem ${c.lanc} lançado. Desfaça os ${c.lanc}s para mudar o valor ou o vencimento.`);
        await recusa(ped('put', `${url}/${id}`, { data_vencimento: '2027-01-10' }), 409, `Esta conta já tem ${c.lanc} lançado. Desfaça os ${c.lanc}s para mudar o valor ou o vencimento.`);
        await recusa(ped('delete', `${url}/${id}`), 409, `Esta conta já tem ${c.lanc} lançado. Desfaça os ${c.lanc}s antes de excluir.`);
        assert.strictEqual((await ped('put', `${url}/${id}`, { descricao: 'NOVA' })).status, 200);
        // o pagamento entra ENTRE a leitura da edicao e o UPDATE: o comando confere
        const b = await nova();
        const run = db.run;
        let armado = true;
        db.run = function gancho(sql, ...resto) {
          if (armado && /^UPDATE contas_/.test(sql)) {
            armado = false;
            run.call(db, 'INSERT INTO financeiro_pagamentos (conta_tipo, conta_id, data, principal_centavos) VALUES (?, ?, ?, ?)', [c.tabela, b.id, '2026-12-01', 100]);
          }
          return run.call(db, sql, ...resto);
        };
        try {
          await recusa(ped('put', `${url}/${b.id}`, { valor: 5 }), 409, `Esta conta já tem ${c.lanc} lançado. Desfaça os ${c.lanc}s para mudar o valor ou o vencimento.`);
        } finally { db.run = run; }
        assert.strictEqual((await linha(b.id)).valor, 1000);
      });

      await test(`[RN-F3.09] ${c.rota}: desfazer — qualquer pagamento (pelo id) ou o ultimo (Desfazer baixa); a situacao e refeita`, async () => {
        const { id } = await nova();
        const p1 = (await pagar(id, { data: '2026-12-01', valor: 300 })).body.pagamento;
        await pagar(id, { data: '2026-12-02', valor: 200 });
        await pagar(id, { data: '2026-12-03', valor: 500 });
        assert.strictEqual((await linha(id)).status, c.quitado);
        const r1 = await ped('delete', `${url}/${id}/pagamentos/${p1.id}`);
        assert.deepStrictEqual([r1.status, r1.body.status, r1.body.falta, r1.body[c.dataBaixa], r1.body.pagamentos.map((p) => p.principal)], [200, 'parcial', 300, null, [200, 500]]);
        const log = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'desfazer_baixa' ORDER BY id DESC LIMIT 1");
        assert.match(log.detalhes, new RegExp(`^${c.lanc[0].toUpperCase()}${c.lanc.slice(1)} desfeito: .*: ${c.lanc} de R\\$ 300,00 em 01/12/2026; agora falta R\\$ 300,00\\.$`));
        await recusa(ped('delete', `${url}/${id}/pagamentos/${p1.id}`), 404, `Este ${c.lanc} não existe mais nesta conta. Atualize a lista.`);
        await recusa(ped('delete', `${url}/${id}/pagamentos/abc`), 404, `Este ${c.lanc} não existe mais nesta conta. Atualize a lista.`);
        const r2 = await ped('post', `${url}/${id}/desfazer-baixa`);
        assert.deepStrictEqual([r2.status, r2.body.status, r2.body.pagamentos.map((p) => p.principal)], [200, 'parcial', [200]]);
        const r3 = await ped('post', `${url}/${id}/desfazer-baixa`);
        assert.deepStrictEqual([r3.body.status, r3.body.falta, r3.body.pagamentos_qtd], ['pendente', 1000, 0]);
        await recusa(ped('post', `${url}/${id}/desfazer-baixa`), 409, `Esta conta não está ${c.feita}. Atualize a lista.`);
        assert.strictEqual((await ped('put', `${url}/${id}`, { valor: 2000 })).status, 200, 'sem pagamento, o valor muda de novo');
        // o pagamento de outra conta nao se desfaz por esta
        const outra = await nova();
        const po = (await pagar(outra.id, { data: '2026-12-01', valor: 1 })).body.pagamento;
        await recusa(ped('delete', `${url}/${id}/pagamentos/${po.id}`), 404, `Este ${c.lanc} não existe mais nesta conta. Atualize a lista.`);
      });

      await test(`[RN-F3.10] ${c.rota}: a conta paga antes da etapa (sem linha de pagamento) vale como um pagamento do valor todo`, async () => {
        const id = (await dbRun(db, `INSERT INTO ${c.tabela} (descricao, valor, data_vencimento, status, ${c.dataBaixa}) VALUES ('ANTIGA', 77.7, '2026-09-10', ?, '2026-09-12')`, [c.quitado])).lastID;
        const l = await daLista(id);
        assert.deepStrictEqual([l.situacao, l.pago, l.valor_pago, l.falta, l.pagamentos_qtd], [c.quitado, 77.7, 77.7, 0, 1]);
        await recusa(pagar(id, { data: '2026-12-01', valor: 1 }), 409, `Esta conta já está ${c.feita}.`);
        await recusa(ped('put', `${url}/${id}`, { valor: 1 }), 409, `Esta conta já está ${c.feita}. Desfaça a baixa para mudar o valor ou o vencimento.`);
        assert.strictEqual((await painel(9))[c.noPainel], 77.7);
        const r = await ped('post', `${url}/${id}/desfazer-baixa`);
        assert.deepStrictEqual([r.status, r.body.status, r.body[c.dataBaixa], r.body.falta], [200, 'pendente', null, 77.7]);
        assert.strictEqual((await painel(9))[c.noPainel], 0);
        const log = await dbGet(db, "SELECT detalhes FROM logs_auditoria WHERE acao = 'desfazer_baixa' ORDER BY id DESC LIMIT 1");
        assert.match(log.detalhes, new RegExp(`Baixa desfeita: .*"ANTIGA", que estava ${c.feita} em 12/09/2026: R\\$ 77,70\\.`));
      });

      // Etapa 385 (RN-385.03, L2/L3): o Desfazer baixa da lista desfaz o pagamento que a lista mostrava; o id 0 nao e "o ultimo"
      await test(`[RN-385.03] ${c.rota}: o Desfazer baixa manda o ultimo pagamento que a lista conhece; outro lancado no meio -> 409, nada desfeito; id 0 nao e o ultimo`, async () => {
        const MUDOU = `Esta conta recebeu outro ${c.lanc} depois que a lista foi aberta. Atualize a lista e confira qual desfazer.`;
        const { id } = await nova();
        await pagar(id, { data: '2026-12-01', valor: 300 });
        const visto = await daLista(id);
        assert.ok(visto.ultimo_pagamento_id > 0, `a lista nao diz o ultimo pagamento: ${JSON.stringify(visto)}`);
        await pagar(id, { data: '2026-12-02', valor: 200 }); // outra aba lancou depois
        await recusa(ped('post', `${url}/${id}/desfazer-baixa`, { ultimo_pagamento_id: visto.ultimo_pagamento_id }), 409, MUDOU);
        assert.strictEqual((await daLista(id)).pagamentos_qtd, 2, 'desfez mesmo assim');
        // a lista atualizada desfaz o mais novo
        const agora = await daLista(id);
        const r = await ped('post', `${url}/${id}/desfazer-baixa`, { ultimo_pagamento_id: agora.ultimo_pagamento_id });
        assert.deepStrictEqual([r.status, r.body.pagamentos.map((x) => x.principal)], [200, [300]]);
        // a lista que nao via pagamento nenhum (null) e a conta que ganhou um no meio
        const outra = await nova();
        const vazia = await daLista(outra.id);
        assert.strictEqual(vazia.ultimo_pagamento_id, null);
        await pagar(outra.id, { data: '2026-12-01', valor: 1000 });
        await recusa(ped('post', `${url}/${outra.id}/desfazer-baixa`, { ultimo_pagamento_id: null }), 409, MUDOU);
        // o id 0 na rota de um pagamento nao desfaz o ultimo
        await recusa(ped('delete', `${url}/${outra.id}/pagamentos/0`), 404, `Este ${c.lanc} não existe mais nesta conta. Atualize a lista.`);
        assert.strictEqual((await daLista(outra.id)).pagamentos_qtd, 1);
        // sem o campo (cliente antigo), o de antes: desfaz o ultimo
        assert.strictEqual((await ped('post', `${url}/${outra.id}/desfazer-baixa`)).status, 200);
      });

      await test(`[RN-F3.11] ${c.rota}: a parcial com vencimento passado e vencida (B1897) e mostra o que falta; cancelada nao recebe pagamento`, async () => {
        const { id } = await nova({ data_vencimento: '2026-12-01' });
        await pagar(id, { data: '2026-12-01', valor: 100 });
        const l = await daLista(id);
        assert.deepStrictEqual([l.status, l.situacao, l.falta], ['parcial', 'vencido', 900]);
        const cid = (await dbRun(db, `INSERT INTO ${c.tabela} (descricao, valor, data_vencimento, status) VALUES ('MORTA', 5, '2026-12-01', 'cancelado')`)).lastID;
        await recusa(pagar(cid, { data: '2026-12-01', valor: 1 }), 409, 'Esta conta está cancelada e não pode receber baixa.');
        assert.strictEqual((await daLista(cid)).falta, 0);
      });

      await test(`[RN-F3.12] ${c.rota}: desfazer pagamento exige o modulo Financeiro`, async () => {
        const { id } = await nova();
        const p = (await pagar(id, { data: '2026-12-01', valor: 1 })).body.pagamento;
        setUser({ ...SEM });
        try {
          assert.strictEqual((await ped('delete', `${url}/${id}/pagamentos/${p.id}`)).status, 403);
        } finally { setUser({ ...COM }); }
        assert.strictEqual((await daLista(id)).pagamentos_qtd, 1);
      });
    }

    await test('[RN-F3.13] conta da nota fiscal: recebe pagamento em parte; o valor continua travado', async () => {
      const id = (await dbRun(db, "INSERT INTO contas_pagar (descricao, fornecedor, valor, data_vencimento, status, recebimento_id) VALUES ('NF 9', 'ACO SA', 300, '2026-12-20', 'pendente', 9)")).lastID;
      const r = await ped('post', `/contas-pagar/${id}/baixa`, { data: '2026-12-10', valor: 100 });
      assert.deepStrictEqual([r.status, r.body.status, r.body.de_nota], [200, 'parcial', true]);
      await recusa(ped('put', `/contas-pagar/${id}`, { valor: 1 }), 409, 'O valor e o fornecedor desta conta vêm da nota fiscal e não podem ser mudados aqui.');
    });

    // Integracao: parcial em novembro (com juros) -> painel de novembro; o resto em dezembro (com desconto) -> painel de dezembro; relatorio;
    // desfazer o de dezembro -> o painel de dezembro perde, o relatorio volta a dizer o que falta, e a conta volta a parcial.
    for (const c of CASOS) {
      await test(`[integracao] ${c.rota}: parcial -> painel -> relatorio -> desfazer`, async () => {
        await dbRun(db, `DELETE FROM ${c.tabela}`);
        await dbRun(db, 'DELETE FROM financeiro_pagamentos WHERE conta_tipo = ?', [c.tabela]);
        const { id } = (await ped('post', `/${c.rota}`, { descricao: 'OBRA', valor: 1000, data_vencimento: '2026-12-05', categoria: 'OBRAS' })).body;
        const nov = (await ped('post', `/${c.rota}/${id}/baixa`, { data: '2026-11-20', valor: 400, juros: 10 })).body;
        assert.strictEqual(nov.status, 'parcial');
        const [pNov, pDez0] = [await painel(11), await painel(12)];
        assert.deepStrictEqual([pNov[c.noPainel], pDez0[c.noPainel], pDez0[c.emAberto].total, pDez0[c.emAberto].vencidas], [410, 0, 600, 1]);
        assert.strictEqual(pDez0.chartReceitasDespesas[10][c.grafico], 410, 'o grafico de novembro');
        if (c.rota === 'contas-pagar') assert.deepStrictEqual(pNov.chartCategorias.map((x) => [x.nome, x.valor]), [['OBRAS', 410]]);
        else assert.strictEqual(pDez0.chartReceitasDespesas[11].receita, 600, 'a receita do grafico soma o que falta da vencida, no mes do vencimento');

        let rel = (await ped('get', `/relatorios/${c.rota}?situacao=todas`)).body;
        assert.deepStrictEqual([rel.totais.total, rel.totais.vencidas, rel.totais.pago, rel.totais.valor_pago, rel.totais.falta], [1000, 600, 400, 410, 600]);
        assert.deepStrictEqual([rel.grupos[0].contas[0].pago, rel.grupos[0].contas[0].juros, rel.grupos[0].contas[0].falta], [400, 10, 600]);

        const dez = (await ped('post', `/${c.rota}/${id}/baixa`, { data: '2026-12-14', desconto: 5 })).body;
        assert.deepStrictEqual([dez.status, dez.pagamento.principal, dez.pagamento.valor_pago], [c.quitado, 600, 595]);
        const pDez = await painel(12);
        assert.deepStrictEqual([pDez[c.noPainel], (await painel(11))[c.noPainel], pDez[c.emAberto].total], [595, 410, 0]);
        rel = (await ped('get', `/relatorios/${c.rota}?situacao=todas`)).body;
        assert.deepStrictEqual([rel.totais.baixadas, rel.totais.vencidas, rel.totais.valor_pago, rel.totais.falta], [1000, 0, 1005, 0]);

        assert.strictEqual((await ped('post', `/${c.rota}/${id}/desfazer-baixa`)).status, 200);
        const pDez2 = await painel(12);
        assert.deepStrictEqual([pDez2[c.noPainel], (await painel(11))[c.noPainel], pDez2[c.emAberto].total], [0, 410, 600]);
        rel = (await ped('get', `/relatorios/${c.rota}?situacao=aberto`)).body;
        assert.deepStrictEqual([rel.totais.vencidas, rel.totais.falta, rel.grupos[0].contas[0].status], [600, 600, 'parcial']);
        assert.strictEqual((await ped('get', `/${c.rota}?periodo=todos&status=vencido`)).body.length, 1, 'a parcial vencida na lista');
        // a baixa nao lanca no fluxo de caixa (B1834)
        assert.strictEqual((await dbGet(db, 'SELECT COUNT(*) n FROM fluxo_caixa')).n, 0);
      });
    }
  } finally {
    diaLocal.hojeLocalISO = original;
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
