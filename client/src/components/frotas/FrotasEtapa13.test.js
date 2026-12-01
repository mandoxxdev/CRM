/**
 * Frota Etapa 13 — a tela: o cadastro do veiculo manda o Status que leu (C29, RN-F13.10) e, no 409 LEITURA_MUDOU, o Status nao mexido
 * passa a mostrar o de agora e o mexido fica como o gestor escolheu. Contrato:
 * docs/superpowers/plans/2026-12-01-frotas-etapa13-status-do-cadastro.md. So a fronteira HTTP (`api`) e mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa13 --watchAll=false </dev/null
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
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] }, logout: jest.fn() }),
}));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const CARRO = {
  id: 1, placa: 'STA0001', marca: 'Fiat', modelo: 'Strada', km_atual: 1800, horimetro_atual: 0, tipo_medicao: 'km', cor: 'branco',
  status: 'ativo', combustivel: 'diesel',
};
const MSG_STATUS = 'O status deste veículo mudou para Manutenção enquanto o cadastro estava aberto. Confira e salve de novo.';
const MSG_KM = 'O KM atual deste veículo mudou para 2.500 km enquanto o cadastro estava aberto. Confira o número e salve de novo.';
const conflito = (error, atuais) => ({ response: { status: 409, data: { error, code: 'LEITURA_MUDOU', leituras_atuais: atuais } } });

let container;
let root;
let linha;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  linha = { ...CARRO };
  fetchFrotasMeta.mockResolvedValue({ statusVeiculo: ['ativo', 'manutencao', 'inativo', 'vendido'], combustiveis: ['diesel'] });
  api.get.mockImplementation((url) => {
    if (url === '/frotas/veiculos') return Promise.resolve({ data: [linha] });
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: {} });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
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
function digitar(el, valor) {
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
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
async function abrirEdicao() {
  await act(async () => { root.render(<MemoryRouter><FrotasEntityPage entityKey="veiculos" /></MemoryRouter>); });
  await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
}

describe('RN-F13.10 o cadastro do veiculo manda o Status que leu', () => {
  test('o PUT leva leituras_lidas.status com o Status da linha aberta', async () => {
    linha = { ...CARRO, status: 'manutencao' };
    await abrirEdicao();
    expect(campo('Status').value).toBe('manutencao');
    digitar(campo('Cor'), 'azul');
    await salvar();
    expect(api.put).toHaveBeenCalledTimes(1);
    const corpo = api.put.mock.calls[0][1];
    expect(corpo.leituras_lidas).toEqual({ km_atual: 1800, horimetro_atual: 0, status: 'manutencao' });
    expect(corpo.status).toBe('manutencao');
  });

  test('linha com Status nulo abre como ativo e o lido vai ativo', async () => {
    linha = { ...CARRO, status: null };
    await abrirEdicao();
    expect(campo('Status').value).toBe('ativo');
    await salvar();
    expect(api.put.mock.calls[0][1].leituras_lidas.status).toBe('ativo');
  });

  test('409 do Status com o Status mexido: toast literal, a janela fica com a escolha do gestor; salvar de novo leva o lido novo', async () => {
    api.put.mockRejectedValueOnce(conflito(MSG_STATUS, { km_atual: 1800, horimetro_atual: 0, status: 'manutencao' }));
    await abrirEdicao();
    escolher(campo('Status'), 'inativo');
    await salvar();
    expect(toast.error).toHaveBeenCalledWith(MSG_STATUS);
    expect(container.querySelector('form')).not.toBeNull();
    expect(campo('Status').value).toBe('inativo');
    await salvar();
    expect(api.put).toHaveBeenCalledTimes(2);
    const corpo = api.put.mock.calls[1][1];
    expect(corpo.leituras_lidas).toEqual({ km_atual: 1800, horimetro_atual: 0, status: 'manutencao' });
    expect(corpo.status).toBe('inativo');
  });

  test('409 do km com o Status nao mexido e mudado no meio: o Status passa a mostrar o de agora e nao volta na segunda gravacao', async () => {
    api.put.mockRejectedValueOnce(conflito(MSG_KM, { km_atual: 2500, horimetro_atual: 0, status: 'manutencao' }));
    await abrirEdicao();
    digitar(campo('KM Atual'), '1900');
    await salvar();
    expect(toast.error).toHaveBeenCalledWith(MSG_KM);
    expect(campo('Status').value).toBe('manutencao');
    expect(campo('KM Atual').value).toBe('1900');
    await salvar();
    const corpo = api.put.mock.calls[1][1];
    expect(corpo.leituras_lidas).toEqual({ km_atual: 2500, horimetro_atual: 0, status: 'manutencao' });
    expect(corpo.status).toBe('manutencao');
    expect(Number(corpo.km_atual)).toBe(1900);
  });
});
