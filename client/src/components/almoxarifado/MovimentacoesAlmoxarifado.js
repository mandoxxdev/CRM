import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiPlus, FiSearch, FiRefreshCw, FiArrowUp, FiArrowDown, FiCornerUpLeft } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import ExtratoMaterialModal from './ExtratoMaterialModal';
import SeloProprietario, { rotuloMaterialComDono } from './SeloProprietario';
import { formatLocalizacaoLabel } from '../../utils/localizacaoLabel';
import { extrairCodigoLido } from '../../utils/codigoLido';
import { justificativaDiferente } from '../../utils/justificativaMovimentacao';
import CampoCodigoLido from './CampoCodigoLido';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import AvisoDaListaRecusada from './AvisoDaListaRecusada';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { formatarInstanteDoBanco } from './instanteDoBanco';
import { situacaoDoLote } from '../../utils/situacaoDoLote';
import { fraseDoLoteDasSeries } from '../../utils/loteDasSeries';
import { quantidadeDoMovimento, numeroPtBr } from './quantidadeDoMovimento'; // Etapa 295 (RN-295.05): o Ajuste diz o que tirou, nao o novo total
import { TIPOS_DO_LIVRO, tipoDoMovimento } from './tiposDeMovimento'; // Etapa 296 (RN-296.01, B1700): a lista dos tipos, uma so com o painel
import { useTiposObrigatorios, mensagemMotivoObrigatorio } from './motivoObrigatorio'; // Etapa 343 (RN-343.01 a .06): a escolha da lista obrigatoria
import { useFiltrosDaLista, FiltrosDaLista } from './FiltrosDaLista'; // Etapa 377 (RN-377.01/.02)
import './Almoxarifado.css';

// Etapa 377 (RN-377.02): a lista traz as mais recentes do filtro ate este limite (o servidor filtra antes de cortar)
const LIMITE_DA_LISTA = 200;

// SUCATA e PERDA foram isentos da guarda de vencimento na Task 3 (Etapa 6) justamente para que
// material vencido pudesse ser descartado — mas até a Task 9 nenhum dos dois era selecionável
// aqui, então a regra "vencido não fica preso" era verdadeira da API e falsa da tela. Não inclui
// AJUSTE_NEGATIVO: é tipo interno de ajuste, e o AJUSTE puro já cobre correção de contagem.
//
// Etapa 9, Task 5: SUCATA SAIU de novo daqui — mesmo precedente de DEVOLUCAO na Etapa 7 (ver
// comentário de TIPOS logo abaixo). A spec 15 exige um teste que era impossível de cumprir com
// SUCATA aceito na rota genérica (POST /movimentacoes/v2, gate `movimentar`, o mais amplo do
// módulo): "sucatear sem dupla aprovação falha". Bastava mandar {tipo:'SUCATA'} por este
// formulário para sucatear sem passar pela rota de sucateamento (Task 6/7), que é onde a dupla
// aprovação vai morar — a exigência ficaria decorativa antes mesmo de existir (server/services/
// almoxarifado/schema.js, TIPOS_DEDICADOS). PERDA fica: não tem processo de aprovação na spec 15.
const TIPOS_FORM = ['ENTRADA', 'SAIDA', 'TRANSFERENCIA', 'AJUSTE', 'PERDA'].map((v) => TIPOS_DO_LIVRO.find((t) => t.value === v));

// Lista completa para filtro e exibição no livro. Inclui ESTORNO (gerado pelo servidor ao
// cancelar), DEVOLUCAO, que SAIU do formulário na Etapa 7 mas continua aqui: registrar
// "Devolução" no formulário genérico criava uma movimentação solta — sem motivo, sem condição,
// sem destino — e não criava registro nenhum em devolucoes_material_almoxarifado. O caminho certo
// é a tela /almoxarifado/devolucoes. E SUCATA, que saiu do formulário na Etapa 9 Task 5 pelo
// mesmo motivo (ver comentário acima) mas continua tendo linhas de verdade no livro — o material
// ainda é sucateado, só não mais por este formulário: pela devolução com destino sucata
// (returnService) e, a partir da Task 6/7, pela rota de sucateamento com dupla aprovação. Tirar
// DEVOLUCAO ou SUCATA desta lista faria o livro parar de exibir os lançamentos e o filtro perder
// a opção.
//
// Etapa 9, Task 8: ENTRADA_RETALHO entrou pelo mesmo motivo — nasce SÓ pelo evento composto de
// POST /sobras/gerar-retalho (Task 3), nunca por este formulário, mas precisa aparecer no livro
// com cor. cls 'entrada' (reaproveitado, não uma classe nova): ExtratoMaterialModal.js já pinta
// qualquer tipo que COMEÇA com 'ENTRADA' de verde por prefixo (tipoBadgeCls), então usar a mesma
// classe aqui mantém as duas telas consistentes. Uma classe nova e esquecida no CSS sairia sem cor
// nenhuma sem teste nenhum pegar — lição do d117dc2 (TRANSFERENCIA sem `.almox-badge-transferencia`).
// Etapa 296 (RN-296.01, B1700): a lista mora em tiposDeMovimento.js (`TIPOS_DO_LIVRO`, a mesma ordem e as mesmas classes), uma so com o
// painel inicial. Os comentarios abaixo explicam por que cada tipo dedicado esta nela.
// Etapa 297 (RN-297.01, B1701): o Extrato tambem usa a lista (a cor por prefixo `tipoBadgeCls` citada acima foi apagada).
//
// Etapa 10 (achado da revisão final de branch): mesmo motivo de ENTRADA_RETALHO acima — nasce
// SÓ da conclusão de uma conferência de inventário (nunca deste formulário), mas precisa
// aparecer no livro com rótulo e opção de filtro, senão cai no fallback genérico (rótulo cru
// "AJUSTE_INVENTARIO", sem opção no dropdown de filtro).
// Etapa 45 (achado da Fase 6, e o comentário de AJUSTE_INVENTARIO acima já avisava): o tipo
// nasce SÓ do registro da execução de uma não conformidade decidida `DEVOLVER` — nunca deste
// formulário, que é por isso que ele está em `TIPOS_DEDICADOS` no servidor. Mas o LIVRO precisa
// do rótulo e da opção de filtro, senão a coluna Tipo mostra `DEVOLUCAO_FORNECEDOR` cru e a
// devolução ao fornecedor fica não-localizável no filtro.
//
// `cls: 'saida'` e não `'devolucao'`: DEVOLUCAO é a devolução AO estoque (material volta);
// esta TIRA material do galpão. A cor precisa dizer isso.
const TIPOS = TIPOS_DO_LIVRO;

// SUCATA e PERDA são saídas para o motor (stockService.tiposSaida): baixam do disponível,
// respeitam controle_lote e o guard de status do lote — mas ficam de fora da guarda de
// vencimento (tiposDescarte), que é exatamente o ponto delas. Precisam dos mesmos campos que
// SAIDA mostra: localização de origem e seleção de lote (nunca texto livre — mesma razão da
// SAIDA: motor não inventa lote numa saída).
//
// Etapa 7: esta constante governa AGORA SÓ A SÉRIE DA SAÍDA/PERDA (o seletor de séries a entregar/baixar
// e a validação de cardinalidade). Antes ela dirigia quatro coisas ao mesmo tempo — lote, origem,
// série e o rótulo "Disponível" —, por isso os conjuntos separados abaixo.
// ~~TRANSFERENCIA precisa de três delas mas NÃO da série (decisão 9 do design: o claim de série só
// existe para entrada e saída no motor; a transferência não tem caminho para mover o vínculo da série).~~
// Estava assim até a Etapa 265: a decisão 9 foi REVISTA (C76, B1624) — o servidor passou a exigir, na
// transferência de material com série, `serie_ids` (uma por unidade, do lote da transferência, EM_ESTOQUE
// ou BLOQUEADA), e cada série passa a constar na prateleira de destino. A transferência NÃO entra nesta
// constante (ela lê também as BLOQUEADAS e filtra o lote de outro jeito): tem o próprio bloco
// (`#mov-series-transferencia`, RN-265.06).
// Etapa 9, Task 5: SUCATA saiu dos quatro conjuntos abaixo — eles só governam o FORMULÁRIO
// (form.tipo nunca mais vale 'SUCATA', já que TIPOS_FORM não oferece mais a opção), e deixar o
// valor morto aqui sugeriria um caminho de tela que não existe mais. O livro (badges, tipoInfo)
// não usa nenhum destes conjuntos — continua lendo de TIPOS, que mantém SUCATA.
const TIPOS_SAIDA_LOTE = ['SAIDA', 'PERDA'];
const TIPOS_COM_LOTE_EXISTENTE = ['SAIDA', 'PERDA', 'TRANSFERENCIA'];
// Etapa 190 (RN-190.10, C450): a ajuda do campo "Validade do lote" da Entrada (frase congelada no plano).
const TEXTO_AJUDA_VALIDADE = 'Opcional. Se o lote já existe com validade, deixe em branco.';
const TIPOS_COM_ORIGEM = ['SAIDA', 'PERDA', 'TRANSFERENCIA'];
const TIPOS_COM_DESTINO = ['ENTRADA', 'TRANSFERENCIA'];

// Fix round 1 (review da Task 9): `elegivel`, que a API devolve por lote, e calculado SO a partir
// do lote (status === 'ATIVO' && (!vencido || vencimento_liberado)) — o servidor nao sabe qual
// tipo de movimento a tela esta montando. Isso e certo para SAIDA (consumo real precisa respeitar
// a guarda de vencimento), mas errado para SUCATA/PERDA: o motor as isenta da guarda de
// vencimento de proposito (stockService.js, tiposDescarte) para que material vencido possa ser
// descartado. Usar `elegivel` cru para os dois travava exatamente o caso que os tornou
// selecionaveis na Task 9 — lote vencido preso, sem lote_id, virando 400 (com controle_lote) ou
// pior, passando sem lote_id e deixando a linha do lote vencido intocada (sem controle_lote).
// Descarte continua respeitando STATUS (BLOQUEADO/REPROVADO nao saem por nenhum caminho sem
// passar pela mudanca de status primeiro) — so a checagem de vencimento e que nao se aplica.
//
// Etapa 7: TRANSFERENCIA aceita TODOS os lotes — nem status nem vencimento (decisão 8 do design).
// Mover um lote reprovado de prateleira é legítimo: é assim que ele vai parar na área de
// bloqueados. Oferecer só o lote elegível aqui contradiria o backend (que não checa nada no ramo
// TRANSFERENCIA) e esconderia do operador exatamente o lote que ele precisa mover.
// SUCATA saiu (Etapa 9, Task 5 — mesmo raciocínio do bloco de constantes acima): esta função só
// é chamada a partir do form.tipo do modal, que nunca mais vale 'SUCATA'.
const TIPOS_DESCARTE_LOTE = ['PERDA'];
const loteDisponivelParaTipo = (lote, tipo) => {
  if (tipo === 'TRANSFERENCIA') return true;
  return TIPOS_DESCARTE_LOTE.includes(tipo) ? lote.status === 'ATIVO' : lote.elegivel;
};

// Etapa 233 (D (232) 1, B1528): a série que ESTE tipo não pode baixar — a mesma régua do seletor de lote acima, pela situação do lote que a
// listagem de séries traz (B1523). Saída: o lote impedido (bloqueado, reprovado ou vencido sem liberação). Perda: só o status (o vencido
// sai por Perda). Só com `=== true` (resposta antiga ou valor torto: como antes). Fora da Saída e da Perda (o ajuste): nunca — o motor baixa
// série de qualquer lote no ajuste (B1529). Com o lote em branco a porta v2 confere o lote das séries pela mesma régua (B1527).
const serieImpedidaParaTipo = (serie, tipo) => {
  if (!serie || serie.lote_esta_impedido !== true || !TIPOS_SAIDA_LOTE.includes(tipo)) return false;
  return TIPOS_DESCARTE_LOTE.includes(tipo) ? serie.lote_status !== 'ATIVO' : true;
};
// Etapa 265 (RN-265.06, C76): a série que a lista mostra para o lote escolhido. Saída/Perda/Ajuste: lote em branco mostra todas (o
// servidor deriva o lote). Transferência: o servidor exige a série do lote da transferência — lote em branco, só as séries SEM lote.
const serieVisivelNoLote = (serie, tipo, loteId) => {
  if (tipo === 'TRANSFERENCIA') return loteId ? Number(serie.lote_id) === Number(loteId) : serie.lote_id == null;
  return !loteId || Number(serie.lote_id) === Number(loteId);
};
// B1530: a frase embaixo da lista, por tipo (literais congeladas no plano).
const FRASE_SERIES_IMPEDIDAS_SAIDA = {
  SAIDA: 'Séries de lote bloqueado, reprovado ou vencido vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries.',
  PERDA: 'Séries de lote bloqueado ou reprovado vêm apagadas: só saem depois que o lote for liberado na tela Lotes e Séries.',
};
// Etapa 234 (B1533): `fraseDoLoteDasSeries` — de qual lote as séries marcadas saem. Desde a 235 mora em `utils/loteDasSeries.js` (a
// janela de devolução ao cliente usa a mesma régua).

