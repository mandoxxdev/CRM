/**
 * Quem cria a OS e quem aprova a hora extra (pelo `index.js` de verdade):
 *   (a) criar OS: o Comercial, o Operacional ou o Compras (o "+ Nova OS" do pedido de compra), pela regua da tela (exigirQuemCriaOS); quem so tem outro modulo -> 403 e
 *       nada gravado. Antes, todo usuario que nao fosse administrador recebia 500 (C277)
 *   (b) aprovar hora extra grava sempre quem esta logado (desde a Etapa 379, so quem administra o Operacional aprova)
 *
 * Executar: cd server && node tests/api/osEHoraExtraPorQuemPode.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const pessoa = async (k, modulo) => {
  const email = `${k}@t.com`;
  const id = (await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: k, email, senha: 'Senha!12', role: 'usuario' } })).body.id;
  if (modulo) await S.run('INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, ?, \'visualizar\', 1)', [id, modulo]);
  return { id, token: (await S.entrar(email, 'Senha!12')).body.token };
};

test('(a) criar a OS: Comercial, Operacional, Compras; sem linha nenhuma, nao (Etapa 379, RN-379.01)', async () => {
  for (const [k, modulo, status] of [['com', 'comercial', 200], ['ope', 'operacional', 200], ['sem', null, 403], ['eng', 'engenharia', 403], ['cmp', 'compras', 200], ['alm', 'almoxarifado', 403]]) {
    const p = await pessoa(k, modulo);
    const r = await S.pedir('POST', '/api/operacional/ordens-servico', { token: p.token, body: { numero_os: `OS-Q-${k}`, tipo_os: 'fabricacao', data_abertura: '2026-12-14' } });
    assert.strictEqual(r.status, status, `${k}: ${JSON.stringify(r.body)}`);
    if (status === 403) assert.deepStrictEqual(r.body, { error: 'Acesso negado ao módulo', modulo: ['comercial', 'operacional', 'compras'] });
    if (k === 'cmp') { // so a criacao: abrir a OS continua do Comercial e do Operacional
      assert.strictEqual((await S.pedir('GET', `/api/operacional/ordens-servico/${r.body.id}`, { token: p.token })).status, 403);
    }
    assert.strictEqual((await S.get('SELECT COUNT(*) n FROM ordens_servico WHERE numero_os = ?', [`OS-Q-${k}`])).n, status === 200 ? 1 : 0, k);
  }
});

test('(b) a hora extra e aprovada em nome de quem esta logado', async () => {
  const p = await pessoa('apr', 'operacional');
  // Etapa 379 (RN-379.04): aprovar e de quem administra o Operacional
  await S.run('UPDATE usuarios SET admin_modulos = ? WHERE id = ?', ['["operacional"]', p.id]);
  const id = (await S.run("INSERT INTO horas_extras (colaborador_id, data, horas_extras) VALUES (1, '2026-12-14', 2)")).lastID;
  const r = await S.pedir('PUT', `/api/operacional/horas-extras/${id}/aprovar`, { token: p.token, body: { aprovado_por: 1 } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.deepStrictEqual(await S.get('SELECT status, aprovado_por FROM horas_extras WHERE id = ?', [id]), { status: 'aprovado', aprovado_por: p.id });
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
