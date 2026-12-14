/**
 * Etapa 345 (RN-345.07) — a janela Bloquear material oferece o motivo da lista.
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa345-motivo-da-lista-no-bloqueio.md
 *
 * Ao abrir o Bloquear, a tela busca `GET /almoxarifado/motivos-movimentacao?tipo=BLOQUEIO`. Com motivos: select "Selecionar motivo..." +
 * os motivos + "Outro (digitar)"; motivo escolhido → complemento opcional e o envio `{ quantidade, motivo_id, justificativa? }`; "Outro" →
 * a Justificativa de antes, envio `{ quantidade, justificativa }`. Lista vazia ou busca que falha → só a Justificativa, como antes.
 * O Desbloquear não busca os motivos do BLOQUEIO (desde a Etapa 346 busca os do DESBLOQUEIO — InspecoesDesbloqueioMotivo.test.js).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/InspecoesBloqueioMotivo --watchAll=false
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

const URL_BLOQUEIO = '/almoxarifado/motivos-movimentacao?tipo=BLOQUEIO';
const AVARIA = { id: 41, nome: 'Avaria na prateleira', tipos: ['BLOQUEIO'], ativo: 1 };
const SUSPEITA = { id: 42, nome: 'Suspeita de não conformidade', tipos: ['BLOQUEIO', 'PERDA'], ativo: 1 };

let container;
let root;
let motivosBloqueio; // () => Promise
let obrigatorios; // () => Promise — Etapa 360: GET /obrigatorios
let motivosDesbloqueio; // () => Promise — Etapa 360

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  motivosBloqueio = () => Promise.resolve({ data: [AVARIA, SUSPEITA] });
  obrigatorios = () => Promise.resolve({ data: { tipos: [] } });
  motivosDesbloqueio = () => Promise.resolve({ data: [] });
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/estoque') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 5 }] });
    }
    if (url === URL_BLOQUEIO) return motivosBloqueio();
    if (url === '/almoxarifado/motivos-movimentacao/obrigatorios') return obrigatorios();
    if (url === '/almoxarifado/motivos-movimentacao?tipo=DESBLOQUEIO') return motivosDesbloqueio();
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
  const botao = [...container.querySelectorAll('.almox-header-actions button')].find((b) => b.textContent.trim().includes(textoBotao));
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
  preencher(campoPorLabel('Quantidade'), '5');
}

describe('RN-345.07 — motivo da lista na janela Bloquear material', () => {
  test('busca os motivos do BLOQUEIO e mostra o select com "Selecionar motivo...", os motivos e "Outro (digitar)", sem a justificativa', async () => {
    await abrir('Bloquear');
    expect(api.get).toHaveBeenCalledWith(URL_BLOQUEIO);
    const sel = selectMotivo();
    expect(sel).not.toBeNull();
    expect([...sel.options].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Avaria na prateleira', 'Suspeita de não conformidade', 'Outro (digitar)']);
    expect(justificativa()).toBeNull();
  });

  test('sem escolher motivo nem digitar: não chama a API', async () => {
    await abrir('Bloquear');
    await materialEQuantidade();
    await confirmar();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  test('motivo escolhido + complemento: envia { quantidade, motivo_id, justificativa }', async () => {
    await abrir('Bloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), String(AVARIA.id));
    expect(complemento()).not.toBeNull();
    expect(justificativa()).toBeNull();
    preencher(complemento(), '  caixa amassada  ');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, motivo_id: 41, justificativa: 'caixa amassada' });
  });

  test('motivo escolhido sem complemento: envia só { quantidade, motivo_id }', async () => {
    await abrir('Bloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), String(SUSPEITA.id));
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, motivo_id: 42 });
  });

  test('"Outro (digitar)": mostra a Justificativa e envia { quantidade, justificativa } como antes', async () => {
    await abrir('Bloquear');
    await materialEQuantidade();
    preencher(selectMotivo(), 'OUTRO');
    expect(complemento()).toBeNull();
    expect(justificativa()).not.toBeNull();
    preencher(justificativa(), 'avaria no transporte');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, justificativa: 'avaria no transporte' });
  });

  test('lista vazia: só a Justificativa, sem select (como antes)', async () => {
    motivosBloqueio = () => Promise.resolve({ data: [] });
    await abrir('Bloquear');
    expect(selectMotivo()).toBeNull();
    await materialEQuantidade();
    preencher(justificativa(), 'sem cadastro');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, justificativa: 'sem cadastro' });
  });

  test('busca que falha: só a Justificativa, a janela não trava', async () => {
    motivosBloqueio = () => Promise.reject(new Error('rede'));
    await abrir('Bloquear');
    expect(selectMotivo()).toBeNull();
    await materialEQuantidade();
    preencher(justificativa(), 'falhou a lista');
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, justificativa: 'falhou a lista' });
  });

  test('justificativa digitada antes de a lista chegar vira "Outro" e não se perde', async () => {
    let soltar;
    motivosBloqueio = () => new Promise((r) => { soltar = r; });
    await abrir('Bloquear');
    expect(selectMotivo()).toBeNull();
    preencher(justificativa(), 'digitei antes');
    await act(async () => { soltar({ data: [AVARIA] }); });
    await esperar();
    expect(selectMotivo().value).toBe('OUTRO');
    expect(justificativa().value).toBe('digitei antes');
  });

  // Etapa 346 (RN-346.08): a regra mudou — o Desbloquear passou a buscar os motivos do DESBLOQUEIO. Este mock responde [] a eles, entao
  // a janela fica so com a Justificativa; o que continua valendo aqui e que ele nao busca os do BLOQUEIO.
  test('o Desbloquear não busca os motivos do BLOQUEIO (sem motivo do DESBLOQUEIO, só a Justificativa)', async () => {
    await abrir('Desbloquear');
    expect(api.get).not.toHaveBeenCalledWith(URL_BLOQUEIO);
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/motivos-movimentacao?tipo=DESBLOQUEIO');
    expect(selectMotivo()).toBeNull();
    expect(justificativa()).not.toBeNull();
  });
});

// Etapa 360 (RN-360.06, B1782): BLOQUEIO / DESBLOQUEIO marcados na escolha da lista obrigatoria (Configuracoes → Motivos de Movimentacao).
describe('RN-360.06 — Bloquear e Desbloquear com a escolha da lista obrigatoria', () => {
  const exige = (t) => `Movimentação do tipo ${t} exige escolher o motivo da lista de motivos cadastrados`;
  const semMotivo = (t) => `Movimentação do tipo ${t} exige escolher o motivo da lista, mas não há motivo ativo para este tipo — `
    + 'cadastre um em Configurações → Motivos de Movimentação';
  const aviso = () => container.querySelector('[data-testid="ajuste-motivo-obrigatorio"]');
  const botaoConfirmar = () => [...container.querySelectorAll('.almox-modal-footer button')].find((b) => b.textContent.trim() === 'Confirmar');
  const LAUDO = { id: 51, nome: 'Laudo aprovado', tipos: ['DESBLOQUEIO'], ativo: 1 };

  test('BLOQUEIO marcado: sem "Outro (digitar)"; Confirmar sem escolher mostra a frase do servidor e nao envia; escolhido envia motivo_id', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['BLOQUEIO'] } });
    await abrir('Bloquear');
    expect([...selectMotivo().options].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Avaria na prateleira', 'Suspeita de não conformidade']);
    await materialEQuantidade();
    await confirmar();
    expect(toast.error).toHaveBeenCalledWith(exige('BLOQUEIO'));
    expect(api.post).not.toHaveBeenCalled();
    preencher(selectMotivo(), String(AVARIA.id));
    await confirmar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 5, motivo_id: 41 });
  });

  test('BLOQUEIO marcado com a lista vazia: a frase de "sem motivo ativo" no lugar da justificativa e Confirmar desabilitado', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['BLOQUEIO'] } });
    motivosBloqueio = () => Promise.resolve({ data: [] });
    await abrir('Bloquear');
    expect(justificativa()).toBeNull();
    expect(aviso().textContent).toBe(semMotivo('BLOQUEIO'));
    expect(botaoConfirmar().disabled).toBe(true);
  });

  test('BLOQUEIO marcado, mas a busca dos motivos falha: a justificativa de antes (o servidor decide)', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['BLOQUEIO'] } });
    motivosBloqueio = () => Promise.reject(new Error('rede'));
    await abrir('Bloquear');
    expect(aviso()).toBeNull();
    expect(justificativa()).not.toBeNull();
    expect(botaoConfirmar().disabled).toBe(false);
  });

  test('DESBLOQUEIO marcado: vale no Desbloquear, com a frase do DESBLOQUEIO', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['DESBLOQUEIO'] } });
    motivosDesbloqueio = () => Promise.resolve({ data: [LAUDO] });
    await abrir('Desbloquear');
    expect([...selectMotivo().options].map((o) => o.textContent)).toEqual(['Selecionar motivo...', 'Laudo aprovado']);
    await materialEQuantidade();
    await confirmar();
    expect(toast.error).toHaveBeenCalledWith(exige('DESBLOQUEIO'));
    expect(api.post).not.toHaveBeenCalled();
  });

  test('DESBLOQUEIO marcado nao muda o Bloquear (cada marcacao no seu gesto)', async () => {
    obrigatorios = () => Promise.resolve({ data: { tipos: ['DESBLOQUEIO'] } });
    await abrir('Bloquear');
    expect([...selectMotivo().options].map((o) => o.textContent)).toContain('Outro (digitar)');
    expect(aviso()).toBeNull();
  });
});
