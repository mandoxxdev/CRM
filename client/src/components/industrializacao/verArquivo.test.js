import { emLotes, comoTextoSeNaoForImagemOuPdf } from './OrdemIndustrializacao';

test('a aba nova mostra PDF e imagem como sao e o resto como texto puro', () => {
  ['application/pdf', 'image/jpeg', 'image/png'].forEach((type) => {
    const b = new Blob(['x'], { type });
    expect(comoTextoSeNaoForImagemOuPdf(b)).toBe(b);
  });
  ['application/xml', 'text/xml', 'text/html', 'image/svg+xml', ''].forEach((type) => {
    expect(comoTextoSeNaoForImagemOuPdf(new Blob(['x'], { type })).type).toBe('text/plain;charset=utf-8');
  });
});

test('os envios respeitam a quantidade e a soma dos tamanhos, sem perder nem reordenar arquivo', () => {
  const f = (n, size) => ({ name: n, size });
  const nomes = (l) => l.map((x) => x.map((a) => a.name).join(''));
  expect(nomes(emLotes([f('a', 1), f('b', 1), f('c', 1)], 2, 100))).toEqual(['ab', 'c']);
  expect(nomes(emLotes([f('a', 60), f('b', 50), f('c', 40), f('d', 200), f('e', 1)], 10, 100))).toEqual(['a', 'bc', 'd', 'e']);
  expect(emLotes([])).toEqual([]);
});
