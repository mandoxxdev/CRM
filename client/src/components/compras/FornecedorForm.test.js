/**
 * Etapa 34 — tela própria do fornecedor (/compras/fornecedores/novo e /editar/:id) contra o
 * contrato congelado da seção 4 do design
 * (docs/superpowers/specs/2026-10-06-crm-lote-compras-outubro-design.md).
 *
 * O servidor é mockado na fronteira HTTP (`services/api`) — as rotas têm teste próprio em
 * comprasFornecedor.api.test.js e cep.api.test.js. O alvo aqui é o que só a tela pode errar:
 * o corpo EXATO do POST/PUT (13 chaves, + status na edição), a razão vazia barrando o POST,
 * o CNPJ e o CEP preenchendo os campos (e, na edição, NÃO sobrescrevendo o que já estava),
 * a máscara dos telefones e o erro do servidor indo para um `role="alert"`.
 *
 * `react-toastify` é a única lib de toast de `main` (package.json) — mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test --watchAll=false --testPathPattern=FornecedorForm
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import FornecedorForm from './FornecedorForm';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { uploadFotoFornecedor } from './fotoFornecedor';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
// Etapa 263: o envio da foto e o da tela do grupo (fetch + base64) — mockado na fronteira, o resto do modulo e o real.
jest.mock('./fotoFornecedor', () => ({
  ...jest.requireActual('./fotoFornecedor'),
  uploadFotoFornecedor: jest.fn(),
}));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() }),
}));

const GRUPOS = [{ id: 1, nome: 'Insumos' }, { id: 2, nome: 'Peças' }];

// Resposta do proxy /api/cnpj: `{success, source, data}` — a tela lê `resp.data.data`.
const CNPJ_VALIDO = '11222333000181';
const RESPOSTA_CNPJ = {
  success: true, source: 'brasilapi',
  data: {
    razao_social: 'ACME INDUSTRIA LTDA', nome_fantasia: 'ACME',
    logradouro: 'RUA DAS FLORES', numero: '100', complemento: '', bairro: 'CENTRO',
    municipio: 'CAMPINAS', cidade: 'CAMPINAS', uf: 'SP', estado: 'SP',
    cep: '13010000', telefone: '1932223333', email: 'acme@acme.com.br',
  },
};

const RESPOSTA_CEP = { cep: '01310-100', logradouro: 'Avenida Paulista', bairro: 'Bela Vista', cidade: 'São Paulo', estado: 'SP' };

// Linha do GET /compras/fornecedores/:id (contrato): telefone SEM máscara, como o banco antigo tem.
const FORNECEDOR_7 = {
  id: 7, razao_social: 'TECNOPAR FIXADORES LTDA', nome_fantasia: 'TECNOPAR', cnpj: '54.984.382/0001-64',
  inscricao_estadual: '799850123110', contato: 'Carlos', email: 'contato@tecnopar.com.br',
  telefone: '1141772311', telefone_vendedor: null, celular: null,
  endereco: 'AV. WINSTON CHURCHILL, 596', cidade: 'SAO BERNARDO DO CAMPO', estado: 'SP', cep: '09614-000',
  status: 'ativo', grupo_id: 2, foto: null, created_at: '2026-01-01 10:00:00', updated_at: '2026-01-01 10:00:00',
};

let container;
let root;

const respostaPadrao = (url) => {
  if (url === '/compras/grupos') return Promise.resolve({ data: GRUPOS });
  if (url === '/compras/fornecedores/7') return Promise.resolve({ data: { ...FORNECEDOR_7 } });
  if (url === `/cnpj/${CNPJ_VALIDO}`) return Promise.resolve({ data: RESPOSTA_CNPJ });
  if (url === '/cep/01310100') return Promise.resolve({ data: RESPOSTA_CEP });
  return Promise.reject(new Error(`GET inesperado: ${url}`));
};

beforeEach(() => {
  jest.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  api.get.mockImplementation(respostaPadrao);
  api.post.mockResolvedValue({ data: { id: 99, razao_social: 'X', nome_fantasia: null, grupo_id: null } });
  api.put.mockResolvedValue({ data: { message: 'Fornecedor atualizado' } });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const flush = () => new Promise((r) => setTimeout(r, 0));

async function renderEm(caminho) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[caminho]}>
        <Routes>
          <Route path="/compras/fornecedores" element={<div data-testid="lista">LISTA</div>} />
          <Route path="/compras/fornecedores/novo" element={<FornecedorForm />} />
          <Route path="/compras/fornecedores/editar/:id" element={<FornecedorForm />} />
        </Routes>
      </MemoryRouter>
    );
    await flush();
  });
}

const campo = (nome) => container.querySelector(`[data-testid="fornecedor-${nome}"]`);

const setNative = (el, valor) => {
  const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype
    : el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
};

async function digitar(nome, valor) {
  const el = campo(nome);
  if (!el) throw new Error(`campo fornecedor-${nome} nao existe`);
  await act(async () => {
    setNative(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    await flush();
  });
}

async function sairDoCampo(nome) {
  const el = campo(nome);
  await act(async () => {
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await flush();
  });
}

async function clicar(seletor) {
  const el = container.querySelector(seletor);
  if (!el) throw new Error(`botao ${seletor} nao existe`);
  await act(async () => {
    el.click();
    await flush();
  });
}

async function submeter() {
  const form = container.querySelector('form.fornecedor-form');
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flush();
  });
}

const alerta = () => container.querySelector('[role="alert"]');

const CAMPOS = ['razao', 'fantasia', 'cnpj', 'cpf', 'ie', 'contato', 'email', 'telefone', 'telefone-vendedor',
  'endereco', 'cidade', 'estado', 'cep', 'grupo'];

describe('FornecedorForm — (a) estrutura', () => {
  test('/novo renderiza as tres secoes, os 13 campos, o grupo com as opcoes do servidor e SEM status', async () => {
    await renderEm('/compras/fornecedores/novo');
    expect(container.querySelector('h1').textContent).toMatch(/Novo fornecedor/i);
    const titulos = [...container.querySelectorAll('form.fornecedor-form .form-section > h2')].map((h) => h.textContent.trim());
    // Etapa 263 (RN-263.01): a quarta seção, Foto.
    expect(titulos).toEqual(['Identificação', 'Contato', 'Endereço', 'Foto']);
    CAMPOS.forEach((c) => expect(campo(c)).not.toBeNull());
    expect(campo('status')).toBeNull();
    const opcoesGrupo = [...campo('grupo').querySelectorAll('option')].map((o) => o.textContent);
    expect(opcoesGrupo).toEqual(['Sem grupo', 'Insumos', 'Peças']);
    expect(api.get).toHaveBeenCalledWith('/compras/grupos');
    // rotulos da RN-34.02
    const labels = [...container.querySelectorAll('label')].map((l) => l.textContent);
    expect(labels.some((t) => /Nome do vendedor/.test(t))).toBe(true);
    expect(labels.some((t) => /Telefone da empresa/.test(t))).toBe(true);
    expect(labels.some((t) => /Telefone do vendedor/.test(t))).toBe(true);
    // 27 UFs no select de estado (+ opcao vazia)
    expect(campo('estado').querySelectorAll('option').length).toBe(28);
  });
});

describe('FornecedorForm — (b) razao obrigatoria', () => {
  test('submit sem razao mostra role="alert" com a literal e NAO faz POST', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('fantasia', 'Sem razao');
    await submeter();
    expect(alerta()).not.toBeNull();
    expect(alerta().textContent).toMatch(/Razão social é obrigatória/);
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('FornecedorForm — (c) POST exato', () => {
  test('POST com as 13 chaves (grupo_id "" = Sem grupo), toast "Fornecedor salvo" e navega para a lista', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'ACME INDUSTRIA LTDA');
    await digitar('fantasia', 'ACME');
    await digitar('cnpj', '11222333000181');
    await digitar('ie', '123456');
    await digitar('contato', 'Joana');
    await digitar('email', 'joana@acme.com');
    await digitar('telefone', '1932223333');
    await digitar('telefone-vendedor', '19999998888');
    await digitar('endereco', 'Rua A, 1');
    await digitar('cidade', 'Campinas');
    await digitar('estado', 'SP');
    await digitar('cep', '13010000');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith('/compras/fornecedores', {
      razao_social: 'ACME INDUSTRIA LTDA',
      nome_fantasia: 'ACME',
      cnpj: '11.222.333/0001-81',
      cpf: '',
      inscricao_estadual: '123456',
      // Etapa 192 (RN-192.05): os textos livres vao em maiusculas; email e telefones nao.
      contato: 'JOANA',
      email: 'joana@acme.com',
      telefone: '(19) 3222-3333',
      telefone_vendedor: '(19) 99999-8888',
      endereco: 'RUA A, 1',
      cidade: 'CAMPINAS',
      estado: 'SP',
      cep: '13010-000',
      grupo_id: '',
    });
    expect(toast.success).toHaveBeenCalledWith('Fornecedor salvo');
    expect(container.querySelector('[data-testid="lista"]')).not.toBeNull();
  });

  test('grupo escolhido vai como grupo_id da opcao', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'X');
    await digitar('grupo', '2');
    await submeter();
    expect(api.post.mock.calls[0][1].grupo_id).toBe('2');
  });
});

describe('FornecedorForm — (d) edicao', () => {
  test('GET /compras/fornecedores/7 preenche os campos (telefone mascarado), mostra status e PUT manda 13 + status', async () => {
    await renderEm('/compras/fornecedores/editar/7');
    expect(api.get).toHaveBeenCalledWith('/compras/fornecedores/7');
    expect(container.querySelector('h1').textContent).toMatch(/Editar fornecedor/i);
    expect(campo('razao').value).toBe('TECNOPAR FIXADORES LTDA');
    expect(campo('cnpj').value).toBe('54.984.382/0001-64');
    expect(campo('telefone').value).toBe('(11) 4177-2311');
    expect(campo('telefone-vendedor').value).toBe('');
    expect(campo('cidade').value).toBe('SAO BERNARDO DO CAMPO');
    expect(campo('estado').value).toBe('SP');
    expect(campo('grupo').value).toBe('2');
    expect(campo('status')).not.toBeNull();
    expect(campo('status').value).toBe('ativo');

    await digitar('telefone-vendedor', '11987654321');
    await digitar('status', 'inativo');
    await submeter();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put).toHaveBeenCalledWith('/compras/fornecedores/7', {
      razao_social: 'TECNOPAR FIXADORES LTDA',
      nome_fantasia: 'TECNOPAR',
      cnpj: '54.984.382/0001-64',
      cpf: '',
      inscricao_estadual: '799850123110',
      contato: 'CARLOS',
      email: 'contato@tecnopar.com.br',
      telefone: '(11) 4177-2311',
      telefone_vendedor: '(11) 98765-4321',
      endereco: 'AV. WINSTON CHURCHILL, 596',
      cidade: 'SAO BERNARDO DO CAMPO',
      estado: 'SP',
      cep: '09614-000',
      grupo_id: '2',
      status: 'inativo',
    });
    expect(toast.success).toHaveBeenCalledWith('Fornecedor salvo');
    expect(container.querySelector('[data-testid="lista"]')).not.toBeNull();
  });
});

describe('FornecedorForm — (k) Etapa 100, RN-100.04: grupo desativado', () => {
  const comGrupo = (grupoId, gruposResp) => (url) => {
    if (url === '/compras/grupos') return gruposResp();
    if (url === '/compras/fornecedores/7') return Promise.resolve({ data: { ...FORNECEDOR_7, grupo_id: grupoId } });
    return respostaPadrao(url);
  };
  const opcoesGrupo = () => Array.from(campo('grupo').options).map((o) => o.textContent);

  test('grupo_id fora da lista de ativos aparece como "Grupo desativado (#9)" selecionado e o salvar o preserva', async () => {
    api.get.mockImplementation(comGrupo(9, () => Promise.resolve({ data: GRUPOS })));
    await renderEm('/compras/fornecedores/editar/7');
    expect(campo('grupo').value).toBe('9');
    expect(campo('grupo').selectedOptions[0].textContent).toBe('Grupo desativado (#9)');
    await submeter();
    expect(api.put).toHaveBeenCalledWith('/compras/fornecedores/7', expect.objectContaining({ grupo_id: '9' }));
  });

  test('"Sem grupo" limpa o grupo desativado; grupo ATIVO nao ganha a opcao (metade positiva)', async () => {
    api.get.mockImplementation(comGrupo(9, () => Promise.resolve({ data: GRUPOS })));
    await renderEm('/compras/fornecedores/editar/7');
    await digitar('grupo', '');
    await submeter();
    expect(api.put).toHaveBeenCalledWith('/compras/fornecedores/7', expect.objectContaining({ grupo_id: '' }));

    act(() => root.unmount());
    root = createRoot(container);
    api.get.mockImplementation(comGrupo(2, () => Promise.resolve({ data: GRUPOS })));
    await renderEm('/compras/fornecedores/editar/7');
    expect(campo('grupo').value).toBe('2');
    expect(opcoesGrupo()).toEqual(['Sem grupo', 'Insumos', 'Peças']);
  });

  test('lista de grupos que FALHOU nao marca grupo nenhum como desativado', async () => {
    api.get.mockImplementation(comGrupo(2, () => Promise.reject(new Error('rede'))));
    await renderEm('/compras/fornecedores/editar/7');
    expect(opcoesGrupo().some((t) => /desativado/.test(t))).toBe(false);
    expect(campo('razao').value).toBe('TECNOPAR FIXADORES LTDA');
  });
});

describe('FornecedorForm — (e)(f) CNPJ', () => {
  test('/novo: sair do campo com 14 digitos validos consulta /cnpj e preenche razao, fantasia, endereco, cidade, estado, CEP, telefone, email', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11.222.333/0001-81');
    await sairDoCampo('cnpj');
    expect(api.get).toHaveBeenCalledWith(`/cnpj/${CNPJ_VALIDO}`);
    expect(campo('razao').value).toBe('ACME INDUSTRIA LTDA');
    expect(campo('fantasia').value).toBe('ACME');
    expect(campo('endereco').value).toBe('RUA DAS FLORES, 100, CENTRO');
    expect(campo('cidade').value).toBe('CAMPINAS');
    expect(campo('estado').value).toBe('SP');
    expect(campo('cep').value).toBe('13010-000');
    expect(campo('telefone').value).toBe('(19) 3222-3333');
    expect(campo('email').value).toBe('acme@acme.com.br');
  });

  test('/novo: sair do campo com CNPJ de digito errado NAO consulta', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11.222.333/0001-82');
    await sairDoCampo('cnpj');
    expect(api.get).not.toHaveBeenCalledWith(expect.stringMatching(/^\/cnpj\//));
  });

  test('edicao: a lupa consulta e preenche SO os vazios — a cidade ja digitada nao muda', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores/7') {
        return Promise.resolve({ data: { ...FORNECEDOR_7, cnpj: '', endereco: '', cep: '', telefone: '', email: '' } });
      }
      return respostaPadrao(url);
    });
    await renderEm('/compras/fornecedores/editar/7');
    await digitar('cnpj', '11222333000181');
    // na edicao, sair do campo NAO consulta sozinho (RN-34.03)
    await sairDoCampo('cnpj');
    expect(api.get).not.toHaveBeenCalledWith(`/cnpj/${CNPJ_VALIDO}`);
    await clicar('button.btn-buscar-cnpj');
    expect(api.get).toHaveBeenCalledWith(`/cnpj/${CNPJ_VALIDO}`);
    expect(campo('cidade').value).toBe('SAO BERNARDO DO CAMPO');
    expect(campo('razao').value).toBe('TECNOPAR FIXADORES LTDA');
    expect(campo('endereco').value).toBe('RUA DAS FLORES, 100, CENTRO');
    expect(campo('cep').value).toBe('13010-000');
    expect(campo('telefone').value).toBe('(19) 3222-3333');
    expect(campo('email').value).toBe('acme@acme.com.br');
  });

  test('(f) consulta rejeitada -> toast "Não foi possível consultar o CNPJ" e campos intactos', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/cnpj/')) return Promise.reject(new Error('Network Error'));
      return respostaPadrao(url);
    });
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'JA DIGITADA');
    await digitar('cnpj', '11222333000181');
    await sairDoCampo('cnpj');
    expect(toast.error).toHaveBeenCalledWith('Não foi possível consultar o CNPJ');
    expect(campo('razao').value).toBe('JA DIGITADA');
    expect(campo('cidade').value).toBe('');
    expect(campo('cnpj').value).toBe('11.222.333/0001-81');
  });
});

describe('FornecedorForm — (g) CEP', () => {
  test('sair do campo com 01310-100 consulta /cep/01310100 e preenche endereco "Avenida Paulista, Bela Vista", cidade e estado', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cep', '01310-100');
    await sairDoCampo('cep');
    expect(api.get).toHaveBeenCalledWith('/cep/01310100');
    expect(campo('endereco').value).toBe('Avenida Paulista, Bela Vista');
    expect(campo('cidade').value).toBe('São Paulo');
    expect(campo('estado').value).toBe('SP');
  });

  test('CEP com endereco ja digitado: so os vazios mudam', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('endereco', 'Meu endereco, 10');
    await digitar('cep', '01310100');
    await sairDoCampo('cep');
    expect(campo('endereco').value).toBe('Meu endereco, 10');
    expect(campo('cidade').value).toBe('São Paulo');
  });

  test('CEP 404 -> toast "CEP não encontrado"', async () => {
    api.get.mockImplementation((url) => {
      if (url.startsWith('/cep/')) return Promise.reject({ response: { status: 404, data: { error: 'CEP não encontrado' } } });
      return respostaPadrao(url);
    });
    await renderEm('/compras/fornecedores/novo');
    await digitar('cep', '99999-999');
    await sairDoCampo('cep');
    expect(toast.error).toHaveBeenCalledWith('CEP não encontrado');
    expect(campo('endereco').value).toBe('');
  });

  test('CEP com menos de 8 digitos nao consulta', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cep', '0131');
    await sairDoCampo('cep');
    expect(api.get).not.toHaveBeenCalledWith(expect.stringMatching(/^\/cep\//));
  });
});

describe('FornecedorForm — (h) mascaras', () => {
  test('telefone do vendedor: 11987654321 vira (11) 98765-4321; empresa: 1141772311 vira (11) 4177-2311; CNPJ e CEP mascaram', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('telefone-vendedor', '11987654321');
    expect(campo('telefone-vendedor').value).toBe('(11) 98765-4321');
    await digitar('telefone', '1141772311');
    expect(campo('telefone').value).toBe('(11) 4177-2311');
    await digitar('cnpj', '54984382000164');
    expect(campo('cnpj').value).toBe('54.984.382/0001-64');
    await digitar('cep', '09614000');
    expect(campo('cep').value).toBe('09614-000');
  });
});

describe('FornecedorForm — (i) erro do servidor', () => {
  test('400 do servidor no submit vai para role="alert" e nao navega', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { error: 'Grupo inválido' } } });
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'X');
    await submeter();
    expect(alerta()).not.toBeNull();
    expect(alerta().textContent).toMatch(/Grupo inválido/);
    expect(container.querySelector('[data-testid="lista"]')).toBeNull();
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('GET da edicao falha -> role="alert" e nada de PUT', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores/7') return Promise.reject({ response: { status: 404, data: { error: 'Fornecedor não encontrado' } } });
      return respostaPadrao(url);
    });
    await renderEm('/compras/fornecedores/editar/7');
    expect(alerta()).not.toBeNull();
    expect(alerta().textContent).toMatch(/Fornecedor não encontrado/);
  });
});

describe('FornecedorForm — (j) achados da revisao adversarial (F1, F2)', () => {
  test('F1: editar fornecedor com CNPJ legado "ISENTO" e so clicar Salvar mantem "ISENTO" no PUT', async () => {
    api.get.mockImplementation((url) => (
      url === '/compras/fornecedores/8'
        ? Promise.resolve({ data: { ...FORNECEDOR_7, id: 8, cnpj: 'ISENTO' } })
        : respostaPadrao(url)
    ));
    await renderEm('/compras/fornecedores/editar/8');
    expect(campo('cnpj').value).toBe('ISENTO');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1].cnpj).toBe('ISENTO');
  });

  test('F1: CNPJ gravado com 14 digitos sem mascara abre mascarado', async () => {
    api.get.mockImplementation((url) => (
      url === '/compras/fornecedores/9'
        ? Promise.resolve({ data: { ...FORNECEDOR_7, id: 9, cnpj: '54984382000164' } })
        : respostaPadrao(url)
    ));
    await renderEm('/compras/fornecedores/editar/9');
    expect(campo('cnpj').value).toBe('54.984.382/0001-64');
  });

  test('F2: no cadastro novo, sair de novo do MESMO CNPJ nao re-consulta nem sobrepoe o endereco corrigido', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11.222.333/0001-81');
    await sairDoCampo('cnpj');
    const consultas = () => api.get.mock.calls.filter(([u]) => u === `/cnpj/${CNPJ_VALIDO}`).length;
    expect(consultas()).toBe(1);
    await digitar('endereco', 'RUA DAS FLORES, 100 - SALA 2, CENTRO');
    await sairDoCampo('cnpj');
    expect(consultas()).toBe(1);
    expect(campo('endereco').value).toBe('RUA DAS FLORES, 100 - SALA 2, CENTRO');
  });
});

describe('FornecedorForm — (k) Etapa 192: CPF (RN-192.01 a 192.03)', () => {
  test('campo CPF mascara 000.000.000-00 enquanto digita', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cpf', '52998224725');
    expect(campo('cpf').value).toBe('529.982.247-25');
  });

  test('CPF valido sem CNPJ vai no POST mascarado', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'JOAO PF');
    await digitar('cpf', '52998224725');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1].cpf).toBe('529.982.247-25');
    expect(api.post.mock.calls[0][1].cnpj).toBe('');
  });

  test('CPF com digito errado: role="alert" com a literal e NAO faz POST', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'JOAO PF');
    await digitar('cpf', '52998224724');
    await submeter();
    expect(alerta()).not.toBeNull();
    expect(alerta().textContent).toBe('CPF inválido. Verifique os dígitos.');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('CPF e CNPJ juntos: role="alert" com a literal e NAO faz POST', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'OS DOIS');
    await digitar('cnpj', '54984382000164');
    await digitar('cpf', '52998224725');
    await submeter();
    expect(alerta()).not.toBeNull();
    expect(alerta().textContent).toBe('Preencha o CPF ou o CNPJ, não os dois.');
    expect(api.post).not.toHaveBeenCalled();
  });

  test('edicao carrega o CPF gravado e o PUT o reenvia', async () => {
    api.get.mockImplementation((url) => (
      url === '/compras/fornecedores/11'
        ? Promise.resolve({ data: { ...FORNECEDOR_7, id: 11, cnpj: null, cpf: '529.982.247-25' } })
        : respostaPadrao(url)
    ));
    await renderEm('/compras/fornecedores/editar/11');
    expect(campo('cpf').value).toBe('529.982.247-25');
    await submeter();
    expect(api.put.mock.calls[0][1].cpf).toBe('529.982.247-25');
  });
});

describe('FornecedorForm — (l) Etapa 192: maiusculas (RN-192.05)', () => {
  test('os textos livres vao em maiusculas com acento; email, telefones, CEP e CNPJ como digitados', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'são joão peças');
    await digitar('fantasia', 'peças');
    await digitar('ie', 'isento');
    await digitar('contato', 'conceição');
    await digitar('email', 'Vendas@Pecas.com.br');
    await digitar('endereco', 'rua ação, 10');
    await digitar('cidade', 'são paulo');
    await submeter();
    const corpo = api.post.mock.calls[0][1];
    expect(corpo.razao_social).toBe('SÃO JOÃO PEÇAS');
    expect(corpo.nome_fantasia).toBe('PEÇAS');
    expect(corpo.inscricao_estadual).toBe('ISENTO');
    expect(corpo.contato).toBe('CONCEIÇÃO');
    expect(corpo.endereco).toBe('RUA AÇÃO, 10');
    expect(corpo.cidade).toBe('SÃO PAULO');
    expect(corpo.email).toBe('Vendas@Pecas.com.br');
  });

  test('a tela mostra os textos livres em maiusculas enquanto digita (classe com text-transform); email nao', async () => {
    await renderEm('/compras/fornecedores/novo');
    ['razao', 'fantasia', 'ie', 'contato', 'endereco', 'cidade'].forEach((c) => {
      expect(campo(c).classList.contains('fornecedor-maiusculas')).toBe(true);
    });
    ['email', 'cnpj', 'cpf', 'telefone', 'cep'].forEach((c) => {
      expect(campo(c).classList.contains('fornecedor-maiusculas')).toBe(false);
    });
  });
});

// Etapa 192 Fase 5 (G6) — a maiuscula "enquanto digita" e CSS: a regra tem de existir no arquivo (jsdom nao aplica CSS, entao a
// classe na tela sozinha nao prova nada), e o modal do grupo usa o mesmo text-transform no estilo dos 4 campos livres.
describe('Etapa 192 — G6 a regra de maiusculas no CSS e no modal do grupo', () => {
  const fs = require('fs');
  const path = require('path');
  test('FornecedorForm.css: .fornecedor-maiusculas com text-transform: uppercase (e o placeholder sem)', () => {
    const css = fs.readFileSync(path.join(__dirname, 'FornecedorForm.css'), 'utf8');
    const bloco = css.match(/^\.fornecedor-form input\.fornecedor-maiusculas \{([^}]*)\}/m);
    expect(bloco).not.toBeNull();
    expect(bloco[1]).toMatch(/text-transform:\s*uppercase;/);
    const ph = css.match(/^\.fornecedor-form input\.fornecedor-maiusculas::placeholder \{([^}]*)\}/m);
    expect(ph && ph[1]).toMatch(/text-transform:\s*none;/);
  });
  test('FornecedoresDoGrupo.js: o estilo MAIUSCULAS e uppercase e vai nos 4 campos livres do modal', () => {
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'FornecedoresDoGrupo.js'), 'utf8');
    expect(fonte).toMatch(/const MAIUSCULAS = \{ textTransform: 'uppercase' \};/);
    for (const estado of ['editRazao', 'editFantasia', 'editContato', 'editEndereco']) {
      // a linha do <input> do campo (uma linha so no fonte) tem o style
      const linha = fonte.split('\n').find((l) => l.includes(`value={${estado}}`));
      expect(linha).toBeDefined();
      expect(linha).toContain('style={MAIUSCULAS}');
    }
  });
});

/**
 * Etapa 263 (RN-263.01 a 04) — a foto do fornecedor na ficha, a MESMA do grupo homologado.
 * O envio (`uploadFotoFornecedor`, a funcao da tela do grupo) e mockado; a rota tem prova em
 * server/tests/api/comprasFornecedorFoto.api.test.js. O que so a tela pode errar: mostrar a gravada, a previa,
 * as recusas antes de enviar, o envio DEPOIS de gravar e ANTES de sair da tela, e a chave `foto` so para tirar.
 */
