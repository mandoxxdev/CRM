/**
 * Negrito (e itálico, sublinhado, lista) ao editar a cláusula — 27/11/2026: "ao clicar para editar alguma cláusula, devo poder colocar
 * em NEGRITO; deve abrir tipo um editor de texto".
 *
 * O salvamento do preview editável gravava o corpo como TEXTO: qualquer edição apagava os negritos que a cláusula já tinha, e um negrito
 * novo (só formatação, texto igual) nem era visto como mudança. O fluxo inteiro, como o marcadorVivoNoPreview: o editor renderizado de
 * verdade, o HTML do /premium?embed=1 gerado pelo TEMPLATE REAL do servidor e o `api` simulado só na fronteira HTTP.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PropostaPreviewEditavel from './PropostaPreviewEditavel';
import api from '../../services/api';
import { conteudoParaGravar } from './clausulasInlineEditor';

const fs = require('fs');
const os = require('os');
const path = require('path');

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));

// ── a regra ───────────────────────────────────────────────────────────────────────────────────
describe('conteudoParaGravar', () => {
  test('sem formatacao: o texto, como sempre', () => {
    expect(conteudoParaGravar('texto novo', '<p>texto novo</p>', '<p>texto</p>', '<p>texto</p>')).toBe('texto novo');
  });
  test('formatacao intocada: o texto (o diff de texto decide se grava)', () => {
    expect(conteudoParaGravar('a forte b', '<p>a <strong>forte</strong> b</p>', '<p>a <strong>forte</strong> b</p>', 'x')).toBe('a forte b');
  });
  test('negrito novo, texto igual: o HTML', () => {
    expect(conteudoParaGravar('a forte b', '<p>a <b>forte</b> b</p>', '<p>a forte b</p>', '<p>a forte b</p>')).toBe('<p>a <b>forte</b> b</p>');
  });
  test('o marcador volta no HTML; &nbsp; e o <br> do fim nao contam como mudanca', () => {
    const gravado = '<p>Emitida em {{proposal.date}}, valida.</p>';
    const inicial = '<p>Emitida em 20/10/2026, valida.</p>';
    expect(conteudoParaGravar('', '<p>Emitida em 20/10/2026, <b>valida</b>.</p>', inicial, gravado))
      .toBe('<p>Emitida em {{proposal.date}}, <b>valida</b>.</p>');
    expect(conteudoParaGravar('t', '<p>a&nbsp;<b>b</b></p><br>', '<p>a <b>b</b></p>', 'x')).toBe('t');
  });
  test('clausula nova (sem HTML inicial) com formatacao: o HTML', () => {
    expect(conteudoParaGravar('a b', '<p>a <i>b</i></p>', undefined, undefined)).toBe('<p>a <i>b</i></p>');
  });
});

// ── o fluxo inteiro ───────────────────────────────────────────────────────────────────────────
const PASTA_DE_DADOS = fs.mkdtempSync(path.join(os.tmpdir(), 'negrito-cli-'));
process.env.CRM_DATA_DIR = PASTA_DE_DADOS;
afterAll(() => { try { fs.rmSync(PASTA_DE_DADOS, { recursive: true, force: true }); } catch (e) { /* o Windows segura as vezes */ } });
const { gerarHTMLPropostaPremiumV2 } = require('../../../../server/templates/propostaPremiumV2');

const G = 'Emitida em {{proposal.date}}, valida por 30 dias.';
const PROPOSTA = { id: 7, numero_proposta: 'P-NEG', titulo: 'T', cliente_nome: 'ACME', created_at: '2026-10-20 12:00:00' };
const TOTAIS = { subtotal: 0, icms: 0, ipi: 0, total: 0, dataEmissao: '20/10/2026', dataValidade: '' };
const GRAVADAS = [
  { id: 11, titulo: '5.1 OBJETO', conteudo: 'Texto do objeto da proposta.', ordem: 0 },
  { id: 12, titulo: '5.2 EMISSAO', conteudo: G, ordem: 1 },
  { id: 13, titulo: '5.3 ESCOPO', conteudo: '<p>O escopo inclui o <strong>Projeto Conceitual</strong> completo.</p>', ordem: 2 },
  { id: 14, titulo: '5.25 CONSIDERAÇÃO FINAL', conteudo: 'Final.', ordem: 3 },
];
const htmlDo = (clausulas) => gerarHTMLPropostaPremiumV2(PROPOSTA, [], TOTAIS, { clausulas_custom: clausulas }, 'http://127.0.0.1:9', false, true, {});

