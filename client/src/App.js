import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ProtectedModuleRoute from './components/ProtectedModuleRoute';
import ProtectedModuleConfigRoute from './components/ProtectedModuleConfigRoute';
import ProtectedAlmoxConfigRoute from './components/ProtectedAlmoxConfigRoute';
import ErrorBoundary from './components/ErrorBoundary';
import ModuleLoading from './components/ModuleLoading';
import LeitorQrGlobal from './components/LeitorQrGlobal';
import { RequisicoesMaterialProvider } from './components/almoxarifado/RequisicoesMaterialContext';
import { MODULOS_REQUISICAO } from './config/requisicoesMaterialConfig';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';
import './styles/glass-override.css';
/* A pele do aplicativo de celular. A ORDEM importa: o glass-override acima usa
   !important em body, inputs e tabelas, e empate de !important se decide por
   quem vem depois no pacote. Este import tem de continuar sendo o ultimo. */
import './styles/app-glass.css';
/* Tema visual Apple do sistema inteiro (computador e celular). Entra DEPOIS do
   app-glass pela mesma regra acima: empate de !important vai para quem vem por
   ultimo. E so CSS — nenhuma funcao muda. */
import './styles/apple-theme.css';
/* A COMPOSICAO das telas (iOS no celular, macOS no computador): Launchpad,
   lista agrupada, large title, source list, toolbar. Depois do tema, pela
   mesma regra de ordem. Tambem so CSS. */
import './styles/apple-structure.css';
import './styles/apple-charts.css';
import './styles/apple-desktop.css';
import './styles/apple-launchpad.css';
import './styles/apple-telas.css';
import './styles/apple-motion.css';
// Celular: o repasse "clean" (25/11/2026) — por ultimo, so ate 768px.
import './styles/apple-celular.css';
import Pagina404 from './components/Pagina404';
import {
  Login,
  Dashboard,
  OrionIntro,
  ComprasInicio,
  Onboarding,
  Clientes,
  ClienteForm,
  Projetos,
  ProjetoForm,
  PropostasList,
  PropostaForm,
  PropostaDetalhe,
  PropostaPreviewEditavel,
  Aprovacoes,
  ConfigTemplateProposta,
  EditorTemplateProposta,
  ProdutosPage,
  FamiliasDoGrupo,
  ProdutosPorFamilia,
  ProdutoForm,
  Atividades,
  ListaPrecos,
  OrdensIndustrializacao,
  OrdemIndustrializacao,
  Relatorios,
  MaquinasVendidas,
  CustosViagens,
  OrdensServicoComercial,
  OSComercialForm,
  Compras,
  ComprasSolicitacoesCompra,
  PedidoCompraForm,
  FornecedorForm,
  GruposFornecedores,
  FornecedoresDoGrupo,
  CotacaoForm,
  CompararCotacoes,
  PedidosDeCotacao,
  MateriaisCompras,
  FamiliasCompras,
  TiposMaterialCompras,
  CategoriasCompras,
  DepartamentosCompras,
  ItensFornecedor,
  Financeiro,
  Fabrica,
  OrdensServico,
  OSFormPage,
  Colaboradores,
  AtividadesColaboradores,
  ControlePresenca,
  HorasExtras,
  Equipamentos,
  ProducaoMES,
  ProducaoDashboard,
  OrdensProducao,
  OrdemProducaoFormPage,
  ApontamentosProducao,
  MaquinasProducao,
  ParadasProducao,
  RoteirosProducao,
  RelatoriosProducao,
  ConfiguracoesProducao,
  Configuracoes,
  UsuarioForm,
  Admin,
  Layout,
  CalculosEngenharia,
  CalculoTampo,
  CalculoVolume,
  CalculoMotorImpelidor,
  SelecaoAgitadores,
  CalculoPlataformas,
  TipoSelecao,
  SolicitacaoMaterialEscritorio,
  EngenhariaProjetosHome,
  CadastroMateriaisEscritorio,
  SolicitacaoMaterialEscritorioCesta,
  MinhasSolicitacoesCompra,
  FrotasDashboard,
  FrotasVeiculos,
  FrotasMotoristas,
  FrotasManutencoes,
  FrotasAbastecimentos,
  FrotasMultas,
  FrotasDocumentos,
  FrotasViagens,
  FrotasChecklists,
  FrotasDestinos,
  FrotasRelatorios,
  FrotasPortalMotorista,
  FrotasPerfisAcesso,
  AlmoxarifadoDashboard,
  MateriaisAlmoxarifado,
  MaterialAlmoxarifadoForm,
  MovimentacoesAlmoxarifado,
  ConferenciaEstoque,
  RequisicoesList,
  RequisicaoForm,
  FilaSeparacao,
  RequisicoesMaterialNovaPage,
  RequisicoesMaterialListaPage,
  ConfiguracoesAlmoxarifado,
  MapaLocalizacoesAlmoxarifado,
  RecebimentosAlmoxarifado,
  ScannerAlmoxarifado,
  ReservasAlmoxarifado,
  InspecoesAlmoxarifado,
  NaoConformidadesAlmoxarifado,
  LotesAlmoxarifado,
  DevolucoesAlmoxarifado,
  MateriaisClienteAlmoxarifado,
  RemessasTerceirosAlmoxarifado,
  SobrasAlmoxarifado,
  FerramentasAlmoxarifado,
  EpiAlmoxarifado,
  ReposicaoAlmoxarifado,
  AlertasAlmoxarifado,
  NotificacoesAlmoxarifado,
  RelatoriosAlmoxarifado,
  AuditoriaAlmoxarifado,
  ChatPage,
  MinhaConta,
  TodolistBoard,
} from './routes/lazyModules';
// Etapa 192: o formulario de material com as portas do Compras (rotas Materiais do Compras, abaixo).
import { ROTAS_COMPRAS } from './components/almoxarifado/rotasCadastroMaterial';
import { MaterialVer, EditarMaterialVirouVer, NovoMaterialVirouLista } from './components/almoxarifado/MaterialSoConsulta';

const PrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const [showTipoSelecao, setShowTipoSelecao] = useState(false);
  const location = useLocation();

  // Verificar se a rota atual é uma rota protegida de módulo
  const isProtectedModuleRoute = () => {
    const path = location.pathname;
    return path.startsWith('/comercial') ||
           path.startsWith('/chat') ||
           path.startsWith('/frota') ||
           path.startsWith('/todolist') ||
           path.startsWith('/compras') || 
           path.startsWith('/financeiro') || 
           path.startsWith('/fabrica') ||
           path.startsWith('/almoxarifado') ||
           path.startsWith('/engenharia') ||
           path.startsWith('/configuracoes') ||
           path.startsWith('/admin');
  };

  useEffect(() => {
    if (!loading && user) {
      // Se estiver na rota raiz, SEMPRE mostrar seleção de módulos
      if (location.pathname === '/') {
        setShowTipoSelecao(true);
        return;
      }

      // Se estiver tentando acessar uma rota protegida, NUNCA mostrar TipoSelecao
      if (isProtectedModuleRoute()) {
        setShowTipoSelecao(false);
        return;
      }

      // Para qualquer outra rota, não mostrar TipoSelecao
      setShowTipoSelecao(false);
    } else if (!loading && !user) {
      setShowTipoSelecao(false);
    }
  }, [user, loading, location.pathname]);


  if (loading) {
    return <ModuleLoading module="sistema" compact />;
  }

  if (!user) {
    return <Navigate to="/login" />;
  }

  // Se estiver na rota raiz, sempre mostrar tela de seleção de módulos
  if (location.pathname === '/' && user) {
    return (
      <TipoSelecao
          onClose={() => {}}
          forceShow={true}
        />
    );
  }

  // Se não visualizou os módulos e não está na raiz, mostrar tela de seleção
  if (showTipoSelecao) {
    return (
      <TipoSelecao
          onClose={() => {
            try {
              sessionStorage.setItem('modulosVisualizados', 'true');
            } catch (error) {
              console.error('Erro ao salvar módulos visualizados:', error);
            }
            setShowTipoSelecao(false);
          }}
          forceShow={false}
        />
    );
  }

  // Garantir que sempre retorne algo
  if (children) {
    return children;
  }

  // Fallback caso children não esteja disponível
  return <ModuleLoading module="sistema" compact />;
};

