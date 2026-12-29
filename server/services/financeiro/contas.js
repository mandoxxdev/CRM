/**
 * Financeiro 1 (Etapa 372; B1825 a B1831) — criar, editar, dar baixa, desfazer a baixa e excluir uma conta a pagar ou a receber.
 *
 * Um motor so para as duas tabelas (`TIPOS`): muda o nome da pessoa (fornecedor/cliente), a coluna da data da baixa e as palavras das
 * mensagens. As regras:
 *   - toda gravacao confere no WHERE o estado que leu (`status` e `updated_at`): dois cliques ou duas abas nao gravam por cima um do outro;
 *     quem perde recebe a recusa que vale para o estado NOVO (relido);
 *   - conta com baixa: valor e vencimento so mudam depois de desfazer a baixa; excluir tambem;
 *   - conta gerada por nota fiscal (`recebimentos_material_almoxarifado.contas_pagar_id`): valor e fornecedor vem da nota e nao mudam aqui;
 *   - `updated_at` com milesimos: em segundos, duas gravacoes do mesmo segundo pareceriam a mesma versao.
 * O sqlite aqui nao tem transacao por pedido (uma conexao so): por isso a conferencia vai no proprio UPDATE/DELETE.
 */
const { dbGet, dbAll, dbRun } = require('../almoxarifado/db');
const diaLocal = require('../diaLocal');
const { erroComMensagemUsuario: recusa } = require('../errosApi');
const { VALOR_MAXIMO, AGORA, mesmoValor, dataValida, lerTexto, lerValor: lerValorDe } = require('./campos');
const { STATUS_OU_PENDENTE, SITUACAO_SQL } = require('./situacao');
const pagamentos = require('./pagamentos');
const { reais } = require('../registroAlteracao');

const TIPOS = {
  'contas-pagar': {
    tabela: 'contas_pagar', pessoa: 'fornecedor', dataBaixa: 'data_pagamento', quitado: 'pago',
    nome: 'Conta a pagar', feita: 'paga', data: 'data do pagamento', cadastro: 'fornecedores', lancamento: 'pagamento', verbo: 'pagar',
  },
  'contas-receber': {
    tabela: 'contas_receber', pessoa: 'cliente', dataBaixa: 'data_recebimento', quitado: 'recebido',
    nome: 'Conta a receber', feita: 'recebida', data: 'data do recebimento', cadastro: 'clientes', lancamento: 'recebimento', verbo: 'receber',
  },
};
const M = {
  NAO_ENCONTRADA: 'Conta não encontrada. Atualize a lista.',
  ALTERADA: 'Esta conta foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.',
  DESCRICAO: 'Informe a descrição da conta.',
  VALOR: 'Informe um valor maior que zero.',
  CENTAVOS: 'Informe o valor com no máximo duas casas depois da vírgula.',
  VALOR_MAXIMO: 'O valor máximo de uma conta é R$ 999.999.999,99.',
  VENCIMENTO: 'Informe a data de vencimento.',
  VENCIMENTO_INVALIDO: 'Data de vencimento inválida.',
  NOTA: 'O valor e o fornecedor desta conta vêm da nota fiscal e não podem ser mudados aqui.',
  JA_BAIXADA: (t) => `Esta conta já está ${t.feita}.`,
  BAIXADA_EDITAR: (t) => `Esta conta já está ${t.feita}. Desfaça a baixa para mudar o valor ou o vencimento.`,
  BAIXADA_EXCLUIR: (t) => `Esta conta já está ${t.feita}. Desfaça a baixa antes de excluir.`,
  CANCELADA: 'Esta conta está cancelada e não pode receber baixa.',
  SEM_BAIXA: (t) => `Esta conta não está ${t.feita}. Atualize a lista.`,
  DATA: (t) => `Informe a ${t.data}.`,
  DATA_INVALIDA: (t) => `${t.data[0].toUpperCase()}${t.data.slice(1)} inválida.`,
  DATA_FUTURA: (t) => `A ${t.data} não pode ser futura.`,
  // Etapa 378 (baixa em parte, juros e desconto)
  PASSA: (t, falta) => `O valor passa do que falta ${t.verbo}: ${reais(falta)}.`,
  PRINCIPAL: (t) => `Informe o valor do ${t.lancamento}, maior que zero.`,
  PRINCIPAL_CENTAVOS: 'Informe o valor com no máximo duas casas depois da vírgula.',
  JUROS: 'Os juros ou a multa não podem ser negativos.',
  JUROS_CENTAVOS: 'Informe os juros ou a multa com no máximo duas casas depois da vírgula.',
  DESCONTO: 'O desconto não pode ser negativo.',
  DESCONTO_CENTAVOS: 'Informe o desconto com no máximo duas casas depois da vírgula.',
  DESCONTO_MAIOR: 'O desconto não pode ser maior que o valor mais os juros.',
  COM_PAGAMENTO_EDITAR: (t) => `Esta conta já tem ${t.lancamento} lançado. Desfaça os ${t.lancamento}s para mudar o valor ou o vencimento.`,
  COM_PAGAMENTO_EXCLUIR: (t) => `Esta conta já tem ${t.lancamento} lançado. Desfaça os ${t.lancamento}s antes de excluir.`,
  PAGAMENTO_NAO_ENCONTRADO: (t) => `Este ${t.lancamento} não existe mais nesta conta. Atualize a lista.`,
  // Etapa 385 (RN-385.03): o Desfazer baixa da lista desfaz o pagamento que ela mostrava; outro lancado depois -> esta recusa
  OUTRO_PAGAMENTO: (t) => `Esta conta recebeu outro ${t.lancamento} depois que a lista foi aberta. Atualize a lista e confira qual desfazer.`,
};

