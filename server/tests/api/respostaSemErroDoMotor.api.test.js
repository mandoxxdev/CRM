/**
 * Resposta 5xx em linguagem de usuario (services/respostaSemErroDoMotor.js):
 *   (a) a regua: o texto do banco/Node/Chromium troca; o que o sistema escreveu fica, inclusive o que aconteceu com o dado
 *   (b) o middleware: so 5xx, json e texto; o original vai para o log; codigo do 503 fica, stack e sql saem
 *   (c) o `index.js` de verdade: uma leitura que falha no banco responde a frase, e o log guarda o original
 *
 * Executar: cd server && node tests/api/respostaSemErroDoMotor.api.test.js
 */
const assert = require('assert');
const path = require('path');
const express = require('express');
const request = require('supertest');
const { subirIndex } = require('../helpers/indexReal');
const { respostaSemErroDoMotor, textoParaATela, MSG_FALHA, MSG_OCUPADO } = require('../../services/respostaSemErroDoMotor');
const { msgItensNaoSalvos } = require('../../propostaItensDiff');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
const TENTE = 'Tente novamente; se continuar, avise o administrador do sistema.';

test('(a) a regua', () => {
  for (const t of ['SQLITE_ERROR: no such column: f.x', 'SQLITE_CONSTRAINT: UNIQUE constraint failed: usuarios.email', "Cannot read properties of undefined (reading 'id')",
    'rows.map is not a function', "ENOENT: no such file or directory, open 'C:\\dados\\x.pdf'", 'Invalid time value', 'Failed to launch the browser process!', 'near "FROM": syntax error']) {
    assert.strictEqual(textoParaATela(t), MSG_FALHA, t);
  }
  assert.strictEqual(textoParaATela('Erro ao gerar PDF: arquivo grande\nStack: Error: x\n    at f (/app/i.js:1:2)'), 'Erro ao gerar PDF: arquivo grande');
  assert.strictEqual(textoParaATela('SQLITE_BUSY: database is locked'), MSG_OCUPADO);
  assert.strictEqual(textoParaATela("Erro ao salvar arquivo: ENOENT: no such file, open 'C:\\x'"), `Erro ao salvar arquivo. ${TENTE}`);
  assert.strictEqual(textoParaATela(msgItensNaoSalvos('SQLITE_ERROR: no such function: json(x)', 'nada')), msgItensNaoSalvos('falha no sistema', 'nada'));
  assert.strictEqual(textoParaATela('Erro (a (b) SQLITE_ERROR: x'), MSG_FALHA, 'parentese sem par');
  for (const t of ['Banco temporariamente ocupado. Tente novamente.', 'Erro interno do servidor', 'Erro ao verificar permissões', 'Geração de PDF indisponível', 'falha injetada pelo teste',
    'O Banco Central não respondeu agora. Digite a cotação à mão.', 'A caixa (2/4) não fechou: confira o item', 'Erro ao gerar código de visita', 'O material 10/20 e/ou a OS 5 não foram gravados',
    'Não foi possível gerar um número único para a proposta. Tente novamente.', 'Banco de dados não disponível']) assert.strictEqual(textoParaATela(t), t);
});

test('(b) o middleware', async () => {
  const app = express();
  app.use(respostaSemErroDoMotor);
  const rota = (u, f) => app.get(u, (req, res) => f(res));
  rota('/json', (r) => r.status(500).json({ error: 'SQLITE_ERROR: x', detalhes: { message: 'TypeError: y', stack: 'z', n: 1 }, itens: ['no such table: t', null, 2] }));
  rota('/busy', (r) => r.status(503).json({ error: MSG_OCUPADO, code: 'SQLITE_BUSY', retryAfter: 3 }));
  rota('/erro', (r) => r.status(500).json({ error: new Error('SQLITE_ERROR: x') }));
  rota('/texto', (r) => r.status(500).send('TypeError: x'));
  rota('/send', (r) => r.status(500).send({ error: 'SQLITE_ERROR: x' }));
  rota('/400', (r) => r.status(400).json({ error: 'A linha 2 (Cannot convert object) não pôde ser lida' }));
  rota('/200', (r) => r.json({ texto: 'SQLITE_ERROR: x', stack: 1 }));
  rota('/arquivo', (r) => r.status(500).send(Buffer.from('SQLITE_ERROR')));
  const log = []; const ce = console.error; console.error = (...a) => log.push(a.join(' '));
  const le = async (u) => { const r = await request(app).get(u); return r.type === 'application/json' ? r.body : r.text; };
  try {
    assert.deepStrictEqual(await le('/json'), { error: MSG_FALHA, detalhes: { message: MSG_FALHA, n: 1 }, itens: [MSG_FALHA, null, 2] });
    assert.ok(log.length === 1 && /\[500\] GET \/json .*SQLITE_ERROR: x/.test(log[0]), log.join('\n'));
    assert.deepStrictEqual(await le('/busy'), { error: MSG_OCUPADO, code: 'SQLITE_BUSY', retryAfter: 3 });
    assert.strictEqual(log.length, 1, 'nada trocado, nada a mais no log');
    assert.deepStrictEqual(await le('/erro?sig=abc'), { error: MSG_FALHA }); assert.ok(!/sig=/.test(log[1]));
    assert.strictEqual(await le('/texto'), MSG_FALHA); assert.deepStrictEqual(await le('/send'), { error: MSG_FALHA });
    assert.deepStrictEqual(await le('/400'), { error: 'A linha 2 (Cannot convert object) não pôde ser lida' });
    assert.deepStrictEqual(await le('/200'), { texto: 'SQLITE_ERROR: x', stack: 1 });
    assert.strictEqual((await request(app).get('/arquivo')).status, 500);
  } finally { console.error = ce; }
});

test('(c) o servidor de verdade', async () => {
  const S = await subirIndex({ NODE_OPTIONS: `-r "${path.join(__dirname, '..', 'helpers', 'falhaSqlInjetada.js').replace(/\\/g, '/')}"`, FALHA_SQL_METODOS: 'all', FALHA_SQL_INJETADA: 'FROM materiais_escritorio', FALHA_SQL_MSG: 'SQLITE_ERROR: no such column: segredo' });
  try {
    const r = await S.pedir('GET', '/api/engenharia/materiais-escritorio', { token: S.token });
    assert.deepStrictEqual([r.status, r.body], [500, { error: MSG_FALHA }]);
    assert.match(typeof S.log === 'function' ? S.log() : require('fs').readFileSync(S.log, 'utf8'), /\[500\] GET \/api\/engenharia\/materiais-escritorio .*no such column: segredo/);
    const semRota = await S.pedir('GET', '/%E0%A4%A');
    assert.ok(semRota.status >= 400 && !/\sat\s|node_modules/.test(String(semRota.body)), String(semRota.body));
  } finally { await S.parar(); }
});

(async () => {
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
