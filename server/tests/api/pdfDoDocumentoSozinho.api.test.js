/**
 * O PDF comum (pedido de compra, relatorio) desenha so o que esta no documento (services/paginaDoDocumento.js), com o Chromium de verdade:
 *   (a) a aba: script nao roda, endereco de fora nao e buscado e nao segura o PDF; imagem em `data:` aparece
 *   (b) o pedido de compra pelo `index.js`: PDF com todas as paginas e a imagem do logo
 *   (c) as duas geracoes (comum e OS) preparam a aba
 *
 * Executar: cd server && node tests/api/pdfDoDocumentoSozinho.api.test.js
 */
const assert = require('assert');
const http = require('http');
const { subirIndex } = require('../helpers/indexReal');
const { soODocumento, semScript } = require('../../services/paginaDoDocumento');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
const conta = (pdf, re) => (pdf.toString('latin1').match(re) || []).length;
const paginas = (pdf) => conta(pdf, /\/Type\s*\/Page\b(?!s)/g);
const imagens = (pdf) => conta(pdf, /\/Subtype\s*\/Image/g);
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

test('(a) a aba do documento', async () => {
  let pedidos = 0;
  const srv = http.createServer((q, r) => { pedidos += 1; r.end('x'); }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const fora = `http://127.0.0.1:${srv.address().port}`;
  const html = `<link rel="stylesheet" href="${fora}/a.css"><h1 id="t">original</h1><img id="ok" src="${PNG}"><img src="${fora}/b.png"><iframe src="${fora}/c"></iframe>
    <script>document.getElementById('t').textContent = 'trocado'</script>`;
  const browser = await require('puppeteer').launch({ headless: true, args: ['--no-sandbox'] });
  try {
    const abrir = async (protegida) => {
      const page = await browser.newPage();
      if (protegida) { await semScript(page); await soODocumento(page); }
      await page.setContent(html, { waitUntil: ['load', 'domcontentloaded'], timeout: 20000 });
      const visto = await page.evaluate(() => [document.getElementById('t').textContent, document.getElementById('ok').naturalWidth]);
      const pdf = Buffer.from(await page.pdf()); await page.close();
      return [...visto, pdf.subarray(0, 5).toString()];
    };
    assert.deepStrictEqual(await abrir(false), ['trocado', 1, '%PDF-']); assert.ok(pedidos >= 3, 'controle: sem a protecao, a aba busca os tres');
    pedidos = 0;
    assert.deepStrictEqual(await abrir(true), ['original', 1, '%PDF-']); assert.strictEqual(pedidos, 0);
  } finally { await browser.close(); srv.close(); }
});

test('(b) o pedido de compra pelo servidor', async () => {
  const S = await subirIndex();
  try {
    const f = (await S.pedir('POST', '/api/compras/fornecedores', { token: S.token, body: { razao_social: 'ACO FORTE' } })).body.id;
    await S.run("INSERT INTO materiais_almoxarifado (codigo, nome, unidade) VALUES ('CH-1', 'CHAPA', 'KG')");
    const m = (await S.get("SELECT id FROM materiais_almoxarifado WHERE codigo = 'CH-1'")).id;
    const itens = Array.from({ length: 60 }, (_, i) => ({ material_id: m, descricao: `CHAPA ${i}`, quantidade: i + 1, unidade: 'KG', valor_unitario: 10 }));
    const c = await S.pedir('POST', '/api/compras/pedidos', { token: S.token, body: { fornecedor_id: f, itens } });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    const doc = await S.pedir('GET', `/api/compras/pedidos/${c.body.id}/documento`, { token: S.token });
    if (process.env.GUARDAR_HTML) require('fs').writeFileSync(process.env.GUARDAR_HTML, JSON.stringify({ html: doc.body }));
    assert.match(doc.body, /<img src="data:image/); assert.ok(!/(src|href)="(?!data:)/.test(doc.body), 'o documento traz tudo dentro dele');
    const r = await S.pedir('GET', `/api/compras/pedidos/${c.body.id}/documento.pdf`, { token: S.token, bruto: true });
    assert.deepStrictEqual([r.status, r.headers.get('content-type')], [200, 'application/pdf']);
    assert.ok(paginas(r.body) >= 2, `paginas: ${paginas(r.body)}`); assert.ok(imagens(r.body) >= 1, 'o logo saiu');
  } finally { await S.parar(); }
});

test('(c) as duas geracoes do index.js preparam a aba antes de carregar o documento', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'index.js'), 'utf8');
  assert.match(src, /await semScript\(page\);\n\s*await soODocumento\(page\);\n[^\n]*\n\s*await page\.setContent\(/, 'gerarPdfDeHtml');
  assert.match(src, /deviceScaleFactor: 2 \}\);\n\s*await soODocumento\(page\);[^\n]*\n\s*await page\.setContent\(/, 'PDF da OS');
});

(async () => {
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
