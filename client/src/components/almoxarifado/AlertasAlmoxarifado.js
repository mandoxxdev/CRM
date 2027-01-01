import React, { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import { FiAlertTriangle, FiRefreshCw, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { SkeletonTable } from '../SkeletonLoader';
import { useAlmoxPermissoes } from '../../hooks/useAlmoxPermissoes';
import { formatarErroPermissao } from '../../utils/permissaoErro';
import { numeroPtBr } from './quantidadeDoMovimento';
import './Almoxarifado.css';

/**
 * Etapa 16, Task 3 — tela `/almoxarifado/alertas` contra o contrato congelado C1 do plano
 * (docs/superpowers/plans/2026-08-28-almoxarifado-etapa16-alertas.md; design
 * docs/superpowers/specs/2026-08-28-almoxarifado-etapa16-alertas-design.md, "Central no front").
 *
 * A central é AO VIVO (RN-05): cada abertura reavalia o MESMO registro que a varredura diária
 * usa — condição resolvida some daqui mesmo que a notificação antiga continue na fila de
 * Notificações. Nenhuma régua é recalculada no cliente (lição G6 herdada da Etapa 11): a tela
 * só renderiza o array `alertas` NA ORDEM em que o servidor manda (ordem do ALERT_REGISTRY).
 *
 * O badge mostra `total`, nunca `linhas.length` — o C1 corta `linhas` em 50 com o total cheio.
 * Entrada com `erro: true` vira aviso visível no cartão (decisão do C1: central parcial
 * honesta, um `listar` quebrado não pode sumir em silêncio nem derrubar os demais).
 */

// Mesmo painel de erro por estado da Etapa 11 (achado 1, Critical, medido pelos dois
// revisores) — copiado de ReposicaoAlmoxarifado.js/NotificacoesAlmoxarifado.js para o módulo
// não ganhar dois jeitos diferentes de dizer "os dados não carregaram". Um 403 de perfil NUNCA
// pode virar "nenhum alerta": PRODUCAO leria isso como fato operacional. O botão de retry é
// opcional porque o gate visual (sem `ver_alertas`) usa o mesmo painel e ali tentar de novo
// não muda o perfil de ninguém.
const PainelErroCarga = ({ mensagem, onTentarNovamente }) => (
  <div
    style={{
      marginBottom: 16,
      padding: '14px 18px',
      borderRadius: 10,
      border: '1px solid rgba(239, 68, 68, 0.35)',
      background: 'rgba(239, 68, 68, 0.08)',
      color: 'var(--gmp-text)',
      display: 'flex',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 16,
      flexWrap: 'wrap',
    }}
  >
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <FiAlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0, marginTop: 2 }} />
      <div>
        <strong style={{ display: 'block', marginBottom: 4 }}>Dados indisponíveis no momento</strong>
        <span style={{ fontSize: '0.9rem', color: 'var(--gmp-text-light)' }}>{mensagem}</span>
      </div>
    </div>
    {onTentarNovamente && (
      <button type="button" className="btn-almox-secondary" onClick={onTentarNovamente}>
        <FiRefreshCw size={14} /> Tentar novamente
      </button>
    )}
  </div>
);

// Timestamps do SQLite vem em UTC sem sufixo ("YYYY-MM-DD HH:MM:SS") — mesmo ajuste de
// ConferenciaEstoque.js/ReposicaoAlmoxarifado.js (sem o 'Z', o V8 leria como hora local).
// Data PURA ("YYYY-MM-DD" — data_validade, data_necessidade, expira_em) precisa de
// timeZone:'UTC' explicito: sem isso, meia-noite UTC vira o dia ANTERIOR no fuso do Brasil
// (achado Major da revisao da etapa; mesmo antidoto de RelatoriosAlmoxarifado.formatCelula).
const RE_DATA_SO = /^\d{4}-\d{2}-\d{2}$/;
const formatData = (d) => {
  if (!d) return '—';
  if (typeof d === 'string' && RE_DATA_SO.test(d)) {
    return new Date(`${d}T00:00:00Z`).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC',
    });
  }
  const iso = typeof d === 'string' && d.includes(' ') && !d.includes('T') ? `${d.replace(' ', 'T')}Z` : d;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

