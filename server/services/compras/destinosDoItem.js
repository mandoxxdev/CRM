/**
 * Etapa 324 (item 17 da estimativa de 10/12/2026, 1a parte; B131) — UM ITEM DO PEDIDO DIVIDIDO ENTRE DESTINOS.
 *
 * Pedido do Compras (03/12): "Rateio de item por destino" — 100 kg a R$ 20,00/kg: OS 1897 40 kg (R$ 800), OS 1898 30 kg (R$ 600),
 * Estoque geral 30 kg (R$ 600). O fornecedor continua recebendo UM item so (o documento do pedido nao muda).
 *
 * Tabela filha `itens_pedido_compra_destinos` (DDL em `services/almoxarifado/schema.js`, junto de `itens_pedido_compra`):
 * `tipo` 'os' | 'setor' | 'estoque', `os_id` + `os_numero` (foto do numero no salvar), `setor` (o NOME do departamento, como a
 * requisicao grava `departamento`), `quantidade`, `ordem`. O CUSTO de cada parte (quantidade x preco unitario do item) NAO e gravado:
 * e calculado na leitura — trocar o preco do item nao deixa custo velho para tras.
 *
 * Regras (RN-324.01 a .06):
 *  - item SEM destinos (`destinos` ausente, `null` ou `[]`) = exatamente como antes (a OS do item da Etapa 312 e o destino unico);
 *  - COM destinos: soma das quantidades = quantidade do item; cada quantidade > 0; OS cadastrada e aberta (ou a OS do cabecalho, ou
 *    uma OS que ja estava num destino deste pedido — a mesma regua da OS do item, Etapa 312); departamento da lista de setores
 *    requisitantes (`setores_requisicao_almoxarifado`, a mesma do campo Departamento da requisicao) ou um que ja estava gravado neste
 *    pedido; estoque geral no maximo uma vez; o mesmo destino nao se repete; o item dividido nao leva a OS do item (`os_texto`).
 *  - Tudo conferido ANTES de qualquer escrita (o modulo nao tem transacao).
 *
 * NAO mexe no recebimento (item 18): ninguem do almoxarifado le esta tabela ainda — nem reserva, nem trava.
 */
const { dbRun, dbAll, dbGet } = require('../almoxarifado/db');
const { formatarQuantidade } = require('./pedidoDocumentoHtml');

const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });

const TIPOS_DESTINO = ['os', 'setor', 'estoque'];
const STATUS_OS_FECHADA = ['cancelado', 'cancelada', 'concluido', 'concluida', 'encerrada'];
const osFechada = (status) => STATUS_OS_FECHADA.includes(String(status || '').trim().toLowerCase());

const DESTINOS_INVALIDOS = 'Destinos do item inválidos.';
const TIPO_DESTINO_INVALIDO = 'Destino do item inválido: escolha OS, departamento ou estoque geral.';
const QTD_DESTINO_INVALIDA = 'A quantidade de cada destino deve ser maior que zero.';
const OS_DO_DESTINO_OBRIGATORIA = 'Escolha a OS do destino.';
const SETOR_DO_DESTINO_OBRIGATORIO = 'Escolha o departamento do destino.';
const ESTOQUE_REPETIDO = 'O estoque geral só pode aparecer uma vez nos destinos do item.';
const OS_DO_ITEM_COM_DESTINOS = 'Item dividido entre destinos não leva a OS do item: a OS vai em cada destino.';
const somaDosDestinosErrada = (item, soma, qtd) => `Os destinos do item ${item} somam ${formatarQuantidade(soma)} e o item tem `
  + `${formatarQuantidade(qtd)}: a soma dos destinos deve ser igual à quantidade do item.`;
const osDoDestinoRecusada = (rotulo) => `OS do destino não cadastrada ou encerrada: ${rotulo}. Escolha uma OS da lista.`;
const setorNaoCadastrado = (nome) => `Departamento não cadastrado: ${nome}. Escolha um da lista.`;
// Etapa 331 (RN-331.05): o departamento existe mas foi desativado em Compras -> Departamentos (o pedido NOVO, copiado ou do rascunho do
// navegador o mostra como "(gravado)"); dizer "nao cadastrado" enganava.
const setorDesativado = (nome) => `Departamento desativado: ${nome}. Escolha um da lista.`;
const destinoRepetido = (rotulo) => `Destino repetido no item: ${rotulo}. Junte as quantidades numa linha só.`;

/** Quantidades comparadas em 4 casas (a quantidade e REAL; 33,3333 + 33,3333 + 33,3334 = 100). */
const em4Casas = (n) => Math.round(Number(n) * 10000);
const custoDaParte = (quantidade, valorUnitario) => Math.round(Number(quantidade) * (Number(valorUnitario) || 0) * 100) / 100;