const lerValor = (v) => lerValorDe(v, M);
const statusDa = (c) => String(c.status || '').trim() || 'pendente';
const soData = (v) => (v ? String(v).slice(0, 10) : '');

function lerVencimento(v) {
  if (v === null || v === undefined || v === '') throw recusa(M.VENCIMENTO);
  if (!dataValida(v)) throw recusa(M.VENCIMENTO_INVALIDO);
  return v;
}

async function ehDeNota(db, t, { id, recebimento_id }) {
  if (t.tabela !== 'contas_pagar') return false;
  if (recebimento_id) return true; // desde a Etapa 373, toda parcela; as de antes, pelo recebimento, abaixo
  // o schema do almoxarifado cria a tabela em segundo plano na subida: sem ela, nao ha nota
  const existe = await dbGet(db, "SELECT 1 AS n FROM sqlite_master WHERE type = 'table' AND name = 'recebimentos_material_almoxarifado'");
  if (!existe) return false;
  return Boolean(await dbGet(db, 'SELECT 1 AS n FROM recebimentos_material_almoxarifado WHERE contas_pagar_id = ? LIMIT 1', [id]));
}

/** A conta com a situacao e o resumo dos pagamentos (`pago`, `juros`, `desconto`, `valor_pago`, `falta`, `pagamentos_qtd`). */
async function ler(db, t, id) {
  await pagamentos.garantirPagamentos(db);
  const conta = await dbGet(db, `SELECT a.*, ${SITUACAO_SQL} AS situacao, ${pagamentos.colunasDoResumo(t, 'a')} FROM ${t.tabela} a WHERE a.id = ?`,
    [diaLocal.hojeLocalISO(), id]);
  if (!conta) throw recusa(M.NAO_ENCONTRADA, 404);
  return conta;
}

async function detalhe(db, t, id) {
  const conta = await ler(db, t, id);
  return { ...conta, de_nota: await ehDeNota(db, t, conta), pagamentos: await pagamentos.listar(db, t, id) };
}

/** Quitada ou com algum pagamento: valor e vencimento nao mudam, e a conta nao e excluida (B1825, enquanto houver pagamento — B1896). */
const temBaixa = (t, conta) => statusDa(conta) === t.quitado || Number(conta.pagamentos_qtd) > 0;
const fraseDaTrava = (t, conta, quitada, comPagamento) => (statusDa(conta) === t.quitado ? quitada(t) : comPagamento(t));

/** A versao que a tela abriu (`updated_at`, opcional): se a conta mudou depois, recusa em vez de gravar por cima. */
function conferirVersao(corpo, atual) {
  if (corpo && corpo.updated_at !== undefined && (corpo.updated_at || null) !== (atual.updated_at || null)) throw recusa(M.ALTERADA, 409);
}

