/**
 * Etapa 352 — o motivo da lista na conclusão da contagem do inventário (RN-352.07). A justificativa do ajuste continua obrigatória; o motivo do
 * cadastro (tipo AJUSTE_INVENTARIO) é um complemento, oferecido no modal Concluir só com "Aplicar ajustes" e quando há motivos ativos — e
 * obrigatório quando AJUSTE_INVENTARIO está marcado na "Escolha da lista obrigatória".
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa352-motivo-da-lista-no-inventario.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/ConferenciaMotivoDaLista --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ConferenciaEstoque from './ConferenciaEstoque';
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

const CONFERENCIAS = [
  { id: 1, numero: 'CONF-0001', status: 'ABERTO', responsavel_nome: 'Ana Souza', data_inicio: '2026-12-14T10:00:00Z', data_fim: null },
];
const CONFERENCIA = {
  id: 1, numero: 'CONF-0001', status: 'ABERTO', modo_cego: false, tolerancia_percentual: 2,
  itens: [
    { id: 10, material_id: 100, material_codigo: 'MAT-1', material_nome: 'Parafuso M8', unidade: 'UN', localizacao: null,
      almoxarifado_codigo: null, quantidade_sistema: 100, quantidade_contada: 99, divergencia: -1, recontagem_necessaria: false, recontado: 0 },
  ],
};
const MOTIVOS_INV = [{ id: 7, nome: 'Erro de contagem', tipos: ['AJUSTE_INVENTARIO'], ativo: 1 }, { id: 8, nome: 'Perda não lançada', tipos: ['AJUSTE_INVENTARIO'], ativo: 1 }];
const URL_MOTIVOS = '/almoxarifado/motivos-movimentacao?tipo=AJUSTE_INVENTARIO';
const URL_OBRIG = '/almoxarifado/motivos-movimentacao/obrigatorios';

let container; let root;
let respostaMotivos;
let tiposObrigatorios;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  respostaMotivos = () => Promise.resolve({ data: MOTIVOS_INV });
  tiposObrigatorios = [];
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/conferencias') return Promise.resolve({ data: CONFERENCIAS });
    if (url === '/almoxarifado/conferencias/1') return Promise.resolve({ data: CONFERENCIA });
    if (url === URL_OBRIG) return Promise.resolve({ data: { tipos: tiposObrigatorios } });
    if (url.startsWith('/almoxarifado/motivos-movimentacao')) return respostaMotivos(url);
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: { success: true, ajustesAplicados: 1, impactoFinanceiro: 0 } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
function botao(t, escopo = container) {
  return [...escopo.querySelectorAll('button')].find((b) => b.textContent.trim().includes(t) || (b.title && b.title.includes(t)));
}
async function clicar(b) {
  await act(async () => { b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}
function preencher(el, valor) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype
    : el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}
function marcar(el, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'checked').set;
  act(() => { setter.call(el, valor); el.dispatchEvent(new Event('click', { bubbles: true })); });
}
const justificativa = () => [...container.querySelectorAll('.almox-modal .almox-field')]
  .find((g) => g.querySelector('label')?.textContent.includes('Justificativa do ajuste'))?.querySelector('textarea');
const campoMotivo = () => container.querySelector('#inv-motivo-lista');
const confirmar = () => botao('Confirmar', container.querySelector('.almox-modal-footer'));

async function abrirModal({ aplicar = true } = {}) {
  await act(async () => { root.render(<MemoryRouter><ConferenciaEstoque /></MemoryRouter>); });
  await esperarEfeitos();
  await clicar(botao('Abrir'));
  if (!aplicar) {
    const cb = [...container.querySelectorAll('input[type="checkbox"]')].find((c) => c.closest('label')?.textContent.includes('Aplicar ajustes'));
    marcar(cb, false);
  }
  await clicar(botao('Concluir Conferência'));
  await esperarEfeitos();
}

describe('ConferenciaEstoque — motivo da lista no Concluir (RN-352.07)', () => {
  test('com Aplicar ajustes e motivos ativos: o campo busca AJUSTE_INVENTARIO e o envio leva motivo_id (número)', async () => {
    await abrirModal();
    expect(api.get).toHaveBeenCalledWith(URL_MOTIVOS);
    const sel = campoMotivo();
    expect(sel).toBeTruthy();
    expect(container.querySelector('label[for="inv-motivo-lista"]').textContent).toBe('Motivo da lista (opcional)');
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Nenhum', 'Erro de contagem', 'Perda não lançada']);
    preencher(sel, '7');
    preencher(justificativa(), 'recontado no turno');
    await clicar(confirmar());
    expect(api.put).toHaveBeenCalledWith('/almoxarifado/conferencias/1/concluir',
      { aplicar_ajustes: true, justificativa_ajuste: 'recontado no turno', motivo_id: 7 });
  });

  test('sem escolher: o envio de antes (sem motivo_id)', async () => {
    await abrirModal();
    expect(campoMotivo()).toBeTruthy();
    preencher(justificativa(), 'recontado no turno');
    await clicar(confirmar());
    const corpo = api.put.mock.calls[0][1];
    expect(corpo).toEqual({ aplicar_ajustes: true, justificativa_ajuste: 'recontado no turno' });
  });

  test('sem Aplicar ajustes: não há campo e o envio não leva motivo_id', async () => {
    await abrirModal({ aplicar: false });
    expect(container.querySelector('.almox-modal')).toBeTruthy();
    expect(campoMotivo()).toBeNull();
    await clicar(confirmar());
    expect(api.put.mock.calls[0][1]).toEqual({ aplicar_ajustes: false });
  });

  test('lista vazia ou busca que falha: o modal de antes, Confirmar com a justificativa', async () => {
    respostaMotivos = () => Promise.resolve({ data: [] });
    await abrirModal();
    expect(justificativa()).toBeTruthy();
    expect(campoMotivo()).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    respostaMotivos = () => Promise.reject(new Error('rede'));
    await abrirModal();
    expect(justificativa()).toBeTruthy();
    expect(campoMotivo()).toBeNull();
    preencher(justificativa(), 'recontado no turno');
    expect(confirmar().disabled).toBe(false);
  });

  test('obrigatória (AJUSTE_INVENTARIO marcado): rótulo com asterisco, sem "Nenhum", Confirmar só com motivo escolhido', async () => {
    tiposObrigatorios = ['SAIDA', 'AJUSTE_INVENTARIO'];
    await abrirModal();
    const sel = campoMotivo();
    expect(sel).toBeTruthy();
    expect(container.querySelector('label[for="inv-motivo-lista"]').textContent).toBe('Motivo da lista *');
    expect([...sel.options].map((o) => o.textContent)).toEqual(['Selecionar motivo...', 'Erro de contagem', 'Perda não lançada']);
    preencher(justificativa(), 'recontado no turno');
    expect(confirmar().disabled).toBe(true);
    preencher(sel, '8');
    expect(confirmar().disabled).toBe(false);
    await clicar(confirmar());
    expect(api.put.mock.calls[0][1]).toEqual({ aplicar_ajustes: true, justificativa_ajuste: 'recontado no turno', motivo_id: 8 });
  });

  test('obrigatória sem motivo ativo: o aviso do servidor no lugar do campo e Confirmar travado', async () => {
    tiposObrigatorios = ['AJUSTE_INVENTARIO'];
    respostaMotivos = () => Promise.resolve({ data: [] });
    await abrirModal();
    expect(campoMotivo()).toBeNull();
    expect(container.querySelector('.almox-modal').textContent).toContain('Movimentação do tipo AJUSTE_INVENTARIO exige escolher o motivo da '
      + 'lista, mas não há motivo ativo para este tipo — cadastre um em Configurações → Motivos de Movimentação');
    preencher(justificativa(), 'recontado no turno');
    expect(confirmar().disabled).toBe(true);
  });

  test('obrigatória e a busca dos motivos falha: não trava (o servidor decide)', async () => {
    tiposObrigatorios = ['AJUSTE_INVENTARIO'];
    respostaMotivos = () => Promise.reject(new Error('rede'));
    await abrirModal();
    expect(campoMotivo()).toBeNull();
    preencher(justificativa(), 'recontado no turno');
    expect(confirmar().disabled).toBe(false);
  });

  test('obrigatória sem Aplicar ajustes: nada é exigido', async () => {
    tiposObrigatorios = ['AJUSTE_INVENTARIO'];
    await abrirModal({ aplicar: false });
    expect(campoMotivo()).toBeNull();
    expect(confirmar().disabled).toBe(false);
  });
});
