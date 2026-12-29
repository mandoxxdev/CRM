/**
 * Etapa 38, Task 5 (RN-C12) — o formulário de pedido de compra, e as rotas que faltavam.
 *
 * O FURO QUE ESTA SUÍTE PAGA: a aba "Pedidos de Compra" do módulo Compras tinha dois `<Link>`
 * escritos e **nenhuma rota que os casasse** — `Compras.js` aponta para `/compras/pedidos/novo`
 * (o botão "Novo Pedido") e para `/compras/pedidos/editar/:id` (o lápis de cada linha), e
 * `App.js` não declarava nenhum dos dois. Clicar voltava para a própria lista.
 *
 * ⚠️ E A EXPLICAÇÃO QUE **NÃO** VALE, escrita aqui para ninguém a reintroduzir: não era o
 * `<Route path="*">` "vencendo" por estar declarado antes. `react-router-dom` aqui é **6.30.4** e
 * o v6 casa por **ranking de especificidade**, não por ordem de declaração — prova no próprio
 * `App.js`: `path="*"` é declarado ANTES de `path="fornecedores-homologados"` e
 * `/compras/fornecedores-homologados` renderiza `<GruposFornecedores/>`. Os links estavam mortos
 * porque **rota nenhuma casava**; o `*` era só quem sobrava. Consequência para a régua: a
 * sabotagem útil é **REMOVER** a `<Route>`, não movê-la de lugar.
 *
 * POR QUE OS CENÁRIOS RENDERIZAM `AppRoutes` E NÃO O COMPONENTE SOLTO:
 * um cenário que montasse `<PedidoCompraForm/>` direto passaria com `App.js` **sem rota nenhuma** —
 * ele provaria o formulário e deixaria o furo desta task (as rotas) sem régua. Por isso `AppRoutes`
 * passou a ser exportado de `App.js` e os cenários navegam por URL, com `MemoryRouter`. É também o
 * que permite clicar nos dois `<Link>` de `Compras.js` e afirmar que agora eles **chegam** na tela.
 *
 * POR QUE O FALLBACK DO MOCK DE `api` REJEITA (convenção do almoxarifado; molde:
 * `RecebimentosAlmoxarifado.test.js`): um fallback que resolvesse com `{ data: [] }` deixaria a
 * suíte cega — URL escrita errada devolveria lista vazia em silêncio e o cenário mediria o `catch`
 * da tela achando que mediu a tela. Aqui a URL inesperada estoura.
 *
 * POR QUE AS ASSERÇÕES DE TEXTO NORMALIZAM ` `:
 * `Intl.NumberFormat('pt-BR', { style: 'currency' })` separa `R$` do número com **espaço
 * inquebrável** (medido: `52 24 a0 …`). Um `includes('Total: R$ 100,00')` com espaço comum
 * **falha** contra o DOM real. O helper `texto()` troca NBSP por espaço — e é por isso que a
 * literal do contrato (`Total: R$ 100,00`) pode ser afirmada como está escrita no plano.
 *
 * POR QUE O TIPO É AFIRMADO ALÉM DO `toEqual`:
 * o schema do servidor é `z.number()` **sem coerção** (medido na Task 2: `'5'` → 400), e
 * `<input type="number">`/`<select>` devolvem **string**. O `toEqual` distingue `'4'` de `4`, mas
 * as três linhas de `typeof` ficam porque são o que **explica** a coação com `Number()` — e
 * sobrevivem a quem trocar o `toEqual` por `toMatchObject`.
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false \
 *     src/components/compras/PedidoCompraForm.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { AppRoutes } from '../../App';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { exportToExcel } from '../../utils/exportExcel';
import { hojeLocalISO } from '../../utils/dataLocal';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
// Onda de correcao, F6: a exportacao da aba Pedidos passou a ser uma linha por ITEM, com a coluna
// `Código` — sem ela o export do proprio CRM nao se reimportava. O mock intercepta a planilha para
// que o cenario (p) possa AFIRMAR as colunas, em vez de provar que "nao deu erro".
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));
// `App.js` importa ~150 páginas por `./routes/lazyModules`, todas via `React.lazy`. Stubar o
// módulo com um Proxy é o que torna a árvore de rotas inteira montável num teste: as duas telas
// que ESTE arquivo exercita vêm REAIS (é o ponto), o `Layout` vira um `<Outlet/>` nu (o de verdade
// carrega menu, permissões e consultas que nada têm a ver com esta régua) e todo o resto vira uma
// caixa vazia. Sem o Proxy seriam 150 linhas de stub, e cada página nova do sistema quebraria
// este arquivo.
jest.mock('../../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet } = require('react-router-dom');
  const reais = {
    Compras: require('../Compras').default,
    PedidoCompraForm: require('./PedidoCompraForm').default,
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
// As três barreiras de módulo/config do `App.js` viram passagem: o que esta task mede é a TABELA
// de rotas, e o gate de módulo do Compras é o mesmo das rotas que já existiam (`ProtectedModuleRoute
// modulo="compras"`) — ele não muda nesta etapa e tem régua própria no servidor.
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
// Etapa 321: o usuario e trocavel (o rascunho do pedido novo e por usuario); `mock` no nome para a fabrica do jest.mock poder le-lo.
let mockUsuarioLogado = { id: 64, nome: 'Comprador Teste' };
jest.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: mockUsuarioLogado, loading: false }),
}));

// Fornecedor **312** e material **907** são as fixtures que o plano fixou para o client desta
// etapa. Nenhum é `1` e nenhum é o PRIMEIRO da sua lista, de propósito: um formulário que
// escolhesse `lista[0]` sozinho (ou que deixasse o `<select>` no primeiro option) passaria por
// acidente. O `312` daqui é FORNECEDOR — em `RecebimentosAlmoxarifado.test.js` o `312` é um
// pedido, em outro arquivo, e isso está dito para o próximo leitor não achar que é o mesmo objeto.
const FORNECEDORES = [
  { id: 355, razao_social: 'Parafusos Sul', status: 'ativo' },
  { id: 312, razao_social: 'Aços Vale Ltda', status: 'ativo' },
];

const MATERIAIS_CHAPA = [
  { id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', unidade: 'KG' },
  { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG' },
];

// O pedido do modo edição. `quantidade_recebida: 0` porque a régua da Task 3 recusa o `PUT` de
// pedido com recebimento — o cenário (g2) exercita essa recusa pela resposta do servidor, não por
// um estado local da tela (quem decide é o backend).
const PEDIDO_418 = {
  id: 418,
  numero: 'PC-2026-418',
  fornecedor_id: 312,
  fornecedor_nome: 'Aços Vale Ltda',
  valor_total: 315,
  data_pedido: '2026-09-10',
  previsao_entrega: '2026-09-25',
  status: 'aprovado',
  observacoes: 'Entregar no portão 2',
  // Onda de correção, F4: o `GET /:id` passou a devolver `teve_recebimento` (0|1, número — o
  // SQLite não tem boolean), derivado pelas MESMAS duas pernas da guarda do servidor. `0` aqui é
  // explícito de propósito: o contrato existe, e este pedido é o editável.
  teve_recebimento: 0,
  itens: [{
    id: 4181, material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm',
    unidade: 'KG', quantidade: 9, valor_unitario: 35, quantidade_recebida: 0,
  }],
};

/**
 * O MESMO pedido, depois de recebido pelo almoxarifado (onda de correção, F4).
 *
 * ⚠️ `quantidade_recebida` na linha continua **0** de propósito: este fixture representa o
 * recebimento CRIADO E NÃO PROCESSADO (perna 2 da régua do servidor, RN-23 da Etapa 37), que é
 * justamente o caso que uma tela olhando só para `quantidade_recebida` perderia. Quem decide é o
 * `teve_recebimento` do servidor, não uma conta local.
 */
const PEDIDO_418_RECEBIDO = { ...PEDIDO_418, teve_recebimento: 1 };

/**
 * ── Etapa 39 (RN-39.06/07) — as OPCOES do documento e o pedido COM o documento ─────────────────
 *
 * O contrato congelado de `GET /compras/pedidos-aux/opcoes`: listas fixas unidas ao DISTINCT do
 * que ja foi usado. As chaves sao as do plano (`frete_modalidades`, `condicoes_pagamento`, …), e
 * NAO as da Etapa 32 (`frete_modalidade`, `condicao_pagamento`, `ipi`) — a tela nova consome o
 * contrato novo. O frete tem `valor` (a string da SEFAZ, que e o que GRAVA) e `curto` (o rotulo
 * do botao): o cenario (39a) afirma que o payload leva o VALOR, nao o rotulo.
 */
const FRETE_CIF = '0-Contratação do Frete por conta do Remetente (CIF)';
const FRETE_FOB = '1-Contratação do Frete por conta do Destinatário (FOB)';
const ENDERECO_EMPRESA = 'Rua das Prensas, 100 - Caxias do Sul - RS - 95000-000';
const OPCOES = {
  frete_modalidades: [
    { valor: FRETE_CIF, curto: 'CIF — fornecedor paga' },
    { valor: FRETE_FOB, curto: 'FOB — nós pagamos' },
  ],
  condicoes_pagamento: ['À vista', 'Boleto', '30/60'],
  vias_transporte: ['Rodoviário', 'Retirada no fornecedor'],
  unidades: [{ valor: 'UN', curto: 'UN' }, { valor: 'KG', curto: 'KG' }],
  ipi_sugerido: [0, 3.25, 5, 6.5, 10, 15],
  transportadoras: ['Transportes Vale'],
  tabelas_preco: [],
  empresa: { nome: 'GMP Industriais', endereco: ENDERECO_EMPRESA },
};

/**
 * A SIMULACAO do servidor para `POST /compras/pedidos/calcular` (RN-39.02/05): arredonda por linha
 * e soma, como `pedidoTotais.js`. Esta e a conta do MOCK, usada para os cenarios que precisam de
 * um total plausivel ((f), (39f)); o cenario (39d) a SUBSTITUI por totais impossiveis justamente
 * para provar que o navegador mostra o que o servidor devolveu e nao o que ele mesmo somaria.
 */
const arred2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
function calcularComoServidor(corpo) {
  const itens = (corpo.itens || []).map((it) => {
    const valor_linha = arred2((Number(it.quantidade) || 0) * (Number(it.valor_unitario) || 0));
    const ipi_linha = arred2(valor_linha * (Number(it.ipi_percentual) || 0) / 100);
    return { ...it, valor_linha, ipi_linha };
  });
  const total_produtos = arred2(itens.reduce((s, it) => s + it.valor_linha, 0));
  const total_ipi = arred2(itens.reduce((s, it) => s + it.ipi_linha, 0));
  const total_icms_st = arred2(corpo.total_icms_st);
  const valor_frete = arred2(corpo.valor_frete);
  const total_desconto = arred2(corpo.total_desconto);
  return {
    itens,
    totais: {
      total_produtos, total_ipi, total_icms_st, total_desconto, valor_frete,
      total_geral: arred2(total_produtos + total_ipi + total_icms_st + valor_frete - total_desconto),
    },
  };
}

// O 418 COM o documento (RN-39.03): condicoes, IPI/NCM/peso/observacao por item e os `totais`.
// 315 + 31,50 (IPI 10%) + 10 (ICMS-ST) + 80 (frete) - 36,50 (desconto) = 400.
const PEDIDO_418_DOCUMENTO = {
  ...PEDIDO_418,
  valor_total: 400,
  condicao_pagamento: 'Boleto',
  frete_modalidade: FRETE_FOB,
  transportadora: 'Transportes Vale',
  transportadora_telefone: '(54) 3222-1000',
  via_transporte: 'Rodoviário',
  tabela_preco: 'Tabela 2026',
  contato: 'Sr. Paulo',
  local_entrega: ENDERECO_EMPRESA,
  local_cobranca: 'Av. Fiscal, 9',
  total_icms_st: 10,
  valor_frete: 80,
  total_desconto: 36.5,
  itens: [{
    ...PEDIDO_418.itens[0],
    item_numero: 1, ipi_percentual: 10, ncm: '7208.51.00', peso_unitario: 2.5,
    observacao: 'Pintura epóxi', valor_linha: 315, ipi_linha: 31.5,
  }],
  totais: {
    total_produtos: 315, total_ipi: 31.5, total_icms_st: 10, total_desconto: 36.5,
    valor_frete: 80, total_geral: 400,
  },
  fornecedor: { nome: 'Aços Vale Ltda', cnpj: '11.222.333/0001-44', origem: 'snapshot' },
};

// A linha da LISTA (aba Pedidos de `Compras.js`) usada pelos cenários de clique e da lixeira.
const PEDIDO_418_LISTA = {
  id: 418, numero: 'PC-2026-418', fornecedor_nome: 'Aços Vale Ltda', valor_total: 315,
  data_pedido: '2026-09-10', previsao_entrega: '2026-09-25', status: 'aprovado',
};

const LITERAL_400_PUT = 'Pedido de compra PC-2026-418 já teve recebimento — não pode mais ser editado';
const LITERAL_400_ZOD = 'Dados inválidos — Quantidade (item 1): quantidade do item do pedido deve ser um número maior que zero';
const LITERAL_SEM_ITEM = 'Inclua ao menos um item no pedido de compra';
const LITERAL_AVISO_PRECO = 'Sem preço o custo médio do material não é alimentado no recebimento.';
const LITERAL_AVISO_NUMERO = 'O número do pedido é gerado pelo sistema.';
// Onda de correcao, F6: a literal do fracasso total da importacao (201 com `pedidos: []`).
const LITERAL_NADA_IMPORTADO = 'Nenhum pedido importado — veja os motivos abaixo';
// Onda de correcao F4 (Etapa 39): as duas literais da faixa do pedido ja recebido. Escritas AQUI e
// nao importadas do componente, como todas as outras deste arquivo — uma literal importada do
// proprio codigo que ela mede afirma "o componente concorda consigo mesmo" e nao o contrato.
const LITERAL_SO_STATUS = 'Este pedido já teve recebimento — só o status pode ser alterado';
const LITERAL_STATUS_ATUALIZADO = 'Status do pedido atualizado';

let container; let root; let pedidosDoBanco;
// Onda de correcao, F4: o detalhe do 418 passou a ser TROCAVEL por cenario — o unico que o troca e
// o (r), que precisa de `teve_recebimento: 1`. Restaurado a cada `beforeEach`, e nao no proprio
// cenario, para um `expect` que falhe no meio nao vazar o fixture recebido para os outros 22.
let detalhe418;
// Etapa 171 (RN-171.06): as OS abertas como `GET /compras/aux/ordens-servico` as devolve
// (`[{ id, numero_os, status, cliente_nome }]`, id DESC). A 57 nao e a primeira de proposito: um
// `<select>` que escolhesse a primeira OS sozinho passaria por acidente. A 55 nao tem cliente.
const ORDENS_SERVICO = [
  { id: 58, numero_os: 'OS-2026-058', status: 'em_andamento', cliente_nome: 'Frigorifico Serra' },
  { id: 57, numero_os: 'OS-2026-057', status: 'pendente', cliente_nome: 'Laticinios Vale' },
  { id: 55, numero_os: 'OS-2026-055', status: 'pendente', cliente_nome: null },
];
let ordensDoBanco;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  // Etapa 321: o rascunho do pedido novo mora no localStorage, que o jsdom divide entre os cenarios do arquivo.
  window.localStorage.clear();
  mockUsuarioLogado = { id: 64, nome: 'Comprador Teste' };
  pedidosDoBanco = [];
  detalhe418 = PEDIDO_418;
  ordensDoBanco = ORDENS_SERVICO;
  // Implementação aqui e não na fábrica do `jest.mock`: o `resetMocks` do react-scripts apaga
  // implementações entre cenários.
  api.get.mockImplementation((url) => {
    if (url === '/compras/fornecedores') return Promise.resolve({ data: FORNECEDORES });
    if (url === '/compras/pedidos') return Promise.resolve({ data: pedidosDoBanco });
    if (url === '/compras/cotacoes') return Promise.resolve({ data: [] });
    // Igualdade ANTES da regex: `/compras/pedidos` é PREFIXO de `/compras/pedidos/:id`, e um
    // `startsWith` daria o ARRAY da lista ao formulário de edição — que renderizaria sem `itens`
    // e com a suíte verde.
    if (/^\/compras\/pedidos\/\d+$/.test(url)) {
      const id = Number(url.split('/').pop());
      return id === PEDIDO_418.id
        ? Promise.resolve({ data: detalhe418 })
        : Promise.reject(new Error(`Pedido ${id} fora da fixture`));
    }
    if (url === '/compras/materiais') return Promise.resolve({ data: MATERIAIS_CHAPA });
    if (url === '/compras/pedidos-aux/opcoes') return Promise.resolve({ data: OPCOES });
    // Etapa 171 (RN-171.06): a lista do `<select>` de OS. Trocavel por cenario (`ordensDoBanco`).
    if (url === '/compras/aux/ordens-servico') return Promise.resolve({ data: ordensDoBanco });
    // Etapa 319: o historico do pedido em edicao (o painel e testado em HistoricoDoPedido.test.js).
    if (/^\/compras\/pedidos\/\d+\/historico$/.test(url)) return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
  // Etapa 39: o POST e por URL — `/calcular` responde a conta simulada (ver `calcularComoServidor`)
  // e o resto continua sendo a criacao. Os cenarios que trocam `api.post` por um `reject` geral
  // ((g), (k), (m)…) derrubam TAMBEM o `/calcular`: a tela tem de seguir de pe sem ele.
  api.post.mockImplementation((url, corpo) => (url === '/compras/pedidos/calcular'
    ? Promise.resolve({ data: calcularComoServidor(corpo) })
    : Promise.resolve({ data: { id: 640, numero: 'PC-2026-640' } })));
  api.put.mockImplementation(() => Promise.resolve({ data: { id: 418, numero: 'PC-2026-418' } }));
  // Onda de correcao, F4: a porta nova `PATCH /compras/pedidos/:id/status`. O `api` e um instance
  // do axios (que TEM `patch`); o mock precisava ganhar a chave, senao o cenario novo mediria
  // `undefined is not a function` e nao o contrato.
  api.patch.mockImplementation(() => Promise.resolve({ data: { id: 418, numero: 'PC-2026-418', status: 'recebido' } }));
  api.delete.mockImplementation(() => Promise.resolve({ data: { message: 'Pedido de compra excluído com sucesso' } }));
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
// Input controlado do React: setar `.value` direto não dispara o `onChange` — usa o setter nativo
// + evento `input`, que é o que o React ouve. Molde: o helper `digitar` de `RequisicoesList.test.js`
// (referência por NOME, não por linha — número de linha derivou três vezes nesta branch).
function digitar(input, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(input, valor);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function digitarTextarea(el, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  act(() => {
    setter.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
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
    container.querySelector('form[data-testid="form-pedido-compra"]')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await esperarEfeitos();
}

/**
 * A planilha é DE VERDADE (workbook `xlsx` escrito e lido), como no cenário (k): um mock de `xlsx`
 * provaria o POST e não a leitura. O `FileReader` do jsdom é assíncrono — uma volta de microtasks
 * não basta, daí as seis.
 */
async function importarPlanilha(aoa) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Pedidos');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const arquivo = new File([bytes], 'pedidos.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const input = porTestId('importar-planilha');
  Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  for (let i = 0; i < 6; i += 1) await esperarEfeitos();
}

// NBSP → espaço: ver o cabeçalho. Toda asserção de literal passa por aqui.
const texto = () => container.textContent.replace(/ /g, ' ');
const porTestId = (id) => container.querySelector(`[data-testid="${id}"]`);
const alertas = () => [...container.querySelectorAll('[role="alert"]')]
  .map((el) => el.textContent.replace(/ /g, ' ')).join(' | ');
const chamadasPost = () => api.post.mock.calls.filter(([url]) => url === '/compras/pedidos');
const chamadasPut = (id) => api.put.mock.calls.filter(([url]) => url === `/compras/pedidos/${id}`);
const chamadasPatchStatus = (id) => api.patch.mock.calls
  .filter(([url]) => url === `/compras/pedidos/${id}/status`);
const chamadasMateriais = () => api.get.mock.calls.filter(([url]) => url === '/compras/materiais');
const chamadasDetalhe = (id) => api.get.mock.calls.filter(([url]) => url === `/compras/pedidos/${id}`);
const chamadasLista = () => api.get.mock.calls.filter(([url]) => url === '/compras/pedidos');
const chamadasImportar = () => api.post.mock.calls.filter(([url]) => url === '/compras/pedidos/importar');
const chamadasCalcular = () => api.post.mock.calls.filter(([url]) => url === '/compras/pedidos/calcular');
const chamadasOpcoes = () => api.get.mock.calls.filter(([url]) => url === '/compras/pedidos-aux/opcoes');
// O debounce do `/calcular` e de 300 ms (RN-39.07); com timers REAIS, esperar 350 ms e o que faz
// a conta chegar ao DOM. Os cenarios de TEMPO ((39d)) usam timers falsos e nao passam por aqui.
const esperarCalculo = async () => {
  await act(async () => { await new Promise((r) => setTimeout(r, 350)); });
};
const textoDe = (id) => (porTestId(id)?.textContent || '').replace(/ /g, ' ');
const botaoPorTexto = (t) => [...container.querySelectorAll('button')]
  .find((b) => b.textContent.trim().includes(t));
const linkPorTexto = (t) => [...container.querySelectorAll('a')]
  .find((a) => a.textContent.trim().includes(t));

// Preenche o cabeçalho e UM item (material 907, 4 x 25) — o estado do cenário (c).
async function preencherPedidoValido() {
  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('pedido-data'), '2026-09-16');
  digitar(porTestId('pedido-previsao'), '2026-09-30');
  await esperarEfeitos();
  digitar(porTestId('busca-material'), 'CHAPA');
  await clicar(porTestId('botao-buscar-material'));
  await clicar(porTestId('adicionar-material-907'));
  digitar(porTestId('qtd-item-907'), '4');
  digitar(porTestId('valor-item-907'), '25');
  await esperarEfeitos();
}

// ── (a) a rota /compras/pedidos/novo EXISTE ───────────────────────────────────────────────────
test('(a) /compras/pedidos/novo renderiza o formulario, e nao a lista de pedidos', async () => {
  await renderizarEm('/compras/pedidos/novo');

  expect(texto()).toContain('Novo pedido de compra');
  // A metade que prova que não é a lista se disfarçando de tela nova: `Compras.js` renderiza
  // SEMPRE o subtítulo do módulo, e a aba Pedidos com fixture vazia renderiza "Nenhum pedido
  // encontrado". Sem a `<Route>`, o `path="*"` sobra e as duas frases aparecem.
  expect(texto()).not.toContain('Nenhum pedido encontrado');
  expect(texto()).not.toContain('Gestão de fornecedores, pedidos e cotações');
  // O aviso do número (decisão 5: o número é gerado) e a AUSÊNCIA de campo de número.
  expect(texto()).toContain(LITERAL_AVISO_NUMERO);
  expect(porTestId('pedido-numero')).toBeNull();
  // Metade positiva do `<select>` de fornecedor: ele veio da rota mockada, com as duas razões
  // sociais. Um `<select>` vazio deixaria o cenário (c) submeter `fornecedor_id: NaN`.
  const opcoes = [...porTestId('pedido-fornecedor').querySelectorAll('option')].map((o) => o.textContent);
  expect(opcoes).toContain('Aços Vale Ltda');
  expect(opcoes).toContain('Parafusos Sul');
  // A tabela de itens nasce vazia, com a literal do contrato.
  expect(texto()).toContain('Nenhum item adicionado');
});

// ── (b) a busca de material bate na porta do PRÓPRIO módulo Compras ───────────────────────────
test('(b) a busca de material chama GET /compras/materiais com o termo digitado', async () => {
  await renderizarEm('/compras/pedidos/novo');
  // A montagem NÃO consulta materiais: a busca é ato do usuário (a porta tem LIMIT 50 e a lista
  // inteira de materiais não cabe num `<select>`).
  expect(chamadasMateriais()).toHaveLength(0);

  digitar(porTestId('busca-material'), 'CHAPA');
  await clicar(porTestId('botao-buscar-material'));

  expect(chamadasMateriais()).toHaveLength(1);
  expect(chamadasMateriais()[0][1].params.search).toBe('CHAPA');
  // Metade positiva: o resultado virou opção clicável, com código E descrição (a porta devolve
  // `descricao` de `COALESCE(nome, descricao)` justamente para a opção não sair em branco).
  expect(texto()).toContain('ALM-0907');
  expect(texto()).toContain('Chapa Aço 3mm');
  expect(porTestId('adicionar-material-907')).not.toBeNull();
});

// ── (c) o payload exato, e os TIPOS ───────────────────────────────────────────────────────────
test('(c) submeter manda UM POST com o payload exato, sem numero e sem valor_total', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await preencherPedidoValido();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  const payload = chamadasPost()[0][1];
  // Etapa 39: o cabecalho ganhou as 9 condicoes (strings, vazias quando nao escolhidas) e os 3
  // encargos (numeros); o item ganhou IPI/NCM/peso/observacao. O cenario (39e) afirma o payload
  // COM o documento preenchido; este continua afirmando o pedido MINIMO — e que nada mais viaja.
  expect(payload).toEqual({
    fornecedor_id: 312,
    os_id: null, // Etapa 171 (I6): sempre presente; null = estoque
    os_texto: null, // Etapa 192 (RN-192.07): tambem sempre presente; null = sem OS digitada
    data_pedido: '2026-09-16',
    previsao_entrega: '2026-09-30',
    status: 'pendente',
    observacoes: '',
    condicao_pagamento: '',
    frete_modalidade: '',
    transportadora: '',
    transportadora_telefone: '',
    via_transporte: '',
    tabela_preco: '',
    contato: '',
    local_entrega: '',
    local_cobranca: '',
    total_icms_st: 0,
    valor_frete: 0,
    total_desconto: 0,
    itens: [{
      material_id: 907, quantidade: 4, valor_unitario: 25,
      ipi_percentual: 0, ncm: '', peso_unitario: '', observacao: '', os_texto: null, unidade_compra: 'kg', peso_total: 4, // Etapa 193 (RN-193.07): sempre presente; null = item sem OS
    }],
  });
  expect('numero' in payload).toBe(false);
  expect('valor_total' in payload).toBe(false);
  // Os tipos, que é o que o servidor recusa (`z.number()` sem coerção).
  expect(typeof payload.fornecedor_id).toBe('number');
  expect(typeof payload.itens[0].material_id).toBe('number');
  expect(typeof payload.itens[0].quantidade).toBe('number');
  expect(typeof payload.itens[0].valor_unitario).toBe('number');
  // Metade positiva do fim do fluxo: sucesso avisa e sai da tela.
  expect(toast.success).toHaveBeenCalledTimes(1);
});

// ── (d) a guarda do item, com a metade positiva ───────────────────────────────────────────────
test('(d) submeter sem item nao chama a API e mostra a literal do servidor', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  await submeter();

  expect(api.post.mock.calls).toHaveLength(0);
  expect(alertas()).toContain(LITERAL_SEM_ITEM);

  // Metade positiva NO MESMO cenário: com um item, o mesmo submit passa. Sem ela, um formulário
  // que recusasse TUDO ficaria verde aqui.
  digitar(porTestId('busca-material'), 'CHAPA');
  await clicar(porTestId('botao-buscar-material'));
  await clicar(porTestId('adicionar-material-907'));
  digitar(porTestId('qtd-item-907'), '4');
  digitar(porTestId('valor-item-907'), '25');
  await esperarEfeitos();
  await submeter();
  expect(chamadasPost()).toHaveLength(1);
});

// ── (e) modo edição ───────────────────────────────────────────────────────────────────────────
test('(e) /compras/pedidos/editar/418 carrega o GET /:id, mostra os itens e submete por PUT', async () => {
  await renderizarEm('/compras/pedidos/editar/418');

  expect(chamadasDetalhe(418)).toHaveLength(1);
  expect(texto()).toContain('Editar pedido de compra');
  expect(texto()).toContain('PC-2026-418');
  // Os itens que VIERAM do servidor, não uma tabela vazia.
  expect(texto()).not.toContain('Nenhum item adicionado');
  expect(porTestId('qtd-item-907').value).toBe('9');
  expect(porTestId('valor-item-907').value).toBe('35');
  expect(porTestId('pedido-fornecedor').value).toBe('312');
  expect(porTestId('pedido-status').value).toBe('aprovado');

  await submeter();

  expect(chamadasPut(418)).toHaveLength(1);
  expect(api.post.mock.calls).toHaveLength(0);
  // O 418 desta fixture e ANTERIOR ao documento (sem condicoes, sem `totais`): a edicao de um
  // pedido legado manda as condicoes vazias e o item com IPI 0 — o servidor completa NCM/peso.
  expect(chamadasPut(418)[0][1]).toEqual({
    fornecedor_id: 312,
    os_id: null, // Etapa 171 (I6): sempre presente; null = estoque
    os_texto: null, // Etapa 192 (RN-192.07): tambem sempre presente; null = sem OS digitada
    data_pedido: '2026-09-10',
    previsao_entrega: '2026-09-25',
    status: 'aprovado',
    observacoes: 'Entregar no portão 2',
    condicao_pagamento: '',
    frete_modalidade: '',
    transportadora: '',
    transportadora_telefone: '',
    via_transporte: '',
    tabela_preco: '',
    contato: '',
    local_entrega: '',
    local_cobranca: '',
    total_icms_st: 0,
    valor_frete: 0,
    total_desconto: 0,
    itens: [{
      material_id: 907, quantidade: 9, valor_unitario: 35,
      ipi_percentual: 0, ncm: '', peso_unitario: '', observacao: '', os_texto: null, unidade_compra: null, peso_total: '', // Etapa 193 (RN-193.07): sempre presente; null = item sem OS
    }],
  });
});

// ── (f) o total calculado ─────────────────────────────────────────────────────────────────────
//
// Etapa 39: o total deixou de ser uma conta local — e o que `/calcular` devolve (aqui, a
// simulacao `calcularComoServidor` do mock), 300 ms depois da ultima tecla. O cenario (39d) e quem
// prova que o navegador NAO soma; este prova que o total ACOMPANHA o que se digita.
test('(f) o total calculado aparece e acompanha a quantidade', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await preencherPedidoValido();
  await esperarCalculo();

  expect(textoDe('total-geral')).toContain('R$ 100,00');
  expect(textoDe('subtotal-item-907')).toContain('R$ 100,00');

  // Metade positiva: mudar a quantidade muda o total (um total hard-coded passaria na primeira).
  digitar(porTestId('qtd-item-907'), '5');
  await esperarCalculo();
  expect(textoDe('total-geral')).toContain('R$ 125,00');
  expect(textoDe('total-geral')).not.toContain('R$ 100,00');
});

