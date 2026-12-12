/**
 * Etapa 332 (RN-PC.18, 1a parte; RN-332.04/07/08/09) — a "reserva do departamento": a parte de um item de pedido de compra dividido
 * entre destinos (Etapa 324, `itens_pedido_compra_destinos.tipo = 'setor'`) que e de um departamento fica, na chegada da nota, presa
 * para esse departamento.
 *
 * PREDICADO CONGELADO: `status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino = ? AND recebimento_id IS NOT NULL`. Nasce MANUAL (sem
 * requisicao), com `setor_destino` = o NOME do departamento (`setores_requisicao_almoxarifado.nome`, a mesma chave de
 * `requisicoes_almoxarifado.departamento`), `recebimento_id` da nota, sem `expira_em` e com `os_id` nulo.
 *
 * Quem a consome: desde a Etapa 333 a requisicao do MESMO departamento (pelo `chaveDoSetor`) a converte na aprovacao
 * (`reservasDoSetorParaRequisicao`, `requisitionService.converterReservasProprias`), e o Almoxarifado a passa a outro destino do item pelo
 * ajuste da separacao (`ajusteDaSeparacao.js`). Ate a 332 este comentario dizia "a etapa seguinte": ela so nascia, aparecia na lista,
 * saia pela liberacao manual e o estorno da nota a soltava.
 *
 * Modulo sem ciclo: requer db, stockService, caixaSql, quantidade e ownerRules (lazy).
 */
const { dbGet, dbAll } = require('./db');
const stockService = require('./stockService');
const caixaSql = require('./caixaSql');
const Q = require('./quantidade');

const EPS = 1e-9;
const PREDICADO_RESERVA_DO_SETOR_SQL = "status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino = ? AND recebimento_id IS NOT NULL";

const num = (v) => Number(v) || 0;
const motivoReservaDoSetor = (nome) => `Compra para o departamento ${nome}`;

/** A chave de comparacao do nome de um departamento: sem caixa, sem acento, espacos colapsados (a regua da Etapa 331). Etapa 333: movida
 * de `reservaChegadaService` (a chegada da 332 e a aprovacao casam pela mesma). */
