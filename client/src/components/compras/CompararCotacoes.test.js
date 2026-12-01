/**
 * Etapa 304 (RN-304.02 a 06) — a tela "Comparar cotações", montada pela URL (`AppRoutes` + `MemoryRouter`), como o molde de
 * `CotacaoForm.test.js`: sem a rota em `App.js` o cenario cai no `*` e fica VERMELHO.
 * Ids fora do conjunto ocupado pelas outras suites: cotacoes 3041-3046, materiais 30401-30404.
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false src/components/compras/CompararCotacoes.test.js </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../../App';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { exportMultipleSheets } from '../../utils/exportExcel';
import { idsDaBusca, LITERAL_QUANTIDADE, LITERAL_FALHA, LITERAL_NAO_COTADO } from './CompararCotacoes';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn(), exportMultipleSheets: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));
jest.mock('../../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet } = require('react-router-dom');
  const reais = {
    Compras: require('../Compras').default,
    CompararCotacoes: require('./CompararCotacoes').default,
    // Fase 5 (5): o Layout guarda o navigate para o (304t10) trocar de comparacao SEM remontar a tela.
    Layout: () => { global.__navegar304 = require('react-router-dom').useNavigate(); return ReactMock.createElement(Outlet); },
  };
  const vazios = {};
  return new Proxy({}, {
    get(_alvo, prop) {
      if (prop === '__esModule') return true;
      if (reais[prop]) return reais[prop];
      if (!vazios[prop]) {
        const Stub = () => ReactMock.createElement('div', { 'data-stub': String(prop) });
        Stub.displayName = `Stub(${String(prop)})`;
        vazios[prop] = Stub;
      }
      return vazios[prop];
    },
  });
});
jest.mock('../../components/ProtectedModuleRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../components/ProtectedModuleConfigRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../components/ProtectedAlmoxConfigRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../components/almoxarifado/RequisicoesMaterialContext', () => ({
  RequisicoesMaterialProvider: ({ children }) => children,
  useRequisicoesMaterial: () => ({}),
}));
jest.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 64, nome: 'Comprador Teste' }, loading: false }),
}));

const item = (id, material_id, valor_unitario, extra = {}) => ({
  id, material_id, codigo: `ALM-${material_id}`, descricao: `Chapa ${material_id}`, unidade: 'KG', quantidade: 2, valor_unitario,
  codigo_fornecedor: null, ...extra,
});
const base = {
  data_cotacao: '2026-11-20', status: 'em_analise', observacoes: null, pedido_id: null, pedido_numero: null,
};
const COTACOES = {
  3041: { ...base, id: 3041, numero: 'COT-3041', fornecedor_id: 1, fornecedor_nome: 'Aços Vale Ltda', validade: '2099-12-31',
    valor_total: 50, itens: [item(1, 30401, 10), item(2, 30402, 15)] },
  3042: { ...base, id: 3042, numero: 'COT-3042', fornecedor_id: 2, fornecedor_nome: 'Parafusos Sul', validade: '2020-01-01',
    status: 'rejeitado', valor_total: 36.5, itens: [item(3, 30401, 9.25), item(4, 30403, 7, { quantidade: 1.5 })] },
  3043: { ...base, id: 3043, numero: 'COT-3043', fornecedor_id: 3, fornecedor_nome: 'Metal Norte', validade: null,
    valor_total: 1500, itens: [] },
  3044: { ...base, id: 3044, numero: 'COT-3044', fornecedor_id: 4, fornecedor_nome: 'Ferro Leste', validade: '2099-12-31',
    valor_total: 20, itens: [item(5, 30401, 9.25, { unidade: 'UN' })] },
};

let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    const m = /^\/compras\/cotacoes\/(\d+)$/.exec(url);
    if (m && COTACOES[m[1]]) return Promise.resolve({ data: COTACOES[m[1]] });
    if (m) return Promise.reject(Object.assign(new Error('404'), { response: { status: 404, data: { error: 'Cotação não encontrada' } } }));
    if (url === '/compras/cotacoes' || url === '/compras/fornecedores' || url === '/compras/pedidos') return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
async function renderizarEm(rota) {
  await act(async () => { root.render(<MemoryRouter key={rota} initialEntries={[rota]}><AppRoutes /></MemoryRouter>); });
  await esperarEfeitos();
  await esperarEfeitos();
}
const texto = (el = container) => el.textContent.replace(/ /g, ' ');
const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const navegar = (rota) => global.__navegar304(rota);
const urlsLidas = () => api.get.mock.calls.map((c) => c[0]);

describe('Etapa 304 — Comparar cotações', () => {
  test('(304t1) RN-304.02 a rota existe: monta a comparacao, le cada GET /:id e nao mostra a tabela da aba', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    expect(porTestId('comparar-cotacoes')).not.toBeNull();
    expect(porTestId('tabela-comparacao')).not.toBeNull();
    expect(urlsLidas()).toEqual(expect.arrayContaining(['/compras/cotacoes/3041', '/compras/cotacoes/3042']));
    expect(urlsLidas()).not.toContain('/compras/cotacoes');
    expect(container.querySelector('a[href="/compras/cotacoes"]').textContent).toBe('Voltar para Cotações');
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  test('(304t2) RN-304.03 colunas na ordem da URL: numero com link, fornecedor, datas, Vencida, status, sem itens', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3042,3041,3043');
    const ths = [...container.querySelectorAll('thead th')].map((th) => th.getAttribute('data-testid'));
    expect(ths).toEqual([null, 'coluna-3042', 'coluna-3041', 'coluna-3043']);
    const c42 = porTestId('coluna-3042');
    expect(c42.querySelector('a').getAttribute('href')).toBe('/compras/cotacoes/editar/3042');
    expect(texto(c42)).toContain('Parafusos Sul');
    expect(texto(c42)).toContain('Data: 20/11/2026');
    expect(texto(c42)).toContain('Validade: 01/01/2020');
    expect(porTestId('vencida-3042').textContent).toBe('Vencida');
    expect(porTestId('status-3042').textContent).toBe('Rejeitado');
    expect(porTestId('vencida-3041')).toBeNull();
    expect(porTestId('status-3041')).toBeNull();
    expect(texto(porTestId('coluna-3043'))).toContain('Validade: -');
    expect(porTestId('sem-itens-3043').textContent).toBe('Cotação sem itens — só o valor total');
    expect(porTestId('sem-itens-3041')).toBeNull();
  });

  test('(304t3) RN-304.04/05 uma linha por material, "não cotado", menor preço destacado so no menor', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    const linhas = [...container.querySelectorAll('tbody tr')].map((tr) => tr.getAttribute('data-testid'));
    expect(linhas).toEqual(['linha-30401', 'linha-30402', 'linha-30403']);
    expect(texto(porTestId('linha-30401'))).toContain('ALM-30401 — Chapa 30401');
    expect(texto(porTestId('celula-30401-3041'))).toContain('R$ 10,00');
    expect(texto(porTestId('celula-30401-3042'))).toContain('R$ 9,25');
    expect(porTestId('menor-preco-30401-3042').textContent).toBe('menor preço');
    expect(porTestId('menor-preco-30401-3041')).toBeNull();
    expect(porTestId('celula-30402-3042').textContent).toBe('não cotado');
    expect(porTestId('celula-30403-3041').textContent).toBe('não cotado');
    expect(texto(porTestId('celula-30403-3042'))).toContain('1,5 KG');
    // material cotado so por uma: sem destaque
    expect(porTestId('menor-preco-30403-3042')).toBeNull();
  });

  test('(304t4) RN-304.05 unidades diferentes: nenhum destaque e o aviso na linha', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3042,3044');
    expect(porTestId('unidades-diferentes-30401').textContent).toBe('Unidades diferentes — compare com cuidado');
    expect(porTestId('menor-preco-30401-3042')).toBeNull();
    expect(porTestId('menor-preco-30401-3044')).toBeNull();
    expect(texto(porTestId('celula-30401-3044'))).toContain('R$ 9,25');
  });

  test('(304t5) RN-304.06 rodape: itens cotados X de Y e o valor total gravado', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042,3043');
    expect(porTestId('cotados-3041').textContent).toBe('Itens cotados: 2 de 3');
    expect(porTestId('cotados-3042').textContent).toBe('Itens cotados: 2 de 3');
    expect(porTestId('cotados-3043').textContent).toBe('Itens cotados: 0 de 3');
    expect(texto(porTestId('total-3042'))).toBe('R$ 36,50');
    expect(texto(porTestId('total-3043'))).toBe('R$ 1.500,00');
  });

  test('(304t6) RN-304.02 menos de 2, mais de 6 ou id invalido: a literal, sem chamar o servidor', async () => {
    for (const rota of [
      '/compras/cotacoes/comparar?ids=3041',
      '/compras/cotacoes/comparar',
      '/compras/cotacoes/comparar?ids=3041,3041',
      '/compras/cotacoes/comparar?ids=1,2,3,4,5,6,7',
      '/compras/cotacoes/comparar?ids=3041,abc,3042',
    ]) {
      api.get.mockClear();
      await renderizarEm(rota);
      expect([rota, porTestId('comparar-erro') && porTestId('comparar-erro').textContent]).toEqual([rota, LITERAL_QUANTIDADE]);
      expect(urlsLidas().filter((u) => /^\/compras\/cotacoes\/\d+$/.test(u))).toEqual([]);
      expect(porTestId('comparar-voltar').textContent).toBe('Voltar para Cotações');
    }
  });

  test('(304t7) RN-304.02 uma leitura falha (404): a literal de falha, sem tabela', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,9999');
    expect(porTestId('comparar-erro').textContent).toBe(LITERAL_FALHA);
    expect(porTestId('tabela-comparacao')).toBeNull();
  });

  test('(304t9) Fase 5 (4) preco com 4 casas aparece com as 4: R$ 1,004 e R$ 1,001 se distinguem', async () => {
    COTACOES[3045] = { ...COTACOES[3041], id: 3045, numero: 'COT-3045', itens: [item(6, 30404, 1.004)] };
    COTACOES[3046] = { ...COTACOES[3041], id: 3046, numero: 'COT-3046', itens: [item(7, 30404, 1.001)] };
    await renderizarEm('/compras/cotacoes/comparar?ids=3045,3046');
    expect(texto(porTestId('celula-30404-3045'))).toContain('R$ 1,004');
    expect(texto(porTestId('celula-30404-3046'))).toContain('R$ 1,001');
    expect(porTestId('menor-preco-30404-3046')).not.toBeNull();
  });

  test('(304t10) Fase 5 (5) trocar de comparacao na mesma tela: a resposta atrasada da anterior nao sobrescreve a nova', async () => {
    const pendentes = {};
    api.get.mockImplementation((url) => {
      const id = /^\/compras\/cotacoes\/(\d+)$/.exec(url)[1];
      return new Promise((resolve) => { pendentes[id] = () => resolve({ data: COTACOES[id] }); });
    });
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3043');
    await act(async () => { navegar('/compras/cotacoes/comparar?ids=3044,3042'); });
    await esperarEfeitos();
    // a nova chega primeiro; a antiga (3041) chega depois
    await act(async () => { pendentes['3044'](); pendentes['3042'](); });
    await esperarEfeitos();
    await act(async () => { pendentes['3041'](); pendentes['3043'](); });
    await esperarEfeitos();
    const ths = [...container.querySelectorAll('thead th')].map((th) => th.getAttribute('data-testid'));
    expect(ths).toEqual([null, 'coluna-3044', 'coluna-3042']);
  });

  test('(304t8) Fase 2 (1) idsDaBusca: vazio ignorado, repetido sai, qualquer pedaco invalido zera a lista', () => {
    expect(idsDaBusca('?ids=3,1,3,')).toEqual([3, 1]);
    expect(idsDaBusca('?ids= 5 , 7')).toEqual([5, 7]);
    expect(idsDaBusca('?ids=5,abc,7')).toEqual([]);
    expect(idsDaBusca('?ids=5,1.5')).toEqual([]);
    expect(idsDaBusca('?ids=5,-3')).toEqual([]);
    expect(idsDaBusca('?ids=0,5')).toEqual([]);
    expect(idsDaBusca('')).toEqual([]);
  });
});

/**
 * Etapa 305 (RN-305.01/02) — o botao "Exportar Excel" da comparacao, pela URL real. A planilha em si (colunas, numeros) e
 * provada em `comparacaoDeCotacoes.test.js` com o `xlsx` de verdade; aqui, que o botao passa a comparacao DA TELA ao helper.
 */
