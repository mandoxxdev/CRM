/**
 * Trocar a senha encerra as sessoes abertas daquela conta (services/tokenSessao.js), pelo `index.js` de verdade.
 *
 *   (a) a propria pessoa troca: o token de antes para de valer na hora (401 SENHA_TROCADA), o `token_novo` da resposta vale; mesmo no
 *       mesmo segundo
 *   (b) o administrador troca a de outro: o outro sai; o administrador continua. Troca a propria pelo cadastro: `token_novo`
 *   (c) o chat: o socket aberto cai e o handshake com o token antigo e recusado
 *   (d) salvar o cadastro sem senha nao encerra nada; token sem `sv` (de antes) vale para quem nunca trocou
 *   (e) so HS256 com o segredo do sistema
 *   (f) senha que nao e texto -> 400; duas trocas ao mesmo tempo com a mesma senha atual: uma so
 *
 * Executar: cd server && node tests/api/trocarSenhaEncerraSessoes.api.test.js
 */
const assert = require('assert');
const jwt = require('jsonwebtoken');
const { conectar } = require('../helpers/clienteSocketIo');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S; let n = 0;
const SEGREDO = 'segredo-so-deste-teste';
const TROCADA = { error: 'A senha desta conta foi trocada. Entre de novo.', code: 'SENHA_TROCADA' };
const pessoa = async () => {
  n += 1; const email = `p${n}@t.com`;
  const id = (await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: `P${n}`, email, senha: 'Antiga12', role: 'usuario' } })).body.id;
  return { id, email, token: (await S.entrar(email, 'Antiga12')).body.token };
};
const eu = async (token) => { const r = await S.pedir('GET', '/api/conta', { token }); return [r.status, r.status === 401 ? r.body : null]; };
const trocar = (token, senha_atual, nova_senha) => S.pedir('PUT', '/api/conta/senha', { token, body: { senha_atual, nova_senha } });
const OK = [200, null];
const socket = async (token) => {
  const c = conectar(S.porta, token); await c.pronto;
  return { c, recusa: c.recusa ? [c.recusa.message, c.recusa.data && c.recusa.data.code] : undefined, avisos: () => c.recebeu('sessao_encerrada').map((e) => e[1].code) };
};

test('(a) a propria pessoa', async () => {
  const p = await pessoa();
  assert.deepStrictEqual(await eu(p.token), OK);
  assert.deepStrictEqual((await trocar(p.token, 'errada', 'Nova1234')).body, { error: 'Senha atual incorreta' });
  assert.deepStrictEqual(await eu(p.token), OK, 'senha atual errada nao encerra nada');
  const r = await trocar(p.token, 'Antiga12', 'Nova1234');
  assert.deepStrictEqual([r.status, r.body.message], [200, 'Senha alterada com sucesso']);
  assert.deepStrictEqual(await eu(p.token), [401, TROCADA]);
  assert.deepStrictEqual(await eu(r.body.token_novo), OK);
  assert.strictEqual((await S.entrar(p.email, 'Antiga12')).status, 401);
  const l = await S.entrar(p.email, 'Nova1234');
  assert.strictEqual(l.status, 200); assert.deepStrictEqual(await eu(l.body.token), OK);
  let tok = r.body.token_novo; // varias trocas dentro do mesmo segundo
  for (const [de, para] of [['Nova1234', 'Outra123'], ['Outra123', 'Outra134'], ['Outra134', 'Outra145']]) {
    const x = await trocar(tok, de, para);
    assert.deepStrictEqual(await eu(tok), [401, TROCADA]); assert.deepStrictEqual(await eu(x.body.token_novo), OK);
    tok = x.body.token_novo;
  }
});