// ── (g) o 400 do servidor chega ao DOM e o formulário fica de pé ───────────────────────────────
test('(g) o 400 do POST aparece em role=alert e os campos continuam preenchidos', async () => {
  api.post.mockImplementation(() => Promise.reject({
    response: { status: 400, data: { error: LITERAL_400_ZOD } },
  }));
  await renderizarEm('/compras/pedidos/novo');
  await preencherPedidoValido();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  expect(alertas()).toContain(LITERAL_400_ZOD);
  // O formulário FICA DE PÉ: continua sendo o formulário, e com o que foi digitado.
  expect(texto()).toContain('Novo pedido de compra');
  expect(porTestId('pedido-fornecedor').value).toBe('312');
  expect(porTestId('qtd-item-907').value).toBe('4');
  expect(porTestId('valor-item-907').value).toBe('25');
});

// ── (g2) o 400 do PUT da Task 3 (pedido já recebido) chega ao DOM ─────────────────────────────
test('(g2) a recusa do PUT por recebimento aparece em role=alert, e o PUT bom passa', async () => {
  api.put.mockImplementation(() => Promise.reject({
    response: { status: 400, data: { error: LITERAL_400_PUT } },
  }));
  await renderizarEm('/compras/pedidos/editar/418');
  await submeter();

  expect(chamadasPut(418)).toHaveLength(1);
  expect(alertas()).toContain(LITERAL_400_PUT);
  expect(texto()).toContain('Editar pedido de compra');

  // Metade positiva no MESMO cenário: com o servidor aceitando, o mesmo gesto grava e avisa —
  // senão "mostra a recusa" passaria numa tela que nunca consegue salvar.
  api.put.mockImplementation(() => Promise.resolve({ data: { id: 418, numero: 'PC-2026-418' } }));
  await submeter();
  expect(chamadasPut(418)).toHaveLength(2);
  expect(toast.success).toHaveBeenCalledTimes(1);
});

// -- (h2) Etapa 317 (RN-317.01, B124): a lixeira da aba Pedidos SAIU — o pedido se cancela, com motivo --
// Ate a 316 este cenario afirmava a literal do 409 do DELETE na lixeira. O DELETE continua no servidor (com o mesmo 409,
// `comprasPedidoEditarExcluir.api.test.js`), mas a tela nao o oferece mais: o bloco "Etapa 317" mede o botao que a substitui.
test('(h2) a aba Pedidos nao tem lixeira: o pedido tem o botao Cancelar e nenhum clique chama o DELETE', async () => {
  pedidosDoBanco = [PEDIDO_418_LISTA];
  await renderizarEm('/compras/pedidos');
  expect(texto()).toContain('PC-2026-418');
  expect(container.querySelector('button[title="Excluir"]')).toBeNull();
  expect(porTestId('btn-cancelar-pedido-418')).not.toBeNull();
  expect(api.delete).not.toHaveBeenCalled();
});

// ── (i) os dois `<Link>` mortos de `Compras.js` agora chegam na tela ──────────────────────────
test('(i) clicar em "Novo Pedido" e no "Editar" da linha chega ao formulario', async () => {
  pedidosDoBanco = [PEDIDO_418_LISTA];
  await renderizarEm('/compras/pedidos');

  await clicar(linkPorTexto('Novo Pedido'));
  expect(texto()).toContain('Novo pedido de compra');
  expect(texto()).not.toContain('Gestão de fornecedores, pedidos e cotações');

  // Segundo link, render novo: o lápis da linha 418.
  await act(async () => { root.unmount(); });
  container.remove();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await renderizarEm('/compras/pedidos');
  await clicar(container.querySelector('a[title="Editar"]'));
  expect(texto()).toContain('Editar pedido de compra');
  expect(chamadasDetalhe(418)).toHaveLength(1);
});

// ── (j) o aviso de preço 0 (decisão: preço é opcional, e tem custo) ───────────────────────────
test('(j) item com valor_unitario 0 mostra o aviso do custo medio, e com preco o aviso sai', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('busca-material'), 'CHAPA');
  await clicar(porTestId('botao-buscar-material'));
  await clicar(porTestId('adicionar-material-907'));
  digitar(porTestId('qtd-item-907'), '4');
  digitar(porTestId('valor-item-907'), '0');
  await esperarEfeitos();

  expect(texto()).toContain(LITERAL_AVISO_PRECO);

  // Metade positiva: com preço, o aviso sai (um aviso permanente não avisa nada).
  digitar(porTestId('valor-item-907'), '25');
  await esperarEfeitos();
  expect(texto()).not.toContain(LITERAL_AVISO_PRECO);

  // E o aviso NÃO barra o submit: `valor_unitario: 0` é aceito pelo servidor (201) de propósito.
  // O submit vem POR ÚLTIMO porque o sucesso sai da tela — e um `digitar` depois dele mediria um
  // input que não existe mais.
  digitar(porTestId('valor-item-907'), '0');
  await esperarEfeitos();
  await submeter();
  expect(chamadasPost()).toHaveLength(1);
  expect(chamadasPost()[0][1].itens[0].valor_unitario).toBe(0);
  expect(typeof chamadasPost()[0][1].itens[0].valor_unitario).toBe('number');
});

// ── (k) a importação por planilha ─────────────────────────────────────────────────────────────
test('(k) importar planilha manda as linhas lidas no navegador e mostra pedidos e ignorados', async () => {
  api.post.mockImplementation((url) => {
    if (url !== '/compras/pedidos/importar') return Promise.reject(new Error(`POST inesperado: ${url}`));
    return Promise.resolve({
      data: {
        pedidos: [
          { id: 640, numero: 'PC-2026-640', itens: 2 },
          { id: 641, numero: 'PC-2026-641', itens: 1 },
        ],
        itens: 3,
        ignorados: [{ linha: 4, motivo: 'material não encontrado pelo código ALM-9999' }],
      },
    });
  });
  await renderizarEm('/compras/pedidos/novo');

  // A planilha é lida NO NAVEGADOR (precedente medido: `ItensFornecedor.js`, `XLSX.read`) e o que
  // sai para a porta é JSON. O workbook abaixo é de verdade — um mock de `xlsx` provaria o POST e
  // não a leitura.
  const linhas = [
    ['pedido', 'codigo', 'quantidade', 'valor_unitario'],
    ['OC-77', 'ALM-0907', 4, 25],
    ['OC-77', 'ALM-0901', 2, 10],
    ['OC-78', 'ALM-0907', 1, 25],
    ['OC-78', 'ALM-9999', 3, 5],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), 'Pedidos');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const arquivo = new File([bytes], 'pedidos.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const input = porTestId('importar-planilha');
  Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  // O `FileReader` do jsdom é assíncrono: uma volta de microtasks não basta.
  for (let i = 0; i < 6; i += 1) await esperarEfeitos();

  expect(chamadasImportar()).toHaveLength(1);
  expect(chamadasImportar()[0][1]).toEqual({
    linhas: [
      { pedido: 'OC-77', codigo: 'ALM-0907', quantidade: 4, valor_unitario: 25 },
      { pedido: 'OC-77', codigo: 'ALM-0901', quantidade: 2, valor_unitario: 10 },
      { pedido: 'OC-78', codigo: 'ALM-0907', quantidade: 1, valor_unitario: 25 },
      { pedido: 'OC-78', codigo: 'ALM-9999', quantidade: 3, valor_unitario: 5 },
    ],
  });
  // O cabeçalho virou CHAVE e não linha de dados — se ele viajasse, o servidor devolveria uma
  // recusa a mais em `ignorados` e ninguém entenderia por quê.
  expect(chamadasImportar()[0][1].linhas).toHaveLength(4);

  const resultado = porTestId('resultado-importacao').textContent;
  expect(resultado).toContain('2 pedidos criados, 3 itens');
  expect(resultado).toContain('PC-2026-640');
  expect(resultado).toContain('PC-2026-641');
  expect(resultado).toContain('Linhas ignoradas');
  expect(resultado).toContain('Linha 4: material não encontrado pelo código ALM-9999');
});

// ── (k2) a metade negativa da importação: o 400 da porta ──────────────────────────────────────
test('(k2) o 400 da importacao aparece no DOM e nao inventa uma segunda frase', async () => {
  const LITERAL_400_IMPORT = 'Envie "linhas" ou "rows" com array de objetos (qualquer formato de planilha)';
  api.post.mockImplementation(() => Promise.reject({
    response: { status: 400, data: { error: LITERAL_400_IMPORT } },
  }));
  await renderizarEm('/compras/pedidos/novo');

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['pedido', 'codigo'], ['OC-77', 'ALM-0907']]), 'P');
  const arquivo = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'p.xlsx');
  const input = porTestId('importar-planilha');
  Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  for (let i = 0; i < 6; i += 1) await esperarEfeitos();

  expect(chamadasImportar()).toHaveLength(1);
  expect(alertas()).toContain(LITERAL_400_IMPORT);
  expect(porTestId('resultado-importacao')).toBeNull();
});

// ── (l) o pré-preenchimento por query, que a Task 6 vai consumir ──────────────────────────────
test('(l) /novo?solicitacao&material&quantidade pre-carrega o item e manda solicitacao_id', async () => {
  await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&material_nome=Chapa%20A%C3%A7o%203mm');

  // O item já nasce na tabela — e SEM consultar `/compras/materiais` (não existe porta que
  // resolva um material por id no módulo Compras; a Reposição manda o nome junto).
  expect(texto()).not.toContain('Nenhum item adicionado');
  expect(porTestId('qtd-item-907').value).toBe('6');
  expect(texto()).toContain('Chapa Aço 3mm');
  expect(chamadasMateriais()).toHaveLength(0);

  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('pedido-data'), '2026-09-16');
  digitar(porTestId('valor-item-907'), '25');
  digitar(porTestId('peso-total-item-907'), '3'); // Etapa 330 (RN-330.07): a Reposicao manda UN -> pç, que exige o peso
  await esperarEfeitos();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  expect(chamadasPost()[0][1].solicitacao_id).toBe(77);
  expect(typeof chamadasPost()[0][1].solicitacao_id).toBe('number');
  expect(chamadasPost()[0][1].itens).toEqual([{
    material_id: 907, quantidade: 6, valor_unitario: 25,
    ipi_percentual: 0, ncm: '', peso_unitario: '', observacao: '', os_texto: null, unidade_compra: 'pc', peso_total: 3, // Etapa 193 (RN-193.07): sempre presente; null = item sem OS
  }]);
});

// ── (m) o 403 do gate condicional do vínculo (fix 1 da Task 2) vira frase ─────────────────────
test('(m) o 403 de gerenciar_reposicao vira a frase de permissao no DOM', async () => {
  api.post.mockImplementation(() => Promise.reject({
    response: {
      status: 403,
      data: { error: 'Sem permissão para esta operação', acao: 'gerenciar_reposicao', perfil: 'PRODUCAO' },
    },
  }));
  await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('valor-item-907'), '25');
  digitar(porTestId('peso-total-item-907'), '3'); // Etapa 330 (RN-330.07): a Reposicao manda UN -> pç, que exige o peso
  await esperarEfeitos();
  await submeter();

  // `formatarErroPermissao` já existe e rotula `acao`/`perfil` — a tela nova usa o mesmo utilitário
  // em vez de mostrar 'Sem permissão para esta operação' cru.
  expect(alertas()).toContain('Sem permissão para gerenciar reposição e compras — seu perfil é Produção.');
});

// ── (n) o textarea de observações viaja, e o campo de número não existe ───────────────────────
test('(n) observacoes preenchido viaja no payload e continua sem chave numero', async () => {
  await renderizarEm('/compras/pedidos/novo');
  await preencherPedidoValido();
  digitarTextarea(porTestId('pedido-observacoes'), 'Urgente — parada de linha');
  // Seguranca 1 (RN-384.01): no pedido novo quem cria nao ve Aprovado — o status escolhido aqui e outro, que tambem viaja.
  await selecionar(porTestId('pedido-status'), 'em_analise');
  // O botão é afirmado ANTES do submit: o sucesso navega para a lista e a tela deixa de existir.
  expect(botaoPorTexto('Salvar pedido')).not.toBeNull();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  expect(chamadasPost()[0][1].observacoes).toBe('Urgente — parada de linha');
  expect(chamadasPost()[0][1].status).toBe('em_analise');
  expect('numero' in chamadasPost()[0][1]).toBe(false);
});

// ── (o) Etapa 38, Task 6 — o vínculo NÃO-FATAL do servidor tem de chegar a quem clicou ────────
//
// Decisão 10 do design (corrigida pelo fix 1 da Task 2): o `POST` com `solicitacao_id` cria o
// pedido e SÓ DEPOIS chama `vincularPedidoCompra`, em `try/catch` — falhar ali responde **201**
// com `vinculo_solicitacao: 'falhou'`. Sem este cenário, o único consumidor do campo era uma
// linha de código que ninguém exercitava: o pedido nasceria, a solicitação continuaria PENDENTE
// e quem clicou em "Gerar pedido" na Reposição iria embora achando que o ciclo fechou.
test('(o) vinculo_solicitacao "falhou" avisa quem criou o pedido', async () => {
  api.post.mockImplementation(() => Promise.resolve({
    data: { id: 640, numero: 'PC-2026-640', vinculo_solicitacao: 'falhou' },
  }));
  await renderizarEm('/compras/pedidos/novo?solicitacao=641&material=907&quantidade=16');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('valor-item-907'), '25');
  digitar(porTestId('peso-total-item-907'), '3'); // Etapa 330 (RN-330.07): a Reposicao manda UN -> pç, que exige o peso
  await esperarEfeitos();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  expect(chamadasPost()[0][1].solicitacao_id).toBe(641);
  expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-640 criado');
  expect(toast.warn).toHaveBeenCalledWith('O pedido foi criado, mas a solicitação não pôde ser vinculada.');
});

// ── (k3) ONDA DE CORREÇÃO, F6 — a importação 100% recusada era anunciada em VERDE ─────────────
//
// A porta responde **201 com sucesso parcial** por contrato, inclusive com `pedidos: []`. A tela
// mostrava `toast.success('0 pedido(s) importado(s)')`. E o caso é o mais provável de todos: uma
// planilha com a coluna `Material`/`Item`/`Cód.` recusa TODAS as linhas — inclusive o export da
// própria aba Pedidos, que até este fix-round não tinha coluna de código (cenário (p) abaixo).
test('(k3) 201 com pedidos: [] mostra toast de ERRO e o motivo no DOM, nao sucesso verde', async () => {
  const MOTIVO = 'linha sem código de material';
  api.post.mockImplementation((url) => {
    if (url !== '/compras/pedidos/importar') return Promise.reject(new Error(`POST inesperado: ${url}`));
    return Promise.resolve({
      data: { pedidos: [], itens: 0, ignorados: [{ linha: 1, motivo: MOTIVO }, { linha: 2, motivo: MOTIVO }] },
    });
  });
  await renderizarEm('/compras/pedidos/novo');
  await importarPlanilha([['material', 'quantidade'], ['Chapa', 2]]);

  expect(chamadasImportar()).toHaveLength(1);
  // ⚠️ AS ASSERÇÕES QUE MEDEM O DANO: o toast é de ERRO e o de sucesso NÃO foi chamado.
  expect(toast.error).toHaveBeenCalledWith(LITERAL_NADA_IMPORTADO);
  expect(toast.success).not.toHaveBeenCalled();
  // E o motivo chega ao DOM, que é o que diz ao operador o que arrumar na planilha.
  const resultado = porTestId('resultado-importacao').textContent;
  expect(resultado).toContain(LITERAL_NADA_IMPORTADO);
  expect(resultado).toContain(`Linha 1: ${MOTIVO}`);
  expect(resultado).not.toContain('Importação concluída');

  // METADE POSITIVA no mesmo cenário: com UM pedido criado, o mesmo gesto volta a ser sucesso
  // (senão "sempre erro" passaria nas asserções acima).
  api.post.mockImplementation(() => Promise.resolve({
    data: { pedidos: [{ id: 700, numero: 'PC-2026-700', itens: 1 }], itens: 1, ignorados: [] },
  }));
  await importarPlanilha([['codigo', 'quantidade'], ['ALM-0907', 2]]);
  expect(toast.success).toHaveBeenCalledWith('1 pedido(s) importado(s)');
  expect(porTestId('resultado-importacao').textContent).toContain('Importação concluída');
});

// ── (k4) o teto da lista de recusas: 5.000 `<li>` travavam a aba ──────────────────────────────
test('(k4) 25 ignorados renderizam 20 <li> e a linha "e mais 5"', async () => {
  const ignorados = Array.from({ length: 25 }, (_, i) => ({
    linha: i + 1, motivo: 'linha sem código de material',
  }));
  api.post.mockImplementation(() => Promise.resolve({
    data: {
      pedidos: [{ id: 701, numero: 'PC-2026-701', itens: 1 }],
      itens: 1,
      ignorados,
      avisos: [{ linha: 3, campo: 'previsao_entrega', motivo: 'previsão de entrega não reconhecida (use AAAA-MM-DD ou DD/MM/AAAA)' }],
    },
  }));
  await renderizarEm('/compras/pedidos/novo');
  await importarPlanilha([['codigo', 'quantidade'], ['ALM-0907', 2]]);

  // ⚠️ A CONTAGEM É NA LISTA DE IGNORADOS (`data-testid` próprio): um `querySelectorAll('li')` no
  // container inteiro pegaria também o `<li>` do pedido criado e mediria 21 sem que nada estivesse
  // errado.
  const itensLista = porTestId('ignorados-lista').querySelectorAll('li');
  expect(itensLista).toHaveLength(20);
  expect(porTestId('ignorados-restantes').textContent).toContain('e mais 5');
  // A primeira e a vigésima estão lá, a vigésima primeira não — o corte é no fim, não no meio.
  expect(itensLista[0].textContent).toContain('Linha 1:');
  expect(itensLista[19].textContent).toContain('Linha 20:');
  expect(porTestId('resultado-importacao').textContent).not.toContain('Linha 21:');

  // E os `avisos` do F3 são OUTRA lista, com o nome do campo: a linha do aviso ENTROU no pedido.
  const avisos = porTestId('avisos-lista').querySelectorAll('li');
  expect(avisos).toHaveLength(1);
  expect(avisos[0].textContent).toContain('Linha 3 (previsao_entrega)');
  expect(avisos[0].textContent).toContain('previsão de entrega não reconhecida');
});

