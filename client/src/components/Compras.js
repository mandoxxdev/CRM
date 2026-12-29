import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import {
  FiPlus, FiSearch, FiEdit, FiTrash2, FiDownload, FiXCircle,
  FiShoppingCart, FiDollarSign,
  FiFilter, FiCalendar, FiTrendingUp, FiTrendingDown, FiPrinter, FiEye, FiCopy
} from 'react-icons/fi';
import PreviaPedido from './compras/PreviaPedido';
import { textoDoRecebido } from './compras/recebidoDoPedido';
import CancelarPedidoModal, { textoDoCancelamento } from './compras/CancelarPedidoModal';
import { exportToExcel } from '../utils/exportExcel';
import { formatarDataDoBanco } from '../utils/dataLocal';
import { baixarDocumentoPedido } from '../utils/baixarDocumentoPedido';
import { SkeletonTable } from './SkeletonLoader';
import { MIN_COMPARAR, MAX_COMPARAR, urlDaComparacao } from './compras/comparacaoDeCotacoes';
// Etapa 367 (RN-367.05 a 08): o filtro por pedido de cotacao (na URL), o vencido e os ids da comparacao do pedido.
import {
  pedidoDaBusca, urlDaAbaDoPedido, rotuloDoPedidoDeCotacao, hojeLocalISO, idsParaComparar,
  LITERAL_POUCAS_PARA_COMPARAR, LITERAL_COMPARAR_DO_PEDIDO,
} from './compras/regrasDoPedidoDeCotacao';
import './Compras.css';
import './Loading.css';

// Etapa 304 (RN-304.01): o title do botao "Comparar cotações" enquanto ha menos de 2 marcadas.
export const LITERAL_MARQUE_PARA_COMPARAR = 'Marque de 2 a 6 cotações para comparar';

// Etapa 40 (RN-E16): as opcoes do filtro de status sao POR ABA. Antes o select trazia uma mistura
// (ativo/inativo/pendente/...) e a aba Cotacoes oferecia `pendente`, que nunca casa com uma
// cotacao. Fornecedores: `ativo`/`inativo`; Pedidos: `STATUS_PEDIDO_COMPRA` (as 7); Cotacoes:
// `STATUS_COTACAO` do servidor, na mesma ordem.
const OPCOES_STATUS = {
  fornecedores: [['ativo', 'Ativo'], ['inativo', 'Inativo']],
  pedidos: [['pendente', 'Pendente'], ['aprovado', 'Aprovado'], ['rejeitado', 'Rejeitado'], ['em_analise', 'Em Análise'], ['enviado', 'Enviado'], ['recebido', 'Recebido'], ['cancelado', 'Cancelado']],
  cotacoes: [['em_analise', 'Em Análise'], ['aprovado', 'Aprovado'], ['rejeitado', 'Rejeitado'], ['cancelado', 'Cancelado']],
};

// Etapa 171 (RN-171.05, M2): o texto da OS de um pedido na lista e no Excel. `os_numero` vem do
// LEFT JOIN vivo; OS apagada/renumerada com `os_id` gravado vira `OS #<id>`; sem OS, `''`.
const rotuloOsDoPedido = (pedido) => {
  if (pedido.os_numero) return pedido.os_numero;
  if (pedido.os_id != null) return `OS #${pedido.os_id}`;
  // Etapa 192 (RN-192.08): a OS DIGITADA (OS nao cadastrada), como texto.
  if (pedido.os_texto) return pedido.os_texto;
  return '';
};

// Etapa 377 (RN-377.19): o selo de status por extenso ("Em Análise", nao "em_analise"), com os rotulos do filtro da aba.
const rotuloStatus = (aba, status) => (OPCOES_STATUS[aba] || []).find(([v]) => v === status)?.[1] || status;

