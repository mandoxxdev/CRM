/**
 * Etapa 377 (Almoxarifado 1, itens 1 e 2; D (353) 3; RN-377.01 a .05; B1862 a B1865) — os filtros das listas pela tela: o que cada campo
 * manda ao servidor, o periodo invertido (aviso, sem buscar), o ano pela metade (nao busca), a lista vazia que diz "com esses filtros" e o
 * Limpar. Mock so na fronteira HTTP.
 */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import api from '../../services/api';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import DevolucoesAlmoxarifado from './DevolucoesAlmoxarifado';
import HistoricoInspecoes from './HistoricoInspecoes';
import RemessasTerceirosAlmoxarifado from './RemessasTerceirosAlmoxarifado';

jest.mock('../../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({ perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false }),
}));

jest.setTimeout(30000);

let container; let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockReset();
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const esperar = (ms) => act(() => new Promise((r) => setTimeout(r, ms)));
// o act segura os renders ate o fim: em passos, para o debounce (300 ms) e o temporizador da tela (300 ms) andarem um depois do outro
const assentar = async () => { for (let i = 0; i < 4; i += 1) await esperar(350); }; // eslint-disable-line no-await-in-loop
async function montar(el) {
  await act(async () => { root.render(<MemoryRouter>{el}</MemoryRouter>); });
  await esperar(350);
}
function preencher(el, valor) {
  const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}
const $ = (s) => container.querySelector(s);
const chamadas = (url) => api.get.mock.calls.filter(([u]) => u.split('?')[0] === url);
const ultima = (url) => chamadas(url).pop();
const INVERTIDO = 'A data inicial (10/12/2026) é depois da data final (09/12/2026). Corrija o período.';

function responder(listas) {
  api.get.mockImplementation((url) => {
    const base = url.split('?')[0];
    if (base === '/almoxarifado/aux/ordens-servico') return Promise.resolve({ data: [{ id: 7, numero_os: 'OS-2026-058', status: 'aberta' }] });
    if (listas[base] !== undefined) return Promise.resolve({ data: typeof listas[base] === 'function' ? listas[base](url) : listas[base] });
    return Promise.resolve({ data: [] });
  });
}

describe('Movimentacoes (RN-377.01/.02)', () => {
  test('material, OS e periodo vao ao servidor com o limite; o invertido avisa e nao busca; Limpar volta tudo', async () => {
    responder({ '/almoxarifado/movimentacoes': [] });
    await montar(<MovimentacoesAlmoxarifado />);
    expect(ultima('/almoxarifado/movimentacoes')[1]).toEqual({ params: { limit: 200 } });
    expect([...$('select[aria-label="Filtrar por OS"]').options].map((o) => o.textContent)).toEqual(['Todas as OS', 'OS-2026-058']);
    preencher($('input[aria-label="Filtrar por material"]'), ' PAR-1 ');
    preencher($('select[aria-label="Filtrar por OS"]'), '7');
    preencher($('input[aria-label="Data inicial"]'), '2026-12-01');
    await assentar();
    expect(ultima('/almoxarifado/movimentacoes')[1]).toEqual({ params: { limit: 200, busca: 'PAR-1', os_id: '7', data_inicio: '2026-12-01' } });
    expect($('.almox-empty').textContent).toBe('Nenhuma movimentação com esses filtros.');
    const antes = chamadas('/almoxarifado/movimentacoes').length;
    preencher($('input[aria-label="Data inicial"]'), '2026-12-10');
    preencher($('input[aria-label="Data final"]'), '2026-12-09');
    await assentar();
    expect($('[data-testid="periodo-invertido"]').textContent).toBe(INVERTIDO);
    expect(chamadas('/almoxarifado/movimentacoes').length).toBe(antes);
    preencher($('input[aria-label="Data final"]'), '0002-01-01'); // o ano pela metade: nem aviso nem busca com ele
    await assentar();
    expect($('[data-testid="periodo-invertido"]')).toBeNull();
    expect(ultima('/almoxarifado/movimentacoes')[1].params.data_fim).toBeUndefined();
    await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Limpar filtros').click(); });
    await assentar();
    expect(ultima('/almoxarifado/movimentacoes')[1]).toEqual({ params: { limit: 200 } });
    expect($('input[aria-label="Filtrar por material"]').value).toBe('');
  });

  test('a lista cheia (200) avisa que ha mais; a menor nao', async () => {
    const linha = (id) => ({ id, tipo: 'ENTRADA', material_id: 1, material_nome: 'M', quantidade: 1, unidade: 'UN', created_at: '2026-12-01 12:00:00' });
    let n = 200;
    responder({ '/almoxarifado/movimentacoes': () => Array.from({ length: n }, (_, i) => linha(i + 1)) });
    await montar(<MovimentacoesAlmoxarifado />);
    expect($('[data-testid="limite-da-lista"]').textContent).toContain('Mostrando as 200 movimentações mais recentes deste filtro');
    n = 199;
    preencher($('input[aria-label="Filtrar por material"]'), 'x');
    await assentar();
    expect($('[data-testid="limite-da-lista"]')).toBeNull();
  });
});

