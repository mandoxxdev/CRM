/**
 * Seção "Propriedade" do cadastro de material (Etapa 8, Task 5 — decisão 8 do design).
 *
 * É AQUI que o material de cliente nasce: não existe tela separada de "material de cliente", ele
 * é material normal com dono (`proprietario_cliente_id`). O que este teste prende:
 *
 *  1. `proprietario_cliente_id` é NÚMERO ou null, nunca uma flag. O padrão `=== 1` / `!!valor`
 *     usado nos checkboxes de controle deste mesmo formulário NÃO vale aqui — e o teste usa de
 *     propósito um cliente de id 1 na edição, que é exatamente o valor onde a confusão passaria
 *     despercebida.
 *  2. O payload manda `null` explícito, nunca `''`, quando o usuário escolhe "GMP (estoque
 *     próprio)". `''` cai no ramo "ausente" da coerção do servidor (numFromForm) e o PUT
 *     PRESERVARIA o dono antigo — ou seja, tirar o dono de um material não funcionaria, em
 *     silêncio, que é o oposto do que o usuário pediu.
 *
 * As duas metades andam juntas: só provar que escolher um cliente manda o número aprovaria uma
 * implementação que nunca consegue limpar o dono.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/almoxarifado/MaterialAlmoxarifadoForm --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
// Etapa 35: LEGENDA_ABC é a constante exportada que a tela e o manual citam (RN-35.03).
import MaterialAlmoxarifadoForm, { LEGENDA_ABC, AVISO_SALDO_INICIAL, CAMPOS_LIDOS } from './MaterialAlmoxarifadoForm';
import { ROTAS_ALMOXARIFADO_CONSULTA } from './rotasCadastroMaterial';
import api from '../../services/api';
import { toast } from 'react-toastify';
// Etapa 156 (RN-156.02): o corpo REAL do 403 de GET /api/clientes (o portao das listas) — conferido pelo listasNotificacoesPortao.
import RECUSA from './__fixtures__/recusaDaListaDoServidor.json';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn() },
}));

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, nome: 'Admin', role: 'admin', is_superadmin: 1 } }),
}));

const FAMILIA = { id: 5, codigo: 'CHP', nome: 'Chapas', parent_id: null, ativo: 1 };
// Etapa 37 (RN-37.07): uma sub DA raiz 5 e uma sub de OUTRA raiz (7, que nem está na lista) —
// a segunda é o caso "S fora de R" que a URL pode trazer e o form tem de ignorar.
const SUB_DE_CHAPAS = { id: 6, codigo: 'CHP-FIN', nome: 'Chapas finas', parent_id: 5, ativo: 1 };
const SUB_DE_OUTRA = { id: 8, codigo: 'TUB-RED', nome: 'Tubos redondos', parent_id: 7, ativo: 1 };
const FAMILIAS = [FAMILIA, SUB_DE_CHAPAS, SUB_DE_OUTRA];
// Cliente de id 1 de propósito: é o valor que uma comparação `=== 1` (o padrão das flags deste
// formulário) trataria como "ligado" e faria o select cair no ramo errado.
const CLIENTE_UM = { id: 1, razao_social: 'Cliente Alfa LTDA', nome_fantasia: 'Alfa' };
const CLIENTE_DOIS = { id: 2, razao_social: 'Cliente Beta SA', nome_fantasia: 'Beta' };

const MATERIAL_DO_CLIENTE = {
  id: 77, codigo: 'CHP-002', nome: 'Chapa 3mm do cliente', familia_id: 5,
  unidade: 'PC', categoria: 'CONSUMÍVEL', quantidade_atual: 10,
  proprietario_cliente_id: 1,
};

// Etapa 26 — o catálogo do cliente (GET /almoxarifado/categorias). `Aço carbono` é a primeira
// em ordem alfabética DE PROPÓSITO: é a opção que o <select> exibiria por conta própria se o
// valor gravado no material não estivesse entre as opções (ver o describe da RN-04).
const CATALOGO = [
  { id: 1, nome: 'Aço carbono', parent_id: null, ativo: 1 },
  { id: 2, nome: 'Chapas', parent_id: null, ativo: 1 },
  { id: 3, nome: 'Ferramentas', parent_id: null, ativo: 1 },
];

// Material legado com categoria que não está NEM na lista hardcoded antiga NEM no catálogo —
// é o cenário onde a mentira da tela é visível hoje, sem depender de nenhuma implementação.
const MATERIAL_CATEGORIA_LEGADA = {
  id: 78, codigo: 'CHP-003', nome: 'Eletrodo revestido', familia_id: 5,
  unidade: 'KG', categoria: 'MATERIAL DE SOLDA', quantidade_atual: 4,
  proprietario_cliente_id: null,
};

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  api.get.mockImplementation((url) => {
    if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM, CLIENTE_DOIS] });
    if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
    if (url === '/almoxarifado/proximo-codigo') return Promise.resolve({ data: { codigo: 'CHP-999' } });
    if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
    if (url === '/almoxarifado/materiais/78') return Promise.resolve({ data: MATERIAL_CATEGORIA_LEGADA });
    if (url.startsWith('/almoxarifado/materiais/')) return Promise.resolve({ data: MATERIAL_DO_CLIENTE });
    return Promise.resolve({ data: [] });
  });
  api.post.mockResolvedValue({ data: { id: 99 } });
  api.put.mockResolvedValue({ data: { id: 77 } });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function esperarEfeitos() {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
}

async function renderizarNovo(query = '?familia_id=5') {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/almoxarifado/materiais/novo${query}`]}>
        <Routes><Route path="/almoxarifado/materiais/novo" element={<MaterialAlmoxarifadoForm />} /></Routes>
      </MemoryRouter>,
    );
  });
  await esperarEfeitos();
}

async function renderizarEdicao(id = 77) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/almoxarifado/materiais/${id}/editar`]}>
        <Routes><Route path="/almoxarifado/materiais/:id/editar" element={<MaterialAlmoxarifadoForm />} /></Routes>
      </MemoryRouter>,
    );
  });
  await esperarEfeitos();
}

function preencher(elemento, valor) {
  const proto = elemento.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setValue.call(elemento, valor);
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

const proprietario = () => container.querySelector('#material-proprietario');
// Etapa 156 (RN-156.02): o aviso da lista recusada, lido pelo campo do Proprietario.
const avisoDoProprietario = () => proprietario().closest('.almox-field').querySelector('[role="alert"]');
const recusa403 = () => Object.assign(new Error('Request failed with status code 403'), { response: { status: 403, data: RECUSA } });
const FRASE_CLIENTES_403 = 'Sem acesso à lista de clientes: Acesso negado ao módulo. Recarregue a página para conferir suas permissões.';

// Localiza o <select> de Categoria pelo rótulo da própria seção — funciona igual antes e depois
// da Etapa 26, então o vermelho do TDD é de asserção, não de seletor que não existe ainda.
function categoriaSelect() {
  const campo = [...container.querySelectorAll('.almox-field')]
    .find((d) => d.querySelector('.almox-label')?.textContent.trim() === 'Categoria');
  return campo ? campo.querySelector('select') : null;
}
const categoriaOpcoes = () => [...categoriaSelect().querySelectorAll('option')].map((o) => o.textContent.trim());
const categoriaValores = () => [...categoriaSelect().querySelectorAll('option')].map((o) => o.value);
const opcaoSelecionada = () => [...categoriaSelect().querySelectorAll('option')]
  .find((o) => o.value === categoriaSelect().value);

async function submeter() {
  const form = container.querySelector('form');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
}

async function preencherObrigatorios() {
  preencher(container.querySelector('input[placeholder="PAR-001"]'), 'CHP-100');
  preencher(container.querySelector('input[placeholder="Nome completo do material"]'), 'Chapa 3mm');
  // Etapa 26/RN-07: categoria deixou de ter default e passou a ser obrigatória (o servidor
  // grava 'OUTROS' quando recebe vazio — materialService.js:179 —, e 'OUTROS' também está fora
  // do catálogo). Sem escolher aqui, os testes de Propriedade abaixo nem chegariam ao POST.
  preencher(categoriaSelect(), 'Chapas');
}

describe('MaterialAlmoxarifadoForm — seção Propriedade', () => {
  test('a seção existe, o default é GMP e os clientes carregados viram opções', async () => {
    await renderizarNovo();
    expect(container.textContent).toContain('Propriedade');
    const select = proprietario();
    expect(select).not.toBeNull();
    expect(select.value).toBe('');
    const opcoes = [...select.querySelectorAll('option')].map((o) => o.textContent);
    expect(opcoes[0]).toContain('GMP');
    expect(opcoes).toContain('Cliente Alfa LTDA');
    expect(opcoes).toContain('Cliente Beta SA');
  });

  test('sem escolher dono, o payload manda null explicito (nunca string vazia)', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    expect(payload.proprietario_cliente_id).toBeNull();
    expect(payload.proprietario_cliente_id).not.toBe('');
  });

  test('escolhido um cliente, o payload manda o id como NUMERO', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    preencher(proprietario(), '2');
    await submeter();
    const payload = api.post.mock.calls[0][1];
    expect(payload.proprietario_cliente_id).toBe(2);
  });

  test('a recusa de /clientes (o 403 do portao das listas) nao quebra o cadastro — sobra so a opcao GMP, e o motivo sob o seletor', async () => {
    // /clientes e rota core, fora do modulo: quem nao tem acesso a Clientes ainda precisa
    // conseguir cadastrar material proprio. Etapa 156: com o corpo REAL do 403 (o fixture), nao mais `new Error('403')` — que era a
    // falha generica, sem `response`, e nao o que o servidor manda.
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.reject(recusa403());
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
      if (url === '/almoxarifado/proximo-codigo') return Promise.resolve({ data: { codigo: 'CHP-999' } });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      return Promise.resolve({ data: [] });
    });
    await renderizarNovo();
    expect([...proprietario().querySelectorAll('option')]).toHaveLength(1);
    expect(avisoDoProprietario()?.textContent).toBe(FRASE_CLIENTES_403);
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalled();
  });
});

describe('MaterialAlmoxarifadoForm — edição de material com dono', () => {
  test('o select carrega o cliente do material (id 1 nao vira booleano)', async () => {
    await renderizarEdicao();
    expect(proprietario().value).toBe('1');
  });

  test('trocar para GMP manda null explicito no PUT — e o que LIMPA o dono', async () => {
    // Com '' em vez de null, o servidor trata a chave como ausente (numFromForm) e PRESERVA o
    // dono antigo: o material continuaria sendo do cliente, sem nenhum erro na tela.
    await renderizarEdicao();
    preencher(proprietario(), '');
    await submeter();
    expect(api.put).toHaveBeenCalled();
    expect(api.put.mock.calls[0][1].proprietario_cliente_id).toBeNull();
  });

  test('trocar de cliente manda o novo id no PUT', async () => {
    await renderizarEdicao();
    preencher(proprietario(), '2');
    await submeter();
    expect(api.put.mock.calls[0][1].proprietario_cliente_id).toBe(2);
  });

  // Etapa 108 (RN-08): trocar o dono de material com saldo ou movimentacao exige `ajustar_material_cliente`; quem
  // decide e o servidor, e a tela mostra a recusa literal — sem "Material atualizado!" e sem sair do formulario.
  test('[RN-08] a troca recusada pelo servidor (403) mostra a mensagem literal e continua no formulario', async () => {
    const E1 = 'Trocar o dono do material CHP-002 (de cliente Cliente Alfa LTDA para cliente Cliente Beta SA) exige a '
      + 'permissao "ajustar_material_cliente" (seu perfil: ALMOXARIFE). O material ja tem saldo ou movimentacao, e a '
      + 'troca leva o saldo e o historico de um dono para o outro - mexe no numero que o cliente vai cobrar.';
    api.put.mockRejectedValueOnce({ response: { status: 403, data: { error: E1 } } });
    await renderizarEdicao();
    preencher(proprietario(), '2');
    await submeter();
    await esperarEfeitos();
    expect(api.put).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(E1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(proprietario()).not.toBeNull();
    expect(proprietario().value).toBe('2');
  });
});

/**
 * Etapa 26, Task 2 — a categoria do material deixa de ser lista hardcoded no front.
 *
 * Por que cada metade existe:
 *
 *  - Toda asserção NEGATIVA aqui vem acompanhada da POSITIVA no mesmo teste. O mock deste
 *    arquivo termina em `Promise.resolve({ data: [] })` como catch-all, então "a lista não tem
 *    CONSUMÍVEL" seria satisfeito por uma lista VAZIA — um verde que não prova nada.
 *  - O cenário da RN-04 mira a metade VISÍVEL. A asserção de payload já passava antes da
 *    implementação (o state nunca foi trocado; o <select> é controlado e o React não dispara
 *    onChange para valor ausente das opções), então ela entra como NÃO-REGRESSÃO. O que a
 *    implementação muda é o que o usuário VÊ.
 */
