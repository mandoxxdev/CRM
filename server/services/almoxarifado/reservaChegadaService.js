/**
 * Etapa 74 (C121, feature 07 com a 08 e a 19) — a requisição que esperava fica com o material que chegou.
 *
 * Até a 74 a nota que dava entrada deixava o material LIVRE: quem era aprovado depois (inclusive pela
 * aprovação automática) reservava o que a requisição que esperava há semanas estava esperando, e o
 * e-mail da 70 prometia os mesmos 4 a todos os que esperavam. Agora, no fim do processamento da nota
 * (os dois `concluir*` do receiptService, ANTES do aviso — D1/B367), o que entrou LIVRE desta nota é
 * reservado para quem esperava, na ordem da fila de separação (`requisitionService.compararPrioridade`).
 *
 * Regras (plano, D2–D6 e a revisão da Fase 2, que vale sobre o texto original):
 *  - candidata: requisição ativa em `PODE_SEPARAR` (EM_SEPARACAO entra — o hold do item soma de volta no
 *    separável dela), item do material com `falta = pendente de ENTREGA − hold ATIVO do item` > 1e-9;
 *    (`receiptNotificationService.faltaDoItem` — Etapa 75, Fase 5: a mesma regua dos dois avisos);
 *    pulada quando a avaliação de valor AO VIVO bloqueia (a mesma da fila da 64) ou quando a saída não
 *    passaria na regra do dono (material de cliente sem o projeto do dono — a entrega recusaria);
 *  - teto: `min(o que entrou livre desta nota do material, disponível do material agora)` — o retido
 *    para inspeção não entra, e a nota não distribui saldo que veio de ajuste/devolução (D4);
 *  - a falta é RELIDA imediatamente antes de cada `criarReserva`; depois, a requisição é relida (saiu da
 *    espera → a reserva é desfeita, RN-09) e a soma dos holds do item também (passou do pendente → o
 *    excesso desta chamada é desfeito: duas notas do mesmo material, ou nota × `/aprovar`);
 *  - o status acompanha (D5): só a requisição TOCADA (ficou com ≥ 1 reserva viva desta chamada) é
 *    recalculada, e só a partir de {APROVADO, AGUARDANDO_*, *_RESERVADA}, pela máquina.
 *
 * Requires de topo pelo OBJETO do módulo (os testes fazem monkeypatch de `stockService.criarReserva`).
 * Ninguém do lado deles requer este arquivo no topo, exceto o receiptService (sem ciclo — medido por
 * carga fria nas duas ordens); o stockService o requer LAZY, dentro do estorno (T3).
 */
const { dbGet, dbAll, dbRun } = require('./db');
const { disponivelSql } = require('./availabilitySql');
// Etapa 219 (C478, B1453/B1454): a regua do lote impedido da aprovacao (205 + 217). So `quantidade`, `diaLocal` e `retidoDoLote`:
// sem ciclo (o requisitionStateMachine, que este arquivo ja requer, a importa no topo).
const { loteImpedidoSql, predicadoLoteImpedidoSql } = require('./loteImpedido');
const Q = require('./quantidade');
const diaLocal = require('../diaLocal'); // Etapa 228 (B1504): o mesmo "hoje" de Brasilia no impedido e no lote da entrada
const stockService = require('./stockService');
const requisitionStateMachine = require('./requisitionStateMachine');
const requisitionService = require('./requisitionService');
const valueApprovalService = require('./requisitionValueApprovalService');
const ownerRules = require('./ownerRules');
const receiptNotificationService = require('./receiptNotificationService');
// Etapa 91 (T0, D4/B422): a trava por material mora num modulo sem dependencias, com UM `Map` para o
// processo inteiro — a fila da 75/76 e a das portas que aprovam/liberam (T1/T2) sao a mesma.
const trava = require('./travaPorMaterial');
// Etapa 171 (T2): a reserva da OS (pedido de compra com OS). Pelo objeto do modulo.
const reservaDaOs = require('./reservaDaOs');
// Etapa 332 (RN-PC.18): a reserva do departamento (item de pedido dividido). Pelo objeto do modulo.
const reservaDoSetor = require('./reservaDoSetor');
const retidoDoLote = require('./retidoDoLote'); // Etapa 220 (B1462): o livre do lote liberado
const { estornoConcluidoSql } = require('./devolucaoViva'); // Etapa 247 (Fase 2, achado 3): a nota viva do lote liberado

const { QTD_DO_ITEM_SQL, faltaDoItem } = receiptNotificationService;

const EPS = 1e-9;

// Quem pode ganhar reserva na chegada: tudo o que ainda pode separar (Fase 2: EM_SEPARACAO entra).
const STATUS_CANDIDATOS = requisitionStateMachine.PODE_SEPARAR;
// De onde o status é recalculado (Fase 2, crítico): EM_SEPARACAO e PARCIALMENTE_ATENDIDA já passaram da
// separação e mantêm o status; CANCELADO/REJEITADO/ENCERRADA nunca são ressuscitados.
// Etapa 74 (T3): quem "espera" para o estorno — a lista da 70 (PODE_SEPARAR sem EM_SEPARACAO).
const STATUS_QUE_ESPERAM = requisitionStateMachine.PODE_SEPARAR.filter((s) => s !== 'EM_SEPARACAO');
const STATUS_RECALCULAVEIS = ['APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA',
  requisitionStateMachine.STATUS_PARCIALMENTE_RESERVADA, requisitionStateMachine.STATUS_TOTALMENTE_RESERVADA];

const HOLD_DO_ITEM_SQL = `COALESCE((SELECT SUM(rs.quantidade - COALESCE(rs.quantidade_utilizada, 0))
    FROM reservas_material_almoxarifado rs
    WHERE rs.item_requisicao_id = ir.id AND rs.material_id = ir.material_id
      AND rs.status = 'ATIVA' AND rs.origem = 'REQUISICAO'), 0)`;

function num(v) { return Number(v) || 0; }
function pendenteDeEntrega(item) {
  const entregue = num(item.quantidade_entregue ?? item.quantidade_atendida);
  return Math.max(0, num(item.quantidade_solicitada) - entregue);
}

/** O item relido: pendente de entrega e o hold ATIVO dele (a régua da falta). */
async function lerItem(db, itemId) {
  return dbGet(db, `SELECT ir.id, ir.material_id, ir.quantidade_solicitada, ir.quantidade_entregue,
      ir.quantidade_atendida, ${HOLD_DO_ITEM_SQL} AS hold
    FROM itens_requisicao_almoxarifado ir WHERE ir.id = ?`, [itemId]);
}

async function liberarSemFalhar(db, user, reservaId, quantidade, motivo, rotulos) {
  try {
    await stockService.liberarReserva(db, user, reservaId, quantidade, {
      statusFinal: 'LIBERADA',
      motivo,
      motivoMovimentacao: rotulos.motivoDesfazer,
    });
    return true;
  } catch (e) {
    console.warn(rotulos.falhaDesfazer(reservaId, e));
    return false;
  }
}

/**
 * Etapa 75 (T0, D2/B384 + Fase 2) — os textos que o miolo grava ou escreve no log. Os da chegada (74) são
 * os valores de sempre (os testes da 74 não mudam); a liberação da inspeção/NC (75) passa os seus. Fase 2:
 * não só a observação e o motivo — o aviso por item, o desfazer e o recálculo também, senão uma falha na
 * liberação da inspeção apareceria no log como "falha ao reservar NA CHEGADA".
 */
function rotulosDaChegada(rec) {
  return {
    recebimento_id: Number(rec.id),
    observacao: (c) => `Reserva na chegada do recebimento ${rec.numero} — requisição ${c.numero}`,
    motivo: `Reserva na chegada — recebimento ${rec.numero}`,
    falhaReserva: (c, e) => `[almoxarifado-reservas] Falha ao reservar na chegada o item ${c.item_id} da requisição ${c.requisicao_id}: ${e.message}`,
    motivoDesfazer: 'Liberação de reserva na chegada desfeita',
    falhaDesfazer: (reservaId, e) => `[almoxarifado-reservas] Falha ao desfazer a reserva ${reservaId} da chegada: ${e.message}`,
    saiuDaEspera: 'Requisição saiu da espera durante a reserva na chegada',
    excessoDesfeito: 'Reserva na chegada acima do pendente — excesso desfeito',
    falhaRecalculo: (id, e) => `[almoxarifado-reservas] recalculo do status apos a reserva na chegada falhou (requisicao ${id}): ${e.message}`,
  };
}

/** A saída da entrega passaria na regra do dono? (a entrega leva só o projeto — requisitionService). */
async function passaNaRegraDoDono(db, material, candidato) {
  // Etapa 75 (Fase 5): a mesma pergunta que os dois avisos fazem (ownerRules.saidaPassaNaRegraDoDono). Etapa 176 (I3): com a OS
  // da requisicao (a entrega a leva desde a 174) — a requisicao da OS do cliente, sem projeto, deixa de ser pulada.
  return ownerRules.saidaPassaNaRegraDoDono(db, material, candidato.projeto_id, candidato.os_id);
}

async function bloqueadaPorValor(db, candidato) {
  // Etapa 94 (T2, Fase 2 I1/B461): o mesmo predicado da porta e da fila. As candidatas vem de PODE_SEPARAR
  // (inclui EM_SEPARACAO e PARCIALMENTE_ATENDIDA): sem isto a EM_SEPARACAO com material na caixa e custo ou
  // limite acima deixava de ganhar a reserva da nota, embora a porta (T0) a deixe separar.
  const itens = await dbAll(db, `SELECT quantidade_separada, quantidade_entregue, quantidade_atendida
    FROM itens_requisicao_almoxarifado WHERE requisicao_id = ?`, [candidato.requisicao_id]);
  if (candidato.data_aprovacao_valor
    || !requisitionStateMachine.alcadaDeValorAindaVale(candidato.status, itens)) return false;
  const avaliacao = await valueApprovalService.avaliarRequisicaoValor(db, candidato.requisicao_id);
  return !!(avaliacao && avaliacao.requer_aprovacao_valor);
}

/**
 * O status acompanha a reserva (D5 + Fase 2). Só parte de {APROVADO, AGUARDANDO_*, *_RESERVADA}; grava
 * só se a máquina aceitar a seta e a linha ainda estiver no status lido. Exportada: o estorno (T3) usa.
 * @returns {Promise<{requisicao_id, de, para}|null>} null quando nada mudou.
 */
