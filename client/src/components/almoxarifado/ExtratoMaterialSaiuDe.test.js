/**
 * Etapa 294 (D (261) 4; RN-294.02) — o extrato do material diz de onde as peças saíram.
 *
 * O `GET /materiais/:id/extrato` passa a trazer `prateleiras` em cada movimentação (o mesmo do `GET /movimentacoes`). Embaixo da quantidade da
 * Saída e do Ajuste o extrato escreve a frase da tela Movimentações: "Saiu de: A-01 3 · B-01 3", "posição padrão", "sem endereço", fração
 * em pt-BR. Sem registro, nada. A Saída estornada continua dizendo de onde saiu (com o selo ESTORNADA).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/ExtratoMaterialSaiuDe --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

const MATERIAL = {
  id: 5, codigo: 'CHP-005', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'PC',
  quantidade_atual: 2, quantidade_reservada: 0, quantidade_bloqueada: 0,
  quantidade_em_inspecao: 0, quantidade_disponivel: 2, custo_medio: 25, controle_serie: 0, controle_lote: 0,
};
const MOV = (extra) => ({
  material_id: 5, quantidade: 1, saldo_anterior: 0, saldo_posterior: 0, motivo: 'teste', created_at: '2026-12-01 10:00:00',
  cancelado: 0, ...extra,
});

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function renderizar(movimentacoes) {
  api.get.mockImplementation((url) => (url === '/almoxarifado/materiais/5/extrato'
    ? Promise.resolve({ data: { material: MATERIAL, saldos_localizacao: [], movimentacoes, reservas: [] } })
    : Promise.resolve({ data: [] })));
  await act(async () => {
    root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />);
  });
}

const linhas = () => [...container.querySelectorAll('tbody tr')];
const saiuDe = (tr) => tr.querySelector('[data-testid="extrato-prateleiras"]');

describe('Etapa 294 (RN-294.02): o "Saiu de" no extrato', () => {
  test('Saída de duas prateleiras, Ajuste com a posição padrão e linha sem endereço com fração; a Entrada sem nada', async () => {
    await renderizar([
      MOV({
        id: 4, tipo: 'AJUSTE', quantidade: 1, saldo_anterior: 7.5, saldo_posterior: 1,
        prateleiras: [{ localizacao_id: null, codigo: null, quantidade: 1.5 }, { localizacao_id: null, codigo: null, padrao: true, quantidade: 5 }],
      }),
      MOV({
        id: 3, tipo: 'SAIDA', quantidade: 6, saldo_anterior: 8, saldo_posterior: 2,
        prateleiras: [{ localizacao_id: 1, codigo: 'A-01', quantidade: 3 }, { localizacao_id: 2, codigo: 'B-01', quantidade: 3 }],
      }),
      MOV({ id: 2, tipo: 'ENTRADA', quantidade: 5, saldo_anterior: 3, saldo_posterior: 8, prateleiras: [] }),
    ]);
    const [aj, s, e] = linhas().slice(-3);
    expect(saiuDe(s).textContent).toBe('Saiu de: A-01 3 · B-01 3');
    expect(saiuDe(aj).textContent).toBe('Saiu de: sem endereço 1,5 · posição padrão 5');
    expect(saiuDe(e)).toBeNull();
    expect(e.textContent).toContain('Entrada'); // Etapa 297 (RN-297.01): o nome da lista unica, nao o codigo
  });

  test('a Saída estornada continua dizendo de onde saiu, com o selo ESTORNADA; movimentação sem o campo (servidor antigo), nada', async () => {
    await renderizar([
      MOV({
        id: 3, tipo: 'SAIDA', quantidade: 2, saldo_anterior: 4, saldo_posterior: 2, cancelado: 1,
        prateleiras: [{ localizacao_id: 1, codigo: 'A-01', quantidade: 2 }],
      }),
      MOV({ id: 2, tipo: 'SAIDA', quantidade: 1, saldo_anterior: 5, saldo_posterior: 4 }),
    ]);
    const [s, antiga] = linhas().slice(-2);
    expect(s.textContent).toContain('ESTORNADA');
    expect(saiuDe(s).textContent).toBe('Saiu de: A-01 2');
    expect(saiuDe(antiga)).toBeNull();
    expect(antiga.textContent).toContain('Saída'); // Etapa 297 (RN-297.01): o nome da lista unica, nao o codigo
  });
});
