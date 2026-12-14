/**
 * Etapa 358 (T2/T4, C411; RN-358.03, B1769/B1770) — as listas de Contas a pagar e a receber mostram a situacao que o servidor calcula.
 *
 * O selo, o cartao "Vencido", o cartao "Pendente"/"A Receber" e a coluna Status da planilha seguem `situacao` (a conta pendente com
 * vencimento antes do hoje de Brasilia vem `situacao: 'vencido'` e `status: 'pendente'`). Sem `situacao` (servidor antigo), o status, como antes.
 * O filtro "Vencido" manda `status=vencido` ao servidor (que filtra pela situacao — financeiroContasVencidas.api.test.js).
 * O `api` simulado na fronteira HTTP (o molde da Etapa164FrotasFinanceiro.test.js).
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import Financeiro from './Financeiro';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));

const { exportToExcel } = require('../utils/exportExcel');

global.IS_REACT_ACT_ENVIRONMENT = true;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGAR = [
  { id: 1, descricao: 'ATRASADA 358', fornecedor: 'F', valor: 100, data_vencimento: '2026-12-13', status: 'pendente', situacao: 'vencido' },
  { id: 2, descricao: 'EM DIA 358', fornecedor: 'F', valor: 30, data_vencimento: '2026-12-20', status: 'pendente', situacao: 'pendente' },
  { id: 3, descricao: 'PAGA 358', fornecedor: 'F', valor: 7, data_vencimento: '2026-12-01', status: 'pago', situacao: 'pago' },
];
const RECEBER = [
  { id: 4, descricao: 'REC ATRASADA 358', cliente: 'C', valor: 200, data_vencimento: '2026-12-10', status: 'pendente', situacao: 'vencido' },
  { id: 5, descricao: 'REC EM DIA 358', cliente: 'C', valor: 50, data_vencimento: '2026-12-31', status: 'pendente', situacao: 'pendente' },
];

describe('[RN-358.03] Contas a pagar e a receber: a vencida na lista, nos cartoes e na planilha', () => {
  let container; let root;
  beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
  beforeEach(() => {
    api.get.mockReset();
    exportToExcel.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  async function montar(rota) {
    await act(async () => { root.render(<MemoryRouter initialEntries={[rota]}><Financeiro /></MemoryRouter>); });
    // espera pela condicao (a primeira linha da tabela), nunca por um tempo fixo
    const fim = Date.now() + 3000;
    while (Date.now() < fim && !container.querySelector('tbody tr td strong')) await act(async () => { await pausa(20); });
  }
  const seloDe = (descricao) => {
    const tr = [...container.querySelectorAll('tbody tr')].find((l) => l.textContent.includes(descricao));
    return tr && tr.querySelector('.status-badge').textContent.trim();
  };
  const cartao = (rotulo) => {
    const c = [...container.querySelectorAll('.summary-card')].find((x) => x.querySelector('.summary-label').textContent === rotulo);
    return c && c.querySelector('.summary-value').textContent.replace(/\s/g, ' ');
  };

  test('contas a pagar: o selo "vencido" na atrasada, os cartoes Pendente e Vencido separados, e a planilha com a situacao', async () => {
    api.get.mockImplementation((url) => Promise.resolve({ data: url.includes('contas-pagar') ? PAGAR : [] }));
    await montar('/financeiro/contas-pagar');
    expect(seloDe('ATRASADA 358')).toBe('vencido'); // antes: "pendente"
    expect(seloDe('EM DIA 358')).toBe('pendente');
    expect(seloDe('PAGA 358')).toBe('pago');
    expect(cartao('Vencido')).toBe('R$ 100,00'); // antes: R$ 0,00 sempre
    expect(cartao('Pendente')).toBe('R$ 30,00'); // antes: R$ 130,00 (a atrasada contava aqui)
    expect(cartao('Pago')).toBe('R$ 7,00');
    const botao = [...container.querySelectorAll('button')].find((b) => /Exportar Excel/.test(b.textContent));
    await act(async () => { botao.click(); });
    const [dados] = exportToExcel.mock.calls[0];
    expect(dados.map((d) => d.Status)).toEqual(['vencido', 'pendente', 'pago']);
  });

  test('contas a receber: o mesmo, com o cartao A Receber', async () => {
    api.get.mockImplementation((url) => Promise.resolve({ data: url.includes('contas-receber') ? RECEBER : [] }));
    await montar('/financeiro/contas-receber');
    expect(seloDe('REC ATRASADA 358')).toBe('vencido');
    expect(seloDe('REC EM DIA 358')).toBe('pendente');
    expect(cartao('Vencido')).toBe('R$ 200,00');
    expect(cartao('A Receber')).toBe('R$ 50,00');
  });

  test('sem `situacao` (servidor antigo): o status gravado, como antes', async () => {
    api.get.mockImplementation((url) => Promise.resolve({ data: url.includes('contas-pagar')
      ? [{ id: 9, descricao: 'ANTIGA 358', fornecedor: 'F', valor: 5, data_vencimento: '2026-01-01', status: 'pendente' }] : [] }));
    await montar('/financeiro/contas-pagar');
    expect(seloDe('ANTIGA 358')).toBe('pendente');
    expect(cartao('Pendente')).toBe('R$ 5,00');
  });

  test('[RN-358.02] o filtro "Vencido" pede status=vencido ao servidor e mostra o que ele devolve', async () => {
    api.get.mockImplementation((url, cfg) => Promise.resolve({ data: url.includes('contas-pagar')
      ? (cfg?.params?.status === 'vencido' ? [PAGAR[0]] : PAGAR) : [] }));
    await montar('/financeiro/contas-pagar');
    expect(seloDe('EM DIA 358')).toBe('pendente');
    const select = [...container.querySelectorAll('select.filter-select')].find((s) => [...s.options].some((o) => o.value === 'vencido'));
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(select, 'vencido');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const fim = Date.now() + 3000;
    while (Date.now() < fim && seloDe('EM DIA 358')) await act(async () => { await pausa(20); });
    expect(api.get).toHaveBeenLastCalledWith('/financeiro/contas-pagar', { params: expect.objectContaining({ status: 'vencido' }) });
    expect(seloDe('EM DIA 358')).toBeUndefined();
    expect(seloDe('ATRASADA 358')).toBe('vencido');
    expect(cartao('Vencido')).toBe('R$ 100,00');
  });
});
