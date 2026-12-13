/**
 * Etapa 343 — a Nova Movimentação segue a "escolha da lista obrigatória" (RN-343.01 a .06).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa343-motivo-obrigatorio-nas-telas.md
 *
 * A Etapa 342 pôs a regra no servidor (tipo marcado sem `motivo_id` → 400). Esta etapa faz a tela avisar antes: no tipo marcado o select
 * não oferece "Outro (digitar)", o texto digitado antes de a lista chegar é apagado, o Registrar sem motivo escolhido para na tela, e o tipo
 * marcado sem motivo ativo mostra o aviso no lugar do campo de texto com o Registrar travado. A leitura dos obrigatórios que falha deixa a
 * tela como antes (falha aberta).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MovimentacoesMotivoObrigatorio --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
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

jest.mock('./ExtratoMaterialModal', () => ({
  __esModule: true,
  default: () => null,
}));

const AVARIA = { id: 7, nome: 'Avaria no manuseio', tipos: ['AJUSTE', 'PERDA'], ativo: 1 };
const CONSUMO = { id: 9, nome: 'Consumo interno', tipos: ['SAIDA'], ativo: 1 };
const MOTIVOS_POR_TIPO = { AJUSTE: [AVARIA], PERDA: [AVARIA], SAIDA: [CONSUMO], ENTRADA: [], TRANSFERENCIA: [] };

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
let segurar; // { obrigatorios?: bool, motivos?: bool } — a resposta espera soltar[chave]()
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
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/materiais') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_atual: 50 }] });
    }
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
  api.post.mockResolvedValue({ data: { success: true } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function esperar() {
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

const selects = () => [...container.querySelectorAll('.almox-modal select.almox-form-select')];
const selectMotivo = () => container.querySelector('#mov-motivo-cadastro');
const textoMotivo = () => container.querySelector('#mov-motivo');
const avisoSemMotivo = () => container.querySelector('[data-testid="mov-motivo-sem-lista"]');
const registrar = () => container.querySelector('.almox-modal button[type="submit"]');
const rotulosDoSelect = () => [...selectMotivo().querySelectorAll('option')].map((o) => o.textContent);

async function abrirCom(tipo) {
  await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
  await esperar();
  const botaoNova = [...container.querySelectorAll('.almox-header-actions button')]
    .find((b) => b.textContent.includes('Nova Movimentação'));
  await act(async () => { botaoNova.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperar();
  preencher(selects()[0], '10');
  preencher(selects()[1], tipo);
  await esperar();
  preencher(container.querySelector('.almox-modal input[type="number"]'), '5');
}

async function enviar() {
  const form = container.querySelector('.almox-modal form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
}

const postouMovimento = () => api.post.mock.calls.some(([u]) => u === '/almoxarifado/movimentacoes/v2');
const payload = () => {
  const chamada = api.post.mock.calls.find(([u]) => u === '/almoxarifado/movimentacoes/v2');
  return chamada ? chamada[1] : null;
};

describe('Nova Movimentação — escolha da lista obrigatória (Etapa 343)', () => {
  test('[RN-343.01] tipo marcado: o select não tem "Outro (digitar)" e é obrigatório; tipo não marcado continua com "Outro"', async () => {
    obrigatorios = ['PERDA'];
    await abrirCom('PERDA');
    expect(api.get.mock.calls.some(([u]) => u === URL_OBRIGATORIOS)).toBe(true);
    expect(rotulosDoSelect()).toEqual(['Selecionar motivo...', 'Avaria no manuseio']);
    expect(selectMotivo().required).toBe(true);
    preencher(selects()[1], 'AJUSTE');
    await esperar();
    expect(rotulosDoSelect()).toEqual(['Selecionar motivo...', 'Avaria no manuseio', 'Outro (digitar)']);
  });

  test('[RN-343.02] texto digitado antes de a lista chegar é apagado e não vai no envio', async () => {
    obrigatorios = ['PERDA'];
    segurar = { motivos: true };
    await abrirCom('PERDA');
    expect(textoMotivo()).not.toBeNull();
    preencher(textoMotivo(), 'quebrou no transporte');
    await act(async () => { soltar.motivos(); });
    await esperar();
    expect(selectMotivo()).not.toBeNull();
    expect(selectMotivo().value).toBe('');
    expect(textoMotivo()).toBeNull();
    preencher(selectMotivo(), '7');
    await enviar();
    expect(payload()).toEqual(expect.objectContaining({ motivo_id: 7 }));
    expect(payload()).not.toHaveProperty('motivo');
  });

  test('[RN-343.02] "Outro" escolhido antes de a configuração chegar volta para "Selecionar motivo..."', async () => {
    obrigatorios = ['PERDA'];
    segurar = { obrigatorios: true };
    await abrirCom('PERDA');
    expect(rotulosDoSelect()).toContain('Outro (digitar)');
    preencher(selectMotivo(), 'OUTRO');
    preencher(textoMotivo(), 'texto livre');
    await act(async () => { soltar.obrigatorios(); });
    await esperar();
    expect(rotulosDoSelect()).not.toContain('Outro (digitar)');
    expect(selectMotivo().value).toBe('');
    expect(textoMotivo()).toBeNull();
  });

  test('[RN-343.03] tipo marcado sem motivo ativo: aviso no lugar do texto, Registrar travado, envio forçado não chega ao servidor', async () => {
    obrigatorios = ['ENTRADA'];
    await abrirCom('ENTRADA');
    expect(avisoSemMotivo()).not.toBeNull();
    expect(avisoSemMotivo().textContent).toBe(SEM_MOTIVO('ENTRADA'));
    expect(textoMotivo()).toBeNull();
    expect(registrar().disabled).toBe(true);
    await enviar();
    expect(postouMovimento()).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(SEM_MOTIVO('ENTRADA'));
  });

  test('[RN-343.04] tipo marcado com lista e nada escolhido: o Registrar para na tela com a literal do servidor', async () => {
    obrigatorios = ['PERDA'];
    await abrirCom('PERDA');
    expect(registrar().disabled).toBe(false);
    await enviar();
    expect(postouMovimento()).toBe(false);
    expect(toast.error).toHaveBeenCalledWith(EXIGE('PERDA'));
    preencher(selectMotivo(), '7');
    await enviar();
    expect(payload()).toEqual(expect.objectContaining({ tipo: 'PERDA', motivo_id: 7 }));
  });

  test('[RN-343.05] a leitura dos obrigatórios que falha deixa a tela como antes (com "Outro")', async () => {
    falharObrigatorios = true;
    await abrirCom('PERDA');
    expect(rotulosDoSelect()).toContain('Outro (digitar)');
    expect(registrar().disabled).toBe(false);
  });

  test('[RN-343.05] a busca dos motivos que falha num tipo marcado deixa o texto e não trava', async () => {
    obrigatorios = ['ENTRADA'];
    falharMotivos = true;
    await abrirCom('ENTRADA');
    expect(textoMotivo()).not.toBeNull();
    expect(container.querySelector('[data-testid="mov-motivos-erro"]')).not.toBeNull();
    expect(avisoSemMotivo()).toBeNull();
    expect(registrar().disabled).toBe(false);
  });

  test('[RN-343.06] a transferência segue a mesma regra (marcada e sem motivo ativo → aviso e Registrar travado)', async () => {
    obrigatorios = ['TRANSFERENCIA'];
    await abrirCom('TRANSFERENCIA');
    expect(avisoSemMotivo().textContent).toBe(SEM_MOTIVO('TRANSFERENCIA'));
    expect(registrar().disabled).toBe(true);
  });
});
