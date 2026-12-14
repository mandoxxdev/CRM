/**
 * Etapa 356 (Frota) — telas: o "Novo Checklist" saiu da Checklist Diário (C5) e "Meus registros" mostra o consumo (D13).
 * So a fronteira HTTP (`api`) e mockada.
 *
 *   RN-356.03  Checklist Diário sem o botao Novo Checklist; os registros continuam na lista; as outras telas mantem o "Novo ..."
 *   RN-356.04  Meus registros: "Consumo: 10,00 km/L" no carro, "Consumo: 2,50 L/h" na maquina, nada sem consumo calculado
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa356 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import FrotasEntityPage from './FrotasEntityPage';
import FrotasPortalMotorista from './FrotasPortalMotorista';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
let mockUsuario = { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] };
// refreshUser ESTAVEL: o portal tem `carregar` com useCallback([refreshUser]) — um jest.fn() novo por render recarregava em laco
const mockRefreshUser = jest.fn(() => Promise.resolve(null));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUsuario, logout: jest.fn(), refreshUser: mockRefreshUser }) }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const CHECKLISTS = [
  { id: 1, data_checklist: '2026-12-10', placa: 'ABC1D23', motorista_nome: 'Jose', tipo_registro: 'saida', km: 1000, status_geral: 'OK' },
  { id: 2, data_checklist: '2025-01-01', placa: 'XYZ', motorista_nome: 'Ana', tipo_registro: null, km: null, aprovado: 1 }, // da tela antiga
];
const ABASTECIMENTOS_MEUS = [
  { id: 3, placa: 'MAQ0356', data_abastecimento: '2026-12-13', litros: 20, valor_total: 120, horimetro_abastecimento: 108, consumo_medio: null, consumo_litros_hora: 2.5 },
  { id: 2, placa: 'CON0001', data_abastecimento: '2026-12-12', litros: 40, valor_total: 250, km_abastecimento: 1400, consumo_medio: 10, consumo_litros_hora: null },
  { id: 1, placa: 'CON0001', data_abastecimento: '2026-12-10', litros: 30, valor_total: 180, km_abastecimento: 1000, consumo_medio: null, consumo_litros_hora: null },
];

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/frotas/meta') return Promise.resolve({ data: { setores: [], statusViagem: ['solicitada'] } });
    if (url === '/frotas/checklists') return Promise.resolve({ data: CHECKLISTS });
    if (url === '/frotas/portal/inicio') {
      return Promise.resolve({ data: { motorista: { id: 7, nome: 'Jose' }, veiculos: [], itens: [], destinos: [], perfil: 'MOTORISTA', pode_registrar: true } });
    }
    if (url === '/frotas/portal/meus-registros') return Promise.resolve({ data: { registros: [], abastecimentos: ABASTECIMENTOS_MEUS } });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function render(el) {
  await act(async () => { root.render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{el}</MemoryRouter>); });
  await act(async () => {});
}
const botoes = () => [...container.querySelectorAll('button')].map((b) => b.textContent);

describe('RN-356.03 o Novo Checklist saiu da Checklist Diário', () => {
  test('sem o botao; os registros (os da tela antiga inclusive) continuam; o subtitulo diz de onde vem o novo', async () => {
    await render(<FrotasEntityPage entityKey="checklists" />);
    expect(container.querySelectorAll('tbody tr').length).toBe(2);
    expect(container.textContent).toContain('XYZ');
    expect(botoes().some((t) => t.includes('Novo Checklist'))).toBe(false);
    expect(container.textContent).toContain('Registros de saída, retorno e inspeção feitos pelo Portal do motorista');
  });

  test('a metade positiva: as outras telas do gestor continuam com o "Novo ..."', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    expect(botoes().some((t) => t.includes('Novo Abastecimento'))).toBe(true);
  });
});

describe('RN-356.04 Meus registros mostra o consumo', () => {
  test('km/L no carro, L/h na maquina, nada no abastecimento sem consumo calculado', async () => {
    mockUsuario = { id: 7, nome: 'Jose', role: 'usuario', perfil_frota: null };
    await render(<FrotasPortalMotorista />);
    const consumos = [...container.querySelectorAll('[data-testid="consumo-abastecimento"]')].map((e) => e.textContent);
    expect(consumos).toEqual(['Consumo: 2,50 L/h', 'Consumo: 10,00 km/L']);
    const itens = [...container.querySelectorAll('.portal-lista-item')];
    expect(itens).toHaveLength(3);
    expect(itens[2].textContent).toContain('CON0001');
    expect(itens[2].querySelector('[data-testid="consumo-abastecimento"]')).toBeNull();
  });
});
