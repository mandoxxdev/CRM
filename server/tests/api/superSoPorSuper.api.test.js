/**
 * O cadastro de um super administrador so muda por um super administrador (B853, C279), pelo `index.js` de verdade:
 *   (a) administrador do sistema: PUT e PATCH de status de um super -> 403 com a frase, e a linha fica identica
 *   (b) ele continua gerenciando os demais usuarios; o super altera outro super
 *
 * Executar: cd server && node tests/api/superSoPorSuper.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S; let adm; let sup;
const RECUSA = [403, { error: 'Só um Super Administrador pode alterar o cadastro de um Super Administrador' }];
const pessoa = async (k, extra = {}) => {
  const email = `${k}@t.com`;
  const id = (await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: k, email, senha: 'Senha!12', role: 'usuario', ...extra } })).body.id;
  return { id, email, token: (await S.entrar(email, 'Senha!12')).body.token };
};
const linha = (id) => S.get('SELECT * FROM usuarios WHERE id = ?', [id]);
const put = async (quem, alvo, body) => { const r = await S.pedir('PUT', `/api/usuarios/${alvo.id}`, { token: quem.token, body: { nome: 'X', email: alvo.email, role: 'admin', ...body } }); return [r.status, r.body]; };
const status = async (quem, alvo, ativo) => { const r = await S.pedir('PATCH', `/api/usuarios/${alvo.id}/status`, { token: quem.token, body: { ativo } }); return [r.status, r.body]; };

test('(a) o administrador do sistema nao altera um super', async () => {
  adm = await pessoa('adm', { role: 'admin' }); sup = await pessoa('sup', { role: 'admin', is_superadmin: 1 });
  const antes = await linha(sup.id);
  for (const body of [{}, { senha: 'Outra!12' }, { email: 'novo@t.com' }, { role: 'usuario' }, { ativo: 0 }, { is_superadmin: 0 }, { nome: 'Y' }]) {
    assert.deepStrictEqual(await put(adm, sup, body), RECUSA, JSON.stringify(body));
  }
  assert.deepStrictEqual(await status(adm, sup, 0), RECUSA);
  const seed = { id: (await S.get('SELECT id FROM usuarios WHERE email = ?', [S.seed.email])).id, email: S.seed.email };
  assert.deepStrictEqual(await status(adm, seed, 0), RECUSA);
  assert.deepStrictEqual(await linha(sup.id), antes);
  await S.run('UPDATE usuarios SET ativo = 0 WHERE id = ?', [sup.id]);
  assert.deepStrictEqual(await status(adm, sup, 1), RECUSA, 'reativar tambem');
  await S.run('UPDATE usuarios SET ativo = 1 WHERE id = ?', [sup.id]);
  assert.strictEqual((await S.entrar(sup.email, 'Senha!12')).status, 200);
});

test('(b) o resto continua', async () => {
  const comum = await pessoa('comum'); const outroAdm = await pessoa('adm2', { role: 'admin' });
  for (const alvo of [comum, outroAdm]) {
    assert.strictEqual((await put(adm, alvo, { senha: 'Outra!12' }))[0], 200);
    assert.strictEqual((await S.entrar(alvo.email, 'Outra!12')).status, 200);
    assert.strictEqual((await status(adm, alvo, 0))[0], 200); assert.strictEqual((await status(adm, alvo, 1))[0], 200);
  }
  assert.strictEqual((await put(adm, { id: 99999, email: 'z@t.com' }, {}))[0], 404); assert.strictEqual((await status(adm, { id: 99999 }, 0))[0], 404);
  const doSeed = { token: S.token };
  assert.strictEqual((await put(doSeed, sup, { senha: 'DoSuper1' }))[0], 200); assert.strictEqual((await S.entrar(sup.email, 'DoSuper1')).status, 200);
  assert.strictEqual((await status(doSeed, sup, 0))[0], 200); assert.strictEqual((await status(doSeed, sup, 1))[0], 200);
  assert.strictEqual((await put(doSeed, sup, { is_superadmin: 0 }))[0], 200);
  assert.strictEqual((await put(adm, sup, { nome: 'Z' }))[0], 200, 'rebaixado, volta a ser gerido pelo administrador do sistema');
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
