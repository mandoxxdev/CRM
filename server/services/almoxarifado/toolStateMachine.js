/**
 * Maquina de estados da ferramenta (Etapa 9b). Padrao thirdPartyStateMachine.
 * Ferramenta e PATRIMONIO, nao estoque: nada aqui toca o motor de movimentacoes.
 * A transicao real acontece SEMPRE por UPDATE com claim no WHERE (toolService);
 * este modulo e a fonte unica de quais transicoes existem — quem valida fora dele
 * esta criando segunda fonte.
 */
const STATUS = {
  DISPONIVEL: 'DISPONIVEL',
  EMPRESTADA: 'EMPRESTADA',
  BLOQUEADA: 'BLOQUEADA',
  EM_MANUTENCAO: 'EM_MANUTENCAO',
  AVARIADA: 'AVARIADA',
  PERDIDA: 'PERDIDA',
  // Etapa 177 (B1144): descartada depois da manutencao. Estado final, visivel no historico — ativo = 0 sumiria da tela.
  BAIXADA: 'BAIXADA',
};

const TRANSICOES = {
  [STATUS.DISPONIVEL]: [STATUS.EMPRESTADA, STATUS.BLOQUEADA, STATUS.EM_MANUTENCAO, STATUS.AVARIADA, STATUS.PERDIDA],
  [STATUS.EMPRESTADA]: [STATUS.DISPONIVEL, STATUS.AVARIADA, STATUS.PERDIDA], // devolucao e RN-05
  [STATUS.BLOQUEADA]: [STATUS.DISPONIVEL],
  [STATUS.EM_MANUTENCAO]: [STATUS.DISPONIVEL, STATUS.BAIXADA], // Etapa 177: o destino da conclusao
  [STATUS.AVARIADA]: [STATUS.EM_MANUTENCAO, STATUS.PERDIDA],
  [STATUS.PERDIDA]: [STATUS.DISPONIVEL], // RN-10 reencontrada, com justificativa
  [STATUS.BAIXADA]: [STATUS.DISPONIVEL], // Etapa 177 (B1142): reverter a baixa, com justificativa
};

// Etapa 286 (B1676, responde a B1146): status em que o instrumento NAO mede na inspecao, com o rotulo da recusa
// ("Ferramenta <rotulo> nao pode ser usada em medicao (<nome>)"). DISPONIVEL e EMPRESTADA medem (B1677). Lista dos que NAO
// medem (e nao dos que medem) para casar com a tela, que recebe fixture sem status. A tela tem a sua copia
// (InspecoesAlmoxarifado.js, STATUS_QUE_NAO_MEDE) — mudar aqui e la juntos.
const STATUS_QUE_NAO_MEDE = {
  [STATUS.BAIXADA]: 'baixada',
  [STATUS.PERDIDA]: 'perdida',
  [STATUS.AVARIADA]: 'avariada',
  [STATUS.EM_MANUTENCAO]: 'em manutenção',
  [STATUS.BLOQUEADA]: 'bloqueada',
};

function podeTransicionar(de, para) {
  return (TRANSICOES[de] || []).includes(para);
}

module.exports = { STATUS, TRANSICOES, STATUS_QUE_NAO_MEDE, podeTransicionar };