describe('MaterialAlmoxarifadoForm — RN-01: a lista de categorias vem do catálogo', () => {
  test('as opções são as do endpoint, e as antigas hardcoded sumiram', async () => {
    await renderizarNovo();
    expect(api.get).toHaveBeenCalledWith('/almoxarifado/categorias');
    const opcoes = categoriaOpcoes();
    // Metade positiva — sem ela, um catálogo vazio satisfaria as três linhas seguintes.
    expect(opcoes).toContain('Aço carbono');
    expect(opcoes).toContain('Chapas');
    expect(opcoes).toContain('Ferramentas');
    // Metade negativa: a lista genérica de 11 itens não existe mais no front.
    expect(opcoes).not.toContain('CONSUMÍVEL');
    expect(opcoes).not.toContain('FERRAMENTA');
    expect(opcoes).not.toContain('HIDRÁULICO');
  });

  test('trocar o catálogo do mock troca as opções — não é constante do front', async () => {
    // Se as opções continuassem as mesmas com o mock trocado, a tela estaria lendo constante.
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
      if (url === '/almoxarifado/proximo-codigo') return Promise.resolve({ data: { codigo: 'CHP-999' } });
      if (url === '/almoxarifado/categorias') {
        return Promise.resolve({ data: [{ id: 9, nome: 'Rolamentos', ativo: 1 }, { id: 10, nome: 'Tubos', ativo: 1 }] });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizarNovo();
    const opcoes = categoriaOpcoes();
    expect(opcoes).toContain('Rolamentos');
    expect(opcoes).toContain('Tubos');
    expect(opcoes).not.toContain('Aço carbono');
    expect(opcoes).not.toContain('Chapas');
  });
});

describe('MaterialAlmoxarifadoForm — RN-07: material novo nasce sem categoria de mentira', () => {
  test('o campo nasce VAZIO, com "Selecione", e não com uma categoria escolhida por acidente', async () => {
    await renderizarNovo();
    expect(categoriaSelect().value).toBe('');
    expect(categoriaOpcoes()[0]).toMatch(/Selecione/i);
    // Metade positiva: nascer vazio porque o catálogo não carregou não vale.
    expect(categoriaOpcoes()).toContain('Aço carbono');
    // Nem o default antigo ('CONSUMÍVEL', fora do catálogo) nem a 1ª do catálogo por ordenação.
    expect(categoriaSelect().value).not.toBe('CONSUMÍVEL');
    expect(categoriaSelect().value).not.toBe('Aço carbono');
  });

  test('salvar sem escolher categoria NÃO cria material — o servidor gravaria "OUTROS"', async () => {
    // materialService.js:179 faz `categoria: categoria || 'OUTROS'`. Deixar o campo opcional
    // trocaria "nasce CONSUMÍVEL" por "nasce OUTROS": as duas fora do catálogo, e a segunda
    // ainda por cima invisível na tela. Por isso o vazio é barrado ANTES do POST.
    await renderizarNovo();
    preencher(container.querySelector('input[placeholder="PAR-001"]'), 'CHP-100');
    preencher(container.querySelector('input[placeholder="Nome completo do material"]'), 'Chapa 3mm');
    await submeter();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    expect(toast.error.mock.calls.map((c) => String(c[0])).join(' ')).toMatch(/categoria/i);
  });

  test('escolhida uma categoria do catálogo, é ela que vai no payload', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    preencher(categoriaSelect(), 'Ferramentas');
    await submeter();
    expect(api.post).toHaveBeenCalled();
    expect(api.post.mock.calls[0][1].categoria).toBe('Ferramentas');
  });
});

describe('MaterialAlmoxarifadoForm — RN-04: categoria fora do catálogo aparece na tela', () => {
  test('material gravado com CONSUMÍVEL mostra CONSUMÍVEL, marcado como fora de catálogo', async () => {
    // CONSUMÍVEL é o valor REAL dos materiais no banco (medido na Fase 0). Sem a opção extra,
    // o <select> exibe a primeira do catálogo ('Aço carbono') enquanto o state — e o payload —
    // seguem com CONSUMÍVEL: a tela mente sobre o que está no banco.
    await renderizarEdicao(77);
    expect(categoriaSelect().value).toBe('CONSUMÍVEL');
    expect(opcaoSelecionada().textContent).toMatch(/fora de catálogo/i);
    // Metade positiva: o catálogo continua ali para o usuário poder reclassificar.
    expect(categoriaOpcoes().some((o) => o.includes('Aço carbono'))).toBe(true);
    expect(categoriaOpcoes().some((o) => o.includes('Chapas'))).toBe(true);
    // E o valor fora de catálogo entra UMA vez só, sem duplicar nenhuma do catálogo.
    expect(categoriaValores().filter((v) => v === 'CONSUMÍVEL')).toHaveLength(1);
  });

  test('categoria legada fora das duas listas também aparece — hoje a tela exibiria outra', async () => {
    await renderizarEdicao(78);
    expect(categoriaSelect().value).toBe('MATERIAL DE SOLDA');
    expect(opcaoSelecionada().textContent).toMatch(/fora de catálogo/i);
    expect(categoriaOpcoes()).toContain('Chapas');
  });

  test('[não-regressão] salvar sem tocar no campo mantém a categoria gravada', async () => {
    // Esta asserção JÁ PASSAVA antes da Etapa 26 — o state nunca foi trocado. Ela está aqui
    // para prender o que a correção não pode quebrar, NÃO como o teste-que-falha.
    await renderizarEdicao(77);
    await submeter();
    expect(api.put).toHaveBeenCalled();
    expect(api.put.mock.calls[0][1].categoria).toBe('CONSUMÍVEL');
  });

  test('a categoria fora do catálogo pode ser trocada por uma do catálogo', async () => {
    await renderizarEdicao(77);
    preencher(categoriaSelect(), 'Chapas');
    await submeter();
    expect(api.put.mock.calls[0][1].categoria).toBe('Chapas');
  });
});

