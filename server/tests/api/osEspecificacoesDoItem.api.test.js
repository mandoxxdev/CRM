/**
 * Etapa 290 (C563, RN-290.01..07) — o SALVAR ALTERACOES da tela de detalhes da OS grava as especificacoes do item.
 *
 * O bug: `OSDetalhesForm.handleSalvar` so mostrava "Alteracoes salvas com sucesso", sem chamar o servidor; ao reabrir, as especificacoes
 * eram as de antes, e o PDF tambem. O lugar de gravar ja existia (`os_itens.observacoes`, JSON que a tela e o PDF leem); faltava a rota.
 *
 * Como se prova: o `index.js` de verdade numa pasta vazia (por spawn — molde osGravaFormularioDetalhado.api.test.js), pela rota nova, com
 * login e portao reais (usuarios do molde osModeloContratoPortao.api.test.js); o servico por unidade (a gravacao concorrente, RN-290.05,
 * com o gancho entre ler e gravar). A rota gerar-pdf precisa do Chromium e fica de fora; ela le o mesmo `os_itens.observacoes`.
 * Plano: docs/superpowers/plans/2026-12-01-crm-etapa290-os-detalhes-e-lembrete-no-calendario.md
 * Executar: cd server && node tests/api/osEspecificacoesDoItem.api.test.js
 */
const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3');

const SERVER_DIR = path.join(__dirname, '..', '..');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const servico = require('../../services/osEspecificacoesDoItem');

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
const SEED = { email: 'e290osseed@t.com', senha: 'E290osseed!senha' };
process.on('exit', () => { try { if (filho) filho.kill(); } catch (e) { /* ja saiu */ } });

