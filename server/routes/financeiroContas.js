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
 * Financeiro 2 (Etapa 373): criar e editar no fluxo de caixa e nos bancos (services/financeiro/caixa.js); as duas listas vieram do `index.js`.
 *
 * O hoje e lido a cada pedido (`diaLocal.hojeLocalISO()` pelo objeto do modulo, para o teste poder fixar o relogio).
 */
const diaLocal = require('../services/diaLocal');
const { condicaoDeBusca } = require('../services/buscaSemCaixa');

const { SITUACAO_SQL } = require('../services/financeiro/situacao');
const contas = require('../services/financeiro/contas');
const { relatorioDeContas, relatorioDePagamentos } = require('../services/financeiro/relatorio');
const { painelDoFinanceiro } = require('../services/financeiro/painel');
const { registrarAlteracao, reais, dia } = require('../services/financeiro/registroAlteracao');
const caixa = require('../services/financeiro/caixa');
const pagamentos = require('../services/financeiro/pagamentos');

const MSG_FALHA = 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.';
/** Etapa 384 (RN-384.05): a falha das listas sai com a frase simples (como a RN-379.09); o texto do banco fica so no log do servidor. */
const falhaDaLista = (res, req, e) => {
  console.error('[financeiro]', req.method, req.path, e);
  return res.status(500).json({ error: MSG_FALHA });
};
const ROTULOS = {
  data: 'data', nome: 'nome', banco: 'banco', agencia: 'agência', conta: 'número da conta', saldo: 'saldo', tipo: 'tipo',
  descricao: 'descrição', fornecedor: 'fornecedor', cliente: 'cliente', valor: 'valor', data_vencimento: 'vencimento', categoria: 'categoria', observacoes: 'observações',
};

