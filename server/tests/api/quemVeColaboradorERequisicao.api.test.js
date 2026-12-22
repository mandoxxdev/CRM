/**
 * Quem ve o que (pelo `index.js` de verdade):
 *   (a) CPF e salario do colaborador: so o administrador do sistema ou o do Operacional le, busca e grava; os demais usam o cadastro sem eles
 *       e, salvando, nao apagam nem trocam o que esta gravado
 *   (b) lista de requisicoes por setor: a mesma regua do detalhe — quem aprova requisicoes ve o setor; os demais, so as suas
 *
 * Executar: cd server && node tests/api/quemVeColaboradorERequisicao.api.test.js
 */
const assert = require('assert');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const pessoa = async (k, { modulo, admin = [], role = 'usuario', perfil } = {}) => {
  const email = `${k}@t.com`;
  const r = await S.pedir('POST', '/api/usuarios', { token: S.token, body: { nome: k, email, senha: 'Senha!12', role, admin_modulos: admin } });
  const id = r.body.id; assert.ok(id, JSON.stringify(r.body));
  if (modulo) await S.run('INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, ?, \'visualizar\', 1)', [id, modulo]);
  if (perfil) await S.run('INSERT OR REPLACE INTO perfil_almoxarifado_usuario (usuario_id, perfil) VALUES (?, ?)', [id, perfil]);
  return { id, token: (await S.entrar(email, 'Senha!12')).body.token };
};
const C = '/api/operacional/colaboradores';

test('(a) CPF e salario do colaborador', async () => {
  const comum = await pessoa('ope', { modulo: 'operacional' });
  const doModulo = await pessoa('opeadm', { modulo: 'operacional', admin: ['operacional'] });
  const deOutro = await pessoa('almadm', { modulo: 'operacional', admin: ['almoxarifado'] });
  const doSistema = await pessoa('sis', { role: 'admin' });
  const novo = (token, body) => S.pedir('POST', C, { token, body });
  const id = (await novo(S.token, { nome: 'Ana', cpf: '111.222.333-44', salario_base: 3210.5, matricula: 'M1' })).body.id;
  const gravado = () => S.get('SELECT cpf, salario_base, disponivel, cargo FROM colaboradores WHERE id = ?', [id]);

  for (const [p, ve] of [[comum, false], [deOutro, false], [doModulo, true], [doSistema, true], [{ token: S.token }, true]]) {
    const lista = await S.pedir('GET', C, { token: p.token }); const um = await S.pedir('GET', `${C}/${id}`, { token: p.token });
    assert.deepStrictEqual([lista.status, um.status], [200, 200]);
    for (const l of [lista.body[0], um.body]) {
      assert.deepStrictEqual(['cpf' in l, 'salario_base' in l, l.nome, l.matricula], [ve, ve, 'ANA', 'M1']);
    }
    assert.strictEqual(/3210|111\.222/.test(JSON.stringify([lista.body, um.body])), ve);
    assert.strictEqual((await S.pedir('GET', `${C}?search=111.222`, { token: p.token })).body.length, ve ? 1 : 0, 'busca pelo CPF');
  }
  // a tela reenvia o objeto que recebeu (a disponibilidade) e o formulario manda os campos vazios
  const lido = (await S.pedir('GET', `${C}/${id}`, { token: comum.token })).body;
  assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: comum.token, body: { ...lido, disponivel: 0 } })).status, 200);
  assert.deepStrictEqual(await gravado(), { cpf: '111.222.333-44', salario_base: 3210.5, disponivel: 0, cargo: null });
  for (const extra of [{ cpf: '', salario_base: '' }, { cpf: '9', salario_base: 1 }]) {
    assert.strictEqual((await S.pedir('PUT', `${C}/${id}`, { token: comum.token, body: { ...lido, cargo: 'Soldador', ...extra } })).status, 200);
    assert.deepStrictEqual(await gravado(), { cpf: '111.222.333-44', salario_base: 3210.5, disponivel: 1, cargo: 'SOLDADOR' });
  }
  const outro = (await novo(comum.token, { nome: 'Bia', cpf: '9', salario_base: 1 })).body.id;
  assert.deepStrictEqual(await S.get('SELECT cpf, salario_base FROM colaboradores WHERE id = ?', [outro]), { cpf: null, salario_base: null });
  // o administrador do modulo troca, limpa, e o campo ausente mantem
  await S.pedir('PUT', `${C}/${id}`, { token: doModulo.token, body: { nome: 'Ana', cpf: '555', salario_base: 10 } });
  assert.deepStrictEqual(await S.get('SELECT cpf, salario_base FROM colaboradores WHERE id = ?', [id]), { cpf: '555', salario_base: 10 });
  await S.pedir('PUT', `${C}/${id}`, { token: doModulo.token, body: { nome: 'Ana', cpf: '' } });
  assert.deepStrictEqual(await S.get('SELECT cpf, salario_base FROM colaboradores WHERE id = ?', [id]), { cpf: null, salario_base: 10 });
});

test('(b) requisicoes por setor', async () => {
  const a = await pessoa('reqa'); const b = await pessoa('reqb');
  const alm = await pessoa('alm', { perfil: 'ALMOXARIFE' }); const ges = await pessoa('ges', { perfil: 'GESTOR' });
  const prod = await pessoa('prod', { perfil: 'PRODUCAO' }); const adm = await pessoa('adm2', { role: 'admin' });
  const criar = async (quem, setor, n) => (await S.run('INSERT INTO requisicoes_almoxarifado (numero, solicitante_id, solicitante_nome, setor, departamento, status) VALUES (?, ?, \'X\', ?, ?, \'PENDENTE\')', [n, quem.id, setor, setor])).lastID;
  const ra = await criar(a, 'Comercial', 'R-A'); const rb = await criar(b, 'Comercial', 'R-B'); const rx = await criar(a, 'Compras', 'R-X');
  const lista = async (p, q) => { const r = await S.pedir('GET', `/api/requisicoes-material${q}`, { token: p.token }); assert.strictEqual(r.status, 200, JSON.stringify(r.body)); return r.body.map((l) => l.id).sort((x, y) => x - y); };
  for (const [p, esperado] of [[a, [ra]], [b, [rb]], [prod, []], [alm, [ra, rb]], [ges, [ra, rb]], [adm, [ra, rb]], [{ token: S.token }, [ra, rb]]]) {
    assert.deepStrictEqual(await lista(p, '?setor=Comercial'), esperado);
    // a lista e o detalhe dizem a mesma coisa
    for (const id of [ra, rb]) {
      const s = (await S.pedir('GET', `/api/requisicoes-material/${id}`, { token: p.token })).status;
      assert.strictEqual(s, esperado.includes(id) ? 200 : 403, `detalhe ${id}`);
    }
  }
  assert.deepStrictEqual(await lista(a, ''), [ra, rx]); assert.deepStrictEqual(await lista(a, '?minha=1&setor=Comercial'), [ra, rx]);
  assert.deepStrictEqual(await lista(a, '?setor=Comercial&status=CANCELADA'), []);
  assert.deepStrictEqual(await lista(alm, '?minha=1&setor=Comercial'), []);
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