/**
 * Etapa 35 — unidades e classe ABC (RN-35.01 a RN-35.03).
 *
 *  - RN-35.01: Unidade de Consumo e o fator dela SAEM da tela. As colunas ficam e o PUT do servidor
 *    preserva chave omitida — então a prova é no PAYLOAD: a chave não pode existir (nem como '').
 *    Controle positivo registrado no plano: antes da implementação o (b) falha porque o state
 *    nasce com `unidade_consumo: ''` e o spread `...form` leva a chave.
 *  - RN-35.02 (exemplo vivo "1 CX = 12 UN" + "o sistema não converte sozinho") foi SUBSTITUÍDA
 *    pela Etapa 38: o time não entendeu "fator"; o bloco RN-38 abaixo é o que prende a tela hoje.
 *  - RN-35.03: a legenda A/B/C vem da constante exportada LEGENDA_ABC (o manual cita a mesma).
 */
// Localiza um <select>/<input> pelo rótulo visível da seção, igual a categoriaSelect(): funciona
// antes e depois da etapa, então o vermelho do TDD é de asserção, não de seletor.
function campoPorRotulo(regex) {
  return [...container.querySelectorAll('.almox-field')]
    .find((d) => regex.test(d.querySelector('.almox-label')?.textContent.trim() || ''));
}
const selectUnidadeMedida = () => campoPorRotulo(/^Unidade de Medida$/i).querySelector('select');
// Etapa 38 (RN-38.02): o rótulo deixou de ser "Unidade de Compra" — é a pergunta que a pessoa faz.
const selectUnidadeCompra = () => campoPorRotulo(/^Como é comprado$/i).querySelector('select');
// Etapa 38: o número vive DENTRO da frase "1 CX contém [ 12 ] UN", não num campo com rótulo.
const inputQtdPorCompra = () => container.querySelector('[data-testid="material-qtd-por-compra"]');
const rotulos = () => [...container.querySelectorAll('.almox-label')].map((l) => l.textContent.trim());

// Material gravado ANTES da etapa, com unidade de consumo preenchida pela API/tela antiga.
const MATERIAL_COM_CONSUMO = {
  id: 79, codigo: 'CHP-004', nome: 'Cabo de aco', familia_id: 5,
  unidade: 'M', categoria: 'Chapas', quantidade_atual: 100,
  unidade_compra: 'ROLO', fator_conversao_compra: 50,
  unidade_consumo: 'M', fator_conversao_consumo: 1,
  proprietario_cliente_id: null,
};

describe('MaterialAlmoxarifadoForm — RN-35.01: unidade de consumo sai da tela e do payload', () => {
  test('(a) nao existe mais "Unidade de Consumo" nem "Fator de Conversão (Consumo)"', async () => {
    await renderizarNovo();
    const labels = rotulos();
    // Metade positiva: a seção continua lá, com as unidades que ficaram (Etapa 38 renomeou a
    // de compra para "Como é comprado" e tirou o rótulo "Fator de conversão" — RN-38.01/02).
    expect(labels).toContain('Unidade de Medida');
    expect(labels).toContain('Como é comprado');
    expect(labels.some((l) => /fator|convers/i.test(l))).toBe(false);
    // Metade negativa.
    expect(labels).not.toContain('Unidade de Consumo');
    expect(labels.some((l) => /Consumo\)/i.test(l))).toBe(false);
    expect(container.textContent).not.toMatch(/Unidade de Consumo/i);
  });

  test('(b) salvar o minimo: o POST nao leva unidade_consumo nem fator_conversao_consumo', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    // Metade positiva: os campos que FICARAM continuam indo (o spread do form não sumiu).
    expect(payload).toHaveProperty('unidade', 'UN');
    expect(payload).toHaveProperty('unidade_compra');
    expect(payload).toHaveProperty('fator_conversao_compra');
    // Controle positivo: hoje a chave vai como '' — a asserção abaixo diz qual valor foi.
    expect(payload).not.toHaveProperty('unidade_consumo');
    expect(payload).not.toHaveProperty('fator_conversao_consumo');
  });

  test('(c) editar material com unidade_consumo gravada: o PUT nao manda a chave (servidor preserva)', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/79') return Promise.resolve({ data: MATERIAL_COM_CONSUMO });
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao(79);
    // Metade positiva: o que a tela ainda mostra foi carregado do GET.
    expect(selectUnidadeMedida().value).toBe('M');
    expect(selectUnidadeCompra().value).toBe('ROLO');
    expect(inputQtdPorCompra().value).toBe('50');
    await submeter();
    expect(api.put).toHaveBeenCalled();
    const payload = api.put.mock.calls[0][1];
    expect(payload.unidade_compra).toBe('ROLO');
    expect(payload).not.toHaveProperty('unidade_consumo');
    expect(payload).not.toHaveProperty('fator_conversao_consumo');
  });
});

/**
 * Etapa 38 (RN-38.01 a RN-38.04) — "1 CX contém 12 UN": a unidade de compra vira frase.
 *
 * Origem: o André respondeu à D-35b que o sistema NÃO deve converter e que o time achou as
 * legendas confusas — "fator de conversão" é linguagem de sistema. A coluna e o Zod ficam; a
 * etapa muda só COMO a tela pergunta. O que este bloco prende:
 *
 *  - RN-38.01: nenhum texto da tela contém "fator" nem "conversão" (com e sem unidade de compra).
 *  - RN-38.02: rótulo "Como é comprado", opção vazia "— na própria unidade de medida (⟨UN⟩) —";
 *    escolher uma unidade mostra a frase com o número DENTRO (input inline com aria-label e
 *    data-testid) e a nota "O estoque conta sempre em ⟨UN⟩…". Sem unidade escolhida, nada disso
 *    aparece — nem a antiga "Só se aplica…".
 *  - RN-38.03: o payload não muda — a chave continua `fator_conversao_compra` e `unidade_compra`.
 *    O form manda o que o input tem (string, como a Etapa 35 já mandava); `numFromForm` no
 *    servidor coage. Por isso a asserção compara via Number(), não `toBe(12)` cru.
 *  - RN-38.04: sem o número, toast "Informe quantas ⟨UN⟩ há em 1 ⟨CX⟩" e nenhum POST.
 *
 * Controle positivo (vermelho antes da implementação): (a) falha porque o rótulo "Fator de
 * conversão" está na tela; (b)/(d)/(e) falham porque o input `material-qtd-por-compra` não existe.
 */
