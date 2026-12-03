import { reais, qtd, unitario, data, cnpj, paraApi, paraCampo } from './formato';

// RN-291.02: a API manda texto decimal; a tela só formata, sem passar por float.
describe('formato da Industrialização', () => {
  test('reais: milhar, centavos e negativo', () => {
    expect(reais('5817.80')).toBe('R$ 5.817,80');
    expect(reais('-50.00')).toBe('−R$ 50,00');
    expect(reais('29232.2')).toBe('R$ 29.232,20');
    expect(reais('12345678901234.99')).toBe('R$ 12.345.678.901.234,99'); // além da precisão segura de float em centavos
    expect(reais(null)).toBe('—');
  });
  test('qtd: sem zeros à direita', () => {
    expect(qtd('260.0000')).toBe('260');
    expect(qtd('2.5000')).toBe('2,5');
    expect(qtd('-260.0000')).toBe('−260');
    expect(qtd('1250.0000')).toBe('1.250');
  });
  test('unitário: mantém as casas que vieram, mínimo 2', () => {
    expect(unitario('8.7650000000')).toBe('8,765');
    expect(unitario('12.5')).toBe('12,50');
    expect(unitario('1000')).toBe('1.000,00');
  });
  test('data e CNPJ', () => {
    expect(data('2026-11-25')).toBe('25/11/2026');
    expect(cnpj('12345678000195')).toBe('12.345.678/0001-95');
  });
  test('paraApi / paraCampo: ida e volta pt-BR', () => {
    expect(paraApi('1.234,56')).toBe('1234.56');
    expect(paraApi('R$ 15.000,00')).toBe('15000.00');
    expect(paraApi('1234.56')).toBe('1234.56');
    expect(paraApi('')).toBe('');
    expect(paraCampo('1234.56')).toBe('1234,56');
  });
});
