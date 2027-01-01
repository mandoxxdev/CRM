/**
 * Requisições de material — atendimento parcial com validação de estoque
 */
const { rotuloDoStatus } = require('../rotuloDeStatus'); // Etapa 379 (RN-379.09): a situacao como a tela mostra
const { dbRun, dbGet, dbAll } = require('./db');
const { registrarAuditoria } = require('./audit');
const { disponivelSql } = require('./availabilitySql');
// Etapa 96 (C176, C178): a regra unica de quantidade (namespace — Fase 2, I3).
const Q = require('./quantidade');
// Etapa 300 (D (299) 3, B1704): a fracao com virgula no TEXTO da recusa (nunca em campo numerico).
const { numeroPtBr } = require('./quantidadeDoMovimento');
const { custoUnitarioSql } = require('./custoSql');
const valueApprovalService = require('./requisitionValueApprovalService');
const stockService = require('./stockService');
const lotService = require('./lotService');
// Sem ciclo: reservationService importa db/audit/stockService, nunca este arquivo.
const reservationService = require('./reservationService');
// Etapa 91 (T1): a trava por material (modulo sem nenhum require — sem ciclo).
const travaPorMaterial = require('./travaPorMaterial');
// Etapa 171 (T2, RN-171.12 b): a reserva da OS que a requisicao da OS converte na aprovacao (modulo sem ciclo).
const reservaDaOs = require('./reservaDaOs');
const reservaDoSetor = require('./reservaDoSetor'); // Etapa 333 (RN-333.01)
// Etapa 117 (C236, B759): a devolucao viva (a entrada nao estornada) — a mesma regua do estorno e da tela de Devolucoes.
const { DEVOLUCAO_VIVA_SQL, MOTIVO_DA_EXCLUSAO } = require('./devolucaoViva');
// Etapa 205 (B1368): o saldo de lote impedido (modulo so com quantidade e diaLocal — sem ciclo).
const { loteImpedidoSql, fraseLoteImpedido, predicadoLoteImpedidoSql } = require('./loteImpedido'); // Etapa 251: o lote da separacao impedido no teto
const { retidoPorLote, situacaoDosLotes } = require('./retidoDoLote'); // Etapa 217 (B1439) / 218 (B1444): o bloqueado do lote
// Etapa 93 (T0, B443): a trava POR REQUISICAO das portas do almoxarife (outra trava; ordem requisicao -> material).
const travaPorRequisicao = require('./travaPorRequisicao');
const { AsyncLocalStorage } = require('async_hooks'); // Etapa 395 (B1952): o memo das previas numa leitura
// Etapa 114 (C229): a requisicao com item pendente de material inativo (modulo sem require de servico — sem ciclo).
const materialInativo = require('./requisicaoMaterialInativo');
const { can } = require('./permissions'); // Etapa 64: posso_conferir na fila
// Etapa 188 (T1/T2): a sugestao de coleta da fila (pura; importa so quantidade/stockService/lotService — sem ciclo).
const sugestaoDeColeta = require('./sugestaoDeColeta');
const {
  PODE_SEPARAR, PODE_ENTREGAR, STATUS_PARCIALMENTE_RESERVADA, STATUS_TOTALMENTE_RESERVADA,
  calcularStatusPosAprovacao, validarTransicao,
  alcadaDeValorAindaVale, separacaoAReabrir, // Etapa 94 (T2)
  STATUS_COM_CAIXA, // Etapa 98 (T1): a regua da devolucao a prateleira
} = require('./requisitionStateMachine');

function num(v) {
  return Number(v) || 0;
}

function getEntregue(item) {
  return num(item.quantidade_entregue ?? item.quantidade_atendida);
}

function getSeparado(item) {
  return num(item.quantidade_separada);
}

function pendenteEntrega(item) {
  // Etapa 96: diferenca de colunas — arredondada (1 - 0,9 dava 0.09999999999999998).
  return Q.qtd(Math.max(0, num(item.quantidade_solicitada) - getEntregue(item)));
}

function pendenteSeparacao(item) {
  return Q.qtd(Math.max(0, num(item.quantidade_solicitada) - getSeparado(item))); // Etapa 96: idem
}

/**
 * Etapa 196 (RN-196.01/09/10): a PARTE da caixa do item que saiu da origem planejada — quem conta o comprometido do par conta
 * esta parte, nao a caixa inteira. Sem origem: 0. Origem com quantidade: a quantidade, limitada a caixa. Origem antiga sem
 * quantidade (NULL): a caixa inteira, como antes (RN-196.10, sem migracao).
 */
function parteDaOrigem(item) {
  if (!item || !item.origem_separacao_id) return 0;
  const caixa = Math.max(0, getSeparado(item) - getEntregue(item));
  const q = item.quantidade_origem_separacao;
  return Q.qtd(Math.max(0, Math.min(q === null || q === undefined ? caixa : num(q), caixa)));
}

/** Etapa 196: a mesma conta do `parteDaOrigem`, em SQL, sobre o alias do item (a caixa e a do getEntregue). */
function parteOrigemSql(a = 'ir') {
  const caixa = `(COALESCE(${a}.quantidade_separada, 0) - COALESCE(${a}.quantidade_entregue, ${a}.quantidade_atendida, 0))`;
  return `(CASE WHEN ${a}.origem_separacao_id IS NULL THEN 0
    ELSE MAX(MIN(COALESCE(${a}.quantidade_origem_separacao, ${caixa}), ${caixa}), 0) END)`;
}
const PARTE_ORIGEM_SQL = parteOrigemSql('ir');

/**
 * Etapa 284 (D (270) 1, B1669/B1670) — a tabela derivada que as guardas de "separado para outra requisicao" leem no lugar de
 * `itens_requisicao_almoxarifado`: as linhas dos itens (a origem, como sempre) e, junto, uma linha por OUTRA prateleira EFETIVA da caixa
 * (`partes_separacao_almoxarifado`, Etapa 270), com as colunas que `PARTE_ORIGEM_SQL` le — o endereco como origem, o lote como lote da
 * origem e a quantidade efetiva como caixa e como parte. A efetiva e a regua de `partesEfetivas` (B1644): o que sobra da caixa depois da
 * origem, na ordem do id (acumulado ate a linha, limitado, menos o acumulado ate a anterior). Id NEGATIVO: os mapas da entrega
 * (`guardaQueConta`) sao por item e nunca casam com uma parte — a parte de outra requisicao conta inteira. `semPartesDe` (inteiro) tira as
 * partes daquela requisicao (a propria nao se guarda contra si); `todas: false` = so os itens (como antes).
 */
function itensEPartesSql({ semPartesDe, todas = true } = {}) {
  if (!todas) return 'itens_requisicao_almoxarifado';
  const caixa = '(COALESCE(pi.quantidade_separada, 0) - COALESCE(pi.quantidade_entregue, pi.quantidade_atendida, 0))';
  const lim = `MAX(0, ${caixa} - ${parteOrigemSql('pi')})`;
  const cum = `(SELECT SUM(p2.quantidade) FROM partes_separacao_almoxarifado p2
    WHERE p2.item_requisicao_id = pp.item_requisicao_id AND p2.id <= pp.id)`;
  const sem = Number.isInteger(Number(semPartesDe)) && semPartesDe !== null && semPartesDe !== undefined
    ? `AND pi.requisicao_id <> ${Number(semPartesDe)}` : '';
  return `(SELECT id, requisicao_id, material_id, origem_separacao_id, lote_separacao_id, quantidade_separada, quantidade_entregue,
      quantidade_atendida, quantidade_origem_separacao FROM itens_requisicao_almoxarifado
    UNION ALL
    SELECT -e.id, e.requisicao_id, e.material_id, e.localizacao_id, e.lote_id, e.q, 0, 0, e.q FROM (
      SELECT pp.id, pi.requisicao_id, pi.material_id, pp.localizacao_id, pp.lote_id,
        ROUND(MAX(0, MIN(${cum}, ${lim}) - MIN(${cum} - pp.quantidade, ${lim})), 6) AS q
      FROM partes_separacao_almoxarifado pp JOIN itens_requisicao_almoxarifado pi ON pi.id = pp.item_requisicao_id
      WHERE pp.quantidade > 0 ${sem}) e
    WHERE e.q > ${Q.QTD_FOLGA})`;
}

/**
 * Etapa 270 (B1644, RN-270.03): as OUTRAS partes da caixa do item (a tabela `partes_separacao_almoxarifado`), limitadas ao que sobra da
 * caixa depois da parte da origem, na ordem em que foram separadas (a primeira primeiro). Quem tira da caixa sem dizer de onde tira primeiro
 * o que nao tem prateleira, depois as outras partes da ultima para a primeira, por ultimo a origem (a RN-196.08 estendida). Pura.
 * -> [{ ...linha, quantidade }] sem as zeradas.
 */
function partesEfetivas(item, linhas) {
  const caixa = Math.max(0, getSeparado(item) - getEntregue(item));
  let sobra = Q.qtd(Math.max(0, caixa - parteDaOrigem(item)));
  const out = [];
  for (const l of [...(linhas || [])].sort((a, b) => Number(a.id) - Number(b.id))) {
    const q = Q.qtd(Math.max(0, Math.min(num(l.quantidade), sobra)));
    if (q <= Q.QTD_FOLGA) continue;
    out.push({ ...l, quantidade: q });
    sobra = Q.qtd(sobra - q);
  }
  return out;
}

/** Etapa 270: a entrada da entrega sem "Sai de" (sem endereco, sem lote, sem leitura) — a mesma conta do `semEscolha` da conferencia. */
function semEscolhaNaEntrega(entrada) {
  if (!entrada) return false;
  const lido = entrada.codigo_lido_origem;
  return !entrada.localizacao_origem_id && !entrada.lote_id && (lido === undefined || lido === null || lido === '');
}

/**
 * Etapa 270 (RN-270.12, B1645): quanto a entrega pode tirar de uma outra prateleira da caixa (endereco + lote exatos) sem levar o que outra
 * caixa guarda ali — a mesma regua do automatico: o saldo do par menos a parte guardada das caixas vivas no par (`guardaQueConta`, com o que
 * esta entrega ja tirou/deixa); com lote, tambem limitado ao livre do lote no automatico (`lotesParaOAutomatico`: elegivel, sem a inspecao e
 * o retido). Endereco bloqueado ou inativo: 0 (o motor recusaria a origem estrita). So le; dentro das duas travas da entrega.
 */
async function livreDaParteNaEntrega(db, materialId, locId, loteId, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId) {
  const c = await livreDaParteComponentes(db, materialId, locId, loteId, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId);
  if (c === null) return 0;
  return Q.qtd(Math.max(0, c.lote === null ? c.linha : Math.min(c.linha, c.lote)));
}

/**
 * Etapa 288 (C568, B1683) — as duas componentes de `livreDaParteNaEntrega`, sem o `min` (extraida sem mudar a conta): `linha` = o saldo do par
 * (endereco + lote exatos) menos as guardas de outras caixas no par; `lote` = o livre do lote no automatico (`lotesParaOAutomatico`, todos), ou
 * 0 se o lote nao esta la, ou null sem lote. null = endereco bloqueado, inativo ou inexistente (a parte nao sai). A simulacao da '2p'
 * (`simularOutrasPrateleiras`) le uma vez e desconta de cada componente o que as baixas anteriores tiram. So le.
 */
async function livreDaParteComponentes(db, materialId, locId, loteId, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId) {
  const lc = await dbGet(db, 'SELECT COALESCE(bloqueada, 0) b, COALESCE(ativo, 1) a FROM localizacoes_almoxarifado WHERE id = ?', [locId]);
  if (!lc || Number(lc.b) || !Number(lc.a)) return null;
  const linha = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND localizacao_id = ? AND lote_id IS ?`, [materialId, locId, loteId]);
  const viva = caixaVivaSql('r');
  const guardas = await dbAll(db, `SELECT ir.id, ${PARTE_ORIGEM_SQL} as q
    FROM ${itensEPartesSql({ semPartesDe: requisicaoId, todas: requisicaoId != null })} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id = ? AND ir.lote_separacao_id IS ? AND ${viva.sql}`,
  [materialId, locId, loteId, ...viva.params]);
  let livre = Number(linha.q) || 0;
  for (const g of guardas) livre -= guardaQueConta(g, saiuDaOrigemPorItem, parteQueFicaPorItem);
  let doLote = null;
  if (loteId != null) {
    const l = (await lotesParaOAutomatico(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, { todos: true, requisicaoId }))
      .find((x) => Number(x.lote_id) === Number(loteId));
    doLote = l ? (Number(l.saldo) || 0) : 0;
  }
  return { linha: livre, lote: doLote };
}

/**
 * Etapa 288 (C568, B1683) — a sub-passada '2p' da entrega SIMULADA, para as conferencias antes da primeira baixa (o lote so em prateleira
 * bloqueada, Etapa 283; a padrao bloqueada, 277/278) e o teto do detalhe. `planosDoMat` na ordem do laco: `{ autos: [pedacos automaticos
 * (quantidades)], partes: [{ localizacao_id, lote_id, restante }] }`. Cada pedaco tira de cada parte, na ordem, `min(pedaco, restante, livre)`,
 * como o laco; o livre e o de `livreDaParteComponentes` lido UMA vez (com o `saiu`/`fica` da conferencia — as guardas nao mudam durante o
 * laco: `fica` e fixo) menos o que as baixas anteriores tiram do par (`tiradoPar`, chave `loc|lote`) e do lote (`tiradoLote`). Os dois mapas
 * entram com as passadas 0/1 e saem com a '2p' somada. -> { restos: [[o que sobra de cada pedaco]], doisPLote: Map(lote -> o que a '2p'
 * tira), doisPLoc: Map(endereco -> o que a '2p' tira sem lote), doisPPar: Map("lote|endereco" -> o que a '2p' tira do par com lote, na chave
 * de `lotesParaOAutomatico` — Etapa 390), total }. So le.
 */
async function simularOutrasPrateleiras(db, materialId, planosDoMat, { saiu, fica, requisicaoId, tiradoPar, tiradoLote }) {
  const lidas = new Map();
  const doisPLote = new Map();
  const doisPLoc = new Map();
  const doisPPar = new Map(); // Etapa 390 (B1935): por (lote, endereco), para a fila seguida da B1812
  let total = 0;
  const soma = (m, k, q) => m.set(k, Q.qtd((m.get(k) || 0) + q));
  const restos = [];
  for (const plano of planosDoMat) {
    const r = [];
    for (const auto of plano.autos) {
      let resta = Q.qtd(auto);
      for (const p of plano.partes) {
        if (resta <= Q.QTD_FOLGA) break;
        if (p.restante <= Q.QTD_FOLGA) continue;
        const lote = p.lote_id != null ? Number(p.lote_id) : null;
        const par = `${Number(p.localizacao_id)}|${lote}`;
        if (!lidas.has(par)) {
          // eslint-disable-next-line no-await-in-loop
          lidas.set(par, await livreDaParteComponentes(db, materialId, Number(p.localizacao_id), lote, saiu, fica, requisicaoId));
        }
        const c = lidas.get(par);
        let livre = 0;
        if (c !== null) {
          livre = c.linha - (tiradoPar.get(par) || 0);
          if (c.lote !== null) livre = Math.min(livre, c.lote - (tiradoLote.get(lote) || 0));
        }
        const t = Q.qtd(Math.min(resta, p.restante, Math.max(0, livre)));
        if (t <= Q.QTD_FOLGA) continue;
        soma(tiradoPar, par, t);
        if (lote !== null) {
          soma(tiradoLote, lote, t); soma(doisPLote, lote, t); soma(doisPPar, `${lote}|${Number(p.localizacao_id)}`, t);
        } else soma(doisPLoc, Number(p.localizacao_id), t);
        p.restante = Q.qtd(p.restante - t);
        resta = Q.qtd(resta - t);
        total = Q.qtd(total + t);
      }
      r.push(resta);
    }
    restos.push(r);
  }
  return { restos, doisPLote, doisPLoc, doisPPar, total };
}

/** Etapa 270: as linhas das outras partes dos itens, com os codigos -> Map(item_id -> linhas, na ordem do id). */
async function lerPartesDaSeparacao(db, itemIds) {
  const ids = [...new Set((itemIds || []).map(Number).filter((x) => Number.isInteger(x) && x > 0))];
  const mapa = new Map();
  if (!ids.length) return mapa;
  const rows = await dbAll(db, `SELECT p.id, p.item_requisicao_id, p.localizacao_id, p.lote_id, p.quantidade,
      lc.codigo as localizacao_codigo, lt.codigo as lote_codigo
    FROM partes_separacao_almoxarifado p
    LEFT JOIN localizacoes_almoxarifado lc ON lc.id = p.localizacao_id
    LEFT JOIN lotes_almoxarifado lt ON lt.id = p.lote_id
    WHERE p.item_requisicao_id IN (${ids.map(() => '?').join(',')}) ORDER BY p.id`, ids);
  for (const r of rows) {
    const k = Number(r.item_requisicao_id);
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(r);
  }
  return mapa;
}

/**
 * Etapa 270 (RN-270.01/02, B1644): grava as outras partes de UM item numa rodada de separacao. As linhas de antes valem pelo limitado na
 * caixa de antes (`itemRetrato`, antes da rodada); a de quantidade 0 sai. Cada nova soma na linha viva do mesmo par exato (endereco + lote),
 * senao vira linha nova (no fim da ordem). Dentro das duas travas da separacao.
 */
async function gravarPartesNaSeparacao(db, requisicaoId, itemRetrato, linhas, novas) {
  const ef = new Map(partesEfetivas(itemRetrato, linhas).map((p) => [Number(p.id), p.quantidade]));
  const atual = linhas.map((l) => {
    const q = ef.get(Number(l.id)) || 0;
    return { id: Number(l.id), localizacao_id: Number(l.localizacao_id), lote_id: l.lote_id != null ? Number(l.lote_id) : null,
      quantidade: q, mudou: Math.abs(q - num(l.quantidade)) > Q.QTD_FOLGA };
  });
  for (const n of novas) {
    const lote = n.loteId != null ? Number(n.loteId) : null;
    const x = atual.find((a) => a.localizacao_id === Number(n.origemId) && a.lote_id === lote && a.quantidade > Q.QTD_FOLGA);
    if (x) { x.quantidade = Q.qtd(x.quantidade + n.qty); x.mudou = true; } else {
      atual.push({ id: null, localizacao_id: Number(n.origemId), lote_id: lote, quantidade: Q.qtd(n.qty), mudou: true });
    }
  }
  for (const a of atual) {
    if (!a.mudou) continue;
    if (a.id == null) {
      // eslint-disable-next-line no-await-in-loop
      await dbRun(db, `INSERT INTO partes_separacao_almoxarifado (item_requisicao_id, requisicao_id, material_id, localizacao_id, lote_id, quantidade)
        VALUES (?, ?, ?, ?, ?, ?)`, [itemRetrato.id, requisicaoId, itemRetrato.material_id, a.localizacao_id, a.lote_id, a.quantidade]);
    } else if (a.quantidade <= Q.QTD_FOLGA) {
      // eslint-disable-next-line no-await-in-loop
      await dbRun(db, 'DELETE FROM partes_separacao_almoxarifado WHERE id = ?', [a.id]);
    } else {
      // eslint-disable-next-line no-await-in-loop
      await dbRun(db, `UPDATE partes_separacao_almoxarifado SET quantidade = ?, updated_at = datetime('now') WHERE id = ?`, [a.quantidade, a.id]);
    }
  }
}

/**
 * Etapa 270 (B1644; Fase 2 L1): regrava as outras partes de UM item pelo valor limitado na caixa de AGORA (relida). Quem encolhe a caixa
 * (a entrega, a devolucao a prateleira) chama depois de gravar: sem isto o numero gravado acima da caixa "ressuscitava" quando uma rodada
 * automatica fazia a caixa crescer de novo (a parte valia outra vez sem a peca ter vindo de la). Dentro das travas de quem chama.
 */
async function regravarPartesLimitadas(db, itemId) {
  const linhas = (await lerPartesDaSeparacao(db, [itemId])).get(Number(itemId)) || [];
  if (!linhas.length) return;
  const item = await dbGet(db, `SELECT id, quantidade_separada, quantidade_entregue, quantidade_atendida, origem_separacao_id,
      quantidade_origem_separacao FROM itens_requisicao_almoxarifado WHERE id = ?`, [itemId]);
  if (!item) return;
  const ef = new Map(partesEfetivas(item, linhas).map((p) => [Number(p.id), p.quantidade]));
  for (const l of linhas) {
    const q = ef.get(Number(l.id)) || 0;
    if (Math.abs(q - num(l.quantidade)) <= Q.QTD_FOLGA) continue;
    // eslint-disable-next-line no-await-in-loop
    await (q <= Q.QTD_FOLGA
      ? dbRun(db, 'DELETE FROM partes_separacao_almoxarifado WHERE id = ?', [l.id])
      : dbRun(db, `UPDATE partes_separacao_almoxarifado SET quantidade = ?, updated_at = datetime('now') WHERE id = ?`, [q, l.id]));
  }
}

/** Etapa 270 (RN-270.04): `partes_separacao` em cada item do detalhe (so as outras partes, limitadas; `[]` sem nenhuma). Aditivo. */
/** Etapa 377 (RN-377.08): [{ codigo, lote_codigo, quantidade }] da caixa do item anotado — origem, depois as outras partes; o mesmo par somado. */
function separadoDe(item) {
  const out = [];
  const somar = (codigo, lote, q) => {
    if (!(q > Q.QTD_FOLGA)) return;
    const x = out.find((o) => o.codigo === codigo && o.lote_codigo === lote);
    if (x) x.quantidade = Q.qtd(x.quantidade + q); else out.push({ codigo, lote_codigo: lote, quantidade: Q.qtd(q) });
  };
  if (item.origem_separacao_codigo) somar(item.origem_separacao_codigo, item.lote_separacao_codigo || null, parteDaOrigem(item));
  for (const p of item.partes_separacao || []) somar(p.localizacao_codigo || '—', p.lote_codigo || null, num(p.quantidade));
  return out;
}

async function anotarPartesDaSeparacao(db, itens) {
  const mapa = await lerPartesDaSeparacao(db, (itens || []).map((i) => i.id));
  for (const i of itens || []) {
    i.partes_separacao = partesEfetivas(i, mapa.get(Number(i.id)) || []).map((p) => ({
      localizacao_id: Number(p.localizacao_id), localizacao_codigo: p.localizacao_codigo || null,
      lote_id: p.lote_id != null ? Number(p.lote_id) : null, lote_codigo: p.lote_codigo || null, quantidade: p.quantidade,
    }));
  }
  return itens;
}

/**
 * Etapa 198 (RN-198.04, B1331): a regua UNICA de "caixa viva" — requisicao ativa (a exclusao zera `ativo`, C467) e num status que
 * ainda tem caixa (`STATUS_COM_CAIXA`; o cancelamento grava CANCELADO sem zerar `ativo`, e a caixa legada de uma cancelada voltou a
 * prateleira sem movimento). Usada pela Fila/sugestao, pelo automatico da entrega e pela separacao (aceitacao e divergencia). Antes a
 * separacao filtrava so `ativo` e contava caixa de cancelada — a aceitacao nova recusaria separar por causa de uma caixa morta.
 */
function caixaVivaSql(alias = 'r') {
  return {
    sql: `COALESCE(${alias}.ativo, 1) = 1 AND ${alias}.status IN (${STATUS_COM_CAIXA.map(() => '?').join(',')})`,
    params: [...STATUS_COM_CAIXA],
  };
}

/**
 * Etapa 198 (RN-198.01/03/08): a PARTE guardada (`PARTE_ORIGEM_SQL`, nao a caixa) das OUTRAS requisicoes com caixa viva no par
 * (material, endereco, lote). `numeros` = as requisicoes com parte > folga, na ordem do id (GROUP_CONCAT nao garante ordem). Lida
 * dentro da secao da separacao (trava por requisicao e por material): nenhuma porta nova.
 */
async function parteGuardadaDeOutras(db, materialId, origemId, loteId, requisicaoId) {
  const viva = caixaVivaSql('r');
  const rows = await dbAll(db, `SELECT r.id, r.numero, SUM(${PARTE_ORIGEM_SQL}) as q
    FROM ${itensEPartesSql()} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id = ? AND ir.lote_separacao_id IS ?
      AND ir.requisicao_id <> ? AND ${viva.sql}
    GROUP BY r.id, r.numero HAVING SUM(${PARTE_ORIGEM_SQL}) > ?`,
  [materialId, origemId, loteId, requisicaoId, ...viva.params, Q.QTD_FOLGA]);
  rows.sort((a, b) => Number(a.id) - Number(b.id));
  return { q: Q.qtd(rows.reduce((acc, x) => acc + (Number(x.q) || 0), 0)), numeros: rows.map((x) => x.numero) };
}

/**
 * Etapa 201 (T1, RN-201.01/03, B1344): a mesma regua de `parteGuardadaDeOutras` (as mesmas pecas: `PARTE_ORIGEM_SQL`,
 * `caixaVivaSql`, a folga por requisicao) para TODOS os pares do material numa consulta so — o "Sai de" das janelas de separacao e de
 * entrega (`GET /estoque/:id/saldos`) mostra a sobra de cada linha. Chave `${origemId}|${loteId ?? ''}` (lote NULL casa com NULL).
 * `requisicaoId` null = conta todas. A C1/E1 continuam lendo `parteGuardadaDeOutras` (bit a bit); a equivalencia das duas e testada
 * (saldosSobraDeOutras.api.test.js). Leitura de momento, sem trava (como a sugestao-coleta): quem decide e a C1/E1 na gravacao.
 */
async function parteGuardadaDeOutrasPorPar(db, materialId, requisicaoId = null) {
  const viva = caixaVivaSql('r');
  const rid = requisicaoId === null || requisicaoId === undefined ? null : Number(requisicaoId);
  const rows = await dbAll(db, `SELECT origem_id, lote_id, SUM(q) as q FROM (
      SELECT ir.origem_separacao_id as origem_id, ir.lote_separacao_id as lote_id, r.id as rid, SUM(${PARTE_ORIGEM_SQL}) as q
      FROM ${itensEPartesSql()} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
      WHERE ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL
        AND (? IS NULL OR ir.requisicao_id <> ?) AND ${viva.sql}
      GROUP BY ir.origem_separacao_id, ir.lote_separacao_id, r.id HAVING SUM(${PARTE_ORIGEM_SQL}) > ?
    ) GROUP BY origem_id, lote_id`,
  [materialId, rid, rid, ...viva.params, Q.QTD_FOLGA]);
  const porPar = new Map();
  for (const x of rows) porPar.set(`${Number(x.origem_id)}|${x.lote_id === null ? '' : Number(x.lote_id)}`, Q.qtd(Number(x.q) || 0));
  return porPar;
}

/**
 * Etapa 200 (T1): o memo por chamada de `parteGuardadaDeOutras` (extraido da separacao, Etapa 198) — a separacao e a entrega leem
 * uma vez por par (material, endereco, lote), dentro da propria secao.
 */
function memoParteGuardadaDeOutras(db, requisicaoId) {
  const porPar = new Map();
  return async (materialId, origemId, loteId) => {
    const k = `${materialId}|${origemId}|${loteId}`;
    if (!porPar.has(k)) porPar.set(k, await parteGuardadaDeOutras(db, materialId, origemId, loteId, requisicaoId));
    return porPar.get(k);
  };
}

/**
 * Etapa 198 (C1) + Etapa 200 (E1, B1339): a frase unica do "separado dali para outras requisicoes". `gesto` 'separacao' (C1, letra
 * por letra a da 198) ou 'entrega' (E1: "desta entrega", "para esta entrega" e o conselho do automatico). `saldo` = fisico do par
 * menos o ja pedido nesta chamada.
 */
function mensagemSeparadoDeOutras({ gesto = 'separacao', cod, saldo, jaPedido, outrasQ, numeros = [], qty, irmaosQ = 0, irmaosN = 0 }) {
  const r6 = numeroPtBr; // Etapa 302 (RN-302.01): a virgula
  const entrega = gesto === 'entrega';
  const plural = numeros.length > 1;
  const contando = jaPedido > 1e-9 ? ` (já contando ${r6(jaPedido)} ${entrega ? 'desta entrega' : 'desta requisição'})` : '';
  // Etapa 208 (B1409): a E1 estendida — a guarda dos irmaos desta requisicao (`irmaosQ`, so a entrega passa) como segunda parcela. Sem
  // irmaos, o texto entre "mas " e "; sobra" e o de antes, byte a byte (a C1 nunca passa irmaos).
  const out = outrasQ > 1e-9;
  const irm = irmaosQ > 1e-9;
  const fraseOutras = `${r6(outrasQ)} ${plural ? 'já estão separados dali para outras requisições' : 'já está separado dali para outra requisição'} `
    + `(${numeros.join(', ')})`;
  const fraseIrmaos = out
    ? `${r6(irmaosQ)} para ${irmaosN > 1 ? 'outras peças' : 'outra peça'} desta requisição`
    : `${r6(irmaosQ)} ${irmaosN > 1 ? 'já estão separados dali para outras peças desta requisição' : 'já está separado dali para outra peça desta requisição'}`;
  return `em ${cod} há ${r6(saldo)}${contando} ${entrega ? 'para esta entrega' : 'para esta separação'}, mas `
    + `${[(out || !irm) && fraseOutras, irm && fraseIrmaos].filter(Boolean).join(' e ')}; `
    + `sobra ${r6(Math.max(0, saldo - outrasQ - (irm ? irmaosQ : 0)))}, que não cobre a quantidade (${numeroPtBr(qty)}). `
    + (entrega ? 'Escolha outro endereço ou deixe "Qualquer endereço (automático)"'
      : 'Escolha outro endereço ou reabra a janela para ver a sugestão atual');
}

/**
 * `estoque` aqui é o saldo DISPONÍVEL (quantidade_atual − reservada − bloqueada −
 * em_inspecao), não mais o físico (Etapa 3, Task 3 — fecha o bypass de
 * entregarRequisicao/excluirRequisicao que baixava/estornava direto no físico sem passar
 * pelo motor). Os chamadores (separarRequisicao/entregarRequisicao/normalizarItem) já
 * calculam e passam o disponível.
 */
function maxSeparar(item, estoque) {
  return Math.min(pendenteSeparacao(item), num(estoque));
}

function maxEntregar(item, estoque, teto) {
  const pendente = pendenteEntrega(item);
  if (pendente <= 0) return 0;
  // Etapa 96 (C178, Fase 2 I5): a caixa e o resultado arredondados — separado 0,3 e entregue 0,1 davam
  // 0.19999999999999998 e a entrega de 0,2 era recusada (e a fila e o detalhe mostravam o numero cru).
  const separadoDisponivel = Q.qtd(Math.max(0, getSeparado(item) - getEntregue(item)));
  // Segunda rodada após entrega parcial: separado já foi consumido, mas pendente permanece
  if (getEntregue(item) > 0 && separadoDisponivel < pendente) {
    // Etapa 95 (T0b, B477): a parte ALEM da propria caixa e limitada ao teto do item (tetoSeparacao) — o
    // `disponivel + reserva` conta a caixa sem reserva de OUTRA requisicao como livre, e a segunda rodada levava o
    // fisico dela (P3: a dona da caixa ficava presa com o separado na mao, "Maximo: 0"). A entrega da propria caixa
    // continua pelo `estoque`. Sem `teto` (chamador que nao o calcula), a conta de antes.
    const alemDaCaixa = (teto === undefined || teto === null) ? Infinity : separadoDisponivel + num(teto);
    return Q.qtd(Math.min(pendente, num(estoque), alemDaCaixa));
  }
  return Q.qtd(Math.min(pendente, separadoDisponivel, num(estoque)));
}

/**
 * Etapa 98 (T3, B509 — o C190) — o que o MOTOR deixa a entrega tirar, para a previa, a fila e o detalhe dizerem a
 * mesma coisa que ele. O claim do consumo de reserva (stockService, `disponivel + q >= q`) exige o disponivel do
 * material >= 0: com ele negativo (bloqueio sobre o reservado ja separado, ou a reserva de outra requisicao ocupando
 * o fisico) NADA sai pela entrega — nem o consumo da reserva, nem o excedente. Antes a previa somava a reserva do item
 * ao disponivel negativo e anunciava "Maximo: 3" para uma entrega que o motor recusava inteira.
 * `disponivelDoMaterial` e o disponivel do motor SEM a reserva do item; `permiteNegativo` a regra do motor (flag do
 * material ou a global). Pura.
 */
function entregavelPeloMotor(disponivelDoMaterial, reservaDoItem, permiteNegativo) {
  const disp = num(disponivelDoMaterial);
  const r = num(reservaDoItem);
  if (permiteNegativo) return disp + r;
  return disp < -Q.QTD_FOLGA ? 0 : disp + r;
}

/**
 * Etapa 98 (T3): a regra do motor para o disponivel negativo, em SQL — a flag do material OU a configuracao global
 * (stockService: `material.permite_saldo_negativo || getConfig('permite_saldo_negativo_global') === '1'`). As consultas
 * da fila, do detalhe e da leitura fresca da entrega a trazem para `entregavelPeloMotor`.
 */
function permiteNegativoSql(alias) {
  return `(COALESCE(${alias}.permite_saldo_negativo, 0) = 1 OR EXISTS (SELECT 1 FROM configuracoes_almoxarifado cfg_neg
    WHERE cfg_neg.chave = 'permite_saldo_negativo_global' AND cfg_neg.valor = '1'))`;
}

/**
 * Etapa 98 (T3, E190): a recusa da entrega quando o disponivel do material esta negativo nomeia as retencoes e a
 * saida medida (s4e da Fase 0): quando a reserva do item cobre o deficit, liberar da reserva desta requisicao o que esta
 * retido, ou desbloquear; senao (sem reserva no item — Fase 2, B-2 — ou com reserva que nao cobre), liberar OUTRA
 * reserva deste material, ou desbloquear.
 * Fase 5 (revisor 1): "cobre" e reserva do item + disponivel do material > folga. Liberar x da propria reserva soma x ao
 * disponivel e tira x da reserva — o entregavel (disp + r, com disp >= 0) nao muda; so destrava quando sobra reserva
 * depois de zerar o deficit (e98rv1-a S2: reserva 1, disponivel -1 — R1 liberava a propria, continuava presa e perdia a
 * prioridade). "Outra reserva" e nao "(de outra requisição)": a reserva que ocupa o fisico pode ser MANUAL (e98rv1-b B1).
 * Sem retencao > 0 (reserva maior que o fisico, legado) a parte e "reservado alem do fisico". Le a linha de
 * `saldoDisponivelParaItem`; fora do caso (disponivel nao negativo, ou o motor permite) devolve '' — a recusa fica
 * byte a byte a de antes.
 */
function sufixoDisponivelNegativo(nomeMaterial, unidade, saldo) {
  if (saldo.permite_negativo || !(num(saldo.disponivel_material) < -Q.QTD_FOLGA)) return '';
  const qu = (q) => [numeroPtBr(Q.qtd(q)), unidade].filter((x) => x !== undefined && x !== null && x !== '').join(' ');
  const partes = [[saldo.bloqueada, 'bloqueados'], [saldo.em_inspecao, 'em inspeção'], [saldo.em_terceiros, 'em terceiros']]
    .filter(([q]) => num(q) > Q.QTD_FOLGA).map(([q, rotulo]) => `${qu(num(q))} ${rotulo}`);
  const destaRequisicao = num(saldo.reservado_para_item) + num(saldo.disponivel_material) > Q.QTD_FOLGA; // Fase 5
  const inicio = ` — o disponível de ${nomeMaterial} está negativo`;
  if (!partes.length) {
    return `${inicio} (reservado além do físico): nada dele sai pela entrega até `
      + (destaRequisicao ? 'liberar da reserva desta requisição o que passa do físico' : 'liberar outra reserva deste material');
  }
  return `${inicio} (${partes.join(', ')}): nada dele sai pela entrega até `
    + (destaRequisicao ? 'liberar da reserva desta requisição o que está retido, ou desbloquear'
      : 'liberar outra reserva deste material ou desbloquear');
}

/**
 * Etapa 269 (B1639, RN-269.01..05; Fase 2 achados 3 e 5) — a recusa da E1 da entrega diz quando o que falta esta EM INSPECAO. So quando a
 * inspecao e o que limita: `maxSemInspecao` (o maximo com a inspecao somada ao disponivel) passa de `max` — com o limite no pendente ou na
 * caixa, decidir a inspecao nao muda nada e o sufixo nao sai. Com o disponivel negativo o E190 (`sufixoDisponivelNegativo`) ja nomeia a
 * inspecao e vence. `lotes` = [{ codigo, q }] da inspecao com lote, na ordem do codigo; o resto do material (`em_inspecao` − Σ) e "sem
 * lote". Um lote com tudo: "(lote L1)"; mais de uma parte: "(lotes L1 2, L2 1)" / "(lote L1 2, sem lote 1)"; nenhum lote: sem parentese.
 * Fora do caso devolve '' (a recusa byte a byte a de antes). Pura.
 */
function sufixoInspecaoNaEntrega(unidade, saldo, max, maxSemInspecao, lotes) {
  if (!saldo.permite_negativo && num(saldo.disponivel_material) < -Q.QTD_FOLGA) return '';
  const insp = Q.qtd(num(saldo.em_inspecao));
  if (!(insp > Q.QTD_FOLGA) || !(num(maxSemInspecao) > num(max) + Q.QTD_FOLGA)) return '';
  const qu = (q) => [numeroPtBr(Q.qtd(q)), unidade].filter((x) => x !== undefined && x !== null && x !== '').join(' ');
  const comLote = (lotes || []).filter((l) => num(l.q) > Q.QTD_FOLGA);
  const semLote = Q.qtd(insp - comLote.reduce((s, l) => s + num(l.q), 0));
  let onde = '';
  // Fase 5 (achado 2): os itens do recebimento podem somar mais que o material (o registro antigo da B1640) — a lista ja nao diz onde
  // esta o que segura; sem parentese.
  if (semLote < -Q.QTD_FOLGA) onde = '';
  else if (comLote.length === 1 && !(semLote > Q.QTD_FOLGA)) onde = ` (lote ${comLote[0].codigo})`;
  else if (comLote.length) {
    onde = ` (${comLote.length > 1 ? 'lotes' : 'lote'} ${comLote.map((l) => `${l.codigo} ${numeroPtBr(Q.qtd(num(l.q)))}`).join(', ')}`
      + `${semLote > Q.QTD_FOLGA ? `, sem lote ${numeroPtBr(semLote)}` : ''})`;
  }
  return ` — ${qu(insp)} em inspeção${onde} só saem depois de decidida a inspeção`;
}

/**
 * Etapa 269 (B1639): o sufixo da inspecao para a recusa da E1 — o maximo com a inspecao somada (a mesma `maxEntregar`/`tetoDaLeitura`,
 * o disponivel + a inspecao) e os lotes da inspecao (o item do recebimento, a regua de `lotesParaOAutomatico`). So le; dentro das travas.
 */
async function sufixoInspecaoDaRecusa(db, item, saldo, disponivel, max) {
  const insp = num(saldo.em_inspecao);
  if (!(insp > Q.QTD_FOLGA)) return '';
  const maxSem = maxEntregar(item, num(disponivel) + insp, tetoDaLeitura(item, { ...saldo, disponivel: num(saldo.disponivel) + insp }));
  const lotes = await dbAll(db, `SELECT l.codigo, COALESCE(SUM(ri.quantidade_em_inspecao), 0) as q
    FROM recebimentos_material_itens_almoxarifado ri JOIN lotes_almoxarifado l ON l.id = ri.lote_id
    WHERE ri.material_id = ? AND COALESCE(ri.quantidade_em_inspecao, 0) > 0 GROUP BY l.codigo ORDER BY l.codigo`, [item.material_id]);
  return sufixoInspecaoNaEntrega(item.unidade, saldo, max, maxSem, lotes);
}

/**
 * Etapa 135 (RN-01) — o que a entrega de `quantidade` de um item tira do material, para a previa contar os irmaos seguintes: do
 * disponivel, o que passa da reserva do item (a reserva sai primeiro e nao mexe no disponivel — o laco de baixa e o motor); da caixa
 * sem reserva, quanto a do item cai (a caixa cai q, ou a zero na segunda rodada, que sobe o separado ate o entregue; a reserva cai q).
 * Pura; arredondada a 1e-6.
 */
function efeitoDaEntregaNoMaterial(caixaDoItem, reservaDoItem, quantidade) {
  const c = Math.max(0, num(caixaDoItem));
  const r = Math.max(0, num(reservaDoItem));
  const q = Math.max(0, num(quantidade));
  const c2 = q > c ? 0 : c - q;
  const r2 = Math.max(0, r - q);
  return { disponivel: Q.qtd(Math.max(0, q - r)), caixaSemReserva: Q.qtd(Math.max(0, c - r) - Math.max(0, c2 - r2)) };
}

/** Etapa 135 (RN-01): a leitura fresca de saldoDisponivelParaItem com o que os irmaos anteriores da previa ja levaram. Pura. */
function saldoAjustadoPelosIrmaos(saldo, efeito) {
  if (!efeito) return saldo;
  return {
    ...saldo,
    disponivel: Q.qtd(saldo.disponivel - efeito.disponivel),
    disponivel_material: Q.qtd(saldo.disponivel_material - efeito.disponivel),
    caixa_outros_itens: Q.qtd(Math.max(0, saldo.caixa_outros_itens - efeito.caixaSemReserva)),
    caixa_outras_requisicoes: saldo.caixa_outras_requisicoes,
  };
}

/** Etapa 95 (T0b, B477): o teto do item para a entrega, a partir da leitura fresca de saldoDisponivelParaItem. */
function tetoDaLeitura(item, saldo) {
  return tetoSeparacao(saldo.disponivel - saldo.reservado_para_item, saldo.reservado_para_item,
    getSeparado(item) - getEntregue(item), saldo.caixa_outros_itens);
}

function normalizarItem(item) {
  const entregue = getEntregue(item);
  const separado = getSeparado(item);
  const solicitado = num(item.quantidade_solicitada);
  // saldo_atual mantém o NOME por compat com o front, mas passa a carregar o DISPONÍVEL
  // quando a query de origem já traz saldo_disponivel (carregarItensRequisicao) — mudança
  // semântica documentada na Task 3. Se só o físico estiver disponível (chamador antigo),
  // cai no físico como antes.
  // Etapa 96 (Fase 2, I5): o saldo do detalhe e uma soma de SQL (disponivel + reserva do item) e o pendente uma
  // diferenca — arredondados, a tela recebe 0,2 e nao 0.19999999999999998.
  const estoque = Q.qtd(num(item.saldo_atual ?? item.saldo_disponivel ?? item.quantidade_atual));
  const pendente = Q.qtd(Math.max(0, solicitado - entregue));
  // Etapa 95 (T1, B472): o detalhe (routes/almoxarifado.js) traz a caixa sem reserva dos outros itens do material e a
  // reserva do item — com elas, o TETO de separacao (o mesmo tetoSeparacao da porta). So quem traz a coluna ganha os
  // campos novos (aditivo; o cliente sem eles cai no saldo_atual) e o teto da segunda rodada da entrega (B477).
  const temCaixa = item.caixa_sem_reserva_outros !== undefined && item.caixa_sem_reserva_outros !== null;
  const reservaItem = num(item.quantidade_reservada_item ?? item.reservado_para_item);
  // Etapa 114 (RN-08, Fase 2 R1): material inativo — a porta recusa separar (E3) e o motor recusa entregar, entao o
  // separavel e o entregavel do detalhe sao 0 (o mesmo numero da porta, B472). Sem isto o modal pre-preenchia o item com
  // o maximo e o Confirmar recusava a rodada inteira. So quem traz a coluna (`in`: NULL tambem e inativo).
  const inativo = Object.prototype.hasOwnProperty.call(item, 'material_ativo') && materialInativo.materialInativo(item.material_ativo);
  // Etapa 205 (B1368, RN-205.09): o SEPARAVEL desconta o saldo de lote impedido (a coluna `lote_impedido` do detalhe, aditiva) — o numero
  // da porta. Etapa 206 (B1390, RN-206.11): tambem o teto do ENTREGAVEL da segunda rodada (o `teto` sem o lote impedido saiu — sem uso).
  const loteImpedido = Math.max(0, num(item.lote_impedido));
  const tetoSeparavel = temCaixa
    ? (inativo ? 0 : tetoSeparacao(estoque - loteImpedido - reservaItem, reservaItem, separado - entregue, item.caixa_sem_reserva_outros))
    : undefined;
  // Etapa 98 (T3, B509): o entregavel e o que o motor deixa sair — so o argumento `estoque` de maxEntregar muda
  // (o disponivel do material negativo da 0); `saldo_atual` fica como antes.
  // Etapa 206 (B1390, RN-206.11; Fase 2 item 2): o entregavel desconta o lote impedido — a entrega recusa o que so lote impedido cobre
  // (B1383) e o modal pre-preenchia o que ela recusaria. Com piso: o negativo legado do C484 dava -10. Conta aproximada da B1370 (a
  // bloqueada assumida dentro do lote impedido): no pior caso promete MAIS do que a porta aceita — D (206).
  const entregavelSozinho = inativo ? 0 : maxEntregar(item,
    Math.max(0, entregavelPeloMotor(estoque - reservaItem, reservaItem, Number(item.motor_permite_negativo) === 1) - loteImpedido),
    tetoSeparavel);
  // Etapa 135 (RN-02b, C286; Fase 2 I3): material CRITICO so sai ate a caixa (a porta recusa acima dela — o F2 da Etapa 28); o detalhe
  // prometia a segunda rodada inteira (2 com a caixa vazia) e a porta recusava.
  const caixa = Q.qtd(Math.max(0, separado - entregue));
  const critico = Number(item.material_critico) === 1;
  // Etapa 206 (Fase 5, R1, B1395): o teto pela regua da conferencia (`tetoDaEntregaPeloLote`, anotado pela rota do detalhe) — a parte
  // guardada de um irmao no lote bom tambem sai do entregavel. So quando a rota o anota (lote impedido, controle de lote, sem serie).
  const tetoLote = item.teto_entrega_lote === undefined || item.teto_entrega_lote === null ? Infinity : Math.max(0, num(item.teto_entrega_lote));
  const entregavel = Q.qtd(Math.min(critico ? Math.min(entregavelSozinho, caixa) : entregavelSozinho, tetoLote));
  // Etapa 135 (RN-02): o teto e a parte PROPRIA do entregavel (aditivos, so o detalhe — quem traz a caixa sem reserva). Na segunda rodada
  // (a unica em que a entrega passa da caixa) o teto e a caixa + o teto de separacao (= max(c, r) + o livre do material depois de toda a
  // caixa sem reserva) e a propria e max(c, r): a caixa e a reserva do item sao dele; so o que passa delas sai do livre que os irmaos
  // dividem (a conta da 127, dividirSeparavel). Fora dela (e no critico, e com nada a entregar) os dois sao o entregavel: nada a dividir.
  const segundaRodada = !critico && entregavel > Q.QTD_FOLGA && entregue > 0 && caixa < pendente;
  const camposEntregavel = !temCaixa ? {} : (segundaRodada
    ? { saldo_entregavel: Q.qtd(Math.min(caixa + tetoSeparavel, tetoLote)),
      saldo_entregavel_proprio: Q.qtd(Math.min(Math.max(caixa, Math.max(0, reservaItem)), tetoLote)) }
    : { saldo_entregavel: entregavel, saldo_entregavel_proprio: entregavel });
  // Etapa 95 (Fase 5): a coluna crua da consulta do detalhe e insumo do teto, nao contrato — nao vai para o JSON.
  // Etapa 98 (T3): idem a regra do motor (insumo do entregavel).
  const { caixa_sem_reserva_outros: _caixaCrua, motor_permite_negativo: _permiteCru, teto_entrega_lote: _tetoLoteCru, // eslint-disable-line no-unused-vars
    teto_entrega_lote_proprio: _tetoPropCru, lote_separacao_nao_cobre: _naoCobreCru, lote_separacao_pode_sair: _podeSairCru, // eslint-disable-line no-unused-vars
    ...resto } = item;
  // Etapa 251 (RN-251.01; C489): o teto do item sozinho e a parte dele que nao disputa o automatico — a tela divide o resto entre os irmaos
  // (`maxEntregaNaTela`), como a Fila (`dividirTetoDoLote`). So quando a rota anota o teto (aditivos).
  const camposTetoLote = Number.isFinite(tetoLote) ? { saldo_entregavel_lote: Q.qtd(tetoLote),
    saldo_entregavel_lote_proprio: Q.qtd(Math.min(tetoLote, Math.max(0, num(item.teto_entrega_lote_proprio)))) } : {};
  // Etapa 251 (RN-251.11; C518): a parte guardada num lote com peca presa que nao a deixa sair — a tela apaga o um clique e abre a janela
  // no automatico. So quando a rota do detalhe o calculou (aditivo).
  // Fase 5 (RN-251.14): so quando o entregavel passa do que a origem deixa sair — ate la o um clique (tudo da origem) passa.
  const naoCobre = Number(item.lote_separacao_nao_cobre) === 1 && entregavel > num(item.lote_separacao_pode_sair) + Q.QTD_FOLGA;
  const camposNaoCobre = Object.prototype.hasOwnProperty.call(item, 'lote_separacao_nao_cobre') ? {
    lote_separacao_nao_cobre: naoCobre,
    ...(naoCobre ? { lote_separacao_pode_sair: Q.qtd(num(item.lote_separacao_pode_sair)) } : {}),
  } : {};
  return {
    ...resto,
    quantidade_entregue: entregue,
    quantidade_separada: separado,
    quantidade_atendida: entregue,
    quantidade_pendente: pendente,
    quantidade_entregavel: entregavel,
    saldo_atual: item.saldo_atual == null ? estoque : Q.qtd(num(item.saldo_atual)),
    // Etapa 127 (RN-15): `saldo_separavel_reserva` — a parte do teto que e reserva propria (nao e dividida entre os irmaos); o modal
    // desconta dos irmaos so o que passa dela. Aditivo; 0 no inativo (como o teto).
    ...camposEntregavel,
    ...(temCaixa ? { saldo_separavel: tetoSeparavel, quantidade_separavel: maxSeparar(item, tetoSeparavel),
      saldo_separavel_reserva: inativo ? 0 : reservaPropriaSeparavel(reservaItem, separado - entregue) } : {}),
    // Etapa 231 (C532, B1517): a situacao do lote da separacao vira booleano so quando a rota do detalhe a trouxe (aditivo).
    ...(Object.prototype.hasOwnProperty.call(item, 'lote_separacao_esta_impedido') ? {
      lote_separacao_esta_impedido: Number(item.lote_separacao_esta_impedido) === 1,
      lote_separacao_vencido_sem_liberacao: Number(item.lote_separacao_vencido_sem_liberacao) === 1,
    } : {}),
    // Etapa 287 (C570, B1682): a prateleira da separacao bloqueada, booleano so quando a rota do detalhe a trouxe (aditivo).
    ...(Object.prototype.hasOwnProperty.call(item, 'origem_separacao_bloqueada') ? {
      origem_separacao_bloqueada: Number(item.origem_separacao_bloqueada) === 1,
    } : {}),
    ...camposTetoLote,
    ...camposNaoCobre,
  };
}

// Etapa 67 (M-1): epsilon de ponto flutuante, o mesmo 1e-9 do resto do modulo. Sem ele, dez
// entregas de 0,1 somam 0,9999999999999999 contra solicitada 1: a requisicao ficava
// PARCIALMENTE_ATENDIDA para sempre, sem data_entrega, e o indicador a contava como nao integral.
// E epsilon, nao tolerancia: 0,9 de 1 continua parcial.
function todosItensCompletos(itens) {
  // Etapa 96 (Fase 5, R1): o solicitado ARREDONDADO — o legado guarda 1/3 cru (0.3333333333333333) e a entrega, que
  // arredonda, para em 0,333333: sem isto a requisicao ficava PARCIALMENTE_ATENDIDA com pendente 0 para sempre.
  return itens.every((i) => Q.cabe(Q.qtd(num(i.quantidade_solicitada)), getEntregue(i)));
}

/**
 * Saldo que a reserva da PRÓPRIA requisição ainda segura para um item (Etapa 4).
 *
 * `quantidade_reservada` do material entra como dedução no disponível, então sem somar de volta
 * o hold do próprio item a reserva criada na aprovação viraria uma trava contra a requisição que
 * a originou — exatamente a armadilha que a Etapa 4 fecha. Só reservas ATIVAS de origem
 * REQUISICAO contam: reserva manual de terceiro continua sendo saldo de outro dono.
 */
const RESERVADO_PARA_ITEM_SQL = `COALESCE((
      SELECT SUM(r.quantidade - COALESCE(r.quantidade_utilizada,0))
      FROM reservas_material_almoxarifado r
      WHERE r.item_requisicao_id = ir.id AND r.material_id = ir.material_id
        AND r.status = 'ATIVA' AND r.origem = 'REQUISICAO'
    ), 0)`;

// Etapa 97 (T0, B491): `caixaSemReservaSql` MOVIDO para caixaSql.js (o motor precisa le-lo e este arquivo requer
// o stockService — ciclo). Texto identico; o export deste arquivo continua (re-export, as sondas e testes da 95 o leem).
const { caixaSemReservaSql } = require('./caixaSql');

/**
 * Etapa 95 (T0, B466; forma da Fase 2, I1/I2) — o TETO de separacao de um item: o que existe na prateleira PARA ELE.
 *   teto = max(0, r - c) + max(0, disp - csrOutros - max(0, c - r))
 * `disp` e o disponivel do motor SEM a reserva do item; `r` a reserva ativa do item; `c` a caixa do item (separado -
 * entregue); `csrOutros` a caixa sem reserva dos outros itens do material. A reserva cobre primeiro a caixa do proprio
 * item (o que sobra dela, `r - c`, e dele); o que a caixa passa da reserva sai do livre, junto com a caixa sem reserva
 * dos outros. A forma `disp + r - c - csrOutros` (o prototipo da Fase 0) punha a caixa de OUTRA contra a reserva do
 * item (P4: quem tinha reserva ficava sem separar). Arredondado a 1e-6, como o resto do modulo — sem isso 0,3 - 0,1
 * dava 0.19999999999999998 e a porta recusava 0,2 (I2). Pura; o cliente nao a importa (le o numero do servidor).
 */
function tetoSeparacao(disponivel, reservaDoItem, caixaDoItem, caixaSemReservaOutros) {
  const r = Math.max(0, num(reservaDoItem));
  const c = Math.max(0, num(caixaDoItem));
  const teto = Math.max(0, r - c) + Math.max(0, num(disponivel) - num(caixaSemReservaOutros) - Math.max(0, c - r));
  return Math.round(teto * 1e6) / 1e6;
}

/**
 * Etapa 127 (RN-16; B819, B821, Fase 2 I1) — o separavel DIVIDIDO entre itens do mesmo material da mesma requisicao, na ordem do
 * pedido: o numero que a porta (separarRequisicao) aceita. A porta processa as entradas em ordem e cada item ve a caixa sem reserva
 * que os irmaos da rodada acabaram de criar (`caixaSemReservaDe`); do teto de cada item, a `propria` (max(0, r - c), a reserva dele
 * fora da caixa) nao e dividida, e o `livre` (teto - propria) e o MESMO pote para os irmaos (disp - caixa sem reserva total). Separar
 * q num irmao tira do pote so o que passa da propria dele. Entrada: [{ id, material_id, pendente, teto, propria }] na ordem do
 * pedido (inativo e status que nao separa entram com teto 0). Saida: Map(id -> separavel). Pura.
 */
function dividirSeparavel(itens) {
  const consumido = new Map();
  const out = new Map();
  for (const it of itens || []) {
    const teto = Math.max(0, num(it.teto));
    const propria = Math.min(teto, Math.max(0, num(it.propria)));
    const livre = Math.max(0, teto - propria);
    const chave = String(it.material_id);
    const usado = consumido.get(chave) || 0;
    const separavel = Q.qtd(Math.max(0, Math.min(num(it.pendente), propria + Math.max(0, livre - usado))));
    consumido.set(chave, usado + Math.max(0, separavel - propria));
    out.set(it.id, separavel);
  }
  return out;
}

/**
 * Etapa 188 (T2) — os dados da sugestao de coleta para a fila INTEIRA (consultas por chamada, nao por requisicao):
 * (1) as linhas de saldo com endereco e quantidade > 0 dos materiais da fila, com o lote; (2) o separado pendente planejado
 * por par, de toda requisicao ativa com caixa (emenda M1: a regua da caixa — itens_requisicao nao tem `ativo` — e o legado
 * `quantidade_atendida`); (3) a arvore de localizacoes com o almoxarifado; (4) padrao, dono e serie dos materiais; (5) as
 * series EM_ESTOQUE por lote, so dos materiais com serie (emenda I3). Sem trava: so le (RN-188.07).
 */
async function lerDadosDaColeta(db, itens) {
  const vazio = { candidatosPorMaterial: new Map(), lotePreso: new Map(), planejadoPorPar: new Map(), arvore: new Map(), material: new Map(),
    seriesPorLote: new Map(), hojeISO: undefined };
  const mats = [...new Set((itens || []).map((i) => Number(i.material_id)))];
  if (!mats.length) return vazio;
  const mm = mats.map(() => '?').join(',');
  const saldos = await dbAll(db, `SELECT s.material_id, s.localizacao_id, s.lote_id, s.quantidade, lt.codigo as lote_codigo,
      lt.status as lote_status, lt.data_validade as lote_validade, lt.vencimento_liberado_em as lote_vencimento_liberado_em
    FROM estoque_saldo_almoxarifado s LEFT JOIN lotes_almoxarifado lt ON lt.id = s.lote_id
    WHERE s.material_id IN (${mm}) AND s.localizacao_id IS NOT NULL AND s.quantidade > 0`, mats);
  const viva = caixaVivaSql('r');
  // Etapa 196 (RN-196.09): o comprometido do par planejado e a PARTE da origem (`PARTE_ORIGEM_SQL`), nao a caixa inteira — o resto
  // da caixa saiu do automatico ou de outro par. Sem isto a dica via o par com a caixa toda e mandava para outro endereco.
  const planejados = await dbAll(db, `SELECT ir.material_id, ir.origem_separacao_id, ir.lote_separacao_id,
      SUM(${PARTE_ORIGEM_SQL}) as q
    FROM ${itensEPartesSql()} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id IN (${mm}) AND ir.origem_separacao_id IS NOT NULL
      AND ${viva.sql}
    GROUP BY ir.material_id, ir.origem_separacao_id, ir.lote_separacao_id`, [...mats, ...viva.params]);
  const locs = await dbAll(db, `SELECT l.id, l.parent_id, l.codigo, l.tipo, l.ativo, l.bloqueada, l.almoxarifado_id,
      a.codigo as almoxarifado_codigo, a.ativo as almoxarifado_ativo
    FROM localizacoes_almoxarifado l LEFT JOIN almoxarifados a ON a.id = l.almoxarifado_id`);
  // Fase 5 (I-a): `retido` (bloqueado + em inspecao + em terceiros) — a retencao e do material, nao do endereco; com ela > 0 a
  // dica ganha o alerta RETENCAO_NO_MATERIAL (sugestaoDeColeta.alertaDeRetencao).
  const materiais = await dbAll(db, `SELECT id, localizacao_padrao_id, proprietario_cliente_id, controle_serie, tipo_material,
      COALESCE(quantidade_bloqueada, 0) + COALESCE(quantidade_em_inspecao, 0) + COALESCE(quantidade_em_terceiros, 0) as retido
    FROM materiais_almoxarifado WHERE id IN (${mm})`, mats);
  const comSerie = materiais.filter((m) => Number(m.controle_serie) === 1).map((m) => Number(m.id));
  const series = comSerie.length ? await dbAll(db, `SELECT material_id, lote_id, COUNT(*) as n FROM series_almoxarifado
    WHERE status = 'EM_ESTOQUE' AND material_id IN (${comSerie.map(() => '?').join(',')})
    GROUP BY material_id, lote_id`, comSerie) : [];
  // Etapa 250 (C517, RN-250.10/14): o livre do LOTE com peca presa (retido + inspecao > folga), so em material com controle por lote e
  // sem serie — o mesmo gatilho e a mesma regua da separacao (`memoLotesComPecaPresa`, `situacaoDosLotes`; a da entrega, nao a do
  // Bloquear, B1568): a dica preve o que a separacao aceita. Um SELECT por material com lote; so le, sem trava (RN-188.07).
  const lotePreso = new Map();
  const comLote = await dbAll(db, `SELECT id FROM materiais_almoxarifado WHERE id IN (${mm}) AND controle_lote = 1
    AND COALESCE(controle_serie, 0) <> 1`, mats);
  for (const { id: mid } of comLote) { // eslint-disable-line no-restricted-syntax
    // eslint-disable-next-line no-await-in-loop
    for (const [loteId, sit] of await situacaoDosLotes(db, mid)) {
      if (sit.retido + sit.inspecao > Q.QTD_FOLGA) lotePreso.set(sugestaoDeColeta.chaveLote(mid, loteId), sit.livre);
    }
  }
  const candidatosPorMaterial = new Map();
  for (const s of saldos) {
    const k = Number(s.material_id);
    if (!candidatosPorMaterial.has(k)) candidatosPorMaterial.set(k, []);
    candidatosPorMaterial.get(k).push(s);
  }
  return {
    candidatosPorMaterial,
    lotePreso,
    planejadoPorPar: new Map(planejados.map((p) => [
      sugestaoDeColeta.chavePar(p.material_id, p.origem_separacao_id, p.lote_separacao_id), Number(p.q) || 0])),
    arvore: new Map(locs.map((l) => [Number(l.id), l])),
    material: new Map(materiais.map((m) => [Number(m.id), m])),
    seriesPorLote: new Map(series.map((s) => [sugestaoDeColeta.chaveLote(s.material_id, s.lote_id), Number(s.n) || 0])),
    hojeISO: undefined, // isVencido le o dia de Brasilia (diaLocal) quando nao recebe
  };
}

/** Etapa 127 (RN-15): a parte propria do teto — a reserva ativa do item que ainda nao esta na caixa. */
function reservaPropriaSeparavel(reservaDoItem, caixaDoItem) {
  return Q.qtd(Math.max(0, Math.max(0, num(reservaDoItem)) - Math.max(0, num(caixaDoItem))));
}

async function carregarItensRequisicao(db, requisicaoId) {
  // Etapa 28: `ma.material_critico` entra para a régua da segunda conferência
  // (assertConferidaSeObrigatorio em entregarRequisicao e no liberar-retirada).
  // Etapa 114 (C229): `ma.ativo` entra para a aprovacao e a separacao recusarem material inativo (aditivo).
  return dbAll(db, `SELECT ir.*, ma.quantidade_atual, ma.unidade, ma.nome as material_nome, ma.codigo as material_codigo,
      ma.material_critico, ma.ativo as material_ativo,
      ${materialInativo.familiaInativaSql('ma')} as material_familia_inativa,
      ${custoUnitarioSql('ma')} as custo_unitario,
      ${RESERVADO_PARA_ITEM_SQL} as reservado_para_item,
      ${Q.qtdSql(`${disponivelSql('ma')} + ${RESERVADO_PARA_ITEM_SQL}`)} as saldo_disponivel
    FROM itens_requisicao_almoxarifado ir
    JOIN materiais_almoxarifado ma ON ir.material_id = ma.id
    WHERE ir.requisicao_id = ?`, [requisicaoId]);
}

/**
 * Disponível para UM item, já somando o hold da própria requisição (mesma conta do
 * RESERVADO_PARA_ITEM_SQL). Usado nas leituras frescas de separar/entregar, que checam o saldo
 * item a item imediatamente antes de agir.
 */
async function saldoDisponivelParaItem(db, item) {
  // Etapa 95 (Fase 2, M2): sem `id` ou `requisicao_id` a exclusao viraria "<> 0" e contaria a caixa da propria
  // requisicao (ou do proprio item) como de outra, em silencio. Todo chamador passa linha de carregarItensRequisicao.
  if (!item || item.id == null || item.requisicao_id == null) {
    throw new Error('saldoDisponivelParaItem: item sem id ou requisicao_id');
  }
  const row = await dbGet(db, `SELECT
      ${disponivelSql('ma')} as saldo_disponivel,
      COALESCE((
        SELECT SUM(r.quantidade - COALESCE(r.quantidade_utilizada,0))
        FROM reservas_material_almoxarifado r
        WHERE r.item_requisicao_id = ? AND r.material_id = ma.id
          AND r.status = 'ATIVA' AND r.origem = 'REQUISICAO'
      ), 0) as reservado_para_item,
      ${caixaSemReservaSql('ma.id', 'AND ix.requisicao_id <> ?')} as caixa_outras_requisicoes,
      ${caixaSemReservaSql('ma.id', 'AND ix.id <> ?')} as caixa_outros_itens,
      COALESCE(ma.quantidade_bloqueada, 0) as bloqueada, COALESCE(ma.quantidade_em_inspecao, 0) as em_inspecao,
      COALESCE(ma.quantidade_em_terceiros, 0) as em_terceiros,
      ${permiteNegativoSql('ma')} as permite_negativo,
      -- Etapa 205 (B1368): o saldo de lote impedido do material (loteImpedido.js), so lido — o disponivel acima fica igual
      ${loteImpedidoSql('ma')} as lote_impedido
    FROM materiais_almoxarifado ma WHERE ma.id = ?`, [item.id, item.requisicao_id, item.id, item.material_id]);
  const disponivel = num(row?.saldo_disponivel) + num(row?.reservado_para_item);
  const loteImpedido = Math.max(0, num(row?.lote_impedido));
  return {
    disponivel,
    // Etapa 205 (B1368, B1370): aditivos. A aprovacao e a separacao leem o liberado (o disponivel sem o saldo de lote bloqueado,
    // reprovado ou vencido); a entrega continua lendo `disponivel`/`disponivel_material` (item 7). Pode ser < 0: quem usa aplica max(0, …).
    lote_impedido: Q.qtd(loteImpedido),
    disponivel_liberado: Q.qtd(disponivel - loteImpedido),
    reservado_para_item: num(row?.reservado_para_item),
    // Etapa 98 (T3, B509): o disponivel do material SEM a reserva do item, as retencoes e a regra do motor — a previa
    // da entrega diz com eles o que o motor deixa sair (entregavelPeloMotor) e a recusa os nomeia (E190).
    disponivel_material: num(row?.saldo_disponivel),
    bloqueada: num(row?.bloqueada),
    em_inspecao: num(row?.em_inspecao),
    em_terceiros: num(row?.em_terceiros),
    permite_negativo: Number(row?.permite_negativo) === 1,
    // Etapa 95 (T0): a caixa sem reserva das OUTRAS requisicoes (a porta soma a da propria requisicao em memoria) e a
    // dos OUTROS itens (a aprovacao e a entrega — a propria caixa elas tratam pela reserva do item).
    caixa_outras_requisicoes: num(row?.caixa_outras_requisicoes),
    caixa_outros_itens: num(row?.caixa_outros_itens),
  };
}

/**
 * Etapa 333 (RN-333.01/03) — as reservas PROPRIAS do material que a requisicao pode converter: as da OS (se a requisicao e da OS — Etapa
 * 171/172), depois as do DEPARTAMENTO da requisicao (`departamento`, pelo `chaveDoSetor` — Etapa 333), cada lista mais antigas primeiro.
 * A ordem e a da chegada (OS -> departamento). Leitura que falha: a lista daquela parte fica vazia (o de antes, com aviso).
 * @returns {Promise<Array<{id, saldo, recebimento_id, os_id?, numero_os?, setor_destino?}>>}
 */
async function reservasPropriasParaRequisicao(db, materialId, osDaRequisicao, departamento, daOs) {
  const lista = [];
  if (daOs) {
    try {
      lista.push(...(await reservaDaOs.reservasDaOsParaRequisicao(db, materialId, osDaRequisicao)));
    } catch (e) {
      console.warn(`[almoxarifado-reserva-os] leitura das reservas da OS falhou (material ${materialId}): ${e.message}`);
    }
  }
  if (reservaDoSetor.chaveDoSetor(departamento)) {
    try {
      lista.push(...(await reservaDoSetor.reservasDoSetorParaRequisicao(db, materialId, departamento)));
    } catch (e) {
      console.warn(`[almoxarifado-reserva-setor] leitura das reservas do departamento falhou (material ${materialId}): ${e.message}`);
    }
  }
  return lista;
}

/**
 * Etapa 171 (T2, RN-171.12 b) — libera, das reservas da OS do material que a requisicao (`{ osId, osReferencia }`, Etapa 172) pode usar, ate
 * `falta`, as mais antigas primeiro. Roda SOB A TRAVA da aprovacao (liberar nao pega trava). Nunca lanca: a liberacao
 * que falha vira `console.warn` e para (o que ja foi liberado volta na lista, para a reserva ou a recriacao).
 * Etapa 333 (RN-333.01/03): a lista e a das reservas PROPRIAS (`reservasPropriasParaRequisicao`: OS, depois o departamento); o pedaco do
 * departamento leva `setor_destino` (e volta como reserva do departamento — `recriarPedaco`).
 * @returns {Promise<Array<{reserva_id, material_id, quantidade, recebimento_id, os_id?, numero_os?, setor_destino?}>>}
 */
async function converterReservasProprias(db, user, materialId, osDaRequisicao, departamento, daOs, falta, rotuloReq) {
  const out = [];
  const lista = await reservasPropriasParaRequisicao(db, materialId, osDaRequisicao, departamento, daOs);
  let resta = falta;
  for (const l of lista) {
    if (resta <= 1e-9) break;
    const q = Q.qtd(Math.min(l.saldo, resta));
    if (!(q > 0)) break;
    const doSetor = l.setor_destino != null;
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, l.id, q >= l.saldo - 1e-9 ? null : q, {
        statusFinal: 'LIBERADA',
        motivo: `Convertida na reserva da requisição ${rotuloReq}`,
        motivoMovimentacao: doSetor
          ? `Reserva do departamento ${l.setor_destino} convertida na requisição ${rotuloReq}`
          : `Reserva da OS ${l.numero_os} convertida na requisição ${rotuloReq}`,
      });
    } catch (e) {
      console.warn(`[almoxarifado-reserva-${doSetor ? 'setor' : 'os'}] Falha ao converter a reserva ${l.id}: ${e.message}`);
      break;
    }
    resta -= q;
    out.push(doSetor
      ? { reserva_id: l.id, material_id: Number(materialId), quantidade: q, setor_destino: l.setor_destino, recebimento_id: l.recebimento_id }
      : { reserva_id: l.id, material_id: Number(materialId), quantidade: q, os_id: l.os_id, numero_os: l.numero_os,
        recebimento_id: l.recebimento_id });
  }
  return out;
}

/** Etapa 333 (RN-333.04) — recria UM pedaco convertido como o que era: reserva do departamento (`setor_destino`) ou da OS. Nunca lanca. */
function recriarPedaco(db, user, c, motivo) {
  return c && c.setor_destino != null
    ? reservaDoSetor.recriarReservaDoSetor(db, user, c, motivo)
    : reservaDaOs.recriarReservaDaOs(db, user, c, motivo);
}

/**
 * Etapa 176 (M1) — a requisicao (`projeto_id`, `os_id`) pode levar este material pela regra do dono? Material proprio: sim.
 * Lido aqui (e nao do item) porque `carregarItensRequisicao` nao traz o dono. Falha de leitura conta como "nao" (como a fila).
 */
async function donoDeixaConverter(db, materialId, req) {
  let material;
  try {
    material = await dbGet(db, 'SELECT id, codigo, proprietario_cliente_id FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  } catch (e) {
    return false;
  }
  if (!material || !material.proprietario_cliente_id) return true;
  // eslint-disable-next-line global-require
  return require('./ownerRules').saidaPassaNaRegraDoDono(db, material, req.projeto_id, req.os_id);
}

/** Etapa 171 — a conversao nao aconteceu: cada pedaco liberado volta a ser reserva da OS. Nunca lanca. */
async function recriarConvertidas(db, user, convertidas, rotuloReq) {
  for (const c of convertidas || []) {
    // eslint-disable-next-line no-await-in-loop
    await recriarPedaco(db, user, c, `devolvida: aprovação da requisição ${rotuloReq} não a usou`);
  }
}

/**
 * Etapa 171 — a reserva da requisicao ficou com `aReservar`; se a conversao liberou mais (so arredondamento: o livre de
 * hoje nao negativo garante `aReservar >= liberado`), o excesso volta para a OS, do ultimo pedaco para o primeiro.
 * Devolve o que FICOU convertido (o `desfazerReservas` recria se a aprovacao perder).
 */
async function devolverExcessoDaConversao(db, user, convertidas, aReservar, rotuloReq) {
  const { ficou, excesso } = ficouDaConversao(convertidas, aReservar);
  for (const c of excesso) {
    // eslint-disable-next-line no-await-in-loop
    await recriarPedaco(db, user, c, `excesso da conversão na requisição ${rotuloReq}`);
  }
  return ficou;
}

/**
 * Etapa 336 (RN-336.05) — a conta de `devolverExcessoDaConversao`, pura: o convertido acima de `aReservar` sai do ultimo pedaco para o
 * primeiro. Puxada para fora porque a reserva da requisicao agora e repartida pelo que FICA (antes de criar), e o excesso so e devolvido
 * depois (a ordem de hoje: a reserva da requisicao primeiro, a devolucao depois).
 * @returns {{ ficou: Array, excesso: Array }} `ficou` = os pedacos com o que ficou (sem os zerados); `excesso` = os pedacos a devolver.
 */
function ficouDaConversao(convertidas, aReservar) {
  const ficou = (convertidas || []).map((c) => ({ ...c }));
  const excesso = [];
  let resto = ficou.reduce((s2, c) => s2 + c.quantidade, 0) - aReservar;
  for (let i = ficou.length - 1; i >= 0 && resto > 1e-6; i -= 1) {
    const q = Q.qtd(Math.min(ficou[i].quantidade, resto));
    excesso.push({ ...ficou[i], quantidade: q });
    ficou[i].quantidade = Q.qtd(ficou[i].quantidade - q);
    resto -= q;
  }
  return { ficou: ficou.filter((c) => c.quantidade > 1e-9), excesso };
}

/**
 * Etapa 336 (RN-336.01/.05) — as partes da reserva da requisicao: uma por NOTA dos pedacos convertidos que ficaram (a soma dos pedacos
 * daquela nota, na ordem do primeiro pedaco de cada nota), com a marca `recebimento_id`; o resto de `aReservar` (o que veio do livre) numa
 * parte sem marca, por ultimo. Cada parte arredondada a 1e-6 e nunca acima do que resta de `aReservar` (a soma das partes e `aReservar`).
 * Ate a 335 a reserva era uma so, sem marca: o estorno da nota de onde veio a reserva convertida nao a achava e era recusado (B137).
 * @returns {Array<{recebimento_id: number|null, quantidade: number}>}
 */
function partesPorNota(ficou, aReservar) {
  const porNota = new Map();
  for (const c of ficou || []) {
    if (c.recebimento_id == null) continue; // eslint-disable-line no-continue
    const k = Number(c.recebimento_id);
    porNota.set(k, Q.qtd((porNota.get(k) || 0) + c.quantidade));
  }
  const partes = [];
  let resta = Q.qtd(aReservar);
  for (const [recebimentoId, soma] of porNota) {
    const q = Q.qtd(Math.min(soma, resta));
    if (!(q > 1e-9)) continue; // eslint-disable-line no-continue
    partes.push({ recebimento_id: recebimentoId, quantidade: q });
    resta = Q.qtd(resta - q);
  }
  if (resta > 1e-9) partes.push({ recebimento_id: null, quantidade: resta });
  return partes;
}

/** A chave de nota de um pedaco ou de uma parte (`null` = sem marca). */
const notaDe = (x) => (x && x.recebimento_id != null ? Number(x.recebimento_id) : null);

/**
 * Reserva de material na APROVAÇÃO (Etapa 4, ligação 04→07 — design, decisão 2).
 *
 * Para cada item reserva `min(pendente de atendimento, disponível do material)` e devolve o
 * status que a requisição deve assumir:
 *  - `TOTALMENTE_RESERVADA` — todo item pendente saiu com o pedido inteiro reservado;
 *  - `PARCIALMENTE_RESERVADA` — algo foi reservado, mas não tudo;
 *  - `null` — nada foi reservado; quem chama mantém o status pós-aprovação de sempre
 *    (APROVADO/AGUARDANDO_ESTOQUE/AGUARDANDO_COMPRA), que NÃO pode regredir por causa disto.
 *
 * As reservas são criadas uma a uma (`criarReserva` relê o disponível a cada chamada), então
 * dois itens do MESMO material não reservam o mesmo saldo duas vezes.
 *
 * Etapa 73 (Fase 5): idempotente — o hold ATIVO que o item já tem conta como reservado (só o que
 * falta é reservado, e o status considera o item seguro). Uma falha fora do try de um item (ex.: a
 * leitura do saldo) desfaz as reservas desta chamada e relança.
 *
 * Falha de reserva de um item não derruba a aprovação: a decisão de aprovar já foi tomada e é
 * independente de haver saldo (é justamente o caso AGUARDANDO_ESTOQUE). Um item que não
 * conseguiu reservar conta como não reservado — no pior caso a requisição fica
 * PARCIALMENTE_RESERVADA/sem reserva e a separação segue disputando o disponível como antes.
 */
async function reservarItensAprovacao(db, requisicaoId, user, reqRow = {}, { recusarInativo = true } = {}) {
  const itens = await carregarItensRequisicao(db, requisicaoId);
  // Etapa 91 (Fase 5, F1): dentro de uma secao da trava (as tres portas de aprovacao), todo material a
  // reservar tem de estar travado por ELA — conferido antes de reservar qualquer item, entao a recusa nao
  // deixa nada para desfazer. Fora de secao nao cobra nada (ver `comTravaDaRequisicao`).
  const foraDaTrava = travaPorMaterial.materiaisForaDaSecao(itens.map((i) => i.material_id));
  if (foraDaTrava.length > 0) {
    throw Object.assign(new Error(MSG_TRAVA_INCOMPLETA), { status: 409, code: 'TRAVA_INCOMPLETA', materiais: foraDaTrava });
  }
  // Etapa 114 (RN-01/RN-03, C229): item pendente de material inativo recusa a aprovacao INTEIRA, antes de reservar
  // qualquer item (nem o ativo fica com hold). Antes `criarReserva` recusava o inativo, o `catch` abaixo so logava e a
  // requisicao saia APROVADO sem reserva (a entrega recusava depois) ou AGUARDANDO_ESTOQUE para sempre (nada credita
  // material inativo). Dentro da secao da trava: as duas portas que inativam (DELETE e PUT do material) pegam a trava do
  // material (Etapa 113, RN-04 d), entao ninguem inativa entre esta leitura e o UPDATE de quem aprova.
  // `recusarInativo: false` so no /aprovar-valor: la o APROVADO ja foi gravado (com a condicao no UPDATE, RN-02); um
  // inativar depois dele e o estado de inativar depois de aprovar (B734), nao um 400 com o status ja gravado.
  if (recusarInativo) {
    const inativos = materialInativo.codigosInativosPendentes(itens);
    // Etapa 124 (C231): com a familia/subfamilia inativa, a recusa manda reativa-la antes do material.
    if (inativos.length > 0) {
      throw materialInativo.erroAprovar(reqRow, requisicaoId, inativos, { familias: materialInativo.gruposFamiliaInativa(itens) });
    }
  }
  const reservas = [];
  let algumFaltou = false;
  let algumSeguro = false; // algum item com hold: criado agora OU ja existente (Etapa 73, Fase 5)
  // Etapa 171 (T2, RN-171.12 b): a requisicao e "da OS". Etapa 172 (RN-172.04, I3): com `os_id` (a OS cadastrada) casa SO
  // pelo id; sem ele, pela `os_referencia` como na 171. Os dois lidos do `reqRow` que as tres portas passam (`SELECT *`)
  // ou, se ele nao os trouxer, do banco.
  // Etapa 176 (M1): o `projeto_id` tambem — a conversao confere o dono com o projeto E a OS.
  // Etapa 333 (RN-333.01): + o `departamento` — a requisicao do departamento converte a reserva do departamento.
  const osDaReq = reqRow && reqRow.os_referencia !== undefined && reqRow.os_id !== undefined && reqRow.projeto_id !== undefined
    && reqRow.departamento !== undefined
    ? reqRow
    : ((await dbGet(db, 'SELECT os_id, os_referencia, projeto_id, departamento FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId])) || {});
  const osDaRequisicao = { osId: osDaReq.os_id || null, osReferencia: osDaReq.os_referencia || null };
  const daOs = !!osDaRequisicao.osId || !!reservaDaOs.chaveDaOs(osDaRequisicao.osReferencia);
  const departamentoDaReq = osDaReq.departamento || null;
  // Etapa 333: a requisicao tem reservas PROPRIAS a converter (as da OS e/ou as do departamento).
  const temProprias = daOs || !!reservaDoSetor.chaveDoSetor(departamentoDaReq);
  const rotuloReq = (reqRow && reqRow.numero) || requisicaoId;

  try {
    for (const item of itens) {
      const pendente = pendenteEntrega(item);
      if (pendente <= 0) continue; // item já atendido não precisa de hold

      // Etapa 73 (Fase 5, MENOR): desconta a reserva ATIVA que o item JA tem. Uma aprovacao que falhou
      // no meio podia deixar o hold de um item; o /aprovar seguinte reservava o mesmo item de novo
      // (duas reservas de 4 para um item de 4). `disponivel` ja soma o hold do proprio item de volta,
      // entao o livre de verdade e `disponivel - reservado_para_item`.
      // Etapa 205 (B1368, RN-205.03): a aprovacao le o LIBERADO — o disponivel sem o saldo de lote bloqueado, reprovado ou vencido
      // (loteImpedido.js); a conversao da OS e o `aReservar` abaixo herdam. A reserva que o item ja tem fica (B1372).
      // eslint-disable-next-line no-await-in-loop
      let { disponivel_liberado: disponivel, reservado_para_item: jaReservado, caixa_outros_itens: caixaOutros, lote_impedido: impedido } = await saldoDisponivelParaItem(db, item);
      const falta = pendente - jaReservado;
      if (jaReservado > 0) algumSeguro = true;
      if (falta <= 1e-9) continue; // o item ja esta todo seguro
      // Etapa 205 (Fase 5 P5, B1381): a reserva da OS e da MESMA dona da requisicao — o que dela cabe no lote impedido fica para a OS,
      // e a requisicao dela pega o que pode sair. Sem isto, com a reserva da OS acima do que pode sair (L1 ATIVO 4, L2 BLOQUEADO 6, OS 8:
      // liberado -4), a conversao nao acontecia e a requisicao da OS esperava para sempre com 4 bons na prateleira (antes da 205 convertia).
      // So soma quando a conversao acontece (`osNoImpedido` volta a 0 sem ela): reservar sem converter seria reservar duas vezes.
      let osTotal = 0;
      if (temProprias && impedido > 1e-9) {
        try {
          // eslint-disable-next-line no-await-in-loop
          // Etapa 333 (RN-333.06): as reservas PROPRIAS (OS + departamento) — a do departamento tambem pode morar no lote impedido.
          osTotal = (await reservasPropriasParaRequisicao(db, item.material_id, osDaRequisicao, departamentoDaReq, daOs))
            .reduce((s2, l) => s2 + l.saldo, 0);
        } catch (e) {
          osTotal = 0; // a leitura falhou: o de antes (sem o abono), a conversao le de novo e avisa
        }
      }
      let osNoImpedido = 0;
      // Etapa 171 (T2, RN-171.12 b): requisicao da OS converte primeiro a reserva da OS do material (ate a falta), sob a
      // trava que a aprovacao ja segura. Calculado ANTES: com o livre de hoje negativo (caixa de outros acima do
      // disponivel), o liberado iria para a caixa alheia e nao para esta reserva — nao converte (nao deixa sobra solta).
      let convertidas = [];
      // Etapa 176 (M1): so converte se a SAIDA da entrega passaria na regra do dono (a mesma pergunta da fila, I3 — projeto
      // primeiro, depois a OS). Material do cliente A com projeto do cliente B e OS de A: a entrega recusaria (o projeto vence)
      // e a reserva da OS seria tirada da OS para uma requisicao que nunca leva o material.
      // Com o abono, so converte se a previsao reserva algo (F + min(impedido + convertido, reserva da OS) > 0): com tudo impedido a
      // conversao so partiria a reserva da OS em duas e a devolveria (sem abono a regra e a da 171, intacta).
      const livreAntes = disponivel - jaReservado - caixaOutros;
      const abono = Math.min(impedido, osTotal);
      // e converte so o que vai reservar (sem abono: a falta, como na 171) — nada de liberar 8 para devolver 4
      const previsto = livreAntes + Math.min(impedido + Math.min(falta, osTotal), osTotal);
      const aConverter = abono > 1e-9 ? Math.min(falta, Q.qtd(Math.max(0, previsto))) : falta;
      if (temProprias && livreAntes + abono >= -1e-9 && aConverter > 1e-9
        // eslint-disable-next-line no-await-in-loop
        && await donoDeixaConverter(db, item.material_id, osDaReq)) {
        // eslint-disable-next-line no-await-in-loop
        convertidas = await converterReservasProprias(db, user, item.material_id, osDaRequisicao, departamentoDaReq, daOs, aConverter, rotuloReq);
        if (convertidas.length) {
          try {
            // eslint-disable-next-line no-await-in-loop
            ({ disponivel_liberado: disponivel, reservado_para_item: jaReservado, caixa_outros_itens: caixaOutros, lote_impedido: impedido } = await saldoDisponivelParaItem(db, item));
          } catch (e) {
            // eslint-disable-next-line no-await-in-loop
            await recriarConvertidas(db, user, convertidas, rotuloReq);
            throw e;
          }
          // o que SOBROU da reserva da OS (fora o convertido) e o que pode morar no lote impedido
          osNoImpedido = Math.min(impedido, Math.max(0, osTotal - convertidas.reduce((s2, c) => s2 + c.quantidade, 0)));
        }
      }
      // Etapa 95 (T2, B469): o livre que a aprovacao reserva desconta a caixa sem reserva dos OUTROS itens ativos do
      // material — o separado ainda nao entregue, que o disponivel do motor conta como livre. Antes a aprovacao
      // reservava a caixa de outra requisicao e a dona dela nao entregava mais o que separou (M3). A caixa do PROPRIO
      // item nao entra (Fase 2, B2): a reserva nova a cobre, e desconta-la reservava de menos (P5b: 2 em vez de 6).
      // Etapa 95 (Fase 5): arredondado a 1e-6, como o teto da separacao (B471/I2). Sem isso fisico 0,3 com 0,1 na
      // caixa de outra reservava 0.19999999999999998 para um pedido de 0,2 e deixava PARCIALMENTE_RESERVADA.
      // Etapa 205 (Fase 5 P5): `+ osNoImpedido` — nunca passa de `pode sair - outras reservas - caixa alheia` (o abono so desconta a
      // reserva da propria OS, ate o impedido); o que a conversao liberou a mais volta para a OS (devolverExcessoDaConversao).
      const aReservar = Math.min(falta, Math.round(Math.max(0, disponivel - jaReservado - caixaOutros + osNoImpedido) * 1e6) / 1e6);
      if (aReservar <= 0) {
        algumFaltou = true;
        // eslint-disable-next-line no-await-in-loop
        await recriarConvertidas(db, user, convertidas, rotuloReq);
        continue;
      }

      // Etapa 336 (RN-336.01/.05): a reserva da requisicao nasce repartida por nota de origem dos pedacos convertidos (com a marca
      // `recebimento_id`, como a da chegada); o que veio do livre, sem marca. O estorno da nota (`liberarParaEstorno`) acha a parte dela.
      const partes = partesPorNota(ficouDaConversao(convertidas, aReservar).ficou, aReservar);
      const criadas = [];
      try {
        for (const p of partes) {
          // eslint-disable-next-line no-await-in-loop
          const r = await stockService.criarReserva(db, user, {
            material_id: item.material_id,
            quantidade: p.quantidade,
            projeto_id: reqRow.projeto_id || null,
            // Etapa 172 (RN-172.05): a OS cadastrada da requisicao (antes `reqRow.os_id` de coluna inexistente, sempre null).
            os_id: osDaRequisicao.osId,
            os_referencia: reqRow.os_referencia || null,
            cliente_id: reqRow.cliente_id || null,
            observacoes: `Reserva automática da requisição ${reqRow.numero || requisicaoId}`,
          }, {
            sistema: true,
            requisicao_id: Number(requisicaoId),
            item_requisicao_id: item.id,
            motivo: `Reserva automática requisição ${reqRow.numero || requisicaoId}`,
            ...(p.recebimento_id != null ? { recebimento_id: p.recebimento_id } : {}),
          });
          criadas.push({ reserva_id: r.id, quantidade: p.quantidade, recebimento_id: p.recebimento_id });
        }
        // Etapa 171: o que foi convertido e nao coube nesta reserva (arredondamento) volta para a OS.
        // eslint-disable-next-line no-await-in-loop
        const osConvertida = await devolverExcessoDaConversao(db, user, convertidas, aReservar, rotuloReq);
        // Etapa 333 (RN-333.04): o que veio do departamento vai em `setor_convertida` (aditivo; `os_convertida` continua so o da OS).
        const daOsConv = osConvertida.filter((c) => c.setor_destino == null);
        const doSetorConv = osConvertida.filter((c) => c.setor_destino != null);
        // Etapa 336 (RN-336.04): uma entrada por item, como antes — `reserva_id` a primeira parte, `quantidade` a soma; `partes` (aditivo)
        // so com mais de uma parte. As tres portas e a Auditoria delas respondem igual para quem nao le `partes`.
        reservas.push({ item_id: item.id, reserva_id: criadas[0].reserva_id, quantidade: aReservar,
          ...(criadas.length > 1 ? { partes: criadas } : {}),
          ...(daOsConv.length ? { os_convertida: daOsConv } : {}), ...(doSetorConv.length ? { setor_convertida: doSetorConv } : {}) });
        algumSeguro = true;
        if (aReservar < falta) algumFaltou = true;
      } catch (e) {
        console.warn(`[almoxarifado-reservas] Falha ao reservar item ${item.id} da requisição ${requisicaoId}: ${e.message}`);
        algumFaltou = true;
        // Etapa 336 (RN-336.07): a parte que falhou depois de outra criada — a criada sai antes de recriar os pedacos (senao hold em
        // dobro: a parte e o pedaco que ela cobria). Soltar nao pega trava (B441); ja estamos dentro da secao da aprovacao.
        // A parte criada que nao soltou (W1) segura os pedacos da nota dela: esses nao sao recriados.
        // eslint-disable-next-line no-await-in-loop
        const presas = await soltarPartesCriadas(db, user, criadas);
        // eslint-disable-next-line no-await-in-loop
        await recriarConvertidas(db, user, convertidas.filter((c) => !presas.has(notaDe(c))), rotuloReq);
      }
    }
  } catch (e) {
    // Etapa 73 (Fase 5, MENOR): uma falha FORA do try da reserva (a leitura do saldo do item, uma
    // falha de banco) saia daqui com as reservas dos itens anteriores ja criadas e ninguem sabendo
    // delas: reserva orfa com a requisicao PENDENTE. Desfaz as desta chamada e relanca — quem chama
    // decide (o /aprovar responde erro; a aprovacao automatica deixa a requisicao PENDENTE).
    await desfazerReservas(db, user, reservas);
    throw e;
  }

  if (!algumSeguro) return { status: null, reservas };
  return { status: algumFaltou ? STATUS_PARCIALMENTE_RESERVADA : STATUS_TOTALMENTE_RESERVADA, reservas };
}

/**
 * Etapa 73 (T2, D3/B359) — O POS-APROVACAO, UMA FUNCAO SO PARA AS TRES PORTAS (`/aprovar`,
 * `/aprovar-valor` e a aprovacao automatica do `POST /requisicoes`/`/enviar`).
 *
 * Ate a 73 so o `/aprovar` fazia as duas coisas; a liberacao por valor reservava mas ficava APROVADO
 * sem saldo, e a aprovacao automatica gravava APROVADO sem reservar nada (C122) — o mesmo fato com
 * tres status conforme a porta.
 *
 * A ORDEM E A REGRA: o status pos-aprovacao e calculado ANTES de reservar. Depois de reservar, o
 * disponivel do material ja caiu e o calculo diria AGUARDANDO_* para quem acabou de reservar tudo.
 * Se algo foi reservado, o status de reserva vence; se nada, fica o calculado (APROVADO quando
 * algum item tinha disponivel e a reserva falhou; AGUARDANDO_COMPRA/AGUARDANDO_ESTOQUE sem saldo).
 *
 * Etapa 73 (Fase 5, IMPORTANTE): "se nada, fica o calculado" estava errado sob corrida. Duas
 * aprovacoes simultaneas disputando as ultimas unidades calculavam APROVADO as duas (havia saldo
 * quando calcularam); uma reservava tudo e a outra gravava APROVADO sem reserva e sem saldo (8 de 8
 * rodadas na sonda da revisao, nas tres portas). Agora, se nada ficou seguro e o calculado era
 * APROVADO (que supoe saldo), o status e RECALCULADO com o disponivel relido — a mesma
 * `calcularStatusPosAprovacao`. Nao ha reserva desta chamada a descontar (nada foi reservado), entao
 * a releitura diz a verdade: AGUARDANDO_* se o saldo sumiu; APROVADO se ainda ha saldo e a reserva
 * falhou por outro motivo (o comportamento de antes).
 *
 * Uma falha no meio da reserva (ex.: SQLITE_BUSY lendo o saldo de um item) LANCA, ja com as reservas
 * desta chamada desfeitas (reservarItensAprovacao).
 *
 * Nao grava o status — quem chama grava num UPDATE guardado e, se perder, chama `desfazerReservas`.
 * @returns {Promise<{status: string, reservas: Array<{item_id, reserva_id, quantidade}>}>}
 */
async function prepararPosAprovacao(db, requisicaoId, user, reqRow = {}, opcoes = {}) {
  const statusPos = await calcularStatusPosAprovacao(db, requisicaoId);
  const reserva = await reservarItensAprovacao(db, requisicaoId, user, reqRow, opcoes); // Etapa 114: `recusarInativo`
  if (reserva.status) return { status: reserva.status, reservas: reserva.reservas };
  const status = statusPos === 'APROVADO' ? await calcularStatusPosAprovacao(db, requisicaoId) : statusPos;
  return { status, reservas: reserva.reservas };
}

/**
 * Etapa 91 (T1, D1/B419) — a trava de TODOS os materiais da requisicao, para as tres portas de aprovacao
 * (`/aprovar`, `/aprovar-valor`, aprovacao automatica) segurarem em volta de `prepararPosAprovacao` E do
 * `UPDATE` guardado (+ o `desfazerReservas` de quem perde). Sem isto a aprovacao lia o saldo livre no meio
 * de uma liberacao (C131: a requisicao mais nova levava o que ia para quem esperava). O `UPDATE` fica
 * dentro: fora, uma distribuicao no meio veria a requisicao ainda PENDENTE (nao candidata) e deixaria a
 * sobra parada. Os materiais sao lidos ANTES de pegar a trava — estavel para TROCA (nenhuma rota troca o
 * `material_id` de um item depois de criado), mas NAO para item novo: a Fase 5 achou o furo (F1) e quem
 * reserva confere a trava (ver o comentario no corpo). `ORDER BY` + `comLockDosMateriais` (DISTINCT, crescente):
 * a ordem unica que impede ciclo com a nota (varios materiais). Nao reentrante: `fn` nunca pode pedir
 * a trava de novo (recalculo da 76, distribuicao sem `sobTrava`, outra porta).
 * @returns {Promise<*>} o retorno de `fn`.
 */
async function comTravaDaRequisicao(db, requisicaoId, fn) {
  // Etapa 91 (Fase 5, achado F1): "ler antes de travar e estavel" valia para TROCA de material, nao para
  // item NOVO. A requisicao nasce PENDENTE antes dos itens (`requisitionCreateService`: cabecalho, depois
  // um item por vez), entao um `/aprovar` que caia no meio da criacao lia {A}, travava so A e
  // `prepararPosAprovacao` reservava B — gravado nesse meio-tempo — sem a trava de B. Reler o conjunto
  // dentro da trava NAO basta (medido: o item pode chegar depois da releitura e antes da leitura dos itens
  // que vao ser reservados). Por isso a prova mora em quem reserva: `reservarItensAprovacao` confere, nos
  // itens que acabou de ler e ANTES de reservar qualquer um, se a secao segura todos os materiais
  // (`travaPorMaterial.materiaisForaDaSecao`); se nao, lanca `TRAVA_INCOMPLETA` sem ter reservado nada.
  // Aqui a secao e solta e refeita com o conjunto maior (sempre por `comLockDosMateriais`: ordem crescente
  // preservada). Limitado a TENTATIVAS_TRAVA_REQUISICAO: na ultima o 409 sobe — nunca uma reserva sem a
  // trava, e nunca um laco sem fim.
  let mats = (await dbAll(db, `SELECT DISTINCT material_id FROM itens_requisicao_almoxarifado
    WHERE requisicao_id = ? AND material_id IS NOT NULL ORDER BY material_id`, [requisicaoId]))
    .map((x) => Number(x.material_id));
  for (let tentativa = 1; ; tentativa += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      return await travaPorMaterial.comLockDosMateriais(mats, fn);
    } catch (e) {
      if (!e || e.code !== 'TRAVA_INCOMPLETA' || tentativa >= TENTATIVAS_TRAVA_REQUISICAO) throw e;
      mats = [...new Set([...mats, ...e.materiais])];
    }
  }
}
const TENTATIVAS_TRAVA_REQUISICAO = 3;
/** Etapa 91 (Fase 5, F1): literal do 409 quando a requisicao ganha material novo a cada tentativa. */
const MSG_TRAVA_INCOMPLETA = 'A requisição ganhou itens enquanto era aprovada (ainda está sendo gravada); tente aprovar de novo.';

/**
 * Devolve SO as reservas que a chamada criou (perdeu o UPDATE guardado). Nao
 * `liberarReservasDaRequisicao`: ela soltaria tambem as de uma aprovacao concorrente que venceu
 * (Etapa 47, 9.7/C1). Cada uma no seu try — uma falha nao deixa as outras presas.
 */
/**
 * Etapa 336 (RN-336.07) — solta as partes que a aprovacao acabou de criar para um item cuja parte seguinte falhou. Nunca lanca.
 * @returns {Promise<Set<number|null>>} as notas (`notaDe`) das partes que NAO soltaram — os pedacos delas nao podem ser recriados.
 */
async function soltarPartesCriadas(db, user, criadas) {
  const presas = new Set();
  for (const c of criadas || []) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, c.reserva_id, null, {
        statusFinal: 'LIBERADA',
        motivo: 'Falha ao reservar o item — reserva desfeita',
        motivoMovimentacao: 'Liberação por falha na reserva da aprovação',
      });
    } catch (e) {
      console.warn('[almoxarifado-aprovar] Falha ao desfazer a parte', c.reserva_id, '—', e.message);
      presas.add(notaDe(c));
    }
  }
  return presas;
}

async function desfazerReservas(db, user, reservas = []) {
  for (const r of reservas) {
    // Etapa 336 (RN-336.06): o item com a reserva repartida por nota (`partes`) solta cada parte e recria so os pedacos cuja nota teve
    // a parte solta (a que nao soltou — W1 — segura os pedacos dela). Sem `partes`, o de hoje (uma reserva so).
    if (Array.isArray(r.partes) && r.partes.length) {
      const soltas = new Set();
      for (const p of r.partes) {
        // eslint-disable-next-line no-await-in-loop
        if (await desfazerUmaReserva(db, user, p.reserva_id)) soltas.add(notaDe(p));
      }
      for (const c of [...(r.os_convertida || []), ...(r.setor_convertida || [])]) {
        if (!soltas.has(notaDe(c))) continue; // eslint-disable-line no-continue
        // eslint-disable-next-line no-await-in-loop
        await recriarPedaco(db, user, c, 'devolvida: aprovação recusada');
      }
      continue; // eslint-disable-line no-continue
    }
    // Etapa 171 (T2, RN-171.12 b): a reserva desfeita tinha convertido reserva da OS — ela volta para a OS depois de a da
    // requisicao soltar (ou se ela ja estava solta). Se a da requisicao nao soltar (W1), nao recria: seria hold em dobro.
    // eslint-disable-next-line no-await-in-loop
    const soltou = await desfazerUmaReserva(db, user, r.reserva_id);
    // Etapa 333 (RN-333.04): + o que veio do departamento (`setor_convertida`) volta como reserva do departamento.
    if (soltou && (Array.isArray(r.os_convertida) || Array.isArray(r.setor_convertida))) {
      for (const c of [...(r.os_convertida || []), ...(r.setor_convertida || [])]) {
        // eslint-disable-next-line no-await-in-loop
        await recriarPedaco(db, user, c, 'devolvida: aprovação recusada');
      }
    }
  }
}

/**
 * Solta UMA reserva que a aprovacao criou (o corpo de `desfazerReservas` ate a 335, puxado para fora na Etapa 336 para valer por parte).
 * @returns {Promise<boolean>} `true` se soltou ou ja nao estava ATIVA; `false` na falha real (W1).
 */
async function desfazerUmaReserva(db, user, reservaId) {
  // Etapa 92 (T3, C148 (1), B438): quem venceu pode ter sido o cancelamento, que ja soltou esta reserva —
  // `liberarReserva` lancaria "Reserva liberada nao pode ser liberada" e o W1 abaixo parecia incidente
  // num desfecho certo (sonda: 5/5). Reserva que ja nao esta ATIVA: I1 e segue. A falha REAL (ativa que
  // nao solta) continua no W1. Residual declarado: soltar entre esta leitura e o liberarReserva ainda da
  // W1 (fechar exigiria o motor reconhecer "ja solta"). Descartado: reconhecer o erro pelo texto.
  // Fase 5: a leitura mora DENTRO do try — antes estava fora e uma falha nela abortava o laco, deixando
  // as reservas seguintes ATIVA. Leitura que falha vale "nao sei": segue para o liberarReserva (solta
  // se ainda ativa; se ja solta, lanca e cai no W1). Descartado: W1 + continue na falha da leitura —
  // deixaria ESTA reserva presa por uma leitura, quando o liberarReserva ainda podia solta-la.
  try {
    const atual = await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [reservaId])
      .catch(() => null);
    if (atual && atual.status !== 'ATIVA') {
      console.info(`[almoxarifado-aprovar] Reserva ${reservaId} ja estava ${atual.status} — nada a desfazer`);
      return true;
    }
    await stockService.liberarReserva(db, user, reservaId, null, {
      statusFinal: 'LIBERADA',
      motivo: 'Aprovação recusada — reserva desfeita',
      motivoMovimentacao: 'Liberação por aprovação recusada',
    });
    return true;
  } catch (relErr) {
    console.warn('[almoxarifado-aprovar] Falha ao desfazer reserva', reservaId, '—', relErr.message);
    return false;
  }
}

/** Molde: scrapDisposalService.js — nome para a trilha e para a rodada. */
const nomeDoUsuario = (user) => user?.nome || user?.email || null;

/**
 * Régua ÚNICA da segunda conferência (Etapa 28, D2): obrigatória quando há material crítico
 * AINDA NA CAIXA — separado e não entregue. Crítico com `quantidade_separada = 0` ainda não está
 * na caixa; crítico com `separado == entregue` já saiu dela (fix-round 1, F5: antes o universo era
 * "separado > 0" e um crítico já entregue continuava exigindo conferência para entregar o comum).
 * Para virar "sempre" ou "nunca" muda-se esta linha, e só ela.
 */
function conferenciaObrigatoria(itens) {
  // Etapa 99 (Fase 5, revisor 1): a caixa ARREDONDADA, acima da folga — a mesma regua da conferencia (B522) e do liberar
  // (B512). Com a diferenca crua, um resto de legado (2,0000001 - 2) exigia conferencia que a conferencia recusa ("Nenhum
  // item separado"): a fila mostrava CONFERIR e entregar, liberar, conferir e encerrar recusavam — presa.
  return (itens || []).some((i) => Number(i.material_critico) === 1 && Q.qtd(getSeparado(i) - getEntregue(i)) > 1e-9);
}

/**
 * RN-06 (Etapa 28): a barreira das DUAS saídas — `liberar-retirada` e `entregarRequisicao`.
 * Uma função só porque a Fase 2 mediu que a entrega sai direto de EM_SEPARACAO sem passar pela
 * liberação (PODE_ENTREGAR): barreira só na liberação era barreira que ninguém é obrigado a
 * passar. Lança 400 com a mensagem literal do contrato C3 quando há material crítico SEPARADO e
 * ninguém conferiu. Chamar DEPOIS da checagem de status e ANTES de qualquer escrita/baixa.
 */
function assertConferidaSeObrigatorio(reqRow, itens) {
  if (conferenciaObrigatoria(itens) && !reqRow?.conferido_por_id) {
    const err = new Error('Esta requisição tem material crítico separado e ainda não passou pela segunda '
      + 'conferência. Peça a outra pessoa do almoxarifado para conferir a separação antes de liberar ou entregar.');
    err.status = 400;
    throw err;
  }
}

/**
 * O CLAIM da segunda conferência (Etapa 28, RN-03/RN-05). Exportado e provado direto, porque é a
 * única forma determinística de provar o `NOT EXISTS` (achado 2 da Fase 2): com a D3 (rodada nova
 * limpa a conferência), o estado final da corrida separar×conferir do mesmo usuário é seguro em
 * quase toda intercalação MESMO sem ele — um teste de corrida ficaria verde com o WHERE sabotado.
 *
 * As três condições do WHERE são as três barreiras, e cada uma tem um teste com o seu nome:
 *   - `status = 'EM_SEPARACAO'`     — conferir só em separação;
 *   - `conferido_por_id IS NULL`    — uma vez só (duas conferências simultâneas: uma passa);
 *   - `NOT EXISTS (rodada do user)` — QUEM SEPAROU NÃO CONFERE, em qualquer rodada, não só a
 *                                     última. Molde: scrapDisposalService.aprovar (a barreira 3
 *                                     repetida no WHERE), pelo mesmo TOCTOU: a checagem JS em
 *                                     conferirSeparacao lê e decide, o claim escreve depois, e
 *                                     entre as duas não há lock.
 * Devolve a linha (`{ id, conferido_em }`) ou `undefined` quando nenhuma linha satisfez o WHERE.
 */
async function claimConferencia(db, requisicaoId, user) {
  return dbGet(db, `UPDATE requisicoes_almoxarifado
       SET conferido_por_id = ?, conferido_por_nome = ?, conferido_em = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status = 'EM_SEPARACAO' AND conferido_por_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM separacoes_requisicao_almoxarifado s
                        WHERE s.requisicao_id = requisicoes_almoxarifado.id AND s.usuario_id = ?)
     RETURNING id, conferido_em`, [user.id, nomeDoUsuario(user), requisicaoId, user.id]);
}

/**
 * Segunda conferência da separação (Etapa 28, Task 2). Conferir é ato com dono (RN-05): exige
 * `user.id` — a régua da RN-01, sem `|| null` silencioso. A checagem "quem separou não confere"
 * (RN-03) aparece DUAS vezes de propósito: aqui em JS, pela MENSAGEM (diz ao operador qual rodada
 * ele registrou), e dentro do WHERE de `claimConferencia`, pela GARANTIA. Se a checagem JS sair,
 * o WHERE ainda segura — só a mensagem piora (403 com rodada vira 409 genérico).
 */
async function conferirSeparacao(db, requisicaoId, user) {
  if (!user?.id) {
    const err = new Error('Conferência exige usuário identificado');
    err.status = 400;
    throw err;
  }

  const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!reqRow) {
    const err = new Error('Requisição não encontrada');
    err.status = 404;
    throw err;
  }
  if (reqRow.status !== 'EM_SEPARACAO') {
    const err = new Error(`Só é possível conferir uma requisição em separação (situação: ${rotuloDoStatus(reqRow.status)})`);
    err.status = 400;
    throw err;
  }

  // Etapa 99 (T2, C200, B522): conta a CAIXA (separado - entregue), a regua do liberar (B512). O separado e acumulado e
  // nao desce na entrega: separou 2, entregou 2, `separar []` -> EM_SEPARACAO com a caixa vazia, e a conferencia atestava
  // nada. O ROUND tira o resto de ponto flutuante entre a folga e meia unidade da precisao (2,0000001 - 2).
  const separados = await dbGet(db,
    'SELECT COUNT(*) AS n FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? AND quantidade_separada > 0'
    + '\n    AND ROUND(COALESCE(quantidade_separada, 0) - COALESCE(quantidade_entregue, quantidade_atendida, 0), 6) > 1e-9',
    [requisicaoId]);
  if (!separados || Number(separados.n) === 0) {
    const err = new Error('Nenhum item separado');
    err.status = 400;
    throw err;
  }

  // RN-03, pela mensagem: QUALQUER rodada do usuário, não só a última (a separação acumula, e
  // comparar só com o último separador deixaria quem separou primeiro conferir a própria caixa).
  const rodada = await dbGet(db,
    'SELECT id FROM separacoes_requisicao_almoxarifado WHERE requisicao_id = ? AND usuario_id = ? ORDER BY id ASC LIMIT 1',
    [requisicaoId, user.id]);
  if (rodada) {
    const err = new Error(`Quem separou não confere: você registrou a rodada de separação #${rodada.id} desta requisição. `
      + 'A segunda conferência tem de ser de outra pessoa.');
    err.status = 403;
    throw err;
  }

  const claim = await claimConferencia(db, requisicaoId, user);
  if (!claim) {
    const err = new Error('Esta requisição não pode ser conferida agora: já foi conferida, saiu de EM_SEPARACAO, '
      + 'ou você separou uma rodada dela — outra pessoa (ou outra aba sua) agiu enquanto esta tela estava aberta. '
      + 'Recarregue e confira o estado atual.');
    err.status = 409;
    throw err;
  }

  // RN-08: rastro pós-escrita, best-effort (Etapa 19: falha de log não desfaz o ato).
  try {
    await registrarAuditoria(db, {
      entidade: 'requisicao',
      entidade_id: Number(requisicaoId),
      acao: 'CONFERENCIA_SEPARACAO',
      usuario_id: user.id,
      usuario_nome: nomeDoUsuario(user),
      dados_novos: { conferido_por_id: user.id, conferido_por_nome: nomeDoUsuario(user) },
    });
  } catch (e) {
    console.warn(`[almoxarifado-conferencia] Falha ao auditar a conferência da requisição ${requisicaoId}: ${e.message}`);
  }

  return {
    success: true,
    conferencia: { usuario_id: user.id, usuario_nome: nomeDoUsuario(user), em: claim.conferido_em },
  };
}

/** Etapa 63 (RN-03): as substituicoes da origem separada, com os codigos, para o detalhe. */
/**
 * Etapa 255 (RN-255.01, B1598): o projeto de cada requisicao da fila — o gravado nela; sem ele, o da OS cadastrada (nenhuma tela grava
 * `requisicoes_almoxarifado.projeto_id`: o projeto chega pela OS). Duas consultas a parte (sem N+1), fora da consulta da fila: `projetos` e
 * `ordens_servico` sao tabelas core: ausentes, ou sem a coluna lida (o harness de testes, e as ~25 suites que criam `ordens_servico` sem
 * `projeto_id` — Fase 2), so tiram o projeto/nome. Conferido por PRAGMA antes de ler (nao por mensagem de erro): outro erro sobe.
 * Devolve Map(requisicao_id -> { projeto_id, projeto_nome }).
 */
async function tabelaTemColunas(db, tabela, colunas) {
  const cols = new Set((await dbAll(db, `PRAGMA table_info(${tabela})`)).map((c) => c.name));
  return colunas.every((c) => cols.has(c));
}
async function lerProjetosDaFila(db, reqs) {
  const idDe = (v) => (v ? Number(v) : null);
  const projetoDe = new Map(reqs.map((r) => [r.id, idDe(r.projeto_id)]));
  const semProjeto = reqs.filter((r) => !idDe(r.projeto_id) && idDe(r.os_id));
  const osIds = [...new Set(semProjeto.map((r) => idDe(r.os_id)))];
  if (osIds.length && await tabelaTemColunas(db, 'ordens_servico', ['id', 'projeto_id'])) {
    // Etapa 295 (D (294) 2, RN-295.01, B1699): o projeto da OS so quando e do MESMO cliente da OS (e existe) — a regua da 260
    // (`projetosAux.projetoDaOsSql`), a do formulario, da criacao e do detalhe. Antes lia `os.projeto_id` cru: a OS do cliente A apontando um
    // projeto de B punha a requisicao no projeto de B na Fila (texto e filtro) enquanto as outras telas diziam "sem projeto".
    const { projetoDaOsSql } = require('./projetosAux');
    const oss = await dbAll(db, `SELECT os.id, ${await projetoDaOsSql(db, 'os')} AS projeto_id FROM ordens_servico os
      WHERE os.id IN (${osIds.map(() => '?').join(',')})`, osIds);
    const daOs = new Map(oss.map((o) => [Number(o.id), idDe(o.projeto_id)]));
    for (const r of semProjeto) projetoDe.set(r.id, daOs.get(idDe(r.os_id)) || null);
  }
  const pids = [...new Set([...projetoDe.values()].filter((v) => v))];
  const nomes = new Map();
  if (pids.length && await tabelaTemColunas(db, 'projetos', ['id', 'nome'])) {
    const ps = await dbAll(db, `SELECT id, nome FROM projetos WHERE id IN (${pids.map(() => '?').join(',')})`, pids);
    for (const p of ps) nomes.set(Number(p.id), p.nome || null);
  }
  return new Map(reqs.map((r) => {
    const pid = projetoDe.get(r.id) || null;
    return [r.id, { projeto_id: pid, projeto_nome: pid ? (nomes.get(pid) || null) : null }];
  }));
}

/**
 * Etapa 294 (D (260) 2, RN-294.05, B1698): o projeto do DETALHE da requisicao — o gravado na requisicao; sem ele, o da OS cadastrada
 * (`projeto_da_os`) SO quando o projeto e do mesmo cliente da OS: a regua da Etapa 260 (`projetosAux.projetoDaOsSql` — a do formulario e da
 * conferencia da criacao; Fase 2 da 294, achado 1: a regua da Fila, `lerProjetosDaFila`, nao conferia o cliente e diria o projeto de outro
 * cliente que a criacao e a entrega ignoram — desde a Etapa 295, D (294) 2, a Fila usa a mesma regua). Aditivo: `projeto_id` do detalhe continua o gravado. Projeto que nao existe mais (ou sem a
 * tabela/coluna): `projeto_nome` null. So leitura; nunca derruba o detalhe (erro inesperado: sem projeto, registrado no log).
 */
async function projetoDoDetalhe(db, reqRow) {
  try {
    let pid = reqRow.projeto_id ? Number(reqRow.projeto_id) : null;
    const daOs = !pid;
    if (!pid && reqRow.os_id && await tabelaTemColunas(db, 'ordens_servico', ['id'])) {
      const { projetoDaOsSql } = require('./projetosAux');
      const os = await dbGet(db, `SELECT ${await projetoDaOsSql(db, 'os')} AS pid FROM ordens_servico os WHERE os.id = ?`, [reqRow.os_id]);
      pid = os && os.pid ? Number(os.pid) : null;
    }
    let nome = null;
    if (pid && await tabelaTemColunas(db, 'projetos', ['id', 'nome'])) {
      const p = await dbGet(db, 'SELECT nome FROM projetos WHERE id = ?', [pid]);
      nome = (p && p.nome) || null;
    }
    return { projeto_nome: nome, projeto_da_os: !!nome && daOs };
  } catch (e) {
    console.error('[almoxarifado] projeto do detalhe da requisicao:', e.message);
    return { projeto_nome: null, projeto_da_os: false };
  }
}

/** Etapa 255 (RN-255.02): o caminho da origem separada na arvore da coleta ('ALM / pai / endereco'), ou null. */
function caminhoDaOrigem(arvore, origemId) {
  if (!origemId || !arvore) return null;
  const { segmentos } = sugestaoDeColeta.caminhoDaLocalizacao(arvore, origemId);
  return segmentos.length ? segmentos.join(' / ') : null;
}

/**
 * Etapa 64 — a fila de separação do almoxarife. SÓ LEITURA: não muda regra de separar/entregar, e de
 * propósito NÃO chama `verificarBloqueioLiberacao` (ela ESCREVE: muda status e notifica). Uma consulta
 * de requisições + UMA de itens (sem N+1) + uma de separadores.
 *
 * `etapas` (Fase 2: uma etapa só escondia as outras):
 *  - SEPARAR           — em PODE_SEPARAR e algum item SEPARÁVEL AGORA (maxSeparar > 0; o pendente
 *                        sozinho punha no topo requisição aguardando compra que o separar recusa);
 *  - AGUARDANDO_SALDO  — algum item com pendente e nada separável (falta estoque);
 *  - CONFERIR          — material crítico separado sem conferência, em EM_SEPARACAO (o claim só confere ali);
 *  - REABRIR_SEPARACAO — o mesmo fora de EM_SEPARACAO (a conferência e a entrega recusam; separar de novo reabre);
 *  - ENTREGAR          — em PODE_ENTREGAR, algo separado e não entregue, sem conferência pendente;
 *  - APROVACAO_VALOR   — no lugar de SEPARAR/ENTREGAR quando a requisição precisa de aprovação de valor e não
 *                        tem (pelo que está GRAVADO — a avaliação ao vivo continua sendo a do separar/entregar).
 */
// Etapa 395 (D (371) 3, B1952): a Fila inteira dentro do memo das previas (so le).
function listarFilaSeparacao(db, user, opcoes = {}) {
  return comMemoDasPrevias(() => listarFilaSeparacaoSemMemo(db, user, opcoes));
}
async function listarFilaSeparacaoSemMemo(db, user, opcoes = {}) {
  const statusFila = [...new Set([...PODE_SEPARAR, ...PODE_ENTREGAR])];
  // Etapa 189 (T1, RN-189.01): o filtro opcional por requisicao SO acrescenta este AND — a consulta de itens, a ordem do pedido (B821),
  // a divisao e a leitura da coleta ficam iguais. Por requisicao, o resultado so depende das linhas dela e dos dados globais.
  const porRequisicao = opcoes.requisicaoId != null;
  const reqs = await dbAll(db, `SELECT r.id, r.numero, r.status, r.urgencia, r.data_necessidade, r.solicitante_nome,
      r.setor, r.created_at, r.conferido_por_id, r.requer_aprovacao_valor, r.data_aprovacao_valor,
      r.projeto_id, r.os_id -- Etapa 255 (RN-255.01): o projeto da requisicao (senao o da OS) para o filtro da tela
    FROM requisicoes_almoxarifado r
    WHERE COALESCE(r.ativo, 1) = 1 AND r.status IN (${statusFila.map(() => '?').join(',')})${porRequisicao ? ' AND r.id = ?' : ''}`,
  porRequisicao ? [...statusFila, opcoes.requisicaoId] : statusFila);
  if (!reqs.length) return [];
  const ids = reqs.map((r) => r.id);
  const marcas = ids.map(() => '?').join(',');
  const itens = await dbAll(db, `SELECT ir.*, ma.codigo as material_codigo, ma.nome as material_nome, ma.unidade,
      ma.material_critico, ma.ativo as material_ativo, ma.controle_lote, ma.controle_serie, -- Etapa 274 (RN-274.05): o teto le a mais so sem serie; Etapa 197 (T1, RN-197.12): a dica diz o que a entrega faz com o lote
      ${Q.qtdSql(`${disponivelSql('ma')} + ${RESERVADO_PARA_ITEM_SQL}`)} as saldo_disponivel,
      ${RESERVADO_PARA_ITEM_SQL} as reservado_para_item,
      ${caixaSemReservaSql('ir.material_id', 'AND ix.id <> ir.id')} as caixa_outros,
      ${permiteNegativoSql('ma')} as motor_permite_negativo, -- Etapa 98 (T3): a regra do motor para o entregavel
      ${loteImpedidoSql('ma')} as lote_impedido, -- Etapa 205 (B1368, RN-205.09): so o teto de separacao o desconta
      lsep.codigo as origem_separacao_codigo, ltsep.codigo as lote_separacao_codigo
    FROM itens_requisicao_almoxarifado ir
    JOIN materiais_almoxarifado ma ON ir.material_id = ma.id
    LEFT JOIN localizacoes_almoxarifado lsep ON lsep.id = ir.origem_separacao_id
    LEFT JOIN lotes_almoxarifado ltsep ON ltsep.id = ir.lote_separacao_id
    WHERE ir.requisicao_id IN (${marcas})
    ORDER BY ir.requisicao_id, ir.id`, ids); // Etapa 127 (B821): a ordem do pedido, a da divisao
  await anotarPartesDaSeparacao(db, itens); // Etapa 377 (D (270) 3, RN-377.08): as outras prateleiras da caixa, como no detalhe
  const separadores = await dbAll(db, `SELECT requisicao_id, usuario_id, MAX(usuario_nome) as usuario_nome
    FROM separacoes_requisicao_almoxarifado WHERE requisicao_id IN (${marcas})
    GROUP BY requisicao_id, usuario_id`, ids);
  const podeConferirPerfil = can(user, 'conferir_separacao');
  const projetosDaFila = await lerProjetosDaFila(db, reqs); // Etapa 255 (RN-255.01, B1598)
  // Etapa 188 (T2): a sugestao de coleta — lida UMA vez para a fila inteira (sem N+1), sem trava (RN-188.07, B1250).
  const dadosColeta = await lerDadosDaColeta(db, itens);
  // Etapa 206 (Fase 5, R1, B1395): o teto do entregavel pela regua da conferencia da entrega (`tetoDaEntregaPeloLote`, o mesmo do
  // detalhe) — so os itens com saldo em lote impedido leem algo a mais.
  // Etapa 251 (RN-251.10/11): com a regua da origem da separacao (lote impedido ou com peca presa que nao cobre a parte — a parte nao conta).
  const tetosLote = new Map();
  const lotePresoDaFila = memoLotesComPecaPresa(db);
  for (const i of itens) {
    // Etapa 274 (RN-274.01/05): sem lote impedido, so o material com controle de lote e sem serie le a mais (o gatilho da E2, dentro de
    // `tetoDaEntregaPeloLote`); antes a Fila pulava todo item sem lote impedido.
    if (!(num(i.lote_impedido) > Q.QTD_FOLGA) && !(Number(i.controle_lote) === 1 && Number(i.controle_serie) !== 1)) continue;
    // eslint-disable-next-line no-await-in-loop
    const t = await tetoDaEntregaPeloLote(db, i, await origemDaSeparacaoNaoServe(db, i, lotePresoDaFila));
    if (t !== null) tetosLote.set(i.id, t);
  }
  const coletaPendente = new Map(); // Etapa 266: requisicao -> o que a dica precisa, calculada depois da ordem
  const fila = [];
  for (const r of reqs) {
    const doReq = itens.filter((i) => i.requisicao_id === r.id);
    const podeSep = PODE_SEPARAR.includes(r.status);
    // Fase 5: avaliacao de valor AO VIVO pela parte SO-LEITURA (avaliarRequisicaoValor) — o gravado nunca
    // coincide com um status separavel (quem grava o flag muda o status junto), e o risco real era o
    // limite baixar ou o custo subir depois: a fila dizia Separar e o separar recusava com 403.
    // eslint-disable-next-line no-await-in-loop
    // Etapa 94 (T2, B457): o mesmo predicado da porta — com material na caixa (ou fora dos seis status com seta
    // para AGUARDANDO_APROVACAO_VALOR) a alcada nao vale mais e a fila nao a mostra. Antes dizia "Aguardando
    // aprovacao de valor" numa requisicao em separacao, pronta ou parcialmente atendida (C165).
    const avaliacaoValor = (r.data_aprovacao_valor || !alcadaDeValorAindaVale(r.status, doReq))
      ? null : await valueApprovalService.avaliarRequisicaoValor(db, r.id);
    const bloqueioValor = !!(avaliacaoValor && avaliacaoValor.requer_aprovacao_valor);
    // Etapa 95 (T1, B472): o separavel e o TETO da porta (tetoSeparacao), nao mais o disponivel + reserva — a fila
    // dizia "Separar 2" com os 4 fisicos na caixa (C169) e a porta recusava.
    // Etapa 127 (RN-10..RN-14; B819, B820): DIVIDIDO entre os itens do mesmo material desta requisicao, na ordem do pedido
    // (dividirSeparavel) — o numero que a porta aceita. A 95 dizia "cada item mostra o seu teto (itens do mesmo material nao sao
    // divididos na linha)": com 4 livres e dois itens de 4 a fila prometia 4 e 4 e a porta recusava o segundo.
    // Etapa 114 (Fase 5, M1): material inativo — separavel e entregavel 0, o numero da porta e do detalhe (RN-08);
    // antes a fila punha "Separar 2"/"Entregar 2" no topo e a porta recusava (E3 / o motor).
    const divididos = dividirSeparavel(doReq.map((i) => {
      const separa = podeSep && !materialInativo.materialInativo(i.material_ativo);
      return {
        id: i.id, material_id: i.material_id, pendente: pendenteSeparacao(i),
        // Etapa 205 (RN-205.09): o teto sem o saldo de lote impedido — o mesmo numero da porta. O `entregavel` e o `disponivel` da
        // linha ficavam como hoje (B1374); desde a Etapa 206 o `entregavel` tambem desconta (B1390), o `disponivel` nao.
        teto: separa ? tetoSeparacao(num(i.saldo_disponivel) - num(i.lote_impedido) - num(i.reservado_para_item), i.reservado_para_item,
          getSeparado(i) - getEntregue(i), i.caixa_outros) : 0,
        propria: separa ? reservaPropriaSeparavel(i.reservado_para_item, getSeparado(i) - getEntregue(i)) : 0,
      };
    }));
    const linhas = doReq.map((i) => {
      const aSeparar = pendenteSeparacao(i);
      const inativo = materialInativo.materialInativo(i.material_ativo);
      const separavel = divididos.get(i.id) || 0;
      return {
        item_id: i.id, material_id: i.material_id, material_codigo: i.material_codigo, material_nome: i.material_nome,
        unidade: i.unidade, a_separar: aSeparar, separavel, a_entregar: Q.qtd(Math.max(0, getSeparado(i) - getEntregue(i))),
        // Fase 5 (critico): a separacao NAO reserva — o separado de A pode ter saido por B. Entregavel agora
        // e o separado limitado ao disponivel; sem isso a fila dizia "Entregar" e a entrega recusava.
        // Etapa 96 (Fase 2, I5): a caixa e uma diferenca — arredondada (separa 0,3, entrega 0,1 -> 0,2, nao 0.1999…).
        // Etapa 98 (T3, B509): o disponivel e o que o MOTOR deixa sair (entregavelPeloMotor) — com o disponivel do
        // material negativo, 0 e a etapa vira AGUARDANDO_SALDO; antes a fila dizia ENTREGAR e o motor recusava tudo.
        // Etapa 206 (B1390, RN-206.11): menos o saldo de lote impedido — o numero da porta (a entrega recusa o que so ele cobre).
        entregavel: inativo ? 0 : Q.qtd(Math.min(Math.max(0, getSeparado(i) - getEntregue(i)), Math.max(0, entregavelPeloMotor(
          num(i.saldo_disponivel) - num(i.reservado_para_item), i.reservado_para_item, Number(i.motor_permite_negativo) === 1)
          - num(i.lote_impedido)), tetosLote.has(i.id) ? tetosLote.get(i.id).teto : Infinity)),
        disponivel: Q.qtd(num(i.saldo_disponivel)), origem_separacao_codigo: i.origem_separacao_codigo || null,
        // Etapa 377 (D (270) 3, RN-377.08, B1867): de onde a caixa foi separada, prateleira a prateleira com a quantidade de cada (a da
        // origem primeiro, depois as outras partes, a mesma conta do detalhe). So leitura: o "a entregar" e o entregavel nao mudam.
        separado_de: separadoDe(i),
        // Etapa 255 (RN-255.02): o caminho da origem na arvore (o formato do pegar_em.caminho) — o filtro de localizacao da tela.
        origem_separacao_caminho: caminhoDaOrigem(dadosColeta.arvore, i.origem_separacao_id),
        // Etapa 227 (B1502, RN-227.09): o impedido do material (o numero do extrato) — a tela diz "disponivel 10 (6 em lote impedido)".
        lote_impedido: Q.qtd(Math.max(0, num(i.lote_impedido))),
        lote_separacao_codigo: i.lote_separacao_codigo || null, material_critico: Number(i.material_critico) === 1,
        // Etapa 197 (T1, RN-197.12, B1328): o CADASTRO do material (nao o saldo em lote) — com controle, o automatico da entrega
        // baixa do lote que vence primeiro (RN-197.01); sem, nao escolhe lote (B204). A dica da fila (coletaTexto) muda a frase por ele.
        controle_lote: Number(i.controle_lote) === 1,
      };
    });
    // Etapa 251 (RN-251.05; C489): os irmaos do mesmo material dividem o automatico do lote, na ordem do pedido (a conta da conferencia e da
    // tela). Antes cada um mostrava o teto dele sozinho e a entrega dos dois juntos recusava sem baixar.
    const divididoLote = dividirTetoDoLote(linhas.map((l) => ({ id: l.item_id, material_id: l.material_id, entregavel: l.entregavel,
      teto: tetosLote.has(l.item_id) ? tetosLote.get(l.item_id).teto : null,
      proprio: tetosLote.has(l.item_id) ? tetosLote.get(l.item_id).proprio : null })));
    // Etapa 283 (Fase 5, T6): e as baixas automaticas em sequencia, como a porta as simula (o lote so na prateleira bloqueada).
    // eslint-disable-next-line no-await-in-loop
    await dividirAteABloqueadaNaFila(db, doReq, divididoLote);
    // Etapa 391 (D (390) 2, B1938; RN-391.05..08): os irmaos que a padrao bloqueada pode recusar juntos, conferidos pela previa da entrega.
    // Antes cada um mostrava o numero dele sozinho (aceito) e os dois juntos a entrega recusava (sonda da 390: 2 de 59 requisicoes).
    // eslint-disable-next-line no-await-in-loop
    if (PODE_ENTREGAR.includes(r.status)) await conferirIrmaosNaFilaPelaPrevia(db, r.id, doReq, divididoLote);
    for (const l of linhas) l.entregavel = divididoLote.get(l.item_id);

    const etapas = [];
    if (podeSep && linhas.some((l) => l.separavel > 1e-9)) etapas.push(bloqueioValor ? 'APROVACAO_VALOR' : 'SEPARAR');
    if (podeSep && linhas.some((l) => l.a_separar > 1e-9 && l.separavel <= 1e-9)) etapas.push('AGUARDANDO_SALDO');
    // Etapa 94 (T2, B460): o legado com tudo na caixa num status pre-separacao sumia da fila (nada a separar,
    // e *_RESERVADA fora de PODE_ENTREGAR). O gesto que a porta aceita e "Iniciar Separacao" sem quantidade.
    if (podeSep && separacaoAReabrir(r.status, doReq) && !etapas.includes('SEPARAR')) etapas.push('RETOMAR_SEPARACAO');
    const conferenciaPendente = conferenciaObrigatoria(doReq) && !r.conferido_por_id;
    // Fase 5 (critico): REABRIR so onde separar de novo e possivel (PODE_SEPARAR); em PRONTA_PARA_RETIRADA nao
    // ha transicao de volta — CONFERENCIA_SEM_SAIDA, nao acionavel (o administrador resolve).
    if (conferenciaPendente) {
      etapas.push(r.status === 'EM_SEPARACAO' ? 'CONFERIR'
        : PODE_SEPARAR.includes(r.status) ? 'REABRIR_SEPARACAO' : 'CONFERENCIA_SEM_SAIDA');
    }
    if (PODE_ENTREGAR.includes(r.status) && linhas.some((l) => l.a_entregar > 1e-9) && !conferenciaPendente) {
      if (linhas.some((l) => l.entregavel > 1e-9)) {
        if (!etapas.includes('APROVACAO_VALOR')) etapas.push(bloqueioValor ? 'APROVACAO_VALOR' : 'ENTREGAR');
      } else if (!etapas.includes('AGUARDANDO_SALDO')) {
        etapas.push('AGUARDANDO_SALDO');
      }
    }
    if (!etapas.length) continue;
    // Etapa 188 (T2): a dica de onde pegar e a ordem de coleta. So ACRESCENTA — `linhas` continua na ordem do pedido (B821).
    // Emenda M4: com a alcada de valor barrando, nada de "Pegar em" (o separar recusaria).
    // Etapa 266 (RN-266.10, B1628): calculada DEPOIS de ordenar a fila (abaixo), na ordem dela — o que foi indicado as requisicoes da
    // frente desconta para as de tras. Antes cada requisicao via as prateleiras inteiras e duas do mesmo material recebiam a mesma.
    const itensDaColeta = bloqueioValor ? null : {
      itens: doReq.map((i) => ({
        item_id: i.id, material_id: i.material_id, material_codigo: i.material_codigo, separavel: divididos.get(i.id) || 0,
        origem_separacao_id: i.origem_separacao_id, lote_separacao_id: i.lote_separacao_id,
        // Etapa 196: a parte da origem (so serve ao "> 0" de sugestaoDeColeta; com origem, parte > 0 sse caixa > 0 — NO-OP declarado).
        separado_pendente: parteDaOrigem(i),
      })),
    };
    const quemSeparou = separadores.filter((s) => s.requisicao_id === r.id)
      .map((s) => ({ id: s.usuario_id, nome: s.usuario_nome }));
    fila.push({
      id: r.id, numero: r.numero, status: r.status, urgencia: r.urgencia, data_necessidade: r.data_necessidade || null,
      solicitante_nome: r.solicitante_nome, setor: r.setor, created_at: r.created_at,
      ...projetosDaFila.get(r.id),
      etapas, acionavel: etapas.some((e) => ['SEPARAR', 'CONFERIR', 'REABRIR_SEPARACAO', 'RETOMAR_SEPARACAO', 'ENTREGAR'].includes(e)),
      conferencia_pendente: conferenciaPendente, separadores: quemSeparou,
      posso_conferir: conferenciaPendente && r.status === 'EM_SEPARACAO' && podeConferirPerfil
        && !quemSeparou.some((s) => Number(s.id) === Number(user?.id)),
      itens: linhas.filter((l) => l.a_separar > 1e-9 || l.a_entregar > 1e-9),
      ordem_coleta: [],
    });
    coletaPendente.set(r.id, { itensDaColeta, linhas });
  }
  // Ordem (RN-02): o que dá para fazer agora primeiro; depois a prioridade (compararPrioridade).
  fila.sort((a, b) => (Number(b.acionavel) - Number(a.acionavel)) || compararPrioridade(a, b));
  // Etapa 266 (RN-266.10/11): a dica na ordem da Fila, com um acumulador so (`jaIndicado`, mutado por sugerirColeta).
  // Fase 5 (achado 1): antes, o sugerido as PLANEJADAS de cada requisicao (presas a origem, RN-188.01a; nao dependem das outras): quem nao e
  // planejada desconta as das outras requisicoes, da frente e de tras — senao a da frente levava a origem da planejada de tras e a separacao
  // dela era recusada, com outra prateleira livre.
  const planejadasPorReq = new Map();
  const planejadasTotal = { porPar: new Map(), porLote: new Map() };
  const somar = (dst, src, s = 1) => { for (const [k, q] of src) dst.set(k, (Number(dst.get(k)) || 0) + s * q); };
  for (const f of fila) {
    const { itensDaColeta } = coletaPendente.get(f.id);
    if (!itensDaColeta) continue;
    const p = sugestaoDeColeta.sugerirColeta({ ...itensDaColeta, ...dadosColeta }).planejadas;
    planejadasPorReq.set(f.id, p);
    somar(planejadasTotal.porPar, p.porPar); somar(planejadasTotal.porLote, p.porLote);
  }
  const planejadasDasOutras = (id) => {
    const p = planejadasPorReq.get(id);
    if (!p) return planejadasTotal;
    const r = { porPar: new Map(planejadasTotal.porPar), porLote: new Map(planejadasTotal.porLote) };
    somar(r.porPar, p.porPar, -1); somar(r.porLote, p.porLote, -1);
    return r;
  };
  const jaIndicado = { porPar: new Map(), porLote: new Map() };
  for (const f of fila) {
    const { itensDaColeta, linhas } = coletaPendente.get(f.id);
    const coleta = itensDaColeta ? sugestaoDeColeta.sugerirColeta({ ...itensDaColeta, ...dadosColeta, jaIndicado, planejadasDeOutras: planejadasDasOutras(f.id) }) : null;
    for (const l of linhas) {
      const s = coleta && coleta.porItem.get(l.item_id);
      l.pegar_em = s ? s.pegar_em : null;
      l.pegar_em_aviso = s ? s.pegar_em_aviso : null;
      l.pegar_em_alerta = sugestaoDeColeta.alertaDeRetencao(l.pegar_em, dadosColeta.material.get(Number(l.material_id)));
    }
    f.ordem_coleta = coleta ? coleta.ordem_coleta : [];
  }
  return fila;
}

/**
 * Etapa 189 (T1, RN-189.01; B1260): a sugestao de coleta de UMA requisicao — o recorte que a fila devolve para ela, pelo mesmo codigo
 * (listarFilaSeparacao; desde a Etapa 266 a fila inteira, RN-266.13). A janela de separacao le isto para pre-selecionar o "Sai de". So leitura, sem trava.
 * Requisicao ativa fora da fila (sem etapa) -> itens [] e ordem_coleta []. Inexistente, inativa ou id nao inteiro -> 404.
 */
async function sugestaoDeColetaDaRequisicao(db, user, requisicaoId) {
  const naoAchou = () => Object.assign(new Error('Requisição não encontrada'), { status: 404 });
  // O id e conferido ANTES do SQL: 'abc' viraria NaN no bind.
  if (!/^\d+$/.test(String(requisicaoId))) throw naoAchou();
  const id = Number(requisicaoId);
  const r = await dbGet(db, 'SELECT id FROM requisicoes_almoxarifado WHERE id = ? AND COALESCE(ativo, 1) = 1', [id]);
  if (!r) throw naoAchou();
  // Etapa 266 (RN-266.13, B1630): a fila INTEIRA — a dica de uma requisicao depende das que estao na frente dela (RN-266.10). A RN-189.01
  // ("por requisicao, so as linhas dela e os dados globais") deixou de valer; o filtro `requisicaoId` continua aceito e nao e mais usado aqui.
  const fila = await listarFilaSeparacao(db, user);
  const daReq = fila.find((f) => Number(f.id) === id);
  if (!daReq) return { requisicao_id: id, itens: [], ordem_coleta: [] };
  return {
    requisicao_id: id,
    itens: daReq.itens.map((l) => ({
      item_id: l.item_id, separavel: l.separavel, pegar_em: l.pegar_em, pegar_em_aviso: l.pegar_em_aviso,
      pegar_em_alerta: l.pegar_em_alerta,
    })),
    ordem_coleta: daReq.ordem_coleta,
  };
}

/**
 * Etapa 74 (T0, D3/B369) — QUEM É PRIMEIRO, uma função só. Extraída da ordem da fila de separação da 64
 * (que continua igual: a fila soma o "acionável" na frente) e usada também pela reserva na chegada
 * (reservaChegadaService): a fila e a reserva não podem discordar sobre quem leva o material.
 * Urgência (UPPER — há legado em minúsculo: CRITICO 1, URGENTE 2, o resto 3) → data de necessidade
 * (sem data por último) → a mais ANTIGA primeiro (FIFO) → id.
 * `a`/`b`: { urgencia, data_necessidade, created_at, id }.
 */
const RANK_URGENCIA = { CRITICO: 1, URGENTE: 2 };
function compararPrioridade(a, b) {
  const rank = (x) => RANK_URGENCIA[String(x.urgencia || '').toUpperCase()] || 3;
  const dataNec = (x) => (x.data_necessidade ? String(x.data_necessidade) : null);
  return (rank(a) - rank(b))
    || ((dataNec(a) === null) - (dataNec(b) === null))
    || String(dataNec(a) || '').localeCompare(String(dataNec(b) || ''))
    || String(a.created_at || '').localeCompare(String(b.created_at || ''))
    || (a.id - b.id);
}

async function listarSubstituicoes(db, requisicaoId) {
  return dbAll(db, `SELECT s.id, s.item_id, s.material_id, m.codigo as material_codigo, s.quantidade,
      lp.codigo as planejada_codigo, ltp.codigo as planejada_lote, ls.codigo as saiu_codigo, lts.codigo as saiu_lote,
      s.automatica, s.motivo, s.usuario_nome, s.created_at as em, COALESCE(s.momento, 'ENTREGA') as momento
    FROM substituicoes_origem_requisicao s
    JOIN materiais_almoxarifado m ON m.id = s.material_id
    LEFT JOIN localizacoes_almoxarifado lp ON lp.id = s.localizacao_planejada_id
    LEFT JOIN lotes_almoxarifado ltp ON ltp.id = s.lote_planejado_id
    LEFT JOIN localizacoes_almoxarifado ls ON ls.id = s.localizacao_saida_id
    LEFT JOIN lotes_almoxarifado lts ON lts.id = s.lote_saida_id
    WHERE s.requisicao_id = ? ORDER BY s.id`, [requisicaoId]);
}

/** Rodadas de separação de uma requisição, em ordem (Etapa 28, RN-02/RN-09). */
async function listarSeparacoes(db, requisicaoId) {
  const rows = await dbAll(db, `SELECT id, usuario_id, usuario_nome, itens_tocados, itens_json, created_at
    FROM separacoes_requisicao_almoxarifado WHERE requisicao_id = ?
    ORDER BY created_at ASC, id ASC`, [requisicaoId]);
  return rows.map((r) => {
    let itens = [];
    try { itens = r.itens_json ? JSON.parse(r.itens_json) : []; } catch (e) { itens = []; }
    return {
      id: r.id,
      usuario_id: r.usuario_id,
      usuario_nome: r.usuario_nome,
      itens_tocados: r.itens_tocados,
      itens,
      created_at: r.created_at,
    };
  });
}

/**
 * Etapa 28 (Task 1): a separação passa a ter DONO. `user` é obrigatório (RN-01): sem `user.id`
 * a operação não acontece — não é um `|| null` silencioso, porque a rodada é a base da barreira
 * "quem separou não confere" (RN-03), e rodada sem dono é barreira furada.
 *
 * A separação ACUMULA (soma sobre quantidade_separada), então cada chamada com ≥1 item efetivo
 * vira UMA linha append-only em `separacoes_requisicao_almoxarifado` (RN-02). Rodada sem item
 * efetivo (`[]`, quantidades 0, item inexistente) não gera linha — mas o UPDATE de status para
 * EM_SEPARACAO continua INCONDICIONAL, como sempre foi: "Iniciar Separação" com quantidades
 * zeradas é caminho real da tela.
 *
 * Rodada com item efetivo LIMPA a segunda conferência (RN-07, D3): a conferência atesta o
 * conteúdo de uma caixa; se a caixa mudou, precisa ser atestada de novo. A conferência apagada
 * vai para `dados_anteriores` da auditoria. A limpeza é um COMPARE-AND-CLEAR (fix-round 1, F4):
 * relê `conferido_por_id` e só limpa se a linha ainda for a relida; se alguém conferiu no meio,
 * relê e repete (máx. 3). Antes era "releitura imediatamente antes do UPDATE", que só encolhia a
 * janela — a conferência que entrasse nela era apagada com `dados_anteriores: null`.
 *
 * Tudo ou nada (fix-round 1, F1): TODAS as entradas são validadas antes da primeira escrita. O
 * laço antigo gravava item a item e lançava 400 no meio, deixando `quantidade_separada` alterada
 * sem rodada — sem dono, sem trilha, e sem limpar a conferência de uma caixa que mudou.
 */
/**
 * Etapa 58/59 — a regra ÚNICA de "este item pode sair desta origem/lote nesta quantidade", usada
 * pela entrega e pela separação. Lança com a mensagem SEM o prefixo do material (quem chama prefixa).
 * `pedidoPorOrigem` acumula o que a mesma chamada já pediu do mesmo material/origem/lote.
 * Etapa 198 (RN-198.01, B1330/B1334): `outras` ({ q, numeros }, de `parteGuardadaDeOutras`) — a parte guardada das OUTRAS caixas
 * vivas no par. So a separacao com endereco passa; a entrega nao passa (B1333: comportamento de antes, bit a bit). Precedencia: se o
 * fisico sozinho nao cobre, a literal de antes; se cobre e o que sobra depois das outras nao, a C1 com a conta e os numeros.
 */
async function checarOrigemItem(db, item, { origemId, loteId, lidoNorm }, qty, pedidoPorOrigem, outras = null, entrega = null) {
  if (lidoNorm && !origemId) {
    throw Object.assign(new Error('Para confirmar a origem pela leitura, informe a localização de origem'), { status: 400 });
  }
  let codigoOrigem = null;
  if (origemId) {
    const loc = await stockService.validarEnderecoExplicito(db, origemId, 'origem');
    await stockService.validarLocalizacaoParaMovimento(db, origemId, { tipo_material: item.tipo_material }, 'origem');
    codigoOrigem = loc.codigo;
    if (lidoNorm) await stockService.conferirLeitura(db, lidoNorm, origemId, 'origem');
  }
  let loteCodigo = null;
  if (loteId) {
    const lote = await dbGet(db, 'SELECT * FROM lotes_almoxarifado WHERE id = ?', [loteId]);
    if (!lote || Number(lote.material_id) !== Number(item.material_id)) {
      throw Object.assign(new Error('Lote não pertence a este material'), { status: 400 });
    }
    // Etapa 58 (Fase 5): status e vencimento com as literais do motor.
    if (lote.status !== 'ATIVO') {
      throw Object.assign(new Error(`Lote ${lote.codigo} esta ${String(lote.status).toLowerCase()} e nao pode ser utilizado`), { status: 400 });
    }
    if (lotService.isVencido(lote) && !lotService.vencimentoLiberado(lote)) {
      throw Object.assign(new Error(`Lote ${lote.codigo} vencido em ${lote.data_validade} nao pode sair para consumo. `
        + 'Libere o vencimento do lote (PUT /api/almoxarifado/lotes/:id/liberar-vencimento) com justificativa, '
        + 'ou baixe por SUCATA/PERDA ou corrija por AJUSTE.'), { status: 400 });
    }
    loteCodigo = lote.codigo;
  }
  const onde = origemId ? 'AND localizacao_id = ?' : '';
  const s = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND lote_id IS ? ${onde}`, [item.material_id, loteId, ...(origemId ? [origemId] : [])]);
  // Dois itens do MESMO material saindo do mesmo endereço/lote somam (Etapa 58, Fase 5).
  const chave = `${item.material_id}|${origemId}|${loteId}`;
  const jaPedido = pedidoPorOrigem.get(chave) || 0;
  pedidoPorOrigem.set(chave, jaPedido + qty);
  const saldo = (Number(s.q) || 0) - jaPedido;
  // Etapa 252 (RN-252.10/11, C497): na entrega, quantas pecas desta entrega ja pediram do par (`entrega.pecas`: chave -> n). O item que
  // ESCOLHEU a origem (`entrega.irmaos`), com o fisico cobrindo a quantidade e o ja pedido nao: a frase diz que o resto sai para a outra
  // peca (antes "O saldo em A (1) nao cobre a quantidade (3)", sem dizer de quem eram os outros 2). Mesma condicao de recusa; so o texto.
  const pecasAntes = entrega && entrega.pecas ? (entrega.pecas.get(chave) || 0) : 0;
  if (entrega && entrega.pecas) entrega.pecas.set(chave, pecasAntes + 1);
  const fisico = Number(s.q) || 0;
  // Fase 2 (item 3): o fisico cobre so sem a guarda de OUTRAS requisicoes no par (`entrega.outras`) — senao a frase nova diria "sobra 2"
  // quando a outra requisicao ja guardou esses 2: fica a de hoje.
  const outrasDoParQ = entrega && entrega.irmaos && entrega.outras && origemId && saldo + 1e-9 < qty && jaPedido > Q.QTD_FOLGA
    && pecasAntes > 0 && fisico + 1e-9 >= qty ? (Number((await entrega.outras(item.material_id, origemId, loteId)).q) || 0) : 0;
  // Etapa 252 (Fase 5, achado 1): e a guarda que fica de outros itens desta requisicao fora desta entrega (sem ela, "ha 4 ... sobra 2" com 2 do
  // item 3, que nao sai agora: entregando so o item 1 a resposta e "sobra 0").
  const irmaosDoParQ = outrasDoParQ !== 0 || !(entrega && entrega.guardaDosIrmaos && entrega.irmaos && origemId && saldo + 1e-9 < qty
    && jaPedido > Q.QTD_FOLGA && pecasAntes > 0 && fisico + 1e-9 >= qty) ? 0 : (Number(await entrega.guardaDosIrmaos(item, origemId, loteId)) || 0);
  if (entrega && entrega.irmaos && origemId && saldo + 1e-9 < qty && jaPedido > Q.QTD_FOLGA && pecasAntes > 0
    && fisico - outrasDoParQ - irmaosDoParQ + 1e-9 >= qty) {
    const r6 = numeroPtBr; // Etapa 302 (RN-302.01): a virgula
    const cod = loteCodigo ? `${codigoOrigem}, lote ${loteCodigo}` : codigoOrigem;
    const sai = jaPedido < 2 - Q.QTD_FOLGA ? 'sai' : 'saem';
    throw Object.assign(new Error(`em ${cod} há ${r6(fisico)} para esta entrega, mas ${r6(jaPedido)} ${sai} dali nesta entrega para `
      + `${pecasAntes > 1 ? 'outras peças' : 'outra peça'} desta requisição; sobra ${r6(Math.max(0, saldo))}, que não cobre a `
      + `quantidade (${numeroPtBr(qty)}). Escolha outro endereço ou deixe "Qualquer endereço (automático)"`), { status: 400 });
  }
  if (saldo + 1e-9 < qty) {
    throw Object.assign(new Error(origemId
      ? `O saldo em ${codigoOrigem} (${numeroPtBr(saldo)}) não cobre a quantidade (${numeroPtBr(qty)}) — a saída tiraria de outros endereços`
      : `Saldo insuficiente no lote ${loteCodigo}. Disponível: ${numeroPtBr(saldo)} ${item.unidade || ''}`.trim()),
    { status: 400 });
  }
  const outrasQ = outras && origemId ? (Number(outras.q) || 0) : 0;
  if (outrasQ > 1e-9 && saldo - outrasQ + 1e-9 < qty) {
    const cod = loteCodigo ? `${codigoOrigem}, lote ${loteCodigo}` : codigoOrigem;
    throw Object.assign(new Error(mensagemSeparadoDeOutras({ gesto: outras.gesto || 'separacao', cod, saldo, jaPedido, outrasQ,
      numeros: outras.numeros || [], qty })), { status: 400 });
  }
  return codigoOrigem;
}

/**
 * Etapa 218 (B1451, C513) — a frase do lote escolhido a mao que nao cobre: o lote, quanto ha, quanto pode sair e cada parcela que tira
 * (so as > folga, nesta ordem). Singular quando 0 < x < 2. `propria` (so a separacao) = a guarda desta requisicao no lote, de rodadas
 * anteriores; `jaPedido` = o desta chamada. Sem o prefixo do material nem o conselho (quem chama poe).
 */
function fraseLivreDoLote({ gesto = 'separacao', lote, saldo, podeSair, retido = 0, inspecao = 0, guardado = 0, propria = 0, jaPedido = 0,
  qty, unidade }) {
  const r6 = numeroPtBr; // Etapa 302 (RN-302.01): a virgula
  const un = unidade ? ` ${unidade}` : '';
  const um = (x) => x > Q.QTD_FOLGA && x < 2 - Q.QTD_FOLGA;
  const tem = (x) => num(x) > Q.QTD_FOLGA;
  const entrega = gesto === 'entrega';
  const nesta = entrega ? 'nesta entrega' : 'nesta separação';
  const parcelas = [
    tem(retido) && `${r6(retido)}${un} ${um(retido) ? 'está bloqueada' : 'estão bloqueadas'} nele (quarentena, reprovação na inspeção ou com terceiro)`,
    tem(inspecao) && `${r6(inspecao)}${un} em inspeção`,
    tem(guardado) && `${r6(guardado)}${un} já ${um(guardado) ? 'separada' : 'separadas'} dele para `
      + `${entrega ? 'outras requisições ou outras peças desta' : 'outras requisições'}`,
    tem(propria) && `${r6(propria)}${un} já ${um(propria) ? 'separada' : 'separadas'} dele por esta requisição`,
    tem(jaPedido) && `${r6(jaPedido)}${un} já ${um(jaPedido) ? 'pedida' : 'pedidas'} ${nesta}`,
  ].filter(Boolean);
  return `no lote ${lote} há ${r6(saldo)}${un}, mas só ${r6(podeSair)} ${um(podeSair) ? 'pode' : 'podem'} sair ${nesta}: `
    + `${parcelas.join('; ')}; não cobre a quantidade (${numeroPtBr(qty)})`;
}

/**
 * Etapa 267 (Fase 2, B1633, RN-267.13) — a frase do so lote (lote sem endereco) cujas prateleiras livres nao cobrem: o resto do lote esta separado
 * para outras requisicoes ou outras pecas desta, em prateleira bloqueada ou na linha sem endereco. Sem o prefixo do material. Singular quando
 * 0 < x < 2 (a regua de `fraseLivreDoLote`).
 */
function fraseSoLoteSemPrateleiraLivre({ lote, pode, qty }) {
  const r6 = numeroPtBr; // Etapa 302 (RN-302.01): a virgula
  const um = pode > Q.QTD_FOLGA && pode < 2 - Q.QTD_FOLGA;
  return `no lote ${lote} só ${r6(pode)} ${um ? 'pode' : 'podem'} sair de prateleira livre nesta entrega — o resto do lote está separado `
    + 'para outras requisições ou outras peças desta, em prateleira bloqueada ou sem endereço; '
    + `não cobre a quantidade (${numeroPtBr(qty)}). Escolha a prateleira no "Sai de" ou deixe "Qualquer endereço (automático)"`;
}

/**
 * Etapa 218 (B1444): a parte guardada (`PARTE_ORIGEM_SQL`) das caixas vivas de OUTRAS requisicoes no LOTE, em qualquer endereco (a
 * `parteGuardadaDeOutras` e por par). `requisicaoId` null = todas. Mesma folga por requisicao da 198.
 */
async function guardadoNoLoteDeOutras(db, materialId, loteId, requisicaoId = null) {
  const viva = caixaVivaSql('r');
  const rid = requisicaoId === null || requisicaoId === undefined ? null : Number(requisicaoId);
  const rows = await dbAll(db, `SELECT r.id, SUM(${PARTE_ORIGEM_SQL}) as q
    FROM ${itensEPartesSql()} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ir.lote_separacao_id = ?
      AND (? IS NULL OR ir.requisicao_id <> ?) AND ${viva.sql}
    GROUP BY r.id HAVING SUM(${PARTE_ORIGEM_SQL}) > ?`, [materialId, loteId, rid, rid, ...viva.params, Q.QTD_FOLGA]);
  return Q.qtd(rows.reduce((acc, x) => acc + (Number(x.q) || 0), 0));
}

/**
 * Etapa 218 (B1443/B1445): por chamada, a situacao dos lotes de cada material (`retidoDoLote.situacaoDosLotes`) — vazia para material
 * sem controle de lote ou com serie. `presa(materialId, loteId)` devolve a situacao do lote so quando ele tem peca presa (retido +
 * inspecao > folga, o gatilho); senao null e nada muda.
 */
function memoLotesComPecaPresa(db) {
  const porMaterial = new Map();
  // Etapa 267 (B1633): `mesmoSemPeca` devolve a situacao do lote mesmo sem peca presa (o so lote confere a guarda de outras caixas).
  return async (materialId, loteId, { mesmoSemPeca = false } = {}) => {
    const k = String(materialId);
    if (!porMaterial.has(k)) {
      const mat = await dbGet(db, 'SELECT controle_lote, controle_serie FROM materiais_almoxarifado WHERE id = ?', [materialId]);
      porMaterial.set(k, mat && Number(mat.controle_lote) === 1 && Number(mat.controle_serie) !== 1
        ? await situacaoDosLotes(db, materialId) : new Map());
    }
    const sit = loteId ? porMaterial.get(k).get(Number(loteId)) : null;
    return sit && (mesmoSemPeca || sit.retido + sit.inspecao > Q.QTD_FOLGA) ? sit : null;
  };
}

/** Etapa 218: Σ do `pedidoPorOrigem` da SEPARACAO nas chaves do lote (`m|qualquer endereco|L`, o "so lote" incluido). */
function pedidoNoLote(pedido, materialId, loteId) {
  let s = 0;
  for (const [k, q] of pedido) {
    const [m, , l] = k.split('|');
    if (m === String(materialId) && l === String(loteId)) s += num(q);
  }
  return Q.qtd(s);
}

/** Etapa 92 (T0): o 400 da separacao fora de PODE_SEPARAR — na leitura e na reivindicacao (S1). */
const MSG_STATUS_SEPARAR = 'Requisição deve estar aprovada, aguardando estoque/compra, em separação ou parcialmente atendida para separar';

/**
 * Etapa 99 (T1, C197) — a passada de FORMA da separacao. So le; nenhuma escrita. Antes a passada 1 PULAVA em silencio
 * (`continue`) a entrada que nao lia — negativo, texto, item alheio — e a separacao respondia 200 reivindicando
 * EM_SEPARACAO sem separar; `num(true)` separava 1; a valida do mesmo payload gravava e a invalida sumia; objeto ou
 * entrada `null` davam 500 e texto iterava as letras; fracao de material com serie ia para a caixa (a entrega so tira
 * inteiro). Roda DEPOIS do status (PODE_SEPARAR — a literal do status vem primeiro) e ANTES da alcada de valor
 * (`verificarBloqueioLiberacao` GRAVA AGUARDANDO_APROVACAO_VALOR e notifica: um payload invalido nao pode disparar isso).
 *
 * Ordem: Q4 (nao e lista); depois, por entrada na ordem do payload, Q2 (nao pertence) -> Q1 (quantidade) -> Q3 (serie).
 * Ausente, `null`, `""` e so espaco valem 0, e 0 e pulado (contrato 28 RN-02: "Iniciar Separacao" com quantidades zeradas). O item
 * alheio e recusado mesmo com 0 (B518). Serie: inteiro POR ENTRADA, depois do arredondamento (`Q.qtd`) — o acumulado
 * nao e checado (o legado com fracao na caixa separa uma rodada inteira; a fracao sai pela devolucao da 98, B519).
 * Item repetido continua aceito (59/60/95, B521).
 */
async function validarFormaDaSeparacao(db, itens, itensSeparados) {
  const erro = (msg) => { const e = new Error(msg); e.status = 400; return e; };
  if (!Array.isArray(itensSeparados)) throw erro('Informe os itens separados em lista'); /* Etapa 386 (RN-386.01): citava a coluna */
  const porId = new Map(itens.map((i) => [Number(i.id), i]));
  let serie = null; // material_id -> controle_serie, lido so se alguma entrada precisar
  for (const entrada of itensSeparados) {
    // Q2 com a formula da D5 (devolucao, 98): entrada `null` -> "Item null". Mas o id tem de ser numero ou texto
    // numerico — `Number(true)` = 1 casaria o item 1 (Fase 2, nota 6).
    const idBruto = entrada && entrada.item_id;
    const id = typeof idBruto === 'number' || (typeof idBruto === 'string' && idBruto.trim() !== '') ? Number(idBruto) : NaN;
    const item = Number.isInteger(id) ? porId.get(id) : null;
    if (!item) throw erro(`Item ${idBruto} não pertence a esta requisição`);

    const bruto = entrada.quantidade_separada;
    // ausente, null, "" e so espaco valem 0 (Fase 2: `num(" ")` era 0 — aceito)
    if (bruto === undefined || bruto === null || (typeof bruto === 'string' && bruto.trim() === '')) continue;
    const q = Q.qtd(bruto);
    if (Number.isNaN(q) || q < 0) {
      let mostrado;
      try { mostrado = typeof bruto === 'object' ? JSON.stringify(bruto) : String(bruto); } catch (_) { mostrado = String(bruto); }
      if (mostrado.length > 40) mostrado = `${mostrado.slice(0, 40)}…`;
      throw erro(`${item.material_nome}: quantidade inválida para separar (${mostrado}) — informe um número positivo, ou 0 para não separar este item`);
    }
    // Etapa 114 (RN-05, C229): o item de material inativo nao vai para a caixa — a entrega recusaria depois ("Material
    // inativo nao pode ser movimentado") e o separado ficava preso. So a entrada com quantidade > 0 (0 = nao separar).
    // Sob as duas travas (a do material segura o inativar — Etapa 113, RN-04 d).
    if (q > 0 && materialInativo.materialInativo(item.material_ativo)) throw erro(materialInativo.mensagemSeparar(item.material_nome, item.material_familia_inativa));
    if (q > 0 && !Number.isInteger(q)) {
      if (!serie) {
        const ids = [...new Set(itens.map((i) => Number(i.material_id)))];
        // eslint-disable-next-line no-await-in-loop
        const rows = await dbAll(db, `SELECT id, controle_serie FROM materiais_almoxarifado WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
        serie = new Map(rows.map((r) => [Number(r.id), Number(r.controle_serie) === 1]));
      }
      if (serie.get(Number(item.material_id))) {
        throw erro(`${item.material_nome}: material com controle de série exige quantidade inteira na separação (informado: ${numeroPtBr(q)})`);
      }
    }
  }
}

// Etapa 93 (T0, B443): separar, entregar e excluir seguram a trava POR REQUISICAO (travaPorRequisicao) do
// comeco ao fim — dois gestos na mesma requisicao viram uma sequencia (o segundo le o estado novo). Nao e a
// `comTravaDaRequisicao` acima (essa e a trava por MATERIAL dos itens). Nao reentrante: nenhuma destas chama outra.
// Etapa 95 (T0, B476 invertida na Fase 2, B1): e, POR DENTRO, a trava por MATERIAL dos itens (`comTravaDaRequisicao`).
// A separacao passou a ler o fisico para limitar a caixa — a mesma caixa que a aprovacao le para reservar. Sem a trava,
// duas requisicoes do mesmo material separavam o mesmo livre ao mesmo tempo (10/10 sem gancho: 8 na caixa para 4) e a
// aprovacao reservava a caixa que acabava de ser separada. Ordem requisicao -> material (a permitida); a separacao nao
// chama nada que pegue a trava por material de novo (`verificarBloqueioLiberacao` nao pega).
function separarRequisicao(db, requisicaoId, itensSeparados = [], user) {
  return travaPorRequisicao.serializarNaRequisicao(requisicaoId,
    () => comTravaDaRequisicao(db, requisicaoId, () => separarSemTrava(db, requisicaoId, itensSeparados, user)));
}

async function separarSemTrava(db, requisicaoId, itensSeparados = [], user) {
  // Etapa 99 (B520): `null` vale `[]`, como ausente (a rota ja passava `itens_separados || []`).
  if (itensSeparados === null) itensSeparados = []; // eslint-disable-line no-param-reassign
  if (!user?.id) {
    const err = new Error('Separação exige usuário identificado');
    err.status = 400;
    throw err;
  }

  // Etapa 92 (Fase 5): a ultima rodada da requisicao, lida ANTES do status (`reqRow`) e da reivindicacao.
  // O desfazer da RN-09 so devolve o status lido se nenhuma rodada entrou depois desta — uma separacao
  // concorrente que reivindicou (EM_SEPARACAO esta em PODE_SEPARAR) e gravou a sua rodada venceu, e
  // devolver o status lido apagaria o EM_SEPARACAO dela: a requisicao voltava a ser cancelavel com
  // material na caixa (revisao da Fase 4, reproduzido). Lida antes do `reqRow`, nao so antes da
  // reivindicacao: rodada gravada entre as duas leituras ficaria abaixo da marca, com o `reqRow` velho.
  const ultimaRodadaAntes = Number((await dbGet(db,
    'SELECT COALESCE(MAX(id), 0) AS m FROM separacoes_requisicao_almoxarifado WHERE requisicao_id = ?',
    [requisicaoId])).m) || 0;
  const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!reqRow) {
    const err = new Error('Requisição não encontrada');
    err.status = 404;
    throw err;
  }
  if (!PODE_SEPARAR.includes(reqRow.status)) {
    const err = new Error(MSG_STATUS_SEPARAR);
    err.status = 400;
    throw err;
  }

  // Etapa 99 (T1, C197, B516-B521): a FORMA de cada entrada, antes da alcada de valor e da reivindicacao.
  const itens = await carregarItensRequisicao(db, requisicaoId);
  await validarFormaDaSeparacao(db, itens, itensSeparados);

  await valueApprovalService.verificarBloqueioLiberacao(db, requisicaoId);
  // Etapa 270 (RN-270.01/02, B1644): as outras partes de ANTES da rodada e o retrato do item (o laco abaixo muta o item em memoria) — a
  // gravacao regrava o valor limitado pela caixa de antes e soma o desta rodada.
  const partesAntes = await lerPartesDaSeparacao(db, itens.map((i) => i.id));
  const retratoItem = new Map(itens.map((i) => [Number(i.id), { ...i }]));

  // PASSADA 1 — validar TODAS as entradas antes de escrever qualquer coisa (fix-round 1, F1).
  // Antes, o laço gravava item a item e lançava 400 no meio: o item válido ficava gravado SEM
  // rodada — `quantidade_separada` mudava por um caminho que não deixava dono, e a barreira
  // "quem separou não confere" (RN-03) ficava apoiada numa rodada que nunca foi gravada. A
  // separação é tudo ou nada: ou todas as entradas cabem, ou nenhuma é gravada.
  const validados = []; // [{ item, qty, novaSeparada }] — só item existente com qty > 0
  const pedidoSeparacao = new Map();
  // Etapa 198 (RN-198.04): a parte guardada das outras por par, lida uma vez por chamada (a aceitacao e a divergencia usam a mesma).
  const outrasDoPar = memoParteGuardadaDeOutras(db, requisicaoId); // Etapa 200 (T1): o memo extraido, o mesmo da entrega
  const reguaDivergencia = new Map(); // Etapa 60: item.id -> { maxInicial, origens, saldoOrigem, total, motivo }
  // Etapa 59 (Fase 5): o separado ainda nao entregue de TODOS os itens com origem planejada continua
  // fisicamente la — entra no acumulado desde o inicio. Antes so o do proprio item contava (mesmoPar):
  // dois itens do mesmo material no mesmo par passavam a separacao e a entrega de um clique recusava
  // um deles; e a mesma entrada duas vezes no payload contava o pendente em dobro.
  // Etapa 65 (Fase 2, critico): o RETRATO da planejada antes da rodada — o `item` e mutado em memoria no
  // laco abaixo, e o pendente "antes" lido dali gravava troca falsa no "A e depois B" sem planejada.
  // Etapa 196 (RN-196.04/09): o retrato da planejada so servia a troca da separacao, que saiu; o comprometido do par e a PARTE
  // da origem (`parteDaOrigem`), nao a caixa inteira — o resto da caixa nao esta mais naquele par (saiu do automatico ou de outro).
  for (const it of itens) {
    const parte = parteDaOrigem(it);
    if (it.origem_separacao_id && parte > 1e-9) {
      const k = `${it.material_id}|${Number(it.origem_separacao_id)}|${it.lote_separacao_id ? Number(it.lote_separacao_id) : null}`;
      pedidoSeparacao.set(k, (pedidoSeparacao.get(k) || 0) + parte);
    }
  }
  // Etapa 284 (Fase 2, achado 2; B1671): as OUTRAS prateleiras efetivas dos itens desta requisicao tambem estao fisicamente la — semeadas
  // como a origem. Sem isto o mesmo item (ou um irmao) separava de B outra vez as mesmas pecas (D (270) 7) e a parte inflada passava a
  // guardar contra as outras requisicoes mais do que B tem. Nao toca a entrega (a '2p' le a propria parte pela conta dela, B1670).
  const partesDaReq = await lerPartesDaSeparacao(db, itens.map((i) => i.id));
  for (const it of itens) {
    for (const p of partesEfetivas(it, partesDaReq.get(Number(it.id)) || [])) {
      const k = `${it.material_id}|${Number(p.localizacao_id)}|${p.lote_id != null ? Number(p.lote_id) : null}`;
      pedidoSeparacao.set(k, (pedidoSeparacao.get(k) || 0) + p.quantidade);
    }
  }
  // Etapa 95 (T0, B468): o separado de ANTES da rodada (retrato; o `planejadaAntes` da 65 saiu na 196) — a regua da 60 usa o
  // teto do inicio da rodada, porque ela ja subtrai o que os outros itens da rodada tiram do livre (`tiraDoLivre`, Etapa 127); com o teto em
  // memoria subtrairia duas vezes. E a caixa sem reserva de um item da propria requisicao, com um separado dado.
  // Etapa 218 (B1444, Fase 2 item 2): o retrato da semeadura (a guarda desta requisicao de rodadas anteriores) — a parcela "por esta
  // requisicao" da literal; o resto do `pedidoNoLote` e o desta chamada. E a situacao dos lotes com peca presa, lida uma vez por material.
  const semeado = new Map(pedidoSeparacao);
  const lotePreso = memoLotesComPecaPresa(db);
  const guardadoDoLote = new Map(); // `m|L` -> guardado das outras requisicoes no lote (memo da chamada)
  const guardadoNoLote = async (m, l) => {
    const k = `${m}|${l}`;
    if (!guardadoDoLote.has(k)) guardadoDoLote.set(k, await guardadoNoLoteDeOutras(db, m, l, requisicaoId));
    return guardadoDoLote.get(k);
  };
  const separadoAntes = new Map(itens.map((i) => [i.id, getSeparado(i)]));
  const caixaSemReservaDe = (i, separado) => Math.max(0, separado - getEntregue(i) - num(i.reservado_para_item));
  for (const entrada of itensSeparados) {
    const item = itens.find((i) => Number(i.id) === Number(entrada.item_id));
    if (!item) continue;

    // Etapa 96 (Fase 5, R1): arredondada como a porta do motor e a entrega — 0,3333333 contra o maximo 0,333333 era
    // recusada ("nao e possivel separar 0.3333333") e gravava o separado com 7 casas.
    const qty = Q.qtd(num(entrada.quantidade_separada));
    if (!(qty > 0)) continue;

    // Etapa 95 (T0, B466/B468): o TETO do item — o que existe na prateleira para ele (tetoSeparacao). Antes era
    // `disponivel + reserva do item` e o separado ainda nao entregue nunca era descontado (C169: separava 6 com 4
    // fisicos; M2/M4: 8 na caixa para 4). A caixa sem reserva das OUTRAS requisicoes vem do banco (leitura fresca,
    // sob as duas travas); a dos outros itens DESTA requisicao vem da memoria (o que a entrada anterior acabou de
    // separar conta — RN-02), e a caixa do proprio item tambem (o mesmo item duas vezes no payload).
    // eslint-disable-next-line no-await-in-loop
    const saldo = await saldoDisponivelParaItem(db, item);
    const irmaos = itens.filter((o) => o.id !== item.id && Number(o.material_id) === Number(item.material_id));
    // Etapa 205 (B1368, RN-205.08): o teto sai do LIBERADO (sem o saldo de lote bloqueado, reprovado ou vencido). A parte propria
    // (a reserva do item fora da caixa) nao desconta (B1372, RN-205.07): `tetoSeparacao` a soma por fora do livre.
    const tetoCom = (separadoDe, disp = saldo.disponivel_liberado) => tetoSeparacao(disp - saldo.reservado_para_item,
      saldo.reservado_para_item, separadoDe(item) - getEntregue(item),
      saldo.caixa_outras_requisicoes + irmaos.reduce((acc, o) => acc + caixaSemReservaDe(o, separadoDe(o)), 0));
    const teto = tetoCom(getSeparado);
    const max = maxSeparar(item, teto);
    // Etapa 60 (RN-01): a regua da divergencia e o maximo separavel NA HORA, do item AGREGADO (o mesmo
    // item duas vezes no payload nao vira duas reguas) — guardado no 1o encontro, antes da mutacao.
    if (!reguaDivergencia.has(item.id)) {
      reguaDivergencia.set(item.id, {
        maxInicial: max, pend: pendenteSeparacao(item), estoque: tetoCom((i) => separadoAntes.get(i.id)),
        // Etapa 127 (Fase 5, r1): a parte propria do teto no inicio da rodada — os irmaos so tiram dele o que passa dela.
        propria: reservaPropriaSeparavel(saldo.reservado_para_item, separadoAntes.get(item.id) - getEntregue(item)),
        material_id: item.material_id, origens: new Set(), saldoOrigem: null, total: 0, motivo: null,
      });
    }

    // Etapa 95 (Fase 2, I2): epsilon do modulo — o teto ja vem arredondado a 1e-6.
    if (qty > max + 1e-9) {
      // Etapa 205 (Fase 2 I3): a 2a frase diz so o que o lote impedido CORTOU do teto (o teto com o disponivel de antes menos o de
      // agora), e so quando o maximo fica abaixo do pendente — sem lote impedido, ou quando o pendente e quem limita, a literal de hoje.
      const cortadoPeloLote = Q.qtd(Math.max(0, tetoCom(getSeparado, saldo.disponivel) - teto));
      const sufixo = (cortadoPeloLote > 1e-9 && max < pendenteSeparacao(item) - 1e-9)
        ? `. ${fraseLoteImpedido(cortadoPeloLote, item.unidade)}` : '';
      const err = new Error(
        `${item.material_nome}: não é possível separar ${numeroPtBr(qty)} ${item.unidade || ''}. `
        + `Máximo: ${numeroPtBr(max)} (pendente: ${numeroPtBr(pendenteSeparacao(item))}, disponível: ${numeroPtBr(teto)})${sufixo}`
      );
      err.status = 400;
      throw err;
    }

    // Só em memória: o mesmo item duas vezes no payload é validado contra o acumulado, como antes.
    // Etapa 59 (RN-01/02): a origem de onde o separador tirou. O saldo nela tem de cobrir esta rodada
    // somada ao separado pendente de quem ja planejou o mesmo par (semeado no acumulado acima).
    const origemId = entrada.localizacao_origem_id ? Number(entrada.localizacao_origem_id) : null;
    const loteId = entrada.lote_id ? Number(entrada.lote_id) : null;
    const pendenteAntes = Math.max(0, getSeparado(item) - getEntregue(item));
    // Etapa 65 (Fase 5): o par exato. A Fase 2 tinha alinhado "planejada sem lote vale qualquer lote"
    // com a entrega, mas so a COMPARACAO da troca da entrega pensa assim — o saldo da origem e o motor
    // leem (A, sem lote) como "o saldo sem lote em A", e a entrega de um clique de (A, —) + (A, L1)
    // passou a ser recusada. Volta o par exato: (A, —) -> (A, L1) apaga a planejada e registra a troca.
    const mesmoPar = Number(item.origem_separacao_id || 0) === Number(origemId || 0)
      && Number(item.lote_separacao_id || 0) === Number(loteId || 0);
    // Etapa 60 (RN-01/02): acumula a rodada do item para a regua. Com UMA origem na rodada, o separavel
    // e tambem limitado ao saldo nela menos o ja comprometido (Fase 2: "Sai de" e uma origem por
    // rodada — 4 em A e 6 em B nao e divergencia na rodada de A).
    const regua = reguaDivergencia.get(item.id);
    regua.origens.add(`${origemId}|${loteId}`);
    regua.total += qty;
    if (!regua.motivo && typeof entrada.motivo_divergencia === 'string' && entrada.motivo_divergencia.trim()) {
      regua.motivo = entrada.motivo_divergencia.trim().slice(0, 500);
    }
    if ((origemId || loteId) && regua.saldoOrigem === null) {
      // Fase 5: tambem lote sem endereco (o saldo do lote limita), e o separado ainda nao entregue de
      // OUTRAS requisicoes no mesmo par — senao quem separa tudo o que esta livre sai "divergente".
      const onde = origemId ? 'AND localizacao_id = ?' : '';
      // eslint-disable-next-line no-await-in-loop
      const so = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
        WHERE material_id = ? AND lote_id IS ? ${onde}`, [item.material_id, loteId, ...(origemId ? [origemId] : [])]);
      // Etapa 196 (RN-196.09): o comprometido das outras no par e a PARTE da origem delas, nao a caixa inteira.
      // Etapa 198 (RN-198.04): a mesma leitura da aceitacao (`parteGuardadaDeOutras`, caixa viva) — antes so `ativo`, e a caixa de
      // uma cancelada legada entrava na divergencia.
      // eslint-disable-next-line no-await-in-loop
      const outras = origemId ? await outrasDoPar(item.material_id, origemId, loteId) : { q: 0 };
      regua.saldoOrigem = (Number(so.q) || 0) - (Number(outras.q) || 0)
        - (pedidoSeparacao.get(`${item.material_id}|${origemId}|${loteId}`) || 0);
      // Etapa 218 (B1448): com peca presa no lote escolhido, o maximo da regua tambem e o que pode sair do lote — senao separar o
      // maximo aceito sairia "divergente". Lido antes de `checarOrigemItem` somar esta entrada (a mesma ordem do par acima).
      // eslint-disable-next-line no-await-in-loop
      const sitR = loteId ? await lotePreso(item.material_id, loteId) : null;
      if (sitR) {
        // eslint-disable-next-line no-await-in-loop
        const doLote = sitR.livre - (await guardadoNoLote(item.material_id, loteId)) - pedidoNoLote(pedidoSeparacao, item.material_id, loteId);
        regua.saldoOrigem = Math.min(regua.saldoOrigem, doLote);
      }
    }
    if (origemId || loteId) {
      try {
        // eslint-disable-next-line no-await-in-loop
        // Etapa 198 (RN-198.01): com endereco, a parte guardada das outras caixas vivas no par entra na aceitacao.
        // eslint-disable-next-line no-await-in-loop
        const outrasAqui = origemId ? await outrasDoPar(item.material_id, origemId, loteId) : null;
        // eslint-disable-next-line no-await-in-loop
        await checarOrigemItem(db, item, { origemId, loteId, lidoNorm: null }, qty, pedidoSeparacao, outrasAqui);
      } catch (e) {
        const err = new Error(`${item.material_nome}: ${e.message}`);
        err.status = e.status || 400;
        throw err;
      }
      // Etapa 218 (B1443/B1444/B1447, C513): com lote escolhido e peca presa nele (quarentena, reprovacao, terceiro, inspecao), o LOTE
      // inteiro tem de cobrir — depois das recusas de hoje (o fisico do par e a C1). `checarOrigemItem` ja somou esta entrada.
      // eslint-disable-next-line no-await-in-loop
      const sit = loteId ? await lotePreso(item.material_id, loteId) : null;
      if (sit) {
        // eslint-disable-next-line no-await-in-loop
        const guardado = await guardadoNoLote(item.material_id, loteId);
        const propria = pedidoNoLote(semeado, item.material_id, loteId);
        const jaPedido = Q.qtd(pedidoNoLote(pedidoSeparacao, item.material_id, loteId) - propria - qty);
        const podeSair = Q.qtd(Math.max(0, sit.livre - guardado - propria - jaPedido));
        if (podeSair + Q.QTD_FOLGA < qty) {
          // eslint-disable-next-line no-await-in-loop
          const lote = await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [loteId]);
          const err = new Error(`${item.material_nome}: ${fraseLivreDoLote({ gesto: 'separacao', lote: lote.codigo, saldo: sit.saldo, podeSair,
            retido: sit.retido, inspecao: sit.inspecao, guardado, propria, jaPedido, qty, unidade: item.unidade })}. `
            + 'Escolha outro lote ou separe menos');
          err.status = 400;
          throw err;
        }
      }
    }
    // Etapa 196 (RN-196.01/02/03/05/10): o item guarda UM par e QUANTO da caixa saiu dele. Revoga o "mista -> nula" da Etapa 59:
    //  - sem origem guardada com caixa (ou caixa vazia): o par com endereco desta entrada vira a origem, com a quantidade dela
    //    (a caixa que ja havia, sem origem, continua sem; so lote nao vira origem — a entrega exige o endereco);
    //  - com origem guardada: mesmo par (regua exata da 65) soma; outro par, automatico ou so lote nao muda a origem nem a parte
    //    (a parte nova sai no automatico na entrega). Sempre grava a parte — origem antiga NULL vira a caixa de antes (RN-196.10).
    const temOrigem = !!item.origem_separacao_id && pendenteAntes > 1e-9;
    const parteAntes = temOrigem ? parteDaOrigem(item) : 0;
    let planejada;
    if (!temOrigem) {
      planejada = origemId ? { origemId, loteId, quantidade: qty } : { origemId: null, loteId: null, quantidade: null };
    } else {
      planejada = {
        origemId: Number(item.origem_separacao_id), loteId: item.lote_separacao_id ? Number(item.lote_separacao_id) : null,
        quantidade: Q.qtd(mesmoPar ? parteAntes + qty : parteAntes),
      };
    }
    // Etapa 270 (RN-270.01/02, B1643): com origem guardada, a rodada de OUTRO par com endereco escolhido grava a parte dela na tabela das
    // outras prateleiras (a origem e a parte dela nao mudam, como na 196). Automatico e so lote (sem endereco) nao gravam: sem prateleira.
    const outraParte = temOrigem && !mesmoPar && origemId ? { origemId, loteId, qty } : null;
    // Etapa 196 (RN-196.04, B1318): `motivo_substituicao` na separacao e ignorado — sem troca, nao ha onde gravar.
    item.origem_separacao_id = planejada.origemId;
    item.lote_separacao_id = planejada.loteId;
    item.quantidade_origem_separacao = planejada.quantidade;
    // Etapa 96 (C178): a soma em JS arredondada — 0,7 + 0,2 + 0,1 gravava 0.9999999999999999 e a entrega de 1 era
    // recusada com o estoque limpo (sonda 10 A da Fase 0).
    const novaSeparada = Q.qtd(getSeparado(item) + qty);
    item.quantidade_separada = novaSeparada;
    validados.push({ item, qty, novaSeparada, origemId, loteId, planejada, outraParte });
  }

  // PASSADA 2 — gravar. Daqui em diante nenhuma entrada pode falhar por regra de negócio.
  // Etapa 60 (RN-01/02): so REGISTRO — a divergencia nao recusa (Fase 2: o parcial legitimo, em varias
  // viagens ou por origem, e da spec 05). O motivo e opcional; a tela pede quando fica abaixo.
  const divergenciaPorItem = new Map();
  // Fase 5: dois itens do MESMO material dividem o disponivel na rodada — o que um separa sai do
  // separavel do outro (10 livres, 6 + 4: nenhum dos dois e divergente).
  // Etapa 127 (Fase 5, r1; RN-17): a regua desconta de cada item so o que os IRMAOS tiram do livre (o que passa da reserva propria
  // deles) e nao toca a propria do item — a mesma conta do modal e da fila (dividirSeparavel). Antes descontava a quantidade inteira:
  // reservados 4 + 4 separados 4 e 3, o modal pedia o motivo (maximo 4) e o servidor gravava maximo 0, "nao divergente".
  const tiraDoLivre = new Map();
  for (const r of reguaDivergencia.values()) {
    tiraDoLivre.set(r.material_id, (tiraDoLivre.get(r.material_id) || 0) + Math.max(0, r.total - r.propria));
  }
  for (const [itemId, r] of reguaDivergencia) {
    const outros = tiraDoLivre.get(r.material_id) - Math.max(0, r.total - r.propria);
    const propria = Math.min(r.propria, Math.max(0, r.estoque));
    const base = Math.min(r.pend, propria + Math.max(0, r.estoque - propria - outros));
    const umaChave = r.origens.size === 1 && r.saldoOrigem !== null;
    const maximo = umaChave ? Math.min(base, Math.max(0, r.saldoOrigem)) : base;
    const divergente = r.total < maximo - 1e-9;
    divergenciaPorItem.set(itemId, {
      // Fase 5: o motivo nunca e descartado — a regua da tela pode diferir da do servidor, e o texto
      // de quem separou vale mesmo quando o servidor nao ve divergencia.
      maximo: Math.round(maximo * 1e6) / 1e6, divergente, motivo_divergencia: r.motivo,
    });
  }

  // Etapa 92 (T0, B436): a separacao REIVINDICA a requisicao antes de gravar qualquer coisa. Antes, o
  // status so era gravado no fim, com `WHERE id=?` sem guarda: um cancelamento que entrasse entre a
  // leitura e esse UPDATE respondia 200 e a separacao passava por cima — a requisicao "ressuscitava"
  // em EM_SEPARACAO com a reserva ja solta (sonda da Fase 0: 50/50 e 10/10). Guardar so o UPDATE do fim
  // nao basta: a rodada (append-only) ja estaria gravada numa cancelada. Perdeu -> o 400 de sempre (S1).
  // (Fase 5: `ultimaRodadaAntes`, lida no topo, e a marca do desfazer da RN-09 — ver o catch abaixo.)
  const claim = await dbRun(db, `UPDATE requisicoes_almoxarifado
      SET status='EM_SEPARACAO', updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL
    WHERE id=? AND status IN (${PODE_SEPARAR.map(() => '?').join(',')})`, [requisicaoId, ...PODE_SEPARAR]);
  if (!claim.changes) {
    console.info(`[almoxarifado-separacao] Requisicao ${requisicaoId} saiu de ${reqRow.status} antes da separacao gravar — recusada`);
    const err = new Error(MSG_STATUS_SEPARAR);
    err.status = 400;
    throw err;
  }

  const tocados = []; // [{ item_id, material_id, quantidade }]
  let rodadaId = null;
  let conferenciaAnterior = null;
  // Etapa 93 (T2, B444): o status que a requisicao tinha quando o compare-and-clear perdeu por STATUS (um
  // escritor fora da trava por requisicao a tirou de EM_SEPARACAO depois da rodada). null = nao saiu.
  let statusMudou = null;
  // Etapa 92 (Fase 2, RN-09): gravacao que falha depois da reivindicacao, SEM rodada inserida, devolve o
  // status lido — senao a requisicao ficava presa em EM_SEPARACAO e quem pediu perdia o Cancelar (e, de
  // PARCIALMENTE_ATENDIDA, o Encerrar). Com a rodada gravada nao devolve: EM_SEPARACAO e o estado certo.
  try {
    for (const { item, qty, novaSeparada, origemId, loteId, planejada } of validados) {
      // Etapa 196 (RN-196.01): a parte da origem vai junto (NULL so sem origem).
      await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET quantidade_separada = ?,
          origem_separacao_id = ?, lote_separacao_id = ?, quantidade_origem_separacao = ? WHERE id = ?`,
      [novaSeparada, planejada.origemId, planejada.loteId, planejada.quantidade, item.id]);
      tocados.push({
        item_id: item.id, material_id: item.material_id, quantidade: qty,
        ...(origemId ? { localizacao_origem_id: origemId } : {}), ...(loteId ? { lote_id: loteId } : {}),
        ...divergenciaPorItem.get(item.id),
      });
    }
    // Etapa 270 (RN-270.01/02): as outras prateleiras desta rodada, por item (o mesmo item pode vir mais de uma vez no envio).
    const novasPartes = new Map();
    for (const v of validados) {
      if (!v.outraParte) continue;
      const k = Number(v.item.id);
      if (!novasPartes.has(k)) novasPartes.set(k, []);
      novasPartes.get(k).push(v.outraParte);
    }
    for (const [itemId, novas] of novasPartes) {
      // eslint-disable-next-line no-await-in-loop
      await gravarPartesNaSeparacao(db, requisicaoId, retratoItem.get(itemId), partesAntes.get(itemId) || [], novas);
    }

    if (tocados.length > 0) {
      // RN-02: a rodada é append-only — nunca UPDATE/DELETE aqui.
      const ins = await dbRun(db, `INSERT INTO separacoes_requisicao_almoxarifado
        (requisicao_id, usuario_id, usuario_nome, itens_tocados, itens_json)
        VALUES (?, ?, ?, ?, ?)`,
        [requisicaoId, user.id, nomeDoUsuario(user), tocados.length, JSON.stringify(tocados)]);
      rodadaId = ins.lastID;

      // Etapa 196 (RN-196.04, B1314): a troca de origem NA SEPARACAO (Etapa 65) saiu — separar nao move estoque e a origem
      // guardada nao muda numa rodada (a parte dela continua; o resto sai no automatico). As linhas antigas ficam no historico.

      // RN-07 como COMPARE-AND-CLEAR (fix-round 1, F4). Reler a conferência e limpar só se a linha
      // ainda for a relida (`WHERE conferido_por_id IS ?`): se alguém conferiu entre a releitura e o
      // UPDATE, `changes` vem 0, relê-se e repete-se. Antes, a "releitura imediatamente antes do
      // UPDATE" era só uma janela menor — a conferência que entrasse nela era apagada com
      // `dados_anteriores: null`, e a mutação "usar o reqRow inicial" não derrubava teste nenhum.
      // Etapa 93 (T2, B444): o compare-and-clear tambem confere o STATUS. Antes regravava EM_SEPARACAO por
      // cima de quem tirou a requisicao dali no meio da rodada (excluida, liberada, entregue: Fase 0 1a/1b/1c,
      // 5/5). A condicao nova vai DEPOIS de `conferido_por_id IS ?` — o teste RN-09 (c) da 92 casa o WHERE por
      // regex nessa ordem. Perdeu por status -> nao regrava o status, limpa a conferencia mesmo assim (D3 da 28:
      // a rodada nova nao herda a conferencia da velha), W3, e o 409 X1 sai DEPOIS da trilha da rodada.
      // O caminho de quem perdeu por STATUS (B444), comum ao laco e a ultima tentativa (Fase 5, item 4).
      const saiuDeEmSeparacao = async (agora) => {
        statusMudou = agora;
        await dbRun(db, `UPDATE requisicoes_almoxarifado
            SET conferido_por_id=NULL, conferido_por_nome=NULL, conferido_em=NULL WHERE id=?`, [requisicaoId]);
        console.warn(`[almoxarifado-separacao] Requisicao ${requisicaoId}: saiu de EM_SEPARACAO (agora ${statusMudou}) depois da rodada ${rodadaId}; conferencia limpa, status nao regravado`);
      };
      let limpou = false;
      for (let tentativa = 0; tentativa < 3 && !limpou && !statusMudou; tentativa++) {
        // eslint-disable-next-line no-await-in-loop
        const conf = await dbGet(db,
          'SELECT conferido_por_id, conferido_por_nome, conferido_em FROM requisicoes_almoxarifado WHERE id = ?',
          [requisicaoId]);
        conferenciaAnterior = conf && conf.conferido_por_id != null
          ? { usuario_id: conf.conferido_por_id, usuario_nome: conf.conferido_por_nome, em: conf.conferido_em }
          : null;
        // eslint-disable-next-line no-await-in-loop
        const upd = await dbRun(db,
          `UPDATE requisicoes_almoxarifado
             SET status='EM_SEPARACAO', updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL,
                 conferido_por_id=NULL, conferido_por_nome=NULL, conferido_em=NULL
           WHERE id=? AND conferido_por_id IS ? AND status='EM_SEPARACAO'`,
          [requisicaoId, conferenciaAnterior ? conferenciaAnterior.usuario_id : null]);
        limpou = upd.changes > 0;
        if (!limpou) {
          // eslint-disable-next-line no-await-in-loop
          const agora = await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
          // eslint-disable-next-line no-await-in-loop
          if (agora && agora.status !== 'EM_SEPARACAO') await saiuDeEmSeparacao(agora.status);
        }
      }
      if (!limpou && !statusMudou) {
        // Três corridas seguidas na MESMA linha: o estado seguro (limpa) prevalece sobre o rastro —
        // a última conferência a entrar fica fora de dados_anteriores, e isso fica avisado.
        console.warn(`[almoxarifado-separacao] Requisição ${requisicaoId}: a conferência mudou 3 vezes durante a rodada ${rodadaId}; limpando sem compare.`);
        const ultima = await dbRun(db,
          `UPDATE requisicoes_almoxarifado
             SET status='EM_SEPARACAO', updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL,
                 conferido_por_id=NULL, conferido_por_nome=NULL, conferido_em=NULL
           WHERE id=? AND status='EM_SEPARACAO'`,
          [requisicaoId]);
        // Etapa 93 (Fase 5, item 4): esta ultima tentativa tambem confere `changes`. Sem isso, um escritor que
        // tirasse a requisicao de EM_SEPARACAO bem aqui fazia a separacao responder 200 EM_SEPARACAO sem X1 e
        // deixava a conferencia da rodada velha (sonda e93rv2-fallback). Perdeu -> o caminho da B444 (W3, 409 X1).
        if (ultima.changes === 0) {
          const agora = await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
          if (agora && agora.status !== 'EM_SEPARACAO') await saiuDeEmSeparacao(agora.status);
        }
      }
    }
    // (Etapa 92: o `else` que gravava EM_SEPARACAO no "Iniciar Separacao" sem quantidade saiu — a
    // reivindicacao acima ja gravou o status e zerou o lembrete.)
  } catch (e) {
    if (rodadaId == null && reqRow.status !== 'EM_SEPARACAO') {
      try {
        // Fase 5: so devolve se ninguem gravou rodada depois da nossa reivindicacao (ver ultimaRodadaAntes).
        // A guarda nao devolveu -> nada de status e nada de W2 (W2 diz "status devolvido"); o erro sobe igual.
        const devolveu = await dbRun(db, `UPDATE requisicoes_almoxarifado SET status=?, updated_at=CURRENT_TIMESTAMP
          WHERE id=? AND status='EM_SEPARACAO'
            AND NOT EXISTS (SELECT 1 FROM separacoes_requisicao_almoxarifado WHERE requisicao_id=? AND id > ?)`,
        [reqRow.status, requisicaoId, requisicaoId, ultimaRodadaAntes]);
        if (devolveu.changes > 0) console.warn(`[almoxarifado-separacao] Requisicao ${requisicaoId}: gravacao falhou depois da reivindicacao; status devolvido a ${reqRow.status}: ${e.message}`);
      } catch (eDesfazer) {
        console.error(`[almoxarifado-separacao] Requisicao ${requisicaoId}: falhou ao devolver o status ${reqRow.status} depois de ${e.message}: ${eDesfazer.message}`);
      }
    }
    throw e;
  }

  // RN-04: rastro pós-escrita, best-effort (decisão da Etapa 19: falha de log não desfaz o ato).
  // Só há linha quando houve rodada — "Iniciar Separação" sem quantidade não é evento da caixa.
  if (rodadaId != null) {
    try {
      await registrarAuditoria(db, {
        entidade: 'requisicao',
        entidade_id: Number(requisicaoId),
        acao: 'SEPARACAO',
        usuario_id: user.id,
        usuario_nome: nomeDoUsuario(user),
        dados_anteriores: conferenciaAnterior ? { conferencia: conferenciaAnterior } : undefined,
        dados_novos: {
          rodada_id: rodadaId,
          itens_tocados: tocados.length,
          itens: tocados.map((t) => ({
            item_id: t.item_id, quantidade: t.quantidade,
            maximo: t.maximo, divergente: t.divergente, motivo_divergencia: t.motivo_divergencia,
          })),
        },
      });
    } catch (e) {
      console.warn(`[almoxarifado-separacao] Falha ao auditar a rodada ${rodadaId} da requisição ${requisicaoId}: ${e.message}`);
    }
  }

  // Etapa 93 (T2, B444): 409 e nao 200 — o 200 diria status EM_SEPARACAO (mentira) e a tela mostraria
  // "Separacao registrada!"; o 409 vira toast. Depois da trilha: a rodada existe e e append-only.
  if (statusMudou) {
    const err = new Error(`A requisição mudou de status durante a separação (agora ${statusMudou}); a rodada ficou registrada — confira a caixa antes de separar de novo.`);
    err.status = 409;
    throw err;
  }

  return {
    success: true, status: 'EM_SEPARACAO', rodada_id: rodadaId, itens_tocados: tocados.length,
  };
}

/**
 * `alertService` é aceito e ignorado (Etapa 3, Task 3): a baixa agora passa por
 * stockService.registrarMovimentacao, que já dispara a checagem de alerta internamente
 * (stockService.js, pós-INSERT da movimentação). Chamar de novo aqui duplicaria o disparo.
 * Mantido no parâmetro só para não quebrar as duas rotas que ainda o passam
 * (routes/almoxarifado.js, routes/requisicoesMaterial.js).
 */
// Etapa 95 (Fase 5): a entrega tambem pega, POR DENTRO da trava por requisicao, a trava por MATERIAL dos itens
// (`comTravaDaRequisicao`), na mesma ordem da separacao (requisicao -> material). Desde a B477 a segunda rodada le o
// teto (o fisico menos a caixa sem reserva dos outros) para decidir quanto sai — e a separacao de OUTRA requisicao do
// mesmo material le o mesmo livre. So com a trava por requisicao, as duas liam juntas e passavam (10/10 sem gancho:
// R2 entregava 4 e R1 separava os mesmos 4, ficando com a caixa fantasma e presa). Sem reentrancia: o corpo so chama o
// motor (`registrarMovimentacao` adia o alerta para depois da secao) e `verificarBloqueioLiberacao`, que nao travam.
// Descartado: travar so o ramo da segunda rodada — a primeira tambem baixa o fisico que a separacao alheia le.
/**
 * Etapa 197 (RN-197.01/02, Fase 2 item 4) — divide `quantidade` pelos lotes, NA ORDEM recebida (o chamador ja passa a ordem FEFO de
 * `listarLotesDoMaterial`, so os elegiveis): cada fatia e `Q.qtd(min(resto, saldo))`, descartada se der `<= Q.QTD_FOLGA` (um residuo
 * de 3e-7 viraria SAIDA de zero e derrubaria a entrega no meio); `resto = Q.qtd(quantidade - soma das fatias)`. Pura.
 * Entrada: `[{ lote_id, saldo }]`; saida: `{ fatias: [{ lote_id, quantidade }], resto }`.
 */
function dividirPorLotes(lotes, quantidade) {
  const fatias = [];
  let resto = Q.qtd(quantidade);
  const tirado = new Map();
  for (const l of lotes || []) {
    if (resto <= Q.QTD_FOLGA) break;
    // Etapa 365 (C571, B1806): o lote sem guarda com prateleira bloqueada cede so o que tem fora dela (o lote sai em pedacos: as livres dele
    // e o resto dos lotes seguintes)
    const saldo = l.semBloqueada != null ? Math.min(Number(l.saldo) || 0, Number(l.semBloqueada) || 0) : (Number(l.saldo) || 0);
    if (l.semBloqueada != null) tirado.set(l, Math.max(0, Math.min(resto, saldo)));
    if (saldo <= Q.QTD_FOLGA) continue;
    const q = Q.qtd(Math.min(resto, saldo));
    if (q <= Q.QTD_FOLGA) continue;
    if (!Array.isArray(l.linhas)) {
      fatias.push({ lote_id: l.lote_id, quantidade: q });
      resto = Q.qtd(resto - q);
      continue;
    }
    // Etapa 197 (Fase 5 M1, B1329): lote com parte guardada de outra caixa — a fatia se divide pelas linhas (lote, endereco) na
    // ordem recebida, cada uma com o livre DELA; cada pedaco vai ao motor com o endereco (origem estrita).
    let falta = q;
    for (const ln of l.linhas) {
      if (falta <= Q.QTD_FOLGA) break;
      const t = Q.qtd(Math.min(falta, Number(ln.saldo) || 0));
      if (t <= Q.QTD_FOLGA) continue;
      fatias.push({ lote_id: l.lote_id, localizacao_id: ln.localizacao_id, quantidade: t });
      falta = Q.qtd(falta - t);
      resto = Q.qtd(resto - t);
    }
  }
  // Etapa 365 (B1806): o que nenhum lote cobre fora das bloqueadas vai ao primeiro lote que ainda tem peca na bloqueada, como antes ia (o lote
  // inteiro): drenadas as livres dele pela fatia de cima, o motor recusa ("Localizacao X esta bloqueada"). A conferencia antes da baixa (Etapa
  // 283, `simularAteABloqueada`) recusa antes; isto so vale onde ela nao roda (a '2p' que ela nao simula). Nunca vai ao resto sem lote.
  for (const l of lotes || []) {
    if (resto <= Q.QTD_FOLGA) break;
    if (l.semBloqueada == null) continue;
    const sobra = Q.qtd((Number(l.saldo) || 0) - (tirado.get(l) || 0));
    if (sobra <= Q.QTD_FOLGA) continue;
    const q = Q.qtd(Math.min(resto, sobra));
    fatias.push({ lote_id: l.lote_id, quantidade: q });
    resto = Q.qtd(resto - q);
  }
  return { fatias, resto: resto <= Q.QTD_FOLGA ? 0 : resto };
}

/**
 * Etapa 207 (B1396): a parte de UMA guarda (`{ id, q }`, q = PARTE_ORIGEM_SQL) que o automatico tem de pular — extraida de
 * `lotesParaOAutomatico` sem mudar a conta (uma regua so para o lote e o sem lote). Item desta entrega com `fica` (o mapa fixado antes da
 * previa, B1394): o que fica; senao a parte do banco menos o que ja saiu da origem nesta entrega.
 */
function guardaQueConta(g, saiuDaOrigemPorItem, parteQueFicaPorItem) {
  const fica = parteQueFicaPorItem ? parteQueFicaPorItem.get(Number(g.id)) : undefined;
  return fica !== undefined ? fica : Math.max(0, (Number(g.q) || 0) - (saiuDaOrigemPorItem.get(Number(g.id)) || 0));
}

/**
 * Etapa 208 (B1407): a guarda que FICA dos irmaos desta requisicao no par (material, endereco, lote exato — B1410), o proprio item fora.
 * A regua da 206/207 (`guardaQueConta`), nada baixado ainda (`saiu` vazio): o irmao desta entrega vale pelo que fica (`parteQueFicaPorItem`
 * — o que ele pede da origem ja esta no `ja` da E1), o que nao entrega pela parte do banco. So le; dentro das duas travas da entrega.
 * -> { q, n } (n = irmaos com guarda > folga, para o plural).
 * Etapa 366 (D (284) 1, B1807): com `pedidoNoPar` (itemId -> o que o irmao pede DESTE par pelo "Sai de" nesta entrega), entram tambem as
 * OUTRAS prateleiras do irmao (`partesEfetivas`, Etapa 270) no par, menos esse pedido (ele ja esta no `ja` de quem chama: contar a parte
 * inteira contaria duas vezes). O irmao que entrega no automatico leva a parte pela '2p' nesta mesma entrega: conta inteira. Sem
 * `pedidoNoPar` (a frase do C497, so texto), so as origens, como antes.
 * Etapa 394 (D (366) 1, B1947): `outroLugar` (itemId, irmao -> { q, origemId, loteId }: o que ele entrega nesta entrega de um "Sai de" que nao
 * e este par nem a origem dele; null fora disso) encolhe a caixa do irmao antes de contar as outras prateleiras: conta so o que fica dele no
 * par depois da entrega.
 */
async function guardaDosIrmaosNoPar(db, requisicaoId, itemId, materialId, origemId, loteId, parteQueFicaPorItem, pedidoNoPar, outroLugar) {
  const rows = await dbAll(db, `SELECT ir.id, ${PARTE_ORIGEM_SQL} as q FROM itens_requisicao_almoxarifado ir
    WHERE ir.requisicao_id = ? AND ir.id <> ? AND ir.material_id = ? AND ir.origem_separacao_id = ? AND ir.lote_separacao_id IS ?`,
  [requisicaoId, itemId, materialId, origemId, loteId]);
  const saiu = new Map();
  const porIrmao = new Map();
  for (const g of rows) {
    const conta = guardaQueConta(g, saiu, parteQueFicaPorItem);
    if (conta > Q.QTD_FOLGA) porIrmao.set(Number(g.id), conta);
  }
  if (typeof pedidoNoPar === 'function') {
    const irmaos = await dbAll(db, `SELECT id, quantidade_separada, quantidade_entregue, quantidade_atendida, origem_separacao_id,
        quantidade_origem_separacao, lote_separacao_id FROM itens_requisicao_almoxarifado WHERE requisicao_id = ? AND id <> ? AND material_id = ?`,
    [requisicaoId, itemId, materialId]);
    const partes = await lerPartesDaSeparacao(db, irmaos.map((i) => i.id));
    const lote = loteId == null ? null : Number(loteId);
    for (const i of irmaos) {
      // Etapa 394 (D (366) 1, B1947): o irmao que entrega nesta mesma entrega de OUTRO par (nem este, nem a propria origem) encolhe a caixa
      // antes: o "Sai de" que e outra prateleira DELE consome essa parte primeiro (a entrega a desconta pelo que saiu, Etapa 270, Fase 5);
      // o resto sai do que nao tem prateleira, depois das outras partes da ultima para a primeira (RN-270.03); a troca da 196 (a origem) so
      // vem depois, e `parteDaOrigem` ja a limita a caixa que sobra. Conta so o que fica dele no par. Antes: a parte inteira (recusa a mais).
      const fora = typeof outroLugar === 'function' ? outroLugar(Number(i.id), i) : null;
      const caixaI = Math.max(0, getSeparado(i) - getEntregue(i));
      const sai = fora ? Q.qtd(Math.min(Math.max(0, num(fora.q)), caixaI)) : 0;
      let linhasI = partes.get(Number(i.id)) || [];
      let depois = i;
      if (sai > Q.QTD_FOLGA) {
        let resto = sai;
        linhasI = partesEfetivas(i, linhasI).map((p) => {
          if (Number(p.localizacao_id) !== Number(fora.origemId) || (p.lote_id == null ? null : Number(p.lote_id))
            !== (fora.loteId == null ? null : Number(fora.loteId))) return p;
          const tira = Math.min(resto, p.quantidade);
          resto = Q.qtd(resto - tira);
          return { ...p, quantidade: Q.qtd(p.quantidade - tira) };
        });
        depois = { ...i, quantidade_entregue: Q.qtd(getEntregue(i) + sai), quantidade_atendida: Q.qtd(getEntregue(i) + sai) };
      }
      const noPar = partesEfetivas(depois, linhasI)
        .filter((p) => Number(p.localizacao_id) === Number(origemId) && (p.lote_id == null ? null : Number(p.lote_id)) === lote)
        .reduce((s, p) => s + p.quantidade, 0);
      const conta = Q.qtd(Math.max(0, noPar - (Number(pedidoNoPar(Number(i.id))) || 0)));
      if (conta > Q.QTD_FOLGA) porIrmao.set(Number(i.id), Q.qtd((porIrmao.get(Number(i.id)) || 0) + conta));
    }
  }
  const q = [...porIrmao.values()].reduce((s, x) => s + x, 0);
  return { q: Q.qtd(q), n: porIrmao.size };
}

/**
 * Etapa 197 (RN-197.01/03/11, Fase 2 itens 1 e 2) — os lotes que a parte automatica da entrega pode baixar, em ordem FEFO, com o saldo
 * que sobra para ela. So `elegivel` (a regua do motor: ATIVO e nao vencido, ou vencido com liberacao) — lote retido o motor recusaria e
 * derrubaria a entrega inteira. Do saldo do lote (soma das linhas, qualquer endereco — o mesmo que o claim do lote drena) saem:
 *  - o que esta EM INSPECAO no lote (`recebimentos_material_itens_almoxarifado.quantidade_em_inspecao`, item 2 (B) da Fase 2);
 *  - a PARTE GUARDADA das caixas (a origem da separacao, `PARTE_ORIGEM_SQL`) com `lote_separacao_id` neste lote, de requisicao ativa
 *    com caixa — senao o automatico de R2 tirava o lote que R1 separou e a entrega de R1 tomava 400 "nao serve mais" (item 1 da Fase 2:
 *    hoje o sem lote nao toca lote e R1 entrega). Dos itens DESTA entrega desconta a parte menos o que ja saiu dela
 *    (`baixadoComOrigem`, quando a entrega sai da origem guardada): a parte so cai no finally, e descontar inteira contaria duas vezes.
 *    Fase 5 M1 (B1329): a parte guardada desconta no PAR (lote, endereco) — o lote com guarda volta com `linhas` (o livre de cada
 *    endereco) e a fatia vai ao motor com o endereco, origem estrita; descontar so no total do lote deixava o claim drenar a linha
 *    guardada (a padrao primeiro, depois a maior). Lote sem guarda: uma fatia pelo lote, como na T0.
 * Lido dentro da secao que a entrega segura (trava por requisicao e por material): nenhuma porta nova.
 */
async function lotesParaOAutomatico(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, { todos = false, requisicaoId, tiradoPar } = {}) {
  // Etapa 368 (D (325) 1, B1811): `tiradoPar` (Map "lote|endereco" -> quantidade, opcional) le a fila como ela estara depois dessas baixas
  // (o saldo do lote e as linhas menos o tirado). Sem ele, nada muda (todos os chamadores de antes).
  const menosNoPar = (loteId, locId) => (tiradoPar ? (tiradoPar.get(`${Number(loteId)}|${locId == null ? null : Number(locId)}`) || 0) : 0);
  const menosNoLote = (loteId) => (tiradoPar ? [...tiradoPar].filter(([k]) => k.split('|')[0] === String(Number(loteId)))
    .reduce((s, [, q]) => s + q, 0) : 0);
  const lotes = (await lotService.listarLotesDoMaterial(db, materialId, { apenasComSaldo: true }))
    .map((l) => (tiradoPar ? { ...l, saldo: Q.qtd(Number(l.saldo) - menosNoLote(l.id)) } : l))
    .filter((l) => l.elegivel && Number(l.saldo) > Q.QTD_FOLGA);
  if (!lotes.length) return [];
  const ids = lotes.map((l) => Number(l.id));
  const marcas = ids.map(() => '?').join(',');
  const emInspecao = await dbAll(db, `SELECT lote_id, COALESCE(SUM(quantidade_em_inspecao), 0) as q
    FROM recebimentos_material_itens_almoxarifado WHERE lote_id IN (${marcas}) AND COALESCE(quantidade_em_inspecao, 0) > 0
    GROUP BY lote_id`, ids);
  const viva = caixaVivaSql('r');
  const guardadas = await dbAll(db, `SELECT ir.id, ir.lote_separacao_id as lote_id, ir.origem_separacao_id as loc_id, ${PARTE_ORIGEM_SQL} as q
    FROM ${itensEPartesSql({ semPartesDe: requisicaoId, todas: requisicaoId != null })} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ir.lote_separacao_id IN (${marcas})
      AND ${viva.sql}`, [materialId, ...ids, ...viva.params]);
  const inspecao = new Map();
  for (const x of emInspecao) inspecao.set(Number(x.lote_id), (inspecao.get(Number(x.lote_id)) || 0) + (Number(x.q) || 0));
  // Etapa 217 (B1439, C503): o retido NO LOTE (quarentena, reprovacao, terceiros — a mesma regua de `loteImpedidoSql`, `retidoDoLote.js`)
  // sai do livre do lote, no nivel do lote como a inspecao (nao se sabe em que endereco a peca esta). Sem isto o FEFO tirava do lote
  // justamente a peca da quarentena e o lote ficava "vazio" com a peca bloqueada nele.
  const retido = await retidoPorLote(db, materialId);
  // a parte guardada por (lote, endereco) — Fase 5 M1 (B1329): o claim do lote drena a padrao e depois a maior linha, entao descontar
  // so no total do lote deixava o automatico tirar justo do endereco guardado (R1 tomava 400 "nao serve mais")
  const guardadoPar = new Map();
  for (const g of guardadas) {
    // 2o fix-round da Fase 5: item DESTA entrega que nao sai da origem (automatico ou outro par) -> conta so a parte que FICA depois
    // dela (`parteQueFica`: a parte menos o que a entrega consome dela; 0 quando entrega a caixa toda). Descontar a parte inteira
    // tirava do automatico do proprio item a linha que ele mesmo guardou e o resto ia sem lote (linha negativa, lote inflado).
    const q = guardaQueConta(g, saiuDaOrigemPorItem, parteQueFicaPorItem);
    if (q <= Q.QTD_FOLGA) continue;
    const k =`${Number(g.lote_id)}|${Number(g.loc_id)}`;
    guardadoPar.set(k, (guardadoPar.get(k) || 0) + q);
  }
  const lotesComGuarda = new Set([...guardadoPar.keys()].map((k) => Number(k.split('|')[0])));
  let linhas = [];
  let padrao = null;
  if (lotesComGuarda.size) {
    const idsG = [...lotesComGuarda];
    padrao = (await dbGet(db, 'SELECT localizacao_padrao_id p FROM materiais_almoxarifado WHERE id = ?', [materialId]) || {}).p || null;
    linhas = await dbAll(db, `SELECT s.id, s.lote_id, s.localizacao_id, s.quantidade, COALESCE(lc.bloqueada, 0) as bloqueada
      FROM estoque_saldo_almoxarifado s LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
      WHERE s.material_id = ? AND s.lote_id IN (${idsG.map(() => '?').join(',')}) AND s.quantidade > 0`, [materialId, ...idsG]);
    if (tiradoPar) {
      linhas = linhas.map((x) => ({ ...x, quantidade: Q.qtd(Number(x.quantidade) - menosNoPar(x.lote_id, x.localizacao_id)) }))
        .filter((x) => Number(x.quantidade) > 0);
    }
  }
  // Etapa 239 (C543, RN-239.07; Fase 2 B/C, Fase 5 achado 1): o lote SEM guarda que so tem saldo em endereco BLOQUEADO vai para o FIM
  // da fila (FEFO mantido entre os outros). A fatia vai ao motor sem origem, e o motor recusa o lote todo em endereco bloqueado
  // (RN-239.01): no comeco da fila ele derrubava a entrega mesmo com outro lote cobrindo. Descartado (Fase 5, reproduzido): descontar a
  // parte bloqueada do saldo — o que o lote nao cobria ia para o resto SEM lote (linha sem lote -3 e o lote inflado com o fisico em 0).
  // Assim, so quando nenhum outro lote cobre o motor recusa com o codigo do endereco ("X esta bloqueada"), sem baixar nada desse lote.
  const comLivre = new Set();
  // Etapa 365 (C571, B1806): o fisico do lote sem guarda FORA das prateleiras bloqueadas (a linha sem endereco conta como livre, como no claim)
  // e se ele tem alguma linha numa bloqueada
  const foraDaBloqueada = new Map();
  const comBloqueada = new Set();
  const semGuarda = lotes.map((l) => Number(l.id)).filter((id) => !lotesComGuarda.has(id));
  if (semGuarda.length) {
    const rows = await dbAll(db, `SELECT s.lote_id, COALESCE(lc.bloqueada, 0) AS b, SUM(s.quantidade) AS q
      FROM estoque_saldo_almoxarifado s LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
      WHERE s.material_id = ? AND s.lote_id IN (${semGuarda.map(() => '?').join(',')}) AND s.quantidade > ${Q.QTD_FOLGA}
      GROUP BY s.lote_id, COALESCE(lc.bloqueada, 0)`, [materialId, ...semGuarda]);
    if (tiradoPar) {
      // Etapa 368: com `tiradoPar`, linha a linha (o tirado e por endereco), somado depois como acima
      const porLinha = await dbAll(db, `SELECT s.lote_id, s.localizacao_id, COALESCE(lc.bloqueada, 0) AS b, s.quantidade AS q
        FROM estoque_saldo_almoxarifado s LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
        WHERE s.material_id = ? AND s.lote_id IN (${semGuarda.map(() => '?').join(',')}) AND s.quantidade > ${Q.QTD_FOLGA}`,
      [materialId, ...semGuarda]);
      const somado = new Map();
      for (const x of porLinha) {
        const q = Q.qtd(num(x.q) - menosNoPar(x.lote_id, x.localizacao_id));
        if (q <= Q.QTD_FOLGA) continue;
        const k = `${Number(x.lote_id)}|${Number(x.b)}`;
        somado.set(k, { lote_id: Number(x.lote_id), b: Number(x.b), q: Q.qtd(((somado.get(k) || {}).q || 0) + q) });
      }
      rows.length = 0;
      rows.push(...somado.values());
    }
    for (const r of rows) {
      if (Number(r.b) === 1) { comBloqueada.add(Number(r.lote_id)); continue; }
      comLivre.add(Number(r.lote_id));
      foraDaBloqueada.set(Number(r.lote_id), num(r.q));
    }
  }
  // Etapa 365: o material que aceita saldo negativo fica como antes (o motor nao confere o endereco do lote nele — Etapas 283/289/292)
  let pulaBloqueada = false;
  if (comBloqueada.size) {
    const mat = await dbGet(db, 'SELECT permite_saldo_negativo FROM materiais_almoxarifado WHERE id = ?', [materialId]);
    const glob = await negativoGlobal(db);
    pulaBloqueada = !!mat && Number(mat.permite_saldo_negativo) !== 1 && !(glob && glob.valor === '1');
  }
  const soBloqueado = (id) => !lotesComGuarda.has(id) && !comLivre.has(id);
  const ordenados = [...lotes.filter((l) => !soBloqueado(Number(l.id))), ...lotes.filter((l) => soBloqueado(Number(l.id)))];
  return ordenados.map((l) => {
    const loteId = Number(l.id);
    const insp = (inspecao.get(loteId) || 0) + (retido.get(loteId) || 0); // Etapa 217: o retido desconta junto da inspecao
    // Sem parte guardada no lote: como na T0 — uma fatia pelo lote, o claim escolhe a linha (o livro sem endereco, D (51)).
    // Etapa 365 (C571, B1806; RN-365.01..07): com linha numa prateleira bloqueada, `semBloqueada` = o que a fatia pelo lote pode levar sem tocar
    // nela (o menor entre o livre do lote e o fisico fora da bloqueada) — o claim do motor drena as livres primeiro e so chega a bloqueada se
    // a fatia passar disso. `dividirPorLotes` limita a fatia a ele e passa o resto ao lote seguinte.
    if (!lotesComGuarda.has(loteId)) {
      const saldo = Q.qtd(Number(l.saldo) - insp);
      if (!pulaBloqueada || !comBloqueada.has(loteId)) return { lote_id: loteId, saldo };
      return { lote_id: loteId, saldo, semBloqueada: Q.qtd(Math.max(0, Math.min(saldo, foraDaBloqueada.get(loteId) || 0))) };
    }
    // Com parte guardada: o livre de cada linha = saldo da linha - a parte guardada NAQUELE (lote, endereco); a inspecao desconta no
    // nivel do lote (nao se sabe em que linha esta). Ordem: a do claim (padrao primeiro, depois a maior), pulando o livre 0. Fica de
    // fora a linha SEM endereco (a origem estrita precisa de um) e a de endereco BLOQUEADO (o motor recusa a origem bloqueada e
    // derrubaria a entrega): o que elas tem vai para o proximo lote ou para o resto sem lote.
    const doLote = linhas.filter((x) => Number(x.lote_id) === loteId)
      .map((x) => ({ ...x, livre: Math.max(0, Number(x.quantidade) - (guardadoPar.get(`${loteId}|${Number(x.localizacao_id)}`) || 0)) }))
      .sort((a, b) => ((b.localizacao_id === padrao) - (a.localizacao_id === padrao))
        || (Number(b.quantidade) - Number(a.quantidade)) || (a.id - b.id));
    const usaveis = doLote.filter((x) => x.localizacao_id != null && !Number(x.bloqueada) && x.livre > Q.QTD_FOLGA);
    const livreDoLote = doLote.reduce((s2, x) => s2 + x.livre, 0) - insp;
    const livreUsavel = usaveis.reduce((s2, x) => s2 + x.livre, 0);
    return { lote_id: loteId, saldo: Q.qtd(Math.min(livreDoLote, livreUsavel)),
      linhas: usaveis.map((x) => ({ localizacao_id: Number(x.localizacao_id), saldo: Q.qtd(x.livre) })) };
  }).filter((l) => todos || l.saldo > Q.QTD_FOLGA); // Etapa 267 (Fase 2): `todos` mantem o lote com guarda sem livre (o so lote confere)
}

/**
 * Etapa 267 (C471, B1633, RN-267.10/12/13) — as fatias por prateleira do SO LOTE (lote escolhido sem endereco): o lote com guarda que conta
 * (`lotesParaOAutomatico` devolve `linhas` so para ele — o livre de cada prateleira usavel, saldo menos a guarda ali, na ordem do claim)
 * divide `quantidade` pelas linhas. `null` = como hoje (uma SAIDA pelo lote): lote sem guarda que conte, fora da lista, ou as prateleiras
 * usaveis nao cobrem (o livre na linha sem endereco ou em prateleira bloqueada — tudo ou como hoje, o molde da B1398). So le; dentro das
 * duas travas da entrega.
 */
async function fatiasDoSoLote(db, materialId, loteId, quantidade, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId) {
  // Fase 5 da 267: `todos` — a mesma lista da conferencia. Sem ele o lote com peca presa e a guarda que fica do proprio item saia do filtro
  // `saldo > folga` (min(livre do lote - presa, usavel) = 0), a funcao devolvia null e o "como hoje" levava a guarda de outra requisicao.
  const l = (await lotesParaOAutomatico(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, { todos: true, requisicaoId }))
    .find((x) => Number(x.lote_id) === Number(loteId));
  if (!l || !Array.isArray(l.linhas)) return null;
  const { fatias, resto } = dividirPorLotes([{ ...l, saldo: quantidade }], quantidade);
  if (resto > Q.QTD_FOLGA || !fatias.length) return null;
  return fatias.map((f) => ({ localizacao_id: f.localizacao_id, quantidade: f.quantidade }));
}

/**
 * Etapa 289 (C567, B1686; RN-289.01..06) — a recusa que o motor daria ao SO LOTE (passada 1) cujo lote, na hora do pedaco, so tem saldo em
 * prateleira bloqueada (`validarEnderecoDoLoteNaSaida`, RN-239.01: a primeira linha do lote com saldo > folga, as bloqueadas por ultimo; a
 * linha sem endereco conta como livre), simulada ANTES de qualquer baixa. Na ordem do laco: as passadas 0 tiram do par exato (endereco + lote,
 * origem estrita — o motor confere que a linha cobre e tira dela); cada so lote anterior tira das livres primeiro e depois das bloqueadas (o
 * claim com `bloqueadasPorUltimo`; as fatias da 267 tiram so das livres e so quando cobrem — o mesmo total). O pedaco com serie tira igual: a
 * entrega nao pede a saida pela prateleira da serie (`saidaPelaSerie` e so da avulsa v2), o motor faz o claim de sempre (Fase 2, achado 1: a 1a
 * versao do plano dizia que o motor tirava pelas series; **estava errado**). Por linha (so as com saldo > folga; a negativa nao conta nem e
 * tirada — Fase 2, achado 2). O pedaco por leitura nao entra (inalcancavel: a leitura sem endereco e recusada antes). O material que aceita
 * saldo negativo (cadastro ou configuracao geral) fica de fora (o motor nao confere o endereco do lote). Devolve a frase do motor com o nome do
 * material (`⟨material⟩: Localização ⟨X⟩ está bloqueada`, o codigo da primeira bloqueada na ordem do motor) ou null. So le; dentro das duas
 * travas da entrega.
 */
async function soLoteAteABloqueada(db, planos, origemPorItem, seriesPorItem = new Map(),
  { autoPelaPadrao = new Set(), restoAutomatico, recusasPendentes = new Map() } = {}) {
  const soLote = [];
  for (const plano of planos) {
    const og = origemPorItem.get(plano.item.id);
    if (!og || og.origemId || !og.loteId || og.lido) continue;
    for (const pd of plano.pedacos) {
      if (pd.comOrigem && pd.passada === 1 && pd.quantidade > Q.QTD_FOLGA) soLote.push({ plano, pd, loteId: Number(og.loteId) });
    }
  }
  // Etapa 292 (D (289) 1, B1696; RN-292.01..07): o pedaco AUTOMATICO (passada 2) de item com serie e lote vai ao motor com o lote das series e
  // sem endereco (`baixar`) — o claim de sempre no lote, a mesma conferencia do endereco (e, no material que aceita saldo negativo, a da padrao).
  // Entra DEPOIS de todos os da passada 1, na ordem do laco (`planos` x `pedacos`). A '2p' (so de item sem serie) e o automatico sem serie de
  // outros itens tiram do lote antes dele e NAO entram: so tiram, entao sem eles o livre simulado fica maior ou igual ao real (nunca recusa a mais).
  // Etapa 293 (D (289) 3, B1697; RN-293.01..05): e, intercalado na mesma ordem, o automatico SEM serie do material com lote que aceita saldo
  // negativo e certamente vai ao motor sem endereco (`autoPelaPadrao`, calculado em `entregarSemTrava`): so a conferencia da padrao (a do ramo
  // `!linhas` abaixo), o que sobra da '2p' simulada (`restoAutomatico`). Intercalado, a recusa nomeia o item que o motor alcanca primeiro
  // (antes, D (292) 3, o item com serie depois dele). E a recusa pendente do automatico que nao e o primeiro do material sem lote (a 278
  // estendida, Fase 2 achado 1), na posicao do pedaco dela.
  for (const plano of planos) {
    const loteSeries = seriesPorItem.get(plano.item.id)?.loteSeries;
    const pelaPadrao = !loteSeries && !seriesPorItem.has(plano.item.id) && autoPelaPadrao.has(Number(plano.item.material_id));
    for (const pd of plano.pedacos) {
      if (pd.comOrigem || pd.passada !== 2) continue;
      if (recusasPendentes.has(pd)) soLote.push({ plano, pd, loteId: null, pendente: recusasPendentes.get(pd) });
      if (loteSeries && pd.quantidade > Q.QTD_FOLGA) soLote.push({ plano, pd, loteId: Number(loteSeries) });
      if (pelaPadrao && (restoAutomatico ? restoAutomatico(plano, pd) : pd.quantidade) > Q.QTD_FOLGA) {
        soLote.push({ plano, pd, loteId: null, pelaPadrao: true });
      }
    }
  }
  if (!soLote.length) return null;
  const linhasDe = new Map(); // `${material}|${lote}` -> linhas do lote (lidas uma vez), ou null (material fora)
  const negativo = new Map();
  const ler = async (item, loteId) => {
    const mid = Number(item.material_id);
    const k = `${mid}|${loteId}`;
    if (linhasDe.has(k)) return linhasDe.get(k);
    if (!negativo.has(mid)) negativo.set(mid, !!(await saldoDisponivelParaItem(db, item)).permite_negativo);
    const linhas = negativo.get(mid) ? null : await dbAll(db, `SELECT s.id, s.localizacao_id, s.quantidade, lc.codigo,
        COALESCE(lc.bloqueada, 0) AS bloqueada, m.localizacao_padrao_id AS padrao
      FROM estoque_saldo_almoxarifado s JOIN materiais_almoxarifado m ON m.id = s.material_id
      LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
      WHERE s.material_id = ? AND s.lote_id = ? AND s.quantidade > 0`, [mid, loteId]);
    if (linhas) linhas.forEach((l) => { l.quantidade = Number(l.quantidade); l.bloqueada = Number(l.bloqueada) === 1; });
    linhasDe.set(k, linhas);
    return linhas;
  };
  for (const { plano, loteId, pelaPadrao, pendente } of soLote) if (!pelaPadrao && !pendente) await ler(plano.item, loteId); // eslint-disable-line no-await-in-loop
  // as passadas 0 (par exato) — so nos lotes que um so lote cita
  for (const plano of planos) {
    const og = origemPorItem.get(plano.item.id);
    // Etapa 292 (Fase 2, RN-292.09): a passada 0 confirmada pela etiqueta lida tambem tira do par exato (endereco informado + lote, origem
    // estrita: o motor confere a leitura contra o endereco e tira dele). Antes ficava de fora (conservador) e o automatico com serie do mesmo
    // lote, depois dela, recusava com a parte baixada.
    if (!og || !og.origemId || !og.loteId) continue;
    const linhas = linhasDe.get(`${Number(plano.item.material_id)}|${Number(og.loteId)}`);
    if (!linhas) continue;
    const q = plano.pedacos.filter((pd) => pd.comOrigem && pd.passada === 0).reduce((s, pd) => s + pd.quantidade, 0);
    const l = linhas.find((x) => Number(x.localizacao_id) === Number(og.origemId));
    if (l) l.quantidade = Q.qtd(Math.max(0, l.quantidade - q));
  }
  const ordemDoMotor = (a, b) => (a.bloqueada - b.bloqueada)
    || ((Number(b.localizacao_id) === Number(b.padrao)) - (Number(a.localizacao_id) === Number(a.padrao)))
    || (b.quantidade - a.quantidade) || (a.id - b.id);
  for (const { plano, pd, loteId, pendente } of soLote) {
    if (pendente) return pendente;
    const linhas = linhasDe.get(`${Number(plano.item.material_id)}|${loteId}`);
    if (!linhas) {
      // Fase 5 (achado 1, reproduzido): o material que aceita saldo negativo — o motor confere a PADRAO na saida pelo lote sem endereco
      // (`validarLocalizacaoParaMovimento(resolveLocalizacaoSaida(material, null))`), em qualquer estado do saldo: a mesma conferencia aqui,
      // antes de qualquer baixa, com a mesma frase (antes vinha depois de baixar os itens anteriores).
      // eslint-disable-next-line no-await-in-loop
      const mat = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [plano.item.material_id]);
      try {
        // eslint-disable-next-line no-await-in-loop
        if (mat) await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id || null, mat, 'origem');
      } catch (e) {
        return `${plano.item.material_nome}: ${e.message}`;
      }
      continue;
    }
    const comSaldo = linhas.filter((x) => x.quantidade > Q.QTD_FOLGA).sort(ordemDoMotor);
    if (comSaldo.length && comSaldo[0].bloqueada) return `${plano.item.material_nome}: Localização ${comSaldo[0].codigo} está bloqueada`;
    let falta = pd.quantidade;
    for (const x of comSaldo) { // ja na ordem do claim: livres primeiro, depois as bloqueadas
      if (falta <= Q.QTD_FOLGA) break;
      // Etapa 365 (C571, D (292) 1, B1806): as livres nao cobrem o pedaco -> o claim chegaria a bloqueada; recusa antes de baixar (antes tirava dela)
      if (x.bloqueada) return `${plano.item.material_nome}: Localização ${x.codigo} está bloqueada`;
      const t = Math.min(falta, x.quantidade);
      x.quantidade = Q.qtd(x.quantidade - t);
      falta = Q.qtd(falta - t);
    }
  }
  return null;
}

/**
 * Etapa 207 (B1396-B1399, Fase 2 I3/M1) — as fatias por endereco da parte automatica SEM lote (material sem controle de lote, ou o resto
 * sem lote do que tem). A guarda sem lote (`lote_separacao_id IS NULL`) das caixas vivas do material — de TODAS as requisicoes (B1399) —
 * desconta por endereco das linhas sem lote com saldo; se o claim de hoje levaria guarda e o livre usavel cobre `quantidade`, devolve as
 * fatias `{ localizacao_id, quantidade }` na ordem do claim sem as linhas que ficam de fora (padrao, maior linha, id — a mesma de
 * `lotesParaOAutomatico`), e cada uma vai ao motor com o endereco e origem estrita (`baixar(..., enderecoDaFatia)`). `null` = o chamador
 * baixa como hoje (uma SAIDA sem endereco):
 *  - o claim de hoje (simulado sobre TODAS as linhas sem lote, a sem endereco e a bloqueada inclusive) nao tira de nenhum endereco mais do
 *    que o livre dele (Fase 5 S1, B1406) — a baixa de hoje nao leva guarda;
 *  - nenhuma guarda com `guardaQueConta > folga` (B1397) — decidido ANTES de ler o saldo, pela conta da entrega (nao pela parte gravada
 *    no banco, que so cai no finally): a V1 da 136 (o irmao sai inteiro da origem na mesma entrega) fica byte a byte como hoje;
 *  - o livre usavel nao cobre (B1398: tudo ou como hoje — fatias + resto sem endereco voltaria ao mesmo poco e levaria a guarda, e com a
 *    padrao bloqueada recusaria depois das fatias baixadas). Usavel = endereco que existe (M1: `lc.id` nao nulo), nao bloqueado, livre >
 *    folga; a linha sem endereco e a bloqueada ficam de fora (C492).
 * So le; dentro das duas travas da entrega (B1403).
 */
async function fatiasSemLoteParaOAutomatico(db, materialId, quantidade, saiuDaOrigemPorItem, parteQueFicaPorItem, tiradoPorLoc, requisicaoId) {
  const base = await claimSemLoteLevaGuarda(db, materialId, quantidade, saiuDaOrigemPorItem, parteQueFicaPorItem, tiradoPorLoc, requisicaoId);
  if (!base) return null;
  const alvo = Q.qtd(quantidade);
  const usaveis = base.ordemDoClaim
    .filter((x) => x.localizacao_id != null && x.lc_id != null && !Number(x.bloqueada) && x.livre > Q.QTD_FOLGA);
  if (usaveis.reduce((s2, x) => s2 + x.livre, 0) + Q.QTD_FOLGA < alvo) return null; // B1398: nao cobre — como hoje
  const fatias = [];
  let falta = alvo;
  for (const x of usaveis) {
    if (falta <= Q.QTD_FOLGA) break;
    const t = Q.qtd(Math.min(falta, x.livre));
    if (t <= Q.QTD_FOLGA) continue;
    fatias.push({ localizacao_id: Number(x.localizacao_id), quantidade: t });
    falta = Q.qtd(falta - t);
  }
  return fatias;
}

/**
 * Etapa 252 (C493, RN-252.20/21/22; revoga a B1404 na parte do irmao) — as fatias por ENDERECO DA SERIE da parte automatica de item com
 * serie em material sem lote (series sem lote). So quando a baixa de sempre (uma SAIDA sem endereco) levaria guarda sem lote que conta — a
 * mesma regua da Etapa 207 (`claimSemLoteLevaGuarda`). Devolve `[{ localizacao_id, serie_ids }]` (enderecos na ordem em que aparecem nas
 * series) ou null (como hoje): alguma serie com lote ou sem endereco; endereco que nao existe ou bloqueado; o livre (linha sem lote − guarda
 * que conta) nao cobre as series dele; ou (Fase 2, item 1, C76) o endereco gravado na serie nao e confiavel — mais series EM_ESTOQUE sem lote
 * ali do que a linha sem lote (a transferencia move a linha e deixa a serie). Antes a serie B1 saia da maior linha (A), levando a peca que
 * o irmao separou de A e deixando A com 2 linhas e 3 series (o irmao, num clique: "nao serve mais"). So le; dentro das duas travas da entrega.
 */
async function fatiasDaSerieSemLote(db, materialId, serieIds, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId) {
  if (!serieIds.length) return null;
  // Etapa 366 (D (284) 2, B1808): com a requisicao, a guarda le tambem as OUTRAS prateleiras das outras requisicoes (`itensEPartesSql`, a
  // regua da 284) — antes so as origens: a serie de C saia de B, a outra prateleira de R1 (B ia a 1 e a entrega de R1 tirava do automatico).
  const base = await claimSemLoteLevaGuarda(db, materialId, serieIds.length, saiuDaOrigemPorItem, parteQueFicaPorItem, undefined, requisicaoId);
  if (!base) return null;
  const series = await dbAll(db, `SELECT id, localizacao_id, lote_id FROM series_almoxarifado
    WHERE material_id = ? AND id IN (${serieIds.map(() => '?').join(',')})`, [materialId, ...serieIds]);
  if (series.length !== serieIds.length) return null;
  const locDe = new Map(series.map((x) => [Number(x.id), x]));
  const grupos = new Map();
  for (const id of serieIds) {
    const x = locDe.get(Number(id));
    if (!x || x.lote_id != null || x.localizacao_id == null) return null;
    const loc = Number(x.localizacao_id);
    if (!grupos.has(loc)) grupos.set(loc, []);
    grupos.get(loc).push(Number(id));
  }
  for (const [loc, ids] of grupos) {
    const linha = base.ordemDoClaim.find((x) => Number(x.localizacao_id) === loc);
    if (!linha || linha.lc_id == null || Number(linha.bloqueada) || linha.livre + Q.QTD_FOLGA < ids.length) return null;
    // eslint-disable-next-line no-await-in-loop
    const n = await dbGet(db, `SELECT COUNT(*) as n FROM series_almoxarifado
      WHERE material_id = ? AND localizacao_id = ? AND lote_id IS NULL AND status = 'EM_ESTOQUE'`, [materialId, loc]);
    if (Number(n.n) > Number(linha.quantidade) + Q.QTD_FOLGA) return null;
  }
  return [...grupos.entries()].map(([localizacao_id, ids]) => ({ localizacao_id, serie_ids: ids }));
}

/**
 * Etapa 293 (B1697): a guarda sem lote que conta, por endereco (extraida de `claimSemLoteLevaGuarda` sem mudar a conta — a conferencia da padrao
 * do automatico com lote no saldo negativo pergunta so se ela existe). So le.
 */
async function guardaSemLotePorEndereco(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId) {
  const viva = caixaVivaSql('r');
  const guardas = await dbAll(db, `SELECT ir.id, ir.origem_separacao_id as loc_id, ${PARTE_ORIGEM_SQL} as q
    FROM ${itensEPartesSql({ semPartesDe: requisicaoId, todas: requisicaoId != null })} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ir.lote_separacao_id IS NULL AND ${viva.sql}`,
  [materialId, ...viva.params]);
  const guardadoLoc = new Map();
  for (const g of guardas) {
    const q = guardaQueConta(g, saiuDaOrigemPorItem, parteQueFicaPorItem);
    if (q <= Q.QTD_FOLGA) continue;
    guardadoLoc.set(Number(g.loc_id), (guardadoLoc.get(Number(g.loc_id)) || 0) + q);
  }
  return guardadoLoc;
}

/**
 * Etapa 207 (B1397/B1406), extraida na Etapa 252 sem mudar o resultado: a guarda sem lote que conta por endereco e a simulacao do claim
 * de sempre. null = sem guarda que conte, ou o claim de sempre nao a levaria (o chamador baixa como hoje); senao `{ ordemDoClaim }` (linhas
 * sem lote com saldo, na ordem do claim, cada uma com `livre` = quantidade − guarda que conta no endereco).
 */
async function claimSemLoteLevaGuarda(db, materialId, quantidade, saiuDaOrigemPorItem, parteQueFicaPorItem, tiradoPorLoc, requisicaoId) {
  const guardadoLoc = await guardaSemLotePorEndereco(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId);
  if (!guardadoLoc.size) return null; // B1397: sem guarda sem lote que conte — como hoje, sem ler o saldo
  const alvo = Q.qtd(quantidade);
  const padrao = (await dbGet(db, 'SELECT localizacao_padrao_id p FROM materiais_almoxarifado WHERE id = ?', [materialId]) || {}).p || null;
  const lidas = await dbAll(db, `SELECT s.id, s.localizacao_id, s.quantidade, lc.id as lc_id, COALESCE(lc.bloqueada, 0) as bloqueada
    FROM estoque_saldo_almoxarifado s LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id IS NULL AND s.quantidade > 0`, [materialId]);
  // Etapa 278 (C562): a previa da padrao bloqueada le as linhas como estarao na hora do automatico — menos o que os pedacos com origem
  // (endereco, sem lote) do mesmo material tiram antes (passada 0). Sem `tiradoPorLoc` (todos os outros chamadores), as linhas de agora.
  const linhas = !tiradoPorLoc || !tiradoPorLoc.size ? lidas : lidas
    .map((x) => ({ ...x, quantidade: Q.qtd(Number(x.quantidade) - (x.localizacao_id != null ? (tiradoPorLoc.get(Number(x.localizacao_id)) || 0) : 0)) }))
    .filter((x) => Number(x.quantidade) > 0);
  // Fase 5 S1 (B1406): a ordem do claim de hoje (`claimSaldoSemLote`: a preferida — a padrao, ou a SEM endereco quando nao ha padrao —,
  // depois a maior, depois o id) sobre TODAS as linhas sem lote com saldo, inclusive a sem endereco e a bloqueada (o claim nao as pula).
  const ordemDoClaim = linhas.map((x) => ({ ...x, livre: Math.max(0, Number(x.quantidade) - (guardadoLoc.get(Number(x.localizacao_id)) || 0)) }))
    .sort((a, b) => ((b.localizacao_id === padrao) - (a.localizacao_id === padrao))
      || (Number(b.quantidade) - Number(a.quantidade)) || (a.id - b.id));
  // Simula o claim: se nenhuma retirada passa do livre do seu endereco, a baixa de hoje nao leva guarda -> null (uma SAIDA, como hoje).
  // Sem isto a fatia pulava a linha sem endereco que o claim baixaria primeiro e tirava de outro endereco o livre que outra requisicao ia
  // escolher (R3 "sobra 0"). O que sobra do claim vai negativo na preferida: nao leva guarda que ainda esteja na prateleira.
  let restaDoClaim = alvo;
  let claimLevaGuarda = false;
  for (const x of ordemDoClaim) {
    if (restaDoClaim <= Q.QTD_FOLGA) break;
    const take = Q.qtd(Math.min(restaDoClaim, Number(x.quantidade)));
    if (take > x.livre + Q.QTD_FOLGA) { claimLevaGuarda = true; break; }
    restaDoClaim = Q.qtd(restaDoClaim - take);
  }
  if (!claimLevaGuarda) return null;
  return { ordemDoClaim };
}

/**
 * Etapa 206 (B1388, Fase 2 item 5) — a recusa da entrega que tiraria de lote impedido: o material, o item, quanto falta (o total do
 * material), cada lote impedido com o motivo e o saldo, e o que fazer. O motivo segue a regua do motor: o STATUS primeiro (minusculo); se
 * ATIVO, "vencido em DD/MM/AAAA" (a data de tela, nao o ISO). `nadaSai` (omitido: falta = quantidade do item) troca o "entregue N a menos"
 * por "nada sai deste material" — quando o automatico deste material nao tem de onde tirar nada.
 */
function fraseEntregaLoteImpedido(nomeMaterial, qtyDoItem, unidade, falta, impedidos, nadaSai) {
  const qu = (q, un) => [numeroPtBr(Q.qtd(num(q))), un].filter((x) => x !== undefined && x !== null && x !== '').join(' ');
  const motivoDoLote = (l) => {
    if (l.status !== 'ATIVO') return String(l.status).toLowerCase();
    const [aaaa, mm, dd] = String(l.data_validade || '').substr(0, 10).split('-');
    return `vencido em ${dd}/${mm}/${aaaa}`;
  };
  const nada = nadaSai === undefined ? Math.abs(num(falta) - num(qtyDoItem)) <= Q.QTD_FOLGA : !!nadaSai;
  return `${nomeMaterial}: não é possível entregar ${qu(qtyDoItem, unidade)} — faltam ${qu(falta, unidade)} em lote que pode sair. `
    + `Em lote impedido: ${impedidos.map((l) => `${l.codigo} (${motivoDoLote(l)}, ${qu(l.quantidade, unidade)})`).join(', ')}. `
    + `Libere o lote (mude o status ou libere o vencimento) ou ${nada ? 'nada sai deste material' : `entregue ${qu(falta, unidade)} a menos`}.`;
}

/**
 * Etapa 273 (C485, RN-273.07/.09; B1652) — os lotes do material com parte guardada (`PARTE_ORIGEM_SQL`) de caixa viva que o automatico
 * pula, e os numeros das requisicoes: `{ lotes: [codigo], reqs: [numero] }` ou null. As outras requisicoes pela parte do banco; a desta
 * entrega so pelo que FICA depois dela (`guardaQueConta`, a regua do proprio automatico: o item que entrega a guarda inteira nao conta).
 * A mesma folga por item da 206. So le (dentro das travas da entrega).
 */
async function outrasCaixasNoMaterial(db, materialId, requisicaoId, saiuSimulado, parteQueFicaPorItem, { daConferencia = false } = {}) {
  const viva = caixaVivaSql('r');
  // Fase 5 (achado 2): so o lote que TAMBEM tem saldo numa linha que o automatico pula (prateleira bloqueada ou sem endereco) — e o que
  // faz a falta; a guarda num lote sem essa linha nao explica a falta (a inspecao antiga de outro lote segue como antes, B1640).
  const rows = await dbAll(db, `SELECT ir.id, ir.requisicao_id AS rid, lt.codigo, r.numero, ${PARTE_ORIGEM_SQL} as q,
      EXISTS (SELECT 1 FROM estoque_saldo_almoxarifado pbs JOIN localizacoes_almoxarifado pblc ON pblc.id = pbs.localizacao_id
        WHERE pbs.material_id = ir.material_id AND pbs.lote_id = ir.lote_separacao_id AND pbs.quantidade > ${Q.QTD_FOLGA}
          AND COALESCE(pblc.bloqueada, 0) = 1) AS tem_bloqueada
    FROM ${itensEPartesSql({ semPartesDe: requisicaoId, todas: requisicaoId != null })} ir JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    JOIN lotes_almoxarifado lt ON lt.id = ir.lote_separacao_id
    WHERE ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ${viva.sql}
      AND EXISTS (SELECT 1 FROM estoque_saldo_almoxarifado ocs LEFT JOIN localizacoes_almoxarifado oclc ON oclc.id = ocs.localizacao_id
        WHERE ocs.material_id = ir.material_id AND ocs.lote_id = ir.lote_separacao_id AND ocs.quantidade > ${Q.QTD_FOLGA}
          AND (ocs.localizacao_id IS NULL OR COALESCE(oclc.bloqueada, 0) = 1))
    ORDER BY lt.codigo, r.numero`, [materialId, ...viva.params]);
  // Etapa 275 (RN-275.06, C560): na conferencia (a falta ja medida), a guarda de um item DESTA entrega que sai inteira tambem conta, pela
  // parte, quando o lote dela tem saldo em prateleira BLOQUEADA: ela e consumida pelo dono e nao sobra para o irmao, e o automatico do irmao
  // ia a prateleira bloqueada — o motor recusava no meio do laco, DEPOIS de baixar o dono (400 com a frase crua e estoque movido). So a
  // bloqueada: a linha sem endereco o automatico drena e entrega certo (Fase 2, achado 6). O teto do detalhe e da Fila chama sem a opcao.
  const daPropriaQueSai = (g) => daConferencia && saiuSimulado && saiuSimulado.has(Number(g.id)) && Number(g.tem_bloqueada) === 1
    && (Number(g.q) || 0) > Q.QTD_FOLGA;
  const contam = rows.filter((g) => (Number(g.rid) === Number(requisicaoId)
    ? guardaQueConta(g, saiuSimulado, parteQueFicaPorItem) : (Number(g.q) || 0)) > Q.QTD_FOLGA || daPropriaQueSai(g));
  if (!contam.length) return null;
  return { lotes: [...new Set(contam.map((x) => x.codigo))], reqs: [...new Set(contam.map((x) => x.numero))].sort() };
}

/** Etapa 273 (C485, E2 do plano) — a recusa da entrega cuja falta vem do lote guardado por outra requisicao (prateleira bloqueada/sem endereco). */
function fraseEntregaGuardaDeOutra(nomeMaterial, qtyDoItem, unidade, falta, outra, nadaSai) {
  const qu = (q) => [numeroPtBr(Q.qtd(num(q))), unidade].filter((x) => x !== undefined && x !== null && x !== '').join(' ');
  return `${nomeMaterial}: não é possível entregar ${qu(qtyDoItem)} — faltam ${qu(falta)} em lote que pode sair. O resto `
    + `${outra.lotes.length > 1 ? 'dos lotes' : 'do lote'} ${outra.lotes.join(', ')} está separado `
    + `${outra.reqs.length > 1 ? 'nas caixas de' : 'na caixa de'} ${outra.reqs.join(', ')} ou em prateleira bloqueada ou sem `
    + `endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira livre, ou ${nadaSai ? 'nada sai deste material'
      : `entregue ${qu(falta)} a menos`}.`;
}

/** Etapa 206 (Fase 5, R1): o `cabe(m)` da conferencia (a formula abaixo), fora dela — o detalhe e a fila usam a mesma conta. So le. */
async function cabeDoAutomaticoPeloLote(db, materialId, itensDaEntrega, origemPorItem, saiuSimulado, parteQueFicaPorItem) {
  const k = String(materialId);
  const pedidoLote = new Map();
  let pedidoSemLote = 0;
  for (const x of itensDaEntrega) {
    if (String(x.item.material_id) !== k) continue;
    const o = origemPorItem.get(x.item.id);
    if (!o || num(o.qtdComOrigem) <= Q.QTD_FOLGA) continue;
    if (o.loteId) pedidoLote.set(Number(o.loteId), (pedidoLote.get(Number(o.loteId)) || 0) + num(o.qtdComOrigem));
    else pedidoSemLote += num(o.qtdComOrigem);
  }
  const lotes = await lotesParaOAutomatico(db, materialId, saiuSimulado, parteQueFicaPorItem,
    { requisicaoId: itensDaEntrega.length ? itensDaEntrega[0].item.requisicao_id : undefined });
  let cabe = 0;
  // Etapa 275 (RN-275.06, C560): o saldo do lote em prateleira BLOQUEADA nao cabe no automatico (o motor nao tira de la, RN-239.01) — sem
  // descontar, o lote cuja guarda propria sai inteira nesta entrega contava as pecas da prateleira bloqueada para o irmao, a conferencia
  // deixava passar e o motor recusava no meio do laco, depois de baixar o dono. Aqui so se le (a fila do automatico nao muda, Etapa 239).
  // Fase 5 (achado 1): o que fica e o MENOR entre o livre do lote (`l.saldo`, ja sem a inspecao e o retido) e o fisico fora da prateleira
  // bloqueada — subtrair a bloqueada do livre contava duas vezes a peca retida que esta justamente na bloqueada (recusava uma entrega certa).
  const foraDaBloqueada = new Map((await dbAll(db, `SELECT s.lote_id, SUM(s.quantidade) AS q,
      SUM(CASE WHEN COALESCE(lc.bloqueada, 0) = 1 THEN s.quantidade ELSE 0 END) AS b
    FROM estoque_saldo_almoxarifado s LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id IS NOT NULL AND s.quantidade > 0 GROUP BY s.lote_id`, [materialId]))
    .map((r) => [Number(r.lote_id), num(r.q) - num(r.b)]));
  for (const l of lotes) {
    // so o lote SEM guarda (uma fatia pelo lote): o com guarda ja volta so com o livre das prateleiras usaveis (`linhas`)
    const k2 = Number(l.lote_id);
    const usavel = l.linhas || !foraDaBloqueada.has(k2) ? num(l.saldo) : Math.min(num(l.saldo), foraDaBloqueada.get(k2));
    cabe += Math.max(0, usavel - (pedidoLote.get(k2) || 0));
  }
  const sl = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND lote_id IS NULL AND quantidade > 0`, [materialId]);
  cabe += Math.max(0, num(sl && sl.q) - pedidoSemLote);
  return Math.round(cabe * 1e6) / 1e6;
}

/**
 * Etapa 283 (D (275) 1, C565; RN-283.01..08) — os lotes como a parte AUTOMATICA de material com controle de lote os encontra, para saber ate
 * onde ela anda antes de chegar a um lote que so tem saldo em prateleira BLOQUEADA. A fila do automatico (`lotesParaOAutomatico`, Etapa 239)
 * poe esse lote por ultimo e o motor o recusa ("Localizacao X esta bloqueada", RN-239.01, `validarEnderecoDoLoteNaSaida`): o resto sem lote
 * nunca e alcancado. Um lote que comeca em prateleira livre sai inteiro numa baixa (o claim drena a livre e depois a bloqueada) — mas, drenada a
 * livre, a baixa SEGUINTE o encontra so na bloqueada (Fase 2, achado 1). Por lote: `cap` (o que o automatico tira dele: o saldo da fila, menos o
 * que os pedacos com origem tiram), `livre` (o fisico em linha fora de prateleira bloqueada, menos o mesmo) e, no lote com guarda, `livre` =
 * `cap` (a fila ja so traz as prateleiras usaveis). null quando a regra nao vale: nenhuma linha de lote em prateleira bloqueada (o caso comum,
 * uma leitura so) ou material que aceita saldo negativo (o motor nao confere o endereco do lote — Fase 2, achado 2). So le.
 */
async function lotesAteABloqueada(db, materialId, saiuSimulado, parteQueFicaPorItem, tiradoPorLote = new Map(), requisicaoId) {
  const algumaBloqueada = await dbGet(db, `SELECT 1 AS x FROM estoque_saldo_almoxarifado s JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id IS NOT NULL AND s.quantidade > ${Q.QTD_FOLGA} AND COALESCE(lc.bloqueada, 0) = 1 LIMIT 1`, [materialId]);
  if (!algumaBloqueada) return null;
  const mat = await dbGet(db, 'SELECT permite_saldo_negativo, localizacao_padrao_id FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  if (!mat || Number(mat.permite_saldo_negativo) === 1) return null;
  const glob = await negativoGlobal(db);
  if (glob && glob.valor === '1') return null;
  const fila = await lotesParaOAutomatico(db, materialId, saiuSimulado, parteQueFicaPorItem, { requisicaoId });
  const fora = new Map((await dbAll(db, `SELECT s.lote_id, SUM(s.quantidade) AS q FROM estoque_saldo_almoxarifado s
    LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
    WHERE s.material_id = ? AND s.lote_id IS NOT NULL AND s.quantidade > ${Q.QTD_FOLGA} AND COALESCE(lc.bloqueada, 0) = 0
    GROUP BY s.lote_id`, [materialId])).map((r) => [Number(r.lote_id), num(r.q)]));
  // Fase 5 (T5): a ordem de VENCIMENTO de cada lote (a da fila antes de o lote so na bloqueada ir para o fim) — drenada a livre de um lote, a
  // baixa seguinte refaz a fila e ele entra entre os so na bloqueada nessa ordem; manter a ordem da 1a fila nomeava a prateleira errada.
  const fefo = new Map((await lotService.listarLotesDoMaterial(db, materialId, { apenasComSaldo: true })).map((l, i) => [Number(l.id), i]));
  const lotes = fila.map((l, i) => {
    const t = tiradoPorLote.get(Number(l.lote_id)) || 0;
    const cap = Math.max(0, num(l.saldo) - t);
    return { lote_id: Number(l.lote_id), cap, livre: Array.isArray(l.linhas) ? cap : Math.max(0, (fora.get(Number(l.lote_id)) || 0) - t),
      fefo: fefo.has(Number(l.lote_id)) ? fefo.get(Number(l.lote_id)) : 1e9 + i };
  });
  const codigoDe = async (loteId) => {
    const linha = await dbGet(db, `SELECT lc.codigo FROM estoque_saldo_almoxarifado s
      LEFT JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
      WHERE s.material_id = ? AND s.lote_id = ? AND s.quantidade > ${Q.QTD_FOLGA}
      ORDER BY COALESCE(lc.bloqueada, 0) DESC, (s.localizacao_id IS ?) DESC, s.quantidade DESC, s.id LIMIT 1`,
    [materialId, loteId, mat.localizacao_padrao_id || null]); // a bloqueada primeiro: o lote drenado na simulacao ainda tem a livre no banco
    return linha ? linha.codigo : null;
  };
  return { lotes, codigoDe };
}

/**
 * Etapa 325 (D (293) 1, B1707; RN-325.01..05) — o primeiro pedaco automatico de material com lote que aceita saldo negativo (e com parte
 * guardada que conta em algum lote) que CERTAMENTE leva alguma fatia ao motor sem endereco — fatia de lote sem guarda (Etapa 197: uma SAIDA
 * pelo lote, sem endereco) ou o resto sem lote (sem guarda sem lote, uma SAIDA sem endereco). Nesse material o motor confere a padrao em toda
 * saida sem endereco; com ela bloqueada, recusa. A fila FEFO (`fila` = `lotesParaOAutomatico(..., { todos: true })`, lida antes de qualquer
 * baixa) e relida na hora de cada pedaco, depois das baixas anteriores; aqui so se afirma o que vale em qualquer caso:
 *  - a guarda nao muda durante a entrega (itens desta entrega pelo `parteQueFica` fixo; os outros pela parte do banco), entao o lote com
 *    guarda continua com guarda, o sem guarda continua sem, e o que os lotes com guarda podem dar por prateleira so diminui (teto: o `saldo`
 *    de agora, somado);
 *  - (a) pela soma: os automaticos do material ate o pedaco pedem mais do que esse teto — o que passa sai sem endereco em algum deles;
 *  - (b) pela fila: um lote sem guarda que certamente ainda tem saldo na hora do pedaco (o saldo de agora menos o que as passadas 0/1 e a '2p'
 *    tiram dele, `tiradoPorLote`, e menos TUDO o que os automaticos anteriores pedem) e nao pode ir para o fim da fila (nenhuma linha em
 *    prateleira bloqueada, Etapa 239) vem antes de lotes com guarda cujo teto nao cobre o pedaco. Um lote sem guarda antes dele, se estiver
 *    la e for alcancado, ja sai sem endereco — por isso nao entra na conta.
 * Conservadora: o que ela nao sabe afirmar fica de fora (nunca recusa a mais). `autos` na ordem do laco: `[{ plano, pd, q }]`. -> o item de
 * `autos` ou null. Pura.
 */
/**
 * Etapa 368 (D (325) 1, B1811; RN-368.06/.07) — a fila FEFO da parte automatica seguida pedaco a pedaco, como o laco a le: para cada
 * automatico (na ordem do laco), `lotesParaOAutomatico` com o que as passadas 0 (par exato) e os automaticos anteriores tiraram de cada
 * (lote, endereco), e `dividirPorLotes`. Devolve o primeiro automatico que leva alguma fatia sem endereco (lote sem guarda) ou um resto que os
 * lotes nao cobrem — no material com lote que aceita saldo negativo, sem guarda sem lote, os dois vao ao motor sem endereco e a padrao
 * recusa — ou null. So vale quando todo pedaco com origem do material e par exato (o chamador confere). So le.
 * `soOResto` (B1812, material sem saldo negativo): so o resto que os lotes nao cobrem conta (a fatia sem endereco vai pelo endereco do lote,
 * que a 283 confere); a fatia pelo lote sem guarda desconta no lote (chave "lote|null").
 */
async function automaticoSemEnderecoNaFila(db, materialId, autos, tiradoPar0, saiuDaOrigemPorItem, parteQueFicaPorItem, requisicaoId,
  { soOResto = false, restos = null, paraNoSemEndereco = false } = {}) {
  const tiradoPar = new Map(tiradoPar0);
  for (const a of autos) {
    // eslint-disable-next-line no-await-in-loop
    const fila = await lotesParaOAutomatico(db, materialId, saiuDaOrigemPorItem, parteQueFicaPorItem, { requisicaoId, tiradoPar });
    const { fatias, resto } = dividirPorLotes(fila, a.q);
    // Etapa 370 (B1815): com `restos` (um Map), o resto de CADA automatico (o que os lotes nao cobrem) e anotado e a fila segue ate o fim
    // Etapa 395 (B1950): com `paraNoSemEndereco`, para no primeiro automatico com fatia pelo lote sem endereco (saldo negativo: a padrao)
    if (restos) {
      if (resto > Q.QTD_FOLGA) restos.set(a, resto);
      if (paraNoSemEndereco && fatias.some((f) => !f.localizacao_id)) return a;
    } else if (resto > Q.QTD_FOLGA || (!soOResto && fatias.some((f) => !f.localizacao_id))) return a;
    for (const f of fatias) {
      // Etapa 368 (`soOResto`): a fatia pelo lote sem guarda (sem endereco) desconta no saldo do lote (chave "lote|null"); o resto e o mesmo
      const k = `${Number(f.lote_id)}|${f.localizacao_id ? Number(f.localizacao_id) : null}`;
      tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + f.quantidade));
    }
  }
  return null;
}

function automaticoCertoSemEndereco(fila, autos, tiradoPorLote, lotesComBloqueada) {
  const tetoComGuarda = fila.filter((l) => Array.isArray(l.linhas)).reduce((s, l) => s + Math.max(0, num(l.saldo)), 0);
  let pedidoAntes = 0;
  for (const a of autos) {
    let antes = 0;
    for (const l of fila) {
      if (Array.isArray(l.linhas)) { antes += Math.max(0, num(l.saldo)); continue; }
      const id = Number(l.lote_id);
      if (lotesComBloqueada.has(id)) continue;
      const certo = num(l.saldo) - ((tiradoPorLote && tiradoPorLote.get(id)) || 0) - pedidoAntes;
      if (certo > Q.QTD_FOLGA && a.q > antes + Q.QTD_FOLGA) return a; // (b)
    }
    pedidoAntes += a.q;
    if (pedidoAntes > tetoComGuarda + Q.QTD_FOLGA) return a; // (a)
  }
  return null;
}

/**
 * Etapa 283 — simula as baixas automaticas (`pedacos`, as quantidades na ordem do laco) sobre os lotes de `lotesAteABloqueada`: a cada
 * pedaco a fila e refeita como o automatico a refaz (os lotes com `livre` primeiro, na ordem; os so na bloqueada por ultimo), cada lote cede
 * ate o `cap` dele numa baixa, a livre primeiro. -> { indice, lote_id } do primeiro pedaco que chega a um lote so na bloqueada, ou null. Pura
 * (muda `lotes`).
 */
function simularAteABloqueada(lotes, pedacos) {
  for (let i = 0; i < pedacos.length; i++) {
    const lote = baixarNaSimulacao(lotes, pedacos[i]);
    if (lote !== null) return { indice: i, lote_id: lote };
  }
  return null;
}

/**
 * Etapa 283 — UMA baixa automatica de `quantidade` sobre os lotes da simulacao: a fila refeita (os lotes com `livre` primeiro, os so na
 * bloqueada por ultimo, cada grupo na ordem de vencimento — Fase 5, T5), cada lote cede ate o `cap` dele, a livre primeiro. -> o lote_id
 * do lote so na bloqueada a que ela chega (o motor recusa), ou null. Muda `lotes`.
 */
function baixarNaSimulacao(lotes, quantidade) {
  let resta = Q.qtd(quantidade);
  const porVencimento = (a, b) => num(a.fefo) - num(b.fefo);
  const ordem = [...lotes.filter((l) => l.cap > Q.QTD_FOLGA && l.livre > Q.QTD_FOLGA).sort(porVencimento),
    ...lotes.filter((l) => l.cap > Q.QTD_FOLGA && l.livre <= Q.QTD_FOLGA).sort(porVencimento)];
  // Etapa 365 (C571, B1806): cada lote cede so o livre (fora da prateleira bloqueada) — antes cedia ate o `cap`, e o lote que comecava numa
  // livre saia inteiro, levando a bloqueada. A sobra que nenhum livre cobre, com algum lote ainda na bloqueada, e a recusa: o primeiro na
  // ordem (a mesma em que `dividirPorLotes` manda a sobra ao motor).
  for (const l of ordem) {
    if (resta <= Q.QTD_FOLGA) break;
    if (l.livre <= Q.QTD_FOLGA) continue;
    const t = Math.min(resta, l.cap, l.livre);
    l.livre = Math.max(0, l.livre - t);
    l.cap = Math.max(0, l.cap - t);
    resta = Q.qtd(resta - t);
  }
  if (resta > Q.QTD_FOLGA) {
    const presa = ordem.find((l) => l.cap > Q.QTD_FOLGA);
    if (presa) return presa.lote_id;
  }
  return null;
}

/** Etapa 283 — o que UMA baixa automatica alcanca antes do lote so na bloqueada (o teto do detalhe e da Fila), ou null (nao ha esse lote). */
function cabeNumaBaixaAteABloqueada(lotes) {
  // Etapa 365 (B1806): o lote que tem peca na bloqueada cede so o livre dele (antes so o lote INTEIRO na bloqueada limitava)
  if (!lotes.some((l) => l.cap > l.livre + Q.QTD_FOLGA)) return null;
  return Q.qtd(lotes.reduce((s, l) => s + Math.max(0, Math.min(l.cap, l.livre)), 0));
}

/**
 * Etapa 283 (RN-283.01..05, D (275) 1) — o teto do detalhe e da Fila pela regra do lote so em prateleira bloqueada (`lotesAteABloqueada`), com
 * o item entregando sozinho no um clique (a parte guardada sai da origem e tira do lote dela; a guarda do item nao conta) e o resto numa
 * baixa automatica: `parte + o que a baixa alcanca antes do lote so na bloqueada`. Antes, sem lote impedido nem guarda de outra caixa, o teto
 * era null e o detalhe oferecia a peca do lote bloqueado (e o sem lote, que o automatico nunca alcanca), que a porta recusava. null sem a regra.
 * A parte automatica dividida em duas baixas (a reserva e o que passa dela) nao e simulada aqui: a porta confere (D (283)).
 */
async function tetoAteABloqueada(db, item) {
  const mat = await dbGet(db, 'SELECT controle_lote, controle_serie FROM materiais_almoxarifado WHERE id = ?', [item.material_id]);
  if (!mat || Number(mat.controle_lote) !== 1 || Number(mat.controle_serie) === 1) return null;
  const caixa = Math.max(0, getSeparado(item) - getEntregue(item));
  const parte = Q.qtd(Math.min(parteDaOrigem(item), caixa));
  const saiu = new Map();
  const tirado = new Map();
  if (parte > Q.QTD_FOLGA) {
    saiu.set(Number(item.id), parte);
    if (item.lote_separacao_id) tirado.set(Number(item.lote_separacao_id), parte);
  }
  // Fase 5 (T1): o item separado de OUTRAS prateleiras da caixa ('2p', Etapa 270) entrega primeiro por endereco — sem isto o detalhe mostrava
  // 2 (a parte de C01 sem lote ficava de fora) e a entrega aceitava 3. Ate a Etapa 288 o teto era null para ele (a porta nao conferia).
  // Etapa 288 (C568, B1684; RN-288.06): a porta agora simula a '2p' antes de baixar, e o teto sai da mesma simulacao — o item sozinho, num
  // clique: a parte da origem, o que a '2p' tira de cada outra prateleira, e o que UMA baixa alcanca depois, antes do lote so na bloqueada.
  // `proprio` = so a origem (Fase 2, achado 1: a '2p' tira do lote que o teto do irmao conta como livre — contada como `proprio`, a divisao
  // `dividirTetoDoLote` dava 5 e 2 e a porta recusava os dois juntos; contada como automatico, 5 e 0). Origem sem lote em material com lote:
  // desde a Etapa 391 (D (389) 2, B1937) o teto segue a mesma simulacao, com o par (endereco, sem lote) no `tiradoPar`, como a porta (B1933).
  // *(Esta linha dizia "null (o numero de antes)" e, antes da 389, "a porta deixa esse material de fora — o endereco sem lote tira de linhas
  // que a simulacao nao sabe"; a porta simula o par desde a 389 e o teto desde a 391.)*
  const partes = partesEfetivas(item, (await lerPartesDaSeparacao(db, [item.id])).get(Number(item.id)) || []);
  // Etapa 369 (D (285) 1, B1813; RN-369.01..04): a mesma regra da 365 para o item SEM outras prateleiras — a origem da separacao numa
  // prateleira bloqueada ou inativa: a janela manda o item no automatico (C570) e a conta "a parte sai da origem" prometia o que a entrega
  // recusa (medido: o lote so na X bloqueada, o detalhe mostrava 1 e o Confirmar recusava; X 2 + 1 livre noutro lote, mostrava 2 e passava 1).
  // O teto e o do item todo no automatico. Quando nenhum lote da fila tem peca na bloqueada (o lote so na bloqueada saiu da fila porque o livre
  // dele e guarda de outra caixa), o que os lotes dao fora dela. Fase 5 (revisao, reproduzido): com saldo SEM lote no material a regra nao vale
  // (o automatico o alcanca: L0 2 so na X bloqueada + 2 sem lote na padrao livre mostrava 0 e a entrega aceitava 1) — fica o numero de antes.
  if (!partes.length && parte > Q.QTD_FOLGA) {
    const lo = await dbGet(db, 'SELECT COALESCE(bloqueada, 0) b, COALESCE(ativo, 1) a FROM localizacoes_almoxarifado WHERE id = ?',
      [item.origem_separacao_id]);
    const semLote = (!lo || Number(lo.b) || !Number(lo.a)) ? await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q
      FROM estoque_saldo_almoxarifado WHERE material_id = ? AND lote_id IS NULL AND quantidade > ${Q.QTD_FOLGA}`, [item.material_id]) : null;
    if (semLote && !(num(semLote.q) > Q.QTD_FOLGA)) {
      const r0 = await lotesAteABloqueada(db, item.material_id, new Map(), new Map([[Number(item.id), 0]]), new Map(), item.requisicao_id);
      let c0 = r0 ? cabeNumaBaixaAteABloqueada(r0.lotes) : null;
      if (c0 === null && r0) c0 = Q.qtd(r0.lotes.reduce((s, l) => s + Math.max(0, Math.min(l.cap, l.livre)), 0));
      return c0 === null ? null : { teto: c0, proprio: 0 };
    }
    // Etapa 371 (D (369) 4 e D (369) 1, B1816; RN-371.01..04): COM saldo sem lote no material, o numero de antes ("a parte sai da origem")
    // prometia o que a entrega recusa — o lote guardado por outra requisicao numa prateleira livre, a padrao tambem bloqueada (o resto sem lote
    // vai ao motor sem endereco e a padrao recusa), o lote so na bloqueada. O automatico com lotes E saldo sem lote passa por contas que o teto
    // nao repete (a 207, a 283, a B1812, a 370): o teto e o que a PREVIA da propria entrega aceita para o item sozinho, como a janela o manda
    // (`origem_automatica`). So neste caso estreito (origem bloqueada ou inativa, sem outras prateleiras, material com lote e saldo sem lote).
    if (semLote) {
      const t = await tetoPelaPreviaDaJanela(db, item, caixa);
      if (t !== null) return { teto: t, proprio: 0 };
    }
  }
  let doisP = 0;
  if (partes.length) {
    // Fase 5 (achado 2, reproduzido): a origem numa prateleira bloqueada ou inativa — a janela manda o item no automatico (C570) e a conta
    // "a parte sai da origem" nao vale: o teto baixava de 6 (aceito no automatico) para 5 (recusado). Sem a conta, o numero de antes (null).
    if (parte > Q.QTD_FOLGA) {
      const lo = await dbGet(db, 'SELECT COALESCE(bloqueada, 0) b, COALESCE(ativo, 1) a FROM localizacoes_almoxarifado WHERE id = ?',
        [item.origem_separacao_id]);
      if (!lo || Number(lo.b) || !Number(lo.a)) {
        // Etapa 365 (C571, B1806; RN-365.08): o numero de antes (null) era o que o automatico aceitava tirando da prateleira bloqueada da origem;
        // agora o automatico nao tira de la — o teto e o do item todo no automatico (como a janela o manda), o que os lotes tem fora da bloqueada.
        const r0 = await lotesAteABloqueada(db, item.material_id, new Map(), new Map([[Number(item.id), 0]]), new Map(), item.requisicao_id);
        const c0 = r0 ? cabeNumaBaixaAteABloqueada(r0.lotes) : null;
        // Etapa 391 (D (389) 2, B1937; RN-391.02/.04): a origem SEM lote bloqueada (em geral a propria padrao), no material com lote: quando a
        // conta da B1934 diz que o resto sem lote vai a padrao que o motor recusa, o teto e o da PREVIA do item sozinho no automatico (a regua
        // da 371). A conta nao serve aqui: ela solta a guarda do item, e no automatico a guarda da origem fica enquanto a troca e 0 (a entrega
        // de ate `caixa - parte`) — o claim sem lote leva essa guarda e o resto sai pelas fatias da 207 (RN-391.04: a conta dava 0, a entrega
        // aceita 1). A conta fica so de porta (barata: sem ela, nenhuma previa). Antes o numero era o de antes (c0 ou null, o disponivel).
        if (!item.lote_separacao_id && await tetoDoAutomaticoComAPadraoBloqueada(db, item, caixa) !== null) {
          const t = await tetoPelaPreviaDaJanela(db, item, caixa);
          if (t !== null) return { teto: t, proprio: 0 };
        }
        return c0 === null ? null : { teto: c0, proprio: 0 };
      }
    }
    const tiradoPar = new Map(); const tiradoLote = new Map(tirado);
    if (parte > Q.QTD_FOLGA) tiradoPar.set(`${Number(item.origem_separacao_id)}|${item.lote_separacao_id ? Number(item.lote_separacao_id) : null}`, parte);
    const restante = Q.qtd(partes.reduce((s, p) => s + p.quantidade, 0));
    const sim = await simularOutrasPrateleiras(db, item.material_id, [{ autos: [restante], partes: partes.map((p) => ({
      localizacao_id: Number(p.localizacao_id), lote_id: p.lote_id != null ? Number(p.lote_id) : null, restante: p.quantidade })) }],
    { saiu, fica: new Map([[Number(item.id), 0]]), requisicaoId: item.requisicao_id, tiradoPar, tiradoLote });
    doisP = sim.total;
    for (const [l, q] of sim.doisPLote) tirado.set(l, Q.qtd((tirado.get(l) || 0) + q));
  }
  const r = await lotesAteABloqueada(db, item.material_id, saiu, new Map([[Number(item.id), 0]]), tirado, item.requisicao_id);
  const cabe = r ? cabeNumaBaixaAteABloqueada(r.lotes) : null;
  // Etapa 389 (D (371) 1, B1934; RN-389.06..08): o item SEM parte na origem e sem outras prateleiras (o automatico inteiro) — com saldo sem
  // lote e a padrao que o motor recusa, o que os lotes nao cobrem vai ao motor sem endereco e a padrao recusa. Antes, nenhum lote limitando
  // (`cabe` null), o teto era null e a Fila mostrava 1 que a entrega recusava (RN-371.08: 0 e 1).
  if (!partes.length && parte <= Q.QTD_FOLGA) {
    const pelosLotes = await tetoDoAutomaticoComAPadraoBloqueada(db, item, caixa);
    if (pelosLotes !== null) return { teto: cabe === null ? pelosLotes : Q.qtd(Math.min(cabe, pelosLotes)), proprio: 0 };
  }
  if (cabe === null) return null;
  return { teto: Q.qtd(parte + doisP + cabe), proprio: parte };
}

/**
 * Etapa 389 (D (371) 1, B1934) — o teto do item que entrega tudo no automatico (sem parte na origem, sem outras prateleiras) no material com
 * lote, sem serie, quando o resto sem lote CERTAMENTE vai ao motor sem endereco e a padrao recusa: saldo sem lote no material, padrao que
 * `validarLocalizacaoParaMovimento` recusa e sem saldo negativo (do material ou global). Sem guarda sem lote que conte, a entrega so passa com o
 * que os lotes dao numa baixa: a mesma divisao do laco (`dividirPorLotes` sobre `lotesParaOAutomatico`, a guarda do item solta). A conta da
 * B1812, sem previa. Com guarda sem lote, os degraus da 207 (Etapa 390, abaixo). *(Este comentario dizia "com guarda sem lote fica o numero
 * de antes" — era o corte da 389, D (389) 3; desde a 390 so quando a caixa passa inteira.)* null = a regra nao vale (o numero de antes). So le.
 */
async function tetoDoAutomaticoComAPadraoBloqueada(db, item, caixa) {
  if (!(caixa > Q.QTD_FOLGA)) return null;
  const mid = Number(item.material_id);
  const mat = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [mid]);
  if (!mat || !mat.localizacao_padrao_id || Number(mat.permite_saldo_negativo) === 1) return null;
  const semLote = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
    WHERE material_id = ? AND lote_id IS NULL AND quantidade > ${Q.QTD_FOLGA}`, [mid]);
  if (!(num(semLote.q) > Q.QTD_FOLGA)) return null;
  try {
    await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id, mat, 'origem');
    return null; // a padrao aceita: o resto sem lote sai
  } catch (e) { /* a padrao recusa: segue */ }
  const glob = await negativoGlobal(db);
  if (glob && glob.valor === '1') return null;
  const fica = new Map([[Number(item.id), 0]]);
  const comGuardaSemLote = (await guardaSemLotePorEndereco(db, mid, new Map(), fica, item.requisicao_id)).size > 0;
  const { fatias } = dividirPorLotes(await lotesParaOAutomatico(db, mid, new Map(), fica, { requisicaoId: item.requisicao_id }), caixa);
  const pelosLotes = Q.qtd(Math.min(caixa, fatias.reduce((s, f) => s + num(f.quantidade), 0)));
  if (!comGuardaSemLote) return pelosLotes;
  // Etapa 390 (D (389) 3, B1936; RN-390.05..09): com guarda sem lote que conta, o resto sem lote sai pelas fatias da 207 (por prateleira,
  // origem estrita: nao chega a padrao) so quando o claim de sempre levaria guarda (o resto passa do livre das primeiras linhas do claim — a
  // partir de um degrau T) e as prateleiras usaveis cobrem (ate um degrau U); senao vai ao motor sem endereco e a padrao recusa. Os dois
  // degraus sao monotonos no resto, entao a entrega passa com o que os lotes dao (resto 0) ou com um resto em (T, U]: a caixa inteira, se o
  // resto dela cabe (null, o numero de antes); senao os lotes + U, se U passa de T; senao so os lotes. Ate tres leituras da 207, sem previa.
  // Antes o numero era o de antes (o disponivel) e o detalhe prometia o que a entrega recusava (sonda da 389: 10 de 449 itens).
  // A caixa inteira sai pelos lotes (ou passa inteira): fica o numero de antes (null). Devolver a caixa punha o item na divisao do teto do
  // material (`dividirTetoDoLote`) com o irmao que tem o teto da previa (371): a Fila caia a 1 e 0 com a entrega aceitando os dois (RN-390.09).
  const resto = Q.qtd(caixa - pelosLotes);
  if (resto <= Q.QTD_FOLGA) return null;
  const base = await claimSemLoteLevaGuarda(db, mid, resto, new Map(), fica, undefined, item.requisicao_id);
  if (!base) return pelosLotes; // o resto da caixa nao passa de T: nenhum resto menor passa
  const usavel = Q.qtd(base.ordemDoClaim.filter((x) => x.localizacao_id != null && x.lc_id != null && !Number(x.bloqueada)
    && x.livre > Q.QTD_FOLGA).reduce((s, x) => s + x.livre, 0));
  if (usavel + Q.QTD_FOLGA >= resto) return null; // a caixa inteira passa: o numero de antes (como acima)
  if (usavel > Q.QTD_FOLGA && await fatiasSemLoteParaOAutomatico(db, mid, usavel, new Map(), fica, undefined, item.requisicao_id)) {
    return Q.qtd(pelosLotes + usavel);
  }
  return pelosLotes;
}

/**
 * Etapa 371 (B1816) — o maior `q` (ate `caixa`) que a previa da propria entrega aceita para o item SOZINHO, no automatico (`origem_automatica`,
 * o que a janela manda com a prateleira da separacao bloqueada): primeiro a caixa inteira, depois a bisseccao nas casas decimais da caixa (a
 * regua da 287, `ajustarNaOrdemPelaPrevia`), ate `MAX_PREVIAS_NA_ORDEM`. null = nao da para medir (requisicao fora de PODE_ENTREGAR, ou a
 * previa falhou sem 4xx): o chamador fica com o numero de antes. So le.
 */
/**
 * Etapa 394 (D (371) 2, B1946) — as casas decimais da busca do maior que a previa aceita: as do proprio numero E as das quantidades do
 * material que a entrega le (linhas de saldo, a retencao do material, reservas, caixas vivas, partes). O limite que a entrega aceita e soma e
 * diferenca dessas quantidades — nao tem mais casas que elas; andar nas casas do numero conferido (a caixa de 1 kg -> inteiros) dava 0 onde a
 * entrega aceita 0,5. Ate `Q` (6). So le.
 */
function casasDe(x) {
  const n = Q.qtd(Number(x));
  if (!Number.isFinite(n) || n === 0) return 0;
  const s = String(Math.abs(n));
  if (s.includes('e')) return 6; // 1e-7 nao passa do Q.qtd; defesa
  return (s.split('.')[1] || '').length;
}
async function casasDaBusca(db, materialId, ...valores) {
  let casas = Math.max(0, ...valores.map(casasDe));
  if (materialId != null) {
    const rows = await dbAll(db, `SELECT quantidade v FROM estoque_saldo_almoxarifado WHERE material_id = ?
      UNION ALL SELECT quantidade_atual FROM materiais_almoxarifado WHERE id = ?
      UNION ALL SELECT quantidade_reservada FROM materiais_almoxarifado WHERE id = ?
      UNION ALL SELECT quantidade_bloqueada FROM materiais_almoxarifado WHERE id = ?
      UNION ALL SELECT quantidade_em_inspecao FROM materiais_almoxarifado WHERE id = ?
      UNION ALL SELECT quantidade FROM reservas_material_almoxarifado WHERE material_id = ?
      UNION ALL SELECT i.quantidade_separada FROM itens_requisicao_almoxarifado i WHERE i.material_id = ?
        AND COALESCE(i.quantidade_separada, 0) > COALESCE(i.quantidade_entregue, 0)
      UNION ALL SELECT i.quantidade_entregue FROM itens_requisicao_almoxarifado i WHERE i.material_id = ?
        AND COALESCE(i.quantidade_separada, 0) > COALESCE(i.quantidade_entregue, 0)
      UNION ALL SELECT i.quantidade_origem_separacao FROM itens_requisicao_almoxarifado i WHERE i.material_id = ?
        AND COALESCE(i.quantidade_separada, 0) > COALESCE(i.quantidade_entregue, 0)
      UNION ALL SELECT p.quantidade FROM partes_separacao_almoxarifado p
        JOIN itens_requisicao_almoxarifado i ON i.id = p.item_requisicao_id WHERE i.material_id = ?`,
    Array(10).fill(materialId));
    for (const r of rows) casas = Math.max(casas, casasDe(r.v));
  }
  return Math.min(6, casas);
}

/**
 * Etapa 395 (D (371) 3, B1952) — o custo das previas numa leitura (o GET da Fila e o do detalhe). Medido num banco de 209 requisicoes (84 do
 * recorte: padrao bloqueada, saldo sem lote, outras prateleiras, origem bloqueada): 123 previas por GET da Fila, ~1,8 s dos ~3,5 s; a mesma
 * previa (requisicao + itens) repetida ate 2 vezes (o teto do item sozinho e a conferencia na ordem pedem a mesma; a ultima rodada da ordem
 * repete a primeira), e a configuracao geral do saldo negativo lida ~5 vezes por previa. Dentro de `comMemoDasPrevias` (so as leituras; a
 * entrega de verdade nunca roda nele) a previa repetida devolve a resposta da primeira e a configuracao e lida uma vez: a mesma resposta que a
 * leitura daria no mesmo instante (o GET so le, e ja nao era uma foto unica — nenhuma trava). Sem teto de previas por abertura: estourado, o
 * numero teria de ficar acima ou abaixo do que a entrega aceita. Descartado: o teto por abertura (a regua "nem acima nem abaixo") e guardar
 * as previas entre leituras (o estoque muda entre elas).
 */
const leituraComMemo = new AsyncLocalStorage();
function comMemoDasPrevias(fn) {
  return leituraComMemo.run({ previas: new Map(), negativoGlobal: undefined }, fn);
}
async function negativoGlobal(db) {
  const memo = leituraComMemo.getStore();
  if (memo && memo.negativoGlobal !== undefined) return memo.negativoGlobal;
  const glob = await dbGet(db, "SELECT valor FROM configuracoes_almoxarifado WHERE chave = 'permite_saldo_negativo_global'");
  if (memo) memo.negativoGlobal = glob || null;
  return glob;
}
function previaNaLeitura(db, requisicaoId, itensAtendidos) {
  const memo = leituraComMemo.getStore();
  if (!memo) return module.exports.previaDaEntrega(db, requisicaoId, itensAtendidos);
  const k = `${Number(requisicaoId)}|${JSON.stringify(itensAtendidos)}`;
  if (!memo.previas.has(k)) memo.previas.set(k, module.exports.previaDaEntrega(db, requisicaoId, itensAtendidos));
  return memo.previas.get(k);
}

async function tetoPelaPreviaDaJanela(db, item, caixa) {
  const req = await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [item.requisicao_id]);
  if (!req || !PODE_ENTREGAR.includes(req.status) || !(caixa > Q.QTD_FOLGA)) return null;
  let previas = 0;
  const passa = async (q) => {
    previas++;
    return (await previaNaLeitura(db, item.requisicao_id,
      [{ item_id: Number(item.id), quantidade_atendida: q, origem_automatica: true }])) === null;
  };
  try {
    if (await passa(Q.qtd(caixa))) return Q.qtd(caixa);
    const casas = await casasDaBusca(db, item.material_id, caixa); // Etapa 394 (B1946): antes so as casas da caixa
    const escala = 10 ** casas;
    let lo = 0; let hi = Math.round(caixa * escala);
    while (hi - lo > 1 && previas < MAX_PREVIAS_NA_ORDEM) {
      const meio = Math.floor((lo + hi) / 2);
      // eslint-disable-next-line no-await-in-loop
      if (await passa(Q.qtd(meio / escala))) lo = meio; else hi = meio;
    }
    return Q.qtd(lo / escala);
  } catch (e) {
    console.error(`[almoxarifado] teto pela previa da janela: item ${item.id}: ${e.message}`);
    return null;
  }
}

/**
 * Etapa 283 (Fase 5, T6) — o entregavel da Fila entre os itens do MESMO material de uma requisicao, pela simulacao da porta
 * (`simularAteABloqueada`): o um clique de cada item tira da guarda dele, e as partes automaticas sao baixas em sequencia, na ordem do
 * pedido — a baixa de um item drena a prateleira livre de um lote e a do seguinte o encontra so na bloqueada. `dividirTetoDoLote` divide um
 * teto somado (o do item sozinho) e a Fila mostrava 4 e 1 que, juntos, a porta recusava (a 2a baixa chegava ao lote so na bloqueada).
 * Cada item leva ate o que UMA baixa alcanca depois das anteriores. Fora (como a porta): material sem controle de lote, com serie, ou com
 * um item separado de outras prateleiras ('2p'). `itens` sao as linhas cruas da Fila desta requisicao; `entregavel` Map(id -> numero),
 * que so diminui. So le.
 */
async function dividirAteABloqueadaNaFila(db, itens, entregavel, simulados) {
  const porMaterial = new Map();
  for (const i of itens || []) {
    if (Number(i.controle_lote) !== 1 || Number(i.controle_serie) === 1) continue;
    const k = Number(i.material_id);
    if (!porMaterial.has(k)) porMaterial.set(k, []);
    porMaterial.get(k).push(i);
  }
  for (const [mid, doMat] of porMaterial) {
    const positivos = doMat.filter((i) => num(entregavel.get(i.id)) > Q.QTD_FOLGA).length;
    if (positivos < 1 || doMat.length < 2) continue;
    // Etapa 371 (D (369) 5, B1817; RN-371.05..08): a origem da separacao numa prateleira bloqueada ou inativa — a janela manda o item no
    // automatico (C570): nada sai da origem, a parte inteira disputa os lotes com os irmaos. Antes contava como saindo da origem (sem tirar dos
    // lotes simulados) e a Fila mostrava 1 e 1 que, juntos, a entrega recusava. A guarda que fica e a do automatico (`parte - troca`, Etapa 196).
    const origens = [...new Set(doMat.map((i) => Number(i.origem_separacao_id)).filter((x) => x))];
    // eslint-disable-next-line no-await-in-loop
    const origemFora = new Set(origens.length ? (await dbAll(db, `SELECT id FROM localizacoes_almoxarifado
      WHERE id IN (${origens.map(() => '?').join(',')}) AND (COALESCE(bloqueada, 0) = 1 OR COALESCE(ativo, 1) = 0)`, origens))
      .map((x) => Number(x.id)) : []);
    const deOrigemFora = (i) => origemFora.has(Number(i.origem_separacao_id))
      && Q.qtd(Math.min(parteDaOrigem(i), Math.max(0, getSeparado(i) - getEntregue(i)))) > Q.QTD_FOLGA;
    // Fase 5 (achado 2, reproduzido — RN-371.08): o item da origem bloqueada que caiu a 0 (B1816) continua contando como irmao — senao o irmao
    // no automatico ficava sozinho, fora da conta (e da conferencia pela previa do detalhe, 287), e a janela pre-preenchia o que a entrega recusa.
    if (positivos < 2 && !doMat.some((i) => num(entregavel.get(i.id)) <= Q.QTD_FOLGA && deOrigemFora(i))) continue;
    // eslint-disable-next-line no-await-in-loop
    const partes = await lerPartesDaSeparacao(db, doMat.map((i) => i.id));
    if (doMat.some((i) => partesEfetivas(i, partes.get(Number(i.id)) || []).length)) continue;
    const saiu = new Map(); const fica = new Map(); const tirado = new Map(); const comOrigem = new Map();
    for (const i of doMat) {
      const caixa = Math.max(0, getSeparado(i) - getEntregue(i));
      const parte = Q.qtd(Math.min(parteDaOrigem(i), caixa));
      if (parte > Q.QTD_FOLGA && origemFora.has(Number(i.origem_separacao_id))) {
        const e = Math.max(0, num(entregavel.get(i.id)));
        comOrigem.set(i.id, 0);
        fica.set(Number(i.id), Q.qtd(Math.max(0, parte - Math.max(0, Math.min(e, caixa) - (caixa - parte)))));
        continue;
      }
      const co = Q.qtd(Math.min(parte, Math.max(0, num(entregavel.get(i.id)))));
      comOrigem.set(i.id, co);
      fica.set(Number(i.id), Q.qtd(Math.max(0, parte - co)));
      if (co > Q.QTD_FOLGA) {
        saiu.set(Number(i.id), co);
        if (i.lote_separacao_id) tirado.set(Number(i.lote_separacao_id), Q.qtd((tirado.get(Number(i.lote_separacao_id)) || 0) + co));
      }
    }
    // eslint-disable-next-line no-await-in-loop
    const r = await lotesAteABloqueada(db, mid, saiu, fica, tirado, doMat[0].requisicao_id);
    if (!r) continue;
    if (simulados) simulados.add(mid); // Etapa 285 (C566): o detalhe anota so os materiais simulados
    // Fase 5 (achado 1, reproduzido — RN-371.07): com item da origem bloqueada, a guarda que fica (`parte - troca`) pode tirar da fila o lote da
    // bloqueada e nenhum lote limita (`cabeNumaBaixaAteABloqueada` null): o que os lotes dao fora dela — so sem saldo sem lote no material (com
    // ele o automatico o alcanca: fica como antes, a regra da 369).
    let pelosLotes = false;
    if (doMat.some(deOrigemFora)) {
      // eslint-disable-next-line no-await-in-loop
      const sl = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
        WHERE material_id = ? AND lote_id IS NULL AND quantidade > ${Q.QTD_FOLGA}`, [mid]);
      pelosLotes = !(num(sl && sl.q) > Q.QTD_FOLGA);
    }
    for (const i of doMat) {
      const co = comOrigem.get(i.id);
      let auto = Q.qtd(Math.max(0, num(entregavel.get(i.id)) - co));
      let cabe = cabeNumaBaixaAteABloqueada(r.lotes);
      if (cabe === null && pelosLotes) cabe = Q.qtd(r.lotes.reduce((s, l) => s + Math.max(0, Math.min(l.cap, l.livre)), 0));
      if (cabe !== null) auto = Q.qtd(Math.min(auto, cabe));
      if (auto > Q.QTD_FOLGA) baixarNaSimulacao(r.lotes, auto);
      entregavel.set(i.id, Q.qtd(co + auto));
    }
  }
  return entregavel;
}

/**
 * Etapa 391 (D (390) 2, B1938; RN-391.05..08) — os materiais de UMA requisicao em que dois ou mais irmaos, cada um aceito sozinho, podem ser
 * recusados juntos: material com lote, sem serie, dois ou mais itens com numero positivo, nenhum item com origem num lote (o de outras
 * prateleiras, '2p', entra desde a Etapa 395 — B1953; esta linha dizia que ficava de fora), e a padrao que o motor recusa com saldo sem lote e sem saldo negativo (as condicoes da B1934: o que os lotes nao cobrem vai
 * ao motor sem endereco ou pelas fatias da 207). O teto de cada item e o dele sozinho (e, quando a caixa passa, null — fora da divisao do
 * material, B1936): a soma dos irmaos nao e conferida por conta nenhuma. `itens` sao as linhas da requisicao (cruas na Fila, normalizadas no
 * detalhe); `entregavel` Map(id -> numero). -> Map(material -> itens). So le.
 */
async function irmaosNaPadraoBloqueada(db, itens, entregavel) {
  const porMaterial = new Map();
  for (const i of itens || []) {
    if (Number(i.controle_lote) !== 1 || Number(i.controle_serie) === 1) continue;
    const k = Number(i.material_id);
    if (!porMaterial.has(k)) porMaterial.set(k, []);
    porMaterial.get(k).push(i);
  }
  const out = new Map();
  for (const [mid, doMat] of porMaterial) {
    if (doMat.filter((i) => num(entregavel.get(i.id)) > Q.QTD_FOLGA).length < 2) continue;
    if (doMat.some((i) => i.lote_separacao_id && Q.qtd(Math.min(parteDaOrigem(i), Math.max(0, getSeparado(i) - getEntregue(i)))) > Q.QTD_FOLGA)) {
      continue;
    }
    // Etapa 395 (D (288) 1 e D (391) 2, B1953; RN-395.13..15): o item de outras prateleiras da caixa ('2p') tambem — a porta simula a '2p'
    // antes de baixar desde a 288 (e, na padrao bloqueada, desde a 389/390), e a previa da ordem a segue (medido: a previa igual a entrega nas
    // sondas). Antes o material ficava de fora e os numeros de cada um sozinho, juntos, a entrega recusava (13 em 116 na sonda da 391).
    // eslint-disable-next-line no-await-in-loop
    const mat = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [mid]);
    if (!mat || !mat.localizacao_padrao_id || Number(mat.permite_saldo_negativo) === 1) continue;
    // eslint-disable-next-line no-await-in-loop
    const semLote = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND lote_id IS NULL AND quantidade > ${Q.QTD_FOLGA}`, [mid]);
    if (!(num(semLote.q) > Q.QTD_FOLGA)) continue;
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id, mat, 'origem');
      continue; // a padrao aceita: o resto sem lote sai
    } catch (e) { /* a padrao recusa: segue */ }
    // eslint-disable-next-line no-await-in-loop
    const glob = await negativoGlobal(db);
    if (glob && glob.valor === '1') continue;
    out.set(mid, doMat);
  }
  return out;
}

/**
 * Etapa 391 (D (390) 2, B1938) — na Fila, os numeros dos irmaos de `irmaosNaPadraoBloqueada` conferidos juntos pela previa da propria entrega
 * (a regua da 287, `ajustarNaOrdemPelaPrevia`: todos juntos passam -> nada muda; senao, na ordem do pedido, cada item leva o maior que passa
 * com os anteriores fixados). A origem bloqueada ou inativa vai como a janela a manda (`origem_automatica`). So diminui. So le.
 */
async function conferirIrmaosNaFilaPelaPrevia(db, requisicaoId, itens, entregavel) {
  const irmaos = await irmaosNaPadraoBloqueada(db, itens, entregavel);
  for (const doMat of irmaos.values()) {
    const origens = [...new Set(doMat.map((i) => Number(i.origem_separacao_id)).filter((x) => x))];
    // eslint-disable-next-line no-await-in-loop
    const fora = new Set(origens.length ? (await dbAll(db, `SELECT id FROM localizacoes_almoxarifado
      WHERE id IN (${origens.map(() => '?').join(',')}) AND (COALESCE(bloqueada, 0) = 1 OR COALESCE(ativo, 1) = 0)`, origens))
      .map((x) => Number(x.id)) : []);
    const objs = doMat.map((i) => ({ ...i, origem_separacao_bloqueada: fora.has(Number(i.origem_separacao_id)),
      saldo_entregavel_na_ordem: Q.qtd(Math.max(0, num(entregavel.get(i.id)))) }));
    // eslint-disable-next-line no-await-in-loop
    await ajustarNaOrdemPelaPrevia(db, requisicaoId, objs);
    for (const o of objs) entregavel.set(o.id, Q.qtd(Math.min(num(entregavel.get(o.id)), num(o.saldo_entregavel_na_ordem))));
  }
  return entregavel;
}

/**
 * Etapa 285 (C566, B1673; RN-285.01..04) — o entregavel NA ORDEM DO PEDIDO no detalhe: o mesmo numero da Fila (`dividirTetoDoLote` e
 * `dividirAteABloqueadaNaFila`, sem mudar a conta) sobre os itens JA normalizados (`normalizarItem`), gravado em `saldo_entregavel_na_ordem`
 * so nos itens dos materiais que a simulacao do lote so na prateleira bloqueada alcancou. A tela pre-preenche a janela e o um clique com o
 * menor entre a conta dela e este numero: antes dividia o teto do item SOZINHO (`saldo_entregavel_lote`) e sugeria 4 e 1, que a porta recusava
 * junto (a 2a baixa encontra o lote drenado so na bloqueada); a Fila ja mostrava 4 e 0. Os campos do item sozinho nao mudam. So le.
 */
async function anotarEntregavelNaOrdem(db, itens, opcoes = {}) {
  const lista = itens || [];
  const ids = [...new Set(lista.map((i) => Number(i.material_id)))];
  if (lista.length < 2 || !ids.length) return itens;
  const flags = new Map((await dbAll(db, `SELECT id, controle_lote, controle_serie FROM materiais_almoxarifado
    WHERE id IN (${ids.map(() => '?').join(',')})`, ids)).map((m) => [Number(m.id), m]));
  const linhas = lista.map((i) => {
    const m = flags.get(Number(i.material_id)) || {};
    return { ...i, controle_lote: m.controle_lote, controle_serie: m.controle_serie };
  });
  const dividido = dividirTetoDoLote(lista.map((i) => ({ id: i.id, material_id: i.material_id, entregavel: i.quantidade_entregavel,
    teto: i.saldo_entregavel_lote === undefined ? null : i.saldo_entregavel_lote,
    proprio: i.saldo_entregavel_lote_proprio === undefined ? null : i.saldo_entregavel_lote_proprio })));
  const simulados = new Set();
  await dividirAteABloqueadaNaFila(db, linhas, dividido, simulados);
  // Etapa 391 (D (390) 2, B1938): os irmaos que a padrao bloqueada pode recusar juntos tambem recebem o campo (o numero da Fila), conferido
  // abaixo pela previa como os simulados (287). Antes o campo nao vinha e a tela pre-preenchia o numero de cada um sozinho.
  for (const mid of (await irmaosNaPadraoBloqueada(db, linhas, dividido)).keys()) simulados.add(mid);
  for (const i of lista) {
    if (simulados.has(Number(i.material_id))) i.saldo_entregavel_na_ordem = Q.qtd(Math.max(0, num(dividido.get(i.id))));
  }
  // Etapa 287 (C569, B1681): o numero da Fila nao e o da porta numa segunda rodada — conferido pela previa da propria entrega.
  if (opcoes.requisicaoId != null && PODE_ENTREGAR.includes(opcoes.status)) {
    for (const mid of simulados) {
      // eslint-disable-next-line no-await-in-loop
      await ajustarNaOrdemPelaPrevia(db, opcoes.requisicaoId, lista.filter((i) => Number(i.material_id) === Number(mid)));
    }
  }
  return itens;
}

/**
 * Etapa 287 (C569, B1680) — a previa da propria entrega (`entregarSemTrava` em modo `simular`: as mesmas leituras e recusas ate antes da
 * primeira baixa, sem a conferencia obrigatoria e sem a alcada). -> null (a entrega aceita) ou a mensagem da recusa (4xx). Erro sem status
 * 4xx relanca. So le; sem trava (quem entrega de verdade confere de novo sob as duas travas).
 */
async function previaDaEntrega(db, requisicaoId, itensAtendidos) {
  try {
    await entregarSemTrava(db, requisicaoId, itensAtendidos, null, null, { simular: true });
    return null;
  } catch (e) {
    if (e && Number(e.status) >= 400 && Number(e.status) < 500) return e.message;
    throw e;
  }
}

/**
 * Etapa 287 (C569, B1681; Fase 2, achados 1 e 2) — confere `saldo_entregavel_na_ordem` dos itens de UM material (na ordem do pedido) pela
 * previa da propria entrega. O um clique deles (cada item com o campo, sem origem) passa -> nada muda. Senao, NA ORDEM DO PEDIDO: comeca com
 * todos em 0; cada item, com os anteriores ja fixados e os de tras em 0, leva o campo se passar; senao o maior que passa (busca
 * binaria nas casas decimais do proprio campo, Fase 5); 0 passa sempre (e o estado anterior, ja conferido). Todo numero gravado passou na previa
 * com os anteriores; o campo so diminui. Item cuja origem da separacao a tela nao oferece no um clique (lote impedido, peca presa que nao a
 * deixa sair, prateleira bloqueada — a janela abre em "Escolha de onde sai" ou no automatico) entra na previa como a janela o manda no
 * automatico (`origem_automatica`). Teto de previas: `MAX_PREVIAS_NA_ORDEM` (estourou: os itens ainda nao conferidos ficam 0, com log).
 * A previa cobre as recusas da porta ate antes da primeira baixa; as do motor dentro do laco (serie, '2p', saldo negativo) ficam fora — e esses
 * materiais ja nao recebem o campo (Fase 2, achado 4).
 */
const MAX_PREVIAS_NA_ORDEM = 40;
function origemQueAJanelaNaoOferece(i, quantidade) {
  const caixa = Math.max(0, getSeparado(i) - getEntregue(i));
  if (!i.origem_separacao_id || !(Math.min(parteDaOrigem(i), caixa) > Q.QTD_FOLGA)) return false;
  if (i.origem_separacao_bloqueada === true || i.lote_separacao_esta_impedido === true) return true;
  // Fase 5 (achado 3): a peca presa que nao deixa sair a parte — a mesma regua da tela (`naoCobreNaQuantidade`): so acima do que pode sair
  return i.lote_separacao_nao_cobre === true && num(quantidade) > num(i.lote_separacao_pode_sair) + Q.QTD_FOLGA;
}
async function ajustarNaOrdemPelaPrevia(db, requisicaoId, doMat) {
  const itensM = doMat.filter((i) => i.saldo_entregavel_na_ordem !== undefined);
  const campo = new Map(itensM.map((i) => [i.id, Q.qtd(Math.max(0, num(i.saldo_entregavel_na_ordem)))]));
  const q = new Map(campo);
  let previas = 0;
  const passa = async () => {
    const payload = itensM.filter((i) => q.get(i.id) > Q.QTD_FOLGA).map((i) => ({ item_id: Number(i.id), quantidade_atendida: q.get(i.id),
      ...(origemQueAJanelaNaoOferece(i, q.get(i.id)) ? { origem_automatica: true } : {}) }));
    if (!payload.length) return true;
    previas++;
    return (await previaNaLeitura(db, requisicaoId, payload)) === null;
  };
  if (await passa()) return;
  for (const i of itensM) q.set(i.id, 0);
  for (const it of itensM) {
    const original = campo.get(it.id);
    if (!(original > Q.QTD_FOLGA)) continue;
    if (previas >= MAX_PREVIAS_NA_ORDEM) {
      console.error(`[almoxarifado] entregavel na ordem: teto de previas na requisicao ${requisicaoId}`);
      break; // este e os de tras ficam 0 (ja estao)
    }
    q.set(it.id, original);
    // eslint-disable-next-line no-await-in-loop
    if (await passa()) continue;
    // lo passa (0: o estado anterior), hi recusa (o campo). Fase 5 (achado 2): a busca anda nas casas decimais do proprio campo (2,5 -> passos
    // de 0,1), em inteiros dessa escala — antes 12 bisseccoes em 2,5 davam 0,499876 e deixavam 0,000124 pendente.
    // Etapa 394 (D (371) 2, B1946): e nas casas das quantidades do material (a caixa de 1 kg em que a entrega aceita 0,5 dava 0).
    // eslint-disable-next-line no-await-in-loop
    const casas = await casasDaBusca(db, it.material_id, original);
    const escala = 10 ** casas;
    let lo = 0; let hi = Math.round(original * escala);
    while (hi - lo > 1 && previas < MAX_PREVIAS_NA_ORDEM) {
      const meio = Math.floor((lo + hi) / 2);
      q.set(it.id, Q.qtd(meio / escala));
      // eslint-disable-next-line no-await-in-loop
      if (await passa()) lo = meio; else hi = meio;
    }
    q.set(it.id, Q.qtd(lo / escala));
  }
  for (const i of itensM) i.saldo_entregavel_na_ordem = Q.qtd(q.get(i.id));
}

/**
 * O teto do ENTREGAVEL do detalhe e da Fila: o menor entre a regua da conferencia (`tetoPelaConferencia`, Etapas 206/251/274) e a do lote so
 * em prateleira bloqueada (`tetoAteABloqueada`, Etapa 283 — vale tambem com lote impedido: Fase 2, achado 4). null = sem teto (o numero de
 * antes). So le.
 */
async function tetoDaEntregaPeloLote(db, item, origemLida) {
  const antes = await tetoPelaConferencia(db, item, origemLida);
  const bloq = await tetoAteABloqueada(db, item);
  if (bloq === null) return antes;
  if (antes === null) return bloq;
  const teto = Q.qtd(Math.min(num(antes.teto), num(bloq.teto)));
  return { teto, proprio: Q.qtd(Math.min(teto, num(antes.proprio))) };
}

/**
 * Etapa 206 (Fase 5, R1, B1395) — o teto do ENTREGAVEL do detalhe e da fila pela regua da conferencia: o item entregando sozinho, num
 * clique (a parte guardada sai da origem, o resto e automatico), cabe `parte + cabe` com o mesmo `cabeDoAutomaticoPeloLote` da porta.
 * Antes o detalhe e a fila descontavam so o saldo de lote impedido e nao a parte guardada de um irmao no lote bom (que a conferencia
 * desconta via `lotesParaOAutomatico`): ofereciam 3 e a porta recusava "nada sai deste material". So quando a conferencia pode recusar
 * (B1386: material com controle de lote, sem serie — C486 —, com saldo em lote impedido); fora disso null (o numero de antes). So le.
 */
async function tetoPelaConferencia(db, item, origemLida) {
  const comImpedido = num(item.lote_impedido) > Q.QTD_FOLGA;
  const mat = await dbGet(db, 'SELECT controle_lote, controle_serie FROM materiais_almoxarifado WHERE id = ?', [item.material_id]);
  if (!mat || Number(mat.controle_lote) !== 1 || Number(mat.controle_serie) === 1) return null;
  // Etapa 274 (RN-274.01..04, D (273) 2): sem lote impedido, o mesmo gatilho da E2 da conferencia (`outrasCaixasNoMaterial`: lote com parte
  // guardada que o automatico pula — prateleira bloqueada ou linha sem endereco), com o item entregando sozinho (a guarda dele, que sai
  // inteira no um clique ou solta no automatico, nao conta: `parteQueFica` 0). Antes devolvia null e o detalhe e a Fila mostravam 1 que a
  // porta recusava com a E2. Sem o gatilho: null, o numero de antes (B1640).
  if (!comImpedido && !(await outrasCaixasNoMaterial(db, item.material_id, item.requisicao_id, new Map(),
    new Map([[Number(item.id), 0]])))) return null;
  const caixa = Math.max(0, getSeparado(item) - getEntregue(item));
  const parte = Q.qtd(Math.min(parteDaOrigem(item), caixa));
  const origemPorItem = new Map();
  const saiu = new Map();
  const fica = new Map();
  // Etapa 251 (RN-251.10/11; C491, C518): a origem da separacao que a entrega recusa (lote impedido, ou peca presa que nao deixa sair a
  // parte) nao conta — o caminho que a tela oferece e o automatico (Etapa 231; RN-251.12), em que a guarda do item solta (`parteQueFica` 0
  // com a caixa inteira) e nada sai da origem. Antes o teto somava a parte e o detalhe oferecia o que a porta recusava (2 com "nada sai").
  const origem = origemLida !== undefined ? origemLida : await origemDaSeparacaoNaoServe(db, item);
  if (origem && origem.impedido) {
    fica.set(Number(item.id), 0);
    const cabeAuto = await cabeDoAutomaticoPeloLote(db, item.material_id, [{ item }], origemPorItem, saiu, fica);
    return { teto: Q.qtd(cabeAuto), proprio: 0 };
  }
  if (origem && origem.naoCobre) {
    // Etapa 251 (Fase 5, RN-251.14): a guarda do item esta num lote que PODE sair. O automatico so solta a guarda inteira entregando a caixa
    // inteira; abaixo dela fica `parte − troca` guardado no lote e a conferencia o desconta. Entao: cobre a caixa com a guarda solta -> esse
    // e o teto; senao, so o que cabe com a guarda inteira (vale para qualquer quantidade). E o um clique da origem leva ate `podeSair` (tudo da
    // guarda): o maior dos dois caminhos vale — o da origem com `proprio` = ele (nao disputa o automatico), e a tela so apaga o um clique
    // quando o numero passa do que a origem deixa sair (`normalizarItem`). Antes o teto era o automatico com a guarda solta: 2 com caixa 3, e a
    // entrega automatica de 2 recusava ("faltam 1") enquanto o um clique de 2, que a tela apagava, passava.
    fica.set(Number(item.id), 0);
    let auto = await cabeDoAutomaticoPeloLote(db, item.material_id, [{ item }], origemPorItem, saiu, fica);
    if (auto + Q.QTD_FOLGA < caixa) {
      auto = await cabeDoAutomaticoPeloLote(db, item.material_id, [{ item }], origemPorItem, saiu, new Map([[Number(item.id), parte]]));
    }
    if (num(origem.podeSair) + Q.QTD_FOLGA >= auto) return { teto: Q.qtd(origem.podeSair), proprio: Q.qtd(origem.podeSair) };
    return { teto: Q.qtd(auto), proprio: 0 };
  }
  if (parte > Q.QTD_FOLGA) { // o um clique da entrega: a planejada sai inteira (min(qty, parte) = parte) — saiDaOrigem, guarda que fica 0
    origemPorItem.set(item.id, { origemId: Number(item.origem_separacao_id), loteId: item.lote_separacao_id ? Number(item.lote_separacao_id) : null,
      qtdComOrigem: parte });
    saiu.set(Number(item.id), parte);
    fica.set(Number(item.id), 0);
  }
  const cabe = await cabeDoAutomaticoPeloLote(db, item.material_id, [{ item }], origemPorItem, saiu, fica);
  // Etapa 251 (RN-251.01): `proprio` = a parte que sai da guarda do item e nao disputa o automatico com os irmaos (a tela e a Fila dividem
  // so o resto — C489).
  return { teto: Q.qtd(parte + cabe), proprio: parte };
}

/**
 * Etapa 251 (RN-251.10/11; C491, C518) — a origem guardada do item (a parte da caixa separada de um endereco com lote) ainda serve para a
 * entrega de um clique? A mesma regua da porta: `impedido` = o lote bloqueado, reprovado ou vencido sem liberacao (o `checarOrigemItem`; a
 * regua da 224, a do campo `lote_separacao_esta_impedido`); `naoCobre` = lote com peca presa (o gatilho da 218, `memoLotesComPecaPresa`)
 * cujo livre menos o guardado das outras requisicoes no lote e a guarda dos irmaos desta requisicao no lote nao cobre a parte (a passada
 * do lote da entrega, com o item entregando sozinho). null sem parte com lote. So le.
 */
async function origemDaSeparacaoNaoServe(db, item, lotePreso = null) {
  const caixa = Math.max(0, getSeparado(item) - getEntregue(item));
  const parte = Q.qtd(Math.min(parteDaOrigem(item), caixa));
  if (!(parte > Q.QTD_FOLGA) || !item.lote_separacao_id) return null;
  const loteId = Number(item.lote_separacao_id);
  const imp = await dbGet(db, `SELECT CASE WHEN ${predicadoLoteImpedidoSql('l')} THEN 1 ELSE 0 END as x
    FROM lotes_almoxarifado l WHERE l.id = ?`, [loteId]);
  if (imp && Number(imp.x) === 1) return { parte, impedido: true, naoCobre: false, podeSair: null };
  const sit = await (lotePreso || memoLotesComPecaPresa(db))(item.material_id, loteId);
  if (!sit) return { parte, impedido: false, naoCobre: false, podeSair: null };
  const irmaos = await dbAll(db, `SELECT ir.id, ${PARTE_ORIGEM_SQL} as q FROM itens_requisicao_almoxarifado ir
    WHERE ir.requisicao_id = ? AND ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ir.lote_separacao_id = ? AND ir.id <> ?`,
  [item.requisicao_id, item.material_id, loteId, item.id]);
  const guardaDosIrmaos = irmaos.reduce((acc, g) => acc + guardaQueConta(g, new Map(), null), 0);
  const guardado = Q.qtd((await guardadoNoLoteDeOutras(db, item.material_id, loteId, item.requisicao_id)) + guardaDosIrmaos);
  const podeSair = Q.qtd(Math.max(0, sit.livre - guardado));
  return { parte, impedido: false, naoCobre: podeSair + Q.QTD_FOLGA < parte, podeSair };
}

/**
 * Etapa 206 (Fase 5, R1): anota `teto_entrega_lote` nos itens do detalhe (insumo de normalizarItem, nao vai para o JSON). Etapa 251: tambem
 * `teto_entrega_lote_proprio` (RN-251.01) e `lote_separacao_nao_cobre`/`lote_separacao_pode_sair` (RN-251.11, a tela apaga o um clique).
 */
async function anotarTetoDaEntregaPeloLote(db, itens) {
  const lotePreso = memoLotesComPecaPresa(db);
  for (const item of itens || []) {
    // eslint-disable-next-line no-await-in-loop
    const origem = await origemDaSeparacaoNaoServe(db, item, lotePreso);
    item.lote_separacao_nao_cobre = origem && origem.naoCobre ? 1 : 0;
    if (origem && origem.naoCobre) item.lote_separacao_pode_sair = origem.podeSair;
    // eslint-disable-next-line no-await-in-loop
    const t = await tetoDaEntregaPeloLote(db, item, origem);
    if (t !== null) {
      item.teto_entrega_lote = t.teto;
      item.teto_entrega_lote_proprio = t.proprio;
    }
  }
  return itens;
}

/**
 * Etapa 251 (RN-251.05; C489) — o entregavel da Fila dividido entre os itens do mesmo material de UMA requisicao, na ordem do pedido, pela
 * conta da conferencia do automatico (`conferirAutomaticoPeloLote`: a soma do que os itens tiram do automatico cabe no `cabe` do material).
 * Cada linha `{ id, material_id, entregavel, teto, proprio }` (teto/proprio do `tetoDaEntregaPeloLote`; teto null = sem divisao): o item
 * leva ate `proprio + max(0, teto − proprio − o que os anteriores tiraram do automatico)` e tira `max(0, levado − proprio)`. A mesma conta
 * da tela (`maxEntregaNaTela`). Pura. -> Map(id -> entregavel).
 */
function dividirTetoDoLote(linhas) {
  const usado = new Map();
  const out = new Map();
  for (const l of linhas || []) {
    const e = Math.max(0, num(l.entregavel));
    if (l.teto === null || l.teto === undefined) { out.set(l.id, Q.qtd(e)); continue; }
    const k = String(l.material_id);
    const teto = Math.max(0, num(l.teto));
    const proprio = Math.min(Math.max(0, num(l.proprio)), teto);
    const livre = Math.max(0, teto - proprio - (usado.get(k) || 0));
    const q = Q.qtd(Math.min(e, proprio + livre));
    usado.set(k, (usado.get(k) || 0) + Math.max(0, q - proprio));
    out.set(l.id, q);
  }
  return out;
}

/**
 * Etapa 206 (B1383-B1387, Fase 2 item 1) — a conferencia da parte AUTOMATICA da entrega contra o que os lotes elegiveis cobrem, ANTES da
 * alcada e de qualquer baixa. Le, nao grava; roda na previa, dentro das duas travas que a entrega segura (B1392: sem trava nova).
 * Por material com `controle_lote = 1`, o que o automatico vai achar (a regua do proprio automatico, `lotesParaOAutomatico`, B1384):
 *   cabe(m) = Σ_L max(0, saldo_L - pedido_L) + max(0, semLotePositivo - pedidoComOrigemSemLote)
 * com `saiuSimulado` (item -> qtdComOrigem dos itens que saem da origem guardada: o que a passada 2 vera em `saiuDaOrigemPorItem`),
 * `pedido_L` = Σ qtdComOrigem de TODO item desta entrega com origem no lote L (com ou sem `saiDaOrigem` — as passadas 0/1 tiram dele antes
 * do automatico, Achado 2) e `semLotePositivo` = as linhas sem lote > 0 que o claim sem lote drena antes de negativar (B1385). Fase 2
 * item 1: partir do `pedidoPorOrigem` contava em dobro a semeadura do "so lote" e nao media a parte guardada consumida alem dela.
 * Devolve null (cabe) ou { item, qty, falta, impedidos, nadaSai } do PRIMEIRO item, na ordem do laco, em que a soma automatica do material
 * passa de `cabe` — so quando ha saldo em lote impedido (B1386; sem ele a falta segue como antes, C485). `falta` e o total do material.
 * Material sem controle de lote e item com serie (C486) ficam fora.
 */
async function conferirAutomaticoPeloLote(db, itensDaEntrega /* [{ item, qty, temSerie }] na ordem do laco */, origemPorItem,
  origemGuardada, parteQueFicaPorItem) {
  const comOrigem = (item) => {
    const o = origemPorItem.get(item.id);
    return o ? num(o.qtdComOrigem) : 0;
  };
  const autoDe = (x) => {
    const a = Q.qtd(x.qty - comOrigem(x.item));
    return a > Q.QTD_FOLGA ? a : 0;
  };
  const porMaterial = new Map(); // material_id -> { totalAuto, totalPedido, controleLote }
  for (const x of itensDaEntrega) {
    const k = String(x.item.material_id);
    if (!porMaterial.has(k)) {
      // eslint-disable-next-line no-await-in-loop
      const mat = await dbGet(db, 'SELECT controle_lote FROM materiais_almoxarifado WHERE id = ?', [x.item.material_id]);
      porMaterial.set(k, { totalAuto: 0, totalPedido: 0, controleLote: Number(mat && mat.controle_lote) === 1 });
    }
    const pm = porMaterial.get(k);
    pm.totalPedido = Q.qtd(pm.totalPedido + x.qty);
    if (!x.temSerie) pm.totalAuto = Q.qtd(pm.totalAuto + autoDe(x));
  }
  const saiuSimulado = new Map();
  for (const x of itensDaEntrega) {
    if (origemGuardada.get(x.item.id)?.saiDaOrigem && comOrigem(x.item) > Q.QTD_FOLGA) saiuSimulado.set(Number(x.item.id), comOrigem(x.item));
  }
  const cabePorMaterial = new Map();
  const cabeDe = async (materialId) => {
    const k = String(materialId);
    if (cabePorMaterial.has(k)) return cabePorMaterial.get(k);
    const cabe = await cabeDoAutomaticoPeloLote(db, materialId, itensDaEntrega, origemPorItem, saiuSimulado, parteQueFicaPorItem);
    cabePorMaterial.set(k, cabe);
    return cabe;
  };
  const acumulado = new Map();
  const vistos = new Set();
  for (const x of itensDaEntrega) {
    const k = String(x.item.material_id);
    const pm = porMaterial.get(k);
    if (!pm.controleLote || x.temSerie || vistos.has(k)) continue;
    const auto = autoDe(x);
    if (auto <= 0) continue;
    acumulado.set(k, Q.qtd((acumulado.get(k) || 0) + auto));
    // eslint-disable-next-line no-await-in-loop
    const cabe = await cabeDe(x.item.material_id);
    if (acumulado.get(k) <= cabe + Q.QTD_FOLGA) continue;
    vistos.add(k); // o primeiro item que cruza decide a mensagem; a falta e o total do material
    const falta = Q.qtd(pm.totalAuto - cabe);
    if (falta <= Q.QTD_FOLGA) continue;
    // eslint-disable-next-line no-await-in-loop
    const naoElegiveis = (await lotService.listarLotesDoMaterial(db, x.item.material_id, { apenasComSaldo: true })).filter((l) => !l.elegivel);
    // Etapa 273 (C485, RN-273.07; B1652): sem lote impedido, a falta com parte guardada que o automatico pula (de outra requisicao, ou de um item
    // desta que fica) num lote do material recusa
    // (E2) — antes seguia "sem lote" e a linha sem lote ficava negativa com o lote cheio (o resto do lote com guarda em prateleira
    // bloqueada ou sem endereco, que o automatico pula). Sem guarda que conte (a inspecao antiga, B1640): como antes.
    if (!naoElegiveis.length) {
      // eslint-disable-next-line no-await-in-loop
      const outra = await outrasCaixasNoMaterial(db, x.item.material_id, x.item.requisicao_id, saiuSimulado,
        parteQueFicaPorItem, { daConferencia: true });
      if (!outra) continue;
      return { item: x.item, qty: x.qty, falta, outra, nadaSai: Math.abs(falta - pm.totalPedido) <= Q.QTD_FOLGA };
    }
    const ids = naoElegiveis.map((l) => Number(l.id));
    // eslint-disable-next-line no-await-in-loop
    const insp = await dbAll(db, `SELECT lote_id, COALESCE(SUM(quantidade_em_inspecao), 0) as q
      FROM recebimentos_material_itens_almoxarifado WHERE lote_id IN (${ids.map(() => '?').join(',')})
        AND COALESCE(quantidade_em_inspecao, 0) > 0 GROUP BY lote_id`, ids);
    const inspecao = new Map(insp.map((r) => [Number(r.lote_id), num(r.q)]));
    const impedidos = naoElegiveis
      .map((l) => ({ codigo: l.codigo, status: l.status, data_validade: l.data_validade,
        quantidade: Q.qtd(Math.max(0, num(l.saldo) - (inspecao.get(Number(l.id)) || 0))) }))
      .filter((l) => l.quantidade > Q.QTD_FOLGA);
    if (!impedidos.length) {
      // B1386: falta sem lote impedido segue como antes — salvo a parte guardada que conta (Etapa 273, acima)
      // eslint-disable-next-line no-await-in-loop
      const outra = await outrasCaixasNoMaterial(db, x.item.material_id, x.item.requisicao_id, saiuSimulado,
        parteQueFicaPorItem, { daConferencia: true });
      if (!outra) continue;
      return { item: x.item, qty: x.qty, falta, outra, nadaSai: Math.abs(falta - pm.totalPedido) <= Q.QTD_FOLGA };
    }
    return { item: x.item, qty: x.qty, falta, impedidos, nadaSai: Math.abs(falta - pm.totalPedido) <= Q.QTD_FOLGA };
  }
  return null;
}

function entregarRequisicao(db, requisicaoId, itensAtendidos, user, alertService) {
  return travaPorRequisicao.serializarNaRequisicao(requisicaoId,
    () => comTravaDaRequisicao(db, requisicaoId, () => entregarSemTrava(db, requisicaoId, itensAtendidos, user, alertService)));
}

async function entregarSemTrava(db, requisicaoId, itensAtendidos, user, alertService, opcoes = {}) { // eslint-disable-line no-unused-vars
  // Etapa 287 (C569, B1680): `simular` = a previa da propria entrega (o detalhe da requisicao a usa para pre-preencher so o que a entrega
  // aceita) — as mesmas leituras e recusas ate antes da primeira baixa, sem a conferencia obrigatoria (nao depende da quantidade) e sem a
  // alcada (grava status e manda e-mail). Devolve null em vez de baixar. Fora das travas (so le).
  const simular = opcoes.simular === true;
  const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!reqRow) {
    const err = new Error('Requisição não encontrada');
    err.status = 404;
    throw err;
  }
  if (!PODE_ENTREGAR.includes(reqRow.status)) {
    const err = new Error('Requisição deve estar em separação, pronta para retirada ou parcialmente atendida');
    err.status = 400;
    throw err;
  }

  const itens = await carregarItensRequisicao(db, requisicaoId);

  // RN-06 (Etapa 28, achado 1 da Fase 2): a entrega sai DIRETO de EM_SEPARACAO, sem passar pela
  // liberação — então a barreira de material crítico tem de estar aqui também, depois da checagem
  // de PODE_ENTREGAR e ANTES de qualquer baixa. Vale nos três status de entrega: em
  // PARCIALMENTE_ATENDIDA a conferência da primeira rodada continua valendo (D3 só limpa com
  // rodada nova), e uma requisição antiga sem conferência volta a EM_SEPARACAO por "Iniciar
  // Separação" para alguém conferir.
  if (!simular) assertConferidaSeObrigatorio(reqRow, itens); // Etapa 287 (B1680): a previa nao zera o campo pela conferencia
  // Etapa 270 (RN-270.10..14, B1645): as outras prateleiras da caixa de cada item, limitadas pela caixa de ANTES da entrega (o retrato do
  // item: o finally regrava o limitado menos o que saiu de cada uma). Dentro das duas travas da entrega.
  const partesAntesEntrega = await lerPartesDaSeparacao(db, itens.map((i) => i.id));
  const retratoEntrega = new Map(itens.map((i) => [Number(i.id), { ...i }]));

  // Fix-round 1 (F2): material CRÍTICO só sai até o que está na caixa (separado − entregue).
  // `maxEntregar` (Etapa 3) solta o teto do separado depois de uma entrega parcial — para
  // material comum é o comportamento desejado (reposição chegou, entrega direta, sem nova
  // rodada); para crítico era a barreira inteira furada: o que saía a mais nunca passou por
  // rodada nem por conferência. Validação de TODOS os itens ANTES de qualquer baixa, porque o
  // laço abaixo grava item a item. Material comum segue a Etapa 3 sem mudança.
  for (const item of itens) {
    if (Number(item.material_critico) !== 1) continue;
    const entrada = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
    // Etapa 96 (Fase 2, I1): a caixa e uma diferenca (0,3 - 0,1 = 0.19999999999999998) — arredondada, e a
    // comparacao com folga; o pedido arredondado como a porta do motor (R3 diz os numeros arredondados).
    const qty = entrada ? Q.qtd(num(entrada.quantidade_atendida)) : 0;
    if (qty <= 0) continue;
    const naCaixa = Q.qtd(Math.max(0, getSeparado(item) - getEntregue(item)));
    if (!Q.cabe(qty, naCaixa)) {
      const err = new Error(`${item.material_nome}: material crítico só sai depois de separado e conferido — ${numeroPtBr(qty)} excede `
        + `o separado ainda não entregue (${numeroPtBr(naCaixa)}). Separe o restante e peça a segunda conferência.`);
      err.status = 400;
      throw err;
    }
  }

  // Etapa 58 (RN-01/02) + 59 (RN-03): origem, lote e leitura POR ITEM, validados ANTES de qualquer
  // baixa. Item sem origem no payload usa a origem PLANEJADA na separação — só até o separado ainda
  // não entregue (acima disso, o que sai nunca foi separado dali: automático) e nunca quando a tela
  // pede automático explicitamente (`origem_automatica: true` — a saída quando a planejada não serve
  // mais; Fase 2, crítico 1). Qualquer falha da PLANEJADA diz o que fazer.
  // Etapa 61 (RN-01): material com SERIE diz QUAIS series saem — antes de qualquer baixa. Sem isto a
  // entrega baixava o fisico e deixava as series EM_ESTOQUE (sonda: fisico 1, series presentes 3), e
  // a serie entregue podia sair de novo. A de um clique (sem series) cai aqui, com a saida na literal.
  const seriesPorItem = new Map(); // item.id -> { ids, loteSeries }
  const seriesUsadas = new Set();
  for (const item of itens) {
    const entrada = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
    const qty = entrada ? num(entrada.quantidade_atendida) : 0;
    if (qty <= 0) continue;
    const mat = await dbGet(db, 'SELECT controle_serie FROM materiais_almoxarifado WHERE id = ?', [item.material_id]);
    if (!mat || !Number(mat.controle_serie)) continue;
    const falha = (msg) => Object.assign(new Error(`${item.material_nome}: ${msg}`), { status: 400 });
    if (!Number.isInteger(qty)) throw falha('material com controle de serie exige quantidade inteira');
    const ids = Array.isArray(entrada.serie_ids)
      ? entrada.serie_ids.map(Number).filter((x) => Number.isInteger(x) && x > 0) : [];
    if (ids.length !== qty) {
      throw falha(`material com controle de serie: informe ${qty} serie(s) para ${qty} unidade(s) — recebidas ${ids.length}`
        + (ids.length === 0 ? ' — entregue escolhendo as series' : ''));
    }
    if (new Set(ids).size !== ids.length || ids.some((x) => seriesUsadas.has(x))) {
      throw falha('serie repetida na entrega');
    }
    const rows = await dbAll(db, `SELECT id, numero, material_id, status, lote_id FROM series_almoxarifado
      WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    for (const x of ids) {
      const s = rows.find((r) => r.id === x);
      if (!s || Number(s.material_id) !== Number(item.material_id) || s.status !== 'EM_ESTOQUE') {
        throw falha(`serie ${s ? s.numero : x} nao esta em estoque deste material`);
      }
    }
    // Fase 2: o lote vem das series (sem lote explicito, o claim aceitava series de qualquer lote e o
    // fisico drenava pelo ramo sem lote — o saldo por lote e o lote das series se separavam).
    const lotes = new Set(rows.map((r) => (r.lote_id ? Number(r.lote_id) : null)));
    if (lotes.size > 1) throw falha('escolha series de um lote so');
    ids.forEach((x) => seriesUsadas.add(x));
    seriesPorItem.set(item.id, { ids, loteSeries: [...lotes][0] || null });
  }

  const origemPorItem = new Map();
  const pedidoPorOrigem = new Map();
  const soLotePendentes = []; // Etapa 136 (RN-03)
  // Etapa 200 (RN-200.01, B1338): os itens do caso (c) — "Sai de" a mao que NAO e a origem guardada do item (outro par, ou item sem
  // origem). O laco so confere o fisico (literal de antes, precedencia); o separado das outras requisicoes e conferido numa passada
  // DEPOIS do laco, com o `pedidoPorOrigem` completo (Fase 2, item 1: conferido no laco, um item (c) antes de um irmao do caso (b) no
  // mesmo par passava e o par ia a zero — o C468 voltava conforme a ordem dos ids).
  const casoC = [];
  const casoCAdiados = []; // Etapa 208 (Fase 2, item 2): os (c) esperam os (a)/(b) sem excesso para a conferencia fisica
  const conferidasNoLote = []; // Etapa 218 (B1447): as origens com lote, na ordem em que foram conferidas
  const validarOrigemDaEntrega = async (item, { origemId, loteId, lido }, qtdComOrigem, planejada, contarOutras = false) => {
    try {
      const lidoNorm = stockService.normalizarCodigoLido(lido);
      await checarOrigemItem(db, item, { origemId, loteId, lidoNorm }, qtdComOrigem, pedidoPorOrigem, null,
        { pecas: pecasPorOrigem, irmaos: !planejada, outras: outrasDaFrase,
          // Fase 5 (achado 1): a guarda que FICA dos outros itens desta requisicao no par (a mesma parcela da E1 da 208)
          guardaDosIrmaos: async (it, o, l) => (await guardaDosIrmaosNoPar(db, requisicaoId, it.id, it.material_id, o, l, parteQueFicaPorItem())).q }); // Etapa 252 (RN-252.10): a frase do C497 so para quem escolheu a origem
      if (contarOutras) casoC.push({ item, origemId, loteId, qtdComOrigem });
      origemPorItem.set(item.id, { origemId, loteId, lido: lidoNorm, qtdComOrigem, planejada });
      if (loteId) conferidasNoLote.push({ item, origemId, loteId, qtdComOrigem, planejada }); // Etapa 218: a passada do lote
    } catch (e) {
      let msg = `${item.material_nome}: ${e.message}`;
      if (planejada) {
        const loc = await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [origemId]);
        msg = `${item.material_nome}: a origem da separação (${loc ? loc.codigo : origemId}) não serve mais (${e.message}) — entregue escolhendo de onde sai`;
      }
      const err = new Error(msg);
      err.status = e.status || 400;
      throw err;
    }
  };
  const substituicoes = new Map(); // Etapa 63: item.id -> substituicao da origem separada
  const pecasPorOrigem = new Map(); // Etapa 252 (RN-252.10): par -> quantas pecas desta entrega ja pediram dele (a frase do C497)
  const outrasDaFrase = memoParteGuardadaDeOutras(db, requisicaoId); // Fase 2 (item 3): a guarda de outras requisicoes no par
  // Etapa 196 (RN-196.07): item com origem guardada -> se esta entrega sai DELA (a parte cai pelo que saiu) ou de outro par
  // (consome primeiro a parte sem origem; a parte so e limitada a caixa que sobra). Lido no finally.
  const origemGuardada = new Map();
  // Etapa 252 (Fase 5): declarado aqui (antes estava depois da passada do caso (c), sem mudar o corpo) — a frase do C497 (RN-252.10) le a
  // guarda que fica dos irmaos durante a conferencia. Lido no meio do laco, o item ainda nao conferido conta pela parte do banco.
  const parteQueFicaPorItem = () => new Map([...origemGuardada.entries()]
    .filter(([, og]) => (og.saiDaOrigem ? og.parte !== undefined : og.parteQueFica !== undefined))
    .map(([id, og]) => [Number(id), og.saiDaOrigem
      ? Q.qtd(Math.max(0, og.parte - num(origemPorItem.get(id)?.qtdComOrigem)))
      : og.parteQueFica]));
  for (const item of itens) {
    const entrada = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
    const qty = entrada ? num(entrada.quantidade_atendida) : 0;
    if (qty <= 0) continue;
    let origemId = entrada.localizacao_origem_id ? Number(entrada.localizacao_origem_id) : null;
    let loteId = entrada.lote_id ? Number(entrada.lote_id) : null;
    const lido = entrada.codigo_lido_origem;
    const semEscolha = !origemId && !loteId && (lido === undefined || lido === null || lido === '');
    let planejada = false;
    const pendenteSep = Math.max(0, getSeparado(item) - getEntregue(item));
    // Etapa 196 (RN-196.06/10): a planejada vale ate a PARTE dela (`parteDaOrigem`; origem antiga NULL = a caixa inteira), nao
    // ate a caixa — o resto da caixa nao saiu daquele par (rodada automatica ou de outro par) e sai no automatico.
    const parte = Math.min(parteDaOrigem(item), pendenteSep);
    // Etapa 63 (Fase 2, critico): a planejada vale para o separado PENDENTE mesmo quando a entrega
    // passa dele — antes, acima do pendente TUDO saia automatico, inclusive o que estava na caixa
    // tirado de A (o livro dizia "saiu de B"). A baixa se divide: o pendente sai da planejada, o
    // excedente (nunca separado) automatico.
    let qtdComOrigem = qty;
    if (semEscolha && entrada.origem_automatica !== true && item.origem_separacao_id && parte > 1e-9) {
      origemId = Number(item.origem_separacao_id);
      loteId = item.lote_separacao_id ? Number(item.lote_separacao_id) : null;
      planejada = true;
      qtdComOrigem = Math.min(qty, parte);
    }
    // Etapa 61: o lote das series escolhidas vale como lote da saida (e tem de bater com o escolhido).
    const infoSeries = seriesPorItem.get(item.id);
    const loteSeries = infoSeries?.loteSeries || null;
    // Fase 5: tambem series SEM lote com lote escolhido (antes a checagem nem rodava e a recusa vinha
    // do claim do motor, generica); e, quando o lote e o da origem PLANEJADA, a mensagem diz isso.
    // Etapa 196 (Fase 5, K1): series de OUTRO lote que o planejado, num clique, com parte SEM origem na caixa (rodada automatica
    // ou de outro par): as series sao dessa parte — a planejada nao se aplica e a entrega vale como de outro par (RN-196.07: consome
    // primeiro a parte sem origem; a troca e so o que passa dela). Antes da 196 a rodada automatica apagava a origem e isto era 200;
    // a 196 aplicava A/L1 a min(qty, parte) e recusava. Caixa toda da origem (parte = caixa) continua recusando, como antes (B1319).
    if (planejada && infoSeries && loteId && loteSeries !== loteId && pendenteSep - parte > 1e-9) {
      origemId = null; loteId = null; planejada = false; qtdComOrigem = qty;
    }
    if (infoSeries && loteId && loteSeries !== loteId) {
      const err = new Error(planejada
        ? `${item.material_nome}: a origem da separação não serve mais (as series escolhidas nao sao do lote dela) — entregue escolhendo de onde sai`
        : `${item.material_nome}: as series escolhidas nao sao do lote escolhido`);
      err.status = 400;
      throw err;
    }
    if (loteSeries) loteId = loteSeries;
    // Etapa 63 (RN-01): SUBSTITUICAO — o item tinha separado pendente com origem planejada e a entrega
    // nao sai dela (origem no payload que difere, ou automatico pedido). Planejada sem lote = qualquer
    // lote: so o endereco conta. Comparado DEPOIS do lote derivado das series. So registro (aditivo).
    let parteQueFica; // 2o fix-round da Fase 5: so para quem nao sai da origem — o que da parte sobrevive ao finally desta entrega
    let saiDaOrigem = planejada; // Etapa 196 (RN-196.07): a entrega tira da origem guardada (planejada ou o mesmo par escolhido)
    if (item.origem_separacao_id && parte > 1e-9 && !planejada) {
      const planOrigem = Number(item.origem_separacao_id);
      const planLote = item.lote_separacao_id ? Number(item.lote_separacao_id) : null;
      const automatica = (entrada.origem_automatica === true || semEscolha) && !origemId; // Fase 5 (K1): o um clique que deixou a planejada e automatico
      const outroPar = automatica || Number(origemId || 0) !== planOrigem || (planLote !== null && Number(loteId || 0) !== planLote);
      // Etapa 196 (RN-196.07, Fase 2 item 1): a entrega de outro par consome PRIMEIRO a parte sem origem da caixa — a troca e so o
      // que passa dela (`min(qty, caixa) - (caixa - parte)`), e sem linha quando da 0 (as da origem continuam na caixa). Antes
      // registrava `min(qty, caixa)`: entregar 3 de B com 3 de A na caixa gravava uma troca de 3 que nao aconteceu.
      const troca = Q.qtd(Math.max(0, Math.min(qty, pendenteSep) - (pendenteSep - parte)));
      if (!outroPar) saiDaOrigem = true;
      else parteQueFica = Q.qtd(Math.max(0, parte - troca));
      if (outroPar && troca > 1e-9) {
        const mot = typeof entrada.motivo_substituicao === 'string' ? entrada.motivo_substituicao.trim().slice(0, 500) : '';
        substituicoes.set(item.id, {
          planOrigem, planLote, saiuOrigem: origemId || null, saiuLote: loteId || null, automatica,
          quantidade: troca, motivo: mot || null,
        });
      }
    }
    if (item.origem_separacao_id) origemGuardada.set(item.id, { saiDaOrigem, caixaAntes: pendenteSep, parteQueFica, parte }); // R2: `parte` antes da baixa
    if (!origemId && !loteId && semEscolha && !loteSeries) continue;
    // Etapa 136 (RN-03): o "so lote" (lote sem endereco) e conferido DEPOIS de todos os estritos — ele sai na passada 1, depois deles.
    if (!origemId && loteId) { soLotePendentes.push({ item, loteId, lido, qtdComOrigem }); continue; }
    // Etapa 208 (B1408): o mesmo par ACIMA da propria parte tambem e do caso (c) — o excesso tira do par o que outra caixa guardou
    // (conferir so o excesso e a mesma conta da E1 com a quantidade inteira: a parte propria cancela). Sem excesso, nao (o dado
    // antigo sobrecomprometido, B1338). `parte` e a de antes da baixa (`:parte` acima).
    // Etapa 268 (RN-268.05, B1638; Fase 2, achado 3): a origem guardada SEM lote e o "Sai de" com lote no mesmo endereco. Para a troca
    // (Etapa 63) e a mesma origem ("qualquer lote ali"), mas o motor baixa a linha do LOTE escolhido, nao a sem lote onde a parte esta —
    // so o fisico era conferido e a entrega levava a guarda de outra caixa em (A, L1). Agora e caso (c): a E1 do par escolhido. Fora: a
    // planejada aplicada num clique com o lote vindo das series (D (268)).
    const loteForaDaGuarda = saiDaOrigem && !planejada && !!item.origem_separacao_id && item.lote_separacao_id == null && loteId != null;
    const marcaC = !!origemId && (!saiDaOrigem || loteForaDaGuarda || (!!item.origem_separacao_id && qtdComOrigem - parte > Q.QTD_FOLGA));
    // Etapa 208 (Fase 2, item 2): o fisico dos itens (c) e conferido DEPOIS dos (a)/(b) sem excesso — com as duas pecas juntas (a tela
    // pre-seleciona a origem do irmao) a recusa fisica cai em quem escolheu a mao, nao no irmao que ninguem mexeu. Nenhum TEXTO de recusa
    // e novo, mas QUAL recusa sai muda em algumas entregas (Fase 5, B1415): o mesmo par acima da parte agora e (c) e e adiado tambem; com
    // dois itens no par, a recusa fisica pode trocar de item e de numeros (antes "O saldo em A (0) nao cobre a quantidade (1)", agora
    // "(3) ... (4)" no item a mao); com lote, o irmao num clique que tomava "nao serve mais" deixa de toma-la e a fisica cai no item a mao.
    if (marcaC) { casoCAdiados.push({ item, origemId, loteId, lido, qtdComOrigem, planejada }); continue; }
    await validarOrigemDaEntrega(item, { origemId, loteId, lido }, qtdComOrigem, planejada, false);
  }
  for (const d of casoCAdiados) {
    // eslint-disable-next-line no-await-in-loop
    await validarOrigemDaEntrega(d.item, { origemId: d.origemId, loteId: d.loteId, lido: d.lido }, d.qtdComOrigem, d.planejada, true);
  }
  // 2o fix-round da Fase 5: o item desta entrega que NAO sai da origem guardada — a parte dele so vale pelo que fica depois dela.
  // Etapa 206 (Fase 5, R2, B1394): e o que SAI dela tambem — a parte de ANTES da baixa menos o que sai da origem (`qtdComOrigem`, o que a
  // passada 2 ve em `saiuDaOrigemPorItem`). Antes `lotesParaOAutomatico` lia a parte no banco (`PARTE_ORIGEM_SQL`, min(parte, caixa)) e
  // tirava o que saiu: na conferencia (antes da baixa) dava certo, mas na passada 2 o entregue ja tinha subido e a caixa encolhido — o que
  // saiu contava duas vezes, a guarda que fica virava 0 e o automatico do irmao a levava (a segunda entrega do item: "nao serve mais").
  // Agora a conferencia e a baixa leem o MESMO numero, fixado antes de baixar.
  // (Etapa 252, Fase 5: parteQueFicaPorItem declarado logo depois do origemGuardada — a frase do C497 o usa na conferencia)
  // Etapa 208: sobe para antes da passada do caso (c), sem mudar o corpo — a E1 le a guarda que fica dos irmaos com ele (B1407).
  // Etapa 200 (RN-200.01/06, B1338-B1340): a passada do caso (c). `ja` = o que os OUTROS itens desta entrega pedem do par (todos, antes
  // ou depois na ordem); E1 quando o fisico menos isso menos a parte guardada das outras caixas vivas nao cobre. So le — sob a trava
  // por material da entrega (`comTravaDaRequisicao`), antes da previa e da alcada: a recusa nao grava nada.
  const outrasDoPar = memoParteGuardadaDeOutras(db, requisicaoId);
  // Etapa 208 (B1407): a guarda que FICA dos irmaos desta requisicao no par e a terceira parcela (fecha o C472/C496). O irmao que sai da
  // origem nesta entrega esta no `ja` pelo que pede e aqui pelo resto (`ja + fica = parte`, uma vez so); o que nao entrega, pela parte.
  const ficaDosIrmaos = casoC.length ? parteQueFicaPorItem() : null;
  for (const c of casoC) {
    // eslint-disable-next-line no-await-in-loop
    const outras = await outrasDoPar(c.item.material_id, c.origemId, c.loteId);
    const outrasQ = Number(outras.q) || 0;
    // Etapa 366 (D (284) 1, B1807): e as outras prateleiras dos irmaos no par, menos o que cada um pede dele pelo "Sai de" (ja no `ja`)
    // eslint-disable-next-line no-await-in-loop
    const irm = await guardaDosIrmaosNoPar(db, requisicaoId, c.item.id, c.item.material_id, c.origemId, c.loteId, ficaDosIrmaos,
      (id) => { const o = origemPorItem.get(id); return o && Number(o.origemId) === Number(c.origemId)
        && (o.loteId == null ? null : Number(o.loteId)) === (c.loteId == null ? null : Number(c.loteId)) ? num(o.qtdComOrigem) : 0; },
      // Etapa 394 (D (366) 1, B1947): o que o irmao entrega, nesta entrega, de um "Sai de" que nao e este par nem a propria origem dele
      (id, i) => { const o = origemPorItem.get(id); if (!o || o.planejada || !o.origemId) return null;
        const par = (a, b, x, y) => Number(a) === Number(x) && (b == null ? null : Number(b)) === (y == null ? null : Number(y));
        if (par(o.origemId, o.loteId, c.origemId, c.loteId) || par(o.origemId, o.loteId, i.origem_separacao_id, i.lote_separacao_id)) return null;
        return { q: num(o.qtdComOrigem), origemId: o.origemId, loteId: o.loteId }; });
    if (outrasQ + irm.q <= 1e-9) continue;
    // eslint-disable-next-line no-await-in-loop
    const s = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) as q FROM estoque_saldo_almoxarifado
      WHERE material_id = ? AND lote_id IS ? AND localizacao_id = ?`, [c.item.material_id, c.loteId, c.origemId]);
    const ja = (pedidoPorOrigem.get(`${c.item.material_id}|${c.origemId}|${c.loteId}`) || 0) - c.qtdComOrigem;
    const saldo = (Number(s.q) || 0) - ja;
    if (saldo - outrasQ - irm.q + 1e-9 < c.qtdComOrigem) {
      // eslint-disable-next-line no-await-in-loop
      const loc = await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [c.origemId]);
      // eslint-disable-next-line no-await-in-loop
      const lote = c.loteId ? await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [c.loteId]) : null;
      const cod = lote ? `${loc.codigo}, lote ${lote.codigo}` : loc.codigo;
      const err = new Error(`${c.item.material_nome}: ${mensagemSeparadoDeOutras({ gesto: 'entrega', cod, saldo, jaPedido: ja, outrasQ,
        numeros: outras.numeros || [], qty: c.qtdComOrigem, irmaosQ: irm.q, irmaosN: irm.n })}`);
      err.status = 400;
      throw err;
    }
  }
  // Etapa 136 (RN-03; V7b da Fase 0): o so lote tira do lote em qualquer endereco DEPOIS que os estritos (endereco, mesmo lote) sairam —
  // a chave `m|null|L` do `pedidoPorOrigem` recebe o que eles pedem. Antes as duas chaves eram conferidas separadas: L so em A 2, o so
  // lote 2 e o estrito (A, L) 2 passavam os dois, e o laco baixava o primeiro e recusava o segundo. Com saldo negativo permitido o motor
  // nao confere o lote (grava a linha negativa) e nao se soma (Fase 2 I2: somar recusaria o que o motor aceita).
  const lotesSemeados = new Set();
  for (const p of soLotePendentes) {
    const chave = `${p.item.material_id}|null|${p.loteId}`;
    if (!lotesSemeados.has(chave)) {
      lotesSemeados.add(chave);
      // eslint-disable-next-line no-await-in-loop
      const { permite_negativo: permiteNegativo } = await saldoDisponivelParaItem(db, p.item);
      if (!permiteNegativo) {
        let estritos = 0;
        for (const [k, q] of pedidoPorOrigem) {
          const [m, o, l] = k.split('|');
          if (m === String(p.item.material_id) && o !== 'null' && l === String(p.loteId)) estritos += q;
        }
        if (estritos > 0) pedidoPorOrigem.set(chave, (pedidoPorOrigem.get(chave) || 0) + estritos);
      }
    }
    // eslint-disable-next-line no-await-in-loop
    await validarOrigemDaEntrega(p.item, { origemId: null, loteId: p.loteId, lido: p.lido }, p.qtdComOrigem, false);
  }
  // Etapa 218 (B1443/B1444/B1446/B1447, C513): o LOTE escolhido (a mao, o mesmo par ou a planejada) com peca presa tem de cobrir o que
  // esta entrega pede dele, depois de todas as recusas de hoje. Na ordem das origens conferidas (planejada/mesmo par -> a mao -> so lote,
  // a ordem da 208). `ja` sai desta lista, nao do `pedidoPorOrigem` (a semeadura do so lote contaria em dobro). Guardado = o das outras
  // requisicoes no lote + a guarda que FICA das pecas desta requisicao no lote, lida do banco por `guardaQueConta` (Fase 2 item 6: a peca
  // fora desta entrega conta a parte inteira; a desta entrega, o que fica). So le, sob as duas travas.
  if (conferidasNoLote.length) {
    const lotePreso = memoLotesComPecaPresa(db);
    const fica = parteQueFicaPorItem();
    // Etapa 272 (C555, RN-272.07..09): duas passadas. A 1a e a de sempre (`jaPedido` = o que os itens ANTERIORES pedem do lote) e decide
    // quem recebe a recusa (B1447: a mao, nao a planejada). Mas o `guardado` soma a guarda que FICA de TODAS as outras pecas — com a 1a
    // passada so, a mesma entrega passava ou nao conforme a ordem (o item de antes nao via o que o de depois pede; o de depois nao via guarda
    // do de antes): no C555, 5 saiam e a caixa de 2 ficava num lote com 5 livres. A 2a passada (so se a 1a passou) confere cada item com
    // `jaPedido` = o que TODOS os outros pedem do lote — a conta da janela (B1636). Sem guarda que fica de outro item, a 2a nunca recusa (a
    // soma de todos e a da ultima conferencia da 1a). A guarda que fica do proprio item continua fora (B1446).
    const totalNoLote = new Map();
    for (const c of conferidasNoLote) {
      const k = `${c.item.material_id}|${c.loteId}`;
      totalNoLote.set(k, Q.qtd((totalNoLote.get(k) || 0) + num(c.qtdComOrigem)));
    }
    // Fase 2 (achado 3): na 2a passada, quem NAO sai da propria caixa no lote vem primeiro — o item que tira exatamente a caixa dele nao e o
    // culpado do excesso (o envelope "a origem da separacao nao serve mais" mentiria e escolher a caixa a mao recusaria de novo; B1447).
    const daPropriaCaixa = (c) => !!c.origemId && Number(c.item.origem_separacao_id) === Number(c.origemId)
      && c.item.lote_separacao_id != null && Number(c.item.lote_separacao_id) === Number(c.loteId);
    const ordemDaSegunda = [...conferidasNoLote.filter((c) => !daPropriaCaixa(c)), ...conferidasNoLote.filter(daPropriaCaixa)];
    for (const passada of [1, 2]) {
      const jaNoLote = new Map();
      for (const c of (passada === 1 ? conferidasNoLote : ordemDaSegunda)) {
        const k = `${c.item.material_id}|${c.loteId}`;
        const jaPedido = passada === 1 ? Q.qtd(jaNoLote.get(k) || 0) : Q.qtd(Math.max(0, totalNoLote.get(k) - num(c.qtdComOrigem)));
        jaNoLote.set(k, Q.qtd((jaNoLote.get(k) || 0) + num(c.qtdComOrigem)));
        // eslint-disable-next-line no-await-in-loop
        // Etapa 267 (C471, B1633, RN-267.11): o SO LOTE (sem endereco) confere o lote tambem sem peca presa — o motor escolhe a prateleira
        // do lote e, sem esta conta, levava a parte que outra requisicao separou ali. So quando ha guarda no lote (abaixo); sem ela, como hoje.
        const soLote = !c.origemId;
        const sit = await lotePreso(c.item.material_id, c.loteId, { mesmoSemPeca: soLote });
        if (!sit) continue;
        const presa = sit.retido + sit.inspecao > Q.QTD_FOLGA;
        // eslint-disable-next-line no-await-in-loop
        const proprias = await dbAll(db, `SELECT ir.id, ${PARTE_ORIGEM_SQL} as q FROM itens_requisicao_almoxarifado ir
          WHERE ir.requisicao_id = ? AND ir.material_id = ? AND ir.origem_separacao_id IS NOT NULL AND ir.lote_separacao_id = ?
            AND ir.id <> ?`, [requisicaoId, c.item.material_id, c.loteId, c.item.id]);
        // Fase 5 (revisao da regra, reproduzido): a guarda que fica do PROPRIO item nao entra — e a caixa dele mesmo; a proxima entrega
        // dele confere o lote de novo (B1446). Com ela, entregar 1 de uma caixa de 3 com 2 livres no lote era recusado ("so 0").
        const ficaPropria = proprias.reduce((acc, g) => acc + guardaQueConta(g, new Map(), fica), 0);
        // eslint-disable-next-line no-await-in-loop
        const guardado = Q.qtd((await guardadoNoLoteDeOutras(db, c.item.material_id, c.loteId, requisicaoId)) + ficaPropria);
        if (!presa && guardado <= Q.QTD_FOLGA) continue; // Etapa 267: so lote sem peca presa e sem guarda — nenhuma conferencia nova
        const podeSair = Q.qtd(Math.max(0, sit.livre - guardado - jaPedido));
        if (podeSair + Q.QTD_FOLGA >= num(c.qtdComOrigem)) continue;
        // eslint-disable-next-line no-await-in-loop
        const lote = await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [c.loteId]);
        const frase = fraseLivreDoLote({ gesto: 'entrega', lote: lote.codigo, saldo: sit.saldo, podeSair, retido: sit.retido,
          inspecao: sit.inspecao, guardado, jaPedido, qty: c.qtdComOrigem, unidade: c.item.unidade });
        let msg = `${c.item.material_nome}: ${frase}. Escolha outro lote ou deixe "Qualquer endereço (automático)"`;
        if (c.planejada) { // B1446: o envelope de hoje da planejada que nao serve mais (o caminho da B1389)
          // eslint-disable-next-line no-await-in-loop
          const loc = await dbGet(db, 'SELECT codigo FROM localizacoes_almoxarifado WHERE id = ?', [c.origemId]);
          msg = `${c.item.material_nome}: a origem da separação (${loc ? loc.codigo : c.origemId}) não serve mais (${frase}) — entregue escolhendo de onde sai`;
        }
        const err = new Error(msg);
        err.status = 400;
        throw err;
      }
    }
  }

  // Etapa 267 (Fase 2 da 267, B1633, RN-267.13): o SO LOTE (sem serie) com guarda que conta no lote sai so de prateleira livre (`fatiasDoSoLote`
  // na passada 1) — a conferencia tem de ler a MESMA conta antes de qualquer baixa: o livre por prateleira do automatico (saldo da linha menos a
  // guarda ali, sem a linha sem endereco e sem prateleira bloqueada), menos o que os estritos desta entrega pedem de cada par, menos o que os
  // so lote anteriores do mesmo lote pedem. A do lote (218, acima) le o lote inteiro e deixa a parte que fica do proprio item de fora (B1446):
  // passava, a baixa nao cobria e o "como hoje" do motor levava a guarda de outra requisicao (o C471 de volta). Lote sem guarda: como hoje.
  const soLoteConf = conferidasNoLote.filter((c) => !c.origemId && !seriesPorItem.has(c.item.id));
  if (soLoteConf.length) {
    const fica = parteQueFicaPorItem();
    const lotesPorMaterial = new Map();
    const jaSoLote = new Map();
    for (const c of soLoteConf) {
      const mid = c.item.material_id;
      // eslint-disable-next-line no-await-in-loop
      if (!lotesPorMaterial.has(mid)) lotesPorMaterial.set(mid, await lotesParaOAutomatico(db, mid, new Map(), fica, { todos: true, requisicaoId }));
      const l = lotesPorMaterial.get(mid).find((x) => Number(x.lote_id) === Number(c.loteId));
      if (!l || !Array.isArray(l.linhas)) continue;
      const livre = l.linhas.reduce((acc, ln) => acc
        + Math.max(0, num(ln.saldo) - num(pedidoPorOrigem.get(`${mid}|${ln.localizacao_id}|${c.loteId}`))), 0);
      const k = `${mid}|${c.loteId}`;
      const ja = num(jaSoLote.get(k));
      jaSoLote.set(k, ja + num(c.qtdComOrigem));
      const pode = Q.qtd(Math.max(0, livre - ja));
      if (pode + Q.QTD_FOLGA >= num(c.qtdComOrigem)) continue;
      // eslint-disable-next-line no-await-in-loop
      const lote = await dbGet(db, 'SELECT codigo FROM lotes_almoxarifado WHERE id = ?', [c.loteId]);
      const err = new Error(`${c.item.material_nome}: ${fraseSoLoteSemPrateleiraLivre({ lote: lote.codigo, pode, qty: c.qtdComOrigem })}`);
      err.status = 400;
      throw err;
    }
  }

  // Etapa 94 Fase 5 (B464): a alcada de valor DEPOIS das recusas da propria entrega. Com a sexta seta (B462) a
  // EM_SEPARACAO vazia volta a ter alcada, e a verificacao (que GRAVA status e manda e-mail) rodava antes de
  // validar as quantidades: um PUT /entregar que a entrega recusaria ("Maximo: 0" — nada separado) virava 403
  // V403b, AGUARDANDO_APROVACAO_VALOR e e-mail aos aprovadores. A previa abaixo so le (as mesmas contas do laco,
  // que segue conferindo com leitura fresca); passou dela, a alcada roda antes de qualquer baixa, como antes.
  // Mantida na entrega (nao removida) como defesa se a separacao deixar passar algo.
  let algoAEntregar = false;
  // Etapa 135 (RN-01; D (127)): a previa conta o que os irmaos ANTERIORES desta entrega (itens do mesmo material, na ordem do laco)
  // levam — o que o laco de baixa vera na leitura fresca depois de cada baixa, sob a mesma trava. Antes cada irmao era lido sozinho: dois
  // na segunda rodada no mesmo livre passavam aqui e o laco baixava o primeiro e recusava o segundo (400 com metade da entrega feita).
  const efeitoDosIrmaos = new Map(); // material_id -> { disponivel, caixaSemReserva } ja levados nesta previa
  const itensDaEntrega = []; // Etapa 206: os itens desta entrega na ordem do laco, para a conferencia do automatico pelo lote
  for (const item of itens) {
    const entrada = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
    // Etapa 96 (Fase 2, M4): a quantidade arredondada antes de comparar (a previa nao passa pela porta do motor).
    const qty = entrada ? Q.qtd(num(entrada.quantidade_atendida)) : 0;
    if (qty <= 0) continue;
    algoAEntregar = true;
    itensDaEntrega.push({ item, qty, temSerie: seriesPorItem.has(item.id) });
    // eslint-disable-next-line no-await-in-loop
    const saldo = saldoAjustadoPelosIrmaos(await saldoDisponivelParaItem(db, item), efeitoDosIrmaos.get(String(item.material_id)));
    // Etapa 98 (T3, B509): o que o motor deixa sair — com o disponivel do material negativo, 0 (e a recusa E190
    // abaixo, antes de qualquer baixa); fora disso o `disponivel + reserva do item` de antes, byte a byte.
    const disponivel = entregavelPeloMotor(saldo.disponivel_material, saldo.reservado_para_item, saldo.permite_negativo);
    const max = maxEntregar(item, disponivel, tetoDaLeitura(item, saldo)); // Etapa 95 (T0b, B477)
    if (!Q.cabe(qty, max)) { // Etapa 96: com folga (E1)
      const err = new Error(
        `${item.material_nome}: não é possível entregar ${numeroPtBr(qty)} ${item.unidade || ''}. `
        + `Máximo: ${numeroPtBr(Q.qtd(max))} (pendente: ${numeroPtBr(Q.qtd(pendenteEntrega(item)))}, disponível: ${numeroPtBr(Q.qtd(disponivel))})`
        + sufixoDisponivelNegativo(item.material_nome, item.unidade, saldo) // Etapa 98 (T3): E190, ou ''
        + await sufixoInspecaoDaRecusa(db, item, saldo, disponivel, max) // Etapa 269 (B1639): a inspecao que limita, ou ''
      );
      err.status = 400;
      throw err;
    }
    const efeito = efeitoDaEntregaNoMaterial(getSeparado(item) - getEntregue(item), saldo.reservado_para_item, qty);
    const antes = efeitoDosIrmaos.get(String(item.material_id)) || { disponivel: 0, caixaSemReserva: 0 };
    efeitoDosIrmaos.set(String(item.material_id), { disponivel: antes.disponivel + efeito.disponivel,
      caixaSemReserva: antes.caixaSemReserva + efeito.caixaSemReserva });
  }
  // Etapa 206 (B1383): depois do E1 de todos (RN-206.10 a) e ANTES da alcada (B464, RN-206.10 b) — a parte automatica que os lotes
  // elegiveis nao cobrem, com saldo em lote impedido, recusa a entrega inteira (B1387); antes ela saia sem lote e negativava (C484).
  const faltaNoLote = await conferirAutomaticoPeloLote(db, itensDaEntrega, origemPorItem, origemGuardada, parteQueFicaPorItem());
  if (faltaNoLote) {
    const { item: it, qty: q, falta, impedidos, outra, nadaSai } = faltaNoLote;
    throw Object.assign(new Error(outra ? fraseEntregaGuardaDeOutra(it.material_nome, q, it.unidade, falta, outra, nadaSai)
      : fraseEntregaLoteImpedido(it.material_nome, q, it.unidade, falta, impedidos, nadaSai)), { status: 400 });
  }
  if (!algoAEntregar) {
    const err = new Error('Informe ao menos uma quantidade maior que zero para entregar');
    err.status = 400;
    throw err;
  }

  if (!simular) await valueApprovalService.verificarBloqueioLiberacao(db, requisicaoId); // Etapa 287 (B1680): a previa nao grava

  const entregas = [];

  // Etapa 136 (RN-01/RN-02, D (135)): as baixas saem em TRES PASSADAS, cada uma na ordem do laco — (0) os pedacos com ENDERECO (a origem
  // planejada ou a escolhida: estritos), (1) os com LOTE e sem endereco, (2) os AUTOMATICOS. Antes era item a item: o automatico de um item
  // tira do endereco padrao e depois do de mais saldo (`claimSaldoSemLote`/`claimSaldoDoLote`), e esse endereco podia ser a origem planejada
  // de um irmao que vinha DEPOIS — a recusa estrita do motor saia no irmao com o primeiro ja baixado (Fase 0, V1: A 3, B 2, item 1 sem
  // origem, item 2 de A -> 400 "O saldo em A (1) nao cobre a quantidade (2)" e metade da entrega feita; ja na primeira rodada). Os estritos
  // cabem juntos (a previa, `pedidoPorOrigem`) e nenhum automatico chega antes deles. Dentro de um item a ordem dos pedacos nao muda (o com
  // origem ja vinha antes do automatico — as series se dividem na mesma ordem). A ordem nao muda o que o motor aceita: a guarda do
  // disponivel vale so para o pedaco sem reserva, o da reserva baixa fisico e reservado juntos, e a soma e a mesma em qualquer ordem.
  // Descartados: recusar na previa (V1 cabe: A da 2 ao item 2, B da 2 ao item 1), o automatico excluir os enderecos planejados (opcao nova
  // no motor, que todas as portas de saida leem) e reordenar so os itens (nao resolve o excedente automatico do proprio item planejado).
  //
  // A leitura fresca de cada item (a E1 de antes da baixa) roda para todos ANTES da primeira baixa — le o mesmo que a previa lia sem os
  // irmaos, mais frouxa que ela (o efeito na caixa nunca passa do efeito no disponivel); a previa continua sendo quem decide, e o motor a
  // guarda que vale.
  const planos = [];
  for (const item of itens) {
    const entrada = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
    const qtyEntregar = entrada ? Q.qtd(num(entrada.quantidade_atendida)) : 0; // Etapa 96: como a previa
    if (qtyEntregar <= 0) continue;

    // Ceiling é o DISPONÍVEL (Etapa 3, Task 3), não mais o físico — leitura fresca aqui é só
    // uma checagem antecipada para uma mensagem de erro com nome do material/pendente; a
    // validação que realmente vale é a atômica dentro de stockService.registrarMovimentacao
    // logo abaixo (fecha a janela de corrida entre esta leitura e a baixa real).
    // Etapa 4: o disponível soma o hold da própria requisição — o que a aprovação reservou é
    // desta requisição e não pode barrá-la.
    // eslint-disable-next-line no-await-in-loop
    const saldo = await saldoDisponivelParaItem(db, item);
    const { reservado_para_item: reservadoItem } = saldo;
    // Etapa 98 (T3, B509): a mesma regra da previa (a leitura e fresca; o motor continua a guarda que vale).
    const disponivel = entregavelPeloMotor(saldo.disponivel_material, reservadoItem, saldo.permite_negativo);
    const max = maxEntregar(item, disponivel, tetoDaLeitura(item, saldo)); // Etapa 95 (T0b, B477)

    if (!Q.cabe(qtyEntregar, max)) { // Etapa 96: com folga (E1)
      const err = new Error(
        `${item.material_nome}: não é possível entregar ${numeroPtBr(qtyEntregar)} ${item.unidade || ''}. `
        + `Máximo: ${numeroPtBr(Q.qtd(max))} (pendente: ${numeroPtBr(Q.qtd(pendenteEntrega(item)))}, disponível: ${numeroPtBr(Q.qtd(disponivel))})`
        + sufixoDisponivelNegativo(item.material_nome, item.unidade, saldo) // Etapa 98 (T3): E190, ou ''
        + await sufixoInspecaoDaRecusa(db, item, saldo, disponivel, max) // Etapa 269 (B1639, Fase 2 achado 4): a leitura fresca tambem
      );
      err.status = 400;
      throw err;
    }

    // Etapa 4 — a entrega consome a RESERVA da própria requisição (design, decisão 2): é isso
    // que fecha a corrida aprovar→entregar, porque o saldo prometido na aprovação sai do hold
    // desta requisição e não do disponível geral (que qualquer outra saída pode ter levado).
    //
    // Quando a entrega passa do que a reserva tem, a saída é DIVIDIDA: o excedente sai pelo
    // caminho normal (sem reserva_id, validado contra o disponível) e a parte reservada é
    // consumida citando a reserva. Recusar o excedente seria mais simples, mas quebraria um caso
    // legítimo e comum: reserva parcial na aprovação (só havia parte do saldo), o resto do
    // material chega depois e a entrega completa passa a caber. Recusar obrigaria a entregar em
    // duas rodadas sem nenhum ganho de segurança — o excedente já é validado pelo motor.
    //
    // ORDEM: excedente PRIMEIRO. Ele é o único que disputa o disponível com o resto do mundo,
    // logo é o que pode falhar; deixando-o na frente, a falha provável acontece ANTES de mexer na
    // reserva — nada saiu do estoque. Com a reserva na frente, a mesma falha deixaria metade da
    // baixa feita. Cada baixa bem-sucedida é registrada no item logo em seguida, então uma falha
    // no meio ainda deixa item e estoque coerentes (o que saiu está contado como entregue).
    const reservasItem = reservadoItem > 0
      // eslint-disable-next-line no-await-in-loop
      ? await dbAll(db, `SELECT id, (quantidade - COALESCE(quantidade_utilizada,0)) as saldo
          FROM reservas_material_almoxarifado
          WHERE item_requisicao_id = ? AND material_id = ? AND status = 'ATIVA' AND origem = 'REQUISICAO'
            AND (quantidade - COALESCE(quantidade_utilizada,0)) > 0
          ORDER BY id`, [item.id, item.material_id])
      : [];

    const baixasReserva = [];
    let restante = qtyEntregar;
    for (const r of reservasItem) {
      if (restante <= 0) break;
      const usar = Math.min(restante, num(r.saldo));
      if (usar <= 0) continue;
      baixasReserva.push({ quantidade: usar, reserva_id: r.id });
      restante = Q.qtd(restante - usar); // Etapa 96: sem resto de 1e-16 virando uma baixa de "zero"
    }
    const baixas = restante > 0
      ? [{ quantidade: restante, reserva_id: undefined }, ...baixasReserva]
      : baixasReserva;

    // Etapa 63: com a planejada so para parte (o separado pendente), a baixa se divide em pedacos
    // "com origem" (estrita) e "automaticos". Sem divisao, cada baixa e um pedaco so.
    // Etapa 136: cada pedaco leva a passada em que sai (0 com endereco, 1 so lote, 2 automatico).
    const origemDoItem = origemPorItem.get(item.id);
    const passadaComOrigem = origemDoItem && origemDoItem.origemId ? 0 : 1;
    const qtdOrigemItem = origemDoItem ? origemDoItem.qtdComOrigem : 0;
    const pedacos = [];
    let comOrigemRestante = qtdOrigemItem;
    for (const b of baixas) {
      let q = b.quantidade;
      if (comOrigemRestante > 1e-9) {
        const parte = Math.min(q, comOrigemRestante);
        pedacos.push({ ...b, quantidade: parte, comOrigem: true, passada: passadaComOrigem });
        comOrigemRestante = Q.qtd(comOrigemRestante - parte); // Etapa 96: idem
        q = Q.qtd(q - parte);
      }
      if (q > 1e-9) pedacos.push({ ...b, quantidade: q, comOrigem: false, passada: 2 });
    }
    // Etapa 197 (RN-197.01/04, B1321): o gatilho da parte automatica pelo lote e o CADASTRO (controle_lote = 1), lido uma vez por item.
    // eslint-disable-next-line no-await-in-loop
    const matLote = await dbGet(db, 'SELECT controle_lote FROM materiais_almoxarifado WHERE id = ?', [item.material_id]);
    // Etapa 252 (Fase 2, item 2): as series que ESTAO na origem do item vao primeiro — os pedacos com origem (estritos, passadas 0/1) tiram
    // as primeiras N; antes levavam as primeiras da lista onde estivessem (A1 e B1 numa SAIDA de A) e o automatico ficava com a peca de A.
    // So muda quais series vao em cada SAIDA, nunca as quantidades.
    let seriesDoItem = [...(seriesPorItem.get(item.id)?.ids || [])];
    if (seriesDoItem.length > 1 && origemDoItem && origemDoItem.origemId && qtdOrigemItem > Q.QTD_FOLGA) {
      // eslint-disable-next-line no-await-in-loop
      const locs = await dbAll(db, `SELECT id FROM series_almoxarifado WHERE localizacao_id = ? AND id IN (${seriesDoItem.map(() => '?').join(',')})`,
        [origemDoItem.origemId, ...seriesDoItem]);
      const naOrigem = new Set(locs.map((x) => Number(x.id)));
      seriesDoItem = [...seriesDoItem.filter((id) => naOrigem.has(Number(id))), ...seriesDoItem.filter((id) => !naOrigem.has(Number(id)))];
    }
    planos.push({
      controleLote: Number(matLote && matLote.controle_lote) === 1,
      item, qtyEntregar, pedacos, movimentosDoItem: [], entregueAcumulado: getEntregue(item),
      enderecosSaida: new Set(), // Etapa 252 (RN-252.01): os enderecos das linhas que as baixas do item debitaram
      baixadoComOrigem: 0, // Etapa 196 (Fase 2 item 3): o que SAIU de fato pelos pedacos com origem (decrementa a parte no finally)
      // Etapa 61 (RN-02): as series se dividem entre as baixas, em ordem (a 1a baixa leva as primeiras).
      seriesRestantes: seriesDoItem,
      // Etapa 270 (RN-270.10/13, B1645): as outras prateleiras de onde a parte automatica sai primeiro — so sem "Sai de" escolhido, sem
      // "Qualquer endereco (automatico)" e sem serie (as series dizem de onde sai). `saiu` decrementa a linha no finally.
      partesPreferidas: (semEscolhaNaEntrega(entrada) && entrada.origem_automatica !== true && !seriesPorItem.has(item.id))
        ? partesEfetivas(retratoEntrega.get(Number(item.id)) || item, partesAntesEntrega.get(Number(item.id)) || [])
          .map((p) => ({ id: Number(p.id), localizacao_id: Number(p.localizacao_id), lote_id: p.lote_id != null ? Number(p.lote_id) : null,
            restante: p.quantidade, saiu: 0 }))
        : [],
    });
  }

  // Etapa 174 (Fase 5, item 1): com projeto E OS de clientes diferentes, a regra do dono deixa passar pelo projeto, mas a
  // saida com a OS do outro cliente punha a aplicacao na posicao do cliente errado ("aplicado na OS de B" no relatorio do
  // cliente A) e o material de A no consumo por OS de B. Decisao reversivel (letra B): nesse caso a SAIDA nao grava os_id, so
  // o projeto; mesmo cliente, ou sem projeto, grava como antes. A ENTRADA da exclusao copia o os_id da saida (C1) e acompanha.
  // Descartado: esconder a OS so no relatorio do cliente (esconderia tambem no caso certo). Lido uma vez, fora do laco.
  let osIdDaSaida = reqRow.os_id || undefined;
  if (osIdDaSaida && reqRow.projeto_id) {
    const donos = await dbGet(db, `SELECT (SELECT cliente_id FROM projetos WHERE id = ?) AS cliente_projeto,
      (SELECT cliente_id FROM ordens_servico WHERE id = ?) AS cliente_os`, [reqRow.projeto_id, reqRow.os_id]);
    if (Number(donos.cliente_projeto || 0) !== Number(donos.cliente_os || 0)) osIdDaSaida = undefined;
  }

  // Etapa 197 (T0.3): o corpo de uma baixa (motor + livro do item + entregue relativo) numa funcao so — o pedaco inteiro de antes ou
  // uma FATIA por lote da parte automatica. Cada chamada grava o entregue logo depois dela (RN-197.09: falhou a 2a fatia, a 1a fica
  // baixada E contada). `loteDaFatia` so vem do automatico de material com controle de lote (sem origem, sem serie).
  const baixar = async (plano, baixa, quantidade, loteDaFatia, enderecoDaFatia) => {
    const { item } = plano;
    try {
      const mov = await stockService.registrarMovimentacao(db, user, {
        material_id: item.material_id,
        tipo: 'SAIDA',
        quantidade,
        reserva_id: baixa.reserva_id,
        ...(seriesPorItem.has(item.id) ? { serie_ids: plano.seriesRestantes.splice(0, quantidade) } : {}),
        ...(baixa.comOrigem ? {
          localizacao_origem_id: origemPorItem.get(item.id).origemId || undefined,
          lote_id: origemPorItem.get(item.id).loteId || undefined,
          codigo_lido_origem: origemPorItem.get(item.id).lido || undefined,
        } : {}),
        // Etapa 63 (Fase 5, critico): o pedaco AUTOMATICO de um item com serie leva o lote das series —
        // sem ele o fisico drenava pelo ramo sem lote e as series do lote L saiam (o defeito que a
        // Fase 2 da Etapa 61 fechou, reaberto pela divisao da baixa).
        ...(!baixa.comOrigem && seriesPorItem.get(item.id)?.loteSeries ? { lote_id: seriesPorItem.get(item.id).loteSeries } : {}),
        // Etapa 197 (RN-197.01): a fatia da parte automatica leva o lote dela (vai ao claim do lote, nao ao sem lote).
        ...(loteDaFatia ? { lote_id: loteDaFatia } : {}),
        // Etapa 197 (Fase 5 M1, B1329): e o endereco, quando o lote tem parte guardada de outra caixa — com origem estrita (abaixo),
        // o claim drena so aquela linha (lote, endereco) e o motor recusa se ela nao cobrir.
        ...(enderecoDaFatia ? { localizacao_origem_id: enderecoDaFatia } : {}),
        motivo: `Requisição ${reqRow.numero}`,
        referencia: reqRow.os_referencia || reqRow.numero,
        justificativa: `Entrega requisição ${reqRow.numero}`,
        requisicao_id: requisicaoId,
        projeto_id: reqRow.projeto_id || undefined,
        // Etapa 174 (RN-174.01): a OS cadastrada da requisicao vai para a saida — o consumo por OS passa a enxergar a
        // entrega, e a regra do dono (sem projeto) olha a OS. Revisa a emenda I5 da 172 (o risco de recusa nova nao
        // existia: material de cliente sem projeto ja recusava sem OS). Fase 5: sem a OS quando o cliente dela difere
        // do cliente do projeto (`osIdDaSaida`, acima).
        os_id: osIdDaSaida,
        cliente_id: reqRow.cliente_id || undefined,
        centro_custo_id: reqRow.centro_custo_id || undefined,
      }, {
        origemEstrita: (baixa.comOrigem && !!origemPorItem.get(item.id)?.origemId) || !!enderecoDaFatia,
        exigeSerie: true,
        // Etapa 77 (C136): a marca que deixa o motor consumir a reserva de origem REQUISICAO
        // DESTA requisicao — sem ela o motor recusa (a reserva da requisicao so sai pela entrega).
        requisicaoDaEntrega: requisicaoId,
        comEnderecosDaSaida: true, // Etapa 252 (RN-252.01, C495): a troca pelo automatico grava o endereco quando foi um so
      });
      plano.movimentosDoItem.push(mov.id);
      if (Array.isArray(mov.enderecos_saida)) mov.enderecos_saida.forEach((e) => plano.enderecosSaida.add(e));
      else plano.enderecosSaida.add(undefined); // sem a leitura: nao se sabe -> a troca fica sem endereco
      if (baixa.comOrigem) plano.baixadoComOrigem = Q.qtd(plano.baixadoComOrigem + quantidade);
    } catch (e) {
      const err = new Error(`${item.material_nome}: ${e.message}`);
      err.status = e.status;
      throw err;
    }

    plano.entregueAcumulado += quantidade;
    // Etapa 93 (T4, Fase 2 M4): gravacao RELATIVA. Antes gravava o acumulado ABSOLUTO lido no comeco da
    // entrega: uma segunda entrega concorrente (fora da trava por requisicao) perdia a sua parte no item
    // — 4 saidas e entregue 2, e a tela oferecia entregar "o que faltava" (C156, 10/10 sem gancho). No
    // SQLite o lado direito do SET le os valores ANTIGOS da linha. COALESCE com quantidade_atendida como o
    // getEntregue (dado antigo com entregue NULL).
    await dbRun(db,
      `UPDATE itens_requisicao_almoxarifado SET quantidade_entregue = ${Q.qtdSql('COALESCE(quantidade_entregue, quantidade_atendida, 0) + ?')},
          quantidade_atendida = ${Q.qtdSql('COALESCE(quantidade_entregue, quantidade_atendida, 0) + ?')},
          quantidade_separada = ${Q.qtdSql('MAX(COALESCE(quantidade_separada, 0), COALESCE(quantidade_entregue, quantidade_atendida, 0) + ?)')}
        WHERE id=?`,
      [quantidade, quantidade, quantidade, item.id]);
  };
  // Etapa 197 (RN-197.11): o que ja saiu da origem guardada de cada item desta entrega (so quando a entrega sai DELA — a mesma regra do
  // finally), para o automatico descontar dos lotes a parte guardada que ainda esta na prateleira.
  const saiuDaOrigemPorItem = () => new Map(planos
    .filter((p) => origemGuardada.get(p.item.id)?.saiDaOrigem && p.baixadoComOrigem > 0)
    .map((p) => [Number(p.item.id), p.baixadoComOrigem]));
  // (Etapa 206, Fase 2 item 4: parteQueFicaPorItem declarado antes da previa — a conferencia do automatico o usa)
  // Etapa 207 (B1396-B1398, B1402): a parte automatica SEM lote. Sem guarda sem lote que conte, ou o livre usavel nao cobre: uma baixa so,
  // sem endereco, como hoje (o motor escolhe a linha). Cobre: uma SAIDA por fatia, com o endereco (origem estrita) e o reserva_id do pedaco.
  const baixarSemLote = async (plano, baixa, q) => {
    const fs = await fatiasSemLoteParaOAutomatico(db, plano.item.material_id, q, saiuDaOrigemPorItem(), parteQueFicaPorItem(), undefined,
      requisicaoId);
    if (!fs) return baixar(plano, baixa, q, null);
    for (const f of fs) {
      // eslint-disable-next-line no-await-in-loop
      await baixar(plano, baixa, f.quantidade, null, f.localizacao_id);
    }
    return undefined;
  };

  // Etapa 277 (C561, RN-277.01/.02): a padrao bloqueada, conferida ANTES de qualquer baixa. A parte automatica de material sem controle
  // de lote e sem serie, sem fatias por endereco (`fatiasSemLoteParaOAutomatico` null), vai ao motor sem origem e sem lote — e o motor
  // confere a padrao (`resolveLocalizacaoSaida`), mesmo quando a linha que sai e outra. Antes a recusa vinha no meio do laco: o item de
  // outro material ja tinha saido (fisico 5 -> 3, item entregue). A mesma regra e a mesma frase do motor (`validarLocalizacaoParaMovimento`),
  // com o nome do material na frente como no catch da `baixar`.
  // Fase 5 (achado 1, reproduzido): so o PRIMEIRO pedaco automatico do material, e so se nada dele sai antes nesta entrega (nenhum pedaco
  // com origem — passadas 0/1 — nem outras prateleiras da caixa — '2p'). As fatias dependem das linhas, que uma baixa anterior do mesmo
  // material muda: lidas antes, davam null onde a baixa de verdade sairia por endereco (recusa nova). Assim a leitura e a da hora da baixa.
  // Os outros casos (serie, controle de lote, material com origem ou '2p' na entrega) ficam como antes (letra B/D da 277).
  // Le a padrao antes das fatias: com ela livre, nenhuma leitura a mais (a regua da 207 conta as leituras).
  // Etapa 278 (C562, RN-278.01/.02): o material com pedaco com origem nao fica mais de fora quando todos os pedacos com origem dele sao da
  // passada 0 sem lote (endereco estrito): a previa le as fatias SIMULANDO essas baixas — as linhas sem lote menos o que cada endereco
  // perde (`tiradoPorLoc`). A guarda do item que sai da origem guardada ja vale pelo que fica (`parteQueFicaPorItem`, fixo antes das
  // passadas; `parte` e sempre numero), entao o `saiuDaOrigemPorItem` (vazio aqui) nao muda a conta (Fase 2). Com origem estrita o motor
  // confere que a linha (endereco, sem lote) cobre e o claim comeca por ela: tira exatamente aquilo.
  // Antes a recusa vinha depois do "Sai de" e do outro material baixados ([2, 2, 0]). O so lote (passada 1) e o endereco com lote continuam
  // fora (o so lote sai por fatias da 267, outra leitura). Descartado: recusar sempre com a padrao bloqueada (recusaria o RN-277.04c, 200).
  // Etapa 288 (C568, B1683; RN-288.01..08): o material com um item de outras prateleiras da caixa ('2p') ficava fora das duas conferencias
  // abaixo — a '2p' tira por endereco depois das passadas 0/1 e antes do automatico, e com a prateleira da parte bloqueada o automatico chegava
  // ao lote so na bloqueada (ou a padrao bloqueada) DEPOIS de baixar a primeira prateleira (400 com estoque movido). Agora a '2p' e simulada
  // (`simularOutrasPrateleiras`) e as duas conferencias recebem o que sobra de cada pedaco automatico e o que ela tira de cada lote/endereco.
  // Fica de fora, como antes, o material com serie ou com um pedaco com origem que nao e par exato (o so lote, a leitura; o endereco sem
  // lote em material com lote ficava aqui ate a Etapa 389, B1933): ele tira de linhas que a simulacao nao sabe.
  // Descartado: baixar e desfazer (sem transacao; desfazer subtraindo pede a trava inteira) e recusar sempre com a parte bloqueada (recusaria
  // quando o lote tem outra prateleira livre — 200 hoje).
  const saiuSimuladoDoLote = new Map(planos.filter((p) => origemGuardada.get(p.item.id)?.saiDaOrigem
    && num(origemPorItem.get(p.item.id)?.qtdComOrigem) > Q.QTD_FOLGA)
    .map((p) => [Number(p.item.id), num(origemPorItem.get(p.item.id).qtdComOrigem)]));
  const doisP = new Map(); // material_id -> { restoDe: Map(pedaco -> o que a '2p' nao cobre), doisPLote, doisPLoc }
  {
    const porMat = new Map();
    for (const plano of planos) {
      const mid = Number(plano.item.material_id);
      if (!porMat.has(mid)) porMat.set(mid, []);
      porMat.get(mid).push(plano);
    }
    for (const [mid, ps] of porMat) {
      if (!ps.some((p) => p.partesPreferidas.length) || ps.some((p) => seriesPorItem.has(p.item.id))) continue;
      const comLote = ps[0].controleLote;
      const tiradoPar = new Map(); const tiradoLote = new Map();
      let exato = true;
      for (const p of ps) {
        const q = Q.qtd(p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0));
        if (q <= Q.QTD_FOLGA) continue;
        const og = origemPorItem.get(p.item.id);
        // Etapa 368 (D (288) 2, B1810; RN-368.04/.05): o SO LOTE (lote sem endereco) do material com lote tira do lote, numa prateleira que a
        // simulacao nao sabe — entra so no `tiradoLote` (o livre de cada par da '2p' fica limitado ao que sobra do lote). Para a conferencia
        // do lote (283) o que conta e o total por lote: o que a '2p' simulada tira a mais o automatico simulado tira a menos (mesma soma).
        // Antes o material ficava fora da '2p' simulada e das conferencias, e a recusa vinha depois de baixar.
        if (comLote && og && !og.origemId && og.loteId && !og.lido) {
          tiradoLote.set(Number(og.loteId), Q.qtd((tiradoLote.get(Number(og.loteId)) || 0) + q));
          continue;
        }
        // Etapa 389 (D (370) 1, B1933; RN-389.01): o endereco SEM lote do material com lote tambem e par exato — o motor tira, com origem
        // estrita, so da linha (endereco, sem lote) (`lote_id IS NULL`), sem mexer nos lotes: entra no `tiradoPar` com lote null, como no
        // material sem lote. Antes o material ficava fora da '2p' simulada e de todas as conferencias (recusa da padrao depois de baixar).
        if (!og || !og.origemId || (!comLote && !!og.loteId)) { exato = false; break; }
        const l = og.loteId ? Number(og.loteId) : null;
        const k = `${Number(og.origemId)}|${l}`;
        tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
        if (l !== null) tiradoLote.set(l, Q.qtd((tiradoLote.get(l) || 0) + q));
      }
      if (!exato) continue;
      const autosDe = ps.map((p) => p.pedacos.filter((pd) => pd.passada === 2 && !pd.comOrigem));
      // eslint-disable-next-line no-await-in-loop
      const sim = await simularOutrasPrateleiras(db, mid, ps.map((p, i) => ({ autos: autosDe[i].map((pd) => pd.quantidade),
        partes: p.partesPreferidas.map((x) => ({ ...x })) })),
      { saiu: saiuSimuladoDoLote, fica: parteQueFicaPorItem(), requisicaoId, tiradoPar, tiradoLote });
      const restoDe = new Map();
      ps.forEach((p, i) => autosDe[i].forEach((pd, j) => restoDe.set(pd, sim.restos[i][j])));
      doisP.set(mid, { restoDe, doisPLote: sim.doisPLote, doisPLoc: sim.doisPLoc, doisPPar: sim.doisPPar });
    }
  }
  const restoAutomatico = (mid, pd) => {
    const d = doisP.get(mid);
    return d && d.restoDe.has(pd) ? d.restoDe.get(pd) : pd.quantidade;
  };
  const semPreviaDaPadrao = new Set();
  const tiradoPorMaterial = new Map(); // material_id -> Map(endereco -> o que os pedacos com origem tiram da linha sem lote)
  for (const plano of planos) {
    const mid = Number(plano.item.material_id);
    const comOrigem = plano.pedacos.filter((p) => p.comOrigem && p.quantidade > Q.QTD_FOLGA);
    const og = origemPorItem.get(plano.item.id);
    // Etapa 368 (D (278) 1, B1809; RN-368.01/.02): no material SEM controle de lote, o pedaco com origem que cita um lote ("Sai de" com lote,
    // ou so o lote) sai pelo claim do lote — so das linhas daquele lote (`claimSaldoDoLote`), nunca das linhas sem lote que as fatias da 207
    // leem. Nao muda o `tirado`; antes o material ficava fora da conferencia e a recusa da padrao vinha depois do "Sai de" baixado.
    if (!plano.controleLote && comOrigem.length && og && og.loteId && !seriesPorItem.has(plano.item.id)
      && !(plano.partesPreferidas.length && !doisP.has(mid))) continue;
    if (plano.controleLote || seriesPorItem.has(plano.item.id) || (plano.partesPreferidas.length && !doisP.has(mid))
      || (comOrigem.length && !(og && og.origemId && !og.loteId))) { semPreviaDaPadrao.add(mid); continue; }
    if (!comOrigem.length) continue;
    if (!tiradoPorMaterial.has(mid)) tiradoPorMaterial.set(mid, new Map());
    const t = tiradoPorMaterial.get(mid);
    t.set(Number(og.origemId), Q.qtd((t.get(Number(og.origemId)) || 0) + comOrigem.reduce((s, p) => s + p.quantidade, 0)));
  }
  // Etapa 288 (B1683): o que a '2p' simulada tira de cada endereco sem lote soma ao `tirado` (a mesma conta das passadas 0 sem lote)
  for (const [mid, d] of doisP) {
    if (semPreviaDaPadrao.has(mid) || !d.doisPLoc.size) continue;
    if (!tiradoPorMaterial.has(mid)) tiradoPorMaterial.set(mid, new Map());
    const t = tiradoPorMaterial.get(mid);
    for (const [loc, q] of d.doisPLoc) t.set(loc, Q.qtd((t.get(loc) || 0) + q));
  }
  const padraoConferida = new Set();
  // Etapa 293 (Fase 2, achado 1): a recusa de um automatico que NAO e o primeiro do material fica pendente — vai para a lista da passada 2 de
  // `soLoteAteABloqueada`, na posicao dele no laco. Lancada aqui, ela passava na frente de um pedaco anterior no laco que a 283/289/293 (ou o
  // proprio motor, antes) recusa primeiro — a frase mudava numa recusa que ja vinha antes da baixa.
  const recusasPendentes = new Map(); // pedaco -> frase
  for (const plano of planos) {
    const { item } = plano;
    const mid = Number(item.material_id);
    if (semPreviaDaPadrao.has(mid) || padraoConferida.has(mid)) continue;
    const achado = plano.pedacos.find((p) => !p.comOrigem && restoAutomatico(mid, p) > Q.QTD_FOLGA);
    if (!achado) continue;
    const primeiro = { quantidade: restoAutomatico(mid, achado) }; // Etapa 288: o que a '2p' simulada nao cobre
    padraoConferida.add(mid);
    // eslint-disable-next-line no-await-in-loop
    const mat = await dbGet(db, `SELECT m.*, COALESCE(lc.bloqueada, 0) AS padrao_bloqueada FROM materiais_almoxarifado m
      LEFT JOIN localizacoes_almoxarifado lc ON lc.id = m.localizacao_padrao_id WHERE m.id = ?`, [mid]);
    if (!mat || !Number(mat.padrao_bloqueada)) continue;
    const tirado = tiradoPorMaterial.get(mid);
    if (tirado) {
      // Etapa 278: o pedaco com origem que a linha nao cobre recusa sozinho no motor (outra frase) — a previa nao simula alem disso.
      let cobre = true;
      for (const [loc, q] of tirado) {
        // eslint-disable-next-line no-await-in-loop
        const l = await dbGet(db, `SELECT COALESCE(SUM(quantidade), 0) q FROM estoque_saldo_almoxarifado
          WHERE material_id = ? AND localizacao_id = ? AND lote_id IS NULL`, [mid, loc]);
        if (Number(l.q) + Q.QTD_FOLGA < q) { cobre = false; break; }
      }
      if (!cobre) continue;
    }
    // Etapa 293 (D (278) 2, B1697; RN-293.06/.07): TODOS os automaticos do material, na ordem do laco (`planos` x `pedacos`), nao so o primeiro.
    // Cada um le as fatias da 207 com o que os anteriores tiram (as fatias saem com endereco e origem estrita: o motor tira exatamente aquilo
    // de cada linha). O primeiro sem fatias vai ao motor sem endereco e o motor confere a padrao — recusa aqui, nomeando o item dele. Antes o
    // segundo automatico recusava depois do primeiro baixado por prateleira. O primeiro le exatamente como antes (o mesmo `tirado`).
    // (o primeiro da lista e o `achado`: os planos anteriores do material nao tem automatico que sobre da '2p')
    const autosDoMat = [];
    for (const p of planos) {
      if (Number(p.item.material_id) !== mid) continue;
      for (const pd of p.pedacos) {
        const q = pd.comOrigem ? 0 : restoAutomatico(mid, pd);
        if (q > Q.QTD_FOLGA) autosDoMat.push({ plano: p, pd, q });
      }
    }
    let tiradoAte = tirado;
    let semFatias = null;
    for (const a of autosDoMat) {
      // eslint-disable-next-line no-await-in-loop
      const fs = await fatiasSemLoteParaOAutomatico(db, mid, a.q, saiuDaOrigemPorItem(), parteQueFicaPorItem(), tiradoAte, requisicaoId);
      if (!fs) { semFatias = a; break; }
      tiradoAte = new Map(tiradoAte || []);
      for (const f of fs) tiradoAte.set(Number(f.localizacao_id), Q.qtd((tiradoAte.get(Number(f.localizacao_id)) || 0) + f.quantidade));
    }
    if (!semFatias) continue;
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id, mat, 'origem');
    } catch (e) {
      const frase = `${semFatias.plano.item.material_nome}: ${e.message}`;
      if (semFatias === autosDoMat[0]) throw Object.assign(new Error(frase), { status: e.status || 400 }); // o primeiro: como antes
      recusasPendentes.set(semFatias.pd, frase);
    }
  }
  // Etapa 283 (C565, RN-283.02/.03/.06/.08): o lote so em prateleira bloqueada, conferido ANTES de qualquer baixa. A parte automatica de
  // material com controle de lote anda pela fila dos lotes; quando ela chega a um lote que so tem saldo em prateleira bloqueada (de saida, ou
  // porque uma baixa anterior drenou a prateleira livre dele — Fase 2, achado 1), o motor recusa — antes, no meio do laco, com os lotes
  // anteriores ja baixados (400 com estoque movido). A simulacao (`simularAteABloqueada`) segue a ordem das baixas automaticas, com o que os
  // pedacos com origem tiram de cada lote antes (passadas 0/1). A mesma frase do motor, com o nome do material. Fica de fora (como antes) o
  // material com serie ou com as outras prateleiras da caixa ('2p' — Etapa 288: so quando a simulacao dela nao vale) e o que aceita saldo
  // negativo (o motor nao confere o endereco do lote — achado 2). Nao afrouxa: so antecipa o que o motor recusaria.
  const foraDaPreviaDoLote = new Set();
  const tiradoDoLote = new Map(); // material_id -> Map(lote_id -> o que os pedacos com origem tiram)
  for (const plano of planos) {
    const mid = Number(plano.item.material_id);
    if (!plano.controleLote || seriesPorItem.has(plano.item.id) || (plano.partesPreferidas.length && !doisP.has(mid))) {
      foraDaPreviaDoLote.add(mid); continue;
    }
    const og = origemPorItem.get(plano.item.id);
    const comOrigem = plano.pedacos.filter((p) => p.comOrigem && p.quantidade > Q.QTD_FOLGA).reduce((s, p) => s + p.quantidade, 0);
    if (!og || !og.loteId || comOrigem <= Q.QTD_FOLGA) continue;
    if (!tiradoDoLote.has(mid)) tiradoDoLote.set(mid, new Map());
    const t = tiradoDoLote.get(mid);
    t.set(Number(og.loteId), Q.qtd((t.get(Number(og.loteId)) || 0) + comOrigem));
  }
  // Etapa 288 (B1683): o que a '2p' simulada tira de cada lote soma ao `tiradoDoLote` (como os pedacos com origem; `saiuSimuladoDoLote`
  // subiu para antes da 278, sem mudar a conta)
  for (const [mid, d] of doisP) {
    if (foraDaPreviaDoLote.has(mid) || !d.doisPLote.size) continue;
    if (!tiradoDoLote.has(mid)) tiradoDoLote.set(mid, new Map());
    const t = tiradoDoLote.get(mid);
    for (const [l, q] of d.doisPLote) t.set(l, Q.qtd((t.get(l) || 0) + q));
  }
  const loteConferido = new Set();
  for (const plano of planos) {
    const mid = Number(plano.item.material_id);
    if (foraDaPreviaDoLote.has(mid) || loteConferido.has(mid)) continue;
    loteConferido.add(mid);
    const autos = [];
    for (const p of planos) {
      if (Number(p.item.material_id) !== mid) continue;
      for (const pd of p.pedacos) {
        const q = pd.comOrigem ? 0 : restoAutomatico(mid, pd); // Etapa 288: o que a '2p' simulada nao cobre
        if (q > Q.QTD_FOLGA) autos.push({ q, item: p.item });
      }
    }
    if (!autos.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const r = await lotesAteABloqueada(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), tiradoDoLote.get(mid), requisicaoId);
    if (!r) continue;
    const chegou = simularAteABloqueada(r.lotes, autos.map((a) => a.q));
    if (!chegou) continue;
    // eslint-disable-next-line no-await-in-loop
    const codigo = await r.codigoDe(chegou.lote_id);
    throw Object.assign(new Error(`${autos[chegou.indice].item.material_nome}: Localização ${codigo} está bloqueada`), { status: 400 });
  }
  // Etapa 395 (D (368) 1 e D (370) 2, B1951; RN-395.09..12): o SO LOTE (lote escolhido sem endereco e sem leitura, passada 1) na fila seguida
  // das conferencias da padrao abaixo. Antes ele tornava a fila "nao exata" e o material saia da conta (a recusa vinha depois do lote
  // baixado). A baixa dele: com guarda que conta no lote, as fatias por prateleira da 267 (`fatiasDoSoLote`, com endereco); sem guarda, o
  // claim do lote sem endereco (o motor drena as livres primeiro). Devolve o que ele tira de cada par, na chave "lote|endereco" de
  // `lotesParaOAutomatico` ("lote|null" = o total do lote, a regra do `soOResto`), ou null (fica nao exato, como antes): outro pedaco com
  // origem do material no mesmo lote (as fatias sao lidas agora, e a baixa de outro pedaco antes as mudaria), o lote fora da fila, o lote com
  // guarda cujas prateleiras nao cobrem (o claim sem endereco pode levar a guarda) e, sem saldo negativo, o lote sem guarda com peca em
  // prateleira bloqueada (o claim pula a bloqueada: o que sobra fora dela nao e o total menos o pedido).
  const tiradoDoSoLote = async (mid, plano, og, q, negativo) => {
    if (!og || og.origemId || !og.loteId || og.lido) return null;
    const lote = Number(og.loteId);
    if (planos.some((p) => p !== plano && Number(p.item.material_id) === mid && Number(origemPorItem.get(p.item.id)?.loteId) === lote
      && p.pedacos.some((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA))) return null;
    const l = (await lotesParaOAutomatico(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), { todos: true, requisicaoId }))
      .find((x) => Number(x.lote_id) === lote);
    if (!l) return null;
    const t = new Map();
    if (Array.isArray(l.linhas)) {
      const fs = await fatiasDoSoLote(db, mid, lote, q, saiuDaOrigemPorItem(), parteQueFicaPorItem(), requisicaoId);
      if (!fs) return null;
      for (const f of fs) t.set(`${lote}|${Number(f.localizacao_id)}`, Q.qtd((t.get(`${lote}|${Number(f.localizacao_id)}`) || 0) + f.quantidade));
      return t;
    }
    if (!negativo) {
      const bl = await dbGet(db, `SELECT 1 x FROM estoque_saldo_almoxarifado s JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id
        WHERE s.material_id = ? AND s.lote_id = ? AND s.quantidade > ${Q.QTD_FOLGA} AND COALESCE(lc.bloqueada, 0) = 1 LIMIT 1`, [mid, lote]);
      if (bl) return null;
    }
    t.set(`${lote}|null`, Q.qtd(q));
    return t;
  };
  // Etapa 368 (D (277) 2 e D (278) 1, B1812; RN-368.13/.14): o material COM controle de lote (sem serie, sem saldo negativo) cuja parte
  // automatica passa do que os lotes tem: o resto vai sem lote (`baixarSemLote`) e, sem guarda sem lote que conte, ao motor sem endereco — que
  // confere a PADRAO. Com ela bloqueada a recusa vinha depois das fatias de lote (e do "Sai de") baixadas. Sem lote com guarda, pela soma (o
  // saldo de cada lote na fila e o do lote menos o preso; as passadas 0/1 e a '2p' simulada tiram dele exatamente o que pedem — o que a '2p'
  // simulada tira a mais o automatico simulado tira a menos): os automaticos somados na ordem do laco, o primeiro que passa do que sobra.
  // Com guarda num lote, a fila seguida pedaco a pedaco (`automaticoSemEnderecoNaFila`, `soOResto`) quando todo pedaco com origem e par
  // exato e nenhum item sai por outras prateleiras; senao como antes. Recusa pendente da padrao (a mesma frase do motor), na posicao do
  // pedaco. O material com lote preso so na bloqueada ja recusa acima (283): a sobra dele vai ao lote, nunca ao resto sem lote.
  for (const mid of new Set(planos.filter((p) => p.controleLote).map((p) => Number(p.item.material_id)))) {
    if (foraDaPreviaDoLote.has(mid)) continue;
    const autos = [];
    for (const p of planos) {
      if (Number(p.item.material_id) !== mid) continue;
      for (const pd of p.pedacos) {
        const q = pd.comOrigem ? 0 : restoAutomatico(mid, pd);
        if (q > Q.QTD_FOLGA) autos.push({ plano: p, pd, q });
      }
    }
    if (!autos.length) continue;
    // eslint-disable-next-line no-await-in-loop
    const mat = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [mid]);
    if (!mat || !mat.localizacao_padrao_id || Number(mat.permite_saldo_negativo) === 1) continue;
    let padraoRecusa = null;
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id, mat, 'origem');
    } catch (e) { padraoRecusa = e; }
    if (!padraoRecusa) continue;
    // eslint-disable-next-line no-await-in-loop
    const glob = await negativoGlobal(db);
    if (glob && glob.valor === '1') continue;
    // Etapa 370 (D (368) 2, B1815; RN-370.01..06): com guarda sem lote que conta, o resto sem lote de cada automatico passa pela conta da
    // 207 (`fatiasSemLoteParaOAutomatico`) com o que os pedacos com origem sem lote (e a '2p' simulada, e os restos anteriores) tiram de cada
    // endereco: null = a baixa vai ao motor sem endereco e a padrao recusa; fatias = sai por prateleira (origem estrita), nao chega a padrao.
    // Antes, qualquer guarda sem lote tirava o material da conferencia, mesmo quando a baixa nao chegava a ela (recusa com o "Sai de" baixado).
    // eslint-disable-next-line no-await-in-loop
    const comGuardaSemLote = (await guardaSemLotePorEndereco(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId)).size > 0;
    const restoDe = comGuardaSemLote ? new Map() : null; // automatico -> o que os lotes nao cobrem (so com guarda sem lote)
    // eslint-disable-next-line no-await-in-loop
    const fila = await lotesParaOAutomatico(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), { requisicaoId });
    let semResto = null;
    if (!fila.some((l) => Array.isArray(l.linhas))) {
      // nenhum lote com guarda: o saldo de cada lote na fila e o do lote menos o preso — cada passada 0/1 e a '2p' tiram exatamente o que pedem
      let cap = fila.reduce((s, l) => s + Math.max(0, num(l.saldo)), 0);
      for (const p of planos) {
        if (Number(p.item.material_id) !== mid) continue;
        const og = origemPorItem.get(p.item.id);
        const q = p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0);
        if (og && og.loteId && q > Q.QTD_FOLGA) cap -= q;
      }
      const d2p = doisP.get(mid);
      if (d2p) for (const q of d2p.doisPLote.values()) cap -= q;
      let pedido = 0;
      for (const a of autos) {
        if (restoDe) { // Etapa 370: o resto de cada um (os lotes cedem ate o que sobra da soma)
          const r = Q.qtd(a.q - Math.max(0, cap - pedido));
          if (r > Q.QTD_FOLGA) restoDe.set(a, r);
        }
        pedido += a.q;
        if (!restoDe && pedido > cap + Q.QTD_FOLGA) { semResto = a; break; }
      }
    } else {
      // com guarda num lote: a fila seguida pedaco a pedaco (`automaticoSemEnderecoNaFila`, so o resto), quando todo pedaco com origem e par
      // exato (ou endereco sem lote, que nao mexe nos lotes) e nenhum item sai por outras prateleiras; senao fica como antes
      // Etapa 390 (D (389) 1, B1935; RN-390.01..04): o item de outras prateleiras ('2p') tambem, quando a '2p' foi simulada (`doisP`): a fila
      // comeca com o que ela tira de cada (lote, endereco) (`doisPPar`); a '2p' sem lote nao mexe nos lotes (vai ao `tiradoAte` da 370,
      // abaixo). Antes o material ficava fora e a recusa da padrao vinha depois da origem baixada.
      const tiradoPar = new Map();
      let exata = true;
      const d2pFila = doisP.get(mid);
      if (d2pFila) for (const [k, q] of d2pFila.doisPPar) tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
      for (const p of planos) {
        if (Number(p.item.material_id) !== mid) continue;
        if (p.partesPreferidas.length && !d2pFila) { exata = false; break; }
        const q = p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0);
        if (q <= Q.QTD_FOLGA) continue;
        const og = origemPorItem.get(p.item.id);
        if (og && !og.origemId && og.loteId) { // Etapa 395 (B1951): o so lote, quando a conta sabe o que ele tira
          // eslint-disable-next-line no-await-in-loop
          const t = await tiradoDoSoLote(mid, p, og, q, false);
          if (!t) { exata = false; break; }
          for (const [k, x] of t) tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + x));
          continue;
        }
        if (!og || !og.origemId) { exata = false; break; }
        if (!og.loteId) continue;
        const k = `${Number(og.loteId)}|${Number(og.origemId)}`;
        tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
      }
      // eslint-disable-next-line no-await-in-loop
      if (exata) semResto = await automaticoSemEnderecoNaFila(db, mid, autos, tiradoPar, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId,
        { soOResto: true, restos: restoDe });
      else if (restoDe) continue; // a fila nao e exata: como antes (sem conferencia)
    }
    if (restoDe && restoDe.size) {
      // Etapa 370: o que sai antes de cada linha sem lote — os pedacos com origem sem lote (endereco sem lote) e a '2p' simulada (sem lote)
      let tiradoAte = new Map();
      for (const p of planos) {
        if (Number(p.item.material_id) !== mid) continue;
        const og = origemPorItem.get(p.item.id);
        const q = p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0);
        if (q <= Q.QTD_FOLGA || !og || !og.origemId || og.loteId) continue;
        tiradoAte.set(Number(og.origemId), Q.qtd((tiradoAte.get(Number(og.origemId)) || 0) + q));
      }
      const d2p = doisP.get(mid);
      if (d2p) for (const [loc, q] of d2p.doisPLoc) tiradoAte.set(Number(loc), Q.qtd((tiradoAte.get(Number(loc)) || 0) + q));
      for (const a of autos) {
        const r = restoDe.get(a);
        if (!r) continue;
        // eslint-disable-next-line no-await-in-loop
        const fs = await fatiasSemLoteParaOAutomatico(db, mid, r, saiuDaOrigemPorItem(), parteQueFicaPorItem(), tiradoAte, requisicaoId);
        if (!fs) { semResto = a; break; }
        tiradoAte = new Map(tiradoAte);
        for (const f of fs) tiradoAte.set(Number(f.localizacao_id), Q.qtd((tiradoAte.get(Number(f.localizacao_id)) || 0) + f.quantidade));
      }
    }
    if (semResto && !recusasPendentes.has(semResto.pd)) {
      recusasPendentes.set(semResto.pd, `${semResto.plano.item.material_nome}: ${padraoRecusa.message}`);
    }
  }
  // Etapa 289 (C567, B1686; RN-289.01..06): o SO LOTE (passada 1: lote escolhido sem endereco, ou o lote das series no "Sai de" automatico)
  // num lote que so tem saldo em prateleira bloqueada — conferido ANTES de qualquer baixa. O motor confere o endereco de onde o lote comeca a
  // sair (RN-239.01) so na hora do pedaco, depois das passadas 0 baixadas (400 com estoque movido). A simulacao (`soLoteAteABloqueada`) segue a
  // ordem do laco: as passadas 0 tiram do par exato, cada so lote tira das livres primeiro. Conservadora: o que ela nao sabe tirar fica no livre
  // (nunca recusa a mais). Depois das conferencias da 278 e da 283 (as recusas antes da baixa de antes ficam com a mesma frase).
  // Etapa 292 (D (289) 1, B1696): e o pedaco automatico de item com serie e lote, depois dos da passada 1 (`seriesPorItem`).
  // Etapa 293 (D (289) 3, B1697; RN-293.01..05): e o pedaco automatico SEM serie de material com lote que aceita saldo negativo. As fatias de
  // lote da 197 vao ao motor sem endereco (no lote sem parte guardada) e, nesse material, o motor confere a PADRAO em toda saida sem endereco
  // (`saidaDoLoteSemOrigem` exige que o material nao aceite negativo) — so na hora do pedaco, depois das passadas 0 baixadas. Entra so o
  // material em que o pedaco CERTAMENTE vai sem endereco: nenhum lote com parte guardada que conte (sem `linhas` — com elas a fatia sai por
  // prateleira, origem estrita) e nenhuma guarda sem lote que conte (o resto sem lote sairia pelas fatias da 207). A guarda so diminui durante a
  // entrega (`saiuSimuladoDoLote` e o que ja saiu na hora da passada 2), entao sem guarda agora, sem guarda na hora. Fora (como antes): o material
  // com serie (a 292 ja cobre o automatico com serie), com '2p' nao simulada, com a padrao que o motor aceita, sem saldo negativo, ou com guarda.
  // A leitura da padrao vem primeiro: no caso comum (padrao livre) uma leitura do material e uma da padrao, e so no material com lote com
  // automatico. Descartado: recusar sempre com a padrao bloqueada no saldo negativo (com guarda no lote a fatia sai pela prateleira e passa — 200
  // hoje, RN-293.04c).
  const autoPelaPadrao = new Set();
  {
    const vistos = new Set();
    for (const plano of planos) {
      const mid = Number(plano.item.material_id);
      if (vistos.has(mid) || !plano.controleLote) continue;
      if (!plano.pedacos.some((pd) => !pd.comOrigem && restoAutomatico(mid, pd) > Q.QTD_FOLGA)) continue;
      vistos.add(mid);
      if (planos.some((p) => Number(p.item.material_id) === mid
        && (seriesPorItem.has(p.item.id) || (p.partesPreferidas.length && !doisP.has(mid))))) continue;
      // eslint-disable-next-line no-await-in-loop
      const mat = await dbGet(db, 'SELECT * FROM materiais_almoxarifado WHERE id = ?', [mid]);
      if (!mat || !mat.localizacao_padrao_id) continue;
      let padraoRecusa = null;
      try {
        // eslint-disable-next-line no-await-in-loop
        await stockService.validarLocalizacaoParaMovimento(db, mat.localizacao_padrao_id, mat, 'origem');
      } catch (e) { padraoRecusa = e; }
      if (!padraoRecusa) continue;
      // eslint-disable-next-line no-await-in-loop
      const glob = Number(mat.permite_saldo_negativo) === 1 ? null : await negativoGlobal(db);
      if (Number(mat.permite_saldo_negativo) !== 1 && !(glob && glob.valor === '1')) continue;
      // eslint-disable-next-line no-await-in-loop
      const fila = await lotesParaOAutomatico(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), { todos: true, requisicaoId });
      // Etapa 395 (D (368) 3, B1950; RN-395.04..08): com guarda SEM lote que conta, o material saia de toda conferencia (os dois `continue`
      // abaixo) e a recusa da padrao vinha depois da origem baixada. No saldo negativo cada automatico baixa, na ordem do laco: as fatias da
      // fila FEFO — a do lote sem guarda vai ao motor sem endereco e a padrao recusa; a do lote com guarda sai pela prateleira — e o resto sem
      // lote pelas fatias da 207 (`baixarSemLote`: null -> sem endereco -> a padrao). A conta segue as duas, quando todo pedaco com origem do
      // material e par exato (endereco, com ou sem lote) e a '2p' foi simulada: a fila com o que as passadas 0 e a '2p' tiram de cada (lote,
      // endereco) (`automaticoSemEnderecoNaFila` com `restos`, parando na fatia sem endereco) e, para os restos, a 207 com o que sai antes de
      // cada linha sem lote (a conta da B1815 no ramo sem saldo negativo). O primeiro automatico que chega a padrao recebe a recusa pendente.
      // Fica como antes o so lote e a leitura sem endereco (nao sao par exato). Descartado: recusar sempre com guarda sem lote e a padrao
      // bloqueada (recusaria o RN-395.05, que sai pelas fatias da 207).
      const negativoComGuardaSemLote = async () => {
        const autos = [];
        for (const p of planos) {
          if (Number(p.item.material_id) !== mid) continue;
          for (const pd of p.pedacos) {
            const q = pd.comOrigem ? 0 : restoAutomatico(mid, pd);
            if (q > Q.QTD_FOLGA) autos.push({ plano: p, pd, q });
          }
        }
        if (!autos.length) return;
        const d2p = doisP.get(mid);
        const tiradoPar = new Map();
        let tiradoAte = new Map();
        if (d2p) {
          for (const [k, q] of d2p.doisPPar) tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
          for (const [loc, q] of d2p.doisPLoc) tiradoAte.set(Number(loc), Q.qtd((tiradoAte.get(Number(loc)) || 0) + q));
        }
        for (const p of planos) {
          if (Number(p.item.material_id) !== mid) continue;
          if (p.partesPreferidas.length && !d2p) return;
          const q = p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0);
          if (q <= Q.QTD_FOLGA) continue;
          const og = origemPorItem.get(p.item.id);
          if (!og || !og.origemId) return;
          if (!og.loteId) { tiradoAte.set(Number(og.origemId), Q.qtd((tiradoAte.get(Number(og.origemId)) || 0) + q)); continue; }
          const k = `${Number(og.loteId)}|${Number(og.origemId)}`;
          tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
        }
        const restos = new Map();
        const semEndereco = await automaticoSemEnderecoNaFila(db, mid, autos, tiradoPar, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId,
          { restos, paraNoSemEndereco: true });
        let recusado = null;
        for (const a of autos) {
          if (a === semEndereco) { recusado = a; break; }
          const r = restos.get(a);
          if (!r) continue;
          // eslint-disable-next-line no-await-in-loop
          const fs = await fatiasSemLoteParaOAutomatico(db, mid, r, saiuDaOrigemPorItem(), parteQueFicaPorItem(), tiradoAte, requisicaoId);
          if (!fs) { recusado = a; break; }
          tiradoAte = new Map(tiradoAte);
          for (const f of fs) tiradoAte.set(Number(f.localizacao_id), Q.qtd((tiradoAte.get(Number(f.localizacao_id)) || 0) + f.quantidade));
        }
        if (recusado && !recusasPendentes.has(recusado.pd)) {
          recusasPendentes.set(recusado.pd, `${recusado.plano.item.material_nome}: ${padraoRecusa.message}`);
        }
      };
      if (fila.some((l) => Array.isArray(l.linhas))) {
        // Etapa 325 (D (293) 1, B1707; RN-325.01..05): com guarda em algum lote a fila FEFO mistura fatias por prateleira (passam) e fatias sem
        // endereco (a padrao recusa). Antes o material ficava de fora e a recusa vinha depois da parte da prateleira (e das fatias com endereco)
        // baixadas. Agora, sem guarda sem lote, o primeiro automatico que CERTAMENTE leva alguma fatia sem endereco (`automaticoCertoSemEndereco`)
        // recebe a recusa pendente da padrao — na posicao dele no laco, na lista da passada 2 de `soLoteAteABloqueada` (o molde da 293, achado 1
        // da Fase 2), com a mesma frase. Descartado: recusar sempre que a padrao esta bloqueada (RN-293.04c passa hoje pela prateleira guardada);
        // simular a fila inteira pedaco a pedaco (a passada 1 tira do lote pelo claim, sem endereco sabido — outra leitura, sem caso medido).
        // eslint-disable-next-line no-await-in-loop
        if ((await guardaSemLotePorEndereco(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId)).size) {
          await negativoComGuardaSemLote(); // eslint-disable-line no-await-in-loop
          continue;
        }
        const autos = [];
        for (const p of planos) {
          if (Number(p.item.material_id) !== mid) continue;
          for (const pd of p.pedacos) {
            const q = pd.comOrigem ? 0 : restoAutomatico(mid, pd);
            if (q > Q.QTD_FOLGA) autos.push({ plano: p, pd, q });
          }
        }
        const semGuarda = fila.filter((l) => !Array.isArray(l.linhas)).map((l) => Number(l.lote_id));
        // eslint-disable-next-line no-await-in-loop
        const comBloqueada = new Set(!semGuarda.length ? [] : (await dbAll(db, `SELECT DISTINCT s.lote_id FROM estoque_saldo_almoxarifado s
          JOIN localizacoes_almoxarifado lc ON lc.id = s.localizacao_id WHERE s.material_id = ? AND s.lote_id IN (${semGuarda.map(() => '?').join(',')})
            AND s.quantidade > ${Q.QTD_FOLGA} AND COALESCE(lc.bloqueada, 0) = 1`, [mid, ...semGuarda])).map((r) => Number(r.lote_id)));
        let certo = automaticoCertoSemEndereco(fila, autos, tiradoDoLote.get(mid), comBloqueada);
        // Etapa 368 (D (325) 1, B1811; RN-368.06/.07): as duas reguas da 325 nao afirmam o lote sem guarda com peca numa prateleira bloqueada
        // nem o que os automaticos anteriores deixam num lote sem guarda. Quando todo pedaco com origem do material e par exato (endereco e
        // lote) e nenhum item dele sai por outras prateleiras ('2p'), a fila e seguida pedaco a pedaco (`automaticoSemEnderecoNaFila`), a
        // mesma leitura do laco: exata. O endereco sem lote tira da linha sem lote (nao mexe nos lotes); o so lote fica como antes.
        // Etapa 395 (D (390) 1, B1949; RN-395.01/.02): a '2p' tambem, quando simulada (`doisP` — o bloco de cima ja deixa de fora a nao
        // simulada): a fila comeca com o que ela tira de cada (lote, endereco) (`doisPPar`), a B1935 no ramo sem saldo negativo; a '2p' sem
        // lote nao mexe nos lotes. Antes o material ficava fora e a recusa da padrao vinha depois da origem baixada.
        if (!certo) {
          const tiradoPar = new Map();
          const d2pNeg = doisP.get(mid);
          if (d2pNeg) for (const [k, q] of d2pNeg.doisPPar) tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
          let exata = true;
          for (const p of planos) {
            if (Number(p.item.material_id) !== mid) continue;
            const q = p.pedacos.filter((pd) => pd.comOrigem && pd.quantidade > Q.QTD_FOLGA).reduce((s, pd) => s + pd.quantidade, 0);
            if (p.partesPreferidas.length && !d2pNeg) { exata = false; break; }
            if (q <= Q.QTD_FOLGA) continue;
            const og = origemPorItem.get(p.item.id);
            if (!og || !og.origemId) { exata = false; break; }
            if (!og.loteId) continue;
            const k = `${Number(og.loteId)}|${Number(og.origemId)}`;
            tiradoPar.set(k, Q.qtd((tiradoPar.get(k) || 0) + q));
          }
          // eslint-disable-next-line no-await-in-loop
          if (exata) certo = await automaticoSemEnderecoNaFila(db, mid, autos, tiradoPar, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId);
        }
        if (certo) recusasPendentes.set(certo.pd, `${certo.plano.item.material_nome}: ${padraoRecusa.message}`);
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      if ((await guardaSemLotePorEndereco(db, mid, saiuSimuladoDoLote, parteQueFicaPorItem(), requisicaoId)).size) {
        await negativoComGuardaSemLote(); // eslint-disable-line no-await-in-loop
        continue;
      }
      autoPelaPadrao.add(mid);
    }
  }
  const recusaDoSoLote = await soLoteAteABloqueada(db, planos, origemPorItem, seriesPorItem,
    { autoPelaPadrao, restoAutomatico: (plano, pd) => restoAutomatico(Number(plano.item.material_id), pd), recusasPendentes });
  if (recusaDoSoLote) throw Object.assign(new Error(recusaDoSoLote), { status: 400 });
  if (simular) return null; // Etapa 287 (B1680): a previa para aqui — todas as recusas da entrega ja rodaram, nenhuma baixa

  // Etapa 63 (Fase 5): o registro sai num finally — se um pedaco falhar depois de outro ja baixado, o livro mostra a saida e a troca nao
  // pode ficar sem registro. Etapa 136 (RN-05): o finally cobre as tres passadas — todo item que teve baixa, nao so o da vez.
  try {
    for (const passada of [0, 1, '2p', 2]) { // Etapa 270: '2p' = as outras prateleiras da caixa, antes do automatico
      for (const plano of planos) {
        const { item } = plano;
        for (const pedaco of plano.pedacos) {
          // Etapa 270 (RN-270.10..14, B1645; Fase 2 L2/L3): a sub-passada '2p' — DEPOIS das passadas 0/1 e ANTES de qualquer automatico de
          // todos os itens (senao o claim do automatico de um irmao de id menor esvaziava a prateleira da parte) — tira a parte automatica
          // de cada outra prateleira da caixa (na ordem em que foi separada), ate o que foi separado de la (o orcamento e do ITEM, dividido
          // entre os pedacos) e o que esta livre la agora: uma SAIDA por prateleira, com o endereco (origem estrita) e o `reserva_id` do
          // pedaco. O pedaco fica com o que elas nao cobrem, que a passada 2 baixa pelo automatico de hoje.
          if (passada === '2p') {
            if (pedaco.passada !== 2 || pedaco.comOrigem) continue;
            for (const p of plano.partesPreferidas) {
              if (pedaco.quantidade <= Q.QTD_FOLGA) break;
              if (p.restante <= Q.QTD_FOLGA) continue;
              // eslint-disable-next-line no-await-in-loop
              const livre = await livreDaParteNaEntrega(db, item.material_id, p.localizacao_id, p.lote_id, saiuDaOrigemPorItem(),
                parteQueFicaPorItem(), requisicaoId);
              const t = Q.qtd(Math.min(pedaco.quantidade, p.restante, livre));
              if (t <= Q.QTD_FOLGA) continue;
              // eslint-disable-next-line no-await-in-loop
              await baixar(plano, pedaco, t, p.lote_id, p.localizacao_id);
              p.restante = Q.qtd(p.restante - t);
              p.saiu = Q.qtd(p.saiu + t);
              pedaco.quantidade = Q.qtd(pedaco.quantidade - t);
            }
            continue;
          }
          if (pedaco.passada !== passada) continue;
          if (pedaco.quantidade <= Q.QTD_FOLGA) continue; // Etapa 270: o pedaco que as outras prateleiras cobriram inteiro
          const baixa = pedaco;
          // Etapa 197 (RN-197.01/02/03/08, B1320-B1324): a parte AUTOMATICA de material com controle de lote (sem serie) sai POR LOTE,
          // na ordem FEFO, uma SAIDA por lote — os lotes lidos AQUI, na hora do pedaco (depois das passadas 0/1 e dos pedacos
          // anteriores, sob a trava que a entrega ja segura). Cada fatia leva o `reserva_id` do pedaco (a soma e a mesma). O que os
          // lotes elegiveis nao cobrem sai sem lote, como antes (pode deixar a linha sem lote negativa — C464). Revoga a B204 so aqui.
          if (!baixa.comOrigem && plano.controleLote && !seriesPorItem.has(item.id)) {
            // eslint-disable-next-line no-await-in-loop
            const { fatias, resto } = dividirPorLotes(await lotesParaOAutomatico(db, item.material_id, saiuDaOrigemPorItem(), parteQueFicaPorItem(), { requisicaoId }),
              baixa.quantidade);
            for (const f of fatias) {
              // eslint-disable-next-line no-await-in-loop
              await baixar(plano, baixa, f.quantidade, f.lote_id, f.localizacao_id || null);
            }
            // Etapa 207 (B1400): o resto sem lote passa pela regua da guarda sem lote (cobre -> fatias com endereco; senao como hoje)
            // eslint-disable-next-line no-await-in-loop
            if (resto > Q.QTD_FOLGA) await baixarSemLote(plano, baixa, resto);
            continue;
          }
          // Etapa 207 (B1396/B1397): material sem controle de lote, sem serie — a mesma regua; com serie, como hoje (B1404, C493)
          if (!baixa.comOrigem && !seriesPorItem.has(item.id)) {
            // eslint-disable-next-line no-await-in-loop
            await baixarSemLote(plano, baixa, baixa.quantidade);
            continue;
          }
          // Etapa 252 (C493, RN-252.20/21/22): com serie SEM lote em material sem controle de lote, a parte automatica sai por endereco da
          // serie quando a baixa de sempre levaria guarda que conta (e cada endereco cobre as series dele); senao, como hoje.
          if (!baixa.comOrigem && seriesPorItem.has(item.id) && !seriesPorItem.get(item.id).loteSeries && !plano.controleLote) {
            const idsDaBaixa = plano.seriesRestantes.slice(0, baixa.quantidade);
            // eslint-disable-next-line no-await-in-loop
            const fs = idsDaBaixa.length === Math.round(baixa.quantidade)
              ? await fatiasDaSerieSemLote(db, item.material_id, idsDaBaixa, saiuDaOrigemPorItem(), parteQueFicaPorItem(), requisicaoId) : null;
            if (fs) {
              // as series da baixa, agrupadas por endereco (a `baixar` tira as primeiras N de `seriesRestantes`)
              plano.seriesRestantes.splice(0, idsDaBaixa.length, ...fs.flatMap((f) => f.serie_ids));
              for (const f of fs) {
                // eslint-disable-next-line no-await-in-loop
                await baixar(plano, baixa, f.serie_ids.length, null, f.localizacao_id);
              }
              continue;
            }
          }
          // Etapa 267 (C471, B1633, RN-267.10/12/13): o SO LOTE (passada 1: lote sem endereco), sem serie — com guarda que conta no lote, sai
          // pelas prateleiras livres (o livre por prateleira do automatico), uma SAIDA por prateleira com o endereco. Sem guarda, ou sem
          // prateleira usavel que cubra: como hoje (o motor escolhe a linha).
          if (baixa.comOrigem && baixa.passada === 1 && !seriesPorItem.has(item.id)) {
            // eslint-disable-next-line no-await-in-loop
            const fs = await fatiasDoSoLote(db, item.material_id, origemPorItem.get(item.id).loteId, baixa.quantidade,
              saiuDaOrigemPorItem(), parteQueFicaPorItem(), requisicaoId);
            if (fs) {
              for (const f of fs) {
                // eslint-disable-next-line no-await-in-loop
                await baixar(plano, baixa, f.quantidade, null, f.localizacao_id);
              }
              continue;
            }
          }
          // eslint-disable-next-line no-await-in-loop
          await baixar(plano, baixa, baixa.quantidade, null);
        }
      }
    }
  } finally {
    for (const plano of planos) {
      const { item, movimentosDoItem } = plano;
      if (!movimentosDoItem.length) continue;
      // Etapa 63 (RN-01/02): o registro da substituicao, DEPOIS das baixas (um por item por
      // entrega, com os ids das movimentacoes). O lote que saiu vem do LIVRO (no automatico o motor
      // escolhe). Sem transacao: se um pedaco seguinte falhar, este fica baixado E registrado.
      if (substituicoes.has(item.id)) {
        const s = substituicoes.get(item.id);
        // eslint-disable-next-line no-await-in-loop
        const lotes = await dbAll(db, `SELECT DISTINCT lote_id FROM movimentacoes_almoxarifado
          WHERE id IN (${movimentosDoItem.map(() => '?').join(',')})`, movimentosDoItem);
        const loteSaida = s.saiuLote || (lotes.length === 1 ? lotes[0].lote_id : null);
        // Etapa 252 (RN-252.01, C495): a troca pelo automatico grava o endereco quando TODAS as baixas do item debitaram linhas de um
        // endereco so (nao nulo). Antes gravava nulo sempre e o detalhe dizia "saiu de automatico" mesmo com a peca saindo toda de B.
        const ends = [...plano.enderecosSaida];
        // Fase 2 (item 4): so a troca AUTOMATICA — a escolhida a mao so pelo lote (sem endereco) continua sem endereco (RN-252.03).
        const saiuOrigem = s.saiuOrigem || (s.automatica && ends.length === 1 && Number.isInteger(ends[0]) ? ends[0] : null);
        // eslint-disable-next-line no-await-in-loop
        await dbRun(db, `INSERT INTO substituicoes_origem_requisicao
          (requisicao_id, item_id, material_id, quantidade, localizacao_planejada_id, lote_planejado_id,
           localizacao_saida_id, lote_saida_id, automatica, movimentacao_ids, motivo, usuario_id, usuario_nome)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [requisicaoId, item.id, item.material_id, s.quantidade, s.planOrigem, s.planLote,
          saiuOrigem, loteSaida, s.automatica ? 1 : 0, JSON.stringify(movimentosDoItem), s.motivo,
          user.id, nomeDoUsuario(user)]);
      }
      // Etapa 59 (RN-04): entregue todo o separado, a origem planejada nao vale mais. Etapa 136: no finally, para todo item que teve
      // baixa (a passada de outro item pode falhar depois deste ter saido inteiro).
      // Etapa 196 (RN-196.07, Fase 2 itens 1 e 3): a parte cai pelo que SAIU dela (soma dos pedacos com origem que geraram
      // movimento — nao `qtdComOrigem`, que com falha no meio derrubaria a parte mais do que saiu); a entrega de outro par so a
      // limita a caixa que sobra (consumiu primeiro a parte sem origem). Relativo, no banco (o SET le a linha ja com o entregue
      // desta entrega). Parte ou caixa zerada: origem, lote e parte zeram juntos.
      // Etapa 270 (RN-270.14): o que saiu de cada outra prateleira desconta dela — regrava o limitado de antes da entrega menos o que saiu
      // (a leitura depois limita pela caixa nova, B1644). Zerada, a linha sai. No finally: falhou um pedaco depois, o que saiu conta.
      // Etapa 270 (Fase 5, achado 1): o "Sai de" escolhido que e exatamente uma outra prateleira da caixa (endereco + lote) consome a parte
      // dela pelo que saiu de la — senao a parte ficava apontando para a prateleira que a entrega acabou de esvaziar.
      const entradaDoItem = itensAtendidos?.find((ia) => Number(ia.item_id) === Number(item.id));
      const escolhida = entradaDoItem && !semEscolhaNaEntrega(entradaDoItem) ? origemPorItem.get(item.id) : null;
      if (escolhida && escolhida.origemId && plano.baixadoComOrigem > Q.QTD_FOLGA && partesAntesEntrega.has(Number(item.id))) {
        const ef = partesEfetivas(retratoEntrega.get(Number(item.id)) || item, partesAntesEntrega.get(Number(item.id)));
        const alvo = ef.find((p) => Number(p.localizacao_id) === Number(escolhida.origemId)
          && (p.lote_id != null ? Number(p.lote_id) : null) === (escolhida.loteId != null ? Number(escolhida.loteId) : null));
        if (alvo) {
          const resta = Q.qtd(Math.max(0, alvo.quantidade - plano.baixadoComOrigem));
          // eslint-disable-next-line no-await-in-loop
          await (resta <= Q.QTD_FOLGA
            ? dbRun(db, 'DELETE FROM partes_separacao_almoxarifado WHERE id = ?', [alvo.id])
            : dbRun(db, `UPDATE partes_separacao_almoxarifado SET quantidade = ?, updated_at = datetime('now') WHERE id = ?`, [resta, alvo.id]));
        }
      }
      for (const p of plano.partesPreferidas) {
        if (p.saiu <= Q.QTD_FOLGA) continue;
        // eslint-disable-next-line no-await-in-loop
        await (p.restante <= Q.QTD_FOLGA
          ? dbRun(db, 'DELETE FROM partes_separacao_almoxarifado WHERE id = ?', [p.id])
          : dbRun(db, `UPDATE partes_separacao_almoxarifado SET quantidade = ?, updated_at = datetime('now') WHERE id = ?`, [p.restante, p.id]));
      }
      if (item.origem_separacao_id) {
        const og = origemGuardada.get(item.id);
        const saiuDaOrigem = og && og.saiDaOrigem ? plano.baixadoComOrigem : 0;
        const caixaAntes = og ? og.caixaAntes : Math.max(0, getSeparado(item) - getEntregue(item));
        const caixaSql = 'MAX(COALESCE(quantidade_separada, 0) - COALESCE(quantidade_entregue, quantidade_atendida, 0), 0)';
        // eslint-disable-next-line no-await-in-loop
        await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET quantidade_origem_separacao =
            ${Q.qtdSql(`MAX(0, MIN(COALESCE(quantidade_origem_separacao, ?) - ?, ${caixaSql}))`)}
          WHERE id = ? AND origem_separacao_id IS NOT NULL`, [caixaAntes, saiuDaOrigem, item.id]);
        // eslint-disable-next-line no-await-in-loop
        await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET origem_separacao_id = NULL, lote_separacao_id = NULL,
            quantidade_origem_separacao = NULL
          WHERE id = ? AND (quantidade_origem_separacao <= ${Q.QTD_FOLGA} OR ${caixaSql} <= ${Q.QTD_FOLGA})`, [item.id]);
      }
      // Etapa 270 (B1644; Fase 2 L1): depois da origem, as outras partes regravadas pelo limitado na caixa nova (nao ressuscitam)
      // eslint-disable-next-line no-await-in-loop
      if (partesAntesEntrega.has(Number(item.id))) await regravarPartesLimitadas(db, item.id);
    }
  }
  for (const plano of planos) entregas.push({ item_id: plano.item.id, quantidade: plano.qtyEntregar });

  if (entregas.length === 0) {
    const err = new Error('Informe ao menos uma quantidade maior que zero para entregar');
    err.status = 400;
    throw err;
  }

  const itensAtualizados = await carregarItensRequisicao(db, requisicaoId);
  const completo = todosItensCompletos(itensAtualizados);
  const novoStatus = completo ? 'ENTREGUE' : 'PARCIALMENTE_ATENDIDA';

  // Etapa 93 (T4, B446): o UPDATE final confere o status lido. Antes era `WHERE id=?`: quem mudasse o status
  // no meio da entrega (fora da trava por requisicao) era atropelado — a excluida voltava a ENTREGUE, a
  // encerrada a PARCIALMENTE_ATENDIDA. Perdeu -> rele: ativa e a transicao valendo (ex. liberada no meio:
  // PRONTA -> ENTREGUE) -> UMA nova tentativa; senao nao grava status, W4, e responde 200 com o status real.
  // 200 e nao 409: as baixas ja sairam do estoque; um 409 faria a tela dizer "erro" e o almoxarife entregar
  // de novo — e a entrega repetida baixa de novo.
  let statusLido = reqRow.status;
  let gravou = false;
  for (let tentativa = 0; tentativa < 2 && !gravou; tentativa++) {
    // eslint-disable-next-line no-await-in-loop
    const upd = completo
      ? await dbRun(db,
        `UPDATE requisicoes_almoxarifado SET status=?, data_entrega=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL WHERE id=? AND status=?`,
        [novoStatus, requisicaoId, statusLido])
      : await dbRun(db,
        `UPDATE requisicoes_almoxarifado SET status=?, updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL WHERE id=? AND status=?`,
        [novoStatus, requisicaoId, statusLido]);
    if (upd.changes > 0) { gravou = true; break; }
    // eslint-disable-next-line no-await-in-loop
    const relido = await dbGet(db, 'SELECT status, COALESCE(ativo, 1) AS ativo FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
    if (!relido) break;
    statusLido = relido.status;
    if (Number(relido.ativo) !== 1 || !validarTransicao(relido.status, novoStatus).ok) break;
  }
  if (!gravou) {
    console.warn(`[almoxarifado-entrega] Requisicao ${requisicaoId}: status mudou para ${statusLido} durante a entrega; baixas feitas, status nao regravado (seria ${novoStatus})`);
    return { success: true, status: statusLido, parcial: !completo, entregas };
  }

  return { success: true, status: novoStatus, parcial: !completo, entregas };
}

/**
 * `alertService` é aceito e ignorado (Etapa 3, Task 3) — mesmo motivo de entregarRequisicao:
 * stockService.registrarMovimentacao já dispara a checagem de alerta internamente.
 */
/**
 * Etapa 259 (D (257) 2, RN-259.01..05, B1607/B1608) — as fatias da exclusao de UMA saida da entrega, pelas linhas que ela baixou.
 * Antes a exclusao creditava a saida inteira numa ENTRADA so (a origem do livro, se aceita, ou a padrao): padrao A 3, B 5, entrega de 6
 * (A 0, B 2), excluir -> A 6, B 2. Desde a 257 a saida grava as linhas baixadas (`ajuste_linhas_drenadas_almoxarifado`); aqui cada linha
 * recebe de volta o que saiu dela (na ordem do claim, ate o liquido — a devolucao parcial tira das ultimas, B1608). Linha que nao existe
 * mais, de outro material ou lote, sem endereco, ou cujo endereco nao aceita mais o material (inativo, bloqueado, tipo) -> a parte dela vai
 * para o destino de hoje (`destinoDeHoje`: a origem do livro se aceita, senao a padrao — B1607; a ENTRADA confere endereco, o estorno pelo
 * livro nao, por isso nao e a B1604). Sem registro (saida anterior a 257, ou o registro falhou): uma fatia, como antes. Fatias com o mesmo
 * endereco final viram uma (o destino explicito vence o `undefined` da padrao). Com serie: cada fatia leva as suas — primeiro as de
 * endereco gravado igual ao da fatia, depois as demais na ordem; quantidade nao inteira -> uma fatia so, como antes. So le (o credito e a
 * ENTRADA do chamador); roda dentro das duas travas da exclusao.
 */
async function fatiasDaSaidaPorLinha(db, material, saida, liquido, destinoDeHoje, series) {
  const comoAntes = [{ quantidade: liquido, destino: destinoDeHoje, series }];
  const baixadas = await dbAll(db, `SELECT d.saldo_id, SUM(d.quantidade) AS q, MIN(d.id) AS ordem,
      s.id AS linha, s.material_id, s.lote_id, s.localizacao_id
    FROM ajuste_linhas_drenadas_almoxarifado d LEFT JOIN estoque_saldo_almoxarifado s ON s.id = d.saldo_id
    WHERE d.movimentacao_id = ? GROUP BY d.saldo_id ORDER BY ordem`, [saida.id]);
  if (!baixadas.length) return comoAntes;
  const chave = (destino) => Number(stockService.resolveLocalizacaoEntrada(material, destino)) || 0;
  const porChave = new Map();
  const somar = (destino, q) => {
    const k = chave(destino);
    const f = porChave.get(k);
    if (f) {
      f.quantidade = Q.qtd(f.quantidade + q);
      if (destino && !f.destino) f.destino = destino;
    } else porChave.set(k, { quantidade: Q.qtd(q), destino });
  };
  const linhas = [];
  for (const b of baixadas) {
    let destino = destinoDeHoje;
    let aceita = null;
    if (b.linha != null && Number(b.material_id) === Number(material.id) && (b.lote_id || null) === (saida.lote_id || null)
      && b.localizacao_id != null) {
      // eslint-disable-next-line no-await-in-loop
      const loc = await dbGet(db, 'SELECT * FROM localizacoes_almoxarifado WHERE id = ?', [b.localizacao_id]);
      // a linha da padrao vai como `undefined` (o motor resolve a padrao): o livro da ENTRADA fica como antes (destino nulo)
      if (loc && Number(loc.ativo) === 1 && !stockService.motivoRecusaEndereco(loc, material, 'destino')) {
        aceita = Number(b.localizacao_id);
        destino = aceita === Number(material.localizacao_padrao_id) ? undefined : aceita;
      }
    }
    linhas.push({ q: Number(b.q) || 0, destino, aceita, dado: 0, locDaLinha: b.localizacao_id != null ? Number(b.localizacao_id) : null });
  }
  let resto = Q.qtd(liquido);
  // Fase 2 (achado 2): com serie, a serie diz de que prateleira a peca veio — cada linha recebe primeiro as series ENTREGUE desta saida
  // com o endereco gravado igual ao dela (ate o que saiu dela); so o que sobra segue a ordem do claim (B1608). Sem isto, devolvida uma
  // serie de A, a ordem do claim dava a A a serie que veio de B.
  let locDe = null;
  if (series) {
    const ender = await dbAll(db, `SELECT numero, localizacao_id FROM series_almoxarifado
      WHERE material_id = ? AND numero IN (${series.map(() => '?').join(',')})`, [material.id, ...series]);
    locDe = new Map(ender.map((x) => [x.numero, Number(x.localizacao_id) || 0]));
    const porLoc = new Map();
    for (const n of series) porLoc.set(locDe.get(n) || 0, (porLoc.get(locDe.get(n) || 0) || 0) + 1);
    for (const l of linhas) {
      // Fase 5 (achado 2): a linha que nao aceita mais tambem fica com as series que estavam nela — a parte dela vai para o destino de
      // hoje (B1607), e a serie de B bloqueada nao cai, pela ordem do claim, numa prateleira que aceita (A) de onde ela nao saiu.
      const k = l.aceita != null ? l.aceita : l.locDaLinha;
      if (k == null) continue;
      const n = Math.min(Math.floor(l.q + Q.QTD_FOLGA), porLoc.get(k) || 0, Math.floor(resto + Q.QTD_FOLGA));
      if (n <= 0) continue;
      l.dado += n; porLoc.set(k, porLoc.get(k) - n); resto = Q.qtd(resto - n);
    }
  }
  for (const l of linhas) {
    const q = Q.qtd(Math.min(l.q - l.dado, resto));
    if (!(q > Q.QTD_FOLGA)) continue;
    l.dado = Q.qtd(l.dado + q);
    resto = Q.qtd(resto - q);
  }
  for (const l of linhas) if (l.dado > Q.QTD_FOLGA) somar(l.destino, l.dado);
  if (resto > Q.QTD_FOLGA) somar(destinoDeHoje, resto);
  const fatias = [...porChave.entries()].map(([k, f]) => ({ ...f, k }));
  if (!series) return fatias.map(({ quantidade, destino }) => ({ quantidade, destino }));
  if (fatias.some((f) => Math.abs(f.quantidade - Math.round(f.quantidade)) > Q.QTD_FOLGA)) return comoAntes;
  const livres = [...series].sort();
  for (const f of fatias) f.series = [];
  for (const f of fatias) {
    for (const n of [...livres]) {
      if (f.series.length >= Math.round(f.quantidade)) break;
      if (locDe.get(n) === f.k) { f.series.push(n); livres.splice(livres.indexOf(n), 1); }
    }
  }
  for (const f of fatias) {
    while (f.series.length < Math.round(f.quantidade) && livres.length) f.series.push(livres.shift());
  }
  if (livres.length || fatias.some((f) => f.series.length !== Math.round(f.quantidade))) return comoAntes;
  return fatias.map(({ quantidade, destino, series: s }) => ({ quantidade, destino, series: s }));
}

// Etapa 120 (Fase 5, revisor 2; B781): tambem sob a trava por MATERIAL dos itens (`comTravaDaRequisicao`), na ordem da
// separacao e da entrega (requisicao -> material). Ate a 120 a exclusao validava as series da entrega (a guarda da 116, a da
// C251) FORA da trava do material e so a ENTRADA do estorno entrava nela (pelo motor): uma Entrada que reativava as series e o
// desligar da serie no meio faziam o motor creditar sem serie — 200, fisico 4 com 2 series (8/200 numa corrida real); so o
// desligar no meio (anterior, desde a 116) creditava com as series Entregue (7/100). Aqui dentro a Entrada e o desligar
// esperam. Dentro da secao so a validacao, as ENTRADAs (o motor passa direto: a secao segura o material), o UPDATE e a
// liberacao das reservas (o motor, idem; nenhum recalculo que peca a trava de novo — ela nao e reentrante).
function excluirRequisicao(db, requisicaoId, user, justificativa, alertService) {
  return travaPorRequisicao.serializarNaRequisicao(requisicaoId,
    () => comTravaDaRequisicao(db, requisicaoId, () => excluirSemTrava(db, requisicaoId, user, justificativa, alertService)));
}

async function excluirSemTrava(db, requisicaoId, user, justificativa, alertService) { // eslint-disable-line no-unused-vars
  const reqRow = await dbGet(db,
    'SELECT * FROM requisicoes_almoxarifado WHERE id = ? AND COALESCE(ativo, 1) = 1',
    [requisicaoId]);
  if (!reqRow) {
    const err = new Error('Requisição não encontrada');
    err.status = 404;
    throw err;
  }

  const itens = await carregarItensRequisicao(db, requisicaoId);
  const estornos = [];
  // Calculado antes do loop (achado do fix round): o motor grava `justificativa` no livro/
  // auditoria do estorno — sem isto o ENTRADA de estorno saía sem justificativa (ENTRADA não
  // exige vínculo em movementRules.js, então passava despercebido, mas a rastreabilidade da
  // exclusão ficava incompleta).
  const motivo = justificativa?.trim() || 'Excluída pelo administrador';

  // Etapa 58 (Fase 2, crítico 3 + Fase 5): o estorno devolve POR SAÍDA — mesmo lote, e para a origem
  // dela se ela ainda aceita receber este material (ativa, não bloqueada, tipo permitido); senão a
  // padrão. Agrupado por MATERIAL (dois itens do mesmo material dividem as saídas do livro). Se o
  // livro não soma o entregue (dado antigo, saída estornada à parte), cai no estorno de antes.
  // TODAS as partes são validadas antes da primeira ENTRADA (Fase 5): uma recusa no meio deixava
  // parte creditada com a requisição ativa, e a nova tentativa creditava de novo.
  const partes = [];
  const materiais = [...new Set(itens.filter((i) => getEntregue(i) > 0).map((i) => i.material_id))];
  for (const materialId of materiais) {
    const doMaterial = itens.filter((i) => i.material_id === materialId && getEntregue(i) > 0);
    const totalEntregue = doMaterial.reduce((s, i) => s + getEntregue(i), 0);
    // eslint-disable-next-line no-await-in-loop
    const material = await dbGet(db, 'SELECT id, localizacao_padrao_id, tipo_material, controle_serie FROM materiais_almoxarifado WHERE id = ?', [materialId]);
    // Etapa 61 (Fase 5): POR SAÍDA e LÍQUIDO das devoluções. Por grupo (origem, lote) e sem descontar
    // as devoluções, excluir depois de devolver tudo creditava o físico DE NOVO (a devolução já
    // tinha devolvido; e as séries reativadas perdem o vínculo com a saída, então o caso caía no
    // ramo "legado" e entrava sem série); e uma saída legada misturada com uma nova no mesmo grupo
    // travava a exclusão para sempre. Cada saída: o que falta devolver dela; material com série,
    // as séries dela ainda ENTREGUE (legada: nenhuma — o de antes; número diferente: recusa).
    // Etapa 117 (C236, RN-04): só a devolução viva desconta — a que teve a entrada estornada pelo livro já tirou o material
    // de novo, e descontá-la deixava o físico a menos depois da exclusão (entrega 2, devolução 2, estorno da entrada, excluir:
    // 3 em vez de 5).
    // eslint-disable-next-line no-await-in-loop
    // Etapa 174 (C1): `m.os_id` — a ENTRADA do estorno leva a OS DA SAIDA, nao a da requisicao (saida de antes da 174: null).
    const saidas = await dbAll(db, `SELECT m.id, m.localizacao_origem_id as origem, m.lote_id, m.quantidade as q, m.os_id,
        COALESCE((SELECT SUM(d.quantidade) FROM devolucoes_material_almoxarifado d WHERE d.movimentacao_saida_id = m.id
          AND ${DEVOLUCAO_VIVA_SQL}), 0) as devolvida
      FROM movimentacoes_almoxarifado m
      WHERE m.requisicao_id = ? AND m.material_id = ? AND m.tipo = 'SAIDA' AND COALESCE(m.cancelado, 0) = 0
      ORDER BY m.id`, [requisicaoId, materialId]);
    const somaLivro = saidas.reduce((s, g) => s + (Number(g.q) || 0), 0);
    const nome = doMaterial[0].material_nome;
    if (saidas.length && Math.abs(somaLivro - totalEntregue) < 1e-9) {
      for (const g of saidas) {
        const liquido = (Number(g.q) || 0) - (Number(g.devolvida) || 0);
        if (liquido <= 1e-9) continue;
        let destino = g.origem || undefined;
        if (destino) {
          // eslint-disable-next-line no-await-in-loop
          const loc = await dbGet(db, 'SELECT * FROM localizacoes_almoxarifado WHERE id = ?', [destino]);
          if (!loc || Number(loc.ativo) !== 1 || stockService.motivoRecusaEndereco(loc, material, 'destino')) destino = undefined;
        }
        let series;
        // Etapa 120 (C251, B780; achado da Fase 2): sem serie vinculada a esta Saida nao quer dizer "dado legado" — as series
        // dela podem ter voltado TODAS por uma Entrada (a reativacao apaga o vinculo). A exclusao creditava a quantidade sem
        // serie: fisico 4 com 2 series presentes, com a serie ligada e com ela desligada (medido). A reativacao grava a saida
        // de onde a serie saiu (B779); voltou alguma -> recusa, validado antes da primeira ENTRADA (tudo ou nada, Etapa 58).
        const recusaSeVoltaram = async () => {
          const voltou = await dbGet(db, 'SELECT 1 AS v FROM series_entrada_anterior_almoxarifado WHERE saida_anterior_id = ? LIMIT 1',
            [g.id]);
          if (!voltou) return;
          const err = new Error(`${nome}: as séries desta entrega já voltaram ao estoque por uma Entrada — excluir a requisição `
            + 'devolveria o saldo de novo. Encerre a requisição em vez de excluir.');
          err.status = 400;
          throw err;
        };
        if (Number(material.controle_serie)) {
          // eslint-disable-next-line no-await-in-loop
          const sr = await dbAll(db, `SELECT numero FROM series_almoxarifado
            WHERE status = 'ENTREGUE' AND movimentacao_saida_id = ?`, [g.id]);
          if (sr.length && Math.abs(sr.length - liquido) > 1e-9) {
            const err = new Error(`${nome}: as series desta entrega nao batem com o que falta devolver — use a devolucao`);
            err.status = 400;
            throw err;
          }
          if (sr.length) series = sr.map((s) => s.numero);
          // eslint-disable-next-line no-await-in-loop
          else await recusaSeVoltaram();
        } else {
          // Etapa 116 (C232, Fase 5 revisor 1): a mesma regra do estorno pelo livro — a entrega que baixou series de um
          // material com a serie DESLIGADA depois nao e desfeita: a ENTRADA sem serie devolvia o fisico e as series ficavam
          // Entregue, e aqui pior que no livro (a requisicao some e nao ha "estorne de novo"). Validado antes da primeira
          // ENTRADA (Fase 5 da 58: tudo ou nada). Religar destrava (as series voltam pelo ramo acima).
          // eslint-disable-next-line no-await-in-loop
          const fora = await dbGet(db, `SELECT COUNT(*) AS n FROM series_almoxarifado
            WHERE status IN ('ENTREGUE', 'SUCATEADA') AND movimentacao_saida_id = ?`, [g.id]);
          if (Number(fora && fora.n) > 0) {
            const err = new Error(`${nome}: esta entrega baixou ${fora.n} série(s) e o controle por número de série do material `
              + 'foi desligado depois — excluir a requisição devolveria o saldo sem devolver as séries. Religue o controle por '
              + 'número de série no cadastro do material e exclua de novo.');
            err.status = 400;
            throw err;
          }
          // eslint-disable-next-line no-await-in-loop
          await recusaSeVoltaram();
        }
        // eslint-disable-next-line no-await-in-loop
        const fatias = await fatiasDaSaidaPorLinha(db, material, g, liquido, destino, series);
        for (const f of fatias) {
          partes.push({ material, nome, quantidade: f.quantidade, destino: f.destino, lote_id: g.lote_id || undefined, series: f.series,
            os_id: g.os_id || undefined });
        }
      }
    } else {
      // Livro que não soma o entregue (dado antigo): o estorno de antes — líquido do que já foi
      // devolvido citando as saídas desta requisição.
      // eslint-disable-next-line no-await-in-loop
      const dev = await dbGet(db, `SELECT COALESCE(SUM(d.quantidade), 0) as q FROM devolucoes_material_almoxarifado d
        JOIN movimentacoes_almoxarifado m ON m.id = d.movimentacao_saida_id
        WHERE m.requisicao_id = ? AND m.material_id = ? AND ${DEVOLUCAO_VIVA_SQL}`, [requisicaoId, materialId]);
      const liquido = totalEntregue - (Number(dev.q) || 0);
      if (liquido > 1e-9) partes.push({ material, nome, quantidade: liquido, destino: undefined, lote_id: undefined });
    }
  }
  // Etapa 259 (Fase 2, achado 1; B1609): a exclusao nao tem transacao — uma falha inesperada numa ENTRADA depois de outra deixava a ja
  // gravada creditada com a requisicao ativa, e excluir de novo creditava TUDO de novo (entrega de 6 de A e B, a 2a ENTRADA falha, excluir
  // de novo: fisico 11 em vez de 8). Antes desta etapa uma entrega simples era uma ENTRADA so; com uma por prateleira o caso ficou comum.
  // Aqui a nova tentativa pula, por material e na ordem fixa das partes (saidas por id, linhas na ordem do claim), o que as ENTRADAs vivas
  // desta exclusao ja creditaram. Material com serie fica de fora: as series que ja voltaram nao estao mais Entregue e a validacao acima
  // ja recusa (nao credita de novo).
  // Etapa 271 (C553): a mesma chave que a devolucao usa para contar o que a exclusao interrompida ja devolveu (`exclusaoInterrompidaSql`).
  const motivoDaExclusao = `${MOTIVO_DA_EXCLUSAO}${reqRow.numero}`;
  const jaEntrou = await dbAll(db, `SELECT material_id, SUM(quantidade) AS q FROM movimentacoes_almoxarifado
    WHERE requisicao_id = ? AND tipo = 'ENTRADA' AND motivo = ? AND COALESCE(cancelado, 0) = 0 GROUP BY material_id`,
  [requisicaoId, motivoDaExclusao]);
  for (const j of jaEntrou) {
    let pular = Q.qtd(Number(j.q) || 0);
    for (const parte of partes) {
      if (!(pular > Q.QTD_FOLGA)) break;
      if (Number(parte.material.id) !== Number(j.material_id) || parte.series) continue;
      const p = Q.qtd(Math.min(parte.quantidade, pular));
      parte.quantidade = Q.qtd(parte.quantidade - p);
      pular = Q.qtd(pular - p);
    }
  }
  for (let i = partes.length - 1; i >= 0; i--) if (!(partes[i].quantidade > Q.QTD_FOLGA)) partes.splice(i, 1);
  for (const parte of partes) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.validarLocalizacaoParaMovimento(db,
        stockService.resolveLocalizacaoEntrada(parte.material, parte.destino), parte.material, 'destino');
    } catch (e) {
      const err = new Error(`${parte.nome}: ${e.message}`);
      err.status = e.status || 400;
      throw err;
    }
  }
  for (const parte of partes) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.registrarMovimentacao(db, user, {
        material_id: parte.material.id,
        tipo: 'ENTRADA',
        quantidade: parte.quantidade,
        localizacao_destino_id: parte.destino,
        lote_id: parte.lote_id,
        ...(parte.series ? { series: parte.series } : {}),
        motivo: motivoDaExclusao,
        referencia: reqRow.os_referencia || reqRow.numero,
        justificativa: justificativa || motivo,
        requisicao_id: requisicaoId,
        // Etapa 174 (RN-174.02, C1): a OS da saida estornada (ramo legado: nenhuma — undefined).
        os_id: parte.os_id,
        projeto_id: reqRow.projeto_id || undefined,
        cliente_id: reqRow.cliente_id || undefined,
        centro_custo_id: reqRow.centro_custo_id || undefined,
      }, parte.series ? { exigeSerie: true } : {});
    } catch (e) {
      const err = new Error(`${parte.nome}: ${e.message}`);
      err.status = e.status;
      throw err;
    }
  }
  for (const item of itens) {
    if (getEntregue(item) > 0) estornos.push({ material_id: item.material_id, quantidade: getEntregue(item) });
  }

  // Etapa 93 (T5, B447; mudado na Fase 5 — a regra estava errada): o UPDATE final confere SO `ativo`. Antes
  // conferia tambem o status lido no inicio, e a exclusao nao tem regra de status (spec 04): num processo so o
  // /aprovar-valor, o /aprovar e o cancelamento mudavam o status FORA da trava por requisicao (os cancelamentos entraram
  // nela na Etapa 101, B527; o /aprovar-valor e o /aprovar seguem fora), na janela do estorno
  // — a exclusao estornava, perdia o UPDATE, respondia 409 com o modal aberto, e o segundo clique estornava DE NOVO
  // (q=6 para 4 reais, sonda e93rv1-a). Agora so perde quem foi EXCLUIDO por fora (outro processo, escrita direta;
  // dentro do processo a trava serializa as exclusoes): com estorno feito -> E1 + 409 E409, sem nova tentativa
  // (refazer estornaria de novo; E1 aponta a A44 (c)); sem estorno -> o 404 de sempre. A nova tentativa e a E409N
  // da Fase 2 sairam: sem perda por status nao ha o que tentar de novo. O status para a trilha e relido logo antes
  // do UPDATE (residual declarado: um escritor exatamente entre esta leitura e o UPDATE fica fora da trilha da
  // exclusao — a trilha dele registra o proprio gesto).
  const atual = await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  const statusLido = atual ? atual.status : reqRow.status;
  const upd = await dbRun(db,
    `UPDATE requisicoes_almoxarifado
     SET ativo=0, status='CANCELADO', rejeicao_motivo=?, updated_at=CURRENT_TIMESTAMP, ultimo_lembrete_enviado=NULL
     WHERE id=? AND COALESCE(ativo, 1) = 1`,
    [motivo, requisicaoId]);
  if (upd.changes === 0) {
    if (partes.length > 0) {
      console.error(`[almoxarifado-exclusao] Requisicao ${requisicaoId}: UPDATE final perdeu (ja excluida) depois do estorno de ${partes.length} parte(s) — conferir a consulta A44 (c)`);
      const err = new Error('A requisição mudou enquanto era excluída; o estorno pode já ter sido feito — confira o estoque e o histórico antes de excluir de novo.');
      err.status = 409;
      throw err;
    }
    const err = new Error('Requisição não encontrada');
    err.status = 404;
    throw err;
  }

  // Etapa 203 (C467, B1358/B1359/B1360): a origem planejada da caixa (endereco, lote e parte) zera nos itens da excluida. Nenhuma
  // conta le a origem de excluida (todas filtram `caixaVivaSql`), mas o dado morto enganava quem lesse a tabela. So DEPOIS do UPDATE
  // que venceu e dentro das travas: antes do estorno, uma ENTRADA recusada deixaria a requisicao viva sem o plano da caixa. A caixa e
  // o historico das rodadas (`itens_json`) ficam. Best-effort, como a liberacao abaixo: a exclusao ja aconteceu e o estorno tambem —
  // falhar aqui nao lanca nem tenta de novo (B447/B452: refazer estornaria de novo).
  await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET origem_separacao_id = NULL, lote_separacao_id = NULL,
      quantidade_origem_separacao = NULL
    WHERE requisicao_id = ? AND (origem_separacao_id IS NOT NULL OR lote_separacao_id IS NOT NULL
      OR quantidade_origem_separacao IS NOT NULL)`, [requisicaoId])
    .catch((e) => {
      console.warn(`[almoxarifado-exclusao] Falha ao limpar a origem separada dos itens da requisição ${requisicaoId}: ${e.message}`);
    });
  // Etapa 270 (RN-270.06): as outras prateleiras da caixa saem junto (a mesma regra e o mesmo best-effort da origem acima).
  await dbRun(db, 'DELETE FROM partes_separacao_almoxarifado WHERE requisicao_id = ?', [requisicaoId])
    .catch((e) => {
      console.warn(`[almoxarifado-exclusao] Falha ao limpar as outras prateleiras da caixa da requisição ${requisicaoId}: ${e.message}`);
    });

  // Task 6 — a exclusão deixava o hold preso. O /cancelar solta as reservas desde a Etapa 4;
  // o DELETE não soltava, e as duas rotas terminam no mesmo status CANCELADO. Como a expiração
  // é opt-in por config, na configuração padrão o saldo ficava reservado para uma requisição
  // morta PARA SEMPRE — a mesma armadilha de saldo inutilizável que a etapa fecha.
  //
  // Best-effort, como no /cancelar: falha ao liberar não desfaz a exclusão, que é a ação que o
  // usuário pediu (e cujo estorno de estoque já aconteceu acima).
  const liberacao = await reservationService
    .liberarReservasDaRequisicao(db, user, requisicaoId, motivo)
    .catch((e) => {
      console.warn(`[almoxarifado-reservas] Falha ao liberar reservas da requisição ${requisicaoId} na exclusão: ${e.message}`);
      return { liberadas: [], erros: [{ erro: e.message }] };
    });

  const resultado = { success: true, estornos, reservas_liberadas: liberacao.liberadas };
  // Etapa 93 (Fase 2, I2): o que a exclusao leu DENTRO da trava, para a rota auditar (`dados_anteriores`). A rota
  // lia antes de chamar o servico — com a fila, o status gravado podia ser o de antes do gesto que estava na
  // frente. Nao enumeravel: o JSON das duas rotas (`res.json(result)`) nao muda de forma.
  Object.defineProperty(resultado, 'anterior', {
    // (Fase 5: o status relido logo antes do UPDATE final, nao o do inicio — o estorno leva tempo.)
    value: { id: reqRow.id, numero: reqRow.numero, status: statusLido }, enumerable: false,
  });
  return resultado;
}

// ── Etapa 98 (T1): devolver da caixa a prateleira (B502, B503, B505, B506, B511) ─────────────────────────────────────
// O material separado e ainda nao entregue (a "caixa") so saia pela entrega: quebrou ou se perdeu na caixa, o
// almoxarife nao tinha gesto e so o administrador soltava, excluindo a requisicao (B497, C189). A devolucao DIMINUI o
// separado sem mover estoque — a separacao nunca moveu (Fase 0, s1 F): e o livro da requisicao que muda. Descartados:
// devolver como movimentacao (creditaria o que nunca foi debitado) e "separar negativo" pela rota da separacao (que
// acumula, reivindica o status e grava a rodada que a barreira da 28 le).

/** Etapa 98: as recusas do gesto (literais congeladas no plano). */
function erroDevolucao(status, msg) {
  const err = new Error(msg);
  err.status = status;
  return err;
}

/**
 * Etapa 98 (T1): `PUT /requisicoes/:id/devolver-separado`. Sob as mesmas duas travas da separacao e da entrega (ordem
 * requisicao -> material): um liberar para retirada ou uma entrega da mesma requisicao terminam antes (RN-10 a), e a
 * porta avulsa ou a separacao de outra requisicao do mesmo material leem a caixa ja diminuida (RN-10 b, c).
 */
function devolverSeparado(db, requisicaoId, dados, user) {
  return travaPorRequisicao.serializarNaRequisicao(requisicaoId,
    () => comTravaDaRequisicao(db, requisicaoId, () => devolverSemTrava(db, requisicaoId, dados, user)));
}

const MSG_D409 = 'A caixa desta requisição mudou enquanto a devolução era registrada; recarregue e confira antes de devolver de novo.';

async function devolverSemTrava(db, requisicaoId, dados, user) {
  const { motivo, itens: entradas } = dados || {};
  // (1) D-1: devolver e ato com dono (a trilha exige usuario_id).
  if (!user?.id) throw erroDevolucao(400, 'Devolução à prateleira exige usuário identificado');
  // (2) D0 / D1.
  const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!reqRow || Number(reqRow.ativo ?? 1) === 0) throw erroDevolucao(404, 'Requisição não encontrada');
  if (!STATUS_COM_CAIXA.includes(reqRow.status)) {
    throw erroDevolucao(400, `Só é possível devolver à prateleira o que está separado numa requisição em andamento (situação: ${rotuloDoStatus(reqRow.status)})`);
  }
  // (3) TODAS as recusas antes da primeira escrita — tudo ou nada (RN-02). B511: o que a separacao pula em silencio
  // (quantidade <= 0, nao numerica, item repetido) aqui e 400: e um gesto de TIRAR, com motivo.
  if (typeof motivo !== 'string' || !motivo.trim()) throw erroDevolucao(400, 'Informe o motivo da devolução à prateleira');
  const motivoLimpo = motivo.trim().slice(0, 500);
  if (!Array.isArray(entradas) || entradas.length === 0) {
    throw erroDevolucao(400, 'Informe ao menos um item para devolver à prateleira');
  }
  const itens = await carregarItensRequisicao(db, requisicaoId);
  const pedidos = []; // [{ item, qty }]
  const vistos = new Set();
  // Fase 2 (menor 1): por entrada D5 -> D6 -> D4; o D7 so com todas validas (o caso "o segundo acima da caixa"
  // nao pode ter escrito o primeiro).
  for (const entrada of entradas) {
    const idBruto = entrada && entrada.item_id;
    const id = Number(idBruto);
    const item = Number.isInteger(id) ? itens.find((i) => Number(i.id) === id) : null;
    if (!item) throw erroDevolucao(400, `Item ${idBruto} não pertence a esta requisição`);
    if (vistos.has(item.id)) throw erroDevolucao(400, `Item ${idBruto} repetido na devolução`);
    vistos.add(item.id);
    const qty = Q.qtd(entrada.quantidade);
    if (!(qty > 0)) {
      throw erroDevolucao(400, `${item.material_nome}: informe uma quantidade maior que zero para devolver à prateleira`);
    }
    pedidos.push({ item, qty });
  }
  for (const { item, qty } of pedidos) {
    const separado = Q.qtd(getSeparado(item));
    const entregue = Q.qtd(getEntregue(item));
    const naCaixa = Q.qtd(Math.max(0, separado - entregue));
    if (!Q.cabe(qty, naCaixa)) {
      throw erroDevolucao(400, `${item.material_nome}: não é possível devolver ${numeroPtBr(qty)} ${item.unidade || ''} à prateleira. `
        + `Na caixa: ${numeroPtBr(naCaixa)} (separado: ${numeroPtBr(separado)}, entregue: ${numeroPtBr(entregue)})`);
    }
  }

  // (4) O claim por item: a caixa ainda cabe E a requisicao ainda esta ativa com caixa. A trava por requisicao segura
  // os gestos do modulo; quem escreve FORA dela (o cancelamento pelos outros modulos, escritores de legado) cai aqui.
  // Fase 2 (I-1): o claim que perde SAI do laco — a trilha, a limpeza e a auditoria dos itens ja escritos rodam
  // antes do 409 (molde da B444), senao o item 1 ficava devolvido sem rastro.
  const statusCaixa = STATUS_COM_CAIXA.map(() => '?').join(',');
  const escritos = [];
  let perdeu = false;
  for (const { item, qty } of pedidos) {
    // eslint-disable-next-line no-await-in-loop
    const claim = await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET quantidade_separada = ${Q.qtdSql('quantidade_separada - ?')}
      WHERE id = ? AND requisicao_id = ?
        AND ROUND(COALESCE(quantidade_separada, 0) - COALESCE(quantidade_entregue, quantidade_atendida, 0), ${Q.QTD_CASAS}) >= ? ${Q.FOLGA_SQL}
        AND EXISTS (SELECT 1 FROM requisicoes_almoxarifado r WHERE r.id = ? AND COALESCE(r.ativo, 1) = 1
                      AND r.status IN (${statusCaixa}))`,
    [qty, item.id, requisicaoId, qty, requisicaoId, ...STATUS_COM_CAIXA]);
    if (!claim.changes) { perdeu = true; break; }
    // eslint-disable-next-line no-await-in-loop
    const depois = await dbGet(db, `SELECT quantidade_separada, quantidade_entregue, quantidade_atendida
      FROM itens_requisicao_almoxarifado WHERE id = ?`, [item.id]);
    escritos.push({
      item, qty, separadoAntes: Q.qtd(getSeparado(item)), separadoDepois: Q.qtd(getSeparado(depois)),
      entregue: Q.qtd(getEntregue(depois)),
      origemAntes: item.origem_separacao_id ?? null, loteAntes: item.lote_separacao_id ?? null,
    });
  }
  if (escritos.length === 0) {
    if (perdeu) throw erroDevolucao(409, MSG_D409);
    return { success: true, status: reqRow.status, conferencia_limpa: false, devolucoes: [] }; // inalcancavel: D3
  }

  // (5) A origem/lote planejados zeram so quando a CAIXA do item zera (Fase 0, P7) — com resto, ele continua la.
  // Etapa 196 (RN-196.08, B1315): a devolucao tira PRIMEIRO a parte sem origem — a parte so e limitada a caixa que sobra
  // (`MIN(parte, caixa)`); origem antiga NULL continua NULL (vale a caixa, RN-196.10). Caixa zerada: origem, lote e parte zeram.
  for (const e of escritos) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET quantidade_origem_separacao = ${Q.qtdSql(`MAX(0, MIN(quantidade_origem_separacao,
        COALESCE(quantidade_separada, 0) - COALESCE(quantidade_entregue, quantidade_atendida, 0)))`)}
      WHERE id = ? AND quantidade_origem_separacao IS NOT NULL`, [e.item.id]);
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `UPDATE itens_requisicao_almoxarifado SET origem_separacao_id = NULL, lote_separacao_id = NULL,
        quantidade_origem_separacao = NULL
      WHERE id = ? AND COALESCE(quantidade_separada, 0) - COALESCE(quantidade_entregue, quantidade_atendida, 0) <= ${Q.QTD_FOLGA}`,
    [e.item.id]);
    // Etapa 270 (B1644; Fase 2 L1): as outras partes tambem, pela caixa que sobrou (tira primeiro o sem prateleira, depois da ultima)
    // eslint-disable-next-line no-await-in-loop
    await regravarPartesLimitadas(db, e.item.id);
  }
  // (6) B504: a PRONTA volta a EM_SEPARACAO (a liberacao atestou uma caixa que mudou). Compare-and-set: so age se
  // ainda PRONTA (no caminho do 409 tambem — Fase 2, I-1).
  await dbRun(db, `UPDATE requisicoes_almoxarifado SET status = 'EM_SEPARACAO', updated_at = CURRENT_TIMESTAMP,
      ultimo_lembrete_enviado = NULL WHERE id = ? AND status = 'PRONTA_PARA_RETIRADA'`, [requisicaoId]);
  // (7) B505: a segunda conferencia atesta o conteudo de uma caixa; a caixa mudou -> limpa, em qualquer status.
  // Compare-and-clear (molde F4 da 28): so limpa a conferencia relida; tres corridas -> limpa sem compare.
  let conferenciaAnterior = null;
  let limpou = false;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    // eslint-disable-next-line no-await-in-loop
    const conf = await dbGet(db, 'SELECT conferido_por_id, conferido_por_nome, conferido_em FROM requisicoes_almoxarifado WHERE id = ?',
      [requisicaoId]);
    if (!conf || conf.conferido_por_id == null) break;
    conferenciaAnterior = { usuario_id: conf.conferido_por_id, usuario_nome: conf.conferido_por_nome, em: conf.conferido_em };
    // eslint-disable-next-line no-await-in-loop
    const upd = await dbRun(db, `UPDATE requisicoes_almoxarifado
        SET conferido_por_id = NULL, conferido_por_nome = NULL, conferido_em = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND conferido_por_id IS ?`, [requisicaoId, conf.conferido_por_id]);
    if (upd.changes > 0) { limpou = true; break; }
    conferenciaAnterior = null;
  }
  if (!limpou && conferenciaAnterior === null) {
    const resto = await dbGet(db, 'SELECT conferido_por_id FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
    if (resto && resto.conferido_por_id != null) {
      console.warn(`[almoxarifado-devolucao] Requisicao ${requisicaoId}: a conferencia mudou 3 vezes durante a devolucao; limpando sem compare.`);
      await dbRun(db, `UPDATE requisicoes_almoxarifado SET conferido_por_id = NULL, conferido_por_nome = NULL, conferido_em = NULL
        WHERE id = ?`, [requisicaoId]);
      limpou = true;
    }
  }
  const agora = await dbGet(db, 'SELECT status FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  const statusDepois = agora ? agora.status : null;

  // (8) A trilha (B507): a tabela E o rastro — escrita antes da resposta, sem catch que engula.
  for (const e of escritos) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `INSERT INTO devolucoes_caixa_requisicao
      (requisicao_id, item_id, material_id, quantidade, separado_antes, separado_depois, entregue,
       localizacao_planejada_id, lote_planejado_id, motivo, status_antes, status_depois, conferencia_limpa,
       usuario_id, usuario_nome)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [requisicaoId, e.item.id, e.item.material_id, e.qty, e.separadoAntes, e.separadoDepois, e.entregue,
      e.origemAntes, e.loteAntes, motivoLimpo, reqRow.status, statusDepois, limpou ? 1 : 0, user.id, nomeDoUsuario(user)]);
  }
  // (9) Auditoria best-effort (Etapa 19: falha de log nao desfaz o ato).
  try {
    await registrarAuditoria(db, {
      entidade: 'requisicao',
      entidade_id: Number(requisicaoId),
      acao: 'DEVOLUCAO_CAIXA',
      usuario_id: user.id,
      usuario_nome: nomeDoUsuario(user),
      dados_anteriores: limpou && conferenciaAnterior ? { conferencia: conferenciaAnterior } : undefined,
      dados_novos: {
        motivo: motivoLimpo, status_antes: reqRow.status, status_depois: statusDepois, conferencia_limpa: limpou,
        itens: escritos.map((e) => ({
          item_id: e.item.id, material_id: e.item.material_id, quantidade: e.qty,
          separado_antes: e.separadoAntes, separado_depois: e.separadoDepois,
        })),
      },
    });
  } catch (e) {
    console.warn(`[almoxarifado-devolucao] Falha ao auditar a devolucao da requisicao ${requisicaoId}: ${e.message}`);
  }
  if (perdeu) throw erroDevolucao(409, MSG_D409);

  return {
    success: true,
    status: statusDepois,
    conferencia_limpa: limpou,
    devolucoes: escritos.map((e) => ({
      item_id: e.item.id,
      material_id: e.item.material_id,
      quantidade: e.qty,
      separado_antes: e.separadoAntes,
      separado_depois: e.separadoDepois,
      caixa_depois: Q.qtd(Math.max(0, e.separadoDepois - e.entregue)),
      // B506: a reserva do item nao muda — a resposta a diz para a tela avisar (C194).
      reserva_do_item: Q.qtd(num(e.item.reservado_para_item)),
    })),
  };
}

/** Etapa 98 (T1, RN-07): as devolucoes da caixa de uma requisicao, em ordem — a forma congelada na Fase 2 (I-5). */
async function listarDevolucoesCaixa(db, requisicaoId) {
  const rows = await dbAll(db, `SELECT d.id, d.item_id, d.material_id, m.codigo AS material_codigo, d.quantidade,
      d.separado_antes, d.separado_depois, d.entregue, lp.codigo AS localizacao_planejada_codigo,
      lt.codigo AS lote_planejado_codigo, d.motivo, d.status_antes, d.status_depois, d.conferencia_limpa,
      d.usuario_id, d.usuario_nome, d.created_at
    FROM devolucoes_caixa_requisicao d
    JOIN materiais_almoxarifado m ON m.id = d.material_id
    LEFT JOIN localizacoes_almoxarifado lp ON lp.id = d.localizacao_planejada_id
    LEFT JOIN lotes_almoxarifado lt ON lt.id = d.lote_planejado_id
    WHERE d.requisicao_id = ? ORDER BY d.id`, [requisicaoId]);
  return rows.map((r) => ({ ...r, conferencia_limpa: Number(r.conferencia_limpa) === 1 }));
}

module.exports = {
  listarFilaSeparacao,
  projetoDoDetalhe, // Etapa 294 (RN-294.05)
  sugestaoDeColetaDaRequisicao, // Etapa 189 (T1)
  compararPrioridade, // Etapa 74 (T0): a ordem unica da fila e da reserva na chegada
  listarSubstituicoes,
  num,
  getEntregue,
  getSeparado,
  pendenteEntrega,
  pendenteSeparacao,
  parteDaOrigem, // Etapa 196 (T0)
  parteOrigemSql, // Etapa 196 (T0)
  partesEfetivas, lerPartesDaSeparacao, anotarPartesDaSeparacao, // Etapa 270 (RN-270.03/04)
  itensEPartesSql, // Etapa 366 (B1808): a saida avulsa pela serie le as outras prateleiras
  parteGuardadaDeOutrasPorPar, // Etapa 201 (T1)
  parteGuardadaDeOutras, // Etapa 201 (T1): exportada para a prova de equivalencia
  dividirPorLotes, // Etapa 197 (T0)
  lotesParaOAutomatico, // Etapa 217 (B1439): exportada para o teste da regua
  sufixoInspecaoNaEntrega, // Etapa 269 (B1639): exportada para o teste da frase
  sufixoDisponivelNegativo, fraseEntregaGuardaDeOutra, // Etapa 301 (RN-301.01/.02): exportadas para o teste da virgula
  fraseLivreDoLote, guardadoNoLoteDeOutras, // Etapa 218 (B1444/B1451): a literal e o guardado no lote (teste e rota da janela)
  guardaQueConta, // Etapa 207 (B1396)
  guardaDosIrmaosNoPar, // Etapa 208 (B1407)
  mensagemSeparadoDeOutras, // Etapa 208 (B1409): a prova da literal sem irmaos
  fatiasSemLoteParaOAutomatico, // Etapa 207 (B1396)
  fraseEntregaLoteImpedido, // Etapa 206 (B1388)
  conferirAutomaticoPeloLote, // Etapa 206 (B1383)
  tetoDaEntregaPeloLote, // Etapa 206 (Fase 5, R1)
  anotarTetoDaEntregaPeloLote, // Etapa 206 (Fase 5, R1)
  anotarEntregavelNaOrdem, // Etapa 285 (C566)
  previaDaEntrega, // Etapa 287 (C569, B1680)
  comMemoDasPrevias, // Etapa 395 (D (371) 3, B1952): o detalhe le dentro dele
  dividirTetoDoLote, origemDaSeparacaoNaoServe, // Etapa 251 (RN-251.05, RN-251.10/11)
  maxSeparar,
  maxEntregar,
  entregavelPeloMotor, // Etapa 98 (T3, B509)
  efeitoDaEntregaNoMaterial, // Etapa 135 (RN-01)
  saldoAjustadoPelosIrmaos, // Etapa 135 (RN-01)
  permiteNegativoSql, // Etapa 98 (T3): o detalhe (routes/almoxarifado.js) traz a regra do motor
  normalizarItem,
  todosItensCompletos,
  carregarItensRequisicao,
  saldoDisponivelParaItem,
  caixaSemReservaSql, // Etapa 95 (T0)
  tetoSeparacao, // Etapa 95 (T0)
  dividirSeparavel, // Etapa 127 (RN-16)
  reservarItensAprovacao,
  prepararPosAprovacao, // Etapa 73
  desfazerReservas, // Etapa 73
  ficouDaConversao, // Etapa 336 (RN-336.05)
  partesPorNota, // Etapa 336 (RN-336.01/.05)
  comTravaDaRequisicao, // Etapa 91 (T1)
  separarRequisicao,
  entregarRequisicao,
  excluirRequisicao,
  // Etapa 28
  nomeDoUsuario,
  conferenciaObrigatoria,
  listarSeparacoes,
  assertConferidaSeObrigatorio,
  claimConferencia,
  conferirSeparacao,
  // Etapa 98 (T1)
  devolverSeparado,
  listarDevolucoesCaixa,
};
