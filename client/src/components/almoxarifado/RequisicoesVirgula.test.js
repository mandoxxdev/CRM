/**
 * Etapa 299 (D (298) 1; RN-299.01, RN-299.02, RN-299.03, RN-299.08; B1703) — a fração com vírgula nas Requisições e no formulário.
 *
 * As Etapas 296-298 puseram a vírgula no Extrato, nas Devoluções e nas outras telas; as Requisições continuavam "2.5" no saldo do item, no
 * Solicitado/Separado/Entregue/Pendente, na divergência da separação, nas substituições, no devolvido à prateleira, no "Na caixa", nas linhas
 * das janelas de separação e de entrega e nas opções do "Sai de". Agora `numeroPtBr`. O valor dos campos não muda (RN-299.08).
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=RequisicoesVirgula </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RequisicoesList from './RequisicoesList';
import RequisicaoForm from './RequisicaoForm';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({
    perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 99, nome: 'Almoxarife Teste', role: 'admin', perfil_almoxarifado: 'ADMINISTRADOR' } }),
}));
jest.mock('./RequisicoesMaterialContext', () => ({
  useRequisicoesMaterialContext: () => ({ warehouseMode: true, basePath: '', setor: null }),
}));

const ITEM = {
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', material_unidade: 'KG', material_foto: null, unidade: 'KG',
  quantidade_solicitada: 2.5, quantidade_separada: 1.5, quantidade_entregue: 0.5, quantidade_atendida: 0.5, quantidade_reservada_item: 0,
  saldo_atual: 10.5, localizacao_nome: null, almoxarifado_nome: null,
  origem_separacao_id: null, lote_separacao_id: null, origem_separacao_codigo: null, lote_separacao_codigo: null,
};
const REQ = {
  id: 55, numero: 'REQ-055', tipo: 'CONSUMO', urgencia: 'NORMAL', solicitante_id: 99, solicitante_nome: 'Almoxarife Teste',
  setor: 'Produção', justificativa: 'Teste', criado_em: '2026-12-01T10:00:00', data_necessidade: null, projeto_id: null, projeto_nome: null,
  os_id: null, os_referencia: null, centro_custo_id: null, centro_custo_nome: null, recebimento_confirmado_em: null,
  separacoes: [], substituicoes: [], devolucoes_caixa: [], conferencia: null, conferencia_obrigatoria: false,
};
const SALDOS = [
  { id: 1, material_id: 10, localizacao_id: 1, localizacao_codigo: 'A-01', lote_id: null, lote: null, quantidade: 2.5 },
  { id: 4, material_id: 10, localizacao_id: 2, localizacao_codigo: 'XB-01', lote_id: 7, lote: 'L1', quantidade: 6,
    separado_outras: 0.000001, sobra: 5.999999, lote_livre: 2.5, lote_bloqueado: 0.5, lote_inspecao: 0 },
];

let container; let root; let requisicao;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes') {
      const { itens, separacoes, ...linha } = requisicao;
      return Promise.resolve({ data: [linha] });
    }
    if (url === '/almoxarifado/requisicoes/55') return Promise.resolve({ data: requisicao });
    if (url === '/almoxarifado/configuracoes/liberacao-valor') return Promise.resolve({ data: { souAprovador: false } });
    if (url === '/almoxarifado/estoque/10/saldos?requisicao_id=55') return Promise.resolve({ data: SALDOS });
    if (url === '/almoxarifado/materiais') {
      return Promise.resolve({ data: [{ id: 5, nome: 'Parafuso M8', codigo: 'PAR-08', unidade: 'KG', quantidade_atual: 2.5 }] });
    }
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: { parcial: true } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

async function renderizar() {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={['/almoxarifado/requisicoes?id=55']}><RequisicoesList /></MemoryRouter>);
  });
}
const botao = (texto) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(texto));
const clicar = async (texto) => {
  const b = botao(texto);
  if (!b) throw new Error(`botao "${texto}" nao encontrado`);
  await act(async () => { b.click(); });
};
const digitar = (el, valor) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const modal = () => container.querySelector('.almox-modal');
const textos = (select) => [...select.options].map((o) => o.textContent);
const so = (texto) => texto.replace(/\s+/g, ' ');

describe('Etapa 299 — a vírgula nas Requisições', () => {
  test('[RN-299.01] o detalhe: saldo, Solicitado/Separado/Entregue/Pendente, a divergência, as substituições e o devolvido à prateleira', async () => {
    requisicao = {
      ...REQ, status: 'EM_SEPARACAO', itens: [{ ...ITEM }],
      separacoes: [{ id: 7, usuario_id: 99, usuario_nome: 'Almoxarife Teste', itens_tocados: 1, created_at: '2026-12-01T11:00:00',
        // o mesmo item em duas entradas: a soma 0,1 + 0,2 sai "0,3", não "0.30000000000000004"
        itens: [{ item_id: 1, material_id: 10, quantidade: 0.1, maximo: 2.5, divergente: true, motivo_divergencia: 'caixa avariada' },
          { item_id: 1, material_id: 10, quantidade: 0.2, maximo: 2.5, divergente: true, motivo_divergencia: null }] }],
      substituicoes: [
        { id: 31, momento: 'SEPARACAO', material_codigo: 'MAT-1', quantidade: 1.5, planejada_codigo: 'A-01', saiu_codigo: 'B-02',
          usuario_nome: 'Ana', em: '2026-12-01T12:00:00' },
        { id: 32, momento: 'ENTREGA', material_codigo: 'MAT-1', quantidade: 0.25, planejada_codigo: 'A-01', saiu_codigo: 'B-02',
          usuario_nome: 'Ana', em: '2026-12-01T12:00:00' },
      ],
      devolucoes_caixa: [{ id: 41, item_id: 1, material_codigo: 'MAT-1', quantidade: 0.5, motivo: 'sobrou', usuario_nome: 'Ana',
        created_at: '2026-12-01T13:00:00' }],
    };
    await renderizar();
    const t = so(container.textContent);
    expect(t).toContain('MAT-1 · Saldo: 10,5 KG');
    expect(t).toContain('Solicitado: 2,5');
    expect(t).toContain('Separado: 1,5');
    expect(t).toContain('Entregue: 0,5');
    expect(t).toContain('Pendente: 2');
    expect(container.querySelector('[data-testid="divergencia-7-1"]').textContent).toBe('Chapa 3mm: separou 0,3 de 2,5 — caixa avariada');
    expect(container.querySelector('[data-testid="substituicao-texto-31"]').textContent)
      .toBe('MAT-1: 1,5 já separados de A-01 · nova separação de B-02 — a origem anterior deixou de valer');
    expect(container.querySelector('[data-testid="substituicao-texto-32"]').textContent)
      .toBe('MAT-1: 0,25 — separado de A-01 · saiu de B-02');
    expect(so(container.querySelector('[data-testid="devolucao-caixa-41"]').textContent))
      .toContain('MAT-1 Chapa 3mm: 0,5 KG devolvidos à prateleira — sobrou');
    expect(t).not.toMatch(/\d\.\d/); // por último: as asserções de cima nomeiam o texto que voltou ao ponto
  });

  test('[RN-299.01] o inteiro continua igual: "Saldo: 10 KG", "separou 3 de 5", "Pendente: 2"', async () => {
    requisicao = {
      ...REQ, status: 'EM_SEPARACAO',
      itens: [{ ...ITEM, quantidade_solicitada: 5, quantidade_separada: 3, quantidade_entregue: 3, quantidade_atendida: 3, saldo_atual: 10 }],
      separacoes: [{ id: 7, usuario_id: 99, usuario_nome: 'A', itens_tocados: 1, created_at: '2026-12-01T11:00:00',
        itens: [{ item_id: 1, material_id: 10, quantidade: 3, maximo: 5, divergente: true, motivo_divergencia: null }] }],
    };
    await renderizar();
    const t = so(container.textContent);
    expect(t).toContain('MAT-1 · Saldo: 10 KG');
    expect(t).toContain('Pendente: 2');
    expect(container.querySelector('[data-testid="divergencia-7-1"]').textContent).toBe('Chapa 3mm: separou 3 de 5 — sem motivo informado');
  });

  test('[RN-299.02] a janela de separação: a linha do item, o lote impedido e as opções do "Sai de"', async () => {
    requisicao = {
      ...REQ, status: 'APROVADO',
      itens: [{ ...ITEM, quantidade_separada: 0.5, quantidade_entregue: 0, quantidade_atendida: 0, lote_impedido: 1.5 }],
    };
    await renderizar();
    await clicar('Separação');
    const t = so(modal().textContent);
    expect(t).toContain('Solicitado: 2,5 · Já separado: 0,5 · Saldo: 10,5 · Em lote bloqueado/reprovado/vencido: 1,5 KG');
    expect(textos(container.querySelector('#separacao-origem-1'))).toEqual([
      'Qualquer endereço (automático)',
      'A-01 (2,5)',
      'XB-01 — lote L1 (sobra 5,999999 de 6; 0,000001 para outras) — do lote podem sair 2,5 (0,5 bloqueada)',
    ]);
  });

  test('[RN-299.02] a janela de entrega: a linha do item e "Será entregue / Permanecerá pendente" (0,3 − 0,1 = 0,2); o campo segue com ponto', async () => {
    requisicao = {
      ...REQ, status: 'PARCIALMENTE_ATENDIDA',
      itens: [{ ...ITEM, quantidade_solicitada: 0.8, quantidade_separada: 0.8, quantidade_entregue: 0.5, quantidade_atendida: 0.5,
        quantidade_entregavel: 0.3, saldo_entregavel: 0.3, saldo_entregavel_proprio: 0 }],
    };
    await renderizar();
    // (Fase 2) o aviso e o botão da Parcialmente Atendida: o pendente somado (0,8 − 0,5) com vírgula
    expect(so(container.textContent)).toContain('Atendimento parcial — 0,3 unidades pendentes prontas para entrega.');
    expect(botao('Completar Entrega').textContent.trim()).toBe('Completar Entrega (0,3 pendentes)');
    await clicar('Completar Entrega');
    expect(so(modal().textContent)).toContain('Solicitado: 0,8 · Separado: 0,8 · Entregue: 0,5 · Pendente: 0,3 · Saldo: 10,5');
    const campo = modal().querySelector('input.almox-count-input');
    digitar(campo, '0.1');
    expect(campo.value).toBe('0.1');
    expect(so(modal().textContent)).toContain('Será entregue: 0,1 KG | Permanecerá pendente: 0,2 KG');
  });
});

describe('Etapa 299 (Fase 5) — o pendente somado arredondado uma vez', () => {
  test('[RN-299.02 Fase 5] 1,4 − 0,4 (0,9999999999999999) diz "1 unidade pendente pronta" e "(1 pendente)", não "1 unidades"', async () => {
    requisicao = {
      ...REQ, status: 'PARCIALMENTE_ATENDIDA',
      itens: [{ ...ITEM, quantidade_solicitada: 1.4, quantidade_separada: 1.4, quantidade_entregue: 0.4, quantidade_atendida: 0.4,
        quantidade_entregavel: 1, saldo_entregavel: 1, saldo_entregavel_proprio: 0 }],
    };
    await renderizar();
    expect(so(container.textContent)).toContain('Atendimento parcial — 1 unidade pendente pronta para entrega.');
    expect(botao('Completar Entrega').textContent.trim()).toBe('Completar Entrega (1 pendente)');
  });
});

describe('Etapa 299 — a vírgula no formulário da requisição', () => {
  test('[RN-299.03] o item escolhido mostra "· Saldo: 2,5 KG"', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/requisicoes/nova?material_id=5']}><RequisicaoForm /></MemoryRouter>,
      );
    });
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    }
    const t = so(container.textContent);
    expect(t).toContain('Parafuso M8');
    expect(t).toContain('· Saldo: 2,5 KG');
  });

  test('[RN-299.03 Fase 5] a busca de material (modo almoxarife) mostra "· Saldo: 2,5 KG" na lista', async () => {
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/almoxarifado/requisicoes/nova']}><RequisicaoForm /></MemoryRouter>);
    });
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    }
    await clicar('Adicionar Material');
    digitar(container.querySelector('input.almox-search-input'), 'Paraf');
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    }
    const t = so(container.textContent);
    expect(t).toContain('Parafuso M8');
    expect(t).toContain('· Saldo: 2,5 KG');
    expect(t).not.toContain('2.5');
  });
});