describe('MaterialAlmoxarifadoForm — RN-38: a unidade de compra vira frase, sem "fator"', () => {
  const textoDaTela = () => container.textContent;

  test('(a) RN-38.01: nenhum texto da tela diz "fator" ou "conversão", com e sem unidade de compra', async () => {
    await renderizarNovo();
    // Metade positiva: a seção e o campo renomeado estão lá.
    expect(textoDaTela()).toMatch(/Unidades e Custos/);
    expect(rotulos()).toContain('Como é comprado');
    expect(textoDaTela()).not.toMatch(/fator|convers/i);
    preencher(selectUnidadeCompra(), 'CX');
    expect(textoDaTela()).toMatch(/contém/);
    expect(textoDaTela()).not.toMatch(/fator|convers/i);
  });

  test('(b) RN-38.02: a opção vazia nomeia a unidade de medida e acompanha a troca dela', async () => {
    await renderizarNovo();
    const vazia = () => selectUnidadeCompra().querySelector('option[value=""]').textContent.trim();
    expect(selectUnidadeMedida().value).toBe('UN');
    expect(vazia()).toBe('— na própria unidade de medida (UN) —');
    preencher(selectUnidadeMedida(), 'M');
    expect(vazia()).toBe('— na própria unidade de medida (M) —');
    // Sem unidade de compra: nem frase, nem input, nem a antiga "Só se aplica".
    expect(inputQtdPorCompra()).toBeNull();
    expect(textoDaTela()).not.toMatch(/contém/);
    expect(textoDaTela()).not.toMatch(/Só se aplica/i);
  });

  test('(c) RN-38.02/03: escolher CX mostra "1 CX contém [ ] UN" e a nota; digitar 12 vai como fator_conversao_compra', async () => {
    await renderizarNovo();
    preencher(selectUnidadeCompra(), 'CX');
    const input = inputQtdPorCompra();
    expect(input).not.toBeNull();
    expect(input.getAttribute('aria-label')).toBe('Quantidade de UN em 1 CX');
    expect(textoDaTela()).toMatch(/1 CX contém/);
    expect(textoDaTela()).toMatch(/O estoque conta sempre em UN; este número é só informação para quem compra./);
    // A frase é montada com o que está escolhido, não texto fixo.
    preencher(selectUnidadeMedida(), 'M');
    preencher(selectUnidadeCompra(), 'ROLO');
    expect(textoDaTela()).toMatch(/1 ROLO contém/);
    expect(textoDaTela()).toMatch(/O estoque conta sempre em M;/);
    expect(inputQtdPorCompra().getAttribute('aria-label')).toBe('Quantidade de M em 1 ROLO');
    preencher(selectUnidadeMedida(), 'UN');
    preencher(selectUnidadeCompra(), 'CX');
    preencher(inputQtdPorCompra(), '12');
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    const payload = api.post.mock.calls[0][1];
    expect(payload.unidade_compra).toBe('CX');
    expect(Number(payload.fator_conversao_compra)).toBe(12);
    expect(payload).not.toHaveProperty('qtd_por_compra');
  });

  test('(d) RN-38.03: editar material com ROLO/50 mostra "1 ROLO contém [50] M"', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/79') return Promise.resolve({ data: MATERIAL_COM_CONSUMO });
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao(79);
    expect(selectUnidadeCompra().value).toBe('ROLO');
    expect(inputQtdPorCompra().value).toBe('50');
    expect(textoDaTela()).toMatch(/1 ROLO contém/);
    expect(textoDaTela()).toMatch(/O estoque conta sempre em M;/);
    expect(textoDaTela()).not.toMatch(/fator|convers/i);
    await submeter();
    expect(api.put).toHaveBeenCalledTimes(1);
    const payload = api.put.mock.calls[0][1];
    expect(payload.unidade_compra).toBe('ROLO');
    expect(Number(payload.fator_conversao_compra)).toBe(50);
  });

  test('(e) RN-38.04: CX sem número (vazio ou zero) → toast "Informe quantas UN há em 1 CX" e nenhum POST', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    preencher(selectUnidadeCompra(), 'CX');
    await submeter();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Informe quantas UN há em 1 CX');
    expect(toast.error.mock.calls.flat().join(' ')).not.toMatch(/fator|convers/i);
    toast.error.mockClear();
    preencher(inputQtdPorCompra(), '0');
    await submeter();
    expect(api.post).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Informe quantas UN há em 1 CX');
    // Controle: com o número, o POST sai e a mensagem não aparece.
    toast.error.mockClear();
    preencher(inputQtdPorCompra(), '12');
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('MaterialAlmoxarifadoForm — RN-35.03: a classe ABC tem legenda', () => {
  test('(f) a legenda traz A, B e C e diz que é classificação manual', async () => {
    await renderizarNovo();
    const legenda = container.querySelector('.almox-legenda-abc');
    expect(legenda).not.toBeNull();
    const texto = legenda.textContent;
    expect(texto).toMatch(/A —/);
    expect(texto).toMatch(/B —/);
    expect(texto).toMatch(/C —/);
    expect(texto).toMatch(/classificação manual/i);
    // A constante exportada é a MESMA que a tela mostra (e a que o manual cita).
    expect(Object.keys(LEGENDA_ABC)).toEqual(['A', 'B', 'C']);
    expect(texto).toContain(LEGENDA_ABC.A);
    expect(texto).toContain(LEGENDA_ABC.B);
    expect(texto).toContain(LEGENDA_ABC.C);
    // O select continua lá, com as três classes.
    const select = campoPorRotulo(/^Classe ABC$/).querySelector('select');
    expect([...select.querySelectorAll('option')].map((o) => o.value)).toEqual(['', 'A', 'B', 'C']);
  });
});

/**
 * Etapa 37 (RN-37.07) — `/almoxarifado/materiais/novo?familia_id=R&subfamilia_id=S` abre o form
 * com família R E subfamília S selecionadas. É o link "Adicionar item" da subfamília (aba
 * Famílias, T2); até aqui o form só lia `?familia_id`, e o material nascia sem subfamília.
 *
 * A metade perigosa é "S fora de R → ignorada": a exibição do <select> JÁ parece certa hoje
 * (mostra "— nenhuma —" porque S não está nas opções), mas o state guardaria S e o submit
 * mandaria `subfamilia_id: 8` → 400 "Subfamília inválida". Por isso as asserções são no PAYLOAD,
 * não no que o select exibe — a exibição aprovaria a implementação errada.
 */
const selectSubfamilia = () => campoPorRotulo(/^Subfamília$/).querySelector('select');

describe('MaterialAlmoxarifadoForm — RN-37.07: ?subfamilia_id na URL', () => {
  test('(i) ?familia_id=5&subfamilia_id=6 (sub da raiz) → select mostra 6 e o POST manda subfamilia_id: 6', async () => {
    await renderizarNovo('?familia_id=5&subfamilia_id=6');
    // Metade positiva: a sub da raiz é opção do select e está selecionada.
    expect([...selectSubfamilia().options].map((o) => o.value)).toContain('6');
    expect(selectSubfamilia().value).toBe('6');
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    expect(payload.familia_id).toBe(5);
    expect(payload.subfamilia_id).toBe(6);
  });

  test('(ii) ?familia_id=5&subfamilia_id=8 (sub de OUTRA raiz) → o POST manda subfamilia_id: null, sem erro', async () => {
    await renderizarNovo('?familia_id=5&subfamilia_id=8');
    // A sub 8 não é filha de 5: nem aparece como opção...
    expect([...selectSubfamilia().options].map((o) => o.value)).not.toContain('8');
    await preencherObrigatorios();
    await submeter();
    // ...e, o que importa, NÃO vai no payload (hoje iria: o state guarda o que veio da URL).
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    expect(payload.familia_id).toBe(5);
    expect(payload.subfamilia_id).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  test('(iii) [não-regressão] só ?familia_id=5 → subfamilia_id: null e a sub continua escolhível', async () => {
    await renderizarNovo();
    expect(selectSubfamilia().value).toBe('');
    expect([...selectSubfamilia().options].map((o) => o.value)).toContain('6');
    await preencherObrigatorios();
    await submeter();
    expect(api.post.mock.calls[0][1].subfamilia_id).toBeNull();
  });
});

describe('MaterialAlmoxarifadoForm — revisão da Etapa 37 (F1): subfamília em EDIÇÃO', () => {
  const MATERIAL_COM_SUB_ATIVA = { ...MATERIAL_DO_CLIENTE, id: 80, familia_id: 5, subfamilia_id: 6 };
  const MATERIAL_COM_SUB_INATIVA = { ...MATERIAL_DO_CLIENTE, id: 81, familia_id: 5, subfamilia_id: 9 };
  const mockComMateriais = () => {
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM, CLIENTE_DOIS] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/80') return Promise.resolve({ data: MATERIAL_COM_SUB_ATIVA });
      if (url === '/almoxarifado/materiais/81') return Promise.resolve({ data: MATERIAL_COM_SUB_INATIVA });
      return Promise.resolve({ data: [] });
    });
  };
  const selectSub = () => [...container.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.textContent === '— nenhuma —'));

  test('sub ATIVA (6): o select mostra 6 e o PUT preserva subfamilia_id 6 (fecha a sabotagem iv da revisão)', async () => {
    mockComMateriais();
    await renderizarEdicao(80);
    expect(selectSub().value).toBe('6');
    expect(selectSub().disabled).toBe(false);
    await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperarEfeitos();
    expect(api.put).toHaveBeenCalled();
    expect(api.put.mock.calls[0][1].subfamilia_id).toBe(6);
  });

  test('sub INATIVADA depois (9, fora da lista): o select diz "(subfamília inativa)", fica habilitado e o PUT preserva 9', async () => {
    mockComMateriais();
    await renderizarEdicao(81);
    const sel = selectSub();
    expect(sel.value).toBe('9');
    expect(sel.disabled).toBe(false);
    expect([...sel.options].some((o) => /subfamília inativa/.test(o.textContent))).toBe(true);
    expect(container.textContent).not.toMatch(/não tem subfamílias cadastradas/);
    await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperarEfeitos();
    expect(api.put).toHaveBeenCalled();
    expect(api.put.mock.calls[0][1].subfamilia_id).toBe(9);
  });

  test('sub inativada: o usuário consegue LIMPAR (— nenhuma —) e o PUT manda null', async () => {
    mockComMateriais();
    await renderizarEdicao(81);
    const sel = selectSub();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(sel, '');
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => { container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    await esperarEfeitos();
    expect(api.put.mock.calls[0][1].subfamilia_id).toBeNull();
  });
});

describe('MaterialAlmoxarifadoForm — revisão da Etapa 38 (número órfão, própria unidade, obrigatório)', () => {
  test('voltar "Como é comprado" para a própria unidade depois de digitar 12 → o POST manda fator_conversao_compra null (não 12 órfão)', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    preencher(selectUnidadeCompra(), 'CX');
    preencher(inputQtdPorCompra(), '12');
    preencher(selectUnidadeCompra(), '');
    expect(inputQtdPorCompra()).toBeNull();
    await submeter();
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    expect(payload.unidade_compra).toBe('');
    expect(payload.fator_conversao_compra).toBeNull();
  });

  test('o select "Como é comprado" não oferece a própria unidade de medida', async () => {
    await renderizarNovo();
    preencher(selectUnidadeMedida(), 'M');
    const opcoes = [...selectUnidadeCompra().options].map((o) => o.value);
    expect(opcoes).not.toContain('M');
    expect(opcoes).toContain('CX');
  });

  test('o número da frase é marcado como obrigatório (aria-required) e a nota diz "Obrigatório"', async () => {
    await renderizarNovo();
    preencher(selectUnidadeCompra(), 'CX');
    expect(inputQtdPorCompra().getAttribute('aria-required')).toBe('true');
    expect(container.textContent).toMatch(/Obrigatório\. O estoque conta sempre em/);
  });
});

