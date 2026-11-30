/**
 * Etapa 282 (nucleo/Comercial) — salvar ou excluir um cliente, uma oportunidade ou uma atividade que nao existe responde 404 com a frase
 * clara, em vez de "sucesso" sem gravar nada (D (138)). Pelo `index.js` de verdade (pasta vazia): as rotas moram no index.js, que o
 * `testApp.js` nao carrega; o login e o portao (`exigirComercialNasPropostas`) rodam de verdade.
 *
 *   RN-282.01  PUT /api/clientes/:id inexistente -> 404 "Cliente não encontrado"; nada gravado. Existente: 200 como antes.
 *   RN-282.02  PUT /api/oportunidades/:id inexistente -> 404 "Oportunidade não encontrada". Existente: 200.
 *   RN-282.03  DELETE /api/clientes/:id (desativar) e DELETE /api/oportunidades/:id inexistentes -> 404 com as mesmas frases.
 *              Existente: 200 (o cliente ja inativo continua 200: a linha existe).
 *   RN-282.04  PUT e DELETE /api/atividades/:id inexistentes -> 404 "Atividade não encontrada". Existente: 200.
 *   RN-282.05  a ordem: o obrigatorio vazio (400, Etapa 138) vem antes do 404 (a validacao nao le o banco).
 *
 * Plano: docs/superpowers/plans/2026-11-30-almoxarifado-etapa282-salvar-cliente-ou-oportunidade-que-nao-existe.md
 * Molde: putParcialMantem.api.test.js (Etapa 138).
 * Executar: cd server && node tests/api/salvarCadastroQueNaoExiste.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3');

const SERVER_DIR = path.join(__dirname, '..', '..');
const L_CLIENTE = 'Cliente não encontrado';
const L_OPORTUNIDADE = 'Oportunidade não encontrada';
const L_ATIVIDADE = 'Atividade não encontrada';
const L_RAZAO = 'Razão social é obrigatória';
const L_TITULO = 'Título é obrigatório';
const NAO_EXISTE = 999282;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

// ── o servidor real ───────────────────────────────────────────────────────────────────────
let porta; let filho = null; let pasta; let logArq; let saiu = null;
async function j(m, u, tok, body) {
  const r = await fetch(`http://127.0.0.1:${porta}/api${u}`, {
    method: m,
    headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  let x = null; try { x = await r.json(); } catch (e) { /* sem corpo */ }
  return [r.status, x];
}
function portaLivre() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}
const SEED = { email: 'e282seed@t.com', senha: 'E282seed!senha' };
process.on('exit', () => { try { if (filho) filho.kill(); } catch (e) { /* ja saiu */ } });

