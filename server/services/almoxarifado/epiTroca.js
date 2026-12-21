/**
 * Etapa 361 (RN-361.04, RN-361.05; B1784 a B1788) — a validade de uso do EPI: a data de troca e o alerta de troca. A REGRA MORA AQUI, num
 * lugar so: a ficha (`epiService.fichaDoColaborador`) e o alerta da central (`alertRegistry`, EPI_TROCA_VENCENDO) chamam `dataDeTroca`.
 *
 * - Os dias de uso sao os GRAVADOS NA ENTREGA (`entregas_epi_almoxarifado.dias_uso`, copiados do cadastro no momento — B1784), nunca os do
 *   cadastro de hoje: a ficha de quem ja recebeu nao muda quando o Compras muda o prazo.
 * - Data de troca = o dia de BRASILIA da entrega (`criado_em` e um instante UTC) + os dias de uso (B1785). Vencida = antes de hoje; no
 *   proprio dia, "troca hoje" (dias_restantes 0).
 * - O alerta (B1786): a entrega com dias cuja troca cai ate hoje + a janela, SO a mais recente de cada colaborador e EPI (a troca registrada
 *   substitui a anterior) e so de colaborador ATIVO no cadastro.
 */
const { dbAll } = require('./db');
const diaLocal = require('../diaLocal');

/** Etapa 377 (RN-377.14) — a devolucao (alias `dv`) vale: ninguem a desfez. */
const DEVOLUCAO_VALE_SQL = 'NOT EXISTS (SELECT 1 FROM desfazimentos_devolucao_epi_almoxarifado dx WHERE dx.devolucao_id = dv.id)';
/** Etapa 377 (RN-377.09) — quanto da entrega (alias `e`, ou outra expressao do id) ja voltou, e o instante da ultima volta. */
const devolvidoSql = (entregaId = 'e.id') => `COALESCE((SELECT SUM(dv.quantidade) FROM devolucoes_epi_almoxarifado dv
      WHERE dv.entrega_id = ${entregaId} AND ${DEVOLUCAO_VALE_SQL}), 0)`;
const DEVOLVIDO_EM_SQL = `(SELECT MAX(dv.devolvido_em) FROM devolucoes_epi_almoxarifado dv WHERE dv.entrega_id = e.id AND ${DEVOLUCAO_VALE_SQL})`;
/**
 * B1788 — a entrega ainda esta com o colaborador (alias `e`). Desde a Etapa 362 (RN-362.05, B1797) e "nenhuma devolucao da entrega"; desde a
 * Etapa 377 (RN-377.12, B1867), "falta voltar alguma peca" — a devolvida em parte continua com ele, e a devolucao desfeita nao conta.
 */
const AINDA_COM_O_COLABORADOR_SQL = `(e.quantidade > ${devolvidoSql()} + 0.000001)`;

/** O instante gravado (ISO com `Z`, ou `AAAA-MM-DD HH:MM:SS` UTC do SQLite) como Date; ilegivel -> null. */
function lerInstante(valor) {
  if (typeof valor !== 'string' || valor.trim() === '') return null;
  const s = valor.trim();
  const iso = s.includes('T') ? s : `${s.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Dias de uso validos: inteiro >= 1. Qualquer outra coisa -> null (sem prazo de troca). */
function diasValidos(dias) {
  const n = typeof dias === 'string' && dias.trim() !== '' ? Number(dias) : dias;
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** RN-361.04 — `AAAA-MM-DD` da troca (dia de Brasilia da entrega + dias de uso), ou null sem dias / instante ilegivel. */
function dataDeTroca(criadoEm, diasUso) {
  const dias = diasValidos(diasUso);
  const instante = lerInstante(criadoEm);
  if (dias === null || !instante) return null;
  return diaLocal.somarDiasISO(diaLocal.hojeLocalISO(instante), dias);
}

/** Dias de `hoje` ate `dia` (os dois `AAAA-MM-DD`): negativo = ja passou. */
function diasEntre(hoje, dia) {
  const ms = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return Math.round((ms(dia) - ms(hoje)) / 86400000);
}

/**
 * RN-361.05 — as trocas de EPI vencidas ou nos proximos `dias` (a janela da central). `hoje` injetavel (teste). Linha: entrega_id, numero,
 * colaborador_id, colaborador_nome, matricula, material_id, material_codigo, material_nome, criado_em, dias_uso, data_troca,
 * dias_restantes, quantidade_com_colaborador (Etapa 377: o que falta voltar). Mais antiga primeiro.
 */
async function listarTrocasDeEpi(db, { dias, hoje = diaLocal.hojeLocalISO() } = {}) {
  const janela = Number.isFinite(Number(dias)) && Number(dias) >= 0 ? Math.floor(Number(dias)) : 7;
  const limite = diaLocal.somarDiasISO(hoje, janela);
  const candidatas = await dbAll(db, `SELECT e.id AS entrega_id, e.numero, e.colaborador_id, e.colaborador_nome, e.matricula,
      e.material_id, e.material_codigo, e.material_nome, e.criado_em, e.dias_uso,
      ROUND(e.quantidade - ${devolvidoSql()}, 6) AS quantidade_com_colaborador
    FROM entregas_epi_almoxarifado e
    JOIN colaboradores c ON c.id = e.colaborador_id AND LOWER(TRIM(COALESCE(c.status, ''))) = 'ativo'
    WHERE e.dias_uso IS NOT NULL
      AND ${AINDA_COM_O_COLABORADOR_SQL}
      AND NOT EXISTS (SELECT 1 FROM entregas_epi_almoxarifado p
        WHERE p.colaborador_id = e.colaborador_id AND p.material_id = e.material_id
          AND (p.criado_em > e.criado_em OR (p.criado_em = e.criado_em AND p.id > e.id)))`);
  return candidatas
    .map((l) => {
      const troca = dataDeTroca(l.criado_em, l.dias_uso);
      return troca ? { ...l, data_troca: troca, dias_restantes: diasEntre(hoje, troca) } : null;
    })
    .filter((l) => l && l.data_troca <= limite)
    .sort((a, b) => (a.data_troca < b.data_troca ? -1 : a.data_troca > b.data_troca ? 1 : a.entrega_id - b.entrega_id));
}

module.exports = { AINDA_COM_O_COLABORADOR_SQL, devolvidoSql, DEVOLVIDO_EM_SQL, diasDoCadastro: diasValidos, dataDeTroca, diasEntre, listarTrocasDeEpi };
