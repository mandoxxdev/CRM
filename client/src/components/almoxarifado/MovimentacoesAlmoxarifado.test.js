/**
 * Livro de movimentações — quais linhas oferecem o botão de estorno.
 *
 * Achado do review final da Etapa 5: `podeEstornar` só excluía ESTORNO/RESERVA/LIBERACAO_RESERVA,
 * então o botão aparecia HABILITADO nas linhas de quarentena/inspeção. Não é cosmético: antes da
 * correção do servidor, clicar nele gravava uma linha ESTORNO e marcava a original cancelada SEM
 * reverter `quantidade_em_inspecao` — o livro afirmava uma reversão que nunca aconteceu. Com o
 * servidor recusando, o botão só entregaria um 400. Nos dois casos a tela não pode oferecê-lo.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado --watchAll=false
 */
import React, { act } from 'react';
import fs from 'fs';
import path from 'path';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MovimentacoesAlmoxarifado from './MovimentacoesAlmoxarifado';
import api from '../../services/api';
// Etapa 156 (RN-156.02): o corpo REAL do 403 de GET /api/projetos (o portao das listas) — conferido pelo listasNotificacoesPortao.
import RECUSA from './__fixtures__/recusaDaListaDoServidor.json';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

// Permissões liberadas: o alvo aqui é a regra da tela, e o gate real é do servidor.
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => ({
    perfil: 'ADMINISTRADOR', pode: () => true, bloquearSeNaoPode: () => true, loading: false,
  }),
}));

jest.mock('./ExtratoMaterialModal', () => ({
  __esModule: true,
  default: () => null,
}));

const movimento = (id, tipo) => ({
  id, tipo, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', unidade: 'PC',
  quantidade: 10, saldo_anterior: 100, saldo_posterior: tipo === 'SAIDA' ? 90 : 100,
  usuario_nome: 'Maria', created_at: '2026-08-08T10:00:00Z', cancelado: 0,
});

// Uma linha de cada tipo cujo estorno o servidor recusa, mais uma SAIDA de controle: sem ela o
// teste passaria com um `podeEstornar` que devolvesse false para tudo.
const MOVIMENTOS = [
  movimento(1, 'SAIDA'),
  movimento(2, 'QUARENTENA'),
  movimento(3, 'LIBERACAO_INSPECAO'),
  movimento(4, 'REPROVACAO_INSPECAO'),
  movimento(5, 'DECISAO_INSPECAO'),
  movimento(6, 'RESERVA'),
  movimento(7, 'LIBERACAO_RESERVA'),
  { ...movimento(8, 'ESTORNO'), quantidade: 10 },
];

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  // Implementações aqui, não na fábrica do jest.mock: clearAllMocks apaga implementações e só
  // o primeiro teste teria dados.
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
    if (url === '/almoxarifado/materiais') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
    }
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
    root.render(<MemoryRouter><MovimentacoesAlmoxarifado /></MemoryRouter>);
  });
}

const linhas = () => [...container.querySelectorAll('.almox-table tbody tr')];

/** Índice da linha (na ordem de MOVIMENTOS) tem botão de estorno? */
const temBotaoEstorno = (i) => !!linhas()[i]
  .querySelector('.almox-btn-icon.danger');

describe('MovimentacoesAlmoxarifado — botão de estorno por tipo', () => {
  test('oferece estorno numa SAIDA comum', async () => {
    await renderizar();
    expect(linhas()).toHaveLength(MOVIMENTOS.length);
    expect(temBotaoEstorno(0)).toBe(true);
  });

  test('não oferece estorno nos tipos de quarentena/inspeção (reversão é pela tela de Inspeções)', async () => {
    await renderizar();
    // índices 1..4 = QUARENTENA, LIBERACAO_INSPECAO, REPROVACAO_INSPECAO, DECISAO_INSPECAO
    [1, 2, 3, 4].forEach((i) => {
      expect(`${MOVIMENTOS[i].tipo}: ${temBotaoEstorno(i)}`).toBe(`${MOVIMENTOS[i].tipo}: false`);
    });
  });

  test('continua sem oferecer estorno em reserva e em estorno', async () => {
    await renderizar();
    [5, 6, 7].forEach((i) => {
      expect(`${MOVIMENTOS[i].tipo}: ${temBotaoEstorno(i)}`).toBe(`${MOVIMENTOS[i].tipo}: false`);
    });
  });
});

/**
 * Task 9 (Etapa 6): SUCATA e PERDA foram isentas da guarda de vencimento na Task 3 para que
 * material vencido pudesse ser descartado, mas até aqui nenhuma das duas era selecionável no
 * formulário — a regra "vencido não fica preso" era verdadeira da API e falsa da tela.
 *
 * Etapa 9, Task 5: SUCATA SAIU de novo do seletor — mesmo precedente de DEVOLUCAO na Etapa 7. A
 * rota genérica (POST /movimentacoes/v2, gate `movimentar`, o mais amplo do módulo) virou tipo
 * dedicado (server/services/almoxarifado/schema.js, TIPOS_DEDICADOS) porque a spec 15 exige um
 * teste impossível de cumprir com SUCATA aceito ali: "sucatear sem dupla aprovação falha". Este
 * formulário posta na v2, então oferecer SUCATA aqui seria oferecer um botão que a rota recusa
 * com 400 — e SUCATA continua aparecendo no livro (TIPOS mantém o tipo), porque as movimentações
 * antigas e as emitidas pelos caminhos legítimos (devolução destino sucata; e, a partir da
 * Task 6/7, a rota de sucateamento) continuam de verdade. PERDA fica: não tem processo de
 * aprovação na spec 15.
 */
