/**
 * Compras 1 (Etapa 375) — as solicitacoes de compra dos setores (material de escritorio): criar, as minhas, a fila do Compras, o detalhe, os
 * dados para o pedido e a decisao. Moravam no `server/index.js`; vieram na mesma posicao de registro e com o mesmo portao: criar e ver as
 * proprias, qualquer usuario logado; o resto, o modulo Compras. As regras estao em services/compras/solicitacaoDoSetor.js.
 */
const { dbAll, dbRun } = require('../services/almoxarifado/db');
const { condicaoDeBusca } = require('../services/buscaSemCaixa');
const solicitacaoDoSetor = require('../services/compras/solicitacaoDoSetor');

const { COLUNAS_DO_PEDIDO, JOIN_DO_PEDIDO } = solicitacaoDoSetor;
const MSG_FALHA = 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.';

const rota = (fn) => async (req, res) => {
  try {
    res.json(await fn(req));
  } catch (e) {
    if (e.mensagemUsuario) return res.status(e.status).json({ error: e.mensagemUsuario });
    console.error('[solicitacoes-compra]', req.method, req.path, e);
    return res.status(500).json({ error: MSG_FALHA });
  }
  return undefined;
};

/** A ultima decisao da solicitacao. */
const ULTIMA = (coluna, join = '') => `(SELECT ${coluna} FROM solicitacoes_compra_decisoes d ${join} WHERE d.solicitacao_id = sc.id ORDER BY d.created_at DESC, d.id DESC LIMIT 1)`;
const DECISOR = `${ULTIMA('u2.nome', 'JOIN usuarios u2 ON u2.id = d.decisor_usuario_id')} AS decisor_nome`;

module.exports = (app, db, authenticateToken, checkModulePermission, assinadoresCrm) => {
  const doCompras = [authenticateToken, checkModulePermission('compras')];

  // Criar (qualquer modulo/setor)
  app.post('/api/solicitacoes-compra', authenticateToken, async (req, res) => {
    const { setor, titulo, observacoes, itens } = req.body || {};
    const s = String(setor || '').trim();
    if (!s) return res.status(400).json({ error: 'Setor é obrigatório' });
    if (!Array.isArray(itens) || itens.length === 0) return res.status(400).json({ error: 'Informe itens' });
    const limpos = itens.map((it) => ({
      material_tipo: String(it.material_tipo || 'escritorio'),
      material_id: it.material_id != null ? parseInt(it.material_id, 10) : null,
      nome: String(it.nome || '').trim(),
      descricao: String(it.descricao || '').trim() || null,
      unidade: String(it.unidade || '').trim() || null,
      quantidade: Number(it.quantidade),
      valor_unitario: it.valor_unitario != null ? Number(it.valor_unitario) : null,
      foto_url: String(it.foto_url || '').trim().split('?')[0] || null, // sem o prazo do endereco: quem le recebe um novo
    })).filter((it) => it.nome && it.quantidade > 0);
    if (limpos.length === 0) return res.status(400).json({ error: 'Itens inválidos' });
    return rota(async () => {
      const id = (await dbRun(db, "INSERT INTO solicitacoes_compra (solicitante_usuario_id, setor, titulo, observacoes, status) VALUES (?, ?, ?, ?, 'pendente')",
        [req.user.id, s, (titulo || '').trim() || null, (observacoes || '').trim() || null])).lastID;
      for (const it of limpos) {
        await dbRun(db, `INSERT INTO solicitacoes_compra_itens (solicitacao_id, material_tipo, material_id, nome, descricao, unidade, quantidade, valor_unitario, foto_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, it.material_tipo, it.material_id, it.nome, it.descricao, it.unidade, it.quantidade, it.valor_unitario, it.foto_url]);
      }
      return { id, status: 'pendente' };
    })(req, res);
  });

  app.get('/api/solicitacoes-compra/minhas', authenticateToken, rota(async (req) => ({
    solicitacoes: await dbAll(db, `SELECT sc.*, ${COLUNAS_DO_PEDIDO}, ${DECISOR} FROM solicitacoes_compra sc ${JOIN_DO_PEDIDO}
      WHERE sc.solicitante_usuario_id = ? ORDER BY sc.id DESC`, [req.user.id]),
  })));

  app.get('/api/compras/solicitacoes-compra', ...doCompras, rota(async (req) => {
    const { setor, status, q, from, to } = req.query;
    const onde = [];
    const params = [];
    const filtrar = (sql, ...valores) => { onde.push(sql); params.push(...valores); };
    if (setor) filtrar('sc.setor = ?', String(setor));
    if (status) filtrar('sc.status = ?', String(status));
    // Etapa 210 (RN-210.05): o LOWER do SQLite nao baixa a letra acentuada; a regua sem caixa acha nas duas caixas
    const busca = q ? condicaoDeBusca(['sc.titulo', 'sc.observacoes'], String(q)) : {};
    if (busca.sql) filtrar(busca.sql, ...busca.params);
    if (from) filtrar('date(sc.created_at) >= date(?)', String(from));
    if (to) filtrar('date(sc.created_at) <= date(?)', String(to));
    return {
      solicitacoes: await dbAll(db, `SELECT sc.*, ${COLUNAS_DO_PEDIDO}, u.nome AS solicitante_nome, u.email AS solicitante_email,
          ${ULTIMA('d.acao')} AS ultima_acao, ${ULTIMA('d.created_at')} AS decisao_em, ${DECISOR}
        FROM solicitacoes_compra sc JOIN usuarios u ON u.id = sc.solicitante_usuario_id ${JOIN_DO_PEDIDO}
        ${onde.length ? `WHERE ${onde.join(' AND ')}` : ''} ORDER BY sc.id DESC LIMIT 500`, params),
    };
  }));

  app.get('/api/compras/solicitacoes-compra/:id', ...doCompras, rota(async (req) => {
    const solicitacao = await solicitacaoDoSetor.lerSolicitacao(db, req.params.id);
    const [solicitante] = await dbAll(db, 'SELECT nome AS solicitante_nome, email AS solicitante_email FROM usuarios WHERE id = ?', [solicitacao.solicitante_usuario_id]);
    // A foto do material de escritorio e a do cadastro (pelo id), com endereco novo a cada leitura.
    const itens = await dbAll(db, `SELECT i.*, m.foto AS foto_do_cadastro FROM solicitacoes_compra_itens i
      LEFT JOIN materiais_escritorio m ON i.material_tipo = 'escritorio' AND m.id = i.material_id
      WHERE i.solicitacao_id = ? ORDER BY i.id`, [solicitacao.id]);
    return {
      solicitacao: { ...solicitacao, ...solicitante },
      itens: itens.map(({ foto_do_cadastro: foto, ...it }) => (it.material_tipo === 'escritorio'
        ? { ...it, foto_url: assinadoresCrm.fotoUrlMaterialEscritorio(foto) } : it)),
    };
  }));

  app.get('/api/compras/solicitacoes-compra/:id/para-pedido', ...doCompras, rota((req) => solicitacaoDoSetor.dadosParaOPedido(db, req.params.id)));

  app.post('/api/compras/solicitacoes-compra/:id/decisao', ...doCompras,
    rota((req) => solicitacaoDoSetor.decidir(db, req.params.id, req.body || {}, req.user.id)));
};
