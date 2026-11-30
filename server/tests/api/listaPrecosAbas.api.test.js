/**
 * Lista de Precos com abas (30/11/2026: "vou subir uma planilha, mas tem que ser algo super profissional: tem que ter abas"). A tela le
 * TODAS as abas da planilha e manda `abas: [{ nome, colunas, linhas }]` (linhas como listas de valores). Antes, so a primeira aba entrava.
 *
 *   LA-01 criar com abas: o total, as abas no detalhe (nome, colunas, total), cada linha com a sua aba, na ordem
 *   LA-02 itens: `aba` filtra; sem ela, todas (cada item diz a aba); a busca vale nas duas
 *   LA-03 a lista do formato de antes (colunas/itens) continua: uma aba so, sem nome; aba vazia na planilha fica de fora
 *   LA-04 recusas: abas sem colunas/linhas -> 400; nenhuma linha -> 400
 *
 * Executar: cd server && node tests/api/listaPrecosAbas.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3');

const SERVER_DIR = path.join(__dirname, '..', '..');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

let porta; let filho = null; let saiu = null;
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'lista-abas-'));
const SEED = { email: 'laseed@t.com', senha: 'LaSeed!senha123' };
process.on('exit', () => { try { if (filho) filho.kill(); } catch (e) { /* ja saiu */ } });

