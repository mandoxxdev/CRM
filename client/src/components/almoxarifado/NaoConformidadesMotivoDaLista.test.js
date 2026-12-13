/**
 * Etapa 348 — o motivo da lista na decisão da não conformidade (RN-348.07). A justificativa continua obrigatória; o motivo do cadastro
 * (tipo DESBLOQUEIO) é um complemento opcional, oferecido só com Aceitar/Aceitar sob desvio numa NC automática de inspeção e quando há
 * motivos ativos.
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa348-motivo-da-lista-na-nao-conformidade.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/NaoConformidadesMotivoDaLista --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import NaoConformidadesAlmoxarifado from './NaoConformidadesAlmoxarifado';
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
    perfil: 'QUALIDADE', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));

const NC_INSPECAO = {
  id: 9, numero: 'NC-2026-0009', origem: 'INSPECAO', referencia_tipo: 'INSPECAO', referencia_id: 3, tipo: 'DIMENSIONAL',
  status: 'ABERTA', material_id: 11, material_codigo: 'ALM-0011', material_nome: 'Flange 2pol', aberto_automaticamente: 1,
  quantidade_esperada: null, quantidade_recebida: null, divergencia: null, descricao: 'Inspeção reprovou 3', decisao: null,
  justificativa: null, execucao_estado: null, created_at: '2026-12-13 10:00:00', updated_at: '2026-12-13 10:00:00',
};
const NC_MANUAL = { ...NC_INSPECAO, id: 10, numero: 'NC-2026-0010', aberto_automaticamente: 0 };
const MOTIVOS_DESB = [{ id: 5, nome: 'Laudo aprovado', tipos: ['DESBLOQUEIO'], ativo: 1 }, { id: 6, nome: 'Desvio aceito', tipos: ['DESBLOQUEIO'], ativo: 1 }];
const URL_MOTIVOS = '/almoxarifado/motivos-movimentacao?tipo=DESBLOQUEIO';

let container;
let root;
let respostaMotivos;
let ncs;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  ncs = [NC_INSPECAO];
  respostaMotivos = () => Promise.resolve({ data: MOTIVOS_DESB });
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/nao-conformidades') return Promise.resolve({ data: { itens: ncs } });
    if (url.startsWith('/almoxarifado/motivos-movimentacao')) return respostaMotivos(url);
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 9, status: 'DECIDIDA', liberacao: { mensagem: '3 liberado(s) do bloqueio' } } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function esperarEfeitos() {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}

function preencher(elemento, valor) {
  const protos = { SELECT: window.HTMLSelectElement, TEXTAREA: window.HTMLTextAreaElement };
  const proto = (protos[elemento.tagName] || window.HTMLInputElement).prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

async function abrirDecisao(indice = 0) {
  await act(async () => { root.render(<MemoryRouter><NaoConformidadesAlmoxarifado /></MemoryRouter>); });
  await esperarEfeitos();
  const linha = [...container.querySelectorAll('.almox-table tbody tr')].filter((tr) => tr.dataset.testid?.startsWith('nc-linha-'))[indice];
  const botao = [...linha.querySelectorAll('.almox-btn-icon')].find((b) => b.getAttribute('title')?.includes('Decidir'));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}

const modal = () => container.querySelector('.almox-modal');
const selectDecisao = () => [...modal().querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'ACEITAR'));
const campoLista = () => container.querySelector('#nc-motivo-lista');
async function registrar() {
  const botao = [...modal().querySelectorAll('button')].find((b) => b.textContent.includes('Registrar decisão'));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}

describe('Etapa 348 — motivo da lista na decisão da não conformidade (RN-348.07)', () => {
  test('busca os motivos de DESBLOQUEIO ao abrir e mostra o campo só com Aceitar / Aceitar sob desvio', async () => {
    await abrirDecisao();
    expect(api.get).toHaveBeenCalledWith(URL_MOTIVOS);
    expect(campoLista()).toBeNull();
    preencher(selectDecisao(), 'DEVOLVER');
    expect(campoLista()).toBeNull();
    preencher(selectDecisao(), 'ACEITAR_SOB_DESVIO');
    expect(campoLista()).not.toBeNull();
    expect([...campoLista().options].map((o) => o.textContent)).toEqual(['Nenhum', 'Laudo aprovado', 'Desvio aceito']);
    preencher(selectDecisao(), 'ACEITAR');
    expect(campoLista()).not.toBeNull();
  });

  test('escolhido, o envio leva motivo_id como número junto da justificativa', async () => {
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    preencher(campoLista(), '6');
    preencher(modal().querySelector('textarea'), 'laudo anexo');
    await registrar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/nao-conformidades/9/decidir',
      { decisao: 'ACEITAR', justificativa: 'laudo anexo', motivo_id: 6 });
  });

  test('sem escolher, o envio de antes', async () => {
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    preencher(modal().querySelector('textarea'), 'laudo anexo');
    await registrar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/nao-conformidades/9/decidir', { decisao: 'ACEITAR', justificativa: 'laudo anexo' });
  });

  test('escolher e depois trocar para uma decisão que não libera não envia o motivo', async () => {
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    preencher(campoLista(), '5');
    preencher(selectDecisao(), 'DEVOLVER');
    preencher(modal().querySelector('textarea'), 'volta ao fornecedor');
    await registrar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/nao-conformidades/9/decidir', { decisao: 'DEVOLVER', justificativa: 'volta ao fornecedor' });
  });

  test('NC aberta à mão (não libera saldo): sem o campo', async () => {
    ncs = [NC_MANUAL];
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    expect(campoLista()).toBeNull();
  });

  test('lista vazia: sem o campo', async () => {
    respostaMotivos = () => Promise.resolve({ data: [] });
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    expect(campoLista()).toBeNull();
  });

  test('busca que falha: sem o campo, e a decisão continua registrável', async () => {
    respostaMotivos = () => Promise.reject(new Error('rede'));
    await abrirDecisao();
    preencher(selectDecisao(), 'ACEITAR');
    expect(campoLista()).toBeNull();
    preencher(modal().querySelector('textarea'), 'laudo anexo');
    await registrar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/nao-conformidades/9/decidir', { decisao: 'ACEITAR', justificativa: 'laudo anexo' });
  });
});
