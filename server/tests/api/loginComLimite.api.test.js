/**
 * Freio do login (services/limiteDeLogin.js) e limitador geral por usuario com a assinatura conferida.
 *
 *   (a) a regra, com relogio simulado: a espera de quem erra cresce ate 4 s; ha vagas por e-mail + endereco e por endereco; o acerto zera;
 *       esquece em 15 min; a memoria tem teto
 *   (b) alguem errando a senha de outra pessoa por horas, do mesmo endereco: a dona entra na primeira tentativa, sem espera
 *   (c) e-mail ou senha que nao e texto, ou senha com mais de 200 caracteres -> 400; a senha grande antiga entra pelos 200 primeiros
 *   (d) e-mail que nao existe e senha errada: a mesma resposta
 *   (e) limitador geral: so o token do proprio sistema escolhe o balde do usuario, e o balde do endereco nao impede o login
 *   (f) o navegador conhecido entra com as vagas do endereco cheias; a marca e assinada, daquele e-mail e com prazo
 *   (g) 12 logins certos ao mesmo tempo: todos entram
 *   (h) muitos logins ao mesmo tempo: o servidor continua respondendo e a dona entra
 *   (i) o rodizio: uma conferencia de cada vez, alternando as filas
 *
 * Executar: cd server && node tests/api/loginComLimite.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { subirIndex } = require('../helpers/indexReal');
const { criarLimiteDeLogin, criarRodizio, criarMarcaDoNavegador, enderecoDoLogin } = require('../../services/limiteDeLogin');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const MIN = 60000;
const x = (ip, cookie) => ({ ...(ip ? { 'x-forwarded-for': ip } : {}), ...(cookie ? { cookie } : {}) });
const marcaDe = (r) => (r.headers.get('set-cookie') || '').split(';')[0];
const errar = (l, email, ip) => { const v = l.entrar(email, ip); const r = v.errou(); v.soltar(); return r; };

test('(a) a regra', () => {
  let t = 0;
  const l = criarLimiteDeLogin({ agora: () => t });
  assert.deepStrictEqual(Array.from({ length: 11 }, () => errar(l, 'a@x', '1').respostaMs), [0, 0, 0, 0, 0, 250, 500, 1000, 2000, 4000, 4000]);
  assert.deepStrictEqual(errar(l, 'A@x ', '2'), { respostaMs: 4000, vagaMs: 10000 }, 'o mesmo e-mail escrito de outro jeito, de outro endereco');
  assert.strictEqual(errar(l, 'b@x', '1').respostaMs, 0, 'outro e-mail no mesmo endereco');
  l.entrar('a@x', '2').acertou();
  assert.strictEqual(errar(l, 'a@x', '2').respostaMs, 0, 'o acerto zera');
  for (let i = 0; i < 9; i += 1) errar(l, 'c@x', '1');
  t += 15 * MIN + 1;
  assert.strictEqual(errar(l, 'c@x', '1').respostaMs, 0, 'esquece');
  const vagas = Array.from({ length: 17 }, () => l.entrar('d@x', '3'));
  assert.deepStrictEqual([vagas.filter(Boolean).length, vagas[16]], [16, null], 'vagas do e-mail naquele endereco');
  assert.ok(l.entrar('d@x', '4') && l.entrar('e@x', '3'), 'outro endereco; outro e-mail');
  vagas[0].soltar(); vagas[0].soltar();
  assert.ok(l.entrar('d@x', '3'), 'soltou uma'); assert.strictEqual(l.entrar('d@x', '3'), null, 'soltar duas vezes conta uma');
  const muitos = Array.from({ length: 50 }, (_, i) => l.entrar(`m${i}@x`, '9')).filter(Boolean);
  assert.strictEqual(muitos.length, 40, 'vagas do endereco');
  assert.ok(l.entrar('m@x', '9', 'marca'), 'o navegador conhecido nao depende delas');
  for (let i = 0; i < 66; i += 1) errar(l, `s${i}@x`, '7');
  assert.ok(errar(l, 'novo@x', '7').respostaMs > 0, 'muitos e-mails do mesmo endereco tambem esperam');
  const m = criarLimiteDeLogin({ maxChaves: 6 });
  for (let i = 0; i < 50; i += 1) errar(m, `${i}@x`, String(i));
  assert.strictEqual(m.tamanho(), 6);
  assert.strictEqual(enderecoDoLogin({ headers: { 'x-forwarded-for': '9.9.9.9, 1.2.3.4' }, ip: '::1' }), '1.2.3.4');
  assert.strictEqual(enderecoDoLogin({ headers: {}, ip: '::1' }), '::1');
});

test('(b) horas de erros dos outros, relogio simulado: a senha certa nunca espera', () => {
  let t = 0; const fila = [];
  const l = criarLimiteDeLogin({ agora: () => t });
  let erros = 0; let recusasDaDona = 0;
  const emParalelo = 6; const livres = Array(emParalelo).fill(0); // cada um manda a proxima assim que recebe a resposta
  for (; t < 6 * 60 * MIN; t += 250) {
    for (let i = fila.length - 1; i >= 0; i -= 1) if (fila[i][0] <= t) fila.splice(i, 1)[0][1].soltar();
    for (let i = 0; i < emParalelo; i += 1) {
      if (livres[i] > t) continue;
      const v = l.entrar('dona@x', 'proxy');
      if (!v) { livres[i] = t + 1000; continue; }
      const r = v.errou(); erros += 1; fila.push([t + r.vagaMs, v]); livres[i] = t + Math.max(r.respostaMs, 50);
    }
    if (t % (7 * MIN) === 0) { const v = l.entrar('dona@x', 'proxy'); if (v) v.soltar(); else recusasDaDona += 1; }
  }
  assert.ok(erros > 10000, `tentativas de fora: ${erros}`);
  assert.ok(erros < 6 * 3600 * 1.7, `o ritmo de quem erra sem parar: ${erros}`);
  assert.strictEqual(recusasDaDona, 0);
});

test('(b) pelo index.js: depois de muitos erros no mesmo endereco, a dona entra de primeira', async () => {
  for (const ip of [null, '10.0.0.1']) {
    const rs = await Promise.all(Array.from({ length: 14 }, () => S.entrar(S.seed.email, 'errada', x(ip))));
    assert.deepStrictEqual([...new Set(rs.map((r) => r.status))], [401]);
    const preso = S.entrar(S.seed.email, 'errada', x(ip));
    const t = Date.now();
    const r = await S.entrar(S.seed.email, S.seed.senha, x(ip));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body)); assert.ok(Date.now() - t < 2000, `${Date.now() - t} ms`);
    await preso; await S.pausa(200);
  }
});

test('(c) nao texto: 400', async () => {
  for (const [email, senha] of [[S.seed.email, 123], [S.seed.email, { a: 1 }], [S.seed.email, ['x']], [S.seed.email, true], [{ a: 1 }, 'x'], [[S.seed.email], S.seed.senha], [7, 'x']]) {
    const r = await S.pedir('POST', '/api/auth/login', { body: { email, senha }, ms: 5000 });
    assert.deepStrictEqual([r.status, r.body.error], [400, 'Email e senha inválidos: envie os dois como texto'], JSON.stringify([email, senha]));
  }
  assert.strictEqual((await S.pedir('POST', '/api/auth/login', { body: {} })).body.error, 'Email e senha são obrigatórios');
});

test('(c) senha com mais de 200 caracteres', async () => {
  const grande = 'Aa1!'.repeat(60);
  const nova = (senha, email = 'grande@t.com') => S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: 'G', email, senha, role: 'usuario' } });
  const c = await nova(grande); assert.deepStrictEqual([c.status, c.body.error], [400, 'Senha deve ter no máximo 200 caracteres']);
  const id = (await nova('Senha!12')).body.id;
  const e = await S.pedir('PUT', `/api/usuarios/${id}`, { token: S.token, body: { nome: 'G', email: 'grande@t.com', role: 'usuario', senha: grande } });
  assert.deepStrictEqual([e.status, e.body.error], [400, 'Senha deve ter no máximo 200 caracteres']);
  const k = await S.pedir('PUT', '/api/conta/senha', { token: S.token, body: { senha_atual: S.seed.senha, nova_senha: grande } });
  assert.deepStrictEqual([k.status, k.body.error], [400, 'Senha deve ter no máximo 200 caracteres']);
  await S.run('UPDATE usuarios SET senha = ? WHERE id = ?', [require('bcryptjs').hashSync(grande, 10), id]); // gravada antes do limite
  const r = await S.entrar('grande@t.com', grande);
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Senha com mais de 200 caracteres: digite só os 200 primeiros']);
  assert.strictEqual((await S.entrar('grande@t.com', grande.slice(0, 200))).status, 200);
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

test('(e) o balde do endereco nao impede o login', async () => {
  const T = await subirIndex({ RATE_LIMIT_MAX: '30' });
  try {
    let ultimo; for (let i = 0; i < 40; i += 1) ultimo = await T.pedir('GET', '/api/conta', { headers: x('4.4.4.4') });
    assert.strictEqual(ultimo.status, 429, 'controle: o balde encheu');
    assert.strictEqual((await T.entrar(T.seed.email, T.seed.senha, x('4.4.4.4'))).status, 200);
  } finally { await T.parar(); }
});

test('(f) navegador conhecido', async () => {
  const ip = '10.0.0.6';
  const r = await S.entrar(S.seed.email, S.seed.senha, x(ip));
  const bruto = r.headers.get('set-cookie'); const cookie = marcaDe(r);
  assert.ok(/; HttpOnly; SameSite=Lax$/.test(bruto) && /; Path=\/api\/auth;/.test(bruto), bruto);
  assert.ok(/; Secure$/.test((await S.entrar(S.seed.email, S.seed.senha, { 'x-forwarded-proto': 'https' })).headers.get('set-cookie')));
  assert.strictEqual((await S.entrar(S.seed.email, 'errada', x(ip))).headers.get('set-cookie'), null, 'errar nao da marca');
  assert.strictEqual((await S.entrar(S.seed.email, S.seed.senha, x(ip, cookie))).headers.get('set-cookie'), null, 'quem ja tem fica com a sua');
  const outros = Promise.all(Array.from({ length: 60 }, (_, i) => S.entrar(`n${i}@t.com`, 'errada', x(ip))));
  await S.pausa(150);
  const sem = await S.entrar(S.seed.email, S.seed.senha, x(ip)); const com = await S.entrar(S.seed.email, S.seed.senha, x(ip, cookie));
  assert.strictEqual(com.status, 200);
  if (sem.status !== 200) {
    assert.deepStrictEqual([sem.status, sem.body.code, sem.body.error, sem.headers.get('retry-after')],
      [429, 'MUITAS_TENTATIVAS', 'Muitas tentativas de login ao mesmo tempo. Aguarde alguns segundos e tente de novo.', '5']);
  }
  assert.ok((await outros).some((o) => o.status === 429), 'controle: as vagas do endereco encheram');

  const m = criarMarcaDoNavegador('segredo'); const pedido = (c) => ({ headers: { cookie: `outro=1; ${c}` } });
  const c = m.nova({ headers: {} }, 'a@x').split(';')[0];
  assert.ok(m.ler(pedido(c), ' A@x'));
  assert.strictEqual(m.ler(pedido(c), 'b@x'), null, 'de outro e-mail');
  const nomeB = m.nova({ headers: {} }, 'b@x').split('=')[0];
  assert.strictEqual(m.ler(pedido(`${nomeB}=${c.split('=')[1]}`), 'b@x'), null, 'o valor de um no nome do outro');
  assert.strictEqual(m.ler(pedido(c.slice(0, -1) + (c.endsWith('0') ? '1' : '0')), 'a@x'), null);
  assert.strictEqual(criarMarcaDoNavegador('outro').ler(pedido(c), 'a@x'), null);
  assert.strictEqual(m.ler({ headers: {} }, 'a@x'), null);
  const agora = Date.now;
  try { Date.now = () => agora() + 181 * 86400000; assert.strictEqual(m.ler(pedido(c), 'a@x'), null, 'fora do prazo'); } finally { Date.now = agora; }
});

test('(g) 12 logins certos ao mesmo tempo', async () => {
  const rs = await Promise.all(Array.from({ length: 12 }, () => S.entrar(S.seed.email, S.seed.senha, x('10.0.0.7'))));
  assert.deepStrictEqual(rs.map((r) => r.status), Array(12).fill(200));
});

test('(h) muitos logins ao mesmo tempo: o servidor responde e a dona entra', async () => {
  const outros = Promise.all(Array.from({ length: 200 }, (_, i) => S.entrar(`h${i}@t.com`, 'errada', x(`20.0.${i % 10}.1`))));
  await S.pausa(100);
  const t = Date.now(); assert.strictEqual((await S.pedir('GET', '/health')).status, 200);
  const saude = Date.now() - t;
  const d = await S.entrar(S.seed.email, S.seed.senha, x('10.0.0.8')); const dona = Date.now() - t - saude;
  assert.strictEqual(d.status, 200);
  await outros;
  assert.ok(saude < 1500, `/health ${saude} ms`); assert.ok(dona < 4000, `a dona ${dona} ms`);
  console.log(`   /health ${saude} ms, a dona ${dona} ms`);
});

test('(i) o rodizio', async () => {
  const r = criarRodizio(); const ordem = []; let juntas = 0; let max = 0;
  const tarefa = (n) => async () => { juntas += 1; max = Math.max(max, juntas); await new Promise((ok) => setTimeout(ok, 2)); juntas -= 1; ordem.push(n); if (n === 'a2') throw new Error('x'); return n; };
  const ps = ['a1', 'a2', 'a3', 'a4', 'b1', 'c1'].map((n) => r.fazer(n[0], tarefa(n)).catch((e) => e.message));
  assert.deepStrictEqual(await Promise.all(ps), ['a1', 'x', 'a3', 'a4', 'b1', 'c1'], 'a falha de uma nao para a fila');
  assert.deepStrictEqual([max, ordem.slice(0, 4).sort()], [1, ['a1', 'a2', 'b1', 'c1']]);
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
