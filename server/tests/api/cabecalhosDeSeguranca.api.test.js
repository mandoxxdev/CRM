/**
 * Toda resposta do servidor leva `X-Content-Type-Options: nosniff` e `X-Frame-Options: SAMEORIGIN`, e nao diz a tecnologia
 * (`X-Powered-By`). Pelo `index.js` de verdade.
 *
 * As previas do sistema em iframe continuam: todas usam `srcDoc` ou `blob:` — conteudo da propria pagina, sem pedido ao servidor. O teste
 * da fonte abaixo avisa se aparecer um iframe apontando para outro lugar.
 *
 * Executar: cd server && node tests/api/cabecalhosDeSeguranca.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;

test('cabecalhos em toda resposta, inclusive erro, arquivo e previo do navegador', async () => {
  for (const [m, u, st] of [['GET', '/health', 200], ['GET', '/api/clientes', 401], ['POST', '/api/auth/login', 400], ['GET', '/api/uploads/logos/nao-existe.png', 404], ['OPTIONS', '/api/clientes', 204]]) {
    const r = await S.pedir(m, u, m === 'POST' ? { body: {} } : {});
    assert.deepStrictEqual([r.status, r.headers.get('x-content-type-options'), r.headers.get('x-frame-options'), r.headers.get('x-powered-by')], [st, 'nosniff', 'SAMEORIGIN', null], `${m} ${u}`);
  }
  const mau = await S.pedir('POST', '/api/auth/login', { headers: { 'Content-Type': 'application/json' } });
  assert.strictEqual(mau.headers.get('x-frame-options'), 'SAMEORIGIN');
});

test('os iframes da tela sao srcDoc ou blob', () => {
  const src = path.join(__dirname, '../../../client/src');
  const achados = [];
  const anda = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) return anda(p);
    if (!/\.jsx?$/.test(e.name) || /\.test\./.test(e.name)) return undefined;
    const t = fs.readFileSync(p, 'utf8');
    for (const m of t.matchAll(/<iframe\b/g)) {
      const tag = t.slice(m.index, m.index + 900).split('/>')[0].split('</iframe>')[0];
      if (/`<iframe srcDoc>`/.test(t.slice(m.index - 1, m.index + 20))) continue; // comentario
      const blob = /src=\{url\}/.test(tag) && /createObjectURL/.test(t);
      achados.push([e.name, /srcDoc=/.test(tag) || blob]);
    }
    return undefined;
  });
  anda(src);
  assert.ok(achados.length >= 4, 'achou ' + achados.length);
  assert.deepStrictEqual(achados.filter(([, ok]) => !ok), []);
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
