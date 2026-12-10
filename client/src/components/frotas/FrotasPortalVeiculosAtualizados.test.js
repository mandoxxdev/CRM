/**
 * Etapa 328 (Frota D22) — o portal le a lista de veiculos de novo ao abrir a Saida (RN-328.01), zera o veiculo ja escolhido que
 * ficou indisponivel com aviso (RN-328.02) e rele ao voltar para a aba com a Saida aberta (RN-328.03). So a fronteira HTTP (`api`) e
 * mockada. Plano: docs/superpowers/plans/2026-12-10-frotas-etapa328-portal-veiculos-atualizados.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasPortalVeiculosAtualizados --watchAll=false </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import FrotasPortalMotorista, { MSG_VEICULO_INDISPONIVEL } from './FrotasPortalMotorista';
import api from '../../services/api';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));
// Frota Etapa 2 (Fase5-2): o portal le o usuario do contexto para conferir o perfil com o do servidor.
let mockUsuario = { id: 7, nome: 'Jose', role: 'usuario', perfil_frota: null };
const mockRefreshUser = jest.fn(() => Promise.resolve(null));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUsuario, refreshUser: mockRefreshUser }) }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const ITENS = [
  ['pneus_estepe', 'Pneus e estepe'], ['farois_lanternas', 'Faróis / lanternas'], ['setas_luz_freio', 'Setas / luz de freio'],
  ['parabrisa_vidros', 'Parabrisa / vidros'], ['espelhos_retrovisores', 'Espelhos / retrovisores'],
  ['limpadores_agua', 'Limpadores / água'], ['oleo_motor', 'Óleo do motor / vazamentos'], ['arrefecimento', 'Arrefecimento / nível'],
  ['freios', 'Freios / freio de estacionamento'], ['buzina_cintos', 'Buzina / cintos'],
  ['documentos_equipamentos', 'Documentos / equipamentos'], ['carroceria_carga', 'Carroceria / amarração da carga'],
].map(([chave, rotulo]) => ({ chave, rotulo }));

const VEICULOS = [
  { id: 1, placa: 'ABC1D23', modelo: 'Sprinter', marca: 'Mercedes', km_atual: 1000, tipo_medicao: 'km', status: 'ativo', em_uso: false, uso_funcionarios: 0 },
  { id: 2, placa: 'EMU0S01', modelo: 'Strada', marca: 'Fiat', km_atual: 500, tipo_medicao: 'km', status: 'ativo', em_uso: true, uso_funcionarios: 0 },
  { id: 3, placa: 'MAN7T00', modelo: 'Hilux', marca: 'Toyota', km_atual: 300, tipo_medicao: 'km', status: 'manutencao', em_uso: false, uso_funcionarios: 0 },
];
// Frota Etapa 8 (RN-F8.32/33): o destino da saida vem de uma lista cadastrada, nao mais digitado.
const DESTINOS = [{ id: 1, nome: 'Cliente X', endereco: null }, { id: 2, nome: 'Obra Sul', endereco: 'Rua B, 10' }];

function inicio(over = {}) {
  return {
    motorista: { id: 7, nome: 'Jose da Silva', cnh_validade: '2030-01-01' },
    viagem_aberta: null,
    veiculos: VEICULOS,
    itens: ITENS,
    destinos: DESTINOS,
    vistas: ['lateral_esquerda', 'lateral_direita', 'superior', 'frente', 'traseira'],
    tipos_avaria: ['R', 'A', 'T', 'Q', 'O'],
    niveis_combustivel: ['vazio', '1/4', '1/2', '3/4', 'cheio'],
    perfil: 'MOTORISTA',
    pode_registrar: true,
    pode_gerir: false,
    ...over,
  };
}

let container;
let root;
let respostaInicio;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  respostaInicio = inicio();
  api.get.mockImplementation((url) => {
    if (url === '/frotas/portal/inicio') return Promise.resolve({ data: respostaInicio });
    if (url === '/frotas/portal/meus-registros') {
      return Promise.resolve({
        data: {
          registros: [{ id: 5, tipo_registro: 'saida', placa: 'ABC1D23', data_checklist: '2026-10-22', horario: '08:10', km: 1000, status_geral: 'PENDENCIA' }],
          abastecimentos: [{ id: 9, placa: 'ABC1D23', data_abastecimento: '2026-10-21', litros: 40, valor_total: 250, km_abastecimento: 990 }],
        },
      });
    }
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: {} });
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
  await act(async () => { root.render(<FrotasPortalMotorista />); });
}

const botoes = () => [...container.querySelectorAll('button')];
const botao = (texto) => botoes().find((b) => b.textContent.trim() === texto);
async function clicar(el) {
  if (!el) throw new Error('elemento nao encontrado');
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}
function digitar(nome, valor) {
  const el = container.querySelector(`[name="${nome}"]`);
  const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype
    : el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

const MSG = 'O veículo escolhido ficou indisponível (entrou em manutenção ou já saiu com outro motorista). Escolha outro.';
const chamadasInicio = () => api.get.mock.calls.filter(([url]) => url === '/frotas/portal/inicio').length;
const opcao = (placa) => [...container.querySelectorAll('select[name="veiculo_id"] option')].find((o) => o.textContent.includes(placa));
const comManutencao = (id) => VEICULOS.map((v) => (v.id === id ? { ...v, status: 'manutencao' } : v));
const avisoVeiculo = () => container.querySelector('[data-testid="aviso-veiculo"]')?.textContent || null;
async function voltarParaAba(estado = 'visible') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
}

describe('RN-328.01 abrir a Saida le a lista de veiculos de novo', () => {
  test('o carro que entrou em manutencao com o painel aberto aparece indisponivel ao abrir a Saida', async () => {
    await renderizar();
    expect(chamadasInicio()).toBe(1);
    respostaInicio = inicio({ veiculos: comManutencao(1) }); // o gestor lancou a manutencao em andamento depois
    await clicar(botao('Saída'));
    expect(chamadasInicio()).toBe(2);
    expect(opcao('ABC1D23').disabled).toBe(true);
    expect(opcao('ABC1D23').textContent).toContain('(em manutenção — indisponível)');
    expect(MSG_VEICULO_INDISPONIVEL).toBe(MSG);
  });

  test('falha ao reler: o formulario abre com a lista de antes', async () => {
    await renderizar();
    api.get.mockImplementation((url) => (url === '/frotas/portal/inicio'
      ? Promise.reject(new Error('rede')) : Promise.resolve({ data: null })));
    await clicar(botao('Saída'));
    expect(container.querySelector('form[aria-label="Formulário de Saída"]')).not.toBeNull();
    expect(opcao('ABC1D23').disabled).toBe(false);
  });
});

describe('RN-328.02/03 com a Saida aberta, voltar para a aba rele e zera o escolhido que ficou indisponivel', () => {
  test('escolhido entra em manutencao -> a escolha zera com o aviso; escolher outro tira o aviso', async () => {
    await renderizar();
    await clicar(botao('Saída'));
    digitar('veiculo_id', '1');
    expect(container.querySelector('select[name="veiculo_id"]').value).toBe('1');
    expect(avisoVeiculo()).toBeNull();
    respostaInicio = inicio({ veiculos: comManutencao(1) });
    const antes = chamadasInicio();
    await voltarParaAba();
    expect(chamadasInicio()).toBe(antes + 1);
    expect(container.querySelector('select[name="veiculo_id"]').value).toBe('');
    expect(avisoVeiculo()).toBe(MSG);
    respostaInicio = inicio({ veiculos: [...comManutencao(1), { ...VEICULOS[0], id: 4, placa: 'OUT0R01' }] });
    digitar('veiculo_id', '4');
    expect(avisoVeiculo()).toBeNull();
  });

  test('aba escondida nao rele; a lista igual nao mexe na escolha', async () => {
    await renderizar();
    await clicar(botao('Saída'));
    digitar('veiculo_id', '1');
    const antes = chamadasInicio();
    await voltarParaAba('hidden');
    expect(chamadasInicio()).toBe(antes);
    await voltarParaAba('visible');
    expect(chamadasInicio()).toBe(antes + 1);
    expect(container.querySelector('select[name="veiculo_id"]').value).toBe('1');
    expect(avisoVeiculo()).toBeNull();
  });
});
