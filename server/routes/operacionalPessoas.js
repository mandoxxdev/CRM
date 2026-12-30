/**
 * Fabrica 1 (Etapa 374; B1838 a B1845) — apontamento e historico do item no quadro de producao, atividades dos colaboradores, presenca e horas
 * extras. Moravam soltas no `server/index.js` (que nenhum teste carrega sozinho); vieram na mesma posicao de registro, com o mesmo portao do
 * modulo Operacional. As regras de cada um estao em services/operacional.
 *
 * Corrigir e rejeitar hora extra e corrigir presenca: so quem administra (`administraColaboradores`). Desde a Etapa 379
 * (RN-379.04/05) aprovar tambem, e ninguem aprova a propria (services/operacional/horasExtras.js, `deQuemE`).
 */
const { dbGet, dbAll, dbRun } = require('../services/almoxarifado/db');
const { registroDoModulo, reais, dia } = require('../services/registroAlteracao');
const { idDaRota, exigirQuemAdministra, administraColaboradores, vazio, recusa } = require('../services/operacional/comum');
const horasExtras = require('../services/operacional/horasExtras');
const presenca = require('../services/operacional/presenca');
const atividades = require('../services/operacional/atividades');

const registrarAlteracao = registroDoModulo('operacional');
const MSG_FALHA = 'Não foi possível concluir. Tente novamente; se continuar, avise o administrador do sistema.';
const SO_QUEM_ADMINISTRA = 'Só o administrador do sistema ou do Operacional pode corrigir ou rejeitar um registro.';
// Etapa 379 (RN-379.04, B1905): aprovar hora extra passou a ser de quem administra, como corrigir e rejeitar.
const SO_QUEM_APROVA = 'Só o administrador do sistema ou do Operacional pode aprovar hora extra.';
// Etapa 388 (RN-388.01, B1839): reabrir a aprovada ou a rejeitada e de quem administra, como aprovar, corrigir e rejeitar.
const SO_QUEM_REABRE = 'Só o administrador do sistema ou do Operacional pode reabrir hora extra.';

/** A recusa (4xx, com `mensagemUsuario`) sai com a sua frase; o resto e falha do sistema. */
const rota = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e.mensagemUsuario) return res.status(e.status).json({ error: e.mensagemUsuario });
    console.error('[operacional]', req.method, req.path, e);
    return res.status(500).json({ error: MSG_FALHA });
  }
  return undefined;
};

const ROTULOS = {
  colaborador_id: 'colaborador', data: 'data', horas_extras: 'horas extras', tipo_hora_extra: 'tipo', motivo: 'motivo', valor_hora_extra: 'valor por hora', observacoes: 'observações',
  hora_entrada: 'entrada', hora_saida_almoco: 'saída do almoço', hora_entrada_almoco: 'retorno do almoço', hora_saida: 'saída', status: 'situação', motivo_ausencia: 'motivo da ausência',
  horas_trabalhadas: 'horas trabalhadas', os_id: 'OS', data_inicio: 'início', horas_previstas: 'horas previstas',
};
const NOMES = { ferias: 'férias', licenca: 'licença' };
const horas = (v) => `${Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h`;
function valorDe(campo, linha) {
  const v = linha[campo];
  if (campo === 'colaborador_id') return linha.colaborador_nome || `nº ${v}`;
  if (campo === 'os_id') return v ? linha.numero_os || `nº ${v} (excluída)` : 'sem OS';
  if (vazio(v)) return 'vazio';
  if (campo === 'data') return dia(v);
  if (campo === 'data_inicio') return `${dia(v)} ${String(v).slice(11, 16)}`;
  if (campo === 'valor_hora_extra') return reais(v);
  if (campo.startsWith('horas_')) return horas(v);
  return NOMES[v] || (typeof v === 'string' && !campo.startsWith('hora_') ? `"${v}"` : v);
}
const oQueMudou = (r) => r.mudou.map((k) => `${ROTULOS[k]} de ${valorDe(k, r.antes)} para ${valorDe(k, r.depois)}`).join('; ');