test('(b) o administrador', async () => {
  const p = await pessoa();
  const corpo = { nome: 'P', email: p.email, role: 'usuario', senha: 'DoAdmin1' };
  const r = await S.pedir('PUT', `/api/usuarios/${p.id}`, { token: S.token, body: corpo });
  assert.deepStrictEqual([r.status, r.body], [200, { message: 'Usuário atualizado com sucesso' }]);
  assert.deepStrictEqual(await eu(p.token), [401, TROCADA]); assert.deepStrictEqual(await eu(S.token), OK);
  assert.strictEqual((await S.entrar(p.email, 'DoAdmin1')).status, 200);
  const adm = await S.get('SELECT * FROM usuarios WHERE email = ?', [S.seed.email]);
  const q = await S.pedir('PUT', `/api/usuarios/${adm.id}`, { token: S.token, body: { nome: adm.nome, email: adm.email, role: adm.role, senha: 'Trocada9', is_superadmin: 1 } });
  assert.strictEqual(q.status, 200);
  assert.deepStrictEqual(await eu(S.token), [401, TROCADA]); assert.deepStrictEqual(await eu(q.body.token_novo), OK);
  S.token = q.body.token_novo;
});

test('(c) o chat', async () => {
  const p = await pessoa();
  const a = await socket(p.token); assert.strictEqual(a.recusa, undefined);
  const novo = (await trocar(p.token, 'Antiga12', 'Nova1234')).body.token_novo;
  await S.pausa(500);
  assert.deepStrictEqual([a.c.conectado, a.avisos()], [false, []], 'a propria troca derruba sem aviso');
  assert.deepStrictEqual((await socket(p.token)).recusa, [TROCADA.error, 'SENHA_TROCADA']);
  const b = await socket(novo); assert.strictEqual(b.recusa, undefined);
  await S.pedir('PUT', `/api/usuarios/${p.id}`, { token: S.token, body: { nome: 'P', email: p.email, role: 'usuario', senha: 'DoAdmin1' } });
  await S.pausa(500);
  assert.deepStrictEqual([b.c.conectado, b.avisos()], [false, ['SENHA_TROCADA']], 'a do administrador avisa');
});

test('(d) sem trocar a senha nada cai; token de antes da regra', async () => {
  const p = await pessoa();
  assert.strictEqual((await S.get('SELECT senha_versao v FROM usuarios WHERE id = ?', [p.id])).v, null);
  await S.pedir('PUT', `/api/usuarios/${p.id}`, { token: S.token, body: { nome: 'Outro', email: p.email, role: 'usuario' } });
  assert.deepStrictEqual(await eu(p.token), OK);
  const segredo = SEGREDO;
  const semSv = jwt.sign({ id: p.id, email: p.email, role: 'usuario' }, segredo, { expiresIn: '1h' });
  assert.deepStrictEqual(await eu(semSv), OK);
  await trocar(p.token, 'Antiga12', 'Nova1234');
  assert.deepStrictEqual(await eu(semSv), [401, TROCADA]);
});
test('(e) so HS256', async () => {
  const p = await pessoa(); const segredo = SEGREDO;
  for (const alg of ['HS384', 'HS512']) {
    const t = jwt.sign({ id: p.id }, segredo, { algorithm: alg });
    assert.deepStrictEqual(await eu(t), [401, { error: 'Token inválido ou expirado' }], alg);
    assert.deepStrictEqual((await socket(t)).recusa, ['Token inválido', undefined], alg);
  }
});

test('(f) nao texto e troca simultanea', async () => {
  const p = await pessoa();
  for (const [a, b] of [[1, 'Nova1234'], ['Antiga12', 1234567], ['Antiga12', ['Nova1234']], [{ x: 1 }, 'Nova1234']]) {
    const r = await trocar(p.token, a, b);
    assert.deepStrictEqual([r.status, r.body.error], [400, 'Senha inválida: envie a senha como texto']);
  }
  const rs = await Promise.all([trocar(p.token, 'Antiga12', 'Nova1234'), trocar(p.token, 'Antiga12', 'Nova4567')]);
  assert.strictEqual(rs.filter((r) => r.status === 200).length, 1, JSON.stringify(rs.map((r) => r.status)));
});

(async () => {
  S = await subirIndex({ JWT_SECRET: SEGREDO });
  for (const [nome, f] of testes) {
    try { await f(); passed += 1; console.log('ok', nome); } catch (e) { failed += 1; console.error('FALHOU', nome, '\n', e.message); }
  }
  await S.parar();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