async function abrirModalNovaMovimentacao() {
  await renderizar();
  const botaoNova = [...container.querySelectorAll('.almox-header-actions button')]
    .find((b) => b.textContent.includes('Nova Movimentação'));
  await act(async () => { botaoNova.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

/** Um "tick" de macrotarefa: garante que a busca de lotes (efeito assíncrono) já rodou. */
async function esperarEfeitos() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function seletorTipo() {
  return [...container.querySelectorAll('.almox-modal select.almox-form-select')][1];
}

describe('MovimentacoesAlmoxarifado — SUCATA fora do seletor, PERDA dentro (Etapa 9, Task 5)', () => {
  test('SUCATA NÃO aparece como opção no seletor de tipo, mas PERDA continua', async () => {
    await abrirModalNovaMovimentacao();
    const valores = [...seletorTipo().querySelectorAll('option')].map((o) => o.value);
    expect(valores).not.toContain('SUCATA');
    expect(valores).toContain('PERDA');
  });

  test('AJUSTE_NEGATIVO não é oferecido (é tipo interno; AJUSTE puro cobre a correção de contagem)', async () => {
    await abrirModalNovaMovimentacao();
    const valores = [...seletorTipo().querySelectorAll('option')].map((o) => o.value);
    expect(valores).not.toContain('AJUSTE_NEGATIVO');
  });

  test('Perda mostra os campos que uma saída precisa: localização de origem e lote por seleção (não texto livre)', async () => {
    // Era o mesmo teste para SUCATA antes da Task 5 — SUCATA saiu do seletor, mas PERDA tem
    // exatamente os mesmos requisitos de campo (TIPOS_COM_ORIGEM/TIPOS_COM_LOTE_EXISTENTE), então
    // a cobertura do comportamento "saída com lote por seleção" continua por aqui.
    await abrirModalNovaMovimentacao();
    const selectMaterial = container.querySelector('.almox-modal select.almox-form-select');
    preencher(selectMaterial, '10');
    preencher(seletorTipo(), 'PERDA');
    await esperarEfeitos();

    const rotulos = [...container.querySelectorAll('.almox-modal .almox-field label')].map((l) => l.textContent);
    expect(rotulos).toEqual(expect.arrayContaining(['Localização de origem']));

    const campoLote = container.querySelector('#mov-lote');
    expect(campoLote.tagName).toBe('SELECT'); // não input de texto — motor não inventa lote numa saída
  });

  test('Perda também exige motivo (é o campo que carrega a justificativa da baixa)', async () => {
    await abrirModalNovaMovimentacao();
    preencher(seletorTipo(), 'PERDA');
    const rotuloMotivo = [...container.querySelectorAll('.almox-modal .almox-field label')]
      .find((l) => l.textContent.startsWith('Motivo'));
    expect(rotuloMotivo.textContent).toContain('*');
  });

  test('o filtro do livro continua oferecendo Sucata (TIPOS mantém o tipo, só o formulário fecha a porta)', async () => {
    await renderizar();
    const filtro = container.querySelector('.almox-filters select.almox-select');
    const valores = [...filtro.querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('SUCATA');
  });
});

/**
 * Etapa 7, Task 6: TRANSFERENCIA entra no formulario (a rota existia desde sempre e nunca teve
 * tela) e DEVOLUCAO sai dele — registrar "Devolucao" aqui criava uma movimentacao solta, sem
 * motivo, sem condicao e sem destino, e NAO criava registro nenhum na tabela de devolucoes.
 * DEVOLUCAO continua em TIPOS (a lista completa), senao o livro para de exibir os lancamentos
 * antigos e o filtro perde a opcao.
 */
const LOTES_TRANSFERENCIA = [
  { id: 41, codigo: 'L-OK', status: 'ATIVO', saldo: 10, elegivel: true, vencido: false, vencimento_liberado: false },
  { id: 42, codigo: 'L-BLOQ', status: 'BLOQUEADO', saldo: 5, elegivel: false, vencido: false, vencimento_liberado: false },
  { id: 43, codigo: 'L-VENC', status: 'ATIVO', saldo: 3, elegivel: false, vencido: true, vencimento_liberado: false },
];

describe('MovimentacoesAlmoxarifado — TRANSFERENCIA no formulário e DEVOLUCAO fora dele', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', controle_lote: 1 }] });
      }
      if (url.startsWith('/almoxarifado/materiais/10/lotes')) return Promise.resolve({ data: LOTES_TRANSFERENCIA });
      if (url === '/almoxarifado/localizacoes') {
        return Promise.resolve({ data: [{ id: 1, codigo: 'A-01', descricao: 'Prateleira A' }, { id: 2, codigo: 'B-01', descricao: 'Prateleira B' }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('Transferência é opção do formulário e Devolução não é', async () => {
    await abrirModalNovaMovimentacao();
    const valores = [...seletorTipo().querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('TRANSFERENCIA');
    expect(valores).not.toContain('DEVOLUCAO');
  });

  test('o filtro do livro continua oferecendo Devolução (TIPOS mantém o tipo)', async () => {
    await renderizar();
    const filtro = container.querySelector('.almox-filters select.almox-select');
    const valores = [...filtro.querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('DEVOLUCAO');
  });

  test('Transferência mostra origem E destino e o seletor de lote', async () => {
    await abrirModalNovaMovimentacao();
    const selectMaterial = container.querySelector('.almox-modal select.almox-form-select');
    preencher(selectMaterial, '10');
    preencher(seletorTipo(), 'TRANSFERENCIA');
    await esperarEfeitos();

    const rotulos = [...container.querySelectorAll('.almox-modal .almox-field label')].map((l) => l.textContent);
    expect(rotulos).toEqual(expect.arrayContaining(['Localização de origem', 'Localização de destino']));
    expect(container.querySelector('#mov-lote').tagName).toBe('SELECT');
  });

  // Etapa 265 (C76, B1624): a decisão 9 da Etapa 7 ("a transferência não pede série") foi REVISTA — este cenário dizia o contrário e
  // passou a provar a regra nova (o resto em MovimentacoesTransferenciaSeries.test.js).
  test('Transferência de material com série MOSTRA as séries a transferir (decisão 9 revista na Etapa 265)', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Motor 5cv', unidade: 'PC', controle_serie: 1 }] });
      }
      return Promise.resolve({ data: [] });
    });
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'TRANSFERENCIA');
    await esperarEfeitos();

    const rotulos = [...container.querySelectorAll('.almox-modal label')].map((l) => l.textContent);
    expect(rotulos).toContain('Séries a transferir *');
  });

  // Decisão 8: transferência não checa status nem vencimento — TODOS os lotes servem.
  test('na Transferência todos os lotes ficam selecionáveis, inclusive bloqueado e vencido', async () => {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'TRANSFERENCIA');
    await esperarEfeitos();

    const opcoes = [...container.querySelector('#mov-lote').querySelectorAll('option')].filter((o) => o.value);
    expect(opcoes).toHaveLength(3);
    expect(opcoes.map((o) => o.disabled)).toEqual([false, false, false]);
  });

  // Controle positivo do disabled: numa SAIDA os mesmos três lotes NÃO ficam todos habilitados.
  test('[controle positivo] na Saída o lote bloqueado e o vencido continuam desabilitados', async () => {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'SAIDA');
    await esperarEfeitos();

    const opcoes = [...container.querySelector('#mov-lote').querySelectorAll('option')].filter((o) => o.value);
    expect(opcoes.map((o) => o.disabled)).toEqual([false, true, true]);
  });

  test('Transferência posta origem, destino e lote no payload', async () => {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'TRANSFERENCIA');
    await esperarEfeitos();

    const inputs = [...container.querySelectorAll('.almox-modal input.almox-input')];
    preencher(inputs.find((i) => i.type === 'number'), '5');
    const selects = [...container.querySelectorAll('.almox-modal select.almox-form-select')];
    const origem = selects.find((s) => s.previousElementSibling?.textContent === 'Localização de origem')
      || selects[selects.length - 2];
    const destino = selects.find((s) => s.previousElementSibling?.textContent === 'Localização de destino')
      || selects[selects.length - 1];
    preencher(origem, '1');
    preencher(destino, '2');

    const form = container.querySelector('.almox-modal form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/v2', expect.objectContaining({
      tipo: 'TRANSFERENCIA', material_id: 10, quantidade: 5,
      localizacao_origem_id: 1, localizacao_destino_id: 2, lote_id: 41,
    }));
  });

  test('um hint aponta a tela nova de Devoluções', async () => {
    await abrirModalNovaMovimentacao();
    expect(container.querySelector('.almox-modal').textContent).toMatch(/Devolu/);
    expect(container.querySelector('.almox-modal').textContent).toMatch(/\/almoxarifado\/devolucoes|tela de Devolu/i);
  });
});