/**
 * Etapa 86 (RN-86.04): a falha da foto mostra o motivo do servidor. Antes o `catch` ignorava o
 * erro e dizia sempre "Foto não pôde ser salva, mas o material foi criado" — e o servidor nem
 * mandava JSON nessas rotas (500 HTML do finalhandler). Agora manda 413 "Arquivo grande demais
 * (máximo 10 MB)" / 400 do filtro, e a tela precisa repassar.
 */
describe('MaterialAlmoxarifadoForm — Etapa 86: falha da foto mostra a mensagem do servidor', () => {
  // O `files` do jsdom e somente-leitura e `value = ''` nao o esvazia; aqui o input se comporta
  // como o do navegador: atribuir '' ao value LIMPA a lista (e o que o form faz para nao reenviar).
  async function escolherFoto() {
    const input = container.querySelector('input[type="file"]');
    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'grande.png', { type: 'image/png' });
    let arquivos = [arquivo];
    Object.defineProperty(input, 'files', { get: () => arquivos, configurable: true });
    Object.defineProperty(input, 'value', {
      get: () => (arquivos.length ? 'C:\\fakepath\\grande.png' : ''),
      set: (v) => { if (v === '') arquivos = []; },
      configurable: true,
    });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    await esperarEfeitos();
    // o FileReader do preview termina em outra volta do loop
    await esperarEfeitos();
    return input;
  }

  const fotoRecusada413 = (url) => (url.endsWith('/foto')
    ? Promise.reject({ response: { status: 413, data: { error: 'Arquivo grande demais (máximo 10 MB)' } } })
    : Promise.resolve({ data: { id: 99 } }));
  const chamadasFoto = () => api.post.mock.calls.filter(([url]) => url.endsWith('/foto'));

  test('EDIÇÃO, 413 JSON → "Foto não pôde ser salva: <motivo>", sem dizer que o material foi criado', async () => {
    api.post.mockImplementation(fotoRecusada413);
    await renderizarEdicao(77);
    await escolherFoto();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/77/foto', expect.any(FormData), expect.anything());
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Foto não pôde ser salva: Arquivo grande demais (máximo 10 MB)');
  });

  test('EDIÇÃO, corpo que não é JSON (HTML de proxy) → "Foto não pôde ser salva", sem lixo', async () => {
    api.post.mockImplementation((url) => (url.endsWith('/foto')
      ? Promise.reject({ response: { status: 502, data: '<html><body>Bad Gateway</body></html>' } })
      : Promise.resolve({ data: { id: 99 } })));
    await renderizarEdicao(77);
    await escolherFoto();
    expect(toast.error).toHaveBeenCalledWith('Foto não pôde ser salva');
  });

  const FOTO_ANTIGA = 'https://cdn.exemplo/foto-antiga.png';
  const srcPreview = () => container.querySelector('img.almox-foto-preview').getAttribute('src');
  async function renderizarEdicaoComFoto() {
    const getPadrao = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/materiais/80'
      ? Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, id: 80, foto: FOTO_ANTIGA } })
      : getPadrao(url)));
    await renderizarEdicao(80);
    expect(srcPreview()).toBe(FOTO_ANTIGA);
  }

  test('EDIÇÃO, upload recusado DEPOIS de o preview local pintar → o preview volta para a foto ANTERIOR', async () => {
    // A ordem real: ler o arquivo local e mais rapido que o upload. O preview pinta a foto nova
    // (data:) e SO DEPOIS o servidor recusa — a tela tem de desfazer.
    let recusar;
    api.post.mockImplementation((url) => (url.endsWith('/foto')
      ? new Promise((resolve, reject) => { recusar = reject; })
      : Promise.resolve({ data: { id: 99 } })));
    await renderizarEdicaoComFoto();
    await escolherFoto();
    expect(srcPreview()).toMatch(/^data:/);
    await act(async () => { recusar({ response: { status: 413, data: { error: 'Arquivo grande demais (máximo 10 MB)' } } }); });
    await esperarEfeitos();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(srcPreview()).toBe(FOTO_ANTIGA);
  });

  test('EDIÇÃO, upload recusado ANTES de o FileReader terminar → o FileReader atrasado não repinta a recusada', async () => {
    api.post.mockImplementation(fotoRecusada413);
    await renderizarEdicaoComFoto();
    await escolherFoto();
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(srcPreview()).toBe(FOTO_ANTIGA);
  });

  test('EDIÇÃO, foto recusada → o input é limpo e o "Salvar" NÃO reenvia a foto (sem segundo toast)', async () => {
    api.post.mockImplementation(fotoRecusada413);
    await renderizarEdicao(77);
    const input = await escolherFoto();
    expect(input.files.length).toBe(0);
    await submeter();
    await esperarEfeitos();
    expect(api.put).toHaveBeenCalled();
    expect(chamadasFoto()).toHaveLength(1);
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  test('CADASTRO, foto recusada depois de criar → mantém "mas o material foi criado: <motivo>"', async () => {
    api.post.mockImplementation(fotoRecusada413);
    await renderizarNovo();
    await preencherObrigatorios();
    await escolherFoto();
    expect(chamadasFoto()).toHaveLength(0); // no cadastro a foto so sobe depois do POST do material
    await submeter();
    await esperarEfeitos();
    expect(api.post).toHaveBeenCalledWith('/almoxarifado/materiais/99/foto', expect.any(FormData), expect.anything());
    expect(toast.error).toHaveBeenCalledWith('Foto não pôde ser salva, mas o material foi criado: Arquivo grande demais (máximo 10 MB)');
  });
});

/**
 * Etapa 100 (G10, RN-100.06b) — material LEGADO gravado pela API com a subfamília no `familia_id`.
 * O servidor passou a recusar subfamília como família em valor NOVO; o legado continua editável,
 * mas o select de família ficava travado na edição e ninguém o corrigia pela tela.
 */
describe('MaterialAlmoxarifadoForm — RN-100.06b: legado com subfamília no lugar da família', () => {
  const selectFamilia = () => campoPorRotulo(/^Família/).querySelector('select');
  const LEGADO = { ...MATERIAL_DO_CLIENTE, id: 82, familia_id: 6, subfamilia_id: null };
  const mockCom = (material) => {
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM, CLIENTE_DOIS] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === `/almoxarifado/materiais/${material.id}`) return Promise.resolve({ data: material });
      return Promise.resolve({ data: [] });
    });
  };

  test('(a) o select destrava, a nota orienta, e escolher a raiz + a sub manda familia_id 5 e subfamilia_id 6', async () => {
    mockCom(LEGADO);
    await renderizarEdicao(82);
    expect(selectFamilia().disabled).toBe(false);
    expect(container.querySelector('[data-testid="aviso-familia-legada"]').textContent)
      .toBe('Este material está gravado com uma subfamília no lugar da família — escolha a família principal e depois a subfamília.');
    expect(container.textContent).not.toContain('A família não pode ser alterada após o cadastro.');
    preencher(selectFamilia(), '5');
    preencher(selectSubfamilia(), '6');
    // Escolhida a raiz, o select NÃO volta a travar no meio da correção.
    expect(selectFamilia().disabled).toBe(false);
    await submeter();
    expect(api.put).toHaveBeenCalled();
    const payload = api.put.mock.calls[0][1];
    expect(payload.familia_id).toBe(5);
    expect(payload.subfamilia_id).toBe(6);
  });

  test('(b) [não-regressão] material no padrão (família raiz) continua com o select travado e a nota antiga', async () => {
    mockCom({ ...MATERIAL_DO_CLIENTE, id: 83, familia_id: 5 });
    await renderizarEdicao(83);
    expect(selectFamilia().disabled).toBe(true);
    expect(container.textContent).toContain('A família não pode ser alterada após o cadastro.');
    expect(container.querySelector('[data-testid="aviso-familia-legada"]')).toBeNull();
  });
});

