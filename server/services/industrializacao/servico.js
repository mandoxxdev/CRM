/**
 * Ordens de industrialização (Etapa 291): criar, listar, detalhar com a apuração ao vivo, editar, pagamentos, edição da revisão.
 * As rotas (routes/industrializacao.js) só traduzem HTTP para estas funções; os testes chamam pela rota e pelo serviço.
 */
const { dbRun, dbGet, dbAll } = require('../compras/db');
const { paraCentavos, paraMilesimos, centavosParaTexto, milesimosParaTexto } = require('./numeros');
const { apurar } = require('./apuracao');
const importacao = require('./importacao');
const vinculo = require('./vinculo');
const { soDigitos } = require('./regrasFiscais');

const STATUS_ORDEM = ['aberta', 'em_andamento', 'concluida', 'cancelada'];
const TIPOS_NOTA = ['venda', 'devolucao', 'remessa', 'indefinido'];
const MSG_VALOR = 'Valor inválido: use números (ex.: 1234,56).';

const erro = (status, message) => Object.assign(new Error(message), { status });
const agora = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const vazio = (v) => v === undefined || v === null || v === '';
/** Texto do usuário → centavos; '' / null → null; inválido → 400. */
function centavosOuErro(v) {
  if (vazio(v)) return null;
  const c = paraCentavos(v);
  if (c == null) throw erro(400, MSG_VALOR);
  return c;
}

async function carregarOrdem(db, id) {
  const o = await dbGet(db, `SELECT o.*, c.razao_social AS cliente_nome, c.nome_fantasia AS cliente_fantasia, c.cnpj AS cliente_cnpj
    FROM ind_ordem o LEFT JOIN clientes c ON c.id = o.cliente_id WHERE o.id = ?`, [id]);
  if (!o) throw erro(404, 'Ordem não encontrada.');
  return o;
}

/** Código sequencial por ano: IND-2026-0001. */
async function proximoCodigo(db) {
  const ano = new Date().getFullYear();
  const r = await dbGet(db, "SELECT codigo FROM ind_ordem WHERE codigo LIKE ? ORDER BY codigo DESC LIMIT 1", [`IND-${ano}-%`]);
  const n = r ? Number(r.codigo.split('-')[2]) + 1 : 1;
  return `IND-${ano}-${String(n).padStart(4, '0')}`;
}