async function subir(extraEnv = {}) {
  logArq = path.join(pasta, 'index.log');
  porta = await portaLivre();
  if (porta === 5000) porta = await portaLivre();
  const env = { ...process.env };
  for (const k of ['NODE_ENV', 'NODE_OPTIONS', 'RUN_ALL_GUARDA_EXIT', 'PORT', 'CRM_DATA_DIR', 'JWT_SECRET', 'API_URL',
    'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD', 'FALHA_SQL_INJETADA', 'FALHA_SQL_MSG', 'FALHA_SQL_METODOS', 'FALHA_SQL_PULAR', 'FALHA_SQL_MSGS', 'PROPOSTAS_PORTAO_DE_MODULO', 'RATE_LIMIT_WINDOW_MS']) delete env[k];
  Object.assign(env, { CRM_DATA_DIR: pasta, PORT: String(porta), SEED_ADMIN_EMAIL: SEED.email, SEED_ADMIN_PASSWORD: SEED.senha, RATE_LIMIT_MAX: '100000' }, extraEnv);
  const marcas = fs.existsSync(logArq) ? (fs.readFileSync(logArq, 'utf8').match(/Banco de dados totalmente inicializado/g) || []).length : 0;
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
        while (Date.now() < ate && (fs.readFileSync(logArq, 'utf8').match(/Banco de dados totalmente inicializado/g) || []).length <= marcas) await pausa(200);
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
const all = (sql, p = []) => new Promise((res, rej) => banco.all(sql, p, (e, r) => (e ? rej(e) : res(r))));

const ctx = { seq: 0 };
async function novaOs() {
  const numero = `OS-290-${++ctx.seq}`;
  const id = (await run(`INSERT INTO ordens_servico (numero_os, tipo_os, status, data_abertura, data_prevista, descricao)
    VALUES (?, 'FABRICACAO', 'pendente', '2031-03-01', '2031-03-20', 'OS DE PROVA')`, [numero])).lastID;
  return id;
}
// O item como a criacao da OS pelo Comercial grava (OSComercialForm.handleConfirmarOS)
const OBS_COMERCIAL = { codigo_produto: 'MX-1', especificacoes_tecnicas: { material_contato: 'AISI 304', motor_central_cv: '5' }, descritivo_original: 'DESC ORIGINAL' };
async function novoItem(osId, observacoes = JSON.stringify(OBS_COMERCIAL)) {
  return (await run(`INSERT INTO os_itens (os_id, item_numero, descricao, quantidade, unidade, codigo_produto, status_item, observacoes)
    VALUES (?, 1, 'MISTURADOR', 1, 'un', 'MX-1', 'pendente', ?)`, [osId, observacoes])).lastID;
}
const linha = (id) => get('SELECT * FROM os_itens WHERE id = ?', [id]);
const rota = (osId, itemId) => `/operacional/ordens-servico/${osId}/itens/${itemId}/especificacoes`;
const NOVAS = { material_contato: 'AISI 316L', motor_central_cv: '7,5', diametro: 1200, ccm_incluso: true, observacao: null };

async function logarComo(nome) {
  const [sl, l] = await j('POST', '/auth/login', null, { email: `${nome}@e290.t`, senha: 'Senha!290o' });
  assert.strictEqual(sl, 200, `login ${nome}`);
  return l.token;
}
async function usuario(nome, diretas) {
  const email = `${nome}@e290.t`;
  const [s] = await j('POST', '/usuarios', ctx.T, { nome, email, senha: 'Senha!290o', cargo: 'C', role: 'usuario', setor: '' });
  assert.ok(s === 200 || s === 201, `usuario ${nome}: ${s}`);
  const { id } = await get('SELECT id FROM usuarios WHERE email = ?', [email]);
  for (const m of diretas) await run("INSERT INTO permissoes (usuario_id, grupo_id, modulo, acao, permissao) VALUES (?, NULL, ?, 'acesso', 1)", [id, m]);
  const [sl, l] = await j('POST', '/auth/login', null, { email, senha: 'Senha!290o' });
  assert.strictEqual(sl, 200, `login ${nome}`);
  return l.token;
}

// ── Pela rota ─────────────────────────────────────────────────────────────────────────────
test('[RN-290.01/07] grava as especificacoes no item; as outras chaves do JSON ficam; o GET dos itens (o que a tela e o PDF leem) devolve o gravado', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  await run("UPDATE os_itens SET updated_at = '2020-01-01 00:00:00' WHERE id = ?", [itemId]);
  const [s, x] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: NOVAS });
  assert.strictEqual(s, 200, JSON.stringify(x));
  const l = await linha(itemId);
  assert.deepStrictEqual(x, { message: 'Especificações salvas', especificacoes_tecnicas: NOVAS, observacoes: l.observacoes });
  assert.deepStrictEqual(JSON.parse(l.observacoes), { codigo_produto: 'MX-1', especificacoes_tecnicas: NOVAS, descritivo_original: 'DESC ORIGINAL' });
  assert.notStrictEqual(l.updated_at, '2020-01-01 00:00:00', 'updated_at');
  assert.strictEqual(l.descricao, 'MISTURADOR'); assert.strictEqual(l.quantidade, 1); assert.strictEqual(l.status_item, 'pendente');
  const [sg, itens] = await j('GET', `/operacional/ordens-servico/${osId}/itens`, ctx.T);
  assert.strictEqual(sg, 200);
  assert.deepStrictEqual(JSON.parse(itens.find((i) => i.id === itemId).observacoes).especificacoes_tecnicas, NOVAS);
});

test('[RN-290.01] item sem observacoes (nulo ou vazio) passa a ter so as especificacoes', async () => {
  const osId = await novaOs();
  for (const obs of [null, '', '   ']) {
    const itemId = await novoItem(osId, obs);
    const [s] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: { funcao: 'MISTURA' } });
    assert.strictEqual(s, 200, `obs ${JSON.stringify(obs)}`);
    assert.deepStrictEqual(JSON.parse((await linha(itemId)).observacoes), { especificacoes_tecnicas: { funcao: 'MISTURA' } });
  }
});

test('[RN-290.02] item que nao existe, ou de outra OS -> 404 e nada gravado', async () => {
  const osA = await novaOs(); const osB = await novaOs();
  const itemB = await novoItem(osB);
  const antes = await linha(itemB);
  for (const [o, i] of [[osA, itemB], [osA, 9990290], [osB, 'abc']]) {
    const [s, x] = await j('PUT', rota(o, i), ctx.T, { especificacoes_tecnicas: NOVAS });
    assert.deepStrictEqual([s, x], [404, { error: 'Item não encontrado nesta OS' }], `${o}/${i}`);
  }
  assert.deepStrictEqual(await linha(itemB), antes);
});

