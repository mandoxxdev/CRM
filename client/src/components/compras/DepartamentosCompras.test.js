/**
 * Etapa 331 (RN-PC.20, RN-331.08) — Compras → Departamentos. A fronteira HTTP é mockada: `/compras/materiais/aux/minhas-permissoes`,
 * `GET/POST /compras/departamentos`, `PUT /compras/departamentos/:id` e `PATCH /compras/departamentos/:id/ativo` (contrato do plano
 * `docs/superpowers/plans/2026-12-12-compras-etapa331-departamentos.md`).
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DepartamentosCompras, { AVISO_SEM_ACESSO_DEPARTAMENTOS, confirmacaoDesativar } from './DepartamentosCompras';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { invalidarAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));

const AVISO = 'Seu acesso não permite cadastrar departamentos. Peça a um administrador do sistema para marcar você como '
  + 'administrador do módulo Compras.';
const ENG = { id: 1, nome: 'Engenharia', origem: 'modulo', modulo_origem: 'engenharia', ativo: 1, extra: 0, em_uso: false };
const CALD = { id: 10, nome: 'Caldeiraria', origem: 'sistema', modulo_origem: null, ativo: 1, extra: 0, em_uso: true };
const PINT = { id: 15, nome: 'Pintura', origem: 'compras', modulo_origem: null, ativo: 1, extra: 1, em_uso: false };
const USADO = { id: 16, nome: 'Jateamento', origem: 'compras', modulo_origem: null, ativo: 0, extra: 1, em_uso: true };
let acoes;
let container; let root; let confirmOriginal;
const tick = async () => { for (let i = 0; i < 4; i += 1) await act(async () => { await Promise.resolve(); }); };

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  invalidarAlmoxPermissoes();
  api.get.mockImplementation((url) => {
    if (url === '/compras/materiais/aux/minhas-permissoes') return Promise.resolve({ data: { perfil: 'COMPRAS', acoes } });
    if (url === '/compras/departamentos') return Promise.resolve({ data: [ENG, CALD, PINT, USADO] });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 17 } });
  api.put.mockResolvedValue({ data: { id: 15 } });
  api.patch.mockResolvedValue({ data: { id: 10 } });
  confirmOriginal = window.confirm;
  window.confirm = jest.fn(() => true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { window.confirm = confirmOriginal; act(() => root.unmount()); container.remove(); });

async function render() {
  await act(async () => { root.render(<MemoryRouter><DepartamentosCompras /></MemoryRouter>); });
  await tick();
}
const linha = (id) => container.querySelector(`[data-testid="departamento-${id}"]`);
const botaoNa = (id, texto) => [...linha(id).querySelectorAll('button')].find((b) => b.textContent === texto);
const preencher = (el, valor) => {
  Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('Compras → Departamentos — Etapa 331', () => {
  test('[RN-331.08] a literal do aviso é a do plano', () => {
    expect(AVISO_SEM_ACESSO_DEPARTAMENTOS).toBe(AVISO);
  });

  test('[RN-331.08] a lista mostra origem e situação; Renomear só no do Compras não usado; módulo sem Desativar', async () => {
    acoes = { criar_material: true, editar_material: true };
    await render();
    expect(api.get).toHaveBeenCalledWith('/compras/departamentos');
    expect(linha(1).textContent).toContain('Módulo do sistema');
    expect(linha(10).textContent).toContain('Do sistema · já usado');
    expect(linha(15).textContent).toContain('Cadastrado no Compras');
    expect(linha(16).textContent).toContain('Desativado');
    expect(botaoNa(1, 'Renomear')).toBeUndefined();
    expect(botaoNa(1, 'Desativar')).toBeUndefined();
    expect(botaoNa(10, 'Renomear')).toBeUndefined();
    expect(botaoNa(10, 'Desativar')).toBeDefined();
    expect(botaoNa(15, 'Renomear')).toBeDefined();
    expect(botaoNa(15, 'Desativar')).toBeDefined();
    expect(botaoNa(16, 'Renomear')).toBeUndefined();
    expect(botaoNa(16, 'Reativar')).toBeDefined();
  });

  test('[RN-331.02/03/04] cadastrar, renomear, desativar (com confirmação) e reativar pelas portas do Compras', async () => {
    acoes = { criar_material: true, editar_material: false };
    await render();
    await act(async () => { preencher(container.querySelector('[data-testid="departamento-novo"]'), 'Ferramentaria'); });
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Cadastrar').click(); });
    await tick();
    expect(api.post).toHaveBeenCalledWith('/compras/departamentos', { nome: 'Ferramentaria' });
    expect(toast.success).toHaveBeenCalledWith('Departamento cadastrado');
    expect(container.querySelector('[data-testid="departamento-novo"]').value).toBe('');

    await act(async () => { botaoNa(15, 'Renomear').click(); });
    await act(async () => { preencher(container.querySelector('[data-testid="departamento-nome-15"]'), 'Pintura a pó'); });
    await act(async () => { botaoNa(15, 'Salvar').click(); });
    await tick();
    expect(api.put).toHaveBeenCalledWith('/compras/departamentos/15', { nome: 'Pintura a pó' });
    expect(toast.success).toHaveBeenCalledWith('Departamento renomeado');

    await act(async () => { botaoNa(10, 'Desativar').click(); });
    await tick();
    expect(window.confirm).toHaveBeenCalledWith(confirmacaoDesativar('Caldeiraria'));
    expect(api.patch).toHaveBeenCalledWith('/compras/departamentos/10/ativo', { ativo: false });
    expect(toast.success).toHaveBeenCalledWith('Departamento desativado');

    await act(async () => { botaoNa(16, 'Reativar').click(); });
    await tick();
    expect(api.patch).toHaveBeenCalledWith('/compras/departamentos/16/ativo', { ativo: true });
    expect(toast.success).toHaveBeenCalledWith('Departamento reativado');
  });

  test('[RN-331.02] a recusa do servidor aparece literal; desistir da confirmação não grava', async () => {
    acoes = { criar_material: true, editar_material: true };
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Já existe um departamento com esse nome.' } } });
    await render();
    await act(async () => { preencher(container.querySelector('[data-testid="departamento-novo"]'), 'manutencao'); });
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Cadastrar').click(); });
    await tick();
    expect(toast.error).toHaveBeenCalledWith('Já existe um departamento com esse nome.');
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="departamento-novo"]').value).toBe('manutencao');
    window.confirm = jest.fn(() => false);
    await act(async () => { botaoNa(15, 'Desativar').click(); });
    expect(window.confirm).toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
  });

  test('[RN-331.07/08] quem não cadastra material: só o aviso, sem pedir a lista', async () => {
    acoes = { criar_material: false, editar_material: false };
    await render();
    expect(container.querySelector('[data-testid="departamentos-sem-acesso"]').textContent).toContain(AVISO);
    expect(api.get).toHaveBeenCalledWith('/compras/materiais/aux/minhas-permissoes');
    expect(api.get).not.toHaveBeenCalledWith('/compras/departamentos');
    expect(container.querySelector('h1').textContent).toBe('Departamentos');
  });
});