describe('MaterialAlmoxarifadoForm — Etapa 110 (RN-11): o aviso do saldo inicial', () => {
  const aviso = () => container.querySelector('[data-testid="aviso-saldo-inicial"]');
  const marcar = (rotulo) => {
    const campo = [...container.querySelectorAll('label.almox-checkbox-field')].find((l) => l.textContent.includes(rotulo));
    if (!campo) throw new Error('checkbox nao encontrado: ' + rotulo);
    act(() => { campo.querySelector('input[type="checkbox"]').click(); });
  };

  test('a frase e a do contrato', () => {
    expect(AVISO_SALDO_INICIAL).toBe('Material com lote, série, inspeção ou de cliente nasce com saldo 0 — a entrada é lançada depois, em Movimentações ou pelo Recebimento.');
  });

  test.each([['Controle por lote'], ['Controle por número de série'], ['Requer inspeção']])(
    'cadastro novo: marcar "%s" mostra a frase; desmarcar tira', async (rotulo) => {
      await renderizarNovo();
      expect(container.textContent).toContain('Saldo Inicial');
      expect(aviso()).toBeNull();
      marcar(rotulo);
      expect(aviso()).not.toBeNull();
      expect(aviso().textContent).toBe(AVISO_SALDO_INICIAL);
      marcar(rotulo);
      expect(aviso()).toBeNull();
    });

  test('cadastro novo: escolher um cliente como dono mostra a frase; voltar para GMP tira', async () => {
    await renderizarNovo();
    expect(aviso()).toBeNull();
    preencher(proprietario(), '2');
    expect(aviso().textContent).toBe(AVISO_SALDO_INICIAL);
    preencher(proprietario(), '');
    expect(aviso()).toBeNull();
  });

  test('controle de validade nao mostra a frase (o servidor nao recusa)', async () => {
    await renderizarNovo();
    marcar('Controle de validade');
    expect(aviso()).toBeNull();
  });

  test('edicao de material de cliente: sem a frase (o saldo nao se digita na edicao)', async () => {
    await renderizarEdicao();
    expect(container.textContent).toContain('Quantidade Atual');
    expect(proprietario().value).toBe('1');
    expect(aviso()).toBeNull();
  });

  test('a recusa do servidor (400 E2) aparece no toast e o formulario fica', async () => {
    const E2 = 'O material CHP-100 não pode nascer com saldo inicial: tem controle por lote. Cadastre com saldo 0 e lance a entrada depois — em Movimentações (Entrada, com o lote e as séries) ou pelo Recebimento (inspeção e material de cliente).';
    api.post.mockRejectedValueOnce({ response: { status: 400, data: { error: E2 } } });
    await renderizarNovo();
    await preencherObrigatorios();
    marcar('Controle por lote');
    await submeter();
    expect(toast.error).toHaveBeenCalledWith(E2);
    expect(toast.success).not.toHaveBeenCalled();
  });
});

/**
 * Etapa 116 (C233, RN-06) — o PUT leva `controles_lidos`, os controles DE QUANDO O MATERIAL FOI CARREGADO. O servidor
 * compara com o gravado e recusa (409) o salvar que desfaria o controle mudado por outra pessoa enquanto o formulario
 * estava aberto. O teste prende que a fonte e o carregado, nao o state atual: marcar o lote antes de salvar nao muda o lido.
 */
describe('MaterialAlmoxarifadoForm — RN-06 (Etapa 116): o PUT diz os controles que leu', () => {
  const caixa = (rotulo) => [...container.querySelectorAll('label.almox-checkbox-field')]
    .find((l) => l.textContent.trim() === rotulo).querySelector('input');
  const marcar = (input) => act(() => { input.click(); });

  test('abre com lote 0 e serie 0, marca o lote e salva: controle_lote true e controles_lidos com os dois false', async () => {
    await renderizarEdicao();
    expect(caixa('Controle por lote').checked).toBe(false);
    marcar(caixa('Controle por lote'));
    expect(caixa('Controle por lote').checked).toBe(true);
    await submeter();
    const payload = api.put.mock.calls[0][1];
    expect(payload.controle_lote).toBe(true);
    expect(payload.controles_lidos).toEqual({ controle_lote: false, controle_serie: false });
  });

  test('abre com a serie ligada: controles_lidos.controle_serie true, mesmo desmarcando antes de salvar', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url.startsWith('/almoxarifado/materiais/')) {
        return Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, controle_serie: 1, controle_lote: 0 } });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao();
    expect(caixa('Controle por número de série').checked).toBe(true);
    marcar(caixa('Controle por número de série'));
    await submeter();
    const payload = api.put.mock.calls[0][1];
    expect(payload.controle_serie).toBe(false);
    expect(payload.controles_lidos).toEqual({ controle_lote: false, controle_serie: true });
  });

  test('(Fase 5, C6) abre com o lote ligado: controles_lidos.controle_lote true', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url.startsWith('/almoxarifado/materiais/')) {
        return Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, controle_lote: 1, controle_serie: 0 } });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao();
    await submeter();
    expect(api.put.mock.calls[0][1].controles_lidos).toEqual({ controle_lote: true, controle_serie: false });
  });

  test('(Fase 5, C5/R7) trocar de material sem desmontar a tela: o PUT leva os lidos do material NOVO', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/78') {
        return Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, id: 78, codigo: 'CHP-078', controle_serie: 1 } });
      }
      if (url.startsWith('/almoxarifado/materiais/')) return Promise.resolve({ data: MATERIAL_DO_CLIENTE });
      return Promise.resolve({ data: [] });
    });
    let navegar;
    function Navegador() { navegar = useNavigate(); return null; }
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/materiais/77/editar']}>
          <Navegador />
          <Routes><Route path="/almoxarifado/materiais/:id/editar" element={<MaterialAlmoxarifadoForm />} /></Routes>
        </MemoryRouter>,
      );
    });
    await esperarEfeitos();
    await act(async () => { navegar('/almoxarifado/materiais/78/editar'); });
    await esperarEfeitos();
    expect(caixa('Controle por número de série').checked).toBe(true);
    await submeter();
    expect(api.put.mock.calls[0][0]).toBe('/almoxarifado/materiais/78');
    expect(api.put.mock.calls[0][1].controles_lidos).toEqual({ controle_lote: false, controle_serie: true });
  });

  test('cadastro novo (POST) nao leva controles_lidos', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('controles_lidos');
    expect(api.post.mock.calls[0][1].codigo).toBe('CHP-100');
  });

  test('o 409 do servidor aparece com a literal e o formulario continua aberto', async () => {
    const E1 = 'O controle por número de série do material CHP-002 foi ligado por outra pessoa depois que você abriu o '
      + 'cadastro — salvar desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo.';
    api.put.mockRejectedValueOnce({ response: { status: 409, data: { error: E1 } } });
    await renderizarEdicao();
    await submeter();
    await esperarEfeitos();
    expect(toast.error).toHaveBeenCalledWith(E1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector('form')).not.toBeNull();
  });
});

/**
 * Etapa 124 (D (123), RN-07) — o PUT leva `familia_lida`, a família e a subfamília DE QUANDO O MATERIAL FOI CARREGADO. O
 * servidor recusa (409) o salvar que desfaria a mudança feita por outra pessoa depois que o formulário abriu. A fonte é o
 * carregado, não o state: trocar a subfamília no select antes de salvar não muda o lido.
 */
describe('MaterialAlmoxarifadoForm — RN-07 (Etapa 124): o PUT diz a família que leu', () => {
  const OUTRA_SUB = { id: 10, codigo: 'CHP-GRS', nome: 'Chapas grossas', parent_id: 5, ativo: 1 };
  const COM_SUB = { ...MATERIAL_DO_CLIENTE, id: 80, familia_id: 5, subfamilia_id: 6 };
  const SEM_SUB = { ...MATERIAL_DO_CLIENTE, id: 82, familia_id: 5, subfamilia_id: null };
  const selectSub = () => [...container.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.textContent === '— nenhuma —'));
  const mock = () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [...FAMILIAS, OUTRA_SUB] });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/80') return Promise.resolve({ data: COM_SUB });
      if (url === '/almoxarifado/materiais/82') return Promise.resolve({ data: SEM_SUB });
      if (url.startsWith('/almoxarifado/materiais/')) return Promise.resolve({ data: MATERIAL_DO_CLIENTE });
      return Promise.resolve({ data: [] });
    });
  };

  test('abre com 5/6, troca a subfamília para 10 e salva: subfamilia_id 10 e familia_lida {5, 6}', async () => {
    mock();
    await renderizarEdicao(80);
    expect(selectSub().value).toBe('6');
    preencher(selectSub(), '10');
    expect(selectSub().value).toBe('10');
    await submeter();
    const payload = api.put.mock.calls[0][1];
    expect(payload.subfamilia_id).toBe(10);
    expect(payload.familia_lida).toEqual({ familia_id: 5, subfamilia_id: 6 });
  });

  test('abre sem subfamília: familia_lida {5, null} (null, não string vazia)', async () => {
    mock();
    await renderizarEdicao(82);
    await submeter();
    expect(api.put.mock.calls[0][1].familia_lida).toEqual({ familia_id: 5, subfamilia_id: null });
  });

  test('trocar de material sem desmontar a tela: o PUT leva o par do material NOVO', async () => {
    mock();
    let navegar;
    function Navegador() { navegar = useNavigate(); return null; }
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/materiais/80/editar']}>
          <Navegador />
          <Routes><Route path="/almoxarifado/materiais/:id/editar" element={<MaterialAlmoxarifadoForm />} /></Routes>
        </MemoryRouter>,
      );
    });
    await esperarEfeitos();
    await act(async () => { navegar('/almoxarifado/materiais/82/editar'); });
    await esperarEfeitos();
    await submeter();
    expect(api.put.mock.calls[0][0]).toBe('/almoxarifado/materiais/82');
    expect(api.put.mock.calls[0][1].familia_lida).toEqual({ familia_id: 5, subfamilia_id: null });
  });

  test('cadastro novo (POST) não leva familia_lida', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('familia_lida');
    expect(api.post.mock.calls[0][1].codigo).toBe('CHP-100');
  });

  test('o 409 da subfamília mudada aparece com a literal e o formulário continua aberto', async () => {
    const E1S = 'A subfamília do material CHP-002 foi mudada por outra pessoa depois que você abriu o cadastro — salvar '
      + 'desfaria essa mudança, e nada foi gravado. Recarregue o material e salve de novo.';
    mock();
    api.put.mockRejectedValueOnce({ response: { status: 409, data: { error: E1S } } });
    await renderizarEdicao(80);
    await submeter();
    await esperarEfeitos();
    expect(toast.error).toHaveBeenCalledWith(E1S);
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector('form')).not.toBeNull();
  });
});

