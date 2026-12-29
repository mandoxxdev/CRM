/**
 * Etapa 40, Task 5 (RN-E13..E16) — o formulario de COTACAO e as duas rotas que faltavam.
 *
 * O FURO QUE ESTA SUITE PAGA: a aba "Cotacoes" do modulo Compras tinha dois `<Link>` escritos
 * (`/compras/cotacoes/nova` no botao e `/compras/cotacoes/editar/:id` no lapis) e NENHUMA rota que
 * os casasse em `App.js` — clicar caia no `*` e voltava para a propria lista. Mesmo furo, mesma
 * regua e mesmo molde da Etapa 38 (`PedidoCompraForm.test.js`): os cenarios renderizam `AppRoutes`
 * por URL, com `MemoryRouter`, para que um `App.js` sem as rotas fique VERMELHO.
 *
 * O que muda em relacao ao molde:
 * - `reais` traz `CotacaoForm` (a tela desta task) e um `Layout` com DOIS `<Link>` — o cenario (g)
 *   troca de aba SEM remontar a raiz, exatamente como o menu do sistema navega, porque as tres
 *   rotas da aba renderizam o MESMO `<Compras/>` e o React Router v6 preserva o state.
 * - o fallback do mock de `api` REJEITA (convencao do almoxarifado): URL inesperada estoura em vez
 *   de devolver lista vazia em silencio.
 * - ids das fixtures fora do conjunto ocupado pelas outras suites ({312, 355, 418-421, 640, 901,
 *   907}): a cotacao e 760, o POST devolve 761. O fornecedor escolhido e o 312 — nao e o primeiro
 *   da lista, de proposito.
 * - Etapa 41, Task 3 (cenarios (i)–(n)): a cotacao ganha ITENS (D2/D3/D10). Fixtures novas: a
 *   cotacao 770 com dois itens (7701/7702) e o material 912; o (e) passa a esperar `itens: []`.
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false \
 *     src/components/compras/CotacaoForm.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../../App';
import api from '../../services/api';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));
// Proxy sobre `lazyModules` (ver o cabecalho de `PedidoCompraForm.test.js`): so `Compras`,
// `CotacaoForm` e um `Layout` minimo vem reais; todo o resto vira caixa vazia.
jest.mock('../../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet, Link } = require('react-router-dom');
  const reais = {
    Compras: require('../Compras').default,
    CotacaoForm: require('./CotacaoForm').default,
    // Dois links de menu: o cenario (g) navega entre abas sem remontar a raiz.
    Layout: () => ReactMock.createElement(
      ReactMock.Fragment,
      null,
      ReactMock.createElement(Link, { to: '/compras/cotacoes' }, 'ir-cotacoes'),
      ReactMock.createElement(Link, { to: '/compras/fornecedores' }, 'ir-fornecedores'),
      ReactMock.createElement(Outlet),
    ),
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
jest.mock('../../components/ProtectedModuleRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../../components/ProtectedModuleConfigRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../../components/ProtectedAlmoxConfigRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../../components/almoxarifado/RequisicoesMaterialContext', () => ({
  RequisicoesMaterialProvider: ({ children }) => children,
  useRequisicoesMaterial: () => ({}),
}));
jest.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 64, nome: 'Comprador Teste' }, loading: false }),
}));

const FORNECEDORES = [
  { id: 355, razao_social: 'Parafusos Sul', status: 'ativo' },
  { id: 312, razao_social: 'Aços Vale Ltda', status: 'ativo' },
];
const COTACAO_760 = {
  id: 760, numero: 'COT-2026-760', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_total: 1500.5,
  data_cotacao: '2026-09-10', validade: '2026-10-10', status: 'em_analise', observacoes: 'frete incluso',
  created_at: '2026-09-10 09:00:00', updated_at: '2026-09-10 09:00:00',
  // Etapa 41 (RN-F04): o GET /:id devolve `itens[]` e a lista devolve `pedido_id`/`pedido_numero`.
  itens: [], pedido_id: null, pedido_numero: null,
};
// Etapa 41 (D10, RN-F13): a busca de material e a cotacao COM itens. Ids fora do conjunto ocupado:
// 770 (cotacao), 7701/7702 (itens), 912 (material novo); o 907 ja existe no molde do pedido.
const MATERIAIS = [{ id: 912, codigo: 'ALM-0912', descricao: 'Chapa Aço 5mm', unidade: 'KG' }];
const COTACAO_770 = {
  ...COTACAO_760, id: 770, numero: 'COT-2026-770', valor_total: 27,
  itens: [
    { id: 7701, material_id: 912, codigo: 'ALM-0912', descricao: 'Chapa Aço 5mm', unidade: 'KG', quantidade: 2, valor_unitario: 10 },
    { id: 7702, material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', quantidade: 1, valor_unitario: 7 },
  ],
};
// Onda de correcao da 41 (F5, UX I1): a cotacao JA CONVERTIDA — `pedido_id`/`pedido_numero`
// preenchidos pelo GET /:id (RN-F04). Ids fora do conjunto ocupado: 771 (a mesma da suite da aba,
// `Compras.test.js`) e o pedido 650.
const COTACAO_771_CONVERTIDA = {
  ...COTACAO_760, id: 771, numero: 'COT-2026-771', status: 'aprovado', valor_total: 20,
  pedido_id: 650, pedido_numero: 'PC-2026-650',
  itens: [
    { id: 7711, material_id: 912, codigo: 'ALM-0912', descricao: 'Chapa Aço 5mm', unidade: 'KG', quantidade: 2, valor_unitario: 10 },
  ],
};
// Onda de correcao da 41 (F6, UX I2): cotacao gravada ANTES do arredondamento do servidor, com o
// ruido de ponto flutuante persistido (3 x 0.1). Id 773, fora do conjunto ocupado.
const COTACAO_773_RUIDO = {
  ...COTACAO_760, id: 773, numero: 'COT-2026-773', valor_total: 0.30000000000000004,
  itens: [
    { id: 7731, material_id: 912, codigo: 'ALM-0912', descricao: 'Chapa Aço 5mm', unidade: 'KG', quantidade: 3, valor_unitario: 0.1 },
  ],
};
const LISTA = [{ ...COTACAO_760 }];

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  // Implementacao aqui e nao na fabrica do `jest.mock`: o `resetMocks` do react-scripts apaga
  // implementacoes entre cenarios.
  api.get.mockImplementation((url) => {
    if (url === '/compras/fornecedores') return Promise.resolve({ data: FORNECEDORES });
    if (url === '/compras/cotacoes') return Promise.resolve({ data: LISTA });
    if (url === '/compras/cotacoes/760') return Promise.resolve({ data: COTACAO_760 });
    if (url === '/compras/cotacoes/770') return Promise.resolve({ data: COTACAO_770 });
    if (url === '/compras/cotacoes/771') return Promise.resolve({ data: COTACAO_771_CONVERTIDA });
    if (url === '/compras/cotacoes/773') return Promise.resolve({ data: COTACAO_773_RUIDO });
    if (url === '/compras/materiais') return Promise.resolve({ data: MATERIAIS });
    if (url === '/compras/pedidos') return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
  api.post.mockImplementation(() => Promise.resolve({ data: { ...COTACAO_760, id: 761, numero: 'COT-2026-761' } }));
  api.put.mockImplementation(() => Promise.resolve({ data: COTACAO_760 }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

async function renderizarEm(rota) {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={[rota]}><AppRoutes /></MemoryRouter>);
  });
  await esperarEfeitos();
}
async function clicar(el) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  });
  await esperarEfeitos();
}
function digitar(input, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(input, valor);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function selecionar(select, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => {
    setter.call(select, valor);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await esperarEfeitos();
}
async function submeter() {
  await act(async () => {
    container.querySelector('form[data-testid="cotacao-form"]')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await esperarEfeitos();
}

// NBSP -> espaco, como no molde: toda assercao de literal passa por aqui.
const texto = () => container.textContent.replace(/ /g, ' ');
const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const alertas = () => [...container.querySelectorAll('[role="alert"]')]
  .map((el) => el.textContent.replace(/ /g, ' ')).join(' | ');
const linkPorTexto = (t) => [...container.querySelectorAll('a')]
  .find((a) => a.textContent.trim().includes(t));

// ── (a) RN-D03 a cotacao nasce com a data LOCAL, nao com a de amanha ─────────────────────────
//
// Onda de correcao da Etapa 40 (F2, achado I1 da revisao de UX). A versao anterior deste cenario
// era TAUTOLOGICA: calculava o "esperado" com `new Date()` + getters locais — o MESMO calculo do
// componente — e so divergia da implementacao errada (`toISOString().slice(0,10)`, UTC) entre 21h
// e meia-noite no fuso do Brasil. Das 00:00 as 20:59 ela passava com o `hojeISO` quebrado.
//
// Molde: o (q) de `PedidoCompraForm.test.js`. O relogio e fixado em 2026-09-17T02:30:00Z, que e
// 23:30 de 16/09 em America/Sao_Paulo (o globalSetup fixa o TZ): UTC e local discordam de dia, e
// a implementacao UTC devolveria 2026-09-17. `global.Date` vira uma subclasse fixa (e nao
// `jest.useFakeTimers`, que no Jest 27 fakeia o `setTimeout` de `esperarEfeitos()`); o construtor
// sem argumentos continua sendo LOCAL, como a RN-D03 exige. Restaurado no `finally`.
test('(a) /compras/cotacoes/nova renderiza "Nova cotação" e o form, com a data de hoje LOCAL', async () => {
  const DateReal = global.Date;
  const INSTANTE = new DateReal('2026-09-17T02:30:00Z');
  class DataFixa extends DateReal {
    constructor(...args) { super(...(args.length ? args : [INSTANTE.getTime()])); }
    static now() { return INSTANTE.getTime(); }
  }
  global.Date = DataFixa;
  try {
    // CONTROLE POSITIVO, dentro do cenario: o relogio fixo esta instalado E na janela em que UTC e
    // local divergem — a implementacao antiga (UTC) responderia 17, a certa (local) responde 16.
    expect(new Date().getTimezoneOffset()).toBe(180);
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-09-17');
    expect(new Date().getDate()).toBe(16);
    await renderizarEm('/compras/cotacoes/nova');
    expect(texto()).toContain('Nova cotação');
    expect(porTestId('cotacao-form')).not.toBeNull();
    expect(texto()).not.toContain('Cotações recebidas dos fornecedores e a comparação entre elas');
    expect(porTestId('cotacao-data').value).toBe('2026-09-16');
    expect(porTestId('cotacao-status').value).toBe('em_analise');
  } finally {
    global.Date = DateReal;
  }
});

test('(b) RN-E16 o botao da aba diz "Nova Cotação" e chega ao form; o lapis tambem', async () => {
  await renderizarEm('/compras/cotacoes');
  expect(linkPorTexto('Novo Cotação')).toBeUndefined();
  await clicar(linkPorTexto('Nova Cotação'));
  expect(texto()).toContain('Nova cotação');
  await act(async () => { root.unmount(); }); container.remove();
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
  await renderizarEm('/compras/cotacoes');
  await clicar(container.querySelector('a[title="Editar"]'));
  expect(texto()).toContain('Editar cotação');
  expect(porTestId('cotacao-numero').value).toBe('COT-2026-760');
  expect(api.get.mock.calls.filter(([u]) => u === '/compras/cotacoes/760')).toHaveLength(1);
});

test('(c) RN-E15 sem numero -> alerta; com numero e sem fornecedor -> alerta; POST nao chamado', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  await submeter();
  expect(alertas()).toContain('Número da cotação é obrigatório');
  digitar(porTestId('cotacao-numero'), 'COT-1');
  await submeter();
  expect(alertas()).toContain('Fornecedor da cotação é obrigatório');
  expect(alertas()).not.toContain('Número da cotação é obrigatório');
  expect(api.post).not.toHaveBeenCalled();
});

test('(d) RN-E14 POST com Number() nos numericos e navega com toast', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  // F4 (UX M2): sem `min` no valor — o servidor decide (D3/D11) e a literal do 400 chega ao
  // `role="alert"` (cenario (h)); com `min="0"` o navegador barrava o submit com tooltip nativa.
  expect(porTestId('cotacao-valor').hasAttribute('min')).toBe(false);
  expect(porTestId('cotacao-valor').getAttribute('step')).toBe('0.01');
  digitar(porTestId('cotacao-numero'), 'COT-1');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  digitar(porTestId('cotacao-valor'), '99.9');
  digitar(porTestId('cotacao-validade'), '2026-12-01');
  await submeter();
  expect(api.post.mock.calls).toHaveLength(1);
  const [url, corpo] = api.post.mock.calls[0];
  expect(url).toBe('/compras/cotacoes');
  expect(corpo.fornecedor_id).toBe(312);
  expect(corpo.valor_total).toBe(99.9);
  expect(corpo.numero).toBe('COT-1');
  expect(corpo.validade).toBe('2026-12-01');
  expect(corpo.status).toBe('em_analise');
  expect(typeof corpo.data_cotacao).toBe('string');
  expect(toast.success).toHaveBeenCalledWith('Cotação salva');
  expect(texto()).toContain('Cotações recebidas dos fornecedores e a comparação entre elas');
});

test('(e) RN-E13 edicao: GET /:id preenche e o PUT manda o cabecalho inteiro', async () => {
  await renderizarEm('/compras/cotacoes/editar/760');
  expect(porTestId('cotacao-fornecedor').value).toBe('312');
  expect(porTestId('cotacao-valor').value).toBe('1500.5');
  await selecionar(porTestId('cotacao-status'), 'aprovado');
  await submeter();
  expect(api.put.mock.calls).toHaveLength(1);
  // Etapa 41 (D3, Fase 2 M1): a 760 nao tem itens, entao `valor_total` continua no payload e
  // `itens: []` viaja junto — 8 chaves. Com itens, o (j)/(m) provam que `valor_total` NAO vai.
  expect(api.put.mock.calls[0]).toEqual(['/compras/cotacoes/760', {
    numero: 'COT-2026-760', fornecedor_id: 312, valor_total: 1500.5, data_cotacao: '2026-09-10', validade: '2026-10-10', status: 'aprovado', observacoes: 'frete incluso',
    pedido_cotacao_id: null, // Etapa 367: a chave viaja sempre (null = sem pedido de cotacao) — 9 chaves
    itens: [],
  }]);
  expect(toast.success).toHaveBeenCalledWith('Cotação salva');
});

test('(f) 409 do numero vai para role=alert com a literal', async () => {
  api.post.mockImplementation(() => Promise.reject({ response: { status: 409, data: { error: 'Já existe uma cotação com o número COT-1' } } }));
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-numero'), 'COT-1');
  await selecionar(porTestId('cotacao-fornecedor'), '355');
  await submeter();
  expect(alertas()).toContain('Já existe uma cotação com o número COT-1');
  expect(toast.error).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  expect(texto()).toContain('Nova cotação'); // ficou no form
});

test('(g) RN-E16 o select de status mostra so as opcoes da aba, e trocar de aba SEM remontar nao leva o filtro junto', async () => {
  // SEM remontar a raiz entre as abas (Fase 2, I1): as tres rotas renderizam o MESMO <Compras/>
  // e o state sobrevive a troca. O stub do Layout deste arquivo tem dois <Link> justamente para
  // navegar como o menu navega.
  const select = () => porTestId('filtro-status');
  const opcoes = () => [...select().querySelectorAll('option')].map((o) => o.value);
  const chamadas = (url) => api.get.mock.calls.filter(([u]) => u === url);
  await renderizarEm('/compras/fornecedores');
  expect(opcoes()).toEqual(['', 'ativo', 'inativo']);
  await selecionar(select(), 'inativo');
  expect(chamadas('/compras/fornecedores').at(-1)[1].params.status).toBe('inativo');
  await clicar(linkPorTexto('ir-cotacoes'));
  expect(opcoes()).toEqual(['', 'em_analise', 'aprovado', 'rejeitado', 'cancelado']);
  expect(select().value).toBe('');
  expect(chamadas('/compras/cotacoes').at(-1)[1].params.status).toBe('');
});

// ── (h) F4 (UX M2) valor negativo VIAJA e o 400 do servidor chega ao role="alert" ─────────────
//
// Politica da etapa (D3/D11): a tela nao valida o que o servidor ja valida; a literal do Zod
// (`VALOR_COTACAO_NEGATIVO`, `schemas.js`) e o que o comprador le. Este cenario mede a composicao
// client<->servidor: `-1` sai da tela como numero, o `validate()` responde
// `{ error: 'Dados inválidos — Valor total: ...' }` (`validation.js`) e a faixa mostra isso.
// O `min="0"` em si e medido no (d): em jsdom o submit por evento nao roda a validacao nativa,
// entao este cenario passaria mesmo com o atributo — e o (d) que cai na sabotagem.
test('(h) F4 valor_total -1 viaja no POST e o 400 do servidor aparece em role=alert', async () => {
  const LITERAL_400 = 'Dados inválidos — Valor total: valor total da cotação não pode ser negativo';
  api.post.mockImplementation(() => Promise.reject({ response: { status: 400, data: { error: LITERAL_400 } } }));
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-numero'), 'COT-NEG');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  digitar(porTestId('cotacao-valor'), '-1');
  expect(porTestId('cotacao-valor').value).toBe('-1');
  await submeter();
  expect(api.post.mock.calls).toHaveLength(1);
  expect(api.post.mock.calls[0][1].valor_total).toBe(-1);
  expect(alertas()).toContain(LITERAL_400);
  expect(toast.error).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  expect(texto()).toContain('Nova cotação'); // ficou no form
});

// ── Etapa 41, Task 3 (RN-F13, RN-F05) — a cotacao ganha itens ────────────────────────────────
//
// D3 (duas regras para `valor_total`): com linha, o campo `cotacao-valor` fica `readOnly` e mostra a
// soma, e o payload NAO leva `valor_total` (o servidor deriva); sem linha, e digitavel e viaja
// (cenarios (d)/(e)/(h) seguem iguais). D10: o bloco de itens e copia do `PedidoCompraForm`, com os
// `data-testid` prefixados `cotacao-` e SEM `min="0"` nas linhas (F4 da 40).
const chamadasMateriais = () => api.get.mock.calls.filter(([u]) => u === '/compras/materiais');
async function adicionar912() {
  digitar(porTestId('cotacao-busca-material'), 'chapa');
  await clicar(porTestId('cotacao-botao-buscar-material'));
  await clicar(porTestId('cotacao-adicionar-material-912'));
}

test('(i) RN-F13 busca com search, adiciona 912, total soma e o campo Valor total trava com a soma', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-valor'), '55');           // digitavel enquanto nao ha linha
  await adicionar912();
  expect(chamadasMateriais()[0][1]).toEqual({ params: { search: 'chapa' } });
  expect(porTestId('cotacao-qtd-item-912').value).toBe('1');
  // F4 da 40, estendido as linhas: sem `min` — o servidor decide e a literal chega ao alert ((n)).
  expect(porTestId('cotacao-qtd-item-912').hasAttribute('min')).toBe(false);
  expect(porTestId('cotacao-valor-item-912').hasAttribute('min')).toBe(false);
  digitar(porTestId('cotacao-valor-item-912'), '12.5');
  expect(texto()).toContain('Total: R$ 12,50');
  expect(porTestId('cotacao-valor').readOnly).toBe(true);
  expect(porTestId('cotacao-valor').value).toBe('12.5');
  await clicar(porTestId('cotacao-remover-item-912'));
  expect(porTestId('cotacao-valor').readOnly).toBe(false);
  expect(porTestId('cotacao-valor').value).toBe('55');   // volta o digitado
});

test('(j) RN-F13 POST com itens em Number() e SEM valor_total', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-numero'), 'COT-9');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  await adicionar912();
  digitar(porTestId('cotacao-qtd-item-912'), '3');
  digitar(porTestId('cotacao-valor-item-912'), '2.5');
  await submeter();
  expect(api.post.mock.calls).toHaveLength(1);
  const corpo = api.post.mock.calls[0][1];
  expect(corpo.itens).toEqual([{ material_id: 912, quantidade: 3, valor_unitario: 2.5 }]);
  expect('valor_total' in corpo).toBe(false);
  expect(toast.success).toHaveBeenCalledWith('Cotação salva');
});

test('(k) RN-F13 sem item -> POST com valor_total digitado e itens []', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-numero'), 'COT-9');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  digitar(porTestId('cotacao-valor'), '99.9');
  await submeter();
  const corpo = api.post.mock.calls[0][1];
  expect(corpo.valor_total).toBe(99.9);
  expect(corpo.itens).toEqual([]);
});

test('(l) RN-F13 edicao da 770 pre-carrega 2 linhas sem buscar material; campo travado com 27', async () => {
  await renderizarEm('/compras/cotacoes/editar/770');
  expect(porTestId('cotacao-qtd-item-912').value).toBe('2');
  expect(porTestId('cotacao-valor-item-907').value).toBe('7');
  expect(chamadasMateriais()).toHaveLength(0);
  expect(porTestId('cotacao-valor').readOnly).toBe(true);
  expect(porTestId('cotacao-valor').value).toBe('27');
  expect(texto()).toContain('Total: R$ 27,00');
});

test('(m) RN-F05 remover uma linha e salvar -> PUT com 1 item', async () => {
  await renderizarEm('/compras/cotacoes/editar/770');
  await clicar(porTestId('cotacao-remover-item-907'));
  await submeter();
  expect(api.put.mock.calls).toHaveLength(1);
  expect(api.put.mock.calls[0][0]).toBe('/compras/cotacoes/770');
  const corpo = api.put.mock.calls[0][1];
  expect(corpo.itens).toEqual([{ material_id: 912, quantidade: 2, valor_unitario: 10 }]);
  expect('valor_total' in corpo).toBe(false);
});

test('(n) 400 de item do servidor vai para role=alert com a literal', async () => {
  api.post.mockImplementation(() => Promise.reject({ response: { status: 400, data: { error: 'Dados inválidos — Quantidade (item 1): quantidade do item da cotação deve ser um número maior que zero' } } }));
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-numero'), 'COT-9');
  await selecionar(porTestId('cotacao-fornecedor'), '312');
  await adicionar912();
  await submeter();
  expect(alertas()).toContain('Quantidade (item 1): quantidade do item da cotação');
  expect(toast.error).not.toHaveBeenCalled();
  expect(toast.success).not.toHaveBeenCalled();
  expect(texto()).toContain('Nova cotação'); // ficou no form
});

// ── (o) F5 da onda de correcao da 41 (UX I1): cotacao convertida abre TRAVADA ─────────────────
//
// Antes: a edicao da 771 abria com todos os campos livres e nenhum sinal do pedido; o comprador
// editava dez linhas, clicava em Salvar e so entao levava o 409 do servidor, com o trabalho
// perdido. Agora o `GET /:id` (que ja traz `pedido_id`/`pedido_numero`, RN-F04) liga `convertida`:
// faixa `role="status"` (NAO `role="alert"`, para nao colidir com `alertas()` das suites) com o
// link para o pedido, campos e bloco de itens `disabled`, Salvar nao renderizado — e o submit por
// evento (Enter num campo, `submeter()` aqui) tambem nao chama o PUT. Molde: `soStatus` do
// `PedidoCompraForm`.
const porTestIdCotacao = () => [...container.querySelectorAll('[data-testid^="cotacao-"]')]
  .filter((el) => ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName));
test('(o) F5 edicao da 771 convertida: faixa com link para o pedido, tudo disabled, Salvar ausente, PUT nao chamado', async () => {
  await renderizarEm('/compras/cotacoes/editar/771');
  const faixa = porTestId('cotacao-convertida');
  expect(faixa).not.toBeNull();
  expect(faixa.getAttribute('role')).toBe('status');
  expect(faixa.textContent.replace(/ /g, ' '))
    .toContain('Esta cotação já gerou o pedido PC-2026-650 — não pode mais ser editada');
  expect(faixa.querySelector('a').getAttribute('href')).toBe('/compras/pedidos/editar/650');
  expect(alertas()).toBe(''); // informativa, nao erro
  // O que veio do GET continua visivel (e para LER, nao para editar).
  expect(porTestId('cotacao-numero').value).toBe('COT-2026-771');
  expect(porTestId('cotacao-qtd-item-912').value).toBe('2');
  // TODOS os controles com testid `cotacao-` travados: cabecalho, busca, linhas e remover.
  expect(porTestId('cotacao-numero').disabled).toBe(true);
  expect(porTestId('cotacao-fornecedor').disabled).toBe(true);
  expect(porTestId('cotacao-status').disabled).toBe(true);
  expect(porTestId('cotacao-valor').disabled).toBe(true);
  expect(porTestId('cotacao-observacoes').disabled).toBe(true);
  expect(porTestId('cotacao-busca-material').disabled).toBe(true);
  expect(porTestId('cotacao-botao-buscar-material').disabled).toBe(true);
  expect(porTestId('cotacao-qtd-item-912').disabled).toBe(true);
  expect(porTestId('cotacao-valor-item-912').disabled).toBe(true);
  expect(porTestId('cotacao-remover-item-912').disabled).toBe(true);
  const livres = porTestIdCotacao().filter((el) => !el.disabled).map((el) => el.dataset.testid);
  expect(livres).toEqual([]);
  expect(porTestIdCotacao().length).toBeGreaterThanOrEqual(10); // controle: a varredura viu os campos
  // Salvar nao existe; o submit por evento tambem nao grava.
  expect(container.querySelector('form[data-testid="cotacao-form"] button[type="submit"]')).toBeNull();
  await submeter();
  expect(api.put).not.toHaveBeenCalled();
  expect(api.post).not.toHaveBeenCalled();
  expect(texto()).toContain('Editar cotação'); // ficou no form
});

// ── (p) F6 da onda de correcao da 41 (UX I2): o campo travado nao mostra lixo de ponto flutuante ─
//
// 3 x 0.1 em double e 0.30000000000000004; o `<p>Total</p>` passa por `formatCurrency` e mostra
// R$ 0,30, mas o `<input>` travado mostrava `String(total)` cru — dois numeros discordando na
// mesma tela. Pior na edicao: o `valorTotal` nascia do `valor_total` gravado com o ruido e, ao
// remover a ultima linha, o campo voltava digitavel com `step="0.01"` e o navegador BLOQUEAVA o
// submit (stepMismatch; nao reproduzivel em jsdom, por isso o que se mede aqui e o `value`).
// Conserto: `Math.round(total * 100) / 100` no `value` e no `<p>`, e o mesmo arredondamento ao
// carregar `valor_total` do GET. Ao remover a ultima linha o campo volta ao DIGITADO (nao ao
// total) — e o (i), reafirmado aqui com um digitado diferente do total.
test('(p) F6 3 x 0.1 -> cotacao-valor "0.3" e Total R$ 0,30; remover volta ao digitado; edicao com ruido gravado carrega "0.3"', async () => {
  await renderizarEm('/compras/cotacoes/nova');
  digitar(porTestId('cotacao-valor'), '7');
  await adicionar912();
  digitar(porTestId('cotacao-qtd-item-912'), '3');
  digitar(porTestId('cotacao-valor-item-912'), '0.1');
  // Controle positivo: a conta crua tem o ruido — e o que o conserto tem de esconder.
  expect(String(3 * 0.1)).toBe('0.30000000000000004');
  expect(porTestId('cotacao-valor').value).toBe('0.3');
  expect(texto()).toContain('Total: R$ 0,30');
  expect(texto()).not.toContain('0.30000000000000004');
  await clicar(porTestId('cotacao-remover-item-912'));
  expect(porTestId('cotacao-valor').readOnly).toBe(false);
  expect(porTestId('cotacao-valor').value).toBe('7'); // o digitado, nao o total

  // Edicao de cotacao gravada com o ruido: o campo travado e o digitavel (apos remover) vem limpos.
  await act(async () => { root.unmount(); }); container.remove();
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
  await renderizarEm('/compras/cotacoes/editar/773');
  expect(porTestId('cotacao-valor').readOnly).toBe(true);
  expect(porTestId('cotacao-valor').value).toBe('0.3');
  await clicar(porTestId('cotacao-remover-item-912'));
  expect(porTestId('cotacao-valor').readOnly).toBe(false);
  expect(porTestId('cotacao-valor').value).toBe('0.3');
});

// ── Etapa 303 (RN-303.06) — o seletor de fornecedor so com os ativos; o gravado inativo marcado ──────────────────────────
// Ids 376-379 fora do conjunto ocupado; a cotacao 780 e de um fornecedor que ficou inativo (377).
describe('Etapa 303 — fornecedor inativo na cotacao', () => {
  const FORN_303 = [
    ...FORNECEDORES,
    { id: 377, razao_social: 'Ferragens Antigas', status: 'inativo' },
    { id: 378, razao_social: 'Legado Sem Status', status: null },
    { id: 379, razao_social: 'Outro Inativo', status: 'Inativo ' }, // legado com caixa e espaco (Fase 5)
  ];
  const COTACAO_780 = { ...COTACAO_760, id: 780, numero: 'COT-2026-780', fornecedor_id: 377, fornecedor_nome: 'Ferragens Antigas' };
  const AVISO = 'Fornecedor inativo — a cotação pode ser salva com ele, mas ele não pode ser escolhido em cotações novas. '
    + 'Para voltar a usá-lo, reative-o em Compras → Fornecedores.';
  const opcoes = () => [...porTestId('cotacao-fornecedor').querySelectorAll('option')]
    .map((o) => [o.value, o.textContent]);
  const comFornecedores303 = () => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores') return Promise.resolve({ data: FORN_303 });
      if (url === '/compras/cotacoes/780') return Promise.resolve({ data: COTACAO_780 });
      return original(url);
    });
  };

  test('(303a) cotacao nova: a lista traz os ativos e o legado, nenhum inativo, e sem aviso', async () => {
    comFornecedores303();
    await renderizarEm('/compras/cotacoes/nova');
    expect(opcoes()).toEqual([
      ['', 'Selecione o fornecedor'], ['355', 'Parafusos Sul'], ['312', 'Aços Vale Ltda'], ['378', 'Legado Sem Status'],
    ]);
    expect(porTestId('aviso-fornecedor-inativo')).toBeNull();
  });

  test('(303b) cotacao gravada com fornecedor que ficou inativo: "(inativo)" com o aviso; salva com ele; trocar tira o aviso e mantem a opcao', async () => {
    comFornecedores303();
    await renderizarEm('/compras/cotacoes/editar/780');
    expect(porTestId('cotacao-fornecedor').value).toBe('377');
    expect(opcoes()).toEqual([
      ['', 'Selecione o fornecedor'], ['355', 'Parafusos Sul'], ['312', 'Aços Vale Ltda'],
      ['377', 'Ferragens Antigas (inativo)'], ['378', 'Legado Sem Status'],
    ]);
    expect(porTestId('aviso-fornecedor-inativo').textContent).toBe(AVISO);
    await selecionar(porTestId('cotacao-fornecedor'), '355');
    expect(porTestId('aviso-fornecedor-inativo')).toBeNull();
    expect(opcoes().map(([v]) => v)).toContain('377');
    expect(opcoes().map(([v]) => v)).not.toContain('379');
    // e volta ao gravado: o aviso volta, e o salvar manda o 377 (manter o mesmo passa no servidor, B97)
    await selecionar(porTestId('cotacao-fornecedor'), '377');
    expect(porTestId('aviso-fornecedor-inativo')).not.toBeNull();
    await submeter();
    expect(api.put.mock.calls).toHaveLength(1);
    expect(api.put.mock.calls[0][0]).toBe('/compras/cotacoes/780');
    expect(api.put.mock.calls[0][1].fornecedor_id).toBe(377);
  });
});

// Etapa 367 (RN-367.06) — o pedido de cotacao no formulario: a lista vem de `GET /compras/pedidos-cotacao`, a criacao pre-escolhe o da
// URL (so se existir), o payload leva `pedido_cotacao_id` e o Salvar volta para a aba filtrada pelo pedido.
describe('Etapa 367 — pedido de cotacao no formulario', () => {
  const PEDIDOS = [{ id: 41, nome: 'Rolamentos W22', prazo: null, qtd_cotacoes: 0 }, { id: 42, nome: 'Correias', prazo: null, qtd_cotacoes: 1 }];
  beforeEach(() => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/pedidos-cotacao') return Promise.resolve({ data: PEDIDOS });
      if (url === '/compras/cotacoes/760') return Promise.resolve({ data: { ...COTACAO_760, pedido_cotacao_id: 42, pedido_cotacao_nome: 'Correias' } });
      return anterior(url, cfg);
    });
  });
  const select = () => porTestId('cotacao-pedido-cotacao');

  test('(367a) criacao com ?pedido_cotacao=41: pre-escolhido; o POST leva 41 e volta para a aba filtrada', async () => {
    await renderizarEm('/compras/cotacoes/nova?pedido_cotacao=41');
    expect([...select().options].map((o) => o.textContent)).toEqual(['Nenhum', 'Rolamentos W22', 'Correias']);
    expect(select().value).toBe('41');
    digitar(porTestId('cotacao-numero'), 'COT-367-1');
    await selecionar(porTestId('cotacao-fornecedor'), '312');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1].pedido_cotacao_id).toBe(41);
    await esperarEfeitos();
    expect(porTestId('filtro-pedido-cotacao').value).toBe('41'); // a aba, filtrada pelo pedido da cotacao salva
  }, 10000);

  test('(367b) ?pedido_cotacao de pedido que nao existe nao e pre-escolhido (Nenhum -> null no POST)', async () => {
    await renderizarEm('/compras/cotacoes/nova?pedido_cotacao=999');
    expect(select().value).toBe('');
    digitar(porTestId('cotacao-numero'), 'COT-367-2');
    await selecionar(porTestId('cotacao-fornecedor'), '312');
    await submeter();
    expect(api.post.mock.calls[0][1].pedido_cotacao_id).toBeNull();
  }, 10000);

  test('(367c) edicao carrega o pedido gravado; trocar para Nenhum manda null no PUT', async () => {
    await renderizarEm('/compras/cotacoes/editar/760');
    expect(select().value).toBe('42');
    await selecionar(select(), '');
    await submeter();
    expect(api.put.mock.calls[0][1].pedido_cotacao_id).toBeNull();
  }, 10000);

  test('(367d) Fase 5 a convertida trava o campo; com a lista fora do ar a edicao mostra o pedido gravado (#id), nao "Nenhum"', async () => {
    await renderizarEm('/compras/cotacoes/editar/771');
    expect(select().disabled).toBe(true);
    await act(async () => { root.unmount(); });
    container.remove(); container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/pedidos-cotacao' ? Promise.reject(new Error('caiu')) : anterior(url, cfg)));
    await renderizarEm('/compras/cotacoes/editar/760');
    expect(select().value).toBe('42');
    expect(select().options[select().selectedIndex].textContent).toBe('Pedido de cotação #42');
    await submeter();
    expect(api.put.mock.calls[0][1].pedido_cotacao_id).toBe(42);
  }, 10000);
});