/**
 * Etapa 8, Task 9: selo de propriedade no livro de movimentacoes e no seletor de material.
 *
 * O livro mistura material nosso e de cliente porque o motor e o mesmo (foi esse o ponto da
 * unificacao da Etapa 8). Sem selo, "SAIDA 10 PC de Chapa 3mm" nao diz de quem era a chapa — e a
 * saida de material de cliente e justamente a que tem regra propria (so com OS/projeto do dono).
 *
 * A resposta de GET /almoxarifado/movimentacoes NAO traz o dono (o SELECT lista colunas de `ma`
 * uma a uma), entao a tela resolve a propriedade pelo catalogo que ela ja carregou em
 * `materiais` — e prefere o dado da propria linha se um dia ele passar a vir do servidor.
 */
const MOV_MISTAS = [
  { ...movimento(101, 'SAIDA'), material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm nossa' },
  { ...movimento(102, 'SAIDA'), material_id: 11, material_codigo: 'MAT-2', material_nome: 'Chapa 3mm do cliente' },
];
const CATALOGO_MISTO = [
  { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm nossa', unidade: 'PC', quantidade_atual: 50, proprietario_cliente_id: null, proprietario_cliente_nome: null },
  { id: 11, codigo: 'MAT-2', nome: 'Chapa 3mm do cliente', unidade: 'PC', quantidade_atual: 50, proprietario_cliente_id: 7, proprietario_cliente_nome: 'Cliente Alfa LTDA' },
];

describe('MovimentacoesAlmoxarifado — selo de propriedade', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOV_MISTAS });
      if (url === '/almoxarifado/materiais') return Promise.resolve({ data: CATALOGO_MISTO });
      return Promise.resolve({ data: [] });
    });
  });

  test('a linha do material de cliente mostra o selo com a razão social', async () => {
    await renderizar();
    const linha = linhas().find((tr) => tr.textContent.includes('MAT-2'));
    const selo = linha.querySelector('.almox-badge-cliente');
    expect(selo).not.toBeNull();
    expect(selo.textContent).toContain('Cliente Alfa LTDA');
  });

  test('[controle positivo] a linha do material nosso não mostra selo', async () => {
    // Sem esta metade, um selo pintado em toda linha passaria como se identificasse propriedade.
    await renderizar();
    const linha = linhas().find((tr) => tr.textContent.includes('MAT-1'));
    expect(linha.querySelector('.almox-badge-cliente')).toBeNull();
  });

  test('o seletor de material do formulário diz o dono no próprio rótulo (option não aceita markup)', async () => {
    await abrirModalNovaMovimentacao();
    const opcoes = [...container.querySelector('.almox-modal select.almox-form-select').querySelectorAll('option')];
    const doCliente = opcoes.find((o) => o.value === '11');
    const nossa = opcoes.find((o) => o.value === '10');
    expect(doCliente.textContent).toContain('Cliente Alfa LTDA');
    expect(nossa.textContent).not.toMatch(/cliente/i);
  });
});

/**
 * Etapa 9, Task 8: ENTRADA_RETALHO no livro (badge/cor).
 *
 * ENTRADA_RETALHO nasce SÓ pelo evento composto de POST /sobras/gerar-retalho (Task 3/4) — nunca
 * por este formulário, TIPOS_FORM não a oferece — mas precisa aparecer no livro (TIPOS mantém o
 * tipo, mesmo precedente de DEVOLUCAO/SUCATA) e com COR. cls 'entrada' reaproveitado, não uma
 * classe nova: ExtratoMaterialModal.js já pinta qualquer tipo que começa com 'ENTRADA' de verde
 * por prefixo, e uma classe nova esquecida no CSS sairia sem fundo nem cor sem nenhum teste de
 * comportamento pegar — a lição do d117dc2 (TRANSFERENCIA sem `.almox-badge-transferencia`).
 */
const MOV_RETALHO = [
  { ...movimento(201, 'ENTRADA_RETALHO'), material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm' },
];

describe('MovimentacoesAlmoxarifado — ENTRADA_RETALHO no livro (Etapa 9, Task 8)', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOV_RETALHO });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('ENTRADA_RETALHO aparece no livro com um badge que TEM classe (nao sai sem cor)', async () => {
    await renderizar();
    const badge = linhas()[0].querySelector('.almox-badge-entrada');
    expect(badge).toBeTruthy();
    expect(badge.textContent).toMatch(/retalho/i);
  });

  test('a classe .almox-badge-entrada EXISTE no Almoxarifado.css, com cor (controle do d117dc2)', () => {
    const css = fs.readFileSync(path.join(__dirname, 'Almoxarifado.css'), 'utf8');
    const regra = css.match(/\.almox-badge-entrada\s*\{[^}]*\}/);
    if (!regra) throw new Error('falta a regra .almox-badge-entrada em Almoxarifado.css');
    expect(regra[0]).toMatch(/color\s*:/);
    expect(regra[0]).toMatch(/background\s*:/);
  });

  test('o filtro do livro oferece ENTRADA_RETALHO (TIPOS mantém o tipo)', async () => {
    await renderizar();
    const filtro = container.querySelector('.almox-filters select.almox-select');
    const valores = [...filtro.querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('ENTRADA_RETALHO');
  });
});

/**
 * Etapa 10 (achado da revisão final de branch): AJUSTE_INVENTARIO no livro. Mesmo motivo de
 * ENTRADA_RETALHO acima — nasce SÓ da conclusão de uma conferência de inventário (nunca deste
 * formulário), precisa aparecer no livro com rótulo próprio (sem isso cai no rótulo cru
 * "AJUSTE_INVENTARIO" e some do dropdown de filtro), e RN-10 recusa o estorno dele no servidor —
 * o botão de estorno não pode aparecer, senão entrega um 400 garantido.
 */
