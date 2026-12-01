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
  if (delta === 0) return { delta: 0, sinal: '', numero: m.quantidade, cor: 'var(--gmp-text-light)' };
  return {
    delta,
    sinal: delta > 0 ? '+' : '−',
    numero: Math.abs(delta),
    cor: delta > 0 ? 'var(--gmp-success)' : 'var(--gmp-error)',
  };
}

export default quantidadeDoMovimento;
