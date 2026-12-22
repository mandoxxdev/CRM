const { rotuloDoStatus } = require('../rotuloDeStatus'); // Etapa 379 (RN-379.09): a situacao como a tela mostra
const { dbRun, dbAll, dbGet } = require('./db');
const { registrarAuditoriaDoAto } = require('./audit');
const { STATUS } = require('./toolStateMachine');
const { condicaoDeBusca } = require('../buscaSemCaixa');
const diaLocal = require('../diaLocal');

// Etapa 351 (RN-351.01/02, B1751): o numero de serie e o numero de controle da etiqueta (o codigo de patrimonio) sao obrigatorios na
// ferramenta NOVA, aparados — "   " nao conta. Aqui (e nao no Zod) para a frase literal sem o "Dados invalidos —" e valer para quem chamar.
const aparado = (v) => (v == null ? '' : String(v).trim());
const patrimonioEmBranco = () => Object.assign(new Error('Informe o código de patrimônio'), { status: 400 });

async function criarFerramenta(db, user, data) {
  if (!aparado(data.codigo_patrimonio)) throw patrimonioEmBranco();
  if (!aparado(data.numero_serie)) throw Object.assign(new Error('Informe o número de série da ferramenta'), { status: 400 });
  data = { ...data, codigo_patrimonio: aparado(data.codigo_patrimonio), numero_serie: aparado(data.numero_serie) };
  const r = await dbRun(db,`INSERT INTO ferramentas_almoxarifado
    (codigo_patrimonio, nome, tipo, setor_responsavel, status, material_id, numero_serie,
     localizacao_id, exige_calibracao, observacoes)
    VALUES (?,?,?,?,?,?,?,?,?,?)`, [
    data.codigo_patrimonio, data.nome, data.tipo || null, data.setor_responsavel || null,
    data.status || STATUS.DISPONIVEL, data.material_id || null, data.numero_serie || null,
    data.localizacao_id || null, data.exige_calibracao || 0, data.observacoes || null,
  ]);
  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: r.lastID, acao: 'CRIACAO', usuario_id: user.id, usuario_nome: user.nome || user.email });
  return { id: r.lastID };
}

/**
 * Colunas que atualizarFerramenta aceita mudar — mesma disciplina de MATERIAL_UPDATE_COLUMNS em
 * outros serviços: lista fixa, nunca `Object.keys(data)` direto (evitaria alguem mandar `id`,
 * `status` ou `ativo` por fora da maquina de estados/rotas dedicadas).
 */
const FERRAMENTA_UPDATE_COLUMNS = [
  'codigo_patrimonio', 'nome', 'tipo', 'setor_responsavel', 'material_id',
  'numero_serie', 'localizacao_id', 'exige_calibracao', 'observacoes',
];

// Etapa 187 (RN-187.01/02, B1240, B1241): a baixada nao e calibrada nem editada — 400 com o nome, molde da inspecao
// (inspectionService.resolverMedidas). Para mexer nela, Reverter baixa primeiro.
const baixadaNao = (verbo, nome) => Object.assign(new Error(`Ferramenta baixada não pode ser ${verbo} (${nome})`), { status: 400 });

/**
 * Etapa 187 (I1 da Fase 2, B1243): a gravacao guardada (`AND status <> 'BAIXADA'`) nao gravou. Relida: ausente ou inativa -> 404;
 * QUALQUER outro caso -> 400 da baixada (o unico motivo de a guarda recusar e o status BAIXADA naquele instante — se ja foi
 * revertida antes da releitura, continua sendo a recusa). Nunca seguir para a auditoria/return com changes 0: o `lastID` de um
 * INSERT ... WHERE EXISTS que nao insere e o do ultimo insert da conexao (201 com id alheio e CALIBRACAO sem calibracao).
 */
async function recusaDaGravacao(db, id, verbo) {
  const relida = await dbGet(db, 'SELECT nome, ativo FROM ferramentas_almoxarifado WHERE id = ?', [id]);
  if (!relida || Number(relida.ativo) !== 1) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
  throw baixadaNao(verbo, relida.nome);
}

async function atualizarFerramenta(db, user, id, data) {
  const atual = await dbGet(db, 'SELECT * FROM ferramentas_almoxarifado WHERE id = ? AND ativo = 1', [id]);
  if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
  // Etapa 187 (RN-187.02, B1242): antes do corpo vazio (que saia 200) e antes do 409 do patrimonio (que so nasce no UPDATE)
  if (atual.status === STATUS.BAIXADA) throw baixadaNao('editada', atual.nome);
  // Etapa 351 (RN-351.03/04/05, B1751): a serie so e exigida na NOVA — a antiga sem serie edita sem ela (e com valor se completa); a
  // gravada nao se apaga (senao a regra se contornava criando e apagando). Patrimonio em branco recusa. Os dois aparados.
  data = { ...data };
  if (Object.prototype.hasOwnProperty.call(data, 'codigo_patrimonio')) {
    if (!aparado(data.codigo_patrimonio)) throw patrimonioEmBranco();
    data.codigo_patrimonio = aparado(data.codigo_patrimonio);
  }
  if (Object.prototype.hasOwnProperty.call(data, 'numero_serie')) {
    if (aparado(data.numero_serie)) data.numero_serie = aparado(data.numero_serie);
    else if (aparado(atual.numero_serie)) throw Object.assign(new Error('O número de série não pode ficar em branco'), { status: 400 });
    else data.numero_serie = null;
  }

  const sets = [];
  const params = [];
  for (const col of FERRAMENTA_UPDATE_COLUMNS) {
    if (Object.prototype.hasOwnProperty.call(data, col)) {
      sets.push(`${col} = ?`);
      params.push(data[col]);
    }
  }
  if (sets.length === 0) return { id: Number(id) };
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id, STATUS.BAIXADA);
  // Etapa 187 (RN-187.04, B1243): a guarda tambem na gravacao — baixada entre a leitura e o UPDATE nao e editada
  const r = await dbRun(db, `UPDATE ferramentas_almoxarifado SET ${sets.join(', ')} WHERE id = ? AND ativo = 1 AND status <> ?`, params);
  if (r.changes === 0) await recusaDaGravacao(db, id, 'editada');
  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, {
    entidade: 'ferramenta', entidade_id: Number(id), acao: 'EDICAO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_anteriores: atual, dados_novos: data,
  });
  return { id: Number(id) };
}

