/**
 * Etapa 394 (D (366) 1 e 4, B1947/B1948) — a janela de entrega conta as OUTRAS prateleiras dos outros itens desta requisição no par do
 * "Sai de": no rótulo (a sobra "N desta") e no limite da opção — na régua da E1 do servidor (o que fica do irmão depois desta entrega).
 * Antes o rótulo e o limite só contavam a origem da separação dos irmãos e a entrega recusava no Confirmar.
 *
 * Plano: docs/superpowers/plans/2027-01-01-almoxarifado-etapa394-fracao-e-janela-do-irmao.md
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/RequisicoesEntregaPartesDoIrmaoNoPar --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicoesList, { limiteDaOrigemNaEntrega } from './RequisicoesList';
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
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', material_foto: null, unidade: 'PC', quantidade_solicitada: 5,
  saldo_atual: 20, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
  quantidade_separada: 0, quantidade_entregue: 0, quantidade_atendida: 0,
};
const REQ_BASE = {
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL',
  solicitante_id: 99, solicitante_nome: 'Almoxarife Teste', setor: 'Produção',
  justificativa: 'Teste', criado_em: '2026-11-26T10:00:00', data_necessidade: null,
  projeto_id: null, projeto_nome: null, os_id: null, os_referencia: null,
  centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
};
// Item 1 separou 5 de B-01/L1 (a origem da separação, parte 5). Item 2 (opcional) guardou 1 em B-02/L1 e não entrega nesta rodada.
const ITEM1 = {
  ...ITEM_BASE, quantidade_separada: 5, quantidade_entregavel: 5,
  origem_separacao_id: 1, lote_separacao_id: 7, origem_separacao_codigo: 'B-01', lote_separacao_codigo: 'L1', quantidade_origem_separacao: 5,
};
const ITEM2 = {
  ...ITEM_BASE, id: 2, quantidade_solicitada: 1, quantidade_separada: 1, quantidade_entregavel: 0,
  origem_separacao_id: 2, lote_separacao_id: 7, origem_separacao_codigo: 'B-02', lote_separacao_codigo: 'L1', quantidade_origem_separacao: 1,
};
const emSeparacao = (itens) => ({ ...REQ_BASE, status: 'EM_SEPARACAO', itens });

const linha = (extra) => ({ material_id: 10, separado_outras: 0, lote_livre: null, lote_bloqueado: null, lote_inspecao: null,
  lote_status: 'ATIVO', lote_esta_impedido: false, lote_vencido_sem_liberacao: false, ...extra });
const B01 = linha({ id: 1, localizacao_id: 1, localizacao_codigo: 'B-01', lote_id: 7, lote: 'L1', quantidade: 8, sobra: 8 });
// B-02: 6 no físico, 2 separados por outra requisição.
const B02 = (extra = {}) => linha({ id: 2, localizacao_id: 2, localizacao_codigo: 'B-02', lote_id: 7, lote: 'L1', quantidade: 6,
  separado_outras: 2, sobra: 4, ...extra });

let container;
let root;
let requisicao;
let saldos;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  saldos = [B01, B02()];
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, ...lin } = requisicao;
      return Promise.resolve({ data: [lin] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: saldos });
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
const escolher = (select, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  act(() => { setter.call(select, valor); select.dispatchEvent(new Event('change', { bubbles: true })); });
};
const digitar = (input, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => { setter.call(input, valor); input.dispatchEvent(new Event('input', { bubbles: true })); });
};
const selectEnt = (id = 1) => container.querySelector(`#entrega-origem-${id}`);
const qtdEnt = (id = 1) => selectEnt(id).closest('[style]').parentElement.parentElement.querySelector('input.almox-count-input');
const limite = (id = 1) => container.querySelector(`#entrega-limite-origem-${id}`);
const confirmar = () => botaoPorTexto('✅ Confirmar Entrega');
const abrir = async () => {
  await renderizar();
  await clicar('Entregar escolhendo de onde sai');
};

// I1 (8) separou 3 de A-01 (a origem) e 2 de B-01 (outra prateleira); I2 (3) no automático. B-01 tem 3, sem outras requisições.
const A1 = linha({ id: 11, localizacao_id: 1, localizacao_codigo: 'A-01', lote_id: null, lote: null, quantidade: 3, sobra: 3 });
const B1 = linha({ id: 12, localizacao_id: 2, localizacao_codigo: 'B-01', lote_id: null, lote: null, quantidade: 3, sobra: 3 });
const C1 = linha({ id: 13, localizacao_id: 3, localizacao_codigo: 'C-01', lote_id: null, lote: null, quantidade: 5, sobra: 5 });
const I1 = { ...ITEM_BASE, id: 1, quantidade_solicitada: 8, quantidade_separada: 5, quantidade_entregavel: 5,
  origem_separacao_id: 1, lote_separacao_id: null, origem_separacao_codigo: 'A-01', lote_separacao_codigo: null, quantidade_origem_separacao: 3,
  partes_separacao: [{ localizacao_id: 2, localizacao_codigo: 'B-01', lote_id: null, lote_codigo: null, quantidade: 2 }] };
const I2 = { ...ITEM_BASE, id: 2, quantidade_solicitada: 3, quantidade_separada: 3, quantidade_entregavel: 3 };

describe('Etapa 394 — as outras prateleiras do irmão no "Sai de" da entrega', () => {
  test('[RN-394.07] (D (366) 1) o limite de B-01 para o I2: o que fica do I1 em B-01 depois desta entrega', () => {
    const op = [A1, B1, C1];
    const lim = (q1, esc1) => limiteDaOrigemNaEntrega(I2, '2:', op, [I1, I2], { 1: q1, 2: 3 }, { 1: esc1, 2: { valor: '2:' } });
    expect(lim(0, undefined)).toBe(1); // o I1 fora desta entrega: as 2 dele ficam
    expect(lim(5, { valor: '', automatico: true })).toBe(1); // no automático a '2p' as leva
    expect(lim(5, { valor: '3:' })).toBe(3); // a caixa inteira de C-01: nada fica em B-01
    expect(lim(2, { valor: '3:' })).toBe(3); // 2 de C-01: sai primeiro a outra prateleira
    expect(lim(1, { valor: '3:' })).toBe(2); // 1 de C-01: fica 1 em B-01
    expect(lim(2, { valor: '1:' })).toBe(1); // 2 da própria origem (A-01): as de B-01 ficam
    expect(lim(2, { valor: '2:' })).toBe(1); // 2 de B-01 (as dele): tira 2, nada mais fica
  });
  test('[RN-394.07b] (D (366) 1) o que nao tem prateleira sai primeiro; depois as outras prateleiras da ultima para a primeira', () => {
    const op = [A1, B1, C1];
    // I1 de 6: 3 de A-01, 2 de B-01 e 1 sem prateleira (o automatico)
    const semPrat = { ...I1, quantidade_separada: 6 };
    const lim = (it, q1, esc1) => limiteDaOrigemNaEntrega(I2, '2:', op, [it, I2], { 1: q1, 2: 3 }, { 1: esc1, 2: { valor: '2:' } });
    expect(lim(semPrat, 1, { valor: '3:' })).toBe(1); // 1 de C-01: leva o sem prateleira, as 2 de B-01 ficam
    expect(lim(semPrat, 2, { valor: '3:' })).toBe(2); // 2: o sem prateleira e 1 de B-01
    // I1 de 6: 3 de A-01, 2 de B-01 (a 1a outra prateleira) e 1 de D-01 (a 2a): 1 entregue de C-01 sai de D-01, as de B-01 ficam
    const duas = { ...I1, quantidade_separada: 6, partes_separacao: [...I1.partes_separacao,
      { localizacao_id: 4, localizacao_codigo: 'D-01', lote_id: null, lote_codigo: null, quantidade: 1 }] };
    expect(lim(duas, 1, { valor: '3:' })).toBe(1);
    expect(lim(duas, 2, { valor: '3:' })).toBe(2);
    // 1 de B-01 (o proprio par): tira 1 dali e fica 1 (a regua do servidor: a parte menos o que pede do par) — nao a de D-01 primeiro
    expect(lim(duas, 1, { valor: '2:' })).toBe(1);
    // a 1a outra prateleira e D-01, a 2a e B-01: 1 de D-01 (outra prateleira DELE) consome a de D-01 — as 2 de B-01 ficam
    const dAntes = { ...I1, quantidade_separada: 6, partes_separacao: [
      { localizacao_id: 4, localizacao_codigo: 'D-01', lote_id: null, lote_codigo: null, quantidade: 1 }, ...I1.partes_separacao] };
    expect(lim(dAntes, 1, { valor: '4:' })).toBe(1);
    expect(lim(dAntes, 1, { valor: '3:' })).toBe(2); // 1 de C-01 (nenhuma prateleira dele): sai da ultima, B-01
  });
  test('[RN-394.08] (D (366) 4) o rótulo da opção B-01 no "Sai de" do I2 conta as 2 do I1 ("2 desta")', async () => {
    requisicao = emSeparacao([I1, I2]);
    saldos = [A1, B1, C1];
    await abrir();
    const opt = [...selectEnt(2).querySelectorAll('option')].find((o) => o.value === '2:');
    expect(opt.textContent).toContain('2 desta');
    expect(opt.textContent).toContain('sobra 1');
    const optA = [...selectEnt(1).querySelectorAll('option')].find((o) => o.value === '2:');
    expect(optA.textContent).not.toContain('desta'); // a metade positiva: no I1 (dono das 2), B-01 sem "desta"
  });
});
