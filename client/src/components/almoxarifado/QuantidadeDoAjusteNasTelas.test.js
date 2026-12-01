/**
 * Etapa 295 (RN-295.05, B1699) — o Ajuste mostra o que tirou ou pôs, não o novo total com sinal, na tela Movimentações e no extrato.
 *
 * O AJUSTE grava em `quantidade` o NOVO TOTAL (o Ajuste de 10 para 7 grava 7). As duas telas escreviam o sinal do saldo na frente dessa
 * quantidade: "−7" num ajuste que tirou 3 (com as colunas ao lado dizendo 10 → 7). A régua `quantidadeDoMovimento` (a do painel inicial)
 * escreve |depois − antes|: "−3". A Saída e a Entrada continuam com a própria quantidade.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=QuantidadeDoAjusteNasTelas
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import ExtratoMaterialModal from './ExtratoMaterialModal';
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

const MOVS = [
  { id: 3, tipo: 'AJUSTE', quantidade: 7, saldo_anterior: 10, saldo_posterior: 7 },
  { id: 2, tipo: 'AJUSTE', quantidade: 12, saldo_anterior: 10, saldo_posterior: 12 },
  { id: 1, tipo: 'SAIDA', quantidade: 6, saldo_anterior: 16, saldo_posterior: 10 },
].map((m) => ({
  material_id: 5, material_codigo: 'CHP-005', material_nome: 'Chapa 3mm', unidade: 'PC', usuario_nome: 'Maria', motivo: 'teste',
  created_at: '2026-12-01 10:00:00', cancelado: 0, prateleiras: [], ...m,
}));
const MATERIAL = {
  id: 5, codigo: 'CHP-005', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'PC', quantidade_atual: 7, quantidade_reservada: 0,
  quantidade_bloqueada: 0, quantidade_em_inspecao: 0, quantidade_disponivel: 7, custo_medio: 25, controle_serie: 0, controle_lote: 0,
};

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVS });
    if (url === '/almoxarifado/materiais/5/extrato') {
      return Promise.resolve({ data: { material: MATERIAL, saldos_localizacao: [], movimentacoes: MOVS, reservas: [] } });
    }
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const linhas = (sel) => [...container.querySelectorAll(sel)];

describe('Etapa 295 (RN-295.05): o número do Ajuste', () => {
  test('tela Movimentações: Ajuste de 10 para 7 diz "−3 PC" (antes "−7 PC"); de 10 para 12, "+2 PC"; a Saída, "−6 PC"', async () => {
    await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
    const [aj, sobe, s] = linhas('.almox-table tbody tr');
    expect(aj.textContent).toContain('−3 PC');
    expect(aj.textContent).not.toContain('−7');
    expect(sobe.textContent).toContain('+2 PC');
    expect(sobe.textContent).not.toContain('+12');
    expect(s.textContent).toContain('−6 PC');
  });

  test('extrato do material: as mesmas três linhas', async () => {
    await act(async () => { root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />); });
    const [aj, sobe, s] = linhas('tbody tr').slice(-3);
    expect(aj.textContent).toContain('−3');
    expect(aj.textContent).not.toContain('−7');
    expect(sobe.textContent).toContain('+2');
    expect(sobe.textContent).not.toContain('+12');
    expect(s.textContent).toContain('−6');
  });
});

// Etapa 296 (Fase 5, B1700): o Ajuste para o mesmo total (ou a prateleira para o que já tinha) grava o total em `quantidade` com os saldos iguais —
// as telas mostravam a gravada ("10 PC") num lançamento que não mexeu em nada. Agora "0"; a transferência (parada também) continua com a movida.
describe('Etapa 296 (Fase 5): o Ajuste que não muda o total', () => {
  const PARADOS = [
    { id: 12, tipo: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 },
    { id: 11, tipo: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 10, saldo_posterior: 10 },
  ].map((m) => ({ ...MOVS[0], ...m }));
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: PARADOS });
      if (url === '/almoxarifado/materiais/5/extrato') {
        return Promise.resolve({ data: { material: MATERIAL, saldos_localizacao: [], movimentacoes: PARADOS, reservas: [] } });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('tela Movimentações: o Ajuste parado "0 PC"; a transferência "4 PC"', async () => {
    await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
    const [aj, tr] = linhas('.almox-table tbody tr');
    expect(aj.querySelectorAll('td')[3].textContent).toMatch(/^0 PC/);
    expect(tr.querySelectorAll('td')[3].textContent).toMatch(/^4 PC/);
  });

  test('extrato do material: o Ajuste parado "0 PC"; a transferência "4 PC"', async () => {
    await act(async () => { root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />); });
    const [aj, tr] = linhas('tbody tr').slice(-2);
    expect(aj.querySelectorAll('td')[2].textContent).toMatch(/^0 PC/);
    expect(tr.querySelectorAll('td')[2].textContent).toMatch(/^4 PC/);
  });
});

// Etapa 300 (D (298) 2, RN-300.01, B1704): o ESTORNO do Ajuste parado copia o total (10) e tambem fica parado — as telas mostravam "10 PC". O
// servidor manda `tipo_original` (o tipo do movimento estornado); a régua conta o estorno de AJUSTE/AJUSTE_INVENTARIO parado como o proprio: 0. O
// estorno da transferência parada continua com a movida; o estorno sem original achado, com a gravada.
describe('Etapa 300: o estorno do Ajuste que não mudou o total', () => {
  const ESTORNOS = [
    { id: 23, tipo: 'ESTORNO', tipo_original: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 },
    { id: 22, tipo: 'ESTORNO', tipo_original: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 10, saldo_posterior: 10 },
    { id: 21, tipo: 'ESTORNO', tipo_original: null, quantidade: 6, saldo_anterior: 10, saldo_posterior: 10 },
  ].map((m) => ({ ...MOVS[0], ...m }));
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: ESTORNOS });
      if (url === '/almoxarifado/materiais/5/extrato') {
        return Promise.resolve({ data: { material: MATERIAL, saldos_localizacao: [], movimentacoes: ESTORNOS, reservas: [] } });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('tela Movimentações: o estorno do Ajuste parado "0 PC"; o da transferência "4 PC"; sem original, "6 PC"', async () => {
    await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
    const [aj, tr, sem] = linhas('.almox-table tbody tr');
    expect(aj.querySelectorAll('td')[3].textContent).toMatch(/^0 PC/);
    expect(tr.querySelectorAll('td')[3].textContent).toMatch(/^4 PC/);
    expect(sem.querySelectorAll('td')[3].textContent).toMatch(/^6 PC/);
  });

  test('extrato do material: o estorno do Ajuste parado "0 PC"; o da transferência "4 PC"; sem original, "6 PC"', async () => {
    await act(async () => { root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />); });
    const [aj, tr, sem] = linhas('tbody tr').slice(-3);
    expect(aj.querySelectorAll('td')[2].textContent).toMatch(/^0 PC/);
    expect(tr.querySelectorAll('td')[2].textContent).toMatch(/^4 PC/);
    expect(sem.querySelectorAll('td')[2].textContent).toMatch(/^6 PC/);
  });
});
