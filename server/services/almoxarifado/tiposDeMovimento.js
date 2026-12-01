/**
 * Etapa 297 (D (296) 1, RN-297.02/.03, B1701) — o NOME de um tipo de movimentacao, para o relatorio Historico de movimentacoes e a planilha.
 *
 * COPIA, so dos nomes, da lista unica do cliente `client/src/components/almoxarifado/tiposDeMovimento.js` (Etapa 296: `TIPOS_DO_LIVRO` e
 * `ROTULOS_SO_DE_EXIBICAO`), em outro runtime: o servidor nao importa o ESM do cliente. As cores ficam so no cliente. O teste
 * `historicoNomeDoTipo.api.test.js` (RN-297.03) le o arquivo do cliente e compara chave a chave — mudar um nome so de um lado fica vermelho
 * (o molde da regua do numero, `quantidadeDoMovimento.js`, B1700 (5)). Tipo que a lista nao conhece: o codigo como gravado.
 */
const NOMES_DOS_TIPOS = Object.freeze({
  // os 11 do livro (o filtro Tipo da tela Movimentacoes)
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  TRANSFERENCIA: 'Transferência',
  AJUSTE: 'Ajuste',
  PERDA: 'Perda',
  DEVOLUCAO: 'Devolução',
  SUCATA: 'Sucata',
  ENTRADA_RETALHO: 'Entrada (retalho)',
  AJUSTE_INVENTARIO: 'Ajuste (inventário)',
  DEVOLUCAO_FORNECEDOR: 'Devolução ao fornecedor',
  ESTORNO: 'Estorno',
  // os so de exibicao (o motor grava, o filtro nao tem)
  ENTRADA_COMPRA: 'Entrada por compra',
  ENTRADA_MANUAL: 'Entrada manual',
  ENTRADA_DEVOLUCAO: 'Entrada por devolução',
  AJUSTE_POSITIVO: 'Ajuste positivo',
  RETORNO_TRANSFORMACAO: 'Retorno de transformação',
  SAIDA_PRODUCAO: 'Saída para produção',
  SAIDA_MONTAGEM: 'Saída para montagem',
  SAIDA_ASSISTENCIA: 'Saída para assistência',
  AJUSTE_NEGATIVO: 'Ajuste negativo',
  DEVOLUCAO_CLIENTE: 'Devolução ao cliente',
  PERDA_TERCEIRO: 'Perda em terceiro',
  CONSUMO_TERCEIRO: 'Consumo em terceiro',
  RESERVA: 'Reserva',
  LIBERACAO_RESERVA: 'Liberação de reserva',
  BLOQUEIO: 'Bloqueio',
  DESBLOQUEIO: 'Desbloqueio',
  QUARENTENA: 'Quarentena',
  LIBERACAO_INSPECAO: 'Liberação da inspeção',
  REPROVACAO_INSPECAO: 'Reprovação na inspeção',
  DECISAO_INSPECAO: 'Decisão de inspeção',
  REMESSA_TERCEIRO: 'Remessa a terceiro',
  RETORNO_TERCEIRO: 'Retorno de terceiro',
  RETRABALHO: 'Retrabalho',
});

// Etapa 297 (Fase 2, B1701): o filtro "Tipo de movimento" do relatorio recebe o que a pessoa leu na coluna Tipo (o nome) ou o codigo. Sem
// acento e sem caixa: "saida", "Saída", "entrada por compra". Nao e um nome da lista: o texto aparado em maiusculas (o codigo, como antes).
const semAcento = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const CODIGO_PELO_NOME = new Map(Object.entries(NOMES_DOS_TIPOS).map(([codigo, nome]) => [semAcento(nome), codigo]));
function codigoDoTipo(texto) {
  if (typeof texto !== 'string') return '';
  return CODIGO_PELO_NOME.get(semAcento(texto)) || texto.trim().toUpperCase();
}

// hasOwnProperty: 'constructor' nao pode cair no prototipo e devolver uma funcao
function nomeDoTipo(tipo) {
  return Object.prototype.hasOwnProperty.call(NOMES_DOS_TIPOS, tipo) ? NOMES_DOS_TIPOS[tipo] : tipo;
}

module.exports = { NOMES_DOS_TIPOS, nomeDoTipo, codigoDoTipo };