async function recalcularStatusDeReserva(db, requisicaoId) {
  const req = await dbGet(db, 'SELECT id, status, ativo FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!req || Number(req.ativo ?? 1) === 0 || !STATUS_RECALCULAVEIS.includes(req.status)) return null;
  const itens = await dbAll(db, `SELECT ir.id, ir.quantidade_solicitada, ir.quantidade_entregue, ir.quantidade_atendida,
      ${HOLD_DO_ITEM_SQL} AS hold
    FROM itens_requisicao_almoxarifado ir WHERE ir.requisicao_id = ?`, [requisicaoId]);
  const pendentes = itens.filter((i) => pendenteDeEntrega(i) > EPS);
  if (!pendentes.length) return null;
  let novo;
  if (pendentes.some((i) => num(i.hold) > EPS)) {
    novo = pendentes.every((i) => num(i.hold) >= pendenteDeEntrega(i) - EPS)
      ? requisitionStateMachine.STATUS_TOTALMENTE_RESERVADA
      : requisitionStateMachine.STATUS_PARCIALMENTE_RESERVADA;
  } else {
    novo = await requisitionStateMachine.calcularStatusPosAprovacao(db, requisicaoId);
  }
  if (novo === req.status) return null;
  if (!requisitionStateMachine.validarTransicao(req.status, novo).ok) return null;
  const r = await dbRun(db, `UPDATE requisicoes_almoxarifado SET status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = ?`, [novo, requisicaoId, req.status]);
  return r.changes ? { requisicao_id: Number(requisicaoId), de: req.status, para: novo } : null;
}

/**
 * Etapa 91 (T0, D5/B423, D7/B425) — o que fica para DEPOIS de soltar a trava. Quem segura a trava
 * (as portas da T2, ou as variantes sem opcao abaixo) distribui com `sobTrava` e empilha aqui o recalculo
 * da 76 (`distribuicoes`) e o aviso da 75 (`avisos`); `concluirPendencia` roda os dois FORA da secao.
 * Dentro nao pode: a trava nao e reentrante e o recalculo pega os materiais da requisicao tocada —
 * possivelmente menores que o segurado (quebraria a ordem crescente).
 */
function novaPendencia() {
  return { distribuicoes: [], avisos: [] };
}

/**
 * NUNCA lanca (o recalculo tem o try por requisicao de `recalcularTocadas`; o aviso, o try de hoje).
 * Ordem dos efeitos preservada: distribuicao (ja feita) -> recalculo -> aviso (o aviso ve o status
 * recalculado). Chamar SEMPRE depois de soltar a trava: `try { await trava.comLock...(m, fn) } finally {
 * await rcs.concluirPendencia(db, user, pend) }` — o `finally` FORA da `fn`.
 */
async function concluirPendencia(db, user, pendencia) {
  if (!pendencia) return;
  for (const { acc, rotulos } of pendencia.distribuicoes || []) {
    // eslint-disable-next-line no-await-in-loop
    await recalcularTocadas(db, acc, rotulos);
  }
  for (const { ctx, resultado } of pendencia.avisos || []) {
    try {
      // eslint-disable-next-line no-await-in-loop
      // Etapa 248 (RN-248.06): o aviso diz o que continua reservado — o estorno da nota que esperava a trava pode ter soltado.
      await receiptNotificationService.avisarLiberacao(db, user, ctx, await resultadoDePe(db, resultado));
    } catch (e) {
      console.warn(`[almoxarifado-reservas] aviso da liberacao falhou (${ctx && ctx.origem} ${ctx && ctx.documento_id}): ${e.message}`);
    }
  }
}

/** Literal L1 (defesa): a variante `sobTrava` chamada sem a trava do material. */
function erroSemTrava(materialId) {
  return new Error(`distribuicao sob trava chamada sem a trava do material ${materialId}`);
}

/**
 * @param {object} [opcoes] Etapa 91 (T0, D7/B425): `{ sobTrava, pendencia }`.
 *   - sem `sobTrava`: pega a trava de TODOS os materiais livres da nota (`comLockDosMateriais`,
 *     crescente), distribui e, depois de soltar, recalcula (pendencia propria) — o recalculo continua
 *     acontecendo mesmo se a distribuicao lancar, como antes.
 *   - com `sobTrava`: quem chama JA segura a trava de todos os materiais da nota. Lanca L1 se algum nao
 *     estiver travado (defesa, nao prova: `travado` tambem e true se OUTRO segura ou espera); registra o
 *     recalculo em `opcoes.pendencia` e NAO recalcula — o `status` e preenchido pelo `concluirPendencia`.
 * @returns {Promise<{reservas: Array<{requisicao_id, item_id, material_id, reserva_id, quantidade}>,
 *   status: Array<{requisicao_id, de, para}>}>}
 * Lança só em erro de banco fora do try por item (quem chama engole) — e, mesmo então, o status das
 * requisições já tocadas é recalculado antes de relançar (sem opcao; com `sobTrava`, pelo concluir).
 */
/**
 * Etapa 219 (B1454) — o "entrou livre" por material SEM os itens cujo lote esta impedido agora (bloqueado, reprovado ou vencido sem
 * liberacao — `predicadoLoteImpedidoSql`), so em material com controle de lote. Lido sob a trava de quem distribui.
 * @returns {Promise<Map<material_id, number>>}
 */
async function livreForaDeLoteImpedido(db, itens) {
  const lotes = [...new Set(itens.map((it) => it.lote_id).filter((x) => x != null))];
  let impedidos = new Set();
  if (lotes.length) {
    const linhas = await dbAll(db, `SELECT lt.id FROM lotes_almoxarifado lt
      JOIN materiais_almoxarifado m ON m.id = lt.material_id AND COALESCE(m.controle_lote, 0) = 1
      WHERE lt.id IN (${lotes.map(() => '?').join(',')}) AND ${predicadoLoteImpedidoSql('lt')}`, lotes);
    impedidos = new Set(linhas.map((l) => Number(l.id)));
  }
  const out = new Map();
  for (const it of itens) {
    if (it.lote_id != null && impedidos.has(Number(it.lote_id))) continue;
    out.set(it.material_id, (out.get(it.material_id) || 0) + num(it.quantidade));
  }
  return out;
}

async function reservarChegadaParaQuemEspera(db, user, recebimentoId, opcoes = {}) {
  const resultado = { reservas: [], status: [] };
  const rec = await dbGet(db, 'SELECT id, numero FROM recebimentos_material_almoxarifado WHERE id = ?', [recebimentoId]);
  if (!rec) return resultado;

  // Etapa 75 (D8/B390): o item que JÁ TEM inspeção registrada também fica de fora — depois da decisão o
  // `quantidade_em_inspecao` dele é 0 e, sem este filtro, a retomada da nota contava o item inteiro como
  // livre (inclusive o reprovado) e completava com saldo alheio (Fase 0, Surpresa 2: aprovou 1, reservou
  // 4). O que a inspeção liberou é distribuído pela porta da inspeção (`reservarLiberacaoParaQuemEspera`).
  const itensNota = await dbAll(db, `SELECT ri.id, ri.material_id, ri.lote_id, ri.pedido_item_id, ri.movimentacao_entrada_id, ${QTD_DO_ITEM_SQL} AS quantidade,
      COALESCE(ri.quantidade_em_inspecao, 0) AS em_inspecao
    FROM recebimentos_material_itens_almoxarifado ri
    WHERE ri.recebimento_id = ? AND ri.entrada_estoque_em IS NOT NULL AND ${QTD_DO_ITEM_SQL} > 0
      AND NOT EXISTS (SELECT 1 FROM inspecoes_recebimento_almoxarifado i WHERE i.recebimento_item_id = ri.id)
    ORDER BY ri.id`, [recebimentoId]);
  const livrePorMaterial = new Map();
  const itensLivres = [];
  for (const it of itensNota) {
    if (num(it.em_inspecao) > EPS) continue; // retido para inspeção não se reserva (RN-03)
    livrePorMaterial.set(it.material_id, (livrePorMaterial.get(it.material_id) || 0) + num(it.quantidade));
    itensLivres.push(it);
  }

  const rotulos = rotulosDaChegada(rec);
  const acc = { tocadas: new Set(), resultado };
  const sobTrava = !!(opcoes && opcoes.sobTrava);
  const pend = sobTrava ? opcoes.pendencia : novaPendencia();
  if (pend) pend.distribuicoes.push({ acc, rotulos });
  // Etapa 171 (T2, RN-171.08): pedido com OS ABERTA -> a fila da OS primeiro, o resto vira a reserva da OS (lida DENTRO
  // da secao: a OS que fecha no meio vale a partir dai). I3: a nota desconta o que ja reservou para a OS (retomada).
  const distribuir = async () => {
    const os = livrePorMaterial.size ? await reservaDaOs.osAbertaDoRecebimento(db, recebimentoId) : null;
    // Etapa 219 (B1454): a fila geral nao recebe o que ESTA nota pos em lote impedido (o "entrou livre" deixa o item de fora) — o molde
    // da D4 da 74: a nota so distribui o que ela trouxe e pode sair; sem isto, o teto do miolo (B1453) daria o saldo de ajuste no lugar.
    // O lote e lido dentro da secao (serializa com a correcao de validade, que pega a trava); mudar o STATUS do lote nao pega a trava
    // do material (`lotService.mudarStatusLote`) — o mesmo da aprovacao, que le esta regua sob a trava (Fase 5, D (219)).
    // So material com controle de lote (B1371: sem controle a aprovacao ignora o lote — Fase 2).
    // Etapa 230 (C520, B1513): a OS aberta tambem — a fila da OS so com o que saiu fora de lote impedido; o `livreTotal` (B1455) segue
    // como o teto da reserva da OS.
    const livreForaDeImpedido = await livreForaDeLoteImpedido(db, itensLivres);
    // Etapa 332 (RN-PC.18): os materiais com item de pedido DIVIDIDO entre destinos (Etapa 324) vao pela cascata OS -> departamento ->
    // livre (`distribuirDividido`); os outros, pelo caminho de hoje (RN-332.01). Lida dentro da secao, como a OS.
    const divisao = livrePorMaterial.size ? await partesDaDivisao(db, itensLivres) : new Map();
    for (const [materialId, livreTotal] of livrePorMaterial) {
      const livre = livreForaDeImpedido.get(materialId) || 0;
      if (sobTrava && !trava.travado(materialId)) throw erroSemTrava(materialId);
      if (divisao.has(materialId)) {
        // eslint-disable-next-line no-await-in-loop
        await distribuirDividido(db, user, { materialId, livreTotal, livreFora: livre, plano: divisao.get(materialId), osCabecalho: os,
          recebimentoId, rotulos, acc });
        continue; // eslint-disable-line no-continue
      }
      if (os) {
        // eslint-disable-next-line no-await-in-loop
        const ja = await reservaDaOs.jaReservadoDaNotaParaOs(db, recebimentoId, materialId, os.id);
        // eslint-disable-next-line no-await-in-loop
        await distribuirParaOs(db, user, materialId, livreTotal - ja, rotulos, acc, os, livre - ja);
        continue; // eslint-disable-line no-continue
      }
      // eslint-disable-next-line no-await-in-loop
      await distribuirSemLock(db, user, materialId, livre, rotulos, acc);
    }
  };
  if (sobTrava) {
    await distribuir();
    return resultado;
  }
  try {
    await trava.comLockDosMateriais([...livrePorMaterial.keys()], distribuir);
  } finally {
    await concluirPendencia(db, user, pend);
  }
  return resultado;
}

/**
 * O status das requisições tocadas acompanha (D5 da 74); cada uma no seu try.
 * Etapa 76 (Fase 5): SOB A TRAVA (`recalcularStatusSobTrava`), pelo objeto do módulo. Medido na revisão
 * (sonda76f-tocadas): este recálculo roda no `finally`, DEPOIS de a distribuição soltar a trava; fora
 * dela, a nota lia hold 8, o operador liberava a reserva antiga pela tela (hold 4, o recálculo da rota lia
 * PARCIALMENTE == atual e não gravava) e o UPDATE atrasado da nota gravava TOTALMENTE_RESERVADA com metade.
 * Sem deadlock: quem chama já soltou a trava (a trava não é reentrante — nunca chamar isto de dentro de
 * `trava.comLockDoMaterial`). Etapa 91 (T0): chamado só pelo `concluirPendencia`, depois de soltar.
 */
async function recalcularTocadas(db, acc, rotulos) {
  for (const id of acc.tocadas) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const mudou = await module.exports.recalcularStatusSobTrava(db, id);
      if (mudou) acc.resultado.status.push(mudou);
    } catch (e) {
      console.warn(rotulos.falhaRecalculo(id, e));
    }
  }
}

/**
 * Etapa 75 (T0, D2/B384) — o laço por material da 74, extraído com o TETO injetado: a chegada passa o que
 * entrou livre desta nota; a liberação da inspeção/NC passa o que a decisão liberou. A régua de "quem
 * esperava" (candidatas, ordem, regra do dono, valor ao vivo, falta relida, desfazer) é uma só.
 * O teto é sempre limitado pelo disponível do material AGORA (D4 da 74 / D3 da 75): nunca distribui
 * saldo que não existe. Não recalcula status (quem chama, no `finally`); acumula em `acc`.
 *
 * Etapa 75 (Fase 5) — SERIALIZADO POR MATERIAL. Medido na revisão: duas inspeções simultâneas do mesmo
 * material (ou duas notas da 74) reservavam cada uma para R1, cada uma relia o hold de R1 acima do pendente
 * (a reserva da outra já estava lá) e as DUAS desfaziam o seu — a fila inteira ficava sem nada (8/8
 * rodadas, C126 reaberta). Com a fila por material, a segunda distribuição só começa depois que a primeira
 * terminou: relê a falta de R1 já coberta e passa para R2. O "desfazer o excesso" fica como DEFESA (a
 * corrida com o `/aprovar`, que não passa por aqui, ainda pode criar excesso).
 * PREMISSA: o app é UM processo Node e o SQLite UMA conexão — um lock em memória basta. Com mais de um
 * processo (ou na migração para Postgres) isto vira `SELECT ... FOR UPDATE` na linha do material ou um
 * advisory lock por `material_id` dentro da transação.
 * Etapa 91 (T0, D4/B422): a trava saiu para `travaPorMaterial.js` (um `Map` so, o mesmo das portas de
 * aprovacao e liberacao); o corpo de `comLockDoMaterial` foi movido sem mudanca.
 */

/**
 * Etapa 76 (T0, D3/B398) — o recálculo do status SOB A TRAVA de todos os materiais da requisição.
 *
 * Medido na Fase 0 (sonda76-corrida, 3/3): o `WHERE status = <lido>` de `recalcularStatusDeReserva` só
 * detecta mudança de STATUS, não de hold. Um recálculo que leu hold 0 e é atropelado por uma nota do
 * mesmo material (que reserva 4 e recalcula sem mudar o status) grava a leitura velha: APROVADO com hold
 * 4. Com a trava, a nota espera o recálculo (ou o contrário) e o último a escrever leu o hold certo.
 *
 * Todas as travas dos materiais da requisição (um material só deixaria a nota do OUTRO correr), aninhadas
 * em ordem crescente de `material_id` — só este recálculo pega mais de uma trava; a distribuição segura uma
 * e não pede outra, então não há ciclo. `DISTINCT`: dois itens do mesmo material pegariam a mesma trava
 * duas vezes e ela NÃO é reentrante (o material ficaria travado até reiniciar o processo).
 *
 * NUNCA chamar de dentro de `distribuirSemLock` (nem de nada que rode sob `comLockDoMaterial`): esperaria a
 * si mesma. Por isso o gancho fica nas portas (rota de liberar, job de expiração), não em `liberarReserva`.
 * Lança só erro de banco (quem chama engole).
 * @returns {Promise<{requisicao_id, de, para}|null>}
 */
async function recalcularStatusSobTrava(db, requisicaoId) {
  const mats = (await dbAll(db, `SELECT DISTINCT material_id FROM itens_requisicao_almoxarifado
    WHERE requisicao_id = ? AND material_id IS NOT NULL ORDER BY material_id`, [requisicaoId]))
    .map((x) => Number(x.material_id));
  // Etapa 91 (T0): `comLockDosMateriais` faz o mesmo aninhamento (DISTINCT, crescente) no modulo da trava.
  return trava.comLockDosMateriais(mats, () => module.exports.recalcularStatusDeReserva(db, requisicaoId));
}

/**
 * Etapa 76 (T0, D1/B396) — o que as duas portas chamam depois de tirar reserva de requisição (liberar à
 * mão, expiração): recalcula, uma vez por requisição, o status das donas das reservas. NUNCA lança — a
 * liberação e a expiração já aconteceram; o status é efeito (D5/B400).
 * `rotulo`: 'liberacao manual da reserva' | 'expiracao da reserva' (vai no aviso).
 * @returns {Promise<Array<{requisicao_id, de, para}>>} só as que mudaram.
 */
async function recalcularRequisicoesDasReservas(db, reservaIds, rotulo) {
  const ids = (reservaIds || []).map(Number).filter((x) => Number.isFinite(x));
  if (!ids.length) return [];
  let requisicoes;
  try {
    requisicoes = await dbAll(db, `SELECT DISTINCT requisicao_id FROM reservas_material_almoxarifado
      WHERE id IN (${ids.map(() => '?').join(',')}) AND requisicao_id IS NOT NULL AND origem = 'REQUISICAO'
      ORDER BY requisicao_id`, ids);
  } catch (e) {
    console.warn(`[almoxarifado-reservas] recalculo do status apos ${rotulo} falhou (reservas ${ids.join(',')}): ${e.message}`);
    return [];
  }
  const mudaram = [];
  for (const { requisicao_id: id } of requisicoes) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const r = await module.exports.recalcularStatusSobTrava(db, id);
      if (r) mudaram.push(r);
    } catch (e) {
      console.warn(`[almoxarifado-reservas] recalculo do status apos ${rotulo} falhou (requisicao ${id}): ${e.message}`);
    }
  }
  return mudaram;
}

/**
 * Os itens que esperam este material, com falta, na ordem de prioridade (`filtro(c)` restringe — a fila da OS). Extraida do miolo na
 * Etapa 230 (B1514): a liberacao do lote soma a falta da fila da OS antes de soltar a reserva da OS.
 */
async function filaDoMaterial(db, materialId, filtroOpcional) {
  const marcasSt = STATUS_CANDIDATOS.map(() => '?').join(',');
  const candidatos = await dbAll(db, `SELECT ir.id AS item_id, ir.requisicao_id, ir.quantidade_solicitada,
      ir.quantidade_entregue, ir.quantidade_atendida, ${HOLD_DO_ITEM_SQL} AS hold,
      r.id, r.numero, r.status, r.urgencia, r.data_necessidade, r.created_at, r.projeto_id,
      r.os_referencia, r.os_id, r.cliente_id, r.data_aprovacao_valor, r.departamento
    FROM itens_requisicao_almoxarifado ir
    JOIN requisicoes_almoxarifado r ON r.id = ir.requisicao_id
    WHERE COALESCE(r.ativo, 1) = 1 AND r.status IN (${marcasSt}) AND ir.material_id = ?`,
  [...STATUS_CANDIDATOS, materialId]);
  const filtro = typeof filtroOpcional === 'function' ? filtroOpcional : () => true;
  return candidatos
    .filter((c) => faltaDoItem(c, c.hold) > EPS && filtro(c))
    .sort((a, b) => requisitionService.compararPrioridade(a, b) || (a.item_id - b.item_id));
}

