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
  const contas = relatorio.grupos.flatMap((g) => g.contas.map((c) => ({
    Grupo: g.nome,
    'Descrição': c.descricao,
    [t.rotuloPessoa]: c.pessoa || '',
    Vencimento: dia(c.data_vencimento),
    Categoria: c.categoria || '',
    'Situação': c.classe === 'baixada' ? feita : CLASSES[c.classe],
    [t.rotuloData]: dia(c.data_baixa),
    Valor: Number(c.valor) || 0,
  })));
  exportMultipleSheets([{ name: 'Resumo', data: resumo }, { name: 'Contas', data: contas }], `relatorio_${t.rota.replace('-', '_')}_${relatorio.hoje}`);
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
