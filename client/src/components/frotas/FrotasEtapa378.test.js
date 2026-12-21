/**
 * Etapa 378 (Frota) — o filtro por veiculo e periodo no Checklist Diario e em Multas, e a planilha de um veiculo so (nos Relatorios).
 * So a fronteira HTTP (`api`) e mockada. Molde: FrotasEtapa376.test.js.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa378 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { FrotasMultas, FrotasChecklists, filtrosDoEndereco } from './FrotasEntityPage';
import FrotasRelatorios from './FrotasRelatorios';
import { ENTITY_CONFIGS } from './frotasEntityConfigs';
import { toast } from 'react-toastify';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
const mockAuth = { user: { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] }, refreshUser: jest.fn(), logout: () => {} };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const VEICULOS = [{ id: 5, placa: 'AAA0378' }, { id: 6, placa: 'BBB0378' }];
const URL_PLANILHA = '/frotas/exportar.xlsx';
let respostas;
let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  respostas = { '/frotas/veiculos': VEICULOS, [URL_PLANILHA]: new Blob(['x']) };
  api.get.mockImplementation((url, opc) => {
    const r = respostas[url];
    return typeof r === 'function' ? r(opc?.params || {}) : Promise.resolve({ data: r ?? [], headers: {} });
  });
  window.URL.createObjectURL = jest.fn(() => 'blob:x');
  window.URL.revokeObjectURL = jest.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperar = async () => { for (let i = 0; i < 4; i += 1) await act(async () => {}); };
async function abrir(rota) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route path="/frota/multas" element={<FrotasMultas />} />
          <Route path="/frota/checklists" element={<FrotasChecklists />} />
          <Route path="/frota/relatorios" element={<FrotasRelatorios />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await esperar();
}
const porTexto = (sel, t) => [...container.querySelectorAll(sel)].find((e) => e.textContent.trim() === t);
const clicar = async (el) => {
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
  await esperar();
};
const mudar = async (el, valor) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  await esperar();
};
const pedidos = (url) => api.get.mock.calls.filter((c) => c[0] === url).map((c) => c[1]?.params);
const ultimo = (url) => pedidos(url).slice(-1)[0];
const datas = () => [...container.querySelectorAll('input[type="date"]')];
const veiculo = () => container.querySelector('select[aria-label="Filtrar por veículo"]');
const veiculoDaPlanilha = () => container.querySelector('select[aria-label="Veículo da planilha"]');
const aviso = () => container.querySelector('[data-testid="periodo-invertido"]');

test('RN-378.01/02 Checklist e Multas: veiculo e periodo vao ao servidor; Limpar filtros volta tudo', async () => {
  for (const [rota, linha] of [
    ['checklists', { id: 1, veiculo_id: 5, placa: 'AAA0378', data_checklist: '2026-12-01', tipo_registro: 'saida' }],
    ['multas', { id: 1, veiculo_id: 5, placa: 'AAA0378', data_infracao: '2026-12-01', valor: 10 }]]) {
    const url = `/frotas/${rota}`;
    respostas[url] = [linha];
    await abrir(`/frota/${rota}`);
    expect(ultimo(url)).toEqual({});
    expect([...veiculo().options].map((o) => o.textContent)).toEqual(['Todos os veículos', 'AAA0378', 'BBB0378']);
    await mudar(veiculo(), '5');
    await mudar(datas()[0], '2026-12-01');
    await mudar(datas()[1], '2026-12-31');
    expect(ultimo(url)).toEqual({ veiculo_id: '5', data_inicio: '2026-12-01', data_fim: '2026-12-31' });
    await clicar(porTexto('button', 'Limpar filtros'));
    expect(ultimo(url)).toEqual({});
    expect([veiculo().value, datas()[0].value, porTexto('button', 'Limpar filtros')]).toEqual(['', '', undefined]);
    act(() => root.unmount());
    root = createRoot(container);
  }
});

test('RN-378.02 Multas: o veiculo e o periodo somam com o Status; periodo invertido avisa e nao busca', async () => {
  respostas['/frotas/multas'] = [];
  await abrir('/frota/multas');
  const status = [...container.querySelectorAll('select')].find((s) => s !== veiculo());
  await mudar(status, 'pendente');
  await mudar(veiculo(), '6');
  expect(ultimo('/frotas/multas')).toEqual({ status_pagamento: 'pendente', veiculo_id: '6' });
  const antes = pedidos('/frotas/multas').length;
  await mudar(datas()[0], '2026-12-31');
  await mudar(datas()[1], '2026-12-01');
  expect(aviso().textContent).toBe('A data inicial (31/12/2026) é depois da data final (01/12/2026). Corrija o período.');
  expect(pedidos('/frotas/multas').length).toBe(antes + 1); // a inicial sozinha buscou; a final invertida, nao
});

test('RN-378.01/02 o endereco liga o filtro no Checklist e em Multas', () => {
  for (const e of ['checklists', 'multas']) {
    expect(filtrosDoEndereco(ENTITY_CONFIGS[e], '?veiculo_id=5&data_inicio=2026-12-01&data_fim=2026-12-31'))
      .toEqual({ veiculo_id: '5', data_inicio: '2026-12-01', data_fim: '2026-12-31' });
  }
});

test('RN-378.03 Relatorios: a planilha de um veiculo so, com o periodo; Todos os veiculos volta a planilha inteira', async () => {
  await abrir('/frota/relatorios');
  expect([...veiculoDaPlanilha().options].map((o) => o.textContent)).toEqual(['Todos os veículos', 'AAA0378', 'BBB0378']);
  const custosAntes = pedidos('/frotas/relatorios/custos-por-veiculo').length;
  await mudar(veiculoDaPlanilha(), '6');
  expect(pedidos('/frotas/relatorios/custos-por-veiculo').length).toBe(custosAntes); // so a planilha: as tabelas nao mudam
  await mudar(datas()[0], '2026-12-01');
  await clicar(porTexto('button', 'Exportar planilha'));
  expect(ultimo(URL_PLANILHA)).toEqual({ data_inicio: '2026-12-01', veiculo_id: '6' });
  await mudar(veiculoDaPlanilha(), '');
  await clicar(porTexto('button', 'Exportar planilha'));
  expect(ultimo(URL_PLANILHA)).toEqual({ data_inicio: '2026-12-01' });
  expect(toast.error).not.toHaveBeenCalled();
});
