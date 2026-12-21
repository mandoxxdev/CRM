/**
 * Etapa 64 (T2): a tela da fila de separação.
 *
 * O que se prova: a tela não reordena o que o servidor ordenou; cada etapa vira um chip com o
 * rótulo combinado; o não acionável fica num grupo "Aguardando"; quem separou é avisado de que
 * não confere; "Abrir" leva a /almoxarifado/requisicoes?id=; vazio e 403 são estados distintos.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/FilaSeparacao --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import FilaSeparacao from './FilaSeparacao';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

// Etapa 189 (T3): a fronteira entre a tela e o papel — o gerador é gravado aqui (o papel é provado em utils/listaColetaPdf.test.js); o
// filtro e os nomes de arquivo são os reais. Função comum, não jest.fn: o CRA liga `resetMocks`.
const mockGerar = [];
jest.mock('../../utils/listaColetaPdf', () => ({
  ...jest.requireActual('../../utils/listaColetaPdf'),
  gerarListaColetaPDF: (args) => { mockGerar.push(args); },
}));

const item = (over = {}) => ({
  item_id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', unidade: 'PC',
  a_separar: 0, separavel: 0, a_entregar: 0, entregavel: 0, disponivel: 0,
  origem_separacao_codigo: null, lote_separacao_codigo: null, material_critico: 0, ...over,
});

const req = (over = {}) => ({
  id: 1, numero: 'REQ-1', status: 'APROVADO', urgencia: 'NORMAL', data_necessidade: null,
  solicitante_nome: 'Maria', setor: 'Produção', created_at: '2026-09-30 10:00:00',
  etapas: ['SEPARAR'], acionavel: true, conferencia_pendente: false, separadores: [],
  posso_conferir: true, itens: [item()], ...over,
});

// A ordem do servidor NÃO é a alfabética nem a de id — de propósito, para que um sort na tela
// apareça.
const FILA = [
  req({
    id: 30, numero: 'REQ-030', urgencia: 'CRITICO', data_necessidade: '2026-10-05',
    etapas: ['SEPARAR', 'ENTREGAR'],
    itens: [item({ item_id: 301, a_separar: 5, separavel: 3, a_entregar: 2, entregavel: 1, disponivel: 3,
      origem_separacao_codigo: 'A-01', lote_separacao_codigo: 'L-77' })],
  }),
  req({
    id: 20, numero: 'REQ-020', status: 'EM_SEPARACAO', etapas: ['CONFERIR'], conferencia_pendente: true,
    posso_conferir: false, separadores: [{ id: 7, nome: 'João Almox' }],
  }),
  req({ id: 25, numero: 'REQ-025', status: 'PRONTA_PARA_RETIRADA', etapas: ['REABRIR_SEPARACAO'] }),
  // APROVACAO_VALOR vem da avaliacao ao vivo e o servidor manda acionavel: false (Fase 5); na
  // ordem do servidor fica entre as nao acionaveis, a frente por ser URGENTE.
  req({ id: 10, numero: 'REQ-010', urgencia: 'URGENTE', etapas: ['APROVACAO_VALOR'], acionavel: false }),
  req({ id: 5, numero: 'REQ-005', status: 'AGUARDANDO_COMPRA', etapas: ['AGUARDANDO_SALDO'], acionavel: false }),
  req({ id: 4, numero: 'REQ-004', status: 'AGUARDANDO_COMPRA', etapas: ['AGUARDANDO_SALDO'], acionavel: false }),
];

let container;
let root;
let local;

const SondaLocal = () => {
  local = useLocation();
  return null;
};

const flush = async () => {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
};

const montar = async () => {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/almoxarifado/fila-separacao']}>
        <SondaLocal />
        <Routes>
          <Route path="/almoxarifado/fila-separacao" element={<FilaSeparacao />} />
          <Route path="/almoxarifado/requisicoes" element={<div data-testid="tela-requisicoes" />} />
        </Routes>
      </MemoryRouter>
    );
  });
  await flush();
};

const q = (sel) => container.querySelector(sel);
const qa = (sel) => Array.from(container.querySelectorAll(sel));
const numeros = (sel) => qa(`${sel} [data-testid="fila-numero"]`).map((n) => n.textContent);

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  local = null;
  api.get.mockReset();
  api.get.mockResolvedValue({ data: FILA });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('carrega a fila ao montar e preserva a ordem do servidor (acionáveis e Aguardando)', async () => {
  await montar();
  expect(api.get).toHaveBeenCalledWith('/almoxarifado/fila-separacao');
  expect(numeros('[data-testid="fila-acionaveis"]')).toEqual(['REQ-030', 'REQ-020', 'REQ-025']);
  expect(numeros('[data-testid="fila-aguardando"]')).toEqual(['REQ-010', 'REQ-005', 'REQ-004']);
});

test('um chip por etapa, com o rótulo combinado', async () => {
  await montar();
  const r30 = q('[data-testid="fila-req-30"]');
  expect(r30.querySelector('[data-testid="fila-etapa-SEPARAR"]').textContent).toBe('Separar');
  expect(r30.querySelector('[data-testid="fila-etapa-ENTREGAR"]').textContent).toBe('Entregar');
  expect(q('[data-testid="fila-req-10"] [data-testid="fila-etapa-APROVACAO_VALOR"]').textContent)
    .toBe('Aguardando aprovação de valor');
  expect(q('[data-testid="fila-req-5"] [data-testid="fila-etapa-AGUARDANDO_SALDO"]').textContent)
    .toBe('Aguardando saldo');
  expect(q('[data-testid="fila-req-25"] [data-testid="fila-etapa-REABRIR_SEPARACAO"]').textContent)
    .toBe('Separar de novo para conferir');
  // urgência, data e item
  expect(r30.querySelector('[data-testid="fila-urgencia"]').textContent).toBe('Crítico');
  expect(r30.textContent).toContain('Necessário em 05/10/2026');
  expect(q('[data-testid="fila-item-301"]').textContent).toBe(
    'MAT-1 — Chapa 3mm: a separar 5 PC (separável agora 3) · a entregar 2 PC (entregável agora 1) · disponível 3 · separado de A-01 — L-77'
  );
});

// Etapa 377 (RN-377.08, B1867): a caixa separada de duas prateleiras — a linha cita as duas, com a quantidade de cada
test('[RN-377.08] a linha do item diz as duas prateleiras da caixa', async () => {
  api.get.mockResolvedValue({ data: [req({ id: 30, numero: 'REQ-030', etapas: ['ENTREGAR'], itens: [item({ item_id: 301, a_entregar: 5,
    entregavel: 5, disponivel: 9, origem_separacao_codigo: 'A-01', separado_de: [{ codigo: 'A-01', lote_codigo: null, quantidade: 3 },
      { codigo: 'B-02', lote_codigo: null, quantidade: 2 }] })] })] });
  await montar();
  expect(q('[data-testid="fila-item-301"]').textContent).toBe(
    'MAT-1 — Chapa 3mm: a entregar 5 PC (entregável agora 5) · disponível 9 · separado de A-01 (3 PC) · B-02 (2 PC)'
  );
});

test('grupo Aguardando só com as não acionáveis', async () => {
  await montar();
  const grupo = q('[data-testid="fila-aguardando"]');
  expect(grupo).not.toBeNull();
  expect(grupo.querySelector('h2').textContent).toBe('Aguardando');
  expect(grupo.querySelector('[data-testid="fila-req-30"]')).toBeNull();
  expect(q('[data-testid="fila-acionaveis"] [data-testid="fila-req-5"]')).toBeNull();
  // aprovacao de valor pendente nao e trabalho do almoxarife: vai para Aguardando, com o chip.
  expect(grupo.querySelector('[data-testid="fila-req-10"] [data-testid="fila-etapa-APROVACAO_VALOR"]')).not.toBeNull();
  expect(q('[data-testid="fila-acionaveis"] [data-testid="fila-req-10"]')).toBeNull();
});

test('CONFERENCIA_SEM_SAIDA vira chip "peça ao administrador" no grupo Aguardando', async () => {
  api.get.mockResolvedValue({
    data: [
      req({
        id: 26, numero: 'REQ-026', status: 'PRONTA_PARA_RETIRADA', etapas: ['CONFERENCIA_SEM_SAIDA'],
        acionavel: false, conferencia_pendente: true,
      }),
    ],
  });
  await montar();
  const chip = q('[data-testid="fila-aguardando"] [data-testid="fila-req-26"] [data-testid="fila-etapa-CONFERENCIA_SEM_SAIDA"]');
  expect(chip).not.toBeNull();
  expect(chip.textContent).toBe('Conferência pendente — peça ao administrador');
  expect(q('[data-testid="fila-acionaveis"]')).toBeNull();
});

test('item a entregar mostra o entregável agora (separado limitado ao disponível)', async () => {
  api.get.mockResolvedValue({
    data: [
      req({
        id: 40, numero: 'REQ-040', status: 'PRONTA_PARA_RETIRADA', etapas: ['AGUARDANDO_SALDO'], acionavel: false,
        itens: [item({ item_id: 401, a_entregar: 4, entregavel: 0, disponivel: 0 })],
      }),
      req({
        id: 41, numero: 'REQ-041', status: 'PRONTA_PARA_RETIRADA', etapas: ['ENTREGAR'],
        itens: [item({ item_id: 411, a_entregar: 4, entregavel: 2.5, disponivel: 2.5 })],
      }),
    ],
  });
  await montar();
  expect(q('[data-testid="fila-item-401"]').textContent)
    .toBe('MAT-1 — Chapa 3mm: a entregar 4 PC (entregável agora 0) · disponível 0');
  expect(q('[data-testid="fila-item-411"]').textContent)
    .toBe('MAT-1 — Chapa 3mm: a entregar 4 PC (entregável agora 2,5) · disponível 2,5');
});

test('quem separou é avisado no chip Conferir; quem pode conferir vê só "Conferir"', async () => {
  api.get.mockResolvedValue({
    data: [
      FILA.find((r) => r.id === 20),
      req({ id: 21, numero: 'REQ-021', status: 'EM_SEPARACAO', etapas: ['CONFERIR'], conferencia_pendente: true, posso_conferir: true }),
    ],
  });
  await montar();
  expect(q('[data-testid="fila-req-20"] [data-testid="fila-etapa-CONFERIR"]').textContent)
    .toBe('Conferir — você separou, peça a outra pessoa');
  expect(q('[data-testid="fila-req-20"] [data-testid="fila-separadores"]').textContent)
    .toBe('Separado por: João Almox');
  expect(q('[data-testid="fila-req-21"] [data-testid="fila-etapa-CONFERIR"]').textContent).toBe('Conferir');
});

test('Abrir navega para /almoxarifado/requisicoes?id=', async () => {
  await montar();
  await act(async () => {
    q('[data-testid="fila-abrir-20"]').click();
  });
  expect(local.pathname).toBe('/almoxarifado/requisicoes');
  expect(local.search).toBe('?id=20');
  expect(q('[data-testid="tela-requisicoes"]')).not.toBeNull();
});

test('fila vazia mostra o estado vazio', async () => {
  api.get.mockResolvedValue({ data: [] });
  await montar();
  expect(q('[data-testid="fila-vazia"]').textContent).toContain('Nada para separar ou entregar agora.');
  expect(q('[data-testid="fila-sem-permissao"]')).toBeNull();
});

test('403 vira painel de permissão, não fila vazia', async () => {
  api.get.mockRejectedValue({
    response: { status: 403, data: { error: 'Sem permissão para esta operação', acao: 'separar_emitir', perfil: 'PRODUCAO' } },
  });
  await montar();
  const painel = q('[data-testid="fila-sem-permissao"]');
  expect(painel).not.toBeNull();
  expect(painel.textContent).toContain('Você não tem permissão para a fila de separação.');
  expect(q('[data-testid="fila-vazia"]')).toBeNull();
});

test('erro de servidor mostra a mensagem; Atualizar recarrega', async () => {
  api.get.mockRejectedValueOnce({ response: { status: 500, data: { error: 'Falha X' } } });
  await montar();
  expect(q('[data-testid="fila-erro"]').textContent).toContain('Falha X');
  await act(async () => { q('[data-testid="fila-atualizar"]').click(); });
  await flush();
  expect(api.get).toHaveBeenCalledTimes(2);
  expect(q('[data-testid="fila-erro"]')).toBeNull();
  expect(q('[data-testid="fila-req-30"]')).not.toBeNull();
});

// ── Etapa 188 (T3): a sugestão de coleta — "Pegar em …", os avisos e a ordem de coleta (RN-188.08 com as emendas C1, I1, M2,
// M5). Mock só na fronteira HTTP, com o JSON do contrato congelado no plano (Execução, T2).
// Etapa 189 (RN-189.09, B1265): com `cobre: true` a janela de separação já abre no endereço — o fim muda (as três asserções abaixo
// que usam JA_VEM eram SAI_DE na 188; mudaram de propósito). `cobre: false` continua SAI_DE.
const JA_VEM = " — já vem escolhido no 'Sai de' ao separar";
const SAI_DE = " — escolha este endereço no 'Sai de' ao separar";
const pegar = (over = {}) => ({
  localizacao_id: 12, localizacao_codigo: 'A-03', caminho: 'ALM1 / A-01 / A-03', lote_id: 7, lote_codigo: 'L7',
  lote_validade: '2026-11-10', quantidade_no_endereco: 6, quantidade_sugerida: 5, cobre: true, ...over,
});
const montarCom = async (reqs) => {
  api.get.mockResolvedValue({ data: reqs });
  await montar();
};
const texto = (sel) => { const n = q(sel); return n ? n.textContent : null; };

test('[RN-188.08] linha com lote e validade: Pegar em código (caminho) — lote (vence) · quantidade — Sai de', async () => {
  await montarCom([req({ id: 1, itens: [item({ item_id: 11, a_separar: 5, separavel: 5, pegar_em: pegar(), pegar_em_aviso: null })],
    ordem_coleta: [] })]);
  expect(texto('[data-testid="fila-pegar-em-11"]'))
    .toBe(`Pegar em A-03 (ALM1 / A-01 / A-03) — lote L7 (vence 10/11/2026) · 5 PC${JA_VEM}`);
  expect(q('[data-testid="fila-pegar-em-aviso-11"]')).toBeNull();
});

test('[RN-188.08] sem lote e caminho de um segmento: sem lote, sem validade, sem parênteses', async () => {
  await montarCom([req({ id: 1, itens: [item({ item_id: 11, a_separar: 3, separavel: 3,
    pegar_em: pegar({ localizacao_codigo: 'B-02', caminho: 'B-02', lote_id: null, lote_codigo: null, lote_validade: null,
      quantidade_sugerida: 3 }), pegar_em_aviso: null })] })]);
  expect(texto('[data-testid="fila-pegar-em-11"]')).toBe(`Pegar em B-02 · 3 PC${JA_VEM}`);
});

// Etapa 197 (T1, C462, RN-197.12): as frases abaixo diziam "separar de outro endereço troca a origem da separação (a entrega passa a
// sair automática)" — regra revogada pela 196 (B1314: o que foi separado da origem continua saindo dela na entrega). E o "escolha o
// lote no Sai de" (I-b da 188) só continua verdade para material SEM controle de lote: com controle, o automático da entrega baixa do
// lote que vence primeiro (RN-197.01). A fila manda `controle_lote` por item.
const NENHUM = (q) => `Nenhum endereço tem tudo: pegue ${q} aqui. Se o resto for separado depois de outro endereço, o que sair daqui `
  + 'continua saindo daqui na entrega.';
// Etapa 270 (RN-270.10): o resto separado de outro endereço sai de lá na entrega — antes "sai no automático".
const NAO_COBRE = (cod) => `Já separado de ${cod}: o resto não cabe lá. O que já foi separado continua saindo de lá; o resto, separado `
  + 'de outro endereço, sai de lá na entrega (se ainda estiver lá; senão, no automático).';
const INDISPONIVEL = (cod) => `Já separado de ${cod}, que não pode mais ser sugerido (endereço bloqueado ou inativo, em área especial ou `
  + 'lote bloqueado/vencido). Confira antes de separar o resto: na entrega, o que já foi separado sai de lá — se lá não servir mais, a '
  + 'entrega pede para escolher de onde sai.';
const ESCOLHA_O_LOTE = " Na entrega, escolha o lote no 'Sai de': a saída automática não escolhe lote.";
const LOTE_AUTOMATICO = " Na entrega, o resto sai do lote que vence primeiro; para tirar de outro lote, escolha-o no 'Sai de'.";

test('[RN-188.08] cobre false (NENHUM_ENDERECO_COBRE): a frase da emenda C1, com a regra da 196', async () => {
  // Sem lote: com lote a frase ganha um sufixo de lote (ver os [RN-197.12] abaixo).
  await montarCom([req({ id: 1, itens: [item({ item_id: 11, a_separar: 12, separavel: 12,
    pegar_em: pegar({ lote_id: null, lote_codigo: null, lote_validade: null, quantidade_sugerida: 6, cobre: false }), pegar_em_aviso: 'NENHUM_ENDERECO_COBRE' })] })]);
  const frase = texto('[data-testid="fila-pegar-em-aviso-11"]');
  expect(frase).toBe(NENHUM(6));
  expect(frase).not.toContain('troca a origem');
});

test('[RN-188.08] PLANEJADA_NAO_COBRE: a frase com o código da planejada, com e sem pegar_em', async () => {
  await montarCom([req({ id: 1, itens: [
    item({ item_id: 11, a_separar: 3, separavel: 3, a_entregar: 3, origem_separacao_codigo: 'A-01',
      pegar_em: pegar({ localizacao_codigo: 'A-01', caminho: 'ALM1 / A-01', lote_id: null, lote_codigo: null, lote_validade: null,
        quantidade_sugerida: 1, cobre: false }), pegar_em_aviso: 'PLANEJADA_NAO_COBRE' }),
    item({ item_id: 12, material_id: 11, a_separar: 2, separavel: 2, a_entregar: 1, origem_separacao_codigo: 'A-01',
      pegar_em: null, pegar_em_aviso: 'PLANEJADA_NAO_COBRE' }),
  ] })]);
  expect(texto('[data-testid="fila-pegar-em-11"]')).toBe(`Pegar em A-01 (ALM1 / A-01) · 1 PC${SAI_DE}`);
  expect(texto('[data-testid="fila-pegar-em-aviso-11"]')).toBe(NAO_COBRE('A-01'));
  expect(q('[data-testid="fila-pegar-em-12"]')).toBeNull();
  expect(texto('[data-testid="fila-pegar-em-aviso-12"]')).toBe(NAO_COBRE('A-01'));
});

test('[RN-197.12] PLANEJADA_NAO_COBRE com lote: com controle de lote -> "o resto sai do lote que vence primeiro"; sem controle -> "escolha o lote"; sem lote, sem sufixo', async () => {
  await montarCom([req({ id: 1, itens: [
    item({ item_id: 11, a_separar: 2, separavel: 2, a_entregar: 4, origem_separacao_codigo: 'ZSA-01', lote_separacao_codigo: 'L1',
      controle_lote: true, pegar_em: null, pegar_em_aviso: 'PLANEJADA_NAO_COBRE' }),
    item({ item_id: 12, material_id: 11, a_separar: 2, separavel: 2, a_entregar: 4, origem_separacao_codigo: 'ZSA-02',
      lote_separacao_codigo: null, controle_lote: true, pegar_em: null, pegar_em_aviso: 'PLANEJADA_NAO_COBRE' }),
    item({ item_id: 13, material_id: 12, a_separar: 2, separavel: 2, a_entregar: 4, origem_separacao_codigo: 'ZSA-03',
      lote_separacao_codigo: 'L3', controle_lote: false, pegar_em: null, pegar_em_aviso: 'PLANEJADA_NAO_COBRE' }),
  ] })]);
  const comControle = texto('[data-testid="fila-pegar-em-aviso-11"]');
  expect(comControle).toBe(`${NAO_COBRE('ZSA-01 — lote L1')}${LOTE_AUTOMATICO}`);
  expect(comControle).not.toContain('troca a origem');
  expect(texto('[data-testid="fila-pegar-em-aviso-12"]')).toBe(NAO_COBRE('ZSA-02'));
  expect(texto('[data-testid="fila-pegar-em-aviso-13"]')).toBe(`${NAO_COBRE('ZSA-03 — lote L3')}${ESCOLHA_O_LOTE}`);
});

test('[RN-197.12] NENHUM_ENDERECO_COBRE com lote: sufixo pelo controle de lote; sem lote, nenhum', async () => {
  await montarCom([req({ id: 1, itens: [
    item({ item_id: 11, a_separar: 12, separavel: 12, controle_lote: true, pegar_em: pegar({ quantidade_sugerida: 6, cobre: false }),
      pegar_em_aviso: 'NENHUM_ENDERECO_COBRE' }),
    item({ item_id: 12, material_id: 11, a_separar: 12, separavel: 12, pegar_em: pegar({ lote_id: null, lote_codigo: null,
      lote_validade: null, quantidade_sugerida: 6, cobre: false }), pegar_em_aviso: 'NENHUM_ENDERECO_COBRE' }),
    item({ item_id: 13, material_id: 12, a_separar: 12, separavel: 12, controle_lote: false,
      pegar_em: pegar({ quantidade_sugerida: 6, cobre: false }), pegar_em_aviso: 'NENHUM_ENDERECO_COBRE' }),
  ] })]);
  expect(texto('[data-testid="fila-pegar-em-aviso-11"]')).toBe(`${NENHUM(6)}${LOTE_AUTOMATICO}`);
  expect(texto('[data-testid="fila-pegar-em-aviso-12"]')).toBe(NENHUM(6));
  expect(texto('[data-testid="fila-pegar-em-aviso-13"]')).toBe(`${NENHUM(6)}${ESCOLHA_O_LOTE}`);
});

test('[M-d] PLANEJADA_INDISPONIVEL: frase própria (não "o resto não cabe lá"), sem lote e com lote com e sem controle', async () => {
  await montarCom([req({ id: 1, itens: [
    item({ item_id: 11, a_separar: 3, separavel: 3, a_entregar: 3, origem_separacao_codigo: 'ZB-01', pegar_em: null,
      pegar_em_aviso: 'PLANEJADA_INDISPONIVEL' }),
    item({ item_id: 12, material_id: 11, a_separar: 3, separavel: 3, a_entregar: 3, origem_separacao_codigo: 'ZB-02',
      lote_separacao_codigo: 'L9', controle_lote: true, pegar_em: null, pegar_em_aviso: 'PLANEJADA_INDISPONIVEL' }),
    item({ item_id: 13, material_id: 12, a_separar: 3, separavel: 3, a_entregar: 3, origem_separacao_codigo: 'ZB-03',
      lote_separacao_codigo: 'L8', controle_lote: false, pegar_em: null, pegar_em_aviso: 'PLANEJADA_INDISPONIVEL' }),
  ] })]);
  const semLote = texto('[data-testid="fila-pegar-em-aviso-11"]');
  expect(semLote).toBe(INDISPONIVEL('ZB-01'));
  expect(semLote).not.toContain('não cabe lá');
  expect(texto('[data-testid="fila-pegar-em-aviso-12"]')).toBe(`${INDISPONIVEL('ZB-02 — lote L9')}${LOTE_AUTOMATICO}`);
  expect(texto('[data-testid="fila-pegar-em-aviso-13"]')).toBe(`${INDISPONIVEL('ZB-03 — lote L8')}${ESCOLHA_O_LOTE}`);
});

test('[I-a] RETENCAO_NO_MATERIAL: o alerta aparece junto da dica; sem o código, não aparece', async () => {
  await montarCom([req({ id: 1, itens: [
    item({ item_id: 11, a_separar: 5, separavel: 5, pegar_em: pegar(), pegar_em_aviso: null, pegar_em_alerta: 'RETENCAO_NO_MATERIAL' }),
    item({ item_id: 12, material_id: 11, a_separar: 5, separavel: 5, pegar_em: pegar(), pegar_em_aviso: null, pegar_em_alerta: null }),
  ] })]);
  expect(texto('[data-testid="fila-pegar-em-11"]')).toBe(`Pegar em A-03 (ALM1 / A-01 / A-03) — lote L7 (vence 10/11/2026) · 5 PC${JA_VEM}`);
  expect(texto('[data-testid="fila-pegar-em-alerta-11"]')).toBe('Parte do saldo deste material está retida (em inspeção, bloqueada '
    + 'ou em terceiros) e o sistema não sabe em qual endereço — confira antes de pegar.');
  expect(texto('[data-testid="fila-pegar-em-12"]')).not.toBeNull();
  expect(q('[data-testid="fila-pegar-em-alerta-12"]')).toBeNull();
});

test('[RN-188.08] SEM_ENDERECO_SUGERIVEL: a frase da emenda M2', async () => {
  await montarCom([req({ id: 1, itens: [item({ item_id: 11, a_separar: 5, separavel: 5, pegar_em: null,
    pegar_em_aviso: 'SEM_ENDERECO_SUGERIVEL' })] })]);
  expect(q('[data-testid="fila-pegar-em-11"]')).toBeNull();
  expect(texto('[data-testid="fila-pegar-em-aviso-11"]')).toBe('Sem endereço para sugerir (o saldo está sem endereço, em endereço '
    + 'bloqueado ou inativo, em área especial ou em lote bloqueado/vencido).');
});

test('[RN-188.08] ordem de coleta com 2 paradas, na ordem do JSON (a tela não reordena); os itens também', async () => {
  // O JSON põe B-01 antes de A-01 de propósito: um sort na tela apareceria.
  await montarCom([req({ id: 1,
    itens: [
      item({ item_id: 21, material_codigo: 'MAT-A', a_separar: 2, separavel: 2, pegar_em: pegar({ localizacao_codigo: 'A-01', caminho: 'ALM1 / A-01', lote_codigo: null, lote_id: null, lote_validade: null, quantidade_sugerida: 2 }), pegar_em_aviso: null }),
      item({ item_id: 22, material_codigo: 'MAT-B', a_separar: 4, separavel: 4, pegar_em: pegar({ localizacao_codigo: 'B-01', caminho: 'ALM1 / B-01', quantidade_sugerida: 4 }), pegar_em_aviso: null }),
    ],
    ordem_coleta: [
      { item_id: 22, material_codigo: 'MAT-B', localizacao_id: 20, localizacao_codigo: 'B-01', caminho: 'ALM1 / B-01', lote_codigo: 'L7', quantidade_sugerida: 4 },
      { item_id: 21, material_codigo: 'MAT-A', localizacao_id: 10, localizacao_codigo: 'A-01', caminho: 'ALM1 / A-01', lote_codigo: null, quantidade_sugerida: 2 },
    ] })]);
  const lista = q('[data-testid="fila-ordem-coleta-1"]');
  expect(lista).not.toBeNull();
  expect(lista.querySelector('h3, strong').textContent).toBe('Ordem de coleta');
  expect(Array.from(lista.querySelectorAll('li')).map((li) => li.textContent))
    .toEqual(['ALM1 / B-01 — MAT-B · 4 — lote L7', 'ALM1 / A-01 — MAT-A · 2']);
  expect(lista.querySelector('ol')).not.toBeNull();
  expect(qa('[data-testid="fila-req-1"] [data-testid^="fila-item-"]').map((n) => n.getAttribute('data-testid')))
    .toEqual(['fila-item-21', 'fila-item-22']);
});

test('[RN-188.08] ordem de coleta com 1 parada: a lista não aparece (repetiria a linha)', async () => {
  await montarCom([req({ id: 1, itens: [item({ item_id: 11, a_separar: 5, separavel: 5, pegar_em: pegar(), pegar_em_aviso: null })],
    ordem_coleta: [{ item_id: 11, material_codigo: 'MAT-1', localizacao_id: 12, localizacao_codigo: 'A-03', caminho: 'ALM1 / A-01 / A-03',
      lote_codigo: 'L7', quantidade_sugerida: 5 }] })]);
  expect(q('[data-testid="fila-pegar-em-11"]')).not.toBeNull();
  expect(q('[data-testid="fila-ordem-coleta-1"]')).toBeNull();
});

test('[RN-188.08] resposta antiga sem os campos novos não quebra e não mostra nada novo', async () => {
  await montar(); // FILA do topo: sem pegar_em, pegar_em_aviso nem ordem_coleta
  expect(q('[data-testid="fila-req-30"]')).not.toBeNull();
  expect(qa('[data-testid^="fila-pegar-em"]')).toEqual([]);
  expect(qa('[data-testid^="fila-ordem-coleta"]')).toEqual([]);
});

// ── Etapa 189 (T3): imprimir a lista de coleta (RN-189.10, RN-189.11, RN-189.13). Mock só do gerador (a fronteira tela × papel).
const comColeta = (id, over = {}) => {
  const it = item({ item_id: id * 10, a_separar: 2, separavel: 2, pegar_em: pegar({ quantidade_sugerida: 2 }), pegar_em_aviso: null });
  return req({ id, numero: `REQ-${id}`, itens: [it], ordem_coleta: [{ item_id: it.item_id, material_codigo: 'MAT-1', localizacao_id: 12,
    localizacao_codigo: 'A-03', caminho: 'ALM1 / A-01 / A-03', lote_codigo: 'L7', quantidade_sugerida: 2 }], ...over });
};
const soAviso = (id, over = {}) => req({ id, numero: `REQ-${id}`, itens: [item({ item_id: id * 10, a_separar: 5, separavel: 5,
  pegar_em: null, pegar_em_aviso: 'SEM_ENDERECO_SUGERIVEL' })], ordem_coleta: [], ...over });
const clicarEm = async (sel) => { await act(async () => { q(sel).click(); }); };

describe('[RN-189.10/11/13] Imprimir lista de coleta', () => {
  beforeEach(() => { mockGerar.length = 0; });

  test('[RN-189.10] o botão aparece com paradas ou com item com aviso; sem nada, não', async () => {
    await montarCom([comColeta(1), soAviso(2), req({ id: 3, numero: 'REQ-3' })]);
    expect(texto('[data-testid="fila-imprimir-1"]')).toContain('Imprimir lista de coleta');
    expect(q('[data-testid="fila-imprimir-2"]')).not.toBeNull();
    expect(q('[data-testid="fila-imprimir-3"]')).toBeNull();
  });

  test('[RN-189.10, RN-189.13] clicar gera o papel daquela requisição, com o nome e o momento da carga, sem chamar o servidor', async () => {
    await montarCom([comColeta(1), comColeta(2)]);
    expect(api.get).toHaveBeenCalledTimes(1);
    await clicarEm('[data-testid="fila-imprimir-2"]');
    expect(mockGerar).toHaveLength(1);
    expect(mockGerar[0].requisicoes.map((r) => r.id)).toEqual([2]);
    expect(mockGerar[0].nomeArquivo).toBe('lista-coleta-REQ-2.pdf');
    expect(mockGerar[0].carregadaEm).toBeInstanceOf(Date);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  test('[RN-189.11] "todas": só as com SEPARAR e algo a imprimir, na ordem da fila; nome com o dia local', async () => {
    await montarCom([
      comColeta(3, { etapas: ['SEPARAR', 'ENTREGAR'] }),
      comColeta(1, { etapas: ['ENTREGAR'] }),
      soAviso(2),
      req({ id: 4, numero: 'REQ-4' }),
    ]);
    const todas = q('[data-testid="fila-imprimir-todas"]');
    expect(todas.textContent).toContain('Imprimir lista de coleta (todas)');
    expect(todas.disabled).toBe(false);
    await clicarEm('[data-testid="fila-imprimir-todas"]');
    expect(mockGerar).toHaveLength(1);
    expect(mockGerar[0].requisicoes.map((r) => r.id)).toEqual([3, 2]);
    const d = mockGerar[0].carregadaEm;
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(mockGerar[0].nomeArquivo).toBe(`lista-coleta-fila-${dia}.pdf`);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  test('[RN-189.11] "todas" desabilitado sem requisição SEPARAR imprimível', async () => {
    await montarCom([comColeta(1, { etapas: ['ENTREGAR'] }), req({ id: 4, numero: 'REQ-4' })]);
    expect(q('[data-testid="fila-imprimir-todas"]').disabled).toBe(true);
    await clicarEm('[data-testid="fila-imprimir-todas"]');
    expect(mockGerar).toHaveLength(0);
  });
});

// Etapa 227 (B1502, RN-227.10): o que está em lote bloqueado, reprovado ou vencido vem num pedaço à parte depois do disponível — o
// impedido pode passar do disponível (C531; Fase 2 I1). Sem o campo, 0 ou negativo: o texto de antes, letra por letra.
test('[RN-227.10] o item diz quanto está em lote impedido, depois do disponível', async () => {
  const comImpedido = (id, over) => req({ id, numero: `REQ-${id}`, itens: [item({ item_id: id, a_separar: 5, separavel: 4, disponivel: 10,
    ...over })] });
  api.get.mockResolvedValue({
    data: [
      comImpedido(501, { lote_impedido: 6 }),
      comImpedido(502, { lote_impedido: 2.5 }),
      comImpedido(503, { lote_impedido: 0 }),
      comImpedido(504, {}),
      comImpedido(505, { lote_impedido: -1 }),
      comImpedido(506, { lote_impedido: 6, disponivel: 2, origem_separacao_codigo: 'A-01', lote_separacao_codigo: 'L-77' }),
    ],
  });
  await montar();
  const base = 'MAT-1 — Chapa 3mm: a separar 5 PC (separável agora 4) · disponível 10';
  expect(q('[data-testid="fila-item-501"]').textContent).toBe(`${base} · 6 em lote impedido`);
  expect(q('[data-testid="fila-item-502"]').textContent).toBe(`${base} · 2,5 em lote impedido`);
  expect(q('[data-testid="fila-item-503"]').textContent).toBe(base);
  expect(q('[data-testid="fila-item-504"]').textContent).toBe(base);
  expect(q('[data-testid="fila-item-505"]').textContent).toBe(base);
  expect(q('[data-testid="fila-item-506"]').textContent).toBe(
    'MAT-1 — Chapa 3mm: a separar 5 PC (separável agora 4) · disponível 2 · 6 em lote impedido · separado de A-01 — L-77'
  );
});
