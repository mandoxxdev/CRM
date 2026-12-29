/**
 * Mascara de telefone no cadastro de colaborador.
 *
 * Este era um dos campos que ficaram DE FORA quando a mascara nasceu: a mascara existia so no
 * ClienteForm, entao quem testou por aqui viu o campo aceitar "11988887777" cru. O teste digita
 * tecla a tecla num input controlado de verdade (React 18 escuta o evento 'input' na raiz),
 * em vez de chamar a funcao de mascara diretamente — o que estava quebrado era a LIGACAO entre
 * o input e a mascara, e so um teste que passa pelo componente enxerga isso.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/operacional --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import ColaboradorForm from './ColaboradorForm';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

let mockUser = { id: 1, role: 'usuario' };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));

let container;
let root;

beforeEach(() => {
  // Sem isto o React 18 avisa que o ambiente nao suporta act(); mesmo padrao do BuscaGlobal.test.js.
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderizar(props = {}) {
  act(() => {
    root.render(<ColaboradorForm onClose={() => {}} {...props} />);
  });
}

// CPF e salario: so o administrador do sistema ou do Operacional (o servidor nao manda e ignora o que vier dos demais).
describe('CPF e salario', () => {
  const rotulos = () => [...container.querySelectorAll('label')].map((l) => l.textContent.trim());
  const colaborador = { id: 7, nome: 'Ana', cpf: '111', salario_base: 10 };
  const salvar = async () => { await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); return api.put.mock.calls[0][1]; };
  beforeEach(() => { api.put.mockReset(); api.put.mockResolvedValue({}); });
  afterEach(() => { mockUser = { id: 1, role: 'usuario' }; });

  test.each([[{ role: 'usuario' }], [{ role: 'usuario', admin_modulos: ['compras'] }]])('%j nao ve nem manda', async (u) => {
    mockUser = { id: 1, ...u };
    renderizar({ colaborador: { id: 7, nome: 'Ana' } });
    expect(rotulos()).toContain('Matrícula');
    expect(rotulos()).not.toContain('CPF'); expect(rotulos()).not.toContain('Salário Base');
    const corpo = await salvar();
    expect(corpo.nome).toBe('Ana'); expect(corpo).not.toHaveProperty('cpf'); expect(corpo).not.toHaveProperty('salario_base');
  });
  test.each([[{ role: 'admin' }], [{ role: 'usuario', admin_modulos: ['operacional'] }], [{ role: 'usuario', is_superadmin: 1 }]])('%j ve e manda', async (u) => {
    mockUser = { id: 1, ...u };
    renderizar({ colaborador });
    expect(rotulos()).toEqual(expect.arrayContaining(['CPF', 'Salário Base']));
    expect(await salvar()).toMatchObject({ cpf: '111', salario_base: 10 });
  });
});

// Continuacao 3 (Etapa 381, B1916): o "Usuario do sistema" — so quem administra o Operacional ve, carrega a lista e manda.
describe('Usuario do sistema', () => {
  const rotulos = () => [...container.querySelectorAll('label')].map((l) => l.textContent.trim());
  const seletor = () => [...container.querySelectorAll('.form-group')].find((g) => g.querySelector('label')?.textContent.trim() === 'Usuário do sistema')?.querySelector('select');
  const salvar = async () => { await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); return api.put.mock.calls[0][1]; };
  const USUARIOS = [{ id: 5, nome: 'ANA LIMA', email: 'ana@t.com', ativo: 1 }, { id: 6, nome: 'BRUNO', email: 'b@t.com', ativo: 0 }, { id: 7, nome: 'CAIO', email: 'c@t.com', ativo: 1 }];
  beforeEach(() => { api.put.mockReset(); api.put.mockResolvedValue({}); api.get.mockReset(); api.get.mockResolvedValue({ data: USUARIOS }); });
  afterEach(() => { mockUser = { id: 1, role: 'usuario' }; });

  test.each([[{ role: 'usuario' }], [{ role: 'usuario', admin_modulos: ['compras'] }]])('%j nao ve, nao carrega a lista e nao manda', async (u) => {
    mockUser = { id: 1, ...u };
    await act(async () => { root.render(<ColaboradorForm onClose={() => {}} colaborador={{ id: 7, nome: 'Ana', usuario_id: 5 }} />); });
    expect(rotulos()).not.toContain('Usuário do sistema');
    expect(api.get).not.toHaveBeenCalledWith('/usuarios');
    expect(await salvar()).not.toHaveProperty('usuario_id');
  });

  test('quem administra o Operacional ve os ativos (e o ligado, mesmo inativo), escolhe e manda; "Nenhum" desliga', async () => {
    mockUser = { id: 1, role: 'usuario', admin_modulos: ['operacional'] };
    await act(async () => { root.render(<ColaboradorForm onClose={() => {}} colaborador={{ id: 9, nome: 'Bruno', usuario_id: 6 }} />); });
    expect(api.get).toHaveBeenCalledWith('/usuarios');
    const s = seletor();
    expect([...s.options].map((o) => o.textContent)).toEqual(['Nenhum', 'ANA LIMA (ana@t.com)', 'BRUNO (b@t.com) — inativo', 'CAIO (c@t.com)']);
    expect(s.value).toBe('6');
    act(() => { s.value = '7'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    expect((await salvar()).usuario_id).toBe('7');
    api.put.mockClear();
    act(() => { s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); });
    expect((await salvar()).usuario_id).toBe('');
  });

  test('a lista que nao carrega deixa o campo so com "Nenhum" e o ligado', async () => {
    mockUser = { id: 1, role: 'admin' };
    api.get.mockRejectedValue(new Error('x'));
    await act(async () => { root.render(<ColaboradorForm onClose={() => {}} colaborador={{ id: 9, nome: 'Bruno', usuario_id: 6 }} />); });
    expect([...seletor().options].map((o) => o.value)).toEqual(['', '6']);
    expect(seletor().value).toBe('6');
  });
});

// Etapa 384 (RN-384.04): o e-mail decide de quem e a hora extra — so quem administra o Operacional muda e manda
describe('E-mail', () => {
  const email = () => [...container.querySelectorAll('.form-group')].find((g) => g.querySelector('label')?.textContent.trim() === 'Email').querySelector('input');
  const salvar = async () => { await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); return api.put.mock.calls[0][1]; };
  beforeEach(() => { api.put.mockReset(); api.put.mockResolvedValue({}); api.get.mockReset(); api.get.mockResolvedValue({ data: [] }); });
  afterEach(() => { mockUser = { id: 1, role: 'usuario' }; });

  test('quem so tem o modulo ve o e-mail travado, com o porque, e nao o manda', async () => {
    renderizar({ colaborador: { id: 7, nome: 'Ana', email: 'ana@t.com' } });
    expect(email().value).toBe('ana@t.com');
    expect(email().disabled).toBe(true);
    expect(email().title).toBe('Só o administrador do sistema ou do Operacional muda o e-mail do colaborador.');
    expect(await salvar()).not.toHaveProperty('email');
  });
  test('quem administra o Operacional muda e manda', async () => {
    mockUser = { id: 1, role: 'usuario', admin_modulos: ['operacional'] };
    await act(async () => { root.render(<ColaboradorForm onClose={() => {}} colaborador={{ id: 7, nome: 'Ana', email: 'ana@t.com' }} />); });
    expect(email().disabled).toBe(false);
    expect((await salvar()).email).toBe('ana@t.com');
  });
});

/** Localiza o input pelo rotulo visivel, e nao por posicao no formulario. */
function campoTelefone() {
  const grupo = [...container.querySelectorAll('.form-group')].find(
    (g) => g.querySelector('label')?.textContent.trim() === 'Telefone'
  );
  return grupo.querySelector('input');
}

