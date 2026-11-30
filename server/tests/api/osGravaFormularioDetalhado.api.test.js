/**
 * Etapa 280 (C423, RN-280.01..10) — a OS da Fabrica grava as datas e o resto do formulario detalhado.
 *
 * O bug: o formulario da Fabrica (`OSForm`, Editar e Nova OS) manda 32 colunas que existem na tabela — as 4 datas da C423
 * (entrada do pedido, entrega, ordem de producao, conferencia) e o resto do formulario detalhado —, mas o PUT so gravava 16 colunas
 * e o POST 14. A tela dizia "OS atualizada com sucesso" e, ao reabrir, os campos estavam vazios; o PDF imprimia a data prevista como
 * entrega e o dia da geracao como conferencia.
 *
 * Como se prova: o `index.js` de verdade numa pasta vazia (por spawn — molde osEncerradaRotas.api.test.js), pela rota; o servico por
 * unidade; e o gesto ate o PDF: PUT -> GET /:id -> `gerarHTMLOS` EXTRAIDO do index.js real (com o diaLocal real) -> o HTML tem as datas
 * gravadas. A rota gerar-pdf precisa do Chromium e fica de fora; ela le a OS com o mesmo `SELECT *` do GET /:id.
 * Datas de prova longe do relogio real (2031) — nenhuma pode coincidir com o dia de hoje (licao da Etapa 170).
 * Plano: docs/superpowers/plans/2026-11-30-almoxarifado-etapa280-os-grava-as-datas-e-o-formulario.md
 * Executar: cd server && node tests/api/osGravaFormularioDetalhado.api.test.js
 */
process.env.TZ = 'America/Sao_Paulo';
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3');
const diaLocal = require('../../services/diaLocal');
const { CSS_PAGE_OS } = require('../../services/pdfOs');

const SERVER_DIR = path.join(__dirname, '..', '..');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

let servico = null;
try { servico = require('../../services/osCamposDetalhados'); } catch (e) { /* vermelho por cenario, abaixo */ }
function svc() { assert.ok(servico, 'services/osCamposDetalhados.js nao existe'); return servico; }

let passed = 0; let failed = 0;
const testes = [];
function test(name, fn) { testes.push([name, fn]); }

