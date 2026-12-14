/**
 * Etapa 171 (T3) — a OS encerrada solta o material que a compra dela prendeu, e a OS com pedido de compra nao se apaga.
 *
 *   RN-171.09 (com C2 e I7 da revisao da Fase 2): quando o `PUT` da OS muda o status de fora para dentro do conjunto fechado
 *             (`pedidoCompraService.STATUS_OS_FECHADA`: cancelado, cancelada, concluido, concluida, encerrada), as reservas da OS
 *             que a chegada criou (o predicado congelado abaixo) sao liberadas — `LIBERADA`, motivo
 *             `OS <numero_os> <status> — material volta ao estoque`. A reserva liberada e a movimentacao continuam com o `os_id`
 *             (decisao 2 do Andre: o material vira estoque, mas fica marcado). Depois, FORA de qualquer trava, o liberado e
 *             distribuido para a fila que espera (I7) pela porta que ja existe e pega a trava sozinha.
 *   RN-171.10: `pedidosDaOs` lista os pedidos de compra com aquele `os_id` (a rota de exclusao recusa com 409 se houver).
 *
 * Liberar sem distribuir NAO pega a trava por material (CLAUDE.md, B441): so aumenta o livre; quem reserva sob a trava, no pior
 * caso, ve menos do que ha. A redistribuicao e outra historia — ela LE o disponivel para reservar, entao pega a trava: por isso
 * vai pela `reservarLiberacaoParaQuemEspera` SEM `sobTrava` (ela trava o material, le o teto `min(liberado, disponivel)` dentro
 * da secao, distribui e recalcula o status das requisicoes tocadas depois de soltar). Quem chama este servico nao pode estar
 * dentro de uma secao da trava (ela nao e reentrante).
 *
 * Requires pelo OBJETO do modulo (os testes fazem monkeypatch).
 */
const { dbGet, dbAll } = require('./db');
const stockService = require('./stockService');
const reservaChegadaService = require('./reservaChegadaService');
const reservaDaOs = require('./reservaDaOs');
const trava = require('./travaPorMaterial');
const Q = require('./quantidade');
const { numeroPtBr } = require('./quantidadeDoMovimento');

const EPS = 1e-9;
const num = (v) => Number(v) || 0;

// Predicado congelado da "reserva da OS" (revisao da Fase 2 do plano da 171): a T2 cria, a T3 e a aprovacao consomem.
// Etapa 176 (RN-176.06, M5): UMA definicao so — a de `reservaDaOs.js` (`PREDICADO_RESERVA_DA_OS_SQL`), reexportada aqui com o
// nome de sempre para nao quebrar quem importa. Ate a 176 havia uma copia literal aqui, que divergiria na primeira edicao.
const { PREDICADO_RESERVA_DA_OS_SQL: PREDICADO_RESERVA_DA_OS } = require('./reservaDaOs');

function osFechada(status) {
  // eslint-disable-next-line global-require
  return require('../compras/pedidoCompraService').osFechada(status);
}

/** RN-171.09: so a TRANSICAO de fora para dentro do conjunto fechado solta (ja-cancelada -> cancelado nao solta de novo). */
function entrouNoFechado(statusAnterior, statusNovo) {
  return osFechada(statusNovo) && !osFechada(statusAnterior);
}

function motivoDaLiberacao(numeroOs, statusNovo) {
  return `OS ${numeroOs} ${String(statusNovo || '').trim()} — material volta ao estoque`;
}

/**
 * @returns {Promise<number>} quantas reservas foram liberadas. Se alguma liberacao falhar, as outras seguem, a redistribuicao
 *   do que foi liberado acontece mesmo assim e, no fim, lanca um erro com `liberadas` (quantas de fato foram) e `falhas` —
 *   quem chama decide como avisar (a rota da OS responde 200 com o aviso: o UPDATE da OS ja foi gravado).
 */
