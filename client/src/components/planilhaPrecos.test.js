import * as XLSX from 'xlsx';
import { linhaDoCabecalho, abaDaMatriz, abasDaPlanilha, colunasNumericas } from './planilhaPrecos';

test('cabecalho na linha 1', () => {
  expect(linhaDoCabecalho([['COD', 'DESC', 'PRECO'], ['1', 'a', '10']])).toBe(0);
});

test('titulo e linha em branco em cima: o cabecalho e a primeira linha cheia', () => {
  const m = [['TABELA DE PRECOS 2026'], [], ['Vigencia: dez/2026', ''], ['CODIGO', 'DESCRICAO', 'UN', 'PRECO'], ['M1', 'MOINHO', 'UN', '120.000,00']];
  expect(linhaDoCabecalho(m)).toBe(3);
  expect(abaDaMatriz(m)).toEqual({ colunas: ['CODIGO', 'DESCRICAO', 'UN', 'PRECO'], linhas: [['M1', 'MOINHO', 'UN', '120.000,00']] });
});

test('coluna sem titulo ganha nome, titulo repetido ganha (2), coluna e linha vazias saem', () => {
  const m = [['COD', '', 'PRECO', 'PRECO', ''], ['1', 'x', '10', '12', ''], ['', '', '', '', ''], ['2', 'y', '20', '24', '']];
  expect(abaDaMatriz(m)).toEqual({
    colunas: ['COD', 'Coluna 2', 'PRECO', 'PRECO (2)'],
    linhas: [['1', 'x', '10', '12'], ['2', 'y', '20', '24']],
  });
});

test('aba vazia: sem colunas e sem linhas', () => {
  expect(abaDaMatriz([])).toEqual({ colunas: [], linhas: [] });
  expect(abaDaMatriz([[''], ['']])).toEqual({ colunas: [], linhas: [] });
});

test('o arquivo de verdade (xlsx gerado aqui): todas as abas, cada uma com as suas colunas', () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['CODIGO', 'DESCRICAO', 'PRECO'], ['M1', 'MOINHO', '120000']]), 'Moinhos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Tabela de pecas'], [], ['REF', 'PECA', 'VALOR'], ['P1', 'ROLAMENTO', '85']]), 'Pecas');
  const lido = XLSX.read(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  const abas = abasDaPlanilha(XLSX, lido);
  expect(abas.map((a) => [a.nome, a.colunas, a.linhas.length])).toEqual([
    ['Moinhos', ['CODIGO', 'DESCRICAO', 'PRECO'], 1],
    ['Pecas', ['REF', 'PECA', 'VALOR'], 1],
  ]);
});

test('colunas numericas: preco, quantidade e porcentagem; texto nao', () => {
  const itens = [{ C: 'M1', P: 'R$ 1.250,00', Q: '3', D: '10%' }, { C: 'M2', P: '98.500,00', Q: '12', D: '5,5%' }];
  expect([...colunasNumericas(['C', 'P', 'Q', 'D'], itens)].sort()).toEqual(['D', 'P', 'Q']);
});