async function subir() {
  logArq = path.join(pasta, 'index.log');
  porta = await portaLivre();
  if (porta === 5000) porta = await portaLivre();
  const env = { ...process.env };
  for (const k of ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET',
    'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'FALHA_SQL_INJETADA', 'RATE_LIMIT_WINDOW_MS']) delete env[k];
  Object.assign(env, { CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: SEED.email, SEED_ADMIN_PASSWORD: SEED.senha, RATE_LIMIT_MAX: '100000' });
  const out = fs.openSync(logArq, 'a');
  saiu = null;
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
        while (Date.now() < ate && !fs.readFileSync(logArq, 'utf8').includes('Banco de dados totalmente inicializado')) await pausa(200);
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

// ── o arquivo, por fora ───────────────────────────────────────────────────────────────────
let cru = null;
const all = (sql, p = []) => new Promise((res, rej) => cru.all(sql, p, (e, r) => (e ? rej(e) : res(r))));
const get = async (sql, p = []) => (await all(sql, p))[0];
const conta = async (tabela) => (await get(`SELECT COUNT(*) n FROM ${tabela}`)).n;
const ctx = { n: 0 };

/** 404 com a frase literal e a tabela do mesmo tamanho (nada criado). */
async function recusa404(m, u, corpo, frase, tabela) {
  const antes = await conta(tabela);
  const r = await j(m, u, ctx.T, corpo);
  assert.strictEqual(r[0], 404, `${m} ${u} -> ${r[0]} ${JSON.stringify(r[1])}`);
  assert.deepStrictEqual(r[1], { error: frase }, `${m} ${u}`);
  assert.strictEqual(await conta(tabela), antes, `${m} ${u} mudou a contagem de ${tabela}`);
}

async function novoCliente() {
  const [s, c] = await j('POST', '/clientes', ctx.T, { razao_social: `Cli 282 ${++ctx.n}`, cidade: 'Sao Paulo', estado: 'SP' });
  assert.strictEqual(s, 200, JSON.stringify(c));
  return c.id;
}
async function novaOportunidade(clienteId) {
  const [s, o] = await j('POST', '/oportunidades', ctx.T, { cliente_id: clienteId, titulo: `Op 282 ${++ctx.n}`, etapa: 'prospeccao' });
  assert.strictEqual(s, 200, JSON.stringify(o));
  return o.id;
}
async function novaAtividade(clienteId) {
  const [s, a] = await j('POST', '/atividades', ctx.T, { cliente_id: clienteId, titulo: `At 282 ${++ctx.n}`, tipo: 'ligacao', prioridade: 'media', status: 'pendente' });
  assert.strictEqual(s, 200, JSON.stringify(a));
  return a.id;
}

// ── RN-282.01 ─────────────────────────────────────────────────────────────────────────────
test('[RN-282.01] PUT cliente que nao existe -> 404 "Cliente não encontrado", nada criado; o que existe continua 200 e grava', async () => {
  await recusa404('PUT', `/clientes/${NAO_EXISTE}`, { razao_social: 'Fantasma', telefone: '1' }, L_CLIENTE, 'clientes');
  await recusa404('PUT', `/clientes/${NAO_EXISTE}`, {}, L_CLIENTE, 'clientes');
  const c = await novoCliente();
  const r = await j('PUT', `/clientes/${c}`, ctx.T, { telefone: '(11) 2828-2828' });
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Cliente atualizado com sucesso' });
  assert.strictEqual((await get('SELECT telefone FROM clientes WHERE id = ?', [c])).telefone, '(11) 2828-2828');
  const vazio = await j('PUT', `/clientes/${c}`, ctx.T, {});
  assert.strictEqual(vazio[0], 200, 'PUT {} num cliente que existe continua 200 (so o updated_at muda)');
});

// ── RN-282.02 ─────────────────────────────────────────────────────────────────────────────
test('[RN-282.02] PUT oportunidade que nao existe -> 404 "Oportunidade não encontrada"; a que existe continua 200 e grava', async () => {
  await recusa404('PUT', `/oportunidades/${NAO_EXISTE}`, { titulo: 'Fantasma', etapa: 'fechamento' }, L_OPORTUNIDADE, 'oportunidades');
  const o = await novaOportunidade(await novoCliente());
  const r = await j('PUT', `/oportunidades/${o}`, ctx.T, { etapa: 'negociacao' });
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Oportunidade atualizada com sucesso' });
  assert.strictEqual((await get('SELECT etapa FROM oportunidades WHERE id = ?', [o])).etapa, 'NEGOCIACAO');
});

// ── RN-282.03 ─────────────────────────────────────────────────────────────────────────────
test('[RN-282.03] DELETE cliente e oportunidade que nao existem -> 404; os que existem: 200 (cliente ja inativo continua 200)', async () => {
  await recusa404('DELETE', `/clientes/${NAO_EXISTE}`, undefined, L_CLIENTE, 'clientes');
  await recusa404('DELETE', `/oportunidades/${NAO_EXISTE}`, undefined, L_OPORTUNIDADE, 'oportunidades');
  const c = await novoCliente();
  let r = await j('DELETE', `/clientes/${c}`, ctx.T);
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Cliente desativado com sucesso' });
  assert.strictEqual((await get('SELECT status FROM clientes WHERE id = ?', [c])).status, 'inativo');
  r = await j('DELETE', `/clientes/${c}`, ctx.T);
  assert.strictEqual(r[0], 200, `desativar de novo um cliente ja inativo: ${r[0]} ${JSON.stringify(r[1])}`);
  const o = await novaOportunidade(c);
  r = await j('DELETE', `/oportunidades/${o}`, ctx.T);
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Oportunidade excluída com sucesso' });
  assert.strictEqual(await get('SELECT id FROM oportunidades WHERE id = ?', [o]), undefined, 'a oportunidade nao foi excluida');
  await recusa404('DELETE', `/oportunidades/${o}`, undefined, L_OPORTUNIDADE, 'oportunidades');
});

// ── RN-282.04 ─────────────────────────────────────────────────────────────────────────────
test('[RN-282.04] PUT e DELETE atividade que nao existe -> 404 "Atividade não encontrada"; a que existe: 200', async () => {
  await recusa404('PUT', `/atividades/${NAO_EXISTE}`, { titulo: 'Fantasma', tipo: 'ligacao', prioridade: 'media', status: 'pendente' }, L_ATIVIDADE, 'atividades');
  await recusa404('DELETE', `/atividades/${NAO_EXISTE}`, undefined, L_ATIVIDADE, 'atividades');
  const a = await novaAtividade(await novoCliente());
  let r = await j('PUT', `/atividades/${a}`, ctx.T, { titulo: 'At 282 editada', tipo: 'ligacao', prioridade: 'alta', status: 'pendente' });
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Atividade atualizada com sucesso' });
  assert.strictEqual((await get('SELECT titulo FROM atividades WHERE id = ?', [a])).titulo, 'AT 282 EDITADA');
  r = await j('DELETE', `/atividades/${a}`, ctx.T);
  assert.strictEqual(r[0], 200, JSON.stringify(r[1]));
  assert.deepStrictEqual(r[1], { message: 'Atividade excluída com sucesso' });
  assert.strictEqual(await get('SELECT id FROM atividades WHERE id = ?', [a]), undefined, 'a atividade nao foi excluida');
});

// ── RN-282.05 ─────────────────────────────────────────────────────────────────────────────
test('[RN-282.05] o obrigatorio vazio (400) vem antes do 404', async () => {
  let r = await j('PUT', `/clientes/${NAO_EXISTE}`, ctx.T, { razao_social: '  ' });
  assert.deepStrictEqual([r[0], r[1]], [400, { error: L_RAZAO }]);
  r = await j('PUT', `/oportunidades/${NAO_EXISTE}`, ctx.T, { titulo: '' });
  assert.deepStrictEqual([r[0], r[1]], [400, { error: L_TITULO }]);
});

(async () => {
  console.log('\n=== Etapa 282 (nucleo/Comercial): salvar ou excluir cliente, oportunidade ou atividade que nao existe -> 404 ===\n');
  try {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'e282-404-'));
    ctx.T = await subir();
    cru = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
    cru.configure('busyTimeout', 15000);
    for (const [name, fn] of testes) {
      if (saiu !== null) { failed++; console.error(`  ✗ ${name}: o servidor caiu antes (codigo ${saiu})`); continue; }
      try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) {
        failed++; console.error(`  ✗ ${name}: ${String(e.message).replace(/\s*\n\s*/g, ' ')}`);
      }
    }
  } catch (e) { failed++; console.error('  ✗ preparo:', e.message); }
  if (cru) await new Promise((r) => cru.close(() => r()));
  await descer();
  try { fs.rmSync(pasta, { recursive: true, force: true }); } catch (e) { /* windows segura o arquivo */ }
  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
