/**
 * Etapa 319 (RN-319.05/06, B126) — o painel "Histórico de alterações" do pedido de compra: quem, quando (hora local) e o que mudou.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=HistoricoDoPedido </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import api from '../../services/api';
import HistoricoDoPedido, { fraseDaMudanca, LITERAL_SEM_HISTORICO, LITERAL_ERRO_HISTORICO } from './HistoricoDoPedido';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn(), defaults: { baseURL: '/api' } },
}));

// O que a rota devolve (comprasPedidoHistorico.api.test.js): a mais nova primeiro, `criado_em` em UTC sem fuso.
const LINHAS = [
  {
    id: 12, acao: 'EDICAO', rotulo: 'Pedido alterado', usuario_nome: 'Comprador Dois', criado_em: '2026-12-11 01:30:00',
    mudancas: [
      { campo: 'Fornecedor', de: 'Aços Ltda', para: 'Parafusos SA' },
      { campo: 'Item ALM-0907 — quantidade', de: '2', para: '5' },
      { campo: 'Observações', de: 'Portaria 2', para: null },
      { campo: 'Item ALM-0910', de: null, para: 'incluído — quantidade 1, preço unitário R$ 100,00' },
    ],
  },
  {
    id: 10, acao: 'CRIACAO', rotulo: 'Pedido criado', usuario_nome: 'Compradora', criado_em: '2026-12-10 13:05:00',
    mudancas: [{ campo: 'Número', de: null, para: '000123' }],
  },
];

let container;
let root;
const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  jest.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function montar(pedidoId = 418) {
  await act(async () => { root.render(<HistoricoDoPedido pedidoId={pedidoId} />); await flush(); });
}
const todos = (id) => [...container.querySelectorAll(`[data-testid="${id}"]`)].map((n) => n.textContent);

test('(319a) busca o historico do pedido e mostra quem, quando (hora de Brasilia) e o que mudou, a mais nova primeiro', async () => {
  api.get.mockResolvedValue({ data: LINHAS });
  await montar();
  expect(api.get).toHaveBeenCalledWith('/compras/pedidos/418/historico');
  expect(container.querySelector('summary').textContent).toBe('Histórico de alterações (2)');
  expect(todos('historico-rotulo')).toEqual(['Pedido alterado', 'Pedido criado']);
  expect(todos('historico-quem')).toEqual(['Comprador Dois', 'Compradora']);
  // 01:30 UTC de 11/12 = 22:30 de 10/12 em Brasilia (o globalSetup fixa America/Sao_Paulo): lido como local, sairia 11/12 01:30.
  expect(todos('historico-quando')).toEqual(['10/12/2026, 22:30', '10/12/2026, 10:05']);
  expect(todos('historico-mudanca')).toEqual([
    'Fornecedor: Aços Ltda → Parafusos SA',
    'Item ALM-0907 — quantidade: 2 → 5',
    'Observações: Portaria 2 → (vazio)',
    'Item ALM-0910: incluído — quantidade 1, preço unitário R$ 100,00',
    'Número: 000123',
  ]);
});

test('(319b) sem linhas -> a frase de historico vazio; falha -> a frase de erro, sem derrubar nada', async () => {
  api.get.mockResolvedValue({ data: [] });
  await montar();
  expect(container.querySelector('[data-testid="historico-vazio"]').textContent).toBe(LITERAL_SEM_HISTORICO);
  expect(container.querySelector('summary').textContent).toBe('Histórico de alterações');

  api.get.mockRejectedValue(new Error('rede'));
  await montar(419);
  expect(container.querySelector('[data-testid="historico-erro"]').textContent).toBe(LITERAL_ERRO_HISTORICO);
  expect(container.querySelector('[data-testid="historico-vazio"]')).toBeNull();
});

test('(319c) fraseDaMudanca: de/para, so para (incluido, criado) e para vazio', () => {
  expect(fraseDaMudanca({ campo: 'Status', de: 'Pendente', para: 'Enviado' })).toBe('Status: Pendente → Enviado');
  expect(fraseDaMudanca({ campo: 'Itens', de: null, para: 2 })).toBe('Itens: 2');
  expect(fraseDaMudanca({ campo: 'OS', de: 'OS-1', para: '' })).toBe('OS: OS-1 → (vazio)');
});