function chaveDoSetor(nome) {
  return String(nome == null ? '' : nome).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Etapa 333 (RN-333.01/02/05) — as reservas do departamento do material que a requisicao do departamento `departamento` (o texto gravado
 * na requisicao) pode converter, mais antigas primeiro: o predicado congelado, com o `setor_destino` casando pelo `chaveDoSetor`. O
 * departamento desativado depois da requisicao continua casando (o nome gravado manda). Vazio nunca casa.
 * @returns {Promise<Array<{id, setor_destino, recebimento_id, material_id, saldo}>>}
 */
async function reservasDoSetorParaRequisicao(db, materialId, departamento) {
  const chave = chaveDoSetor(departamento);
  if (!chave) return [];
  const linhas = await dbAll(db, `SELECT id, setor_destino, recebimento_id, material_id,
      quantidade - COALESCE(quantidade_utilizada, 0) AS saldo
    FROM reservas_material_almoxarifado
    WHERE status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino IS NOT NULL AND recebimento_id IS NOT NULL AND material_id = ?
    ORDER BY id`, [materialId]);
  return linhas.filter((l) => num(l.saldo) > EPS && chaveDoSetor(l.setor_destino) === chave)
    .map((l) => ({ ...l, saldo: num(l.saldo) }));
}

function avisoSeNaoForTabelaAusente(onde, e) {
  if (!/no such (table|column)/i.test(String(e && e.message))) {
    console.warn(`[almoxarifado-reserva-setor] ${onde} falhou: ${e.message}`);
  }
}

/** RN-332.07 — o departamento existe e esta ATIVO (Compras -> Departamentos, Etapa 331)? Sem a tabela: nao. */
async function setorAtivo(db, nome) {
  if (nome == null || String(nome).trim() === '') return false;
  try {
    const r = await dbGet(db, 'SELECT 1 AS ok FROM setores_requisicao_almoxarifado WHERE nome = ? AND ativo = 1', [String(nome).trim()]);
    return !!r;
  } catch (e) {
    avisoSeNaoForTabelaAusente('leitura do departamento', e);
    return false;
  }
}

/**
 * RN-332.08 — o que ESTA nota ja reservou para o departamento deste material (qualquer status), pela quantidade ORIGINAL (a
 * movimentacao RESERVA): a liberacao parcial reduz `quantidade` da linha e faria a retomada reservar de novo.
 */
async function jaReservadoDaNotaParaSetor(db, recebimentoId, materialId, setor) {
  const row = await dbGet(db, `SELECT COALESCE(SUM(COALESCE((SELECT SUM(mv.quantidade) FROM movimentacoes_almoxarifado mv
        WHERE mv.reserva_id = rs.id AND mv.tipo = 'RESERVA'), rs.quantidade)), 0) AS total
    FROM reservas_material_almoxarifado rs
    WHERE rs.recebimento_id = ? AND rs.material_id = ? AND rs.origem = 'MANUAL' AND rs.setor_destino = ?`,
  [recebimentoId, materialId, setor]);
  return num(row && row.total);
}

/**
 * RN-332.04 — cria a reserva do departamento SOB A TRAVA que quem chama ja segura (a secao da nota; `criarReservaSemTrava`, nunca
 * aninha). Teto = min(quantidade, livre de caixa do material agora), como a da OS. RN-332.07: material de cliente (a saida para uma
 * requisicao sem OS nem projeto nao passa na regra do dono) nao reserva. Nunca lanca: falhou, `console.warn` e devolve null.
 * @returns {Promise<{reserva_id, material_id, setor, quantidade}|null>}
 */
async function reservarParaSetorSobTrava(db, user, { materialId, quantidade, setor, recebimentoId }) {
  if (!(num(quantidade) > EPS) || !setor) return null;
  try {
    const m = await dbGet(db, `SELECT *, ${caixaSql.livreDeCaixaSql()} AS livre FROM materiais_almoxarifado WHERE id = ?`, [materialId]);
    if (!m) return null;
    // eslint-disable-next-line global-require
    if (!(await require('./ownerRules').saidaPassaNaRegraDoDono(db, m, null, null))) {
      console.warn(`[almoxarifado-reserva-setor] Nao reservado para o departamento ${setor} (recebimento ${recebimentoId}): `
        + `o material ${m.codigo} e de cliente`);
      return null;
    }
    const q = Q.qtd(Math.min(num(quantidade), Math.max(0, num(m.livre))));
    if (!(q > EPS)) return null;
    const motivo = motivoReservaDoSetor(setor);
    const r = await stockService.criarReservaSemTrava(db, user, { material_id: materialId, quantidade: q, observacoes: motivo },
      { sistema: true, recebimento_id: recebimentoId, setor_destino: setor, motivo, semExpiracao: true });
    return { reserva_id: r.id, material_id: Number(materialId), setor, quantidade: q };
  } catch (e) {
    console.warn(`[almoxarifado-reserva-setor] Falha ao reservar o material ${materialId} para o departamento ${setor} `
      + `(recebimento ${recebimentoId}): ${e.message}`);
    return null;
  }
}

/**
 * RN-332.09 — recria a reserva do departamento que o estorno soltou e o estorno nao aconteceu. Pelo `criarReserva` (com
 * `naTravaDoMaterial`: dentro da secao do estorno roda direto). Nunca lanca.
 */
async function recriarReservaDoSetor(db, user, { material_id: materialId, quantidade, setor_destino: setor, recebimento_id: recebimentoId },
  motivoRecriacao) {
  try {
    const r = await stockService.criarReserva(db, user, {
      material_id: materialId, quantidade, observacoes: `${motivoReservaDoSetor(setor)} — ${motivoRecriacao}`,
    }, { sistema: true, recebimento_id: recebimentoId, setor_destino: setor, motivo: motivoReservaDoSetor(setor), semExpiracao: true });
    return r.id;
  } catch (e) {
    console.warn(`[almoxarifado-reserva-setor] Falha ao recriar a reserva do departamento ${setor} (material ${materialId}, `
      + `${quantidade}): ${e.message}`);
    return null;
  }
}

module.exports = {
  PREDICADO_RESERVA_DO_SETOR_SQL,
  motivoReservaDoSetor,
  chaveDoSetor,
  reservasDoSetorParaRequisicao,
  setorAtivo,
  jaReservadoDaNotaParaSetor,
  reservarParaSetorSobTrava,
  recriarReservaDoSetor,
};
