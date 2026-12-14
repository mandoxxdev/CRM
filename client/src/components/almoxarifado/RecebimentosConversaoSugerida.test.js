/**
 * Etapa 349 (RN-349.06, B144/B1749, D-330 respondida pelo André em 14/12/2026) — o recebimento SUGERE a quantidade convertida pelo peso
 * quando o item foi comprado numa unidade diferente da do estoque. Quem converte é o servidor (o `saldo_pendente` da linha com `conversao`
 * já vem na unidade do estoque); a tela preenche o campo com ele (editável) e diz no aviso de onde veio a conta. Sem conversão (sem peso),
 * fica o aviso da 338, igual.
 *
 * Mensagens literais congeladas no plano (`docs/superpowers/plans/2026-12-14-compras-etapa349-conversao-sugerida-e-aviso-de-unidade.md`),
 * escritas aqui por extenso. Harness: o de `RecebimentosAvisoUnidade.test.js` (mock só na fronteira HTTP, contra o contrato da -aux).
 *
 * Executar:
 *   cd client && CI=true npx react-scripts test --watchAll=false src/components/almoxarifado/RecebimentosConversaoSugerida.test.js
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
  id: 349, numero: 'PC-2026-349', fornecedor_nome: 'Aços Vale Ltda', fornecedor_cnpj: '11.111.111/0001-11',
  status: 'aprovado', quantidade_pedida: 372, quantidade_recebida: 0, saldo_pendente: 372, situacao_recebimento: 'ABERTO',
}];

const linha = (id, materialId, nome, campos) => ({
  id, material_id: materialId, material_nome: nome, material_codigo: `ALM-${materialId}`, codigo: `ALM-${materialId}`,
  descricao: nome, quantidade_recebida: 0, ...campos,
});
// 3491: chapa PC comprada em 350 kg, 7 kg/PC no cadastro — converte pelo cadastro (saldo 50 PC).
// 3492: barra KG comprada em 12 pç com 480,5 kg — converte pelo peso do pedido (saldo 480,5 KG).
// 3493: PAR comprado em 10 pç com 5 kg, 1 kg/PAR no cadastro — converte pelos dois (saldo 5 PAR).
// 3494: chapa PC comprada em 70 kg SEM peso no cadastro — não converte: só o aviso da 338, saldo 70.
const ITENS = [
  linha(3491, 91, 'Chapa 3/16', {
    unidade: 'PC', quantidade: 350, saldo_pendente: 50, saldo_pendente_material: 50,
    unidade_compra: 'kg', peso_total: 350, unidade_estoque: 'PC', unidade_difere: true,
    conversao: { fator: 1 / 7, peso_do_pedido: false, peso_unitario: 7 },
  }),
  linha(3492, 92, 'Barra redonda', {
    unidade: 'KG', quantidade: 12, saldo_pendente: 480.5, saldo_pendente_material: 480.5,
    unidade_compra: 'pc', peso_total: 480.5, unidade_estoque: 'KG', unidade_difere: true,
    conversao: { fator: 480.5 / 12, peso_do_pedido: true, peso_unitario: null },
  }),
  linha(3493, 93, 'Luva de raspa', {
    unidade: 'PAR', quantidade: 10, saldo_pendente: 5, saldo_pendente_material: 5,
    unidade_compra: 'pc', peso_total: 5, unidade_estoque: 'PAR', unidade_difere: true,
    conversao: { fator: 0.5, peso_do_pedido: true, peso_unitario: 1 },
  }),
  linha(3494, 94, 'Chapa sem peso', {
    unidade: 'PC', quantidade: 70, saldo_pendente: 70, saldo_pendente_material: 70,
    unidade_compra: 'kg', peso_total: 70, unidade_estoque: 'PC', unidade_difere: true, conversao: null,
  }),
];

const AVISO_CHAPA = 'Comprado em kg (350 kg) — o estoque conta em PC: a quantidade sugerida foi convertida pelo peso (7 kg por PC no '
  + 'cadastro do material). Confira antes de salvar.';
const AVISO_BARRA = 'Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: a quantidade sugerida foi convertida pelo peso (480,5 kg '
  + 'no pedido). Confira antes de salvar.';
const AVISO_PAR = 'Comprado em pç (10 pç, 5 kg) — o estoque conta em PAR: a quantidade sugerida foi convertida pelo peso (5 kg no pedido, '
  + '1 kg por PAR no cadastro do material). Confira antes de salvar.';
const AVISO_SEM_PESO = 'Comprado em kg (70 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar.';
let container; let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/recebimentos') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [] });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra') return Promise.resolve({ data: PEDIDOS });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra/349/itens') return Promise.resolve({ data: ITENS });
    if (url === '/almoxarifado/recebimentos-aux/pedidos-compra/349') return Promise.reject(new Error('sem documento'));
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
  await selecionar(selectPorLabel('Número do Pedido de Compra'), '349');
}

test('(349-a) [RN-349.06] o campo nasce na quantidade convertida e o aviso diz de onde veio a conta; sem peso, o aviso da 338', async () => {
  await renderizar();
  await escolherPedido();

  expect(inputQtd(3491).value).toBe('50');
  expect(aviso(3491).textContent).toBe(AVISO_CHAPA);
  expect(inputQtd(3492).value).toBe('480.5');
  expect(aviso(3492).textContent).toBe(AVISO_BARRA);
  expect(inputQtd(3493).value).toBe('5');
  expect(aviso(3493).textContent).toBe(AVISO_PAR);
  // Sem conversão: o aviso de antes, sem falar em conta, e o campo no saldo da linha.
  expect(inputQtd(3494).value).toBe('70');
  expect(aviso(3494).textContent).toBe(AVISO_SEM_PESO);
});

test('(349-b) [RN-349.06] a sugestão é editável e o POST leva o que foi digitado, sem campo novo', async () => {
  await renderizar();
  await escolherPedido();
  expect(inputQtd(3491).value).toBe('50');                  // premissa: a sugestão está no campo
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  await act(async () => {
    setter.call(inputQtd(3491), '49');
    inputQtd(3491).dispatchEvent(new Event('input', { bubbles: true }));
  });
  await esperarEfeitos();
  expect(inputQtd(3491).value).toBe('49');

  await act(async () => {
    modalNovo().querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await esperarEfeitos();
  const criar = api.post.mock.calls.filter(([url]) => url === '/almoxarifado/recebimentos');
  expect(criar).toHaveLength(1);
  const itens = criar[0][1].itens;
  expect(Number(itens.find((i) => i.pedido_item_id === 3491).quantidade)).toBe(49);
  expect(Number(itens.find((i) => i.pedido_item_id === 3492).quantidade)).toBe(480.5);
  for (const it of itens) {
    expect(Object.keys(it)).not.toEqual(expect.arrayContaining(['conversao']));
    expect(Object.keys(it)).not.toEqual(expect.arrayContaining(['unidade_compra']));
  }
});
