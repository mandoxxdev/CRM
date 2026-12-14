import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { canConfigureModule, canAccessAdministrativoConfig } from '../utils/systemPermissions';
import { identificarAtalho } from '../utils/atalhosTeclado';
import usePilulaDoMenu from '../hooks/usePilulaDoMenu';
import { useMotorDeMovimento } from '../utils/motorDeMovimento';
import api from '../services/api';
import AvatarUsuario from './AvatarUsuario';
import { fetchUserPermissions, getCachedUserPermissions, getEffectiveUser, seedPermissionsFromAuthUser } from '../services/permissionsCache';
import { bypassModuleRestrictions, isSystemAdmin, perfilFrota } from '../utils/systemPermissions';
import { menuFrotaDoPerfil } from './frotas/frotaMenu';
import useRenovarPerfilFrota from './frotas/useRenovarPerfilFrota';
import { MODULOS_META, modulosDoUsuario, nivelAcessoUsuario, moduloDaRota } from '../constants/modulosMeta';
import BotaoInstalarApp from './BotaoInstalarApp';
import BarraInferiorMobile from './BarraInferiorMobile';
import {
  FiHome, FiUsers, FiBriefcase, FiFileText,
  FiCalendar, FiLogOut, FiMenu, FiX, FiUserPlus, FiPackage, FiBarChart2, FiMap, FiDollarSign, FiSettings, FiShield, FiMoon, FiSun, FiGrid,
  FiShoppingCart, FiTrendingDown, FiTrendingUp, FiCreditCard, FiTruck, FiFileText as FiFileText2, FiTool, FiCheckCircle,   FiSliders, FiCircle, FiDroplet, FiZap, FiLayers, FiClipboard,
  FiArchive, FiActivity, FiList, FiMessageCircle, FiAlertTriangle, FiCheckSquare, FiLock, FiCornerUpLeft,
  FiScissors, FiBell, FiMail, FiCamera, FiAlertOctagon, FiInbox, FiUserCheck, FiTag
} from 'react-icons/fi';
import Notificacoes from './Notificacoes';
import BuscaGlobal from './BuscaGlobal';
import ReportBuilder from './ReportBuilder';
import WorkflowEngine from './WorkflowEngine';
import AnimatedBackground from './AnimatedBackground';
import HelpSearch from './HelpSearch';
import ModuleSplash from './ModuleSplash';
import ErrorBoundary from './ErrorBoundary';
import { RouteLoading } from './LazyPage';
import { prefetchRoute } from '../routes/lazyModules';
import PreferenciasMenu from './PreferenciasMenu';
import CataventoGMP from './CataventoGMP';
import { VERSAO_SISTEMA } from '../constants/versao';
import './Layout.css';
import '../components/chat/Chat.css';

const CHAT_MENU_ITEM = { path: '/chat', icon: FiMessageCircle, label: 'Chat', global: true };

// Etapa 111 (G17, RN-111.07): rota → módulo de constants/modulosMeta.js; o menu do comercial (e de quem não é
// módulo, como /chat e /minha-conta) continua sendo 'crm'.
export function getActiveModuleFromPath(path) {
  const modulo = moduloDaRota(path);
  return !modulo || modulo === 'comercial' ? 'crm' : modulo;
}