describe('Etapa 305 — Exportar a comparação', () => {
  const hoje = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  };
  const clicarExportar = async () => {
    await act(async () => { porTestId('btn-exportar-comparacao').click(); });
  };

  test('(305t1) RN-305.01/02 com a tabela: o botao exporta as duas folhas da comparacao da tela, com o nome do dia', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    const botao = porTestId('btn-exportar-comparacao');
    expect(botao.textContent.trim()).toBe('Exportar Excel');
    await clicarExportar();
    expect(exportMultipleSheets).toHaveBeenCalledTimes(1);
    const [folhas, nome] = exportMultipleSheets.mock.calls[0];
    expect(nome).toBe(`comparacao-cotacoes-${hoje()}`);
    expect(folhas.map((f) => f.name)).toEqual(['Comparação', 'Cotações']);
    expect(folhas[0].data.map((l) => l.Material)).toEqual(['ALM-30401 — Chapa 30401', 'ALM-30402 — Chapa 30402', 'ALM-30403 — Chapa 30403']);
    expect(folhas[0].data[0]).toMatchObject({
      'Preço unit. COT-3041': 10, 'Preço unit. COT-3042': 9.25, 'Menor preço': 9.25, 'Fornecedor do menor preço': 'Parafusos Sul',
    });
    expect(folhas[0].data[1]['Preço unit. COT-3042']).toBe(LITERAL_NAO_COTADO);
    expect(folhas[1].data.map((c) => [c['Cotação'], c.Vencida, c['Situação'], c['Valor total']]))
      .toEqual([['COT-3041', 'Não', 'Em análise', 50], ['COT-3042', 'Sim', 'Rejeitado', 36.5]]);
    expect(toast.success).toHaveBeenCalledWith('Exportação realizada com sucesso!');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('(305t2) RN-305.01 sem tabela (quantidade invalida, falha, carregando) nao ha botao; com a tabela ha', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041');
    expect([porTestId('comparar-erro') !== null, porTestId('btn-exportar-comparacao')]).toEqual([true, null]);
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,9999');
    expect([porTestId('comparar-erro').textContent, porTestId('btn-exportar-comparacao')]).toEqual([LITERAL_FALHA, null]);
    api.get.mockImplementation(() => new Promise(() => {}));
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    expect([container.textContent.includes('Carregando...'), porTestId('btn-exportar-comparacao')]).toEqual([true, null]);
  });

  test('(305t3) RN-305.01 a exportacao falha: toast de erro, sem o de sucesso', async () => {
    exportMultipleSheets.mockImplementationOnce(() => { throw new Error('disco cheio'); });
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    await clicarExportar();
    expect(toast.error).toHaveBeenCalledWith('Erro ao exportar dados');
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('(305t4) trocar de comparacao: carregada a nova, o botao exporta a nova (o render da troca nao tem cenario — plano, Fase 2 (4))', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    await act(async () => { navegar('/compras/cotacoes/comparar?ids=3044,3042'); });
    await esperarEfeitos();
    await esperarEfeitos();
    await clicarExportar();
    const [folhas] = exportMultipleSheets.mock.calls[0];
    expect(folhas[1].data.map((c) => c['Cotação'])).toEqual(['COT-3044', 'COT-3042']);
    // 30401 em UN (3044) e KG (3042): o aviso no lugar do fornecedor, como na tela; e o preco sem destaque
    expect(folhas[0].data[0]['Fornecedor do menor preço']).toBe('Unidades diferentes — compare com cuidado');
  });
});

