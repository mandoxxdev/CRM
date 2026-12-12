/**
 * Etapa 319 (item 12 da estimativa de 10/12; B126) — HISTORICO DE ALTERACOES DO PEDIDO DE COMPRA.
 *
 * Pedido do Compras (03/12): "Cada pedido mostra o que mudou, quem mudou, a data e a hora." Ate a 318 so a troca manual de
 * status e o cancelamento deixavam trilha; criar, editar e excluir nao deixavam nada.
 *
 * - RN-319.01 (criar): `criarPedido` grava `CRIACAO` com o resumo do pedido (numero, fornecedor, itens, valor total, status).
 * - RN-319.02 (editar): `atualizarPedido` fotografa o pedido ANTES do `UPDATE` e DEPOIS da gravacao (`fotoDoPedido`, a mesma
 *   leitura nas duas pontas) e grava `EDICAO` so com o que mudou (`diferencaDoPedido`), em frase pronta: as chaves de
 *   `dados_anteriores`/`dados_novos` sao o NOME do campo ("Fornecedor", "Item ALM-0907 — quantidade") e os valores sao o texto que
 *   a tela mostra (R$, DD/MM/AAAA, rotulo do status). Assim a tela de Auditoria do almoxarifado (que le o de/para cru,
 *   `alteracoesDaLinha`) e o painel do pedido mostram a mesma frase. Edicao que nao muda nada nao grava linha.
 * - RN-319.03 (excluir): `excluirPedido` grava `EXCLUSAO` com o resumo do pedido apagado (a porta continua no servidor, sem botao).
 * - RN-319.04 (a trilha nao desfaz o ato): tudo DEPOIS da gravacao e por `registrarAuditoriaDoAto` (falha vira `warn`, a resposta
 *   segue 200/201). Falha ao fotografar tambem so tira a linha do historico.
 * - Os verbos sao os genericos `CRIACAO`/`EDICAO`/`EXCLUSAO` com `entidade = 'pedido_compra'` — os grupos *Criação*, *Edição* e
 *   *Exclusão* de `auditLabels.js` ja existem (RN-06 da Etapa 22: o mesmo ato com o mesmo verbo); descartado `CRIACAO_PEDIDO` & cia.,
 *   que partiriam o filtro *Criação* da Auditoria em dois.
 * - RN-319.05 (leitura): `lerHistorico` devolve as linhas do pedido (as novas, a troca de status, o cancelamento e as automaticas do
 *   recebimento), da mais nova para a mais antiga, com `mudancas: [{ campo, de, para }]` em portugues. Nao ha historico de antes
 *   desta etapa (sem backfill).
 */
const { dbGet, dbAll } = require('../almoxarifado/db');
const { registrarAuditoriaDoAto } = require('../almoxarifado/audit');
const { alteracoesDaLinha } = require('../almoxarifado/auditLabels');
const { formatarValor, formatarUnitario, formatarQuantidade, formatarData } = require('./pedidoDocumentoHtml');
const { rotuloDaUnidadeDeCompra } = require('./unidadeDeCompra');
// Etapa 324 (RN-324.05): a divisao do item entre destinos entra na foto (e na frase "o que mudou").
const destinosDoItem = require('./destinosDoItem');

const ENTIDADE = 'pedido_compra';
const PEDIDO_NAO_ENCONTRADO = 'Pedido de compra não encontrado';

const ROTULO_STATUS = {
  pendente: 'Pendente', aprovado: 'Aprovado', rejeitado: 'Rejeitado', em_analise: 'Em análise',
  enviado: 'Enviado', recebido: 'Recebido', cancelado: 'Cancelado',
};
const rotuloStatus = (s) => (s === null || s === undefined || String(s).trim() === ''
  ? null : (ROTULO_STATUS[String(s).trim().toLowerCase()] || String(s)));

const vazioParaNull = (v) => (v === null || v === undefined || String(v).trim() === '' ? null : v);
const texto = (v) => { const x = vazioParaNull(v); return x === null ? null : String(x).trim(); };
const data = (v) => { const x = vazioParaNull(v); return x === null ? null : formatarData(String(x)); };
const reais = (v) => `R$ ${formatarValor(Number(v) || 0)}`;
const unitario = (v) => `R$ ${formatarUnitario(Number(v) || 0)}`;
const quantidade = (v) => formatarQuantidade(Number(v) || 0);
const percentual = (v) => `${formatarQuantidade(Number(v) || 0)}%`;
const unidadeDeCompra = (v) => rotuloDaUnidadeDeCompra(v);
const peso = (v) => { const x = vazioParaNull(v); return x === null ? null : formatarValor(Number(x), 3); };