// Tipos que não podem ser estornados pelo botão do livro (espelha as recusas de
// stockService.cancelarMovimentacao no servidor — a lista aqui é só para não oferecer um botão
// que sempre volta 400):
//  - ESTORNO: estorno de estorno não existe;
//  - RESERVA/LIBERACAO_RESERVA: desfeitas pela tela de Reservas;
//  - QUARENTENA/LIBERACAO_INSPECAO/REPROVACAO_INSPECAO/DECISAO_INSPECAO: o retido pertence ao
//    item do recebimento, então rever uma decisão é pela tela de Inspeções, não pelo livro.
//  - AJUSTE_INVENTARIO (Etapa 10, RN-10): representa uma contagem física homologada; desfazer
//    por engano sem reabrir a conferência original apagaria o rastro de que a contagem
//    aconteceu — o caminho de correção é uma conferência nova, não o botão de estorno do livro.
const TIPOS_SEM_ESTORNO = [
  'RESERVA', 'LIBERACAO_RESERVA',
  'QUARENTENA', 'LIBERACAO_INSPECAO', 'REPROVACAO_INSPECAO', 'DECISAO_INSPECAO',
  'AJUSTE_INVENTARIO',
  // Etapa 45: o servidor recusa o estorno deste tipo SEMPRE, casando por tipo — o material
  // voltaria bloqueado com o documento da não conformidade dizendo que foi devolvido. Botão que
  // erra sempre é armadilha, não gate: mesmo princípio do cabeçalho deste arquivo, da Etapa 5.
  // (O DESBLOQUEIO por não conformidade da Etapa 44 NÃO cabe aqui: lá a recusa casa por MOTIVO, e
  // o desbloqueio avulso continua estornável. Fica declarado em G73.)
  'DEVOLUCAO_FORNECEDOR',
];
const podeEstornar = (m) => !m.cancelado && m.tipo !== 'ESTORNO' && !TIPOS_SEM_ESTORNO.includes(m.tipo);