async function criar(db, t, corpo) {
  const c = corpo || {};
  const descricao = lerTexto(c.descricao, 'descricao');
  if (!descricao) throw recusa(M.DESCRICAO);
  const valor = lerValor(c.valor);
  const vencimento = lerVencimento(c.data_vencimento);
  const r = await dbRun(db, `INSERT INTO ${t.tabela} (descricao, ${t.pessoa}, valor, data_vencimento, status, categoria, observacoes, updated_at)
    VALUES (?, ?, ?, ?, 'pendente', ?, ?, ${AGORA})`,
  [descricao, lerTexto(c[t.pessoa], t.pessoa), valor, vencimento, lerTexto(c.categoria, 'categoria'), lerTexto(c.observacoes, 'observacoes')]);
  return detalhe(db, t, r.lastID);
}

/** Campo ausente fica como esta. O que veio igual ao gravado nao e validado nem regravado (a conta antiga com um dado torto continua editavel). */
async function editar(db, t, id, corpo) {
  const c = corpo || {};
  const atual = await detalhe(db, t, id);
  const novo = {};
  const veio = (campo) => c[campo] !== undefined;

  for (const campo of ['descricao', t.pessoa, 'categoria', 'observacoes']) {
    if (veio(campo)) {
      const texto = lerTexto(c[campo], campo);
      if (texto !== (String(atual[campo] || '').trim() || null)) novo[campo] = texto;
    }
  }
  if ('descricao' in novo && !novo.descricao) throw recusa(M.DESCRICAO);
  if (veio('valor') && !mesmoValor(c.valor, atual.valor)) novo.valor = c.valor;
  if (veio('data_vencimento') && soData(c.data_vencimento) !== soData(atual.data_vencimento)) novo.data_vencimento = c.data_vencimento;

  if (atual.de_nota && ('valor' in novo || t.pessoa in novo)) throw recusa(M.NOTA, 409);
  const mudaValor = 'valor' in novo || 'data_vencimento' in novo;
  if (temBaixa(t, atual) && mudaValor) throw recusa(fraseDaTrava(t, atual, M.BAIXADA_EDITAR, M.COM_PAGAMENTO_EDITAR), 409);
  if ('valor' in novo) novo.valor = lerValor(novo.valor);
  if ('data_vencimento' in novo) novo.data_vencimento = lerVencimento(novo.data_vencimento);
  else if (veio('data_vencimento') && !soData(atual.data_vencimento) && statusDa(atual) !== t.quitado) throw recusa(M.VENCIMENTO);
  conferirVersao(c, atual);

  const campos = Object.keys(novo);
  if (!campos.length) return { antes: atual, conta: atual, mudou: [] };
  const r = await dbRun(db, `UPDATE ${t.tabela} SET ${campos.map((k) => `${k} = ?`).join(', ')}, updated_at = ${AGORA}
    WHERE id = ? AND status IS ? AND updated_at IS ?${mudaValor ? ` AND NOT ${pagamentos.temPagamento(t, t.tabela)}` : ''}`,
  [...campos.map((k) => novo[k]), id, atual.status, atual.updated_at]);
  if (!r.changes) {
    const agora = await ler(db, t, id); // 404 se foi excluida
    if (temBaixa(t, agora) && mudaValor) throw recusa(fraseDaTrava(t, agora, M.BAIXADA_EDITAR, M.COM_PAGAMENTO_EDITAR), 409);
    throw recusa(M.ALTERADA, 409);
  }
  return { antes: atual, conta: await detalhe(db, t, id), mudou: campos };
}

function conferirBaixa(t, conta) {
  if (statusDa(conta) === t.quitado) throw recusa(M.JA_BAIXADA(t), 409);
  if (statusDa(conta) === 'cancelado') throw recusa(M.CANCELADA, 409);
}

/** Um campo em dinheiro do pagamento, em centavos. Vazio vale `vazio` (o principal vazio = o que falta; juros e desconto vazios = zero). */
function lerCentavos(v, vazio, { negativo, centavos }) {
  if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) return vazio;
  const n = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
  if (!Number.isFinite(n) || n < 0) throw recusa(negativo);
  if (n > VALOR_MAXIMO) throw recusa(M.VALOR_MAXIMO);
  const c = Math.round(n * 100);
  if (Math.abs(c / 100 - n) > 1e-6) throw recusa(centavos);
  return c;
}

/**
 * RN-F3.01 a F3.06 — lanca um pagamento (ou recebimento): `data` obrigatoria e nao futura; `valor` = o principal, que abate a conta (sem
 * ele, o que falta: a baixa total de antes); `juros` (juros ou multa) e `desconto` opcionais. O valor pago de fato e principal + juros -
 * desconto. A soma do principal nao passa do valor da conta: conferido no proprio INSERT (dois pagamentos juntos, o segundo e recusado se
 * estourar). `updated_at` (opcional) e a versao que a tela abriu.
 */
