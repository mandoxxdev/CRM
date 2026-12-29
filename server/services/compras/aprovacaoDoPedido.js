/**
 * Etapa 320 (RN-320.01 a 05, B127) — APROVAR ou REJEITAR o pedido de compra e so de quem aprova.
 *
 * Pedido do Compras (03/12/2026, item 13): "So quem tiver a autorizacao aprova o pedido. Pedido recusado volta para correcao."
 * Ninguem respondeu QUEM aprova; o caminho reversivel (B127) usa a regua que o Compras ja tem para o cadastro de material
 * (`cadastroDeMaterial.pode`, Etapa 193): o ADMINISTRADOR DO MODULO COMPRAS (`admin_modulos` com 'compras', `isModuleAdmin`, que
 * tambem aceita o superadmin) e os administradores do sistema (role admin, `isSystemAdmin`). Trocar a regua e trocar `podeAprovarPedido`.
 *
 * O que a regua barra: MUDAR o status PARA `aprovado` ou `rejeitado` nas tres portas que gravam status (POST, PUT, PATCH /status).
 * O que ela NAO barra (de proposito):
 *  - reescrever o status que ja estava gravado (o formulario de um pedido aprovado manda `aprovado` de volta ao salvar; sem isso
 *    ninguem alem de quem aprova editaria o pedido aprovado — D da Etapa 320 pergunta se editar o aprovado deve pedir nova aprovacao);
 *  - sair de `aprovado`/`rejeitado` para outro status (o rejeitado "volta para correcao": o comprador corrige e volta para Pendente);
 *  - os status depois da aprovacao (enviado, recebido) e as portas automaticas: o recebimento do almoxarifado grava `recebido`
 *    direto; a cotacao (gerar pedido) e a importacao chamam `criarPedido` sem status (nasce `pendente`).
 */
const { isModuleAdmin, isSystemAdmin } = require('../systemPermissions');

const STATUS_DA_APROVACAO = ['aprovado', 'rejeitado'];
const SO_QUEM_APROVA = 'Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou recusar.';
// Etapa 384 (RN-384.01): quem criou o pedido nao o aprova — a mesma regra da solicitacao de compra (RN-379.06); o administrador do sistema
// pode. Rejeitar o proprio continua. O pedido antigo (`criado_por` nulo) segue como antes. A conferencia vai no WHERE do UPDATE (PUT e PATCH);
// no POST quem cria e quem esta logado, entao a recusa e antes de gravar.
const PROPRIO_PEDIDO = 'Você criou este pedido de compra e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras.';

const normalizar = (s) => String(s == null ? '' : s).trim().toLowerCase();

function podeAprovarPedido(user) {
  if (!user) return false;
  return isModuleAdmin(user, 'compras') || isSystemAdmin(user);
}

/** O status gravado vai MUDAR para `aprovado` e quem esta logado precisa ser outra pessoa que nao quem criou? (false = nao confere) */
function conferirQuemCriou(user, statusNovo, statusAtual = null) {
  return normalizar(statusNovo) === 'aprovado' && normalizar(statusAtual) !== 'aprovado' && !isSystemAdmin(user);
}

function erroProprio() {
  const e = new Error(PROPRIO_PEDIDO);
  e.status = 403;
  return e;
}

/** 403 com a literal quando `user` MUDA o status para aprovado/rejeitado sem passar na regua. */
function assertSoQuemAprova(user, statusNovo, statusAtual = null) {
  const novo = normalizar(statusNovo);
  if (!STATUS_DA_APROVACAO.includes(novo)) return;
  if (novo === normalizar(statusAtual)) return;
  if (podeAprovarPedido(user)) return;
  const e = new Error(SO_QUEM_APROVA);
  e.status = 403;
  throw e;
}

module.exports = { STATUS_DA_APROVACAO, SO_QUEM_APROVA, PROPRIO_PEDIDO, podeAprovarPedido, assertSoQuemAprova, conferirQuemCriou, erroProprio };