function listarContas(db, t, colunasBusca) {
  return async (req, res) => {
    const { search, status, periodo } = req.query;
    try {
      await pagamentos.garantirPagamentos(db);
    } catch (e) {
      return falhaDaLista(res, req, e);
    }
    // a situacao numa subconsulta: o `?` do hoje fica no comeco, e o WHERE de fora filtra por ela. Etapa 378: com o resumo dos pagamentos
    // (`pago`, `juros`, `desconto`, `valor_pago`, `falta`, `pagamentos_qtd`)
    let query = `SELECT * FROM (SELECT a.*, ${SITUACAO_SQL} AS situacao, ${pagamentos.colunasDoResumo(t, 'a')} FROM ${t.tabela} a) WHERE 1=1`;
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

    return db.all(query, params, (err, rows) => {
      if (err) return falhaDaLista(res, req, err);
      return res.json(rows);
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
/** "pagamento de R$ 400,00 em 10/12/2026 (juros R$ 5,00; desconto R$ 1,00; pago R$ 404,00)" */
const fraseDoPagamento = (t, p) => {
  const extras = [p.juros ? `juros ${reais(p.juros)}` : '', p.desconto ? `desconto ${reais(p.desconto)}` : ''].filter(Boolean);
  return `${t.lancamento} de ${reais(p.principal)} em ${dia(p.data)}${extras.length ? ` (${extras.join('; ')}; ${t.quitado === 'pago' ? 'pago' : 'recebido'} ${reais(p.valor_pago)})` : ''}`;
};
const fraseDaSituacao = (t, c) => (c.status === t.quitado ? `${t.feita}` : `falta ${reais(c.falta)}`);
/** Com um pagamento so e a conta quitada, a frase de antes da Etapa 378; senao, qual pagamento saiu e quanto falta agora. */
const fraseDoDesfazer = (t, { antes, pagamento, conta }) => {
  if (antes.status === t.quitado && antes.pagamentos.length <= 1) {
    return `Baixa desfeita: ${nomeDa(t, antes)}, que estava ${t.feita} em ${dia(pagamento.data)}: ${reais(pagamento.principal)}.`;
  }
  const oQue = `${t.lancamento[0].toUpperCase()}${t.lancamento.slice(1)} desfeito`;
  return `${oQue}: ${nomeDa(t, antes)}: ${fraseDoPagamento(t, pagamento)}; agora ${fraseDaSituacao(t, conta)}.`;
};
const valorDe = (campo, v) => {
  if (campo === 'valor' || campo === 'saldo') return reais(v);
  if (campo === 'data_vencimento' || campo === 'data') return dia(v);
  if (v === 'saida') return 'saída';
  return v ? `"${v}"` : 'vazio';
};

function acoesDaConta(db, t) {
  return {
    listar: listarContas(db, t, ['descricao', t.pessoa]),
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
      const c = await contas.darBaixa(db, t, idDaRota(req), req.body, req.user);
      await registrarAlteracao(db, req, 'dar_baixa', `${nomeDa(t, c)}: ${fraseDoPagamento(t, c.pagamento)}; ${fraseDaSituacao(t, c)}.`);
      res.json(c);
    }),

    desfazer: rota(async (req, res) => {
      // Etapa 385 (RN-385.03): o ultimo pagamento que a lista mostrava (ausente = o cliente antigo, sem conferencia)
      const corpo = req.body && typeof req.body === 'object' ? req.body : {};
      const r = await contas.desfazerBaixa(db, t, idDaRota(req), 'ultimo_pagamento_id' in corpo ? corpo.ultimo_pagamento_id : undefined);
      await registrarAlteracao(db, req, 'desfazer_baixa', fraseDoDesfazer(t, r));
      res.json(r.conta);
    }),

    desfazerPagamento: rota(async (req, res) => {
      // Etapa 385 (RN-385.03): o id 0 nao e "o ultimo" (o servico le o vazio assim) — so inteiro positivo; o resto nao existe
      const pid = /^[1-9]\d{0,14}$/.test(req.params.pagamentoId) ? Number(req.params.pagamentoId) : -1;
      const r = await contas.desfazerPagamento(db, t, idDaRota(req), pid);
      await registrarAlteracao(db, req, 'desfazer_baixa', fraseDoDesfazer(t, r));
      res.json(r.conta);
    }),

    excluir: rota(async (req, res) => {
      const c = await contas.excluir(db, t, idDaRota(req));
      await registrarAlteracao(db, req, 'excluir_conta', `${nomeDa(t, c)} excluída: ${reais(c.valor)}, vencimento ${dia(c.data_vencimento)}, situação ${c.situacao}.`);
      res.json({ message: 'Item excluído com sucesso' });
    }),
  };
}

/** As listas do fluxo de caixa e dos bancos: sairam do `index.js` (Financeiro 2) com o filtro e a ordem de antes. */
const listarFluxo = (db) => (req, res) => {
  const inicio = diaLocal.inicioDoPeriodoLocalISO(req.query.periodo); // Etapa 164 (RN-164.08): no calendario de Brasilia; sem periodo, `null`
  db.all(`SELECT * FROM fluxo_caixa${inicio ? ' WHERE data >= ?' : ''} ORDER BY data DESC, id DESC`, inicio ? [inicio] : [], (err, rows) => {
    if (err) return falhaDaLista(res, req, err);
    return res.json(rows);
  });
};
const listarBancos = (db) => (req, res) => {
  const busca = condicaoDeBusca(['nome', 'banco'], req.query.search); // Etapa 210 (RN-210.05): pela regua sem caixa
  db.all(`SELECT * FROM bancos${busca.sql ? ` WHERE ${busca.sql}` : ''} ORDER BY nome ASC`, busca.sql ? busca.params : [], (err, rows) => {
    if (err) return falhaDaLista(res, req, err);
    return res.json(rows);
  });
};

/** O nome no registro, e o resumo do que foi criado ou excluido. */
const FRASES_DO_CAIXA = {
  'fluxo-caixa': {
    nome: (l) => `Lançamento do fluxo de caixa nº ${l.id} "${l.descricao}"`, genero: 'o', acao: 'lancamento',
    resumo: (l) => `${l.tipo === 'entrada' ? 'entrada' : 'saída'} de ${reais(l.valor)} em ${dia(l.data)}`,
  },
  bancos: { nome: (b) => `Conta bancária nº ${b.id} "${b.nome}"`, genero: 'a', acao: 'banco', resumo: (b) => `saldo ${reais(b.saldo)}` },
};

function acoesDoCaixa(db, tipo) {
  const t = caixa.TIPOS[tipo];
  const f = FRASES_DO_CAIXA[tipo];
  return {
    detalhe: rota(async (req, res) => { res.json(await caixa.ler(db, t, idDaRota(req))); }),
    criar: rota(async (req, res) => {
      const item = await caixa.criar(db, t, req.body);
      await registrarAlteracao(db, req, `criar_${f.acao}`, `${f.nome(item)} criad${f.genero}: ${f.resumo(item)}.`);
      res.status(201).json(item);
    }),
    editar: rota(async (req, res) => {
      const { antes, item, mudou } = await caixa.editar(db, t, idDaRota(req), req.body);
      if (mudou.length) {
        const oQue = mudou.map((k) => `${ROTULOS[k]} de ${valorDe(k, antes[k])} para ${valorDe(k, item[k])}`).join('; ');
        await registrarAlteracao(db, req, `editar_${f.acao}`, `${f.nome(antes)} alterad${f.genero}: ${oQue}.`);
      }
      res.json(item);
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
  app.delete('/api/financeiro/contas-pagar/:id/pagamentos/:pagamentoId', authenticateToken, portao, pagar.desfazerPagamento);
  app.delete('/api/financeiro/contas-pagar/:id', authenticateToken, portao, pagar.excluir);

  app.get('/api/financeiro/contas-receber', authenticateToken, portao, receber.listar);
  app.get('/api/financeiro/contas-receber/sugestoes', authenticateToken, portao, receber.sugestoes);
  app.get('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.detalhe);
  app.post('/api/financeiro/contas-receber', authenticateToken, portao, receber.criar);
  app.put('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.editar);
  app.post('/api/financeiro/contas-receber/:id/baixa', authenticateToken, portao, receber.darBaixa);
  app.post('/api/financeiro/contas-receber/:id/desfazer-baixa', authenticateToken, portao, receber.desfazer);
  app.delete('/api/financeiro/contas-receber/:id/pagamentos/:pagamentoId', authenticateToken, portao, receber.desfazerPagamento);
  app.delete('/api/financeiro/contas-receber/:id', authenticateToken, portao, receber.excluir);

  app.get('/api/financeiro/dashboard', authenticateToken, portao, rota(async (req, res) => { res.json(await painelDoFinanceiro(db, req.query)); }));

  app.get('/api/financeiro/relatorios/contas-pagar', authenticateToken, portao, rota(async (req, res) => {
    res.json(await relatorioDeContas(db, contas.TIPOS['contas-pagar'], req.query));
  }));
  app.get('/api/financeiro/relatorios/contas-receber', authenticateToken, portao, rota(async (req, res) => {
    res.json(await relatorioDeContas(db, contas.TIPOS['contas-receber'], req.query));
  }));
  // Etapa 380: pelo dia do pagamento (ou do recebimento), com os pagamentos da baixa em parte
  app.get('/api/financeiro/relatorios/pagamentos-pagar', authenticateToken, portao, rota(async (req, res) => {
    res.json(await relatorioDePagamentos(db, contas.TIPOS['contas-pagar'], req.query));
  }));
  app.get('/api/financeiro/relatorios/pagamentos-receber', authenticateToken, portao, rota(async (req, res) => {
    res.json(await relatorioDePagamentos(db, contas.TIPOS['contas-receber'], req.query));
  }));

  const fluxo = acoesDoCaixa(db, 'fluxo-caixa');
  app.get('/api/financeiro/fluxo-caixa', authenticateToken, portao, listarFluxo(db));
  app.get('/api/financeiro/fluxo-caixa/sugestoes', authenticateToken, portao, rota(async (req, res) => { res.json({ categorias: await caixa.categorias(db) }); }));
  app.get('/api/financeiro/fluxo-caixa/:id', authenticateToken, portao, fluxo.detalhe);
  app.post('/api/financeiro/fluxo-caixa', authenticateToken, portao, fluxo.criar);
  app.put('/api/financeiro/fluxo-caixa/:id', authenticateToken, portao, fluxo.editar);

  const bancos = acoesDoCaixa(db, 'bancos');
  app.get('/api/financeiro/bancos', authenticateToken, portao, listarBancos(db));
  app.get('/api/financeiro/bancos/:id', authenticateToken, portao, bancos.detalhe);
  app.post('/api/financeiro/bancos', authenticateToken, portao, bancos.criar);
  app.put('/api/financeiro/bancos/:id', authenticateToken, portao, bancos.editar);

  // Fluxo de caixa e bancos (as contas tem a exclusao propria, acima)
  app.delete('/api/financeiro/:tipo/:id', authenticateToken, portao, rota(async (req, res) => {
    const { tipo } = req.params;
    if (!Object.keys(caixa.TIPOS).includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
    const id = idDaRota(req);
    if (!id) return res.status(400).json({ error: 'ID inválido' });
    const item = await caixa.excluir(db, caixa.TIPOS[tipo], id);
    if (!item) return res.status(404).json({ error: 'Item não encontrado' });
    const f = FRASES_DO_CAIXA[tipo];
    await registrarAlteracao(db, req, `excluir_${f.acao}`, `${f.nome(item)} excluíd${f.genero}: ${f.resumo(item)}.`);
    return res.json({ message: 'Item excluído com sucesso' });
  }));
};

module.exports.SITUACAO_SQL = SITUACAO_SQL;
