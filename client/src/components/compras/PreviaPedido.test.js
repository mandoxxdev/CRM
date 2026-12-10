/**
 * Etapa 310 (RN-PC.02) — a prévia do pedido de compra: o mesmo HTML do PDF, numa janela que volta ao formulário sem tocar nele.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=PreviaPedido </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import api from '../../services/api';
import { toast } from 'react-toastify';
import PreviaPedido, { LITERAL_PREVIA_SO_O_SALVO } from './PreviaPedido';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn(), defaults: { baseURL: '/api' } },
}));
jest.mock('react-toastify', () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));

const HTML = '<!DOCTYPE html><html><body><h1>PEDIDO DE COMPRA <span>PC-1</span></h1></body></html>';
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

async function montar(props) {
  await act(async () => { root.render(<PreviaPedido pedidoId={7} numero="PC-1" onFechar={() => {}} {...props} />); await flush(); });
}
const janela = () => document.querySelector('[data-testid="previa-pedido"]');
const botao = (texto) => [...document.querySelectorAll('[data-testid="previa-pedido"] button')].find((b) => b.textContent.includes(texto));

test('(RN-PC.02a) aberta: busca o documento do pedido gravado e mostra o MESMO html numa folha sem scripts', async () => {
  api.get.mockResolvedValue({ data: HTML });
  await montar({ aberto: true });
  expect(api.get).toHaveBeenCalledTimes(1);
  expect(api.get.mock.calls[0][0]).toBe('/compras/pedidos/7/documento');
  const folha = document.querySelector('[data-testid="previa-pedido-folha"]');
  expect(folha).not.toBeNull();
  expect(folha.getAttribute('srcdoc')).toBe(HTML);
  expect(folha.getAttribute('sandbox')).not.toMatch(/allow-scripts/);
  expect(janela().textContent).toContain('Prévia do pedido PC-1');
});

test('(RN-PC.02b) fechada: nada na tela e nenhum pedido ao servidor', async () => {
  await montar({ aberto: false });
  expect(janela()).toBeNull();
  expect(api.get).not.toHaveBeenCalled();
});

test('(RN-PC.02c) Voltar, o × e o Esc fecham (o formulário atrás não é tocado)', async () => {
  api.get.mockResolvedValue({ data: HTML });
  const onFechar = jest.fn();
  await montar({ aberto: true, onFechar });
  await act(async () => { botao('Voltar').click(); });
  await act(async () => { document.querySelector('[aria-label="Fechar"]').click(); });
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(onFechar).toHaveBeenCalledTimes(3);
});

test('(RN-PC.02d) Baixar PDF baixa o documento do mesmo pedido', async () => {
  api.get.mockImplementation((url) => (url.endsWith('.pdf')
    ? Promise.resolve({ data: new Blob(['%PDF']), headers: {} })
    : Promise.resolve({ data: HTML })));
  global.URL.createObjectURL = jest.fn(() => 'blob:x');
  global.URL.revokeObjectURL = jest.fn();
  await montar({ aberto: true });
  await act(async () => { botao('Baixar PDF').click(); await flush(); });
  expect(api.get).toHaveBeenCalledWith('/compras/pedidos/7/documento.pdf', { responseType: 'blob' });
  expect(toast.error).not.toHaveBeenCalled();
});

test('(RN-PC.02e) erro do servidor aparece na janela com a frase dele; sem folha', async () => {
  api.get.mockRejectedValue({ response: { status: 404, data: JSON.stringify({ error: 'Pedido de compra não encontrado' }) } });
  await montar({ aberto: true });
  const alerta = document.querySelector('[data-testid="previa-pedido"] [role="alert"]');
  expect(alerta && alerta.textContent).toBe('Pedido de compra não encontrado');
  expect(document.querySelector('[data-testid="previa-pedido-folha"]')).toBeNull();
});

test('(RN-PC.02f) no formulário, o aviso de que a prévia é do pedido salvo; na lista, sem aviso', async () => {
  api.get.mockResolvedValue({ data: HTML });
  await montar({ aberto: true, avisarNaoSalvo: true });
  expect(janela().textContent).toContain(LITERAL_PREVIA_SO_O_SALVO);
  await montar({ aberto: true, avisarNaoSalvo: false });
  expect(janela().textContent).not.toContain(LITERAL_PREVIA_SO_O_SALVO);
  expect(janela().textContent).toContain('Prévia do pedido PC-1');
});
