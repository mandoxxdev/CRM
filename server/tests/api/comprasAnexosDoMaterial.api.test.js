/**
 * Etapa 310 (RN-AM.01 a 05, 10/12/2026) — anexos do material pelo Compras.
 *
 * Pedido: "anexar documentos no cadastro de materiais, pois há materiais que acompanham alguns arquivos um pouco extensos". As rotas
 * `/api/compras/materiais/cadastro/:id/anexos` usam o MESMO servico, tabela e pasta dos anexos do almoxarifado (entidade 'material'),
 * com o portao do Compras e limite proprio de 50 MB; o Almoxarifado passa a so consultar (regra "cadastro e do Compras").
 * Entra pela rota real (harness com `requirePermission` e o portao do Compras de verdade).
 */
const assert = require('assert');
const fs = require('fs');
const request = require('supertest');
const { createTestApp } = require('../helpers/testApp');
const { dbRun, dbAll } = require('../../services/almoxarifado/db');

let passou = 0, falhou = 0;
const testes = [];
function test(nome, fn) { testes.push([nome, fn]); }

const SUPER = { id: 1, nome: 'Super', role: 'usuario', is_superadmin: 1, email: 'super@test.com' };
const ADMIN_COMPRAS = { id: 3, nome: 'Chefe de Compras', role: 'usuario', admin_modulos: ['compras'], email: 'chefe@test.com' };
const ALMOXARIFE = { id: 4, nome: 'Almoxarife', role: 'usuario', perfil_almoxarifado: 'ALMOXARIFE', email: 'almox@test.com' };

const PDF = Buffer.from('%PDF-1.4 manual do redutor');
const LITERAL_SO_NO_COMPRAS = 'Os anexos do material são incluídos e removidos em Compras → Materiais.';
const url = (id) => `/api/compras/materiais/cadastro/${id}/anexos`;
const arquivosEm = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);

async function material(ctx, codigo) {
  const r = await dbRun(ctx.db, 'INSERT INTO materiais_almoxarifado (codigo, nome, unidade) VALUES (?,?,?)', [codigo, `Material ${codigo}`, 'UN']);
  return r.lastID;
}

test('[RN-AM.01 integracao] Compras inclui, lista, baixa e remove o anexo do material; a trilha guarda os tres atos', async () => {
  const ctx = await createTestApp({ user: ADMIN_COMPRAS });
  try {
    const M = await material(ctx, 'RED-1');
    const up = await request(ctx.app).post(url(M)).field('descricao', 'Manual de montagem').attach('arquivo', PDF, 'Manual – redutor.pdf');
    assert.strictEqual(up.status, 201, JSON.stringify(up.body));
    assert.strictEqual(up.body.entidade, 'material');
    assert.strictEqual(up.body.entidade_id, M);
    assert.strictEqual(up.body.nome_original, 'Manual – redutor.pdf');
    assert.strictEqual(up.body.descricao, 'Manual de montagem');
    const lista = await request(ctx.app).get(url(M));
    assert.strictEqual(lista.status, 200);
    assert.deepStrictEqual(lista.body.map((a) => a.id), [up.body.id]);
    const baixa = await request(ctx.app).get(`${url(M)}/${up.body.id}/arquivo`).buffer(true).parse((res, cb) => {
      const partes = []; res.on('data', (c) => partes.push(c)); res.on('end', () => cb(null, Buffer.concat(partes)));
    });
    assert.strictEqual(baixa.status, 200);
    assert.ok(Buffer.from(baixa.body).equals(PDF), 'o arquivo baixado e o enviado');
    assert.match(baixa.headers['content-disposition'], /^attachment;/);
    const rem = await request(ctx.app).delete(`${url(M)}/${up.body.id}`);
    assert.strictEqual(rem.status, 200);
    assert.deepStrictEqual((await request(ctx.app).get(url(M))).body, []);
    const trilha = await dbAll(ctx.db, "SELECT acao FROM auditoria_log_almoxarifado WHERE entidade = 'anexo' ORDER BY id");
    assert.deepStrictEqual(trilha.map((t) => t.acao), ['ANEXAR', 'BAIXAR_ANEXO', 'REMOVER_ANEXO']);
  } finally { await ctx.close(); }
});

test('[RN-AM.02] limite de 50 MB: 12 MB passa (o geral e 10 MB); acima de 50 MB recusa com a literal e nada fica no disco', async () => {
  const ctx = await createTestApp({ user: SUPER });
  try {
    const M = await material(ctx, 'RED-2');
    const doze = Buffer.alloc(12 * 1024 * 1024, 0x20); doze.write('%PDF-1.4');
    const ok = await request(ctx.app).post(url(M)).attach('arquivo', doze, { filename: 'desenho.pdf', contentType: 'application/pdf' });
    assert.strictEqual(ok.status, 201, JSON.stringify(ok.body));
    const antes = arquivosEm(ctx.uploadsAnexosDir).length;
    const grande = Buffer.alloc(51 * 1024 * 1024, 0x20);
    const r = await request(ctx.app).post(url(M)).attach('arquivo', grande, { filename: 'enorme.pdf', contentType: 'application/pdf' });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error, 'Arquivo excede o limite de 50 MB');
    assert.strictEqual(arquivosEm(ctx.uploadsAnexosDir).length, antes, 'o parcial nao fica no disco');
  } finally { await ctx.close(); }
});