async function darBaixa(db, t, id, corpo, usuario = {}) {
  const c = corpo || {};
  const data = c.data;
  const atual = await ler(db, t, id);
  conferirBaixa(t, atual); // antes da data: o segundo clique ouve o que importa
  if (data === null || data === undefined || data === '') throw recusa(M.DATA(t));
  if (!dataValida(data)) throw recusa(M.DATA_INVALIDA(t));
  if (data > diaLocal.hojeLocalISO()) throw recusa(M.DATA_FUTURA(t));
  const faltaCentavos = Math.round(Number(atual.falta) * 100);
  const principal = lerCentavos(c.valor, faltaCentavos, { negativo: M.PRINCIPAL(t), centavos: M.PRINCIPAL_CENTAVOS });
  if (principal <= 0) throw recusa(M.PRINCIPAL(t));
  const juros = lerCentavos(c.juros, 0, { negativo: M.JUROS, centavos: M.JUROS_CENTAVOS });
  const desconto = lerCentavos(c.desconto, 0, { negativo: M.DESCONTO, centavos: M.DESCONTO_CENTAVOS });
  if (desconto > principal + juros) throw recusa(M.DESCONTO_MAIOR);
  if (principal > faltaCentavos) throw recusa(M.PASSA(t, faltaCentavos / 100), 409);
  conferirVersao(c, atual);

  const a = 'a';
  const versao = c.updated_at !== undefined ? ' AND a.updated_at IS ?' : '';
  const r = await dbRun(db, `INSERT INTO ${pagamentos.TABELA}
      (conta_tipo, conta_id, data, principal_centavos, juros_centavos, desconto_centavos, usuario_id, usuario_nome)
    SELECT ?, a.id, ?, ?, ?, ?, ?, ? FROM ${t.tabela} a
    WHERE a.id = ? AND ${STATUS_OU_PENDENTE.replace('status', 'a.status')} NOT IN (?, 'cancelado')
      AND ${pagamentos.somaPrincipal(t, a)} + ? <= ${pagamentos.valorCentavos(a)}${versao}`,
  [t.tabela, data, principal, juros, desconto, usuario.id || null, usuario.nome || usuario.email || null, id, t.quitado, principal,
    ...(versao ? [c.updated_at || null] : [])]);
  if (!r.changes) {
    const agora = await ler(db, t, id); // 404 se foi excluida
    conferirBaixa(t, agora);
    if (versao && (c.updated_at || null) !== (agora.updated_at || null)) throw recusa(M.ALTERADA, 409);
    throw recusa(M.PASSA(t, Number(agora.falta)), 409);
  }
  await pagamentos.recalcular(db, t, id, AGORA);
  const lancado = (await pagamentos.listar(db, t, id)).find((p) => p.id === r.lastID);
  return { ...(await detalhe(db, t, id)), pagamento: lancado };
}

/**
 * Apaga UM pagamento da conta e refaz a situacao. `pagamentoId` vazio: o ultimo lancado. A conta antiga quitada (sem linha) volta a pendente.
 * Etapa 385 (RN-385.03): `ultimoVisto` (o Desfazer baixa da lista) = o ultimo pagamento que a lista conhecia (`null` = nenhum); `undefined` = sem
 * conferencia (o cliente antigo). Diferente do que esta gravado -> 409; a conferencia vale tambem no DELETE (nenhum mais novo).
 */
