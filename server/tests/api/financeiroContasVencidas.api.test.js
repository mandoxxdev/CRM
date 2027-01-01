/**
 * Etapa 358 (T1, C411; RN-358.01/02, B1769 a B1771) — as listas de Contas a pagar e a receber marcam as vencidas.
 *
 * Vencida = status pendente (vazio conta como pendente) com o vencimento ANTES do hoje de Brasilia (`diaLocal.hojeLocalISO`, a regua do
 * painel). Calculada na consulta, devolvida em `situacao`, nunca gravada. O filtro `?status=` filtra pela situacao.
 * As rotas sairam do `index.js` (que nenhum teste carrega) para `routes/financeiroContas.js`, montado no harness como em producao.
 * As tabelas `contas_pagar`/`contas_receber` sao CORE: criadas aqui com a DDL de producao (index.js), como os testes de Compras fazem.
 *
 * DEPENDE DO RELOGIO: o hoje e fixado trocando `diaLocal.hojeLocalISO` pelo original aplicado a um instante fixo (02h30 UTC de 15/12 =
 * 23h30 de 14/12 em Brasilia). A guarda abaixo derruba o arquivo se a troca nao pegar.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa358-contas-vencidas-e-os-cancelada.md
 * Executar: cd server && node tests/api/financeiroContasVencidas.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const diaLocal = require('../../services/diaLocal');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ').slice(0, 700)}`); });
}
const ADMIN = { id: 1, nome: 'Adm 358', role: 'admin', is_superadmin: 1, email: 'a358@t.com' };
let terminou = false;
process.on('exit', (code) => {
  if (!terminou && code === 0) { console.error('  ✗ o arquivo SAIU NO MEIO (event loop vazio)'); process.exitCode = 1; }
});

const INSTANTE = new Date('2026-12-15T02:30:00Z'); // 23h30 de 14/12 em Brasilia; o dia UTC ja e 15/12
const original = diaLocal.hojeLocalISO;
// Virada do ano (01/01/2027): o inicio do periodo chama o hojeLocalISO de dentro do modulo, nao o exportado; sem fixar este tambem, o
// "mes" saia do relogio real (janeiro) e a conta de hoje (14/12) ficava fora.
const originalPeriodo = diaLocal.inicioDoPeriodoLocalISO;

const DDL = (tabela, pessoa, dataQuita) => `CREATE TABLE IF NOT EXISTS ${tabela} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  descricao TEXT NOT NULL,
  ${pessoa} TEXT,
  valor REAL NOT NULL,
  data_vencimento DATE,
  ${dataQuita} DATE,
  status TEXT DEFAULT 'pendente',
  categoria TEXT,
  observacoes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`;

// descricao, vencimento, status gravado, situacao esperada
const CONTAS = [
  ['ONTEM-PEND', '2026-12-13', 'pendente', 'vencido'],
  ['HOJE-PEND', '2026-12-14', 'pendente', 'pendente'], // o dia UTC (15) diria vencida — o de Brasilia nao
  ['AMANHA-PEND', '2026-12-15', 'pendente', 'pendente'],
  ['ONTEM-VAZIO', '2026-12-13', null, 'vencido'], // a tela mostra o vazio como pendente
  ['ONTEM-HORA', '2026-12-13 10:00:00', 'pendente', 'vencido'], // so o prefixo conta
  ['HOJE-HORA', '2026-12-14 23:59:00', 'pendente', 'pendente'],
  ['SEM-VENC', null, 'pendente', 'pendente'],
  ['VENC-VAZIO', '', 'pendente', 'pendente'],
  ['ONTEM-PARCIAL', '2026-12-13', 'parcial', 'vencido'], // B1771 dizia 'parcial'; desde a Etapa 378 (B1897) a parcial atrasada tambem e vencida
  ['AMANHA-PARCIAL', '2026-12-15', 'parcial', 'parcial'],
  ['ONTEM-CANCELADO', '2026-12-13', 'cancelado', 'cancelado'],
];

(async () => {
  console.log('\n=== Etapa 358: as contas vencidas no Financeiro (C411) ===\n');
  const { app, db, close } = await createTestApp({ user: { ...ADMIN } });
  diaLocal.hojeLocalISO = (agora) => original(agora || INSTANTE);
  diaLocal.inicioDoPeriodoLocalISO = (periodo, agora) => originalPeriodo(periodo, agora || INSTANTE);
  try {
    await test('guarda: o hoje de Brasilia fixado e 2026-12-14 e o dia UTC do mesmo instante e 15', async () => {
      assert.strictEqual(diaLocal.hojeLocalISO(), '2026-12-14');
      assert.strictEqual(INSTANTE.toISOString().slice(0, 10), '2026-12-15');
    });

    for (const [tabela, rota, pessoa, dataQuita, quitado] of [
      ['contas_pagar', 'contas-pagar', 'fornecedor', 'data_pagamento', 'pago'],
      ['contas_receber', 'contas-receber', 'cliente', 'data_recebimento', 'recebido'],
    ]) {
      await dbRun(db, DDL(tabela, pessoa, dataQuita));
      for (const [d, venc, st] of CONTAS) {
        // eslint-disable-next-line no-await-in-loop
        await dbRun(db, `INSERT INTO ${tabela} (descricao, ${pessoa}, valor, data_vencimento, status) VALUES (?,?,?,?,?)`,
          [`${rota}-${d}`, 'P', 10, venc, st]);
      }
      await dbRun(db, `INSERT INTO ${tabela} (descricao, ${pessoa}, valor, data_vencimento, status) VALUES (?,?,?,?,?)`,
        [`${rota}-ONTEM-QUITADO`, 'P', 10, '2026-12-13', quitado]);
      const esperado = Object.fromEntries([...CONTAS.map(([d, , , s]) => [`${rota}-${d}`, s]), [`${rota}-ONTEM-QUITADO`, quitado]]);
      const url = `/api/financeiro/${rota}`;

      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-358.01] ${rota}: cada linha traz a situacao; vencida = pendente com vencimento antes do hoje de Brasilia`, async () => {
        const r = await request(app).get(url).query({ periodo: 'todos' });
        assert.strictEqual(r.status, 200, JSON.stringify(r.body));
        const obtido = Object.fromEntries(r.body.map((c) => [c.descricao, c.situacao]));
        assert.deepStrictEqual(obtido, esperado);
        // o status gravado sai como esta (nada e reescrito na resposta)
        const vazio = r.body.find((c) => c.descricao === `${rota}-ONTEM-VAZIO`);
        assert.strictEqual(vazio.status, null);
        const pend = r.body.find((c) => c.descricao === `${rota}-ONTEM-PEND`);
        assert.strictEqual(pend.status, 'pendente');
      });

      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-358.01] ${rota}: nada e gravado — o banco continua com o status de antes`, async () => {
        const r = await request(app).get(url).query({ periodo: 'todos', status: 'vencido' });
        assert.strictEqual(r.status, 200, 'a consulta tem de ter rodado (senao "nada gravado" passa vazio)');
        assert.ok(r.body.length > 0, 'a consulta trouxe as vencidas');
        const linha = await dbGet(db, `SELECT status FROM ${tabela} WHERE descricao = ?`, [`${rota}-ONTEM-PEND`]);
        assert.strictEqual(linha.status, 'pendente');
        const n = await dbGet(db, `SELECT COUNT(*) AS n FROM ${tabela} WHERE status = 'vencido'`);
        assert.strictEqual(n.n, 0);
      });

      // eslint-disable-next-line no-await-in-loop
      await test(`[RN-358.02] ${rota}: ?status=vencido traz so as atrasadas; pendente so as em dia; ${quitado} como antes`, async () => {
        const por = async (status) => (await request(app).get(url).query({ periodo: 'todos', status })).body.map((c) => c.descricao).sort();
        const de = (s) => Object.keys(esperado).filter((k) => esperado[k] === s).sort();
        assert.deepStrictEqual(await por('vencido'), de('vencido'));
        assert.ok((await por('vencido')).length === 4, 'quatro atrasadas na fixture (a parcial de ontem inclusive, B1897)');
        assert.deepStrictEqual(await por('pendente'), de('pendente'));
        assert.deepStrictEqual(await por(quitado), [`${rota}-ONTEM-QUITADO`]);
        assert.deepStrictEqual(await por('parcial'), [`${rota}-AMANHA-PARCIAL`]);
      });

      // eslint-disable-next-line no-await-in-loop
      await test(`${rota}: a busca e o periodo continuam valendo junto com o filtro (ordem por vencimento)`, async () => {
        const r = await request(app).get(url).query({ periodo: 'todos', status: 'vencido', search: 'hora' });
        assert.deepStrictEqual(r.body.map((c) => c.descricao), [`${rota}-ONTEM-HORA`]);
        const mes = await request(app).get(url).query({ periodo: 'mes', status: 'pendente' });
        assert.ok(mes.body.every((c) => String(c.data_vencimento) >= '2026-12-01'), JSON.stringify(mes.body));
        assert.ok(mes.body.some((c) => c.descricao === `${rota}-HOJE-PEND`), 'a de hoje entra no mes');
        const todos = await request(app).get(url).query({ periodo: 'todos', status: 'pendente' });
        const venc = todos.body.map((c) => c.data_vencimento).filter((v) => v);
        assert.deepStrictEqual(venc, [...venc].sort());
      });
    }
  } finally {
    diaLocal.hojeLocalISO = original;
    diaLocal.inicioDoPeriodoLocalISO = originalPeriodo;
    await close();
  }
  terminou = true;
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
