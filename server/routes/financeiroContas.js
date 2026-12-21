/**
 * Etapa 358 (C411; RN-358.01/02, B1769 a B1771) — as listas de Contas a pagar e a receber do Financeiro.
 *
 * As duas rotas moravam soltas no `server/index.js` (que nenhum teste carrega) e sairam para ca na mesma posicao de registro (busca, periodo e ordem
 * iguais) para ganhar a situacao *vencido*:
 *
 *   - cada linha traz `situacao`: 'vencido' quando o status (vazio conta como 'pendente', como a tela ja mostrava) e 'pendente' e os 10
 *     primeiros caracteres do vencimento sao ANTERIORES ao hoje de Brasilia (`diaLocal.hojeLocalISO` — a mesma regua do painel do
 *     Financeiro); senao, o proprio status (vazio -> 'pendente'). `status` sai como esta gravado. NADA e gravado: a situacao e calculada a
 *     cada consulta (gravar 'vencido' viraria dado velho no dia seguinte);
 *   - `?status=` filtra pela situacao: 'vencido' traz as atrasadas, 'pendente' so as em dia (B1770); os outros valores, como antes;
 *   - 'parcial' NAO vira vencido (B1771 — o pedido e "a pendente"; o painel conta a parcial).
 *
 * O hoje e lido a cada pedido (`diaLocal.hojeLocalISO()` pelo objeto do modulo, para o teste poder fixar o relogio).
 */
const diaLocal = require('../services/diaLocal');
const { condicaoDeBusca } = require('../services/buscaSemCaixa');

const { SITUACAO_SQL } = require('../services/financeiro/situacao');
const { painelDoFinanceiro } = require('../services/financeiro/painel');

function listarContas(db, tabela, colunasBusca) {
  return (req, res) => {
    const { search, status, periodo } = req.query;
    // a situacao numa subconsulta: o `?` do hoje fica no comeco, e o WHERE de fora filtra por ela
    let query = `SELECT * FROM (SELECT *, ${SITUACAO_SQL} AS situacao FROM ${tabela}) WHERE 1=1`;
    const params = [diaLocal.hojeLocalISO()];

    // Etapa 210 (RN-210.05): pela regua sem caixa
    const busca = condicaoDeBusca(colunasBusca, search);
    if (busca.sql) {
      query += ` AND ${busca.sql}`;
      params.push(...busca.params);
    }
    if (status) {
      query += ' AND situacao = ?';
      params.push(status);
    }
    if (periodo && periodo !== 'todos') {
      // Etapa 164 (RN-164.08, B1049): o inicio do periodo no calendario de Brasilia (antes, o TZ do processo)
      const inicio = diaLocal.inicioDoPeriodoLocalISO(periodo);
      if (inicio) {
        query += ' AND data_vencimento >= ?';
        params.push(inicio);
      }
    }

    query += ' ORDER BY data_vencimento ASC';

    db.all(query, params, (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    });
  };
}

module.exports = function registrarContasFinanceiro(app, db, authenticateToken, checkModulePermission) {
  // Contas a Pagar
  app.get('/api/financeiro/contas-pagar', authenticateToken, checkModulePermission('financeiro'),
    listarContas(db, 'contas_pagar', ['descricao', 'fornecedor']));
  // Contas a Receber
  app.get('/api/financeiro/contas-receber', authenticateToken, checkModulePermission('financeiro'),
    listarContas(db, 'contas_receber', ['descricao', 'cliente']));

  // Painel Financeiro
  app.get('/api/financeiro/dashboard', authenticateToken, checkModulePermission('financeiro'), async (req, res) => {
    try {
      res.json(await painelDoFinanceiro(db, req.query));
    } catch (e) {
      console.error('[financeiro] painel:', e);
      res.status(500).json({ error: 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.' });
    }
  });
};

module.exports.SITUACAO_SQL = SITUACAO_SQL;
