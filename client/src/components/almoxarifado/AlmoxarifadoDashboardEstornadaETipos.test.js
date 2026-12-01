/**
 * Etapa 296 (D (295) 2, B1700) — o cartão "Últimas Movimentações" do painel inicial com os nomes da tela Movimentações, o selo ESTORNADA e a
 * vírgula na fração.
 *
 * RN-296.01: o tipo pela lista única (`tiposDeMovimento.js`): TRANSFERENCIA "Transferência", ESTORNO "Estorno", RESERVA "Reserva",
 * AJUSTE_INVENTARIO "Ajuste (inventário)", ENTRADA_COMPRA "Entrada por compra"; ENTRADA continua "Entrada"; desconhecido, como gravado. A classe
 * do selo pela lista (ESTORNO `almox-badge-estorno`, SUCATA `almox-badge-saida`, ENTRADA_COMPRA `almox-badge-entrada`).
 * RN-296.02: estornada → o selo "ESTORNADA" e opacidade 0.55; não estornada, sem selo e opacidade 1.
 * RN-296.03: "−1,5 UN", "+1.500 UN"; a transferência "4 UN".
 *
 * Mock na fronteira HTTP por URL (molde: AlmoxarifadoDashboardSaiuDe.test.js).
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=AlmoxarifadoDashboardEstornadaETipos </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import AlmoxarifadoDashboard from './AlmoxarifadoDashboard';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import { tipoDoMovimento, TIPOS_DO_LIVRO } from './tiposDeMovimento';
import { numeroPtBr } from './quantidadeDoMovimento';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Admin', perfil_almoxarifado: 'ADMINISTRADOR' } }),
}));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const mov = (id, over) => ({
  id, tipo: 'SAIDA', material_nome: `MAT ${id}`, usuario_nome: 'Ana', quantidade: 6, unidade: 'UN', cancelado: 0,
  created_at: '2026-11-30 12:00:00', saldo_anterior: 8, saldo_posterior: 2, prateleiras: [], ...over,
});
const ULTIMAS = [
  mov(1, { tipo: 'ENTRADA', quantidade: 5, saldo_anterior: 0, saldo_posterior: 5 }),
  mov(2, { tipo: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 }),
  mov(3, { tipo: 'ESTORNO', quantidade: 5, saldo_anterior: 5, saldo_posterior: 0 }),
  mov(4, { tipo: 'RESERVA', quantidade: 2, saldo_anterior: 9, saldo_posterior: 9 }),
  mov(5, { tipo: 'AJUSTE_INVENTARIO', quantidade: 3, saldo_anterior: 5, saldo_posterior: 3 }),
  mov(6, { tipo: 'ENTRADA_COMPRA', quantidade: 1500, saldo_anterior: 0, saldo_posterior: 1500 }),
  mov(7, { tipo: 'SAIDA', quantidade: 1.5, saldo_anterior: 3, saldo_posterior: 1.5, cancelado: 1 }),
  mov(8, { tipo: 'SUCATA', quantidade: 1, saldo_anterior: 2, saldo_posterior: 1 }),
  mov(9, { tipo: 'TIPO_NOVO_X', quantidade: 1, saldo_anterior: 2, saldo_posterior: 2 }),
  mov(10, { tipo: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 }), // Fase 5: o Ajuste para o mesmo total
];

function mockarApi(ultimas = ULTIMAS) {
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/dashboard') {
      return Promise.resolve({ data: { totalMateriais: 1, materiaisCriticos: 0, materiaisZerados: 0, valorTotalEstoque: 0,
        movimentacoesHoje: 0, listaMateriaisCriticos: [], ultimasMovimentacoes: ultimas, graficoMovimentacoes: [] } });
    }
    if (url === '/almoxarifado/relatorios/indicadores') return Promise.reject(new Error('fora do teste'));
    return Promise.resolve({ data: url === '/almoxarifado/dashboard/requisicoes' ? { abertas: [] } : [] });
  });
}

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  mockarApi();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

async function renderizar(Tela = AlmoxarifadoDashboard) {
  await act(async () => { root.render(<MemoryRouter><Tela /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
const item = (id) => {
  const d = [...container.querySelectorAll('.almox-mov-item')].find((x) => x.querySelector('.almox-mov-nome')?.textContent === `MAT ${id}`);
  expect(d).toBeTruthy();
  return d;
};
const selo = (id) => item(id).querySelector('.almox-badge');
const qtd = (id) => item(id).querySelector('.almox-mov-qtd');
const estornada = (id) => item(id).querySelector('[data-testid="painel-estornada"]');

describe('Painel inicial — Últimas Movimentações: nomes, ESTORNADA e vírgula (Etapa 296)', () => {
  test('RN-296.01: o nome e a classe do tipo pela lista da tela Movimentações; desconhecido, como gravado', async () => {
    await renderizar();
    expect(selo(1).textContent).toBe('Entrada');
    expect(selo(1).className).toContain('almox-badge-entrada');
    expect(selo(2).textContent).toBe('Transferência');
    expect(selo(2).className).toContain('almox-badge-transferencia');
    expect(selo(3).textContent).toBe('Estorno');
    expect(selo(3).className).toContain('almox-badge-estorno');
    expect(selo(4).textContent).toBe('Reserva');
    expect(selo(5).textContent).toBe('Ajuste (inventário)');
    expect(selo(5).className).toContain('almox-badge-ajuste');
    expect(selo(6).textContent).toBe('Entrada por compra');
    expect(selo(6).className).toContain('almox-badge-entrada');
    expect(selo(8).textContent).toBe('Sucata');
    expect(selo(8).className).toContain('almox-badge-saida');
    expect(selo(9).textContent).toBe('TIPO_NOVO_X');
    expect(selo(9).className).toContain('almox-badge-ajuste');
  });

  test('RN-296.02: a estornada com o selo ESTORNADA e esmaecida; a não estornada sem selo e opaca', async () => {
    await renderizar();
    expect(estornada(7)).not.toBeNull();
    expect(estornada(7).textContent).toBe('ESTORNADA');
    expect(estornada(7).className).toContain('almox-badge-cancelado');
    expect(item(7).style.opacity).toBe('0.55');
    expect(estornada(1)).toBeNull();
    expect(item(1).style.opacity).toBe('1');
  });

  test('RN-296.03: a fração com vírgula e o milhar com ponto; o inteiro igual', async () => {
    await renderizar();
    expect(qtd(7).textContent).toBe('−1,5 UN');
    expect(qtd(6).textContent).toBe('+1.500 UN');
    expect(qtd(2).textContent).toBe('4 UN');
    expect(qtd(1).textContent).toBe('+5 UN');
    expect(qtd(10).textContent).toBe('0 UN'); // Fase 5: o Ajuste que nao mudou o total (antes "10 UN", a gravada)
  });
});

describe('tiposDeMovimento e numeroPtBr — as réguas (Etapa 296)', () => {
  test('RN-296.01: a lista do filtro com os mesmos 11 tipos, na mesma ordem; os só de exibição fora dela', () => {
    expect(TIPOS_DO_LIVRO.map((t) => t.value)).toEqual(['ENTRADA', 'SAIDA', 'TRANSFERENCIA', 'AJUSTE', 'PERDA', 'DEVOLUCAO', 'SUCATA',
      'ENTRADA_RETALHO', 'AJUSTE_INVENTARIO', 'DEVOLUCAO_FORNECEDOR', 'ESTORNO']);
    expect(TIPOS_DO_LIVRO.some((t) => t.value === 'RESERVA')).toBe(false);
    expect(tipoDoMovimento('BLOQUEIO')).toEqual({ value: 'BLOQUEIO', label: 'Bloqueio', cls: 'ajuste' });
    expect(tipoDoMovimento('constructor')).toEqual({ value: 'constructor', label: 'constructor', cls: 'ajuste' });
  });

  test('RN-296.03: numeroPtBr', () => {
    expect(numeroPtBr(1.5)).toBe('1,5');
    expect(numeroPtBr(1500)).toBe('1.500');
    expect(numeroPtBr(0.2)).toBe('0,2');
    expect(numeroPtBr(4)).toBe('4');
    expect(numeroPtBr(null)).toBe('');
  });
});

describe('Tela Movimentações — o mesmo nome pela mesma lista (RN-296.01)', () => {
  test('a linha RESERVA diz "Reserva" e a ENTRADA "Entrada"; o filtro Tipo continua com as 11 opções', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') {
        return Promise.resolve({ data: [
          { ...mov(21, { tipo: 'RESERVA', quantidade: 2, saldo_anterior: 9, saldo_posterior: 9 }), material_id: 1 },
          { ...mov(22, { tipo: 'ENTRADA', quantidade: 5, saldo_anterior: 0, saldo_posterior: 5 }), material_id: 1 },
        ] });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizar(MovimentacoesAlmoxarifado);
    const linhas = [...container.querySelectorAll('tbody tr')];
    const daLinha = (nome) => linhas.find((tr) => tr.textContent.includes(nome));
    expect(daLinha('MAT 21')).toBeTruthy();
    expect(daLinha('MAT 21').querySelector('.almox-badge').textContent).toBe('Reserva');
    expect(daLinha('MAT 22').querySelector('.almox-badge').textContent).toBe('Entrada');
    const filtro = [...container.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'ESTORNO'));
    expect(filtro).toBeTruthy();
    expect([...filtro.options].filter((o) => o.value).map((o) => o.value)).toEqual(TIPOS_DO_LIVRO.map((t) => t.value));
  });
});

// Etapa 300 (D (298) 2, RN-300.01, B1704): o estorno do Ajuste parado (o servidor manda `tipo_original`) "0 UN", nao a gravada; o da transferencia
// parada continua com a movida.
describe('Painel inicial — o estorno do Ajuste que não mudou o total (Etapa 300)', () => {
  test('RN-300.01: o estorno do Ajuste parado "0 UN"; o da transferência parada "4 UN"', async () => {
    mockarApi([
      mov(31, { tipo: 'ESTORNO', tipo_original: 'AJUSTE', quantidade: 10, saldo_anterior: 10, saldo_posterior: 10 }),
      mov(32, { tipo: 'ESTORNO', tipo_original: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 }),
    ]);
    await renderizar();
    expect(qtd(31).textContent).toBe('0 UN');
    expect(qtd(32).textContent).toBe('4 UN');
  });
});