let porta; let filho = null; let pasta; let logArq; let saiu = null;
async function j(m, u, tok, body) {
  const headers = { ...(tok ? { Authorization: 'Bearer ' + tok } : {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const r = await fetch(`http://127.0.0.1:${porta}/api${u}`, { method: m, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  let x = await r.text(); try { x = JSON.parse(x); } catch (e) { /* sem JSON */ }
  return [r.status, x];
}
function portaLivre() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}
const SEED = { email: 'e280osseed@t.com', senha: 'E280osseed!senha' };
process.on('exit', () => { try { if (filho) filho.kill(); } catch (e) { /* ja saiu */ } });

async function subir() {
  logArq = path.join(pasta, 'index.log');
  porta = await portaLivre();
  if (porta === 5000) porta = await portaLivre();
  const env = { ...process.env };
  for (const k of ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET', 'API_URL',
    'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'FALHA_SQL_INJETADA', 'FALHA_SQL_MSG', 'FALHA_SQL_METODOS', 'FALHA_SQL_PULAR', 'FALHA_SQL_MSGS', 'PROPOSTAS_PORTAO_DE_MODULO', 'RATE_LIMIT_WINDOW_MS']) delete env[k];
  Object.assign(env, { CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: SEED.email, SEED_ADMIN_PASSWORD: SEED.senha, RATE_LIMIT_MAX: '100000' });
  const out = fs.openSync(logArq, 'a');
  saiu = null;
  filho = spawn(process.execPath, ['-r', path.join(__dirname, '..', 'helpers', 'morreComOPai.js'), 'index.js'], {
    cwd: SERVER_DIR, env, stdio: ['pipe', out, out], windowsHide: true,
  });
  filho.on('exit', (code) => { saiu = code; });
  const fim = Date.now() + 60000;
  while (Date.now() < fim) {
    if (saiu !== null) throw new Error(`o index.js saiu cedo (codigo ${saiu})`);
    try {
      const [s, x] = await j('POST', '/auth/login', null, SEED);
      if (s === 200 && x && x.token) {
        const ate = Date.now() + 30000;
        while (Date.now() < ate && !/Banco de dados totalmente inicializado/.test(fs.readFileSync(logArq, 'utf8'))) await pausa(200);
        await pausa(1500);
        return x.token;
      }
    } catch (e) { /* ainda subindo */ }
    await pausa(200);
  }
  throw new Error('o index.js nao ficou pronto em 60 s');
}
async function descer() {
  if (filho && saiu === null) {
    const morreu = new Promise((r) => filho.once('exit', r));
    filho.kill();
    await Promise.race([morreu, pausa(10000)]);
  }
  filho = null;
}

let banco = null;
const run = (sql, p = []) => new Promise((res, rej) => banco.run(sql, p, function feito(e) { if (e) rej(e); else res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => banco.get(sql, p, (e, r) => (e ? rej(e) : res(r))));

// ── gerarHTMLOS do index.js real (o precedente de datasDoPdfDaOsNoDiaLocal / pdfOsRodape: o index.js abre banco e faz listen no import)
const FONTE = fs.readFileSync(path.join(SERVER_DIR, 'index.js'), 'utf8');
function extrairGerarHTMLOS(src) {
  const ini = src.indexOf('function gerarHTMLOS(');
  assert.ok(ini > 0, 'gerarHTMLOS sumiu');
  const marca = src.indexOf('Erro na função gerarHTMLOS', ini);
  assert.ok(marca > ini, 'fim de gerarHTMLOS nao achado');
  const fim = src.indexOf('\n}\n', marca);
  assert.ok(fim > marca, 'chave final de gerarHTMLOS nao achada');
  const corpo = src.slice(ini, fim + 2);
  // eslint-disable-next-line no-new-func
  return new Function('diaLocal', 'fs', 'path', 'resolveClientAsset', 'CSS_PAGE_OS', 'PORT', `${corpo}\nreturn gerarHTMLOS;`)(
    diaLocal, fs, path, () => path.join(pasta || os.tmpdir(), 'sem-logo-280.jpg'), CSS_PAGE_OS, 5000);
}

const ctx = { seq: 0 };
async function novaOs() {
  const numero = `OS-280-${++ctx.seq}`;
  const id = (await run(`INSERT INTO ordens_servico (numero_os, tipo_os, status, data_abertura, data_prevista, descricao)
    VALUES (?, 'FABRICACAO', 'pendente', '2031-03-01', '2031-03-20', 'OS DE PROVA')`, [numero])).lastID;
  return { id, numero };
}
const basicos = (o, extra = {}) => ({
  numero_os: o.numero, tipo_os: 'fabricacao', prioridade: 'normal', status: 'pendente', data_abertura: '2031-03-01',
  data_prevista: '2031-03-20', descricao: 'OS de prova', observacoes: '', responsavel_id: '', valor_total: 0, ...extra,
});
// O que o OSForm manda (os JSON em texto, os booleanos, a quantidade numero) — os 32 campos detalhados.
const DETALHE = {
  revisao: '03', numero_orcamento_aprovado: 'ORC-77', data_entrada_pedido: '2031-02-25', data_entrega: '2031-03-15', vendedor: 'Maria Souza',
  data_ordem_producao: '2031-03-02', documentacoes: JSON.stringify({ manual: true, data_book: false }), contrato_numero: 'CT-9',
  pedido_numero: 'PED-12', frete: 'CIF', montagem: 'Não inclusa', nivel_necessidade: 'Urgente', equipamento: 'ESPECIAL', quantidade: 3,
  nome_equipamento: 'Misturador', area_instalacao: 'A prova de explosão', volume_trabalho: '500 L', produto_processado: 'Tinta',
  densidade: '1,2', viscosidade: '300 cP', temperatura_trabalho: '40 °C', numero_serie: 'SN-280', pressao_trabalho: '2 bar',
  embalagem: 'Engradado', observacao_equipamento: 'Obs equip', configuracoes_equipamento: JSON.stringify({ redutor: 'R1', tampa: 'Bipartida' }),
  checklist_inspecao: JSON.stringify({ solda: 'OK' }), teste_final_aprovado: true, teste_final_reprovado: false,
  conferente_nome: 'João Conferente', data_conferencia: '2031-03-10', responsavel_assinatura: 'Ana Responsável',
};
const COLUNAS = Object.keys(DETALHE);
const GRAVADO = { ...DETALHE, teste_final_aprovado: 1, teste_final_reprovado: 0 };
const linhaDa = async (id) => get(`SELECT ${COLUNAS.join(', ')}, numero_os, descricao, status FROM ordens_servico WHERE id = ?`, [id]);
const so = (linha, cols) => Object.fromEntries(cols.map((c) => [c, linha[c]]));

// ── Unidade: o servico
test('[servico] a lista tem as 32 colunas do formulario, nenhuma das 16 de antes', () => {
  const cols = svc().CAMPOS_DETALHADOS_OS.map((c) => c.coluna);
  assert.deepStrictEqual([...cols].sort(), [...COLUNAS].sort());
  for (const velha of ['numero_os', 'data_abertura', 'data_prevista', 'data_inicio', 'data_conclusao', 'descricao', 'custo_real']) {
    assert.ok(!cols.includes(velha), velha);
  }
});

test('[RN-280.02] corpo sem nenhuma das 32 -> nenhuma coluna (nao apaga)', () => {
  assert.deepStrictEqual(svc().camposDetalhadosDoCorpo({ numero_os: 'X', descricao: 'Y' }), { colunas: [], valores: [] });
  assert.deepStrictEqual(svc().camposDetalhadosDoCorpo(undefined), { colunas: [], valores: [] });
});

test("[RN-280.02/.04/.05/.06/.07/.08] vazios: '' e null apagam (null); teste final vazio -> 0", () => {
  const r = svc().camposDetalhadosDoCorpo({ data_entrega: '', vendedor: null, quantidade: '', teste_final_aprovado: '', documentacoes: null, revisao: '' });
  assert.deepStrictEqual(r.erro, undefined);
  const m = Object.fromEntries(r.colunas.map((c, i) => [c, r.valores[i]]));
  assert.deepStrictEqual(m, { data_entrega: null, vendedor: null, quantidade: null, teste_final_aprovado: 0, documentacoes: null, revisao: null });
});

test('[RN-280.05/.06/.07/.08] conversoes aceitas: quantidade em texto, booleanos em 4 formas, objeto vira JSON, numero vira texto', () => {
  const r = svc().camposDetalhadosDoCorpo({ quantidade: '7', teste_final_aprovado: '1', teste_final_reprovado: 'false',
    checklist_inspecao: { solda: 'OK' }, densidade: 1.5 });
  const m = Object.fromEntries(r.colunas.map((c, i) => [c, r.valores[i]]));
  assert.deepStrictEqual(m, { quantidade: 7, teste_final_aprovado: 1, teste_final_reprovado: 0, checklist_inspecao: '{"solda":"OK"}', densidade: '1.5' });
  const r2 = svc().camposDetalhadosDoCorpo({ teste_final_aprovado: 0, teste_final_reprovado: 'true' });
  assert.deepStrictEqual(r2.valores, [0, 1]);
  // Fase 5 r2: as outras formas da RN-280.06 e os vazios que faltavam (null nas datas e na quantidade, '' nos JSON)
  assert.deepStrictEqual(svc().camposDetalhadosDoCorpo({ teste_final_aprovado: 1, teste_final_reprovado: '0' }).valores, [1, 0]);
  assert.deepStrictEqual(svc().camposDetalhadosDoCorpo({ teste_final_aprovado: null }).valores, [0]);
  const r3 = svc().camposDetalhadosDoCorpo({ data_conferencia: null, quantidade: null, checklist_inspecao: '', configuracoes_equipamento: '' });
  assert.deepStrictEqual(Object.fromEntries(r3.colunas.map((c, i) => [c, r3.valores[i]])),
    { quantidade: null, configuracoes_equipamento: null, checklist_inspecao: null, data_conferencia: null });
  // a borda de baixo da regua das datas (Fase 5 r1) e a de cima da quantidade
  assert.deepStrictEqual(svc().camposDetalhadosDoCorpo({ data_entrega: '1900-01-01', quantidade: Number.MAX_SAFE_INTEGER }).valores,
    ['1900-01-01', Number.MAX_SAFE_INTEGER]);
});

test('[RN-280.04..08] cada recusa com a mensagem literal', () => {
  const casos = [
    [{ data_entrada_pedido: '25/02/2031' }, 'Data de entrada do pedido inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ data_entrega: '2031-02-30' }, 'Data de entrega inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ data_entrega: '2031-03-15T10:00' }, 'Data de entrega inválida. Use uma data no formato AAAA-MM-DD.'],
    // Fase 5 r1: ano antes de 1900 o PDF nao imprime (o rodape voltava a ser o dia da geracao)
    [{ data_conferencia: '0202-05-01' }, 'Data da conferência inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ data_entrega: '1899-12-31' }, 'Data de entrega inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ quantidade: '99999999999999999999' }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    [{ quantidade: 1e20 }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    // Fase 5 r2: o numero com fracao e o sinal (so o texto '2.5' tinha prova)
    [{ quantidade: 2.5 }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    [{ quantidade: '+5' }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    // Fase 5 r2: duas invalidas -> a primeira na ordem da lista do servico (o contrato), nao a ultima
    [{ checklist_inspecao: 5, data_entrada_pedido: 'x' }, 'Data de entrada do pedido inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ data_ordem_producao: 'amanha' }, 'Data da ordem de produção inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ data_conferencia: 20310310 }, 'Data da conferência inválida. Use uma data no formato AAAA-MM-DD.'],
    [{ quantidade: 0 }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    [{ quantidade: '2.5' }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    [{ quantidade: 'abc' }, 'Quantidade inválida. Use um número inteiro maior que zero.'],
    [{ teste_final_aprovado: 'talvez' }, 'Teste final inválido. Use verdadeiro ou falso.'],
    [{ teste_final_reprovado: 2 }, 'Teste final inválido. Use verdadeiro ou falso.'],
    [{ documentacoes: 'nao e json' }, 'Documentações inválidas. Envie um objeto JSON.'],
    [{ configuracoes_equipamento: '[1,2]' }, 'Configurações do equipamento inválidas. Envie um objeto JSON.'],
    [{ checklist_inspecao: 5 }, 'Checklist de inspeção inválido. Envie um objeto JSON.'],
    // Fase 2 I2: texto JSON que nao e objeto — "null" gravado quebrava o Editar (formData.documentacoes.manual de null)
    [{ documentacoes: 'null' }, 'Documentações inválidas. Envie um objeto JSON.'],
    [{ checklist_inspecao: 'true' }, 'Checklist de inspeção inválido. Envie um objeto JSON.'],
    [{ configuracoes_equipamento: [] }, 'Configurações do equipamento inválidas. Envie um objeto JSON.'],
    [{ vendedor: { nome: 'x' } }, 'Campo vendedor inválido. Envie um texto.'],
    [{ conferente_nome: true }, 'Campo conferente_nome inválido. Envie um texto.'],
  ];
  for (const [corpo, msg] of casos) {
    assert.deepStrictEqual(svc().camposDetalhadosDoCorpo(corpo), { erro: msg }, JSON.stringify(corpo));
  }
});

// ── Pela rota (index.js real)
test('[RN-280.01] PUT com o formulario inteiro grava as 32 colunas; o GET da OS e a lista devolvem o gravado', async () => {
  const o = await novaOs();
  const [s, x] = await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, DETALHE));
  assert.strictEqual(s, 200, JSON.stringify(x));
  assert.strictEqual(x.message, 'Ordem de Serviço atualizada com sucesso');
  assert.deepStrictEqual(so(await linhaDa(o.id), COLUNAS), GRAVADO);
  const [sg, g] = await j('GET', `/operacional/ordens-servico/${o.id}`, ctx.T);
  assert.strictEqual(sg, 200);
  assert.deepStrictEqual(so(g, COLUNAS), GRAVADO);
  const [sl, lista] = await j('GET', `/operacional/ordens-servico?search=${encodeURIComponent(o.numero)}`, ctx.T);
  assert.strictEqual(sl, 200);
  const daLista = lista.find((l) => l.id === o.id);
  assert.ok(daLista, 'a OS nao veio na lista');
  assert.deepStrictEqual(so(daLista, COLUNAS), GRAVADO);
});

test('[RN-280.02] PUT so com os basicos nao apaga as 32; com data_entrega "" apaga so ela', async () => {
  const o = await novaOs();
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, DETALHE)))[0], 200);
  const [s] = await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, { descricao: 'Mudou so a descricao' }));
  assert.strictEqual(s, 200);
  const l = await linhaDa(o.id);
  assert.strictEqual(l.descricao, 'MUDOU SO A DESCRICAO', 'a descricao (de antes) continua em maiusculas');
  assert.deepStrictEqual(so(l, COLUNAS), GRAVADO);
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, { data_entrega: '' })))[0], 200);
  assert.deepStrictEqual(so(await linhaDa(o.id), COLUNAS), { ...GRAVADO, data_entrega: null });
});

