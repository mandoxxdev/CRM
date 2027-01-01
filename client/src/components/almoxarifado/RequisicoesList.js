import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { resolveMaterialPhotoUrl } from '../../utils/resolveMaterialPhotoUrl';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { abreRequisicaoAlheia, canDeleteAlmoxRequisicao, isSystemAdmin } from '../../utils/systemPermissions';
import { prefixarAlmoxarifado } from '../../utils/localizacaoLabel';
import { SkeletonTable } from '../SkeletonLoader';
import AlmoxPageHeader, { REQUISICAO_FLOW, getRequisicaoStepIndex } from './AlmoxPageHeader';
import { useRequisicoesMaterialContext } from './RequisicoesMaterialContext';
import {
  TIPO_REQUISICAO_LABELS, STATUS_CANCELAVEIS_ALMOXARIFADO, STATUS_CANCELAVEIS_OUTROS_MODULOS,
  separacaoAReabrir, STATUS_COM_CAIXA, destinoDaSeparacaoVazia, podeEncerrar, temCaixaParaEncerrar, MSG_ENCERRAR_COM_CAIXA,
  textoOsDaRequisicao,
} from './requisicaoLabels';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import AssinaturaCanvas from './AssinaturaCanvas';
import CampoCodigoLido from './CampoCodigoLido';
import { extrairCodigoLido } from '../../utils/codigoLido';
import AnexosDocumento from './AnexosDocumento';
import { AprovacoesRegraRequisicao, FilaAprovacoesRegra, FilaAprovacaoSimples } from './AprovacoesRegra';
import {
  FiPlus, FiRefreshCw, FiEye, FiCheck, FiX, FiPackage,
  FiAlertTriangle, FiClock, FiTruck, FiCheckCircle, FiFilter, FiMap, FiTrash2, FiDollarSign,
  FiSend, FiArchive, FiShoppingCart, FiUserCheck, FiBox, FiEdit3, FiCopy, FiCheckSquare, FiCornerUpLeft
} from 'react-icons/fi';
import useUltimoPedido from '../../hooks/useUltimoPedido';
import { formatarInstanteDoBanco } from './instanteDoBanco';
// Etapa 189: a frase do alerta de retenção da 188 e a quantidade, as mesmas da fila (B1268: utils/coletaTexto.js, sem importar a tela).
import { textoAlertaPegarEm, fmtQtd, FRASE_SALDO_INDICADO_A_OUTRAS } from '../../utils/coletaTexto';
import { situacaoDoLote } from '../../utils/situacaoDoLote';
import { numeroPtBr } from './quantidadeDoMovimento';
import './Almoxarifado.css';

const STATUS_INFO = {
  RASCUNHO:              { label: 'Rascunho',              cls: 'almox-badge-zerado',    icon: FiEdit3 },
  PENDENTE:              { label: 'Pendente',              cls: 'almox-badge-aberto',    icon: FiClock },
  AGUARDANDO_APROVACAO_VALOR: { label: 'Aguard. Aprov. Valor', cls: 'almox-badge-baixo', icon: FiDollarSign },
  APROVADO:              { label: 'Aprovado',              cls: 'almox-badge-ok',        icon: FiCheck },
  AGUARDANDO_ESTOQUE:    { label: 'Aguard. Estoque',        cls: 'almox-badge-critico',  icon: FiAlertTriangle },
  AGUARDANDO_COMPRA:     { label: 'Aguard. Compra',         cls: 'almox-badge-devolucao', icon: FiShoppingCart },
  // Etapa 4: aprovação com saldo cai num destes dois em vez de APROVADO (máquina de estados,
  // requisitionStateMachine.js) — são o estado normal de requisição aprovada, não exceção.
  PARCIALMENTE_RESERVADA: { label: 'Parcialmente Reservada', cls: 'almox-badge-baixo',   icon: FiBox },
  TOTALMENTE_RESERVADA:  { label: 'Totalmente Reservada',   cls: 'almox-badge-ok',       icon: FiCheckSquare },
  EM_SEPARACAO:          { label: 'Em Separação',          cls: 'almox-badge-ajuste',    icon: FiPackage },
  PRONTA_PARA_RETIRADA:  { label: 'Pronta p/ Retirada',     cls: 'almox-badge-entrada',  icon: FiBox },
  PARCIALMENTE_ATENDIDA: { label: 'Parcialmente Atendida', cls: 'almox-badge-baixo',     icon: FiTruck },
  ENTREGUE:              { label: 'Entregue',              cls: 'almox-badge-concluido', icon: FiCheckCircle },
  ENCERRADA:             { label: 'Encerrada',             cls: 'almox-badge-cancelado', icon: FiArchive },
  REJEITADO:             { label: 'Rejeitado',             cls: 'almox-badge-saida',     icon: FiX },
  CANCELADO:             { label: 'Cancelado',             cls: 'almox-badge-cancelado', icon: FiX },
};

const getEntregue = (item) => Number(item.quantidade_entregue ?? item.quantidade_atendida) || 0;
const getSeparado = (item) => Number(item.quantidade_separada) || 0;
const getPendente = (item) => Math.max(0, Number(item.quantidade_solicitada) - getEntregue(item));
// Etapa 95 (T3, RN-03): o teto da separação é o do SERVIDOR (`saldo_separavel`, T1) — o físico menos a caixa
// sem reserva dos outros itens e a própria caixa; o saldo_atual oferecia o que a porta recusa (C169). Servidor
// sem o campo cai no saldo_atual, como antes.
const saldoSeparavel = (item) => Number(item.saldo_separavel ?? item.saldo_atual) || 0;
// Etapa 127 (C265, RN-17; B819): a parte do separável que é RESERVA PRÓPRIA do item (`saldo_separavel_reserva` do servidor) — não é
// dividida entre os itens do mesmo material; o que um irmão separa só tira do resto (o livre, que é o mesmo para todos) o que passa da
// reserva própria dele. Antes o modal tirava tudo: com dois itens reservados 4 + 4 abria 4 e 0, e a porta aceitava 4 + 4. Servidor sem o
// campo: 0 — a conta de antes.
const reservaPropriaSeparavel = (item) => Math.min(saldoSeparavel(item), Math.max(0, Number(item.saldo_separavel_reserva) || 0));
const tiraDoLivre = (item, quantidade) => Math.max(0, (Number(quantidade) || 0) - reservaPropriaSeparavel(item));
const maxQtdSeparacao = (item) => Math.min(
  Math.max(0, Number(item.quantidade_solicitada) - getSeparado(item)),
  saldoSeparavel(item)
);
// Etapa 189 (Fase 5, achado J2): recorta um mapa { [itemId]: … } da janela de separação aos itens que continuam nela (separável > 0).
// Recarregar o detalhe com a janela aberta (o foco da janela) muda a chave dos materiais quando um item de outro material sai; antes,
// isso zerava todas as escolhas e a pré-seleção voltava a escolher a sugestão por cima da escolha do almoxarife (RN-189.05).
const soDosItensNaSeparacao = (mapa, itens) => {
  const vivos = new Set((itens || []).filter((i) => maxQtdSeparacao(i) > 0).map((i) => String(i.id)));
  return Object.fromEntries(Object.entries(mapa || {}).filter(([id]) => vivos.has(String(id))));
};
const maxQtdEntrega = (item) => {
  if (item.quantidade_entregavel != null) {
    return Math.max(0, Number(item.quantidade_entregavel) || 0);
  }
  const entregue = getEntregue(item);
  const separadoDisponivel = Math.max(0, getSeparado(item) - entregue);
  const pendente = getPendente(item);
  const estoque = Number(item.saldo_atual) || 0;
  if (pendente <= 0) return 0;
  if (entregue > 0 && separadoDisponivel < pendente) {
    return Math.min(pendente, estoque);
  }
  return Math.min(pendente, separadoDisponivel, estoque);
};
// Etapa 135 (RN-06; D (127)): a entrega divide o livre entre itens do mesmo material (irmãos) pela conta da 127 — a parte PRÓPRIA do
// item (`saldo_entregavel_proprio`: a caixa e a reserva dele) não é dividida; o que passa dela sai do livre do material, o mesmo para
// todos os irmãos (`saldo_entregavel` é o teto do item sozinho). Antes cada irmão abria com o próprio máximo: dois itens já entregues em
// parte com 2 livres abriam 2 e 2, e o servidor recusava o segundo. Servidor sem os campos: tudo próprio — nada dividido (a conta de antes).
const saldoEntregavel = (item) => Math.max(0, Number(item.saldo_entregavel ?? maxQtdEntrega(item)) || 0);
const entregavelProprio = (item) => Math.min(saldoEntregavel(item),
  Math.max(0, Number(item.saldo_entregavel_proprio ?? saldoEntregavel(item)) || 0));
const tiraDoLivreNaEntrega = (item, quantidade) => Math.max(0, (Number(quantidade) || 0) - entregavelProprio(item));
// Etapa 251 (RN-251.02/03; C489, B1395): com lote impedido no material, o servidor manda o teto do item SOZINHO pela régua da conferência
// (`saldo_entregavel_lote`) e a parte dele que sai da própria guarda (`saldo_entregavel_lote_proprio`). O resto do teto é o automático do
// lote, que os irmãos dividem na ordem do pedido (a conferência soma o que cada um tira dele). Antes dois itens no mesmo lote bom abriam 3 e
// 3 e a entrega recusava os dois juntos. Servidor sem os campos: nada a dividir (a conta de antes).
const tetoLoteEntrega = (item) => (item.saldo_entregavel_lote == null ? null : Math.max(0, Number(item.saldo_entregavel_lote) || 0));
const proprioLoteEntrega = (item) => {
  const teto = tetoLoteEntrega(item);
  return teto === null ? 0 : Math.min(teto, Math.max(0, Number(item.saldo_entregavel_lote_proprio) || 0));
};
const tiraDoLoteNaEntrega = (item, quantidade) => (tetoLoteEntrega(item) === null ? 0
  : Math.max(0, (Number(quantidade) || 0) - proprioLoteEntrega(item)));
const maxEntregaNaTela = (item, outrosMesmoMaterial = 0, outrosNoLote = 0) => {
  const proprio = entregavelProprio(item);
  const semLote = Math.min(maxQtdEntrega(item),
    proprio + Math.max(0, saldoEntregavel(item) - proprio - (Number(outrosMesmoMaterial) || 0)));
  const teto = tetoLoteEntrega(item);
  if (teto === null) return semLote;
  const proprioLote = proprioLoteEntrega(item);
  return Math.min(semLote, proprioLote + Math.max(0, teto - proprioLote - (Number(outrosNoLote) || 0)));
};
// Etapa 285 (C566, RN-285.05): com um lote do material só em prateleira bloqueada, o servidor manda o entregável de cada item na ordem do
// pedido pela simulação da porta (`saldo_entregavel_na_ordem`, o número da Fila). A conta acima divide o teto do item SOZINHO e sugeria 4 e
// 1, que a entrega recusava junto (a 2ª baixa encontra o lote drenado só na bloqueada). Sem o campo: sem limite (a conta de antes).
const entregavelNaOrdem = (item) => (item.saldo_entregavel_na_ordem == null ? Infinity
  : Math.max(0, Number(item.saldo_entregavel_na_ordem) || 0));
// O pré-preenchimento: cada item, na ordem do pedido, com o que sobra do livre depois dos irmãos anteriores. Só os > 0.
const quantidadesIniciaisEntrega = (itens) => {
  const jaContado = {};
  const jaNoLote = {}; // Etapa 251 (RN-251.02)
  const qtds = {};
  (itens || []).forEach((item) => {
    const outros = jaContado[item.material_id] || 0;
    const outrosLote = jaNoLote[item.material_id] || 0;
    const quantidade = Number(Math.min(maxEntregaNaTela(item, outros, outrosLote), entregavelNaOrdem(item)).toFixed(6));
    jaContado[item.material_id] = outros + tiraDoLivreNaEntrega(item, quantidade);
    jaNoLote[item.material_id] = outrosLote + tiraDoLoteNaEntrega(item, quantidade);
    if (quantidade > 0) qtds[item.id] = quantidade;
  });
  return qtds;
};
// O que os OUTROS irmãos estão entregando no modal agora — só o que passa da parte própria de cada um.
const entregandoOutrosDoMaterial = (itens, item, quantidades) => (itens || [])
  .filter((i) => i.id !== item.id && Number(i.material_id) === Number(item.material_id))
  .reduce((s, i) => s + tiraDoLivreNaEntrega(i, Math.max(0, parseFloat((quantidades || {})[i.id]) || 0)), 0);
// Etapa 251 (RN-251.03): o mesmo para o automático do lote — o que passa da parte própria (no lote) de cada irmão.
const entregandoOutrosDoLote = (itens, item, quantidades) => (itens || [])
  .filter((i) => i.id !== item.id && Number(i.material_id) === Number(item.material_id))
  .reduce((s, i) => s + tiraDoLoteNaEntrega(i, Math.max(0, parseFloat((quantidades || {})[i.id]) || 0)), 0);
// Etapa 195 (C454, RN-195.01/03): recarregar o detalhe com a janela aberta mantém o que estava digitado em cada item que continua na
// janela (`naJanela` no detalhe que estava na tela E no novo); item que saiu dela volta ao inicial (nada escondido vai no envio), item
// que entrou ou voltou recebe o inicial (é decidido de novo, como o "Sai de" da 189), item sumido sai. Digitado acima do novo máximo fica
// como está (B1310): nada muda sem o almoxarife ver.
const manterDigitado = (anteriores, iniciais, itens, itensNaTela, naJanela) => {
  const estavam = new Set((itensNaTela || []).filter(naJanela).map((i) => String(i.id)));
  const qtds = {};
  (itens || []).forEach((item) => {
    if (naJanela(item) && estavam.has(String(item.id)) && Object.prototype.hasOwnProperty.call(anteriores || {}, item.id)) {
      qtds[item.id] = anteriores[item.id];
    } else if (Object.prototype.hasOwnProperty.call(iniciais, item.id)) qtds[item.id] = iniciais[item.id];
  });
  return qtds;
};
const temEntregavel = (itens) => (itens || []).some((i) => maxQtdEntrega(i) > 0);
const totalPendente = (itens) => (itens || []).reduce((s, i) => s + getPendente(i), 0);
const temPendenteComEstoque = (itens) => temEntregavel(itens);

const URGENCIA_INFO = {
  NORMAL:  { label: 'Normal',   cor: 'var(--gmp-text-light)' },
  URGENTE: { label: 'Urgente',  cor: 'var(--gmp-warning)' },
  CRITICO: { label: 'Crítico',  cor: 'var(--gmp-error)' },
};

// Etapa 58 (RN-05): "Sai de" na entrega. As opções vêm de GET /almoxarifado/estoque/:id/saldos —
// só linhas com endereço e saldo positivo (saldo sem endereço não é lugar de onde ir buscar).
// O value leva endereço e lote juntos porque o mesmo endereço pode ter dois lotes do material.
const valorOrigem = (s) => `${s.localizacao_id}:${s.lote_id ?? ''}`;
// Etapa 201 (RN-201.06/08, B1346): o servidor manda, por linha, o separado de OUTRAS requisições no par (`separado_outras`) e a
// `sobra` (físico − separado das outras). Servidor sem os campos: 0 e o físico — a conta de antes.
const numeroDoServidor = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const outrasDaOpcao = (s) => numeroDoServidor(s.separado_outras) ?? 0;
const sobraDaOpcao = (s) => numeroDoServidor(s.sobra) ?? (Number(s.quantidade) || 0);
const r6 = (x) => Math.round(x * 1e6) / 1e6;
// Etapa 201 (RN-201.06 com a Fase 2): com separado de outras, a sobra primeiro (cabe no celular). `propriaNoPar` só na SEPARAÇÃO: o que
// esta requisição já guardou no par (a C1 desconta, `jaPedido`); na entrega, desde a Etapa 208, só o dos OUTROS itens (`irmaosNoPar`).
// Fase 5 (B1349): só a própria no par (outras 0) também mostra a sobra — "XB-01 — lote L1 (sobra 5 de 6; 1 desta)" —, o mesmo número da
// recusa física do servidor (físico − jaPedido); antes ficava o físico "(6)" e com 0,000001 de outras o rótulo pulava para "sobra 4…".
// Etapa 218 (B1449, C513): o lote com peça presa (quarentena, reprovação, terceiro, inspeção) traz `lote_livre` — o que pode sair do
// LOTE inteiro, menos o separado de outras requisições nele. O rótulo acrescenta "— do lote podem sair 3 (1 bloqueada)". Sem o campo
// (`null`, ou servidor antigo): o rótulo de antes, letra por letra.
const umaPeca = (x) => x > 1e-9 && x < 2 - 1e-9;
const loteLivreDaOpcao = (s) => numeroDoServidor(s && s.lote_livre);
const sufixoDoLote = (s) => {
  const livre = loteLivreDaOpcao(s);
  if (livre === null) return '';
  const bloq = numeroDoServidor(s.lote_bloqueado) ?? 0;
  const insp = numeroDoServidor(s.lote_inspecao) ?? 0;
  const partes = [bloq > 1e-9 ? `${numeroPtBr(bloq)} ${umaPeca(bloq) ? 'bloqueada' : 'bloqueadas'}` : null,
    insp > 1e-9 ? `${numeroPtBr(insp)} em inspeção` : null].filter(Boolean);
  return ` — do lote ${umaPeca(livre) ? 'pode' : 'podem'} sair ${numeroPtBr(livre)}${partes.length ? ` (${partes.join(', ')})` : ''}`;
};
// Etapa 226 (B1492): a linha de lote impedido (bloqueado, reprovado ou vencido — `lote_esta_impedido === true`, da 224) diz a situação com
// as palavras do extrato, no lugar do sufixo da 218 (de um lote impedido nada sai: "podem sair 3" seria falso). Sem o campo: como antes.
const opcaoImpedida = (s) => situacaoDoLote(s) !== null;
const sufixoDaOpcao = (s) => (opcaoImpedida(s) ? ` — ${situacaoDoLote(s)}: não sai` : sufixoDoLote(s));
// Etapa 250 (C514, B1440; RN-250.01/03): com o "Sai de" no automático, quais lotes têm peça presa e quantas — a entrega sai do lote seguinte
// sem dizer por quê. Os campos da 218 (`lote_bloqueado`, `lote_inspecao`, só com `lote_livre` numérico); um lote em várias prateleiras
// aparece uma vez; o lote impedido fica fora (a opção dele já diz "não sai"). null sem nada a dizer (ou servidor sem os campos).
const fraseLotePresoNoAutomatico = (rows) => {
  const vistos = new Set();
  const partes = [];
  for (const s of rows || []) {
    if (s.lote_id == null || vistos.has(String(s.lote_id)) || loteLivreDaOpcao(s) === null || opcaoImpedida(s)) continue;
    vistos.add(String(s.lote_id));
    const bloq = numeroDoServidor(s.lote_bloqueado) ?? 0;
    const insp = numeroDoServidor(s.lote_inspecao) ?? 0;
    const presas = [bloq > 1e-9 ? `${numeroPtBr(bloq)} ${umaPeca(bloq) ? 'bloqueada' : 'bloqueadas'}` : null,
      insp > 1e-9 ? `${numeroPtBr(insp)} em inspeção` : null].filter(Boolean);
    if (presas.length) partes.push(`lote ${s.lote} — ${presas.join(', ')}`);
  }
  return partes.length ? `Peças presas que a entrega automática não leva: ${partes.join('; ')}.` : null;
};
const rotuloOrigem = (s, propriaNoPar = 0) => {
  const base = `${s.localizacao_codigo}${s.lote ? ` — lote ${s.lote}` : ''}`;
  const outras = outrasDaOpcao(s);
  const propria = Number(propriaNoPar) || 0;
  const temOutras = outras > 1e-9;
  const temPropria = propria > 1e-9;
  if (!temOutras && !temPropria) return `${base} (${numeroPtBr(s.quantidade)})${sufixoDaOpcao(s)}`;
  const sobra = Math.max(0, sobraDaOpcao(s) - propria);
  const partes = [temOutras ? `${numeroPtBr(outras)} para outras` : null, temPropria ? `${numeroPtBr(propria)} desta` : null].filter(Boolean);
  return `${base} (sobra ${numeroPtBr(sobra)} de ${numeroPtBr(s.quantidade)}; ${partes.join(', ')})${sufixoDaOpcao(s)}`;
};
// Etapa 226 (B1495): a frase sob o "Sai de" quando a opção escolhida está impedida (null fora disso).
const fraseOpcaoImpedida = (rows, valor) => {
  if (!valor) return null;
  const s = (rows || []).find((r) => valorOrigem(r) === valor);
  if (!s || !opcaoImpedida(s)) return null;
  return `Lote ${s.lote}: ${situacaoDoLote(s)}. Nada sai dele até o lote ser liberado na tela Lotes e Séries — escolha outro endereço.`;
};
const opcoesOrigem = (rows) => (Array.isArray(rows) ? rows : [])
  .filter((s) => s.localizacao_id != null && Number(s.quantidade) > 0);
const lerValorOrigem = (valor) => {
  if (!valor) return null;
  const [loc, lote] = String(valor).split(':');
  const localizacao_origem_id = Number(loc);
  if (!localizacao_origem_id) return null;
  return { localizacao_origem_id, lote_id: lote ? Number(lote) : null };
};

// Etapa 59: a origem planejada na separação só vale enquanto há separado ainda não entregue.
const temPlanejada = (item) => !!item.origem_separacao_id && getSeparado(item) > getEntregue(item);
const valorPlanejada = (item) => `${item.origem_separacao_id}:${item.lote_separacao_id ?? ''}`;
// Etapa 226 (B1493): a opção impedida vem desabilitada (a porta recusa o lote impedido escolhido, `checarOrigemItem`). Na separação, todas
// (Fase 2 I1). Etapa 231 (C532, B1518): na entrega também a planejada do próprio item — a janela não a pré-seleciona mais (abre em
// "Escolha de onde sai"), então não há escolha a "voltar"; a exceção da 226 deixava escolher uma recusa certa.
const opcaoDesabilitada = (s) => opcaoImpedida(s);
// Etapa 231 (C532, B1517): o lote da separação como linha de saldo, pelos campos do detalhe — para o botão de um clique (que não abre janela)
// e para a janela quando a busca de saldos falhou. null quando o lote não está impedido (só `=== true` conta).
const linhaDoLoteDaSeparacao = (item) => (item && item.lote_separacao_esta_impedido === true ? {
  localizacao_codigo: item.origem_separacao_codigo, lote: item.lote_separacao_codigo, lote_esta_impedido: true,
  lote_status: item.lote_separacao_status, lote_validade: item.lote_separacao_validade,
  lote_vencido_sem_liberacao: item.lote_separacao_vencido_sem_liberacao,
} : null);
// Etapa 231 (C532, B1518): a opção da janela de entrega quando a parte planejada pendente está num lote impedido — nada pré-escolhido.
const VALOR_ESCOLHER_ORIGEM = '__escolher__';
// Etapa 287 (C570, B1682): a prateleira da separação foi bloqueada depois (`origem_separacao_bloqueada` do detalhe) — a entrega que sai de lá
// é recusada ("Localização X está bloqueada"). null fora disso.
const fraseOrigemBloqueada = (item) => (item && item.origem_separacao_bloqueada === true
  ? `Já separado de ${item.origem_separacao_codigo}: a prateleira está bloqueada. Essa parte não sai até a prateleira ser desbloqueada na tela `
    + 'Localizações — na entrega, escolha outro endereço.'
  : null);
// Etapa 226 (B1497, Fase 2 I1/I2): a planejada do item está num lote impedido e o "Sai de" não a escolheu (separação em automático; entrega
// em '' sem `automatico`, quando o servidor aplica a planejada) — a parte já separada de lá não sai. null fora disso.
const frasePlanejadaImpedida = (item, rows, saldosFalharam = false) => {
  // Etapa 231 (Fase 2 M4): só com a parte planejada ainda pendente — com ela toda entregue, "essa parte não sai" seria falso.
  if (!temPlanejada(item) || !(pendentePlanejado(item) > 1e-9)) return null;
  // Etapa 231 (B1518; Fase 5): a linha de saldo impedida; senão (busca falha, ou o detalhe relido diz impedido com a janela aberta) o detalhe.
  const linha = saldosFalharam ? null : (rows || []).find((r) => valorOrigem(r) === valorPlanejada(item));
  const s = linha && opcaoImpedida(linha) ? linha : linhaDoLoteDaSeparacao(item);
  if (!s || !opcaoImpedida(s)) return fraseOrigemBloqueada(item); // Etapa 287 (C570): ou a prateleira bloqueada
  return `Já separado de ${s.localizacao_codigo}${s.lote ? ` — lote ${s.lote}` : ''}: ${situacaoDoLote(s)}. Essa parte não sai até o lote `
    + 'ser liberado na tela Lotes e Séries — na entrega, escolha outro endereço.';
};
// O servidor só aplica a planejada até o separado ainda não entregue; acima disso é automático.
const pendenteSeparado = (item) => Math.max(0, getSeparado(item) - getEntregue(item));
// Etapa 196 (RN-196.11, Fase 2 item 5): o que da caixa saiu da origem guardada — a PARTE (`quantidade_origem_separacao`). null com
// origem = dado antigo, vale a caixa inteira (RN-196.10). Por defesa, nunca acima da caixa: min(parte, separado − entregue).
const pendentePlanejado = (item) => {
  const caixa = pendenteSeparado(item);
  const parte = item.quantidade_origem_separacao;
  if (parte == null || parte === '') return caixa;
  const n = Number(parte);
  return Number.isFinite(n) ? Math.max(0, Math.min(n, caixa)) : caixa;
};
// Etapa 231 (C532, B1518): a parte planejada AINDA PENDENTE do item está num lote impedido — pelo detalhe (B1517) OU pela linha de saldo da
// janela (Fase 5: as duas leituras são de horas diferentes — o detalhe é relido ao voltar para a aba, as linhas só ao abrir a janela; na
// dúvida, segura: a porta recusaria). `rows` null/`saldosFalharam`: só o detalhe.
const planejadaPendenteImpedida = (item, rows, saldosFalharam = false) => {
  if (!temPlanejada(item) || !(pendentePlanejado(item) > 1e-9)) return false;
  if (item.origem_separacao_bloqueada === true) return true; // Etapa 287 (C570, B1682): a prateleira da separação bloqueada depois
  if (linhaDoLoteDaSeparacao(item)) return true;
  if (saldosFalharam) return false;
  const s = (rows || []).find((r) => valorOrigem(r) === valorPlanejada(item));
  return !!(s && opcaoImpedida(s));
};
// Etapa 231 (C532, B1520): os itens que a entrega de um clique mandaria com a parte planejada num lote impedido (a porta aplica a planejada e
// recusa a entrega inteira). Pelo detalhe: o botão não abre janela nem busca saldos.
// Etapa 251 (Fase 5, RN-251.15): o servidor marca pelo item sozinho; com a divisão entre irmãos a quantidade pode caber no que a origem
// deixa sair (`lote_separacao_pode_sair`) — aí o um clique e a planejada passam, e o automático, abaixo da caixa, seria recusado.
const naoCobreNaQuantidade = (item, quantidade) => item.lote_separacao_nao_cobre === true
  && (parseFloat(quantidade) || 0) > (Number(item.lote_separacao_pode_sair) || 0) + 1e-9;
