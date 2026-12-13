/**
 * Etapa 342 (RN-342.08, B1720/B1723) — o bloco "Escolha da lista obrigatória" na aba Motivos de Movimentação
 * (`TabMotivosMovimentacao`, ConfiguracoesAlmoxarifado.js).
 *
 * Contrato congelado por `server/tests/api/motivoDaListaObrigatorio.api.test.js`:
 *   GET /almoxarifado/motivos-movimentacao/obrigatorios -> { tipos: string[] }
 *   PUT /almoxarifado/motivos-movimentacao/obrigatorios { tipos } -> { tipos } (gate `configurar`)
 *
 * O que SO o cliente prova: o resumo (ligada/desligada), o aviso "sem motivo ativo" ao lado do tipo marcado que nao tem motivo ativo
 * (B1723), os checkboxes vindos de `/tipos` e marcados pelo GET, o PUT na ORDEM DO SERVIDOR, a mensagem do servidor na recusa, e o
 * "Alterar" so com `configurar`.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MotivosObrigatoriosConfig --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ConfiguracoesAlmoxarifado from './ConfiguracoesAlmoxarifado';
import api from '../../services/api';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Admin', perfil_almoxarifado: 'ADMINISTRADOR' } }),
}));

jest.mock('../../services/permissionsCache', () => ({
  getEffectiveUser: (u) => u,
}));

let mockPode = () => true;
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  invalidarAlmoxPermissoes: jest.fn(),
  useAlmoxPermissoes: () => ({
    perfil: 'ADMINISTRADOR',
    pode: (acao) => mockPode(acao),
    bloquearSeNaoPode: (acao) => mockPode(acao),
    loading: false,
  }),
}));

const MOTIVOS = [
  { id: 7, nome: 'Avaria no manuseio', tipos: ['AJUSTE', 'PERDA'], ativo: 1 },
  { id: 9, nome: 'Obsoleto', tipos: ['SAIDA'], ativo: 0 },
];
const TIPOS = ['ENTRADA', 'SAIDA', 'AJUSTE', 'PERDA', 'TIPO_SO_DO_FIXTURE'];
let mockObrigatorios;

let container;
let root;

beforeEach(() => {
  jest.clearAllMocks();
  mockPode = () => true;
  mockObrigatorios = () => Promise.resolve({ data: { tipos: ['SAIDA', 'AJUSTE'] } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation((url) => {
    const u = String(url);
    if (u === '/almoxarifado/motivos-movimentacao/tipos') return Promise.resolve({ data: TIPOS });
    if (u === '/almoxarifado/motivos-movimentacao/obrigatorios') return mockObrigatorios();
    if (u.startsWith('/almoxarifado/motivos-movimentacao')) return Promise.resolve({ data: MOTIVOS });
    return Promise.resolve({ data: [] });
  });
  api.put.mockImplementation((url, corpo) => Promise.resolve({ data: { tipos: corpo.tipos } }));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderAba() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/configuracoes?tab=motivos-movimentacao']}>
        <ConfiguracoesAlmoxarifado />
      </MemoryRouter>
    );
  });
}

const bloco = () => container.querySelector('[data-testid="motivos-obrigatorios"]');
const botao = (regex) => [...(bloco()?.querySelectorAll('button') || [])].find((b) => regex.test(b.textContent)) || null;
const caixa = (tipo) => bloco()?.querySelector(`input[type="checkbox"][data-obrigatorio="${tipo}"]`) || null;
async function clicar(el) { await act(async () => { el.click(); }); }

describe('RN-342.08 — Escolha da lista obrigatória', () => {
  test('o resumo diz os tipos marcados e avisa "sem motivo ativo" só no tipo marcado sem motivo ativo', async () => {
    await renderAba();
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/motivos-movimentacao/obrigatorios');
    const texto = bloco().textContent;
    expect(texto).toMatch(/Escolha da lista obrigatória/);
    expect(texto).toMatch(/Obrigatória nas movimentações feitas à mão de: SAIDA, AJUSTE/);
    // SAIDA so tem o "Obsoleto", desativado; AJUSTE tem a "Avaria", ativa.
    expect(texto).toMatch(/SAIDA: sem motivo ativo/);
    expect(texto).not.toMatch(/AJUSTE: sem motivo ativo/);
  });

  test('desligada: o resumo diz que o motivo pode ser escolhido ou digitado, sem aviso', async () => {
    mockObrigatorios = () => Promise.resolve({ data: { tipos: [] } });
    await renderAba();
    expect(bloco().textContent).toMatch(/Desligada: em todos os tipos o motivo pode ser escolhido da lista ou digitado\./);
    expect(bloco().textContent).not.toMatch(/sem motivo ativo/);
  });

  test('Alterar: um checkbox por tipo de /tipos, marcados pelo GET; Salvar manda o PUT na ordem do servidor e atualiza o resumo', async () => {
    await renderAba();
    await clicar(botao(/Alterar/));
    expect(bloco().querySelectorAll('input[type="checkbox"]').length).toBe(TIPOS.length);
    expect(caixa('TIPO_SO_DO_FIXTURE')).not.toBeNull();
    expect(caixa('SAIDA').checked).toBe(true);
    expect(caixa('AJUSTE').checked).toBe(true);
    expect(caixa('ENTRADA').checked).toBe(false);
    await clicar(caixa('SAIDA')); // desmarca
    await clicar(caixa('PERDA'));
    await clicar(caixa('ENTRADA'));
    await clicar(botao(/Salvar obrigatórios/));
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put).toHaveBeenCalledWith('/almoxarifado/motivos-movimentacao/obrigatorios', { tipos: ['ENTRADA', 'AJUSTE', 'PERDA'] });
    expect(toast.success).toHaveBeenCalledWith('Escolha da lista obrigatória salva');
    expect(bloco().querySelectorAll('input[type="checkbox"]').length).toBe(0);
    expect(bloco().textContent).toMatch(/Obrigatória nas movimentações feitas à mão de: ENTRADA, AJUSTE, PERDA/);
  });

  // Etapa 344 (B1728, RN-344.02): /tipos passou a trazer ESTORNO (o cadastro de motivos o aceita), mas a escolha da lista obrigatoria
  // nao — o servidor recusa ESTORNO no PUT. A caixa ESTORNO nao aparece aqui; as outras continuam.
  test('RN-344.02: ESTORNO vindo de /tipos nao vira caixa da escolha obrigatoria', async () => {
    const comEstorno = [...TIPOS, 'ESTORNO'];
    api.get.mockImplementation((url) => {
      const u = String(url);
      if (u === '/almoxarifado/motivos-movimentacao/tipos') return Promise.resolve({ data: comEstorno });
      if (u === '/almoxarifado/motivos-movimentacao/obrigatorios') return mockObrigatorios();
      if (u.startsWith('/almoxarifado/motivos-movimentacao')) return Promise.resolve({ data: MOTIVOS });
      return Promise.resolve({ data: [] });
    });
    await renderAba();
    await clicar(botao(/Alterar/));
    expect(caixa('ESTORNO')).toBeNull();
    expect(caixa('SAIDA')).not.toBeNull();
    expect(bloco().querySelectorAll('input[type="checkbox"]').length).toBe(TIPOS.length);
  });

  // Etapa 345 (B1731, RN-345.02): /tipos passou a trazer BLOQUEIO depois do ESTORNO; a escolha da lista obrigatoria tambem nao o oferece.
  test('RN-345.02: BLOQUEIO vindo de /tipos nao vira caixa da escolha obrigatoria', async () => {
    const comBloqueio = [...TIPOS, 'ESTORNO', 'BLOQUEIO'];
    api.get.mockImplementation((url) => {
      const u = String(url);
      if (u === '/almoxarifado/motivos-movimentacao/tipos') return Promise.resolve({ data: comBloqueio });
      if (u === '/almoxarifado/motivos-movimentacao/obrigatorios') return mockObrigatorios();
      if (u.startsWith('/almoxarifado/motivos-movimentacao')) return Promise.resolve({ data: MOTIVOS });
      return Promise.resolve({ data: [] });
    });
    await renderAba();
    await clicar(botao(/Alterar/));
    expect(caixa('BLOQUEIO')).toBeNull();
    expect(caixa('ESTORNO')).toBeNull();
    expect(caixa('SAIDA')).not.toBeNull();
    expect(bloco().querySelectorAll('input[type="checkbox"]').length).toBe(TIPOS.length);
  });

  // Etapa 346 (B1735, RN-346.02): /tipos passou a trazer DESBLOQUEIO depois do BLOQUEIO; a escolha da lista obrigatoria tambem nao o oferece.
  test('RN-346.02: DESBLOQUEIO vindo de /tipos nao vira caixa da escolha obrigatoria', async () => {
    const comDesbloqueio = [...TIPOS, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO'];
    api.get.mockImplementation((url) => {
      const u = String(url);
      if (u === '/almoxarifado/motivos-movimentacao/tipos') return Promise.resolve({ data: comDesbloqueio });
      if (u === '/almoxarifado/motivos-movimentacao/obrigatorios') return mockObrigatorios();
      if (u.startsWith('/almoxarifado/motivos-movimentacao')) return Promise.resolve({ data: MOTIVOS });
      return Promise.resolve({ data: [] });
    });
    await renderAba();
    await clicar(botao(/Alterar/));
    expect(caixa('DESBLOQUEIO')).toBeNull();
    expect(caixa('BLOQUEIO')).toBeNull();
    expect(caixa('SAIDA')).not.toBeNull();
    expect(bloco().querySelectorAll('input[type="checkbox"]').length).toBe(TIPOS.length);
  });

  test('recusa do servidor: o toast mostra a mensagem dele e o editor continua aberto', async () => {
    api.put.mockRejectedValue({ response: { data: { error: 'Tipo de movimentação inválido para motivo: TIPO_SO_DO_FIXTURE' } } });
    await renderAba();
    await clicar(botao(/Alterar/));
    await clicar(caixa('TIPO_SO_DO_FIXTURE'));
    await clicar(botao(/Salvar obrigatórios/));
    expect(toast.error).toHaveBeenCalledWith('Tipo de movimentação inválido para motivo: TIPO_SO_DO_FIXTURE');
    expect(caixa('TIPO_SO_DO_FIXTURE')).not.toBeNull();
  });

  test('sem `configurar`: o resumo aparece e o Alterar não', async () => {
    mockPode = () => false;
    await renderAba();
    expect(bloco().textContent).toMatch(/Obrigatória nas movimentações feitas à mão de: SAIDA, AJUSTE/);
    expect(botao(/Alterar/)).toBeNull();
  });

  test('a leitura que falha diz que não carregou, sem resumo inventado', async () => {
    mockObrigatorios = () => Promise.reject(new Error('rede'));
    await renderAba();
    expect(bloco().textContent).toMatch(/Não foi possível carregar a escolha da lista obrigatória\./);
    expect(bloco().textContent).not.toMatch(/Desligada/);
    expect(botao(/Alterar/)).toBeNull();
  });
});