async function liberarReservasDaOs(db, user, osId, statusNovo) {
  if (!osFechada(statusNovo)) return 0;
  const os = await dbGet(db, 'SELECT id, numero_os FROM ordens_servico WHERE id = ?', [osId]);
  const numeroOs = os && os.numero_os ? os.numero_os : `#${osId}`;
  const motivo = motivoDaLiberacao(numeroOs, statusNovo);

  const reservas = await dbAll(db, `SELECT id, material_id, recebimento_id FROM reservas_material_almoxarifado
    WHERE ${PREDICADO_RESERVA_DA_OS} ORDER BY id`, [osId]);

  let liberadas = 0;
  const falhas = [];
  const soltoPorOrigem = new Map(); // `${material}|${recebimento}` -> { material_id, recebimento_id, quantidade }
  for (const r of reservas) {
    let out;
    try {
      // eslint-disable-next-line no-await-in-loop
      out = await stockService.liberarReserva(db, user, r.id, null, {
        statusFinal: 'LIBERADA', motivo, motivoMovimentacao: motivo,
      });
    } catch (e) {
      // Outro gesto a soltou no meio (dois PUTs cancelando juntos, a liberacao manual, a aprovacao da requisicao da OS — C1):
      // nao e falha desta OS, so nao e contada nem redistribuida aqui (quem soltou cuida do que soltou).
      // eslint-disable-next-line no-await-in-loop
      const agora = await dbGet(db, 'SELECT status FROM reservas_material_almoxarifado WHERE id = ?', [r.id]).catch(() => null);
      if (agora && agora.status !== 'ATIVA') continue;
      console.warn(`[almoxarifado-os] falha ao liberar a reserva ${r.id} da OS ${numeroOs}: ${e.message}`);
      falhas.push({ reserva_id: r.id, erro: e.message });
      continue;
    }
    liberadas += 1;
    const chave = `${r.material_id}|${r.recebimento_id}`;
    const acc = soltoPorOrigem.get(chave) || { material_id: r.material_id, recebimento_id: r.recebimento_id, quantidade: 0 };
    acc.quantidade += Number(out && out.quantidade_liberada) || 0;
    soltoPorOrigem.set(chave, acc);
  }

  // I7: o que soltou vai para quem espera. Por material e nota de origem (a reserva da fila fica marcada com a nota — o estorno
  // da entrada a solta pela B374, como a da inspecao). Best-effort: a OS ja mudou e o saldo ja voltou ao livre.
  for (const solto of soltoPorOrigem.values()) {
    if (!(solto.quantidade > EPS)) continue;
    try {
      // eslint-disable-next-line no-await-in-loop
      await reservaChegadaService.reservarLiberacaoParaQuemEspera(db, user, {
        origem: 'OS_ENCERRADA',
        documento_id: Number(osId),
        documento_numero: numeroOs,
        material_id: solto.material_id,
        quantidade: solto.quantidade,
        recebimento_id: solto.recebimento_id,
      });
    } catch (e) {
      console.warn(`[almoxarifado-os] redistribuicao apos a OS ${numeroOs} falhou (material ${solto.material_id}): ${e.message}`);
    }
  }

  if (falhas.length) {
    throw Object.assign(new Error(`${falhas.length} reserva(s) da OS ${numeroOs} não foram liberadas: ${falhas.map((f) => f.erro).join('; ')}`),
      { liberadas, falhas });
  }
  return liberadas;
}

/** Etapa 364 (RN-364.02, B1801): so a TRANSICAO de dentro para fora do conjunto fechado reserva de novo (o espelho de `entrouNoFechado`). */
function saiuDoFechado(statusAnterior, statusNovo) {
  return osFechada(statusAnterior) && !osFechada(statusNovo);
}

