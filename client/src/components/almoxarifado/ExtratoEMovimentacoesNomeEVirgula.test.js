/**
 * Etapa 297 (D (296) 1 e 2; RN-297.01, RN-297.04; B1701) — o Extrato com o nome e a cor dos tipos pela lista única, e a fração com vírgula na
 * tela Movimentações e no Extrato.
 *
 * O Extrato tinha a própria lista de cores (pelo começo do nome: a transferência na cor do ajuste, a devolução na de entrada) e escrevia o tipo
 * cru (SAIDA, ENTRADA_COMPRA). Agora usa `tipoDoMovimento` (tiposDeMovimento.js, a mesma do painel e da tela Movimentações). A quantidade e os
 * saldos das linhas das duas telas saíam com ponto ("1.5"); agora pelo `numeroPtBr` ("1,5"), como o painel. Inteiro igual.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=ExtratoEMovimentacoesNomeEVirgula </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import { numeroPtBr } from './quantidadeDoMovimento';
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

const MOVS = [
  { id: 7, tipo: 'SAIDA', quantidade: 1.5, saldo_anterior: 2.5, saldo_posterior: 1 },
  { id: 6, tipo: 'ENTRADA_COMPRA', quantidade: 1500, saldo_anterior: 1, saldo_posterior: 1501 },
  { id: 5, tipo: 'TRANSFERENCIA', quantidade: 4, saldo_anterior: 9, saldo_posterior: 9 },
  { id: 4, tipo: 'DEVOLUCAO', quantidade: 2, saldo_anterior: 7, saldo_posterior: 9 },
  { id: 3, tipo: 'AJUSTE_NEGATIVO', quantidade: 0.25, saldo_anterior: 7.25, saldo_posterior: 7 },
  { id: 2, tipo: 'TIPO_FUTURO', quantidade: 1, saldo_anterior: 6.25, saldo_posterior: 7.25 },
  { id: 1, tipo: 'ENTRADA', quantidade: 6, saldo_anterior: 0, saldo_posterior: 6, cancelado: 1 },
].map((m) => ({
  material_id: 5, material_codigo: 'CHP-005', material_nome: 'Chapa 3mm', unidade: 'PC', usuario_nome: 'Maria', motivo: 'teste',
  created_at: '2026-12-01 10:00:00', cancelado: 0, prateleiras: [], ...m,
}));
const MATERIAL = {
  id: 5, codigo: 'CHP-005', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'PC', quantidade_atual: 1, quantidade_reservada: 0,
  quantidade_bloqueada: 0, quantidade_em_inspecao: 0, quantidade_disponivel: 1, custo_medio: 25, controle_serie: 0, controle_lote: 0,
};

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVS });
    if (url === '/almoxarifado/materiais/5/extrato') {
      return Promise.resolve({ data: { material: MATERIAL, saldos_localizacao: [], movimentacoes: MOVS, reservas: [] } });
    }
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const celulas = (tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent);
const selo = (tr) => tr.querySelector('td .almox-badge');

async function extrato() {
  await act(async () => { root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />); });
  return [...container.querySelectorAll('tbody tr')].slice(-MOVS.length);
}

describe('Etapa 297 (RN-297.01): o Extrato com o nome e a cor da lista única', () => {
  test('Saída, Entrada por compra, Transferência, Devolução, Ajuste negativo; desconhecido como gravado; ESTORNADA continua', async () => {
    const [s, compra, transf, dev, ajn, futuro, estornada] = await extrato();
    expect(selo(s).textContent).toBe('Saída');
    expect(selo(s).className).toContain('almox-badge-saida');
    expect(selo(compra).textContent).toBe('Entrada por compra');
    expect(selo(compra).className).toContain('almox-badge-entrada');
    expect(selo(transf).textContent).toBe('Transferência');
    expect(selo(transf).className).toContain('almox-badge-transferencia');
    expect(selo(dev).textContent).toBe('Devolução');
    expect(selo(dev).className).toContain('almox-badge-devolucao');
    expect(selo(ajn).textContent).toBe('Ajuste negativo');
    expect(selo(ajn).className).toContain('almox-badge-saida');
    expect(selo(futuro).textContent).toBe('TIPO_FUTURO');
    expect(selo(futuro).className).toContain('almox-badge-ajuste');
    // a metade positiva: a seta e o selo ESTORNADA como antes
    expect(selo(s).querySelector('svg')).not.toBeNull();
    expect(selo(transf).querySelector('svg')).toBeNull();
    expect(estornada.textContent).toContain('ESTORNADA');
    expect(selo(estornada).textContent).toBe('Entrada');
  });
});

describe('Etapa 297 (RN-297.04): a fração com vírgula', () => {
  test('Fase 5: numeroPtBr não escreve "-0" (o -0 e o resto de conta −1e-7); o negativo de verdade continua com sinal', () => {
    expect(numeroPtBr(-0)).toBe('0');
    expect(numeroPtBr(-1e-7)).toBe('0');
    expect(numeroPtBr(1e-7)).toBe('0');
    expect(numeroPtBr(-1.5)).toBe('-1,5');
    expect(numeroPtBr(0.000001)).toBe('0,000001');
    expect(numeroPtBr(1234567.1234567)).toBe('1.234.567,123457');
  });

  test('Extrato: "−1,5" e saldo "1"; "+1.500" e saldo "1.501"; "−0,25" e saldo "7"; a transferência "4 PC"', async () => {
    const [s, compra, transf, , ajn, futuro] = await extrato();
    // colunas: Data, Tipo, Quantidade, Saldo Posterior, Motivo
    expect(celulas(s)[2]).toBe('−1,5');
    expect(celulas(s)[3]).toBe('1');
    expect(celulas(compra)[2]).toBe('+1.500');
    expect(celulas(compra)[3]).toBe('1.501');
    expect(celulas(transf)[2]).toBe('4 PC');
    expect(celulas(ajn)[2]).toBe('−0,25');
    expect(celulas(futuro)[3]).toBe('7,25');
  });

  test('tela Movimentações: "−1,5 PC", Saldo anterior "2,5 PC", Saldo posterior "1 PC"; "+1.500 PC"; a transferência "4 PC"', async () => {
    await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
    const [s, compra, transf, , ajn] = [...container.querySelectorAll('.almox-table tbody tr')];
    // colunas: Data, Tipo, Material, Quantidade, Saldo Anterior, Saldo Posterior
    expect(celulas(s)[3]).toBe('−1,5 PC');
    expect(celulas(s)[4]).toBe('2,5 PC');
    expect(celulas(s)[5]).toBe('1 PC');
    expect(celulas(compra)[3]).toBe('+1.500 PC');
    expect(celulas(compra)[5]).toBe('1.501 PC');
    expect(celulas(transf)[3]).toBe('4 PC');
    expect(celulas(transf)[4]).toBe('9 PC');
    expect(celulas(ajn)[3]).toBe('−0,25 PC');
    expect(celulas(ajn)[4]).toBe('7,25 PC');
  });
});
