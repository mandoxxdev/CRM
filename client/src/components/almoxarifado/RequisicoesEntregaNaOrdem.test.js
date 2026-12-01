/**
 * Etapa 285 (C566) — a janela de entrega e o um clique pré-preenchem o que os itens do mesmo material levam JUNTOS (o número da Fila).
 *
 * - O campo vem do detalhe (GET /requisicoes/:id, aditivo): `saldo_entregavel_na_ordem` — o entregável de cada item na ordem do pedido, pela
 *   simulação da porta, só quando um lote do material tem saldo só em prateleira bloqueada.
 * - RN-285.05: o pré-preenchimento é o menor entre a conta da tela e o campo — o T6 abre com 4 e vazio (antes 4 e 1, que a entrega recusava
 *   junto, sem baixar nada); o um clique manda só o item 1. O máximo digitável não muda (B1674).
 * - RN-285.06: sem o campo, a conta de antes; com o campo acima da conta da tela, a conta da tela.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaNaOrdem --watchAll=false </dev/null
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

const ITEM_BASE = {
  material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 3,
  saldo_atual: 8, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
  quantidade_separada: 3, quantidade_entregue: 0, quantidade_atendida: 0,
};
const REQ_BASE = {
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL', status: 'PRONTA_PARA_RETIRADA',
  solicitante_id: 99, solicitante_nome: 'Almoxarife Teste', setor: 'Produção',
  justificativa: 'Teste', criado_em: '2026-09-30T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// O T6 da 283 como o servidor o manda (sonda pela rota): cada item sozinho tem o teto do lote 5 (o L2 inteiro) e nenhuma parte própria.
const item = (id, q, extra = {}) => ({ ...ITEM_BASE, id, quantidade_solicitada: q, quantidade_separada: q, quantidade_entregavel: q,
  saldo_entregavel: q, saldo_entregavel_proprio: q, saldo_entregavel_lote: 5, saldo_entregavel_lote_proprio: 0, ...extra });
const T6 = (naOrdem1, naOrdem2) => ({ ...REQ_BASE, itens: [
  item(1, 4, naOrdem1 === undefined ? {} : { saldo_entregavel_na_ordem: naOrdem1 }),
  item(2, 3, naOrdem2 === undefined ? {} : { saldo_entregavel_na_ordem: naOrdem2 }),
] });

let container;
let root;
let requisicao;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...linha } = requisicao;
      return Promise.resolve({ data: [linha] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: [] });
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

async function renderizar() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=55']}>
        <RequisicoesList />
      </MemoryRouter>
    );
  });
}
const botaoPorTexto = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(texto));
const clicar = async (texto) => { await act(async () => { botaoPorTexto(texto).click(); }); };
const inputs = () => [...container.querySelectorAll('.almox-modal input.almox-count-input')];
const digitar = (input, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
};
const UM_CLIQUE = 'Confirmar Entrega e Baixar Estoque';
const JANELA = 'Entregar escolhendo de onde sai';
const payload = () => api.put.mock.calls.find((c) => c[0] === '/almoxarifado/requisicoes/55/entregar')[1].itens_atendidos;
const fraseUmClique = () => container.querySelector('#entrega-direta-lote-impedido');

describe('Etapa 285: a entrega pré-preenche o que sai junto (C566)', () => {
  test('[RN-285.05] o um clique manda 4 do primeiro e nada do segundo (antes 4 e 1, que a entrega recusava)', async () => {
    requisicao = T6(4, 0);
    await renderizar();
    expect(botaoPorTexto(UM_CLIQUE).disabled).toBe(false);
    await clicar(UM_CLIQUE);
    expect(payload()).toEqual([{ item_id: 1, quantidade_atendida: 4 }]);
  });

  test('[RN-285.05] a janela abre com 4 e vazio; o máximo digitável do segundo continua 1 (B1674)', async () => {
    requisicao = T6(4, 0);
    await renderizar();
    await clicar(JANELA);
    expect(inputs().map((i) => i.value)).toEqual(['4', '']);
    expect(inputs().map((i) => i.max)).toEqual(['4', '1']);
  });

  // Fase 2 (achado 4): o item 2 com a caixa separada de um lote impedido — antes ele entrava no um clique com 1 e o botao se apagava com a frase;
  // com 0 na ordem ele fica de fora, e o um clique entrega so o item 1 (entrega parcial, de proposito).
  test('[RN-285.05b] o item 2 com 0 na ordem nao apaga o um clique pela origem impedida dele: entrega so o item 1', async () => {
    const imp = { origem_separacao_id: 2, lote_separacao_id: 7, origem_separacao_codigo: 'XB-01', lote_separacao_codigo: 'L1',
      quantidade_origem_separacao: 3, lote_separacao_esta_impedido: true, lote_separacao_vencido_sem_liberacao: false };
    requisicao = { ...REQ_BASE, itens: [item(1, 4, { saldo_entregavel_na_ordem: 4 }), item(2, 3, { ...imp, saldo_entregavel_na_ordem: 0 })] };
    await renderizar();
    expect(fraseUmClique()).toBeNull();
    expect(botaoPorTexto(UM_CLIQUE).disabled).toBe(false);
    await clicar(UM_CLIQUE);
    expect(payload()).toEqual([{ item_id: 1, quantidade_atendida: 4 }]);
    // controle: sem o campo, o item 2 entra com 1 e o um clique se apaga com a frase (a regra da 231)
    act(() => root.unmount());
    root = createRoot(container);
    requisicao = { ...REQ_BASE, itens: [item(1, 4), item(2, 3, imp)] };
    await renderizar();
    expect(botaoPorTexto(UM_CLIQUE).disabled).toBe(true);
    expect(fraseUmClique().textContent).toContain('Chapa 3mm: separado de XB-01 — lote L1');
  });

  test('[RN-285.06] sem o campo, a conta de antes: 4 e 1', async () => {
    requisicao = T6();
    await renderizar();
    await clicar(UM_CLIQUE);
    expect(payload()).toEqual([{ item_id: 1, quantidade_atendida: 4 }, { item_id: 2, quantidade_atendida: 1 }]);
  });

  test('[RN-285.06] o campo acima da conta da tela não aumenta nada: 4 e 1', async () => {
    requisicao = T6(9, 9);
    await renderizar();
    await clicar(UM_CLIQUE);
    expect(payload()).toEqual([{ item_id: 1, quantidade_atendida: 4 }, { item_id: 2, quantidade_atendida: 1 }]);
  });
});