// ── (p) F6 — o Excel exportado da aba Pedidos tem de ser REIMPORTÁVEL ─────────────────────────
//
// O export era uma linha por PEDIDO e **sem coluna de código**: reimportar o próprio arquivo do CRM
// recusava todas as linhas com `linha sem código de material` (e, antes do F6, num toast verde).
test('(p) exportar a aba Pedidos gera UMA LINHA POR ITEM, com Codigo, Quantidade e Valor Unitario', async () => {
  pedidosDoBanco = [PEDIDO_418_LISTA];
  await renderizarEm('/compras/pedidos');

  await clicar(botaoPorTexto('Exportar Excel'));

  expect(exportToExcel).toHaveBeenCalledTimes(1);
  const [linhas, arquivo] = exportToExcel.mock.calls[0];
  expect(arquivo).toBe('pedidos_compra');
  // Uma linha por ITEM do pedido — os itens vieram do `GET /compras/pedidos/418`.
  expect(chamadasDetalhe(418)).toHaveLength(1);
  expect(linhas).toHaveLength(1);
  // ⚠️ AS ASSERÇÕES QUE MEDEM O DANO: as colunas que a importação LÊ.
  expect(linhas[0]['Código']).toBe('ALM-0907');
  expect(linhas[0]['Número']).toBe('PC-2026-418');
  expect(linhas[0]['Fornecedor']).toBe('Aços Vale Ltda');
  // Número, e não texto formatado: `R$ 35,00` viraria 0 na reimportação, em silêncio, e o pedido
  // reimportado nasceria sem preço (desfazendo o custo médio do recebimento na Etapa 37).
  expect(linhas[0]['Quantidade']).toBe(9);
  expect(linhas[0]['Valor Unitário']).toBe(35);
  expect(typeof linhas[0]['Valor Unitário']).toBe('number');
  // E as colunas de leitura humana continuam lá.
  expect(linhas[0]['Status']).toBe('aprovado');
  expect(String(linhas[0]['Valor Total'])).toContain('315');
});

test('(o2) vinculo_solicitacao "ok" NAO avisa nada (metade positiva do (o))', async () => {
  api.post.mockImplementation(() => Promise.resolve({
    data: { id: 640, numero: 'PC-2026-640', vinculo_solicitacao: 'ok' },
  }));
  await renderizarEm('/compras/pedidos/novo?solicitacao=641&material=907&quantidade=16');
  await selecionar(porTestId('pedido-fornecedor'), '312');
  digitar(porTestId('valor-item-907'), '25');
  digitar(porTestId('peso-total-item-907'), '3'); // Etapa 330 (RN-330.07): a Reposicao manda UN -> pç, que exige o peso
  await esperarEfeitos();
  await submeter();

  expect(chamadasPost()).toHaveLength(1);
  expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-640 criado');
  expect(toast.warn).not.toHaveBeenCalled();
});

// ── (q) RN-D03 o formulario nasce com a data LOCAL, nao com a de amanha ───────────────────────
//
// Etapa 39, Task 2 (defeito ESCAPADO da Etapa 38). 23:30 em -03 e 02:30 do DIA SEGUINTE em UTC:
// `new Date().toISOString().slice(0,10)` (a implementacao antiga de `hojeISO`) devolve 2026-09-17
// e o comprador que abre o formulario depois das 21h ja nasce com a data errada — e grava com ela.
//
// ⚠️ POR QUE NAO `jest.useFakeTimers().setSystemTime(...)` (o que o design §7.4 mandava): o Jest
// desta base e 27.5.1, onde os timers modernos fakeiam TAMBEM o `setTimeout` — e `esperarEfeitos()`
// espera um `setTimeout(0)`, que nunca resolveria (o `doNotFake` so existe do Jest 28 em diante);
// o cenario morreria por timeout dos 5s em vez de medir a data. Trocar `global.Date` por uma
// subclasse fixa o relogio sem tocar nos timers, e o construtor continua sendo o LOCAL que a
// RN-D03 exige. Restaurado no `finally` para nao vazar para os outros cenarios.
test('(q) o formulario nasce com a data LOCAL, nao com a de amanha', async () => {
  const DateReal = global.Date;
  const INSTANTE = new DateReal(2026, 8, 16, 23, 30); // construtor LOCAL, de proposito
  // CONTROLE POSITIVO: prova que o fuso esta aplicado E que a implementacao antiga erraria.
  expect(INSTANTE.toISOString().slice(0, 10)).toBe('2026-09-17');
  class DataFixa extends DateReal {
    constructor(...args) { super(...(args.length ? args : [INSTANTE.getTime()])); }
    static now() { return INSTANTE.getTime(); }
  }
  global.Date = DataFixa;
  try {
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('pedido-data').value).toBe('2026-09-16');
  } finally {
    global.Date = DateReal;
  }
});

// ── (r) F4 pedido JA RECEBIDO: a faixa, os campos travados e o PATCH de status ────────────────
//
// Etapa 39, onda de correcao F4 (achado I1 da revisao de regra de negocio). ATE AQUI a tela nao
// sabia que o pedido tinha recebimento: o comprador preenchia o formulario inteiro, clicava em
// "Salvar pedido" e so entao levava o 400 do cenario (g2) — e era justamente o pedido preso no
// beco da RN-D12 (recebido com atraso, "Atrasado" para sempre) cujo conserto a tela nao deixava
// completar. Agora o `GET /:id` devolve `teve_recebimento` e o mesmo botao vira `PATCH .../status`.
test('(r) com teve_recebimento 1 a tela mostra a faixa, trava os campos e salva por PATCH de status', async () => {
  detalhe418 = PEDIDO_418_RECEBIDO;
  await renderizarEm('/compras/pedidos/editar/418');

  // A FAIXA, literal exata e em `role="alert"` (o comprador precisa saber POR QUE travou).
  expect(alertas()).toContain(LITERAL_SO_STATUS);

  // OS CAMPOS TRAVADOS — fornecedor, as duas datas e os itens.
  expect(porTestId('pedido-fornecedor').disabled).toBe(true);
  expect(porTestId('pedido-data').disabled).toBe(true);
  expect(porTestId('pedido-previsao').disabled).toBe(true);
  expect(porTestId('pedido-observacoes').disabled).toBe(true);
  expect(porTestId('qtd-item-907').disabled).toBe(true);
  expect(porTestId('valor-item-907').disabled).toBe(true);
  expect(porTestId('remover-item-907').disabled).toBe(true);
  expect(porTestId('busca-material').disabled).toBe(true);
  // ⚠️ E O STATUS **NAO** trava: e o unico campo que a porta nova escreve, e travar tudo deixaria
  // o pedido preso no beco com uma faixa explicando que ele esta preso.
  expect(porTestId('pedido-status').disabled).toBe(false);

  await selecionar(porTestId('pedido-status'), 'recebido');
  await submeter();

  // URL e corpo EXATOS: um `PUT` com corpo de pedido inteiro nesta porta seria a mentira que o
  // `strip` do Zod conserta do lado do servidor.
  expect(chamadasPatchStatus(418)).toHaveLength(1);
  expect(chamadasPatchStatus(418)[0][1]).toEqual({ status: 'recebido' });
  // A METADE QUE MEDE O DANO: o `PUT` NAO pode ser chamado. Ele faz DELETE+INSERT das linhas no
  // servidor e zeraria `quantidade_recebida` — o operador receberia o mesmo material duas vezes.
  expect(chamadasPut(418)).toHaveLength(0);
  expect(toast.success).toHaveBeenCalledWith(LITERAL_STATUS_ATUALIZADO);
});

// ── (r2) F4 a metade negativa: com teve_recebimento 0 nada muda ───────────────────────────────
//
// Sem este cenario, um `soStatus` que nascesse `true` (ou um `Boolean(p.teve_recebimento)` sobre
// um contrato que devolvesse a string '0') travaria o formulario de TODO pedido e o (r) continuaria
// verde — o defeito mais caro possivel, porque a tela pararia de salvar pedido nenhum.
test('(r2) com teve_recebimento 0 nao ha faixa, os campos ficam livres e o salvar continua sendo PUT', async () => {
  await renderizarEm('/compras/pedidos/editar/418');

  expect(texto()).not.toContain(LITERAL_SO_STATUS);
  expect(porTestId('pedido-fornecedor').disabled).toBe(false);
  expect(porTestId('pedido-previsao').disabled).toBe(false);
  expect(porTestId('qtd-item-907').disabled).toBe(false);

  await submeter();

  expect(chamadasPut(418)).toHaveLength(1);
  expect(api.patch.mock.calls).toHaveLength(0);
  expect(toast.success).toHaveBeenCalledWith('Pedido de compra atualizado');
});

// ── (r3) F4 o erro do PATCH chega ao DOM, como o do PUT ──────────────────────────────────────
test('(r3) a recusa do PATCH aparece em role=alert e o formulario fica de pe', async () => {
  detalhe418 = PEDIDO_418_RECEBIDO;
  const LITERAL_400_STATUS = 'situação do pedido inválida (use Pendente, Aprovado, Rejeitado, Em Análise, Enviado, Recebido ou Cancelado)';
  api.patch.mockImplementation(() => Promise.reject({
    response: { status: 400, data: { error: LITERAL_400_STATUS } },
  }));
  await renderizarEm('/compras/pedidos/editar/418');
  await submeter();

  expect(chamadasPatchStatus(418)).toHaveLength(1);
  expect(alertas()).toContain(LITERAL_400_STATUS);
  expect(texto()).toContain('Editar pedido de compra');
  expect(toast.success).not.toHaveBeenCalled();
});

/**
 * ═══ Etapa 39 — RN-39.07: o formulario ganha o DOCUMENTO da Etapa 32 ═══════════════════════════
 *
 * No merge de 2026-10-07 o pedido da branch venceu o da Etapa 32 — e com ele sumiram as condicoes
 * comerciais, o IPI por item, NCM/peso/observacao do item e a conta do servidor. Esta describe porta
 * o documento SOBRE o formulario atual: busca de material, importacao por planilha, 7 status, numero
 * gerado e "so status" apos recebimento continuam (cenarios (a)…(r3) acima seguem valendo).
 *
 * Tres regras que estes cenarios medem e que uma leitura do JSX nao mede:
 *  - O payload leva o VALOR da opcao, nunca o rotulo do botao ((39a): o frete grava a string da
 *    SEFAZ, o chip mostra "FOB — nós pagamos").
 *  - O que se digita em "Outro" e o que viaja ((39b)) — e o servidor o devolve como botao no
 *    proximo pedido (RN-39.06), por isso nao existe cadastro de condicao.
 *  - O NAVEGADOR NAO SOMA ((39d)): os seis totais sao os da resposta de `/calcular`, chamado com
 *    debounce de 300 ms. O mock devolve totais IMPOSSIVEIS (R$ 999,99 para 7 × 25) e o DOM tem de
 *    mostra-los — um formulario que somasse localmente passaria em (f) e cairia aqui.
 *
 * A importacao por planilha NAO ganha cenario novo: (k)/(k2)/(k3)/(k4) ja a medem, e o mock deles
 * REJEITA todo POST que nao seja `/importar` — inclusive `/calcular` — entao eles tambem provam que
 * a tela fica de pe sem a conta do servidor.
 *
 * Divergencia declarada: `GET /compras/materiais` devolve so `id, codigo, descricao, unidade`
 * (medido em `pedidoCompraService.buscarMateriais`), entao NCM e peso nascem VAZIOS na criacao
 * (`''` = "o do material", RN-39.01) e so na edicao vem preenchidos, do `GET /:id`.
 */
describe('RN-39', () => {
  const itemDe = (payload, materialId) => payload.itens.find((it) => it.material_id === materialId);

  // ── (39a) as opcoes viram chips; o payload leva o VALOR, nao o rotulo ──────────────────────
  test('(39a) as opcoes carregadas viram chips, a escolha e unica e o payload leva o VALOR', async () => {
    await renderizarEm('/compras/pedidos/novo');

    expect(chamadasOpcoes()).toHaveLength(1);
    expect(texto()).toContain('3. Condições');
    // O rotulo CURTO do frete esta no botao; o valor longo da SEFAZ nao aparece na tela.
    expect(porTestId(`chip-frete_modalidade-${FRETE_FOB}`).textContent).toContain('FOB — nós pagamos');
    expect(texto()).not.toContain(FRETE_FOB);
    // A ajuda que explica por que nao existe cadastro de condicao.
    expect(texto()).toContain('vira botão no próximo pedido');

    await clicar(porTestId('chip-condicao_pagamento-À vista'));
    await clicar(porTestId('chip-condicao_pagamento-Boleto'));
    // Escolha UNICA: o segundo clique tira o primeiro.
    expect(porTestId('chip-condicao_pagamento-Boleto').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('chip-condicao_pagamento-À vista').getAttribute('aria-pressed')).toBe('false');
    await clicar(porTestId(`chip-frete_modalidade-${FRETE_FOB}`));
    await clicar(porTestId('chip-via_transporte-Rodoviário'));
    await clicar(porTestId('chip-transportadora-Transportes Vale'));

    await preencherPedidoValido();
    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    const payload = chamadasPost()[0][1];
    expect(payload.condicao_pagamento).toBe('Boleto');
    expect(payload.frete_modalidade).toBe(FRETE_FOB);
    expect(payload.via_transporte).toBe('Rodoviário');
    expect(payload.transportadora).toBe('Transportes Vale');
  });

  // ── (39b) "Outro" vira o valor digitado ───────────────────────────────────────────────────
  test('(39b) "Outro" abre um campo e o que for digitado e o que viaja no payload', async () => {
    await renderizarEm('/compras/pedidos/novo');

    // Antes do clique o campo nao existe: a tela e de botao, o campo e a excecao.
    expect(porTestId('outro-condicao_pagamento')).toBeNull();
    await clicar(porTestId('chip-condicao_pagamento-outro'));
    digitar(porTestId('outro-condicao_pagamento'), '45 D.D.L.');
    await esperarEfeitos();
    // O proprio botao "Outro" passa a mostrar o valor, pressionado.
    expect(porTestId('chip-condicao_pagamento-outro').textContent).toContain('45 D.D.L.');
    expect(porTestId('chip-condicao_pagamento-outro').getAttribute('aria-pressed')).toBe('true');

    await clicar(porTestId('chip-transportadora-outro'));
    digitar(porTestId('outro-transportadora'), 'Jamef');
    // `tabelas_preco` veio VAZIA do servidor: so o "Outro" existe, e ele tem de bastar.
    await clicar(porTestId('chip-tabela_preco-outro'));
    digitar(porTestId('outro-tabela_preco'), 'Tabela 2026');
    digitar(porTestId('pedido-transportadora-telefone'), '54999998888');
    digitar(porTestId('pedido-contato'), 'Sr. Paulo');
    // Entregar em: o endereco da EMPRESA vem de `opcoes.empresa`; cobrar em: outro endereco.
    await clicar(porTestId('chip-local_entrega-empresa'));
    await clicar(porTestId('chip-local_cobranca-outro'));
    digitar(porTestId('outro-local_cobranca'), 'Av. Fiscal, 9');
    await esperarEfeitos();

    await preencherPedidoValido();
    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    const payload = chamadasPost()[0][1];
    expect(payload.condicao_pagamento).toBe('45 D.D.L.');
    expect(payload.transportadora).toBe('Jamef');
    expect(payload.tabela_preco).toBe('Tabela 2026');
    // A mascara e a mesma dos demais telefones do sistema (`utils/telefone`).
    expect(payload.transportadora_telefone).toBe('(54) 99999-8888');
    expect(payload.contato).toBe('Sr. Paulo');
    expect(payload.local_entrega).toBe(ENDERECO_EMPRESA);
    expect(payload.local_cobranca).toBe('Av. Fiscal, 9');
  });

  // ── (39c) IPI por item: padrao 0, chip, "Outro"; NCM/peso/observacao ──────────────────────
  test('(39c) IPI do item por chip e por "Outro", e NCM/peso/observacao do item viajam', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-907'));
    await clicar(porTestId('adicionar-material-901'));
    digitar(porTestId('qtd-item-907'), '4');
    digitar(porTestId('valor-item-907'), '25');
    digitar(porTestId('qtd-item-901'), '2');
    digitar(porTestId('valor-item-901'), '10');
    await esperarEfeitos();

    // O painel de detalhes do item nasce FECHADO (a linha e compacta: 50 itens cabem na tela).
    expect(porTestId('ncm-item-907')).toBeNull();
    await clicar(porTestId('detalhes-item-907'));
    await clicar(porTestId('chip-ipi-907-10'));
    expect(porTestId('chip-ipi-907-10').getAttribute('aria-pressed')).toBe('true');
    // NCM e peso nascem VAZIOS aqui porque a fixture MATERIAIS_CHAPA nao os traz (com eles, o (192e)) — e sao editaveis.
    expect(porTestId('ncm-item-907').value).toBe('');
    expect(porTestId('peso-item-907').value).toBe('');
    digitar(porTestId('ncm-item-907'), '7208.51.00');
    digitar(porTestId('peso-item-907'), '2.5');
    digitar(porTestId('obs-item-907'), 'Pintura epóxi');
    await esperarEfeitos();

    // O 901: IPI fora da lista, por "Outro".
    await clicar(porTestId('detalhes-item-901'));
    await clicar(porTestId('chip-ipi-901-outro'));
    digitar(porTestId('outro-ipi-901'), '4.5');
    await esperarEfeitos();
    // A linha fechada DIZ o IPI do item, para um entre cinquenta nao passar despercebido.
    expect(porTestId('detalhes-item-901').textContent).toContain('4,5%');

    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    const payload = chamadasPost()[0][1];
    const i907 = itemDe(payload, 907);
    const i901 = itemDe(payload, 901);
    expect(i907.ipi_percentual).toBe(10);
    expect(typeof i907.ipi_percentual).toBe('number');
    expect(i907.ncm).toBe('7208.51.00');
    expect(i907.peso_unitario).toBe(2.5);
    expect(typeof i907.peso_unitario).toBe('number');
    expect(i907.observacao).toBe('Pintura epóxi');
    expect(i901.ipi_percentual).toBe(4.5);
    // `''` em ncm/peso = "o do material" (RN-39.01): a tela NAO manda 0 nem null, que o servidor
    // trataria como valor preenchido.
    expect(i901.ncm).toBe('');
    expect(i901.peso_unitario).toBe('');
    expect(i901.observacao).toBe('');
    // E `item_numero` e do servidor: nunca sai do navegador.
    expect('item_numero' in i907).toBe(false);
  });

  // ── (39c2) o IPI PADRAO do pedido aplica a todos; o item pode divergir depois ──────────────
  test('(39c2) o IPI padrao do pedido vale para todos os itens, e um item pode divergir', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-907'));
    await clicar(porTestId('chip-ipi_padrao-5'));
    // Item adicionado DEPOIS do padrao nasce com ele.
    await clicar(porTestId('adicionar-material-901'));
    digitar(porTestId('qtd-item-907'), '1');
    digitar(porTestId('valor-item-907'), '1');
    digitar(porTestId('qtd-item-901'), '1');
    digitar(porTestId('valor-item-901'), '1');
    await clicar(porTestId('detalhes-item-907'));
    await clicar(porTestId('chip-ipi-907-15'));
    await esperarEfeitos();

    await submeter();
    const payload = chamadasPost()[0][1];
    expect(itemDe(payload, 907).ipi_percentual).toBe(15);
    expect(itemDe(payload, 901).ipi_percentual).toBe(5);
  });

  // ── (39d) /calcular com debounce de 300 ms; o navegador NAO soma ──────────────────────────
  test('(39d) /calcular e chamado 300 ms depois da ultima tecla e os seis totais sao os da resposta', async () => {
    const IMPOSSIVEL = {
      itens: [{ material_id: 907, valor_linha: 123.45, ipi_linha: 6.78 }],
      totais: {
        total_produtos: 777.77, total_ipi: 11.11, total_icms_st: 22.22,
        total_desconto: 33.33, valor_frete: 44.44, total_geral: 999.99,
      },
    };
    api.post.mockImplementation((url) => (url === '/compras/pedidos/calcular'
      ? Promise.resolve({ data: IMPOSSIVEL })
      : Promise.resolve({ data: { id: 640, numero: 'PC-2026-640' } })));
    await renderizarEm('/compras/pedidos/novo');
    // Sem item nenhum nao ha o que calcular: nenhuma viagem ao servidor.
    expect(chamadasCalcular()).toHaveLength(0);
    await preencherPedidoValido();
    await esperarCalculo();
    const antes = chamadasCalcular().length;
    expect(antes).toBeGreaterThanOrEqual(1);

    // Daqui em diante o relogio e FALSO (instalado depois da montagem: `esperarEfeitos` espera
    // um `setTimeout(0)` real e nunca resolveria com os timers do Jest 27 — ver cenario (q)).
    jest.useFakeTimers();
    try {
      digitar(porTestId('qtd-item-907'), '7');
      digitar(porTestId('qtd-item-907'), '70');
      digitar(porTestId('qtd-item-907'), '7');
      await act(async () => { jest.advanceTimersByTime(299); });
      // 299 ms depois da ultima tecla: NADA. Tres teclas, zero chamadas — e o debounce.
      expect(chamadasCalcular()).toHaveLength(antes);
      await act(async () => { jest.advanceTimersByTime(1); });
      expect(chamadasCalcular()).toHaveLength(antes + 1);
      // O corpo EXATO: os itens com IPI e os tres encargos, numeros (o schema e tolerante, mas a
      // tela manda o que o servidor grava).
      expect(chamadasCalcular()[antes][1]).toEqual({
        itens: [{ material_id: 907, quantidade: 7, valor_unitario: 25, ipi_percentual: 0 }],
        total_icms_st: 0, valor_frete: 0, total_desconto: 0,
      });
      await act(async () => { await Promise.resolve(); });

      // ⚠️ AS ASSERCOES QUE MEDEM O DANO: 7 × 25 = 175, e o DOM mostra 777,77 / 999,99 — os
      // numeros da RESPOSTA. Um formulario que somasse localmente mostraria 175,00 aqui.
      expect(textoDe('total-produtos')).toContain('R$ 777,77');
      expect(textoDe('total-ipi')).toContain('R$ 11,11');
      expect(textoDe('total-icms-st')).toContain('R$ 22,22');
      expect(textoDe('total-desconto')).toContain('R$ 33,33');
      expect(textoDe('total-frete')).toContain('R$ 44,44');
      expect(textoDe('total-geral')).toContain('R$ 999,99');
      expect(texto()).not.toContain('R$ 175,00');
      // O subtotal da LINHA tambem e o do servidor (`valor_linha`), nao qtd × unitario.
      expect(textoDe('subtotal-item-907')).toContain('R$ 123,45');

      // Os encargos tambem disparam a conta, e viajam como NUMERO.
      digitar(porTestId('pedido-frete'), '50');
      await act(async () => { jest.advanceTimersByTime(300); });
      expect(chamadasCalcular()).toHaveLength(antes + 2);
      expect(chamadasCalcular()[antes + 1][1].valor_frete).toBe(50);
    } finally {
      jest.useRealTimers();
    }
  });

  // ── (39e) o POST completo ─────────────────────────────────────────────────────────────────
  test('(39e) o POST leva o cabecalho e os itens do documento, sem item_numero e sem valor_total', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    await clicar(porTestId('chip-condicao_pagamento-Boleto'));
    digitar(porTestId('pedido-frete'), '80');
    digitar(porTestId('pedido-desconto'), '36.5');
    digitar(porTestId('pedido-icms-st'), '10');
    await esperarEfeitos();
    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    const payload = chamadasPost()[0][1];
    expect(payload).toEqual({
      fornecedor_id: 312,
      os_id: null, // Etapa 171 (I6): sempre presente; null = estoque
      os_texto: null, // Etapa 192 (RN-192.07): tambem sempre presente; null = sem OS digitada
      data_pedido: '2026-09-16',
      previsao_entrega: '2026-09-30',
      status: 'pendente',
      observacoes: '',
      condicao_pagamento: 'Boleto',
      frete_modalidade: '',
      transportadora: '',
      transportadora_telefone: '',
      via_transporte: '',
      tabela_preco: '',
      contato: '',
      local_entrega: '',
      local_cobranca: '',
      total_icms_st: 10,
      valor_frete: 80,
      total_desconto: 36.5,
      itens: [{
        material_id: 907, quantidade: 4, valor_unitario: 25,
        ipi_percentual: 0, ncm: '', peso_unitario: '', observacao: '', os_texto: null, unidade_compra: 'kg', peso_total: 4, // Etapa 193 (RN-193.07): sempre presente; null = item sem OS
      }],
    });
    expect('valor_total' in payload).toBe(false);
    expect('numero' in payload).toBe(false);
    expect(typeof payload.valor_frete).toBe('number');
    expect(typeof payload.total_desconto).toBe('number');
    expect(typeof payload.total_icms_st).toBe('number');
  });

  // ── (39f) edicao: o que esta gravado aparece, e os totais do GET nao sao recalculados a toa ─
  test('(39f) a edicao carrega condicoes, IPI/NCM/peso/observacao e os totais do GET, e o PUT os devolve', async () => {
    detalhe418 = PEDIDO_418_DOCUMENTO;
    await renderizarEm('/compras/pedidos/editar/418');

    expect(porTestId('chip-condicao_pagamento-Boleto').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId(`chip-frete_modalidade-${FRETE_FOB}`).getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('chip-via_transporte-Rodoviário').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('chip-transportadora-Transportes Vale').getAttribute('aria-pressed')).toBe('true');
    // 'Tabela 2026' nao esta na lista (veio vazia): e o "Outro" que a mostra, pressionado.
    expect(porTestId('chip-tabela_preco-outro').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('outro-tabela_preco').value).toBe('Tabela 2026');
    expect(porTestId('pedido-transportadora-telefone').value).toBe('(54) 3222-1000');
    expect(porTestId('pedido-contato').value).toBe('Sr. Paulo');
    expect(porTestId('chip-local_entrega-empresa').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('outro-local_cobranca').value).toBe('Av. Fiscal, 9');
    expect(porTestId('pedido-frete').value).toBe('80');
    expect(porTestId('pedido-desconto').value).toBe('36.5');
    expect(porTestId('pedido-icms-st').value).toBe('10');

    // Os seis totais sao os do GET, mostrados de imediato — e SEM uma viagem ao `/calcular`
    // para refazer o que o servidor acabou de devolver (mesmo depois do prazo do debounce).
    expect(textoDe('total-geral')).toContain('R$ 400,00');
    expect(textoDe('total-ipi')).toContain('R$ 31,50');
    expect(textoDe('subtotal-item-907')).toContain('R$ 315,00');
    await esperarCalculo();
    expect(chamadasCalcular()).toHaveLength(0);

    // O item: IPI na linha fechada; NCM/peso/observacao no painel.
    expect(porTestId('detalhes-item-907').textContent).toContain('10%');
    await clicar(porTestId('detalhes-item-907'));
    expect(porTestId('chip-ipi-907-10').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('ncm-item-907').value).toBe('7208.51.00');
    expect(porTestId('peso-item-907').value).toBe('2.5');
    expect(porTestId('obs-item-907').value).toBe('Pintura epóxi');

    // Metade positiva: MUDAR algo volta a chamar a conta.
    digitar(porTestId('qtd-item-907'), '10');
    await esperarCalculo();
    expect(chamadasCalcular()).toHaveLength(1);
    expect(textoDe('total-produtos')).toContain('R$ 350,00');

    await submeter();
    expect(chamadasPut(418)).toHaveLength(1);
    expect(chamadasPut(418)[0][1]).toEqual({
      fornecedor_id: 312,
      os_id: null, // Etapa 171 (I6): sempre presente; null = estoque
      os_texto: null, // Etapa 192 (RN-192.07): tambem sempre presente; null = sem OS digitada
      data_pedido: '2026-09-10',
      previsao_entrega: '2026-09-25',
      status: 'aprovado',
      observacoes: 'Entregar no portão 2',
      condicao_pagamento: 'Boleto',
      frete_modalidade: FRETE_FOB,
      transportadora: 'Transportes Vale',
      transportadora_telefone: '(54) 3222-1000',
      via_transporte: 'Rodoviário',
      tabela_preco: 'Tabela 2026',
      contato: 'Sr. Paulo',
      local_entrega: ENDERECO_EMPRESA,
      local_cobranca: 'Av. Fiscal, 9',
      total_icms_st: 10,
      valor_frete: 80,
      total_desconto: 36.5,
      itens: [{
        material_id: 907, quantidade: 10, valor_unitario: 35,
        ipi_percentual: 10, ncm: '7208.51.00', peso_unitario: 2.5, observacao: 'Pintura epóxi', os_texto: null, unidade_compra: null, peso_total: '', // Etapa 193 (RN-193.07): sempre presente; null = item sem OS
      }],
    });
  });

  // ── (39g) pedido ja recebido: o documento inteiro trava, e o salvar continua PATCH de status ─
  test('(39g) com teve_recebimento 1 as condicoes, o IPI e os encargos travam e o salvar continua so status', async () => {
    detalhe418 = { ...PEDIDO_418_DOCUMENTO, teve_recebimento: 1 };
    await renderizarEm('/compras/pedidos/editar/418');

    expect(alertas()).toContain(LITERAL_SO_STATUS);
    expect(porTestId('chip-condicao_pagamento-Boleto').disabled).toBe(true);
    expect(porTestId('chip-condicao_pagamento-outro').disabled).toBe(true);
    expect(porTestId('chip-ipi_padrao-5').disabled).toBe(true);
    expect(porTestId('pedido-frete').disabled).toBe(true);
    expect(porTestId('pedido-desconto').disabled).toBe(true);
    expect(porTestId('pedido-icms-st').disabled).toBe(true);
    expect(porTestId('pedido-contato').disabled).toBe(true);
    await clicar(porTestId('detalhes-item-907'));
    expect(porTestId('chip-ipi-907-10').disabled).toBe(true);
    expect(porTestId('ncm-item-907').disabled).toBe(true);
    expect(porTestId('obs-item-907').disabled).toBe(true);
    // O que esta gravado continua VISIVEL (travado nao e escondido).
    expect(textoDe('total-geral')).toContain('R$ 400,00');

    await selecionar(porTestId('pedido-status'), 'recebido');
    await submeter();
    expect(chamadasPatchStatus(418)).toHaveLength(1);
    expect(chamadasPatchStatus(418)[0][1]).toEqual({ status: 'recebido' });
    expect(chamadasPut(418)).toHaveLength(0);
  });
});