const Layout = () => {
  // No mobile, sidebar começa fechada. No desktop, sempre aberta
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth > 768;
    }
    return true;
  });

  // Marca no <body> que a gaveta esta aberta.
  //
  // Precisa ser no body, e nao uma classe em algum pai, porque as tres coisas que
  // reagem a isso NAO sao irmas da sidebar no DOM: a barra inferior vive num portal
  // para o body, o botao flutuante de ajuda idem, e o travamento da rolagem e do
  // documento. Sem esse gancho, cada um exigiria a sua propria prop.
  //
  // No desktop a sidebar fica permanentemente aberta (ver o efeito de resize abaixo),
  // e ali a classe nao significa "gaveta aberta" — significaria "trave a pagina".
  // Por isso a marca so vale abaixo de 768px, que e onde a gaveta existe.
  useEffect(() => {
    const ehCelular = window.innerWidth <= 768;
    const marcar = sidebarOpen && ehCelular;
    document.body.classList.toggle('menu-lateral-aberto', marcar);
    // Limpeza obrigatoria: sem isto, desmontar o Layout com a gaveta aberta (logout,
    // por exemplo) deixaria o body travado sem nada para destravar.
    return () => document.body.classList.remove('menu-lateral-aberto');
  }, [sidebarOpen]);

  // Manter sidebar sempre aberta no desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setSidebarOpen(true);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  const [userGrupos, setUserGrupos] = useState([]);
  const [permissionsReady, setPermissionsReady] = useState(false);
  const [buscaGlobalOpen, setBuscaGlobalOpen] = useState(false);
  const [reportBuilderOpen, setReportBuilderOpen] = useState(false);
  const [workflowEngineOpen, setWorkflowEngineOpen] = useState(false);
  const [helpSearchOpen, setHelpSearchOpen] = useState(false);
  const [animatedBackgroundEnabled, setAnimatedBackgroundEnabled] = useState(
    localStorage.getItem('animatedBackground') !== 'false'
  );
  const [chatUnread, setChatUnread] = useState(0);
  const location = useLocation();
  // Movimento da referencia (25/11/2026): os numeros de KPI contam (motor na area de
  // conteudo) e a pilula do menu desliza ate o item ativo (gancho no <nav>).
  const navRef = useRef(null);
  const mainRef = useRef(null);
  useMotorDeMovimento(mainRef);
  usePilulaDoMenu(navRef, '.nav-item.active', [location.pathname, sidebarOpen, permissionsReady]);
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const atalho = identificarAtalho(e);
      if (!atalho) return;

      switch (atalho) {
        case 'sidebar':
          // Ctrl+B - Toggle sidebar (apenas no mobile)
          if (window.innerWidth > 768) return;
          e.preventDefault();
          setSidebarOpen(prev => !prev);
          break;
        case 'busca':
          // Ctrl+K - Busca global
          e.preventDefault();
          setBuscaGlobalOpen(true);
          break;
        case 'report':
          // Ctrl+R - Report Builder
          e.preventDefault();
          setReportBuilderOpen(true);
          break;
        case 'workflow':
          // Ctrl+W - Workflow Engine
          e.preventDefault();
          setWorkflowEngineOpen(true);
          break;
        case 'ajuda':
          // Ctrl+/ ou F1 - Help Search
          e.preventDefault();
          setHelpSearchOpen(true);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (user?.id) {
      loadUserGrupos();
    }
  }, [user?.id]);

  const loadChatUnread = useCallback(async () => {
    if (!user?.id) return;
    try {
      const response = await api.get('/chat/nao-lidas');
      setChatUnread(response.data.total || 0);
    } catch {
      /* chat module may not be ready yet */
    }
  }, [user?.id]);

  useEffect(() => {
    loadChatUnread();
    const interval = setInterval(loadChatUnread, 30000);
    const onUnreadChanged = () => loadChatUnread();
    window.addEventListener('chat-unread-changed', onUnreadChanged);
    return () => {
      clearInterval(interval);
      window.removeEventListener('chat-unread-changed', onUnreadChanged);
    };
  }, [loadChatUnread]);

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/chat')) return;
    const module = getActiveModuleFromPath(path);
    try {
      sessionStorage.setItem('orion_active_module', module);
    } catch {
      /* ignore */
    }
  }, [location.pathname]);

  // Escutar mudanças na preferência do fundo animado
  useEffect(() => {
    const handleAnimatedBackgroundChange = () => {
      setAnimatedBackgroundEnabled(localStorage.getItem('animatedBackground') !== 'false');
    };

    window.addEventListener('animatedBackgroundChanged', handleAnimatedBackgroundChange);
    
    // Verificar ao carregar
    setAnimatedBackgroundEnabled(localStorage.getItem('animatedBackground') !== 'false');

    return () => {
      window.removeEventListener('animatedBackgroundChanged', handleAnimatedBackgroundChange);
    };
  }, []);

  const loadUserGrupos = async () => {
    try {
      if (bypassModuleRestrictions(user) || isSystemAdmin(user)) {
        seedPermissionsFromAuthUser(user);
        const cached = getCachedUserPermissions(user.id);
        setUserGrupos(cached?.grupos || []);
        setPermissionsReady(true);
        return;
      }
      const cached = getCachedUserPermissions(user.id);
      const data = cached || await fetchUserPermissions(user.id);
      setUserGrupos(data.grupos || []);
      setPermissionsReady(true);
    } catch (error) {
      console.error('Erro ao carregar grupos do usuário:', error);
      setUserGrupos([]);
      setPermissionsReady(true);
    }
  };

  const effectiveUser = getEffectiveUser(user);
  // Etapa 356 (C22, RN-356.06): qualquer resposta do Frota traz o perfil do servidor; divergiu do menu, renova o usuario sem recarregar
  useRenovarPerfilFrota(perfilFrota(effectiveUser), refreshUser);

  const canSeeAdminOnlyItem = (item) => {
    if (!item.adminOnly) return true;
    if (activeModule === 'administrativo') {
      return canAccessAdministrativoConfig(effectiveUser);
    }
    return canConfigureModule(effectiveUser, activeModule);
  };

  // Fechar sidebar ao clicar em um item no mobile (memoizado)
  const handleNavClick = useCallback(() => {
    if (window.innerWidth <= 768) {
      setSidebarOpen(false);
    }
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Detectar qual módulo está ativo (menu lateral)
  const getActiveModule = () => {
    const path = location.pathname;
    if (path.startsWith('/chat')) {
      try {
        return sessionStorage.getItem('orion_active_module') || 'crm';
      } catch {
        return 'crm';
      }
    }
    return getActiveModuleFromPath(path);
  };

  const activeModule = getActiveModule();

  // Menu do CRM (padrão)
  const crmMenuItems = [
    { path: '/comercial', icon: FiHome, label: 'Dashboard' },
    { path: '/comercial/clientes', icon: FiUsers, label: 'Clientes' },
    { path: '/comercial/produtos', icon: FiPackage, label: 'Produtos' },
    { path: '/comercial/propostas', icon: FiFileText, label: 'Propostas' },
    { path: '/comercial/lista-precos', icon: FiDollarSign, label: 'Lista de Preços' },
    { path: '/comercial/industrializacao', icon: FiLayers, label: 'Industrialização' },
    { path: '/comercial/aprovacoes', icon: FiCheckCircle, label: 'Aprovações' },
    { path: '/comercial/ordens-servico', icon: FiTool, label: 'Ordens de Serviço' },
    { path: '/comercial/atividades', icon: FiCalendar, label: 'Atividades' },
    { path: '/comercial/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/comercial/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/comercial/relatorios', icon: FiBarChart2, label: 'Relatórios' },
    { path: '/comercial/maquinas-vendidas', icon: FiMap, label: 'Máquinas Vendidas' },
    { path: '/comercial/custos-viagens', icon: FiDollarSign, label: 'Custos de Viagens' },
  ];

  // Menu do módulo de Compras
  const comprasMenuItems = [
    // 24/11/2026: o modulo ganhou uma tela de inicio (rota index); antes abria em branco.
    { path: '/compras', icon: FiHome, label: 'Início' },
    { path: '/compras/solicitacoes', icon: FiCheckCircle, label: 'Solicitações de Compra' },
    { path: '/compras/fornecedores', icon: FiTruck, label: 'Fornecedores' },
    { path: '/compras/fornecedores-homologados', icon: FiPackage, label: 'Fornecedores homologados' },
    { path: '/compras/pedidos', icon: FiShoppingCart, label: 'Pedidos de Compra' },
    { path: '/compras/cotacoes', icon: FiFileText2, label: 'Cotações' },
    // Etapa 192 (RN-192.10): cadastro de material pelo Compras (lista, incluir, editar) — portas `/api/compras/materiais/...`.
    { path: '/compras/materiais', icon: FiLayers, label: 'Materiais' },
    // Etapa 211 (RN-211.01): familias e subfamilias de material, cadastradas so no Compras.
    { path: '/compras/familias', icon: FiGrid, label: 'Famílias' },
    // Etapa 215 (RN-215.01): tipos de material e categorias, cadastrados so no Compras.
    { path: '/compras/tipos-material', icon: FiPackage, label: 'Tipos de Material' },
    { path: '/compras/categorias', icon: FiTag, label: 'Categorias' },
    // Etapa 331 (RN-PC.20): departamentos do pedido e da requisicao (os do sistema e os extras).
    { path: '/compras/departamentos', icon: FiUsers, label: 'Departamentos' },
    { path: '/compras/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/compras/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/almoxarifado/recebimentos', icon: FiPackage, label: 'Recebimento NF/Material' },
  ];

  // Menu do módulo Financeiro (estilo Painel Financeiro / FinanceHub)
  const financeiroMenuItems = [
    { path: '/financeiro/dashboard', icon: FiGrid, label: 'Dashboard' },
    { path: '/financeiro/contas-pagar', icon: FiTrendingDown, label: 'Contas a Pagar' },
    { path: '/financeiro/contas-receber', icon: FiTrendingUp, label: 'Contas a Receber' },
    { path: '/financeiro/fluxo-caixa', icon: FiBarChart2, label: 'Fluxo de Caixa' },
    { path: '/financeiro/relatorios', icon: FiBarChart2, label: 'Relatórios' },
    { path: '/financeiro/bancos', icon: FiCreditCard, label: 'Conciliação Bancária' },
    { path: '/financeiro/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/financeiro/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/almoxarifado/recebimentos', icon: FiPackage, label: 'Entrada de NF' },
  ];

  // Menu do módulo Operacional (Fábrica)
  const operacionalMenuItems = [
    { path: '/fabrica/ordens-servico', icon: FiFileText2, label: 'Ordens de Serviço' },
    { path: '/fabrica/producao', icon: FiBriefcase, label: 'Produção' },
    { path: '/fabrica/equipamentos', icon: FiPackage, label: 'Equipamentos' },
    { path: '/fabrica/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/fabrica/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
  ];

  // Menu do módulo Frota — por perfil (Frota Etapa 1, T7): MOTORISTA ve so "Meu painel" e as requisicoes; a lista mora em
  // frotas/frotaMenu.js e o perfil sai de perfilFrota, a mesma regua do servidor.
  const frotaMenuItems = menuFrotaDoPerfil(perfilFrota(effectiveUser));

  const todolistMenuItems = [
    { path: '/todolist', icon: FiCheckSquare, label: 'Quadro Kanban' },
  ];

  // Menu do módulo Admin
  const adminMenuItems = [
    { path: '/admin/usuarios', icon: FiUsers, label: 'Usuários' },
    { path: '/admin/permissoes', icon: FiShield, label: 'Permissões' },
    { path: '/admin/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/admin/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
  ];

  // Menu do módulo Cálculos de Engenharia
  const engenhariaMenuItems = [
    { path: '/engenharia', icon: FiSliders, label: 'Início' },
    { path: '/engenharia/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/engenharia/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/engenharia/solicitacao-material-escritorio', icon: FiShoppingCart, label: 'Material escritório' },
    { path: '/engenharia/calculo-tampo', icon: FiCircle, label: 'Cálculo de Tampo' },
    { path: '/engenharia/calculo-volume', icon: FiDroplet, label: 'Cálculo de Volume' },
    { path: '/engenharia/calculo-motor-impelidor', icon: FiZap, label: 'Motor + Impelidor' },
    { path: '/engenharia/selecao-agitadores', icon: FiLayers, label: 'Seleção de Agitadores' },
  ];

  // Menu do módulo Almoxarifado
  const almoxarifadoMenuItems = [
    { path: '/almoxarifado', icon: FiArchive, label: 'Dashboard' },
    // Etapa 15: ler o QR de uma etiqueta (6c) = navegar direto para a tela do item
    { path: '/almoxarifado/scanner', icon: FiCamera, label: 'Scanner' },
    { path: '/almoxarifado/materiais', icon: FiList, label: 'Materiais' },
    { path: '/almoxarifado/requisicoes', icon: FiCheckCircle, label: 'Requisições (almox.)' },
    { path: '/almoxarifado/fila-separacao', icon: FiInbox, label: 'Fila de separação' },
    { path: '/almoxarifado/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/almoxarifado/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/almoxarifado/recebimentos', icon: FiPackage, label: 'Recebimentos' },
    { path: '/almoxarifado/inspecoes', icon: FiCheckSquare, label: 'Inspeções' },
    // Etapa 43: o documento NUMERADO (NC-...) que nasce da divergencia de recebimento e da
    // reprovacao de inspecao. Vizinho de "Inspeções" de proposito — e a continuacao daquele
    // fluxo (reprovou -> abre NC -> a Qualidade decide), nao um assunto novo. Sem adminOnly,
    // mesmo criterio de alertas/notificacoes: a listagem e leitura (so `auth`) e quem barra a
    // decisao e o backend; o chao de fabrica tem o que ver aqui dentro.
    // FiAlertOctagon, nao FiAlertTriangle — o triangulo ja e "Alertas" (condicao a vigiar) e o
    // octogono e a placa de PARE: documento aberto que espera decisao, nao aviso que se resolve
    // sozinho quando a condicao passa.
    { path: '/almoxarifado/nao-conformidades', icon: FiAlertOctagon, label: 'Não Conformidades' },
    { path: '/almoxarifado/movimentacoes', icon: FiActivity, label: 'Movimentações' },
    { path: '/almoxarifado/lotes', icon: FiLayers, label: 'Lotes e Séries' },
    { path: '/almoxarifado/devolucoes', icon: FiCornerUpLeft, label: 'Devoluções' },
    // Etapa 8: "Devoluções" acima é a da Etapa 7 (o material VOLTA para o estoque); a devolução
    // AO cliente mora dentro desta tela, e é o movimento oposto. Nomes vizinhos de propósito
    // separados por rótulo — "Materiais de Clientes" é onde se olha o que é de terceiro.
    { path: '/almoxarifado/materiais-cliente', icon: FiBriefcase, label: 'Materiais de Clientes' },
    // Etapa 8b: "Remessas a Terceiros" é material NOSSO que está FORA do prédio para beneficiar.
    // Não confundir com "Devoluções" (Etapa 7, o material volta PARA o estoque) nem com "Materiais
    // de Clientes" (Etapa 8, material que é de outro dono e está AQUI).
    { path: '/almoxarifado/remessas-terceiros', icon: FiTruck, label: 'Remessas a Terceiros' },
    // Etapa 9: "Sobras e Retalhos" e o pedaco que SOBROU de cortar uma chapa/tubo/barra — nao
    // confundir com "Devoluções" (Etapa 7, a peça inteira que volta ao estoque) nem com "Materiais
    // de Clientes" (Etapa 8, o dono e outro). O retalho pode ate ser de material de cliente (o
    // dono e herdado), mas o que o separa das Devoluções e a ORIGEM: aqui nasceu de um corte, com
    // dimensao remanescente registrada — la, voltou inteiro do chao de fabrica.
    { path: '/almoxarifado/sobras', icon: FiScissors, label: 'Sobras e Retalhos' },
    // Etapa 9b: ferramenta e PATRIMONIO emprestavel (furadeira, paquimetro...), nao estoque —
    // tela nova para emprestimo/devolucao, manutencao, avaria/perda e calibracao (design D9).
    { path: '/almoxarifado/ferramentas', icon: FiTool, label: 'Ferramentas' },
    // Etapa 178: entrega de EPI ao colaborador com assinatura na tela (NR-6). Sem adminOnly, mesmo criterio de reposicao/alertas:
    // desde a Fase 5 a entrega e as leituras (lista, ficha, cadeia) exigem requirePermission('entregar_epi') no servidor; a tela,
    // sem a acao, so mostra o aviso.
    { path: '/almoxarifado/epi', icon: FiUserCheck, label: 'Entrega de EPI' },
    // Etapa 11: sugestao de compra por fornecedor, estoque parado e acompanhamento das
    // solicitacoes — gate proprio (gerenciar_reposicao) resolvido pelo backend, sem adminOnly
    // aqui (o perfil COMPRAS/GESTOR tambem acessa, nao so admin do modulo).
    { path: '/almoxarifado/reposicao', icon: FiShoppingCart, label: 'Reposição e Compras' },
    // Etapa 12: fila de notificacoes (e-mails de movimentacao, dividas das etapas 7-11 e
    // alertas novos) — gate proprio (gerenciar_notificacoes) resolvido pelo backend, sem
    // adminOnly aqui (o painel de erro por 403 e quem barra o restante do perfil, mesmo
    // criterio de reposicao acima).
    // Etapa 16: central de alertas AO VIVO (calibracao, quarentena, requisicao atrasada...) —
    // gate proprio (ver_alertas) resolvido pelo backend, sem adminOnly aqui (mesmo criterio de
    // reposicao/notificacoes: o painel de sem-permissao e quem barra o restante do perfil).
    // FiAlertTriangle, nao um segundo sino — decisao da Etapa 12 mantida (dois sinos para
    // coisas diferentes confundem); "Notificações" logo abaixo e a FILA de e-mails, esta tela
    // e a CONDICAO atual.
    { path: '/almoxarifado/alertas', icon: FiAlertTriangle, label: 'Alertas' },
    // Icone de e-mail, nao FiBell — o sino ja e o do painel global de notificacoes no header
    // (nit da revisao da Task 4: dois sinos para coisas diferentes confundem).
    { path: '/almoxarifado/notificacoes', icon: FiMail, label: 'Notificações' },
    // Etapa 13: registro único de relatórios (17 tipos + indicadores, Task 2) por trás de uma
    // tela genérica dirigida pela lista — gate por relatório resolvido pelo backend (RN-01/02),
    // sem adminOnly aqui (mesmo critério de reposicao/notificacoes acima: quem não pode ver um
    // relatório gated simplesmente não o vê na lista). Ícone igual ao de "Relatórios" nos
    // outros módulos (comercial/financeiro/frota) — ainda não usado dentro do menu do
    // almoxarifado.
    { path: '/almoxarifado/relatorios', icon: FiBarChart2, label: 'Relatórios' },
    { path: '/almoxarifado/reservas', icon: FiLock, label: 'Reservas' },
    { path: '/almoxarifado/conferencias', icon: FiClipboard, label: 'Conferência' },
    { path: '/almoxarifado/mapa', icon: FiMap, label: 'Mapa de Áreas' },
    // Etapa 22: trilha de auditoria (quem mexeu em que, quando, e o que mudou). COM adminOnly,
    // ao contrario de alertas/notificacoes/relatorios: la o gate do backend e um perfil
    // operacional (ver_alertas, gerenciar_notificacoes) e o chao de fabrica tem o que ver aqui
    // dentro; aqui o gate e `configurar`, que e admin de fato, entao deixar o item visivel para
    // os demais perfis so produziria 403. Vizinho de "Configuracoes" de proposito — os dois
    // itens do menu que exigem `configurar` ficam juntos.
    { path: '/almoxarifado/auditoria', icon: FiShield, label: 'Auditoria', adminOnly: true },
    { path: '/almoxarifado/configuracoes', icon: FiSettings, label: 'Configurações', adminOnly: true },
  ];

  // Menu do módulo Engenharia / Projetos (separado)
  const engenhariaProjetosMenuItems = [
    { path: '/engenharia-projetos', icon: FiBriefcase, label: 'Início' },
    { path: '/engenharia-projetos/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/engenharia-projetos/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
    { path: '/engenharia-projetos/solicitacao-material-escritorio', icon: FiShoppingCart, label: 'Solicitação (cesta)' },
    { path: '/engenharia-projetos/cadastro-materiais-escritorio', icon: FiPackage, label: 'Cadastro materiais' },
    { path: '/engenharia-projetos/minhas-solicitacoes', icon: FiCheckCircle, label: 'Minhas solicitações' },
  ];

  // Menu do módulo Administrativo
  const administrativoMenuItems = [
    { path: '/configuracoes', icon: FiSettings, label: 'Configurações', adminOnly: true },
    { path: '/configuracoes/requisicoes-material/nova', icon: FiClipboard, label: 'Solicitar Material' },
    { path: '/configuracoes/requisicoes-material', icon: FiList, label: 'Minhas Requisições' },
  ];

  // Selecionar menu baseado no módulo ativo
  const getMenuItems = () => {
    switch (activeModule) {
      case 'compras':
        return comprasMenuItems;
      case 'financeiro':
        return financeiroMenuItems;
      case 'operacional':
        return operacionalMenuItems;
      case 'frota':
        return frotaMenuItems;
      case 'todolist':
        return todolistMenuItems;
      case 'admin':
        return adminMenuItems;
      case 'administrativo':
        return administrativoMenuItems;
      case 'engenharia':
        return engenhariaMenuItems;
      case 'engenharia_projetos':
        return engenhariaProjetosMenuItems;
      case 'almoxarifado':
        return almoxarifadoMenuItems;
      default:
        return crmMenuItems;
    }
  };

  const menuItems = [...getMenuItems(), CHAT_MENU_ITEM];

  return (
    <div className="layout">
      {/* O fundo animado do celular (FundoAppMobile, as tres manchas de cor) saiu em 27/11/2026: "acho a tematica horrivel do app,
          esse fundo meio colorido". O fundo agora e liso (apple-theme.css, "Fundo liso"). */}
      <div className="orion-version-badge" aria-hidden="true">Orion {VERSAO_SISTEMA}</div>
      {/* Barra de topo do celular: a marca (logo GMP) sempre visivel, como num app.
          No desktop a marca ja esta na sidebar, entao o CSS esconde esta. */}
      <header className="mobile-topbar">
        <img src="/orion-mark.svg" alt="Orion" className="mobile-topbar__logo" />
        {/* O catavento da GMP tambem no celular (24/11: "em todos os dashboards"). */}
        <CataventoGMP size={24} modo="entrada" className="mobile-topbar__catavento" title="GMP Industriais" />
      </header>
      {animatedBackgroundEnabled && <AnimatedBackground />}
      <div className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <img src="/orion-mark.svg" alt="Orion" className="logo-image" />
            {/* A palavra "Orion" e desenhada pelo CSS (::after); a versao fica ao lado dela. */}
            <span className="sidebar-versao" title={`Versão ${VERSAO_SISTEMA}`}>{VERSAO_SISTEMA}</span>
          </div>
          <div className="sidebar-header-actions">
            <PreferenciasMenu key="preferencias-menu-fixed" />
          </div>
        </div>
        <nav className="sidebar-nav" ref={navRef}>
          <button
            className="nav-item nav-item-button nav-item-module-selector"
            onClick={() => {
              navigate('/');
              handleNavClick();
            }}
            title="Selecionar Módulo"
          >
            <FiGrid />
            {sidebarOpen && <span>Selecionar Módulo</span>}
          </button>
          {menuItems.map((item) => {
            if (item.adminOnly) {
              if (!permissionsReady) return null;
              if (!canSeeAdminOnlyItem(item)) return null;
            }
            const Icon = item.icon;
            // Verificar se a rota está ativa
            let isActive = false;
            
            // Se for o Dashboard, só ativo quando está exatamente em /comercial
            if (item.path === '/comercial' || item.path === '/compras') {
              // raiz do modulo: so ativa na propria raiz, senao ficaria acesa em todas as abas
              isActive = location.pathname === item.path;
            } else if (item.path === '/chat') {
              isActive = location.pathname === '/chat';
            } else {
              // Para outras rotas, verificar se começa com o path
              // Ex: /comercial/produtos ou /comercial/produtos/novo devem ativar "Produtos"
              isActive = location.pathname === item.path || 
                        location.pathname.startsWith(item.path + '/');
            }
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={handleNavClick}
                onMouseEnter={() => prefetchRoute(item.path)}
                onFocus={() => prefetchRoute(item.path)}
              >
                <Icon />
                {sidebarOpen && <span>{item.label}</span>}
                {item.path === '/chat' && chatUnread > 0 && sidebarOpen && (
                  <span className="chat-nav-badge">{chatUnread > 99 ? '99+' : chatUnread}</span>
                )}
              </Link>
            );
          })}
        </nav>
        {/* A marca da empresa na barra lateral (24/11/2026): o P.O. achou a barra
            "sem vida" e pediu "GMP Industriais e o catavento em todos os dashboards".
            Como a barra esta em toda tela de modulo, este e o lugar unico. */}
        <div className="sidebar-marca" aria-label="GMP Industriais">
          <CataventoGMP size={44} modo="entrada" title="GMP Industriais" />
          {sidebarOpen && (
            <span className="sidebar-marca__texto" aria-hidden="true"><b>GMP</b> Industriais</span>
          )}
        </div>
        <div className="sidebar-footer">
          <div className="user-info">
            {/* Etapa 82 (RN-82.05): foto_src e a URL ASSINADA (a pasta exige ?exp=&sig=). Se ela
                falhar (vencida no localStorage com /auth/me fora do ar), some e fica como "sem foto". */}
            <AvatarUsuario
              fotoSrc={user?.foto_src}
              className="user-avatar-mini"
              alt={user?.nome || 'Perfil'}
            />
            {sidebarOpen && (
              <div className="user-info-text">
                <div className="user-name">{user?.nome}</div>
                <div className="user-role">
                  {(() => {
                    const nivel = nivelAcessoUsuario(user);
                    return (
                      <span className={`user-access-tier tier-${nivel.tier}`}>
                        {nivel.label}
                      </span>
                    );
                  })()}
                </div>
                {(() => {
                  const mods = modulosDoUsuario(user);
                  if (mods.length === 0) return null;
                  return (
                    <div className="user-modulos-badges">
                      {mods.map((key) => {
                        const meta = MODULOS_META[key];
                        if (!meta) return null;
                        const Icon = meta.icon;
                        return (
                          <span
                            key={key}
                            className="modulo-badge"
                            style={{ background: meta.gradient }}
                            title={meta.nome}
                          >
                            <Icon />
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
          {/* Instalar o app: fica aqui porque e o rodape que o usuario ja conhece (Minha
              Conta / Sair). O proprio componente se esconde quando ja esta instalado ou
              quando o navegador nao oferece instalacao. */}
          <BotaoInstalarApp compacto={!sidebarOpen} />
          {(isSystemAdmin(user) || user?.pode_editar_conta !== 0) && (
            <Link to="/minha-conta" className="account-button" title="Minha Conta">
              <FiSettings />
              {sidebarOpen && <span>Minha Conta</span>}
            </Link>
          )}
          <button className="logout-button" onClick={handleLogout} title="Sair">
            <FiLogOut />
            {sidebarOpen && <span>Sair</span>}
          </button>
        </div>
      </div>
      <div className="main-content" ref={mainRef}>
        {/* Botão hambúrguer para mobile */}
        {!sidebarOpen && (
          <button 
            className="mobile-menu-toggle"
            onClick={() => setSidebarOpen(true)}
          >
            <FiMenu />
          </button>
        )}
        {/* Overlay para fechar sidebar no mobile */}
        {/* Barra inferior: so aparece no celular (media query no CSS). Recebe os MESMOS
            `menuItems` da sidebar — uma segunda lista divergiria das permissoes. */}
        <BarraInferiorMobile
          itens={menuItems}
          chatUnread={chatUnread}
          menuAberto={sidebarOpen}
          aoAbrirMenu={() => setSidebarOpen((v) => !v)}
        />
        {sidebarOpen && (
          <div 
            className="sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <ModuleSplash>
          <ErrorBoundary>
            <Suspense fallback={<RouteLoading module={activeModule === 'crm' ? 'comercial' : activeModule} />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </ModuleSplash>
      </div>
      <BuscaGlobal isOpen={buscaGlobalOpen} onClose={() => setBuscaGlobalOpen(false)} />
      <ReportBuilder isOpen={reportBuilderOpen} onClose={() => setReportBuilderOpen(false)} />
      <WorkflowEngine isOpen={workflowEngineOpen} onClose={() => setWorkflowEngineOpen(false)} />
      <HelpSearch isOpen={helpSearchOpen} onClose={() => setHelpSearchOpen(false)} />
    </div>
  );
};

export default Layout;

