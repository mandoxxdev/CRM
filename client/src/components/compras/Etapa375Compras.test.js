/**
 * Compras 1 (Etapa 375), pelas telas: o recebido na lista e no pedido, a solicitação aprovada que vira pedido, o pedido de cotação na
 * comparação e o número da OS repetido. O aviso do recebimento está em RecebimentosPainelPedido.test.js. A fronteira simulada é o `api`.
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../../services/api';
import { exportMultipleSheets } from '../../utils/exportExcel';
import Compras from '../Compras';
import ComprasSolicitacoesCompra from '../ComprasSolicitacoesCompra';
import MinhasSolicitacoesCompra from '../MinhasSolicitacoesCompra';
import PedidoCompraForm from './PedidoCompraForm';
import CompararCotacoes from './CompararCotacoes';
import NovaOsModal from './NovaOsModal';
import { textoDoRecebido } from './recebidoDoPedido';

jest.mock('../../services/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() } }));
jest.mock('../../utils/exportExcel', () => ({ exportToExcel: jest.fn(), exportMultipleSheets: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warn: jest.fn(), warning: jest.fn() } }));

let container; let root; let respostas; let posts;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  respostas = {
    '/compras/fornecedores': [{ id: 7, razao_social: 'PAPELARIA SUL', status: 'ativo' }],
    '/compras/pedidos-aux/opcoes': {}, '/compras/aux/ordens-servico': [], '/compras/materiais/aux/minhas-permissoes': { acoes: { criar_material: true, aprovar_pedido: true } },
    '/compras/ultimos-precos': {},
  };
  posts = { '/compras/pedidos': { id: 90, numero: '000090' }, '/compras/pedidos/calcular': {} };
  const responder = (mapa) => async (url) => {
    if (!(url in mapa)) throw new Error(`fora da fixture: ${url}`);
    if (mapa[url] instanceof Error) throw mapa[url];
    return { data: mapa[url] };
  };
  api.get.mockImplementation((url) => responder(respostas)(url));
  api.post.mockImplementation((url) => responder(posts)(url));
  container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const pausa = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
async function abrir(rota) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[rota]}>
        <Routes>
          <Route path="/compras/solicitacoes" element={<ComprasSolicitacoesCompra />} />
          <Route path="/minhas" element={<MinhasSolicitacoesCompra />} />
          <Route path="/compras/pedidos/novo" element={<PedidoCompraForm />} />
          <Route path="/compras/pedidos/editar/:id" element={<PedidoCompraForm />} />
          <Route path="/compras/cotacoes/comparar" element={<CompararCotacoes />} />
          <Route path="/compras/*" element={<Compras />} />
        </Routes>
      </MemoryRouter>);
  });
  await pausa(); await pausa();
}
const id = (t, raiz = container) => raiz.querySelector(`[data-testid="${t}"]`);
const clicar = async (el) => { await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); }); await pausa(); };
const mudar = async (el, valor) => {
  const proto = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
};
const enviar = async (form) => { await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }); await pausa(); };
const recusa = (status, data) => Object.assign(new Error('x'), { response: { status, data } });
const pedidosGravados = () => api.post.mock.calls.filter(([url]) => url === '/compras/pedidos').map(([, corpo]) => corpo);

const UM = { itens: 2, completos: 0, em_parte: 1, pedido: 100, recebido: 40, unidade: 'kg' };
const VARIAS = { itens: 3, completos: 1, em_parte: 1, pedido: null, recebido: null, unidade: null };

describe('recebido', () => {
  test('o texto: uma unidade soma; unidades diferentes contam itens; sem dado, "-"', () => {
    expect([UM, VARIAS, { ...VARIAS, em_parte: 0 }, { ...UM, recebido: 1234.5 }, { ...UM, itens: 0 }, undefined].map(textoDoRecebido))
      .toEqual(['40 de 100 kg', '1 de 3 itens (1 em parte)', '1 de 3 itens', '1.234,5 de 100 kg', '-', '-']);
  });
  test('a lista mostra o de cada pedido', async () => {
    respostas['/compras/pedidos'] = [{ id: 1, numero: '000001', status: 'pendente', recebido: UM }, { id: 2, numero: '000002', status: 'pendente', recebido: VARIAS }];
    await abrir('/compras/pedidos');
    expect([1, 2].map((n) => id(`pedido-recebido-${n}`).textContent)).toEqual(['40 de 100 kg', '1 de 3 itens (1 em parte)']);
  });
  test('o pedido aberto mostra o total e item por item, e a coluna não muda com o que se digita; o pedido novo não tem a coluna', async () => {
    respostas['/compras/pedidos/5'] = {
      id: 5, numero: '000005', fornecedor_id: 7, status: 'enviado', teve_recebimento: 0, recebido: VARIAS, solicitacao_setor: { id: 12, setor: 'Engenharia' },
      itens: [{ id: 1, material_id: 31, descricao: 'Chapa', unidade: 'KG', unidade_compra: 'kg', quantidade: 100, quantidade_recebida: 40, valor_unitario: 1 },
        { id: 2, material_id: 32, descricao: 'Fita', unidade: 'RL', unidade_compra: null, quantidade: 5, quantidade_recebida: 0, valor_unitario: 1 }],
    };
    await abrir('/compras/pedidos/editar/5');
    expect(id('pedido-recebido').textContent).toBe('Recebido: 1 de 3 itens (1 em parte)');
    expect([31, 32].map((m) => id(`recebido-item-${m}`).textContent)).toEqual(['40 de 100 kg', '0 de 5 RL']);
    await mudar(id('qtd-item-31'), '70');
    expect(id('recebido-item-31').textContent).toBe('40 de 100 kg');
    expect(id('pedido-da-solicitacao').textContent).toBe('Pedido gerado da solicitação #12 (Engenharia).');
    act(() => root.unmount()); root = createRoot(container);
    await abrir('/compras/pedidos/novo');
    expect([...container.querySelectorAll('th')].map((t) => t.textContent)).not.toContain('Recebido');
  });
});

describe('solicitação do setor vira pedido', () => {
  const linha = (extra) => ({ id: 12, setor: 'Engenharia', solicitante_nome: 'Ana', status: 'aprovada', decisor_nome: 'Bia', pedido_id: null, pode_gerar_pedido: 1, ...extra });
  const CANETA = { id: 41, codigo: 'ALM-41', descricao: 'CANETA AZUL', unidade: 'UN' };
  const CLIPE = { id: 42, codigo: 'ALM-42', descricao: 'CLIPES Nº 2', unidade: 'CX' };
  const DADOS = {
    solicitacao: { id: 12, setor: 'Engenharia', titulo: 'x' },
    itens: [{ id: 1, nome: 'Caneta azul', quantidade: 3, unidade: 'cx', valor_unitario: 8.5, material: CANETA }, { id: 2, nome: 'Clipe', quantidade: 2, unidade: 'cx', valor_unitario: null, material: null }],
  };

  test('a fila oferece "Gerar pedido" só na aprovada sem pedido, e mostra o pedido das outras; o detalhe e as minhas também', async () => {
    const comPedido = linha({ id: 13, pedido_id: 90, pedido_numero: '000090', pedido_status: 'em_analise', pode_gerar_pedido: 0 });
    respostas['/compras/solicitacoes-compra'] = { solicitacoes: [linha(), comPedido, linha({ id: 14, status: 'pendente', pode_gerar_pedido: 0 })] };
    respostas['/compras/solicitacoes-compra/12'] = { solicitacao: linha(), itens: [] };
    respostas['/compras/solicitacoes-compra/13'] = { solicitacao: comPedido, itens: [] };
    await abrir('/compras/solicitacoes');
    expect(id('gerar-pedido-solicitacao-12').getAttribute('href')).toBe('/compras/pedidos/novo?solicitacao_setor=12');
    expect([id('gerar-pedido-solicitacao-13'), id('gerar-pedido-solicitacao-14'), id('pedido-da-solicitacao-12')]).toEqual([null, null, null]);
    expect(id('pedido-da-solicitacao-13').textContent).toBe('Pedido 000090 (em análise)');
    expect(id('pedido-da-solicitacao-13').querySelector('a').getAttribute('href')).toBe('/compras/pedidos/editar/90');
    const [ver12, ver13] = container.querySelectorAll('button[title="Ver detalhes"]');
    const lado = () => container.querySelector('aside').textContent;
    await clicar(ver12); expect(lado()).toContain('Gerar pedido');
    await clicar(ver13); expect(lado()).toContain('Pedido 000090 (em análise)'); expect(lado()).not.toContain('Gerar pedido');

    respostas['/solicitacoes-compra/minhas'] = { solicitacoes: [comPedido] };
    act(() => root.unmount()); root = createRoot(container);
    await abrir('/minhas');
    expect(container.textContent).toContain('por BiaPedido 000090 (em análise)');
  });

  test('outra pessoa decidiu antes: a frase aparece, a janela fecha e a fila volta com a decisão dela', async () => {
    const { toast } = require('react-toastify');
    respostas['/compras/solicitacoes-compra'] = { solicitacoes: [linha({ status: 'pendente', pode_gerar_pedido: 0 })] };
    await abrir('/compras/solicitacoes');
    await clicar(container.querySelector('button[title="Rejeitar"]'));
    respostas['/compras/solicitacoes-compra'] = { solicitacoes: [linha()] };
    posts['/compras/solicitacoes-compra/12/decisao'] = recusa(409, { error: 'A solicitação #12 já está aprovada. Atualize a tela.' });
    await clicar([...container.querySelectorAll('.csc-modal button')].find((b) => b.textContent === 'Confirmar'));
    expect(toast.error).toHaveBeenCalledWith('A solicitação #12 já está aprovada. Atualize a tela.');
    expect(container.querySelector('.csc-modal')).toBeNull();
    expect(id('gerar-pedido-solicitacao-12')).not.toBeNull();
  });

  test('o pedido novo abre preenchido, sem gravar; o item sem material espera a escolha; o salvar leva a ligação', async () => {
    respostas['/compras/solicitacoes-compra/12/para-pedido'] = DADOS;
    respostas['/compras/materiais'] = [CLIPE];
    await abrir('/compras/pedidos/novo?solicitacao_setor=12');
    expect(id('pedido-da-solicitacao').textContent).toBe('Itens da solicitação #12 (Engenharia): escolha o fornecedor, confira e clique em Salvar pedido — nada foi gravado ainda.');
    expect([id('qtd-item-41').value, id('valor-item-41').value]).toEqual(['3', '8.5']);
    expect(id('avisos-preenchimento').textContent).toBe('Confira a quantidade de Caneta azul: a solicitação pede 3 cx e o material é controlado em UN.');
    expect(id('itens-sem-material').textContent).toContain('Clipe — 2 cx');
    expect(id('qtd-item-42')).toBeNull();
    expect(pedidosGravados()).toEqual([]);

    await clicar(id('escolher-material-2'));
    expect(api.get).toHaveBeenCalledWith('/compras/materiais', { params: { search: 'Clipe' } });
    expect(id('item-alvo').textContent).toContain('"Clipe"');
    await clicar(id('adicionar-material-42'));
    expect(id('qtd-item-42').value).toBe('2');
    expect(id('itens-sem-material')).toBeNull();
    expect(id('avisos-preenchimento').textContent).not.toContain('Clipe'); // cx e CX são a mesma unidade
    await clicar(id('adicionar-material-42')); // o seguinte é um material comum: não herda a quantidade
    expect([...container.querySelectorAll('[data-testid="qtd-item-42"]')].map((i) => i.value)).toEqual(['2', '1']);

    await mudar(id('pedido-fornecedor'), '7');
    for (const p of container.querySelectorAll('[data-testid^="peso-total-item-"]')) await mudar(p, '1');
    await enviar(id('form-pedido-compra'));
    expect(pedidosGravados()).toHaveLength(1);
    expect(pedidosGravados()[0]).toMatchObject({ solicitacao_setor_id: 12, fornecedor_id: 7 });
    expect(pedidosGravados()[0].itens.map((i) => [i.material_id, i.quantidade, i.valor_unitario])).toEqual([[41, 3, 8.5], [42, 2, 0], [42, 1, 0]]);
    expect(pedidosGravados()[0]).not.toHaveProperty('solicitacao_id'); // a da Reposição do Almoxarifado é outra
  });

  test('a solicitação que já virou pedido: a frase do servidor aparece e nada vem preenchido; o pedido comum não leva ligação', async () => {
    const frase = 'A solicitação #12 já virou o pedido 000090. Para gerar outro, cancele esse pedido antes.';
    respostas['/compras/solicitacoes-compra/12/para-pedido'] = recusa(409, { error: frase });
    await abrir('/compras/pedidos/novo?solicitacao_setor=12');
    expect(container.querySelector('[role="alert"]').textContent).toBe(frase);
    expect(id('pedido-da-solicitacao')).toBeNull();
    act(() => root.unmount()); root = createRoot(container);
    await abrir('/compras/pedidos/novo?solicitacao_setor=12abc');
    expect(api.get.mock.calls.filter(([u]) => u.includes('para-pedido'))).toHaveLength(1);
  });
});

describe('pedido de cotação na comparação', () => {
  const cot = (n, extra) => ({ id: n, numero: `C-${n}`, fornecedor_nome: `F${n}`, status: 'em_analise', valor_total: 1, itens: [], ...extra });
  const CHAPAS = { pedido_cotacao_id: 3, pedido_cotacao_nome: 'Chapas de dezembro', pedido_cotacao_prazo: '2020-12-30' };
  const ver = async (a, b) => {
    respostas['/compras/cotacoes/1'] = cot(1, a); respostas['/compras/cotacoes/2'] = cot(2, b);
    await abrir('/compras/cotacoes/comparar?ids=1,2');
  };
  test('as duas do mesmo pedido: nome e prazo no título, que sai na impressão, e na planilha', async () => {
    await ver(CHAPAS, CHAPAS);
    expect(id('comparar-pedido-cotacao').textContent).toBe('Pedido de cotação: Chapas de dezembro — prazo 30/12/2020 (Prazo vencido)');
    expect(id('comparar-pedido-cotacao').closest('.comparar-sem-impressao')).toBeNull();
    expect(id('pedido-cotacao-1')).toBeNull();
    await clicar(id('btn-exportar-comparacao'));
    const folha = exportMultipleSheets.mock.calls[0][0].find((f) => f.name === 'Cotações').data;
    expect(folha.map((l) => [l['Pedido de cotação'], l['Prazo do pedido de cotação']])).toEqual([['Chapas de dezembro', '30/12/2020'], ['Chapas de dezembro', '30/12/2020']]);
  });
  test('de pedidos diferentes, ou só uma com pedido: o nome vai na coluna de cada uma', async () => {
    await ver(CHAPAS, { pedido_cotacao_id: null, pedido_cotacao_nome: null });
    expect(id('comparar-pedido-cotacao')).toBeNull();
    expect(id('pedido-cotacao-1').textContent).toBe('Pedido de cotação: Chapas de dezembro — prazo 30/12/2020 (Prazo vencido)');
    expect(id('pedido-cotacao-2')).toBeNull();
  });
  test('nenhuma com pedido de cotação: a tela fica como era', async () => {
    await ver({}, {});
    expect(id('tabela-comparacao')).not.toBeNull();
    expect(container.textContent).not.toContain('Pedido de cotação');
  });
});

describe('número da OS repetido', () => {
  const janela = async () => { await act(async () => { root.render(<NovaOsModal aberto onSalvo={jest.fn()} onFechar={jest.fn()} />); }); await pausa(); };
  const numero = () => id('nova-os-numero', document.body);
  const erro = { error: 'Já existe uma OS com o número OS-012. O próximo número livre é OS-013.', proximo_numero: 'OS-013' };
  beforeEach(() => {
    respostas['/operacional/ordens-servico/proximo-numero'] = { proximo_numero: 'OS-012' };
    posts['/operacional/ordens-servico'] = recusa(400, erro);
  });
  test('o sugerido que outra pessoa usou antes: a frase aparece e a sugestão passa para o próximo livre', async () => {
    await janela();
    expect(numero().value).toBe('OS-012');
    await enviar(id('nova-os-form', document.body));
    expect([id('nova-os-erro', document.body).textContent, numero().value]).toEqual([erro.error, 'OS-013']);
  });
  test('o número digitado à mão fica como está', async () => {
    await janela();
    await mudar(numero(), 'OS-005');
    await enviar(id('nova-os-form', document.body));
    expect(numero().value).toBe('OS-005');
  });
});
