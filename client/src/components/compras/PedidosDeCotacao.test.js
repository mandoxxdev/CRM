/**
 * Etapa 367 (RN-367.01 a 05) — a tela Compras → Cotações → Pedidos de cotação. A rota do App.js e o selo pelo clique da aba estao no
 * (367g) de `Compras.test.js`; aqui, o criar, editar e excluir contra a fronteira HTTP (contrato do plano da etapa).
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/components/compras/PedidosDeCotacao.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import PedidosDeCotacao from './PedidosDeCotacao';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const dia = (delta) => {
  const d = new Date(); d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let banco; let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  banco = [
    { id: 51, nome: 'Rolamentos W22', prazo: dia(-1), observacao: 'motor', qtd_cotacoes: 2 },
    { id: 52, nome: 'Correias', prazo: dia(0), observacao: null, qtd_cotacoes: 0 },
    { id: 53, nome: 'Sem prazo', prazo: null, observacao: null, qtd_cotacoes: 0 },
  ];
  api.get.mockImplementation((url) => (url === '/compras/pedidos-cotacao'
    ? Promise.resolve({ data: banco }) : Promise.reject(new Error(`URL inesperada: ${url}`))));
  api.post.mockImplementation((url, corpo) => { banco = [{ id: 54, qtd_cotacoes: 0, ...corpo }, ...banco]; return Promise.resolve({ data: banco[0] }); });
  api.put.mockImplementation(() => Promise.resolve({ data: {} }));
  api.delete.mockImplementation(() => Promise.resolve({ data: { message: 'Pedido de cotação excluído' } }));
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperar = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const por = (id) => container.querySelector(`[data-testid="${id}"]`);
async function montar() {
  await act(async () => { root.render(<MemoryRouter><PedidosDeCotacao /></MemoryRouter>); });
  await esperar();
}
function digitar(input, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
async function clicar(el) {
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
  await esperar();
}
async function submeter() {
  await act(async () => { por('pedido-cotacao-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
}

test('(a) RN-367.02/05 lista com prazo, contagem e o selo so no vencido (ontem); hoje e sem prazo nao', async () => {
  await montar();
  const linha = (id) => [...por(`pedido-cotacao-${id}`).querySelectorAll('td')].map((td) => td.textContent);
  expect(por('prazo-vencido-51').textContent).toBe('Prazo vencido');
  expect(por('prazo-vencido-52')).toBeNull();
  expect(por('prazo-vencido-53')).toBeNull();
  expect(linha(53)[1]).toBe('-');
  expect(linha(51)[2]).toBe('2');
  expect(linha(51)[3]).toBe('motor');
  expect(por('ver-cotacoes-52').getAttribute('href')).toBe('/compras/cotacoes?pedido_cotacao=52');
});

test('(b) RN-367.01 criar manda nome, prazo e observacao; toast e a lista relida', async () => {
  await montar();
  digitar(por('pedido-cotacao-nome'), 'Parafusos inox');
  digitar(por('pedido-cotacao-prazo'), '2026-12-31');
  digitar(por('pedido-cotacao-observacao'), 'M8');
  await submeter();
  expect(api.post).toHaveBeenCalledWith('/compras/pedidos-cotacao', { nome: 'Parafusos inox', prazo: '2026-12-31', observacao: 'M8' });
  expect(toast.success).toHaveBeenCalledWith('Pedido de cotação criado');
  expect(por('pedido-cotacao-54')).not.toBeNull();
  expect(por('pedido-cotacao-nome').value).toBe('');
});

test('(c) RN-367.01 recusa do servidor aparece literal, o formulario fica preenchido', async () => {
  api.post.mockImplementation(() => Promise.reject({ response: { status: 409, data: { error: 'Já existe um pedido de cotação com o nome Correias' } } }));
  await montar();
  digitar(por('pedido-cotacao-nome'), 'Correias');
  await submeter();
  expect(toast.error).toHaveBeenCalledWith('Já existe um pedido de cotação com o nome Correias');
  expect(por('pedido-cotacao-nome').value).toBe('Correias');
});

test('(d) RN-367.03 editar carrega o pedido no formulario e manda PUT', async () => {
  await montar();
  await clicar(por('editar-pedido-cotacao-51'));
  expect(por('pedido-cotacao-nome').value).toBe('Rolamentos W22');
  expect(por('pedido-cotacao-salvar').textContent).toBe('Salvar alterações');
  digitar(por('pedido-cotacao-prazo'), '');
  await submeter();
  expect(api.put).toHaveBeenCalledWith('/compras/pedidos-cotacao/51', { nome: 'Rolamentos W22', prazo: '', observacao: 'motor' });
  expect(toast.success).toHaveBeenCalledWith('Pedido de cotação salvo');
});

test('(e) RN-367.04 excluir pede confirmacao; o 409 com cotacoes aparece literal; sem confirmar nada sai', async () => {
  const confirmar = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  await montar();
  await clicar(por('excluir-pedido-cotacao-52'));
  expect(api.delete).not.toHaveBeenCalled();
  await clicar(por('excluir-pedido-cotacao-52'));
  expect(confirmar).toHaveBeenLastCalledWith('Excluir o pedido de cotação Correias?');
  expect(api.delete).toHaveBeenCalledWith('/compras/pedidos-cotacao/52');
  expect(toast.success).toHaveBeenCalledWith('Pedido de cotação excluído');
  const msg = 'O pedido de cotação Rolamentos W22 tem 2 cotações ligadas — tire o pedido das cotações antes de excluir';
  api.delete.mockImplementation(() => Promise.reject({ response: { status: 409, data: { error: msg } } }));
  await clicar(por('excluir-pedido-cotacao-51'));
  expect(toast.error).toHaveBeenCalledWith(msg);
  confirmar.mockRestore();
});
