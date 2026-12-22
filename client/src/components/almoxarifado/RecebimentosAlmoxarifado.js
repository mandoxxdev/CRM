import React, { useState, useEffect, useCallback, useRef } from 'react';
import { casaBuscaSemAcento, normalizarBusca } from '../../utils/buscaNoNavegador';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { SkeletonTable } from '../SkeletonLoader';
import AlmoxPageHeader from './AlmoxPageHeader';
import {
  FiPlus, FiRefreshCw, FiPackage, FiCheck, FiTruck, FiSearch, FiX,
  FiArrowRight, FiFileText, FiDollarSign, FiTag,
} from 'react-icons/fi';
import EtiquetasPdfModal from './EtiquetasPdfModal';
import AnexosDocumento from './AnexosDocumento';
// Etapa 36 (RN-18): usado SÓ para esconder a caixa de autorização de excedente antes do
// formulário. O hook FALHA ABERTO de propósito (`useAlmoxPermissoes.js`): se o
// `GET /almoxarifado/minhas-permissoes` não carregar, `pode()` deixa passar. Quem DECIDE é o
// backend — `conferirRecebimento` checa `autorizar_excedente` por `can()` e devolve 403 com a
// literal congelada. Consequência declarada e aceita: quem não tem a ação pode ver a caixa por um
// instante e tomar 403 do servidor; é o desenho, não defeito.
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { montarEtiquetasDoRecebimento } from '../../utils/etiquetasPdf';
import { quantidadeQueEntra } from '../../utils/quantidadeQueEntra';
import { numeroPtBr } from './quantidadeDoMovimento';
import { formatDateBR } from '../../utils/formatDate';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { formatarInstanteDoBanco } from './instanteDoBanco';
import useBuscaFornecedores from './useBuscaFornecedores';
import './Almoxarifado.css';

const STATUS_INFO = {
  RECEBIDO: { label: 'Recebido — Almoxarifado', cls: 'aberto', etapa: 1 },
  EM_CONFERENCIA: { label: 'Em Conferência', cls: 'ajuste', etapa: 1 },
  CONFERIDO_ALMOX: { label: 'Conferido — Almoxarifado', cls: 'concluido', etapa: 1 },
  EM_COMPRAS: { label: 'Em Compras', cls: 'ajuste', etapa: 2 },
  ENCAMINHADO_FATURAMENTO: { label: 'Encaminhado — Faturamento', cls: 'ajuste', etapa: 3 },
  EM_ENTRADA_NF: { label: 'Entrada de NF', cls: 'ajuste', etapa: 3 },
  PROCESSADO: { label: 'Processado', cls: 'concluido', etapa: 4 },
  APROVADO: { label: 'Aprovado', cls: 'concluido', etapa: 4 },
  REPROVADO: { label: 'Reprovado', cls: 'saida', etapa: 0 },
  PARCIALMENTE_APROVADO: { label: 'Parcial', cls: 'ajuste', etapa: 1 },
  BLOQUEADO: { label: 'Bloqueado', cls: 'saida', etapa: 0 },
};

const FLOW_STEPS = [
  { label: 'Almoxarifado', desc: 'Receber e conferir' },
  { label: 'Compras', desc: 'Procedimentos' },
  { label: 'Faturamento', desc: 'Entrada da NF' },
  { label: 'Processado', desc: 'Estoque + Contas a Pagar' },
];

// Revisão final (F2): `tipo_recebimento` SAIU daqui e do carregamento de `abrirDetalhe`. Este
// objeto é espalhado inteiro no `PUT /fiscal` (`salvarFiscal`), e o modal de NF não tem controle
// nenhum para o tipo — o `<select>` de tipo vive no modal de *novo* recebimento, que usa o `form`.
// Ecoando a coluna, um registro de acervo com valor fora do enum da RN-11 levava 400 do Zod em
// TODA gravação fiscal, sem nenhum campo na tela para o operador corrigir. Quem não edita não
// reenvia: o `COALESCE` do `salvarDadosFiscal` preserva a coluna de quem não manda o campo.
const EMPTY_FISCAL = {
  nota_fiscal: '', nota_serie: '', data_emissao_nf: '', data_entrada_nf: '',
  cfop_nota: '', cfop_entrada: '', chave_nfe: '',
  fornecedor_nome: '', fornecedor_cnpj: '', pedido_compra_numero: '',
  base_icms: '', valor_icms: '', valor_produtos: '', frete: '', desconto: '',
  outras_despesas: '', valor_ipi: '', valor_total_nota: '',
};

// "Não digitei" ≠ "chegou zero": `Number('')` é ZERO, e ler o campo vazio como zero faria a tela
// declarar uma chegada de zero unidade. Régua única do modal — o aviso de excedente e o payload
// perguntam a MESMA coisa, e duas expressões disso divergiriam na primeira edição.
const quantidadeInformada = (valor) => {
  if (valor === '' || valor == null) return false;
  return Number.isFinite(Number(valor));
};

/**
 * Etapa 37 (fix 1 da T4) — o TETO que a porta aceita para o MATERIAL da linha.
 *
 * `saldo_pendente_material` é o saldo AGREGADO POR MATERIAL, e é exatamente o número contra o qual
 * `assertSaldoDoPedidoPermitido` compara a SOMA das recebidas declaradas no payload. O client LÊ o
 * campo; não soma as linhas do pedido para chegar nele — isso seria uma segunda definição de
 * "saldo do pedido", escrita no lado que não decide.
 *
 * `saldo_pendente` (o que falta NAQUELA linha) entra só como fallback de resposta antiga: ele
 * continua EXIBIDO na tela como informação, mas deixou de governar o aviso de excedente (fix 1 da
 * T5 — ver `avisoAcimaDoSaldo`).
 */
const tetoDoMaterial = (linha) => {
  const doMaterial = Number(linha.saldo_pendente_material);
  if (Number.isFinite(doMaterial)) return doMaterial;
  const daLinha = Number(linha.saldo_pendente);
  return Number.isFinite(daLinha) ? daLinha : 0;
};

/**
 * A quantidade com que a linha NASCE no formulário: o que falta nela, limitado ao teto do material.
 *
 * O `Math.min` aqui é correto e responde a outra pergunta — é o default de UMA linha, não a régua
 * do excedente (que é a soma, por material). Nascer no saldo da linha daria, num material cujo
 * agregado é menor, um default que a porta recusaria com 400; nascer no teto do material daria, num
 * material com duas linhas pendentes, duas linhas somando o dobro do que cabe.
 */
const quantidadeInicialDaLinhaDoPedido = (linha) => {
  const teto = tetoDoMaterial(linha);
  const daLinha = Number(linha.saldo_pendente);
  return Number.isFinite(daLinha) ? Math.min(daLinha, teto) : teto;
};

/**
 * Etapa 338 (RN-338.05, B142/B1715, D-330) — o aviso de unidade de compra diferente da do estoque, na linha do pedido.
 *
 * Quem decide se difere é o SERVIDOR (`unidade_difere`, pela classe da unidade do estoque — `unidadeDeCompra.js`); aqui só se monta a
 * frase. O aviso não bloqueia e não converte: a quantidade sugerida e o payload continuam na unidade do estoque. (Desde a Etapa 349
 * quem converte é o servidor — a linha com `conversao` já vem com o saldo na unidade do estoque; aqui o aviso só diz a conta.)
 * Literal congelada no plano da Etapa 338: kg (ou sem peso) → "(350 kg)"; pç/m com peso → "(12 pç, 480,5 kg)".
 */
const ROTULO_UNIDADE_DE_COMPRA = { kg: 'kg', pc: 'pç', m: 'm' };
const avisoDeUnidadeDaLinha = (item) => {
  if (!item.unidade_difere) return null;
  const u = ROTULO_UNIDADE_DE_COMPRA[item.unidade_compra];
  if (!u) return null;
  const ue = item.unidade_estoque || item.unidade || '';
  const peso = Number(item.peso_total);
  const comPeso = item.unidade_compra !== 'kg' && item.peso_total != null && Number.isFinite(peso) && peso > 0;
  const quanto = `${numeroPtBr(item.quantidade_comprada)} ${u}${comPeso ? `, ${numeroPtBr(peso)} kg` : ''}`;
  // Etapa 349 (RN-349.06, B144/B1749, D-330 respondida em 14/12/2026): com CONVERSÃO pelo peso (o servidor já mandou o saldo na unidade
  // do estoque, e o campo nasce nele), o aviso diz de onde veio a conta: o peso do pedido e/ou o peso por unidade do cadastro do material.
  const c = item.conversao;
  if (c) {
    const conta = [];
    if (c.peso_do_pedido && comPeso) conta.push(`${numeroPtBr(peso)} kg no pedido`);
    if (c.peso_unitario != null) conta.push(`${numeroPtBr(c.peso_unitario)} kg por ${ue} no cadastro do material`);
    return `Comprado em ${u} (${quanto}) — o estoque conta em ${ue}: a quantidade sugerida foi convertida pelo peso (${conta.join(', ')}). `
      + 'Confira antes de salvar.';
  }
  return `Comprado em ${u} (${quanto}) — o estoque conta em ${ue}: confira a quantidade em ${ue} antes de salvar.`;
};

/**
 * Onda de correção da revisão final (F1) — por que a rota de itens NÃO responde "pedido quitado".
 *
 * `GET /recebimentos-aux/pedidos-compra/:id/itens` devolve `200 []` em dois casos diferentes, e
 * ela não tem como distingui-los na resposta sem trocar o contrato (array) que a T5 consome:
 * - pedido QUITADO: tinha linhas, todas já recebidas;
 * - pedido SEM LINHAS lançadas no Compras: `COUNT(itens) = 0`. A RN-24 o mantém visível em
 *   `?pendentes=1` como ABERTO (`pedida > 0` é o que impede 0 de 0 de virar 'RECEBIDO'), então a
 *   tela O OFERECE — e o `POST` tem, desde a T2, uma literal PRÓPRIA para ele.
 *
 * Quem distingue é `quantidade_pedida` da LINHA DO PEDIDO na lista (campo derivado da T4). A frase
 * do segundo caso é COPIADA do servidor (`receiptService.criarRecebimento`, RN-25) para que a tela
 * e a porta digam a MESMA coisa — antes dela o operador via "já foi recebido por completo" num
 * pedido que nunca recebeu nada, e o submit bloqueado impedia a literal certa de chegar até ele.
 *
 * Retorna `null` quando há linhas — "há o que receber" é a ausência de motivo, não um terceiro
 * texto.
 */
const mensagemPedidoSemSaldo = (linhas, pedido, pedidoId) => {
  if (linhas.length) return null;
  const pedida = pedido ? pedido.quantidade_pedida : null;
  // `!= null` e não truthy: o fato que interessa é ZERO, e `0` é falsy. Sem o campo, cai no
  // quitado — afirmar "o Compras não lançou" sem o número seria inventar.
  if (pedida != null && Number(pedida) === 0) {
    return `Pedido de compra ${pedido.numero || pedidoId} não tem itens lançados no módulo Compras.`;
  }
  return 'Este pedido já foi recebido por completo.';
};

/*
 * Etapa 57 (RN-05) — o modal de "Processar nota" escolhe o destino POR ITEM.
 *
 * `itensQueVaoEntrar` usa a MESMA regra do servidor (`receiptService.processarNota`,
 * `quantidadeDoItem` + `entrada_estoque_em`): quantidade = recebida ?? esperada, e só entra o que
 * tem quantidade > 0 e ainda não entrou. Uma regra diferente aqui ofereceria destino para um item
 * que o servidor ignora (o destino dele é ignorado sem validar — Fase 2, IMPORTANTE) ou esconderia
 * um item que vai entrar (recebida vazia/nula com esperada > 0 entra pela esperada).
 *
 * ⚠️ Etapa 70 (T0): recebida **0** é "chegou zero" e NÃO entra — antes era `||`, que trocava o 0
 * pela esperada (aqui e no servidor), e a nota dava entrada no que não chegou.
 * `quantidadeQueEntra` mora em `utils/quantidadeQueEntra.js` desde a Fase 5 (as etiquetas usam a
 * mesma régua).
 */
const itensQueVaoEntrar = (itens) => (itens || [])
  .filter((it) => quantidadeQueEntra(it) > 0 && !it.entrada_estoque_em);

/*
 * As localizações oferecidas como destino: sem as bloqueadas (o motor recusa) e sem os "pais" de
 * alguma localização ativa (o motor aceita, mas o Mapa esconde o saldo que cai no pai — ver a
 * Fase 2 do plano). Inativa também sai: o servidor recusaria a nota inteira.
 */
const destinosOferecidos = (localizacoes) => {
  const ativas = (localizacoes || []).filter((l) => l.ativo !== 0 && l.ativo !== false);
  const pais = new Set(ativas.filter((l) => l.parent_id != null).map((l) => Number(l.parent_id)));
  return ativas.filter((l) => !Number(l.bloqueada) && !pais.has(Number(l.id)));
};

/*
 * O aviso do item enquanto o seletor está em "Padrão do material", lido de
 * `GET /materiais/:id/sugestao-localizacao` (Etapa 53). `undefined` = a sugestão não carregou
 * (ou falhou, ex.: material inativo → 400): sem aviso — o servidor recusa com a literal dele.
 */
