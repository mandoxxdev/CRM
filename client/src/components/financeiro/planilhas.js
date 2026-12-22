import { exportMultipleSheets, exportToExcel } from '../../utils/exportExcel';
import { formatDateBR } from '../../utils/formatDate';

/**
 * Financeiro 2 (RN-F2.12/13) — as planilhas do relatorio de contas, do painel e do fluxo de caixa. Os valores saem como NUMERO, para a
 * planilha poder somar (as das listas de contas e de bancos, mais antigas, levam "R$ 1.500,00" em texto).
 */
const dia = (v) => (v ? formatDateBR(v) : '');
const CLASSES = { vencida: 'Vencida', a_vencer: 'A vencer', cancelada: 'Cancelada' };

export const exportarRelatorioDeContas = (relatorio, t) => {
  const feita = `${t.feita[0].toUpperCase()}${t.feita.slice(1)}`;
  const resumo = relatorio.grupos.map((g) => ({ Grupo: g.nome, Contas: g.quantidade, Total: g.total }));
  resumo.push({ Grupo: 'TOTAL', Contas: relatorio.totais.quantidade, Total: relatorio.totais.total });
  if (relatorio.totais.falta !== undefined) {
    resumo.push({ Grupo: 'Falta', Contas: '', Total: relatorio.totais.falta });
    resumo.push({ Grupo: t.total, Contas: '', Total: relatorio.totais.valor_pago });
  }
  const contas = relatorio.grupos.flatMap((g) => g.contas.map((c) => ({
    Grupo: g.nome,
    'Descrição': c.descricao,
    [t.rotuloPessoa]: c.pessoa || '',
    Vencimento: dia(c.data_vencimento),
    Categoria: c.categoria || '',
    'Situação': c.classe === 'baixada' ? feita : CLASSES[c.classe],
    [t.rotuloData]: dia(c.data_baixa),
    Valor: Number(c.valor) || 0,
    // Etapa 378: o que ja abateu, os acrescimos e descontos, o que saiu ou entrou de fato, e o que falta
    // (sem os campos novos, servidor antigo: a baixada pagou o valor todo, a em aberto deve o valor todo)
    [t.quitado === 'pago' ? 'Pago' : 'Recebido']: c.pago != null ? Number(c.pago) || 0 : (c.classe === 'baixada' ? Number(c.valor) || 0 : 0),
    'Juros/multa': Number(c.juros) || 0,
    Desconto: Number(c.desconto) || 0,
    [t.total]: c.valor_pago != null ? Number(c.valor_pago) || 0 : (c.classe === 'baixada' ? Number(c.valor) || 0 : 0),
    Falta: c.falta != null ? Number(c.falta) || 0 : (['vencida', 'a_vencer'].includes(c.classe) ? Number(c.valor) || 0 : 0),
  })));
  exportMultipleSheets([{ name: 'Resumo', data: resumo }, { name: 'Contas', data: contas }], `relatorio_${t.rota.replace('-', '_')}_${relatorio.hoje}`);
};

/** Etapa 380: o relatorio pelo dia do pagamento (ou do recebimento), como esta na tela: o resumo por grupo e uma linha por pagamento. */
export const exportarRelatorioDePagamentos = (relatorio, t) => {
  const resumo = relatorio.grupos.map((g) => ({ Grupo: g.nome, [`${t.lancamento[0].toUpperCase()}${t.lancamento.slice(1)}s`]: g.quantidade, Total: g.total }));
  resumo.push({ Grupo: 'TOTAL', [`${t.lancamento[0].toUpperCase()}${t.lancamento.slice(1)}s`]: relatorio.totais.quantidade, Total: relatorio.totais.valor_pago });
  const linhas = relatorio.grupos.flatMap((g) => g.pagamentos.map((p) => ({
    Grupo: g.nome,
    [t.rotuloData]: dia(p.dia),
    'Descrição': p.descricao,
    [t.rotuloPessoa]: p.pessoa || '',
    Categoria: p.categoria || '',
    Principal: Number(p.principal) || 0,
    'Juros/multa': Number(p.juros) || 0,
    Desconto: Number(p.desconto) || 0,
    [t.total]: Number(p.valor_pago) || 0,
  })));
  const nome = t.quitado === 'pago' ? 'pagamentos' : 'recebimentos';
  exportMultipleSheets([{ name: 'Resumo', data: resumo }, { name: nome[0].toUpperCase() + nome.slice(1), data: linhas }],
    `relatorio_${nome}_${relatorio.de}_a_${relatorio.ate}`);
};

export const exportarFluxoDeCaixa = (lancamentos) => {
  exportToExcel(lancamentos.map((l) => {
    const valor = Math.abs(Number(l.valor) || 0);
    return {
      Data: dia(l.data),
      'Descrição': l.descricao,
      Categoria: l.categoria || '',
      Entrada: l.tipo === 'entrada' ? valor : '',
      'Saída': l.tipo === 'entrada' ? '' : valor,
      'Observações': l.observacoes || '',
    };
  }), 'fluxo_caixa', 'fluxo_caixa');
};

/** O painel do mes escolhido, como esta na tela. */
export const exportarPainel = (d, nomeDoMes) => {
  const linha = (Indicador, Valor) => ({ Indicador, Valor: Number(Valor) || 0 });
  exportMultipleSheets([
    {
      name: 'Resumo',
      data: [
        linha(`Receita de ${nomeDoMes} de ${d.ano}`, d.receitaMensal),
        linha(`Despesas de ${nomeDoMes} de ${d.ano}`, d.despesasMensal),
        linha('Lucro líquido do mês', d.lucroLiquido),
        linha('Contas a receber em aberto (hoje)', d.contasReceber?.total),
        linha('Contas a pagar em aberto (hoje)', d.contasPagar?.total),
        linha('Saldo bancário (hoje)', d.saldoBancario),
      ],
    },
    { name: `Meses de ${d.ano}`, data: (d.chartReceitasDespesas || []).map((m) => ({ 'Mês': m.nome, Receita: m.receita, Despesa: m.despesa })) },
    { name: 'Despesas por categoria', data: (d.chartCategorias || []).map((c) => ({ Categoria: c.nome, Valor: c.valor })) },
  ], `painel_financeiro_${d.ano}-${String(d.mes).padStart(2, '0')}`);
};
