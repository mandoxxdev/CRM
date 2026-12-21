/**
 * Financeiro 2 — os campos e as palavras do formulario de lancamento do fluxo de caixa e do de conta bancaria (CaixaForm.js). A chave e o
 * trecho da rota. `falta` = campo obrigatorio e a frase de quando vem vazio (a mesma de server/services/financeiro/caixa.js).
 */
export const TIPOS_DE_CAIXA = {
  'fluxo-caixa': {
    rota: 'fluxo-caixa', novo: 'Novo Lançamento', editar: 'Editar Lançamento', secao: 'Dados do lançamento',
    criado: 'Lançamento criado.', alterado: 'Lançamento alterado.', falhaAoAbrir: 'Não foi possível abrir o lançamento.',
    campos: [
      { nome: 'data', rotulo: 'Data', tipo: 'data', falta: 'Informe a data do lançamento.' },
      { nome: 'descricao', rotulo: 'Descrição', max: 255, falta: 'Informe a descrição do lançamento.', largo: true },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'escolha', opcoes: [['entrada', 'Entrada'], ['saida', 'Saída']], falta: 'Escolha o tipo: entrada ou saída.' },
      { nome: 'valor', rotulo: 'Valor (R$)', tipo: 'valor', falta: 'Informe um valor maior que zero.' },
      { nome: 'categoria', rotulo: 'Categoria', max: 100, sugestoes: 'categorias' },
      { nome: 'observacoes', rotulo: 'Observações', max: 2000, tipo: 'longo', largo: true },
    ],
  },
  bancos: {
    rota: 'bancos', novo: 'Nova Conta Bancária', editar: 'Editar Conta Bancária', secao: 'Dados da conta bancária',
    criado: 'Conta bancária criada.', alterado: 'Conta bancária alterada.', falhaAoAbrir: 'Não foi possível abrir a conta bancária.',
    campos: [
      { nome: 'nome', rotulo: 'Nome', max: 255, falta: 'Informe o nome da conta bancária.', largo: true },
      { nome: 'banco', rotulo: 'Banco', max: 100 },
      { nome: 'agencia', rotulo: 'Agência', max: 30 },
      { nome: 'conta', rotulo: 'Número da conta', max: 30 },
      { nome: 'tipo', rotulo: 'Tipo', max: 50, opcoesFixas: ['CONTA CORRENTE', 'POUPANÇA', 'APLICAÇÃO', 'CAIXA'] },
      { nome: 'saldo', rotulo: 'Saldo (R$)', tipo: 'saldo', falta: 'Informe o saldo (0,00 se a conta estiver zerada).', ajuda: 'Saldo negativo: digite com o sinal de menos, como -1.500,00.' },
    ],
  },
};
