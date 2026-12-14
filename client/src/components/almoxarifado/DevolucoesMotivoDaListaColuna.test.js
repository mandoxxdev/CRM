/**
 * Etapa 353 (a) — a coluna "Motivo da lista" na lista de devoluções (RN-353.04). O servidor lê o motivo do lançamento da devolução e manda
 * `motivo_da_lista` (nome ou null) em cada linha; a tela só mostra.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa353-motivo-da-lista-nas-devolucoes-e-na-nc.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/DevolucoesMotivoDaListaColuna --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DevolucoesAlmoxarifado from './DevolucoesAlmoxarifado';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({
    perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));

const BASE = {
  material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', quantidade: 2, condicao: null, destino: 'ESTOQUE',
  movimentacao_saida_id: null, responsavel_nome: 'Ana', created_at: '2026-12-14 10:00:00',
};
const DEVOLUCOES = [
  { ...BASE, id: 1, motivo: 'SOBRA_PROJETO', motivo_da_lista_id: 7, motivo_da_lista: 'Fim de obra' },
  { ...BASE, id: 2, motivo: 'NAO_UTILIZADO', motivo_da_lista_id: null, motivo_da_lista: null },
  { ...BASE, id: 3, motivo: 'SOBRA_PROJETO', motivo_da_lista_id: 8, motivo_da_lista: 'Troca de projeto (desativado)' },
];

let container; let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/devolucoes') return Promise.resolve({ data: DEVOLUCOES });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

async function renderizar() {
  await act(async () => { root.render(<MemoryRouter><DevolucoesAlmoxarifado /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
const cabecalhos = () => [...container.querySelectorAll('.almox-table thead th')].map((th) => th.textContent);
const celula = (linha, titulo) => {
  const i = cabecalhos().indexOf(titulo);
  return container.querySelectorAll('.almox-table tbody tr')[linha].querySelectorAll('td')[i].textContent;
};

describe('Devoluções — coluna "Motivo da lista" (RN-353.04)', () => {
  test('a coluna vem logo depois de Motivo e mostra o nome que o servidor mandou', async () => {
    await renderizar();
    const h = cabecalhos();
    expect(h.indexOf('Motivo da lista')).toBe(h.indexOf('Motivo') + 1);
    expect(celula(0, 'Motivo da lista')).toBe('Fim de obra');
    expect(celula(0, 'Motivo')).toBe('Sobra de projeto');
    expect(celula(2, 'Motivo da lista')).toBe('Troca de projeto (desativado)');
  });

  test('sem motivo da lista (ou campo ausente, servidor antigo): "—"', async () => {
    await renderizar();
    expect(celula(1, 'Motivo da lista')).toBe('—');
    expect(celula(1, 'Motivo')).toBe('Não utilizado');
    act(() => root.unmount());
    root = createRoot(container);
    api.get.mockImplementation((url) => (url === '/almoxarifado/devolucoes'
      ? Promise.resolve({ data: [{ ...BASE, id: 4, motivo: 'SOBRA_PROJETO' }] }) : Promise.resolve({ data: [] })));
    await renderizar();
    expect(celula(0, 'Motivo da lista')).toBe('—');
    expect(celula(0, 'Material')).toBe('MAT-1 — Chapa 3mm');
  });
});