/** Normaliza a lista do payload (sem consultar o banco). `[]` = item sem divisao. Lanca 400 com a literal. */
function normalizarDestinos(bruto, item) {
  if (bruto === undefined || bruto === null) return [];
  if (!Array.isArray(bruto)) throw erro(DESTINOS_INVALIDOS);
  const destinos = bruto.map((d) => {
    if (!d || typeof d !== 'object') throw erro(DESTINOS_INVALIDOS);
    const tipo = String(d.tipo || '').trim().toLowerCase();
    if (!TIPOS_DESTINO.includes(tipo)) throw erro(TIPO_DESTINO_INVALIDO);
    const quantidade = typeof d.quantidade === 'string' && d.quantidade.trim() !== '' ? Number(d.quantidade) : d.quantidade;
    if (typeof quantidade !== 'number' || !Number.isFinite(quantidade) || quantidade <= 0) throw erro(QTD_DESTINO_INVALIDA);
    const saida = { tipo, os_id: null, os_numero: null, setor: null, quantidade };
    if (tipo === 'os') {
      const id = typeof d.os_id === 'string' && /^\d+$/.test(d.os_id.trim()) ? Number(d.os_id.trim()) : d.os_id;
      if (id === null || id === undefined || id === '') throw erro(OS_DO_DESTINO_OBRIGATORIA);
      if (!Number.isInteger(id) || id <= 0) throw erro(osDoDestinoRecusada(`#${String(id)}`));
      saida.os_id = id;
    } else if (tipo === 'setor') {
      const nome = d.setor == null ? '' : String(d.setor).trim();
      if (nome === '') throw erro(SETOR_DO_DESTINO_OBRIGATORIO);
      saida.setor = nome;
    }
    return saida;
  });
  if (destinos.length === 0) return [];
  if (destinos.filter((d) => d.tipo === 'estoque').length > 1) throw erro(ESTOQUE_REPETIDO);
  const soma = destinos.reduce((s, d) => s + em4Casas(d.quantidade), 0);
  if (soma !== em4Casas(item.quantidade)) {
    throw erro(somaDosDestinosErrada(item.codigo || item.descricao || `material ${item.material_id}`, soma / 10000, item.quantidade));
  }
  if (item.os_texto != null && String(item.os_texto).trim() !== '') throw erro(OS_DO_ITEM_COM_DESTINOS);
  return destinos;
}

/** O que ja estava gravado nos destinos deste pedido (so no `PUT`): OS e departamentos que passam mesmo fora da lista. */
async function gravadosDoPedido(db, pedidoId) {
  const linhas = await dbAll(db, `SELECT d.os_id, d.setor FROM itens_pedido_compra_destinos d
    JOIN itens_pedido_compra i ON i.id = d.item_id WHERE i.pedido_id = ?`, [pedidoId]);
  return {
    osIds: new Set(linhas.filter((l) => l.os_id != null).map((l) => Number(l.os_id))),
    setores: new Set(linhas.filter((l) => l.setor != null).map((l) => String(l.setor).trim())),
  };
}

/**
 * Confere e resolve os destinos de TODOS os itens, antes de qualquer escrita. Devolve uma lista paralela a `itensResolvidos`
 * (cada posicao: os destinos daquele item, `[]` sem divisao), com `os_numero` preenchido.
 */
