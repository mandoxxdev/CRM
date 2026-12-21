/** Etapa 358 (B1769 a B1771) — a situacao calculada da conta; aqui para a lista, a conta aberta e o painel usarem a mesma regua. */
const STATUS_OU_PENDENTE = "COALESCE(NULLIF(TRIM(status), ''), 'pendente')";
// um `?`: o hoje de Brasilia
const SITUACAO_SQL = `CASE WHEN ${STATUS_OU_PENDENTE} = 'pendente' AND substr(data_vencimento, 1, 10) < ? `
  + `AND TRIM(COALESCE(data_vencimento, '')) <> '' THEN 'vencido' ELSE ${STATUS_OU_PENDENTE} END`;

module.exports = { STATUS_OU_PENDENTE, SITUACAO_SQL };
