/**
 * Etapa 358 (B1769 a B1771) — a situacao calculada da conta; aqui para a lista, a conta aberta e o painel usarem a mesma regua.
 * Etapa 378 (B1897; muda a B1771): a parcial com vencimento antes de hoje tambem e 'vencido' — com a baixa em parte, a parcial e uma conta
 * em aberto de verdade (falta pagar) e o painel e o relatorio ja a contavam como vencida. A lista mostra quanto falta.
 */
const STATUS_OU_PENDENTE = "COALESCE(NULLIF(TRIM(status), ''), 'pendente')";
// um `?`: o hoje de Brasilia
const SITUACAO_SQL = `CASE WHEN ${STATUS_OU_PENDENTE} IN ('pendente', 'parcial') AND substr(data_vencimento, 1, 10) < ? `
  + `AND TRIM(COALESCE(data_vencimento, '')) <> '' THEN 'vencido' ELSE ${STATUS_OU_PENDENTE} END`;

module.exports = { STATUS_OU_PENDENTE, SITUACAO_SQL };
