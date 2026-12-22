/**
 * Financeiro 2 (Etapa 373) — os formularios do fluxo de caixa e dos bancos, a tela de Relatorios e as planilhas, pelas rotas da tela.
 * O servidor e simulado na fronteira HTTP (`api`) e a planilha na escrita do arquivo; as recusas usam as frases do servidor.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import Financeiro from './Financeiro';
import { exportToExcel, exportMultipleSheets } from '../utils/exportExcel';
import { hojeLocalISO } from '../utils/dataLocal';
import { lerSaldoBR } from '../utils/moeda';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../utils/exportExcel', () => ({ exportToExcel: jest.fn(), exportMultipleSheets: jest.fn() }));

global.IS_REACT_ACT_ENVIRONMENT = true;
global.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; // os graficos do painel
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const HOJE = hojeLocalISO();

test.each([
  ['-1.500,00', -1500], ['- R$ 10,5', -10.5], ['R$ -10', -10], ['−7', -7], ['-0', 0], ['0,00', 0], ['1.500', 1500], ['--5', null], ['-', null], ['5-', null], ['-abc', null], ['', null],
])('lerSaldoBR: %s -> %s', (texto, esperado) => { expect(lerSaldoBR(texto)).toBe(esperado); });

describe('telas', () => {
  let container; let root; let respostas;
  beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });
  beforeEach(() => {
    for (const m of ['get', 'post', 'put', 'delete']) api[m].mockReset();
    Object.values(toast).forEach((t) => t.mockClear());
    exportToExcel.mockClear(); exportMultipleSheets.mockClear();
    respostas = {
      '/financeiro/fluxo-caixa': [
        { id: 1, data: '2026-12-10', descricao: 'SUCATA', tipo: 'entrada', valor: 350.5, categoria: 'OUTRAS', observacoes: 'OBS', updated_at: 'v1' },
        { id: 2, data: '2026-12-09', descricao: 'TARIFA', tipo: 'saida', valor: 20, categoria: null, observacoes: null, updated_at: 'v1' },
      ],
      '/financeiro/fluxo-caixa/sugestoes': { categorias: ['OUTRAS'] },
      '/financeiro/bancos': [{ id: 5, nome: 'PRINCIPAL', banco: 'BANCO X', agencia: '1', conta: '2', saldo: -1250.75, tipo: null, updated_at: 'v9' }],
    };
    respostas['/financeiro/fluxo-caixa/1'] = respostas['/financeiro/fluxo-caixa'][0];
    respostas['/financeiro/bancos/5'] = respostas['/financeiro/bancos'][0];
    api.get.mockImplementation((url) => (url in respostas ? Promise.resolve({ data: respostas[url] })
      : Promise.reject({ response: { status: 404, data: { error: 'Lançamento não encontrado. Atualize a lista.' } } })));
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
  const montar = (caminho) => act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/financeiro/${caminho}`]}>
        <Routes>
          <Route path="/financeiro">
            <Route path="*" element={<Financeiro />} />
            {['fluxo-caixa', 'bancos', 'relatorios', 'dashboard'].map((p) => <Route key={p} path={p} element={<Financeiro />} />)}
          </Route>
        </Routes>
      </MemoryRouter>,
    );
  });
  const el = (id) => document.getElementById(id);
  const digitar = (alvo, valor) => act(async () => {
    const proto = { TEXTAREA: window.HTMLTextAreaElement, SELECT: window.HTMLSelectElement }[alvo.tagName] || window.HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(alvo, valor);
    alvo.dispatchEvent(new Event(alvo.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  const botao = (texto) => [...container.querySelectorAll('button, a')].find((b) => b.textContent.trim() === texto);
  const clicar = (alvo) => act(async () => { alvo.click(); });
  const erro = () => { const e = container.querySelector('[role="alert"]'); return e && e.textContent; };
  const texto = () => container.textContent.replace(/\s/g, ' ');

  test('fluxo: Novo Lançamento abre com a data de hoje, recusa campo a campo, salva em numero uma vez so e volta a lista', async () => {
    await montar('fluxo-caixa');
    await ate(() => texto().includes('SUCATA'));
    await clicar(botao('Novo Lançamento'));
    await ate(() => el('caixa-descricao'));
    expect(el('caixa-data').value).toBe(HOJE);
    await ate(() => container.querySelectorAll('#caixa-categoria-opcoes option').length === 1);
    const salvar = () => clicar(botao('Salvar'));
    await salvar(); expect(erro()).toBe('Informe a descrição do lançamento.');
    await digitar(el('caixa-descricao'), ' FRETE ');
    await salvar(); expect(erro()).toBe('Escolha o tipo: entrada ou saída.');
    await digitar(el('caixa-tipo'), 'saida');
    await salvar(); expect(erro()).toBe('Informe um valor maior que zero.');
    await digitar(el('caixa-valor'), '0,00');
    await salvar(); expect(erro()).toBe('Informe um valor maior que zero.');
    await digitar(el('caixa-valor'), '-5');
    await salvar(); expect(erro()).toBe('Valor inválido. Digite como 1.500,00.');
    await digitar(el('caixa-valor'), '1.234,5');
    await digitar(el('caixa-data'), '2020-01-01');
    expect(api.post).not.toHaveBeenCalled();
    let soltar;
    api.post.mockImplementation(() => new Promise((r) => { soltar = () => r({ data: { id: 9, data: '2020-01-01' } }); }));
    await act(async () => { const b = botao('Salvar'); b.click(); b.click(); });
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/financeiro/fluxo-caixa', { data: '2020-01-01', descricao: 'FRETE', tipo: 'saida', valor: 1234.5, categoria: '', observacoes: '' });
    await act(async () => { soltar(); });
    await ate(() => texto().includes('SUCATA'));
    expect(toast.success).toHaveBeenCalledWith('Lançamento criado.');
    expect(toast.info).toHaveBeenCalledWith('A data é anterior ao período escolhido. Para ver o lançamento na lista, mude o período para "Todos".');
  });

  test('fluxo: Editar abre preenchido, manda a versao que abriu, e a recusa do servidor fica no formulario', async () => {
    await montar('fluxo-caixa');
    await ate(() => texto().includes('SUCATA'));
    await clicar(container.querySelector('a[href="/financeiro/fluxo-caixa/editar/1"]'));
    await ate(() => el('caixa-descricao'));
    expect(['data', 'descricao', 'tipo', 'valor', 'categoria', 'observacoes'].map((c) => el(`caixa-${c}`).value)).toEqual(['2026-12-10', 'SUCATA', 'entrada', '350,50', 'OUTRAS', 'OBS']);
    api.put.mockRejectedValueOnce({ response: { status: 409, data: { error: 'Este lançamento foi alterado.' } } });
    await digitar(el('caixa-valor'), '400');
    await clicar(botao('Salvar'));
    await ate(() => erro() === 'Este lançamento foi alterado.');
    expect(el('caixa-valor').value).toBe('400');
    expect(api.put.mock.calls[0]).toEqual(['/financeiro/fluxo-caixa/1', { data: '2026-12-10', descricao: 'SUCATA', tipo: 'entrada', valor: 400, categoria: 'OUTRAS', observacoes: 'OBS', updated_at: 'v1' }]);
    api.put.mockResolvedValueOnce({ data: { id: 1, data: '2099-01-01' } });
    await clicar(botao('Salvar')); // depois da recusa, da para tentar de novo
    await ate(() => toast.success.mock.calls.length === 1);
    expect(toast.success).toHaveBeenCalledWith('Lançamento alterado.');
  });

  test('banco: o saldo negativo aparece e e salvo; sem saldo, recusa; o endereco de um que nao existe mostra o motivo', async () => {
    await montar('bancos/editar/5');
    await ate(() => el('caixa-saldo'));
    expect(el('caixa-saldo').value).toBe('-1.250,75');
    await digitar(el('caixa-saldo'), ' ');
    await clicar(botao('Salvar'));
    expect(erro()).toBe('Informe o saldo (0,00 se a conta estiver zerada).');
    await digitar(el('caixa-saldo'), '-2.000');
    api.put.mockResolvedValue({ data: { id: 5 } });
    await clicar(botao('Salvar'));
    expect(api.put.mock.calls[0]).toEqual(['/financeiro/bancos/5', { nome: 'PRINCIPAL', banco: 'BANCO X', agencia: '1', conta: '2', tipo: '', saldo: -2000, updated_at: 'v9' }]);
    await ate(() => botao('Nova Conta Bancária'));
    expect(toast.success).toHaveBeenCalledWith('Conta bancária alterada.');
    expect(toast.info).not.toHaveBeenCalled();
  });

  test('banco novo com saldo zero vale; endereco de lancamento que nao existe mostra a frase do servidor', async () => {
    await montar('bancos/novo');
    await ate(() => el('caixa-nome'));
    await digitar(el('caixa-nome'), 'COFRE');
    await digitar(el('caixa-saldo'), '0');
    api.post.mockResolvedValue({ data: { id: 6 } });
    await clicar(botao('Salvar'));
    expect(api.post.mock.calls[0]).toEqual(['/financeiro/bancos', { nome: 'COFRE', banco: '', agencia: '', conta: '', tipo: '', saldo: 0 }]);
    act(() => root.unmount());
    root = createRoot(container);
    await montar('fluxo-caixa/editar/999');
    await ate(() => erro() === 'Lançamento não encontrado. Atualize a lista.');
    expect(el('caixa-descricao')).toBeNull();
  });

  test('fluxo: Exportar Excel leva o que esta na lista, com entrada e saida em numero; lista vazia nao gera arquivo', async () => {
    await montar('fluxo-caixa');
    await ate(() => texto().includes('SUCATA'));
    await clicar(botao('Exportar Excel'));
    expect(exportToExcel.mock.calls[0]).toEqual([[
      { Data: '10/12/2026', 'Descrição': 'SUCATA', Categoria: 'OUTRAS', Entrada: 350.5, 'Saída': '', 'Observações': 'OBS' },
      { Data: '09/12/2026', 'Descrição': 'TARIFA', Categoria: '', Entrada: '', 'Saída': 20, 'Observações': '' },
    ], 'fluxo_caixa', 'fluxo_caixa']);
    respostas['/financeiro/fluxo-caixa'] = [];
    act(() => root.unmount());
    root = createRoot(container);
    await montar('fluxo-caixa');
    await ate(() => texto().includes('Nenhum registro encontrado'));
    await clicar(botao('Exportar Excel'));
    expect(exportToExcel).toHaveBeenCalledTimes(1);
    expect(toast.info).toHaveBeenCalledWith('Não há lançamentos para exportar no período escolhido.');
  });

  const RELATORIO = {
    hoje: '2026-12-14', situacao: 'aberto', agrupar: 'pessoa', totais: { quantidade: 2, total: 130, vencidas: 100, a_vencer: 30, baixadas: 0, canceladas: 0 },
    grupos: [
      { nome: 'ACO SA', quantidade: 1, total: 100, contas: [{ id: 1, descricao: 'NF 1', pessoa: 'ACO SA', valor: 100, data_vencimento: '2026-12-01', data_baixa: null, categoria: 'MATERIAL', classe: 'vencida' }] },
      { nome: 'LUZ', quantidade: 1, total: 30, contas: [{ id: 2, descricao: 'CONTA DE LUZ', pessoa: 'LUZ', valor: 30, data_vencimento: null, data_baixa: null, categoria: null, classe: 'a_vencer' }] },
    ],
  };

  test('relatorio: grupos com subtotal que abrem, totais, filtros no pedido e a planilha com resumo e contas', async () => {
    respostas['/financeiro/relatorios/contas-pagar'] = RELATORIO;
    await montar('relatorios');
    await ate(() => texto().includes('ACO SA'));
    expect(api.get.mock.calls.filter(([u]) => u !== '/financeiro/relatorios/contas-pagar')).toEqual([]);
    expect(api.get.mock.calls[0][1]).toEqual({ params: { agrupar: 'pessoa', situacao: 'aberto', de: '', ate: '' } });
    expect([...container.querySelectorAll('.summary-card')].map((c) => c.textContent.replace(/\s/g, ' '))).toEqual(['Total (2 contas)R$ 130,00', 'VencidasR$ 100,00', 'A vencerR$ 30,00']);
    expect(texto()).not.toContain('NF 1');
    const titulo = container.querySelector('.relatorio-grupo-titulo');
    expect(titulo.textContent.replace(/\s/g, ' ')).toBe('ACO SA1 contaR$ 100,00');
    await clicar(titulo);
    expect([...container.querySelectorAll('tbody td')].map((d) => d.textContent.replace(/\s/g, ' '))).toEqual(['NF 1', 'ACO SA', '01/12/2026', 'MATERIAL', 'vencida', 'R$ 100,00']);
    await clicar(botao('Exportar Excel'));
    const [folhas, nome] = exportMultipleSheets.mock.calls[0];
    expect(nome).toBe('relatorio_contas_pagar_2026-12-14');
    expect(folhas[0]).toEqual({ name: 'Resumo', data: [{ Grupo: 'ACO SA', Contas: 1, Total: 100 }, { Grupo: 'LUZ', Contas: 1, Total: 30 }, { Grupo: 'TOTAL', Contas: 2, Total: 130 }] });
    expect(folhas[1].data[1]).toEqual({ Grupo: 'LUZ', 'Descrição': 'CONTA DE LUZ', Fornecedor: 'LUZ', Vencimento: '', Categoria: '', 'Situação': 'A vencer', 'Data do pagamento': '', Valor: 30,
      // Etapa 378: sem os campos novos (servidor antigo), a em aberto deve o valor todo
      Pago: 0, 'Juros/multa': 0, Desconto: 0, 'Total pago': 0, Falta: 30 });

    await digitar(el('rel-agrupar'), 'vencimento');
    await digitar(el('rel-de'), '2026-12-01');
    expect(api.get.mock.calls.at(-1)).toEqual(['/financeiro/relatorios/contas-pagar', { params: { agrupar: 'vencimento', situacao: 'aberto', de: '2026-12-01', ate: '' } }]);
  });

  test('relatorio: a resposta do filtro ja trocado nao cobre a nova; a recusa aparece e a planilha fica travada', async () => {
    const pendentes = [];
    api.get.mockImplementation((url, opcoes) => new Promise((ok, falha) => { pendentes.push({ url, opcoes, ok, falha }); }));
    await montar('relatorios');
    expect(botao('Exportar Excel').disabled).toBe(true);
    await digitar(el('rel-tipo'), 'contas-receber');
    expect(el('rel-agrupar').textContent).toContain('Cliente');
    expect(pendentes.map((p) => p.url)).toEqual(['/financeiro/relatorios/contas-pagar', '/financeiro/relatorios/contas-receber']);
    await act(async () => { pendentes[1].ok({ data: { ...RELATORIO, grupos: [{ ...RELATORIO.grupos[0], nome: 'CLIENTE NOVO' }] } }); });
    await act(async () => { pendentes[0].ok({ data: RELATORIO }); });
    expect(texto()).toContain('CLIENTE NOVO');
    expect(texto()).not.toContain('ACO SA');
    await digitar(el('rel-situacao'), 'vencidas');
    await act(async () => { pendentes[2].falha({ response: { data: { error: 'Situação inválida.' } } }); });
    expect(erro()).toBe('Situação inválida.');
    expect(texto()).not.toContain('CLIENTE NOVO');
    expect(botao('Exportar Excel').disabled).toBe(true);
  });

  // Etapa 380 (RN-F4.06): o relatorio pelo dia do pagamento — tipo proprio, periodo do mes corrente, sem situacao, linhas por pagamento
  const PAGAMENTOS = {
    hoje: '2026-12-14', agrupar: 'dia', de: '2026-12-01', ate: '2026-12-31',
    totais: { quantidade: 2, principal: 1100, juros: 12.5, desconto: 2.5, valor_pago: 1110 },
    grupos: [
      { nome: '03/12/2026', quantidade: 1, total: 500, pagamentos: [{ id: null, conta_id: 2, dia: '2026-12-03', descricao: 'NF 2', pessoa: 'ACO SA', categoria: 'FIXAS', principal: 500, juros: 0, desconto: 0, valor_pago: 500, antiga: true }] },
      { nome: '05/12/2026', quantidade: 1, total: 610, pagamentos: [{ id: 7, conta_id: 1, dia: '2026-12-05', descricao: 'NF 1', pessoa: 'BETA', categoria: null, principal: 600, juros: 12.5, desconto: 2.5, valor_pago: 610, antiga: false }] },
    ],
  };
  test('relatorio pelo dia do pagamento: periodo do mes no pedido, sem situacao, cartoes, linha por pagamento e a planilha', async () => {
    respostas['/financeiro/relatorios/contas-pagar'] = RELATORIO;
    respostas['/financeiro/relatorios/pagamentos-pagar'] = PAGAMENTOS;
    await montar('relatorios');
    await ate(() => texto().includes('ACO SA'));
    expect([...el('rel-tipo').options].map((o) => o.textContent)).toEqual(['Contas a pagar', 'Contas a receber', 'Pagamentos do período', 'Recebimentos do período']);
    await digitar(el('rel-tipo'), 'pagamentos-pagar');
    await ate(() => texto().includes('03/12/2026'));
    expect(api.get.mock.calls.at(-1)).toEqual(['/financeiro/relatorios/pagamentos-pagar', { params: { agrupar: 'dia', de: `${HOJE.slice(0, 8)}01`, ate: HOJE } }]);
    expect(el('rel-situacao')).toBeNull();
    expect([...el('rel-agrupar').options].map((o) => o.textContent)).toEqual(['Dia', 'Fornecedor', 'Categoria']);
    expect(container.querySelector('label[for="rel-de"]').textContent).toBe('Data do pagamento de');
    expect(texto()).toContain('Conta paga antes da baixa em parte entra como um pagamento do valor todo, no dia da baixa (sem essa data, no vencimento).');
    expect([...container.querySelectorAll('.summary-card')].map((c) => c.textContent.replace(/\s/g, ' '))).toEqual(
      ['Total pago (2 pagamentos)R$ 1.110,00', 'PrincipalR$ 1.100,00', 'Juros/multaR$ 12,50', 'DescontoR$ 2,50']);
    const titulos = [...container.querySelectorAll('.relatorio-grupo-titulo')];
    expect(titulos[1].textContent.replace(/\s/g, ' ')).toBe('05/12/20261 pagamentoR$ 610,00');
    await clicar(titulos[1]);
    expect([...container.querySelectorAll('tbody td')].map((d) => d.textContent.replace(/\s/g, ' '))).toEqual(
      ['05/12/2026', 'NF 1', 'BETA', '-', 'R$ 600,00', 'R$ 12,50', 'R$ 2,50', 'R$ 610,00']);
    await clicar(botao('Exportar Excel'));
    const [folhas, nome] = exportMultipleSheets.mock.calls[0];
    expect(nome).toBe('relatorio_pagamentos_2026-12-01_a_2026-12-31');
    expect(folhas[0]).toEqual({ name: 'Resumo', data: [{ Grupo: '03/12/2026', Pagamentos: 1, Total: 500 }, { Grupo: '05/12/2026', Pagamentos: 1, Total: 610 }, { Grupo: 'TOTAL', Pagamentos: 2, Total: 1110 }] });
    expect(folhas[1].name).toBe('Pagamentos');
    expect(folhas[1].data[1]).toEqual({ Grupo: '05/12/2026', 'Data do pagamento': '05/12/2026', 'Descrição': 'NF 1', Fornecedor: 'BETA', Categoria: '', Principal: 600, 'Juros/multa': 12.5, Desconto: 2.5, 'Total pago': 610 });
    await digitar(el('rel-agrupar'), 'pessoa');
    expect(api.get.mock.calls.at(-1)[1]).toEqual({ params: { agrupar: 'pessoa', de: `${HOJE.slice(0, 8)}01`, ate: HOJE } });
    // volta para contas: os filtros das contas continuam os dela
    await digitar(el('rel-tipo'), 'contas-pagar');
    await ate(() => el('rel-situacao'));
    expect(api.get.mock.calls.at(-1)).toEqual(['/financeiro/relatorios/contas-pagar', { params: { agrupar: 'pessoa', situacao: 'aberto', de: '', ate: '' } }]);
  });

  test('painel: Exportar Relatório gera a planilha do mes escolhido', async () => {
    respostas['/financeiro/dashboard'] = {
      receitaMensal: 10, despesasMensal: 4, lucroLiquido: 6, receitaVariacao: 0, despesasVariacao: 0, lucroVariacao: 0, contasReceber: { total: 1 }, contasPagar: { total: 2 }, saldoBancario: -3,
      chartReceitasDespesas: [{ mes: '01', nome: 'Jan', receita: 1, despesa: 2 }], chartSaldo: [], chartCategorias: [{ nome: 'FIXAS', valor: 4, percentual: 100 }], mes: 11, ano: 2026,
    };
    await montar('dashboard');
    await ate(() => botao('Exportar Relatório'));
    await clicar(botao('Exportar Relatório'));
    const [folhas, nome] = exportMultipleSheets.mock.calls[0];
    expect(nome).toBe('painel_financeiro_2026-11');
    expect(folhas[0].data[0]).toEqual({ Indicador: 'Receita de Novembro de 2026', Valor: 10 });
    expect(folhas[0].data.at(-1)).toEqual({ Indicador: 'Saldo bancário (hoje)', Valor: -3 });
    expect(folhas[1]).toEqual({ name: 'Meses de 2026', data: [{ 'Mês': 'Jan', Receita: 1, Despesa: 2 }] });
    expect(folhas[2].data).toEqual([{ Categoria: 'FIXAS', Valor: 4 }]);
    expect(toast.info).not.toHaveBeenCalled();
  });
});