/**
 * Etapa 171 (T2): `filaOpcoes.filtro(c)` restringe as candidatas (a fila da OS, RN-171.12 a). Devolve o que ficou
 * reservado nesta chamada (antes nao devolvia nada; os chamadores de hoje ignoram).
 */
async function distribuirSemLock(db, user, materialId, teto, rotulos, acc, filaOpcoes = {}) {
  if (!(teto > EPS)) return 0;
  // Etapa 219 (C478, B1453): o teto e o que PODE SAIR — o disponivel sem o saldo de lote bloqueado, reprovado ou vencido (a parte do
  // lote impedido da conta da aprovacao, `calcularStatusPosAprovacao`). Antes a nota, a inspecao/NC e a OS encerrada reservavam peca de
  // lote bloqueado e a requisicao ficava Totalmente Reservada com o que nao sai. Material sem controle de lote: o desconto e 0 (B1371).
  // Etapa 230 (C520, B1513): a fila da OS aberta tambem desconta (ate a 229 tinha a opcao `semDescontoDoLote`, B1455 — revogada).
  const material = await dbGet(db, `SELECT ma.*, ${disponivelSql('ma')} AS disponivel, ${loteImpedidoSql('ma')} AS lote_impedido
    FROM materiais_almoxarifado ma WHERE ma.id = ?`, [materialId]);
  if (!material) return 0;
  // Etapa 230 (B1516): a fila DA OS tem o abono da aprovacao (B1381) — a reserva da OS (do mesmo dono que a requisicao) conta como se
  // estivesse no lote impedido, ate o impedido. Sem isto a reserva da OS de outra nota, sobre o lote ainda bloqueado, era contada duas
  // vezes (no reservado e no impedido — a conta da B1460/C522) e a requisicao da OS nao recebia nem o que o lote liberado trouxe (RN-230.08 b).
  let abono = 0;
  if (filaOpcoes.abonoDaOs && num(material.lote_impedido) > EPS) {
    const r = await dbGet(db, `SELECT COALESCE(SUM(quantidade - COALESCE(quantidade_utilizada, 0)), 0) AS q
      FROM reservas_material_almoxarifado
      WHERE status = 'ATIVA' AND origem = 'MANUAL' AND os_id = ? AND material_id = ?`, [filaOpcoes.abonoDaOs.id, materialId]);
    abono = Math.min(num(material.lote_impedido), Math.max(0, num(r && r.q)));
  }
  // Etapa 335 (RN-335.09): o mesmo abono para a fila DO DEPARTAMENTO na liberacao do lote — as reservas desse departamento (todas as notas,
  // pelo `chaveDoSetor`) contam como se estivessem no lote ainda impedido, ate o impedido. Sem isto a reserva do departamento sobre outro
  // lote bloqueado era contada duas vezes e a requisicao do departamento nao recebia o que o lote liberado trouxe. Desde a Etapa 337
  // (RN-337.01/.03, B139 (4)) a chegada (`distribuirParaSetor`) e o ajuste da separacao tambem passam a opcao — ate a 336 so a liberacao do
  // lote passava, e a requisicao do departamento continuava esperando com o material bom da nota nova na prateleira (medido: 0 para ela,
  // reserva do departamento 8). O teto da fila na chegada continua o que a nota trouxe fora de lote impedido (`tetoFila`, B1454, RN-337.02).
  if (filaOpcoes.abonoDoSetor && num(material.lote_impedido) > EPS) {
    const chave = chaveDoSetor(filaOpcoes.abonoDoSetor);
    const rs = await dbAll(db, `SELECT setor_destino, quantidade - COALESCE(quantidade_utilizada, 0) AS q
      FROM reservas_material_almoxarifado
      WHERE status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino IS NOT NULL AND material_id = ?`, [materialId]);
    const doSetor = rs.filter((x) => chaveDoSetor(x.setor_destino) === chave).reduce((s, x) => s + Math.max(0, num(x.q)), 0);
    abono = Math.min(num(material.lote_impedido), abono + doSetor);
  }
  // Etapa 364 (RN-364.09, B149 do Compras; era a B141 (3), limite da 337): a posse de OUTRO dono (OS ou departamento) cuja nota trouxe o
  // material num lote HOJE impedido tambem conta como se estivesse no impedido, somada ao abono do proprio dono, ate o impedido. Sem isto
  // ela era contada duas vezes (no reservado e no impedido): a posse da Solda sobre L1 bloqueado deixava a requisicao da Pintura com 0 e a
  // nota boa virava posse da Pintura. Pela NOTA da reserva (`recebimento_id` -> itens da nota com `lote_id` impedido), nao por qualquer
  // posse — a de lote bom continua tirando (a 337 recusou abonar a posse de qualquer dono sem olhar o lote). So nas filas com abono.
  if ((filaOpcoes.abonoDaOs || filaOpcoes.abonoDoSetor) && num(material.lote_impedido) > EPS) {
    const ehDoDono = filaOpcoes.abonoDaOs
      ? (x) => x.os_id != null && Number(x.os_id) === Number(filaOpcoes.abonoDaOs.id)
      : (x) => x.setor_destino != null && chaveDoSetor(x.setor_destino) === chaveDoSetor(filaOpcoes.abonoDoSetor);
    const rs = await dbAll(db, `SELECT rs.os_id, rs.setor_destino, rs.quantidade - COALESCE(rs.quantidade_utilizada, 0) AS q
      FROM reservas_material_almoxarifado rs
      WHERE rs.status = 'ATIVA' AND rs.origem = 'MANUAL' AND rs.material_id = ? AND rs.recebimento_id IS NOT NULL
        AND (rs.os_id IS NOT NULL OR rs.setor_destino IS NOT NULL)
        AND EXISTS (SELECT 1 FROM recebimentos_material_itens_almoxarifado ab_ri JOIN lotes_almoxarifado ab_l ON ab_l.id = ab_ri.lote_id
          WHERE ab_ri.recebimento_id = rs.recebimento_id AND ab_ri.material_id = rs.material_id
            AND ${predicadoLoteImpedidoSql('ab_l', diaLocal.hojeLocalISO())})`, [materialId]);
    const deOutroDono = rs.filter((x) => !ehDoDono(x)).reduce((s, x) => s + Math.max(0, num(x.q)), 0);
    abono = Math.min(num(material.lote_impedido), abono + deOutroDono);
  }
  const podeSair = Q.qtd(num(material.disponivel) - num(material.lote_impedido) + abono);
  let distribuivel = Math.min(teto, Math.max(0, podeSair));
  if (distribuivel <= EPS) return 0;
  let usado = 0;

  const naFila = await filaDoMaterial(db, materialId, filaOpcoes.filtro);

  for (const c of naFila) {
    if (distribuivel <= EPS) break;
    // eslint-disable-next-line no-await-in-loop
    if (!(await passaNaRegraDoDono(db, material, c))) continue;
    // eslint-disable-next-line no-await-in-loop
    if (await bloqueadaPorValor(db, c)) continue;
    // A falta RELIDA agora (Fase 2 da 74): outra nota ou uma aprovação pode ter reservado no meio.
    // eslint-disable-next-line no-await-in-loop
    const item = await lerItem(db, c.item_id);
    const falta = item ? faltaDoItem(item, item.hold) : 0;
    if (falta <= EPS) continue;
    const q = Math.min(falta, distribuivel);

    let reserva;
    try {
      // eslint-disable-next-line no-await-in-loop
      reserva = await stockService.criarReserva(db, user, {
        material_id: materialId,
        quantidade: q,
        projeto_id: c.projeto_id || null,
        os_id: c.os_id || null, // Etapa 172 (RN-172.05, I3): a reserva da fila grava a OS cadastrada da requisicao
        os_referencia: c.os_referencia || null,
        cliente_id: c.cliente_id || null,
        data_necessidade: c.data_necessidade || null,
        observacoes: rotulos.observacao(c),
      }, {
        sistema: true,
        requisicao_id: Number(c.requisicao_id),
        item_requisicao_id: c.item_id,
        recebimento_id: rotulos.recebimento_id,
        motivo: rotulos.motivo,
      });
    } catch (e) {
      console.warn(rotulos.falhaReserva(c, e));
      continue;
    }

    // RN-09 da 74: a requisição saiu da espera entre a leitura e a reserva (cancelada, excluída) → desfaz.
    // eslint-disable-next-line no-await-in-loop
    const atual = await dbGet(db, 'SELECT status, ativo FROM requisicoes_almoxarifado WHERE id = ?', [c.requisicao_id]);
    if (!atual || Number(atual.ativo ?? 1) === 0 || !STATUS_CANDIDATOS.includes(atual.status)) {
      // eslint-disable-next-line no-await-in-loop
      await liberarSemFalhar(db, user, reserva.id, null, rotulos.saiuDaEspera, rotulos);
      continue;
    }

    // Fase 2 da 74: o hold do item passou do pendente (corrida com outra nota / com a aprovação) → desfaz o excesso.
    let ficou = q;
    // eslint-disable-next-line no-await-in-loop
    const depois = await lerItem(db, c.item_id);
    const excesso = depois ? num(depois.hold) - pendenteDeEntrega(depois) : 0;
    if (excesso > EPS) {
      const devolver = Math.min(excesso, q);
      // eslint-disable-next-line no-await-in-loop
      if (await liberarSemFalhar(db, user, reserva.id, devolver >= q - EPS ? null : devolver,
        rotulos.excessoDesfeito, rotulos)) {
        ficou = q - devolver;
      }
    }
    if (ficou <= EPS) continue;
    distribuivel -= ficou;
    usado += ficou;
    acc.tocadas.add(Number(c.requisicao_id));
    acc.resultado.reservas.push({
      requisicao_id: Number(c.requisicao_id), item_id: c.item_id, material_id: materialId,
      reserva_id: reserva.id, quantidade: ficou,
    });
  }
  return usado;
}

/**
 * Etapa 171 (T2, RN-171.08 + RN-171.12 a, I1) — a distribuicao de um material que chegou por pedido com OS ABERTA, SOB A
 * TRAVA de quem chama: (1) a fila das requisicoes DA OS (Etapa 172: por `os_id` se a requisicao o tem, senao `os_referencia` = numero da OS — `reservaDaOs.requisicaoCasaComOs`)
 * pelo mesmo miolo, com o mesmo teto; (2) o que sobrar vira a reserva da OS (`reservarParaOsSobTrava`: teto pelo livre
 * de caixa, sem expiracao). A fila geral nao leva nada deste material desta nota/liberacao — o que nao coube na reserva
 * da OS (caixa) fica livre.
 */
async function distribuirParaOs(db, user, materialId, teto, rotulos, acc, os, tetoFila = teto) {
  if (!(teto > EPS)) return 0;
  // Etapa 230 (C520, B1513): a fila da OS recebe so o que pode sair — `tetoFila` (o que esta entrada trouxe fora de lote impedido) e o
  // desconto do lote do material, como a fila geral; o resto do teto vira a reserva da OS (a posse da OS sobre o lote bloqueado). Liberar o
  // lote passa a reserva da OS para a fila da OS (`converterReservasDosDestinosNoLoteLiberado`, desde a 335 tambem a do departamento). Ate a 229 a fila levava o teto inteiro sem desconto.
  const usado = await distribuirSemLock(db, user, materialId, Math.min(teto, Math.max(0, tetoFila)), rotulos, acc,
    { filtro: (c) => reservaDaOs.requisicaoCasaComOs({ osId: c.os_id, osReferencia: c.os_referencia }, os), abonoDaOs: os });
  // Etapa 355 (RN-355.01, B1765; C430): o dono que nao bate vira aviso na resposta da nota (`avisos_reserva_os`), nao so o log.
  const avisos = [];
  const r = await reservaDaOs.reservarParaOsSobTrava(db, user, {
    materialId, quantidade: teto - usado, os, recebimentoId: rotulos.recebimento_id, avisos,
  });
  if (avisos.length) {
    if (!acc.resultado.avisos_reserva_os) acc.resultado.avisos_reserva_os = [];
    acc.resultado.avisos_reserva_os.push(...avisos);
  }
  // Etapa 171 (Fase 5): a OS fechou entre a leitura e a reserva — a reserva saiu ja solta e o que ela prendia vai para a fila
  // geral, como a nota faria com a OS fechada desde o comeco (ainda sob a trava de quem chama).
  if (r && r.solta_os_fechada) {
    await distribuirSemLock(db, user, materialId, r.quantidade, rotulos, acc);
    return usado;
  }
  if (r) {
    if (!acc.resultado.reservas_os) acc.resultado.reservas_os = [];
    acc.resultado.reservas_os.push(r);
  }
  return usado;
}

// ── Etapa 332 (RN-PC.18, 1a parte; B136/B1709) — a chegada do item de pedido DIVIDIDO entre destinos (Etapa 324) ────────────────

/** A chave de comparacao do nome de um departamento (a regua da Etapa 331). Etapa 333: mora em `reservaDoSetor` (a aprovacao tambem casa). */
const { chaveDoSetor } = reservaDoSetor;

const ORDEM_DO_TIPO = { os: 0, setor: 1, estoque: 2 };

/**
 * RN-332.02/06 — a cascata de cada item livre da nota cuja linha do pedido tem destinos, na ordem OS (`ordem`) -> departamento
 * (`ordem`) -> estoque geral: o item preenche o que FALTA a cada destino (a parte menos o que as entradas vivas da mesma linha ja lhe
 * deram — `recebimento_itens_destinos_almoxarifado`, gravada aqui na primeira vez e relida na retomada; Fase 5). O que passar da soma
 * dos destinos (excedente autorizado) vai para o estoque geral (B136). Item sem `pedido_item_id`, linha sem destinos ou que sumiu: `padrao`
 * (o caminho de hoje). Lido sob a trava da secao.
 * @returns {Promise<Map<material_id, {os: Map<os_id, q>, setores: Map<nome, q>, livre: number, padrao: number}>>} so os materiais
 *   com pelo menos um item dividido.
 */
