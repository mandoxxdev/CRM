/**
 * Tela da fila de inspeções (Etapa 5, Task 6).
 *
 * O backend (Task 4/5) já garante que aprovado+reprovado precisa fechar com o retido, valida
 * `encaminhamento` e exige justificativa em bloqueio/desbloqueio. Estes testes cobrem o que a
 * UI faz ANTES de bater no servidor — cada caso corresponde a um jeito de a tela deixar passar
 * uma decisão que o servidor recusaria, ou pior, uma que o servidor aceitaria mas que perde
 * material no limbo por descuido de digitação.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/InspecoesAlmoxarifado --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import InspecoesAlmoxarifado from './InspecoesAlmoxarifado';
import api from '../../services/api';
import { toast } from 'react-toastify';
// Etapa 249 (RN-249.09): a resposta REAL de `GET /materiais/:id/lotes-para-bloquear`, gravada pelo teste da rota
// (`server/tests/api/bloquearIndicandoOLote.api.test.js`, CRM_GRAVAR_FIXTURE=1) — regrave quando o servidor mudar.
import LOTES_PARA_BLOQUEAR from './__fixtures__/lotesParaBloquearDoServidor.json';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

// Permissões liberadas: o alvo aqui é o comportamento da tela, e o gate real é do servidor.
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({
    perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));

const PENDENTE = {
  item_id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm',
  material_unidade: 'PC', quantidade_retida: 100, recebimento_id: 55,
  recebimento_numero: 'REC-55', nota_fiscal: 'NF-999', data_entrada: '2026-08-08T10:00:00Z',
};

// Plano de inspeção (Etapa 27) do material 10. Os desvios são COM SINAL: o primeiro é
// unilateral (+0.005/+0.021 — a faixa inteira fica ACIMA do nominal) justamente para pegar a
// conta errada `nominal − |inf|`; o segundo é o ±0.1 comum.
const PLANO_DIAMETRO = {
  id: 1, material_id: 10, caracteristica: 'Diâmetro', unidade: 'mm',
  valor_nominal: 10, desvio_inferior: 0.005, desvio_superior: 0.021, ativo: 1,
};
const PLANO_ESPESSURA = {
  id: 2, material_id: 10, caracteristica: 'Espessura', unidade: 'mm',
  valor_nominal: 12.3, desvio_inferior: -0.1, desvio_superior: 0.1, ativo: 1,
};

// `calibracao_vigente`: true (vigente), false (vencida — o servidor recusa) e null (não exige).
const FERRAMENTAS = [
  { id: 1, nome: 'Paquímetro', codigo_patrimonio: 'PAQ-1', exige_calibracao: 1, calibracao_vigente: true },
  { id: 2, nome: 'Micrômetro', codigo_patrimonio: 'MIC-2', exige_calibracao: 1, calibracao_vigente: false },
  { id: 3, nome: 'Régua', codigo_patrimonio: 'REG-3', exige_calibracao: 0, calibracao_vigente: null },
];

// Etapa 29, Task 3b — uma inspeção decidida no shape C1, para a aba Histórico. Material
// DIFERENTE do pendente de propósito: a asserção "a tabela de pendentes sumiu" procura o
// recebimento REC-55, e se o histórico tivesse o mesmo texto a sabotagem "renderizar junto"
// passaria despercebida.
const HISTORICO = [{
  id: 7, recebimento_numero: 'REC-2026-055', nota_fiscal: 'NF-777',
  material_codigo: 'ALM-0010', material_nome: 'Eixo Retificado 10mm', material_unidade: 'PC',
  quantidade_aprovada: 8, quantidade_reprovada: 2, conforme: 0,
  divergencia_quantidade: 0, divergencia_dimensional: 1, certificado_ausente: 0,
  dano_fisico: 0, material_incorreto: 0, encaminhamento: 'DEVOLVER',
  observacoes: 'Diametro fora', responsavel_nome: 'Carlos Lima',
  data_inspecao: '2026-08-28T14:30:00Z', medidas_total: 2, medidas_nao_conformes: 1,
}];

let container;
let root;
let pendentesDoBanco;
let planoDoBanco;
let ferramentasDoBanco;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  pendentesDoBanco = [PENDENTE];
  planoDoBanco = [];
  ferramentasDoBanco = FERRAMENTAS;
  // Implementações aqui, não na fábrica do jest.mock: clearAllMocks apaga implementações e só
  // o primeiro teste teria dados.
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
    if (url === '/almoxarifado/estoque') {
      return Promise.resolve({
        data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 0 }],
      });
    }
    if (url === '/almoxarifado/planos-inspecao') return Promise.resolve({ data: planoDoBanco });
    if (url === '/almoxarifado/ferramentas') return Promise.resolve({ data: ferramentasDoBanco });
    if (url === '/almoxarifado/inspecoes/historico') return Promise.resolve({ data: HISTORICO });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { success: true } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function renderizar() {
  await act(async () => {
    root.render(<MemoryRouter><InspecoesAlmoxarifado /></MemoryRouter>);
  });
}

const linhas = () => [...container.querySelectorAll('.almox-table tbody tr')];

/** Abre o modal de decisão da linha (botão "Decidir inspeção"). */
async function abrirDecisao(indiceLinha) {
  const botao = [...linhas()[indiceLinha].querySelectorAll('.almox-btn-icon')]
    .find((b) => b.getAttribute('title')?.includes('Decidir'));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

/** Abre o modal de bloqueio/desbloqueio avulso pelo botão do cabeçalho. */
async function abrirAjuste(textoBotao) {
  const botao = [...container.querySelectorAll('.almox-header-actions button')]
    .find((b) => b.textContent.trim().includes(textoBotao));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

/** Campo do modal aberto, localizado pelo texto do <label>. */
function campoPorLabel(rotulo) {
  const grupo = [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((g) => g.querySelector('label')?.textContent.replace('*', '').trim() === rotulo);
  return grupo.querySelector('input, textarea, select');
}

/** Variante que devolve null em vez de estourar quando o campo não existe. */
function campoPorLabelOuNull(rotulo) {
  const grupo = [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((g) => g.querySelector('label')?.textContent.replace('*', '').trim() === rotulo);
  return grupo ? grupo.querySelector('input, textarea, select') : null;
}

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype
    : elemento.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

/** Botão do rodapé do modal pelo texto. */
async function clicarBotaoModal(texto) {
  const botao = [...container.querySelectorAll('.almox-modal-footer button')]
    .find((b) => b.textContent.trim() === texto);
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

describe('InspecoesAlmoxarifado — fila e decisão', () => {
  test('mostra a quantidade retida', async () => {
    await renderizar();
    expect(linhas()[0].textContent).toContain('100 PC');
  });

  test('lista vazia mostra o estado vazio do módulo', async () => {
    pendentesDoBanco = [];
    await renderizar();
    expect(container.querySelector('.almox-empty')).not.toBeNull();
  });

  test('aprovado + reprovado que não fecha com o retido não chama a API', async () => {
    await renderizar();
    await abrirDecisao(0);
    preencher(campoPorLabel('Quantidade aprovada'), '50');
    preencher(campoPorLabel('Quantidade reprovada'), '10');   // 60 ≠ 100
    await clicarBotaoModal('Salvar');
    // Deixar passar mandaria 40 unidades para o limbo: saem da fila e ficam retidas para sempre.
    expect(api.post).not.toHaveBeenCalled();
  });

  test('conta que não fecha continua bloqueada mesmo com observação preenchida', async () => {
    // Isola a regra de fechamento da regra de "reprovar exige observação": sem preencher
    // Observações, os dois guardas bloqueiam o mesmo clique e um bug no fechamento passaria
    // despercebido (foi o que o controle positivo desta task pegou na primeira versão do teste
    // acima — mutar só a regra de fechamento não derrubava nada porque a de observação também
    // barrava). Com Observações preenchida, só o fechamento pode estar segurando o Salvar aqui.
    await renderizar();
    await abrirDecisao(0);
    preencher(campoPorLabel('Quantidade aprovada'), '50');
    preencher(campoPorLabel('Quantidade reprovada'), '10');   // 60 ≠ 100
    preencher(campoPorLabel('Observações'), 'preenchida só para isolar a regra de fechamento');
    await clicarBotaoModal('Salvar');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('a conta fechando envia aprovado e reprovado', async () => {
    await renderizar();
    await abrirDecisao(0);
    preencher(campoPorLabel('Quantidade aprovada'), '90');
    preencher(campoPorLabel('Quantidade reprovada'), '10');
    preencher(campoPorLabel('Observações'), '10 amassadas');
    await clicarBotaoModal('Salvar');
    expect(api.post).toHaveBeenCalledWith(
      '/almoxarifado/recebimentos/itens/1/inspecionar',
      expect.objectContaining({ quantidade_aprovada: 90, quantidade_reprovada: 10 }));
  });

  test('reprovar sem observação não chama a API', async () => {
    await renderizar();
    await abrirDecisao(0);
    preencher(campoPorLabel('Quantidade aprovada'), '0');
    preencher(campoPorLabel('Quantidade reprovada'), '100');
    await clicarBotaoModal('Salvar');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('encaminhamento só aparece quando há quantidade reprovada', async () => {
    await renderizar();
    await abrirDecisao(0);
    preencher(campoPorLabel('Quantidade aprovada'), '100');
    preencher(campoPorLabel('Quantidade reprovada'), '0');
    expect(campoPorLabelOuNull('Encaminhamento')).toBeNull();
    preencher(campoPorLabel('Quantidade reprovada'), '5');
    expect(campoPorLabelOuNull('Encaminhamento')).not.toBeNull();
  });

  test('aprovar tudo (caso comum) já vem pré-preenchido e fecha de primeira', async () => {
    // Decisão de UX: aprovada nasce = retido, reprovada nasce = 0. Aprovar o lote inteiro é o
    // caso comum (recebimento sem defeito) — sem pré-preencher, o inspetor digitaria "100" toda
    // vez só para confirmar o óbvio. Continua editável: os testes acima provam que dá para mudar.
    await renderizar();
    await abrirDecisao(0);
    expect(campoPorLabel('Quantidade aprovada').value).toBe('100');
    expect(campoPorLabel('Quantidade reprovada').value).toBe('0');
    await clicarBotaoModal('Salvar');
    expect(api.post).toHaveBeenCalledWith(
      '/almoxarifado/recebimentos/itens/1/inspecionar',
      expect.objectContaining({ quantidade_aprovada: 100, quantidade_reprovada: 0 }));
  });
});

describe('InspecoesAlmoxarifado — bloqueio/desbloqueio avulso de material', () => {
  test('bloquear sem justificativa não chama a API', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    preencher(campoPorLabel('Material'), '10');
    preencher(campoPorLabel('Quantidade'), '5');
    await clicarBotaoModal('Confirmar');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('bloquear com material, quantidade e justificativa chama o endpoint de bloquear', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    preencher(campoPorLabel('Material'), '10');
    preencher(campoPorLabel('Quantidade'), '5');
    preencher(campoPorLabel('Justificativa'), 'Avaria encontrada na prateleira');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', {
      quantidade: 5, justificativa: 'Avaria encontrada na prateleira',
    });
  });

  test('desbloquear chama o endpoint de desbloquear, não o de bloquear', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    preencher(campoPorLabel('Material'), '10');
    preencher(campoPorLabel('Quantidade'), '5');
    preencher(campoPorLabel('Justificativa'), 'Reinspecionado, conforme');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', {
      quantidade: 5, justificativa: 'Reinspecionado, conforme',
    });
  });
});

/*
 * Etapa 209 (RN-209.12, Fase 2 itens 1 e 6) — o campo Lote na janela Desbloquear.
 *
 * Mock só da fronteira HTTP, contra o contrato do `GET /almoxarifado/materiais/:id/bloqueado-por-lote`
 * (`{ material_id, total, sem_lote, lotes: [{ lote_id, codigo, quantidade }] }`). O GET vale para TODO material
 * escolhido — o 11 aqui é `controle_lote: 0` e mesmo assim tem lote bloqueado (saída com lote, devolução para
 * Quarentena, RN-209.02b): com o campo só para `controle_lote`, a peça ficava presa na quarentena.
 */
describe('InspecoesAlmoxarifado — Lote no Desbloquear (Etapa 209)', () => {
  const MATERIAIS = [
    { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 5, controle_lote: 1 },
    { id: 11, codigo: 'MAT-2', nome: 'Parafuso M8', unidade: 'PC', quantidade_bloqueada: 2, controle_lote: 0 },
    { id: 12, codigo: 'MAT-3', nome: 'Arruela', unidade: 'PC', quantidade_bloqueada: 4, controle_lote: 0 },
  ];
  let porMaterial;
  const chamadasBloqueio = () => api.get.mock.calls.filter(([u]) => /\/bloqueado-por-lote$/.test(u)).map(([u]) => u);
  const opcoesLote = () => [...campoPorLabel('Lote').options].map((o) => [o.value, o.textContent]);

  beforeEach(() => {
    porMaterial = {
      10: { material_id: 10, total: 5, sem_lote: 3, lotes: [{ lote_id: 7, codigo: 'L1', quantidade: 2 }] },
      11: { material_id: 11, total: 2, sem_lote: 0, lotes: [{ lote_id: 9, codigo: 'L9', quantidade: 2 }] },
      12: { material_id: 12, total: 4, sem_lote: 4, lotes: [] },
    };
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/estoque') return Promise.resolve({ data: MATERIAIS });
      const m = url.match(/^\/almoxarifado\/materiais\/(\d+)\/bloqueado-por-lote$/);
      if (m) {
        const r = porMaterial[m[1]];
        return r instanceof Error ? Promise.reject(r) : Promise.resolve({ data: r });
      }
      return Promise.resolve({ data: [] });
    });
  });

  async function escolherMaterial(id) {
    await act(async () => {
      const el = campoPorLabel('Material');
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, id);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  test('(1) material com controle de lote: busca o GET, mostra o campo com os lotes e o "Sem lote", e o POST leva o lote', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    expect(chamadasBloqueio()).toEqual(['/almoxarifado/materiais/10/bloqueado-por-lote']);
    expect(opcoesLote()).toEqual([['', 'Selecione o lote'], ['7', 'L1 — 2 bloqueado(s)'], ['SEM_LOTE', 'Sem lote — 3']]);
    preencher(campoPorLabel('Lote'), '7');
    preencher(campoPorLabel('Quantidade'), '2');
    preencher(campoPorLabel('Justificativa'), 'Liberado da quarentena');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', {
      quantidade: 2, justificativa: 'Liberado da quarentena', lote_id: 7,
    });
  });

  test('(2) RN-209.02b: material SEM controle de lote com lote bloqueado também busca e mostra o campo', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('11');
    expect(chamadasBloqueio()).toEqual(['/almoxarifado/materiais/11/bloqueado-por-lote']);
    // sem_lote 0: a opção "Sem lote" não aparece.
    expect(opcoesLote()).toEqual([['', 'Selecione o lote'], ['9', 'L9 — 2 bloqueado(s)']]);
    preencher(campoPorLabel('Lote'), '9');
    preencher(campoPorLabel('Quantidade'), '2');
    preencher(campoPorLabel('Justificativa'), 'Liberado da quarentena');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/11/desbloquear', {
      quantidade: 2, justificativa: 'Liberado da quarentena', lote_id: 9,
    });
  });

  test('(3) com o campo à vista, confirmar sem escolher o lote avisa e não chama a API', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    preencher(campoPorLabel('Quantidade'), '2');
    preencher(campoPorLabel('Justificativa'), 'Liberado da quarentena');
    await clicarBotaoModal('Confirmar');
    expect(toast.error).toHaveBeenCalledWith('Selecione o lote');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('(4) "Sem lote" vai SEM lote_id (o servidor tira só do sem lote)', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    preencher(campoPorLabel('Lote'), 'SEM_LOTE');
    preencher(campoPorLabel('Quantidade'), '3');
    preencher(campoPorLabel('Justificativa'), 'Bloqueio antigo');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', {
      quantidade: 3, justificativa: 'Bloqueio antigo',
    });
  });

  test('(5) Fase 2 item 6: `lotes: []` não mostra nem exige o campo — o POST sai como antes', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('12');
    expect(chamadasBloqueio()).toEqual(['/almoxarifado/materiais/12/bloqueado-por-lote']);
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    preencher(campoPorLabel('Quantidade'), '4');
    preencher(campoPorLabel('Justificativa'), 'Reinspecionado');
    await clicarBotaoModal('Confirmar');
    expect(toast.error).not.toHaveBeenCalledWith('Selecione o lote');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/12/desbloquear', {
      quantidade: 4, justificativa: 'Reinspecionado',
    });
  });

  test('(5b) `lotes: []` e `sem_lote: 0` também não exige o campo', async () => {
    porMaterial[12] = { material_id: 12, total: 0, sem_lote: 0, lotes: [] };
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('12');
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    preencher(campoPorLabel('Quantidade'), '1');
    preencher(campoPorLabel('Justificativa'), 'x');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/12/desbloquear', { quantidade: 1, justificativa: 'x' });
  });

  test('(6) GET falhou: sem o campo, o POST sai como antes e a recusa do servidor (M1) vai literal ao toast', async () => {
    porMaterial[10] = new Error('rede');
    const M1 = 'Informe o lote: só 3 PC bloqueado(s) sem lote — o resto está em lote (L1: 2)';
    api.post.mockRejectedValue({ response: { data: { error: M1 } } });
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    expect(chamadasBloqueio()).toEqual(['/almoxarifado/materiais/10/bloqueado-por-lote']);
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    preencher(campoPorLabel('Quantidade'), '4');
    preencher(campoPorLabel('Justificativa'), 'Liberado');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/desbloquear', { quantidade: 4, justificativa: 'Liberado' });
    expect(toast.error).toHaveBeenCalledWith(M1);
  });

  test('(7) trocar de material zera o lote escolhido e troca as opções', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    preencher(campoPorLabel('Lote'), '7');
    await escolherMaterial('11');
    expect(campoPorLabel('Lote').value).toBe('');
    expect(opcoesLote().map(([v]) => v)).toEqual(['', '9']);
  });

  // Fase 5 (achado 4): a resposta ATRASADA do material anterior não pode trocar as opções do material escolhido agora.
  test('(7b) a resposta do GET do material anterior que chega depois é ignorada: as opções ficam as do último', async () => {
    let soltar10;
    porMaterial[10] = new Promise((resolve) => { soltar10 = resolve; });
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/materiais/10/bloqueado-por-lote'
      ? porMaterial[10].then((data) => ({ data }))
      : base(url)));
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    await escolherMaterial('11');
    expect(opcoesLote().map(([v]) => v)).toEqual(['', '9']); // metade positiva: as do 11
    await act(async () => { soltar10({ material_id: 10, total: 5, sem_lote: 3, lotes: [{ lote_id: 7, codigo: 'L1', quantidade: 2 }] }); });
    await act(async () => { await Promise.resolve(); });
    expect(opcoesLote().map(([v]) => v)).toEqual(['', '9']);
  });

  // Etapa 249 (MUDANCA DE REGRA, C500): este teste dizia "Bloquear não busca o bloqueado por lote nem mostra o campo (B1419)". O
  // Bloquear passou a ter o campo Lote — com OUTRA fonte (`/lotes-para-bloquear`, RN-249.10). O que continua: o Bloquear não lê o
  // bloqueado por lote (é a lista do Desbloquear).
  test('(8) Bloquear não busca o bloqueado por lote (é a lista do Desbloquear) — Etapa 249: busca os lotes para bloquear', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('10');
    expect(chamadasBloqueio()).toEqual([]);
    expect(api.get.mock.calls.map(([u]) => u)).toContain('/almoxarifado/materiais/10/lotes-para-bloquear');
  });
});

