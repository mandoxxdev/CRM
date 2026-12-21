/**
 * Relatório do Controle de Industrialização (Etapa 291, T8 — RN-291.15 e Fase 2, achados 12 e 13).
 *
 * "Gerar relatório" congela um SNAPSHOT em `ind_apuracao` (versão, quem, quando) e os dois arquivos saem DELE — nota subida depois
 * não muda a versão já enviada ao cliente.
 *   XLSX, quatro abas: Resumo (as três partes, a conta, a conferência com os orçamentos, "Fora do orçado" e os avisos), Notas Fiscais
 *        (link para o arquivo original), Materiais e Orçamentos. Número de nota e de orçamento e código de produto em célula de TEXTO.
 *   PDF  com o mesmo conteúdo no layout da GMP (logo, Arial), pelo Chromium compartilhado (`gerarPdfDeHtml` injetado pelo index.js).
 * O link do arquivo original leva um token HMAC (sem login: o cliente abre do e-mail); vale só para aquele documento.
 */
const fs = require('fs');
const path = require('path');
const { idParaNome } = require('../arquivoDaPasta');
const crypto = require('crypto');
const XLSX = require('xlsx');
const { dbRun, dbGet } = require('../compras/db');
const servico = require('./servico');
const { reaisBR, paraCentavos, paraMilesimos } = require('./numeros');

const LOGO_PATH = path.join(__dirname, '..', '..', 'assets', 'proposta', 'logo-gmp.png');
const ROTULO_TIPO = { venda: 'Venda', devolucao: 'Devolução', remessa: 'Remessa', indefinido: 'A definir' };
const ROTULO_STATUS_NOTA = { extraido: 'Conferida', revisado: 'Revisada', precisa_revisao: 'A revisar' };
const ROTULO_VINCULO = { automatico: 'Automático', confirmado: 'Confirmado', sugerido: 'A confirmar', sem_orcamento: 'Sem orçamento' };

/* ------------------------------------------------------------------ token do arquivo */

function tokenDoArquivo(segredo, docId) {
  return crypto.createHmac('sha256', String(segredo)).update(`ind-arquivo:${docId}`).digest('hex').slice(0, 40);
}
function tokenConfere(segredo, docId, token) {
  const esperado = tokenDoArquivo(segredo, docId);
  const t = String(token || '');
  return t.length === esperado.length && crypto.timingSafeEqual(Buffer.from(t), Buffer.from(esperado));
}

/* ------------------------------------------------------------------ snapshot */

async function lerEmpresa(db) {
  try { return await require('../compras/opcoesPedido').lerEmpresa(db); } catch (e) { return {}; }
}

