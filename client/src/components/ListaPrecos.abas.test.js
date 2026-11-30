/**
 * Lista de Preços com abas (30/11/2026: "tem que ser algo super profissional: tem que ter abas"). O mock de `services/api` é só a
 * fronteira HTTP; a planilha importada é um .xlsx de verdade, gerado aqui.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import * as XLSX from 'xlsx';
import ListaPrecos from './ListaPrecos';
import api from '../services/api';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const DETALHE = {
  id: 1, nome: 'TABELA 2026', arquivo_nome: 'tabela.xlsx', created_at: '2026-11-30 10:00:00', criado_por: 'Ana', total_itens: 5,
  abas: [
    { nome: 'Moinhos', colunas: ['CODIGO', 'DESCRICAO', 'PRECO'], total: 2 },
    { nome: 'Pecas', colunas: ['REF', 'PECA', 'VALOR'], total: 3 },
  ],
};
const ITENS = {
  Moinhos: [{ _id: 1, _aba: 'Moinhos', CODIGO: 'M1', DESCRICAO: 'MOINHO DE ESFERAS', PRECO: '120.000,00' }],
  Pecas: [{ _id: 3, _aba: 'Pecas', REF: 'P1', PECA: 'ROLAMENTO', VALOR: '85,00' }],
};

let container; let root;
beforeEach(() => {
  jest.useFakeTimers();
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  api.get.mockImplementation((url, cfg) => {
    if (url === '/comercial/listas-precos') return Promise.resolve({ data: [{ id: 1, nome: 'TABELA 2026', total_itens: 5 }] });
    if (url === '/comercial/listas-precos/1') return Promise.resolve({ data: DETALHE });
    if (url === '/comercial/listas-precos/1/itens') {
      const aba = cfg && cfg.params && cfg.params.aba;
      const itens = aba ? ITENS[aba] : [...ITENS.Moinhos, ...ITENS.Pecas];
      return Promise.resolve({ data: { total: itens.length, itens } });
    }
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 2, total_itens: 2 } });
  api.put.mockImplementation((url, corpo) => Promise.resolve({ data: { aba: corpo.aba, ocultas: corpo.ocultas } }));
  DETALHE.abas.forEach((a) => { delete a.ocultas; });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.useRealTimers(); });

const estabilizar = async () => {
  for (let k = 0; k < 4; k++) {
    await act(async () => { jest.advanceTimersByTime(300); });
    await act(async () => { await Promise.resolve(); });
  }
};
async function montar() { await act(async () => { root.render(<ListaPrecos />); }); await estabilizar(); }
const ultimaBusca = () => api.get.mock.calls.filter(([u]) => u === '/comercial/listas-precos/1/itens').pop()[1].params;
const cabecalhos = () => [...container.querySelectorAll('.lp-table th')].map((th) => th.textContent);
const clicar = async (el) => { await act(async () => { el.click(); }); await estabilizar(); };

test('as abas da planilha aparecem com a contagem; a primeira abre com as colunas dela', async () => {
  await montar();
  const abas = [...container.querySelectorAll('.lp-aba')].map((b) => b.textContent);
  expect(abas).toEqual(['Moinhos 2', 'Pecas 3']);
  expect(ultimaBusca().aba).toBe('Moinhos');
  expect(cabecalhos()).toEqual(['CODIGO', 'DESCRICAO', 'PRECO']);
  expect(container.textContent).toContain('importada em 30/11/2026 por Ana');
});

test('trocar de aba busca os itens dela, com as colunas dela', async () => {
  await montar();
  await clicar([...container.querySelectorAll('.lp-aba')][1]);
  expect(ultimaBusca().aba).toBe('Pecas');
  expect(cabecalhos()).toEqual(['REF', 'PECA', 'VALOR']);
  expect(container.querySelector('.lp-table td.num').textContent).toBe('85,00'); // o valor alinhado a direita
});

test('busca em todas as abas: sem filtro de aba, com a coluna Aba e as colunas de todas', async () => {
  await montar();
  const campo = container.querySelector('.lp-search input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(campo, 'mo');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await clicar([...container.querySelectorAll('.lp-segmento button')].find((b) => b.textContent.includes('Todas')));
  expect(ultimaBusca().aba).toBeUndefined();
  expect(ultimaBusca().q).toBe('mo');
  expect(cabecalhos()).toEqual(['Aba', 'CODIGO', 'DESCRICAO', 'PRECO', 'REF', 'PECA', 'VALOR']);
  expect([...container.querySelectorAll('.lp-tag-aba')].map((t) => t.textContent)).toEqual(['Moinhos', 'Pecas']);
});

test('importar: le TODAS as abas, mostra a janela para escolher e manda as marcadas', async () => {
  await montar();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['CODIGO', 'PRECO'], ['M1', '100'], ['M2', '200']]), 'Moinhos');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Tabela'], [], ['REF', 'VALOR'], ['P1', '85']]), 'Pecas');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[]]), 'Rascunho');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const file = new File([bytes], 'nova-tabela.xlsx');
  file.arrayBuffer = () => Promise.resolve(bytes);
  const input = container.querySelector('[data-testid="lp-arquivo"]');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  await estabilizar();
  const linhas = [...container.querySelectorAll('.lp-janela-abas li')].map((li) => li.querySelector('.lp-janela-aba-nome').textContent + ':' + li.querySelector('.lp-janela-aba-n').textContent);
  expect(linhas).toEqual(['Moinhos:2 linhas', 'Pecas:1 linha', 'Rascunho:sem linhas']);
  expect(container.querySelector('.lp-campo input').value).toBe('nova-tabela');
  // desmarca Pecas e importa
  await act(async () => { container.querySelectorAll('.lp-janela-abas input[type="checkbox"]')[1].click(); });
  const botao = [...container.querySelectorAll('.lp-janela-acoes button')].find((b) => b.textContent.includes('Importar'));
  expect(botao.textContent).toContain('Importar 1 aba');
  await clicar(botao);
  expect(api.post).toHaveBeenCalledWith('/comercial/listas-precos', {
    nome: 'nova-tabela', arquivo_nome: 'nova-tabela.xlsx',
    abas: [{ nome: 'Moinhos', colunas: ['CODIGO', 'PRECO'], linhas: [['M1', '100'], ['M2', '200']] }],
  });
});

// 30/11/2026: "ao subir a planilha devo poder apertar um botao para ocultar alguma coluna".
test('Colunas: ocultar uma coluna da aba grava na lista e ela sai da tabela; a oculta gravada ja vem escondida', async () => {
  await montar();
  await clicar([...container.querySelectorAll('.lp-colunas button')][0]);
  const caixas = [...container.querySelectorAll('.lp-colunas-item')];
  expect(caixas.map((c) => c.textContent)).toEqual(['CODIGO', 'DESCRICAO', 'PRECO']);
  await act(async () => { caixas[1].querySelector('input').click(); });
  await estabilizar();
  expect(api.put).toHaveBeenCalledWith('/comercial/listas-precos/1/ocultas', { aba: 'Moinhos', ocultas: ['DESCRICAO'] });
  expect(cabecalhos()).toEqual(['CODIGO', 'PRECO']);
  expect(container.querySelector('.lp-colunas button').textContent).toContain('1 oculta');
  act(() => root.unmount());
  root = createRoot(container);
  DETALHE.abas[0].ocultas = ['PRECO'];
  await montar();
  expect(cabecalhos()).toEqual(['CODIGO', 'DESCRICAO']);
});

test('importar: clicar numa coluna da janela tira a coluna do que vai para o servidor', async () => {
  await montar();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['CODIGO', 'CUSTO', 'PRECO'], ['M1', '50', '100']]), 'Moinhos');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const file = new File([bytes], 'tabela.xlsx');
  file.arrayBuffer = () => Promise.resolve(bytes);
  const input = container.querySelector('[data-testid="lp-arquivo"]');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
  await estabilizar();
  const custo = [...container.querySelectorAll('.lp-janela-colunas button')].find((b) => b.textContent === 'CUSTO');
  await act(async () => { custo.click(); });
  expect(custo.className).toContain('fora');
  await clicar([...container.querySelectorAll('.lp-janela-acoes button')].find((b) => b.textContent.includes('Importar')));
  expect(api.post).toHaveBeenCalledWith('/comercial/listas-precos', {
    nome: 'tabela', arquivo_nome: 'tabela.xlsx',
    abas: [{ nome: 'Moinhos', colunas: ['CODIGO', 'PRECO'], linhas: [['M1', '100']] }],
  });
});