/*
 * Etapa 249 (RN-249.10, C500) — o campo Lote na janela Bloquear Material. Mock só da fronteira HTTP, com a resposta REAL do servidor
 * (fixture gravada pelo teste da rota): `{ material_id, lotes: [{ lote_id, codigo, saldo, livre }] }`.
 */
describe('InspecoesAlmoxarifado — Lote no Bloquear (Etapa 249)', () => {
  const MATERIAIS = [
    { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 0, controle_lote: 1 },
    { id: 12, codigo: 'MAT-3', nome: 'Arruela', unidade: 'PC', quantidade_bloqueada: 0, controle_lote: 0 },
  ];
  let porMaterial;
  const chamadasLotes = () => api.get.mock.calls.filter(([u]) => /\/lotes-para-bloquear$/.test(u)).map(([u]) => u);
  const opcoesLote = () => [...campoPorLabel('Lote').options].map((o) => [o.value, o.textContent]);
  const [LA, LB] = LOTES_PARA_BLOQUEAR.lotes;

  beforeEach(() => {
    porMaterial = {
      10: { ...LOTES_PARA_BLOQUEAR, material_id: 10 },
      12: { material_id: 12, lotes: [] },
    };
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/estoque') return Promise.resolve({ data: MATERIAIS });
      const m = url.match(/^\/almoxarifado\/materiais\/(\d+)\/lotes-para-bloquear$/);
      if (m) {
        const r = porMaterial[m[1]];
        return r instanceof Error ? Promise.reject(r) : Promise.resolve({ data: r });
      }
      return Promise.resolve({ data: [] });
    });
  });

  async function escolherMaterial(id) {
    await act(async () => {
      const el = campoPorLabel('Material');
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, id);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  test('(1) a fixture do servidor tem dois lotes com saldo (premissa)', () => {
    expect(LOTES_PARA_BLOQUEAR.lotes.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(LA).sort()).toEqual(['codigo', 'livre', 'lote_id', 'saldo']);
  });

  test('(2) com lotes: o campo Lote (opcional) com "Sem lote (não indicar)" e o livre de cada lote; o POST leva o lote escolhido', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('10');
    expect(chamadasLotes()).toEqual(['/almoxarifado/materiais/10/lotes-para-bloquear']);
    expect(opcoesLote()).toEqual([
      ['', 'Sem lote (não indicar)'],
      [String(LA.lote_id), `${LA.codigo} — ${LA.livre} livre(s) para bloquear`],
      [String(LB.lote_id), `${LB.codigo} — ${LB.livre} livre(s) para bloquear`],
    ]);
    const rotulo = [...container.querySelectorAll('.almox-modal .almox-field label')].find((l) => l.textContent.startsWith('Lote'));
    expect(rotulo.querySelector('.required')).toBeNull();
    preencher(campoPorLabel('Lote'), String(LB.lote_id));
    preencher(campoPorLabel('Quantidade'), '2');
    preencher(campoPorLabel('Justificativa'), 'Avaria no lote');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', {
      quantidade: 2, justificativa: 'Avaria no lote', lote_id: LB.lote_id,
    });
  });

  test('(2b) Fase 2 achado 7: lote com livre 0 aparece desabilitado (metade positiva: o outro continua habilitado)', async () => {
    porMaterial[10] = { material_id: 10, lotes: [{ ...LA, livre: 0 }, LB] };
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('10');
    const opcoes = [...campoPorLabel('Lote').options];
    expect(opcoes.map((o) => [o.value, o.disabled])).toEqual([['', false], [String(LA.lote_id), true], [String(LB.lote_id), false]]);
    expect(opcoes[1].textContent).toBe(`${LA.codigo} — 0 livre(s) para bloquear`);
  });

  test('(3) sem escolher o lote: o POST sai SEM lote_id (como antes) e sem aviso', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('10');
    expect(campoPorLabel('Lote').value).toBe('');
    preencher(campoPorLabel('Quantidade'), '1');
    preencher(campoPorLabel('Justificativa'), 'Avaria');
    await clicarBotaoModal('Confirmar');
    expect(toast.error).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 1, justificativa: 'Avaria' });
  });

  test('(4) `lotes: []` não mostra o campo; GET falhou também não — o POST sai como antes e a recusa do servidor vai literal', async () => {
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('12');
    expect(chamadasLotes()).toEqual(['/almoxarifado/materiais/12/lotes-para-bloquear']);
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    porMaterial[10] = new Error('rede');
    const recusa = 'Saldo livre do lote L1 insuficiente para bloquear: 1 UN';
    api.post.mockRejectedValue({ response: { data: { error: recusa } } });
    await escolherMaterial('10');
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    preencher(campoPorLabel('Quantidade'), '2');
    preencher(campoPorLabel('Justificativa'), 'Avaria');
    await clicarBotaoModal('Confirmar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/10/bloquear', { quantidade: 2, justificativa: 'Avaria' });
    expect(toast.error).toHaveBeenCalledWith(recusa);
  });

  test('(5) trocar de material zera o lote; a resposta atrasada do material anterior é ignorada', async () => {
    let soltar10;
    const atrasada = new Promise((resolve) => { soltar10 = resolve; });
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/materiais/10/lotes-para-bloquear'
      ? atrasada.then((data) => ({ data })) : base(url)));
    await renderizar();
    await abrirAjuste('Bloquear');
    await escolherMaterial('10');
    await escolherMaterial('12');
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    await act(async () => { soltar10({ ...LOTES_PARA_BLOQUEAR, material_id: 10 }); });
    await act(async () => { await Promise.resolve(); });
    expect(campoPorLabelOuNull('Lote')).toBeNull();
    // metade positiva: escolher o 10 de novo mostra o campo, sem lote escolhido
    api.get.mockImplementation(base);
    await escolherMaterial('10');
    expect(campoPorLabel('Lote').value).toBe('');
  });

  test('(6) o Desbloquear não busca os lotes para bloquear (a lista dele é o bloqueado por lote)', async () => {
    await renderizar();
    await abrirAjuste('Desbloquear');
    await escolherMaterial('10');
    expect(chamadasLotes()).toEqual([]);
  });
});

