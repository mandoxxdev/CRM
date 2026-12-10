/**
 * Etapa 327 (Frota D21) — o status da manutencao na tela: o gravado fora da lista aparece no select com aviso e salvar sem mexer o
 * mantem (RN-327.05); a recusa do servidor aparece como veio (RN-327.01). So a fronteira HTTP (`api`) e mockada.
 * Plano: docs/superpowers/plans/2026-12-10-frotas-etapa327-status-da-manutencao.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasStatusDaManutencao --watchAll=false </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import FrotasEntityPage from './FrotasEntityPage';
import api from '../../services/api';
import { fetchFrotasMeta } from '../../utils/frotasApi';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), defaults: {} },
}));
jest.mock('../../utils/frotasApi', () => ({
  ...jest.requireActual('../../utils/frotasApi'),
  fetchFrotasMeta: jest.fn(),
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] }, logout: jest.fn() }),
}));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const CARRO = { id: 1, placa: 'STA0001', marca: 'Fiat', modelo: 'Strada', km_atual: 1800, status: 'manutencao' };
const MANUT = {
  id: 7, veiculo_id: 1, placa: 'STA0001', tipo: 'corretiva', descricao: 'Freio', oficina: 'Oficina X', custo: 100,
  data_manutencao: '2026-12-01', status: 'em_andamento',
};
const MSG_VOLTOU = 'O veículo STA0001 voltou para Ativo.';
const MSG_ENTROU = 'O veículo STA0001 entrou em manutenção.';
const MSG_CONTINUA = 'O veículo STA0001 continua em manutenção: há outra manutenção em andamento dele.';

let container;
let root;
let linhas;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  linhas = [{ ...MANUT }];
  fetchFrotasMeta.mockResolvedValue({ tiposManutencao: ['preventiva', 'corretiva'], statusVeiculo: ['ativo', 'manutencao'] });
  api.get.mockImplementation((url) => {
    if (url === '/frotas/manutencoes') return Promise.resolve({ data: linhas });
    if (url === '/frotas/veiculos') return Promise.resolve({ data: [CARRO] });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  window.confirm = jest.fn(() => true);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

function campo(rotulo) {
  const grupo = [...container.querySelectorAll('.frotas-form-group')].find((g) => g.querySelector('label')?.textContent.trim() === rotulo);
  if (!grupo) throw new Error(`campo ${rotulo} nao encontrado`);
  return grupo.querySelector('input, select, textarea');
}
function escolher(el, valor) {
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
const clicar = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }); };
const salvar = async () => {
  await act(async () => {
    container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
};
const abrir = async (entityKey = 'manutencoes') => {
  await act(async () => { root.render(<MemoryRouter><FrotasEntityPage entityKey={entityKey} /></MemoryRouter>); });
};
const indiceDaColuna = (rotulo) => [...container.querySelectorAll('thead th')].findIndex((th) => th.textContent.trim() === rotulo);
const celulas = (i) => [...container.querySelectorAll('tbody tr')].map((tr) => tr.querySelectorAll('td')[i]?.textContent.trim());

const AVISO = 'Status gravado fora da lista: "Finalizada". Escolha Planejada, Em andamento ou Concluída; sem mexer, ele fica como está.';
const MSG = 'Status da manutenção inválido. Use agendada (Planejada), em_andamento (Em andamento) ou concluida (Concluída).';
const avisoDoStatus = () => {
  const grupo = campo('Status').closest('.frotas-form-group');
  return grupo.querySelector('.frotas-aviso-campo')?.textContent || null;
};

describe('RN-327.05 status gravado fora da lista', () => {
  test('o select mostra o gravado como opcao "(fora da lista)", com o aviso; salvar sem mexer manda o gravado', async () => {
    linhas = [{ ...MANUT, status: 'Finalizada' }];
    api.put.mockResolvedValue({ data: { ...MANUT, status: 'Finalizada', veiculos_alterados: [], veiculos_mantidos: [] } });
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    const opcoes = [...campo('Status').querySelectorAll('option')].map((o) => [o.value, o.textContent]);
    expect(opcoes).toEqual([['', 'Selecione...'], ['agendada', 'Planejada'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída'],
      ['Finalizada', 'Finalizada (fora da lista)']]);
    expect(campo('Status').value).toBe('Finalizada');
    expect(avisoDoStatus()).toBe(AVISO);
    await salvar();
    expect(api.put.mock.calls[0][1].status).toBe('Finalizada');
    expect(toast.success).toHaveBeenCalledWith('Registro atualizado');
  });

  test('escolher um da lista tira a opcao antiga e o aviso; status da lista nao tem aviso nem opcao a mais', async () => {
    linhas = [{ ...MANUT, status: 'Finalizada' }];
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    expect(avisoDoStatus()).toBe(AVISO);
    escolher(campo('Status'), 'concluida');
    expect(avisoDoStatus()).toBeNull();
    expect([...campo('Status').querySelectorAll('option')].map((o) => o.value)).toEqual(['', 'agendada', 'em_andamento', 'concluida']);
    expect(campo('Status').value).toBe('concluida');
  });

  test('a recusa do servidor aparece com a frase dele', async () => {
    api.put.mockRejectedValue({ response: { status: 400, data: { error: MSG, code: 'STATUS_MANUTENCAO_INVALIDO' } } });
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    expect(avisoDoStatus()).toBeNull();
    await salvar();
    expect(toast.error).toHaveBeenCalledWith(MSG);
  });
});