test('[RN-377.03] Devolucoes: material e periodo vao ao servidor; vazio diz "com esses filtros"; invertido avisa', async () => {
  responder({ '/almoxarifado/devolucoes': [] });
  await montar(<DevolucoesAlmoxarifado />);
  expect($('.almox-empty').textContent).toBe('Nenhuma devolução registrada');
  preencher($('input[aria-label="Filtrar por material"]'), 'luva');
  preencher($('input[aria-label="Data final"]'), '2026-12-09');
  await assentar();
  expect(ultima('/almoxarifado/devolucoes')[1]).toEqual({ params: { busca: 'luva', data_fim: '2026-12-09' } });
  expect($('.almox-empty').textContent).toBe('Nenhuma devolução com esses filtros.');
  preencher($('input[aria-label="Data inicial"]'), '2026-12-10');
  await assentar();
  expect($('[data-testid="periodo-invertido"]').textContent).toBe(INVERTIDO);
});

test('[RN-377.03] Devolucoes: o motivo da lista (os de devolucao, inclusive desativados) vai ao servidor; Limpar o tira', async () => {
  responder({ '/almoxarifado/devolucoes': [], '/almoxarifado/motivos-movimentacao': [
    { id: 4, nome: 'Sobra de obra', tipos: ['DEVOLUCAO'], ativo: 1 }, { id: 5, nome: 'Antigo', tipos: ['DEVOLUCAO'], ativo: 0 },
    { id: 6, nome: 'Só de saída', tipos: ['SAIDA'], ativo: 1 }] });
  await montar(<DevolucoesAlmoxarifado />);
  expect(chamadas('/almoxarifado/motivos-movimentacao').map(([u]) => u)).toContain('/almoxarifado/motivos-movimentacao?todos=1');
  const sel = $('select[aria-label="Filtrar por motivo da lista"]');
  expect([...sel.options].map((o) => o.textContent)).toEqual(['Todos os motivos da lista', 'Sobra de obra', 'Antigo (desativado)']);
  preencher(sel, '5');
  await assentar();
  expect(ultima('/almoxarifado/devolucoes')[1]).toEqual({ params: { motivo_id: '5' } });
  expect($('.almox-empty').textContent).toBe('Nenhuma devolução com esses filtros.');
  await act(async () => { [...container.querySelectorAll('button')].find((b) => b.textContent === 'Limpar filtros').click(); });
  await assentar();
  expect(ultima('/almoxarifado/devolucoes')).toEqual(['/almoxarifado/devolucoes']);
});

test('[RN-377.04] Historico de inspecoes: fornecedor e periodo junto com o material da tela-mae; vazio filtrado', async () => {
  responder({ '/almoxarifado/inspecoes/historico': [] });
  await montar(<HistoricoInspecoes materialFilter="3" />);
  expect(ultima('/almoxarifado/inspecoes/historico')[1]).toEqual({ params: { material_id: '3' } });
  expect($('input[aria-label="Filtrar por material"]')).toBeNull();
  preencher($('input[aria-label="Filtrar por fornecedor"]'), 'Aços');
  preencher($('input[aria-label="Data inicial"]'), '2026-12-01');
  await assentar();
  expect(ultima('/almoxarifado/inspecoes/historico')[1]).toEqual({ params: { fornecedor: 'Aços', data_inicio: '2026-12-01', material_id: '3' } });
  expect($('.almox-empty').textContent).toBe('Nenhuma inspeção com esses filtros.');
});

test('[RN-377.05] Remessas: terceiro, material, periodo e status; o status e o prazo por extenso', async () => {
  responder({ '/almoxarifado/remessas-terceiros': (url) => (url.includes('terceiro=') ? [] : [{ id: 1, numero: 'REM-1', fornecedor_nome: 'Galvano',
    status: 'RETORNO_PARCIAL', prazo_previsto: '2026-12-20', created_at: '2026-12-10 01:30:00', itens_total: 1 }]) });
  await montar(<RemessasTerceirosAlmoxarifado />);
  const linha = $('tbody tr');
  expect(linha.textContent).toContain('Retorno parcial');
  expect(linha.textContent).toContain('20/12/2026');
  expect(linha.textContent).toContain('09/12/2026'); // criada 22h30 de 09/12 em Brasilia
  expect([...$('select[aria-label="Filtrar por status"]').options].map((o) => o.textContent))
    .toEqual(['Todos os status', 'Aberta', 'Enviada', 'Retorno parcial', 'Encerrada', 'Cancelada']);
  preencher($('input[aria-label="Filtrar por terceiro"]'), 'galv');
  preencher($('input[aria-label="Filtrar por material"]'), 'PAR');
  preencher($('select[aria-label="Filtrar por status"]'), 'ENVIADA');
  preencher($('input[aria-label="Data inicial"]'), '2026-12-01');
  await assentar();
  expect(ultima('/almoxarifado/remessas-terceiros')[0])
    .toBe('/almoxarifado/remessas-terceiros?busca=PAR&terceiro=galv&data_inicio=2026-12-01&status=ENVIADA');
  expect($('.almox-empty').textContent).toBe('Nenhuma remessa com esses filtros.');
});
