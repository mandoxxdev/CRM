/**
 * Etapa 377 (RN-377.06, B1866) — o detalhe do rascunho na lista de requisicoes tem "Editar rascunho" para quem pode enviar (o dono ou o
 * administrador) e o botao abre /almoxarifado/requisicoes/:id/editar. Quem nao e dono nem administrador nao ve o botao.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../../services/api';
import RequisicoesList from './RequisicoesList';

jest.mock('../../services/api', () => ({ __esModule: true, default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() } }));
let mockUser = { id: 1, nome: 'Dono' };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({ perfil: 'PRODUCAO', pode: () => true, bloquearSeNaoPode: () => true, loading: false }),
}));
jest.mock('./RequisicoesMaterialContext', () => ({ useRequisicoesMaterialContext: () => ({ warehouseMode: true, basePath: '', setor: null }) }));

global.IS_REACT_ACT_ENVIRONMENT = true;
let container; let root;
beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
beforeEach(() => {
  const req = { id: 42, numero: 'REQ-0042', status: 'RASCUNHO', solicitante_id: 1, solicitante_nome: 'Dono', urgencia: 'NORMAL', itens: [] };
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes/42') return Promise.resolve({ data: req });
    if (url === '/almoxarifado/requisicoes') return Promise.resolve({ data: [req] });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

async function montar() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=42']}>
        <Routes>
          <Route path="/almoxarifado/requisicoes" element={<RequisicoesList />} />
          <Route path="/almoxarifado/requisicoes/:id/editar" element={<div data-testid="editar">editar</div>} />
        </Routes>
      </MemoryRouter>,
    );
  });
  for (let i = 0; i < 8; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); // eslint-disable-line no-await-in-loop
}
const botao = (txt) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === txt);

test('[RN-377.06] o dono ve "Editar rascunho" e o botao abre o formulario de edicao', async () => {
  mockUser = { id: 1, nome: 'Dono' };
  await montar();
  expect(botao('Enviar Requisição')).toBeTruthy();
  await act(async () => { botao('Editar rascunho').click(); });
  expect(container.querySelector('[data-testid="editar"]')).toBeTruthy();
});

test('[RN-377.06] quem nao e dono nem administrador nao ve o botao', async () => {
  mockUser = { id: 2, nome: 'Outro' };
  await montar();
  expect(container.textContent).toContain('Rascunho');
  expect(botao('Editar rascunho')).toBeUndefined();
  expect(botao('Enviar Requisição')).toBeUndefined();
});
