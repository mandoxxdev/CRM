/**
 * Etapa 295 (D (294) 1, B1699) — o cartão "Últimas Movimentações" do painel inicial.
 *
 * RN-295.04: embaixo de "usuário · data", a mesma linha da tela Movimentações e do extrato — "Saiu de: A-01 3 · B-01 3"; a parte da padrão
 * "posição padrão 3"; sem endereço "sem endereço 2"; fração "A-01 1,5"; sem registro, nada.
 * RN-295.05: o sinal pela conta da tela Movimentações (saldo depois − saldo antes): "+" verde quando subiu, "−" (U+2212) vermelho quando desceu,
 * sem sinal quando o total não mudou. Antes: "-" só na Saída e "+" verde em todo o resto (o Ajuste que baixou dizia "+3").
 *
 * Mock na fronteira HTTP por URL (molde: AlmoxarifadoDashboard.test.js).
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=AlmoxarifadoDashboardSaiuDe
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import AlmoxarifadoDashboard from './AlmoxarifadoDashboard';
import { quantidadeDoMovimento } from './quantidadeDoMovimento';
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
  id, tipo: 'SAIDA', material_nome: `MAT ${id}`, usuario_nome: 'Ana', quantidade: 6, unidade: 'UN',
  created_at: '2026-11-30 12:00:00', saldo_anterior: 8, saldo_posterior: 2, ...over,
});
const ULTIMAS = [
  mov(1, { prateleiras: [{ localizacao_id: 1, codigo: 'A-01', quantidade: 3 }, { localizacao_id: 2, codigo: 'B-01', quantidade: 3 }] }),
  mov(2, { tipo: 'AJUSTE', quantidade: 1, saldo_anterior: 7, saldo_posterior: 1,
    prateleiras: [{ localizacao_id: 2, codigo: 'B-01', quantidade: 3 }, { localizacao_id: null, codigo: null, padrao: true, quantidade: 3 }] }),
  mov(3, { quantidade: 2, saldo_anterior: 5, saldo_posterior: 3, prateleiras: [{ localizacao_id: null, codigo: null, quantidade: 2 }] }),
  mov(4, { quantidade: 1.5, saldo_anterior: 3, saldo_posterior: 1.5, prateleiras: [{ localizacao_id: 1, codigo: 'A-01', quantidade: 1.5 }] }),
  mov(5, { tipo: 'ENTRADA', quantidade: 5, saldo_anterior: 0, saldo_posterior: 5, prateleiras: [] }),
  mov(6, { tipo: 'AJUSTE', quantidade: 7, saldo_anterior: 10, saldo_posterior: 7 }), // o Ajuste grava o NOVO total; sem o campo (servidor antigo)
  mov(7, { tipo: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 9, saldo_posterior: 9, prateleiras: [] }),
  mov(8, { tipo: 'ESTORNO', quantidade: 5, saldo_anterior: 5, saldo_posterior: 0, prateleiras: [] }),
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

async function renderizar() {
  await act(async () => { root.render(<MemoryRouter><AlmoxarifadoDashboard /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
const item = (id) => {
  const d = [...container.querySelectorAll('.almox-mov-item')].find((x) => x.querySelector('.almox-mov-nome')?.textContent === `MAT ${id}`);
  expect(d).toBeTruthy();
  return d;
};
const saiuDe = (id) => item(id).querySelector('[data-testid="painel-prateleiras"]');
const qtd = (id) => item(id).querySelector('.almox-mov-qtd');

describe('Painel inicial — Últimas Movimentações (Etapa 295)', () => {
  test('RN-295.04: o "Saiu de" com a mesma frase da tela Movimentações; sem registro, nada', async () => {
    await renderizar();
    expect(saiuDe(1).textContent).toBe('Saiu de: A-01 3 · B-01 3');
    expect(saiuDe(2).textContent).toBe('Saiu de: B-01 3 · posição padrão 3');
    expect(saiuDe(3).textContent).toBe('Saiu de: sem endereço 2');
    expect(saiuDe(4).textContent).toBe('Saiu de: A-01 1,5');
    expect(saiuDe(5)).toBeNull();
    expect(saiuDe(6)).toBeNull();
    expect(item(5).textContent).toContain('MAT 5'); // a metade positiva: a Entrada está no cartão
  });

  test('RN-295.05: o sinal pelo saldo — subiu "+" verde, desceu "−" vermelho, igual sem sinal', async () => {
    await renderizar();
    expect(qtd(1).textContent).toBe('−6 UN');
    expect(qtd(2).textContent).toBe('−6 UN');
    expect(qtd(6).textContent).toBe('−3 UN'); // o Ajuste de 10 para 7 (quantidade gravada 7): tirou 3 (antes: "+7 UN" verde no painel e "−7 UN" na tela Movimentações)
    expect(qtd(8).textContent).toBe('−5 UN'); // o estorno de uma Entrada
    expect(qtd(5).textContent).toBe('+5 UN');
    expect(qtd(7).textContent).toBe('4 UN'); // a transferência não muda o total
  });
});

describe('quantidadeDoMovimento — a régua das três telas (RN-295.05)', () => {
  // o jsdom descarta `var(...)` em style.color: a cor se prova aqui, na régua que as telas usam
  test('subiu: "+" verde; desceu: "−" vermelho com |depois − antes|; parado: a quantidade sem sinal, cinza', () => {
    expect(quantidadeDoMovimento({ quantidade: 5, saldo_anterior: 0, saldo_posterior: 5 }))
      .toEqual({ delta: 5, sinal: '+', numero: 5, cor: 'var(--gmp-success)' });
    expect(quantidadeDoMovimento({ tipo: 'AJUSTE', quantidade: 7, saldo_anterior: 10, saldo_posterior: 7 }))
      .toEqual({ delta: -3, sinal: '−', numero: 3, cor: 'var(--gmp-error)' });
    expect(quantidadeDoMovimento({ quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 }))
      .toEqual({ delta: 0, sinal: '', numero: 4, cor: 'var(--gmp-text-light)' });
    expect(quantidadeDoMovimento({ quantidade: 0.2, saldo_anterior: 0.3, saldo_posterior: 0.1 }).numero).toBe(0.2); // sem 0.19999999999999998
    expect(quantidadeDoMovimento({ quantidade: 2 }).sinal).toBe(''); // sem os saldos: sem sinal
  });
});
