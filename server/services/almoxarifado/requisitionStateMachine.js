/**
 * Máquina de estados de requisições de material (Etapa 3, Task 2).
 *
 * `TRANSICOES` é cópia literal do diagrama aprovado em
 * docs/superpowers/specs/2026-08-05-almoxarifado-etapa3-requisicoes-design.md, seção
 * "Máquina de estados". Padrão: objeto declarativo + validador — mesmo estilo de
 * movementRules.js (REGRAS_VINCULO + avaliarRegrasVinculo).
 */
const { rotuloDoStatus } = require('../rotuloDeStatus'); // Etapa 379 (RN-379.09): a situacao como a tela mostra
const { dbGet, dbAll } = require('./db');
const { disponivelSql } = require('./availabilitySql');
const Q = require('./quantidade'); // Etapa 101: a regua da caixa (B524)
const { loteImpedidoSql } = require('./loteImpedido'); // Etapa 205 (B1368): so quantidade e diaLocal — sem ciclo

// Etapa 73 (T1): abaixo disso o "a caminho" e residuo de ponto flutuante, nao compra vindo.
const EPS_A_CAMINHO = 1e-9;

/**
 * Le a config `reposicao_horizonte_solicitacao_dias` (default 60) — mesmo padrao inline usado
 * por cada servico do modulo (alertService.getConfigValue, stockService, purchaseService
 * .lerConfigNumero): sem helper compartilhado, cada um le a propria chave.
 * Etapa 11, revisao final (achado 3): calcularStatusPosAprovacao contava solicitacao PENDENTE
 * sem corte de data — uma solicitacao de 400 dias atras, que a propria tela de reposicao ja
 * nao considera "a caminho" (RN-03 usa o mesmo horizonte), continuava travando requisicoes
 * novas em AGUARDANDO_COMPRA para sempre (o status nunca se autocorrige). Duas leituras da
 * mesma tabela nao podem usar reguas diferentes de "aberta".
 */
async function lerHorizonteSolicitacaoDias(db) {
  const row = await dbGet(db, "SELECT valor FROM configuracoes_almoxarifado WHERE chave = 'reposicao_horizonte_solicitacao_dias'");
  const n = parseFloat(row?.valor);
  return Number.isFinite(n) && n > 0 ? n : 60;
}

/**
 * Etapa 4: os dois status de reserva. Nomeados aqui porque a máquina de estados é a dona da
 * lista de status — quem os grava (requisitionService.reservarItensAprovacao) importa daqui em
 * vez de repetir a string.
 */
const STATUS_PARCIALMENTE_RESERVADA = 'PARCIALMENTE_RESERVADA';
const STATUS_TOTALMENTE_RESERVADA = 'TOTALMENTE_RESERVADA';

