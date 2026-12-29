/**
 * Criação unificada de requisições de material (Etapa 3, Task 1).
 *
 * Usada pelas DUAS rotas de criação — `POST /api/almoxarifado/requisicoes` e
 * `POST /api/requisicoes-material` — que delegam aqui após `validate(RequisicaoSchema)`.
 * Cada rota mapeia o retorno para o SEU contrato de resposta (histórico preservado —
 * ver task-1-brief.md da Etapa 3). A validação de forma (itens >= 1, quantidade > 0,
 * tipo_requisicao no enum, EMERGENCIAL exige justificativa) já rodou no schema Zod antes
 * de chegar aqui; este serviço cuida das validações que dependem do banco (material
 * existente/ativo, whitelist por setor) e da persistência + efeitos colaterais.
 */
const { dbRun, dbGet, dbAll } = require('./db');
const { numeroPtBr } = require('./quantidadeDoMovimento'); // Etapa 302 (RN-302.01): a virgula no texto da recusa
const sectorMaterialService = require('./sectorMaterialService');
const requisitionNotificationService = require('./requisitionNotificationService');
const purchaseNotifyService = require('./requisitionPurchaseNotifyService');
const valueApprovalService = require('./requisitionValueApprovalService');
const approvalRulesService = require('./approvalRulesService');
// Etapa 31: `gerarNumeroReq` SUMIU daqui. Ela era o milissegundo fatiado em DECIMAL (os seis
// ultimos digitos) mais 2 digitos aleatorios — esse carimbo repetia a cada 16,7 MINUTOS (o pior
// dos quatro), e duas requisicoes criadas nesse intervalo, no mesmo offset de ms, disputavam 100
// sufixos. Era exportada mas nao importada em lugar nenhum, entao remove-la nao mexe em contrato
// de ninguem.
const { inserirComNumeroUnico } = require('./numeroDoc');
const Q = require('./quantidade'); // Etapa 96 (Fase 5, R1)
const { literalSql } = require('./evidenciaAssinaturaService'); // Etapa 377: o literal do corpo da transacao do rascunho
const { TIPOS_URGENCIA } = require('./schema');
const { OS_INVALIDA, normalizarOsIdBruto } = require('../compras/schemas'); // Etapa 172 (RN-172.03)

/**
 * Dispara as notificações pós-criação (e-mail solicitantes/almoxarifado + alerta de
 * Compras p/ itens sem estoque) e aplica a avaliação de liberação por valor. Extraído da
 * criação para ser reaproveitado pela Task 2 (enviar rascunho -> pendente dispara o mesmo
 * fluxo que a criação direta). Rascunhos NÃO passam por aqui.
 *
 * `solicitanteEmail` é opcional — quem cria via createRequisicao já tem `user.email` em
 * mãos e o repassa (evita depender de uma tabela `usuarios` que este módulo não possui/
 * gerencia); quando chamado sem ele (ex.: Task 2 a partir de um rascunho já persistido),
 * a notificação de Compras simplesmente não copia o solicitante — degradação graciosa.
 */
async function dispararNotificacoesCriacao(db, requisicaoId, solicitanteEmail = null) {
  const reqRow = await dbGet(db, 'SELECT * FROM requisicoes_almoxarifado WHERE id = ?', [requisicaoId]);
  if (!reqRow) return { status: 'PENDENTE' };

  const itens = await dbAll(db,
    `SELECT material_id, quantidade_solicitada FROM itens_requisicao_almoxarifado WHERE requisicao_id = ?`,
    [requisicaoId]);

  const reqData = {
    id: reqRow.id,
    numero: reqRow.numero,
    setor: reqRow.setor,
    departamento: reqRow.departamento,
    os_referencia: reqRow.os_referencia,
    solicitante_nome: reqRow.solicitante_nome,
    observacoes: reqRow.observacoes,
  };

  requisitionNotificationService.notificarNovaRequisicao(db, reqData).catch((err) => {
    console.warn('[requisitionCreateService] Falha ao notificar por e-mail:', err.message);
  });

  purchaseNotifyService.notifyComprasItensSemEstoque(
    db,
    reqData,
    itens.map((i) => ({ material_id: i.material_id, quantidade_solicitada: i.quantidade_solicitada })),
    solicitanteEmail,
  ).catch((err) => {
    console.warn('[requisitionCreateService] Falha ao notificar Compras:', err.message);
  });

  // Etapa 47 (RN-09): as regras de aprovação, ANTES do valor. Falha é logada e NÃO abre a porta:
  // sem `regras_avaliadas_em` o gate de aprovação fica fechado e `/aprovar` reavalia (9.7/C2).
  try {
    await approvalRulesService.avaliarRequisicao(db, requisicaoId);
  } catch (regraErr) {
    console.warn('[requisitionCreateService] Falha ao avaliar regras de aprovação:', regraErr.message);
  }

  let avaliacaoValor;
  try {
    avaliacaoValor = await valueApprovalService.aplicarAvaliacaoNaCriacao(db, requisicaoId);
  } catch (valErr) {
    console.warn('[requisitionCreateService] Falha na avaliação de valor:', valErr.message);
    avaliacaoValor = { status: 'PENDENTE' };
  }

  return avaliacaoValor;
}