async function criarOrdem(db, body, userId) {
  if (vazio(body.cliente_id)) throw erro(400, 'Escolha o cliente.');
  const cli = await dbGet(db, 'SELECT id FROM clientes WHERE id = ?', [body.cliente_id]);
  if (!cli) throw erro(400, 'Cliente não encontrado.');
  const pedido = centavosOuErro(body.valor_pedido);
  const entrada = body.entrada && !vazio(body.entrada.valor) ? centavosOuErro(body.entrada.valor) : null;
  const deduz = body.material_deduz_do_pedido === undefined || body.material_deduz_do_pedido === null ? 1 : (body.material_deduz_do_pedido ? 1 : 0);
  const quando = agora();
  let codigo = await proximoCodigo(db);
  let r;
  for (let tentativa = 0; ; tentativa += 1) {
    try {
      r = await dbRun(db, `INSERT INTO ind_ordem (codigo, cliente_id, descricao, status, data_abertura, valor_pedido_centavos, valor_pedido_por, valor_pedido_em,
        material_deduz_do_pedido, deduz_por, deduz_em, created_by) VALUES (?, ?, ?, 'aberta', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [codigo, cli.id, body.descricao || null, quando.slice(0, 10), pedido, pedido != null ? userId : null, pedido != null ? quando : null,
        deduz, userId, quando, userId]);
      break;
    } catch (e) {
      if (!/UNIQUE/.test(e.message) || tentativa > 3) throw e;
      codigo = await proximoCodigo(db);
    }
  }
  if (entrada != null) {
    await dbRun(db, 'INSERT INTO ind_pagamento (ordem_id, tipo, valor_centavos, data, observacao, informado_por, informado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [r.lastID, 'entrada', entrada, body.entrada.data || quando.slice(0, 10), null, userId, quando]);
  }
  return { id: r.lastID, codigo };
}

async function atualizarOrdem(db, id, body, userId) {
  const o = await carregarOrdem(db, id);
  const sets = []; const vals = [];
  const quando = agora();
  if (body.descricao !== undefined) { sets.push('descricao = ?'); vals.push(body.descricao || null); }
  if (body.status !== undefined) {
    if (!STATUS_ORDEM.includes(body.status)) throw erro(400, 'Status inválido.');
    sets.push('status = ?'); vals.push(body.status);
  }
  if (body.valor_pedido !== undefined) {
    const c = centavosOuErro(body.valor_pedido);
    if (c !== o.valor_pedido_centavos) { sets.push('valor_pedido_centavos = ?, valor_pedido_por = ?, valor_pedido_em = ?'); vals.push(c, userId, quando); }
  }
  if (body.material_deduz_do_pedido !== undefined) {
    const d = body.material_deduz_do_pedido ? 1 : 0;
    if (d !== Number(o.material_deduz_do_pedido)) { sets.push('material_deduz_do_pedido = ?, deduz_por = ?, deduz_em = ?'); vals.push(d, userId, quando); }
  }
  if (sets.length) await dbRun(db, `UPDATE ind_ordem SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, [...vals, id]);
  return { ok: true };
}

async function excluirOrdem(db, id) {
  await carregarOrdem(db, id);
  const docs = await dbAll(db, 'SELECT id FROM ind_documento WHERE ordem_id = ?', [id]);
  for (const d of docs) await importacao.excluirDocumento(db, id, d.id);
  const notas = await dbAll(db, 'SELECT id FROM ind_nota_fiscal WHERE ordem_id = ?', [id]);
  for (const n of notas) await importacao.excluirNota(db, n.id);
  const orcs = await dbAll(db, 'SELECT id FROM ind_orcamento WHERE ordem_id = ?', [id]);
  for (const x of orcs) await importacao.excluirOrcamento(db, x.id);
  await dbRun(db, 'DELETE FROM ind_pagamento WHERE ordem_id = ?', [id]);
  await dbRun(db, 'DELETE FROM ind_apuracao WHERE ordem_id = ?', [id]);
  await dbRun(db, 'DELETE FROM ind_ordem WHERE id = ?', [id]);
  return { ok: true };
}

/* ------------------------------------------------------------------ pagamentos */

async function adicionarPagamento(db, ordemId, body, userId) {
  await carregarOrdem(db, ordemId);
  if (!['entrada', 'parcela'].includes(body.tipo)) throw erro(400, 'Tipo de pagamento inválido.');
  const valor = centavosOuErro(body.valor);
  if (valor == null) throw erro(400, MSG_VALOR);
  if (vazio(body.data)) throw erro(400, 'Informe a data do pagamento.');
  const r = await dbRun(db, 'INSERT INTO ind_pagamento (ordem_id, tipo, valor_centavos, data, observacao, informado_por, informado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [ordemId, body.tipo, valor, body.data, body.observacao || null, userId, agora()]);
  return { id: r.lastID };
}

async function excluirPagamento(db, ordemId, pid) {
  const r = await dbRun(db, 'DELETE FROM ind_pagamento WHERE id = ? AND ordem_id = ?', [pid, ordemId]);
  if (!r.changes) throw erro(404, 'Pagamento não encontrado.');
  return { ok: true };
}

/* ------------------------------------------------------------------ leitura */

const T = centavosParaTexto;
const Q = milesimosParaTexto;
const json = (s, padrao) => { try { return s ? JSON.parse(s) : padrao; } catch (e) { return padrao; } };

function notaParaApi(n, itens) {
  return {
    id: n.id, documento_id: n.documento_id, numero: n.numero, serie: n.serie, chave_acesso: n.chave_acesso, tipo: n.tipo, cfop: n.cfop,
    natureza: n.natureza, data_emissao: n.data_emissao, fornecedor_id: n.fornecedor_id, fornecedor_cnpj: n.fornecedor_cnpj,
    fornecedor_nome: n.fornecedor_nome, emitente_cnpj: n.emitente_cnpj, emitente_nome: n.emitente_nome,
    destinatario_cnpj: n.destinatario_cnpj, destinatario_nome: n.destinatario_nome, entrega_cnpj: n.entrega_cnpj, entrega_nome: n.entrega_nome,
    valor_produtos: T(n.valor_produtos_centavos), valor_desconto: T(n.valor_desconto_centavos), valor_ipi: T(n.valor_ipi_centavos),
    valor_frete: T(n.valor_frete_centavos), valor_st: T(n.valor_st_centavos), valor_outros: T(n.valor_outros_centavos),
    valor_total: T(n.valor_total_centavos), pedido_fornecedor: n.pedido_fornecedor, info_complementar: n.info_complementar,
    origem: n.origem, status: n.status, confianca: json(n.confianca, {}), divergencias: json(n.divergencias, []),
    revisado_por: n.revisado_por, revisado_por_nome: n.revisado_por_nome || null, revisado_em: n.revisado_em,
    editado_por: n.editado_por, editado_em: n.editado_em,
    itens: itens.map((it) => ({
      id: it.id, sequencia: it.sequencia, codigo: it.codigo, descricao: it.descricao, ncm: it.ncm, cfop: it.cfop, unidade: it.unidade,
      quantidade: Q(it.quantidade_milesimos), valor_unitario: it.valor_unitario, valor_total: T(it.valor_total_centavos),
      valor_ipi: T(it.valor_ipi_centavos), orcamento_item_id: it.orcamento_item_id, vinculo_status: it.vinculo_status,
      vinculo_score: it.vinculo_score, vinculo_candidatos: json(it.vinculo_candidatos, []),
    })),
  };
}

function orcamentoParaApi(o, saldos) {
  return {
    id: o.id, documento_id: o.documento_id, fornecedor_id: o.fornecedor_id, fornecedor_nome: o.fornecedor_nome, fornecedor_cnpj: o.fornecedor_cnpj,
    numero: o.numero, data_emissao: o.data_emissao, validade: o.validade, condicao_pagamento: o.condicao_pagamento,
    valor_mercadorias: T(o.valor_mercadorias_centavos), valor_ipi: T(o.valor_ipi_centavos), valor_total: T(o.valor_total_centavos), status: o.status,
    itens: o.itens.map((oi) => {
      const s = saldos.find((x) => x.orcamento_item_id === oi.id) || {};
      return {
        id: oi.id, sequencia: oi.sequencia, codigo: oi.codigo, descricao: oi.descricao, unidade: oi.unidade,
        quantidade: Q(oi.quantidade_milesimos), valor_unitario: oi.valor_unitario, desconto: T(oi.desconto_centavos),
        valor_total: T(oi.valor_total_centavos), faturado: Q(s.faturado_milesimos || 0), saldo: Q(s.saldo_milesimos != null ? s.saldo_milesimos : oi.quantidade_milesimos),
        faturado_valor: T(s.faturado_centavos || 0),
      };
    }),
  };
}

function apuracaoParaApi(a) {
  return {
    valor_pedido: a.valor_pedido == null ? null : T(a.valor_pedido), material_deduz_do_pedido: a.deduz,
    material_bruto: T(a.material_bruto), devolucoes: T(a.devolucoes), material_liquido: T(a.material_liquido),
    total_pago: T(a.total_pago), saldo_a_pagar: a.saldo_a_pagar == null ? null : T(a.saldo_a_pagar),
    total_orcado: T(a.total_orcado), diferenca: T(a.diferenca), quantidade_notas: a.quantidade_notas, nao_revisadas: a.nao_revisadas,
    fora_do_orcado: a.fora_do_orcado.map((f) => ({
      ...f,
      ...(f.orcado_milesimos != null ? { orcado: Q(f.orcado_milesimos), faturado: Q(f.faturado_milesimos), excedente: Q(f.excedente_milesimos) } : {}),
      ...(f.quantidade_milesimos != null ? { quantidade: Q(f.quantidade_milesimos), valor_total: T(f.valor_total_centavos) } : {}),
    })),
    pendencias: a.pendencias, avisos: a.avisos,
  };
}

/** Tudo da ordem (para a tela e para o snapshot do relatório). */
async function dadosDaOrdem(db, id) {
  const ordem = await carregarOrdem(db, id);
  const notas = await dbAll(db, `SELECT n.*, u.nome AS revisado_por_nome FROM ind_nota_fiscal n LEFT JOIN usuarios u ON u.id = n.revisado_por
    WHERE n.ordem_id = ? ORDER BY n.data_emissao, CAST(n.numero AS INTEGER), n.id`, [id]).catch(async (e) => {
    if (/no such table: usuarios/.test(e.message)) return dbAll(db, 'SELECT * FROM ind_nota_fiscal WHERE ordem_id = ? ORDER BY data_emissao, id', [id]);
    throw e;
  });
  const itensNota = notas.length
    ? await dbAll(db, `SELECT * FROM ind_nota_item WHERE nota_id IN (${notas.map(() => '?').join(',')}) ORDER BY nota_id, sequencia`, notas.map((n) => n.id))
    : [];
  const orcamentos = await vinculo.orcamentosDaOrdem(db, id);
  const pagamentos = await dbAll(db, 'SELECT * FROM ind_pagamento WHERE ordem_id = ? ORDER BY data, id', [id]);
  const a = apurar({ ordem, notas, pagamentos, orcamentos, itensNota });
  return { ordem, notas, itensNota, orcamentos, pagamentos, apuracao: a };
}

async function nomesDeUsuarios(db, ids) {
  const lista = [...new Set(ids.filter(Boolean))];
  if (!lista.length) return new Map();
  try {
    const r = await dbAll(db, `SELECT id, nome FROM usuarios WHERE id IN (${lista.map(() => '?').join(',')})`, lista);
    return new Map(r.map((u) => [u.id, u.nome]));
  } catch (e) { return new Map(); }
}

async function detalharOrdem(db, id) {
  const d = await dadosDaOrdem(db, id);
  const { ordem, notas, itensNota, orcamentos, pagamentos, apuracao } = d;
  const documentos = await listarDocumentos(db, id);
  const versoes = await dbAll(db, 'SELECT versao, gerado_por, gerado_em, arquivo_pdf FROM ind_apuracao WHERE ordem_id = ? ORDER BY versao DESC', [id]);
  const nomes = await nomesDeUsuarios(db, [ordem.valor_pedido_por, ordem.deduz_por, ...pagamentos.map((p) => p.informado_por), ...versoes.map((v) => v.gerado_por)]);
  const pendenciasRevisao = notas.filter((n) => n.status === 'precisa_revisao').length
    + documentos.filter((x) => x.status === 'precisa_revisao' && !x.nota_id && !x.orcamento_id).length
    + itensNota.filter((it) => it.vinculo_status === 'sugerido').length;
  return {
    ordem: {
      id: ordem.id, codigo: ordem.codigo, cliente_id: ordem.cliente_id, cliente_nome: ordem.cliente_fantasia || ordem.cliente_nome,
      cliente_razao_social: ordem.cliente_nome, cliente_cnpj: ordem.cliente_cnpj, descricao: ordem.descricao, status: ordem.status,
      data_abertura: ordem.data_abertura, valor_pedido: ordem.valor_pedido_centavos == null ? null : T(ordem.valor_pedido_centavos),
      valor_pedido_por: nomes.get(ordem.valor_pedido_por) || null, valor_pedido_em: ordem.valor_pedido_em,
      material_deduz_do_pedido: Boolean(Number(ordem.material_deduz_do_pedido)), deduz_por: nomes.get(ordem.deduz_por) || null, deduz_em: ordem.deduz_em,
    },
    documentos,
    notas: notas.map((n) => notaParaApi(n, itensNota.filter((it) => it.nota_id === n.id))),
    orcamentos: orcamentos.map((o) => orcamentoParaApi(o, apuracao.saldos_orcamento)),
    pagamentos: pagamentos.map((p) => ({ id: p.id, tipo: p.tipo, valor: T(p.valor_centavos), data: p.data, observacao: p.observacao,
      informado_por: nomes.get(p.informado_por) || null, informado_em: p.informado_em })),
    apuracao: apuracaoParaApi(apuracao),
    pendencias_revisao: pendenciasRevisao,
    versoes: versoes.map((v) => ({ versao: v.versao, gerado_por: nomes.get(v.gerado_por) || null, gerado_em: v.gerado_em, tem_pdf: !!v.arquivo_pdf })),
  };
}

async function listarDocumentos(db, ordemId) {
  const docs = await dbAll(db, 'SELECT id, nome_arquivo, tipo, finalidade, status, mensagem, nota_id, orcamento_id, tamanho, created_at, updated_at FROM ind_documento WHERE ordem_id = ? ORDER BY id', [ordemId]);
  return docs.map((x) => ({ ...x, nome: x.nome_arquivo }));
}

async function listarOrdens(db, { cliente_id: clienteId, status } = {}) {
  const where = []; const p = [];
  if (!vazio(clienteId)) { where.push('o.cliente_id = ?'); p.push(clienteId); }
  if (!vazio(status)) { where.push('o.status = ?'); p.push(status); }
  const ordens = await dbAll(db, `SELECT o.*, COALESCE(c.nome_fantasia, c.razao_social) AS cliente_nome FROM ind_ordem o LEFT JOIN clientes c ON c.id = o.cliente_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC`, p);
  const saida = [];
  for (const o of ordens) {
    const { apuracao, notas } = await dadosDaOrdem(db, o.id);
    const ultima = await dbGet(db, `SELECT MAX(m) AS m FROM (
      SELECT MAX(updated_at) AS m FROM ind_documento WHERE ordem_id = ? UNION ALL SELECT MAX(updated_at) FROM ind_nota_fiscal WHERE ordem_id = ?
      UNION ALL SELECT MAX(informado_em) FROM ind_pagamento WHERE ordem_id = ? UNION ALL SELECT ?)`, [o.id, o.id, o.id, o.updated_at]);
    saida.push({
      id: o.id, codigo: o.codigo, cliente_id: o.cliente_id, cliente_nome: o.cliente_nome, descricao: o.descricao, status: o.status,
      data_abertura: o.data_abertura, valor_pedido: o.valor_pedido_centavos == null ? null : T(o.valor_pedido_centavos),
      material_liquido: T(apuracao.material_liquido), saldo_a_pagar: apuracao.saldo_a_pagar == null ? null : T(apuracao.saldo_a_pagar),
      ultima_movimentacao: ultima && ultima.m, pendencias: apuracao.pendencias.length + notas.filter((n) => n.status === 'precisa_revisao').length,
    });
  }
  return saida;
}

/* ------------------------------------------------------------------ edição da revisão */

const CAMPOS_VALOR_NOTA = ['valor_produtos', 'valor_desconto', 'valor_ipi', 'valor_frete', 'valor_st', 'valor_outros', 'valor_total'];

async function notaDaOrdem(db, nid) {
  const n = await dbGet(db, 'SELECT * FROM ind_nota_fiscal WHERE id = ?', [nid]);
  if (!n) throw erro(404, 'Nota não encontrada.');
  return n;
}

/** PUT /notas/:nid — cabeçalho, tipo, fornecedor e "revisado" (achado 6). */
async function editarNota(db, nid, body, userId) {
  const n = await notaDaOrdem(db, nid);
  const sets = []; const vals = [];
  for (const c of ['numero', 'serie', 'data_emissao', 'natureza', 'info_complementar']) {
    if (body[c] !== undefined) { sets.push(`${c} = ?`); vals.push(vazio(body[c]) ? null : String(body[c])); }
  }
  if (body.chave_acesso !== undefined) { sets.push('chave_acesso = ?'); vals.push(soDigitos(body.chave_acesso) || null); }
  if (body.tipo !== undefined) {
    if (!TIPOS_NOTA.includes(body.tipo)) throw erro(400, 'Tipo de nota inválido.');
    sets.push('tipo = ?'); vals.push(body.tipo);
  }
  for (const c of CAMPOS_VALOR_NOTA) {
    if (body[c] !== undefined) { sets.push(`${c}_centavos = ?`); vals.push(centavosOuErro(body[c]) || 0); }
  }
  let trocouFornecedor = false;
  if (body.fornecedor_id !== undefined || body.fornecedor_cnpj !== undefined || body.fornecedor_nome !== undefined) {
    let fid = vazio(body.fornecedor_id) ? null : Number(body.fornecedor_id);
    let cnpj = body.fornecedor_cnpj !== undefined ? (soDigitos(body.fornecedor_cnpj) || null) : n.fornecedor_cnpj;
    let nome = body.fornecedor_nome !== undefined ? (body.fornecedor_nome || null) : n.fornecedor_nome;
    if (fid) {
      const f = await dbGet(db, 'SELECT id, razao_social, nome_fantasia, cnpj FROM fornecedores WHERE id = ?', [fid]).catch(() => null);
      if (!f) throw erro(400, 'Fornecedor não encontrado.');
      cnpj = soDigitos(f.cnpj) || cnpj; nome = f.nome_fantasia || f.razao_social;
    } else if (cnpj) {
      const f = await vinculo.acharFornecedorPorCnpj(db, cnpj);
      if (f) { fid = f.id; nome = nome || f.nome_fantasia || f.razao_social; }
    }
    trocouFornecedor = vinculo.chaveFornecedor({ fornecedor_cnpj: cnpj, fornecedor_id: fid, fornecedor_nome: nome }) !== vinculo.chaveFornecedor(n);
    sets.push('fornecedor_id = ?, fornecedor_cnpj = ?, fornecedor_nome = ?'); vals.push(fid, cnpj, nome);
  }
  if (sets.length) {
    sets.push('editado_por = ?, editado_em = ?'); vals.push(userId, agora());
    await dbRun(db, `UPDATE ind_nota_fiscal SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, [...vals, nid]);
  }
  if (trocouFornecedor) {
    // achado 15: trocar o fornecedor limpa os vínculos que ninguém confirmou (eram de orçamentos do fornecedor antigo)
    await dbRun(db, "UPDATE ind_nota_item SET orcamento_item_id = NULL, vinculo_status = 'sem_orcamento', vinculo_candidatos = NULL WHERE nota_id = ? AND vinculo_status <> 'confirmado'", [nid]);
  }
  if (trocouFornecedor || body.tipo !== undefined) await vinculo.vincularOrdem(db, n.ordem_id, { notaIds: [Number(nid)] });
  const validacao = await importacao.revalidarNota(db, nid, { revisar: Boolean(body.revisado), userId });
  return { ok: true, validacao };
}

function itemDoCorpo(body, atual = {}) {
  const r = {};
  for (const c of ['codigo', 'descricao', 'ncm', 'cfop', 'unidade']) if (body[c] !== undefined) r[c] = vazio(body[c]) ? null : String(body[c]);
  if (body.quantidade !== undefined) { const q = paraMilesimos(body.quantidade); if (q == null) throw erro(400, MSG_VALOR); r.quantidade_milesimos = q; }
  if (body.valor_unitario !== undefined) {
    if (paraMilesimos(body.valor_unitario) == null) throw erro(400, MSG_VALOR);
    const s = String(body.valor_unitario).trim();
    r.valor_unitario = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  }
  if (body.valor_total !== undefined) r.valor_total_centavos = centavosOuErro(body.valor_total) || 0;
  if (body.valor_ipi !== undefined) r.valor_ipi_centavos = centavosOuErro(body.valor_ipi) || 0;
  return { ...atual, ...r };
}

async function editarItem(db, nid, iid, body, userId) {
  const n = await notaDaOrdem(db, nid);
  const it = await dbGet(db, 'SELECT * FROM ind_nota_item WHERE id = ? AND nota_id = ?', [iid, nid]);
  if (!it) throw erro(404, 'Item não encontrado.');
  const novo = itemDoCorpo(body);
  const cols = Object.keys(novo);
  if (cols.length) await dbRun(db, `UPDATE ind_nota_item SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => novo[c]), iid]);
  await dbRun(db, "UPDATE ind_nota_fiscal SET editado_por = ?, editado_em = ?, updated_at = datetime('now') WHERE id = ?", [userId, agora(), nid]);
  if (novo.descricao !== undefined || novo.codigo !== undefined || novo.quantidade_milesimos !== undefined) {
    await vinculo.vincularOrdem(db, n.ordem_id, { notaIds: [Number(nid)] });
  }
  const validacao = await importacao.revalidarNota(db, nid, {});
  return { ok: true, validacao };
}

async function adicionarItem(db, nid, body, userId) {
  const n = await notaDaOrdem(db, nid);
  const max = await dbGet(db, 'SELECT MAX(sequencia) AS m FROM ind_nota_item WHERE nota_id = ?', [nid]);
  const it = itemDoCorpo(body, { quantidade_milesimos: 0, valor_unitario: '0', valor_total_centavos: 0, valor_ipi_centavos: 0 });
  const r = await dbRun(db, `INSERT INTO ind_nota_item (nota_id, sequencia, codigo, descricao, ncm, cfop, unidade, quantidade_milesimos, valor_unitario,
    valor_total_centavos, valor_ipi_centavos) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [nid, (max && max.m ? max.m : 0) + 1, it.codigo || null, it.descricao || null, it.ncm || null, it.cfop || null, it.unidade || null,
    it.quantidade_milesimos, it.valor_unitario, it.valor_total_centavos, it.valor_ipi_centavos]);
  await dbRun(db, "UPDATE ind_nota_fiscal SET editado_por = ?, editado_em = ?, updated_at = datetime('now') WHERE id = ?", [userId, agora(), nid]);
  await vinculo.vincularOrdem(db, n.ordem_id, { notaIds: [Number(nid)] });
  const validacao = await importacao.revalidarNota(db, nid, {});
  return { id: r.lastID, validacao };
}

async function excluirItem(db, nid, iid, userId) {
  await notaDaOrdem(db, nid);
  const r = await dbRun(db, 'DELETE FROM ind_nota_item WHERE id = ? AND nota_id = ?', [iid, nid]);
  if (!r.changes) throw erro(404, 'Item não encontrado.');
  await dbRun(db, "UPDATE ind_nota_fiscal SET editado_por = ?, editado_em = ?, updated_at = datetime('now') WHERE id = ?", [userId, agora(), nid]);
  const validacao = await importacao.revalidarNota(db, nid, {});
  return { ok: true, validacao };
}

/* ------------------------------------------------------------------ orçamentos */

async function salvarOrcamento(db, ordemId, body, orcamentoId = null) {
  await carregarOrdem(db, ordemId);
  if (vazio(body.numero)) throw erro(400, 'Informe o número do orçamento.');
  const atual = orcamentoId ? await dbGet(db, 'SELECT * FROM ind_orcamento WHERE id = ? AND ordem_id = ?', [orcamentoId, ordemId]) : null;
  if (orcamentoId && !atual) throw erro(404, 'Orçamento não encontrado.');
  const id = await importacao.gravarOrcamento(db, ordemId, { ...body, status: body.status || 'revisado' }, orcamentoId);
  if (body.documento_id) await dbRun(db, "UPDATE ind_documento SET orcamento_id = ?, finalidade = 'proposta', status = 'extraido', mensagem = 'Orçamento lançado.' WHERE id = ? AND ordem_id = ?", [id, body.documento_id, ordemId]);
  await vinculo.vincularOrdem(db, ordemId);
  return { id };
}

module.exports = {
  STATUS_ORDEM, carregarOrdem, criarOrdem, atualizarOrdem, excluirOrdem, adicionarPagamento, excluirPagamento,
  dadosDaOrdem, detalharOrdem, listarOrdens, listarDocumentos, editarNota, editarItem, adicionarItem, excluirItem, salvarOrcamento,
  notaParaApi, orcamentoParaApi, apuracaoParaApi, nomesDeUsuarios,
};
