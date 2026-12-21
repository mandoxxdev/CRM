/**
 * Importação em lote do Controle de Industrialização (Etapa 291, T4 — RN-291.03 a .09, .19 e Fase 2, achados 1, 2, 3, 6, 7, 8, 10, 11).
 *
 *   registrarArquivos → grava o arquivo (pasta da ordem, nome = SHA-256) e a linha `na_fila`; responde já (202).
 *   fila              → um documento por vez, na ordem de chegada (processo único — mesma premissa das travas do almoxarifado).
 *   processarDocumento→ tipo pelo CONTEÚDO; XML lê determinístico (confiança 1); PDF com texto acha a chave (DV) e o DANFE; PDF sem
 *                       texto e imagem vão para a IA, se configurada; tudo que não é XML termina `precisa_revisao`.
 *   gravarNota        → dedupe pela chave (e por CNPJ + número + série sem chave), XML substitui a nota lida de PDF guardando os
 *                       vínculos confirmados pela sequência, valida e grava `extraido` ou `precisa_revisao`.
 */
const fs = require('fs');
const path = require('path');
const { idParaNome } = require('../arquivoDaPasta');
const crypto = require('crypto');
const { dbRun, dbGet, dbAll } = require('../compras/db');
const { extrairNfe, ehXmlNfe } = require('./nfeXml');
const { textoDoPdf } = require('./pdfTexto');
const { tipoPorCfop, chaveValida, acharChave, soDigitos } = require('./regrasFiscais');
const { paraCentavos, paraMilesimos, multiplicarParaCentavos, reaisBR } = require('./numeros');
const vinculo = require('./vinculo');

const MAX_ARQUIVOS = 100;
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_BYTES_XML = 5 * 1024 * 1024; // nota de 990 itens tem perto de 1 MB
const MAX_BYTES_ENVIO = 200 * 1024 * 1024; // o envio inteiro fica na memória até ser gravado
const LIMITE_CONFIANCA = 0.9; // RN-291.21
const TOLERANCIA = 2; // centavos

const MSG = {
  FORMATO: 'Formato não reconhecido (use XML de NF-e, PDF ou imagem).',
  REPETIDO: 'Este arquivo já está nesta ordem.',
  OUTRA_ORDEM: (codigo) => `Esta nota já está na ordem ${codigo}.`,
  REVISADA: 'Esta nota já foi revisada; reprocessar desfaria as correções.',
  MUITOS: `Envie no máximo ${MAX_ARQUIVOS} arquivos por vez.`,
  GRANDE: 'Arquivo grande demais (máximo 25 MB).',
  XML_GRANDE: 'XML grande demais para uma nota fiscal (máximo 5 MB).',
  ENVIO_GRANDE: 'Envio grande demais (máximo 200 MB por vez). Envie os arquivos em partes.',
  NENHUM: 'Envie pelo menos um arquivo.',
};

const erro = (status, message) => Object.assign(new Error(message), { status });
const agora = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const semZeros = (s) => String(s == null ? '' : s).replace(/^0+(?=\d)/, '');
const centavos = (v) => paraCentavos(v === '' ? null : v) || 0;
/** Valor unitário em texto com ponto decimal e as casas que vierem (achado 8): "1.234,5678" → "1234.5678". */
const unitarioTexto = (v) => {
  const s = String(v == null || v === '' ? '0' : v).trim().replace(/\s|R\$/g, '');
  return s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
};

