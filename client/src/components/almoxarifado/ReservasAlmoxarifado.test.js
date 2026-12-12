/**
 * Tela de reservas (feature 07, Etapa 4 — Task 4).
 *
 * Cobre as regras que o design da etapa marca como essenciais para a UI. Não são detalhes de
 * layout: cada uma corresponde a um jeito de a tela mentir sobre saldo, que é o que tornou a
 * feature perigosa antes da Etapa 4.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import ReservasAlmoxarifado, { STATUS_DONO_LIBERA_RESERVA } from './ReservasAlmoxarifado';
import api from '../../services/api';
// Etapa 155 (RN-155.01): o corpo REAL de GET /api/clientes e de GET /api/almoxarifado/aux/ordens-servico — o teste do servidor
// (listasNotificacoesPortao) confere que as chaves destes dois arquivos sao as de uma linha do servidor montado. O mock antigo
// (`/clientes` vazio, a OS com `numero`) provava o defeito: a tela lia campos que o servidor nao manda.
import CLIENTE_DO_SERVIDOR from './__fixtures__/clienteDoServidor.json';
import OS_DO_AUX_DO_SERVIDOR from './__fixtures__/osDoAuxDoServidor.json';
// Etapa 156 (RN-156.02): o corpo REAL do 403 das listas (o portao das listas) — conferido pelo listasNotificacoesPortao.
import RECUSA from './__fixtures__/recusaDaListaDoServidor.json';
// Etapa 247 (RN-247.07): uma linha REAL de GET /almoxarifado/reservas com a marca da nota (liberarLoteDeDuasNotas.api.test.js a confere).
import RESERVA_DA_NOTA from './__fixtures__/reservaDaNotaDoServidor.json';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

// Permissões controláveis POR TESTE (Etapa 77, RN-10). O padrão do beforeEach é tudo liberado:
// o alvo dos casos antigos é o comportamento da tela, e o gate real é do servidor. As variáveis
// têm prefixo `mock` porque a fábrica do jest.mock é içada e só pode citar nomes assim.
let mockPermissoes;
jest.mock('../../hooks/useAlmoxPermissoes', () => ({
  useAlmoxPermissoes: () => mockPermissoes,
}));

// useAuth lança fora do AuthProvider; a tela lê o user.id para saber se é quem pediu a requisição.
let mockUser;
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

/** Permissões em que `negadas` devolvem false — `bloquearSeNaoPode` segue o `pode`, como o hook. */
function permissoes(negadas = []) {
  const pode = jest.fn((acao) => !negadas.includes(acao));
  return {
    perfil: negadas.length ? 'PRODUCAO' : 'ADMINISTRADOR',
    pode,
    bloquearSeNaoPode: jest.fn((acao) => pode(acao)),
    loading: false,
  };
}

jest.mock('./ExtratoMaterialModal', () => ({
  __esModule: true,
  default: () => null,
}));

// Reserva de requisição já consumida pela metade — o caso NORMAL depois que a entrega passou
// a baixar contra a reserva.
const RESERVA_PARCIAL = {
  id: 1, material_id: 10, material_codigo: 'MAT-1', material_nome: 'Chapa 3mm', material_unidade: 'PC',
  quantidade: 10, quantidade_utilizada: 4, saldo: 6, status: 'ATIVA',
  origem: 'REQUISICAO', requisicao_id: 55, projeto_id: 7, os_id: null, os_referencia: null,
  cliente_id: null, solicitante_nome: 'Maria', data_necessidade: null, expira_em: null,
};

const RESERVA_EXPIRADA = {
  ...RESERVA_PARCIAL, id: 2, status: 'EXPIRADA', saldo: 0, quantidade_utilizada: 0, origem: 'MANUAL',
  requisicao_id: null,
};

const RESERVA_LIBERADA = {
  ...RESERVA_PARCIAL, id: 3, status: 'LIBERADA', saldo: 0, quantidade_utilizada: 0, origem: 'MANUAL',
  requisicao_id: null, motivo_liberacao: 'Projeto cancelado',
};

// Reserva MANUAL ativa: a única que se transfere (Etapa 77, F2 — reserva de requisição toma 400).
const RESERVA_MANUAL_ATIVA = {
  ...RESERVA_PARCIAL, id: 5, origem: 'MANUAL', requisicao_id: null,
};

let container;
let root;
let reservasDoBanco;
let clientesDoBanco;
let ordensDoBanco;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  reservasDoBanco = [RESERVA_PARCIAL];
  clientesDoBanco = [CLIENTE_DO_SERVIDOR];
  ordensDoBanco = [OS_DO_AUX_DO_SERVIDOR];
  mockPermissoes = permissoes();
  mockUser = { id: 1, nome: 'Admin' };
  // Implementações aqui, não na fábrica do jest.mock: clearAllMocks apaga implementações e só
  // o primeiro teste teria dados.
  api.get.mockImplementation((url) => {
    if (url === '/almoxarifado/reservas') return Promise.resolve({ data: reservasDoBanco });
    if (url === '/almoxarifado/estoque') {
      return Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_disponivel: 20 }] });
    }
    if (url === '/projetos') return Promise.resolve({ data: [{ id: 7, nome: 'Projeto Alfa' }, { id: 8, nome: 'Projeto Beta' }] });
    if (url === '/almoxarifado/aux/ordens-servico') return Promise.resolve({ data: ordensDoBanco });
    if (url === '/clientes') return Promise.resolve({ data: clientesDoBanco });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { success: true } });
  api.put.mockResolvedValue({ data: { success: true } });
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
    root.render(<MemoryRouter><ReservasAlmoxarifado /></MemoryRouter>);
  });
}

const linhas = () => [...container.querySelectorAll('.almox-table tbody tr')];
const textoDaLinha = (i) => linhas()[i].textContent;