test('[RN-AM.02] tipos: xlsx e docx entram com a extensao do tipo; executavel recusa com a literal', async () => {
  const ctx = await createTestApp({ user: SUPER });
  try {
    const M = await material(ctx, 'RED-3');
    const xlsx = await request(ctx.app).post(url(M)).attach('arquivo', Buffer.from('PK planilha'),
      { filename: 'lista.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    assert.strictEqual(xlsx.status, 201, JSON.stringify(xlsx.body));
    const docx = await request(ctx.app).post(url(M)).attach('arquivo', Buffer.from('PK texto'),
      { filename: 'ficha.docx', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    assert.strictEqual(docx.status, 201);
    const gravados = await dbAll(ctx.db, 'SELECT arquivo_path FROM anexos_documento_almoxarifado ORDER BY id');
    assert.deepStrictEqual(gravados.map((g) => g.arquivo_path.slice(-5)), ['.xlsx', '.docx']);
    const exe = await request(ctx.app).post(url(M)).attach('arquivo', Buffer.from('MZ'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
    assert.strictEqual(exe.status, 400);
    assert.strictEqual(exe.body.error, 'Anexo deve ser PDF, imagem, planilha (xlsx) ou documento (docx)');
  } finally { await ctx.close(); }
});

test('[RN-AM.01] o anexo e DESTE material: baixar ou remover pelo endereco de outro material -> 404, e o anexo continua', async () => {
  const ctx = await createTestApp({ user: SUPER });
  try {
    const A = await material(ctx, 'RED-4A');
    const B = await material(ctx, 'RED-4B');
    const up = await request(ctx.app).post(url(A)).attach('arquivo', PDF, 'a.pdf');
    assert.strictEqual((await request(ctx.app).get(`${url(B)}/${up.body.id}/arquivo`)).status, 404);
    const rem = await request(ctx.app).delete(`${url(B)}/${up.body.id}`);
    assert.strictEqual(rem.status, 404);
    assert.strictEqual(rem.body.error, 'Anexo não encontrado');
    assert.strictEqual((await request(ctx.app).get(url(A))).body.length, 1);
    // material inexistente: o servico recusa (o pai tem de existir)
    assert.strictEqual((await request(ctx.app).post(url(999999)).attach('arquivo', PDF, 'x.pdf')).status, 404);
  } finally { await ctx.close(); }
});

test('[RN-AM.04] Almoxarifado: nao inclui nem remove anexo de material (403 com a literal, sem arquivo no disco); consulta e baixa continuam', async () => {
  const ctx = await createTestApp({ user: SUPER });
  try {
    const M = await material(ctx, 'RED-5');
    const up = await request(ctx.app).post(url(M)).attach('arquivo', PDF, 'm.pdf');
    assert.strictEqual(up.status, 201);
    ctx.setUser(ALMOXARIFE);
    const antes = arquivosEm(ctx.uploadsAnexosDir).length;
    const novo = await request(ctx.app).post('/api/almoxarifado/anexos')
      .field('entidade', 'material').field('entidade_id', String(M)).field('tipo', 'FICHA').attach('arquivo', PDF, 'outro.pdf');
    assert.strictEqual(novo.status, 403);
    assert.strictEqual(novo.body.error, LITERAL_SO_NO_COMPRAS);
    assert.strictEqual(arquivosEm(ctx.uploadsAnexosDir).length, antes, 'o arquivo recusado foi apagado');
    const rem = await request(ctx.app).delete(`/api/almoxarifado/anexos/${up.body.id}`);
    assert.strictEqual(rem.status, 403);
    assert.strictEqual(rem.body.error, LITERAL_SO_NO_COMPRAS);
    // metade positiva: a consulta do Almoxarifado ve e baixa
    const lista = await request(ctx.app).get('/api/almoxarifado/anexos').query({ entidade: 'material', entidade_id: M });
    assert.deepStrictEqual(lista.body.map((a) => a.id), [up.body.id]);
    assert.strictEqual((await request(ctx.app).get(`/api/almoxarifado/anexos/${up.body.id}/arquivo`)).status, 200);
    // e o Almoxarifado continua anexando no que e dele (o bloqueio e so do material)
    const req = await dbRun(ctx.db, "INSERT INTO requisicoes_almoxarifado (numero, status, solicitante_id, solicitante_nome) VALUES ('REQ-AM-1', 'pendente', 4, 'Almoxarife')");
    {
      const outro = await request(ctx.app).post('/api/almoxarifado/anexos')
        .field('entidade', 'requisicao').field('entidade_id', String(req.lastID)).field('tipo', 'FOTO').attach('arquivo', PDF, 'r.pdf');
      assert.strictEqual(outro.status, 201, JSON.stringify(outro.body));
    }
  } finally { await ctx.close(); }
});

test('[RN-AM.01] portao: Almoxarife nao entra pelas rotas do Compras (403) e nada e gravado', async () => {
  const ctx = await createTestApp({ user: ALMOXARIFE });
  try {
    const M = await material(ctx, 'RED-6');
    const antes = arquivosEm(ctx.uploadsAnexosDir).length;
    assert.strictEqual((await request(ctx.app).post(url(M)).attach('arquivo', PDF, 'x.pdf')).status, 403);
    assert.strictEqual((await request(ctx.app).get(url(M))).status, 403);
    assert.strictEqual(arquivosEm(ctx.uploadsAnexosDir).length, antes);
    assert.deepStrictEqual(await dbAll(ctx.db, 'SELECT id FROM anexos_documento_almoxarifado'), []);
  } finally { await ctx.close(); }
});

(async () => {
  for (const [nome, fn] of testes) {
    try { await fn(); console.log(`  ✓ ${nome}`); passou++; }
    catch (e) { console.log(`  ✗ ${nome}\n    ${e.message}`); falhou++; }
  }
  console.log(`\n${passou} passed, ${falhou} failed`);
  process.exit(falhou ? 1 : 0);
})();