const itensEntregaDiretaImpedida = (itens) => {
  const qtds = quantidadesIniciaisEntrega(itens);
  return (itens || []).filter((i) => (parseFloat(qtds[i.id]) || 0) > 0 && temPlanejada(i) && pendentePlanejado(i) > 1e-9
    && (i.lote_separacao_esta_impedido === true || naoCobreNaQuantidade(i, qtds[i.id]) || i.origem_separacao_bloqueada === true));
};
// Etapa 251 (RN-251.12; C518): a parte guardada num lote cuja peça presa não a deixa sair (`lote_separacao_nao_cobre` do detalhe) — a entrega
// de um clique sai da origem da separação e é recusada ("não serve mais"); o caminho é a janela, no automático.
const fraseEntregaDiretaNaoCobre = (i) => {
  const parte = pendentePlanejado(i);
  const pode = Math.max(0, Number(i.lote_separacao_pode_sair) || 0);
  const un = i.unidade ? ` ${i.unidade}` : '';
  const separadas = Math.abs(parte - 1) < 1e-9 ? `da 1${un} separada dele` : `das ${numeroPtBr(parte)}${un} separadas dele`;
  const sai = pode <= 1e-9 ? 'nenhuma pode sair' : `só ${numeroPtBr(pode)} ${Math.abs(pode - 1) < 1e-9 ? 'pode' : 'podem'} sair`;
  return `${i.material_nome}: separado de ${i.origem_separacao_codigo} — lote ${i.lote_separacao_codigo}: ${separadas}, ${sai} (peça presa no `
    + 'lote). A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde sai…".';
};
const fraseEntregaDiretaImpedida = (i) => {
  // Etapa 287 (C570, B1682): só a prateleira bloqueada (o lote impedido ou com peça presa diz a frase dele)
  if (i.lote_separacao_esta_impedido !== true && i.lote_separacao_nao_cobre !== true && i.origem_separacao_bloqueada === true) {
    return `${i.material_nome}: separado de ${i.origem_separacao_codigo} — a prateleira está bloqueada. A entrega direta sairia de lá e seria `
      + 'recusada — use "Entregar escolhendo de onde sai…".';
  }
  return (i.lote_separacao_esta_impedido !== true && i.lote_separacao_nao_cobre === true
    ? fraseEntregaDiretaNaoCobre(i)
    : `${i.material_nome}: separado de ${i.origem_separacao_codigo} — lote ${i.lote_separacao_codigo} `
    + `(${situacaoDoLote(linhaDoLoteDaSeparacao(i))}). A entrega direta sairia de lá e seria recusada — use "Entregar escolhendo de onde sai…".`);
};
// Etapa 98 (T4): a caixa do item na régua do servidor (`Q.qtd`, 6 casas) — o que o "Devolver à prateleira" pode tirar.
const caixaDoItem = (item) => Math.round(pendenteSeparado(item) * 1e6) / 1e6;
const MOTIVO_DEVOLUCAO_MAX = 500;
// Opção do "Sai de" quando a busca de saldos falhou num item com planejada: selecionada, não manda
// chave (o servidor aplica a planejada) — e faz "Qualquer endereço" virar uma troca de verdade.
const VALOR_PLANEJADA_SEM_SALDOS = '__planejada__';

// Etapa 63 (RN-01/03): a entrega de um item com planejada sai de OUTRO par — outro endereço; o mesmo
// endereço com outro lote quando a planejada tem lote (planejada sem lote = qualquer lote ali); ou
// "automático" dito ao servidor (`origem_automatica`). É quando o servidor registra a substituição e a
// tela pede o motivo. "Qualquer endereço" SEM `automatico` (pré-seleção acima do pendente) e a opção
// "Planejada da separação" não mandam chave: o servidor aplica a planejada — não é troca.
const MOTIVO_SUBSTITUICAO_MAX = 500;
const outroParDaPlanejada = (item, escolha) => {
  if (!temPlanejada(item) || !escolha || escolha.valor === VALOR_PLANEJADA_SEM_SALDOS) return false;
  const origem = lerValorOrigem(escolha.valor);
  if (!origem) return !!escolha.automatico;
  if (origem.localizacao_origem_id !== Number(item.origem_separacao_id)) return true;
  return item.lote_separacao_id != null && Number(origem.lote_id || 0) !== Number(item.lote_separacao_id);
};
// Etapa 196 (Fase 5, K5): outro par só é troca no que passa da parte SEM origem da caixa — a régua do servidor (RN-196.07):
// max(0, min(qtd, caixa) − (caixa − parte)). Antes o "Motivo da troca" aparecia com caixa 6, parte 3 e 3 de B: o servidor
// dava troca 0, não gravava linha e o motivo digitado se perdia.
const trocaDaPlanejada = (item, escolha, qtd) => {
  if (!outroParDaPlanejada(item, escolha)) return false;
  const caixa = pendenteSeparado(item);
  const q = Number(qtd) || 0;
  return Math.max(0, Math.min(q, caixa) - (caixa - pendentePlanejado(item))) > 1e-9;
};

// Etapa 65 (RN-04): a régua da SEPARAÇÃO (a do servidor na rodada) — mesmo par só com o mesmo
// endereço E o mesmo lote (Number(x || 0) dos dois lados: planejada sem lote só casa com a opção sem
// lote). Vazio/automático é troca: a rodada apaga a planejada e o separado pendente passa a sair
// automático na entrega. Não é a régua da entrega (`trocaDaPlanejada`: lá planejada sem lote vale
// qualquer lote do endereço, e há `automatico` e a opção sem saldos).
// Fase 5 da Etapa 65: a versão "planejada sem lote vale qualquer lote" também na separação foi
// descartada no servidor (quebrava a entrega de um clique); a tela segue a régua estrita.
// Etapa 196 (RN-196.03/12, B1314): a rodada de outro par NÃO apaga mais a planejada nem grava troca — a régua continua só para
// decidir o aviso "esta parte sai no automático na entrega" (sem motivo). O nome ficou pela história.
const trocaNaSeparacao = (item, valor) => {
  if (!temPlanejada(item)) return false;
  const origem = lerValorOrigem(valor);
  if (!origem) return true;
  if (origem.localizacao_origem_id !== Number(item.origem_separacao_id)) return true;
  return Number(origem.lote_id || 0) !== Number(item.lote_separacao_id || 0);
};
// Etapa 65 (Fase 2, CRÍTICO 2): a opção do "Sai de" da separação que é a planejada — o par exato
// (planejada sem lote = a opção do endereço sem lote; uma opção com lote ali seria troca). Fora das
// opções (sem saldo lá) = '' (automático).
// Fase 5 da Etapa 65 (IMPORTANTE): só quando a planejada COBRE a quantidade sugerida — o separado
// pendente continua no saldo da origem (separar não move estoque), e o servidor recusa "O saldo em A
// (0) não cobre a quantidade (5)" quando A só tem o que já está na caixa. Não cobre = automático (o
// aviso de troca aparece, honesto).
const valorPlanejadaNaSeparacao = (item, rows, qtdSugerida = 0, outrosMesmoMaterial = 0, itensDaReq = null) => {
  const valor = valorPlanejada(item);
  const opcao = (rows || []).find((s) => valorOrigem(s) === valor);
  if (!opcao) return '';
  // Etapa 226 (B1494): a planejada num lote impedido não é pré-selecionada — a porta recusaria a rodada inteira.
  if (opcaoImpedida(opcao)) return '';
  const cobre = maxSeparavelNaTela(item, valor, rows, outrosMesmoMaterial, itensDaReq) + 1e-9 >= (Number(qtdSugerida) || 0);
  return cobre ? valor : '';
};

// Etapa 267 (C473, RN-267.01/03/04, B1631): a recusa que diz que o saldo da prateleira (ou do lote) mudou — separado para outra
// requisição ("… já está separado dali para outra requisição …", "… já separadas dele para outras requisições …", "… para outra peça
// desta requisição") ou o físico que não cobre mais ("O saldo em X (2) não cobre a quantidade (4) …", Fase 2 da 267). Com ela a janela
// relê o "Sai de" (e, na separação, a sugestão). Recusa por motivo, quantidade ou permissão não casa: nada a reler.
// Toda frase de saldo do servidor termina em "não cobre a quantidade" (a do separado de outras, a do lote, a física) — uma régua só.
export const recusaReleOSaiDe = (mensagem) => /não cobre (?:mais )?a quantidade/
  .test(String(mensagem || ''));

// Etapa 189 (T2; RN-189.02/04 com as emendas M1, M2 e I3 da Fase 2; B1261): o "Sai de" da separação parte do par que a fila
// sugere (GET /requisicoes/:id/sugestao-coleta) — só no item SEM planejada pendente e SEM separado pendente (M2: a rodada com
// separado pendente sem planejada grava planejada nula de novo, e a frase prometeria o que não acontece), quando a sugestão cobre
// (`cobre: true`, sem aviso), o par está nas opções e cobre a quantidade pré-preenchida somada ao que já está no mesmo par
// (`jaNoPar`: a régua `pedidoPorOrigem` do servidor — irmãos com o par no select e o separado pendente dos irmãos planejados nele).
// O alerta de retenção (I-a da 188) NÃO impede: o livro fica certo qualquer que seja a peça boa pega dali; a janela mostra o alerta.
export const valorSugeridoNaSeparacao = (item, sugestao, rows, qtdSugerida = 0, outrosMesmoMaterial = 0, jaNoPar = 0, itensDaReq = null) => {
  // RN-189.03 (B1263): `temPlanejada` implica separado pendente > 0, então esta guarda (a do M2) também é a da planejada.
  if (!sugestao || pendenteSeparado(item) > 1e-9) return '';
  const p = sugestao.pegar_em;
  if (!p || p.cobre !== true || sugestao.pegar_em_aviso != null) return '';
  const valor = `${p.localizacao_id}:${p.lote_id ?? ''}`;
  const opcao = (rows || []).find((s) => valorOrigem(s) === valor);
  if (!opcao) return '';
  // Etapa 226 (B1494): nem a sugestão num lote impedido (o servidor da sugestão já pula; a tela confere).
  if (opcaoImpedida(opcao)) return '';
  const qtd = Number(qtdSugerida) || 0;
  if (maxSeparavelNaTela(item, valor, rows, outrosMesmoMaterial, itensDaReq) + 1e-9 < qtd) return '';
  // Etapa 201 (RN-201.08): a sobra (o físico menos o separado das outras), não o físico — a C1 recusaria o resto.
  if (sobraDaOpcao(opcao) + 1e-9 < (Number(jaNoPar) || 0) + qtd) return '';
  return valor;
};
// O que já está no par para os IRMÃOS do mesmo material (M1): a quantidade de quem tem o par no "Sai de" agora + o separado pendente
// de quem tem o par como planejada (o servidor soma os dois em `checarOrigemItem`).
const jaNoParDosIrmaos = (itens, item, valor, origens, quantidades) => (itens || [])
  .filter((i) => i.id !== item.id && Number(i.material_id) === Number(item.material_id))
  .reduce((s, i) => s
    + (origens[i.id] === valor ? Math.max(0, parseFloat((quantidades || {})[i.id]) || 0) : 0)
    + (temPlanejada(i) && valorPlanejada(i) === valor ? pendentePlanejado(i) : 0), 0);
// Etapa 201 (Fase 2, RN-201.06): o que ESTA requisição já guardou no par da opção — a parte planejada de todos os itens do material
// com aquela planejada (a mesma conta do `pedidoSeparacao` do servidor). Só o rótulo da separação desconta.
const propriaNoPar = (itens, materialId, valor) => (itens || [])
  .filter((i) => Number(i.material_id) === Number(materialId) && temPlanejada(i) && valorPlanejada(i) === valor)
  .reduce((s, i) => s + pendentePlanejado(i), 0);
// Etapa 208 (B1411): na ENTREGA, o separado pelas outras peças desta requisição no par (o próprio item fora) — a E1 do servidor desconta
// a guarda dos irmãos (B1407). Estático: se o irmão sai nesta mesma entrega a porta conta o que ele pede, e o rótulo pode prometer menos,
// nunca mais.
// Etapa 394 (D (366) 4, B1948): e as OUTRAS prateleiras desses itens no par (`partes_separacao` do detalhe, já limitadas à caixa) — a
// E1 do servidor as desconta desde a Etapa 366 (B1807); antes o rótulo mostrava a sobra sem elas e a entrega recusava no Confirmar.
const partesDoItemNoPar = (j, valor) => partesDaSeparacao(j)
  .filter((p) => `${p.localizacao_id}:${p.lote_id ?? ''}` === valor).reduce((s, p) => s + Number(p.quantidade), 0);
const irmaosNoPar = (itens, item, valor) => {
  const outros = (itens || []).filter((i) => Number(i.id) !== Number(item.id));
  return propriaNoPar(outros, item.material_id, valor) + outros.filter((i) => Number(i.material_id) === Number(item.material_id))
    .reduce((s, i) => s + partesDoItemNoPar(i, valor), 0);
};
// Etapa 394 (D (366) 1 e 4, B1947/B1948): as outras prateleiras do item `j` que FICAM no par depois desta entrega, na régua do servidor
// (`guardaDosIrmaosNoPar`): com o "Sai de" neste par, o que passa do que ele tira daqui (o que tira está em `saiDoLugarNaEntrega`); com o "Sai
// de" noutro lugar que não a origem dele, a caixa encolhe antes — sai primeiro o que não tem prateleira, depois as outras partes da última
// para a primeira (RN-270.03); no automático, na origem dele, ou fora desta entrega: inteiras (a '2p' as leva, ou ficam).
const partesQueFicamNoPar = (j, valor, quantidades, origens) => {
  const partes = partesDaSeparacao(j);
  const doPar = (ps) => ps.filter((p) => `${p.localizacao_id}:${p.lote_id ?? ''}` === valor).reduce((s, p) => s + Number(p.quantidade), 0);
  const q = Math.max(0, parseFloat((quantidades || {})[j.id]) || 0);
  const esc = (origens || {})[j.id];
  if (!(q > 0) || !esc?.valor || !lerValorOrigem(esc.valor)) return doPar(partes);
  if (esc.valor === valor) return Math.max(0, doPar(partes) - q);
  if (temPlanejada(j) && esc.valor === valorPlanejada(j)) return doPar(partes);
  const caixa = pendenteSeparado(j);
  const semPrateleira = Math.max(0, caixa - (temPlanejada(j) ? pendentePlanejado(j) : 0)
    - partes.reduce((s, p) => s + Number(p.quantidade), 0));
  // o "Sai de" que é outra prateleira DELE (não esta) consome essa parte primeiro (Etapa 270, Fase 5, achado 1); o resto, como acima
  let sai = Math.min(q, caixa);
  const consumidas = partes.map((p) => {
    if (`${p.localizacao_id}:${p.lote_id ?? ''}` !== esc.valor) return p;
    const tira = Math.min(sai, Number(p.quantidade));
    sai -= tira;
    return { ...p, quantidade: Number(p.quantidade) - tira };
  });
  let corta = Math.max(0, sai - semPrateleira);
  const ficam = [...consumidas].reverse().map((p) => {
    const tira = Math.min(corta, Number(p.quantidade));
    corta -= tira;
    return { ...p, quantidade: Number(p.quantidade) - tira };
  });
  return doPar(ficam);
};
// Etapa 268 (RN-268.10, B1636): quanto o OUTRO item `j` desta entrega tira de um lugar (`casa(valor)` diz se a escolha é dali). Com o "Sai
// de" numa prateleira da lista: a quantidade dele, se é dali. Sem escolha (ou "Planejada da separação") e sem automático, o servidor aplica a
// planejada até a parte: min(quantidade, parte), se a planejada é dali. Automático ou "Escolha de onde sai": 0 (o teto pode prometer mais).
const saiDoLugarNaEntrega = (j, casa, quantidades, origens) => {
  const q = Math.max(0, parseFloat((quantidades || {})[j.id]) || 0);
  if (!(q > 0)) return 0;
  const esc = (origens || {})[j.id];
  if (esc?.valor && lerValorOrigem(esc.valor)) return casa(esc.valor) ? q : 0;
  const aplicaPlanejada = (!esc?.valor || esc.valor === VALOR_PLANEJADA_SEM_SALDOS) && !esc?.automatico;
  return aplicaPlanejada && temPlanejada(j) && casa(valorPlanejada(j)) ? Math.min(q, pendentePlanejado(j)) : 0;
};
// O que o outro item `j` ocupa no lugar: a parte que FICA guardada lá no pior caso (parte − o que ele entrega agora; o servidor guarda
// min(parte, caixa − troca), nunca menos) + o que ele tira de lá nesta entrega.
const ocupadoNaEntrega = (j, guardaAqui, casa, quantidades, origens) => {
  const q = Math.max(0, parseFloat((quantidades || {})[j.id]) || 0);
  const fica = temPlanejada(j) && guardaAqui(j) ? Math.max(0, pendentePlanejado(j) - q) : 0;
  return fica + saiDoLugarNaEntrega(j, casa, quantidades, origens);
};
// Etapa 268 (RN-268.10/13, B1635/B1636/B1638; D (251) 1, B1579): o TETO do que pode sair da opção escolhida no "Sai de" da entrega, na régua
// da E1 do servidor (a sobra do par menos o que os outros itens desta requisição ocupam nele) e, com peça presa no lote (`lote_livre`), na da
// 218 (o livre do lote menos o que os outros itens ocupam no lote). Na própria origem da separação (o par exato) a porta só confere a E1 acima
// da parte: o teto é o maior entre a parte e a conta. null = sem limite (automático, escolha especial, opção impedida ou fora da lista).
export const limiteDaOrigemNaEntrega = (item, valor, saldos, itens, quantidades, origens) => {
  if (!valor || !lerValorOrigem(valor)) return null;
  const opcao = (saldos || []).find((s) => valorOrigem(s) === valor);
  if (!opcao || opcaoImpedida(opcao)) return null;
  const outros = (itens || []).filter((j) => Number(j.id) !== Number(item.id) && Number(j.material_id) === Number(item.material_id));
  const noPar = outros.reduce((s, j) => s + ocupadoNaEntrega(j, (x) => valorPlanejada(x) === valor, (v) => v === valor,
    quantidades, origens) + partesQueFicamNoPar(j, valor, quantidades, origens), 0); // Etapa 394 (B1948): e as outras prateleiras
  let teto = sobraDaOpcao(opcao) - noPar;
  const livreDoLote = loteLivreDaOpcao(opcao);
  if (livreDoLote !== null && opcao.lote_id != null) {
    const lote = Number(opcao.lote_id);
    const noLote = outros.reduce((s, j) => s + ocupadoNaEntrega(j,
      (x) => x.lote_separacao_id != null && Number(x.lote_separacao_id) === lote,
      (v) => Number(lerValorOrigem(v)?.lote_id || 0) === lote, quantidades, origens), 0);
    teto = Math.min(teto, livreDoLote - noLote);
  }
  teto = Math.max(0, r6(teto));
  const propriaOrigem = temPlanejada(item) && pendentePlanejado(item) > 1e-9 && valorPlanejada(item) === valor;
  return propriaOrigem ? Math.max(teto, r6(pendentePlanejado(item))) : teto;
};
// M4 da Fase 2: a quantidade da frase como a fila a mostra (pt-BR, até 3 casas) — o `fmtQtd` de utils/coletaTexto.js (T3).
const fmtQtdSugestao = fmtQtd;
const FRASE_SUGERIDO = 'Sugerido pela fila de separação. Se pegou de outro endereço, troque aqui.';
// Etapa 196 (RN-196.12): separar o resto de outro endereço não troca mais a origem — a parte já separada continua saindo dela.
// Etapa 270 (RN-270.10, B1645): o resto separado de outro endereço sai de lá na entrega (se ainda estiver lá) — não mais no automático.
const FRASE_PARCIAL = ' Se o resto vier de outro endereço, esta parte continua saindo daqui e o resto sai de lá na entrega (se ainda estiver lá; senão, no automático).';

// Etapa 270 (RN-270.04/16): as OUTRAS prateleiras de onde a caixa do item foi separada (`partes_separacao` do detalhe; a origem do item é a 1ª).
const rotuloDoPar = (codigo, lote) => `${codigo}${lote ? ` — lote ${lote}` : ''}`;
const partesDaSeparacao = (item) => (Array.isArray(item?.partes_separacao) ? item.partes_separacao : [])
  .filter((p) => Number(p.quantidade) > 1e-9);
const comUnidade = (q, un) => `${fmtQtd(q)}${un ? ` ${un}` : ''}`;
const juntarComE = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);
/** RN-270.04: "separado de A-01 (3 UN) · B-02 (2 UN)" — o mesmo par somado; null sem outras partes (a frase de antes, byte a byte). */
export const textoSeparadoDe = (item) => {
  const partes = partesDaSeparacao(item);
  if (!partes.length) return null;
  const un = item.unidade || item.material_unidade;
  const lista = [];
  const soma = (rot, q) => {
    const x = lista.find((l) => l.rot === rot);
    if (x) x.q = r6(x.q + q); else lista.push({ rot, q: r6(q) });
  };
  if (item.origem_separacao_codigo && temPlanejada(item) && pendentePlanejado(item) > 1e-9) {
    soma(rotuloDoPar(item.origem_separacao_codigo, item.lote_separacao_codigo), pendentePlanejado(item));
  }
  partes.forEach((p) => soma(rotuloDoPar(p.localizacao_codigo, p.lote_codigo), Number(p.quantidade)));
  return `separado de ${lista.map((l) => `${l.rot} (${comUnidade(l.q, un)})`).join(' · ')}`;
};
/**
 * RN-270.16: a dica da entrega sem "Sai de" escolhido, com outras partes — quanto sai da origem, quanto de cada outra prateleira (na ordem,
 * até a quantidade) e se sobra para o automático. null sem outras partes (ou quantidade que não chega nelas): a frase de antes.
 */
export const textoDicaEntregaComPartes = (item, qtd) => {
  const partes = partesDaSeparacao(item);
  if (!partes.length) return null;
  const un = item.unidade || item.material_unidade;
  const daOrigem = temPlanejada(item) ? r6(Math.min(Math.max(0, qtd), pendentePlanejado(item))) : 0;
  let resto = r6(Math.max(0, qtd) - daOrigem);
  const pedacos = [];
  for (const p of partes) {
    if (resto <= 1e-9) break;
    const q = r6(Math.min(resto, Number(p.quantidade)));
    pedacos.push(`${comUnidade(q, un)} de ${rotuloDoPar(p.localizacao_codigo, p.lote_codigo)}`);
    resto = r6(resto - q);
  }
  if (!pedacos.length) return null;
  const fim = resto > 1e-9 ? '; o restante, automático' : '';
  if (daOrigem > 1e-9) {
    const origem = rotuloDoPar(item.origem_separacao_codigo, item.lote_separacao_codigo);
    return `${comUnidade(daOrigem, un)} sai de ${origem} (o que foi separado de lá); ${juntarComE(pedacos)}, se ainda estiverem lá${fim}. `
      + `Se em ${origem} não houver mais essa quantidade, a entrega é recusada — escolha de onde sai.`;
  }
  return `Sai ${juntarComE(pedacos)}, se ainda estiverem lá (o que foi separado de lá)${fim}.`;
};

// Etapa 61 (RN-04): material com controle de série sai dizendo QUAIS séries saem. As séries vêm de
// GET /materiais/:id/series?status=EM_ESTOQUE; com um lote escolhido no "Sai de", só as desse lote
// (o servidor recusa séries de lotes diferentes). O endereço da série é só dica: a transferência
// não move a série, então ele não filtra.
const seriesDoLote = (info, loteId) => (info?.series || [])
  .filter((s) => !loteId || Number(s.lote_id) === Number(loteId));
// Etapa 232 (D (231) 1, B1523/B1524): a série cujo lote está impedido (bloqueado, reprovado ou vencido — `lote_esta_impedido === true` na
// listagem de séries, a régua da 224) vem apagada: a porta pega o lote das séries e recusaria. Sem o campo (resposta antiga): como antes.
const serieImpedida = (s) => situacaoDoLote(s) !== null;
const rotuloSerieImpedida = (s) => ` · lote ${s.lote_codigo} — ${situacaoDoLote(s)}: não sai`;
const FRASE_SERIES_IMPEDIDAS = 'Séries de lote bloqueado, reprovado ou vencido vêm apagadas: só saem depois que o lote for liberado na tela '
  + 'Lotes e Séries.';
// Etapa 289 (C567, B1687; RN-289.08): a série de um lote que só tem peças em prateleira bloqueada (`lote_so_em_prateleira_bloqueada === true` na
// listagem de séries — a regra do motor para a saída pelo lote sem endereço) vem apagada: a porta a recusaria. Só `=== true` conta; o lote
// impedido diz a situação dele (a regra da 232 vem primeiro). Sem o campo (resposta antiga): como antes.
const serieSoNaBloqueada = (s) => !!s && s.lote_so_em_prateleira_bloqueada === true && !serieImpedida(s);
const serieNaoSai = (s) => serieImpedida(s) || serieSoNaBloqueada(s);
const rotuloSerieSoNaBloqueada = (s) => ` · lote ${s.lote_codigo} — só em prateleira bloqueada: não sai`;
const FRASE_SERIES_SO_NA_BLOQUEADA = 'Séries de lote guardado só em prateleira bloqueada vêm apagadas: só saem depois que a prateleira for '
  + 'desbloqueada na tela Localizações.';
// Etapa 326 (D (289) 2, B1708; RN-326.04..07): a série de um lote cujas peças em prateleira livre já saem por um item ACIMA da mesma entrega.
const rotuloSerieLoteEsvaziado = (s) => ` · lote ${s.lote_codigo} — o que está em prateleira livre já sai por um item acima: não sai`;
const FRASE_SERIES_LOTE_ESVAZIADO = 'Séries de lote cujas peças em prateleira livre já saem por um item acima desta entrega vêm apagadas: o resto '
  + 'do lote está em prateleira bloqueada. Escolha séries de outro lote, ou desmarque as do item acima.';
