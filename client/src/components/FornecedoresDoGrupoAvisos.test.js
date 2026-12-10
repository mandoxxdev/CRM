/**
 * Etapa 307 (RN-307.01 a 05, B107, B108) — os avisos de CNPJ (Etapa 305) e de e-mail (Etapa 306) no modal "Editar fornecedor" da tela do
 * grupo homologado. Só aviso: o PUT não muda.
 *
 * A tela é montada pela URL real (`AppRoutes` + `MemoryRouter`, molde `compras/CompararCotacoes.test.js`); o servidor é mockado na
 * fronteira HTTP (`services/api`). Os cenários do grupo desativado (Etapa 103) continuam em `FornecedoresDoGrupo.test.js`.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=FornecedoresDoGrupoAvisos </dev/null
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import api from '../services/api';
import { toast } from 'react-toastify';

jest.mock('../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn(), defaults: { baseURL: '/api' } },
}));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() }),
  ToastContainer: () => null,
}));
jest.mock('../routes/lazyModules', () => {
  const ReactMock = require('react');
  const { Outlet } = require('react-router-dom');
  const reais = {
    FornecedoresDoGrupo: require('./FornecedoresDoGrupo').default,
    Layout: () => ReactMock.createElement(Outlet),
  };
  const vazios = {};
  return new Proxy({}, {
    get(_alvo, prop) {
      if (prop === '__esModule') return true;
      if (reais[prop]) return reais[prop];
      if (!vazios[prop]) {
        const Stub = () => ReactMock.createElement('div', { 'data-stub': String(prop) });
        Stub.displayName = `Stub(${String(prop)})`;
        vazios[prop] = Stub;
      }
      return vazios[prop];
    },
  });
});
jest.mock('./ProtectedModuleRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('./ProtectedModuleConfigRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('./ProtectedAlmoxConfigRoute', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('./almoxarifado/RequisicoesMaterialContext', () => ({
  RequisicoesMaterialProvider: ({ children }) => children,
  useRequisicoesMaterial: () => ({}),
}));
jest.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => ({ user: { id: 64, nome: 'Comprador Teste' }, loading: false }),
}));

const ROTA = '/compras/fornecedores-homologados/grupo/7';
const CNPJ_VALIDO = '11.222.333/0001-81';
const CNPJ_VALIDO_2 = '11.444.777/0001-61';
const CNPJ_ERRADO = '11.222.333/0001-82';
const LITERAL_CNPJ_INVALIDO = 'CNPJ inválido. Verifique os dígitos.';
const literalDuplicado = (nomes) => `CNPJ já cadastrado em outro fornecedor: ${nomes}. Confira antes de salvar.`;
const literalEmail = (pedacos) => `E-mail fora do formato: ${pedacos}. Confira antes de salvar.`;

const forn = (id, extra) => ({
  id, razao_social: `FORN ${id} LTDA`, nome_fantasia: '', cnpj: '', contato: '', email: '', telefone: '', endereco: '',
  status: 'ativo', grupo_id: 7, foto: null, ...extra,
});

let container;
let root;
const flush = () => new Promise((r) => setTimeout(r, 0));

/** `doGrupo` = fornecedores do grupo 7; `outros` = os demais da lista geral (outros grupos, sem grupo, inativos). */
function servidor(doGrupo, outros = []) {
  api.get.mockImplementation((url) => {
    if (url === '/compras/grupos/7') return Promise.resolve({ data: { id: 7, nome: 'Insumos', ativo: 1 } });
    if (url === '/compras/grupos/7/fornecedores') return Promise.resolve({ data: doGrupo });
    if (url === '/compras/fornecedores') return Promise.resolve({ data: [...doGrupo, ...outros] });
    return Promise.reject(new Error(`GET inesperado: ${url}`));
  });
}

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.put.mockResolvedValue({ data: { message: 'Fornecedor atualizado' } });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderizar() {
  await act(async () => { root.render(<MemoryRouter initialEntries={[ROTA]}><AppRoutes /></MemoryRouter>); });
  await act(async () => { await flush(); await flush(); });
}
async function clicar(el) {
  if (!el) throw new Error('elemento nao existe');
  await act(async () => { el.click(); await flush(); });
}
/** O lápis do cartão do fornecedor `id` (os cartões saem na ordem da lista do grupo). */
async function abrirEdicao(indice = 0) {
  const lapis = container.querySelectorAll('button[title="Editar fornecedor"]')[indice];
  await clicar(lapis);
  if (!modal()) throw new Error('o modal Editar fornecedor nao abriu');
}
const modal = () => [...container.querySelectorAll('h2')].find((h) => h.textContent === 'Editar fornecedor');
const campo = (nome) => container.querySelector(`[data-testid="grupo-editar-${nome}"]`);
const aviso = (nome) => container.querySelector(`[data-testid="aviso-${nome}"]`);
const botaoComTexto = (re) => [...container.querySelectorAll('button')].find((b) => re.test(b.textContent));