/** Monta o snapshot (tudo em texto, pronto para imprimir). */
async function montarSnapshot(db, ordemId, { versao, geradoPor, baseUrl = '', segredo }) {
  const det = await servico.detalharOrdem(db, ordemId);
  const empresa = await lerEmpresa(db);
  const docs = new Map(det.documentos.map((d) => [d.id, d]));
  const linkDe = (docId) => (docId && docs.has(docId) && segredo
    ? `${baseUrl}/api/comercial/industrializacao/arquivo/${docId}?t=${tokenDoArquivo(segredo, docId)}` : null);
  const orcItem = new Map();
  det.orcamentos.forEach((o) => o.itens.forEach((oi) => orcItem.set(oi.id, { ...oi, orcamento_numero: o.numero, orcamento_id: o.id })));
  const fornecedores = [...new Map(det.notas.concat(det.orcamentos).filter((x) => x.fornecedor_nome || x.fornecedor_cnpj)
    .map((x) => [x.fornecedor_cnpj || x.fornecedor_nome, { nome: x.fornecedor_nome, cnpj: x.fornecedor_cnpj }])).values()];
  const notas = det.notas.map((n) => {
    const orcs = [...new Set(n.itens.map((it) => it.orcamento_item_id && orcItem.get(it.orcamento_item_id)).filter(Boolean).map((x) => x.orcamento_numero))];
    return {
      ...n,
      tipo_rotulo: ROTULO_TIPO[n.tipo] || n.tipo,
      situacao: ROTULO_STATUS_NOTA[n.status] || n.status,
      orcamentos: orcs,
      link: linkDe(n.documento_id),
      itens: n.itens.map((it) => {
        const oi = it.orcamento_item_id ? orcItem.get(it.orcamento_item_id) : null;
        return { ...it, orcamento_numero: oi ? oi.orcamento_numero : null, orcamento_item: oi ? oi.descricao : null,
          vinculo_rotulo: ROTULO_VINCULO[it.vinculo_status] || it.vinculo_status };
      }),
    };
  });
  const notaPorId = new Map(notas.map((n) => [n.id, n]));
  const fora = det.apuracao.fora_do_orcado.map((f) => {
    if (f.motivo === 'acima_do_orcado') {
      const oi = orcItem.get(f.orcamento_item_id);
      return { motivo: 'Quantidade acima do orçado', descricao: f.descricao, orcamento: oi ? oi.orcamento_numero : null,
        nota: null, detalhe: `Orçado ${f.orcado} · faturado ${f.faturado} · excedente ${f.excedente}` };
    }
    const n = notaPorId.get(f.nota_id);
    return { motivo: f.motivo === 'vinculo_a_confirmar' ? 'Vínculo com orçamento a confirmar' : (f.devolucao ? 'Devolução de item sem orçamento' : 'Item sem orçamento'), descricao: f.descricao,
      orcamento: null, nota: n ? n.numero : null, detalhe: `Quantidade ${f.quantidade} · valor ${reaisBR(paraCentavos(f.valor_total))}` };
  });
  return {
    versao,
    gerado_por: geradoPor,
    gerado_em: new Date().toISOString(),
    ordem: det.ordem,
    cliente: { nome: det.ordem.cliente_razao_social || det.ordem.cliente_nome, cnpj: det.ordem.cliente_cnpj },
    industrializador: { nome: empresa.nome || 'GMP Industriais', cnpj: empresa.cnpj || null, cidade: [empresa.cidade, empresa.estado].filter(Boolean).join('/') || null },
    fornecedores,
    apuracao: det.apuracao,
    notas,
    orcamentos: det.orcamentos,
    pagamentos: det.pagamentos,
    fora_do_orcado: fora,
    avisos: det.apuracao.avisos,
  };
}

/* ------------------------------------------------------------------ XLSX */

const num = (txt) => (txt == null ? null : (paraCentavos(txt) || 0) / 100);
const qtd = (txt) => (txt == null ? null : (paraMilesimos(txt) || 0) / 10000);
const FMT_R = '#,##0.00';
const FMT_Q = '#,##0.####';

/** Planilha a partir de linhas de células: string → texto; {n, z} → número com formato; {t, l} → texto com link. */
function folha(linhas, larguras) {
  const ws = {};
  let maxC = 0;
  linhas.forEach((linha, r) => {
    (linha || []).forEach((c, ci) => {
      if (c === null || c === undefined || c === '') return;
      const ref = XLSX.utils.encode_cell({ r, c: ci });
      if (typeof c === 'object' && 'n' in c) ws[ref] = c.n == null ? { t: 's', v: '' } : { t: 'n', v: c.n, z: c.z || FMT_R };
      else if (typeof c === 'object' && 'l' in c) ws[ref] = { t: 's', v: c.t, l: { Target: c.l, Tooltip: 'Abrir o arquivo original' } };
      else ws[ref] = { t: 's', v: String(c) }; // texto SEMPRE: o Excel não come zeros nem troca ponto por vírgula
      maxC = Math.max(maxC, ci);
    });
  });
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(linhas.length - 1, 0), c: maxC } });
  if (larguras) ws['!cols'] = larguras.map((w) => ({ wch: w }));
  return ws;
}

const R = (txt) => ({ n: num(txt) });
const Qn = (txt) => ({ n: qtd(txt), z: FMT_Q });
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const rodape = (s) => [[], [`Apuração versão ${s.versao} · gerada em ${new Date(s.gerado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · por ${s.gerado_por || '—'}`]];