/**
 * Calibracao vigente da ferramenta (a mais recente cuja validade nao venceu). Usado por
 * emprestarFerramenta (RN-03) e por listarFerramentas (calibracao_vigente); Task 3 e 8 tambem
 * reusam — nao duplicar esta consulta em outro lugar.
 */
// Etapa 163 (RN-163.03, C406, B1041): o hoje de Brasilia (`data_validade` e coluna so de data — sem modificador). Era o `date('now')`
// (o dia UTC): das 21h a meia-noite, a calibracao que vale ate hoje ja era vencida (o emprestimo e a medicao recusados).
async function calibracaoVigente(db, ferramentaId) {
  return dbGet(db, `SELECT * FROM calibracoes_ferramenta_almoxarifado
    WHERE ferramenta_id = ? AND date(data_validade) >= ?
    ORDER BY date(data_validade) DESC LIMIT 1`, [ferramentaId, diaLocal.hojeLocalISO()]);
}

/**
 * Etapa 180: a ROTA de emprestimo passou para `termoFerramentaService.emprestarComTermo` (colaborador do cadastro + termo assinado,
 * numa transacao so). Esta funcao fica so para chamadas internas legadas; nenhuma rota a usa.
 */
async function emprestarFerramenta(db, user, ferramentaId, data) {
  const ferr = await dbGet(db, 'SELECT * FROM ferramentas_almoxarifado WHERE id = ? AND ativo = 1', [ferramentaId]);
  if (!ferr) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });

  // RN-03: pre-checagem fora do claim DE PROPOSITO — vencimento e funcao do tempo, nao de
  // escritor concorrente (design D3). Quem muda status concorrentemente e barrado pelo claim.
  if (ferr.exige_calibracao && !(await calibracaoVigente(db, ferramentaId))) {
    throw Object.assign(new Error('Ferramenta com calibração vencida ou sem calibração registrada'), { status: 400 });
  }

  // RN-01/RN-02: claim atomico — a leitura acima e so para a mensagem; quem decide e o UPDATE.
  const claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.EMPRESTADA, ferramentaId, STATUS.DISPONIVEL]);
  if (claim.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    throw Object.assign(new Error(`Ferramenta não está disponível (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }

  const r = await dbRun(db, `INSERT INTO emprestimos_ferramenta_almoxarifado
    (ferramenta_id, colaborador_id, colaborador_nome, setor, data_prevista_devolucao, observacoes)
    VALUES (?,?,?,?,?,?)`, [
    ferramentaId, data.colaborador_id || null, data.colaborador_nome,
    data.setor || null, data.data_prevista_devolucao || null, data.observacoes || null,
  ]).catch(async (e) => {
    // compensacao: o claim ja tirou a ferramenta de circulacao; se o INSERT falhar, devolve.
    await dbRun(db, 'UPDATE ferramentas_almoxarifado SET status = ? WHERE id = ?', [STATUS.DISPONIVEL, ferramentaId]);
    throw e;
  });

  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: ferramentaId, acao: 'EMPRESTIMO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { emprestimo_id: r.lastID, colaborador_nome: data.colaborador_nome } });
  return { id: r.lastID };
}

async function devolverFerramenta(db, user, emprestimoId, data = {}) {
  // Claim no emprestimo: o WHERE status='EMPRESTADA' e o mesmo raciocinio do claim de
  // emprestarFerramenta — o UPDATE decide, uma leitura antes so serviria pra mensagem e teria a
  // mesma janela de corrida que o design da RN-01 existe para fechar.
  const claim = await dbRun(db, `UPDATE emprestimos_ferramenta_almoxarifado
    SET status = 'DEVOLVIDA', data_devolucao_real = CURRENT_TIMESTAMP,
        observacoes = COALESCE(?, observacoes)
    WHERE id = ? AND status = 'EMPRESTADA'`, [data.observacoes || null, emprestimoId]);
  if (claim.changes === 0) throw Object.assign(new Error('Empréstimo não encontrado'), { status: 404 });

  const emp = await dbGet(db, 'SELECT * FROM emprestimos_ferramenta_almoxarifado WHERE id = ?', [emprestimoId]);
  // Claim tambem na ferramenta, nao UPDATE incondicional: entre o claim do emprestimo acima e
  // esta linha, uma ocorrencia concorrente (registrarOcorrencia) pode ter tirado a ferramenta de
  // EMPRESTADA (ex.: AVARIADA/PERDIDA) fechando o MESMO emprestimo por dentro (RN-05, passo 4).
  // Sem o `AND status = 'EMPRESTADA'` este UPDATE reescreveria a ferramenta para DISPONIVEL por
  // cima do estado que a ocorrencia acabou de gravar — corrompendo a maquina de estados (achado
  // F2 da revisao final de branch). Quando `changes === 0` a ferramenta ja saiu de EMPRESTADA por
  // essa ocorrencia: NAO e erro para quem chamou devolver (o claim do emprestimo, acima, ja
  // venceu e fechou o emprestimo com sucesso) — so registra a anomalia na auditoria da propria
  // DEVOLUCAO e segue devolvendo 200, sem tocar no status da ferramenta.
  const claimFerramenta = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'EMPRESTADA'`,
    [STATUS.DISPONIVEL, emp.ferramenta_id]);

  const dadosNovos = { emprestimo_id: Number(emprestimoId) };
  if (claimFerramenta.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [emp.ferramenta_id]);
    dadosNovos.anomalia = 'ferramenta_ja_fora_de_emprestada_ao_devolver';
    dadosNovos.status_atual = atual ? atual.status : null;
  }

  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: emp.ferramenta_id, acao: 'DEVOLUCAO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: dadosNovos });
  return { success: true };
}

