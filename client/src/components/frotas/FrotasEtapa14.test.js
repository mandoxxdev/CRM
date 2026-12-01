/**
 * Frota Etapa 14 — a tela das Manutencoes: coluna Status com os nomes (RN-F14.10) e os avisos do veiculo ao salvar e excluir
 * (RN-F14.09/12). Contrato: docs/superpowers/plans/2026-12-01-frotas-etapa14-fim-da-manutencao.md. So a fronteira HTTP (`api`) e mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa14 --watchAll=false </dev/null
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

describe('RN-F14.10 Status da manutencao na lista e no formulario', () => {
  test('a lista tem a coluna Status com os nomes; valor fora da lista aparece como gravado', async () => {
    linhas = [
      { ...MANUT, id: 1, status: 'em_andamento' }, { ...MANUT, id: 2, status: 'agendada' },
      { ...MANUT, id: 3, status: 'concluida' }, { ...MANUT, id: 4, status: 'antigo' },
    ];
    await abrir();
    const i = indiceDaColuna('Status');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(celulas(i)).toEqual(['Em andamento', 'Planejada', 'Concluída', 'antigo']);
  });

  test('o select do formulario mostra Planejada, Em andamento, Concluída (valores gravados iguais)', async () => {
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    const opcoes = [...campo('Status').querySelectorAll('option')].map((o) => [o.value, o.textContent]);
    expect(opcoes).toEqual([['', 'Selecione...'], ['agendada', 'Planejada'], ['em_andamento', 'Em andamento'], ['concluida', 'Concluída']]);
    expect(campo('Status').value).toBe('em_andamento');
  });
});

describe('RN-F14.09/12 avisos do veiculo', () => {
  test('concluir pela edicao: "Registro atualizado" e o aviso de que o veiculo voltou para Ativo', async () => {
    api.put.mockResolvedValue({ data: { ...MANUT, status: 'concluida', veiculos_alterados: [{ id: 1, placa: 'STA0001', status: 'ativo' }], veiculos_mantidos: [] } });
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    escolher(campo('Status'), 'concluida');
    await salvar();
    expect(api.put.mock.calls[0][1].status).toBe('concluida');
    expect(toast.success).toHaveBeenCalledWith('Registro atualizado');
    expect(toast.info).toHaveBeenCalledWith(MSG_VOLTOU);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  test('outra em andamento segura: aviso de que continua em manutencao', async () => {
    api.put.mockResolvedValue({ data: { ...MANUT, status: 'concluida', veiculos_alterados: [], veiculos_mantidos: [{ id: 1, placa: 'STA0001' }] } });
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    escolher(campo('Status'), 'concluida');
    await salvar();
    expect(toast.success).toHaveBeenCalledWith('Registro atualizado');
    expect(toast.warning).toHaveBeenCalledWith(MSG_CONTINUA);
    expect(toast.info).not.toHaveBeenCalled();
  });

  test('nova manutencao em andamento: "Registro criado" e o aviso de que entrou em manutencao', async () => {
    api.post.mockResolvedValue({ data: { ...MANUT, veiculos_alterados: [{ id: 1, placa: 'STA0001', status: 'manutencao' }], veiculos_mantidos: [] } });
    await abrir();
    const novo = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Manutenção'));
    await clicar(novo);
    escolher(campo('Veículo *'), '1');
    const desc = campo('Descrição *');
    act(() => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(desc, 'Freio');
      desc.dispatchEvent(new Event('input', { bubbles: true }));
    });
    escolher(campo('Status'), 'em_andamento');
    await salvar();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Registro criado');
    expect(toast.info).toHaveBeenCalledWith(MSG_ENTROU);
  });

  test('excluir a em andamento: "Registro excluído" e o aviso de que voltou para Ativo', async () => {
    api.delete.mockResolvedValue({ data: { success: true, veiculos_alterados: [{ id: 1, placa: 'STA0001', status: 'ativo' }], veiculos_mantidos: [] } });
    await abrir();
    await clicar(container.querySelector('.frotas-action-btn.danger'));
    expect(api.delete).toHaveBeenCalledWith('/frotas/manutencoes/7');
    expect(toast.success).toHaveBeenCalledWith('Registro excluído');
    expect(toast.info).toHaveBeenCalledWith(MSG_VOLTOU);
  });

  test('nada mudou: so o "Registro atualizado", sem aviso; resposta sem as listas tambem nao quebra', async () => {
    api.put.mockResolvedValueOnce({ data: { ...MANUT, veiculos_alterados: [], veiculos_mantidos: [] } });
    api.put.mockResolvedValueOnce({ data: { ...MANUT } });
    await abrir();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    await salvar();
    await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
    await salvar();
    expect(toast.success).toHaveBeenCalledTimes(2);
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