// Etapa 382 (B1919): era 'data_necessidade deve estar no formato AAAA-MM-DD' (o nome da coluna).
const FORMATO_DATA_NECESSIDADE = 'Data de necessidade: formato inválido (use AAAA-MM-DD)';

/**
 * Etapa 67: `data_necessidade` e o PRAZO do indicador "% no prazo". Vazio, null ou ausente = sem
 * prazo (NULL). Qualquer outra coisa tem de ser AAAA-MM-DD de um dia que EXISTE — o regex sozinho
 * deixaria passar 2026-02-30, que o `date()` do SQLite normaliza para outro dia em vez de recusar.
 * O legado ja gravado (DD/MM/AAAA) continua no banco e o relatorio o conta em `sem_data_valida`.
 */
function normalizarDataNecessidade(valor) {
  if (valor === undefined || valor === null || valor === '') return null;
  const recusa = () => Object.assign(new Error(FORMATO_DATA_NECESSIDADE), { status: 400 });
  if (typeof valor !== 'string') throw recusa();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!m) throw recusa();
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) throw recusa();
  return valor;
}

/**
 * Cria uma requisição (payload já validado por RequisicaoSchema — ids/quantidades
 * numéricos). Valida whitelist de material por setor (quando setor informado) e
 * existência/ativo dos materiais; insere requisição + itens; dispara notificações +
 * avaliação de valor (a menos que seja rascunho ou skipNotificacoes).
 *
 * @returns {{id:number, numero:string, status:string, valor_total?:number, requer_aprovacao_valor?:boolean}}
 */
/**
 * RN-A (Etapa 33) — nenhuma saiída de material sem OS.
 *
 * Pedido da Gerência de Compras (e-mail 15/09/2026): *"preciso que a informação do número da
 * OS seja obrigatória, tanto para quem solicita quanto para quem realiza a liberação. Caso não
 * exista uma OS cadastrada, o sistema deverá impedir a liberação"*. O objetivo dela é saber,
 * depois, em qual serviço cada material foi usado.
 *
 * O número é DIGITADO, não escolhido de um cadastro — decisão do P.O., 16/09/2026. Ou seja,
 * aqui não existe validação contra `ordens_servico`: basta existir um número.
 * Desde a Etapa 354 (C426, B1761/B1762) isto vale só para a INTEGRAÇÃO: as telas escolhem a OS da lista (o campo de digitar
 * saiu), e o texto que chega pela API sem `os_id` é ligado à OS cadastrada quando casa com uma só (`osCadastradaPeloTexto`).
 *
 * Duas coisas que esta função NÃO faz, de propósito:
 *  - não exige OS no RASCUNHO. Rascunho é trabalho pela metade por definição; a cobrança
 *    acontece no envio (rota `/enviar`), que é quando a requisição passa a valer.
 *  - não mexe em requisição ANTIGA sem OS. Preencher retroativamente seria inventar dado que
 *    ninguém tem; a regra vale do que for criado daqui para a frente.
 */
function exigirOS(osReferencia) {
  const numero = String(osReferencia == null ? '' : osReferencia).trim();
  if (!numero) {
    const err = new Error('Informe o número da OS: toda saída de material precisa estar vinculada a uma OS');
    err.status = 400;
    throw err;
  }
  return numero;
}