const formatMoeda = (v) => (v === null || v === undefined
  ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));

const formatNum = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 4 }));

// Etapa 361 (RN-361.05): a situacao da troca de EPI pelos dias que faltam (negativo = vencida).
export const situacaoDaTroca = (dias) => {
  const d = Number(dias);
  if (!Number.isFinite(d)) return '—';
  if (d < 0) return `Vencida há ${-d} ${d === -1 ? 'dia' : 'dias'}`;
  if (d === 0) return 'Troca hoje';
  return d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`;
};

// `linhas` é o objeto CRU da condição e os campos variam por alerta (contrato C1) — o front
// trata por chave. Cada entrada aqui espelha os campos que o registro do servidor
// (services/almoxarifado/alertRegistry.js) põe no corpo do e-mail do MESMO alerta, para a
// central e a caixa de entrada contarem a mesma história.
const COLUNAS_POR_CHAVE = {
  CALIBRACAO_VENCENDO: [
    { titulo: 'Ferramenta', render: (l) => l.nome || '—' },
    { titulo: 'Patrimônio', render: (l) => l.codigo_patrimonio || '—' },
    { titulo: 'Validade', render: (l) => (l.data_validade ? formatData(l.data_validade) : 'Nunca calibrada') },
    { titulo: 'Dias restantes', render: (l) => (l.dias_restantes ?? '—') },
  ],
  ESTOQUE_SEM_CONSUMO: [
    { titulo: 'Material', render: (l) => `${l.codigo} — ${l.nome}` },
    { titulo: 'Quantidade', render: (l) => `${formatNum(l.quantidade_atual)} ${l.unidade || ''}`.trim() },
    { titulo: 'Última saída', render: (l) => (l.ultima_saida ? formatData(l.ultima_saida) : 'Nunca') },
    { titulo: 'Valor parado', render: (l) => formatMoeda(l.valor_parado) },
  ],
  ESTOQUE_EXCESSIVO: [
    { titulo: 'Material', render: (l) => `${l.codigo} — ${l.nome}` },
    { titulo: 'Qtd. atual', render: (l) => `${formatNum(l.quantidade_atual)} ${l.unidade || ''}`.trim() },
    { titulo: 'Qtd. máxima', render: (l) => formatNum(l.quantidade_maxima) },
    { titulo: 'Valor parado', render: (l) => formatMoeda(l.valor_parado) },
  ],
  QUARENTENA_PARADA: [
    { titulo: 'Material', render: (l) => `${l.material_codigo} — ${l.material_nome}` },
    { titulo: 'Recebimento', render: (l) => `${l.recebimento_numero || '—'}${l.nota_fiscal ? ` (NF ${l.nota_fiscal})` : ''}` },
    { titulo: 'Qtd. retida', render: (l) => `${formatNum(l.quantidade_retida)} ${l.material_unidade || ''}`.trim() },
    { titulo: 'Entrada', render: (l) => formatData(l.data_entrada) },
  ],
  // Linha AGREGADA por design (C3): { total, materiais: [até 20] } — alerta por material seria
  // ruído em massa.
  MATERIAL_SEM_ENDERECO: [
    { titulo: 'Total sem endereço', render: (l) => formatNum(l.total) },
    { titulo: 'Primeiros materiais', render: (l) => (l.materiais || []).map((m) => `${m.codigo} — ${m.nome}`).join(', ') || '—' },
  ],
  REQUISICAO_ATRASADA: [
    { titulo: 'Requisição', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Solicitante', render: (l) => l.solicitante_nome || '—' },
    { titulo: 'Status', render: (l) => l.status || '—' },
    { titulo: 'Necessidade', render: (l) => formatData(l.data_necessidade) },
  ],
  RESERVA_PARADA: [
    { titulo: 'Reserva', render: (l) => `#${l.id}` },
    { titulo: 'Material', render: (l) => `${l.material_codigo} — ${l.material_nome}` },
    { titulo: 'Quantidade', render: (l) => `${formatNum(l.quantidade)} ${l.material_unidade || ''}`.trim() },
    { titulo: 'Criada em', render: (l) => formatData(l.created_at) },
    { titulo: 'Expira em', render: (l) => formatData(l.expira_em) },
  ],
  // Etapa 182 (T3, RN-182.09): a caixa separada e liberada para retirada que ninguem buscou. Espelha o corpo do e-mail
  // (alertRegistry.js, SEPARADO_AGUARDANDO_RETIRADA), menos o status (a populacao e so PRONTA_PARA_RETIRADA). A liberacao
  // e DATETIME UTC do SQLite — formatData poe o 'Z' antes de ler.
  SEPARADO_AGUARDANDO_RETIRADA: [
    { titulo: 'Requisição', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Solicitante', render: (l) => l.solicitante_nome || '—' },
    { titulo: 'Setor', render: (l) => l.setor || '—' },
    { titulo: 'OS', render: (l) => l.os_referencia || '—' },
    { titulo: 'Itens na caixa', render: (l) => formatNum(l.itens_na_caixa) },
    { titulo: 'Liberada em', render: (l) => formatData(l.pronta_para_retirada_em) },
    { titulo: 'Dias', render: (l) => (l.dias_aguardando ?? '—') },
  ],
  // Etapa 361 (RN-361.05/07): a troca de EPI vencida ou proxima. So chega a quem tem `entregar_epi` (o servidor tira o cartao dos outros).
  // `data_troca` e data PURA (formatData com UTC); `criado_em` e o instante ISO da entrega; `dias_restantes` vem calculado do servidor.
  EPI_TROCA_VENCENDO: [
    { titulo: 'Colaborador', render: (l) => `${l.colaborador_nome || '—'}${l.matricula ? ` (${l.matricula})` : ''}` },
    { titulo: 'EPI', render: (l) => `${l.material_codigo} — ${l.material_nome}` },
    // Etapa 377 (RN-377.12): devolvida em parte, a troca é só das que ficaram
    { titulo: 'Com o colaborador', render: (l) => numeroPtBr(l.quantidade_com_colaborador ?? null) },
    { titulo: 'Entrega', render: (l) => `${l.numero || `#${l.entrega_id}`} em ${formatData(l.criado_em)}` },
    { titulo: 'Troca em', render: (l) => formatData(l.data_troca) },
    { titulo: 'Situação', render: (l) => situacaoDaTroca(l.dias_restantes) },
  ],
  // Etapa 392 (RN-392.08): o emprestimo de ferramenta vencido (o mesmo do lembrete por e-mail). So chega a quem tem `gerenciar_ferramentas`.
  // `data_retirada` e instante do SQLite (UTC); a devolucao prevista pode ser data pura; `dias_vencido` vem calculado do servidor.
  EMPRESTIMO_VENCIDO: [
    { titulo: 'Ferramenta', render: (l) => l.ferramenta_nome || '—' },
    { titulo: 'Patrimônio', render: (l) => l.codigo_patrimonio || '—' },
    { titulo: 'Com quem', render: (l) => `${l.colaborador_nome || '—'}${l.setor ? ` (${l.setor})` : ''}` },
    { titulo: 'Retirada em', render: (l) => formatData(l.data_retirada) },
    { titulo: 'Devolução prevista', render: (l) => formatData(l.data_prevista_devolucao) },
    { titulo: 'Situação', render: (l) => (Number.isFinite(Number(l.dias_vencido)) && l.dias_vencido !== null
      ? `Vencido há ${l.dias_vencido} ${Number(l.dias_vencido) === 1 ? 'dia' : 'dias'}` : '—') },
  ],
  // ── Etapa 17 (C2): as 4 chaves novas. As colunas espelham os campos que o `listar` do
  // servidor REALMENTE devolve (alertRegistry.js, `listarReprovados` /
  // `listarDivergenciasRecebimento` / `listarDivergenciaConferencia` / o SELECT de lotes) e a
  // ordem do corpo do e-mail do MESMO alerta — as três primeiras chegam aqui pelos dois
  // caminhos (gancho no ato e varredura de rede), então central e caixa de entrada precisam
  // contar a mesma história.
  MATERIAL_REPROVADO: [
    { titulo: 'Material', render: (l) => `${l.material_codigo} — ${l.material_nome}` },
    { titulo: 'Qtd. reprovada', render: (l) => formatNum(l.quantidade_reprovada) },
    { titulo: 'Encaminhamento', render: (l) => l.encaminhamento || '—' },
    { titulo: 'Recebimento', render: (l) => `${l.recebimento_numero || '—'}${l.nota_fiscal ? ` (NF ${l.nota_fiscal})` : ''}` },
    // data_inspecao é DATETIME UTC do SQLite — formatData põe o 'Z' antes de ler.
    { titulo: 'Inspeção em', render: (l) => formatData(l.data_inspecao) },
    { titulo: 'Responsável', render: (l) => l.responsavel_nome || '—' },
  ],
  // `divergencia` vem CALCULADA do servidor (recebida − esperada, mesma régua float-safe do
  // filtro) — a tela nunca refaz a conta (lição G6: régua única, do lado de lá).
  DIVERGENCIA_RECEBIMENTO: [
    { titulo: 'Material', render: (l) => `${l.material_codigo} — ${l.material_nome}` },
    { titulo: 'Qtd. esperada', render: (l) => formatNum(l.quantidade_esperada) },
    { titulo: 'Qtd. recebida', render: (l) => formatNum(l.quantidade_recebida) },
    { titulo: 'Divergência', render: (l) => formatNum(l.divergencia) },
    { titulo: 'Recebimento', render: (l) => `${l.recebimento_numero || '—'}${l.nota_fiscal ? ` (NF ${l.nota_fiscal})` : ''}` },
  ],
  // Linha AGREGADA por conferência (RN-05) e SEM impacto_financeiro — o servidor não seleciona
  // o valor de propósito (B30: e-mail vaza para caixa de entrada; o valor é gateado por
  // `inventario` no relatório), então a central também não tem coluna de valor.
  DIVERGENCIA_INVENTARIO: [
    { titulo: 'Conferência', render: (l) => l.numero || `#${l.conferencia_id}` },
    { titulo: 'Concluída em', render: (l) => formatData(l.data_fim) },
    { titulo: 'Itens divergentes', render: (l) => formatNum(l.itens_divergentes) },
  ],
  // O status entra porque o lote sem certificado NASCE `BLOQUEADO` (receiptService/lotService)
  // — sem a coluna, o alerta pareceria falar de um lote disponível para consumo.
  // Linha AGREGADA (como MATERIAL_SEM_ENDERECO): { total, lotes: até 20 }. O alerta por lote
  // gerava 1 e-mail por lote, re-lembrado todo mês — medido em 1000 e-mails na revisão
  // adversarial da etapa, e a população é "todo lote com saldo esperando certificado".
  LOTE_SEM_CERTIFICADO: [
    { titulo: 'Lotes sem certificado', render: (l) => formatNum(l.total) },
    {
      titulo: 'Primeiros lotes',
      render: (l) => (l.lotes || [])
        .map((x) => `${x.codigo} (${x.material_codigo}, saldo ${formatNum(x.saldo)} ${x.material_unidade || ''}${x.status ? `, ${x.status}` : ''})`.replace(/\s+\)/, ')'))
        .join('; ') || '—',
    },
  ],
  // Etapa 39 (RN-D09): a linha crua vem de `pedidos_compra`, então o fallback genérico mostraria
  // `id` e `status` crus — e nenhum deles é a história do alerta. Espelha as cinco linhas do corpo
  // do e-mail, menos o `Status` (que o cartão já qualifica: o alerta só existe para pedido ainda
  // não recebido).
  //
  // ⚠️ CORREÇÃO (Etapa 42, T4): este comentário dizia que a linha vem de `pedidos_compra`
  // **`SELECT p.*`**, e citava `fornecedor_id`/`valor_total` como o que o fallback mostraria.
  // Isso é FALSO desde a onda F3 da Etapa 39, que trocou o `p.*` por colunas nomeadas
  // (`alertRegistry.js`, entrada `PEDIDO_COMPRA_ATRASADO`: `p.id, p.numero, p.status,
  // p.previsao_entrega, f.razao_social AS fornecedor_nome`) exatamente para valor de pedido e
  // observação de negociação pararem de viajar para a central, cujo gate (`ver_alertas`) não
  // inclui `checkModulePermission('compras')`. A frase fica corrigida À VISTA, com a data, em vez
  // de apagada em silêncio — regra 5 do CLAUDE.md, e esta base já foi enganada duas vezes por
  // afirmação removida sem rastro.
  PEDIDO_COMPRA_ATRASADO: [
    { titulo: 'Pedido', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Fornecedor', render: (l) => l.fornecedor_nome || '—' },
    { titulo: 'Previsão', render: (l) => (l.previsao_entrega ? formatData(l.previsao_entrega) : '—') },
    { titulo: 'Dias de atraso', render: (l) => (l.dias_atraso ?? '—') },
  ],
  // Etapa 42 (RN-E09), a 13a chave. A linha vem de `situacaoDosPedidosCompra` (receiptService,
  // T1): { id, numero, status, previsao_entrega, fornecedor_nome, quantidade_pedida,
  // quantidade_recebida, saldo_pendente, situacao_recebimento }. Sem esta entrada o fallback
  // genérico desenharia os 6 primeiros campos NA ORDEM DO OBJETO — `id` e `status` crus incluídos
  // — e a história do alerta (quanto foi pedido, quanto chegou, quanto falta) sumiria.
  //
  // Contrato congelado 2.6 do plano da etapa: 6 colunas, nesta ordem, e NENHUMA coluna crua.
  // `situacao_recebimento` fica fora de propósito: o cartão só existe para pedido PARCIAL, então
  // uma coluna repetindo "PARCIAL" em toda linha é ruído; e `status` fica fora pelo mesmo motivo
  // do cartão irmão (o `status` do core não é a régua do alerta — quem decide é a situação).
  //
  // ⚠️ Os rótulos são CURTOS e de propósito DIFERENTES das frases do corpo do e-mail (o e-mail
  // diz "Quantidade pedida:", aqui é "Pedida"). É o mesmo precedente do `PEDIDO_COMPRA_ATRASADO`
  // (`Previsão`/`Dias de atraso` no cartão, frases inteiras no e-mail) — a tabela precisa de
  // cabeçalho que caiba na coluna. Não unificar com as literais do `alertRegistry`.
  PEDIDO_COMPRA_PARCIAL: [
    { titulo: 'Pedido', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Fornecedor', render: (l) => l.fornecedor_nome || '—' },
    { titulo: 'Pedida', render: (l) => formatNum(l.quantidade_pedida) },
    { titulo: 'Recebida', render: (l) => formatNum(l.quantidade_recebida) },
    { titulo: 'Saldo pendente', render: (l) => formatNum(l.saldo_pendente) },
    // A população do parcial NÃO filtra previsão (a do atrasado filtra), então a linha chega com
    // `previsao_entrega` null — o guarda evita "Invalid Date" na célula.
    { titulo: 'Previsão', render: (l) => (l.previsao_entrega ? formatData(l.previsao_entrega) : '—') },
  ],
  // Etapa 43 (T4, D6), a 14a chave. A linha vem de `listarNaoConformidadesParadas`
  // (alertRegistry): { id, numero, origem, tipo, status, created_at, material_id,
  // material_codigo, material_nome, material_unidade, recebimento_id, recebimento_numero,
  // nota_fiscal, quantidade_esperada, quantidade_recebida, divergencia, dias_parada }. Sem esta
  // entrada o fallback genérico desenharia os 6 primeiros campos NA ORDEM DO OBJETO — `id`,
  // `status` e `material_id` crus incluídos — e a pergunta do cartão ("que documento está parado,
  // há quanto tempo, de qual material") sumiria.
  //
  // `status` fica de fora de propósito, como nos dois cartões irmãos: a população deste alerta é
  // só `ABERTA`, então uma coluna repetindo "ABERTA" em toda linha é ruído. `dias_parada` é
  // INTEIRO derivado no servidor (CAST do julianday) — a tela não recalcula idade (lição G6).
  NAO_CONFORMIDADE_ABERTA: [
    { titulo: 'NC', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Material', render: (l) => (l.material_codigo ? `${l.material_codigo} — ${l.material_nome}` : '—') },
    { titulo: 'Tipo', render: (l) => l.tipo || '—' },
    { titulo: 'Origem', render: (l) => l.origem || '—' },
    { titulo: 'Dias parada', render: (l) => (l.dias_parada ?? '—') },
    // A NC aberta à mão pode não ter recebimento (o SQL da T1 congela `recebimento_id` quando há
    // um, e deixa nulo quando não há) — o guarda evita a célula "null (NF null)".
    { titulo: 'Recebimento', render: (l) => `${l.recebimento_numero || '—'}${l.nota_fiscal ? ` (NF ${l.nota_fiscal})` : ''}` },
  ],
  // ── Etapa 46 (T3): a 15ª chave. Ela entra AQUI e não no fechamento da etapa porque o fallback
  // `colunasGenericas` é declarado de propósito — nada quebra sem esta entrada, o cartão apenas
  // aparece com os nomes CRUS das 6 primeiras colunas da primeira linha (`id`, `numero`, `origem`,
  // `tipo`, `status`, `decisao`), sem material e sem o "decidida há". Ou seja: é decisão a tomar
  // agora, não defeito a descobrir na revisão adversarial.
  //
  // As colunas espelham a ordem do corpo do e-mail do MESMO alerta, e a diferença em relação à
  // irmã `NAO_CONFORMIDADE_ABERTA` é justamente o que este cartão cobra: a DECISÃO tomada e o
  // tempo desde ela — não a idade do documento.
  NAO_CONFORMIDADE_EXECUCAO_PENDENTE: [
    { titulo: 'NC', render: (l) => l.numero || `#${l.id}` },
    { titulo: 'Material', render: (l) => (l.material_codigo ? `${l.material_codigo} — ${l.material_nome}` : '—') },
    { titulo: 'Decisão', render: (l) => l.decisao || '—' },
    { titulo: 'Decidida em', render: (l) => formatData(l.decidido_em) },
    { titulo: 'Decidida há', render: (l) => (l.dias_pendente ?? '—') },
    { titulo: 'Recebimento', render: (l) => `${l.recebimento_numero || '—'}${l.nota_fiscal ? ` (NF ${l.nota_fiscal})` : ''}` },
  ],
};

// Alerta que o registro do servidor ganhar amanhã e esta tabela ainda não conhecer não pode
// sumir nem quebrar: colunas derivadas dos campos da primeira linha, valor cru.
const colunasGenericas = (linhas) => {
  const primeira = linhas && linhas[0];
  if (!primeira) return [];
  return Object.keys(primeira).slice(0, 6).map((k) => ({
    titulo: k.replace(/_/g, ' '),
    render: (l) => {
      const v = l[k];
      if (v == null) return '—';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    },
  }));
};

const AlertasAlmoxarifado = () => {
  const { pode, perfil, loading: permissoesCarregando } = useAlmoxPermissoes();
  // Gate VISUAL apenas (a decisão de verdade é do requirePermission no servidor): barra antes
  // do GET para o perfil sem `ver_alertas` não ver nem o esqueleto da central. O hook falha
  // ABERTO de propósito — se a carga de permissões falhou, deixa buscar e o 403 do servidor
  // cai no painel de erro abaixo.
  const podeVer = pode('ver_alertas');

  const [alertas, setAlertas] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null); // { status, mensagem } — achado 1 da Etapa 11
  const [reload, setReload] = useState(0);
  const [abertos, setAbertos] = useState({}); // chave -> bool

  const carregar = useCallback(() => {
    let cancelado = false;
    if (permissoesCarregando || !podeVer) { setLoading(false); return undefined; }
    setLoading(true);
    setErro(null);
    api.get('/almoxarifado/alertas/central')
      .then((r) => { if (!cancelado) setAlertas(r.data?.alertas || []); })
      .catch((err) => {
        if (cancelado) return;
        // Achado 1 (Critical, medido na Etapa 11): NAO grava [] aqui — seria o mesmo shape de
        // "nenhum alerta" e a tela mentiria estado operacional para um 403 de perfil.
        setAlertas(null);
        const mensagem = err.response?.data?.error || 'Não foi possível carregar a central de alertas';
        setErro({ status: err.response?.status, mensagem });
        toast.error(mensagem);
      })
      .finally(() => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, [permissoesCarregando, podeVer]);

  useEffect(() => carregar(), [carregar, reload]);

  const semPermissao = !permissoesCarregando && !podeVer;

  return (
    <div className="almox-page">
      <div className="almox-header">
        <div>
          <h1><FiAlertTriangle size={20} /> Alertas</h1>
          <p>Central de alertas operacionais — avaliação ao vivo das condições que a varredura diária notifica</p>
        </div>
        <div className="almox-header-actions">
          <button className="btn-almox-secondary" onClick={() => setReload((t) => t + 1)} disabled={semPermissao}>
            <FiRefreshCw size={13} /> Atualizar
          </button>
        </div>
      </div>

      {semPermissao ? (
        <PainelErroCarga
          mensagem={formatarErroPermissao({ acao: 'ver_alertas', perfil })
            || 'Sem permissão para ver a central de alertas. Solicite acesso a um administrador.'}
        />
      ) : erro ? (
        <PainelErroCarga mensagem={erro.mensagem} onTentarNovamente={() => setReload((t) => t + 1)} />
      ) : loading || alertas === null ? (
        <div className="almox-table-container"><SkeletonTable rows={6} columns={4} /></div>
      ) : alertas.length === 0 ? (
        <div className="almox-table-container">
          <div className="almox-empty"><p>Nenhum alerta cadastrado no registro do servidor</p></div>
        </div>
      ) : (
        <>
          <p style={{ fontSize: '0.78rem', color: 'var(--gmp-text-light)', margin: '0 0 12px' }}>
            Resolver a condição (entregar a requisição, calibrar a ferramenta...) tira o alerta
            daqui na hora — a fila da tela de Notificações não muda.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {alertas.map((a) => {
              const aberto = !!abertos[a.chave];
              const linhas = a.linhas || [];
              const colunas = COLUNAS_POR_CHAVE[a.chave] || colunasGenericas(linhas);
              return (
                <div
                  key={a.chave}
                  data-testid={`alerta-card-${a.chave}`}
                  style={{ background: 'var(--gmp-surface)', border: '1px solid var(--gmp-border)', borderRadius: 10, padding: '14px 18px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--gmp-text)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {a.titulo}
                        {!a.erro && (
                          <span
                            data-testid={`alerta-total-${a.chave}`}
                            className={`almox-badge ${a.total > 0 ? 'almox-badge-critico' : 'almox-badge-ok'}`}
                          >
                            {a.total}
                          </span>
                        )}
                        {a.dias != null && (
                          <span className="almox-badge almox-badge-baixo" title="Janela configurada em Configurações Gerais">
                            {a.dias} dias
                          </span>
                        )}
                      </div>
                      {a.descricao && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--gmp-text-light)', marginTop: 4 }}>{a.descricao}</div>
                      )}
                    </div>
                    {!a.erro && linhas.length > 0 && (
                      <button
                        type="button"
                        className="btn-almox-secondary"
                        style={{ flexShrink: 0 }}
                        aria-expanded={aberto}
                        onClick={() => setAbertos((s) => ({ ...s, [a.chave]: !s[a.chave] }))}
                      >
                        {aberto ? <FiChevronUp size={13} /> : <FiChevronDown size={13} />} Detalhes
                      </button>
                    )}
                  </div>

                  {a.erro && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: '0.82rem', color: 'var(--gmp-warning)' }}>
                      <FiAlertTriangle size={14} style={{ flexShrink: 0 }} />
                      Não foi possível avaliar este alerta agora — os demais continuam válidos.
                      Tente atualizar; persistindo, avise o administrador.
                    </div>
                  )}

                  {aberto && !a.erro && linhas.length > 0 && (
                    <div className="almox-table-container" style={{ marginTop: 12 }}>
                      <table className="almox-table">
                        <thead>
                          <tr>{colunas.map((c) => <th key={c.titulo}>{c.titulo}</th>)}</tr>
                        </thead>
                        <tbody>
                          {linhas.map((linha, i) => (
                            <tr key={linha.id ?? i}>
                              {colunas.map((c) => <td key={c.titulo}>{c.render(linha)}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {linhas.length < a.total && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--gmp-text-light)', padding: '8px 12px', margin: 0 }}>
                          Mostrando as primeiras {linhas.length} de {a.total} — o badge acima é o número cheio.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

export default AlertasAlmoxarifado;
