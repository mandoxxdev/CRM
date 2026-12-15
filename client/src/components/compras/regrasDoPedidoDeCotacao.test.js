/**
 * Etapa 367 (RN-367.05, 07 e 08) — as regras puras do pedido de cotacao na tela.
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/components/compras/regrasDoPedidoDeCotacao.test.js
 */
import {
  prazoVencido, pedidoDaBusca, idsParaComparar, rotuloDoPedidoDeCotacao, urlDaAbaDoPedido,
  LITERAL_POUCAS_PARA_COMPARAR, avisoMaisDeSeis,
} from './regrasDoPedidoDeCotacao';

test('RN-367.05 vencido so com prazo ANTES de hoje; o dia do prazo e sem prazo nao vencem', () => {
  expect(prazoVencido('2026-12-13', '2026-12-14')).toBe(true);
  expect(prazoVencido('2026-12-14', '2026-12-14')).toBe(false);
  expect(prazoVencido('2026-12-15', '2026-12-14')).toBe(false);
  expect(prazoVencido(null, '2026-12-14')).toBe(false);
  expect(prazoVencido('2026-12-13 00:00:00', '2026-12-14')).toBe(true);
  expect(rotuloDoPedidoDeCotacao({ nome: 'A', prazo: '2026-12-13' }, '2026-12-14')).toBe('A — prazo vencido');
  expect(rotuloDoPedidoDeCotacao({ nome: 'B', prazo: '2026-12-14' }, '2026-12-14')).toBe('B');
});

test('RN-367.07 o filtro da URL: inteiro positivo ou null', () => {
  expect(pedidoDaBusca('?pedido_cotacao=12')).toBe(12);
  expect(pedidoDaBusca('?pedido_cotacao=abc')).toBeNull();
  expect(pedidoDaBusca('?pedido_cotacao=0')).toBeNull();
  expect(pedidoDaBusca('?pedido_cotacao=-3')).toBeNull();
  expect(pedidoDaBusca('')).toBeNull();
  expect(urlDaAbaDoPedido(12)).toBe('/compras/cotacoes?pedido_cotacao=12');
  expect(urlDaAbaDoPedido(null)).toBe('/compras/cotacoes');
});

test('RN-367.08 ids da comparacao: <2 erro; 2..6 todos; >6 os 6 primeiros e o aviso', () => {
  const lista = (n) => Array.from({ length: n }, (_, i) => ({ id: 100 + i }));
  expect(idsParaComparar(lista(1))).toEqual({ ids: [], erro: LITERAL_POUCAS_PARA_COMPARAR, aviso: null });
  expect(idsParaComparar(lista(2))).toEqual({ ids: [100, 101], erro: null, aviso: null });
  expect(idsParaComparar(lista(6)).ids).toHaveLength(6);
  expect(idsParaComparar(lista(6)).aviso).toBeNull();
  expect(idsParaComparar(lista(7))).toEqual({ ids: [100, 101, 102, 103, 104, 105], erro: null, aviso: avisoMaisDeSeis(7) });
  expect(avisoMaisDeSeis(7)).toBe('O pedido tem 7 cotações; a comparação abriu as 6 mais recentes. Para escolher outras, marque-as na lista e use "Comparar cotações".');
});
