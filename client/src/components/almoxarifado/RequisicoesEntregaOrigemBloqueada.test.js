/**
 * Etapa 287 (C570; B1682) — a peça separada de uma prateleira que foi bloqueada depois: o detalhe manda `origem_separacao_bloqueada`; o botão
 * de um clique vem apagado com a frase (a entrega sairia de lá e seria recusada); a janela abre o item em "Escolha de onde sai", com a frase da
 * prateleira, e a linha da prateleira bloqueada no "Sai de" vem apagada. Mock só na fronteira HTTP.
 *
 * Cobre: RN-287.07 e RN-287.08.
 * Plano: docs/superpowers/plans/2026-12-01-almoxarifado-etapa287-entrega-segunda-rodada-e-origem-bloqueada.md
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaOrigemBloqueada --watchAll=false </dev/null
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
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL', status: 'EM_SEPARACAO',
  solicitante_id: 99, solicitante_nome: 'Almoxarife Teste', setor: 'Produção',
  justificativa: 'Teste', criado_em: '2026-12-01T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// Separou 3 de XA-01 (sem lote), nada entregue — XA-01 bloqueada depois (`bloqueada` liga o campo).
const item = (bloqueada, extra = {}) => ({
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 3,
  saldo_atual: 8, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: 2, lote_separacao_id: null, origem_separacao_codigo: 'XA-01', lote_separacao_codigo: null,
  quantidade_origem_separacao: 3, quantidade_separada: 3, quantidade_entregue: 0, quantidade_atendida: 0, quantidade_entregavel: 3,
  lote_separacao_status: null, lote_separacao_validade: null, lote_separacao_esta_impedido: false, lote_separacao_vencido_sem_liberacao: false,
  ...(bloqueada === undefined ? {} : { origem_separacao_bloqueada: bloqueada }), ...extra,
});
const SEM_LOTE = { lote_status: null, lote_validade: null, lote_vencimento_liberado_em: null, lote_esta_impedido: false,
  lote_vencido_sem_liberacao: false };
const linha = (extra) => ({ material_id: 10, separado_outras: 0, lote_livre: null, lote_bloqueado: null, lote_inspecao: null, lote_id: null,
  lote: null, ...SEM_LOTE, ...extra });
const XA01 = (bloq) => linha({ id: 1, localizacao_id: 2, localizacao_codigo: 'XA-01', quantidade: 3, sobra: 0, localizacao_bloqueada: bloq });
const P01 = linha({ id: 2, localizacao_id: 5, localizacao_codigo: 'P-01', quantidade: 5, sobra: 5, localizacao_bloqueada: false });

let container;
let root;
let requisicao;
let saldos;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  saldos = [XA01(true), P01];
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...lin } = requisicao;
      return Promise.resolve({ data: [lin] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: saldos });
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

async function renderizar() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=55']}>
        <RequisicoesList />
      </MemoryRouter>
    );
  });
}
async function remontar() {
  act(() => root.unmount());
  root = createRoot(container);
  await renderizar();
}
const botaoPorTexto = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(texto));
const clicar = async (texto) => { await act(async () => { botaoPorTexto(texto).click(); }); };
const escolher = (select, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  act(() => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
};
const UM_CLIQUE = 'Confirmar Entrega e Baixar Estoque';
const JANELA = 'Entregar escolhendo de onde sai';
const umClique = () => botaoPorTexto(UM_CLIQUE);
const confirmarJanela = () => container.querySelector('.almox-modal-footer .btn-almox-primary');
const selectEntrega = () => container.querySelector('#entrega-origem-1');
const textos = (select) => [...select.options].map((o) => o.textContent);
const desabilitadas = (select) => [...select.options].filter((o) => o.disabled).map((o) => o.value);
const fraseUmClique = () => container.querySelector('#entrega-direta-lote-impedido');
const fraseItem = () => container.querySelector('#entrega-dica-lote-impedido-1');
const FRASE_UM_CLIQUE = 'Chapa 3mm: separado de XA-01 — a prateleira está bloqueada. A entrega direta sairia de lá e seria recusada — use '
  + '"Entregar escolhendo de onde sai…".';
const FRASE_JANELA = 'Já separado de XA-01: a prateleira está bloqueada. Essa parte não sai até a prateleira ser desbloqueada na tela '
  + 'Localizações — na entrega, escolha outro endereço.';
const OPCAO_ESCOLHER = 'Escolha de onde sai (a prateleira da separação está bloqueada)';

describe('Etapa 287: a prateleira da separação bloqueada depois (C570)', () => {
  test('[RN-287.07] o um clique vem apagado com a frase da prateleira; sem o campo (ou false), ativo', async () => {
    requisicao = { ...REQ_BASE, itens: [item(true)] };
    await renderizar();
    expect(umClique().disabled).toBe(true);
    expect(umClique().getAttribute('title'))
      .toBe('O lote ou a prateleira de onde a peça foi separada não sai — use "Entregar escolhendo de onde sai…"');
    expect(fraseUmClique().textContent).toBe(FRASE_UM_CLIQUE);
    // controle: false e sem o campo
    for (const v of [false, undefined]) {
      requisicao = { ...REQ_BASE, itens: [item(v)] };
      // eslint-disable-next-line no-await-in-loop
      await remontar();
      expect(umClique().disabled).toBe(false);
      expect(fraseUmClique()).toBeNull();
    }
  });

  test('[RN-287.07] a parte planejada toda entregue (o resto da caixa no automático): o campo não apaga o um clique', async () => {
    requisicao = { ...REQ_BASE, status: 'EM_SEPARACAO',
      itens: [item(true, { quantidade_solicitada: 5, quantidade_separada: 5, quantidade_entregue: 3, quantidade_atendida: 3,
        quantidade_origem_separacao: 0, quantidade_entregavel: 2 })] };
    await renderizar();
    expect(umClique().disabled).toBe(false);
    expect(fraseUmClique()).toBeNull();
    // metade positiva: a mesma caixa com a parte pendente apaga
    requisicao = { ...REQ_BASE, status: 'EM_SEPARACAO',
      itens: [item(true, { quantidade_solicitada: 5, quantidade_separada: 5, quantidade_entregue: 3, quantidade_atendida: 3,
        quantidade_origem_separacao: 2, quantidade_entregavel: 2 })] };
    await remontar();
    expect(umClique().disabled).toBe(true);
  });

  test('[RN-287.08] a janela abre em "Escolha de onde sai", com a frase; a prateleira bloqueada vem apagada; o Confirmar espera a escolha', async () => {
    requisicao = { ...REQ_BASE, itens: [item(true)] };
    await renderizar();
    await clicar(JANELA);
    expect(selectEntrega().value).toBe('__escolher__');
    expect(textos(selectEntrega())).toEqual([OPCAO_ESCOLHER, 'Qualquer endereço (automático)', expect.stringContaining('XA-01'),
      expect.stringContaining('P-01')]);
    expect(textos(selectEntrega())[2]).toContain(' — prateleira bloqueada');
    expect(textos(selectEntrega())[3]).not.toContain('bloqueada');
    expect(desabilitadas(selectEntrega())).toEqual(['2:']);
    expect(fraseItem().textContent).toBe(FRASE_JANELA);
    expect(confirmarJanela().disabled).toBe(true);
    escolher(selectEntrega(), '5:');
    expect(confirmarJanela().disabled).toBe(false);
    expect(fraseItem()).toBeNull();
    await act(async () => { confirmarJanela().click(); });
    const [, corpo] = api.put.mock.calls.find(([u]) => u.endsWith('/entregar'));
    expect(corpo.itens_atendidos).toEqual([expect.objectContaining({ item_id: 1, quantidade_atendida: 3, localizacao_origem_id: 5 })]);
  });

  test('[RN-287.08 controle] prateleira livre: a janela abre na planejada, sem a opção nova nem frase, nada apagado', async () => {
    requisicao = { ...REQ_BASE, itens: [item(false)] };
    saldos = [XA01(false), P01];
    await renderizar();
    await clicar(JANELA);
    expect(selectEntrega().value).toBe('2:');
    expect(textos(selectEntrega())).not.toContain(OPCAO_ESCOLHER);
    expect(desabilitadas(selectEntrega())).toEqual([]);
    expect(fraseItem()).toBeNull();
    expect(confirmarJanela().disabled).toBe(false);
  });
});
