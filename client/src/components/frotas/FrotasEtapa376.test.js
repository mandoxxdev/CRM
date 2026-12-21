/**
 * Etapa 376 (Frota) — as telas do gestor: datas em dd/mm/aaaa, filtro por veiculo e periodo, "Ver todos" os alertas e o alerta da viagem
 * aberta levando ate ela. So a fronteira HTTP (`api`) e mockada.
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasEtapa376 --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import FrotasDashboard from './FrotasDashboard';
import { FrotasViagens, FrotasAbastecimentos, FrotasManutencoes, FrotasDocumentos, filtrosDoEndereco } from './FrotasEntityPage';
import { ENTITY_CONFIGS, dataDaLista } from './frotasEntityConfigs';
import { dataPronta } from './periodo';
import { invalidateFrotasDashboardCache } from '../../utils/frotasApi';
import { toast } from 'react-toastify';
import api from '../../services/api';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
const mockAuth = { user: { id: 1, nome: 'Gestor', role: 'user', admin_modulos: ['frota'] }, refreshUser: jest.fn(), logout: () => {} };
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../services/permissionsCache', () => ({ getEffectiveUser: (u) => u }));

const VEICULOS = [{ id: 5, placa: 'AAA0376' }, { id: 6, placa: 'BBB0376' }];
let respostas;
let container;
let root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  invalidateFrotasDashboardCache();
  respostas = { '/frotas/veiculos': VEICULOS };
  api.get.mockImplementation((url, opc) => {
    const r = respostas[url];
    return typeof r === 'function' ? r(opc?.params || {}) : Promise.resolve({ data: r ?? [] });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.clearAllMocks(); });

const esperar = async () => { for (let i = 0; i < 4; i += 1) await act(async () => {}); };
async function abrir(rota) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[rota]}>
        <Link to="/frota/viagens">menu viagens</Link>
        <Routes>
          <Route path="/frota" element={<FrotasDashboard />} />
          <Route path="/frota/viagens" element={<FrotasViagens />} />
          <Route path="/frota/abastecimentos" element={<FrotasAbastecimentos />} />
          <Route path="/frota/manutencoes" element={<FrotasManutencoes />} />
          <Route path="/frota/documentos" element={<FrotasDocumentos />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await esperar();
}
const porTexto = (sel, t) => [...container.querySelectorAll(sel)].find((e) => e.textContent.trim() === t);
const clicar = async (el) => {
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })); });
  await esperar();
};
const mudar = async (el, valor) => {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  await esperar();
};
const pedidos = (url) => api.get.mock.calls.filter((c) => c[0] === url).map((c) => c[1]?.params);
const ultimo = (url) => pedidos(url).slice(-1)[0];
const datas = () => [...container.querySelectorAll('input[type="date"]')];
const veiculo = () => container.querySelector('select[aria-label="Filtrar por veículo"]');
const primeiraLinha = () => [...container.querySelector('.frotas-table tbody tr').children].map((td) => td.textContent);

test('RN-376.05 dataDaLista: o dia nao anda pelo fuso, a hora aparece quando ha, vazio e texto torto nao somem', () => {
  expect([
    dataDaLista('2026-12-01'), dataDaLista('2026-12-01T00:10'), dataDaLista('2026-12-31 23:50:00'), dataDaLista(null), dataDaLista(''), dataDaLista('sem data'),
  ]).toEqual(['01/12/2026', '01/12/2026 00:10', '31/12/2026 23:50', '-', '-', 'sem data']);
});

test('RN-376.05 toda coluna de data das listas sai em dd/mm/aaaa', () => {
  const colunas = Object.entries(ENTITY_CONFIGS).flatMap(([e, c]) => c.columns.filter((x) => /data|validade/.test(x.key)).map((x) => [e, x]));
  expect(colunas.map(([e, c]) => `${e}.${c.key}`)).toEqual([
    'motoristas.cnh_validade', 'manutencoes.data_manutencao', 'manutencoes.proxima_revisao_data', 'abastecimentos.data_abastecimento',
    'multas.data_infracao', 'multas.data_vencimento', 'documentos.data_vencimento', 'viagens.data_saida', 'checklists.data_checklist']);
  colunas.forEach(([, c]) => expect(c.format({ [c.key]: '2026-03-01' })).toBe('01/03/2026'));
});

// Etapa 378: Multas e Checklist ganharam o filtro (FrotasEtapa378.test.js); a tela sem ele passou a ser Documentos
test('RN-376.03 veiculo e periodo vao ao servidor nas tres listas; Limpar filtros volta tudo; Documentos nao tem', async () => {
  for (const [rota, linha] of [
    ['abastecimentos', { id: 1, veiculo_id: 5, placa: 'AAA0376', data_abastecimento: '2026-12-01', litros: 3 }],
    ['manutencoes', { id: 1, veiculo_id: 5, placa: 'AAA0376', data_manutencao: '2026-12-01' }],
    ['viagens', { id: 1, veiculo_id: 5, placa: 'AAA0376', data_saida: '2026-12-01T07:15' }]]) {
    const url = `/frotas/${rota}`;
    respostas[url] = [linha];
    await abrir(`/frota/${rota}`);
    expect(ultimo(url)).toEqual({});
    expect(primeiraLinha()[0]).toBe(rota === 'viagens' ? '01/12/2026 07:15' : '01/12/2026');
    expect([...veiculo().options].map((o) => o.textContent)).toEqual(['Todos os veículos', 'AAA0376', 'BBB0376']);
    await mudar(veiculo(), '5');
    await mudar(datas()[0], '2026-12-01');
    await mudar(datas()[1], '2026-12-31');
    expect(ultimo(url)).toEqual({ veiculo_id: '5', data_inicio: '2026-12-01', data_fim: '2026-12-31' });
    await clicar(porTexto('button', 'Limpar filtros'));
    expect(ultimo(url)).toEqual({});
    expect([veiculo().value, datas()[0].value, porTexto('button', 'Limpar filtros')]).toEqual(['', '', undefined]);
    act(() => root.unmount());
    root = createRoot(container);
  }
  await abrir('/frota/documentos');
  expect(container.textContent).toContain('Documentos');
  expect([veiculo(), datas().length]).toEqual([null, 0]);
});

test('RN-376.03 periodo invertido avisa e nao busca; o ano pela metade nao busca nem avisa', async () => {
  await abrir('/frota/viagens');
  await mudar(datas()[1], '0202-12-10'); // sozinha: a lista e pedida sem ela
  expect(pedidos('/frotas/viagens').length).toBeGreaterThan(1);
  expect(ultimo('/frotas/viagens')).toEqual({});
  await mudar(datas()[1], '');
  await mudar(datas()[0], '2026-12-20');
  const antes = pedidos('/frotas/viagens').length;
  for (const meio of ['0002-12-10', '0020-12-10', '0202-12-10']) await mudar(datas()[1], meio);
  expect(container.querySelector('[data-testid="periodo-invertido"]')).toBeNull();
  expect(pedidos('/frotas/viagens').slice(antes).every((p) => !p.data_fim)).toBe(true);
  const n = pedidos('/frotas/viagens').length;
  await mudar(datas()[1], '2026-12-10');
  expect(container.querySelector('[data-testid="periodo-invertido"]').textContent)
    .toBe('A data inicial (20/12/2026) é depois da data final (10/12/2026). Corrija o período.');
  expect(pedidos('/frotas/viagens').length).toBe(n);
  expect(container.textContent).not.toContain('Carregando...');
  await mudar(datas()[1], '2026-12-20');
  expect(ultimo('/frotas/viagens')).toEqual({ data_inicio: '2026-12-20', data_fim: '2026-12-20' });
  expect(toast.error).not.toHaveBeenCalled();
  expect([dataPronta('0202-01-01'), dataPronta('2026-01-01')]).toEqual(['', '2026-01-01']);
});

test('RN-376.03 a resposta velha que chega por ultimo nao troca a lista do filtro atual', async () => {
  let soltarVelha;
  respostas['/frotas/viagens'] = (p) => (p.veiculo_id
    ? Promise.resolve({ data: [{ id: 2, veiculo_id: 5, placa: 'AAA0376' }] })
    : new Promise((r) => { soltarVelha = () => r({ data: [{ id: 1, veiculo_id: 6, placa: 'BBB0376' }] }); }));
  await abrir('/frota/viagens');
  await mudar(veiculo(), '5');
  expect(primeiraLinha()[1]).toBe('AAA0376');
  await act(async () => { soltarVelha(); });
  await esperar();
  expect(primeiraLinha()[1]).toBe('AAA0376');
});

test('RN-376.02 o endereco so liga filtro que a tela mostra', () => {
  const v = ENTITY_CONFIGS.viagens;
  expect(filtrosDoEndereco(v, '?veiculo_id=5&status=em_andamento&x=1')).toEqual({ veiculo_id: '5', status: 'em_andamento' });
  expect(filtrosDoEndereco(v, '?veiculo_id=abc&status=inventado&data_inicio=ontem')).toEqual({});
  expect(filtrosDoEndereco(ENTITY_CONFIGS.documentos, '?veiculo_id=5')).toEqual({}); // Etapa 378: Multas passou a ter
  expect(filtrosDoEndereco(v, '')).toEqual({});
});

const alertaDe = (i, extra = {}) => ({ tipo: 'multa', severidade: 'alto', titulo: `Multa ${i}`, descricao: 'x', referencia_id: i, ...extra });
const VIAGEM = {
  tipo: 'viagem', severidade: 'alto', titulo: 'Viagem aberta há mais de 24 horas — ZZZ0376 (veículo excluído)', veiculo_id: 9, referencia_id: 70,
  descricao: 'Ana Motorista saiu em 19/12/2026 às 08:00 e ainda não registrou o retorno',
};

test('RN-376.06 15 alertas e o botao Ver todos (N); 15 ou menos, sem botao; a data dos ultimos abastecimentos', async () => {
  respostas['/frotas/dashboard'] = {
    alertas: Array.from({ length: 18 }, (_, i) => alertaDe(i)), alertasCount: 18,
    ultimosAbastecimentos: [{ id: 1, data_abastecimento: '2026-12-01', placa: 'AAA0376', litros: 10, valor_total: 1 }],
  };
  await abrir('/frota');
  const n = () => container.querySelectorAll('.frotas-alert-item').length;
  expect(n()).toBe(15);
  await clicar(porTexto('button', 'Ver todos (18)'));
  expect(n()).toBe(18);
  await clicar(porTexto('button', 'Mostrar só os 15 primeiros'));
  expect(n()).toBe(15);
  expect(container.textContent).toContain('01/12/2026');
  expect(container.textContent).not.toContain('2026-12-01');
  act(() => root.unmount());
  root = createRoot(container);
  invalidateFrotasDashboardCache();
  respostas['/frotas/dashboard'] = { alertas: Array.from({ length: 15 }, (_, i) => alertaDe(i)) };
  await abrir('/frota');
  expect(n()).toBe(15);
  expect([...container.querySelectorAll('button')].some((b) => /Ver todos/.test(b.textContent))).toBe(false);
});

test('Integracao: alerta -> Ver viagem -> a lista filtrada, com o veiculo excluido nomeado -> o menu volta para todas -> o painel relido', async () => {
  respostas['/frotas/dashboard'] = { alertas: [VIAGEM] };
  respostas['/frotas/viagens'] = (p) => Promise.resolve({ data: p.veiculo_id
    ? [{ id: 70, veiculo_id: 9, placa: 'ZZZ0376', data_saida: '2026-12-19T08:00', motorista_nome: 'Ana Motorista', status: 'em_andamento' }] : [] });
  await abrir('/frota');
  expect(container.textContent).toContain(VIAGEM.descricao);
  await clicar(porTexto('a', 'Ver viagem'));
  expect(ultimo('/frotas/viagens')).toEqual({ veiculo_id: '9', status: 'em_andamento' });
  expect([veiculo().value, veiculo().selectedOptions[0].textContent]).toEqual(['9', 'ZZZ0376']);
  expect(primeiraLinha().slice(0, 3)).toEqual(['19/12/2026 08:00', 'ZZZ0376', 'Ana Motorista']);
  await clicar(porTexto('a', 'menu viagens'));
  expect(ultimo('/frotas/viagens')).toEqual({});
  expect(veiculo().value).toBe('');
  await clicar(container.querySelector('.frotas-breadcrumb-home'));
  expect(pedidos('/frotas/dashboard').length).toBe(2); // o cache do navegador foi limpo ao sair pelo alerta
});
