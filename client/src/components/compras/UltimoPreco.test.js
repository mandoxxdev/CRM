/**
 * Etapa 308 (RN-308.03 a 06) — o último preço comprado abaixo do valor unitário, no pedido de compra e na cotação.
 * Plano: `docs/superpowers/plans/2026-12-01-compras-etapa308-ultimo-preco-no-pedido-e-na-cotacao.md`.
 *
 * Montado pela URL real (`AppRoutes` + `MemoryRouter`, molde `PedidoCompraForm.test.js`): um cenário que montasse o componente solto
 * passaria com as telas sem a fiação. O mock de `api.get` REJEITA URL desconhecida. As literais são escritas aqui, não importadas.
 * NBSP → espaço em toda asserção de texto (o `R$` do `toLocaleString` vem com espaço inquebrável).
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false src/components/compras/UltimoPreco.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../../App';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));
jest.mock('../../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet } = require('react-router-dom');
  const reais = {
    Compras: require('../Compras').default,
    PedidoCompraForm: require('./PedidoCompraForm').default,
    CotacaoForm: require('./CotacaoForm').default,
    Layout: () => ReactMock.createElement(Outlet),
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

const URL_PRECOS = '/compras/pedidos-aux/ultimos-precos';
const FORNECEDORES = [
  { id: 355, razao_social: 'Parafusos Sul', status: 'ativo' },
  { id: 312, razao_social: 'Aços Vale Ltda', status: 'ativo' },
];
const MATERIAIS = [
  { id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', unidade: 'KG' },
  { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG' },
  { id: 905, codigo: 'ALM-0905', descricao: 'Tinta Epóxi', unidade: 'UN' },
];
const L600 = { pedido_id: 600, numero: 'PC-2026-600', data: '2026-11-10', fornecedor_id: 355, fornecedor_nome: 'Parafusos Sul', valor_unitario: 12.5, unidade: 'KG' };
const L590 = { pedido_id: 590, numero: 'PC-2026-590', data: '2026-10-02', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_unitario: 11, unidade: 'KG' };
const L580 = { pedido_id: 580, numero: 'PC-2026-580', data: '2026-09-01', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_unitario: 40, unidade: 'CX' };
// A simulação do servidor (RN-308.01/02): 907 comprado do 355 (o mais recente) e do 312; 905 comprado em CX; 901 nunca.
function precosDoServidor(params) {
  const ids = String(params.materiais || '').split(',');
  const forn = params.fornecedor_id ? String(params.fornecedor_id) : '';
  const r = {};
  if (ids.includes('907')) r[907] = { ultimo: L600, do_fornecedor: forn === '355' ? L600 : forn === '312' ? L590 : null };
  if (ids.includes('905')) r[905] = { ultimo: L580, do_fornecedor: forn === '312' ? L580 : null };
  return r;
}
const PEDIDO_418 = {
  id: 418, numero: 'PC-2026-418', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_total: 900, data_pedido: '2026-11-20',
  previsao_entrega: null, status: 'aprovado', observacoes: '', teve_recebimento: 0,
  itens: [{ id: 4181, material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', quantidade: 9, valor_unitario: 100,
    quantidade_recebida: 0 }],
};
const COTACAO_771 = {
  id: 771, numero: 'COT-2026-771', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_total: 20, data_cotacao: '2026-11-01',
  validade: null, status: 'aprovado', observacoes: '', pedido_id: 650, pedido_numero: 'PC-2026-650',
  itens: [{ id: 7711, material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', quantidade: 2, valor_unitario: 100 }],
};

let container; let root; let detalhe418; let precosFalham;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  detalhe418 = PEDIDO_418;
  precosFalham = false;
  api.get.mockImplementation((url, config) => {
    if (url === '/compras/fornecedores') return Promise.resolve({ data: FORNECEDORES });
    if (url === '/compras/pedidos') return Promise.resolve({ data: [] });
    if (url === '/compras/cotacoes') return Promise.resolve({ data: [] });
    if (url === '/compras/pedidos/418') return Promise.resolve({ data: detalhe418 });
    if (url === '/compras/cotacoes/771') return Promise.resolve({ data: COTACAO_771 });
    if (url === '/compras/materiais') return Promise.resolve({ data: MATERIAIS });
    if (url === '/compras/pedidos-aux/opcoes') return Promise.resolve({ data: { ipi_sugerido: [0] } });
    if (url === '/compras/aux/ordens-servico') return Promise.resolve({ data: [] });
    if (url === URL_PRECOS) {
      return precosFalham ? Promise.reject(new Error('falhou')) : Promise.resolve({ data: precosDoServidor((config && config.params) || {}) });
    }
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
  api.post.mockImplementation((url) => (url === '/compras/pedidos/calcular'
    ? Promise.resolve({ data: { linhas: [], totais: {} } })
    : Promise.resolve({ data: { id: 640, numero: 'PC-2026-640' } })));
  api.put.mockImplementation(() => Promise.resolve({ data: { id: 418 } }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
async function renderizarEm(rota) {
  await act(async () => { root.render(<MemoryRouter initialEntries={[rota]}><AppRoutes /></MemoryRouter>); });
  await esperarEfeitos();
  await esperarEfeitos();
}
async function clicar(el) {
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
  await esperarEfeitos();
  await esperarEfeitos();
}
function digitar(input, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
}
async function selecionar(select, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
  await esperarEfeitos();
  await esperarEfeitos();
}
async function submeter(testid) {
  await act(async () => {
    container.querySelector(`form[data-testid="${testid}"]`).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await esperarEfeitos();
}
const nb = (s) => String(s || '').replace(/ /g, ' ');
const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const todos = (id) => [...container.querySelectorAll(`[data-testid="${id}"]`)];
const textoDe = (id) => nb(porTestId(id)?.textContent);
const chamadasPrecos = () => api.get.mock.calls.filter(([url]) => url === URL_PRECOS).map(([, c]) => c && c.params);
const postPedido = () => api.post.mock.calls.filter(([url]) => url === '/compras/pedidos');

async function adicionarNoPedido(materialId) {
  digitar(porTestId('busca-material'), 'CHAPA');
  await clicar(porTestId('botao-buscar-material'));
  await clicar(porTestId(`adicionar-material-${materialId}`));
}

test('(308j) RN-308.03/06 sem fornecedor: "Último: R$ 12,50/KG · Parafusos Sul · PC-2026-600 · 10/11/2026"; nunca comprado: nada; a chamada é texto com vírgulas', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await adicionarNoPedido(907);
  expect(textoDe('ultimo-preco-907')).toContain('Último: R$ 12,50/KG · Parafusos Sul · PC-2026-600 · 10/11/2026');
  expect(porTestId('ultimo-preco-outro-907')).toBeNull();
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907' });
  await adicionarNoPedido(901);
  expect(porTestId('ultimo-preco-901')).toBeNull();
  expect(porTestId('valor-item-901')).not.toBeNull();
  expect(chamadasPrecos().pop()).toEqual({ materiais: '901,907' });
  expect(textoDe('ultimo-preco-907')).toContain('Último: R$ 12,50/KG');
});

test('(308k) RN-308.02/03/06 fornecedor 312: "Último deste fornecedor" + "Último de outro fornecedor"; trocar para 355 lê de novo e a segunda linha some', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await adicionarNoPedido(907);
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907', fornecedor_id: '312' });
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG · PC-2026-590 · 02/10/2026');
  expect(textoDe('ultimo-preco-907')).not.toContain('Aços Vale');
  expect(textoDe('ultimo-preco-outro-907')).toBe('Último de outro fornecedor: R$ 12,50/KG · Parafusos Sul · PC-2026-600 · 10/11/2026');
  await selecionar(porTestId('pedido-fornecedor'), '355');
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907', fornecedor_id: '355' });
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 12,50/KG · PC-2026-600 · 10/11/2026');
  expect(porTestId('ultimo-preco-outro-907')).toBeNull();
});

test('(308l) RN-308.04 "Usar" põe o preço da referência na linha, some quando igual, e o POST leva o número', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await adicionarNoPedido(907);
  const usar = porTestId('usar-ultimo-preco-907');
  expect(usar).not.toBeNull();
  expect(usar.getAttribute('type')).toBe('button');
  expect(usar.textContent).toBe('Usar');
  expect(usar.getAttribute('title')).toBe('Usar o último preço');
  await clicar(usar);
  expect(porTestId('valor-item-907').value).toBe('11');
  expect(porTestId('usar-ultimo-preco-907')).toBeNull();
  expect(postPedido()).toHaveLength(0);
  digitar(porTestId('valor-item-907'), '11.5');
  await esperarEfeitos();
  expect(porTestId('usar-ultimo-preco-907')).not.toBeNull();
  await clicar(porTestId('usar-ultimo-preco-907'));
  await submeter('form-pedido-compra');
  expect(postPedido()).toHaveLength(1);
  expect(postPedido()[0][1].itens[0].valor_unitario).toBe(11);
});

test('(308m) RN-308.05 aviso de mais que o dobro e de menos que a metade, com a literal; no limite exato, nada; não bloqueia o salvar', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await adicionarNoPedido(907);
  expect(porTestId('aviso-preco-907')).toBeNull();
  digitar(porTestId('valor-item-907'), '1250');
  await esperarEfeitos();
  const aviso = porTestId('aviso-preco-907');
  expect(aviso.getAttribute('role')).toBe('status');
  expect(nb(aviso.textContent)).toBe('Atenção: R$ 1.250,00 é mais que o dobro do último preço (R$ 11,00). Confira antes de salvar.');
  digitar(porTestId('valor-item-907'), '22');
  await esperarEfeitos();
  expect(porTestId('aviso-preco-907')).toBeNull();
  digitar(porTestId('valor-item-907'), '22.01');
  await esperarEfeitos();
  expect(porTestId('aviso-preco-907')).not.toBeNull();
  digitar(porTestId('valor-item-907'), '5.5');
  await esperarEfeitos();
  expect(porTestId('aviso-preco-907')).toBeNull();
  digitar(porTestId('valor-item-907'), '5.49');
  await esperarEfeitos();
  expect(textoDe('aviso-preco-907')).toBe('Atenção: R$ 5,49 é menos que a metade do último preço (R$ 11,00). Confira antes de salvar.');
  await submeter('form-pedido-compra');
  expect(postPedido()).toHaveLength(1);
  expect(postPedido()[0][1].itens[0].valor_unitario).toBe(5.49);
});

test('(308n) RN-308.04/05 referência em outra unidade (CX x UN): o rótulo diz /CX, sem "Usar" e sem aviso', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await adicionarNoPedido(905);
  expect(textoDe('ultimo-preco-905')).toContain('Último: R$ 40,00/CX · Aços Vale Ltda · PC-2026-580 · 01/09/2026');
  expect(porTestId('usar-ultimo-preco-905')).toBeNull();
  digitar(porTestId('valor-item-905'), '1000');
  await esperarEfeitos();
  expect(porTestId('aviso-preco-905')).toBeNull();
  // Metade positiva: na mesma unidade o aviso existe (907 em KG).
  await adicionarNoPedido(907);
  digitar(porTestId('valor-item-907'), '1000');
  await esperarEfeitos();
  expect(porTestId('aviso-preco-907')).not.toBeNull();
});

test('(308o) Fase 2 (6) duas linhas do mesmo material: "Usar" muda só a linha clicada; o aviso é de cada linha', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await adicionarNoPedido(907);
  await clicar(porTestId('adicionar-material-907'));
  const valores = () => todos('valor-item-907').map((i) => i.value);
  expect(valores()).toEqual(['', '']);
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907' });
  await clicar(todos('usar-ultimo-preco-907')[1]);
  expect(valores()).toEqual(['', '12.5']);
  digitar(todos('valor-item-907')[0], '1250');
  await esperarEfeitos();
  expect(todos('aviso-preco-907')).toHaveLength(1);
  expect(nb(todos('aviso-preco-907')[0].textContent)).toContain('R$ 1.250,00 é mais que o dobro do último preço (R$ 12,50)');
});

test('(308p) RN-308.01/04/05 edição: lê sem o próprio pedido; com recebimento, só o rótulo (sem "Usar" e sem aviso)', async () => {
  await renderizarEm('/compras/pedidos/editar/418');
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907', fornecedor_id: '312', excluir_pedido: '418' });
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG');
  expect(porTestId('usar-ultimo-preco-907')).not.toBeNull();
  expect(textoDe('aviso-preco-907')).toContain('R$ 100,00 é mais que o dobro do último preço (R$ 11,00)');
  act(() => root.unmount());
  root = createRoot(container);
  detalhe418 = { ...PEDIDO_418, teve_recebimento: 1 };
  await renderizarEm('/compras/pedidos/editar/418');
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG');
  expect(porTestId('usar-ultimo-preco-907')).toBeNull();
  expect(porTestId('aviso-preco-907')).toBeNull();
});

test('(308q) RN-308.03 a 05 na cotação: rótulo, "Usar" e aviso; a convertida lê sem o pedido que gerou e fica só com o rótulo', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  digitar(porTestId('cotacao-busca-material'), 'CHAPA');
  await clicar(porTestId('cotacao-botao-buscar-material'));
  await clicar(porTestId('cotacao-adicionar-material-907'));
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907', fornecedor_id: '312' });
  expect(textoDe('cotacao-ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG · PC-2026-590 · 02/10/2026');
  await clicar(porTestId('cotacao-usar-ultimo-preco-907'));
  expect(porTestId('cotacao-valor-item-907').value).toBe('11');
  digitar(porTestId('cotacao-valor-item-907'), '30');
  await esperarEfeitos();
  expect(textoDe('cotacao-aviso-preco-907')).toBe('Atenção: R$ 30,00 é mais que o dobro do último preço (R$ 11,00). Confira antes de salvar.');
  act(() => root.unmount());
  root = createRoot(container);
  await renderizarEm('/compras/cotacoes/editar/771');
  expect(chamadasPrecos().pop()).toEqual({ materiais: '907', fornecedor_id: '312', excluir_pedido: '650' });
  expect(textoDe('cotacao-ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG');
  expect(porTestId('cotacao-usar-ultimo-preco-907')).toBeNull();
  expect(porTestId('cotacao-aviso-preco-907')).toBeNull();
});

test('(308r) RN-308.03 a leitura falhou: sem rótulo, e o pedido continua salvando', async () => {
  precosFalham = true;
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await adicionarNoPedido(907);
  expect(chamadasPrecos().length).toBeGreaterThan(0);
  expect(porTestId('ultimo-preco-907')).toBeNull();
  digitar(porTestId('valor-item-907'), '9');
  await esperarEfeitos();
  await submeter('form-pedido-compra');
  expect(postPedido()).toHaveLength(1);
});

test('(308s) Fase 5 (1) pedido vindo da Reposição (sem unidade na URL): a linha fica com a unidade do cadastro, e "Usar" e o aviso valem', async () => {
  await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&material_nome=Chapa%20A%C3%A7o%203mm&codigo=ALM-0907');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 11,00/KG');
  expect(porTestId('usar-ultimo-preco-907')).not.toBeNull();
  digitar(porTestId('valor-item-907'), '100');
  await esperarEfeitos();
  expect(textoDe('aviso-preco-907')).toContain('R$ 100,00 é mais que o dobro do último preço (R$ 11,00)');
});

test('(308t) RN-308.06 resposta velha que chega depois da nova não vale (trocar 312 → 355, a do 312 chega por último)', async () => {
  const pendentes = [];
  const base = api.get.getMockImplementation();
  api.get.mockImplementation((url, config) => {
    if (url === URL_PRECOS && config && config.params && config.params.fornecedor_id) {
      return new Promise((resolve) => pendentes.push({ forn: config.params.fornecedor_id, responder: () => resolve({ data: precosDoServidor(config.params) }) }));
    }
    return base(url, config);
  });
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await adicionarNoPedido(907);
  await selecionar(porTestId('pedido-fornecedor'), '355');
  const do312 = pendentes.filter((p) => p.forn === '312').pop();
  const do355 = pendentes.filter((p) => p.forn === '355').pop();
  expect(do312 && do355).toBeTruthy();
  await act(async () => { do355.responder(); });
  await esperarEfeitos();
  await act(async () => { do312.responder(); });
  await esperarEfeitos();
  expect(textoDe('ultimo-preco-907')).toContain('Último deste fornecedor: R$ 12,50/KG · PC-2026-600');
});
