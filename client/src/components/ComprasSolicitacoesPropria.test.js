/**
 * Etapa 379 (RN-379.06): na fila de solicitações do Compras, quem fez a solicitação não a aprova — o Aprovar da própria fica travado, com a
 * frase do servidor; rejeitar a própria continua; o administrador do sistema aprova a própria. A fronteira simulada é o `api`.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/ComprasSolicitacoesPropria --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import ComprasSolicitacoesCompra from './ComprasSolicitacoesCompra';

jest.mock('../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
let mockUser = null;
jest.mock('../context/AuthContext', () => ({ useAuthOpcional: () => ({ user: mockUser }) }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const FRASE = 'Você fez esta solicitação e não pode aprová-la. Peça a outra pessoa do Compras.';
const linha = (extra) => ({ id: 12, setor: 'Compras', solicitante_nome: 'Kaio', solicitante_usuario_id: 3, status: 'pendente', pode_gerar_pedido: 0, ...extra });

let container; let root;
beforeEach(() => {
  api.get.mockResolvedValue({ data: { solicitacoes: [linha(), linha({ id: 13, solicitante_nome: 'Ana', solicitante_usuario_id: 4 })] } });
  api.post.mockResolvedValue({ data: {} });
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

async function abrir() {
  await act(async () => { root.render(<MemoryRouter><ComprasSolicitacoesCompra /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
const aprovarDe = (n) => [...container.querySelectorAll('button[aria-label="Aprovar"]')][n];

test('[RN-379.06] a própria: Aprovar travado com a frase; a de outra pessoa aprova; rejeitar a própria continua', async () => {
  mockUser = { id: 3, nome: 'Kaio', role: 'usuario' };
  await abrir();
  expect(container.querySelectorAll('button[aria-label="Aprovar"]')).toHaveLength(2);
  expect([aprovarDe(0).disabled, aprovarDe(0).title]).toEqual([true, FRASE]);
  expect([aprovarDe(1).disabled, aprovarDe(1).title]).toEqual([false, 'Aprovar']);
  await act(async () => { aprovarDe(0).click(); });
  expect(container.querySelector('.csc-modal')).toBeNull();
  const rejeitar = container.querySelectorAll('button[title="Rejeitar"]')[0];
  expect(rejeitar.disabled).toBe(false);
  await act(async () => { rejeitar.click(); });
  expect(container.querySelector('.csc-modal')).not.toBeNull();
});

test('[RN-379.06] o administrador do sistema aprova a própria', async () => {
  mockUser = { id: 3, nome: 'Kaio', role: 'admin' };
  await abrir();
  expect([aprovarDe(0).disabled, aprovarDe(0).title]).toEqual([false, 'Aprovar']);
});