/**
 * Etapa 125 (D (124), RN-08) — o PUT leva `campos_lidos`, os outros campos DE QUANDO O MATERIAL FOI CARREGADO, crus (como o GET
 * devolveu). O servidor recusa (409) o salvar que desfaria um campo que outra pessoa mudou depois que o formulário abriu. A lista
 * é o contrato congelado do plano — escrita aqui por extenso, para a lista da tela não mudar sozinha.
 */
describe('MaterialAlmoxarifadoForm — RN-08 (Etapa 125): o PUT diz os campos que leu', () => {
  const CONTRATO = ['codigo', 'nome', 'descricao', 'descricao_tecnica', 'categoria', 'tipo_material', 'material_critico',
    'proprietario_cliente_id', 'fabricante', 'codigo_fabricante', 'marca', 'modelo', 'norma', 'material_construtivo',
    'peso_unitario', 'dimensoes', 'ncm', 'aplicacao', 'especificacoes', 'observacoes', 'unidade', 'quantidade_minima',
    'quantidade_maxima', 'ponto_reposicao', 'lote_economico', 'localizacao_padrao_id', 'controle_validade', 'controle_corrida',
    'controle_certificado', 'requer_inspecao', 'requer_foto', 'classe_abc', 'custo_unitario', 'unidade_compra',
    'fator_conversao_compra', 'fornecedor_principal', 'codigo_fornecedor',
    // Etapa 178 (I4): o CA do EPI
    'ca_numero', 'ca_validade',
    // Etapa 323 (RN-323.01): o IPI do cadastro
    'ipi_percentual',
    // Etapa 361 (RN-361.01): os dias de uso do EPI
    'epi_dias_uso'];
  // Material com legado: unidade null, marca null, número 0, custo decimal, caixa 1. `ncm` ausente no GET (vai null — Fase 2, M7).
  const CARREGADO = { ...MATERIAL_DO_CLIENTE, id: 90, unidade: null, marca: null, quantidade_minima: 0, custo_unitario: 12.5,
    material_critico: 1, classe_abc: null, localizacao_padrao_id: null };
  const OUTRO = { ...MATERIAL_DO_CLIENTE, id: 91, codigo: 'CHP-091', nome: 'Outro material', marca: 'Marca 91' };
  const inputNome = () => [...container.querySelectorAll('.almox-field')]
    .find((f) => f.textContent.startsWith('Nome do Material')).querySelector('input');
  const mock = () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/90') return Promise.resolve({ data: CARREGADO });
      if (url === '/almoxarifado/materiais/91') return Promise.resolve({ data: OUTRO });
      if (url.startsWith('/almoxarifado/materiais/')) return Promise.resolve({ data: MATERIAL_DO_CLIENTE });
      return Promise.resolve({ data: [] });
    });
  };

  test('a lista exportada é a do contrato, na ordem', () => {
    expect(CAMPOS_LIDOS).toEqual(CONTRATO);
  });

  test('abre, renomeia e salva: campos_lidos com as 40 chaves, os valores crus do carregado (não o que foi digitado)', async () => {
    mock();
    await renderizarEdicao(90);
    preencher(inputNome(), 'Nome digitado');
    await submeter();
    const payload = api.put.mock.calls[0][1];
    expect(payload.nome).toBe('Nome digitado');
    expect(Object.keys(payload.campos_lidos)).toEqual(CONTRATO);
    expect(payload.campos_lidos.nome).toBe(CARREGADO.nome);
    expect(payload.campos_lidos.unidade).toBeNull();
    expect(payload.unidade).toBe('UN');
    expect(payload.campos_lidos.marca).toBeNull();
    expect(payload.campos_lidos.quantidade_minima).toBe(0);
    expect(payload.campos_lidos.custo_unitario).toBe(12.5);
    expect(payload.campos_lidos.material_critico).toBe(1);
    expect(payload.campos_lidos.proprietario_cliente_id).toBe(1);
    expect(payload.campos_lidos.ncm).toBeNull();
  });

  test('trocar de material sem desmontar a tela: o PUT leva os campos do material NOVO', async () => {
    mock();
    let navegar;
    function Navegador() { navegar = useNavigate(); return null; }
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/materiais/90/editar']}>
          <Navegador />
          <Routes><Route path="/almoxarifado/materiais/:id/editar" element={<MaterialAlmoxarifadoForm />} /></Routes>
        </MemoryRouter>,
      );
    });
    await esperarEfeitos();
    await act(async () => { navegar('/almoxarifado/materiais/91/editar'); });
    await esperarEfeitos();
    await submeter();
    expect(api.put.mock.calls[0][0]).toBe('/almoxarifado/materiais/91');
    expect(api.put.mock.calls[0][1].campos_lidos.nome).toBe('Outro material');
    expect(api.put.mock.calls[0][1].campos_lidos.marca).toBe('Marca 91');
  });

  test('cadastro novo (POST) não leva campos_lidos', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('campos_lidos');
    expect(api.post.mock.calls[0][1].codigo).toBe('CHP-100');
  });

  test('o 409 dos campos mudados aparece com a literal e o formulário continua aberto', async () => {
    const E1 = 'Os campos "Unidade de Medida" e "Estoque Mínimo" do material CHP-002 foram mudados por outra pessoa depois que '
      + 'você abriu o cadastro — salvar desfaria essas mudanças, e nada foi gravado. Recarregue o material e salve de novo.';
    mock();
    api.put.mockRejectedValueOnce({ response: { status: 409, data: { error: E1 } } });
    await renderizarEdicao(90);
    await submeter();
    await esperarEfeitos();
    expect(toast.error).toHaveBeenCalledWith(E1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(container.querySelector('form')).not.toBeNull();
  });
});

// Etapa 156 (RN-156.02, C366, Fase 2 I3): a lista de clientes recusada diz o motivo sob o Proprietario, e o dono atual que nao esta na lista
// aparece como a opcao dele, marcada — antes o select mostrava "GMP (estoque próprio)" e o PUT mandava o dono escondido (e escolher GMP nao
// mudava nada na tela, porque ela ja "dizia" GMP).
describe('[RN-156.02] o Proprietario com a lista de clientes recusada', () => {
  const MATERIAL_DO_CLIENTE_7 = { ...MATERIAL_DO_CLIENTE, id: 79, proprietario_cliente_id: 7 };
  const comClientes = (respostaDeClientes) => {
    const original = api.get.getMockImplementation();
    api.get.mockImplementation((url, ...resto) => {
      if (url === '/clientes') return respostaDeClientes();
      if (url === '/almoxarifado/materiais/79') return Promise.resolve({ data: MATERIAL_DO_CLIENTE_7 });
      return original(url, ...resto);
    });
  };
  const opcoes = () => [...proprietario().querySelectorAll('option')].map((o) => o.textContent);

  test('editar o material do cliente 7 com /clientes recusada: "Cliente #7 — fora da lista" marcada e o aviso; GMP manda null', async () => {
    comClientes(() => Promise.reject(recusa403()));
    await renderizarEdicao(79);
    expect(proprietario().value).toBe('7');
    expect(proprietario().selectedOptions[0].textContent).toBe('Cliente #7 — fora da lista');
    expect(opcoes()).toEqual(['GMP (estoque próprio)', 'Cliente #7 — fora da lista']);
    expect(avisoDoProprietario()?.textContent).toBe(FRASE_CLIENTES_403);
    preencher(proprietario(), '');
    expect(opcoes()).toEqual(['GMP (estoque próprio)']);
    await submeter();
    expect(api.put).toHaveBeenCalled();
    expect(api.put.mock.calls[0][1].proprietario_cliente_id).toBeNull();
  });

  test('mantido o dono fora da lista, o PUT manda o 7 (o que a tela mostra e o que grava)', async () => {
    comClientes(() => Promise.reject(recusa403()));
    await renderizarEdicao(79);
    await submeter();
    expect(api.put.mock.calls[0][1].proprietario_cliente_id).toBe(7);
  });

  test('a falha que nao e 403 (o banco ocupado depois das repeticoes: um Error sem response) diz "Nao foi possivel carregar"', async () => {
    comClientes(() => Promise.reject(new Error('Banco de dados não está disponível. Tente recarregar a página.')));
    await renderizarNovo();
    expect(avisoDoProprietario()?.textContent)
      .toBe('Não foi possível carregar a lista de clientes. Recarregue a página para tentar de novo.');
    expect(opcoes()).toEqual(['GMP (estoque próprio)']);
  });

  test('com a lista carregada: nenhum aviso, e o dono que esta na lista nao ganha a opcao "fora da lista"', async () => {
    await renderizarEdicao();
    expect(proprietario().value).toBe('1');
    expect(avisoDoProprietario()).toBeNull();
    expect(opcoes()).toEqual(['GMP (estoque próprio)', 'Cliente Alfa LTDA', 'Cliente Beta SA']);
  });
});

