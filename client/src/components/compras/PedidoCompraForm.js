/**
 * Etapa 38, Task 5 (RN-C12) — o formulário de PEDIDO DE COMPRA: criação, edição e importação.
 *
 * POR QUE ESTA TELA EXISTE: até a Etapa 38 o módulo Compras **não tinha como criar um pedido**.
 * `Compras.js` já escrevia os dois `<Link>` da aba "Pedidos de Compra" — o botão "Novo Pedido"
 * (`getNewItemPath`) e o lápis de cada linha (`/compras/pedidos/editar/:id`) — e `App.js` não
 * declarava rota nenhuma que os casasse: clicar voltava para a própria lista. Com isso, a Etapa 37
 * inteira (recebimento contra pedido) era inalcançável por clique, em qualquer ambiente, incluindo
 * produção, onde `COUNT(pedidos_compra)` era 0.
 *
 * ⚠️ OS TIPOS SÃO CONTRATO, E É POR ISSO QUE TUDO PASSA POR `Number()`:
 * os schemas Zod do servidor (`services/compras/schemas.js`) são `z.number()` **sem coerção** —
 * medido na Task 2: `'5'` responde 400. E `<input type="number">` e `<select>` devolvem **string**.
 * Sem a coação daqui, a suíte de API ficaria verde e **todo submit real** tomaria 400. As chaves
 * coagidas: `fornecedor_id`, `material_id`, `quantidade`, `valor_unitario`, `ipi_percentual`,
 * `peso_unitario` (quando preenchido), os três encargos (e `solicitacao_id`, quando vem por query).
 * E `os_id` (Etapa 171): número, ou `null` para "Estoque (sem OS)" — sempre presente, porque no `PUT`
 * `null` TIRA a OS e a chave ausente não mexe (I6 da revisão da Fase 2). E `os_texto` (Etapa 192): a OS DIGITADA —
 * também sempre presente, e exclusiva com `os_id` (um dos dois vai `null`). Desde a Etapa 311 (RN-311.03) ela não se
 * digita mais: só o pedido ANTIGO que já tem texto o devolve, igual ao gravado, enquanto a opção antiga ficar escolhida.
 *
 * ⚠️ O QUE O PAYLOAD **NÃO** LEVA, e é decisão, não esquecimento:
 * - `numero`: é gerado pelo servidor (`inserirComNumeroUnico(db, 'PC', …)`). A tela não tem campo
 *   de número; ela **diz** que o número é gerado.
 * - `valor_total`: é derivado pelo próprio serviço (RN-C04; na Etapa 39, `= total_geral`, RN-39.02).
 *   O total mostrado aqui é informação para quem preenche, não dado de entrada.
 * - `item_numero`: é a posição da linha, atribuída pelo servidor (RN-39.01).
 *
 * ⚠️ AS LINHAS REPETIDAS DO MESMO MATERIAL SÃO LEGÍTIMAS (a importação da Task 4 as cria), então a
 * chave de React de cada linha é um id LOCAL crescente, nunca o `material_id`. Os `data-testid`
 * usam o `material_id` por legibilidade da régua — com duas linhas do mesmo material, o seletor
 * pega a primeira, e isso está dito aqui para ninguém confundir as duas coisas.
 *
 * ⚠️ QUEM DECIDE É O BACKEND. A única recusa local é "sem item" (e a literal é **cópia** da do
 * servidor, para a tela não inventar uma segunda frase para o mesmo fato). Quantidade, preço,
 * fornecedor inexistente, pedido já recebido e permissão são recusas do servidor, e chegam ao DOM
 * em `role="alert"` com a literal **dele**.
 *
 * ── Etapa 39 (RN-39.07) — O DOCUMENTO DA ETAPA 32, PORTADO SOBRE ESTE FORMULÁRIO ─────────────────
 *
 * No merge de 2026-10-07 o pedido desta branch venceu o da Etapa 32 — e a 32 nasceu de requisito
 * real: o PDF do ERP atual (`TF_PEDCOMPRA`), o documento que a GMP emite e o fornecedor recebe. O
 * que ela tinha e sumiu: condições comerciais (pagamento, frete, transportadora, via, tabela de
 * preço, contato, entregar em, cobrar em), IPI/NCM/peso/observação por item, encargos (frete,
 * desconto, ICMS-ST) e os seis totais. Isto volta AQUI, sobre o formulário atual — busca de
 * material, importação por planilha, 7 status, número gerado e "só status" após recebimento ficam.
 * Descartado da 32 (B19): número digitado, 4 status, modais de escolha de material/fornecedor e
 * a inclusão em lote por F2 (o formulário atual já tem a busca e a importação por planilha).
 *
 * Três regras que o código abaixo obedece e que a suíte mede:
 *  - A tela é de BOTÃO (G1b da 32: "não quero o usuário escrevendo nada"): cada lista do servidor
 *    vira chips; "Outro" abre um campo, e o que for digitado nele volta como botão no próximo
 *    pedido porque `GET /pedidos-aux/opcoes` une a lista fixa ao DISTINCT do que já foi gravado
 *    (RN-39.06). Não existe cadastro de condição a manter.
 *  - O payload leva o VALOR da opção, nunca o rótulo (o frete grava a string da SEFAZ e o chip
 *    mostra "FOB — nós pagamos").
 *  - O NAVEGADOR NÃO SOMA (RN-14 da 32, RN-39.05): os seis totais e o subtotal de cada linha vêm
 *    de `POST /compras/pedidos/calcular`, chamado 300 ms depois da última tecla. A única conta
 *    local que sobrou é o aviso de "item sem preço" (`> 0`), que não é um total.
 *
 * NCM e peso: desde a Etapa 192 (RN-192.09) `GET /compras/materiais` devolve `ncm` e `peso_unitario`, e o item novo
 * nasce com eles (antes nasciam VAZIOS e só o servidor completava ao salvar). Material sem NCM/peso continua `''` =
 * "o do material" (RN-39.01). A pré-carga da Reposição (`?material=&codigo=`) consulta a mesma busca pelo código desde
 * 30/10 e copia NCM e peso do material de mesmo id (sem `codigo` ou sem achar, nasce vazia — dizia "não consulta a busca e
 * segue nascendo vazia", e isso mudou). Unidade e descrição do item NÃO são editáveis (não estão no contrato do POST/PUT;
 * continuam copiadas do material pelo servidor).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  FiArrowLeft, FiCheck, FiChevronDown, FiChevronUp, FiCopy, FiEye, FiPlus, FiPrinter, FiSave, FiSearch, FiTrash2, FiUpload,
} from 'react-icons/fi';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { formatarErroPermissao } from '../../utils/permissaoErro';
import { baixarDocumentoPedido } from '../../utils/baixarDocumentoPedido';
import { mascararTelefoneCompleto, mascararTelefoneDigitando } from '../../utils/telefone';
import { textoDoCancelamento } from './CancelarPedidoModal';
import '../Compras.css';
import './PedidoCompraForm.css';
import FornecedorModal, { colocarNoTopo, juntarListaCarregada } from './FornecedorModal';
import NovaOsModal from './NovaOsModal';
import NovoMaterialModal from './NovoMaterialModal';
import PreviaPedido from './PreviaPedido';
import HistoricoDoPedido from './HistoricoDoPedido';
import useAtalhoF2 from './useAtalhoF2';
import { useCodigosDoFornecedor, CelulaCodigo } from './codigosDoFornecedor';
import { useUltimosPrecos, UltimoPreco } from './ultimoPreco';
import {
  fornecedorInativo, fornecedoresParaEscolha, rotuloDoFornecedor, AVISO_FORNECEDOR_INATIVO_PEDIDO,
} from './fornecedoresParaEscolha';
import * as AuthDoSistema from '../../context/AuthContext';
import { isSystemAdmin } from '../../utils/systemPermissions';
import {
  apagarRascunho, gravarRascunho, lerRascunho, rascunhoTemConteudo, literalRascunho, LITERAL_RASCUNHO_AJUDA, DEBOUNCE_RASCUNHO_MS,
} from './rascunhoDoPedido';
import { pedidoParaCopia, literalCopia, LITERAL_FALHA_COPIA } from './copiaDoPedido';
import { recebidoDe, textoDoRecebido } from './recebidoDoPedido';
import { avisosDeUnidade, quantidadePedida, LITERAL_FALHA_SOLICITACAO } from './solicitacaoParaPedido';
// Etapa 324 (RN-324.07, B131): o item dividido entre destinos (OS, departamento, estoque geral).
import EditorDeDivisao from './EditorDeDivisao';
// Etapa 329 (RN-PC.13b): o aviso de que o pedido aprovado volta para aprovação ao mudar valor, quantidade ou fornecedor.
import {
  LITERAL_AVISO_APROVADO, LITERAL_VOLTOU_PARA_APROVACAO, STATUS_APROVADO_OU_DEPOIS, retratoDoPedido, motivosDaVolta, textoDaVolta,
} from './reaprovacaoDoPedido';
import {
  estaDividido, problemaDaDivisao, destinosParaPayload, destinosDaOrigem, destinosParaGuardar, rotuloDoDestino, formatarQtd,
} from './regrasDaDivisao';

/**
 * Etapa 321 (RN-321.05): o id do usuário logado, para a chave do rascunho. A tela também é montada fora do `AuthProvider` (o
 * teste do F2 a monta solta): sem provedor, `useAuth` lança — aqui vira "sem usuário", e sem usuário não há rascunho.
 */
// O gancho e escolhido uma vez, no carregamento: chamar o useAuth dentro de try quebrava a regra dos hooks (erro de lint, build com CI=true).
// O useAuthOpcional nao lanca sem AuthProvider; os testes que simulam o modulo so com useAuth caem no fallback.
const useAuthDoPedido = AuthDoSistema.useAuthOpcional || AuthDoSistema.useAuth || (() => null);
function useUsuarioLogado() {
  const auth = useAuthDoPedido();
  return auth && auth.user && auth.user.id != null ? auth.user : null;
}
const textoOuVazio = (v) => (v == null ? '' : String(v));

// Os 7 status do contrato (`STATUS_PEDIDO_COMPRA` do servidor). A ordem é a do schema; os rótulos
// são os mesmos do filtro de `Compras.js`, para a mesma coisa não ter dois nomes no módulo.
const STATUS = [
  { valor: 'pendente', label: 'Pendente' },
  { valor: 'aprovado', label: 'Aprovado' },
  { valor: 'rejeitado', label: 'Rejeitado' },
  { valor: 'em_analise', label: 'Em Análise' },
  { valor: 'enviado', label: 'Enviado' },
  { valor: 'recebido', label: 'Recebido' },
  { valor: 'cancelado', label: 'Cancelado' },
];

/**
 * Etapa 320 (RN-320.03, B127) — aprovar ou rejeitar é só de quem aprova pedidos de compra (administrador do Compras ou do sistema;
 * `aprovar_pedido` de `minhas-permissoes`). Para quem não aprova, o select esconde Aprovado/Rejeitado — a não ser o status já gravado
 * no pedido aberto, que o servidor aceita reescrever — e diz por quê. O servidor decide nas três portas; a tela só evita a viagem.
 * O pedido rejeitado abre com a faixa que diz o caminho de volta: corrigir e pôr em Pendente.
 */
const STATUS_DA_APROVACAO = ['aprovado', 'rejeitado'];
export const LITERAL_SO_QUEM_APROVA_TELA = 'Aprovar ou rejeitar é só para quem aprova pedidos de compra (administrador do Compras).';
// Seguranca 1 (resto da RN-384.01): quem criou o pedido nao o aprova (o servidor recusa com 403); o administrador do sistema pode. No pedido
// novo quem cria e quem esta logado. O pedido antigo (sem `criado_por`) segue como antes, e o proprio ja aprovado mantem Aprovado no select
// (reescrever o status gravado o servidor aceita).
export const LITERAL_CRIOU_NAO_APROVA = 'Você criou este pedido e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras.';
export const LITERAL_PEDIDO_REJEITADO = 'Pedido rejeitado — corrija o que for preciso e volte o status para Pendente para pedir nova aprovação.';

const LITERAL_SEM_ITEM ='Inclua ao menos um item no pedido de compra';
const LITERAL_AVISO_PRECO = 'Sem preço o custo médio do material não é alimentado no recebimento.';

/**
 * Etapa 316 (RN-316.01 a 04) — os avisos de preço e quantidade que NOMEIAM o item.
 *
 * O aviso fixo acima dizia que havia item sem preço, não QUAL — num pedido de trinta linhas o comprador caçava a linha. A
 * quantidade vazia ou zero só voltava como o 400 do servidor (`itens.N.quantidade: …`), com o índice e não o código. Agora a
 * tela lista os códigos antes de salvar: quantidade é RECUSA local (o servidor recusa de qualquer jeito), preço é só AVISO
 * (pedido sem preço fechado é caso real e o servidor aceita). "Destino" não tem aviso: item com OS "—" vai para o estoque e é
 * escolha válida desde a Etapa 312 (B123).
 */
const LITERAL_ITENS_SEM_PRECO = 'Itens sem preço: ';
const LITERAL_ITENS_SEM_QTD = 'Itens sem quantidade: ';
const LITERAL_QTD_MAIOR_QUE_ZERO = ' — a quantidade deve ser um número maior que zero.';
const rotuloDoItem = (it) => it.codigo || it.descricao || `material ${it.material_id}`;
const listaDeItens = (lista) => [...new Set(lista.map(rotuloDoItem))].join(', ');
const semQuantidade = (it) => !(Number(it.quantidade) > 0);
const semPreco = (it) => !(Number(it.valor_unitario) > 0);

/**
 * Etapa 330 (RN-PC.19; RN-330.07, B134) — a UNIDADE DE COMPRA do item (kg, pç, m) e o PESO TOTAL (kg).
 *
 * Resposta do Compras (12/12/2026): há fornecedor que cobra por peça e peça comprada por metro, e o peso tem de ser informado mesmo
 * assim. A quantidade e o preço são na unidade de compra (o subtotal continua quantidade × preço); item em kg tem peso = quantidade (a
 * tela preenche e trava). A linha NOVA nasce com a unidade do material convertida (KG → kg, M → m, o resto → pç). A linha ANTIGA (do
 * pedido gravado antes desta etapa, `unidade_compra` vazia) mostra a unidade antiga e o peso fica opcional até o comprador escolher
 * kg, pç ou m. Item em pç ou m sem peso é RECUSA local, com a mesma literal do servidor (que também recusa).
 */