function gerarXlsx(s) {
  const a = s.apuracao;
  const resumo = [
    [`Controle de Industrialização — ${s.ordem.codigo}`],
    [s.ordem.descricao || ''],
    [],
    ['Partes'],
    ['Cliente', s.cliente.nome || '', s.cliente.cnpj || ''],
    ['Industrializador', s.industrializador.nome || '', s.industrializador.cnpj || ''],
    ...s.fornecedores.map((f, i) => [i === 0 ? 'Fornecedores' : '', f.nome || '', f.cnpj || '']),
    [],
    ['Apuração'],
    ['Material bruto (vendas)', R(a.material_bruto)],
    ['Devoluções', R(a.devolucoes)],
    ['Material líquido', R(a.material_liquido)],
    ['Valor do pedido', a.valor_pedido == null ? 'Não informado' : R(a.valor_pedido)],
    ['Material abate do pedido?', a.material_deduz_do_pedido ? 'Sim' : 'Não (corre por fora)'],
    ['Total pago', R(a.total_pago)],
    ['Saldo a pagar', a.saldo_a_pagar == null ? 'Informe o valor do pedido' : R(a.saldo_a_pagar)],
    [],
    ['Pagamentos', 'Data', 'Valor', 'Informado por'],
    ...s.pagamentos.map((p) => [p.tipo === 'entrada' ? 'Entrada' : 'Parcela', dataBR(p.data), R(p.valor), p.informado_por || '']),
    [],
    ['Conferência com os orçamentos'],
    ['Total orçado', R(a.total_orcado)],
    ['Diferença (material líquido − orçado)', R(a.diferenca)],
    [],
    ['Fora do orçado', 'Item', 'Nota / orçamento', 'Detalhe'],
    ...(s.fora_do_orcado.length ? s.fora_do_orcado.map((f) => [f.motivo, f.descricao || '', f.nota ? `NF ${f.nota}` : (f.orcamento ? `Orç. ${f.orcamento}` : ''), f.detalhe])
      : [['Nenhum item fora do orçado.']]),
    ...(s.avisos.length ? [[], ['Avisos'], ...s.avisos.map((x) => [x])] : []),
    ...rodape(s),
  ];
  const notas = [
    ['Número', 'Série', 'Emissão', 'Tipo', 'Fornecedor', 'CNPJ fornecedor', 'Orçamento', 'Valor total', 'Situação', 'Produtos', 'Desconto', 'IPI',
      'Pedido do fornecedor', 'Natureza da operação', 'Chave de acesso', 'Informações complementares', 'Arquivo'],
    ...s.notas.map((n) => [n.numero || '', n.serie || '', dataBR(n.data_emissao), n.tipo_rotulo, n.fornecedor_nome || '', n.fornecedor_cnpj || '',
      n.orcamentos.join(', '), R(n.valor_total), n.situacao, R(n.valor_produtos), R(n.valor_desconto), R(n.valor_ipi), n.pedido_fornecedor || '',
      n.natureza || '', n.chave_acesso || '', n.info_complementar || '', n.link ? { t: 'Abrir', l: n.link } : '']),
    ...rodape(s),
  ];
  const materiais = [
    ['Nota', 'Seq.', 'Emissão', 'Tipo', 'Orçamento', 'Código', 'Descrição', 'Unidade', 'Quantidade', 'Valor unitário', 'Valor', 'Vínculo'],
    ...s.notas.flatMap((n) => n.itens.map((it) => [n.numero || '', String(it.sequencia), dataBR(n.data_emissao), n.tipo_rotulo, it.orcamento_numero || '',
      it.codigo || '', it.descricao || '', it.unidade || '', Qn(it.quantidade), { n: Number(it.valor_unitario) || 0, z: '#,##0.00########' },
      R(it.valor_total), it.vinculo_rotulo])),
    ...rodape(s),
  ];
  const orcamentos = [
    ['Número', 'Data', 'Fornecedor', 'Itens', 'Mercadorias', 'IPI', 'Total', 'Condição de pagamento', 'Validade'],
    ...s.orcamentos.map((o) => [o.numero || '', dataBR(o.data_emissao), o.fornecedor_nome || '', String(o.itens.length), R(o.valor_mercadorias),
      R(o.valor_ipi), R(o.valor_total), o.condicao_pagamento || '', dataBR(o.validade)]),
    [],
    ['Saldo por item', 'Orçamento', 'Código', 'Descrição', 'Orçado', 'Faturado', 'A faturar'],
    ...s.orcamentos.flatMap((o) => o.itens.map((oi) => ['', o.numero || '', oi.codigo || '', oi.descricao || '', Qn(oi.quantidade), Qn(oi.faturado), Qn(oi.saldo)])),
    ...rodape(s),
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, folha(resumo, [38, 40, 22, 40]), 'Resumo');
  XLSX.utils.book_append_sheet(wb, folha(notas, [12, 6, 11, 11, 32, 18, 14, 14, 11, 14, 12, 12, 16, 28, 46, 40, 10]), 'Notas Fiscais');
  XLSX.utils.book_append_sheet(wb, folha(materiais, [12, 5, 11, 11, 14, 14, 46, 8, 12, 14, 14, 14]), 'Materiais');
  XLSX.utils.book_append_sheet(wb, folha(orcamentos, [16, 11, 32, 46, 14, 14, 14, 24, 11]), 'Orçamentos');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

/* ------------------------------------------------------------------ PDF (HTML) */

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (txt) => (txt == null ? '—' : reaisBR(paraCentavos(txt)));
const qtdBR = (txt) => (txt == null ? '—' : (qtd(txt)).toLocaleString('pt-BR', { maximumFractionDigits: 4 }));

function logo() {
  try { return `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`; } catch (e) { return ''; }
}

function gerarHtml(s) {
  const a = s.apuracao;
  const linha = (rot, val, forte) => `<tr${forte ? ' class="forte"' : ''}><td>${esc(rot)}</td><td class="num">${val}</td></tr>`;
  const lg = logo();
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(s.ordem.codigo)}</title><style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #111; margin: 0; }
  .cab { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0b2a4a; padding-bottom: 8px; margin-bottom: 10px; }
  .cab img { max-height: 46px; max-width: 150px; }
  .cab h1 { font-size: 13pt; margin: 0; color: #0b2a4a; text-align: right; }
  .cab .sub { text-align: right; color: #555; font-size: 8.5pt; margin-top: 2px; }
  h2 { font-size: 10pt; color: #0b2a4a; border-bottom: 1px solid #ccd; padding-bottom: 2px; margin: 14px 0 6px; break-after: avoid; }
  table { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  th { background: #eef2f7; text-align: left; font-weight: bold; padding: 3px 4px; border-bottom: 1px solid #b8c2d0; font-size: 7.5pt; }
  td { padding: 3px 4px; border-bottom: 1px solid #e3e7ee; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .partes { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
  .parte { border: 1px solid #d5dbe5; border-radius: 4px; padding: 6px; }
  .parte b { display: block; font-size: 7pt; color: #667; text-transform: uppercase; margin-bottom: 2px; }
  .conta { width: 60%; }
  .conta tr.forte td { font-weight: bold; border-top: 1.5px solid #0b2a4a; }
  .aviso { background: #fff6e0; border: 1px solid #f0d58a; padding: 5px 7px; border-radius: 4px; margin: 4px 0; }
  .neg { color: #a11; }
  a { color: #0b4a8a; }
  </style></head><body>
  <div class="cab"><div>${lg ? `<img src="${lg}" alt="GMP">` : `<b>${esc(s.industrializador.nome)}</b>`}</div>
    <div><h1>Controle de Industrialização · ${esc(s.ordem.codigo)}</h1><div class="sub">${esc(s.ordem.descricao || '')}</div></div></div>
  <div class="partes">
    <div class="parte"><b>Cliente</b>${esc(s.cliente.nome || '—')}<br>${esc(s.cliente.cnpj || '')}</div>
    <div class="parte"><b>Industrializador</b>${esc(s.industrializador.nome)}<br>${esc(s.industrializador.cnpj || '')}</div>
    <div class="parte"><b>Fornecedores</b>${s.fornecedores.map((f) => `${esc(f.nome || f.cnpj)}`).join('<br>') || '—'}</div>
  </div>
  ${s.avisos.map((x) => `<div class="aviso">${esc(x)}</div>`).join('')}
  <h2>Apuração</h2>
  <table class="conta"><tbody>
    ${linha('Material bruto (vendas)', brl(a.material_bruto))}
    ${linha('Devoluções', `<span class="neg">${brl(a.devolucoes)}</span>`)}
    ${linha('Material líquido', brl(a.material_liquido), true)}
    ${linha('Valor do pedido', a.valor_pedido == null ? 'não informado' : brl(a.valor_pedido))}
    ${linha('Material abate do pedido?', a.material_deduz_do_pedido ? 'sim' : 'não (corre por fora)')}
    ${linha('Total pago', brl(a.total_pago))}
    ${linha('Saldo a pagar', a.saldo_a_pagar == null ? 'informe o valor do pedido' : brl(a.saldo_a_pagar), true)}
    ${linha('Total orçado', brl(a.total_orcado))}
    ${linha('Diferença (material líquido − orçado)', brl(a.diferenca))}
  </tbody></table>
  ${s.pagamentos.length ? `<h2>Pagamentos</h2><table><thead><tr><th>Tipo</th><th>Data</th><th class="num">Valor</th><th>Informado por</th></tr></thead><tbody>
    ${s.pagamentos.map((p) => `<tr><td>${p.tipo === 'entrada' ? 'Entrada' : 'Parcela'}</td><td>${dataBR(p.data)}</td><td class="num">${brl(p.valor)}</td><td>${esc(p.informado_por || '')}</td></tr>`).join('')}
  </tbody></table>` : ''}
  <h2>Notas fiscais</h2>
  <table><thead><tr><th>Número</th><th>Emissão</th><th>Tipo</th><th>Fornecedor</th><th>Orçamento</th><th class="num">Produtos</th><th class="num">Desconto</th><th class="num">IPI</th><th class="num">Total</th><th>Situação</th><th>Arquivo</th></tr></thead><tbody>
    ${s.notas.map((n) => `<tr><td>${esc(n.numero || '')}${n.serie ? `/${esc(n.serie)}` : ''}</td><td>${dataBR(n.data_emissao)}</td><td>${esc(n.tipo_rotulo)}</td>
      <td>${esc(n.fornecedor_nome || n.fornecedor_cnpj || '')}${n.info_complementar && /conta e ordem/i.test(n.info_complementar) ? '<br><i>por conta e ordem</i>' : ''}</td>
      <td>${esc(n.orcamentos.join(', '))}</td><td class="num">${brl(n.valor_produtos)}</td><td class="num">${brl(n.valor_desconto)}</td><td class="num">${brl(n.valor_ipi)}</td>
      <td class="num"><b>${brl(n.valor_total)}</b></td><td>${esc(n.situacao)}</td><td>${n.link ? `<a href="${esc(n.link)}">abrir</a>` : ''}</td></tr>`).join('') || '<tr><td colspan="11">Nenhuma nota.</td></tr>'}
  </tbody></table>
  <h2>Materiais</h2>
  <table><thead><tr><th>Nota</th><th>Orçamento</th><th>Código</th><th>Descrição</th><th>Un.</th><th class="num">Quantidade</th><th class="num">Unitário</th><th class="num">Valor</th><th>Emissão</th></tr></thead><tbody>
    ${s.notas.flatMap((n) => n.itens.map((it) => `<tr><td>${esc(n.numero || '')}</td><td>${esc(it.orcamento_numero || '—')}</td><td>${esc(it.codigo || '')}</td><td>${esc(it.descricao || '')}</td>
      <td>${esc(it.unidade || '')}</td><td class="num">${qtdBR(it.quantidade)}</td><td class="num">${esc(String(it.valor_unitario).replace('.', ','))}</td><td class="num">${brl(it.valor_total)}</td><td>${dataBR(n.data_emissao)}</td></tr>`)).join('')}
  </tbody></table>
  <h2>Orçamentos</h2>
  <table><thead><tr><th>Número</th><th>Data</th><th>Fornecedor</th><th class="num">Itens</th><th class="num">Mercadorias</th><th class="num">IPI</th><th class="num">Total</th><th>Pagamento</th><th>Validade</th></tr></thead><tbody>
    ${s.orcamentos.map((o) => `<tr><td>${esc(o.numero || '')}</td><td>${dataBR(o.data_emissao)}</td><td>${esc(o.fornecedor_nome || '')}</td><td class="num">${o.itens.length}</td>
      <td class="num">${brl(o.valor_mercadorias)}</td><td class="num">${brl(o.valor_ipi)}</td><td class="num"><b>${brl(o.valor_total)}</b></td><td>${esc(o.condicao_pagamento || '')}</td><td>${dataBR(o.validade)}</td></tr>`).join('') || '<tr><td colspan="9">Nenhum orçamento.</td></tr>'}
  </tbody></table>
  ${s.orcamentos.some((o) => o.itens.length) ? `<h2>Saldo por item do orçamento</h2><table><thead><tr><th>Orçamento</th><th>Descrição</th><th class="num">Orçado</th><th class="num">Faturado</th><th class="num">A faturar</th></tr></thead><tbody>
    ${s.orcamentos.flatMap((o) => o.itens.map((oi) => `<tr><td>${esc(o.numero || '')}</td><td>${esc(oi.descricao || '')}</td><td class="num">${qtdBR(oi.quantidade)}</td><td class="num">${qtdBR(oi.faturado)}</td>
      <td class="num${qtd(oi.saldo) < 0 ? ' neg' : ''}">${qtdBR(oi.saldo)}</td></tr>`)).join('')}
  </tbody></table>` : ''}
  <h2>Fora do orçado</h2>
  ${s.fora_do_orcado.length ? `<table><thead><tr><th>Motivo</th><th>Item</th><th>Nota / orçamento</th><th>Detalhe</th></tr></thead><tbody>
    ${s.fora_do_orcado.map((f) => `<tr><td>${esc(f.motivo)}</td><td>${esc(f.descricao || '')}</td><td>${f.nota ? `NF ${esc(f.nota)}` : (f.orcamento ? `Orç. ${esc(f.orcamento)}` : '')}</td><td>${esc(f.detalhe)}</td></tr>`).join('')}
  </tbody></table>` : '<p>Nenhum item fora do orçado.</p>'}
  </body></html>`;
}

function rodapePdf(s) {
  const quando = new Date(s.gerado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  return `<div style="font-family: Arial, sans-serif; font-size: 7pt; color: #666; width: 100%; padding: 0 12mm; display: flex; justify-content: space-between;">
    <span>${esc(s.ordem.codigo)} · apuração versão ${s.versao} · gerada em ${esc(quando)} por ${esc(s.gerado_por || '—')}</span>
    <span>Folha <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`;
}

/* ------------------------------------------------------------------ gerar */

/**
 * Gera a próxima versão: snapshot + XLSX + PDF (se houver Chromium). Devolve { versao, xlsx, pdf }.
 * opcoes: { userId, userNome, baseUrl, segredo, pasta, gerarPdfDeHtml }
 */
async function gerarRelatorio(db, ordemId, opcoes) {
  const { userId, userNome, baseUrl, segredo, pasta, gerarPdfDeHtml } = opcoes;
  await servico.carregarOrdem(db, ordemId);
  const ult = await dbGet(db, 'SELECT MAX(versao) AS v FROM ind_apuracao WHERE ordem_id = ?', [ordemId]);
  const versao = (ult && ult.v ? ult.v : 0) + 1;
  const snapshot = await montarSnapshot(db, ordemId, { versao, geradoPor: userNome || null, baseUrl, segredo });
  const dir = path.join(pasta, idParaNome(ordemId), 'relatorios');
  fs.mkdirSync(dir, { recursive: true });
  const base = `${idParaNome(snapshot.ordem.codigo)}_v${idParaNome(versao)}`;
  const xlsxPath = path.join(dir, `${base}.xlsx`);
  fs.writeFileSync(xlsxPath, gerarXlsx(snapshot));
  // O PDF depende do Chromium do servidor. Se ele falhar, a versão sai só com a planilha (que já é o relatório completo) e a tela
  // avisa — perder a versão inteira por causa do PDF faria o usuário gerar de novo sem saber por quê.
  let pdfPath = null;
  let aviso = null;
  if (typeof gerarPdfDeHtml === 'function') {
    try {
      const pdf = await gerarPdfDeHtml(gerarHtml(snapshot), {
        footerTemplate: rodapePdf(snapshot), margin: { top: '12mm', right: '12mm', bottom: '14mm', left: '12mm' },
      });
      pdfPath = path.join(dir, `${base}.pdf`);
      fs.writeFileSync(pdfPath, pdf);
    } catch (e) {
      console.error('[industrializacao] PDF do relatorio falhou:', e.message);
      pdfPath = null;
      aviso = 'A planilha foi gerada, mas o PDF não: o gerador de PDF do servidor não respondeu. Gere uma nova versão mais tarde para ter o PDF.';
    }
  }
  await dbRun(db, 'INSERT INTO ind_apuracao (ordem_id, versao, snapshot, gerado_por, arquivo_xlsx, arquivo_pdf) VALUES (?, ?, ?, ?, ?, ?)',
    [ordemId, versao, JSON.stringify(snapshot), userId || null, xlsxPath, pdfPath]);
  return { versao, xlsx: xlsxPath, pdf: pdfPath, nome: base, aviso };
}

module.exports = { tokenDoArquivo, tokenConfere, montarSnapshot, gerarXlsx, gerarHtml, gerarRelatorio };
