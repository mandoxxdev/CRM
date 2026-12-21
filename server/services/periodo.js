/**
 * O periodo (De / Ate) de uma lista ou relatorio: as duas pontas opcionais, cada uma um dia que existe, e a inicial nao depois da final.
 * Nasceu nos Relatorios do Frota (Etapa 12 da Frota, RN-F12.05/06) e passou para aqui na Etapa 377, quando as listas do Almoxarifado
 * (Movimentacoes, Devolucoes, Historico de inspecoes, Remessas a terceiros) ganharam o mesmo filtro.
 */
function erro(status, msg) {
  const err = new Error(msg);
  err.status = status;
  return err;
}

const MSG_DATA_INICIAL = 'Data inicial inválida. Use o formato AAAA-MM-DD.';
const MSG_DATA_FINAL = 'Data final inválida. Use o formato AAAA-MM-DD.';

/** RN-F12.05: '' ou ausente -> null; 'AAAA-MM-DD' (hora depois aceita) de um dia que existe -> 'AAAA-MM-DD'; o resto -> 400 `msg`. */
function lerDiaDoPeriodo(v, msg) {
  if (v === undefined || v === null || v === '') return null;
  // Fase 5 (2): depois do dia, so uma hora de verdade (HH:MM[:SS[.fff]] e fuso opcional) — antes `[T ].*` aceitava "2026-11-01 lixo"
  const m = typeof v === 'string'
    ? /^(\d{4})-(\d{2})-(\d{2})(?:[T ]([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(v.trim()) : null;
  if (!m) throw erro(400, msg);
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(0);
  d.setUTCFullYear(ano, mes - 1, dia);
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) throw erro(400, msg); // 2026-02-30
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/**
 * Frota Etapa 12 (E15, RN-F12.05/06): o periodo dos relatorios e da planilha. Antes uma data torta comparava como texto e o invertido
 * dava tabelas vazias, sem aviso. Devolve `{ data_inicio, data_fim }` normalizados (ou null); torta ou invertido -> 400.
 */
function lerPeriodo({ data_inicio: inicioBruto, data_fim: fimBruto } = {}) {
  const data_inicio = lerDiaDoPeriodo(inicioBruto, MSG_DATA_INICIAL);
  const data_fim = lerDiaDoPeriodo(fimBruto, MSG_DATA_FINAL);
  if (data_inicio && data_fim && data_inicio > data_fim) {
    const br = (iso) => iso.split('-').reverse().join('/');
    throw erro(400, `A data inicial (${br(data_inicio)}) é depois da data final (${br(data_fim)}). Corrija o período.`);
  }
  return { data_inicio, data_fim };
}

/**
 * Etapa 377: o filtro SQL do periodo ja lido. `expr` da o dia 'AAAA-MM-DD' da linha — para instante gravado em UTC
 * (CURRENT_TIMESTAMP), passe `DATE(col, ?)` com `paramsExpr = [diaLocal.modificadorDoFuso()]`, para o dia de Brasilia.
 */
function filtroDoPeriodoSql(expr, { data_inicio: inicio, data_fim: fim } = {}, paramsExpr = []) {
  const partes = [];
  const params = [];
  if (inicio) { partes.push(`${expr} >= ?`); params.push(...paramsExpr, inicio); }
  if (fim) { partes.push(`${expr} <= ?`); params.push(...paramsExpr, fim); }
  return { sql: partes.length ? ` AND ${partes.join(' AND ')}` : '', params };
}

module.exports = { lerPeriodo, lerDiaDoPeriodo, filtroDoPeriodoSql, MSG_DATA_INICIAL, MSG_DATA_FINAL };