const TRANSICOES = {
  RASCUNHO: ['PENDENTE', 'CANCELADO'],
  PENDENTE: ['APROVADO', 'REJEITADO', 'AGUARDANDO_APROVACAO_VALOR', 'CANCELADO'],
  // Task 6: os dois status de reserva também são destino daqui. A lane /aprovar-valor passou a
  // reservar como a /aprovar faz — sem estas setas, aprovar por valor com saldo ficaria com o
  // hold criado mas o status recusado pela máquina, e o mesmo fato (aprovada COM reserva) teria
  // dois status conforme a rota que aprovou. APROVADO continua: é o destino quando não há nada
  // a reservar.
  AGUARDANDO_APROVACAO_VALOR: ['PENDENTE', 'APROVADO', 'REJEITADO', 'CANCELADO',
    'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA'],
  // Etapa 94 (B454, o C68 da 47): os cinco pre-separacao e a EM_SEPARACAO (B462, Fase 2) ganham a seta para
  // AGUARDANDO_APROVACAO_VALOR — a alcada de valor reavaliada na separacao. Antes o servico de valor gravava
  // esse status por fora da maquina, de QUALQUER status (inclusive com material na caixa). A regra de onde a
  // alcada ainda vale e alcadaDeValorAindaVale (abaixo): a seta E nada separado nem entregue.
  APROVADO: ['EM_SEPARACAO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA',
    'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA', 'CANCELADO', 'AGUARDANDO_APROVACAO_VALOR'],
  // Etapa 74 (D5/B371): a requisição que esperava ganha a reserva quando a nota chega
  // (reservaChegadaService) — AGUARDANDO_* -> *_RESERVADA. Reabre a B362 de propósito: agora há
  // escritor de status fora das três portas de aprovação.
  AGUARDANDO_ESTOQUE: ['EM_SEPARACAO', 'CANCELADO', 'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA',
    'AGUARDANDO_APROVACAO_VALOR'],
  AGUARDANDO_COMPRA: ['EM_SEPARACAO', 'CANCELADO', 'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA',
    'AGUARDANDO_APROVACAO_VALOR'],
  // Etapa 4 (design, decisão 2): entram ENTRE APROVADO e EM_SEPARACAO. A aprovação reserva o
  // saldo de cada item e a requisição para num deles em vez de ficar só APROVADO. Daqui só se
  // vai para a separação (o caminho normal) ou para o cancelamento — não há atalho para
  // PRONTA_PARA_RETIRADA/ENTREGUE, que continuam exigindo passar por EM_SEPARACAO.
  // Etapa 74 (D5/B371): PARCIALMENTE -> TOTALMENTE quando a nota traz o resto; e, para o estorno da
  // entrada que desfaz a reserva da chegada, de volta a AGUARDANDO_*/APROVADO (sem hold nenhum) ou
  // de TOTALMENTE a PARCIALMENTE (perdeu parte). Só o recálculo de reservaChegadaService grava estas.
  PARCIALMENTE_RESERVADA: ['EM_SEPARACAO', 'CANCELADO', 'TOTALMENTE_RESERVADA',
    'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA', 'APROVADO', 'AGUARDANDO_APROVACAO_VALOR'],
  TOTALMENTE_RESERVADA: ['EM_SEPARACAO', 'CANCELADO', 'PARCIALMENTE_RESERVADA',
    'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA', 'APROVADO', 'AGUARDANDO_APROVACAO_VALOR'],
  // Etapa 94 (B462, Fase 2 I2): a EM_SEPARACAO VAZIA ("Iniciar Separacao" sem quantidade) ainda e pre-gasto —
  // sem esta seta, separar 4 e entregar 4 depois de o limite baixar saia ENTREGUE sem aprovacao. A com
  // material separado fica de fora pelo predicado (alcadaDeValorAindaVale), nao pela seta.
  // Etapa 101 (C195, B525/B526): a EM_SEPARACAO VAZIA tem saida - CANCELADO com nada entregue, ENCERRADA com algo
  // entregue. As setas sao CONDICIONAIS aos itens: quem as usa confere `recusaSaidaDaSeparacao` (abaixo); com material
  // na caixa nenhuma das duas vale (cancelar/encerrar perderia a caixa sem movimento, B437).
  EM_SEPARACAO: ['PRONTA_PARA_RETIRADA', 'PARCIALMENTE_ATENDIDA', 'ENTREGUE', 'AGUARDANDO_APROVACAO_VALOR',
    'CANCELADO', 'ENCERRADA'],
  // Etapa 98 (B504): a devolucao a prateleira muda a caixa que a liberacao atestou — a PRONTA volta a EM_SEPARACAO
  // (sem a seta, a Pronta esvaziada ficava presa: separar, entregar e encerrar recusavam e ela sumia da fila).
  PRONTA_PARA_RETIRADA: ['PARCIALMENTE_ATENDIDA', 'ENTREGUE', 'EM_SEPARACAO'],
  PARCIALMENTE_ATENDIDA: ['EM_SEPARACAO', 'ENTREGUE', 'ENCERRADA'],
  ENTREGUE: ['ENCERRADA'],
};

/**
 * Estados a partir dos quais é permitido iniciar/repetir a separação (requisitionService
 * .separarRequisicao). Além de APROVADO/EM_SEPARACAO/PARCIALMENTE_ATENDIDA (já existentes
 * antes desta Task), inclui AGUARDANDO_ESTOQUE/AGUARDANDO_COMPRA — o almoxarife pode
 * iniciar separação a partir deles quando o estoque chegar (design, seção "Máquina de
 * estados") — e, desde a Etapa 4, PARCIALMENTE_RESERVADA/TOTALMENTE_RESERVADA, que são o
 * novo estado normal de uma requisição recém-aprovada com saldo: sem eles aqui, a reserva
 * automática travaria a separação da própria requisição que a criou.
 */
const PODE_SEPARAR = ['APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA',
  'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA', 'EM_SEPARACAO', 'PARCIALMENTE_ATENDIDA'];

