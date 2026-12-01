import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { familiaDoNovoMaterial } from '../../utils/familiaDoNovoMaterial';
import { toast } from 'react-toastify';
import {
  FiRefreshCw, FiScissors, FiEdit2, FiPlus, FiTag, FiTrash2,
  FiCheck, FiXCircle, FiDollarSign, FiSlash,
} from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { useAuth } from '../../context/AuthContext';
import SeloProprietario, { rotuloMaterialComDono } from './SeloProprietario';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import EtiquetasPdfModal from './EtiquetasPdfModal';
import AvisoDaListaRecusada from './AvisoDaListaRecusada';
import { montarEtiquetaRetalho } from '../../utils/etiquetasPdf';
import { formatLocalizacaoLabel } from '../../utils/localizacaoLabel';
import { numeroPtBr } from './quantidadeDoMovimento'; // Etapa 298 (RN-298.04, B1702): a fracao com virgula
import './Almoxarifado.css';

/**
 * Sobras e Retalhos (Etapa 9, Task 8).
 *
 * Ate esta etapa, retalho de corte nao tinha tela nenhuma: a rota `POST /sobras/gerar-retalho`
 * (Task 3/4) so era alcancavel por chamada direta a API. Sem consulta e sem formulario, "consultar
 * a disponibilidade de retalho antes de cortar chapa nova" (spec 15) era verdade so do servidor.
 *
 * `material_id` na sobra e a ORIGEM (o material que foi retalhado); `material_retalho_id` e o
 * material que representa o pedaco no catalogo — os dois sao IDs crus, porque `GET /sobras`
 * (scrapService.listarSobras) nao faz JOIN com materiais, so com localizacoes. A tela resolve
 * codigo/nome/dono pelo catalogo que ela mesma carrega (`materiaisPorId`), mesmo padrao de
 * `donoDaMovimentacao` em MovimentacoesAlmoxarifado.js.
 *
 * Os DOIS MODOS do design (decisao 2, GerarRetalhoSchema): `baixar_original` e OBRIGATORIO e SEM
 * DEFAULT no servidor — um default aqui escolheria sozinho um dos dois modos. A tela espelha isso
 * com um checkbox que comeca DESMARCADO (a peca cortada AGORA e o caso mais comum de quem abre
 * "Gerar retalho" olhando para a chapa na mesa) mas sempre manda o valor explicito, nunca omite.
 *
 * Sem maquina de estados por status (ao contrario de Remessas/Sucateamento): `atualizarSobra` no
 * servidor nao restringe o PUT pelo status atual — editar uma sobra CONSUMIDA/SUCATEADA para
 * corrigir um dado de cadastro e legitimo. Por isso nao ha STATUS_COM_* aqui: o botao "Editar"
 * fica disponivel em toda linha, gateado so por permissao.
 *
 * ── Task 9: aba Sucateamentos + etiqueta de retalho (paga a pendencia da 6c) ─────────────────
 *
 * A mesma tela ganhou uma segunda aba (`aba`, molde de LotesAlmoxarifado.js: botoes
 * primary/secondary alternando, sem CSS novo) para o processo de sucateamento entregue pelas
 * Tasks 6/7 (`scrapDisposalService` + rotas em `extended.js`) — ate aqui, sem tela nenhuma,
 * so alcancavel por chamada direta a API. AO CONTRARIO da aba Retalhos, sucateamento TEM maquina
 * de estados (SOLICITADO -> APROVADO -> VENDIDA/DESCARTADA, ou REJEITADO/CANCELADO a partir de
 * SOLICITADO) — por isso aqui HA `STATUS_SUC_COM_*`, no molde de RemessasTerceirosAlmoxarifado.js.
 *
 * As DUAS PERNAS da dupla aprovacao (`aprovar_sucateamento` = almoxarifado, `aprovar_sucateamento_
 * gestao` = gestao) sao mostradas/escondidas por TRES condicoes ao mesmo tempo: status SOLICITADO, a
 * perna especifica ainda sem assinatura (`aprovador_almox_id`/`aprovador_gestao_id` nulos) e
 * `pode(acao)` da perna. Uma QUARTA condicao (nao ligada a `pode`) esconde os DOIS botoes do
 * proprio solicitante (`solicitante_id === user?.id`, useAuth — mesmo padrao de RequisicoesList.js)
 * — o backend barra de qualquer jeito (barreira 2 de scrapDisposalService), mas a tela ja nao
 * oferece o botao para nao ensinar um clique que so vai voltar 403.
 *
 * Fix round 1 (review Finding 2): faltava uma QUINTA condicao, simetrica a quarta mas para o
 * AVALIADOR em vez do solicitante. A barreira 3 do servico (`scrapDisposalService.js:347`) proibe
 * o MESMO usuario assinar as duas pernas — sem checar isso na tela, quem ja tinha assinado
 * `aprovador_almox_id` continuava vendo "Aprovar gestao" na mesma linha, e o clique so voltava
 * 403. `naoAssinouAOutraPerna(pernaAlvo)` compara `user?.id` com o aprovador da perna OPOSTA a
 * que o botao oferece.
 *
 * `Rejeitar` e `Registrar destino` NAO tem uma unica `acao` de `requirePermission` no servidor
 * (o gate real e "aprova ALGUMA das duas pernas", um OU que a rota tambem resolve manualmente,
 * nao por `requirePermission` — ver o comentario de `requerAprovarAlgumaPerna` em
 * routes/almoxarifado/extended.js) — por isso a visibilidade aqui e
 * `pode('aprovar_sucateamento') || pode('aprovar_sucateamento_gestao')`, e os cliques para essas
 * duas acoes NAO passam por `bloquearSeNaoPode` (nao ha uma acao unica para checar): a visibilidade
 * do botao E o gate do lado do cliente, e o servico decide de verdade.
 *
 * Etiqueta de retalho (`montarEtiquetaRetalho`, utils/etiquetasPdf.js): reusa o MESMO
 * `EtiquetasPdfModal` da Etapa 6c — a tela so monta o descritor, quem desenha o PDF e o modal.
 * O QR aponta para esta PROPRIA tela (`?sobra_id=`), e o deep-link e lido no mount (molde do
 * `destaque` one-shot de LotesAlmoxarifado.js) para destacar a linha que o QR apontou.
 */

const STATUS_SOBRA = [
  { value: 'DISPONIVEL', label: 'Disponível', cls: 'ok' },
  { value: 'CONSUMIDA', label: 'Consumida', cls: 'zerado' },
  { value: 'SUCATEADA', label: 'Sucateada', cls: 'critico' },
];
const statusInfo = (s) => STATUS_SOBRA.find((x) => x.value === s) || { label: s || '—', cls: 'ajuste' };

const FORM_GERAR_VAZIO = {
  material_origem_id: '', material_retalho_id: '', quantidade_retalho: '',
  baixar_original: false, quantidade_baixa: '', lote_origem_id: '',
  os_id: '', projeto_id: '', centro_custo_id: '', justificativa: '',
  localizacao_id: '',
  dimensoes_originais: '', dimensoes_restantes: '', norma: '',
  espessura: '', diametro: '', largura: '', comprimento: '', peso_aproximado: '',
  material_descricao: '', observacoes: '',
  projeto_origem_id: '', os_origem_id: '',
};

const FORM_EDITAR_VAZIO = { status: 'DISPONIVEL', localizacao_id: '', observacoes: '', reutilizavel: true };