const MOV_AJUSTE_INVENTARIO = [
  { ...movimento(300, 'AJUSTE_INVENTARIO'), material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm' },
];

describe('MovimentacoesAlmoxarifado — AJUSTE_INVENTARIO no livro (Etapa 10)', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOV_AJUSTE_INVENTARIO });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('AJUSTE_INVENTARIO aparece no livro com rótulo próprio, não o valor cru do tipo', async () => {
    await renderizar();
    expect(linhas()[0].textContent).toMatch(/Ajuste \(invent[aá]rio\)/i);
    expect(linhas()[0].textContent).not.toContain('AJUSTE_INVENTARIO');
  });

  test('o filtro do livro oferece AJUSTE_INVENTARIO (TIPOS mantém o tipo)', async () => {
    await renderizar();
    const filtro = container.querySelector('.almox-filters select.almox-select');
    const valores = [...filtro.querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('AJUSTE_INVENTARIO');
  });

  test('não oferece estorno (RN-10 recusa no servidor — o botão sempre voltaria 400)', async () => {
    await renderizar();
    expect(temBotaoEstorno(0)).toBe(false);
  });
});

/**
 * Etapa 9, Task 8: hint de retalho disponível na SAÍDA.
 *
 * NÃO BLOQUEIA: é sugestão ("considere usá-los"), não regra — o operador pode ter motivo legítimo
 * para consumir do estoque principal mesmo com retalho parado. Só aparece em SAIDA: é a saída de
 * consumo que compete por uso com o retalho, as outras (ENTRADA, AJUSTE, TRANSFERENCIA, PERDA)
 * não.
 */
describe('MovimentacoesAlmoxarifado — hint de retalho disponível na SAÍDA (Etapa 9, Task 8)', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
      }
      if (url === '/almoxarifado/materiais/10/retalhos-disponiveis') {
        return Promise.resolve({ data: [{ id: 1 }, { id: 2 }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('SAIDA com retalho disponível mostra o aviso com a contagem e um link para /almoxarifado/sobras', async () => {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'SAIDA');
    await esperarEfeitos();
    expect(container.querySelector('.almox-modal').textContent).toMatch(/2 retalho/i);
    expect(container.querySelector('.almox-modal a[href="/almoxarifado/sobras"]')).toBeTruthy();
  });

  test('[controle positivo] ENTRADA (tipo padrão do formulário) NÃO mostra o aviso mesmo com retalho disponível', async () => {
    // Sem este controle, um aviso que aparecesse em qualquer tipo passaria no teste acima e
    // confundiria o operador numa entrada, onde "retalho disponível" não faz sentido nenhum.
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    await esperarEfeitos();
    expect(container.querySelector('.almox-modal').textContent).not.toMatch(/retalho\(s\)/i);
  });

  test('o aviso NÃO bloqueia a submissão da saída', async () => {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    preencher(seletorTipo(), 'SAIDA');
    await esperarEfeitos();
    const inputs = [...container.querySelectorAll('.almox-modal input.almox-input')];
    preencher(inputs.find((i) => i.type === 'number'), '5');

    const form = container.querySelector('.almox-modal form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });

    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/v2', expect.objectContaining({
      tipo: 'SAIDA', material_id: 10, quantidade: 5,
    }));
  });
});

/**
 * Etapa 45, fechamento — DEVOLUCAO_FORNECEDOR no livro.
 *
 * ACHADO DA FASE 6, e ele escapou de três revisores: a etapa criou o tipo de movimento novo e
 * NÃO o pôs em `TIPOS`, que é a lista que o livro usa para rótulo (`tipoInfo`) e para o dropdown
 * de filtro. O efeito é o fallback `{ label: tipo }` — a coluna Tipo mostra o código cru
 * `DEVOLUCAO_FORNECEDOR` e o filtro não tem a opção, então a devolução ao fornecedor não é
 * localizável no livro.
 *
 * O ARQUIVO JÁ AVISAVA: o comentário de `AJUSTE_INVENTARIO` (linha ~55) foi escrito na Etapa 10
 * por este mesmo motivo, com a frase "senão cai no fallback genérico (rótulo cru
 * 'AJUSTE_INVENTARIO', sem opção no dropdown de filtro)". Mesma classe do épsilon do fix-round:
 * o aviso estava escrito no arquivo e eu passei por cima.
 *
 * `cls: 'saida'` (vermelho) e não `'devolucao'` (violeta): DEVOLUCAO é a devolução AO estoque, que
 * devolve material; esta TIRA material do galpão. A cor tem de dizer isso.
 *
 * ⚠️ O BURACO MAIOR FICA DECLARADO, não consertado aqui (letra G das novidades): medido em
 * 2026-09-29, `TIPOS` cobre 10 tipos e o serviço grava pelo menos 14 outros que caem no rótulo
 * cru — BLOQUEIO, DESBLOQUEIO, QUARENTENA, RESERVA, LIBERACAO_RESERVA, REMESSA_TERCEIRO,
 * RETORNO_TERCEIRO, CONSUMO_TERCEIRO, PERDA_TERCEIRO, RETORNO_TRANSFORMACAO, DEVOLUCAO_CLIENTE,
 * ENTRADA_COMPRA, ENTRADA_DEVOLUCAO e os de inspeção. Consertar todos é etapa própria (rótulo +
 * opção de filtro + cor por tipo); esta etapa paga só o tipo que ela mesma criou.
 */
const MOV_DEVOLUCAO_FORNECEDOR = [
  movimento(1, 'SAIDA'),
  { ...movimento(20, 'DEVOLUCAO_FORNECEDOR'), motivo: 'Devolução ao fornecedor', documento_vinculado: 'NC-2026-0007' },
];

describe('MovimentacoesAlmoxarifado — DEVOLUCAO_FORNECEDOR no livro (Etapa 45)', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOV_DEVOLUCAO_FORNECEDOR });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('a linha mostra o rótulo "Devolução ao fornecedor", e NÃO o código cru', async () => {
    await renderizar();
    const badges = linhas().map((tr) => tr.querySelector('.almox-badge')?.textContent);
    // A metade positiva: a linha de controle tem o rótulo dela, senão este teste passaria com uma
    // tela que não desenha badge nenhuma.
    expect(badges).toContain('Saída');
    expect(badges).toContain('Devolução ao fornecedor');
    expect(badges).not.toContain('DEVOLUCAO_FORNECEDOR');
  });

  test('a badge da devolução ao fornecedor usa a cor de SAÍDA (o material sai do galpão)', async () => {
    await renderizar();
    const badge = linhas()
      .map((tr) => tr.querySelector('.almox-badge'))
      .find((b) => b?.textContent === 'Devolução ao fornecedor');
    expect(badge.className).toContain('almox-badge-saida');
  });

  test('o filtro do livro oferece a opção (senão a devolução não é localizável)', async () => {
    await renderizar();
    const filtro = container.querySelector('.almox-filters select.almox-select');
    const valores = [...filtro.querySelectorAll('option')].map((o) => o.value);
    expect(valores).toContain('DEVOLUCAO_FORNECEDOR');
    // Metade positiva de novo: a lista de filtro existe e tem os tipos vizinhos.
    expect(valores).toContain('SAIDA');
  });

  test('o FORMULÁRIO continua sem oferecer o tipo — ele é dedicado à execução da não conformidade', async () => {
    await abrirModalNovaMovimentacao();
    const valores = [...seletorTipo().querySelectorAll('option')].map((o) => o.value);
    expect(valores).not.toContain('DEVOLUCAO_FORNECEDOR');
    // Metade positiva: o seletor do formulário está de pé e oferece o que deve.
    expect(valores).toContain('SAIDA');
    expect(valores).toContain('TRANSFERENCIA');
  });
});