describe('FornecedorForm — (m) Etapa 263: a foto do fornecedor', () => {
  const FORNECEDOR_COM_FOTO = { ...FORNECEDOR_7, foto: 'fornecedor_7_123.png', foto_src: '/api/uploads/fornecedores/fornecedor_7_123.png?exp=1&sig=a' };
  const comFoto = (url) => (url === '/compras/fornecedores/7'
    ? Promise.resolve({ data: { ...FORNECEDOR_COM_FOTO } }) : respostaPadrao(url));
  const previa = () => container.querySelector('[data-testid="fornecedor-foto-previa"]');
  const textoDaSecaoFoto = () => [...container.querySelectorAll('section.form-section')]
    .find((s) => s.querySelector('h2')?.textContent === 'Foto')?.textContent || '';

  async function escolherArquivo(file) {
    const input = campo('foto-input');
    if (!input) throw new Error('input da foto nao existe');
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
    });
    // o FileReader do jsdom termina num tick proprio
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  }
  const png = () => new File(['png'], 'logo.png', { type: 'image/png' });

  beforeEach(() => {
    uploadFotoFornecedor.mockResolvedValue({ foto: 'fornecedor_7_999.png', url: '/api/uploads/fornecedores/fornecedor_7_999.png' });
  });

  test('RN-263.01 edicao: mostra a foto gravada, troca com previa e envia DEPOIS do PUT e ANTES de voltar para a lista', async () => {
    api.get.mockImplementation(comFoto);
    await renderEm('/compras/fornecedores/editar/7');
    expect(previa()).not.toBeNull();
    expect(previa().getAttribute('src')).toBe('/api/uploads/fornecedores/fornecedor_7_123.png?exp=1&sig=a');
    expect(textoDaSecaoFoto()).toContain('Trocar foto');
    const arquivo = png();
    await escolherArquivo(arquivo);
    expect(previa().getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('foto');
    expect(uploadFotoFornecedor).toHaveBeenCalledWith(7, arquivo);
    expect(api.put.mock.invocationCallOrder[0]).toBeLessThan(uploadFotoFornecedor.mock.invocationCallOrder[0]);
    expect(uploadFotoFornecedor.mock.invocationCallOrder[0]).toBeLessThan(toast.success.mock.invocationCallOrder[0]);
    expect(container.querySelector('[data-testid="lista"]')).not.toBeNull();
  });

  test('RN-263.01 cadastro novo: sem foto mostra "Sem foto"; a escolhida vai com o id do POST', async () => {
    await renderEm('/compras/fornecedores/novo');
    expect(previa()).toBeNull();
    expect(textoDaSecaoFoto()).toContain('Sem foto');
    expect(textoDaSecaoFoto()).toContain('Escolher foto');
    const arquivo = png();
    await escolherArquivo(arquivo);
    await digitar('razao', 'Fornecedor Com Foto');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(uploadFotoFornecedor).toHaveBeenCalledWith(99, arquivo);
  });

  test('RN-263.01 salvar sem tocar na foto nao envia foto nem manda a chave', async () => {
    api.get.mockImplementation(comFoto);
    await renderEm('/compras/fornecedores/editar/7');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('foto');
    expect(uploadFotoFornecedor).not.toHaveBeenCalled();
  });

  test('RN-263.02 PDF e imagem acima de 10 MB sao recusados com a literal do servidor e a foto gravada continua', async () => {
    api.get.mockImplementation(comFoto);
    await renderEm('/compras/fornecedores/editar/7');
    await escolherArquivo(new File(['%PDF'], 'nota.pdf', { type: 'application/pdf' }));
    expect(campo('foto-erro').textContent).toBe('Formato de imagem não suportado');
    expect(previa().getAttribute('src')).toBe('/api/uploads/fornecedores/fornecedor_7_123.png?exp=1&sig=a');
    const grande = png();
    Object.defineProperty(grande, 'size', { value: 10 * 1024 * 1024 + 1 });
    await escolherArquivo(grande);
    expect(campo('foto-erro').textContent).toBe('Arquivo grande demais (máximo 10 MB)');
    expect(previa().getAttribute('src')).toBe('/api/uploads/fornecedores/fornecedor_7_123.png?exp=1&sig=a');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(uploadFotoFornecedor).not.toHaveBeenCalled();
  });

  test('RN-263.03 "Tirar foto" some com a previa e o PUT leva foto: null; escolher outra depois, a nova vence', async () => {
    api.get.mockImplementation(comFoto);
    await renderEm('/compras/fornecedores/editar/7');
    await clicar('[data-testid="fornecedor-foto-tirar"]');
    expect(previa()).toBeNull();
    expect(textoDaSecaoFoto()).toContain('A foto sai ao salvar');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1].foto).toBeNull();
    expect(api.put.mock.calls[0][1]).toHaveProperty('razao_social', 'TECNOPAR FIXADORES LTDA');
    expect(uploadFotoFornecedor).not.toHaveBeenCalled();
  });

  test('RN-263.03 tirar e depois escolher outra: o PUT nao leva a chave e a nova e enviada', async () => {
    api.get.mockImplementation(comFoto);
    await renderEm('/compras/fornecedores/editar/7');
    await clicar('[data-testid="fornecedor-foto-tirar"]');
    const arquivo = png();
    await escolherArquivo(arquivo);
    await submeter();
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('foto');
    expect(uploadFotoFornecedor).toHaveBeenCalledWith(7, arquivo);
  });

  test('RN-263.04 a foto recusada depois de salvar: o fornecedor fica salvo e o toast diz o motivo', async () => {
    api.get.mockImplementation(comFoto);
    uploadFotoFornecedor.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'),
      { response: { status: 400, data: { error: 'Formato de imagem não suportado' } } }));
    await renderEm('/compras/fornecedores/editar/7');
    await escolherArquivo(png());
    await submeter();
    expect(toast.error).toHaveBeenCalledWith('Foto não pôde ser salva, mas o fornecedor foi salvo: Formato de imagem não suportado');
    expect(toast.success).toHaveBeenCalledWith('Fornecedor salvo');
    expect(container.querySelector('[data-testid="lista"]')).not.toBeNull();
  });
});