/**
 * Estados a partir dos quais é permitido entregar (requisitionService.entregarRequisicao).
 * Além de EM_SEPARACAO/PARCIALMENTE_ATENDIDA (já existentes), inclui
 * PRONTA_PARA_RETIRADA — entrega direta após liberação para retirada.
 */
const PODE_ENTREGAR = ['EM_SEPARACAO', 'PRONTA_PARA_RETIRADA', 'PARCIALMENTE_ATENDIDA'];

/**
 * Etapa 95 (B473): os status em que o separado ainda nao entregue de uma requisicao ATIVA fica RETIDO para ela
 * (a "caixa") — a separacao e a aprovacao de OUTRA requisicao nao contam com ele como livre. E o que pode separar
 * ou entregar, mais AGUARDANDO_APROVACAO_VALOR (o legado da A45 tem caixa nesse status). Cancelada, reprovada,
 * entregue, encerrada ou excluida nao retem (a caixa volta a prateleira sem movimento, como a reserva solta no
 * cancelamento). PENDENTE fica fora de proposito (Fase 2, M3/C175): so o legado da A45 volta para la com caixa.
 * A consulta A46 (plano da 95) repete esta lista no IN — mudou aqui, muda la.
 */
const STATUS_COM_CAIXA = [...new Set([...PODE_SEPARAR, ...PODE_ENTREGAR, 'AGUARDANDO_APROVACAO_VALOR'])];

/**
 * Etapa 92 (B434, C149): os status em que quem pediu cancela pela rota dos outros modulos
 * (`PUT /api/requisicoes-material/:id/cancelar`). E a lista da tela fora do modo almoxarifado
 * (`client/src/components/almoxarifado/requisicaoLabels.js`, STATUS_CANCELAVEIS_OUTROS_MODULOS),
 * conferida por teste (RN-07); subconjunto do que TRANSICOES deixa ir a CANCELADO.
 */
const CANCELAVEIS_OUTROS_MODULOS = Object.freeze(['PENDENTE', 'APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA',
  'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA']);

/**
 * Valida uma transição de status conforme TRANSICOES. Toda mudança de status de
 * requisição deve passar por aqui (design: "Toda mudança de status passa pelo validador;
 * transição inválida → 400").
 * @returns {{ok:true}|{ok:false, erro:string}}
 */
// Etapa 379 (RN-379.09): a recusa diz a situacao como a tela mostra (era "Transição inválida: CANCELADO → APROVADO").
const transicaoInvalida = (de, para) => `A requisição está "${rotuloDoStatus(de)}" e não pode passar para "${rotuloDoStatus(para)}". Atualize a tela.`;

function validarTransicao(statusAtual, novoStatus) {
  const permitidos = TRANSICOES[statusAtual] || [];
  if (!permitidos.includes(novoStatus)) {
    return { ok: false, erro: transicaoInvalida(statusAtual, novoStatus) };
  }
  return { ok: true };
}

const STATUS_AGUARDANDO_APROVACAO_VALOR = 'AGUARDANDO_APROVACAO_VALOR';

/**
 * Etapa 94 (B453/B454/B462) — a alcada de valor ainda vale? Pura. Verdade quando o status tem seta para
 * AGUARDANDO_APROVACAO_VALOR (os cinco pre-separacao e a EM_SEPARACAO) E nenhum item tem nada separado nem
 * entregue (entregue = quantidade_entregue ?? quantidade_atendida, a regua de getEntregue). Com material na
 * caixa o gasto ja aconteceu: reavaliar ali nao tem gesto coerente para o aprovador (Fase 0, sonda 2).
 * PENDENTE tem a seta (a avaliacao da criacao) mas nao separa — fica de fora.
 * Usada pela verificacao (requisitionValueApprovalService), pela fila e pela reserva na chegada: uma fonte so.
 */
function alcadaDeValorAindaVale(status, itens = []) {
  if (status === 'PENDENTE' || !validarTransicao(status, STATUS_AGUARDANDO_APROVACAO_VALOR).ok) return false;
  return !(itens || []).some((i) => Number(i.quantidade_separada || 0) > 1e-9
    || Number(i.quantidade_entregue ?? i.quantidade_atendida ?? 0) > 1e-9);
}

