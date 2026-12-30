/**
 * Fabrica 1 (Etapa 374) — as telas: hora extra (corrigir e rejeitar), presenca (corrigir), atividade (corrigir e finalizar), a OS da ordem de
 * producao, o historico do item no quadro, a planilha dos relatorios e as datas e situacoes por extenso.
 * O servidor e simulado na fronteira HTTP (`api`) e a planilha na escrita do arquivo; as recusas usam as frases do servidor.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { exportMultipleSheets } from '../../utils/exportExcel';
import { comOGravado, dia, diaEHora, horas, numero, porExtenso } from '../../utils/rotulosFabrica';
import HorasExtras from './HorasExtras';
import ControlePresenca from './ControlePresenca';
import AtividadesColaboradores from './AtividadesColaboradores';
import Producao from './Producao';
import OrdemProducaoFormPage from '../producao/OrdemProducaoFormPage';
import OrdensProducao from '../producao/OrdensProducao';
import RelatoriosProducao from '../producao/RelatoriosProducao';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() },
}));
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn(), exportMultipleSheets: jest.fn() }));
const mockAuth = { user: null };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));

const COMUM = { id: 1, nome: 'COMUM', role: 'usuario' };
const LIDER = { id: 2, nome: 'LIDER', role: 'usuario', admin_modulos: ['operacional'] };
const OUTRO = { id: 3, nome: 'OUTRO', role: 'usuario', admin_modulos: ['compras'] };

test.each([
  ['2026-12-18', '18/12/2026'], ['2026-12-01T00:00:00.000Z', '01/12/2026'], ['2026-12-01 01:00:00', '01/12/2026'], ['', '—'], [null, '—'], ['A COMBINAR', 'A COMBINAR'], ['2026-02-30', '2026-02-30'],
])('dia: %s -> %s, sem andar pelo fuso', (v, esperado) => { expect(dia(v)).toBe(esperado); });
test('hora digitada, instante com fuso, horas e numero da planilha', () => {
  expect([diaEHora('2026-12-18T07:30'), diaEHora('2026-12-18 07:30:00'), diaEHora(null), diaEHora('SEM')]).toEqual(['18/12/2026 07:30', '18/12/2026 07:30', '—', 'SEM']);
  const comFuso = new Date('2026-12-18T10:30:00.000Z');
  expect(diaEHora('2026-12-18T10:30:00.000Z')).toBe(`18/12/2026 ${String(comFuso.getHours()).padStart(2, '0')}:${String(comFuso.getMinutes()).padStart(2, '0')}`);
  expect([horas(2.5), horas(0), horas(null), numero('3.5'), numero(''), numero('x')]).toEqual(['2,5h', '0h', '—', 3.5, null, null]);
});
test.each([['em_uso', 'Em uso'], ['ALTA', 'Alta'], ['ferias', 'Férias'], ['licenca', 'Licença'], ['fabricacao', 'Fabricação'], ['manutencao', 'Manutenção'], ['concluida', 'Concluída'],
  ['pausado', 'Pausado'], ['nao_planejada', 'Não planejada'], [null, '—']])('porExtenso: %s -> %s', (v, esperado) => { expect(porExtenso(v)).toBe(esperado); });
test('comOGravado: acrescenta so quem saiu da lista', () => {
  expect(comOGravado([{ id: 1 }], '1', { nome: 'X' })).toEqual([{ id: 1 }]);
  expect(comOGravado([{ id: 1 }], 7, { nome: 'X' })).toEqual([{ id: 7, nome: 'X' }, { id: 1 }]);
  expect(comOGravado(null, '', {})).toEqual([]);
});

global.IS_REACT_ACT_ENVIRONMENT = true;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

describe('telas', () => {
  let container; let root; let respostas;
  const HE = { id: 9, colaborador_id: 5, colaborador_nome: 'ANA', data: '2026-12-01', horas_extras: 2.5, tipo_hora_extra: 'noturna', valor_total: 100, valor_hora_extra: 40, status: 'pendente', updated_at: 'v1' };
  beforeAll(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  beforeEach(() => {
    mockAuth.user = LIDER;
    for (const m of ['get', 'post', 'put', 'delete']) api[m].mockReset();
    Object.values(toast).forEach((t) => t.mockClear());
    exportMultipleSheets.mockReset();
    api.put.mockResolvedValue({ data: {} }); api.post.mockResolvedValue({ data: {} });
    respostas = {
      '/operacional/colaboradores': [{ id: 6, nome: 'BIA' }],
      '/operacional/ordens-servico': [{ id: 21, numero_os: 'OS-21' }],
      '/operacional/horas-extras': [HE,
        { ...HE, id: 10, colaborador_nome: 'CAIO', status: 'aprovado' },
        { ...HE, id: 11, colaborador_nome: 'DORA', status: 'rejeitado', motivo_rejeicao: 'DIA ERRADO', rejeitador_nome: 'LIDER' }],
      '/operacional/controle-presenca': [{ id: 3, colaborador_id: 5, colaborador_nome: 'ANA', data: '2026-12-01', hora_entrada: '08:15', hora_saida: '17:00', horas_trabalhadas: 8.75, horas_extras: 0.75, status: 'atraso', motivo_ausencia: 'CHUVA', updated_at: 'p1' }],
      '/operacional/atividades-colaboradores': [
        { id: 4, colaborador_id: 5, colaborador_nome: 'ANA', os_id: 20, numero_os: 'OS-20', tipo_atividade: 'fabricacao', descricao: 'BASE', status: 'em_andamento', data_inicio: '2026-12-01T07:30', updated_at: 'a1' },
        { id: 8, colaborador_id: 6, colaborador_nome: 'BIA', tipo_atividade: 'solda', status: 'concluida', data_inicio: '2026-12-01T07:30', updated_at: 'a2' }],
      '/producao/meta': { prioridades: ['baixa', 'alta'], maquinas: [], statusOp: [] },
      '/producao/ops/proximo-numero': { numero_op: 'OP-1' },
      '/requisicoes-material/aux/ordens-servico': [{ id: 21, numero_os: 'OS-21', status: 'em_andamento' }],
      '/operacional/producao/kanban': { etapas: ['Corte'], colaboradores: [], itens: [
        { id: 31, os_id: 21, numero_os: 'OS-21', descricao: 'EIXO', quantidade: 10, etapa_fabricacao: 'Corte', status_item: 'em_andamento', prioridade: 'ALTA', data_prevista: '2026-12-01' },
        { id: 32, os_id: 21, numero_os: 'OS-21', descricao: 'TAMPA', quantidade: 1, etapa_fabricacao: 'Corte', status_item: 'em_andamento' }] },
      '/operacional/producao/item/31/historico': [
        { id: 2, etapa: 'Corte', status: 'em_andamento', percentual_conclusao: 40, quantidade: 3.5, colaborador_nome: 'ANA', usuario_nome: 'LIDER', observacoes: 'SERRA NOVA', created_at: '2026-12-01 15:00:00' },
        { id: 1, etapa: 'Corte', status: 'em_andamento', percentual_conclusao: 0, quantidade: null, colaborador_nome: null, usuario_nome: null, created_at: '2026-11-30 15:00:00' }],
      '/operacional/producao/item/32/historico': [],
    };
    api.get.mockImplementation((url) => (url in respostas ? Promise.resolve({ data: respostas[url] }) : Promise.reject({ response: { status: 500, data: {} } })));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); });

  const ate = async (cond, oque = 'a condicao') => {
    const fim = Date.now() + 3000;
    while (Date.now() < fim && !cond()) await act(async () => { await pausa(10); });
    if (!cond()) throw new Error(`nao chegou: ${oque}\n${document.body.textContent.slice(0, 900)}`);
  };
  const montar = (el, rota = '/') => act(async () => { root.render(<MemoryRouter initialEntries={[rota]}>{el}</MemoryRouter>); });
  const texto = () => document.body.textContent;
  const linha = (nome) => [...container.querySelectorAll('tbody tr')].find((tr) => tr.textContent.includes(nome));
  const botao = (titulo, onde = document.body) => [...onde.querySelectorAll('button')].find((b) => b.title === titulo || b.textContent.trim() === titulo);
  const clicar = (b) => act(async () => { b.click(); });
  const mudar = async (el, valor) => {
    const proto = { SELECT: window.HTMLSelectElement, TEXTAREA: window.HTMLTextAreaElement }[el.tagName] || window.HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, valor);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    });
  };
  const campo = (rotulo) => [...container.querySelectorAll('.form-group')].find((g) => g.querySelector('label')?.textContent.startsWith(rotulo)).querySelector('input, select, textarea');
  const recusa = (error, status = 409) => ({ response: { status, data: { error } } });
  const listagens = (url) => api.get.mock.calls.filter((c) => c[0] === url).length;

  test('[RN-FB.02, 14] hora extra: data e situacao por extenso, o motivo e quem rejeitou, e os botoes so na pendente', async () => {
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    expect([...linha('ANA').querySelectorAll('td')].slice(1, 4).map((c) => c.textContent)).toEqual(['01/12/2026', '2,5h', 'Noturna']);
    expect(linha('ANA').textContent).toContain('Pendente');
    expect(linha('DORA').textContent).toContain('RejeitadoDIA ERRADO (LIDER)');
    expect([...linha('ANA').querySelectorAll('button')].map((b) => b.title)).toEqual(['Aprovar', 'Rejeitar', 'Editar']);
    // Etapa 388 (RN-388.07): a decidida tem so o Reabrir (esta linha dizia "nenhum botao" — valeu ate a 388, B1839)
    for (const n of ['CAIO', 'DORA']) expect([...linha(n).querySelectorAll('button')].map((b) => b.title)).toEqual(['Reabrir']);
  });

  test.each([['quem so tem o modulo', COMUM], ['o administrador de outro modulo', OUTRO]])('[RN-FB.02, RN-379.04] %s nao aprova hora extra (desde a 379) e nao corrige presenca', async (_n, user) => {
    mockAuth.user = user;
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    expect(linha('ANA').textContent).toContain('Pendente');
    expect(linha('ANA').querySelectorAll('button')).toHaveLength(0);
    // Etapa 388 (RN-388.07): reabrir tambem e de quem administra — a decidida fica sem botao (metade positiva: a linha esta la)
    for (const nome of ['CAIO', 'DORA']) expect(linha(nome).querySelectorAll('button')).toHaveLength(0);
    await montar(<ControlePresenca />);
    await ate(() => linha('ANA') && texto().includes('Retorno Almoço'));
    expect(linha('ANA').querySelectorAll('button')).toHaveLength(0);
    expect(texto()).not.toContain('Ações');
  });

  test('[RN-379.05] a hora extra propria (a lista diz) tem o Aprovar travado com o porque; rejeitar e editar continuam', async () => {
    respostas['/operacional/horas-extras'] = [{ ...HE, propria: 1 }, { ...HE, id: 12, colaborador_nome: 'EVA', propria: 0 }];
    await montar(<HorasExtras />);
    await ate(() => linha('ANA') && linha('EVA'));
    const minha = botao('Você não pode aprovar a sua própria hora extra. Peça a outro gestor.', linha('ANA'));
    expect(minha.disabled).toBe(true);
    expect(minha.getAttribute('aria-label')).toBe('Aprovar');
    await clicar(minha);
    expect(api.put).not.toHaveBeenCalled();
    expect([...linha('ANA').querySelectorAll('button')].map((b) => b.title).slice(1)).toEqual(['Rejeitar', 'Editar']);
    const outra = botao('Aprovar', linha('EVA'));
    expect(outra.disabled).toBe(false);
    await clicar(outra);
    expect(api.put).toHaveBeenCalledWith('/operacional/horas-extras/12/aprovar', { updated_at: 'v1' });
  });

  test('[RN-FB.03] rejeitar: sem motivo nao envia; a recusa do servidor fica na janela e a lista se atualiza; dois cliques, um envio', async () => {
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    await clicar(botao('Rejeitar', linha('ANA')));
    const janela = document.querySelector('[data-testid="rejeitar-modal"]');
    expect(janela.textContent).toContain('ANA — 01/12/2026 — 2,5h');
    expect(document.activeElement).toBe(janela.querySelector('textarea'));
    await clicar(botao('Rejeitar', janela));
    expect(janela.querySelector('[role="alert"]').textContent).toBe('Informe o motivo da rejeição.');
    expect(api.put).not.toHaveBeenCalled();
    await mudar(janela.querySelector('textarea'), 'SEM PEDIDO');
    const FRASE = 'Esta hora extra já foi aprovada e não pode ser rejeitada. Atualize a lista.';
    api.put.mockRejectedValueOnce(recusa(FRASE));
    const antes = listagens('/operacional/horas-extras');
    await clicar(botao('Rejeitar', janela));
    await ate(() => janela.querySelector('[role="alert"]')?.textContent === FRASE);
    await ate(() => listagens('/operacional/horas-extras') === antes + 1, 'a lista recarregada');
    let soltar; api.put.mockImplementationOnce(() => new Promise((r) => { soltar = r; }));
    await act(async () => { const b = botao('Rejeitar', janela); b.click(); b.click(); });
    expect(api.put).toHaveBeenCalledTimes(2);
    expect(api.put).toHaveBeenLastCalledWith('/operacional/horas-extras/9/rejeitar', { motivo: 'SEM PEDIDO', updated_at: 'v1' });
    await act(async () => { soltar({ data: {} }); });
    await ate(() => !document.querySelector('[data-testid="rejeitar-modal"]'));
    expect(toast.success).toHaveBeenCalledWith('Hora extra rejeitada');
  });

  test('[RN-FB.04] aprovar manda a versao da tela e mostra a frase do servidor', async () => {
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    api.put.mockRejectedValueOnce(recusa('Esta hora extra foi alterada enquanto estava aberta aqui. Atualize a lista e tente de novo.'));
    await clicar(botao('Aprovar', linha('ANA')));
    expect(api.put).toHaveBeenCalledWith('/operacional/horas-extras/9/aprovar', { updated_at: 'v1' });
    await ate(() => toast.error.mock.calls.length);
    expect(toast.error.mock.calls[0][0]).toMatch(/^Esta hora extra foi alterada/);
  });

  test('[RN-388.07] reabrir: janela com motivo (sem window.confirm); motivo curto nao envia; a recusa fica na janela e a lista se atualiza', async () => {
    const confirmar = jest.spyOn(window, 'confirm').mockImplementation(() => true);
    await montar(<HorasExtras />);
    await ate(() => linha('CAIO'));
    await clicar(botao('Reabrir', linha('CAIO')));
    const janela = document.querySelector('[data-testid="reabrir-modal"]');
    expect(janela.textContent).toContain('Reabrir hora extra');
    expect(janela.textContent).toContain('CAIO — 01/12/2026 — 2,5h');
    expect(janela.textContent).toContain('Ela volta a pendente e precisa ser aprovada ou rejeitada de novo.');
    expect(document.activeElement).toBe(janela.querySelector('textarea'));
    for (const curto of ['', '   ', 'abcd', '  ab  ']) {
      await mudar(janela.querySelector('textarea'), curto);
      await clicar(botao('Reabrir', janela));
      expect(janela.querySelector('[role="alert"]').textContent).toBe('Informe o motivo da reabertura (pelo menos 5 caracteres).');
    }
    expect(api.put).not.toHaveBeenCalled();
    await mudar(janela.querySelector('textarea'), 'APROVADA POR ENGANO');
    const FRASE = 'Esta hora extra está pendente e não precisa ser reaberta. Atualize a lista.';
    api.put.mockRejectedValueOnce(recusa(FRASE));
    const antes = listagens('/operacional/horas-extras');
    await clicar(botao('Reabrir', janela));
    expect(api.put).toHaveBeenCalledWith('/operacional/horas-extras/10/reabrir', { motivo: 'APROVADA POR ENGANO', updated_at: 'v1' });
    await ate(() => janela.querySelector('[role="alert"]')?.textContent === FRASE);
    await ate(() => listagens('/operacional/horas-extras') === antes + 1, 'a lista recarregada');
    await clicar(botao('Reabrir', janela));
    await ate(() => !document.querySelector('[data-testid="reabrir-modal"]'));
    expect(toast.success).toHaveBeenCalledWith('Hora extra reaberta. Ela voltou a pendente.');
    expect(confirmar).not.toHaveBeenCalled();
    confirmar.mockRestore();
  });

  test('[RN-388.07] a recusa do servidor ao reabrir (quem nao administra) aparece na janela; a pendente reaberta mostra o motivo e quem reabriu', async () => {
    respostas['/operacional/horas-extras'] = [
      { ...HE, motivo_reabertura: 'HORAS ERRADAS', reabridor_nome: 'LIDER' },
      { ...HE, id: 13, colaborador_nome: 'EVA', status: 'rejeitado', motivo_rejeicao: 'SEM PEDIDO', motivo_reabertura: 'VELHO', reabridor_nome: 'X' }];
    await montar(<HorasExtras />);
    await ate(() => linha('ANA') && linha('EVA'));
    expect(linha('ANA').textContent).toContain('PendenteReaberta: HORAS ERRADAS (LIDER)');
    expect(linha('EVA').textContent).not.toContain('Reaberta');
    expect(linha('EVA').textContent).toContain('SEM PEDIDO');
    await clicar(botao('Reabrir', linha('EVA')));
    const janela = document.querySelector('[data-testid="reabrir-modal"]');
    await mudar(janela.querySelector('textarea'), 'REJEITADA POR ENGANO');
    const SO = 'Só o administrador do sistema ou do Operacional pode reabrir hora extra.';
    api.put.mockRejectedValueOnce(recusa(SO, 403));
    const antes = listagens('/operacional/horas-extras');
    await clicar(botao('Reabrir', janela));
    await ate(() => janela.querySelector('[role="alert"]')?.textContent === SO);
    expect(listagens('/operacional/horas-extras')).toBe(antes);
    await clicar(botao('Cancelar', janela));
    expect(document.querySelector('[data-testid="reabrir-modal"]')).toBeNull();
  });

  test('[RN-FB.02] editar hora extra: o colaborador inativo continua escolhido e a versao vai junto', async () => {
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    await clicar(botao('Editar', linha('ANA')));
    await ate(() => texto().includes('Editar Hora Extra') && texto().includes('BIA'));
    expect([campo('Colaborador').value, campo('Colaborador').selectedOptions[0].textContent, campo('Data').value, campo('Horas Extras').value]).toEqual(['5', 'ANA', '2026-12-01', '2.5']);
    await mudar(campo('Horas Extras'), '1.25');
    await clicar(botao('Salvar'));
    expect(api.put).toHaveBeenCalledWith('/operacional/horas-extras/9', expect.objectContaining({ colaborador_id: 5, data: '2026-12-01', horas_extras: '1.25', updated_at: 'v1' }));
  });

  // Etapa 384 (RN-384.02): o valor e dado de salario — so quem administra o Operacional ve a coluna e o campo
  test('[RN-384.02] quem administra ve o Valor Total; quem so tem o modulo nao ve a coluna nem o campo Valor por Hora, e nao o manda', async () => {
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).toContain('Valor Total');
    expect(linha('ANA').textContent).toMatch(/R\$\s?100,00/);
    act(() => root.unmount());
    root = createRoot(container);
    mockAuth.user = COMUM;
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).not.toContain('Valor Total');
    expect(linha('ANA').textContent).not.toMatch(/R\$/);
    await clicar(botao('Nova Hora Extra'));
    await ate(() => texto().includes('Nova Hora Extra') && texto().includes('BIA') && container.querySelector('form'));
    expect(texto()).not.toContain('Valor por Hora');
    await mudar(campo('Colaborador'), '6');
    await mudar(campo('Horas Extras'), '2');
    await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toBe('/operacional/horas-extras');
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('valor_hora_extra');
  });

  // Etapa 385 (L1): o valor por hora 0 gravado aparece 0 na edicao (era vazio, e salvar apagava o valor)
  test('[RN-385.02] editar a hora extra de valor 0 mostra 0 no Valor por Hora e manda 0', async () => {
    respostas['/operacional/horas-extras'] = [{ ...HE, valor_hora_extra: 0, valor_total: 0 }];
    await montar(<HorasExtras />);
    await ate(() => linha('ANA'));
    await clicar(botao('Editar', linha('ANA')));
    await ate(() => texto().includes('Editar Hora Extra'));
    expect(campo('Valor por Hora').value).toBe('0');
    await clicar(botao('Salvar'));
    expect(api.put).toHaveBeenCalledWith('/operacional/horas-extras/9', expect.objectContaining({ valor_hora_extra: 0 }));
  });

  test('[RN-FB.05] corrigir presenca: o atraso mostra os horarios gravados e a versao vai junto', async () => {
    await montar(<ControlePresenca />);
    await ate(() => linha('ANA'));
    expect(linha('ANA').textContent).toContain('01/12/2026');
    expect(linha('ANA').textContent).toContain('8,75h0,75hAtraso');
    await clicar(botao('Editar', linha('ANA')));
    await ate(() => texto().includes('Editar Presença'));
    expect([campo('Hora Entrada').value, campo('Hora Saída').value, campo('Motivo do Atraso').value]).toEqual(['08:15', '', 'CHUVA']);
    await mudar(campo('Hora Entrada'), '08:00');
    api.put.mockRejectedValueOnce(recusa('O almoço precisa ficar entre a entrada e a saída.', 400));
    await clicar(botao('Salvar'));
    expect(api.put).toHaveBeenCalledWith('/operacional/controle-presenca/3', expect.objectContaining({ colaborador_id: 5, hora_entrada: '08:00', hora_saida: '17:00', status: 'atraso', updated_at: 'p1' }));
    await ate(() => toast.error.mock.calls.length);
    expect(toast.error).toHaveBeenCalledWith('O almoço precisa ficar entre a entrada e a saída.');
    expect(texto()).toContain('Editar Presença');
  });

  test('[RN-FB.09, 10] atividade: quem tem o modulo corrige a que esta em andamento; finalizar manda so o fim', async () => {
    mockAuth.user = COMUM;
    await montar(<AtividadesColaboradores />);
    await ate(() => linha('BASE'));
    expect(linha('BASE').textContent).toContain('Fabricação');
    expect(linha('BASE').textContent).toContain('Em andamento01/12/2026 07:30');
    expect(linha('BIA').querySelectorAll('button')).toHaveLength(0);
    await clicar(botao('Finalizar', linha('BASE')));
    expect(api.put).toHaveBeenCalledWith('/operacional/atividades-colaboradores/4', { status: 'concluida', data_fim: expect.stringMatching(/Z$/), updated_at: 'a1' });
    await ate(() => linha('BASE'));
    await clicar(botao('Editar', linha('BASE')));
    await ate(() => texto().includes('Editar Atividade') && texto().includes('OS-21'));
    expect([campo('Colaborador').selectedOptions[0].textContent, campo('OS').selectedOptions[0].textContent, campo('Data/Hora').value]).toEqual(['ANA', 'OS-20', '2026-12-01T07:30']);
    await mudar(campo('Colaborador'), '6'); await mudar(campo('OS'), '21'); await mudar(campo('Data/Hora'), '2026-12-01T07:00');
    await clicar(botao('Salvar'));
    expect(api.put).toHaveBeenLastCalledWith('/operacional/atividades-colaboradores/4', expect.objectContaining({ colaborador_id: '6', os_id: '21', data_inicio: '2026-12-01T07:00', updated_at: 'a1' }));
  });

  const opEditada = async (extra) => {
    respostas['/producao/ops/2'] = { numero_op: 'OP-2', produto_descricao: 'AGITADOR', quantidade_planejada: 1, prioridade: 'alta', status: 'planejada', os_id: 20, numero_os: 'OS-20', ...extra };
    await montar(<Routes><Route path="/op/:id" element={<OrdemProducaoFormPage />} /><Route path="*" element={<div />} /></Routes>, '/op/2');
    await ate(() => document.querySelector('#op-os'));
  };
  const opcoes = () => [...document.querySelector('#op-os').options].map((o) => o.textContent);

  test('[RN-FB.13] ordem de producao: a OS vem da lista, a ja encerrada continua escolhida, e da para tirar', async () => {
    await opEditada();
    await ate(() => opcoes().length === 3);
    expect(opcoes()).toEqual(['— Sem OS —', 'OS-20', 'OS-21 (Em andamento)']);
    expect(document.querySelector('#op-os').value).toBe('20');
    expect([...container.querySelectorAll('option')].map((o) => o.textContent)).toContain('Alta');
    await mudar(document.querySelector('#op-os'), '');
    await clicar(botao('Salvar OP'));
    expect(api.put).toHaveBeenCalledWith('/producao/ops/2', expect.objectContaining({ os_id: null, produto_descricao: 'AGITADOR' }));
  });
  test('[RN-FB.13] a OS excluida e identificada, e a lista que falha avisa sem impedir de salvar', async () => {
    delete respostas['/requisicoes-material/aux/ordens-servico'];
    await opEditada({ numero_os: null });
    await ate(() => document.querySelector('[role="alert"]'));
    expect(document.querySelector('[role="alert"]').textContent).toBe('Não foi possível carregar a lista de OS. A ordem pode ser salva assim mesmo.');
    expect(opcoes()).toEqual(['— Sem OS —', 'OS excluída']);
    await clicar(botao('Salvar OP'));
    expect(api.put).toHaveBeenCalledWith('/producao/ops/2', expect.objectContaining({ os_id: 20 }));
  });

  test('[RN-FB.12] quadro: o historico do item com quando, quanto, responsavel e quem registrou; vazio e falha avisam', async () => {
    await montar(<Producao />);
    await ate(() => container.querySelector('.producao-card'));
    const cartao = (d) => [...container.querySelectorAll('.producao-card')].find((c) => c.textContent.includes(d));
    expect(cartao('EIXO').textContent).toContain('01/12/2026');
    expect(cartao('EIXO').querySelector('.producao-card-prio').textContent).toBe('Alta');
    const hist = () => container.querySelector('.producao-historico');
    await clicar(cartao('EIXO'));
    await ate(() => hist() && hist().querySelectorAll('li').length === 2);
    const [novo, velho] = [...hist().querySelectorAll('li')].map((l) => l.textContent);
    expect(novo).toMatch(/^Corte01\/12\/2026 \d\d:00Em andamento · 40% · Quantidade: 3,5Responsável: ANA · Registrado por LIDERSERRA NOVA$/);
    expect(velho).toMatch(/Sem quantidadeResponsável: não informado$/);
    await clicar(botao('Cancelar'));
    await clicar(cartao('TAMPA'));
    await ate(() => hist()?.textContent.includes('Nenhum apontamento registrado neste item.'));
    await clicar(botao('Cancelar'));
    api.get.mockRejectedValueOnce(recusa('x', 500));
    await clicar(cartao('EIXO'));
    await ate(() => hist()?.textContent.includes('Não foi possível carregar o histórico.'));
    await clicar(botao('Tentar de novo'));
    await ate(() => hist().querySelectorAll('li').length === 2);
  });

  test('[RN-FB.15] relatorios: cada visao vira planilha com o periodo no nome e numero como numero; sem dado, avisa', async () => {
    const periodo = { data_inicio: '2026-12-01', data_fim: '2026-12-21' };
    respostas['/producao/relatorios/producao'] = { periodo, porDia: [{ dia: '2026-12-01', produzido: 5, refugo: 0, apontamentos: 2 }], porOp: [{ numero_op: 'OP-1', produto_descricao: 'EIXO', quantidade_planejada: 10, quantidade_produzida: 5, quantidade_refugo: 0, status: 'em_producao' }] };
    respostas['/producao/relatorios/eficiencia'] = { periodo, mediaEficiencia: 50, ops: [{ numero_op: 'OP-1', produto_descricao: 'EIXO', quantidade_planejada: 10, quantidade_produzida: 5, quantidade_refugo: 0, eficiencia_pct: 50 }] };
    respostas['/producao/relatorios/paradas'] = { periodo, porMotivo: [], porMaquina: [{ codigo: 'M1', nome: 'TORNO', ocorrencias: 1, minutos: 12.6 }] };
    await montar(<RelatoriosProducao />);
    await ate(() => linha('01/12/2026') && linha('Em produção'));
    await clicar(botao('Exportar planilha'));
    expect(exportMultipleSheets).toHaveBeenLastCalledWith([
      { name: 'Produção por dia', data: [{ Dia: '01/12/2026', Produzido: 5, Refugo: 0, Apontamentos: 2 }] },
      { name: 'OPs no período', data: [{ OP: 'OP-1', Produto: 'EIXO', Planejado: 10, Produzido: 5, Refugo: 0, Situação: 'Em produção' }] },
    ], 'producao_2026-12-01_a_2026-12-21');
    await clicar(botao('Eficiência'));
    await ate(() => linha('50%'));
    await clicar(botao('Exportar planilha'));
    expect(exportMultipleSheets).toHaveBeenLastCalledWith([{ name: 'Eficiência', data: [{ OP: 'OP-1', Produto: 'EIXO', Planejado: 10, Produzido: 5, Refugo: 0, 'Eficiência (%)': 50 }] }], 'eficiencia_2026-12-01_a_2026-12-21');
    await clicar(botao('Paradas'));
    await ate(() => linha('TORNO'));
    await clicar(botao('Exportar planilha'));
    expect(exportMultipleSheets).toHaveBeenLastCalledWith([{ name: 'Paradas por máquina', data: [{ Código: 'M1', Máquina: 'TORNO', Ocorrências: 1, Minutos: 13 }] }], 'paradas_2026-12-01_a_2026-12-21');
    expect(toast.success).toHaveBeenCalledTimes(3);
    respostas['/producao/relatorios/paradas'] = { periodo, porMotivo: [], porMaquina: [] };
    await clicar(botao('Atualizar'));
    await ate(() => !linha('TORNO') && !botao('Exportar planilha').disabled);
    await clicar(botao('Exportar planilha'));
    expect(toast.info).toHaveBeenCalledWith('Não há dados neste período para exportar.');
    expect(exportMultipleSheets).toHaveBeenCalledTimes(3);
  });

  test('[RN-FB.14] ordens de producao: a previsao no dia gravado e a prioridade por extenso', async () => {
    respostas['/producao/ops'] = [{ id: 2, numero_op: 'OP-2', produto_descricao: 'X', prioridade: 'urgente', status: 'em_producao', data_prevista_fim: '2026-12-01' }, { id: 3, numero_op: 'OP-3', produto_descricao: 'Y', prioridade: 'baixa', status: 'planejada', data_prevista_fim: null }];
    await montar(<OrdensProducao />);
    await ate(() => linha('OP-2'));
    expect(linha('OP-2').textContent).toContain('UrgenteEm produção01/12/2026');
    expect(linha('OP-3').textContent).toContain('BaixaPlanejada—');
  });
});
