/**
 * Etapa 326 (D (289) 2; B1708; RN-326.04 a .07) — na janela de entrega, a série de um lote cujas peças em prateleira livre já saem por um item
 * ANTERIOR da mesma entrega vem apagada: a entrega pelo lote das séries tira primeiro da prateleira livre, e o item seguinte acharia só a
 * bloqueada (a porta recusa: "Localização X está bloqueada"). A listagem diz quanto do lote está em prateleira livre (`lote_saldo_livre`); a
 * janela desconta o que os itens anteriores do mesmo material, no automático, levam desse lote. Mock só na fronteira HTTP.
 *
 * Plano: docs/superpowers/plans/2026-12-10-almoxarifado-etapa326-serie-de-lote-esvaziado-na-mesma-entrega.md
 * Servidor: server/tests/api/entregaSerieDeLoteEsvaziadoNaMesmaEntrega.api.test.js
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaSerieDeLoteEsvaziado --watchAll=false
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
  justificativa: 'Teste', criado_em: '2026-12-10T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// Dois itens do mesmo material, cada um separado 2 no automático (sem prateleira da separação) e 1 já entregue: entrega 1 de cada.
const item = (id, extra = {}) => ({
  id, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 2,
  saldo_atual: 20, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
  quantidade_origem_separacao: null, quantidade_separada: 2, quantidade_entregue: 1, quantidade_atendida: 1, quantidade_entregavel: 1,
  ...extra,
});
const REQ = () => ({ ...REQ_BASE, status: 'PARCIALMENTE_ATENDIDA', itens: [item(1), item(2)] });

// L1: SA numa prateleira livre, SB numa bloqueada (livre 1 de 2); L2: S1 e S2, tudo livre.
const SIT = { lote_status: 'ATIVO', lote_validade: null, lote_esta_impedido: false, lote_vencido_sem_liberacao: false,
  lote_so_em_prateleira_bloqueada: false };
const serie = (id, numero, loteId, lote, extra) => ({ id, numero, material_id: 10, status: 'EM_ESTOQUE', lote_id: loteId, lote_codigo: lote,
  localizacao_id: null, localizacao_descricao: null, ...SIT, ...extra });
const SERIES = (l1 = { lote_saldo_livre: 1, lote_saldo_positivo: 2 }) => [
  serie(101, 'SA', 7, 'L1', l1), serie(102, 'SB', 7, 'L1', l1),
  serie(103, 'S1', 12, 'L2', { lote_saldo_livre: 2, lote_saldo_positivo: 2 }),
  serie(104, 'S2', 12, 'L2', { lote_saldo_livre: 2, lote_saldo_positivo: 2 }),
];

let container;
let root;
let requisicao;
let series;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  series = SERIES();
  requisicao = REQ();
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...lin } = requisicao;
      return Promise.resolve({ data: [lin] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: [] });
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
const frase = (it) => container.querySelector(`#entrega-series-lote-esvaziado-${it}`);
const desabilitadas = (it) => [101, 102, 103, 104].filter((id) => caixa(it, id) && caixa(it, id).disabled);
const ROTULO = ' · lote L1 — o que está em prateleira livre já sai por um item acima: não sai';
const FRASE = 'Séries de lote cujas peças em prateleira livre já saem por um item acima desta entrega vêm apagadas: o resto do lote está em '
  + 'prateleira bloqueada. Escolha séries de outro lote, ou desmarque as do item acima.';

describe('Etapa 326: a entrega não sugere série de lote esvaziado por outro item da mesma entrega', () => {
  test('[RN-326.04] SA marcada no item 1: no item 2, SB vem apagada com o rótulo e a frase; uma série do L2 entrega', async () => {
    await abrirJanela();
    expect(desabilitadas(2)).toEqual([]);
    marcar(1, 101);
    expect(desabilitadas(2)).toEqual([101, 102]); // SA: já escolhida no item 1; SB: o L1 livre sai pelo item 1
    expect(rotulo(2, 102).textContent).toBe(ROTULO);
    expect(rotulo(2, 101)).toBeNull();
    expect(frase(2).textContent).toBe(FRASE);
    expect(frase(1)).toBeNull(); // o item 1 vem antes: nada lhe é tirado
    expect(rotulo(1, 102)).toBeNull(); // no item 1 as outras vêm apagadas só porque ele já tem a quantidade
    marcar(2, 103);
    await act(async () => { confirmarJanela().click(); });
    const [, corpo] = api.put.mock.calls.find(([u]) => u.endsWith('/entregar'));
    expect(corpo.itens_atendidos).toEqual([
      expect.objectContaining({ item_id: 1, quantidade_atendida: 1, serie_ids: [101] }),
      expect.objectContaining({ item_id: 2, quantidade_atendida: 1, serie_ids: [103] }),
    ]);
  });

  test('[RN-326.05] qualquer série do L1 no item 1 esvazia o livre (a saída não segue a prateleira da série): SB no item 1 apaga SA no item 2', async () => {
    await abrirJanela();
    marcar(1, 102);
    expect(desabilitadas(2)).toEqual([101, 102]);
    expect(rotulo(2, 101).textContent).toBe(ROTULO);
  });

  test('[RN-326.06] a marcada no item 2 antes do item 1: fica marcada com o rótulo, dá para desmarcar, e o Confirmar fica travado', async () => {
    await abrirJanela();
    marcar(2, 102);
    marcar(1, 101);
    expect(caixa(2, 102).checked).toBe(true);
    expect(caixa(2, 102).disabled).toBe(false);
    expect(rotulo(2, 102).textContent).toBe(ROTULO);
    expect(confirmarJanela().disabled).toBe(true);
    marcar(2, 102);
    expect(caixa(2, 102).checked).toBe(false);
    expect(caixa(2, 102).disabled).toBe(true);
    marcar(2, 104);
    expect(confirmarJanela().disabled).toBe(false);
  });

  test('[RN-326.07 controle] o lote com livre que sobra, sem o campo, ou sem peça bloqueada: nada apagado', async () => {
    const casos = [{ lote_saldo_livre: 2, lote_saldo_positivo: 3 }, { lote_saldo_livre: null, lote_saldo_positivo: 2 },
      { lote_saldo_positivo: 2 }, { lote_saldo_livre: 1, lote_saldo_positivo: 1 }];
    for (const l1 of casos) {
      series = SERIES(l1);
      // eslint-disable-next-line no-await-in-loop
      await abrirJanela();
      marcar(1, 101);
      expect(desabilitadas(2)).toEqual([101]);
      expect(frase(2)).toBeNull();
      act(() => root.unmount());
      root = createRoot(container);
    }
  });
});