describe('FornecedorForm — (m2) Etapa 263, Fase 5: o POST sem id nao perde a foto em silencio', () => {
  test('RN-263.04 resposta do POST sem id: o toast avisa que a foto nao foi salva e nada e enviado', async () => {
    api.post.mockResolvedValue({ data: {} });
    await renderEm('/compras/fornecedores/novo');
    const input = campo('foto-input');
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [new File(['png'], 'a.png', { type: 'image/png' })], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await flush();
    });
    await digitar('razao', 'Sem Id Ltda');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(uploadFotoFornecedor).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Foto não pôde ser salva, mas o fornecedor foi salvo');
  });
});

/**
 * Etapa 305 (RN-305.07 a 09, B103) — o aviso de CNPJ na ficha, pela pagina real. So aviso: o Salvar continua e o corpo e o mesmo.
 * A lista `GET /compras/fornecedores` e servida aqui; nos cenarios antigos ela cai no `reject` do `respostaPadrao` (aviso calado).
 */
describe('FornecedorForm — Etapa 305: aviso de CNPJ', () => {
  const LISTA = [
    { id: 7, razao_social: 'TECNOPAR FIXADORES LTDA', nome_fantasia: 'TECNOPAR', cnpj: '54.984.382/0001-64', status: 'ativo' },
    { id: 31, razao_social: 'ACME INDUSTRIA LTDA', nome_fantasia: 'ACME', cnpj: '11.222.333/0001-81', status: 'ativo' },
    { id: 32, razao_social: '', nome_fantasia: 'ACME VELHA', cnpj: '11222333000181', status: 'inativo' },
  ];
  const comLista = (lista = LISTA) => api.get.mockImplementation((url) => (
    url === '/compras/fornecedores' ? Promise.resolve({ data: lista }) : respostaPadrao(url)));
  const aviso = (qual) => container.querySelector(`[data-testid="aviso-cnpj-${qual}"]`);
  const listaLida = () => api.get.mock.calls.filter((c) => c[0] === '/compras/fornecedores').length;
  const remontar = () => {
    act(() => root.unmount());
    root = createRoot(container);
  };

  test('(305f1) RN-305.07 14 digitos que nao conferem: o aviso na hora, role status (nao alert)', async () => {
    comLista();
    await renderEm('/compras/fornecedores/novo');
    expect(aviso('invalido')).toBeNull();
    await digitar('cnpj', '11.222.333/0001-82');
    expect(aviso('invalido').textContent).toBe('CNPJ inválido. Verifique os dígitos.');
    expect(aviso('invalido').getAttribute('role')).toBe('status');
    expect(alerta()).toBeNull();
    expect(listaLida()).toBe(0);
    await digitar('cnpj', '11.222.333/0001-81');
    expect(aviso('invalido')).toBeNull();
  });

  test('(305f2) RN-305.07 incompleto: so depois de sair do campo; voltar a digitar esconde', async () => {
    comLista();
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11.222.333');
    expect(aviso('invalido')).toBeNull();
    await sairDoCampo('cnpj');
    expect(aviso('invalido').textContent).toBe('CNPJ inválido. Verifique os dígitos.');
    await digitar('cnpj', '11.222.333/0');
    expect(aviso('invalido')).toBeNull();
    await digitar('cnpj', '');
    await sairDoCampo('cnpj');
    expect(aviso('invalido')).toBeNull();
  });

  test('(305f3) RN-305.08/09 cadastro novo com CNPJ de outros dois: o aviso com os nomes, e o POST sai igual', async () => {
    comLista();
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'Nova Acme');
    await digitar('cnpj', '11222333000181');
    expect(aviso('duplicado').textContent)
      .toBe('CNPJ já cadastrado em outro fornecedor: ACME INDUSTRIA LTDA, ACME VELHA (inativo). Confira antes de salvar.');
    expect(aviso('duplicado').getAttribute('role')).toBe('status');
    expect(aviso('invalido')).toBeNull();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1].cnpj).toBe('11.222.333/0001-81');
    expect(alerta()).toBeNull();
  });

  test('(305f4) RN-305.08 edicao: o proprio fornecedor nao se acusa (id da rota e texto); outro com o mesmo CNPJ sim, ao abrir', async () => {
    comLista();
    await renderEm('/compras/fornecedores/editar/7');
    expect(listaLida()).toBe(1);
    expect(campo('cnpj').value).toBe('54.984.382/0001-64');
    expect(aviso('duplicado')).toBeNull();
    // um segundo cadastro com o mesmo CNPJ do 7: ao abrir a edicao do 7, ja acusa
    comLista([...LISTA, { id: 40, razao_social: 'TECNOPAR DUPLICADA', cnpj: '54984382000164', status: 'ativo' }]);
    remontar();
    await renderEm('/compras/fornecedores/editar/7');
    expect(aviso('duplicado').textContent)
      .toBe('CNPJ já cadastrado em outro fornecedor: TECNOPAR DUPLICADA. Confira antes de salvar.');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
  });

  test('(305f5) RN-305.08 trocar o CNPJ esconde o aviso na hora; resposta atrasada do CNPJ anterior e ignorada', async () => {
    const pendentes = [];
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores') return new Promise((resolve) => { pendentes.push(() => resolve({ data: LISTA })); });
      return respostaPadrao(url);
    });
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11222333000181');
    expect(pendentes.length).toBe(1);
    await digitar('cnpj', '1122233300018');
    await act(async () => { pendentes[0](); await flush(); });
    expect(aviso('duplicado')).toBeNull();
    // a metade positiva: com o CNPJ de volta, a nova leitura acusa
    await digitar('cnpj', '11222333000181');
    await act(async () => { pendentes[1](); await flush(); });
    expect(aviso('duplicado')).not.toBeNull();
    // e trocar o CNPJ com o aviso na tela o esconde NA HORA, sem esperar leitura nenhuma
    await digitar('cnpj', '11.222.333/0001-8');
    expect(aviso('duplicado')).toBeNull();
  });

  test('(305f6) RN-305.08 a lista falha: sem aviso, sem erro na tela; letra no CNPJ antigo: sem aviso nenhum', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11222333000181');
    expect(listaLida()).toBe(1);
    expect([aviso('duplicado'), aviso('invalido'), alerta()]).toEqual([null, null, null]);
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores/7') return Promise.resolve({ data: { ...FORNECEDOR_7, cnpj: 'DE12345678901234' } });
      return url === '/compras/fornecedores' ? Promise.resolve({ data: LISTA }) : respostaPadrao(url);
    });
    remontar();
    await renderEm('/compras/fornecedores/editar/7');
    expect(campo('cnpj').value).toBe('DE12345678901234');
    await sairDoCampo('cnpj');
    expect([aviso('duplicado'), aviso('invalido')]).toEqual([null, null]);
    // letra com os 14 digitos de um CNPJ valido e cadastrado (o da ACME): tambem nao confere — texto livre do cadastro antigo
    api.get.mockImplementation((url) => {
      if (url === '/compras/fornecedores/7') return Promise.resolve({ data: { ...FORNECEDOR_7, cnpj: 'DE11222333000181' } });
      return url === '/compras/fornecedores' ? Promise.resolve({ data: LISTA }) : respostaPadrao(url);
    });
    api.get.mockClear();
    remontar();
    await renderEm('/compras/fornecedores/editar/7');
    expect(campo('cnpj').value).toBe('DE11222333000181');
    expect([aviso('duplicado'), aviso('invalido'), listaLida()]).toEqual([null, null, 0]);
  });
});