/**
 * Os campos do cabecalho que o historico compara, NA ORDEM da tela, com o rotulo da tela e o formato do valor.
 * Os `snap_fornecedor_*` ficam de fora (acompanham o fornecedor), assim como `numero` e os totais derivados.
 */
const CAMPOS_CABECALHO = [
  ['fornecedor', 'Fornecedor', texto],
  ['os', 'OS', texto],
  ['data_pedido', 'Data do pedido', data],
  ['previsao_entrega', 'Previsão de entrega', data],
  ['status', 'Status', rotuloStatus],
  ['observacoes', 'Observações', texto],
  ['condicao_pagamento', 'Condição de pagamento', texto],
  ['frete_modalidade', 'Quem paga o frete', texto],
  ['via_transporte', 'Via de transporte', texto],
  ['transportadora', 'Transportadora', texto],
  ['tabela_preco', 'Tabela de preço', texto],
  ['transportadora_telefone', 'Telefone da transportadora', texto],
  ['contato', 'Contato no fornecedor', texto],
  ['local_entrega', 'Entregar em', texto],
  ['local_cobranca', 'Cobrar em', texto],
  ['valor_frete', 'Frete (R$)', reais],
  ['total_desconto', 'Desconto (R$)', reais],
  ['total_icms_st', 'ICMS ST (R$)', reais],
];

/** Os campos de cada item, na ordem em que a frase os cita. */
const CAMPOS_ITEM = [
  ['quantidade', 'quantidade', quantidade],
  ['valor_unitario', 'preço unitário', unitario],
  ['ipi_percentual', 'IPI', percentual],
  ['os_texto', 'OS do item', texto],
  ['destinos', 'destinos', texto],
  ['observacao', 'observação', texto],
  ['ncm', 'NCM', texto],
  // Etapa 330 (RN-330.05): a unidade de compra pelo rotulo (kg, pç, m) e o peso total do item.
  ['unidade_compra', 'unidade de compra', unidadeDeCompra],
  ['peso_total', 'peso total (kg)', peso],
];

/**
 * A FOTO do pedido como a tela o mostra: cabecalho (fornecedor pelo nome, OS pelo numero) e linhas. `null` se o pedido nao existe.
 * A mesma funcao antes e depois da edicao — duas leituras diferentes acusariam mudanca onde so o formato difere.
 */
async function fotoDoPedido(db, pedidoId) {
  const p = await dbGet(db, `SELECT p.*, COALESCE(f.razao_social, p.snap_fornecedor_nome) AS fornecedor_nome_atual
    FROM pedidos_compra p LEFT JOIN fornecedores f ON f.id = p.fornecedor_id WHERE p.id = ?`, [pedidoId]);
  if (!p) return null;
  let osNumero = null;
  if (p.os_id !== null && p.os_id !== undefined && p.os_id !== '') {
    try {
      const os = await dbGet(db, 'SELECT numero_os FROM ordens_servico WHERE id = ?', [p.os_id]);
      osNumero = os && os.numero_os ? String(os.numero_os) : null;
    } catch (e) {
      if (!/no such table/i.test(String(e && e.message))) throw e;
    }
    osNumero = osNumero || `OS #${p.os_id}`;
  }
  const linhas = await dbAll(db, `SELECT id, material_id, codigo, descricao, quantidade, valor_unitario, ipi_percentual, os_texto,
      observacao, ncm, unidade_compra, peso_total
    FROM itens_pedido_compra WHERE pedido_id = ? ORDER BY item_numero, id`, [pedidoId]);
  const destinos = await destinosDoItem.lerDestinosDoPedido(db, pedidoId);
  const itens = linhas.map((l) => ({ ...l, destinos: destinosDoItem.textoDosDestinos(destinos.get(Number(l.id))) }));
  return {
    id: p.id,
    numero: p.numero,
    valor_total: p.valor_total,
    cabecalho: {
      ...p,
      fornecedor: p.fornecedor_nome_atual || (p.fornecedor_id ? `Fornecedor #${p.fornecedor_id}` : null),
      os: osNumero || texto(p.os_texto),
    },
    itens,
  };
}

