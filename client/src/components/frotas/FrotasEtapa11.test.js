/**
 * Frota Etapa 11 — a tela: o cadastro do veiculo manda o que leu do km/horimetro (C15, RN-F11.09) e o clique na foto pede o endereco
 * novo (C17, RN-F11.11/12). Contrato: docs/superpowers/plans/2026-11-30-frotas-etapa11-km-do-cadastro-e-foto-vencida.md.
 * So a fronteira HTTP (`api`) e mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa11 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import FrotasEntityPage from './FrotasEntityPage';
import { MiniaturasFotos, ColunaFotos, MSG_FALHA_ABRIR_FOTO, MSG_ABA_BLOQUEADA } from './FotosFrota';
import api from '../../services/api';
import { fetchFrotasMeta } from '../../utils/frotasApi';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), defaults: {} },
}));
jest.mock('../../utils/frotasApi', () => ({
  ...jest.requireActual('../../utils/frotasApi'),
  fetchFrotasMeta: jest.fn(),
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] }, logout: jest.fn() }),
}));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const CARRO = {
  id: 1, placa: 'KMC0001', marca: 'Fiat', modelo: 'Strada', km_atual: 1800, horimetro_atual: 0, tipo_medicao: 'km', cor: 'branco',
  status: 'ativo', combustivel: 'diesel',
};
const MSG_KM = 'O KM atual deste veículo mudou para 2.500 km enquanto o cadastro estava aberto. Confira o número e salve de novo.';
const URL_A = (n) => `/api/uploads/frotas-anexos/frota-${n}.jpg?exp=1&sig=x`;
const URL_NOVA = (n) => `/api/uploads/frotas-anexos/frota-${n}.jpg?exp=999&sig=nova`;

let container;
let root;
let abrirOriginal;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  fetchFrotasMeta.mockResolvedValue({ statusVeiculo: ['ativo'], combustiveis: ['diesel'] });
  api.get.mockImplementation((url) => {
    if (url === '/frotas/veiculos') return Promise.resolve({ data: [CARRO] });
    if (url === '/frotas/motoristas') return Promise.resolve({ data: [{ id: 3, nome: 'Jose', status: 'ativo' }] });
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: {} });
  api.post.mockResolvedValue({ data: {} });
  abrirOriginal = window.open;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.open = abrirOriginal;
  jest.clearAllMocks();
});

function campo(rotulo) {
  const grupo = [...container.querySelectorAll('.frotas-form-group')].find((g) => g.querySelector('label')?.textContent.trim() === rotulo);
  if (!grupo) throw new Error(`campo ${rotulo} nao encontrado`);
  return grupo.querySelector('input, select, textarea');
}
function digitar(el, valor) {
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const clicar = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }); };
const salvar = async () => {
  await act(async () => {
    container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
};
async function abrirEdicao(entidade = 'veiculos') {
  await act(async () => { root.render(<MemoryRouter><FrotasEntityPage entityKey={entidade} /></MemoryRouter>); });
  await clicar(container.querySelector('.frotas-actions .frotas-action-btn'));
}

// ── C15 ──────────────────────────────────────────────────────────────────────

describe('RN-F11.09 o cadastro do veiculo manda o que leu', () => {
  test('o PUT leva leituras_lidas com o km e o horimetro da linha aberta', async () => {
    await abrirEdicao();
    digitar(campo('Cor'), 'azul');
    await salvar();
    expect(api.put).toHaveBeenCalledTimes(1);
    const [url, corpo] = api.put.mock.calls[0];
    expect(url).toBe('/frotas/veiculos/1');
    expect(corpo.leituras_lidas).toEqual({ km_atual: 1800, horimetro_atual: 0, status: 'ativo' });
    expect(corpo.cor).toBe('azul');
  });

  test('o Novo Veiculo (POST) nao leva leituras_lidas; o Motorista (outra entidade) tambem nao', async () => {
    await act(async () => { root.render(<MemoryRouter><FrotasEntityPage entityKey="veiculos" /></MemoryRouter>); });
    await clicar([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Novo Veículo')));
    digitar(campo('Placa / Identificação *'), 'NOV0001');
    await salvar();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('leituras_lidas');

    act(() => root.unmount());
    root = createRoot(container);
    await abrirEdicao('motoristas');
    await salvar();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('leituras_lidas');
  });

  test('409 LEITURA_MUDOU: toast literal, a janela fica, o mexido fica como digitado, o nao mexido mostra o de agora; salvar de novo leva o lido novo', async () => {
    api.put.mockRejectedValueOnce({
      response: { status: 409, data: { error: MSG_KM, code: 'LEITURA_MUDOU', leituras_atuais: { km_atual: 2500, horimetro_atual: 7 } } },
    });
    await abrirEdicao();
    digitar(campo('KM Atual'), '1900');
    await salvar();
    expect(toast.error).toHaveBeenCalledWith(MSG_KM);
    expect(container.querySelector('form')).not.toBeNull();
    expect(campo('KM Atual').value).toBe('1900');
    expect(campo('Horímetro Atual').value).toBe('7');
    await salvar();
    expect(api.put).toHaveBeenCalledTimes(2);
    const corpo = api.put.mock.calls[1][1];
    expect(corpo.leituras_lidas).toEqual({ km_atual: 2500, horimetro_atual: 7, status: 'ativo' });
    expect(Number(corpo.km_atual)).toBe(1900);
    expect(Number(corpo.horimetro_atual)).toBe(7);
  });

  test('outro erro (400) nao mexe no lido', async () => {
    api.put.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Placa é obrigatória' } } });
    await abrirEdicao();
    await salvar();
    await salvar();
    expect(api.put.mock.calls[1][1].leituras_lidas).toEqual({ km_atual: 1800, horimetro_atual: 0, status: 'ativo' });
  });
});

// ── C17 ──────────────────────────────────────────────────────────────────────

function abaFalsa() {
  return { location: { href: '' }, close: jest.fn(), opener: {} };
}

describe('RN-F11.11 o clique na foto pede o endereco novo', () => {
  test('Meus registros / janela: abre a aba ja, pede /frotas/anexos/:id/url e leva a aba ao endereco novo', async () => {
    const aba = abaFalsa();
    window.open = jest.fn(() => aba);
    api.get.mockResolvedValueOnce({ data: { id: 31, url: URL_NOVA(31) } });
    await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
    const link = container.querySelector('a.frota-fotos-link');
    expect(link.getAttribute('href')).toBe(URL_A(31));
    await clicar(link);
    expect(window.open).toHaveBeenCalledWith('', '_blank');
    expect(api.get).toHaveBeenCalledWith('/frotas/anexos/31/url');
    expect(aba.location.href).toBe(URL_NOVA(31));
    expect(aba.opener).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('coluna Fotos do gestor: a 1a miniatura e o "+N" pedem o endereco da propria foto', async () => {
    window.open = jest.fn(() => abaFalsa());
    api.get.mockImplementation((url) => Promise.resolve({ data: { url: URL_NOVA(url.split('/')[3]) } }));
    await act(async () => {
      root.render(<ColunaFotos anexos={[{ id: 41, url: URL_A(41) }, { id: 42, url: URL_A(42) }]} titulo="Fotos" />);
    });
    await clicar(container.querySelector('a.frota-fotos-link'));
    await clicar(container.querySelector('a.frota-fotos-mais-n'));
    expect(api.get.mock.calls.map((c) => c[0])).toEqual(['/frotas/anexos/41/url', '/frotas/anexos/42/url']);
  });

  test('404: a aba fecha e o toast mostra a mensagem do servidor; sem resposta, a mensagem generica', async () => {
    const aba = abaFalsa();
    window.open = jest.fn(() => aba);
    api.get.mockRejectedValueOnce({ response: { status: 404, data: { error: 'Foto não encontrada' } } });
    await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
    await clicar(container.querySelector('a.frota-fotos-link'));
    expect(aba.close).toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Foto não encontrada');
    api.get.mockRejectedValueOnce(new Error('Network Error'));
    await clicar(container.querySelector('a.frota-fotos-link'));
    expect(toast.error).toHaveBeenLastCalledWith(MSG_FALHA_ABRIR_FOTO);
  });

  test('Ctrl+clique fica com o navegador (sem pedido); aba bloqueada ainda tenta abrir o endereco novo', async () => {
    window.open = jest.fn(() => null);
    api.get.mockResolvedValue({ data: { url: URL_NOVA(31) } });
    await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
    const link = container.querySelector('a.frota-fotos-link');
    await act(async () => { link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })); });
    expect(api.get).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
    await clicar(link);
    expect(window.open).toHaveBeenLastCalledWith(URL_NOVA(31), '_blank');
    // Fase 5: bloqueou de novo -> avisa (antes o clique cancelava o link e nada acontecia)
    expect(toast.error).toHaveBeenCalledWith(MSG_ABA_BLOQUEADA);
  });

  test('aba bloqueada na 1a e aberta na 2a: sem aviso, sem opener', async () => {
    const outra = abaFalsa();
    window.open = jest.fn().mockReturnValueOnce(null).mockReturnValueOnce(outra);
    api.get.mockResolvedValue({ data: { url: URL_NOVA(31) } });
    await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
    await clicar(container.querySelector('a.frota-fotos-link'));
    expect(outra.opener).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('base da API absoluta: a aba vai ao endereco novo na origem da API (resolverUrlAssinada), nao na do front', async () => {
    const aba = abaFalsa();
    window.open = jest.fn(() => aba);
    api.defaults.baseURL = 'https://api.exemplo.com/api';
    try {
      api.get.mockResolvedValue({ data: { url: URL_NOVA(31) } });
      await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
      await clicar(container.querySelector('a.frota-fotos-link'));
      expect(aba.location.href).toBe(`https://api.exemplo.com${URL_NOVA(31)}`);
      await act(async () => { container.querySelector('img.frota-fotos-miniatura').dispatchEvent(new Event('error')); });
      expect(container.querySelector('img.frota-fotos-miniatura').getAttribute('src')).toBe(`https://api.exemplo.com${URL_NOVA(31)}`);
    } finally { delete api.defaults.baseURL; }
  });
});

describe('RN-F11.12 a miniatura que nao carregou pede o endereco novo uma vez', () => {
  test('erro da imagem -> um pedido, src trocado; erro de novo -> nenhum pedido a mais', async () => {
    api.get.mockResolvedValue({ data: { url: URL_NOVA(31) } });
    await act(async () => { root.render(<MiniaturasFotos anexos={[{ id: 31, url: URL_A(31) }]} />); });
    const img = container.querySelector('img.frota-fotos-miniatura');
    expect(img.getAttribute('src')).toBe(URL_A(31));
    await act(async () => { img.dispatchEvent(new Event('error')); });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(container.querySelector('img.frota-fotos-miniatura').getAttribute('src')).toBe(URL_NOVA(31));
    await act(async () => { container.querySelector('img.frota-fotos-miniatura').dispatchEvent(new Event('error')); });
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
