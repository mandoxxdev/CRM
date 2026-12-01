/**
 * Etapa 289 (C567; B1687; RN-289.08) — na janela de entrega, a série de um lote que só tem peças em prateleira bloqueada
 * (`lote_so_em_prateleira_bloqueada === true` na listagem de séries) vem apagada, com o lote e o motivo ao lado e uma frase embaixo — a entrega
 * pelo lote das séries seria recusada ("Localização X está bloqueada"). O molde da Etapa 232 (lote impedido). Mock só na fronteira HTTP.
 *
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa289-sai-de-pelo-lote-na-prateleira-bloqueada.md
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaSerieNaPrateleiraBloqueada --watchAll=false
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
  justificativa: 'Teste', criado_em: '2026-12-01T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// Separou 5 no automático, entregou 2: entrega 3.
const item = (extra = {}) => ({
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 5,
  saldo_atual: 20, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
  quantidade_origem_separacao: null, quantidade_separada: 5, quantidade_entregue: 2, quantidade_atendida: 2, quantidade_entregavel: 3,
  ...extra,
});
const PARCIAL = (extra) => ({ ...REQ_BASE, status: 'PARCIALMENTE_ATENDIDA', itens: [item(extra)] });

const BOM = { lote_status: 'ATIVO', lote_validade: null, lote_vencimento_liberado_em: null, lote_esta_impedido: false,
  lote_vencido_sem_liberacao: false };
const linha = (extra) => ({ material_id: 10, separado_outras: 0, lote_livre: null, lote_bloqueado: null, lote_inspecao: null, ...extra });
const XA01 = linha({ id: 2, localizacao_id: 2, localizacao_codigo: 'XA-01', lote_id: 7, lote: 'L1', quantidade: 4, sobra: 4, ...BOM });

// As séries: S1–S3 em L1 (com peças em prateleira livre), S4–S5 em L2 (só em prateleira bloqueada, `lote_so_em_prateleira_bloqueada`).
const SIT_L1 = { lote_status: 'ATIVO', lote_validade: null, lote_esta_impedido: false, lote_vencido_sem_liberacao: false,
  lote_so_em_prateleira_bloqueada: false };
const SIT_L2 = { ...SIT_L1, lote_so_em_prateleira_bloqueada: true };
const serie = (id, numero, loteId, lote, sit) => ({ id, numero, material_id: 10, status: 'EM_ESTOQUE', lote_id: loteId, lote_codigo: lote,
  localizacao_id: null, localizacao_descricao: null, ...sit });
const SERIES = (l2 = SIT_L2, l1 = SIT_L1) => [
  serie(101, 'S1', 7, 'L1', l1), serie(102, 'S2', 7, 'L1', l1), serie(103, 'S3', 7, 'L1', l1),
  serie(104, 'S4', 12, 'L2', l2), serie(105, 'S5', 12, 'L2', l2),
];

let container;
let root;
let requisicao;
let series;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  series = SERIES();
  requisicao = PARCIAL();
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...lin } = requisicao;
      return Promise.resolve({ data: [lin] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: [XA01] });
    if (url === '/almoxarifado/materiais/10') return Promise.resolve({ data: { id: 10, controle_serie: 1 } });
    if (url === '/almoxarifado/materiais/10/series?status=EM_ESTOQUE') return Promise.resolve({ data: series });
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: { parcial: true } });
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
const escolher = (select, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  act(() => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
};
const selectEntrega = () => container.querySelector('#entrega-origem-1');
const confirmarJanela = () => botaoPorTexto('Confirmar Entrega');
const caixa = (id) => container.querySelector(`#entrega-series-1 input[data-serie-id="${id}"]`);
const marcar = (id) => act(() => { caixa(id).click(); });
const rotulo = (id) => container.querySelector(`#entrega-series-1 [data-serie-situacao="${id}"]`);
const contador = () => container.querySelector('#entrega-series-contador-1')?.textContent;
const frase = () => container.querySelector('#entrega-series-prateleira-bloqueada-1');
const fraseImpedidas = () => container.querySelector('#entrega-series-impedidas-1');
const desabilitadas = () => [101, 102, 103, 104, 105].filter((id) => caixa(id) && caixa(id).disabled);
const FRASE = 'Séries de lote guardado só em prateleira bloqueada vêm apagadas: só saem depois que a prateleira for desbloqueada na tela '
  + 'Localizações.';

describe('Etapa 289: a entrega não deixa marcar série de lote só em prateleira bloqueada', () => {
  test('[RN-289.08] no automático: as séries de L2 apagadas com o rótulo, as de L1 livres, e a frase', async () => {
    await abrirJanela();
    escolher(selectEntrega(), '');
    expect(desabilitadas()).toEqual([104, 105]);
    expect(rotulo(104).textContent).toBe(' · lote L2 — só em prateleira bloqueada: não sai');
    expect(rotulo(105).textContent).toBe(' · lote L2 — só em prateleira bloqueada: não sai');
    expect(rotulo(101)).toBeNull();
    expect(frase().textContent).toBe(FRASE);
    expect(fraseImpedidas()).toBeNull();
    marcar(101); marcar(102); marcar(103);
    expect(contador()).toBe('3 de 3');
    await act(async () => { confirmarJanela().click(); });
    const [, corpo] = api.put.mock.calls.find(([u]) => u.endsWith('/entregar'));
    expect(corpo.itens_atendidos[0]).toMatchObject({ item_id: 1, quantidade_atendida: 3, serie_ids: [101, 102, 103] });
  });

  test('[RN-289.08 controle] sem o campo, ou com false: todas livres, sem rótulo nem frase', async () => {
    series = SERIES(SIT_L1);
    await abrirJanela();
    escolher(selectEntrega(), '');
    expect(desabilitadas()).toEqual([]);
    expect(rotulo(104)).toBeNull();
    expect(frase()).toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    series = SERIES().map(({ lote_so_em_prateleira_bloqueada, ...s }) => s);
    await abrirJanela();
    escolher(selectEntrega(), '');
    expect(desabilitadas()).toEqual([]);
    expect(frase()).toBeNull();
  });

  test('[RN-289.08] só `=== true` conta: 1 ou "true" não apaga', async () => {
    series = SERIES().map((s) => (s.id === 104 ? { ...s, lote_so_em_prateleira_bloqueada: 1 }
      : s.id === 105 ? { ...s, lote_so_em_prateleira_bloqueada: 'true' } : s));
    await abrirJanela();
    escolher(selectEntrega(), '');
    expect(desabilitadas()).toEqual([]);
    expect(rotulo(104)).toBeNull();
    expect(frase()).toBeNull();
  });

  test('[RN-289.08] o lote impedido diz a situação dele (a regra da 232 vem primeiro), mesmo com o campo novo', async () => {
    series = SERIES({ ...SIT_L2, lote_status: 'BLOQUEADO', lote_esta_impedido: true });
    await abrirJanela();
    escolher(selectEntrega(), '');
    expect(desabilitadas()).toEqual([104, 105]);
    expect(rotulo(104).textContent).toBe(' · lote L2 — Bloqueado: não sai');
    expect(fraseImpedidas()).not.toBeNull();
    expect(frase()).toBeNull();
  });

  test('[RN-289.08] a entrega recusada relê as séries: a marcada cujo lote ficou só na bloqueada é desmarcada e apagada', async () => {
    series = SERIES(SIT_L1);
    await abrirJanela();
    escolher(selectEntrega(), '');
    marcar(101); marcar(102); marcar(103);
    expect(confirmarJanela().disabled).toBe(false);
    api.put.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Chapa 3mm: Localização XB-01 está bloqueada' } } });
    series = SERIES(SIT_L1, SIT_L2);
    await act(async () => { confirmarJanela().click(); });
    expect(desabilitadas()).toEqual([101, 102, 103]);
    expect([101, 102, 103].map((id) => caixa(id).checked)).toEqual([false, false, false]);
    expect(rotulo(101).textContent).toBe(' · lote L1 — só em prateleira bloqueada: não sai');
    expect(contador()).toBe('0 de 3');
    expect(confirmarJanela().disabled).toBe(true);
  });
});