/**
 * Etapa 101 (T2, C202, RN-08/RN-09): material com controle por serie so se pede em quantidade INTEIRA.
 * A separacao leva serie de unidade em unidade; o 0,5 de um pedido de 1,5 ficava preso para sempre na
 * requisicao. Recebe [{ nome, controle_serie, quantidade }] na ordem dos itens e devolve a mensagem S1 do
 * primeiro item de serie cuja quantidade ARREDONDADA (`Q.qtd`, a mesma que se grava) nao e inteira, ou null.
 * Usada pela criacao (inclusive rascunho e copia) e pelo `/enviar` (rascunho legado) — uma funcao so, como a
 * `exigirOS`: duas copias da regra divergiriam. Descartado: arredondar calado (pedir 1,5 e receber 1 ou 2,
 * decidindo pelo solicitante) e aceitar no rascunho (o rascunho nao tem edicao de itens; o erro so apareceria
 * no envio, sem como corrigir).
 */
function recusaFracaoDeSerie(itens) {
  for (const item of itens) {
    if (Number(item.controle_serie) !== 1) continue;
    const q = Q.qtd(item.quantidade);
    if (!Number.isInteger(q)) {
      return `${item.nome}: material com controle de série exige quantidade inteira na requisição (informado: ${numeroPtBr(q)})`;
    }
  }
  return null;
}

/**
 * Etapa 172 (RN-172.02/03, emendas C2 e I6) — a OS CADASTRADA da requisicao, opcional, ao lado do texto da RN-A.
 * Devolve `{ osId, osReferencia }`: sem `os_id` (ausente, null, '') = `{ null, texto como veio }` (nada muda); com
 * `os_id` = a OS tem de existir e o texto vira o `numero_os` dela (C2: sobrescreve o digitado — relatorios e e-mails
 * mostrariam outra OS que a da reserva). OS fechada passa (requisicao de consumo de OS ja em fechamento — letra B).
 * Regua do `os_id` = a da 171 (`normalizarOsIdBruto`, literal `OS inválida`), aqui tambem para quem chama o servico sem
 * passar pelo Zod (a copia). Sem a tabela `ordens_servico` (ambiente parcial, harness), a OS "nao existe" — 400, nao 500.
 */
const osNaoEncontrada = (id) => `OS #${id} não encontrada`;

/**
 * Etapa 354 (RN-354.01 a 03, B1761; C426) — sem `os_id`, a OS cadastrada cujo numero casa com o texto pela regua da reserva da OS
 * (`reservaDaOs.chaveDaOs`: sem caixa, espacos aparados/colapsados, prefixo OS/OS-/OS#/OS: ignorado; zero a esquerda CONTA). Uma so ->
 * `{ id, numero_os }`; nenhuma, mais de uma ou sem a tabela core -> null (o texto fica como veio, o de hoje). OS fechada casa (RN-172.02).
 * O servidor NAO recusa o texto (B1761: a integracao manda o numero; a tela so escolhe da lista, B1762). A mesma regua de quem casa a
 * requisicao sem `os_id` com a reserva da OS: ligar aqui nao muda com quem ela casaria — so troca o texto pelo vinculo.
 */
async function osCadastradaPeloTexto(db, texto) {
  // eslint-disable-next-line global-require
  const { chaveDaOs } = require('./reservaDaOs'); // lazy: o reservaDaOs puxa o stockService
  const chave = chaveDaOs(texto);
  if (!chave) return null;
  let linhas;
  try {
    linhas = await dbAll(db, 'SELECT id, numero_os FROM ordens_servico');
  } catch (e) {
    if (/no such table/i.test(String(e && e.message))) return null;
    throw e;
  }
  const casam = linhas.filter((os) => chaveDaOs(os.numero_os) === chave);
  return casam.length === 1 ? casam[0] : null;
}

async function resolverOsDaRequisicao(db, osIdBruto, osReferencia) {
  const v = normalizarOsIdBruto(osIdBruto);
  if (v === undefined || v === null) {
    const os = await osCadastradaPeloTexto(db, osReferencia);
    return os ? { osId: Number(os.id), osReferencia: os.numero_os } : { osId: null, osReferencia };
  }
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) {
    throw Object.assign(new Error(OS_INVALIDA), { status: 400 });
  }
  let os = null;
  try {
    os = await dbGet(db, 'SELECT id, numero_os FROM ordens_servico WHERE id = ?', [v]);
  } catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
  }
  if (!os) throw Object.assign(new Error(osNaoEncontrada(v)), { status: 400 });
  return { osId: v, osReferencia: os.numero_os || osReferencia };
}

