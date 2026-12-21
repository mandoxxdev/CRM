/**
 * Controle de Industrialização por Encomenda — Comercial (Etapa 291).
 * API: /api/comercial/industrializacao/* — login + portão do Comercial em todas (RN-291.20), menos o link assinado do arquivo
 * original (`/arquivo/:did?t=`), que o cliente abre do relatório sem conta no sistema.
 *
 * Contratos congelados no plano: docs/superpowers/plans/2026-12-03-crm-etapa291-controle-de-industrializacao.md.
 * A regra mora em services/industrializacao/*; aqui só HTTP.
 */
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { garantirTabelas } = require('../services/industrializacao/schema');
const servico = require('../services/industrializacao/servico');
const importacao = require('../services/industrializacao/importacao');
const vinculo = require('../services/industrializacao/vinculo');
const relatorio = require('../services/industrializacao/relatorio');
const { MemoriaComTeto } = require('../services/industrializacao/recebimento');
const { criarLeitorIA } = require('../services/industrializacao/leituraIA');
const { dbGet, dbAll } = require('../services/compras/db');

const PREFIXO = '/api/comercial/industrializacao';

module.exports = function registrarIndustrializacao(app, db, authenticateToken, exigirComercial, opcoes = {}) {
  if (!db) return;
  const dataDir = opcoes.dataDir || path.join(__dirname, '..', 'data');
  const pasta = path.join(dataDir, 'industrializacao');
  const segredo = opcoes.segredo || process.env.JWT_SECRET || 'industrializacao';
  const leitorIA = opcoes.leitorIA !== undefined ? opcoes.leitorIA : criarLeitorIA();
  const gerarPdfDeHtml = opcoes.gerarPdfDeHtml || null;

  // Tabelas na primeira chamada; no boot, o que ficou na fila quando o processo caiu volta para ela.
  garantirTabelas(db).then(() => importacao.retomarFila(db, { leitorIA })).catch((e) => console.error('[industrializacao] schema:', e.message));
  const prontas = (req, res, next) => garantirTabelas(db).then(() => next(), next);
  const guarda = [authenticateToken, exigirComercial, prontas];

  const responder = (fn, status = 200) => async (req, res) => {
    try {
      const r = await fn(req, res);
      if (r !== undefined && r !== res && !res.headersSent) res.status(status).json(r);
    } catch (e) {
      if (e && e.status >= 400 && e.status < 500) return res.status(e.status).json({ error: e.message });
      console.error('[industrializacao]', req.method, req.path, e);
      return res.status(500).json({ error: 'Erro ao processar o pedido.' });
    }
  };
  const uid = (req) => (req.user && req.user.id) || null;

  const upload = multer({ storage: new MemoriaComTeto(opcoes.maxBytesEnvio || importacao.MAX_BYTES_ENVIO), limits: { fileSize: importacao.MAX_BYTES, files: importacao.MAX_ARQUIVOS } });
  const receberArquivos = (req, res, next) => upload.array('arquivos', importacao.MAX_ARQUIVOS)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: importacao.MSG.GRANDE });
    if (err.code === 'LIMIT_TOTAL') return res.status(400).json({ error: importacao.MSG.ENVIO_GRANDE });
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') return res.status(400).json({ error: importacao.MSG.MUITOS });
    return res.status(400).json({ error: err.message });
  });
  // multer entrega o nome em latin1; o navegador manda UTF-8
  const nomeDoArquivo = (f) => { try { return Buffer.from(f.originalname, 'latin1').toString('utf8'); } catch (e) { return f.originalname; } };

  /* ---------------------------------------------------------------- ordens */
  app.get(`${PREFIXO}/ordens`, ...guarda, responder((req) => servico.listarOrdens(db, req.query)));
  app.post(`${PREFIXO}/ordens`, ...guarda, responder((req) => servico.criarOrdem(db, req.body || {}, uid(req)), 201));
  app.get(`${PREFIXO}/ordens/:id`, ...guarda, responder((req) => servico.detalharOrdem(db, req.params.id)));
  app.put(`${PREFIXO}/ordens/:id`, ...guarda, responder((req) => servico.atualizarOrdem(db, req.params.id, req.body || {}, uid(req))));
  app.delete(`${PREFIXO}/ordens/:id`, ...guarda, responder((req) => servico.excluirOrdem(db, req.params.id)));

  app.post(`${PREFIXO}/ordens/:id/pagamentos`, ...guarda, responder((req) => servico.adicionarPagamento(db, req.params.id, req.body || {}, uid(req)), 201));
  app.delete(`${PREFIXO}/ordens/:id/pagamentos/:pid`, ...guarda, responder((req) => servico.excluirPagamento(db, req.params.id, req.params.pid)));

  /* ---------------------------------------------------------------- documentos */
  app.get(`${PREFIXO}/ordens/:id/documentos`, ...guarda, responder(async (req) => {
    await servico.carregarOrdem(db, req.params.id);
    return servico.listarDocumentos(db, req.params.id);
  }));
  app.post(`${PREFIXO}/ordens/:id/documentos`, ...guarda, receberArquivos, responder(async (req) => {
    const ordem = await servico.carregarOrdem(db, req.params.id);
    const arquivos = (req.files || []).map((f) => ({ nome: nomeDoArquivo(f), buffer: f.buffer }));
    const documentos = await importacao.registrarArquivos(db, { ordemId: ordem.id, arquivos, userId: uid(req), pasta });
    // 202: o processamento roda depois da resposta, um por vez (achado 11)
    documentos.filter((d) => !d.repetido).forEach((d) => importacao.enfileirar(db, d.id, { leitorIA, userId: uid(req) }));
    return { documentos };
  }, 202));
  app.post(`${PREFIXO}/ordens/:id/documentos/:did/reprocessar`, ...guarda, responder(async (req) => {
    const doc = await dbGet(db, 'SELECT id FROM ind_documento WHERE id = ? AND ordem_id = ?', [req.params.did, req.params.id]);
    if (!doc) throw Object.assign(new Error('Documento não encontrado.'), { status: 404 });
    await importacao.prepararReprocesso(db, doc.id);
    importacao.enfileirar(db, doc.id, { leitorIA, userId: uid(req) });
    return { id: doc.id, status: 'na_fila', mensagem: null };
  }));
  app.delete(`${PREFIXO}/ordens/:id/documentos/:did`, ...guarda, responder(async (req) => {
    await importacao.excluirDocumento(db, Number(req.params.id), Number(req.params.did));
    return { ok: true };
  }));

  const enviarArquivo = async (res, doc, inline) => {
    if (!doc || !doc.caminho || !fs.existsSync(doc.caminho)) return res.status(404).json({ error: 'Arquivo não encontrado.' });
    const ext = path.extname(doc.caminho).toLowerCase();
    // Aberto na aba, o XML sai como texto puro: como `application/xml` o navegador o trata como página do sistema. Baixado, é o arquivo.
    const tipo = { '.xml': inline ? 'text/plain; charset=utf-8' : 'application/xml', '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.png': 'image/png' }[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', tipo);
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.nome_arquivo || `documento${ext}`)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return fs.createReadStream(doc.caminho).pipe(res);
  };
  app.get(`${PREFIXO}/ordens/:id/documentos/:did/arquivo`, ...guarda, responder(async (req, res) => {
    const doc = await dbGet(db, 'SELECT * FROM ind_documento WHERE id = ? AND ordem_id = ?', [req.params.did, req.params.id]);
    await enviarArquivo(res, doc, req.query.inline === '1');
  }));
  // Link do relatório: sem login, só com o token HMAC daquele documento (achado 13)
  app.get(`${PREFIXO}/arquivo/:did`, prontas, responder(async (req, res) => {
    if (!relatorio.tokenConfere(segredo, req.params.did, req.query.t)) return res.status(404).json({ error: 'Arquivo não encontrado.' });
    const doc = await dbGet(db, 'SELECT * FROM ind_documento WHERE id = ?', [req.params.did]);
    await enviarArquivo(res, doc, true);
  }));

  /* ---------------------------------------------------------------- notas */
  app.post(`${PREFIXO}/ordens/:id/notas`, ...guarda, responder((req) => importacao.criarNotaManual(db, req.params.id, req.body || {}, uid(req)), 201));
  app.put(`${PREFIXO}/notas/:nid`, ...guarda, responder((req) => servico.editarNota(db, req.params.nid, req.body || {}, uid(req))));
  app.delete(`${PREFIXO}/notas/:nid`, ...guarda, responder(async (req) => {
    const n = await dbGet(db, 'SELECT id FROM ind_nota_fiscal WHERE id = ?', [req.params.nid]);
    if (!n) throw Object.assign(new Error('Nota não encontrada.'), { status: 404 });
    await importacao.excluirNota(db, n.id);
    return { ok: true };
  }));
  app.post(`${PREFIXO}/notas/:nid/itens`, ...guarda, responder((req) => servico.adicionarItem(db, req.params.nid, req.body || {}, uid(req)), 201));
  app.put(`${PREFIXO}/notas/:nid/itens/:iid`, ...guarda, responder((req) => servico.editarItem(db, req.params.nid, req.params.iid, req.body || {}, uid(req))));
  app.delete(`${PREFIXO}/notas/:nid/itens/:iid`, ...guarda, responder((req) => servico.excluirItem(db, req.params.nid, req.params.iid, uid(req))));

  /* ---------------------------------------------------------------- vínculo */
  app.put(`${PREFIXO}/itens/:iid/vinculo`, ...guarda, responder((req) => {
    const b = req.body || {};
    const alvo = b.orcamento_item_id === undefined || b.orcamento_item_id === null || b.orcamento_item_id === '' ? null : Number(b.orcamento_item_id);
    return vinculo.confirmarVinculo(db, req.params.iid, alvo, uid(req));
  }));
  app.get(`${PREFIXO}/itens/:iid/candidatos`, ...guarda, responder((req) => vinculo.candidatosDoItem(db, req.params.iid)));
  app.post(`${PREFIXO}/ordens/:id/vincular`, ...guarda, responder(async (req) => {
    await servico.carregarOrdem(db, req.params.id);
    const r = await vinculo.vincularOrdem(db, req.params.id);
    return { automaticos: r.automaticos, sugeridos: r.sugeridos, sem_orcamento: r.sem_orcamento };
  }));

  /* ---------------------------------------------------------------- orçamentos */
  app.post(`${PREFIXO}/ordens/:id/orcamentos`, ...guarda, responder((req) => servico.salvarOrcamento(db, req.params.id, req.body || {}), 201));
  app.put(`${PREFIXO}/orcamentos/:oid`, ...guarda, responder(async (req) => {
    const o = await dbGet(db, 'SELECT ordem_id FROM ind_orcamento WHERE id = ?', [req.params.oid]);
    if (!o) throw Object.assign(new Error('Orçamento não encontrado.'), { status: 404 });
    await servico.salvarOrcamento(db, o.ordem_id, req.body || {}, Number(req.params.oid));
    return { ok: true };
  }));
  app.delete(`${PREFIXO}/orcamentos/:oid`, ...guarda, responder(async (req) => {
    const o = await dbGet(db, 'SELECT id FROM ind_orcamento WHERE id = ?', [req.params.oid]);
    if (!o) throw Object.assign(new Error('Orçamento não encontrado.'), { status: 404 });
    await importacao.excluirOrcamento(db, o.id);
    return { ok: true };
  }));

  /* ---------------------------------------------------------------- relatório */
  app.post(`${PREFIXO}/ordens/:id/relatorio`, ...guarda, responder(async (req) => {
    await importacao.aguardarFila(); // não congela um snapshot com documento no meio da leitura
    const nomes = await servico.nomesDeUsuarios(db, [uid(req)]);
    const proto = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0];
    const r = await relatorio.gerarRelatorio(db, Number(req.params.id), {
      userId: uid(req), userNome: nomes.get(uid(req)) || (req.user && req.user.email) || null,
      baseUrl: `${proto}://${req.get('host')}`, segredo, pasta, gerarPdfDeHtml,
    });
    const base = `${PREFIXO}/ordens/${req.params.id}/relatorio/${r.versao}`;
    return { versao: r.versao, xlsx_url: `${base}.xlsx`, pdf_url: r.pdf ? `${base}.pdf` : null, aviso: r.aviso || null };
  }, 201));
  app.get(`${PREFIXO}/ordens/:id/relatorio/:arquivo`, ...guarda, responder(async (req, res) => {
    const m = String(req.params.arquivo).match(/^(\d+)\.(xlsx|pdf)$/);
    const ap = m ? await dbGet(db, 'SELECT * FROM ind_apuracao WHERE ordem_id = ? AND versao = ?', [req.params.id, Number(m[1])]) : null;
    const caminho = ap && (m[2] === 'xlsx' ? ap.arquivo_xlsx : ap.arquivo_pdf);
    if (!caminho || !fs.existsSync(caminho)) return res.status(404).json({ error: 'Relatório não encontrado.' });
    res.setHeader('Content-Type', m[2] === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(caminho)}"`);
    return fs.createReadStream(caminho).pipe(res);
  }));

  /* ---------------------------------------------------------------- consultas de apoio */
  // Fornecedor é cadastro do Compras: aqui só consulta, para escolher na revisão (regra do CLAUDE.md)
  app.get(`${PREFIXO}/fornecedores`, ...guarda, responder(async (req) => {
    const q = `%${String(req.query.q || '').trim()}%`;
    const rows = await dbAll(db, `SELECT id, razao_social, nome_fantasia, cnpj FROM fornecedores
      WHERE COALESCE(status, 'ativo') <> 'inativo' AND (razao_social LIKE ? OR nome_fantasia LIKE ? OR cnpj LIKE ?) ORDER BY razao_social LIMIT 30`, [q, q, q]);
    return rows.map((f) => ({ id: f.id, nome: f.nome_fantasia || f.razao_social, razao_social: f.razao_social, cnpj: f.cnpj }));
  }));
  app.get(`${PREFIXO}/configuracao`, ...guarda, responder(() => ({ leitura_automatica: Boolean(leitorIA), pdf: Boolean(gerarPdfDeHtml) })));

};