// Etapa 364 (B1802): as marcas no livro. O fechamento solta com `motivoDaLiberacao` (termina assim); a reabertura cria com o sufixo abaixo.
const FIM_DO_MOTIVO_DO_FECHAMENTO = ' — material volta ao estoque';
const SUFIXO_DA_REABERTURA = ' — OS reaberta';
const motivoDaReabertura = (numeroOs) => `${reservaDaOs.motivoReservaDaOs(numeroOs)}${SUFIXO_DA_REABERTURA}`;
const avisoDaReabertura = (numeroOs, faltas) => `A OS ${numeroOs} foi reaberta, mas nem todo o material comprado para ela voltou a ser `
  + `reservado — ${faltas.join('; ')} (o resto não está livre no estoque). Reserve o que faltar pela tela de Reservas do Almoxarifado `
  + 'quando houver saldo.';

/** Os testes de corrida (molde do CLAUDE.md): chamado DENTRO da secao, antes de reservar. So sinaliza e segura. */
const ganchos = { dentroDaReabertura: null };

/**
 * Etapa 364 (RN-364.01 a .06; C427, B1801 a B1804) — a OS que SAIU do conjunto fechado reserva de novo o que a compra dela tinha preso.
 *
 * "O comprado" (B1802), por material e nota de origem: o que os fechamentos soltaram das reservas de compra da OS (`LIBERACAO_RESERVA`
 * com o motivo do fechamento — inclusive a de `soltarSeOsFechou`, que usa o mesmo motivo) MENOS o que reaberturas anteriores ja reservaram
 * de novo (`RESERVA` com o motivo da reabertura). Fecha certo em fechar -> reabrir -> fechar -> reabrir e com a parte ja convertida pela
 * requisicao da OS (a conversao solta com outro motivo e nao conta).
 *
 * Teto = o livre de caixa AGORA, pela regua de `reservarParaOsSobTrava` (o dono confere; a OS relida depois de criar). Nao toma de volta o
 * que outro reservou (B1803): o que faltar vira aviso. Sob `comLockDosMateriais` dos materiais, com a conta e o livre lidos DENTRO da secao
 * (B1804): duas reaberturas juntas nao reservam duas vezes. Quem chama nao pode estar numa secao da trava (ela nao e reentrante).
 * Nunca lanca: falha vira aviso (a OS ja foi gravada).
 * @returns {Promise<{ reservas_refeitas: number, avisos: string[] }>}
 */
