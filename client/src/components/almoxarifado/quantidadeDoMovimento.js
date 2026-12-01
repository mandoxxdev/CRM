/**
 * Etapa 295 (RN-295.05, B1699) — a quantidade de uma movimentação como as telas mostram: o sinal pelo que o estoque fez (saldo depois − saldo
 * antes, Etapa 66) e o número pelo que de fato entrou ou saiu.
 *
 * O AJUSTE (e o AJUSTE_INVENTARIO) grava em `quantidade` o NOVO TOTAL, não a diferença: o Ajuste de 10 para 7 tem quantidade 7. As telas
 * escreviam o sinal na frente da quantidade gravada ("−7" num ajuste que tirou 3); o painel inicial ainda escrevia "+" em tudo que não era
 * Saída ("+7" verde). Agora: com o saldo mudando, o número é |depois − antes| (na Saída e na Entrada é a própria quantidade); com o total
 * parado (transferência, bloqueio, desbloqueio), a quantidade gravada, sem sinal. Usado pelo painel, pela tela Movimentações e pelo extrato.
 *
 * Devolve { delta, sinal: '+' | '−' | '', numero, cor }.
 */
export function quantidadeDoMovimento(m) {
  const delta = Math.round(((Number(m.saldo_posterior) || 0) - (Number(m.saldo_anterior) || 0)) * 1e6) / 1e6;
  // Etapa 296 (Fase 5, B1700): o Ajuste que nao muda o total grava o total (ou a prateleira) — nao moveu nada: 0, nao a gravada. Parado nos
  // outros tipos (transferencia, bloqueio, reserva), a quantidade movida. A mesma conta no servidor (relatorio): server/services/almoxarifado/quantidadeDoMovimento.js.
  // Etapa 300 (D (298) 2, RN-300.01, B1704): o ESTORNO desse Ajuste copia o total e tambem fica parado — conta pelo tipo do original
  // (`tipo_original`, que o painel, a tela Movimentacoes e o Extrato recebem do servidor); sem ele, a gravada, como antes.
  if (delta === 0) {
    const tipo = m.tipo === 'ESTORNO' ? m.tipo_original : m.tipo;
    const numero = (tipo === 'AJUSTE' || tipo === 'AJUSTE_INVENTARIO') ? 0 : m.quantidade;
    return { delta: 0, sinal: '', numero, cor: 'var(--gmp-text-light)' };
  }
  return {
    delta,
    sinal: delta > 0 ? '+' : '−',
    numero: Math.abs(delta),
    cor: delta > 0 ? 'var(--gmp-success)' : 'var(--gmp-error)',
  };
}

/**
 * Etapa 296 (D (295) 2, RN-296.03, B1700) — o número em pt-BR: fração com vírgula, milhar com ponto ("1,5", "1.500"), o mesmo
 * `toLocaleString` do "Saiu de". Usado pelo cartão do painel inicial e, desde a Etapa 297 (RN-297.04), pela quantidade e pelos saldos das
 * linhas da tela Movimentações e do Extrato. Sem número (nulo, vazio, texto), devolve como veio.
 * (Só `export function` neste arquivo, sem import: o teste de paridade do servidor o avalia sem os `export`.)
 */
export function numeroPtBr(n) {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  // Etapa 297 (Fase 5): o resto de conta com fracao (-1e-7) e o -0 saiam "-0" — arredondado a 6 casas, o zero sem sinal
  const r = Math.round(v * 1e6) / 1e6;
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { maximumFractionDigits: 6 });
}

/**
 * Etapa 298 (RN-298.04, B1702) — o numero com um numero fixo de casas, em pt-BR ("0,50", "6,50", "1.234,57"): os indicadores do painel inicial
 * (giro, tempo medio de atendimento e de recebimento), que escreviam `toFixed(2)` com ponto. Sem numero, como `numeroPtBr`.
 */
export function numeroPtBrFixo(n, casas) {
  if (n === null || n === undefined || n === '') return '';
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const r = Number(v.toFixed(casas));
  return (r === 0 ? 0 : r).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export default quantidadeDoMovimento;
