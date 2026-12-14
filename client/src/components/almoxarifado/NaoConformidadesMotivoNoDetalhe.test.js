/**
 * Etapa 353 (b) — o motivo da lista no documento da não conformidade (RN-353.05). O "documento" é o painel de detalhes da linha (não há PDF da
 * NC); o servidor lê o motivo do lançamento da liberação e manda `motivo_da_lista` (nome ou null). A tela só mostra.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa353-motivo-da-lista-nas-devolucoes-e-na-nc.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/NaoConformidadesMotivoNoDetalhe --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import NaoConformidadesAlmoxarifado from './NaoConformidadesAlmoxarifado';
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
    perfil: 'QUALIDADE', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));

const NC = {
  id: 9, numero: 'NC-2026-0009', origem: 'INSPECAO', referencia_tipo: 'INSPECAO', referencia_id: 3, tipo: 'DIMENSIONAL',
  status: 'DECIDIDA', material_id: 11, material_codigo: 'ALM-0011', material_nome: 'Flange 2pol', aberto_automaticamente: 1,
  quantidade_esperada: null, quantidade_recebida: null, divergencia: null, descricao: 'Inspeção reprovou 3', decisao: 'ACEITAR_SOB_DESVIO',
  justificativa: 'laudo anexo', execucao_estado: 'NAO_SE_APLICA', created_at: '2026-12-14 10:00:00', updated_at: '2026-12-14 10:00:00',
  motivo_da_lista_id: 5, motivo_da_lista: 'Laudo aprovado',
};

let container; let root;
let ncs;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  ncs = [NC];
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/nao-conformidades') return Promise.resolve({ data: { itens: ncs } });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperar = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
async function abrirDetalhe(id) {
  await act(async () => { root.render(<MemoryRouter><NaoConformidadesAlmoxarifado /></MemoryRouter>); });
  await esperar();
  // a tela abre em "Abertas"; os documentos decididos aparecem com o filtro de status vazio
  const status = [...container.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'DECIDIDA'));
  if (status && status.value !== '') {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    act(() => { setter.call(status, ''); status.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperar();
  }
  const botao = [...container.querySelectorAll('button')].find((b) => b.title === 'Detalhes e anexos');
  expect(botao).toBeTruthy();
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperar();
  return container.querySelector(`[data-testid="nc-detalhe-${id}"]`);
}

describe('Não Conformidades — o motivo da lista no painel de detalhes (RN-353.05)', () => {
  test('com motivo da lista: "Motivo da lista: <nome>" logo depois da justificativa da decisão', async () => {
    const painel = await abrirDetalhe(9);
    expect(painel).toBeTruthy();
    const linhas = [...painel.querySelectorAll('p')].map((p) => p.textContent);
    const iJust = linhas.indexOf('Justificativa da decisão: laudo anexo');
    expect(iJust).toBeGreaterThanOrEqual(0);
    expect(linhas[iJust + 1]).toBe('Motivo da lista: Laudo aprovado');
  });

  test('sem motivo da lista (null ou ausente): a linha não aparece e o resto do painel continua', async () => {
    ncs = [{ ...NC, motivo_da_lista_id: null, motivo_da_lista: null }];
    let painel = await abrirDetalhe(9);
    expect(painel.textContent).toContain('Justificativa da decisão: laudo anexo');
    expect(painel.textContent).not.toContain('Motivo da lista');
    act(() => root.unmount());
    root = createRoot(container);
    const { motivo_da_lista: _a, motivo_da_lista_id: _b, ...semCampos } = NC;
    ncs = [semCampos];
    painel = await abrirDetalhe(9);
    expect(painel.textContent).toContain('Descrição: Inspeção reprovou 3');
    expect(painel.textContent).not.toContain('Motivo da lista');
  });
});
