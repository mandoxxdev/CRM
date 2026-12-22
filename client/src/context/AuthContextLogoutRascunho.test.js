/**
 * Etapa 379 (RN-379.08, B1908) — sair do sistema apaga do navegador os rascunhos do pedido de compra.
 *
 * O rascunho do pedido novo mora no `localStorage`, por usuário (`rascunho-pedido-compra:<id>`, Etapa 321). Ao sair, ele ficava: quem usasse a
 * mesma máquina depois achava o pedido em preenchimento no navegador. O `logout` do `AuthProvider` agora apaga TODOS os rascunhos do pedido
 * (de qualquer usuário), e só eles — as preferências da máquina (tema, filtros) ficam.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider, useAuth } from './AuthContext';
import api from '../services/api';
import { apagarTodosOsRascunhos, chaveDoRascunho, gravarRascunho } from '../components/compras/rascunhoDoPedido';

jest.mock('axios', () => ({ __esModule: true, default: { defaults: { headers: { common: {} } } } }));
jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('../services/chatSocket', () => ({ disconnectChatSocket: jest.fn() }));

let container; let root; let authRef;
function Sonda() { authRef = useAuth(); return null; }

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  localStorage.clear();
  api.get.mockResolvedValue({ data: { user: { id: 5, nome: 'F', email: 'f@x', role: 'usuario', modulos: [] } } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); localStorage.clear(); });

test('[RN-379.08] sair apaga os rascunhos do pedido de compra de todos os usuários da máquina, e só eles', async () => {
  localStorage.setItem('token', 't');
  localStorage.setItem('user', JSON.stringify({ id: 5, nome: 'F' }));
  expect(gravarRascunho(5, { itens: [{ material_id: 1 }] })).toBe(true);
  expect(gravarRascunho(9, { itens: [] })).toBe(true);
  localStorage.setItem('theme', 'dark');
  localStorage.setItem('rascunho-outra-coisa', 'fica');
  await act(async () => { root.render(<AuthProvider><Sonda /></AuthProvider>); });
  for (let i = 0; i < 3; i += 1) await act(async () => { await Promise.resolve(); });
  expect(authRef.user && authRef.user.id).toBe(5);
  expect(localStorage.getItem(chaveDoRascunho(5))).not.toBeNull(); // metade positiva: os rascunhos estavam lá
  await act(async () => { authRef.logout(); });
  expect([localStorage.getItem(chaveDoRascunho(5)), localStorage.getItem(chaveDoRascunho(9))]).toEqual([null, null]);
  expect([localStorage.getItem('theme'), localStorage.getItem('rascunho-outra-coisa')]).toEqual(['dark', 'fica']);
  expect(localStorage.getItem('token')).toBeNull();
});

test('[RN-379.08] sem armazenamento (navegador bloqueia) o sair continua funcionando', async () => {
  const quebrado = jest.spyOn(Storage.prototype, 'key').mockImplementation(() => { throw new Error('bloqueado'); });
  expect(() => apagarTodosOsRascunhos()).not.toThrow();
  quebrado.mockRestore();
  gravarRascunho(3, { itens: [] });
  apagarTodosOsRascunhos();
  expect(localStorage.getItem(chaveDoRascunho(3))).toBeNull();
});