/**
 * Etapa 260 (RN-260.06, item 2; Fase 2 C1/C2) — o PROJETO da requisicao, opcional. Sem `projeto_id` (ausente, null, '') -> null (nada
 * muda: a fila tira o projeto da OS, RN-255.01). Com ele: nao inteiro positivo -> 400 `Projeto inválido` (a copia nao passa pelo Zod);
 * inexistente (ou sem a tabela core) -> 400 `Projeto #<id> não encontrado`; inativo PASSA (como a OS fechada, B1611). Com a OS
 * cadastrada: (a) a OS tem projeto e o escolhido e outro -> 400; (b) a OS nao tem projeto e o cliente do projeto e outro que o da OS
 * (sem cliente conta como valor: interno com OS de cliente recusa; os dois sem cliente passam) -> 400. Sem (b), a regra do dono — que
 * olha o projeto ANTES da OS (`ownerRules.resolverClienteDoVinculo`) — recusaria na entrega o que a OS deixava, a aprovacao nao
 * converteria a reserva da OS e a saida de material proprio perderia a OS (`osIdDaSaida`). Tabelas core por PRAGMA (regua da 255).
 */
const PROJETO_INVALIDO = 'Projeto inválido';
const projetoNaoEncontrado = (id) => `Projeto #${id} não encontrado`;
const projetoNaoEDaOs = (os) => `O projeto escolhido não é o da OS ${os}. Escolha o projeto da OS ou deixe o campo vazio.`;
const projetoDeOutroCliente = (os) => `O projeto escolhido é de outro cliente que o da OS ${os}. Escolha um projeto do mesmo cliente ou deixe o campo vazio.`;
async function colunasDe(db, tabela) {
  return new Set((await dbAll(db, `PRAGMA table_info(${tabela})`)).map((c) => c.name));
}
async function resolverProjetoDaRequisicao(db, projetoIdBruto, osId) {
  if (projetoIdBruto === undefined || projetoIdBruto === null || projetoIdBruto === '') return null;
  const v = typeof projetoIdBruto === 'string' && /^\s*\d+\s*$/.test(projetoIdBruto) ? Number(projetoIdBruto) : projetoIdBruto;
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw Object.assign(new Error(PROJETO_INVALIDO), { status: 400 });
  const colsP = await colunasDe(db, 'projetos');
  const projeto = colsP.has('id')
    ? await dbGet(db, `SELECT id, ${colsP.has('cliente_id') ? 'cliente_id' : 'NULL AS cliente_id'} FROM projetos WHERE id = ?`, [v])
    : null;
  if (!projeto) throw Object.assign(new Error(projetoNaoEncontrado(v)), { status: 400 });
  if (!osId) return v;
  const colsO = await colunasDe(db, 'ordens_servico');
  if (!colsO.has('id')) return v;
  const os = await dbGet(db, `SELECT id, ${colsO.has('numero_os') ? 'numero_os' : 'NULL AS numero_os'},
    ${colsO.has('projeto_id') ? 'projeto_id' : 'NULL AS projeto_id'}, ${colsO.has('cliente_id') ? 'cliente_id' : 'NULL AS cliente_id'}
    FROM ordens_servico WHERE id = ?`, [osId]);
  if (!os) return v;
  const rotulo = os.numero_os || `#${os.id}`;
  // Fase 5 (I1): o projeto da OS so conta quando existe e e do mesmo cliente da OS (a regua de `projetosAux.projetoDaOsSql`, a que a aux
  // de OS devolve ao formulario). Projeto da OS de outro cliente (o cadastro de OS nao confere): a OS conta como "sem projeto" — regra (b).
  let projetoDaOs = null;
  if (os.projeto_id) {
    const p = await dbGet(db, `SELECT id, ${colsP.has('cliente_id') ? 'cliente_id' : 'NULL AS cliente_id'} FROM projetos WHERE id = ?`,
      [os.projeto_id]);
    if (p && Number(p.cliente_id || 0) === Number(os.cliente_id || 0)) projetoDaOs = Number(p.id);
  }
  if (projetoDaOs) {
    if (projetoDaOs !== v) throw Object.assign(new Error(projetoNaoEDaOs(rotulo)), { status: 400 });
    return v;
  }
  if (Number(projeto.cliente_id || 0) !== Number(os.cliente_id || 0)) {
    throw Object.assign(new Error(projetoDeOutroCliente(rotulo)), { status: 400 });
  }
  return v;
}

