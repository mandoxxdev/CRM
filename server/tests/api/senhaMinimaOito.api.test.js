/**
 * Etapa 379 (RN-379.07, B1907) — senha nova com no minimo 8 caracteres nas tres portas (criar usuario, editar usuario, trocar a propria),
 * pelo `index.js` de verdade; o login nao confere tamanho: a senha antiga de 6 continua entrando ate ser trocada.
 *
 * Executar: cd server && node tests/api/senhaMinimaOito.api.test.js
 */
const assert = require('assert');
const bcrypt = require('bcryptjs');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const CURTA = 'Senha deve ter no mínimo 8 caracteres';
const corpoDoUsuario = (extra) => ({ nome: 'SENHA 379', cargo: 'C', role: 'usuario', ...extra });

test('[RN-379.07] criar usuario: 7 caracteres recusa sem gravar; 8 grava e entra', async () => {
  const r7 = await S.pedir('POST', '/api/usuarios', { token: S.token, body: corpoDoUsuario({ email: 's7@t.com', senha: 'Abc!123' }) });
  assert.deepStrictEqual([r7.status, r7.body.error], [400, CURTA]);
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM usuarios WHERE email = 's7@t.com'")).n, 0);
  const r8 = await S.pedir('POST', '/api/usuarios', { token: S.token, body: corpoDoUsuario({ email: 's8@t.com', senha: 'Abc!1234' }) });
  assert.strictEqual(r8.status, 200, JSON.stringify(r8.body));
  assert.strictEqual((await S.entrar('s8@t.com', 'Abc!1234')).status, 200);
});

test('[RN-379.07] editar usuario (o administrador redefine): 7 recusa e a senha de antes continua; 8 troca', async () => {
  const { id } = await S.get("SELECT id FROM usuarios WHERE email = 's8@t.com'");
  const put = (senha) => S.pedir('PUT', `/api/usuarios/${id}`, { token: S.token, body: corpoDoUsuario({ email: 's8@t.com', ativo: 1, senha }) });
  const r7 = await put('Xyz!123');
  assert.deepStrictEqual([r7.status, r7.body.error], [400, CURTA]);
  assert.strictEqual((await S.entrar('s8@t.com', 'Abc!1234')).status, 200, 'a senha de antes continua');
  assert.strictEqual((await put('Xyz!1234')).status, 200);
  assert.strictEqual((await S.entrar('s8@t.com', 'Xyz!1234')).status, 200);
});

test('[RN-379.07] a senha antiga de 6 continua entrando; trocar a propria pede 8 e a antiga deixa de valer', async () => {
  await S.run("INSERT INTO usuarios (nome, email, senha, cargo, role, ativo) VALUES ('ANTIGA 379', 'antiga379@t.com', ?, 'C', 'usuario', 1)", [bcrypt.hashSync('abc123', 10)]);
  const l = await S.entrar('antiga379@t.com', 'abc123');
  assert.strictEqual(l.status, 200, JSON.stringify(l.body));
  const trocar = (nova) => S.pedir('PUT', '/api/conta/senha', { token: l.body.token, body: { senha_atual: 'abc123', nova_senha: nova } });
  const r7 = await trocar('nova!12');
  assert.deepStrictEqual([r7.status, r7.body.error], [400, 'A nova senha deve ter pelo menos 8 caracteres']);
  assert.strictEqual((await S.entrar('antiga379@t.com', 'abc123')).status, 200, 'a recusa nao troca');
  assert.strictEqual((await trocar('nova!123')).status, 200);
  assert.strictEqual((await S.entrar('antiga379@t.com', 'abc123')).status, 401);
  assert.strictEqual((await S.entrar('antiga379@t.com', 'nova!123')).status, 200);
});

(async () => {
  S = await subirIndex();
  try {
    for (const [n, f] of testes) {
      try { await f(); passed += 1; console.log('  ✓', n); } catch (e) { failed += 1; console.error('  ✗', n, '\n', e.message); }
    }
  } finally { await S.parar(); }
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
