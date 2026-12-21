/**
 * Nome de arquivo gravado no banco so e seguido se for nome simples de arquivo da propria pasta (services/arquivoDaPasta.js).
 *
 * Pelo `index.js` de verdade (pasta temporaria):
 *   (a) as funcoes: nome simples, arquivo na pasta, apagar, referencia de imagem, id como pedaco de nome
 *   (b) o cadastro do cliente e o do produto recusam valor que nao e nome simples nem endereco http(s)
 *   (c) o que o cadastro aceita continua aceito: nome simples, http(s), vazio
 *       e o endereco do proprio sistema, que vira o nome simples; o valor antigo IGUAL ao gravado nao impede salvar (a tela reenvia tudo)
 *   (d) valor ruim que ja estava gravado: trocar a imagem nao mexe em nada fora da pasta; clonar nao copia
 *   (e) o caminho normal: trocar a imagem apaga a antiga; clonar copia
 *   (f) o id da URL entra limpo no nome do arquivo gravado
 *   (g) na fonte (as rotas dos cadastros do index.js, e tudo em routes/ e services/), o nome juntado com a pasta e feito pelo proprio codigo (helpers/reguaDoNomeDeArquivo.js)
 *
 * Executar: cd server && node tests/api/arquivoSoDaPasta.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { subirIndex } = require('../helpers/indexReal');
const A = require('../../services/arquivoDaPasta');
const { nomeArquivoPdfOs } = require('../../services/pdfOs');
const { materialPhotoFilename } = require('../../services/almoxarifado/materialPhoto');
const { conferirNomes } = require('../helpers/reguaDoNomeDeArquivo');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
let S;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const form = (campo, nome = 'nova.png') => { const f = new FormData(); f.append(campo, new Blob([PNG], { type: 'image/png' }), nome); return f; };
const RUINS = ['../fora.txt', '..\\fora.txt', '/api/uploads/outra/x.png', '/api/uploads/logos/../x.png', 'sub/x.png', '..', 'C:x.png', 12, { a: 1 }];
const achar = (dir, re) => fs.readdirSync(dir).filter((n) => re.test(n));
function pastaDe(nome) {
  const acha = (d, p) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (!e.isDirectory()) continue; const c = path.join(d, e.name); if (e.name === nome) return c; const r = p > 0 && acha(c, p - 1); if (r) return r; } return null; };
  const r = acha(S.pasta, 3); assert.ok(r, 'pasta ' + nome); return r;
}

test('(a) funcoes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-adp-'));
  fs.mkdirSync(path.join(d, 'p')); fs.mkdirSync(path.join(d, 'p', 'sub'));
  fs.writeFileSync(path.join(d, 'p', 'a b.png'), 'x'); fs.writeFileSync(path.join(d, 'fora.txt'), 'x');
  const p = path.join(d, 'p');
  assert.strictEqual(A.arquivoNaPasta(p, 'a b.png'), path.join(p, 'a b.png'));
  for (const r of [...RUINS, 'sub', '', null, undefined, 'nao-existe.png']) assert.strictEqual(A.arquivoNaPasta(p, r), null, String(r));
  assert.strictEqual(A.apagarDaPasta(p, '../fora.txt'), false);
  assert.ok(fs.existsSync(path.join(d, 'fora.txt')));
  assert.strictEqual(A.apagarDaPasta(p, 'a b.png'), true);
  for (const r of RUINS) assert.strictEqual(A.referenciaDeImagemValida(r), false, String(r));
  for (const b of ['', null, undefined, 'x.png', 'https://a.com/b.png']) assert.strictEqual(A.referenciaDeImagemValida(b), true, String(b));
  assert.strictEqual(A.referenciaDeImagemValida('data:image/png;base64,AA'), false);
  assert.strictEqual(A.referenciaDeImagemValida('data:image/png;base64,AA', { aceitaData: true }), true);
  assert.strictEqual(A.idParaNome('../x/7'), '___x_7'); assert.strictEqual(A.idParaNome(12), '12');
  fs.rmSync(d, { recursive: true });
});

let cli; let prod;
test('(b)(c) cliente', async () => {
  cli = (await S.pedir('POST', '/api/clientes', { token: S.token, body: { razao_social: 'Cliente A' } })).body.id;
  for (const r of RUINS) {
    const x = await S.pedir('PUT', `/api/clientes/${cli}`, { token: S.token, body: { logo_url: r } });
    assert.deepStrictEqual([x.status, x.body.error], [400, 'Logo inválido: envie a imagem pelo botão do logo.'], String(r));
  }
  for (const b of ['logo_1.png', 'https://a.com/b.png', '']) {
    assert.strictEqual((await S.pedir('PUT', `/api/clientes/${cli}`, { token: S.token, body: { logo_url: b } })).status, 200, b);
    assert.strictEqual((await S.get('SELECT logo_url v FROM clientes WHERE id = ?', [cli])).v, b || null);
  }
});
test('(b)(c) produto', async () => {
  for (const r of RUINS) {
    const x = await S.pedir('POST', '/api/produtos', { token: S.token, body: { codigo: 'P-A-01', nome: 'P', imagem: r } });
    assert.deepStrictEqual([x.status, x.body.error], [400, 'Imagem inválida: envie a foto pelo botão da imagem do produto.'], String(r));
  }
  const c = await S.pedir('POST', '/api/produtos', { token: S.token, body: { codigo: 'P-A-01', nome: 'P', imagem: 'x.png' } });
  assert.strictEqual(c.status, 200); prod = c.body.id;
  for (const r of RUINS) assert.strictEqual((await S.pedir('PUT', `/api/produtos/${prod}`, { token: S.token, body: { imagem: r } })).status, 400, String(r));
  for (const b of ['y.png', 'https://a.com/b.png', null]) assert.strictEqual((await S.pedir('PUT', `/api/produtos/${prod}`, { token: S.token, body: { imagem: b } })).status, 200, String(b));
});

test('(c) endereco do proprio sistema e valor antigo reenviado', async () => {
  const cliente = (body) => S.pedir('PUT', `/api/clientes/${cli}`, { token: S.token, body });
  const produto = (body) => S.pedir('PUT', `/api/produtos/${prod}`, { token: S.token, body });
  const L = () => S.get('SELECT logo_url v, telefone t FROM clientes WHERE id = ?', [cli]); const P = () => S.get('SELECT imagem v, ncm t FROM produtos WHERE id = ?', [prod]);
  assert.strictEqual((await cliente({ logo_url: '/api/uploads/logos/x.png' })).status, 200); assert.strictEqual((await L()).v, 'x.png');
  assert.strictEqual((await produto({ imagem: '/api/uploads/produtos/y.png' })).status, 200); assert.strictEqual((await P()).v, 'y.png');
  assert.strictEqual((await cliente({ logo_url: '/api/uploads/produtos/x.png' })).status, 400, 'a pasta do outro cadastro');
  const novo = await S.pedir('POST', '/api/produtos', { token: S.token, body: { codigo: 'P-A-09', nome: 'P', imagem: '/api/uploads/produtos/z.png' } });
  assert.strictEqual((await S.get('SELECT imagem v FROM produtos WHERE id = ?', [novo.body.id])).v, 'z.png');
  const VELHO = '/uploads/antigo/x.png';
  await S.run('UPDATE clientes SET logo_url = ? WHERE id = ?', [VELHO, cli]); await S.run('UPDATE produtos SET imagem = ? WHERE id = ?', [VELHO, prod]);
  assert.strictEqual((await cliente({ logo_url: VELHO, telefone: '11' })).status, 200); assert.deepStrictEqual(await L(), { v: VELHO, t: '11' });
  assert.strictEqual((await produto({ imagem: VELHO, ncm: '22' })).status, 200); assert.deepStrictEqual(await P(), { v: VELHO, t: '22' });
  assert.strictEqual((await cliente({ logo_url: VELHO + 'x' })).status, 400); assert.strictEqual((await produto({ imagem: VELHO + 'x' })).status, 400);
  assert.strictEqual((await S.pedir('PUT', '/api/clientes/999999', { token: S.token, body: { logo_url: 'x.png' } })).status, 404);
});

test('(d) valor ruim ja gravado nao e seguido', async () => {
  const logos = pastaDe('logos'); const produtos = pastaDe('produtos');
  const f1 = path.join(path.dirname(logos), 'fora-logo.txt'); const f2 = path.join(path.dirname(produtos), 'fora-produto.txt');
  fs.writeFileSync(f1, 'x'); fs.writeFileSync(f2, 'x');
  await S.run('UPDATE clientes SET logo_url = ? WHERE id = ?', ['../fora-logo.txt', cli]);
  await S.run('UPDATE produtos SET imagem = ? WHERE id = ?', ['../fora-produto.txt', prod]);
  const cl = await S.pedir('POST', `/api/produtos/${prod}/clonar`, { token: S.token, body: {} });
  assert.strictEqual(cl.status, 200); assert.strictEqual(cl.body.imagem_copiada, false);
  const a = await S.pedir('POST', `/api/clientes/${cli}/logo`, { token: S.token, body: form('logo') });
  const b = await S.pedir('POST', `/api/produtos/${prod}/imagem`, { token: S.token, body: form('imagem') });
  assert.deepStrictEqual([a.status, b.status], [200, 200], JSON.stringify([a.body, b.body]));
  assert.ok(fs.existsSync(f1), 'cliente'); assert.ok(fs.existsSync(f2), 'produto');
});

test('(e) caminho normal: troca apaga a antiga, clonar copia', async () => {
  const logos = pastaDe('logos'); const produtos = pastaDe('produtos');
  const antigoL = (await S.get('SELECT logo_url v FROM clientes WHERE id = ?', [cli])).v;
  const antigoP = (await S.get('SELECT imagem v FROM produtos WHERE id = ?', [prod])).v;
  assert.ok(fs.existsSync(path.join(logos, antigoL)) && fs.existsSync(path.join(produtos, antigoP)));
  assert.strictEqual((await S.pedir('POST', `/api/produtos/${prod}/clonar`, { token: S.token, body: {} })).body.imagem_copiada, true);
  assert.strictEqual(achar(produtos, /^produto_clone_/).length, 1);
  await S.pausa(5);
  await S.pedir('POST', `/api/clientes/${cli}/logo`, { token: S.token, body: form('logo', 'b.png') });
  await S.pedir('POST', `/api/produtos/${prod}/imagem`, { token: S.token, body: form('imagem', 'b.png') });
  assert.ok(!fs.existsSync(path.join(logos, antigoL)), 'logo antigo'); assert.ok(!fs.existsSync(path.join(produtos, antigoP)), 'imagem antiga');
});

test('(f) id limpo no nome do arquivo', async () => {
  const logos = pastaDe('logos'); const fora = path.dirname(logos);
  const antes = fs.readdirSync(fora).length;
  const r = await S.pedir('POST', `/api/clientes/${encodeURIComponent('x/../../zz')}/logo`, { token: S.token, body: form('logo') });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(fs.readdirSync(fora).length, antes, 'arquivo fora da pasta');
  assert.strictEqual(achar(logos, /^cliente_x_______zz_/).length, 1, achar(logos, /cliente/).join());
});

const ler = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
const ROTA_COBERTA = /^app\.\w+\('\/api\/(grupos|familias|clientes|produtos|uploads|conta|custos-viagens|engenharia|operacional)\b/;
// O trecho da linha, no index.js: a rota em que ela esta.
const nasRotasDosCadastros = (linhas, i) => { let k = i; while (k > 0 && !/^\S.*[({]\s*$/.test(linhas[k])) k -= 1; return ROTA_COBERTA.test(linhas[k]); };
const arquivosDe = (d) => fs.readdirSync(path.join(__dirname, '..', '..', d), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? arquivosDe(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
// Conferidos a mao: a regua nao sabe provar, e o nome e do codigo.
const CONFERIDOS = [
  'fs.statSync(path.join(backupDir, f)).mtimeMs', // copias do banco: nomes lidos da propria pasta
  'fs.unlinkSync(path.join(backupDir, nome))', // idem
  'path.join(backupDir, `database-${stamp}.sqlite${suffix}`)', // data e sufixo fixo
  "path.join(dir, `${hash}${det ? (EXT[det.tipo] || EXT[det.mime] || '') : '.bin'}`)", // sha256 e extensao da tabela
  'path.join(dataDir, SECRETS_FILENAME)', // constante
  "path.join(pastaThumbs, `w${w}_${nome.replace(/\\.[^.]+$/, '')}.webp`)", // `nome` passou pelo path.basename e por /^[\w.-]+$/; `w` e numero
];
const semConferidos = (achados) => achados.filter((a) => !CONFERIDOS.some((c) => a.includes(c)));

test('(g) regua na fonte', () => {
  // controle positivo: o valor do banco ou do pedido e pego com o nome que tiver, direto ou de segunda mao
  const pega = (corpo) => conferirNomes(`app.get('/x', (req, res) => {\n${corpo}`).achados.length;
  for (const ruim of ['  const filename = row.foto;\n  path.join(uploadsXDir, filename);', '  path.join(uploadsXDir, row.foto);', '  path.join(dir, nome);',
    "  const a = req.params.id;\n  const nome = 'x_' + a + '.png';\n  path.join(pasta, nome);", '  path.join(uploadsXDir, `x/${Date.now()}`);',
    '  const nome = path.basename(x);\n  const nome2 = nome + b;\n  path.join(dir, nome2);']) assert.strictEqual(pega(ruim), 1, ruim);
  for (const bom of ["  const nome = 'x_' + idParaNome(id) + '_' + Date.now();\n  path.join(uploadsXDir, nome);", '  const n = path.basename(y);\n  path.join(dir, `a_${n}.pdf`);',
    '  for (const nome of fs.readdirSync(dir)) {\n  path.join(dir, nome);']) assert.strictEqual(pega(bom), 0, bom);

  const idx = conferirNomes(ler('index.js'), nasRotasDosCadastros);
  const outros = [...arquivosDe('routes'), ...arquivosDe('services')].map((f) => { const r = conferirNomes(ler(f)); return { vistos: r.vistos, achados: r.achados.map((a) => `${f}:${a}`) }; });
  const vistos = outros.reduce((n, r) => n + r.vistos, 0);
  assert.ok(idx.vistos >= 9 && vistos >= 20, `a varredura achou ${idx.vistos} e ${vistos}`);
  const achados = [...idx.achados, ...outros.flatMap((r) => r.achados)];
  assert.deepStrictEqual(semConferidos(achados), []);
  assert.deepStrictEqual(CONFERIDOS.filter((c) => !achados.some((a) => a.includes(c))), [], 'conferido que nao existe mais: tirar da lista');
  // as funcoes de nome que a regua aceita devolvem mesmo nome simples
  for (const ruim of ['../a/b.png', '..\\a.png', 'a/../../b', '..']) {
    for (const n of [nomeArquivoPdfOs(ruim, ruim, 1), materialPhotoFilename(ruim), A.idParaNome(ruim)]) assert.ok(!n || !/[\\/]/.test(n), `${ruim} -> ${n}`);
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
