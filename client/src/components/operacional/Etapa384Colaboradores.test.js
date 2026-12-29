/**
 * Etapa 384 (RN-384.04) — excluir colaborador e de quem administra o Operacional (administrador do sistema ou do modulo): a lista so mostra
 * o Excluir para essas pessoas, e a recusa do servidor aparece com a frase dele.
 * Executar: cd client && CI=true npx react-scripts test src/components/operacional/Etapa384Colaboradores.test.js --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'react-toastify';
import api from '../../services/api';
import Colaboradores from './Colaboradores';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));
const mockAuth = { user: null };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const COMUM = { id: 1, nome: 'COMUM', role: 'usuario' };
const LIDER = { id: 2, nome: 'LIDER', role: 'usuario', admin_modulos: ['operacional'] };
const OUTRO = { id: 3, nome: 'OUTRO', role: 'usuario', admin_modulos: ['compras'] };

let container; let root;
beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
beforeEach(() => {
  for (const m of ['get', 'post', 'put', 'delete']) api[m].mockReset();
  Object.values(toast).forEach((t) => t.mockClear());
  api.get.mockResolvedValue({ data: [{ id: 6, nome: 'BIA', status: 'ativo', disponivel: 1, status_trabalho: 'ausente' }] });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.restoreAllMocks(); jest.spyOn(console, 'error').mockImplementation(() => {}); });

const ate = async (cond) => {
  const fim = Date.now() + 3000;
  while (Date.now() < fim && !cond()) await act(async () => { await pausa(10); });
  if (!cond()) throw new Error(`nao chegou\n${document.body.textContent.slice(0, 600)}`);
};
const excluir = () => [...container.querySelectorAll('button')].filter((b) => b.title === 'Excluir');

test.each([['quem so tem o modulo', COMUM], ['o administrador de outro modulo', OUTRO]])('[RN-384.04] %s nao ve o Excluir', async (_n, u) => {
  mockAuth.user = u;
  await act(async () => { root.render(<Colaboradores />); });
  await ate(() => container.textContent.includes('BIA'));
  expect(excluir()).toHaveLength(0);
  expect([...container.querySelectorAll('button')].some((b) => b.title === 'Editar')).toBe(true);
});

test('[RN-384.04] quem administra o Operacional ve o Excluir; a recusa do servidor aparece com a frase dele', async () => {
  mockAuth.user = LIDER;
  await act(async () => { root.render(<Colaboradores />); });
  await ate(() => container.textContent.includes('BIA'));
  expect(excluir()).toHaveLength(1);
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  const FRASE = 'Este colaborador tem horas extras, presença ou atividades registradas e não pode ser excluído. Marque-o como inativo.';
  api.delete.mockRejectedValueOnce({ response: { status: 409, data: { error: FRASE } } });
  await act(async () => { excluir()[0].click(); });
  await ate(() => toast.error.mock.calls.length > 0);
  expect(api.delete).toHaveBeenCalledWith('/operacional/colaboradores/6');
  expect(toast.error).toHaveBeenCalledWith(FRASE);
});