async function reservarDeNovoDaOsReaberta(db, user, osId) {
  const avisos = [];
  let refeitas = 0;
  try {
    const os = await reservaDaOs.osAbertaPorId(db, osId);
    if (!os) return { reservas_refeitas: 0, avisos };
    // As SOLTAS (nao as ATIVAS do predicado congelado, que mora so em reservaDaOs — RN-176.06): com nota (`recebimento_id > 0`), porque a
    // reserva nova leva a marca da nota e so assim volta a ser "reserva da OS".
    const pares = await dbAll(db, `SELECT DISTINCT r.material_id, r.recebimento_id
      FROM movimentacoes_almoxarifado mv JOIN reservas_material_almoxarifado r ON r.id = mv.reserva_id
      WHERE r.os_id = ? AND r.origem = 'MANUAL' AND r.recebimento_id > 0 AND mv.tipo = 'LIBERACAO_RESERVA'
        AND COALESCE(mv.cancelado, 0) = 0 AND mv.motivo LIKE ?
      ORDER BY r.material_id, r.recebimento_id`, [osId, `%${FIM_DO_MOTIVO_DO_FECHAMENTO}`]);
    if (!pares.length) return { reservas_refeitas: 0, avisos };
    const materiais = [...new Set(pares.map((p) => Number(p.material_id)))];
    await trava.comLockDosMateriais(materiais, async () => {
      const fora = trava.materiaisForaDaSecao(materiais);
      if (fora.length) {
        throw Object.assign(new Error(`trava incompleta na reabertura da OS ${os.numero_os} (materiais ${fora.join(', ')})`),
          { status: 409, code: 'TRAVA_INCOMPLETA' });
      }
      if (typeof ganchos.dentroDaReabertura === 'function') await ganchos.dentroDaReabertura({ osId: Number(osId), materiais });
      const faltas = new Map(); // material -> { codigo, unidade, reservado, comprado }
      for (const p of pares) {
        // eslint-disable-next-line no-await-in-loop
        const conta = await dbGet(db, `SELECT
            COALESCE(SUM(CASE WHEN mv.tipo = 'LIBERACAO_RESERVA' AND mv.motivo LIKE ? THEN mv.quantidade ELSE 0 END), 0) AS solto,
            COALESCE(SUM(CASE WHEN mv.tipo = 'RESERVA' AND mv.motivo LIKE ? THEN mv.quantidade ELSE 0 END), 0) AS refeito
          FROM movimentacoes_almoxarifado mv JOIN reservas_material_almoxarifado r ON r.id = mv.reserva_id
          WHERE r.os_id = ? AND r.origem = 'MANUAL' AND r.material_id = ? AND r.recebimento_id = ? AND COALESCE(mv.cancelado, 0) = 0`,
        [`%${FIM_DO_MOTIVO_DO_FECHAMENTO}`, `%${SUFIXO_DA_REABERTURA}`, osId, p.material_id, p.recebimento_id]);
        const comprado = Q.qtd(Math.max(0, num(conta && conta.solto) - num(conta && conta.refeito)));
        if (!(comprado > EPS)) continue; // eslint-disable-line no-continue
        const avisosDoDono = [];
        // eslint-disable-next-line no-await-in-loop
        const r = await reservaDaOs.reservarParaOsSobTrava(db, user, {
          materialId: p.material_id, quantidade: comprado, os, recebimentoId: p.recebimento_id, avisos: avisosDoDono,
          motivo: motivoDaReabertura(os.numero_os),
          avisoDoDono: (problema) => `${problema} — a reserva da OS não foi refeita.`,
        });
        avisos.push(...avisosDoDono);
        const q = r && !r.solta_os_fechada ? Q.qtd(num(r.quantidade)) : 0;
        if (q > EPS) refeitas += 1;
        // eslint-disable-next-line no-await-in-loop
        const m = faltas.get(p.material_id) || { ...(await dbGet(db, 'SELECT codigo, unidade FROM materiais_almoxarifado WHERE id = ?',
          [p.material_id])), reservado: 0, comprado: 0 };
        m.reservado = Q.qtd(m.reservado + q);
        m.comprado = Q.qtd(m.comprado + comprado);
        faltas.set(p.material_id, m);
      }
      const lista = [...faltas.values()].filter((f) => f.comprado - f.reservado > EPS)
        .map((f) => `${f.codigo}: ${numeroPtBr(f.reservado)} de ${numeroPtBr(f.comprado)}${f.unidade ? ` ${f.unidade}` : ''}`);
      if (lista.length) avisos.push(avisoDaReabertura(os.numero_os, lista));
    });
  } catch (e) {
    console.warn(`[almoxarifado-os] reabertura da OS ${osId}: a reserva nao foi refeita: ${e.message}`);
    avisos.push(`A OS foi reaberta, mas a reserva do material comprado para ela não foi refeita (${e.message}) — reserve-o pela tela de `
      + 'Reservas do Almoxarifado.');
  }
  return { reservas_refeitas: refeitas, avisos };
}

/** Os numeros dos pedidos de compra vinculados a OS (RN-171.10), na ordem de criacao. */
async function pedidosDaOs(db, osId) {
  const linhas = await dbAll(db, 'SELECT id, numero FROM pedidos_compra WHERE os_id = ? ORDER BY id', [osId]);
  return linhas.map((l) => l.numero || `#${l.id}`);
}

function recusaExclusaoComPedido(numeroOs, numerosPedidos) {
  return `A OS ${numeroOs} tem pedido de compra vinculado (${numerosPedidos.join(', ')}) — cancele a OS em vez de excluir`;
}

module.exports = {
  liberarReservasDaOs,
  pedidosDaOs,
  recusaExclusaoComPedido,
  entrouNoFechado,
  saiuDoFechado,
  reservarDeNovoDaOsReaberta,
  motivoDaReabertura,
  ganchos,
  motivoDaLiberacao,
  PREDICADO_RESERVA_DA_OS,
};
