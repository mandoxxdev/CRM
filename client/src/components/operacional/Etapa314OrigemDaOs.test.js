/**
 * Etapa 314 (RN-314.06, B121) — a origem da OS nas telas: venda, avulsa ou interna.
 * (A) Fábrica → Nova OS / Editar OS (`OSForm`): o campo Origem, o padrão da OS nova (avulsa) e o que vai no corpo.
 * (B) A OS antiga sem origem abre com "Não informada" e o salvar manda '' (o servidor mantém a coluna como está).
 * (C) A lista da Fábrica mostra a origem de cada OS.
 * (D) A janela "Nova OS" do pedido de compra (`NovaOsModal`): o campo e o corpo do POST.
 * O `api` simulado na fronteira HTTP (o molde da Etapa171OS.test.js).
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import api from '../../services/api';
import OrdensServico from './OrdensServico';
import OSForm from './OSForm';
import NovaOsModal from '../compras/NovaOsModal';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../../context/AuthContext', () => {
  const user = { id: 1, nome: 'ADMIN', role: 'admin' };
  return { useAuth: () => ({ user }) };
});
jest.mock('../../utils/userFilters', () => ({ fetchModuleUsers: () => Promise.resolve([]) }));

global.IS_REACT_ACT_ENVIRONMENT = true;
let container; let root;
beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockImplementation(async (url) => (url === '/operacional/ordens-servico/proximo-numero'
    ? { data: { proximo_numero: 'OS-2026-314' } } : { data: [] }));
  api.post.mockResolvedValue({ data: { id: 31, message: 'Ordem de Serviço criada com sucesso' } });
  api.put.mockResolvedValue({ data: { message: 'ok' } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
async function assentar() {
  for (let i = 0; i < 6; i++) await act(async () => {});
}
async function montar(el) {
  await act(async () => { root.render(<MemoryRouter>{el}</MemoryRouter>); });
  await assentar();
}
async function selecionar(select, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => {
    setter.call(select, valor);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await assentar();
}
async function submeter(form) {
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await assentar();
}
const naTela = (id) => document.body.querySelector(`[data-testid="${id}"]`);
const opcoes = (select) => [...select.querySelectorAll('option')].map((o) => [o.value, o.textContent]);
const TRES = [['venda', 'Venda'], ['avulsa', 'Avulsa'], ['interna', 'Interna (da empresa)']];

describe('[RN-314.06] Fábrica: o campo Origem do formulário da OS', () => {
  test('(314a) OS nova: as três origens, começa em Avulsa; escolher Interna manda origem interna no POST', async () => {
    await montar(<OSForm onClose={() => {}} />);
    const sel = naTela('os-origem');
    expect(sel).not.toBeNull();
    expect(opcoes(sel)).toEqual(TRES);
    expect(sel.value).toBe('avulsa');
    await selecionar(sel, 'interna');
    await submeter(container.querySelector('form'));
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toBe('/operacional/ordens-servico');
    expect(api.post.mock.calls[0][1].origem).toBe('interna');
  });

  test('(314b) OS nova sem mexer no campo: o POST manda avulsa', async () => {
    await montar(<OSForm onClose={() => {}} />);
    await submeter(container.querySelector('form'));
    expect(api.post.mock.calls[0][1].origem).toBe('avulsa');
  });

  test('(314c) editar OS gravada como venda: o campo mostra Venda; trocar para Avulsa manda avulsa no PUT', async () => {
    const OS = { id: 7, numero_os: 'OS-314-7', tipo_os: 'FABRICACAO', prioridade: 'NORMAL', status: 'pendente', data_abertura: '2026-12-01', origem: 'venda' };
    await montar(<OSForm os={OS} onClose={() => {}} />);
    expect(naTela('os-origem').value).toBe('venda');
    expect(opcoes(naTela('os-origem'))).toEqual(TRES);
    await selecionar(naTela('os-origem'), 'avulsa');
    await submeter(container.querySelector('form'));
    expect(api.put).toHaveBeenCalledWith('/operacional/ordens-servico/7', expect.objectContaining({ origem: 'avulsa' }));
  });

  test('(314d) editar OS antiga sem origem: aparece "Não informada" e o salvar manda vazio (o servidor mantém)', async () => {
    const OS = { id: 8, numero_os: 'OS-314-8', tipo_os: 'FABRICACAO', prioridade: 'NORMAL', status: 'pendente', data_abertura: '2020-01-01', origem: null };
    await montar(<OSForm os={OS} onClose={() => {}} />);
    expect(naTela('os-origem').value).toBe('');
    expect(opcoes(naTela('os-origem'))).toEqual([['', 'Não informada'], ...TRES]);
    await submeter(container.querySelector('form'));
    expect(api.put.mock.calls[0][1].origem).toBe('');
  });
});

describe('[RN-314.06] Fábrica: a lista de OS mostra a origem', () => {
  test('(314e) a coluna Origem: Venda, Interna (da empresa) e Não informada', async () => {
    api.get.mockImplementation(async () => ({ data: [
      { id: 1, numero_os: 'OS-1', status: 'pendente', prioridade: 'normal', origem: 'venda' },
      { id: 2, numero_os: 'OS-2', status: 'pendente', prioridade: 'normal', origem: 'interna' },
      { id: 3, numero_os: 'OS-3', status: 'pendente', prioridade: 'normal', origem: null },
    ] }));
    await montar(<OrdensServico />);
    expect([...container.querySelectorAll('th')].map((t) => t.textContent)).toContain('Origem');
    expect([1, 2, 3].map((id) => naTela(`os-origem-${id}`).textContent)).toEqual(['Venda', 'Interna (da empresa)', 'Não informada']);
  });
});

describe('[RN-314.06] Compras: a janela "Nova OS" do pedido de compra', () => {
  test('(314f) a janela tem a Origem (começa em Avulsa); escolher Interna manda origem interna no POST', async () => {
    const onSalvo = jest.fn();
    await montar(<NovaOsModal aberto onSalvo={onSalvo} onFechar={() => {}} />);
    const sel = naTela('nova-os-origem');
    expect(sel).not.toBeNull();
    expect(opcoes(sel)).toEqual(TRES);
    expect(sel.value).toBe('avulsa');
    await selecionar(sel, 'interna');
    await submeter(naTela('nova-os-form'));
    expect(api.post).toHaveBeenCalledWith('/operacional/ordens-servico', expect.objectContaining({ numero_os: 'OS-2026-314', origem: 'interna' }));
    expect(onSalvo).toHaveBeenCalledWith(expect.objectContaining({ id: 31 }));
  });
});
