/**
 * Login com limite de tentativas (services/limiteDeLogin.js) e limitador geral por usuario com a assinatura conferida.
 *
 *   (a) a regua: 10 falhas do mesmo e-mail + endereco -> recusa por 5 min; de outro endereco nunca recusa, so espera; o acerto zera; a
 *       memoria tem teto; falhas simultaneas contam todas
 *   (b) pelo `index.js`: 429 com a frase e o Retry-After; a pessoa entra de outro endereco; o acerto zera
 *   (c) e-mail ou senha que nao e texto -> 400, e o servidor responde
 *   (d) e-mail que nao existe e senha errada: a mesma resposta
 *   (e) limitador geral: so o token do proprio sistema escolhe o balde do usuario
 *
 * Executar: cd server && node tests/api/loginComLimite.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { subirIndex } = require('../helpers/indexReal');
const { criarLimiteDeLogin, enderecoDoLogin } = require('../../services/limiteDeLogin');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const MIN = 60000;

test('(a) a regua', () => {
  let t = 0;
  const l = criarLimiteDeLogin({ agora: () => t });
  const esperas = Array.from({ length: 10 }, () => l.tentar('a@x', '1').esperarMs);
  assert.deepStrictEqual(esperas, [0, 0, 0, 0, 0, 250, 500, 1000, 2000, 4000]);
  assert.strictEqual(l.tentar('A@x ', '1').recusadoPorMs, 5 * MIN, 'a 11a, com o mesmo e-mail escrito de outro jeito');
  t = 2 * MIN;
  assert.strictEqual(l.tentar('a@x', '1').recusadoPorMs, 3 * MIN, 'insistir nao estica a recusa');
  const outro = l.tentar('a@x', '2');
  assert.deepStrictEqual([outro.recusadoPorMs, outro.esperarMs], [undefined, 4000], 'de outro endereco: espera, nunca recusa');
  assert.strictEqual(l.tentar('b@x', '1').esperarMs, 0, 'outro e-mail no mesmo endereco');
  t = 5 * MIN;
  assert.strictEqual(l.tentar('a@x', '1').recusadoPorMs, undefined, 'passados os 5 minutos, uma nova chance');
  assert.strictEqual(l.tentar('a@x', '1').recusadoPorMs, 5 * MIN);
  t = 10 * MIN;
  l.tentar('a@x', '1').acertou();
  assert.strictEqual(l.tentar('a@x', '1').esperarMs, 0, 'o acerto zera as duas contas');
  t += 16 * MIN;
  for (let i = 0; i < 9; i += 1) l.tentar('c@x', '1');
  t += 15 * MIN + 1;
  assert.strictEqual(l.tentar('c@x', '1').esperarMs, 0, 'esquece depois de 15 minutos sem falha');
  const n = l.tentar('d@x', '1'); n.naoContar();
  const m = criarLimiteDeLogin({ maxChaves: 3 });
  for (let i = 0; i < 50; i += 1) m.tentar(`${i}@x`, String(i));
  assert.deepStrictEqual(m.tamanho(), [3, 3]);
  assert.strictEqual(enderecoDoLogin({ headers: { 'x-forwarded-for': '9.9.9.9, 1.2.3.4' }, ip: '::1' }), '1.2.3.4');
  assert.strictEqual(enderecoDoLogin({ headers: {}, ip: '::1' }), '::1');
});

test('(c) nao texto: 400', async () => {
  for (const [email, senha] of [[S.seed.email, 123], [S.seed.email, { a: 1 }], [S.seed.email, ['x']], [S.seed.email, true], [{ a: 1 }, 'x'], [[S.seed.email], S.seed.senha], [7, 'x']]) {
    const r = await S.pedir('POST', '/api/auth/login', { body: { email, senha }, ms: 5000 });
    assert.deepStrictEqual([r.status, r.body.error], [400, 'Email e senha inválidos: envie os dois como texto'], JSON.stringify([email, senha]));
  }
  assert.strictEqual((await S.pedir('POST', '/api/auth/login', { body: {} })).body.error, 'Email e senha são obrigatórios');
});

test('(d) e-mail que nao existe responde igual e demora parecido', async () => {
  const medir = async (e) => { const t = Date.now(); const r = await S.entrar(e, 'errada'); return [r.status, r.body.error, Date.now() - t]; };
  const [s1, e1] = await medir('ninguem@t.com'); const [s2, e2] = await medir(S.seed.email);
  assert.deepStrictEqual([s1, e1, s2, e2], [401, 'Email ou senha inválidos', 401, 'Email ou senha inválidos']);
  const a = []; const b = [];
  for (let i = 0; i < 4; i += 1) { a.push((await medir(`n${i}@t.com`))[2]); }
  for (let i = 0; i < 3; i += 1) { b.push((await medir(S.seed.email))[2]); }
  assert.ok(Math.min(...a) > Math.min(...b) / 3, `sem linha ${a} x com linha ${b}`);
  assert.strictEqual((await S.entrar(S.seed.email, S.seed.senha)).status, 200);
});

test('(b) recusa, outro endereco e o acerto', async () => {
  const x = (ip) => ({ 'x-forwarded-for': ip });
  const rs = await Promise.all(Array.from({ length: 12 }, () => S.entrar(S.seed.email, 'errada', x('10.0.0.1'))));
  const st = rs.map((r) => r.status).sort();
  assert.deepStrictEqual(st, [...Array(10).fill(401), 429, 429], 'simultaneas');
  const r = await S.entrar(S.seed.email, S.seed.senha, x('10.0.0.1'));
  assert.deepStrictEqual([r.status, r.body.code, r.body.error], [429, 'MUITAS_TENTATIVAS', 'Muitas tentativas com a senha errada. Aguarde 5 minutos e tente de novo.']);
  assert.ok(Number(r.headers.get('retry-after')) > 200 && Number(r.headers.get('retry-after')) <= 300);
  assert.strictEqual((await S.entrar(S.seed.email, S.seed.senha, x('5.5.5.5, 10.0.0.1'))).status, 429, 'vale o ultimo endereco, o do proxy');
  assert.strictEqual((await S.entrar(S.seed.email, S.seed.senha, x('10.0.0.2'))).status, 200, 'a pessoa entra de outro endereco');
  const t = Date.now();
  assert.strictEqual((await S.entrar(S.seed.email, 'errada', x('10.0.0.2'))).status, 401);
  assert.ok(Date.now() - t < 2000, 'o acerto zerou a espera');
});

test('(e) o balde do limitador geral e do dono do token', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../index.js'), 'utf8');
  const ini = src.indexOf('function chaveDoLimitador(req) {'); const fim = src.indexOf('\nfunction rateLimit(', ini);
  // eslint-disable-next-line no-new-func
  const chave = new Function('conferirToken', 'JWT_SECRET', `${src.slice(ini, fim)}\nreturn chaveDoLimitador;`)(require('../../services/tokenSessao').conferirToken, 'segredo');
  const de = (tok, h = {}) => chave({ headers: { authorization: `Bearer ${tok}`, ...h }, ip: '::1' });
  assert.strictEqual(de(jwt.sign({ id: 7 }, 'segredo')), 'u:7');
  for (const tok of [jwt.sign({ id: 7 }, 'outro'), jwt.sign({ id: 7 }, 'segredo', { algorithm: 'HS512' }), jwt.sign({ id: 7 }, '', { algorithm: 'none' }),
    jwt.sign({ id: 7, exp: 1 }, 'segredo'), 'a.b.c', '']) assert.strictEqual(de(tok), 'ip:::1');
  assert.strictEqual(de('x', { 'x-forwarded-for': '1.1.1.1' }), 'ip:1.1.1.1');
});

(async () => {
  S = await subirIndex();
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  await S.parar();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