const UNIDADES_DE_COMPRA = [{ valor: 'kg', rotulo: 'kg' }, { valor: 'pc', rotulo: 'pç' }, { valor: 'm', rotulo: 'm' }];
const LITERAL_ITENS_SEM_PESO = 'Itens sem peso: ';
const LITERAL_INFORME_O_PESO = ' — informe o peso total (kg) de cada item.';
const unidadeDeCompraDoMaterial = (unidade) => {
  const u = String(unidade || '').trim().toLowerCase();
  if (u === 'kg') return 'kg';
  if (['m', 'mt', 'mts', 'metro', 'metros'].includes(u)) return 'm';
  return 'pc';
};
const unidadeDeCompraGravada = (v) => {
  const u = String(v || '').trim().toLowerCase();
  if (u === 'pç') return 'pc';
  return UNIDADES_DE_COMPRA.some((x) => x.valor === u) ? u : '';
};
const rotuloDaUnidade = (it) => (UNIDADES_DE_COMPRA.find((u) => u.valor === unidadeDeCompraGravada(it.unidade_compra)) || {}).rotulo || it.unidade;
const pesoTotalDaLinha = (it) => (it.unidade_compra === 'kg' ? it.quantidade : it.peso_total);
const semPeso = (it) => it.unidade_compra !== '' && it.unidade_compra !== undefined && it.unidade_compra !== 'kg'
  && !(Number(it.peso_total) > 0);

/**
 * Etapa 39, onda de correção F4 — a faixa do pedido que JÁ TEVE RECEBIMENTO.
 *
 * O comprador preenchia o formulário inteiro de um pedido já recebido, clicava em "Salvar pedido"
 * e só então levava o 400 `… já teve recebimento — não pode mais ser editado` (guarda da Etapa 38,
 * que existe porque o `PUT` faz DELETE+INSERT das linhas e zeraria `quantidade_recebida`). Pior:
 * era justamente o pedido preso no beco da RN-D12 — recebido com atraso, marcado "Atrasado" para
 * sempre — e o gesto que o corrigiria era o único que a tela não deixava completar.
 *
 * Agora o `GET /compras/pedidos/:id` devolve `teve_recebimento` (0|1, derivado pelas MESMAS duas
 * pernas da guarda do servidor) e a tela diz ANTES: o que continua editável é só o status, e o
 * "Salvar pedido" vira `PATCH …/status`. Quem decide continua sendo o backend — esta faixa evita a
 * viagem perdida, não substitui a régua.
 */
const LITERAL_SO_STATUS = 'Este pedido já teve recebimento — só o status pode ser alterado';
const LITERAL_STATUS_ATUALIZADO = 'Status do pedido atualizado';

/**
 * ── A IMPORTAÇÃO 100% RECUSADA ERA ANUNCIADA EM VERDE (onda de correção, F6 — achado I3/UX) ───
 *
 * A porta responde **201 com sucesso parcial** por contrato, inclusive quando `pedidos: []` e todas
 * as linhas foram para `ignorados`. A tela não distinguia: mostrava `toast.success` escrito
 * `0 pedido(s) importado(s)`.
 *
 * E o caso é o MAIS provável de todos: `CHAVES_CODIGO` aceita só `codigo/código/cod/sku/…`, então
 * uma planilha com a coluna `Material`, `Item` ou `Cód.` recusa TODAS as linhas. Inclusive — até
 * este mesmo fix-round — a planilha que o próprio módulo produz: o "Exportar Excel" da aba Pedidos
 * não tinha coluna de código (corrigido em `Compras.js` na mesma passada), e reimportar o export do
 * próprio CRM é o primeiro arquivo que qualquer operador vai tentar.
 */
const LITERAL_NADA_IMPORTADO = 'Nenhum pedido importado — veja os motivos abaixo';

/**
 * Teto de renderização da lista de recusas: 5.000 linhas recusadas eram 5.000 `<li>`, e travar a
 * aba é o resultado do erro mais comum. O resto vira UMA linha que diz quantas ficaram de fora —
 * para o operador saber que a lista está cortada, em vez de achar que são só 20.
 */
const TETO_LISTA = 20;
const literalRestantes = (n) => `… e mais ${n} linha(s)`;

const formatCurrency = (valor) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL',
}).format(Number(valor) || 0);

/**
 * Etapa 39 (D2, RN-D03) — HOJE no fuso de quem clica.
 *
 * Era `new Date().toISOString().slice(0, 10)`, que e **UTC**: das 21h a meia-noite no fuso do
 * Brasil o formulario nascia com a data de AMANHA, e o pedido era gravado com ela. Mesma forma de
 * `FerramentasAlmoxarifado.js:417-424` (client) e de `hojeLocalISO` (`pedidoCompraService.js:615`,
 * servidor) — os tres dizem a mesma coisa, e agora dizem do mesmo jeito.
 */
const hojeISO = () => {
  const agora = new Date();
  return [agora.getFullYear(), String(agora.getMonth() + 1).padStart(2, '0'),
    String(agora.getDate()).padStart(2, '0')].join('-');
};

// Mensagem de erro do servidor, com o 403 de perfil já rotulado por `permissaoErro` (o mesmo
// utilitário que o almoxarifado usa): o 403 condicional do vínculo de solicitação (fix 1 da Task 2)
// responde `{ error, acao, perfil }`, e mostrar só o `error` esconderia QUAL permissão falta.
function mensagemDeErro(erro, fallback) {
  const data = erro?.response?.data;
  return formatarErroPermissao(data) || data?.error || fallback;
}

// Etapa 171 (RN-171.06, M2): o rotulo de uma OS no `<select>`. `numero_os — cliente_nome`, ou so
// o numero quando a OS nao tem cliente; sem numero (OS apagada/renumerada, ou a OS do pedido que
// nao veio na lista) o texto e `OS #<id>`, o mesmo da lista de pedidos.
function rotuloDaOs(os) {
  if (!os) return '';
  const numero = os.numero_os || `OS #${os.id}`;
  return os.cliente_nome ? `${numero} — ${os.cliente_nome}` : numero;
}

// Etapa 192 (RN-192.07): a opção do `<select>` da OS DIGITADA. Não é id de OS: `osIdParaPayload` a manda como `null`, e o
// texto vai em `os_texto`. Etapa 311 (RN-311.03): a opção só existe no pedido ANTIGO que já tem texto gravado, rotulada
// `OS digitada (antiga): <texto>`, e o texto é só leitura. Trocar de opção NÃO a tira da lista (dá para voltar a ela antes
// de salvar); depois de salvo com outra opção o pedido perde o texto e a opção não volta (o servidor recusa texto novo).
const OS_DIGITAR = '__digitar__';
// Fase 5 (X4): o teto do NCM do item no servidor (`services/compras/schemas.js`, NCM_INVALIDO).
const NCM_MAX_ITEM = 10;

// Etapa 171 (I6): `''` (opcao "Estoque (sem OS)") vira `null` — no `PUT` isso TIRA a OS, e por
// isso o campo viaja sempre, nunca omitido. Fora disso, NUMERO: o `<select>` devolve string.
function osIdParaPayload(valor) {
  return valor === '' || valor == null || valor === OS_DIGITAR ? null : Number(valor);
}

function osTextoParaPayload(osId, texto) {
  if (osId !== OS_DIGITAR) return null;
  const t = String(texto || '').trim();
  return t === '' ? null : t;
}

// Etapa 193 (RN-193.07): a OS do item — aparada; vazia = `null` (item sem OS).
function osDoItemParaPayload(texto) {
  const t = String(texto || '').trim();
  return t === '' ? null : t;
}

let sequenciaLinha = 0;
/** NCM e peso do cadastro para o item novo — da busca (RN-192.09) e da pré-carga da Reposição. NCM acima de 10 fica `''` (X4). */
const ncmEPesoDoMaterial = (material) => ({
  ncm: material.ncm == null || String(material.ncm).length > NCM_MAX_ITEM ? '' : String(material.ncm),
  peso_unitario: material.peso_unitario == null ? '' : String(material.peso_unitario),
});

// Etapa 323 (RN-323.03): o IPI do cadastro do material (a busca devolve `ipi_percentual` desde a 323). null = sem IPI no cadastro.
const ipiDoCadastro = (material) => {
  const v = material && material.ipi_percentual;
  if (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) return null;
  return Number(v);
};

const novaLinha = (dados) => ({
  chave: `linha-${(sequenciaLinha += 1)}`,
  // O documento por item (RN-39.01). `''` em NCM/peso é "o do material" — a tela não inventa 0.
  ipi_percentual: 0, ncm: '', peso_unitario: '', observacao: '',
  // Etapa 330 (RN-330.07): `''` em `unidade_compra` = linha antiga (regime de antes); a linha nova recebe a do material.
  unidade_compra: '', peso_total: '',
  // Etapa 193 (RN-193.07): a OS do item (só justificativa). `''` = sem OS. Etapa 312 (RN-312.03): é o número de uma OS
  // cadastrada, escolhido num `<select>`; `os_texto_gravado` é o que o pedido aberto já tinha no item (a OS digitada antiga
  // continua escolhível nele até salvar com outra).
  os_texto: '', os_texto_gravado: '',
  // Etapa 324 (RN-324.01): os destinos do item dividido; `[]` = item de um destino só (como antes).
  destinos: [],
  ...dados,
});

// ── Etapa 39: o cabeçalho do documento ─────────────────────────────────────────────────────────
// Os 9 complementares viajam SEMPRE, como string (vazia quando não escolhidos): o servidor grava
// o que vier, e mandar a chave vazia é o que permite LIMPAR uma condição na edição.
const CONDICOES_VAZIAS = {
  condicao_pagamento: '', frete_modalidade: '', transportadora: '', transportadora_telefone: '',
  via_transporte: '', tabela_preco: '', contato: '', local_entrega: '', local_cobranca: '',
};
const ENCARGOS_VAZIOS = { total_icms_st: '', valor_frete: '', total_desconto: '' };
const TOTAIS_ZERO = {
  total_produtos: 0, total_ipi: 0, total_icms_st: 0, total_desconto: 0, valor_frete: 0, total_geral: 0,
};
const OPCOES_VAZIAS = {
  frete_modalidades: [], condicoes_pagamento: [], vias_transporte: [], unidades: [],
  ipi_sugerido: [], transportadoras: [], tabelas_preco: [], empresa: null,
};
// 300 ms depois da ÚLTIMA tecla (RN-39.07). Menos que isso é uma viagem por caractere; mais, e o
// total parece "travado" para quem digita o preço e olha o rodapé.
const DEBOUNCE_CALCULO_MS = 300;

const valorDe = (o) => (o && typeof o === 'object' ? o.valor : o);
const rotuloDe = (o) => (o && typeof o === 'object' ? (o.curto || o.valor) : o);
const ipiRotulo = (v) => `${String(Number(v) || 0).replace('.', ',')}%`;
const numeroOuZero = (v) => Number(v) || 0;
// Peso preenchido vira número; vazio (ou lixo) continua `''` = "o do material".
const pesoParaPayload = (v) => {
  if (v === '' || v == null) return '';
  const n = Number(v);
  return Number.isFinite(n) ? n : '';
};

/**
 * Grupo de botões de escolha única — o controle padrão do documento (porte da Etapa 32).
 *
 * `permitirOutro` acrescenta um botão que abre um campo: é como a Compras registra um valor que
 * ainda não existe (IPI fora da tabela, condição de pagamento nova). Reclicar no selecionado
 * limpa — sem isso, um campo opcional escolhido por engano não teria como voltar a vazio.
 *
 * Os `data-testid` são `chip-<campo>-<valor>`, `chip-<campo>-outro` e `outro-<campo>`: a régua
 * clica no VALOR, não no rótulo, porque é o valor que grava.
 */
