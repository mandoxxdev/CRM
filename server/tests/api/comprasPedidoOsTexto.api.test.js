/**
 * Etapa 192, P1 — a OS DIGITADA no pedido de compra (RN-192.07/08) e o NCM/peso na busca de material (RN-192.09).
 * Plano: `docs/superpowers/plans/2026-10-30-compras-etapa192-cpf-maiusculas-os-digitada-ncm-materiais.md`.
 *
 * Etapa 311 (RN-311.01/02): a OS digitada NAO ENTRA MAIS — `POST` com texto e `PUT` com texto diferente do gravado -> 400
 * `A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem OS).`, nada gravado. O pedido ANTIGO com texto
 * (semeado aqui por `UPDATE` direto, como os de producao gravados ate 10/12/2026) continua lido em todo lugar.
 *
 * O que este arquivo prova, seguindo o gesto do comprador ate o fim:
 * - criar com OS digitada -> 400 (rota E `criarPedido` direto); `null`/`''`/espacos = sem OS (201);
 * - `PUT` no pedido antigo: chave ausente nao mexe; o MESMO texto passa; outro texto -> 400; `''`/`null` limpa; trocar
 *   para OS da lista manda `os_texto` vazio; o ESTADO FINAL tambem e exclusivo (`os_id` sozinho num pedido com texto
 *   gravado -> 400, nada muda);
 * - lista: `os_texto` na linha, a busca textual acha pelo texto, o filtro `?os_id` NAO acha;
 * - documento: `OS: <texto>` (escapado);
 * - almoxarifado: o pedido com OS digitada e de ESTOQUE para o recebimento (`os_id` null, sem `os_texto`) — nao reserva;
 * - `GET /api/compras/materiais` devolve `ncm` e `peso_unitario`.
 *
 * Executar: cd server && node tests/api/comprasPedidoOsTexto.api.test.js
 */
const assert = require('assert');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbGet } = require('../../services/almoxarifado/db');
const pedidoCompraService = require('../../services/compras/pedidoCompraService');

let passed = 0; let failed = 0;
function test(name, fn) {
  return fn().then(() => { passed++; console.log(`  ✓ ${name}`); })
    .catch((e) => { failed++; console.error(`  ✗ ${name}: ${e.message}`); });
}

const ADMIN = { id: 1921, nome: 'Admin E192', role: 'admin' };
const OS_DOIS = 'Escolha a OS da lista ou digite, não os dois.';
const OS_RECUSADA = 'A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem OS).';
const textoDoHtml = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

