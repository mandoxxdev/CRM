/**
 * O cadastro de um super administrador só muda por outro: a lista não oferece Editar nem Inativar, e o formulário aberto pelo endereço
 * avisa e não salva. O servidor é quem decide (server/tests/api/superSoPorSuper.api.test.js).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/usuarioSuperSoPorSuper --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Usuarios from './Usuarios';
import UsuarioForm from './UsuarioForm';
import api from '../services/api';

let mockAtor;
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mockAtor, loading: false, refreshUser: async () => mockAtor }) }));
jest.mock('../services/api', () => ({ get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn(), patch: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
global.IS_REACT_ACT_ENVIRONMENT = true;

const SUPER = { id: 7, nome: 'CHEFE', email: 'chefe@t.com', role: 'admin', ativo: 1, is_superadmin: 1, admin_modulos: '[]' };
const COMUM = { id: 8, nome: 'MARIA', email: 'maria@t.com', role: 'usuario', ativo: 1, is_superadmin: 0, admin_modulos: '[]' };
let container; let root;
beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
  api.get.mockImplementation((url) => Promise.resolve({ data: url === '/usuarios' ? [SUPER, COMUM] : url === '/usuarios/7' ? SUPER : url === '/usuarios/8' ? COMUM : { grupos: [], permissoes: [] } }));
});
afterEach(() => { act(() => root.unmount()); container.remove(); });
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });
const botoes = async (ator) => {
  mockAtor = ator;
  await act(async () => { root.render(<MemoryRouter><Usuarios deferMs={0} /></MemoryRouter>); }); await esperar();
  return ['CHEFE', 'MARIA'].map((n) => [...[...container.querySelectorAll('tbody tr')].find((l) => l.textContent.includes(n)).querySelectorAll('.btn-icon')].map((b) => b.title));
};
const formulario = async (ator, id) => {
  mockAtor = ator;
  await act(async () => { root.render(<MemoryRouter initialEntries={[`/u/${id}`]}><Routes><Route path="/u/:id" element={<UsuarioForm />} /></Routes></MemoryRouter>); }); await esperar();
  // Etapa 379 (RN-379.03): o aviso de usuario sem modulo tambem e role=alert; aqui conta so o da trava do super (o outro e conferido abaixo).
  return [container.querySelector('[role=alert]:not([data-testid=aviso-sem-modulo])')?.textContent.trim(), container.querySelector('button[type=submit]').disabled];
};
const ADM = { id: 1, role: 'admin', is_superadmin: 0 }; const SUP = { id: 2, role: 'admin', is_superadmin: 1 };

test('a lista', async () => {
  expect(await botoes(ADM)).toEqual([[], ['Editar', 'Inativar usuário']]);
  act(() => root.unmount()); root = createRoot(container);
  expect(await botoes(SUP)).toEqual([['Editar', 'Inativar usuário', 'Excluir definitivamente'], ['Editar', 'Inativar usuário', 'Excluir definitivamente']]);
});
test.each([[ADM, 7, ['Só um Super Administrador pode alterar o cadastro de um Super Administrador.', true]], [ADM, 8, [undefined, false]], [SUP, 7, [undefined, false]]])('o formulário %#', async (ator, id, esperado) => {
  expect(await formulario(ator, id)).toEqual(esperado);
});

test('[RN-379.03] o comum sem modulo aberto pelo administrador: o aviso de sem acesso aparece, e o salvar continua livre', async () => {
  expect(await formulario(ADM, 8)).toEqual([undefined, false]);
  expect(container.querySelector('[data-testid=aviso-sem-modulo]').textContent).toBe('Este usuário ainda não tem acesso a nenhuma área. Marque pelo menos um módulo abaixo.');
});