function Chips({
  campo, label, opcoes, valor, onChange, ajuda, permitirOutro, tipoOutro = 'text', sufixoOutro, disabled,
}) {
  const lista = opcoes || [];
  const conhecido = lista.some((o) => String(valorDe(o)) === String(valor ?? ''));
  const temValor = valor !== '' && valor !== null && valor !== undefined;
  const [abertoOutro, setAbertoOutro] = useState(false);
  const outroAtivo = Boolean(permitirOutro && temValor && !conhecido);

  return (
    <div className="pedido-form-chips-bloco">
      <span className="pedido-form-chips-label">
        {label}
        {ajuda && <small>{ajuda}</small>}
      </span>
      <div className="pedido-form-chips" role="group" aria-label={label}>
        {lista.map((o) => {
          const v = valorDe(o);
          const ativo = String(valor ?? '') === String(v);
          return (
            <button
              type="button"
              key={String(v)}
              data-testid={`chip-${campo}-${v}`}
              className={`pedido-form-chip${ativo ? ' pedido-form-chip-ativo' : ''}`}
              aria-pressed={ativo}
              disabled={disabled}
              onClick={() => { setAbertoOutro(false); onChange(ativo ? '' : v); }}
            >
              {ativo && <FiCheck />}{rotuloDe(o)}
            </button>
          );
        })}
        {permitirOutro && (
          <button
            type="button"
            data-testid={`chip-${campo}-outro`}
            className={`pedido-form-chip${outroAtivo ? ' pedido-form-chip-ativo' : ''}`}
            aria-pressed={outroAtivo}
            disabled={disabled}
            onClick={() => setAbertoOutro((a) => !a)}
          >
            {outroAtivo && <FiCheck />}
            {outroAtivo ? `${valor}${sufixoOutro || ''}` : 'Outro…'}
          </button>
        )}
      </div>
      {permitirOutro && (abertoOutro || outroAtivo) && (
        <input
          data-testid={`outro-${campo}`}
          className="pedido-form-input pedido-form-input-outro"
          type={tipoOutro}
          step={tipoOutro === 'number' ? 'any' : undefined}
          min={tipoOutro === 'number' ? '0' : undefined}
          disabled={disabled}
          placeholder={tipoOutro === 'number' ? 'Digite o valor' : 'Digite a opção'}
          value={outroAtivo ? valor : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

/**
 * "Entregar em" / "Cobrar em": dois endereços conhecidos viram botão — o da empresa (vem de
 * `opcoes.empresa`, das configurações) e o do fornecedor escolhido — e "Outro endereço" abre o
 * campo. Componente de módulo, e não função dentro do render do formulário: definido lá dentro,
 * o React o trataria como um componente NOVO a cada render e o campo perderia o foco a cada tecla.
 */
function BotoesLocal({ campo, label, valor, onChange, empresa, fornecedor, disabled }) {
  const enderecoFornecedor = fornecedor
    ? [fornecedor.endereco, fornecedor.cidade, fornecedor.estado, fornecedor.cep].filter(Boolean).join(' - ')
    : '';
  const opcoes = [
    empresa?.endereco && { chave: 'empresa', valor: empresa.endereco, curto: empresa.nome || 'Nossa empresa' },
    enderecoFornecedor && { chave: 'fornecedor', valor: enderecoFornecedor, curto: 'Endereço do fornecedor' },
  ].filter(Boolean);
  const [outro, setOutro] = useState(false);
  const atual = valor || '';
  const ehOutro = Boolean(atual) && !opcoes.some((o) => o.valor === atual);

  return (
    <div className="pedido-form-chips-bloco">
      <span className="pedido-form-chips-label">{label}</span>
      <div className="pedido-form-chips" role="group" aria-label={label}>
        {opcoes.map((o) => {
          const ativo = atual === o.valor;
          return (
            <button
              type="button"
              key={o.chave}
              data-testid={`chip-${campo}-${o.chave}`}
              className={`pedido-form-chip${ativo ? ' pedido-form-chip-ativo' : ''}`}
              aria-pressed={ativo}
              disabled={disabled}
              onClick={() => { setOutro(false); onChange(ativo ? '' : o.valor); }}
            >
              {ativo && <FiCheck />}{o.curto}
            </button>
          );
        })}
        <button
          type="button"
          data-testid={`chip-${campo}-outro`}
          className={`pedido-form-chip${(outro || ehOutro) ? ' pedido-form-chip-ativo' : ''}`}
          aria-pressed={outro || ehOutro}
          disabled={disabled}
          onClick={() => { setOutro(true); if (!ehOutro) onChange(''); }}
        >
          Outro endereço
        </button>
      </div>
      {(outro || ehOutro) && (
        <input
          data-testid={`outro-${campo}`}
          className="pedido-form-input"
          placeholder="Digite o endereço"
          disabled={disabled}
          value={atual}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {atual && !outro && !ehOutro && <div className="pedido-form-escolhido">{atual}</div>}
    </div>
  );
}

const PedidoCompraForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const edicao = Boolean(id);

  const [fornecedores, setFornecedores] = useState([]);
  const [fornecedorId, setFornecedorId] = useState('');
  // Etapa 303 (RN-303.06): o fornecedor GRAVADO no pedido aberto para edicao — o unico inativo que o seletor continua mostrando.
  const [fornecedorGravadoId, setFornecedorGravadoId] = useState('');
  // Etapa 213 (RN-213.04): o codigo que o fornecedor escolhido usa para cada material (abaixo do codigo GMP).
  const codigosDoFornecedor = useCodigosDoFornecedor(fornecedorId);
  // Etapa 173 (RN-173.01): a janela do F2 — cadastra o fornecedor sem sair do pedido.
  const [novoFornecedorAberto, setNovoFornecedorAberto] = useState(false);
  // Etapa 313 (RN-313.01): a janela "Nova OS" — cadastra a OS sem sair do pedido.
  const [novaOsAberta, setNovaOsAberta] = useState(false);
  // Etapa 315 (RN-315.01): a janela "Novo material" — cadastra o material sem sair do pedido. `podeCriarMaterial` vem de
  // `minhas-permissoes` do Compras; `null` = ainda nao respondeu ou falhou -> o botao aparece (falha ABERTA: quem decide e o
  // servidor, e a recusa dele aparece dentro da janela).
  const [novoMaterialAberto, setNovoMaterialAberto] = useState(false);
  const [podeCriarMaterial, setPodeCriarMaterial] = useState(null);
  // Etapa 320 (RN-320.03, B127): `aprovar_pedido` do mesmo `minhas-permissoes`. `null` = nao respondeu ou falhou -> o select mostra
  // Aprovado/Rejeitado (falha ABERTA: quem decide e o servidor, que recusa com a literal). `statusGravado` e o status do pedido
  // aberto para edicao: reescreve-lo passa no servidor, entao ele continua no select mesmo para quem nao aprova.
  const [podeAprovar, setPodeAprovar] = useState(null);
  const [statusGravado, setStatusGravado] = useState(null);
  // Seguranca 1: quem criou o pedido aberto (`criado_por` do `GET /:id`); `null` = pedido antigo, sem o dado.
  const [criadoPor, setCriadoPor] = useState(null);
  // Etapa 329 (RN-329.05): o retrato do pedido como abriu (fornecedor, quantidades por material, total do servidor).
  const [retratoGravado, setRetratoGravado] = useState(null);
  // Etapa 171 (RN-171.01): a OS do cabecalho. `''` = compra para estoque.
  const [osId, setOsId] = useState('');
  const [ordensServico, setOrdensServico] = useState([]);
  // A OS gravada no pedido, como o `GET /:id` a descreve — para o `<select>` mostra-la mesmo se a
  // lista nao a trouxer (OS apagada, M2), em vez de cair calado em "Estoque".
  const [osDoPedido, setOsDoPedido] = useState(null);
  // Etapa 192 (RN-192.07): o texto da OS digitada — vale só com `osId === OS_DIGITAR`. Etapa 311: só o gravado no pedido
  // antigo, nunca digitado aqui.
  const [osTexto, setOsTexto] = useState('');
  const [numero, setNumero] = useState('');
  const [dataPedido, setDataPedido] = useState(hojeISO());
  const [previsaoEntrega, setPrevisaoEntrega] = useState('');
  const [status, setStatus] = useState('pendente');
  const [observacoes, setObservacoes] = useState('');
  const [itens, setItens] = useState([]);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(edicao);
  // 0|1 do servidor -> boolean local. Só existe no modo edição (a criação não tem recebimento).
  const [soStatus, setSoStatus] = useState(false);
  // Etapa 317 (RN-317.04/07, B124): o cancelamento gravado (`{ cancelado_em, cancelado_por_nome, cancelado_motivo }`) ou null. Cancelar e
  // pelo botao **Cancelar** da lista, com motivo (`POST /:id/cancelar`): o select de status nao oferece mais *Cancelado* (o servidor
  // recusaria com "Para cancelar, use o botao Cancelar e informe o motivo."), a nao ser no pedido ja cancelado — que abre com a faixa.
  const [cancelamento, setCancelamento] = useState(null);
  // Etapa 308 (RN-308.03 a 06): o último preço comprado de cada material; em edição, sem o próprio pedido.
  const ultimosPrecos = useUltimosPrecos(itens, fornecedorId, edicao ? id : null);
  // Etapa 78 (RN-78.06): "Documento (PDF)" em voo — trava o botão enquanto o servidor gera o PDF.
  const [baixandoDocumento, setBaixandoDocumento] = useState(false);
  // Etapa 310 (RN-PC.02): a prévia do documento, do pedido gravado.
  const [previaAberta, setPreviaAberta] = useState(false);

  // Etapa 39: o documento.
  const [opcoes, setOpcoes] = useState(OPCOES_VAZIAS);
  const [condicoes, setCondicoes] = useState(CONDICOES_VAZIAS);
  const [encargos, setEncargos] = useState(ENCARGOS_VAZIOS);
  const [totais, setTotais] = useState(TOTAIS_ZERO);
  // `valor_linha`/`ipi_linha` de cada item, na ORDEM dos itens — vêm do servidor, nunca de conta local.
  const [linhas, setLinhas] = useState([]);
  // IPI definido UMA vez para o pedido (G1c da 32: era o campo que mais se repetia em pedidos
  // longos). Item novo nasce com ele; cada item pode divergir em "detalhes".
  const [ipiPadrao, setIpiPadrao] = useState(0);
  const [detalhesAbertos, setDetalhesAbertos] = useState({});
  // Etapa 324 (RN-324.02): os departamentos do destino (`GET /compras/aux/setores`), carregados quando algum item é dividido.
  const [setores, setSetores] = useState([]);
  const setoresPedidosRef = useRef(false);

  const [termoMaterial, setTermoMaterial] = useState('');
  const [materiais, setMateriais] = useState([]);
  const [buscando, setBuscando] = useState(false);

  const [importando, setImportando] = useState(false);
  const [resultadoImportacao, setResultadoImportacao] = useState(null);

  // `solicitacao_id` só existe no fluxo "Gerar pedido" da Reposição (Task 6). Os três parâmetros
  // viajam na URL porque **não há porta** que resolva uma solicitação do almoxarifado a partir do
  // módulo Compras: `GET /api/compras/solicitacoes-compra/:id` é a tabela `solicitacoes_compra` do
  // CORE, outra tabela, que traria o registro errado em silêncio.
  const solicitacaoId = params.get('solicitacao');
  // Etapa 375 (B1848): a solicitação de um setor (material de escritório, tabela do CORE) que o Compras aprovou e vira este pedido. Outro
  // parâmetro, para nunca se confundir com o da Reposição acima. O id vai no salvar mesmo se a leitura falhar: quem recusa é o servidor.
  const solicitacaoSetorId = !edicao && /^\d+$/.test(params.get('solicitacao_setor') || '') ? params.get('solicitacao_setor') : null;
  const [solicitacaoSetor, setSolicitacaoSetor] = useState(null);
  // Os itens da solicitação sem material no cadastro: o comprador escolhe um a um. `itemAlvo` é o que recebe o próximo material incluído.
  const [itensSemMaterial, setItensSemMaterial] = useState([]);
  const [itemAlvo, setItemAlvo] = useState(null);
  const [recebido, setRecebido] = useState(null);

  /**
   * ── Etapa 321 (RN-321.01 a 06, B128) — o rascunho do pedido NOVO, no navegador ─────────────────────────────────────────────
   *
   * Só o "Novo Pedido" puro tem rascunho: a edição já tem o pedido no servidor, e o pedido aberto pela Reposição (`?material=`,
   * `?solicitacao=`) carrega o vínculo na URL — devolvê-lo num "Novo Pedido" sem a URL perderia o vínculo calado. Ao abrir com
   * rascunho guardado, a faixa PERGUNTA (Continuar / Descartar) — nunca repõe sozinha; enquanto ela está na tela, nada é guardado
   * (o rascunho antigo não é atropelado pelo que se digita antes de escolher). Salvo o pedido, o rascunho é apagado.
   */
  const usuarioLogado = useUsuarioLogado();
  const usuarioId = usuarioLogado ? usuarioLogado.id : null;
  // Seguranca 1 (RN-384.01): Aprovado sai do select de quem criou o pedido (no novo, quem esta logado), salvo o administrador do sistema.
  const criouEsteNaoAprova = usuarioId != null && !isSystemAdmin(usuarioLogado) && statusGravado !== 'aprovado'
    && (edicao ? criadoPor != null && String(criadoPor) === String(usuarioId) : true);
  const reposicao = Boolean(params.get('material') || solicitacaoId || solicitacaoSetorId);
  const rascunhoAtivo = !edicao && !reposicao && usuarioId != null;
  /**
   * Etapa 322 (RN-322.01/03, B129): `?copiar=<id>` — o pedido novo nasce da origem. Na cópia o rascunho guardado NÃO é oferecido
   * (quem clicou em Copiar quer a cópia; a faixa ofereceria trocá-la por outro pedido), e nada é guardado enquanto a origem não
   * chegou (o formulário ainda vazio apagaria o rascunho). Aplicada a cópia, ela passa a ser o rascunho, como qualquer pedido novo.
   */
  const copiarId = !edicao && /^\d+$/.test(params.get('copiar') || '') ? params.get('copiar') : null;
  const [copiaPendente, setCopiaPendente] = useState(Boolean(copiarId));
  const [pedidoDeOrigem, setPedidoDeOrigem] = useState(null);
  const [numeroDaOrigem, setNumeroDaOrigem] = useState('');
  const [fornecedoresProntos, setFornecedoresProntos] = useState(false);
  const [osProntas, setOsProntas] = useState(false);
  const [rascunhoPendente, setRascunhoPendente] = useState(() => (rascunhoAtivo && !copiarId ? lerRascunho(usuarioId) : null));
  // Os avisos do que ficou de fora ao repor o rascunho (fornecedor inativo, OS fechada).
  const [avisosPreenchimento, setAvisosPreenchimento] = useState([]);
  // Depois do salvar com sucesso: nenhum timer atrasado regrava o rascunho que acabou de ser apagado.
  const rascunhoEncerradoRef = useRef(false);
  const dadosDoRascunhoRef = useRef(null);
  const podeGuardarRascunhoRef = useRef(false);

  // Etapa 173 (RN-173.05): com o fornecedor travado (pedido recebido) ou o pedido ainda carregando
  // (o `soStatus` so chega com o GET /:id), o F2 nao abre nada.
  const podeCadastrarFornecedor = !carregando && !soStatus;
  useAtalhoF2(podeCadastrarFornecedor && !novoFornecedorAberto, () => setNovoFornecedorAberto(true));

  // RN-173.03: o novo entra na lista e fica escolhido; o resto do pedido nao muda.
  const aoSalvarFornecedor = (novo) => {
    setFornecedores((atual) => colocarNoTopo(atual, novo));
    setFornecedorId(String(novo.id));
    setNovoFornecedorAberto(false);
    toast.success(`Fornecedor ${novo.razao_social} cadastrado e escolhido no pedido`);
  };

  // Etapa 313 (RN-313.03): a OS nova entra no topo da lista (o servidor ordena por id DESC), fica escolhida no cabecalho e,
  // pela regra da 312, os itens que acompanhavam o cabecalho a recebem. O resto do pedido nao muda.
  const aoSalvarOs = (nova) => {
    setOrdensServico((atual) => colocarNoTopo(atual, nova));
    mudarOsDoCabecalho(String(nova.id), String(nova.numero_os));
    setNovaOsAberta(false);
    toast.success(`OS ${nova.numero_os} cadastrada e escolhida no pedido`);
  };

  // Etapa 315 (RN-315.03): o material novo entra no topo da busca e vira um item, com os mesmos padroes do "+" da busca
  // (quantidade 1, IPI do cadastro ou do pedido, NCM/peso do cadastro, OS do cabecalho). O resto do pedido nao muda.
  const aoSalvarMaterial = (novo) => {
    setMateriais((atual) => colocarNoTopo(atual, novo));
    adicionarMaterial(novo);
    setNovoMaterialAberto(false);
    toast.success(`Material ${novo.codigo} cadastrado e incluído no pedido`);
  };

  // Etapa 315 (RN-315.01): quem cadastra material no Compras (admin do Compras ou do sistema). So esconde com resposta clara.
  useEffect(() => {
    let vivo = true;
    api.get('/compras/materiais/aux/minhas-permissoes')
      .then((res) => {
        const acoes = res && res.data && res.data.acoes;
        if (vivo && acoes && typeof acoes.criar_material === 'boolean') setPodeCriarMaterial(acoes.criar_material);
        if (vivo && acoes && typeof acoes.aprovar_pedido === 'boolean') setPodeAprovar(acoes.aprovar_pedido);
      })
      .catch(() => { /* falha aberta: o botao fica, o servidor decide */ });
    return () => { vivo = false; };
  }, []);

  const setCondicao = (campo, valor) => setCondicoes((c) => ({ ...c, [campo]: valor }));
  const setEncargo = (campo, valor) => setEncargos((c) => ({ ...c, [campo]: valor }));

  // Etapa 171 (RN-171.06): as OS abertas para o `<select>`; na edicao com `incluir=<os do pedido>`,
  // porque a OS ja gravada pode estar fechada e a lista aberta nao a traria. Falhar aqui NAO trava
  // a tela (como as opcoes do documento): o pedido segue para estoque ou com a OS que ja tinha.
  const carregarOrdensServico = useCallback((incluir, estaVivo) => {
    const config = incluir ? { params: { incluir } } : undefined;
    return api.get('/compras/aux/ordens-servico', config)
      // Etapa 313: junta em vez de trocar — a lista que chega DEPOIS de um "+ Nova OS" nao apaga a OS recem-cadastrada.
      .then((res) => { if (estaVivo()) setOrdensServico((atual) => juntarListaCarregada(atual, res.data)); })
      .catch(() => { if (estaVivo()) toast.warn('Não foi possível carregar as OS — o pedido pode ser salvo para estoque.'); });
  }, []);

  useEffect(() => {
    if (edicao) return undefined;
    let vivo = true;
    carregarOrdensServico(null, () => vivo)
      .then(() => { if (vivo) setOsProntas(true); });
    return () => { vivo = false; };
  }, [edicao, carregarOrdensServico]);

  useEffect(() => {
    let vivo = true;
    api.get('/compras/fornecedores')
      .then((res) => { if (vivo) setFornecedores((atual) => juntarListaCarregada(atual, res.data)); })
      .catch(() => { if (vivo) setErro('Não foi possível carregar os fornecedores.'); })
      .finally(() => { if (vivo) setFornecedoresProntos(true); });
    // As opções do documento (RN-39.06). Falhar aqui NÃO trava a tela: os chips ficam só com
    // "Outro" e o comprador digita — o servidor continua aceitando qualquer valor.
    api.get('/compras/pedidos-aux/opcoes')
      .then((res) => { if (vivo) setOpcoes({ ...OPCOES_VAZIAS, ...(res.data || {}) }); })
      .catch(() => { if (vivo) toast.warn('Não foi possível carregar as opções do pedido — os campos aceitam digitação.'); });
    return () => { vivo = false; };
  }, []);

  // O GET /:id já traz `totais` e `valor_linha` por item (RN-39.03): o primeiro disparo do
  // recálculo depois da carga seria refazer no servidor o que ele acabou de devolver. A flag pula
  // UM disparo — o seguinte (qualquer mudança do comprador) volta a chamar `/calcular`.
  const pularProximoCalculoRef = useRef(false);

  useEffect(() => {
    if (!edicao) {
      // Pré-carga do fluxo da Reposição. Sem consulta nenhuma: a linha da Reposição já tem
      // `material_id`, `material_nome` e `quantidade`, e o módulo Compras não tem porta de
      // material por id (a busca é por texto, com LIMIT 50).
      const materialParam = params.get('material');
      if (materialParam) {
        setItens([novaLinha({
          material_id: Number(materialParam),
          codigo: params.get('codigo') || '',
          descricao: params.get('material_nome') || `Material #${materialParam}`,
          unidade: params.get('unidade') || 'UN',
          quantidade: params.get('quantidade') || '1',
          valor_unitario: '',
          // Etapa 330 (RN-330.07): a linha nova nasce com a unidade de compra do material.
          unidade_compra: unidadeDeCompraDoMaterial(params.get('unidade') || 'UN'),
        })]);
        // Compras 30/10: NCM e peso também aqui. Não há porta de material por id no Compras; a Reposição manda o `codigo`, e a busca
        // por texto o encontra — só vale o material de MESMO id. Sem `codigo`, ou sem achar, fica `''` e o servidor completa ao salvar.
        const codigoParam = params.get('codigo');
        if (codigoParam) {
          let vivoPre = true;
          api.get('/compras/materiais', { params: { search: codigoParam } })
            .then((res) => {
              const achado = (res.data || []).find((m) => Number(m.id) === Number(materialParam));
              if (!vivoPre || !achado) return;
              // Etapa 308 (Fase 5): a Reposição não manda a unidade, e a linha nascia em UN — o material em KG perdia o Usar e o
              // aviso do último preço (unidade diferente). Sem `unidade` na URL, vale a do cadastro achado.
              const unidadeDoCadastro = !params.get('unidade') && achado.unidade
                ? { unidade: achado.unidade, unidade_compra: unidadeDeCompraDoMaterial(achado.unidade) } : {};
              setItens((atuais) => atuais.map((it) => {
                if (Number(it.material_id) !== Number(materialParam)) return it;
                // Etapa 323 (RN-323.03): o IPI do cadastro tambem aqui, se o material tem.
                const ipiCad = ipiDoCadastro(achado);
                const ipiDoMaterial = ipiCad === null ? {} : { ipi_percentual: ipiCad, ipi_cadastro: ipiCad };
                const ncmEPeso = it.ncm === '' && it.peso_unitario === '' ? ncmEPesoDoMaterial(achado) : {};
                return { ...it, ...ncmEPeso, ...unidadeDoCadastro, ...ipiDoMaterial };
              }));
            })
            .catch(() => {});
          return () => { vivoPre = false; };
        }
      }
      return undefined;
    }
    let vivo = true;
    setCarregando(true);
    api.get(`/compras/pedidos/${id}`)
      .then((res) => {
        if (!vivo) return;
        const p = res.data || {};
        setNumero(p.numero || '');
        setFornecedorId(p.fornecedor_id == null ? '' : String(p.fornecedor_id));
        setFornecedorGravadoId(p.fornecedor_id == null ? '' : String(p.fornecedor_id));
        // Etapa 171: a OS gravada, e a lista de OS com ela incluida (RN-171.06).
        // Etapa 192: pedido de OS digitada (sem `os_id`, com `os_texto`) abre na opção de digitar, com o texto gravado.
        const temOsTexto = p.os_id == null && p.os_texto != null && String(p.os_texto).trim() !== '';
        setOsId(p.os_id == null ? (temOsTexto ? OS_DIGITAR : '') : String(p.os_id));
        setOsTexto(temOsTexto ? String(p.os_texto) : '');
        setOsDoPedido(p.os_id == null ? null : { id: p.os_id, numero_os: p.os_numero || null });
        carregarOrdensServico(p.os_id == null ? null : p.os_id, () => vivo);
        setDataPedido((p.data_pedido || '').slice(0, 10));
        setPrevisaoEntrega((p.previsao_entrega || '').slice(0, 10));
        setStatus(p.status || 'pendente');
        setStatusGravado(p.status || null);
        setCriadoPor(p.criado_por == null ? null : p.criado_por);
        setCancelamento(p.status === 'cancelado' ? p : null);
        setRecebido(p.recebido || null);
        setSolicitacaoSetor(p.solicitacao_setor || null);
        setObservacoes(p.observacoes || '');
        // `=== 1` estrito: o contrato é NÚMERO 0|1 (o SQLite não tem boolean). Um `Boolean(p.x)`
        // aceitaria a string '0' de um contrato futuro e travaria o formulário de todo pedido.
        setSoStatus(p.teve_recebimento === 1);
        // O documento gravado (RN-39.07: "edição mostra o que está gravado").
        setCondicoes(Object.fromEntries(Object.keys(CONDICOES_VAZIAS)
          .map((k) => [k, p[k] == null ? '' : String(p[k])])));
        setEncargos(Object.fromEntries(Object.keys(ENCARGOS_VAZIOS)
          .map((k) => [k, p[k] == null ? '' : String(p[k])])));
        const itensDoServidor = p.itens || [];
        setRetratoGravado(retratoDoPedido(p.fornecedor_id, itensDoServidor,
          p.totais ? p.totais.total_geral : (p.valor_total == null ? null : p.valor_total)));
        if (p.totais) {
          setTotais({ ...TOTAIS_ZERO, ...p.totais });
          setLinhas(itensDoServidor.map((item) => ({ valor_linha: item.valor_linha, ipi_linha: item.ipi_linha })));
          pularProximoCalculoRef.current = itensDoServidor.length > 0;
        }
        setItens(itensDoServidor.map((item) => novaLinha({
          material_id: item.material_id,
          codigo: item.codigo || '',
          descricao: item.descricao || '',
          unidade: item.unidade || 'UN',
          quantidade: String(item.quantidade ?? ''),
          valor_unitario: String(item.valor_unitario ?? ''),
          ipi_percentual: item.ipi_percentual ?? 0,
          ncm: item.ncm == null ? '' : String(item.ncm),
          peso_unitario: item.peso_unitario == null ? '' : String(item.peso_unitario),
          observacao: item.observacao || '',
          // Etapa 330 (RN-330.07): a linha antiga (sem unidade de compra gravada) fica `''` — regime de antes.
          unidade_compra: unidadeDeCompraGravada(item.unidade_compra),
          peso_total: item.peso_total == null ? '' : String(item.peso_total),
          os_texto: item.os_texto == null ? '' : String(item.os_texto),
          os_texto_gravado: item.os_texto == null ? '' : String(item.os_texto),
          codigo_fornecedor: item.codigo_fornecedor || '',
          destinos: destinosDaOrigem(item.destinos),
          // Etapa 375: o gravado, para a coluna Recebido (não muda com o que se digita).
          recebido: recebidoDe(item.quantidade_recebida, item.quantidade, rotuloDaUnidade(item)),
        })));
        // O IPI padrão do pedido aberto é o que a maioria dos itens usa.
        if (itensDoServidor.length) {
          const contagem = {};
          itensDoServidor.forEach((item) => {
            const k = String(Number(item.ipi_percentual) || 0);
            contagem[k] = (contagem[k] || 0) + 1;
          });
          const maisUsado = Object.entries(contagem).sort((a, b) => b[1] - a[1])[0][0];
          setIpiPadrao(Number(maisUsado) || 0);
        }
      })
      .catch((e) => { if (vivo) setErro(mensagemDeErro(e, 'Não foi possível carregar o pedido.')); })
      .finally(() => { if (vivo) setCarregando(false); });
    return () => { vivo = false; };
    // `params` fora das dependências de propósito: a pré-carga por query é da MONTAGEM, e
    // reexecutá-la a cada troca de query apagaria o que o comprador já digitou.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, edicao]);

  /**
   * ── A CONTA É DO SERVIDOR (RN-39.05) ────────────────────────────────────────────────────────
   *
   * Qualquer mudança em item ou encargo arma um timer de 300 ms; a última tecla vence e UMA
   * chamada a `POST /compras/pedidos/calcular` sai com o pedido inteiro. O que volta (`totais` e
   * `itens[].valor_linha/ipi_linha`) é o que a tela mostra — se a chamada falhar, a tela continua
   * de pé com o último valor conhecido; o servidor decide no salvar de qualquer forma.
   *
   * Sem item nenhum e sem encargo não há o que perguntar: zeros locais (não é uma soma, é a
   * ausência de pedido) e nenhuma viagem.
   */
  useEffect(() => {
    if (pularProximoCalculoRef.current) {
      pularProximoCalculoRef.current = false;
      return undefined;
    }
    const temEncargo = Object.values(encargos).some((v) => v !== '' && v != null);
    if (itens.length === 0 && !temEncargo) {
      setTotais(TOTAIS_ZERO);
      setLinhas([]);
      return undefined;
    }
    let ativo = true;
    const timer = setTimeout(() => {
      api.post('/compras/pedidos/calcular', {
        itens: itens.map((it) => ({
          material_id: Number(it.material_id),
          quantidade: numeroOuZero(it.quantidade),
          valor_unitario: numeroOuZero(it.valor_unitario),
          ipi_percentual: numeroOuZero(it.ipi_percentual),
        })),
        total_icms_st: numeroOuZero(encargos.total_icms_st),
        valor_frete: numeroOuZero(encargos.valor_frete),
        total_desconto: numeroOuZero(encargos.total_desconto),
      })
        .then((res) => {
          if (!ativo || !res?.data?.totais) return;
          setTotais({ ...TOTAIS_ZERO, ...res.data.totais });
          setLinhas(res.data.itens || []);
        })
        .catch(() => { /* a tela continua utilizável; o servidor decide no salvar */ });
    }, DEBOUNCE_CALCULO_MS);
    return () => { ativo = false; clearTimeout(timer); };
  }, [itens, encargos]);

  const buscarMateriaisPor = useCallback(async (termo) => {
    setBuscando(true);
    setErro('');
    try {
      const res = await api.get('/compras/materiais', { params: { search: termo } });
      setMateriais(res.data || []);
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível buscar materiais.'));
    } finally {
      setBuscando(false);
    }
  }, []);
  const buscarMateriais = () => buscarMateriaisPor(termoMaterial);

  // `pedido` (Etapa 375): o item da solicitação que esta linha atende — a quantidade e o preço vêm dele.
  const linhaDoMaterial = (material, pedido = {}) => novaLinha({
    material_id: material.id,
    codigo: material.codigo || '',
    descricao: material.descricao || '',
    unidade: material.unidade || 'UN',
    quantidade: pedido.quantidade ? String(pedido.quantidade) : '1',
    valor_unitario: pedido.valor_unitario ? String(pedido.valor_unitario) : '',
    // Etapa 330 (RN-330.07): a unidade de compra nasce da unidade do material (KG → kg, M → m, o resto → pç).
    unidade_compra: unidadeDeCompraDoMaterial(material.unidade),
    // Etapa 323 (RN-323.03): o IPI do cadastro do material, quando ele tem; senao o IPI do pedido (como antes). `ipi_cadastro` so
    // mostra "do cadastro" na linha enquanto o item estiver com ele (nao vai para o servidor nem para o rascunho).
    ipi_percentual: ipiDoCadastro(material) ?? ipiPadrao,
    ipi_cadastro: ipiDoCadastro(material),
    // NCM/peso: os do cadastro, que a busca devolve desde a Etapa 192 (RN-192.09); sem eles, `''` = o servidor completa.
    // Fase 5 (X4): o cadastro de material nao limita o NCM, e o item do pedido aceita ate 10 caracteres — o NCM mais longo
    // copiado aqui fazia o salvar do pedido responder 400 "itens.0.ncm: ...". Mais longo que 10 fica `''` (o servidor
    // completa com o do cadastro, como antes da 192).
    ...ncmEPesoDoMaterial(material),
    // Etapa 312 (RN-312.03): o item novo nasce com a OS do cabeçalho (Estoque = sem OS).
    os_texto: numeroDaOsEscolhida(osId),
  });
  const adicionarMaterial = (material) => {
    setItens((atuais) => [...atuais, linhaDoMaterial(material, itemAlvo || {})]);
    if (!itemAlvo) return;
    const atendido = { ...itemAlvo, material };
    setItensSemMaterial((atuais) => atuais.filter((it) => it.id !== itemAlvo.id));
    setAvisosPreenchimento((atuais) => [...atuais, ...avisosDeUnidade([atendido])]);
    setItemAlvo(null);
  };
  const escolherMaterialPara = (it) => {
    setItemAlvo(it);
    setTermoMaterial(it.nome);
    buscarMateriaisPor(it.nome);
  };

  // Etapa 375 (B1848, B1849): a solicitação aprovada abre o pedido preenchido. Nada é gravado até o Salvar.
  const linhaRef = useRef(linhaDoMaterial);
  linhaRef.current = linhaDoMaterial;
  useEffect(() => {
    if (!solicitacaoSetorId) return undefined;
    let vivo = true;
    api.get(`/compras/solicitacoes-compra/${solicitacaoSetorId}/para-pedido`)
      .then(({ data }) => {
        if (!vivo) return;
        const comMaterial = data.itens.filter((it) => it.material);
        setSolicitacaoSetor(data.solicitacao);
        setItens(comMaterial.map((it) => linhaRef.current(it.material, it)));
        setItensSemMaterial(data.itens.filter((it) => !it.material));
        setAvisosPreenchimento(avisosDeUnidade(comMaterial));
      })
      .catch((e) => { if (vivo) setErro(mensagemDeErro(e, LITERAL_FALHA_SOLICITACAO)); });
    return () => { vivo = false; };
  }, [solicitacaoSetorId]);

  // Etapa 312 (RN-312.03): as OS que o item pode escolher — as mesmas do `<select>` do cabeçalho (a lista aberta e, na edição,
  // a OS gravada no pedido), pelo NÚMERO, que é o que o item grava. Sem número (OS apagada) não entra: não há o que gravar.
  const osDosItens = (() => {
    const lista = ordensServico.filter((os) => os.numero_os);
    if (osDoPedido && osDoPedido.numero_os && !lista.some((os) => String(os.id) === String(osDoPedido.id))) lista.push(osDoPedido);
    return lista;
  })();
  const numeroDaOsEscolhida = (valor) => {
    if (valor === '' || valor == null || valor === OS_DIGITAR) return '';
    const os = osDosItens.find((o) => String(o.id) === String(valor));
    return os ? String(os.numero_os) : '';
  };
  // Trocar a OS do cabeçalho leva junto os itens que estavam com a OS ANTERIOR do cabeçalho (ou sem OS, se ele era Estoque);
  // o item trocado à mão para outra OS (ou para "—" com o cabeçalho numa OS) fica como está.
  // `numeroNovo` (Etapa 313): a OS recem-cadastrada ainda nao esta em `ordensServico` neste render — quem a cadastrou diz o numero.
  const mudarOsDoCabecalho = (valor, numeroNovo) => {
    const anterior = numeroDaOsEscolhida(osId);
    const nova = numeroNovo === undefined ? numeroDaOsEscolhida(valor) : numeroNovo;
    setOsId(valor);
    if (anterior !== nova) {
      // Etapa 324: o item dividido não tem OS do item — a OS vai em cada destino; trocar o cabeçalho não o mexe.
      setItens((atuais) => atuais.map((it) => (it.os_texto === anterior && !estaDividido(it) ? { ...it, os_texto: nova } : it)));
    }
  };

  const alterarItem = (chave, campo, valor) => {
    setItens((atuais) => atuais.map((it) => (it.chave === chave ? { ...it, [campo]: valor } : it)));
  };
  const removerItem = (chave) => setItens((atuais) => atuais.filter((it) => it.chave !== chave));
  // Etapa 324 (RN-324.07): dividir tira a OS do item (o servidor recusa as duas juntas); desfazer volta ao item sem OS.
  const alterarDestinos = (chave, destinos) => {
    setItens((atuais) => atuais.map((it) => (it.chave === chave
      ? { ...it, destinos, os_texto: destinos.length ? '' : it.os_texto } : it)));
  };
  const algumDividido = itens.some(estaDividido);
  useEffect(() => {
    if (!algumDividido || setoresPedidosRef.current) return;
    setoresPedidosRef.current = true;
    api.get('/compras/aux/setores')
      .then((res) => setSetores(Array.isArray(res.data) ? res.data : []))
      .catch(() => toast.warn('Não foi possível carregar os departamentos — os destinos podem ser OS ou estoque geral.'));
  }, [algumDividido]);

  /** Aplica o IPI padrão a TODOS os itens — o item pode divergir depois, em "detalhes". Etapa 323 (RN-323.04): inclusive os que nasceram com o
   *  IPI do cadastro do material — clicar na ficha é um gesto explícito de "vale para todos". */
  const aplicarIpiPadrao = (v) => {
    const n = v === '' ? 0 : (Number(v) || 0);
    setIpiPadrao(n);
    setItens((atuais) => atuais.map((it) => ({ ...it, ipi_percentual: n })));
  };

  // ── Etapa 321: o que o rascunho guarda (RN-321.02). O status NÃO: o pedido novo nasce Pendente, e guardar Aprovado traria de
  // volta, para quem não aprova, o que a régua da Etapa 320 recusa. Nomes de fornecedor e OS vão junto só para o aviso, se um
  // deles tiver saído da lista até a volta.
  const dadosDoRascunho = {
    fornecedorId: textoOuVazio(fornecedorId),
    fornecedorNome: (fornecedores.find((f) => String(f.id) === String(fornecedorId)) || {}).razao_social || '',
    osId: osId === OS_DIGITAR ? '' : textoOuVazio(osId),
    osNumero: numeroDaOsEscolhida(osId),
    dataPedido,
    previsaoEntrega,
    observacoes,
    condicoes,
    encargos,
    ipiPadrao,
    itens: itens.map((it) => ({
      material_id: it.material_id, codigo: it.codigo, descricao: it.descricao, unidade: it.unidade,
      quantidade: it.quantidade, valor_unitario: it.valor_unitario, ipi_percentual: it.ipi_percentual,
      ncm: it.ncm, peso_unitario: it.peso_unitario, observacao: it.observacao, os_texto: it.os_texto,
      unidade_compra: it.unidade_compra, peso_total: it.peso_total, // Etapa 330 (RN-330.08)
      ...(estaDividido(it) ? { destinos: destinosParaGuardar(it.destinos) } : {}),
    })),
  };
  const assinaturaDoRascunho = JSON.stringify(dadosDoRascunho);
  dadosDoRascunhoRef.current = dadosDoRascunho;
  podeGuardarRascunhoRef.current = rascunhoAtivo && !rascunhoPendente && !copiaPendente && !rascunhoEncerradoRef.current;

  const guardarRascunhoAgora = useCallback(() => {
    if (!podeGuardarRascunhoRef.current) return;
    const dados = dadosDoRascunhoRef.current;
    if (rascunhoTemConteudo(dados)) gravarRascunho(usuarioId, dados);
    else apagarRascunho(usuarioId);
  }, [usuarioId]);

  // RN-321.01: 1 s depois da última mudança.
  useEffect(() => {
    if (!rascunhoAtivo || rascunhoPendente || copiaPendente) return undefined;
    const timer = setTimeout(guardarRascunhoAgora, DEBOUNCE_RASCUNHO_MS);
    return () => clearTimeout(timer);
  }, [assinaturaDoRascunho, rascunhoAtivo, rascunhoPendente, copiaPendente, guardarRascunhoAgora]);

  // A tela desmontada não grava mais nada (um timer que escapasse do `clearTimeout` gravaria o estado velho por cima de outro).
  useEffect(() => () => { podeGuardarRascunhoRef.current = false; }, []);

  // RN-321.01: fechar a aba (ou recarregar) no meio do segundo do debounce não perde a última tecla.
  useEffect(() => {
    if (!rascunhoAtivo) return undefined;
    window.addEventListener('pagehide', guardarRascunhoAgora);
    return () => window.removeEventListener('pagehide', guardarRascunhoAgora);
  }, [rascunhoAtivo, guardarRascunhoAgora]);

  /**
   * Repõe no formulário um pedido guardado no formato do rascunho (RN-321.03). O que não pode mais ser escolhido fica de fora,
   * com aviso, em vez de ficar num `<select>` que mostraria outra opção que a gravada: fornecedor inativo ou fora da lista, OS do
   * cabeçalho ou do item que não está mais aberta. Devolve os avisos.
   */
  const aplicarNoFormulario = (d) => {
    const avisos = [];
    const fid = textoOuVazio(d.fornecedorId);
    const fornecedor = fornecedores.find((f) => String(f.id) === fid);
    if (fid !== '' && (!fornecedor || fornecedorInativo(fornecedor))) {
      avisos.push(`O fornecedor ${(fornecedor && fornecedor.razao_social) || d.fornecedorNome || `#${fid}`} está inativo ou não está mais `
        + 'cadastrado e ficou de fora — escolha o fornecedor.');
      setFornecedorId('');
    } else {
      setFornecedorId(fid);
    }
    const oid = textoOuVazio(d.osId);
    const osAberta = ordensServico.find((os) => String(os.id) === oid);
    if (oid !== '' && !osAberta) {
      avisos.push(`A OS ${d.osNumero || `#${oid}`} não está mais aberta e ficou de fora — o pedido ficou em Estoque (sem OS).`);
    }
    setOsId(osAberta ? oid : '');
    setOsTexto('');
    const numerosAbertos = new Set(ordensServico.filter((os) => os.numero_os).map((os) => String(os.numero_os)));
    const itensSemOs = [];
    // Etapa 324 (RN-324.07): a divisão vem junto; se uma OS dela não está mais aberta, a divisão inteira fica de fora (tirar só
    // aquela parte deixaria a soma errada), com aviso.
    const idsAbertos = new Set(ordensServico.map((os) => String(os.id)));
    const avisosDivisao = [];
    const linhasNovas = (Array.isArray(d.itens) ? d.itens : [])
      .filter((it) => it && Number(it.material_id) > 0)
      .map((it) => {
        const os = textoOuVazio(it.os_texto).trim();
        const osOk = os === '' || numerosAbertos.has(os);
        if (!osOk) itensSemOs.push(it);
        let destinos = destinosDaOrigem(it.destinos);
        const fechada = destinos.find((x) => x.tipo === 'os' && !idsAbertos.has(String(x.os_id)));
        if (fechada) {
          avisosDivisao.push(`A divisão do item ${rotuloDoItem(it)} ficou de fora: a ${rotuloDoDestino(fechada)} não está mais aberta — `
            + 'divida de novo.');
          destinos = [];
        }
        return novaLinha({
          material_id: Number(it.material_id),
          codigo: textoOuVazio(it.codigo),
          descricao: textoOuVazio(it.descricao),
          unidade: textoOuVazio(it.unidade) || 'UN',
          quantidade: textoOuVazio(it.quantidade),
          valor_unitario: textoOuVazio(it.valor_unitario),
          ipi_percentual: Number(it.ipi_percentual) || 0,
          ncm: textoOuVazio(it.ncm),
          peso_unitario: textoOuVazio(it.peso_unitario),
          observacao: textoOuVazio(it.observacao),
          // Etapa 330 (RN-330.08): a cópia e o rascunho são pedido NOVO — a linha sem unidade de compra (de um pedido antigo) ganha a
          // do material e passa a exigir o peso.
          unidade_compra: unidadeDeCompraGravada(it.unidade_compra) || unidadeDeCompraDoMaterial(it.unidade),
          peso_total: textoOuVazio(it.peso_total),
          os_texto: osOk && destinos.length === 0 ? os : '',
          destinos,
        });
      });
    if (itensSemOs.length) {
      avisos.push(`Itens que ficaram sem OS (a OS deles não está mais aberta): ${listaDeItens(itensSemOs)}.`);
    }
    avisos.push(...avisosDivisao);
    setItens(linhasNovas);
    setDetalhesAbertos({});
    setDataPedido(textoOuVazio(d.dataPedido) || hojeISO());
    setPrevisaoEntrega(textoOuVazio(d.previsaoEntrega));
    setStatus('pendente');
    setObservacoes(textoOuVazio(d.observacoes));
    setCondicoes(Object.fromEntries(Object.keys(CONDICOES_VAZIAS).map((k) => [k, textoOuVazio((d.condicoes || {})[k])])));
    setEncargos(Object.fromEntries(Object.keys(ENCARGOS_VAZIOS).map((k) => [k, textoOuVazio((d.encargos || {})[k])])));
    setIpiPadrao(Number(d.ipiPadrao) || 0);
    return avisos;
  };

  // RN-321.03/04: os dois botões da faixa.
  const continuarRascunho = () => {
    setAvisosPreenchimento(aplicarNoFormulario(rascunhoPendente));
    setRascunhoPendente(null);
  };
  const descartarRascunho = () => {
    apagarRascunho(usuarioId);
    setRascunhoPendente(null);
  };

  // ── Etapa 322 (RN-322.01/02): a cópia. A origem chega pelo GET; a reposição espera as listas de fornecedor e de OS (é contra elas
  // que `aplicarNoFormulario` decide o que fica de fora). `aplicarRef` porque a função muda a cada render e o efeito só deve rodar
  // quando a origem e as listas chegam.
  const aplicarRef = useRef(aplicarNoFormulario);
  aplicarRef.current = aplicarNoFormulario;
  useEffect(() => {
    if (!copiarId) return undefined;
    let vivo = true;
    api.get(`/compras/pedidos/${copiarId}`)
      .then((res) => { if (vivo) setPedidoDeOrigem(res.data || {}); })
      .catch((e) => {
        if (!vivo) return;
        setErro(mensagemDeErro(e, LITERAL_FALHA_COPIA));
        setCopiaPendente(false);
      });
    return () => { vivo = false; };
  }, [copiarId]);
  useEffect(() => {
    if (!pedidoDeOrigem || !fornecedoresProntos || !osProntas) return;
    const { dados, avisos } = pedidoParaCopia(pedidoDeOrigem);
    const avisosDaReposicao = aplicarRef.current(dados);
    setAvisosPreenchimento([...avisos, ...avisosDaReposicao]);
    setNumeroDaOrigem(pedidoDeOrigem.numero || `#${pedidoDeOrigem.id || copiarId}`);
    setPedidoDeOrigem(null);
    setCopiaPendente(false);
  }, [pedidoDeOrigem, fornecedoresProntos, osProntas, copiarId]);

  const temItemSemPreco = itens.some(semPreco);
  const itensSemPreco = itens.filter(semPreco);
  const itensSemQuantidade = itens.filter(semQuantidade);
  // Etapa 330 (RN-330.07): pç ou m sem peso total.
  const itensSemPeso = itens.filter(semPeso);
  const fornecedorSel = fornecedores.find((f) => String(f.id) === String(fornecedorId)) || null;
  const ipiOpcoes = (opcoes.ipi_sugerido || []).map((v) => ({ valor: v, curto: ipiRotulo(v) }));

  // Etapa 78 (RN-78.06): o documento que a GMP emite ao fornecedor, do pedido GRAVADO (`id`). O
  // que está na tela e ainda não foi salvo não entra — por isso só existe em edição, e inclusive
  // no modo "só status" (o pedido recebido continua sendo um pedido a imprimir). O botão é
  // `type="button"` porque mora DENTRO do `<form>`: sem isso o clique seria um submit.
  const handleDocumento = async () => {
    if (!edicao || baixandoDocumento) return;
    setBaixandoDocumento(true);
    try {
      await baixarDocumentoPedido(api, { id, numero });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBaixandoDocumento(false);
    }
  };

  // Etapa 329 (RN-329.05): o que a tela já mudou que faz o pedido aprovado voltar para aprovação. O total só conta depois que o servidor
  // o devolveu (`TOTAIS_ZERO` é o "ainda não sei"). Status escolhido fora de "aprovado ou depois" = decisão explícita, sem aviso.
  const motivosDaVoltaNaTela = useMemo(() => {
    if (!edicao || soStatus || !retratoGravado) return [];
    if (!STATUS_APROVADO_OU_DEPOIS.includes(statusGravado) || !STATUS_APROVADO_OU_DEPOIS.includes(status)) return [];
    return motivosDaVolta(retratoGravado,
      retratoDoPedido(fornecedorId, itens, totais === TOTAIS_ZERO ? null : totais.total_geral));
  }, [edicao, soStatus, retratoGravado, statusGravado, status, fornecedorId, itens, totais]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');

    // ── Etapa 39, F4: pedido JÁ RECEBIDO — o "Salvar pedido" é um PATCH de status ─────────────
    //
    // Sai ANTES da recusa de "sem item" e antes de montar o payload, e essa ordem é a regra: o
    // corpo do `PUT` não serve aqui (ele traz `itens`, e mandá-los para uma porta que promete
    // só-status seria a mentira que o `strip` do Zod conserta no servidor). O que este ramo manda
    // é `{ status }` e nada mais.
    if (edicao && soStatus) {
      setSalvando(true);
      try {
        await api.patch(`/compras/pedidos/${id}/status`, { status });
        toast.success(LITERAL_STATUS_ATUALIZADO);
        navigate('/compras/pedidos');
      } catch (err) {
        setErro(mensagemDeErro(err, 'Não foi possível atualizar o status do pedido.'));
      } finally {
        setSalvando(false);
      }
      return;
    }

    // A ÚNICA recusa local, e a literal é a do servidor (`inclua ao menos um item no pedido de
    // compra`, com a inicial maiúscula da frase de tela). Vale a pena ser local porque um pedido
    // sem linha é o defeito que a Fase 0 mediu em produção: cabeça gravada, item nenhum.
    if (itens.length === 0) {
      setErro(LITERAL_SEM_ITEM);
      return;
    }
    // Etapa 316 (RN-316.02): quantidade vazia, zero ou negativa é recusada AQUI, com os códigos — o servidor recusaria com
    // `itens.N.quantidade`, que não diz qual material. Não chama o servidor.
    if (itensSemQuantidade.length > 0) {
      setErro(`${LITERAL_ITENS_SEM_QTD}${listaDeItens(itensSemQuantidade)}${LITERAL_QTD_MAIOR_QUE_ZERO}`);
      return;
    }
    // Etapa 330 (RN-330.07): item em pç ou m sem peso total é recusado AQUI, com a literal do servidor (que nomeia os itens).
    if (itensSemPeso.length > 0) {
      setErro(`${LITERAL_ITENS_SEM_PESO}${listaDeItens(itensSemPeso)}${LITERAL_INFORME_O_PESO}`);
      return;
    }
    // Etapa 324 (RN-324.02/07): a divisão errada é recusada AQUI, com a literal do servidor (que diz qual item). Não chama o servidor.
    const problemaDivisao = itens.map((it) => problemaDaDivisao(it, rotuloDoItem(it))).find(Boolean);
    if (problemaDivisao) {
      setErro(problemaDivisao);
      return;
    }
    const payload = {
      fornecedor_id: Number(fornecedorId),
      os_id: osIdParaPayload(osId),
      os_texto: osTextoParaPayload(osId, osTexto),
      data_pedido: dataPedido,
      previsao_entrega: previsaoEntrega,
      status,
      observacoes,
      ...condicoes,
      total_icms_st: numeroOuZero(encargos.total_icms_st),
      valor_frete: numeroOuZero(encargos.valor_frete),
      total_desconto: numeroOuZero(encargos.total_desconto),
      itens: itens.map((it) => ({
        material_id: Number(it.material_id),
        quantidade: Number(it.quantidade),
        valor_unitario: Number(it.valor_unitario) || 0,
        ipi_percentual: numeroOuZero(it.ipi_percentual),
        ncm: String(it.ncm || '').trim(),
        peso_unitario: pesoParaPayload(it.peso_unitario),
        // Etapa 330 (RN-330.07): a unidade de compra (`null` = linha antiga) e o peso total; em kg o peso é a quantidade.
        unidade_compra: it.unidade_compra || null,
        peso_total: it.unidade_compra === 'kg' ? Number(it.quantidade) : pesoParaPayload(it.peso_total),
        observacao: it.observacao || '',
        // Etapa 193 (RN-193.07): sempre presente — o `PUT` substitui as linhas, entao a OS do item vai e volta com elas.
        os_texto: estaDividido(it) ? null : osDoItemParaPayload(it.os_texto),
        // Etapa 324 (RN-324.03): só no item dividido — o `PUT` substitui as linhas, e a linha sem a chave nasce sem destinos (desfazer
        // a divisão e salvar apaga os destinos gravados).
        ...(estaDividido(it) ? { destinos: destinosParaPayload(it.destinos) } : {}),
      })),
    };
    // Só na criação, e só quando veio pela Reposição: o `PUT` do servidor IGNORA `solicitacao_id`
    // de propósito (vincular solicitação é ato da criação, e é lá que vive o gate de
    // `gerenciar_reposicao`), então mandá-lo na edição só daria ruído.
    if (!edicao && solicitacaoId) payload.solicitacao_id = Number(solicitacaoId);
    if (solicitacaoSetorId) payload.solicitacao_setor_id = Number(solicitacaoSetorId);

    setSalvando(true);
    try {
      if (edicao) {
        const res = await api.put(`/compras/pedidos/${id}`, payload);
        // Etapa 329 (RN-329.04/05): o servidor diz se o pedido voltou para aprovação.
        toast.success(res?.data?.voltou_para_aprovacao ? LITERAL_VOLTOU_PARA_APROVACAO : 'Pedido de compra atualizado');
      } else {
        const res = await api.post('/compras/pedidos', payload);
        // Etapa 321 (RN-321.04): o pedido foi para o servidor — o rascunho acabou. A trava vem antes do apagar, para o timer do
        // debounce que ainda estiver armado não regravá-lo.
        rascunhoEncerradoRef.current = true;
        podeGuardarRascunhoRef.current = false;
        apagarRascunho(usuarioId);
        toast.success(`Pedido ${res.data?.numero || ''} criado`.trim());
        if (res.data?.vinculo_solicitacao === 'falhou') {
          toast.warn('O pedido foi criado, mas a solicitação não pôde ser vinculada.');
        }
      }
      navigate('/compras/pedidos');
    } catch (e) {
      setErro(mensagemDeErro(e, 'Não foi possível salvar o pedido de compra.'));
    } finally {
      setSalvando(false);
    }
  };

  /**
   * Importação por planilha — o precedente MEDIDO desta base: o NAVEGADOR lê o `.xlsx` (`XLSX.read`,
   * igual a `ItensFornecedor.js`) e o servidor recebe **JSON**. Nenhum upload de binário, nenhum
   * multer novo.
   *
   * `sheet_to_json` (e não `aoa_to_sheet` invertido) porque a porta
   * `POST /api/compras/pedidos/importar` espera **objetos** com o cabeçalho da planilha como chave,
   * em qualquer grafia — quem normaliza as chaves e escolhe os candidatos é o servidor
   * (`planilhaCompras.js`). `defval: ''` mantém a célula vazia como chave presente, senão uma
   * coluna em branco na primeira linha mudaria o formato do objeto linha a linha.
   */
  const handleImportar = (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    const input = e.target;
    setImportando(true);
    setErro('');
    setResultadoImportacao(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      let linhasPlanilha;
      try {
        const wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        linhasPlanilha = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      } catch (err) {
        setErro('Erro ao ler arquivo. Use Excel (.xlsx, .xls) ou CSV.');
        setImportando(false);
        input.value = '';
        return;
      }
      if (!linhasPlanilha.length) {
        setErro('A planilha não tem nenhuma linha de dados.');
        setImportando(false);
        input.value = '';
        return;
      }
      api.post('/compras/pedidos/importar', { linhas: linhasPlanilha })
        .then((res) => {
          setResultadoImportacao(res.data || {});
          const criados = (res.data?.pedidos || []).length;
          // O 201 pode ser um FRACASSO TOTAL (ver `LITERAL_NADA_IMPORTADO`): quando nada entrou, a
          // tela diz isso, e em vermelho.
          if (criados === 0) toast.error(LITERAL_NADA_IMPORTADO);
          else toast.success(`${criados} pedido(s) importado(s)`);
        })
        .catch((err) => {
          setErro(mensagemDeErro(err, 'Não foi possível importar a planilha.'));
        })
        .finally(() => { setImportando(false); input.value = ''; });
    };
    reader.readAsArrayBuffer(arquivo);
  };

  return (
    <div className="compras pedido-form">
      <div className="page-header">
        <div>
          <Link to="/compras/pedidos" className="btn-secondary" style={{ marginBottom: 8, display: 'inline-flex' }}>
            <FiArrowLeft /> Voltar para pedidos
          </Link>
          <h1>{edicao ? 'Editar pedido de compra' : 'Novo pedido de compra'}</h1>
          {edicao ? (
            <p>Pedido <strong>{numero || `#${id}`}</strong> — o número não é editável.</p>
          ) : (
            <p>O número do pedido é gerado pelo sistema.</p>
          )}
          {solicitacaoSetor && (
            <p data-testid="pedido-da-solicitacao" role="note" style={{ color: '#1f618d', fontWeight: 600 }}>
              {edicao ? `Pedido gerado da solicitação #${solicitacaoSetor.id} (${solicitacaoSetor.setor}).`
                : `Itens da solicitação #${solicitacaoSetor.id} (${solicitacaoSetor.setor}): escolha o fornecedor, confira e clique em Salvar pedido — nada foi gravado ainda.`}
            </p>
          )}
          {recebido && recebido.itens > 0 && <p data-testid="pedido-recebido">Recebido: <strong>{textoDoRecebido(recebido)}</strong></p>}
          {/* Etapa 322 (RN-322.02): de onde veio a cópia, e que ela ainda não foi gravada. */}
          {copiarId && copiaPendente && <p data-testid="carregando-copia">Copiando o pedido…</p>}
          {numeroDaOrigem && (
            <p data-testid="aviso-copia" role="note" style={{ color: '#1f618d', fontWeight: 600 }}>{literalCopia(numeroDaOrigem)}</p>
          )}
        </div>
        {!edicao && (
          <div className="header-actions">
            <label className="btn-secondary" style={{ cursor: importando ? 'wait' : 'pointer' }}>
              <FiUpload /> {importando ? 'Importando...' : 'Importar planilha'}
              <input
                data-testid="importar-planilha"
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportar}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        )}
      </div>

      {erro && (
        <div
          role="alert"
          style={{
            background: 'rgba(231, 76, 60, 0.12)', color: '#c0392b', border: '1px solid #e74c3c',
            borderRadius: 8, padding: '10px 14px', marginBottom: 16,
          }}
        >
          {erro}
        </div>
      )}

      {resultadoImportacao && (() => {
        const pedidosCriados = resultadoImportacao.pedidos || [];
        const ignorados = resultadoImportacao.ignorados || [];
        const avisos = resultadoImportacao.avisos || [];
        // Nada criado = fracasso, e a caixa tem de PARECER um fracasso: o verde num "0 pedidos
        // criados" é o que fazia o operador ir embora achando que a carga funcionou.
        const nadaCriado = pedidosCriados.length === 0;
        return (
          <div
            data-testid="resultado-importacao"
            style={{
              background: nadaCriado ? 'rgba(231, 76, 60, 0.10)' : 'rgba(46, 204, 113, 0.10)',
              border: `1px solid ${nadaCriado ? '#e74c3c' : '#2ecc71'}`,
              borderRadius: 8, padding: '10px 14px', marginBottom: 16,
            }}
          >
            <strong>{nadaCriado ? LITERAL_NADA_IMPORTADO : 'Importação concluída'}</strong>
            <p>
              {pedidosCriados.length} pedidos criados,{' '}
              {resultadoImportacao.itens || 0} itens.
            </p>
            <ul>
              {pedidosCriados.map((p) => (
                <li key={p.id}>{p.numero} — {p.itens} itens</li>
              ))}
            </ul>
            {ignorados.length > 0 ? (
              <>
                <strong>Linhas ignoradas</strong>
                <ul data-testid="ignorados-lista">
                  {ignorados.slice(0, TETO_LISTA).map((ig, i) => (
                    <li key={`${ig.linha}-${i}`}>Linha {ig.linha}: {ig.motivo}</li>
                  ))}
                </ul>
                {ignorados.length > TETO_LISTA && (
                  <p data-testid="ignorados-restantes">{literalRestantes(ignorados.length - TETO_LISTA)}</p>
                )}
              </>
            ) : (
              <p>Nenhuma linha ignorada.</p>
            )}
            {/* `avisos` (F3) é IRMÃO de `ignorados`, não substituto: a linha ENTROU no pedido e só
                o campo ficou em branco — por isso a lista é outra, com o nome do campo. */}
            {avisos.length > 0 && (
              <>
                <strong>Linhas importadas com aviso</strong>
                <ul data-testid="avisos-lista">
                  {avisos.slice(0, TETO_LISTA).map((av, i) => (
                    <li key={`${av.linha}-${av.campo}-${i}`}>Linha {av.linha} ({av.campo}): {av.motivo}</li>
                  ))}
                </ul>
                {avisos.length > TETO_LISTA && (
                  <p data-testid="avisos-restantes">{literalRestantes(avisos.length - TETO_LISTA)}</p>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* Etapa 321 (RN-321.03): a faixa do rascunho — pergunta, não repõe sozinha. */}
      {rascunhoPendente && (
        <div
          data-testid="aviso-rascunho"
          role="note"
          style={{
            background: 'rgba(52, 152, 219, 0.10)', border: '1px solid #3498db', borderRadius: 8,
            padding: '10px 14px', marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center',
          }}
        >
          <span style={{ flex: '1 1 260px' }}>
            <strong>{literalRascunho(rascunhoPendente.salvo_em)}</strong>
            <br />
            <small>{LITERAL_RASCUNHO_AJUDA}</small>
          </span>
          <button type="button" className="btn-premium" data-testid="rascunho-continuar" onClick={continuarRascunho}>
            Continuar rascunho
          </button>
          <button type="button" className="btn-secondary" data-testid="rascunho-descartar" onClick={descartarRascunho}>
            Descartar rascunho
          </button>
        </div>
      )}
      {avisosPreenchimento.length > 0 && (
        <div data-testid="avisos-preenchimento" role="note" style={{ color: '#b9770e', marginBottom: 16 }}>
          <ul style={{ margin: 0 }}>
            {avisosPreenchimento.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </div>
      )}

      {carregando ? (
        <div className="loading"><p>Carregando pedido...</p></div>
      ) : (
        <form data-testid="form-pedido-compra" onSubmit={handleSubmit} className="module-content">
          {/* `role="alert"` como as demais mensagens desta tela: o comprador precisa saber POR QUE
              os campos estão travados antes de tentar mexer neles. */}
          {cancelamento && (
            <p data-testid="aviso-cancelado" role="note" style={{ color: '#c0392b', fontWeight: 600 }}>
              {textoDoCancelamento(cancelamento)}
            </p>
          )}
          {statusGravado === 'rejeitado' && (
            <p data-testid="aviso-rejeitado" role="note" style={{ color: '#c0392b', fontWeight: 600 }}>
              {LITERAL_PEDIDO_REJEITADO}
            </p>
          )}
          {/* Etapa 329 (RN-329.05): avisa ANTES de salvar; quem decide é o servidor. */}
          {edicao && !soStatus && statusGravado === 'aprovado' && (
            <p data-testid="aviso-aprovado" role="note" style={{ color: '#1e6b3a', fontWeight: 600 }}>
              {LITERAL_AVISO_APROVADO}
            </p>
          )}
          {motivosDaVoltaNaTela.length > 0 && (
            <p data-testid="aviso-volta-aprovacao" role="note" style={{ color: '#b9770e', fontWeight: 600 }}>
              {textoDaVolta(motivosDaVoltaNaTela)}
            </p>
          )}
          {soStatus && (
            <p data-testid="aviso-so-status" role="alert" style={{ color: '#b9770e' }}>
              {LITERAL_SO_STATUS}
            </p>
          )}

          {/* ── 1. o pedido ───────────────────────────────────────────────────────────────── */}
          <section className="pedido-form-bloco">
            <h2>1. Pedido</h2>
            <div className="filters" style={{ flexWrap: 'wrap', gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Fornecedor
                <select
                  data-testid="pedido-fornecedor"
                  value={fornecedorId}
                  onChange={(ev) => setFornecedorId(ev.target.value)}
                  disabled={soStatus}
                  className="filter-select"
                >
                  <option value="">Selecione o fornecedor</option>
                  {fornecedoresParaEscolha(fornecedores, fornecedorGravadoId).map((f) => (
                    <option key={f.id} value={f.id}>{rotuloDoFornecedor(f)}</option>
                  ))}
                </select>
              </label>
              {fornecedorInativo(fornecedorSel) && (
                <p data-testid="aviso-fornecedor-inativo" role="note" style={{ color: '#b9770e', flexBasis: '100%', margin: 0 }}>
                  {AVISO_FORNECEDOR_INATIVO_PEDIDO}
                </p>
              )}
              {podeCadastrarFornecedor && (
                <button
                  type="button"
                  className="btn-novo-fornecedor"
                  data-testid="pedido-novo-fornecedor"
                  title="Cadastrar um fornecedor sem sair do pedido (atalho: F2)"
                  onClick={() => setNovoFornecedorAberto(true)}
                >
                  + Novo fornecedor <kbd>F2</kbd>
                </button>
              )}
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                OS
                <select
                  data-testid="pedido-os"
                  value={osId}
                  onChange={(ev) => mudarOsDoCabecalho(ev.target.value)}
                  disabled={soStatus}
                  className="filter-select"
                >
                  <option value="">Estoque (sem OS)</option>
                  {osTexto && <option value={OS_DIGITAR}>{`OS digitada (antiga): ${osTexto}`}</option>}
                  {ordensServico.map((os) => (
                    <option key={os.id} value={os.id}>{rotuloDaOs(os)}</option>
                  ))}
                  {osDoPedido && !ordensServico.some((os) => String(os.id) === String(osDoPedido.id)) && (
                    <option value={osDoPedido.id}>{rotuloDaOs(osDoPedido)}</option>
                  )}
                </select>
              </label>
              {podeCadastrarFornecedor && (
                <button
                  type="button"
                  className="btn-novo-fornecedor"
                  data-testid="pedido-nova-os"
                  title="Cadastrar uma OS sem sair do pedido"
                  onClick={() => setNovaOsAberta(true)}
                >
                  + Nova OS
                </button>
              )}
              {osId === OS_DIGITAR && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  OS digitada (antiga)
                  <input
                    data-testid="pedido-os-texto"
                    className="pedido-form-input"
                    value={osTexto}
                    readOnly
                    disabled
                    title="OS digitada em pedido antigo — só leitura. Para mudar, escolha uma OS cadastrada ou Estoque."
                  />
                </label>
              )}
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Data do pedido
                <input
                  data-testid="pedido-data"
                  type="date"
                  value={dataPedido}
                  onChange={(ev) => setDataPedido(ev.target.value)}
                  disabled={soStatus}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Previsão de entrega
                <input
                  data-testid="pedido-previsao"
                  type="date"
                  value={previsaoEntrega}
                  onChange={(ev) => setPrevisaoEntrega(ev.target.value)}
                  disabled={soStatus}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                Status
                <select
                  data-testid="pedido-status"
                  value={status}
                  onChange={(ev) => setStatus(ev.target.value)}
                  className="filter-select"
                >
                  {STATUS.filter((s) => (s.valor !== 'cancelado' || cancelamento)
                    && (podeAprovar !== false || !STATUS_DA_APROVACAO.includes(s.valor) || s.valor === statusGravado)
                    && (s.valor !== 'aprovado' || !criouEsteNaoAprova))
                    .map((s) => <option key={s.valor} value={s.valor}>{s.label}</option>)}
                </select>
                {podeAprovar === false && (
                  <small data-testid="aviso-so-quem-aprova" style={{ color: '#666', maxWidth: 260 }}>{LITERAL_SO_QUEM_APROVA_TELA}</small>
                )}
                {podeAprovar !== false && criouEsteNaoAprova && (
                  <small data-testid="aviso-criou-nao-aprova" style={{ color: '#666', maxWidth: 260 }}>{LITERAL_CRIOU_NAO_APROVA}</small>
                )}
              </label>
            </div>

            <label style={{ display: 'block', margin: '12px 0 0' }}>
              Observações
              <textarea
                data-testid="pedido-observacoes"
                value={observacoes}
                onChange={(ev) => setObservacoes(ev.target.value)}
                disabled={soStatus}
                rows={2}
                style={{ width: '100%' }}
              />
            </label>
          </section>

          {/* ── 2. os itens ───────────────────────────────────────────────────────────────── */}
          <section className="pedido-form-bloco">
            <h2>2. Itens do pedido{itens.length > 0 ? ` (${itens.length})` : ''}</h2>
            <div className="filters" style={{ gap: 8 }}>
              <div className="search-box">
                <FiSearch />
                <input
                  data-testid="busca-material"
                  type="text"
                  disabled={soStatus}
                  placeholder="Buscar material por código ou descrição..."
                  value={termoMaterial}
                  onChange={(ev) => setTermoMaterial(ev.target.value)}
                  onKeyDown={(ev) => {
                    // Enter no campo busca, e NÃO submete o pedido: um `type="submit"` implícito aqui
                    // gravaria o pedido no primeiro Enter da busca de material.
                    if (ev.key === 'Enter') { ev.preventDefault(); buscarMateriais(); }
                  }}
                />
              </div>
              {/* A busca é ato do usuário, não da digitação: a porta tem LIMIT 50 e um GET por tecla
                  seria uma consulta por caractere. */}
              <button
                data-testid="botao-buscar-material"
                type="button"
                className="btn-secondary"
                onClick={buscarMateriais}
                disabled={buscando || soStatus}
              >
                <FiSearch /> {buscando ? 'Buscando...' : 'Buscar material'}
              </button>
              {podeCadastrarFornecedor && podeCriarMaterial !== false && (
                <button
                  type="button"
                  className="btn-novo-fornecedor"
                  data-testid="pedido-novo-material"
                  title="Cadastrar um material sem sair do pedido"
                  onClick={() => setNovoMaterialAberto(true)}
                >
                  + Novo material
                </button>
              )}
            </div>

            {itensSemMaterial.length > 0 && (
              <div data-testid="itens-sem-material" role="note" style={{ background: 'rgba(241, 196, 15, 0.12)', border: '1px solid #f1c40f', borderRadius: 8, padding: '10px 14px', margin: '8px 0' }}>
                <strong>Itens da solicitação que ainda não estão no pedido</strong>
                <p style={{ margin: '4px 0 8px' }}>Eles não têm um material com o mesmo nome no cadastro. Escolha o material de cada um; o que ficar nesta lista não entra no pedido.</p>
                {itensSemMaterial.map((it) => (
                  <div key={it.id} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, fontWeight: itemAlvo && itemAlvo.id === it.id ? 700 : 400 }}>
                    <span style={{ flex: 1 }}>{`${it.nome} — ${quantidadePedida(it)}`}</span>
                    <button type="button" className="btn-secondary" data-testid={`escolher-material-${it.id}`} onClick={() => escolherMaterialPara(it)}>Escolher material</button>
                  </div>
                ))}
                {itemAlvo && (
                  <p data-testid="item-alvo" style={{ margin: '4px 0 0' }}>{`Clique no + do material que atende "${itemAlvo.nome}" na lista abaixo. Se ele não aparecer, busque por outro nome.`}</p>
                )}
              </div>
            )}

            {materiais.length > 0 && (
              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr><th>Código</th><th>Descrição</th><th>Unidade</th><th>Ações</th></tr>
                  </thead>
                  <tbody>
                    {materiais.map((m) => (
                      <tr key={m.id}>
                        <td>{m.codigo}</td>
                        <td>{m.descricao}</td>
                        <td>{m.unidade}</td>
                        <td>
                          <button
                            data-testid={`adicionar-material-${m.id}`}
                            type="button"
                            disabled={soStatus}
                            className="btn-icon"
                            title="Adicionar ao pedido"
                            onClick={() => adicionarMaterial(m)}
                          >
                            <FiPlus />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* O IPI é do pedido, não do item: era o campo que mais se repetia em pedidos longos. */}
            <Chips
              campo="ipi_padrao"
              label="IPI dos itens"
              ajuda="vale para todos; dá para mudar item a item em “detalhes”"
              opcoes={ipiOpcoes}
              valor={ipiPadrao}
              onChange={aplicarIpiPadrao}
              permitirOutro
              tipoOutro="number"
              sufixoOutro="%"
              disabled={soStatus}
            />

            <div className="table-container">
              <table className="data-table pedido-form-itens">
                <thead>
                  <tr>
                    <th>Código</th><th>Descrição</th><th title="Unidade em que se compra: a quantidade e o preço são nela">Unidade de compra</th>
                    <th>Quantidade</th>{edicao && <th title="Quanto já chegou do que está gravado no pedido">Recebido</th>}<th>Valor unitário</th><th title="Peso do item inteiro, em kg (em kg é a própria quantidade)">Peso total (kg)</th><th>Subtotal</th><th title="OS que justifica a compra deste item (opcional)">OS</th><th>Detalhes</th><th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {itens.length === 0 ? (
                    <tr><td colSpan={edicao ? 11 : 10} className="no-data">Nenhum item adicionado</td></tr>
                  ) : itens.map((it, idx) => {
                    const aberto = Boolean(detalhesAbertos[it.chave]);
                    const linha = linhas[idx];
                    return (
                      <React.Fragment key={it.chave}>
                        <tr>
                          <CelulaCodigo item={it} codigos={codigosDoFornecedor} />
                          <td>{it.descricao || '-'}</td>
                          <td>
                            {/* Etapa 330 (RN-330.07): kg, pç ou m; a linha antiga (sem unidade de compra) mostra a unidade de antes. */}
                            <select
                              data-testid={`unidade-compra-item-${it.material_id}`}
                              className="pedido-form-input"
                              disabled={soStatus}
                              value={it.unidade_compra}
                              onChange={(ev) => alterarItem(it.chave, 'unidade_compra', ev.target.value)}
                            >
                              {it.unidade_compra === '' && <option value="">{`${it.unidade} (antiga)`}</option>}
                              {UNIDADES_DE_COMPRA.map((u) => <option key={u.valor} value={u.valor}>{u.rotulo}</option>)}
                            </select>
                          </td>
                          <td>
                            <input
                              data-testid={`qtd-item-${it.material_id}`}
                              type="number"
                              aria-invalid={!soStatus && semQuantidade(it)}
                              className={!soStatus && semQuantidade(it) ? 'pedido-form-falta' : undefined}
                              disabled={soStatus}
                              min="0"
                              step="any"
                              value={it.quantidade}
                              onChange={(ev) => alterarItem(it.chave, 'quantidade', ev.target.value)}
                              style={{ width: 90 }}
                            />
                          </td>
                          {edicao && <td data-testid={`recebido-item-${it.material_id}`}>{it.recebido || '—'}</td>}
                          <td>
                            <input
                              data-testid={`valor-item-${it.material_id}`}
                              type="number"
                              className={!soStatus && semPreco(it) ? 'pedido-form-falta-preco' : undefined}
                              disabled={soStatus}
                              min="0"
                              step="any"
                              value={it.valor_unitario}
                              onChange={(ev) => alterarItem(it.chave, 'valor_unitario', ev.target.value)}
                              style={{ width: 110 }}
                            />
                            <UltimoPreco
                              item={it}
                              precos={ultimosPrecos}
                              travado={soStatus}
                              onUsar={(v) => alterarItem(it.chave, 'valor_unitario', v)}
                            />
                          </td>
                          <td>
                            {/* Etapa 330 (RN-330.07): em kg o peso é a quantidade (preenchido e travado); em pç ou m é obrigatório; na linha
                                antiga, opcional. */}
                            <input
                              data-testid={`peso-total-item-${it.material_id}`}
                              type="number"
                              aria-invalid={!soStatus && semPeso(it)}
                              className={!soStatus && semPeso(it) ? 'pedido-form-falta' : undefined}
                              disabled={soStatus || it.unidade_compra === 'kg'}
                              min="0"
                              step="any"
                              placeholder={it.unidade_compra === '' ? 'opcional' : 'kg'}
                              title={it.unidade_compra === 'kg' ? 'Em kg o peso é a própria quantidade' : undefined}
                              value={pesoTotalDaLinha(it)}
                              onChange={(ev) => alterarItem(it.chave, 'peso_total', ev.target.value)}
                              style={{ width: 90 }}
                            />
                          </td>
                          {/* O subtotal é o `valor_linha` do SERVIDOR; antes da primeira resposta
                              a célula fica em "—", e não em qtd × unitário. */}
                          <td data-testid={`subtotal-item-${it.material_id}`} className="pedido-form-subtotal">
                            {linha && linha.valor_linha != null ? formatCurrency(linha.valor_linha) : '—'}
                          </td>
                          <td>
                            {/* Etapa 324 (RN-324.07): o item dividido não tem a OS do item — a coluna diz "dividido", e os destinos
                                ficam em "detalhes". */}
                            {estaDividido(it) ? (
                              <button
                                type="button"
                                data-testid={`dividido-item-${it.material_id}`}
                                className="pedido-form-dividido"
                                title={it.destinos.map((d) => `${rotuloDoDestino(d)}: ${formatarQtd(d.quantidade)}`).join('; ')}
                                onClick={() => setDetalhesAbertos((d) => ({ ...d, [it.chave]: true }))}
                              >
                                {`dividido (${it.destinos.length})`}
                              </button>
                            ) : (
                            /* Etapa 193 (RN-193.07): a OS do item — só justifica a compra (não reserva nada). Etapa 312
                                (RN-312.03): só entre as OS cadastradas (as do cabeçalho); o texto digitado antes da 312
                                aparece como opção só do item que já o tinha. */
                            <select
                              data-testid={`os-item-${it.material_id}`}
                              className="filter-select"
                              disabled={soStatus}
                              aria-label={`OS do item ${it.codigo || it.descricao || ''}`.trim()}
                              value={it.os_texto}
                              onChange={(ev) => alterarItem(it.chave, 'os_texto', ev.target.value)}
                              style={{ width: 140 }}
                            >
                              <option value="">—</option>
                              {it.os_texto_gravado && !osDosItens.some((os) => String(os.numero_os) === it.os_texto_gravado) && (
                                <option value={it.os_texto_gravado}>{`OS digitada (antiga): ${it.os_texto_gravado}`}</option>
                              )}
                              {osDosItens.map((os) => (
                                <option key={os.id} value={String(os.numero_os)}>{rotuloDaOs(os)}</option>
                              ))}
                            </select>
                            )}
                          </td>
                          <td>
                            {/* O IPI do item fica VISÍVEL na linha fechada: se ficasse só dentro de
                                "detalhes", ninguém repararia que um item entre cinquenta saiu com
                                outra alíquota. */}
                            <button
                              data-testid={`detalhes-item-${it.material_id}`}
                              type="button"
                              className="pedido-form-detalhes"
                              title="IPI, NCM, peso e observação deste item"
                              aria-expanded={aberto}
                              onClick={() => setDetalhesAbertos((d) => ({ ...d, [it.chave]: !d[it.chave] }))}
                            >
                              {aberto ? <FiChevronUp /> : <FiChevronDown />}
                              <em className={Number(it.ipi_percentual) !== Number(ipiPadrao) ? 'pedido-form-ipi-diverge' : ''}>
                                IPI {ipiRotulo(it.ipi_percentual)}
                                {it.ipi_cadastro != null && Number(it.ipi_percentual) === Number(it.ipi_cadastro) && (
                                  <small data-testid={`ipi-do-cadastro-${it.material_id}`} className="pedido-form-ipi-cadastro"> do cadastro</small>
                                )}
                              </em>
                            </button>
                          </td>
                          <td>
                            <button
                              data-testid={`remover-item-${it.material_id}`}
                              type="button"
                              disabled={soStatus}
                              className="btn-icon btn-danger"
                              title="Remover item"
                              onClick={() => removerItem(it.chave)}
                            >
                              <FiTrash2 />
                            </button>
                          </td>
                        </tr>
                        {aberto && (
                          <tr className="pedido-form-item-extra">
                            <td colSpan={edicao ? 11 : 10}>
                              <Chips
                                campo={`ipi-${it.material_id}`}
                                label="IPI deste item"
                                ajuda="em %"
                                opcoes={ipiOpcoes}
                                valor={it.ipi_percentual}
                                onChange={(v) => alterarItem(it.chave, 'ipi_percentual', v === '' ? 0 : v)}
                                permitirOutro
                                tipoOutro="number"
                                sufixoOutro="%"
                                disabled={soStatus}
                              />
                              <div className="pedido-form-livres">
                                <label>
                                  <span>NCM</span>
                                  <input
                                    data-testid={`ncm-item-${it.material_id}`}
                                    className="pedido-form-input"
                                    disabled={soStatus}
                                    placeholder="o do cadastro do material"
                                    value={it.ncm}
                                    onChange={(ev) => alterarItem(it.chave, 'ncm', ev.target.value)}
                                  />
                                </label>
                                <label>
                                  <span>Peso unitário (kg)</span>
                                  <input
                                    data-testid={`peso-item-${it.material_id}`}
                                    className="pedido-form-input"
                                    type="number"
                                    min="0"
                                    step="any"
                                    disabled={soStatus}
                                    placeholder="o do cadastro do material"
                                    value={it.peso_unitario}
                                    onChange={(ev) => alterarItem(it.chave, 'peso_unitario', ev.target.value)}
                                  />
                                </label>
                                <label className="pedido-form-livre-full">
                                  <span>Observação do item</span>
                                  <input
                                    data-testid={`obs-item-${it.material_id}`}
                                    className="pedido-form-input"
                                    disabled={soStatus}
                                    value={it.observacao}
                                    onChange={(ev) => alterarItem(it.chave, 'observacao', ev.target.value)}
                                  />
                                </label>
                              </div>
                              {/* Etapa 324 (RN-324.07): dividir o item entre OS, departamento e estoque geral. */}
                              <EditorDeDivisao
                                item={it}
                                osDisponiveis={osDosItens}
                                setores={setores}
                                disabled={soStatus}
                                osDoItem={osDosItens.find((os) => it.os_texto !== '' && String(os.numero_os) === it.os_texto) || null}
                                onChange={(destinos) => alterarDestinos(it.chave, destinos)}
                              />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* O aviso do preço 0 — medido na Fase 2: o recebimento da Etapa 37 herda o preço da
                linha do pedido e só manda `custo_unitario` para o motor quando `> 0`. Preço 0 no
                pedido = custo médio NÃO alimentado. O pedido sem preço continua aceito (é decisão);
                o que não pode é o comprador não saber o que está deixando de acontecer. */}
            {temItemSemPreco && itens.length > 0 && (
              <p style={{ color: '#b9770e' }}>{LITERAL_AVISO_PRECO}</p>
            )}
            {/* Etapa 316 (RN-316.01/03): QUAIS itens — antes de salvar. Quantidade é recusa no salvar; preço só avisa. */}
            {!soStatus && itensSemQuantidade.length > 0 && (
              <p data-testid="aviso-itens-sem-quantidade" style={{ color: '#c0392b' }}>
                {`${LITERAL_ITENS_SEM_QTD}${listaDeItens(itensSemQuantidade)}${LITERAL_QTD_MAIOR_QUE_ZERO}`}
              </p>
            )}
            {/* Etapa 330 (RN-330.07): pç ou m sem peso total — recusa no salvar, avisada antes. */}
            {!soStatus && itensSemPeso.length > 0 && (
              <p data-testid="aviso-itens-sem-peso" style={{ color: '#c0392b' }}>
                {`${LITERAL_ITENS_SEM_PESO}${listaDeItens(itensSemPeso)}${LITERAL_INFORME_O_PESO}`}
              </p>
            )}
            {!soStatus && itensSemPreco.length > 0 && (
              <p data-testid="aviso-itens-sem-preco" style={{ color: '#b9770e' }}>
                {`${LITERAL_ITENS_SEM_PRECO}${listaDeItens(itensSemPreco)}.`}
              </p>
            )}
          </section>

          {/* ── 3. condições ──────────────────────────────────────────────────────────────── */}
          <section className="pedido-form-bloco">
            <h2>3. Condições</h2>

            <Chips
              campo="condicao_pagamento"
              label="Condição de pagamento"
              opcoes={opcoes.condicoes_pagamento}
              valor={condicoes.condicao_pagamento}
              onChange={(v) => setCondicao('condicao_pagamento', v)}
              permitirOutro
              ajuda="a que você digitar em “Outro” vira botão no próximo pedido"
              disabled={soStatus}
            />
            <Chips
              campo="frete_modalidade"
              label="Quem paga o frete"
              opcoes={opcoes.frete_modalidades}
              valor={condicoes.frete_modalidade}
              onChange={(v) => setCondicao('frete_modalidade', v)}
              permitirOutro
              disabled={soStatus}
            />
            <Chips
              campo="via_transporte"
              label="Via de transporte"
              opcoes={opcoes.vias_transporte}
              valor={condicoes.via_transporte}
              onChange={(v) => setCondicao('via_transporte', v)}
              permitirOutro
              disabled={soStatus}
            />
            <Chips
              campo="transportadora"
              label="Transportadora"
              opcoes={opcoes.transportadoras}
              valor={condicoes.transportadora}
              onChange={(v) => setCondicao('transportadora', v)}
              permitirOutro
              disabled={soStatus}
            />
            <Chips
              campo="tabela_preco"
              label="Tabela de preço"
              opcoes={opcoes.tabelas_preco}
              valor={condicoes.tabela_preco}
              onChange={(v) => setCondicao('tabela_preco', v)}
              permitirOutro
              disabled={soStatus}
            />

            <div className="pedido-form-livres">
              <label>
                <span>Telefone da transportadora</span>
                <input
                  data-testid="pedido-transportadora-telefone"
                  className="pedido-form-input"
                  inputMode="tel"
                  disabled={soStatus}
                  value={condicoes.transportadora_telefone}
                  /* Máscara compartilhada, e não uma própria: o telefone da transportadora vai para
                     o mesmo lugar que os demais, e dois formatos no banco quebram a busca. */
                  onChange={(ev) => setCondicao('transportadora_telefone', mascararTelefoneDigitando(ev.target.value))}
                  onBlur={(ev) => setCondicao('transportadora_telefone', mascararTelefoneCompleto(ev.target.value))}
                />
              </label>
              <label>
                <span>Contato no fornecedor</span>
                <input
                  data-testid="pedido-contato"
                  className="pedido-form-input"
                  disabled={soStatus}
                  value={condicoes.contato}
                  onChange={(ev) => setCondicao('contato', ev.target.value)}
                />
              </label>
            </div>

            <BotoesLocal
              campo="local_entrega"
              label="Entregar em"
              valor={condicoes.local_entrega}
              onChange={(v) => setCondicao('local_entrega', v)}
              empresa={opcoes.empresa}
              fornecedor={fornecedorSel}
              disabled={soStatus}
            />
            <BotoesLocal
              campo="local_cobranca"
              label="Cobrar em"
              valor={condicoes.local_cobranca}
              onChange={(v) => setCondicao('local_cobranca', v)}
              empresa={opcoes.empresa}
              fornecedor={fornecedorSel}
              disabled={soStatus}
            />
          </section>

          {/* ── 4. total ──────────────────────────────────────────────────────────────────── */}
          <section className="pedido-form-bloco">
            <h2>4. Total</h2>
            <div className="pedido-form-encargos">
              <label>
                <span>Frete (R$)</span>
                <input
                  data-testid="pedido-frete"
                  className="pedido-form-input"
                  type="number" min="0" step="0.01" placeholder="0,00"
                  disabled={soStatus}
                  value={encargos.valor_frete}
                  onChange={(ev) => setEncargo('valor_frete', ev.target.value)}
                />
              </label>
              <label>
                <span>Desconto (R$)</span>
                <input
                  data-testid="pedido-desconto"
                  className="pedido-form-input"
                  type="number" min="0" step="0.01" placeholder="0,00"
                  disabled={soStatus}
                  value={encargos.total_desconto}
                  onChange={(ev) => setEncargo('total_desconto', ev.target.value)}
                />
              </label>
              <label>
                <span>ICMS ST (R$)</span>
                <input
                  data-testid="pedido-icms-st"
                  className="pedido-form-input"
                  type="number" min="0" step="0.01" placeholder="0,00"
                  disabled={soStatus}
                  value={encargos.total_icms_st}
                  onChange={(ev) => setEncargo('total_icms_st', ev.target.value)}
                />
                {/* A Compras informou (Etapa 32) que este lançamento é do Financeiro, na entrada
                    da NF. Fica disponível, mas dito que normalmente não é preenchido aqui. */}
                <small className="pedido-form-dica">normalmente lançado pelo Financeiro, na entrada da NF</small>
              </label>
            </div>

            {/* Os seis totais, TODOS do servidor (`/calcular` ou o `GET /:id`). */}
            <div className="pedido-form-totais">
              <div data-testid="total-produtos"><span>Produtos</span><strong>{formatCurrency(totais.total_produtos)}</strong></div>
              <div data-testid="total-ipi"><span>IPI</span><strong>{formatCurrency(totais.total_ipi)}</strong></div>
              <div data-testid="total-icms-st"><span>ICMS ST</span><strong>{formatCurrency(totais.total_icms_st)}</strong></div>
              <div data-testid="total-frete"><span>Frete</span><strong>{formatCurrency(totais.valor_frete)}</strong></div>
              <div data-testid="total-desconto"><span>Desconto</span><strong>{formatCurrency(totais.total_desconto)}</strong></div>
              <div data-testid="total-geral" className="pedido-form-total-geral">
                <span>Total do pedido</span><strong>{formatCurrency(totais.total_geral)}</strong>
              </div>
            </div>
          </section>

          <div className="header-actions">
            {/* Etapa 322 (RN-322.01): copiar o pedido gravado para um pedido novo. Link, e não botão de submit: não grava este. */}
            {edicao && (
              <Link
                to={`/compras/pedidos/novo?copiar=${id}`}
                className="btn-secondary"
                data-testid="btn-copiar-pedido"
                title="Criar um pedido novo com o fornecedor, os itens e as condições deste"
              >
                <FiCopy /> Copiar pedido
              </Link>
            )}
            {edicao && (
              <button
                type="button"
                className="btn-secondary"
                data-testid="btn-previa-pedido"
                onClick={() => setPreviaAberta(true)}
                title="Ver o pedido como vai sair, antes de baixar ou imprimir"
              >
                <FiEye /> Prévia
              </button>
            )}
            {edicao && (
              <button
                type="button"
                className="btn-secondary"
                onClick={handleDocumento}
                disabled={baixandoDocumento}
                title="Baixar o pedido de compra em PDF, como vai para o fornecedor"
              >
                <FiPrinter /> {baixandoDocumento ? 'Gerando PDF...' : 'Documento (PDF)'}
              </button>
            )}
            <button type="submit" className="btn-premium" disabled={salvando}>
              <FiSave /> {salvando ? 'Salvando...' : 'Salvar pedido'}
            </button>
          </div>
        </form>
      )}
      {/* Etapa 319 (RN-319.06): o historico de alteracoes do pedido gravado — so na edicao. */}
      {edicao && !carregando && <HistoricoDoPedido pedidoId={id} />}
      <PreviaPedido
        aberto={previaAberta}
        pedidoId={id}
        numero={numero}
        avisarNaoSalvo
        onFechar={() => setPreviaAberta(false)}
      />
      <FornecedorModal
        aberto={novoFornecedorAberto}
        onSalvo={aoSalvarFornecedor}
        onFechar={() => setNovoFornecedorAberto(false)}
      />
      <NovaOsModal
        aberto={novaOsAberta}
        onSalvo={aoSalvarOs}
        onFechar={() => setNovaOsAberta(false)}
      />
      <NovoMaterialModal
        aberto={novoMaterialAberto}
        onSalvo={aoSalvarMaterial}
        onFechar={() => setNovoMaterialAberto(false)}
      />
    </div>
  );
};

export default PedidoCompraForm;