async function resolverDestinos(db, itensPayload, itensResolvidos, { osIdDoCabecalho = null, pedidoId = null } = {}) {
  const porItem = itensResolvidos.map((item, i) => normalizarDestinos((itensPayload[i] || {}).destinos, item));
  const todos = porItem.flat();
  if (todos.length === 0) return porItem;
  const gravados = pedidoId == null ? { osIds: new Set(), setores: new Set() } : await gravadosDoPedido(db, pedidoId);
  const cabecalho = osIdDoCabecalho == null ? null : Number(osIdDoCabecalho);

  const osIds = [...new Set(todos.filter((d) => d.tipo === 'os').map((d) => d.os_id))];
  if (osIds.length) {
    let linhas;
    try {
      linhas = await dbAll(db, `SELECT id, numero_os, status FROM ordens_servico WHERE id IN (${osIds.map(() => '?').join(', ')})`, osIds);
    } catch (e) {
      if (!/no such table/i.test(String(e && e.message))) throw e;
      linhas = [];
    }
    const porId = new Map(linhas.map((l) => [Number(l.id), l]));
    for (const id of osIds) {
      const os = porId.get(id);
      const aceita = os && (!osFechada(os.status) || id === cabecalho || gravados.osIds.has(id));
      if (!aceita) throw erro(osDoDestinoRecusada(os && os.numero_os ? String(os.numero_os).trim() : `#${id}`));
    }
    for (const d of todos) {
      if (d.tipo !== 'os') continue;
      const os = porId.get(d.os_id);
      d.os_numero = os && os.numero_os ? String(os.numero_os).trim() : null;
    }
  }

  // O mesmo destino duas vezes no item: depois de achar o numero da OS (a literal cita "OS 1897", como a tela).
  for (const destinos of porItem) {
    const vistos = new Set();
    for (const d of destinos) {
      if (d.tipo === 'estoque') continue;
      const k = d.tipo === 'os' ? `os:${d.os_id}` : `setor:${d.setor.toLowerCase()}`;
      if (vistos.has(k)) throw erro(destinoRepetido(rotuloDoDestino(d)));
      vistos.add(k);
    }
  }

  const setores = [...new Set(todos.filter((d) => d.tipo === 'setor').map((d) => d.setor))];
  if (setores.length) {
    // A mesma lista do campo Departamento da requisicao. `ensureSetoresRequisicao` e idempotente (cria e semeia so se vazia).
    // eslint-disable-next-line global-require
    await require('../almoxarifado/sectorMaterialService').ensureSetoresRequisicao(db);
    const ativos = new Set((await dbAll(db, 'SELECT nome FROM setores_requisicao_almoxarifado WHERE ativo = 1'))
      .map((l) => String(l.nome).trim()));
    const recusado = setores.find((s) => !ativos.has(s) && !gravados.setores.has(s));
    if (recusado !== undefined) {
      const inativo = await dbGet(db, 'SELECT 1 AS x FROM setores_requisicao_almoxarifado WHERE nome = ? AND ativo = 0', [recusado]);
      throw erro(inativo ? setorDesativado(recusado) : setorNaoCadastrado(recusado));
    }
  }
  return porItem;
}

async function gravarDestinos(db, itemId, destinos) {
  for (let i = 0; i < destinos.length; i++) {
    const d = destinos[i];
    await dbRun(db, `INSERT INTO itens_pedido_compra_destinos (item_id, tipo, os_id, os_numero, setor, quantidade, ordem)
      VALUES (?,?,?,?,?,?,?)`, [itemId, d.tipo, d.os_id, d.os_numero, d.setor, d.quantidade, i + 1]);
  }
}

/** Os filhos ANTES das linhas (em producao a FK esta ligada). */
async function apagarDestinosDoPedido(db, pedidoId) {
  await dbRun(db, `DELETE FROM itens_pedido_compra_destinos
    WHERE item_id IN (SELECT id FROM itens_pedido_compra WHERE pedido_id = ?)`, [pedidoId]);
}

/** `Map(item_id -> [destinos])` dos itens de um pedido, na ordem gravada. */
async function lerDestinosDoPedido(db, pedidoId) {
  const linhas = await dbAll(db, `SELECT d.item_id, d.tipo, d.os_id, d.os_numero, d.setor, d.quantidade FROM itens_pedido_compra_destinos d
    JOIN itens_pedido_compra i ON i.id = d.item_id WHERE i.pedido_id = ? ORDER BY d.item_id, d.ordem, d.id`, [pedidoId]);
  const mapa = new Map();
  for (const l of linhas) {
    const k = Number(l.item_id);
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push({ tipo: l.tipo, os_id: l.os_id == null ? null : Number(l.os_id), os_numero: l.os_numero, setor: l.setor,
      quantidade: l.quantidade });
  }
  return mapa;
}

const rotuloDoDestino = (d) => {
  if (d.tipo === 'os') return `OS ${d.os_numero || `#${d.os_id}`}`;
  if (d.tipo === 'setor') return d.setor;
  return 'Estoque geral';
};

/** A frase do historico (Etapa 319): "OS 1897: 40; OS 1898: 30; Estoque geral: 30". `null` sem divisao. */
function textoDosDestinos(destinos) {
  if (!destinos || destinos.length === 0) return null;
  return destinos.map((d) => `${rotuloDoDestino(d)}: ${formatarQuantidade(d.quantidade)}`).join('; ');
}

module.exports = {
  TIPOS_DESTINO,
  DESTINOS_INVALIDOS,
  TIPO_DESTINO_INVALIDO,
  QTD_DESTINO_INVALIDA,
  OS_DO_DESTINO_OBRIGATORIA,
  SETOR_DO_DESTINO_OBRIGATORIO,
  ESTOQUE_REPETIDO,
  OS_DO_ITEM_COM_DESTINOS,
  somaDosDestinosErrada,
  osDoDestinoRecusada,
  setorNaoCadastrado,
  setorDesativado,
  destinoRepetido,
  custoDaParte,
  normalizarDestinos,
  resolverDestinos,
  gravarDestinos,
  apagarDestinosDoPedido,
  lerDestinosDoPedido,
  textoDosDestinos,
  rotuloDoDestino,
};
