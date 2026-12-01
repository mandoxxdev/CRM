/**
 * Etapa 296 (D (295) 1, RN-296.04/.06, B1700) — o numero de uma movimentacao como as telas mostram, para o relatorio Historico de
 * movimentacoes e a planilha.
 *
 * COPIA, em outro runtime, da regua do cliente `client/src/components/almoxarifado/quantidadeDoMovimento.js` (Etapa 295, `numero`): o AJUSTE
 * (e o AJUSTE_INVENTARIO) grava em `quantidade` o NOVO TOTAL; com o saldo mudando, o numero e |depois − antes|; com o total parado
 * (transferencia, bloqueio), a quantidade gravada. O servidor nao importa o ESM do cliente; o teste `historicoNumeroDoAjuste.api.test.js`
 * (RN-296.06) le o arquivo do cliente e compara as duas numa tabela de casos — mudar uma sem a outra fica vermelho.
 */
function numeroDoMovimento(m) {
  const delta = Math.round(((Number(m.saldo_posterior) || 0) - (Number(m.saldo_anterior) || 0)) * 1e6) / 1e6;
  // Etapa 296 (Fase 5): o Ajuste que nao muda o total grava o total (ou a prateleira) — nao moveu nada: 0, nao a gravada
  if (delta === 0) return (m.tipo === 'AJUSTE' || m.tipo === 'AJUSTE_INVENTARIO') ? 0 : m.quantidade;
  return Math.abs(delta);
}

module.exports = { numeroDoMovimento };