test('[RN-290.03] corpo invalido -> 400 antes do 404, nada gravado', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const antes = await linha(itemId);
  const ruins = [{}, { especificacoes_tecnicas: null }, { especificacoes_tecnicas: [] }, { especificacoes_tecnicas: 'x' },
    { especificacoes_tecnicas: { '': 'a' } }, { especificacoes_tecnicas: { a: { b: 1 } } }, { especificacoes_tecnicas: { a: [1] } }];
  for (const c of ruins) {
    const [s, x] = await j('PUT', rota(osId, itemId), ctx.T, c);
    assert.deepStrictEqual([s, x], [400, { error: 'Especificações inválidas: envie um objeto com textos ou números.' }], JSON.stringify(c));
  }
  // antes do 404: o item que nao existe com corpo ruim responde o 400
  const [s4] = await j('PUT', rota(osId, 9990291), ctx.T, { especificacoes_tecnicas: [] });
  assert.strictEqual(s4, 400);
  assert.deepStrictEqual(await linha(itemId), antes);
});

test('[RN-290.04] observacoes que nao sao um objeto JSON -> 409 e nada gravado; a metade positiva: objeto JSON passa', async () => {
  const osId = await novaOs();
  for (const obs of ['texto livre do item', '[1,2]', '"so texto"', '12']) {
    const itemId = await novoItem(osId, obs);
    const [s, x] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: NOVAS });
    assert.deepStrictEqual([s, x], [409, { error: 'As observações deste item não estão no formato esperado; as especificações não foram salvas.' }], obs);
    assert.strictEqual((await linha(itemId)).observacoes, obs);
  }
  const ok = await novoItem(osId, JSON.stringify({ outra: 1 }));
  assert.strictEqual((await j('PUT', rota(osId, ok), ctx.T, { especificacoes_tecnicas: NOVAS }))[0], 200);
  assert.deepStrictEqual(JSON.parse((await linha(ok)).observacoes), { outra: 1, especificacoes_tecnicas: NOVAS });
});

test('[RN-290.06] quem a tela barra (so Almoxarifado) toma 403 e nada muda; so Comercial e so Operacional gravam', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const antes = await linha(itemId);
  const tAlmox = await usuario('almox290', ['almoxarifado']);
  const [s, x] = await j('PUT', rota(osId, itemId), tAlmox, { especificacoes_tecnicas: NOVAS });
  assert.strictEqual(s, 403, JSON.stringify(x));
  assert.deepStrictEqual(await linha(itemId), antes);
  const [s0] = await j('PUT', rota(osId, itemId), null, { especificacoes_tecnicas: NOVAS });
  assert.strictEqual(s0, 401);
  for (const [nome, mod, valor] of [['com290', 'comercial', 'COMERCIAL'], ['op290', 'operacional', 'OPERACIONAL']]) {
    const t = await usuario(nome, [mod]);
    const [sc, xc] = await j('PUT', rota(osId, itemId), t, { especificacoes_tecnicas: { funcao: valor } });
    assert.strictEqual(sc, 200, `${mod}: ${JSON.stringify(xc)}`);
    assert.strictEqual(JSON.parse((await linha(itemId)).observacoes).especificacoes_tecnicas.funcao, valor);
  }
});

test('[RN-290.05] Fase 2 I1: duas telas abertas — a segunda a salvar, com o texto que carregou antes da primeira, toma 409 e nao apaga a primeira', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const carregado = (await linha(itemId)).observacoes; // o que as duas telas leram
  const [sA, xA] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: { ...OBS_COMERCIAL.especificacoes_tecnicas, motor_central_cv: '10' }, observacoes_lidas: carregado });
  assert.strictEqual(sA, 200, JSON.stringify(xA));
  const depoisDeA = (await linha(itemId)).observacoes;
  assert.strictEqual(xA.observacoes, depoisDeA, 'a resposta traz o texto novo (a proxima base da tela)');
  const [sB, xB] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: { ...OBS_COMERCIAL.especificacoes_tecnicas, acabamento: 'POLIDO' }, observacoes_lidas: carregado });
  assert.deepStrictEqual([sB, xB], [409, { error: 'O item foi alterado ao mesmo tempo por outra pessoa. Recarregue a tela e salve de novo.' }]);
  assert.strictEqual((await linha(itemId)).observacoes, depoisDeA, 'a gravacao de A ficou');
  // a metade positiva: com a base nova (a que a resposta de A trouxe), grava
  const [sC] = await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: { funcao: 'X' }, observacoes_lidas: depoisDeA });
  assert.strictEqual(sC, 200);
  // nulo como base de item sem observacoes; base de tipo errado -> 400
  const itemNulo = await novoItem(osId, null);
  assert.strictEqual((await j('PUT', rota(osId, itemNulo), ctx.T, { especificacoes_tecnicas: { funcao: 'Y' }, observacoes_lidas: null }))[0], 200);
  const [sD, xD] = await j('PUT', rota(osId, itemNulo), ctx.T, { especificacoes_tecnicas: { funcao: 'Z' }, observacoes_lidas: 12 });
  assert.deepStrictEqual([sD, xD], [400, { error: 'Especificações inválidas: envie um objeto com textos ou números.' }]);
  assert.deepStrictEqual(JSON.parse((await linha(itemNulo)).observacoes), { especificacoes_tecnicas: { funcao: 'Y' } });
});