async function partesDaDivisao(db, itens) {
  const linhas = [...new Set(itens.map((it) => it.pedido_item_id).filter((x) => x != null))];
  if (!linhas.length) return new Map();
  const porLinha = await destinosPorLinha(db, linhas);
  if (!porLinha) return new Map();
  const planos = new Map();
  const planoDe = (m) => {
    if (!planos.has(m)) planos.set(m, { os: new Map(), setores: new Map(), livre: 0, padrao: 0, dividido: false });
    return planos.get(m);
  };
  for (const it of itens) {
    const plano = planoDe(it.material_id);
    const q = num(it.quantidade);
    const lista = it.pedido_item_id != null ? porLinha.get(Number(it.pedido_item_id)) : null;
    if (!lista || !lista.length) { plano.padrao = Q.qtd(plano.padrao + q); continue; } // eslint-disable-line no-continue
    plano.dividido = true;
    // Fase 5 (achados 1 e 2): a parte do item por destino e gravada na primeira distribuicao e relida na retomada; a primeira conta
    // preenche o que FALTA a cada destino — a parte dele menos o que as entradas VIVAS da mesma linha ja lhe deram (as com o estorno
    // CONCLUIDO, `estornoConcluidoSql`, nao contam). Etapa 334: o item com inspecao grava a parte de cada LIBERACAO (`partesDaLiberacao`)
    // e passa a contar aqui; ate a 333 dizia "as com inspecao nunca gravam".
    // eslint-disable-next-line no-await-in-loop
    let partes = await dbAll(db, `SELECT tipo, os_id, setor, quantidade FROM recebimento_itens_destinos_almoxarifado
      WHERE recebimento_item_id = ? ORDER BY id`, [it.id]);
    if (!partes.length) {
      // eslint-disable-next-line no-await-in-loop
      const dado = await dadoDaLinha(db, it.pedido_item_id, it.id);
      partes = repartirNaCascata(lista, dado, q);
      // eslint-disable-next-line no-await-in-loop
      await gravarPartes(db, it.id, partes);
    }
    somarNoPlano(plano, partes);
  }
  for (const [m, p] of planos) if (!p.dividido) planos.delete(m);
  return planos;
}

/** Os destinos de cada linha do pedido (`itens_pedido_compra_destinos`), na ordem OS -> departamento -> estoque. null sem a tabela. */
async function destinosPorLinha(db, linhas) {
  let destinos;
  try {
    destinos = await dbAll(db, `SELECT item_id, tipo, os_id, setor, quantidade, ordem, id FROM itens_pedido_compra_destinos
      WHERE item_id IN (${linhas.map(() => '?').join(',')})`, linhas);
  } catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
    return null;
  }
  const porLinha = new Map();
  for (const d of destinos) {
    const k = Number(d.item_id);
    if (!porLinha.has(k)) porLinha.set(k, []);
    porLinha.get(k).push(d);
  }
  for (const lista of porLinha.values()) {
    lista.sort((a, b) => (ORDEM_DO_TIPO[a.tipo] - ORDEM_DO_TIPO[b.tipo]) || (num(a.ordem) - num(b.ordem)) || (a.id - b.id));
  }
  return porLinha;
}

/**
 * O que as entradas VIVAS da linha do pedido ja deram a cada destino (`destino_id` -> q), pelas partes gravadas. `semItemId`: o item que
 * esta repartindo agora fica de fora (a chegada — a parte dele ainda nao existe); a liberacao (Etapa 334) passa null — as liberacoes
 * anteriores do MESMO item contam (RN-334.03).
 */
async function dadoDaLinha(db, pedidoItemId, semItemId) {
  const dados = await dbAll(db, `SELECT rd.destino_id, COALESCE(SUM(rd.quantidade), 0) AS q
    FROM recebimento_itens_destinos_almoxarifado rd
    JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = rd.recebimento_item_id
    LEFT JOIN movimentacoes_almoxarifado mv ON mv.id = ri.movimentacao_entrada_id
    WHERE ri.pedido_item_id = ? AND ri.id <> ? AND rd.destino_id IS NOT NULL
      AND (mv.id IS NULL OR NOT ${estornoConcluidoSql('mv')})
    GROUP BY rd.destino_id`, [pedidoItemId, semItemId == null ? -1 : semItemId]);
  return new Map(dados.map((d) => [Number(d.destino_id), num(d.q)]));
}

/** A cascata: `q` preenche o que falta a cada destino da `lista` (parte - dado), na ordem; o que sobrar e excedente (livre). */
function repartirNaCascata(lista, dado, q) {
  let resta = q;
  const partes = [];
  for (const d of lista) {
    if (resta <= EPS) break;
    const p = Q.qtd(Math.min(resta, Math.max(0, num(d.quantidade) - (dado.get(Number(d.id)) || 0))));
    if (!(p > EPS)) continue; // eslint-disable-line no-continue
    partes.push({ destino_id: d.id, tipo: d.tipo, os_id: d.os_id, setor: d.setor, quantidade: p });
    resta = Q.qtd(resta - p);
  }
  if (resta > EPS) partes.push({ destino_id: null, tipo: 'excedente', os_id: null, setor: null, quantidade: resta });
  return partes;
}

async function gravarPartes(db, itemId, partes) {
  for (const p of partes) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db, `INSERT INTO recebimento_itens_destinos_almoxarifado (recebimento_item_id, destino_id, tipo, os_id, setor, quantidade)
      VALUES (?, ?, ?, ?, ?, ?)`, [itemId, p.destino_id, p.tipo, p.os_id, p.setor, p.quantidade]);
  }
}

/**
 * Etapa 333 (RN-333.14): o ajuste da separacao grava -q/+q na parte do item — soma por destino antes de usar (a retomada nao le o -q
 * como "nada" e o +q como parte nova). Acumula no `plano` (os/setores/livre).
 */
function somarNoPlano(plano, partes) {
  const somadas = new Map();
  for (const d of partes) {
    const k = `${d.tipo}|${d.os_id == null ? '' : Number(d.os_id)}|${d.setor == null ? '' : String(d.setor).trim()}`;
    if (!somadas.has(k)) somadas.set(k, { ...d, quantidade: 0 });
    somadas.get(k).quantidade = Q.qtd(somadas.get(k).quantidade + num(d.quantidade));
  }
  for (const d of somadas.values()) {
    const parte = num(d.quantidade);
    if (!(parte > EPS)) continue; // eslint-disable-line no-continue
    if (d.tipo === 'os' && d.os_id != null) {
      plano.os.set(Number(d.os_id), Q.qtd((plano.os.get(Number(d.os_id)) || 0) + parte));
    } else if (d.tipo === 'setor' && d.setor) {
      plano.setores.set(String(d.setor).trim(), Q.qtd((plano.setores.get(String(d.setor).trim()) || 0) + parte));
    } else {
      plano.livre = Q.qtd(plano.livre + parte);
    }
  }
}

/**
 * Etapa 334 (RN-334.02 a .05; B136) — a LIBERACAO da inspecao (o aprovado) ou da NC (o reprovado aceito) de um item cuja linha do pedido e
 * DIVIDIDA: reparte `quantidade` na cascata da chegada (OS -> departamento -> estoque; o que falta a cada destino, contando as entradas
 * vivas da linha E as liberacoes anteriores deste item), GRAVA a parte desta liberacao (a nota seguinte a conta) e devolve o plano dela
 * (`{ os, setores, livre, padrao: 0 }`). null quando o item nao existe, nao e deste material, nao tem linha do pedido ou a linha nao tem
 * destinos (RN-334.01: o caminho de hoje). SOB A TRAVA do material (quem chama segura — a da inspecao/NC).
 */
async function partesDaLiberacao(db, recebimentoItemId, materialId, quantidade) {
  if (!recebimentoItemId || !(num(quantidade) > EPS)) return null;
  const it = await dbGet(db, 'SELECT id, material_id, pedido_item_id FROM recebimentos_material_itens_almoxarifado WHERE id = ?',
    [recebimentoItemId]);
  if (!it || it.pedido_item_id == null || Number(it.material_id) !== Number(materialId)) return null;
  const porLinha = await destinosPorLinha(db, [it.pedido_item_id]);
  const lista = porLinha && porLinha.get(Number(it.pedido_item_id));
  if (!lista || !lista.length) return null;
  const partes = repartirNaCascata(lista, await dadoDaLinha(db, it.pedido_item_id, null), num(quantidade));
  await gravarPartes(db, it.id, partes);
  const plano = { os: new Map(), setores: new Map(), livre: 0, padrao: 0, dividido: true };
  somarNoPlano(plano, partes);
  return plano;
}

/**
 * RN-332.08 — o que ESTA nota ja reservou deste material para cada destino (retomada), pela quantidade ORIGINAL (a movimentacao
 * RESERVA): a reserva da OS (MANUAL + `os_id`), a do departamento (MANUAL + `setor_destino`) e as de requisicao da nota, cada uma
 * para o primeiro destino que a requisicao casa (a OS — `requisicaoCasaComOs` —, senao o departamento — `departamento`). As de
 * requisicao que nao casam com nenhum ficam com a fila geral (sem desconto, como hoje).
 */
async function jaDaNotaPorDestino(db, recebimentoId, materialId, osAbertas, setores) {
  const linhas = await dbAll(db, `SELECT rs.origem, rs.os_id AS rs_os_id, rs.setor_destino,
      COALESCE((SELECT SUM(mv.quantidade) FROM movimentacoes_almoxarifado mv WHERE mv.reserva_id = rs.id AND mv.tipo = 'RESERVA'),
        rs.quantidade) AS q,
      r.os_id, r.os_referencia, r.departamento
    FROM reservas_material_almoxarifado rs LEFT JOIN requisicoes_almoxarifado r ON r.id = rs.requisicao_id
    WHERE rs.recebimento_id = ? AND rs.material_id = ?`, [recebimentoId, materialId]);
  const porOs = new Map();
  const porSetor = new Map();
  const somar = (mapa, k, q) => mapa.set(k, (mapa.get(k) || 0) + num(q));
  const chaves = new Map([...setores].map((s) => [chaveDoSetor(s), s]));
  for (const l of linhas) {
    if (l.origem === 'MANUAL') {
      if (l.setor_destino != null) somar(porSetor, l.setor_destino, l.q);
      else if (l.rs_os_id != null) somar(porOs, Number(l.rs_os_id), l.q);
      continue; // eslint-disable-line no-continue
    }
    const os = osAbertas.find((o) => reservaDaOs.requisicaoCasaComOs({ osId: l.os_id, osReferencia: l.os_referencia }, o));
    if (os) { somar(porOs, os.id, l.q); continue; } // eslint-disable-line no-continue
    const setor = chaves.get(chaveDoSetor(l.departamento));
    if (l.departamento && setor) somar(porSetor, setor, l.q);
  }
  return { porOs, porSetor };
}

/**
 * RN-332.04 (+ Fase 2, achado 1) — a parte de um departamento ATIVO, sob a trava de quem chama: (1) a fila das requisicoes DESSE
 * departamento (`requisicoes_almoxarifado.departamento`, sem caixa/acento) pelo mesmo miolo, com o teto do que pode sair; (2) o resto vira
 * a reserva do departamento (`reservaDoSetor.reservarParaSetorSobTrava`: teto livre de caixa, sem expiracao). Sem a fila primeiro, a
 * requisicao do departamento que ja esperava ficava sem o material que hoje a fila geral lhe daria.
 * @returns {Promise<{usado: number, sobra: number}>} `usado` = o que a fila levou; `sobra` = o que nao virou reserva (vai ao livre).
 */
async function distribuirParaSetor(db, user, { materialId, teto, tetoFila, setor, recebimentoId, rotulos, acc }) {
  if (!(teto > EPS)) return { usado: 0, sobra: 0 };
  const chave = chaveDoSetor(setor);
  // Etapa 337 (RN-337.01): com o abono do departamento (a reserva dele sobre outro lote impedido nao conta duas vezes); o teto da fila
  // continua `tetoFila` (RN-337.02).
  const usado = await distribuirSemLock(db, user, materialId, Math.min(teto, Math.max(0, tetoFila)), rotulos, acc,
    { filtro: (c) => !!c.departamento && chaveDoSetor(c.departamento) === chave, abonoDoSetor: setor });
  const resto = Q.qtd(teto - usado);
  const r = resto > EPS
    ? await reservaDoSetor.reservarParaSetorSobTrava(db, user, { materialId, quantidade: resto, setor, recebimentoId })
    : null;
  if (r) {
    if (!acc.resultado.reservas_setor) acc.resultado.reservas_setor = [];
    acc.resultado.reservas_setor.push(r);
  }
  return { usado, sobra: Q.qtd(resto - (r ? num(r.quantidade) : 0)) };
}

/**
 * Etapa 333 (Fase 2, achado A2; RN-333.21) — o AJUSTE DA SEPARACAO passou `teto` a um destino (OS ou departamento) de um item dividido:
 * a FILA desse destino (as requisicoes dele que ja esperavam) leva primeiro, pelo mesmo miolo da chegada (teto = o que pode sair; abono da
 * OS); o resto vira a reserva do destino (quem chama). Sem isto a requisicao aprovada antes do ajuste continuava esperando — nenhuma porta
 * reserva de novo uma requisicao ja aprovada. SOB A TRAVA do material (quem chama segura); o recalculo do status vai para `pendencia`
 * (`concluirPendencia` depois de soltar). A reserva da fila leva a marca da nota (o estorno da nota a solta como a da chegada).
 * @returns {Promise<{usado: number, reservas: Array<{requisicao_id, item_id, reserva_id, quantidade}>}>}
 */
async function distribuirAjusteParaDestinoSobTrava(db, user, { materialId, teto, destino, recebimentoId, recNumero, pendencia }) {
  if (!trava.travado(materialId)) throw erroSemTrava(materialId);
  const para = destino.tipo === 'os' ? `a OS ${destino.numero_os}` : `o departamento ${destino.setor}`;
  const onde = `no ajuste da separação para ${para}`;
  const rotulos = {
    recebimento_id: recebimentoId ? Number(recebimentoId) : null,
    observacao: (c) => `Reserva ${onde} — recebimento ${recNumero} — requisição ${c.numero}`,
    motivo: `Reserva ${onde} — recebimento ${recNumero}`,
    falhaReserva: (c, e) => `[almoxarifado-reservas] Falha ao reservar ${onde} o item ${c.item_id} da requisição ${c.requisicao_id}: ${e.message}`,
    motivoDesfazer: `Liberação de reserva ${onde} desfeita`,
    falhaDesfazer: (reservaId, e) => `[almoxarifado-reservas] Falha ao desfazer a reserva ${reservaId} ${onde}: ${e.message}`,
    saiuDaEspera: `Requisição saiu da espera durante a reserva ${onde}`,
    excessoDesfeito: `Reserva ${onde} acima do pendente — excesso desfeito`,
    falhaRecalculo: (id, e) => `[almoxarifado-reservas] recalculo do status apos o ajuste da separacao falhou (requisicao ${id}): ${e.message}`,
  };
  const acc = { tocadas: new Set(), resultado: { reservas: [], status: [] } };
  const chave = chaveDoSetor(destino.setor);
  const filaOpcoes = destino.tipo === 'os'
    ? { filtro: (c) => reservaDaOs.requisicaoCasaComOs({ osId: c.os_id, osReferencia: c.os_referencia },
      { id: destino.os_id, numero_os: destino.numero_os }), abonoDaOs: { id: destino.os_id } }
    // Etapa 337 (RN-337.03): o abono do departamento, como a OS ja tinha (B1516).
    : { filtro: (c) => !!c.departamento && !!chave && chaveDoSetor(c.departamento) === chave, abonoDoSetor: destino.setor };
  let usado = 0;
  try {
    usado = await distribuirSemLock(db, user, materialId, teto, rotulos, acc, filaOpcoes);
  } finally {
    if (pendencia) pendencia.distribuicoes.push({ acc, rotulos });
  }
  return { usado: Q.qtd(usado), reservas: acc.resultado.reservas };
}

