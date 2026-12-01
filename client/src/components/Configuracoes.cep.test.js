/**
 * Frota Etapa 12 (C28, RN-F12.10) — o CEP da empresa em Configuracoes -> Empresa: so numeros, formatado ao digitar, aviso quando
 * incompleto; ao abrir, o gravado com 8 digitos aparece formatado. A tela continua salvando a cada tecla (PUT /configuracoes/:chave).
 * Mocks: os mesmos de `Configuracoes.test.js` (so a fronteira HTTP e as telas embutidas).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/Configuracoes.cep --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import Configuracoes from './Configuracoes';
import api from '../services/api';
import { mascararCEPDigitando } from '../utils/cnpj';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));
jest.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, nome: 'Admin', role: 'admin' }, loading: false }) }));
jest.mock('../services/permissionsCache', () => ({ getEffectiveUser: (u) => u, getCachedUserPermissions: () => null }));
jest.mock('./almoxarifado/ConfiguracoesAlmoxarifado', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('div', null, 'stub') };
});
jest.mock('./producao/ConfiguracoesProducao', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('div', null, 'stub') };
});
jest.mock('./ConfigTemplateProposta', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('div', null, 'stub') };
});
jest.mock('./OpcoesPorFamilia', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('div', null, 'stub') };
});
jest.mock('./VariaveisTecnicas', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('div', null, 'stub') };
});
const AVISO = 'CEP incompleto: digite os 8 números.';
let container; let root;

function respostaCom(cep) {
  return { data: { empresa: { empresa_nome: 'GMP', ...(cep !== undefined ? { empresa_cep: cep } : {}) }, sistema: {}, email: {}, backup: {} } };
}

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  api.put.mockResolvedValue({ data: { success: true } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function render(cep) {
  api.get.mockResolvedValue(respostaCom(cep));
  await act(async () => { root.render(<MemoryRouter initialEntries={['/configuracoes']}><Configuracoes /></MemoryRouter>); });
  await act(async () => {});
}
const campoCep = () => [...container.querySelectorAll('label')].find((l) => l.textContent.trim() === 'CEP').parentElement;
const inputCep = () => campoCep().querySelector('input');
const avisoCep = () => campoCep().querySelector('[role="alert"]');
async function digitar(valor) {
  const el = inputCep();
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

test('RN-F12.10 mascararCEPDigitando: so numeros, ate 8, traco depois do 5o', () => {
  expect(mascararCEPDigitando('0984')).toBe('0984');
  expect(mascararCEPDigitando('09844')).toBe('09844');
  expect(mascararCEPDigitando('098441')).toBe('09844-1');
  expect(mascararCEPDigitando('09844100')).toBe('09844-100');
  expect(mascararCEPDigitando('09844-1009')).toBe('09844-100');
  expect(mascararCEPDigitando('CEP: 09844100')).toBe('09844-100');
  expect(mascararCEPDigitando('abc')).toBe('');
  expect(mascararCEPDigitando(null)).toBe('');
});

test('RN-F12.10 digitar: grava so numeros formatados e o aviso aparece ate o 8o numero', async () => {
  await render('');
  expect(avisoCep()).toBeNull(); // vazio: sem aviso
  await digitar('0984a4');
  expect(inputCep().value).toBe('09844');
  expect(api.put).toHaveBeenLastCalledWith('/configuracoes/empresa_cep', expect.objectContaining({ valor: '09844', categoria: 'empresa' }));
  expect(avisoCep().textContent).toBe(AVISO);
  await digitar('09844100');
  expect(inputCep().value).toBe('09844-100');
  expect(api.put).toHaveBeenLastCalledWith('/configuracoes/empresa_cep', expect.objectContaining({ valor: '09844-100' }));
  expect(avisoCep()).toBeNull();
  await digitar('CEP: 09820000');
  expect(inputCep().value).toBe('09820-000');
});

test('RN-F12.10 abrir: o gravado com 8 digitos aparece formatado; o torto aparece como esta, com o aviso', async () => {
  await render('09844100');
  expect(inputCep().value).toBe('09844-100');
  expect(avisoCep()).toBeNull();
  expect(api.put).not.toHaveBeenCalled(); // abrir nao grava
  act(() => root.unmount());
  root = createRoot(container);
  await render('CEP 123');
  expect(inputCep().value).toBe('CEP 123');
  expect(avisoCep().textContent).toBe(AVISO);
  // Fase 5 (5): 9 numeros gravados (a Frota tira da origem) tambem avisam
  act(() => root.unmount());
  root = createRoot(container);
  await render('098441000');
  expect(inputCep().value).toBe('098441000');
  expect(avisoCep().textContent).toBe(AVISO);
});