/*
 * Etapa 29 — medidas do plano dentro do modal de decisão (C3, RN-01..04, RN-07, RN-08).
 *
 * O que estes testes protegem, na ordem do plano:
 * - sem plano cadastrado, o modal é IDÊNTICO ao de sempre (compromisso da Etapa 27);
 * - a faixa exibida soma o desvio COM SINAL — `nominal − |inf|` erraria o plano unilateral;
 * - B60 à risca: com medida preenchida a caixa "Divergência dimensional" é do servidor
 *   (desabilitada E desmarcada), e o payload não leva a flag manual;
 * - o valor medido vai como STRING CRUA ('12,4' continua '12,4' — parseFloat faria 12 em silêncio).
 */
describe('InspecoesAlmoxarifado — medidas do plano de inspeção (Etapa 29)', () => {
  const textoModal = () => container.querySelector('.almox-modal')?.textContent || '';
  const linhasMedida = () => [...container.querySelectorAll('.almox-modal .almox-medida-linha')];
  const inputMedida = (i) => linhasMedida()[i].querySelector('input');
  const selectInstrumento = (i) => linhasMedida()[i].querySelector('select');
  const checkboxFlag = (rotulo) => [...container.querySelectorAll('.almox-modal input[type="checkbox"]')]
    .find((c) => c.closest('label')?.textContent.includes(rotulo));
  const chamadasGet = (url) => api.get.mock.calls.filter(([u]) => u === url);
  const payloadEnviado = () => api.post.mock.calls[0][1];

  const clicar = async (el) => {
    await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  };

  test('(1) sem plano cadastrado o modal é idêntico ao de hoje e não busca ferramentas', async () => {
    planoDoBanco = [];
    await renderizar();
    await abrirDecisao(0);
    expect(chamadasGet('/almoxarifado/planos-inspecao')[0][1]).toEqual({ params: { material_id: 10 } });
    expect(textoModal()).not.toContain('Medidas do plano');
    expect(linhasMedida()).toHaveLength(0);
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(0);
    // O resto do modal continua lá, como sempre.
    expect(campoPorLabel('Quantidade aprovada').value).toBe('100');
    expect(checkboxFlag('Divergência dimensional').disabled).toBe(false);
  });

  test('(2) com plano, um campo por característica com a faixa somada COM SINAL', async () => {
    planoDoBanco = [PLANO_DIAMETRO, PLANO_ESPESSURA];
    await renderizar();
    await abrirDecisao(0);
    expect(textoModal()).toContain('Medidas do plano');
    expect(linhasMedida()).toHaveLength(2);
    const rotulos = linhasMedida().map((l) => l.querySelector('label').textContent);
    // Unilateral: a faixa inteira fica ACIMA do nominal. `nominal − |inf|` daria 9.995 aqui.
    expect(rotulos[0]).toContain('Diâmetro (mm)');
    expect(rotulos[0]).toContain('nominal 10');
    expect(rotulos[0]).toContain('[10.005 ; 10.021]');
    // Simétrico, formatado pelas casas do plano (1 casa), sem lixo de ponto flutuante.
    expect(rotulos[1]).toContain('Espessura (mm)');
    expect(rotulos[1]).toContain('[12.2 ; 12.4]');
    // Entrada de texto com teclado decimal, não `type="number"` (achado 7).
    expect(inputMedida(0).getAttribute('type')).toBe('text');
    expect(inputMedida(0).getAttribute('inputmode')).toBe('decimal');
    expect(inputMedida(0).getAttribute('placeholder')).toBe('ex.: 12.40 (ponto decimal)');
    // Ferramentas só são buscadas porque há plano.
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(1);
    expect(selectInstrumento(0).options[0].textContent).toBe('— sem instrumento —');
    // Texto de ajuda fixo (achado 8).
    expect(textoModal()).toContain('Com medidas preenchidas, a divergência dimensional é calculada só pelas características que você mediu. Divergência em algo que o plano não mede — ou numa característica do plano que você deixou em branco — vai em Observações.');
  });

  test('(3) B60: medida preenchida desabilita E desmarca a divergência dimensional, o payload leva a string crua, e limpar devolve a caixa', async () => {
    planoDoBanco = [PLANO_ESPESSURA];
    // O servidor recusa: o modal fica aberto com os valores (RN-03) e dá para seguir mexendo.
    api.post.mockRejectedValue({ response: { data: { error: 'recusado pelo teste' } } });
    await renderizar();
    await abrirDecisao(0);

    // 1. Inspetor marca a caixa na mão...
    await clicar(checkboxFlag('Divergência dimensional'));
    expect(checkboxFlag('Divergência dimensional').checked).toBe(true);

    // 2. ...e preenche uma medida (com vírgula, de propósito: vai como está).
    preencher(inputMedida(0), '12,4');

    // 3. A caixa passa a ser do servidor: desabilitada E desmarcada, com o porquê ao lado.
    const caixa = checkboxFlag('Divergência dimensional');
    expect(caixa.disabled).toBe(true);
    expect(caixa.checked).toBe(false);
    expect(textoModal()).toContain('Derivada das medidas ao salvar — fora da tolerância liga sozinha');

    // 4. Salvar: a flag manual NÃO vai, e o valor vai como STRING CRUA.
    await clicarBotaoModal('Salvar');
    expect(api.post).toHaveBeenCalledWith(
      '/almoxarifado/recebimentos/itens/1/inspecionar',
      expect.not.objectContaining({ divergencia_dimensional: true }));
    const payload = payloadEnviado();
    expect(payload.medidas).toHaveLength(1);
    expect(payload.medidas[0].plano_id).toBe(2);
    expect(payload.medidas[0].valor_medido).toBe('12,4');
    expect(typeof payload.medidas[0].valor_medido).toBe('string');
    expect(container.querySelector('.almox-modal')).not.toBeNull();

    // 5. Limpar a medida devolve a caixa ao que era: habilitada e MARCADA de novo.
    preencher(inputMedida(0), '');
    const caixaDepois = checkboxFlag('Divergência dimensional');
    expect(caixaDepois.disabled).toBe(false);
    expect(caixaDepois.checked).toBe(true);
    expect(textoModal()).not.toContain('Derivada das medidas ao salvar');
  });

  test('(4) linha sem valor não entra: payload SEM a chave medidas, mesmo com instrumento escolhido', async () => {
    planoDoBanco = [PLANO_DIAMETRO, PLANO_ESPESSURA];
    await renderizar();
    await abrirDecisao(0);
    // Instrumento sem valor é ignorado (D3) — e só espaço não é valor.
    preencher(selectInstrumento(0), '1');
    preencher(inputMedida(1), '   ');
    // Sem medida de verdade, a caixa continua manual.
    expect(checkboxFlag('Divergência dimensional').disabled).toBe(false);
    await clicarBotaoModal('Salvar');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(Object.prototype.hasOwnProperty.call(payloadEnviado(), 'medidas')).toBe(false);
  });

  test('(5) instrumento com calibração vencida aparece rotulado e desabilitado; sem exigência aparece normal', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    await renderizar();
    await abrirDecisao(0);
    const opcoes = [...selectInstrumento(0).options];
    const porValor = (v) => opcoes.find((o) => o.value === v);
    expect(porValor('2').textContent).toContain('(calibração vencida)');
    expect(porValor('2').disabled).toBe(true);
    expect(porValor('1').textContent).not.toContain('(calibração vencida)');
    expect(porValor('1').disabled).toBe(false);
    expect(porValor('3').textContent).not.toContain('(calibração vencida)');
    expect(porValor('3').disabled).toBe(false);
    // Instrumento escolhido acompanha a medida no payload.
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '1');
    await clicarBotaoModal('Salvar');
    expect(payloadEnviado().medidas[0]).toEqual({ plano_id: 1, valor_medido: '10.01', ferramenta_id: 1 });
  });

  test('(5b) [RN-286.06] baixado, perdido, avariado, em manutenção e bloqueado aparecem desabilitados com o motivo, mesmo com calibração vigente; emprestado e sem status são oferecidos', async () => {
    // Etapa 286 (B1676): até a 286 este teste afirmava "perdido continua oferecido" — era o furo declarado da B1146, não uma regra.
    planoDoBanco = [PLANO_DIAMETRO];
    ferramentasDoBanco = [
      ...FERRAMENTAS,
      { id: 4, nome: 'Torquímetro', codigo_patrimonio: 'TOR-4', exige_calibracao: 1, calibracao_vigente: true, status: 'BAIXADA' },
      { id: 5, nome: 'Trena', codigo_patrimonio: 'TRE-5', exige_calibracao: 0, calibracao_vigente: null, status: 'PERDIDA' },
      { id: 6, nome: 'Relógio', codigo_patrimonio: 'REL-6', exige_calibracao: 1, calibracao_vigente: true, status: 'AVARIADA' },
      { id: 7, nome: 'Calibrador', codigo_patrimonio: 'CAL-7', exige_calibracao: 1, calibracao_vigente: true, status: 'EM_MANUTENCAO' },
      { id: 8, nome: 'Goniômetro', codigo_patrimonio: 'GON-8', exige_calibracao: 0, calibracao_vigente: null, status: 'BLOQUEADA' },
      { id: 9, nome: 'Esquadro', codigo_patrimonio: 'ESQ-9', exige_calibracao: 0, calibracao_vigente: null, status: 'EMPRESTADA' },
      // perdido E vencido: a situação vence o rótulo de calibração (os dois não aparecem juntos)
      { id: 10, nome: 'Súbito', codigo_patrimonio: 'SUB-10', exige_calibracao: 1, calibracao_vigente: false, status: 'PERDIDA' },
    ];
    await renderizar();
    await abrirDecisao(0);
    const opcoes = [...selectInstrumento(0).options];
    const porValor = (v) => opcoes.find((o) => o.value === v);
    expect(porValor('4').textContent).toBe('Torquímetro (TOR-4) (baixada — não mede)');
    expect(porValor('5').textContent).toBe('Trena (TRE-5) (perdida — não mede)');
    expect(porValor('6').textContent).toBe('Relógio (REL-6) (avariada — não mede)');
    expect(porValor('7').textContent).toBe('Calibrador (CAL-7) (em manutenção — não mede)');
    expect(porValor('8').textContent).toBe('Goniômetro (GON-8) (bloqueada — não mede)');
    expect(porValor('10').textContent).toBe('Súbito (SUB-10) (perdida — não mede)');
    ['4', '5', '6', '7', '8', '10'].forEach((v) => expect(porValor(v).disabled).toBe(true));
    expect(porValor('9').textContent).toBe('Esquadro (ESQ-9)');
    expect(porValor('9').disabled).toBe(false);
    expect(porValor('1').disabled).toBe(false); // sem `status` na fixture: mede
    expect(porValor('3').disabled).toBe(false);
  });

  test('(5c) [RN-286.07] instrumento em uso com restrição: rótulo, aviso ao escolher e o Salvar envia normalmente', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    ferramentasDoBanco = [
      ...FERRAMENTAS,
      { id: 11, nome: 'Paquímetro digital', codigo_patrimonio: 'PAQ-11', exige_calibracao: 1, calibracao_vigente: true, status: 'DISPONIVEL',
        restricao: { manutencao_id: 3, observacoes: 'Não usar acima de 100 mm', data_fim: '2026-11-30 12:00:00' } },
      { id: 12, nome: 'Trena longa', codigo_patrimonio: 'TRE-12', exige_calibracao: 0, calibracao_vigente: null, status: 'DISPONIVEL',
        restricao: { manutencao_id: 4, observacoes: 'Só medida interna.', data_fim: '2026-11-30 12:00:00' } },
      { id: 13, nome: 'Régua curta', codigo_patrimonio: 'REG-13', exige_calibracao: 0, calibracao_vigente: null, status: 'DISPONIVEL',
        restricao: { manutencao_id: 5, observacoes: null, data_fim: '2026-11-30 12:00:00' } },
      // restrição em instrumento que não mede: só o motivo da situação, sem o rótulo nem o aviso da restrição
      { id: 14, nome: 'Paquímetro velho', codigo_patrimonio: 'PAQ-14', exige_calibracao: 0, calibracao_vigente: null, status: 'BAIXADA',
        restricao: { manutencao_id: 6, observacoes: 'Motivo antigo', data_fim: '2026-11-30 12:00:00' } },
    ];
    await renderizar();
    await abrirDecisao(0);
    const porValor = (v) => [...selectInstrumento(0).options].find((o) => o.value === v);
    expect(porValor('11').textContent).toBe('Paquímetro digital (PAQ-11) (uso com restrição)');
    expect(porValor('11').disabled).toBe(false);
    expect(porValor('14').textContent).toBe('Paquímetro velho (PAQ-14) (baixada — não mede)');
    // Nada escolhido: sem aviso (a metade positiva vem logo abaixo)
    expect(textoModal()).not.toContain('voltou da manutenção');
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '11');
    expect(textoModal()).toContain('Este instrumento voltou da manutenção em uso com restrição: Não usar acima de 100 mm. Confira antes de medir.');
    preencher(selectInstrumento(0), '12');
    expect(textoModal()).toContain('Este instrumento voltou da manutenção em uso com restrição: Só medida interna. Confira antes de medir.');
    preencher(selectInstrumento(0), '13');
    expect(textoModal()).toContain('Este instrumento voltou da manutenção em uso com restrição. Confira antes de medir.');
    // Fase 5: o instrumento que não mede não mostra o aviso da restrição, mesmo escolhido à força (a opção é desabilitada)
    preencher(selectInstrumento(0), '14');
    expect(selectInstrumento(0).value).toBe('14');
    expect(textoModal()).not.toContain('voltou da manutenção');
    preencher(selectInstrumento(0), '11');
    await clicarBotaoModal('Salvar');
    expect(payloadEnviado().medidas[0]).toEqual({ plano_id: 1, valor_medido: '10.01', ferramenta_id: 11 });
  });

  test('(5d) [RN-286.08] recusa pelo instrumento: toast literal, lista buscada de novo, o instrumento que não mede volta para "sem instrumento" e o valor fica', async () => {
    planoDoBanco = [PLANO_DIAMETRO, PLANO_ESPESSURA];
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '1');
    preencher(inputMedida(1), '12.3');
    preencher(selectInstrumento(1), '3');
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(1);
    // Com a janela aberta, o Paquímetro (1) foi dado como avariado.
    ferramentasDoBanco = FERRAMENTAS.map((f) => (f.id === 1 ? { ...f, status: 'AVARIADA' } : f));
    api.post.mockRejectedValue({ response: { status: 400, data: { error: 'Ferramenta avariada não pode ser usada em medição (Paquímetro)' } } });
    await clicarBotaoModal('Salvar');
    await act(async () => {});
    expect(toast.error).toHaveBeenCalledWith('Ferramenta avariada não pode ser usada em medição (Paquímetro)');
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(2);
    expect([...selectInstrumento(0).options].find((o) => o.value === '1').textContent).toBe('Paquímetro (PAQ-1) (avariada — não mede)');
    expect(selectInstrumento(0).value).toBe('');
    expect(selectInstrumento(1).value).toBe('3');
    expect(inputMedida(0).value).toBe('10.01');
    expect(container.querySelector('.almox-modal')).not.toBeNull();
    // O próximo Salvar vai sem o instrumento recusado e com o outro intacto.
    api.post.mockResolvedValue({ data: { success: true, medidas_registradas: 2, divergencia_dimensional: 0 } });
    await clicarBotaoModal('Salvar');
    const ultimo = api.post.mock.calls[api.post.mock.calls.length - 1][1];
    expect(ultimo.medidas[0]).toEqual({ plano_id: 1, valor_medido: '10.01' });
    expect(ultimo.medidas[1]).toEqual({ plano_id: 2, valor_medido: '12.3', ferramenta_id: 3 });
  });

  test('(5e) [RN-286.08] instrumento desativado com a janela aberta (404): a lista é buscada de novo e a linha volta para "sem instrumento"; recusa que não é do instrumento não busca', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '3');
    // Recusa que não é do instrumento: não busca de novo
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Informe uma observação' } } });
    await clicarBotaoModal('Salvar');
    await act(async () => {});
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(1);
    expect(selectInstrumento(0).value).toBe('3');
    // A Régua (3) foi desativada: some da lista e a rota responde 404.
    ferramentasDoBanco = FERRAMENTAS.filter((f) => f.id !== 3);
    api.post.mockRejectedValueOnce({ response: { status: 404, data: { error: 'Ferramenta não encontrada' } } });
    await clicarBotaoModal('Salvar');
    await act(async () => {});
    expect(toast.error).toHaveBeenCalledWith('Ferramenta não encontrada');
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(2);
    expect(selectInstrumento(0).value).toBe('');
    expect(inputMedida(0).value).toBe('10.01');
    // O select vazio não basta (com o id sumido da lista ele mostraria "sem instrumento" de qualquer jeito): o estado tem de ter
    // largado o id — o próximo Salvar vai sem instrumento, não com o 3 que daria 404 de novo.
    api.post.mockResolvedValueOnce({ data: { success: true, medidas_registradas: 1, divergencia_dimensional: 0 } });
    await clicarBotaoModal('Salvar');
    const ultimo = api.post.mock.calls[api.post.mock.calls.length - 1][1];
    expect(ultimo.medidas[0]).toEqual({ plano_id: 1, valor_medido: '10.01' });
  });

  test('(5f) [RN-286.08] recusa por calibração vencida também busca a lista de novo e larga o instrumento vencido (Fase 5)', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '1');
    // A calibração do Paquímetro (1) venceu com a janela aberta.
    ferramentasDoBanco = FERRAMENTAS.map((f) => (f.id === 1 ? { ...f, calibracao_vigente: false } : f));
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Ferramenta com calibração vencida ou sem calibração registrada (Paquímetro)' } } });
    await clicarBotaoModal('Salvar');
    await act(async () => {});
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(2);
    expect([...selectInstrumento(0).options].find((o) => o.value === '1').textContent).toBe('Paquímetro (PAQ-1) (calibração vencida)');
    expect(selectInstrumento(0).value).toBe('');
    api.post.mockResolvedValueOnce({ data: { success: true, medidas_registradas: 1, divergencia_dimensional: 0 } });
    await clicarBotaoModal('Salvar');
    const ultimo = api.post.mock.calls[api.post.mock.calls.length - 1][1];
    expect(ultimo.medidas[0]).toEqual({ plano_id: 1, valor_medido: '10.01' });
  });

  test('(5g) [RN-286.08] a recarga atrasada de uma janela fechada não mexe na janela aberta depois (Fase 5)', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    let soltarRecarga;
    let chamadas = 0;
    const getPadrao = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/almoxarifado/ferramentas') {
        chamadas += 1;
        // a 2ª chamada é a recarga da janela A: fica pendurada e volta com o Paquímetro avariado
        if (chamadas === 2) return new Promise((resolve) => { soltarRecarga = resolve; });
      }
      return getPadrao(url, cfg);
    });
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.01');
    preencher(selectInstrumento(0), '1');
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Ferramenta avariada não pode ser usada em medição (Paquímetro)' } } });
    await clicarBotaoModal('Salvar');
    await act(async () => {});
    expect(chamadas).toBe(2);
    // Fecha a janela A e abre a B, que escolhe o Paquímetro (que, nela, mede).
    await clicarBotaoModal('Cancelar');
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.02');
    preencher(selectInstrumento(0), '1');
    expect(selectInstrumento(0).value).toBe('1');
    // A recarga de A chega agora: não pode pousar em B.
    await act(async () => {
      soltarRecarga({ data: FERRAMENTAS.map((f) => (f.id === 1 ? { ...f, status: 'AVARIADA' } : f)) });
    });
    expect(selectInstrumento(0).value).toBe('1');
    expect([...selectInstrumento(0).options].find((o) => o.value === '1').textContent).toBe('Paquímetro (PAQ-1)');
  });

  test('(6) recusa do servidor vai literal ao toast e o modal continua aberto com os valores', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    api.post.mockRejectedValue({
      response: { data: { error: 'Ferramenta com calibração vencida ou sem calibração registrada (Micrômetro)' } },
    });
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.03');
    await clicarBotaoModal('Salvar');
    expect(toast.error).toHaveBeenCalledWith('Ferramenta com calibração vencida ou sem calibração registrada (Micrômetro)');
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector('.almox-modal')).not.toBeNull();
    expect(inputMedida(0).value).toBe('10.03');
  });

  test('(7) o toast de sucesso diz o resultado do servidor quando houve medidas', async () => {
    planoDoBanco = [PLANO_DIAMETRO, PLANO_ESPESSURA];
    api.post.mockResolvedValue({ data: { divergencia_dimensional: 1, medidas_registradas: 2 } });
    await renderizar();
    await abrirDecisao(0);
    preencher(inputMedida(0), '10.03');
    preencher(inputMedida(1), '12.5');
    await clicarBotaoModal('Salvar');
    expect(toast.success).toHaveBeenCalledWith('Inspeção registrada! Divergência dimensional: sim (2 medidas)');
  });

  test('(7b) sem medidas registradas na resposta, o toast é o de sempre', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    await renderizar();
    await abrirDecisao(0);
    // Mock padrão: `{ success: true }`, sem `medidas_registradas` (achado 6).
    await clicarBotaoModal('Salvar');
    expect(toast.success).toHaveBeenCalledWith('Inspeção registrada!');
    expect(toast.warn).not.toHaveBeenCalled();
  });

  test('(7c) Etapa 229 (B1512): com lote_impedido na resposta, além do sucesso, avisa que o lote continua impedido', async () => {
    planoDoBanco = [PLANO_DIAMETRO];
    api.post.mockResolvedValue({ data: { id: 9, medidas_registradas: 0, lote_impedido: 'L-77' } });
    await renderizar();
    await abrirDecisao(0);
    await clicarBotaoModal('Salvar');
    expect(toast.success).toHaveBeenCalledWith('Inspeção registrada!');
    expect(toast.warn).toHaveBeenCalledWith('O lote L-77 continua bloqueado, reprovado ou vencido: as peças aprovadas vão para quem '
      + 'espera quando o lote for liberado.');
  });

  /*
   * (9) a (12) nasceram da revisão adversarial da Etapa 29, que aplicou 19 sabotagens e achou
   * três mutantes SOBREVIVENTES nesta suíte. Cada teste abaixo mata um deles.
   */

  // Mutante sobrevivente: trocar `.toFixed(casas)` por `String(...)` deixava os 24 cenários
  // verdes, porque as duas fixtures (`12.3 ± 0.1` e `10 +0.005/+0.021`) são exatamente
  // representáveis em ponto flutuante — `12.3 + 0.1` dá 12.4 cravado. A âncora do `toFixed` tem
  // de ser um par que PRODUZ lixo: `1.1 − 0.1` é 1.0000000000000002 e `1.1 + 0.1` é
  // 1.2000000000000002. Sem o `toFixed`, o rótulo sai com os dois lixos à vista.
  test('(9) a faixa é formatada pelas casas do plano: 1.1 ±0.1 sai [1.0 ; 1.2], nunca 1.2000000000000002', async () => {
    planoDoBanco = [{
      id: 9, material_id: 10, caracteristica: 'Folga', unidade: 'mm',
      valor_nominal: 1.1, desvio_inferior: -0.1, desvio_superior: 0.1, ativo: 1,
    }];
    await renderizar();
    await abrirDecisao(0);
    const rotulo = linhasMedida()[0].querySelector('label').textContent;
    expect(rotulo).toContain('[1.0 ; 1.2]');
    expect(rotulo).not.toContain('1.2000000000000002');
    expect(rotulo).not.toContain('1.0000000000000002');
  });

  // Mutante sobrevivente: comentar `setMedidas({})` em `abrirDecisao` não derrubava nada. O
  // efeito real é gravar a medida de um item NO OUTRO: mesmo material, `plano_id` válido, o
  // servidor aceita sem pestanejar.
  test('(10) as medidas NÃO sobrevivem de um item para o próximo (mesmo material)', async () => {
    pendentesDoBanco = [PENDENTE, { ...PENDENTE, item_id: 2, recebimento_numero: 'REC-56' }];
    planoDoBanco = [PLANO_DIAMETRO];
    await renderizar();

    await abrirDecisao(0);
    preencher(inputMedida(0), '99.999');
    expect(inputMedida(0).value).toBe('99.999');
    await clicarBotaoModal('Cancelar');

    await abrirDecisao(1);
    expect(inputMedida(0).value).toBe('');
    await clicarBotaoModal('Salvar');
    expect(payloadEnviado().medidas).toBeUndefined();
  });

  // Mutante sobrevivente: trocar a guarda `abertura !== aberturaRef.current` por `if (false)`
  // não derrubava nada. O efeito real é o plano de um modal JÁ FECHADO pousar no modal seguinte,
  // de outro material — o operador mede contra a faixa da peça errada.
  test('(11) o plano de um modal já fechado não pousa no modal seguinte (guarda de corrida)', async () => {
    pendentesDoBanco = [PENDENTE, { ...PENDENTE, item_id: 2, material_id: 20, recebimento_numero: 'REC-56' }];
    const PLANO_OUTRO = {
      id: 3, material_id: 20, caracteristica: 'Largura', unidade: 'mm',
      valor_nominal: 50, desvio_inferior: -0.5, desvio_superior: 0.5, ativo: 1,
    };
    let resolverPlanoDoPrimeiro;
    api.get.mockImplementation((url, cfg) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/ferramentas') return Promise.resolve({ data: FERRAMENTAS });
      if (url === '/almoxarifado/planos-inspecao') {
        if (cfg?.params?.material_id === 10) {
          // Pendurado de propósito: só resolve depois de o modal ser fechado e outro abrir.
          return new Promise((r) => { resolverPlanoDoPrimeiro = () => r({ data: [PLANO_DIAMETRO] }); });
        }
        return Promise.resolve({ data: [PLANO_OUTRO] });
      }
      return Promise.resolve({ data: [] });
    });

    await renderizar();
    await abrirDecisao(0);                 // material 10 — plano pendurado
    await clicarBotaoModal('Cancelar');
    await abrirDecisao(1);                 // material 20 — plano resolve na hora
    expect(linhasMedida()[0].querySelector('label').textContent).toContain('Largura (mm)');

    await act(async () => { resolverPlanoDoPrimeiro(); });

    // Metade positiva no mesmo teste: o modal continua ABERTO e com o plano CERTO — se a
    // asserção fosse só "não contém Diâmetro", a tela vazia passaria.
    expect(container.querySelector('.almox-modal')).not.toBeNull();
    expect(linhasMedida()).toHaveLength(1);
    const rotulo = linhasMedida()[0].querySelector('label').textContent;
    expect(rotulo).toContain('Largura (mm)');
    expect(rotulo).toContain('[49.5 ; 50.5]');
    expect(rotulo).not.toContain('Diâmetro');
  });

  // Achado 4 da revisão: com plano de 2 características e só 1 medida preenchida, a caixa trava
  // e a marcação manual some — a divergência que o inspetor viu na característica NÃO MEDIDA
  // desaparece do registro estruturado. O servidor deriva POR MEDIDA, não por característica,
  // então a régua não muda; o que muda é o texto nomear o caso em vez de deixar supor. Este
  // teste congela a decisão: se alguém trocar a régua depois, ele cai e obriga a reler.
  test('(12) plano com 2 características e 1 medida preenchida: a caixa trava e o texto nomeia o caso', async () => {
    planoDoBanco = [PLANO_DIAMETRO, PLANO_ESPESSURA];
    await renderizar();
    await abrirDecisao(0);

    const caixa = () => checkboxFlag('Divergência dimensional');
    await clicar(caixa());
    expect(caixa().checked).toBe(true);

    preencher(inputMedida(0), '10.010');   // só o Diâmetro; a Espessura fica em branco
    expect(caixa().disabled).toBe(true);
    expect(caixa().checked).toBe(false);

    expect(textoModal()).toContain('Com medidas preenchidas, a divergência dimensional é calculada só pelas características que você mediu. Divergência em algo que o plano não mede — ou numa característica do plano que você deixou em branco — vai em Observações.');

    await clicarBotaoModal('Salvar');
    expect(payloadEnviado().divergencia_dimensional).toBeUndefined();
    expect(payloadEnviado().medidas).toEqual([{ plano_id: 1, valor_medido: '10.010' }]);
  });

  test('(8) falha ao carregar o plano avisa (toast.warn) e abre o modal sem o bloco — não vira "sem plano" em silêncio', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/planos-inspecao') return Promise.reject(new Error('rede'));
      return Promise.resolve({ data: [] });
    });
    await renderizar();
    await abrirDecisao(0);
    expect(toast.warn).toHaveBeenCalledWith('Não foi possível carregar o plano de inspeção');
    expect(container.querySelector('.almox-modal')).not.toBeNull();
    expect(textoModal()).not.toContain('Medidas do plano');
    expect(chamadasGet('/almoxarifado/ferramentas')).toHaveLength(0);
  });
});

