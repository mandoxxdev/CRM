/**
 * Etapa 294 (D (260) 2; RN-294.06) — o detalhe da requisição mostra o projeto.
 *
 * O servidor passa a devolver `projeto_nome` e `projeto_da_os` (o projeto gravado; sem ele, o da OS cadastrada do mesmo cliente). O detalhe
 * ganha o campo "Projeto", ao lado de "OS / Referência": o nome; "(da OS)" quando veio da OS; "—" sem projeto.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesDetalheProjeto --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicoesList from './RequisicoesList';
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

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 99, nome: 'Almoxarife Teste', role: 'admin' } }),
}));

jest.mock('./RequisicoesMaterialContext', () => ({
  useRequisicoesMaterialContext: () => ({ warehouseMode: true, basePath: '', setor: null }),
}));

const REQ = {
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL', status: 'ENTREGUE',
  solicitante_id: 99, solicitante_nome: 'Almoxarife Teste', setor: 'Produção',
  justificativa: 'Teste', criado_em: '2026-09-30T10:00:00', data_necessidade: null,
  projeto_id: null, os_id: null, os_referencia: 'OS-77',
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
  itens: [{
    id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', material_unidade: 'PC', unidade: 'PC',
    quantidade_solicitada: 5, quantidade_separada: 5, quantidade_entregue: 5, quantidade_atendida: 5, quantidade_entregavel: 0,
  }],
};

let container;
let root;
let requisicao;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, ...linha } = requisicao;
      return Promise.resolve({ data: [linha] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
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

async function renderizar() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=55']}>
        <RequisicoesList />
      </MemoryRouter>
    );
  });
}

// o valor do campo do detalhe pelo rótulo (o rótulo e o valor são irmãos no grid)
const campo = (rotulo) => {
  const r = [...container.querySelectorAll('div')].find((d) => d.children.length === 0 && d.textContent === rotulo
    && d.nextElementSibling);
  return r ? r.nextElementSibling.textContent : null;
};

describe('Etapa 294 (RN-294.06): o projeto no detalhe da requisição', () => {
  test('projeto gravado: o nome, ao lado da OS', async () => {
    requisicao = { ...REQ, projeto_id: 3, projeto_nome: 'Ponte', projeto_da_os: false };
    await renderizar();
    expect(campo('OS / Referência')).toBe('OS-77 (digitada)'); // Etapa 354 (RN-354.07): REQ e antiga, sem os_id
    expect(campo('Projeto')).toBe('Ponte');
  });

  test('projeto vindo da OS cadastrada: o nome com "(da OS)"', async () => {
    requisicao = { ...REQ, os_id: 4, projeto_nome: 'Galpão', projeto_da_os: true };
    await renderizar();
    expect(campo('Projeto')).toBe('Galpão (da OS)');
    expect(campo('OS / Referência')).toBe('OS-77'); // Etapa 354 (RN-354.07): com OS cadastrada, so o numero
  });

  test('sem projeto: "—" (e o campo existe)', async () => {
    requisicao = { ...REQ, projeto_nome: null, projeto_da_os: false };
    await renderizar();
    expect(campo('OS / Referência')).toBe('OS-77 (digitada)'); // Etapa 354 (RN-354.07): REQ e antiga, sem os_id
    expect(campo('Projeto')).toBe('—');
  });
});
