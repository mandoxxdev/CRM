/**
 * Etapa 379 (RN-379.09, B1909): o nome da situacao como a tela mostra, para as frases de recusa (4xx). Antes as recusas diziam o codigo
 * guardado no banco ("status atual: EM_MANUTENCAO", "Transição inválida: CANCELADO → APROVADO"); quem le e o usuario, nao o programador.
 *
 * Os rotulos estao no feminino porque as frases falam de requisicao, conferencia, ferramenta, reserva e cotacao. Codigo que nao estiver
 * no mapa vira texto legivel pela regra geral (sem sublinhado, so a primeira letra maiuscula), nunca o codigo cru.
 */
const ROTULOS = Object.freeze({
  RASCUNHO: 'Rascunho', PENDENTE: 'Pendente', APROVADO: 'Aprovada', APROVADA: 'Aprovada', REJEITADO: 'Rejeitada', REJEITADA: 'Rejeitada',
  CANCELADO: 'Cancelada', CANCELADA: 'Cancelada', AGUARDANDO_ESTOQUE: 'Aguardando estoque', AGUARDANDO_COMPRA: 'Aguardando compra',
  PARCIALMENTE_RESERVADA: 'Parcialmente reservada', TOTALMENTE_RESERVADA: 'Totalmente reservada', EM_SEPARACAO: 'Em separação',
  PRONTA_PARA_RETIRADA: 'Pronta para retirada', PARCIALMENTE_ENTREGUE: 'Parcialmente entregue', ENTREGUE: 'Entregue', ENCERRADA: 'Encerrada',
  ABERTO: 'Aberta', ABERTA: 'Aberta', CONCLUIDO: 'Concluída', CONCLUIDA: 'Concluída', ATIVA: 'Ativa', CONSUMIDA: 'Consumida', LIBERADA: 'Liberada',
  EXPIRADA: 'Expirada', TRANSFERIDA: 'Transferida', DISPONIVEL: 'Disponível', EMPRESTADA: 'Emprestada', BLOQUEADA: 'Bloqueada',
  EM_MANUTENCAO: 'Em manutenção', AVARIADA: 'Avariada', PERDIDA: 'Perdida', BAIXADA: 'Baixada', EM_CONFERENCIA: 'Em conferência',
  EM_ANALISE: 'Em análise', RECEBIDO: 'Recebida', PROCESSADO: 'Processada', PARCIALMENTE_ATENDIDA: 'Parcialmente atendida',
  AGUARDANDO_APROVACAO_VALOR: 'Aguardando aprovação de valor', PARCIALMENTE_APROVADO: 'Parcialmente aprovada',
});

// O recebimento (masculino) usa os rotulos da propria tela (RecebimentosAlmoxarifado.js, STATUS_INFO).
const ROTULOS_RECEBIMENTO = Object.freeze({
  RECEBIDO: 'Recebido — Almoxarifado', EM_CONFERENCIA: 'Em Conferência', CONFERIDO_ALMOX: 'Conferido — Almoxarifado', EM_COMPRAS: 'Em Compras',
  ENCAMINHADO_FATURAMENTO: 'Encaminhado — Faturamento', EM_ENTRADA_NF: 'Entrada de NF', PROCESSADO: 'Processado', APROVADO: 'Aprovado',
  REPROVADO: 'Reprovado', PARCIALMENTE_APROVADO: 'Parcial', BLOQUEADO: 'Bloqueado',
});

/** `proprios`: o mapa de quem tem rotulos diferentes (o recebimento); o que nao estiver nele cai no geral. */
function rotuloDoStatus(status, proprios = null) {
  if (status == null || String(status).trim() === '') return 'Desconhecida';
  const codigo = String(status).trim().toUpperCase();
  if (proprios && proprios[codigo]) return proprios[codigo];
  if (ROTULOS[codigo]) return ROTULOS[codigo];
  const texto = codigo.toLowerCase().replace(/_+/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

module.exports = { rotuloDoStatus, ROTULOS, ROTULOS_RECEBIMENTO };