async function digitar(nome, valor) {
  const el = campo(nome);
  if (!el) throw new Error(`campo grupo-editar-${nome} nao existe`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, valor);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await flush();
  });
}
async function sairDoCampo(nome) {
  await act(async () => { campo(nome).dispatchEvent(new FocusEvent('focusout', { bubbles: true })); await flush(); });
}
function confereAviso(el, literal) {
  expect(el).not.toBeNull();
  expect(el.textContent).toBe(literal);
  expect(el.getAttribute('role')).toBe('status');
  expect(el.className).toBe('fornecedor-aviso-campo');
}

describe('FornecedoresDoGrupo — RN-307.01 CNPJ com dígito errado no modal Editar fornecedor', () => {
  test('(307a) cadastro gravado com 14 dígitos errados: o aviso aparece ao abrir, sem passar pelo campo', async () => {
    servidor([forn(11, { cnpj: CNPJ_ERRADO })]);
    await renderizar();
    expect(aviso('cnpj-invalido')).toBeNull(); // modal fechado
    await abrirEdicao();
    expect(campo('cnpj').value).toBe(CNPJ_ERRADO);
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    // Corrigir para um válido tira o aviso na hora.
    await digitar('cnpj', CNPJ_VALIDO);
    expect(aviso('cnpj-invalido')).toBeNull();
    expect(campo('cnpj').value).toBe(CNPJ_VALIDO);
  });

  test('(307b) incompleto: só depois de sair do campo; digitar de novo esconde até sair', async () => {
    servidor([forn(11, { cnpj: '' })]);
    await renderizar();
    await abrirEdicao();
    await digitar('cnpj', '11.222.333');
    expect(campo('cnpj').value).toBe('11.222.333');
    expect(aviso('cnpj-invalido')).toBeNull();
    await sairDoCampo('cnpj');
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    await digitar('cnpj', '11.222.333/0');
    expect(aviso('cnpj-invalido')).toBeNull();
    await sairDoCampo('cnpj');
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
  });

  test('(307c) texto livre gravado ou vazio: nada, nem depois de sair; digitado, a letra cai (309) e 14 dígitos errados avisam', async () => {
    servidor([forn(11, { cnpj: 'ISENTO' })]);
    await renderizar();
    await abrirEdicao();
    expect(campo('cnpj').value).toBe('ISENTO');
    await sairDoCampo('cnpj');
    expect(aviso('cnpj-invalido')).toBeNull();
    await digitar('cnpj', '');
    await sairDoCampo('cnpj');
    expect(aviso('cnpj-invalido')).toBeNull();
    // Etapa 309 (RN-309.06, B113): este trecho dizia que "DE 123" (letra MAIS digitos incompletos, Fase 5 (1) da 307) nao era
    // conferido nem depois de sair. Com a mascara a letra nao entra digitando: sobram os digitos 123, mascarados ("12.3"; o plano
    // dizia "123" e estava errado: a mascara progressiva poe o ponto depois do 2o digito) e, ao sair, avisa. O texto livre
    // com letra so existe agora no que ja estava gravado (ISENTO acima, e o (307j)), que continua sem aviso.
    await digitar('cnpj', 'DE 123');
    expect(campo('cnpj').value).toBe('12.3');
    expect(aviso('cnpj-invalido')).toBeNull(); // digitando: ainda nao
    await sairDoCampo('cnpj');
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    // Metade positiva no mesmo cenário: a régua funciona nesta tela.
    await digitar('cnpj', '11222333000182');
    expect(campo('cnpj').value).toBe('11.222.333/0001-82');
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
  });
});

