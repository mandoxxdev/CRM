/**
 * Etapa 377 (Almoxarifado 1, item 3; D (354) 4; RN-377.06; B1866) — editar o rascunho no formulario da Nova Requisicao.
 * A rota /almoxarifado/requisicoes/:id/editar carrega a requisicao, preenche o formulario e grava com PUT .../rascunho; "Salvar e enviar"
 * grava e envia; a requisicao que nao e mais rascunho mostra a frase e nao abre o formulario. Mock so na fronteira HTTP.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import RequisicaoForm from './RequisicaoForm';
import { RequisicoesMaterialProvider } from './RequisicoesMaterialContext';
import { MODULOS_REQUISICAO } from '../../config/requisicoesMaterialConfig';
import api from '../../services/api';
import { toast } from 'react-toastify';

jest.mock('../../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, nome: 'Dono' } }) }));

const RASCUNHO = { id: 42, numero: 'REQ-0042', status: 'RASCUNHO', departamento: 'Caldeiraria', os_id: 9, os_referencia: 'OS 1714',
  urgencia: 'URGENTE', justificativa_urgencia: 'parada', observacoes: 'obs antiga', tipo_requisicao: 'CONSUMO', centro_custo_id: null,
  local_entrega: '', justificativa: '', data_necessidade: '2026-12-30', projeto_id: null,
  itens: [{ material_id: 5, material_nome: 'Parafuso M8', material_codigo: 'PAR-08', unidade: 'UN', quantidade_solicitada: 3, observacoes: 'urgente' }] };

let container; let root; let detalhe;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  detalhe = RASCUNHO;
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/requisicoes/42') return Promise.resolve({ data: detalhe });
    if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [{ id: 5, nome: 'Parafuso M8', codigo: 'PAR-08', unidade: 'UN', quantidade_atual: 40 }] });
    if (url === '/almoxarifado/aux/ordens-servico') return Promise.resolve({ data: [{ id: 9, numero_os: 'OS 1714', status: 'aberta' }] });
    return Promise.resolve({ data: [] });
  });
  api.put.mockResolvedValue({ data: { id: 42, numero: 'REQ-0042', status: 'RASCUNHO' } });
  api.post.mockResolvedValue({ data: { id: 42, numero: 'REQ-0042', status: 'PENDENTE' } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperar = async () => { for (let i = 0; i < 4; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); }; // eslint-disable-line no-await-in-loop
async function abrir() {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/requisicoes/42/editar']}>
        <Routes>
          <Route path="/almoxarifado/requisicoes/:id/editar" element={
            <RequisicoesMaterialProvider override={MODULOS_REQUISICAO.almoxarifado}><RequisicaoForm /></RequisicoesMaterialProvider>} />
          <Route path="/almoxarifado/requisicoes" element={<div data-testid="lista">lista</div>} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await esperar();
}
const botao = (txt) => [...container.querySelectorAll('button')].find((b) => b.textContent.trim().includes(txt));
const clicar = async (el) => { await act(async () => { el.click(); }); await esperar(); };

test('[RN-377.06] carrega o rascunho no formulario: titulo, OS, urgencia, data e itens', async () => {
  await abrir();
  expect(container.querySelector('h1').textContent).toBe('Editar rascunho REQ-0042');
  expect(container.querySelector('[data-testid="req-os-select"]').value).toBe('9');
  expect(container.querySelector('input[name="data_necessidade"]').value).toBe('2026-12-30');
  expect(container.textContent).toContain('Parafuso M8');
  expect(botao('Salvar e enviar')).toBeTruthy();
});

test('[RN-377.06] Salvar Rascunho manda PUT com o corpo da criacao e volta ao detalhe', async () => {
  await abrir();
  await clicar(botao('Salvar Rascunho'));
  expect(api.post).not.toHaveBeenCalled();
  const [url, corpo] = api.put.mock.calls[0];
  expect(url).toBe('/almoxarifado/requisicoes/42/rascunho');
  expect(corpo).toMatchObject({ os_id: 9, os_referencia: 'OS 1714', urgencia: 'URGENTE', setor: 'Caldeiraria', salvar_rascunho: true,
    data_necessidade: '2026-12-30', itens: [{ material_id: 5, quantidade: 3, observacoes: 'urgente' }] });
  expect(toast.success).toHaveBeenCalledWith('Rascunho REQ-0042 salvo');
  expect(container.querySelector('[data-testid="lista"]')).toBeTruthy();
});

test('[RN-377.06] Salvar e enviar grava e envia; o envio recusado avisa que o rascunho ficou salvo', async () => {
  await abrir();
  api.post.mockRejectedValueOnce({ response: { status: 409, data: { error: 'A requisição REQ-0042 não é mais rascunho: não foi enviada de novo. Atualize a tela.' } } });
  await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith('/almoxarifado/requisicoes/42/enviar', {});
  expect(toast.error).toHaveBeenCalledWith('Rascunho REQ-0042 salvo, mas não foi enviado: A requisição REQ-0042 não é mais rascunho: não foi enviada de novo. Atualize a tela.');
});

test('[RN-377.06] a requisicao que nao e mais rascunho nao abre o formulario', async () => {
  detalhe = { ...RASCUNHO, status: 'PENDENTE' };
  await abrir();
  expect(container.querySelector('form')).toBeNull();
  expect(container.querySelector('[role="alert"]').textContent).toContain('A requisição REQ-0042 não é mais rascunho: não dá para editar.');
});