/**
 * Etapa 45, fechamento (segundo achado da Fase 6): o botão de estorno aparecia na linha da
 * devolução ao fornecedor, e o servidor recusa SEMPRE
 * (`stockService.js:1594`, casando por TIPO: *"Devolução ao fornecedor não pode ser estornada pelo
 * livro — o material voltaria bloqueado com o documento dizendo que foi devolvido"*).
 *
 * O cabeçalho DESTE arquivo já fixou o princípio, na Etapa 5: *"Com o servidor recusando, o botão
 * só entregaria um 400. Nos dois casos a tela não pode oferecê-lo."* A recusa aqui é por tipo e
 * incondicional, então `TIPOS_SEM_ESTORNO` é exatamente o lugar dela.
 *
 * ⚠️ NÃO vale para o `DESBLOQUEIO` da Etapa 44: lá a recusa casa por MOTIVO (o desbloqueio avulso
 * continua estornável), e `TIPOS_SEM_ESTORNO` é por tipo. Aquele caso continua recusado pelo
 * servidor com o botão visível, e fica declarado em G73.
 */
describe('MovimentacoesAlmoxarifado — estorno da devolução ao fornecedor (Etapa 45)', () => {
  beforeEach(() => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOV_DEVOLUCAO_FORNECEDOR });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' }] });
      }
      return Promise.resolve({ data: [] });
    });
  });

  test('não oferece estorno na devolução ao fornecedor, e CONTINUA oferecendo na saída comum', async () => {
    await renderizar();
    // MOV_DEVOLUCAO_FORNECEDOR = [SAIDA, DEVOLUCAO_FORNECEDOR]. A linha de controle é obrigatória:
    // sem ela o teste passaria com um `podeEstornar` que devolvesse false para tudo.
    expect(temBotaoEstorno(0)).toBe(true);
    expect(temBotaoEstorno(1)).toBe(false);
  });
});

// ─── Etapa 53: sugestão de localização na ENTRADA ──────────────────────────────────────────
describe('Etapa 53: sugestao de localizacao na entrada', () => {
  let sugestaoDoBanco;
  beforeEach(() => {
    sugestaoDoBanco = {
      padrao: { localizacao_id: 1, codigo: 'A-01', recusa: null },
      sugestoes: [
        { localizacao_id: 1, codigo: 'A-01', endereco_completo: 'A-01', motivo: 'PADRAO', quantidade_no_endereco: 3 },
        { localizacao_id: 2, codigo: 'B-01', endereco_completo: 'B-01', motivo: 'JA_TEM_O_MATERIAL', quantidade_no_endereco: 20 },
        { localizacao_id: 3, codigo: 'C-01', endereco_completo: 'C-01', motivo: 'VAZIA_COMPATIVEL', quantidade_no_endereco: 0 },
        { localizacao_id: 4, codigo: 'D-01', endereco_completo: 'D-01', motivo: 'VAZIA_COMPATIVEL', quantidade_no_endereco: 0 },
      ],
    };
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [
          { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' },
          { id: 11, codigo: 'MAT-2', nome: 'Perfil', unidade: 'PC' },
        ] });
      }
      if (url.endsWith('/sugestao-localizacao')) return Promise.resolve({ data: sugestaoDoBanco });
      if (url === '/almoxarifado/localizacoes') {
        return Promise.resolve({ data: [1, 2, 3, 4].map((id) => ({ id, codigo: `${'ABCD'[id - 1]}-01` })) });
      }
      return Promise.resolve({ data: [] });
    });
  });
  const blocoSugestoes = () => container.querySelector('[data-testid="sugestoes-localizacao"]');
  const selectDestino = () => [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((f) => f.textContent.includes('Localização de destino')).querySelector('select');
  const urlsSugestao = () => api.get.mock.calls.filter(([u]) => String(u).endsWith('/sugestao-localizacao'));
  async function entradaCom(materialId) {
    await abrirModalNovaMovimentacao();
    preencher(container.querySelector('.almox-modal select.almox-form-select'), String(materialId));
    preencher(seletorTipo(), 'ENTRADA');
    await esperarEfeitos();
  }

  test('ate 3 sugestoes com o motivo, e o clique preenche o destino (nada preenche sozinho)', async () => {
    await entradaCom(10);
    const botoes = [...blocoSugestoes().querySelectorAll('button')];
    expect(botoes.map((b) => b.textContent)).toEqual([
      'A-01 · padrão do material', 'B-01 · já tem este material (20)', 'C-01 · vazia',
    ]);
    expect(selectDestino().value).toBe('');
    await act(async () => { botoes[1].dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(selectDestino().value).toBe('2');
  });

  test('padrao RECUSADA: aviso com o motivo enquanto o destino esta vazio', async () => {
    sugestaoDoBanco = { padrao: { localizacao_id: 1, codigo: 'A-01', recusa: 'Localização A-01 está bloqueada' }, sugestoes: [] };
    await entradaCom(10);
    const aviso = container.querySelector('[data-testid="aviso-padrao-recusada"]');
    expect(aviso.textContent).toBe('A localização padrão A-01 não recebe este material (Localização A-01 está bloqueada) — escolha um destino.');
    // Fase 5: escolher o destino SOME com o aviso (a condição !destino não tinha prova).
    preencher(selectDestino(), '3');
    expect(container.querySelector('[data-testid="aviso-padrao-recusada"]')).toBeNull();
    expect(selectDestino().value).toBe('3');
  });

  test('padrao INATIVA: aviso proprio (o motor ainda aceitaria, e o saldo sumiria do mapa)', async () => {
    sugestaoDoBanco = { padrao: { localizacao_id: 1, codigo: 'A-01', recusa: null, inativa: true }, sugestoes: [] };
    await entradaCom(10);
    expect(container.querySelector('[data-testid="aviso-padrao-inativa"]').textContent)
      .toBe('A localização padrão A-01 está inativa — escolha um destino.');
    expect(container.querySelector('[data-testid="aviso-padrao-recusada"]')).toBeNull();
    preencher(selectDestino(), '2');
    expect(container.querySelector('[data-testid="aviso-padrao-inativa"]')).toBeNull();
  });

  test('trocar de material ZERA a sugestao na hora, antes da resposta nova chegar', async () => {
    await entradaCom(10);
    expect(blocoSugestoes()).not.toBeNull();
    let resolver;
    api.get.mockImplementation((url) => {
      if (url.endsWith('/sugestao-localizacao')) return new Promise((r) => { resolver = r; });
      return Promise.resolve({ data: [] });
    });
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '11');
    await esperarEfeitos();
    expect(blocoSugestoes()).toBeNull(); // as sugestões do material 10 não ficam na tela do 11
    await act(async () => { resolver({ data: sugestaoDoBanco }); });
    expect(blocoSugestoes()).not.toBeNull();
  });

  test('resposta ATRASADA do material anterior nao sobrescreve a do atual', async () => {
    const pendentes = {};
    api.get.mockImplementation((url) => {
      const m = String(url).match(/materiais\/(\d+)\/sugestao-localizacao$/);
      if (m) return new Promise((r) => { pendentes[m[1]] = r; });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [
          { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' },
          { id: 11, codigo: 'MAT-2', nome: 'Perfil', unidade: 'PC' },
        ] });
      }
      return Promise.resolve({ data: [] });
    });
    await entradaCom(10);
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '11');
    await esperarEfeitos();
    const so = (codigo) => ({ padrao: null, sugestoes: [{ localizacao_id: 9, codigo, endereco_completo: codigo, motivo: 'VAZIA_COMPATIVEL', quantidade_no_endereco: 0 }] });
    await act(async () => { pendentes['11'](({ data: so('DO-11') })); });
    await act(async () => { pendentes['10'](({ data: so('DO-10') })); }); // chega depois, e é do material velho
    expect([...blocoSugestoes().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['DO-11 · vazia']);
  });

  test('trocar de material LIMPA o destino que veio de sugestao; o escolhido a mao fica', async () => {
    await entradaCom(10);
    await act(async () => { blocoSugestoes().querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    expect(selectDestino().value).toBe('1');
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '11');
    await esperarEfeitos();
    expect(selectDestino().value).toBe('');
    // à mão
    preencher(selectDestino(), '4');
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    await esperarEfeitos();
    expect(selectDestino().value).toBe('4');
    // Clicou uma sugestão e DEPOIS trocou à mão: a troca manual vence — o destino fica.
    await act(async () => { blocoSugestoes().querySelector('button').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    preencher(selectDestino(), '3');
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '11');
    await esperarEfeitos();
    expect(selectDestino().value).toBe('3');
  });

  test('numa SAIDA nao ha GET de sugestao; sem material tambem nao', async () => {
    await abrirModalNovaMovimentacao();
    preencher(seletorTipo(), 'ENTRADA');
    await esperarEfeitos();
    expect(urlsSugestao()).toEqual([]);
    // SAIDA primeiro, material depois: escolher o material com ENTRADA dispararia um GET legítimo.
    preencher(seletorTipo(), 'SAIDA');
    preencher(container.querySelector('.almox-modal select.almox-form-select'), '10');
    await esperarEfeitos();
    expect(urlsSugestao()).toEqual([]);
    expect(blocoSugestoes()).toBeNull();
  });

  test('falha da sugestao nao quebra o formulario', async () => {
    api.get.mockImplementation((url) => {
      if (url.endsWith('/sugestao-localizacao')) return Promise.reject(new Error('x'));
      if (url === '/almoxarifado/materiais') return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa', unidade: 'PC' }] });
      return Promise.resolve({ data: [] });
    });
    await entradaCom(10);
    expect(blocoSugestoes()).toBeNull();
    expect(container.querySelector('.almox-modal')).not.toBeNull();
  });
});