/**
 * Etapa 306 (RN-306.01 a 04, B105) — imprimir a comparação pelo navegador. O `window.print` é espionado; a folha (o CSS de impressão)
 * é conferida lendo `CompararCotacoes.css` — o jsdom não aplica `@media print`.
 */
describe('Etapa 306 — Imprimir a comparação', () => {
  const CLASSE = 'imprimir-comparacao-cotacoes';
  let print;
  // Fase 5 (1): o mock guarda se a linha da hora JA estava no DOM quando o navegador montaria a folha — dentro do act a atualizacao
  // assincrona passaria igual, so o flushSync a poe antes do print().
  let horaNoPrint;
  beforeEach(() => {
    horaNoPrint = [];
    print = jest.fn(() => { horaNoPrint.push(Boolean(porTestId('comparar-impresso-em'))); });
    window.print = print;
  });
  const hojeBR = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  };
  const impressoEm = () => porTestId('comparar-impresso-em');

  test('(306t1) RN-306.01/02/04 com a tabela: o botao chama window.print uma vez, com a hora da impressao; nada no servidor', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    const botao = porTestId('btn-imprimir-comparacao');
    expect(botao.textContent.trim()).toBe('Imprimir');
    expect(botao.getAttribute('title')).toBe('Imprimir a comparação ou salvar em PDF');
    expect(impressoEm()).toBeNull();
    await act(async () => { botao.click(); });
    expect(print).toHaveBeenCalledTimes(1);
    expect(horaNoPrint).toEqual([true]);
    expect(impressoEm().textContent).toMatch(new RegExp(`^Impresso em ${hojeBR()} às [0-9]{2}:[0-9]{2}$`));
    expect(impressoEm().className).toBe('comparar-so-impressao');
    // a mesma tabela da tela (RN-306.04): nada some nem e recalculado
    expect(porTestId('tabela-comparacao')).not.toBeNull();
    expect(porTestId('menor-preco-30401-3042')).not.toBeNull();
    expect([api.post.mock.calls.length, toast.success.mock.calls.length, toast.error.mock.calls.length]).toEqual([0, 0, 0]);
  });

  test('(306t2) RN-306.01 sem tabela (quantidade invalida, falha, carregando) nao ha botao; com a tabela ha', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041');
    expect(porTestId('btn-imprimir-comparacao')).toBeNull();
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,9999');
    expect([porTestId('comparar-erro').textContent, porTestId('btn-imprimir-comparacao')]).toEqual([LITERAL_FALHA, null]);
    api.get.mockImplementation(() => new Promise(() => {}));
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    expect([container.textContent.includes('Carregando...'), porTestId('btn-imprimir-comparacao')]).toEqual([true, null]);
  });

  test('(306t3) RN-306.02 Ctrl+P (beforeprint) tambem poe a hora da impressao, sem passar pelo botao', async () => {
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    expect(impressoEm()).toBeNull();
    // Fase 5 (1): um ouvinte registrado depois do da tela roda no mesmo despacho — o que ele ve e o que entra na folha
    const vistoNoDespacho = [];
    const depois = () => vistoNoDespacho.push(Boolean(porTestId('comparar-impresso-em')));
    window.addEventListener('beforeprint', depois);
    act(() => { window.dispatchEvent(new Event('beforeprint')); });
    window.removeEventListener('beforeprint', depois);
    expect(vistoNoDespacho).toEqual([true]);
    expect(impressoEm().textContent).toMatch(new RegExp(`^Impresso em ${hojeBR()} às [0-9]{2}:[0-9]{2}$`));
    expect(print).not.toHaveBeenCalled();
  });

  test('(306t4) RN-306.03 o html tem a classe da impressao so com a tela aberta; a barra e a frase "Só consulta" nao saem na folha', async () => {
    const adicionar = jest.spyOn(window, 'addEventListener');
    const remover = jest.spyOn(window, 'removeEventListener');
    await renderizarEm('/compras/cotacoes/comparar?ids=3041,3042');
    expect(document.documentElement.classList.contains(CLASSE)).toBe(true);
    const semImpressao = [...container.querySelectorAll('.comparar-sem-impressao')];
    expect(semImpressao.some((el) => el.contains(porTestId('btn-imprimir-comparacao')))).toBe(true);
    expect(semImpressao.some((el) => el.contains(porTestId('btn-exportar-comparacao')))).toBe(true);
    expect(semImpressao.some((el) => el.contains(porTestId('comparar-voltar')))).toBe(true);
    expect(semImpressao.some((el) => /Só consulta/.test(el.textContent))).toBe(true);
    expect(semImpressao.some((el) => el.contains(porTestId('tabela-comparacao')))).toBe(false);
    await act(async () => { navegar('/compras/cotacoes'); });
    await esperarEfeitos();
    expect(porTestId('comparar-cotacoes')).toBeNull();
    expect(document.documentElement.classList.contains(CLASSE)).toBe(false);
    // e o ouvinte do Ctrl+P saiu junto: o mesmo que entrou
    const entrou = adicionar.mock.calls.filter((c) => c[0] === 'beforeprint').map((c) => c[1]);
    const saiu = remover.mock.calls.filter((c) => c[0] === 'beforeprint').map((c) => c[1]);
    expect(entrou.length).toBeGreaterThan(0);
    expect(entrou.every((fn) => saiu.includes(fn))).toBe(true);
    adicionar.mockRestore(); remover.mockRestore();
  });

  test('(306t5) RN-306.03 o CSS de impressao: so com a classe no html, folha inteira (sem altura fixa nem rolagem), A4 deitada', () => {
    const css = require('fs').readFileSync(require('path').join(__dirname, 'CompararCotacoes.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    // Fase 5 (2): TODOS os blocos @media print, nao so o primeiro
    const blocos = []; let foraDoPrint = ''; let resto = 0; let ini = css.indexOf('@media print');
    expect(ini).toBeGreaterThanOrEqual(0);
    while (ini >= 0) {
      foraDoPrint += css.slice(resto, ini);
      let i = css.indexOf('{', ini) + 1; let nivel = 1; const comeco = i;
      while (nivel > 0) { if (css[i] === '{') nivel += 1; if (css[i] === '}') nivel -= 1; i += 1; }
      blocos.push(css.slice(comeco, i - 1)); resto = i; ini = css.indexOf('@media print', i);
    }
    foraDoPrint += css.slice(resto);
    const print = blocos.join(' ');
    const regras = [...print.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), corpo: m[2] }));
    expect(regras.length).toBeGreaterThan(3);
    // toda regra de impressao vale so com a classe no html (o CSS fica na pagina depois que se sai da tela)
    for (const r of regras) {
      for (const s of r.sel.split(',')) expect([s.trim(), (s.trim() === `html.${CLASSE}` || s.trim().startsWith(`html.${CLASSE} `))]).toEqual([s.trim(), true]);
    }
    const corpoDe = (alvo) => regras.filter((r) => r.sel.split(',').some((s) => s.trim() === `html.${CLASSE}${alvo ? ` ${alvo}` : ''}`))
      .map((r) => r.corpo).join(';');
    for (const some of ['.layout .sidebar', '.mobile-topbar', '.orion-version-badge', '.mobile-menu-toggle', '.sidebar-overlay', '.bim', '.Toastify',
      '.comparar-sem-impressao']) {
      expect([some, /display:\s*none\s*!important/.test(corpoDe(some))]).toEqual([some, true]);
    }
    for (const solto of ['', 'body', '#root', '.layout', '.layout .main-content']) {
      const c = corpoDe(solto);
      for (const dec of [/height:\s*auto/, /max-height:\s*none/, /overflow:\s*visible/, /margin:\s*0/, /max-width:\s*none/,
        /[^-]width:\s*auto/, /padding:\s*0/, /!important/]) {
        expect([solto, String(dec), dec.test(c)]).toEqual([solto, String(dec), true]);
      }
    }
    expect(/overflow:\s*visible/.test(corpoDe('.comparar-cotacoes .table-container'))).toBe(true);
    expect(/display:\s*block/.test(corpoDe('.comparar-so-impressao'))).toBe(true);
    // fora da impressao a linha da hora fica escondida; a pagina deitada tem nome (nao deita a impressao de outras telas)
    // fora do print nada tem `page:` nem esconde o menu (valeria em todas as telas)
    expect([/page:/.test(foraDoPrint), /\.sidebar/.test(foraDoPrint)]).toEqual([false, false]);
    expect(/\.comparar-so-impressao\s*\{[^}]*display:\s*none/.test(foraDoPrint)).toBe(true);
    expect(/@page\s+comparacao-cotacoes\s*\{[^}]*size:\s*A4 landscape/.test(css)).toBe(true);
    expect(/@page\s*\{/.test(css)).toBe(false);
    expect(/page:\s*comparacao-cotacoes/.test(corpoDe('body'))).toBe(true);
    // a letra menor ganha do apple-desktop.css (`html .layout .data-table td { font-size: 13.5px !important }`)
    expect(/font-size:\s*10px\s*!important/.test(corpoDe('.layout .comparar-cotacoes .data-table td'))).toBe(true);
    // o fundo do menor preco: as duas grafias (o teste le o arquivo cru, sem o prefixo que o build poria)
    const fundo = corpoDe('.layout .comparar-cotacoes .data-table td');
    expect([/-webkit-print-color-adjust:\s*exact/.test(fundo), /[^-]print-color-adjust:\s*exact/.test(fundo)]).toEqual([true, true]);
  });
});