// Status do sucateamento (scrapDisposalStateMachine.STATUS_SUCATEAMENTO), com cores REUSADAS das
// classes `almox-badge-*` ja existentes (nenhuma classe nova) — mesmo espirito de `statusInfo`
// acima: SOLICITADO e "em andamento" (ajuste, azul), APROVADO e "baixou, falta o destino" (baixo,
// laranja — chama atencao para a acao pendente), VENDIDA e sucesso terminal (ok, verde),
// DESCARTADA/CANCELADO sao neutros terminais (zerado, cinza), REJEITADO e recusa (critico, vermelho).
const STATUS_SUCATEAMENTO = [
  { value: 'SOLICITADO', label: 'Solicitado', cls: 'ajuste' },
  { value: 'APROVADO', label: 'Aprovado', cls: 'baixo' },
  { value: 'VENDIDA', label: 'Vendida', cls: 'ok' },
  { value: 'DESCARTADA', label: 'Descartada', cls: 'zerado' },
  { value: 'REJEITADO', label: 'Rejeitado', cls: 'critico' },
  { value: 'CANCELADO', label: 'Cancelado', cls: 'zerado' },
];
const statusSucInfo = (s) => STATUS_SUCATEAMENTO.find((x) => x.value === s) || { label: s || '—', cls: 'ajuste' };

// Molde de RemessasTerceirosAlmoxarifado.js (STATUS_COM_*): os botoes seguem o STATUS, e quem
// decide de verdade e o backend — aqui so escondemos o que o servidor recusaria.
const STATUS_SUC_COM_REJEITAR = ['SOLICITADO'];
const STATUS_SUC_COM_CANCELAR = ['SOLICITADO'];
const STATUS_SUC_COM_DESTINO = ['APROVADO'];

// Sugestoes do brief — texto livre, o <datalist> so ajuda a digitar consistente.
const CLASSIFICACOES_SUGERIDAS = ['aço carbono', 'inox', 'alumínio', 'cobre', 'cavaco', 'misto'];

const FORM_SUC_VAZIO = {
  material_id: '', lote_id: '', sobra_id: '', quantidade: '', classificacao: '',
  peso_estimado: '', projeto_origem_id: '', os_origem_id: '', justificativa: '', observacoes: '',
};
const FORM_SUC_ACAO_VAZIO = { motivo: '', destino: '', valor_venda: '', comprovante: null };