test('[RN-280.04/.10] PUT com data invalida -> 400 literal e nada gravado (nem as basicas, nem o status)', async () => {
  const o = await novaOs();
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, DETALHE)))[0], 200);
  const antes = await linhaDa(o.id);
  const corpo = basicos(o, { ...DETALHE, descricao: 'Nao pode gravar', status: 'cancelado', vendedor: 'Outro', data_conferencia: '2031-13-01' });
  assert.deepStrictEqual(await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, corpo),
    [400, { error: 'Data da conferência inválida. Use uma data no formato AAAA-MM-DD.' }]);
  assert.deepStrictEqual(await linhaDa(o.id), antes);
});

test('[RN-280.01] reabrir e salvar de novo sem mexer (o que o OSForm monta da linha da lista) -> 200 e nada muda', async () => {
  const o = await novaOs();
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, DETALHE)))[0], 200);
  const [, lista] = await j('GET', `/operacional/ordens-servico?search=${encodeURIComponent(o.numero)}`, ctx.T);
  const row = lista.find((l) => l.id === o.id);
  // O useEffect do OSForm (client/src/components/operacional/OSForm.js:165-210), reduzido aos 32 campos
  const d = (v) => (v ? String(v).split('T')[0] : '');
  const doForm = {
    revisao: row.revisao || '00', numero_orcamento_aprovado: row.numero_orcamento_aprovado || '', data_entrada_pedido: d(row.data_entrada_pedido),
    data_entrega: d(row.data_entrega), data_ordem_producao: d(row.data_ordem_producao), vendedor: row.vendedor || '',
    contrato_numero: row.contrato_numero || '', pedido_numero: row.pedido_numero || '', frete: row.frete || 'EXW', montagem: row.montagem || 'Inclusa',
    nivel_necessidade: row.nivel_necessidade || 'Normal', equipamento: row.equipamento || 'PADRÃO', quantidade: row.quantidade || 1,
    nome_equipamento: row.nome_equipamento || '', area_instalacao: row.area_instalacao || 'Segura', volume_trabalho: row.volume_trabalho || '',
    produto_processado: row.produto_processado || '', densidade: row.densidade || '', viscosidade: row.viscosidade || '',
    temperatura_trabalho: row.temperatura_trabalho || '', numero_serie: row.numero_serie || '', pressao_trabalho: row.pressao_trabalho || '',
    embalagem: row.embalagem || '', observacao_equipamento: row.observacao_equipamento || '',
    documentacoes: JSON.stringify(JSON.parse(row.documentacoes)), configuracoes_equipamento: JSON.stringify(JSON.parse(row.configuracoes_equipamento)),
    checklist_inspecao: JSON.stringify(JSON.parse(row.checklist_inspecao)),
    teste_final_aprovado: !!row.teste_final_aprovado, teste_final_reprovado: !!row.teste_final_reprovado,
    conferente_nome: row.conferente_nome || '', data_conferencia: d(row.data_conferencia), responsavel_assinatura: row.responsavel_assinatura || '',
  };
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, doForm)))[0], 200);
  assert.deepStrictEqual(so(await linhaDa(o.id), COLUNAS), GRAVADO);
});

