/**
 * As fotos de fornecedor, grupo homologado e material de escritorio saem com endereco assinado (12 h), pelo `index.js` de verdade:
 *   (a) Compras: enviar, listar e abrir devolvem um endereco que abre a imagem; o mesmo caminho sem assinatura responde 404
 *   (b) material de escritorio: catalogo, cadastro e envio idem; a solicitacao de compra guardada relê a foto com endereco novo
 *   (c) o pedido impresso do Compras nao usa nenhuma das tres
 *
 * Executar: cd server && node tests/api/fotosDoCadastroAssinadas.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { subirIndex } = require('../helpers/indexReal');

let passed = 0; let failed = 0;
const testes = [];
const test = (n, f) => testes.push([n, f]);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
let S;
const url = (u) => `http://127.0.0.1:${S.porta}${u}`;
const enviar = async (rota) => {
  const fd = new FormData(); fd.append('foto', new Blob([PNG], { type: 'image/png' }), 'x.png');
  const r = await fetch(url(rota), { method: 'POST', headers: { Authorization: `Bearer ${S.token}` }, body: fd });
  const corpo = await r.json(); assert.strictEqual(r.status, 200, JSON.stringify(corpo)); return corpo;
};
const ler = async (rota) => { const r = await S.pedir('GET', rota, { token: S.token }); assert.strictEqual(r.status, 200, rota); return r.body; };
async function abre(endereco, rotulo) {
  assert.ok(endereco, `${rotulo}: sem endereco`);
  const r = await fetch(url(endereco));
  assert.strictEqual(r.status, 200, `${rotulo}: ${endereco}`);
  assert.match(r.headers.get('content-type'), /^image\/png/, rotulo);
  assert.strictEqual((await fetch(url(endereco.split('?')[0]))).status, 404, `${rotulo}: sem assinatura`);
}

test('(a) fornecedor e grupo homologado', async () => {
  const g = (await S.pedir('POST', '/api/compras/grupos', { token: S.token, body: { nome: 'Chapas', numero: 10 } })).body.id;
  const f = (await S.pedir('POST', '/api/compras/fornecedores', { token: S.token, body: { razao_social: 'ACO', grupo_id: g } })).body.id;
  assert.strictEqual((await ler(`/api/compras/grupos/${g}`)).foto_src, null, 'sem foto: null');
  await abre((await enviar(`/api/compras/grupos/${g}/foto`)).url, 'envio do grupo');
  await abre((await enviar(`/api/compras/fornecedores/${f}/foto`)).url, 'envio do fornecedor');
  await abre((await ler('/api/compras/grupos')).find((x) => x.id === g).foto_src, 'lista de grupos');
  await abre((await ler(`/api/compras/grupos/${g}`)).foto_src, 'grupo');
  await abre((await ler('/api/compras/fornecedores')).find((x) => x.id === f).foto_src, 'lista de fornecedores');
  await abre((await ler(`/api/compras/fornecedores/${f}`)).foto_src, 'ficha');
  await abre((await ler(`/api/compras/grupos/${g}/fornecedores`))[0].foto_src, 'fornecedores do grupo');
  for (const [rota, body] of [[`/api/compras/grupos/${g}/foto-base64`], [`/api/compras/fornecedores/${f}/foto-base64`]]) {
    const r = await S.pedir('POST', rota, { token: S.token, body: body || { foto_base64: `data:image/png;base64,${PNG.toString('base64')}` } });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body)); await abre(r.body.url, rota);
  }
});

test('(b) material de escritorio e a solicitacao de compra', async () => {
  const m = (await S.pedir('POST', '/api/engenharia/materiais-escritorio', { token: S.token, body: { nome: 'CANETA' } })).body.id;
  await abre((await enviar(`/api/engenharia/materiais-escritorio/${m}/foto`)).foto_url, 'envio');
  const doCatalogo = (await ler('/api/engenharia/materiais-escritorio')).materiais.find((x) => x.id === m);
  await abre(doCatalogo.foto_url, 'catalogo');
  assert.ok(!('foto' in doCatalogo));
  await abre((await ler('/api/engenharia/materiais-escritorio/admin')).materiais.find((x) => x.id === m).foto_url, 'cadastro');
  const nova = await S.pedir('POST', '/api/solicitacoes-compra', { token: S.token, body: { setor: 'Engenharia', itens: [
    { material_tipo: 'escritorio', material_id: m, nome: 'CANETA', quantidade: 1, foto_url: doCatalogo.foto_url },
    { material_tipo: 'escritorio', material_id: m, nome: 'OUTRA', quantidade: 1, foto_url: '/api/uploads/materiais-escritorio/outra.png' },
    { material_tipo: 'outro', nome: 'AVULSO', quantidade: 1, foto_url: '/x.png' }] } });
  const gravado = await S.get('SELECT foto_url FROM solicitacoes_compra_itens WHERE solicitacao_id = ? ORDER BY id LIMIT 1', [nova.body.id]);
  assert.strictEqual(gravado.foto_url, doCatalogo.foto_url.split('?')[0], 'o prazo do endereco nao vai para o banco');
  const { itens } = await ler(`/api/compras/solicitacoes-compra/${nova.body.id}`);
  await abre(itens[0].foto_url, 'solicitacao');
  assert.strictEqual(itens[1].foto_url, itens[0].foto_url, 'a foto e a do material do cadastro, nao o texto recebido');
  assert.strictEqual(itens[2].foto_url, '/x.png'); assert.ok(!('foto_do_cadastro' in itens[0]));
});

test('(c) o documento do pedido de compra nao referencia as tres pastas', () => {
  const dir = path.join(__dirname, '..', '..', 'services', 'compras');
  for (const f of fs.readdirSync(dir)) assert.ok(!/uploads\/(fornecedores|grupos-compras|materiais-escritorio)/.test(fs.readFileSync(path.join(dir, f), 'utf8')), f);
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