// ═══ Etapa 78 (RN-78.06) — o botao "Documento (PDF)" no rodape do formulario ════════════════
//
// O rodape `.header-actions` fica DENTRO do `<form>`: um `<button>` sem `type="button"` e um
// botao de submit, e o clique salvaria o pedido (PUT em edicao; PATCH de status no modo "so
// status"). E o que o (s) e o (s2) medem — a sabotagem util e tirar o `type`. Na criacao (sem
// `id`) nao ha documento a imprimir: o botao nao existe (s3).
describe('Etapa 78 — Documento (PDF) no formulario', () => {
  let cliquesNoLink;
  beforeEach(() => {
    window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = jest.fn();
    cliquesNoLink = [];
    jest.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(function registrar() {
      cliquesNoLink.push(this.download);
    });
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, opcoes) => (url === '/compras/pedidos/418/documento.pdf'
      ? Promise.resolve({ data: new Blob(['%PDF-1.4']), headers: {} })
      : anterior(url, opcoes)));
  });
  afterEach(() => { window.HTMLAnchorElement.prototype.click.mockRestore(); });

  const chamadasDocumento = () => api.get.mock.calls.filter(([url]) => url === '/compras/pedidos/418/documento.pdf');

  test('(s) em edicao o botao existe, e type="button", baixa por blob e NAO submete o pedido', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    const botao = botaoPorTexto('Documento (PDF)');
    expect(botao).toBeDefined();
    expect(botao.getAttribute('type')).toBe('button');
    expect(container.querySelector('form[data-testid="form-pedido-compra"]').contains(botao)).toBe(true);

    await clicar(botao);

    expect(chamadasDocumento()).toHaveLength(1);
    expect(chamadasDocumento()[0][1]).toEqual({ responseType: 'blob' });
    expect(cliquesNoLink).toEqual(['pedido-compra-PC-2026-418.pdf']); // fallback: o numero do form
    // A METADE QUE MEDE O DANO: nada foi salvo.
    expect(chamadasPut(418)).toHaveLength(0);
    expect(chamadasPost()).toHaveLength(0);
    expect(chamadasPatchStatus(418)).toHaveLength(0);
    expect(texto()).toContain('Editar pedido de compra'); // nao navegou
  });

  test('(s2) no modo "so status" o botao continua la e o clique nao dispara o PATCH', async () => {
    detalhe418 = PEDIDO_418_RECEBIDO;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(alertas()).toContain(LITERAL_SO_STATUS); // ancora: e o modo so status
    const botao = botaoPorTexto('Documento (PDF)');
    expect(botao).toBeDefined();
    expect(botao.disabled).toBe(false);

    await clicar(botao);

    expect(chamadasDocumento()).toHaveLength(1);
    expect(chamadasPatchStatus(418)).toHaveLength(0);
    expect(chamadasPut(418)).toHaveLength(0);
  });

  test('(s3) na criacao (/novo) nao ha botao de documento', async () => {
    await renderizarEm('/compras/pedidos/novo');
    expect(texto()).toContain('Novo pedido de compra');
    expect(botaoPorTexto('Documento (PDF)')).toBeUndefined();
  });
});

/**
 * ── Etapa 171 — o pedido de compra vinculado a uma OS (RN-171.01..06, I6, M2) ────────────────
 *
 * O contrato congelado: o `<select data-testid="pedido-os">` nasce em "Estoque (sem OS)" (valor
 * `''`), carrega de `GET /compras/aux/ordens-servico` (com `params.incluir` na edicao de pedido que
 * ja tem OS, porque a OS gravada pode estar fechada), e o payload leva `os_id` SEMPRE: numero, ou
 * `null` — no `PUT`, `null` TIRA a OS e a chave ausente nao mexe (I6). As recusas sao do servidor e
 * chegam ao DOM com a literal dele.
 */
describe('Etapa 171 — OS no pedido de compra', () => {
  const chamadasOrdens = () => api.get.mock.calls.filter(([url]) => url === '/compras/aux/ordens-servico');
  const opcoesOs = () => [...porTestId('pedido-os').querySelectorAll('option')]
    .map((o) => [o.value, o.textContent]);

  test('(171a) o select nasce em Estoque e lista as OS como "numero — cliente" (ou so o numero)', async () => {
    await renderizarEm('/compras/pedidos/novo');

    const select = porTestId('pedido-os');
    expect(select).not.toBeNull();
    expect(select.closest('label').textContent.startsWith('OS')).toBe(true);
    expect(select.value).toBe('');
    expect(opcoesOs()).toEqual([
      ['', 'Estoque (sem OS)'],
      // Etapa 311 (RN-311.03): sem a opcao "OS não cadastrada — digitar" (era da Etapa 192)
      ['58', 'OS-2026-058 — Frigorifico Serra'],
      ['57', 'OS-2026-057 — Laticinios Vale'],
      ['55', 'OS-2026-055'],
    ]);
    // Na criacao nao ha OS gravada: sem `incluir`.
    expect(chamadasOrdens()).toHaveLength(1);
    expect(chamadasOrdens()[0][1]).toBeUndefined();
  });

  test('(171b) o POST leva os_id NUMERO da OS escolhida', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    await selecionar(porTestId('pedido-os'), '57');
    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    const payload = chamadasPost()[0][1];
    expect(payload.os_id).toBe(57);
    expect(typeof payload.os_id).toBe('number'); // o `<select>` devolve '57'
  });

  test('(171c) a edicao carrega o os_id do pedido, pede a lista com incluir, e o PUT com Estoque manda os_id null', async () => {
    // A OS 41 do pedido esta CONCLUIDA: a lista aberta nao a traz, o `incluir` traz.
    const OS_41 = { id: 41, numero_os: 'OS-2026-041', status: 'concluido', cliente_nome: 'Laticinios Vale' };
    detalhe418 = { ...PEDIDO_418, os_id: 41, os_numero: 'OS-2026-041', os_status: 'concluido' };
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/aux/ordens-servico' && config?.params?.incluir === 41
      ? Promise.resolve({ data: [...ORDENS_SERVICO, OS_41] })
      : getOriginal(url, config)));

    await renderizarEm('/compras/pedidos/editar/418');

    expect(chamadasOrdens()).toHaveLength(1);
    expect(chamadasOrdens()[0][1]).toEqual({ params: { incluir: 41 } });
    expect(porTestId('pedido-os').value).toBe('41');
    expect(opcoesOs()).toContainEqual(['41', 'OS-2026-041 — Laticinios Vale']);

    await selecionar(porTestId('pedido-os'), '');
    await submeter();

    expect(chamadasPut(418)).toHaveLength(1);
    const corpo = chamadasPut(418)[0][1];
    expect('os_id' in corpo).toBe(true); // a chave viaja: ausente seria "nao mexe" (I6)
    expect(corpo.os_id).toBeNull();
  });

  test('(171d) PUT sem trocar a OS devolve o os_id gravado como numero', async () => {
    detalhe418 = { ...PEDIDO_418, os_id: 57, os_numero: 'OS-2026-057' };

    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-os').value).toBe('57');
    await submeter();

    expect(chamadasPut(418)[0][1].os_id).toBe(57);
  });

  test('(171e) OS gravada que a lista nao traz (apagada, M2) aparece como "OS #id" e nao vira Estoque', async () => {
    detalhe418 = { ...PEDIDO_418, os_id: 99, os_numero: null };

    await renderizarEm('/compras/pedidos/editar/418');

    expect(porTestId('pedido-os').value).toBe('99');
    expect(opcoesOs()).toContainEqual(['99', 'OS #99']);
    await submeter();
    expect(chamadasPut(418)[0][1].os_id).toBe(99);
  });

  test.each([
    ['OS inválida'],
    ['OS #999999 não encontrada'],
    ['A OS 2024-015 está cancelado — não aceita compra nova'],
  ])('(171f) a recusa do servidor "%s" aparece em role=alert', async (literal) => {
    api.post.mockImplementation((url, corpo) => (url === '/compras/pedidos/calcular'
      ? Promise.resolve({ data: calcularComoServidor(corpo) })
      : Promise.reject({ response: { status: 400, data: { error: literal } } })));

    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    await selecionar(porTestId('pedido-os'), '58');
    await submeter();

    expect(chamadasPost()).toHaveLength(1);
    expect(alertas()).toContain(literal);
    expect(porTestId('pedido-os').value).toBe('58'); // o formulario fica de pe com a escolha
  });

  test('(171g) a lista de OS falhar nao trava a tela: avisa e o pedido sai para estoque', async () => {
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/aux/ordens-servico'
      ? Promise.reject({ response: { status: 500, data: { error: 'falhou' } } })
      : getOriginal(url, config)));

    await renderizarEm('/compras/pedidos/novo');
    expect(toast.warn).toHaveBeenCalledWith('Não foi possível carregar as OS — o pedido pode ser salvo para estoque.');
    expect(alertas()).not.toContain('falhou');
    expect(opcoesOs()).toEqual([['', 'Estoque (sem OS)']]);
    await preencherPedidoValido();
    await submeter();
    expect(chamadasPost()[0][1].os_id).toBeNull();
  });

  test('(171h) pedido ja recebido trava o select (so status) e o salvar manda SO { status } pelo PATCH — nada de os_id, nada de PUT', async () => {
    detalhe418 = { ...PEDIDO_418_RECEBIDO, os_id: 57, os_numero: 'OS-2026-057' };

    await renderizarEm('/compras/pedidos/editar/418');

    expect(porTestId('pedido-os').disabled).toBe(true);
    // Etapa 171 (Fase 5): a guarda de recebimento do servidor nao ganha excecao para a OS (RN-171.04); o front tambem
    // nao manda a OS por porta nenhuma depois do recebimento.
    await selecionar(porTestId('pedido-status'), 'recebido');
    await submeter();
    expect(chamadasPatchStatus(418)).toHaveLength(1);
    expect(chamadasPatchStatus(418)[0][1]).toEqual({ status: 'recebido' });
    expect(chamadasPut(418)).toHaveLength(0);
  });
});

/**
 * ── Etapa 192 — OS digitada (RN-192.07/08) e NCM/peso do material na linha nova (RN-192.09) ─────────────────────
 *
 * Etapa 311 (RN-311.03): a OS digitada nao se digita mais. O pedido NOVO nao tem a opcao nem o campo; o pedido ANTIGO que
 * tem `os_texto` gravado abre na opcao `__digitar__` rotulada `OS digitada (antiga): <texto>`, com o texto SO LEITURA
 * (`pedido-os-texto` desabilitado), e o `PUT` devolve o texto igual enquanto a opcao ficar escolhida. O payload leva SEMPRE
 * `os_id` e `os_texto` — um deles `null` (no `PUT`, `null` limpa e a chave ausente nao mexe).
 */
describe('Etapa 192 — OS digitada e NCM do material', () => {
  const opcoesOs = () => [...porTestId('pedido-os').querySelectorAll('option')].map((o) => [o.value, o.textContent]);
  const ANTIGO = { ...PEDIDO_418, os_id: null, os_numero: null, os_texto: 'OS 4471 (cliente)' };

  test('(311a) pedido novo: sem a opcao de digitar, sem o campo, e o POST leva os_texto null', async () => {
    await renderizarEm('/compras/pedidos/novo');
    expect(opcoesOs().some(([v]) => v === '__digitar__')).toBe(false);
    expect(opcoesOs().some(([, t]) => /digit/i.test(t))).toBe(false);
    expect(porTestId('pedido-os-texto')).toBeNull();
    await preencherPedidoValido();
    await selecionar(porTestId('pedido-os'), '57');
    expect(porTestId('pedido-os-texto')).toBeNull();
    await submeter();
    expect(chamadasPost()[0][1]).toMatchObject({ os_id: 57, os_texto: null });
  });

  test('(311b) pedido novo para estoque: os_id null e os_texto null', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    await submeter();
    const corpo = chamadasPost()[0][1];
    expect('os_texto' in corpo).toBe(true);
    expect(corpo.os_id).toBeNull();
    expect(corpo.os_texto).toBeNull();
  });

  test('(311c) pedido antigo com OS digitada abre na opcao antiga, texto so leitura, e o PUT devolve o texto igual', async () => {
    detalhe418 = ANTIGO;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-os').value).toBe('__digitar__');
    expect(opcoesOs()).toContainEqual(['__digitar__', 'OS digitada (antiga): OS 4471 (cliente)']);
    const campo = porTestId('pedido-os-texto');
    expect(campo.value).toBe('OS 4471 (cliente)');
    expect(campo.disabled).toBe(true);
    expect(campo.readOnly).toBe(true);
    digitar(campo, 'OS 9999'); // so leitura: o React nao tem onChange, o valor volta ao do estado
    await submeter();
    expect(chamadasPut(418)[0][1]).toMatchObject({ os_id: null, os_texto: 'OS 4471 (cliente)' });
  });

  test('(311d) pedido antigo: trocar para a OS cadastrada manda os_texto null (a chave viaja) e esconde o texto', async () => {
    detalhe418 = ANTIGO;
    await renderizarEm('/compras/pedidos/editar/418');
    await selecionar(porTestId('pedido-os'), '58');
    expect(porTestId('pedido-os-texto')).toBeNull();
    // a opcao antiga continua na lista ate salvar (da para voltar)
    expect(opcoesOs()).toContainEqual(['__digitar__', 'OS digitada (antiga): OS 4471 (cliente)']);
    await submeter();
    const corpo = chamadasPut(418)[0][1];
    expect('os_texto' in corpo).toBe(true);
    expect(corpo).toMatchObject({ os_id: 58, os_texto: null });
  });

  test('(311e) pedido antigo: trocar para Estoque manda os_id null e os_texto null', async () => {
    detalhe418 = ANTIGO;
    await renderizarEm('/compras/pedidos/editar/418');
    await selecionar(porTestId('pedido-os'), '');
    await submeter();
    expect(chamadasPut(418)[0][1]).toMatchObject({ os_id: null, os_texto: null });
  });

  test('(311f) a recusa do servidor da OS digitada aparece em role=alert', async () => {
    const literal = 'A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem OS).';
    detalhe418 = ANTIGO;
    api.put.mockImplementation(() => Promise.reject({ response: { status: 400, data: { error: literal } } }));
    await renderizarEm('/compras/pedidos/editar/418');
    await submeter();
    expect(alertas()).toContain(literal);
    expect(porTestId('pedido-os-texto').value).toBe('OS 4471 (cliente)');
  });

  test('(192e) o item novo nasce com o NCM e o peso que a busca de material devolve', async () => {
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/materiais'
      ? Promise.resolve({ data: [
        { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', ncm: '7208.51.00', peso_unitario: 2.5 },
        { id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', unidade: 'KG', ncm: null, peso_unitario: null },
      ] })
      : getOriginal(url, config)));
    await renderizarEm('/compras/pedidos/novo');
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-907'));
    await clicar(porTestId('adicionar-material-901'));
    await clicar(porTestId('detalhes-item-907'));
    await clicar(porTestId('detalhes-item-901'));
    expect(porTestId('ncm-item-907').value).toBe('7208.51.00');
    expect(porTestId('peso-item-907').value).toBe('2.5');
    // Sem NCM/peso no cadastro, o campo fica vazio e o placeholder explica que o servidor completa.
    expect(porTestId('ncm-item-901').value).toBe('');
    expect(porTestId('ncm-item-901').getAttribute('placeholder')).toBe('o do cadastro do material');
  });

  test('(192f) NCM do cadastro com mais de 10 caracteres nao e copiado (o servidor completa); o de 10 e copiado', async () => {
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/materiais'
      ? Promise.resolve({ data: [
        { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', ncm: '8481.80.95-01', peso_unitario: null },
        { id: 908, codigo: 'ALM-0908', descricao: 'Chapa Aço 4mm', unidade: 'KG', ncm: '8481.80.95', peso_unitario: null },
      ] })
      : getOriginal(url, config)));
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    await clicar(porTestId('adicionar-material-908'));
    digitar(porTestId('qtd-item-908'), '1');
    digitar(porTestId('valor-item-908'), '10');
    await clicar(porTestId('detalhes-item-907'));
    await clicar(porTestId('detalhes-item-908'));
    expect(porTestId('ncm-item-907').value).toBe('');
    expect(porTestId('ncm-item-908').value).toBe('8481.80.95');
    await submeter();
    const itens = chamadasPost()[0][1].itens;
    expect(itens.find((i) => i.material_id === 907).ncm).toBe('');
    expect(itens.find((i) => i.material_id === 908).ncm).toBe('8481.80.95');
  });

  // Compras 30/10 (estimativa 9ff17be1): o pedido que nasce da Reposicao (`?material=&codigo=`) tambem traz NCM e peso, pela MESMA
  // busca por texto (o codigo), copiando so do material de MESMO id. Sem `codigo` nao consulta nada (o (l) prova).
  test('(192g) pre-carga da Reposicao com codigo: NCM e peso do material de mesmo id; outro id na busca nao conta', async () => {
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/materiais'
      ? Promise.resolve({ data: config?.params?.search === 'ALM-0907'
        ? [
          { id: 9070, codigo: 'ALM-09070', descricao: 'Outra chapa', unidade: 'KG', ncm: '9999.99.99', peso_unitario: 9 },
          { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', ncm: '7208.51.00', peso_unitario: 2.5 },
        ]
        : [{ id: 1, codigo: 'X', descricao: 'X', unidade: 'UN', ncm: '1111.11.11', peso_unitario: 1 }] })
      : getOriginal(url, config)));
    await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&material_nome=Chapa%20A%C3%A7o%203mm&codigo=ALM-0907');
    await esperarEfeitos();
    expect(chamadasMateriais().map(([, c]) => c?.params?.search)).toEqual(['ALM-0907']);
    await clicar(porTestId('detalhes-item-907'));
    expect(porTestId('ncm-item-907').value).toBe('7208.51.00');
    expect(porTestId('peso-item-907').value).toBe('2.5');
    expect(porTestId('qtd-item-907').value).toBe('6');
  });

  test('(192h) pre-carga da Reposicao: busca sem o material de mesmo id deixa NCM e peso vazios (o servidor completa)', async () => {
    const getOriginal = api.get.getMockImplementation();
    api.get.mockImplementation((url, config) => (url === '/compras/materiais'
      ? Promise.resolve({ data: [{ id: 9070, codigo: 'ALM-09070', descricao: 'Outra', unidade: 'KG', ncm: '9999.99.99', peso_unitario: 9 }] })
      : getOriginal(url, config)));
    await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&codigo=ALM-0907');
    await esperarEfeitos();
    expect(chamadasMateriais()).toHaveLength(1);
    await clicar(porTestId('detalhes-item-907'));
    expect(porTestId('ncm-item-907').value).toBe('');
    expect(porTestId('peso-item-907').value).toBe('');
  });
});