async function desfazerPagamento(db, t, id, pagamentoId, { ultimoVisto } = {}) {
  const antes = await detalhe(db, t, id);
  const confere = ultimoVisto !== undefined;
  const ultimoGravado = antes.pagamentos.length ? antes.pagamentos[antes.pagamentos.length - 1].id : null;
  if (confere && (ultimoVisto === null ? null : Number(ultimoVisto)) !== ultimoGravado) throw recusa(M.OUTRO_PAGAMENTO(t), 409);
  if (!antes.pagamentos.length) {
    if (pagamentoId) throw recusa(M.PAGAMENTO_NAO_ENCONTRADO(t), 404);
    if (statusDa(antes) !== t.quitado) throw recusa(M.SEM_BAIXA(t), 409);
    // a baixa de antes da Etapa 378: o desfazer de sempre, se ninguem lancou pagamento no meio
    const r = await dbRun(db, `UPDATE ${t.tabela} SET status = 'pendente', ${t.dataBaixa} = NULL, updated_at = ${AGORA}
      WHERE id = ? AND ${STATUS_OU_PENDENTE} = ? AND NOT ${pagamentos.temPagamento(t, t.tabela)}`, [id, t.quitado]);
    if (!r.changes) {
      await ler(db, t, id);
      throw recusa(M.SEM_BAIXA(t), 409);
    }
    return { antes, pagamento: { data: antes[t.dataBaixa], principal: Number(antes.valor), valor_pago: Number(antes.valor), juros: 0, desconto: 0 }, conta: await detalhe(db, t, id) };
  }
  const alvo = pagamentoId ? antes.pagamentos.find((p) => p.id === Number(pagamentoId)) : antes.pagamentos[antes.pagamentos.length - 1];
  if (!alvo) throw recusa(M.PAGAMENTO_NAO_ENCONTRADO(t), 404);
  const nenhumMaisNovo = confere ? ` AND NOT EXISTS (SELECT 1 FROM ${pagamentos.TABELA} n WHERE n.conta_tipo = ? AND n.conta_id = ? AND n.id > ?)` : '';
  const r = await dbRun(db, `DELETE FROM ${pagamentos.TABELA} WHERE id = ? AND conta_tipo = ? AND conta_id = ?${nenhumMaisNovo}`,
    [alvo.id, t.tabela, id, ...(confere ? [t.tabela, id, alvo.id] : [])]);
  if (!r.changes) {
    const aindaLa = confere && await dbGet(db, `SELECT id FROM ${pagamentos.TABELA} WHERE id = ?`, [alvo.id]);
    throw recusa(aindaLa ? M.OUTRO_PAGAMENTO(t) : M.PAGAMENTO_NAO_ENCONTRADO(t), 409); // outra aba desfez (ou lancou) antes
  }
  await pagamentos.recalcular(db, t, id, AGORA);
  return { antes, pagamento: alvo, conta: await detalhe(db, t, id) };
}

/** O "Desfazer baixa" da lista: o ultimo pagamento (com um so, e a baixa de antes) — desde a Etapa 385, o que a lista conhecia (`ultimoVisto`). */
const desfazerBaixa = (db, t, id, ultimoVisto) => desfazerPagamento(db, t, id, null, { ultimoVisto });

async function excluir(db, t, id) {
  const conta = await ler(db, t, id);
  if (temBaixa(t, conta)) throw recusa(fraseDaTrava(t, conta, M.BAIXADA_EXCLUIR, M.COM_PAGAMENTO_EXCLUIR), 409);
  const r = await dbRun(db, `DELETE FROM ${t.tabela} WHERE id = ? AND ${STATUS_OU_PENDENTE} <> ? AND NOT ${pagamentos.temPagamento(t, t.tabela)}`,
    [id, t.quitado]);
  if (!r.changes) {
    const agora = await ler(db, t, id);
    throw recusa(fraseDaTrava(t, agora, M.BAIXADA_EXCLUIR, M.COM_PAGAMENTO_EXCLUIR), 409);
  }
  return conta;
}

/**
 * As sugestoes do formulario: SO nomes (razao social dos cadastros ativos + os nomes ja usados nas contas) e as categorias ja usadas. O
 * Financeiro nao ganha acesso as listas de fornecedores e de clientes, que trazem contato, CNPJ e endereco (B1826).
 */
async function sugestoes(db, t) {
  const distintos = (linhas) => {
    const vistos = new Map();
    for (const { v } of linhas) {
      const texto = String(v || '').trim();
      const chave = texto.toLocaleLowerCase('pt-BR');
      if (texto && !vistos.has(chave)) vistos.set(chave, texto);
    }
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  };
  const [cadastrados, usados, categorias] = await Promise.all([
    dbAll(db, `SELECT razao_social AS v FROM ${t.cadastro} WHERE COALESCE(status, 'ativo') = 'ativo'`),
    dbAll(db, `SELECT DISTINCT ${t.pessoa} AS v FROM ${t.tabela}`),
    dbAll(db, `SELECT DISTINCT categoria AS v FROM ${t.tabela}`),
  ]);
  return { nomes: distintos([...cadastrados, ...usados]), categorias: distintos(categorias) };
}

module.exports = { TIPOS, M, detalhe, criar, editar, darBaixa, desfazerBaixa, desfazerPagamento, excluir, sugestoes, statusDa, soData };