test('[RN-290.01] especificacoes antigas gravadas como texto JSON dentro do JSON sao trocadas pelo objeto', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId, JSON.stringify({ codigo_produto: 'MX-1', especificacoes_tecnicas: JSON.stringify({ funcao: 'VELHA' }) }));
  assert.strictEqual((await j('PUT', rota(osId, itemId), ctx.T, { especificacoes_tecnicas: { funcao: 'NOVA' } }))[0], 200);
  assert.deepStrictEqual(JSON.parse((await linha(itemId)).observacoes), { codigo_produto: 'MX-1', especificacoes_tecnicas: { funcao: 'NOVA' } });
});

test('[RN-290.05] Fase 5 (achado 3): o mesmo pedido repetido (a 1a gravou, a resposta se perdeu) -> 200 sem gravar de novo; conteudo diferente -> 409', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const carregado = (await linha(itemId)).observacoes;
  const corpo = { especificacoes_tecnicas: { ...OBS_COMERCIAL.especificacoes_tecnicas, motor_central_cv: '10' }, observacoes_lidas: carregado };
  assert.strictEqual((await j('PUT', rota(osId, itemId), ctx.T, corpo))[0], 200);
  const gravado = await linha(itemId);
  await run("UPDATE os_itens SET updated_at = '2020-01-01 00:00:00' WHERE id = ?", [itemId]);
  const [s2, x2] = await j('PUT', rota(osId, itemId), ctx.T, corpo); // a repeticao, com a base de antes
  assert.deepStrictEqual([s2, x2], [200, { message: 'Especificações salvas', especificacoes_tecnicas: corpo.especificacoes_tecnicas, observacoes: gravado.observacoes }]);
  const depois = await linha(itemId);
  assert.strictEqual(depois.observacoes, gravado.observacoes);
  assert.strictEqual(depois.updated_at, '2020-01-01 00:00:00', 'nao gravou de novo');
  const [s3] = await j('PUT', rota(osId, itemId), ctx.T, { ...corpo, especificacoes_tecnicas: { funcao: 'OUTRA' } });
  assert.strictEqual(s3, 409, 'conteudo diferente com a base velha continua 409');
});

// ── O servico, por unidade: a gravacao concorrente (RN-290.05) ────────────────────────────────
test('[RN-290.05] o item muda entre a leitura e a gravacao -> 409 e fica o que a outra gravacao deixou; sem mudanca no meio -> 200', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const outro = JSON.stringify({ ...OBS_COMERCIAL, especificacoes_tecnicas: { funcao: 'OUTRA PESSOA' } });
  const r = await servico.gravarEspecificacoesDoItem({
    db: banco, osId, itemId, corpo: { especificacoes_tecnicas: NOVAS },
    ganchoAposLer: () => run('UPDATE os_itens SET observacoes = ? WHERE id = ?', [outro, itemId]),
  });
  assert.deepStrictEqual(r, { status: 409, body: { error: 'O item foi alterado ao mesmo tempo por outra pessoa. Recarregue a tela e salve de novo.' } });
  assert.strictEqual((await linha(itemId)).observacoes, outro);
  // apagado no meio: 404, nao 409
  const itemApagado = await novoItem(osId);
  const r2 = await servico.gravarEspecificacoesDoItem({
    db: banco, osId, itemId: itemApagado, corpo: { especificacoes_tecnicas: NOVAS },
    ganchoAposLer: () => run('DELETE FROM os_itens WHERE id = ?', [itemApagado]),
  });
  assert.deepStrictEqual(r2, { status: 404, body: { error: 'Item não encontrado nesta OS' } });
  // a metade positiva: item com observacoes NULO (o IS compara nulo) e sem mudanca no meio grava
  const itemNulo = await novoItem(osId, null);
  const r3 = await servico.gravarEspecificacoesDoItem({ db: banco, osId, itemId: itemNulo, corpo: { especificacoes_tecnicas: NOVAS }, ganchoAposLer: async () => {} });
  assert.strictEqual(r3.status, 200);
  assert.deepStrictEqual(JSON.parse((await linha(itemNulo)).observacoes), { especificacoes_tecnicas: NOVAS });
});