/**
 * ── Etapa 193 — OS por item (RN-193.07 a RN-193.09); Etapa 312 — só entre as cadastradas (RN-312.03) ───────────────────
 *
 * Contrato desde a 312: cada linha de item tem o `<select>` `os-item-<material_id>` com "—" (sem OS) e as OS que o formulario
 * ja carrega para o cabecalho (valor = NUMERO da OS, rotulo = o do cabecalho). O item novo nasce com a OS do cabecalho; trocar
 * a OS do cabecalho leva os itens que estavam com a anterior. O texto gravado que nao e OS da lista vira a opcao
 * `OS digitada (antiga): <texto>` so naquele item. O payload leva SEMPRE `itens[].os_texto` — `null` quando "—".
 * A OS do cabecalho nao muda por causa do item. Pedido da Reposicao nasce com os itens sem OS.
 */
describe('Etapa 193 — OS por item', () => {
  const opcoesDoItem = (materialId) => [...porTestId(`os-item-${materialId}`).querySelectorAll('option')]
    .map((o) => [o.value, o.textContent]);

  test('(193a) [RN-312.03] cada item tem o select de OS com "—" e as OS cadastradas; o POST leva o numero escolhido e null no "—"', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-901'));
    digitar(porTestId('qtd-item-901'), '1');
    await esperarEfeitos();

    const campo = porTestId('os-item-907');
    expect(campo.tagName).toBe('SELECT');
    expect(campo.value).toBe('');
    expect(opcoesDoItem(907)).toEqual([
      ['', '—'],
      ['OS-2026-058', 'OS-2026-058 — Frigorifico Serra'],
      ['OS-2026-057', 'OS-2026-057 — Laticinios Vale'],
      ['OS-2026-055', 'OS-2026-055'],
    ]);
    expect(container.querySelector('datalist#pedido-os-itens')).toBeNull();
    await selecionar(campo, 'OS-2026-057');
    await submeter();

    const payload = chamadasPost()[0][1];
    expect(payload.itens.map((i) => [i.material_id, i.os_texto])).toEqual([[907, 'OS-2026-057'], [901, null]]);
    // a OS do cabecalho segue a de antes: estoque
    expect(payload.os_id).toBeNull();
    expect(payload.os_texto).toBeNull();
  });

  test('(193b) a edicao carrega a OS de cada item e o PUT a devolve; trocar a de um item manda a nova', async () => {
    detalhe418 = {
      ...PEDIDO_418,
      itens: [
        { ...PEDIDO_418.itens[0], os_texto: 'OS-2026-058' },
        { id: 4182, material_id: 901, codigo: 'ALM-0901', descricao: 'Chapa 2', unidade: 'KG', quantidade: 2, valor_unitario: 10, quantidade_recebida: 0, os_texto: 'OS-2026-057' },
      ],
    };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('os-item-907').value).toBe('OS-2026-058');
    expect(porTestId('os-item-901').value).toBe('OS-2026-057');
    // OS cadastrada nao vira opcao "antiga"
    expect(opcoesDoItem(907).some(([, t]) => t.startsWith('OS digitada (antiga)'))).toBe(false);
    await selecionar(porTestId('os-item-901'), 'OS-2026-055');
    await submeter();
    const corpo = chamadasPut(418)[0][1];
    expect(corpo.itens.map((i) => [i.material_id, i.os_texto])).toEqual([[907, 'OS-2026-058'], [901, 'OS-2026-055']]);
  });

  test('(193c) pedido ja recebido: o campo OS do item trava e o salvar continua so status', async () => {
    detalhe418 = { ...PEDIDO_418_RECEBIDO, itens: [{ ...PEDIDO_418.itens[0], os_texto: 'OS-2026-058' }] };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('os-item-907').disabled).toBe(true);
    await submeter();
    expect(chamadasPut(418)).toHaveLength(0);
  });

  test('(193d) pre-carga da Reposicao: o item nasce sem OS', async () => {
    await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&material_nome=Chapa');
    await esperarEfeitos();
    expect(porTestId('os-item-907').value).toBe('');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('valor-item-907'), '25');
    digitar(porTestId('peso-total-item-907'), '3'); // Etapa 330 (RN-330.07): a Reposicao manda UN -> pç, que exige o peso
    await esperarEfeitos();
    await submeter();
    expect(chamadasPost()[0][1].itens[0].os_texto).toBeNull();
  });

  test('(312a) [RN-312.03] o item novo nasce com a OS do cabecalho; com o cabecalho em Estoque nasce "—"', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-os'), '57');
    await preencherPedidoValido();
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
    await selecionar(porTestId('pedido-os'), '');
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-901'));
    expect(porTestId('os-item-901').value).toBe('');
  });

  test('(312b) [RN-312.03] trocar a OS do cabecalho leva os itens que estavam com a anterior; o item trocado a mao fica', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-os'), '58');
    await preencherPedidoValido();
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-901'));
    digitar(porTestId('qtd-item-901'), '1');
    await esperarEfeitos();
    expect([porTestId('os-item-907').value, porTestId('os-item-901').value]).toEqual(['OS-2026-058', 'OS-2026-058']);
    await selecionar(porTestId('os-item-901'), 'OS-2026-055');
    await selecionar(porTestId('pedido-os'), '57');
    expect([porTestId('os-item-907').value, porTestId('os-item-901').value]).toEqual(['OS-2026-057', 'OS-2026-055']);
    // cabecalho para Estoque: o item que acompanhava fica sem OS; o trocado a mao continua
    await selecionar(porTestId('pedido-os'), '');
    await submeter();
    const payload = chamadasPost()[0][1];
    expect(payload.itens.map((i) => [i.material_id, i.os_texto])).toEqual([[907, null], [901, 'OS-2026-055']]);
  });

  test('(312c) [RN-312.03] item antigo com OS digitada: opcao "OS digitada (antiga)" so nele; salvar sem mexer devolve o texto', async () => {
    detalhe418 = {
      ...PEDIDO_418,
      itens: [
        { ...PEDIDO_418.itens[0], os_texto: 'OS 5001 digitada' },
        { id: 4182, material_id: 901, codigo: 'ALM-0901', descricao: 'Chapa 2', unidade: 'KG', quantidade: 2, valor_unitario: 10, quantidade_recebida: 0, os_texto: null },
      ],
    };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('os-item-907').value).toBe('OS 5001 digitada');
    expect(opcoesDoItem(907)).toEqual([
      ['', '—'],
      ['OS 5001 digitada', 'OS digitada (antiga): OS 5001 digitada'],
      ['OS-2026-058', 'OS-2026-058 — Frigorifico Serra'],
      ['OS-2026-057', 'OS-2026-057 — Laticinios Vale'],
      ['OS-2026-055', 'OS-2026-055'],
    ]);
    expect(opcoesDoItem(901).some(([, t]) => t.startsWith('OS digitada (antiga)'))).toBe(false);
    await submeter();
    expect(chamadasPut(418)[0][1].itens.map((i) => [i.material_id, i.os_texto])).toEqual([[907, 'OS 5001 digitada'], [901, null]]);
  });

  test('(312d) [RN-312.03] item antigo trocado para uma OS cadastrada manda o numero; a opcao antiga continua para voltar', async () => {
    detalhe418 = { ...PEDIDO_418, itens: [{ ...PEDIDO_418.itens[0], os_texto: 'OS 5001 digitada' }] };
    await renderizarEm('/compras/pedidos/editar/418');
    await selecionar(porTestId('os-item-907'), 'OS-2026-058');
    expect(opcoesDoItem(907).map(([v]) => v)).toContain('OS 5001 digitada');
    await submeter();
    expect(chamadasPut(418)[0][1].itens[0].os_texto).toBe('OS-2026-058');
  });
});

// ── Etapa 303 (RN-303.06) — o seletor de fornecedor so com os ativos; o gravado inativo marcado ──────────────────────────
// Ids 376-379 fora do conjunto ocupado. 377 e 379 sao inativos (379 nunca pode aparecer); 378 e legado (status NULL = ativo).
describe('Etapa 303 — fornecedor inativo no pedido', () => {
  const FORN_303 = [
    ...FORNECEDORES,
    { id: 377, razao_social: 'Ferragens Antigas', status: 'inativo' },
    { id: 378, razao_social: 'Legado Sem Status', status: null },
    { id: 379, razao_social: 'Outro Inativo', status: 'Inativo ' }, // legado com caixa e espaco (Fase 5)
  ];
  const AVISO = 'Fornecedor inativo — o pedido pode ser salvo com ele, mas ele não pode ser escolhido em pedidos novos. '
    + 'Para voltar a usá-lo, reative-o em Compras → Fornecedores.';
  const opcoes = () => [...porTestId('pedido-fornecedor').querySelectorAll('option')]
    .map((o) => [o.value, o.textContent]);
  const comFornecedores303 = () => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/compras/fornecedores' ? Promise.resolve({ data: FORN_303 }) : original(url)));
  };

  test('(303a) pedido novo: a lista traz os ativos e o legado, nenhum inativo, e sem aviso', async () => {
    comFornecedores303();
    await renderizarEm('/compras/pedidos/novo');
    expect(opcoes()).toEqual([
      ['', 'Selecione o fornecedor'], ['355', 'Parafusos Sul'], ['312', 'Aços Vale Ltda'], ['378', 'Legado Sem Status'],
    ]);
    expect(porTestId('aviso-fornecedor-inativo')).toBeNull();
  });

  test('(303b) pedido gravado com fornecedor que ficou inativo: aparece "(inativo)", com o aviso; salva com ele; trocar tira o aviso e mantem a opcao', async () => {
    comFornecedores303();
    detalhe418 = { ...PEDIDO_418, fornecedor_id: 377, fornecedor_nome: 'Ferragens Antigas' };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-fornecedor').value).toBe('377');
    expect(opcoes()).toEqual([
      ['', 'Selecione o fornecedor'], ['355', 'Parafusos Sul'], ['312', 'Aços Vale Ltda'],
      ['377', 'Ferragens Antigas (inativo)'], ['378', 'Legado Sem Status'],
    ]);
    expect(textoDe('aviso-fornecedor-inativo')).toBe(AVISO);
    await selecionar(porTestId('pedido-fornecedor'), '355');
    expect(porTestId('aviso-fornecedor-inativo')).toBeNull();
    expect(opcoes().map(([v]) => v)).toContain('377');
    expect(opcoes().map(([v]) => v)).not.toContain('379');
    // e volta ao gravado: o aviso volta, e o salvar manda o 377 (manter o mesmo passa no servidor, B97)
    await selecionar(porTestId('pedido-fornecedor'), '377');
    expect(porTestId('aviso-fornecedor-inativo')).not.toBeNull();
    await submeter();
    expect(chamadasPut(418)).toHaveLength(1);
    expect(chamadasPut(418)[0][1].fornecedor_id).toBe(377);
  });
});

// ── Etapa 313 (RN-313.01 a 05) — "+ Nova OS": cadastrar a OS sem sair do pedido ──────────────────────────────────────────
// A janela e um portal no <body> (fora do `container`): por isso `naJanela`, e nao `porTestId`. A OS nova e a 91 (fora das
// fixtures) com o numero que o `proximo-numero` sugere. Criterio do cliente (03/12): o pedido volta com fornecedor, itens,
// quantidades e valores como estavam.
describe('Etapa 313 — + Nova OS no pedido', () => {
  const ROTA_OS = '/operacional/ordens-servico';
  const naJanela = (id) => document.body.querySelector(`[data-testid="${id}"]`);
  const chamadasNovaOs = () => api.post.mock.calls.filter(([url]) => url === ROTA_OS);
  let respostaProximo;
  let respostaNovaOs;

  beforeEach(() => {
    respostaProximo = () => Promise.resolve({ data: { proximo_numero: 'OS-2026-059' } });
    respostaNovaOs = () => Promise.resolve({ data: { id: 91, message: 'Ordem de Serviço criada com sucesso' } });
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === `${ROTA_OS}/proximo-numero` ? respostaProximo() : getBase(url, cfg)));
    const postBase = api.post.getMockImplementation();
    api.post.mockImplementation((url, corpo) => (url === ROTA_OS ? respostaNovaOs(corpo) : postBase(url, corpo)));
  });

  // O pedido preenchido ANTES de abrir a janela: fornecedor 312, datas, item 907 (4 x 25) e, com `segundoItem`, o 901 (1 x 10).
  async function pedidoPreenchido({ os = '', segundoItem = false } = {}) {
    await renderizarEm('/compras/pedidos/novo');
    if (os) await selecionar(porTestId('pedido-os'), os);
    await preencherPedidoValido();
    if (segundoItem) {
      digitar(porTestId('busca-material'), 'CHAPA');
      await clicar(porTestId('botao-buscar-material'));
      await clicar(porTestId('adicionar-material-901'));
      digitar(porTestId('qtd-item-901'), '1');
      digitar(porTestId('valor-item-901'), '10');
      await esperarEfeitos();
    }
  }
  const estadoDoPedido = () => ({
    fornecedor: porTestId('pedido-fornecedor').value,
    data: porTestId('pedido-data').value,
    previsao: porTestId('pedido-previsao').value,
    qtd: porTestId('qtd-item-907').value,
    valor: porTestId('valor-item-907').value,
  });
  const ESTADO_PREENCHIDO = { fornecedor: '312', data: '2026-09-16', previsao: '2026-09-30', qtd: '4', valor: '25' };
  async function salvarJanela() {
    await act(async () => {
      naJanela('nova-os-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await esperarEfeitos();
  }

  test('(313a) [RN-313.01/02] o botao abre a janela com o proximo numero, Fabricacao e a data de hoje; salvar manda os campos a rota da OS', async () => {
    await pedidoPreenchido();
    expect(porTestId('pedido-nova-os').textContent).toContain('+ Nova OS');
    expect(naJanela('nova-os-modal')).toBeNull();
    await clicar(porTestId('pedido-nova-os'));

    expect(naJanela('nova-os-modal')).not.toBeNull();
    expect(container.contains(naJanela('nova-os-modal'))).toBe(false); // portal: fora do <form> do pedido
    expect(naJanela('nova-os-numero').value).toBe('OS-2026-059');
    expect(naJanela('nova-os-tipo').value).toBe('fabricacao');
    expect(naJanela('nova-os-origem').value).toBe('avulsa'); // Etapa 314 (RN-314.06)
    expect(naJanela('nova-os-data').value).toBe(hojeLocalISO());
    await selecionar(naJanela('nova-os-tipo'), 'manutencao');
    digitar(naJanela('nova-os-descricao'), 'Reforma da prensa');
    await salvarJanela();

    expect(chamadasNovaOs()).toHaveLength(1);
    expect(chamadasNovaOs()[0][1]).toEqual({
      numero_os: 'OS-2026-059', tipo_os: 'manutencao', data_abertura: hojeLocalISO(), status: 'pendente',
      origem: 'avulsa', descricao: 'Reforma da prensa',
    });
    // salvar a janela nao salva o pedido
    expect(chamadasPost()).toHaveLength(0);
  });

  test('(313b) [RN-313.03] salva: a OS nova fica escolhida no cabecalho e no item que o acompanhava; o resto do pedido fica igual', async () => {
    await pedidoPreenchido({ segundoItem: true });
    await selecionar(porTestId('os-item-901'), 'OS-2026-055');
    await clicar(porTestId('pedido-nova-os'));
    await salvarJanela();

    expect(naJanela('nova-os-modal')).toBeNull();
    expect(porTestId('pedido-os').value).toBe('91');
    expect([...porTestId('pedido-os').querySelectorAll('option')].map((o) => [o.value, o.textContent])[1])
      .toEqual(['91', 'OS-2026-059']);
    expect(porTestId('os-item-907').value).toBe('OS-2026-059');
    expect(porTestId('os-item-901').value).toBe('OS-2026-055'); // trocado a mao: fica
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
    expect([porTestId('qtd-item-901').value, porTestId('valor-item-901').value]).toEqual(['1', '10']);
    expect(toast.success).toHaveBeenCalledWith('OS OS-2026-059 cadastrada e escolhida no pedido');

    // o pedido sai com ela
    await submeter();
    const payload = chamadasPost()[0][1];
    expect(payload.os_id).toBe(91);
    expect(payload.fornecedor_id).toBe(312);
    expect(payload.itens.map((i) => [i.material_id, i.os_texto, i.quantidade, i.valor_unitario]))
      .toEqual([[907, 'OS-2026-059', 4, 25], [901, 'OS-2026-055', 1, 10]]);
  });

  test('(313c) [RN-313.03] o item adicionado depois nasce com a OS nova', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('pedido-nova-os'));
    await salvarJanela();
    await preencherPedidoValido();
    expect(porTestId('os-item-907').value).toBe('OS-2026-059');
  });

  test.each([
    [400, 'Número de OS já existe'],
    [403, 'Acesso negado ao módulo operacional'],
  ])('(313d) [RN-313.04] recusa %i do servidor: a mensagem aparece na janela, que fica aberta, e o pedido nao muda', async (status, msg) => {
    respostaNovaOs = () => Promise.reject({ response: { status, data: { error: msg } } });
    await pedidoPreenchido({ os: '58' });
    await clicar(porTestId('pedido-nova-os'));
    await salvarJanela();

    expect(naJanela('nova-os-modal')).not.toBeNull();
    expect(naJanela('nova-os-erro').getAttribute('role')).toBe('alert');
    expect(naJanela('nova-os-erro').textContent).toBe(msg);
    expect(porTestId('pedido-os').value).toBe('58');
    expect(porTestId('os-item-907').value).toBe('OS-2026-058');
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
    expect([...porTestId('pedido-os').querySelectorAll('option')].some((o) => o.value === '91')).toBe(false);
    expect(chamadasPost()).toHaveLength(0);
  });

  test('(313e) [RN-313.05] Esc e Cancelar fecham sem cadastrar nada e o pedido fica igual', async () => {
    await pedidoPreenchido({ os: '57' });
    await clicar(porTestId('pedido-nova-os'));
    digitar(naJanela('nova-os-numero'), 'OS-X');
    await act(async () => {
      naJanela('nova-os-numero').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await esperarEfeitos();
    expect(naJanela('nova-os-modal')).toBeNull();

    await clicar(porTestId('pedido-nova-os'));
    expect(naJanela('nova-os-numero').value).toBe('OS-2026-059'); // reabre limpa
    await act(async () => {
      naJanela('nova-os-cancelar').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    });
    await esperarEfeitos();
    expect(naJanela('nova-os-modal')).toBeNull();
    expect(chamadasNovaOs()).toHaveLength(0);
    expect(porTestId('pedido-os').value).toBe('57');
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
  });

  test('(313f) [RN-313.02] sem a sugestao do numero (sem o modulo Operacional) o campo fica vazio; vazio nao salva', async () => {
    respostaProximo = () => Promise.reject({ response: { status: 403, data: { error: 'Acesso negado' } } });
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('pedido-nova-os'));
    expect(naJanela('nova-os-numero').value).toBe('');
    expect(naJanela('nova-os-aviso').textContent).toBe('Não foi possível sugerir o próximo número — digite o número da OS.');
    await salvarJanela();
    expect(naJanela('nova-os-erro').textContent).toBe('Informe o número da OS.');
    expect(chamadasNovaOs()).toHaveLength(0);
    digitar(naJanela('nova-os-numero'), '  OS-777  ');
    await salvarJanela();
    expect(chamadasNovaOs()[0][1].numero_os).toBe('OS-777');
    expect(porTestId('pedido-os').value).toBe('91');
  });

  test('(313g) [RN-313.01] pedido ja recebido (so status): sem o botao', async () => {
    detalhe418 = PEDIDO_418_RECEBIDO;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-nova-os')).toBeNull();
  });
});