const avisoPadraoDoItem = (sugestao) => {
  if (sugestao === undefined) return null;
  const padrao = sugestao?.padrao ?? null;
  if (!padrao) return 'Sem localização padrão — o saldo entra sem endereço.';
  if (padrao.recusa) {
    return `A localização padrão ${padrao.codigo} não recebe este material (${padrao.recusa}) — escolha um destino.`;
  }
  if (padrao.inativa) return `A localização padrão ${padrao.codigo} está inativa — escolha um destino.`;
  return null;
};

const RecebimentosAlmoxarifado = () => {
  const { pode } = useAlmoxPermissoes();
  const [recebimentos, setRecebimentos] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  // Etapa 161 (RN-161.09, C399): o seletor de fornecedores procura no servidor (antes: os 50 primeiros, carregados uma vez)
  const { fornecedores, busca: buscaFornecedor, setBusca: setBuscaFornecedor } = useBuscaFornecedores();
  const [loading, setLoading] = useState(true);
  // Etapa 161 (RN-161.02, C396): trocar o filtro com a lista em voo — so a resposta do ultimo pedido mexe na tela
  const novoPedidoLista = useUltimoPedido();
  // Etapa 35 (RN-04/RN-05): falha de carga NAO pode virar estado vazio. "Nenhum recebimento
  // registrado" e indistinguivel de "nao ha recebimento", e o toast some em segundos — no teste
  // ele e mockado, no navegador o operador ja saiu da tela. Mesma regua que a Etapa 29 aplicou em
  // `HistoricoInspecoes.js:56`, achado da revisao adversarial de la.
  const [erro, setErro] = useState(null);
  // (RN-06) A lista de materiais alimenta a busca do modal de novo recebimento: falhando em
  // silencio (`catch { /* ignore */ }`), o operador digita um material que existe e conclui que
  // nao esta cadastrado.
  const [erroMateriais, setErroMateriais] = useState(null);
  const [filtroStatus, setFiltroStatus] = useState('');
  const [filtroEtapa, setFiltroEtapa] = useState('');
  const [detalhe, setDetalhe] = useState(null);
  // Etapa 35 (RN-07/RN-08). `selectedId` é a linha que o usuário clicou — setado SINCRONAMENTE,
  // antes do GET. É ele que sustenta o painel enquanto o detalhe carrega: sem ele o painel teria
  // de continuar gatilhado por `detalhe`, e anular `detalhe` na troca faria a coluna de 420px
  // sumir e voltar a cada clique. Molde: `RequisicoesList.js`, o trio `selectedId` /
  // `loadedDetalheIdRef` / `detalheFetchSeqRef` de `abrirDetalhe`.
  const [selectedId, setSelectedId] = useState(null);
  const [loadingDetalhe, setLoadingDetalhe] = useState(false);
  // `idCarregadoRef`: qual id está REALMENTE dentro de `detalhe`. É a guarda que faz
  // `setDetalhe(null)` acontecer só na TROCA de linha, nunca no refetch do mesmo id — anular
  // sempre desmontaria o bloco de anexos e jogaria fora o arquivo já escolhido no input (o fix F2
  // da Etapa 34, travado pelo cenário (g) da suíte).
  const idCarregadoRef = useRef(null);
  // `detalheFetchSeqRef`: dois cliques rápidos deixam duas requisições em voo, e sem contador a
  // ÚLTIMA A RESPONDER vencia — o painel terminava no registro que o usuário já tinha abandonado.
  const detalheFetchSeqRef = useRef(0);
  const [saving, setSaving] = useState(false);
  // Etapa 36 (RN-18): a caixa "Autorizo o recebimento acima do pedido". Estado do PAINEL e não do
  // item: a autorização vale para o documento (o servidor recebe uma flag por requisição), e
  // marcar item por item daria a impressão de granularidade que a rota não tem.
  const [autorizarExcedente, setAutorizarExcedente] = useState(false);
  // Etapa 36 (RN-16): a recusa da conferência tem de ficar NA TELA, não só no toast. As duas
  // recusas desta porta são 400 de excedente sem flag e 403 de flag sem permissão, e as duas
  // trazem literal que explica o que fazer — um toast que some em segundos deixa o operador com
  // "não salvou" e nenhum motivo. Mesma régua da Etapa 35 para a lista que não carregou (RN-04).
  const [erroConferencia, setErroConferencia] = useState(null);
  // Etapa 37 (RN-26): o estado do bloco de itens DO PEDIDO, dentro do modal de novo recebimento.
  // Separado do `autorizarExcedente` do painel de propósito — são dois documentos e duas portas
  // diferentes (`POST /recebimentos` × `PUT /recebimentos/:id/conferir`), e uma caixa só faria a
  // marcação de um viajar para o outro.
  const [autorizarExcedenteCriacao, setAutorizarExcedenteCriacao] = useState(false);
  const [carregandoItensPedido, setCarregandoItensPedido] = useState(false);
  // (F4) `pedidoSeqRef`: `selecionarPedido` é `async` e sai do `onChange` do `<select>`, então duas
  // escolhas rápidas deixam duas requisições em voo e, sem contador, a ÚLTIMA A RESPONDER vencia —
  // escolher 313 e depois 312 deixava a tela do 312 dizendo "já foi recebido por completo", com os
  // itens apagados e o submit bloqueado. Mesmo molde de `detalheFetchSeqRef` (Etapa 35).
  const pedidoSeqRef = useRef(0);
  // Etapa 39 (RN-39.08): o DOCUMENTO do pedido — Fornecedor e Condições — que a Etapa 32 mostrava
  // neste modal e a 42 tirou junto com o preço. Volta SEM preço, SEM totais e SEM `observacoes`
  // (B22/B23: a rota `-aux` alcança PRODUCAO/CONSULTA, e `observacoes` do pedido é negociação com
  // o fornecedor). Estado separado dos itens de propósito: a falha deste GET é cosmética e NÃO pode
  // tocar `erroItensPedido` nem o submit — quem recebe continua recebendo sem o painel.
  const [documentoPedido, setDocumentoPedido] = useState(null);
  const [erroDocumentoPedido, setErroDocumentoPedido] = useState(null);
  const [carregandoDocumentoPedido, setCarregandoDocumentoPedido] = useState(false);
  // Três estados e não um: "carregando", "a rota falhou" e "o pedido não tem saldo" são fatos
  // diferentes, e um só faria a tela dizer "já foi recebido por completo" quando a requisição
  // caiu — mentindo sobre o pedido para esconder um erro de rede.
  const [erroItensPedido, setErroItensPedido] = useState(null);
  // Onda de correção da revisão final (F1): a FRASE, e não um booleano. `200 []` da rota de itens
  // abriga DOIS fatos — o pedido quitado e o pedido cujas linhas o Compras nunca lançou —, e um
  // booleano só sabia dizer o primeiro. O segundo é oferecido ao operador de propósito (RN-24 o
  // mantém ABERTO em `?pendentes=1`), e chamá-lo de "recebido por completo" é mentira: ele nunca
  // recebeu nada. Enquanto a tela dizia isso, a literal certa do servidor era INALCANÇÁVEL, porque
  // o submit ficava bloqueado e o POST nunca saía.
  // `null` = há o que receber; string = não há, e a string É o motivo que vai para o DOM e para o
  // toast do `handleCriar`.
  const [avisoPedidoSemSaldo, setAvisoPedidoSemSaldo] = useState(null);
  // A recusa do POST fica NA TELA, não só no toast: as duas literais desta porta dizem QUEM
  // autoriza o excedente, e é o número digitado que o operador precisa levar a essa pessoa.
  const [erroCriacao, setErroCriacao] = useState(null);
  const [showNovo, setShowNovo] = useState(false);
  const [showFiscal, setShowFiscal] = useState(false);
  // Etapa 57 (RN-05): o modal de "Processar nota". `destinosProc` é { [item_id]: '' | id da
  // localização } ('' = "Padrão do material"); `sugestoesProc` é { [material_id]: resposta da
  // sugestão }, e material ausente do mapa = sugestão não carregou/falhou (sem aviso).
  const [showProcessar, setShowProcessar] = useState(false);
  const [localizacoesProc, setLocalizacoesProc] = useState([]);
  const [erroLocalizacoesProc, setErroLocalizacoesProc] = useState(null);
  const [destinosProc, setDestinosProc] = useState({});
  const [sugestoesProc, setSugestoesProc] = useState({});
  const [erroProcessar, setErroProcessar] = useState(null);
  const processarSeqRef = useRef(0);
  const [buscaMat, setBuscaMat] = useState('');
  const [etiquetas, setEtiquetas] = useState(null);
  const [fiscalForm, setFiscalForm] = useState(EMPTY_FISCAL);
  const [form, setForm] = useState({
    tipo_recebimento: 'NOTA_FISCAL',
    pedido_compra_id: '',
    nota_fiscal: '',
    fornecedor_nome: '',
    fornecedor_cnpj: '',
    observacoes: '',
    // Etapa 176 (RN-176.07): a OS do recebimento SEM pedido ('' = "Sem OS"). Com pedido a OS e a do pedido e nao vai no
    // payload (o servidor herda a viva do pedido, C1 da Fase 2) — ver `osDoPedidoEscolhido`.
    os_id: '',
    itens: [],
  });
  // Etapa 176 (RN-176.07): as OS abertas do select "OS (opcional)". Carregadas ao ABRIR o modal (a lista envelhece: OS fecham), e a
  // falha nao bloqueia — o recebimento segue sem OS, com um aviso discreto.
  const [osAbertas, setOsAbertas] = useState([]);
  const [erroOsAbertas, setErroOsAbertas] = useState(false);
  const osSeqRef = useRef(0);

  useEffect(() => {
    if (!showNovo) return;
    const seq = ++osSeqRef.current;
    setErroOsAbertas(false);
    api.get('/almoxarifado/aux/ordens-servico', { params: { abertas: 1 } })
      .then((r) => { if (seq === osSeqRef.current) setOsAbertas(Array.isArray(r.data) ? r.data : []); })
      .catch(() => {
        if (seq !== osSeqRef.current) return;
        setOsAbertas([]);
        setErroOsAbertas(true);
      });
  }, [showNovo]);

  const loadRecebimentos = useCallback(async () => {
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    setErro(null);
    try {
      const params = {};
      if (filtroStatus) params.status = filtroStatus;
      if (filtroEtapa) params.etapa = filtroEtapa;
      const res = await api.get('/almoxarifado/recebimentos', { params });
      if (!ehUltimo()) return;
      setRecebimentos(res.data || []);
    } catch (err) {
      if (!ehUltimo()) return;
      const msg = err.response?.data?.error || 'Erro ao carregar recebimentos';
      toast.error(msg);
      // Zerar a lista e marcar o erro andam juntos: sem o `setRecebimentos([])`, um refresh que
      // falha deixaria as linhas velhas em memoria passando por frescas (RN-05).
      setRecebimentos([]);
      setErro(msg);
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  }, [filtroStatus, filtroEtapa, novoPedidoLista]);

  // Etapa 161 (RN-161.12, C400): trocar o filtro recarrega SO a lista. Era um efeito so — cada troca pedia de novo os materiais, os
  // pedidos pendentes e os fornecedores (4 GETs). Materiais e pedidos carregam na abertura (os fornecedores, pela busca); a lista de
  // pedidos pendentes nao se atualiza mais ao trocar o filtro (recarregar a pagina atualiza — declarado na RN).
  useEffect(() => {
    loadRecebimentos();
  }, [loadRecebimentos]);

  useEffect(() => {
    loadMateriais();
    loadAuxiliares();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMateriais = async () => {
    setErroMateriais(null);
    try {
      const res = await api.get('/almoxarifado/materiais');
      setMateriais(res.data || []);
    } catch (err) {
      setErroMateriais(err.response?.data?.error || 'Erro ao carregar materiais');
    }
  };

  const loadAuxiliares = async () => {
    try {
      // Etapa 37 (RN-24): `pendentes=1` é o filtro que a T4 criou, e ele roda no SQL ANTES do
      // `LIMIT 50` — sem ele, um banco com 50 pedidos quitados mais novos deixaria o `<select>`
      // sem o pedido que o operador precisa receber. A lista continua podendo envelhecer (ela é
      // carregada na montagem da tela), e é por isso que escolher um pedido sem saldo tem de
      // avisar em vez de oferecer um bloco de itens vazio.
      // Etapa 161 (RN-161.09): os fornecedores sairam daqui — vem do `useBuscaFornecedores` (busca no servidor).
      const pRes = await api.get('/almoxarifado/recebimentos-aux/pedidos-compra', { params: { pendentes: 1 } });
      setPedidos(pRes.data || []);
    } catch {
      // Tolerado de propósito (Etapa 35, decisão 5): pedidos de compra e fornecedores alimentam
      // dois `<select>` OPCIONAIS, e os dois têm entrada manual ao lado — o recebimento pode ser
      // registrado inteiro sem eles. Um terceiro estado de erro aqui pagaria o custo de uma
      // superfície nova para uma falha que não bloqueia ninguém. O que era errado era o
      // `/* ignore */` sem explicação, que fazia parecer esquecimento.
    }
  };

  const abrirDetalhe = async (id) => {
    const seq = ++detalheFetchSeqRef.current;
    setSelectedId(id);
    setLoadingDetalhe(true);
    // Etapa 36: abrir (ou recarregar) o painel zera a autorização de excedente e a recusa da
    // conferência anterior — senão a caixa marcada no recebimento A viajaria para o B, e a
    // mensagem de erro de A ficaria acusando o B de algo que não aconteceu nele.
    setAutorizarExcedente(false);
    setErroConferencia(null);
    // Só na TROCA de id (ver `idCarregadoRef`): no refetch do mesmo id o `detalhe` fica de pé e o
    // bloco de anexos não remonta.
    if (idCarregadoRef.current !== id) setDetalhe(null);
    try {
      const res = await api.get(`/almoxarifado/recebimentos/${id}`);
      if (seq !== detalheFetchSeqRef.current) return;   // chegou atrasada: outro clique venceu
      setDetalhe(res.data);
      idCarregadoRef.current = id;
      setFiscalForm({
        ...EMPTY_FISCAL,
        nota_fiscal: res.data.nota_fiscal || '',
        nota_serie: res.data.nota_serie || '',
        data_emissao_nf: res.data.data_emissao_nf?.slice(0, 10) || '',
        data_entrada_nf: res.data.data_entrada_nf?.slice(0, 10) || '',
        cfop_nota: res.data.cfop_nota || '',
        cfop_entrada: res.data.cfop_entrada || '',
        chave_nfe: res.data.chave_nfe || '',
        fornecedor_nome: res.data.fornecedor_nome || '',
        fornecedor_cnpj: res.data.fornecedor_cnpj || '',
        pedido_compra_numero: res.data.pedido_compra_numero || '',
        // `tipo_recebimento` NÃO entra aqui — ver o comentário de `EMPTY_FISCAL` (revisão final F2).
        base_icms: res.data.base_icms ?? '',
        valor_icms: res.data.valor_icms ?? '',
        valor_produtos: res.data.valor_produtos ?? '',
        frete: res.data.frete ?? '',
        desconto: res.data.desconto ?? '',
        outras_despesas: res.data.outras_despesas ?? '',
        valor_ipi: res.data.valor_ipi ?? '',
        valor_total_nota: res.data.valor_total_nota ?? '',
      });
    } catch {
      if (seq !== detalheFetchSeqRef.current) return;
      toast.error('Erro ao carregar recebimento');
      setSelectedId(null);
      setDetalhe(null);
      idCarregadoRef.current = null;
    } finally {
      // Só a requisição VENCEDORA desliga o spinner: o `finally` de uma resposta atrasada
      // apagaria o "carregando" do clique que ainda está em voo.
      if (seq === detalheFetchSeqRef.current) setLoadingDetalhe(false);
    }
  };

  // Fechar é fechar: além de zerar o painel, BUMPA a sequência para descartar a resposta em voo —
  // senão o GET do clique anterior reabriria o painel sozinho depois do ✕.
  const fecharDetalhe = () => {
    ++detalheFetchSeqRef.current;
    setSelectedId(null);
    setDetalhe(null);
    idCarregadoRef.current = null;
    setAutorizarExcedente(false);
    setErroConferencia(null);
    // Etapa 36 (RN-19): fechar tem de desligar o "carregando" TAMBEM. O `finally` de `abrirDetalhe`
    // so desliga a flag quando a sequencia ainda e a dele, entao fechar com um GET em voo a deixava
    // pendurada em `true` para sempre.
    //
    // SEM CENARIO DE TESTE, e isso e declaracao, nao esquecimento (caso 2 da skill fechar-etapa):
    // todo consumidor de `loadingDetalhe` nesta tela so renderiza com o painel aberto, e abrir o
    // painel passa por `abrirDetalhe`, que liga a flag na entrada — logo nao existe sequencia de
    // gestos em que a flag pendurada apareca no DOM. Qualquer assercao escrita hoje passaria antes
    // e depois desta linha (o controle positivo e um NO-OP declarado). A linha fica porque a forma
    // segura e barata e porque o proximo consumidor de `loadingDetalhe` — um botao de atualizar o
    // detalhe, por exemplo — herdaria o defeito em silencio.
    setLoadingDetalhe(false);
  };

  const workflow = async (acao, msg) => {
    if (!detalhe) return;
    setSaving(true);
    try {
      await api.post(`/almoxarifado/recebimentos/${detalhe.id}/workflow`, { acao });
      toast.success(msg || 'Etapa concluída');
      abrirDetalhe(detalhe.id);
      loadRecebimentos();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro na transição');
    } finally {
      setSaving(false);
    }
  };

  const salvarFiscal = async (e) => {
    e.preventDefault();
    if (!detalhe) return;
    setSaving(true);
    try {
      const itens = (detalhe.itens || []).map((item) => ({
        id: item.id,
        quantidade_recebida: item.quantidade_recebida,
        valor_unitario: item.valor_unitario,
        valor_total: item.valor_total,
        valor_icms: item.valor_icms,
        valor_ipi: item.valor_ipi,
        reducao_icms_percent: item.reducao_icms_percent,
        conferencia_quantidade: item.conferencia_quantidade,
        conferencia_descricao: item.conferencia_descricao,
        lote: item.lote,
        data_validade_lote: item.data_validade_lote,
        data_fabricacao_lote: item.data_fabricacao_lote,
        corrida_lote: item.corrida_lote,
        series: item.series,
      }));
      await api.put(`/almoxarifado/recebimentos/${detalhe.id}/fiscal`, {
        ...fiscalForm,
        base_icms: parseFloat(fiscalForm.base_icms) || 0,
        valor_icms: parseFloat(fiscalForm.valor_icms) || 0,
        valor_produtos: parseFloat(fiscalForm.valor_produtos) || 0,
        frete: parseFloat(fiscalForm.frete) || 0,
        desconto: parseFloat(fiscalForm.desconto) || 0,
        outras_despesas: parseFloat(fiscalForm.outras_despesas) || 0,
        valor_ipi: parseFloat(fiscalForm.valor_ipi) || 0,
        valor_total_nota: parseFloat(fiscalForm.valor_total_nota) || 0,
        itens,
      });
      toast.success('Dados fiscais salvos');
      setShowFiscal(false);
      abrirDetalhe(detalhe.id);
      loadRecebimentos();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar dados fiscais');
    } finally {
      setSaving(false);
    }
  };

  // Etapa 36 (RN-16) — o PRIMEIRO chamador de `PUT /almoxarifado/recebimentos/:id/conferir`.
  //
  // A rota existia completa (gate `receber_material`, gravação por item, disparo do alerta
  // `DIVERGENCIA_RECEBIMENTO` no fim) e NUNCA teve chamador no client — achado Crítico registrado
  // em `alertaEventoGanchos.api.test.js`. Sem ela, `quantidade_recebida` nunca diferia de
  // `quantidade_esperada` por gesto de tela (o modal de criar nasce com as duas iguais), então o
  // alerta de divergência tinha consumidor, dedupe, e-mail e central, e ZERO produtor alcançável.
  //
  // Por que `/conferir` e NÃO `/fiscal` (decisão 8 do desenho da etapa): (1) o `/fiscal` só
  // renderiza no Faturamento, três transições DEPOIS do gesto real — a divergência só seria
  // registrável quando o material já tivesse passado pelo almoxarifado e por Compras; (2) o
  // `/conferir` é a rota que existe para isto, e usar a outra a deixaria morta; (3) o `/conferir`
  // grava `conferencia_quantidade`, que o `/fiscal` não grava.
  //
  // SEM `status` no payload, de propósito: salvar a contagem não avança o workflow. Conferir e
  // "Finalizar Conferência" continuam sendo dois gestos — avançar o status por dentro do salvar
  // seria mudança de comportamento invisível para quem só quis corrigir um número.
  const salvarConferencia = async () => {
    if (!detalhe) return;
    setSaving(true);
    setErroConferencia(null);
    try {
      const itens = (detalhe.itens || []).map((item) => {
        const recebida = Number(item.quantidade_recebida);
        // ⚠️ `Number('')` é 0. O input nasce `value={item.quantidade_recebida ?? ''}`, então sem
        // esta guarda limpar o campo e salvar mandaria `quantidade_recebida: 0` — que o servidor
        // GRAVA (0 é menor que a esperada, não é excedente, responde 200) e que dispara o alerta
        // de divergência com "0 recebidos". O campo é OMITIDO quando está vazio: é o caso que o
        // `COALESCE` do `/conferir` existe para preservar, e o par (omitir aqui + `COALESCE` lá) é
        // o que faz "não digitei" ser diferente de "chegou zero".
        const preenchida = item.quantidade_recebida !== '' && item.quantidade_recebida != null
          && Number.isFinite(recebida);
        // ⚠️ Fix-round 1: `conferencia_quantidade` sai pela MESMA porta, e não por fora dela.
        // Mandar o booleano SEMPRE (era o que esta função fazia) deixava o `COALESCE` que a T3 pôs
        // nessa coluna MORTO para este chamador — o serviço só preserva o valor gravado quando a
        // chave vem ausente/nula, porque ele converte para 0/1 apenas quando o campo `!= null`.
        // Dano medido pelo cenário (q): item conferido e marcado `true`; o operador reabre o
        // painel, limpa (ou nunca digita) o campo daquele item e salva para gravar a contagem de
        // OUTRO item — a quantidade era preservada pelo COALESCE, mas o `false` que ia junto
        // DESMARCAVA a conferência anterior, em silêncio. Campo vazio é "não contei este item":
        // não manda quantidade, e também não manda veredicto sobre ela.
        return {
          id: item.id,
          ...(preenchida ? {
            quantidade_recebida: recebida,
            conferencia_quantidade: recebida === Number(item.quantidade_esperada),
          } : {}),
        };
      });
      await api.put(`/almoxarifado/recebimentos/${detalhe.id}/conferir`, {
        itens,
        // A flag só vai quando a caixa está marcada: mandar `false` sempre faria o serviço
        // exercitar o caminho da autorização (e do 403) em toda conferência normal.
        ...(autorizarExcedente ? { autorizar_excedente: true } : {}),
      });
      toast.success('Conferência salva');
      // Mesmo molde de `salvarFiscal`: refetch do MESMO id + recarga da lista. O refetch do mesmo
      // id não anula `detalhe` (guarda `idCarregadoRef`), então o bloco de anexos continua
      // montado com o arquivo já escolhido no input.
      abrirDetalhe(detalhe.id);
      loadRecebimentos();
    } catch (err) {
      const msg = err.response?.data?.error || 'Erro ao salvar a conferência';
      toast.error(msg);
      setErroConferencia(msg);
    } finally {
      setSaving(false);
    }
  };

  // Etapa 57 (RN-05): "Processar nota" abre o modal em vez do `window.confirm`. As consultas
  // (localizações e uma sugestão por material) são de melhor esforço: falha não bloqueia o
  // processamento — o item fica em "Padrão do material", que é o comportamento de antes.
  const abrirProcessar = () => {
    const seq = ++processarSeqRef.current;
    setDestinosProc({});
    setSugestoesProc({});
    setErroProcessar(null);
    setErroLocalizacoesProc(null);
    setLocalizacoesProc([]);
    setShowProcessar(true);
    api.get('/almoxarifado/localizacoes')
      .then((r) => { if (seq === processarSeqRef.current) setLocalizacoesProc(Array.isArray(r.data) ? r.data : []); })
      .catch(() => {
        if (seq === processarSeqRef.current) {
          setErroLocalizacoesProc('Não foi possível carregar as localizações — os itens entram na padrão do material.');
        }
      });
    const materiaisIds = [...new Set(itensQueVaoEntrar(detalhe?.itens).map((it) => it.material_id))];
    materiaisIds.forEach((mid) => {
      api.get(`/almoxarifado/materiais/${mid}/sugestao-localizacao`)
        .then((r) => {
          if (seq === processarSeqRef.current) setSugestoesProc((s) => ({ ...s, [mid]: r.data || null }));
        })
        .catch(() => { /* sem aviso: o servidor recusa com a literal dele (ex.: material inativo) */ });
    });
  };

  const fecharProcessar = () => {
    processarSeqRef.current += 1;
    setShowProcessar(false);
    setErroProcessar(null);
  };

  // Etapa 130 (Fase 2 I4, Fase 5 r1 M1): depois de um Processar que falhou, traz do servidor so os itens que ganharam a entrada.
  const atualizarItensQueEntraram = async (id) => {
    try {
      const res = await api.get(`/almoxarifado/recebimentos/${id}`);
      const doServidor = new Map((res.data.itens || []).map((it) => [it.id, it]));
      setDetalhe((d) => {
        if (!d || d.id !== id) return d;
        return {
          ...d,
          itens: (d.itens || []).map((it) => {
            const novo = doServidor.get(it.id);
            return novo && novo.entrada_estoque_em && !it.entrada_estoque_em ? novo : it;
          }),
        };
      });
    } catch {
      // sem a releitura o painel fica como estava; a recusa do servidor continua valendo no salvar
    }
  };

  const processarNota = async () => {
    const destinos = itensQueVaoEntrar(detalhe?.itens)
      .filter((it) => destinosProc[it.id])
      .map((it) => ({ item_id: it.id, localizacao_id: Number(destinosProc[it.id]) }));
    setSaving(true);
    setErroProcessar(null);
    try {
      const res = await api.post(`/almoxarifado/recebimentos/${detalhe.id}/processar`, { destinos });
      const parcelas = (res.data.contas_pagar || []).length;
      let mensagem = 'Nota processada — estoque atualizado!';
      if (res.data.contas_pagar_id) mensagem = 'Nota processada — estoque atualizado e conta a pagar gerada!';
      if (parcelas > 1) mensagem = `Nota processada — estoque atualizado e ${parcelas} contas a pagar geradas!`;
      toast.success(mensagem);
      // Financeiro 2: a condicao de pagamento do pedido nao deu o vencimento; nao some sozinho porque pede uma conferencia
      if (res.data.aviso_vencimento) toast.warn(res.data.aviso_vencimento, { autoClose: false });
      // Etapa 194 (RN-194.08): a validade da nota que divergiu do lote, a que preencheu o lote ou a que nao valeu. O texto vem do
      // servidor; o toast nao some sozinho porque pede uma conferencia (molde da 191).
      (res.data?.avisos_validade || []).forEach((a) => toast.warn(a, { autoClose: false }));
      // Etapa 355 (RN-355.03, C430): o material de cliente que entrou livre porque o dono nao bate com o cliente da OS do pedido.
      (res.data?.avisos_reserva_os || []).forEach((a) => toast.warn(a, { autoClose: false }));
      fecharProcessar();
      abrirDetalhe(detalhe.id);
      loadRecebimentos();
    } catch (err) {
      // A recusa fica NO MODAL (RN-05): a lista "{MAT}: motivo" do servidor diz qual item trocar,
      // e um toast que some em segundos deixaria o operador sem saber qual.
      setErroProcessar(err.response?.data?.error || 'Erro ao processar nota');
      // Etapa 130 (Fase 2 I4): o processamento que falha no MEIO ja deu entrada dos itens anteriores (a nota parcial). Sem isto,
      // o painel continuava mostrando esses itens com o lote, as series e o valor abertos — e salvar os dados fiscais com eles
      // editados recusa (o servidor so aceita o eco do item que entrou). Fase 5 (r1 M1): recarregar o painel inteiro apagava o que
      // o operador tinha digitado e nao salvou nos OUTROS itens; so os itens que acabaram de entrar trocam pela versao do servidor
      // (o processamento usou o que estava salvo — e o que entrou).
      atualizarItensQueEntraram(detalhe.id);
    } finally {
      setSaving(false);
    }
  };

  const adicionarItem = (material) => {
    if (form.itens.find((i) => i.material_id === material.id)) {
      toast.info('Material já incluído');
      return;
    }
    setForm((f) => ({
      ...f,
      itens: [...f.itens, {
        material_id: material.id,
        material_nome: material.nome,
        material_codigo: material.codigo,
        unidade: material.unidade,
        quantidade: 1,
      }],
    }));
    setBuscaMat('');
  };

  const removerItem = (material_id) => {
    setForm((f) => ({ ...f, itens: f.itens.filter((i) => i.material_id !== material_id) }));
  };

  // Etapa 37 (RN-26): trocar a forma de recebimento limpa TUDO o que era do pedido. Sem isto o
  // aviso de excedente, a recusa da porta e a caixa marcada sobreviveriam à troca para NOTA_FISCAL
  // e acusariam o documento novo de algo que não aconteceu nele.
  const limparEstadoDoPedido = () => {
    setErroItensPedido(null);
    setAvisoPedidoSemSaldo(null);
    setErroCriacao(null);
    setAutorizarExcedenteCriacao(false);
    // Etapa 39 (RN-39.08): o painel do documento é do pedido — sai junto com ele.
    setDocumentoPedido(null);
    setErroDocumentoPedido(null);
    setCarregandoDocumentoPedido(false);
  };

  /**
   * Etapa 39 (RN-39.08) — o documento do pedido (Fornecedor + Condições) para o painel do modal.
   *
   * Corre em PARALELO com a rota de itens e sob o MESMO `seq` de `selecionarPedido`: a corrida da
   * Etapa 37 (F4) existe aqui igual — escolher 312 e logo 313 deixa dois documentos em voo, e sem
   * a guarda o painel do 313 ganharia o fornecedor do 312. Não é `await`ada por quem chama: a
   * falha dela fica neste `catch`, e o recebimento (itens, quantidade, submit) segue inteiro.
   */
  const carregarDocumentoDoPedido = async (pedidoId, seq) => {
    setCarregandoDocumentoPedido(true);
    try {
      const res = await api.get(`/almoxarifado/recebimentos-aux/pedidos-compra/${pedidoId}`);
      if (seq !== pedidoSeqRef.current) return;   // chegou atrasada: outra escolha venceu
      setDocumentoPedido(res.data || null);
    } catch (err) {
      if (seq !== pedidoSeqRef.current) return;   // a falha do abandonado não acusa o escolhido
      // A literal fixa fica no JSX; aqui só o MOTIVO que o servidor deu (404 → "Pedido não
      // encontrado"), ou a string vazia quando a falha é de rede.
      setErroDocumentoPedido(err.response?.data?.error || '');
    } finally {
      if (seq === pedidoSeqRef.current) setCarregandoDocumentoPedido(false);
    }
  };

  /**
   * Etapa 37 (RN-26) — escolher o pedido CARREGA as linhas com saldo, editáveis.
   *
   * Antes, esta função limpava `itens: []` e era o servidor que preenchia os itens com o saldo
   * inteiro do pedido: o gesto "chegaram 6 dos 10" não existia na tela, e o mais próximo era
   * registrar cheio e corrigir no `/conferir` — que gravava a esperada errada para sempre.
   *
   * O client NÃO refiltra as linhas: quem filtra é a ROTA (só devolve `saldo_pendente > 0`), e uma
   * segunda peneira aqui criaria duas definições de "linha recebível".
   */
  const selecionarPedido = async (pedidoId) => {
    const pedido = pedidos.find((p) => String(p.id) === String(pedidoId));
    setForm((f) => ({
      ...f,
      pedido_compra_id: pedidoId,
      tipo_recebimento: 'PEDIDO_COMPRA',
      fornecedor_nome: pedido?.fornecedor_nome || f.fornecedor_nome,
      fornecedor_cnpj: pedido?.fornecedor_cnpj || f.fornecedor_cnpj,
      itens: [],
    }));
    limparEstadoDoPedido();
    // Onda de correção da revisão final (F4): a sequência BUMPA sempre, inclusive na volta para
    // "Selecione o pedido..." — senão a resposta em voo do pedido abandonado repovoaria o bloco.
    const seq = ++pedidoSeqRef.current;
    if (!pedidoId) return;
    // Etapa 39 (RN-39.08): o documento sai sob o MESMO `seq`, sem `await` — ver a função.
    carregarDocumentoDoPedido(pedidoId, seq);
    setCarregandoItensPedido(true);
    try {
      const res = await api.get(`/almoxarifado/recebimentos-aux/pedidos-compra/${pedidoId}/itens`);
      if (seq !== pedidoSeqRef.current) return;   // chegou atrasada: outra escolha venceu
      const linhas = res.data || [];
      // Lista vazia é a informação de que não há o que receber — não é erro (a rota devolve 200).
      // Qual dos dois motivos, quem diz é a LINHA DO PEDIDO que veio da lista, não a rota de itens:
      // `quantidade_pedida` (campo derivado da T4) é 0 no pedido sem linhas lançadas. O contrato da
      // rota de itens continua sendo um ARRAY — trocá-lo por `{ itens, total_linhas }` quebraria a
      // T5 e os testes dela por um fato que a tela já tem em mãos.
      // O default é o QUITADO: se `quantidade_pedida` não vier (lista antiga, pedido fora do
      // `<select>`), afirmar "não tem itens lançados" seria inventar um fato sobre o Compras.
      setAvisoPedidoSemSaldo(mensagemPedidoSemSaldo(linhas, pedido, pedidoId));
      setForm((f) => ({
        ...f,
        itens: linhas.map((l) => ({
          pedido_item_id: l.id,
          material_id: l.material_id,
          material_nome: l.material_nome || l.descricao || l.codigo,
          material_codigo: l.material_codigo || l.codigo,
          unidade: l.unidade,
          saldo_pendente: l.saldo_pendente,
          saldo_pendente_material: l.saldo_pendente_material,
          // Etapa 338 (RN-338.05): só para o aviso de unidade — nenhum destes vai no `POST` (o payload é montado campo a campo).
          quantidade_comprada: l.quantidade,
          unidade_compra: l.unidade_compra ?? null,
          peso_total: l.peso_total ?? null,
          unidade_estoque: l.unidade_estoque ?? null,
          unidade_difere: l.unidade_difere === true,
          // Etapa 349 (RN-349.06): de onde veio a conta da sugestão (só para o aviso; não vai no `POST`).
          conversao: l.conversao ?? null,
          // Nasce no que falta na linha, limitado ao teto do material (ver
          // `quantidadeInicialDaLinhaDoPedido`). No caso comum os dois saldos são iguais e isto é
          // o saldo da linha.
          quantidade: quantidadeInicialDaLinhaDoPedido(l),
        })),
      }));
    } catch (err) {
      // (F4) A falha do pedido ABANDONADO também não aparece: ela acusaria o pedido que está na
      // tela de um erro que não foi dele, e o botão "Tentar de novo" recarregaria o outro.
      if (seq !== pedidoSeqRef.current) return;
      setErroItensPedido(err.response?.data?.error || 'Erro ao carregar os itens do pedido');
    } finally {
      // (F4) Só a escolha VENCEDORA desliga o spinner — o `finally` de uma resposta atrasada
      // apagaria o "carregando" da escolha que ainda está em voo (mesma regra de `abrirDetalhe`).
      if (seq === pedidoSeqRef.current) setCarregandoItensPedido(false);
    }
  };

  const selecionarFornecedor = (fornId) => {
    const f = fornecedores.find((x) => String(x.id) === String(fornId));
    if (f) {
      setForm((prev) => ({
        ...prev,
        fornecedor_nome: f.razao_social || f.nome_fantasia,
        // Etapa 192 Fase 5 (X5): fornecedor pessoa fisica (so CPF) leva o CPF no documento do recebimento.
        fornecedor_cnpj: f.cnpj || f.cpf || '',
      }));
      setFiscalForm((prev) => ({
        ...prev,
        fornecedor_nome: f.razao_social || f.nome_fantasia,
        fornecedor_cnpj: f.cnpj || f.cpf || '',
      }));
    }
  };

  const handleCriar = async (e) => {
    e.preventDefault();
    if (form.tipo_recebimento === 'NOTA_FISCAL' && form.itens.length === 0) {
      toast.error('Adicione ao menos um material');
      return;
    }
    if (form.tipo_recebimento === 'PEDIDO_COMPRA' && !form.pedido_compra_id) {
      toast.error('Selecione o pedido de compra');
      return;
    }
    // Etapa 37: pedido sem saldo não vai. O `<select>` é alimentado por uma lista carregada na
    // montagem da tela, então ela pode ter envelhecido — e mandar o POST aqui tomaria o 400
    // "já foi recebido por completo" do servidor para dizer o que a tela já sabe.
    // (F1) O toast repete a MESMA frase que está no bloco de itens — as duas razões de "não há o
    // que receber" são diferentes, e um toast fixo contaria a errada em uma delas.
    if (form.tipo_recebimento === 'PEDIDO_COMPRA' && avisoPedidoSemSaldo) {
      toast.error(avisoPedidoSemSaldo);
      return;
    }
    // Etapa 37 (RN-26): as linhas com quantidade INFORMADA. Campo limpo é "esta linha não chegou",
    // e não "chegou zero" — `Number('')` é 0, e zero passaria pelo servidor como quantidade válida
    // se a chave fosse enviada (é o mesmo defeito que o fix-round 1 da T5 da Etapa 36 pagou do
    // outro lado, no `/conferir`).
    const itensInformados = form.itens.filter((i) => quantidadeInformada(i.quantidade));
    if (form.tipo_recebimento === 'PEDIDO_COMPRA' && itensInformados.length === 0) {
      toast.error('Informe a quantidade recebida de ao menos um item do pedido');
      return;
    }
    setSaving(true);
    setErroCriacao(null);
    try {
      const payload = {
        tipo_recebimento: form.tipo_recebimento,
        pedido_compra_id: form.pedido_compra_id || null,
        nota_fiscal: form.nota_fiscal || null,
        fornecedor_nome: form.fornecedor_nome || null,
        fornecedor_cnpj: form.fornecedor_cnpj || null,
        observacoes: form.observacoes || null,
        // Etapa 176 (RN-176.02/C1): com pedido a OS NAO vai — o servidor usa a OS viva do pedido, e mandar a da lista (que pode
        // ter envelhecido) so arriscaria o 400 "A OS do recebimento tem de ser a do pedido". Sem pedido: numero ou null.
        ...(form.tipo_recebimento === 'PEDIDO_COMPRA' ? {} : { os_id: form.os_id ? Number(form.os_id) : null }),
        autorizar_excedente: autorizarExcedenteCriacao === true,
        // Dois mapas e não um, porque os dois caminhos declaram coisas diferentes:
        // - PEDIDO_COMPRA leva `pedido_item_id` (a LINHA do pedido, que o servidor confere antes
        //   de aceitar) e NÃO leva `quantidade_esperada`: a esperada nasce do SALDO, no servidor.
        //   Mandá-la daqui desligaria em silêncio a barreira da Etapa 36, que compara a contagem
        //   do `/conferir` com a esperada GRAVADA — mandar 99 aceitaria qualquer contagem depois.
        // - NOTA_FISCAL continua igual: sem pedido não há saldo, e a única referência é o que o
        //   próprio operador declarou.
        itens: form.tipo_recebimento === 'PEDIDO_COMPRA'
          ? itensInformados.map((i) => ({
            material_id: i.material_id,
            pedido_item_id: i.pedido_item_id,
            quantidade: parseFloat(i.quantidade),
            quantidade_recebida: parseFloat(i.quantidade),
          }))
          : form.itens.map((i) => ({
            material_id: i.material_id,
            quantidade: parseFloat(i.quantidade),
            quantidade_esperada: parseFloat(i.quantidade),
            quantidade_recebida: parseFloat(i.quantidade),
          })),
      };
      const res = await api.post('/almoxarifado/recebimentos', payload);
      toast.success(`Recebimento ${res.data.numero} registrado!`);
      setShowNovo(false);
      limparEstadoDoPedido();
      setForm({
        tipo_recebimento: 'NOTA_FISCAL', pedido_compra_id: '', nota_fiscal: '',
        fornecedor_nome: '', fornecedor_cnpj: '', observacoes: '', os_id: '', itens: [],
      });
      loadRecebimentos();
      abrirDetalhe(res.data.id);
    } catch (err) {
      const msg = err.response?.data?.error || 'Erro ao registrar recebimento';
      toast.error(msg);
      // A recusa fica NA TELA e o formulário NÃO é limpo: as duas literais desta porta dizem quem
      // autoriza o excedente, e quem tomou 403 precisa levar o número que digitou a essa pessoa.
      // Limpar aqui faria o operador recomeçar a contagem inteira sem saber por quê.
      setErroCriacao(msg);
    } finally {
      setSaving(false);
    }
  };

  const atualizarItemDetalhe = (itemId, campo, valor) => {
    setDetalhe((d) => ({
      ...d,
      itens: d.itens.map((i) => (i.id === itemId ? { ...i, [campo]: valor } : i)),
    }));
  };

  // Etapa 36 (RN-17): o aviso de divergência, com as DUAS quantidades e a diferença. A literal é
  // a MESMA que vai para o manual — não aproximar nem reescrever.
  // `null` quando o campo está vazio (não é divergência, é "ainda não contei") e quando as
  // quantidades batem. `Number(diff.toFixed(2))` para que 13 não apareça como
  // 13.000000000000001, que é o que a subtração de decimais produz.
  const avisoDivergencia = (item) => {
    const recebida = Number(item.quantidade_recebida);
    if (item.quantidade_recebida === '' || item.quantidade_recebida == null
      || !Number.isFinite(recebida)) return null;
    const esperada = Number(item.quantidade_esperada);
    if (!Number.isFinite(esperada) || recebida === esperada) return null;
    // Revisão final (R7): duas casas era o arredondamento errado no caso pequeno. Com `200.001`
    // contra `200`, o aviso dizia "Divergência: 0 a mais que o esperado (200)" — a tela afirmando
    // que a diferença é ZERO enquanto o servidor, que compara os números crus, barra o save com
    // 400 de excedente. Abaixo de meio centésimo o aviso mostra até QUATRO casas; acima, segue em
    // duas (que é o que impede `13.000000000000001` de aparecer).
    const bruto = Math.abs(recebida - esperada);
    const diff = Number(bruto.toFixed(bruto < 0.005 ? 4 : 2));
    const sentido = recebida > esperada ? 'a mais' : 'a menos';
    return (
      <div style={{ color: 'var(--gmp-error)', fontSize: '0.72rem', marginTop: 4 }}>
        Divergência: {numeroPtBr(diff)} {sentido} que o esperado ({numeroPtBr(esperada)})
      </div>
    );
  };

  /**
   * (fix 1 da T5) A SOMA do que o operador digitou para um material, em TODAS as linhas dele.
   *
   * É o que o servidor compara: `assertSaldoDoPedidoPermitido` agrupa os itens do payload por
   * `material_id`, soma a recebida declarada de cada um e mede o total contra o saldo agregado.
   * Linha com campo vazio não entra (ela não vai no payload), pela mesma régua do `handleCriar`.
   */
  const somaDigitadaDoMaterial = (materialId) => form.itens.reduce((soma, i) => (
    String(i.material_id) === String(materialId) && quantidadeInformada(i.quantidade)
      ? soma + Number(i.quantidade)
      : soma
  ), 0);

  /**
   * Etapa 37 (RN-26) — o aviso de quantidade acima do SALDO DO PEDIDO DE COMPRA.
   *
   * Palavras DIFERENTES do `avisoDivergencia` acima (`Acima do saldo:` em vez de `Divergência:`)
   * de propósito: são duas medidas distintas — saldo do pedido de compra × quantidade esperada
   * gravada no item —, e reusar a frase faria o operador ler a mesma coisa para dois fatos
   * diferentes. A literal é a que vai no manual: não aproximar, não reescrever.
   *
   * ⚠️ (fix 1 da T5) A comparação é `soma digitada do MATERIAL > saldo_pendente_material`, e a
   * condição é do MATERIAL — o aviso sai em todas as linhas dele. Comparando LINHA A LINHA contra
   * `Math.min(saldo do material, saldo da linha)`, como estava, a tela divergia da porta nos DOIS
   * sentidos: com duas linhas pendentes (10 e 6, agregado 16), digitar 12 numa delas pedia
   * autorização de excedente que o servidor não pedia (aceita 12 de 16 com 201) — treinando o
   * operador a marcar a caixa por reflexo; e com duas linhas de 5 num material cujo agregado é 5,
   * cada linha "cabia" e a tela ficava calada enquanto o payload somava 10 e tomava 400.
   */
  const avisoAcimaDoSaldo = (item) => {
    const soma = somaDigitadaDoMaterial(item.material_id);
    const saldo = tetoDoMaterial(item);
    if (!(soma > saldo)) return null;
    // Mesmo arredondamento do `avisoDivergencia` (revisão final R7 da Etapa 36): duas casas
    // impedem `13.000000000000001`, e abaixo de meio centésimo o aviso mostra quatro — senão ele
    // diria "0 a mais" enquanto o servidor, que compara os números crus, barra o save.
    const bruto = soma - saldo;
    const diff = Number(bruto.toFixed(bruto < 0.005 ? 4 : 2));
    return (
      <div style={{ color: 'var(--gmp-error)', fontSize: '0.72rem', marginTop: 4 }}>
        Acima do saldo: {numeroPtBr(diff)} a mais que o saldo do pedido ({numeroPtBr(saldo)})
      </div>
    );
  };

  // A caixa do MODAL segue a mesma regra da caixa do painel: só aparece quando existe DE FATO
  // linha acima do saldo. E ela é derivada do PRÓPRIO aviso — uma segunda comparação aqui poderia
  // divergir dele, e a tela mostraria a caixa sem aviso (ou o aviso sem caixa).
  const temExcedenteNoPedido = form.tipo_recebimento === 'PEDIDO_COMPRA'
    && form.itens.some((item) => avisoAcimaDoSaldo(item) !== null);

  // A caixa de autorização só aparece quando existe DE FATO item acima do pedido: caixa sempre
  // visível é formulário, não barreira, e treina o operador a marcá-la por reflexo.
  const temExcedente = (detalhe?.itens || []).some((item) => {
    const recebida = Number(item.quantidade_recebida);
    if (item.quantidade_recebida === '' || item.quantidade_recebida == null
      || !Number.isFinite(recebida)) return false;
    return recebida > Number(item.quantidade_esperada);
  });

  // Etapa 161 (RN-161.06, C397): o created_at e UTC sem fuso — mostrado na hora local
  const formatDate = (d) => formatarInstanteDoBanco(d, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

  const formatMoney = (v) => (v != null && v !== '' ? Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—');

  // Etapa 160 (RN-160.06, C395): o minimo de 2 letras e a busca medem o termo aparado; material sem nome nao quebra
  const materiaisFiltrados = normalizarBusca(buscaMat).length >= 2
    ? materiais.filter((m) => casaBuscaSemAcento(buscaMat, m.nome, m.codigo)).slice(0, 6)
    : [];

  // `undefined` e nao `0` quando nao ha detalhe (achado F2 da revisao final da Etapa 35): este e o
  // 8o consumidor de `detalhe`, e ficou de fora da tabela de 7 do desenho da T4. Como a T4 passou a
  // ANULAR `detalhe` na troca de linha (RN-07), com `0` a barra de passos desabava para o passo 1
  // ACESO durante todo o round-trip e pulava de volta quando o detalhe novo chegava — e, na lista
  // sem nenhuma linha aberta, ela ja acendia "Almoxarifado" sem haver recebimento algum.
  // `AlmoxPageHeader` faz `idx = currentStep ?? -1`, entao `undefined` = nenhum passo aceso e
  // nenhum concluido: durante a carga a barra fica NEUTRA em vez de mentir. Molde: `RequisicoesList.js`,
  // `currentStep={warehouseMode && detalhe ? … : undefined}`.
  // Descartado: guardar o ultimo passo num ref para "congelar" a barra — mostraria o passo do
  // recebimento ANTERIOR sob o id novo, que e exatamente a classe de defeito que a RN-07 fechou.
  // Etapa 176 (RN-176.07): a OS do pedido escolhido, da linha da lista de pedidos para recebimento (`os_id`, `os_numero`).
  const pedidoEscolhido = form.tipo_recebimento === 'PEDIDO_COMPRA' && form.pedido_compra_id
    ? pedidos.find((p) => String(p.id) === String(form.pedido_compra_id)) : null;
  const osDoPedidoEscolhido = pedidoEscolhido && pedidoEscolhido.os_id != null
    ? { id: pedidoEscolhido.os_id, numero: pedidoEscolhido.os_numero || `OS #${pedidoEscolhido.os_id}` }
    : null;

  const currentStep = detalhe
    ? (STATUS_INFO[detalhe.status]?.etapa || 1) - 1
    : undefined;

  const renderAcoes = () => {
    if (!detalhe) return null;

    // Etiquetas dos itens processados/aprovados
    if (['PROCESSADO', 'APROVADO'].includes(detalhe.status)) {
      const etiquetasNota = montarEtiquetasDoRecebimento(detalhe.itens || [], materiais, window.location.origin);
      return (
        <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
          disabled={etiquetasNota.length === 0}
          title={etiquetasNota.length === 0 ? 'Nenhum item com entrada para etiquetar' : 'Gera o PDF de etiquetas dos itens desta nota'}
          onClick={() => setEtiquetas(etiquetasNota)}>
          <FiTag size={14} /> Imprimir etiquetas dos itens
        </button>
      );
    }

    // Early return para status finais que não têm ações
    if (['REPROVADO'].includes(detalhe.status)) return null;

    const s = detalhe.status;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
        {/* Etapa 36 (RN-16): ANTES do botão de workflow, de propósito — salvar a contagem é o
            gesto anterior a finalizar a conferência. Nos dois status em que o almoxarifado ainda
            tem o material na mão: `RECEBIDO` (acabou de chegar) e `EM_CONFERENCIA`. */}
        {['RECEBIDO', 'EM_CONFERENCIA'].includes(s) && (
          <button type="button" className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
            onClick={salvarConferencia} disabled={saving}>
            <FiCheck size={14} /> Salvar Conferência
          </button>
        )}
        {s === 'RECEBIDO' && (
          <button type="button" className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => workflow('iniciar_conferencia', 'Conferência iniciada')} disabled={saving}>
            <FiCheck size={14} /> Iniciar Conferência (Almoxarifado)
          </button>
        )}
        {s === 'EM_CONFERENCIA' && (
          <button type="button" className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => workflow('finalizar_conferencia', 'Conferência finalizada')} disabled={saving}>
            <FiCheck size={14} /> Finalizar Conferência
          </button>
        )}
        {s === 'CONFERIDO_ALMOX' && (
          <button type="button" className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => workflow('encaminhar_compras', 'Encaminhado para Compras')} disabled={saving}>
            <FiArrowRight size={14} /> Encaminhar para Compras
          </button>
        )}
        {s === 'EM_COMPRAS' && (
          <button type="button" className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => workflow('finalizar_compras', 'Encaminhado para Faturamento')} disabled={saving}>
            <FiArrowRight size={14} /> Encaminhar para Faturamento
          </button>
        )}
        {['ENCAMINHADO_FATURAMENTO', 'EM_ENTRADA_NF'].includes(s) && (
          <>
            <button type="button" className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setShowFiscal(true)} disabled={saving}>
              <FiFileText size={14} /> Preencher Dados da NF (Faturamento)
            </button>
            <button type="button" className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
              onClick={abrirProcessar} disabled={saving}>
              <FiDollarSign size={14} /> Processar Nota — Estoque + Contas a Pagar
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="almox-page">
      <AlmoxPageHeader
        title="Recebimento de Nota Fiscal / Material"
        subtitle="Fluxo: Almoxarifado → Compras → Faturamento → Estoque e Contas a Pagar"
        breadcrumbs={[{ label: 'Recebimentos NF' }]}
        flowSteps={FLOW_STEPS}
        currentStep={currentStep}
        actions={
          <>
            {/* Etapa 35: o botão era só o ícone — sem texto e sem nome acessível, nenhum leitor
                de tela o anunciava e nenhum teste conseguia selecioná-lo. Mesmo padrão do refresh
                do detalhe de requisições, o botão `title="Atualizar detalhe e saldos"` de
                `RequisicoesList.js` (referência por título, não por linha: o número rotou entre a
                T3 e a T4 desta mesma etapa). */}
            <button type="button" className="btn-almox-secondary" title="Atualizar lista" onClick={loadRecebimentos}>
              <FiRefreshCw size={13} />
            </button>
            <button type="button" className="btn-almox-primary" onClick={() => setShowNovo(true)}>
              <FiPlus size={14} /> Novo Recebimento
            </button>
          </>
        }
      />

      <div className="almox-hint-banner">
        <FiTruck size={16} />
        <span>
          O almoxarifado recebe e confere o material com a NF/pedido de compra. Compras analisa e encaminha ao
          faturamento, que preenche os dados fiscais e processa a nota (entrada no estoque + contas a pagar).
        </span>
      </div>

      <div className="almox-filters">
        <select className="almox-select" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {Object.entries(STATUS_INFO).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <select className="almox-select" value={filtroEtapa} onChange={(e) => setFiltroEtapa(e.target.value)}>
          <option value="">Todas as etapas</option>
          <option value="ALMOXARIFADO">Almoxarifado</option>
          <option value="COMPRAS">Compras</option>
          <option value="FATURAMENTO">Faturamento</option>
          <option value="CONCLUIDO">Concluído</option>
        </select>
      </div>

      {/* `selectedId` e NÃO `detalhe` (Etapa 35): o painel em carga já precisa da coluna de
          420px, senão o grid reflui duas vezes a cada clique. */}
      <div style={{ display: 'grid', gridTemplateColumns: selectedId ? '1fr 420px' : '1fr', gap: 20 }}>
        <div className="almox-table-container">
          {/* A ORDEM dos ramos é a regra, não estilo: com o ramo de `erro` DEPOIS do teste de
              lista vazia, a rede caída volta a renderizar "Nenhum recebimento registrado" e o
              conserto some. Molde: `HistoricoInspecoes.js:106-116`. */}
          {loading ? <SkeletonTable rows={8} columns={7} /> : erro ? (
            <div className="almox-empty">
              <p>Não foi possível carregar os recebimentos.</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>{erro}</p>
              <button type="button" className="btn-almox-secondary" onClick={loadRecebimentos}>
                Tentar de novo
              </button>
            </div>
          ) : recebimentos.length === 0 ? (
            <div className="almox-empty">
              <FiPackage size={40} style={{ opacity: 0.3, display: 'block', margin: '0 auto 12px' }} />
              <p>Nenhum recebimento registrado</p>
              <button type="button" className="btn-almox-primary" style={{ marginTop: 12 }} onClick={() => setShowNovo(true)}>
                Registrar primeiro recebimento
              </button>
            </div>
          ) : (
            <table className="almox-table">
              <thead>
                <tr>
                  <th>Número</th>
                  <th>NF</th>
                  <th>Pedido</th>
                  <th>OS</th>
                  <th>Fornecedor</th>
                  <th>Status</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {recebimentos.map((r) => {
                  const st = STATUS_INFO[r.status] || { label: r.status, cls: 'ajuste' };
                  return (
                    <tr key={r.id} style={{ cursor: 'pointer', background: selectedId === r.id ? 'rgba(79,172,254,0.06)' : '' }}
                      onClick={() => abrirDetalhe(r.id)}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: '#4facfe' }}>{r.numero}</td>
                      <td>{r.nota_fiscal || '—'}</td>
                      <td>{r.pedido_compra_numero || '—'}</td>
                      <td data-testid={`receb-lista-os-${r.id}`}>{r.os_numero || '—'}</td>
                      <td>{r.fornecedor_nome || '—'}</td>
                      <td><span className={`almox-badge almox-badge-${st.cls}`}>{st.label}</span></td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{formatDate(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Gatilhado por `selectedId`, não por `detalhe` (Etapa 35, RN-07): o painel é do CLIQUE,
            o conteúdo é do registro carregado. Como `detalhe` agora é nulo enquanto o novo
            carrega, tudo aqui dentro que desreferencia `detalhe` precisa da própria guarda — o
            cabeçalho por `?.`, o corpo pelo par `loadingDetalhe || !detalhe`, e o bloco de anexos
            pelo `{detalhe && …}` do fim. */}
        {selectedId && (
          <div className="almox-detail-panel">
            <div className="almox-detail-panel-header">
              <div>
                <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#4facfe' }}>{detalhe?.numero || '...'}</div>
                {detalhe && (
                  <span className={`almox-badge almox-badge-${STATUS_INFO[detalhe.status]?.cls || 'ajuste'}`}>
                    {STATUS_INFO[detalhe.status]?.label || detalhe.status}
                  </span>
                )}
              </div>
              <button type="button" className="almox-modal-close" onClick={fecharDetalhe}>✕</button>
            </div>
            {loadingDetalhe || !detalhe ? (
              <div className="almox-loading"><FiRefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} /></div>
            ) : (
              <div style={{ padding: 20, maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16, fontSize: '0.85rem' }}>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>NF</span><br />{detalhe.nota_fiscal || '—'}{detalhe.nota_serie ? ` / ${detalhe.nota_serie}` : ''}</div>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>Pedido de Compra</span><br />{detalhe.pedido_compra_numero || '—'}</div>
                  <div data-testid="receb-detalhe-os"><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>OS</span><br />{detalhe.os_numero || '—'}</div>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>Fornecedor</span><br />{detalhe.fornecedor_nome || '—'}</div>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>CNPJ / CPF</span><br />{detalhe.fornecedor_cnpj || '—'}</div>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>Valor Total NF</span><br />{formatMoney(detalhe.valor_total_nota)}</div>
                  <div><span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>Chave NF-e</span><br /><span style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>{detalhe.chave_nfe || '—'}</span></div>
                </div>
                {detalhe.observacoes && (
                  <div className="almox-hint-banner" style={{ marginBottom: 16, fontSize: '0.8rem' }}>{detalhe.observacoes}</div>
                )}
                <div style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: 10 }}>
                  Itens ({detalhe.itens?.length || 0})
                </div>
                {['EM_ENTRADA_NF', 'ENCAMINHADO_FATURAMENTO'].includes(detalhe.status) && (
                  <div className="almox-hint-banner" style={{ marginBottom: 16, fontSize: '0.8rem' }}>
                    Preencha lote e séries e clique em Salvar Dados Fiscais antes de Processar a Nota — o processamento lê o que está salvo, não o que está digitado.
                  </div>
                )}
                {(detalhe.itens || []).map((item) => {
                  // Etapa 130 (RN-07, B840): o item que JA deu entrada no estoque (a nota que entrou em parte) tem o lote, as series
                  // e o valor unitario travados — o servidor recusa muda-los (o lote e as series ja foram criados no estoque, e o
                  // valor ja foi usado no custo). ICMS e reducao continuam abertos: ninguem os le depois da entrada (B839).
                  const jaEntrou = !!item.entrada_estoque_em;
                  return (
                  <div key={item.id} data-testid={`item-detalhe-${item.id}`}
                    style={{ padding: '8px 0', borderBottom: '1px solid var(--gmp-border)', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{item.material_nome}</div>
                        <div style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>{item.material_codigo}</div>
                      </div>
                      {/* Etapa 36 (RN-16/RN-17): até aqui o painel mostrava UMA quantidade —
                          `recebida || esperada` —, e não havia campo nenhum para dizer quanto
                          chegou de verdade. As duas, agora, porque a conferência é a comparação:
                          sem a esperada ao lado, "187" não é informação, é um número.
                          `??` e não `||`: com `||`, uma recebida de `0` (nada chegou) exibia a
                          ESPERADA, escondendo exatamente o caso mais grave. */}
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700 }}>{numeroPtBr(item.quantidade_recebida ?? item.quantidade_esperada)} {item.unidade}</div>
                        <div style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}>Esperada: {numeroPtBr(item.quantidade_esperada)}</div>
                      </div>
                    </div>
                    {/* O campo de contagem só nos dois status em que o material está com o
                        almoxarifado. Depois disso a quantidade já virou base de custo médio e de
                        conta a pagar, e corrigi-la aqui seria mexer no passado sem trilha. */}
                    {['RECEBIDO', 'EM_CONFERENCIA'].includes(detalhe.status) && (
                      <div style={{ marginTop: 6 }}>
                        <input className="almox-input" type="number" step="0.01" min="0"
                          title="Qtd. conferida" placeholder="Qtd. conferida"
                          value={item.quantidade_recebida ?? ''}
                          style={{ fontSize: '0.75rem', padding: '4px 6px', maxWidth: 160 }}
                          onChange={(e) => atualizarItemDetalhe(item.id, 'quantidade_recebida', e.target.value)} />
                        {avisoDivergencia(item)}
                      </div>
                    )}
                    {['EM_ENTRADA_NF', 'ENCAMINHADO_FATURAMENTO'].includes(detalhe.status) && (
                      <>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginTop: 6 }}>
                          <input className="almox-input" type="number" step="0.01" placeholder="Vlr. unit."
                            disabled={jaEntrou}
                            value={item.valor_unitario ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'valor_unitario', e.target.value)} />
                          <input className="almox-input" type="number" step="0.01" placeholder="ICMS"
                            value={item.valor_icms ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'valor_icms', e.target.value)} />
                          <input className="almox-input" type="number" step="0.01" placeholder="Red. ICMS %"
                            value={item.reducao_icms_percent ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'reducao_icms_percent', e.target.value)} />
                        </div>
                        {/* Lote nasce aqui — na nota do fornecedor — não na movimentação. Sem estes
                            campos era o único ponto do sistema onde a coluna existia no banco
                            (Task 5) e o motor a lia (Task 6), mas ninguém conseguia preenchê-la.
                            "Fabricação" entrou no review final da Etapa 6: `lotes_almoxarifado.
                            data_fabricacao` existia desde a Task 1 sem NENHUM escritor — este
                            campo é o escritor, e a tela de Lotes é o leitor. */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 6, marginTop: 6 }}>
                          <input data-sem-maiusculas className="almox-input" placeholder="Lote" disabled={jaEntrou}
                            value={item.lote ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'lote', e.target.value)} />
                          <input className="almox-input" type="date" placeholder="Validade" title="Validade do lote"
                            disabled={jaEntrou}
                            value={item.data_validade_lote ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'data_validade_lote', e.target.value)} />
                          <input className="almox-input" type="date" placeholder="Fabricação" title="Data de fabricação do lote"
                            disabled={jaEntrou}
                            value={item.data_fabricacao_lote ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'data_fabricacao_lote', e.target.value)} />
                          <input data-sem-maiusculas className="almox-input" placeholder="Corrida" disabled={jaEntrou}
                            value={item.corrida_lote ?? ''} style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                            onChange={(e) => atualizarItemDetalhe(item.id, 'corrida_lote', e.target.value)} />
                        </div>
                        {materiais.find((m) => m.id === item.material_id)?.controle_serie === 1 && (() => {
                          const seriesPreenchidas = String(item.series || '').split(/\r?\n/).filter((s) => s.trim()).length;
                          const quantidadeEsperada = quantidadeQueEntra(item);
                          return (
                            <div className="almox-field" style={{ gridColumn: '1 / -1', marginTop: 6 }}>
                              <label style={{ fontSize: '0.75rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>Séries (uma por linha) — <span style={{ color: seriesPreenchidas === quantidadeEsperada ? 'var(--gmp-text-light)' : 'var(--gmp-error)' }}>{seriesPreenchidas}/{quantidadeEsperada}</span></label>
                              <textarea data-sem-maiusculas className="almox-textarea" rows={2} value={item.series || ''} disabled={jaEntrou}
                                style={{ fontSize: '0.75rem', padding: '4px 6px' }}
                                onChange={(e) => atualizarItemDetalhe(item.id, 'series', e.target.value)} />
                            </div>
                          );
                        })()}
                        {jaEntrou && (
                          <div style={{ color: 'var(--gmp-text-light)', fontSize: '0.72rem', marginTop: 4 }}>
                            Já deu entrada no estoque — lote, séries e valor unitário não mudam mais por aqui.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  );
                })}
                {/* Etapa 36 (RN-18): a autorização de excedente. `pode(...)` aqui é conveniência
                    de interface — esconder a caixa de quem não pode marcá-la —, NÃO segurança: o
                    hook falha aberto e é o `conferirRecebimento` que checa `autorizar_excedente`
                    por `can()`, devolvendo 403 com a literal que aparece no aviso abaixo. */}
                {temExcedente && pode('autorizar_excedente') && (
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.78rem', marginTop: 8 }}>
                    <input type="checkbox" checked={autorizarExcedente}
                      onChange={(e) => setAutorizarExcedente(e.target.checked)} />
                    Autorizo o recebimento acima do pedido
                  </label>
                )}
                {renderAcoes()}
                {/* A recusa da conferência FICA na tela. As duas literais desta porta dizem QUEM
                    resolve ("a autorização de excedente é de Compras ou do Administrador", "exige
                    a permissão autorizar_excedente"), e num toast de cinco segundos elas não
                    chegam a ser lidas — o operador fica com "não salvou" e nenhum motivo.
                    (Revisão final, F3: a literal do 400 mandava "marque a autorização de
                    excedente" — um gesto impossível para o ALMOXARIFE, que não vê a caixa.) */}
                {erroConferencia && (
                  <div className="almox-hint-banner" role="alert"
                    style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--gmp-error)' }}>
                    {erroConferencia}
                  </div>
                )}
                {detalhe.contas_pagar_id && (
                  <div className="almox-hint-banner" style={{ marginTop: 12, fontSize: '0.8rem' }}>
                    {detalhe.contas_pagar_quantidade > 1
                      ? `${detalhe.contas_pagar_quantidade} contas a pagar geradas, uma por parcela.`
                      : `Conta a pagar #${detalhe.contas_pagar_id} gerada.`} Verifique em{' '}
                    <Link to="/financeiro/contas-pagar">Contas a Pagar</Link>.
                  </div>
                )}

              </div>
            )}

            {/* Etapa 34 — anexos do recebimento (NF digitalizada, certificado, boleto).
                INLINE, no fim do painel: o painel é o único lugar do client onde o `id` do
                recebimento existe, e é onde quem acabou de registrar cai
                (`handleCriar` → `abrirDetalhe(res.data.id)`), com a nota fiscal na mão.
                FORA do ternário de `loadingDetalhe`, de propósito (achado F2 da revisão da
                branch): o bloco guarda estado LOCAL do usuário — o arquivo escolhido no input,
                o tipo e a descrição (`AnexosDocumento.js:110-112`) — e `workflow` (`:151`),
                `salvarFiscal` (`:195`) e `processarNota` (`:212`) recarregam o detalhe com
                `abrirDetalhe(detalhe.id)`, que começa em `setLoadingDetalhe(true)`. Dentro do
                ternário, cada uma dessas ações desmontava o corpo e jogava fora o arquivo já
                escolhido, com um segundo GET de anexos de brinde; "Anexar" respondia
                "Arquivo é obrigatório" sem nada na tela explicando. ⚠️ Etapa 35: a frase antiga
                ("`abrirDetalhe` nunca zera `detalhe`, então o bloco não remonta") FICOU ERRADA —
                `abrirDetalhe` agora ZERA, quando o id muda (RN-07). A justificativa do F2
                continua de pé, mas por outro motivo: a guarda `idCarregadoRef.current !== id`.
                No refetch do MESMO id o `detalhe` não é anulado, o `{detalhe && …}` abaixo segue
                verdadeiro entre os dois commits e o React reconcilia o mesmo elemento na mesma
                posição — o bloco continua montado com o arquivo já escolhido (cenário (g), que
                mede IDENTIDADE de nó, não presença).
                E esse `{detalhe && …}` é obrigatório agora, não decorativo: o painel passou a ser
                gatilhado por `selectedId`, então sem ele `detalhe.id` estouraria na troca de
                linha. Ele é também a régua da RN-07 (cenário (k)) — trocar de linha tira o bloco
                de cena em vez de deixá-lo oferecendo upload com o `entidade_id` ANTIGO.
                `detalhe.id` e NÃO o id da linha clicada (`selectedId`): o bloco lê o REGISTRO
                CARREGADO — `selectedId` aqui anexaria a um detalhe que ainda nem chegou, e
                `recebimentos[0].id` mostraria os anexos de outro recebimento sem erro na tela.
                Sem gate novo: quem vê o recebimento vê os anexos dele; anexar/remover
                continua decidido pelo backend (requirePermission), com a UI barrando antes
                do formulário pelo próprio hook do componente. */}
            {detalhe && (
              <div style={{ padding: '0 20px 20px' }}>
                <AnexosDocumento entidade="recebimento" entidadeId={detalhe.id} titulo="Anexos" />
              </div>
            )}
          </div>
        )}
      </div>

      {showNovo && (
        <div className="almox-modal-overlay" onClick={() => setShowNovo(false)}>
          <div className="almox-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="almox-modal-header">
              <h2>📥 Novo Recebimento — Almoxarifado</h2>
              <button type="button" className="almox-modal-close" onClick={() => setShowNovo(false)}>✕</button>
            </div>
            <form onSubmit={handleCriar}>
              <div className="almox-modal-body">
                <div className="almox-field almox-form-full">
                  <label className="almox-label">Forma de recebimento</label>
                  <select className="almox-select" value={form.tipo_recebimento}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, tipo_recebimento: e.target.value, pedido_compra_id: '', os_id: '', itens: [] }));
                      limparEstadoDoPedido();
                    }}>
                    <option value="NOTA_FISCAL">Somente pela Nota Fiscal</option>
                    <option value="PEDIDO_COMPRA">Por Pedido de Compra</option>
                  </select>
                </div>

                {form.tipo_recebimento === 'PEDIDO_COMPRA' ? (
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Número do Pedido de Compra</label>
                    <select className="almox-select" required value={form.pedido_compra_id}
                      onChange={(e) => selecionarPedido(e.target.value)}>
                      <option value="">Selecione o pedido...</option>
                      {pedidos.map((p) => (
                        <option key={p.id} value={p.id}>{p.numero} — {p.fornecedor_nome}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="almox-form-grid" style={{ gridTemplateColumns: 'minmax(150px, 1fr) minmax(0, 2fr)' }}>
                    {/* Etapa 377 (RN-377.20): minmax(0, …) — o select de fornecedores (nomes longos) alargava a coluna e espremia a nota */}
                    <div className="almox-field">
                      <label className="almox-label">Nota Fiscal (nº)</label>
                      <input className="almox-input" value={form.nota_fiscal}
                        onChange={(e) => setForm((f) => ({ ...f, nota_fiscal: e.target.value }))} placeholder="12345" />
                    </div>
                    <div className="almox-field">
                      <label className="almox-label">Fornecedor</label>
                      {/* Etapa 161 (RN-161.09): o texto procura no servidor e alimenta o select (o que grava continua nome + CNPJ) */}
                      <input className="almox-input" style={{ marginBottom: 6 }} value={buscaFornecedor}
                        onChange={(e) => setBuscaFornecedor(e.target.value)}
                        placeholder="Buscar fornecedor (nome ou CNPJ)..." aria-label="Buscar fornecedor" />
                      <select className="almox-select" style={{ width: '100%', minWidth: 0 }} value="" onChange={(e) => selecionarFornecedor(e.target.value)}>
                        <option value="">Digite ou selecione...</option>
                        {fornecedores.map((f) => (
                          <option key={f.id} value={f.id}>{f.razao_social} — {f.cnpj || (f.cpf ? `CPF ${f.cpf}` : '')}</option>
                        ))}
                      </select>
                      <input className="almox-input" style={{ marginTop: 6 }} value={form.fornecedor_nome}
                        onChange={(e) => setForm((prev) => ({ ...prev, fornecedor_nome: e.target.value }))}
                        placeholder="Nome do fornecedor" />
                    </div>
                    <div className="almox-field almox-form-full">
                      <label className="almox-label">CNPJ / CPF do Fornecedor</label>
                      <input className="almox-input" value={form.fornecedor_cnpj}
                        onChange={(e) => setForm((f) => ({ ...f, fornecedor_cnpj: e.target.value }))} placeholder="00.000.000/0000-00" />
                    </div>
                  </div>
                )}

                {/* Etapa 176 (RN-176.07): material de cliente para industrializacao chega com a OS. Com pedido, a OS e a do
                    pedido e o campo trava (o servidor recusa outra — RN-176.02). */}
                <div className="almox-field almox-form-full">
                  <label className="almox-label" htmlFor="receb-os">OS (opcional)</label>
                  {form.tipo_recebimento === 'PEDIDO_COMPRA' ? (
                    <select id="receb-os" className="almox-select" data-testid="receb-os" disabled
                      value={osDoPedidoEscolhido ? String(osDoPedidoEscolhido.id) : ''}
                      title="A OS do recebimento é a do pedido de compra">
                      {osDoPedidoEscolhido
                        ? <option value={String(osDoPedidoEscolhido.id)}>{osDoPedidoEscolhido.numero}</option>
                        : <option value="">{form.pedido_compra_id ? 'Sem OS' : 'A OS do pedido'}</option>}
                    </select>
                  ) : (
                    <select id="receb-os" className="almox-select" data-testid="receb-os" value={form.os_id}
                      onChange={(e) => setForm((f) => ({ ...f, os_id: e.target.value }))}>
                      <option value="">Sem OS</option>
                      {osAbertas.map((os) => (
                        <option key={os.id} value={String(os.id)}>
                          {os.numero_os}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  {erroOsAbertas && form.tipo_recebimento !== 'PEDIDO_COMPRA' && (
                    <p data-testid="receb-os-erro" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', margin: '4px 0 0' }}>
                      Não foi possível carregar as OS abertas — o recebimento pode seguir sem OS.
                    </p>
                  )}
                </div>

                <div className="almox-field almox-form-full">
                  <label className="almox-label">Observações</label>
                  <input className="almox-input" value={form.observacoes}
                    onChange={(e) => setForm((f) => ({ ...f, observacoes: e.target.value }))} />
                </div>

                {form.tipo_recebimento === 'NOTA_FISCAL' && (
                  <div style={{ marginTop: 16 }}>
                    <label className="almox-label">Materiais recebidos</label>
                    {erroMateriais && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--gmp-error)', margin: '0 0 8px' }}>
                        Não foi possível carregar a lista de materiais.{' '}
                        <button type="button" className="almox-link-btn" onClick={loadMateriais}>
                          Tentar de novo
                        </button>
                      </p>
                    )}
                    <div className="almox-search-wrapper" style={{ marginBottom: 8 }}>
                      <FiSearch className="almox-search-icon" />
                      <input className="almox-search-input" placeholder="Buscar material..."
                        value={buscaMat} onChange={(e) => setBuscaMat(e.target.value)} />
                    </div>
                    {materiaisFiltrados.length > 0 && (
                      <div className="almox-search-results">
                        {materiaisFiltrados.map((m) => (
                          <button key={m.id} type="button" className="almox-search-result-item" onClick={() => adicionarItem(m)}>
                            <span>{m.codigo} — {m.nome}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {form.itens.map((item) => (
                      <div key={item.material_id} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <div style={{ flex: 1, fontSize: '0.85rem' }}>
                          <strong>{item.material_nome}</strong>
                          <div style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>{item.material_codigo}</div>
                        </div>
                        <input className="almox-count-input" type="number" min="1" step="1" required
                          value={item.quantidade}
                          onChange={(e) => setForm((f) => ({
                            ...f,
                            itens: f.itens.map((i) => i.material_id === item.material_id ? { ...i, quantidade: e.target.value } : i),
                          }))} />
                        <span style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{item.unidade}</span>
                        <button type="button" className="almox-btn-icon danger" onClick={() => removerItem(item.material_id)}>
                          <FiX />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Etapa 37 (RN-26): as linhas DO PEDIDO, com o saldo, editáveis. Este bloco é o
                    que faltava para "chegaram 6 dos 10" existir na tela — antes o modal mostrava
                    só o `<select>`, `handleCriar` mandava `itens: []` e o servidor preenchia o
                    saldo inteiro. A chave é `pedido_item_id` e NÃO `material_id`: duas linhas do
                    mesmo material são caso legítimo do pedido de compra, e o material como chave
                    fundiria as duas (e o React reclamaria de chave repetida). */}
                {form.tipo_recebimento === 'PEDIDO_COMPRA' && form.pedido_compra_id && (
                  <div style={{ marginTop: 16 }}>
                    {/* Etapa 39 (RN-39.08): o documento do pedido — só Fornecedor e Condições.
                        É o painel da Etapa 32 (`b3abc723`) SEM os blocos de itens, preço e
                        totais e SEM `observacoes` (B22/B23). O painel lê APENAS as chaves do
                        contrato: o que a rota não deveria mandar, ela também não exibe se vier.
                        Classes `.ped-rec-*` são as da 32, que ficaram no CSS. */}
                    {carregandoDocumentoPedido && !documentoPedido && (
                      <div className="ped-rec-loading">Carregando dados do pedido...</div>
                    )}
                    {erroDocumentoPedido !== null && !documentoPedido && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', margin: '0 0 8px' }}>
                        Dados do pedido não disponíveis{erroDocumentoPedido ? ` — ${erroDocumentoPedido}` : ''}.
                        {' '}O recebimento pode seguir normalmente.
                      </p>
                    )}
                    {documentoPedido && (
                      <div className="ped-rec-painel" data-testid="painel-pedido" style={{ marginTop: 0, marginBottom: 12 }}>
                        <div className="ped-rec-bloco">
                          <div className="ped-rec-bloco-titulo">
                            Fornecedor
                            {documentoPedido.fornecedor?.origem === 'cadastro' && (
                              <span className="almox-badge almox-badge-ok" data-testid="painel-pedido-origem"
                                title="Dados lidos do cadastro atual do fornecedor (o pedido não tem snapshot)"
                                style={{ marginLeft: 8, fontSize: '0.65rem', padding: '1px 8px', textTransform: 'none', letterSpacing: 0 }}>
                                cadastro
                              </span>
                            )}
                          </div>
                          <div className="ped-rec-forn-nome">{documentoPedido.fornecedor?.nome || '—'}</div>
                          <div className="ped-rec-grid">
                            {/* Etapa 192 Fase 5 (X5): fornecedor so com CPF mostra o CPF, com o rotulo CPF */}
                            {!documentoPedido.fornecedor?.cnpj && documentoPedido.fornecedor?.cpf
                              ? <div><span>CPF</span><strong>{documentoPedido.fornecedor.cpf}</strong></div>
                              : <div><span>CNPJ</span><strong>{documentoPedido.fornecedor?.cnpj || '—'}</strong></div>}
                            <div><span>Inscrição Estadual</span><strong>{documentoPedido.fornecedor?.ie || '—'}</strong></div>
                            <div>
                              <span>Telefone / celular</span>
                              <strong>
                                {[documentoPedido.fornecedor?.telefone, documentoPedido.fornecedor?.celular]
                                  .filter(Boolean).join(' / ') || '—'}
                              </strong>
                            </div>
                            <div><span>E-mail</span><strong>{documentoPedido.fornecedor?.email || '—'}</strong></div>
                            <div className="ped-rec-grid-full">
                              <span>Endereço</span>
                              <strong>
                                {[
                                  documentoPedido.fornecedor?.endereco,
                                  [documentoPedido.fornecedor?.municipio, documentoPedido.fornecedor?.uf]
                                    .filter(Boolean).join('/'),
                                  documentoPedido.fornecedor?.cep ? `CEP ${documentoPedido.fornecedor.cep}` : null,
                                ].filter(Boolean).join(' — ') || '—'}
                              </strong>
                            </div>
                          </div>
                        </div>
                        <div className="ped-rec-bloco" style={{ borderBottom: 'none' }}>
                          <div className="ped-rec-bloco-titulo">Condições do pedido</div>
                          <div className="ped-rec-grid">
                            <div><span>Data do pedido</span><strong>{formatDateBR(documentoPedido.data_pedido)}</strong></div>
                            <div><span>Previsão de entrega</span><strong>{formatDateBR(documentoPedido.previsao_entrega)}</strong></div>
                            <div><span>Condição de pagamento</span><strong>{documentoPedido.condicoes?.condicao_pagamento || '—'}</strong></div>
                            <div><span>Frete</span><strong>{documentoPedido.condicoes?.frete_modalidade || '—'}</strong></div>
                            <div>
                              <span>Transportadora</span>
                              <strong>
                                {[documentoPedido.condicoes?.transportadora, documentoPedido.condicoes?.transportadora_telefone]
                                  .filter(Boolean).join(' — ') || '—'}
                              </strong>
                            </div>
                            <div><span>Via de transporte</span><strong>{documentoPedido.condicoes?.via_transporte || '—'}</strong></div>
                            <div><span>Contato</span><strong>{documentoPedido.condicoes?.contato || '—'}</strong></div>
                            {/* `tabela_preco` vem no contrato mas fica FORA do painel: a RN-39.08
                                enumera as condições sem ela, e a palavra "preço" não entra aqui. */}
                            <div className="ped-rec-grid-full">
                              <span>Entregar em</span>
                              <strong>{documentoPedido.condicoes?.local_entrega || '—'}</strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {/* Etapa 375 (B1851): o pedido que o Compras não aprovou. A frase é do servidor; só avisa. */}
                    {documentoPedido?.aviso_aprovacao && (
                      <div className="almox-hint-banner" role="note" data-testid="aviso-aprovacao" style={{ marginBottom: 12, fontSize: '0.85rem', fontWeight: 600 }}>
                        {documentoPedido.aviso_aprovacao}
                      </div>
                    )}
                    <label className="almox-label">Itens do pedido</label>
                    {carregandoItensPedido && (
                      <p style={{ fontSize: '0.8rem', margin: '0 0 8px' }}>Carregando os itens do pedido...</p>
                    )}
                    {/* Falha de carga NÃO pode virar "pedido sem itens" (RN-04/05 da Etapa 35): as
                        duas telas são indistinguíveis, e aqui a segunda acusaria o pedido. */}
                    {erroItensPedido && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--gmp-error)', margin: '0 0 8px' }}>
                        {erroItensPedido}{' '}
                        <button type="button" className="almox-link-btn"
                          onClick={() => selecionarPedido(form.pedido_compra_id)}>
                          Tentar de novo
                        </button>
                      </p>
                    )}
                    {/* (F1) A frase vem do ESTADO: "quitado" e "o Compras não lançou as linhas"
                        são dois fatos, e a segunda é a literal do próprio servidor. */}
                    {avisoPedidoSemSaldo && (
                      <p style={{ fontSize: '0.8rem', margin: '0 0 8px' }}>
                        {avisoPedidoSemSaldo}
                      </p>
                    )}
                    {form.itens.map((item) => (
                      <div key={item.pedido_item_id}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                        <div style={{ flex: 1, fontSize: '0.85rem' }}>
                          <strong>{item.material_nome}</strong>
                          <div style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                            {item.material_codigo} · Saldo pendente: {numeroPtBr(item.saldo_pendente)}
                          </div>
                          {avisoDeUnidadeDaLinha(item) && (
                            <div data-testid={`aviso-unidade-${item.pedido_item_id}`} role="note"
                              style={{ fontSize: '0.75rem', color: 'var(--gmp-warning, #b45309)', marginTop: 2 }}>
                              {avisoDeUnidadeDaLinha(item)}
                            </div>
                          )}
                          {avisoAcimaDoSaldo(item)}
                        </div>
                        {/* Sem `required`: limpar o campo é "esta linha não chegou", e a linha sai
                            do payload (nunca como zero). `step="any"` porque saldo de material a
                            granel é decimal. */}
                        <input className="almox-count-input" type="number" min="0" step="any"
                          title="Qtd. recebida do pedido"
                          data-testid={`qtd-pedido-${item.pedido_item_id}`}
                          value={item.quantidade ?? ''}
                          onChange={(e) => setForm((f) => ({
                            ...f,
                            itens: f.itens.map((i) => (i.pedido_item_id === item.pedido_item_id
                              ? { ...i, quantidade: e.target.value } : i)),
                          }))} />
                        <span style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{item.unidade}</span>
                      </div>
                    ))}
                    {/* `pode(...)` aqui é conveniência de interface — esconder a caixa de quem não
                        pode marcá-la —, NÃO segurança: o hook falha aberto de propósito e é o
                        `POST /recebimentos` que checa a flag por `can()`, devolvendo o 403 que
                        aparece no aviso abaixo. */}
                    {temExcedenteNoPedido && pode('autorizar_excedente') && (
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.78rem', marginTop: 8 }}>
                        <input type="checkbox" checked={autorizarExcedenteCriacao}
                          onChange={(e) => setAutorizarExcedenteCriacao(e.target.checked)} />
                        Autorizo o recebimento acima do pedido
                      </label>
                    )}
                  </div>
                )}

                {/* A recusa da criação FICA na tela, como a da conferência. As literais desta porta
                    dizem QUEM autoriza o excedente ("a autorização de excedente é de Compras ou do
                    Administrador"), e num toast de cinco segundos elas não chegam a ser lidas. */}
                {erroCriacao && (
                  <div className="almox-hint-banner" role="alert"
                    style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--gmp-error)' }}>
                    {erroCriacao}
                  </div>
                )}
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowNovo(false)}>Cancelar</button>
                <button type="submit" className="btn-almox-primary"
                  disabled={saving
                    || (form.tipo_recebimento === 'NOTA_FISCAL' && form.itens.length === 0)
                    || (form.tipo_recebimento === 'PEDIDO_COMPRA'
                      && (carregandoItensPedido || !!avisoPedidoSemSaldo))}>
                  {saving ? 'Salvando...' : 'Registrar Recebimento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFiscal && detalhe && (
        <div className="almox-modal-overlay" onClick={() => setShowFiscal(false)}>
          <div className="almox-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="almox-modal-header">
              <h2>📄 Entrada de Nota Fiscal — Faturamento</h2>
              <button type="button" className="almox-modal-close" onClick={() => setShowFiscal(false)}>✕</button>
            </div>
            <form onSubmit={salvarFiscal}>
              <div className="almox-modal-body">
                <div className="almox-form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div className="almox-field">
                    <label className="almox-label">Número da Nota Fiscal *</label>
                    <input className="almox-input" required value={fiscalForm.nota_fiscal}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, nota_fiscal: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Série</label>
                    <input className="almox-input" value={fiscalForm.nota_serie}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, nota_serie: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Data Emissão *</label>
                    <input className="almox-input" type="date" required value={fiscalForm.data_emissao_nf}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, data_emissao_nf: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Data Entrada *</label>
                    <input className="almox-input" type="date" required value={fiscalForm.data_entrada_nf}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, data_entrada_nf: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">CFOP da Nota</label>
                    <input className="almox-input" value={fiscalForm.cfop_nota}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, cfop_nota: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">CFOP da Entrada</label>
                    <input className="almox-input" value={fiscalForm.cfop_entrada}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, cfop_entrada: e.target.value }))} />
                  </div>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Chave da Nota Fiscal (NF-e)</label>
                    <input className="almox-input" value={fiscalForm.chave_nfe} maxLength={44}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, chave_nfe: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">CNPJ Fornecedor</label>
                    <input className="almox-input" value={fiscalForm.fornecedor_cnpj}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, fornecedor_cnpj: e.target.value }))} />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Pedido de Compra</label>
                    <input className="almox-input" value={fiscalForm.pedido_compra_numero}
                      onChange={(e) => setFiscalForm((f) => ({ ...f, pedido_compra_numero: e.target.value }))} />
                  </div>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', margin: '16px 0 10px' }}>
                  Dados Fiscais
                </div>
                <div className="almox-form-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                  {[
                    ['base_icms', 'Base Cálc. ICMS'],
                    ['valor_icms', 'Valor ICMS'],
                    ['valor_produtos', 'Valor Produtos'],
                    ['frete', 'Frete'],
                    ['desconto', 'Descontos'],
                    ['outras_despesas', 'Outras Despesas'],
                    ['valor_ipi', 'IPI'],
                    ['valor_total_nota', 'Valor Total da Nota *'],
                  ].map(([key, label]) => (
                    <div key={key} className="almox-field">
                      <label className="almox-label">{label}</label>
                      <input className="almox-input" type="number" step="0.01"
                        required={key === 'valor_total_nota'}
                        value={fiscalForm[key]}
                        onChange={(e) => setFiscalForm((f) => ({ ...f, [key]: e.target.value }))} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowFiscal(false)}>Cancelar</button>
                <button type="submit" className="btn-almox-primary" disabled={saving}>
                  {saving ? 'Salvando...' : 'Salvar Dados Fiscais'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Etapa 57 (RN-05): processar a nota escolhendo o destino de cada item */}
      {showProcessar && detalhe && (
        <div className="almox-modal-overlay" onClick={() => { if (!saving) fecharProcessar(); }}>
          <div className="almox-modal" data-testid="modal-processar" onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 760 }}>
            <div className="almox-modal-header">
              <h2>Processar nota fiscal</h2>
              <button type="button" className="almox-modal-close" onClick={fecharProcessar} disabled={saving}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ marginTop: 0 }}>
                Processar nota fiscal? Isso dará entrada no estoque e gerará contas a pagar.
              </p>
              {erroLocalizacoesProc && (
                <div className="almox-hint-banner" style={{ marginBottom: 10, fontSize: '0.8rem' }}>{erroLocalizacoesProc}</div>
              )}
              {itensQueVaoEntrar(detalhe.itens).length === 0 ? (
                <p style={{ color: 'var(--text-muted, #666)' }}>Nenhum item com quantidade a dar entrada.</p>
              ) : (
                <table className="almox-table">
                  <thead>
                    <tr><th>Material</th><th>Quantidade</th><th>Destino</th></tr>
                  </thead>
                  <tbody>
                    {itensQueVaoEntrar(detalhe.itens).map((it) => {
                      const escolhido = destinosProc[it.id] || '';
                      const aviso = escolhido ? null
                        : avisoPadraoDoItem(Object.prototype.hasOwnProperty.call(sugestoesProc, it.material_id)
                          ? sugestoesProc[it.material_id] : undefined);
                      return (
                        <tr key={it.id} data-testid={`processar-item-${it.id}`}>
                          <td>
                            <strong>{it.material_codigo}</strong> — {it.material_nome}
                            {/* Etapa 194 (RN-194.08): a previa da validade do lote — aviso, nao trava o Confirmar. */}
                            {(it.avisos_validade_lote || []).map((a, i) => (
                              <div key={i} className="almox-hint" data-testid={`aviso-validade-${it.id}`}
                                style={{ fontSize: '0.75rem', color: '#b45309', marginTop: 4 }}>
                                {a}
                              </div>
                            ))}
                          </td>
                          <td>{numeroPtBr(quantidadeQueEntra(it))} {it.unidade || ''}</td>
                          <td>
                            <select className="almox-select" aria-label={`Destino de ${it.material_codigo}`}
                              data-testid={`destino-item-${it.id}`} value={escolhido} disabled={saving}
                              onChange={(e) => {
                                const v = e.target.value;
                                setDestinosProc((d) => ({ ...d, [it.id]: v }));
                              }}>
                              <option value="">Padrão do material</option>
                              {destinosOferecidos(localizacoesProc).map((l) => (
                                <option key={l.id} value={l.id}>{l.endereco_completo || l.codigo}</option>
                              ))}
                            </select>
                            {aviso && (
                              <div className="almox-hint" data-testid={`aviso-padrao-${it.id}`}
                                style={{ fontSize: '0.75rem', color: '#b45309', marginTop: 4 }}>
                                {aviso}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {erroProcessar && (
                <div className="almox-hint-banner" role="alert" style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--gmp-error)' }}>
                  {erroProcessar}
                </div>
              )}
            </div>
            <div className="almox-modal-footer">
              <button type="button" className="btn-almox-secondary" onClick={fecharProcessar} disabled={saving}>Cancelar</button>
              <button type="button" className="btn-almox-primary" data-testid="confirmar-processar"
                onClick={processarNota} disabled={saving}>
                {saving ? 'Processando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Etiquetas PDF */}
      <EtiquetasPdfModal etiquetas={etiquetas} onClose={() => setEtiquetas(null)} />
    </div>
  );
};

export default RecebimentosAlmoxarifado;