/**
 * A tabela de rotas, exportada de proposito (Etapa 38, Task 5).
 *
 * Ela e EXPORTADA porque a regua das rotas novas depende de exercitar esta tabela: um teste que
 * montasse a tela solta passaria com `App.js` sem rota nenhuma declarada — foi exatamente esse o
 * furo da aba "Pedidos de Compra" do modulo Compras, cujos dois `<Link>` existiam sem rota que os
 * casasse. Consumidor: `components/compras/PedidoCompraForm.test.js`.
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <TipoSelecao forceShow={true} />
          </PrivateRoute>
        }
      />
      <Route
        path="/chat"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<ChatPage />} />
      </Route>
      {/* Minha Conta — acessível a qualquer usuário autenticado (página standalone) */}
      <Route
        path="/minha-conta"
        element={
          <PrivateRoute>
            <MinhaConta />
          </PrivateRoute>
        }
      />
      <Route
        path="/comercial"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="comercial" nomeModulo="Comercial">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/novo" element={<ClienteForm />} />
        <Route path="clientes/editar/:id" element={<ClienteForm />} />
        <Route path="projetos" element={<Projetos />} />
        <Route path="projetos/novo" element={<ProjetoForm />} />
        <Route path="projetos/editar/:id" element={<ProjetoForm />} />
        <Route path="propostas" element={<PropostasList />} />
        <Route path="propostas/detalhe/:id" element={<PropostaDetalhe />} />
        <Route path="propostas/:id/preview-editavel" element={<PropostaPreviewEditavel />} />
        <Route path="propostas/nova" element={<PropostaForm />} />
        <Route path="propostas/editar/:id" element={<PropostaForm />} />
        <Route path="propostas/config-template" element={<ConfigTemplateProposta />} />
        <Route path="propostas/editor-template" element={<EditorTemplateProposta />} />
        <Route path="aprovacoes" element={<Aprovacoes />} />
        <Route path="ordens-servico" element={<OrdensServicoComercial />} />
        <Route path="ordens-servico/nova/:propostaId" element={<OSComercialForm />} />
        <Route path="ordens-servico/editar/:id" element={<OSFormPage />} />
        <Route path="produtos" element={<ProdutosPage />} />
        <Route path="produtos/grupo/:grupoId" element={<FamiliasDoGrupo />} />
        <Route path="produtos/familia/:id" element={<ProdutosPorFamilia />} />
        <Route path="produtos/novo" element={<ProdutoForm />} />
        <Route path="produtos/editar/:id" element={<ProdutoForm />} />
        <Route path="atividades" element={<Atividades />} />
        <Route path="lista-precos" element={<ListaPrecos />} />
        <Route path="industrializacao" element={<OrdensIndustrializacao />} />
        <Route path="industrializacao/:id" element={<OrdemIndustrializacao />} />
        <Route path="relatorios" element={<Relatorios />} />
        <Route path="maquinas-vendidas" element={<MaquinasVendidas />} />
        <Route path="custos-viagens" element={<CustosViagens />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="comercial" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="comercial" />} />
        <Route path="usuarios/novo" element={<UsuarioForm />} />
        <Route path="usuarios/editar/:id" element={<UsuarioForm />} />
      </Route>
      <Route
        path="/frota"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="frota" nomeModulo="Frota">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<FrotasDashboard />} />
        <Route path="veiculos" element={<FrotasVeiculos />} />
        <Route path="motoristas" element={<FrotasMotoristas />} />
        <Route path="manutencoes" element={<FrotasManutencoes />} />
        <Route path="abastecimentos" element={<FrotasAbastecimentos />} />
        <Route path="multas" element={<FrotasMultas />} />
        <Route path="documentos" element={<FrotasDocumentos />} />
        <Route path="viagens" element={<FrotasViagens />} />
        <Route path="checklists" element={<FrotasChecklists />} />
        <Route path="destinos" element={<FrotasDestinos />} />
        <Route path="relatorios" element={<FrotasRelatorios />} />
        <Route path="motorista" element={<FrotasPortalMotorista />} />
        <Route path="perfis" element={<FrotasPerfisAcesso />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="frota" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="frota" />} />
      </Route>
      <Route
        path="/todolist"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="todolist" nomeModulo="TODOLIST">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<TodolistBoard />} />
      </Route>
      <Route
        path="/compras"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="compras" nomeModulo="Compras">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        {/* 24/11/2026: /compras abria em branco (sem index, o `*` rendia o generico sem aba).
            Agora abre no Inicio do modulo: numeros e atalhos para as areas. */}
        <Route index element={<ComprasInicio />} />
        <Route path="solicitacoes" element={
          <ComprasSolicitacoesCompra />
        } />
        <Route path="*" element={
          <Compras />
        } />
        <Route path="fornecedores" element={
          <Compras />
        } />
        <Route path="pedidos" element={
          <Compras />
        } />
        {/* Etapa 38, Task 5: as duas rotas que faltavam. `Compras.js` ja escrevia os dois `<Link>`
            — o botao "Novo Pedido" (`/compras/pedidos/novo`) e o lapis de cada linha
            (`/compras/pedidos/editar/:id`) — e nao havia rota que os casasse: clicar voltava para a
            propria lista, e com isso a criacao de pedido (e a Etapa 37 inteira, que recebe contra
            pedido) era inalcancavel por clique. `editar/:id` e nao `:id` de proposito: e o caminho
            que o `<Link>` existente ja aponta, e `:id` casaria tambem `/novo`. */}
        {/* Etapa 322 (B129): `key` diferente nas duas rotas. Sem ela o React Router reaproveita o MESMO formulario ao ir do pedido
            aberto para `novo?copiar=` (botao Copiar pedido), e o estado do pedido editado (numero, status gravado, cancelamento)
            vazaria na copia. */}
        <Route path="pedidos/novo" element={
          <PedidoCompraForm key="novo" />
        } />
        <Route path="pedidos/editar/:id" element={
          <PedidoCompraForm key="editar" />
        } />
        {/* Etapa 40 (branch) e Etapa 34 (main) criaram as MESMAS duas rotas — os dois caminhos da
            aba Fornecedores que caiam no `*`. Mantida uma copia so; o FornecedorForm e o da Etapa 34. */}
        <Route path="fornecedores/novo" element={<FornecedorForm />} />
        <Route path="fornecedores/editar/:id" element={<FornecedorForm />} />
        <Route path="cotacoes" element={
          <Compras />
        } />
        <Route path="fornecedores-homologados" element={
          <GruposFornecedores />
        } />
        <Route path="fornecedores-homologados/grupo/:grupoId" element={
          <FornecedoresDoGrupo />
        } />
        <Route path="fornecedores-homologados/fornecedor/:fornecedorId" element={
          <ItensFornecedor />
        } />
        {/* Etapa 40, Task 5: os dois caminhos da aba Cotações que caiam no `*` */}
        <Route path="cotacoes/nova" element={<CotacaoForm />} />
        <Route path="cotacoes/editar/:id" element={<CotacaoForm />} />
        {/* Etapa 304 (RN-304.02): comparar as cotacoes marcadas na aba (so leitura). */}
        <Route path="cotacoes/comparar" element={<CompararCotacoes />} />
        {/* Etapa 367 (RN-367.01): os pedidos de cotacao — sob `cotacoes/` para o menu lateral continuar marcando Cotacoes. */}
        <Route path="cotacoes/pedidos" element={<PedidosDeCotacao />} />
        {/* Etapa 192 (RN-192.10): Materiais no Compras — a lista e o MESMO formulario do Almoxarifado, pelas portas do
            Compras (ROTAS_COMPRAS). Sem estas rotas os tres caminhos cairiam no `*` (a lista de fornecedores). */}
        <Route path="materiais" element={<MateriaisCompras />} />
        <Route path="materiais/novo" element={<MaterialAlmoxarifadoForm rotas={ROTAS_COMPRAS} />} />
        <Route path="materiais/editar/:id" element={<MaterialAlmoxarifadoForm rotas={ROTAS_COMPRAS} />} />
        {/* Etapa 211 (RN-211.01): o cadastro de familias saiu do Almoxarifado. */}
        <Route path="familias" element={<FamiliasCompras />} />
        {/* Etapa 215 (RN-215.01): o cadastro de tipos de material e de categorias saiu do Almoxarifado. */}
        <Route path="tipos-material" element={<TiposMaterialCompras />} />
        <Route path="categorias" element={<CategoriasCompras />} />
        {/* Etapa 331 (RN-PC.20): os departamentos do pedido e da requisicao, cadastrados so no Compras. */}
        <Route path="departamentos" element={<DepartamentosCompras />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="compras" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="compras" />} />
      </Route>
      <Route
        path="/financeiro"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="financeiro" nomeModulo="Financeiro">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route path="*" element={
          <Financeiro />
        } />
        <Route path="contas-pagar" element={
          <Financeiro />
        } />
        <Route path="contas-receber" element={
          <Financeiro />
        } />
        <Route path="fluxo-caixa" element={
          <Financeiro />
        } />
        <Route path="dashboard" element={
          <Financeiro />
        } />
        <Route path="relatorios" element={
          <Financeiro />
        } />
        <Route path="bancos" element={
          <Financeiro />
        } />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="financeiro" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="financeiro" />} />
      </Route>
      <Route
        path="/fabrica"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="operacional" nomeModulo="Operacional">
              <Fabrica />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<ProducaoDashboard />} />
        <Route path="dashboard" element={<ProducaoDashboard />} />
        <Route path="ordens-producao" element={<OrdensProducao />} />
        <Route path="ordens-producao/nova" element={<OrdemProducaoFormPage />} />
        <Route path="ordens-producao/editar/:id" element={<OrdemProducaoFormPage />} />
        <Route path="apontamentos" element={<ApontamentosProducao />} />
        <Route path="maquinas" element={<MaquinasProducao />} />
        <Route path="paradas" element={<ParadasProducao />} />
        <Route path="roteiros" element={<RoteirosProducao />} />
        <Route path="relatorios" element={<RelatoriosProducao />} />
        <Route path="ordens-servico" element={<OrdensServico />} />
        <Route path="ordens-servico/editar/:id" element={<OSFormPage />} />
        <Route path="colaboradores" element={<Colaboradores />} />
        <Route path="atividades" element={<AtividadesColaboradores />} />
        <Route path="presenca" element={<ControlePresenca />} />
        <Route path="horas-extras" element={<HorasExtras />} />
        <Route path="equipamentos" element={<Equipamentos />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="operacional" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="operacional" />} />
        <Route path="producao-kanban" element={<ProducaoMES />} />
        <Route path="producao" element={<Navigate to="/fabrica/apontamentos" replace />} />
        <Route path="configuracoes" element={
          <ProtectedModuleConfigRoute module="operacional" redirectTo="/fabrica/dashboard">
            <ConfiguracoesProducao />
          </ProtectedModuleConfigRoute>
        } />
      </Route>
      <Route
        path="/engenharia"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="engenharia" nomeModulo="Cálculos de Engenharia">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<CalculosEngenharia />} />
        <Route path="solicitacao-material-escritorio" element={<SolicitacaoMaterialEscritorio />} />
        <Route path="calculo-tampo" element={<CalculoTampo />} />
        <Route path="calculo-volume" element={<CalculoVolume />} />
        <Route path="calculo-motor-impelidor" element={<CalculoMotorImpelidor />} />
        <Route path="selecao-agitadores" element={<SelecaoAgitadores />} />
        <Route path="calculo-plataformas" element={<CalculoPlataformas />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="engenharia" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="engenharia" />} />
      </Route>
      <Route
        path="/engenharia-projetos"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="engenharia_projetos" nomeModulo="Engenharia / Projetos">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<EngenhariaProjetosHome />} />
        <Route path="solicitacao-material-escritorio" element={<SolicitacaoMaterialEscritorioCesta />} />
        <Route path="cadastro-materiais-escritorio" element={<CadastroMateriaisEscritorio />} />
        <Route path="minhas-solicitacoes" element={<MinhasSolicitacoesCompra />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="engenharia_projetos" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="engenharia_projetos" />} />
      </Route>
      <Route
        path="/almoxarifado"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="almoxarifado" nomeModulo="Almoxarifado">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<AlmoxarifadoDashboard />} />
        <Route path="scanner" element={<ScannerAlmoxarifado />} />
        <Route path="materiais" element={<MateriaisAlmoxarifado />} />
        {/* Etapa 193 (RN-193.01): o cadastro de material e so do Compras — aqui so a ficha Ver; os caminhos antigos levam a ela
            (editar) ou a lista com o aviso (novo). */}
        <Route path="materiais/ver/:id" element={<MaterialVer />} />
        <Route path="materiais/novo" element={<NovoMaterialVirouLista />} />
        <Route path="materiais/editar/:id" element={<EditarMaterialVirouVer />} />
        <Route path="movimentacoes" element={<MovimentacoesAlmoxarifado />} />
        <Route path="movimentacoes/novo" element={<MovimentacoesAlmoxarifado />} />
        <Route path="conferencias" element={<ConferenciaEstoque />} />
        <Route path="requisicoes" element={
          <RequisicoesMaterialProvider override={MODULOS_REQUISICAO.almoxarifado}>
            <RequisicoesList />
          </RequisicoesMaterialProvider>
        } />
        <Route path="requisicoes/nova" element={
          <RequisicoesMaterialProvider override={MODULOS_REQUISICAO.almoxarifado}>
            <RequisicaoForm />
          </RequisicoesMaterialProvider>
        } />
        {/* Etapa 377 (RN-377.06): o mesmo formulario edita o rascunho */}
        <Route path="requisicoes/:id/editar" element={
          <RequisicoesMaterialProvider override={MODULOS_REQUISICAO.almoxarifado}>
            <RequisicaoForm />
          </RequisicoesMaterialProvider>
        } />
        {/* Etapa 64: a fila de separacao do almoxarife (so leitura; gate separar_emitir no servidor). */}
        <Route path="fila-separacao" element={<FilaSeparacao />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="almoxarifado" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="almoxarifado" />} />
        <Route path="recebimentos" element={<RecebimentosAlmoxarifado />} />
        <Route path="reservas" element={<ReservasAlmoxarifado />} />
        <Route path="inspecoes" element={<InspecoesAlmoxarifado />} />
        {/* Etapa 43: a divergencia/reprovacao virou documento numerado. Sem adminOnly e sem
            rota protegida — o GET da listagem e so `auth` (leitura), e quem barra a DECISAO e o
            requirePermission('decidir_nao_conformidade') do servidor. */}
        <Route path="nao-conformidades" element={<NaoConformidadesAlmoxarifado />} />
        <Route path="lotes" element={<LotesAlmoxarifado />} />
        <Route path="devolucoes" element={<DevolucoesAlmoxarifado />} />
        <Route path="materiais-cliente" element={<MateriaisClienteAlmoxarifado />} />
        <Route path="remessas-terceiros" element={<RemessasTerceirosAlmoxarifado />} />
        <Route path="sobras" element={<SobrasAlmoxarifado />} />
        <Route path="ferramentas" element={<FerramentasAlmoxarifado />} />
        {/* Etapa 178: entrega de EPI com assinatura (NR-6). Sem adminOnly: desde a Fase 5 a entrega E as leituras exigem
            requirePermission('entregar_epi') no servidor; a tela, sem a acao, so mostra o aviso. */}
        <Route path="epi" element={<EpiAlmoxarifado />} />
        <Route path="reposicao" element={<ReposicaoAlmoxarifado />} />
        <Route path="alertas" element={<AlertasAlmoxarifado />} />
        <Route path="notificacoes" element={<NotificacoesAlmoxarifado />} />
        <Route path="relatorios" element={<RelatoriosAlmoxarifado />} />
        {/* Etapa 22: trilha de auditoria. Gate REAL e o requirePermission('configurar') do
            backend (RN-01) — a tela ja barra visualmente pelo useAlmoxPermissoes, e o item de
            menu e adminOnly. */}
        <Route path="auditoria" element={<AuditoriaAlmoxarifado />} />
        <Route path="mapa" element={<MapaLocalizacoesAlmoxarifado />} />
        <Route path="configuracoes" element={<ProtectedAlmoxConfigRoute><ConfiguracoesAlmoxarifado /></ProtectedAlmoxConfigRoute>} />
      </Route>
      <Route
        path="/configuracoes"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="administrativo" nomeModulo="Administrativo">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={
          <ProtectedModuleConfigRoute administrativoConfig redirectTo="/">
            <Configuracoes />
          </ProtectedModuleConfigRoute>
        } />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="administrativo" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="administrativo" />} />
      </Route>
      <Route
        path="/admin"
        element={
          <PrivateRoute>
            <ProtectedModuleRoute modulo="admin" nomeModulo="Administração">
              <Layout />
            </ProtectedModuleRoute>
          </PrivateRoute>
        }
      >
        <Route index element={<Admin />} />
        {/* 24/11/2026: o menu aponta para estes dois caminhos e eles caiam na 404. */}
        <Route path="usuarios" element={<Admin abaInicial="usuarios" />} />
        <Route path="permissoes" element={<Admin abaInicial="permissoes" />} />
        <Route path="logs" element={<Admin abaInicial="logs" />} />
        <Route path="usuarios/novo" element={<UsuarioForm />} />
        <Route path="usuarios/editar/:id" element={<UsuarioForm />} />
        <Route path="requisicoes-material" element={<RequisicoesMaterialListaPage moduloKey="admin" />} />
        <Route path="requisicoes-material/nova" element={<RequisicoesMaterialNovaPage moduloKey="admin" />} />
      </Route>

      {/* Coringa do NIVEL DE CIMA. Os `path="*"` que aparecem acima sao internos
          de cada modulo (`/compras/xpto` cai na lista de compras); nenhum deles
          cobria um endereco desconhecido na raiz. Sem esta rota, `/qualquercoisa`
          nao casava com nada e o Router renderizava tela BRANCA, sem mensagem e
          sem saida. Fica por ultimo porque `*` casa com tudo. */}
      <Route path="*" element={<Pagina404 />} />
    </Routes>
  );
}

