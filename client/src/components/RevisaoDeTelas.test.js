/**
 * Revisao de telas (29/12/2026): os textos que a tela mostra no lugar do codigo gravado e o eixo dos graficos do Painel Financeiro.
 */
import { eixoEmMil } from './Financeiro';
import { rotuloDoSelo } from './frotas/frotasEntityConfigs';

describe('selo da lista da Frota', () => {
  test('mostra a palavra como a tela fala, nao o codigo gravado', () => {
    expect(['em_andamento', 'concluida', 'manutencao', 'agendada', 'pendente'].map(rotuloDoSelo))
      .toEqual(['Em andamento', 'Concluída', 'Manutenção', 'Planejada', 'Pendente']);
  });
  test('valor fora da lista: sem sublinhado e com a primeira letra maiuscula; vazio vira traco', () => {
    expect([rotuloDoSelo('aguardando_peca'), rotuloDoSelo(''), rotuloDoSelo(null), rotuloDoSelo('ATIVO')])
      .toEqual(['Aguardando peca', '-', '-', 'Ativo']);
  });
});

describe('eixo dos graficos do Painel Financeiro', () => {
  test('1500 e 2500 nao viram o mesmo "2k"; abaixo de mil mostra o numero', () => {
    expect([0, 750, 1500, 2250, 2500, 3000, -1500].map(eixoEmMil)).toEqual(['0', '750', '1,5k', '2,25k', '2,5k', '3k', '-1,5k']);
  });
});