/*
 * Etapa 29, Task 3b — abas Pendentes / Histórico (C4).
 *
 * A aba Histórico renderiza `HistoricoInspecoes` NO LUGAR da tabela de pendentes, nunca junto:
 * os helpers acima (`linhas()`, `campoPorLabel`) selecionam `.almox-table tbody tr` e
 * `.almox-modal .almox-field` sem discriminar, e duas tabelas na tela quebrariam o índice das
 * linhas. O conteúdo do histórico em si (expandir, faixa, contagem) é coberto em
 * HistoricoInspecoes.test.js — aqui só a troca de aba e o filtro de material chegando lá.
 */
describe('InspecoesAlmoxarifado — abas Pendentes / Histórico (Etapa 29)', () => {
  const botaoAba = (texto) => [...container.querySelectorAll('.almox-abas button')]
    .find((b) => b.textContent.trim() === texto);
  const clicarAba = async (texto) => {
    await act(async () => { botaoAba(texto).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  };
  const chamadasHistorico = () => api.get.mock.calls.filter(([u]) => u === '/almoxarifado/inspecoes/historico');
  const linhasPendentes = () => linhas().filter((tr) => tr.textContent.includes('REC-55'));
  const botoesDecidir = () => [...container.querySelectorAll('.almox-btn-icon')]
    .filter((b) => b.getAttribute('title')?.includes('Decidir'));
  const linhaHistorico = () => container.querySelector('[data-testid="historico-linha-7"]');
  const selectMaterial = () => container.querySelector('.almox-filters .almox-select');

  test('(1) por padrão a aba Pendentes está ativa, a fila aparece e o histórico NÃO é buscado', async () => {
    await renderizar();
    expect(botaoAba('Pendentes').className).toBe('btn-almox-primary');
    expect(botaoAba('Histórico').className).toBe('btn-almox-secondary');
    expect(linhasPendentes()).toHaveLength(1);
    expect(linhaHistorico()).toBeNull();
    // Abrir a tela não pode custar a consulta do histórico que ninguém pediu.
    expect(chamadasHistorico()).toHaveLength(0);
  });

  test('(2) Histórico esconde a tabela de pendentes (no lugar, não junto) e busca o histórico', async () => {
    await renderizar();
    await clicarAba('Histórico');
    expect(botaoAba('Histórico').className).toBe('btn-almox-primary');
    expect(botaoAba('Pendentes').className).toBe('btn-almox-secondary');
    expect(chamadasHistorico()).toHaveLength(1);
    expect(linhaHistorico()).not.toBeNull();
    expect(linhaHistorico().textContent).toContain('Eixo Retificado 10mm');
    // A fila de pendentes sumiu de verdade: nem a linha do REC-55 nem o botão "Decidir".
    expect(linhasPendentes()).toHaveLength(0);
    expect(botoesDecidir()).toHaveLength(0);
    // O filtro de material da tela-mãe continua visível e alimenta as duas abas.
    expect(selectMaterial()).not.toBeNull();
    // Os botões de bloqueio avulso continuam onde estavam.
    expect([...container.querySelectorAll('.almox-header-actions button')].map((b) => b.textContent.trim()))
      .toEqual(expect.arrayContaining(['Bloquear Material', 'Desbloquear Material']));
  });

  test('(3) o material selecionado na tela-mãe chega ao histórico como material_id', async () => {
    await renderizar();
    preencher(selectMaterial(), '10');
    await clicarAba('Histórico');
    expect(chamadasHistorico()).toHaveLength(1);
    expect(chamadasHistorico()[0][1]).toEqual({ params: { material_id: '10' } });
    // Trocar o filtro com a aba aberta refaz a consulta com o novo valor (aqui: todos).
    preencher(selectMaterial(), '');
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(chamadasHistorico()).toHaveLength(2);
    expect(chamadasHistorico()[1][1]).toEqual({ params: {} });
  });

  test('(4) voltar para Pendentes mostra a fila de novo e some com o histórico', async () => {
    await renderizar();
    await clicarAba('Histórico');
    expect(linhasPendentes()).toHaveLength(0);
    await clicarAba('Pendentes');
    expect(botaoAba('Pendentes').className).toBe('btn-almox-primary');
    expect(linhasPendentes()).toHaveLength(1);
    expect(botoesDecidir()).toHaveLength(1);
    expect(linhaHistorico()).toBeNull();
    // E o modal de decisão continua funcionando depois da ida e volta.
    await abrirDecisao(0);
    expect(campoPorLabel('Quantidade aprovada').value).toBe('100');
  });
});

/**
 * Etapa 43 (RN-07) — a caixa "Divergência de quantidade" é SOMENTE LEITURA.
 *
 * Era o último checkbox desta tela que mandava no banco: o servidor gravava
 * `data.divergencia_quantidade ? 1 : 0`, com as duas quantidades do item ao lado, sem olhar para
 * elas. Agora ele deriva pela régua de `divergencia.js` e IGNORA o payload — então a caixa passa
 * a MOSTRAR o fato, e a tela não o recalcula (a B60 vetou a segunda cópia da régua no client).
 *
 * ⚠️ A flag `divergencia_quantidade` na linha da fila é ADITIVO DA T3, que roda em paralelo:
 * nesta base `GET /inspecoes/pendentes` ainda não a devolve. Os cenários abaixo MOCAM a resposta
 * contra o contrato congelado do plano — a integração real só fecha depois do merge da T3. O
 * cenário (4) é justamente o que acontece enquanto ela não sobe.
 */
describe('InspecoesAlmoxarifado — divergência de quantidade somente leitura (Etapa 43)', () => {
  const checkboxFlag = (rotulo) => [...container.querySelectorAll('.almox-modal input[type="checkbox"]')]
    .find((c) => c.closest('label')?.textContent.includes(rotulo));
  const labelFlag = (rotulo) => [...container.querySelectorAll('.almox-modal label')]
    .find((l) => l.textContent.includes(rotulo));

  test('(1) com a fila dizendo que HÁ divergência, a caixa vem marcada e travada', async () => {
    pendentesDoBanco = [{
      ...PENDENTE, quantidade_esperada: 100, quantidade_recebida: 92, divergencia_quantidade: 1,
    }];
    await renderizar();
    await abrirDecisao(0);
    const caixa = checkboxFlag('Divergência de quantidade');
    expect(caixa.checked).toBe(true);
    expect(caixa.disabled).toBe(true);
    expect(labelFlag('Divergência de quantidade').textContent).toContain('esperada × recebida');
    // A metade POSITIVA, no mesmo teste: as outras caixas continuam EDITÁVEIS. Sem ela, um modal
    // que não renderizasse mais nenhum checkbox — ou um `disabled` global — passaria batido.
    expect(checkboxFlag('Certificado ausente').disabled).toBe(false);
    expect(checkboxFlag('Certificado ausente').checked).toBe(false);
    // E as quantidades que produziram o fato ficam à vista no cabeçalho do modal.
    expect(container.querySelector('.almox-modal').textContent).toContain('esperada 100');
    expect(container.querySelector('.almox-modal').textContent).toContain('recebida 92');
  });

  test('(2) com a fila dizendo que NÃO há divergência, a caixa vem desmarcada e igualmente travada', async () => {
    pendentesDoBanco = [{
      ...PENDENTE, quantidade_esperada: 100, quantidade_recebida: 100, divergencia_quantidade: 0,
    }];
    await renderizar();
    await abrirDecisao(0);
    const caixa = checkboxFlag('Divergência de quantidade');
    expect(caixa.checked).toBe(false);
    expect(caixa.disabled).toBe(true);
    // Desmarcada com o texto do servidor é AFIRMAÇÃO ("não há"); desmarcada sem texto seria a
    // tela fingindo que sabe. O cenário (4) cobre o outro caso.
    expect(labelFlag('Divergência de quantidade').textContent).toContain('esperada × recebida');
    expect(checkboxFlag('Material incorreto').disabled).toBe(false);
  });

  test('(3) o payload NÃO leva `divergencia_quantidade` — o servidor deriva e ignoraria', async () => {
    pendentesDoBanco = [{
      ...PENDENTE, quantidade_esperada: 100, quantidade_recebida: 92, divergencia_quantidade: 1,
    }];
    await renderizar();
    await abrirDecisao(0);
    // Metade POSITIVA: outra flag manual, marcada, TEM de chegar ao payload — prova que o laço
    // que monta as flags continua vivo e que a ausência abaixo é da chave, não do laço inteiro.
    await act(async () => {
      checkboxFlag('Dano físico').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    preencher(campoPorLabel('Quantidade aprovada'), '100');
    preencher(campoPorLabel('Quantidade reprovada'), '0');
    await clicarBotaoModal('Salvar');
    const payload = api.post.mock.calls[0][1];
    expect(payload.dano_fisico).toBe(true);
    expect(payload).not.toHaveProperty('divergencia_quantidade');
  });

  test('(4) fila que ainda não devolve a flag (T3 não mesclada): travada, desmarcada e DIZENDO que não sabe', async () => {
    // O PENDENTE padrão é a fila de hoje — sem `divergencia_quantidade`. Desmarcada e calada
    // seria a tela mentindo quando há divergência (achado BLOQUEANTE 4 da Fase 2).
    await renderizar();
    await abrirDecisao(0);
    const caixa = checkboxFlag('Divergência de quantidade');
    expect(caixa.checked).toBe(false);
    expect(caixa.disabled).toBe(true);
    expect(labelFlag('Divergência de quantidade').textContent).toContain('Ainda não informada pelo servidor');
    expect(checkboxFlag('Certificado ausente').disabled).toBe(false);
  });
});

// Etapa 299 (RN-299.06, B1703): a fração com vírgula nas Inspeções — a retida na fila e no modal, esperada × recebida, a opção do lote
// bloqueado e o "Sem lote", a recusa local do fechamento (a soma 0,1 + 0,2 sai "0,3") e o histórico. O valor dos campos segue com ponto.
describe('InspecoesAlmoxarifado — Etapa 299: a vírgula', () => {
  test('[RN-299.06] a fila "2,5 PC", o modal "retido 2,5 PC" e "esperada 4,5 · recebida 2,5"; a recusa "(0,3) … (2,5)"', async () => {
    pendentesDoBanco = [{ ...PENDENTE, quantidade_retida: 2.5, quantidade_esperada: 4.5, quantidade_recebida: 2.5, divergencia_quantidade: 1 }];
    await renderizar();
    expect(linhas()[0].textContent).toContain('2,5 PC');
    await abrirDecisao(0);
    const m = container.querySelector('.almox-modal').textContent;
    expect(m).toContain('retido 2,5 PC');
    expect(m).toContain('esperada 4,5 · recebida 2,5');
    preencher(campoPorLabel('Quantidade aprovada'), '0.1');
    preencher(campoPorLabel('Quantidade reprovada'), '0.2');
    preencher(campoPorLabel('Observações'), 'isola a regra de fechamento');
    expect(campoPorLabel('Quantidade aprovada').value).toBe('0.1');
    await clicarBotaoModal('Salvar');
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Aprovado + reprovado (0,3) precisa fechar com o retido (2,5)');
  });

  test('[RN-299.06] o desbloqueio: "L1 — 2,5 bloqueado(s)" e "Sem lote — 0,5"', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/estoque') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_bloqueada: 3, controle_lote: 1 }] });
      }
      if (url === '/almoxarifado/materiais/10/bloqueado-por-lote') {
        return Promise.resolve({ data: { material_id: 10, total: 3, sem_lote: 0.5, lotes: [{ lote_id: 7, codigo: 'L1', quantidade: 2.5 }] } });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizar();
    await abrirAjuste('Desbloquear');
    await act(async () => {
      const el = campoPorLabel('Material');
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(el, '10');
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect([...campoPorLabel('Lote').options].map((o) => o.textContent)).toEqual(['Selecione o lote', 'L1 — 2,5 bloqueado(s)', 'Sem lote — 0,5']);
  });

  test('[RN-299.06] o histórico: aprovada / reprovada "1,5 / 0,5"', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/inspecoes/pendentes') return Promise.resolve({ data: pendentesDoBanco });
      if (url === '/almoxarifado/inspecoes/historico') {
        return Promise.resolve({ data: [{ ...HISTORICO[0], quantidade_aprovada: 1.5, quantidade_reprovada: 0.5 }] });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizar();
    await act(async () => {
      [...container.querySelectorAll('.almox-abas button')].find((b) => b.textContent.trim() === 'Histórico')
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(container.querySelector('[data-testid="historico-linha-7"]').textContent).toContain('1,5 / 0,5 PC');
  });
});
