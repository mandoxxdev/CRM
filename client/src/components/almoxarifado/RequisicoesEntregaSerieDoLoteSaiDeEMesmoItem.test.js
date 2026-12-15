/**
 * Etapa 369 (D (326) 1 e D (365) 2; B1814; RN-369.05 a .09) — na janela de entrega, o livre do lote das séries (`lote_saldo_livre`) é
 * descontado também (1) pelo item ACIMA que sai por um "Sai de" daquele lote ou pela parte da separação nele, e (2) pelas outras séries do
 * mesmo lote marcadas no PRÓPRIO item. Antes a janela deixava marcar e a entrega recusava só no Confirmar ("Localização X está bloqueada").
 * Mock só na fronteira HTTP.
 *
 * Plano: docs/superpowers/plans/2026-12-14-almoxarifado-etapa369-numero-da-janela-e-series.md
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaSerieDoLoteSaiDeEMesmoItem --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicoesList from './RequisicoesList';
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
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 99, nome: 'Almoxarife Teste', role: 'admin' } }),
}));
jest.mock('./RequisicoesMaterialContext', () => ({
  useRequisicoesMaterialContext: () => ({ warehouseMode: true, basePath: '', setor: null }),
}));

const REQ_BASE = {
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL',
  solicitante_id: 99, solicitante_nome: 'Almoxarife Teste', setor: 'Produção',
  justificativa: 'Teste', criado_em: '2026-12-14T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// cada item separado 2 no automático e 1 já entregue: entrega 1
const item = (id, extra = {}) => ({
  id, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 2,
  saldo_atual: 20, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
  quantidade_origem_separacao: null, quantidade_separada: 2, quantidade_entregue: 1, quantidade_atendida: 1, quantidade_entregavel: 1,
  ...extra,
});

// L1: SA em A-01 (livre), SB numa bloqueada (livre 1 de 2); L2: S1 e S2, tudo livre.
const SIT = { lote_status: 'ATIVO', lote_validade: null, lote_esta_impedido: false, lote_vencido_sem_liberacao: false,
  lote_so_em_prateleira_bloqueada: false };
const serie = (id, numero, loteId, lote, extra) => ({ id, numero, material_id: 10, status: 'EM_ESTOQUE', lote_id: loteId, lote_codigo: lote,
  localizacao_id: null, localizacao_descricao: null, ...SIT, ...extra });
const SERIES = (l1 = { lote_saldo_livre: 1, lote_saldo_positivo: 2 }) => [
  serie(101, 'SA', 7, 'L1', l1), serie(102, 'SB', 7, 'L1', l1),
  serie(103, 'S1', 12, 'L2', { lote_saldo_livre: 2, lote_saldo_positivo: 2 }),
  serie(104, 'S2', 12, 'L2', { lote_saldo_livre: 2, lote_saldo_positivo: 2 }),
];
const linha = (extra) => ({ material_id: 10, separado_outras: 0, lote_livre: null, lote_bloqueado: null, lote_inspecao: null,
  lote_status: 'ATIVO', lote_esta_impedido: false, lote_vencido_sem_liberacao: false, ...extra });
const SALDOS = [linha({ id: 1, localizacao_id: 1, localizacao_codigo: 'A-01', lote_id: 7, lote: 'L1', quantidade: 1, sobra: 1 }),
  linha({ id: 3, localizacao_id: 3, localizacao_codigo: 'C-03', lote_id: 12, lote: 'L2', quantidade: 2, sobra: 2 })];

let container;
let root;
let requisicao;
let series;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  series = SERIES();
  requisicao = { ...REQ_BASE, status: 'PARCIALMENTE_ATENDIDA', itens: [item(1), item(2)] };
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...lin } = requisicao;
      return Promise.resolve({ data: [lin] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: SALDOS });
    if (url === '/almoxarifado/materiais/10') return Promise.resolve({ data: { id: 10, controle_serie: 1 } });
    if (url === '/almoxarifado/materiais/10/series?status=EM_ESTOQUE') return Promise.resolve({ data: series });
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: { parcial: false } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function abrirJanela() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=55']}>
        <RequisicoesList />
      </MemoryRouter>
    );
  });
  const b = [...container.querySelectorAll('button')].find((x) => x.textContent.trim().includes('Completar Entrega'));
  await act(async () => { b.click(); });
}
const botaoPorTexto = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(texto));
const confirmarJanela = () => botaoPorTexto('Confirmar Entrega');
const caixa = (it, id) => container.querySelector(`#entrega-series-${it} input[data-serie-id="${id}"]`);
const marcar = (it, id) => act(() => { caixa(it, id).click(); });
const rotulo = (it, id) => container.querySelector(`#entrega-series-${it} [data-serie-situacao="${id}"]`);
const fraseAcima = (it) => container.querySelector(`#entrega-series-lote-esvaziado-${it}`);
const fraseNoItem = (it) => container.querySelector(`#entrega-series-lote-esvaziado-no-item-${it}`);
const desabilitadas = (it) => [101, 102, 103, 104].filter((id) => caixa(it, id) && caixa(it, id).disabled);
const escolher = (select, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  act(() => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
};
const digitar = (input, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
};
const ROTULO_ACIMA = ' · lote L1 — o que está em prateleira livre já sai por um item acima: não sai';
const ROTULO_ITEM = ' · lote L1 — o que está em prateleira livre já sai por outra série deste item: não sai';
const FRASE_ITEM = 'Este item já tem marcadas todas as séries que o lote tem em prateleira livre: o resto do lote está em prateleira '
  + 'bloqueada. Escolha as outras séries de outro lote.';

describe('Etapa 369: a janela de entrega conta o "Sai de", a parte da separação e as séries do próprio item no livre do lote', () => {
  test('[RN-369.05] (D (326) 1) o item 1 com "Sai de" A-01 — L1: no item 2 as séries do L1 vêm apagadas ("… por um item acima")', async () => {
    await abrirJanela();
    expect(desabilitadas(2)).toEqual([]); // a metade positiva: nada apagado antes
    escolher(container.querySelector('#entrega-origem-1'), '1:7');
    marcar(1, 101);
    expect(desabilitadas(2)).toEqual([101, 102]);
    expect(rotulo(2, 102).textContent).toBe(ROTULO_ACIMA);
    expect(fraseAcima(2)).not.toBeNull();
    // o "Sai de" de outro lote (C-03 — L2) não tira do L1
    escolher(container.querySelector('#entrega-origem-1'), '3:12');
    marcar(1, 103);
    expect(desabilitadas(2)).toEqual([103]);
    expect(rotulo(2, 102)).toBeNull();
  });

  test('[RN-369.06] (D (326) 1) o item 1 separado de A-01 — L1 (a parte da separação): no item 2 SB vem apagada', async () => {
    requisicao = { ...requisicao, itens: [item(1, { origem_separacao_id: 1, lote_separacao_id: 7, origem_separacao_codigo: 'A-01',
      lote_separacao_codigo: 'L1', quantidade_origem_separacao: 1 }), item(2)] };
    await abrirJanela();
    marcar(1, 101);
    expect(desabilitadas(2)).toEqual([101, 102]);
    expect(rotulo(2, 102).textContent).toBe(ROTULO_ACIMA);
  });

  test('[RN-369.07] (D (365) 2) no MESMO item de 2: marcada SA, SB vem apagada ("… por outra série deste item") com a frase; S1 não', async () => {
    requisicao = { ...requisicao, itens: [item(1, { quantidade_solicitada: 3, quantidade_separada: 3, quantidade_entregavel: 2 })] };
    await abrirJanela();
    const qtd = container.querySelector('#entrega-series-1').parentElement.parentElement.querySelector('input.almox-count-input');
    if (qtd && qtd.value !== '2') digitar(qtd, '2');
    expect(desabilitadas(1)).toEqual([]);
    marcar(1, 101);
    expect(desabilitadas(1)).toEqual([102]);
    expect(rotulo(1, 102).textContent).toBe(ROTULO_ITEM);
    expect(fraseNoItem(1).textContent).toBe(FRASE_ITEM);
    expect(rotulo(1, 101)).toBeNull(); // a marcada cabe
    marcar(1, 101); // desmarcada: nada apagado
    expect(desabilitadas(1)).toEqual([]);
    expect(fraseNoItem(1)).toBeNull();
  });

  test('[RN-369.08] (D (365) 2) com livre 2 as duas séries do L1 cabem no mesmo item; com livre 1 (prateleira bloqueada depois, janela aberta de novo) a segunda vem apagada e o Confirmar fica travado', async () => {
    requisicao = { ...requisicao, itens: [item(1, { quantidade_solicitada: 3, quantidade_separada: 3, quantidade_entregavel: 2 })] };
    series = SERIES({ lote_saldo_livre: 2, lote_saldo_positivo: 3 });
    await abrirJanela();
    const qtd = container.querySelector('#entrega-series-1').parentElement.parentElement.querySelector('input.almox-count-input');
    if (qtd && qtd.value !== '2') digitar(qtd, '2');
    marcar(1, 101); marcar(1, 102);
    expect(confirmarJanela().disabled).toBe(false); // livre 2: as duas cabem
    // a prateleira de uma delas foi bloqueada: relida a lista (a mesma porta do reler), livre 1
    series = SERIES({ lote_saldo_livre: 1, lote_saldo_positivo: 2 });
    await act(async () => { root.unmount(); });
    root = createRoot(container);
    await abrirJanela();
    if (qtd) {
      const q2 = container.querySelector('#entrega-series-1').parentElement.parentElement.querySelector('input.almox-count-input');
      if (q2 && q2.value !== '2') digitar(q2, '2');
    }
    marcar(1, 101);
    expect(caixa(1, 102).disabled).toBe(true);
    expect(confirmarJanela().disabled).toBe(true); // 1 de 2 séries: travado pela contagem; a outra do L1 não entra
  });

  test('[RN-369.09 controle] livre que sobra (2 de 3) ou sem peça bloqueada: nada apagado no mesmo item', async () => {
    for (const l1 of [{ lote_saldo_livre: 2, lote_saldo_positivo: 3 }, { lote_saldo_livre: 1, lote_saldo_positivo: 1 }, { lote_saldo_positivo: 2 }]) {
      requisicao = { ...REQ_BASE, status: 'PARCIALMENTE_ATENDIDA',
        itens: [item(1, { quantidade_solicitada: 3, quantidade_separada: 3, quantidade_entregavel: 2 })] };
      series = SERIES(l1);
      // eslint-disable-next-line no-await-in-loop
      await abrirJanela();
      const qtd = container.querySelector('#entrega-series-1').parentElement.parentElement.querySelector('input.almox-count-input');
      if (qtd && qtd.value !== '2') digitar(qtd, '2');
      marcar(1, 101);
      expect(desabilitadas(1)).toEqual([]);
      expect(fraseNoItem(1)).toBeNull();
      act(() => root.unmount());
      root = createRoot(container);
    }
  });
});