/**
 * Etapa 178 (T2, contrato I4) — o cadastro do material edita o CA do EPI: `ca_numero` e `ca_validade` (date). Vazio vai `null`
 * explicito: '' no PUT caia no "ausente" da coercao e preservaria o CA antigo — limpar o CA nao funcionaria, em silencio.
 */
describe('MaterialAlmoxarifadoForm — Etapa 178: Nº do CA e Validade do CA', () => {
  const caNumero = () => container.querySelector('#material-ca-numero');
  const caValidade = () => container.querySelector('#material-ca-validade');
  // Etapa 238 (RN-238.02): os campos do CA so aparecem para material EPI — estes cenarios escolhem o tipo EPI do cadastro.
  beforeEach(() => {
    const base = api.get.getMockImplementation();
    api.get.mockImplementation((url) => (url === '/almoxarifado/tipos-material'
      ? Promise.resolve({ data: [{ id: 2, nome: 'EPI', ativo: 1, is_epi: 1 }] }) : base(url)));
  });

  test('cadastro novo: os dois campos existem, o de validade e date, e o POST leva o que foi digitado', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    preencher(container.querySelector('#material-tipo-material'), 'EPI');
    expect(caValidade().type).toBe('date');
    preencher(caNumero(), ' 12345 ');
    preencher(caValidade(), '2027-03-31');
    await submeter();
    expect(api.post.mock.calls[0][1].ca_numero).toBe('12345');
    expect(api.post.mock.calls[0][1].ca_validade).toBe('2027-03-31');
  });

  test('cadastro novo sem CA: os dois vao null (nunca string vazia)', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post.mock.calls[0][1].ca_numero).toBeNull();
    expect(api.post.mock.calls[0][1].ca_validade).toBeNull();
  });

  test('edicao: carrega o CA gravado e apagar os dois manda null no PUT', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url.startsWith('/almoxarifado/materiais/')) {
        return Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, tipo_material: 'EPI', ca_numero: '998877', ca_validade: '2026-12-31' } });
      }
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao(77);
    expect(caNumero().value).toBe('998877');
    expect(caValidade().value).toBe('2026-12-31');
    preencher(caNumero(), '');
    preencher(caValidade(), '');
    await submeter();
    expect(api.put.mock.calls[0][1].ca_numero).toBeNull();
    expect(api.put.mock.calls[0][1].ca_validade).toBeNull();
  });
});

describe('MaterialAlmoxarifadoForm — Etapa 323: IPI do cadastro', () => {
  const ipi = () => container.querySelector('[data-testid="material-ipi"]');
  const comMaterial = (extra) => {
    api.get.mockImplementation((url) => {
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: FAMILIAS });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url.startsWith('/almoxarifado/materiais/')) return Promise.resolve({ data: { ...MATERIAL_DO_CLIENTE, ...extra } });
      return Promise.resolve({ data: [] });
    });
  };

  test('(323g) cadastro novo: o campo IPI (%) existe ao lado do NCM, e o POST leva o digitado; vazio vai null', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    const rotulo = ipi().closest('.almox-field').querySelector('.almox-label').textContent;
    expect(rotulo).toBe('IPI (%)');
    expect(ipi().closest('.almox-field').previousElementSibling.querySelector('.almox-label').textContent).toBe('NCM');
    preencher(ipi(), '6.5');
    await submeter();
    expect(api.post.mock.calls[0][1].ipi_percentual).toBe('6.5');
  });

  test('(323g2) cadastro novo sem IPI: vai null', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post.mock.calls[0][1].ipi_percentual).toBeNull();
  });

  test('(323h) edicao: carrega o IPI gravado (0 inclusive) e apagar manda null no PUT (nunca string vazia)', async () => {
    comMaterial({ ipi_percentual: 0 });
    await renderizarEdicao(77);
    expect(ipi().value).toBe('0');
    preencher(ipi(), '');
    await submeter();
    expect(api.put.mock.calls[0][1].ipi_percentual).toBeNull();
    expect(api.put.mock.calls[0][1].campos_lidos.ipi_percentual).toBe(0);
  });

  test('(323i) a ficha de consulta do Almoxarifado mostra o IPI, desabilitado', async () => {
    comMaterial({ ipi_percentual: 6.5 });
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/almoxarifado/materiais/77']}>
          <Routes><Route path="/almoxarifado/materiais/:id" element={<MaterialAlmoxarifadoForm rotas={ROTAS_ALMOXARIFADO_CONSULTA} />} /></Routes>
        </MemoryRouter>,
      );
    });
    await esperarEfeitos();
    expect(ipi().value).toBe('6.5');
    expect(ipi().closest('fieldset').disabled).toBe(true);
  });
});

/**
 * Etapa 263 (RN-263.06 a 08) — Descrição, Aplicação e Especificações Técnicas saem do cadastro de material (pedido de 25/11/2026).
 * As colunas ficam; o texto antigo aparece só para leitura e o POST/PUT não manda as três chaves (ausente, o servidor preserva —
 * contrato provado em server/tests/api/materialCamposRetirados.api.test.js). Descrição Técnica e Observações Gerais ficam.
 */
describe('MaterialAlmoxarifadoForm — Etapa 263: campos retirados do cadastro', () => {
  const MATERIAL_COM_TEXTO_ANTIGO = {
    ...MATERIAL_DO_CLIENTE, id: 263, descricao: 'Descricao antiga do material', aplicacao: 'Linha de vapor',
    especificacoes: '150 psi, inox 316', descricao_tecnica: 'DN 25', observacoes: 'Guardar seco',
  };
  const retirado = (campo) => container.querySelector(`[data-testid="material-retirado-${campo}"]`);
  const textareas = () => [...container.querySelectorAll('textarea')].map((t) => t.value);

  test('RN-263.06 cadastro novo: sem Descrição, Aplicação e Especificações Técnicas; Descrição Técnica e Observações ficam', async () => {
    await renderizarNovo();
    const labels = rotulos();
    expect(labels).toContain('Descrição Técnica');
    expect(labels).toContain('Observações Gerais');
    expect(labels).not.toContain('Descrição');
    expect(labels).not.toContain('Aplicação');
    expect(labels).not.toContain('Especificações Técnicas');
    expect(retirado('descricao')).toBeNull();
    expect(retirado('aplicacao')).toBeNull();
    expect(retirado('especificacoes')).toBeNull();
  });

  test('RN-263.08 o POST do cadastro novo não leva as três chaves', async () => {
    await renderizarNovo();
    await preencherObrigatorios();
    await submeter();
    expect(api.post).toHaveBeenCalled();
    const payload = api.post.mock.calls[0][1];
    expect(payload).toHaveProperty('descricao_tecnica');
    expect(payload).toHaveProperty('observacoes');
    expect(payload).not.toHaveProperty('descricao');
    expect(payload).not.toHaveProperty('aplicacao');
    expect(payload).not.toHaveProperty('especificacoes');
  });

  test('RN-263.07/08 edição com texto antigo: mostra só para leitura e o PUT não manda as três (o servidor preserva)', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/clientes') return Promise.resolve({ data: [CLIENTE_UM] });
      if (url === '/almoxarifado/familias') return Promise.resolve({ data: [FAMILIA] });
      if (url === '/almoxarifado/categorias') return Promise.resolve({ data: CATALOGO });
      if (url === '/almoxarifado/materiais/263') return Promise.resolve({ data: MATERIAL_COM_TEXTO_ANTIGO });
      return Promise.resolve({ data: [] });
    });
    await renderizarEdicao(263);
    expect(retirado('descricao').textContent).toBe('Descrição (campo retirado — só leitura)Descricao antiga do material');
    expect(retirado('aplicacao').textContent).toContain('Linha de vapor');
    expect(retirado('aplicacao').textContent).toContain('Aplicação (campo retirado — só leitura)');
    expect(retirado('especificacoes').textContent).toContain('150 psi, inox 316');
    // nada disso é editável: nenhum textarea traz o texto antigo; os que ficaram trazem o deles
    expect(textareas()).toEqual(expect.arrayContaining(['DN 25', 'Guardar seco']));
    expect(textareas()).not.toContain('Descricao antiga do material');
    expect(textareas()).not.toContain('Linha de vapor');
    expect(textareas()).not.toContain('150 psi, inox 316');
    await submeter();
    expect(api.put).toHaveBeenCalled();
    const payload = api.put.mock.calls[0][1];
    expect(payload).toHaveProperty('observacoes', 'Guardar seco');
    expect(payload).not.toHaveProperty('descricao');
    expect(payload).not.toHaveProperty('aplicacao');
    expect(payload).not.toHaveProperty('especificacoes');
  });
});