/** `WHERE` da lista: cada filtro da query que veio, na coluna e com o operador dele. */
function filtrar(query, filtros) {
  const usados = filtros.filter(([nome]) => query[nome]);
  return { sql: usados.map(([, condicao]) => ` AND ${condicao}`).join(''), params: usados.map(([nome]) => query[nome]) };
}
const listar = (db, select, filtros, ordem) => async (req, res) => {
  const f = filtrar(req.query, filtros);
  res.json(await dbAll(db, `${select} WHERE 1=1${f.sql} ORDER BY ${ordem}`, f.params));
};

/** Apontamento: move o item para uma etapa e registra o evento (alimenta o quadro e o MES). */
async function apontar(db, req, res) {
  const { item_id, os_id, etapa, status, percentual_conclusao, colaborador_id, quantidade, observacoes } = req.body || {};
  if (!item_id || !os_id || !etapa) throw recusa('item_id, os_id e etapa são obrigatórios');
  if (quantidade !== null && quantidade !== undefined && !(Number(quantidade) >= 0)) throw recusa('A quantidade apontada não pode ser negativa.');
  const item = await dbGet(db, 'SELECT id FROM os_itens WHERE id = ? AND os_id = ?', [item_id, os_id]);
  if (!item) throw recusa('Este item não está mais na OS. Atualize o quadro.', 404);

  const etapaLower = String(etapa).toLowerCase();
  const concluido = status === 'concluido' || etapaLower === 'concluído' || etapaLower === 'concluido';
  const statusItem = concluido ? 'concluido' : 'em_andamento';
  const pct = concluido ? 100 : Math.max(0, Math.min(100, Number(percentual_conclusao) || 0));
  const agora = new Date().toISOString();
  const r = await dbRun(db, `INSERT INTO status_fabricacao
      (os_id, item_id, etapa, status, percentual_conclusao, data_inicio, data_fim, colaborador_id, quantidade, observacoes, usuario_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  [os_id, item_id, etapa, statusItem, pct, agora, concluido ? agora : null, colaborador_id || null, quantidade != null ? Number(quantidade) : null, observacoes || null, req.user.id]);
  await dbRun(db, 'UPDATE os_itens SET etapa_fabricacao = ?, status_item = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [etapa, statusItem, item_id]);
  res.json({ id: r.lastID, message: 'Apontamento registrado com sucesso', status_item: statusItem, percentual_conclusao: pct });
}

module.exports = function registrarPessoasDoOperacional(app, db, authenticateToken, checkModulePermission) {
  const portao = checkModulePermission('operacional');
  const soQuemAdministra = exigirQuemAdministra(SO_QUEM_ADMINISTRA);
  const soQuemAprova = exigirQuemAdministra(SO_QUEM_APROVA);
  const soQuemReabre = exigirQuemAdministra(SO_QUEM_REABRE);
  const idDe = (req) => idDaRota(req.params.id);

  app.post('/api/operacional/producao/apontar', authenticateToken, portao, rota((req, res) => apontar(db, req, res)));

  // Os apontamentos de um item, o mais novo primeiro (o quadro mostra ao abrir o cartao)
  app.get('/api/operacional/producao/item/:itemId/historico', authenticateToken, portao, rota(async (req, res) => {
    res.json(await dbAll(db, `SELECT sf.*, c.nome AS colaborador_nome, u.nome AS usuario_nome
      FROM status_fabricacao sf
      LEFT JOIN colaboradores c ON sf.colaborador_id = c.id
      LEFT JOIN usuarios u ON sf.usuario_id = u.id
      WHERE sf.item_id = ?
      ORDER BY sf.created_at DESC, sf.id DESC`, [idDaRota(req.params.itemId)]));
  }));

  // Atividades dos colaboradores (o que cada um esta fazendo)
  const DA_ATIVIDADE = `ac.*, c.nome as colaborador_nome, %os.numero_os, oi.descricao as item_descricao
    FROM atividades_colaboradores ac
    LEFT JOIN colaboradores c ON ac.colaborador_id = c.id
    LEFT JOIN ordens_servico os ON ac.os_id = os.id
    LEFT JOIN os_itens oi ON ac.item_id = oi.id`;
  app.get('/api/operacional/atividades-colaboradores', authenticateToken, portao, rota(listar(db, `SELECT ${DA_ATIVIDADE.replace('%', '')}`,
    [['colaborador_id', 'ac.colaborador_id = ?'], ['os_id', 'ac.os_id = ?'], ['status', 'ac.status = ?'], ['data', 'date(ac.data_inicio) = ?']], 'ac.data_inicio DESC')));
  app.get('/api/operacional/atividades-colaboradores/em-andamento', authenticateToken, portao, rota(async (req, res) => {
    res.json(await dbAll(db, `SELECT ${DA_ATIVIDADE.replace('%', 'c.setor, ')} WHERE ac.status = 'em_andamento' ORDER BY ac.data_inicio DESC`));
  }));
  app.post('/api/operacional/atividades-colaboradores', authenticateToken, portao, rota(async (req, res) => {
    res.json({ id: await atividades.criar(db, req.body), message: 'Atividade registrada com sucesso' });
  }));
  app.put('/api/operacional/atividades-colaboradores/:id', authenticateToken, portao, rota(async (req, res) => {
    const r = await atividades.atualizar(db, idDe(req), req.body);
    if (r.mudou.length) await registrarAlteracao(db, req, 'corrigir_atividade', `Atividade nº ${r.antes.id} de ${valorDe('colaborador_id', r.antes)} corrigida: ${oQueMudou(r)}.`);
    res.json({ message: 'Atividade atualizada com sucesso' });
  }));

  // Controle de presenca
  app.get('/api/operacional/controle-presenca', authenticateToken, portao, rota(listar(db, `SELECT cp.*, c.nome as colaborador_nome, c.setor, c.cargo
    FROM controle_presenca cp LEFT JOIN colaboradores c ON cp.colaborador_id = c.id`,
  [['colaborador_id', 'cp.colaborador_id = ?'], ['data_inicio', 'cp.data >= ?'], ['data_fim', 'cp.data <= ?'], ['status', 'cp.status = ?']], 'cp.data DESC, c.nome')));
  app.post('/api/operacional/controle-presenca', authenticateToken, portao, rota(async (req, res) => {
    const { id, registro } = await presenca.registrar(db, req.body);
    res.json({ id, message: 'Presença registrada com sucesso', horas_trabalhadas: registro.horas_trabalhadas, horas_extras: registro.horas_extras });
  }));
  app.put('/api/operacional/controle-presenca/:id', authenticateToken, portao, soQuemAdministra, rota(async (req, res) => {
    const r = await presenca.corrigir(db, idDe(req), req.body);
    if (r.mudou.length) await registrarAlteracao(db, req, 'corrigir_presenca', `Presença de ${valorDe('colaborador_id', r.antes)} em ${dia(r.antes.data)} corrigida: ${oQueMudou(r)}.`);
    res.json({ message: 'Presença corrigida com sucesso', horas_trabalhadas: r.depois.horas_trabalhadas, horas_extras: r.depois.horas_extras });
  }));

  // Horas extras
  const daHoraExtra = (he) => `Hora extra de ${valorDe('colaborador_id', he)} em ${dia(he.data)} (${horas(he.horas_extras)})`;
  // RN-379.05: cada linha diz se e `propria` de quem pergunta (a tela trava o Aprovar); o e-mail e a ligacao do colaborador (B1916) so
  // servem a conta e nao saem.
  const listarHorasExtras = listar(db, `SELECT he.*, c.nome as colaborador_nome, c.setor, c.email AS colaborador_email, c.usuario_id AS colaborador_usuario_id, u.nome as aprovador_nome, r.nome as rejeitador_nome, ra.nome as reabridor_nome
    FROM horas_extras he
    LEFT JOIN colaboradores c ON he.colaborador_id = c.id
    LEFT JOIN usuarios u ON he.aprovado_por = u.id
    LEFT JOIN usuarios r ON he.rejeitado_por = r.id
    LEFT JOIN usuarios ra ON he.reaberto_por = ra.id`,
  [['colaborador_id', 'he.colaborador_id = ?'], ['status', 'he.status = ?'], ['data_inicio', 'he.data >= ?'], ['data_fim', 'he.data <= ?']], 'he.data DESC');
  // Etapa 384 (RN-384.02): o valor por hora e o total sao dado de salario — so quem administra (a regua do CPF e do salario) os recebe.
  app.get('/api/operacional/horas-extras', authenticateToken, portao, rota(async (req, res) => {
    const veValor = administraColaboradores(req.user);
    const resposta = { json: (linhas) => res.json(linhas.map(({ colaborador_email: _email, colaborador_usuario_id: _ligado, ...he }) => {
      const linha = { ...he, propria: horasExtras.deQuemE({ ...he, colaborador_email: _email, colaborador_usuario_id: _ligado }, req.user) ? 1 : 0 };
      if (!veValor) { delete linha.valor_hora_extra; delete linha.valor_total; }
      return linha;
    })) };
    await listarHorasExtras(req, resposta);
  }));
  // Seguranca 1 (resto da RN-384.02): no registro, o valor por hora de quem nao administra e ignorado (sem recusa, como o CPF e o salario do
  // colaborador): grava sem valor e total zero, e quem administra completa na correcao (o PUT ja e so de quem administra).
  app.post('/api/operacional/horas-extras', authenticateToken, portao, rota(async (req, res) => {
    const corpo = { ...(req.body || {}) };
    if (!administraColaboradores(req.user)) delete corpo.valor_hora_extra;
    res.json({ id: await horasExtras.criar(db, corpo, req.user.id), message: 'Horas extras registradas com sucesso' });
  }));
  app.put('/api/operacional/horas-extras/:id', authenticateToken, portao, soQuemAdministra, rota(async (req, res) => {
    const r = await horasExtras.corrigir(db, idDe(req), req.body, req.user.id);
    if (r.mudou.length) await registrarAlteracao(db, req, 'corrigir_hora_extra', `${daHoraExtra(r.antes)} corrigida: ${oQueMudou(r)}.`);
    res.json({ message: 'Horas extras corrigidas com sucesso' });
  }));
  // Quem aprova e quem esta logado; o nome de outra pessoa no corpo do pedido nao vale.
  app.put('/api/operacional/horas-extras/:id/aprovar', authenticateToken, portao, soQuemAprova, rota(async (req, res) => {
    const he = await horasExtras.aprovar(db, idDe(req), req.user, req.body);
    await registrarAlteracao(db, req, 'aprovar_hora_extra', `${daHoraExtra(he)} aprovada.`);
    res.json({ message: 'Horas extras aprovadas com sucesso' });
  }));
  app.put('/api/operacional/horas-extras/:id/rejeitar', authenticateToken, portao, soQuemAdministra, rota(async (req, res) => {
    const { antes, motivo } = await horasExtras.rejeitar(db, idDe(req), req.user.id, req.body);
    await registrarAlteracao(db, req, 'rejeitar_hora_extra', `${daHoraExtra(antes)} rejeitada: "${motivo}".`);
    res.json({ message: 'Horas extras rejeitadas com sucesso' });
  }));
  // Etapa 388 (RN-388.01 a 06, B1839): volta a pendente, com quem reabriu e o motivo; o registro em Logs diz como estava
  app.put('/api/operacional/horas-extras/:id/reabrir', authenticateToken, portao, soQuemReabre, rota(async (req, res) => {
    const { antes, motivo, estava } = await horasExtras.reabrir(db, idDe(req), req.user.id, req.body);
    await registrarAlteracao(db, req, 'reabrir_hora_extra', `${daHoraExtra(antes)} reaberta (estava ${estava}): "${motivo}".`);
    res.json({ message: 'Hora extra reaberta. Ela voltou a pendente.' });
  }));
};