/**
 * Bloqueio/desbloqueio/manutencao/reencontro (Task 4, RN-06/RN-07/RN-10) — mesmo padrao de claim
 * de emprestarFerramenta/devolverFerramenta: UPDATE com o(s) status de origem no WHERE, e so se
 * `changes === 0` le o status atual para montar a mensagem literal do contrato. Nunca
 * ler-depois-decidir: essa ordem foi a TOCTOU que a Etapa 9 provou explorável.
 */
async function bloquearFerramenta(db, user, ferramentaId, data) {
  const claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.BLOQUEADA, ferramentaId, STATUS.DISPONIVEL]);
  if (claim.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não pode ser bloqueada (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }
  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'BLOQUEIO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { justificativa: data.justificativa } });
  return { success: true };
}

async function desbloquearFerramenta(db, user, ferramentaId, data) {
  const claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.DISPONIVEL, ferramentaId, STATUS.BLOQUEADA]);
  if (claim.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não está bloqueada (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }
  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'DESBLOQUEIO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { justificativa: data.justificativa } });
  return { success: true };
}

/**
 * Iniciar manutencao (RN-07): claim de origem DISPONIVEL|AVARIADA -> EM_MANUTENCAO. EMPRESTADA
 * fica de fora DE PROPOSITO — devolva primeiro, a manutencao e feita com a ferramenta na mao.
 * Uma manutencao aberta por ferramenta e garantida pelo proprio claim de status (nao ha UNIQUE
 * na tabela de manutencoes): so quem esta DISPONIVEL ou AVARIADA consegue abrir outra.
 */
async function iniciarManutencao(db, user, ferramentaId, data) {
  // Duas tentativas de claim, uma por origem, em vez de um IN (DISPONIVEL, AVARIADA) so: assim
  // sabemos com certeza qual das duas foi a origem REAL que o UPDATE viu (nao a que uma leitura
  // separada teria visto um instante antes, que poderia ja estar desatualizada por uma corrida
  // entre DISPONIVEL e AVARIADA). E a origem exata que a compensacao abaixo precisa para devolver
  // o status certo se o INSERT falhar.
  let origem = null;
  let claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.EM_MANUTENCAO, ferramentaId, STATUS.DISPONIVEL]);
  if (claim.changes > 0) {
    origem = STATUS.DISPONIVEL;
  } else {
    claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
      SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
      [STATUS.EM_MANUTENCAO, ferramentaId, STATUS.AVARIADA]);
    if (claim.changes > 0) origem = STATUS.AVARIADA;
  }
  if (!origem) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não pode entrar em manutenção (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }

  // Compensacao (espelha emprestarFerramenta): o claim ja tirou a ferramenta de circulacao: se o
  // INSERT falhar (ex.: descricao NOT NULL violada por quem chama o servico direto, fora do Zod),
  // a ferramenta NAO pode ficar presa em EM_MANUTENCAO sem nenhuma linha de manutencao aberta —
  // devolve para a origem real que o claim capturou acima.
  const r = await dbRun(db, `INSERT INTO manutencoes_ferramenta_almoxarifado
    (ferramenta_id, descricao, usuario_id) VALUES (?,?,?)`,
    [ferramentaId, data.descricao, user.id]).catch(async (e) => {
      await dbRun(db, 'UPDATE ferramentas_almoxarifado SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [origem, ferramentaId]);
      throw e;
    });

  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'MANUTENCAO_INICIO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { manutencao_id: r.lastID, descricao: data.descricao } });
  return { id: r.lastID };
}