describe('FornecedoresDoGrupo — RN-307.02 CNPJ já cadastrado em outro fornecedor (B107)', () => {
  test('(307d) ao abrir: cita os OUTROS com os mesmos dígitos (qualquer máscara, outro grupo, inativo), não o próprio', async () => {
    servidor(
      [forn(11, { cnpj: CNPJ_VALIDO }), forn(12, { razao_social: '', nome_fantasia: 'FANTASIA DOZE', cnpj: '11222333000181' })],
      [forn(20, { razao_social: 'VELHO SA', status: 'inativo', grupo_id: 3, cnpj: '11 222 333 0001 81' }),
        forn(21, { razao_social: '', cnpj: '11.222.333/0001-81', grupo_id: null }),
        forn(22, { razao_social: 'OUTRO CNPJ', cnpj: CNPJ_VALIDO_2 })],
    );
    await renderizar();
    await abrirEdicao(0);
    expect(campo('cnpj').value).toBe(CNPJ_VALIDO);
    confereAviso(aviso('cnpj-duplicado'), literalDuplicado('FANTASIA DOZE, VELHO SA (inativo), Fornecedor #21'));
    expect(aviso('cnpj-invalido')).toBeNull();
    // Trocar por um CNPJ válido de um só outro: o aviso acompanha.
    await digitar('cnpj', '11444777000161');
    confereAviso(aviso('cnpj-duplicado'), literalDuplicado('OUTRO CNPJ'));
    // Trocar por um que ninguém tem: some.
    await digitar('cnpj', '11.222.333/0001');
    expect(aviso('cnpj-duplicado')).toBeNull();
  });

  test('(307j) com letra no CNPJ não procura repetido; lista que falhou na carga = sem aviso (como a ficha)', async () => {
    servidor([forn(11, { cnpj: `CNPJ ${CNPJ_VALIDO}` }), forn(12, { cnpj: CNPJ_VALIDO })]);
    await renderizar();
    await abrirEdicao(0);
    expect(campo('cnpj').value).toBe(`CNPJ ${CNPJ_VALIDO}`);
    expect(aviso('cnpj-duplicado')).toBeNull();
    expect(aviso('cnpj-invalido')).toBeNull();
    // Metade positiva: sem a letra, o mesmo cadastro avisa.
    await digitar('cnpj', CNPJ_VALIDO);
    confereAviso(aviso('cnpj-duplicado'), literalDuplicado('FORN 12 LTDA'));
  });

  test('(307k) a lista geral falhou na carga: sem aviso de repetido, o de inválido continua', async () => {
    servidor([forn(11, { cnpj: CNPJ_VALIDO }), forn(12, { cnpj: CNPJ_VALIDO })]);
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/fornecedores' ? Promise.reject(new Error('rede')) : base(url, cfg)));
    await renderizar();
    await abrirEdicao(0);
    expect(campo('cnpj').value).toBe(CNPJ_VALIDO);
    expect(aviso('cnpj-duplicado')).toBeNull();
    await digitar('cnpj', CNPJ_ERRADO);
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
  });

  test('(307e) CNPJ com dígito errado não procura repetido (só o aviso de inválido)', async () => {
    servidor([forn(11, { cnpj: CNPJ_ERRADO }), forn(12, { cnpj: CNPJ_ERRADO })]);
    await renderizar();
    await abrirEdicao(0);
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    expect(aviso('cnpj-duplicado')).toBeNull();
  });
});

describe('FornecedoresDoGrupo — RN-307.03 e-mail fora do formato', () => {
  test('(307f) ao abrir cita só o pedaço errado; digitar esconde; sair mostra; corrigir tira', async () => {
    servidor([forn(11, { email: 'a@x.com; errado' })]);
    await renderizar();
    await abrirEdicao();
    expect(campo('email').value).toBe('a@x.com; errado');
    confereAviso(aviso('email-invalido'), literalEmail('errado'));
    await digitar('email', 'compras@acme');
    expect(aviso('email-invalido')).toBeNull();
    await sairDoCampo('email');
    confereAviso(aviso('email-invalido'), literalEmail('compras@acme'));
    await digitar('email', 'compras@acme.com.br, vendas@acme.com');
    await sairDoCampo('email');
    expect(aviso('email-invalido')).toBeNull();
    expect(campo('email').value).toBe('compras@acme.com.br, vendas@acme.com');
  });
});