const Compras = () => {
  const location = useLocation();
  const navigate = useNavigate();
  
  // Detectar seção ativa baseada na rota
  const getActiveSection = () => {
    const path = location.pathname;
    if (path.includes('/fornecedores')) return 'fornecedores';
    if (path.includes('/pedidos')) return 'pedidos';
    if (path.includes('/cotacoes')) return 'cotacoes';
    return 'fornecedores'; // Default
  };

  const activeSection = getActiveSection();
  const [fornecedores, setFornecedores] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [cotacoes, setCotacoes] = useState([]);
  // Etapa 367 (RN-367.07): os pedidos de cotacao (select do filtro) e o escolhido, que vive na URL (`?pedido_cotacao=N`) para a tela
  // Pedidos de cotacao e o formulario da cotacao voltarem para a aba ja filtrada. Lixo na URL = sem filtro (nunca o 400 do servidor).
  const [pedidosCotacao, setPedidosCotacao] = useState([]);
  const pedidoCotacaoFiltro = activeSection === 'cotacoes' ? pedidoDaBusca(location.search) : null;
  const [comparandoDoPedido, setComparandoDoPedido] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  // Etapa 39 (RN-D07): viaja como `params.atrasados` e entra nas dependencias do efeito que ja
  // re-dispara por `search` e `status` — um `param` a mais e uma dependencia a mais, zero
  // refatoracao (`loadData` ja passa params no mesmo `api.get`).
  const [soAtrasados, setSoAtrasados] = useState(false);
  // Etapa 378 (B1878): "Falta receber" viaja como `params.falta_receber`, do mesmo jeito do `atrasados` (so quando marcado), e soma com ele.
  const [soFaltaReceber, setSoFaltaReceber] = useState(false);
  // Onda de correcao da 41 (F4): id da cotacao cujo "Gerar pedido" esta em voo. O ESTADO trava o
  // botao (`disabled`); o REF e a guarda do handler — dois cliques no mesmo tick chegam antes do
  // re-render e o closure do estado ainda le `null`, so o ref ve o primeiro.
  const [gerandoId, setGerandoId] = useState(null);
  const gerandoRef = useRef(null);
  // Etapa 304 (RN-304.01): ids das cotacoes marcadas para comparar, NA ORDEM EM QUE FORAM MARCADAS (a das colunas).
  // Fase 5 (1/2): a selecao NAO e podada pela lista que volta do servidor — a busca e no servidor, e podar fazia "buscar a
  // proxima cotacao para acrescentar" desmarcar as outras (e uma resposta fora de ordem zerava tudo). Ela sobrevive a busca
  // e ao filtro; o teto de 6 vale sobre todas as marcadas (visiveis ou nao); sai so quem e desmarcado ou excluido.
  // (A Fase 2 (8) mandava podar; a poda era o defeito — revisto na Fase 5.)
  const [marcadas, setMarcadas] = useState([]);
  const selecionadas = marcadas;
  const alternarMarcada = (id) => setMarcadas((antes) => (antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id]));
  // Etapa 78 (RN-78.06): id do pedido cujo "Documento (PDF)" esta em voo — trava o botao da linha
  // enquanto o Chromium do servidor gera o arquivo (um segundo clique abriria outra aba no
  // navegador compartilhado da proposta, de graca).
  const [documentoId, setDocumentoId] = useState(null);
  // Etapa 310 (RN-PC.02): o pedido cuja prévia está aberta ({ id, numero }) ou null.
  const [previa, setPrevia] = useState(null);
  // Etapa 317 (RN-317.01): o pedido cuja janela "Cancelar" está aberta ({ id, numero }) ou null.
  const [aCancelar, setACancelar] = useState(null);
  // Etapa 40 (RN-E16): ao trocar de aba, `<Compras/>` NAO remonta (as tres rotas renderizam o
  // mesmo elemento e o React Router v6 preserva o state). Um `filterStatus='inativo'` vindo da aba
  // Fornecedores iria em `GET /compras/cotacoes?status=inativo` (lista vazia) enquanto o select,
  // sem essa opcao, exibiria "Todos os status". Derivado no render — sem efeito, sem setState —
  // e usado NOS DOIS lugares: no `value` do select e nos `params.status` de `loadData`.
  const statusValido = (OPCOES_STATUS[activeSection] || []).some(([v]) => v === filterStatus) ? filterStatus : '';

  useEffect(() => {
    // Redirecionar para fornecedores se estiver na raiz
    if (location.pathname === '/compras' || location.pathname === '/compras/') {
      navigate('/compras/fornecedores', { replace: true });
    }
  }, [location.pathname, navigate]);

  useEffect(() => {
    loadData();
  }, [activeSection, search, filterStatus, soAtrasados, soFaltaReceber, pedidoCotacaoFiltro]);

  const loadData = async () => {
    setLoading(true);
    try {
      switch (activeSection) {
        case 'fornecedores':
          const fornecedoresRes = await api.get('/compras/fornecedores', {
            params: { search, status: statusValido }
          });
          setFornecedores(fornecedoresRes.data || []);
          break;
        case 'pedidos':
          // Etapa 39 (RN-D07): a chave `atrasados` so entra quando o checkbox esta marcado.
          // Manda-la sempre faria `?atrasados=0` viajar em TODA listagem — e o servidor so liga
          // o filtro com a string '1', entao seria ruido de contrato que nao faz nada.
          const pedidosRes = await api.get('/compras/pedidos', {
            params: {
              search,
              status: statusValido,
              ...(soAtrasados ? { atrasados: 1 } : {}),
              ...(soFaltaReceber ? { falta_receber: 1 } : {})
            }
          });
          setPedidos(pedidosRes.data || []);
          break;
        case 'cotacoes':
          // Etapa 367: a chave `pedido_cotacao_id` so viaja com um pedido escolhido (mesma ideia do `atrasados` da aba Pedidos).
          const cotacoesRes = await api.get('/compras/cotacoes', {
            params: pedidoCotacaoFiltro
              ? { search, status: statusValido, pedido_cotacao_id: pedidoCotacaoFiltro }
              : { search, status: statusValido }
          });
          setCotacoes(cotacoesRes.data || []);
          // A lista do select falha QUIETA: sem ela a aba continua funcionando (so sem o filtro).
          try {
            const pcRes = await api.get('/compras/pedidos-cotacao');
            setPedidosCotacao(Array.isArray(pcRes.data) ? pcRes.data : []);
          } catch (e) {
            setPedidosCotacao([]);
          }
          break;
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value || 0);
  };

  /**
   * Etapa 39 (D2, RN-D01/RN-D02) — a data e formatada A PARTIR DA STRING, sem `new Date`.
   *
   * O QUE ESTAVA ERRADO (defeito ESCAPADO da Etapa 38): esta funcao era
   * `new Date(date).toLocaleDateString('pt-BR')`. `new Date('2026-09-16')` e meia-noite **UTC** e
   * `toLocaleDateString` renderiza no fuso local, entao em America/Sao_Paulo saia **15/09/2026** —
   * o dia ANTERIOR ao que esta no banco. Valia para `Data Pedido`, `Previsao Entrega`,
   * `Cadastrado em` dos fornecedores e `Data`/`Validade` das cotacoes.
   *
   * E A METADE CARA: a EXPORTACAO usa esta MESMA funcao, e a importacao le `DD/MM/AAAA` — entao
   * exportar e reimportar o proprio Excel do CRM movia as duas datas um dia para tras. A promessa
   * do F6 da Etapa 38 (`ba6278e`) estava cumprida na estrutura e falha no valor.
   *
   * NAO troque por `new Date(str + 'T00:00:00')`: funciona, mas continua criando um `Date` para
   * nao usar nenhum campo dele — e e a forma que o proximo "simplifica" de volta para
   * `new Date(str)`. NAO use `{ timeZone: 'America/Sao_Paulo' }`: acerta hoje e finge que uma
   * data-only tem fuso.
   *
   * Valor com hora (`created_at`, `'2026-09-16 10:33:00'`) -> os 10 primeiros caracteres. **Etapa 170 (B1080): isto estava
   * errado para o `created_at`** — ele e o `CURRENT_TIMESTAMP` do SQLite, em UTC, e cortar da o dia UTC (das 21h a meia-noite, o de
   * amanha). A coluna 'Cadastrado em' da exportacao (o unico valor com hora que passava aqui) usa agora `formatarDataDoBanco` (o dia
   * de Brasilia do instante). Para as colunas SO de data (pedido, previsao, cotacao, validade) esta funcao continua valendo, sem
   * `new Date`.
   * Valor que nao casa `AAAA-MM-DD` -> devolvido COMO VEIO, sem `new Date`.
   */
  const formatDate = (date) => {
    if (!date) return '-';
    const iso = String(date).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(date);
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
  };

  /**
   * Etapa 39 (RN-D07) — a literal do contrato e `Atrasado há N dia(s)` **RESOLVIDA**: o
   * parenteses e notacao do contrato, nunca texto de tela. 1 -> "1 dia"; 3 -> "3 dias".
   */
  const rotuloAtraso = (dias) => `Atrasado há ${dias} ${Number(dias) === 1 ? 'dia' : 'dias'}`;

  const getStatusColor = (status) => {
    const colors = {
      'ativo': '#2ecc71',
      'inativo': '#e74c3c',
      'pendente': '#f39c12',
      'aprovado': '#2ecc71',
      'rejeitado': '#e74c3c',
      'em_analise': '#3498db',
      'enviado': '#9b59b6',
      'recebido': '#2ecc71',
      'cancelado': '#e74c3c'
    };
    return colors[status] || '#95a5a6';
  };

  const handleDelete = async (id, tipo) => {
    if (window.confirm('Tem certeza que deseja excluir este item?')) {
      try {
        await api.delete(`/compras/${tipo}/${id}`);
        toast.success('Item excluído com sucesso');
        // Etapa 304 (Fase 5): a cotacao excluida sai da selecao de comparar (a comparacao daria 404).
        if (tipo === 'cotacoes') setMarcadas((antes) => antes.filter((x) => x !== id));
        loadData();
      } catch (error) {
        // Etapa 38, Task 5: a literal passa a ser a DO SERVIDOR.
        //
        // Este `catch` trocava QUALQUER erro por 'Erro ao excluir item', e a Etapa 38 criou a
        // recusa que isso esconde: `DELETE /api/compras/pedidos/:id` responde **409** com
        // 'Pedido de compra <numero> ja teve recebimento — nao pode ser excluido' (RN-C08). Com a
        // mensagem generica, o 409 que a regra congela ficava indistinguivel de um 500 para quem
        // clica na lixeira — o comprador tentaria de novo sem nunca saber que existe recebimento
        // vinculado. O fallback fica para o erro sem corpo (rede, 500 sem JSON).
        toast.error(error.response?.data?.error || 'Erro ao excluir item');
      }
    }
  };

  // Etapa 41 (RN-F14): a conversao e do SERVIDOR (D5) — a tela so pede e vai para a edicao do pedido
  // gerado, onde o comprador confere datas e previsao. Erro no toast: e o mesmo canal da lixeira,
  // e pela mesma razao — a literal e a do servidor (409 `Cotação X já gerou o pedido Y`, 400 sem
  // itens / fornecedor inativo); o fallback fica para o erro sem corpo (rede, 500 sem JSON).
  // Etapa 78 (RN-78.06): o documento impresso do pedido. O util faz o GET por blob, nomeia pelo
  // `Content-Disposition` (fallback `pedido-compra-<numero>.pdf` com o numero DA LINHA) e ja
  // traduz o erro que chega embrulhado em Blob — o toast diz a literal do servidor ("Pedido de
  // compra não encontrado"), nao a generica.
  const handleDocumento = async (pedido) => {
    if (documentoId) return;
    setDocumentoId(pedido.id);
    try {
      await baixarDocumentoPedido(api, { id: pedido.id, numero: pedido.numero });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDocumentoId(null);
    }
  };

  // Sem `window.confirm` (Fase 2, M6): a acao e reversivel — excluir o pedido LIBERA a cotacao
  // (RN-F12), entao um confirm aqui so cobraria um clique a mais de quem ja escolheu o botao.
  //
  // Onda de correcao da 41 (F4, UX C1): `gerandoId` trava o botao enquanto o POST esta em voo. Sem
  // isso, um duplo clique (ou rede lenta) disparava DOIS POSTs e o servidor, sem transacao, criava
  // dois pedidos para a mesma cotacao — um deles orfao. O `disabled` fecha o gesto na tela; o
  // `return` cedo pelo ref e a segunda trava, para o clique que chegar antes do re-render.
  const handleGerarPedido = async (cotacao) => {
    if (gerandoRef.current === cotacao.id) return;
    gerandoRef.current = cotacao.id;
    setGerandoId(cotacao.id);
    try {
      const res = await api.post(`/compras/cotacoes/${cotacao.id}/gerar-pedido`);
      toast.success(`Pedido ${res.data?.numero || ''} gerado da cotação ${cotacao.numero}`.replace('  ', ' '));
      navigate(`/compras/pedidos/editar/${res.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Não foi possível gerar o pedido');
    } finally {
      gerandoRef.current = null;
      setGerandoId(null);
    }
  };

  /**
   * A linha do Excel da aba Pedidos — UMA POR ITEM, e as colunas são as que a importação LÊ.
   *
   * ── POR QUE MUDOU (onda de correção, F6 — achado I3/UX) ─────────────────────────────────────
   * O export era uma linha por PEDIDO, com `Número`, `Fornecedor`, `Valor Total`, `Status`, `Data`
   * e `Previsão Entrega` — e **nenhuma coluna de código de material**. Reimportar o próprio export
   * do CRM (o primeiro arquivo que qualquer operador vai tentar, porque é o único que ele tem em
   * mãos) recusava TODAS as linhas com `linha sem código de material` e — até o F6 — anunciava isso
   * num toast VERDE. As colunas abaixo casam com as grafias que `pedidoCompraService` aceita:
   * `Número` (agrupador), `Fornecedor` (razão social exata), `Código`, `Quantidade`,
   * `Valor Unitário`, `Data` e `Previsão Entrega`.
   *
   * ⚠️ `Quantidade` e `Valor Unitário` saem como NÚMERO, nunca formatados: `formatCurrency` produz
   * `R$ 1.234,50`, que o leitor de número da importação não entende (viraria 0 em silêncio e o
   * pedido reimportado nasceria sem preço, desfazendo o custo médio do recebimento). `Valor Total`
   * continua formatado porque é coluna de leitura humana — a importação não a lê.
   *
   * Pedido sem item vira UMA linha com as colunas de item vazias: perder o pedido do relatório
   * seria pior, e a importação já recusa a linha dizendo por quê.
   */
  /*
   * Etapa 100 (G13, RN-100.08): `IPI %` (da linha) e `Frete`/`ICMS-ST`/`Desconto` (do cabeçalho,
   * repetidos em cada linha) entram NO FIM, como números — a importação os lê
   * (`pedidoCompraService.importarPedidos`). Sem eles um pedido com IPI ou frete exportado e
   * reimportado nascia com o valor só dos produtos. Os encargos vêm de `detalhe.totais` (0 em pedido
   * antigo, nunca nulo); sem detalhe (a leitura falhou) as quatro saem vazias.
   */
  const itemComMaterial = (item) => Boolean(item && item.material_id);
  const tresCasas = (n) => Math.round(n * 1000) / 1000;
  const linhaExportPedido = (pedido, item, detalhe) => ({
    'Número': pedido.numero || '',
    'Fornecedor': pedido.fornecedor_nome || '',
    'Código': item ? (item.codigo || '') : '',
    'Descrição': item ? (item.descricao || '') : '',
    'Unidade': item ? (item.unidade || '') : '',
    'Quantidade': item ? item.quantidade : '',
    'Valor Unitário': item ? item.valor_unitario : '',
    'Valor Total': formatCurrency(pedido.valor_total),
    'Status': pedido.status || '',
    'Data': formatDate(pedido.data_pedido),
    'Previsão Entrega': formatDate(pedido.previsao_entrega),
    // Etapa 39 (RN-D08). Campos do CABECALHO: repetem-se em todas as linhas do mesmo pedido, e
    // isso e declarado. A importacao le por grafia conhecida de cabecalho e IGNORA as duas, como
    // ja faz com `Status` e `Valor Total`. `Dias de atraso` vazio (nunca 0, nunca '-') quando o
    // pedido esta no prazo: `0` mentiria ("zero dias de atraso" nao e "nao esta atrasado").
    'Atrasado': pedido.atrasado === 1 ? 'Sim' : 'Não',
    'Dias de atraso': pedido.atrasado === 1 ? pedido.dias_atraso : '',
    'IPI %': item ? (Number(item.ipi_percentual) || 0) : '',
    'Frete': detalhe && detalhe.totais ? detalhe.totais.valor_frete : '',
    'ICMS-ST': detalhe && detalhe.totais ? detalhe.totais.total_icms_st : '',
    'Desconto': detalhe && detalhe.totais ? detalhe.totais.total_desconto : '',
    // Etapa 171 (RN-171.05): a OS do pedido, NO FIM (a importacao le por cabecalho e ignora esta).
    'OS': rotuloOsDoPedido(pedido),
    // Etapa 193 (RN-193.09): a OS do ITEM, depois da do pedido. A importacao LE esta coluna (e, com ela presente, ignora `OS`,
    // que aqui e a do cabecalho).
    'OS do item': item ? (item.os_texto || '') : '',
    // Etapa 378 (B1879): o que ja chegou do pedido (o `recebido` da lista, Etapa 375), NO FIM e repetido em cada linha do pedido, como o
    // Atrasado. A importacao nao le estas tres. Sem o resumo, as duas contagens vazias (nunca 0) e o Recebido com o "-" da tela.
    'Itens': pedido.recebido ? pedido.recebido.itens : '',
    'Itens completos': pedido.recebido ? pedido.recebido.completos : '',
    'Recebido': textoDoRecebido(pedido.recebido),
    // Etapa 380 (continuacao 2, B1914): o recebido e o que falta DESTE item, na unidade de compra (a do pedido, B144), como numero e
    // arredondado a 3 casas. E a linha gravada no pedido (quantidade_recebida), nao a soma por material da coluna Recebido (B1847).
    // Linha sem material (frete, servico) e pedido sem item: vazias. O que passou do pedido nao deixa a falta negativa.
    'Recebido do item': itemComMaterial(item) ? tresCasas(Number(item.quantidade_recebida) || 0) : '',
    'Falta do item': itemComMaterial(item)
      ? tresCasas(Math.max(0, (Number(item.quantidade) || 0) - (Number(item.quantidade_recebida) || 0)))
      : ''
  });

  const handleExportExcel = async () => {
    try {
      let dadosExport = [];
      let nomeArquivo = '';

      switch (activeSection) {
        case 'fornecedores':
          dadosExport = fornecedores.map(f => ({
            'Razão Social': f.razao_social,
            'Nome Fantasia': f.nome_fantasia || '',
            'CNPJ': f.cnpj || '',
            // Etapa 192 (RN-192.01): fornecedor pessoa fisica.
            'CPF': f.cpf || '',
            'Contato': f.contato || '',
            'Email': f.email || '',
            'Telefone': f.telefone || '',
            'Telefone vendedor': f.telefone_vendedor || '',
            'Status': f.status || '',
            // Etapa 170 (RN-170.02, B1080): o created_at e o CURRENT_TIMESTAMP (UTC) — o dia de Brasilia do instante, nao os 10
            // primeiros caracteres (o dia UTC: das 21h a meia-noite, o seguinte). Vazio/ilegivel: o que o formatDate ja devolvia.
            'Cadastrado em': formatarDataDoBanco(f.created_at, formatDate(f.created_at))
          }));
          nomeArquivo = 'fornecedores';
          break;
        case 'pedidos': {
          // A lista da aba traz só o CABEÇALHO (`GET /compras/pedidos` não devolve itens), então as
          // linhas de item vêm de um `GET /compras/pedidos/:id` por pedido. É sequencial de
          // propósito: a alternativa (uma porta nova que devolvesse os itens de todos) é mudança de
          // contrato de API, e o acervo desta aba é pequeno (produção tem 0 pedidos hoje).
          // Um pedido que falhe na leitura entra com as colunas de item vazias em vez de derrubar
          // a exportação inteira.
          const linhas = [];
          for (const p of pedidos) {
            let itens = [];
            let lido = null;
            try {
              const detalhe = await api.get(`/compras/pedidos/${p.id}`);
              lido = detalhe.data || null;
              itens = (lido && lido.itens) || [];
            } catch (e) {
              itens = [];
            }
            if (itens.length === 0) linhas.push(linhaExportPedido(p, null, lido));
            else itens.forEach(item => linhas.push(linhaExportPedido(p, item, lido)));
          }
          dadosExport = linhas;
          nomeArquivo = 'pedidos_compra';
          break;
        }
        case 'cotacoes':
          dadosExport = cotacoes.map(c => ({
            'Número': c.numero || '',
            'Fornecedor': c.fornecedor_nome || '',
            'Valor': formatCurrency(c.valor_total),
            'Status': c.status || '', // Etapa 377 (B1877): a planilha continua com o valor gravado (so a tela muda), como as datas da B1860
            'Data': formatDate(c.data_cotacao),
            'Validade': formatDate(c.validade),
            // Etapa 41 (RN-F14): o numero do pedido gerado, NO FIM — as 6 colunas acima ficam
            // identicas para quem ja tem planilha montada em cima do export.
            'Pedido': c.pedido_numero || '',
            // Etapa 367: o pedido de cotacao, tambem no fim.
            'Pedido de cotação': c.pedido_cotacao_nome || ''
          }));
          nomeArquivo = 'cotacoes';
          break;
      }

      exportToExcel(dadosExport, nomeArquivo, nomeArquivo);
      toast.success('Exportação realizada com sucesso!');
    } catch (error) {
      toast.error('Erro ao exportar dados');
    }
  };

  const renderFornecedores = () => (
    <div className="table-container">
      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Razão Social</th>
              <th>CNPJ / CPF</th>
              <th>Contato</th>
              <th>Email</th>
              <th>Telefone</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {fornecedores.length === 0 ? (
              <tr>
                <td colSpan="7" className="no-data">Nenhum fornecedor encontrado</td>
              </tr>
            ) : (
              fornecedores.map(fornecedor => (
                <tr key={fornecedor.id}>
                  <td>
                    <div className="cell-primary">{fornecedor.razao_social}</div>
                    <div className="cell-secondary">{fornecedor.nome_fantasia || ''}</div>
                  </td>
                  {/* Etapa 192 (RN-192.04): o CPF aparece onde o CNPJ aparece, quando o CNPJ esta vazio. */}
                  <td>{fornecedor.cnpj || fornecedor.cpf || '-'}</td>
                  <td>{fornecedor.contato || '-'}</td>
                  <td>{fornecedor.email || '-'}</td>
                  <td>
                    {/* Etapa 34 (RN-34.08): empresa em cima, vendedor embaixo. */}
                    <div className="cell-primary">{fornecedor.telefone || '-'}</div>
                    {fornecedor.telefone_vendedor && (
                      <div className="cell-secondary">{fornecedor.telefone_vendedor}</div>
                    )}
                  </td>
                  <td>
                    <span 
                      className="status-badge" 
                      style={{ backgroundColor: getStatusColor(fornecedor.status) + '20', color: getStatusColor(fornecedor.status) }}
                    >
                      {rotuloStatus('fornecedores', fornecedor.status || 'ativo')}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <Link to={`/compras/fornecedores/editar/${fornecedor.id}`} className="btn-icon" title="Editar">
                        <FiEdit />
                      </Link>
                      <button
                        onClick={() => handleDelete(fornecedor.id, 'fornecedores')}
                        className="btn-icon btn-danger"
                        title="Excluir"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );

  const renderPedidos = () => (
    <div className="table-container">
      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Número</th>
              <th>Fornecedor</th>
              <th>Valor Total</th>
              <th>Data Pedido</th>
              <th>Previsão Entrega</th>
              <th title="Quanto já chegou. Com unidades diferentes no pedido, conta os itens completos.">Recebido</th>
              <th>Status</th>
              <th>OS</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.length === 0 ? (
              <tr>
                <td colSpan="9" className="no-data">Nenhum pedido encontrado</td>
              </tr>
            ) : (
              pedidos.map(pedido => (
                <tr key={pedido.id}>
                  <td><strong>{pedido.numero || `#${pedido.id}`}</strong></td>
                  <td>{pedido.fornecedor_nome || '-'}</td>
                  <td><strong>{formatCurrency(pedido.valor_total)}</strong></td>
                  <td>{formatDate(pedido.data_pedido)}</td>
                  {/* Etapa 39 (RN-D07): o badge mora DENTRO da celula de previsao — a informacao
                      e SOBRE a previsao, e uma coluna a mais afastaria a causa do efeito. A
                      comparacao e ESTRITA com 1 (o contrato da rota devolve 0|1, nunca boolean):
                      se um dia a rota passar a devolver `null`, `null &&` renderizaria vazio mas
                      qualquer outro truthy acenderia o badge sem dias. */}
                  <td>
                    {formatDate(pedido.previsao_entrega)}
                    {pedido.atrasado === 1 && (
                      <span className="pedido-atrasado">{rotuloAtraso(pedido.dias_atraso)}</span>
                    )}
                  </td>
                  <td data-testid={`pedido-recebido-${pedido.id}`}>{textoDoRecebido(pedido.recebido)}</td>
                  <td>
                    <span 
                      className="status-badge" 
                      style={{ backgroundColor: getStatusColor(pedido.status) + '20', color: getStatusColor(pedido.status) }}
                    >
                      {rotuloStatus('pedidos', pedido.status || 'pendente')}
                    </span>
                    {/* Etapa 317 (RN-317.07): o motivo embaixo do status; quem e quando no `title`. */}
                    {pedido.status === 'cancelado' && pedido.cancelado_motivo && (
                      <div
                        className="pedido-cancelado-motivo"
                        data-testid={`pedido-cancelado-${pedido.id}`}
                        title={textoDoCancelamento(pedido)}
                        style={{ fontSize: 12, color: '#7f8c8d', marginTop: 4, maxWidth: 220 }}
                      >
                        {`Motivo: ${pedido.cancelado_motivo}`}
                      </div>
                    )}
                  </td>
                  {/* Etapa 171 (RN-171.05): a OS do pedido. */}
                  <td data-testid={`pedido-os-${pedido.id}`}>{rotuloOsDoPedido(pedido) || '-'}</td>
                  <td>
                    <div className="action-buttons">
                      <Link to={`/compras/pedidos/editar/${pedido.id}`} className="btn-icon" title="Editar">
                        <FiEdit />
                      </Link>
                      {/* Etapa 322 (RN-322.01, B129): um pedido novo a partir deste — nada e gravado ate o Salvar do formulario. */}
                      <Link
                        to={`/compras/pedidos/novo?copiar=${pedido.id}`}
                        className="btn-icon"
                        title="Copiar para um pedido novo"
                        aria-label={`Copiar o pedido ${pedido.numero || pedido.id}`}
                        data-testid={`btn-copiar-pedido-${pedido.id}`}
                      >
                        <FiCopy />
                      </Link>
                      {/* Etapa 78 (RN-78.06): o documento que a GMP emite ao fornecedor. Download
                          por blob + `<a download>` (`utils/baixarDocumentoPedido.js`) — nunca
                          `?token=` na URL nem `window.open` (B27). */}
                      <button
                        type="button"
                        onClick={() => setPrevia({ id: pedido.id, numero: pedido.numero })}
                        className="btn-icon"
                        title="Prévia"
                        aria-label={`Prévia do pedido ${pedido.numero || pedido.id}`}
                        data-testid={`btn-previa-${pedido.id}`}
                      >
                        <FiEye />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDocumento(pedido)}
                        disabled={documentoId === pedido.id}
                        className="btn-icon"
                        title="Documento (PDF)"
                        aria-label={`Documento (PDF) do pedido ${pedido.numero || pedido.id}`}
                      >
                        <FiPrinter />
                      </button>
                      {/* Etapa 317 (RN-317.01, B124): a lixeira (exclusão definitiva) saiu da lista — o pedido se CANCELA, com motivo,
                          e continua aqui para consulta. O `DELETE` segue no servidor, sem botão. */}
                      {pedido.status !== 'cancelado' && (
                        <button
                          type="button"
                          onClick={() => setACancelar({ id: pedido.id, numero: pedido.numero })}
                          className="btn-icon btn-danger"
                          title="Cancelar pedido"
                          aria-label={`Cancelar o pedido ${pedido.numero || pedido.id}`}
                          data-testid={`btn-cancelar-pedido-${pedido.id}`}
                        >
                          <FiXCircle />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );

  const renderCotacoes = () => (
    <div className="table-container">
      {loading ? (
        <SkeletonTable rows={5} />
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th aria-label="Comparar"></th>
              <th>Número</th>
              <th>Fornecedor</th>
              <th>Pedido de cotação</th>
              <th>Valor Total</th>
              <th>Data</th>
              <th>Validade</th>
              <th>Status</th>
              <th>Pedido</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {cotacoes.length === 0 ? (
              <tr>
                <td colSpan="10" className="no-data">Nenhuma cotação encontrada</td>
              </tr>
            ) : (
              cotacoes.map(cotacao => (
                <tr key={cotacao.id}>
                  <td>
                    <input
                      type="checkbox"
                      data-testid={`comparar-cotacao-${cotacao.id}`}
                      aria-label={`Comparar a cotação ${cotacao.numero || `#${cotacao.id}`}`}
                      checked={marcadas.includes(cotacao.id)}
                      disabled={!marcadas.includes(cotacao.id) && selecionadas.length >= MAX_COMPARAR}
                      onChange={() => alternarMarcada(cotacao.id)}
                    />
                  </td>
                  <td><strong>{cotacao.numero || `#${cotacao.id}`}</strong></td>
                  <td>{cotacao.fornecedor_nome || '-'}</td>
                  <td data-testid={`pedido-cotacao-da-${cotacao.id}`}>{cotacao.pedido_cotacao_nome || '-'}</td>
                  <td><strong>{formatCurrency(cotacao.valor_total)}</strong></td>
                  <td>{formatDate(cotacao.data_cotacao)}</td>
                  <td>{formatDate(cotacao.validade)}</td>
                  <td>
                    <span 
                      className="status-badge" 
                      style={{ backgroundColor: getStatusColor(cotacao.status) + '20', color: getStatusColor(cotacao.status) }}
                    >
                      {rotuloStatus('cotacoes', cotacao.status || 'em_analise')}
                    </span>
                  </td>
                  {/* Etapa 41 (RN-F14): o pedido gerado desta cotacao (`pedido_id`/`pedido_numero`
                      vem do LEFT JOIN da lista, T2). Link para a edicao do pedido; '-' sem pedido. */}
                  <td>
                    {cotacao.pedido_id
                      ? <Link to={`/compras/pedidos/editar/${cotacao.pedido_id}`}>{cotacao.pedido_numero || `#${cotacao.pedido_id}`}</Link>
                      : '-'}
                  </td>
                  <td>
                    <div className="action-buttons">
                      {/* Etapa 41 (RN-F14): "Gerar pedido" so quando AINDA NAO gerou (RN-F10) e o
                          status permite (RN-F09) — o servidor recusa os dois casos com 409/400; a
                          tela so nao oferece um botao que vai falhar. */}
                      {!cotacao.pedido_id && !['rejeitado', 'cancelado'].includes(cotacao.status) && (
                        <button
                          type="button"
                          onClick={() => handleGerarPedido(cotacao)}
                          disabled={gerandoId === cotacao.id}
                          className="btn-icon"
                          title="Gerar pedido"
                          data-testid={`gerar-pedido-${cotacao.id}`}
                        >
                          <FiShoppingCart />
                        </button>
                      )}
                      <Link to={`/compras/cotacoes/editar/${cotacao.id}`} className="btn-icon" title="Editar">
                        <FiEdit />
                      </Link>
                      {/* Etapa 281 (RN-281.01): a lixeira some da cotacao que ja gerou pedido — o mesmo
                          criterio de `pedido_id` do "Gerar pedido", e SO ele (a rejeitada/cancelada sem
                          pedido continua excluivel; o servidor aceita). Antes o comprador confirmava e
                          levava o 409 "ja gerou o pedido — nao pode ser excluida", que o servidor
                          mantem para lista desatualizada. Para excluir a convertida: excluir o pedido,
                          que libera a cotacao (RN-F12). */}
                      {!cotacao.pedido_id && (
                        <button
                          onClick={() => handleDelete(cotacao.id, 'cotacoes')}
                          className="btn-icon btn-danger"
                          title="Excluir"
                          data-testid={`excluir-cotacao-${cotacao.id}`}
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </div>
  );

  // Etapa 367 (RN-367.08): TODAS as cotacoes do pedido, relidas sem a busca e o status da tela (o filtro "Rejeitado" nao pode esconder
  // cotacao da comparacao). Mais de 6 -> as 6 mais recentes e o aviso (B150 (5)); menos de 2 -> a literal, sem navegar.
  const compararDoPedido = async () => {
    if (!pedidoCotacaoFiltro || comparandoDoPedido) return;
    setComparandoDoPedido(true);
    try {
      const r = await api.get('/compras/cotacoes', { params: { pedido_cotacao_id: pedidoCotacaoFiltro } });
      const { ids, erro, aviso } = idsParaComparar(r.data);
      if (erro) { toast.error(erro); return; }
      if (aviso) toast.info(aviso);
      navigate(urlDaComparacao(ids));
    } catch (e) {
      toast.error((e && e.response && e.response.data && e.response.data.error) || 'Não foi possível carregar as cotações do pedido.');
    } finally {
      setComparandoDoPedido(false);
    }
  };

  const getNewItemPath = () => {
    switch (activeSection) {
      case 'fornecedores':
        return '/compras/fornecedores/novo';
      case 'pedidos':
        return '/compras/pedidos/novo';
      case 'cotacoes':
        // Etapa 367: com um pedido de cotacao no filtro, a cotacao nova ja nasce ligada a ele.
        return pedidoCotacaoFiltro ? `/compras/cotacoes/nova?pedido_cotacao=${pedidoCotacaoFiltro}` : '/compras/cotacoes/nova';
      default:
        return '#';
    }
  };

  return (
    <div className="compras">
      <div className="page-header">
        <div>
          {/* (29/12/2026) o titulo diz em que lista a pessoa esta; antes as tres diziam so "Compras" */}
          <h1>{({ fornecedores: 'Fornecedores', pedidos: 'Pedidos de Compra', cotacoes: 'Cotações' })[activeSection] || 'Compras'}</h1>
          <p>{({ fornecedores: 'Cadastro dos fornecedores da empresa', pedidos: 'Pedidos emitidos, o que já chegou e o que está atrasado', cotacoes: 'Cotações recebidas dos fornecedores e a comparação entre elas' })[activeSection] || 'Gestão de fornecedores, pedidos e cotações'}</p>
        </div>
        <div className="header-actions">
          <button onClick={handleExportExcel} className="btn-secondary" title="Exportar para Excel">
            <FiDownload /> Exportar Excel
          </button>
          <Link to={getNewItemPath()} className="btn-premium">
            <div className="btn-premium-icon">
              <FiPlus size={20} />
            </div>
            <span className="btn-premium-text">{activeSection === 'fornecedores' ? 'Novo Fornecedor' : activeSection === 'pedidos' ? 'Novo Pedido' : 'Nova Cotação'}</span>
            <div className="btn-premium-shine"></div>
          </Link>
        </div>
      </div>

      <div className="filters">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <FiFilter />
          <select
            data-testid="filtro-status"
            value={statusValido}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="filter-select"
          >
            <option value="">Todos os status</option>
            {(OPCOES_STATUS[activeSection] || []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {/* Etapa 39 (RN-D07): CONDICIONAL a aba Pedidos. O bloco `.filters` e renderizado FORA do
            switch de abas e e compartilhado pelas tres — um checkbox incondicional apareceria na
            aba de Fornecedores sem fazer nada. */}
        {activeSection === 'pedidos' && (
          <label className="filter-group filter-atrasados">
            <input
              type="checkbox"
              checked={soAtrasados}
              onChange={(e) => setSoAtrasados(e.target.checked)}
            />
            Só atrasados
          </label>
        )}
        {activeSection === 'pedidos' && (
          <label className="filter-group filter-atrasados">
            <input
              type="checkbox"
              data-testid="filtro-falta-receber"
              checked={soFaltaReceber}
              onChange={(e) => setSoFaltaReceber(e.target.checked)}
            />
            Falta receber
          </label>
        )}
        {/* Etapa 367 (RN-367.07 e 08): o filtro por pedido de cotacao, a tela dos pedidos e o comparar de todas as do pedido. */}
        {activeSection === 'cotacoes' && (
          <>
            <select
              data-testid="filtro-pedido-cotacao"
              aria-label="Pedido de cotação"
              className="filter-select"
              value={pedidoCotacaoFiltro ? String(pedidoCotacaoFiltro) : ''}
              onChange={(e) => navigate(urlDaAbaDoPedido(e.target.value ? Number(e.target.value) : null))}
            >
              <option value="">Todos os pedidos de cotação</option>
              {/* Fase 5 (1): o pedido da URL que nao esta na lista (a lista falhou, ou link guardado de pedido excluido) ganha uma opcao
                  propria — sem ela o select mostraria "Todos" com a lista filtrada, e escolher "Todos" nao dispararia o onChange. */}
              {pedidoCotacaoFiltro && !pedidosCotacao.some((p) => p.id === pedidoCotacaoFiltro) && (
                <option value={String(pedidoCotacaoFiltro)}>{`Pedido de cotação #${pedidoCotacaoFiltro}`}</option>
              )}
              {pedidosCotacao.map((p) => <option key={p.id} value={String(p.id)}>{rotuloDoPedidoDeCotacao(p, hojeLocalISO())}</option>)}
            </select>
            {pedidoCotacaoFiltro && (() => {
              const escolhido = pedidosCotacao.find((p) => p.id === pedidoCotacaoFiltro);
              // Fora da lista: a contagem e desconhecida — o botao fica ativo e a releitura decide (RN-367.08).
              const poucas = Boolean(escolhido) && (escolhido.qtd_cotacoes || 0) < MIN_COMPARAR;
              return (
                <button
                  type="button"
                  className="btn-secondary"
                  data-testid="btn-comparar-do-pedido"
                  disabled={poucas || comparandoDoPedido}
                  title={poucas ? LITERAL_POUCAS_PARA_COMPARAR : undefined}
                  onClick={compararDoPedido}
                >
                  {LITERAL_COMPARAR_DO_PEDIDO}
                </button>
              );
            })()}
            <Link to="/compras/cotacoes/pedidos" className="btn-secondary" data-testid="link-pedidos-de-cotacao">Pedidos de cotação</Link>
          </>
        )}
        {/* Etapa 304 (RN-304.01): so na aba Cotacoes — comparar as marcadas, de 2 a 6. */}
        {activeSection === 'cotacoes' && (
          <button
            type="button"
            className="btn-secondary"
            data-testid="btn-comparar-cotacoes"
            disabled={selecionadas.length < MIN_COMPARAR}
            title={selecionadas.length < MIN_COMPARAR ? LITERAL_MARQUE_PARA_COMPARAR : undefined}
            onClick={() => navigate(urlDaComparacao(selecionadas))}
          >
            {`Comparar cotações (${selecionadas.length})`}
          </button>
        )}
      </div>

      <div className="module-content">
        {activeSection === 'fornecedores' && renderFornecedores()}
        {activeSection === 'pedidos' && renderPedidos()}
        {activeSection === 'cotacoes' && renderCotacoes()}
      </div>
      <PreviaPedido aberto={!!previa} pedidoId={previa && previa.id} numero={previa && previa.numero} onFechar={() => setPrevia(null)} />
      <CancelarPedidoModal
        pedido={aCancelar}
        onFechar={() => setACancelar(null)}
        onCancelado={(p) => {
          setACancelar(null);
          toast.success(`Pedido ${p.numero || aCancelar.numero || ''} cancelado`.replace('  ', ' '));
          loadData();
        }}
      />
    </div>
  );
};

export default Compras;