test('[RN-290.03] o servico: numero nao finito e recusado, numero, texto, sim/nao e nulo passam', () => {
  assert.ok(servico.validarEspecificacoes({ especificacoes_tecnicas: { a: Infinity } }).erro);
  assert.ok(servico.validarEspecificacoes({ especificacoes_tecnicas: { a: NaN } }).erro);
  assert.deepStrictEqual(servico.validarEspecificacoes({ especificacoes_tecnicas: NOVAS }).especificacoes, NOVAS);
});

// ── Por ultimo: o portao desligado (reinicia o index.js com PROPOSTAS_PORTAO_DE_MODULO=desligado)
const testesDesligado = [];
testesDesligado.push(['[RN-290.06] Fase 5 (achado 4): portao desligado — a escrita volta a regua antiga (Comercial ou Operacional), nao so o login', async () => {
  const osId = await novaOs();
  const itemId = await novoItem(osId);
  const antes = await linha(itemId);
  // a regua antiga da ao usuario SEM grupo o Comercial (MODULOS_LIBERADOS_SEM_GRUPO, B63): o barrado e quem tem grupo sem Comercial nem Operacional
  await run("INSERT INTO grupos_permissoes (id, nome, ativo) VALUES (9290, 'G-almox-290', 1)");
  await run("INSERT INTO permissoes (grupo_id, modulo, acao, permissao) VALUES (9290, 'almoxarifado', 'acesso', 1)");
  const tG = await usuario('almoxg290', []);
  const { id: idG } = await get('SELECT id FROM usuarios WHERE email = ?', ['almoxg290@e290.t']);
  await run('INSERT INTO usuarios_grupos (usuario_id, grupo_id) VALUES (?, 9290)', [idG]);
  const [s, x] = await j('PUT', rota(osId, itemId), tG, { especificacoes_tecnicas: NOVAS });
  assert.deepStrictEqual([s, x], [403, { error: 'Acesso negado ao módulo', modulo: ['comercial', 'operacional'] }]);
  assert.deepStrictEqual(await linha(itemId), antes);
  // a metade positiva: a leitura da OS fica so com o login (o desligado das leituras), e Comercial / Operacional gravam
  assert.strictEqual((await j('GET', `/operacional/ordens-servico/${osId}/itens`, await logarComo('almox290')))[0], 200);
  for (const [nome, valor] of [['com290', 'C-DESL'], ['op290', 'O-DESL']]) {
    const [sc, xc] = await j('PUT', rota(osId, itemId), await logarComo(nome), { especificacoes_tecnicas: { funcao: valor } });
    assert.strictEqual(sc, 200, `${nome}: ${JSON.stringify(xc)}`);
  }
}]);

(async () => {
  console.log('\n=== Etapa 290: o Salvar dos detalhes da OS grava as especificacoes do item (C563) ===\n');
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'e290-os-'));
  try {
    ctx.T = await subir();
    banco = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
    banco.configure('busyTimeout', 15000);
    for (const [name, fn] of testes) {
      try { await fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}: ${e.message}`); }
    }
    await new Promise((r) => banco.close(r)); banco = null;
    await descer();
    ctx.T = await subir({ PROPOSTAS_PORTAO_DE_MODULO: 'desligado' });
    banco = new sqlite3.Database(path.join(pasta, 'database.sqlite'));
    banco.configure('busyTimeout', 15000);
    for (const [name, fn] of testesDesligado) {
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
