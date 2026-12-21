/**
 * Industrializacao — o arquivo da nota vem de fora: e lido com limite e mostrado como arquivo, nunca como pagina do sistema.
 *
 *   (a) leitor de XML: mesma arvore de sempre (namespace, entidade, CDATA, comentario, atributo) e os mesmos erros
 *   (b) o tempo do leitor cresce junto com o tamanho, tambem no XML mal formado
 *   (c) XML acima de 5 MB vira erro legivel no documento
 *   (d) PDF: o conteudo descomprimido tem teto; o texto de um PDF comum continua igual
 *   (e) aberto na aba, o XML sai como texto puro nos dois caminhos; baixado, sai como arquivo
 *   (f) o envio inteiro tem teto
 *
 * Executar: cd server && node tests/api/industrializacaoArquivoDeFora.api.test.js
 */
const assert = require('assert');
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const request = require('supertest');
const sqlite3 = require('sqlite3');
const PDFDocument = require('pdfkit');
const registrar = require('../../routes/industrializacao');
const importacao = require('../../services/industrializacao/importacao');
const relatorio = require('../../services/industrializacao/relatorio');
const { lerXml, extrairNfe } = require('../../services/industrializacao/nfeXml');
const { textoDoPdf } = require('../../services/industrializacao/pdfTexto');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
const P = '/api/comercial/industrializacao';
const db = new sqlite3.Database(':memory:');
const run = (s, p = []) => new Promise((ok, no) => db.run(s, p, function (e) { return e ? no(e) : ok(this.lastID); }));
const get1 = (s, p = []) => new Promise((ok, no) => db.get(s, p, (e, r) => (e ? no(e) : ok(r))));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'indfora-'));
const montar = (opcoes) => {
  const app = express(); app.use(express.json());
  registrar(app, db, (req, res, next) => { req.user = { id: 1 }; next(); }, (req, res, next) => next(), { dataDir, segredo: 's', leitorIA: null, ...opcoes });
  return app;
};
const nota = (miolo = '') => `<?xml version="1.0"?><nfeProc xmlns="http://x"><NFe><infNFe Id="NFe1"><ide><nNF>7</nNF></ide>${miolo}</infNFe></NFe></nfeProc>`;
const levou = (f) => { const t = process.hrtime.bigint(); let e = null; try { f(); } catch (x) { e = x; } return [Number(process.hrtime.bigint() - t) / 1e6, e]; };
const pdfkit = (linhas) => new Promise((ok) => { const d = new PDFDocument(); const b = []; d.on('data', (x) => b.push(x)); d.on('end', () => ok(Buffer.concat(b))); linhas.forEach((l) => d.text(l)); d.end(); });
const pdfCru = (conteudos) => Buffer.concat([Buffer.from('%PDF-1.4\n'), ...conteudos.flatMap((c) => [Buffer.from('<< /Filter /FlateDecode >>\nstream\n'), zlib.deflateSync(c, { level: 9 }), Buffer.from('\nendstream\n')])]);

test('(a) a mesma arvore e os mesmos erros', () => {
  const r = lerXml('\uFEFF<?xml version="1.0"?>\n<!DOCTYPE a><!-- <x> --><ns:a xmlns:ns="u" b = "1 &amp; 2" c=\'x>y\'>t&lt;<b/><c ></c >&#65;<![CDATA[<z>&amp;]]></ns:a>');
  assert.deepStrictEqual(r.filhos, [{ nome: 'a', attrs: { ns: 'u', b: '1 & 2', c: 'x>y' }, filhos: [
    { nome: 'b', attrs: {}, filhos: [], texto: '' }, { nome: 'c', attrs: {}, filhos: [], texto: '' }], texto: 't<A<z>&amp;' }]);
  assert.throws(() => lerXml('<a></b>'), /XML mal formado: <\/b> sem abertura/);
  assert.throws(() => lerXml('<a><b></b>'), /XML mal formado: tag sem fechamento/);
  assert.throws(() => lerXml('<a><!-- nao fecha</a>'), /XML mal formado: tag sem fechamento/);
  assert.throws(() => lerXml('<a b=1></a>'), /XML mal formado: tag inválida/);
  assert.strictEqual(extrairNfe(nota()).numero, '7');
});

test('(b) tempo proporcional ao tamanho', () => {
  for (const [nome, peca] of [['comentario', '<!--'], ['cdata', '<![CDATA['], ['pi', '<?'], ['menor', '<'], ['doctype', '<!DOCTYPE'], ['aspas', '<a b="'], ['atributo', '<a b'], ['fecha', '</']]) {
    const [ms, e] = levou(() => lerXml(nota(peca.repeat(Math.ceil(1000000 / peca.length)))));
    assert.ok(e, nome + ' deveria recusar');
    assert.ok(ms < 1500, `${nome}: ${ms.toFixed(0)} ms`);
  }
  const itens = Array.from({ length: 5000 }, (_, i) => `<det nItem="${i + 1}"><prod><cProd>${i}</cProd></prod></det>`).join('');
  const [ms, e] = levou(() => assert.strictEqual(extrairNfe(nota(itens)).itens.length, 5000));
  assert.strictEqual(e, null); assert.ok(ms < 3000, ms + ' ms');
});