/**
 * Etapa 94 (T2, Fase 2 B1/B460) — o legado com material na caixa num status pre-separacao (o desvio de antes da
 * 94 + aprovacao por valor: TOTALMENTE_RESERVADA com tudo separado). A porta aceita "Iniciar Separacao" sem
 * quantidade (status em PODE_SEPARAR e, com caixa, a alcada nao reavalia), mas a fila nao listava a requisicao
 * e o modal desabilitava o botao. A fila oferece RETOMAR_SEPARACAO e a tela habilita "Reabrir separacao" com
 * este predicado (espelhado no cliente). Os cinco pre-separacao — nao EM_SEPARACAO, que tem "Ajustar
 * Separacao". Caixa aqui = separado > entregue (o que ainda esta para entregar).
 */
const STATUS_PRE_SEPARACAO = ['APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA', 'PARCIALMENTE_RESERVADA',
  'TOTALMENTE_RESERVADA'];
function separacaoAReabrir(status, itens = []) {
  return STATUS_PRE_SEPARACAO.includes(status) && (itens || []).some((i) => Number(i.quantidade_separada || 0)
    - Number(i.quantidade_entregue ?? i.quantidade_atendida ?? 0) > 1e-9);
}

/**
 * Etapa 101 (C195, B525/B526) — a saida da EM_SEPARACAO VAZIA. Pura; espelhada no cliente
 * (`client/src/components/almoxarifado/requisicaoLabels.js`, destinoDaSeparacaoVazia), conferida por teste.
 * `null` com material na caixa (a regua UNICA da B524: Q.qtd(separado - entregue) > 1e-9); senao 'ENCERRADA' se algum
 * item teve entrega (> 1e-9, entregue = quantidade_entregue ?? quantidade_atendida) e 'CANCELADO' se nada saiu.
 * Nao olha o status: quem chama ja sabe que e EM_SEPARACAO.
 */
function destinoDaSeparacaoVazia(itens = []) {
  const lista = itens || [];
  const entregue = (i) => Number(i.quantidade_entregue ?? i.quantidade_atendida ?? 0) || 0;
  if (lista.some((i) => Q.qtd((Number(i.quantidade_separada) || 0) - entregue(i)) > 1e-9)) return null;
  return lista.some((i) => entregue(i) > 1e-9) ? 'ENCERRADA' : 'CANCELADO';
}

/** Etapa 101: as literais das recusas da saida da EM_SEPARACAO (contrato do plano, M1/M2/E1/E2). */
const MSG_SAIDA_SEPARACAO = Object.freeze({
  M1: 'Esta requisição tem material separado na caixa; para cancelar, o almoxarifado precisa devolvê-lo à prateleira primeiro.',
  M2: 'Esta requisição já teve material entregue e não pode ser cancelada; o almoxarifado pode encerrá-la.',
  E1: 'Esta requisição tem material separado na caixa; entregue-o ou devolva-o à prateleira antes de encerrar.',
  E2: 'Nada foi entregue nesta requisição; em vez de encerrar, ela deve ser cancelada por quem pediu ou pelo administrador do sistema.',
});

/**
 * Etapa 101 (RN-02, RN-04): a condicao das setas EM_SEPARACAO -> CANCELADO/ENCERRADA. `null` = pode (ou o status nao
 * e EM_SEPARACAO — ai so a maquina decide); senao a literal da recusa. Chamar DEPOIS de validarTransicao e com os
 * itens lidos DENTRO da trava por requisicao (os escritores da caixa — separar, entregar, devolver — estao nela).
 */
function recusaSaidaDaSeparacao(status, itens, destino) {
  if (status !== 'EM_SEPARACAO') return null;
  const d = destinoDaSeparacaoVazia(itens);
  if (destino === 'CANCELADO') {
    if (d === null) return MSG_SAIDA_SEPARACAO.M1;
    return d === 'ENCERRADA' ? MSG_SAIDA_SEPARACAO.M2 : null;
  }
  if (destino === 'ENCERRADA') {
    if (d === null) return MSG_SAIDA_SEPARACAO.E1;
    return d === 'CANCELADO' ? MSG_SAIDA_SEPARACAO.E2 : null;
  }
  return null;
}

