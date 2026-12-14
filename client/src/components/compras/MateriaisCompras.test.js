/**
 * Etapa 192 (RN-192.10) — Compras → Materiais: a lista e o MESMO formulário do Almoxarifado, pelas portas do Compras.
 *
 * O que este teste prende:
 *  1. a tela do Compras só fala com `/compras/...` — nenhum GET/POST/PUT em `/almoxarifado/...` (o prefixo exige o módulo
 *     Almoxarifado, que o comprador pode não ter; um endereço esquecido daria 403 calado em produção);
 *  2. no Compras o formulário não mostra foto nem saldo inicial e não manda `quantidade_atual`; volta para /compras/materiais;
 *  3. sem permissão (minhas-permissoes do Compras), a lista não é pedida e a tela diz o que falta;
 *  4. o formulário do Almoxarifado continua nas rotas dele (o padrão de `rotas`).
 *
 * Etapa 193 (RN-193.01..05): o cadastro passou a ser SÓ do Compras. O Compras ganhou foto, Proprietário (lista mínima
 * `/compras/materiais/aux/clientes`) e Inativar/Reativar (os testes do Inativar/Reativar que eram da lista do Almoxarifado,
 * Etapa 113, vieram para cá com as URLs do Compras); o Almoxarifado ficou com a ficha "Ver" (só leitura) e os caminhos antigos
 * de novo/editar levam à lista e à ficha.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/compras/MateriaisCompras --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import MateriaisCompras, { AVISO_SEM_ACESSO, avisoCadastroACompletar } from './MateriaisCompras';
import MaterialAlmoxarifadoForm, { AVISO_FORM_CADASTRO_A_COMPLETAR } from '../almoxarifado/MaterialAlmoxarifadoForm';
import { TabelaMateriais } from '../almoxarifado/TabelaMateriais';
import { ROTAS_COMPRAS, AVISO_CADASTRO_NO_COMPRAS } from '../almoxarifado/rotasCadastroMaterial';
import { MaterialVer, EditarMaterialVirouVer, NovoMaterialVirouLista } from '../almoxarifado/MaterialSoConsulta';
import { invalidarAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 9, nome: 'Comprador', role: 'usuario' } }),
}));

const FAMILIA = { id: 5, codigo: 'VLV', nome: 'Valvulas', parent_id: null, ativo: 1 };
const MATERIAL = { id: 77, codigo: 'VLV-001', nome: 'Valvula gaveta', familia_id: 5, familia_nome: 'Valvulas', unidade: 'PC',
  categoria: 'Valvulas', ncm: '8481.80.00', quantidade_atual: 4 };
const PODE = { perfil: 'ALMOXARIFE', acoes: { criar_material: true, editar_material: true } };
const NAO_PODE = { perfil: 'PRODUCAO', acoes: { criar_material: false, editar_material: false } };
const CLIENTES = [{ id: 12, razao_social: 'CLIENTE X LTDA' }, { id: 13, razao_social: 'CLIENTE Y SA' }];

let container;
let root;
let local;

function Onde() {
  local = useLocation();
  return null;
}

function mockarGets(permissoes) {
  api.get.mockImplementation((url) => {
    if (url === '/compras/materiais/aux/minhas-permissoes') return Promise.resolve({ data: permissoes });
    if (url === '/compras/materiais/cadastro') return Promise.resolve({ data: [MATERIAL] });
    if (url === '/compras/materiais/cadastro/77') return Promise.resolve({ data: MATERIAL });
    if (url === '/compras/materiais/aux/familias') return Promise.resolve({ data: [FAMILIA] });
    if (url === '/compras/materiais/aux/categorias') return Promise.resolve({ data: [{ id: 1, nome: 'Valvulas' }] });
    if (url === '/compras/materiais/aux/proximo-codigo') return Promise.resolve({ data: { codigo: 'VLV-002' } });
    if (url === '/compras/materiais/aux/clientes') return Promise.resolve({ data: CLIENTES });
    if (url === '/almoxarifado/materiais/77') return Promise.resolve({ data: MATERIAL });
    if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
    if (url === '/almoxarifado/categorias') return Promise.resolve({ data: [{ id: 1, nome: 'Valvulas' }] });
    return Promise.resolve({ data: [] });
  });
}

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  invalidarAlmoxPermissoes();
  mockarGets(PODE);
  api.post.mockResolvedValue({ data: { id: 99 } });
  api.put.mockResolvedValue({ data: { id: 77 } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
  jest.clearAllMocks();
});

async function esperar() {
  for (let i = 0; i < 3; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { jest.advanceTimersByTime(400); await Promise.resolve(); await Promise.resolve(); });
  }
}

async function renderizar(caminho) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[caminho]}>
        <Onde />
        <Routes>
          <Route path="/compras/materiais" element={<MateriaisCompras />} />
          <Route path="/compras/materiais/novo" element={<MaterialAlmoxarifadoForm rotas={ROTAS_COMPRAS} />} />
          <Route path="/compras/materiais/editar/:id" element={<MaterialAlmoxarifadoForm rotas={ROTAS_COMPRAS} />} />
          <Route path="/almoxarifado/materiais" element={<div data-testid="lista-almox" />} />
          <Route path="/almoxarifado/materiais/ver/:id" element={<MaterialVer />} />
          <Route path="/almoxarifado/materiais/novo" element={<NovoMaterialVirouLista />} />
          <Route path="/almoxarifado/materiais/editar/:id" element={<EditarMaterialVirouVer />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await esperar();
}

const urlsChamadas = () => [...api.get.mock.calls, ...api.post.mock.calls, ...api.put.mock.calls, ...api.delete.mock.calls]
  .map((c) => c[0]);
const urlsDoAlmoxarifado = () => urlsChamadas().filter((u) => String(u).startsWith('/almoxarifado'));

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

async function submeter() {
  const form = container.querySelector('form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  await esperar();
}

describe('Compras → Materiais — a lista', () => {
  test('lista pela porta do Compras e o Editar abre o formulário do Compras', async () => {
    await renderizar('/compras/materiais');
    expect(api.get).toHaveBeenCalledWith('/compras/materiais/cadastro', { params: {} });
    expect(container.textContent).toContain('VLV-001');
    // 04/11/2026: a lista e a MESMA do Almoxarifado (era para mudar a tela de lugar, nao fazer outra) — as mesmas colunas, na ordem.
    expect([...container.querySelectorAll('th')].map((th) => th.textContent)).toEqual(
      ['Foto', 'Código', 'Material', 'Família', 'Categoria', 'Quantidade', 'Localização', 'Status', 'Ações']);
    expect(container.querySelector('a[href="/compras/materiais/novo"]')).not.toBeNull();
    await act(async () => { container.querySelector('[data-testid="editar-material-77"]').click(); });
    expect(local.pathname).toBe('/compras/materiais/editar/77');
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('os filtros de categoria e família do Almoxarifado, pelas portas do Compras; a subfamília vai como subfamilia_id', async () => {
    const SUB = { id: 6, codigo: 'VLV-GAV', nome: 'Gaveta', parent_id: 5, ativo: 1 };
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/aux/familias'
      ? Promise.resolve({ data: [FAMILIA, SUB] }) : base(url, cfg)));
    await renderizar('/compras/materiais');
    const [selCategoria, selFamilia] = container.querySelectorAll('.almox-filters select');
    expect([...selCategoria.options].map((o) => o.value)).toEqual(['', 'Valvulas']);
    expect([...selFamilia.options].map((o) => o.textContent)).toEqual(['Todas famílias', 'VLV — Valvulas', '— VLV-GAV Gaveta']);
    preencher(selCategoria, 'Valvulas');
    await esperar();
    preencher(selFamilia, '6');
    await esperar();
    const chamadas = api.get.mock.calls.filter(([u]) => u === '/compras/materiais/cadastro');
    expect(chamadas[chamadas.length - 1][1]).toEqual({ params: { categoria: 'Valvulas', familia_id: 5, subfamilia_id: 6 } });
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('sem permissão: não pede a lista e diz o que falta', async () => {
    mockarGets(NAO_PODE);
    await renderizar('/compras/materiais');
    expect(container.querySelector('[data-testid="materiais-compras-sem-acesso"]').textContent).toContain(AVISO_SEM_ACESSO);
    expect(urlsChamadas()).not.toContain('/compras/materiais/cadastro');
    expect(container.querySelector('a[href="/compras/materiais/novo"]')).toBeNull();
    // RN-192.11: o aviso diz o caminho de quem administra o Compras. RN-193.03: e não cita mais os perfis do Almoxarifado.
    expect(AVISO_SEM_ACESSO).toContain('administrador do módulo Compras');
    expect(AVISO_SEM_ACESSO).not.toMatch(/Almoxarife|Engenharia|Almoxarifado/);
  });

  test('RN-192.11: o administrador do Compras (perfil de almoxarifado PRODUCAO) vê a lista e o Novo', async () => {
    mockarGets({ perfil: 'PRODUCAO', acoes: { criar_material: true, editar_material: true } });
    await renderizar('/compras/materiais');
    expect(container.textContent).toContain('VLV-001');
    expect(container.querySelector('a[href="/compras/materiais/novo"]')).not.toBeNull();
  });
});

describe('Compras → Materiais — o formulário do Almoxarifado pelas portas do Compras', () => {
  test('novo: com foto (RN-193.04) e sem saldo inicial; o POST vai ao Compras sem quantidade_atual e volta para a lista do Compras', async () => {
    await renderizar('/compras/materiais/novo');
    expect(container.textContent).toContain('Foto do Produto');
    expect(container.querySelector('input[type="file"]')).not.toBeNull();
    expect(container.textContent).not.toContain('Saldo Inicial');
    expect(container.textContent).toContain('Compras · Cadastro de Materiais');
    expect(api.get).toHaveBeenCalledWith('/compras/materiais/aux/proximo-codigo', { params: {} });
    preencher(container.querySelector('input[placeholder="Nome completo do material"]'), 'Valvula esfera');
    const familia = [...container.querySelectorAll('select')].find((s) => s.textContent.includes('Selecione a família'));
    preencher(familia, '5');
    preencher(container.querySelector('#material-categoria'), 'Valvulas');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    const [url, payload] = api.post.mock.calls[0];
    expect(url).toBe('/compras/materiais/cadastro');
    expect(payload).not.toHaveProperty('quantidade_atual');
    expect(local.pathname).toBe('/compras/materiais');
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('editar: lê e grava pela porta do Compras', async () => {
    await renderizar('/compras/materiais/editar/77');
    expect(api.get).toHaveBeenCalledWith('/compras/materiais/cadastro/77');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][0]).toBe('/compras/materiais/cadastro/77');
    expect(api.put.mock.calls[0][1]).not.toHaveProperty('ativo');
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('editar (RN-193.04): escolher a foto envia pela porta do Compras', async () => {
    api.post.mockResolvedValue({ data: { foto: 'f.png', foto_url: '/api/uploads/almoxarifado/f.png' } });
    await renderizar('/compras/materiais/editar/77');
    // Etapa 310: o cadastro do Compras ganhou o campo de arquivo dos Anexos; a foto e o de imagem.
    const input = container.querySelector('input[type="file"][accept="image/*"]');
    const arquivo = new File(['x'], 'f.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [arquivo], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperar();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][0]).toBe('/compras/materiais/cadastro/77/foto');
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  // Etapa 193 (RN-193.05): o dono so se define no cadastro (a sobra e a remessa copiam o da origem), e o cadastro e so do
  // Compras — o seletor voltou, com a lista minima da porta do Compras. `GET /clientes` (que exige Comercial/Almoxarifado/
  // Operacional, a razao da X6) continua sem ser pedido.
  test('editar (RN-193.05): o Proprietário é um seletor com a lista do Compras; não pede /clientes; o PUT leva o dono', async () => {
    const comDono = { ...MATERIAL, proprietario_cliente_id: 12, proprietario_cliente_nome: 'CLIENTE X LTDA' };
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/cadastro/77') return Promise.resolve({ data: comDono });
      if (url === '/clientes') return Promise.reject({ response: { status: 403, data: { error: 'Acesso negado ao módulo' } } });
      return base(url, cfg);
    });
    await renderizar('/compras/materiais/editar/77');
    expect(urlsChamadas()).not.toContain('/clientes');
    expect(urlsChamadas()).toContain('/compras/materiais/aux/clientes');
    const seletor = container.querySelector('#material-proprietario');
    expect(seletor).not.toBeNull();
    expect([...seletor.options].map((o) => o.textContent)).toEqual(['GMP (estoque próprio)', 'CLIENTE X LTDA', 'CLIENTE Y SA']);
    expect(seletor.value).toBe('12');
    preencher(seletor, '13');
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(api.put.mock.calls[0][1].proprietario_cliente_id).toBe(13);
    expect(container.textContent).not.toContain('O proprietário é definido no Almoxarifado.');
  });

  test('novo (RN-193.05): o seletor começa em "GMP (estoque próprio)" e não pede /clientes', async () => {
    await renderizar('/compras/materiais/novo');
    expect(container.querySelector('#material-proprietario').value).toBe('');
    expect(urlsChamadas()).not.toContain('/clientes');
  });
});

// Etapa 193 (RN-193.04): Inativar e Reativar vieram da lista do Almoxarifado (Etapa 113, RN-07/RN-08 e Fase 5) para a lista do
// Compras, com as mesmas mensagens e o mesmo comportamento — so as URLs mudaram (DELETE e PUT da porta do Compras).
describe('Compras → Materiais — Inativar e Reativar (RN-193.04)', () => {
  const { toast } = require('react-toastify');
  const INATIVO = { ...MATERIAL, id: 21, codigo: 'INA-001', nome: 'Valvula inativa', ativo: 0 };
  const INATIVO_NULL = { ...MATERIAL, id: 22, codigo: 'INA-002', nome: 'Valvula legado', ativo: null };
  const E1 = 'Não é possível inativar o material VLV-001: o saldo físico é 4. Material inativo não pode ser movimentado, '
    + 'então esse saldo ficaria preso. Antes de inativar, zere o saldo com uma Saída ou um Ajuste.';
  const FAMILIA_INATIVA = 'Família inativa — não é possível vincular novos itens';
  let confirmOriginal;
  beforeEach(() => {
    confirmOriginal = window.confirm; window.confirm = jest.fn(() => true);
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/cadastro' && cfg?.params?.status === 'inativo') {
        return Promise.resolve({ data: [INATIVO, INATIVO_NULL] });
      }
      return base(url, cfg);
    });
  });
  afterEach(() => { window.confirm = confirmOriginal; });
  // Etapa 254: a contagem do aviso "cadastro a completar" (`a_completar=1`) tambem chama a lista — aqui contam so as recargas da lista.
  const listas = () => api.get.mock.calls.filter(([u, cfg]) => u === '/compras/materiais/cadastro' && !cfg?.params?.a_completar).length;
  const filtrarInativos = async () => {
    const select = container.querySelector('[data-testid="filtro-situacao"]');
    expect([...select.options].map((o) => [o.value, o.textContent])).toEqual(
      [['', 'Todos status'], ['ok', 'OK'], ['baixo', 'Baixo'], ['critico', 'Crítico'], ['zerado', 'Zerado'], ['inativo', 'Inativos']]); // Etapa 355: + Baixo
    preencher(select, 'inativo');
    await esperar();
  };
  const clicar = async (testid) => {
    const b = container.querySelector(`[data-testid="${testid}"]`);
    expect(b).not.toBeNull();
    await act(async () => { b.click(); });
    await esperar();
  };

  test('o filtro "Inativos" manda status=inativo; a linha inativa (0 e NULL) tem Reativar e não Inativar; a ativa ao contrário', async () => {
    await renderizar('/compras/materiais');
    expect(container.querySelector('[data-testid="inativar-material-77"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="reativar-material-77"]')).toBeNull();
    await filtrarInativos();
    const chamadas = api.get.mock.calls.filter(([u]) => u === '/compras/materiais/cadastro');
    expect(chamadas[chamadas.length - 1][1]).toEqual({ params: { status: 'inativo' } });
    for (const id of [21, 22]) {
      expect(container.querySelector(`[data-testid="reativar-material-${id}"]`)).not.toBeNull();
      expect(container.querySelector(`[data-testid="inativar-material-${id}"]`)).toBeNull();
    }
  });

  test('Inativar: DELETE da porta do Compras, "Material inativado" e recarrega a lista', async () => {
    api.delete.mockResolvedValue({ data: { success: true } });
    await renderizar('/compras/materiais');
    const antes = listas();
    await clicar('inativar-material-77');
    expect(window.confirm).toHaveBeenCalledWith('Inativar o material "Valvula gaveta"?');
    expect(api.delete).toHaveBeenCalledWith('/compras/materiais/cadastro/77');
    expect(toast.success).toHaveBeenCalledWith('Material inativado');
    expect(listas()).toBe(antes + 1);
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('Inativar recusado (saldo): o toast mostra a mensagem do servidor, literal; sem mensagem, o texto genérico', async () => {
    api.delete.mockRejectedValueOnce({ response: { status: 400, data: { error: E1 } } });
    await renderizar('/compras/materiais');
    await clicar('inativar-material-77');
    expect(toast.error).toHaveBeenCalledWith(E1);
    expect(toast.success).not.toHaveBeenCalled();
    api.delete.mockRejectedValueOnce(new Error('Network Error'));
    await clicar('inativar-material-77');
    expect(toast.error).toHaveBeenLastCalledWith('Erro ao inativar material');
  });

  test('Reativar: PUT { ativo: 1 } da porta do Compras, "Material reativado" e recarrega', async () => {
    api.put.mockResolvedValue({ data: { id: 21, ativo: 1 } });
    await renderizar('/compras/materiais');
    await filtrarInativos();
    const antes = listas();
    await clicar('reativar-material-21');
    expect(window.confirm).toHaveBeenCalledWith('Reativar o material "Valvula inativa"?');
    expect(api.put).toHaveBeenCalledWith('/compras/materiais/cadastro/21', { ativo: 1 });
    expect(toast.success).toHaveBeenCalledWith('Material reativado');
    expect(listas()).toBe(antes + 1);
  });

  test('Reativar recusado (família inativa) mostra a mensagem; sem mensagem, "Erro ao reativar material"', async () => {
    api.put.mockRejectedValueOnce({ response: { status: 400, data: { error: FAMILIA_INATIVA } } });
    await renderizar('/compras/materiais');
    await filtrarInativos();
    await clicar('reativar-material-22');
    expect(toast.error).toHaveBeenCalledWith(FAMILIA_INATIVA);
    api.put.mockRejectedValueOnce(new Error('Network Error'));
    await clicar('reativar-material-22');
    expect(toast.error).toHaveBeenLastCalledWith('Erro ao reativar material');
    expect(toast.success).not.toHaveBeenCalled();
  });

  test('[controle] confirm cancelado: nem DELETE nem PUT', async () => {
    window.confirm = jest.fn(() => false);
    await renderizar('/compras/materiais');
    await clicar('inativar-material-77');
    await filtrarInativos();
    await clicar('reativar-material-21');
    expect(api.delete).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
  });
});

// Etapa 193 (RN-193.01): no Almoxarifado o formulário é só a ficha "Ver" — nada se edita nem se salva.
describe('Almoxarifado → Materiais: a ficha "Ver" e os caminhos antigos (RN-193.01)', () => {
  test('ver: tudo desligado, sem Salvar, sem envio de foto, com o aviso; o dono pelo nome, sem pedir /clientes', async () => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/almoxarifado/materiais/77') {
        return Promise.resolve({ data: { ...MATERIAL, proprietario_cliente_id: 12, proprietario_cliente_nome: 'CLIENTE X LTDA' } });
      }
      return base(url, cfg);
    });
    await renderizar('/almoxarifado/materiais/ver/77');
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/materiais/77');
    expect(container.querySelector('[data-testid="material-somente-leitura"]').textContent).toBe(AVISO_CADASTRO_NO_COMPRAS);
    expect(container.querySelector('[data-testid="material-form-campos"]').disabled).toBe(true);
    expect(container.querySelector('input[placeholder="Nome completo do material"]').value).toBe('Valvula gaveta');
    expect(container.querySelector('button[type="submit"]')).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.textContent).not.toMatch(/Atualizar Material|Cadastrar Material|Editar Material/);
    expect(container.querySelector('[data-testid="material-proprietario-somente-leitura"]').textContent).toContain('CLIENTE X LTDA');
    expect(urlsChamadas()).not.toContain('/clientes');
    // Mesmo que o formulário seja submetido (Enter num campo), nada é gravado.
    await submeter();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  test('favorito antigo /almoxarifado/materiais/editar/77 leva à ficha Ver do mesmo material', async () => {
    await renderizar('/almoxarifado/materiais/editar/77');
    expect(local.pathname).toBe('/almoxarifado/materiais/ver/77');
    expect(container.querySelector('[data-testid="material-somente-leitura"]')).not.toBeNull();
  });

  test('favorito antigo /almoxarifado/materiais/novo (com ?familia_id) leva à lista do Almoxarifado, sem formulário', async () => {
    await renderizar('/almoxarifado/materiais/novo?familia_id=5');
    expect(local.pathname).toBe('/almoxarifado/materiais');
    expect(container.querySelector('[data-testid="lista-almox"]')).not.toBeNull();
    expect(container.querySelector('form')).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  // Etapa 223 (RN-223.09, B1482): o selo de lote impedido e do almoxarifado — a lista do Compras (o mesmo `TabelaMateriais`) nao pede o
  // campo, entao ele nao vem e nada aparece.
  test('[RN-223.09] a lista do Compras não pede com_lote_impedido', async () => {
    await renderizar('/compras/materiais');
    const chamadas = api.get.mock.calls.filter(([u]) => u === '/compras/materiais/cadastro');
    expect(chamadas.length).toBeGreaterThan(0);
    for (const [, cfg] of chamadas) expect(cfg.params).not.toHaveProperty('com_lote_impedido');
    expect(container.textContent).toContain('VLV-001');
  });
});

// Etapa 254 (item 27, RN-254.13/.14): o material criado pelo Almoxarifado (sobra/remessa) vem marcado "cadastro a completar".
describe('Compras → Materiais — cadastro a completar', () => {
  const RETALHO = { id: 88, codigo: 'VLV-009', nome: 'Retalho de valvula', familia_id: 5, familia_nome: 'Valvulas', unidade: 'PC',
    categoria: 'Valvulas', quantidade_atual: 0, cadastro_a_completar: 1 };
  const REMESSA = { ...RETALHO, id: 89, codigo: 'VLV-010', nome: 'Resultado da remessa' };
  const comMarcados = (marcados, contagem = marcados) => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => {
      if (url === '/compras/materiais/cadastro' && cfg?.params?.a_completar === '1') return Promise.resolve({ data: contagem });
      if (url === '/compras/materiais/cadastro') return Promise.resolve({ data: [MATERIAL, ...marcados] });
      if (url === '/compras/materiais/cadastro/88') return Promise.resolve({ data: RETALHO });
      return base(url, cfg);
    });
  };
  const aviso = () => container.querySelector('[data-testid="aviso-cadastro-a-completar"]');
  const nome = () => container.querySelector('input[placeholder="Nome completo do material"]');

  test('[RN-254.13] com marcados: o aviso com a contagem (plural), o selo só nos marcados', async () => {
    comMarcados([RETALHO, REMESSA]);
    await renderizar('/compras/materiais');
    expect(api.get).toHaveBeenCalledWith('/compras/materiais/cadastro', { params: { a_completar: '1' } });
    expect(aviso().textContent).toContain(avisoCadastroACompletar(2));
    expect(avisoCadastroACompletar(2)).toBe('2 materiais criados pelo Almoxarifado (sobra ou remessa a terceiros) com o cadastro a '
      + 'completar: NCM, custo, fornecedor e o resto do cadastro. Abra e salve para tirar o aviso.');
    expect(avisoCadastroACompletar(1).startsWith('1 material criado pelo Almoxarifado ')).toBe(true);
    expect(container.querySelector('[data-testid="selo-a-completar-88"]').textContent).toContain('Cadastro a completar');
    expect(container.querySelector('[data-testid="selo-a-completar-89"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="selo-a-completar-77"]')).toBeNull();
    expect(container.textContent).toContain('VLV-001');
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('[RN-254.13] sem marcados: nem aviso nem selo (a lista aparece)', async () => {
    await renderizar('/compras/materiais');
    expect(container.textContent).toContain('VLV-001');
    expect(aviso()).toBeNull();
    expect(container.querySelector('[data-testid^="selo-a-completar-"]')).toBeNull();
  });

  test('[RN-254.13] a contagem conta pela marca da resposta (um material sem marca não conta)', async () => {
    comMarcados([RETALHO], [RETALHO, MATERIAL]);
    await renderizar('/compras/materiais');
    expect(aviso().textContent).toContain(avisoCadastroACompletar(1));
  });

  test('[RN-254.13] "Ver só esses" filtra a lista (a_completar=1); "Ver todos" volta', async () => {
    comMarcados([RETALHO]);
    await renderizar('/compras/materiais');
    const botao = () => container.querySelector('[data-testid="alternar-a-completar"]');
    expect(botao().textContent).toBe('Ver só esses');
    await act(async () => { botao().click(); });
    await esperar();
    const ultima = () => { const c = api.get.mock.calls.filter(([u]) => u === '/compras/materiais/cadastro'); return c[c.length - 1][1]; };
    expect(ultima()).toEqual({ params: { a_completar: '1' } });
    expect(container.textContent).not.toContain('VLV-001');
    expect(container.textContent).toContain('VLV-009');
    expect(botao().textContent).toBe('Ver todos');
    await act(async () => { botao().click(); });
    await esperar();
    expect(ultima()).toEqual({ params: {} });
    expect(container.textContent).toContain('VLV-001');
  });

  test('[RN-254.13] a tabela só mostra o selo quando pedem (a lista do Almoxarifado não pede)', async () => {
    await act(async () => { root.render(<TabelaMateriais materiais={[RETALHO]} loading={false} renderAcoes={() => null} />); });
    expect(container.textContent).toContain('VLV-009');
    expect(container.querySelector('[data-testid="selo-a-completar-88"]')).toBeNull();
    await act(async () => {
      root.render(<TabelaMateriais materiais={[RETALHO]} loading={false} renderAcoes={() => null} mostrarCadastroACompletar />);
    });
    expect(container.querySelector('[data-testid="selo-a-completar-88"]')).not.toBeNull();
  });

  test('[RN-254.14] o formulário do Compras avisa no material marcado', async () => {
    comMarcados([RETALHO]);
    await renderizar('/compras/materiais/editar/88');
    expect(nome().value).toBe('Retalho de valvula');
    expect(container.querySelector('[data-testid="material-cadastro-a-completar"]').textContent).toBe(AVISO_FORM_CADASTRO_A_COMPLETAR);
    expect(AVISO_FORM_CADASTRO_A_COMPLETAR).toBe('Cadastro a completar: este material foi criado pelo Almoxarifado (sobra ou remessa a '
      + 'terceiros) só com código, nome, unidade e família. Complete o cadastro e salve — ao salvar, o aviso sai.');
  });

  test('[RN-254.14] o formulário do Compras não avisa no material sem a marca', async () => {
    comMarcados([RETALHO]);
    await renderizar('/compras/materiais/editar/77');
    expect(nome().value).toBe('Valvula gaveta');
    expect(container.querySelector('[data-testid="material-cadastro-a-completar"]')).toBeNull();
  });

  test('[RN-254.13, Fase 5] com o filtro ligado e a contagem zerada, o aviso fica com "Ver todos" (a lista não fica presa no filtro)',
    async () => {
      const confirmOriginal = window.confirm; window.confirm = jest.fn(() => true);
      try {
        let marcados = [RETALHO];
        const base = api.get.getMockImplementation();
        api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/cadastro'
          ? Promise.resolve({ data: cfg?.params?.a_completar === '1' ? marcados : [MATERIAL, ...marcados] }) : base(url, cfg)));
        api.delete.mockResolvedValue({ data: { success: true } });
        await renderizar('/compras/materiais');
        await act(async () => { container.querySelector('[data-testid="alternar-a-completar"]').click(); });
        await esperar();
        marcados = [];
        await act(async () => { container.querySelector('[data-testid="inativar-material-88"]').click(); });
        await esperar();
        expect(aviso().textContent).toContain('Nenhum material com o cadastro a completar.');
        expect(container.querySelector('[data-testid="alternar-a-completar"]').textContent).toBe('Ver todos');
        await act(async () => { container.querySelector('[data-testid="alternar-a-completar"]').click(); });
        await esperar();
        expect(container.textContent).toContain('VLV-001');
        expect(aviso()).toBeNull();
      } finally { window.confirm = confirmOriginal; }
    });

  test('[RN-254.13] inativar recarrega a contagem do aviso (o inativo sai da conta)', async () => {
    const confirmOriginal = window.confirm; window.confirm = jest.fn(() => true);
    try {
      let marcados = [RETALHO, REMESSA];
      const base = api.get.getMockImplementation();
      api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/cadastro'
        ? Promise.resolve({ data: cfg?.params?.a_completar === '1' ? marcados : [MATERIAL, ...marcados] }) : base(url, cfg)));
      api.delete.mockResolvedValue({ data: { success: true } });
      await renderizar('/compras/materiais');
      expect(aviso().textContent).toContain(avisoCadastroACompletar(2));
      marcados = [REMESSA];
      await act(async () => { container.querySelector('[data-testid="inativar-material-88"]').click(); });
      await esperar();
      expect(api.delete).toHaveBeenCalledWith('/compras/materiais/cadastro/88');
      expect(aviso().textContent).toContain(avisoCadastroACompletar(1));
    } finally { window.confirm = confirmOriginal; }
  });

  test('[RN-254.14] a ficha "Ver" do Almoxarifado não mostra o aviso (só o Compras completa)', async () => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/almoxarifado/materiais/77'
      ? Promise.resolve({ data: { ...MATERIAL, cadastro_a_completar: 1 } }) : base(url, cfg)));
    await renderizar('/almoxarifado/materiais/ver/77');
    expect(nome().value).toBe('Valvula gaveta');
    expect(container.querySelector('[data-testid="material-cadastro-a-completar"]')).toBeNull();
  });
});

describe('Compras → Materiais — anexos do material (Etapa 310, RN-AM.01 a 04)', () => {
  const ANEXO = { id: 5, entidade: 'material', entidade_id: 77, tipo: 'Documento do material', nome_original: 'manual-redutor.pdf',
    tamanho_bytes: 2048, uploaded_by_nome: 'Comprador', created_at: '2026-12-10 12:00:00', descricao: 'Manual' };
  const comAnexo = () => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/cadastro/77/anexos' ? Promise.resolve({ data: [ANEXO] }) : base(url, cfg)));
  };
  const secao = () => container.querySelector('[data-testid="secao-anexos-material"]');

  test('(RN-AM.01) editar no Compras: lista pela rota do Compras e envia o arquivo para ela, sem tipo nem entidade; nada do Almoxarifado', async () => {
    comAnexo();
    await renderizar('/compras/materiais/editar/77');
    expect(secao()).not.toBeNull();
    expect(secao().textContent).toContain('manual-redutor.pdf');
    expect(secao().textContent).toContain('até 50 MB');
    expect(secao().querySelector('[data-testid="anexo-tipo"]')).toBeNull();
    expect(secao().querySelector('[data-testid="anexo-remover-5"]')).not.toBeNull();
    const input = secao().querySelector('[data-testid="anexo-arquivo"]');
    Object.defineProperty(input, 'files', { value: [new File(['%PDF'], 'desenho.pdf', { type: 'application/pdf' })], configurable: true });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await act(async () => { secao().querySelector('[data-testid="anexo-enviar"]').click(); });
    await esperar();
    const envio = api.post.mock.calls.find((c) => c[0] === '/compras/materiais/cadastro/77/anexos');
    expect(envio).toBeTruthy();
    expect(envio[1].get('arquivo').name).toBe('desenho.pdf');
    expect(envio[1].get('entidade')).toBeNull();
    expect(envio[1].get('tipo')).toBeNull();
    expect(urlsDoAlmoxarifado()).toEqual([]);
  });

  test('(RN-AM.03) material novo: a seção pede para salvar antes, sem campo de arquivo de anexo', async () => {
    await renderizar('/compras/materiais/novo');
    expect(secao()).not.toBeNull();
    expect(container.querySelector('[data-testid="anexos-depois-de-salvar"]').textContent).toBe('Salve o material para anexar os documentos dele.');
    expect(secao().querySelector('[data-testid="anexo-arquivo"]')).toBeNull();
  });

  test('(RN-AM.04) a ficha "Ver" do Almoxarifado mostra os anexos só para baixar (sem enviar nem remover)', async () => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/almoxarifado/anexos' ? Promise.resolve({ data: [ANEXO] }) : base(url, cfg)));
    await renderizar('/almoxarifado/materiais/ver/77');
    expect(secao()).not.toBeNull();
    expect(secao().textContent).toContain('manual-redutor.pdf');
    expect(secao().querySelector('[data-testid="anexo-baixar-5"]')).not.toBeNull();
    expect(secao().querySelector('[data-testid="anexo-enviar"]')).toBeNull();
    expect(secao().querySelector('[data-testid="anexo-remover-5"]')).toBeNull();
  });
});

// Etapa 355 (b), C398 (RN-355.04/05): a mesma lista do Almoxarifado — o filtro Baixo filtra na tela, pela régua do selo, sem mandar status.
describe('Compras → Materiais — o filtro Baixo (Etapa 355)', () => {
  const BAIXO = { ...MATERIAL, id: 31, codigo: 'VLV-BX', nome: 'Valvula baixa', quantidade_atual: 15, quantidade_minima: 10 };
  const OK = { ...MATERIAL, id: 32, codigo: 'VLV-OK', nome: 'Valvula ok', quantidade_atual: 50, quantidade_minima: 10 };
  beforeEach(() => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url, cfg) => (url === '/compras/materiais/cadastro' && !cfg?.params?.a_completar
      ? Promise.resolve({ data: [OK, BAIXO] })
      : base(url, cfg)));
  });

  test('escolher Baixo mostra só a linha Baixo e não manda status ao servidor', async () => {
    await renderizar('/compras/materiais');
    expect(container.querySelector('[data-testid="inativar-material-32"]')).not.toBeNull();
    preencher(container.querySelector('[data-testid="filtro-situacao"]'), 'baixo');
    await esperar();
    expect(container.querySelector('[data-testid="inativar-material-31"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="inativar-material-32"]')).toBeNull();
    const chamadas = api.get.mock.calls.filter(([u, cfg]) => u === '/compras/materiais/cadastro' && !cfg?.params?.a_completar);
    expect(chamadas[chamadas.length - 1][1]?.params?.status).toBeUndefined();
  });
});