/**
 * Escreve no input do mesmo jeito que o navegador: seta o value pelo setter nativo (senao o
 * React nao percebe a mudanca no input controlado) e dispara 'input' borbulhando.
 */
function teclar(input, texto) {
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  texto.split('').forEach((tecla) => {
    act(() => {
      setValue.call(input, input.value + tecla);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
}

/** Apaga o ultimo caractere, como o backspace com o cursor no fim do campo. */
function backspace(input) {
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setValue.call(input, input.value.slice(0, -1));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('ColaboradorForm — telefone', () => {
  test('mascara enquanto o usuario digita um celular', () => {
    renderizar();
    const input = campoTelefone();
    teclar(input, '11988887777');
    expect(input.value).toBe('(11) 98888-7777');
  });

  test('o hifen nao pula de lugar no meio da digitacao', () => {
    renderizar();
    const input = campoTelefone();
    const vistos = [];
    '11988887777'.split('').forEach((tecla) => {
      teclar(input, tecla);
      vistos.push(input.value);
    });
    expect(vistos).toEqual([
      '(1', '(11', '(11) 9', '(11) 98', '(11) 988', '(11) 9888',
      '(11) 98888', '(11) 98888-7', '(11) 98888-77', '(11) 98888-777', '(11) 98888-7777',
    ]);
  });

  test('fixo de 10 digitos usa o corte 4-4', () => {
    renderizar();
    const input = campoTelefone();
    teclar(input, '1129145011');
    expect(input.value).toBe('(11) 2914-5011');
  });

  test('backspace apaga de verdade, sem travar no hifen', () => {
    renderizar();
    const input = campoTelefone();
    teclar(input, '11988887777');
    const passos = [];
    for (let i = 0; i < 6; i++) {
      backspace(input);
      passos.push(input.value);
    }
    // O passo que apaga o "-" nao pode reinseri-lo e deixar o campo parado.
    expect(passos).toEqual([
      '(11) 98888-777', '(11) 98888-77', '(11) 98888-7', '(11) 98888', '(11) 9888', '(11) 988',
    ]);
  });

  test('o campo pode ser esvaziado por completo', () => {
    renderizar();
    const input = campoTelefone();
    teclar(input, '119');
    for (let i = 0; i < 10; i++) backspace(input);
    expect(input.value).toBe('');
  });

  test('colaborador gravado antes da mascara abre a edicao ja formatado', () => {
    renderizar({ colaborador: { id: 1, nome: 'Fulano', telefone: '67998420146' } });
    expect(campoTelefone().value).toBe('(67) 99842-0146');
  });

  test('telefone com ramal abre intacto, sem truncar', () => {
    // mascararTelefoneCompleto devolve o original quando nao reconhece a contagem de digitos:
    // truncar aqui apagaria o ramal que alguem cadastrou de proposito.
    renderizar({ colaborador: { id: 2, nome: 'Beltrano', telefone: '1129145011 r. 24' } });
    expect(campoTelefone().value).toBe('1129145011 r. 24');
  });
});