// Etapa 369 (D (365) 2, B1814; RN-369.07/.08): no PRÓPRIO item, as outras séries do lote marcadas nele já levam o que ele tem em prateleira livre.
const rotuloSerieLoteEsvaziadoNoItem = (s) => ` · lote ${s.lote_codigo} — o que está em prateleira livre já sai por outra série deste item: não sai`;
const FRASE_SERIES_LOTE_ESVAZIADO_NO_ITEM = 'Este item já tem marcadas todas as séries que o lote tem em prateleira livre: o resto do lote está em '
  + 'prateleira bloqueada. Escolha as outras séries de outro lote.';

// Etapa 60 (RN-01/04): o máximo separável que a tela conhece, na mesma régua do servidor:
// base = min(pendente de separação, saldo − o que OUTROS itens do mesmo material separam nesta
// rodada); com um "Sai de" escolhido, também a quantidade da opção menos o separado pendente de quem
// já planejou o mesmo par — aqui só o do próprio item. Dizia "outras requisições a tela não conhece": deixou de valer na Etapa 201
// (RN-201.08) — a opção traz a `sobra` (físico menos o separado das outras) e a régua usa ela.
// O servidor recalcula na hora (é ele quem grava `maximo`/`divergente`); aqui só decide quando
// pedir o motivo, que é opcional.
const MOTIVO_DIVERGENCIA_MAX = 500;
// Etapa 218 (B1449, Fase 2 item 8): o que ESTA requisição já guardou no LOTE (qualquer endereço) — a semeadura do servidor na régua do lote.
const propriaNoLote = (itens, materialId, loteId) => (itens || [])
  .filter((i) => Number(i.material_id) === Number(materialId) && temPlanejada(i) && Number(i.lote_separacao_id) === Number(loteId))
  .reduce((s, i) => s + pendentePlanejado(i), 0);
// Etapa 218 (B1449): com `lote_livre` na opção (lote com peça presa), o máximo também é o que pode sair do lote menos o que esta
// requisição já guardou nele (`itensDaReq`; sem eles, só o do próprio item). Os irmãos escolhendo o mesmo lote neste modal não entram:
// a tela pode prometer mais, nunca menos — a porta recusa com a literal (D (218)).
const maxSeparavelNaTela = (item, valorOrigemEscolhida, saldos, outrosMesmoMaterial = 0, itensDaReq = null) => {
  const semLote = maxSeparavelNoPar(item, valorOrigemEscolhida, saldos, outrosMesmoMaterial);
  const opcao = valorOrigemEscolhida ? (saldos || []).find((s) => valorOrigem(s) === valorOrigemEscolhida) : null;
  const livreDoLote = loteLivreDaOpcao(opcao);
  if (livreDoLote === null) return semLote;
  const propriaLote = itensDaReq ? propriaNoLote(itensDaReq, item.material_id, opcao.lote_id)
    : (temPlanejada(item) && Number(item.lote_separacao_id) === Number(opcao.lote_id) ? pendentePlanejado(item) : 0);
  return Math.min(semLote, Math.max(0, livreDoLote - propriaLote));
};
const maxSeparavelNoPar = (item, valorOrigemEscolhida, saldos, outrosMesmoMaterial = 0) => {
  const pendenteSeparacao = Math.max(0, Number(item.quantidade_solicitada) - getSeparado(item));
  // Etapa 127 (RN-17): `outrosMesmoMaterial` é o que os irmãos tiram do livre (`tiraDoLivre`); a reserva própria fica.
  const propria = reservaPropriaSeparavel(item);
  const livre = propria + Math.max(0, saldoSeparavel(item) - propria - (Number(outrosMesmoMaterial) || 0));
  const base = Math.min(pendenteSeparacao, livre);
  if (!valorOrigemEscolhida) return base;
  const opcao = (saldos || []).find((s) => valorOrigem(s) === valorOrigemEscolhida);
  if (!opcao) return base;
  // Etapa 196 (RN-196.09/11): o comprometido no par é a parte da origem, não a caixa inteira.
  const jaPlanejadoNoPar = temPlanejada(item) && valorPlanejada(item) === valorOrigemEscolhida
    ? pendentePlanejado(item) : 0;
  // Etapa 201 (RN-201.08, B1346): a sobra da opção (o servidor já desconta as outras no máximo gravado, `:1511-1524`).
  return Math.min(base, Math.max(0, sobraDaOpcao(opcao) - jaPlanejadoNoPar));
};
// Etapa 73 (RN-07, B358): dizia "a chegada do material não muda o status". DEIXOU DE VALER na Etapa 74:
// a nota que chega RESERVA o que entrou livre para quem esperava e a requisição vai a
// PARCIALMENTE/TOTALMENTE_RESERVADA. AGUARDANDO_COMPRA/ESTOQUE com saldo agora só acontece quando o material
// chegou por outra porta (ajuste, devolução, inspeção liberada) ou a reserva na chegada falhou.
// É o detalhe que diz que chegou: por item, o que dá para separar AGORA na régua da tela
// (`maxSeparavelNaTela`, sem "Sai de"), com os itens do mesmo material dividindo o saldo — o que um
// item leva sai do livre do seguinte, para 4 que chegaram não virarem 8. Só os itens com algo > 0.
const separavelAgoraPorItem = (itens) => {
  const jaContado = {};
  return (itens || []).reduce((acc, item) => {
    const outros = jaContado[item.material_id] || 0;
    const quantidade = maxSeparavelNaTela(item, null, null, outros);
    jaContado[item.material_id] = outros + tiraDoLivre(item, quantidade);
    if (quantidade > 1e-9) acc.push({ item, quantidade: Number(quantidade.toFixed(4)) });
    return acc;
  }, []);
};
// Etapa 95 (T3, RN-02): o pré-preenchimento do modal de separação divide o separável entre os itens do mesmo
// material, na ordem do pedido (a régua de `separavelAgoraPorItem`) — a porta divide a rodada, e com 4 + 4 sobre
// um teto de 4 ela recusaria o segundo item (M4).
const quantidadesIniciaisSeparacao = (itens) => {
  const jaContado = {};
  const qtds = {};
  (itens || []).forEach((item) => {
    const outros = jaContado[item.material_id] || 0;
    const quantidade = maxSeparavelNaTela(item, null, null, outros);
    jaContado[item.material_id] = outros + tiraDoLivre(item, quantidade);
    qtds[item.id] = quantidade;
  });
  return qtds;
};
// O que os OUTROS itens do mesmo material estão separando no modal agora (dividem o saldo) — Etapa 127 (RN-17): só o que passa da
// reserva própria de cada um.
const separandoOutrosDoMaterial = (itens, item, quantidades) => (itens || [])
  .filter((i) => i.id !== item.id && Number(i.material_id) === Number(item.material_id))
  .reduce((s, i) => s + tiraDoLivre(i, Math.max(0, parseFloat((quantidades || {})[i.id]) || 0)), 0);
// Só abaixo do máximo e acima de zero: quantidade 0 não vai no payload, então não há onde levar o motivo.
const separacaoDivergente = (qtdDigitada, maximo) => {
  const q = parseFloat(qtdDigitada) || 0;
  return q > 0 && q < maximo - 1e-9;
};

const formatMoeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const RequisicoesList = () => {
  const { pode, bloquearSeNaoPode } = useAlmoxPermissoes();
  const { user } = useAuth();
  const navigate = useNavigate();
  const ctx = useRequisicoesMaterialContext();
  const warehouseMode = !!ctx.warehouseMode;
  const apiPrefix = warehouseMode ? '/almoxarifado/requisicoes' : '/requisicoes-material';
  const novaPath = warehouseMode
    ? '/almoxarifado/requisicoes/nova'
    : `${ctx.basePath}/requisicoes-material/nova`;
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = canDeleteAlmoxRequisicao(user);

  const [requisicoes, setRequisicoes] = useState([]);
  const [loading, setLoading] = useState(true);
  // Etapa 161 (RN-161.02, C396): a troca de filtro e as ~20 acoes que recarregam podem cruzar pedidos — so o ultimo mexe na lista
  const novoPedidoLista = useUltimoPedido();
  const [filtroStatus, setFiltroStatus] = useState(searchParams.get('status') || '');
  const [filtroTipo, setFiltroTipo] = useState(searchParams.get('tipo') || '');
  const [filtroAprovacoesValor, setFiltroAprovacoesValor] = useState(
    searchParams.get('aprovacoes_valor') === '1'
  );
  const [souAprovadorValor, setSouAprovadorValor] = useState(false);
  // Fora do almoxarifado, quem não abre a requisição dos outros só tem as suas: o filtro não aparece.
  const escolheMinhas = warehouseMode || abreRequisicaoAlheia(user);
  const [filtroMinha, setFiltroMinha] = useState(
    warehouseMode ? searchParams.get('minha') === '1' : true
  );
  const [selectedId, setSelectedId] = useState(() => {
    const id = searchParams.get('id');
    return id ? parseInt(id, 10) || null : null;
  });
  const [detalhe, setDetalhe] = useState(null);
  const [loadingDetalhe, setLoadingDetalhe] = useState(false);
  const loadedDetalheIdRef = useRef(null);
  const detalheFetchSeqRef = useRef(0);
  // Etapa 35 (RN-01): a query que ESTA tela acabou de escrever na URL, aguardando o efeito de
  // deep-link consumi-la. Existe porque `abrirDetalhe` chama `syncSearchParams`, que reescreve
  // `?id=`, e isso reacende o efeito de deep-link — que chamava `abrirDetalhe` de novo: DOIS
  // `GET /almoxarifado/requisicoes/:id` por clique, desde que o deep-link existe.
  //
  // Guarda a STRING, e não um booleano, por um motivo medido: `syncSearchParams` só escreve
  // quando a query muda, então um booleano armado incondicionalmente (clique na linha já
  // aberta, refetch por foco da janela) FICARIA armado e engoliria o próximo deep-link legítimo
  // (back/forward). Com a string, a flag só é consumida pela query que ela mesma escreveu.
  const navInternaRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const [showRejeitar, setShowRejeitar] = useState(false);
  const [showRejeitarValor, setShowRejeitarValor] = useState(false);
  const [motivoRejeicao, setMotivoRejeicao] = useState('');
  const [motivoRejeicaoValor, setMotivoRejeicaoValor] = useState('');
  const [showEntregar, setShowEntregar] = useState(false);
  const [showSeparar, setShowSeparar] = useState(false);
  const [showExcluir, setShowExcluir] = useState(false);
  const [excluirTarget, setExcluirTarget] = useState(null);
  const [justificativaExclusao, setJustificativaExclusao] = useState('');
  const [showEncerrar, setShowEncerrar] = useState(false);
  const [motivoEncerramento, setMotivoEncerramento] = useState('');
  const [confirmDialog, setConfirmDialog] = useState(null);
  // Etapa 98 (T4): devolver da caixa à prateleira — o item do modal, a quantidade e o motivo.
  const [devolverItem, setDevolverItem] = useState(null);
  const [qtdDevolver, setQtdDevolver] = useState('');
  const [motivoDevolver, setMotivoDevolver] = useState('');
  const [quantidadesEntrega, setQuantidadesEntrega] = useState({});
  // Etapa 58 (RN-05): origem escolhida por item ({ [itemId]: { valor, codigo } }) e as opções por
  // material. `saldosEntregaSeqRef` descarta a resposta de uma abertura anterior do modal.
  const [origensEntrega, setOrigensEntrega] = useState({});
  // Etapa 63 (RN-03): motivo da troca da origem separada, por item (só vai quando há troca).
  const [motivosSubstituicao, setMotivosSubstituicao] = useState({});
  const [saldosEntrega, setSaldosEntrega] = useState({});
  const saldosEntregaSeqRef = useRef(0);
  const [saldosEntregaFalhos, setSaldosEntregaFalhos] = useState({});
  // Etapa 61 (RN-04): por material, se exige série e quais estão em estoque
  // ({ [materialId]: { serializado, series, falhou } } — ausente = ainda carregando) e, por item,
  // os ids escolhidos. `seriesEntregaSeqRef` descarta a resposta de uma abertura anterior do modal.
  const [seriesEntrega, setSeriesEntrega] = useState({});
  const [seriesEscolhidas, setSeriesEscolhidas] = useState({});
  const seriesEntregaSeqRef = useRef(0);
  // Etapa 59 (RN-05): de onde o item sai na separação ({ [itemId]: valor "loc:lote" }).
  const [origensSeparacao, setOrigensSeparacao] = useState({});
  const [quantidadesSeparacao, setQuantidadesSeparacao] = useState({});
  const [motivosSeparacao, setMotivosSeparacao] = useState({});
  // Etapa 189 (T2): a sugestão da fila para esta abertura (Map item_id -> recorte, ou null: carregando/falhou/sem sugestão) e o que
  // a pré-seleção decidiu por item ({ [itemId]: { valor, pegar_em, alerta } } — uma vez por abertura).
  const [sugestaoSeparacao, setSugestaoSeparacao] = useState(null);
  const [preSelecao, setPreSelecao] = useState({});
  const sugestaoSeqRef = useRef(0);
  // Fase 5 da 189 (J2): a abertura da separação que cada efeito viu por último (`"<id>|S"` ou `""`).
  const aberturaSaldosRef = useRef('');
  const aberturaSugestaoRef = useRef('');
  // Etapa 195 (C454): que janela está aberta, para `aplicarDetalhe` (useCallback sem dependências) não apagar o digitado nela.
  // E o detalhe que a janela mostra agora: só fica o digitado de item que já estava nela (o que saiu e voltou é decidido de novo).
  const janelasAbertasRef = useRef({ separar: false, entregar: false, itens: [] });
  janelasAbertasRef.current = { separar: showSeparar, entregar: showEntregar, itens: detalhe?.itens || [] };
  const [saving, setSaving] = useState(false);
  // Etapa 15: etapa opcional de assinatura do recebedor. Guarda reqId + numero (e não o
  // detalhe) porque a entrega total fecha o painel de detalhe antes de a assinatura abrir.
  const [assinaturaPos, setAssinaturaPos] = useState(null); // { reqId, numero } | null
  const [assinaturaNome, setAssinaturaNome] = useState('');
  const [enviandoAssinatura, setEnviandoAssinatura] = useState(false);

  const buildSearchParams = useCallback((id) => {
    const params = {};
    if (filtroAprovacoesValor) {
      params.aprovacoes_valor = '1';
      params.status = 'AGUARDANDO_APROVACAO_VALOR';
    } else if (filtroStatus) {
      params.status = filtroStatus;
    }
    if (filtroMinha) params.minha = '1';
    if (filtroTipo) params.tipo = filtroTipo;
    if (id) params.id = String(id);
    return params;
  }, [filtroStatus, filtroMinha, filtroAprovacoesValor, filtroTipo]);

  const syncSearchParams = useCallback((id) => {
    const params = buildSearchParams(id);
    const next = new URLSearchParams(params).toString();
    if (next !== searchParams.toString()) {
      setSearchParams(params, { replace: true });
      return next;     // escreveu: devolve a query escrita, para quem quiser marcar navegacao interna
    }
    return null;       // nao escreveu — nada a consumir, e nada a armar
  }, [buildSearchParams, searchParams, setSearchParams]);

  useEffect(() => {
    loadRequisicoes();
  }, [filtroStatus, filtroMinha, filtroAprovacoesValor]);

  useEffect(() => {
    if (warehouseMode) {
      api.get('/almoxarifado/configuracoes/liberacao-valor')
        .then((res) => setSouAprovadorValor(!!res.data?.souAprovador))
        .catch(() => setSouAprovadorValor(false));
    }
  }, [warehouseMode]);

  // Deep-link / browser back-forward: open panel when ?id= changes externally
  useEffect(() => {
    // Consumo da flag: se a query atual é EXATAMENTE a que esta tela acabou de escrever, o detalhe
    // já foi carregado pelo clique e um segundo GET é desperdício puro. Este é o ÚNICO ponto de
    // desarme — e ele só desarma quando CASA. Uma flag que não casa SOBREVIVE ao ciclo do efeito
    // (medido na Fase 2 da Etapa 35), e é exatamente por isso que armar sem ter escrito é um
    // defeito de verdade e não um detalhe: a flag velha fica esperando a query voltar a ser aquela
    // (trocar o filtro e destrocar) para engolir um refetch legítimo. Quem garante que isso não
    // acontece é o `if (escrita !== null)` do `abrirDetalhe`, não este bloco.
    if (navInternaRef.current !== null && navInternaRef.current === searchParams.toString()) {
      navInternaRef.current = null;
      return;
    }
    const urlId = searchParams.get('id');
    if (!urlId) {
      if (loadedDetalheIdRef.current != null) {
        setSelectedId(null);
        setDetalhe(null);
        loadedDetalheIdRef.current = null;
      }
      return;
    }
    const numId = parseInt(urlId, 10);
    if (!numId) return;
    abrirDetalhe(numId, { fromUrl: true, force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Sync filter params in URL, preserving open requisition id
  useEffect(() => {
    syncSearchParams(selectedIdRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroStatus, filtroMinha, filtroAprovacoesValor, filtroTipo]);

  // Etapa 58 (RN-05): ao abrir o modal de entrega, busca onde cada material está. A chave é a lista
  // de materiais entregáveis — fechar o modal zera a chave, então reabrir busca de novo e a sequência
  // descarta a resposta atrasada da abertura anterior. Falha da busca = só "Qualquer endereço".
  // Etapa 59 (RN-05): o modal de separação usa a mesma busca e as mesmas opções. A chave leva o
  // modal ("E:"/"S:") para que passar da separação para a entrega busque de novo e zere as escolhas.
  const materiaisDoModal = (filtro) => [...new Set((detalhe?.itens || [])
    .filter(filtro)
    .map((i) => i.material_id)
    .filter(Boolean))].join(',');
  let materiaisEntregaKey = '';
  if (showEntregar && detalhe) materiaisEntregaKey = `E:${materiaisDoModal((i) => maxQtdEntrega(i) > 0)}`;
  else if (showSeparar && detalhe) materiaisEntregaKey = `S:${materiaisDoModal((i) => maxQtdSeparacao(i) > 0)}`;
  // Etapa 189 (Fase 5, J2): a chave muda também DENTRO da mesma abertura da separação (o foco recarrega o detalhe e um item sai).
  // Mesma abertura = a anterior e a nova são a separação da mesma requisição: aí só sai a escolha dos itens que deixaram a janela.
  // Abrir, fechar, ou passar para a entrega continua zerando tudo.
  const aberturaSeparacao = materiaisEntregaKey.startsWith('S:') && detalhe ? `${detalhe.id}|S` : '';
  useEffect(() => {
    const seq = ++saldosEntregaSeqRef.current;
    const mesmaAbertura = aberturaSeparacao !== '' && aberturaSeparacao === aberturaSaldosRef.current;
    aberturaSaldosRef.current = aberturaSeparacao;
    setSaldosEntrega({});
    setSaldosEntregaFalhos({});
    setOrigensEntrega({});
    setMotivosSubstituicao({});
    setOrigensSeparacao((prev) => (mesmaAbertura ? soDosItensNaSeparacao(prev, detalhe?.itens) : {}));
    const materiais = materiaisEntregaKey.slice(2);
    if (!materiais) return;
    materiais.split(',').forEach(async (materialId) => {
      let rows = [];
      let falhou = false;
      try {
        // Etapa 201 (RN-201.07): com a requisição aberta, o separado dela não entra no `separado_outras`.
        const res = await api.get(`/almoxarifado/estoque/${materialId}/saldos?requisicao_id=${detalhe.id}`);
        rows = opcoesOrigem(res?.data);
      } catch (err) {
        rows = [];
        falhou = true;
      }
      if (saldosEntregaSeqRef.current !== seq) return;
      if (falhou) setSaldosEntregaFalhos((prev) => ({ ...prev, [materialId]: true }));
      setSaldosEntrega((prev) => ({ ...prev, [materialId]: rows }));
    });
    // `aberturaSeparacao` e `detalhe` andam com a chave (a abertura muda só quando ela muda); reagir ao detalhe recarregado seria refazer
    // a busca a cada foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materiaisEntregaKey]);

  // Etapa 65 (Fase 2, CRÍTICO 2): o modal de separação abria com "Sai de" automático — a rodada de um
  // clique apagava a planejada de todo item com separado pendente (e gravava troca). Agora, quando os
  // saldos chegam, o item com planejada pendente parte dela (se está entre as opções); fora delas,
  // fica automático como antes. Só a primeira vez por abertura: a chave presente (inclusive '') é
  // escolha já feita — trocar para "automático" depois não volta para a planejada.
  useEffect(() => {
    if (!showSeparar || !detalhe) return;
    const novas = {};
    (detalhe.itens || []).forEach((item) => {
      if (maxQtdSeparacao(item) <= 0 || !temPlanejada(item)) return;
      if (Object.prototype.hasOwnProperty.call(origensSeparacao, item.id)) return;
      const rows = saldosEntrega[item.material_id];
      if (!rows) return;
      novas[item.id] = valorPlanejadaNaSeparacao(item, rows, quantidadesSeparacao[item.id],
        separandoOutrosDoMaterial(detalhe.itens, item, quantidadesSeparacao), detalhe.itens);
    });
    if (Object.keys(novas).length) setOrigensSeparacao((prev) => ({ ...novas, ...prev }));
  }, [showSeparar, detalhe, saldosEntrega, origensSeparacao, quantidadesSeparacao]);

  // Etapa 189 (T2, RN-189.06): ao abrir a janela de separação, busca a sugestão da fila para a requisição. A sequência descarta a
  // resposta de uma abertura anterior. Falha (rede, 403, 404, 500) ou resposta sem `itens` em array = sem sugestão, sem toast:
  // a separação nunca depende disto (falha aberto).
  const sugestaoKey = materiaisEntregaKey.startsWith('S:') && detalhe ? `${detalhe.id}|${materiaisEntregaKey}` : '';
  useEffect(() => {
    const seq = ++sugestaoSeqRef.current;
    const aberturaSug = sugestaoKey ? sugestaoKey.split('|')[0] : '';
    const mesmaAbertura = aberturaSug !== '' && aberturaSug === aberturaSugestaoRef.current;
    aberturaSugestaoRef.current = aberturaSug;
    setSugestaoSeparacao(null);
    // Fase 5 (J2): na mesma abertura, a decisão dos itens que continuam na janela fica (a pré-seleção é uma vez por abertura).
    setPreSelecao((prev) => (mesmaAbertura ? soDosItensNaSeparacao(prev, detalhe?.itens) : {}));
    if (!sugestaoKey) return;
    const id = sugestaoKey.split('|')[0];
    (async () => {
      let mapa = null;
      try {
        const res = await api.get(`/almoxarifado/requisicoes/${id}/sugestao-coleta`);
        const itens = res?.data?.itens;
        if (Array.isArray(itens)) {
          mapa = new Map();
          itens.forEach((s) => { if (s && s.item_id != null) mapa.set(Number(s.item_id), s); });
        }
      } catch (err) {
        mapa = null;
      }
      if (sugestaoSeqRef.current !== seq) return;
      setSugestaoSeparacao(mapa);
    })();
    // `detalhe` só é lido para recortar a decisão; a busca acompanha a chave, não cada recarga do detalhe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sugestaoKey]);

  // Etapa 189 (T2, RN-189.02..05): com a sugestão e os saldos na mão, decide UMA vez por item e abertura. Item com chave em
  // `origensSeparacao` (inclusive '') é escolha feita — do almoxarife ou da regra da 65 — e não é tocado (RN-189.05). Na ordem do
  // pedido, o que já ficou no par conta para o irmão seguinte (RN-189.04).
  useEffect(() => {
    if (!showSeparar || !detalhe || !sugestaoSeparacao) return;
    const itens = detalhe.itens || [];
    const atuais = { ...origensSeparacao };
    const novas = {};
    const decididos = {};
    itens.forEach((item) => {
      if (maxQtdSeparacao(item) <= 0 || temPlanejada(item)) return;
      if (Object.prototype.hasOwnProperty.call(preSelecao, item.id)) return;
      const rows = saldosEntrega[item.material_id];
      if (!rows) return;
      const sug = sugestaoSeparacao.get(Number(item.id)) || null;
      if (Object.prototype.hasOwnProperty.call(origensSeparacao, item.id)) {
        // Etapa 267 (RN-267.02): a escolha veio do almoxarife antes da sugestão — a releitura na recusa não a refaz.
        decididos[item.id] = { valor: '', pegar_em: null, alerta: null, doAlmoxarife: true };
        return;
      }
      const p = sug && sug.pegar_em;
      const valorDoPar = p ? `${p.localizacao_id}:${p.lote_id ?? ''}` : '';
      const valor = valorSugeridoNaSeparacao(item, sug, rows, quantidadesSeparacao[item.id],
        separandoOutrosDoMaterial(itens, item, quantidadesSeparacao),
        jaNoParDosIrmaos(itens, item, valorDoPar, atuais, quantidadesSeparacao), itens);
      if (valor) {
        novas[item.id] = valor;
        atuais[item.id] = valor;
      }
      // Etapa 266 (RN-266.16): o aviso da sugestao (a janela diz quando o saldo foi indicado as requisicoes da frente).
      decididos[item.id] = { valor, pegar_em: p || null, alerta: (sug && sug.pegar_em_alerta) || null, aviso: (sug && sug.pegar_em_aviso) || null };
    });
    if (Object.keys(novas).length) setOrigensSeparacao((prev) => ({ ...prev, ...novas }));
    if (Object.keys(decididos).length) setPreSelecao((prev) => ({ ...prev, ...decididos }));
  }, [showSeparar, detalhe, sugestaoSeparacao, saldosEntrega, origensSeparacao, quantidadesSeparacao, preSelecao]);

  // Etapa 267 (C473, RN-267.01..04, B1631/B1632): na recusa por saldo que mudou, relê o "Sai de" dos materiais da janela aberta (e, na
  // separação, a sugestão da Fila) sem fechá-la. As escolhas e as quantidades ficam; na separação, o item sem planejada cujo "Sai de" ainda é o
  // que a pré-seleção decidiu (o almoxarife não mexeu) é decidido de novo com a sugestão nova (RN-189.05: o que ele trocou fica). Sequência
  // própria (não mexe na da abertura: uma carga ainda em curso não é descartada) e a da abertura conferida no fim: fechou ou reabriu, descarta.
  // Falha de uma leitura: o que já estava fica.
  const releituraSeqRef = useRef(0);
  const estadoSeparacaoRef = useRef({});
  estadoSeparacaoRef.current = { preSelecao, origensSeparacao };
  const relerJanelaNaRecusa = async (modal) => {
    const reqId = detalhe?.id;
    if (!reqId) return;
    const seqSaldos = saldosEntregaSeqRef.current;
    const seqSugestao = sugestaoSeqRef.current;
    const minha = ++releituraSeqRef.current;
    const lidos = await Promise.all(Object.keys(saldosEntrega).map(async (materialId) => {
      try {
        const res = await api.get(`/almoxarifado/estoque/${materialId}/saldos?requisicao_id=${reqId}`);
        return [materialId, opcoesOrigem(res?.data)];
      } catch (err) {
        return null;
      }
    }));
    let mapa = null;
    if (modal === 'S') {
      try {
        const res = await api.get(`/almoxarifado/requisicoes/${reqId}/sugestao-coleta`);
        const itens = res?.data?.itens;
        if (Array.isArray(itens)) {
          mapa = new Map();
          itens.forEach((s) => { if (s && s.item_id != null) mapa.set(Number(s.item_id), s); });
        }
      } catch (err) {
        mapa = null;
      }
    }
    if (releituraSeqRef.current !== minha || saldosEntregaSeqRef.current !== seqSaldos) return;
    const novos = Object.fromEntries(lidos.filter(Boolean));
    if (Object.keys(novos).length) setSaldosEntrega((prev) => ({ ...prev, ...novos }));
    // Fase 5 da 267 (reproduzido): a prateleira escolhida que esvaziou some da lista relida (`opcoesOrigem` só traz saldo > 0) — o select
    // passava a mostrar "Qualquer endereço (automático)" e o clique seguinte mandava a prateleira sumida (recusada de novo). A escolha que
    // sumiu vira o automático, o mesmo que a tela mostra.
    const materialDoItem = new Map((detalhe.itens || []).map((i) => [String(i.id), String(i.material_id)]));
    const sumiu = (itemId, valor) => {
      const rows = novos[materialDoItem.get(String(itemId))];
      return !!rows && !!lerValorOrigem(valor) && !rows.some((s) => valorOrigem(s) === valor);
    };
    if (modal === 'E') {
      setOrigensEntrega((prev) => {
        const ids = Object.keys(prev).filter((id) => sumiu(id, prev[id]?.valor));
        if (!ids.length) return prev;
        const prox = { ...prev };
        ids.forEach((id) => { prox[id] = { valor: '', codigo: '', automatico: true }; });
        return prox;
      });
    } else {
      setOrigensSeparacao((prev) => {
        const ids = Object.keys(prev).filter((id) => sumiu(id, prev[id]));
        if (!ids.length) return prev;
        const prox = { ...prev };
        ids.forEach((id) => { prox[id] = ''; });
        return prox;
      });
    }
    if (modal !== 'S' || !mapa || sugestaoSeqRef.current !== seqSugestao) return;
    const { preSelecao: ps, origensSeparacao: os } = estadoSeparacaoRef.current;
    const refazer = (detalhe.itens || []).filter((item) => {
      const decidido = ps[item.id];
      if (!decidido || decidido.doAlmoxarife || temPlanejada(item)) return false;
      return (os[item.id] || '') === (decidido.valor || '');
    }).map((item) => item.id);
    setSugestaoSeparacao(mapa);
    if (!refazer.length) return;
    const tirar = (prev) => {
      const prox = { ...prev };
      refazer.forEach((id) => { delete prox[id]; });
      return prox;
    };
    setPreSelecao(tirar);
    setOrigensSeparacao(tirar);
  };

  // Etapa 61 (RN-04): só no modal de entrega. O detalhe da requisição não traz `controle_serie`,
  // então pergunta ao material (GET /materiais/:id). Falha nessa busca = trata como sem série (não
  // trava a entrega; se o material exigir, o servidor recusa com a literal que manda escolher).
  // Falha na busca das séries de um material serializado = nenhuma série para escolher (o
  // confirmar fica desabilitado e o modal diz por quê).
  useEffect(() => {
    const seq = ++seriesEntregaSeqRef.current;
    setSeriesEntrega({});
    setSeriesEscolhidas({});
    if (!materiaisEntregaKey.startsWith('E:')) return;
    const materiais = materiaisEntregaKey.slice(2);
    if (!materiais) return;
    materiais.split(',').forEach(async (materialId) => {
      let info;
      try {
        const res = await api.get(`/almoxarifado/materiais/${materialId}`);
        if (!Number(res?.data?.controle_serie)) {
          info = { serializado: false, series: [], falhou: false };
        } else {
          try {
            const r2 = await api.get(`/almoxarifado/materiais/${materialId}/series?status=EM_ESTOQUE`);
            const rows = Array.isArray(r2?.data) ? r2.data : [];
            info = { serializado: true, series: rows, falhou: false };
          } catch (err) {
            info = { serializado: true, series: [], falhou: true };
          }
        }
      } catch (err) {
        info = { serializado: false, series: [], falhou: false };
      }
      if (seriesEntregaSeqRef.current !== seq) return;
      setSeriesEntrega((prev) => ({ ...prev, [materialId]: info }));
    });
  }, [materiaisEntregaKey]);

  // Etapa 59 (RN-05): na entrega, o "Sai de" de um item com origem planejada na separação vem
  // pré-selecionado com ela, assim que as opções do material chegam. Se a planejada não está entre
  // as opções (sem saldo ali), fica "automático" e marcado `automatico` — a entrega então manda
  // `origem_automatica: true`, senão o servidor aplicaria a planejada e recusaria.
  // Revisão da Etapa 59: a planejada é estrita e o servidor só a aplica até `separado - entregue`.
  // Depois de entrega parcial a quantidade entregável pode passar disso; pré-selecionar a planejada
  // aí mandaria origem estrita para a quantidade inteira e o servidor recusaria. Então, quando a
  // quantidade passa do pendente separado, fica "Qualquer endereço (automático)" SEM chave nenhuma.
  // Etapa 63 (Fase 2): este comentário dizia que o servidor "aplica a planejada até o pendente e
  // completa automático acima" — ERA FALSO até a 63: acima do pendente TUDO saía automático, inclusive
  // o que estava na caixa separado da planejada. Agora o servidor divide a baixa (o separado pendente
  // sai da planejada, o excedente automático) e não registra substituição; o modal diz isso na dica
  // "O separado pendente sai de ...". Só a pré-seleção inicial segue essa regra: mudar a quantidade
  // depois não mexe na escolha já feita.
  // Busca que falhou: opção "Planejada da separação" selecionada, sem chave (o servidor aplica a
  // planejada, como na entrega de um clique) — e "Qualquer endereço" continua sendo uma troca real.
  useEffect(() => {
    if (!showEntregar || !detalhe) return;
    const novas = {};
    (detalhe.itens || []).forEach((item) => {
      if (maxQtdEntrega(item) <= 0 || !temPlanejada(item)) return;
      if (origensEntrega[item.id]) return;
      const rows = saldosEntrega[item.material_id];
      if (!rows) return;
      // Etapa 231 (C532, B1518): a parte planejada num lote impedido — nada pré-escolhido (a porta recusaria a planejada; o automático
      // seria uma troca que o almoxarife não pediu). Vale também acima da parte e com a busca de saldos falha (pelo detalhe).
      if (planejadaPendenteImpedida(item, rows, !!saldosEntregaFalhos[item.material_id])) {
        novas[item.id] = { valor: VALOR_ESCOLHER_ORIGEM, codigo: '', automatico: false };
        return;
      }
      // Etapa 251 (RN-251.12; C518): a parte guardada num lote cuja peça presa não a deixa sair — a planejada seria recusada ("não serve
      // mais"); a janela abre no automático (o que a recusa ensina), dito ao servidor.
      const qtd = parseFloat(quantidadesEntrega[item.id] ?? maxQtdEntrega(item)) || 0;
      if (naoCobreNaQuantidade(item, qtd)) {
        novas[item.id] = { valor: '', codigo: '', automatico: true };
        return;
      }
      // Etapa 196 (RN-196.11): o servidor aplica a planejada só até a PARTE da origem (o resto da caixa sai no automático);
      // pré-selecionar acima dela mandaria estrito o que lá não está separado e o servidor recusaria.
      if (qtd > pendentePlanejado(item)) {
        novas[item.id] = { valor: '', codigo: '', automatico: false };
        return;
      }
      if (saldosEntregaFalhos[item.material_id]) {
        novas[item.id] = { valor: VALOR_PLANEJADA_SEM_SALDOS, codigo: '', automatico: false };
        return;
      }
      const valor = valorPlanejada(item);
      novas[item.id] = rows.some((s) => valorOrigem(s) === valor)
        ? { valor, codigo: '', automatico: false }
        : { valor: '', codigo: '', automatico: true };
    });
    if (Object.keys(novas).length) setOrigensEntrega((prev) => ({ ...novas, ...prev }));
  }, [showEntregar, detalhe, saldosEntrega, saldosEntregaFalhos, origensEntrega, quantidadesEntrega]);

  const aplicarDetalhe = useCallback((data, id) => {
    // Etapa 195 (C454): o mesmo detalhe relido com a janela aberta (voltar para a aba) não apaga o digitado. Com a janela fechada,
    // o inicial como antes — o "Aprovar e Separar" carrega e só depois abre, contando com isto (RN-195.05).
    const mesmo = loadedDetalheIdRef.current === id;
    const { separar, entregar, itens: itensNaTela } = janelasAbertasRef.current;
    setDetalhe(data);
    loadedDetalheIdRef.current = id;
    // Etapa 135 (RN-06): dividido entre irmãos.
    const iniciaisEntrega = quantidadesIniciaisEntrega(data.itens);
    const iniciaisSeparacao = quantidadesIniciaisSeparacao(data.itens);
    setQuantidadesEntrega((prev) => (mesmo && entregar
      ? manterDigitado(prev, iniciaisEntrega, data.itens, itensNaTela, (i) => maxQtdEntrega(i) > 0) : iniciaisEntrega));
    setQuantidadesSeparacao((prev) => (mesmo && separar
      ? manterDigitado(prev, iniciaisSeparacao, data.itens, itensNaTela, (i) => maxQtdSeparacao(i) > 0) : iniciaisSeparacao));
  }, []);

  // O descarte e `return` (nunca throw): os chamadores com `await` continuam recebendo uma promessa que resolve.
  const loadRequisicoes = async () => {
    const ehUltimo = novoPedidoLista();
    setLoading(true);
    try {
      const params = {};
      if (filtroAprovacoesValor) {
        params.aprovacoes_valor = '1';
        params.status = 'AGUARDANDO_APROVACAO_VALOR';
      } else if (filtroStatus) {
        params.status = filtroStatus;
      }
      if (warehouseMode) {
        if (filtroMinha) params.minha = '1';
      } else {
        params.minha = filtroMinha ? '1' : undefined;
        if (!filtroMinha && ctx.setor) params.setor = ctx.setor;
      }
      const res = await api.get(apiPrefix, { params });
      if (!ehUltimo()) return;
      setRequisicoes(res.data);
    } catch {
      if (!ehUltimo()) return;
      toast.error('Erro ao carregar requisições');
    } finally {
      if (ehUltimo()) setLoading(false);
    }
  };

  const abrirDetalhe = useCallback(async (id, { fromUrl = false, force = true } = {}) => {
    if (!id) return null;
    if (!force && loadedDetalheIdRef.current === id) return null;

    const fetchSeq = ++detalheFetchSeqRef.current;
    setSelectedId(id);
    setLoadingDetalhe(true);
    if (loadedDetalheIdRef.current !== id) {
      setDetalhe(null);
    }

    try {
      const res = await api.get(`${apiPrefix}/${id}`, {
        params: { _t: Date.now() },
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      });
      if (fetchSeq !== detalheFetchSeqRef.current) return null;

      aplicarDetalhe(res.data, id);
      if (!fromUrl) {
        // Marca a navegação como INTERNA só quando a URL realmente mudou: o efeito de deep-link vai
        // reacender por causa DESTA escrita, e não há segundo detalhe para buscar.
        const escrita = syncSearchParams(id);
        if (escrita !== null) navInternaRef.current = escrita;
      }
      return res.data;
    } catch {
      if (fetchSeq !== detalheFetchSeqRef.current) return null;
      toast.error('Erro ao carregar detalhe');
      setSelectedId(null);
      setDetalhe(null);
      loadedDetalheIdRef.current = null;
      if (!fromUrl) syncSearchParams(null);
      return null;
    } finally {
      if (fetchSeq === detalheFetchSeqRef.current) {
        setLoadingDetalhe(false);
      }
    }
  }, [apiPrefix, aplicarDetalhe, syncSearchParams]);

  const refreshAll = useCallback(async () => {
    await loadRequisicoes();
    const id = selectedIdRef.current;
    if (id) await abrirDetalhe(id, { force: true });
  }, [abrirDetalhe]);

  useEffect(() => {
    if (!warehouseMode || !selectedId) return undefined;

    const refetchDetalhe = () => {
      if (document.visibilityState === 'visible') {
        abrirDetalhe(selectedIdRef.current, { force: true });
      }
    };

    window.addEventListener('focus', refetchDetalhe);
    document.addEventListener('visibilitychange', refetchDetalhe);
    return () => {
      window.removeEventListener('focus', refetchDetalhe);
      document.removeEventListener('visibilitychange', refetchDetalhe);
    };
  }, [warehouseMode, selectedId, abrirDetalhe]);

  // Fechar é fechar: além de zerar o painel, BUMPA a sequência para descartar a resposta em voo —
  // senão o GET do clique anterior repõe `detalhe`/`loadedDetalheIdRef` e, pior, o
  // `syncSearchParams(id)` do sucesso ESCREVE `?id=` de volta na URL depois do ✕ (a URL sem `id=`
  // faz o `syncSearchParams(null)` daqui não escrever nada, então nada desfaz isso). O painel fica
  // fechado — `selectedId` é null e nada o repõe —, então a tela não denuncia: só o F5 do usuário,
  // que reabre a requisição que ele acabou de fechar. Mesma regra do painel de recebimentos.
  const fecharDetalhe = () => {
    ++detalheFetchSeqRef.current;
    setSelectedId(null);
    setDetalhe(null);
    loadedDetalheIdRef.current = null;
    syncSearchParams(null);
    // Etapa 36 (RN-19): fechar tem de desligar o "carregando" TAMBEM. O `finally` de `abrirDetalhe`
    // so desliga a flag quando a sequencia ainda e a dele, entao fechar com um GET em voo a deixava
    // pendurada em `true` para sempre. O irmao em Recebimentos tinha o mesmo residuo — o plano da
    // Etapa 35 dizia que este commit (`2817054`) servia de molde exato, mas estava errado: aquele
    // commit acrescentou o bump da sequencia e o `syncSearchParams(null)` acima, e nao zerou a
    // flag. O residuo era gemeo, nao moldado.
    //
    // SEM CENARIO DE TESTE, e isso e declaracao, nao esquecimento (caso 2 da skill fechar-etapa):
    // todo consumidor de `loadingDetalhe` nesta tela so renderiza com o painel aberto, e abrir o
    // painel passa por `abrirDetalhe`, que liga a flag na entrada — logo nao existe sequencia de
    // gestos em que a flag pendurada apareca no DOM. Qualquer assercao escrita hoje passaria antes
    // e depois desta linha (o controle positivo e um NO-OP declarado). A linha fica porque a forma
    // segura e barata e porque o proximo consumidor de `loadingDetalhe` — o botao de atualizar o
    // detalhe que esta tela ja tem, por exemplo — herdaria o defeito em silencio.
    setLoadingDetalhe(false);
  };

  const handleAprovar = async (id, iniciarSeparacao = false) => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/aprovar`);
      if (iniciarSeparacao) {
        await abrirDetalhe(id, { force: true });
        setShowSeparar(true);
        toast.success('Requisição aprovada! Informe as quantidades a separar.');
      } else {
        toast.success('Requisição aprovada! Inicie a separação quando estiver pronto.');
        await abrirDetalhe(id, { force: true });
      }
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao aprovar');
    } finally {
      setSaving(false);
    }
  };

  const handleRejeitar = async () => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${detalhe.id}/rejeitar`, { motivo: motivoRejeicao });
      toast.success('Requisição rejeitada');
      setShowRejeitar(false);
      fecharDetalhe();
      loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao rejeitar');
    } finally {
      setSaving(false);
    }
  };

  const handleAprovarValor = async () => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${detalhe.id}/aprovar-valor`);
      toast.success('Liberação por valor aprovada! O almoxarifado pode prosseguir.');
      await abrirDetalhe(detalhe.id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao aprovar liberação');
    } finally {
      setSaving(false);
    }
  };

  const handleRejeitarValor = async () => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${detalhe.id}/rejeitar-valor`, { motivo: motivoRejeicaoValor });
      toast.success('Liberação por valor reprovada');
      setShowRejeitarValor(false);
      fecharDetalhe();
      loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao reprovar');
    } finally {
      setSaving(false);
    }
  };

  const abrirModalSeparacao = () => {
    if (!detalhe) return;
    setQuantidadesSeparacao(quantidadesIniciaisSeparacao(detalhe.itens));
    setMotivosSeparacao({});
    setShowSeparar(true);
  };

  const handleSeparacao = async () => {
    if (!detalhe) return;
    setSaving(true);
    try {
      const itens_separados = detalhe.itens
        .map((i) => ({
          item_id: i.id,
          quantidade_separada: parseFloat(quantidadesSeparacao[i.id] || 0),
          // Etapa 59 (RN-01): origem/lote só quando escolhidos; lote só se a linha tem lote.
          ...(() => {
            const origem = lerValorOrigem(origensSeparacao[i.id]);
            if (!origem) return {};
            return origem.lote_id
              ? { localizacao_origem_id: origem.localizacao_origem_id, lote_id: origem.lote_id }
              : { localizacao_origem_id: origem.localizacao_origem_id };
          })(),
          // Etapa 60 (RN-01): motivo só quando preenchido e só para item abaixo do máximo separável.
          ...(() => {
            const maximo = maxSeparavelNaTela(i, origensSeparacao[i.id], saldosEntrega[i.material_id],
              separandoOutrosDoMaterial(detalhe.itens, i, quantidadesSeparacao), detalhe.itens);
            if (!separacaoDivergente(quantidadesSeparacao[i.id], maximo)) return {};
            const motivo = String(motivosSeparacao[i.id] || '').trim().slice(0, MOTIVO_DIVERGENCIA_MAX);
            return motivo ? { motivo_divergencia: motivo } : {};
          })(),
          // Etapa 196 (RN-196.04/12, B1314): a separação não grava mais troca — `motivo_substituicao` não vai (o servidor o
          // ignoraria). O motivo da troca da Etapa 65 saiu da janela de separação; o da entrega (Etapa 63) fica.
        }))
        .filter((i) => i.quantidade_separada > 0);

      await api.put(`/almoxarifado/requisicoes/${detalhe.id}/separacao`, { itens_separados });
      toast.success('Separação registrada!');
      setShowSeparar(false);
      await abrirDetalhe(detalhe.id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao separar');
      // Etapa 94 (B463): 409 = o status mudou enquanto a separação era conferida (V1 da 94: alçada de valor; X1 da
      // 93: outra separação venceu). O modal aberto mostrava um estado que já não existe, e "Separar" de novo numa
      // Parcialmente Atendida gravava a mesma caixa duas vezes (M2 da 93). Fecha e recarrega; os demais erros
      // mantêm o modal (corrigir e tentar de novo).
      // Fase 5 (B465): o 403 da alçada de valor também — o V403b acabou de gravar *Aguardando aprovação de valor* e
      // o modal mostrava o status velho. Pelo `code` do corpo (não pelo texto); um 403 de permissão mantém o modal.
      const statusMudou = err.response?.status === 409
        || (err.response?.status === 403 && err.response?.data?.code === 'AGUARDANDO_APROVACAO_VALOR');
      if (statusMudou) {
        setShowSeparar(false);
        await abrirDetalhe(detalhe.id, { force: true });
        loadRequisicoes();
      } else if (recusaReleOSaiDe(err.response?.data?.error)) {
        // Etapa 267 (RN-267.01/02): outra pessoa separou (ou tirou) dali — o "Sai de" e a sugestão se atualizam com a janela aberta.
        await relerJanelaNaRecusa('S');
      }
    } finally {
      setSaving(false);
    }
  };

  // `origens` só vem do modal (handleEntregar). A entrega direta (`direto: true`) não escolhe
  // origem e segue mandando só item + quantidade, como antes da Etapa 58.
  const montarItensEntrega = (fonte, qtdMap = quantidadesEntrega, origens = null, seriesMap = null, motivos = null) => {
    if (!fonte?.itens) return [];
    return fonte.itens
      .map((i) => {
        const item = {
          item_id: Number(i.id),
          quantidade_atendida: parseFloat(qtdMap[i.id] ?? qtdMap[String(i.id)] ?? 0) || 0,
        };
        // Etapa 58 (RN-05): as chaves de origem vão SÓ quando escolhidas — "Qualquer endereço"
        // não manda chave nenhuma (o servidor mantém o comportamento automático de antes).
        const escolha = origens?.[i.id];
        const origem = lerValorOrigem(escolha?.valor);
        if (origem) {
          item.localizacao_origem_id = origem.localizacao_origem_id;
          if (origem.lote_id) item.lote_id = origem.lote_id;
          const codigo = extrairCodigoLido(escolha.codigo);
          if (codigo) item.codigo_lido_origem = codigo;
        } else if (escolha?.automatico && temPlanejada(i)) {
          // Etapa 59 (RN-05): "automático" num item com origem planejada tem de ser dito ao servidor,
          // senão ele aplica a planejada. Item sem planejada segue sem chave nenhuma (Etapa 58).
          item.origem_automatica = true;
        }
        // Etapa 63 (RN-03): o motivo da troca só vai quando há troca da planejada e foi preenchido.
        const motivo = String(motivos?.[i.id] ?? '').trim();
        if (motivo && trocaDaPlanejada(i, escolha, item.quantidade_atendida)) item.motivo_substituicao = motivo.slice(0, MOTIVO_SUBSTITUICAO_MAX);
        // Etapa 61 (RN-04): só item de material serializado leva `serie_ids` (ids numéricos).
        const ids = seriesMap?.[i.id];
        if (ids?.length) item.serie_ids = ids.map(Number);
        return item;
      })
      .filter((i) => i.item_id && i.quantidade_atendida > 0);
  };

  const entregarItens = async (itens_atendidos, reqId = detalhe?.id) => {
    if (!reqId) {
      toast.error('Requisição não carregada');
      return;
    }
    if (!itens_atendidos?.length) {
      console.error('[RequisicoesList] entregarItens: nenhuma quantidade informada', { reqId, detalhe });
      toast.error('Informe ao menos uma quantidade maior que zero para entregar');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put(`/almoxarifado/requisicoes/${reqId}/entregar`, { itens_atendidos });
      setShowEntregar(false);
      const numeroEntregue = detalhe?.numero || '';
      if (res.data?.parcial) {
        toast.success('Entrega parcial registrada. Saldo pendente permanece em aberto.');
        await abrirDetalhe(reqId, { force: true });
      } else {
        toast.success('Requisição entregue por completo! Estoque baixado.');
        fecharDetalhe();
      }
      // Etapa 15 (RN-02): a entrega já está registrada — a assinatura é etapa POSTERIOR e
      // opcional ("Pular" fecha sem POST). Nunca condiciona o sucesso da entrega.
      setAssinaturaNome('');
      setAssinaturaPos({ reqId, numero: numeroEntregue });
      await loadRequisicoes();
    } catch (err) {
      console.error('[RequisicoesList] Erro ao entregar requisição', err?.response?.data || err);
      toast.error(err.response?.data?.error || 'Erro ao entregar');
      // Fase 5 (review da Etapa 61): o erro pode ser outra entrega ter levado a série (400/409) —
      // relê as séries do modal para a lista não oferecer de novo a que já saiu.
      recarregarSeriesEntrega();
      // Etapa 267 (RN-267.03): a recusa por saldo que mudou relê o "Sai de" da janela (a escolha fica).
      if (recusaReleOSaiDe(err.response?.data?.error)) await relerJanelaNaRecusa('E');
    } finally {
      setSaving(false);
    }
  };

  // Etapa 15 — POST multipart do contrato C1 (recebedor_nome + arquivo `assinatura`).
  // RN-02: falha aqui NÃO desfaz a entrega — a entrega é fato físico já registrado; a
  // assinatura é documentação dele. Erro vira toast e a etapa continua aberta para tentar
  // de novo (ou Pular).
  const enviarAssinatura = async (blob) => {
    if (!assinaturaPos || enviandoAssinatura) return;
    const nome = assinaturaNome.trim();
    if (!nome) {
      toast.error('Informe o nome de quem recebeu o material');
      return;
    }
    setEnviandoAssinatura(true);
    try {
      const fd = new FormData();
      fd.append('recebedor_nome', nome);
      fd.append('assinatura', blob, 'assinatura.png');
      await api.post(`/almoxarifado/requisicoes/${assinaturaPos.reqId}/assinatura-entrega`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Assinatura do recebedor registrada!');
      const reqId = assinaturaPos.reqId;
      setAssinaturaPos(null);
      setAssinaturaNome('');
      if (selectedIdRef.current === reqId) await abrirDetalhe(reqId, { force: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao registrar assinatura');
    } finally {
      setEnviandoAssinatura(false);
    }
  };

  const abrirColherAssinatura = (fonte) => {
    setAssinaturaNome('');
    setAssinaturaPos({ reqId: fonte.id, numero: fonte.numero });
  };

  const abrirModalEntrega = (fonte = detalhe) => {
    if (!fonte) {
      toast.error('Requisição não carregada');
      return;
    }
    const qtds = quantidadesIniciaisEntrega(fonte.itens); // Etapa 135 (RN-06): dividido entre irmãos
    if (Object.keys(qtds).length === 0) {
      console.error('[RequisicoesList] abrirModalEntrega: nenhum item entregável', fonte);
      toast.error('Nenhum item disponível para entrega. Verifique separação e estoque.');
      return;
    }
    setQuantidadesEntrega(qtds);
    setShowEntregar(true);
  };

  const handleConfirmarEntrega = async ({ direto = false } = {}) => {
    if (!detalhe) {
      toast.error('Requisição não carregada');
      return;
    }
    const qtds = quantidadesIniciaisEntrega(detalhe.itens); // Etapa 135 (RN-06): dividido entre irmãos
    const itens_atendidos = montarItensEntrega(detalhe, qtds);
    if (!itens_atendidos.length) {
      console.error('[RequisicoesList] handleConfirmarEntrega: nenhum item entregável', {
        reqId: detalhe.id,
        itens: detalhe.itens.map((i) => ({
          id: i.id,
          solicitado: i.quantidade_solicitada,
          separado: getSeparado(i),
          entregue: getEntregue(i),
          saldo: i.saldo_atual,
          max: maxQtdEntrega(i),
        })),
      });
      toast.error('Nenhum item disponível para entrega. Separe os materiais ou aguarde reposição de estoque.');
      return;
    }
    setQuantidadesEntrega(qtds);
    if (direto) {
      await entregarItens(itens_atendidos);
    } else {
      setShowEntregar(true);
    }
  };

  // Etapa 195 (C452, B1312): o botão "Completar Entrega" só aparece com algo entregável (`temPendenteComEstoque` = `temEntregavel`),
  // então o ramo "separar e depois entregar" que morava aqui nunca rodava — saiu, com o estado `entregaAposSeparar`.
  const handleCompletarEntrega = () => abrirModalEntrega();

  // Etapa 231 (C532, B1519): o Confirmar Entrega espera a escolha — item com quantidade em "Escolha de onde sai" ou numa opção impedida.
  const entregaEsperaEscolha = () => (detalhe?.itens || []).some((i) => {
    if (!((parseFloat(quantidadesEntrega[i.id]) || 0) > 0)) return false;
    const esc = origensEntrega[i.id];
    if (esc?.valor === VALOR_ESCOLHER_ORIGEM) return true;
    if (fraseOpcaoImpedida(saldosEntrega[i.material_id], esc?.valor)) return true;
    // Fase 2 (M3) e Fase 5: quando a entrega aplicaria a planejada — nada escolhido ainda (as linhas não chegaram), a própria planejada, em
    // branco sem automático, ou a "Planejada da separação" — e o detalhe (relido) diz que o lote dela está impedido, segura o clique.
    const aplicaPlanejada = !esc || esc.valor === valorPlanejada(i) || (!esc.valor && !esc.automatico)
      || esc.valor === VALOR_PLANEJADA_SEM_SALDOS;
    return aplicaPlanejada && planejadaPendenteImpedida(i, null, true);
  });
  // Etapa 268 (RN-268.10/12): o teto da opção escolhida no "Sai de" de cada item (null = sem limite) e se algum item passa dele.
  const limiteNaJanela = (item, quantidades = quantidadesEntrega, origens = origensEntrega) => limiteDaOrigemNaEntrega(item,
    origens[item.id]?.valor, saldosEntrega[item.material_id], detalhe?.itens, quantidades, origens);
  const entregaAcimaDaOrigem = () => (detalhe?.itens || []).some((i) => {
    if (maxQtdEntrega(i) <= 0) return false;
    const lim = limiteNaJanela(i);
    return lim !== null && (parseFloat(quantidadesEntrega[i.id]) || 0) > lim + 1e-9;
  });
  // Etapa 231 (C532, B1520): os itens que apagam o botão de um clique.
  const entregaDiretaImpedida = detalhe ? itensEntregaDiretaImpedida(detalhe.itens) : [];

  // Etapa 61 (RN-04): as séries que valem para o item — só as do lote escolhido no "Sai de" (trocar
  // o lote não apaga a escolha, mas as de outro lote deixam de contar e de ir no PUT).
  // null = material sem controle de série; `carregando` = ainda não se sabe.
  const seriesDoItem = (item) => {
    const info = seriesEntrega[item.material_id];
    if (!info) return { carregando: true };
    if (!info.serializado) return null;
    const loteId = lerValorOrigem(origensEntrega[item.id]?.valor)?.lote_id || null;
    const visiveis = seriesDoLote(info, loteId);
    // Etapa 232 (B1525): a série de lote impedido nunca está nas escolhidas — o checkbox dela vem apagado e o reler (a única porta por onde
    // uma marcada vira impedida, `recarregarSeriesEntrega`) a tira do estado. Um filtro aqui também seria código que nenhum teste derruba.
    const idsVisiveis = new Set(visiveis.map((s) => Number(s.id)));
    const escolhidas = (seriesEscolhidas[item.id] || []).filter((id) => idsVisiveis.has(id));
    // Fase 5 (review da Etapa 61): com "Sai de" automático a lista mistura lotes, e o servidor recusa
    // séries de lotes diferentes (sem lote conta como um lote à parte, como lá).
    const lotesEscolhidos = new Set(visiveis.filter((s) => escolhidas.includes(Number(s.id)))
      .map((s) => (s.lote_id ? Number(s.lote_id) : null)));
    return { visiveis, escolhidas, falhou: info.falhou, lotesMisturados: lotesEscolhidos.size > 1 };
  };

  // Etapa 326 (D (289) 2, B1708; RN-326.04..07): o item que sai pelo lote das séries (sem prateleira escolhida e sem a parte da separação — o
  // pedaço "só pelo lote" da entrega) tira do lote primeiro as prateleiras livres, na ordem dos itens, qualquer que seja a série. A série do lote
  // cujo livre (`lote_saldo_livre`, da listagem) os itens ACIMA do mesmo material, nesse mesmo caminho, já levam inteiro — e que tem peça em
  // prateleira bloqueada — acharia só a bloqueada: a porta recusa. Conservadora: só conta o que esses itens certamente levam (as séries
  // marcadas de um lote só); item com prateleira escolhida ou com a parte da separação não entra (D (326) 1). Sem o campo: como antes.
  const saiPeloLoteDasSeries = (i) => !lerValorOrigem(origensEntrega[i.id]?.valor) && (!temPlanejada(i) || !!origensEntrega[i.id]?.automatico);
  // Etapa 369 (D (326) 1 e D (365) 2, B1814; RN-369.05..09): (1) o item acima com o "Sai de" num endereço do mesmo lote leva a quantidade dele
  // daquela prateleira; o item acima que sai pela parte da separação (no mesmo lote, prateleira não bloqueada) leva a parte — e a quantidade
  // toda quando todas as séries marcadas dele são do lote (o resto sai pelo lote das séries). Antes esses itens não contavam e a porta recusava
  // só no Confirmar. (2) No PRÓPRIO item: as outras séries do lote marcadas nele também tiram do livre — marcar mais séries de um lote do que
  // ele tem fora das prateleiras bloqueadas apaga as demais (rótulo "… por outra série deste item"), e a marcada a mais trava o Confirmar.
  // -> null (sai), 'acima' (os itens de cima já levam o livre) ou 'item' (as outras marcadas deste item o levam).
  const motivoSerieEsvaziada = (item, serie) => {
    if (!serie || !serie.lote_id || typeof serie.lote_saldo_livre !== 'number' || serieNaoSai(serie)) return null;
    if (!(Number(serie.lote_saldo_positivo) - serie.lote_saldo_livre > 1e-9)) return null; // sem peça em prateleira bloqueada
    if (!saiPeloLoteDasSeries(item)) return null;
    const lote = Number(serie.lote_id);
    const doMaterial = (detalhe?.itens || []).filter((o) => Number(o.material_id) === Number(item.material_id));
    const pos = doMaterial.findIndex((o) => o.id === item.id);
    const loteDe = new Map((seriesEntrega[item.material_id]?.series || []).map((s) => [Number(s.id), Number(s.lote_id) || null]));
    const todasDoLote = (esc) => esc.length > 0 && esc.every((id) => loteDe.get(Number(id)) === lote);
    const levado = doMaterial.slice(0, Math.max(0, pos)).reduce((soma, o) => {
      const esc = seriesDoItem(o)?.escolhidas || [];
      const qtd = parseFloat(quantidadesEntrega[o.id]) || 0;
      if (!(qtd > 0)) return soma;
      const escolhida = lerValorOrigem(origensEntrega[o.id]?.valor);
      // o "Sai de" naquele par (a planejada escolhida conta como a parte da separação, abaixo — a conta menor, nunca apaga a mais)
      if (escolhida && origensEntrega[o.id]?.valor !== valorPlanejada(o)) return escolhida.lote_id === lote ? soma + qtd : soma;
      if (saiPeloLoteDasSeries(o)) return todasDoLote(esc) ? soma + esc.length : soma;
      // a parte da separação (a planejada aplicada sem escolha): o par da separação, se não estiver bloqueado
      if (Number(o.lote_separacao_id) !== lote || o.origem_separacao_bloqueada === true) return soma;
      return soma + (todasDoLote(esc) ? qtd : Math.min(qtd, pendentePlanejado(o)));
    }, 0);
    if (levado > 1e-9 && serie.lote_saldo_livre - levado <= 1e-9) return 'acima';
    const marcadas = seriesDoItem(item)?.escolhidas || [];
    // a não marcada num item que já tem a quantidade vem apagada pela contagem — o rótulo a mais seria ruído (RN-326.04)
    if (!marcadas.includes(Number(serie.id)) && marcadas.length >= (parseFloat(quantidadesEntrega[item.id]) || 0)) return null;
    const outrasDoItem = marcadas.filter((id) => Number(id) !== Number(serie.id) && loteDe.get(Number(id)) === lote).length;
    if (outrasDoItem > 0 && levado + outrasDoItem + 1 > serie.lote_saldo_livre + 1e-9) return 'item';
    return null;
  };
  const serieDeLoteEsvaziado = (item, serie) => motivoSerieEsvaziada(item, serie) !== null;

  // Confirmar só com cada item serializado (com quantidade > 0) tendo EXATAMENTE a quantidade.
  const entregaSeriesPendente = () => (detalhe?.itens || []).some((i) => {
    if (maxQtdEntrega(i) <= 0) return false;
    const qtd = parseFloat(quantidadesEntrega[i.id]) || 0;
    if (qtd <= 0) return false;
    const s = seriesDoItem(i);
    if (!s) return false;
    if (s.carregando) return true;
    if (s.lotesMisturados) return true;
    // Etapa 326 (RN-326.06): a marcada cujo lote o item acima esvaziou trava o Confirmar (a porta recusaria).
    if (s.visiveis.some((x) => s.escolhidas.includes(Number(x.id)) && serieDeLoteEsvaziado(i, x))) return true;
    return s.escolhidas.length !== qtd;
  });

  const alternarSerie = (itemId, serieId) => {
    setSeriesEscolhidas((prev) => {
      const atual = prev[itemId] || [];
      const id = Number(serieId);
      return { ...prev, [itemId]: atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id] };
    });
  };

  // Fase 5 (review da Etapa 61): relê as séries EM_ESTOQUE dos materiais serializados do modal e
  // mantém só as marcações que continuam em estoque. Mesma guarda de sequência do efeito de carga
  // (fechar/reabrir o modal no meio descarta a resposta). Falha = lista vazia com o aviso de falha.
  const recarregarSeriesEntrega = () => {
    const seq = seriesEntregaSeqRef.current;
    Object.entries(seriesEntrega).forEach(async ([materialId, info]) => {
      if (!info?.serializado) return;
      let novo;
      try {
        const r = await api.get(`/almoxarifado/materiais/${materialId}/series?status=EM_ESTOQUE`);
        novo = { serializado: true, series: Array.isArray(r?.data) ? r.data : [], falhou: false };
      } catch (err) {
        novo = { serializado: true, series: [], falhou: true };
      }
      if (seriesEntregaSeqRef.current !== seq) return;
      // Etapa 232 (B1525, Fase 2): a marcada que ficou num lote impedido sai do estado — não só da conta. Senão, liberado o lote e relidas
      // as séries de novo, ela voltava marcada ao lado da que o almoxarife marcou no lugar dela (contador "4 de 3").
      const ids = new Set(novo.series.filter((s) => !serieNaoSai(s)).map((s) => Number(s.id)));
      const itensDoMaterial = new Set((detalhe?.itens || [])
        .filter((i) => String(i.material_id) === String(materialId)).map((i) => String(i.id)));
      setSeriesEntrega((prev) => ({ ...prev, [materialId]: novo }));
      setSeriesEscolhidas((prev) => {
        const prox = { ...prev };
        Object.keys(prox).forEach((itemId) => {
          if (itensDoMaterial.has(String(itemId))) prox[itemId] = prox[itemId].filter((id) => ids.has(Number(id)));
        });
        return prox;
      });
    });
  };

  const handleEntregar = async () => {
    const seriesMap = {};
    (detalhe?.itens || []).forEach((i) => {
      const s = seriesDoItem(i);
      if (s && !s.carregando && s.escolhidas.length) seriesMap[i.id] = s.escolhidas;
    });
    const itens_atendidos = montarItensEntrega(detalhe, quantidadesEntrega, origensEntrega, seriesMap, motivosSubstituicao);
    await entregarItens(itens_atendidos);
  };

  const handleCancelar = async (id) => {
    if (!window.confirm('Cancelar esta requisição?')) return;
    try {
      const url = warehouseMode
        ? `/almoxarifado/requisicoes/${id}/cancelar`
        : `/requisicoes-material/${id}/cancelar`;
      await api.put(url);
      toast.success('Requisição cancelada');
      fecharDetalhe();
      loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao cancelar');
    }
  };

  const handleExcluir = async () => {
    const targetId = excluirTarget?.id;
    if (!targetId || !justificativaExclusao.trim()) {
      toast.error('Informe a justificativa da exclusão');
      return;
    }
    setSaving(true);
    try {
      const deleteUrl = warehouseMode
        ? `/almoxarifado/requisicoes/${targetId}`
        : `/requisicoes-material/${targetId}`;
      const res = await api.delete(deleteUrl, {
        data: { justificativa: justificativaExclusao.trim() },
      });
      const estornados = res.data?.estornos?.length || 0;
      toast.success(estornados > 0
        ? `Requisição excluída. Estoque estornado em ${estornados} item(ns).`
        : 'Requisição excluída.');
      setShowExcluir(false);
      setExcluirTarget(null);
      setJustificativaExclusao('');
      if (selectedId === targetId) fecharDetalhe();
      loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao excluir requisição');
      // Etapa 93 (Fase 5, achado A): 409 (a requisicao mudou durante a exclusao — o estorno pode ja ter sido
      // feito) e 404 (outra pessoa ja excluiu) fecham o modal e recarregam. Antes o modal ficava aberto com a
      // justificativa preenchida e o segundo clique em "Confirmar Exclusao" mandava a exclusao de novo sobre um
      // estado que a tela nao mostrava (com o 409, estornava de novo). Os demais erros (400 de validacao do
      // estorno) mantem o modal: corrigir e tentar de novo e o gesto certo.
      const status = err.response?.status;
      if (status === 409 || status === 404) {
        setShowExcluir(false);
        setExcluirTarget(null);
        setJustificativaExclusao('');
        loadRequisicoes();
        if (selectedId === targetId) {
          if (status === 404) fecharDetalhe();
          else abrirDetalhe(targetId, { force: true });
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const abrirExcluirModal = (requisicao, { temEntregue = false } = {}) => {
    setExcluirTarget({
      id: requisicao.id,
      numero: requisicao.numero,
      temEntregue,
    });
    setJustificativaExclusao('');
    setShowExcluir(true);
  };

  // Ações do ciclo completo (Task 6) — todas exclusivas de /almoxarifado/requisicoes;
  // /requisicoes-material não tem essas rotas, por isso os botões só aparecem em
  // warehouseMode (ver JSX abaixo).
  const closeConfirmDialog = () => setConfirmDialog(null);

  const handleEnviar = async (id) => {
    setSaving(true);
    try {
      await api.post(`/almoxarifado/requisicoes/${id}/enviar`);
      toast.success('Requisição enviada para aprovação!');
      closeConfirmDialog();
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao enviar requisição');
    } finally {
      setSaving(false);
    }
  };

  const handleLiberarRetirada = async (id) => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/liberar-retirada`);
      toast.success('Requisição liberada para retirada!');
      closeConfirmDialog();
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao liberar retirada');
    } finally {
      setSaving(false);
    }
  };

  // Etapa 28 (C3/C6): segunda conferência da separação. Sem corpo — quem confere é o
  // usuário logado, e o backend recusa (403) quem aparece em qualquer rodada de separação.
  const handleConferirSeparacao = async (id) => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/conferir-separacao`);
      toast.success('Separação conferida!');
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao conferir separação');
    } finally {
      setSaving(false);
    }
  };

  // Etapa 98 (T4, B502): devolver da caixa à prateleira — o inverso do separar, um item por vez. Não move estoque:
  // o servidor diminui o separado, limpa a conferência (B505) e leva a *Pronta* de volta a *Em Separação* (B504).
  const abrirModalDevolver = (item) => {
    setDevolverItem(item);
    setQtdDevolver(String(caixaDoItem(item)));
    setMotivoDevolver('');
  };
  const fecharModalDevolver = () => {
    setDevolverItem(null);
    setQtdDevolver('');
    setMotivoDevolver('');
  };
  const qtdDevolverValida = (item, valor) => {
    const q = Number(String(valor).replace(',', '.'));
    return String(valor).trim() !== '' && Number.isFinite(q) && q > 1e-9 && q <= caixaDoItem(item) + 1e-9;
  };
  const handleDevolverPrateleira = async () => {
    if (!detalhe || !devolverItem) return;
    const motivo = motivoDevolver.trim();
    if (!motivo || !qtdDevolverValida(devolverItem, qtdDevolver)) return;
    const id = detalhe.id;
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/devolver-separado`, {
        motivo,
        itens: [{ item_id: devolverItem.id, quantidade: Number(String(qtdDevolver).replace(',', '.')) }],
      });
      toast.success('Devolvido à prateleira');
      fecharModalDevolver();
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao devolver à prateleira');
      // D409: a caixa mudou enquanto a devolução era registrada — o modal mostrava uma caixa que já não existe.
      // Fecha e recarrega (molde do 409 da separação, B463); os 400 mantêm o modal (corrigir e tentar de novo).
      if (err.response?.status === 409) {
        fecharModalDevolver();
        await abrirDetalhe(id, { force: true });
        await loadRequisicoes();
      }
    } finally {
      setSaving(false);
    }
  };

  // Etapa 98 (Fase 2, B-1): em *Parcialmente Atendida* com crítico na caixa e a conferência limpa (a devolução a
  // limpa, B505), a entrega cai no C3 e o "Conferir separação" só existe em *Em Separação*. A saída é a separação
  // vazia (`itens_separados: []`), que leva a *Em Separação* sem rodada — e lá outra pessoa confere.
  const handleSepararDeNovoParaConferir = async (id) => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/separar`, { itens_separados: [] });
      toast.success('Requisição de volta a Em Separação — confira a separação');
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao reabrir a separação');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmarRecebimento = async (id) => {
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${id}/confirmar-recebimento`);
      toast.success('Recebimento confirmado!');
      closeConfirmDialog();
      await abrirDetalhe(id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao confirmar recebimento');
    } finally {
      setSaving(false);
    }
  };

  const handleEncerrar = async () => {
    if (!detalhe) return;
    setSaving(true);
    try {
      await api.put(`/almoxarifado/requisicoes/${detalhe.id}/encerrar`, {
        motivo: motivoEncerramento.trim() || undefined,
      });
      toast.success('Requisição encerrada!');
      setShowEncerrar(false);
      setMotivoEncerramento('');
      await abrirDetalhe(detalhe.id, { force: true });
      await loadRequisicoes();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao encerrar requisição');
    } finally {
      setSaving(false);
    }
  };

  const handleCopiar = async (id) => {
    setSaving(true);
    try {
      const res = await api.post(`/almoxarifado/requisicoes/${id}/copiar`);
      toast.success(`Rascunho ${res.data.numero} criado a partir desta requisição!`);
      closeConfirmDialog();
      await loadRequisicoes();
      await abrirDetalhe(res.data.id, { force: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao copiar requisição');
    } finally {
      setSaving(false);
    }
  };

  // Etapa 161 (RN-161.06, C397): as datas daqui sao todas CURRENT_TIMESTAMP/datetime('now') (UTC sem fuso) — mostradas na hora local
  const formatDate = (d) => formatarInstanteDoBanco(d, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

  // Etapa 28 (C6). `separacoes`/`conferencia`/`conferencia_obrigatoria` só vêm do
  // GET /almoxarifado/requisicoes/:id — no modo não-warehouse (/requisicoes-material/:id)
  // não existem, por isso os defaults: sem eles, a tela se comporta como antes.
  const separacoes = detalhe?.separacoes || [];
  const euSeparei = !!user?.id && separacoes.some((s) => Number(s.usuario_id) === Number(user.id));
  // Etapa 94 (B460): legado com tudo separado num status pré-separação — o modal confirma com zero ("Reabrir
  // separação"): o servidor leva a Em Separação e daí se entrega. Mesmo predicado da fila (RETOMAR_SEPARACAO).
  const reabrirSeparacao = !!detalhe && separacaoAReabrir(detalhe.status, detalhe.itens)
    && (detalhe.itens || []).every((i) => maxQtdSeparacao(i) <= 0);
  const conferenciaPendente = !!detalhe?.conferencia_obrigatoria && !detalhe?.conferencia;
  const TITLE_CONFERENCIA_PENDENTE = 'Esta requisição tem material crítico separado e precisa da segunda conferência antes de sair';

  const StatusBadge = ({ status }) => {
    const info = STATUS_INFO[status] || { label: status, cls: 'almox-badge-ajuste', icon: FiClock };
    const Icon = info.icon;
    return <span className={`almox-badge ${info.cls}`}><Icon size={10} />{info.label}</span>;
  };

  const UrgenciaBadge = ({ urgencia }) => {
    const info = URGENCIA_INFO[urgencia] || URGENCIA_INFO.NORMAL;
    if (urgencia === 'NORMAL') return null;
    return (
      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: info.cor, display: 'flex', alignItems: 'center', gap: 3 }}>
        <FiAlertTriangle size={10} />{info.label}
      </span>
    );
  };

  // Filtro por tipo é só local (GET /almoxarifado/requisicoes não tem query param
  // tipo_requisicao no server) — filtra o array já carregado, sem round-trip.
  const requisicoesExibidas = filtroTipo
    ? requisicoes.filter((r) => r.tipo_requisicao === filtroTipo)
    : requisicoes;

  // Etapa 47 (T7): enquanto houver pendência de regra aberta, o servidor recusa /aprovar e
  // /aprovar-valor (gate). A tela desabilita os botões e diz POR QUÊ, em vez de deixar o clique
  // cair num 400.
  const pendenciasRegraAbertas = Number(detalhe?.pendencias_regra_abertas) || 0;
  const temPendenciaRegra = pendenciasRegraAbertas > 0;
  const motivoPendenciaRegra = `Aguardando ${pendenciasRegraAbertas} aprovação(ões) de regra antes da aprovação`;

  return (
    <div className="almox-page">
      <AlmoxPageHeader
        title={warehouseMode ? 'Requisições de Material' : 'Minhas Requisições de Material'}
        subtitle={warehouseMode
          ? `${requisicoesExibidas.length} requisição${requisicoesExibidas.length !== 1 ? 'ões' : ''}`
          : `Setor: ${ctx.setor} · ${requisicoesExibidas.length} registro${requisicoesExibidas.length !== 1 ? 's' : ''}`}
        breadcrumbs={[{ label: warehouseMode ? 'Requisições' : 'Minhas Requisições' }]}
        flowSteps={warehouseMode ? REQUISICAO_FLOW : undefined}
        currentStep={warehouseMode && detalhe ? getRequisicaoStepIndex(detalhe.status) : undefined}
        actions={
          <>
            <button className="btn-almox-secondary" onClick={refreshAll} title="Atualizar lista e detalhe">
              <FiRefreshCw size={13} />
            </button>
            <button className="btn-almox-primary" onClick={() => navigate(novaPath)}>
              <FiPlus size={14} /> Nova Requisição
            </button>
          </>
        }
      />

      {/* Etapa 47 (T7): o que este usuario pode assinar agora. So no modo almoxarifado. */}
      {warehouseMode && (
        <FilaAprovacoesRegra recarregarEm={requisicoes} onAbrir={(id) => abrirDetalhe(id)} />
      )}
      {/* Etapa 48 (RN-04): a fila da aprovacao simples, so para quem pode aprovar. */}
      {warehouseMode && pode('aprovar_requisicao') && (
        <FilaAprovacaoSimples user={user} recarregarEm={requisicoes} onAbrir={(id) => abrirDetalhe(id)} />
      )}

      {/* Filtros */}
      <div className="almox-filters">
        {warehouseMode && souAprovadorValor && (
          <button
            className={filtroAprovacoesValor ? 'btn-almox-primary' : 'btn-almox-secondary'}
            onClick={() => {
              setFiltroAprovacoesValor((v) => !v);
              if (!filtroAprovacoesValor) setFiltroStatus('');
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <FiDollarSign size={13} /> Aprovações de valor
          </button>
        )}
        <select className="almox-select" value={filtroStatus} disabled={filtroAprovacoesValor}
          onChange={e => { setFiltroStatus(e.target.value); setFiltroAprovacoesValor(false); }}>
          <option value="">Todos os status</option>
          {Object.entries(STATUS_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select className="almox-select" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
          <option value="">Todos os tipos</option>
          {Object.entries(TIPO_REQUISICAO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {escolheMinhas && <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem', color: 'var(--gmp-text)' }}>
          <input type="checkbox" checked={filtroMinha} onChange={e => setFiltroMinha(e.target.checked)} />
          {warehouseMode ? 'Apenas minhas' : 'Somente minhas solicitações'}
        </label>}
        {(filtroStatus || (escolheMinhas && filtroMinha) || filtroAprovacoesValor || filtroTipo) && (
          <button className="btn-almox-secondary" onClick={() => { setFiltroStatus(''); setFiltroMinha(!escolheMinhas); setFiltroAprovacoesValor(false); setFiltroTipo(''); }}>
            <FiFilter size={13} /> Limpar
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedId ? '1fr 420px' : '1fr', gap: 20 }}>
        {/* Tabela */}
        <div className="almox-table-container">
          {loading ? <SkeletonTable rows={8} columns={6} /> : requisicoesExibidas.length === 0 ? (
            <div className="almox-empty"><p>Nenhuma requisição encontrada</p></div>
          ) : (
            <table className="almox-table">
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Solicitante</th>
                  <th>Tipo</th>
                  <th>Urgência</th>
                  <th>OS / Ref.</th>
                  <th>Itens</th>
                  {warehouseMode && <th>Valor</th>}
                  <th>Status</th>
                  <th>Data</th>
                  {isAdmin && <th style={{ width: 56 }}>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {requisicoesExibidas.map(r => (
                  <tr key={r.id} style={{ cursor: 'pointer', background: selectedId === r.id ? 'rgba(79,172,254,0.06)' : '' }}
                    onClick={() => abrirDetalhe(r.id, { force: true })}>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'monospace', color: '#4facfe' }}>{r.numero}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{r.solicitante_nome}</div>
                      {r.departamento && <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>{r.departamento}</div>}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>{TIPO_REQUISICAO_LABELS[r.tipo_requisicao] || r.tipo_requisicao || '—'}</td>
                    <td><UrgenciaBadge urgencia={r.urgencia} /></td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)' }}>{r.os_referencia || '—'}</td>
                    <td style={{ fontWeight: 700 }}>{r.total_itens}</td>
                    {warehouseMode && (
                      <td style={{ fontSize: '0.8rem', fontWeight: 600, color: r.requer_aprovacao_valor ? 'var(--gmp-warning)' : 'var(--gmp-text)' }}>
                        {formatMoeda(r.valor_total)}
                      </td>
                    )}
                    <td><StatusBadge status={r.status} /></td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', whiteSpace: 'nowrap' }}>{formatDate(r.created_at)}</td>
                    {isAdmin && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn-almox-danger"
                          title="Excluir requisição"
                          style={{ padding: '4px 8px', minWidth: 0 }}
                          onClick={() => abrirExcluirModal(r)}
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Painel de detalhe */}
        {selectedId && (
          <div style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 12, overflow: 'hidden', height: 'fit-content', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--gmp-border)', background: 'var(--gmp-bg)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'sticky', top: 0, zIndex: 2 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: '#4facfe', fontFamily: 'monospace' }}>{detalhe?.numero || '...'}</div>
                {detalhe && <StatusBadge status={detalhe.status} />}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                {detalhe && (
                  <button
                    type="button"
                    className="btn-almox-secondary"
                    title="Atualizar detalhe e saldos"
                    style={{ padding: '4px 8px', minWidth: 0 }}
                    onClick={() => abrirDetalhe(detalhe.id, { force: true })}
                    disabled={loadingDetalhe}
                  >
                    <FiRefreshCw size={14} style={loadingDetalhe ? { animation: 'spin 1s linear infinite' } : undefined} />
                  </button>
                )}
                <button className="almox-modal-close" onClick={fecharDetalhe}>✕</button>
              </div>
            </div>

            {loadingDetalhe || !detalhe ? (
              <div className="almox-loading"><FiRefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} /> Carregando...</div>
            ) : (
              <div style={{ padding: 20 }}>
                {/* Info */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                  {[
                    ['Solicitante', detalhe.solicitante_nome],
                    ['Tipo', TIPO_REQUISICAO_LABELS[detalhe.tipo_requisicao] || detalhe.tipo_requisicao || '—'],
                    ['Departamento', detalhe.departamento || '—'],
                    ['OS / Referência', textoOsDaRequisicao(detalhe)], // Etapa 354 (RN-354.07): a digitada antiga marcada
                    // Etapa 294 (RN-294.06, B1698): o projeto gravado; sem ele, o da OS cadastrada (do mesmo cliente) — dito "(da OS)".
                    ['Projeto', detalhe.projeto_nome ? `${detalhe.projeto_nome}${detalhe.projeto_da_os ? ' (da OS)' : ''}` : '—'],
                    ['Urgência', URGENCIA_INFO[detalhe.urgencia]?.label || detalhe.urgencia],
                    ['Data', formatDate(detalhe.created_at)],
                    ...(detalhe.valor_total != null ? [['Valor Total', formatMoeda(detalhe.valor_total)]] : []),
                    ['Aprovador', detalhe.aprovador_nome || '—'],
                    ...(detalhe.aprovador_valor_nome ? [['Aprov. Valor', detalhe.aprovador_valor_nome]] : []),
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', textTransform: 'uppercase', fontWeight: 600 }}>{k}</div>
                      <div style={{ fontSize: '0.875rem', color: 'var(--gmp-text)', fontWeight: 500 }}>{v}</div>
                    </div>
                  ))}
                </div>
                {detalhe.observacoes && (
                  <div style={{ background: 'var(--gmp-bg)', border: '1px solid var(--gmp-border)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.85rem', color: 'var(--gmp-text-light)' }}>
                    💬 {detalhe.observacoes}
                  </div>
                )}
                {detalhe.rejeicao_motivo && (
                  <div style={{ background: 'rgba(229,25,58,0.06)', border: '1px solid rgba(229,25,58,0.2)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.85rem', color: 'var(--gmp-error)' }}>
                    ❌ Motivo: {detalhe.rejeicao_motivo}
                  </div>
                )}
                {detalhe.recebimento_confirmado_em && (
                  <div style={{ background: 'rgba(26,163,74,0.08)', border: '1px solid rgba(26,163,74,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.85rem', color: 'var(--gmp-success)' }}>
                    <FiUserCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Recebimento confirmado pelo solicitante em {formatDate(detalhe.recebimento_confirmado_em)}
                  </div>
                )}
                {detalhe.status === 'AGUARDANDO_APROVACAO_VALOR' && (
                  <div style={{ background: 'rgba(229,152,0,0.08)', border: '1px solid rgba(229,152,0,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.85rem', color: 'var(--gmp-warning)' }}>
                    <FiDollarSign size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Valor total de <strong>{formatMoeda(detalhe.valor_total)}</strong> excede o limite de liberação automática.
                    Aguardando aprovação de alto valor.
                  </div>
                )}
                {/* Etapa 47 (T7): as pendências de regra, com o "Assinar" de quem pode. */}
                {warehouseMode && (
                  <AprovacoesRegraRequisicao
                    requisicao={detalhe}
                    user={user}
                    onAssinado={async () => { await abrirDetalhe(detalhe.id, { force: true }); await loadRequisicoes(); }}
                  />
                )}
                {warehouseMode && temPendenciaRegra && ['PENDENTE', 'AGUARDANDO_APROVACAO_VALOR'].includes(detalhe.status) && (
                  <div className="almox-hint-banner" data-testid="aviso-pendencia-regra" style={{ marginBottom: 16, fontSize: '0.8rem' }}>
                    {motivoPendenciaRegra}. Quem assina cada regra está no bloco acima.
                  </div>
                )}

                {/* Itens */}
                <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--gmp-text)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
                  Itens ({detalhe.itens.length})
                </div>
                {detalhe.itens.map(item => (
                  <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--gmp-border)' }}>
                    {item.foto ? (
                      <img src={resolveMaterialPhotoUrl(item.foto)} alt={item.material_nome} className="almox-foto-thumb" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    ) : (
                      <div className="almox-foto-placeholder"><FiPackage size={16} /></div>
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {item.tipo_icone && <span>{item.tipo_icone}</span>}
                        {item.material_nome}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                        {item.material_codigo} · Saldo: {numeroPtBr(item.saldo_atual)} {item.unidade}
                        {item.localizacao && (
                          <span> · 📍 {prefixarAlmoxarifado(item.localizacao, item.almoxarifado_codigo)}</span>
                        )}
                      </div>
                      {item.localizacao_padrao_id && (
                        <Link to={`/almoxarifado/mapa?loc=${item.localizacao_padrao_id}`}
                          style={{ fontSize: '0.7rem', color: '#4facfe', display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 2 }}
                          onClick={e => e.stopPropagation()}>
                          <FiMap size={10} /> Ver no mapa
                        </Link>
                      )}
                    </div>
                    <div style={{ textAlign: 'right', minWidth: 130 }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--gmp-text-light)', lineHeight: 1.5 }}>
                        <div>Solicitado: <strong>{numeroPtBr(item.quantidade_solicitada)}</strong></div>
                        <div>Separado: <strong>{numeroPtBr(getSeparado(item))}</strong></div>
                        {/* Etapa 59 (RN-05): de onde foi separado — só enquanto há separado a entregar. */}
                        {/* Etapa 270 (RN-270.04): com outras prateleiras, todas numa linha só ("separado de A-01 (3 UN) · B-02 (2 UN)"). */}
                        {textoSeparadoDe(item) && getSeparado(item) > getEntregue(item) && (
                          <div data-testid={`separado-de-${item.id}`}>{textoSeparadoDe(item)}</div>
                        )}
                        {!textoSeparadoDe(item) && item.origem_separacao_codigo && getSeparado(item) > getEntregue(item) && (
                          <div data-testid={`separado-de-${item.id}`}>
                            separado de <strong>{item.origem_separacao_codigo}</strong>
                            {item.lote_separacao_codigo ? ` — lote ${item.lote_separacao_codigo}` : ''}
                            {/* Etapa 196 (RN-196.12): quanto da caixa saiu dali, quando o servidor guardou (dado antigo: sem). */}
                            {item.quantidade_origem_separacao != null
                              ? ` (${fmtQtd(pendentePlanejado(item))}${(item.unidade || item.material_unidade) ? ` ${item.unidade || item.material_unidade}` : ''})`
                              : ''}
                          </div>
                        )}
                        <div>Entregue: <strong style={{ color: getEntregue(item) > 0 ? 'var(--gmp-success)' : 'inherit' }}>{numeroPtBr(getEntregue(item))}</strong></div>
                        {getPendente(item) > 0 && (
                          <div style={{ color: 'var(--gmp-warning)' }}>Pendente: <strong>{numeroPtBr(getPendente(item))}</strong></div>
                        )}
                      </div>
                      {getPendente(item) > 0 && Number(item.saldo_atual) < getPendente(item) && maxQtdEntrega(item) > 0 && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--gmp-warning)', marginTop: 4 }}>
                          ⚠ Saldo insuficiente para quantidade total — entrega parcial disponível
                        </div>
                      )}
                      {getPendente(item) > 0 && maxQtdEntrega(item) <= 0 && getEntregue(item) > 0 && Number(item.saldo_atual) < getPendente(item) && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--gmp-error)', marginTop: 4 }}>⚠ Sem estoque para entrega</div>
                      )}
                      {/* Etapa 98 (T4, B502): tirar da caixa o que não vai sair (quebrou, perdeu, separou errado). */}
                      {warehouseMode && STATUS_COM_CAIXA.includes(detalhe.status) && caixaDoItem(item) > 0 && (
                        <button type="button" className="btn-almox-secondary" data-testid={`devolver-prateleira-${item.id}`}
                          style={{ marginTop: 6, fontSize: '0.72rem', padding: '4px 8px' }}
                          onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; abrirModalDevolver(item); }}
                          disabled={saving}
                          title="Tira da caixa desta requisição o que não vai sair (quebrou, perdeu ou foi separado errado) — não move estoque">
                          <FiCornerUpLeft size={12} /> Devolver à prateleira
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* Rodadas de separação e segunda conferência (Etapa 28, C6) — leitura junto
                    da requisição, sem gate novo, no mesmo molde das assinaturas de entrega. */}
                {warehouseMode && (separacoes.length > 0 || detalhe.conferencia) && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--gmp-text)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                      Separação{separacoes.length > 0 ? ` (${separacoes.length})` : ''}
                    </div>
                    {separacoes.map((s) => {
                      // Etapa 60 (RN-03): os itens divergentes da rodada, para quem confere. O mesmo item
                      // pode vir em mais de uma entrada (só pela API); o servidor grava a régua do item
                      // agregado em cada uma — então uma linha por item, com a soma das quantidades.
                      const porItem = new Map();
                      (Array.isArray(s.itens) ? s.itens : []).forEach((e) => {
                        if (!e) return;
                        const chave = Number(e.item_id);
                        const acc = porItem.get(chave);
                        if (!acc) {
                          porItem.set(chave, { ...e, quantidade: Number(e.quantidade) || 0 });
                          return;
                        }
                        acc.quantidade += Number(e.quantidade) || 0;
                        acc.divergente = acc.divergente || e.divergente;
                        if (acc.maximo == null && e.maximo != null) acc.maximo = e.maximo;
                        if (!acc.motivo_divergencia && e.motivo_divergencia) acc.motivo_divergencia = e.motivo_divergencia;
                      });
                      const divergentes = [...porItem.values()].filter((e) => e.divergente);
                      return (
                        <div key={s.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--gmp-border)', fontSize: '0.82rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FiPackage size={12} style={{ color: 'var(--gmp-text-light)', flexShrink: 0 }} />
                            <span style={{ fontWeight: 600 }}>{s.usuario_nome || `Usuário #${s.usuario_id}`}</span>
                            <span style={{ color: 'var(--gmp-text-light)' }}>
                              · {formatDate(s.created_at)} · {Number(s.itens_tocados) || 0} {Number(s.itens_tocados) === 1 ? 'item' : 'itens'}
                            </span>
                          </div>
                          {divergentes.map((e) => {
                            const itemDet = (detalhe.itens || []).find((i) => Number(i.id) === Number(e.item_id));
                            const nome = itemDet?.material_nome || `Item #${e.item_id}`;
                            const motivo = typeof e.motivo_divergencia === 'string' ? e.motivo_divergencia.trim() : '';
                            return (
                              <div key={`${s.id}-${e.item_id}`} data-testid={`divergencia-${s.id}-${e.item_id}`}
                                style={{ marginLeft: 20, marginTop: 4, fontSize: '0.78rem', color: 'var(--gmp-warning)' }}>
                                {`${nome}: separou ${numeroPtBr(e.quantidade)} de ${numeroPtBr(e.maximo)}${motivo ? ` — ${motivo}` : ' — sem motivo informado'}`}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                    {detalhe.conferencia && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', fontSize: '0.82rem', color: 'var(--gmp-success, #2e7d32)' }}>
                        <FiCheckCircle size={13} style={{ flexShrink: 0 }} />
                        <span>
                          Conferida por <strong>{detalhe.conferencia.usuario_nome}</strong> em {formatDate(detalhe.conferencia.em)}
                        </span>
                      </div>
                    )}
                    {conferenciaPendente && (
                      <div className="almox-hint-banner" style={{ marginTop: 8, fontSize: '0.78rem', borderColor: 'var(--gmp-warning)' }}>
                        Há material crítico separado — outra pessoa do almoxarifado precisa conferir antes de liberar ou entregar.
                      </div>
                    )}
                  </div>
                )}

                {/* Etapa 63 (RN-03): a entrega saiu de outro par que não o separado — o registro.
                    Etapa 65 (RN-03): a troca feita numa rodada de SEPARAÇÃO não diz "saiu de" — nada
                    saiu do estoque; diz o que estava separado e de onde veio a nova separação. */}
                {(Array.isArray(detalhe.substituicoes) ? detalhe.substituicoes : []).length > 0 && (
                  <div style={{ marginTop: 16 }} data-testid="substituicoes-origem">
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--gmp-text)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                      Substituições ({detalhe.substituicoes.length})
                    </div>
                    {detalhe.substituicoes.map((s) => {
                      const motivo = typeof s.motivo === 'string' ? s.motivo.trim() : '';
                      let texto;
                      if (s.momento === 'SEPARACAO') {
                        let destino = 'de mais de uma origem';
                        if (s.saiu_codigo) destino = `de ${s.saiu_codigo}${s.saiu_lote ? ` — lote ${s.saiu_lote}` : ''}`;
                        else if (s.saiu_lote) destino = `do lote ${s.saiu_lote}`;
                        else if (Number(s.automatica) === 1) destino = 'sem origem (automática)';
                        texto = `${s.material_codigo}: ${numeroPtBr(s.quantidade)} já separados de ${s.planejada_codigo}${s.planejada_lote ? ` — lote ${s.planejada_lote}` : ''}`
                          + ` · nova separação ${destino} — a origem anterior deixou de valer${motivo ? ` · ${motivo}` : ''}`;
                      } else {
                        texto = `${s.material_codigo}: ${numeroPtBr(s.quantidade)} — separado de ${s.planejada_codigo}${s.planejada_lote ? ` — lote ${s.planejada_lote}` : ''}`
                          + ` · saiu de ${s.saiu_codigo || 'automático'}${s.saiu_lote ? ` — lote ${s.saiu_lote}` : ''}`
                          // Etapa 252 (RN-252.03, C495): o automático que saiu todo de uma prateleira traz o endereço — diz qual, e que foi
                          // pelo automático (sem endereço, "saiu de automático", como antes).
                          + `${s.saiu_codigo && Number(s.automatica) === 1 ? ' (automático)' : ''}`
                          + `${motivo ? ` · ${motivo}` : ''}`;
                      }
                      return (
                        <div key={s.id} data-testid={`substituicao-${s.id}`} style={{ padding: '6px 0', borderBottom: '1px solid var(--gmp-border)', fontSize: '0.82rem' }}>
                          <div data-testid={`substituicao-texto-${s.id}`}>
                            {texto}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                            {s.usuario_nome || 'Usuário'} · {formatDate(s.em)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Etapa 98 (T4, B507): a trilha das devoluções da caixa à prateleira (`devolucoes_caixa` do detalhe). */}
                {(Array.isArray(detalhe.devolucoes_caixa) ? detalhe.devolucoes_caixa : []).length > 0 && (
                  <div style={{ marginTop: 16 }} data-testid="devolucoes-caixa">
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--gmp-text)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                      Devolvido à prateleira ({detalhe.devolucoes_caixa.length})
                    </div>
                    {detalhe.devolucoes_caixa.map((d) => {
                      const itemDet = (detalhe.itens || []).find((i) => Number(i.id) === Number(d.item_id));
                      const unidade = itemDet?.unidade || itemDet?.material_unidade || '';
                      const motivo = typeof d.motivo === 'string' ? d.motivo.trim() : '';
                      return (
                        <div key={d.id} data-testid={`devolucao-caixa-${d.id}`} style={{ padding: '6px 0', borderBottom: '1px solid var(--gmp-border)', fontSize: '0.82rem' }}>
                          <div>
                            <strong>{d.material_codigo}</strong>{itemDet?.material_nome ? ` ${itemDet.material_nome}` : ''}
                            {`: ${numeroPtBr(d.quantidade)}${unidade ? ` ${unidade}` : ''} devolvido${Number(d.quantidade) === 1 ? '' : 's'} à prateleira`}
                            {motivo ? ` — ${motivo}` : ''}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                            {d.usuario_nome || `Usuário #${d.usuario_id}`} · {formatDate(d.created_at)}
                            {d.conferencia_limpa ? ' · conferência refeita' : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Assinaturas de entrega (Etapa 15, C2) — leitura junto da requisição,
                    sem gate novo: quem vê a requisição vê as assinaturas dela. */}
                {(detalhe.assinaturas_entrega || []).length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--gmp-text)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                      Assinaturas de Entrega ({detalhe.assinaturas_entrega.length})
                    </div>
                    {detalhe.assinaturas_entrega.map((a) => (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--gmp-border)' }}>
                        <a href={resolveMaterialPhotoUrl(a.arquivo_url)} target="_blank" rel="noreferrer" title="Abrir assinatura em tamanho real">
                          <img
                            src={resolveMaterialPhotoUrl(a.arquivo_url)}
                            alt={`Assinatura de ${a.recebedor_nome}`}
                            style={{ width: 72, height: 36, objectFit: 'contain', background: '#fff', border: '1px solid var(--gmp-border)', borderRadius: 6, display: 'block' }}
                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          />
                        </a>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{a.recebedor_nome}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--gmp-text-light)' }}>
                            {formatDate(a.criado_em)}{a.criado_por_nome ? ` · colhida por ${a.criado_por_nome}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Ações — aprovação de valor. Só `souAprovadorValor` (Etapa 184, Fase 5): o servidor o calcula com o
                    mesmo critério do portão de /aprovar-valor; o `isAdmin` desta tela aceitava quem o portão recusa (403). */}
                {warehouseMode && detalhe.status === 'AGUARDANDO_APROVACAO_VALOR' && souAprovadorValor && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
                    <button className="btn-almox-primary" style={{ flex: 1, justifyContent: 'center', minWidth: 140 }}
                      onClick={handleAprovarValor} disabled={saving || temPendenciaRegra}
                      title={temPendenciaRegra ? motivoPendenciaRegra : undefined}>
                      <FiCheck size={14} /> Aprovar Liberação
                    </button>
                    <button className="btn-almox-danger" style={{ flex: 1, justifyContent: 'center', minWidth: 100 }}
                      onClick={() => setShowRejeitarValor(true)}>
                      <FiX size={14} /> Reprovar
                    </button>
                  </div>
                )}
                {warehouseMode && detalhe.status === 'AGUARDANDO_APROVACAO_VALOR' && !souAprovadorValor && (
                  <div className="almox-hint-banner" style={{ marginTop: 20, fontSize: '0.8rem' }}>
                    Esta requisição aguarda aprovação de um aprovador de alto valor configurado.
                  </div>
                )}

                {/* Ação — rascunho: só sai do rascunho quando o solicitante (ou admin) envia */}
                {warehouseMode && detalhe.status === 'RASCUNHO' && (
                  <div style={{ marginTop: 20 }}>
                    <div className="almox-hint-banner" style={{ marginBottom: 12, fontSize: '0.8rem' }}>
                      Rascunho — a requisição só entra no fluxo de aprovação (e-mails, avaliação de valor) depois de enviada.
                    </div>
                    {/* Etapa 377 (RN-377.06): editar o rascunho no mesmo formulario da Nova Requisicao — quem pode e quem envia */}
                    {(detalhe.solicitante_id === user?.id || isAdmin) && (
                      <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginBottom: 8 }}
                        onClick={() => navigate(`/almoxarifado/requisicoes/${detalhe.id}/editar`)} disabled={saving}>
                        <FiEdit3 size={14} /> Editar rascunho
                      </button>
                    )}
                    {(detalhe.solicitante_id === user?.id || isAdmin) && (
                      <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
                        onClick={() => setConfirmDialog({
                          title: 'Enviar Requisição',
                          message: `Enviar a requisição ${detalhe.numero} para aprovação? Ela sai do rascunho e entra no fluxo normal.`,
                          confirmLabel: 'Enviar',
                          onConfirm: () => handleEnviar(detalhe.id),
                        })}
                        disabled={saving}>
                        <FiSend size={14} /> Enviar Requisição
                      </button>
                    )}
                  </div>
                )}

                {/* Ações — somente almoxarifado (aprovação/separação/entrega) */}
                {warehouseMode && detalhe.status === 'PENDENTE' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
                    <button className="btn-almox-primary" style={{ flex: 1, justifyContent: 'center', minWidth: 140 }}
                      onClick={(e) => { if (!bloquearSeNaoPode('aprovar_requisicao', e)) return; handleAprovar(detalhe.id, true); }} disabled={saving || temPendenciaRegra}
                      title={temPendenciaRegra ? motivoPendenciaRegra : 'Aprova a requisição e já abre a separação dos materiais'}>
                      <FiCheck size={14} /> Aprovar e Separar
                    </button>
                    <button className="btn-almox-secondary" style={{ flex: 1, justifyContent: 'center', minWidth: 120 }}
                      onClick={(e) => { if (!bloquearSeNaoPode('aprovar_requisicao', e)) return; handleAprovar(detalhe.id, false); }} disabled={saving || temPendenciaRegra}
                      title={temPendenciaRegra ? motivoPendenciaRegra : 'Aprova a requisição sem iniciar a separação agora'}>
                      <FiCheck size={14} /> Só Aprovar
                    </button>
                    <button className="btn-almox-danger" style={{ flex: 1, justifyContent: 'center', minWidth: 100 }}
                      onClick={(e) => {
                        // espelha a regra do backend: rejeitar a PRÓPRIA é desistência e
                        // qualquer solicitante pode; rejeitar a de outro exige o perfil.
                        const propria = detalhe.solicitante_id === user?.id;
                        if (!propria && !bloquearSeNaoPode('aprovar_requisicao', e)) return;
                        setShowRejeitar(true);
                      }}
                      title="Recusa a requisição — exige um motivo, que fica registrado para o solicitante">
                      <FiX size={14} /> Rejeitar
                    </button>
                  </div>
                )}
                {warehouseMode && ['APROVADO', 'AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA', 'PARCIALMENTE_RESERVADA', 'TOTALMENTE_RESERVADA'].includes(detalhe.status) && (() => {
                  // Etapa 73 (RN-07): quem espera e já tem o que separar ouve que chegou — no lugar do
                  // "sem saldo", que deixaria de ser verdade. Separar não reserva: o saldo é de todos.
                  const esperando = ['AGUARDANDO_ESTOQUE', 'AGUARDANDO_COMPRA'].includes(detalhe.status);
                  const chegou = esperando ? separavelAgoraPorItem(detalhe.itens) : [];
                  return (
                  <div style={{ marginTop: 20 }}>
                    <div className="almox-hint-banner" style={{ marginBottom: 12, fontSize: '0.8rem' }}>
                      {chegou.length > 0 && (
                        <>
                          Chegou material para esta requisição — já dá para separar. O material ainda não está reservado para ela.
                          {' '}Dá para separar agora: {chegou.map(({ item, quantidade }) =>
                            `${numeroPtBr(quantidade)} ${item.unidade || item.material_unidade || ''} de ${item.material_nome}`.replace(/\s+/g, ' ')).join('; ')}.
                          {' '}O saldo é compartilhado: enquanto não for separado, outra requisição pode separá-lo antes.
                        </>
                      )}
                      {chegou.length === 0 && detalhe.status === 'AGUARDANDO_ESTOQUE' && 'Sem saldo disponível no momento — inicie a separação assim que o estoque for reposto.'}
                      {chegou.length === 0 && detalhe.status === 'AGUARDANDO_COMPRA' && 'Sem saldo disponível — há uma solicitação de compra em andamento para os materiais desta requisição.'}
                      {detalhe.status === 'APROVADO' && 'Próximo passo: separe os materiais (máximo disponível em estoque) e confirme a entrega.'}
                      {detalhe.status === 'PARCIALMENTE_RESERVADA' && 'Parte dos itens não tinha saldo e ficou sem reserva — separe o que está reservado e acompanhe a reposição do restante.'}
                      {detalhe.status === 'TOTALMENTE_RESERVADA' && 'Todo o saldo desta requisição está reservado — inicie a separação.'}
                    </div>
                    <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
                      onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; abrirModalSeparacao(); }} disabled={saving}
                      title="Registra quanto de cada item foi separado fisicamente, limitado ao saldo disponível">
                      <FiPackage size={14} /> Iniciar Separação
                    </button>
                  </div>
                  );
                })()}
                {warehouseMode && detalhe.status === 'EM_SEPARACAO' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
                    <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
                      onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; abrirModalSeparacao(); }}
                      title="Separa mais quantidade — para tirar da caixa, use Devolver à prateleira no item">
                      <FiPackage size={14} /> Ajustar Separação
                    </button>
                    {/* Etapa 28: segunda conferência — quem separou não confere (o backend
                        dá 403 de qualquer jeito; aqui o botão já nasce desabilitado). */}
                    {/* Etapa 99 (T2b, B523): segue a CAIXA, como o Liberar abaixo — o servidor recusa conferir a caixa
                        vazia ("Nenhum item separado"); o separado acumulado oferecia o botão sobre nada. */}
                    {!detalhe.conferencia && detalhe.itens.some((i) => caixaDoItem(i) > 0) && (
                      <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
                        onClick={(e) => { if (!bloquearSeNaoPode('conferir_separacao', e)) return; handleConferirSeparacao(detalhe.id); }}
                        disabled={saving || euSeparei}
                        title={euSeparei
                          ? 'Você separou esta requisição — a segunda conferência precisa ser feita por outra pessoa'
                          : 'Confere fisicamente o que foi separado; obrigatória quando há material crítico'}>
                        <FiUserCheck size={14} /> Conferir separação
                      </button>
                    )}
                    {/* Etapa 98 Fase 5: o servidor recusa o liberar com a caixa vazia (separado = entregue) — o botao segue a caixa. */}
                    {detalhe.itens.some((i) => caixaDoItem(i) > 0) && (
                      <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
                        onClick={(e) => {
                          if (!bloquearSeNaoPode('separar_emitir', e)) return;
                          setConfirmDialog({
                            title: 'Liberar para Retirada',
                            message: `Liberar a requisição ${detalhe.numero} para retirada? O solicitante poderá buscar os itens já separados.`,
                            confirmLabel: 'Liberar',
                            onConfirm: () => handleLiberarRetirada(detalhe.id),
                          });
                        }}
                        disabled={saving || conferenciaPendente}
                        title={conferenciaPendente ? TITLE_CONFERENCIA_PENDENTE : 'Marca a requisição como pronta para o solicitante buscar os itens já separados'}>
                        <FiCheckSquare size={14} /> Liberar para Retirada
                      </button>
                    )}
                    {temEntregavel(detalhe.itens) ? (
                      <>
                      <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
                        onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; handleConfirmarEntrega({ direto: true }); }}
                        disabled={saving || conferenciaPendente || entregaDiretaImpedida.length > 0}
                        title={conferenciaPendente ? TITLE_CONFERENCIA_PENDENTE : (entregaDiretaImpedida.length > 0
                          ? 'O lote ou a prateleira de onde a peça foi separada não sai — use "Entregar escolhendo de onde sai…"'
                          : 'Entrega os itens separados e dá baixa no estoque — a movimentação fica registrada no livro')}>
                        <FiTruck size={14} /> {saving ? 'Confirmando...' : 'Confirmar Entrega e Baixar Estoque'}
                      </button>
                      {/* Etapa 58: a entrega direta (um clique) nao escolhe de onde sai; esta abre o modal com
                          "Sai de" por item — o mesmo gesto, com a origem, sem mudar o botao principal. */}
                      <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
                        data-testid="entregar-escolhendo-origem"
                        onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; handleConfirmarEntrega({ direto: false }); }}
                        disabled={saving || conferenciaPendente}
                        title="Abre a entrega item a item para escolher o endereço (e o lote) de onde cada material sai">
                        Entregar escolhendo de onde sai…
                      </button>
                      {/* Etapa 231 (C532, B1520): por que o botão de um clique está apagado. */}
                      {entregaDiretaImpedida.length > 0 && (
                        <div id="entrega-direta-lote-impedido" style={{ fontSize: '0.75rem', color: 'var(--gmp-warning, #b45309)' }}>
                          {entregaDiretaImpedida.map((i) => <div key={i.id}>{fraseEntregaDiretaImpedida(i)}</div>)}
                        </div>
                      )}
                      </>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', textAlign: 'center', padding: '8px 0' }}>
                        Nenhuma quantidade separada disponível para entrega no momento.
                      </div>
                    )}
                  </div>
                )}
                {warehouseMode && detalhe.status === 'PRONTA_PARA_RETIRADA' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 20 }}>
                    <div className="almox-hint-banner" style={{ fontSize: '0.8rem' }}>
                      Pronta para retirada — aguardando o solicitante buscar o material separado.
                    </div>
                    {temEntregavel(detalhe.itens) ? (
                      <>
                      <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
                        onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; handleConfirmarEntrega({ direto: true }); }}
                        disabled={saving || conferenciaPendente || entregaDiretaImpedida.length > 0}
                        title={conferenciaPendente ? TITLE_CONFERENCIA_PENDENTE : (entregaDiretaImpedida.length > 0
                          ? 'O lote ou a prateleira de onde a peça foi separada não sai — use "Entregar escolhendo de onde sai…"'
                          : 'Entrega os itens separados e dá baixa no estoque — a movimentação fica registrada no livro')}>
                        <FiTruck size={14} /> {saving ? 'Confirmando...' : 'Confirmar Entrega e Baixar Estoque'}
                      </button>
                      {/* Etapa 58: a entrega direta (um clique) nao escolhe de onde sai; esta abre o modal com
                          "Sai de" por item — o mesmo gesto, com a origem, sem mudar o botao principal. */}
                      <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center' }}
                        data-testid="entregar-escolhendo-origem"
                        onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; handleConfirmarEntrega({ direto: false }); }}
                        disabled={saving || conferenciaPendente}
                        title="Abre a entrega item a item para escolher o endereço (e o lote) de onde cada material sai">
                        Entregar escolhendo de onde sai…
                      </button>
                      {/* Etapa 231 (C532, B1520): por que o botão de um clique está apagado. */}
                      {entregaDiretaImpedida.length > 0 && (
                        <div id="entrega-direta-lote-impedido" style={{ fontSize: '0.75rem', color: 'var(--gmp-warning, #b45309)' }}>
                          {entregaDiretaImpedida.map((i) => <div key={i.id}>{fraseEntregaDiretaImpedida(i)}</div>)}
                        </div>
                      )}
                      </>
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', textAlign: 'center', padding: '8px 0' }}>
                        Nenhuma quantidade separada disponível para entrega no momento.
                      </div>
                    )}
                  </div>
                )}
                {warehouseMode && detalhe.status === 'PARCIALMENTE_ATENDIDA' && (() => {
                  // Etapa 299 (Fase 5): arredondado uma vez (6 casas, como o numeroPtBr) — 1,4 − 0,4 dava 0,9999999999999999: o número
                  // saía "1" e o plural, que comparava o cru, "1 unidades pendentes".
                  const pendentes = Math.round(totalPendente(detalhe.itens) * 1e6) / 1e6;
                  const podeEntregar = temPendenteComEstoque(detalhe.itens);
                  return (
                    <div style={{ marginTop: 20 }}>
                      <div className="almox-hint-banner" style={{ marginBottom: 12, fontSize: '0.8rem', borderColor: 'var(--gmp-warning)' }}>
                        {podeEntregar
                          ? `Atendimento parcial — ${numeroPtBr(pendentes)} unidade${pendentes !== 1 ? 's' : ''} pendente${pendentes !== 1 ? 's' : ''} pronta${pendentes !== 1 ? 's' : ''} para entrega.`
                          : 'Atendimento parcial — itens pendentes aguardam reposição de estoque.'}
                      </div>
                      {podeEntregar ? (
                        <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center' }}
                          onClick={handleCompletarEntrega} disabled={saving}>
                          <FiTruck size={14} /> Completar Entrega ({numeroPtBr(pendentes)} pendente{pendentes !== 1 ? 's' : ''})
                        </button>
                      ) : (
                        <div style={{ fontSize: '0.8rem', color: 'var(--gmp-text-light)', textAlign: 'center', padding: '8px 0' }}>
                          Aguardando reposição de estoque para itens pendentes.
                        </div>
                      )}
                      {/* Etapa 98 (Fase 2, B-1): crítico na caixa sem conferência — a entrega cai no C3 e o
                          "Conferir separação" só existe em Em Separação. A separação vazia leva até lá. */}
                      {conferenciaPendente && (
                        <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                          onClick={(e) => { if (!bloquearSeNaoPode('separar_emitir', e)) return; handleSepararDeNovoParaConferir(detalhe.id); }}
                          disabled={saving}
                          title="Há material crítico na caixa sem a segunda conferência: volta a requisição para Em Separação, sem separar nada, para outra pessoa conferir antes de entregar">
                          <FiUserCheck size={14} /> Separar de novo para conferir
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Encerramento — a partir de ENTREGUE/PARCIALMENTE_ATENDIDA (design: "cancela
                    saldos pendentes, nenhuma entrega futura"). */}
                {/* Etapa 101 (C195, RN-07): e a *Em Separação* com a caixa vazia e algo entregue (sem saída antes). */}
                {/* Etapa 102 (C204, RN-07): material na caixa não encerra em status nenhum — na *Parcialmente Atendida*
                    com caixa, no lugar do botão, a tela diz por quê (a literal da recusa do servidor). */}
                {warehouseMode && detalhe.status === 'PARCIALMENTE_ATENDIDA' && temCaixaParaEncerrar(detalhe.itens) && (
                  <div data-testid="encerrar-bloqueado-caixa"
                    style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--gmp-text-light)', textAlign: 'center' }}>
                    <FiArchive size={12} /> {MSG_ENCERRAR_COM_CAIXA}
                  </div>
                )}
                {warehouseMode && podeEncerrar(detalhe.status, detalhe.itens) && (
                  <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
                    onClick={() => { setMotivoEncerramento(''); setShowEncerrar(true); }} disabled={saving}>
                    <FiArchive size={14} /> Encerrar Requisição
                  </button>
                )}

                {/* Assinatura avulsa (Etapa 15) — a entrega pode já ter acontecido sem
                    assinatura (RN-02); só nos status entregues (RN-03) e para quem entrega
                    (separar_emitir, RN-05 — mesmo perfil que colhe no fluxo da entrega). */}
                {warehouseMode
                  && ['ENTREGUE', 'PARCIALMENTE_ATENDIDA', 'ENCERRADA'].includes(detalhe.status)
                  && pode('separar_emitir') && (
                  <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                    onClick={() => abrirColherAssinatura(detalhe)} disabled={saving}>
                    ＋ Assinatura de entrega
                  </button>
                )}

                {/* Confirmação de recebimento — só o solicitante, não é status (design). */}
                {warehouseMode
                  && ['ENTREGUE', 'PARCIALMENTE_ATENDIDA', 'ENCERRADA'].includes(detalhe.status)
                  && detalhe.solicitante_id === user?.id
                  && !detalhe.recebimento_confirmado_em && (
                  <button className="btn-almox-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                    onClick={() => setConfirmDialog({
                      title: 'Confirmar Recebimento',
                      message: `Confirmar que você recebeu os materiais da requisição ${detalhe.numero}?`,
                      confirmLabel: 'Confirmar Recebimento',
                      onConfirm: () => handleConfirmarRecebimento(detalhe.id),
                    })}
                    disabled={saving}>
                    <FiUserCheck size={14} /> Confirmar Recebimento
                  </button>
                )}

                {/* Etapa 92 (B439, C152): fora do modo almoxarifado a rota
                    (`/requisicoes-material/:id/cancelar`) só cancela de quem pediu — o
                    administrador que não pediu via o botão e tomava 400. No modo almoxarifado a
                    rota aceita dono ou administrador DO SISTEMA (`isSystemAdmin`, como o servidor) — o
                    admin do módulo e o perfil ADMINISTRADOR tomavam 403 (Fase 5, B442). As listas são a
                    do servidor (RN-07). */}
                {/* Etapa 101 (C195, RN-07): também a *Em Separação* vazia da qual nada saiu — as duas rotas aceitam;
                    com material na caixa ou algo entregue, não (a rota recusa com M1/M2). */}
                {((warehouseMode ? STATUS_CANCELAVEIS_ALMOXARIFADO : STATUS_CANCELAVEIS_OUTROS_MODULOS)
                  .includes(detalhe.status)
                  || (detalhe.status === 'EM_SEPARACAO' && destinoDaSeparacaoVazia(detalhe.itens) === 'CANCELADO')) && (
                  detalhe.solicitante_id === user?.id || (warehouseMode && isSystemAdmin(user))
                ) && (
                  <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                    onClick={() => handleCancelar(detalhe.id)}>
                    Cancelar Requisição
                  </button>
                )}

                {/* Copiar — qualquer requisição não-rascunho vira um novo rascunho fiel
                    (itens/tipo/vínculos), atalho de preenchimento (design). */}
                {warehouseMode && detalhe.status !== 'RASCUNHO' && (
                  <button className="btn-almox-secondary" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                    onClick={() => setConfirmDialog({
                      title: 'Copiar Requisição',
                      message: `Criar um novo rascunho com os mesmos itens da requisição ${detalhe.numero}?`,
                      confirmLabel: 'Copiar',
                      onConfirm: () => handleCopiar(detalhe.id),
                    })}
                    disabled={saving}>
                    <FiCopy size={14} /> Copiar como Novo Rascunho
                  </button>
                )}

                {isAdmin && (
                  <button className="btn-almox-danger" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                    onClick={() => abrirExcluirModal(detalhe, {
                      temEntregue: detalhe.itens.some((i) => getEntregue(i) > 0),
                    })}>
                    <FiTrash2 size={14} /> Excluir Requisição
                  </button>
                )}
              </div>
            )}

            {/* Etapa 34 — anexos da requisição (desenho, documento). Mesmo molde dos blocos
                aditivos que leem junto da requisição (Separação, Assinaturas de entrega).
                FORA do ternário de `loadingDetalhe`, de propósito (achado F2 da revisão da
                branch), e é a única coisa deste painel que precisa ficar fora: o bloco guarda
                estado LOCAL do usuário — o arquivo escolhido no input, o tipo e a descrição
                (`AnexosDocumento.js:110-112`) —, e o corpo do painel desmonta a cada refetch do
                detalhe (`:270-284` refaz a cada `focus` da janela; trocar filtro também). O
                cenário real: o usuário escolhe `nf.pdf` no diálogo do SO, fechar o diálogo
                devolve o foco à janela, o corpo desmonta e "Anexar" responde
                "Arquivo é obrigatório" — com um segundo GET de anexos de brinde. Aqui fora o
                `id` não muda durante o refetch (`abrirDetalhe` só zera `detalhe` quando o id
                MUDA, `:232-234`), então o bloco nunca remonta.
                Ficar depois do corpo também o põe ABAIXO dos botões de ação, que era um achado
                MENOR separado da mesma revisão (Recebimentos já estava nessa ordem).
                `warehouseMode` (achado F1): esta MESMA tela roda em
                `/comercial/requisicoes-material`, `/frota/…`, `/compras/…`, `/financeiro/…`,
                `/fabrica/…` e `/engenharia/…` (`App.js` → `RequisicoesMaterialPages.js`), onde
                `apiPrefix` é `/requisicoes-material` — servido SEM a permissão do módulo
                almoxarifado, e `GET /almoxarifado/anexos` está atrás de
                `checkModulePermission('almoxarifado')`: daria 403 em vermelho dentro do painel,
                formulário de upload morto (o hook de permissões falha ABERTO de propósito) e uma
                linha de auditoria por abertura de painel.
                `detalhe.id` e NÃO `selectedId`: o bloco lê o registro carregado, não a URL — e
                aqui fora o `{detalhe && …}` é o que garante que `detalhe.id` existe. */}
            {warehouseMode && detalhe && (
              <div style={{ padding: '0 20px 20px' }}>
                <AnexosDocumento entidade="requisicao" entidadeId={detalhe.id} titulo="Anexos" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal rejeitar valor */}
      {showRejeitarValor && (
        <div className="almox-modal-overlay" onClick={() => setShowRejeitarValor(false)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>❌ Reprovar Liberação por Valor</h2>
              <button className="almox-modal-close" onClick={() => setShowRejeitarValor(false)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <div className="almox-field">
                <label className="almox-label">Justificativa da reprovação<span className="required">*</span></label>
                <textarea className="almox-textarea" rows={3} value={motivoRejeicaoValor} required
                  onChange={e => setMotivoRejeicaoValor(e.target.value)}
                  placeholder="Informe o motivo para o solicitante..." />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setShowRejeitarValor(false)}>Cancelar</button>
              <button className="btn-almox-danger" onClick={handleRejeitarValor} disabled={saving || !motivoRejeicaoValor.trim()}>
                {saving ? 'Reprovando...' : 'Confirmar Reprovação'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal rejeitar */}
      {showRejeitar && (
        <div className="almox-modal-overlay" onClick={() => setShowRejeitar(false)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>❌ Rejeitar Requisição</h2>
              <button className="almox-modal-close" onClick={() => setShowRejeitar(false)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <div className="almox-field">
                <label className="almox-label">Motivo da rejeição<span className="required">*</span></label>
                <textarea className="almox-textarea" rows={3} value={motivoRejeicao} required
                  onChange={e => setMotivoRejeicao(e.target.value)}
                  placeholder="Informe o motivo para o solicitante..." />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setShowRejeitar(false)}>Cancelar</button>
              <button className="btn-almox-danger" onClick={handleRejeitar} disabled={saving || !motivoRejeicao.trim()}>
                {saving ? 'Rejeitando...' : 'Confirmar Rejeição'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Etapa 98 (T4): devolver da caixa à prateleira — um item, quantidade (padrão = a caixa) e motivo obrigatório. */}
      {devolverItem && detalhe && (() => {
        const caixa = caixaDoItem(devolverItem);
        const unidade = devolverItem.unidade || devolverItem.material_unidade || '';
        const podeDevolver = !saving && motivoDevolver.trim() !== '' && qtdDevolverValida(devolverItem, qtdDevolver);
        return (
          <div className="almox-modal-overlay" onClick={() => !saving && fecharModalDevolver()}>
            <div className="almox-modal almox-modal-sm" data-testid="modal-devolver-prateleira" onClick={e => e.stopPropagation()}>
              <div className="almox-modal-header">
                <h2>Devolver à prateleira — {devolverItem.material_nome}</h2>
                <button className="almox-modal-close" onClick={fecharModalDevolver} disabled={saving}>✕</button>
              </div>
              <div className="almox-modal-body">
                <p style={{ fontSize: '0.875rem', marginBottom: 12 }}>
                  Na caixa: <strong>{`${numeroPtBr(caixa)} ${unidade}`.trim()}</strong>
                </p>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="devolver-quantidade">Quantidade</label>
                  <input id="devolver-quantidade" data-testid="devolver-quantidade" className="almox-input" type="number"
                    min="0" max={caixa} step="any" value={qtdDevolver}
                    onChange={e => setQtdDevolver(e.target.value)} />
                </div>
                <div className="almox-field">
                  <label className="almox-label" htmlFor="devolver-motivo">Motivo (obrigatório)</label>
                  <textarea id="devolver-motivo" data-testid="devolver-motivo" className="almox-textarea" rows={3}
                    maxLength={MOTIVO_DEVOLUCAO_MAX} value={motivoDevolver}
                    onChange={e => setMotivoDevolver(e.target.value)}
                    placeholder="Ex.: quebrou na caixa, perdeu-se, foi separado o material errado..." />
                </div>
                <div className="almox-hint-banner" style={{ fontSize: '0.8rem' }}>
                  <div>O material volta para a prateleira de onde foi separado — não há movimentação de estoque. Se quebrou ou se perdeu, dê a baixa (Perda) depois.</div>
                  {Number(devolverItem.quantidade_reservada_item) > 0 && (
                    <div style={{ marginTop: 6 }}>Este item continua reservado para a requisição: para dar baixa, libere a reserva antes.</div>
                  )}
                  {detalhe.status === 'PRONTA_PARA_RETIRADA' && (
                    <div style={{ marginTop: 6 }}>A requisição volta para Em Separação.</div>
                  )}
                  {detalhe.conferencia && (
                    <div style={{ marginTop: 6 }}>A segunda conferência será refeita.</div>
                  )}
                </div>
              </div>
              <div className="almox-modal-footer">
                <button className="btn-almox-secondary" onClick={fecharModalDevolver} disabled={saving}>Cancelar</button>
                <button className="btn-almox-primary" data-testid="devolver-confirmar" onClick={handleDevolverPrateleira} disabled={!podeDevolver}>
                  {saving ? 'Devolvendo...' : 'Devolver'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal encerrar (motivo opcional, design: "body {motivo} opcional") */}
      {showEncerrar && detalhe && (
        <div className="almox-modal-overlay" onClick={() => !saving && setShowEncerrar(false)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>🔒 Encerrar Requisição</h2>
              <button className="almox-modal-close" onClick={() => setShowEncerrar(false)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', marginBottom: 12, fontSize: '0.875rem' }}>
                Encerrar a requisição <strong>{detalhe.numero}</strong> cancela qualquer saldo pendente — não será mais possível
                entregar itens desta requisição depois disso.
              </p>
              <div className="almox-field">
                <label className="almox-label">Motivo (opcional)</label>
                <textarea className="almox-textarea" rows={3} value={motivoEncerramento}
                  onChange={e => setMotivoEncerramento(e.target.value)}
                  placeholder="Observação sobre o encerramento (opcional)..." />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setShowEncerrar(false)} disabled={saving}>Cancelar</button>
              <button className="btn-almox-primary" onClick={handleEncerrar} disabled={saving}>
                {saving ? 'Encerrando...' : 'Confirmar Encerramento'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação simples — Enviar, Liberar Retirada, Confirmar Recebimento, Copiar */}
      {confirmDialog && (
        <div className="almox-modal-overlay" onClick={() => !saving && setConfirmDialog(null)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>{confirmDialog.title}</h2>
              <button className="almox-modal-close" onClick={() => setConfirmDialog(null)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', fontSize: '0.875rem' }}>{confirmDialog.message}</p>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setConfirmDialog(null)} disabled={saving}>Cancelar</button>
              <button className="btn-almox-primary" onClick={confirmDialog.onConfirm} disabled={saving}>
                {saving ? 'Processando...' : (confirmDialog.confirmLabel || 'Confirmar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal separação */}
      {showSeparar && detalhe && (
        <div className="almox-modal-overlay" onClick={() => setShowSeparar(false)}>
          <div className="almox-modal" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>📦 Separar Materiais — {detalhe.numero}</h2>
              <button className="almox-modal-close" onClick={() => setShowSeparar(false)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', marginBottom: 16, fontSize: '0.875rem' }}>
                Informe a quantidade a separar. Não é possível separar mais que o estoque disponível.
              </p>
              {detalhe.itens.filter(i => maxQtdSeparacao(i) > 0).map(item => (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid var(--gmp-border)' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.material_nome}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                      Solicitado: {numeroPtBr(item.quantidade_solicitada)} · Já separado: {numeroPtBr(getSeparado(item))} · Saldo: {numeroPtBr(item.saldo_atual)}
                      {/* Etapa 205 (Fase 2 I4): o saldo que a separação não conta (lote bloqueado, reprovado ou vencido) */}
                      {/* Etapa 205 (Fase 5 P4): com a unidade, e — quando o campo passa de saldo − impedido (RN-205.07: a reserva
                          feita antes do bloqueio) — dizendo por quê; sem isso "Saldo: 10 · …: 10" e o campo com 6 induzia 10 − 10 = 0. */}
                      {Number(item.lote_impedido) > 0 && ` · Em lote bloqueado/reprovado/vencido: ${numeroPtBr(item.lote_impedido)}${(item.unidade || item.material_unidade) ? ` ${item.unidade || item.material_unidade}` : ''}${saldoSeparavel(item) > Number(item.saldo_atual) - Number(item.lote_impedido) + 1e-9 ? '; a reserva desta requisição continua valendo' : ''}`}
                    </div>
                    {/* Etapa 59 (RN-05): de onde o separador tirou — opcional. Com origem escolhida, a
                        entrega sem escolha sai dela (a origem planejada). */}
                    <div style={{ marginTop: 8 }}>
                      <label className="almox-label" htmlFor={`separacao-origem-${item.id}`} style={{ fontSize: '0.8rem' }}>Sai de</label>
                      <select id={`separacao-origem-${item.id}`} className="almox-form-select"
                        value={origensSeparacao[item.id] || ''}
                        onChange={e => {
                          const valor = e.target.value;
                          setOrigensSeparacao(o => ({ ...o, [item.id]: valor }));
                        }}>
                        <option value="">Qualquer endereço (automático)</option>
                        {(saldosEntrega[item.material_id] || []).map(s => (
                          <option key={valorOrigem(s)} value={valorOrigem(s)} disabled={opcaoDesabilitada(s)}>
                            {rotuloOrigem(s, propriaNoPar(detalhe.itens, item.material_id, valorOrigem(s)))}
                          </option>
                        ))}
                      </select>
                      {/* Etapa 226 (B1495/B1497): a escolhida num lote impedido; senão, a planejada num lote impedido. */}
                      {(() => {
                        const rows = saldosEntrega[item.material_id];
                        const frase = fraseOpcaoImpedida(rows, origensSeparacao[item.id]) || frasePlanejadaImpedida(item, rows);
                        return frase && (
                          <div id={`separacao-dica-lote-impedido-${item.id}`} style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--gmp-warning, #b45309)' }}>
                            {frase}
                          </div>
                        );
                      })()}
                    </div>
                    {/* Etapa 189 (RN-189.09 com I1, M3 e I3): o que a pré-seleção fez com a sugestão da fila. */}
                    {(() => {
                      const ps = preSelecao[item.id];
                      // Etapa 266 (RN-266.16, B1629): sem prateleira porque as requisicoes da frente na Fila levaram o saldo — a janela diz isso.
                      if (ps && !ps.pegar_em && ps.aviso === 'SALDO_INDICADO_A_OUTRAS' && !temPlanejada(item)) {
                        return (
                          <div id={`separacao-sugestao-${item.id}`} style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--gmp-warning, #b45309)' }}>
                            {FRASE_SALDO_INDICADO_A_OUTRAS}
                          </div>
                        );
                      }
                      if (!ps || !ps.pegar_em || temPlanejada(item)) return null;
                      let frase;
                      if (ps.valor) {
                        if (origensSeparacao[item.id] !== ps.valor) return null;
                        // Etapa 226 (Fase 2 M2): a sugerida que voltou impedida (detalhe relido) não é mais "sugerida" — a frase do lote fala.
                        if (fraseOpcaoImpedida(saldosEntrega[item.material_id], ps.valor)) return null;
                        const pendente = Math.max(0, Number(item.quantidade_solicitada) - getSeparado(item));
                        frase = FRASE_SUGERIDO
                          + ((parseFloat(quantidadesSeparacao[item.id]) || 0) + 1e-9 < pendente ? FRASE_PARCIAL : '');
                      } else {
                        const p = ps.pegar_em;
                        // Etapa 226 (Fase 5 R3): a sugestão num lote impedido não convida a escolher a opção desabilitada.
                        if (fraseOpcaoImpedida(saldosEntrega[item.material_id], `${p.localizacao_id}:${p.lote_id ?? ''}`)) return null;
                        const un = item.unidade || item.material_unidade;
                        frase = `Sugestão da fila: ${p.localizacao_codigo}${p.lote_codigo ? ` — lote ${p.lote_codigo}` : ''}`
                          + ` · ${fmtQtdSugestao(p.quantidade_sugerida)}${un ? ` ${un}` : ''}`
                          + " — não veio escolhida; confira o saldo no 'Sai de' antes de escolher.";
                      }
                      const alerta = textoAlertaPegarEm({ pegar_em: ps.pegar_em, pegar_em_alerta: ps.alerta });
                      return (
                        <div id={`separacao-sugestao-${item.id}`} style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--gmp-text-light)' }}>
                          {frase}
                          {alerta && <span style={{ color: 'var(--gmp-warning, #b45309)' }}>{` ${alerta}`}</span>}
                        </div>
                      );
                    })()}
                    {/* Etapa 196 (RN-196.12): outro par (ou automático) sobre item com origem não é mais troca — a parte já
                        separada continua saindo da origem; só avisa que esta parte sai no automático. Sem motivo. */}
                    {/* Etapa 226 (Fase 5 R1): com a origem num lote impedido, a frase da B1497 fala — esta prometeria "continuam saindo de lá". */}
                    {(parseFloat(quantidadesSeparacao[item.id]) || 0) > 0 && trocaNaSeparacao(item, origensSeparacao[item.id])
                      && !frasePlanejadaImpedida(item, saldosEntrega[item.material_id]) && (() => {
                      const un = item.unidade || item.material_unidade;
                      return (
                        <div style={{ marginTop: 8 }}>
                          <div id={`separacao-aviso-origem-${item.id}`} className="almox-hint-banner" style={{ fontSize: '0.75rem' }}>
                            {`Já separado de ${item.origem_separacao_codigo}${item.lote_separacao_codigo ? ` — lote ${item.lote_separacao_codigo}` : ''}: ${fmtQtd(pendentePlanejado(item))}${un ? ` ${un}` : ''}, que continuam saindo de lá. `
                              + (() => {
                                // Etapa 270 (RN-270.17): escolhido um endereço, a parte fica anotada e sai de lá na entrega (B1645)
                                const v = origensSeparacao[item.id];
                                const s = lerValorOrigem(v) ? (saldosEntrega[item.material_id] || []).find((x) => valorOrigem(x) === v) : null;
                                return s
                                  ? `Esta parte fica anotada como separada de ${rotuloDoPar(s.localizacao_codigo, s.lote)} e sai de lá na entrega, se ainda estiver lá (senão, no automático).`
                                  : 'Esta parte sai no automático na entrega.';
                              })()}
                          </div>
                        </div>
                      );
                    })()}
                    {/* Etapa 60 (RN-04): abaixo do máximo separável, pede o porquê — sem obrigar. */}
                    {separacaoDivergente(
                      quantidadesSeparacao[item.id],
                      maxSeparavelNaTela(item, origensSeparacao[item.id], saldosEntrega[item.material_id],
                        separandoOutrosDoMaterial(detalhe.itens, item, quantidadesSeparacao), detalhe.itens)
                    ) && (
                      <div style={{ marginTop: 8 }}>
                        <label className="almox-label" htmlFor={`separacao-motivo-${item.id}`} style={{ fontSize: '0.8rem' }}>
                          Motivo da divergência (opcional)
                        </label>
                        <textarea id={`separacao-motivo-${item.id}`} className="almox-textarea" rows={2}
                          maxLength={MOTIVO_DIVERGENCIA_MAX}
                          value={motivosSeparacao[item.id] || ''}
                          onChange={e => {
                            const valor = e.target.value;
                            setMotivosSeparacao(m => ({ ...m, [item.id]: valor }));
                          }} />
                        <div style={{ fontSize: '0.72rem', color: 'var(--gmp-text-light)', marginTop: 2 }}>
                          Separando menos que o possível — conte o porquê para quem confere.
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <input className="almox-count-input" type="number" min="0" step="1"
                      max={maxQtdSeparacao(item)}
                      value={quantidadesSeparacao[item.id] ?? ''}
                      onChange={e => setQuantidadesSeparacao(q => ({ ...q, [item.id]: e.target.value }))} />
                    <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', textAlign: 'right', marginTop: 2 }}>{item.unidade}</div>
                  </div>
                </div>
              ))}
              {detalhe.itens.every(i => maxQtdSeparacao(i) <= 0) && (
                <p style={{ color: 'var(--gmp-text-light)', fontSize: '0.85rem' }}>
                  {reabrirSeparacao
                    ? 'Todo o material desta requisição já está separado. Confirme para reabrir a separação e seguir para a entrega.'
                    : 'Nenhum item com estoque disponível para separação.'}
                </p>
              )}
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setShowSeparar(false)}>Cancelar</button>
              <button className="btn-almox-primary" onClick={handleSeparacao}
                disabled={saving || (!reabrirSeparacao && detalhe.itens.every(i => maxQtdSeparacao(i) <= 0))}>
                {saving ? 'Separando...' : (reabrirSeparacao ? '📦 Reabrir separação' : '📦 Confirmar Separação')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal entrega */}
      {showEntregar && detalhe && (
        <div className="almox-modal-overlay" onClick={() => setShowEntregar(false)}>
          <div className="almox-modal" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>🚚 Confirmar Entrega — {detalhe.numero}</h2>
              <button className="almox-modal-close" onClick={() => setShowEntregar(false)}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', marginBottom: 16, fontSize: '0.875rem' }}>
                Informe a quantidade a entregar nesta rodada. O estoque será baixado apenas do que for confirmado.
              </p>
              {detalhe.itens.filter(i => maxQtdEntrega(i) > 0).map(item => {
                const qtdEntregar = parseFloat(quantidadesEntrega[item.id] || 0) || 0;
                const permanecePendente = Math.max(0, getPendente(item) - qtdEntregar);
                const saldoInsuficienteTotal = getPendente(item) > Number(item.saldo_atual);
                return (
                <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid var(--gmp-border)' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.material_nome}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>
                      Solicitado: {numeroPtBr(item.quantidade_solicitada)} · Separado: {numeroPtBr(getSeparado(item))} · Entregue: {numeroPtBr(getEntregue(item))} · Pendente: {numeroPtBr(getPendente(item))} · Saldo: {numeroPtBr(item.saldo_atual)}
                    </div>
                    {saldoInsuficienteTotal && (
                      <div style={{ fontSize: '0.7rem', color: 'var(--gmp-warning)', marginTop: 4 }}>
                        Saldo insuficiente para quantidade total — será entregue o máximo disponível
                      </div>
                    )}
                    {qtdEntregar > 0 && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--gmp-success)', marginTop: 4, fontWeight: 600 }}>
                        Será entregue: {numeroPtBr(qtdEntregar)} {item.unidade} | Permanecerá pendente: {numeroPtBr(permanecePendente)} {item.unidade}
                      </div>
                    )}
                    {/* Etapa 58 (RN-05): de onde o item sai — opcional. Com origem escolhida a saída é
                        estrita no servidor (não completa com outros endereços). */}
                    <div style={{ marginTop: 8 }}>
                      <label className="almox-label" htmlFor={`entrega-origem-${item.id}`} style={{ fontSize: '0.8rem' }}>Sai de</label>
                      <select id={`entrega-origem-${item.id}`} className="almox-form-select"
                        value={origensEntrega[item.id]?.valor || ''}
                        onChange={e => {
                          const valor = e.target.value;
                          const novas = {
                            ...origensEntrega,
                            [item.id]: { valor, codigo: valor ? (origensEntrega[item.id]?.codigo || '') : '', automatico: !valor },
                          };
                          setOrigensEntrega(o => ({
                            ...o,
                            [item.id]: { valor, codigo: valor ? (o[item.id]?.codigo || '') : '', automatico: !valor },
                          }));
                          // Etapa 268 (RN-268.11, B1637): escolhida uma prateleira que não tem tudo, a quantidade desce para o que sai
                          // dali (o almoxarife vê o número mudar). Teto 0: fica — zerar tiraria o item da entrega sem ele ver.
                          const lim = limiteNaJanela(item, quantidadesEntrega, novas);
                          if (lim !== null && lim > 1e-9 && qtdEntregar > lim + 1e-9) {
                            setQuantidadesEntrega(q => ({ ...q, [item.id]: lim }));
                          }
                        }}>
                        {/* Etapa 231 (B1518): só enquanto está escolhida — escolhido outro endereço, ela sai. */}
                        {origensEntrega[item.id]?.valor === VALOR_ESCOLHER_ORIGEM && (
                          <option value={VALOR_ESCOLHER_ORIGEM}>{item.origem_separacao_bloqueada === true && item.lote_separacao_esta_impedido !== true
                            ? 'Escolha de onde sai (a prateleira da separação está bloqueada)' : 'Escolha de onde sai (o lote da separação não sai)'}</option>
                        )}
                        {saldosEntregaFalhos[item.material_id] && temPlanejada(item)
                          && !planejadaPendenteImpedida(item, null, true) && (
                          <option value={VALOR_PLANEJADA_SEM_SALDOS}>Planejada da separação ({item.origem_separacao_codigo})</option>
                        )}
                        <option value="">Qualquer endereço (automático)</option>
                        {(saldosEntrega[item.material_id] || []).map(s => (
                          // Etapa 287 (C570, B1682): a prateleira bloqueada não sai (a entrega recusa "Localização X está bloqueada")
                          <option key={valorOrigem(s)} value={valorOrigem(s)} disabled={opcaoDesabilitada(s) || s.localizacao_bloqueada === true}>
                            {rotuloOrigem(s, irmaosNoPar(detalhe.itens, item, valorOrigem(s)))}{s.localizacao_bloqueada === true ? ' — prateleira bloqueada' : ''}
                          </option>
                        ))}
                      </select>
                      {/* Etapa 226 (B1495/B1497): a escolhida num lote impedido; ou, sem escolha nem automático (o servidor aplica a
                          planejada), a planejada num lote impedido. */}
                      {(() => {
                        const rows = saldosEntrega[item.material_id];
                        const esc = origensEntrega[item.id];
                        // Etapa 231 (B1518): com "Escolha de onde sai", a frase da planejada (pelo detalhe se a busca falhou).
                        const frase = fraseOpcaoImpedida(rows, esc?.valor)
                          || ((!esc?.valor && !esc?.automatico) || esc?.valor === VALOR_ESCOLHER_ORIGEM || esc?.valor === valorPlanejada(item)
                            || esc?.valor === VALOR_PLANEJADA_SEM_SALDOS
                            ? frasePlanejadaImpedida(item, rows, !!saldosEntregaFalhos[item.material_id]) : null);
                        return frase && (
                          <div id={`entrega-dica-lote-impedido-${item.id}`} style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--gmp-warning, #b45309)' }}>
                            {frase}
                          </div>
                        );
                      })()}
                      {/* Etapa 268 (RN-268.12, B1637): o que pode sair da prateleira escolhida, quando é menos que o máximo do item; acima
                          disso, o aviso (e o Confirmar Entrega apagado). */}
                      {(() => {
                        const lim = limiteNaJanela(item);
                        const maxHoje = maxEntregaNaTela(item, entregandoOutrosDoMaterial(detalhe.itens, item, quantidadesEntrega),
                          entregandoOutrosDoLote(detalhe.itens, item, quantidadesEntrega));
                        const acima = lim !== null && qtdEntregar > lim + 1e-9;
                        if (lim === null || (!acima && lim + 1e-9 >= maxHoje)) return null;
                        const un = item.unidade || item.material_unidade;
                        const n = `${fmtQtd(lim)}${un ? ` ${un}` : ''}`;
                        return (
                          <div id={`entrega-limite-origem-${item.id}`} role={acima ? 'alert' : undefined}
                            style={{ fontSize: '0.75rem', marginTop: 4, color: acima ? 'var(--gmp-warning, #b45309)' : 'var(--gmp-text-light)' }}>
                            {acima
                              ? `Daqui só podem sair ${n} nesta entrega. Diminua a quantidade ou escolha outro endereço.`
                              : `Daqui podem sair até ${n}.`}
                          </div>
                        );
                      })()}
                      {/* Etapa 250 (C514; RN-250.01/02): no automático, as peças presas de cada lote (a entrega não as leva). Fase 5
                          (RN-250.05): sem escolha e com a planejada pendente, o servidor tira da origem da separação — só fala quando
                          algo sai mesmo no automático (escolhido de fato, item sem planejada, ou acima da parte de lá). */}
                      {(() => {
                        const esc = origensEntrega[item.id];
                        if (esc?.valor) return null;
                        if (!esc?.automatico && temPlanejada(item) && !(qtdEntregar > pendentePlanejado(item) + 1e-9)) return null;
                        const frase = fraseLotePresoNoAutomatico(saldosEntrega[item.material_id]);
                        return frase && (
                          <div id={`entrega-dica-lote-preso-${item.id}`} style={{ fontSize: '0.75rem', marginTop: 4, color: 'var(--gmp-text-light)' }}>
                            {frase}
                          </div>
                        );
                      })()}
                      <CampoCodigoLido
                        id={`entrega-codigo-lido-${item.id}`}
                        value={origensEntrega[item.id]?.codigo || ''}
                        disabled={!lerValorOrigem(origensEntrega[item.id]?.valor)}
                        onChange={v => setOrigensEntrega(o => ({ ...o, [item.id]: { ...o[item.id], codigo: v } }))}
                        dica={lerValorOrigem(origensEntrega[item.id]?.valor) ? null :'Para confirmar a leitura, escolha antes de onde o item sai.'}
                      />
                      {/* Etapa 63: acima do separado pendente, sem escolha, o servidor divide a baixa. */}
                      {/* Etapa 226 (Fase 5 R2): com a origem num lote impedido, a frase da B1497 fala — esta prometeria "sai de …". */}
                      {temPlanejada(item) && qtdEntregar > pendentePlanejado(item) + 1e-9
                        && !origensEntrega[item.id]?.valor && !origensEntrega[item.id]?.automatico
                        && !frasePlanejadaImpedida(item, saldosEntrega[item.material_id]) && (
                        <div id={`entrega-dica-pendente-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                          {/* Etapa 196 (Fase 5, K4): só a PARTE sai de lá, não o separado pendente inteiro. */}
                          {/* Etapa 270 (RN-270.16): com outras prateleiras (e sem série — as séries dizem de onde sai), quanto sai de cada uma. */}
                          {(!seriesEntrega[item.material_id]?.serializado && textoDicaEntregaComPartes(item, qtdEntregar)) || `${fmtQtd(pendentePlanejado(item))}${(item.unidade || item.material_unidade) ? ` ${item.unidade || item.material_unidade}` : ''} sai de ${item.origem_separacao_codigo}${item.lote_separacao_codigo ? ` — lote ${item.lote_separacao_codigo}` : ''} (o que foi separado de lá); o restante, automático. Se lá não houver mais essa quantidade, a entrega é recusada — escolha de onde sai.`}
                        </div>
                      )}
                      {/* Etapa 270 (RN-270.16): item sem origem (já entregue) e só com outras prateleiras na caixa — de onde elas saem. */}
                      {!temPlanejada(item) && !origensEntrega[item.id]?.valor && !origensEntrega[item.id]?.automatico
                        && !seriesEntrega[item.material_id]?.serializado && textoDicaEntregaComPartes(item, qtdEntregar) && (
                        <div id={`entrega-dica-pendente-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                          {textoDicaEntregaComPartes(item, qtdEntregar)}
                        </div>
                      )}
                      {/* Etapa 63 (RN-03): saindo de onde não foi separado, o motivo da troca (opcional). */}
                      {trocaDaPlanejada(item, origensEntrega[item.id], qtdEntregar) && (
                        <div style={{ marginTop: 8 }}>
                          <label className="almox-label" htmlFor={`entrega-motivo-troca-${item.id}`} style={{ fontSize: '0.8rem' }}>Motivo da troca (opcional)</label>
                          <input id={`entrega-motivo-troca-${item.id}`} className="almox-input" type="text"
                            maxLength={MOTIVO_SUBSTITUICAO_MAX}
                            value={motivosSubstituicao[item.id] || ''}
                            onChange={e => setMotivosSubstituicao(m => ({ ...m, [item.id]: e.target.value }))} />
                          <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 2 }}>
                            Saindo de onde não foi separado — conte o porquê.
                          </div>
                        </div>
                      )}
                    </div>
                    {/* Etapa 61 (RN-04): material com controle de série — quais séries saem. */}
                    {(() => {
                      const s = seriesDoItem(item);
                      if (!s) return null;
                      if (s.carregando) {
                        return <div style={{ marginTop: 8, fontSize: '0.75rem', color: 'var(--gmp-text-light)' }}>Verificando séries do material...</div>;
                      }
                      const escolhidasOutros = new Set(detalhe.itens
                        .filter((o) => o.id !== item.id && Number(o.material_id) === Number(item.material_id))
                        .flatMap((o) => seriesDoItem(o)?.escolhidas || []));
                      const bate = s.escolhidas.length === qtdEntregar;
                      return (
                        <div id={`entrega-series-${item.id}`} style={{ marginTop: 8 }}>
                          <div className="almox-label" style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                            <span>Séries que saem</span>
                            <span id={`entrega-series-contador-${item.id}`}
                              style={{ color: bate ? 'var(--gmp-success)' : 'var(--gmp-warning)', fontWeight: 600 }}>
                              {s.escolhidas.length} de {qtdEntregar}
                            </span>
                          </div>
                          {s.falhou ? (
                            <div style={{ fontSize: '0.75rem', color: 'var(--gmp-error)' }}>
                              Não foi possível carregar as séries deste material. Feche e abra a entrega de novo.
                            </div>
                          ) : s.visiveis.length === 0 ? (
                            <div style={{ fontSize: '0.75rem', color: 'var(--gmp-warning)' }}>
                              Nenhuma série em estoque{lerValorOrigem(origensEntrega[item.id]?.valor)?.lote_id ? ' neste lote' : ''}. Regularize as séries do material em Lotes e Séries.
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                              {s.visiveis.map((serie) => {
                                const id = Number(serie.id);
                                const marcada = s.escolhidas.includes(id);
                                const impedida = serieNaoSai(serie); // Etapa 232 (B1524); Etapa 289 (B1687): ou o lote só em prateleira bloqueada
                                // Etapa 326 (RN-326.04/06): o lote esvaziado pelo item acima — apagada; a marcada fica desmarcável.
                                const esvaziada = !impedida && !escolhidasOutros.has(id) && serieDeLoteEsvaziado(item, serie);
                                const bloqueada = impedida || (!marcada && (esvaziada || escolhidasOutros.has(id) || s.escolhidas.length >= qtdEntregar));
                                return (
                                  <label key={serie.id} style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 4,
                                    ...(impedida || esvaziada ? { opacity: 0.6 } : {}) }}
                                    title={escolhidasOutros.has(id) ? 'Já escolhida em outro item' : undefined}>
                                    <input type="checkbox" data-serie-id={id} checked={marcada} disabled={bloqueada}
                                      onChange={() => alternarSerie(item.id, id)} />
                                    <span>{serie.numero}</span>
                                    {serie.localizacao_descricao && (
                                      <span style={{ color: 'var(--gmp-text-light)', fontSize: '0.7rem' }}> · {serie.localizacao_descricao}</span>
                                    )}
                                    {impedida && (
                                      <span data-serie-situacao={id} style={{ color: 'var(--gmp-error)', fontSize: '0.7rem' }}>
                                        {serieImpedida(serie) ? rotuloSerieImpedida(serie) : rotuloSerieSoNaBloqueada(serie)}
                                      </span>
                                    )}
                                    {esvaziada && (
                                      <span data-serie-situacao={id} style={{ color: 'var(--gmp-error)', fontSize: '0.7rem' }}>
                                        {motivoSerieEsvaziada(item, serie) === 'item' ? rotuloSerieLoteEsvaziadoNoItem(serie) : rotuloSerieLoteEsvaziado(serie)}
                                      </span>
                                    )}
                                  </label>
                                );
                              })}
                            </div>
                          )}
                          {s.visiveis.some(serieImpedida) && (
                            <div id={`entrega-series-impedidas-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              {FRASE_SERIES_IMPEDIDAS}
                            </div>
                          )}
                          {s.visiveis.some(serieSoNaBloqueada) && (
                            <div id={`entrega-series-prateleira-bloqueada-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              {FRASE_SERIES_SO_NA_BLOQUEADA}
                            </div>
                          )}
                          {s.visiveis.some((x) => !serieNaoSai(x) && motivoSerieEsvaziada(item, x) === 'acima') && (
                            <div id={`entrega-series-lote-esvaziado-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              {FRASE_SERIES_LOTE_ESVAZIADO}
                            </div>
                          )}
                          {s.visiveis.some((x) => !serieNaoSai(x) && motivoSerieEsvaziada(item, x) === 'item') && (
                            <div id={`entrega-series-lote-esvaziado-no-item-${item.id}`} style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>
                              {FRASE_SERIES_LOTE_ESVAZIADO_NO_ITEM}
                            </div>
                          )}
                          {s.lotesMisturados && (
                            <div id={`entrega-series-lotes-${item.id}`} role="alert" style={{ fontSize: '0.7rem', color: 'var(--gmp-error)', marginTop: 4 }}>
                              Escolha séries de um lote só.
                            </div>
                          )}
                          {!bate && qtdEntregar > 0 && (
                            <div style={{ fontSize: '0.7rem', color: 'var(--gmp-warning)', marginTop: 4 }}>
                              Escolha exatamente {qtdEntregar} série(s) para entregar {qtdEntregar} {item.unidade}.
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  <div>
                    <input className="almox-count-input" type="number" min="0" step="1"
                      max={(() => {
                        const maxHoje = maxEntregaNaTela(item, entregandoOutrosDoMaterial(detalhe.itens, item, quantidadesEntrega), entregandoOutrosDoLote(detalhe.itens, item, quantidadesEntrega));
                        const lim = limiteNaJanela(item); // Etapa 268 (RN-268.10)
                        return lim === null ? maxHoje : Math.min(maxHoje, lim);
                      })()}
                      value={quantidadesEntrega[item.id] ?? ''}
                      onChange={e => setQuantidadesEntrega(q => ({ ...q, [item.id]: e.target.value }))} />
                    <div style={{ fontSize: '0.7rem', color: 'var(--gmp-text-light)', textAlign: 'right', marginTop: 2 }}>{item.unidade}</div>
                  </div>
                </div>
              );})}
              {detalhe.itens.every(i => maxQtdEntrega(i) <= 0) && (
                <p style={{ color: 'var(--gmp-text-light)', fontSize: '0.85rem' }}>Nenhum item disponível para entrega no momento.</p>
              )}
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setShowEntregar(false)}>Cancelar</button>
              <button className="btn-almox-primary" onClick={handleEntregar}
                disabled={saving || detalhe.itens.every(i => maxQtdEntrega(i) <= 0) || entregaSeriesPendente() || entregaEsperaEscolha()
                  || entregaAcimaDaOrigem()}
                title={entregaEsperaEscolha() ? 'Escolha de onde sai cada item com o lote da separação impedido'
                  : (entregaAcimaDaOrigem() ? 'Diminua a quantidade: o endereço escolhido não tem tudo isso' : undefined)}>
                {saving ? 'Confirmando...' : '✅ Confirmar Entrega'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal assinatura do recebedor (Etapa 15) — etapa opcional depois da entrega e
          também pelo botão avulso do detalhe. "Pular" fecha SEM POST (RN-02). */}
      {assinaturaPos && (
        <div className="almox-modal-overlay" onClick={() => !enviandoAssinatura && setAssinaturaPos(null)}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>✍ Colher assinatura do recebedor{assinaturaPos.numero ? ` — ${assinaturaPos.numero}` : ''}</h2>
              <button className="almox-modal-close" onClick={() => !enviandoAssinatura && setAssinaturaPos(null)} disabled={enviandoAssinatura}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', marginBottom: 12, fontSize: '0.85rem' }}>
                Etapa opcional — a entrega já está registrada. Se o recebedor não puder assinar
                agora, use <strong>Pular</strong>; dá para colher a assinatura depois pelo
                detalhe da requisição.
              </p>
              <div className="almox-field">
                <label className="almox-label">Nome do recebedor<span className="required">*</span></label>
                <input className="almox-input" type="text" maxLength={120} value={assinaturaNome}
                  onChange={e => setAssinaturaNome(e.target.value)}
                  placeholder="Nome de quem recebeu o material..." />
              </div>
              <div className="almox-field">
                <label className="almox-label">Assinatura</label>
                <AssinaturaCanvas onConfirm={enviarAssinatura} height={180} />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => setAssinaturaPos(null)} disabled={enviandoAssinatura}>
                Pular
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal excluir (admin) */}
      {showExcluir && excluirTarget && (
        <div className="almox-modal-overlay" onClick={() => { setShowExcluir(false); setExcluirTarget(null); }}>
          <div className="almox-modal almox-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="almox-modal-header">
              <h2>🗑 Excluir Requisição</h2>
              <button className="almox-modal-close" onClick={() => { setShowExcluir(false); setExcluirTarget(null); }}>✕</button>
            </div>
            <div className="almox-modal-body">
              <p style={{ color: 'var(--gmp-text-light)', marginBottom: 12, fontSize: '0.875rem' }}>
                Esta ação remove a requisição <strong>{excluirTarget.numero}</strong> do sistema.
                {excluirTarget.temEntregue && (
                  <span style={{ display: 'block', marginTop: 8, color: 'var(--gmp-warning)' }}>
                    Itens já entregues terão o estoque estornado automaticamente.
                  </span>
                )}
              </p>
              <div className="almox-field">
                <label className="almox-label">Justificativa da exclusão *</label>
                <textarea className="almox-textarea" rows={3} value={justificativaExclusao}
                  onChange={e => setJustificativaExclusao(e.target.value)}
                  placeholder="Informe o motivo da exclusão..." />
              </div>
            </div>
            <div className="almox-modal-footer">
              <button className="btn-almox-secondary" onClick={() => { setShowExcluir(false); setExcluirTarget(null); }}>Cancelar</button>
              <button className="btn-almox-danger" onClick={handleExcluir}
                disabled={saving || !justificativaExclusao.trim()}>
                {saving ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RequisicoesList;
