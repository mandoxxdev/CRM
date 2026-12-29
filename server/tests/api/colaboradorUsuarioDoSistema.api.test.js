/**
 * Continuacao 3 (Etapa 381, item 1; B1916) — o colaborador ligado ao usuario do sistema, pelo `index.js` de verdade:
 *   (a) a coluna `colaboradores.usuario_id` nasce no boot; so quem administra o Operacional liga, troca e desliga (os demais: o campo
 *       e ignorado e nem sai na resposta)
 *   (b) um usuario liga a no maximo um colaborador: 409 literal, nada gravado (criar e editar); o proprio colaborador regrava a sua ligacao
 *   (c) usuario que nao existe: 400
 *   (d) dois cadastros ao mesmo tempo com o mesmo usuario: so um liga (a conferencia vai no proprio comando)
 *   (e) a propria hora extra: o colaborador ligado a mim (e-mail diferente) e minha; ligado a outro, o e-mail igual nao vale mais
 *   (f) Etapa 384 (RN-384.04): e-mail so de quem administra; PUT sem o campo mantem o gravado; excluir so quem administra, sem o texto do banco
 *
 * Executar: cd server && node tests/api/colaboradorUsuarioDoSistema.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const pessoa = async (k, { admin = [] } = {}) => {
  const email = `${k}@t.com`;
  const r = await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: k.toUpperCase(), email, senha: 'Senha!12', role: 'usuario', admin_modulos: admin } });
  const id = r.body.id; assert.ok(id, JSON.stringify(r.body));
  await S.run('INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, \'operacional\', \'visualizar\', 1)', [id]);
  return { id, email, token: (await S.entrar(email, 'Senha!12')).body.token };
};
const C = '/api/operacional/colaboradores';
const ligado = async (id) => (await S.get('SELECT usuario_id FROM colaboradores WHERE id = ?', [id])).usuario_id;
let lider; let comum; let outro;

test('(a) a coluna nasce no boot; so quem administra o Operacional liga; os demais nem veem nem gravam', async () => {
  const colunas = await new Promise((ok) => S.get("SELECT COUNT(*) n FROM pragma_table_info('colaboradores') WHERE name = 'usuario_id'").then(ok));
  assert.strictEqual(colunas.n, 1);
  const id = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Ana', usuario_id: comum.id } })).body.id;
  assert.strictEqual(await ligado(id), comum.id);
  const doLider = (await S.pedir('GET', `${C}/${id}`, { token: lider.token })).body;
  assert.strictEqual(doLider.usuario_id, comum.id);
  for (const r of [await S.pedir('GET', `${C}/${id}`, { token: comum.token }), { body: (await S.pedir('GET', C, { token: comum.token })).body.find((c) => c.id === id) }]) {
    assert.ok(!('usuario_id' in r.body), JSON.stringify(r.body));
  }
  // quem so tem o modulo: o campo e ignorado ao criar e ao editar (a ligacao gravada fica)
  const doComum = (await S.pedir('POST', C, { token: comum.token, body: { nome: 'Bia', usuario_id: outro.id } })).body.id;
  assert.strictEqual(await ligado(doComum), null);
  assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: comum.token, body: { nome: 'Ana', usuario_id: '' } })).status, 200);
  assert.strictEqual(await ligado(id), comum.id);
  // o administrador troca, desliga, e o campo ausente mantem
  assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: lider.token, body: { nome: 'Ana', usuario_id: outro.id } })).status, 200);
  assert.strictEqual(await ligado(id), outro.id);
  assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: lider.token, body: { nome: 'Ana' } })).status, 200);
  assert.strictEqual(await ligado(id), outro.id);
  assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: lider.token, body: { nome: 'Ana', usuario_id: '' } })).status, 200);
  assert.strictEqual(await ligado(id), null);
});

test('(b) um usuario liga a no maximo um colaborador: 409 literal ao criar e ao editar, nada gravado', async () => {
  const p = await pessoa('ligado');
  const primeiro = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Carla Souza', usuario_id: p.id } })).body.id;
  const FRASE = 'Este usuário já está ligado ao colaborador CARLA SOUZA.';
  const antes = (await S.get('SELECT COUNT(*) n FROM colaboradores')).n;
  assert.deepStrictEqual(await S.pedir('POST', C, { token: lider.token, body: { nome: 'Dora', usuario_id: String(p.id) } }).then((r) => [r.status, r.body]), [409, { error: FRASE }]);
  assert.strictEqual((await S.get('SELECT COUNT(*) n FROM colaboradores')).n, antes, 'nada criado');
  const segundo = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Dora', cargo: 'X' } })).body.id;
  assert.deepStrictEqual(await S.pedir('PUT', `${C}/${segundo}`, { token: lider.token, body: { nome: 'Dora Nova', usuario_id: p.id } }).then((r) => [r.status, r.body]), [409, { error: FRASE }]);
  assert.deepStrictEqual(await S.get('SELECT nome, usuario_id FROM colaboradores WHERE id = ?', [segundo]), { nome: 'DORA', usuario_id: null }, 'nada gravado');
  // o proprio colaborador regrava a mesma ligacao
  assert.strictEqual((await S.pedir('PUT', `${C}/${primeiro}`, { token: lider.token, body: { nome: 'Carla Souza', cargo: 'Soldadora', usuario_id: p.id } })).status, 200);
  assert.strictEqual(await ligado(primeiro), p.id);
  // colaborador que nao existe continua 404
  assert.strictEqual((await S.pedir('PUT', `${C}/999999`, { token: lider.token, body: { nome: 'X', usuario_id: p.id } })).status, 404);
});

test('(c) usuario que nao existe ou numero invalido: 400, nada gravado', async () => {
  const FRASE = 'Usuário do sistema não encontrado. Escolha um da lista.';
  for (const v of [999999, 'abc', -1, 1.5]) {
    const r = await S.pedir('POST', C, { token: lider.token, body: { nome: 'Edu', usuario_id: v } });
    assert.deepStrictEqual([r.status, r.body], [400, { error: FRASE }], String(v));
  }
  assert.strictEqual((await S.get("SELECT COUNT(*) n FROM colaboradores WHERE nome = 'EDU'")).n, 0);
});

test('(d) dois cadastros ao mesmo tempo com o mesmo usuario: so um liga', async () => {
  for (let rodada = 0; rodada < 5; rodada += 1) {
    const p = await pessoa(`corrida${rodada}`);
    const a = (await S.pedir('POST', C, { token: lider.token, body: { nome: `A${rodada}` } })).body.id;
    const b = (await S.pedir('POST', C, { token: lider.token, body: { nome: `B${rodada}` } })).body.id;
    const rs = await Promise.all([
      S.pedir('PUT', `${C}/${a}`, { token: lider.token, body: { nome: `A${rodada}`, usuario_id: p.id } }),
      S.pedir('PUT', `${C}/${b}`, { token: lider.token, body: { nome: `B${rodada}`, usuario_id: p.id } }),
      S.pedir('POST', C, { token: lider.token, body: { nome: `C${rodada}`, usuario_id: p.id } }),
    ]);
    assert.deepStrictEqual(rs.map((r) => r.status).sort(), [200, 409, 409], JSON.stringify(rs.map((r) => r.body)));
    assert.strictEqual((await S.get('SELECT COUNT(*) n FROM colaboradores WHERE usuario_id = ?', [p.id])).n, 1);
  }
});

test('(e) a propria hora extra: ligado a mim com outro e-mail e minha; ligado a outro, o e-mail igual nao vale', async () => {
  const E_SUA = 'Esta hora extra é sua e não pode ser aprovada por você. Peça a outro gestor.';
  const meu = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Lider Colab', email: 'outro-email@t.com', usuario_id: lider.id } })).body.id;
  const deOutroComMeuEmail = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Xara', email: lider.email, usuario_id: outro.id } })).body.id;
  const lancar = async (c) => (await S.pedir('POST', '/api/operacional/horas-extras', { token: comum.token, body: { colaborador_id: c, data: '2026-12-21', horas_extras: 1 } })).body.id;
  const [h1, h2] = [await lancar(meu), await lancar(deOutroComMeuEmail)];
  const lista = (await S.pedir('GET', '/api/operacional/horas-extras?status=pendente', { token: lider.token })).body;
  const de = (id) => lista.find((x) => x.id === id);
  assert.deepStrictEqual([de(h1).propria, de(h2).propria], [1, 0]);
  assert.ok(lista.every((x) => !('colaborador_email' in x) && !('colaborador_usuario_id' in x) && !('email' in x) && !('usuario_id' in x)), 'a lista nao leva e-mail nem a ligacao');
  const r1 = await S.pedir('PUT', `/api/operacional/horas-extras/${h1}/aprovar`, { token: lider.token, body: {} });
  assert.deepStrictEqual([r1.status, r1.body], [403, { error: E_SUA }]);
  assert.strictEqual((await S.pedir('PUT', `/api/operacional/horas-extras/${h2}/aprovar`, { token: lider.token, body: {} })).status, 200);
  // o "outro" administra tambem: a ligada a ele e dele, mesmo com o e-mail do lider
  await S.run('UPDATE usuarios SET admin_modulos = ? WHERE id = ?', ['["operacional"]', outro.id]);
  const outroTk = (await S.entrar(outro.email, 'Senha!12')).body.token;
  const h3 = await lancar(deOutroComMeuEmail);
  const r3 = await S.pedir('PUT', `/api/operacional/horas-extras/${h3}/aprovar`, { token: outroTk, body: {} });
  assert.deepStrictEqual([r3.status, r3.body], [403, { error: E_SUA }]);
  // desligado, o e-mail volta a valer (colaborador antigo)
  await S.pedir('PUT', `${C}/${deOutroComMeuEmail}`, { token: lider.token, body: { nome: 'Xara', email: lider.email, usuario_id: '' } });
  const r4 = await S.pedir('PUT', `/api/operacional/horas-extras/${h3}/aprovar`, { token: lider.token, body: {} });
  assert.deepStrictEqual([r4.status, r4.body], [403, { error: E_SUA }]);
});

// Etapa 384 (RN-384.04): o e-mail decide de quem e a hora extra (RN-379.05) — so quem administra o grava; excluir, so quem administra;
// o PUT nao apaga o campo que nao veio; a falha do excluir nao mostra o texto do banco.
test('(f) e-mail so de quem administra; PUT sem o campo mantem o gravado; excluir so quem administra, com frase simples', async () => {
  const SO_ADM = 'Só o administrador do sistema ou do Operacional pode excluir um colaborador.';
  const mail = async (id) => (await S.get('SELECT email FROM colaboradores WHERE id = ?', [id])).email;
  const doComum = (await S.pedir('POST', C, { token: comum.token, body: { nome: 'Gil', email: lider.email } })).body.id;
  assert.strictEqual(await mail(doComum), null, 'quem so tem o modulo gravou o e-mail ao criar');
  const doLider = (await S.pedir('POST', C, { token: lider.token, body: { nome: 'Hugo', email: 'hugo@t.com', cargo: 'Soldador', setor: 'Solda', matricula: 'M384' } })).body.id;
  assert.strictEqual(await mail(doLider), 'hugo@t.com');
  assert.strictEqual((await S.pedir('PUT', `${C}/${doLider}`, { token: comum.token, body: { nome: 'Hugo', email: lider.email } })).status, 200);
  assert.strictEqual(await mail(doLider), 'hugo@t.com', 'quem so tem o modulo trocou o e-mail');
  // o PUT so com o nome nao apaga o resto
  assert.strictEqual((await S.pedir('PUT', `${C}/${doLider}`, { token: lider.token, body: { nome: 'Hugo Neto' } })).status, 200);
  assert.deepStrictEqual(await S.get('SELECT nome, email, cargo, setor, matricula, status, disponivel FROM colaboradores WHERE id = ?', [doLider]),
    { nome: 'HUGO NETO', email: 'hugo@t.com', cargo: 'SOLDADOR', setor: 'SOLDA', matricula: 'M384', status: 'ativo', disponivel: 1 });
  // o campo presente e vazio continua limpando; o administrador troca o e-mail
  assert.strictEqual((await S.pedir('PUT', `${C}/${doLider}`, { token: lider.token, body: { nome: 'Hugo Neto', cargo: '', email: 'novo@t.com' } })).status, 200);
  assert.deepStrictEqual(await S.get('SELECT cargo, email FROM colaboradores WHERE id = ?', [doLider]), { cargo: null, email: 'novo@t.com' });
  // excluir
  const r = await S.pedir('DELETE', `${C}/${doComum}`, { token: comum.token });
  assert.deepStrictEqual([r.status, r.body], [403, { error: SO_ADM }]);
  assert.ok(await S.get('SELECT id FROM colaboradores WHERE id = ?', [doComum]), 'excluiu sem ser administrador');
  assert.strictEqual((await S.pedir('DELETE', `${C}/${doComum}`, { token: lider.token })).status, 200);
  assert.strictEqual(await S.get('SELECT id FROM colaboradores WHERE id = ?', [doComum]), undefined);
  // a falha do banco (o colaborador tem hora extra) nao mostra o texto dele
  await S.pedir('POST', '/api/operacional/horas-extras', { token: lider.token, body: { colaborador_id: doLider, data: '2026-12-21', horas_extras: 1 } });
  const f = await S.pedir('DELETE', `${C}/${doLider}`, { token: lider.token });
  assert.deepStrictEqual([f.status, f.body], [409, { error: 'Este colaborador tem horas extras, presença ou atividades registradas e não pode ser excluído. Marque-o como inativo.' }]);
  assert.ok(await S.get('SELECT id FROM colaboradores WHERE id = ?', [doLider]), 'o colaborador com hora extra sumiu');
});

(async () => {
  S = await subirIndex();
  lider = await pessoa('lider', { admin: ['operacional'] });
  comum = await pessoa('comum');
  outro = await pessoa('outro');
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  await S.parar();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
