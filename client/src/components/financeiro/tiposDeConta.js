/** As palavras de cada lista de contas do Financeiro — a tela, o formulario e a janela da baixa leem daqui. A chave e o trecho da rota. */
export const TIPOS_DE_CONTA = {
  'contas-pagar': {
    rota: 'contas-pagar', nome: 'Conta a Pagar', pessoa: 'fornecedor', rotuloPessoa: 'Fornecedor', quitado: 'pago', feita: 'paga',
    acao: 'Pagar', dataBaixa: 'data_pagamento', rotuloData: 'Data do pagamento', data: 'data do pagamento',
  },
  'contas-receber': {
    rota: 'contas-receber', nome: 'Conta a Receber', pessoa: 'cliente', rotuloPessoa: 'Cliente', quitado: 'recebido', feita: 'recebida',
    acao: 'Receber', dataBaixa: 'data_recebimento', rotuloData: 'Data do recebimento', data: 'data do recebimento',
  },
};

export const FALHA_CONTA = 'Não foi possível concluir. Tente novamente.';

/** A frase da recusa do servidor; sem ela (sem rede, por exemplo), `padrao`. */
export const fraseDoErro = (e, padrao = FALHA_CONTA) => (e && e.response && e.response.data && e.response.data.error) || padrao;

export const formatarReais = (valor) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