test('[RN-280.03] POST (Nova OS da Fabrica) grava as 32; POST com quantidade invalida -> 400 e a OS nao nasce', async () => {
  const numero = `OS-280-N${++ctx.seq}`;
  const [s, x] = await j('POST', '/operacional/ordens-servico', ctx.T, { ...basicos({ numero }), ...DETALHE });
  assert.strictEqual(s, 200, JSON.stringify(x));
  assert.deepStrictEqual(so(await linhaDa(x.id), COLUNAS), GRAVADO);
  const outro = `OS-280-N${++ctx.seq}`;
  assert.deepStrictEqual(await j('POST', '/operacional/ordens-servico', ctx.T, { ...basicos({ numero: outro }), ...DETALHE, quantidade: -1 }),
    [400, { error: 'Quantidade inválida. Use um número inteiro maior que zero.' }]);
  assert.strictEqual(await get('SELECT id FROM ordens_servico WHERE numero_os = ?', [outro]), undefined);
  // Fase 2 M3: a recusa de antes (obrigatorios) vem primeiro
  assert.deepStrictEqual(await j('POST', '/operacional/ordens-servico', ctx.T, { tipo_os: 'fabricacao', data_abertura: '2031-03-01', data_entrega: 'x' }),
    [400, { error: 'Número OS, tipo e data de abertura são obrigatórios' }]);
});

