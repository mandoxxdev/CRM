/**
 * Etapa 343 — a entrada e a saída rápidas de Materiais seguem a "escolha da lista obrigatória" (RN-343.01 a .05).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa343-motivo-obrigatorio-nas-telas.md
 *
 * O mesmo desenho da Nova Movimentação (MovimentacoesMotivoObrigatorio.test.js), na janela rápida da Etapa 341 (estado `movMot`, pela v1).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MateriaisMovRapidaMotivoObrigatorio --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import MateriaisAlmoxarifado from './MateriaisAlmoxarifado';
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

const MATERIAL = {
  id: 10, codigo: 'MAT-343', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'PC',
  quantidade_atual: 50, quantidade_minima: 0, quantidade_maxima: 100,
};
const CONSUMO = { id: 9, nome: 'Consumo na manutenção', tipos: ['SAIDA'], ativo: 1 };
const ACERTO = { id: 7, nome: 'Acerto de contagem', tipos: ['AJUSTE'], ativo: 1 };
const MOTIVOS_POR_TIPO = { SAIDA: [CONSUMO], AJUSTE: [ACERTO], ENTRADA: [], DEVOLUCAO: [] };

const URL_OBRIGATORIOS = '/almoxarifado/motivos-movimentacao/obrigatorios';
const ehMotivos = (url) => String(url).startsWith('/almoxarifado/motivos-movimentacao?');
const tipoDaUrl = (url) => new URLSearchParams(String(url).split('?')[1] || '').get('tipo');

const EXIGE = (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista de motivos cadastrados`;
const SEM_MOTIVO = (tipo) => `Movimentação do tipo ${tipo} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `
  + 'cadastre um em Configurações → Motivos de Movimentação';

let container;
let root;
let obrigatorios;
let falharObrigatorios;
let falharMotivos;
let segurar;
let soltar;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  obrigatorios = [];
  falharObrigatorios = false;
  falharMotivos = false;
  segurar = {};
  soltar = {};
  const talvezSegurar = (chave, resposta) => (segurar[chave]
    ? new Promise((r) => { soltar[chave] = () => r(resposta); })
    : Promise.resolve(resposta));
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [MATERIAL] });
    if (url === URL_OBRIGATORIOS) {
      if (falharObrigatorios) return Promise.reject(new Error('rede'));
      return talvezSegurar('obrigatorios', { data: { tipos: obrigatorios } });
    }
    if (ehMotivos(url)) {
      if (falharMotivos) return Promise.reject(new Error('rede'));
      return talvezSegurar('motivos', { data: MOTIVOS_POR_TIPO[tipoDaUrl(url)] || [] });
    }
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 1 } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function esperar(ms = 0) {
  await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
}

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

const modal = () => container.querySelector('.almox-modal');
const selectTipo = () => modal().querySelector('select.almox-form-select');
const selectMotivo = () => container.querySelector('#movr-motivo-cadastro');
const textoMotivo = () => container.querySelector('#movr-motivo');
const avisoSemMotivo = () => container.querySelector('[data-testid="movr-motivo-sem-lista"]');
const registrar = () => modal().querySelector('button[type="submit"]');
const rotulosDoSelect = () => [...selectMotivo().querySelectorAll('option')].map((o) => o.textContent);

// A busca de materiais é debounced em 300ms: sem avançar o relógio a linha não existe.
async function abrir(rotuloBotao) {
  await act(async () => { root.render(<MemoryRouter><MateriaisAlmoxarifado /></MemoryRouter>); });
  await esperar(350);
  const botao = container.querySelector(`button[title="${rotuloBotao}"]`);
  expect(botao).not.toBeNull();
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperar();
  preencher(modal().querySelector('input[type="number"]'), '5');
}
const abrirSaida = () => abrir('Saída rápida de estoque neste material');
const abrirEntrada = () => abrir('Entrada rápida de estoque neste material');

async function enviar() {
  const form = modal().querySelector('form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
}

const postou = () => api.post.mock.calls.some(([u]) => u === '/almoxarifado/movimentacoes');
const payload = () => {
  const chamada = api.post.mock.calls.find(([u]) => u === '/almoxarifado/movimentacoes');
  return chamada ? chamada[1] : null;
};

describe('Materiais — movimentação rápida com a escolha da lista obrigatória (Etapa 343)', () => {
  test('[RN-343.01] saída marcada: sem "Outro (digitar)" e obrigatório; ajuste não marcado continua com "Outro"', async () => {
    obrigatorios = ['SAIDA'];
    await abrirSaida();
    expect(api.get.mock.calls.some(([u]) => u === URL_OBRIGATORIOS)).toBe(true);
    expect(rotulosDoSelect()).toEqual(['Selecionar motivo...', 'Consumo na manutenção']);
    expect(selectMotivo().required).toBe(true);
    preencher(selectTipo(), 'AJUSTE');
    await esperar();
    expect(rotulosDoSelect()).toEqual(['Selecionar motivo...', 'Acerto de contagem', 'Outro (digitar)']);
  });

  test('[RN-343.02] texto digitado antes de a lista chegar é apagado; o envio leva só o motivo_id', async () => {
    obrigatorios = ['SAIDA'];
    segurar = { motivos: true };
    await abrirSaida();
    preencher(textoMotivo(), 'uso na linha 2');
    await act(async () => { soltar.motivos(); });
    await esperar();
    expect(selectMotivo().value).toBe('');
    expect(textoMotivo()).toBeNull();
    preencher(selectMotivo(), '9');
    await enviar();
    expect(payload()).toEqual(expect.objectContaining({ tipo: 'SAIDA', motivo_id: 9 }));
    expect(payload()).not.toHaveProperty('motivo');
  });

  test('[RN-343.02] "Outro" escolhido antes de a configuração chegar volta para "Selecionar motivo..."', async () => {
    obrigatorios = ['SAIDA'];
    segurar = { obrigatorios: true };
    await abrirSaida();
    preencher(selectMotivo(), 'OUTRO');
    preencher(textoMotivo(), 'texto livre');
    await act(async () => { soltar.obrigatorios(); });
    await esperar();
    expect(rotulosDoSelect()).not.toContain('Outro (digitar)');
    expect(selectMotivo().value).toBe('');
    expect(textoMotivo()).toBeNull();
  });

  test('[RN-343.03] entrada marcada sem motivo ativo: aviso no lugar do texto, Registrar travado, envio forçado não chega ao servidor', async () => {
    obrigatorios = ['ENTRADA'];
    await abrirEntrada();
    expect(avisoSemMotivo().textContent).toBe(SEM_MOTIVO('ENTRADA'));
    expect(textoMotivo()).toBeNull();
    expect(registrar().disabled).toBe(true);
    await enviar();
    expect(postou()).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(SEM_MOTIVO('ENTRADA'));
  });

  test('[RN-343.04] saída marcada com lista e nada escolhido: o Registrar para na tela com a literal do servidor', async () => {
    obrigatorios = ['SAIDA'];
    await abrirSaida();
    await enviar();
    expect(postou()).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(EXIGE('SAIDA'));
  });

  test('[RN-343.05] falha aberta: obrigatórios que falham deixam "Outro"; motivos que falham num tipo marcado deixam o texto', async () => {
    falharObrigatorios = true;
    await abrirSaida();
    expect(rotulosDoSelect()).toContain('Outro (digitar)');
    act(() => root.unmount());
    root = createRoot(container);
    falharObrigatorios = false;
    obrigatorios = ['ENTRADA'];
    falharMotivos = true;
    await abrirEntrada();
    expect(textoMotivo()).not.toBeNull();
    expect(avisoSemMotivo()).toBeNull();
    expect(registrar().disabled).toBe(false);
  });
});