function App() {
  // A abertura (OrionIntro: tela escura com o passaro e "Sistema de Gestao
  // Industrial") saiu em 24/11/2026 — "essa tela deveria sumir". O componente
  // continua no repositorio; aqui ele simplesmente nunca e mostrado, e o tour de
  // boas-vindas, que antes era disparado ao fim da abertura, passa a ser
  // disparado na montagem (mesma regra: so se ainda nao foi concluido).
  const [showIntro, setShowIntro] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const onboardingCompleted = localStorage.getItem('onboarding_completed');
    if (onboardingCompleted === 'true') {
      setShowOnboarding(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowOnboarding(true), 500);
    return () => clearTimeout(timer);
  }, []);

  const handleIntroComplete = () => {
    try {
      sessionStorage.setItem('orion_intro_seen', 'true');
    } catch {
      // sessionStorage indisponível
    }
    setShowIntro(false);
    // Mostrar onboarding apenas se não foi completado
    const onboardingCompleted = localStorage.getItem('onboarding_completed');
    if (onboardingCompleted !== 'true') {
      setTimeout(() => {
        setShowOnboarding(true);
      }, 500);
    }
  };

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
  };

  return (
    <Router>
      <AuthProvider>
        <ThemeProvider>
          {/* Etapa 291: o leitor de QR por USB funciona em qualquer tela (precisa do roteador e da sessao) */}
          <LeitorQrGlobal />
          {showIntro ? (
            <OrionIntro onComplete={handleIntroComplete} />
          ) : (
            <>
              {showOnboarding && (
                <Onboarding
                  isOpen={showOnboarding}
                  onClose={() => setShowOnboarding(false)}
                  onComplete={handleOnboardingComplete}
                />
              )}
              <ErrorBoundary>
              <AppRoutes />
            </ErrorBoundary>
            </>
          )}
          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
            theme="colored"
          />
        </ThemeProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;

