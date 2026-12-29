/**
 * Financeiro 1 (Etapa 372) — o formulario da conta, a janela Pagar/Receber e o Desfazer baixa, pelas rotas da tela.
 * O servidor e simulado na fronteira HTTP (`api`); as recusas usam as frases de server/services/financeiro/contas.js.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import Financeiro from './Financeiro';
import { hojeLocalISO } from '../utils/dataLocal';
import { lerValorBR } from '../utils/moeda';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../utils/exportExcel', () => ({ exportToExcel: jest.fn() }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const HOJE = hojeLocalISO();

const CASOS = [
  { rota: 'contas-pagar', pessoa: 'fornecedor', nome: 'Conta a Pagar', acao: 'Pagar', quitado: 'pago', dataBaixa: 'data_pagamento', feita: 'paga', cartao: 'Pago', data: 'data do pagamento' },
  { rota: 'contas-receber', pessoa: 'cliente', nome: 'Conta a Receber', acao: 'Receber', quitado: 'recebido', dataBaixa: 'data_recebimento', feita: 'recebida', cartao: 'Recebido', data: 'data do recebimento' },
];

describe('lerValorBR: o valor digitado livre', () => {
  test.each([
    ['1.500', 1500], ['1.500,00', 1500], ['1500,5', 1500.5], ['1500.50', 1500.5], ['1500.5', 1500.5], ['R$ 1.234.567,89', 1234567.89], ['0,10', 0.1], ['87,90', 87.9],
    ['1500,', 1500], ['1,500.00', null], ['12,345', null], ['1.50.0', null], ['abc', null], ['-5', null], ['', null], ['1e3', null],
  ])('%s -> %s', (texto, esperado) => { expect(lerValorBR(texto)).toBe(esperado); });
});

describe.each(CASOS)('$rota', (c) => {
  let container; let root; let lista;
  const conta = (extra) => ({
    id: 1, descricao: 'ALUGUEL', [c.pessoa]: 'FULANO SA', valor: 1500.5, data_vencimento: HOJE, [c.dataBaixa]: null, status: 'pendente', situacao: 'pendente',
    categoria: 'FIXAS', observacoes: '', updated_at: 'v1', de_nota: false, ...extra,
  });
  beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
  beforeEach(() => {
    lista = [conta(), conta({ id: 2, descricao: 'LUZ', valor: 10, status: c.quitado, situacao: c.quitado, [c.dataBaixa]: HOJE }), conta({ id: 3, descricao: 'MORTA', status: 'cancelado', situacao: 'cancelado' })];
    for (const m of ['get', 'post', 'put', 'delete']) api[m].mockReset();
    Object.values(toast).forEach((t) => t.mockClear());
    window.confirm = jest.fn(() => true);
    api.get.mockImplementation((url) => {
      if (url === `/financeiro/${c.rota}`) return Promise.resolve({ data: lista });
      if (url === `/financeiro/${c.rota}/sugestoes`) return Promise.resolve({ data: { nomes: ['FULANO SA', 'ZEBRA'], categorias: ['FIXAS'] } });
      const x = lista.find((l) => url === `/financeiro/${c.rota}/${l.id}`);
      return x ? Promise.resolve({ data: x }) : Promise.reject({ response: { status: 404, data: { error: 'Conta não encontrada. Atualize a lista.' } } });
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  const ate = async (cond) => {
    const fim = Date.now() + 3000;
    while (Date.now() < fim && !cond()) await act(async () => { await pausa(10); });
    expect(Boolean(cond())).toBe(true);
  };
  // as mesmas rotas do App.js: a lista na sua e o formulario no `*`
  const montar = async (caminho) => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={[`/financeiro/${caminho}`]}>
          <Routes><Route path="/financeiro"><Route path="*" element={<Financeiro />} /><Route path={c.rota} element={<Financeiro />} /></Route></Routes>
        </MemoryRouter>,
      );
    });
  };
  const el = (id) => document.getElementById(id);
  const digitar = async (alvo, valor) => act(async () => {
    const proto = { TEXTAREA: window.HTMLTextAreaElement, SELECT: window.HTMLSelectElement }[alvo.tagName] || window.HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(alvo, valor);
    alvo.dispatchEvent(new Event(alvo.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  const botao = (texto, onde = document) => [...onde.querySelectorAll('button, a')].find((b) => b.textContent.trim() === texto);
  const clicar = async (alvo) => act(async () => { alvo.click(); });
  const linha = (d) => [...container.querySelectorAll('tbody tr')].find((l) => l.textContent.includes(d));
  const erro = () => { const e = document.querySelector('[role="alert"]'); return e && e.textContent; };
  const modal = () => document.querySelector('[data-testid="baixa-modal"]');

  test('Nova: o botao abre o formulario, as recusas aparecem nele, e salvar manda o valor em numero e volta a lista', async () => {
    await montar(c.rota);
    await ate(() => linha('ALUGUEL'));
    await clicar(botao(`Nova ${c.nome}`));
    await ate(() => el('conta-descricao'));
    expect(container.querySelector('h1').textContent).toBe(`Nova ${c.nome}`);
    await ate(() => document.querySelectorAll('#conta-pessoas option').length === 2);

    const salvar = () => clicar(botao('Salvar'));
    await salvar(); expect(erro()).toBe('Informe a descrição da conta.');
    await digitar(el('conta-descricao'), ' FRETE ');
    await salvar(); expect(erro()).toBe('Informe um valor maior que zero.');
    await digitar(el('conta-valor'), '1,500.00');
    await salvar(); expect(erro()).toBe('Valor inválido. Digite como 1.500,00.');
    await digitar(el('conta-valor'), '1.234,5');
    await salvar(); expect(erro()).toBe('Informe a data de vencimento.');
    await digitar(el('conta-vencimento'), HOJE);
    await digitar(el('conta-pessoa'), 'NOVO NOME');
    expect(api.post).not.toHaveBeenCalled();

    let soltar;
    api.post.mockImplementation(() => new Promise((r) => { soltar = () => r({ data: conta({ id: 9 }) }); }));
    const antes = api.get.mock.calls.filter(([u]) => u === `/financeiro/${c.rota}`).length;
    await act(async () => { const b = botao('Salvar'); b.click(); b.click(); });
    expect(api.post).toHaveBeenCalledTimes(1); // dois cliques, uma conta
    expect(api.post).toHaveBeenCalledWith(`/financeiro/${c.rota}`, { descricao: 'FRETE', [c.pessoa]: 'NOVO NOME', valor: 1234.5, data_vencimento: HOJE, categoria: '', observacoes: '' });
    await act(async () => { soltar(); });
    await ate(() => linha('ALUGUEL'));
    expect(toast.success).toHaveBeenCalledWith('Conta criada.');
    expect(toast.info).not.toHaveBeenCalled();
    expect(api.get.mock.calls.filter(([u]) => u === `/financeiro/${c.rota}`).length).toBe(antes + 1); // a lista recarregou
  });

  test('o valor aparece formatado ao sair do campo; vencimento fora do periodo avisa onde achar a conta', async () => {
    await montar(`${c.rota}/nova`);
    await digitar(el('conta-valor'), '1500');
    await act(async () => { el('conta-valor').focus(); el('conta-valor').blur(); });
    expect(el('conta-valor').value).toBe('1.500,00');
    await digitar(el('conta-descricao'), 'X');
    await digitar(el('conta-vencimento'), '2020-01-05');
    api.post.mockResolvedValue({ data: conta({ data_vencimento: '2020-01-05' }) });
    await clicar(botao('Salvar'));
    await ate(() => linha('ALUGUEL'));
    expect(toast.info).toHaveBeenCalledWith('O vencimento é anterior ao período escolhido. Para ver a conta na lista, mude o período para "Todos".');
  });

  test('Editar: abre preenchido, manda a versao lida, mostra a recusa do servidor sem fechar; Cancelar volta com o filtro que estava', async () => {
    await montar(c.rota);
    await ate(() => linha('ALUGUEL'));
    await digitar(container.querySelectorAll('select.filter-select')[1], 'todos');
    await ate(() => linha('ALUGUEL'));
    await clicar(linha('ALUGUEL').querySelector('[title="Editar"]'));
    await ate(() => el('conta-valor') && el('conta-valor').value === '1.500,50');
    expect([el('conta-descricao').value, el('conta-pessoa').value, el('conta-vencimento').value, el('conta-categoria').value]).toEqual(['ALUGUEL', 'FULANO SA', HOJE, 'FIXAS']);
    await digitar(el('conta-valor'), '99');
    const frase = 'Esta conta foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.';
    api.put.mockRejectedValue({ response: { data: { error: frase } } });
    await clicar(botao('Salvar'));
    expect(api.put).toHaveBeenCalledWith(`/financeiro/${c.rota}/1`, expect.objectContaining({ valor: 99, updated_at: 'v1' }));
    expect(erro()).toBe(frase);
    expect(el('conta-valor').value).toBe('99');
    await clicar(botao('Cancelar'));
    await ate(() => linha('ALUGUEL'));
    expect(container.querySelectorAll('select.filter-select')[1].value).toBe('todos');
    expect(api.get).toHaveBeenLastCalledWith(`/financeiro/${c.rota}`, { params: expect.objectContaining({ periodo: 'todos' }) });
  });

  test('conta com baixa: valor e vencimento travados, com o motivo, e fora do que e enviado; conta inexistente mostra a frase', async () => {
    await montar(`${c.rota}/editar/2`);
    await ate(() => el('conta-valor'));
    expect([el('conta-valor').disabled, el('conta-vencimento').disabled, el('conta-descricao').disabled]).toEqual([true, true, false]);
    expect(container.textContent).toContain(`Esta conta já está ${c.feita}. Para mudar o valor ou o vencimento, desfaça a baixa na lista.`);
    api.put.mockResolvedValue({ data: conta({ id: 2 }) });
    await clicar(botao('Salvar'));
    const corpo = api.put.mock.calls[0][1];
    expect(['valor' in corpo, 'data_vencimento' in corpo, corpo.descricao]).toEqual([false, false, 'LUZ']);
    act(() => root.unmount()); root = createRoot(container);
    await montar(`${c.rota}/editar/77`);
    await ate(() => erro());
    expect(erro()).toBe('Conta não encontrada. Atualize a lista.');
    expect(document.querySelector('[data-testid="conta-form"]')).toBeNull();
  });

  test('a baixa: so na conta em aberto; a data nasce hoje; futura e vazia recusadas; a recusa do servidor fica na janela; ao dar certo, recarrega', async () => {
    await montar(c.rota);
    await ate(() => linha('ALUGUEL'));
    expect(botao(c.acao, linha('LUZ'))).toBeUndefined();
    expect(botao('Desfazer baixa', linha('LUZ'))).toBeTruthy();
    expect(botao(c.acao, linha('MORTA'))).toBeUndefined();
    expect(botao('Desfazer baixa', linha('MORTA'))).toBeUndefined();
    await clicar(botao(c.acao, linha('ALUGUEL')));
    expect(modal().textContent).toContain('ALUGUEL — FULANO SA');
    expect(modal().textContent.replace(/\s/g, ' ')).toContain('R$ 1.500,50');
    expect(el('baixa-data').value).toBe(HOJE);
    await digitar(el('baixa-data'), '2099-01-01');
    await clicar(botao(c.acao, modal())); expect(erro()).toBe(`A ${c.data} não pode ser futura.`);
    await digitar(el('baixa-data'), '');
    await clicar(botao(c.acao, modal())); expect(erro()).toBe(`Informe a ${c.data}.`);
    expect(api.post).not.toHaveBeenCalled();
    await digitar(el('baixa-data'), HOJE);
    api.post.mockRejectedValueOnce({ response: { data: { error: `Esta conta já está ${c.feita}.` } } });
    await clicar(botao(c.acao, modal()));
    expect(erro()).toBe(`Esta conta já está ${c.feita}.`);
    api.post.mockImplementation(() => { lista[0] = conta({ status: c.quitado, situacao: c.quitado, [c.dataBaixa]: HOJE }); return Promise.resolve({ data: lista[0] }); });
    await act(async () => { const b = botao(c.acao, modal()); b.click(); b.click(); });
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post).toHaveBeenLastCalledWith(`/financeiro/${c.rota}/1/baixa`, { data: HOJE, updated_at: 'v1' });
    await ate(() => linha('ALUGUEL') && botao('Desfazer baixa', linha('ALUGUEL')));
    expect(modal()).toBeNull();
    expect(toast.success).toHaveBeenCalledWith(`Conta marcada como ${c.feita}.`);
    const cartao = [...container.querySelectorAll('.summary-card')].find((x) => x.querySelector('.summary-label').textContent === c.cartao);
    expect(cartao.querySelector('.summary-value').textContent.replace(/\s/g, ' ')).toBe('R$ 1.510,50');
  });

  test('Esc fecha a janela e nada e enviado', async () => {
    await montar(c.rota);
    await ate(() => linha('ALUGUEL'));
    await clicar(botao(c.acao, linha('ALUGUEL')));
    expect(modal()).toBeTruthy();
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(modal()).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  // Etapa 385 (RN-385.03): o Desfazer baixa manda o ultimo pagamento que a lista mostrava; a recusa (outro pagamento no meio) aparece e a lista recarrega
  test('[RN-385.03] Desfazer baixa manda o ultimo pagamento da lista; a recusa do servidor aparece e a lista recarrega', async () => {
    lista[1] = { ...lista[1], ultimo_pagamento_id: 55, pagamentos_qtd: 1 };
    lista[0] = { ...lista[0], descricao: 'AGUA', status: c.quitado, situacao: c.quitado, ultimo_pagamento_id: null, pagamentos_qtd: 1 };
    await montar(c.rota);
    await ate(() => linha('LUZ') && linha('AGUA'));
    window.confirm = jest.fn(() => true);
    const MUDOU = `Esta conta recebeu outro pagamento depois que a lista foi aberta. Atualize a lista e confira qual desfazer.`;
    api.post.mockRejectedValueOnce({ response: { status: 409, data: { error: MUDOU } } });
    const listagens = () => api.get.mock.calls.filter((x) => String(x[0]).includes(c.rota)).length;
    const antes = listagens();
    await clicar(botao('Desfazer baixa', linha('LUZ')));
    expect(api.post).toHaveBeenCalledWith(`/financeiro/${c.rota}/2/desfazer-baixa`, { ultimo_pagamento_id: 55 });
    await ate(() => toast.error.mock.calls.length > 0);
    expect(toast.error).toHaveBeenLastCalledWith(MUDOU);
    await ate(() => listagens() > antes);
    api.post.mockResolvedValue({ data: {} });
    await clicar(botao('Desfazer baixa', linha('AGUA')));
    expect(api.post).toHaveBeenLastCalledWith(`/financeiro/${c.rota}/1/desfazer-baixa`, { ultimo_pagamento_id: null });
  });

  test('Desfazer baixa e Excluir: pedem confirmacao; a conta com baixa nao chega a pedir a exclusao; a recusa do servidor aparece', async () => {
    await montar(c.rota);
    await ate(() => linha('LUZ'));
    window.confirm = jest.fn(() => false);
    await clicar(botao('Desfazer baixa', linha('LUZ')));
    expect(window.confirm).toHaveBeenCalledWith(`Desfazer a baixa de "LUZ"? A conta volta a ficar em aberto e a ${c.data} é apagada.`);
    expect(api.post).not.toHaveBeenCalled();
    window.confirm = jest.fn(() => true);
    api.post.mockResolvedValue({ data: {} });
    await clicar(botao('Desfazer baixa', linha('LUZ')));
    expect(api.post).toHaveBeenCalledWith(`/financeiro/${c.rota}/2/desfazer-baixa`);
    await ate(() => linha('LUZ'));

    window.confirm.mockClear();
    await clicar(linha('LUZ').querySelector('[title="Excluir"]'));
    expect(toast.error).toHaveBeenLastCalledWith(`Esta conta já está ${c.feita}. Desfaça a baixa antes de excluir.`);
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
    api.delete.mockRejectedValue({ response: { data: { error: 'Conta não encontrada. Atualize a lista.' } } });
    await clicar(linha('ALUGUEL').querySelector('[title="Excluir"]'));
    expect(api.delete).toHaveBeenCalledWith(`/financeiro/${c.rota}/1`);
    expect(toast.error).toHaveBeenLastCalledWith('Conta não encontrada. Atualize a lista.');
  });
});

describe('conta a pagar gerada por nota', () => {
  test('valor e fornecedor travados com o motivo; o vencimento muda e so ele vai', async () => {
    const container = document.createElement('div'); document.body.appendChild(container);
    const root = createRoot(container);
    api.get.mockReset(); api.put.mockReset();
    api.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('/5')
      ? { id: 5, descricao: 'NF 77', fornecedor: 'ACO SA', valor: 321.129, data_vencimento: '2026-12-01', status: 'pendente', de_nota: true, updated_at: null } : [] }));
    api.put.mockResolvedValue({ data: { data_vencimento: HOJE } });
    await act(async () => { root.render(<MemoryRouter initialEntries={['/financeiro/contas-pagar/editar/5']}><Financeiro /></MemoryRouter>); });
    await act(async () => { await pausa(20); });
    const el = (id) => document.getElementById(id);
    expect([el('conta-valor').disabled, el('conta-pessoa').disabled, el('conta-vencimento').disabled]).toEqual([true, true, false]);
    expect(container.textContent).toContain('Conta gerada por nota fiscal: o valor e o fornecedor vêm da nota e não mudam aqui.');
    await act(async () => { container.querySelector('button[type="submit"]').click(); });
    expect(api.put).toHaveBeenCalledWith('/financeiro/contas-pagar/5', { descricao: 'NF 77', categoria: '', observacoes: '', data_vencimento: '2026-12-01', updated_at: null });
    act(() => root.unmount()); container.remove();
  });
});
