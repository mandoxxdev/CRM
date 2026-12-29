/**
 * Financeiro 3 (Etapa 378; RN-F3.xx) — a baixa em parte na tela: quanto falta na lista, a janela com valor, juros e desconto, os pagamentos
 * lancados com Desfazer, o Desfazer baixa do ultimo, a exclusao barrada e o formulario travado na parcial.
 * O servidor e simulado na fronteira HTTP (`api`); as frases sao as de server/services/financeiro/contas.js.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import Financeiro from './Financeiro';
import { hojeLocalISO } from '../utils/dataLocal';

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
const txt = (n) => (n ? n.textContent.replace(/\s/g, ' ') : '');

const CASOS = [
  { rota: 'contas-pagar', pessoa: 'fornecedor', acao: 'Pagar', quitado: 'pago', lanc: 'pagamento', Lanc: 'Pagamento', verbo: 'pagar', total: 'Total pago', cartao: 'Pago', cartaoAberto: 'Pendente' },
  { rota: 'contas-receber', pessoa: 'cliente', acao: 'Receber', quitado: 'recebido', lanc: 'recebimento', Lanc: 'Recebimento', verbo: 'receber', total: 'Total recebido', cartao: 'Recebido', cartaoAberto: 'A Receber' },
];

describe.each(CASOS)('$rota', (c) => {
  let container; let root; let lista;
  const conta = (extra) => ({
    id: 1, descricao: 'OBRA', [c.pessoa]: 'FULANO', valor: 1000, data_vencimento: '2099-12-01', status: 'parcial', situacao: 'parcial',
    pago: 400, falta: 600, juros: 0, desconto: 0, valor_pago: 400, pagamentos_qtd: 2, updated_at: 'v1', de_nota: false, ...extra,
  });
  const PAGAMENTOS = [
    { id: 7, data: '2026-11-20', principal: 300, juros: 10, desconto: 0, valor_pago: 310, usuario_nome: 'Ana' },
    { id: 8, data: '2026-12-01', principal: 100, juros: 0, desconto: 0, valor_pago: 100, usuario_nome: 'Bia' },
  ];
  beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
  beforeEach(() => {
    lista = [conta(), conta({ id: 2, descricao: 'LUZ', valor: 50, status: 'pendente', situacao: 'vencido', pago: 0, falta: 50, valor_pago: 0, pagamentos_qtd: 0 }),
      conta({ id: 3, descricao: 'QUITADA', valor: 20, status: c.quitado, situacao: c.quitado, pago: 20, falta: 0, valor_pago: 20, pagamentos_qtd: 1 })];
    for (const m of ['get', 'post', 'put', 'delete']) api[m].mockReset();
    Object.values(toast).forEach((t) => t.mockClear());
    window.confirm = jest.fn(() => true);
    api.get.mockImplementation((url) => {
      if (url === `/financeiro/${c.rota}`) return Promise.resolve({ data: lista });
      if (url === `/financeiro/${c.rota}/sugestoes`) return Promise.resolve({ data: { nomes: [], categorias: [] } });
      if (url === `/financeiro/${c.rota}/1`) return Promise.resolve({ data: { ...lista[0], pagamentos: PAGAMENTOS } });
      return Promise.resolve({ data: [] });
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
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(alvo, valor);
    alvo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const botao = (texto, onde = document) => [...onde.querySelectorAll('button, a')].find((b) => b.textContent.trim() === texto);
  const clicar = async (alvo) => act(async () => { alvo.click(); });
  const linha = (d) => [...container.querySelectorAll('tbody tr')].find((l) => l.textContent.includes(d));
  const erro = () => { const e = document.querySelector('[role="alert"]'); return e && e.textContent; };
  const modal = () => document.querySelector('[data-testid="baixa-modal"]');
  const cartao = (rotulo) => txt([...container.querySelectorAll('.summary-card')].find((x) => x.querySelector('.summary-label').textContent === rotulo).querySelector('.summary-value'));

  test('[RN-F3.01] a lista: a parcial mostra quanto falta, tem Pagar e Desfazer baixa; os cartoes somam o que falta e o que ja foi pago', async () => {
    await montar(c.rota);
    await ate(() => linha('OBRA'));
    expect(txt(linha('OBRA').querySelector('.conta-falta'))).toBe('falta R$ 600,00');
    expect(linha('LUZ').querySelector('.conta-falta')).toBeNull();
    expect(linha('QUITADA').querySelector('.conta-falta')).toBeNull();
    expect([Boolean(botao(c.acao, linha('OBRA'))), Boolean(botao('Desfazer baixa', linha('OBRA')))]).toEqual([true, true]);
    expect([Boolean(botao(c.acao, linha('LUZ'))), Boolean(botao('Desfazer baixa', linha('LUZ')))]).toEqual([true, false]);
    // botao com texto fica fora do quadrado de 30px da coluna de acoes (encavalados, o clique em Pagar caia no Desfazer baixa)
    expect([botao(c.acao, linha('OBRA')), botao('Desfazer baixa', linha('OBRA'))].map((b) => b.classList.contains('btn-acao-texto'))).toEqual([true, true]);
    expect([cartao(c.cartaoAberto), cartao(c.cartao), cartao('Vencido')]).toEqual(['R$ 600,00', 'R$ 420,00', 'R$ 50,00']);
  });

  test('[RN-F3.02/03/04] a janela: o valor vem com o que falta; passar dele e recusado na tela; juros e desconto entram no total e no pedido', async () => {
    await montar(c.rota);
    await ate(() => linha('OBRA'));
    await clicar(botao(c.acao, linha('OBRA')));
    expect(el('baixa-valor').value).toBe('600,00');
    expect(txt(document.querySelector('[data-testid="baixa-falta"]'))).toBe(`Falta ${c.verbo}: R$ 600,00`);
    await digitar(el('baixa-valor'), '600,01');
    await clicar(botao(c.acao, modal()));
    expect(erro()).toBe(`O valor passa do que falta ${c.verbo}: R$ 600,00.`);
    await digitar(el('baixa-valor'), '0');
    await clicar(botao(c.acao, modal()));
    expect(erro()).toBe(`Informe o valor do ${c.lanc}, maior que zero.`);
    await digitar(el('baixa-valor'), '200');
    await digitar(el('baixa-juros'), 'abc');
    await clicar(botao(c.acao, modal()));
    expect(erro()).toBe('Informe os juros ou a multa em reais, como 12,50.');
    await digitar(el('baixa-juros'), '10');
    await digitar(el('baixa-desconto'), '210,01');
    await clicar(botao(c.acao, modal()));
    expect(erro()).toBe('O desconto não pode ser maior que o valor mais os juros.');
    expect(api.post).not.toHaveBeenCalled();
    await digitar(el('baixa-desconto'), '5');
    expect(txt(document.querySelector('[data-testid="baixa-total"]'))).toBe(`${c.total}: R$ 205,00`);
    api.post.mockResolvedValue({ data: conta({ pago: 600, falta: 400 }) });
    await clicar(botao(c.acao, modal()));
    expect(api.post).toHaveBeenCalledWith(`/financeiro/${c.rota}/1/baixa`, { data: HOJE, updated_at: 'v1', valor: 200, juros: 10, desconto: 5 });
    await ate(() => !modal());
    expect(toast.success).toHaveBeenCalledWith(`${c.Lanc} lançado. Falta ${c.verbo} R$ 400,00.`);
  });

  test('[RN-F3.02] sem mexer no valor, o pedido vai sem ele (o servidor paga o que falta) e a conta quitada avisa como antes', async () => {
    await montar(c.rota);
    await ate(() => linha('OBRA'));
    await clicar(botao(c.acao, linha('OBRA')));
    api.post.mockResolvedValue({ data: conta({ status: c.quitado, pago: 1000, falta: 0 }) });
    await clicar(botao(c.acao, modal()));
    expect(api.post).toHaveBeenCalledWith(`/financeiro/${c.rota}/1/baixa`, { data: HOJE, updated_at: 'v1' });
    await ate(() => !modal());
    expect(toast.success).toHaveBeenCalledWith(`Conta marcada como ${c.quitado === 'pago' ? 'paga' : 'recebida'}.`);
  });

  test('[RN-F3.09] a janela lista os pagamentos lancados; Desfazer em qualquer um pede confirmacao e chama a rota dele', async () => {
    await montar(c.rota);
    await ate(() => linha('OBRA'));
    await clicar(botao(c.acao, linha('OBRA')));
    await ate(() => document.querySelector('[data-testid="baixa-pagamentos"]'));
    expect(document.querySelector('[data-testid="baixa-pagamentos"]').parentElement.classList.contains('baixa-pagamentos-rolagem')).toBe(true);
    const linhas = [...document.querySelectorAll('[data-testid="baixa-pagamentos"] tbody tr')];
    expect(linhas.map((l) => txt(l))).toEqual(['20/11/2026R$ 300,00R$ 10,00-R$ 310,00AnaDesfazer', '01/12/2026R$ 100,00--R$ 100,00BiaDesfazer']);
    window.confirm = jest.fn(() => false);
    await clicar(botao('Desfazer', linhas[0]));
    expect(window.confirm).toHaveBeenCalledWith(`Desfazer o ${c.lanc} de R$ 300,00 de 20/11/2026?`);
    expect(api.delete).not.toHaveBeenCalled();
    window.confirm = jest.fn(() => true);
    api.delete.mockResolvedValue({ data: {} });
    await clicar(botao('Desfazer', linhas[0]));
    expect(api.delete).toHaveBeenCalledWith(`/financeiro/${c.rota}/1/pagamentos/7`);
    await ate(() => !modal());
    expect(toast.success).toHaveBeenCalledWith(`${c.Lanc} desfeito.`);
  });

  test('[RN-F3.08/09] Desfazer baixa da lista: o ultimo, com a pergunta certa; Excluir a parcial e barrado sem perguntar', async () => {
    await montar(c.rota);
    await ate(() => linha('OBRA'));
    window.confirm = jest.fn(() => false);
    await clicar(botao('Desfazer baixa', linha('OBRA')));
    expect(window.confirm).toHaveBeenLastCalledWith(`Desfazer o último ${c.lanc} de "OBRA"? Os outros continuam lançados.`);
    await clicar(botao('Desfazer baixa', linha('QUITADA')));
    expect(window.confirm).toHaveBeenLastCalledWith(expect.stringMatching(/^Desfazer a baixa de "QUITADA"\? A conta volta a ficar em aberto/));
    expect(api.post).not.toHaveBeenCalled();
    window.confirm.mockClear();
    await clicar(linha('OBRA').querySelector('[title="Excluir"]'));
    expect(toast.error).toHaveBeenLastCalledWith(`Esta conta já tem ${c.lanc} lançado. Desfaça os ${c.lanc}s antes de excluir.`);
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  test('[RN-F3.08] o formulario da parcial: valor e vencimento travados, com o motivo', async () => {
    await montar(`${c.rota}/editar/1`);
    await ate(() => el('conta-valor'));
    expect([el('conta-valor').disabled, el('conta-vencimento').disabled, el('conta-descricao').disabled]).toEqual([true, true, false]);
    expect(container.textContent).toContain(`Esta conta já tem ${c.lanc} lançado. Para mudar o valor ou o vencimento, desfaça os ${c.lanc}s na janela ${c.acao}.`);
  });
});