/**
 * Etapa 102 (C204, RN-01..RN-04, B700) — a condicao do encerramento. Pura. `null` = pode (ou o status nao retem caixa: so
 * a maquina decide); senao a literal da recusa. Vale para todo status que RETEM caixa (STATUS_COM_CAIXA) — com seta para
 * ENCERRADA sao a EM_SEPARACAO e a PARCIALMENTE_ATENDIDA: material na caixa (a regua UNICA da B524, Q.qtd(separado -
 * entregue) > 1e-9 em algum item) -> E1; a EM_SEPARACAO vazia sem entrega -> E2 (a 101). ENTREGUE fica fora de proposito
 * (RN-02): nao retem caixa e a devolucao nao a aceita — recusar prenderia o legado com separado > entregue.
 * Antes da 102 a PARCIALMENTE_ATENDIDA com caixa encerrava e a caixa deixava de ser caixa sem movimento.
 * Chamar DEPOIS de validarTransicao(status, 'ENCERRADA'), com os itens lidos DENTRO da trava por requisicao.
 */
function recusaEncerrar(status, itens) {
  if (!STATUS_COM_CAIXA.includes(status)) return null;
  const lista = itens || [];
  const entregue = (i) => Number(i.quantidade_entregue ?? i.quantidade_atendida ?? 0) || 0;
  if (lista.some((i) => Q.qtd((Number(i.quantidade_separada) || 0) - entregue(i)) > 1e-9)) return MSG_SAIDA_SEPARACAO.E1;
  if (status === 'EM_SEPARACAO' && destinoDaSeparacaoVazia(lista) === 'CANCELADO') return MSG_SAIDA_SEPARACAO.E2;
  return null;
}

/**
 * Etapa 101 (RN-06, B528): os status que vao a CANCELADO SEM condicao de itens — os com seta, menos a EM_SEPARACAO
 * (condicional). E a regua da excecao do dono em `reservationService.assertPodeLiberarReserva` e da lista da tela das
 * reservas (`ReservasAlmoxarifado.js`, STATUS_DONO_LIBERA_RESERVA). Derivada da maquina: setas novas entram sozinhas.
 */
const STATUS_CANCELAVEIS_COM_CONDICAO = Object.freeze(['EM_SEPARACAO']);
const STATUS_CANCELAVEIS_SEM_CONDICAO = Object.freeze(Object.keys(TRANSICOES)
  .filter((s) => TRANSICOES[s].includes('CANCELADO') && !STATUS_CANCELAVEIS_COM_CONDICAO.includes(s)));

/**
 * Regra pós-aprovação (design, seção "Máquina de estados"): calculada ANTES do handler
 * `aprovar` gravar qualquer coisa — depende só dos itens/materiais da requisição, não do
 * status dela. Se NENHUM item da requisição tem saldo disponível (quantidade_atual −
 * reservada − bloqueada − em_inspecao) > 0, a requisição não fica em APROVADO — vai para
 * AGUARDANDO_COMPRA quando existe `solicitacoes_compra_almoxarifado` com status PENDENTE
 * para algum material envolvido (mesmo status usado por
 * purchaseService.verificarEstoqueMinimo), senão AGUARDANDO_ESTOQUE. Se ao menos um item
 * tem disponível > 0, permanece APROVADO.
 *
 * Não persiste nada — apenas calcula o status final; o handler grava o resultado num
 * único UPDATE (status + aprovador_id + data_aprovacao), evitando uma janela transitória
 * com status=APROVADO visível a leitores concorrentes entre dois writes.
 *
 * Etapa 11 (revisão final, achado 3): a contagem de `PENDENTE` respeita o MESMO horizonte
 * (`reposicao_horizonte_solicitacao_dias`) que `purchaseService.calcularSugestoes` usa para
 * decidir se uma solicitação ainda está "a caminho" (RN-03).
 * ATUALIZAÇÃO (Etapa 14, revisão da Task 1): a frase original dizia "nada no sistema fecha
 * uma solicitação" — DEIXOU DE SER VERDADE: a Etapa 14 fecha por RECEBIDA (recebimento do
 * pedido processado/aprovado) e por CANCELADA (manual). O corte de horizonte CONTINUA
 * necessário — ele cobre o pedido que NUNCA chega (nem fecha, nem cancela): sem ele, uma
 * solicitação órfã antiga continuaria empurrando requisições novas para AGUARDANDO_COMPRA
 * indefinidamente.
 *
 * Etapa 73 (C116): o parágrafo do topo dizia "status PENDENTE" — DEIXOU DE SER A REGRA. Assim que o
 * comprador gerava o pedido (solicitação VINCULADO), a requisição sem saldo ia para
 * AGUARDANDO_ESTOQUE com a compra a caminho. Agora conta a solicitação (PENDENTE ou VINCULADO) com
 * `a_caminho > 0` dentro do horizonte, lida de `purchaseService.posicaoDasSolicitacoes` (a fonte
 * única da Etapa 72). Pedido encerrado ou material já completo no pedido: `a_caminho` 0, não conta.
 * Pedido avulso do Compras SEM solicitação não conta (coerente com a reposição — declarado no plano).
 * Se a posição lançar, cai para a consulta antiga só de PENDENTE (a aprovação não quebra pelo rótulo).
 *
 * @returns {Promise<'APROVADO'|'AGUARDANDO_ESTOQUE'|'AGUARDANDO_COMPRA'>}
 */