/** Tipo pelo conteúdo (RN-291.04): { tipo: 'xml'|'pdf'|'imagem', mime } ou null. */
function detectarTipo(buf) {
  if (!buf || buf.length < 4) return null;
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return { tipo: 'pdf', mime: 'application/pdf' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { tipo: 'imagem', mime: 'image/jpeg' };
  if (buf[0] === 0x89 && buf.subarray(1, 4).toString('latin1') === 'PNG') return { tipo: 'imagem', mime: 'image/png' };
  const ini = buf.subarray(0, 4000).toString('utf8').replace(/^﻿/, '').trimStart();
  if (ini.startsWith('<') && ehXmlNfe(ini)) return { tipo: 'xml', mime: 'application/xml' };
  return null;
}

const EXT = { xml: '.xml', 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' };

/* ------------------------------------------------------------------ fila */

let fila = Promise.resolve();
const pendentes = new Set();

/** Põe o documento na fila (um por vez). */
function enfileirar(db, docId, opcoes) {
  pendentes.add(docId);
  fila = fila
    .then(() => processarDocumento(db, docId, opcoes))
    .catch((e) => console.error('[industrializacao] fila:', e && e.message))
    .finally(() => pendentes.delete(docId));
  return fila;
}

/** Para os testes e para o relatório: espera a fila esvaziar. */
function aguardarFila() { return fila; }

/** No boot: o que ficou `na_fila`/`processando` quando o processo caiu volta para a fila. */
async function retomarFila(db, opcoes) {
  try {
    const docs = await dbAll(db, "SELECT id FROM ind_documento WHERE status IN ('na_fila', 'processando') ORDER BY id");
    docs.forEach((d) => { if (!pendentes.has(d.id)) enfileirar(db, d.id, opcoes); });
  } catch (e) { /* tabelas ainda não criadas: nada a retomar */ }
}

/* ------------------------------------------------------------------ registro */

/**
 * Grava os arquivos recebidos e devolve as linhas (já `na_fila`, ou a existente com "Este arquivo já está nesta ordem.").
 * arquivos: [{ nome, buffer }]. Não processa: quem chama enfileira (a rota responde 202 antes).
 */
async function registrarArquivos(db, { ordemId, arquivos, userId, pasta }) {
  if (!arquivos || arquivos.length === 0) throw erro(400, MSG.NENHUM);
  if (arquivos.length > MAX_ARQUIVOS) throw erro(400, MSG.MUITOS);
  if (arquivos.some((a) => a.buffer.length > MAX_BYTES)) throw erro(400, MSG.GRANDE);
  const dir = path.join(pasta, idParaNome(ordemId));
  fs.mkdirSync(dir, { recursive: true });
  const saida = [];
  for (const a of arquivos) {
    const hash = crypto.createHash('sha256').update(a.buffer).digest('hex');
    const existente = await dbGet(db, 'SELECT id, nome_arquivo, status FROM ind_documento WHERE ordem_id = ? AND hash = ?', [ordemId, hash]);
    if (existente) {
      saida.push({ id: existente.id, nome: a.nome, status: existente.status, mensagem: MSG.REPETIDO, repetido: true });
      continue;
    }
    const det = detectarTipo(a.buffer);
    const caminho = path.join(dir, `${hash}${det ? (EXT[det.tipo] || EXT[det.mime] || '') : '.bin'}`);
    fs.writeFileSync(caminho, a.buffer);
    const r = await dbRun(db, `INSERT INTO ind_documento (ordem_id, nome_arquivo, tipo, hash, caminho, tamanho, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, 'na_fila', ?)`, [ordemId, a.nome, det ? det.tipo : null, hash, caminho, a.buffer.length, userId || null]);
    saida.push({ id: r.lastID, nome: a.nome, status: 'na_fila', mensagem: null, repetido: false });
  }
  await dbRun(db, "UPDATE ind_ordem SET status = CASE WHEN status = 'aberta' THEN 'em_andamento' ELSE status END, updated_at = datetime('now') WHERE id = ?", [ordemId]);
  return saida;
}

async function marcarDoc(db, docId, campos) {
  const chaves = Object.keys(campos);
  await dbRun(db, `UPDATE ind_documento SET ${chaves.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`,
    [...chaves.map((k) => campos[k]), docId]);
}

/* ------------------------------------------------------------------ processamento */

/** Processa um documento; nunca lança (o erro vira status `erro` com a mensagem). */
async function processarDocumento(db, docId, { leitorIA = null, userId = null } = {}) {
  const doc = await dbGet(db, 'SELECT * FROM ind_documento WHERE id = ?', [docId]);
  if (!doc) return null;
  await marcarDoc(db, docId, { status: 'processando', mensagem: null });
  try {
    const ordem = await dbGet(db, 'SELECT * FROM ind_ordem WHERE id = ?', [doc.ordem_id]);
    const buf = fs.readFileSync(doc.caminho);
    const det = detectarTipo(buf);
    if (!det) { await marcarDoc(db, docId, { status: 'erro', mensagem: MSG.FORMATO }); return 'erro'; }
    const ctx = { ordem, doc, userId: userId || doc.created_by };

    if (det.tipo === 'xml') {
      if (buf.length > MAX_BYTES_XML) throw erro(400, MSG.XML_GRANDE);
      const dados = extrairNfe(buf.toString('utf8'));
      return await concluirNota(db, ctx, dados, { origem: 'xml', confiancaPadrao: 1 });
    }

    if (det.tipo === 'pdf') {
      const texto = textoDoPdf(buf);
      if (texto.replace(/\s/g, '').length >= 40) {
        const chave = acharChave(texto);
        const ehNota = Boolean(chave) || /\bDANFE\b/i.test(texto);
        if (ehNota) {
          if (chave) {
            const ja = await dbGet(db, 'SELECT n.*, o.codigo AS ordem_codigo FROM ind_nota_fiscal n JOIN ind_ordem o ON o.id = n.ordem_id WHERE n.chave_acesso = ?', [chave]);
            if (ja && Number(ja.ordem_id) !== Number(ordem.id)) {
              await marcarDoc(db, docId, { status: 'erro', finalidade: 'nota', mensagem: MSG.OUTRA_ORDEM(ja.ordem_codigo) });
              return 'erro';
            }
            if (ja && ja.origem === 'xml') {
              await marcarDoc(db, docId, { status: 'extraido', finalidade: 'nota', nota_id: ja.id, mensagem: 'Nota já lida pelo XML; o PDF fica como cópia.' });
              return 'extraido';
            }
          }
          if (leitorIA) return await lerPorIA(db, ctx, leitorIA, buf, 'application/pdf', { chaveDoTexto: chave });
          return await concluirNota(db, ctx, dadosDoTextoDanfe(texto, chave), { origem: 'pdf', confiancaPadrao: 0.5 });
        }
        // PDF com texto sem chave nem DANFE: proposta de fornecedor (achado 2)
        if (leitorIA) return await lerPorIA(db, ctx, leitorIA, buf, 'application/pdf', {});
        await marcarDoc(db, docId, { status: 'precisa_revisao', finalidade: 'proposta', payload: JSON.stringify({ texto: texto.slice(0, 20000) }),
          mensagem: 'Proposta sem leitura automática: cadastre o orçamento à mão em Orçamentos.' });
        return 'precisa_revisao';
      }
    }

    // PDF escaneado ou imagem
    if (leitorIA) return await lerPorIA(db, ctx, leitorIA, buf, det.mime, {});
    await marcarDoc(db, docId, { status: 'precisa_revisao',
      mensagem: 'Documento escaneado: sem leitura automática configurada. Lance a nota ou o orçamento à mão.' });
    return 'precisa_revisao';
  } catch (e) {
    await marcarDoc(db, docId, { status: 'erro', mensagem: e.status ? e.message : `Não foi possível ler o arquivo: ${e.message}` });
    return 'erro';
  }
}

/** O que dá para tirar do texto de um DANFE sem IA: a chave diz CNPJ do emitente, série e número; o total pelo rótulo. */
function dadosDoTextoDanfe(texto, chave) {
  const t = texto.replace(/[^\S\n]+/g, ' ');
  const valorApos = (rotulo) => {
    const m = t.match(new RegExp(`${rotulo}[^\\d]{0,40}(\\d{1,3}(?:\\.\\d{3})*,\\d{2})`, 'i'));
    return m ? m[1] : null;
  };
  const data = (t.match(/EMISS[AÃ]O[^\d]{0,30}(\d{2})\/(\d{2})\/(\d{4})/i) || []);
  return {
    chave: chave || null,
    numero: chave ? semZeros(chave.slice(25, 34)) : ((t.match(/N[º°o.]\s*:?\s*([\d.]{3,12})/i) || [])[1] || '').replace(/\D/g, '') || null,
    serie: chave ? semZeros(chave.slice(22, 25)) : null,
    data_emissao: data[3] ? `${data[3]}-${data[2]}-${data[1]}` : null,
    natureza: null,
    emitente: { cnpj: chave ? chave.slice(6, 20) : null, nome: null, ie: null },
    destinatario: { cnpj: null, nome: null },
    totais: {
      produtos: valorApos('VALOR TOTAL DOS PRODUTOS') || '0', desconto: valorApos('DESCONTO') || '0', ipi: valorApos('VALOR DO IPI') || '0',
      frete: valorApos('VALOR DO FRETE') || '0', outros: '0', st: '0', fcp_st: '0', seguro: '0', ii: '0',
      total: valorApos('VALOR TOTAL DA NOTA') || '0',
    },
    pedido_fornecedor: null,
    info_complementar: null,
    itens: [],
  };
}

/** Leitura por IA: nota ou proposta. Tudo termina `precisa_revisao` (RN-291.08). */
async function lerPorIA(db, ctx, leitorIA, buf, mime, { chaveDoTexto = null }) {
  let r;
  try {
    r = await leitorIA(buf, mime);
  } catch (e) {
    await marcarDoc(db, ctx.doc.id, { status: 'precisa_revisao', mensagem: `${e.message} Lance à mão se preferir.` });
    return 'precisa_revisao';
  }
  const duvidosos = new Set(r.campos_duvidosos || []);
  await marcarDoc(db, ctx.doc.id, { payload: JSON.stringify(r) });
  if (r.finalidade === 'nota') {
    const n = r.nota;
    const chave = soDigitos(n.chave) || chaveDoTexto || null;
    const dados = {
      chave, numero: n.numero || (chave ? semZeros(chave.slice(25, 34)) : null), serie: n.serie || (chave ? semZeros(chave.slice(22, 25)) : null),
      data_emissao: n.data_emissao || null, natureza: n.natureza || null,
      emitente: { cnpj: soDigitos(n.emitente_cnpj) || (chave ? chave.slice(6, 20) : null), nome: n.emitente_nome || null, ie: null },
      destinatario: { cnpj: soDigitos(n.destinatario_cnpj) || null, nome: n.destinatario_nome || null },
      totais: {
        produtos: n.valor_produtos || '0', desconto: n.valor_desconto || '0', ipi: n.valor_ipi || '0', frete: n.valor_frete || '0',
        outros: n.valor_outros || '0', st: '0', fcp_st: '0', seguro: '0', ii: '0', total: n.valor_total || '0',
      },
      pedido_fornecedor: null, info_complementar: n.info_complementar || null,
      itens: (n.itens || []).map((it, i) => ({
        sequencia: i + 1, codigo: it.codigo || null, descricao: it.descricao || null, ncm: it.ncm || null, cfop: it.cfop || null,
        unidade: it.unidade || null, quantidade: it.quantidade || '0', valor_unitario: it.valor_unitario || '0',
        valor_total: it.valor_total || '0', ipi: it.valor_ipi || '0',
      })),
    };
    if (chave) {
      const ja = await dbGet(db, 'SELECT n.*, o.codigo AS ordem_codigo FROM ind_nota_fiscal n JOIN ind_ordem o ON o.id = n.ordem_id WHERE n.chave_acesso = ?', [chave]);
      if (ja && Number(ja.ordem_id) !== Number(ctx.ordem.id)) {
        await marcarDoc(db, ctx.doc.id, { status: 'erro', finalidade: 'nota', mensagem: MSG.OUTRA_ORDEM(ja.ordem_codigo) });
        return 'erro';
      }
      if (ja && ja.origem === 'xml') {
        await marcarDoc(db, ctx.doc.id, { status: 'extraido', finalidade: 'nota', nota_id: ja.id, mensagem: 'Nota já lida pelo XML; o PDF fica como cópia.' });
        return 'extraido';
      }
    }
    return concluirNota(db, ctx, dados, { origem: 'ia', confiancaPadrao: 0.8, duvidosos });
  }
  if (r.finalidade === 'proposta') {
    const oid = await gravarOrcamento(db, ctx.ordem.id, {
      documento_id: ctx.doc.id, fornecedor_cnpj: r.proposta.fornecedor_cnpj, fornecedor_nome: r.proposta.fornecedor_nome,
      numero: r.proposta.numero, data_emissao: r.proposta.data_emissao, validade: r.proposta.validade,
      condicao_pagamento: r.proposta.condicao_pagamento, valor_ipi: r.proposta.valor_ipi, valor_total: r.proposta.valor_total,
      itens: r.proposta.itens, status: 'precisa_revisao',
    });
    await marcarDoc(db, ctx.doc.id, { status: 'precisa_revisao', finalidade: 'proposta', orcamento_id: oid,
      mensagem: `Proposta lida automaticamente (${(r.proposta.itens || []).length} itens): confira em Orçamentos.` });
    await vinculo.vincularOrdem(db, ctx.ordem.id);
    return 'precisa_revisao';
  }
  await marcarDoc(db, ctx.doc.id, { status: 'precisa_revisao', finalidade: 'outro',
    mensagem: 'A leitura automática não reconheceu nota nem proposta neste arquivo.' });
  return 'precisa_revisao';
}

/** Grava a nota a partir dos dados e marca o documento. */
async function concluirNota(db, ctx, dados, opcoes) {
  const r = await gravarNota(db, ctx.ordem, dados, { ...opcoes, documentoId: ctx.doc.id, userId: ctx.userId });
  const status = r.status === 'extraido' ? 'extraido' : r.status === 'erro' ? 'erro' : 'precisa_revisao';
  await marcarDoc(db, ctx.doc.id, { status, finalidade: 'nota', nota_id: r.notaId || null, mensagem: r.mensagem || null });
  return status;
}

/* ------------------------------------------------------------------ nota */

/** Quem é o fornecedor da nota (achado 1): devolução de saída (5xxx/6xxx) é emitida por quem devolve — o fornecedor é o destinatário. */
function partesDaNota(dados, tipo, cfop) {
  const devolucaoDeSaida = tipo === 'devolucao' && /^[56]/.test(String(cfop || ''));
  return devolucaoDeSaida
    ? { cnpj: dados.destinatario.cnpj, nome: dados.destinatario.nome }
    : { cnpj: dados.emitente.cnpj, nome: dados.emitente.nome };
}

/**
 * Validação (RN-291.06, achado 8) sobre valores em centavos. Devolve [{ campo, nivel: 'erro'|'aviso', mensagem }].
 * `cliente` = { cnpj, nome } da ordem; `fornecedorCadastrado` = boolean.
 */
function validarNota(n, itens, { cliente = null, fornecedorCadastrado = true, origem = 'xml' } = {}) {
  const d = [];
  const fora = (a, b) => Math.abs(a - b) > TOLERANCIA;
  const somaItens = itens.reduce((s, it) => s + (Number(it.valor_total_centavos) || 0), 0);
  if (itens.length === 0) d.push({ campo: 'itens', nivel: 'erro', mensagem: 'Nota sem itens: lance os itens ou suba o XML.' });
  else if (fora(somaItens, n.valor_produtos_centavos)) {
    d.push({ campo: 'valor_produtos', nivel: 'erro', mensagem: `A soma dos itens (${reaisBR(somaItens)}) não bate com o total dos produtos (${reaisBR(n.valor_produtos_centavos)}).` });
  }
  const calculado = n.valor_produtos_centavos - n.valor_desconto_centavos + n.valor_st_centavos + n.valor_frete_centavos
    + n.valor_outros_centavos + n.valor_ipi_centavos;
  if (fora(calculado, n.valor_total_centavos)) {
    d.push({ campo: 'valor_total', nivel: 'erro', mensagem: `Produtos − desconto + impostos + frete + outras dá ${reaisBR(calculado)}, mas o total da nota é ${reaisBR(n.valor_total_centavos)}.` });
  }
  itens.forEach((it) => {
    const conta = multiplicarParaCentavos(it.quantidade_texto, it.valor_unitario);
    if (conta != null && fora(conta, it.valor_total_centavos)) {
      d.push({ campo: `itens[${it.sequencia}].valor_total`, nivel: 'erro', mensagem: `Item ${it.sequencia}: quantidade × unitário dá ${reaisBR(conta)}, o item diz ${reaisBR(it.valor_total_centavos)}.` });
    }
  });
  if (n.chave_acesso && !chaveValida(n.chave_acesso)) d.push({ campo: 'chave_acesso', nivel: 'erro', mensagem: 'Chave de acesso inválida (dígito verificador não confere).' });
  if (!n.chave_acesso && origem === 'xml') d.push({ campo: 'chave_acesso', nivel: 'erro', mensagem: 'XML sem chave de acesso.' });
  if (n.tipo === 'indefinido') {
    d.push({ campo: 'tipo', nivel: 'erro', mensagem: `O CFOP ${n.cfop || '(vazio)'} não diz se é venda, devolução ou remessa: escolha o tipo.` });
  }
  if (!fornecedorCadastrado && n.fornecedor_cnpj) {
    d.push({ campo: 'fornecedor', nivel: 'aviso', mensagem: `Fornecedor (CNPJ ${n.fornecedor_cnpj}) ainda não está cadastrado no Compras.` });
  }
  if (cliente && cliente.cnpj && n.tipo === 'venda' && n.destinatario_cnpj && soDigitos(cliente.cnpj) !== soDigitos(n.destinatario_cnpj)) {
    d.push({ campo: 'destinatario', nivel: 'aviso', mensagem: `O destinatário (${n.destinatario_nome || n.destinatario_cnpj}) não é o cliente da ordem — confira se é por conta e ordem.` });
  }
  return d;
}

async function clienteDaOrdem(db, ordem) {
  try {
    return await dbGet(db, 'SELECT id, razao_social AS nome, cnpj FROM clientes WHERE id = ?', [ordem.cliente_id]);
  } catch (e) { return null; }
}

/** Status da nota a partir das divergências e da origem. Revisada que não mudou continua revisada (achado 6). */
function statusDaNota(divergencias, origem, aceitas) {
  const erros = divergencias.filter((x) => x.nivel === 'erro');
  if (aceitas != null) {
    const chave = (l) => JSON.stringify(l.filter((x) => x.nivel === 'erro').map((x) => x.mensagem).sort());
    if (chave(divergencias) === chave(aceitas)) return 'revisado';
  }
  if (erros.length > 0 || origem !== 'xml') return 'precisa_revisao';
  return 'extraido';
}

function itensParaGravar(dados) {
  return (dados.itens || []).map((it, i) => ({
    sequencia: Number(it.sequencia) || i + 1,
    codigo: it.codigo != null ? String(it.codigo) : null,
    descricao: it.descricao || null,
    ncm: it.ncm || null,
    cfop: it.cfop ? soDigitos(it.cfop) : null,
    unidade: it.unidade || null,
    quantidade_texto: String(it.quantidade || '0'),
    quantidade_milesimos: paraMilesimos(it.quantidade) || 0,
    valor_unitario: unitarioTexto(it.valor_unitario),
    valor_total_centavos: centavos(it.valor_total),
    valor_ipi_centavos: centavos(it.ipi),
  }));
}

/**
 * Grava (ou substitui) a nota. Devolve { status, notaId, mensagem }.
 * opcoes: { origem: 'xml'|'pdf'|'ia'|'manual', confiancaPadrao, duvidosos:Set, documentoId, userId }
 */
async function gravarNota(db, ordem, dados, opcoes) {
  const { origem, documentoId = null, userId = null, confiancaPadrao = 1, duvidosos = new Set() } = opcoes;
  const chave = dados.chave ? soDigitos(dados.chave) : null;
  const itens = itensParaGravar(dados);
  const { tipo, cfop } = tipoPorCfop(itens.map((i) => i.cfop));
  const forn = partesDaNota(dados, tipo, cfop);
  const fornCad = forn.cnpj ? await vinculo.acharFornecedorPorCnpj(db, forn.cnpj) : null;
  const t = dados.totais || {};
  const nota = {
    ordem_id: ordem.id, documento_id: documentoId,
    fornecedor_id: fornCad ? fornCad.id : null, fornecedor_cnpj: forn.cnpj || null,
    fornecedor_nome: (fornCad && (fornCad.nome_fantasia || fornCad.razao_social)) || forn.nome || null,
    emitente_cnpj: dados.emitente.cnpj || null, emitente_nome: dados.emitente.nome || null, emitente_ie: dados.emitente.ie || null,
    destinatario_cnpj: dados.destinatario.cnpj || null, destinatario_nome: dados.destinatario.nome || null,
    entrega_cnpj: (dados.entrega && dados.entrega.cnpj) || null, entrega_nome: (dados.entrega && dados.entrega.nome) || null,
    numero: dados.numero != null ? String(dados.numero) : null, serie: dados.serie != null ? String(dados.serie) : null,
    chave_acesso: chave, tipo, cfop, natureza: dados.natureza || null, data_emissao: dados.data_emissao || null,
    valor_produtos_centavos: centavos(t.produtos), valor_desconto_centavos: centavos(t.desconto), valor_ipi_centavos: centavos(t.ipi),
    valor_frete_centavos: centavos(t.frete), valor_st_centavos: centavos(t.st) + centavos(t.fcp_st),
    valor_outros_centavos: centavos(t.outros) + centavos(t.seguro) + centavos(t.ii), valor_total_centavos: centavos(t.total),
    pedido_fornecedor: dados.pedido_fornecedor || null, info_complementar: dados.info_complementar || null, origem,
  };

  // Dedupe (RN-291.03, achados 3 e 10)
  let existente = null;
  if (chave) {
    existente = await dbGet(db, 'SELECT n.*, o.codigo AS ordem_codigo FROM ind_nota_fiscal n JOIN ind_ordem o ON o.id = n.ordem_id WHERE n.chave_acesso = ?', [chave]);
  } else if (nota.emitente_cnpj && nota.numero) {
    existente = await dbGet(db, `SELECT n.*, o.codigo AS ordem_codigo FROM ind_nota_fiscal n JOIN ind_ordem o ON o.id = n.ordem_id
      WHERE n.emitente_cnpj = ? AND LTRIM(n.numero, '0') = LTRIM(?, '0') AND LTRIM(COALESCE(n.serie, ''), '0') = LTRIM(COALESCE(?, ''), '0')`,
    [nota.emitente_cnpj, nota.numero, nota.serie]);
  }
  if (existente && Number(existente.ordem_id) !== Number(ordem.id)) {
    return { status: 'erro', notaId: null, mensagem: MSG.OUTRA_ORDEM(existente.ordem_codigo) };
  }
  if (existente && !(origem === 'xml' && existente.origem !== 'xml')) {
    return { status: existente.status === 'precisa_revisao' ? 'precisa_revisao' : 'extraido', notaId: existente.id, duplicada: true,
      mensagem: existente.origem === 'xml' ? 'Esta nota já foi lida (arquivo repetido).' : 'Esta nota já está nesta ordem.' };
  }

  const cliente = await clienteDaOrdem(db, ordem);
  const divergencias = validarNota(nota, itens, { cliente, fornecedorCadastrado: Boolean(fornCad), origem });
  const status = statusDaNota(divergencias, origem, null);
  const campos = ['chave_acesso', 'numero', 'serie', 'data_emissao', 'fornecedor_cnpj', 'valor_produtos', 'valor_desconto', 'valor_ipi',
    'valor_frete', 'valor_total', 'itens'];
  const confianca = Object.fromEntries(campos.map((c) => [c, duvidosos.has(`nota.${c}`) ? 0.3 : confiancaPadrao]));
  if (origem === 'pdf' && chave) { ['chave_acesso', 'numero', 'serie', 'fornecedor_cnpj'].forEach((c) => { confianca[c] = 1; }); }
  if (origem === 'pdf' && itens.length === 0) confianca.itens = 0;

  const colunas = Object.keys(nota);
  let notaId;
  let confirmados = new Map();
  if (existente) {
    // XML substitui a nota lida de PDF/IA/à mão (achado 3): guarda os vínculos confirmados pela sequência
    const antigos = await dbAll(db, "SELECT sequencia, orcamento_item_id FROM ind_nota_item WHERE nota_id = ? AND vinculo_status = 'confirmado'", [existente.id]);
    confirmados = new Map(antigos.map((a) => [a.sequencia, a.orcamento_item_id]));
    await dbRun(db, `UPDATE ind_nota_fiscal SET ${colunas.map((c) => `${c} = ?`).join(', ')}, confianca = ?, divergencias = ?, status = ?,
      divergencias_aceitas = NULL, revisado_por = NULL, revisado_em = NULL, updated_at = datetime('now') WHERE id = ?`,
    [...colunas.map((c) => nota[c]), JSON.stringify(confianca), JSON.stringify(divergencias), status, existente.id]);
    await dbRun(db, 'DELETE FROM ind_nota_item WHERE nota_id = ?', [existente.id]);
    notaId = existente.id;
  } else {
    const r = await dbRun(db, `INSERT INTO ind_nota_fiscal (${colunas.join(', ')}, confianca, divergencias, status, editado_por, editado_em)
      VALUES (${colunas.map(() => '?').join(', ')}, ?, ?, ?, ?, ?)`,
    [...colunas.map((c) => nota[c]), JSON.stringify(confianca), JSON.stringify(divergencias), status,
      origem === 'manual' ? userId : null, origem === 'manual' ? agora() : null]);
    notaId = r.lastID;
  }
  for (const it of itens) {
    const conf = confirmados.has(it.sequencia);
    await dbRun(db, `INSERT INTO ind_nota_item (nota_id, sequencia, codigo, descricao, ncm, cfop, unidade, quantidade_milesimos, valor_unitario,
      valor_total_centavos, valor_ipi_centavos, orcamento_item_id, vinculo_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [notaId, it.sequencia, it.codigo, it.descricao, it.ncm, it.cfop, it.unidade, it.quantidade_milesimos, it.valor_unitario,
      it.valor_total_centavos, it.valor_ipi_centavos, conf ? confirmados.get(it.sequencia) : null, conf ? 'confirmado' : 'sem_orcamento']);
  }
  await vinculo.vincularOrdem(db, ordem.id, { notaIds: [notaId] });

  const erros = divergencias.filter((x) => x.nivel === 'erro');
  let mensagem = null;
  if (existente) mensagem = 'XML substituiu a nota lida do PDF (vínculos confirmados mantidos).';
  else if (erros.length) mensagem = erros.map((x) => x.mensagem).join(' ');
  else if (origem === 'pdf') mensagem = itens.length ? 'Nota lida do PDF: confira na revisão.' : 'Nota lida do PDF sem os itens: complete na revisão ou suba o XML.';
  else if (origem === 'ia') mensagem = 'Nota lida automaticamente do documento escaneado: confira na revisão.';
  return { status, notaId, mensagem };
}

/**
 * Revalida a nota depois de uma edição (achado 6). `revisar=true` grava quem/quando e as divergências aceitas.
 * Devolve { status, divergencias }.
 */
async function revalidarNota(db, notaId, { revisar = false, userId = null } = {}) {
  const n = await dbGet(db, 'SELECT * FROM ind_nota_fiscal WHERE id = ?', [notaId]);
  if (!n) throw erro(404, 'Nota não encontrada.');
  const ordem = await dbGet(db, 'SELECT * FROM ind_ordem WHERE id = ?', [n.ordem_id]);
  const itensBanco = await dbAll(db, 'SELECT * FROM ind_nota_item WHERE nota_id = ? ORDER BY sequencia', [notaId]);
  const itens = itensBanco.map((it) => ({ ...it, quantidade_texto: String(it.quantidade_milesimos / 10000) }));
  const fornCad = n.fornecedor_id ? true : (n.fornecedor_cnpj ? Boolean(await vinculo.acharFornecedorPorCnpj(db, n.fornecedor_cnpj)) : false);
  const cliente = await clienteDaOrdem(db, ordem);
  const divergencias = validarNota(n, itens, { cliente, fornecedorCadastrado: fornCad, origem: n.origem });
  let status;
  if (revisar) {
    if (n.tipo === 'indefinido') throw erro(400, 'Escolha o tipo da nota (venda, devolução ou remessa) antes de marcar como revisada.');
    status = 'revisado';
    await dbRun(db, `UPDATE ind_nota_fiscal SET divergencias = ?, divergencias_aceitas = ?, status = 'revisado', revisado_por = ?, revisado_em = ?,
      updated_at = datetime('now') WHERE id = ?`, [JSON.stringify(divergencias), JSON.stringify(divergencias), userId, agora(), notaId]);
  } else {
    const aceitas = n.divergencias_aceitas ? JSON.parse(n.divergencias_aceitas) : null;
    status = statusDaNota(divergencias, n.origem, aceitas);
    await dbRun(db, `UPDATE ind_nota_fiscal SET divergencias = ?, status = ?${status !== 'revisado' ? ', divergencias_aceitas = NULL, revisado_por = NULL, revisado_em = NULL' : ''},
      updated_at = datetime('now') WHERE id = ?`, [JSON.stringify(divergencias), status, notaId]);
  }
  if (n.documento_id) {
    await marcarDoc(db, n.documento_id, { status: status === 'precisa_revisao' ? 'precisa_revisao' : 'extraido',
      mensagem: status === 'revisado' ? 'Nota revisada.' : status === 'precisa_revisao' ? 'Nota com divergência: confira na revisão.' : null });
  }
  return { status, divergencias };
}

/** Nota digitada à mão (documento escaneado sem IA): dedupe por chave ou CNPJ + número + série. */
async function criarNotaManual(db, ordemId, body, userId) {
  const ordem = await dbGet(db, 'SELECT * FROM ind_ordem WHERE id = ?', [ordemId]);
  if (!ordem) throw erro(404, 'Ordem não encontrada.');
  if (!body.numero) throw erro(400, 'Informe o número da nota.');
  for (const k of ['valor_produtos', 'valor_desconto', 'valor_ipi', 'valor_frete', 'valor_outros', 'valor_total']) {
    if (body[k] != null && body[k] !== '' && paraCentavos(body[k]) == null) throw erro(400, 'Valor inválido: use números (ex.: 1234,56).');
  }
  const dados = {
    chave: body.chave_acesso || null, numero: body.numero, serie: body.serie || null, data_emissao: body.data_emissao || null, natureza: null,
    emitente: { cnpj: soDigitos(body.emitente_cnpj) || null, nome: body.emitente_nome || null, ie: null },
    destinatario: { cnpj: soDigitos(body.destinatario_cnpj) || null, nome: body.destinatario_nome || null },
    totais: {
      produtos: body.valor_produtos || '0', desconto: body.valor_desconto || '0', ipi: body.valor_ipi || '0', frete: body.valor_frete || '0',
      outros: body.valor_outros || '0', st: '0', fcp_st: '0', seguro: '0', ii: '0', total: body.valor_total || '0',
    },
    pedido_fornecedor: null, info_complementar: body.info_complementar || null,
    itens: (body.itens || []).map((it, i) => ({ ...it, sequencia: i + 1, ipi: it.valor_ipi })),
  };
  const r = await gravarNota(db, ordem, dados, { origem: 'manual', confiancaPadrao: 1, documentoId: body.documento_id || null, userId });
  if (r.status === 'erro' || r.duplicada) throw erro(409, r.mensagem);
  if (!r.notaId) throw erro(409, r.mensagem);
  if (body.tipo && ['venda', 'devolucao', 'remessa'].includes(body.tipo)) {
    await dbRun(db, 'UPDATE ind_nota_fiscal SET tipo = ? WHERE id = ?', [body.tipo, r.notaId]);
    await revalidarNota(db, r.notaId, {});
  }
  if (body.documento_id) await marcarDoc(db, body.documento_id, { nota_id: r.notaId, finalidade: 'nota' });
  return { id: r.notaId, status: r.status, mensagem: r.mensagem };
}

/* ------------------------------------------------------------------ orçamento */

/** Grava um orçamento (à mão ou pela IA). Itens: [{ codigo, descricao, unidade, quantidade, valor_unitario, desconto, valor_total }]. */
async function gravarOrcamento(db, ordemId, o, orcamentoId = null) {
  const itens = (o.itens || []).map((it, i) => {
    const q = paraMilesimos(it.quantidade);
    const desconto = it.desconto === '' || it.desconto == null ? 0 : paraCentavos(it.desconto);
    let total = it.valor_total === '' || it.valor_total == null ? null : paraCentavos(it.valor_total);
    if (q == null || desconto == null || (it.valor_total !== '' && it.valor_total != null && total == null)
      || (it.valor_unitario != null && it.valor_unitario !== '' && paraMilesimos(it.valor_unitario) == null)) {
      throw erro(400, 'Valor inválido: use números (ex.: 1234,56).');
    }
    if (total == null) total = (multiplicarParaCentavos(it.quantidade, it.valor_unitario || '0') || 0) - desconto;
    return {
      sequencia: i + 1, codigo: it.codigo != null && it.codigo !== '' ? String(it.codigo) : null, descricao: it.descricao || null,
      unidade: it.unidade || null, quantidade_milesimos: q, valor_unitario: unitarioTexto(it.valor_unitario),
      desconto_centavos: desconto, valor_total_centavos: total,
    };
  });
  const mercadorias = itens.reduce((s, it) => s + it.valor_total_centavos, 0);
  const ipi = o.valor_ipi === '' || o.valor_ipi == null ? 0 : paraCentavos(o.valor_ipi);
  const total = o.valor_total === '' || o.valor_total == null ? mercadorias + (ipi || 0) : paraCentavos(o.valor_total);
  if (ipi == null || total == null) throw erro(400, 'Valor inválido: use números (ex.: 1234,56).');
  const cnpj = soDigitos(o.fornecedor_cnpj) || null;
  let fornecedorId = o.fornecedor_id || null;
  let fornecedorNome = o.fornecedor_nome || null;
  if (!fornecedorId && cnpj) {
    const f = await vinculo.acharFornecedorPorCnpj(db, cnpj);
    if (f) { fornecedorId = f.id; fornecedorNome = fornecedorNome || f.nome_fantasia || f.razao_social; }
  } else if (fornecedorId && !fornecedorNome) {
    const f = await dbGet(db, 'SELECT razao_social, nome_fantasia, cnpj FROM fornecedores WHERE id = ?', [fornecedorId]).catch(() => null);
    if (f) fornecedorNome = f.nome_fantasia || f.razao_social;
  }
  let cnpjFinal = cnpj;
  if (fornecedorId && !cnpjFinal) {
    const f = await dbGet(db, 'SELECT cnpj FROM fornecedores WHERE id = ?', [fornecedorId]).catch(() => null);
    cnpjFinal = f && soDigitos(f.cnpj) ? soDigitos(f.cnpj) : null;
  }
  const cab = [o.documento_id || null, fornecedorId, fornecedorNome, cnpjFinal, String(o.numero), o.data_emissao || null, o.validade || null,
    o.condicao_pagamento || null, mercadorias, ipi, total, o.status || 'extraido'];
  let id = orcamentoId;
  if (id) {
    await dbRun(db, `UPDATE ind_orcamento SET documento_id = COALESCE(?, documento_id), fornecedor_id = ?, fornecedor_nome = ?, fornecedor_cnpj = ?,
      numero = ?, data_emissao = ?, validade = ?, condicao_pagamento = ?, valor_mercadorias_centavos = ?, valor_ipi_centavos = ?,
      valor_total_centavos = ?, status = ?, updated_at = datetime('now') WHERE id = ?`, [...cab, id]);
    // itens: os que já têm vínculo confirmado mantêm o id (atualiza por sequência); os que sobram saem e o vínculo cai
    const antigos = await dbAll(db, 'SELECT id, sequencia FROM ind_orcamento_item WHERE orcamento_id = ? ORDER BY sequencia', [id]);
    const porSeq = new Map(antigos.map((a) => [a.sequencia, a.id]));
    for (const it of itens) {
      if (porSeq.has(it.sequencia)) {
        await dbRun(db, `UPDATE ind_orcamento_item SET codigo = ?, descricao = ?, unidade = ?, quantidade_milesimos = ?, valor_unitario = ?,
          desconto_centavos = ?, valor_total_centavos = ? WHERE id = ?`,
        [it.codigo, it.descricao, it.unidade, it.quantidade_milesimos, it.valor_unitario, it.desconto_centavos, it.valor_total_centavos, porSeq.get(it.sequencia)]);
        porSeq.delete(it.sequencia);
      } else {
        await inserirItemOrc(db, id, it);
      }
    }
    for (const sobra of porSeq.values()) {
      await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = NULL, vinculo_status = 'sem_orcamento' WHERE orcamento_item_id = ?", [sobra]);
      await dbRun(db, 'DELETE FROM ind_orcamento_item WHERE id = ?', [sobra]);
    }
  } else {
    const r = await dbRun(db, `INSERT INTO ind_orcamento (ordem_id, documento_id, fornecedor_id, fornecedor_nome, fornecedor_cnpj, numero, data_emissao,
      validade, condicao_pagamento, valor_mercadorias_centavos, valor_ipi_centavos, valor_total_centavos, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [ordemId, ...cab]);
    id = r.lastID;
    for (const it of itens) await inserirItemOrc(db, id, it);
  }
  return id;
}

function inserirItemOrc(db, orcamentoId, it) {
  return dbRun(db, `INSERT INTO ind_orcamento_item (orcamento_id, sequencia, codigo, descricao, unidade, quantidade_milesimos, valor_unitario,
    desconto_centavos, valor_total_centavos) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [orcamentoId, it.sequencia, it.codigo, it.descricao, it.unidade, it.quantidade_milesimos, it.valor_unitario, it.desconto_centavos, it.valor_total_centavos]);
}

/* ------------------------------------------------------------------ reprocessar / excluir */

/** Reprocessar (achado 7): recusa nota revisada; senão desfaz o que este documento gravou e põe de volta na fila. */
async function prepararReprocesso(db, docId) {
  const doc = await dbGet(db, 'SELECT * FROM ind_documento WHERE id = ?', [docId]);
  if (!doc) throw erro(404, 'Documento não encontrado.');
  if (doc.nota_id) {
    const n = await dbGet(db, 'SELECT * FROM ind_nota_fiscal WHERE id = ?', [doc.nota_id]);
    if (n && n.revisado_em) throw erro(400, MSG.REVISADA);
    if (n && Number(n.documento_id) === Number(doc.id)) await excluirNota(db, n.id);
  }
  if (doc.orcamento_id) await excluirOrcamento(db, doc.orcamento_id);
  await marcarDoc(db, docId, { status: 'na_fila', mensagem: null, nota_id: null, orcamento_id: null, payload: null });
  return doc;
}

async function excluirNota(db, notaId) {
  await dbRun(db, 'DELETE FROM ind_nota_item WHERE nota_id = ?', [notaId]);
  await dbRun(db, 'DELETE FROM ind_nota_fiscal WHERE id = ?', [notaId]);
  await dbRun(db, "UPDATE ind_documento SET nota_id = NULL, status = CASE WHEN status = 'extraido' THEN 'precisa_revisao' ELSE status END, mensagem = 'A nota deste arquivo foi excluída.' WHERE nota_id = ?", [notaId]);
}

async function excluirOrcamento(db, orcamentoId) {
  const itens = await dbAll(db, 'SELECT id FROM ind_orcamento_item WHERE orcamento_id = ?', [orcamentoId]);
  for (const it of itens) {
    await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = NULL, vinculo_status = 'sem_orcamento' WHERE orcamento_item_id = ?", [it.id]);
  }
  await dbRun(db, 'DELETE FROM ind_orcamento_item WHERE orcamento_id = ?', [orcamentoId]);
  await dbRun(db, 'DELETE FROM ind_orcamento WHERE id = ?', [orcamentoId]);
  await dbRun(db, 'UPDATE ind_documento SET orcamento_id = NULL WHERE orcamento_id = ?', [orcamentoId]);
}

/** Exclui o documento (e o que só ele gravou: a nota cujo documento é ele, o orçamento lido dele) e o arquivo. */
async function excluirDocumento(db, ordemId, docId) {
  const doc = await dbGet(db, 'SELECT * FROM ind_documento WHERE id = ? AND ordem_id = ?', [docId, ordemId]);
  if (!doc) throw erro(404, 'Documento não encontrado.');
  if (doc.nota_id) {
    const n = await dbGet(db, 'SELECT id, documento_id FROM ind_nota_fiscal WHERE id = ?', [doc.nota_id]);
    if (n && Number(n.documento_id) === Number(doc.id)) await excluirNota(db, n.id);
  }
  if (doc.orcamento_id) await excluirOrcamento(db, doc.orcamento_id);
  await dbRun(db, 'DELETE FROM ind_documento WHERE id = ?', [docId]);
  try { if (doc.caminho) fs.unlinkSync(doc.caminho); } catch (e) { /* já não existia */ }
}

module.exports = {
  MSG, MAX_ARQUIVOS, MAX_BYTES, MAX_BYTES_ENVIO, LIMITE_CONFIANCA,
  detectarTipo, registrarArquivos, enfileirar, aguardarFila, retomarFila, processarDocumento, prepararReprocesso,
  gravarNota, validarNota, revalidarNota, criarNotaManual, gravarOrcamento, excluirNota, excluirOrcamento, excluirDocumento,
  dadosDoTextoDanfe,
};
