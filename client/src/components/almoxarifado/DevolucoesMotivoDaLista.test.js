/**
 * Etapa 347 — o motivo da lista na devolução (RN-347.08). O código fixo (Motivo) continua obrigatório; o motivo do cadastro
 * é um complemento opcional, oferecido só quando há motivos ativos de DEVOLUCAO.
 *
 * Plano: docs/superpowers/plans/2026-12-13-almoxarifado-etapa347-motivo-da-lista-na-devolucao.md
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/DevolucoesMotivoDaLista --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import DevolucoesAlmoxarifado from './DevolucoesAlmoxarifado';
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

const MATERIAL = { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', controle_lote: 0, controle_serie: 0 };
const MOTIVOS_DEV = [{ id: 7, nome: 'Fim de obra', tipos: ['DEVOLUCAO'], ativo: 1 }, { id: 8, nome: 'Troca de projeto', tipos: ['DEVOLUCAO'], ativo: 1 }];
const URL_MOTIVOS = '/almoxarifado/motivos-movimentacao?tipo=DEVOLUCAO';

let container;
let root;
let respostaMotivos;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  respostaMotivos = () => Promise.resolve({ data: MOTIVOS_DEV });
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [MATERIAL] });
    if (url === '/almoxarifado/devolucoes') return Promise.resolve({ data: [] });
    if (url.startsWith('/almoxarifado/motivos-movimentacao')) return respostaMotivos(url);
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 9 } });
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

async function abrirModal() {
  await act(async () => { root.render(<MemoryRouter><DevolucoesAlmoxarifado /></MemoryRouter>); });
  await esperarEfeitos();
  const botao = [...container.querySelectorAll('.almox-header-actions button')].find((b) => b.textContent.includes('Nova Devolução'));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}

const campo = (id) => container.querySelector(`#${id}`);

async function preencherBasico() {
  preencher(campo('dev-material'), String(MATERIAL.id));
  await esperarEfeitos();
  preencher(campo('dev-quantidade'), '2');
  preencher(campo('dev-motivo'), 'SOBRA_PROJETO');
}

async function enviar() {
  const form = container.querySelector('.almox-modal form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
}

describe('DevolucoesAlmoxarifado — motivo da lista (Etapa 347, RN-347.08)', () => {
  test('ao abrir a janela busca os motivos do tipo DEVOLUCAO e mostra o campo opcional com "Nenhum" + os motivos', async () => {
    await abrirModal();
    expect(api.get).toHaveBeenCalledWith(URL_MOTIVOS);
    const sel = campo('dev-motivo-lista');
    expect(sel).not.toBeNull();
    expect(container.querySelector('label[for="dev-motivo-lista"]').textContent).toBe('Motivo da lista (opcional)');
    expect([...sel.querySelectorAll('option')].map((o) => [o.value, o.textContent]))
      .toEqual([['', 'Nenhum'], ['7', 'Fim de obra'], ['8', 'Troca de projeto']]);
    // o código fixo continua lá
    expect(campo('dev-motivo')).not.toBeNull();
  });

  test('motivo escolhido vai no envio como motivo_id, junto com o código e as observações', async () => {
    await abrirModal();
    await preencherBasico();
    preencher(campo('dev-motivo-lista'), '8');
    preencher(campo('dev-observacoes'), 'sobrou da obra 12');
    await enviar();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toBe('/almoxarifado/devolucoes');
    expect(api.post.mock.calls[0][1]).toEqual(expect.objectContaining({
      material_id: 10, quantidade: 2, motivo: 'SOBRA_PROJETO', motivo_id: 8, observacoes: 'sobrou da obra 12',
    }));
  });

  test('sem escolher o motivo da lista o envio é o de antes (sem motivo_id)', async () => {
    await abrirModal();
    await preencherBasico();
    await enviar();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('motivo_id');
    expect(api.post.mock.calls[0][1].motivo).toBe('SOBRA_PROJETO');
  });

  test('o código fixo continua obrigatório mesmo com o motivo da lista escolhido', async () => {
    await abrirModal();
    preencher(campo('dev-material'), String(MATERIAL.id));
    await esperarEfeitos();
    preencher(campo('dev-quantidade'), '2');
    preencher(campo('dev-motivo-lista'), '7');
    await enviar();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Informe o motivo da devolução');
  });

  test('lista vazia: a janela fica sem o campo e o envio é o de antes', async () => {
    respostaMotivos = () => Promise.resolve({ data: [] });
    await abrirModal();
    expect(campo('dev-motivo-lista')).toBeNull();
    await preencherBasico();
    await enviar();
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('motivo_id');
  });

  test('busca que falha: a janela fica sem o campo e a devolução continua possível', async () => {
    respostaMotivos = () => Promise.reject(new Error('rede'));
    await abrirModal();
    expect(campo('dev-motivo-lista')).toBeNull();
    await preencherBasico();
    await enviar();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  test('reabrir a janela volta o motivo da lista para "Nenhum"', async () => {
    await abrirModal();
    preencher(campo('dev-motivo-lista'), '7');
    const fechar = [...container.querySelectorAll('.almox-modal button')].find((b) => b.textContent.trim() === 'Cancelar');
    await act(async () => { fechar.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    const botao = [...container.querySelectorAll('.almox-header-actions button')].find((b) => b.textContent.includes('Nova Devolução'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await esperarEfeitos();
    expect(campo('dev-motivo-lista').value).toBe('');
  });
});

// Etapa 360 (RN-360.06, B1782): a marcacao DEVOLUCAO_DE_MATERIAL (a da tela de Devolucoes) na escolha da lista obrigatoria.
describe('DevolucoesAlmoxarifado — escolha da lista obrigatoria (Etapa 360, RN-360.06)', () => {
  const EXIGE = 'A devolução de material exige escolher o motivo da lista de motivos cadastrados';
  const SEM_MOTIVO = 'A devolução de material exige escolher o motivo da lista, mas não há motivo ativo do tipo DEVOLUCAO — '
    + 'cadastre um em Configurações → Motivos de Movimentação';
  const marcados = (tipos, motivos = () => Promise.resolve({ data: MOTIVOS_DEV })) => {
    respostaMotivos = (url) => (url === '/almoxarifado/motivos-movimentacao/obrigatorios'
      ? Promise.resolve({ data: { tipos } }) : motivos());
  };
  const aviso = () => container.querySelector('[data-testid="dev-motivo-obrigatorio"]');
  const botaoRegistrar = () => container.querySelector('.almox-modal button[type="submit"]');

  test('marcada: rotulo com asterisco, "Selecionar motivo..." no lugar de "Nenhum"; enviar sem escolher mostra a frase do servidor', async () => {
    marcados(['DEVOLUCAO_DE_MATERIAL']);
    await abrirModal();
    expect(container.querySelector('label[for="dev-motivo-lista"]').textContent).toBe('Motivo da lista*');
    expect([...campo('dev-motivo-lista').querySelectorAll('option')].map((o) => o.textContent))
      .toEqual(['Selecionar motivo...', 'Fim de obra', 'Troca de projeto']);
    await preencherBasico();
    await enviar();
    expect(toast.error).toHaveBeenCalledWith(EXIGE);
    expect(api.post).not.toHaveBeenCalled();
    preencher(campo('dev-motivo-lista'), '7');
    await enviar();
    expect(api.post.mock.calls[0][1]).toEqual(expect.objectContaining({ motivo: 'SOBRA_PROJETO', motivo_id: 7 }));
  });

  test('marcada com a lista vazia: a frase de "sem motivo ativo" e o Registrar desabilitado', async () => {
    marcados(['DEVOLUCAO_DE_MATERIAL'], () => Promise.resolve({ data: [] }));
    await abrirModal();
    expect(campo('dev-motivo-lista')).toBeNull();
    expect(aviso().textContent).toBe(SEM_MOTIVO);
    expect(botaoRegistrar().disabled).toBe(true);
  });

  test('marcada, mas a busca dos motivos falha: o formulario de antes (o servidor decide)', async () => {
    marcados(['DEVOLUCAO_DE_MATERIAL'], () => Promise.reject(new Error('rede')));
    await abrirModal();
    expect(aviso()).toBeNull();
    await preencherBasico();
    await enviar();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  test('so DEVOLUCAO (a da Nova Movimentacao) marcada: a tela continua opcional (B1739)', async () => {
    marcados(['DEVOLUCAO']);
    await abrirModal();
    expect(container.querySelector('label[for="dev-motivo-lista"]').textContent).toBe('Motivo da lista (opcional)');
    await preencherBasico();
    await enviar();
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