let container; let root;
function servidor() {
  const estado = { linhas: GRAVADAS.map((c) => ({ ...c })) };
  api.get.mockImplementation((url) => {
    if (url === '/propostas/7/premium?embed=1') return Promise.resolve({ data: htmlDo(estado.linhas) });
    if (url === '/propostas/7/clausulas') return Promise.resolve({ data: { clausulas: estado.linhas, isDefault: false } });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 999 } });
  api.put.mockImplementation((url, corpo) => {
    const m = /\/propostas\/7\/clausulas\/(\d+)$/.exec(url);
    const linha = m && estado.linhas.find((c) => String(c.id) === m[1]);
    if (linha) Object.assign(linha, { titulo: corpo.titulo, conteudo: corpo.conteudo });
    return Promise.resolve({ data: { ok: true } });
  });
  api.delete.mockResolvedValue({ data: { ok: true } });
  return htmlDo(estado.linhas);
}
const espera = async (n = 10) => { for (let k = 0; k < n; k++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

async function abrir(html) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/propostas/7/preview']}>
        <Routes><Route path="/propostas/:id/preview" element={<PropostaPreviewEditavel />} /></Routes>
      </MemoryRouter>
    );
  });
  await espera();
  const iframe = container.querySelector('iframe.ppe-iframe');
  expect(iframe).toBeTruthy();
  const doc = iframe.contentDocument;
  await act(async () => {
    doc.open(); doc.write(html); doc.close();
    try { iframe.contentWindow.paginateProposalContent(); } catch (e) { /* o load do proprio script tambem pagina */ }
    iframe.dispatchEvent(new Event('load'));
  });
  await espera();
  // guarda: a clausula chegou com o negrito do banco e o marcador resolvido (senao o cenario nao prova nada)
  const fonte = doc.getElementById('proposalSource');
  expect(fonte.innerHTML).toContain('<strong>Projeto Conceitual</strong>');
  expect(fonte.textContent).toContain('Emitida em 20/10/2026');
  return doc;
}
/** o gesto: mexer no corpo da clausula na pagina gerada (o input sincroniza com o #proposalSource, como a barra de formatacao faz) */
async function mexer(doc, key, transforma) {
  const els = [...doc.querySelectorAll(`.proposal-page[data-generated="1"] [data-clausula-key="${key}"] [data-clausula-campo="conteudo"]`)];
  expect(els.length).toBeGreaterThan(0);
  const el = els[0];
  expect(el.contentEditable).toBe('true');
  await act(async () => { el.innerHTML = transforma(el.innerHTML); el.dispatchEvent(new Event('input')); });
}
async function salvar() {
  const b = [...container.querySelectorAll('.ppe-toolbar-actions button')].find((x) => /Salvar/.test(x.textContent) && !/revis/i.test(x.textContent));
  expect(b).toBeTruthy();
  expect(b.disabled).toBe(false);
  await act(async () => { b.click(); });
  await espera(20);
}
const putDe = (id) => api.put.mock.calls.filter(([u]) => u === `/propostas/7/clausulas/${id}`);

test('so negrito numa clausula de texto (o texto nao muda): grava, com o <b>', async () => {
  const doc = await abrir(servidor());
  await mexer(doc, '11', (h) => h.replace('objeto', '<b>objeto</b>'));
  await salvar();
  expect(putDe(11)).toHaveLength(1);
  expect(putDe(11)[0][1].conteudo).toContain('<b>objeto</b>');
  expect(putDe(14)).toEqual([]);
});

test('editar o texto de uma clausula que JA tinha negrito: o negrito fica (antes ia so o texto e sumia)', async () => {
  const doc = await abrir(servidor());
  await mexer(doc, '13', (h) => h.replace('completo', 'completo e revisado'));
  await salvar();
  expect(putDe(13)).toHaveLength(1);
  const c = putDe(13)[0][1].conteudo;
  expect(c).toContain('<strong>Projeto Conceitual</strong>');
  expect(c).toContain('completo e revisado');
});

test('negrito na clausula do marcador: o marcador volta, a data nao e gravada', async () => {
  const doc = await abrir(servidor());
  await mexer(doc, '12', (h) => h.replace('30 dias', '<b>30 dias</b>'));
  await salvar();
  expect(putDe(12)).toHaveLength(1);
  const c = putDe(12)[0][1].conteudo;
  expect(c).toContain('{{proposal.date}}');
  expect(c).toContain('<b>30 dias</b>');
  expect(c).not.toContain('20/10/2026');
});

test('clausula de texto editada so no texto: vai texto, como sempre; clausula com negrito intocada: nenhum PUT', async () => {
  const doc = await abrir(servidor());
  await mexer(doc, '11', (h) => h.replace('da proposta', 'desta proposta'));
  await salvar();
  expect(putDe(11)[0][1].conteudo).toBe('Texto do objeto desta proposta.');
  expect(putDe(13)).toEqual([]);
});
