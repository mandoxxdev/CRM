/**
 * Etapa 357 (Frota) — telas: a pergunta do km/horimetro menor nas telas do gestor (B36/D10) e o campo do consumo esperado da
 * maquina (D12). So a fronteira HTTP (`api`) e mockada.
 *
 *   RN-357.06  Novo Abastecimento/Viagem/Manutencao: o 409 KM_MENOR_QUE_ATUAL (ou HORIMETRO_) mostra o aviso no formulario com o
 *              "Confirmar mesmo assim" (sem toast de erro); confirmar reenvia com confirmar_km_menor: true e fecha; mexer no
 *              formulario desfaz a pergunta; na edicao (PUT) nao ha pergunta (o erro vai no toast, como antes)
 *   RN-388.10  (Etapa 388, B1915) o 409 KM_MUITO_MAIOR_QUE_ATUAL (ou HORIMETRO_) tambem: o mesmo aviso e o mesmo botao, com a dica
 *              "Se o número estiver certo, confirme para gravar assim mesmo."; na edicao, toast
 *   RN-357.07  Veiculos: o campo "Consumo esperado (L/h, máquina)", decimal (step any), vai como numero; vazio vai null
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa357 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import FrotasEntityPage from './FrotasEntityPage';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
const mockUsuario = { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUsuario, logout: jest.fn(), refreshUser: jest.fn() }) }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const MSG = 'KM menor que o atual do veículo (1.800 km). Confira o hodômetro antes de salvar.';
const recusaKm = (code = 'KM_MENOR_QUE_ATUAL', msg = MSG) => Promise.reject({ response: { status: 409, data: { error: msg, code } } });
const ABAST = [{ id: 9, veiculo_id: 1, placa: 'KMG0001', data_abastecimento: '2026-12-01', litros: 10, km_abastecimento: 1800 }];

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/frotas/meta') return Promise.resolve({ data: { setores: [], tiposMedicao: ['km', 'horimetro'], combustiveis: ['diesel'] } });
    if (url === '/frotas/veiculos') return Promise.resolve({ data: [{ id: 1, placa: 'KMG0001', km_atual: 1800 }] });
    if (url === '/frotas/abastecimentos') return Promise.resolve({ data: ABAST });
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
const botao = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(texto));
async function clicar(el) { await act(async () => { el.click(); }); await act(async () => {}); }
async function submeter() {
  await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await act(async () => {});
}
const campo = (rotulo) => {
  const g = [...container.querySelectorAll('.frotas-form-group')].find((d) => d.querySelector('label')?.textContent === rotulo);
  return g && g.querySelector('input, select, textarea');
};
async function digitar(el, valor) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
  await act(async () => { setter.call(el, valor); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); });
}
const aviso = () => container.querySelector('[data-testid="aviso-leitura-menor"]');

describe('RN-357.06 a pergunta do km menor no Novo do gestor', () => {
  test('409 -> aviso com o texto do servidor e o botao, sem toast; confirmar reenvia com confirmar_km_menor e fecha', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    await clicar(botao('Novo Abastecimento'));
    api.post.mockImplementationOnce(() => recusaKm()).mockImplementationOnce(() => Promise.resolve({ data: { id: 10 } }));
    await submeter();
    expect(aviso()).not.toBeNull();
    expect(aviso().textContent).toContain(MSG);
    expect(toast.error).not.toHaveBeenCalled();
    expect(api.post.mock.calls[0][1].confirmar_km_menor).toBeUndefined();
    await clicar(botao('Confirmar mesmo assim'));
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][0]).toBe('/frotas/abastecimentos');
    expect(api.post.mock.calls[1][1].confirmar_km_menor).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Registro criado');
    expect(container.querySelector('form')).toBeNull();
  });

  test('o horimetro tambem pergunta; mexer no formulario desfaz a pergunta (salvar de novo pergunta de novo)', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    await clicar(botao('Novo Abastecimento'));
    api.post.mockImplementationOnce(() => recusaKm('HORIMETRO_MENOR_QUE_ATUAL', 'Horímetro menor que o atual do veículo (125 h). Confira o painel antes de salvar.'));
    await submeter();
    expect(aviso().textContent).toContain('Horímetro menor que o atual');
    await digitar(campo('Litros *') || container.querySelector('input[type="number"]'), '12');
    expect(aviso()).toBeNull();
  });

  test('outro 409 (sem o code) continua no toast, sem o botao', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    await clicar(botao('Novo Abastecimento'));
    api.post.mockImplementationOnce(() => Promise.reject({ response: { status: 409, data: { error: 'Veículo em uso' } } }));
    await submeter();
    expect(aviso()).toBeNull();
    expect(toast.error).toHaveBeenCalledWith('Veículo em uso');
  });

  test('na edicao (PUT) nao ha pergunta: o erro vai no toast, como antes', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    const linha = container.querySelector('tbody tr');
    const editar = [...linha.querySelectorAll('button')].find((b) => (b.title || '').toLowerCase().includes('editar')) || linha.querySelector('button');
    await clicar(editar);
    api.put.mockImplementationOnce(() => recusaKm());
    await submeter();
    expect(api.put).toHaveBeenCalled();
    expect(aviso()).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(MSG);
  });
});

// Etapa 388 (RN-388.10, B1915): a pergunta do km muito maior que o ultimo tambem no Novo do gestor — o mesmo aviso e o mesmo botao
describe('RN-388.10 a pergunta do km muito maior no Novo do gestor', () => {
  const MSG_MAIOR = 'KM muito maior que o último registrado no veículo: 18.000 km digitados, 1.800 km registrados (16.200 km a mais). '
    + 'Confira o hodômetro antes de salvar.';
  test.each([
    ['KM_MUITO_MAIOR_QUE_ATUAL', MSG_MAIOR, 'abastecimentos', 'Novo Abastecimento'],
    ['HORIMETRO_MUITO_MAIOR_QUE_ATUAL', 'Horímetro muito maior que o último registrado no veículo: 321 h digitadas, 120 h registradas (201 h a mais). Confira o painel antes de salvar.', 'manutencoes', 'Nova Manutenção'],
  ])('409 %s -> o aviso com a frase do servidor e a dica do numero certo, sem toast; confirmar reenvia com confirmar_km_menor', async (code, msg, entidade, novo) => {
    await render(<FrotasEntityPage entityKey={entidade} />);
    await clicar(botao(novo));
    api.post.mockImplementationOnce(() => recusaKm(code, msg)).mockImplementationOnce(() => Promise.resolve({ data: { id: 10 } }));
    await submeter();
    expect(aviso()).not.toBeNull();
    expect(aviso().textContent).toContain(msg);
    expect(aviso().textContent).toContain('Se o número estiver certo, confirme para gravar assim mesmo.');
    expect(aviso().textContent).not.toContain('lançamento atrasado');
    expect(toast.error).not.toHaveBeenCalled();
    await clicar(botao('Confirmar mesmo assim'));
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][0]).toBe(`/frotas/${entidade}`);
    expect(api.post.mock.calls[1][1].confirmar_km_menor).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Registro criado');
  });

  test('o menor continua com a dica do lancamento atrasado; na edicao (PUT) o muito maior vai no toast, sem pergunta', async () => {
    await render(<FrotasEntityPage entityKey="abastecimentos" />);
    await clicar(botao('Novo Abastecimento'));
    api.post.mockImplementationOnce(() => recusaKm());
    await submeter();
    expect(aviso().textContent).toContain('Se for um lançamento atrasado, confirme para gravar assim mesmo.');
    await clicar(botao('Cancelar'));
    const linha = container.querySelector('tbody tr');
    const editar = [...linha.querySelectorAll('button')].find((b) => (b.title || '').toLowerCase().includes('editar')) || linha.querySelector('button');
    await clicar(editar);
    api.put.mockImplementationOnce(() => recusaKm('KM_MUITO_MAIOR_QUE_ATUAL', MSG_MAIOR));
    await submeter();
    expect(api.put).toHaveBeenCalled();
    expect(aviso()).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(MSG_MAIOR);
  });
});

describe('RN-357.07 o campo do consumo esperado da maquina', () => {
  test('no cadastro, decimal, vai como numero; vazio vai null', async () => {
    await render(<FrotasEntityPage entityKey="veiculos" />);
    await clicar(botao('Novo Veículo'));
    const lh = campo('Consumo esperado (L/h, máquina)');
    expect(lh).not.toBeNull();
    expect(lh.getAttribute('type')).toBe('number');
    expect(lh.getAttribute('step')).toBe('any');
    expect(campo('Consumo esperado (km/L)').getAttribute('step')).toBe('any');
    await digitar(campo('Placa / Identificação *'), 'MAQ0357');
    await digitar(lh, '4.5');
    api.post.mockResolvedValueOnce({ data: { id: 3 } });
    await submeter();
    expect(api.post.mock.calls[0][1].consumo_lh_esperado).toBe(4.5);
    // vazio
    await clicar(botao('Novo Veículo'));
    await digitar(campo('Placa / Identificação *'), 'MAQ0358');
    api.post.mockResolvedValueOnce({ data: { id: 4 } });
    await submeter();
    expect(api.post.mock.calls[1][1].consumo_lh_esperado).toBeNull();
  });
});
