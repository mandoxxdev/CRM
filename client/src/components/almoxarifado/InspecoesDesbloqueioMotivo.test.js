/**
 * Etapa 346 (RN-346.08) — a janela Desbloquear material oferece o motivo da lista (o espelho da Etapa 345).
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa346-motivo-da-lista-no-desbloqueio.md
 *
 * Ao abrir o Desbloquear, a tela busca `GET /almoxarifado/motivos-movimentacao?tipo=DESBLOQUEIO`. Com motivos: select "Selecionar
 * motivo..." + os motivos + "Outro (digitar)"; motivo escolhido → complemento opcional e o envio `{ quantidade, motivo_id, justificativa?,
 * lote_id? }`; "Outro" → a Justificativa de antes. Lista vazia ou busca que falha → só a Justificativa. O lote do 209 continua.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/InspecoesDesbloqueioMotivo --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import InspecoesAlmoxarifado from './InspecoesAlmoxarifado';
import api from '../../services/api';
import { toast } from 'react-toastify';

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

const URL_DESBLOQUEIO = '/almoxarifado/motivos-movimentacao?tipo=DESBLOQUEIO';
const URL_BLOQUEIO = '/almoxarifado/motivos-movimentacao?tipo=BLOQUEIO';
const URL_POR_LOTE = '/almoxarifado/materiais/10/bloqueado-por-lote';
const DESCARTADA = { id: 51, nome: 'Avaria descartada', tipos: ['DESBLOQUEIO'], ativo: 1 };
const LAUDO = { id: 52, nome: 'Laudo do fornecedor', tipos: ['DESBLOQUEIO', 'BLOQUEIO'], ativo: 1 };

let container;
let root;
let motivosDesbloqueio; // () => Promise
let porLote; // () => Promise

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  motivosDesbloqueio = () => Promise.resolve({ data: [DESCARTADA, LAUDO] });
  porLote = () => Promise.resolve({ data: { material_id: 10, total: 5, sem_lote: 5, lotes: [] } });
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/estoque') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 5 }] });
    }
    if (url === URL_DESBLOQUEIO) return motivosDesbloqueio();
    if (url === URL_POR_LOTE) return porLote();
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

async function abrir(textoBotao) {
  await act(async () => {
    root.render(<MemoryRouter><InspecoesAlmoxarifado /></MemoryRouter>);
  });
  await esperar();
  const botao = [...container.querySelectorAll('.almox-header-actions button')].find((b) => b.textContent.trim().startsWith(textoBotao));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperar();
}

function campoPorLabel(rotulo) {
  const grupo = [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((g) => g.querySelector('label')?.textContent.replace('*', '').trim() === rotulo);
  return grupo ? grupo.querySelector('input, textarea, select') : null;
}

function preencher(el, valor) {
  const proto = { SELECT: window.HTMLSelectElement, TEXTAREA: window.HTMLTextAreaElement }[el.tagName] || window.HTMLInputElement;
  const setValue = Object.getOwnPropertyDescriptor(proto.prototype, 'value').set;
  act(() => {
    setValue.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

async function confirmar() {
  const botao = [...container.querySelectorAll('.almox-modal-footer button')].find((b) => b.textContent.trim() === 'Confirmar');
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperar();
}

const selectMotivo = () => container.querySelector('#bloqueio-motivo-cadastro');
const complemento = () => container.querySelector('#bloqueio-motivo-complemento');
const justificativa = () => campoPorLabel('Justificativa');

async function materialEQuantidade() {
  preencher(campoPorLabel('Material'), '10');
  await esperar();
  preencher(campoPorLabel('Quantidade'), '2');
}

describe('RN-346.08 — motivo da lista na janela Desbloquear material', () => {
  test('busca os motivos do DESBLOQUEIO (não os do BLOQUEIO) e mostra o select, sem a justificativa', async () => {
    await abrir('Desbloquear');
    expect(api.get).toHaveBeenCalledWith(URL_DESBLOQUEIO);
    expect(api.get).not.toHaveBeenCalledWith(URL_BLOQUEIO);
    const sel = selectMotivo();
    expect(sel).not.toBeNull();
    expect(container.querySelector('label[for="bloqueio-motivo-cadastro"]').textContent.replace('*', '').trim()).toBe('Motivo do desbloqueio');
    expect([...sel.options].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Avaria descartada', 'Laudo do fornecedor', 'Outro (digitar)']);
    expect(justificativa()).toBeNull();
  });

  test('sem escolher motivo: não chama a API e o toast pede o motivo do desbloqueio', async () => {
    await abrir('Desbloquear');
    await materialEQuantidade();
    await confirmar();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Escolha o motivo do desbloqueio ou "Outro (digitar)"');
  });

  test('motivo escolhido + complemento: envia { quantidade, motivo_id, justificativa } ao desbloquear', async () => {
    await abrir('Desbloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), String(DESCARTADA.id));
    expect(complemento()).not.toBeNull();
    expect(justificativa()).toBeNull();
    preencher(complemento(), '  conferido  ');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 2, motivo_id: 51, justificativa: 'conferido' });
    expect(toast.success).toHaveBeenCalledWith('Material desbloqueado!');
  });

  test('"Outro (digitar)": a Justificativa de antes e o envio { quantidade, justificativa }', async () => {
    await abrir('Desbloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), 'OUTRO');
    expect(complemento()).toBeNull();
    preencher(justificativa(), 'liberado pela qualidade');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 2, justificativa: 'liberado pela qualidade' });
  });

  test('com bloqueado em lote: o motivo vai junto com o lote escolhido', async () => {
    porLote = () => Promise.resolve({ data: { material_id: 10, total: 5, sem_lote: 2, lotes: [{ lote_id: 7, codigo: 'L1', quantidade: 3 }] } });
    await abrir('Desbloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), String(LAUDO.id));
    await confirmar();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Selecione o lote');
    preencher(campoPorLabel('Lote'), '7');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 2, motivo_id: 52, lote_id: 7 });
  });

  test('lista vazia: só a Justificativa, sem select (como antes)', async () => {
    motivosDesbloqueio = () => Promise.resolve({ data: [] });
    await abrir('Desbloquear');
    expect(selectMotivo()).toBeNull();
    await materialEQuantidade();
    preencher(justificativa(), 'sem cadastro');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 2, justificativa: 'sem cadastro' });
  });

  test('busca que falha: só a Justificativa, a janela não trava', async () => {
    motivosDesbloqueio = () => Promise.reject(new Error('rede'));
    await abrir('Desbloquear');
    expect(selectMotivo()).toBeNull();
    await materialEQuantidade();
    preencher(justificativa(), 'falhou a lista');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 2, justificativa: 'falhou a lista' });
  });

  test('o Bloquear continua buscando só os motivos do BLOQUEIO', async () => {
    await abrir('Bloquear');
    expect(api.get).toHaveBeenCalledWith(URL_BLOQUEIO);
    expect(api.get).not.toHaveBeenCalledWith(URL_DESBLOQUEIO);
  });
});
