/**
 * Etapa 290 (C563, RN-290.07..11) — o SALVAR ALTERACOES da tela de detalhes da OS grava as especificacoes dos itens.
 *
 * Antes: `handleSalvar` so mostrava "Alteracoes salvas com sucesso", sem chamar o servidor. Agora: um PUT por item editado na rota
 * `PUT /operacional/ordens-servico/:id/itens/:itemId/especificacoes` (contrato do plano da Etapa 290), com o conjunto inteiro do item e o
 * texto de observacoes que a tela carregou (`observacoes_lidas`). Itens que vem so da proposta: so leitura, sem o botao.
 * Mock so na fronteira HTTP (o modulo `services/api`), contra o contrato congelado no plano.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/components/OSDetalhesForm.salvar
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import OSDetalhesForm from './OSDetalhesForm';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), defaults: { baseURL: '' } },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));

const OS = { id: 77, numero_os: 'OS-2026-077', status: 'pendente', pdf_url: null, proposta_id: 5 };
const OBS1 = JSON.stringify({ codigo_produto: 'MX-1', especificacoes_tecnicas: { material_contato: 'AISI 304' }, descritivo_original: 'D1' });
const OBS2 = JSON.stringify({ codigo_produto: 'MX-2', especificacoes_tecnicas: { motor_central_cv: '5' } });
const ITENS_OS = [
  { id: 901, os_id: 77, descricao: 'MISTURADOR', quantidade: 1, unidade: 'un', codigo_produto: 'MX-1', observacoes: OBS1 },
  { id: 902, os_id: 77, descricao: 'TANQUE', quantidade: 2, unidade: 'un', codigo_produto: 'MX-2', observacoes: OBS2 },
];
const PRODUTOS = {
  '/produtos/codigo/MX-1': { nome: 'MISTURADOR', especificacoes_tecnicas: JSON.stringify({ material_contato: 'CARBONO', diametro: '800' }) },
  '/produtos/codigo/MX-2': { nome: 'TANQUE', especificacoes_tecnicas: JSON.stringify({ acabamento: 'ESCOVADO' }) },
};
const URL_PUT_902 = '/operacional/ordens-servico/77/itens/902/especificacoes';

let container; let root;
async function esperar(condicao, tentativas = 60) {
  for (let i = 0; i < tentativas; i += 1) {
    if (condicao()) return;
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
  throw new Error('condicao nao foi atingida');
}
const botao = (texto) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes(texto));
const valor = (texto) => Array.from(container.querySelectorAll('.spec-value span, .spec-value-editable, .spec-value-leitura'))
  .find((s) => s.textContent === texto);

function servidor({ itens = ITENS_OS, proposta = null, produtos = PRODUTOS } = {}) {
  api.get.mockImplementation((url) => {
    if (url === '/operacional/ordens-servico/77/itens') return Promise.resolve({ data: itens });
    if (url === '/propostas/5' && proposta) return Promise.resolve({ data: proposta });
    if (produtos[url]) return Promise.resolve({ data: produtos[url] });
    return Promise.reject(Object.assign(new Error(`GET ${url}`), { response: { status: 404, data: { error: 'Produto não encontrado' } } }));
  });
}
async function montar() {
  await act(async () => {
    root.render(<MemoryRouter><OSDetalhesForm os={OS} onClose={() => {}} /></MemoryRouter>);
  });
  await esperar(() => container.querySelectorAll('.item-planilha-container').length > 0);
}
// clica no valor (abre o campo) e digita
async function editar(textoAtual, novo) {
  const alvo = valor(textoAtual);
  if (!alvo) throw new Error(`valor ${textoAtual} nao achado`);
  await act(async () => { alvo.click(); });
  const input = container.querySelector('input.spec-input');
  if (!input) throw new Error('o campo de edicao nao abriu');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  await act(async () => { setter.call(input, novo); input.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
}

beforeAll(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('[RN-290.08] edita um campo do 2o item e salva: um PUT so desse item, com o conjunto inteiro e a base carregada; depois a base nova', async () => {
  servidor();
  api.put.mockImplementation((url, corpo) => Promise.resolve({ data: { message: 'Especificações salvas', especificacoes_tecnicas: corpo.especificacoes_tecnicas, observacoes: 'BASE-NOVA-902' } }));
  await montar();
  // as salvas no item tem prioridade sobre as do produto (AISI 304 sobre CARBONO)
  expect(valor('AISI 304')).toBeTruthy();
  expect(valor('CARBONO')).toBeFalsy();
  await editar('5', '7,5');
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  await esperar(() => toast.success.mock.calls.length > 0);
  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.put).toHaveBeenCalledWith(URL_PUT_902, {
    especificacoes_tecnicas: { acabamento: 'ESCOVADO', motor_central_cv: '7,5' },
    observacoes_lidas: OBS2,
  });
  expect(toast.success).toHaveBeenCalledWith('Alterações salvas com sucesso');
  // salvar de novo sem editar: nada vai
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  expect(toast.info).toHaveBeenCalledWith('Nenhuma alteração para salvar.');
  expect(api.put).toHaveBeenCalledTimes(1);
  // editar de novo: a base e a que a resposta trouxe
  await editar('7,5', '10');
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  await esperar(() => api.put.mock.calls.length === 2);
  expect(api.put.mock.calls[1][1].observacoes_lidas).toBe('BASE-NOVA-902');
});

test('[RN-290.09] nada editado: nenhum PUT e o aviso de que nao ha o que salvar (nunca o sucesso falso)', async () => {
  servidor();
  await montar();
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  expect(api.put).not.toHaveBeenCalled();
  expect(toast.info).toHaveBeenCalledWith('Nenhuma alteração para salvar.');
  expect(toast.success).not.toHaveBeenCalled();
});

test('[RN-290.10] o servidor recusa: a frase dele no aviso de erro, sem sucesso; o item continua editado e o salvar seguinte tenta de novo', async () => {
  servidor();
  const msg = 'O item foi alterado ao mesmo tempo por outra pessoa. Recarregue a tela e salve de novo.';
  api.put.mockRejectedValueOnce(Object.assign(new Error('409'), { response: { status: 409, data: { error: msg } } }));
  await montar();
  await editar('5', '9');
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  await esperar(() => toast.error.mock.calls.length > 0);
  expect(toast.error).toHaveBeenCalledWith(msg);
  expect(toast.success).not.toHaveBeenCalled();
  api.put.mockResolvedValueOnce({ data: { observacoes: 'X' } });
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  await esperar(() => toast.success.mock.calls.length > 0);
  expect(api.put).toHaveBeenCalledTimes(2);
  expect(api.put.mock.calls[1][0]).toBe(URL_PUT_902);
});

test('[RN-290.08] Fase 2 I2: duplo clique no SALVAR manda um PUT so', async () => {
  servidor();
  let solta;
  api.put.mockImplementation(() => new Promise((r) => { solta = () => r({ data: { observacoes: 'B' } }); }));
  await montar();
  await editar('5', '6');
  const b = botao('SALVAR ALTERAÇÕES');
  await act(async () => { b.click(); b.click(); });
  expect(api.put).toHaveBeenCalledTimes(1);
  await act(async () => { solta(); });
  await esperar(() => toast.success.mock.calls.length > 0);
  expect(api.put).toHaveBeenCalledTimes(1);
});

test('[RN-290.11] itens que vem so da proposta: o aviso de so consulta, o valor nao abre para edicao e o SALVAR nao aparece', async () => {
  servidor({ itens: [], proposta: { id: 5, itens: [{ id: 31, codigo_produto: 'MX-1', descricao: 'MISTURADOR', quantidade: 1 }] } });
  await montar();
  expect(container.textContent).toContain('Os itens desta OS vêm da proposta: as especificações são só para consulta.');
  const v = valor('CARBONO');
  expect(v).toBeTruthy(); // a metade positiva: as especificacoes aparecem
  await act(async () => { v.click(); });
  expect(container.querySelector('input.spec-input')).toBeNull();
  expect(botao('SALVAR ALTERAÇÕES')).toBeUndefined();
  expect(botao('GERAR PDF')).toBeTruthy();
});

test('[RN-290.11] itens da OS: sem o aviso de so consulta e com o SALVAR', async () => {
  servidor();
  await montar();
  expect(container.textContent).not.toContain('só para consulta');
  expect(botao('SALVAR ALTERAÇÕES')).toBeTruthy();
});

test('[RN-290.07] produto nao achado ao reabrir: as especificacoes gravadas no item continuam na tela', async () => {
  servidor({ produtos: {} });
  await montar();
  expect(valor('AISI 304')).toBeTruthy();
  expect(valor('5')).toBeTruthy();
});

test('[RN-290.08] Fase 5 (achado 1): com o salvar em andamento o valor nao abre para edicao; depois de terminar, a edicao nova vai no salvar seguinte', async () => {
  servidor();
  let solta;
  api.put.mockImplementation((url, corpo) => new Promise((r) => { solta = () => r({ data: { observacoes: `B-${corpo.especificacoes_tecnicas.motor_central_cv}` } }); }));
  await montar();
  await editar('5', '6');
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  // durante o salvar: clicar num valor nao abre o campo (antes abria, e a edicao era desmarcada no fim do salvar)
  await act(async () => { valor('ESCOVADO').click(); });
  expect(container.querySelector('input.spec-input')).toBeNull();
  await act(async () => { solta(); });
  await esperar(() => toast.success.mock.calls.length > 0);
  await editar('ESCOVADO', 'POLIDO');
  await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
  await esperar(() => api.put.mock.calls.length === 2);
  expect(api.put.mock.calls[1][1]).toEqual({
    especificacoes_tecnicas: { acabamento: 'POLIDO', motor_central_cv: '6' }, observacoes_lidas: 'B-6',
  });
});

test('[RN-290.14] Fase 5 (achado 2): GERAR PDF com alteracao nao salva avisa e nao gera; salvo, gera', async () => {
  servidor();
  api.put.mockResolvedValue({ data: { observacoes: 'B' } });
  api.post.mockResolvedValue({ data: {} });
  const abrir = window.open;
  window.open = jest.fn(() => null);
  try {
    await montar();
    await editar('5', '8');
    await act(async () => { botao('GERAR PDF').click(); });
    expect(toast.warning).toHaveBeenCalledWith('Há alterações não salvas nas especificações: clique em SALVAR ALTERAÇÕES antes de gerar o PDF.');
    expect(api.post).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
    await act(async () => { botao('SALVAR ALTERAÇÕES').click(); });
    await esperar(() => toast.success.mock.calls.length > 0);
    await act(async () => { botao('GERAR PDF').click(); });
    await esperar(() => api.post.mock.calls.length > 0);
    expect(api.post).toHaveBeenCalledWith('/operacional/ordens-servico/77/gerar-pdf');
  } finally {
    window.open = abrir;
  }
});

test('[RN-290.11] Fase 5 (achado 5): a leitura dos itens da OS falha — so consulta, sem o SALVAR, com a frase da falha (nao "vem da proposta")', async () => {
  api.get.mockImplementation((url) => {
    if (url === '/operacional/ordens-servico/77/itens') return Promise.reject(Object.assign(new Error('500'), { response: { status: 500, data: {} } }));
    if (url === '/propostas/5') return Promise.resolve({ data: { id: 5, itens: [{ id: 31, codigo_produto: 'MX-1', descricao: 'MISTURADOR', quantidade: 1 }] } });
    if (PRODUTOS[url]) return Promise.resolve({ data: PRODUTOS[url] });
    return Promise.reject(new Error(`GET ${url}`));
  });
  await montar();
  expect(container.textContent).toContain('Não foi possível carregar os itens desta OS: as especificações abaixo são as da proposta, só para consulta. Recarregue a tela para editar.');
  expect(container.textContent).not.toContain('Os itens desta OS vêm da proposta');
  expect(valor('CARBONO')).toBeTruthy();
  expect(botao('SALVAR ALTERAÇÕES')).toBeUndefined();
});
