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

// 30/11/2026: a lista mostrava "R$ 26,724.05" — o texto formatado da biblioteca e o americano. Agora o numero e o formato da celula.
import { textoDaCelula, semColunas } from './planilhaPrecos';

test('celula numerica no formato brasileiro: moeda, milhar, porcentagem, inteiro sem formato', () => {
  const n = (v, z) => textoDaCelula({ t: 'n', v, z, w: 'x' });
  const limpo = (t) => t.replace(/\u00a0/g, ' ');
  expect(limpo(n(26724.05, '"R$" #,##0.00'))).toBe('R$ 26.724,05');
  expect(limpo(n(26724.05, '[$R$-416] #,##0.00'))).toBe('R$ 26.724,05');
  expect(n(506153.84, '#,##0.00')).toBe('506.153,84');
  expect(n(0.155, '0.0%')).toBe('15,5%');
  expect(n(10, 'General')).toBe('10');
  expect(n(3, undefined)).toBe('3');
  expect(n(1234.5, 'General')).toBe('1.234,5');
  expect(textoDaCelula({ t: 's', v: 'MHY-30', w: 'MHY-30' })).toBe('MHY-30');
  expect(textoDaCelula({ t: 'n', v: 46356, z: 'dd/mm/yyyy', w: '30/11/2026' })).toBe('30/11/2026');
  expect(textoDaCelula(undefined)).toBe('');
});

test('o arquivo de verdade com valores em reais: sai no formato brasileiro', () => {
  const ws = XLSX.utils.aoa_to_sheet([['ITEM', 'PRECO DE VENDA'], [1, 80172.15]]);
  ws.B2.z = '"R$" #,##0.00';
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'MHY');
  const lido = XLSX.read(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  const [aba] = abasDaPlanilha(XLSX, lido);
  expect(aba.linhas[0].map((v) => v.replace(/\u00a0/g, ' '))).toEqual(['1', 'R$ 80.172,15']);
});

test('semColunas: tira as colunas desmarcadas de colunas e de cada linha', () => {
  const aba = { nome: 'A', colunas: ['C', 'X', 'P'], linhas: [['1', 'x', '10'], ['2', 'y', '20']] };
  expect(semColunas(aba, ['X'])).toEqual({ nome: 'A', colunas: ['C', 'P'], linhas: [['1', '10'], ['2', '20']] });
  expect(semColunas(aba, [])).toBe(aba);
});
