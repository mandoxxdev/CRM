/** As palavras de cada lista de contas do Financeiro — a tela, o formulario e a janela da baixa leem daqui. A chave e o trecho da rota. */
export const TIPOS_DE_CONTA = {
  'contas-pagar': {
    rota: 'contas-pagar', nome: 'Conta a Pagar', pessoa: 'fornecedor', rotuloPessoa: 'Fornecedor', quitado: 'pago', feita: 'paga',
    acao: 'Pagar', dataBaixa: 'data_pagamento', rotuloData: 'Data do pagamento', data: 'data do pagamento',
    lancamento: 'pagamento', verbo: 'pagar', total: 'Total pago',
  },
  'contas-receber': {
    rota: 'contas-receber', nome: 'Conta a Receber', pessoa: 'cliente', rotuloPessoa: 'Cliente', quitado: 'recebido', feita: 'recebida',
    acao: 'Receber', dataBaixa: 'data_recebimento', rotuloData: 'Data do recebimento', data: 'data do recebimento',
    lancamento: 'recebimento', verbo: 'receber', total: 'Total recebido',
  },
};

export const FALHA_CONTA = 'Não foi possível concluir. Tente novamente.';

/** A frase da recusa do servidor; sem ela (sem rede, por exemplo), `padrao`. */
export const fraseDoErro = (e, padrao = FALHA_CONTA) => (e && e.response && e.response.data && e.response.data.error) || padrao;

export const formatarReais = (valor) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);

/**
 * Etapa 378 (baixa em parte): o principal ja pago e o que falta. O servidor manda `pago` e `falta`; sem eles (servidor antigo), a conta
 * quitada vale o valor todo e a em aberto deve o valor todo.
 */
export const pagoDa = (conta, t) => (conta.pago != null ? Number(conta.pago) || 0 : (conta.status === t.quitado ? Number(conta.valor) || 0 : 0));
export const faltaDa = (conta, t) => {
  if (conta.falta != null) return Number(conta.falta) || 0;
  return [t.quitado, 'cancelado'].includes(conta.status) ? 0 : Number(conta.valor) || 0;
};
/** Quantos pagamentos a conta tem (a quitada antiga, sem a contagem, vale um). */
export const pagamentosDa = (conta, t) => (conta.pagamentos_qtd != null ? Number(conta.pagamentos_qtd) || 0 : (conta.status === t.quitado ? 1 : 0));
/** "R$ 1.500,00" com espaco comum (o Intl poe o nao separavel): para as frases, iguais as do servidor. */
export const reaisNaFrase = (valor) => formatarReais(valor).replace(/ /g, ' ');
