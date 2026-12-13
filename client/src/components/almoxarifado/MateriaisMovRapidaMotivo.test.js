/**
 * Etapa 341 — o motivo do CADASTRO na movimentação rápida da tela de Materiais (RN-341.05 a .07).
 *
 * Plano: docs/superpowers/plans/2026-12-12-almoxarifado-etapa341-motivo-na-movimentacao-rapida.md
 *
 * Antes da 341 o modal rápido (botões de entrada e saída da linha do material) tinha só o campo de texto "Motivo". Agora, como a Nova
 * Movimentação (Etapa 66, RN-09): busca `GET /almoxarifado/motivos-movimentacao?tipo=X` e, com lista, oferece o select com os motivos
 * + "Outro (digitar)"; o motivo do cadastro vai como `motivo_id` numérico e SEM `motivo` (o servidor recusa os dois juntos), com o
 * complemento em `justificativa`. Sem lista — ou se a busca falhar — fica o texto de antes.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MateriaisMovRapidaMotivo --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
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
  id: 10, codigo: 'MAT-341', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'PC',
  quantidade_atual: 50, quantidade_minima: 0, quantidade_maxima: 100,
};
const CONSUMO = { id: 9, nome: 'Consumo na manutenção', tipos: ['SAIDA'], ativo: 1 };
const ACERTO = { id: 7, nome: 'Acerto de contagem', tipos: ['AJUSTE'], ativo: 1 };
const MOTIVOS_POR_TIPO = { SAIDA: [CONSUMO], AJUSTE: [ACERTO], ENTRADA: [], DEVOLUCAO: [] };

const ehMotivos = (url) => String(url).startsWith('/almoxarifado/motivos-movimentacao');
const tipoDaUrl = (url) => new URLSearchParams(String(url).split('?')[1] || '').get('tipo');

let container;
let root;
let falharMotivos;
let segurarMotivos; // quando definido, a busca de motivos espera `soltarMotivos()`
let soltarMotivos;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  falharMotivos = false;
  segurarMotivos = false;
  soltarMotivos = null;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [MATERIAL] });
    // Etapa 343: a leitura dos tipos obrigatorios responde aqui (nenhum marcado) — sem isto o startsWith abaixo a tratava como lista
    // de motivos e, com a busca segurada, `soltarMotivos` passava a soltar a promessa errada.
    if (url === '/almoxarifado/motivos-movimentacao/obrigatorios') return Promise.resolve({ data: { tipos: [] } });
    if (ehMotivos(url)) {
      if (falharMotivos) return Promise.reject(new Error('rede'));
      const resposta = { data: MOTIVOS_POR_TIPO[tipoDaUrl(url)] || [] };
      if (segurarMotivos) return new Promise((r) => { soltarMotivos = () => r(resposta); });
      return Promise.resolve(resposta);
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
const complemento = () => container.querySelector('#movr-motivo-complemento');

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

const payload = () => {
  const chamada = api.post.mock.calls.find(([u]) => u === '/almoxarifado/movimentacoes');
  return chamada ? chamada[1] : null;
};

describe('Materiais — movimentação rápida com o motivo do cadastro (Etapa 341)', () => {
  test('[RN-341.05] a saída rápida busca os motivos do tipo e oferece o select com "Outro (digitar)"', async () => {
    await abrirSaida();
    expect(api.get.mock.calls.some(([u]) => ehMotivos(u) && tipoDaUrl(u) === 'SAIDA')).toBe(true);
    expect(selectMotivo()).not.toBeNull();
    const rotulos = [...selectMotivo().querySelectorAll('option')].map((o) => o.textContent);
    expect(rotulos).toEqual(['Selecionar motivo...', 'Consumo na manutenção', 'Outro (digitar)']);
    expect(textoMotivo()).toBeNull();
  });

  test('[RN-341.05] motivo do cadastro: motivo_id numérico, sem motivo; o complemento vai em justificativa', async () => {
    await abrirSaida();
    preencher(selectMotivo(), '9');
    expect(complemento()).not.toBeNull();
    preencher(complemento(), ' troca da bomba ');
    await enviar();
    const p = payload();
    expect(p).not.toBeNull();
    expect(p.motivo_id).toBe(9);
    expect(p).not.toHaveProperty('motivo');
    expect(p.justificativa).toBe('troca da bomba');
    expect(p.tipo).toBe('SAIDA');
    expect(p.quantidade).toBe(5);
  });

  test('[RN-341.05] motivo do cadastro sem complemento: nem motivo nem justificativa', async () => {
    await abrirSaida();
    preencher(selectMotivo(), '9');
    await enviar();
    const p = payload();
    expect(p.motivo_id).toBe(9);
    expect(p).not.toHaveProperty('motivo');
    expect(p).not.toHaveProperty('justificativa');
  });

  test('[RN-341.05] "Outro (digitar)": o payload de antes, com o texto e sem motivo_id', async () => {
    await abrirSaida();
    preencher(selectMotivo(), 'OUTRO');
    expect(textoMotivo()).not.toBeNull();
    preencher(textoMotivo(), 'Uso interno');
    await enviar();
    const p = payload();
    expect(p.motivo).toBe('Uso interno');
    expect(p).not.toHaveProperty('motivo_id');
    expect(p).not.toHaveProperty('justificativa');
  });

  test('[RN-341.06] tipo sem motivo cadastrado: só o campo de texto de antes', async () => {
    await abrirEntrada();
    expect(api.get.mock.calls.some(([u]) => ehMotivos(u) && tipoDaUrl(u) === 'ENTRADA')).toBe(true);
    expect(selectMotivo()).toBeNull();
    expect(textoMotivo()).not.toBeNull();
    preencher(textoMotivo(), 'Compra');
    await enviar();
    expect(payload().motivo).toBe('Compra');
    expect(payload()).not.toHaveProperty('motivo_id');
  });

  test('[RN-341.06] a busca falhou: o campo de texto, com o aviso, e a movimentação segue', async () => {
    falharMotivos = true;
    await abrirSaida();
    expect(selectMotivo()).toBeNull();
    expect(textoMotivo()).not.toBeNull();
    expect(container.querySelector('[data-testid="movr-motivos-erro"]').textContent)
      .toBe('Não foi possível carregar os motivos do cadastro — digite o motivo.');
    preencher(textoMotivo(), 'Uso interno');
    await enviar();
    expect(payload().motivo).toBe('Uso interno');
  });

  test('[RN-341.07] trocar o tipo limpa o motivo do cadastro que não serve ao tipo novo', async () => {
    await abrirSaida();
    preencher(selectMotivo(), '9');
    preencher(selectTipo(), 'AJUSTE');
    await esperar();
    expect(api.get.mock.calls.some(([u]) => ehMotivos(u) && tipoDaUrl(u) === 'AJUSTE')).toBe(true);
    expect(selectMotivo().value).toBe('');
    const rotulos = [...selectMotivo().querySelectorAll('option')].map((o) => o.textContent);
    expect(rotulos).toContain('Acerto de contagem');
    // Limpa de verdade, não só some da tela: voltar para Saída não ressuscita a escolha antiga (controle positivo, Etapa 341: sem a
    // limpeza, o select do AJUSTE já mostrava vazio — nenhuma opção com o id 9 — e só a volta denunciava).
    preencher(selectTipo(), 'SAIDA');
    await esperar();
    expect(selectMotivo().value).toBe('');
    preencher(selectTipo(), 'AJUSTE');
    await esperar();
    preencher(selectMotivo(), '7');
    await enviar();
    expect(payload().motivo_id).toBe(7);
    expect(payload().tipo).toBe('AJUSTE');
  });

  test('[RN-341.07] o texto digitado antes de a lista chegar vira "Outro" e continua visível', async () => {
    segurarMotivos = true;
    await abrirSaida();
    expect(selectMotivo()).toBeNull();
    preencher(textoMotivo(), 'Digitado cedo');
    await act(async () => { soltarMotivos(); });
    await esperar();
    expect(selectMotivo().value).toBe('OUTRO');
    expect(textoMotivo().value).toBe('Digitado cedo');
    await enviar();
    expect(payload().motivo).toBe('Digitado cedo');
    expect(payload()).not.toHaveProperty('motivo_id');
  });
});
