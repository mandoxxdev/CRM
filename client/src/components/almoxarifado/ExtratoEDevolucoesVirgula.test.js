/**
 * Etapa 298 (D (297) 1 e 2; RN-298.01, RN-298.02, RN-298.03; B1702) — a fração com vírgula no resto do Extrato (cartões do topo, saldo por
 * localização, reservas) e a tela Devoluções com o nome do tipo e a vírgula na lista das entregas e na tabela.
 *
 * A Etapa 297 pôs a vírgula nas linhas de movimentação do Extrato; os cartões, o saldo por localização e as reservas continuavam "2.5". A tela
 * Devoluções escrevia o tipo cru ("SAIDA_PRODUCAO") e a quantidade com ponto na lista das entregas. Agora `numeroPtBr` e `tipoDoMovimento`.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=ExtratoEDevolucoesVirgula </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import DevolucoesAlmoxarifado from './DevolucoesAlmoxarifado';
import api from '../../services/api';
import { toast } from 'react-toastify';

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

const MATERIAL = {
  id: 5, codigo: 'CHP-005', nome: 'Chapa 3mm', categoria: 'Chapas', unidade: 'KG', quantidade_atual: 2.5, quantidade_reservada: 0.5,
  quantidade_bloqueada: 0.25, quantidade_em_inspecao: 1.5, quantidade_disponivel: 0.25, custo_medio: 25, controle_serie: 0, controle_lote: 1,
  lote_impedido: 2.5,
};
const SALDOS = [
  { id: 1, localizacao_codigo: 'A-01', almoxarifado_codigo: null, lote: null, quantidade: 1.5 },
  { id: 2, localizacao_codigo: 'A-02', almoxarifado_codigo: null, lote: null, quantidade: 1000 },
];
const RESERVAS = [
  { id: 1, quantidade: 2.5, quantidade_utilizada: 1, origem: 'MANUAL', created_at: '2026-12-01 10:00:00' },
  { id: 2, quantidade: 0.3, quantidade_utilizada: 0.1, origem: 'MANUAL', created_at: '2026-12-01 10:00:00' },
  { id: 3, quantidade: 4, quantidade_utilizada: null, origem: 'MANUAL', created_at: '2026-12-01 10:00:00' },
];

let container; let root; let material; let saidasDoBanco;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  material = MATERIAL;
  saidasDoBanco = [];
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/materiais/5/extrato') {
      return Promise.resolve({ data: { material, saldos_localizacao: SALDOS, movimentacoes: [], reservas: RESERVAS } });
    }
    if (url === '/almoxarifado/materiais') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa', unidade: 'PC', controle_lote: 0, controle_serie: 0 },
        { id: 12, codigo: 'MAT-L', nome: 'Perfil', unidade: 'KG', controle_lote: 1, controle_serie: 0 }] });
    }
    if (url.startsWith('/almoxarifado/materiais/12/lotes')) return Promise.resolve({ data: [{ id: 90, codigo: 'L-1', status: 'ATIVO', saldo: 2.5, elegivel: true }] });
    if (url === '/almoxarifado/devolucoes') {
      return Promise.resolve({ data: [
        { id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa', quantidade: 1.5, motivo: 'SOBRA_PROJETO', condicao: 'BOA',
          destino: 'ESTOQUE', movimentacao_saida_id: 501, responsavel_nome: 'Maria', created_at: '2026-08-11T10:00:00Z' },
        { id: 2, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa', quantidade: 3, motivo: 'SOBRA_PROJETO', condicao: 'BOA',
          destino: 'ESTOQUE', movimentacao_saida_id: null, responsavel_nome: 'Maria', created_at: '2026-08-11T10:00:00Z' },
      ] });
    }
    if (url.startsWith('/almoxarifado/devolucoes/saidas-elegiveis')) return Promise.resolve({ data: saidasDoBanco });
    return Promise.resolve({ data: [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const valorDoCartao = (rotulo) => {
  const card = [...container.querySelectorAll('.almox-kpi-card')]
    .find((c) => c.querySelector('.almox-kpi-label')?.textContent === rotulo);
  return card ? card.querySelector('.almox-kpi-value').textContent : null;
};
const celulas = (tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent);
const tabelaComCabecalho = (th) => [...container.querySelectorAll('table')]
  .find((t) => [...t.querySelectorAll('th')].some((x) => x.textContent === th));

async function extrato() {
  await act(async () => { root.render(<ExtratoMaterialModal materialId={5} onClose={() => {}} />); });
}

describe('Etapa 298 (RN-298.01): os cartões do topo do Extrato com vírgula', () => {
  test('Físico "2,5", Reservado "0,5", Bloqueado "0,25", Em inspeção "1,5", Disponível "0,25", Em lote impedido "2,5" e a frase', async () => {
    await extrato();
    expect(valorDoCartao('Físico (KG)')).toBe('2,5');
    expect(valorDoCartao('Reservado')).toBe('0,5');
    expect(valorDoCartao('Bloqueado')).toBe('0,25');
    expect(valorDoCartao('Em inspeção')).toBe('1,5');
    expect(valorDoCartao('Disponível')).toBe('0,25');
    expect(valorDoCartao('Em lote impedido')).toBe('2,5');
    expect(container.textContent).toContain('2,5 KG em lote bloqueado, reprovado ou vencido,');
  });

  test('metade positiva: inteiro igual, sem valor "0" nos quatro com zero de reserva', async () => {
    material = { ...MATERIAL, quantidade_atual: 1500, quantidade_reservada: null, quantidade_bloqueada: undefined, quantidade_em_inspecao: 0,
      quantidade_disponivel: 10, lote_impedido: 0 };
    await extrato();
    expect(valorDoCartao('Físico (KG)')).toBe('1.500');
    expect(valorDoCartao('Reservado')).toBe('0');
    expect(valorDoCartao('Bloqueado')).toBe('0');
    expect(valorDoCartao('Em inspeção')).toBe('0');
    expect(valorDoCartao('Disponível')).toBe('10');
    expect(valorDoCartao('Em lote impedido')).toBeNull();
  });
});

describe('Etapa 298 (RN-298.02): o saldo por localização e as reservas do Extrato com vírgula', () => {
  test('saldo por localização "1,5 KG" e "1.000 KG"', async () => {
    await extrato();
    const linhas = [...tabelaComCabecalho('Localização').querySelectorAll('tbody tr')];
    expect(celulas(linhas[0])[2]).toBe('1,5 KG');
    expect(celulas(linhas[1])[2]).toBe('1.000 KG');
  });

  test('reservas: "2,5 KG", "1 KG", "1,5 KG"; 0,3 − 0,1 sai "0,2"; sem utilizada "0 KG" e saldo "4 KG"', async () => {
    await extrato();
    const [r1, r2, r3] = [...tabelaComCabecalho('Utilizada').querySelectorAll('tbody tr')];
    expect(celulas(r1).slice(0, 3)).toEqual(['2,5 KG', '1 KG', '1,5 KG']);
    expect(celulas(r2).slice(0, 3)).toEqual(['0,3 KG', '0,1 KG', '0,2 KG']);
    expect(celulas(r3).slice(0, 3)).toEqual(['4 KG', '0 KG', '4 KG']);
  });
});

async function abrirDevolucoes() {
  await act(async () => { root.render(<MemoryRouter><DevolucoesAlmoxarifado /></MemoryRouter>); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}
async function abrirModalEMaterial(materialId = '10') {
  await abrirDevolucoes();
  const botao = [...container.querySelectorAll('.almox-header-actions button')].find((b) => b.textContent.includes('Nova Devolução'));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const sel = container.querySelector('#dev-material');
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  act(() => { setValue.call(sel, materialId); sel.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return [...container.querySelectorAll('#dev-saida option')];
}

const SAIDA = {
  created_at: '2026-08-10T10:00:00Z', lote_id: null, lote: null, requisicao_id: null, requisicao_numero: null, os_id: null, projeto_id: null,
  usuario_nome: 'Maria', series: [], quantidade_devolvida: 0, quantidade_reentrada: 0, quantidade_exclusao: 0,
};

describe('Etapa 298 (RN-298.03): a tela Devoluções com o nome do tipo e a vírgula', () => {
  test('a opção da entrega: "Saída para produção", "Saída", desconhecido como gravado; "2,5 un", "devolvível 1,5", "devolvido 0,5", "0,5 já voltou"', async () => {
    saidasDoBanco = [
      { ...SAIDA, id: 701, tipo: 'SAIDA_PRODUCAO', quantidade: 2.5, quantidade_devolvida: 1, saldo_devolvivel: 1.5 },
      { ...SAIDA, id: 702, tipo: 'SAIDA', quantidade: 1.5, quantidade_devolvida: 0.5, quantidade_reentrada: 0.5, saldo_devolvivel: 0.5 },
      { ...SAIDA, id: 703, tipo: 'TIPO_FUTURO', quantidade: 2, quantidade_devolvida: 0.5, quantidade_exclusao: 1.5, saldo_devolvivel: 0 },
      { ...SAIDA, id: 704, tipo: 'SAIDA_MONTAGEM', quantidade: 10, quantidade_devolvida: 3, saldo_devolvivel: 7 },
    ];
    const opcoes = await abrirModalEMaterial();
    const op = (v) => opcoes.find((o) => o.value === v).textContent;
    expect(op('701')).toContain(' · Saída para produção · 2,5 un · ');
    expect(op('701')).toContain('devolvível 1,5');
    expect(op('701')).not.toContain('SAIDA_PRODUCAO');
    expect(op('702')).toContain(' · Saída · 1,5 un · ');
    expect(op('702')).toContain('devolvível 0,5 · devolvido 0,5 · 0,5 já voltou ao estoque por outra entrada');
    expect(op('703')).toContain(' · TIPO_FUTURO · 2 un · ');
    expect(op('703')).toContain('devolvido 0,5 · 1,5 já voltaram ao estoque pela exclusão interrompida da requisição');
    // metade positiva: inteiro igual
    expect(op('704')).toContain(' · Saída para montagem · 10 un · ');
    expect(op('704')).toContain('devolvível 7');
  });

  test('a tabela das devoluções: Qtd "1,5"; inteiro "3"', async () => {
    await abrirDevolucoes();
    const linhas = [...container.querySelectorAll('.almox-table tbody tr')];
    // colunas: Data, Material, Qtd, ...
    expect(celulas(linhas[0])[2]).toBe('1,5');
    expect(celulas(linhas[1])[2]).toBe('3');
  });
  test('Fase 5: escolhida a entrega, "Devolvível nesta entrega: 1,5 KG" e o aviso "aceita 1,5"; o lote "L-1 — saldo 2,5"; o campo continua com o ponto', async () => {
    saidasDoBanco = [{ ...SAIDA, id: 701, tipo: 'SAIDA_PRODUCAO', quantidade: 2.5, quantidade_devolvida: 1, saldo_devolvivel: 1.5 }];
    await abrirModalEMaterial('12');
    // avulsa, material com lote: o seletor de lote
    expect([...container.querySelectorAll('#dev-lote option')].map((o) => o.textContent)).toContain('L-1 — saldo 2,5');
    const setSel = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    const saida = container.querySelector('#dev-saida');
    act(() => { setSel.call(saida, '701'); saida.dispatchEvent(new Event('change', { bubbles: true })); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(container.querySelector('.almox-modal-body').textContent).toContain('Devolvível nesta entrega: 1,5 KG');
    const qtd = container.querySelector('#dev-quantidade');
    expect(qtd.getAttribute('max')).toBe('1.5');
    const setIn = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    act(() => { setIn.call(qtd, '2'); qtd.dispatchEvent(new Event('input', { bubbles: true })); });
    const motivo = container.querySelector('#dev-motivo');
    act(() => { setSel.call(motivo, motivo.options[1].value); motivo.dispatchEvent(new Event('change', { bubbles: true })); });
    const form = container.querySelector('.almox-modal form') || qtd.closest('form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(toast.error).toHaveBeenCalledWith('Esta entrega ainda aceita 1,5 de devolução');
    expect(api.post).not.toHaveBeenCalled();
  });
});