/** Nome do item na frase: o codigo do material (o que a tela mostra na linha); a 2a linha do mesmo material leva "(2ª linha)". */
function chavesDosItens(itens) {
  const vistas = new Map();
  return itens.map((it) => {
    const k = String(it.material_id);
    const n = (vistas.get(k) || 0) + 1;
    vistas.set(k, n);
    const nome = texto(it.codigo) || texto(it.descricao) || `material #${it.material_id}`;
    return { id: `${k}#${n}`, rotulo: `Item ${nome}${n > 1 ? ` (${n}ª linha)` : ''}`, item: it };
  });
}

const resumoDoItem = (it) => `quantidade ${quantidade(it.quantidade)}, preço unitário ${unitario(it.valor_unitario)}`
  + (Number(it.ipi_percentual) ? `, IPI ${percentual(it.ipi_percentual)}` : '');

/**
 * O que mudou entre duas fotos: `{ anteriores, novos }` (objetos com a MESMA chave legivel dos dois lados), ou `null` quando nada
 * mudou. Item casado pelo material (e pela ordem, quando o mesmo material aparece em mais de uma linha); trocar a ordem das linhas
 * nao conta como mudanca.
 */
function diferencaDoPedido(antes, depois) {
  const anteriores = {};
  const novos = {};
  for (const [col, rotulo, fmt] of CAMPOS_CABECALHO) {
    const de = fmt(antes.cabecalho[col]);
    const para = fmt(depois.cabecalho[col]);
    if (de !== para) { anteriores[rotulo] = de; novos[rotulo] = para; }
  }
  const velhos = new Map(chavesDosItens(antes.itens).map((x) => [x.id, x]));
  const atuais = chavesDosItens(depois.itens);
  for (const atual of atuais) {
    const velho = velhos.get(atual.id);
    if (!velho) {
      anteriores[atual.rotulo] = null;
      novos[atual.rotulo] = `incluído — ${resumoDoItem(atual.item)}`;
      continue;
    }
    velhos.delete(atual.id);
    for (const [col, nomeDoCampo, fmt] of CAMPOS_ITEM) {
      const de = fmt(velho.item[col]);
      const para = fmt(atual.item[col]);
      if (de !== para) {
        const chave = `${atual.rotulo} — ${nomeDoCampo}`;
        anteriores[chave] = de; novos[chave] = para;
      }
    }
  }
  for (const sobrou of velhos.values()) {
    anteriores[sobrou.rotulo] = resumoDoItem(sobrou.item);
    novos[sobrou.rotulo] = 'retirado do pedido';
  }
  return Object.keys(novos).length ? { anteriores, novos } : null;
}

/** O resumo do pedido para a criacao e a exclusao. */
function resumoDoPedido(foto) {
  return {
    'Número': foto.numero || null,
    Fornecedor: foto.cabecalho.fornecedor || null,
    Itens: foto.itens.length,
    'Valor total': reais(foto.valor_total),
    Status: rotuloStatus(foto.cabecalho.status),
  };
}

const quem = (user) => ({ usuario_id: user && user.id, usuario_nome: user && (user.nome || user.email) });

/** Fotografa sem nunca derrubar o ato: falha -> `null` (e o historico fica sem a linha). */
async function fotografar(db, pedidoId) {
  try {
    return await fotoDoPedido(db, pedidoId);
  } catch (e) {
    console.warn(`[compras] foto do pedido ${pedidoId} para o historico falhou: ${e.message}`);
    return null;
  }
}

async function registrarCriacao(db, pedidoId, user) {
  const foto = await fotografar(db, pedidoId);
  if (!foto) return false;
  return registrarAuditoriaDoAto(db, {
    entidade: ENTIDADE, entidade_id: foto.id, acao: 'CRIACAO', ...quem(user),
    dados_novos: resumoDoPedido(foto), justificativa: `Pedido ${foto.numero || foto.id} criado`,
  });
}

async function registrarEdicao(db, antes, pedidoId, user) {
  if (!antes) return false;
  const depois = await fotografar(db, pedidoId);
  if (!depois) return false;
  const dif = diferencaDoPedido(antes, depois);
  if (!dif) return false;
  return registrarAuditoriaDoAto(db, {
    entidade: ENTIDADE, entidade_id: depois.id, acao: 'EDICAO', ...quem(user),
    dados_anteriores: dif.anteriores, dados_novos: dif.novos, justificativa: `Pedido ${depois.numero || depois.id} alterado`,
  });
}

async function registrarExclusao(db, foto, user) {
  if (!foto) return false;
  return registrarAuditoriaDoAto(db, {
    entidade: ENTIDADE, entidade_id: foto.id, acao: 'EXCLUSAO', ...quem(user),
    dados_anteriores: resumoDoPedido(foto), justificativa: `Pedido ${foto.numero || foto.id} excluído`,
  });
}