/**
 * Concluir manutencao: claim no PROPRIO registro de manutencao (`data_fim IS NULL`) — cobre tanto
 * "id inexistente" quanto "manutencao ja concluida" com a mesma mensagem 404, como o contrato
 * pede. So depois de fechar a linha e que a ferramenta tenta voltar EM_MANUTENCAO -> DISPONIVEL.
 *
 * O invariante "uma manutencao aberta por ferramenta" (que iniciarManutencao garante hoje) e o
 * que deveria tornar esse segundo claim sempre bem-sucedido — mas ele NAO e checado aqui, e uma
 * task futura (Task 5, ocorrencias) vai abrir caminhos novos de mudanca de status. Por isso o
 * `changes` do segundo UPDATE e verificado: se vier 0, a linha de manutencao JA foi fechada (o
 * primeiro claim e irreversivel por design — nao ha por que desfaze-lo, o historico de "a
 * manutencao acabou nesta hora" continua verdadeiro), mas a ferramenta nao seguiu para DISPONIVEL
 * porque alguma outra escrita mudou o status dela nesse meio-tempo. Devolver {success:true} nesse
 * caso mentiria (a auditoria diria MANUTENCAO_FIM como se a ferramenta tivesse voltado a circular,
 * quando na verdade ela esta em outro estado) — em vez disso, a funcao AUDITA a anomalia (mesma
 * acao MANUTENCAO_FIM, com uma flag e o status real em dados_novos, para nao perder o rastro de
 * que a manutencao foi concluida) e lanca 400 com o status atual, para quem chamou saber que a
 * ferramenta nao esta disponivel e agir (ex.: reabrir uma manutencao, investigar).
 */
/**
 * Etapa 177 (RN-177.01..05) — como a manutencao terminou. Listas fechadas aqui (literais do contrato), como
 * `TIPOS_OCORRENCIA`; o Zod so garante a forma. `condicao` ausente e o legado (B1140): grava NULL.
 */
const CONDICOES_RETORNO = ['OK', 'COM_RESTRICAO', 'INSERVIVEL'];
const DESTINOS_RETORNO = { USO: STATUS.DISPONIVEL, BAIXA: STATUS.BAIXADA };

/**
 * Valida condicao x destino x observacoes ANTES de qualquer escrita — uma recusa aqui deixa a manutencao aberta e
 * a ferramenta EM_MANUTENCAO, e quem chamou corrige e manda de novo. Ordem das recusas = ordem do contrato.
 */
function validarRetorno(data) {
  const condicao = data.condicao == null || data.condicao === '' ? null : String(data.condicao);
  const destino = data.destino == null || data.destino === '' ? 'USO' : String(data.destino);
  const observacoes = String(data.observacoes || '').trim();
  if (condicao !== null && !CONDICOES_RETORNO.includes(condicao)) {
    // Continuacao 3 (Etapa 381, B1917): as condicoes como a tela de Ferramentas as mostra
    throw Object.assign(new Error('Condição inválida (use Em condições de uso, Em uso com restrição ou Inservível)'), { status: 400 });
  }
  if (!Object.prototype.hasOwnProperty.call(DESTINOS_RETORNO, destino)) {
    // Continuacao 3 (Etapa 381, B1917): as opcoes como a tela as mostra, nao o codigo guardado
    throw Object.assign(new Error('Destino inválido (use Volta ao uso ou Baixa)'), { status: 400 });
  }
  if (condicao === 'INSERVIVEL' && destino === 'USO') {
    throw Object.assign(new Error('Ferramenta inservível não volta ao uso — escolha a baixa'), { status: 400 });
  }
  if (condicao === 'COM_RESTRICAO' && !observacoes) {
    throw Object.assign(new Error('Descreva a restrição nas observações'), { status: 400 });
  }
  if (destino === 'BAIXA' && !observacoes) {
    throw Object.assign(new Error('Informe o motivo da baixa nas observações'), { status: 400 });
  }
  return { condicao, destino, statusFinal: DESTINOS_RETORNO[destino] };
}

async function concluirManutencao(db, user, manutencaoId, data = {}) {
  const { condicao, destino, statusFinal } = validarRetorno(data);
  const claim = await dbRun(db, `UPDATE manutencoes_ferramenta_almoxarifado
    SET data_fim = CURRENT_TIMESTAMP, observacoes = COALESCE(?, observacoes), condicao_retorno = ?, destino = ?
    WHERE id = ? AND data_fim IS NULL`, [data.observacoes || null, condicao, destino, manutencaoId]);
  if (claim.changes === 0) throw Object.assign(new Error('Manutenção não encontrada'), { status: 404 });

  const manutencao = await dbGet(db, 'SELECT * FROM manutencoes_ferramenta_almoxarifado WHERE id = ?', [manutencaoId]);
  const claimFerramenta = await dbRun(db, `UPDATE ferramentas_almoxarifado SET status = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND status = ?`, [statusFinal, manutencao.ferramenta_id, STATUS.EM_MANUTENCAO]);

  if (claimFerramenta.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [manutencao.ferramenta_id]);
    // Etapa 177 Fase 5: o destino pedido nao aconteceu — a linha nao pode dizer "BAIXA" com a ferramenta em outro status.
    // Grava o destino efetivo (nenhum, NULL); o pedido vai para a trilha como destino_pedido.
    await dbRun(db, 'UPDATE manutencoes_ferramenta_almoxarifado SET destino = NULL WHERE id = ?', [manutencaoId]);
    // Etapa 121 (C252, B784): a manutencao ja foi fechada — a falha da Auditoria nao troca o 400 abaixo (o status real) por 500
    await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: manutencao.ferramenta_id, acao: 'MANUTENCAO_FIM',
      usuario_id: user.id, usuario_nome: user.nome || user.email,
      dados_novos: { manutencao_id: Number(manutencaoId), anomalia: 'ferramenta_nao_estava_em_manutencao', status_atual: atual ? atual.status : null,
        condicao, destino_pedido: destino } });
    throw Object.assign(new Error(`Estado da ferramenta mudou durante a conclusão da manutenção (situação: ${rotuloDoStatus(atual && atual.status)})`), { status: 400 });
  }

  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: manutencao.ferramenta_id, acao: 'MANUTENCAO_FIM',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { manutencao_id: Number(manutencaoId), condicao, destino } });
  // RN-177.05: a baixa tem linha propria na trilha — o filtro "Baixa de ferramenta" da Auditoria a acha sem abrir cada fim de manutencao
  if (destino === 'BAIXA') {
    await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: manutencao.ferramenta_id, acao: 'BAIXA',
      usuario_id: user.id, usuario_nome: user.nome || user.email,
      dados_novos: { manutencao_id: Number(manutencaoId), condicao, motivo: String(data.observacoes).trim() } });
  }
  return { success: true, status: statusFinal };
}