// ── Etapa 315 (RN-315.01 a 06) — "+ Novo material": cadastrar o material sem sair do pedido ─────────────────────────────────
// A janela e um portal no <body> (fora do `container`): por isso `naJanela`. O material novo e o 950 (fora das fixtures), com o
// codigo que o `proximo-codigo` da familia 3 sugere. Criterio do cliente (03/12): o pedido volta com fornecedor, itens,
// quantidades e valores como estavam — e o material novo ja no pedido.
describe('Etapa 315 — + Novo material no pedido', () => {
  const ROTA_CADASTRO = '/compras/materiais/cadastro';
  const naJanela = (id) => document.body.querySelector(`[data-testid="${id}"]`);
  const chamadasCadastro = () => api.post.mock.calls.filter(([url]) => url === ROTA_CADASTRO);
  const FAMILIAS = [
    { id: 3, codigo: 'CHP', nome: 'Chapas', parent_id: null },
    { id: 4, codigo: 'CHF', nome: 'Chapas finas', parent_id: 3 },
    { id: 6, codigo: 'PAR', nome: 'Parafusos', parent_id: null },
  ];
  const MATERIAL_950 = {
    id: 950, codigo: 'CHP-012', nome: 'CHAPA AÇO 5MM', descricao: null, unidade: 'KG', ncm: '72085100', peso_unitario: 2.5,
    familia_id: 3, categoria: 'Aço carbono',
  };
  let respostaPermissoes;
  let respostaCadastro;

  beforeEach(() => {
    respostaPermissoes = () => Promise.resolve({ data: { perfil: 'COMPRAS', acoes: { criar_material: true, editar_material: true } } });
    respostaCadastro = () => Promise.resolve({ data: MATERIAL_950 });
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/aux/minhas-permissoes') return respostaPermissoes();
      if (url === '/compras/materiais/aux/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/compras/materiais/aux/categorias') return Promise.resolve({ data: [{ nome: 'Aço carbono' }, { nome: 'EPIs' }] });
      if (url === '/compras/materiais/aux/proximo-codigo') {
        return Promise.resolve({ data: { codigo: String(cfg?.params?.familia_id) === '3' ? 'CHP-012' : 'PAR-031' } });
      }
      return getBase(url, cfg);
    });
    const postBase = api.post.getMockImplementation();
    api.post.mockImplementation((url, corpo) => (url === ROTA_CADASTRO ? respostaCadastro(corpo) : postBase(url, corpo)));
  });

  async function pedidoPreenchido({ os = '' } = {}) {
    await renderizarEm('/compras/pedidos/novo');
    if (os) await selecionar(porTestId('pedido-os'), os);
    await preencherPedidoValido();
  }
  const estadoDoPedido = () => ({
    fornecedor: porTestId('pedido-fornecedor').value,
    data: porTestId('pedido-data').value,
    previsao: porTestId('pedido-previsao').value,
    qtd: porTestId('qtd-item-907').value,
    valor: porTestId('valor-item-907').value,
  });
  const ESTADO_PREENCHIDO = { fornecedor: '312', data: '2026-09-16', previsao: '2026-09-30', qtd: '4', valor: '25' };
  async function salvarJanela() {
    await act(async () => {
      naJanela('novo-material-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await esperarEfeitos();
  }
  async function preencherJanela({ familia = '3', nome = 'Chapa aço 5mm', categoria = 'Aço carbono' } = {}) {
    if (familia) await selecionar(naJanela('novo-material-familia'), familia);
    if (nome) digitar(naJanela('novo-material-nome'), nome);
    if (categoria) await selecionar(naJanela('novo-material-categoria'), categoria);
  }

  test('(315a) [RN-315.01/02] o botao abre a janela com as familias raiz; a familia sugere o codigo; salvar manda os campos a porta do Compras', async () => {
    await pedidoPreenchido();
    expect(porTestId('pedido-novo-material').textContent).toContain('+ Novo material');
    expect(naJanela('novo-material-modal')).toBeNull();
    await clicar(porTestId('pedido-novo-material'));

    expect(naJanela('novo-material-modal')).not.toBeNull();
    expect(container.contains(naJanela('novo-material-modal'))).toBe(false); // portal: fora do <form> do pedido
    expect([...naJanela('novo-material-familia').querySelectorAll('option')].map((o) => o.value)).toEqual(['', '3', '6']);
    expect(naJanela('novo-material-unidade').value).toBe('UN');
    await preencherJanela();
    expect(naJanela('novo-material-codigo').value).toBe('CHP-012');
    await selecionar(naJanela('novo-material-unidade'), 'KG');
    digitar(naJanela('novo-material-ncm'), ' 72085100 ');
    digitar(naJanela('novo-material-peso'), '2,5');
    await salvarJanela();

    expect(chamadasCadastro()).toHaveLength(1);
    expect(chamadasCadastro()[0][1]).toEqual({
      codigo: 'CHP-012', codigo_auto: true, nome: 'Chapa aço 5mm', familia_id: 3, categoria: 'Aço carbono', unidade: 'KG',
      ncm: '72085100', peso_unitario: 2.5,
    });
    expect(chamadasPost()).toHaveLength(0); // salvar a janela nao salva o pedido
  });

  test('(315b) [RN-315.03] salvo: o material vira item com os padroes do "+" e entra na busca; o resto do pedido fica igual', async () => {
    await pedidoPreenchido({ os: '58' });
    await clicar(porTestId('pedido-novo-material'));
    await preencherJanela();
    await salvarJanela();

    expect(naJanela('novo-material-modal')).toBeNull();
    expect(porTestId('qtd-item-950').value).toBe('1');
    expect(porTestId('os-item-950').value).toBe('OS-2026-058');
    expect(porTestId('adicionar-material-950')).not.toBeNull(); // na lista da busca, no topo
    expect(porTestId('adicionar-material-907')).not.toBeNull();
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
    expect(porTestId('os-item-907').value).toBe('OS-2026-058');
    expect(toast.success).toHaveBeenCalledWith('Material CHP-012 cadastrado e incluído no pedido');

    digitar(porTestId('valor-item-950'), '30');
    await esperarEfeitos();
    await submeter();
    const payload = chamadasPost()[0][1];
    expect(payload.fornecedor_id).toBe(312);
    expect(payload.itens.map((i) => [i.material_id, i.quantidade, i.valor_unitario, i.ncm, i.peso_unitario, i.os_texto]))
      .toEqual([[907, 4, 25, '', '', 'OS-2026-058'], [950, 1, 30, '72085100', 2.5, 'OS-2026-058']]);
  });

  test('(315c) [RN-315.02] obrigatorios: familia, codigo e nome, categoria — a mensagem fica na janela e nada e gravado', async () => {
    await pedidoPreenchido();
    await clicar(porTestId('pedido-novo-material'));
    await salvarJanela();
    expect(naJanela('novo-material-erro').textContent).toBe('Selecione a família do material.');
    await preencherJanela({ nome: '', categoria: '' });
    await salvarJanela();
    expect(naJanela('novo-material-erro').textContent).toBe('Informe o código e o nome do material.');
    digitar(naJanela('novo-material-nome'), '   ');
    await salvarJanela();
    expect(naJanela('novo-material-erro').textContent).toBe('Informe o código e o nome do material.');
    digitar(naJanela('novo-material-nome'), 'Chapa');
    await salvarJanela();
    expect(naJanela('novo-material-erro').textContent).toBe('Selecione a categoria do material.');
    await selecionar(naJanela('novo-material-categoria'), 'EPIs');
    digitar(naJanela('novo-material-peso'), 'abc');
    await salvarJanela();
    expect(naJanela('novo-material-erro').textContent).toBe('Peso unitário inválido.');
    expect(chamadasCadastro()).toHaveLength(0);
    expect(naJanela('novo-material-modal')).not.toBeNull();
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
  });

  test('(315c2) [RN-315.02] codigo digitado a mao vai como esta (sem codigo_auto) e trocar a familia nao o apaga', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('pedido-novo-material'));
    await preencherJanela();
    digitar(naJanela('novo-material-codigo'), 'CHP-900');
    await selecionar(naJanela('novo-material-familia'), '6');
    expect(naJanela('novo-material-codigo').value).toBe('CHP-900');
    await salvarJanela();
    expect(chamadasCadastro()[0][1]).toEqual({
      codigo: 'CHP-900', nome: 'Chapa aço 5mm', familia_id: 6, categoria: 'Aço carbono', unidade: 'UN',
    });
  });

  test.each([
    [400, { error: 'Código já existe' }, 'Código já existe'],
    [403, { error: 'Sem permissão para esta operação', acao: 'criar_material', perfil: 'COMPRAS' }, 'Sem permissão para criar material'],
  ])('(315d) [RN-315.04] recusa %i do servidor: a mensagem aparece na janela, que fica aberta, e o pedido nao muda', async (status, data, msg) => {
    respostaCadastro = () => Promise.reject({ response: { status, data } });
    await pedidoPreenchido({ os: '57' });
    await clicar(porTestId('pedido-novo-material'));
    await preencherJanela();
    await salvarJanela();

    expect(naJanela('novo-material-modal')).not.toBeNull();
    expect(naJanela('novo-material-erro').getAttribute('role')).toBe('alert');
    expect(naJanela('novo-material-erro').textContent).toContain(msg);
    expect(naJanela('novo-material-salvar').disabled).toBe(false);
    expect(porTestId('qtd-item-950')).toBeNull();
    expect(porTestId('adicionar-material-950')).toBeNull();
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
    expect(chamadasPost()).toHaveLength(0);
  });

  test('(315e) [RN-315.05] Esc e Cancelar fecham sem cadastrar nada e o pedido fica igual', async () => {
    await pedidoPreenchido({ os: '57' });
    await clicar(porTestId('pedido-novo-material'));
    await preencherJanela();
    await act(async () => {
      naJanela('novo-material-nome').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await esperarEfeitos();
    expect(naJanela('novo-material-modal')).toBeNull();

    await clicar(porTestId('pedido-novo-material'));
    expect(naJanela('novo-material-nome').value).toBe(''); // reabre limpa
    await act(async () => {
      naJanela('novo-material-cancelar').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    });
    await esperarEfeitos();
    expect(naJanela('novo-material-modal')).toBeNull();
    expect(chamadasCadastro()).toHaveLength(0);
    expect(porTestId('qtd-item-950')).toBeNull();
    expect(estadoDoPedido()).toEqual(ESTADO_PREENCHIDO);
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
  });

  test('(315f) [RN-315.01] sem permissao de cadastrar material: sem o botao; permissoes que falham: o botao fica (falha aberta)', async () => {
    respostaPermissoes = () => Promise.resolve({ data: { perfil: 'PRODUCAO', acoes: { criar_material: false, editar_material: false } } });
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('pedido-novo-material')).toBeNull();
    expect(porTestId('botao-buscar-material')).not.toBeNull();
    act(() => root.unmount());
    root = createRoot(container);

    respostaPermissoes = () => Promise.reject({ response: { status: 500, data: { error: 'falhou' } } });
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('pedido-novo-material')).not.toBeNull();
  });

  test('(315g) [RN-315.01] pedido ja recebido (so status): sem o botao', async () => {
    detalhe418 = PEDIDO_418_RECEBIDO;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-novo-material')).toBeNull();
  });
});

// ── Etapa 316 (RN-316.01 a 04) — avisos que NOMEIAM o item sem preço ou sem quantidade, antes de salvar ─────────────────────
// Literais escritas aqui, e nao importadas do componente (ver o cabecalho deste arquivo).
describe('Etapa 316 — avisos de preco e quantidade faltando', () => {
  const LITERAL_SEM_QTD_0907 = 'Itens sem quantidade: ALM-0907 — a quantidade deve ser um número maior que zero.';

  async function doisItens() {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido(); // 907: 4 x 25
    await clicar(porTestId('adicionar-material-901'));
    digitar(porTestId('qtd-item-901'), '2');
    digitar(porTestId('valor-item-901'), '10');
    await esperarEfeitos();
  }

  test.each([[''], ['0'], ['-2']])('(316a) [RN-316.02] quantidade %p: o salvar e recusado na tela com o codigo do item, sem chamar o servidor', async (qtd) => {
    await doisItens();
    digitar(porTestId('qtd-item-907'), qtd);
    await esperarEfeitos();
    await submeter();

    expect(chamadasPost()).toHaveLength(0);
    expect(alertas()).toContain(LITERAL_SEM_QTD_0907);
    expect(alertas()).not.toContain('ALM-0901'); // so o item que falta
    expect(porTestId('qtd-item-907').getAttribute('aria-invalid')).toBe('true');
    expect(porTestId('qtd-item-901').getAttribute('aria-invalid')).toBe('false');
    expect(texto()).toContain('Novo pedido de compra'); // o formulario fica de pe
  });

  test('(316b) [RN-316.01] o aviso de quantidade aparece antes de salvar e sai quando a quantidade e corrigida; ai o pedido salva', async () => {
    await doisItens();
    expect(porTestId('aviso-itens-sem-quantidade')).toBeNull();
    digitar(porTestId('qtd-item-907'), '0');
    await esperarEfeitos();
    expect(textoDe('aviso-itens-sem-quantidade')).toBe(LITERAL_SEM_QTD_0907);
    expect(chamadasPost()).toHaveLength(0);

    digitar(porTestId('qtd-item-907'), '3');
    await esperarEfeitos();
    expect(porTestId('aviso-itens-sem-quantidade')).toBeNull();
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect(chamadasPost()[0][1].itens.map((it) => it.quantidade)).toEqual([3, 2]);
  });

  test('(316c) [RN-316.03] preco vazio ou zero: o aviso nomeia so os itens sem preco, e o salvar segue sem confirmacao', async () => {
    const confirmar = jest.spyOn(window, 'confirm');
    await doisItens();
    expect(porTestId('aviso-itens-sem-preco')).toBeNull();
    digitar(porTestId('valor-item-901'), '');
    await esperarEfeitos();
    expect(textoDe('aviso-itens-sem-preco')).toBe('Itens sem preço: ALM-0901.');
    expect(texto()).toContain(LITERAL_AVISO_PRECO);
    digitar(porTestId('valor-item-907'), '0');
    await esperarEfeitos();
    expect(textoDe('aviso-itens-sem-preco')).toBe('Itens sem preço: ALM-0907, ALM-0901.');
    expect(porTestId('valor-item-907').className).toContain('pedido-form-falta-preco');

    await submeter();
    expect(confirmar).not.toHaveBeenCalled();
    expect(chamadasPost()).toHaveLength(1);
    expect(chamadasPost()[0][1].itens.map((it) => it.valor_unitario)).toEqual([0, 0]);
    expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-640 criado');
    confirmar.mockRestore();
  });

  test('(316d) [RN-316.04] pedido ja recebido (so status): sem avisos de item e o salvar segue no PATCH', async () => {
    detalhe418 = { ...PEDIDO_418_RECEBIDO, itens: [{ ...PEDIDO_418.itens[0], quantidade: 9, valor_unitario: 0 }] };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('aviso-itens-sem-preco')).toBeNull();
    expect(porTestId('aviso-itens-sem-quantidade')).toBeNull();
    await submeter();
    expect(chamadasPatchStatus(418)).toHaveLength(1);
    expect(chamadasPut(418)).toHaveLength(0);
  });
});

// ── Etapa 317 (RN-317.01 a 07, B124) — cancelar com motivo, sem apagar ──────────────────────────────────────────────────────
describe('Etapa 317 — cancelamento com motivo', () => {
  const LITERAL_MOTIVO = 'Informe o motivo do cancelamento (pelo menos 5 caracteres).';
  const naJanela = (id) => document.body.querySelector(`[data-testid="${id}"]`);
  const chamadasCancelar = (id) => api.post.mock.calls.filter(([url]) => url === `/compras/pedidos/${id}/cancelar`);
  const PEDIDO_418_CANCELADO = {
    ...PEDIDO_418_LISTA, status: 'cancelado', cancelado_motivo: 'Fornecedor sem prazo',
    cancelado_por_nome: 'Compradora Ana', cancelado_em: '2026-12-10 12:30:00',
  };
  async function confirmarJanela() {
    await act(async () => {
      naJanela('cancelar-pedido-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await esperarEfeitos();
  }
  function digitarMotivo(valor) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    act(() => {
      setter.call(naJanela('cancelar-pedido-motivo'), valor);
      naJanela('cancelar-pedido-motivo').dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  test('(317a) [RN-317.01/02] Cancelar abre a janela; motivo curto e recusado sem chamar o servidor; com motivo, POST /cancelar e a lista recarrega', async () => {
    pedidosDoBanco = [PEDIDO_418_LISTA];
    const postBase = api.post.getMockImplementation();
    api.post.mockImplementation((url, corpo) => (url === '/compras/pedidos/418/cancelar'
      ? Promise.resolve({ data: { id: 418, numero: 'PC-2026-418', status: 'cancelado', cancelado_motivo: corpo.motivo } })
      : postBase(url, corpo)));
    await renderizarEm('/compras/pedidos');
    expect(naJanela('cancelar-pedido-modal')).toBeNull();
    await clicar(porTestId('btn-cancelar-pedido-418'));
    expect(naJanela('cancelar-pedido-modal')).not.toBeNull();
    expect(naJanela('cancelar-pedido-modal').textContent).toContain('Cancelar o pedido PC-2026-418');

    digitarMotivo('  abc  ');
    await confirmarJanela();
    expect(naJanela('cancelar-pedido-erro').textContent).toBe(LITERAL_MOTIVO);
    expect(chamadasCancelar(418)).toHaveLength(0);

    const listasAntes = chamadasLista().length;
    digitarMotivo('  Fornecedor sem prazo  ');
    await confirmarJanela();
    expect(chamadasCancelar(418)).toHaveLength(1);
    expect(chamadasCancelar(418)[0][1]).toEqual({ motivo: 'Fornecedor sem prazo' });
    expect(naJanela('cancelar-pedido-modal')).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-418 cancelado');
    expect(chamadasLista().length).toBe(listasAntes + 1);
    expect(api.delete).not.toHaveBeenCalled();
  });

  test('(317b) [RN-317.03] a recusa do servidor fica na janela, que continua aberta; Esc fecha sem cancelar', async () => {
    pedidosDoBanco = [PEDIDO_418_LISTA];
    api.post.mockImplementation((url) => (url === '/compras/pedidos/418/cancelar'
      ? Promise.reject({ response: { status: 409, data: { error: 'Pedido de compra PC-2026-418 já está cancelado' } } })
      : Promise.reject(new Error(`POST inesperado: ${url}`))));
    await renderizarEm('/compras/pedidos');
    await clicar(porTestId('btn-cancelar-pedido-418'));
    digitarMotivo('Fornecedor sem prazo');
    await confirmarJanela();
    expect(naJanela('cancelar-pedido-erro').textContent).toBe('Pedido de compra PC-2026-418 já está cancelado');
    expect(naJanela('cancelar-pedido-modal')).not.toBeNull();
    expect(naJanela('cancelar-pedido-confirmar').disabled).toBe(false);
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => {
      naJanela('cancelar-pedido-motivo').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(naJanela('cancelar-pedido-modal')).toBeNull();
  });

  test('(317c) [RN-317.07] o cancelado continua na lista, sem o botao Cancelar, com o motivo e quem/quando no title', async () => {
    pedidosDoBanco = [PEDIDO_418_CANCELADO];
    await renderizarEm('/compras/pedidos');
    expect(texto()).toContain('PC-2026-418');
    expect(porTestId('btn-cancelar-pedido-418')).toBeNull();
    expect(textoDe('pedido-cancelado-418')).toBe('Motivo: Fornecedor sem prazo');
    const title = porTestId('pedido-cancelado-418').getAttribute('title');
    expect(title).toMatch(/^Pedido cancelado em 10\/12\/2026,? \d{2}:30 por Compradora Ana — Motivo: Fornecedor sem prazo$/);
  });

  test('(317d) [RN-317.04/07] no formulario, Cancelado so aparece no pedido ja cancelado, que abre com a faixa', async () => {
    await renderizarEm('/compras/pedidos/novo');
    const opcoes = () => [...porTestId('pedido-status').querySelectorAll('option')].map((o) => o.value);
    expect(opcoes()).not.toContain('cancelado');
    expect(opcoes()).toContain('rejeitado');
    expect(porTestId('aviso-cancelado')).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);

    detalhe418 = { ...PEDIDO_418, status: 'cancelado', cancelado_motivo: 'Fornecedor sem prazo', cancelado_por_nome: 'Compradora Ana', cancelado_em: '2026-12-10 12:30:00' };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-status').value).toBe('cancelado');
    expect(opcoes()).toContain('cancelado');
    expect(textoDe('aviso-cancelado')).toMatch(/^Pedido cancelado em 10\/12\/2026,? \d{2}:30 por Compradora Ana — Motivo: Fornecedor sem prazo$/);
  });
});

// ── Etapa 320 (RN-320.03, B127) — Aprovado/Rejeitado no select so para quem aprova ─────────────────────────────────────────────
describe('Etapa 320 — aprovacao so por quem aprova', () => {
  // Literais escritas aqui, e nao importadas: importar afirmaria "a tela concorda consigo mesma".
  const LITERAL_SO_QUEM_APROVA = 'Aprovar ou rejeitar é só para quem aprova pedidos de compra (administrador do Compras).';
  const LITERAL_REJEITADO = 'Pedido rejeitado — corrija o que for preciso e volte o status para Pendente para pedir nova aprovação.';
  const opcoes = () => [...porTestId('pedido-status').querySelectorAll('option')].map((o) => o.value);
  let aprovar;
  beforeEach(() => {
    aprovar = undefined;
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/aux/minhas-permissoes') {
        return aprovar === undefined
          ? Promise.reject(new Error('fora do ar'))
          : Promise.resolve({ data: { perfil: 'PRODUCAO', acoes: { criar_material: aprovar, editar_material: aprovar, aprovar_pedido: aprovar } } });
      }
      return getBase(url, cfg);
    });
  });

  test('(320a) quem nao aprova: pedido novo sem Aprovado/Rejeitado no select, com o aviso de quem aprova', async () => {
    aprovar = false;
    await renderizarEm('/compras/pedidos/novo');
    expect(opcoes()).toEqual(['pendente', 'em_analise', 'enviado', 'recebido']);
    expect(textoDe('aviso-so-quem-aprova')).toBe(LITERAL_SO_QUEM_APROVA);
  });

  test('(320b) quem nao aprova, no pedido ja aprovado: Aprovado continua (o gravado), Rejeitado nao', async () => {
    aprovar = false;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-status').value).toBe('aprovado');
    expect(opcoes()).toContain('aprovado');
    expect(opcoes()).not.toContain('rejeitado');
  });

  // Seguranca 1 (RN-384.01): no pedido novo quem cria e quem esta logado e nao o aprova — o (320c) abre o pedido de outra pessoa.
  test('(320c) quem aprova ve Aprovado e Rejeitado, sem o aviso; falha do minhas-permissoes mostra os dois (falha aberta)', async () => {
    aprovar = true;
    detalhe418 = { ...PEDIDO_418, status: 'pendente', criado_por: 99 };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(opcoes()).toEqual(expect.arrayContaining(['aprovado', 'rejeitado']));
    expect(porTestId('aviso-so-quem-aprova')).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);

    aprovar = undefined;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(opcoes()).toEqual(expect.arrayContaining(['aprovado', 'rejeitado']));
    expect(porTestId('aviso-so-quem-aprova')).toBeNull();
  });

  test('(320d) o pedido rejeitado abre com a faixa que diz o caminho de volta', async () => {
    aprovar = false;
    detalhe418 = { ...PEDIDO_418, status: 'rejeitado' };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(textoDe('aviso-rejeitado')).toBe(LITERAL_REJEITADO);
    expect(opcoes()).toContain('rejeitado');
    expect(opcoes()).not.toContain('aprovado');
    act(() => root.unmount());
    root = createRoot(container);
    detalhe418 = PEDIDO_418;
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('aviso-rejeitado')).toBeNull();
  });
});

// ── Seguranca 1 (resto da RN-384.01) — quem criou o pedido nao ve Aprovado; o administrador do sistema ve ─────────────────────────
describe('Seguranca 1 — quem criou o pedido nao o aprova', () => {
  // Literal escrita aqui, e nao importada: importar afirmaria "a tela concorda consigo mesma".
  const LITERAL_CRIOU = 'Você criou este pedido e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras.';
  const opcoes = () => [...porTestId('pedido-status').querySelectorAll('option')].map((o) => o.value);
  beforeEach(() => {
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/aux/minhas-permissoes'
      ? Promise.resolve({ data: { perfil: 'PRODUCAO', acoes: { criar_material: true, editar_material: true, aprovar_pedido: true } } })
      : getBase(url, cfg)));
  });
  const reabrir = () => { act(() => root.unmount()); root = createRoot(container); };

  test('(S1a) o pedido que o usuario logado criou: sem Aprovado, Rejeitado continua, e a frase diz por que', async () => {
    detalhe418 = { ...PEDIDO_418, status: 'pendente', criado_por: 64 };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(opcoes()).not.toContain('aprovado');
    expect(opcoes()).toEqual(expect.arrayContaining(['pendente', 'rejeitado']));
    expect(textoDe('aviso-criou-nao-aprova')).toBe(LITERAL_CRIOU);
    expect(porTestId('aviso-so-quem-aprova')).toBeNull();
  });

  test('(S1b) o pedido de outra pessoa e o pedido antigo (sem quem criou): Aprovado aparece, sem a frase', async () => {
    for (const criadoPor of [99, null, undefined]) {
      detalhe418 = { ...PEDIDO_418, status: 'pendente', criado_por: criadoPor };
      await renderizarEm('/compras/pedidos/editar/418'); // eslint-disable-line no-await-in-loop
      expect(opcoes()).toContain('aprovado');
      expect(porTestId('aviso-criou-nao-aprova')).toBeNull();
      reabrir();
    }
  });

  test('(S1c) o pedido novo: quem esta logado e quem cria, entao sem Aprovado; o administrador do sistema ve Aprovado', async () => {
    await renderizarEm('/compras/pedidos/novo');
    expect(opcoes()).not.toContain('aprovado');
    expect(opcoes()).toContain('rejeitado');
    expect(textoDe('aviso-criou-nao-aprova')).toBe(LITERAL_CRIOU);
    reabrir();

    mockUsuarioLogado = { id: 64, nome: 'Comprador Teste', role: 'admin' };
    await renderizarEm('/compras/pedidos/novo');
    expect(opcoes()).toContain('aprovado');
    expect(porTestId('aviso-criou-nao-aprova')).toBeNull();
    reabrir();
    detalhe418 = { ...PEDIDO_418, status: 'pendente', criado_por: 64 };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(opcoes()).toContain('aprovado');
  });

  test('(S1d) o proprio pedido ja aprovado: Aprovado continua (reescrever o gravado o servidor aceita), sem a frase', async () => {
    detalhe418 = { ...PEDIDO_418, status: 'aprovado', criado_por: 64 };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('pedido-status').value).toBe('aprovado');
    expect(opcoes()).toContain('aprovado');
    expect(porTestId('aviso-criou-nao-aprova')).toBeNull();
  });
});