// ─── Etapa 68: aviso de área especial no DESTINO ──────────────────────────────────────────
// O servidor é a única fonte das frases (GET /localizacoes/:id/aviso-area?material_id=); a tela
// mostra o `aviso` LITERAL, não bloqueia o envio e falha aberta. Mock só na fronteira HTTP, com as
// frases do contrato (stockService.avisoAreaEspecial).
describe('Etapa 68: aviso de area especial no destino', () => {
  const FRASE_SUCATA = 'Localização C-01 é área de sucata, mas guardar aqui não sucateia — o material continua no estoque disponível até o sucateamento aprovado.';
  const FRASE_DEVOLUCOES = 'Localização D-01 é área de devoluções, mas guardar aqui não muda o estado do material — ele continua disponível.';
  const FRASE_CLIENTE = 'Localização D-01 é área de materiais do cliente, e MAT-2 é material próprio.';
  let respostaAviso;
  beforeEach(() => {
    // (loc, material) -> Promise; padrão: 3 = sucata; 4 = devoluções (cliente para o MAT-2); 1/2 = sem área.
    respostaAviso = (loc, mat) => {
      if (loc === '3') return Promise.resolve({ data: { area: 'SUCATA', aviso: FRASE_SUCATA } });
      if (loc === '4' && mat === '11') return Promise.resolve({ data: { area: 'MATERIAIS_CLIENTE', aviso: FRASE_CLIENTE } });
      if (loc === '4') return Promise.resolve({ data: { area: 'DEVOLUCOES', aviso: FRASE_DEVOLUCOES } });
      return Promise.resolve({ data: { area: null, aviso: null } });
    };
    api.get.mockImplementation((url) => {
      const m = String(url).match(/^\/almoxarifado\/localizacoes\/(\d+)\/aviso-area\?material_id=(\d+)$/);
      if (m) return respostaAviso(m[1], m[2]);
      if (url === '/almoxarifado/movimentacoes') return Promise.resolve({ data: MOVIMENTOS });
      if (url === '/almoxarifado/materiais') {
        return Promise.resolve({ data: [
          { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC' },
          { id: 11, codigo: 'MAT-2', nome: 'Perfil', unidade: 'PC' },
        ] });
      }
      if (url === '/almoxarifado/localizacoes') {
        return Promise.resolve({ data: [1, 2, 3, 4].map((id) => ({ id, codigo: `${'ABCD'[id - 1]}-01` })) });
      }
      return Promise.resolve({ data: [] });
    });
  });
  const aviso = () => container.querySelector('[data-testid="aviso-area-especial"]');
  const selectMaterial = () => container.querySelector('.almox-modal select.almox-form-select');
  const selectDestino = () => [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((f) => f.textContent.includes('Localização de destino')).querySelector('select');
  const urlsAviso = () => api.get.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/aviso-area'));
  async function abrir(tipo, materialId) {
    await abrirModalNovaMovimentacao();
    if (materialId) preencher(selectMaterial(), String(materialId));
    preencher(seletorTipo(), tipo);
    await esperarEfeitos();
  }
  async function destino(id) {
    preencher(selectDestino(), String(id));
    await esperarEfeitos();
  }
  async function enviarQuantidade(qtd) {
    const inputs = [...container.querySelectorAll('.almox-modal input.almox-input')];
    preencher(inputs.find((i) => i.type === 'number'), String(qtd));
    const form = container.querySelector('.almox-modal form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  }

  test('destino que e area: o aviso do servidor aparece LITERAL abaixo do destino (ENTRADA e TRANSFERENCIA)', async () => {
    await abrir('ENTRADA', 10);
    await destino(3);
    expect(urlsAviso()).toEqual(['/almoxarifado/localizacoes/3/aviso-area?material_id=10']);
    expect(aviso().textContent).toBe(FRASE_SUCATA);
    expect(selectDestino().parentElement.contains(aviso())).toBe(true);
    preencher(seletorTipo(), 'TRANSFERENCIA');
    await esperarEfeitos();
    expect(aviso().textContent).toBe(FRASE_SUCATA);
  });

  test('aviso null nao mostra nada; e o mesmo campo MOSTRA quando o destino passa a ser area (metade positiva)', async () => {
    await abrir('ENTRADA', 10);
    await destino(2);
    expect(urlsAviso()).toEqual(['/almoxarifado/localizacoes/2/aviso-area?material_id=10']);
    expect(aviso()).toBeNull();
    await destino(4);
    expect(aviso().textContent).toBe(FRASE_DEVOLUCOES);
  });

  test('sem material ou sem destino nao busca; numa SAIDA (sem destino) tambem nao', async () => {
    await abrir('ENTRADA', null);
    await destino(3);
    expect(urlsAviso()).toEqual([]);
    expect(aviso()).toBeNull();
    preencher(seletorTipo(), 'SAIDA');
    preencher(selectMaterial(), '10');
    await esperarEfeitos();
    expect(urlsAviso()).toEqual([]);
    expect(aviso()).toBeNull();
  });

  test('trocar destino ou material LIMPA o aviso na hora e refaz a busca', async () => {
    await abrir('ENTRADA', 10);
    await destino(3);
    expect(aviso().textContent).toBe(FRASE_SUCATA);
    // Troca de destino com a resposta nova pendente: o aviso velho some antes dela chegar.
    let resolver;
    respostaAviso = () => new Promise((r) => { resolver = r; });
    await destino(4);
    expect(aviso()).toBeNull();
    await act(async () => { resolver({ data: { area: 'DEVOLUCOES', aviso: FRASE_DEVOLUCOES } }); });
    expect(aviso().textContent).toBe(FRASE_DEVOLUCOES);
    // Troca de material: o destino escolhido à mão fica, o aviso some e a busca é refeita com o novo material.
    preencher(selectMaterial(), '11');
    await esperarEfeitos();
    expect(selectDestino().value).toBe('4');
    expect(aviso()).toBeNull();
    expect(urlsAviso().slice(-1)).toEqual(['/almoxarifado/localizacoes/4/aviso-area?material_id=11']);
    await act(async () => { resolver({ data: { area: 'MATERIAIS_CLIENTE', aviso: FRASE_CLIENTE } }); });
    expect(aviso().textContent).toBe(FRASE_CLIENTE);
    // Voltar o destino para vazio: nada de aviso.
    await destino('');
    expect(aviso()).toBeNull();
  });

  test('resposta ATRASADA do destino anterior nao sobrescreve a do atual', async () => {
    const pendentes = {};
    respostaAviso = (loc) => new Promise((r) => { pendentes[loc] = r; });
    await abrir('ENTRADA', 10);
    await destino(3);
    await destino(4);
    await act(async () => { pendentes['4']({ data: { area: 'DEVOLUCOES', aviso: FRASE_DEVOLUCOES } }); });
    await act(async () => { pendentes['3']({ data: { area: 'SUCATA', aviso: FRASE_SUCATA } }); }); // chega depois, é do destino velho
    expect(aviso().textContent).toBe(FRASE_DEVOLUCOES);
  });

  test('falha da busca = sem aviso, e o envio sai com o destino (falha aberta)', async () => {
    respostaAviso = () => Promise.reject(Object.assign(new Error('x'), { response: { status: 404, data: { error: 'Localização não encontrada' } } }));
    await abrir('ENTRADA', 10);
    await destino(3);
    expect(aviso()).toBeNull();
    await enviarQuantidade(5);
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/v2', expect.objectContaining({
      tipo: 'ENTRADA', material_id: 10, quantidade: 5, localizacao_destino_id: 3,
    }));
  });

  test('com o aviso NA TELA o envio tambem sai (o aviso nunca bloqueia)', async () => {
    await abrir('ENTRADA', 10);
    await destino(3);
    expect(aviso().textContent).toBe(FRASE_SUCATA);
    await enviarQuantidade(5);
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/v2', expect.objectContaining({
      tipo: 'ENTRADA', material_id: 10, quantidade: 5, localizacao_destino_id: 3,
    }));
  });
});

