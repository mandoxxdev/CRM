/**
 * Etapa 314 (RN-314.01..06, B121) — a OS diz de onde veio: venda, avulsa ou interna.
 *
 * Pedido do cliente (03/12/2026): "Considerar OS originadas de vendas, OS avulsas e OS internas da empresa." Ate aqui so o
 * `proposta_id` preenchido indicava venda.
 *
 * Como se prova: o servico `services/osOrigem.js` por unidade, e o `index.js` de verdade numa pasta vazia (por spawn — molde
 * osGravaFormularioDetalhado.api.test.js), pelas rotas POST/PUT/GET de /api/operacional/ordens-servico. O legado (RN-314.05) e
 * provado como acontece em producao: linhas gravadas sem origem (como antes da coluna existir) e o servidor sobe DE NOVO.
 * Plano: docs/superpowers/plans/2026-12-10-compras-etapa314-origem-da-os.md
 * Executar: cd server && node tests/api/osOrigem.api.test.js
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

let servico = null;
try { servico = require('../../services/osOrigem'); } catch (e) { /* vermelho por cenario, abaixo */ }
function svc() { assert.ok(servico, 'services/osOrigem.js nao existe'); return servico; }

const MSG = 'Origem da OS inválida: use venda, avulsa ou interna.';

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

