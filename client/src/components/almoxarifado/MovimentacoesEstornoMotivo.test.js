/**
 * Etapa 344 (RN-344.07) — a janela de estorno oferece o motivo da lista.
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa344-motivo-da-lista-no-estorno.md
 *
 * Ao abrir a janela, a tela busca `GET /almoxarifado/motivos-movimentacao?tipo=ESTORNO`. Com motivos: select "Selecionar motivo..." +
 * os motivos + "Outro (digitar)"; motivo escolhido → complemento opcional e o envio `{ motivo_id, justificativa? }`; "Outro" → o texto
 * livre de antes, envio `{ motivo }`. Lista vazia ou busca que falha → só o texto livre, como antes. Confirmar desabilitado sem motivo.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MovimentacoesEstornoMotivo --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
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

jest.mock('./ExtratoMaterialModal', () => ({
  __esModule: true,
  default: () => null,
}));

const URL_ESTORNO = '/almoxarifado/motivos-movimentacao?tipo=ESTORNO';
const DUPLICIDADE = { id: 31, nome: 'Lançado em duplicidade', tipos: ['ESTORNO'], ativo: 1 };
const QTD_ERRADA = { id: 32, nome: 'Quantidade digitada errada', tipos: ['ESTORNO', 'AJUSTE'], ativo: 1 };

const SAIDA = {
  id: 1, tipo: 'SAIDA', material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', unidade: 'PC',
  quantidade: 10, saldo_anterior: 100, saldo_posterior: 90, usuario_nome: 'Maria', created_at: '2026-08-08T10:00:00Z', cancelado: 0,
};

let container;
let root;
let motivosEstorno; // () => Promise
let obrigatorios; // () => Promise — Etapa 360: a escolha da lista obrigatoria (GET /obrigatorios)

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  motivosEstorno = () => Promise.resolve({ data: [DUPLICIDADE, QTD_ERRADA] });
  obrigatorios = () => Promise.resolve({ data: { tipos: [] } });
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: [SAIDA] });
    if (url === URL_ESTORNO) return motivosEstorno();
    if (url === '/almoxarifado/motivos-movimentacao/obrigatorios') return obrigatorios();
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

async function abrirEstorno() {
  await act(async () => {
    root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>);
  });
  await esperar();
  const botao = container.querySelector('.almox-table tbody tr .almox-btn-icon.danger');
  await act(async () => { botao.click(); });
  await esperar();
}

function preencher(el, valor) {
  const proto = { SELECT: window.HTMLSelectElement, TEXTAREA: window.HTMLTextAreaElement }[el.tagName] || window.HTMLInputElement;
  const setValue = Object.getOwnPropertyDescriptor(proto.prototype, 'value').set;
  act(() => {
    setValue.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

const selectMotivo = () => container.querySelector('#estorno-motivo-cadastro');
const texto = () => container.querySelector('.almox-modal textarea');
const complemento = () => container.querySelector('#estorno-motivo-complemento');
const confirmar = () => [...container.querySelectorAll('.almox-modal button')].find((b) => b.textContent === 'Confirmar Estorno');

describe('RN-344.07 — motivo da lista na janela de estorno', () => {
  test('busca os motivos do ESTORNO e mostra o select com "Selecionar motivo...", os motivos e "Outro (digitar)", sem o texto', async () => {
    await abrirEstorno();
    expect(api.get).toHaveBeenCalledWith(URL_ESTORNO);
    const sel = selectMotivo();
    expect(sel).not.toBeNull();
    expect([...sel.options].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Lançado em duplicidade', 'Quantidade digitada errada', 'Outro (digitar)']);
    expect(texto()).toBeNull();
    expect(confirmar().disabled).toBe(true);
  });

  test('motivo escolhido + complemento: envia { motivo_id, justificativa } e nao manda texto', async () => {
    await abrirEstorno();
    preencher(selectMotivo(), String(DUPLICIDADE.id));
    expect(complemento()).not.toBeNull();
    expect(confirmar().disabled).toBe(false);
    preencher(complemento(), '  nota 123  ');
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo_id: 31, justificativa: 'nota 123' });
  });

  test('motivo escolhido sem complemento: envia so { motivo_id }', async () => {
    await abrirEstorno();
    preencher(selectMotivo(), String(QTD_ERRADA.id));
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo_id: 32 });
  });

  test('"Outro (digitar)": mostra o texto livre e envia { motivo } como antes', async () => {
    await abrirEstorno();
    preencher(selectMotivo(), 'OUTRO');
    expect(complemento()).toBeNull();
    expect(texto()).not.toBeNull();
    expect(confirmar().disabled).toBe(true);
    preencher(texto(), 'lancei errado');
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo: 'lancei errado' });
  });

  test('lista vazia: so o texto livre, sem select (como antes)', async () => {
    motivosEstorno = () => Promise.resolve({ data: [] });
    await abrirEstorno();
    expect(selectMotivo()).toBeNull();
    expect(texto()).not.toBeNull();
    preencher(texto(), 'sem cadastro');
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo: 'sem cadastro' });
  });

  test('busca que falha: so o texto livre, a janela nao trava', async () => {
    motivosEstorno = () => Promise.reject(new Error('rede'));
    await abrirEstorno();
    expect(selectMotivo()).toBeNull();
    expect(texto()).not.toBeNull();
    preencher(texto(), 'falhou a lista');
    expect(confirmar().disabled).toBe(false);
  });

  test('texto digitado antes de a lista chegar vira "Outro" e nao se perde', async () => {
    let soltar;
    motivosEstorno = () => new Promise((r) => { soltar = r; });
    await abrirEstorno();
    expect(selectMotivo()).toBeNull();
    preencher(texto(), 'digitei antes');
    await act(async () => { soltar({ data: [DUPLICIDADE] }); });
    await esperar();
    expect(selectMotivo().value).toBe('OUTRO');
    expect(texto().value).toBe('digitei antes');
  });
});

// Etapa 360 (RN-360.06, B1782): ESTORNO marcado na escolha da lista obrigatoria (Configuracoes → Motivos de Movimentacao).
describe('RN-360.06 — estorno com a escolha da lista obrigatoria', () => {
  const EXIGE = 'Movimentação do tipo ESTORNO exige escolher o motivo da lista de motivos cadastrados';
  const SEM_MOTIVO = 'Movimentação do tipo ESTORNO exige escolher o motivo da lista, mas não há motivo ativo para este tipo — '
    + 'cadastre um em Configurações → Motivos de Movimentação';
  const aviso = () => container.querySelector('[data-testid="estorno-motivo-obrigatorio"]');

  test('marcado: sem "Outro (digitar)", a frase do servidor ate escolher, e o envio leva motivo_id', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['ESTORNO'] } });
    await abrirEstorno();
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/motivos-movimentacao/obrigatorios');
    expect([...selectMotivo().options].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Lançado em duplicidade', 'Quantidade digitada errada']);
    expect(texto()).toBeNull();
    expect(aviso().textContent).toBe(EXIGE);
    expect(confirmar().disabled).toBe(true);
    preencher(selectMotivo(), String(DUPLICIDADE.id));
    expect(aviso()).toBeNull();
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo_id: 31 });
  });

  test('marcado com a lista vazia: a frase de "sem motivo ativo" no lugar do texto e nada enviado', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['ESTORNO'] } });
    motivosEstorno = () => Promise.resolve({ data: [] });
    await abrirEstorno();
    expect(texto()).toBeNull();
    expect(aviso().textContent).toBe(SEM_MOTIVO);
    expect(confirmar().disabled).toBe(true);
    await act(async () => { confirmar().click(); });
    expect(api.post).not.toHaveBeenCalled();
  });

  test('marcado, texto digitado antes de a lista chegar: some, e nada de "Outro" (B1726)', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['ESTORNO'] } });
    let soltar;
    motivosEstorno = () => new Promise((r) => { soltar = r; });
    await abrirEstorno();
    preencher(texto(), 'digitei antes');
    await act(async () => { soltar({ data: [DUPLICIDADE] }); });
    await esperar();
    expect(selectMotivo().value).toBe('');
    expect(texto()).toBeNull();
    expect(confirmar().disabled).toBe(true);
  });

  test('marcado, mas a busca dos motivos falha: o texto de antes (o servidor decide)', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['ESTORNO'] } });
    motivosEstorno = () => Promise.reject(new Error('rede'));
    await abrirEstorno();
    expect(aviso()).toBeNull();
    preencher(texto(), 'sem lista');
    await act(async () => { confirmar().click(); });
    await esperar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo: 'sem lista' });
  });

  test('outro tipo marcado (BLOQUEIO) ou a leitura que falha: a janela de antes', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['BLOQUEIO', 'SAIDA'] } });
    await abrirEstorno();
    expect([...selectMotivo().options].map((o) => o.textContent)).toContain('Outro (digitar)');
    expect(aviso()).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