async function listarManutencoes(db, ferramentaId) {
  return dbAll(db, `SELECT * FROM manutencoes_ferramenta_almoxarifado
    WHERE ferramenta_id = ? ORDER BY data_inicio DESC, id DESC`, [ferramentaId]);
}

/** Reencontrar (RN-10): claim PERDIDA -> DISPONIVEL, justificativa obrigatoria e auditada. */
async function reencontrarFerramenta(db, user, ferramentaId, data) {
  const claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.DISPONIVEL, ferramentaId, STATUS.PERDIDA]);
  if (claim.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não está perdida (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }
  // Etapa 121 (C252, B784): o ato ja esta gravado — a falha da Auditoria vai ao log e nao o derruba
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'REENCONTRO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { justificativa: data.justificativa } });
  return { success: true };
}

/** Etapa 177 (RN-177.08, B1142): reverter a baixa — claim BAIXADA -> DISPONIVEL, justificativa obrigatoria e auditada (molde do reencontro). */
async function reverterBaixa(db, user, ferramentaId, data) {
  const claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [STATUS.DISPONIVEL, ferramentaId, STATUS.BAIXADA]);
  if (claim.changes === 0) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não está baixada (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'REVERSAO_BAIXA',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { justificativa: data.justificativa } });
  return { success: true };
}

/** Mapa tipo -> status de destino (Task 5, RN-05). Fonte unica: nao repetir o enum em mais lugar. */
const TIPOS_OCORRENCIA = { AVARIA: STATUS.AVARIADA, PERDA: STATUS.PERDIDA };

/**
 * Registra avaria/perda (RN-05, Task 5). Ordem de efeitos e o PORQUE de cada um:
 *
 *   1) validar `tipo` ANTES de tocar a ferramenta — o Zod so garante string nao vazia
 *      (`OcorrenciaSchema`); `AVARIA|PERDA` e regra de negocio, com a mensagem literal do
 *      contrato, entao mora aqui (mesmo motivo de `registrarCalibracao` com a data de validade).
 *   2) claim por UPDATE, DUAS tentativas de origem (DISPONIVEL, depois EMPRESTADA) — mesmo padrao
 *      de `iniciarManutencao`: cada tentativa captura a origem REAL que o proprio UPDATE viu, nao
 *      uma leitura solta que uma corrida poderia ja ter tornado obsoleta. So essas duas origens
 *      valem (instrucao da task); BLOQUEADA/EM_MANUTENCAO/AVARIADA/PERDIDA recusam com 400.
 *   3) INSERT da ocorrencia com compensacao: se falhar (ex.: `descricao` NULL chamando o servico
 *      direto, fora do Zod), o claim ja tirou a ferramenta de circulacao — devolve para a origem
 *      real capturada no passo 2, mesmo desenho de `iniciarManutencao`.
 *   4) SO SE a origem era EMPRESTADA: fecha o emprestimo aberto NO MESMO ATO (RN-05) — DEPOIS do
 *      INSERT, nao antes, porque a mensagem de fechamento cita "#<id da ocorrencia>" e esse id so
 *      existe apos o INSERT. Claim pelo `id` do proprio emprestimo (mesmo molde de
 *      `devolverFerramenta`): se `changes===0` (emprestimo ja foi fechado por fora entre o claim
 *      do passo 2 e agora — janela pequena, mas real), a ocorrencia NAO pode ficar meio-registrada
 *      (ferramenta avariada/perdida com o emprestimo "aberto para sempre" seria o BUG que esta
 *      task existe para evitar) — desfaz o INSERT e devolve a ferramenta a origem, depois relanca.
 */