test('[RN-280.03] POST so com os basicos (o do Comercial) -> as 32 com o que o banco cria (quantidade 1, testes 0, o resto vazio)', async () => {
  const numero = `OS-280-C${++ctx.seq}`;
  const [s, x] = await j('POST', '/operacional/ordens-servico', ctx.T, basicos({ numero }));
  assert.strictEqual(s, 200, JSON.stringify(x));
  const l = await linhaDa(x.id);
  const esperado = Object.fromEntries(COLUNAS.map((c) => [c, null]));
  Object.assign(esperado, { quantidade: 1, teste_final_aprovado: 0, teste_final_reprovado: 0, revisao: '00' });
  assert.deepStrictEqual(so(l, COLUNAS), esperado);
});

test('[RN-280.09] o PDF gerado depois do salvar imprime a entrega, a conferencia, o conferente, a revisao e o vendedor gravados', async () => {
  const gerarHTMLOS = extrairGerarHTMLOS(FONTE);
  const o = await novaOs();
  // a metade negativa primeiro: antes de gravar, a entrega impressa e a prevista e o rodape e o dia da geracao
  const [, antes] = await j('GET', `/operacional/ordens-servico/${o.id}`, ctx.T);
  const h0 = gerarHTMLOS(antes, []);
  assert.ok(h0.includes('DATA DE ENTREGA PREVISTA:</strong> 20/03/2031'), 'sem data_entrega, a prevista');
  assert.ok(h0.includes(`Data: ${diaLocal.dataDoBancoBR(diaLocal.hojeLocalISO(new Date()))}`), 'sem conferencia, o dia da geracao');
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, basicos(o, DETALHE)))[0], 200);
  const [, depois] = await j('GET', `/operacional/ordens-servico/${o.id}`, ctx.T);
  const h = gerarHTMLOS(depois, []);
  assert.ok(h.includes('DATA DE ENTREGA PREVISTA:</strong> 15/03/2031'), 'a entrega gravada');
  assert.ok(h.includes('Data: 10/03/2031'), 'a conferencia gravada no rodape');
  assert.ok(h.includes('João Conferente'), 'o conferente');
  assert.ok(h.includes('| Rev. 03'), 'a revisao');
  assert.ok(h.includes('Maria Souza'), 'o vendedor');
  assert.ok(h.includes('Ana Responsável'), 'a assinatura');
});

