/**
 * Frota Etapa 12 (E15, RN-F12.08) — Relatorios com o periodo invertido: aviso, nao pede, Exportar nao baixa.
 * Contrato congelado: docs/superpowers/plans/2026-11-30-frotas-etapa12-km-datas-e-cep-conferidos.md. So a fronteira HTTP e mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa12 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import FrotasRelatorios, { avisoDoPeriodoInvertido } from './FrotasRelatorios';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const URL_CUSTO = '/frotas/relatorios/custos-por-veiculo';
const URL_CONSUMO = '/frotas/relatorios/consumo';
const URL_PLANILHA = '/frotas/exportar.xlsx';
const AVISO = 'A data inicial (30/11/2026) é depois da data final (01/11/2026). Corrija o período.';
const CARRO = {
  id: 1, placa: 'ABC1D23', modelo: 'Strada', setor_responsavel: 'Comercial',
  custo_manutencao: 100, custo_combustivel: 200, custo_multas: 0, custo_total: 300, km_atual: 1800, tipo_medicao: 'km',
};

let container; let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === URL_CUSTO) return Promise.resolve({ data: [CARRO] });
    if (url === URL_PLANILHA) return Promise.resolve({ data: new Blob(['x']), headers: {} });
    return Promise.resolve({ data: [] });
  });
  window.URL.createObjectURL = jest.fn(() => 'blob:x');
  window.URL.revokeObjectURL = jest.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

const limpo = (s) => (s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const aviso = () => container.querySelector('[data-testid="periodo-invertido"]');
const periodoAplicado = () => limpo(container.querySelector('[data-testid="periodo-aplicado"]').textContent);
const chamadas = (url) => api.get.mock.calls.filter(([u]) => u === url);
const botao = (rotulo) => [...container.querySelectorAll('button')].find((b) => limpo(b.textContent).includes(rotulo));

async function render() {
  await act(async () => { root.render(<MemoryRouter><FrotasRelatorios /></MemoryRouter>); });
}
async function setarData(i, valor) {
  const el = container.querySelectorAll('input[type="date"]')[i];
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function clicar(b) { await act(async () => { b.click(); }); }

test('RN-F12.08 avisoDoPeriodoInvertido: so com as duas datas e a inicial depois da final; o mesmo dia vale', () => {
  expect(avisoDoPeriodoInvertido({ data_inicio: '2026-11-30', data_fim: '2026-11-01' })).toBe(AVISO);
  expect(avisoDoPeriodoInvertido({ data_inicio: '2026-11-01', data_fim: '2026-11-01' })).toBe('');
  expect(avisoDoPeriodoInvertido({ data_inicio: '2026-11-01', data_fim: '2026-11-30' })).toBe('');
  expect(avisoDoPeriodoInvertido({ data_inicio: '2026-11-30', data_fim: '' })).toBe('');
  expect(avisoDoPeriodoInvertido({ data_inicio: '', data_fim: '2026-11-01' })).toBe('');
  expect(avisoDoPeriodoInvertido({})).toBe('');
});

test('RN-F12.08 periodo invertido: aviso literal, nao pede os relatorios, tabela e periodo ficam os do ultimo aplicado', async () => {
  await render();
  await setarData(0, '2026-11-30');
  expect(aviso()).toBeNull(); // so a inicial: vale
  expect(periodoAplicado()).toBe('Período: a partir de 30/11/2026');
  const custoAntes = chamadas(URL_CUSTO).length;
  const consumoAntes = chamadas(URL_CONSUMO).length;

  await setarData(1, '2026-11-01');
  expect(limpo(aviso().textContent)).toBe(AVISO);
  expect(aviso().getAttribute('role')).toBe('alert');
  expect(chamadas(URL_CUSTO).length).toBe(custoAntes);
  expect(chamadas(URL_CONSUMO).length).toBe(consumoAntes);
  expect(periodoAplicado()).toBe('Período: a partir de 30/11/2026');
  expect(limpo(container.textContent)).toContain('ABC1D23'); // a tabela de antes continua

  // Filtrar e Atualizar tambem nao pedem
  await clicar(botao('Filtrar período'));
  await clicar(botao('Atualizar'));
  expect(chamadas(URL_CUSTO).length).toBe(custoAntes);

  // corrigiu: o aviso some e carrega com o periodo novo
  await setarData(1, '2026-12-15');
  expect(aviso()).toBeNull();
  expect(chamadas(URL_CUSTO).length).toBe(custoAntes + 1);
  expect(chamadas(URL_CUSTO).slice(-1)[0][1]).toEqual({ params: { data_inicio: '2026-11-30', data_fim: '2026-12-15' } });
  expect(periodoAplicado()).toBe('Período: 30/11/2026 a 15/12/2026');
});

test('RN-F12.08 Exportar planilha com o periodo invertido: aviso vermelho e nao baixa; corrigido, baixa', async () => {
  await render();
  await setarData(0, '2026-11-30');
  await setarData(1, '2026-11-01');
  await clicar(botao('Exportar planilha'));
  expect(toast.error).toHaveBeenCalledWith(AVISO);
  expect(chamadas(URL_PLANILHA).length).toBe(0);

  await setarData(1, '2026-11-30'); // o mesmo dia vale
  await clicar(botao('Exportar planilha'));
  expect(chamadas(URL_PLANILHA).length).toBe(1);
  expect(chamadas(URL_PLANILHA)[0][1].params).toEqual({ data_inicio: '2026-11-30', data_fim: '2026-11-30' });
});
