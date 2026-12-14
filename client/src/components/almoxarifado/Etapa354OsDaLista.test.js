/**
 * Etapa 354 (C426, B1762 a B1764) — a requisição escolhe a OS só da lista.
 *
 * As duas telas de nova requisição (cesta e RequisicaoForm) perdem o campo de digitar o número: o campo é um só, "OS *", com as OS da lista
 * (a primeira opção, "Escolha a OS"). Enviar sem OS não manda nada e avisa (RN-354.05); a lista que não carregou avisa e o envio continua
 * recusado (RN-354.06); rascunho sem OS continua. O detalhe da requisição antiga, digitada, marca o texto com "(digitada)" (RN-354.07).
 * Mock só na fronteira HTTP, com o corpo do contrato da aux de OS: [{ id, numero_os, status }].
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=Etapa354
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicaoMaterialCesta from './RequisicaoMaterialCesta';
import RequisicaoForm from './RequisicaoForm';
import RequisicoesMaterialContext from './RequisicoesMaterialContext';
import { textoOsDaRequisicao } from './requisicaoLabels';
import api from '../../services/api';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn(), warn: jest.fn() },
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Fulano' } }),
}));

const MSG_DA_LISTA = 'Escolha a OS da lista: toda saída de material precisa estar vinculada a uma OS';
const MSG_LISTA_FALHOU = 'Não foi possível carregar as OS cadastradas — recarregue a página para escolher a OS.';
const ORDENS = [
  { id: 7, numero_os: 'OS-2026-058', status: 'em_andamento' },
  { id: 12, numero_os: 'OS-2026-061', status: 'aberta' },
];
const MATERIAL = {
  id: 5, nome: 'Parafuso M8', codigo: 'PAR-08', unidade: 'UN', quantidade_atual: 40, disponibilidade: 'em_estoque',
};
const CTX_CESTA = {
  setor: 'Comercial', moduloOrigem: 'comercial', basePath: '/comercial', label: 'Comercial',
  tipoSetor: 'administrativo', useCesta: true, warehouseMode: false,
};

let falharLista = false;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  falharLista = false;
  api.get.mockImplementation((url) => {
    if (url.endsWith('/aux/ordens-servico')) {
      return falharLista ? Promise.reject({ response: { status: 500, data: { error: 'boom' } } }) : Promise.resolve({ data: ORDENS });
    }
    if (url === '/requisicoes-material/materiais' || url === '/almoxarifado/materiais') return Promise.resolve({ data: [MATERIAL] });
    return Promise.resolve({ data: [] });
  });
  api.post.mockImplementation((url) => (url === '/requisicoes-material/disponibilidade'
    ? Promise.resolve({ data: [] })
    : Promise.resolve({ data: { id: 1, numero: 'REQ-0354', aprovacao: 'manual' } })));
});

let container; let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => {
  for (let i = 0; i < 3; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
};
const $ = (id) => container.querySelector(`[data-testid="${id}"]`);
const botao = (t) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === t);
async function clicar(b) {
  await act(async () => { b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}
async function escolher(select, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => {
    setter.call(select, valor);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
const postsCriacao = (url) => api.post.mock.calls.filter(([u]) => u === url);
const rotuloDe = (sel) => container.querySelector(`label[for="${sel.id}"]`)?.textContent;

async function renderizarCesta(ctx = CTX_CESTA) {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <RequisicoesMaterialContext.Provider value={ctx}>
          <RequisicaoMaterialCesta />
        </RequisicoesMaterialContext.Provider>
      </MemoryRouter>,
    );
  });
  await esperarEfeitos();
  await clicar(botao('Adicionar'));
}
const enviarCesta = () => clicar(botao('Enviar solicitação'));

async function renderizarForm() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/x/requisicoes-material/nova?material_id=5']}>
        <RequisicaoForm />
      </MemoryRouter>,
    );
  });
  await esperarEfeitos();
}
async function enviarForm() {
  const form = container.querySelector('form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperarEfeitos();
}

describe('Cesta — a OS só da lista (Etapa 354)', () => {
  test('[RN-354.04] um campo só, "OS *": a primeira opção é "Escolha a OS" e não há campo de digitar o número', async () => {
    await renderizarCesta();
    const sel = $('cesta-os-select');
    expect(rotuloDe(sel)).toBe('OS *');
    expect([...sel.options].map((o) => [o.value, o.textContent])).toEqual([
      ['', 'Escolha a OS'], ['7', 'OS-2026-058 (em_andamento)'], ['12', 'OS-2026-061 (aberta)'],
    ]);
    expect($('cesta-os-numero')).toBeNull();
    expect(container.querySelector('input[name="os_referencia"]')).toBeNull();
  });

  test('[RN-354.05] enviar sem OS: nenhum POST e a mensagem junto do campo; escolher a OS apaga a mensagem', async () => {
    await renderizarCesta();
    await enviarCesta();
    expect(postsCriacao('/requisicoes-material')).toHaveLength(0);
    expect($('cesta-os-erro').textContent).toBe(MSG_DA_LISTA);
    expect($('cesta-os-erro').closest('.engc-obs')).toBe($('cesta-os-select').closest('.engc-obs'));
    await escolher($('cesta-os-select'), '12');
    expect($('cesta-os-erro')).toBeNull();
  });

  test('[RN-354.04] escolher a OS manda os_id numérico e o número dela', async () => {
    await renderizarCesta();
    await escolher($('cesta-os-select'), '7');
    await enviarCesta();
    const posts = postsCriacao('/requisicoes-material');
    expect(posts).toHaveLength(1);
    expect(posts[0][1]).toEqual(expect.objectContaining({ os_id: 7, os_referencia: 'OS-2026-058' }));
  });

  test('[RN-354.06] a lista não carregou: o aviso diz para recarregar e o envio continua recusado', async () => {
    falharLista = true;
    await renderizarCesta();
    expect($('cesta-os-aviso').textContent).toBe(MSG_LISTA_FALHOU);
    await enviarCesta();
    expect(postsCriacao('/requisicoes-material')).toHaveLength(0);
    expect($('cesta-os-erro').textContent).toBe(MSG_DA_LISTA);
  });

  test('[RN-354.05] rascunho (no almoxarifado) sem OS: um POST com os_id null', async () => {
    await renderizarCesta({ ...CTX_CESTA, warehouseMode: true });
    await clicar(botao('Salvar rascunho'));
    const posts = postsCriacao('/requisicoes-material');
    expect(posts).toHaveLength(1);
    expect(posts[0][1]).toEqual(expect.objectContaining({ salvar_rascunho: true, os_id: null, os_referencia: '' }));
  });
});

describe('Nova Requisição — a OS só da lista (Etapa 354)', () => {
  test('[RN-354.04] um campo só, "OS *", sem campo de digitar; escolher manda os_id e o número', async () => {
    await renderizarForm();
    const sel = $('req-os-select');
    expect(rotuloDe(sel)).toBe('OS *');
    expect(sel.options[0].value).toBe('');
    expect(sel.options[0].textContent).toBe('Escolha a OS');
    expect($('req-os-numero')).toBeNull();
    await escolher(sel, '12');
    await enviarForm();
    expect(api.post).toHaveBeenCalledTimes(1);
    const [url, payload] = api.post.mock.calls[0];
    expect(url).toBe('/almoxarifado/requisicoes');
    expect(payload).toEqual(expect.objectContaining({ os_id: 12, os_referencia: 'OS-2026-061' }));
  });

  test('[RN-354.05] enviar sem OS: nenhum POST e o aviso "Escolha a OS da lista…"', async () => {
    await renderizarForm();
    await enviarForm();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(MSG_DA_LISTA);
  });

  test('[RN-354.05] "Salvar Rascunho" sem OS: um POST com os_id null', async () => {
    await renderizarForm();
    await clicar(botao('Salvar Rascunho'));
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).toEqual(expect.objectContaining({ salvar_rascunho: true, os_id: null }));
    expect(toast.error).not.toHaveBeenCalledWith(MSG_DA_LISTA);
  });

  test('[RN-354.06] a lista não carregou: o aviso diz para recarregar e o envio continua recusado', async () => {
    falharLista = true;
    await renderizarForm();
    expect($('req-os-aviso').textContent).toBe(MSG_LISTA_FALHOU);
    await enviarForm();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(MSG_DA_LISTA);
  });
});

describe('O texto da OS no detalhe (Etapa 354, RN-354.07)', () => {
  test('antiga, digitada (sem os_id): o texto com "(digitada)"; com OS cadastrada: só o número; sem nada: "—"', () => {
    expect(textoOsDaRequisicao({ os_id: null, os_referencia: 'MANUT 22' })).toBe('MANUT 22 (digitada)');
    expect(textoOsDaRequisicao({ os_id: 7, os_referencia: 'OS-2026-058' })).toBe('OS-2026-058');
    expect(textoOsDaRequisicao({ os_id: null, os_referencia: '  ' })).toBe('—');
    expect(textoOsDaRequisicao({ os_id: null, os_referencia: null })).toBe('—');
  });
});