test('(d) PDF', async () => {
  const t = textoDoPdf(await pdfkit(['DANFE - NOTA (via 1)', 'VALOR TOTAL 100,00']));
  assert.ok(/DANFE - NOTA \(via 1\)/.test(t) && /VALOR TOTAL 100,00/.test(t), t);
  const bom = Buffer.from('BT 1 0 0 1 10 700 Tm (linha um) Tj 0 -12 Td (linha (dois)) Tj ET');
  const antes = process.memoryUsage().rss;
  const [ms, e] = levou(() => assert.strictEqual(textoDoPdf(pdfCru([bom, Buffer.alloc(100 * 1024 * 1024, 32)])), 'linha um\nlinha (dois)'));
  assert.strictEqual(e, null, e && e.message);
  assert.ok(ms < 3000, ms + ' ms'); assert.ok(process.memoryUsage().rss - antes < 120 * 1024 * 1024, 'memoria');
  for (const [nome, c] of [['muitos', Array(60).fill(Buffer.alloc(9 * 1024 * 1024, 32))], ['parenteses', [Buffer.from('BT ' + '('.repeat(1e6))]],
    ['escapes', [Buffer.from('BT ' + '(\\'.repeat(5e5))]], ['digitos', [Buffer.from('BT ' + '1'.repeat(1e6))]], ['numeros', [Buffer.from('BT ' + '1 '.repeat(5e5))]],
    ['mapa', [Buffer.from('begincmap ' + 'beginbfchar '.repeat(8e4))]], ['faixas', [Buffer.from('begincmap beginbfrange\n' + '<0000> <1000> <0041>\n'.repeat(5e4) + 'endbfrange')]]]) {
    const [m, er] = levou(() => textoDoPdf(pdfCru(c)));
    assert.strictEqual(er, null, nome); assert.ok(m < 4000, `${nome}: ${m.toFixed(0)} ms`);
  }
  const [m2] = levou(() => textoDoPdf(Buffer.from('%PDF-1.4\n' + 'stream\nendstream'.repeat(2e5))));
  assert.ok(m2 < 3000, 'streams vazios ' + m2);
});

let app; let ordem;
const enviar = async (a, nome, buf) => { const r = await request(a).post(`${P}/ordens/${ordem}/documentos`).attach('arquivos', buf, nome); await importacao.aguardarFila(); return r; };
test('(c) XML acima do limite', async () => {
  const r = await enviar(app, 'g.xml', Buffer.from(nota(`<x>${'a'.repeat(5.1 * 1024 * 1024)}</x>`)));
  assert.strictEqual(r.status, 202);
  const d = await get1('SELECT status, mensagem FROM ind_documento WHERE id = ?', [r.body.documentos[0].id]);
  assert.deepStrictEqual(d, { status: 'erro', mensagem: 'XML grande demais para uma nota fiscal (máximo 5 MB).' });
});

test('(e) aberto na aba e texto; baixado e arquivo', async () => {
  const xml = nota('<h xmlns="http://www.w3.org/1999/xhtml">é</h>');
  const id = (await enviar(app, 'n.xml', Buffer.from(xml))).body.documentos[0].id;
  const base = `${P}/ordens/${ordem}/documentos/${id}/arquivo`;
  const token = relatorio.tokenDoArquivo ? relatorio.tokenDoArquivo('s', id) : relatorio.tokenDocumento('s', id);
  for (const u of [`${base}?inline=1`, `${P}/arquivo/${id}?t=${token}`]) {
    const r = await request(app).get(u);
    assert.deepStrictEqual([r.status, r.headers['content-type'], r.headers['x-content-type-options']], [200, 'text/plain; charset=utf-8', 'nosniff'], u);
    assert.strictEqual(r.text, xml);
  }
  const b = await request(app).get(base);
  assert.strictEqual(b.headers['content-type'], 'application/xml'); assert.ok(/^attachment/.test(b.headers['content-disposition']));
});

test('(f) teto do envio inteiro', async () => {
  const pequeno = montar({ maxBytesEnvio: 1000 });
  const antes = (await get1('SELECT COUNT(*) n FROM ind_documento')).n;
  const r = await request(pequeno).post(`${P}/ordens/${ordem}/documentos`).attach('arquivos', Buffer.alloc(600, 1), 'a.png').attach('arquivos', Buffer.alloc(600, 2), 'b.png');
  assert.deepStrictEqual([r.status, r.body.error], [400, 'Envio grande demais (máximo 200 MB por vez). Envie os arquivos em partes.']);
  assert.strictEqual((await get1('SELECT COUNT(*) n FROM ind_documento')).n, antes);
  assert.strictEqual((await request(pequeno).post(`${P}/ordens/${ordem}/documentos`).attach('arquivos', Buffer.alloc(900, 1), 'a.png')).status, 202);
  await importacao.aguardarFila();
});

(async () => {
  await run('CREATE TABLE clientes (id INTEGER PRIMARY KEY, razao_social TEXT, nome_fantasia TEXT, cnpj TEXT)');
  await run("INSERT INTO clientes (id, razao_social) VALUES (1, 'C')");
  await run('CREATE TABLE fornecedores (id INTEGER PRIMARY KEY, razao_social TEXT, nome_fantasia TEXT, cnpj TEXT, status TEXT)');
  await run('CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nome TEXT)');
  app = montar({});
  const o = await request(app).post(`${P}/ordens`).send({ cliente_id: 1, descricao: 'x' });
  ordem = o.body.id; assert.strictEqual(o.status, 201, JSON.stringify(o.body));
  for (const [n, f] of testes) {
    try { await f(); passed += 1; console.log('ok', n); } catch (e) { failed += 1; console.error('FALHOU', n, '\n', e.message); }
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