async function req(m, u, tok, body) {
  const r = await fetch(`http://127.0.0.1:${porta}/api${u}`, {
    method: m, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000),
  });
  let json = null; try { json = await r.json(); } catch (e) { /* sem corpo */ }
  return { status: r.status, json };
}
function portaLivre() {
  return new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
}
async function subir() {
  const logArq = path.join(pasta, 'index.log');
  porta = await portaLivre();
  const env = { ...process.env };
  for (const k of ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET', 'API_URL', 'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'FALHA_SQL_INJETADA', 'RATE_LIMIT_WINDOW_MS', 'TZ', 'RELOGIO_ADIANTADO_MS']) delete env[k];
  Object.assign(env, { CAMBIO_PTAX_URL: 'http://127.0.0.1:9/ptax', CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: SEED.email, SEED_ADMIN_PASSWORD: SEED.senha, RATE_LIMIT_MAX: '100000' });
  const out = fs.openSync(logArq, 'a');
  filho = spawn(process.execPath, ['-r', path.join(__dirname, '..', 'helpers', 'morreComOPai.js'), 'index.js'], { cwd: SERVER_DIR, env, stdio: ['pipe', out, out], windowsHide: true });
  filho.on('exit', (code) => { saiu = code; });
  const fim = Date.now() + 180000;
  while (Date.now() < fim) {
    if (saiu !== null) throw new Error(`o index.js saiu cedo (codigo ${saiu})`);
    try {
      const r = await fetch(`http://127.0.0.1:${porta}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(SEED), signal: AbortSignal.timeout(5000),
      });
      const x = await r.json().catch(() => null);
      if (r.status === 200 && x && x.token) {
        const ate = Date.now() + 30000;
        while (Date.now() < ate && !/Banco de dados totalmente inicializado/.test(fs.readFileSync(logArq, 'utf8'))) await pausa(200);
        await pausa(1500);
        return x.token;
      }
    } catch (e) { /* ainda subindo */ }
    await pausa(300);
  }
  throw new Error('o index.js nao ficou pronto em 180 s');
}
let arquivo;
const run = (sql, p = []) => new Promise((res, rej) => arquivo.run(sql, p, function feito(e) { if (e) rej(e); else res(this); }));
const all = (sql, p = []) => new Promise((res, rej) => arquivo.all(sql, p, (e, r) => (e ? rej(e) : res(r))));
let n = 0;
const ctx = {};
async function inserir(tabela, campos) {
  const cols = await all(`PRAGMA table_info(${tabela})`);
  const dados = { ...campos };
  for (const c of cols) {
    if (c.pk || !c.notnull || c.dflt_value !== null || c.name in dados) continue;
    dados[c.name] = /INT|REAL|NUM/i.test(c.type) ? 1 : `cb-${++n}`;
  }
  const k = Object.keys(dados);
  return (await run(`INSERT INTO ${tabela} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`, Object.values(dados))).lastID;
}

let token;
const ABAS = [
  { nome: 'Moinhos', colunas: ['CODIGO', 'DESCRICAO', 'PRECO'], linhas: [['M1', 'MOINHO DE ESFERAS 500 L', '120.000,00'], ['M2', 'MOINHO VERTICAL', '98.500,00']] },
  { nome: 'Pecas', colunas: ['REF', 'PECA', 'VALOR', 'UN'], linhas: [['P1', 'ROLAMENTO 6205', '85,00', 'PC'], ['P2', 'SELO MECANICO', '1.250,00', 'PC'], ['P3', 'CORREIA B-52', '64,90', 'PC']] },
  { nome: 'Vazia', colunas: ['A'], linhas: [] },
];

test('LA-01 criar com abas: total, abas no detalhe, cada linha com a sua aba', async () => {
  token = await subir();
  arquivo = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
  arquivo.configure('busyTimeout', 15000);
  const r = await req('POST', '/comercial/listas-precos', token, { nome: 'TABELA 2026', arquivo_nome: 'tabela.xlsx', abas: ABAS });
  assert.strictEqual(r.status, 201, JSON.stringify(r.json));
  assert.strictEqual(r.json.total_itens, 5);
  const d = await req('GET', `/comercial/listas-precos/${r.json.id}`, token);
  assert.deepStrictEqual(d.json.abas, [
    { nome: 'Moinhos', colunas: ['CODIGO', 'DESCRICAO', 'PRECO'], total: 2 },
    { nome: 'Pecas', colunas: ['REF', 'PECA', 'VALOR', 'UN'], total: 3 },
  ], 'a aba vazia fica de fora; as outras com as suas colunas');
  const linhas = await all('SELECT aba, dados FROM listas_precos_itens WHERE lista_id = ? ORDER BY id', [r.json.id]);
  assert.deepStrictEqual(linhas.map((l) => [l.aba, Object.values(JSON.parse(l.dados))[0]]), [['Moinhos', 'M1'], ['Moinhos', 'M2'], ['Pecas', 'P1'], ['Pecas', 'P2'], ['Pecas', 'P3']]);
  ctx.id = r.json.id;
});

test('LA-02 itens: aba filtra; sem aba, todas com a aba de cada uma; a busca vale nas duas', async () => {
  const pecas = await req('GET', `/comercial/listas-precos/${ctx.id}/itens?aba=Pecas`, token);
  assert.deepStrictEqual([pecas.json.total, pecas.json.itens.map((i) => i.REF)], [3, ['P1', 'P2', 'P3']]);
  assert.deepStrictEqual(Object.keys(pecas.json.itens[0]).filter((k) => !k.startsWith('_')), ['REF', 'PECA', 'VALOR', 'UN'], 'as colunas da aba, sem as das outras');
  const todas = await req('GET', `/comercial/listas-precos/${ctx.id}/itens`, token);
  assert.deepStrictEqual(todas.json.itens.map((i) => i._aba), ['Moinhos', 'Moinhos', 'Pecas', 'Pecas', 'Pecas']);
  const buscaTodas = await req('GET', `/comercial/listas-precos/${ctx.id}/itens?q=${encodeURIComponent('moinho')}`, token);
  assert.deepStrictEqual(buscaTodas.json.itens.map((i) => i.CODIGO), ['M1', 'M2']);
  const buscaNaAba = await req('GET', `/comercial/listas-precos/${ctx.id}/itens?aba=Pecas&q=${encodeURIComponent('moinho')}`, token);
  assert.strictEqual(buscaNaAba.json.total, 0);
});

test('LA-03 formato de antes: uma aba so, sem nome; os itens sem aba', async () => {
  const r = await req('POST', '/comercial/listas-precos', token, { nome: 'ANTIGA', colunas: ['C', 'D'], itens: [{ C: '1', D: 'x' }, { C: '2', D: 'y' }] });
  assert.strictEqual(r.status, 201, JSON.stringify(r.json));
  const d = await req('GET', `/comercial/listas-precos/${r.json.id}`, token);
  assert.deepStrictEqual(d.json.abas, [{ nome: null, colunas: ['C', 'D'], total: 2 }]);
  const it = await req('GET', `/comercial/listas-precos/${r.json.id}/itens`, token);
  assert.deepStrictEqual(it.json.itens.map((i) => [i.C, i._aba]), [['1', null], ['2', null]]);
});

// 30/11/2026: "devo poder apertar um botao para ocultar alguma coluna" — gravado na lista, vale para todos.
test('LA-05 colunas ocultas por aba: grava, volta no detalhe, so colunas da aba, pelo menos uma a vista', async () => {
  const r = await req('PUT', `/comercial/listas-precos/${ctx.id}/ocultas`, token, { aba: 'Pecas', ocultas: ['UN', 'VALOR', 'NAO_EXISTE'] });
  assert.deepStrictEqual([r.status, r.json], [200, { aba: 'Pecas', ocultas: ['UN', 'VALOR'] }], JSON.stringify(r.json));
  const d = await req('GET', `/comercial/listas-precos/${ctx.id}`, token);
  assert.deepStrictEqual(d.json.abas.find((a) => a.nome === 'Pecas').ocultas, ['UN', 'VALOR']);
  assert.strictEqual(d.json.abas.find((a) => a.nome === 'Moinhos').ocultas, undefined, 'a outra aba nao muda');
  const todas = await req('PUT', `/comercial/listas-precos/${ctx.id}/ocultas`, token, { aba: 'Pecas', ocultas: ['REF', 'PECA', 'VALOR', 'UN'] });
  assert.strictEqual(todas.status, 400);
  const mostrar = await req('PUT', `/comercial/listas-precos/${ctx.id}/ocultas`, token, { aba: 'Pecas', ocultas: [] });
  assert.deepStrictEqual(mostrar.json.ocultas, []);
  assert.strictEqual((await req('PUT', `/comercial/listas-precos/${ctx.id}/ocultas`, token, { aba: 'Nao existe', ocultas: [] })).status, 404);
  assert.strictEqual((await req('PUT', `/comercial/listas-precos/${ctx.id}/ocultas`, token, { aba: 'Pecas', ocultas: 'UN' })).status, 400);
});

test('LA-06 lista do formato de antes (sem abas): a aba unica (aba null) tambem oculta', async () => {
  const r = await req('POST', '/comercial/listas-precos', token, { nome: 'ANTIGA 2', colunas: ['C', 'D'], itens: [{ C: '1', D: 'x' }] });
  const o = await req('PUT', `/comercial/listas-precos/${r.json.id}/ocultas`, token, { aba: null, ocultas: ['D'] });
  assert.deepStrictEqual([o.status, o.json.ocultas], [200, ['D']], JSON.stringify(o.json));
  const d = await req('GET', `/comercial/listas-precos/${r.json.id}`, token);
  assert.deepStrictEqual(d.json.abas, [{ nome: null, colunas: ['C', 'D'], total: 1, ocultas: ['D'] }]);
});

test('LA-04 recusas', async () => {
  assert.strictEqual((await req('POST', '/comercial/listas-precos', token, { nome: 'X', abas: [{ nome: 'a', colunas: ['A'] }] })).status, 400);
  assert.strictEqual((await req('POST', '/comercial/listas-precos', token, { nome: 'X', abas: [] })).status, 400);
  assert.strictEqual((await req('POST', '/comercial/listas-precos', token, { nome: 'X', abas: [{ nome: 'a', colunas: ['A'], linhas: [] }] })).status, 400);
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); passed++; console.log('  ✓ ' + nome); } catch (e) { failed++; console.log('  ✗ ' + nome + '\n      ' + (e && e.message)); }
  }
  if (filho && saiu === null) { const morreu = new Promise((r) => filho.once('exit', r)); filho.kill(); await Promise.race([morreu, pausa(10000)]); }
  try { if (arquivo) arquivo.close(); fs.rmSync(pasta, { recursive: true, force: true }); } catch (e) { /* windows segura o arquivo */ }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