/**
 * RN-332.02 a .08 — um material da nota com item dividido, SOB A TRAVA de quem chama. As OS (a de cada destino e, com o que nao e
 * dividido — `padrao` —, a OS aberta do cabecalho, como hoje), depois os departamentos, depois a fila geral com o livre. Cada destino
 * desconta o que esta nota ja reservou para ele (RN-332.08). OS fechada e departamento desativado/inexistente mandam a parte para o
 * livre (RN-332.07). O que pode sair fora de lote impedido (`livreFora`) e o teto das FILAS, repartido na mesma ordem (B1454: a fila
 * nao leva saldo de outra entrada); as reservas de OS/departamento podem ficar sobre o lote impedido (a posse, B1513).
 */
async function distribuirDividido(db, user, {
  materialId, livreTotal, livreFora, plano, osCabecalho, recebimentoId, rotulos, acc, semRetomada = false,
}) {
  let livre = plano.livre;
  const partesOs = new Map(plano.os);
  if (plano.padrao > EPS) {
    if (osCabecalho) partesOs.set(osCabecalho.id, Q.qtd((partesOs.get(osCabecalho.id) || 0) + plano.padrao));
    else livre = Q.qtd(livre + plano.padrao);
  }
  const osAbertas = [];
  for (const [osId, q] of partesOs) {
    // eslint-disable-next-line no-await-in-loop
    const os = osCabecalho && osCabecalho.id === osId ? osCabecalho : await reservaDaOs.osAbertaPorId(db, osId);
    if (os) osAbertas.push({ ...os, parte: q });
    else livre = Q.qtd(livre + q);
  }
  const setoresAtivos = [];
  for (const [setor, q] of plano.setores) {
    // eslint-disable-next-line no-await-in-loop
    if (await reservaDoSetor.setorAtivo(db, setor)) setoresAtivos.push({ setor, parte: q });
    else livre = Q.qtd(livre + q);
  }
  // Etapa 334 (RN-334.07): a liberacao da inspecao/NC nao tem retomada (a decisao e reivindicada uma vez) — as reservas que a chegada ou
  // a liberacao anterior da MESMA nota ja fizeram para o destino nao sao desta liberacao e nao descontam.
  const ja = semRetomada ? { porOs: new Map(), porSetor: new Map() }
    : await jaDaNotaPorDestino(db, recebimentoId, materialId, osAbertas, setoresAtivos.map((s) => s.setor));
  // O teto geral: o que a nota trouxe livre deste material (a cascata nunca passa disso).
  let resta = Q.qtd(livreTotal);
  let foraRestante = Q.qtd(livreFora);
  for (const os of osAbertas) {
    const teto = Q.qtd(Math.min(resta, Math.max(0, os.parte - (ja.porOs.get(os.id) || 0))));
    resta = Q.qtd(resta - Math.max(0, Math.min(resta, os.parte)));
    if (!(teto > EPS)) continue; // eslint-disable-line no-continue
    // eslint-disable-next-line no-await-in-loop
    const usado = await distribuirParaOs(db, user, materialId, teto, rotulos, acc, { id: os.id, numero_os: os.numero_os },
      Math.min(teto, foraRestante));
    foraRestante = Q.qtd(Math.max(0, foraRestante - usado));
  }
  for (const s of setoresAtivos) {
    const teto = Q.qtd(Math.min(resta, Math.max(0, s.parte - (ja.porSetor.get(s.setor) || 0))));
    resta = Q.qtd(resta - Math.max(0, Math.min(resta, s.parte)));
    if (!(teto > EPS)) continue; // eslint-disable-line no-continue
    // eslint-disable-next-line no-await-in-loop
    const { usado, sobra } = await distribuirParaSetor(db, user, {
      materialId, teto, tetoFila: Math.min(teto, foraRestante), setor: s.setor, recebimentoId, rotulos, acc,
    });
    foraRestante = Q.qtd(Math.max(0, foraRestante - usado));
    livre = Q.qtd(livre + sobra);
  }
  const tetoLivre = Q.qtd(Math.min(livre, foraRestante));
  if (tetoLivre > EPS) await distribuirSemLock(db, user, materialId, tetoLivre, rotulos, acc);
}

/**
 * Etapa 75 (T1) — os textos da liberação pela inspeção ou pela não conformidade (contrato do plano). O
 * documento entra no texto de log (a inspeção não tem número: vai o id; a NC vai pelo número).
 */
function rotulosDaOsEncerrada(ctx, recNumero) {
  const os = ctx.documento_numero || `#${ctx.documento_id}`;
  const onde = `na liberação da OS ${os} encerrada`;
  return {
    recebimento_id: ctx.recebimento_id ? Number(ctx.recebimento_id) : null,
    observacao: (c) => `Reserva ${onde} — recebimento ${recNumero} — requisição ${c.numero}`,
    motivo: `Reserva ${onde} — recebimento ${recNumero}`,
    falhaReserva: (c, e) => `[almoxarifado-reservas] Falha ao reservar ${onde} o item ${c.item_id} da requisição ${c.requisicao_id}: ${e.message}`,
    motivoDesfazer: `Liberação de reserva ${onde} desfeita`,
    falhaDesfazer: (reservaId, e) => `[almoxarifado-reservas] Falha ao desfazer a reserva ${reservaId} ${onde}: ${e.message}`,
    saiuDaEspera: `Requisição saiu da espera durante a reserva ${onde}`,
    excessoDesfeito: `Reserva ${onde} acima do pendente — excesso desfeito`,
    falhaRecalculo: (id, e) => `[almoxarifado-reservas] recalculo do status apos a reserva na liberacao falhou (${ctx.origem} ${ctx.documento_id}, requisicao ${id}): ${e.message}`,
  };
}

function rotulosDaLiberacao(ctx, recNumero) {
  // Etapa 171 (RN-171.09, I7): a OS encerrada que soltou a compra dela redistribui por esta porta (osEncerradaService, com
  // `documento_numero` = numero da OS). Antes caia no ramo da inspecao — a reserva da fila dizia "Reserva na liberação da
  // inspeção — recebimento X" sem inspecao nenhuma.
  if (ctx.origem === 'OS_ENCERRADA') return rotulosDaOsEncerrada(ctx, recNumero);
  const ehNc = ctx.origem === 'NAO_CONFORMIDADE';
  const nc = ctx.documento_numero || ctx.documento_id;
  const onde = ehNc ? `na liberação da não conformidade ${nc}` : `na liberação da inspeção ${ctx.documento_id}`;
  const ondeCurto = ehNc ? `na liberação da não conformidade ${nc}` : 'na liberação da inspeção';
  return {
    recebimento_id: ctx.recebimento_id ? Number(ctx.recebimento_id) : null,
    observacao: ehNc
      ? (c) => `Reserva na liberação da não conformidade ${nc} — requisição ${c.numero}`
      : (c) => `Reserva na liberação da inspeção — recebimento ${recNumero} — requisição ${c.numero}`,
    motivo: ehNc ? `Reserva na liberação da não conformidade ${nc}` : `Reserva na liberação da inspeção — recebimento ${recNumero}`,
    falhaReserva: (c, e) => `[almoxarifado-reservas] Falha ao reservar ${onde} o item ${c.item_id} da requisição ${c.requisicao_id}: ${e.message}`,
    motivoDesfazer: `Liberação de reserva ${ondeCurto} desfeita`,
    falhaDesfazer: (reservaId, e) => `[almoxarifado-reservas] Falha ao desfazer a reserva ${reservaId} ${onde}: ${e.message}`,
    saiuDaEspera: `Requisição saiu da espera durante a reserva ${ondeCurto}`,
    excessoDesfeito: `Reserva ${ondeCurto} acima do pendente — excesso desfeito`,
    falhaRecalculo: (id, e) => `[almoxarifado-reservas] recalculo do status apos a reserva na liberacao falhou (${ctx.origem} ${ctx.documento_id}, requisicao ${id}): ${e.message}`,
  };
}

/**
 * Etapa 75 (T1, C126) — o que a inspeção aprovou (ou a NC aceitou) é reservado para quem esperava, pelo
 * mesmo miolo da chegada (D2/B384), com o teto desta decisão: `min(quantidade liberada, disponível agora)`
 * (D3/B385 — nunca saldo de ajuste). A reserva é marcada com a nota (D4/B386): o estorno da entrada depois
 * da inspeção a solta pela B374. O dono é quem decidiu, com `sistema: true` (D6/B388 — a QUALIDADE não
 * tem `reservar`).
 * @param {object} ctx { origem: 'INSPECAO'|'NAO_CONFORMIDADE', documento_id, documento_numero, material_id,
 *   quantidade, recebimento_id, lote_id? } — Etapa 229 (B1509): `lote_id` = o lote do item liberado; impedido agora e sem
 *   OS aberta, nada e distribuido e o resultado ganha `lote_impedido: { id, codigo }`.
 * @param {object} [resultado] acumulador preenchido no lugar (Fase 2: quem chama vê o parcial se lançar).
 * @param {object} [opcoes] Etapa 91 (T0, D7/B425): `{ sobTrava, pendencia }`.
 *   - sem `sobTrava`: pega a trava do material e le o teto (`min(quantidade, disponivel)`) DENTRO dela —
 *     ate a 91 era lido FORA (achado da Fase 0 da 91: uma aprovacao no meio fazia o teto dar 0 e a
 *     distribuicao nem chegava a trava); depois de soltar, recalcula. Retorno inalterado.
 *   - com `sobTrava`: quem chama ja segura a trava do material (L1 se nao); le o teto, distribui, registra
 *     o recalculo em `opcoes.pendencia` e NAO recalcula.
 * @returns {Promise<{reservas: Array, status: Array}>} Lança só em erro fora do try por item — e, mesmo então,
 *   o status das requisições já tocadas é recalculado antes de relançar.
 */
async function reservarLiberacaoParaQuemEspera(db, user, ctx, resultado = { reservas: [], status: [] }, opcoes = {}) {
  const quantidade = num(ctx && ctx.quantidade);
  if (!(quantidade > EPS) || !ctx.material_id) return resultado;
  const sobTrava = !!(opcoes && opcoes.sobTrava);
  const pend = sobTrava ? opcoes.pendencia : novaPendencia();
  const distribuir = async () => {
    if (sobTrava && !trava.travado(ctx.material_id)) throw erroSemTrava(ctx.material_id);
    const material = await dbGet(db, `SELECT id, ${disponivelSql()} AS disponivel FROM materiais_almoxarifado WHERE id = ?`, [ctx.material_id]);
    if (!material) return;
    const rec = ctx.recebimento_id
      ? await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [ctx.recebimento_id])
      : null;
    const teto = Math.min(quantidade, Math.max(0, num(material.disponivel)));
    const rotulos = rotulosDaLiberacao(ctx, rec ? rec.numero : ctx.recebimento_id);
    const acc = { tocadas: new Set(), resultado };
    if (pend) pend.distribuicoes.push({ acc, rotulos });
    // Etapa 171 (T2, RN-171.08, I4): a inspecao que aprova e a NC que aceita, de nota de pedido com OS ABERTA, servem a
    // fila da OS e reservam o resto para ela. Sem desconto da I3: a decisao e reivindicada uma vez (nao ha retomada), e
    // a NC que aceita depois de uma inspecao do mesmo recebimento/material libera quantidade NOVA.
    // Etapa 332 (Fase 2, achado 4): a OS que fechou soltou a compra dela — a de um DESTINO de item dividido (Etapa 324) nao e a do
    // cabecalho, e o que ela soltou ia virar reserva da OS do cabecalho. A OS encerrada redistribui sempre para a fila geral (a do
    // cabecalho fechada ja dava `null` aqui).
    const os = rotulos.recebimento_id && ctx.origem !== 'OS_ENCERRADA'
      ? await reservaDaOs.osAbertaDoRecebimento(db, rotulos.recebimento_id) : null;
    // Etapa 229 (C519, B1509): o que foi liberado esta no lote do item (`ctx.lote_id`). Com esse lote impedido AGORA (bloqueado,
    // reprovado ou vencido sem liberacao; so com controle de lote — B1371), lido aqui, sob a trava (mudar o status do lote pega a
    // mesma trava desde a 220), a liberacao nao distribui nada: o livre que o miolo veria e de OUTRA entrada (D4 da 74). As pecas vao
    // para quem espera quando o lote for liberado (Etapa 220). Sem `lote_id`: como hoje.
    const impedido = ctx.lote_id ? await loteDoItemImpedidoAgora(db, ctx.lote_id, material.id) : null;
    if (impedido) resultado.lote_impedido = impedido;
    // Etapa 334 (RN-334.02 a .08; B136): o item liberado vem de uma linha de pedido DIVIDIDA (Etapa 324) -> a cascata da chegada (332) com a
    // quantidade LIBERADA: OS -> departamento -> livre, o que falta a cada destino, a parte gravada (a nota seguinte a conta). Teto = o de
    // hoje; as filas so com o que pode sair (lote impedido: 0 — as reservas de OS/departamento ficam, a posse, como na chegada). Sem
    // retomada. A OS encerrada nao passa o item (redistribui como hoje). Lido e gravado sob a trava desta secao (RN-334.10).
    const plano = ctx.recebimento_item_id && rotulos.recebimento_id && ctx.origem !== 'OS_ENCERRADA'
      ? await partesDaLiberacao(db, ctx.recebimento_item_id, material.id, quantidade) : null;
    if (plano) {
      await distribuirDividido(db, user, {
        materialId: material.id, livreTotal: teto, livreFora: impedido ? 0 : teto, plano, osCabecalho: os,
        recebimentoId: rotulos.recebimento_id, rotulos, acc, semRetomada: true,
      });
      return;
    }
    if (os) {
      // Etapa 230 (C520, B1513): com o lote do item impedido, a fila da OS nao recebe nada e a liberacao inteira vai para a reserva da OS
      // (antes, B1510, a fila da OS levava o teto sem o desconto). Liberar o lote a passa para a requisicao da OS (B1514).
      await distribuirParaOs(db, user, material.id, teto, rotulos, acc, os, impedido ? 0 : teto);
      return;
    }
    if (impedido) return;
    await distribuirSemLock(db, user, material.id, teto, rotulos, acc);
  };
  if (sobTrava) {
    await distribuir();
    return resultado;
  }
  try {
    await trava.comLockDoMaterial(ctx.material_id, distribuir);
  } finally {
    await concluirPendencia(db, user, pend);
  }
  return resultado;
}

