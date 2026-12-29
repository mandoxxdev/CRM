/**
 * Continuacao 2 (Etapa 380, item 1): o nome do campo como a tela mostra, para as recusas do `validate(schema)` (Almoxarifado e
 * Compras). Antes a recusa dizia o caminho interno do campo ("Dados inválidos — itens.0.quantidade: ..."); agora diz
 * "Dados inválidos — Quantidade (item 1): ...". Molde: `rotuloDeStatus.js` (mapa + regra geral, nunca o nome cru).
 *
 * Regra geral para o campo que nao estiver no mapa: tira o `_id` do fim, troca sublinhado por espaco, poe acento nas palavras
 * conhecidas (`PALAVRAS`) e so a primeira letra maiuscula ("localizacao_origem_id" -> "Localização origem").
 */
const CAMPOS = Object.freeze({
  status: 'Situação',
  numero: 'Número',
  itens: 'Itens',
  os_id: 'OS',
  ipi_percentual: 'Percentual de IPI',
  epi_dias_uso: 'Dias de uso do EPI',
  ca_numero: 'Número do CA',
  ca_validade: 'Validade do CA',
  data_cotacao: 'Data da cotação',
  data_pedido: 'Data do pedido',
  data_validade: 'Data de validade',
  data_necessidade: 'Data de necessidade',
  data_calibracao: 'Data da calibração',
  data_prevista_devolucao: 'Data prevista de devolução',
  previsao_entrega: 'Previsão de entrega',
  local_entrega: 'Local de entrega',
  tipo_recebimento: 'Tipo de recebimento',
  tipo_requisicao: 'Tipo de requisição',
  tipo_material: 'Tipo de material',
  tipo_servico: 'Tipo de serviço',
  recebedor_nome: 'Nome de quem recebe',
  centro_custo_id: 'Centro de custo',
  localizacao_origem_id: 'Localização de origem',
  localizacao_destino_id: 'Localização de destino',
  localizacao_padrao_id: 'Localização padrão',
  material_origem_id: 'Material de origem',
  lote_origem_id: 'Lote de origem',
  // Continuacao 3 (Etapa 381, B1917): `lote` e o codigo digitado na Entrada; `lote_id` e o lote escolhido da lista ("Lote", pela regra
  // geral). Antes os dois saiam "Lote" — a tela de Lotes chama o primeiro de "Código".
  lote: 'Código do lote',
  os_origem_id: 'OS de origem',
  projeto_origem_id: 'Projeto de origem',
  responsavel_colaborador_id: 'Responsável',
  proprietario_cliente_id: 'Cliente proprietário',
  serie_ids: 'Séries',
  numero_serie: 'Número de série',
  nota_fiscal: 'Nota fiscal',
  motivo_id: 'Motivo',
  justificativa_urgencia: 'Justificativa da urgência',
  fator_conversao_compra: 'Fator de conversão de compra',
  fator_conversao_consumo: 'Fator de conversão de consumo',
  unidade_compra: 'Unidade de compra',
  unidade_consumo: 'Unidade de consumo',
  ponto_reposicao: 'Ponto de reposição',
  valor_frete: 'Valor do frete',
  total_icms_st: 'Total de ICMS-ST',
  total_desconto: 'Desconto', // Etapa 382 (B1919): como o pedido de compra chama; pela regra geral saia "Total desconto"
  tolerancia_percentual: 'Percentual de tolerância',
  quantidade_baixa: 'Quantidade baixada', // Etapa 386 (RN-386.01): como a tela de Sobras chama; pela regra geral saia "Quantidade baixa"
});

// Singular de cada lista, para o "(item 1)" da posicao. Lista fora do mapa: "(posição N)".
const SINGULAR = Object.freeze({
  itens: 'item', itens_contados: 'item', itens_divergentes: 'item', series: 'série', serie_ids: 'série', usuarios: 'usuário',
  devolucoes_caixa: 'devolução', alteracoes: 'alteração', conferencias: 'conferência', resultados: 'resultado',
  assinaturas_entrega: 'assinatura', contados: 'contagem',
});