// ── Etapa 321 (RN-321.01 a 06, B128) — o rascunho do pedido novo, guardado no navegador ───────────────────────────────────────
describe('Etapa 321 — rascunho salvo sozinho', () => {
  // Chave e literais escritas aqui, e nao importadas: importar afirmaria "a tela concorda consigo mesma".
  const CHAVE = 'rascunho-pedido-compra:64';
  const lerGuardado = () => {
    const bruto = window.localStorage.getItem(CHAVE);
    return bruto ? JSON.parse(bruto) : null;
  };
  const dois = (n) => String(n).padStart(2, '0');
  const quando = (d) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const RASCUNHO = (salvo = new Date(Date.now() - 2 * 60 * 60 * 1000), extra = {}) => ({
    versao: 1,
    salvo_em: salvo.toISOString(),
    fornecedorId: '312', fornecedorNome: 'Aços Vale Ltda',
    osId: '57', osNumero: 'OS-2026-057',
    dataPedido: '2026-12-09', previsaoEntrega: '2026-12-20',
    observacoes: 'Urgente para a linha 3',
    condicoes: { condicao_pagamento: 'Boleto', frete_modalidade: '', transportadora: '', transportadora_telefone: '',
      via_transporte: '', tabela_preco: '', contato: 'Sr. Paulo', local_entrega: '', local_cobranca: '' },
    encargos: { total_icms_st: '', valor_frete: '80', total_desconto: '' },
    ipiPadrao: 10,
    itens: [{
      material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', quantidade: '4', valor_unitario: '25',
      ipi_percentual: 10, ncm: '7208.51.00', peso_unitario: '2.5', observacao: 'Pintura epóxi', os_texto: 'OS-2026-057',
    }],
    ...extra,
  });
  const guardar = (obj, chave = CHAVE) => window.localStorage.setItem(chave, JSON.stringify(obj));

  test('(321a) [RN-321.01/02] o que se digita e guardado 1 s depois da ultima mudanca, na chave do usuario, sem o status', async () => {
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('aviso-rascunho')).toBeNull();
    await preencherPedidoValido();
    jest.useFakeTimers();
    try {
      digitarTextarea(porTestId('pedido-observacoes'), 'Urgente');
      await act(async () => { jest.advanceTimersByTime(999); });
      expect((lerGuardado() || {}).observacoes).not.toBe('Urgente');
      await act(async () => { jest.advanceTimersByTime(1); });
      const r = lerGuardado();
      expect(r).not.toBeNull();
      expect(r.versao).toBe(1);
      expect(r.observacoes).toBe('Urgente');
      expect(r.fornecedorId).toBe('312');
      expect(r.previsaoEntrega).toBe('2026-09-30');
      expect(r.itens).toHaveLength(1);
      expect(r.itens[0]).toMatchObject({ material_id: 907, codigo: 'ALM-0907', quantidade: '4', valor_unitario: '25' });
      expect(r).not.toHaveProperty('status');
      expect(Object.keys(window.localStorage).filter((k) => k.startsWith('rascunho-pedido-compra'))).toEqual([CHAVE]);
    } finally {
      jest.useRealTimers();
    }
  });

  test('(321b) [RN-321.03/04] reabrir: a faixa pergunta e nada volta sozinho; Continuar repoe tudo; salvar manda o repostos e apaga o rascunho', async () => {
    const salvo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    guardar(RASCUNHO(salvo));
    await renderizarEm('/compras/pedidos/novo');
    expect(textoDe('aviso-rascunho')).toContain(`Há um rascunho de pedido não salvo, de ${quando(salvo)}.`);
    // Antes de escolher, o formulario esta vazio.
    expect(porTestId('pedido-fornecedor').value).toBe('');
    expect(porTestId('pedido-observacoes').value).toBe('');
    expect(porTestId('qtd-item-907')).toBeNull();

    await clicar(porTestId('rascunho-continuar'));
    expect(porTestId('aviso-rascunho')).toBeNull();
    expect(porTestId('avisos-preenchimento')).toBeNull();
    expect(porTestId('pedido-fornecedor').value).toBe('312');
    expect(porTestId('pedido-os').value).toBe('57');
    expect(porTestId('pedido-data').value).toBe('2026-12-09');
    expect(porTestId('pedido-previsao').value).toBe('2026-12-20');
    expect(porTestId('pedido-observacoes').value).toBe('Urgente para a linha 3');
    expect(porTestId('pedido-status').value).toBe('pendente');
    expect(porTestId('qtd-item-907').value).toBe('4');
    expect(porTestId('valor-item-907').value).toBe('25');
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
    expect(porTestId('pedido-frete').value).toBe('80');
    expect(porTestId('pedido-contato').value).toBe('Sr. Paulo');

    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect(chamadasPost()[0][1]).toMatchObject({
      fornecedor_id: 312, os_id: 57, data_pedido: '2026-12-09', previsao_entrega: '2026-12-20', status: 'pendente',
      observacoes: 'Urgente para a linha 3', condicao_pagamento: 'Boleto', contato: 'Sr. Paulo', valor_frete: 80,
      itens: [{
        material_id: 907, quantidade: 4, valor_unitario: 25, ipi_percentual: 10, ncm: '7208.51.00', peso_unitario: 2.5,
        observacao: 'Pintura epóxi', os_texto: 'OS-2026-057',
      }],
    });
    expect(window.localStorage.getItem(CHAVE)).toBeNull();
    // Nenhum timer atrasado regrava depois do sucesso.
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(window.localStorage.getItem(CHAVE)).toBeNull();
  });

  test('(321c) [RN-321.04] Descartar apaga o rascunho e deixa o formulario vazio', async () => {
    guardar(RASCUNHO());
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('rascunho-descartar'));
    expect(porTestId('aviso-rascunho')).toBeNull();
    expect(window.localStorage.getItem(CHAVE)).toBeNull();
    expect(porTestId('pedido-fornecedor').value).toBe('');
    expect(porTestId('qtd-item-907')).toBeNull();
  });

  test('(321d) [RN-321.05] rascunho ilegivel, de outra versao ou com mais de 7 dias: sem faixa, e apagado; com 6 dias, faixa', async () => {
    const ruins = [
      '{nao e json',
      JSON.stringify({ ...RASCUNHO(), versao: 2 }),
      JSON.stringify({ ...RASCUNHO(), itens: 'x' }),
      JSON.stringify(RASCUNHO(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000))),
    ];
    for (const bruto of ruins) {
      window.localStorage.setItem(CHAVE, bruto);
      await renderizarEm('/compras/pedidos/novo');
      expect(porTestId('aviso-rascunho')).toBeNull();
      expect(window.localStorage.getItem(CHAVE)).toBeNull();
      expect(texto()).toContain('Novo pedido de compra');
      act(() => root.unmount());
      root = createRoot(container);
    }
    guardar(RASCUNHO(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)));
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('aviso-rascunho')).not.toBeNull();
  });

  test('(321e) [RN-321.05] navegador que recusa o armazenamento: a tela abre, preenche e salva normalmente', async () => {
    const proto = Object.getPrototypeOf(window.localStorage);
    const espioes = ['getItem', 'setItem', 'removeItem'].map((m) => jest.spyOn(proto, m).mockImplementation(() => {
      throw new Error('SecurityError: armazenamento bloqueado');
    }));
    try {
      await renderizarEm('/compras/pedidos/novo');
      expect(porTestId('aviso-rascunho')).toBeNull();
      await preencherPedidoValido();
      await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
      await submeter();
      expect(alertas()).toBe('');
      expect(chamadasPost()).toHaveLength(1);
      expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-640 criado');
      expect(espioes[1]).toHaveBeenCalled();
    } finally {
      espioes.forEach((e) => e.mockRestore());
    }
  });

  test('(321f) [RN-321.05] o rascunho e de quem digitou: outro usuario no mesmo navegador nao o ve nem o apaga', async () => {
    mockUsuarioLogado = { id: 99, nome: 'Compradora Ana' };
    await renderizarEm('/compras/pedidos/novo');
    digitarTextarea(porTestId('pedido-observacoes'), 'Rascunho da Ana');
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(JSON.parse(window.localStorage.getItem('rascunho-pedido-compra:99')).observacoes).toBe('Rascunho da Ana');
    act(() => root.unmount());
    root = createRoot(container);

    mockUsuarioLogado = { id: 64, nome: 'Comprador Teste' };
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('aviso-rascunho')).toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    act(() => root.unmount());
    root = createRoot(container);

    mockUsuarioLogado = { id: 99, nome: 'Compradora Ana' };
    await renderizarEm('/compras/pedidos/novo');
    expect(porTestId('aviso-rascunho')).not.toBeNull();
    await clicar(porTestId('rascunho-continuar'));
    expect(porTestId('pedido-observacoes').value).toBe('Rascunho da Ana');
  });

  test('(321g) [RN-321.03] fornecedor fora da lista e OS que fechou ficam de fora, com aviso', async () => {
    guardar(RASCUNHO(undefined, {
      fornecedorId: '999', fornecedorNome: 'Velho Ltda', osId: '40', osNumero: 'OS-2026-040',
      itens: [{ ...RASCUNHO().itens[0], os_texto: 'OS-2026-040' }],
    }));
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('rascunho-continuar'));
    expect(porTestId('pedido-fornecedor').value).toBe('');
    expect(porTestId('pedido-os').value).toBe('');
    expect(porTestId('os-item-907').value).toBe('');
    const avisos = textoDe('avisos-preenchimento');
    expect(avisos).toContain('O fornecedor Velho Ltda está inativo ou não está mais cadastrado e ficou de fora — escolha o fornecedor.');
    expect(avisos).toContain('A OS OS-2026-040 não está mais aberta e ficou de fora — o pedido ficou em Estoque (sem OS).');
    expect(avisos).toContain('Itens que ficaram sem OS (a OS deles não está mais aberta): ALM-0907.');
    expect(porTestId('qtd-item-907').value).toBe('4');
  });

  test('(321h) [RN-321.06] edicao e pedido da Reposicao: sem faixa e sem gravar por cima do rascunho', async () => {
    const guardado = JSON.stringify(RASCUNHO());
    window.localStorage.setItem(CHAVE, guardado);
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('aviso-rascunho')).toBeNull();
    digitarTextarea(porTestId('pedido-observacoes'), 'Mudou na edicao');
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(window.localStorage.getItem(CHAVE)).toBe(guardado);
    act(() => root.unmount());
    root = createRoot(container);

    await renderizarEm('/compras/pedidos/novo?material=907&codigo=ALM-0907&material_nome=Chapa&quantidade=2');
    expect(porTestId('aviso-rascunho')).toBeNull();
    digitarTextarea(porTestId('pedido-observacoes'), 'Da reposicao');
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(window.localStorage.getItem(CHAVE)).toBe(guardado);
  });

  test('(321i) [RN-321.03/04] com a faixa na tela nada e guardado; salvar que falha mantem o rascunho', async () => {
    const guardado = JSON.stringify(RASCUNHO());
    window.localStorage.setItem(CHAVE, guardado);
    await renderizarEm('/compras/pedidos/novo');
    digitarTextarea(porTestId('pedido-observacoes'), 'Digitado sem escolher');
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    expect(window.localStorage.getItem(CHAVE)).toBe(guardado);

    await clicar(porTestId('rascunho-continuar'));
    api.post.mockImplementation((url, corpo) => (url === '/compras/pedidos/calcular'
      ? Promise.resolve({ data: calcularComoServidor(corpo) })
      : Promise.reject({ response: { status: 400, data: { error: 'Fornecedor não encontrado' } } })));
    await submeter();
    expect(alertas()).toContain('Fornecedor não encontrado');
    expect(lerGuardado()).not.toBeNull();
    expect(lerGuardado().observacoes).toBe('Urgente para a linha 3');
  });
});

// ── Etapa 322 (RN-322.01 a 06, B129) — copiar um pedido anterior ──────────────────────────────────────────────────────────────
describe('Etapa 322 — copiar um pedido anterior', () => {
  // Literais escritas aqui, e nao importadas.
  const LITERAL_COPIA = 'Cópia do pedido PC-2026-418: confira e clique em Salvar pedido — nada foi gravado ainda. '
    + 'Não foram copiados o número, as datas, o status e o que já foi recebido.';
  const CHAVE = 'rascunho-pedido-compra:64';
  const esperarRascunho = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 1100)); }); };
  const ORIGEM = {
    ...PEDIDO_418_DOCUMENTO,
    status: 'cancelado', cancelado_motivo: 'Fornecedor sem prazo', cancelado_por_nome: 'Compradora Ana', cancelado_em: '2026-12-10 12:30:00',
    teve_recebimento: 1,
    itens: [{ ...PEDIDO_418_DOCUMENTO.itens[0], quantidade_recebida: 9, material_ativo: 1, codigo_fornecedor: 'FORN-77' }],
  };
  let fornecedoresDoBanco;
  beforeEach(() => {
    fornecedoresDoBanco = FORNECEDORES;
    detalhe418 = ORIGEM;
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/fornecedores'
      ? Promise.resolve({ data: fornecedoresDoBanco })
      : getBase(url, cfg)));
  });

  test('(322a) [RN-322.01/02] Copiar na lista abre o pedido novo com fornecedor, itens, condicoes e encargos da origem', async () => {
    pedidosDoBanco = [PEDIDO_418_LISTA];
    await renderizarEm('/compras/pedidos');
    const link = porTestId('btn-copiar-pedido-418');
    expect(link.getAttribute('href')).toBe('/compras/pedidos/novo?copiar=418');
    await clicar(link);
    await esperarEfeitos();
    expect(texto()).toContain('Novo pedido de compra');
    expect(textoDe('aviso-copia')).toBe(LITERAL_COPIA);
    expect(porTestId('pedido-fornecedor').value).toBe('312');
    expect(porTestId('pedido-observacoes').value).toBe('Entregar no portão 2');
    expect(porTestId('qtd-item-907').value).toBe('9');
    expect(porTestId('valor-item-907').value).toBe('35');
    expect(porTestId('pedido-contato').value).toBe('Sr. Paulo');
    expect(porTestId('pedido-frete').value).toBe('80');
    expect(porTestId('pedido-desconto').value).toBe('36.5');
    expect(porTestId('chip-condicao_pagamento-Boleto').getAttribute('aria-pressed')).toBe('true');
    expect(porTestId('chip-ipi_padrao-10').getAttribute('aria-pressed')).toBe('true');
    // O que NAO vem da origem.
    expect(porTestId('pedido-data').value).toBe(hojeLocalISO());
    expect(porTestId('pedido-previsao').value).toBe('');
    expect(porTestId('pedido-status').value).toBe('pendente');
    expect(porTestId('aviso-cancelado')).toBeNull();
    expect(porTestId('aviso-so-status')).toBeNull();
    expect(porTestId('qtd-item-907').disabled).toBe(false);
    expect(texto()).not.toContain('o número não é editável');
    expect(porTestId('avisos-preenchimento')).toBeNull();
    // Nada gravado ao abrir.
    expect(chamadasPost()).toHaveLength(0);
  });

  test('(322b) [RN-322.01/05] Copiar no formulario do pedido aberto: tela nova (nada do pedido editado vaza) e o Salvar e um POST de pedido novo', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    expect(textoDe('aviso-cancelado')).toContain('Fornecedor sem prazo');
    await clicar(porTestId('btn-copiar-pedido'));
    await esperarEfeitos();
    expect(texto()).toContain('Novo pedido de compra');
    expect(textoDe('aviso-copia')).toBe(LITERAL_COPIA);
    expect(porTestId('aviso-cancelado')).toBeNull();
    expect(porTestId('aviso-so-status')).toBeNull();
    expect(porTestId('btn-copiar-pedido')).toBeNull();
    await submeter();
    expect(chamadasPut(418)).toHaveLength(0);
    expect(chamadasPatchStatus(418)).toHaveLength(0);
    expect(chamadasPost()).toHaveLength(1);
    const corpo = chamadasPost()[0][1];
    expect(corpo).toMatchObject({
      fornecedor_id: 312, os_id: null, os_texto: null, status: 'pendente', data_pedido: hojeLocalISO(), previsao_entrega: '',
      observacoes: 'Entregar no portão 2', condicao_pagamento: 'Boleto', frete_modalidade: FRETE_FOB, transportadora: 'Transportes Vale',
      contato: 'Sr. Paulo', local_cobranca: 'Av. Fiscal, 9', total_icms_st: 10, valor_frete: 80, total_desconto: 36.5,
      itens: [{
        material_id: 907, quantidade: 9, valor_unitario: 35, ipi_percentual: 10, ncm: '7208.51.00', peso_unitario: 2.5,
        observacao: 'Pintura epóxi', os_texto: null,
      }],
    });
    for (const chave of ['numero', 'id', 'solicitacao_id', 'cotacao_id', 'cancelado_motivo', 'cancelado_em']) {
      expect(corpo).not.toHaveProperty(chave);
    }
    expect(corpo.itens[0]).not.toHaveProperty('quantidade_recebida');
    expect(corpo.itens[0]).not.toHaveProperty('codigo_fornecedor');
    expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-640 criado');
  });

  test('(322c) [RN-322.03] fornecedor que ficou inativo: o campo fica vazio, com aviso; o resto e copiado', async () => {
    fornecedoresDoBanco = [FORNECEDORES[0], { ...FORNECEDORES[1], status: 'inativo' }];
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('pedido-fornecedor').value).toBe('');
    expect(textoDe('avisos-preenchimento')).toContain(
      'O fornecedor Aços Vale Ltda está inativo ou não está mais cadastrado e ficou de fora — escolha o fornecedor.',
    );
    expect(porTestId('qtd-item-907').value).toBe('9');
  });

  test('(322d) [RN-322.03/04] material inativo fica de fora; OS fechada e OS digitada antiga ficam de fora; OS aberta fica — tudo com aviso', async () => {
    detalhe418 = {
      ...ORIGEM, os_id: 40, os_numero: 'OS-2026-040',
      itens: [
        { ...ORIGEM.itens[0], os_texto: 'OS-2026-058' },
        { ...ORIGEM.itens[0], id: 4182, material_id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', material_ativo: 0 },
        { ...ORIGEM.itens[0], id: 4183, material_id: 905, codigo: 'ALM-0905', descricao: 'Perfil', material_ativo: 1, os_texto: 'OS-VELHA' },
      ],
    };
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('qtd-item-901')).toBeNull();
    expect(porTestId('os-item-907').value).toBe('OS-2026-058');
    expect(porTestId('os-item-905').value).toBe('');
    expect(porTestId('pedido-os').value).toBe('');
    const avisos = textoDe('avisos-preenchimento');
    expect(avisos).toContain('Materiais inativos que não foram copiados: ALM-0901.');
    expect(avisos).toContain('A OS OS-2026-040 não está mais aberta e ficou de fora — o pedido ficou em Estoque (sem OS).');
    expect(avisos).toContain('Itens que ficaram sem OS (a OS deles não está mais aberta): ALM-0905.');
    act(() => root.unmount());
    root = createRoot(container);

    detalhe418 = { ...ORIGEM, os_id: null, os_texto: 'OS 123 digitada' };
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('pedido-os').value).toBe('');
    expect(porTestId('pedido-os-texto')).toBeNull();
    expect(textoDe('avisos-preenchimento')).toContain(
      'A OS digitada (antiga) OS 123 digitada não foi copiada — escolha uma OS cadastrada ou Estoque (sem OS).',
    );
    detalhe418 = { ...ORIGEM, os_id: 57, os_numero: 'OS-2026-057' };
    act(() => root.unmount());
    root = createRoot(container);
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('pedido-os').value).toBe('57');
  });

  test('(322e) [RN-322.06] rascunho guardado: a copia nao o oferece e nao o apaga antes de chegar; chegada, a copia vira o rascunho', async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify({
      versao: 1, salvo_em: new Date().toISOString(), fornecedorId: '355', observacoes: 'Rascunho antigo', itens: [],
      condicoes: {}, encargos: {},
    }));
    let liberar;
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/pedidos/418'
      ? new Promise((resolve) => { liberar = () => resolve({ data: ORIGEM }); })
      : getBase(url, cfg)));
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('aviso-rascunho')).toBeNull();
    expect(porTestId('carregando-copia')).not.toBeNull();
    await esperarRascunho();
    expect(JSON.parse(window.localStorage.getItem(CHAVE)).observacoes).toBe('Rascunho antigo');
    await act(async () => { liberar(); });
    await esperarEfeitos();
    expect(porTestId('carregando-copia')).toBeNull();
    expect(porTestId('aviso-rascunho')).toBeNull();
    await esperarRascunho();
    const r = JSON.parse(window.localStorage.getItem(CHAVE));
    expect(r.observacoes).toBe('Entregar no portão 2');
    expect(r.fornecedorId).toBe('312');
  });

  test('(322f) [RN-322.02] origem que nao carrega: a tela diz, e o pedido novo segue vazio e utilizavel', async () => {
    await renderizarEm('/compras/pedidos/novo?copiar=999');
    expect(alertas()).toContain('Não foi possível carregar o pedido a copiar.');
    expect(porTestId('aviso-copia')).toBeNull();
    expect(porTestId('carregando-copia')).toBeNull();
    expect(porTestId('pedido-fornecedor').value).toBe('');
    await preencherPedidoValido();
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
  });

  test('(322g) [RN-322.03] a origem que chega antes da lista de fornecedores espera por ela (senao o fornecedor cairia como inativo)', async () => {
    let liberar;
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/fornecedores'
      ? new Promise((resolve) => { liberar = () => resolve({ data: FORNECEDORES }); })
      : getBase(url, cfg)));
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('carregando-copia')).not.toBeNull();
    expect(porTestId('aviso-copia')).toBeNull();
    await act(async () => { liberar(); });
    await esperarEfeitos();
    expect(porTestId('pedido-fornecedor').value).toBe('312');
    expect(porTestId('avisos-preenchimento')).toBeNull();
    expect(textoDe('aviso-copia')).toBe(LITERAL_COPIA);
  });
});