describe('FornecedoresDoGrupo — RN-307.04 nada bloqueia (B108)', () => {
  test('(307g) com os avisos, Salvar habilitado e o PUT leva o mesmo corpo de antes; o formulário é noValidate', async () => {
    servidor([forn(11, { cnpj: '', email: '', contato: 'JOAO', telefone: '(11) 98765-4321', endereco: 'RUA A' }),
      forn(12, { cnpj: CNPJ_VALIDO })]);
    await renderizar();
    await abrirEdicao(0);
    await digitar('cnpj', ` ${CNPJ_VALIDO} `);
    await digitar('email', ' compras@ ');
    await sairDoCampo('email');
    confereAviso(aviso('cnpj-duplicado'), literalDuplicado('FORN 12 LTDA'));
    confereAviso(aviso('email-invalido'), literalEmail('compras@'));
    const form = campo('email').closest('form');
    expect(form.noValidate).toBe(true);
    const salvar = botaoComTexto(/^Salvar$/);
    expect(salvar.disabled).toBe(false);
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await flush(); await flush(); });
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put).toHaveBeenCalledWith('/compras/fornecedores/11', {
      razao_social: 'FORN 11 LTDA', nome_fantasia: '', cnpj: CNPJ_VALIDO, contato: 'JOAO', email: 'compras@',
      telefone: '(11) 98765-4321', endereco: 'RUA A', grupo_id: '7',
    });
    expect(toast.success).toHaveBeenCalledWith('Fornecedor atualizado');
    expect(modal()).toBeUndefined();
  });
});

describe('FornecedoresDoGrupo — RN-307.05 cada abertura começa limpa', () => {
  test('(307h) "digitando o e-mail" e "saiu do CNPJ" não passam de um cadastro para o outro', async () => {
    servidor([forn(11, { email: '' }), forn(12, { email: 'sem-arroba', cnpj: '11.222' })]);
    await renderizar();
    await abrirEdicao(0);
    await digitar('email', 'x'); // digitando: aviso escondido
    expect(aviso('email-invalido')).toBeNull();
    await digitar('cnpj', '11.2');
    await sairDoCampo('cnpj'); // saiu do CNPJ incompleto
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    await clicar(botaoComTexto(/^Cancelar$/));
    expect(modal()).toBeUndefined();
    await abrirEdicao(1);
    expect(campo('email').value).toBe('sem-arroba');
    confereAviso(aviso('email-invalido'), literalEmail('sem-arroba'));
    expect(campo('cnpj').value).toBe('11.222');
    expect(aviso('cnpj-invalido')).toBeNull(); // incompleto e ainda não saiu do campo NESTA abertura
  });

  test('(307l) Fase 5 (2): abrir outro fornecedor não põe na tela, nem por um instante, os avisos do anterior', async () => {
    servidor([forn(11, { email: '' }), forn(12, { email: '', cnpj: '' })]);
    await renderizar();
    await abrirEdicao(0);
    await digitar('email', 'x');
    await sairDoCampo('email');
    await digitar('cnpj', '11.2');
    await sairDoCampo('cnpj');
    // Metade positiva: os dois avisos estão na tela antes de fechar.
    confereAviso(aviso('cnpj-invalido'), LITERAL_CNPJ_INVALIDO);
    confereAviso(aviso('email-invalido'), literalEmail('x'));
    await clicar(botaoComTexto(/^Cancelar$/));
    // Espiona as insercoes no DOM NO MOMENTO em que acontecem (um MutationObserver so veria o estado final).
    const inseridos = [];
    const anotar = (no) => {
      if (!no || no.nodeType !== 1) return;
      [no, ...no.querySelectorAll('[data-testid^="aviso-"]')].forEach((el) => {
        const id = el.getAttribute('data-testid');
        if (id && id.startsWith('aviso-')) inseridos.push(id);
      });
    };
    const appendOriginal = Node.prototype.appendChild;
    const insertOriginal = Node.prototype.insertBefore;
    Node.prototype.appendChild = function espiaAppend(no) { anotar(no); return appendOriginal.call(this, no); };
    Node.prototype.insertBefore = function espiaInsert(no, ref) { anotar(no); return insertOriginal.call(this, no, ref); };
    try {
      await abrirEdicao(1);
      await act(async () => { await flush(); });
    } finally {
      Node.prototype.appendChild = appendOriginal;
      Node.prototype.insertBefore = insertOriginal;
    }
    expect(inseridos).toEqual([]);
    expect(campo('email').value).toBe('');
    expect(campo('cnpj').value).toBe('');
  });

  test('(307i) o mesmo fornecedor reaberto pelo × também começa limpo', async () => {
    servidor([forn(11, { email: 'ruim' })]);
    await renderizar();
    await abrirEdicao(0);
    confereAviso(aviso('email-invalido'), literalEmail('ruim'));
    await digitar('email', 'ruim2');
    expect(aviso('email-invalido')).toBeNull();
    await clicar(container.querySelector('button[aria-label="Fechar"]'));
    expect(modal()).toBeUndefined();
    await abrirEdicao(0);
    expect(campo('email').value).toBe('ruim');
    confereAviso(aviso('email-invalido'), literalEmail('ruim'));
  });
});

