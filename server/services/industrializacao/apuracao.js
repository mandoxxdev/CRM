/**
 * A conta do Controle de Industrialização (Etapa 291, RN-291.10 a .14). Função PURA sobre os dados da ordem — os testes
 * (tests/api/industrializacaoApuracao.api.test.js) foram escritos antes dela.
 *
 * Tudo sai do VALOR TOTAL de cada nota (já com IPI, já líquido de desconto); a soma dos itens serve só para validar a extração.
 * Devolução é gravada negativa: o SUM simples já dá o líquido e a devolução continua visível. Refaturamento não é caso especial.
 * Valores em centavos inteiros e quantidades em ×10 000 (RN-291.02).
 */
function apurar({ ordem, notas = [], pagamentos = [], orcamentos = [], itensNota = [] }) {
  const notaPorId = new Map(notas.map((n) => [n.id, n]));
  const soma = (lista, f) => lista.reduce((s, x) => s + (Number(f(x)) || 0), 0);

  const vendas = notas.filter((n) => n.tipo === 'venda');
  const devolucoesNotas = notas.filter((n) => n.tipo === 'devolucao');
  const material_bruto = soma(vendas, (n) => n.valor_total_centavos);
  // devolução já é negativa no banco; o Math.abs protege um dado gravado positivo por engano (sinal pelo TIPO, nunca pelo valor)
  const devolucoes = soma(devolucoesNotas, (n) => -Math.abs(n.valor_total_centavos));
  const material_liquido = material_bruto + devolucoes;

  const total_pago = soma(pagamentos, (p) => p.valor_centavos);
  const valor_pedido = ordem && ordem.valor_pedido_centavos != null ? Number(ordem.valor_pedido_centavos) : null;
  const deduz = !ordem || ordem.material_deduz_do_pedido == null ? true : Boolean(Number(ordem.material_deduz_do_pedido));
  const saldo_a_pagar = valor_pedido == null ? null : valor_pedido - total_pago - (deduz ? material_liquido : 0);

  const total_orcado = soma(orcamentos, (o) => o.valor_total_centavos);
  const diferenca = material_liquido - total_orcado;

  // Saldo por item de orçamento (RN-291.14): orçado − faturado vinculado, acumulado entre notas; devolução baixa; remessa não conta.
  const sinalDoItem = (it) => {
    const n = notaPorId.get(it.nota_id);
    // venda soma, devolução baixa; remessa e indefinido (achado 9) ficam fora
    if (!n) return 0;
    return n.tipo === 'venda' ? 1 : n.tipo === 'devolucao' ? -1 : 0;
  };
  const faturadoPorOrcItem = new Map();
  const valorPorOrcItem = new Map();
  itensNota.forEach((it) => {
    if (!it.orcamento_item_id) return;
    const s = sinalDoItem(it);
    faturadoPorOrcItem.set(it.orcamento_item_id, (faturadoPorOrcItem.get(it.orcamento_item_id) || 0) + s * (Number(it.quantidade_milesimos) || 0));
    valorPorOrcItem.set(it.orcamento_item_id, (valorPorOrcItem.get(it.orcamento_item_id) || 0) + s * (Number(it.valor_total_centavos) || 0));
  });
  const saldos_orcamento = [];
  const fora_do_orcado = [];
  orcamentos.forEach((o) => (o.itens || []).forEach((oi) => {
    const orcado = Number(oi.quantidade_milesimos) || 0;
    const faturado = faturadoPorOrcItem.get(oi.id) || 0;
    const saldo = orcado - faturado;
    saldos_orcamento.push({
      orcamento_id: o.id, orcamento_item_id: oi.id, descricao: oi.descricao,
      orcado_milesimos: orcado, faturado_milesimos: faturado, saldo_milesimos: saldo,
      orcado_centavos: Number(oi.valor_total_centavos) || 0, faturado_centavos: valorPorOrcItem.get(oi.id) || 0,
    });
    if (saldo < 0) {
      fora_do_orcado.push({
        motivo: 'acima_do_orcado', orcamento_id: o.id, orcamento_item_id: oi.id, descricao: oi.descricao,
        orcado_milesimos: orcado, faturado_milesimos: faturado, excedente_milesimos: -saldo,
      });
    }
  }));
  // Item faturado sem orçamento (RN-291.16): marca e segue — não bloqueia a conta.
  // Item de devolução sai com sinal negativo: é o que voltou, não uma segunda compra (sem isso o parafuso comprado e devolvido
  // aparecia duas vezes como "sem orçamento", os dois positivos, achado da conferência na tela).
  itensNota.forEach((it) => {
    const s = sinalDoItem(it);
    if (it.orcamento_item_id || s === 0) return;
    fora_do_orcado.push({
      motivo: it.vinculo_status === 'sugerido' ? 'vinculo_a_confirmar' : 'sem_orcamento', nota_id: it.nota_id, nota_item_id: it.id, descricao: it.descricao,
      devolucao: s < 0,
      quantidade_milesimos: s * Math.abs(Number(it.quantidade_milesimos) || 0), valor_total_centavos: s * Math.abs(Number(it.valor_total_centavos) || 0),
    });
  });

  const pendencias = [];
  if (valor_pedido == null) pendencias.push('valor_pedido');

  // Avisos em linguagem de usuário (Fase 2, achados 2, 9 e 12) — a tela e o relatório mostram como estão.
  const avisos = [];
  if (valor_pedido == null) avisos.push('Informe o valor do pedido para calcular o saldo a pagar.');
  const naoRevisadas = notas.filter((n) => n.tipo !== 'indefinido' && n.status !== 'revisado' && n.status !== 'extraido').length;
  if (naoRevisadas > 0) avisos.push(`A conta inclui ${naoRevisadas} ${naoRevisadas === 1 ? 'nota não revisada' : 'notas não revisadas'}.`);
  const indefinidas = notas.filter((n) => n.tipo === 'indefinido').length;
  if (indefinidas > 0) {
    avisos.push(`${indefinidas} ${indefinidas === 1 ? 'nota está' : 'notas estão'} fora da conta até alguém escolher o tipo (venda, devolução ou remessa).`);
    pendencias.push('tipo_indefinido');
  }

  return {
    valor_pedido, deduz, material_bruto, devolucoes, material_liquido, total_pago, saldo_a_pagar, total_orcado, diferenca,
    quantidade_notas: notas.length, nao_revisadas: naoRevisadas, saldos_orcamento, fora_do_orcado, pendencias, avisos,
  };
}

module.exports = { apurar };