let porta; let filho = null; let pasta; let logArq; let saiu = null;
async function j(m, u, tok, body) {
  const headers = { ...(tok ? { Authorization: 'Bearer ' + tok } : {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(`http://127.0.0.1:${porta}/api${u}`, { method: m, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  let x = await r.text(); try { x = JSON.parse(x); } catch (e) { /* sem JSON */ }
  return [r.status, x];
}
function portaLivre() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}
const SEED = { email: 'e314osseed@t.com', senha: 'E314osseed!senha' };
process.on('exit', () => { try { if (filho) filho.kill(); } catch (e) { /* ja saiu */ } });

async function subir() {
  logArq = path.join(pasta, 'index.log');
  porta = await portaLivre();
  if (porta === 5000) porta = await portaLivre();
  const env = { ...process.env };
  for (const k of ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET', 'API_URL',
    'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'FALHA_SQL_INJETADA', 'FALHA_SQL_MSG', 'FALHA_SQL_METODOS', 'FALHA_SQL_PULAR', 'FALHA_SQL_MSGS', 'PROPOSTAS_PORTAO_DE_MODULO', 'RATE_LIMIT_WINDOW_MS']) delete env[k];
  Object.assign(env, { CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: SEED.email, SEED_ADMIN_PASSWORD: SEED.senha, RATE_LIMIT_MAX: '100000' });
  const out = fs.openSync(logArq, 'a');
  saiu = null;
  const inicioDoLog = fs.existsSync(logArq) ? fs.readFileSync(logArq, 'utf8').length : 0;
  filho = spawn(process.execPath, ['-r', path.join(__dirname, '..', 'helpers', 'morreComOPai.js'), 'index.js'], {
    cwd: SERVER_DIR, env, stdio: ['pipe', out, out], windowsHide: true,
  });
  filho.on('exit', (code) => { saiu = code; });
  const fim = Date.now() + 60000;
  while (Date.now() < fim) {
    if (saiu !== null) throw new Error(`o index.js saiu cedo (codigo ${saiu})`);
    try {
      const [s, x] = await j('POST', '/auth/login', null, SEED);
      if (s === 200 && x && x.token) {
        const ate = Date.now() + 30000;
        while (Date.now() < ate && !/Banco de dados totalmente inicializado/.test(fs.readFileSync(logArq, 'utf8').slice(inicioDoLog))) await pausa(200);
        await pausa(1500);
        return x.token;
      }
    } catch (e) { /* ainda subindo */ }
    await pausa(200);
  }
  throw new Error('o index.js nao ficou pronto em 60 s');
}
async function descer() {
  if (filho && saiu === null) {
    const morreu = new Promise((r) => filho.once('exit', r));
    filho.kill();
    await Promise.race([morreu, pausa(10000)]);
  }
  filho = null;
}

let banco = null;
const run = (sql, p = []) => new Promise((res, rej) => banco.run(sql, p, function feito(e) { if (e) rej(e); else res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => banco.get(sql, p, (e, r) => (e ? rej(e) : res(r))));
const origemDa = async (id) => (await get('SELECT origem FROM ordens_servico WHERE id = ?', [id])).origem;

const ctx = { seq: 0 };
const corpo = (extra = {}) => ({
  numero_os: `OS-314-${++ctx.seq}`, tipo_os: 'fabricacao', prioridade: 'normal', status: 'pendente', data_abertura: '2031-03-01', ...extra,
});
async function criar(extra) {
  const [s, x] = await j('POST', '/operacional/ordens-servico', ctx.T, corpo(extra));
  assert.strictEqual(s, 200, JSON.stringify(x));
  return x.id;
}
async function novaProposta() {
  const n = `PROP-314-${++ctx.seq}`;
  return (await run('INSERT INTO propostas (numero_proposta, titulo) VALUES (?, ?)', [n, 'Proposta de prova'])).lastID;
}

// ── Unidade: o servico
test('[servico] os tres valores e a mensagem literal', () => {
  assert.deepStrictEqual(svc().ORIGENS_OS, ['venda', 'avulsa', 'interna']);
  assert.strictEqual(svc().MSG_ORIGEM_INVALIDA, MSG);
});

test('[RN-314.01/.02] valores aceitos (caixa e espacos tolerados) e recusados', () => {
  const f = (o, criando = true) => svc().origemDoCorpo({ origem: o }, { criando });
  assert.deepStrictEqual(f('venda'), { valor: 'venda' });
  assert.deepStrictEqual(f(' Interna '), { valor: 'interna' });
  assert.deepStrictEqual(f('AVULSA', false), { valor: 'avulsa' });
  for (const ruim of ['externa', 'vendas', 5, true, ['venda'], { v: 1 }]) {
    assert.deepStrictEqual(f(ruim), { erro: MSG }, JSON.stringify(ruim));
    assert.deepStrictEqual(f(ruim, false), { erro: MSG }, JSON.stringify(ruim));
  }
});

test('[RN-314.03] criando sem origem: venda com proposta_id, avulsa sem', () => {
  const f = (c) => svc().origemDoCorpo(c, { criando: true });
  assert.deepStrictEqual(f({ proposta_id: 12 }), { valor: 'venda' });
  assert.deepStrictEqual(f({ proposta_id: '12', origem: '' }), { valor: 'venda' });
  assert.deepStrictEqual(f({ proposta_id: null, origem: null }), { valor: 'avulsa' });
  assert.deepStrictEqual(f({}), { valor: 'avulsa' });
  assert.deepStrictEqual(f(undefined), { valor: 'avulsa' });
  // a origem escolhida vale mais que o padrao
  assert.deepStrictEqual(f({ proposta_id: 12, origem: 'interna' }), { valor: 'interna' });
});

test('[RN-314.04] editando sem origem (ausente, null ou vazia): manter', () => {
  for (const c of [{}, { origem: null }, { origem: '' }, { origem: '  ' }, { proposta_id: 5 }]) {
    assert.deepStrictEqual(svc().origemDoCorpo(c, { criando: false }), { manter: true }, JSON.stringify(c));
  }
});

// ── Pela rota real
test('[RN-314.01] POST grava cada uma das tres origens; GET /:id e a lista da Fabrica devolvem a origem', async () => {
  const ids = {};
  for (const o of ['venda', 'avulsa', 'interna']) {
    ids[o] = await criar({ origem: o });
    assert.strictEqual(await origemDa(ids[o]), o);
  }
  const [, um] = await j('GET', `/operacional/ordens-servico/${ids.interna}`, ctx.T);
  assert.strictEqual(um.origem, 'interna');
  const [s, lista] = await j('GET', '/operacional/ordens-servico', ctx.T);
  assert.strictEqual(s, 200);
  assert.strictEqual(lista.find((l) => l.id === ids.venda).origem, 'venda');
});

test('[RN-314.02] POST com origem invalida: 400 com a mensagem literal e nada gravado', async () => {
  for (const ruim of ['externa', 7]) {
    const c = corpo({ origem: ruim });
    const [s, x] = await j('POST', '/operacional/ordens-servico', ctx.T, c);
    assert.strictEqual(s, 400, JSON.stringify(x));
    assert.strictEqual(x.error, MSG);
    assert.strictEqual(await get('SELECT id FROM ordens_servico WHERE numero_os = ?', [c.numero_os]), undefined);
  }
});

test('[RN-314.03] POST sem origem: com proposta_id nasce venda (o Comercial), sem proposta nasce avulsa', async () => {
  const prop = await novaProposta();
  assert.strictEqual(await origemDa(await criar({ proposta_id: prop })), 'venda');
  assert.strictEqual(await origemDa(await criar({})), 'avulsa');
  assert.strictEqual(await origemDa(await criar({ origem: '' })), 'avulsa');
});

test('[RN-314.04] PUT sem origem mantem; com origem troca; invalida -> 400 e a coluna nao muda', async () => {
  const id = await criar({ origem: 'interna' });
  const base = { numero_os: (await get('SELECT numero_os FROM ordens_servico WHERE id = ?', [id])).numero_os, tipo_os: 'fabricacao',
    status: 'pendente', data_abertura: '2031-03-01' };
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${id}`, ctx.T, base))[0], 200);
  assert.strictEqual(await origemDa(id), 'interna', 'sem origem no corpo: manteve');
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${id}`, ctx.T, { ...base, origem: '' }))[0], 200);
  assert.strictEqual(await origemDa(id), 'interna', 'origem vazia: manteve');
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${id}`, ctx.T, { ...base, origem: 'venda' }))[0], 200);
  assert.strictEqual(await origemDa(id), 'venda', 'trocou');
  const [s, x] = await j('PUT', `/operacional/ordens-servico/${id}`, ctx.T, { ...base, origem: 'filial', descricao: 'NAO GRAVA' });
  assert.strictEqual(s, 400);
  assert.strictEqual(x.error, MSG);
  const linha = await get('SELECT origem, descricao FROM ordens_servico WHERE id = ?', [id]);
  assert.deepStrictEqual({ ...linha }, { origem: 'venda', descricao: null }, 'a recusa nao gravou nada');
});

test('[RN-314.05] legado: na subida, OS com proposta e sem origem vira venda; sem proposta fica sem origem (nao se adivinha)', async () => {
  const prop = await novaProposta();
  const comProposta = (await run(`INSERT INTO ordens_servico (numero_os, proposta_id, tipo_os, status, data_abertura)
    VALUES ('OS-314-LEG-1', ?, 'FABRICACAO', 'pendente', '2020-01-01')`, [prop])).lastID;
  const semProposta = (await run(`INSERT INTO ordens_servico (numero_os, tipo_os, status, data_abertura)
    VALUES ('OS-314-LEG-2', 'FABRICACAO', 'pendente', '2020-01-01')`)).lastID;
  // e uma OS com proposta que alguem marcou como interna: a subida nao a "corrige"
  const internaComProposta = await criar({ proposta_id: prop, origem: 'interna' });
  assert.strictEqual(await origemDa(comProposta), null, 'antes da subida, a linha antiga esta sem origem');

  await new Promise((r) => banco.close(r));
  banco = null;
  await descer();
  ctx.T = await subir();
  banco = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
  banco.configure('busyTimeout', 15000);

  const ate = Date.now() + 15000;
  while (Date.now() < ate && (await origemDa(comProposta)) !== 'venda') await pausa(200);
  assert.strictEqual(await origemDa(comProposta), 'venda');
  assert.strictEqual(await origemDa(semProposta), null);
  assert.strictEqual(await origemDa(internaComProposta), 'interna');
  const [, g] = await j('GET', `/operacional/ordens-servico/${semProposta}`, ctx.T);
  assert.strictEqual(g.origem, null, 'a tela recebe null e mostra "Não informada"');
});

(async () => {
  console.log('\n=== Etapa 314: a origem da OS (venda, avulsa ou interna) ===\n');
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'e314-os-'));
  try {
    ctx.T = await subir();
    banco = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
    banco.configure('busyTimeout', 15000);
    for (const [name, fn] of testes) {
      try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } catch (e) {
    failed++; console.error(`  ✗ subida: ${e.message}`);
    try { console.error(fs.readFileSync(logArq, 'utf8').split('\n').slice(-30).join('\n')); } catch (x) { /* sem log */ }
  } finally {
    if (banco) await new Promise((r) => banco.close(r));
    await descer();
    try { fs.rmSync(pasta, { recursive: true, force: true }); } catch (e) { /* windows segura */ }
  }
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})();