test('[RN-280.09] Fase 2 I1: o conferente e a assinatura gravados vao escapados para o PDF (nao viram HTML no Chromium do servidor)', async () => {
  const gerarHTMLOS = extrairGerarHTMLOS(FONTE);
  const o = await novaOs();
  const corpo = basicos(o, { conferente_nome: '<b>Conf</b>', responsavel_assinatura: '<img src="http://10.0.0.5/x">Ana' });
  assert.strictEqual((await j('PUT', `/operacional/ordens-servico/${o.id}`, ctx.T, corpo))[0], 200);
  const [, g] = await j('GET', `/operacional/ordens-servico/${o.id}`, ctx.T);
  assert.strictEqual(g.responsavel_assinatura, '<img src="http://10.0.0.5/x">Ana', 'gravado como veio');
  const h = gerarHTMLOS(g, []);
  assert.ok(h.includes('&lt;img src=&quot;http://10.0.0.5/x&quot;&gt;Ana'), 'a assinatura escapada');
  assert.ok(!h.includes('<img src="http://10.0.0.5/x">'), 'a assinatura crua no HTML');
  assert.ok(h.includes('&lt;b&gt;Conf&lt;/b&gt;') && !h.includes('<b>Conf</b>'), 'o conferente escapado');
});

(async () => {
  console.log('\n=== Etapa 280: a OS da Fabrica grava as datas e o resto do formulario (C423) ===\n');
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'e280-os-'));
  try {
    assert.strictEqual(new Date('2031-03-10').toLocaleDateString('pt-BR'), '09/03/2031', 'guarda: o processo nao esta em Sao Paulo');
    ctx.T = await subir();
    banco = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
    banco.configure('busyTimeout', 15000);
    for (const [name, fn] of testes) {
      try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
  } catch (e) {
    failed++; console.error(`  ✗ subida: ${e.message}`);
    try { console.error(fs.readFileSync(logArq, 'utf8').split('\n').slice(-30).join('\n')); } catch (x) { /* sem log */ }
  } finally {
    if (banco) await new Promise((r) => banco.close(r));
    await descer();
    try { fs.rmSync(pasta, { recursive: true, force: true }); } catch (e) { /* windows segura */ }
  }
  console.log(`\n${passed} passaram, ${failed} falharam\n`);
  process.exit(failed ? 1 : 0);
})();