async function calcularStatusPosAprovacao(db, requisicaoId) {
  const itens = await dbAll(db, `
    SELECT ir.material_id,
      -- Etapa 205 (B1368, RN-205.04): sem o saldo de lote impedido — so lote bloqueado/reprovado/vencido nao e "Aprovado"
      ${Q.qtdSql(`${disponivelSql('ma')} - ${loteImpedidoSql('ma')}`)} as disponivel
    FROM itens_requisicao_almoxarifado ir
    JOIN materiais_almoxarifado ma ON ir.material_id = ma.id
    WHERE ir.requisicao_id = ?`, [requisicaoId]);

  if (itens.length === 0 || itens.some((i) => Number(i.disponivel) > 0)) {
    return 'APROVADO';
  }

  const materialIds = [...new Set(itens.map((i) => i.material_id))];
  const horizonte = await lerHorizonteSolicitacaoDias(db);

  // Etapa 73 (T1, C116, D1/B357): "aguardando compra" = existe solicitacao do material, dentro do
  // horizonte, com algo A CAMINHO — pela fonte unica da Etapa 72. Para PENDENTE, `a_caminho` e a
  // quantidade inteira (a regra de antes, intacta); o que entra e o VINCULADO a pedido vivo com saldo
  // a receber. VINCULADO de pedido encerrado, ou de material ja completo no pedido, tem a_caminho 0 e
  // NAO conta (nada vem). Require DENTRO da funcao: alertRegistry requer esta maquina e o
  // purchaseService requer o alertService — no topo arriscaria ciclo.
  try {
    const purchaseService = require('./purchaseService');
    for (const materialId of materialIds) {
      // eslint-disable-next-line no-await-in-loop
      const linhas = await purchaseService.posicaoDasSolicitacoes(db, { material_id: materialId, horizonteDias: horizonte });
      if (linhas.some((l) => l.dentro_horizonte && Number(l.a_caminho) > EPS_A_CAMINHO)) return 'AGUARDANDO_COMPRA';
    }
    return 'AGUARDANDO_ESTOQUE';
  } catch (e) {
    // A aprovacao nunca quebra por causa do rotulo: cai para a regra de antes da 73 (so PENDENTE).
    console.warn(`[almoxarifado-aprovar] posicao das solicitacoes indisponivel: ${e.message}`);
  }

  const placeholders = materialIds.map(() => '?').join(',');
  const compraPendente = await dbGet(db,
    `SELECT COUNT(*) as n FROM solicitacoes_compra_almoxarifado
     WHERE status = 'PENDENTE' AND material_id IN (${placeholders})
       AND created_at >= datetime('now', '-' || ? || ' days')`,
    [...materialIds, horizonte]);

  return (compraPendente && compraPendente.n > 0) ? 'AGUARDANDO_COMPRA' : 'AGUARDANDO_ESTOQUE';
}

module.exports = {
  TRANSICOES,
  transicaoInvalida, // Etapa 379 (RN-379.09)
  STATUS_PARCIALMENTE_RESERVADA,
  STATUS_TOTALMENTE_RESERVADA,
  PODE_SEPARAR,
  PODE_ENTREGAR,
  STATUS_COM_CAIXA, // Etapa 95 (B473)
  CANCELAVEIS_OUTROS_MODULOS,
  validarTransicao,
  calcularStatusPosAprovacao,
  alcadaDeValorAindaVale, // Etapa 94
  STATUS_PRE_SEPARACAO, // Etapa 94 (T2)
  separacaoAReabrir, // Etapa 94 (T2)
  destinoDaSeparacaoVazia, recusaSaidaDaSeparacao, MSG_SAIDA_SEPARACAO, // Etapa 101 (C195)
  STATUS_CANCELAVEIS_SEM_CONDICAO, STATUS_CANCELAVEIS_COM_CONDICAO, // Etapa 101 (RN-06)
  recusaEncerrar, // Etapa 102 (C204)
};