/**
 * Etapa 71 T3: o estorno da ENTRADA_COMPRA de uma nota contra pedido desconta a linha do pedido e,
 * se a conta fechava antes e nao fecha depois, reabre o pedido. O servidor devolve isso em
 * `pedido_compra` (so quando um pedido foi tocado); a tela avisa DEPOIS do sucesso:
 * - reaberto -> "Pedido de compra <numero> reaberto: faltam <saldo> para receber";
 * - so descontado -> "Pedido de compra <numero>: o saldo a receber voltou a <saldo>";
 * - pedido cancelado/rejeitado (o comprador decidiu) ou saldo 0 -> nada alem do sucesso (Fase 2).
 * A leitura e defensiva: um TypeError depois do toast.success cairia no catch e mostraria um
 * toast.error de um estorno que deu certo.
 */
describe('MovimentacoesAlmoxarifado — aviso do pedido de compra no estorno (Etapa 71)', () => {
  const { toast } = jest.requireMock('react-toastify');

  const pedido = (extra) => ({
    id: 7, numero: 'PC-0007', pedido_item_id: 70, quantidade_estornada: 10,
    situacao_antes: 'RECEBIDO', situacao_depois: 'ABERTO', saldo_pendente: 10,
    status_anterior: 'recebido', status: 'enviado', reaberto: true, ...extra,
  });

  async function estornar() {
    await renderizar();
    await act(async () => { linhas()[0].querySelector('.almox-btn-icon.danger').click(); });
    const textarea = container.querySelector('.almox-modal textarea');
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    act(() => {
      setValue.call(textarea, 'lancei errado');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const botao = [...container.querySelectorAll('.almox-modal button')].find((b) => b.textContent === 'Confirmar Estorno');
    await act(async () => { botao.click(); });
    await esperarEfeitos();
  }

  const modalAberto = () => !!container.querySelector('.almox-modal textarea');

  test('pedido reaberto: aviso literal de reabertura, depois do sucesso', async () => {
    api.post.mockResolvedValue({ data: { success: true, estorno_id: 99, pedido_compra: pedido() } });
    await estornar();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/movimentacoes/1/cancelar', { motivo: 'lancei errado' });
    expect(toast.success).toHaveBeenCalledWith('Movimentação estornada!');
    expect(toast.info.mock.calls).toEqual([['Pedido de compra PC-0007 reaberto: faltam 10 para receber']]);
    expect(toast.error).not.toHaveBeenCalled();
    expect(modalAberto()).toBe(false);
  });

  test('pedido so descontado: aviso literal do saldo, sem ruido de ponto flutuante', async () => {
    api.post.mockResolvedValue({ data: { success: true, estorno_id: 99, pedido_compra: pedido({
      reaberto: false, situacao_antes: 'PARCIAL', situacao_depois: 'PARCIAL',
      status_anterior: 'enviado', status: 'enviado', saldo_pendente: 0.30000000000000004,
    }) } });
    await estornar();
    expect(toast.success).toHaveBeenCalledWith('Movimentação estornada!');
    expect(toast.info.mock.calls).toEqual([['Pedido de compra PC-0007: o saldo a receber voltou a 0,3']]); // Etapa 298 (RN-298.04): a virgula
    expect(toast.error).not.toHaveBeenCalled();
  });

  test.each([
    ['cancelado', { status: 'cancelado', status_anterior: 'cancelado', reaberto: false }],
    ['rejeitado', { status: 'rejeitado', status_anterior: 'rejeitado', reaberto: false }],
    ['saldo 0', { status: 'enviado', reaberto: false, saldo_pendente: 0 }],
  ])('pedido %s: so o sucesso, sem aviso extra', async (_nome, extra) => {
    api.post.mockResolvedValue({ data: { success: true, estorno_id: 99, pedido_compra: pedido(extra) } });
    await estornar();
    expect(toast.success).toHaveBeenCalledWith('Movimentação estornada!');
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(modalAberto()).toBe(false);
  });

  test('metade positiva: o mesmo pedido com status vivo e saldo > 0 AVISA (o filtro nao engole tudo)', async () => {
    api.post.mockResolvedValue({ data: { success: true, estorno_id: 99, pedido_compra: pedido({
      status: 'pendente', reaberto: false, saldo_pendente: 4,
    }) } });
    await estornar();
    expect(toast.info.mock.calls).toEqual([['Pedido de compra PC-0007: o saldo a receber voltou a 4']]);
  });

  test('sem pedido_compra: so o sucesso de hoje', async () => {
    api.post.mockResolvedValue({ data: { success: true, estorno_id: 99 } });
    await estornar();
    expect(toast.success).toHaveBeenCalledWith('Movimentação estornada!');
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('resposta sem data: nada de TypeError no catch, e o modal fecha', async () => {
    api.post.mockResolvedValue(undefined);
    await estornar();
    expect(toast.success).toHaveBeenCalledWith('Movimentação estornada!');
    expect(toast.info).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(modalAberto()).toBe(false);
  });

  test('recusa 400 da inspecao: mostra o error do servidor literal, sem sucesso', async () => {
    const msg = 'Esta entrada tem 4 PC em inspeção — decida a inspeção antes de estornar a entrada';
    api.post.mockRejectedValue(Object.assign(new Error('400'), { response: { status: 400, data: { error: msg } } }));
    await estornar();
    expect(toast.error.mock.calls).toEqual([[msg]]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.info).not.toHaveBeenCalled();
    expect(modalAberto()).toBe(true);
  });

  // Etapa 106 (RN-09): o estorno do ajuste de material de cliente sem `ajustar_material_cliente` volta 403 do MOTOR (o
  // gate da rota, `ajustar_estoque`, deixou o Gestor passar) — a tela mostra a literal E1 e nao o fallback.
  test('[106 RN-09] recusa 403 do estorno de ajuste de material de cliente: mostra a literal E1, sem sucesso', async () => {
    const msg = 'Estornar o ajuste do material CHP-0001, que pertence ao cliente Metalurgica X, exige a permissao '
      + '"ajustar_material_cliente" (seu perfil: GESTOR). Estornar ajuste de estoque de terceiro mexe no numero que o '
      + 'cliente vai cobrar.';
    api.post.mockRejectedValue(Object.assign(new Error('403'), { response: { status: 403, data: { error: msg } } }));
    await estornar();
    expect(toast.error.mock.calls).toEqual([[msg]]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(modalAberto()).toBe(true);
  });
});

// Etapa 156 (RN-156.02, C366): a lista de projetos recusada diz o motivo sob o Projeto do vinculo; o resto do vinculo (a OS, o centro de
// custo — leituras do proprio modulo) continua carregado.
describe('[RN-156.02, C366] o Projeto do vinculo com a lista de projetos recusada', () => {
  const recusa403 = () => Object.assign(new Error('Request failed with status code 403'), { response: { status: 403, data: RECUSA } });
  const campoDoModal = (rotulo) => [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((g) => g.querySelector('label')?.textContent.trim() === rotulo);
  const opcoes = (rotulo) => [...campoDoModal(rotulo).querySelectorAll('select option')].map((o) => o.textContent.trim());
  const aviso = (rotulo) => campoDoModal(rotulo).querySelector('[role="alert"]');
  const comProjetos = (resposta) => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation((url, ...resto) => {
      if (url === '/projetos') return resposta();
      if (url === '/almoxarifado/aux/ordens-servico') return Promise.resolve({ data: [{ id: 42, numero_os: 'OS-042', cliente_nome: 'ACME' }] });
      return original(url, ...resto);
    });
  };

  test('/projetos recusada (o fixture): o motivo sob o Projeto, so o "—" nele; a OS carregou e nao avisa', async () => {
    comProjetos(() => Promise.reject(recusa403()));
    await abrirModalNovaMovimentacao();
    await esperarEfeitos();
    expect(aviso('Projeto')?.textContent)
      .toBe('Sem acesso à lista de projetos: Acesso negado ao módulo. Recarregue a página para conferir suas permissões.');
    expect(opcoes('Projeto')).toEqual(['—']);
    expect(opcoes('Ordem de Serviço')).toEqual(['—', 'OS-042 — ACME']);
    expect(aviso('Ordem de Serviço')).toBeNull();
  });

  test('com a lista carregada, nenhum aviso e os projetos como opcoes', async () => {
    comProjetos(() => Promise.resolve({ data: [{ id: 7, nome: 'Projeto Alfa' }] }));
    await abrirModalNovaMovimentacao();
    await esperarEfeitos();
    expect(aviso('Projeto')).toBeNull();
    expect(container.querySelectorAll('.almox-modal [role="alert"]')).toHaveLength(0);
    expect(opcoes('Projeto')).toEqual(['—', 'Projeto Alfa']);
  });
});