async function registrarOcorrencia(db, user, ferramentaId, data, fotoPath) {
  const destino = TIPOS_OCORRENCIA[data.tipo];
  if (!destino) throw Object.assign(new Error('Tipo de ocorrência inválido'), { status: 400 });

  let origem = null;
  let claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
    SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
    [destino, ferramentaId, STATUS.DISPONIVEL]);
  if (claim.changes > 0) {
    origem = STATUS.DISPONIVEL;
  } else {
    claim = await dbRun(db, `UPDATE ferramentas_almoxarifado
      SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = ?`,
      [destino, ferramentaId, STATUS.EMPRESTADA]);
    if (claim.changes > 0) origem = STATUS.EMPRESTADA;
  }
  if (!origem) {
    const atual = await dbGet(db, 'SELECT status FROM ferramentas_almoxarifado WHERE id = ?', [ferramentaId]);
    if (!atual) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
    throw Object.assign(new Error(`Ferramenta não pode registrar ocorrência (situação: ${rotuloDoStatus(atual.status)})`), { status: 400 });
  }

  const r = await dbRun(db, `INSERT INTO ocorrencias_ferramenta_almoxarifado
    (ferramenta_id, tipo, descricao, responsavel_colaborador_id, responsavel_nome, foto_path, usuario_id)
    VALUES (?,?,?,?,?,?,?)`, [
    ferramentaId, data.tipo, data.descricao, data.responsavel_colaborador_id || null,
    data.responsavel_nome || null, fotoPath || null, user.id,
  ]).catch(async (e) => {
    await dbRun(db, 'UPDATE ferramentas_almoxarifado SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [origem, ferramentaId]);
    throw e;
  });
  const ocorrenciaId = r.lastID;

  let emprestimoEncerradoId = null;
  if (origem === STATUS.EMPRESTADA) {
    const empAberto = await dbGet(db, `SELECT id FROM emprestimos_ferramenta_almoxarifado
      WHERE ferramenta_id = ? AND status = 'EMPRESTADA' ORDER BY id DESC LIMIT 1`, [ferramentaId]);
    const msg = `Encerrado por ocorrência #${ocorrenciaId} (${data.tipo})`;
    const empClaim = empAberto
      ? await dbRun(db, `UPDATE emprestimos_ferramenta_almoxarifado
          SET status = 'DEVOLVIDA', data_devolucao_real = CURRENT_TIMESTAMP,
              observacoes = CASE WHEN observacoes IS NULL OR observacoes = '' THEN ?
                                  ELSE observacoes || ' | ' || ? END
          WHERE id = ? AND status = 'EMPRESTADA'`, [msg, msg, empAberto.id])
      : { changes: 0 };
    if (empClaim.changes === 0) {
      // compensacao total (passo 4 do comentario acima): desfaz o INSERT e devolve a ferramenta.
      // Devolve para DISPONIVEL, NAO para `origem` (que aqui e sempre EMPRESTADA, dado o `if`
      // acima): o empClaim so falha quando o emprestimo ja foi fechado por fora nesta janela —
      // e quem fecha um emprestimo (devolverFerramenta) e o proprio dono da transicao
      // EMPRESTADA -> DISPONIVEL (achado F2 da revisao final de branch). Restaurar `origem`
      // reescreveria a ferramenta de volta para EMPRESTADA por cima de um emprestimo que JA
      // esta fechado — ferramenta emprestada sem nenhum emprestimo aberto, estado indestravavel
      // (nada no contrato transiciona EMPRESTADA sem antes achar a linha `status='EMPRESTADA'`
      // do emprestimo). DISPONIVEL e o estado que o devolver concorrente correto ja deixou.
      await dbRun(db, 'DELETE FROM ocorrencias_ferramenta_almoxarifado WHERE id = ?', [ocorrenciaId]);
      await dbRun(db, 'UPDATE ferramentas_almoxarifado SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [STATUS.DISPONIVEL, ferramentaId]);
      throw Object.assign(new Error('Empréstimo não encontrado'), { status: 404 });
    }
    emprestimoEncerradoId = empAberto.id;
  }

  // Etapa 121 (C252, B784): a ocorrencia ja esta gravada — a falha da Auditoria nao derruba o ato (o catch da rota
  // apagava a foto do disco e repetir recusava: a ferramenta ja estava AVARIADA/PERDIDA)
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'OCORRENCIA',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { ocorrencia_id: ocorrenciaId, tipo: data.tipo, emprestimo_encerrado_id: emprestimoEncerradoId } });
  return { id: ocorrenciaId };
}

async function listarOcorrencias(db, ferramentaId) {
  return dbAll(db, `SELECT id, tipo, descricao, responsavel_nome, foto_path, created_at
    FROM ocorrencias_ferramenta_almoxarifado WHERE ferramenta_id = ? ORDER BY created_at DESC, id DESC`, [ferramentaId]);
}

/**
 * Etapa 187 (RN-187.05, B1244): a restricao vigente da ferramenta. Decide a ultima manutencao CONCLUIDA que DECLAROU condicao
 * (`data_fim` e `condicao_retorno` preenchidos; empate no segundo -> o id maior). COM_RESTRICAO -> { manutencao_id, observacoes,
 * data_fim } (data_fim em UTC, como gravado — quem exibir converte); OK ou INSERVIVEL -> null. A concluida SEM condicao (integracao,
 * B1140) nao decide: a etiqueta de seguranca nao some por omissao. A aberta nao conta (no SQLite o NULL ordena por ultimo no DESC,
 * mas a clausula e o que impede a aberta de decidir quando ela e a unica — I2 da Fase 2). Vale em qualquer status: quem esconde na
 * baixada e a tela (B1247).
 */
async function restricaoVigente(db, ferramentaId) {
  const ult = await dbGet(db, `SELECT id, condicao_retorno, observacoes, data_fim FROM manutencoes_ferramenta_almoxarifado
    WHERE ferramenta_id = ? AND data_fim IS NOT NULL AND condicao_retorno IS NOT NULL
    ORDER BY data_fim DESC, id DESC LIMIT 1`, [ferramentaId]);
  return ult && ult.condicao_retorno === 'COM_RESTRICAO'
    ? { manutencao_id: ult.id, observacoes: ult.observacoes, data_fim: ult.data_fim }
    : null;
}

