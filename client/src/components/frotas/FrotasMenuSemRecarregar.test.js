/**
 * Etapa 356 (C22, RN-356.06) — o menu de quem deixa de ser Administrador de Frota muda sem recarregar a pagina.
 *
 * A resposta de qualquer tela do Frota traz o perfil do servidor (cabecalho X-Frota-Perfil); o interceptor de `services/api.js` vira um
 * evento e o `Layout` (por `useRenovarPerfilFrota`) renova o usuario quando ele diverge do perfil do menu — uma vez por perfil. Aqui o
 * Layout de verdade (filhos pesados como stubs, molde FrotasMenuPorPerfil.test.js); o interceptor tem o seu teste
 * (services/apiPerfilFrota.test.js) e a rota o dela (server/tests/api/frotasEtapa356.api.test.js).
 *
 * Executar: cd client && CI=true npx react-scripts test src/components/frotas/FrotasMenuSemRecarregar --watchAll=false
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Layout from '../Layout';
import { EVENTO_PERFIL_FROTA } from '../../utils/perfilFrotaDoServidor';

jest.mock('../../services/api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: '/api' }, get: jest.fn(() => Promise.resolve({ data: {} })), post: jest.fn() },
}));
let mockUsuario = null;
const mockRefreshUser = jest.fn(() => Promise.resolve(null));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUsuario, logout: jest.fn(), refreshUser: mockRefreshUser }),
}));
jest.mock('../../services/permissionsCache', () => ({
  fetchUserPermissions: jest.fn(() => Promise.resolve({ grupos: [] })),
  getCachedUserPermissions: () => ({ grupos: [] }),
  getEffectiveUser: (u) => u,
  seedPermissionsFromAuthUser: jest.fn(),
}));
jest.mock('../../routes/lazyModules', () => ({ prefetchRoute: jest.fn() }));
jest.mock('../Notificacoes', () => () => null);
jest.mock('../BuscaGlobal', () => () => null);
jest.mock('../ReportBuilder', () => () => null);
jest.mock('../WorkflowEngine', () => () => null);
jest.mock('../AnimatedBackground', () => () => null);
jest.mock('../HelpSearch', () => () => null);
jest.mock('../ModuleSplash', () => () => null);
jest.mock('../BotaoInstalarApp', () => () => null);
jest.mock('../BarraInferiorMobile', () => () => null);
jest.mock('../FundoAppMobile', () => () => null);
jest.mock('../PreferenciasMenu', () => () => null);

global.IS_REACT_ACT_ENVIRONMENT = true;

const ADMIN_MODULO = { id: 7, nome: 'Fabio', role: 'user', is_superadmin: 0, admin_modulos: ['frota'], perfil_frota: null };
const VIROU_CONSULTA = { ...ADMIN_MODULO, admin_modulos: [], perfil_frota: 'CONSULTA' };

let container; let root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

async function renderLayout(user, rota = '/frota/veiculos') {
  mockUsuario = user;
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[rota]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes><Route path="/frota" element={<Layout />}><Route path="*" element={<div />} /></Route></Routes>
      </MemoryRouter>
    );
  });
  await act(async () => {});
}
const linksDoMenu = () => [...container.querySelectorAll('.sidebar-nav a.nav-item')].map((a) => a.getAttribute('href'))
  .filter((h) => h.startsWith('/frota'));
const respostaCom = async (perfil) => {
  await act(async () => { window.dispatchEvent(new CustomEvent(EVENTO_PERFIL_FROTA, { detail: perfil })); });
};

describe('RN-356.06 o menu renova sem recarregar quando o perfil do servidor muda', () => {
  test('o administrador que virou Consulta: a resposta seguinte renova o usuario UMA vez e o menu perde "Perfis de acesso"', async () => {
    await renderLayout(ADMIN_MODULO);
    expect(linksDoMenu()).toContain('/frota/perfis'); // controle: o menu de administrador
    await respostaCom('ADMIN_FROTA');
    expect(mockRefreshUser).not.toHaveBeenCalled(); // igual ao do menu: nada a renovar
    await respostaCom('CONSULTA');
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    await respostaCom('CONSULTA'); // as outras respostas da mesma tela nao renovam de novo (sem laco)
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    await renderLayout(VIROU_CONSULTA); // o usuario renovado chega (o AuthContext troca o user)
    const links = linksDoMenu();
    expect(links).toContain('/frota/veiculos');
    expect(links).not.toContain('/frota/perfis');
    await respostaCom('CONSULTA');
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
  });

  test('igual de novo zera a marca: uma nova divergencia renova outra vez', async () => {
    await renderLayout(ADMIN_MODULO);
    await respostaCom('CONSULTA');
    await respostaCom('ADMIN_FROTA'); // o perfil voltou (deram o administrador de novo)
    await respostaCom('CONSULTA');
    expect(mockRefreshUser).toHaveBeenCalledTimes(2);
  });
});