// ── Etapa 220 (C480, B1462-B1464, B1467) — liberar o lote reserva para quem esperava ─────────────────────────────────────────────

/** O lote esta impedido AGORA (bloqueado, reprovado ou vencido sem liberacao) num material com controle de lote? Le sob a trava. */
async function loteImpedidoAgora(db, loteId) {
  const r = await dbGet(db, `SELECT CASE WHEN ${predicadoLoteImpedidoSql('lt')} THEN 1 ELSE 0 END AS imp
    FROM lotes_almoxarifado lt JOIN materiais_almoxarifado m ON m.id = lt.material_id AND COALESCE(m.controle_lote, 0) = 1
    WHERE lt.id = ?`, [loteId]);
  return !!(r && Number(r.imp) === 1);
}

/**
 * Etapa 229 (B1509) — o lote do item liberado pela inspecao/NC, se esta impedido AGORA num material com controle de lote e e deste
 * material: `{ id, codigo }`; senao `null`. A mesma regua da `loteImpedidoAgora`. Le sob a trava de quem chama.
 */
async function loteDoItemImpedidoAgora(db, loteId, materialId) {
  const r = await dbGet(db, `SELECT lt.id, lt.codigo FROM lotes_almoxarifado lt
    JOIN materiais_almoxarifado m ON m.id = lt.material_id AND COALESCE(m.controle_lote, 0) = 1
    WHERE lt.id = ? AND lt.material_id = ? AND ${predicadoLoteImpedidoSql('lt')}`, [loteId, materialId]);
  return r ? { id: Number(r.id), codigo: r.codigo } : null;
}

function rotulosDoLoteLiberado(lote, recebimentoId) {
  const onde = `na liberação do lote ${lote.codigo}`;
  return {
    recebimento_id: recebimentoId,
    observacao: (c) => `Reserva ${onde} — requisição ${c.numero}`,
    motivo: `Reserva ${onde}`,
    falhaReserva: (c, e) => `[almoxarifado-reservas] Falha ao reservar ${onde} o item ${c.item_id} da requisição ${c.requisicao_id}: ${e.message}`,
    motivoDesfazer: `Liberação de reserva ${onde} desfeita`,
    falhaDesfazer: (reservaId, e) => `[almoxarifado-reservas] Falha ao desfazer a reserva ${reservaId} ${onde}: ${e.message}`,
    saiuDaEspera: `Requisição saiu da espera durante a reserva ${onde}`,
    excessoDesfeito: `Reserva ${onde} acima do pendente — excesso desfeito`,
    falhaRecalculo: (id, e) => `[almoxarifado-reservas] recalculo do status apos a reserva ${onde} falhou (requisicao ${id}): ${e.message}`,
  };
}

let seqLiberacaoDoLote = 0;

/**
 * Etapa 230 (C520, B1514); Etapa 335 (RN-335.02 a .10; B136) — SOB A TRAVA do material (quem chama: `reservarLoteLiberadoSobTrava`). O
 * lote liberado veio das notas `notas` (ids, a mais nova primeiro). A POSSE que a chegada (232/332) ou a liberacao da inspecao/NC (334,
 * RN-334.08) deixou sobre o lote bloqueado — as reservas ATIVA MANUAL com a marca de uma dessas notas e deste material, da OS (`os_id`: a
 * do cabecalho, Etapa 230, e desde a 335 a de cada DESTINO de item dividido) e do DEPARTAMENTO (`setor_destino`, desde a 335) — passa a
 * requisicao desse destino que espera. Dois passos: todas as OS, depois todos os departamentos (RN-335.04, a ordem da cascata); em cada
 * passo, nota a nota, cada destino pela ordem da primeira reserva. O teto e UM SO para todos (`livre` do lote; cada destino leva no maximo o
 * que os anteriores deixaram). Ate a 334 so a OS do cabecalho (`osAbertaDoRecebimento`) era convertida: a requisicao da OS de destino e a
 * do departamento, ja aprovadas, continuavam esperando com o lote liberado.
 * @returns {Promise<number>} o que foi para as filas dos destinos.
 */
async function converterReservasDosDestinosNoLoteLiberado(db, user, lote, notas, livre, acc) {
  if (!(livre > EPS) || !notas.length) return 0;
  const porNota = [];
  for (const recebimentoId of notas) {
    // eslint-disable-next-line no-await-in-loop
    const linhas = await dbAll(db, `SELECT id, os_id, setor_destino, quantidade - COALESCE(quantidade_utilizada, 0) AS saldo
      FROM reservas_material_almoxarifado
      WHERE status = 'ATIVA' AND origem = 'MANUAL' AND recebimento_id = ? AND material_id = ?
        AND (os_id IS NOT NULL OR setor_destino IS NOT NULL)
      ORDER BY id`, [recebimentoId, lote.material_id]);
    const destinos = new Map();
    for (const l of linhas) {
      const k = l.setor_destino != null ? `s:${l.setor_destino}` : `o:${Number(l.os_id)}`;
      if (!destinos.has(k)) {
        destinos.set(k, l.setor_destino != null
          ? { tipo: 'setor', setor: l.setor_destino, linhas: [] } : { tipo: 'os', osId: Number(l.os_id), linhas: [] });
      }
      destinos.get(k).linhas.push(l);
    }
    porNota.push({ recebimentoId, destinos: [...destinos.values()] });
  }
  let usado = 0;
  for (const tipo of ['os', 'setor']) {
    for (const n of porNota) {
      for (const d of n.destinos) {
        if (d.tipo !== tipo) continue; // eslint-disable-line no-continue
        const resta = Q.qtd(livre - usado);
        if (resta <= EPS) return usado;
        // eslint-disable-next-line no-await-in-loop
        usado = Q.qtd(usado + await converterUmDestino(db, user, lote, n.recebimentoId, resta, d, acc));
      }
    }
  }
  return usado;
}

/**
 * Um destino com posse sobre o lote liberado (RN-335.02/03/05/08): a fila DESSE destino (a OS — `requisicaoCasaComOs`, com o abono da OS,
 * B1516; o departamento — `chaveDoSetor`, com o abono do departamento, RN-335.09) soma a falta; sem falta nada e solto. Solta ate
 * `min(teto, falta)` das reservas do destino desta nota, distribui pelo miolo (a reserva da requisicao leva a marca da nota) e recria a sobra
 * COMO ERA (`recriarReservaDaOs` / `recriarReservaDoSetor`, a marca da nota). A parte gravada do item (`recebimento_itens_destinos_
 * almoxarifado`) nao muda: o destino e o mesmo (RN-335.06). Liberar e recriar nao pegam trava (dentro da secao rodam direto).
 */
async function converterUmDestino(db, user, lote, recebimentoId, teto, d, acc) {
  let os = null;
  let filaOpcoes;
  let nome;
  if (d.tipo === 'os') {
    os = await reservaDaOs.osAbertaPorId(db, d.osId);
    if (!os) return 0; // a OS fechada solta a reserva dela pelo encerramento (Etapa 171)
    filaOpcoes = { filtro: (c) => reservaDaOs.requisicaoCasaComOs({ osId: c.os_id, osReferencia: c.os_referencia }, os), abonoDaOs: os };
    nome = `da OS ${os.numero_os}`;
  } else {
    const chave = chaveDoSetor(d.setor);
    if (!chave) return 0;
    filaOpcoes = { filtro: (c) => !!c.departamento && chaveDoSetor(c.departamento) === chave, abonoDoSetor: d.setor };
    nome = `do departamento ${d.setor}`;
  }
  const falta = (await filaDoMaterial(db, lote.material_id, filaOpcoes.filtro)).reduce((s, c) => s + faltaDoItem(c, c.hold), 0);
  if (!(falta > EPS)) return 0;
  const motivo = d.tipo === 'os'
    ? `Reserva da OS ${os.numero_os} passada à requisição da OS na liberação do lote ${lote.codigo}`
    : `Reserva do departamento ${d.setor} passada à requisição do departamento na liberação do lote ${lote.codigo}`;
  let resta = Q.qtd(Math.min(teto, falta));
  let solto = 0;
  for (const l of d.linhas) {
    if (resta <= EPS) break;
    const q = Q.qtd(Math.min(num(l.saldo), resta));
    if (!(q > EPS)) continue; // eslint-disable-line no-continue
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, l.id, q >= num(l.saldo) - EPS ? null : q, {
        statusFinal: 'LIBERADA', motivo, motivoMovimentacao: motivo,
      });
    } catch (e) {
      console.warn(`[almoxarifado-reservas] Falha ao passar a reserva ${nome} ${l.id} na liberacao do lote ${lote.codigo}: ${e.message}`);
      break;
    }
    resta = Q.qtd(resta - q);
    solto = Q.qtd(solto + q);
  }
  if (!(solto > EPS)) return 0;
  const usado = await distribuirSemLock(db, user, lote.material_id, solto, rotulosDoLoteLiberado(lote, recebimentoId), acc, filaOpcoes);
  const sobra = Q.qtd(solto - usado);
  if (sobra > EPS) {
    if (d.tipo === 'os') {
      await reservaDaOs.recriarReservaDaOs(db, user, {
        material_id: lote.material_id, quantidade: sobra, os_id: os.id, numero_os: os.numero_os, recebimento_id: recebimentoId,
      }, `não coube na requisição da OS na liberação do lote ${lote.codigo}`);
    } else {
      await reservaDoSetor.recriarReservaDoSetor(db, user, {
        material_id: lote.material_id, quantidade: sobra, setor_destino: d.setor, recebimento_id: recebimentoId,
      }, `não coube na requisição do departamento na liberação do lote ${lote.codigo}`);
    }
  }
  return usado;
}

/**
 * Etapa 220 (C480) — SOB A TRAVA do material do lote (L1 se nao), chamada pelos tres escritores do status do lote (`lotService`) logo
 * depois do `UPDATE` que liberou, na mesma secao. Reserva para a fila o LIVRE DO LOTE (`situacaoDosLotes`, B1462); o miolo ainda limita
 * pelo que pode sair do material (B1453 — a reserva antiga feita antes do bloqueio conta, B1372/B1456). So distribui se o lote, relido
 * agora, nao esta impedido e o material tem controle de lote (B1463 — quem chama garante que ANTES estava impedido). A reserva leva o
 * recebimento do lote quando ele veio de UMA nota so (B1467: o estorno dessa nota a solta, como a da chegada — D4/B386 da 75); senao vai
 * sem. Fila geral sempre (sem o ramo da OS aberta: a peca da OS ja ficou com ela na chegada, B1455). Recalculo e aviso vao para a
 * `pendencia` (`concluirPendencia` depois de soltar). NUNCA lanca (a liberacao ja gravou): na falha, loga e devolve o parcial.
 * @returns {Promise<{reservas: Array, status: Array}>}
 */
