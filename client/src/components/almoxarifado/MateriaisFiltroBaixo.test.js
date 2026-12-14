/**
 * Etapa 355 (b), C398 — o filtro "Status" dos Materiais ganha "Baixo" e passa a ser o selo (RN-355.04/05, B1767).
 *
 * O selo da linha (`getStatus`) e o filtro eram duas réguas: o filtro ia ao servidor, onde "OK" = atual > mínimo (pegava o "Baixo") e "Crítico"
 * pegava o zerado com mínimo. Agora OK/Baixo/Crítico/Zerado filtram na tela pela MESMA função do selo; só "Inativos" vai ao servidor.
 * Mock só na fronteira HTTP.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=MateriaisFiltroBaixo
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MateriaisAlmoxarifado from './MateriaisAlmoxarifado';
import { getStatus, filtrarPorStatus, paramsDaBusca } from './TabelaMateriais';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({ perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false }),
}));

const base = { categoria: 'Chapas', unidade: 'PC', quantidade_maxima: 100, ativo: 1 };
const OK = { ...base, id: 1, codigo: 'M-OK', nome: 'Material ok', quantidade_atual: 50, quantidade_minima: 10 };
const BAIXO = { ...base, id: 2, codigo: 'M-BAIXO', nome: 'Material baixo', quantidade_atual: 15, quantidade_minima: 10 };
const CRITICO = { ...base, id: 3, codigo: 'M-CRIT', nome: 'Material critico', quantidade_atual: 8, quantidade_minima: 10 };
const ZERADO_COM_MIN = { ...base, id: 4, codigo: 'M-ZER', nome: 'Material zerado', quantidade_atual: 0, quantidade_minima: 10 };
const SEM_MINIMO = { ...base, id: 5, codigo: 'M-SEMMIN', nome: 'Material sem minimo', quantidade_atual: 3, quantidade_minima: 0 };
const INATIVO = { ...base, id: 6, codigo: 'M-INAT', nome: 'Material inativo', quantidade_atual: 2, quantidade_minima: 10, ativo: 0 };
const TODOS = [OK, BAIXO, CRITICO, ZERADO_COM_MIN, SEM_MINIMO];

describe('A régua única (Etapa 355, RN-355.04)', () => {
  test('getStatus diz a situação; o limite do Baixo é 1,5 × o mínimo, inclusive', () => {
    expect([OK, BAIXO, CRITICO, ZERADO_COM_MIN, SEM_MINIMO, INATIVO].map((m) => getStatus(m).situacao))
      .toEqual(['ok', 'baixo', 'critico', 'zerado', 'ok', 'inativo']);
    expect(getStatus({ ...BAIXO, quantidade_atual: 15.01 }).situacao).toBe('ok');
    expect(getStatus({ ...BAIXO, quantidade_atual: 10 }).situacao).toBe('critico');
  });

  test('filtrarPorStatus: OK/Baixo/Crítico/Zerado pela situação do selo; vazio e Inativos não filtram na tela', () => {
    const codigos = (f) => filtrarPorStatus(TODOS, f).map((m) => m.codigo);
    expect(codigos('ok')).toEqual(['M-OK', 'M-SEMMIN']);
    expect(codigos('baixo')).toEqual(['M-BAIXO']);
    expect(codigos('critico')).toEqual(['M-CRIT']);
    expect(codigos('zerado')).toEqual(['M-ZER']);
    expect(codigos('')).toEqual(TODOS.map((m) => m.codigo));
    expect(filtrarPorStatus([INATIVO], 'inativo')).toEqual([INATIVO]);
  });

  test('paramsDaBusca (Compras): só "Inativos" vai ao servidor como status', () => {
    expect(paramsDaBusca({ statusFilter: 'baixo' }, [])).toEqual({});
    expect(paramsDaBusca({ statusFilter: 'ok' }, [])).toEqual({});
    expect(paramsDaBusca({ statusFilter: 'inativo' }, [])).toEqual({ status: 'inativo' });
  });
});

describe('Almoxarifado → Materiais: o filtro Baixo (Etapa 355, RN-355.04/05)', () => {
  let container; let root;
  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    api.get.mockImplementation((url, cfg) => {
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: cfg?.params?.status === 'inativo' ? [INATIVO] : TODOS });
      }
      return Promise.resolve({ data: [] });
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

  const chamadasLista = () => api.get.mock.calls.filter(([u]) => u === '/almoxarifado/materiais');
  // Espera a busca da lista (a tela espera 300 ms depois de cada filtro): até a N-ésima chamada e as promessas assentarem.
  async function esperarLista(n) {
    for (let i = 0; i < 40 && chamadasLista().length < n; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    }
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  }
  const codigosNaTabela = () => [...container.querySelectorAll('table.almox-table tbody tr')]
    .map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent).find((t) => /^M-/.test(t)));
  async function filtrar(valor) {
    const sel = container.querySelector('[data-testid="filtro-situacao"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    await act(async () => { setter.call(sel, valor); sel.dispatchEvent(new Event('change', { bubbles: true })); });
  }

  test('a opção Baixo existe entre OK e Crítico; escolher mostra só a linha com o selo Baixo, sem mandar status ao servidor', async () => {
    await act(async () => {
      root.render(<MemoryRouter><MateriaisAlmoxarifado /></MemoryRouter>);
    });
    await esperarLista(1);
    expect(codigosNaTabela()).toEqual(['M-OK', 'M-BAIXO', 'M-CRIT', 'M-ZER', 'M-SEMMIN']);
    const opcoes = [...container.querySelector('[data-testid="filtro-situacao"]').options].map((o) => [o.value, o.textContent]);
    expect(opcoes).toEqual([['', 'Todos status'], ['ok', 'OK'], ['baixo', 'Baixo'], ['critico', 'Crítico'], ['zerado', 'Zerado'],
      ['inativo', 'Inativos']]);

    await filtrar('baixo');
    await esperarLista(2);
    expect(codigosNaTabela()).toEqual(['M-BAIXO']);
    expect(container.querySelector('table.almox-table tbody tr .almox-badge').textContent).toContain('Baixo');
    expect(chamadasLista()[chamadasLista().length - 1][1].params.status).toBeUndefined();

    await filtrar('ok');
    await esperarLista(3);
    expect(codigosNaTabela()).toEqual(['M-OK', 'M-SEMMIN']); // o Baixo não aparece mais no OK (C398)

    await filtrar('critico');
    await esperarLista(4);
    expect(codigosNaTabela()).toEqual(['M-CRIT']); // o zerado com mínimo é Zerado, não Crítico

    await filtrar('inativo');
    await esperarLista(5);
    expect(chamadasLista()[chamadasLista().length - 1][1].params.status).toBe('inativo');
    expect(codigosNaTabela()).toEqual(['M-INAT']);
  });
});