async function listarFerramentas(db, filters = {}) {
  let sql = 'SELECT * FROM ferramentas_almoxarifado WHERE ativo = 1';
  const params = [];
  if (filters.status) { sql += ' AND status = ?'; params.push(filters.status); }
  // busca/exige_calibracao: contrato congelado do design (tabela de contratos, GET
  // /ferramentas: `status?, busca?, exige_calibracao?`) — o front (Task 7) ja manda `busca` na
  // caixa de texto desde que a tela existe; a query so nao lia. `busca` casa codigo_patrimonio
  // OU nome (mesmo padrao de outras listagens do modulo); `exige_calibracao` e 0/1 explicito
  // (nao truthy), pra nao confundir "nao filtrar" com "filtrar por 0".
  // Etapa 160 (RN-160.04, C393): aparado e nas tres formas do termo
  const busca = condicaoDeBusca(['codigo_patrimonio', 'nome'], filters.busca, { semAcento: true });
  if (busca.sql) {
    sql += ` AND ${busca.sql}`;
    params.push(...busca.params);
  }
  if (filters.exige_calibracao === '0' || filters.exige_calibracao === '1'
    || filters.exige_calibracao === 0 || filters.exige_calibracao === 1) {
    sql += ' AND exige_calibracao = ?';
    params.push(Number(filters.exige_calibracao));
  }
  // Etapa 351 (RN-351.06, B1751): as antigas sem numero de serie (nulo ou em branco), para a tela achar o que completar
  if (filters.sem_numero_serie === '1' || filters.sem_numero_serie === 1) {
    sql += " AND (numero_serie IS NULL OR TRIM(numero_serie) = '')";
  }
  sql += ' ORDER BY nome';
  const ferramentas = await dbAll(db, sql, params);

  for (const f of ferramentas) {
    // calibracao_vigente: null quando a ferramenta nao exige calibracao (a pergunta nao se
    // aplica a ela); true/false quando exige.
    f.calibracao_vigente = f.exige_calibracao ? !!(await calibracaoVigente(db, f.id)) : null;

    const aberto = await dbGet(db, `SELECT id, colaborador_nome, data_prevista_devolucao
      FROM emprestimos_ferramenta_almoxarifado WHERE ferramenta_id = ? AND status = 'EMPRESTADA'
      ORDER BY id DESC LIMIT 1`, [f.id]);
    f.emprestimo_aberto = aberto || null;
    f.restricao = await restricaoVigente(db, f.id);
  }
  return ferramentas;
}

async function listarEmprestimos(db, filters = {}) {
  // Etapa 180 (RN-180.06): `tem_termo` por linha — a fotografia do termo assinado existe (anterior a exigencia: false).
  let sql = `SELECT e.*, f.nome as ferramenta_nome, f.codigo_patrimonio,
      EXISTS (SELECT 1 FROM termos_emprestimo_ferramenta t WHERE t.emprestimo_id = e.id) AS tem_termo
    FROM emprestimos_ferramenta_almoxarifado e
    JOIN ferramentas_almoxarifado f ON e.ferramenta_id = f.id WHERE 1=1`;
  const params = [];
  if (filters.status) { sql += ' AND e.status = ?'; params.push(filters.status); }
  if (filters.ferramenta_id) { sql += ' AND e.ferramenta_id = ?'; params.push(filters.ferramenta_id); }
  // Nome do query param e o contrato congelado no design (tabela de contratos, GET
  // /emprestimos): `colaborador`, nao `colaborador_nome`. A Task 6 e o front (Task 7)
  // constroem contra esse nome — usar outro aqui vira colisao que as proximas tasks teriam
  // de contornar. O match continua sendo contra o colaborador_nome gravado no emprestimo.
  // Etapa 160 (RN-160.04, C393): aparado e nas tres formas do termo
  const buscaColab = condicaoDeBusca(['e.colaborador_nome'], filters.colaborador, { semAcento: true });
  if (buscaColab.sql) { sql += ` AND ${buscaColab.sql}`; params.push(...buscaColab.params); }
  // vencidos=1 (Task 6, design D6): so EMPRESTADA com data_prevista_devolucao no passado.
  // Empresta sem data prevista (coluna nullable) nunca e vencido — por isso o IS NOT NULL aqui,
  // nao so o date(...) < hoje sozinho (NULL comparado a qualquer coisa e sempre falso em
  // SQL, mas deixar explicito documenta a regra em vez de depender do comportamento implicito).
  // Etapa 163 (RN-163.05, C406): o hoje de Brasilia (era o `date('now')`, o dia UTC — o de hoje ja vencido das 21h).
  if (filters.vencidos) {
    sql += " AND e.status = 'EMPRESTADA' AND e.data_prevista_devolucao IS NOT NULL AND date(e.data_prevista_devolucao) < ?";
    params.push(diaLocal.hojeLocalISO());
  }
  sql += ' ORDER BY e.data_retirada DESC';
  return (await dbAll(db, sql, params)).map((e) => ({ ...e, tem_termo: Number(e.tem_termo) === 1 }));
}

/**
 * Registra uma calibracao (Task 3). `certificadoPath` ja vem resolvido pela ROTA (req.file.filename
 * depois do multer) — mesmo desenho de `comprovante_arquivo` em SucateamentoDestinoFormSchema:
 * quem grava o path e a rota, nunca um valor vindo do corpo do formulario.
 *
 * A regra "validade > calibracao" fica aqui, nao no Zod (CalibracaoSchema so valida forma) —
 * porque o erro do Zod sai embrulhado em "Dados invalidos - ..." (validation.js) e o contrato
 * exige a mensagem literal abaixo.
 */
