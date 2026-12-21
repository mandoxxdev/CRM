/**
 * Texto livre que sai em HTML ou em cabecalho sai escapado: e-mail da solicitacao de material de escritorio, titulo e prioridade do PDF da
 * OS e o nome do comprovante de viagem no download (pelo `index.js` de verdade).
 *
 * Executar: cd server && node tests/api/textoLivreEscapado.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { subirIndex } = require('../helpers/indexReal');
const { htmlDaSolicitacao } = require('../../services/emailMaterialEscritorio');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;

test('e-mail: nome, e-mail, unidade e observacoes escapados; o resto igual', () => {
  const h = htmlDaSolicitacao({ solicitacaoId: 7, solicitanteNome: 'Ana <b>', userEmail: 'a"@x', observacoes: '<i> & "aspas"', itens: [{ nome: 'Papel <A4>', quantidade: 3, unidade: '<cx>' }] });
  for (const t of ['Ana &lt;b&gt;', 'a&quot;@x', '&lt;i&gt; &amp; &quot;aspas&quot;', 'Papel &lt;A4&gt;', '&lt;cx&gt;', '<strong>ID:</strong> 7', '>3</td>']) assert.ok(h.includes(t), t);
  assert.ok(!/<b>|<i>|<cx>|<A4>/.test(h));
  assert.ok(!htmlDaSolicitacao({ solicitacaoId: 7, solicitanteNome: 'A', itens: [] }).includes('Observações'));
});

test('PDF da OS: numero no titulo e prioridade na classe', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../index.js'), 'utf8');
  assert.ok(src.includes('<title>Ordem de Serviço ${esc(os.numero_os)}</title>'));
  const ini = src.indexOf('function gerarHTMLOS('); const corpo = src.slice(ini, src.indexOf('Erro na função gerarHTMLOS', ini));
  const crus = corpo.match(/\$\{\(?os\.\w+[^?`}]*\}/g) || [];
  assert.deepStrictEqual(crus, []);
  assert.ok((corpo.match(/\$\{esc\(/g) || []).length > 5);
});

test('comprovante de viagem: baixa com o nome que a pessoa deu', async () => {
  const id = (await S.run("INSERT INTO custos_viagens (destino) VALUES ('X')").catch(async () => {
    const cols = await new Promise((ok) => S.get("SELECT group_concat(name) n FROM pragma_table_info('custos_viagens') WHERE \"notnull\" = 1 AND dflt_value IS NULL AND pk = 0").then((r) => ok(r.n.split(','))));
    return S.run(`INSERT INTO custos_viagens (${cols.join(',')}) VALUES (${cols.map(() => "'1'").join(',')})`);
  })).lastID;
  const f = new FormData(); f.append('arquivo', new Blob(['conteudo'], { type: 'application/pdf' }), 'nota.pdf');
  const up = await S.pedir('POST', `/api/custos-viagens/${id}/comprovante`, { token: S.token, body: f });
  assert.strictEqual(up.status, 200, JSON.stringify(up.body));
  for (const [nome, esperado] of [['nota.pdf', 'attachment; filename="nota.pdf"'],
    ['nota – “maio”.pdf', `attachment; filename="nota ? ?maio?.pdf"; filename*=UTF-8''${encodeURIComponent('nota – “maio”.pdf')}`], ['a"b.pdf', 'attachment; filename="a\\"b.pdf"']]) {
    await S.run('UPDATE custos_viagens_anexos SET nome_original = ? WHERE id = ?', [nome, up.body.id]);
    const r = await S.pedir('GET', `/api/custos-viagens/${id}/comprovante/${up.body.id}`, { token: S.token, ms: 8000 });
    assert.deepStrictEqual([r.status, r.headers.get('content-disposition'), r.headers.get('x-content-type-options'), r.body], [200, esperado, 'nosniff', 'conteudo'], nome);
  }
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