async function reservarLoteLiberadoSobTrava(db, user, lote, pendencia) {
  const resultado = { reservas: [], status: [] };
  try {
    if (!trava.travado(lote.material_id)) throw erroSemTrava(lote.material_id);
    if (await loteImpedidoAgora(db, lote.id)) return resultado;
    const mat = await dbGet(db, 'SELECT controle_lote FROM materiais_almoxarifado WHERE id = ?', [lote.material_id]);
    if (!mat || Number(mat.controle_lote) !== 1) return resultado;
    const sit = (await retidoDoLote.situacaoDosLotes(db, lote.material_id)).get(Number(lote.id));
    const livre = sit ? num(sit.livre) : 0;
    if (!(livre > EPS)) return resultado;
    // Etapa 247 (C524, B1467): as notas VIVAS do lote — a ENTRADA_COMPRA deste lote cujo estorno nao CONCLUIU (a regua de
    // `devolucaoViva.js`: o claim `cancelado = 1` e gravado fora da trava e volta a 0 se o estorno falhar — Fase 2, achado 3) —, com o
    // quanto entrou por cada uma, o que ainda esta em inspecao e o que foi reprovado, a que entrou por ultimo primeiro (o maior id da
    // ENTRADA_COMPRA; o id do recebimento e a ordem do cadastro, nao da entrada — Fase 2, achado 6). Ate a 246 a lista vinha dos itens do
    // recebimento (que nao sabem do estorno) e, com mais de uma nota, a reserva ia sem marca: o estorno de qualquer uma era recusado.
    // Fase 5 (achado 1): o reprovado trava o estorno POR ENTRADA (Etapa 71, `movimentacao_entrada_id`), nao pela nota inteira — a entrada
    // com reprovado nao entra na cota, a outra entrada da mesma nota sim. `q` = o que as entradas estornaveis da nota puseram neste lote,
    // menos o que delas ainda esta em inspecao.
    const notas = (await dbAll(db, `SELECT recebimento_id, MAX(id) AS ultima,
        SUM(CASE WHEN reprovado > ${EPS} THEN 0 ELSE quantidade - em_inspecao END) AS q
      FROM (SELECT mv.id, mv.recebimento_id, mv.quantidade,
          (SELECT COALESCE(SUM(COALESCE(ri.quantidade_em_inspecao, 0)), 0) FROM recebimentos_material_itens_almoxarifado ri
            WHERE ri.movimentacao_entrada_id = mv.id) AS em_inspecao,
          (SELECT COALESCE(SUM(COALESCE(i.quantidade_reprovada, 0)), 0) FROM inspecoes_recebimento_almoxarifado i
            JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = i.recebimento_item_id WHERE ri.movimentacao_entrada_id = mv.id) AS reprovado
        FROM movimentacoes_almoxarifado mv
        WHERE mv.tipo = 'ENTRADA_COMPRA' AND mv.lote_id = ? AND mv.material_id = ? AND mv.recebimento_id IS NOT NULL
          AND NOT ${estornoConcluidoSql('mv')})
      GROUP BY recebimento_id ORDER BY ultima DESC`, [lote.id, lote.material_id]))
      .map((x) => ({ id: Number(x.recebimento_id), q: Math.max(0, num(x.q)) }));
    const recebimentoId = notas.length === 1 ? notas[0].id : null;
    const rotulos = rotulosDoLoteLiberado(lote, recebimentoId);
    const acc = { tocadas: new Set(), resultado };
    if (pendencia) pendencia.distribuicoes.push({ acc, rotulos });
    // Etapa 230 (C520, B1514): a reserva da OS de cada nota do lote vai primeiro para a requisicao da OS que espera — nota a nota, mesmo
    // com o lote de varias notas (Fase 5, achado 1: so com nota unica, o lote de duas notas deixava a requisicao da OS sem as pecas, pior
    // que antes da 230). A reserva criada leva a marca da nota de onde veio a reserva da OS (o estorno dela a acha).
    // Etapa 335 (RN-335.02 a .04): tambem a reserva da OS de cada DESTINO de item dividido e a do DEPARTAMENTO — todas as OS antes de todos
    // os departamentos, um teto so (o livre do lote).
    const convertido = await converterReservasDosDestinosNoLoteLiberado(db, user, lote, notas.map((n) => n.id), livre, acc);
    // Etapa 247 (C524): o resto vai para a fila repartido por nota — a cota de cada nota e o que entrou por ela menos o que ja esta
    // reservado com a marca dela (a reserva da chegada, a da OS ou a que esta acabou de converter, a de uma liberacao anterior do mesmo
    // lote), a mais nova primeiro (a recem-chegada e a que mais se estorna), e a mais antiga leva a sobra (a parte que nao e de nota
    // nenhuma — uma entrada avulsa no lote — fica com ela, como a 220 fazia com o lote de uma nota so). Marcar a mais nao solta de mais: o
    // estorno solta so o que falta para caber (Etapa 74). Sem nota viva: uma reserva sem marca, como antes. Fase 2 (achado 2): a parte
    // ainda em inspecao nao esta no livre e nao conta na cota; a entrada com reprovado nunca se estorna (Etapa 71) e fica fora da cota.
    // Fase 5 (achado 2): a marca e da nota, nao do lote — a reserva com a marca da nota conta primeiro contra o que a nota pos FORA deste
    // lote (outro lote, ou sem lote); so o que passa disso ja cobre a parte deste lote.
    for (const n of notas) {
      // eslint-disable-next-line no-await-in-loop
      const ja = await dbGet(db, `SELECT COALESCE(SUM(quantidade - COALESCE(quantidade_utilizada, 0)), 0) AS q
        FROM reservas_material_almoxarifado WHERE status = 'ATIVA' AND recebimento_id = ? AND material_id = ?`, [n.id, lote.material_id]);
      // eslint-disable-next-line no-await-in-loop
      const fora = await dbGet(db, `SELECT COALESCE(SUM(mv.quantidade), 0) AS q FROM movimentacoes_almoxarifado mv
        WHERE mv.tipo = 'ENTRADA_COMPRA' AND mv.recebimento_id = ? AND mv.material_id = ? AND (mv.lote_id IS NULL OR mv.lote_id <> ?)
          AND NOT ${estornoConcluidoSql('mv')}`, [n.id, lote.material_id, lote.id]);
      n.cota = Q.qtd(Math.max(0, n.q - Math.max(0, num(ja && ja.q) - num(fora && fora.q))));
    }
    let resta = Q.qtd(livre - convertido);
    if (!notas.length) {
      await distribuirSemLock(db, user, lote.material_id, resta, rotulos, acc);
    } else {
      for (let i = 0; i < notas.length && resta > EPS; i++) {
        const n = notas[i];
        const ultima = i === notas.length - 1;
        const teto = ultima ? resta : Q.qtd(Math.min(resta, n.cota));
        if (!(teto > EPS)) continue; // eslint-disable-line no-continue
        // eslint-disable-next-line no-await-in-loop
        const usado = await distribuirSemLock(db, user, lote.material_id, teto, rotulosDoLoteLiberado(lote, n.id), acc);
        resta = Q.qtd(resta - usado);
        if (usado < teto - EPS) break; // a fila (ou o que pode sair) acabou
      }
    }
    if (pendencia) {
      pendencia.avisos.push({
        ctx: {
          origem: 'LOTE_LIBERADO', documento_id: Number(lote.id), documento_numero: lote.codigo, material_id: lote.material_id,
          quantidade: livre, recebimento_id: recebimentoId, liberacao: `${Date.now()}-${++seqLiberacaoDoLote}`,
        },
        resultado,
      });
    }
  } catch (e) {
    console.warn(`[almoxarifado-reservas] reserva na liberacao do lote ${lote && lote.id} falhou: ${e.message}`);
  }
  return resultado;
}

/**
 * Etapa 248 (Fase 2, achado 2; RN-248.06) — o resultado de uma distribuicao relido na hora: cada reserva so com o que ainda esta de pe
 * (`ATIVA` ou `CONSUMIDA`, ate a `quantidade` de agora — a liberacao parcial a reduz); a solta sai. Desde a 248 o estorno da nota espera a
 * liberacao do lote na trava e pode soltar, logo depois, a reserva que ela acabou de criar — o aviso e a resposta da liberacao rodam
 * depois de soltar a trava e prometiam a reserva que ja nao existia. Sem reserva com id, devolve o resultado como veio.
 */
async function resultadoDePe(db, resultado) {
  const rs = (resultado && resultado.reservas) || [];
  const ids = [...new Set(rs.map((r) => Number(r.reserva_id)).filter((x) => Number.isFinite(x) && x > 0))];
  if (!ids.length) return resultado;
  const linhas = await dbAll(db, `SELECT id, status, quantidade, item_requisicao_id, recebimento_id, material_id
    FROM reservas_material_almoxarifado WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
  const agora = new Map(linhas.map((l) => [Number(l.id), l]));
  const reservas = [];
  const recriadasUsadas = new Set();
  for (const r of rs) {
    const l = agora.get(Number(r.reserva_id));
    if (!r.reserva_id) { reservas.push(r); continue; } // eslint-disable-line no-continue
    if (l && ['ATIVA', 'CONSUMIDA'].includes(l.status)) {
      const q = Q.qtd(Math.min(num(r.quantidade), num(l.quantidade)));
      if (q > EPS) reservas.push({ ...r, quantidade: q });
      continue; // eslint-disable-line no-continue
    }
    // Fase 5 (achado 2; RN-248.08): o estorno que soltou esta reserva falhou e a RECRIOU (outro id, `recriarAposEstornoRecusado`:
    // mesmo item, mesma nota, observacao "Reserva recriada após estorno recusado") — a reserva continua de pe e conta.
    if (!l || l.status !== 'LIBERADA' || l.item_requisicao_id == null) continue; // eslint-disable-line no-continue
    // eslint-disable-next-line no-await-in-loop
    const nova = await dbGet(db, `SELECT id, quantidade FROM reservas_material_almoxarifado
      WHERE status = 'ATIVA' AND item_requisicao_id = ? AND material_id = ? AND id > ? AND recebimento_id IS ?
        AND observacoes LIKE 'Reserva recriada após estorno recusado%' ORDER BY id LIMIT 1`,
    [l.item_requisicao_id, l.material_id, l.id, l.recebimento_id == null ? null : l.recebimento_id]);
    if (!nova || recriadasUsadas.has(Number(nova.id))) continue; // eslint-disable-line no-continue
    recriadasUsadas.add(Number(nova.id));
    const q = Q.qtd(Math.min(num(r.quantidade), num(nova.quantidade)));
    if (q > EPS) reservas.push({ ...r, reserva_id: Number(nova.id), quantidade: q });
  }
  return { ...resultado, reservas };
}

/** O que a resposta das tres rotas do lote mostra (B1465). Desde a 248, so o que continua reservado (`resultadoDePe`). */
async function resumoDaReservaDoLote(db, materialId, resultadoDaHora) {
  const resultado = await resultadoDePe(db, resultadoDaHora);
  const rs = (resultado && resultado.reservas) || [];
  const mat = await dbGet(db, 'SELECT unidade FROM materiais_almoxarifado WHERE id = ?', [materialId]);
  return {
    quantidade: Q.qtd(rs.reduce((s, r) => s + num(r.quantidade), 0)),
    unidade: mat ? mat.unidade || null : null,
    requisicoes: new Set(rs.map((r) => Number(r.requisicao_id))).size,
  };
}

/**
 * Etapa 75 (T1, D5/B387) — o gancho das duas portas (decisão da inspeção, liberação pela NC). NUNCA lança:
 * a decisão da Qualidade já está gravada e o saldo já mudou; a reserva é efeito. Chamada pelo OBJETO do
 * módulo (monkeypatch dos testes). Fase 2: na falha devolve o resultado PARCIAL (o que de fato ficou
 * reservado antes de a falha escapar) — o aviso (T3) diz a verdade a partir dele.
 */
async function aposLiberacaoSemFalhar(db, user, ctx, opcoes = {}) {
  const resultado = { reservas: [], status: [] };
  let r = resultado;
  const sobTrava = !!(opcoes && opcoes.sobTrava);
  try {
    r = (await (sobTrava
      ? module.exports.reservarLiberacaoParaQuemEspera(db, user, ctx, resultado, opcoes)
      : module.exports.reservarLiberacaoParaQuemEspera(db, user, ctx, resultado))) || resultado;
  } catch (e) {
    console.warn(`[almoxarifado-reservas] reserva na liberacao falhou (${ctx && ctx.origem} ${ctx && ctx.documento_id}): ${e.message}`);
    r = resultado;
  }
  // Etapa 91 (T0, D5/B423): sob a trava o aviso NAO sai daqui — vai para a pendencia e o
  // `concluirPendencia` o manda depois do recalculo (o aviso ve o status ja recalculado).
  if (sobTrava) {
    if (opcoes.pendencia) opcoes.pendencia.avisos.push({ ctx, resultado: r });
    return r;
  }
  // T3 (D7/B389): o solicitante é avisado com o que DE FATO ficou reservado. Pelo objeto do módulo
  // (monkeypatch dos testes); a falha do aviso nunca derruba a decisão nem a reserva.
  try {
    await receiptNotificationService.avisarLiberacao(db, user, ctx, r);
  } catch (e) {
    console.warn(`[almoxarifado-reservas] aviso da liberacao falhou (${ctx && ctx.origem} ${ctx && ctx.documento_id}): ${e.message}`);
  }
  return r;
}

/**
 * Etapa 74 (T3, D8/B374 + Fase 2) — o estorno da ENTRADA_COMPRA desfaz a reserva que a PRÓPRIA nota criou,
 * só o necessário. Chamada LAZY pelo motor (`stockService.cancelarMovimentacao`) depois das guardas de
 * inspeção/reprovado/série. Até a 247 isto dizia "ANTES do claim" e ela rodava fora da trava; desde a Etapa 248 (C525, C534)
 * roda DEPOIS do claim, no começo da seção da trava do material do estorno, colada no débito. Sem isto, toda nota que atendeu alguém ficaria inestornável
 * ("material já consumido") até alguém liberar à mão — e liberar à mão deixa o status mentindo (C127).
 *
 * Regras: só reservas ATIVAS com `recebimento_id` desta movimentação e do material dela, de requisições
 * que ainda ESPERAM (`STATUS_QUE_ESPERAM` da 70) e não têm NADA separado na caixa (Fase 2: quem já separou
 * não perde a reserva no estorno); da última na ordem de prioridade para a primeira; só o que falta para
 * o estorno caber no disponível — desde a Etapa 228 (C521), no que PODE SAIR (o disponível menos o lote impedido, B1504/B1508), para a
 * reserva não ficar coberta só por lote bloqueado. Se nem liberando tudo o que pode o estorno caberia, não toca em nada (a
 * recusa da 71 acontece no ramo de entrada, intacta). Reservas da aprovação ou manuais nunca são tocadas.
 * @returns {Promise<Array<{reserva_id, requisicao_id, item_id, material_id, quantidade, recebimento_id, ...}>>} o que
 *   foi liberado, uma entrada por liberação. Fase 5: o motor recalcula o status das requisições a partir disto e,
 *   se o estorno NÃO acontecer depois (qualquer recusa ou falha), recria exatamente isto (`recriarAposEstornoRecusado`).
 */
async function liberarParaEstorno(db, user, mov) {
  const qtd = num(mov.quantidade);
  // Etapa 171 (T2, RN-171.11, I5): PRIMEIRO a reserva da OS deste recebimento/material — sempre `min(reserva, estornado)`,
  // mesmo com disponivel sobrando (o estorno tira da OS o que a nota deu a ela). Entra na lista com `requisicao_id:
  // null` e `reserva_da_os: true`; `recriarAposEstornoRecusado` a recria com a OS se o estorno nao acontecer.
  const liberadasOs = await liberarReservaDaOsParaEstorno(db, user, mov, qtd);
  // Etapa 228 (C521, B1504): o que sobra para cobrir as reservas depois do estorno e o que PODE SAIR — o disponivel menos o saldo de
  // lote impedido (bloqueado, reprovado, vencido sem liberacao; 0 sem controle de lote) —, salvo quando o lote DA PROPRIA entrada esta
  // impedido: as pecas dela ja estao no impedido e saem com o estorno (o que pode sair nao muda), e descontar de novo soltaria a reserva
  // coberta pelo lote bom (RN-228.04) — ai fica a regua de hoje (`disp`), que so garante que o motor aceite o estorno. Sem teto no
  // estornado (B1505): outro lote desta nota bloqueado depois deixa o livre abaixo de zero, e soltar ate ele voltar a 0 nunca solta de
  // mais. Lido SOB a trava do material desde a Etapa 248 (o estorno chama daqui de dentro da secao dele); ate a 247 dizia "fora da
  // trava" (B1506) e o lote mudando no meio fazia soltar de menos ou de mais (C525, C534).
  const hoje = diaLocal.hojeLocalISO();
  const mat = await dbGet(db, `SELECT ${disponivelSql('lim_me')} AS disponivel, ${loteImpedidoSql('lim_me', hoje)} AS impedido,
      CASE WHEN COALESCE(lim_me.controle_lote,0) = 1 AND lim_le.id IS NOT NULL AND ${predicadoLoteImpedidoSql('lim_le', hoje)}
        THEN 1 ELSE 0 END AS lote_da_entrada_impedido
    FROM materiais_almoxarifado lim_me LEFT JOIN lotes_almoxarifado lim_le ON lim_le.id = ?
    WHERE lim_me.id = ?`, [mov.lote_id || null, mov.material_id]);
  const disp = num(mat && mat.disponivel);
  const livre = mat && !Number(mat.lote_da_entrada_impedido) ? disp - num(mat.impedido) : disp;
  // Etapa 230 (C520, B1515): a nota com OS desconta como as outras. Ate a 229 (B1508) ela voltava a regua de antes, porque a fila da OS
  // reservava SEM o desconto (B1455); com a fila da OS so com o que pode sair (B1513), a excecao deixava a requisicao da OS reservada so
  // com peca de lote bloqueado depois do estorno do lote bom. A reserva generica da OS — a posse sobre o bloqueado — ja foi solta acima
  // por `min(reserva, estornado)`.
  const faltaHoje = Math.max(0, qtd - disp);
  if (livre >= qtd - EPS) return liberadasOs;

  const marcasSt = STATUS_QUE_ESPERAM.map(() => '?').join(',');
  const reservas = await dbAll(db, `SELECT rs.id AS reserva_id, rs.item_requisicao_id AS item_id,
      rs.projeto_id, rs.os_id, rs.os_referencia, rs.cliente_id, rs.data_necessidade AS rs_data_necessidade,
      rs.quantidade - COALESCE(rs.quantidade_utilizada, 0) AS saldo,
      r.id, r.numero, r.urgencia, r.data_necessidade, r.created_at
    FROM reservas_material_almoxarifado rs
    JOIN requisicoes_almoxarifado r ON r.id = rs.requisicao_id
    WHERE rs.status = 'ATIVA' AND rs.origem = 'REQUISICAO' AND rs.recebimento_id = ? AND rs.material_id = ?
      AND COALESCE(r.ativo, 1) = 1 AND r.status IN (${marcasSt})
      AND NOT EXISTS (SELECT 1 FROM itens_requisicao_almoxarifado ix
        WHERE ix.requisicao_id = r.id
          AND COALESCE(ix.quantidade_separada, 0) - COALESCE(ix.quantidade_entregue, ix.quantidade_atendida, 0) > ${EPS})`,
  [mov.recebimento_id, mov.material_id, ...STATUS_QUE_ESPERAM]);
  const liberaveis = reservas.filter((x) => num(x.saldo) > EPS)
    .sort((a, b) => requisitionService.compararPrioridade(b, a) || (b.item_id - a.item_id));
  const total = liberaveis.reduce((s, x) => s + num(x.saldo), 0);
  if (disp + total < qtd - EPS) return liberadasOs;

  const rec = await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [mov.recebimento_id]);
  // Etapa 228 (Fase 5, B1505 revista): com o livre ja abaixo de zero ANTES do estorno, o deficit pode ser de outra requisicao (a reserva
  // R0 de outra nota cujo lote venceu ou foi bloqueado depois) — nao e deste estorno. Alem do estornado, so se solta o deficit que os
  // OUTROS lotes impedidos DESTA nota explicam (RN-228.07); sem isto, a nota de R1 pagava pelo lote de R0 (RN-228.13).
  let falta = qtd - Math.max(0, livre);
  if (livre < -EPS) {
    const ln = await dbGet(db, `SELECT COALESCE(SUM(lim_mv.quantidade), 0) AS q FROM movimentacoes_almoxarifado lim_mv
        JOIN lotes_almoxarifado lim_ln ON lim_ln.id = lim_mv.lote_id
        JOIN materiais_almoxarifado lim_mn ON lim_mn.id = lim_mv.material_id
      WHERE lim_mv.tipo = 'ENTRADA_COMPRA' AND lim_mv.recebimento_id = ? AND lim_mv.material_id = ? AND lim_mv.id <> ?
        AND COALESCE(lim_mv.cancelado, 0) = 0 AND COALESCE(lim_mn.controle_lote, 0) = 1
        AND ${predicadoLoteImpedidoSql('lim_ln', hoje)}`, [mov.recebimento_id, mov.material_id, mov.id]);
    falta += Math.min(-livre, num(ln && ln.q));
  }
  // Etapa 228 (B1507): quando o lote impedido pesou (soltar mais do que a regua de hoje), o motivo — que a tela Reservas mostra — diz por que.
  const motivo = `Estorno da entrada do recebimento ${rec ? rec.numero : mov.recebimento_id}${falta > faltaHoje + EPS
    ? ' — o que sobra do material está em lote bloqueado, reprovado ou vencido' : ''}`;
  const liberadas = [...liberadasOs];
  for (const r of liberaveis) {
    if (falta <= EPS) break;
    const q = Math.min(num(r.saldo), falta);
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, r.reserva_id, q >= num(r.saldo) - EPS ? null : q, {
        statusFinal: 'LIBERADA',
        motivo,
        motivoMovimentacao: 'Liberação por estorno da entrada',
      });
      falta -= q;
      liberadas.push({
        reserva_id: r.reserva_id, requisicao_id: Number(r.id), numero: r.numero, item_id: r.item_id,
        material_id: mov.material_id, quantidade: q, recebimento_id: Number(mov.recebimento_id),
        recebimento_numero: rec ? rec.numero : String(mov.recebimento_id),
        projeto_id: r.projeto_id, os_id: r.os_id, os_referencia: r.os_referencia, cliente_id: r.cliente_id,
        data_necessidade: r.rs_data_necessidade,
      });
    } catch (e) {
      console.warn(`[almoxarifado-reservas] Falha ao liberar a reserva ${r.reserva_id} no estorno da entrada: ${e.message}`);
      // Etapa 248 (Fase 5, achado 1; RN-248.07): a reserva que outra porta soltou depois da leitura (cancelar a requisicao, liberar a
      // mao, expirar — soltam sem a trava, B441) ja devolveu o saldo dela ao livre: conta como solta. Sem isto a conta seguia e soltava
      // a reserva da requisicao seguinte (a que podia ficar), e ela voltava a esperar com o material livre.
      try {
        // eslint-disable-next-line no-await-in-loop
        const agora = await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [r.reserva_id]);
        if (agora && ['LIBERADA', 'CANCELADA', 'EXPIRADA'].includes(agora.status)) falta -= Math.min(num(r.saldo), falta);
      } catch (e2) {
        console.warn(`[almoxarifado-reservas] releitura da reserva ${r.reserva_id} no estorno falhou: ${e2.message}`);
      }
    }
  }
  return liberadas;
}