/* ── leitura ──────────────────────────────────────────────────────────────────────────────── */

/** As chaves cruas das trilhas antigas (status, recebimento) em portugues; ids internos nao aparecem. */
const CAMPOS_CRUS = {
  status: ['Status', rotuloStatus],
  motivo: ['Motivo', texto],
  quantidade_recebida: ['Quantidade recebida', (v) => (v === null || v === undefined ? null : quantidade(v))],
};
const CRUS_ESCONDIDOS = new Set(['pedido_item_id', 'movimentacao_id', 'recebimento_id']);

// Etapa 320 (RN-320.04): a linha que PoE o pedido em aprovado/rejeitado diz "Pedido aprovado"/"Pedido rejeitado" — pelo PUT
// (`EDICAO`, chave `Status` com o rotulo) ou pelo PATCH (`STATUS_MANUAL_ALTERADO`, chave crua `status`).
const ROTULO_DA_APROVACAO = { aprovado: 'Pedido aprovado', rejeitado: 'Pedido rejeitado' };
const rotuloDaAprovacao = (status) => (status ? ROTULO_DA_APROVACAO[String(status).trim().toLowerCase()] || null : null);

function rotuloDaLinha(acao, novos) {
  if (acao === 'CRIACAO') return 'Pedido criado';
  if (acao === 'EDICAO') return rotuloDaAprovacao(novos && novos.Status) || 'Pedido alterado';
  if (acao === 'EXCLUSAO') return 'Pedido excluído';
  if (acao === 'STATUS_MANUAL_ALTERADO') {
    if (novos && String(novos.status || '').toLowerCase() === 'cancelado' && novos.motivo) return 'Pedido cancelado';
    return rotuloDaAprovacao(novos && novos.status) || 'Status alterado';
  }
  if (acao === 'STATUS_AUTOMATICO_RECEBIDO') return 'Pedido fechado pelo recebimento';
  if (acao === 'STATUS_AUTOMATICO_REABERTO') return 'Pedido reaberto pelo estorno de uma entrada';
  if (acao === 'RECEBIDO_ESTORNADO') return 'Recebimento estornado';
  // Etapa 329 (RN-329.03): o pedido aprovado que mudou valor, quantidade ou fornecedor e voltou para aprovacao (com o motivo).
  if (acao === 'PEDIDO_VOLTOU_PARA_APROVACAO') return 'Pedido voltou para aprovação';
  return acao;
}

function mudancasDaLinha(acao, anteriores, novos) {
  const cru = alteracoesDaLinha(anteriores, novos);
  if (acao === 'CRIACAO' || acao === 'EDICAO' || acao === 'EXCLUSAO') return cru;
  return cru.filter((m) => !CRUS_ESCONDIDOS.has(m.campo)).map((m) => {
    const regra = CAMPOS_CRUS[m.campo];
    if (!regra) return m;
    return { campo: regra[0], de: regra[1](m.de), para: regra[1](m.para) };
  });
}

const objeto = (v) => { try { const o = JSON.parse(v || 'null'); return o && typeof o === 'object' ? o : null; } catch (_) { return null; } };

/** `GET /api/compras/pedidos/:id/historico`: 404 se o pedido nao existe; linhas da mais nova para a mais antiga. */
async function lerHistorico(db, pedidoId) {
  const pedido = await dbGet(db, 'SELECT id FROM pedidos_compra WHERE id = ?', [pedidoId]);
  if (!pedido) throw Object.assign(new Error(PEDIDO_NAO_ENCONTRADO), { status: 404 });
  const linhas = await dbAll(db, `SELECT id, acao, usuario_nome, dados_anteriores, dados_novos, justificativa, created_at
    FROM auditoria_log_almoxarifado WHERE entidade = ? AND entidade_id = ? ORDER BY id DESC`, [ENTIDADE, pedido.id]);
  return linhas.map((l) => {
    const novos = objeto(l.dados_novos);
    return {
      id: l.id,
      acao: l.acao,
      rotulo: rotuloDaLinha(l.acao, novos),
      usuario_nome: l.usuario_nome || null,
      criado_em: l.created_at,
      justificativa: l.justificativa || null,
      mudancas: mudancasDaLinha(l.acao, l.dados_anteriores, l.dados_novos),
    };
  });
}

module.exports = {
  fotoDoPedido,
  fotografar,
  diferencaDoPedido,
  resumoDoPedido,
  registrarCriacao,
  registrarEdicao,
  registrarExclusao,
  lerHistorico,
};