const PALAVRAS = Object.freeze({
  descricao: 'descrição', observacao: 'observação', observacoes: 'observações', previsao: 'previsão', numero: 'número',
  codigo: 'código', localizacao: 'localização', cotacao: 'cotação', maxima: 'máxima', minima: 'mínima', tecnica: 'técnica',
  patrimonio: 'patrimônio', razao: 'razão', serie: 'série', series: 'séries', conferencia: 'conferência', aprovacao: 'aprovação',
  inspecao: 'inspeção', condicao: 'condição', conversao: 'conversão', classificacao: 'classificação', aplicacao: 'aplicação',
  reposicao: 'reposição', economico: 'econômico', diametro: 'diâmetro', unitario: 'unitário', critico: 'crítico',
  calibracao: 'calibração', responsavel: 'responsável', endereco: 'endereço', usuario: 'usuário', usuarios: 'usuários',
  especificacoes: 'especificações', alteracoes: 'alterações', caracteristica: 'característica', dimensoes: 'dimensões',
  proprietario: 'proprietário', familia: 'família', subfamilia: 'subfamília', modulo: 'módulo', devolucao: 'devolução',
  devolucoes: 'devoluções', permissoes: 'permissões', reutilizavel: 'reutilizável', exportavel: 'exportável', rotulo: 'rótulo',
  acao: 'ação', referencia: 'referência', requisicao: 'requisição', urgencia: 'urgência', tolerancia: 'tolerância',
  servico: 'serviço', necessidade: 'necessidade', producao: 'produção', instalacao: 'instalação', assistencia: 'assistência',
  manutencao: 'manutenção', analise: 'análise', peca: 'peça', pecas: 'peças', emergencia: 'emergência', inservivel: 'inservível', restricao: 'restrição', periodo: 'período', saida: 'saída', area: 'área', fisico: 'físico',
  icms: 'ICMS', ncm: 'NCM', cnpj: 'CNPJ', ipi: 'IPI', os: 'OS', ca: 'CA', epi: 'EPI', abc: 'ABC', nf: 'NF',
});

function rotuloDoNome(nome) {
  const chave = String(nome);
  if (CAMPOS[chave]) return CAMPOS[chave];
  const semId = chave.replace(/_id$/, '') || chave;
  const palavras = semId.split(/_+/).filter(Boolean).map((p) => PALAVRAS[p.toLowerCase()] || p.toLowerCase());
  const texto = palavras.join(' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Continuacao 3 (Etapa 381, B1917): uma opcao de lista fechada como texto legivel ("ORDEM_PRODUCAO" -> "Ordem produção"), para o
 * "valor inválido (use ...)" do Zod. Sigla de uma letra ("A") e o que nao for texto de letras e sublinhado passam como estao.
 */
function rotuloDoValor(v) {
  const t = String(v);
  if (t.length < 2 || !/^[A-Za-z]+(_[A-Za-z]+)*$/.test(t)) return t;
  const texto = t.split('_').map((p) => PALAVRAS[p.toLowerCase()] || p.toLowerCase()).join(' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Caminho do Zod (["itens", 0, "quantidade"]) -> rotulo para a tela ("Quantidade (item 1)").
 * Caminho vazio (erro do objeto inteiro) -> '' (quem chama mostra so a frase).
 */
function rotuloDoCampo(caminho) {
  const partes = Array.isArray(caminho) ? caminho : String(caminho || '').split('.').filter((p) => p !== '');
  if (partes.length === 0) return '';
  const ehPosicao = (p) => typeof p === 'number' || /^\d+$/.test(String(p));
  const ultima = partes[partes.length - 1];
  const contexto = [];
  for (let i = 0; i < partes.length - 1; i += 1) {
    const p = partes[i];
    if (ehPosicao(p)) continue;
    const prox = partes[i + 1];
    if (ehPosicao(prox) && i + 1 < partes.length - 1) {
      contexto.unshift(`${SINGULAR[p] || 'posição'} ${Number(prox) + 1}`);
    } else if (!ehPosicao(prox)) {
      contexto.unshift(rotuloDoNome(p).toLowerCase());
    }
  }
  let principal;
  if (ehPosicao(ultima)) {
    // A posicao e o proprio campo ("itens.0" -> "Item 1").
    const lista = partes[partes.length - 2];
    const singular = (lista != null && !ehPosicao(lista) && SINGULAR[lista]) || 'posição';
    principal = `${singular.charAt(0).toUpperCase()}${singular.slice(1)} ${Number(ultima) + 1}`;
  } else {
    principal = rotuloDoNome(ultima);
  }
  return contexto.length ? `${principal} (${contexto.join(', ')})` : principal;
}

module.exports = { rotuloDoCampo, rotuloDoNome, rotuloDoValor, CAMPOS };