/** Clica um botão de ação da linha pelo title. */
async function clicarAcao(indiceLinha, tituloParcial) {
  const botao = [...linhas()[indiceLinha].querySelectorAll('.almox-btn-icon')]
    .find((b) => b.getAttribute('title')?.includes(tituloParcial));
  await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

/** Campo do modal aberto, localizado pelo texto do <label>. */
function campoPorLabel(rotulo) {
  const grupo = [...container.querySelectorAll('.almox-modal .almox-field')]
    .find((g) => g.querySelector('label')?.textContent.replace('*', '').trim() === rotulo);
  return grupo.querySelector('input, textarea, select');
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

describe('ReservasAlmoxarifado', () => {
  test('mostra o saldo restante, não só a quantidade original', async () => {
    await renderizar();
    const texto = textoDaLinha(0);
    // 10 reservadas, 4 consumidas, 6 de saldo: as três precisam aparecer. Exibir só "10"
    // faria uma reserva já consumida pela metade parecer que segura o dobro do real.
    expect(texto).toContain('10 PC');
    expect(texto).toContain('4 PC');
    expect(texto).toContain('6 PC');
  });

  test('EXPIRADA e LIBERADA não usam o mesmo badge', async () => {
    reservasDoBanco = [RESERVA_EXPIRADA, RESERVA_LIBERADA];
    await renderizar();
    const badge = (i) => linhas()[i].querySelector('.almox-badge').className;
    expect(badge(0)).not.toBe(badge(1));
    // Expiração em massa é sintoma de prazo mal configurado; some se virar "liberada".
    expect(badge(0)).toContain('critico');
    expect(badge(1)).toContain('cancelado');
  });

  test('reserva não-ATIVA não oferece liberar nem transferir', async () => {
    reservasDoBanco = [RESERVA_LIBERADA];
    await renderizar();
    expect(linhas()[0].querySelectorAll('.almox-btn-icon')).toHaveLength(0);
  });

  test('liberar reserva de requisição avisa que a entrega volta a disputar estoque', async () => {
    await renderizar();
    await clicarAcao(0, 'Liberar');
    const modal = container.querySelector('.almox-modal').textContent;
    expect(modal).toContain('requisição #55');
    expect(modal).toMatch(/disputar/i);
  });

  test('liberar sem motivo não chama a API', async () => {
    await renderizar();
    await clicarAcao(0, 'Liberar');
    await clicarBotaoModal('Liberar');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('liberar com quantidade em branco libera o saldo inteiro (sem quantidade no body)', async () => {
    await renderizar();
    await clicarAcao(0, 'Liberar');
    preencher(campoPorLabel('Motivo'), 'Sobrou material');
    await clicarBotaoModal('Liberar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/reservas/1/liberar', { motivo: 'Sobrou material' });
  });

  test('liberar acima do saldo não chama a API', async () => {
    await renderizar();
    await clicarAcao(0, 'Liberar');
    preencher(campoPorLabel('Quantidade a liberar'), '9');   // saldo é 6
    preencher(campoPorLabel('Motivo'), 'Tentativa');
    await clicarBotaoModal('Liberar');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('transferir de projeto para OS limpa o projeto anterior em vez de acumular dono', async () => {
    // Fixture MANUAL desde a Etapa 77 (F2): reserva de requisição não se transfere.
    reservasDoBanco = [RESERVA_MANUAL_ATIVA];
    await renderizar();
    await clicarAcao(0, 'Transferir');
    preencher(campoPorLabel('Projeto'), '');          // tira o projeto 7
    preencher(campoPorLabel('Ordem de Serviço'), '42');
    await clicarBotaoModal('Transferir');

    // O servidor trata `undefined` como "manter" e string vazia como "limpar". Se a tela
    // enviasse só o campo preenchido, a reserva ficaria com projeto E OS — dono duplo, e o
    // relatório por projeto seguiria contando material que já é de outra OS.
    expect(api.put).toHaveBeenCalledWith('/almoxarifado/reservas/5/transferir', {
      projeto_id: '', os_id: 42, os_referencia: '', cliente_id: '',
    });
  });

  test('transferir sem destino nenhum não chama a API', async () => {
    reservasDoBanco = [RESERVA_MANUAL_ATIVA];
    await renderizar();
    await clicarAcao(0, 'Transferir');
    preencher(campoPorLabel('Projeto'), '');
    await clicarBotaoModal('Transferir');
    expect(api.put).not.toHaveBeenCalled();
  });

  // Etapa 77 (F2): o servidor recusa transferir reserva de requisição com 400. A tela não oferece
  // o botão — e a metade positiva: a manual da mesma lista continua com Transferir, e a de
  // requisição continua com Liberar (a linha não ficou sem ações).
  test('reserva de requisição não oferece Transferir; a manual oferece', async () => {
    reservasDoBanco = [RESERVA_PARCIAL, RESERVA_MANUAL_ATIVA];
    await renderizar();
    const titulos = (i) => [...linhas()[i].querySelectorAll('.almox-btn-icon')].map((b) => b.getAttribute('title') || '');
    expect(titulos(0).some((t) => t.includes('Liberar'))).toBe(true);
    expect(titulos(0).some((t) => t.includes('Transferir'))).toBe(false);
    expect(titulos(1).some((t) => t.includes('Liberar'))).toBe(true);
    expect(titulos(1).some((t) => t.includes('Transferir'))).toBe(true);
  });

  test('o disponível vem de /estoque, que é quem calcula o saldo disponível', async () => {
    await renderizar();
    // /materiais devolve o FÍSICO. Numa tela de reserva, oferecer físico como disponível
    // convida o usuário a reservar saldo que já está reservado.
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/estoque');
    expect(api.get).not.toHaveBeenCalledWith('/almoxarifado/materiais');
  });
});

// Etapa 77 (C137): a reserva de requisição só é liberada por quem PEDIU a requisição, pelo
// almoxarife ou pelo administrador. O servidor decide (403); a tela só não abre o modal para
// quem vai morrer no 403 — e diz a REGRA, não o "Solicite acesso" genérico.
describe('[RN-10] Liberar reserva de requisição — de quem é', () => {
  const MSG = 'Só quem pediu a requisição, o almoxarife ou o administrador liberam esta reserva';
  // Pedida pelo usuário 99, aprovada por outro (o `solicitante_id` da reserva é o APROVADOR — a
  // tela não pode usá-lo como dono).
  const RESERVA_DA_REQ = {
    ...RESERVA_PARCIAL, requisicao_numero: 'REQ-2026-0007', requisicao_solicitante_id: 99,
    solicitante_id: 1,
  };
  const modalAberto = () => container.querySelector('.almox-modal');

  test('(a) não é quem pediu e não tem liberar_reserva_requisicao: toast com a regra, modal não abre', async () => {
    reservasDoBanco = [RESERVA_DA_REQ];
    mockUser = { id: 1 };       // é o solicitante_id da RESERVA (aprovador), não o da requisição
    mockPermissoes = permissoes(['liberar_reserva_requisicao']);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(mockPermissoes.pode).toHaveBeenCalledWith('liberar_reserva_requisicao');
    expect(modalAberto()).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(MSG);
  });

  test('(b) quem pediu a requisição, sem liberar_reserva_requisicao: o modal abre', async () => {
    reservasDoBanco = [RESERVA_DA_REQ];
    mockUser = { id: 99 };
    mockPermissoes = permissoes(['liberar_reserva_requisicao']);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(modalAberto()).not.toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('(b2) com liberar_reserva_requisicao (almoxarife) sem ter pedido: o modal abre', async () => {
    reservasDoBanco = [RESERVA_DA_REQ];
    mockUser = { id: 1 };
    mockPermissoes = permissoes([]);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(modalAberto()).not.toBeNull();
  });

  test('(b3) quem pediu mas não tem reservar: barrado pelo gate de reservar (duas camadas)', async () => {
    reservasDoBanco = [RESERVA_DA_REQ];
    mockUser = { id: 99 };
    mockPermissoes = permissoes(['reservar', 'liberar_reserva_requisicao']);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(mockPermissoes.bloquearSeNaoPode).toHaveBeenCalledWith('reservar', expect.anything());
    expect(modalAberto()).toBeNull();
  });

  test('(b4) reserva manual: só o gate de reservar, como antes', async () => {
    reservasDoBanco = [{ ...RESERVA_EXPIRADA, id: 4, status: 'ATIVA', saldo: 3, requisicao_numero: null,
      requisicao_solicitante_id: null }];
    mockUser = { id: 1 };
    mockPermissoes = permissoes(['liberar_reserva_requisicao']);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(modalAberto()).not.toBeNull();
    expect(mockPermissoes.pode).not.toHaveBeenCalledWith('liberar_reserva_requisicao');
  });

  // Etapa 77, Fase 5 (F1): o dono só libera enquanto a requisição ainda se cancela. Depois que a
  // separação começou o servidor devolve 403 — a tela não abre o modal para isso.
  const MSG_SEPARACAO = 'Esta requisição já está em separação — só o almoxarife ou o administrador liberam a reserva agora';
  test.each(['EM_SEPARACAO', 'PRONTA_PARA_RETIRADA'])(
    '(d) quem pediu, sem liberar_reserva_requisicao, com a requisição %s: toast da separação, modal não abre',
    async (status) => {
      reservasDoBanco = [{ ...RESERVA_DA_REQ, requisicao_status: status }];
      mockUser = { id: 99 };
      mockPermissoes = permissoes(['liberar_reserva_requisicao']);
      await renderizar();
      await clicarAcao(0, 'Liberar');
      expect(modalAberto()).toBeNull();
      expect(toast.error).toHaveBeenCalledWith(MSG_SEPARACAO);
    },
  );

  test('(d2) quem pediu, com a requisição TOTALMENTE_RESERVADA (ainda se cancela): o modal abre', async () => {
    reservasDoBanco = [{ ...RESERVA_DA_REQ, requisicao_status: 'TOTALMENTE_RESERVADA' }];
    mockUser = { id: 99 };
    mockPermissoes = permissoes(['liberar_reserva_requisicao']);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(modalAberto()).not.toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('(d3) com liberar_reserva_requisicao e a requisição EM_SEPARACAO: o modal abre', async () => {
    reservasDoBanco = [{ ...RESERVA_DA_REQ, requisicao_status: 'EM_SEPARACAO' }];
    mockUser = { id: 1 };
    mockPermissoes = permissoes([]);
    await renderizar();
    await clicarAcao(0, 'Liberar');
    expect(modalAberto()).not.toBeNull();
  });

  // Etapa 101 (RN-06, B528): a máquina ganhou EM_SEPARACAO -> CANCELADO, condicional à caixa vazia sem entrega — o dono
  // não libera ali. A lista do servidor passou a ser STATUS_CANCELAVEIS_SEM_CONDICAO (as setas para CANCELADO menos as
  // condicionais); a guarda abaixo confere que a EM_SEPARACAO TEM a seta e mesmo assim fica de fora.
  test('(d4) a lista de status em que o dono libera é a do servidor: os que vão para CANCELADO sem condição', () => {
    // eslint-disable-next-line global-require, import/no-unresolved
    const { TRANSICOES, STATUS_CANCELAVEIS_SEM_CONDICAO } = require('../../../../server/services/almoxarifado/requisitionStateMachine');
    const doServidor = [...STATUS_CANCELAVEIS_SEM_CONDICAO];
    expect(TRANSICOES.EM_SEPARACAO).toContain('CANCELADO');
    expect(doServidor).not.toContain('EM_SEPARACAO');
    // Guarda da guarda: import quebrado viria vazio e o toEqual compararia nada com nada.
    expect(doServidor).toContain('TOTALMENTE_RESERVADA');
    expect([...STATUS_DONO_LIBERA_RESERVA].sort()).toEqual([...doServidor].sort());
  });

  test('(c) com o número da requisição: a coluna e o modal mostram REQ-…, não o id', async () => {
    reservasDoBanco = [RESERVA_DA_REQ];
    mockUser = { id: 99 };
    await renderizar();
    expect(textoDaLinha(0)).toContain('REQ-2026-0007');
    expect(textoDaLinha(0)).not.toContain('#55');
    await clicarAcao(0, 'Liberar');
    const modal = modalAberto().textContent;
    expect(modal).toContain('requisição REQ-2026-0007');
    expect(modal).not.toContain('#55');
  });
});

// Etapa 155 (RN-155.01, C367, C368): o cliente pela razao social (o nome fantasia quando ela e vazia) e a OS pelo numero (com o cliente,
// quando ha), nos dois seletores e na coluna de destino — montados com o corpo REAL do servidor (os fixtures, conferidos pelo servidor).
describe('[RN-155.01] o cliente e a OS pelos campos que o servidor manda', () => {
  const opcoes = (rotulo) => [...campoPorLabel(rotulo).querySelectorAll('option')].map((o) => [o.value, o.textContent]);
  async function abrirNovaReserva() {
    const botao = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Reserva'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  }

  test('o fixture e o corpo do servidor: sem `nome` no cliente, sem `numero` na OS (o que a tela lia)', () => {
    expect(Object.keys(CLIENTE_DO_SERVIDOR)).toEqual(expect.arrayContaining(['id', 'razao_social', 'nome_fantasia']));
    expect(CLIENTE_DO_SERVIDOR).not.toHaveProperty('nome');
    // Etapa 176 (M3, aditivo): o aux passou a mandar `cliente_id` (o select de OS do recebimento confere o dono).
    // Etapa 260 (RN-260.04, aditivo): + `projeto_id` (o formulario da requisicao preenche o Projeto com ele).
    expect(Object.keys(OS_DO_AUX_DO_SERVIDOR).sort()).toEqual(['cliente_id', 'cliente_nome', 'id', 'numero_os', 'projeto_id', 'status']);
  });

  test('Nova Reserva: o cliente pela razao social, pelo nome fantasia quando ela e vazia; a OS pelo numero, com o cliente so quando ha', async () => {
    clientesDoBanco = [CLIENTE_DO_SERVIDOR, { ...CLIENTE_DO_SERVIDOR, id: 4, razao_social: '', nome_fantasia: 'BETA' }];
    ordensDoBanco = [OS_DO_AUX_DO_SERVIDOR, { ...OS_DO_AUX_DO_SERVIDOR, id: 43, numero_os: 'OS-043', cliente_nome: null }];
    await renderizar();
    await abrirNovaReserva();
    expect(opcoes('Cliente')).toEqual([['', '—'], ['3', 'ACME INDUSTRIA LTDA'], ['4', 'BETA']]);
    expect(opcoes('Ordem de Serviço')).toEqual([['', '—'], ['42', 'OS-042 — ACME INDUSTRIA LTDA'], ['43', 'OS-043']]);
  });

  test('Transferir: os mesmos rotulos; a coluna e o modal dizem o cliente e o numero da OS da reserva, e "OS #<id>" quando a OS nao esta na lista', async () => {
    reservasDoBanco = [
      { ...RESERVA_MANUAL_ATIVA, id: 6, projeto_id: null, cliente_id: 3 },
      { ...RESERVA_MANUAL_ATIVA, id: 7, projeto_id: null, os_id: 42 },
      { ...RESERVA_MANUAL_ATIVA, id: 8, projeto_id: null, os_id: 99 },
      { ...RESERVA_MANUAL_ATIVA, id: 9, projeto_id: null, cliente_id: 77 },
    ];
    await renderizar();
    expect(textoDaLinha(0)).toContain('ACME INDUSTRIA LTDA');
    expect(textoDaLinha(1)).toContain('OS-042');
    expect(textoDaLinha(1)).not.toContain('OS #42');
    expect(textoDaLinha(2)).toContain('OS #99');
    expect(textoDaLinha(3)).toContain('Cliente #77');
    await clicarAcao(0, 'Transferir');
    expect(container.querySelector('.almox-modal').textContent).toContain('atualmente em ACME INDUSTRIA LTDA');
    expect(opcoes('Cliente')).toEqual([['', '—'], ['3', 'ACME INDUSTRIA LTDA']]);
    expect(opcoes('Ordem de Serviço')).toEqual([['', '—'], ['42', 'OS-042 — ACME INDUSTRIA LTDA']]);
  });
});

// Etapa 156 (RN-156.02, C366): a lista de projetos ou a de clientes recusada (o corpo REAL do 403 do portao das listas — o fixture,
// conferido pelo teste do servidor listasNotificacoesPortao) deixa de virar seletor vazio calado: cada seletor que ela alimenta diz o motivo
// logo abaixo, e o resto da tela continua (a outra lista, as opcoes que nao dependem dela). Lido por campo: ha ate 3 avisos na tela de uma vez.
describe('[RN-156.02, C366] a lista recusada diz o motivo sob o seletor', () => {
  const recusa403 = () => Object.assign(new Error('Request failed with status code 403'), { response: { status: 403, data: RECUSA } });
  const FRASE_PROJETOS = 'Sem acesso à lista de projetos: Acesso negado ao módulo. Recarregue a página para conferir suas permissões.';
  const FRASE_CLIENTES = 'Sem acesso à lista de clientes: Acesso negado ao módulo. Recarregue a página para conferir suas permissões.';
  const avisoDoCampo = (rotulo) => campoPorLabel(rotulo).closest('.almox-field').querySelector('[role="alert"]');
  const opcoes = (rotulo) => [...campoPorLabel(rotulo).querySelectorAll('option')].map((o) => o.textContent);
  const avisoDoFiltro = () => {
    const prox = container.querySelector('.almox-filters').nextElementSibling;
    return prox ? prox.querySelector('[role="alert"]') : null;
  };
  const recusar = (lista) => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation((url, ...resto) => (url === lista ? Promise.reject(recusa403()) : original(url, ...resto)));
  };
  async function abrirNovaReserva() {
    const botao = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Reserva'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  }

  test('/projetos recusada: o motivo sob o filtro e sob o Projeto da reserva nova; o Cliente carrega e nao avisa', async () => {
    recusar('/projetos');
    await renderizar();
    expect(avisoDoFiltro()?.textContent).toBe(FRASE_PROJETOS);
    const filtroProjetos = [...container.querySelectorAll('.almox-filters select')][2];
    expect([...filtroProjetos.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Todos os projetos']);
    await abrirNovaReserva();
    expect(avisoDoCampo('Projeto')?.textContent).toBe(FRASE_PROJETOS);
    expect(opcoes('Projeto')).toEqual(['—']);
    // a metade positiva: a outra lista chegou e o seletor dela nao avisa
    expect(opcoes('Cliente')).toEqual(['—', 'ACME INDUSTRIA LTDA']);
    expect(avisoDoCampo('Cliente')).toBeNull();
  });

  test('/clientes recusada: o motivo sob o Cliente da reserva nova; os projetos carregam, o filtro nao avisa', async () => {
    recusar('/clientes');
    await renderizar();
    expect(avisoDoFiltro()).toBeNull();
    await abrirNovaReserva();
    expect(avisoDoCampo('Cliente')?.textContent).toBe(FRASE_CLIENTES);
    expect(opcoes('Cliente')).toEqual(['—']);
    expect(opcoes('Projeto')).toEqual(['—', 'Projeto Alfa', 'Projeto Beta']);
    expect(avisoDoCampo('Projeto')).toBeNull();
  });

  test('com as duas listas carregadas, nenhum aviso (no filtro, na reserva nova, na transferencia)', async () => {
    reservasDoBanco = [RESERVA_MANUAL_ATIVA];
    await renderizar();
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(0);
    await abrirNovaReserva();
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(0);
    await clicarBotaoModal('Cancelar');
    await clicarAcao(0, 'Transferir');
    expect(container.querySelector('.almox-modal h2').textContent).toBe('Transferir reserva');
    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(0);
    expect(opcoes('Projeto')).toEqual(['—', 'Projeto Alfa', 'Projeto Beta']);
  });

  test('(Fase 2 I3) transferir a reserva do projeto 12 com /projetos recusada: "Projeto #12 — fora da lista" marcada, o aviso, e "—" manda o projeto vazio', async () => {
    reservasDoBanco = [{ ...RESERVA_MANUAL_ATIVA, id: 12, projeto_id: 12, cliente_id: 3 }];
    recusar('/projetos');
    await renderizar();
    await clicarAcao(0, 'Transferir');
    const projeto = campoPorLabel('Projeto');
    expect(projeto.value).toBe('12');
    expect(projeto.selectedOptions[0].textContent).toBe('Projeto #12 — fora da lista');
    expect(avisoDoCampo('Projeto')?.textContent).toBe(FRASE_PROJETOS);
    // o cliente 3 esta na lista: sem opcao "fora da lista" nem aviso
    expect(opcoes('Cliente')).toEqual(['—', 'ACME INDUSTRIA LTDA']);
    expect(avisoDoCampo('Cliente')).toBeNull();
    preencher(projeto, '');
    await clicarBotaoModal('Transferir');
    expect(api.put).toHaveBeenCalledWith('/almoxarifado/reservas/12/transferir', {
      projeto_id: '', os_id: '', os_referencia: '', cliente_id: 3,
    });
  });

  test('transferir a reserva do cliente 7 com /clientes recusada: "Cliente #7 — fora da lista" marcada, e mantida vai no PUT', async () => {
    reservasDoBanco = [{ ...RESERVA_MANUAL_ATIVA, id: 13, projeto_id: null, cliente_id: 7 }];
    recusar('/clientes');
    await renderizar();
    await clicarAcao(0, 'Transferir');
    const cliente = campoPorLabel('Cliente');
    expect(cliente.value).toBe('7');
    expect(cliente.selectedOptions[0].textContent).toBe('Cliente #7 — fora da lista');
    expect(avisoDoCampo('Cliente')?.textContent).toBe(FRASE_CLIENTES);
    expect(avisoDoCampo('Projeto')).toBeNull();
    preencher(campoPorLabel('Projeto'), '8');
    await clicarBotaoModal('Transferir');
    expect(api.put).toHaveBeenCalledWith('/almoxarifado/reservas/13/transferir', {
      projeto_id: 8, os_id: '', os_referencia: '', cliente_id: 7,
    });
  });
});

// Etapa 221 (C479): o servidor nao deixa a reserva manual contar peca de lote impedido; a tela avisa e mostra a recusa.
describe('[RN-221.10 / .11] Nova Reserva e o lote impedido', () => {
  const AVISO = 'Peças em lote bloqueado, reprovado ou vencido não entram na reserva.';
  const RECUSA_221 = 'Saldo disponível insuficiente: 4. Não entram 6 PC em lote bloqueado, reprovado ou vencido.';
  const comEstoque = (controleLote, controleSerie = 0) => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/estoque'
      ? Promise.resolve({ data: [{ id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_disponivel: 10,
        controle_lote: controleLote, controle_serie: controleSerie }] })
      : anterior(url)));
  };
  async function abrirEEscolher() {
    await renderizar();
    const botao = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Reserva'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    preencher(campoPorLabel('Material'), '10');
  }

  test('[RN-221.10] material com controle de lote: o aviso aparece sob o Disponível (literal); sem controle de lote, não', async () => {
    comEstoque(1);
    await abrirEEscolher();
    expect(container.textContent).toContain(AVISO);
    act(() => root.unmount());
    root = createRoot(container);
    comEstoque(0);
    await abrirEEscolher();
    expect(container.textContent).toContain('Disponível: 10 PC');
    expect(container.textContent).not.toContain(AVISO);
  });

  test('[RN-221.10 b] (Fase 5) material com lote E serie: o aviso tambem aparece', async () => {
    comEstoque(1, 1);
    await abrirEEscolher();
    expect(container.textContent).toContain('Disponível: 10 PC');
    expect(container.textContent).toContain(AVISO);
  });

  test('[RN-221.11] a recusa do servidor vai literal para o toast', async () => {
    comEstoque(1);
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: RECUSA_221 } } });
    await abrirEEscolher();
    preencher(campoPorLabel('Quantidade'), '5');
    const form = container.querySelector('.almox-modal form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/reservas', { material_id: 10, quantidade: 5 });
    expect(toast.error).toHaveBeenCalledWith(RECUSA_221);
    expect(toast.success).not.toHaveBeenCalled();
  });
});

// Etapa 222 (C481, 1a parte; RN-222.09, .10, B1478): o formulario troca o aviso fixo da 221 pelo numero do material escolhido, lido do
// extrato dele (`material.lote_impedido`). Enquanto busca, se falhar ou se o campo nao vier: o aviso fixo (nunca menos que a 221).
describe('[RN-222.09 / .10] Nova Reserva diz quanto do material esta em lote impedido', () => {
  const AVISO = 'Peças em lote bloqueado, reprovado ou vencido não entram na reserva.';
  const NUMERO = (n, un) => `${n} ${un} deste material estão em lote bloqueado, reprovado ou vencido e não entram na reserva.`;
  const MATS = [
    { id: 10, codigo: 'MAT-1', nome: 'Chapa 3mm', unidade: 'PC', quantidade_disponivel: 10, controle_lote: 1, controle_serie: 0 },
    { id: 11, codigo: 'MAT-2', nome: 'Tubo 2pol', unidade: 'M', quantidade_disponivel: 8, controle_lote: 1, controle_serie: 0 },
    { id: 12, codigo: 'MAT-3', nome: 'Parafuso', unidade: 'UN', quantidade_disponivel: 50, controle_lote: 0, controle_serie: 0 },
  ];
  const urlExtrato = (id) => `/almoxarifado/materiais/${id}/extrato`;
  // extratos: { id: numero | Error | Promise }
  const comExtratos = (extratos) => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/estoque') return Promise.resolve({ data: MATS });
      const id = Object.keys(extratos).find((k) => url === urlExtrato(k));
      if (id !== undefined) {
        const v = extratos[id];
        if (v instanceof Error) return Promise.reject(v);
        if (v && typeof v.then === 'function') return v;
        return Promise.resolve({ data: { material: { id: Number(id), lote_impedido: v }, saldos_localizacao: [], movimentacoes: [], reservas: [] } });
      }
      return anterior(url);
    });
  };
  const aviso = () => container.querySelector('.almox-reserva-aviso-lote');
  async function abrir() {
    await renderizar();
    const botao = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Reserva'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  }
  async function escolher(id) {
    preencher(campoPorLabel('Material'), String(id));
    await act(async () => { await Promise.resolve(); });
  }

  test('[RN-222.09] lote_impedido 6: o número no lugar do aviso fixo; o Disponível igual', async () => {
    comExtratos({ 10: 6 });
    await abrir(); await escolher(10);
    expect(api.get).toHaveBeenCalledWith(urlExtrato(10));
    expect(aviso().textContent).toBe(NUMERO(6, 'PC'));
    expect(container.textContent).not.toContain(AVISO);
    expect(container.textContent).toContain('Disponível: 10 PC');
  });

  test('[RN-222.09] [controle positivo] lote_impedido 0: nem número nem aviso fixo', async () => {
    comExtratos({ 10: 0 });
    await abrir(); await escolher(10);
    expect(aviso()).toBeNull();
    expect(container.textContent).not.toContain('em lote bloqueado, reprovado ou vencido');
  });

  test('[RN-222.09] o extrato falhou: o aviso fixo da 221', async () => {
    comExtratos({ 10: Object.assign(new Error('x'), { response: { status: 500 } }) });
    await abrir(); await escolher(10);
    expect(aviso().textContent).toBe(AVISO);
  });

  test('[RN-222.09] o extrato veio sem o campo (servidor antigo): o aviso fixo da 221', async () => {
    comExtratos({ 10: undefined });
    await abrir(); await escolher(10);
    expect(aviso().textContent).toBe(AVISO);
  });

  test('[RN-222.09] enquanto busca: o aviso fixo', async () => {
    comExtratos({ 10: new Promise(() => {}) });
    await abrir(); await escolher(10);
    expect(aviso().textContent).toBe(AVISO);
  });

  test('[RN-222.09] sem controle de lote: não busca o extrato e nada aparece', async () => {
    comExtratos({ 12: 6 });
    await abrir(); await escolher(12);
    expect(api.get).not.toHaveBeenCalledWith(urlExtrato(12));
    expect(aviso()).toBeNull();
    expect(container.textContent).toContain('Disponível: 50 UN');
  });

  test('[RN-222.09 b] (Fase 5) material sem unidade: o número sem a unidade e sem espaço duplo', async () => {
    MATS.push({ id: 13, codigo: 'MAT-4', nome: 'Sem unidade', unidade: null, quantidade_disponivel: 9, controle_lote: 1, controle_serie: 0 });
    try {
      comExtratos({ 13: 6 });
      await abrir(); await escolher(13);
      expect(aviso().textContent).toBe('6 deste material estão em lote bloqueado, reprovado ou vencido e não entram na reserva.');
    } finally { MATS.pop(); }
  });

  test('[RN-222.10] a resposta do material que deixou de ser o escolhido é ignorada', async () => {
    let soltarA;
    const lentoA = new Promise((res) => { soltarA = res; });
    comExtratos({ 10: lentoA, 11: 2 });
    await abrir();
    await escolher(10);
    await escolher(11);
    expect(aviso().textContent).toBe(NUMERO(2, 'M'));
    await act(async () => {
      soltarA({ data: { material: { id: 10, lote_impedido: 6 }, saldos_localizacao: [], movimentacoes: [], reservas: [] } });
      await Promise.resolve();
    });
    expect(aviso().textContent).toBe(NUMERO(2, 'M'));
    // e voltar ao A busca de novo e mostra o dele
    comExtratos({ 10: 6, 11: 2 });
    await escolher(10);
    expect(aviso().textContent).toBe(NUMERO(6, 'PC'));
  });
});

// Etapa 223 (C481, 2a parte; RN-223.10, B1483): a lista de materiais da Nova Reserva (as linhas do `/estoque`, que agora trazem
// `lote_impedido`) diz o numero ao lado do Disponivel — DEPOIS do parentese (o impedido pode passar do disponivel; Fase 2 M2) e so com > 0.
describe('[RN-223.10] Nova Reserva: a lista de materiais diz quanto esta em lote impedido', () => {
  const MATS = [
    { id: 20, codigo: 'E-1', nome: 'Mat', unidade: 'un', quantidade_disponivel: 10, controle_lote: 1, controle_serie: 0, lote_impedido: 6 },
    { id: 21, codigo: 'E-2', nome: 'Zero', unidade: 'un', quantidade_disponivel: 10, controle_lote: 1, controle_serie: 0, lote_impedido: 0 },
    { id: 22, codigo: 'E-3', nome: 'Ausente', unidade: 'un', quantidade_disponivel: 10, controle_lote: 0, controle_serie: 0 },
    { id: 23, codigo: 'E-4', nome: 'Maior', unidade: 'un', quantidade_disponivel: 0, controle_lote: 1, controle_serie: 0, lote_impedido: 6 },
    { id: 24, codigo: 'E-5', nome: 'Texto', unidade: 'un', quantidade_disponivel: 10, controle_lote: 1, controle_serie: 0, lote_impedido: 'x' },
    { id: 25, codigo: 'E-6', nome: 'Kg', unidade: 'KG', quantidade_disponivel: 3, controle_lote: 1, controle_serie: 0, lote_impedido: 2.5 },
    { id: 26, codigo: 'E-7', nome: 'Meio', unidade: 'KG', quantidade_disponivel: 3, controle_lote: 1, controle_serie: 0, lote_impedido: 0.5 },
  ];
  beforeEach(() => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/estoque' ? Promise.resolve({ data: MATS }) : anterior(url)));
  });
  async function abrir() {
    await renderizar();
    const botao = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Nova Reserva'));
    await act(async () => { botao.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  }
  const opcao = (id) => [...campoPorLabel('Material').querySelectorAll('option')].find((o) => o.value === String(id));

  test('[RN-223.10] lote_impedido 6: "E-1 — Mat (Disponível: 10 un) · 6 em lote impedido"', async () => {
    await abrir();
    expect(opcao(20).textContent).toBe('E-1 — Mat (Disponível: 10 un) · 6 em lote impedido');
  });

  test('[RN-223.10] impedido maior que o Disponível: fora do parêntese', async () => {
    await abrir();
    expect(opcao(23).textContent).toBe('E-4 — Maior (Disponível: 0 un) · 6 em lote impedido');
  });

  test('[RN-223.10 b] (Fase 5) fracionado e menor que 1: o número com vírgula (Etapa 298), sem arredondar a inteiro', async () => {
    await abrir();
    expect(opcao(25).textContent).toBe('E-6 — Kg (Disponível: 3 KG) · 2,5 em lote impedido'); // Etapa 298 (RN-298.04): a virgula
    expect(opcao(26).textContent).toBe('E-7 — Meio (Disponível: 3 KG) · 0,5 em lote impedido');
  });

  test('[RN-223.10] 0, ausente ou texto: o texto de sempre — e a opção com número está lá', async () => {
    await abrir();
    expect(opcao(21).textContent).toBe('E-2 — Zero (Disponível: 10 un)');
    expect(opcao(22).textContent).toBe('E-3 — Ausente (Disponível: 10 un)');
    expect(opcao(24).textContent).toBe('E-5 — Texto (Disponível: 10 un)');
    expect(opcao(20).textContent).toContain('em lote impedido');
  });
});

// Etapa 247 (RN-247.07, C524): a reserva com a marca de uma nota diz qual, na coluna Origem / Destino — montada com o corpo REAL de
// GET /almoxarifado/reservas (a fixture, conferida pelo liberarLoteDeDuasNotas.api.test.js do servidor).
describe('[RN-247.07] a reserva da nota', () => {
  test('a reserva com a marca da nota mostra "Recebimento <numero> · NF <nota>"', async () => {
    reservasDoBanco = [RESERVA_DA_NOTA];
    await renderizar();
    const linha = linhas()[0];
    expect(linha.textContent).toContain(RESERVA_DA_NOTA.requisicao_numero);
    expect(linha.querySelector('.reserva-da-nota').textContent)
      .toBe(`Recebimento ${RESERVA_DA_NOTA.recebimento_numero} · NF ${RESERVA_DA_NOTA.recebimento_nota_fiscal}`);
  });

  test('sem NF no recebimento: só o número do recebimento', async () => {
    reservasDoBanco = [{ ...RESERVA_DA_NOTA, recebimento_nota_fiscal: null }];
    await renderizar();
    expect(linhas()[0].querySelector('.reserva-da-nota').textContent).toBe(`Recebimento ${RESERVA_DA_NOTA.recebimento_numero}`);
  });

  test('a reserva sem nota não mostra a linha — e a reserva está na tela', async () => {
    reservasDoBanco = [{ ...RESERVA_DA_NOTA, recebimento_id: null, recebimento_numero: null, recebimento_nota_fiscal: null }];
    await renderizar();
    expect(linhas()).toHaveLength(1);
    expect(linhas()[0].textContent).toContain(RESERVA_DA_NOTA.material_nome);
    expect(linhas()[0].querySelector('.reserva-da-nota')).toBeNull();
    expect(linhas()[0].textContent).not.toContain('Recebimento');
  });
});

// Etapa 332 (RN-332.10/11): a reserva do departamento (chegada de item de pedido dividido) mostra o departamento na coluna Origem /
// Destino e não oferece Transferir (o servidor recusa com 400); Liberar continua. A metade positiva: a manual comum mantém Transferir.
describe('[RN-332.11] a reserva do departamento', () => {
  const DO_SETOR = {
    ...RESERVA_DA_NOTA, id: 77, origem: 'MANUAL', requisicao_id: null, requisicao_numero: null, item_requisicao_id: null,
    os_id: null, os_referencia: null, projeto_id: null, cliente_id: null, setor_destino: 'Pintura', status: 'ATIVA',
  };

  test('mostra "Departamento <nome>" e a linha do recebimento', async () => {
    reservasDoBanco = [DO_SETOR];
    await renderizar();
    const linha = linhas()[0];
    expect(linha.textContent).toContain('Departamento Pintura');
    expect(linha.querySelector('.reserva-da-nota').textContent).toContain(`Recebimento ${RESERVA_DA_NOTA.recebimento_numero}`);
  });

  test('sem Transferir; com Liberar — e a manual comum continua com Transferir', async () => {
    reservasDoBanco = [DO_SETOR, RESERVA_MANUAL_ATIVA];
    await renderizar();
    const titulos = (i) => [...linhas()[i].querySelectorAll('.almox-btn-icon')].map((b) => b.getAttribute('title') || '');
    expect(titulos(0).some((t) => t.includes('Liberar'))).toBe(true);
    expect(titulos(0).some((t) => t.includes('Transferir'))).toBe(false);
    expect(titulos(1).some((t) => t.includes('Transferir'))).toBe(true);
  });
});

// Etapa 333 (RN-333.19): o ajuste da separação — a reserva da chegada para OS/departamento (MANUAL, com a nota) ganha o botão Ajustar;
// a janela lê os destinos do servidor (o contrato do plano da 333) e manda o ajuste; a recusa do servidor aparece literal.
describe('[RN-333.19] ajustar a separação', () => {
  const DO_SETOR = {
    ...RESERVA_DA_NOTA, id: 77, origem: 'MANUAL', requisicao_id: null, requisicao_numero: null, item_requisicao_id: null,
    os_id: null, os_referencia: null, projeto_id: null, cliente_id: null, setor_destino: 'Pintura', status: 'ATIVA',
  };
  const DESTINOS = {
    reserva_id: 77, material_id: 9, saldo: 4, origem: { tipo: 'setor', setor: 'Pintura', os_id: null, numero_os: null },
    destinos: [
      { tipo: 'os', os_id: 31, numero_os: 'OS-31', setor: null, disponivel: true },
      { tipo: 'setor', setor: 'Solda', os_id: null, numero_os: null, disponivel: false,
        motivo: 'O departamento Solda está desativado — não recebe mais reserva.' },
      { tipo: 'estoque', disponivel: true },
    ],
  };
  const titulos = (i) => [...linhas()[i].querySelectorAll('.almox-btn-icon')].map((b) => b.getAttribute('title') || '');
  const comDestinos = () => {
    const anterior = api.get.getMockImplementation();
    api.get.mockImplementation((url, ...rest) => (url === '/almoxarifado/reservas/77/destinos-do-ajuste'
      ? Promise.resolve({ data: DESTINOS }) : anterior(url, ...rest)));
  };

  test('o botão Ajustar aparece só na reserva da chegada para OS ou departamento', async () => {
    const DA_OS = { ...DO_SETOR, id: 78, setor_destino: null, os_id: 31, os_referencia: 'OS-31' };
    reservasDoBanco = [DO_SETOR, DA_OS, RESERVA_MANUAL_ATIVA, RESERVA_PARCIAL, RESERVA_DA_NOTA];
    await renderizar();
    expect(titulos(0).some((t) => t.includes('Ajustar'))).toBe(true);
    expect(titulos(1).some((t) => t.includes('Ajustar'))).toBe(true);
    expect(titulos(2).some((t) => t.includes('Ajustar'))).toBe(false);
    expect(titulos(3).some((t) => t.includes('Ajustar'))).toBe(false);
    expect(titulos(4).some((t) => t.includes('Ajustar'))).toBe(false);
  });

  test('a janela lista os destinos do servidor (o indisponível vem desabilitado com o motivo) e manda o ajuste', async () => {
    reservasDoBanco = [DO_SETOR];
    comDestinos();
    api.post.mockResolvedValue({ data: { success: true, fila: [{ requisicao_id: 5, reserva_id: 9, quantidade: 2 }], reserva_nova: null } });
    await renderizar();
    await clicarAcao(0, 'Ajustar');
    const select = campoPorLabel('Passar para');
    const opcoes = [...select.querySelectorAll('option')].map((o) => [o.textContent, o.disabled]);
    expect(opcoes).toEqual([
      ['—', false], ['OS OS-31', false],
      ['Departamento Solda — O departamento Solda está desativado — não recebe mais reserva.', true], ['Estoque (livre)', false],
    ]);
    expect(select.value).toBe('os:31');
    expect(campoPorLabel('Quantidade').value).toBe('4');
    preencher(campoPorLabel('Quantidade'), '2,5');
    preencher(campoPorLabel('Motivo'), 'a OS precisa antes');
    await clicarBotaoModal('Ajustar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/reservas/77/ajustar-destino',
      { quantidade: 2.5, para: { tipo: 'os', os_id: 31 }, motivo: 'a OS precisa antes' });
    expect(toast.success).toHaveBeenCalledWith('Separação ajustada! 1 requisição recebeu o material.');
    expect(container.querySelector('.almox-modal')).toBeNull();
  });

  test('para o estoque e a recusa do servidor aparece literal (a janela fica aberta)', async () => {
    reservasDoBanco = [DO_SETOR];
    comDestinos();
    const literal = 'A quantidade (5) é maior que a reservada nesta reserva (4).';
    api.post.mockRejectedValue({ response: { status: 400, data: { error: literal } } });
    await renderizar();
    await clicarAcao(0, 'Ajustar');
    preencher(campoPorLabel('Passar para'), 'estoque');
    preencher(campoPorLabel('Quantidade'), '5');
    preencher(campoPorLabel('Motivo'), 'sobrou');
    await clicarBotaoModal('Ajustar');
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/reservas/77/ajustar-destino',
      { quantidade: 5, para: { tipo: 'estoque' }, motivo: 'sobrou' });
    expect(toast.error).toHaveBeenCalledWith(literal);
    expect(container.querySelector('.almox-modal')).not.toBeNull();
  });

  test('sem o perfil (ajustar_separacao) a tela barra antes de abrir a janela', async () => {
    reservasDoBanco = [DO_SETOR];
    mockPermissoes = permissoes(['ajustar_separacao']);
    await renderizar();
    await clicarAcao(0, 'Ajustar');
    expect(mockPermissoes.bloquearSeNaoPode).toHaveBeenCalledWith('ajustar_separacao', expect.anything());
    expect(api.get).not.toHaveBeenCalledWith('/almoxarifado/reservas/77/destinos-do-ajuste');
    expect(container.querySelector('.almox-modal')).toBeNull();
  });
});