// ── Etapa 323 (RN-323.03/04, B130) — o IPI do cadastro do material sugerido no item ──────────────────────────────────────────
describe('Etapa 323 — IPI sugerido pelo cadastro do material', () => {
  const itemDoPost = (materialId) => chamadasPost()[0][1].itens.find((it) => it.material_id === materialId);
  // 907 tem IPI 6,5 no cadastro; 901 nao tem (null); 905 tem 0 (isento no cadastro).
  const COM_IPI = [
    { id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm', unidade: 'KG', ipi_percentual: 6.5 },
    { id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', unidade: 'KG', ipi_percentual: null },
    { id: 905, codigo: 'ALM-0905', descricao: 'Chapa Aço 5mm', unidade: 'KG', ipi_percentual: 0 },
  ];
  beforeEach(() => {
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/materiais' ? Promise.resolve({ data: COM_IPI }) : getBase(url, cfg)));
  });
  async function incluir(...ids) {
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    for (const id of ids) await clicar(porTestId(`adicionar-material-${id}`)); // eslint-disable-line no-await-in-loop
  }
  async function precos(...ids) {
    for (const id of ids) {
      digitar(porTestId(`qtd-item-${id}`), '2');
      digitar(porTestId(`valor-item-${id}`), '10');
    }
    await esperarEfeitos();
  }

  test('(323a) [RN-323.03] o item nasce com o IPI do cadastro; o sem IPI, com o IPI do pedido; o 0 do cadastro vale 0', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    await clicar(porTestId('chip-ipi_padrao-10'));
    await incluir(907, 901, 905);
    expect(textoDe('detalhes-item-907')).toContain('IPI 6,5%');
    expect(textoDe('ipi-do-cadastro-907')).toBe(' do cadastro');
    expect(textoDe('detalhes-item-901')).toContain('IPI 10%');
    expect(porTestId('ipi-do-cadastro-901')).toBeNull();
    expect(textoDe('detalhes-item-905')).toContain('IPI 0%');
    expect(porTestId('ipi-do-cadastro-905')).not.toBeNull();
    await precos(907, 901, 905);
    await submeter();
    expect([itemDoPost(907).ipi_percentual, itemDoPost(901).ipi_percentual, itemDoPost(905).ipi_percentual]).toEqual([6.5, 10, 0]);
    expect('ipi_cadastro' in itemDoPost(907)).toBe(false);
  });

  test('(323b) [RN-323.03] continua trocavel no item: o "do cadastro" some quando o IPI muda, e o POST leva o escolhido', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    await incluir(907);
    await clicar(porTestId('detalhes-item-907'));
    expect(porTestId('chip-ipi-907-6.5').getAttribute('aria-pressed')).toBe('true');
    await clicar(porTestId('chip-ipi-907-15'));
    expect(textoDe('detalhes-item-907')).toContain('IPI 15%');
    expect(porTestId('ipi-do-cadastro-907')).toBeNull();
    await precos(907);
    await submeter();
    expect(itemDoPost(907).ipi_percentual).toBe(15);
  });

  test('(323c) [RN-323.04] clicar no IPI do pedido vale para todos, inclusive os que vieram do cadastro', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    await incluir(907, 901);
    await clicar(porTestId('chip-ipi_padrao-5'));
    expect(textoDe('detalhes-item-907')).toContain('IPI 5%');
    expect(porTestId('ipi-do-cadastro-907')).toBeNull();
    await precos(907, 901);
    await submeter();
    expect([itemDoPost(907).ipi_percentual, itemDoPost(901).ipi_percentual]).toEqual([5, 5]);
  });

  test('(323d) [RN-323.03] material cadastrado na janela + Novo material com IPI: o item nasce com ele, e o cadastro leva o IPI', async () => {
    const ROTA = '/compras/materiais/cadastro';
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/aux/minhas-permissoes') {
        return Promise.resolve({ data: { perfil: 'COMPRAS', acoes: { criar_material: true, editar_material: true } } });
      }
      if (url === '/compras/materiais/aux/familias') return Promise.resolve({ data: [{ id: 3, codigo: 'CHP', nome: 'Chapas', parent_id: null }] });
      if (url === '/compras/materiais/aux/categorias') return Promise.resolve({ data: [{ nome: 'Aço carbono' }] });
      if (url === '/compras/materiais/aux/proximo-codigo') return Promise.resolve({ data: { codigo: 'CHP-012' } });
      return getBase(url, cfg);
    });
    const postBase = api.post.getMockImplementation();
    api.post.mockImplementation((url, corpo) => (url === ROTA
      ? Promise.resolve({ data: { id: 950, codigo: 'CHP-012', nome: 'CHAPA 5MM', unidade: 'KG', ipi_percentual: corpo.ipi_percentual } })
      : postBase(url, corpo)));
    const naJanela = (id) => document.body.querySelector(`[data-testid="${id}"]`);
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    await clicar(porTestId('pedido-novo-material'));
    await selecionar(naJanela('novo-material-familia'), '3');
    digitar(naJanela('novo-material-nome'), 'Chapa 5mm');
    await selecionar(naJanela('novo-material-categoria'), 'Aço carbono');
    digitar(naJanela('novo-material-ipi'), '200');
    await act(async () => { naJanela('novo-material-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperarEfeitos();
    expect(naJanela('novo-material-erro').textContent).toBe('IPI deve estar entre 0 e 100, com até 2 casas decimais.');
    expect(api.post.mock.calls.filter(([u]) => u === ROTA)).toHaveLength(0);
    digitar(naJanela('novo-material-ipi'), '3,25');
    await act(async () => { naJanela('novo-material-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperarEfeitos();
    expect(api.post.mock.calls.filter(([u]) => u === ROTA)[0][1].ipi_percentual).toBe(3.25);
    expect(textoDe('detalhes-item-950')).toContain('IPI 3,25%');
    expect(porTestId('ipi-do-cadastro-950')).not.toBeNull();
  });

  test('(323e) [RN-323.03] pre-carga da Reposicao: o item do material de mesmo id leva o IPI do cadastro', async () => {
    await renderizarEm('/compras/pedidos/novo?solicitacao=77&material=907&quantidade=6&codigo=ALM-0907');
    await esperarEfeitos();
    expect(textoDe('detalhes-item-907')).toContain('IPI 6,5%');
    expect(porTestId('ipi-do-cadastro-907')).not.toBeNull();
  });

  test('(323f) [RN-323.05] a copia de um pedido leva o IPI que o item tinha, nao o do cadastro', async () => {
    detalhe418 = { ...PEDIDO_418_DOCUMENTO, itens: [{ ...PEDIDO_418_DOCUMENTO.itens[0], material_ativo: 1 }] };
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    await esperarEfeitos();
    expect(textoDe('detalhes-item-907')).toContain('IPI 10%');
    expect(porTestId('ipi-do-cadastro-907')).toBeNull();
    await submeter();
    expect(itemDoPost(907).ipi_percentual).toBe(10);
  });
});

describe('Etapa 324 — item dividido entre destinos', () => {
  // Literais escritas aqui, e nao importadas: importar afirmaria "a tela concorda consigo mesma".
  const SETORES = [{ id: 1, nome: 'Engenharia' }, { id: 3, nome: 'Produção' }];
  const itemDoPost = () => chamadasPost()[0][1].itens.find((it) => it.material_id === 907);
  const chamadasSetores = () => api.get.mock.calls.filter(([url]) => url === '/compras/aux/setores');
  beforeEach(() => {
    const getBase = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/aux/setores' ? Promise.resolve({ data: SETORES }) : getBase(url, cfg)));
  });
  // O exemplo do Compras (03/12): 100 kg a R$ 20,00.
  async function itemDe100() {
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('busca-material'), 'CHAPA');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-907'));
    digitar(porTestId('qtd-item-907'), '100');
    digitar(porTestId('valor-item-907'), '20');
    await esperarEfeitos();
    await clicar(porTestId('detalhes-item-907'));
  }
  async function dividirComoOCliente() {
    await clicar(porTestId('dividir-item-907'));
    await selecionar(porTestId('destino-tipo-907-0'), 'os');
    await selecionar(porTestId('destino-os-907-0'), '58');
    digitar(porTestId('destino-qtd-907-0'), '40');
    await clicar(porTestId('destino-adicionar-907'));
    await selecionar(porTestId('destino-os-907-1'), '57');
    digitar(porTestId('destino-qtd-907-1'), '30');
    await clicar(porTestId('destino-adicionar-907'));
    await selecionar(porTestId('destino-tipo-907-2'), 'estoque');
    await esperarEfeitos();
  }

  test('(324a) [RN-324.04/07] o exemplo do cliente: 3 destinos, o custo de cada parte, "dividido" na linha e o POST com os destinos', async () => {
    await itemDe100();
    expect(textoDe('dividir-item-907')).toBe('Dividir entre destinos');
    await clicar(porTestId('dividir-item-907'));
    // O primeiro destino nasce com a quantidade inteira, no estoque geral (o item estava sem OS).
    expect(porTestId('destino-tipo-907-0').value).toBe('estoque');
    expect(porTestId('destino-qtd-907-0').value).toBe('100');
    expect(textoDe('divisao-situacao-907')).toBe('Distribuído: 100 KG, igual à quantidade do item.');
    await selecionar(porTestId('destino-tipo-907-0'), 'os');
    await selecionar(porTestId('destino-os-907-0'), '58');
    digitar(porTestId('destino-qtd-907-0'), '40');
    await esperarEfeitos();
    expect(textoDe('divisao-situacao-907')).toBe('Falta distribuir 60 KG.');
    await clicar(porTestId('destino-adicionar-907'));
    expect(porTestId('destino-qtd-907-1').value).toBe('60');
    await selecionar(porTestId('destino-os-907-1'), '57');
    digitar(porTestId('destino-qtd-907-1'), '30');
    await clicar(porTestId('destino-adicionar-907'));
    expect(porTestId('destino-qtd-907-2').value).toBe('30');
    await selecionar(porTestId('destino-tipo-907-2'), 'estoque');
    expect([0, 1, 2].map((i) => textoDe(`destino-custo-907-${i}`))).toEqual(['R$ 800,00', 'R$ 600,00', 'R$ 600,00']);
    expect(textoDe('divisao-situacao-907')).toBe('Distribuído: 100 KG, igual à quantidade do item.');
    expect(porTestId('os-item-907')).toBeNull();
    expect(textoDe('dividido-item-907')).toBe('dividido (3)');
    expect(porTestId('dividido-item-907').getAttribute('title')).toBe('OS OS-2026-058: 40; OS OS-2026-057: 30; Estoque geral: 30');
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect(itemDoPost().destinos).toEqual([
      { tipo: 'os', os_id: 58, setor: null, quantidade: 40 },
      { tipo: 'os', os_id: 57, setor: null, quantidade: 30 },
      { tipo: 'estoque', os_id: null, setor: null, quantidade: 30 },
    ]);
    expect(itemDoPost().os_texto).toBeNull();
  });

  test('(324b) [RN-324.02/07] soma errada, departamento vazio e estoque 2x sao recusados na tela, com a literal; departamento da lista vai no POST', async () => {
    await itemDe100();
    await dividirComoOCliente();
    digitar(porTestId('destino-qtd-907-2'), '20');
    await esperarEfeitos();
    expect(textoDe('divisao-situacao-907')).toBe('Falta distribuir 10 KG.');
    await submeter();
    expect(chamadasPost()).toHaveLength(0);
    expect(alertas()).toContain('Os destinos do item ALM-0907 somam 90 e o item tem 100: a soma dos destinos deve ser igual à quantidade do item.');
    digitar(porTestId('destino-qtd-907-2'), '35');
    await esperarEfeitos();
    expect(textoDe('divisao-situacao-907')).toBe('Os destinos passaram 5 KG da quantidade do item.');
    digitar(porTestId('destino-qtd-907-2'), '30');
    await selecionar(porTestId('destino-tipo-907-1'), 'estoque');
    await submeter();
    expect(chamadasPost()).toHaveLength(0);
    expect(alertas()).toContain('O estoque geral só pode aparecer uma vez nos destinos do item.');
    await selecionar(porTestId('destino-tipo-907-1'), 'setor');
    await submeter();
    expect(chamadasPost()).toHaveLength(0);
    expect(alertas()).toContain('Escolha o departamento do destino.');
    // A lista de departamentos veio do Compras, uma vez so.
    expect(chamadasSetores()).toHaveLength(1);
    expect([...porTestId('destino-setor-907-1').options].map((o) => o.textContent)).toEqual(['Escolha o departamento', 'Engenharia', 'Produção']);
    await selecionar(porTestId('destino-setor-907-1'), 'Produção');
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect(itemDoPost().destinos[1]).toEqual({ tipo: 'setor', os_id: null, setor: 'Produção', quantidade: 30 });
  });

  test('(324c) [RN-324.01/03] desfazer a divisao volta a OS do item; o POST sai sem destinos', async () => {
    await itemDe100();
    await dividirComoOCliente();
    // Trocar a OS do cabecalho (de Estoque para uma OS) nao mexe no item dividido: ele nao tem OS do item.
    await selecionar(porTestId('pedido-os'), '58');
    await clicar(porTestId('desfazer-divisao-907'));
    expect(porTestId('dividido-item-907')).toBeNull();
    expect(porTestId('os-item-907')).not.toBeNull();
    expect(porTestId('os-item-907').value).toBe('');
    expect(porTestId('dividir-item-907')).not.toBeNull();
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect('destinos' in itemDoPost()).toBe(false);
  });

  test('(324d) [RN-324.07] o item com OS, dividido, comeca na OS dele; trocar a OS do cabecalho nao mexe no item dividido', async () => {
    await itemDe100();
    await selecionar(porTestId('pedido-os'), '57');
    expect(porTestId('os-item-907').value).toBe('OS-2026-057');
    await clicar(porTestId('dividir-item-907'));
    expect(porTestId('destino-tipo-907-0').value).toBe('os');
    expect(porTestId('destino-os-907-0').value).toBe('57');
    await selecionar(porTestId('pedido-os'), '58');
    expect(porTestId('os-item-907')).toBeNull();
    expect(porTestId('destino-os-907-0').value).toBe('57');
    await submeter();
    expect(itemDoPost().os_texto).toBeNull();
    expect(itemDoPost().destinos).toEqual([{ tipo: 'os', os_id: 57, setor: null, quantidade: 100 }]);
  });

  test('(324e) [RN-324.03/07] a edicao abre com os destinos gravados (a OS que fechou continua, marcada) e o PUT os leva', async () => {
    detalhe418 = {
      ...PEDIDO_418,
      itens: [{
        ...PEDIDO_418.itens[0], quantidade: 9,
        destinos: [
          { tipo: 'os', os_id: 40, os_numero: 'OS-2026-040', setor: null, quantidade: 5, custo: 175 },
          { tipo: 'setor', os_id: null, os_numero: null, setor: 'Engenharia', quantidade: 4, custo: 140 },
        ],
      }],
    };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(textoDe('dividido-item-907')).toBe('dividido (2)');
    await clicar(porTestId('dividido-item-907'));
    expect(porTestId('destino-os-907-0').value).toBe('40');
    expect(porTestId('destino-os-907-0').selectedOptions[0].textContent).toBe('OS OS-2026-040 (gravada)');
    expect(porTestId('destino-setor-907-1').value).toBe('Engenharia');
    expect([0, 1].map((i) => textoDe(`destino-custo-907-${i}`))).toEqual(['R$ 175,00', 'R$ 140,00']);
    await submeter();
    expect(chamadasPut(418)).toHaveLength(1);
    expect(chamadasPut(418)[0][1].itens[0].destinos).toEqual([
      { tipo: 'os', os_id: 40, setor: null, quantidade: 5 },
      { tipo: 'setor', os_id: null, setor: 'Engenharia', quantidade: 4 },
    ]);
  });

  test('(324f) [RN-324.07] a copia leva a divisao; com uma OS que fechou, a divisao fica de fora, com aviso', async () => {
    const comDivisao = (destinos) => ({
      ...PEDIDO_418_DOCUMENTO,
      itens: [{ ...PEDIDO_418_DOCUMENTO.itens[0], material_ativo: 1, quantidade: 9, destinos }],
    });
    detalhe418 = comDivisao([
      { tipo: 'os', os_id: 58, os_numero: 'OS-2026-058', setor: null, quantidade: 6, custo: 210 },
      { tipo: 'estoque', os_id: null, os_numero: null, setor: null, quantidade: 3, custo: 105 },
    ]);
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    await esperarEfeitos();
    expect(textoDe('dividido-item-907')).toBe('dividido (2)');
    await submeter();
    expect(itemDoPost().destinos).toEqual([
      { tipo: 'os', os_id: 58, setor: null, quantidade: 6 },
      { tipo: 'estoque', os_id: null, setor: null, quantidade: 3 },
    ]);
    act(() => root.unmount());
    root = createRoot(container);
    api.post.mockClear();

    detalhe418 = comDivisao([
      { tipo: 'os', os_id: 40, os_numero: 'OS-2026-040', setor: null, quantidade: 6, custo: 210 },
      { tipo: 'estoque', os_id: null, os_numero: null, setor: null, quantidade: 3, custo: 105 },
    ]);
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    await esperarEfeitos();
    expect(porTestId('dividido-item-907')).toBeNull();
    expect(textoDe('avisos-preenchimento'))
      .toContain('A divisão do item ALM-0907 ficou de fora: a OS OS-2026-040 não está mais aberta — divida de novo.');
  });

  test('(324g) [RN-324.07] o rascunho guarda a divisao e a repoe', async () => {
    const CHAVE = 'rascunho-pedido-compra:64';
    await itemDe100();
    await dividirComoOCliente();
    await act(async () => { await new Promise((r) => setTimeout(r, 1100)); });
    const guardado = JSON.parse(window.localStorage.getItem(CHAVE));
    expect(guardado.itens[0].destinos).toEqual([
      { tipo: 'os', os_id: '58', os_numero: 'OS-2026-058', setor: '', quantidade: '40' },
      { tipo: 'os', os_id: '57', os_numero: 'OS-2026-057', setor: '', quantidade: '30' },
      { tipo: 'estoque', os_id: '', os_numero: '', setor: '', quantidade: '30' },
    ]);
    act(() => root.unmount());
    root = createRoot(container);
    await renderizarEm('/compras/pedidos/novo');
    await clicar(porTestId('rascunho-continuar'));
    expect(textoDe('dividido-item-907')).toBe('dividido (3)');
    await submeter();
    expect(itemDoPost().destinos.map((d) => d.quantidade)).toEqual([40, 30, 30]);
  });
});

// ── Etapa 329 (RN-PC.13b, RN-329.05, B133) — o pedido aprovado avisa, antes de salvar, que volta para aprovação ──────────────────
describe('Etapa 329 — o aprovado que muda valor, quantidade ou fornecedor volta para aprovação', () => {
  // Literais escritas aqui, e nao importadas: importar afirmaria "a tela concorda consigo mesma".
  const LITERAL_APROVADO = 'Este pedido está aprovado. Mudar valor, quantidade ou fornecedor faz ele voltar para aprovação.';
  const volta = (lista) => `Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou: ${lista}).`;
  const LITERAL_TOAST = 'Pedido de compra atualizado — voltou para aprovação.';

  test('(329a) [RN-329.05] o aprovado abre com a faixa e sem o aviso da volta; o pendente nao tem nenhum dos dois', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    await esperarCalculo();
    expect(textoDe('aviso-aprovado')).toBe(LITERAL_APROVADO);
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    detalhe418 = { ...PEDIDO_418, status: 'pendente' };
    await renderizarEm('/compras/pedidos/editar/418');
    digitar(porTestId('qtd-item-907'), '12');
    await esperarCalculo();
    expect(porTestId('aviso-aprovado')).toBeNull();
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
  });

  test('(329b) [RN-329.05] mudar a quantidade avisa (quantidade e valor total); voltar ao gravado tira o aviso', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    digitar(porTestId('qtd-item-907'), '12');
    await esperarCalculo();
    expect(textoDe('aviso-volta-aprovacao')).toBe(volta('a quantidade de um item e o valor total'));
    digitar(porTestId('qtd-item-907'), '9');
    await esperarCalculo();
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
  });

  test('(329c) [RN-329.05] trocar o fornecedor avisa; mudar o preco avisa pelo valor total; observacao nao avisa', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    await esperarCalculo();
    digitarTextarea(porTestId('pedido-observacoes'), 'Entregar no portão 3');
    await esperarCalculo();
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
    await selecionar(porTestId('pedido-fornecedor'), '355');
    expect(textoDe('aviso-volta-aprovacao')).toBe(volta('o fornecedor'));
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('valor-item-907'), '36');
    await esperarCalculo();
    expect(textoDe('aviso-volta-aprovacao')).toBe(volta('o valor total'));
  });

  test('(329d) [RN-329.05] escolher Pendente no select tira o aviso (decisao explicita)', async () => {
    await renderizarEm('/compras/pedidos/editar/418');
    digitar(porTestId('qtd-item-907'), '12');
    await esperarCalculo();
    expect(porTestId('aviso-volta-aprovacao')).not.toBeNull();
    await selecionar(porTestId('pedido-status'), 'pendente');
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
  });

  test('(329e) [RN-329.04/05] o toast diz que voltou quando o servidor responde voltou_para_aprovacao; senao, o de sempre', async () => {
    api.put.mockImplementation(() => Promise.resolve({ data: { id: 418, numero: 'PC-2026-418', status: 'pendente', voltou_para_aprovacao: true } }));
    await renderizarEm('/compras/pedidos/editar/418');
    digitar(porTestId('qtd-item-907'), '12');
    await esperarCalculo();
    await submeter();
    expect(chamadasPut(418)).toHaveLength(1);
    expect(chamadasPut(418)[0][1].status).toBe('aprovado');
    expect(toast.success).toHaveBeenLastCalledWith(LITERAL_TOAST);

    api.put.mockImplementation(() => Promise.resolve({ data: { id: 418, numero: 'PC-2026-418', status: 'aprovado', voltou_para_aprovacao: false } }));
    act(() => root.unmount());
    root = createRoot(container);
    await renderizarEm('/compras/pedidos/editar/418');
    await submeter();
    expect(toast.success).toHaveBeenLastCalledWith('Pedido de compra atualizado');
  });
});

// ── Etapa 330 (RN-PC.19, RN-330.06 a 08, B134) — unidade de compra (kg, pç, m), preço na unidade e peso total ─────────────────────
describe('Etapa 330 — unidade de compra e peso total do item', () => {
  // Literais escritas aqui, e nao importadas: importar afirmaria "a tela concorda consigo mesma".
  const semPeso = (codigos) => `Itens sem peso: ${codigos} — informe o peso total (kg) de cada item.`;
  const volta = (lista) => `Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou: ${lista}).`;
  const comMateriais = (lista) => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, opcoes) => (url === '/compras/materiais' ? Promise.resolve({ data: lista }) : anterior(url, opcoes)));
  };
  const opcoesDe = (id) => [...porTestId(id).querySelectorAll('option')].map((o) => o.textContent);

  test('(330a) [RN-330.07] material em UN nasce em pç; sem peso avisa e recusa sem chamar o servidor; com peso manda unidade e peso', async () => {
    comMateriais([{ id: 930, codigo: 'PAR-930', descricao: 'Parafuso M10', unidade: 'UN' }]);
    await renderizarEm('/compras/pedidos/novo');
    await selecionar(porTestId('pedido-fornecedor'), '312');
    digitar(porTestId('busca-material'), 'PAR');
    await clicar(porTestId('botao-buscar-material'));
    await clicar(porTestId('adicionar-material-930'));
    expect(porTestId('unidade-compra-item-930').value).toBe('pc');
    expect(opcoesDe('unidade-compra-item-930')).toEqual(['kg', 'pç', 'm']);
    expect(textoDe('aviso-itens-sem-peso')).toBe(semPeso('PAR-930'));
    digitar(porTestId('qtd-item-930'), '40');
    digitar(porTestId('valor-item-930'), '2');
    await esperarEfeitos();
    await submeter();
    expect(chamadasPost()).toHaveLength(0);
    expect(alertas()).toContain(semPeso('PAR-930'));
    digitar(porTestId('peso-total-item-930'), '1.6');
    await esperarEfeitos();
    expect(porTestId('aviso-itens-sem-peso')).toBeNull();
    await submeter();
    expect(chamadasPost()).toHaveLength(1);
    expect(chamadasPost()[0][1].itens[0]).toMatchObject({ quantidade: 40, valor_unitario: 2, unidade_compra: 'pc', peso_total: 1.6 });
  });

  test('(330b) [RN-330.07] kg: o peso é a quantidade, travado; trocar para m exige o peso', async () => {
    await renderizarEm('/compras/pedidos/novo');
    await preencherPedidoValido();
    expect(porTestId('unidade-compra-item-907').value).toBe('kg');
    expect(porTestId('peso-total-item-907').value).toBe('4');
    expect(porTestId('peso-total-item-907').disabled).toBe(true);
    expect(porTestId('aviso-itens-sem-peso')).toBeNull();
    await selecionar(porTestId('unidade-compra-item-907'), 'm');
    expect(porTestId('peso-total-item-907').disabled).toBe(false);
    expect(textoDe('aviso-itens-sem-peso')).toBe(semPeso('ALM-0907'));
    digitar(porTestId('peso-total-item-907'), '7.5');
    await esperarEfeitos();
    await submeter();
    expect(chamadasPost()[0][1].itens[0]).toMatchObject({ quantidade: 4, unidade_compra: 'm', peso_total: 7.5 });
  });

  test('(330c) [RN-330.07] pedido antigo: a linha sem unidade de compra mostra a unidade antiga e salva sem peso', async () => {
    detalhe418 = { ...PEDIDO_418, status: 'pendente' };
    await renderizarEm('/compras/pedidos/editar/418');
    expect(porTestId('unidade-compra-item-907').value).toBe('');
    expect(opcoesDe('unidade-compra-item-907')).toEqual(['KG (antiga)', 'kg', 'pç', 'm']);
    expect(porTestId('peso-total-item-907').placeholder).toBe('opcional');
    expect(porTestId('aviso-itens-sem-peso')).toBeNull();
    await submeter();
    expect(chamadasPut(418)).toHaveLength(1);
    expect(chamadasPut(418)[0][1].itens[0]).toMatchObject({ unidade_compra: null, peso_total: '' });
  });

  test('(330d) [RN-330.06] no aprovado, trocar a unidade de compra avisa a volta pela quantidade', async () => {
    detalhe418 = { ...PEDIDO_418, itens: [{ ...PEDIDO_418.itens[0], unidade_compra: 'pc', peso_total: 30 }] };
    await renderizarEm('/compras/pedidos/editar/418');
    await esperarCalculo();
    expect(porTestId('unidade-compra-item-907').value).toBe('pc');
    expect(porTestId('peso-total-item-907').value).toBe('30');
    expect(porTestId('aviso-volta-aprovacao')).toBeNull();
    await selecionar(porTestId('unidade-compra-item-907'), 'kg');
    await esperarCalculo();
    expect(textoDe('aviso-volta-aprovacao')).toBe(volta('a quantidade de um item'));
  });

  test('(330e) [RN-330.08] a cópia leva unidade e peso; a linha antiga copiada ganha a unidade do material e passa a exigir o peso', async () => {
    detalhe418 = { ...PEDIDO_418, itens: [
      { ...PEDIDO_418.itens[0], unidade_compra: 'm', peso_total: 12 },
      { ...PEDIDO_418.itens[0], id: 4182, material_id: 901, codigo: 'ALM-0901', descricao: 'Chapa Aço 2mm', unidade: 'UN' },
    ] };
    await renderizarEm('/compras/pedidos/novo?copiar=418');
    expect(porTestId('unidade-compra-item-907').value).toBe('m');
    expect(porTestId('peso-total-item-907').value).toBe('12');
    expect(porTestId('unidade-compra-item-901').value).toBe('pc');
    expect(textoDe('aviso-itens-sem-peso')).toBe(semPeso('ALM-0901'));
  });
});
