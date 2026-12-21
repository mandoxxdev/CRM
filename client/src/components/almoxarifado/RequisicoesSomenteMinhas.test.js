/**
 * Minhas Requisições (fora da tela do almoxarifado): o filtro "Somente minhas solicitações" só aparece para quem abre a requisição dos outros
 * (administrador do sistema ou do almoxarifado, Almoxarife, Gestor); para os demais o servidor só devolve as próprias, e a tela pede só elas —
 * também depois do Limpar.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesSomenteMinhas --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicoesList from './RequisicoesList';
import api from '../../services/api';

jest.mock('../../services/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({ useAlmoxPermissoes: () => ({ pode: () => false, bloquearSeNaoPode: () => true, loading: false }) }));
let mockUser;
let mockWarehouse;
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('./RequisicoesMaterialContext', () => ({ useRequisicoesMaterialContext: () => ({ warehouseMode: mockWarehouse, basePath: '/comercial', setor: 'Comercial' }) }));

let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockWarehouse = false;
  api.get.mockResolvedValue({ data: [] });
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });
const abrir = (u) => { mockUser = { id: 1, role: 'usuario', ...u }; return act(async () => { root.render(<MemoryRouter><RequisicoesList /></MemoryRouter>); }); };
const pedidos = () => api.get.mock.calls.filter(([u]) => u === '/requisicoes-material').map(([, o]) => o.params);
const filtro = () => container.querySelector('.almox-filters input[type=checkbox]');
const botao = (t) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === t);

test.each([[{}], [{ perfil_almoxarifado: 'PRODUCAO' }], [{ admin_modulos: ['compras'] }]])('%j: sem o filtro, só as suas', async (u) => {
  await abrir(u);
  expect(filtro()).toBeNull(); expect(botao('Limpar')).toBeUndefined();
  const status = container.querySelector('.almox-filters select');
  await act(async () => { status.value = 'PENDENTE'; status.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => { botao('Limpar').click(); });
  expect(pedidos().length).toBeGreaterThan(2);
  pedidos().forEach((p) => { expect(p.minha).toBe('1'); expect(p.setor).toBeUndefined(); });
});

test.each([[{ perfil_almoxarifado: 'ALMOXARIFE' }], [{ perfil_almoxarifado: 'GESTOR' }], [{ role: 'admin' }], [{ admin_modulos: ['almoxarifado'] }]])('%j: com o filtro; desmarcado, o setor', async (u) => {
  await abrir(u);
  expect(filtro().checked).toBe(true);
  await act(async () => { filtro().click(); });
  expect(pedidos().pop()).toMatchObject({ setor: 'Comercial' });
});

test('na tela do almoxarifado o filtro continua para todos', async () => {
  mockWarehouse = true;
  await abrir({});
  expect(filtro().checked).toBe(false);
});