async function registrarCalibracao(db, user, ferramentaId, data, certificadoPath) {
  const ferr = await dbGet(db, 'SELECT * FROM ferramentas_almoxarifado WHERE id = ? AND ativo = 1', [ferramentaId]);
  if (!ferr) throw Object.assign(new Error('Ferramenta não encontrada'), { status: 404 });
  // Etapa 187 (RN-187.01, B1240): a recusa da baixada vem antes da data
  if (ferr.status === STATUS.BAIXADA) throw baixadaNao('calibrada', ferr.nome);

  if (!(new Date(data.data_validade) > new Date(data.data_calibracao))) {
    throw Object.assign(new Error('Data de validade deve ser posterior à data de calibração'), { status: 400 });
  }

  const r = await dbRun(db, `INSERT INTO calibracoes_ferramenta_almoxarifado
    (ferramenta_id, data_calibracao, data_validade, certificado_path, observacoes, usuario_id)
    SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM ferramentas_almoxarifado WHERE id = ? AND ativo = 1 AND status <> ?)`, [
    ferramentaId, data.data_calibracao, data.data_validade,
    certificadoPath || null, data.observacoes || null, user.id,
    ferramentaId, STATUS.BAIXADA,
  ]);
  // Etapa 187 (RN-187.04, B1243): a guarda tambem na gravacao — baixada entre a leitura e o INSERT nao e calibrada
  if (r.changes === 0) await recusaDaGravacao(db, ferramentaId, 'calibrada');

  // Etapa 121 (C252, B784): a calibracao ja esta gravada — a falha da Auditoria nao derruba o ato (o catch da rota
  // apagava o certificado do disco e repetir gravava outra calibracao)
  await registrarAuditoriaDoAto(db, { entidade: 'ferramenta', entidade_id: Number(ferramentaId), acao: 'CALIBRACAO',
    usuario_id: user.id, usuario_nome: user.nome || user.email,
    dados_novos: { calibracao_id: r.lastID, data_calibracao: data.data_calibracao, data_validade: data.data_validade } });
  return { id: r.lastID };
}

async function listarCalibracoes(db, ferramentaId) {
  return dbAll(db, `SELECT * FROM calibracoes_ferramenta_almoxarifado
    WHERE ferramenta_id = ? ORDER BY date(data_validade) DESC, id DESC`, [ferramentaId]);
}

/**
 * Painel de vencimento (Task 3, contrato congelado): so ferramentas `exige_calibracao = 1` e
 * `ativo = 1`, cada uma olhando so a sua calibracao vigente/mais recente (mesma consulta de
 * `calibracaoVigente`, mas aqui precisamos tambem da vencida — por isso MAX direto por
 * ferramenta, nao o filtro `data_validade >= hoje` daquela funcao).
 *
 * LEFT JOIN, nao INNER (ajuste pos-revisao do controller): ferramenta que exige calibracao e
 * NUNCA foi calibrada tem de aparecer em `vencidas` com `data_validade: null` e
 * `dias_restantes: null` — RN-03 ja trata "sem calibracao" como vencida na hora de emprestar; o
 * painel omitir o que o emprestimo recusa seria contradicao interna (o pior caso, a
 * nunca-calibrada, e o que o painel existe pra mostrar). O `AND c.data_validade = (MAX...)` no ON
 * (nao no WHERE) preserva essa semantica: quando nao ha nenhuma linha de calibracao a
 * comparacao nunca casa (NULL = NULL e falso em SQL), entao o LEFT JOIN devolve a ferramenta com
 * as colunas de `c` todas NULL, em vez de sumir da consulta.
 */
async function painelCalibracoes(db, dias = 30) {
  // Etapa 163 (RN-163.04, C406): os dias restantes contra o hoje de Brasilia (era o `date('now')` — um dia a menos das 21h)
  const rows = await dbAll(db, `
    SELECT f.id, f.codigo_patrimonio, f.nome, c.data_validade,
      CASE WHEN c.data_validade IS NULL THEN NULL
        ELSE CAST(julianday(date(c.data_validade)) - julianday(?) AS INTEGER)
      END AS dias_restantes
    FROM ferramentas_almoxarifado f
    LEFT JOIN calibracoes_ferramenta_almoxarifado c ON c.ferramenta_id = f.id
      AND c.data_validade = (
        SELECT MAX(c2.data_validade) FROM calibracoes_ferramenta_almoxarifado c2
        WHERE c2.ferramenta_id = f.id
      )
    WHERE f.exige_calibracao = 1 AND f.ativo = 1
      AND COALESCE(f.status, '') <> ?
    ORDER BY c.data_validade ASC`, [diaLocal.hojeLocalISO(), STATUS.BAIXADA]);
  // Etapa 177 (RN-177.09): a baixada nao e mais usada — no painel ela seria "vencida" para sempre.

  const vencidas = [];
  const a_vencer = [];
  for (const r of rows) {
    if (r.dias_restantes === null || r.dias_restantes < 0) {
      vencidas.push(r);
    } else if (r.dias_restantes <= dias) {
      a_vencer.push(r);
    }
  }
  return { vencidas, a_vencer };
}

module.exports = {
  criarFerramenta, atualizarFerramenta, emprestarFerramenta, devolverFerramenta,
  listarFerramentas, listarEmprestimos, calibracaoVigente,
  registrarCalibracao, listarCalibracoes, painelCalibracoes,
  bloquearFerramenta, desbloquearFerramenta, iniciarManutencao, concluirManutencao, reverterBaixa,
  listarManutencoes, reencontrarFerramenta,
  registrarOcorrencia, listarOcorrencias,
};
