/**
 * Etapa 298 (RN-298.04, RN-298.05; B1702) — a varredura: a fração com vírgula nas outras telas do almoxarifado que escreviam o número cru
 * ("2.5"): Reservas, a lista de Materiais (também usada no Compras), o painel inicial (alerta de mínimo e indicadores), Lotes, Movimentações.
 * Os campos onde se digita (`type="number"`) continuam com o valor como veio.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=VirgulaNasTelasDoAlmoxarifado </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ReservasAlmoxarifado, { sufixoLoteImpedido, avisoLoteImpedidoComNumero } from './ReservasAlmoxarifado';
import { TabelaMateriais, seloLoteImpedido } from './TabelaMateriais';
import { textoReservaDaLiberacao } from './LotesAlmoxarifado';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import { numeroPtBrFixo } from './quantidadeDoMovimento';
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
  useAuth: () => ({ user: { id: 1, nome: 'Admin', perfil_almoxarifado: 'ADMINISTRADOR' } }),
}));
jest.mock('./ExtratoMaterialModal', () => ({ __esModule: true, default: () => null }));

const RESERVA = {
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', material_unidade: 'KG',
  quantidade: 2.75, quantidade_utilizada: 1.25, saldo: 1.5, status: 'ATIVA', origem: 'MANUAL', requisicao_id: null, projeto_id: null,
  os_id: null, os_referencia: null, cliente_id: null, solicitante_nome: 'Maria', data_necessidade: null, expira_em: null,
};
const RESERVA_INTEIRA = { ...RESERVA, id: 2, quantidade: 10, quantidade_utilizada: 0, saldo: 10 };
const MATERIAL = {
  id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'KG', quantidade_atual: 2.5, quantidade_disponivel: 2.5, controle_lote: 0,
  controle_serie: 0, ativo: 1,
};

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/reservas') return Promise.resolve({ data: [RESERVA, RESERVA_INTEIRA] });
    if (url === '/almoxarifado/estoque') return Promise.resolve({ data: [MATERIAL, { ...MATERIAL, id: 11, codigo: 'MAT-2', quantidade_disponivel: 1500 }] });
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [MATERIAL] });
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: [] });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const celulas = (tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent);
const esperar = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };
const clicar = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await esperar(); };
const botaoCom = (t) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(t));

describe('Etapa 298 (RN-298.04): os textos de apoio com vírgula', () => {
  test('numeroPtBrFixo: duas casas com vírgula ("0,50", "6,50", "1.234,57"); sem número, como veio', () => {
    expect(numeroPtBrFixo(0.5, 2)).toBe('0,50');
    expect(numeroPtBrFixo(6.5, 2)).toBe('6,50');
    expect(numeroPtBrFixo(1234.567, 2)).toBe('1.234,57');
    expect(numeroPtBrFixo(-0.001, 2)).toBe('0,00');
    expect(numeroPtBrFixo(null, 2)).toBe('');
    expect(numeroPtBrFixo('x', 2)).toBe('x');
  });

  test('Reservas: "· 2,5 em lote impedido" e "2,5 KG deste material…"; Materiais: "2,5 KG em lote impedido"; Lotes: "2,5 KG reservado(s)…"', () => {
    expect(sufixoLoteImpedido({ lote_impedido: 2.5 })).toBe(' · 2,5 em lote impedido');
    expect(sufixoLoteImpedido({ lote_impedido: 6 })).toBe(' · 6 em lote impedido');
    expect(sufixoLoteImpedido({ lote_impedido: 0 })).toBe('');
    expect(avisoLoteImpedidoComNumero(2.5, 'KG')).toBe('2,5 KG deste material estão em lote bloqueado, reprovado ou vencido e não entram na reserva.');
    expect(seloLoteImpedido({ lote_impedido: 2.5, unidade: 'KG' })).toBe('2,5 KG em lote impedido');
    expect(textoReservaDaLiberacao({ reservado_para_quem_esperava: { quantidade: 2.5, unidade: 'KG', requisicoes: 1 } }))
      .toBe('2,5 KG reservado(s) para quem esperava este material (1 requisição(ões)).');
  });
});

describe('Etapa 298 (RN-298.04): a tela Reservas', () => {
  test('as linhas: "2,75 KG", "1,25 KG", "1,5 KG"; a inteira "10 KG", "0 KG", "10 KG"', async () => {
    await act(async () => { root.render(<MemoryRouter><ReservasAlmoxarifado /></MemoryRouter>); });
    await esperar();
    const [r1, r2] = [...container.querySelectorAll('.almox-table tbody tr')];
    expect(celulas(r1).slice(1, 4)).toEqual(['2,75 KG', '1,25 KG', '1,5 KG']);
    expect(celulas(r2).slice(1, 4)).toEqual(['10 KG', '0 KG', '10 KG']);
  });

  test('Nova Reserva: a opção "(Disponível: 2,5 KG)" e "(Disponível: 1.500 KG)"; sob o campo "Disponível: 2,5 KG"; o campo continua numérico', async () => {
    await act(async () => { root.render(<MemoryRouter><ReservasAlmoxarifado /></MemoryRouter>); });
    await esperar();
    await clicar(botaoCom('Nova Reserva'));
    const sel = [...container.querySelectorAll('.almox-modal-body select')].find((s) => [...s.options].some((o) => o.value === '10' && /MAT-1/.test(o.textContent)));
    const opcao = (v) => [...sel.options].find((o) => o.value === v).textContent;
    expect(opcao('10')).toBe('MAT-1 — Chapa 3mm (Disponível: 2,5 KG)');
    expect(opcao('11')).toBe('MAT-2 — Chapa 3mm (Disponível: 1.500 KG)');
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    act(() => { setValue.call(sel, '10'); sel.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperar();
    expect(container.querySelector('.almox-modal-body').textContent).toContain('Disponível: 2,5 KG');
    expect(container.querySelector('.almox-modal-body input[type="number"]')).not.toBeNull();
  });

  test('Liberar: "saldo reservado 1,5 KG" e o "Tudo (1,5)"; Transferir: "— 1,5 KG"', async () => {
    await act(async () => { root.render(<MemoryRouter><ReservasAlmoxarifado /></MemoryRouter>); });
    await esperar();
    const linha = container.querySelector('.almox-table tbody tr');
    const acao = (t) => [...linha.querySelectorAll('button')].find((b) => (b.title || '').includes(t));
    await clicar(acao('Liberar'));
    expect(container.querySelector('.almox-modal-body').textContent).toContain('saldo reservado 1,5 KG');
    expect(container.querySelector('.almox-modal-body input[type="number"]').placeholder).toBe('Tudo (1,5)');
    await clicar(botaoCom('Cancelar'));
    await clicar(acao('Transferir'));
    expect(container.querySelector('.almox-modal-body').textContent).toContain('Chapa 3mm — 1,5 KG');
  });
});

describe('Etapa 298 (RN-298.04): a lista de Materiais', () => {
  test('Saldo "2,5" e "Mín: 0,5 · Máx: 1.000"; inteiro igual', async () => {
    const m = (over) => ({ id: 1, codigo: 'C-1', nome: 'Chapa', unidade: 'KG', quantidade_atual: 2.5, quantidade_minima: 0.5,
      quantidade_maxima: 1000, ativo: 1, fornecedores: [], ...over });
    await act(async () => {
      root.render(<TabelaMateriais materiais={[m(), m({ id: 2, quantidade_atual: 4, quantidade_minima: 0, quantidade_maxima: 0 })]}
        loading={false} renderAcoes={() => null} />);
    });
    const [l1, l2] = [...container.querySelectorAll('tbody tr')];
    expect(l1.textContent).toContain('2,5KG');
    expect(l1.textContent).toContain('Mín: 0,5 · Máx: 1.000');
    expect(l2.textContent).toContain('4KG');
    expect(l2.textContent).toContain('Mín: — · Máx: —');
  });
});

describe('Etapa 298 (RN-298.04): a tela Movimentações', () => {
  test('a opção do material "(Saldo: 2,5 KG)"', async () => {
    await act(async () => { root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>); });
    await esperar();
    await clicar(botaoCom('Nova Movimentação'));
    const opcao = [...container.querySelectorAll('option')].find((o) => o.value === '10');
    expect(opcao.textContent).toContain('MAT-1 — Chapa 3mm (Saldo: 2,5 KG)');
  });
});
