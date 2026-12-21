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
 * Financeiro 1 (Etapa 372, B1825 a B1831): criar, editar, dar baixa, desfazer e excluir — as regras em services/financeiro/contas.js. O painel
 * e o DELETE generico (`/:tipo/:id`, tambem do fluxo de caixa e dos bancos) vieram do `index.js` para ca.
 *
 * O hoje e lido a cada pedido (`diaLocal.hojeLocalISO()` pelo objeto do modulo, para o teste poder fixar o relogio).
 */
const diaLocal = require('../services/diaLocal');
const { condicaoDeBusca } = require('../services/buscaSemCaixa');

const { SITUACAO_SQL } = require('../services/financeiro/situacao');
const contas = require('../services/financeiro/contas');
const { painelDoFinanceiro } = require('../services/financeiro/painel');
const { registrarAlteracao, reais, dia } = require('../services/financeiro/registroAlteracao');
const { dbRun } = require('../services/almoxarifado/db');

const MSG_FALHA = 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.';
const TABELAS_SEM_REGRA = new Map([['fluxo-caixa', 'fluxo_caixa'], ['bancos', 'bancos']]);
const ROTULOS = {
  descricao: 'descrição', fornecedor: 'fornecedor', cliente: 'cliente', valor: 'valor', data_vencimento: 'vencimento', categoria: 'categoria', observacoes: 'observações',
};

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

/** O id da URL: so digitos (o `parseInt` lia '12abc' como 12 e excluia a conta 12). Outra coisa = a conta nao existe. */
function idDaRota(req) {
  return /^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0;
}

/** A recusa (4xx, com `mensagemUsuario`) sai com a sua frase; o resto e falha do sistema. */
const rota = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e.mensagemUsuario) return res.status(e.status).json({ error: e.mensagemUsuario });
    console.error('[financeiro]', req.method, req.path, e);
    return res.status(500).json({ error: MSG_FALHA });
  }
  return undefined;
};

const nomeDa = (t, c) => `${t.nome} nº ${c.id} "${c.descricao}"`;
const valorDe = (campo, v) => {
  if (campo === 'valor') return reais(v);
  if (campo === 'data_vencimento') return dia(v);
  return v ? `"${v}"` : 'vazio';
};

function acoesDaConta(db, t) {
  return {
    listar: listarContas(db, t.tabela, ['descricao', t.pessoa]),
    sugestoes: rota(async (req, res) => { res.json(await contas.sugestoes(db, t)); }),
    detalhe: rota(async (req, res) => { res.json(await contas.detalhe(db, t, idDaRota(req))); }),

    criar: rota(async (req, res) => {
      const c = await contas.criar(db, t, req.body);
      await registrarAlteracao(db, req, 'criar_conta', `${nomeDa(t, c)} criada: ${reais(c.valor)}, vencimento ${dia(c.data_vencimento)}.`);
      res.status(201).json(c);
    }),

    editar: rota(async (req, res) => {
      const { antes, conta, mudou } = await contas.editar(db, t, idDaRota(req), req.body);
      if (mudou.length) {
        const oQue = mudou.map((k) => `${ROTULOS[k]} de ${valorDe(k, antes[k])} para ${valorDe(k, conta[k])}`).join('; ');
        await registrarAlteracao(db, req, 'editar_conta', `${nomeDa(t, antes)} alterada: ${oQue}.`);
      }
      res.json(conta);
    }),

    darBaixa: rota(async (req, res) => {
      const c = await contas.darBaixa(db, t, idDaRota(req), req.body);
      await registrarAlteracao(db, req, 'dar_baixa', `${nomeDa(t, c)} ${t.feita} em ${dia(c[t.dataBaixa])}: ${reais(c.valor)}.`);
      res.json(c);
    }),

    desfazer: rota(async (req, res) => {
      const { antes, conta } = await contas.desfazerBaixa(db, t, idDaRota(req));
      await registrarAlteracao(db, req, 'desfazer_baixa', `Baixa desfeita: ${nomeDa(t, antes)}, que estava ${t.feita} em ${dia(antes[t.dataBaixa])}: ${reais(antes.valor)}.`);
      res.json(conta);
    }),

    excluir: rota(async (req, res) => {
      const c = await contas.excluir(db, t, idDaRota(req));
      await registrarAlteracao(db, req, 'excluir_conta', `${nomeDa(t, c)} excluída: ${reais(c.valor)}, vencimento ${dia(c.data_vencimento)}, situação ${c.situacao}.`);
      res.json({ message: 'Item excluído com sucesso' });
    }),
  };
}

module.exports = function registrarContasFinanceiro(app, db, authenticateToken, checkModulePermission) {
  const portao = checkModulePermission('financeiro');
  const pagar = acoesDaConta(db, contas.TIPOS['contas-pagar']);
  const receber = acoesDaConta(db, contas.TIPOS['contas-receber']);

  app.get('/api/financeiro/contas-pagar', authenticateToken, portao, pagar.listar);
  app.get('/api/financeiro/contas-pagar/sugestoes', authenticateToken, portao, pagar.sugestoes);
  app.get('/api/financeiro/contas-pagar/:id', authenticateToken, portao, pagar.detalhe);
  app.post('/api/financeiro/contas-pagar', authenticateToken, portao, pagar.criar);
  app.put('/api/financeiro/contas-pagar/:id', authenticateToken, portao, pagar.editar);
  app.post('/api/financeiro/contas-pagar/:id/baixa', authenticateToken, portao, pagar.darBaixa);
  app.post('/api/financeiro/contas-pagar/:id/desfazer-baixa', authenticateToken, portao, pagar.desfazer);
  app.delete('/api/financeiro/contas-pagar/:id', authenticateToken, portao, pagar.excluir);

  app.get('/api/financeiro/contas-receber', authenticateToken, portao, receber.listar);
  app.get('/api/financeiro/contas-receber/sugestoes', authenticateToken, portao, receber.sugestoes);
  app.get('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.detalhe);
  app.post('/api/financeiro/contas-receber', authenticateToken, portao, receber.criar);
  app.put('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.editar);
  app.post('/api/financeiro/contas-receber/:id/baixa', authenticateToken, portao, receber.darBaixa);
  app.post('/api/financeiro/contas-receber/:id/desfazer-baixa', authenticateToken, portao, receber.desfazer);
  app.delete('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.excluir);

  app.get('/api/financeiro/dashboard', authenticateToken, portao, rota(async (req, res) => { res.json(await painelDoFinanceiro(db, req.query)); }));

  // Fluxo de caixa e bancos (as contas tem a exclusao propria, acima)
  app.delete('/api/financeiro/:tipo/:id', authenticateToken, portao, rota(async (req, res) => {
    const tabela = TABELAS_SEM_REGRA.get(req.params.tipo);
    if (!tabela) return res.status(400).json({ error: 'Tipo inválido' });
    const id = idDaRota(req);
    if (!id) return res.status(400).json({ error: 'ID inválido' });
    const r = await dbRun(db, `DELETE FROM ${tabela} WHERE id = ?`, [id]);
    if (!r.changes) return res.status(404).json({ error: 'Item não encontrado' });
    return res.json({ message: 'Item excluído com sucesso' });
  }));
};

module.exports.SITUACAO_SQL = SITUACAO_SQL;