// eslint-disable-next-line no-unused-vars -- `modulo` faz parte do contrato da interface
// (identifica a rota chamadora para uso futuro/auditoria); nenhuma regra de Task 1 depende dele.
/**
 * Etapa 377 (D (354) 4, RN-377.06): as validacoes da criacao, sem escrever requisicao nem item — a criacao e a edicao do rascunho passam
 * pelas MESMAS (duas copias divergiriam, e a edicao viraria a porta dos fundos das regras da criacao). Escreve so o `ensureSetoresRequisicao`
 * (idempotente), como antes. Devolve os campos normalizados e as quantidades arredondadas.
 */
async function prepararRequisicao(db, payload, { isRascunho }) {
  const {
    departamento, setor, os_referencia, urgencia, observacoes,
    justificativa_urgencia, itens, modulo_origem,
    tipo_requisicao, centro_custo_id, local_entrega,
    projeto_id, cliente_id, equipamento, prioridade, data_necessidade,
    justificativa, os_id,
  } = payload;

  // RN-A cobrada ANTES da validação de itens/setor: o motivo da recusa é a requisição em si,
  // não o que veio na lista de materiais. Com a ordem invertida, quem esquecesse a OS receberia
  // "material não permitido para este setor" e iria mexer no lugar errado.
  // Rascunho pode ficar sem OS; a cobrança acontece no envio.
  // Etapa 172 (I6, C2): ANTES da RN-A, a OS cadastrada — `os_id` inválido (400 `OS inválida`) -> OS inexistente (400
  // `OS #<id> não encontrada`) -> com a OS, o texto passa a ser o `numero_os` dela (sobrescreve o digitado, também no
  // rascunho) -> `exigirOS`. OS fechada NÃO é recusada (RN-172.02).
  const { osId: osIdFinal, osReferencia } = await resolverOsDaRequisicao(db, os_id, os_referencia);
  const osFinal = isRascunho
    ? (osReferencia == null ? null : String(osReferencia).trim() || null)
    : exigirOS(osReferencia);
  // Etapa 260 (RN-260.06): o projeto, depois da OS (precisa dela) e ANTES de qualquer escrita (o `ensureSetoresRequisicao` escreve)
  const projetoIdFinal = await resolverProjetoDaRequisicao(db, projeto_id, osIdFinal);

  const setorFinal = departamento || setor || null;

  // Etapa 48 (RN-01): lista fechada, ANTES de qualquer escrita (o `ensureSetoresRequisicao` abaixo
  // já escreve). Vazio/ausente continuam sendo NORMAL. Comparação EXATA: 'urgente' é recusado —
  // aceitar variações seria reabrir a lista por outro caminho.
  const urgenciaFinal = (urgencia === undefined || urgencia === null || urgencia === '') ? 'NORMAL' : urgencia;
  if (!TIPOS_URGENCIA.includes(urgenciaFinal)) {
    const err = new Error(`Urgência inválida: ${urgencia}`);
    err.status = 400;
    throw err;
  }

  // Etapa 67 (Fase 2, critico 1): o "% no prazo" compara date(data_necessidade) — texto que o
  // SQLite nao le (DD/MM/AAAA, "amanha") sumia calado do indicador. Recusa ANTES de qualquer
  // escrita, aqui no servico (unico escritor da coluna: as duas rotas de criacao passam por ele).
  const dataNecessidadeFinal = normalizarDataNecessidade(data_necessidade);

  if (setorFinal) {
    await sectorMaterialService.ensureSetoresRequisicao(db);
  }

  const materialIds = [...new Set(itens.map((i) => i.material_id))];
  const placeholders = materialIds.map(() => '?').join(',');
  const materiaisAtivos = await dbAll(db,
    `SELECT id, nome, controle_serie FROM materiais_almoxarifado WHERE id IN (${placeholders}) AND ativo = 1`,
    materialIds);
  if (materiaisAtivos.length !== materialIds.length) {
    const encontrados = new Set(materiaisAtivos.map((m) => m.id));
    const faltando = materialIds.filter((id) => !encontrados.has(id));
    const err = new Error(`Material(is) inexistente(s) ou inativo(s): ${faltando.join(', ')}`);
    err.status = 400;
    throw err;
  }

  if (setorFinal) {
    await sectorMaterialService.validateMateriaisParaSetor(db, setorFinal, materialIds);
  }

  // Etapa 96 (Fase 5, R1): a quantidade do item e gravada ARREDONDADA a 1e-6 (B482), como a porta do motor. Gravada
  // crua (0,3333333; 1,0000004; o 1/3 de uma conversao), a separacao e a entrega — que arredondam — nunca alcancavam o
  // solicitado: a requisicao ficava PARCIALMENTE_ATENDIDA com pendente 0, fora da fila, e a reserva ATIVA com 3e-7.
  // O que arredonda a zero (0,0000004) recebe a recusa de quantidade invalida de sempre (a do schema), ANTES de
  // qualquer escrita. Descartado: recusar mais de 6 casas (B482: a conversao de unidade produz 1/3 legitimo).
  const itensQtd = itens.map((item, i) => {
    const q = Q.qtd(item.quantidade);
    if (!(q > 0)) {
      const err = new Error(`Dados inválidos — Quantidade (item ${i + 1}): quantidade deve ser maior que zero`);
      err.status = 400;
      throw err;
    }
    return q;
  });

  // Etapa 101 (T2, C202, RN-08): fracao de material com serie recusada ANTES de qualquer escrita, na ordem
  // do payload, depois da recusa de quantidade <= 0 (o laco acima). Vale para o rascunho e para a copia.
  const materialPorId = new Map(materiaisAtivos.map((m) => [Number(m.id), m]));
  const recusaSerie = recusaFracaoDeSerie(itens.map((item, n) => ({
    nome: materialPorId.get(Number(item.material_id)).nome,
    controle_serie: materialPorId.get(Number(item.material_id)).controle_serie,
    quantidade: itensQtd[n],
  })));
  if (recusaSerie) {
    const err = new Error(recusaSerie);
    err.status = 400;
    throw err;
  }

  return {
    setorFinal, osFinal, osIdFinal, urgenciaFinal, projetoIdFinal, dataNecessidadeFinal, itensQtd,
    campos: {
      observacoes: observacoes || null, justificativa_urgencia: justificativa_urgencia || null, modulo_origem: modulo_origem || null,
      tipo_requisicao: tipo_requisicao || 'CONSUMO', centro_custo_id: centro_custo_id || null, local_entrega: local_entrega || null,
      cliente_id: cliente_id || null, equipamento: equipamento || null, prioridade: prioridade || 'NORMAL', justificativa: justificativa || null,
    },
  };
}