/**
 * Etapa 306 (RN-306.05 a 08, B106) — o aviso de e-mail fora do formato na ficha, pela página real. Só aviso: o Salvar continua e o
 * corpo é o mesmo.
 */
describe('FornecedorForm — Etapa 306: aviso de e-mail', () => {
  const aviso = () => container.querySelector('[data-testid="aviso-email-invalido"]');
  const remontar = () => {
    act(() => root.unmount());
    root = createRoot(container);
  };

  test('(306f1) RN-306.06 digitando nao avisa; ao sair avisa (role status, classe dos avisos); digitar de novo esconde ate sair', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('email', 'compras@acme');
    expect(aviso()).toBeNull();
    await sairDoCampo('email');
    expect(aviso().textContent).toBe('E-mail fora do formato: compras@acme. Confira antes de salvar.');
    expect(aviso().getAttribute('role')).toBe('status');
    expect(aviso().className).toBe('fornecedor-aviso-campo');
    expect(alerta()).toBeNull();
    await digitar('email', 'compras@acme.com');
    expect(aviso()).toBeNull();
    await sairDoCampo('email');
    expect(aviso()).toBeNull();
    await digitar('email', 'compras@acme.');
    expect(aviso()).toBeNull();
    await sairDoCampo('email');
    expect(aviso()).not.toBeNull();
    await digitar('email', '');
    await sairDoCampo('email');
    expect(aviso()).toBeNull();
  });

  test('(306f2) RN-306.07 com o aviso, o POST sai com o e-mail como digitado', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('razao', 'Nova Acme');
    await digitar('email', 'compras arroba acme');
    await sairDoCampo('email');
    expect(aviso()).not.toBeNull();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1].email).toBe('compras arroba acme');
    expect(alerta()).toBeNull();
  });

  test('(306f3) RN-306.05/06/07 edicao de cadastro antigo com dois enderecos: avisa ao abrir so o pedaco ruim; o PUT sai igual', async () => {
    api.get.mockImplementation((url) => (url === '/compras/fornecedores/7'
      ? Promise.resolve({ data: { ...FORNECEDOR_7, email: 'contato@tecnopar.com.br; vendas tecnopar' } })
      : respostaPadrao(url)));
    await renderEm('/compras/fornecedores/editar/7');
    expect(aviso().textContent).toBe('E-mail fora do formato: vendas tecnopar. Confira antes de salvar.');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1].email).toBe('contato@tecnopar.com.br; vendas tecnopar');
    // metade positiva: os dois bons, separados por virgula, nao avisam
    api.get.mockImplementation((url) => (url === '/compras/fornecedores/7'
      ? Promise.resolve({ data: { ...FORNECEDOR_7, email: 'contato@tecnopar.com.br, vendas@tecnopar.com.br' } })
      : respostaPadrao(url)));
    remontar();
    await renderEm('/compras/fornecedores/editar/7');
    expect(campo('email').value).toBe('contato@tecnopar.com.br, vendas@tecnopar.com.br');
    expect(aviso()).toBeNull();
  });

  test('(306f4) RN-306.06 a consulta do CNPJ preenche um e-mail fora do formato: avisa sem passar pelo campo', async () => {
    api.get.mockImplementation((url) => (url === `/cnpj/${CNPJ_VALIDO}`
      ? Promise.resolve({ data: { ...RESPOSTA_CNPJ, data: { ...RESPOSTA_CNPJ.data, email: 'acme(at)acme.com.br' } } })
      : respostaPadrao(url)));
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', CNPJ_VALIDO);
    await sairDoCampo('cnpj');
    expect(campo('email').value).toBe('acme(at)acme.com.br');
    expect(aviso().textContent).toBe('E-mail fora do formato: acme(at)acme.com.br. Confira antes de salvar.');
  });

  test('(306f5) RN-306.08 os avisos de CNPJ usam a mesma classe generica', async () => {
    await renderEm('/compras/fornecedores/novo');
    await digitar('cnpj', '11.222.333/0001-82');
    expect(container.querySelector('[data-testid="aviso-cnpj-invalido"]').className).toBe('fornecedor-aviso-campo');
  });
});