/**
 * Etapa 171 (T2, RN-171.11, I5) — a reserva da OS (predicado congelado) que ESTE recebimento criou deste material, mais
 * novas primeiro, ate `qtd`. Sob a trava do material desde a Etapa 248, como o resto de `liberarParaEstorno` (ate a 247 isto
 * dizia "fora da trava"). Cada uma no seu try: falhou, `console.warn` e segue (o estorno recusa pelo disponivel, como antes).
 */
async function liberarReservaDaOsParaEstorno(db, user, mov, qtd) {
  if (!mov.recebimento_id || !(qtd > EPS)) return [];
  // Etapa 332 (RN-332.09): + a reserva do DEPARTAMENTO da nota (`setor_destino`), antes da da OS — o ultimo da cascata da chegada e o
  // primeiro a sair (RN-PC.18: OS -> departamento -> livre). Sem isto o estorno da nota de um item dividido era recusado ("reservas
  // manuais") ou deixava a reserva do departamento presa sobre um fisico que saiu.
  const linhas = await dbAll(db, `SELECT id, os_id, os_referencia, setor_destino, quantidade - COALESCE(quantidade_utilizada, 0) AS saldo
    FROM reservas_material_almoxarifado
    WHERE status = 'ATIVA' AND origem = 'MANUAL' AND (os_id IS NOT NULL OR setor_destino IS NOT NULL)
      AND recebimento_id = ? AND material_id = ?
    ORDER BY CASE WHEN setor_destino IS NOT NULL THEN 0 ELSE 1 END, id DESC`, [mov.recebimento_id, mov.material_id]);
  // Etapa 332 (Fase 5, achado 1): a nota com dois itens do mesmo material — o estorno de um item so solta a reserva dos destinos DELE,
  // ate a parte dele em cada um (`recebimento_itens_destinos_almoxarifado`); o item sem divisao nao solta reserva de departamento nem a da
  // OS de destino de outro item da nota. Antes soltava a do departamento de qualquer item (a Pintura perdia a reserva no estorno da linha B).
  const item = mov.id != null ? await dbGet(db, `SELECT id FROM recebimentos_material_itens_almoxarifado
    WHERE movimentacao_entrada_id = ? AND recebimento_id = ?`, [mov.id, mov.recebimento_id]) : null;
  const partes = item ? await dbAll(db, `SELECT tipo, os_id, setor, quantidade FROM recebimento_itens_destinos_almoxarifado
    WHERE recebimento_item_id = ?`, [item.id]) : [];
  const cota = new Map();
  let osDeOutros = new Set();
  if (partes.length) {
    for (const p of partes) {
      const k = p.tipo === 'setor' ? `s:${p.setor}` : (p.tipo === 'os' ? `o:${p.os_id}` : null);
      if (k) cota.set(k, (cota.get(k) || 0) + num(p.quantidade));
    }
  } else {
    const outros = await dbAll(db, `SELECT DISTINCT rd.os_id FROM recebimento_itens_destinos_almoxarifado rd
      JOIN recebimentos_material_itens_almoxarifado ri ON ri.id = rd.recebimento_item_id
      WHERE ri.recebimento_id = ? AND ri.material_id = ? AND rd.tipo = 'os'`, [mov.recebimento_id, mov.material_id]);
    osDeOutros = new Set(outros.map((o) => Number(o.os_id)));
  }
  const out = [];
  let resta = qtd;
  let recNumero = null;
  for (const l of linhas) {
    if (resta <= EPS) break;
    const saldo = num(l.saldo);
    if (saldo <= EPS) continue; // eslint-disable-line no-continue
    const k = l.setor_destino != null ? `s:${l.setor_destino}` : `o:${l.os_id}`;
    let teto = resta;
    if (partes.length) {
      if (!cota.has(k)) continue; // eslint-disable-line no-continue
      teto = Math.min(teto, cota.get(k));
    } else if (l.setor_destino != null || osDeOutros.has(Number(l.os_id))) continue; // eslint-disable-line no-continue
    const q = Math.min(saldo, teto);
    if (!(q > EPS)) continue; // eslint-disable-line no-continue
    if (recNumero == null) {
      // eslint-disable-next-line no-await-in-loop
      const rec = await dbGet(db, 'SELECT numero FROM recebimentos_material_almoxarifado WHERE id = ?', [mov.recebimento_id]);
      recNumero = rec ? rec.numero : String(mov.recebimento_id);
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      await stockService.liberarReserva(db, user, l.id, q >= saldo - EPS ? null : q, {
        statusFinal: 'LIBERADA',
        motivo: `Estorno da entrada do recebimento ${recNumero}`,
        motivoMovimentacao: 'Liberação por estorno da entrada',
      });
      resta -= q;
      if (cota.has(k)) cota.set(k, cota.get(k) - q);
      out.push({
        reserva_id: l.id, ...(l.setor_destino != null ? { reserva_do_setor: true, setor_destino: l.setor_destino } : { reserva_da_os: true }),
        requisicao_id: null, item_id: null, material_id: mov.material_id,
        quantidade: q, recebimento_id: Number(mov.recebimento_id), recebimento_numero: recNumero,
        os_id: l.os_id, numero_os: l.os_referencia,
      });
    } catch (e) {
      console.warn(`[almoxarifado-reservas] Falha ao liberar a reserva da OS ${l.id} no estorno da entrada: ${e.message}`);
    }
  }
  return out;
}

/**
 * Etapa 74 (Fase 5) — o estorno liberou reservas da chegada e depois NÃO aconteceu (recusa do lote, claim
 * perdido para outro estorno, ledger que falhou): sem isto a requisição perdia a reserva e o estorno não
 * acontecia — o material voltava a ficar livre para quem fosse aprovado depois (C121 de novo). Recria
 * exatamente o que `liberarParaEstorno` liberou: mesma requisição/item/material/quantidade/recebimento_id,
 * origem REQUISICAO. A original fica LIBERADA (histórico: o livro tem a LIBERACAO_RESERVA dela); a nova
 * diz na observação que foi recriada. Cada uma no seu try: falhou, `console.warn` literal e segue — quem
 * chama devolve a falha ORIGINAL do estorno, nunca esta. O status é recalculado por quem chama.
 * Descartado: "reativar" a linha original (UPDATE status = 'ATIVA'): o livro já tem a LIBERACAO_RESERVA
 * dela e o hold do material já foi devolvido; reativar sem passar por `criarReserva` pularia o hold
 * atômico contra o disponível.
 */
async function recriarAposEstornoRecusado(db, user, liberadas) {
  const recriadas = [];
  for (const l of liberadas || []) {
    // Etapa 332 (RN-332.09): a reserva do departamento volta como reserva do departamento (setor_destino, nota, sem expiracao).
    if (l.reserva_do_setor) {
      // eslint-disable-next-line no-await-in-loop
      const id = await reservaDoSetor.recriarReservaDoSetor(db, user, l, `recriada após estorno recusado — recebimento ${l.recebimento_numero}`);
      if (id) recriadas.push(id);
      continue; // eslint-disable-line no-continue
    }
    // Etapa 171 (T2, I5): a reserva da OS volta como reserva da OS (os_id, motivo, sem expiracao), nao de requisicao.
    if (l.reserva_da_os) {
      // eslint-disable-next-line no-await-in-loop
      const id = await reservaDaOs.recriarReservaDaOs(db, user, l, `recriada após estorno recusado — recebimento ${l.recebimento_numero}`);
      if (id) recriadas.push(id);
      continue; // eslint-disable-line no-continue
    }
    try {
      // eslint-disable-next-line no-await-in-loop
      const r = await stockService.criarReserva(db, user, {
        material_id: l.material_id,
        quantidade: l.quantidade,
        projeto_id: l.projeto_id || null,
        os_id: l.os_id || null,
        os_referencia: l.os_referencia || null,
        cliente_id: l.cliente_id || null,
        data_necessidade: l.data_necessidade || null,
        observacoes: `Reserva recriada após estorno recusado — recebimento ${l.recebimento_numero}, requisição ${l.numero}`,
      }, {
        sistema: true,
        requisicao_id: l.requisicao_id,
        item_requisicao_id: l.item_id,
        recebimento_id: l.recebimento_id,
        motivo: `Reserva recriada após estorno recusado — recebimento ${l.recebimento_numero}`,
      });
      recriadas.push(r.id);
    } catch (e) {
      console.warn(`[almoxarifado-reservas] Falha ao recriar a reserva ${l.reserva_id} apos estorno recusado: ${e.message}`);
    }
  }
  return recriadas;
}

module.exports = {
  reservarChegadaParaQuemEspera,
  distribuirAjusteParaDestinoSobTrava, // Etapa 333 (RN-333.21)
  reservarLiberacaoParaQuemEspera,
  partesDaLiberacao, // Etapa 334 (RN-334.02)
  aposLiberacaoSemFalhar,
  novaPendencia, // Etapa 91 (T0)
  concluirPendencia, // Etapa 91 (T0)
  recalcularStatusDeReserva,
  recalcularStatusSobTrava,
  recalcularRequisicoesDasReservas,
  liberarParaEstorno,
  recriarAposEstornoRecusado,
  STATUS_RECALCULAVEIS,
  reservarLoteLiberadoSobTrava, // Etapa 220 (C480)
  loteImpedidoAgora, // Etapa 220 (B1463)
  loteDoItemImpedidoAgora, // Etapa 229 (B1509)
  resumoDaReservaDoLote, // Etapa 220 (B1465)
};