async function createRequisicao(db, user, payload, { modulo, skipNotificacoes = false } = {}) {
  const { itens, salvar_rascunho } = payload;
  const isRascunho = salvar_rascunho === true || salvar_rascunho === 1;
  const {
    setorFinal, osFinal, osIdFinal, urgenciaFinal, projetoIdFinal, dataNecessidadeFinal, itensQtd, campos,
  } = await prepararRequisicao(db, payload, { isRascunho });
  const {
    observacoes, justificativa_urgencia, modulo_origem, tipo_requisicao, centro_custo_id, local_entrega, cliente_id, equipamento,
    prioridade, justificativa,
  } = campos;

  const statusInicial = isRascunho ? 'RASCUNHO' : 'PENDENTE';

  // Etapa 31 (RN-07): o numero nasce DENTRO do gerador, na tentativa que vencer o UNIQUE, e e ele
  // que volta nos dois `return` deste servico. O `fn` contem SO o INSERT da requisicao — o
  // `ensureSetoresRequisicao` la em cima escreve ANTES e fica FORA do retry de proposito (e
  // idempotente); os itens sao inseridos DEPOIS, e entrariam em duplicata se estivessem aqui.
  const { numero, resultado: insertResult } = await inserirComNumeroUnico(db, 'REQ', (num) => dbRun(db,
    `INSERT INTO requisicoes_almoxarifado
      (numero, solicitante_id, solicitante_nome, departamento, setor, os_referencia, os_id,
       urgencia, observacoes, justificativa_urgencia, modulo_origem, status,
       tipo_requisicao, centro_custo_id, local_entrega, projeto_id, cliente_id,
       equipamento, prioridade, data_necessidade, justificativa)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      num, user.id, user.nome || user.email,
      setorFinal, setorFinal, osFinal, osIdFinal,
      urgenciaFinal, observacoes || null, justificativa_urgencia || null,
      modulo_origem || null, statusInicial,
      tipo_requisicao || 'CONSUMO', centro_custo_id || null, local_entrega || null,
      projetoIdFinal, cliente_id || null, equipamento || null,
      prioridade || 'NORMAL', dataNecessidadeFinal, justificativa || null,
    ]));

  const reqId = insertResult.lastID;

  // Etapa 73 (T0, G80): um item por vez, NA ORDEM do payload. Era Promise.all(itens.map(INSERT)) e o
  // node-sqlite3 nao garante a ordem de execucao de comandos paralelos na mesma conexao: o id do
  // item saia trocado (medido: 16-17 de 20 requisicoes de 5 itens) e o detalhe, que segue o id,
  // mostrava B antes de A para quem pediu A e B.
  for (const [n, item] of itens.entries()) {
    // eslint-disable-next-line no-await-in-loop
    await dbRun(db,
      `INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada, observacoes)
       VALUES (?,?,?,?)`,
      [reqId, item.material_id, itensQtd[n], item.observacoes || null]);
  }

  if (isRascunho || skipNotificacoes) {
    return { id: reqId, numero, status: statusInicial };
  }

  const avaliacaoValor = await dispararNotificacoesCriacao(db, reqId, user.email);

  return {
    id: reqId,
    numero,
    status: avaliacaoValor.status || 'PENDENTE',
    valor_total: avaliacaoValor.valor_total,
    requer_aprovacao_valor: avaliacaoValor.status === valueApprovalService.STATUS_AGUARDANDO,
  };
}

/**
 * Etapa 377 (D (354) 4, RN-377.06/.07, B1866) — editar o rascunho: o cabecalho e a lista de itens trocados de uma vez.
 *
 * Quem pode: o solicitante ou o administrador do sistema — a regua do envio (`podeMexerNoRascunho`). So em RASCUNHO: o estado e
 * conferido no comando que grava, nao so na leitura. As validacoes sao as da criacao do rascunho (`prepararRequisicao`, a mesma funcao).
 *
 * A troca roda num `exec` so, em transacao (`BEGIN IMMEDIATE` ... `COMMIT`, `db.execEmTransacao`): o primeiro comando confere que a
 * requisicao continua RASCUNHO e, se nao, para com erro e nada muda — o rascunho nunca fica com metade dos itens. E roda na trava por
 * requisicao, a mesma do envio (`travaPorRequisicao`): editar e enviar ao mesmo tempo, um espera o outro; o segundo ve o estado do
 * primeiro e recusa com a frase. Descartado: DELETE e INSERT soltos (a falha no meio deixava o rascunho sem itens).
 */
const MSG_RASCUNHO_MUDOU = (numero) => `A requisição ${numero} não é mais rascunho: não dá para editar. Atualize a tela para ver como ela está.`;
const GUARDA_RASCUNHO = 'rascunho_mudou';

function podeMexerNoRascunho(user, reqRow) {
  const { isSystemAdmin } = require('../systemPermissions');
  return Number(reqRow.solicitante_id) === Number(user.id) || isSystemAdmin(user);
}

async function editarRascunho(db, user, requisicaoId, payload) {
  const id = Number(requisicaoId);
  const travaPorRequisicao = require('./travaPorRequisicao');
  return travaPorRequisicao.serializarNaRequisicao(id, async () => {
    const reqRow = Number.isInteger(id) && id > 0
      ? await dbGet(db, 'SELECT id, numero, status, solicitante_id FROM requisicoes_almoxarifado WHERE id = ?', [id]) : null;
    if (!reqRow) throw comStatus(404, 'Requisição não encontrada');
    if (!podeMexerNoRascunho(user, reqRow)) throw comStatus(403, 'Apenas o solicitante pode editar o rascunho');
    if (reqRow.status !== 'RASCUNHO') throw comStatus(409, MSG_RASCUNHO_MUDOU(reqRow.numero));
    const p = await prepararRequisicao(db, payload, { isRascunho: true });
    const L = literalSql;
    const c = p.campos;
    const itens = payload.itens.map((item, n) => `(${id}, ${L(Number(item.material_id))}, ${L(p.itensQtd[n])}, ${L(item.observacoes || null)})`);
    if (module.exports.antesDaGravacaoDoRascunho) await module.exports.antesDaGravacaoDoRascunho(id); // gancho de teste
    try {
      await execEmTransacao(db, `
        SELECT CASE WHEN (SELECT status FROM requisicoes_almoxarifado WHERE id = ${id}) = 'RASCUNHO' THEN 1 ELSE json('${GUARDA_RASCUNHO}') END;
        UPDATE requisicoes_almoxarifado SET departamento = ${L(p.setorFinal)}, setor = ${L(p.setorFinal)}, os_referencia = ${L(p.osFinal)},
          os_id = ${L(p.osIdFinal)}, urgencia = ${L(p.urgenciaFinal)}, observacoes = ${L(c.observacoes)},
          justificativa_urgencia = ${L(c.justificativa_urgencia)}, tipo_requisicao = ${L(c.tipo_requisicao)},
          centro_custo_id = ${L(c.centro_custo_id)}, local_entrega = ${L(c.local_entrega)}, projeto_id = ${L(p.projetoIdFinal)},
          cliente_id = ${L(c.cliente_id)}, equipamento = ${L(c.equipamento)}, prioridade = ${L(c.prioridade)},
          data_necessidade = ${L(p.dataNecessidadeFinal)}, justificativa = ${L(c.justificativa)}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id} AND status = 'RASCUNHO';
        DELETE FROM itens_requisicao_almoxarifado WHERE requisicao_id = ${id};
        INSERT INTO itens_requisicao_almoxarifado (requisicao_id, material_id, quantidade_solicitada, observacoes) VALUES ${itens.join(', ')};`);
    } catch (e) {
      if (/malformed JSON/i.test(String(e && e.message))) throw comStatus(409, MSG_RASCUNHO_MUDOU(reqRow.numero));
      throw e;
    }
    // Ato gravado: a Auditoria falhando nao o derruba (registrarAuditoriaDoAto nao lanca)
    await require('./audit').registrarAuditoriaDoAto(db, {
      entidade: 'requisicao', entidade_id: id, acao: 'EDICAO', usuario_id: user.id, usuario_nome: user.nome || user.email,
      dados_novos: { status: 'RASCUNHO', itens: payload.itens.length },
    });
    return { id, numero: reqRow.numero, status: 'RASCUNHO' };
  });
}

function comStatus(status, msg) {
  const e = new Error(msg);
  e.status = status;
  return e;
}

/** `db.execEmTransacao` (sqliteConcurrency, producao). O harness usa a conexao crua: mesma semantica, num `exec` so. */
function execEmTransacao(db, corpo) {
  if (typeof db.execEmTransacao === 'function') return db.execEmTransacao(corpo);
  return new Promise((resolve, reject) => {
    db.exec(`BEGIN IMMEDIATE;\n${corpo}\nCOMMIT;`, (err) => {
      if (!err) return resolve();
      db.exec('ROLLBACK;', () => reject(err));
    });
  });
}

module.exports = {
  // Exportada para a rota /enviar cobrar a MESMA regra no envio do rascunho — duas
  // cópias da condição divergiriam e o rascunho viraria a porta dos fundos da RN-A.
  exigirOS, recusaFracaoDeSerie, createRequisicao, dispararNotificacoesCriacao, FORMATO_DATA_NECESSIDADE,
  resolverOsDaRequisicao, resolverProjetoDaRequisicao, osCadastradaPeloTexto,
  prepararRequisicao, editarRascunho, podeMexerNoRascunho, MSG_RASCUNHO_MUDOU, // Etapa 377
  antesDaGravacaoDoRascunho: null };