(async () => {
  const { app, db, close } = await createTestApp({ user: ADMIN });

  await dbRun(db, `CREATE TABLE IF NOT EXISTS ordens_servico (
    id INTEGER PRIMARY KEY AUTOINCREMENT, numero_os TEXT UNIQUE NOT NULL, cliente_id INTEGER,
    tipo_os TEXT NOT NULL DEFAULT 'producao', status TEXT DEFAULT 'pendente', data_abertura DATE NOT NULL DEFAULT '2026-10-30')`);
  const osLista = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, status) VALUES ('E192-LISTA', 'pendente')")).lastID;

  const forn = await dbRun(db, "INSERT INTO fornecedores (razao_social, cnpj, status) VALUES ('Fornecedor E192','19219219000192','ativo')");
  const mat = await dbRun(db, `INSERT INTO materiais_almoxarifado (codigo, nome, unidade, ativo, ncm, peso_unitario)
    VALUES ('MAT-E192','Chapa E192','PC',1,'7208.51.00',2.5)`);
  const payload = (extra = {}) => ({
    fornecedor_id: forn.lastID,
    itens: [{ material_id: mat.lastID, quantidade: 3, valor_unitario: 7 }],
    ...extra,
  });
  const gravado = async (id) => dbGet(db, 'SELECT os_id, os_texto FROM pedidos_compra WHERE id = ?', [id]);
  const contar = async () => (await dbGet(db, 'SELECT COUNT(*) AS n FROM pedidos_compra')).n;
  // Etapa 311: o pedido ANTIGO de OS digitada nao nasce mais pela rota — semeia-se como os de producao: pedido sem OS + texto.
  const pedidoAntigo = async (texto) => {
    const r = await request(app).post('/api/compras/pedidos').send(payload());
    assert.strictEqual(r.status, 201, JSON.stringify(r.body));
    await dbRun(db, 'UPDATE pedidos_compra SET os_id = NULL, os_texto = ? WHERE id = ?', [texto, r.body.id]);
    return r.body.id;
  };

  console.log('\n═══ Etapa 192 P1 — OS digitada e NCM na busca de material ═══\n');

  let pTexto;

  await test('[RN-311.01] POST com os_texto -> 400 literal, nada gravado (rota e criarPedido direto)', async () => {
    for (const texto of ['  OS 4471 (cliente)  ', 'é'.repeat(60), 'x'.repeat(61), '😀'.repeat(60), 4471]) {
      const antes = await contar();
      const r = await request(app).post('/api/compras/pedidos').send(payload({ os_id: '', os_texto: texto }));
      assert.deepStrictEqual([r.status, r.body.error], [400, OS_RECUSADA], `${JSON.stringify(texto)}: ${JSON.stringify(r.body)}`);
      assert.strictEqual(await contar(), antes);
    }
    let e; try { await pedidoCompraService.criarPedido(db, payload({ os_texto: 'OS 9' }), ADMIN); } catch (x) { e = x; }
    assert.ok(e, 'criarPedido aceitou OS digitada');
    assert.deepStrictEqual([e.status, e.message], [400, OS_RECUSADA]);
  });

  await test('[RN-311.01] os_id E os_texto juntos no POST -> 400 OS digitada recusada, nada gravado', async () => {
    const antes = await contar();
    const r = await request(app).post('/api/compras/pedidos').send(payload({ os_id: osLista, os_texto: 'OS 9' }));
    assert.deepStrictEqual([r.status, r.body.error], [400, OS_RECUSADA], JSON.stringify(r.body));
    assert.strictEqual(await contar(), antes);
  });

  await test('[RN-311.01] null, vazio e so espacos continuam "sem OS digitada" (201, os_texto NULL)', async () => {
    for (const vazio of [null, '', '   ']) {
      const r = await request(app).post('/api/compras/pedidos').send(payload({ os_id: null, os_texto: vazio }));
      assert.strictEqual(r.status, 201, `${JSON.stringify(vazio)}: ${JSON.stringify(r.body)}`);
      assert.deepStrictEqual(await gravado(r.body.id), { os_id: null, os_texto: null });
    }
  });

  pTexto = await pedidoAntigo('OS 4471 (cliente)');

  await test('[RN-311.02] PUT no pedido antigo: sem a chave nao mexe; o MESMO texto passa; outro texto -> 400, nada muda', async () => {
    const a = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload());
    assert.strictEqual(a.status, 200, JSON.stringify(a.body));
    assert.strictEqual((await gravado(pTexto)).os_texto, 'OS 4471 (cliente)');
    const mesmo = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload({ os_id: null, os_texto: '  OS 4471 (cliente) ' }));
    assert.strictEqual(mesmo.status, 200, JSON.stringify(mesmo.body));
    assert.deepStrictEqual(await gravado(pTexto), { os_id: null, os_texto: 'OS 4471 (cliente)' });
    assert.strictEqual(mesmo.body.os_texto, 'OS 4471 (cliente)');
    for (const outro of ['OS 4472', 'y'.repeat(61), 4471]) {
      const b = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload({ os_id: null, os_texto: outro, observacoes: 'nao pode gravar' }));
      assert.deepStrictEqual([b.status, b.body.error], [400, OS_RECUSADA], `${JSON.stringify(outro)}: ${JSON.stringify(b.body)}`);
      assert.deepStrictEqual(await gravado(pTexto), { os_id: null, os_texto: 'OS 4471 (cliente)' });
      assert.notStrictEqual((await dbGet(db, 'SELECT observacoes FROM pedidos_compra WHERE id = ?', [pTexto])).observacoes, 'nao pode gravar');
    }
  });

  await test('[RN-311.02] pedido antigo de texto numerico: o numero igual ao gravado passa (planilha)', async () => {
    const id = await pedidoAntigo('4471');
    const r = await request(app).put(`/api/compras/pedidos/${id}`).send(payload({ os_id: null, os_texto: 4471 }));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(await gravado(id), { os_id: null, os_texto: '4471' });
  });

  await test('RN-192.08 PUT com os_id sozinho num pedido de OS digitada -> 400 literal, nada muda', async () => {
    const r = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload({ os_id: osLista }));
    assert.strictEqual(r.status, 400, JSON.stringify(r.body));
    assert.strictEqual(r.body.error, OS_DOIS);
    assert.deepStrictEqual(await gravado(pTexto), { os_id: null, os_texto: 'OS 4471 (cliente)' });
  });

  await test('RN-192.08 PUT trocando para OS da lista (os_texto "") limpa o texto; texto novo depois -> 400 (Etapa 311)', async () => {
    const r = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload({ os_id: String(osLista), os_texto: '' }));
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.deepStrictEqual(await gravado(pTexto), { os_id: osLista, os_texto: null });
    assert.strictEqual(r.body.os_numero, 'E192-LISTA');
    // Etapa 311: depois de limpo, o texto antigo e texto NOVO — nao volta pela rota.
    for (const corpo of [{ os_texto: 'OS 4471 (cliente)' }, { os_id: null, os_texto: 'OS 4471 (cliente)' }]) {
      const t = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload(corpo));
      assert.deepStrictEqual([t.status, t.body.error], [400, OS_RECUSADA], JSON.stringify(t.body));
      assert.deepStrictEqual(await gravado(pTexto), { os_id: osLista, os_texto: null });
    }
    // de volta ao estado antigo (seed) e limpa com null
    await dbRun(db, 'UPDATE pedidos_compra SET os_id = NULL, os_texto = ? WHERE id = ?', ['OS 4474', pTexto]);
    const n = await request(app).put(`/api/compras/pedidos/${pTexto}`).send(payload({ os_texto: null }));
    assert.strictEqual(n.status, 200, JSON.stringify(n.body));
    assert.deepStrictEqual(await gravado(pTexto), { os_id: null, os_texto: null });
    await dbRun(db, 'UPDATE pedidos_compra SET os_id = NULL, os_texto = ? WHERE id = ?', ['OS 4474', pTexto]);
  });

  await test('RN-192.08 lista: os_texto na linha; busca textual acha pelo texto; filtro ?os_id nao acha', async () => {
    const l = await request(app).get('/api/compras/pedidos');
    assert.strictEqual(l.status, 200);
    const linha = l.body.find((x) => x.id === pTexto);
    assert.strictEqual(linha.os_texto, 'OS 4474');
    assert.strictEqual(linha.os_numero, null);
    const s = await request(app).get('/api/compras/pedidos').query({ search: '4474' });
    assert.deepStrictEqual(s.body.map((x) => x.id), [pTexto]);
    const f = await request(app).get('/api/compras/pedidos').query({ os_id: osLista });
    assert.ok(!f.body.some((x) => x.id === pTexto), 'filtro por OS cadastrada achou o pedido de OS digitada');
  });

  await test('RN-192.08 documento mostra "OS: <texto>" escapado', async () => {
    await dbRun(db, 'UPDATE pedidos_compra SET os_texto = ? WHERE id = ?', ['OS <4474> & cia', pTexto]);
    const r = await request(app).get(`/api/compras/pedidos/${pTexto}/documento`);
    assert.strictEqual(r.status, 200);
    assert.ok(r.text.includes('OS &lt;4474&gt; &amp; cia'), 'texto nao escapado');
    assert.ok(textoDoHtml(r.text).includes('OS: OS &lt;4474&gt; &amp; cia'), 'documento sem a OS digitada');
  });

  await test('RN-192.08 almoxarifado: pedido de OS digitada e de ESTOQUE para o recebimento (os_id null, sem texto)', async () => {
    const p = await pedidoCompraService.lerPedidoParaRecebimento(db, pTexto);
    assert.strictEqual(p.os_id, null);
    assert.strictEqual(p.os_numero, null);
    assert.ok(!('os_texto' in p), 'a projecao do recebimento nao leva a OS digitada');
    const r = await request(app).get('/api/almoxarifado/recebimentos-aux/pedidos-compra');
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    const linha = (Array.isArray(r.body) ? r.body : []).find((x) => x.id === pTexto);
    assert.ok(linha, 'pedido nao apareceu para receber');
    assert.strictEqual(linha.os_id, null);
  });

  await test('RN-192.09 GET /api/compras/materiais devolve ncm e peso_unitario', async () => {
    const r = await request(app).get('/api/compras/materiais').query({ search: 'MAT-E192' });
    assert.strictEqual(r.status, 200);
    const m = r.body.find((x) => x.id === mat.lastID);
    assert.ok(m, 'material nao achado');
    assert.strictEqual(m.ncm, '7208.51.00');
    assert.strictEqual(m.peso_unitario, 2.5);
  });

  // ── Fase 5 (lacunas de teste G8, G9, G13) ─────────────────────────────────────────────────────────
  await test('G9 os_texto objeto ou booleano -> 400 "OS digitada inválida." (o tipo e conferido antes da recusa da 311)', async () => {
    for (const ruim of [{ a: 1 }, true, false, ['OS 1']]) {
      const antes = await contar();
      const r = await request(app).post('/api/compras/pedidos').send(payload({ os_texto: ruim }));
      assert.deepStrictEqual([r.status, r.body.error], [400, 'OS digitada inválida.'], `${JSON.stringify(ruim)}: ${JSON.stringify(r.body)}`);
      assert.strictEqual(await contar(), antes);
    }
  });

  await test('G13 a OS digitada nao conta como pedido da OS: nem com o numero nem com o id da OS cadastrada', async () => {
    const osencerrada = require('../../services/almoxarifado/osEncerradaService');
    const os = (await dbRun(db, "INSERT INTO ordens_servico (numero_os, status) VALUES ('E192-TXT-OS', 'pendente')")).lastID;
    for (const texto of ['E192-TXT-OS', String(os)]) await pedidoAntigo(texto); // Etapa 311: pedidos antigos
    // a lista que trava a exclusao da OS (DELETE /operacional/ordens-servico/:id, index.js) e a da recusa 409
    assert.deepStrictEqual(await osencerrada.pedidosDaOs(db, os), []);
    // e o encerramento da OS nao tem o que soltar: nenhuma reserva nasce com o os_id dela
    assert.strictEqual(await osencerrada.liberarReservasDaOs(db, ADMIN, os, 'concluida'), 0);
    // controle positivo: o pedido com a OS da LISTA conta
    const comOs = await request(app).post('/api/compras/pedidos').send(payload({ os_id: os }));
    assert.strictEqual(comOs.status, 201, JSON.stringify(comOs.body));
    assert.strictEqual((await osencerrada.pedidosDaOs(db, os)).length, 1);
  });

  await close();
  console.log(`\n${passed} passaram, ${failed} falharam`);
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
