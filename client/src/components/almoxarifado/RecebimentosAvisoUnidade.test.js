/**
 * Etapa 338 (RN-338.05, B142/B1715, D-330) — o recebimento avisa, na linha do pedido, quando o item foi comprado numa unidade diferente
 * da do estoque. Quem decide é o servidor (`unidade_difere`); a tela só mostra. O aviso não bloqueia e não converte.
 *
 * Mensagem literal congelada no plano (`docs/superpowers/plans/2026-12-12-compras-etapa338-aviso-de-unidade-no-recebimento.md`),
 * escrita aqui por extenso — importar a função da tela afirmaria "a tela concorda consigo mesma".
 *
 * Harness: o de `RecebimentosPainelPedido.test.js` (mock só na fronteira HTTP, contra o contrato da rota -aux).
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false src/components/almoxarifado/RecebimentosAvisoUnidade.test.js
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RecebimentosAlmoxarifado from './RecebimentosAlmoxarifado';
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

const PEDIDOS = [{
  id: 338, numero: 'PC-2026-338', fornecedor_nome: 'Aços Vale Ltda', fornecedor_cnpj: '11.111.111/0001-11',
  status: 'aprovado', quantidade_pedida: 380, quantidade_recebida: 0, saldo_pendente: 380, situacao_recebimento: 'ABERTO',
}];

const linha = (id, materialId, nome, campos) => ({
  id, material_id: materialId, material_nome: nome, material_codigo: `ALM-${materialId}`, codigo: `ALM-${materialId}`,
  descricao: nome, quantidade_recebida: 0, ...campos,
});
// 3381: chapa PC comprada em 350 kg — DIFERE (o caso da D-330). 3382: barra KG comprada em 12 pç com 480,5 kg — DIFERE, com peso.
// 3383: parafuso UN comprado em pç — NÃO difere (a sugestão da tela do pedido). 3384: linha antiga, sem unidade de compra — não difere.
const ITENS = [
  linha(3381, 81, 'Chapa 3/16', {
    unidade: 'PC', quantidade: 350, quantidade_recebida: 50, saldo_pendente: 300, saldo_pendente_material: 300,
    unidade_compra: 'kg', peso_total: 350, unidade_estoque: 'PC', unidade_difere: true,
  }),
  linha(3382, 82, 'Barra redonda', {
    unidade: 'KG', quantidade: 12, saldo_pendente: 12, saldo_pendente_material: 12,
    unidade_compra: 'pc', peso_total: 480.5, unidade_estoque: 'KG', unidade_difere: true,
  }),
  linha(3383, 83, 'Parafuso M8', {
    unidade: 'UN', quantidade: 10, saldo_pendente: 10, saldo_pendente_material: 10,
    unidade_compra: 'pc', peso_total: 2, unidade_estoque: 'UN', unidade_difere: false,
  }),
  linha(3384, 84, 'Arruela antiga', {
    unidade: 'PC', quantidade: 8, saldo_pendente: 8, saldo_pendente_material: 8,
    unidade_compra: null, peso_total: null, unidade_estoque: 'PC', unidade_difere: false,
  }),
];

const AVISO_CHAPA = 'Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar.';
const AVISO_BARRA = 'Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: confira a quantidade em KG antes de salvar.';

let container; let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/recebimentos') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra') return Promise.resolve({ data: PEDIDOS });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra/338/itens') return Promise.resolve({ data: ITENS });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra/338') return Promise.reject(new Error('sem documento'));
    if (url === '/almoxarifado/recebimentos-aux/fornecedores') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/anexos') return Promise.resolve({ data: [] });
    return Promise.reject(new Error(`URL inesperada no teste: ${url}`));
  });
  api.post.mockImplementation(() => Promise.resolve({ data: { id: 91, numero: 'REC-2026-091' } }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperarEfeitos = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
async function renderizar() {
  await act(async () => { root.render(<MemoryRouter><RecebimentosAlmoxarifado /></MemoryRouter>); });
  await esperarEfeitos();
}
async function clicar(el) {
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await esperarEfeitos();
}
async function selecionar(select, valor) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  await act(async () => {
    setter.call(select, valor);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await esperarEfeitos();
}
const botaoPorTexto = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(texto));
const modalNovo = () => container.querySelector('.almox-modal');
const selectPorLabel = (texto) => [...container.querySelectorAll('.almox-field')]
  .find((d) => d.querySelector('label')?.textContent.includes(texto))
  ?.querySelector('select');
const aviso = (idLinha) => container.querySelector(`[data-testid="aviso-unidade-${idLinha}"]`);
const inputQtd = (idLinha) => container.querySelector(`[data-testid="qtd-pedido-${idLinha}"]`);
async function escolherPedido() {
  await clicar(botaoPorTexto('Novo Recebimento'));
  await selecionar(selectPorLabel('Forma de recebimento'), 'PEDIDO_COMPRA');
  await selecionar(selectPorLabel('Número do Pedido de Compra'), '338');
}

test('(338-a) [RN-338.05] o aviso aparece só nas linhas com unidade_difere, com a literal congelada (kg sem peso extra; pç com peso)', async () => {
  await renderizar();
  await escolherPedido();

  // Metade positiva: as duas linhas que diferem avisam, com a literal exata.
  expect(aviso(3381)).not.toBeNull();
  expect(aviso(3381).textContent).toBe(AVISO_CHAPA);
  expect(aviso(3382)).not.toBeNull();
  expect(aviso(3382).textContent).toBe(AVISO_BARRA);
  // Metade negativa, no MESMO teste: as linhas estão na tela (o campo de quantidade existe), e não avisam.
  expect(inputQtd(3383)).not.toBeNull();
  expect(inputQtd(3384)).not.toBeNull();
  expect(aviso(3383)).toBeNull();
  expect(aviso(3384)).toBeNull();
  // E o modal inteiro tem exatamente dois avisos de unidade.
  expect(modalNovo().textContent.split('o estoque conta em').length - 1).toBe(2);
});

test('(338-b) [RN-338.05] o aviso não converte nem bloqueia: a quantidade sugerida é a do pedido e o POST sai sem campo novo', async () => {
  await renderizar();
  await escolherPedido();
  expect(aviso(3381)).not.toBeNull();                       // premissa: o aviso está na tela
  expect(inputQtd(3381).value).toBe('300');                 // não converte: nasce no saldo (300), na unidade do estoque
  const submit = modalNovo().querySelector('.almox-modal-footer button[type="submit"]');
  expect(submit.disabled).toBe(false);                      // não bloqueia

  await act(async () => {
    modalNovo().querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await esperarEfeitos();
  const criar = api.post.mock.calls.filter(([url]) => url === '/almoxarifado/recebimentos');
  expect(criar).toHaveLength(1);
  const itens = criar[0][1].itens;
  const daChapa = itens.find((i) => i.pedido_item_id === 3381);
  expect(daChapa).toBeTruthy();
  expect(Number(daChapa.quantidade)).toBe(300);
  for (const it of itens) {
    expect(Object.keys(it)).not.toEqual(expect.arrayContaining(['unidade_compra']));
    expect(Object.keys(it)).not.toEqual(expect.arrayContaining(['unidade_difere']));
    expect(Object.keys(it)).not.toEqual(expect.arrayContaining(['peso_total']));
  }
});