const SobrasAlmoxarifado = () => {
  const { pode, bloquearSeNaoPode } = useAlmoxPermissoes();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [sobras, setSobras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroMaterialId, setFiltroMaterialId] = useState('');
  const [filtroQ, setFiltroQ] = useState('');

  const [materiais, setMateriais] = useState([]);
  const [localizacoes, setLocalizacoes] = useState([]);
  const [centrosCusto, setCentrosCusto] = useState([]);
  const [ordensServico, setOrdensServico] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [erroProjetos, setErroProjetos] = useState(null);
  const [lotesOrigem, setLotesOrigem] = useState([]);

  // { tipo: 'gerar'|'editar'|'solicitar'|'rejeitar'|'destino', sobra?|sucateamento? }
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(FORM_GERAR_VAZIO);
  const [formEditar, setFormEditar] = useState(FORM_EDITAR_VAZIO);
  const [novoMaterial, setNovoMaterial] = useState(null); // null fechado, {} aberto
  const [salvando, setSalvando] = useState(false);
  const [extratoMaterialId, setExtratoMaterialId] = useState(null);
  const [etiquetas, setEtiquetas] = useState(null); // null fechado, [] ou [x] aberto (EtiquetasPdfModal)

  // Deep-link do QR da etiqueta (`?sobra_id=`) — one-shot, lido so no mount: molde do `destaque`
  // de LotesAlmoxarifado.js. Trocar de filtro depois de entrar pelo QR nao deve "perseguir" um
  // destaque velho de outra visita.
  const [destaqueSobraId] = useState(() => searchParams.get('sobra_id') || '');

  // Aba: Retalhos (Task 8) ou Sucateamentos (Task 9) — molde de LotesAlmoxarifado.js (botoes
  // primary/secondary alternando, sem CSS novo). O `modal` e COMPARTILHADO entre as duas abas de
  // proposito: o botao "Sucatear" na linha do retalho abre o modal de solicitar sucateamento SEM
  // trocar de aba — o operador nao precisa sair de Retalhos para sucatear o que acabou de ver.
  // Etapa 69 (RN-13): `?aba=sucateamentos` abre direto na fila — o toast da NC ("Solicitar
  // sucateamento") aponta para Sobras e Retalhos › Sucateamentos. One-shot, lido so no mount,
  // mesmo espirito do `?sobra_id=` acima.
  const [aba, setAba] = useState(() => (
    (searchParams.get('aba') || '').toLowerCase() === 'sucateamentos' ? 'SUCATEAMENTOS' : 'RETALHOS'));

  const [sucateamentos, setSucateamentos] = useState([]);
  const [loadingSuc, setLoadingSuc] = useState(true);
  const [reloadTokenSuc, setReloadTokenSuc] = useState(0);
  const [filtroStatusSuc, setFiltroStatusSuc] = useState('');
  const [filtroMaterialSuc, setFiltroMaterialSuc] = useState('');
  const [lotesSuc, setLotesSuc] = useState([]);
  const [formSuc, setFormSuc] = useState(FORM_SUC_VAZIO);
  const [formSucAcao, setFormSucAcao] = useState(FORM_SUC_ACAO_VAZIO);

  const materiaisPorId = useMemo(() => new Map((materiais || []).map((m) => [m.id, m])), [materiais]);
  const origemSelecionada = materiaisPorId.get(Number(form.material_origem_id));
  // Etapa 244 (RN-244.03): origem com controle de serie nao baixa pela geracao de retalho.
  const origemComSerie = Number(origemSelecionada?.controle_serie) === 1;
  // Fase 2 (achado 3): o payload e a tela leem o efetivo, nao so o estado — a caixa marcada nao baixa origem com serie.
  const baixarEfetivo = !!form.baixar_original && !origemComSerie;
  const materialSucSelecionado = materiaisPorId.get(Number(formSuc.material_id));

  useEffect(() => {
    let cancelado = false;
    setLoading(true);
    const params = {};
    if (filtroStatus) params.status = filtroStatus;
    if (filtroMaterialId) params.material_id = filtroMaterialId;
    if (filtroQ) params.q = filtroQ;
    api.get('/almoxarifado/sobras', { params })
      .then((r) => { if (!cancelado) setSobras(Array.isArray(r.data) ? r.data : []); })
      .catch(() => { if (!cancelado) { setSobras([]); toast.error('Não foi possível carregar as sobras'); } })
      .finally(() => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, [filtroStatus, filtroMaterialId, filtroQ, reloadToken]);

  // Catalogo e vinculos: carregados uma vez, no topo — sao usados tanto pelo filtro (material de
  // origem) quanto pelo modal de gerar retalho, mesmo padrao de ReservasAlmoxarifado.js.
  useEffect(() => {
    let cancelado = false;
    Promise.all([
      api.get('/almoxarifado/materiais').catch(() => ({ data: [] })),
      api.get('/almoxarifado/localizacoes').catch(() => ({ data: [] })),
      api.get('/almoxarifado/centros-custo').catch(() => ({ data: [] })),
      api.get('/almoxarifado/aux/ordens-servico').catch(() => ({ data: [] })),
      // Etapa 156 (RN-156.02, C366): a recusa da lista de projetos (de fora do modulo) fica guardada e os tres seletores dizem o motivo.
      api.get('/projetos').then((r) => ({ data: r.data, erro: null }), (erro) => ({ data: [], erro })),
    ]).then(([mat, loc, cc, os, proj]) => {
      if (cancelado) return;
      setMateriais(mat.data || []);
      setLocalizacoes(loc.data || []);
      setCentrosCusto(cc.data || []);
      setOrdensServico(os.data || []);
      setProjetos(proj.data || []);
      setErroProjetos(proj.erro);
    });
    return () => { cancelado = true; };
  }, []);

  // Lotes do material de origem, so quando o modal de gerar retalho esta aberto — mesma guarda
  // `cancelado` do efeito de lote em MovimentacoesAlmoxarifado.js. So importa quando o material tem
  // controle_lote (o select so aparece nesse caso), mas buscar sempre que o material troca e mais
  // simples e nao tem custo visivel: a lista fica sem uso quando o campo nao aparece.
  useEffect(() => {
    if (modal?.tipo !== 'gerar' || !form.material_origem_id) { setLotesOrigem([]); return undefined; }
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${form.material_origem_id}/lotes?com_saldo=1`)
      .then((res) => { if (!cancelado) setLotesOrigem(res.data || []); })
      .catch(() => { if (!cancelado) setLotesOrigem([]); });
    return () => { cancelado = true; };
  }, [modal?.tipo, form.material_origem_id]);

  // Fila de sucateamentos — so busca quando a aba esta aberta, mesmo espirito de "so quando o
  // modal que precisa" dos efeitos acima: e uma lista separada que a aba Retalhos nao usa.
  useEffect(() => {
    if (aba !== 'SUCATEAMENTOS') return undefined;
    let cancelado = false;
    setLoadingSuc(true);
    const params = {};
    if (filtroStatusSuc) params.status = filtroStatusSuc;
    if (filtroMaterialSuc) params.material_id = filtroMaterialSuc;
    api.get('/almoxarifado/sucateamentos', { params })
      .then((r) => { if (!cancelado) setSucateamentos(Array.isArray(r.data) ? r.data : []); })
      .catch(() => { if (!cancelado) { setSucateamentos([]); toast.error('Não foi possível carregar os sucateamentos'); } })
      .finally(() => { if (!cancelado) setLoadingSuc(false); });
    return () => { cancelado = true; };
  }, [aba, filtroStatusSuc, filtroMaterialSuc, reloadTokenSuc]);

  // Lotes do material a sucatear, so quando o modal de solicitar esta aberto — mesmo molde do
  // efeito de `lotesOrigem` acima.
  useEffect(() => {
    if (modal?.tipo !== 'solicitar' || !formSuc.material_id) { setLotesSuc([]); return undefined; }
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${formSuc.material_id}/lotes?com_saldo=1`)
      .then((res) => { if (!cancelado) setLotesSuc(res.data || []); })
      .catch(() => { if (!cancelado) setLotesSuc([]); });
    return () => { cancelado = true; };
  }, [modal?.tipo, formSuc.material_id]);

  const recarregar = useCallback(() => setReloadToken((t) => t + 1), []);
  const recarregarSuc = useCallback(() => setReloadTokenSuc((t) => t + 1), []);

  const abrirGerar = (evento) => {
    if (!bloquearSeNaoPode('movimentar', evento)) return;
    setForm(FORM_GERAR_VAZIO);
    setNovoMaterial(null);
    setModal({ tipo: 'gerar' });
  };

  const abrirEditar = (sobra, evento) => {
    if (!bloquearSeNaoPode('movimentar', evento)) return;
    setFormEditar({
      status: sobra.status || 'DISPONIVEL',
      localizacao_id: sobra.localizacao_id ?? '',
      observacoes: sobra.observacoes ?? '',
      reutilizavel: !!sobra.reutilizavel,
    });
    setModal({ tipo: 'editar', sobra });
  };

  /**
   * Atalho de criar o material do retalho (mold: RemessasTerceirosAlmoxarifado.js:289-294,
   * `abrirCriarMaterial`). Gate PROPRIO: `criar_material`, nao `movimentar` — mesma separacao de
   * perfis daquele precedente.
   *
   * Familia, proprietario E CATEGORIA sao herdados do material de ORIGEM (nao digitados aqui, nao
   * mostrados como campo): o retalho e aquele material, so que parcial — um campo digitavel
   * divergiria do catalogo, e um retalho de material de cliente que nascesse SEM dono viraria
   * patrimonio da GMP em silencio (decisao 5 do design, a mesma que `gerarRetalho` aplica no
   * servidor via `ownerRules.assertMesmoDonoNoRetalho`).
   */
  const abrirCriarMaterialRetalho = (evento) => {
    if (!bloquearSeNaoPode('criar_material', evento)) return;
    const origem = materiaisPorId.get(Number(form.material_origem_id));
    setNovoMaterial({
      nome: '', unidade: origem?.unidade || 'UN',
      familia_id: origem?.familia_id ?? null,
      proprietario_cliente_id: origem?.proprietario_cliente_id ?? null,
      categoria: origem?.categoria ?? '',
    });
  };

  const cadastrarMaterialDoRetalho = async () => {
    if (!String(novoMaterial?.nome || '').trim()) { toast.error('Informe o nome do novo material'); return; }
    if (!novoMaterial.familia_id) {
      toast.error('O material de origem não tem família cadastrada — o material do retalho precisa ser cadastrado em Compras → Materiais');
      return;
    }
    setSalvando(true);
    try {
      // Etapa 100 (RN-100.06c): origem LEGADA (subfamília no `familia_id`) vira o par do padrão.
      const familia = await familiaDoNovoMaterial(api, novoMaterial.familia_id);
      const prox = await api.get(`/almoxarifado/proximo-codigo?familia_id=${familia.familia_id}`);
      const criado = await api.post('/almoxarifado/materiais', {
        codigo: prox.data?.codigo,
        codigo_auto: 1,
        nome: String(novoMaterial.nome).trim(),
        unidade: String(novoMaterial.unidade || 'UN').trim(),
        ...familia,
        proprietario_cliente_id: novoMaterial.proprietario_cliente_id ?? null,
        categoria: novoMaterial.categoria || undefined,
      });
      setMateriais((lista) => [...lista, criado.data]);
      setForm((f) => ({ ...f, material_retalho_id: String(criado.data.id) }));
      setNovoMaterial(null);
      toast.success(`Material ${criado.data.codigo} criado — já selecionado como retalho`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar o material do retalho');
    } finally { setSalvando(false); }
  };

  const confirmarGerar = async () => {
    if (!form.material_origem_id) { toast.error('Selecione o material de origem'); return; }
    if (!form.material_retalho_id) { toast.error('Selecione o material do retalho'); return; }
    if (baixarEfetivo && !(Number(form.quantidade_baixa) > 0)) {
      toast.error('Informe a quantidade baixada do material de origem'); return;
    }
    if (baixarEfetivo && origemSelecionada?.controle_lote === 1 && !form.lote_origem_id) {
      toast.error('Este material controla lote: selecione o lote de origem'); return;
    }

    // `baixar_original` sempre EXPLICITO no payload (nunca omitido) — e o campo obrigatorio sem
    // default do GerarRetalhoSchema (decisao 2: um default aqui escolheria sozinho um dos modos).
    const payload = {
      material_origem_id: Number(form.material_origem_id),
      material_retalho_id: Number(form.material_retalho_id),
      baixar_original: baixarEfetivo,
    };
    if (form.quantidade_retalho !== '') payload.quantidade_retalho = Number(form.quantidade_retalho);
    if (baixarEfetivo) {
      payload.quantidade_baixa = Number(form.quantidade_baixa);
      if (form.lote_origem_id) payload.lote_origem_id = Number(form.lote_origem_id);
      if (form.os_id) payload.os_id = Number(form.os_id);
      if (form.projeto_id) payload.projeto_id = Number(form.projeto_id);
      if (form.centro_custo_id) payload.centro_custo_id = Number(form.centro_custo_id);
      if (form.justificativa) payload.justificativa = String(form.justificativa).trim();
    }
    if (form.localizacao_id) payload.localizacao_id = Number(form.localizacao_id);
    if (form.dimensoes_originais) payload.dimensoes_originais = form.dimensoes_originais.trim();
    if (form.dimensoes_restantes) payload.dimensoes_restantes = form.dimensoes_restantes.trim();
    if (form.norma) payload.norma = form.norma.trim();
    if (form.espessura !== '') payload.espessura = Number(form.espessura);
    if (form.diametro !== '') payload.diametro = Number(form.diametro);
    if (form.largura !== '') payload.largura = Number(form.largura);
    if (form.comprimento !== '') payload.comprimento = Number(form.comprimento);
    if (form.peso_aproximado !== '') payload.peso_aproximado = Number(form.peso_aproximado);
    if (form.material_descricao) payload.material_descricao = form.material_descricao.trim();
    if (form.observacoes) payload.observacoes = form.observacoes.trim();
    if (form.projeto_origem_id) payload.projeto_origem_id = Number(form.projeto_origem_id);
    if (form.os_origem_id) payload.os_origem_id = Number(form.os_origem_id);

    setSalvando(true);
    try {
      const res = await api.post('/almoxarifado/sobras/gerar-retalho', payload);
      toast.success(baixarEfetivo
        ? 'Retalho gerado — o material de origem foi baixado'
        : 'Retalho gerado — nada foi baixado (a peça já tinha saído do estoque)');
      // Task 9: oferece a etiqueta do retalho recem-criado (nao forca — o EtiquetasPdfModal so
      // ABRE, quem decide imprimir e o operador). `res.data.sobra` e a linha completa da tabela
      // `sobras_material_almoxarifado` (scrapService.gerarRetalho); o material-retalho ja esta em
      // `materiaisPorId` porque veio do MESMO select que acabou de ser usado no payload.
      const materialRetalho = materiaisPorId.get(Number(form.material_retalho_id));
      if (res.data?.sobra && materialRetalho) {
        setEtiquetas([montarEtiquetaRetalho(res.data.sobra, materialRetalho)]);
      }
      setModal(null);
      recarregar();
    } catch (err) {
      // A mensagem do backend ensina o caminho certo (controle de serie, dono diferente, lote
      // faltando) — trocar por um texto generico apagaria justamente a instrucao que resolve.
      toast.error(err.response?.data?.error || 'Erro ao gerar o retalho');
    } finally { setSalvando(false); }
  };

  const confirmarEditar = async () => {
    const { sobra } = modal;
    setSalvando(true);
    try {
      const res = await api.put(`/almoxarifado/sobras/${sobra.id}`, {
        status: formEditar.status,
        localizacao_id: formEditar.localizacao_id ? Number(formEditar.localizacao_id) : null,
        observacoes: formEditar.observacoes ? String(formEditar.observacoes).trim() : null,
        reutilizavel: !!formEditar.reutilizavel,
      });
      setSobras((lista) => lista.map((s) => (s.id === sobra.id ? { ...s, ...res.data } : s)));
      toast.success('Sobra atualizada');
      setModal(null);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao atualizar a sobra');
    } finally { setSalvando(false); }
  };

  /**
   * Abre "Solicitar sucateamento". `prefill` e usado pelo botao "Sucatear" da linha do retalho
   * (brief): pre-preenche `material_id` (o material-RETALHO, o que esta na prateleira) e
   * `sobra_id` — o operador nao digita de novo o que a tela ja sabe.
   */
  const abrirSolicitarSucateamento = (evento, prefill = {}) => {
    if (!bloquearSeNaoPode('movimentar', evento)) return;
    setFormSuc({ ...FORM_SUC_VAZIO, ...prefill });
    setModal({ tipo: 'solicitar' });
  };

  const confirmarSolicitarSucateamento = async () => {
    if (!formSuc.material_id) { toast.error('Selecione o material a sucatear'); return; }
    if (!(Number(formSuc.quantidade) > 0)) { toast.error('Informe a quantidade a sucatear'); return; }
    if (materialSucSelecionado?.controle_lote === 1 && !formSuc.lote_id) {
      toast.error('Este material controla lote: selecione o lote'); return;
    }
    if (!String(formSuc.justificativa || '').trim()) {
      toast.error('Justificativa é obrigatória para sucatear: a baixa SUCATA exige o motivo escrito.');
      return;
    }

    const payload = {
      material_id: Number(formSuc.material_id),
      quantidade: Number(formSuc.quantidade),
      justificativa: String(formSuc.justificativa).trim(),
    };
    if (formSuc.lote_id) payload.lote_id = Number(formSuc.lote_id);
    if (formSuc.sobra_id) payload.sobra_id = Number(formSuc.sobra_id);
    if (formSuc.classificacao) payload.classificacao = String(formSuc.classificacao).trim();
    if (formSuc.peso_estimado !== '') payload.peso_estimado = Number(formSuc.peso_estimado);
    if (formSuc.projeto_origem_id) payload.projeto_origem_id = Number(formSuc.projeto_origem_id);
    if (formSuc.os_origem_id) payload.os_origem_id = Number(formSuc.os_origem_id);
    if (formSuc.observacoes) payload.observacoes = String(formSuc.observacoes).trim();

    setSalvando(true);
    try {
      await api.post('/almoxarifado/sucateamentos', payload);
      toast.success('Sucateamento solicitado — aguardando as duas assinaturas (almoxarifado e gestão)');
      setModal(null);
      recarregarSuc();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao solicitar o sucateamento');
    } finally { setSalvando(false); }
  };

  /**
   * Assina UMA perna. `perna` e `'almoxarifado'` ou `'gestao'` — o nome vira o segmento da rota
   * (`/aprovar-almoxarifado` / `/aprovar-gestao`) e a `acao` do gate, no mesmo molde declarativo
   * de `PERNAS` em scrapDisposalService.js.
   *
   * O toast distingue os dois desfechos possiveis (contrato de `aprovar`, task-7-report.md): esta
   * assinatura pode ser a PRIMEIRA perna (falta a outra, nada mudou no estoque ainda) ou a
   * SEGUNDA (as duas fecharam, a baixa SAIU do estoque agora) — sao noticias bem diferentes para
   * quem clicou.
   */
  const aprovarSucateamento = async (sucateamento, perna, evento) => {
    const acao = perna === 'almoxarifado' ? 'aprovar_sucateamento' : 'aprovar_sucateamento_gestao';
    if (!bloquearSeNaoPode(acao, evento)) return;
    try {
      const res = await api.post(`/almoxarifado/sucateamentos/${sucateamento.id}/aprovar-${perna}`, {});
      // Etapa 69: o sucateamento ligado a NC baixa do BLOQUEADO (o reprovado), nao do disponivel
      // — o toast diz de onde saiu, para ninguem procurar a baixa no saldo livre.
      const baixa = sucateamento.nao_conformidade_numero
        ? `Sucateamento aprovado nas duas pernas — a baixa do material bloqueado (reprovado na ${sucateamento.nao_conformidade_numero}) foi emitida no estoque`
        : 'Sucateamento aprovado nas duas pernas — a baixa foi emitida no estoque';
      toast.success(res.data?.baixa_emitida
        ? baixa
        : 'Perna assinada — falta a assinatura da outra perna para a baixa sair');
      recarregarSuc();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao aprovar o sucateamento');
    }
  };

  // Rejeitar e Registrar destino NAO tem uma unica `acao` de requirePermission (o gate real e "quem
  // aprova ALGUMA das duas pernas") — por isso abrir o modal aqui nao passa por `bloquearSeNaoPode`
  // (nao ha uma acao unica para checar): a visibilidade do BOTAO ja e o gate do lado do cliente
  // (`pode('aprovar_sucateamento') || pode('aprovar_sucateamento_gestao')`), e o servico decide de
  // verdade.
  const abrirRejeitarSucateamento = (sucateamento) => {
    setFormSucAcao(FORM_SUC_ACAO_VAZIO);
    setModal({ tipo: 'rejeitar', sucateamento });
  };

  const confirmarRejeitarSucateamento = async () => {
    const texto = String(formSucAcao.motivo || '').trim();
    if (!texto) { toast.error('Informe o motivo da rejeição'); return; }
    setSalvando(true);
    try {
      await api.post(`/almoxarifado/sucateamentos/${modal.sucateamento.id}/rejeitar`, { motivo: texto });
      toast.success('Sucateamento rejeitado');
      setModal(null);
      recarregarSuc();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao rejeitar o sucateamento');
    } finally { setSalvando(false); }
  };

  const abrirDestinoSucateamento = (sucateamento) => {
    setFormSucAcao(FORM_SUC_ACAO_VAZIO);
    setModal({ tipo: 'destino', sucateamento });
  };

  const confirmarDestinoSucateamento = async () => {
    if (!formSucAcao.destino) { toast.error('Selecione o destino'); return; }
    if (formSucAcao.destino === 'VENDIDA' && !(Number(formSucAcao.valor_venda) > 0)) {
      toast.error('Informe o valor da venda da sucata (maior que zero)'); return;
    }
    setSalvando(true);
    try {
      // Multipart (contrato da Task 7): `destino` + `valor_venda` (string, o servidor coage) +
      // `comprovante` opcional. Mesmo molde de LotesAlmoxarifado.js (anexar certificado).
      const fd = new FormData();
      fd.append('destino', formSucAcao.destino);
      if (formSucAcao.valor_venda !== '') fd.append('valor_venda', formSucAcao.valor_venda);
      if (formSucAcao.comprovante) fd.append('comprovante', formSucAcao.comprovante);
      await api.post(`/almoxarifado/sucateamentos/${modal.sucateamento.id}/destino`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Destino registrado');
      setModal(null);
      recarregarSuc();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar o destino');
    } finally { setSalvando(false); }
  };

  /**
   * Cancelar nao tem modal (ao contrario de Remessas): o servico NAO recebe motivo nenhum
   * (`scrapDisposalService.cancelar(db, user, id)`) — desistir do proprio pedido nao exige
   * justificativa, so confirmacao. Mesmo molde de `handleDelete` em MateriaisAlmoxarifado.js
   * (`window.confirm`).
   */
  const cancelarSucateamento = async (sucateamento, evento) => {
    if (!bloquearSeNaoPode('movimentar', evento)) return;
    if (!window.confirm(`Cancelar a solicitação de sucateamento de ${sucateamento.material_codigo}?`)) return;
    try {
      await api.post(`/almoxarifado/sucateamentos/${sucateamento.id}/cancelar`, {});
      toast.success('Sucateamento cancelado');
      recarregarSuc();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao cancelar o sucateamento');
    }
  };

  const confirmar = () => {
    if (modal?.tipo === 'gerar') return confirmarGerar();
    if (modal?.tipo === 'editar') return confirmarEditar();
    if (modal?.tipo === 'solicitar') return confirmarSolicitarSucateamento();
    if (modal?.tipo === 'rejeitar') return confirmarRejeitarSucateamento();
    if (modal?.tipo === 'destino') return confirmarDestinoSucateamento();
    return undefined;
  };

  const rotuloLocalizacao = (l) => `${l.endereco_completo || formatLocalizacaoLabel(l, localizacoes)}${l.descricao ? ` — ${l.descricao}` : ''}`;

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1><FiScissors size={20} /> Sobras e Retalhos</h1>
          <p>
            {aba === 'RETALHOS'
              ? (loading ? 'Carregando...'
                : `${sobras.length} sobra(s) · retalho rastreável, disponível antes de cortar chapa nova`)
              : (loadingSuc ? 'Carregando...'
                : `${sucateamentos.length} sucateamento(s) · dupla assinatura antes de sair do patrimônio`)}
          </p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={aba === 'RETALHOS' ? recarregar : recarregarSuc}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
          {aba === 'RETALHOS' ? (
            <button className="btn-almox-primary" onClick={abrirGerar}>
              <FiScissors size={13} /> Gerar retalho
            </button>
          ) : (
            <button className="btn-almox-primary" onClick={(e) => abrirSolicitarSucateamento(e)}>
              <FiTrash2 size={13} /> Solicitar sucateamento
            </button>
          )}
        </div>
      </div>

      {/* Abas — Task 9: molde de LotesAlmoxarifado.js (botoes primary/secondary alternando, sem
          CSS novo). Os MODAIS ficam fora do bloco de cada aba (mais abaixo): o botao "Sucatear" da
          linha do retalho abre o modal de solicitar sem trocar de aba. */}
      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        <button className={aba === 'RETALHOS' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('RETALHOS')}>Retalhos</button>
        <button className={aba === 'SUCATEAMENTOS' ? 'btn-almox-primary' : 'btn-almox-secondary'} onClick={() => setAba('SUCATEAMENTOS')}>Sucateamentos</button>
      </div>

      {aba === 'RETALHOS' && (
      <>
      <div className="almox-filters">
        <select className="almox-select" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS_SOBRA.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select className="almox-select" value={filtroMaterialId} onChange={(e) => setFiltroMaterialId(e.target.value)}>
          <option value="">Todos os materiais de origem</option>
          {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
        </select>
        <input className="almox-input" style={{ maxWidth: 260 }} placeholder="Buscar por norma, dimensão ou descrição"
          value={filtroQ} onChange={(e) => setFiltroQ(e.target.value)} />
      </div>

      <div className="almox-table-container">
        {loading ? <SkeletonTable rows={6} columns={7} />
          : sobras.length === 0 ? (
            <div className="almox-empty"><p>Nenhuma sobra registrada</p></div>
          ) : (
            <table className="almox-table almox-sobra-lista">
              <thead>
                <tr>
                  <th>Origem → Retalho</th><th>Dimensões restantes</th><th>Peso</th>
                  <th>Localização</th><th>Status</th><th>Responsável</th><th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {sobras.map((s) => {
                  const origem = materiaisPorId.get(s.material_id);
                  const retalho = materiaisPorId.get(s.material_retalho_id);
                  const info = statusInfo(s.status);
                  return (
                    <tr key={s.id}
                      style={{ background: String(s.id) === destaqueSobraId ? 'rgba(79,172,254,0.10)' : undefined }}>
                      <td>
                        {origem ? `${origem.codigo} — ${origem.nome}` : `#${s.material_id}`}
                        {' → '}
                        <button type="button" className="almox-link-btn"
                          onClick={() => setExtratoMaterialId(s.material_retalho_id)}>
                          {retalho ? `${retalho.codigo} — ${retalho.nome}` : `#${s.material_retalho_id}`}
                        </button>
                        <SeloProprietario material={retalho} />
                      </td>
                      <td>{s.dimensoes_restantes || '—'}</td>
                      <td>{s.peso_aproximado !== null && s.peso_aproximado !== undefined ? `${s.peso_aproximado} kg` : '—'}</td>
                      <td>{s.localizacao_codigo || '—'}</td>
                      <td><span className={`almox-badge almox-badge-${info.cls}`}>{info.label}</span></td>
                      <td>{s.criado_por_nome || '—'}</td>
                      <td>
                        <div className="almox-actions">
                          <button className="btn-almox-secondary"
                            title="Editar status, localização ou observações da sobra"
                            onClick={(e) => abrirEditar(s, e)}>
                            <FiEdit2 size={13} /> Editar
                          </button>
                          <button className="btn-almox-secondary" disabled={!retalho}
                            title="Imprimir etiqueta deste retalho"
                            onClick={() => setEtiquetas([montarEtiquetaRetalho(s, retalho)])}>
                            <FiTag size={13} /> Etiqueta
                          </button>
                          <button className="btn-almox-secondary"
                            title="Solicitar sucateamento deste retalho"
                            onClick={(e) => abrirSolicitarSucateamento(e, {
                              material_id: String(s.material_retalho_id), sobra_id: String(s.id),
                            })}>
                            <FiTrash2 size={13} /> Sucatear
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
      </div>
      </>
      )}

      {aba === 'SUCATEAMENTOS' && (
      <>
      <div className="almox-filters">
        <select className="almox-select" value={filtroStatusSuc} onChange={(e) => setFiltroStatusSuc(e.target.value)}>
          <option value="">Todos os status</option>
          {STATUS_SUCATEAMENTO.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select className="almox-select" value={filtroMaterialSuc} onChange={(e) => setFiltroMaterialSuc(e.target.value)}>
          <option value="">Todos os materiais</option>
          {materiais.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.nome}</option>)}
        </select>
      </div>

      <div className="almox-table-container">
        {loadingSuc ? <SkeletonTable rows={6} columns={6} />
          : sucateamentos.length === 0 ? (
            <div className="almox-empty"><p>Nenhum sucateamento registrado</p></div>
          ) : (
            <table className="almox-table almox-sucateamento-lista">
              <thead>
                <tr>
                  <th>Material</th><th>Quantidade</th><th>Classificação</th>
                  <th>Status</th><th>Solicitante</th><th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {sucateamentos.map((s) => {
                  const info = statusSucInfo(s.status);
                  // As CINCO condicoes do docstring (fix round 1 acrescentou a quinta): status
                  // SOLICITADO, a perna ainda sem assinatura, `pode(acao)`, nao-e-o-solicitante, e
                  // nao-assinou-a-outra-perna (barreira 3 do servico).
                  const naoEhSolicitante = Number(s.solicitante_id) !== Number(user?.id);
                  const naoAssinouAOutraPerna = (pernaAlvo) => (pernaAlvo === 'almoxarifado'
                    ? Number(s.aprovador_gestao_id) !== Number(user?.id)
                    : Number(s.aprovador_almox_id) !== Number(user?.id));
                  const mostraAprovarAlmox = s.status === 'SOLICITADO' && !s.aprovador_almox_id
                    && naoEhSolicitante && pode('aprovar_sucateamento') && naoAssinouAOutraPerna('almoxarifado');
                  const mostraAprovarGestao = s.status === 'SOLICITADO' && !s.aprovador_gestao_id
                    && naoEhSolicitante && pode('aprovar_sucateamento_gestao') && naoAssinouAOutraPerna('gestao');
                  const aprovaAlgumaPerna = pode('aprovar_sucateamento') || pode('aprovar_sucateamento_gestao');
                  return (
                    <tr key={s.id}>
                      <td>
                        {s.material_codigo} — {s.material_nome}
                        <SeloProprietario material={s} />
                        {/* Etapa 69 (RN-13): o sucateamento que nasceu de uma NC decidida Sucatear.
                            A segunda assinatura dele baixa do BLOQUEADO (o reprovado), nao do
                            disponivel — o aprovador precisa saber de onde sai antes de assinar.
                            O comum (`nao_conformidade_numero` null) nao ganha nada. */}
                        {s.nao_conformidade_numero && (
                          <div style={{ marginTop: 4 }}>
                            <span className="almox-badge almox-badge-critico" data-testid="selo-nc-sucateamento"
                              title={`Origem: não conformidade ${s.nao_conformidade_numero}`}>
                              Origem: {s.nao_conformidade_numero}
                            </span>
                            <small style={{ display: 'block', color: '#6b7280', marginTop: 2 }}>
                              Material reprovado — baixa do material bloqueado, não do disponível
                            </small>
                          </div>
                        )}
                      </td>
                      <td>{numeroPtBr(s.quantidade)} {s.material_unidade || ''}</td>
                      <td>{s.classificacao || '—'}</td>
                      <td><span className={`almox-badge almox-badge-${info.cls}`}>{info.label}</span></td>
                      <td>{s.solicitante_nome || '—'}</td>
                      <td>
                        <div className="almox-actions">
                          {mostraAprovarAlmox && (
                            <button className="btn-almox-primary" title="Assinar a perna do almoxarifado"
                              onClick={(e) => aprovarSucateamento(s, 'almoxarifado', e)}>
                              <FiCheck size={13} /> Aprovar almoxarifado
                            </button>
                          )}
                          {mostraAprovarGestao && (
                            <button className="btn-almox-primary" title="Assinar a perna da gestão"
                              onClick={(e) => aprovarSucateamento(s, 'gestao', e)}>
                              <FiCheck size={13} /> Aprovar gestão
                            </button>
                          )}
                          {STATUS_SUC_COM_REJEITAR.includes(s.status) && aprovaAlgumaPerna && (
                            <button className="btn-almox-secondary" title="Rejeitar a solicitação"
                              onClick={() => abrirRejeitarSucateamento(s)}>
                              <FiXCircle size={13} /> Rejeitar
                            </button>
                          )}
                          {STATUS_SUC_COM_DESTINO.includes(s.status) && aprovaAlgumaPerna && (
                            <button className="btn-almox-secondary" title="Registrar venda ou descarte"
                              onClick={() => abrirDestinoSucateamento(s)}>
                              <FiDollarSign size={13} /> Registrar destino
                            </button>
                          )}
                          {STATUS_SUC_COM_CANCELAR.includes(s.status) && Number(s.solicitante_id) === Number(user?.id) && (
                            <button className="btn-almox-secondary" title="Cancelar a própria solicitação"
                              onClick={(e) => cancelarSucateamento(s, e)}>
                              <FiSlash size={13} /> Cancelar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
      </div>
      </>
      )}

      {modal?.tipo === 'gerar' && (
        <div className="almox-modal-overlay" onClick={() => { if (!salvando) setModal(null); }}>
          <div className="almox-modal almox-modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Gerar retalho</h2>
              <button className="almox-modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Material de origem<span className="required">*</span></label>
                  <select className="almox-form-select" value={form.material_origem_id}
                    onChange={(e) => {
                      // Etapa 244 (RN-244.04): origem com serie nao baixa aqui (o servidor recusa) — a troca desmarca a caixa.
                      const nova = materiaisPorId.get(Number(e.target.value));
                      const serie = Number(nova?.controle_serie) === 1;
                      setForm((f) => ({ ...f, material_origem_id: e.target.value, lote_origem_id: '',
                        baixar_original: serie ? false : f.baixar_original }));
                    }}>
                    <option value="">Selecionar material...</option>
                    {materiais.map((m) => (
                      <option key={m.id} value={m.id}>{rotuloMaterialComDono(m, `${m.codigo} — ${m.nome}`)}</option>
                    ))}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Material do retalho<span className="required">*</span></label>
                  <select className="almox-form-select" value={form.material_retalho_id}
                    onChange={(e) => setForm((f) => ({ ...f, material_retalho_id: e.target.value }))}>
                    <option value="">Selecionar material...</option>
                    {materiais.map((m) => (
                      <option key={m.id} value={m.id}>{rotuloMaterialComDono(m, `${m.codigo} — ${m.nome}`)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="button" className="btn-almox-secondary" style={{ marginBottom: 8 }}
                title="Cadastrar agora o material que representa o retalho, já com família, dono e categoria da origem"
                onClick={abrirCriarMaterialRetalho}>
                <FiPlus size={13} /> Criar material do retalho
              </button>

              {novoMaterial && (
                // Sem a classe `almox-field` no CONTORNO, de proposito (mesmo motivo do mold em
                // RemessasTerceirosAlmoxarifado.js): cada rotulo deste sub-formulario precisa do
                // seu proprio `.almox-field`, senao "nome" e "unidade" caem no mesmo campo e uma
                // busca por rotulo devolve sempre o primeiro input.
                <div style={{ border: '1px solid var(--gmp-border)', padding: 8, borderRadius: 6, marginBottom: 8 }}>
                  <p style={{ marginTop: 0, fontSize: '0.8rem' }}>
                    O código é gerado pela família do material de origem, e o proprietário e a
                    categoria são herdados dele — o retalho continua sendo do mesmo dono e da mesma
                    categoria da chapa cortada.
                  </p>
                  <div className="almox-field">
                    <label className="almox-label">Nome do novo material<span className="required">*</span></label>
                    <input className="almox-input" value={novoMaterial.nome}
                      onChange={(e) => setNovoMaterial((m) => ({ ...m, nome: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Unidade do novo material</label>
                    <input className="almox-input" value={novoMaterial.unidade}
                      onChange={(e) => setNovoMaterial((m) => ({ ...m, unidade: e.target.value }))} />
                  </div>
                  <div className="almox-actions" style={{ marginTop: 8 }}>
                    <button type="button" className="btn-almox-primary" disabled={salvando}
                      onClick={cadastrarMaterialDoRetalho}>Cadastrar e usar</button>
                    <button type="button" className="btn-almox-secondary"
                      onClick={() => setNovoMaterial(null)}>Cancelar cadastro</button>
                  </div>
                </div>
              )}

              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Quantidade do retalho</label>
                  <input className="almox-input" type="number" min="0" value={form.quantidade_retalho}
                    onChange={(e) => setForm((f) => ({ ...f, quantidade_retalho: e.target.value }))} />
                  <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                    Em branco, entra 1 unidade — o corte devolve uma peça.
                  </small>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Localização do retalho</label>
                  <select className="almox-form-select" value={form.localizacao_id}
                    onChange={(e) => setForm((f) => ({ ...f, localizacao_id: e.target.value }))}>
                    <option value="">—</option>
                    {localizacoes.map((l) => <option key={l.id} value={l.id}>{rotuloLocalizacao(l)}</option>)}
                  </select>
                </div>
              </div>

              <div className="almox-field almox-form-full">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem', color: 'var(--gmp-text)' }}>
                  <input type="checkbox" checked={baixarEfetivo} disabled={origemComSerie}
                    onChange={(e) => setForm((f) => ({ ...f, baixar_original: e.target.checked }))} />
                  Baixar o material de origem agora (a peça está saindo do estoque neste momento)
                </label>
                <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                  Desmarcado: use quando a sobra já saiu antes (retorno do chão de fábrica) — nada é
                  baixado agora, só o retalho é creditado.
                </small>
                {origemComSerie && (
                  // Etapa 244 (RN-244.03): a geracao de retalho recusa a baixa de origem com serie (nao ha como dizer QUAL serie
                  // sai). O aviso vem antes do formulario inteiro, com o caminho que grava a serie e o lote.
                  <p id="retalho-aviso-serie" style={{ color: 'var(--gmp-warning, #b45309)', fontSize: '0.8rem', margin: '6px 0 0' }}>
                    Este material tem controle por número de série: a peça não é baixada aqui. Baixe a peça em Movimentações → Saída
                    (lá se escolhe o número de série) e gere o retalho com a opção de baixar desmarcada.
                  </p>
                )}
              </div>

              {baixarEfetivo && (
                <>
                  <div className="almox-section-title">Baixa do material de origem</div>
                  <div className="almox-form-grid">
                    <div className="almox-field">
                      <label className="almox-label">Quantidade baixada<span className="required">*</span></label>
                      <input className="almox-input" type="number" min="0" value={form.quantidade_baixa}
                        onChange={(e) => setForm((f) => ({ ...f, quantidade_baixa: e.target.value }))} />
                    </div>
                    {origemSelecionada?.controle_lote === 1 && (
                      <div className="almox-field">
                        <label className="almox-label">Lote de origem<span className="required">*</span></label>
                        <select className="almox-form-select" value={form.lote_origem_id}
                          onChange={(e) => setForm((f) => ({ ...f, lote_origem_id: e.target.value }))}>
                          <option value="">Selecionar lote...</option>
                          {lotesOrigem.map((l) => <option key={l.id} value={l.id}>{l.codigo} — saldo {numeroPtBr(l.saldo)}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="almox-field">
                      <label className="almox-label">OS da saída</label>
                      <select className="almox-form-select" value={form.os_id}
                        onChange={(e) => setForm((f) => ({ ...f, os_id: e.target.value }))}>
                        <option value="">—</option>
                        {ordensServico.map((os) => (
                          <option key={os.id} value={os.id}>
                            {os.numero_os}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="almox-field">
                      <label className="almox-label">Projeto da saída</label>
                      <select className="almox-form-select" value={form.projeto_id}
                        onChange={(e) => setForm((f) => ({ ...f, projeto_id: e.target.value }))}>
                        <option value="">—</option>
                        {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                      </select>
                      <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                    </div>
                    <div className="almox-field">
                      <label className="almox-label">Centro de custo</label>
                      <select className="almox-form-select" value={form.centro_custo_id}
                        onChange={(e) => setForm((f) => ({ ...f, centro_custo_id: e.target.value }))}>
                        <option value="">—</option>
                        {centrosCusto.map((cc) => <option key={cc.id} value={cc.id}>{cc.codigo} — {cc.nome}</option>)}
                      </select>
                    </div>
                    <div className="almox-field almox-form-full">
                      <label className="almox-label">Justificativa da saída</label>
                      <textarea className="almox-textarea" rows={2} value={form.justificativa}
                        onChange={(e) => setForm((f) => ({ ...f, justificativa: e.target.value }))} />
                      <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Em branco, o sistema registra uma justificativa automática citando o corte.
                      </small>
                    </div>
                  </div>
                </>
              )}

              <div className="almox-section-title">Dimensões do retalho</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Dimensões originais</label>
                  <input className="almox-input" value={form.dimensoes_originais}
                    onChange={(e) => setForm((f) => ({ ...f, dimensoes_originais: e.target.value }))} placeholder="3000x1500x12,7" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Dimensões restantes</label>
                  <input className="almox-input" value={form.dimensoes_restantes}
                    onChange={(e) => setForm((f) => ({ ...f, dimensoes_restantes: e.target.value }))} placeholder="1800x1500x12,7" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Norma</label>
                  <input className="almox-input" value={form.norma}
                    onChange={(e) => setForm((f) => ({ ...f, norma: e.target.value }))} placeholder="ASTM A36" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Espessura (mm)</label>
                  <input className="almox-input" type="number" min="0" value={form.espessura}
                    onChange={(e) => setForm((f) => ({ ...f, espessura: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Diâmetro (mm)</label>
                  <input className="almox-input" type="number" min="0" value={form.diametro}
                    onChange={(e) => setForm((f) => ({ ...f, diametro: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Largura (mm)</label>
                  <input className="almox-input" type="number" min="0" value={form.largura}
                    onChange={(e) => setForm((f) => ({ ...f, largura: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Comprimento (mm)</label>
                  <input className="almox-input" type="number" min="0" value={form.comprimento}
                    onChange={(e) => setForm((f) => ({ ...f, comprimento: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Peso aproximado (kg)</label>
                  <input className="almox-input" type="number" min="0" value={form.peso_aproximado}
                    onChange={(e) => setForm((f) => ({ ...f, peso_aproximado: e.target.value }))} />
                </div>
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Descrição do material</label>
                  <input className="almox-input" value={form.material_descricao}
                    onChange={(e) => setForm((f) => ({ ...f, material_descricao: e.target.value }))}
                    placeholder="Meia chapa de aço carbono" />
                </div>
              </div>

              <div className="almox-section-title">Rastreio do corte (opcional)</div>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Projeto de origem</label>
                  <select className="almox-form-select" value={form.projeto_origem_id}
                    onChange={(e) => setForm((f) => ({ ...f, projeto_origem_id: e.target.value }))}>
                    <option value="">—</option>
                    {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                  <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">OS de origem</label>
                  <select className="almox-form-select" value={form.os_origem_id}
                    onChange={(e) => setForm((f) => ({ ...f, os_origem_id: e.target.value }))}>
                    <option value="">—</option>
                    {ordensServico.map((os) => (
                      <option key={os.id} value={os.id}>
                        {os.numero_os}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="almox-field almox-form-full">
                <label className="almox-label">Observações</label>
                <textarea className="almox-textarea" rows={2} value={form.observacoes}
                  onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setModal(null)} disabled={salvando}>Fechar</button>
              <button className="btn-almox-primary" onClick={confirmar} disabled={salvando}>
                {salvando ? 'Gerando...' : 'Gerar retalho'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal?.tipo === 'editar' && (
        <div className="almox-modal-overlay" onClick={() => { if (!salvando) setModal(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Editar sobra</h2>
              <button className="almox-modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <div className="almox-field">
                <label className="almox-label">Status</label>
                <select className="almox-form-select" value={formEditar.status}
                  onChange={(e) => setFormEditar((f) => ({ ...f, status: e.target.value }))}>
                  {STATUS_SOBRA.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div className="almox-field">
                <label className="almox-label">Localização</label>
                <select className="almox-form-select" value={formEditar.localizacao_id}
                  onChange={(e) => setFormEditar((f) => ({ ...f, localizacao_id: e.target.value }))}>
                  <option value="">—</option>
                  {localizacoes.map((l) => <option key={l.id} value={l.id}>{rotuloLocalizacao(l)}</option>)}
                </select>
              </div>
              <div className="almox-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem', color: 'var(--gmp-text)' }}>
                  <input type="checkbox" checked={formEditar.reutilizavel}
                    onChange={(e) => setFormEditar((f) => ({ ...f, reutilizavel: e.target.checked }))} />
                  Reutilizável (aparece como sugestão de retalho antes de cortar material novo)
                </label>
              </div>
              <div className="almox-field">
                <label className="almox-label">Observações</label>
                <textarea className="almox-textarea" rows={2} value={formEditar.observacoes}
                  onChange={(e) => setFormEditar((f) => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setModal(null)} disabled={salvando}>Fechar</button>
              <button className="btn-almox-primary" onClick={confirmar} disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal?.tipo === 'solicitar' && (
        <div className="almox-modal-overlay" onClick={() => { if (!salvando) setModal(null); }}>
          <div className="almox-modal almox-modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Solicitar sucateamento</h2>
              <button className="almox-modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0, fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>
                A solicitação não move saldo nenhum — a baixa só sai do estoque quando as DUAS
                assinaturas (almoxarifado e gestão) fecharem o processo.
              </p>
              <div className="almox-form-grid">
                <div className="almox-field">
                  <label className="almox-label">Material a sucatear<span className="required">*</span></label>
                  <select className="almox-form-select" value={formSuc.material_id}
                    onChange={(e) => setFormSuc((f) => ({ ...f, material_id: e.target.value, lote_id: '' }))}>
                    <option value="">Selecionar material...</option>
                    {materiais.map((m) => (
                      <option key={m.id} value={m.id}>{rotuloMaterialComDono(m, `${m.codigo} — ${m.nome}`)}</option>
                    ))}
                  </select>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Quantidade a sucatear<span className="required">*</span></label>
                  <input className="almox-input" type="number" min="0" value={formSuc.quantidade}
                    onChange={(e) => setFormSuc((f) => ({ ...f, quantidade: e.target.value }))} />
                </div>
                {materialSucSelecionado?.controle_lote === 1 && (
                  <div className="almox-field">
                    <label className="almox-label">Lote<span className="required">*</span></label>
                    <select className="almox-form-select" value={formSuc.lote_id}
                      onChange={(e) => setFormSuc((f) => ({ ...f, lote_id: e.target.value }))}>
                      <option value="">Selecionar lote...</option>
                      {lotesSuc.map((l) => <option key={l.id} value={l.id}>{l.codigo} — saldo {numeroPtBr(l.saldo)}</option>)}
                    </select>
                  </div>
                )}
                <div className="almox-field">
                  <label className="almox-label">Classificação</label>
                  <input className="almox-input" list="almox-suc-classificacoes" value={formSuc.classificacao}
                    onChange={(e) => setFormSuc((f) => ({ ...f, classificacao: e.target.value }))} />
                  <datalist id="almox-suc-classificacoes">
                    {CLASSIFICACOES_SUGERIDAS.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div className="almox-field">
                  <label className="almox-label">Peso estimado (kg)</label>
                  <input className="almox-input" type="number" min="0" value={formSuc.peso_estimado}
                    onChange={(e) => setFormSuc((f) => ({ ...f, peso_estimado: e.target.value }))} />
                </div>
                <div className="almox-field">
                  <label className="almox-label">Projeto de origem</label>
                  <select className="almox-form-select" value={formSuc.projeto_origem_id}
                    onChange={(e) => setFormSuc((f) => ({ ...f, projeto_origem_id: e.target.value }))}>
                    <option value="">—</option>
                    {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                  <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                </div>
                <div className="almox-field">
                  <label className="almox-label">OS de origem</label>
                  <select className="almox-form-select" value={formSuc.os_origem_id}
                    onChange={(e) => setFormSuc((f) => ({ ...f, os_origem_id: e.target.value }))}>
                    <option value="">—</option>
                    {ordensServico.map((os) => (
                      <option key={os.id} value={os.id}>
                        {os.numero_os}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="almox-field almox-form-full">
                <label className="almox-label">Justificativa<span className="required">*</span></label>
                <textarea className="almox-textarea" rows={2} value={formSuc.justificativa}
                  onChange={(e) => setFormSuc((f) => ({ ...f, justificativa: e.target.value }))} />
                <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                  Obrigatória — fica no livro de movimentações como a única explicação de por que o
                  material sumiu do patrimônio.
                </small>
              </div>
              <div className="almox-field almox-form-full">
                <label className="almox-label">Observações</label>
                <textarea className="almox-textarea" rows={2} value={formSuc.observacoes}
                  onChange={(e) => setFormSuc((f) => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setModal(null)} disabled={salvando}>Fechar</button>
              <button className="btn-almox-primary" onClick={confirmar} disabled={salvando}>
                {salvando ? 'Solicitando...' : 'Solicitar sucateamento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal?.tipo === 'rejeitar' && (
        <div className="almox-modal-overlay" onClick={() => { if (!salvando) setModal(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Rejeitar sucateamento</h2>
              <button className="almox-modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}><strong>{modal.sucateamento.material_codigo}</strong> — {modal.sucateamento.material_nome}</p>
              <div className="almox-field">
                <label className="almox-label">Motivo da rejeição<span className="required">*</span></label>
                <textarea className="almox-textarea" rows={3} value={formSucAcao.motivo}
                  onChange={(e) => setFormSucAcao((f) => ({ ...f, motivo: e.target.value }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setModal(null)} disabled={salvando}>Fechar</button>
              <button className="btn-almox-primary" onClick={confirmar} disabled={salvando}>
                {salvando ? 'Rejeitando...' : 'Rejeitar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal?.tipo === 'destino' && (
        <div className="almox-modal-overlay" onClick={() => { if (!salvando) setModal(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>Registrar destino da sucata</h2>
              <button className="almox-modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}><strong>{modal.sucateamento.material_codigo}</strong> — {modal.sucateamento.material_nome}</p>
              <div className="almox-field">
                <label className="almox-label">Destino<span className="required">*</span></label>
                <select className="almox-form-select" value={formSucAcao.destino}
                  onChange={(e) => setFormSucAcao((f) => ({ ...f, destino: e.target.value }))}>
                  <option value="">Selecionar destino...</option>
                  <option value="VENDIDA">Vendida</option>
                  <option value="DESCARTADA">Descartada</option>
                </select>
              </div>
              {formSucAcao.destino === 'VENDIDA' && (
                <div className="almox-field">
                  <label className="almox-label">Valor da venda (R$)<span className="required">*</span></label>
                  <input className="almox-input" type="number" min="0" step="0.01" value={formSucAcao.valor_venda}
                    onChange={(e) => setFormSucAcao((f) => ({ ...f, valor_venda: e.target.value }))} />
                </div>
              )}
              <div className="almox-field">
                <label className="almox-label">Comprovante (PDF ou imagem)</label>
                <input className="almox-input" type="file" accept=".pdf,image/*"
                  onChange={(e) => setFormSucAcao((f) => ({ ...f, comprovante: e.target.files?.[0] || null }))} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setModal(null)} disabled={salvando}>Fechar</button>
              <button className="btn-almox-primary" onClick={confirmar} disabled={salvando}>
                {salvando ? 'Salvando...' : 'Confirmar destino'}
              </button>
            </div>
          </div>
        </div>
      )}

      {extratoMaterialId && (
        <ExtratoMaterialModal materialId={extratoMaterialId} onClose={() => setExtratoMaterialId(null)} />
      )}

      {/* Etiqueta de retalho (Task 9) — mesmo EtiquetasPdfModal da Etapa 6c: `etiquetas: null`
          fechado. Aberta pelo botao "Etiqueta" por linha e, automaticamente, apos "Gerar retalho"
          ter sucesso (a tela OFERECE a impressao, nao forca). */}
      <EtiquetasPdfModal etiquetas={etiquetas} onClose={() => setEtiquetas(null)} />
    </div>
  );
};

export default SobrasAlmoxarifado;
