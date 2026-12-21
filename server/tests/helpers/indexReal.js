/**
 * Sobe o `index.js` de verdade num processo filho, com pasta de dados temporaria e porta livre, para os testes que precisam do servidor
 * inteiro. Nunca usa `server/data`. O filho morre com o pai (morreComOPai).
 */
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3');

const SERVER_DIR = path.join(__dirname, '..', '..');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const LIMPAR = ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET', 'API_URL', 'BACKUP_TOKEN',
  'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'PROPOSTAS_PORTAO_DE_MODULO', 'RATE_LIMIT_WINDOW_MS', 'RATE_LIMIT_MAX'];

function portaLivre() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

async function subirIndex(extraEnv = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-indexreal-'));
  const porta = await portaLivre();
  const seed = { email: 'seedreal@t.com', senha: 'Seed!real123' };
  const env = { ...process.env };
  LIMPAR.forEach((k) => delete env[k]);
  Object.assign(env, { CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: seed.email, SEED_ADMIN_PASSWORD: seed.senha,
    RATE_LIMIT_MAX: '100000', SMTP_HOST: '127.0.0.1' }, extraEnv);
  const log = path.join(pasta, 'index.log');
  const out = fs.openSync(log, 'a');
  const filho = spawn(process.execPath, ['-r', path.join(__dirname, 'morreComOPai.js'), 'index.js'], {
    cwd: SERVER_DIR, env, stdio: ['pipe', out, out], windowsHide: true,
  });
  let saiu = null;
  filho.on('exit', (c) => { saiu = c; });
  process.on('exit', () => { try { filho.kill(); } catch (_) { /* ja saiu */ } });

  const pedir = async (metodo, url, { token, body, headers = {}, bruto = false, ms = 30000 } = {}) => {
    const h = { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers };
    let corpo;
    if (body instanceof FormData) corpo = body;
    else if (body !== undefined) { h['Content-Type'] = 'application/json'; corpo = JSON.stringify(body); }
    const r = await fetch(`http://127.0.0.1:${porta}${url}`, { method: metodo, headers: h, body: corpo, signal: AbortSignal.timeout(ms) });
    const buf = Buffer.from(await r.arrayBuffer());
    let dados = buf;
    if (!bruto) { dados = buf.toString('utf8'); try { dados = JSON.parse(dados); } catch (_) { /* nao e JSON */ } }
    return { status: r.status, body: dados, headers: r.headers };
  };

  const fim = Date.now() + 90000;
  let token = null;
  while (Date.now() < fim && !token) {
    if (saiu !== null) throw new Error(`index.js saiu com ${saiu}: ${fs.readFileSync(log, 'utf8').slice(-2000)}`);
    try {
      if (/Banco de dados totalmente inicializado/.test(fs.readFileSync(log, 'utf8'))) {
        const r = await pedir('POST', '/api/auth/login', { body: { email: seed.email, senha: seed.senha } });
        if (r.status === 200) token = r.body.token;
      }
    } catch (_) { /* ainda subindo */ }
    if (!token) await pausa(300);
  }
  if (!token) throw new Error('index.js nao subiu: ' + fs.readFileSync(log, 'utf8').slice(-2000));

  const db = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
  db.configure('busyTimeout', 10000);
  // As tabelas de perfil nascem depois do aviso de "inicializado"; sem elas todo pedido de quem nao e administrador da 500.
  for (let i = 0; i < 100; i += 1) {
    const n = await new Promise((ok) => db.get("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('perfil_almoxarifado_usuario', 'perfil_frota_usuario')", (e, r) => ok(r ? r.n : 0)));
    if (n === 2) break;
    await pausa(200);
  }
  return {
    pasta, porta, token, seed, pedir, pausa,
    log: () => fs.readFileSync(log, 'utf8'),
    run: (sql, p = []) => new Promise((ok, no) => db.run(sql, p, function (e) { return e ? no(e) : ok(this); })),
    get: (sql, p = []) => new Promise((ok, no) => db.get(sql, p, (e, r) => (e ? no(e) : ok(r)))),
    entrar: (email, senha, headers) => pedir('POST', '/api/auth/login', { body: { email, senha }, headers }),
    async parar() {
      await new Promise((ok) => db.close(ok));
      if (saiu === null) { const p = new Promise((ok) => filho.once('exit', ok)); filho.kill(); await p; }
      for (let i = 0; i < 10; i += 1) {
        try { fs.rmSync(pasta, { recursive: true, force: true }); break; } catch (_) { await pausa(300); }
      }
    },
  };
}

module.exports = { subirIndex, pausa };
