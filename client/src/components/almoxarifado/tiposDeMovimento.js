/**
 * Etapa 296 (D (295) 2, RN-296.01, B1700) — o nome e a cor de um tipo de movimentação, uma lista só para o painel inicial e a tela Movimentações.
 *
 * `TIPOS_DO_LIVRO` é a lista que morava em MovimentacoesAlmoxarifado.js (`TIPOS`, com os comentários de cada entrada lá): a do filtro **Tipo**
 * da tela Movimentações, na mesma ordem, com as mesmas classes de selo. O painel inicial tinha a sua (`tipoLabel`, quatro rótulos) e escrevia o
 * resto cru (TRANSFERENCIA, ESTORNO).
 *
 * `ROTULOS_SO_DE_EXIBICAO`: os tipos que o estoque grava e a lista do filtro não tem (reserva, bloqueio, quarentena, os do recebimento e da
 * remessa a terceiros) — só o nome, com as palavras da auditoria (`server/services/almoxarifado/auditLabels.js`); não entram no filtro.
 * Tipo que nenhuma das duas conhece: o nome como gravado, com a classe neutra (`ajuste`) — como antes.
 */
export const TIPOS_DO_LIVRO = [
  { value: 'ENTRADA', label: 'Entrada', cls: 'entrada' },
  { value: 'SAIDA', label: 'Saída', cls: 'saida' },
  { value: 'TRANSFERENCIA', label: 'Transferência', cls: 'transferencia' },
  { value: 'AJUSTE', label: 'Ajuste', cls: 'ajuste' },
  { value: 'PERDA', label: 'Perda', cls: 'saida' },
  { value: 'DEVOLUCAO', label: 'Devolução', cls: 'devolucao' },
  { value: 'SUCATA', label: 'Sucata', cls: 'saida' },
  { value: 'ENTRADA_RETALHO', label: 'Entrada (retalho)', cls: 'entrada' },
  { value: 'AJUSTE_INVENTARIO', label: 'Ajuste (inventário)', cls: 'ajuste' },
  { value: 'DEVOLUCAO_FORNECEDOR', label: 'Devolução ao fornecedor', cls: 'saida' },
  { value: 'ESTORNO', label: 'Estorno', cls: 'estorno' },
];

export const ROTULOS_SO_DE_EXIBICAO = {
  ENTRADA_COMPRA: { label: 'Entrada por compra', cls: 'entrada' },
  ENTRADA_MANUAL: { label: 'Entrada manual', cls: 'entrada' },
  ENTRADA_DEVOLUCAO: { label: 'Entrada por devolução', cls: 'entrada' },
  AJUSTE_POSITIVO: { label: 'Ajuste positivo', cls: 'entrada' },
  RETORNO_TRANSFORMACAO: { label: 'Retorno de transformação', cls: 'entrada' },
  SAIDA_PRODUCAO: { label: 'Saída para produção', cls: 'saida' },
  SAIDA_MONTAGEM: { label: 'Saída para montagem', cls: 'saida' },
  SAIDA_ASSISTENCIA: { label: 'Saída para assistência', cls: 'saida' },
  AJUSTE_NEGATIVO: { label: 'Ajuste negativo', cls: 'saida' },
  DEVOLUCAO_CLIENTE: { label: 'Devolução ao cliente', cls: 'saida' },
  PERDA_TERCEIRO: { label: 'Perda em terceiro', cls: 'saida' },
  CONSUMO_TERCEIRO: { label: 'Consumo em terceiro', cls: 'saida' },
  RESERVA: { label: 'Reserva', cls: 'ajuste' },
  LIBERACAO_RESERVA: { label: 'Liberação de reserva', cls: 'ajuste' },
  BLOQUEIO: { label: 'Bloqueio', cls: 'ajuste' },
  DESBLOQUEIO: { label: 'Desbloqueio', cls: 'ajuste' },
  QUARENTENA: { label: 'Quarentena', cls: 'ajuste' },
  LIBERACAO_INSPECAO: { label: 'Liberação da inspeção', cls: 'ajuste' },
  REPROVACAO_INSPECAO: { label: 'Reprovação na inspeção', cls: 'ajuste' },
  DECISAO_INSPECAO: { label: 'Decisão de inspeção', cls: 'ajuste' },
  REMESSA_TERCEIRO: { label: 'Remessa a terceiro', cls: 'ajuste' },
  RETORNO_TERCEIRO: { label: 'Retorno de terceiro', cls: 'ajuste' },
  RETRABALHO: { label: 'Retrabalho', cls: 'ajuste' },
};

export function tipoDoMovimento(tipo) {
  const doLivro = TIPOS_DO_LIVRO.find((t) => t.value === tipo);
  if (doLivro) return doLivro;
  const so = Object.prototype.hasOwnProperty.call(ROTULOS_SO_DE_EXIBICAO, tipo) ? ROTULOS_SO_DE_EXIBICAO[tipo] : null;
  if (so) return { value: tipo, ...so };
  return { value: tipo, label: tipo, cls: 'ajuste' };
}

export default tipoDoMovimento;