// Etapa 309 (RN-309.04 a 06, B113) — a máscara de CNPJ da ficha do fornecedor também na janela do grupo homologado.
describe('FornecedoresDoGrupo — RN-309.04 máscara ao digitar', () => {
  test('(309a) digitar 11222333000181 mostra 11.222.333/0001-81; o campo é numérico no celular', async () => {
    servidor([forn(11, { cnpj: '' })]);
    await renderizar();
    await abrirEdicao();
    expect(campo('cnpj').getAttribute('inputmode')).toBe('numeric');
    await digitar('cnpj', '11222');
    expect(campo('cnpj').value).toBe('11.222');
    await digitar('cnpj', '11222333000181');
    expect(campo('cnpj').value).toBe('11.222.333/0001-81');
    expect(aviso('cnpj-invalido')).toBeNull();
  });

  test('(309b) colar 15 dígitos fica com os 14 primeiros, mascarados', async () => {
    servidor([forn(11, { cnpj: '' })]);
    await renderizar();
    await abrirEdicao();
    await digitar('cnpj', '112223330001819');
    expect(campo('cnpj').value).toBe('11.222.333/0001-81');
  });
});

describe('FornecedoresDoGrupo — RN-309.05 ao abrir a janela', () => {
  test('(309c) gravado com 14 dígitos puros abre mascarado', async () => {
    servidor([forn(11, { cnpj: '11222333000181' })]);
    await renderizar();
    await abrirEdicao();
    expect(campo('cnpj').value).toBe('11.222.333/0001-81');
  });

  test('(309d) texto livre gravado (ISENTO, 11 222 333 0001 81) abre como está', async () => {
    servidor([forn(11, { cnpj: 'ISENTO' }), forn(12, { cnpj: '11 222 333 0001 81' })]);
    await renderizar();
    await abrirEdicao(0);
    expect(campo('cnpj').value).toBe('ISENTO');
    await clicar(botaoComTexto(/^Cancelar$/));
    await abrirEdicao(1);
    expect(campo('cnpj').value).toBe('11 222 333 0001 81');
  });

  test('(309e) a primeira tecla no ISENTO apaga as letras (B113: igual à ficha)', async () => {
    servidor([forn(11, { cnpj: 'ISENTO' })]);
    await renderizar();
    await abrirEdicao();
    await digitar('cnpj', 'ISENTO1');
    expect(campo('cnpj').value).toBe('1');
  });
});

describe('FornecedoresDoGrupo — RN-309.06 o Salvar leva o texto mascarado', () => {
  test('(309f) digitado só com números, o PUT leva 11.222.333/0001-81', async () => {
    servidor([forn(11, { cnpj: '' })]);
    await renderizar();
    await abrirEdicao();
    await digitar('cnpj', '11222333000181');
    const form = campo('cnpj').closest('form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await flush(); await flush(); });
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put).toHaveBeenCalledWith('/compras/fornecedores/11', {
      razao_social: 'FORN 11 LTDA', nome_fantasia: '', cnpj: '11.222.333/0001-81', contato: '', email: '',
      telefone: '', endereco: '', grupo_id: '7',
    });
  });

  test('(309g) aberto com 14 dígitos puros e salvo sem mexer, o PUT leva o CNPJ mascarado', async () => {
    servidor([forn(11, { cnpj: '11222333000181' })]);
    await renderizar();
    await abrirEdicao();
    const form = campo('cnpj').closest('form');
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await flush(); await flush(); });
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1].cnpj).toBe('11.222.333/0001-81');
  });
});
