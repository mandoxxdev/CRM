/**
 * Etapa 39, Tasks 2 e 3 — a aba "Pedidos de Compra" do modulo Compras.
 *
 * O COMPONENTE NUNCA TEVE ARQUIVO DE TESTE, e "nao tem teste" e ENGANOSO como cobertura:
 * `compras/PedidoCompraForm.test.js` renderiza `AppRoutes` e ja exercita esta aba em dois
 * cenarios (a lixeira e a exportacao). Quem ler "nao tem teste" vai supor que pode mudar a aba
 * livremente. Nao pode — rode os dois arquivos.
 *
 * ⚠️ ESTE ARQUIVO **NAO** SETA `process.env.TZ`, de proposito. `client/jest.globalSetup.js` ja
 * fixa `America/Sao_Paulo` ANTES de o Jest forkar os workers, e registra a medicao de que a
 * atribuicao em runtime e **no-op** quando o processo ja tem TZ (achado A1 da Etapa 22). O que
 * este arquivo faz e AFIRMAR o fuso, num controle positivo: sem ele, um worker em UTC deixaria o
 * cenario (a) verde com o bug no lugar.
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false src/components/Compras.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import api from '../services/api';
import { toast } from 'react-toastify';
import { exportToExcel } from '../utils/exportExcel';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
  ToastContainer: () => null,
}));
// `App.js` importa ~150 páginas por `./routes/lazyModules`, todas via `React.lazy`. Stubar o
// módulo com um Proxy é o que torna a árvore de rotas inteira montável num teste: a tela que ESTE
// arquivo exercita vem REAL (é o ponto), o `Layout` vira um `<Outlet/>` nu e todo o resto vira
// uma caixa vazia. Molde: `compras/PedidoCompraForm.test.js`.
jest.mock('../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet } = require('react-router-dom');
  const reais = {
    Compras: require('./Compras').default,
    PedidoCompraForm: require('./compras/PedidoCompraForm').default,
    // Etapa 304: a tela de comparacao vem REAL — o (304d) entra pela aba e confere a tela montada pela rota.
    CompararCotacoes: require('./compras/CompararCotacoes').default,
    // Etapa 367: a tela dos pedidos de cotacao vem REAL — o (367g) entra pelo botao da aba e confere a rota do App.js.
    PedidosDeCotacao: require('./compras/PedidosDeCotacao').default,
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
jest.mock('../components/ProtectedModuleRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../components/ProtectedModuleConfigRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../components/ProtectedAlmoxConfigRoute', () => ({
  __esModule: true, default: ({ children }) => children,
}));
jest.mock('../components/almoxarifado/RequisicoesMaterialContext', () => ({
  RequisicoesMaterialProvider: ({ children }) => children,
  useRequisicoesMaterial: () => ({}),
}));
jest.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 64, nome: 'Comprador Teste' }, loading: false }),
}));

// Pedido 419: previsao NO PASSADO de proposito — e o caso que a Etapa 39 existe para mostrar, e
// o 418 de `PedidoCompraForm.test.js` tem previsao futura (por isso nada la cai).
const PEDIDO_419_NO_PRAZO = {
  id: 419, numero: 'PC-2026-419', fornecedor_nome: 'Aços Vale Ltda', valor_total: 315,
  data_pedido: '2026-09-10', previsao_entrega: '2026-09-16', status: 'aprovado',
  atrasado: 0, dias_atraso: null,
};

// Etapa 39 (RN-D01, metade positiva do (b)): `created_at` e DATETIME do SQLite ('AAAA-MM-DD
// HH:MM:SS'), e e o UNICO valor com hora que passa por `formatDate` nesta tela (Compras.js:180,
// coluna 'Cadastrado em' da EXPORTACAO de fornecedores). Sem a hora aqui, a metade positiva do
// (b) mediria o ramo do '-' de novo.
//
// A segunda linha (`21:40`) e de proposito: as 21:40 locais o instante UTC ja e o DIA SEGUINTE,
// entao ela e a que separa "cortar 10 caracteres" de "converter fuso".
// **Etapa 170 (B1080): a premissa acima estava errada** — o `created_at` gravado JA E UTC
// (`CURRENT_TIMESTAMP`): '2026-09-10 21:40:00' sao 18h40 de Brasilia, o mesmo dia, e as duas regras
// concordam aqui. O caso que as separa e o das 0h-3h UTC (21h-meia-noite em Brasilia), coberto em
// `datasDoChatDeComprasEDoAlmoxarifadoNoDiaLocal.test.js` — e "cortar" era o ERRADO.
const FORNECEDORES_E39 = [
  { id: 355, razao_social: 'Parafusos Sul', status: 'ativo', created_at: '2026-09-16 10:33:00' },
  { id: 312, razao_social: 'Aços Vale Ltda', status: 'ativo', created_at: '2026-09-10 21:40:00' },
];

// Etapa 39 (T3) — pedidos ATRASADOS, como a rota passou a devolve-los na T1 (`437aed2`):
// `atrasado` e 0|1 (numero, nunca boolean) e `dias_atraso` e inteiro positivo ou `null`.
const PEDIDO_420_ATRASADO_3 = {
  id: 420, numero: 'PC-2026-420', fornecedor_nome: 'Parafusos Sul', valor_total: 90,
  data_pedido: '2026-09-10', previsao_entrega: '2026-09-25', status: 'pendente',
  atrasado: 1, dias_atraso: 3,
};
const PEDIDO_421_ATRASADO_1 = { ...PEDIDO_420_ATRASADO_3, id: 421, numero: 'PC-2026-421', dias_atraso: 1 };
// Itens do 420, para o export (uma linha por ITEM — contrato do F6 da 38).
const ITENS_420 = [{
  id: 4201, material_id: 907, codigo: 'ALM-0907', descricao: 'Chapa Aço 3mm',
  unidade: 'KG', quantidade: 3, valor_unitario: 30, quantidade_recebida: 0,
}];

// Etapa 41 (RN-F14) — cotacoes como `GET /compras/cotacoes` passou a devolve-las na T2: a lista
// traz `pedido_id`/`pedido_numero` (LEFT JOIN em `pedidos_compra`), nunca os itens. Ids 770/771/772
// (cotacoes) e 650 (pedido gerado) — fora do conjunto ocupado pelas outras suites.
//   770: aprovada, sem pedido  → e a UNICA que ganha o botao "Gerar pedido"
//   771: aprovada, JA convertida (pedido 650) → link para a edicao do pedido, sem botao
//   772: rejeitada, sem pedido → sem botao (RN-F09 na tela: `rejeitado`/`cancelado` nao geram)
const COTACOES_E41 = [
  { id: 770, numero: 'COT-2026-770', fornecedor_nome: 'Aços Vale Ltda', valor_total: 27, data_cotacao: '2026-09-20', validade: '2026-10-20', status: 'aprovado', pedido_id: null, pedido_numero: null },
  { id: 771, numero: 'COT-2026-771', fornecedor_nome: 'Parafusos Sul', valor_total: 90, data_cotacao: '2026-09-18', validade: null, status: 'aprovado', pedido_id: 650, pedido_numero: 'PC-2026-650' },
  { id: 772, numero: 'COT-2026-772', fornecedor_nome: 'Parafusos Sul', valor_total: 1, data_cotacao: '2026-09-18', validade: null, status: 'rejeitado', pedido_id: null, pedido_numero: null },
];

let container; let root; let pedidosDoBanco; let fornecedoresDoBanco; let itensDoBanco; let cotacoesDoBanco;
// Etapa 100: campos que SO o detalhe (GET /compras/pedidos/:id) traz — `totais` nao vem na lista.
let extrasDoDetalhe;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  pedidosDoBanco = [];
  fornecedoresDoBanco = FORNECEDORES_E39;
  itensDoBanco = {};
  extrasDoDetalhe = {};
  cotacoesDoBanco = [];
  // Etapa 41: o unico POST que esta aba faz e a conversao (`…/gerar-pedido`, T2). Resolve com o
  // pedido gerado (`obterPedido` devolve `{ id, numero, … }`); qualquer outra URL REJEITA, pela
  // mesma razao do fallback do `api.get` abaixo.
  api.post.mockImplementation((url) => (url.endsWith('/gerar-pedido')
    ? Promise.resolve({ data: { id: 650, numero: 'PC-2026-650' } })
    : Promise.reject(new Error(`POST inesperado: ${url}`))));
  // Implementação aqui e não na fábrica do `jest.mock`: o `resetMocks` do react-scripts apaga
  // implementações entre cenários.
  //
  // O fallback REJEITA (convenção do almoxarifado): um fallback que resolvesse com `{ data: [] }`
  // deixaria a suíte cega — URL escrita errada devolveria lista vazia em silêncio e o cenário
  // mediria o `catch` da tela achando que mediu a tela.
  api.get.mockImplementation((url) => {
    if (url === '/compras/fornecedores') return Promise.resolve({ data: fornecedoresDoBanco });
    if (url === '/compras/pedidos') return Promise.resolve({ data: pedidosDoBanco });
    if (url === '/compras/cotacoes') return Promise.resolve({ data: cotacoesDoBanco });
    // Igualdade ANTES da regex (molde de `compras/PedidoCompraForm.test.js:177-182`):
    // `/compras/pedidos` e PREFIXO de `/compras/pedidos/:id`. A exportacao faz 1 GET por pedido
    // desde o F6 da 38 (`ba6278e`) — sem este ramo o fallback REJEITA e os cenarios de export
    // mediriam o `catch` da tela (itens = []), nao a tela.
    if (/^\/compras\/pedidos\/\d+$/.test(url)) {
      const id = Number(url.split('/').pop());
      const daLista = pedidosDoBanco.find((p) => p.id === id) || { id };
      return Promise.resolve({ data: { ...daLista, itens: itensDoBanco[id] || [], ...(extrasDoDetalhe[id] || {}) } });
    }
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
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
// Trocar de aba DENTRO do mesmo cenário exige raiz nova, e isso foi MEDIDO: um segundo
// `root.render` com outro `initialEntries` NÃO muda de rota — `MemoryRouter` só lê
// `initialEntries` na montagem, então a segunda renderização continuava na aba Pedidos (o
// cenário (b) exportou as linhas de PEDIDO achando que exportava fornecedores). Desmontar e
// recriar a raiz é o que dá um histórico novo.
async function remontarEm(rota) {
  await act(async () => { root.unmount(); });
  container.remove();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await renderizarEm(rota);
}
async function clicar(el) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  });
  await esperarEfeitos();
}

// NBSP → espaço: `Intl.NumberFormat('pt-BR', { style: 'currency' })` separa `R$` do número com
// espaço inquebrável. Toda asserção de literal passa por aqui.
const texto = () => container.textContent.replace(/ /g, ' ');
const celulasDaLinha = (i = 0) => [
  ...container.querySelectorAll('table.data-table tbody tr')[i].querySelectorAll('td'),
];
const botaoPorTexto = (t) => [...container.querySelectorAll('button')]
  .find((b) => b.textContent.trim().includes(t));
// O checkbox mora DENTRO do `<label>` (nao ha `htmlFor`/`id`), entao o rotulo e o caminho ate ele.
// Devolve `null` quando nao existe — de proposito: o RED do cenario (f) tem de ser "clicar em
// null", visivel, e nao um seletor que silenciosamente acha outra coisa.
const checkboxPorRotulo = (t) => {
  const rotulo = [...container.querySelectorAll('label')].find((l) => l.textContent.includes(t));
  return rotulo ? rotulo.querySelector('input[type="checkbox"]') : null;
};
const chamadasDePedidos = () => api.get.mock.calls.filter((c) => c[0] === '/compras/pedidos');

// ── (a) RN-D01 a data exibida e a do banco, nao a do fuso ─────────────────────────────────────
//
// O DEFEITO ESCAPADO DA ETAPA 38: `formatDate` era `new Date(date).toLocaleDateString('pt-BR')`.
// `new Date('2026-09-16')` e meia-noite **UTC**; renderizada no fuso local (-03) vira o dia
// ANTERIOR. RED medido contra o codigo velho: `Expected substring: "16/09/2026"` e o DOM trazendo
// `15/09/2026`.
test('(a) a data exibida e a do banco, nao a do fuso', async () => {
  // CONTROLE POSITIVO PRIMEIRO — se esta linha cair, o resto do cenario nao prova nada: quer
  // dizer que "o fuso do processo nao e -03" (o `client/jest.globalSetup.js` deveria ter fixado
  // America/Sao_Paulo antes de forkar os workers). Um worker em UTC deixaria as quatro assercoes
  // abaixo VERDES com o bug no lugar — e e por isso que esta linha vem primeiro, nao depois.
  expect(new Date('2026-09-16').toLocaleDateString('pt-BR')).toBe('15/09/2026');
  pedidosDoBanco = [PEDIDO_419_NO_PRAZO];

  await renderizarEm('/compras/pedidos');

  expect(texto()).toContain('16/09/2026'); // previsao_entrega
  expect(texto()).toContain('10/09/2026'); // data_pedido
  expect(texto()).not.toContain('15/09/2026');
  expect(texto()).not.toContain('09/09/2026');
}, 10000);

// ── (b) RN-D01 valores fora do contrato mostram '-'; valor com hora vira os 10 primeiros ──────
test('(b) previsao null e data vazia mostram "-", e o valor com hora vira DD/MM/AAAA', async () => {
  pedidosDoBanco = [{ ...PEDIDO_419_NO_PRAZO, previsao_entrega: null, data_pedido: '' }];

  await renderizarEm('/compras/pedidos');

  // Colunas da aba Pedidos: Número | Fornecedor | Valor Total | Data Pedido | Previsão | Status | Ações
  const cels = celulasDaLinha(0);
  expect(cels[0].textContent).toContain('PC-2026-419'); // ancora: a linha e a do pedido, nao o "no-data"
  expect(cels[3].textContent).toBe('-'); // data_pedido: ''
  expect(cels[4].textContent).toBe('-'); // previsao_entrega: null

  // METADE POSITIVA, no MESMO cenario: `created_at` tem HORA, e `formatDate` tem de cortar os 10
  // primeiros caracteres — sem converter fuso. (Etapa 170, B1080: estava errado — o `created_at` e
  // UTC e a coluna passou a sair no dia de Brasilia do instante; as duas linhas abaixo dao o mesmo
  // dia nas duas regras, por isso a asercao nao mudou.) A tabela de fornecedores NAO renderiza
  // `created_at` (medido: as colunas sao Razão Social/CNPJ/Contato/Email/Telefone/Status/Ações);
  // a UNICA chamada de `formatDate` com DATETIME nesta tela e a coluna 'Cadastrado em' da
  // EXPORTACAO (`Compras.js`, `handleExportExcel`). Por isso a metade positiva exporta.
  await remontarEm('/compras/fornecedores');
  await clicar(botaoPorTexto('Exportar Excel'));

  expect(exportToExcel).toHaveBeenCalledTimes(1);
  const [linhas] = exportToExcel.mock.calls[0];
  expect(linhas).toHaveLength(2);
  expect(linhas[0]['Cadastrado em']).toBe('16/09/2026'); // '2026-09-16 10:33:00'
  // 21:40 locais ja e 2026-09-11 em UTC: esta linha separa "cortar 10 caracteres" de "converter fuso".
  // (Etapa 170: errado — o valor JA E UTC, 18h40 de Brasilia; nao separa. Ver o comentario de FORNECEDORES_E39.)
  expect(linhas[1]['Cadastrado em']).toBe('10/09/2026'); // '2026-09-10 21:40:00'
}, 10000);

// ── (c) RN-D07 pedido com dias_atraso 3 mostra "Atrasado ha 3 dias" ───────────────────────────
//
// A literal do contrato e `Atrasado há N dia(s)` RESOLVIDA: o parenteses e notacao do contrato,
// nunca texto de tela.
test('(c) pedido com dias_atraso 3 mostra "Atrasado ha 3 dias" na celula da previsao', async () => {
  pedidosDoBanco = [PEDIDO_420_ATRASADO_3];

  await renderizarEm('/compras/pedidos');

  expect(texto()).toContain('Atrasado há 3 dias');
  // e a data continua na MESMA celula (o badge nao SUBSTITUI a previsao — a informacao e SOBRE
  // ela; trocar uma pela outra tiraria do comprador o dado que ele usa para cobrar o fornecedor):
  expect(texto()).toContain('25/09/2026');
  const cels = celulasDaLinha(0);
  expect(cels[4].textContent).toContain('25/09/2026');
  expect(cels[4].textContent).toContain('Atrasado há 3 dias');
}, 10000);

// ── (d) RN-D07 singular ───────────────────────────────────────────────────────────────────────
test('(d) dias_atraso 1 mostra "Atrasado ha 1 dia" (singular), e nunca a literal com parenteses', async () => {
  pedidosDoBanco = [PEDIDO_421_ATRASADO_1];

  await renderizarEm('/compras/pedidos');

  expect(texto()).toContain('Atrasado há 1 dia');
  expect(texto()).not.toContain('Atrasado há 1 dias');
  expect(texto()).not.toContain('dia(s)'); // a literal e RESOLVIDA, nao copiada do contrato
}, 10000);

// ── (e) RN-D07 metade positiva de (c)/(d): no prazo nao mostra a frase ────────────────────────
//
// Nasce VERDE (a frase nao existia em lugar nenhum antes desta task) — e e exatamente por isso
// que nao basta sozinha: sem (c)/(d) ela ficaria verde com a feature inteira ausente.
test('(e) pedido no prazo NAO mostra a frase de atraso', async () => {
  pedidosDoBanco = [PEDIDO_419_NO_PRAZO]; // atrasado: 0, dias_atraso: null

  await renderizarEm('/compras/pedidos');

  expect(texto()).toContain('PC-2026-419'); // ancora: a linha do pedido esta na tela
  expect(texto()).not.toContain('Atrasado há');
  expect(texto()).not.toContain('null');
}, 10000);

// ── (f) RN-D07 o checkbox "So atrasados" manda `atrasados=1` — e so quando marcado ────────────
test('(f) marcar "So atrasados" dispara UMA listagem com atrasados=1; desmarcar dispara outra SEM a chave', async () => {
  pedidosDoBanco = [PEDIDO_420_ATRASADO_3];

  await renderizarEm('/compras/pedidos');

  const antes = chamadasDePedidos().length; // 1: a listagem da montagem
  expect(antes).toBe(1);
  expect('atrasados' in chamadasDePedidos()[0][1].params).toBe(false);

  await clicar(checkboxPorRotulo('Só atrasados'));

  const chamadas = chamadasDePedidos();
  expect(chamadas).toHaveLength(antes + 1); // UMA a mais, nao duas
  expect(chamadas[antes][1].params.atrasados).toBe(1);

  await clicar(checkboxPorRotulo('Só atrasados'));

  const depois = chamadasDePedidos();
  expect(depois).toHaveLength(antes + 2);
  // A chave NAO viaja com `0`: o servidor so liga com a string '1', entao `atrasados=0` seria
  // ruido de contrato viajando em toda listagem.
  expect('atrasados' in depois[antes + 1][1].params).toBe(false);
}, 10000);

// ── (g) RN-D07 o checkbox e CONDICIONAL a aba Pedidos ─────────────────────────────────────────
//
// O `<div className="filters">` e renderizado FORA do switch de abas e e COMPARTILHADO pelas
// tres: um controle incondicional apareceria na aba de Fornecedores fazendo NADA.
test('(g) na aba Fornecedores o checkbox nao existe, e a chave nunca viaja para a rota dela', async () => {
  await renderizarEm('/compras/fornecedores');

  expect(texto()).toContain('Parafusos Sul'); // ancora: a aba carregou de verdade
  expect(texto()).not.toContain('Só atrasados');
  expect(container.querySelector('input[type="checkbox"]')).toBeNull();

  const f = api.get.mock.calls.filter((c) => c[0] === '/compras/fornecedores');
  expect(f.length).toBeGreaterThan(0);
  f.forEach((c) => expect('atrasados' in c[1].params).toBe(false));
}, 10000);

// ── (h) RN-D02/RN-D08 o Excel leva a data do banco e as duas colunas novas ────────────────────
test('(h) o Excel exportado leva a data do banco e as colunas Atrasado/Dias de atraso NO FIM', async () => {
  pedidosDoBanco = [PEDIDO_420_ATRASADO_3];
  itensDoBanco[420] = ITENS_420;

  await renderizarEm('/compras/pedidos');
  await clicar(botaoPorTexto('Exportar Excel'));

  expect(exportToExcel).toHaveBeenCalledTimes(1);
  const [linhas, arquivo] = exportToExcel.mock.calls[0];
  expect(arquivo).toBe('pedidos_compra');
  expect(linhas).toHaveLength(1);
  expect(linhas[0]['Data']).toBe('10/09/2026');             // RN-D02: NAO 09/09/2026
  expect(linhas[0]['Previsão Entrega']).toBe('25/09/2026'); //         NAO 24/09/2026
  expect(linhas[0]['Atrasado']).toBe('Sim');
  expect(linhas[0]['Dias de atraso']).toBe(3);
  expect(typeof linhas[0]['Dias de atraso']).toBe('number'); // numero, nao '3': a planilha soma
  // AS 11 COLUNAS DA ETAPA 38 CONTINUAM IDENTICAS (e a assercao que protege o cenario (p) de
  // `compras/PedidoCompraForm.test.js:785` de cair por causa desta task):
  expect(linhas[0]['Código']).toBe('ALM-0907');
  expect(linhas[0]['Quantidade']).toBe(3);
  expect(linhas[0]['Valor Unitário']).toBe(30);
  expect(Object.keys(linhas[0])).toEqual([
    'Número', 'Fornecedor', 'Código', 'Descrição', 'Unidade', 'Quantidade', 'Valor Unitário',
    'Valor Total', 'Status', 'Data', 'Previsão Entrega', 'Atrasado', 'Dias de atraso',
    'IPI %', 'Frete', 'ICMS-ST', 'Desconto', 'OS', 'OS do item', 'Itens', 'Itens completos', 'Recebido',
    'Recebido do item', 'Falta do item',
  ]); // ORDEM congelada: as duas da Etapa 39, as quatro da Etapa 100 (RN-100.08), a OS da 171, a OS do item da 193, as tres do recebido da 378 e as duas do item da 380, NO FIM
  expect(linhas[0]['OS']).toBe(''); // pedido de estoque: '' e nao null/'-' (mesma razao do (i))
}, 10000);

// ── RN-100.08 (Etapa 100, G13) o Excel leva IPI % da linha e os encargos do cabeçalho, como NÚMERO ──
test('(r100) o Excel leva "IPI %" por item e Frete/ICMS-ST/Desconto do pedido — números, repetidos por linha', async () => {
  // `totais` vem SÓ do GET /compras/pedidos/:id — a lista não o traz (revisão final, achado 5: com
  // `totais` na linha da lista, uma tela que lesse `pedido.totais` passaria aqui).
  pedidosDoBanco = [PEDIDO_420_ATRASADO_3];
  extrasDoDetalhe[420] = { totais: { valor_frete: 45.9, total_icms_st: 8.25, total_desconto: 10 } };
  itensDoBanco[420] = [
    { ...ITENS_420[0], ipi_percentual: 12 },
    { ...ITENS_420[0], id: 4202, codigo: 'ALM-0908', ipi_percentual: null },
  ];

  await renderizarEm('/compras/pedidos');
  await clicar(botaoPorTexto('Exportar Excel'));

  const [linhas] = exportToExcel.mock.calls[0];
  expect(linhas).toHaveLength(2);
  expect(linhas[0]['IPI %']).toBe(12);
  expect(linhas[1]['IPI %']).toBe(0); // nulo no banco = 0, nunca vazio (a importacao leria "sem IPI" igual)
  for (const l of linhas) {
    expect(l['Frete']).toBe(45.9);
    expect(l['ICMS-ST']).toBe(8.25);
    expect(l['Desconto']).toBe(10);
  }
}, 10000);

// ── (i) RN-D08 metade negativa do (h): no prazo exporta "Nao" e a coluna de dias VAZIA ────────
test('(i) pedido no prazo exporta "Nao" e a coluna de dias vazia (nunca 0, nunca "-")', async () => {
  pedidosDoBanco = [PEDIDO_419_NO_PRAZO]; // dias_atraso: null

  await renderizarEm('/compras/pedidos');
  await clicar(botaoPorTexto('Exportar Excel'));

  expect(exportToExcel).toHaveBeenCalledTimes(1);
  const [linhas] = exportToExcel.mock.calls[0];
  expect(linhas).toHaveLength(1);
  expect(linhas[0]['Atrasado']).toBe('Não');
  // `''` e nao `null`/`0`/`'-'`: `null` sai como celula com a palavra em alguns leitores, `0`
  // mente ("zero dias de atraso" e diferente de "nao esta atrasado") e `'-'` quebraria a coluna
  // como numerica para quem filtrar a planilha.
  expect(linhas[0]['Dias de atraso']).toBe('');
}, 10000);

// ── Etapa 378 (B1878, B1879) "Falta receber" e as colunas do recebido no Excel ─────────────────────────────────────────────
// O filtro e do SERVIDOR (`?falta_receber=1`, comprasPedidoFaltaReceber.api.test.js), como o "Só atrasados": a tela so manda a chave.
test('(378a) marcar "Falta receber" manda falta_receber=1 (so quando marcado) e soma com o Só atrasados', async () => {
  pedidosDoBanco = [PEDIDO_420_ATRASADO_3];

  await renderizarEm('/compras/pedidos');
  expect('falta_receber' in chamadasDePedidos()[0][1].params).toBe(false);

  await clicar(checkboxPorRotulo('Falta receber'));
  let chamadas = chamadasDePedidos();
  expect(chamadas).toHaveLength(2);
  expect(chamadas[1][1].params.falta_receber).toBe(1);
  expect('atrasados' in chamadas[1][1].params).toBe(false);

  await clicar(checkboxPorRotulo('Só atrasados'));
  chamadas = chamadasDePedidos();
  expect(chamadas[2][1].params).toMatchObject({ atrasados: 1, falta_receber: 1 });

  await clicar(checkboxPorRotulo('Falta receber'));
  chamadas = chamadasDePedidos();
  expect('falta_receber' in chamadas[3][1].params).toBe(false);
  expect(chamadas[3][1].params.atrasados).toBe(1);
}, 10000);

test('(378b) a caixa "Falta receber" so existe na aba Pedidos', async () => {
  await renderizarEm('/compras/fornecedores');
  expect(texto()).toContain('Parafusos Sul');
  expect(texto()).not.toContain('Falta receber');
}, 10000);

test('(378c) o Excel leva Itens, Itens completos e Recebido no fim, repetidos por linha do pedido; sem resumo, vazios e "-"', async () => {
  pedidosDoBanco = [
    { ...PEDIDO_420_ATRASADO_3, recebido: { itens: 2, completos: 1, em_parte: 1, pedido: 100, recebido: 40, unidade: 'kg' } },
    { ...PEDIDO_421_ATRASADO_1, recebido: { itens: 3, completos: 1, em_parte: 0, pedido: null, recebido: null, unidade: null } },
    { ...PEDIDO_419_NO_PRAZO },
  ];
  itensDoBanco[420] = [ITENS_420[0], { ...ITENS_420[0], id: 4202, codigo: 'ALM-0908' }];

  await renderizarEm('/compras/pedidos');
  await clicar(botaoPorTexto('Exportar Excel'));

  const [linhas] = exportToExcel.mock.calls[0];
  expect(linhas.map((l) => [l['Número'], l['Itens'], l['Itens completos'], l['Recebido']])).toEqual([
    ['PC-2026-420', 2, 1, '40 de 100 kg'],
    ['PC-2026-420', 2, 1, '40 de 100 kg'],
    ['PC-2026-421', 3, 1, '1 de 3 itens'],
    ['PC-2026-419', '', '', '-'],
  ]);
}, 10000);

// Etapa 380 (continuacao 2, RN-380.04, B1914): o recebido e o que falta de CADA item, no fim, como numero. Linha sem material (frete,
// servico) e pedido sem item: vazias (nunca 0). O que passa do pedido nao deixa a falta negativa.
test('(380a) o Excel leva Recebido do item e Falta do item por linha, como numero; sem material ou sem item, vazias', async () => {
  pedidosDoBanco = [{ ...PEDIDO_420_ATRASADO_3 }, { ...PEDIDO_419_NO_PRAZO }];
  itensDoBanco[420] = [
    { ...ITENS_420[0], quantidade: 3, quantidade_recebida: 1.25 },
    { ...ITENS_420[0], id: 4202, codigo: 'ALM-0908', quantidade: 10, quantidade_recebida: 10 },
    { ...ITENS_420[0], id: 4203, codigo: 'ALM-0909', quantidade: 2, quantidade_recebida: 2.5 },
    { ...ITENS_420[0], id: 4204, material_id: null, codigo: '', descricao: 'Frete', quantidade: 1, quantidade_recebida: 0 },
    { ...ITENS_420[0], id: 4205, codigo: 'ALM-0910', quantidade: 1 / 3, quantidade_recebida: null },
  ];

  await renderizarEm('/compras/pedidos');
  await clicar(botaoPorTexto('Exportar Excel'));

  const [linhas] = exportToExcel.mock.calls[0];
  expect(linhas.map((l) => [l['Código'], l['Recebido do item'], l['Falta do item']])).toEqual([
    ['ALM-0907', 1.25, 1.75],
    ['ALM-0908', 10, 0],
    ['ALM-0909', 2.5, 0],
    ['', '', ''],
    ['ALM-0910', 0, 0.333],
    ['', '', ''], // o pedido 419 sem item
  ]);
}, 10000);

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Etapa 41, Task 4 — a aba Cotacoes ganha a coluna Pedido e o botao "Gerar pedido" (RN-F14).
//
// A conversao e do SERVIDOR (design D5): a tela so faz o POST e vai para a edicao do pedido
// gerado, onde o comprador confere datas e previsao. O botao e CONDICIONAL — some quando a
// cotacao ja tem `pedido_id` (RN-F10 na tela) e quando o status e `rejeitado`/`cancelado`
// (RN-F09) — e nao tem `window.confirm` (decisao M6 da Fase 2: a acao e reversivel pela lixeira
// do pedido, que LIBERA a cotacao — RN-F12).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

// ── (j) RN-F14 coluna Pedido e botao condicional ──────────────────────────────────────────────
//
// RED medido contra o codigo velho: o `toEqual` dos `<th>` cai com 7 colunas (sem `Pedido`).
test('(j) RN-F14 coluna Pedido: "-" sem pedido, link PC- com pedido; botao Gerar pedido so em 770', async () => {
  cotacoesDoBanco = COTACOES_E41;

  await renderizarEm('/compras/cotacoes');

  expect([...container.querySelectorAll('thead th')].map((th) => th.textContent))
    .toEqual(['', 'Número', 'Fornecedor', 'Pedido de cotação', 'Valor Total', 'Data', 'Validade', 'Status', 'Pedido', 'Ações']); // Etapa 304: a 1a coluna e a caixa de comparar; Etapa 367: 'Pedido de cotação' depois do fornecedor (os indices abaixo andaram 1)
  expect(celulasDaLinha(0)[8].textContent).toBe('-');
  const link = celulasDaLinha(1)[8].querySelector('a');
  expect(link.textContent).toBe('PC-2026-650');
  expect(link.getAttribute('href')).toBe('/compras/pedidos/editar/650');
  expect(container.querySelector('[data-testid="gerar-pedido-770"]')).not.toBeNull();
  expect(container.querySelector('[data-testid="gerar-pedido-771"]')).toBeNull(); // ja tem pedido
  expect(container.querySelector('[data-testid="gerar-pedido-772"]')).toBeNull(); // rejeitado
}, 10000);

// ── (k) RN-F14 clicar em Gerar pedido: POST, toast e navegacao para a edicao do pedido ────────
test('(k) RN-F14 clicar em Gerar pedido -> POST na URL certa, toast com PC e numero, navega para a edicao do pedido', async () => {
  cotacoesDoBanco = COTACOES_E41;
  pedidosDoBanco = [{ id: 650, numero: 'PC-2026-650', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_total: 27, status: 'pendente', teve_recebimento: 0, itens: [] }];

  await renderizarEm('/compras/cotacoes');
  await clicar(container.querySelector('[data-testid="gerar-pedido-770"]'));

  expect(api.post.mock.calls).toHaveLength(1);
  expect(api.post.mock.calls[0][0]).toBe('/compras/cotacoes/770/gerar-pedido');
  expect(toast.success).toHaveBeenCalledWith('Pedido PC-2026-650 gerado da cotação COT-2026-770');
  // ⚠️ Fase 2 (C1): `PedidoCompraForm` esta em `reais` do Proxy desta suite (`:41-45`), entao ao
  // navegar a tela REAL monta — nao ha `data-stub`. A prova de que navegou e o h1 da edicao e o GET
  // por id (a regex `/compras/pedidos/\d+` do mock devolve a linha de `pedidosDoBanco`).
  expect(texto()).toContain('Editar pedido de compra');
  expect(api.get.mock.calls.filter(([u]) => u === '/compras/pedidos/650')).toHaveLength(1);
  expect(texto()).not.toContain('Cotações recebidas dos fornecedores e a comparação entre elas');
}, 10000);

// ── (l) RN-F14 erro do servidor no toast, sem navegar; export com a coluna Pedido NO FIM ──────
//
// A literal e a DO SERVIDOR (`cotacaoJaGerouPedido`, T2) — mesmo canal e mesma razao da lixeira
// (`handleDelete`): um 409 trocado por texto generico fica indistinguivel de um 500 para quem
// clica, e o comprador tentaria de novo sem saber que o pedido ja existe.
test('(l) RN-F14 409 do servidor -> toast.error com a literal, sem navegar; export tem a coluna Pedido no fim', async () => {
  cotacoesDoBanco = COTACOES_E41;
  api.post.mockImplementation(() => Promise.reject({ response: { status: 409, data: { error: 'Cotação COT-2026-770 já gerou o pedido PC-2026-650' } } }));

  await renderizarEm('/compras/cotacoes');
  await clicar(container.querySelector('[data-testid="gerar-pedido-770"]'));

  expect(toast.error).toHaveBeenCalledWith('Cotação COT-2026-770 já gerou o pedido PC-2026-650');
  expect(toast.success).not.toHaveBeenCalled();
  expect(texto()).toContain('Cotações recebidas dos fornecedores e a comparação entre elas'); // continua na aba

  await clicar(botaoPorTexto('Exportar Excel'));

  expect(exportToExcel).toHaveBeenCalledTimes(1);
  const [linhas, arquivo] = exportToExcel.mock.calls[0];
  expect(arquivo).toBe('cotacoes');
  expect(linhas).toHaveLength(3);
  // ORDEM congelada: as 6 colunas da aba continuam identicas e `Pedido` entra NO FIM.
  expect(Object.keys(linhas[0])).toEqual(['Número', 'Fornecedor', 'Valor', 'Status', 'Data', 'Validade', 'Pedido', 'Pedido de cotação']); // Etapa 367: no fim
  expect(linhas[1].Pedido).toBe('PC-2026-650');
  expect(linhas[0].Pedido).toBe(''); // sem pedido: '' e nao null/'-' (mesma razao do (i))
}, 10000);

// ── (m) F4 da onda de correcao da 41 (UX C1): "Gerar pedido" NAO aceita duplo clique ──────────
//
// O POST fica PENDENTE (resolvido a mao) para que os cliques seguintes cheguem enquanto o primeiro
// ainda esta em voo — e o gesto que criava DOIS pedidos (sonda P4 da revisao de UX: `api.post` 2x,
// botao nunca `disabled`). Duas travas, medidas SEPARADAMENTE:
//   1. o PAR de cliques no MESMO `act` chega antes do re-render — o botao ainda nao esta
//      `disabled` e so a guarda do `gerandoRef` no handler segura o segundo POST (com o estado no
//      lugar do ref, o closure ainda le `null` e o segundo POST sai; medido na sabotagem S3);
//   2. o TERCEIRO clique, depois do re-render, encontra o botao `disabled` — e o jsdom (como o
//      navegador) nem despacha o click.
// So depois de resolver e que a tela navega.
test('(m) F4 cliques repetidos em Gerar pedido com o POST em voo -> 1 POST, botao disabled; resolve -> navega', async () => {
  cotacoesDoBanco = COTACOES_E41;
  pedidosDoBanco = [{ id: 650, numero: 'PC-2026-650', fornecedor_id: 312, fornecedor_nome: 'Aços Vale Ltda', valor_total: 27, status: 'pendente', teve_recebimento: 0, itens: [] }];
  let resolverPost;
  api.post.mockImplementation(() => new Promise((resolve) => { resolverPost = resolve; }));

  await renderizarEm('/compras/cotacoes');
  const botao = () => container.querySelector('[data-testid="gerar-pedido-770"]');
  const click = () => new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
  expect(botao().disabled).toBe(false);
  // Trava 1: dois cliques no mesmo tick (antes do re-render).
  await act(async () => { botao().dispatchEvent(click()); botao().dispatchEvent(click()); });
  await esperarEfeitos();
  expect(api.post.mock.calls).toHaveLength(1);
  expect(botao().disabled).toBe(true);
  // Trava 2: terceiro clique com o botao ja travado.
  await clicar(botao());

  expect(api.post.mock.calls).toHaveLength(1);
  expect(api.post.mock.calls[0][0]).toBe('/compras/cotacoes/770/gerar-pedido');
  expect(botao().disabled).toBe(true);
  expect(texto()).toContain('Cotações recebidas dos fornecedores e a comparação entre elas'); // ainda na aba

  await act(async () => { resolverPost({ data: { id: 650, numero: 'PC-2026-650' } }); });
  await esperarEfeitos();

  expect(toast.success).toHaveBeenCalledTimes(1);
  expect(texto()).toContain('Editar pedido de compra');
  expect(api.get.mock.calls.filter(([u]) => u === '/compras/pedidos/650')).toHaveLength(1);
}, 10000);

// ═══ Etapa 281 (RN-281.01/.02) — a lixeira some da cotacao que ja virou pedido ═══════════════
//
// Ate aqui a lixeira da aba Cotacoes renderizava SEMPRE: na convertida (`pedido_id` gravado) o
// comprador confirmava uma exclusao que nao ia acontecer e levava o 409 no toast. O criterio e o
// do `pedido_id` do "Gerar pedido" — e SO ele: a `rejeitado` sem pedido continua excluivel (o
// servidor aceita). O 409 do servidor fica (defesa de lista desatualizada), por isso o (281b)
// ainda prova a literal no toast.
describe('Etapa 281 — lixeira da cotacao', () => {
  test('(281a) RN-281.01 lixeira so na cotacao sem pedido (770, a rejeitada 772 e a cancelada 773); a convertida 771 fica so com Editar', async () => {
    // Fase 5: a 773 (cancelada, sem pedido) fecha o furo de um criterio de status escondido que so
    // citasse `cancelado` — a 772 so pegava o que citasse `rejeitado`.
    cotacoesDoBanco = [...COTACOES_E41, { id: 773, numero: 'COT-2026-773', fornecedor_nome: 'Parafusos Sul', valor_total: 5, data_cotacao: '2026-09-18', validade: null, status: 'cancelado', pedido_id: null, pedido_numero: null }];

    await renderizarEm('/compras/cotacoes');

    expect(container.querySelector('[data-testid="excluir-cotacao-770"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="excluir-cotacao-771"]')).toBeNull(); // ja gerou PC-2026-650
    expect(container.querySelector('[data-testid="excluir-cotacao-772"]')).not.toBeNull(); // rejeitada, sem pedido
    expect(container.querySelector('[data-testid="excluir-cotacao-773"]')).not.toBeNull(); // cancelada, sem pedido
    // Nenhuma lixeira "solta" sem testid na linha da convertida (o seletor acima nao pode ser cego).
    expect(celulasDaLinha(1)[9].querySelectorAll('button.btn-danger')).toHaveLength(0);
    expect(celulasDaLinha(1)[9].querySelector('a[title="Editar"]').getAttribute('href')).toBe('/compras/cotacoes/editar/771');
    expect(celulasDaLinha(0)[9].querySelectorAll('button.btn-danger')).toHaveLength(1);
  }, 10000);

  test('(281b) RN-281.02 a lixeira que aparece confirma, faz DELETE na URL da cotacao e mostra a literal do servidor no erro', async () => {
    cotacoesDoBanco = COTACOES_E41;
    const confirmar = jest.spyOn(window, 'confirm').mockReturnValue(true);
    api.delete.mockResolvedValueOnce({ data: { ok: true } });

    await renderizarEm('/compras/cotacoes');
    await clicar(container.querySelector('[data-testid="excluir-cotacao-770"]'));

    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(api.delete.mock.calls).toEqual([['/compras/cotacoes/770']]);
    expect(toast.success).toHaveBeenCalledWith('Item excluído com sucesso');

    const literal = 'Cotação COT-2026-772 já gerou o pedido PC-2026-700 — não pode ser excluída';
    api.delete.mockRejectedValueOnce({ response: { status: 409, data: { error: literal } } });
    await clicar(container.querySelector('[data-testid="excluir-cotacao-772"]'));
    expect(api.delete.mock.calls[1]).toEqual(['/compras/cotacoes/772']);
    expect(toast.error).toHaveBeenCalledWith(literal);
    confirmar.mockRestore();
  }, 10000);
});

// ═══ Etapa 78 (RN-78.06) — o botao "Documento (PDF)" da linha do pedido ═════════════════════
//
// O download e por BLOB (`responseType: 'blob'`) + `<a download>`, como todo PDF do app — nunca
// `?token=` na URL (vazaria o token em historico/logs) nem `window.open` (a navegacao crua nao
// leva o Bearer). O nome vem do `Content-Disposition`; sem ele (dev por IP, CORS sem
// `exposedHeaders`), o fallback `pedido-compra-<numero>.pdf` com o numero DA LINHA.
//
// jsdom nao implementa `URL.createObjectURL` (medido) e o `<a>` nao e inserido na arvore do
// React — por isso o stub e o spy no `click()` do proprio HTMLAnchorElement, onde `this.download`
// e o nome que o navegador usaria.
describe('Etapa 78 — Documento (PDF) na lista', () => {
  let cliquesNoLink;
  beforeEach(() => {
    window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = jest.fn();
    cliquesNoLink = [];
    jest.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(function registrar() {
      cliquesNoLink.push(this.download);
    });
  });
  afterEach(() => { window.HTMLAnchorElement.prototype.click.mockRestore(); });

  const botaoDocumento = () => container.querySelector('button[title="Documento (PDF)"]');
  const chamadasDocumento = () => api.get.mock.calls.filter(([u]) => u === '/compras/pedidos/419/documento.pdf');

  test('(h) clicar baixa por blob com o nome do cabecalho, sem navegar e sem ?token=', async () => {
    pedidosDoBanco = [PEDIDO_419_NO_PRAZO];
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, opcoes) => (url === '/compras/pedidos/419/documento.pdf'
      ? Promise.resolve({
        data: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
        headers: { 'content-disposition': 'attachment; filename="pedido-compra-PC-2026-419.pdf"' },
      })
      : anterior(url, opcoes)));
    await renderizarEm('/compras/pedidos');

    expect(botaoDocumento()).not.toBeNull();
    await clicar(botaoDocumento());

    expect(chamadasDocumento()).toHaveLength(1);
    expect(chamadasDocumento()[0][1]).toEqual({ responseType: 'blob' });
    expect(cliquesNoLink).toEqual(['pedido-compra-PC-2026-419.pdf']);
    expect(toast.error).not.toHaveBeenCalled();
    // A URL pedida nao carrega token nenhum (B27): o Bearer vai no header pelo interceptor.
    expect(chamadasDocumento()[0][0]).not.toContain('token');
  }, 10000);

  test('(h2) sem o cabecalho o nome e o fallback com o numero da linha', async () => {
    pedidosDoBanco = [PEDIDO_419_NO_PRAZO];
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, opcoes) => (url === '/compras/pedidos/419/documento.pdf'
      ? Promise.resolve({ data: new Blob(['%PDF-1.4']), headers: {} })
      : anterior(url, opcoes)));
    await renderizarEm('/compras/pedidos');

    await clicar(botaoDocumento());

    expect(cliquesNoLink).toEqual(['pedido-compra-PC-2026-419.pdf']);
  }, 10000);

  test('(h3) o 404 chega como BLOB e o toast diz a literal do servidor, nao a generica', async () => {
    pedidosDoBanco = [PEDIDO_419_NO_PRAZO];
    const anterior = api.get.getMockImplementation();
    const erro = new Error('Request failed with status code 404');
    erro.response = {
      status: 404,
      data: new Blob([JSON.stringify({ error: 'Pedido de compra não encontrado' })], { type: 'application/json' }),
    };
    api.get.mockImplementation((url, opcoes) => (url === '/compras/pedidos/419/documento.pdf'
      ? Promise.reject(erro)
      : anterior(url, opcoes)));
    await renderizarEm('/compras/pedidos');

    await clicar(botaoDocumento());
    await esperarEfeitos(); // o FileReader do jsdom e assincrono

    expect(toast.error).toHaveBeenCalledWith('Pedido de compra não encontrado');
    expect(cliquesNoLink).toHaveLength(0);
    expect(texto()).toContain('PC-2026-419'); // a lista continua de pe
  }, 10000);
});

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Etapa 171 (RN-171.05, M2) — a coluna OS da aba Pedidos e do Excel.
//
// Tres casos, porque a lista vem de `LEFT JOIN` vivo: OS achada (`os_numero`), OS gravada mas nao
// achada (`os_id` sem `os_numero` — apagada/renumerada → `OS #<id>`) e pedido de estoque (`-`).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
describe('Etapa 171 — coluna OS na aba Pedidos', () => {
  const PEDIDOS_OS = [
    { ...PEDIDO_419_NO_PRAZO, id: 431, numero: 'PC-2026-431', os_id: 57, os_numero: 'OS-2026-057' },
    { ...PEDIDO_419_NO_PRAZO, id: 432, numero: 'PC-2026-432', os_id: 58, os_numero: null },
    { ...PEDIDO_419_NO_PRAZO, id: 433, numero: 'PC-2026-433', os_id: null, os_numero: null },
  ];

  test('(171a) cabecalho tem OS antes de Acoes, e a celula mostra numero, OS #id ou -', async () => {
    pedidosDoBanco = PEDIDOS_OS;

    await renderizarEm('/compras/pedidos');

    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent))
      .toEqual(['Número', 'Fornecedor', 'Valor Total', 'Data Pedido', 'Previsão Entrega', 'Recebido', 'Status', 'OS', 'Ações']);
    expect(celulasDaLinha(0)[7].textContent).toBe('OS-2026-057');
    expect(celulasDaLinha(1)[7].textContent).toBe('OS #58');
    expect(celulasDaLinha(2)[7].textContent).toBe('-');
  }, 10000);

  test('(171b) a lista vazia ocupa as 9 colunas', async () => {
    pedidosDoBanco = [];

    await renderizarEm('/compras/pedidos');

    expect(container.querySelector('td.no-data').getAttribute('colspan')).toBe('9');
  }, 10000);

  test('(171c) o Excel leva a OS no fim: numero, OS #id ou vazio', async () => {
    pedidosDoBanco = PEDIDOS_OS;

    await renderizarEm('/compras/pedidos');
    await clicar(botaoPorTexto('Exportar Excel'));

    const [linhas] = exportToExcel.mock.calls[0];
    expect(linhas.map((l) => l['OS'])).toEqual(['OS-2026-057', 'OS #58', '']);
    // Etapa 193: a OS do item entrou DEPOIS da OS do pedido (a ultima). Etapa 378: as tres do recebido vieram depois das duas.
    expect(Object.keys(linhas[0]).slice(-7)).toEqual(['OS', 'OS do item', 'Itens', 'Itens completos', 'Recebido', 'Recebido do item', 'Falta do item']);
  }, 10000);
});

// Etapa 192 (RN-192.08) — a OS DIGITADA (`os_texto`, OS nao cadastrada) aparece na coluna OS e no Excel, como texto.
describe('Etapa 192 — OS digitada na aba Pedidos', () => {
  const PEDIDOS_TEXTO = [
    { ...PEDIDO_419_NO_PRAZO, id: 441, numero: 'PC-2026-441', os_id: null, os_numero: null, os_texto: 'OS 4471 (cliente)' },
    { ...PEDIDO_419_NO_PRAZO, id: 442, numero: 'PC-2026-442', os_id: 57, os_numero: 'OS-2026-057', os_texto: null },
  ];

  test('(192a) a celula OS mostra o texto digitado, e o Excel tambem', async () => {
    pedidosDoBanco = PEDIDOS_TEXTO;

    await renderizarEm('/compras/pedidos');
    expect(celulasDaLinha(0)[7].textContent).toBe('OS 4471 (cliente)');
    expect(celulasDaLinha(1)[7].textContent).toBe('OS-2026-057');

    await clicar(botaoPorTexto('Exportar Excel'));
    const [linhas] = exportToExcel.mock.calls[0];
    expect(linhas.map((l) => l['OS'])).toEqual(['OS 4471 (cliente)', 'OS-2026-057']);
  }, 10000);
});

// Etapa 192 Fase 5 (G5) — fornecedor pessoa fisica: o CPF aparece na celula "CNPJ / CPF" quando nao ha CNPJ, e o Excel tem a
// coluna CPF.
describe('Etapa 192 — fornecedor com CPF na aba Fornecedores', () => {
  test('(G5) a celula CNPJ / CPF mostra o CPF do fornecedor sem CNPJ; o Excel leva a coluna CPF', async () => {
    fornecedoresDoBanco = [
      { id: 501, razao_social: 'JOAO DA SILVA', cnpj: null, cpf: '529.982.247-25', status: 'ativo', created_at: '2026-10-30 10:00:00' },
      { id: 502, razao_social: 'ACOS LTDA', cnpj: '54.984.382/0001-64', cpf: null, status: 'ativo', created_at: '2026-10-29 10:00:00' },
    ];
    await renderizarEm('/compras/fornecedores');
    const cabecalho = [...container.querySelectorAll('table.data-table thead th')].map((th) => th.textContent);
    expect(cabecalho[1]).toBe('CNPJ / CPF');
    expect(celulasDaLinha(0)[1].textContent).toBe('529.982.247-25');
    expect(celulasDaLinha(1)[1].textContent).toBe('54.984.382/0001-64');

    await clicar(botaoPorTexto('Exportar Excel'));
    const [linhas] = exportToExcel.mock.calls[0];
    expect(linhas.map((l) => [l['CNPJ'], l['CPF']])).toEqual([['', '529.982.247-25'], ['54.984.382/0001-64', '']]);
  }, 10000);
});

// Etapa 193 (RN-193.09) — a OS de CADA ITEM vai no Excel numa coluna propria, "OS do item", depois da OS do pedido. Vazia = ''.
// E a coluna que a importacao le de volta (`pedidoCompraService.osDaLinhaDaPlanilha`).
describe('Etapa 193 — OS por item no Excel', () => {
  test('(193a) cada linha de item leva a OS dele em "OS do item"; item sem OS sai vazio', async () => {
    pedidosDoBanco = [{ ...PEDIDO_420_ATRASADO_3, os_id: 57, os_numero: 'OS-2026-057' }];
    itensDoBanco[420] = [
      { ...ITENS_420[0], os_texto: 'OS 5001' },
      { ...ITENS_420[0], id: 4202, codigo: 'ALM-0908', os_texto: null },
    ];

    await renderizarEm('/compras/pedidos');
    await clicar(botaoPorTexto('Exportar Excel'));

    const [linhas] = exportToExcel.mock.calls[0];
    expect(linhas.map((l) => [l['Código'], l['OS'], l['OS do item']])).toEqual([
      ['ALM-0907', 'OS-2026-057', 'OS 5001'],
      ['ALM-0908', 'OS-2026-057', ''],
    ]);
  }, 10000);
});

describe('Etapa 304 — comparar cotacoes na aba', () => {
  const caixa = (id) => container.querySelector(`[data-testid="comparar-cotacao-${id}"]`);
  const botao = () => container.querySelector('[data-testid="btn-comparar-cotacoes"]');
  async function marcar(id) { await clicar(caixa(id)); }
  const varias = (n) => Array.from({ length: n }, (_, i) => ({
    id: 7800 + i, numero: `COT-78${i}`, fornecedor_nome: `Forn ${i}`, valor_total: 1, data_cotacao: '2026-11-20', validade: null,
    status: i < 2 ? 'aprovado' : 'em_analise', pedido_id: null, pedido_numero: null,
  }));

  test('(304a) RN-304.01 caixa por linha com o rotulo; botao desabilitado com 0 e 1 marcadas, com o title; habilita com 2', async () => {
    cotacoesDoBanco = COTACOES_E41;
    await renderizarEm('/compras/cotacoes');
    expect(caixa(770).getAttribute('aria-label')).toBe('Comparar a cotação COT-2026-770');
    expect(botao().textContent).toBe('Comparar cotações (0)');
    expect(botao().disabled).toBe(true);
    expect(botao().getAttribute('title')).toBe('Marque de 2 a 6 cotações para comparar');
    await marcar(770);
    expect(botao().textContent).toBe('Comparar cotações (1)');
    expect(botao().disabled).toBe(true);
    await marcar(772);
    expect(botao().textContent).toBe('Comparar cotações (2)');
    expect(botao().disabled).toBe(false);
    expect(botao().getAttribute('title')).toBeNull();
    await marcar(770); // desmarca
    expect(botao().textContent).toBe('Comparar cotações (1)');
  }, 10000);

  test('(304b) RN-304.01 com 6 marcadas as outras caixas travam; as marcadas continuam desmarcaveis', async () => {
    cotacoesDoBanco = varias(7);
    await renderizarEm('/compras/cotacoes');
    for (let i = 0; i < 6; i += 1) await marcar(7800 + i);
    expect(botao().textContent).toBe('Comparar cotações (6)');
    expect(caixa(7806).disabled).toBe(true);
    expect(caixa(7800).disabled).toBe(false);
    await marcar(7800);
    expect(caixa(7806).disabled).toBe(false);
  }, 20000);


  // Fase 5 (1/2): a Fase 2 (8) mandava PODAR a selecao pela lista que voltou; a busca e no servidor, e a poda desmarcava as outras
  // ao buscar a proxima. Agora a selecao sobrevive a busca e ao filtro, e o teto de 6 vale sobre todas as marcadas.
  const listaDoServidor = (todas) => (url, cfg) => {
    if (url === '/compras/cotacoes') {
      const st = cfg && cfg.params && cfg.params.status;
      const busca = (cfg && cfg.params && cfg.params.search) || '';
      return Promise.resolve({ data: todas.filter((c) => (!st || c.status === st) && (!busca || c.numero.includes(busca))) });
    }
    if (url === '/compras/fornecedores' || url === '/compras/pedidos') return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  };
  async function buscar(valor) {
    const input = container.querySelector('input[placeholder="Buscar..."]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await esperarEfeitos();
  }

  test('(304c) Fase 5 (1) marcar duas, buscar a terceira, marcar e limpar a busca: as tres continuam marcadas', async () => {
    api.get.mockImplementation(listaDoServidor(varias(7)));
    await renderizarEm('/compras/cotacoes');
    await marcar(7800);
    await marcar(7801);
    await buscar('COT-783');
    expect(caixa(7800)).toBeNull(); // a busca escondeu as marcadas
    expect(botao().textContent).toBe('Comparar cotações (2)');
    await marcar(7803);
    await buscar('');
    expect(botao().textContent).toBe('Comparar cotações (3)');
    expect([7800, 7801, 7803].map((id) => caixa(id).checked)).toEqual([true, true, true]);
  }, 20000);

  test('(304c2) Fase 5 (1) o teto de 6 conta as marcadas escondidas pelo filtro', async () => {
    api.get.mockImplementation(listaDoServidor(varias(7)));
    await renderizarEm('/compras/cotacoes');
    for (let i = 0; i < 6; i += 1) await marcar(7800 + i);
    const select = container.querySelector('[data-testid="filtro-status"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    await act(async () => { setter.call(select, 'em_analise'); select.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperarEfeitos();
    expect(botao().textContent).toBe('Comparar cotações (6)');
    expect(caixa(7806).disabled).toBe(true);
    expect(caixa(7800)).toBeNull();
  }, 20000);

  test('(304c3) Fase 5 excluir uma cotacao marcada tira ela da selecao', async () => {
    const todas = varias(3);
    api.get.mockImplementation(listaDoServidor(todas));
    api.delete.mockImplementation(() => { todas.splice(0, 1); return Promise.resolve({ data: {} }); });
    const confirmar = jest.spyOn(window, 'confirm').mockReturnValue(true);
    await renderizarEm('/compras/cotacoes');
    await marcar(7800);
    await marcar(7801);
    await clicar(container.querySelector('[data-testid="excluir-cotacao-7800"]'));
    await esperarEfeitos();
    expect(api.delete).toHaveBeenCalledWith('/compras/cotacoes/7800');
    expect(botao().textContent).toBe('Comparar cotações (1)');
    confirmar.mockRestore();
  }, 20000);

  test('(304d) RN-304.01/02 integracao: clicar navega na ordem da marcacao e a comparacao real le as duas cotacoes', async () => {
    cotacoesDoBanco = COTACOES_E41;
    const detalhe = {
      770: { ...COTACOES_E41[0], itens: [{ id: 1, material_id: 912, codigo: 'ALM-0912', descricao: 'Chapa', unidade: 'KG', quantidade: 2, valor_unitario: 10 }] },
      772: { ...COTACOES_E41[2], itens: [{ id: 2, material_id: 912, codigo: 'ALM-0912', descricao: 'Chapa', unidade: 'KG', quantidade: 2, valor_unitario: 8 }] },
    };
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      const m = /^\/compras\/cotacoes\/(\d+)$/.exec(url);
      if (m && detalhe[m[1]]) return Promise.resolve({ data: detalhe[m[1]] });
      return anterior(url, cfg);
    });
    await renderizarEm('/compras/cotacoes');
    await marcar(772);
    await marcar(770);
    await clicar(botao());
    await esperarEfeitos();
    expect(container.querySelector('[data-testid="comparar-cotacoes"]')).not.toBeNull();
    expect([...container.querySelectorAll('thead th')].map((th) => th.getAttribute('data-testid')))
      .toEqual([null, 'coluna-772', 'coluna-770']); // Fase 5: ordem da MARCACAO (a lista pode ter escondido uma)
    expect(container.querySelector('[data-testid="menor-preco-912-772"]').textContent).toBe('menor preço');
    expect(container.querySelector('[data-testid="btn-comparar-cotacoes"]')).toBeNull();
  }, 10000);

  test('(304e) RN-304.01 o botao e as caixas so existem na aba Cotacoes', async () => {
    await renderizarEm('/compras/pedidos');
    expect(botao()).toBeNull();
    expect(container.querySelector('input[data-testid^="comparar-cotacao-"]')).toBeNull();
    expect(container.querySelector('[data-testid="filtro-status"]')).not.toBeNull();
  }, 10000);
});

// Etapa 367 (RN-367.05, 07 e 08; B150) — o pedido de cotacao na aba Cotacoes: filtro (na URL), coluna, "Comparar as cotacoes deste
// pedido" (todas, relidas sem busca e status; mais de 6 -> as 6 mais recentes e o aviso) e o botao para a tela dos pedidos.
describe('Etapa 367 — pedido de cotacao na aba Cotacoes', () => {
  const dia = (delta) => {
    const d = new Date(); d.setDate(d.getDate() + delta);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const PEDIDOS = () => [
    { id: 31, nome: 'Rolamentos W22', prazo: dia(-1), observacao: null, qtd_cotacoes: 8 },
    { id: 32, nome: 'Correias', prazo: dia(0), observacao: null, qtd_cotacoes: 1 },
  ];
  const oito = Array.from({ length: 8 }, (_, i) => ({
    id: 9100 + i, numero: `COT-91${i}`, fornecedor_nome: `Forn ${i}`, valor_total: 1, data_cotacao: '2026-12-10', validade: null,
    status: i === 0 ? 'rejeitado' : 'em_analise', pedido_id: null, pedido_numero: null, pedido_cotacao_id: 31, pedido_cotacao_nome: 'Rolamentos W22',
  }));
  let chamadasCotacoes;
  beforeEach(() => {
    chamadasCotacoes = [];
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/pedidos-cotacao') return Promise.resolve({ data: PEDIDOS() });
      if (url === '/compras/cotacoes') {
        const params = (cfg && cfg.params) || {};
        chamadasCotacoes.push(params);
        const st = params.status;
        return Promise.resolve({ data: oito.filter((c) => (!params.pedido_cotacao_id || c.pedido_cotacao_id === params.pedido_cotacao_id) && (!st || c.status === st)) });
      }
      const m = /^\/compras\/cotacoes\/(\d+)$/.exec(url);
      if (m) return Promise.resolve({ data: { ...oito.find((c) => c.id === Number(m[1])), itens: [] } });
      if (url === '/compras/fornecedores' || url === '/compras/pedidos') return Promise.resolve({ data: [] });
      return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
    });
  });
  const filtro = () => container.querySelector('[data-testid="filtro-pedido-cotacao"]');
  const botaoDoPedido = () => container.querySelector('[data-testid="btn-comparar-do-pedido"]');
  async function escolher(select, valor) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    await act(async () => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperarEfeitos();
    await esperarEfeitos(); // a aba le duas portas (cotacoes e pedidos de cotacao) antes de sair do "carregando"
  }

  test('(367a) RN-367.05/07 o select lista os pedidos (o vencido marcado, o do dia nao); escolher filtra pela URL e manda pedido_cotacao_id', async () => {
    await renderizarEm('/compras/cotacoes');
    expect([...filtro().options].map((o) => o.textContent))
      .toEqual(['Todos os pedidos de cotação', 'Rolamentos W22 — prazo vencido', 'Correias']);
    expect('pedido_cotacao_id' in chamadasCotacoes[chamadasCotacoes.length - 1]).toBe(false);
    expect(botaoDoPedido()).toBeNull();
    await escolher(filtro(), '31');
    expect(chamadasCotacoes[chamadasCotacoes.length - 1]).toEqual({ search: '', status: '', pedido_cotacao_id: 31 });
    expect(filtro().value).toBe('31');
    expect(container.querySelector('[data-testid="pedido-cotacao-da-9101"]').textContent).toBe('Rolamentos W22');
    // "Nova Cotação" leva o pedido para o formulario
    expect(container.querySelector('a.btn-premium').getAttribute('href')).toBe('/compras/cotacoes/nova?pedido_cotacao=31');
    await escolher(filtro(), '');
    expect('pedido_cotacao_id' in chamadasCotacoes[chamadasCotacoes.length - 1]).toBe(false);
  }, 20000);

  test('(367b) RN-367.07 lixo na URL e sem filtro (nunca vai ao servidor)', async () => {
    await renderizarEm('/compras/cotacoes?pedido_cotacao=abc');
    expect(chamadasCotacoes.length).toBeGreaterThan(0);
    expect(chamadasCotacoes.every((p) => !('pedido_cotacao_id' in p))).toBe(true);
    expect(filtro().value).toBe('');
  }, 10000);

  test('(367c) RN-367.08 pedido com 1 cotacao: botao desabilitado com o title', async () => {
    await renderizarEm('/compras/cotacoes?pedido_cotacao=32');
    expect(botaoDoPedido().textContent).toBe('Comparar as cotações deste pedido');
    expect(botaoDoPedido().disabled).toBe(true);
    expect(botaoDoPedido().getAttribute('title')).toBe('O pedido precisa de pelo menos 2 cotações para comparar');
  }, 10000);

  test('(367d) RN-367.08 integracao: com 8 (uma rejeitada e o filtro de status ligado) abre a comparacao REAL com as 6 primeiras e avisa', async () => {
    await renderizarEm('/compras/cotacoes?pedido_cotacao=31');
    await escolher(container.querySelector('[data-testid="filtro-status"]'), 'em_analise');
    expect(botaoDoPedido().disabled).toBe(false);
    expect(botaoDoPedido().getAttribute('title')).toBeNull();
    await clicar(botaoDoPedido());
    await esperarEfeitos();
    expect(chamadasCotacoes[chamadasCotacoes.length - 1]).toEqual({ pedido_cotacao_id: 31 }); // relida SEM busca e status
    expect(toast.info).toHaveBeenCalledWith('O pedido tem 8 cotações; a comparação abriu as 6 mais recentes. '
      + 'Para escolher outras, marque-as na lista e use "Comparar cotações".');
    expect(container.querySelector('[data-testid="comparar-cotacoes"]')).not.toBeNull();
    expect([...container.querySelectorAll('thead th')].map((th) => th.getAttribute('data-testid')))
      .toEqual([null, 'coluna-9100', 'coluna-9101', 'coluna-9102', 'coluna-9103', 'coluna-9104', 'coluna-9105']);
  }, 20000);

  test('(367e) RN-367.08 a releitura volta com 1 (lista de pedidos velha): toast com a literal, sem navegar', async () => {
    await renderizarEm('/compras/cotacoes?pedido_cotacao=31');
    oito.splice(1); // sobra so a 9100
    try {
      await clicar(botaoDoPedido());
      await esperarEfeitos();
      expect(toast.error).toHaveBeenCalledWith('O pedido precisa de pelo menos 2 cotações para comparar');
      expect(container.querySelector('[data-testid="comparar-cotacoes"]')).toBeNull();
      expect(filtro()).not.toBeNull();
    } finally {
      for (let i = 1; i < 8; i += 1) {
        oito.push({ ...oito[0], id: 9100 + i, numero: `COT-91${i}`, fornecedor_nome: `Forn ${i}`, status: 'em_analise' });
      }
    }
  }, 20000);

  test('(367f) a lista de pedidos falha quieta: a aba carrega, sem toast de erro', async () => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/pedidos-cotacao' ? Promise.reject(new Error('caiu')) : anterior(url, cfg)));
    await renderizarEm('/compras/cotacoes');
    expect(toast.error).not.toHaveBeenCalled();
    expect([...filtro().options].map((o) => o.textContent)).toEqual(['Todos os pedidos de cotação']);
    expect(container.querySelector('[data-testid="comparar-cotacao-9100"]')).not.toBeNull();
  }, 10000);

  test('(367g) RN-367.01 o botao "Pedidos de cotação" abre a tela pela rota do App.js, com o selo do vencido', async () => {
    await renderizarEm('/compras/cotacoes');
    const link = container.querySelector('[data-testid="link-pedidos-de-cotacao"]');
    expect(link.getAttribute('href')).toBe('/compras/cotacoes/pedidos');
    await clicar(link);
    await esperarEfeitos();
    expect(container.querySelector('h1').textContent).toBe('Pedidos de cotação');
    expect(container.querySelector('[data-testid="prazo-vencido-31"]').textContent).toBe('Prazo vencido');
    expect(container.querySelector('[data-testid="prazo-vencido-32"]')).toBeNull();
    expect(container.querySelector('[data-testid="ver-cotacoes-31"]').getAttribute('href')).toBe('/compras/cotacoes?pedido_cotacao=31');
  }, 20000);

  test('(367h) Fase 5 (1) filtro da URL com a lista de pedidos fora do ar: o select mostra o pedido (#id), nao "Todos", e o botao fica ativo', async () => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/pedidos-cotacao' ? Promise.reject(new Error('caiu')) : anterior(url, cfg)));
    await renderizarEm('/compras/cotacoes?pedido_cotacao=31');
    expect(filtro().value).toBe('31');
    expect(filtro().options[filtro().selectedIndex].textContent).toBe('Pedido de cotação #31');
    expect(botaoDoPedido().disabled).toBe(false);
    await escolher(filtro(), '');
    expect('pedido_cotacao_id' in chamadasCotacoes[chamadasCotacoes.length - 1]).toBe(false);
  }, 20000);
});

// Etapa 377 (RN-377.19): o selo de status da cotacao por extenso, com os rotulos do filtro ("Em Análise", nao "em_analise").
test('[RN-377.19] selo de status da cotacao por extenso', async () => {
  cotacoesDoBanco = [{ ...COTACOES_E41[0], id: 780, status: 'em_analise' }, { ...COTACOES_E41[0], id: 781, status: 'aprovado' }];
  await renderizarEm('/compras/cotacoes');
  expect(celulasDaLinha(0)[7].textContent).toBe('Em Análise');
  expect(celulasDaLinha(1)[7].textContent).toBe('Aprovado');
}, 10000);