const MovimentacoesAlmoxarifado = () => {
  const { bloquearSeNaoPode } = useAlmoxPermissoes();
  const location = useLocation();
  const navigate = useNavigate();
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [materiais, setMateriais] = useState([]);
  const [loading, setLoading] = useState(true);
  // Etapa 161 (RN-161.02, C396): a abertura e a troca de filtro disparam pedidos que podem se cruzar — so o ultimo mexe na lista
  const novoPedidoLista = useUltimoPedido();
  const [tipoFilter, setTipoFilter] = useState('');
  // Etapa 377 (RN-377.01/.02, B1862): o material pelo codigo ou nome, a OS da lista e o periodo — filtrados no servidor, antes do limite
  const [osFilter, setOsFilter] = useState('');
  const filtrosLista = useFiltrosDaLista();
  const paramsLista = filtrosLista.params;
  const chaveLista = JSON.stringify(paramsLista);
  const [showModal, setShowModal] = useState(false);
  const [centrosCusto, setCentrosCusto] = useState([]);
  const [ordensServico, setOrdensServico] = useState([]);
  const [projetos, setProjetos] = useState([]);
  const [erroProjetos, setErroProjetos] = useState(null);
  const [localizacoes, setLocalizacoes] = useState([]);
  const [estornoTarget, setEstornoTarget] = useState(null);
  const [estornoMotivo, setEstornoMotivo] = useState('');
  const [estornoSaving, setEstornoSaving] = useState(false);
  // Etapa 344 (RN-344.07): o motivo da lista no estorno — os motivos do cadastro que servem a ESTORNO, a escolha ('' / 'OUTRO' / id) e
  // o complemento. Lista vazia ou busca que falha = só o texto livre de antes. O ref guarda o texto para a resposta que chega depois de
  // o usuário já ter digitado (vira "Outro", como a RN-341.07), e o contador descarta a resposta de uma janela já fechada/reaberta.
  const [estornoMotivos, setEstornoMotivos] = useState([]);
  const [estornoEscolha, setEstornoEscolha] = useState('');
  const [estornoCompl, setEstornoCompl] = useState('');
  const estornoTextoRef = useRef('');
  const estornoBuscaRef = useRef(0);
  // Etapa 360 (RN-360.06, B1782): a busca da lista chegou (mesmo vazia)? Só então a lista vazia trava o estorno marcado como obrigatório;
  // a busca que falha deixa o texto de antes e o servidor decide (B1725).
  const [estornoListaOk, setEstornoListaOk] = useState(false);
  const [extratoMaterialId, setExtratoMaterialId] = useState(null);
  const [lotes, setLotes] = useState([]);
  const [retalhosDisponiveis, setRetalhosDisponiveis] = useState([]);

  const [form, setForm] = useState({
    material_id: '',
    tipo: 'ENTRADA',
    quantidade: '',
    motivo: '',
    motivo_escolha: '',
    motivo_complemento: '',
    referencia: '',
    observacoes: '',
    os_id: '',
    projeto_id: '',
    centro_custo_id: '',
    localizacao_origem_id: '',
    localizacao_destino_id: '',
    codigo_lido_origem: '',
    codigo_lido_destino: '',
    lote: '',
    lote_id: '',
    data_validade: '',
    custo_unitario: '',
    emergencial: false,
    series: '',
    serie_ids: []
  });
  const [saving, setSaving] = useState(false);
  const [seriesDisponiveis, setSeriesDisponiveis] = useState([]);
  const [seriePrefixo, setSeriePrefixo] = useState('');
  const [serieInicio, setSerieInicio] = useState('');

  // Helper puro: uma série por linha, sem vazias — molde para o textarea de entrada e para o
  // payload.series (mesmo formato que o gerador de sequência produz).
  const linhasSerie = (txt) => String(txt || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  // Movido para antes dos efeitos (era calculado só antes do JSX): o efeito que busca séries
  // depende de `selectedMaterial?.controle_serie`, e um `const` referenciado no array de
  // dependências do useEffect é avaliado durante o render, não dentro do efeito — precisa já
  // estar declarado neste ponto do corpo do componente (TDZ), senão quebra o build.
  const selectedMaterial = materiais.find(m => m.id === parseInt(form.material_id));

  // Etapa 8, Task 9: o livro mistura material nosso e de cliente porque o motor é o mesmo — e
  // "SAIDA 10 PC de Chapa 3mm" não diz de quem era a chapa. `GET /almoxarifado/movimentacoes`
  // não traz o dono (o SELECT lista as colunas de `ma` uma a uma), então a propriedade é
  // resolvida pelo catálogo que esta tela já carregou para o seletor de material. Se um dia a
  // linha do livro passar a trazer o dono, ele tem precedência: o dado da própria linha é o que
  // vale, o catálogo é só o suprimento.
  const materiaisPorId = useMemo(
    () => new Map((materiais || []).map((m) => [m.id, m])),
    [materiais]
  );
  const donoDaMovimentacao = (mov) => (
    mov.proprietario_cliente_id === null || mov.proprietario_cliente_id === undefined
      ? materiaisPorId.get(mov.material_id)
      : mov
  );

  useEffect(() => {
    loadMateriais();
    loadMovimentacoes();
    loadVinculos();
  }, []);

  useEffect(() => {
    if (location.pathname.endsWith('/novo')) {
      setShowModal(true);
    }
    const params = new URLSearchParams(location.search);
    const matId = params.get('material_id');
    if (matId) {
      setForm(f => ({ ...f, material_id: matId }));
      setShowModal(true);
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const t = setTimeout(loadMovimentacoes, 300);
    return () => clearTimeout(t);
  }, [tipoFilter, osFilter, chaveLista]);

  // Lote só é escolhido (não digitado) numa saída do formulário (SAIDA/PERDA — SUCATA saiu na
  // Etapa 9 Task 5) ou numa TRANSFERENCIA — é onde o motor decide de qual lote consumir/mover, e
  // a lista já vem em ordem FEFO com `elegivel` calculado no servidor.
  useEffect(() => {
    if (!form.material_id || !TIPOS_COM_LOTE_EXISTENTE.includes(form.tipo)) { setLotes([]); return; }
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${form.material_id}/lotes?com_saldo=1`)
      .then((res) => {
        if (cancelado) return;
        const lista = res.data || [];
        setLotes(lista);
        // FEFO e SUGESTAO: pre-seleciona o primeiro disponivel PARA ESTE TIPO (a API ja devolve em
        // ordem) e deixa o operador trocar. Impor no motor travaria quem tem motivo para pegar
        // outro lote. `form.tipo` aqui e o mesmo valor que disparou este efeito (dependencia do
        // useEffect) — nao muda por baixo entre o disparo e o resolve da promise.
        const sugerido = lista.find((l) => loteDisponivelParaTipo(l, form.tipo));
        setForm((f) => ({ ...f, lote_id: sugerido ? String(sugerido.id) : '' }));
      })
      .catch(() => { if (!cancelado) setLotes([]); });
    return () => { cancelado = true; };
  }, [form.material_id, form.tipo]);

  // Etapa 53: sugestão de localização numa ENTRADA. Só oferece — nada é preenchido sozinho, e o
  // motor decide. Mesmo molde do efeito de lotes (guarda `cancelado`). Na troca de material as
  // sugestões são zeradas NA HORA (sem isso, os botões do material anterior ficavam clicáveis
  // durante o carregamento), e o destino é limpo SÓ se veio de uma sugestão — o escolhido à mão
  // continua (Fase 2 da etapa).
  const [sugestaoLoc, setSugestaoLoc] = useState(null);
  const destinoDeSugestao = useRef(false);
  useEffect(() => {
    setSugestaoLoc(null);
    if (destinoDeSugestao.current) {
      destinoDeSugestao.current = false;
      setForm((f) => ({ ...f, localizacao_destino_id: '' }));
    }
    if (!form.material_id || form.tipo !== 'ENTRADA') return undefined;
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${form.material_id}/sugestao-localizacao`)
      .then((res) => { if (!cancelado) setSugestaoLoc(res.data || null); })
      .catch(() => { if (!cancelado) setSugestaoLoc(null); });
    return () => { cancelado = true; };
  }, [form.material_id, form.tipo]);

  // Etapa 68 (RN-04): aviso de ÁREA ESPECIAL do destino escolhido. A frase é do servidor (uma
  // definição só, stockService.avisoAreaEspecial) e vai LITERAL para a tela. Só avisa: o motor não
  // recusa por área (D1), então o envio nunca é bloqueado. Mesmo molde da sugestão: zera NA HORA
  // em qualquer troca (o aviso do destino velho não fica na tela do novo) e a guarda `cancelado`
  // descarta a resposta atrasada. Falha da rota = sem aviso (falha aberta, como minhas-permissoes).
  const [avisoArea, setAvisoArea] = useState(null);
  useEffect(() => {
    setAvisoArea(null);
    if (!TIPOS_COM_DESTINO.includes(form.tipo) || !form.localizacao_destino_id || !form.material_id) return undefined;
    let cancelado = false;
    api.get(`/almoxarifado/localizacoes/${encodeURIComponent(form.localizacao_destino_id)}/aviso-area?material_id=${encodeURIComponent(form.material_id)}`)
      .then((res) => { if (!cancelado) setAvisoArea(typeof res.data?.aviso === 'string' && res.data.aviso ? res.data.aviso : null); })
      .catch(() => { if (!cancelado) setAvisoArea(null); });
    return () => { cancelado = true; };
  }, [form.tipo, form.localizacao_destino_id, form.material_id]);

  // Série, como lote, só é escolhida (não digitada) numa saída — molde exato do efeito de lotes
  // acima, mesma guarda `cancelado`. Só busca quando o material exige controle de série; senão
  // a lista fica vazia e o bloco de checkboxes nem aparece no JSX.
  //
  // Etapa 62 (RN-03): no AJUSTE de material com série a tela precisa também das BLOQUEADAS — as
  // "presentes" do motor são EM_ESTOQUE + BLOQUEADA (seriesService.contarPresentes), e é contra
  // elas que o novo total é comparado. Só as EM_ESTOQUE entram na lista de baixa (o motor só
  // baixa EM_ESTOQUE). `seriesAjusteCarregadas` trava o Confirmar até as duas listas chegarem:
  // com P ainda desconhecido (0), o contador pediria séries novas que o servidor recusaria.
  const [seriesBloqueadasAjuste, setSeriesBloqueadasAjuste] = useState([]);
  const [seriesAjusteCarregadas, setSeriesAjusteCarregadas] = useState(false);
  // Review da Etapa 62: se uma das duas buscas falha, a tela diz isso e segue travada (falha
  // fechada) — antes ficava em "Carregando..." para sempre. `recargaSeriesAjuste` refaz as buscas
  // (botão "Tentar de novo" e depois de o servidor recusar o POST do ajuste, que pode ter sido
  // "as séries do material mudaram durante o ajuste").
  const [seriesAjusteErro, setSeriesAjusteErro] = useState(false);
  const [recargaSeriesAjuste, setRecargaSeriesAjuste] = useState(0);
  // Etapa 246 (Fase 5, achado 1): o material e o tipo da Saída/Perda cuja recusa pediu a releitura das séries (null fora disso).
  const releituraAposRecusa = useRef(null);
  const ajusteComSerie = selectedMaterial?.controle_serie === 1 && form.tipo === 'AJUSTE';
  useEffect(() => {
    setSeriesBloqueadasAjuste([]);
    setSeriesAjusteCarregadas(false);
    setSeriesAjusteErro(false);
    const buscaSaida = TIPOS_SAIDA_LOTE.includes(form.tipo) || form.tipo === 'AJUSTE' || form.tipo === 'TRANSFERENCIA';
    if (!form.material_id || !buscaSaida || !selectedMaterial?.controle_serie) {
      setSeriesDisponiveis([]);
      return;
    }
    let cancelado = false;
    // Etapa 265 (RN-265.06, C76): a transferência move as presentes — EM_ESTOQUE e BLOQUEADA, numa lista só. A releitura
    // pedida pela recusa que falha mantém a lista (a regra da 246 para a Saída).
    if (form.tipo === 'TRANSFERENCIA') {
      Promise.all([
        api.get(`/almoxarifado/materiais/${form.material_id}/series?status=EM_ESTOQUE`),
        api.get(`/almoxarifado/materiais/${form.material_id}/series?status=BLOQUEADA`),
      ])
        .then(([emEstoque, bloqueadas]) => {
          if (cancelado) return;
          setSeriesDisponiveis([...(emEstoque.data || []), ...(bloqueadas.data || [])]);
        })
        .catch(() => {
          if (cancelado) return;
          if (releituraAposRecusa.current === `${form.material_id}|${form.tipo}`) return;
          setSeriesDisponiveis([]);
        })
        .finally(() => { if (!cancelado) releituraAposRecusa.current = null; });
      return () => { cancelado = true; };
    }
    if (form.tipo === 'AJUSTE') {
      setSeriesDisponiveis([]);
      Promise.all([
        api.get(`/almoxarifado/materiais/${form.material_id}/series?status=EM_ESTOQUE`),
        api.get(`/almoxarifado/materiais/${form.material_id}/series?status=BLOQUEADA`),
      ])
        .then(([emEstoque, bloqueadas]) => {
          if (cancelado) return;
          setSeriesDisponiveis(emEstoque.data || []);
          setSeriesBloqueadasAjuste(bloqueadas.data || []);
          setSeriesAjusteCarregadas(true);
        })
        .catch(() => {
          if (cancelado) return;
          setSeriesDisponiveis([]);
          setSeriesBloqueadasAjuste([]);
          setSeriesAjusteErro(true);
        });
      return () => { cancelado = true; };
    }
    api.get(`/almoxarifado/materiais/${form.material_id}/series?status=EM_ESTOQUE`)
      .then((res) => {
        if (cancelado) return;
        setSeriesDisponiveis(res.data || []);
      })
      // Etapa 246 (Fase 5, achado 1): a releitura pedida por uma recusa (do mesmo material e tipo) que falha mantém a lista que estava
      // na tela — limpar dizia "Nenhuma série disponível em estoque." e apagava a marcação depois de uma queda de rede. Fora disso, a
      // regra de antes: a busca que falha limpa a lista.
      .catch(() => {
        if (cancelado) return;
        if (releituraAposRecusa.current === `${form.material_id}|${form.tipo}`) return;
        setSeriesDisponiveis([]);
      })
      .finally(() => { if (!cancelado) releituraAposRecusa.current = null; });
    return () => { cancelado = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.material_id, form.tipo, selectedMaterial?.controle_serie, recargaSeriesAjuste]);

  // Etapa 62 (RN-03): o AJUSTE define o NOVO total; as séries que entram ou saem são a diferença
  // `novo − presentes` (a mesma conta do motor). Inteiro obrigatório: série é unidade.
  // Review: total 0 NÃO é aceito — o schema só admite AJUSTE 0 com endereço, e o ajuste de
  // material com série não aceita endereço; o servidor recusaria. Para zerar, ajuste negativo.
  const ajusteSerieInfo = (() => {
    if (!ajusteComSerie) return null;
    const txt = String(form.quantidade ?? '').trim();
    const inteiro = /^\d+$/.test(txt);
    const zero = inteiro && Number(txt) === 0;
    const presentes = seriesDisponiveis.length + seriesBloqueadasAjuste.length;
    const diferenca = inteiro && !zero ? Number(txt) - presentes : 0;
    const informadas = diferenca > 0 ? linhasSerie(form.series).length
      : diferenca < 0 ? form.serie_ids.length : 0;
    const ok = seriesAjusteCarregadas && inteiro && !zero && informadas === Math.abs(diferenca);
    return { inteiro, zero, presentes, diferenca, informadas, ok };
  })();

  // Fix round 1 (review da Task 8): o JSX de checkboxes filtra por `form.lote_id`, mas isso só
  // esconde a série visualmente — o id continua em `form.serie_ids` até algo limpar. Sem este
  // efeito, marcar a série 501 (lote 5) e trocar o seletor de lote para 8 deixava a 501
  // escondida da lista MAS ainda no payload: `{lote_id: 8, serie_ids: [501]}`, uma série de um
  // lote com o lote_id de outro. A validação de cardinalidade (contagem) não pega isso porque a
  // contagem não muda — só o conteúdo fica errado. Sincroniza `serie_ids` com o que está
  // realmente visível sempre que o lote selecionado ou a lista de séries disponíveis mudar. O
  // `every` evita um `setForm` (e portanto um re-render) quando nada precisa ser removido —
  // sem essa guarda o efeito rodaria de novo a cada render mesmo sem mudança real.
  // Etapa 233 (B1528): também tira a série que o tipo não pode baixar (apagada na lista) — por isso `form.tipo` nas dependências: a
  // vencida marcada na Perda sai ao trocar para Saída. No ajuste `serieImpedidaParaTipo` é sempre falso (a marcada continua).
  // Etapa 265 (RN-265.06): na transferência o lote em branco mostra só as séries SEM lote (`serieVisivelNoLote`).
  useEffect(() => {
    const visiveisIds = new Set(
      seriesDisponiveis
        .filter((s) => serieVisivelNoLote(s, form.tipo, form.lote_id))
        .filter((s) => !serieImpedidaParaTipo(s, form.tipo))
        .map((s) => s.id)
    );
    setForm((f) => (
      f.serie_ids.every((id) => visiveisIds.has(id))
        ? f
        : { ...f, serie_ids: f.serie_ids.filter((id) => visiveisIds.has(id)) }
    ));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.lote_id, form.tipo, seriesDisponiveis]);

  // Etapa 9, Task 8: hint de retalho na SAÍDA. `GET /materiais/:id/retalhos-disponiveis` (Task 4)
  // já filtra DISPONIVEL + reutilizavel + saldo do material-retalho > 0 — a tela só conta o que
  // veio. NÃO BLOQUEIA a submissão: é sugestão ("considere usá-los"), não regra — o operador pode
  // ter motivo legítimo para consumir do estoque principal mesmo com retalho parado (ex.: o
  // retalho não serve para a peça). Só em SAIDA (não em PERDA/TRANSFERENCIA/AJUSTE): é a saída de
  // consumo real que compete com o retalho por uso, as outras não.
  useEffect(() => {
    if (!form.material_id || form.tipo !== 'SAIDA') { setRetalhosDisponiveis([]); return undefined; }
    let cancelado = false;
    api.get(`/almoxarifado/materiais/${form.material_id}/retalhos-disponiveis`)
      .then((res) => { if (!cancelado) setRetalhosDisponiveis(res.data || []); })
      .catch(() => { if (!cancelado) setRetalhosDisponiveis([]); });
    return () => { cancelado = true; };
  }, [form.material_id, form.tipo]);

  // Etapa 66 (RN-09): motivos do cadastro que servem ao tipo escolhido. O servidor já devolve só
  // os ATIVOS daquele tipo (`?tipo=`). Lista vazia — nenhum cadastrado, ou a busca falhou — deixa
  // só o campo de texto de antes: a busca nunca trava a movimentação (o motivo continua podendo
  // ser digitado, e quem decide é o servidor).
  // `motivo_escolha`: '' (nada), 'OUTRO' (texto livre) ou o id do cadastro como string (valor do
  // <select>); o payload converte com Number().
  const [motivosDoTipo, setMotivosDoTipo] = useState([]);
  const [motivosErro, setMotivosErro] = useState(false);
  // Etapa 343 (B1725): a lista vazia "carregando" e a lista vazia "chegou vazia" eram o mesmo estado; o aviso de tipo obrigatorio sem
  // motivo ativo so aparece depois da resposta.
  const [motivosCarregados, setMotivosCarregados] = useState(false);
  useEffect(() => {
    setMotivosDoTipo([]);
    setMotivosErro(false);
    setMotivosCarregados(false);
    if (!showModal || !form.tipo) return undefined;
    let cancelado = false;
    api.get(`/almoxarifado/motivos-movimentacao?tipo=${encodeURIComponent(form.tipo)}`)
      .then((res) => {
        if (cancelado) return;
        const lista = Array.isArray(res?.data) ? res.data : [];
        setMotivosDoTipo(lista);
        setMotivosCarregados(true);
        setForm((f) => {
          // Escolha de cadastro que não veio na lista nova (não serve ao tipo, ou foi desativado
          // entre uma busca e outra) é limpa: o select não pode mostrar uma coisa e o payload
          // mandar outra.
          if (f.motivo_escolha && f.motivo_escolha !== 'OUTRO'
            && !lista.some((m) => String(m.id) === f.motivo_escolha)) {
            return { ...f, motivo_escolha: '', motivo_complemento: '' };
          }
          // Texto já digitado no campo livre (antes de a lista chegar, ou num tipo sem cadastro)
          // continua visível: vira "Outro" em vez de sumir atrás do select e ir escondido no body.
          if (lista.length > 0 && !f.motivo_escolha && f.motivo) return { ...f, motivo_escolha: 'OUTRO' };
          return f;
        });
      })
      .catch(() => {
        if (cancelado) return;
        setMotivosDoTipo([]);
        // Fase 5 (M3): a escolha do cadastro feita no tipo anterior ficava no estado sem select
        // para mostrá-la — a tela exibia o campo de texto vazio e o payload ia sem motivo nenhum.
        // Limpa, e o aviso abaixo do campo diz por que o select sumiu.
        setMotivosErro(true);
        setForm((f) => (f.motivo_escolha && f.motivo_escolha !== 'OUTRO'
          ? { ...f, motivo_escolha: '', motivo_complemento: '' } : f));
      });
    return () => { cancelado = true; };
  }, [form.tipo, showModal]);

  const motivoEscolhidoDoCadastro = () => (
    form.motivo_escolha && form.motivo_escolha !== 'OUTRO'
      ? motivosDoTipo.find((m) => String(m.id) === form.motivo_escolha) || null
      : null
  );

  // Etapa 343 (RN-343.01 a .03): no tipo marcado em "Escolha da lista obrigatoria" o select nao oferece "Outro (digitar)"; o texto digitado
  // antes de a lista (ou a configuracao) chegar e apagado (B1726) — nao vira "Outro" nem vai escondido no envio. Marcado sem motivo ativo
  // (a lista CHEGOU vazia) trava o Registrar; a busca que falha nao trava (B1725).
  const tiposObrigatorios = useTiposObrigatorios(showModal);
  const motivoObrigatorio = !!form.tipo && tiposObrigatorios.includes(form.tipo);
  const obrigatorioSemMotivo = motivoObrigatorio && motivosCarregados && motivosDoTipo.length === 0;
  useEffect(() => {
    if (!motivoObrigatorio || motivosDoTipo.length === 0) return;
    setForm((f) => (f.motivo_escolha === 'OUTRO' || (!f.motivo_escolha && f.motivo)
      ? { ...f, motivo_escolha: '', motivo: '' } : f));
  }, [motivoObrigatorio, motivosDoTipo]);

  const loadMateriais = async () => {
    try {
      const res = await api.get('/almoxarifado/materiais');
      setMateriais(res.data);
    } catch { /* silently fail */ }
  };

  const loadVinculos = async () => {
    const [cc, os, proj, locs] = await Promise.all([
      api.get('/almoxarifado/centros-custo').catch(() => ({ data: [] })),
      api.get('/almoxarifado/aux/ordens-servico').catch(() => ({ data: [] })),
      // Etapa 156 (RN-156.02, C366): a recusa da lista de projetos (de fora do modulo) fica guardada e o seletor diz o motivo.
      api.get('/projetos').then((r) => ({ data: r.data, erro: null }), (erro) => ({ data: [], erro })),
      api.get('/almoxarifado/localizacoes').catch(() => ({ data: [] })),
    ]);
    setCentrosCusto(cc.data || []);
    setOrdensServico(os.data || []);
    setProjetos(proj.data || []);
    setErroProjetos(proj.erro);
    setLocalizacoes(locs.data || []);
  };

  const loadMovimentacoes = async () => {
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    try {
      if (!paramsLista) { setLoading(false); return; } // periodo invertido: fica a lista do ultimo filtro valido, com o aviso
      const params = { limit: LIMITE_DA_LISTA, ...paramsLista };
      if (tipoFilter) params.tipo = tipoFilter;
      if (osFilter) params.os_id = osFilter;
      const res = await api.get('/almoxarifado/movimentacoes', { params });
      if (!ehUltimo()) return;
      setMovimentacoes(res.data);
    } catch {
      if (!ehUltimo()) return;
      toast.error('Erro ao carregar movimentações');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  };

  const openModal = () => {
    setForm({
      material_id: '', tipo: 'ENTRADA', quantidade: '', motivo: '', motivo_escolha: '', motivo_complemento: '',
      referencia: '', observacoes: '',
      os_id: '', projeto_id: '', centro_custo_id: '', localizacao_origem_id: '', localizacao_destino_id: '',
      codigo_lido_origem: '', codigo_lido_destino: '',
      lote: '', lote_id: '', data_validade: '', custo_unitario: '', emergencial: false,
      series: '', serie_ids: []
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Etapa 62: no ajuste com série o novo total é inteiro > 0 (o servidor recusa AJUSTE 0 sem
    // endereço, e este ajuste não tem endereço) e as séries informadas batem com a diferença.
    if (ajusteSerieInfo) {
      if (!form.material_id || !ajusteSerieInfo.ok) {
        toast.error(ajusteSerieInfo.zero
          ? 'Para zerar, use Ajuste negativo com as séries.'
          : 'Material com série: informe um total inteiro e exatamente as séries da diferença');
        return;
      }
    } else if (!form.material_id || !form.quantidade || parseFloat(form.quantidade) <= 0) {
      toast.error('Selecione o material e informe a quantidade');
      return;
    }
    // Etapa 343 (RN-343.03/.04, B1726): o tipo obrigatorio sem motivo da lista para aqui, com a literal que o servidor daria.
    if (obrigatorioSemMotivo) {
      toast.error(mensagemMotivoObrigatorio.semMotivo(form.tipo));
      return;
    }
    if (motivoObrigatorio && motivosDoTipo.length > 0 && !motivoEscolhidoDoCadastro()) {
      toast.error(mensagemMotivoObrigatorio.exige(form.tipo));
      return;
    }
    // Cardinalidade de série: o servidor é a autoridade (esta checagem não a substitui, só
    // evita ida a ele quando o resultado já é sabido — cada linha/checkbox precisa virar uma
    // série, nem a mais nem a menos).
    if (selectedMaterial?.controle_serie === 1) {
      if (form.tipo === 'ENTRADA' && linhasSerie(form.series).length !== Number(form.quantidade)) {
        toast.error('A quantidade de números de série informados precisa ser igual à quantidade');
        return;
      }
      if ((TIPOS_SAIDA_LOTE.includes(form.tipo) || form.tipo === 'TRANSFERENCIA') && form.serie_ids.length !== Number(form.quantidade)) {
        toast.error('Selecione exatamente a quantidade de séries informada');
        return;
      }
      // Etapa 234 (B1533): séries de lotes diferentes com o lote em branco — o servidor recusaria (B1532); a tela para antes.
      const loteDaSaida = TIPOS_SAIDA_LOTE.includes(form.tipo) && !form.lote_id && selectedMaterial?.controle_lote !== 1
        ? fraseDoLoteDasSeries(seriesDisponiveis, form.serie_ids) : null;
      if (loteDaSaida?.mistura) {
        toast.error(loteDaSaida.texto);
        return;
      }
    }
    setSaving(true);
    try {
      // Payload v2: só envia campos preenchidos — ids vazios não viram 0/NaN no body.
      const payload = {
        material_id: Number(form.material_id),
        tipo: form.tipo,
        quantidade: parseFloat(form.quantidade),
      };
      // Etapa 66 (RN-09): motivo do cadastro → `motivo_id` numérico e SEM `motivo` (o servidor
      // recusa os dois juntos); o complemento opcional vai em `justificativa` e o servidor grava
      // "Nome — complemento". Sem motivo do cadastro ("Outro" ou tipo sem cadastro) → o payload
      // de antes, idêntico.
      const motivoCadastro = motivoEscolhidoDoCadastro();
      if (motivoCadastro) {
        payload.motivo_id = Number(motivoCadastro.id);
        const compl = form.motivo_complemento.trim();
        if (compl) payload.justificativa = compl;
      } else if (form.motivo) {
        payload.motivo = form.motivo;
        payload.justificativa = form.motivo;
      }
      if (form.referencia) payload.referencia = form.referencia;
      if (form.observacoes) payload.observacoes = form.observacoes;
      if (form.os_id) payload.os_id = Number(form.os_id);
      if (form.projeto_id) payload.projeto_id = Number(form.projeto_id);
      if (form.centro_custo_id) payload.centro_custo_id = Number(form.centro_custo_id);
      // Localização/lote só valem para o tipo que os exibe no form — evita que um valor
      // "grudado" de uma seleção anterior (ex.: destino escolhido em ENTRADA, depois
      // trocado para AJUSTE) vaze para um tipo onde o campo nem aparece na tela.
      if (TIPOS_COM_ORIGEM.includes(form.tipo) && form.localizacao_origem_id) payload.localizacao_origem_id = Number(form.localizacao_origem_id);
      if (TIPOS_COM_DESTINO.includes(form.tipo) && form.localizacao_destino_id) payload.localizacao_destino_id = Number(form.localizacao_destino_id);
      // Etapa 56 (RN-03/04): confirmação do endereço por leitura — opcional, e só para o papel que o
      // tipo exibe. Aceita o código puro ou a URL da etiqueta (extrai `codigo`); vazio não vai no body
      // (ausente = comportamento de antes). Quem compara e recusa é o servidor.
      const lidoOrigem = TIPOS_COM_ORIGEM.includes(form.tipo) ? extrairCodigoLido(form.codigo_lido_origem) : '';
      const lidoDestino = TIPOS_COM_DESTINO.includes(form.tipo) ? extrairCodigoLido(form.codigo_lido_destino) : '';
      if (lidoOrigem) payload.codigo_lido_origem = lidoOrigem;
      if (lidoDestino) payload.codigo_lido_destino = lidoDestino;
      // Entrada: lote nasce aqui, texto livre. Saída do formulário (SAIDA/PERDA): lote é
      // escolhido de um já existente (lote_id), nunca digitado — evita saída registrada contra um
      // lote que não existe.
      if (form.tipo === 'ENTRADA' && form.lote) payload.lote = form.lote;
      // Etapa 190 (RN-190.10): a validade só vai com Entrada + lote + data — sem data, a chave não vai (nem '').
      if (form.tipo === 'ENTRADA' && form.lote && form.data_validade) payload.data_validade = form.data_validade;
      if (TIPOS_COM_LOTE_EXISTENTE.includes(form.tipo) && form.lote_id) payload.lote_id = Number(form.lote_id);
      // Série: mesma regra "só envia campo que o tipo exibe" — entrada manda a lista de texto
      // (series), saída manda os ids escolhidos (serie_ids). Igual ao lote, nasce na entrada e é
      // escolhida na saída.
      if (selectedMaterial?.controle_serie === 1 && form.tipo === 'ENTRADA') payload.series = linhasSerie(form.series);
      if (selectedMaterial?.controle_serie === 1 && TIPOS_SAIDA_LOTE.includes(form.tipo)) payload.serie_ids = form.serie_ids;
      // Etapa 265 (RN-265.06, C76): a transferência de material com série leva as séries que mudam de prateleira.
      if (selectedMaterial?.controle_serie === 1 && form.tipo === 'TRANSFERENCIA') payload.serie_ids = form.serie_ids.map(Number);
      // Etapa 62 (RN-03): ajuste com série manda SÓ o lado da diferença — subir leva os números
      // novos, descer leva os ids das EM_ESTOQUE a baixar, zero não leva nada (o motor recusa).
      if (ajusteSerieInfo?.diferenca > 0) payload.series = linhasSerie(form.series);
      if (ajusteSerieInfo?.diferenca < 0) payload.serie_ids = form.serie_ids.map(Number);
      if (form.tipo === 'ENTRADA' && form.custo_unitario) {
        const custo = parseFloat(form.custo_unitario);
        if (!Number.isNaN(custo) && custo > 0) payload.custo_unitario = custo;
      }
      if (form.tipo === 'SAIDA' && form.emergencial) payload.emergencial = true;

      const resposta = await api.post('/almoxarifado/movimentacoes/v2', payload);
      toast.success('Movimentação registrada!');
      // Etapa 104 (RN-06): o ajuste com endereço que deixou o estoque abaixo do material separado na caixa de uma
      // requisição grava, e o servidor diz o que houve e os caminhos (`aviso_caixa`, texto dele, literal). Não fecha
      // sozinho: é o único lugar em que quem contou fica sabendo que a contagem bateu numa caixa.
      const avisoCaixa = resposta?.data?.aviso_caixa;
      if (typeof avisoCaixa === 'string' && avisoCaixa) toast.warn(avisoCaixa, { autoClose: false });
      // Etapa 128 (C209, RN-18): o ajuste com endereço que deixou o disponível negativo (reserva, bloqueio, inspeção ou terceiros
      // acima do estoque) — o texto do servidor, literal, depois do da caixa quando os dois vêm.
      const avisoRetencao = resposta?.data?.aviso_retencao;
      if (typeof avisoRetencao === 'string' && avisoRetencao) toast.warn(avisoRetencao, { autoClose: false });
      // Etapa 190 (RN-190.10): o lote preenchido, redefinido, vencido ou a validade que não gravou — o texto do servidor, literal.
      const avisoValidade = resposta?.data?.aviso_validade;
      if (typeof avisoValidade === 'string' && avisoValidade) toast.warn(avisoValidade, { autoClose: false });
      setShowModal(false);
      if (location.pathname.endsWith('/novo')) {
        navigate('/almoxarifado/movimentacoes', { replace: true });
      }
      loadMovimentacoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar movimentação');
      // Review da Etapa 62: a recusa pode ser "as séries do material mudaram durante o ajuste" —
      // a lista na tela está velha; recarrega as presentes para o operador escolher de novo.
      // Etapa 246 (C538, RN-246.03): a Saída/Perda com série também relê a lista — a recusa pode ser o lote bloqueado no meio ou a
      // série levada por outra pessoa; a série de lote impedido volta apagada e o efeito da 233 a desmarca, a levada some. Só a lista
      // de séries: reler os lotes refaria a sugestão FEFO e trocaria o lote escolhido.
      // Etapa 265 (RN-265.06): a transferência com série também (a série levada ou bloqueada por outra pessoa no meio).
      const saidaComSerie = selectedMaterial?.controle_serie === 1
        && (TIPOS_SAIDA_LOTE.includes(form.tipo) || form.tipo === 'TRANSFERENCIA');
      if (saidaComSerie) releituraAposRecusa.current = `${form.material_id}|${form.tipo}`;
      if (ajusteSerieInfo || saidaComSerie) setRecargaSeriesAjuste((n) => n + 1);
    } finally {
      setSaving(false);
    }
  };

  const abrirEstorno = (m) => {
    setEstornoTarget(m);
    setEstornoMotivo('');
    estornoTextoRef.current = '';
    setEstornoListaOk(false);
    setEstornoMotivos([]);
    setEstornoEscolha('');
    setEstornoCompl('');
    const busca = ++estornoBuscaRef.current;
    api.get('/almoxarifado/motivos-movimentacao?tipo=ESTORNO')
      .then((res) => {
        if (busca !== estornoBuscaRef.current) return;
        const lista = Array.isArray(res?.data) ? res.data : [];
        setEstornoMotivos(lista);
        setEstornoListaOk(true);
        if (lista.length && estornoTextoRef.current.trim()) setEstornoEscolha('OUTRO');
      })
      .catch(() => { if (busca === estornoBuscaRef.current) setEstornoMotivos([]); });
  };

  // Etapa 360 (RN-360.06, B1782): com ESTORNO marcado na escolha da lista obrigatória, sem "Outro (digitar)" — o "Outro" que a busca
  // pôs por causa de um texto já digitado vira "Selecionar motivo..." (B1726) — e a lista que chegou vazia trava com a frase do servidor.
  const tiposObrigEstorno = useTiposObrigatorios(!!estornoTarget);
  const estornoObrigatorio = tiposObrigEstorno.includes('ESTORNO');
  const estornoPelaLista = estornoMotivos.length > 0;
  const estornoSemMotivoAtivo = estornoObrigatorio && estornoListaOk && !estornoPelaLista;
  const estornoEscolhaEfetiva = estornoObrigatorio && estornoEscolha === 'OUTRO' ? '' : estornoEscolha;
  const estornoIdEscolhido = estornoPelaLista && estornoEscolhaEfetiva !== '' && estornoEscolhaEfetiva !== 'OUTRO' ? Number(estornoEscolhaEfetiva) : null;
  const estornoComTexto = estornoPelaLista ? estornoEscolhaEfetiva === 'OUTRO' : !estornoSemMotivoAtivo;
  const estornoPronto = estornoIdEscolhido ? true : (estornoComTexto && !!estornoMotivo.trim());

  // Etapa 71: o estorno da ENTRADA_COMPRA de uma nota contra pedido desconta a linha do pedido e
  // pode reabri-lo; o servidor devolve `pedido_compra` só quando um pedido foi tocado. Leitura
  // defensiva: roda depois do toast.success, e um TypeError aqui cairia no catch como toast.error
  // de um estorno que deu certo. Sem aviso em pedido cancelado/rejeitado (decisão do comprador,
  // o status não muda) nem quando o saldo a receber voltou a 0 (Fase 2 do plano).
  const avisarPedidoCompra = (pc) => {
    if (!pc || typeof pc !== 'object') return;
    const status = String(pc.status || '').toLowerCase();
    if (status === 'cancelado' || status === 'rejeitado') return;
    const saldo = Number(Number(pc.saldo_pendente).toFixed(6));
    if (!Number.isFinite(saldo) || saldo <= 0) return;
    const numero = pc.numero || `#${pc.id}`;
    if (pc.reaberto === true) {
      toast.info(`Pedido de compra ${numero} reaberto: faltam ${numeroPtBr(saldo)} para receber`);
    } else {
      toast.info(`Pedido de compra ${numero}: o saldo a receber voltou a ${numeroPtBr(saldo)}`);
    }
  };

  const confirmarEstorno = async () => {
    if (!estornoPronto) {
      if (estornoSemMotivoAtivo) { toast.error(mensagemMotivoObrigatorio.semMotivo('ESTORNO')); return; }
      if (estornoObrigatorio && estornoPelaLista) { toast.error(mensagemMotivoObrigatorio.exige('ESTORNO')); return; }
      toast.error('Informe o motivo do estorno');
      return;
    }
    // Etapa 344 (B1729): motivo da lista → { motivo_id, justificativa? } (o servidor recusa os dois juntos); senão o texto de antes.
    const corpo = estornoIdEscolhido
      ? { motivo_id: estornoIdEscolhido, ...(estornoCompl.trim() ? { justificativa: estornoCompl.trim() } : {}) }
      : { motivo: estornoMotivo.trim() };
    setEstornoSaving(true);
    try {
      const resp = await api.post(`/almoxarifado/movimentacoes/${estornoTarget.id}/cancelar`, corpo);
      toast.success('Movimentação estornada!');
      avisarPedidoCompra(resp?.data?.pedido_compra);
      setEstornoTarget(null);
      loadMovimentacoes();
    } catch (err) {
      // Servidor nega estorno para quem não tem o perfil ajustar_estoque (403) — mostramos
      // a mensagem dele em vez de esconder o botão por perfil (decisão desta etapa).
      toast.error(err.response?.data?.error || 'Erro ao estornar movimentação');
    } finally {
      setEstornoSaving(false);
    }
  };

  const tipoInfo = tipoDoMovimento; // Etapa 296 (RN-296.01): a lista do filtro + os nomes so de exibicao; desconhecido, como gravado

  // Vínculo estruturado da movimentação, na ordem OS > projeto > centro de custo
  // (mesma prioridade da regra de negócio em avaliarRegrasVinculo no servidor).
  const vinculoLabel = (m) => {
    if (m.os_id) return `OS #${m.os_id}`;
    if (m.projeto_id) {
      const p = projetos.find(pr => pr.id === m.projeto_id);
      return p ? p.nome : `Projeto #${m.projeto_id}`;
    }
    if (m.centro_custo_codigo) return m.centro_custo_codigo;
    return null;
  };

  // Etapa 161 (RN-161.06, C397): o created_at e UTC sem fuso — lido como UTC, mostrado na hora local (a lista e o modal de estorno)
  const formatDate = (d) => formatarInstanteDoBanco(d, {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1>Movimentações de Estoque</h1>
          <p>{movimentacoes.length} registro{movimentacoes.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={loadMovimentacoes}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
          <button className="btn-almox-primary"
            title="Registra entrada, saída, ajuste ou transferência de estoque (com vínculo de OS/projeto e localização)"
            onClick={(e) => { if (!bloquearSeNaoPode('movimentar', e)) return; openModal(); }}>
            <FiPlus size={14} /> Nova Movimentação
          </button>
        </div>
      </div>

      {/* Filtros */}
      <FiltrosDaLista f={filtrosLista} outrosAtivos={!!(tipoFilter || osFilter)} onLimpar={() => { setTipoFilter(''); setOsFilter(''); }}>
        <select className="almox-select" aria-label="Filtrar por tipo" value={tipoFilter} onChange={e => setTipoFilter(e.target.value)}>
          <option value="">Todos os tipos</option>
          {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        {/* Etapa 377 (RN-377.01): a OS so da lista (a mesma do formulario e da requisicao, Etapa 354) */}
        <select className="almox-select" aria-label="Filtrar por OS" value={osFilter} onChange={e => setOsFilter(e.target.value)}>
          <option value="">Todas as OS</option>
          {ordensServico.map(os => (
            <option key={os.id} value={os.id}>{os.numero_os || `OS #${os.id}`}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}</option>
          ))}
        </select>
      </FiltrosDaLista>
      {!loading && movimentacoes.length >= LIMITE_DA_LISTA && (
        <p className="almox-hint" data-testid="limite-da-lista" style={{ margin: '-12px 0 12px' }}>
          Mostrando as {LIMITE_DA_LISTA} movimentações mais recentes deste filtro. Para ver as anteriores, estreite o período ou escolha o material.
        </p>
      )}

      {/* Tabela */}
      <div className="almox-table-container">
        {loading ? <SkeletonTable rows={10} columns={10} /> : movimentacoes.length === 0 ? (
          <div className="almox-empty"><p>{filtrosLista.ativo || tipoFilter || osFilter ? 'Nenhuma movimentação com esses filtros.' : 'Nenhuma movimentação encontrada'}</p></div>
        ) : (
          <table className="almox-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Material</th>
                <th>Quantidade</th>
                <th>Saldo Anterior</th>
                <th>Saldo Posterior</th>
                <th>Motivo / Referência</th>
                <th>Vínculo</th>
                <th>Usuário</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {movimentacoes.map(m => {
                const t = tipoInfo(m.tipo);
                const vinculo = vinculoLabel(m);
                // O tipo sozinho não diz se o saldo subiu ou desceu: TRANSFERENCIA, BLOQUEIO,
                // DESBLOQUEIO, RESERVA e LIBERACAO_RESERVA não mexem no físico
                // (saldo_posterior === saldo_anterior), e um ESTORNO pode ir em qualquer
                // direção dependendo do que reverte. O sinal/cor/seta vêm do delta real.
                const delta = (m.saldo_posterior ?? 0) - (m.saldo_anterior ?? 0);
                const deltaColor = delta > 0 ? 'var(--gmp-success)' : delta < 0 ? 'var(--gmp-error)' : 'var(--gmp-text-light)';
                const DeltaArrow = delta > 0 ? FiArrowUp : delta < 0 ? FiArrowDown : null;
                return (
                  <tr key={m.id} style={{ opacity: m.cancelado ? 0.55 : 1 }}>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', whiteSpace: 'nowrap' }}>
                      {formatDate(m.created_at)}
                    </td>
                    <td>
                      <span className={`almox-badge almox-badge-${t.cls}`}>
                        {DeltaArrow ? <DeltaArrow size={10} /> : null}
                        {t.label}
                      </span>
                      {m.cancelado ? (
                        <span className="almox-badge almox-badge-cancelado" style={{ marginLeft: 6, marginTop: 4 }}>
                          ESTORNADA
                        </span>
                      ) : null}
                    </td>
                    <td>
                      <button type="button" className="almox-link-btn" onClick={() => setExtratoMaterialId(m.material_id)}>
                        {m.material_nome}
                      </button>
                      <SeloProprietario material={donoDaMovimentacao(m)} />
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{m.material_codigo}</div>
                    </td>
                    <td>
                      <span style={{
                        fontWeight: 700,
                        color: deltaColor,
                        fontSize: '0.9rem'
                      }}>
                        {delta === 0 ? `${numeroPtBr(quantidadeDoMovimento(m).numero)} ${m.unidade}` : `${delta > 0 ? '+' : '−'}${numeroPtBr(quantidadeDoMovimento(m).numero)} ${m.unidade}`}
                      </span>
                      {/* Etapa 261 (RN-261.05; B1615): de quais prateleiras a Saída e o Ajuste tiraram as peças — o registro do
                          servidor (`prateleiras`); sem registro, nada, como antes. */}
                      {Array.isArray(m.prateleiras) && m.prateleiras.length > 0 && (
                        <div data-testid="mov-prateleiras" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                          {`Saiu de: ${m.prateleiras.map((p) => `${p.padrao ? 'posição padrão' : (p.codigo || 'sem endereço')} ${
                            Number(p.quantidade).toLocaleString('pt-BR', { maximumFractionDigits: 6 })}`).join(' · ')}`}
                        </div>
                      )}
                    </td>
                    {/* Etapa 297 (D (296) 2, RN-297.04, B1701): quantidade e saldos com virgula na fracao, como o painel (numeroPtBr) */}
                    <td style={{ color: 'var(--gmp-text-light)' }}>{numeroPtBr(m.saldo_anterior)} {m.unidade}</td>
                    <td style={{ fontWeight: 600 }}>{numeroPtBr(m.saldo_posterior)} {m.unidade}</td>
                    <td>
                      {m.motivo && <div style={{ fontSize: '0.875rem' }}>{m.motivo}</div>}
                      {/* Etapa 66 (RN-08): bloqueio, inventário e estorno guardam o porquê em
                          `justificativa` — só o motivo aparecia. Igual ao motivo não repete. */}
                      {justificativaDiferente(m) && (
                        <div data-testid="mov-justificativa" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                          {justificativaDiferente(m)}
                        </div>
                      )}
                      {m.referencia && !vinculo && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>📋 {m.referencia}</div>
                      )}
                    </td>
                    <td>
                      {vinculo && <div style={{ fontSize: '0.8rem' }}>{vinculo}</div>}
                      {m.regularizacao_pendente === 1 && (
                        <span className="almox-badge almox-badge-baixo" style={{ marginTop: 4 }}>
                          PENDENTE REGULARIZAÇÃO
                        </span>
                      )}
                      {!vinculo && m.regularizacao_pendente !== 1 && (
                        <span style={{ color: 'var(--gmp-text-light)' }}>—</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>{m.usuario_nome}</td>
                    <td>
                      <div className="almox-actions">
                        {podeEstornar(m) ? (
                          <button className="almox-btn-icon danger"
                            title="Cria um lançamento reverso desta movimentação (exige perfil que pode ajustar estoque)"
                            onClick={(e) => { if (!bloquearSeNaoPode('ajustar_estoque', e)) return; abrirEstorno(m); }}>
                            <FiCornerUpLeft />
                          </button>
                        ) : (
                          <span style={{ color: 'var(--gmp-text-light)' }}>—</span>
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

      {/* Modal nova movimentação */}
      {showModal && (
        <div className="almox-modal-overlay" onClick={() => {
          setShowModal(false);
          if (location.pathname.endsWith('/novo')) navigate('/almoxarifado/movimentacoes', { replace: true });
        }}>
          <div className="almox-modal" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>📦 Registrar Movimentação</h2>
              <button className="almox-modal-close" onClick={() => {
                setShowModal(false);
                if (location.pathname.endsWith('/novo')) navigate('/almoxarifado/movimentacoes', { replace: true });
              }}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="almox-modal-body">
                <div className="almox-form-grid">
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Material<span className="required">*</span></label>
                    <select className="almox-form-select" value={form.material_id}
                      onChange={e => setForm(f => ({ ...f, material_id: e.target.value }))} required>
                      <option value="">Selecionar material...</option>
                      {/* `<option>` não aceita markup, então o dono entra no próprio rótulo. Sem
                          isso, escolher a chapa do cliente aqui seria indistinguível de escolher
                          a nossa — e é justamente esta saída que tem regra própria (só com OS ou
                          projeto do dono, recusada pelo motor em qualquer outro caso). */}
                      {materiais.map(m => (
                        <option key={m.id} value={m.id}>
                          {rotuloMaterialComDono(m, `${m.codigo} — ${m.nome} (Saldo: ${numeroPtBr(m.quantidade_atual)} ${m.unidade})`)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Tipo<span className="required">*</span></label>
                    <select className="almox-form-select" value={form.tipo}
                      onChange={e => {
                        const novoTipo = e.target.value;
                        const mostraLote = novoTipo === 'ENTRADA' || TIPOS_COM_LOTE_EXISTENTE.includes(novoTipo);
                        // Etapa 66: o motivo do cadastro escolhido só sobrevive à troca se servir
                        // ao tipo novo (o efeito dos motivos confere de novo quando a lista chega).
                        const motivoAtual = motivoEscolhidoDoCadastro();
                        const motivoServe = !motivoAtual
                          || (Array.isArray(motivoAtual.tipos) && motivoAtual.tipos.includes(novoTipo));
                        // Limpa qualquer campo que só aparece para outro tipo — o estado nunca
                        // pode carregar um valor que o usuário não está mais vendo na tela
                        // (senão ele vaza escondido para o payload do tipo atual).
                        setForm(f => ({
                          ...f,
                          tipo: novoTipo,
                          motivo_escolha: motivoServe ? f.motivo_escolha : '',
                          motivo_complemento: motivoServe ? f.motivo_complemento : '',
                          emergencial: novoTipo === 'SAIDA' ? f.emergencial : false,
                          localizacao_destino_id: TIPOS_COM_DESTINO.includes(novoTipo) ? f.localizacao_destino_id : '',
                          codigo_lido_destino: TIPOS_COM_DESTINO.includes(novoTipo) ? f.codigo_lido_destino : '',
                          custo_unitario: novoTipo === 'ENTRADA' ? f.custo_unitario : '',
                          localizacao_origem_id: TIPOS_COM_ORIGEM.includes(novoTipo) ? f.localizacao_origem_id : '',
                          codigo_lido_origem: TIPOS_COM_ORIGEM.includes(novoTipo) ? f.codigo_lido_origem : '',
                          lote: mostraLote ? f.lote : '',
                          lote_id: mostraLote ? f.lote_id : '',
                          data_validade: '', // Etapa 190 (RN-190.10): trocar de tipo zera a validade
                          series: novoTipo === 'ENTRADA' ? f.series : '',
                          serie_ids: TIPOS_SAIDA_LOTE.includes(novoTipo) ? f.serie_ids : []
                        }));
                      }}>
                      {TIPOS_FORM.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    {/* Devolução saiu daqui na Etapa 7: registrar "Devolução" neste formulário
                        genérico criava uma movimentação solta — sem motivo, sem condição, sem
                        destino — e nenhum registro em devolucoes_material_almoxarifado. Sem este
                        aviso, quem procurasse a opção antiga concluiria que a função sumiu. */}
                    <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                      Devolução de material entregue é registrada na tela de{' '}
                      <a href="/almoxarifado/devolucoes">Devoluções</a> — lá a devolução fica ligada
                      à entrega de origem, com condição, destino e lote.
                    </small>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">
                      {form.tipo === 'AJUSTE' ? 'Novo Saldo' : 'Quantidade'}
                      <span className="required">*</span>
                    </label>
                    <input className="almox-input" type="number" min="0" step="1"
                      value={form.quantidade} onChange={e => setForm(f => ({ ...f, quantidade: e.target.value }))}
                      placeholder="0" required />
                    {selectedMaterial && TIPOS_COM_ORIGEM.includes(form.tipo) && (
                      <small style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Disponível: {(
                          (selectedMaterial.quantidade_atual || 0)
                          - (selectedMaterial.quantidade_reservada || 0)
                          - (selectedMaterial.quantidade_bloqueada || 0)
                          - (selectedMaterial.quantidade_em_inspecao || 0)
                        )} {selectedMaterial.unidade}
                      </small>
                    )}
                  </div>
                  {/* Etapa 66 (RN-09): com motivo cadastrado para o tipo, o campo vira select
                      (cadastro + "Outro (digitar)"); sem cadastro — ou se a busca falhou — fica o
                      texto livre de antes. Obrigatoriedade igual à de antes: SAIDA/AJUSTE/PERDA
                      exigem um motivo do cadastro OU o texto. */}
                  {(() => {
                    const exige = form.tipo === 'SAIDA' || form.tipo === 'AJUSTE' || form.tipo === 'PERDA'
                      || motivoObrigatorio;
                    const rotulo = (
                      <label className="almox-label" htmlFor={motivosDoTipo.length > 0 ? 'mov-motivo-cadastro' : 'mov-motivo'}>
                        Motivo
                        {exige && <span className="required">*</span>}
                      </label>
                    );
                    const campoTexto = (
                      <input id="mov-motivo" className="almox-input" value={form.motivo}
                        onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))}
                        placeholder="Compra, Uso produção, Retorno, etc."
                        required={exige} />
                    );
                    // Etapa 343 (RN-343.03): tipo obrigatorio sem motivo ativo — o aviso no lugar do campo de texto.
                    if (obrigatorioSemMotivo) {
                      return (
                        <div className="almox-field">
                          {rotulo}
                          <div data-testid="mov-motivo-sem-lista" role="alert"
                            style={{ fontSize: '0.8rem', color: 'var(--gmp-danger, #b42318)', marginTop: 4 }}>
                            {mensagemMotivoObrigatorio.semMotivo(form.tipo)}
                          </div>
                        </div>
                      );
                    }
                    if (motivosDoTipo.length === 0) {
                      return (
                        <div className="almox-field">
                          {rotulo}{campoTexto}
                          {motivosErro && (
                            <div data-testid="mov-motivos-erro" style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              Não foi possível carregar os motivos do cadastro — digite o motivo.
                            </div>
                          )}
                        </div>
                      );
                    }
                    const doCadastro = !!motivoEscolhidoDoCadastro();
                    return (
                      <>
                        <div className="almox-field">
                          {rotulo}
                          <select id="mov-motivo-cadastro" className="almox-form-select" value={form.motivo_escolha}
                            required={exige}
                            onChange={e => {
                              const escolha = e.target.value;
                              // Trocar para um motivo do cadastro LIMPA o texto livre: os dois juntos
                              // são recusados pelo servidor (400 "não os dois"). Voltar para "Outro"
                              // começa do texto vazio — o complemento não vira motivo digitado.
                              setForm(f => ({ ...f, motivo_escolha: escolha, motivo: '', motivo_complemento: '' }));
                            }}>
                            <option value="">Selecionar motivo...</option>
                            {motivosDoTipo.map(m => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
                            {!motivoObrigatorio && <option value="OUTRO">Outro (digitar)</option>}
                          </select>
                          {form.motivo_escolha === 'OUTRO' && <div style={{ marginTop: 6 }}>{campoTexto}</div>}
                        </div>
                        {doCadastro && (
                          <div className="almox-field">
                            <label className="almox-label" htmlFor="mov-motivo-complemento">Complemento (opcional)</label>
                            <input id="mov-motivo-complemento" className="almox-input" value={form.motivo_complemento}
                              onChange={e => setForm(f => ({ ...f, motivo_complemento: e.target.value }))}
                              placeholder="Detalhe que acompanha o motivo" />
                          </div>
                        )}
                      </>
                    );
                  })()}
                  <div className="almox-field">
                    <label className="almox-label">Referência (OS / NF)</label>
                    <input className="almox-input" value={form.referencia}
                      onChange={e => setForm(f => ({ ...f, referencia: e.target.value }))}
                      placeholder="OS-0042 / NF 1234" />
                  </div>
                  <div className="almox-field almox-form-full">
                    <label className="almox-label">Observações</label>
                    <textarea className="almox-textarea" rows={2} value={form.observacoes}
                      onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
                  </div>
                </div>

                <div className="almox-section-title">Vínculo</div>
                <div className="almox-form-grid">
                  <div className="almox-field">
                    <label className="almox-label">Ordem de Serviço</label>
                    <select className="almox-form-select" value={form.os_id}
                      onChange={e => setForm(f => ({ ...f, os_id: e.target.value }))}>
                      <option value="">—</option>
                      {ordensServico.map(os => (
                        <option key={os.id} value={os.id}>
                          {os.numero_os}{os.cliente_nome ? ` — ${os.cliente_nome}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Projeto</label>
                    <select className="almox-form-select" value={form.projeto_id}
                      onChange={e => setForm(f => ({ ...f, projeto_id: e.target.value }))}>
                      <option value="">—</option>
                      {projetos.map(p => (
                        <option key={p.id} value={p.id}>{p.nome}</option>
                      ))}
                    </select>
                    <AvisoDaListaRecusada erro={erroProjetos} nome="projetos" />
                  </div>
                  <div className="almox-field">
                    <label className="almox-label">Centro de custo</label>
                    <select className="almox-form-select" value={form.centro_custo_id}
                      onChange={e => setForm(f => ({ ...f, centro_custo_id: e.target.value }))}>
                      <option value="">—</option>
                      {centrosCusto.map(cc => (
                        <option key={cc.id} value={cc.id}>{cc.codigo} — {cc.nome}</option>
                      ))}
                    </select>
                  </div>

                  {TIPOS_COM_DESTINO.includes(form.tipo) && (
                    <div className="almox-field">
                      <label className="almox-label">Localização de destino</label>
                      <select className="almox-form-select" value={form.localizacao_destino_id}
                        onChange={e => { destinoDeSugestao.current = false; setForm(f => ({ ...f, localizacao_destino_id: e.target.value })); }}>
                        <option value="">—</option>
                        {localizacoes.map(l => (
                          <option key={l.id} value={l.id}>
                            {l.endereco_completo || formatLocalizacaoLabel(l, localizacoes)}
                            {l.descricao ? ` — ${l.descricao}` : ''}
                          </option>
                        ))}
                      </select>
                      {/* Etapa 68: área especial — só aviso, o texto é o do servidor. */}
                      {avisoArea && (
                        <div data-testid="aviso-area-especial" className="almox-hint-banner" style={{ marginTop: 6, fontSize: '0.8rem' }}>
                          {avisoArea}
                        </div>
                      )}
                      {/* Etapa 53: a padrão que o motor recusaria — sem destino, a entrada toma 400. */}
                      {form.tipo === 'ENTRADA' && sugestaoLoc?.padrao?.recusa && !form.localizacao_destino_id && (
                        <div data-testid="aviso-padrao-recusada" className="almox-hint-banner" style={{ marginTop: 6, fontSize: '0.8rem' }}>
                          A localização padrão {sugestaoLoc.padrao.codigo} não recebe este material ({sugestaoLoc.padrao.recusa}) — escolha um destino.
                        </div>
                      )}
                      {/* A padrão INATIVA o motor ainda aceita, e o saldo some do mapa — aqui só avisa. */}
                      {form.tipo === 'ENTRADA' && !sugestaoLoc?.padrao?.recusa && sugestaoLoc?.padrao?.inativa && !form.localizacao_destino_id && (
                        <div data-testid="aviso-padrao-inativa" className="almox-hint-banner" style={{ marginTop: 6, fontSize: '0.8rem' }}>
                          A localização padrão {sugestaoLoc.padrao.codigo} está inativa — escolha um destino.
                        </div>
                      )}
                      {form.tipo === 'ENTRADA' && sugestaoLoc?.sugestoes?.length > 0 && (
                        <div data-testid="sugestoes-localizacao" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', alignSelf: 'center' }}>Sugestões:</span>
                          {sugestaoLoc.sugestoes.slice(0, 3).map((s) => (
                            <button key={s.localizacao_id} type="button" className="btn-almox-secondary"
                              style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                              onClick={() => { destinoDeSugestao.current = true; setForm((f) => ({ ...f, localizacao_destino_id: String(s.localizacao_id) })); }}
                              title={s.endereco_completo}>
                              {s.codigo} · {s.motivo === 'PADRAO' ? 'padrão do material'
                                : s.motivo === 'JA_TEM_O_MATERIAL' ? `já tem este material (${numeroPtBr(s.quantidade_no_endereco)})` : 'vazia'}
                            </button>
                          ))}
                        </div>
                      )}
                      <CampoCodigoLido
                        id="mov-codigo-lido-destino"
                        value={form.codigo_lido_destino}
                        onChange={(v) => setForm(f => ({ ...f, codigo_lido_destino: v }))}
                      />
                    </div>
                  )}
                  {form.tipo === 'ENTRADA' && (
                    <div className="almox-field">
                      <label className="almox-label">Custo unitário (R$)</label>
                      <input className="almox-input" type="number" min="0" step="0.01" value={form.custo_unitario}
                        onChange={e => setForm(f => ({ ...f, custo_unitario: e.target.value }))}
                        placeholder="0,00" />
                    </div>
                  )}
                  {TIPOS_COM_ORIGEM.includes(form.tipo) && (
                    <div className="almox-field">
                      <label className="almox-label">Localização de origem</label>
                      <select className="almox-form-select" value={form.localizacao_origem_id}
                        onChange={e => setForm(f => ({ ...f, localizacao_origem_id: e.target.value }))}>
                        <option value="">—</option>
                        {localizacoes.map(l => (
                          <option key={l.id} value={l.id}>
                            {l.endereco_completo || formatLocalizacaoLabel(l, localizacoes)}
                            {l.descricao ? ` — ${l.descricao}` : ''}
                          </option>
                        ))}
                      </select>
                      <CampoCodigoLido
                        id="mov-codigo-lido-origem"
                        value={form.codigo_lido_origem}
                        onChange={(v) => setForm(f => ({ ...f, codigo_lido_origem: v }))}
                        dica={form.localizacao_origem_id ? null : 'Para confirmar a origem, escolha também a localização de origem.'}
                      />
                    </div>
                  )}
                  {(form.tipo === 'ENTRADA' || TIPOS_COM_LOTE_EXISTENTE.includes(form.tipo)) && (
                    <div className="almox-field">
                      <label className="almox-label" htmlFor="mov-lote">Lote</label>
                      {TIPOS_COM_LOTE_EXISTENTE.includes(form.tipo) ? (
                        <select id="mov-lote" className="almox-input" value={form.lote_id}
                          onChange={e => setForm(f => ({ ...f, lote_id: e.target.value }))}>
                          <option value="">Sem lote</option>
                          {lotes.map(l => {
                            // Vencido-mas-liberado é elegível para uma SAÍDA de consumo (o motor
                            // aceita) — o rótulo precisa dizer por que ele está disponível, senão
                            // o operador estranha ver um lote vencido selecionável.
                            //
                            // Quem decide o `disabled` é `loteDisponivelParaTipo`, não `elegivel`
                            // (o comentário anterior aqui dizia `elegivel` e contradizia a linha
                            // logo abaixo desde o próprio fix round 1 da Task 9): `elegivel` vem do
                            // servidor SEM conhecer o tipo do movimento, e em Sucata/Perda ele
                            // barraria justamente o lote vencido que o descarte existe para tirar
                            // do estoque. Na Saída, `loteDisponivelParaTipo` usa `elegivel`; no
                            // descarte, só o status.
                            const vencidoLiberado = l.vencido && l.vencimento_liberado;
                            return (
                              <option key={l.id} value={l.id} disabled={!loteDisponivelParaTipo(l, form.tipo)}>
                                {l.codigo} — saldo {numeroPtBr(l.saldo)}
                                {/* Etapa 241 (C542, RN-241.05): o livre do lote (a reserva é do material) quando é menor que o saldo — só na
                                    Saída e na Perda: a Transferência não confere o livre no motor. */}
                                {TIPOS_SAIDA_LOTE.includes(form.tipo) && l.livre != null && Number(l.livre) + 1e-9 < Number(l.saldo)
                                  ? ` — livre ${numeroPtBr(l.livre)}` : ''}
                                {/* Etapa 264 (RN-264.05, B1623): as peças presas no lote (quarentena, reprovação, terceiros), que o
                                    livre já desconta — só na Saída e na Perda, onde o motor confere. */}
                                {TIPOS_SAIDA_LOTE.includes(form.tipo) && Number(l.bloqueado_no_lote) > 1e-6
                                  ? ` (${numeroPtBr(l.bloqueado_no_lote)} ${Number(l.bloqueado_no_lote) < 2 ? 'bloqueada' : 'bloqueadas'} no lote)` : ''}
                                {l.data_validade ? ` — vence ${l.data_validade}` : ''}
                                {vencidoLiberado ? ' (vencido, liberado)' : l.vencido ? ' (vencido)' : ''}
                                {l.status !== 'ATIVO' ? ` (${l.status.toLowerCase()})` : ''}
                              </option>
                            );
                          })}
                        </select>
                      ) : (
                        <input data-sem-maiusculas id="mov-lote" className="almox-input" value={form.lote}
                          onChange={e => {
                            // Etapa 190 (RN-190.10): lote apagado zera a validade (ela é do lote — sem lote, não vai)
                            const v = e.target.value;
                            setForm(f => ({ ...f, lote: v, data_validade: v.trim() ? f.data_validade : '' }));
                          }}
                          placeholder="Opcional" />
                      )}
                    </div>
                  )}
                  {form.tipo === 'ENTRADA' && form.lote.trim() && (
                    <div className="almox-field">
                      <label className="almox-label" htmlFor="mov-validade">Validade do lote</label>
                      <input id="mov-validade" type="date" className="almox-input" value={form.data_validade}
                        onChange={e => setForm(f => ({ ...f, data_validade: e.target.value }))} />
                      <small style={{ color: 'var(--gmp-text-light)' }}>{TEXTO_AJUDA_VALIDADE}</small>
                    </div>
                  )}

                  {selectedMaterial?.controle_serie === 1 && form.tipo === 'ENTRADA' && (
                    <div className="almox-field almox-form-full">
                      <label>Números de série (um por linha) *</label>
                      <textarea data-sem-maiusculas className="almox-textarea" rows={3} value={form.series}
                        onChange={(e) => setForm({ ...form, series: e.target.value })} />
                      <small style={{ color: linhasSerie(form.series).length === Number(form.quantidade) ? 'var(--gmp-text-light)' : 'var(--gmp-error)' }}>
                        {linhasSerie(form.series).length}/{form.quantidade || 0} série(s)
                      </small>
                      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                        <input data-sem-maiusculas className="almox-input" placeholder="Prefixo (ex.: GMP-)" value={seriePrefixo}
                          onChange={(e) => setSeriePrefixo(e.target.value)} style={{ maxWidth: 140 }} />
                        <input className="almox-input" type="number" placeholder="Nº inicial" value={serieInicio}
                          onChange={(e) => setSerieInicio(e.target.value)} style={{ maxWidth: 110 }} />
                        <button type="button" className="btn-almox-secondary" onClick={() => {
                          const qtd = Number(form.quantidade) || 0;
                          const inicio = Number(serieInicio) || 1;
                          const linhas = Array.from({ length: qtd }, (_, i) => `${seriePrefixo}${inicio + i}`);
                          setForm({ ...form, series: linhas.join('\n') });
                        }}>Gerar sequência</button>
                      </div>
                    </div>
                  )}
                  {selectedMaterial?.controle_serie === 1 && TIPOS_SAIDA_LOTE.includes(form.tipo) && (
                    <div className="almox-field almox-form-full">
                      <label>Séries a {form.tipo === 'SAIDA' ? 'entregar' : 'baixar'} *</label>
                      <div id="mov-series-saida" style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--gmp-border)', borderRadius: 6, padding: 6 }}>
                        {seriesDisponiveis
                          .filter((s) => !form.lote_id || Number(s.lote_id) === Number(form.lote_id))
                          .map((s) => {
                            // Etapa 233 (B1528): a série que este tipo não pode baixar vem apagada, com o lote e a situação no lugar do
                            // " · lote X" (as palavras do extrato, `situacaoDoLote`).
                            const impedida = serieImpedidaParaTipo(s, form.tipo);
                            return (
                              <label key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem',
                                ...(impedida ? { opacity: 0.6 } : {}) }}>
                                <input type="checkbox" data-serie-id={s.id} checked={form.serie_ids.includes(s.id)} disabled={impedida}
                                  onChange={(e) => setForm({
                                    ...form,
                                    serie_ids: e.target.checked
                                      ? [...form.serie_ids, s.id]
                                      : form.serie_ids.filter((id) => id !== s.id),
                                  })} />
                                {s.numero}
                                {impedida ? (
                                  <span data-serie-situacao={s.id} style={{ color: 'var(--gmp-error)', fontSize: '0.75rem' }}>
                                    {/* Fase 5: na Perda o vencido não barra — o rótulo diz só o status (bloqueado e vencido: "Bloqueado") */}
                                    {` · lote ${s.lote_codigo} — ${situacaoDoLote(TIPOS_DESCARTE_LOTE.includes(form.tipo)
                                      ? { ...s, lote_vencido_sem_liberacao: false } : s)}: não sai`}
                                  </span>
                                ) : (s.lote_codigo ? ` · lote ${s.lote_codigo}` : '')}
                              </label>
                            );
                          })}
                        {seriesDisponiveis.length === 0 && <small>Nenhuma série disponível em estoque.</small>}
                      </div>
                      {seriesDisponiveis
                        .filter((s) => !form.lote_id || Number(s.lote_id) === Number(form.lote_id))
                        .some((s) => serieImpedidaParaTipo(s, form.tipo)) && (
                        <small id="mov-series-impedidas" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                          {FRASE_SERIES_IMPEDIDAS_SAIDA[form.tipo]}
                        </small>
                      )}
                      {!form.lote_id && selectedMaterial?.controle_lote !== 1 && (() => {
                        // Etapa 234 (B1533): de qual lote as séries marcadas saem (o servidor grava a saída nele, B1531)
                        const f = fraseDoLoteDasSeries(seriesDisponiveis, form.serie_ids);
                        return f && (
                          <small id="mov-series-lote-da-saida"
                            style={{ color: f.mistura ? 'var(--gmp-error)' : 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                            {f.texto}
                          </small>
                        );
                      })()}
                      <small id="mov-series-saida-contador">{form.serie_ids.length}/{form.quantidade || 0} série(s) selecionada(s)</small>
                    </div>
                  )}
                  {/* Etapa 265 (RN-265.06, C76, B1624): a transferência de material com série escolhe as séries que mudam de prateleira —
                      as presentes (em estoque e bloqueadas) do lote da transferência (lote em branco: só as sem lote), as da origem
                      escolhida primeiro. */}
                  {selectedMaterial?.controle_serie === 1 && form.tipo === 'TRANSFERENCIA' && (() => {
                    const doLote = seriesDisponiveis.filter((s) => serieVisivelNoLote(s, form.tipo, form.lote_id));
                    const naOrigem = (s) => !!form.localizacao_origem_id
                      && Number(s.localizacao_id) === Number(form.localizacao_origem_id);
                    const ordenadas = [...doLote.filter(naOrigem), ...doLote.filter((s) => !naOrigem(s))];
                    const loteEscondido = !form.lote_id && seriesDisponiveis.some((s) => s.lote_id != null);
                    return (
                      <div className="almox-field almox-form-full">
                        <label>Séries a transferir *</label>
                        <div id="mov-series-transferencia" style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--gmp-border)', borderRadius: 6, padding: 6 }}>
                          {ordenadas.map((s) => (
                            <label key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem' }}>
                              <input type="checkbox" data-serie-id={s.id} checked={form.serie_ids.includes(s.id)}
                                onChange={(e) => {
                                  const marcado = e.target.checked;
                                  setForm((f) => ({
                                    ...f,
                                    serie_ids: marcado ? [...f.serie_ids, s.id] : f.serie_ids.filter((id) => id !== s.id),
                                  }));
                                }} />
                              {s.numero}
                              {` · ${s.localizacao_codigo || 'sem prateleira'}`}
                              {s.status === 'BLOQUEADA' ? ' · bloqueada' : ''}
                            </label>
                          ))}
                          {ordenadas.length === 0 && <small>Nenhuma série presente para transferir.</small>}
                        </div>
                        {loteEscondido && (
                          <small id="mov-series-transferencia-lote" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                            Há séries em lote: escolha o lote para vê-las.
                          </small>
                        )}
                        <small id="mov-series-transferencia-dica" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                          Marque as séries que estão mudando de prateleira: cada uma passa a constar no destino.
                        </small>
                        <small id="mov-series-transferencia-contador">{form.serie_ids.length}/{form.quantidade || 0} série(s) selecionada(s)</small>
                      </div>
                    );
                  })()}
                  {/* Etapa 62 (RN-03): ajuste de material com série. Sem endereço (o motor recusa por
                      endereço — e o AJUSTE já não mostra destino); o novo total contra as presentes
                      (EM_ESTOQUE + BLOQUEADA) diz se pede números novos, séries a baixar, ou nada. */}
                  {ajusteSerieInfo && (
                    <div className="almox-field almox-form-full" data-testid="ajuste-serie">
                      <small data-testid="ajuste-serie-dica" style={{ color: 'var(--gmp-text-light)', fontSize: '0.75rem' }}>
                        Material com série: o ajuste é do total, sem endereço.
                      </small>
                      <div data-testid="ajuste-serie-presentes" style={{ fontSize: '0.85rem', marginTop: 4 }}>
                        {seriesAjusteCarregadas
                          ? `Séries presentes: ${ajusteSerieInfo.presentes}`
                          : seriesAjusteErro ? null : 'Carregando séries presentes...'}
                      </div>
                      {seriesAjusteErro && (
                        <div data-testid="ajuste-serie-erro" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                          <small style={{ color: 'var(--gmp-error)', fontSize: '0.75rem' }}>
                            Não foi possível carregar as séries do material.
                          </small>
                          <button type="button" className="btn-almox-secondary" style={{ fontSize: '0.75rem', padding: '2px 8px' }}
                            onClick={() => setRecargaSeriesAjuste((n) => n + 1)}>
                            Tentar de novo
                          </button>
                        </div>
                      )}
                      {form.quantidade !== '' && !ajusteSerieInfo.inteiro && (
                        <small data-testid="ajuste-serie-inteiro" style={{ color: 'var(--gmp-error)', fontSize: '0.75rem' }}>
                          Material com série: o novo total precisa ser um número inteiro.
                        </small>
                      )}
                      {ajusteSerieInfo.zero && (
                        <small data-testid="ajuste-serie-zero" style={{ color: 'var(--gmp-error)', fontSize: '0.75rem' }}>
                          Para zerar, use Ajuste negativo com as séries.
                        </small>
                      )}
                      {seriesAjusteCarregadas && ajusteSerieInfo.inteiro && ajusteSerieInfo.diferenca > 0 && (
                        <>
                          <label htmlFor="ajuste-serie-novas" style={{ marginTop: 6 }}>Números das novas séries (um por linha) *</label>
                          <textarea data-sem-maiusculas id="ajuste-serie-novas" className="almox-textarea" rows={3} value={form.series}
                            onChange={(e) => setForm((f) => ({ ...f, series: e.target.value }))} />
                          <small data-testid="ajuste-serie-contador"
                            style={{ color: ajusteSerieInfo.ok ? 'var(--gmp-text-light)' : 'var(--gmp-error)' }}>
                            {ajusteSerieInfo.informadas} de {ajusteSerieInfo.diferenca}
                          </small>
                        </>
                      )}
                      {seriesAjusteCarregadas && ajusteSerieInfo.inteiro && ajusteSerieInfo.diferenca < 0 && (
                        <>
                          <label style={{ marginTop: 6 }}>Séries a baixar *</label>
                          <div id="ajuste-serie-baixa" style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--gmp-border)', borderRadius: 6, padding: 6 }}>
                            {seriesDisponiveis.map((s) => (
                              <label key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.85rem' }}>
                                <input type="checkbox" data-serie-id={s.id} checked={form.serie_ids.includes(s.id)}
                                  onChange={(e) => {
                                    const marcado = e.target.checked;
                                    setForm((f) => ({
                                      ...f,
                                      serie_ids: marcado ? [...f.serie_ids, s.id] : f.serie_ids.filter((id) => id !== s.id),
                                    }));
                                  }} />
                                {s.numero}{s.lote_codigo ? ` · lote ${s.lote_codigo}` : ''}
                              </label>
                            ))}
                            {seriesDisponiveis.length === 0 && <small>Nenhuma série em estoque para baixar (as bloqueadas não saem por ajuste).</small>}
                          </div>
                          <small data-testid="ajuste-serie-contador"
                            style={{ color: ajusteSerieInfo.ok ? 'var(--gmp-text-light)' : 'var(--gmp-error)' }}>
                            {ajusteSerieInfo.informadas} de {-ajusteSerieInfo.diferenca}
                          </small>
                        </>
                      )}
                    </div>
                  )}

                  {/* Hint de retalho (Etapa 9, Task 8): NÃO bloqueia — só avisa. Fica antes do
                      checkbox de emergencial de propósito, para o operador ver antes de confirmar
                      a saída, não depois. */}
                  {form.tipo === 'SAIDA' && retalhosDisponiveis.length > 0 && (
                    <div className="almox-field almox-form-full">
                      <small style={{ color: 'var(--gmp-warning)', fontSize: '0.78rem' }}>
                        Existem {retalhosDisponiveis.length} retalho(s) deste material — considere
                        usá-los antes de baixar do estoque principal.{' '}
                        <a href="/almoxarifado/sobras">Ver retalhos</a>
                      </small>
                    </div>
                  )}
                  {form.tipo === 'SAIDA' && (
                    <div className="almox-field almox-form-full">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem', color: 'var(--gmp-text)' }}>
                        <input type="checkbox" checked={form.emergencial}
                          onChange={e => setForm(f => ({ ...f, emergencial: e.target.checked }))} />
                        Saída emergencial (regularizar depois)
                      </label>
                      {form.emergencial && (
                        <small style={{ color: 'var(--gmp-warning)', fontSize: '0.75rem' }}>
                          Será exigida justificativa; a movimentação ficará pendente de regularização
                        </small>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="almox-modal-footer">
                <button type="button" className="btn-almox-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn-almox-primary" disabled={saving || (ajusteSerieInfo ? !ajusteSerieInfo.ok : false) || obrigatorioSemMotivo}>
                  {saving ? 'Registrando...' : 'Confirmar Movimentação'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mini-modal de estorno */}
      {estornoTarget && (
        <div className="almox-modal-overlay" onClick={() => !estornoSaving && setEstornoTarget(null)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>↩️ Estornar Movimentação</h2>
              <button className="almox-modal-close" onClick={() => setEstornoTarget(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <div style={{ background: 'var(--gmp-bg)', borderRadius: 8, padding: '12px 16px', marginBottom: 16, border: '1px solid var(--gmp-border)' }}>
                <div style={{ fontWeight: 700, color: 'var(--gmp-text)' }}>{estornoTarget.material_nome}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                  {tipoInfo(estornoTarget.tipo).label} de {numeroPtBr(estornoTarget.quantidade)} {estornoTarget.unidade} em {formatDate(estornoTarget.created_at)}
                </div>
              </div>
              <div className="almox-field">
                <label className="almox-label" htmlFor={estornoPelaLista ? 'estorno-motivo-cadastro' : undefined}>
                  Motivo do estorno<span className="required">*</span>
                </label>
                {estornoPelaLista && (
                  <select id="estorno-motivo-cadastro" className="almox-form-select" value={estornoEscolhaEfetiva}
                    onChange={e => {
                      // Trocar de escolha limpa o texto e o complemento: o servidor recusa motivo_id e texto juntos.
                      setEstornoEscolha(e.target.value);
                      setEstornoMotivo('');
                      estornoTextoRef.current = '';
                      setEstornoCompl('');
                    }}>
                    <option value="">Selecionar motivo...</option>
                    {estornoMotivos.map(m => <option key={m.id} value={String(m.id)}>{m.nome}</option>)}
                    {!estornoObrigatorio && <option value="OUTRO">Outro (digitar)</option>}
                  </select>
                )}
                {estornoComTexto && (
                  <textarea className="almox-textarea" rows={3} value={estornoMotivo} style={estornoPelaLista ? { marginTop: 6 } : undefined}
                    onChange={e => { setEstornoMotivo(e.target.value); estornoTextoRef.current = e.target.value; }}
                    placeholder="Explique o motivo do cancelamento desta movimentação" />
                )}
                {estornoObrigatorio && estornoPelaLista && !estornoIdEscolhido && (
                  <div className="almox-hint" data-testid="estorno-motivo-obrigatorio" style={{ color: '#e67e22', marginTop: 4 }}>
                    {mensagemMotivoObrigatorio.exige('ESTORNO')}
                  </div>
                )}
                {estornoSemMotivoAtivo && (
                  <div className="almox-hint" data-testid="estorno-motivo-obrigatorio" style={{ color: '#e67e22' }}>
                    {mensagemMotivoObrigatorio.semMotivo('ESTORNO')}
                  </div>
                )}
              </div>
              {estornoIdEscolhido && (
                <div className="almox-field">
                  <label className="almox-label" htmlFor="estorno-motivo-complemento">Complemento (opcional)</label>
                  <input id="estorno-motivo-complemento" className="almox-input" value={estornoCompl}
                    onChange={e => setEstornoCompl(e.target.value)} placeholder="Detalhe que acompanha o motivo" />
                </div>
              )}
            </div>
            <div className="almox-modal-footer">
              <button type="button" className="btn-almox-secondary" onClick={() => setEstornoTarget(null)} disabled={estornoSaving}>
                Cancelar
              </button>
              <button type="button" className="btn-almox-danger" onClick={confirmarEstorno} disabled={estornoSaving || !estornoPronto}>
                {estornoSaving ? 'Estornando...' : 'Confirmar Estorno'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extrato do material (aberto pelo nome do material no livro) */}
      {extratoMaterialId && (
        <ExtratoMaterialModal materialId={extratoMaterialId} onClose={() => setExtratoMaterialId(null)} />
      )}
    </div>
  );
};

export default MovimentacoesAlmoxarifado;
