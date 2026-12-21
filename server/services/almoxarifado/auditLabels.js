/**
 * Vocabulario da trilha de auditoria do almoxarifado — Etapa 22, Task 1 (contrato C3).
 *
 * Traduz `entidade` e `acao` do log para portugues de gente, agrupa SINONIMOS (RN-06) e calcula
 * o de/para de UMA linha de auditoria (RN-07). Funcao pura, sem banco e sem HTTP — mesmo padrao
 * de `configDiff.js` e `movementTypes.js`.
 *
 * ── POR QUE `alteracoesDaLinha` NAO E `configDiff.calcularDiff` ──────────────────────────────
 *
 * Foi a tentacao obvia ("fonte unica") e e o achado A1 da revisao adversarial, o mais grave do
 * plano. `calcularDiff` foi escrita para a GRAVACAO do `PUT /configuracoes`, onde `anteriores` e
 * a tabela INTEIRA (~45 chaves) e `novos` e o payload (18) — por isso o cabecalho dela
 * (configDiff.js:9-13) diz, de proposito, que itera so `Object.keys(novos)` e IGNORA chave que
 * so existe em `anteriores`. Ali isso esta certo: iterar a uniao reportaria ~27 chaves
 * "removidas" em todo save.
 *
 * Numa linha de AUDITORIA a forma e outra, e a mesma regra produz dois defeitos:
 *
 *   1. APAGA A MUDANCA DO SEGREDO. A Etapa 19 ja grava o diff MASCARADO, entao quando a senha
 *      muda os DOIS lados valem '(alterado)'; o `if (String(bruto) === String(novo)) continue`
 *      de `calcularDiff` derruba a chave e a tela mostraria `dias: 30 -> 45` escondendo que a
 *      senha foi trocada — o oposto exato da RN-08.
 *   2. PERDE O UNICO DE/PARA REAL. Numa exclusao de requisicao (`ant={status:PENDENTE}`,
 *      `nov={numero:REQ-1}`) o `status` anterior — a unica alteracao de verdade — e descartado
 *      porque a chave nao esta em `novos`.
 *
 * LEITURA e GRAVACAO sao problemas diferentes: `configDiff` continua sendo fonte unica da
 * gravacao; a regua daqui e UNIAO das chaves, `null` explicito para "ausente", NENHUM
 * remascaramento e `[]` quando os dois lados sao vazios.
 *
 * ── POR QUE NAO HA FILTRO DE IGUALDADE ───────────────────────────────────────────────────────
 *
 * Campo com o mesmo valor dos dois lados APARECE na lista, e e intencional: e exatamente assim
 * que a troca de senha mascarada continua visivel (defeito 1 acima). O custo e que campo de
 * CONTEXTO tambem aparece — a foto de material grava `dados_novos: {foto, codigo, nome}` contra
 * `dados_anteriores: {foto}`, entao `codigo` e `nome` saem como `null -> valor`. Isso e o que
 * esta gravado, dito sem invencao; o teste de integracao da Task 4 fixa o CONJUNTO INTEIRO das
 * alteracoes justamente para que esse contexto fique visivel no contrato em vez de virar
 * surpresa. Enxugar contexto seria trabalho da ESCRITA (gravar menos), nao da leitura.
 */

/**
 * Entidades: os 26 valores literais de `entidade: '<nome>'` em routes/ e services/ (verificado:
 * nenhum call site monta a entidade dinamicamente, ao contrario de `acao`). Eram 25 ate a Etapa 27,
 * que acrescentou `plano_inspecao`.
 */
const ROTULOS_ENTIDADE = Object.freeze({
  almoxarifado: 'Almoxarifado',
  // Etapa 32: a tabela de anexos ficou orfa desde a Etapa 0 e ganhou dono aqui. Mesma regra da
  // `categoria` abaixo: sem esta linha o teste de cobertura de entidades fica vermelho de
  // proposito.
  anexo: 'Anexo',
  // Etapa 26: o catalogo de categorias virou cadastro editavel e passou a auditar. Sem esta
  // linha o teste de cobertura de entidades deste vocabulario (auditLabels.api.test.js) fica
  // vermelho — de proposito: ele varre `entidade: '<nome>'` em routes/ e services/ e exige
  // rotulo para todo literal, para que nenhuma entidade nova apareca crua no filtro da tela.
  categoria: 'Categoria',
  centro_custo: 'Centro de custo',
  conferencia: 'Conferência',
  configuracao: 'Configuração',
  devolucao: 'Devolução',
  entrega_epi: 'Entrega de EPI', // Etapa 178 (RN-178.06)
  familia: 'Família',
  ferramenta: 'Ferramenta',
  localizacao: 'Localização',
  lote: 'Lote',
  material: 'Material',
  material_cliente: 'Material de cliente',
  movimentacao: 'Movimentação',
  // Etapa 66: o motivo de movimentacao virou cadastro auditado. Mesma regra da `categoria`: sem
  // esta linha o teste de cobertura de entidades fica vermelho de proposito.
  motivo_movimentacao: 'Motivo de movimentação',
  // Etapa 43: a divergência deixa de ser só alerta e vira DOCUMENTO numerado (`NC-…`), com autor,
  // decisão e justificativa. Mesma regra da `categoria` e do `plano_inspecao` acima: sem esta linha
  // o teste de cobertura de entidades fica vermelho de propósito e `nao_conformidade` apareceria
  // crua no filtro da tela de auditoria.
  nao_conformidade: 'Não conformidade',
  notificacao: 'Notificação',
  // Etapa 42 (RN-E07): o recebimento que completa o pedido grava `pedidos_compra.status` sozinho, e
  // essa e a UNICA escrita do almoxarifado numa tabela do CORE Compras que deixa trilha propria — o
  // `PATCH ./status` manual da Etapa 39 nao audita (assimetria declarada: ali o autor e o proprio
  // ato humano na porta; aqui o pedido do comprador muda sozinho). Sem esta linha o teste de
  // cobertura de entidades fica vermelho de proposito e `pedido_compra` apareceria cru no filtro.
  pedido_compra: 'Pedido de compra',
  perfil_almoxarifado_usuario: 'Perfil de usuário',
  // Etapa 27: o plano de inspeção do material (característica, nominal e os dois desvios) nasce
  // auditado — quem muda a tolerância muda, por número, qual peça reprova (RN-03). Mesma regra da
  // `categoria` acima: sem esta linha o teste de cobertura de entidades fica vermelho de propósito.
  // Etapa 134 (C36): a decisao de inspecao ganha linha propria na trilha (o documento e a inspecao, id da inspecao).
  inspecao: 'Inspeção',
  plano_inspecao: 'Plano de inspeção',
  recebimento: 'Recebimento',
  // Etapa 36 (RN-18): o excedente autorizado e ato do ITEM, nao do documento — o id que importa na
  // trilha e o do item que veio a mais. Auditar como `entidade: 'recebimento'` com o id do item em
  // `dados_novos` foi DESCARTADO: perde a precisao que a trilha existe para dar, por uma linha de
  // rotulo. Sem esta linha, `auditLabels.api.test.js` ("os 26 literais tem rotulo") fica vermelho
  // de proposito e a entidade nova apareceria crua no filtro da tela.
  recebimento_item: 'Item do recebimento',
  // Etapa 331 (RN-PC.20): o cadastro de departamentos do Compras audita com a entidade 'departamento' (routes/compras.js).
  departamento: 'Departamento',
  regra_aprovacao: 'Regra de aprovação', // Etapa 47 (T3)
  remessa_terceiro: 'Remessa a terceiro',
  requisicao: 'Requisição',
  reserva: 'Reserva',
  serie: 'Série',
  setor: 'Setor',
  setor_permissao: 'Permissão de setor',
  sobra: 'Sobra',
  solicitacao_compra: 'Solicitação de compra',
  sucateamento: 'Sucateamento',
  termo_responsabilidade: 'Termo de responsabilidade', // Etapa 180 (RN-180.02)
  tipo_material: 'Tipo de material',
});

/**
 * Grupos de acao: rotulo -> verbos crus. Um rotulo por grupo, e o rotulo e a CHAVE do filtro da
 * tela — por isso nenhum rotulo pode se repetir entre grupos.
 *
 * Os TRES grupos com mais de um verbo sao sinonimos medidos nesta base (RN-06), nao arrumacao
 * estetica: a mesma acao ganhou nome diferente em etapas diferentes, e sem agrupar a tela
 * mostraria duas opcoes para o mesmo ato e cada filtro traria METADE das linhas.
 *
 *   'Criação'  = CRIACAO + CRIAR                     (CRIAR so em purchaseService.js:33,381)
 *   'Edição'   = EDICAO + ATUALIZACAO + ATUALIZAR
 *   'Exclusão' = EXCLUSAO + DESATIVACAO
 *
 * O grupo 'Exclusão' merece nota porque uma versao anterior do plano mandava o CONTRARIO
 * (achado A7), com a justificativa de que "desativar e `ativo = 0` e e reversivel por
 * REATIVACAO". Medido: os DOIS sao `ativo = 0` (EXCLUSAO em tipo_material schema/rota :1765,
 * localizacao :1973, setor :2136, familia :2374; DESATIVACAO em material :635) — e a
 * reversibilidade aponta para o verbo OPOSTO ao que a frase dizia: REATIVACAO existe para
 * `localizacao` e `serie`, que recebem EXCLUSAO, e NAO existe para `material`, o unico que
 * recebe DESATIVACAO. Sao o mesmo ato com nome diferente por entidade. A inconsistencia do dado
 * continua visivel na legenda secundaria da linha, que mostra o verbo cru.
 */
const GRUPOS_ACAO = congelarGrupos([
  { rotulo: 'Criação', verbos: ['CRIACAO', 'CRIAR'] },
  { rotulo: 'Edição', verbos: ['EDICAO', 'ATUALIZACAO', 'ATUALIZAR'] },
  { rotulo: 'Exclusão', verbos: ['EXCLUSAO', 'DESATIVACAO'] },
  { rotulo: 'Reativação', verbos: ['REATIVACAO'] },
  { rotulo: 'Cópia', verbos: ['COPIA'] },
  { rotulo: 'Inclusão em lote', verbos: ['INCLUSAO_EM_LOTE'] },

  // Requisição / aprovação
  { rotulo: 'Aprovação', verbos: ['APROVACAO'] },
  { rotulo: 'Aprovação por valor', verbos: ['APROVACAO_VALOR'] },
  { rotulo: 'Aprovação de regra', verbos: ['APROVACAO_REGRA'] }, // Etapa 47 (T4)
  { rotulo: 'Rejeição', verbos: ['REJEICAO'] },
  { rotulo: 'Rejeição por valor', verbos: ['REJEICAO_VALOR'] },
  { rotulo: 'Cancelamento', verbos: ['CANCELAMENTO'] },
  { rotulo: 'Conclusão', verbos: ['CONCLUSAO'] },
  { rotulo: 'Encerramento', verbos: ['ENCERRAMENTO'] },
  { rotulo: 'Mudança de status', verbos: ['MUDANCA_STATUS'] },
  { rotulo: 'Regularização de séries', verbos: ['REGULARIZACAO_SERIES'] }, // Etapa 61
  { rotulo: 'Assinatura de entrega', verbos: ['ASSINATURA_ENTREGA'] },
  { rotulo: 'Entrega de EPI', verbos: ['ENTREGA_EPI'] }, // Etapa 178
  { rotulo: 'Devolução de EPI', verbos: ['DEVOLUCAO_EPI'] }, // Etapa 362 (RN-362.02)
  { rotulo: 'Devolução de EPI desfeita', verbos: ['DESFAZER_DEVOLUCAO_EPI'] }, // Etapa 377 (RN-377.14)
  { rotulo: 'Nova versão do termo', verbos: ['NOVA_VERSAO_TERMO'] }, // Etapa 180 (RN-180.02)
  { rotulo: 'Confirmação de recebimento', verbos: ['CONFIRMACAO_RECEBIMENTO'] },
  // Etapa 28: a separação passa a ter dono e a auditar (SEPARACAO, Task 1); a segunda
  // conferência e a liberação para retirada ganham verbo próprio (Task 2). Os três entram
  // juntos aqui para a Task 2 não reabrir este arquivo. A entidade continua `requisicao`:
  // a rodada é evento da requisição, não entidade nova.
  { rotulo: 'Separação', verbos: ['SEPARACAO'] },
  { rotulo: 'Conferência da separação', verbos: ['CONFERENCIA_SEPARACAO'] },
  { rotulo: 'Liberação para retirada', verbos: ['LIBERACAO_RETIRADA'] },
  { rotulo: 'Devolução à prateleira', verbos: ['DEVOLUCAO_CAIXA'] }, // Etapa 98 (T1)

  // Recebimento de material — os 5 verbos de transicao (receiptService, `acao.toUpperCase()`)
  // e o PROCESSAR_NOTA, que e gravado por outro caminho (processarNota).
  { rotulo: 'Início da conferência', verbos: ['INICIAR_CONFERENCIA'] },
  { rotulo: 'Fim da conferência', verbos: ['FINALIZAR_CONFERENCIA'] },
  { rotulo: 'Encaminhamento para compras', verbos: ['ENCAMINHAR_COMPRAS'] },
  { rotulo: 'Fim da etapa de compras', verbos: ['FINALIZAR_COMPRAS'] },
  { rotulo: 'Início do faturamento', verbos: ['INICIAR_FATURAMENTO'] },
  { rotulo: 'Processamento da nota', verbos: ['PROCESSAR_NOTA'] },
  { rotulo: 'Recebida', verbos: ['RECEBIDA'] },
  // Etapa 72 (D6): o estorno da entrada que tinha fechado a solicitacao de compra a devolve a
  // VINCULADO. Verbo proprio (conferido antes: 'REABERTA' nao estava em nenhum grupo).
  { rotulo: 'Solicitação reaberta (estorno)', verbos: ['REABERTA'] },
  // Etapa 42 (RN-E07): a entrada fisica que completa o pedido de compra grava
  // `pedidos_compra.status = 'recebido'` sozinha. Rotulo PROPRIO, e NAO agrupado com
  // 'Mudança de status': aquele grupo e de `lote`/`serie` (lotService:105,143, seriesService:316) e
  // agrupar juntaria, num filtro so, dois atos que nem entidade compartilham — a regra de agrupar
  // vale para SINONIMOS do mesmo ato (RN-06), nao para atos diferentes com nome parecido. O rotulo
  // diz "automático" de proposito: e o que permite ao comprador distinguir, na trilha, o fechamento
  // que o almoxarifado fez do que ele mesmo fez pelo `PATCH .../status`.
  { rotulo: 'Fechamento automático do pedido', verbos: ['STATUS_AUTOMATICO_RECEBIDO'] },
  // Etapa 71 (D1/D2): o estorno da entrada da nota DESCONTA a linha do pedido e REABRE o pedido que a
  // conta tinha fechado. Dois rotulos, e nao um: descontar acontece em todo estorno de entrada contra
  // pedido; reabrir so quando o status muda — "o que reabriu este mes" e pergunta propria.
  { rotulo: 'Recebido do pedido estornado', verbos: ['RECEBIDO_ESTORNADO'] },
  { rotulo: 'Reabertura automática do pedido', verbos: ['STATUS_AUTOMATICO_REABERTO'] },
  // Etapa 71, Fase 5: a porta manual do Compras (`PATCH /api/compras/pedidos/:id/status`) passou a
  // deixar trilha — e o que o estorno le para nao desfazer o fechamento do comprador (RN-E03).
  { rotulo: 'Mudança manual de status do pedido', verbos: ['STATUS_MANUAL_ALTERADO'] },
  // Etapa 329 (RN-PC.13b, RN-329.03): o PUT do pedido aprovado que mudou valor, quantidade ou fornecedor o devolve a pendente.
  { rotulo: 'Pedido voltou para aprovação', verbos: ['PEDIDO_VOLTOU_PARA_APROVACAO'] },
  // Etapa 36 (RN-18): quem autorizou receber ACIMA do pedido, e em que item. Sem esta linha o
  // cenario "TODO verbo gravavel tem rotulo" de `auditLabels.api.test.js` fica vermelho — a
  // varredura le o literal `acao: 'EXCEDENTE_AUTORIZADO'` do receiptService. E o mesmo buraco de
  // fiacao que a Etapa 30 pagou num fix-round por nao existir regua na epoca.
  { rotulo: 'Excedente autorizado', verbos: ['EXCEDENTE_AUTORIZADO'] },
  // Etapa 134 (C36, RN-05): a decisao da inspecao (o documento). Verbo proprio, e NAO o DECISAO_INSPECAO do motor (rotulado abaixo
  // como "(estoque)"): o motor grava o retido inteiro, sem aprovado x reprovado; esta linha e a que responde "quem decidiu o que".
  { rotulo: 'Inspeção decidida', verbos: ['INSPECAO_DECIDIDA'] },

  // Nao conformidade numerada (Etapa 43, RN-09) — TRES rotulos distintos, e NAO um grupo so.
  // Agrupar os tres num 'Nao conformidade' unico foi considerado e DESCARTADO pela mesma regra
  // escrita acima na nota do 'Fechamento automatico do pedido': agrupar vale para SINONIMOS do
  // mesmo ato (RN-06), nao para atos DIFERENTES de nome parecido. Aqui os tres sao atos distintos
  // com autores distintos — abrir pode ser do gancho automatico ou de quem viu o problema, decidir
  // e de quem responde pela qualidade (gate `decidir_nao_conformidade`) e cancelar so o sistema faz
  // (RN-05, quando a divergencia sumiu na reconferencia). Num grupo so, o filtro "Nao conformidade"
  // traria as tres coisas juntas e ninguem conseguiria listar "o que foi DECIDIDO neste mes", que
  // e a pergunta para a qual o documento existe.
  { rotulo: 'Não conformidade aberta', verbos: ['NC_ABERTA'] },
  { rotulo: 'Não conformidade decidida', verbos: ['NC_DECIDIDA'] },
  { rotulo: 'Não conformidade cancelada', verbos: ['NC_CANCELADA'] },
  // Etapa 45: QUARTO grupo, e pelo mesmo critério dos três acima — é ato distinto, com autor
  // distinto e gate próprio (`executar_encaminhamento`, que inclui COMPRAS, fora de
  // `decidir_nao_conformidade`). Juntá-lo a "decidida" apagaria a pergunta que esta etapa existe
  // para responder: "o que já foi de fato EXECUTADO", que é diferente de "o que foi decidido".
  { rotulo: 'Não conformidade executada', verbos: ['NC_EXECUTADA'] },

  // Conferência de inventário (routes/almoxarifado.js, ternário — invisível para a varredura)
  { rotulo: 'Contagem', verbos: ['CONTAGEM'] },
  { rotulo: 'Recontagem', verbos: ['RECONTAGEM'] },
  { rotulo: 'Regularização', verbos: ['REGULARIZACAO'] },
  { rotulo: 'Reencontro', verbos: ['REENCONTRO'] },

  // Estoque / série / ferramenta
  { rotulo: 'Ajuste', verbos: ['AJUSTE'] },
  { rotulo: 'Estorno de ajuste', verbos: ['ESTORNO_AJUSTE'] }, // Etapa 106 (RN-06): material de cliente
  { rotulo: 'Troca de dono', verbos: ['TROCA_DONO'] }, // Etapa 108 (RN-07): material de cliente
  { rotulo: 'Compensação', verbos: ['COMPENSACAO'] },
  { rotulo: 'Bloqueio', verbos: ['BLOQUEIO'] },
  { rotulo: 'Desbloqueio', verbos: ['DESBLOQUEIO'] },
  { rotulo: 'Empréstimo', verbos: ['EMPRESTIMO'] },
  { rotulo: 'Calibração', verbos: ['CALIBRACAO'] },
  { rotulo: 'Início de manutenção', verbos: ['MANUTENCAO_INICIO'] },
  { rotulo: 'Fim de manutenção', verbos: ['MANUTENCAO_FIM'] },
  { rotulo: 'Baixa de ferramenta', verbos: ['BAIXA'] }, // Etapa 177 (RN-177.05)
  { rotulo: 'Reversão de baixa', verbos: ['REVERSAO_BAIXA'] }, // Etapa 177 (RN-177.08)
  { rotulo: 'Ocorrência', verbos: ['OCORRENCIA'] },
  { rotulo: 'Expiração', verbos: ['EXPIRACAO'] },
  { rotulo: 'Liberação por vencimento', verbos: ['LIBERACAO_VENCIMENTO'] },
  { rotulo: 'Validade preenchida', verbos: ['VALIDADE_PREENCHIDA'] }, // Etapa 190 (RN-190.05): a Entrada preencheu o lote sem validade
  { rotulo: 'Validade redefinida', verbos: ['VALIDADE_REDEFINIDA'] }, // Etapa 190 (RN-190.06b): lote vazio, validade trocada
  { rotulo: 'Validade corrigida', verbos: ['VALIDADE_CORRIGIDA'] }, // Etapa 191 (RN-191.09): correcao com saldo, com justificativa
  { rotulo: 'Reenvio', verbos: ['REENVIAR'] },
  { rotulo: 'Estorno de entrada', verbos: ['ESTORNO_ENTRADA'] },
  { rotulo: 'Estorno de saída', verbos: ['ESTORNO_SAIDA'] },

  // Etapa 32 — anexos. Os verbos sao MAIUSCULOS e isso nao e estilo: a varredura de cobertura
  // deste vocabulario (auditLabels.api.test.js:60-61) usa `acao: '\K[A-Z_]+` e SO enxerga
  // maiuscula. Gravar 'anexar' minusculo no servico faria a acao escapar do `semRotulo`, o
  // teste ficaria verde, e a tela de auditoria mostraria o verbo cru ao lado de 'Criação'.
  // REMOVER_ANEXO em vez de REMOVER porque a trilha e lida meses depois: verbo generico nao diz
  // o que foi removido.
  { rotulo: 'Anexo enviado', verbos: ['ANEXAR'] },
  { rotulo: 'Anexo removido', verbos: ['REMOVER_ANEXO'] },
  // Fix-round da revisao adversarial: baixar tambem audita. E o controle compensatorio da B68 —
  // com "todo mundo baixa" e ids sequenciais, a trilha e o que separa "aberto" de "aberto e
  // invisivel". E o unico verbo do modulo que registra LEITURA.
  { rotulo: 'Anexo baixado', verbos: ['BAIXAR_ANEXO'] },

  // Remessa a terceiro
  { rotulo: 'Envio', verbos: ['ENVIO'] },
  { rotulo: 'Retorno', verbos: ['RETORNO'] },
  { rotulo: 'Retorno parcial', verbos: ['ESTADO_PARCIAL'] },
  { rotulo: 'Transformação', verbos: ['TRANSFORMACAO'] },
  { rotulo: 'Transferência', verbos: ['TRANSFERENCIA'] },

  // Tipos de MOVIMENTACAO — `stockService.js:1367-1372` audita `acao: tipo`, entao cada um dos
  // 18 de `movementTypes.js` vira verbo de auditoria. Sao invisiveis para qualquer varredura de
  // literal, e juntos sao a maior produtora de linhas do modulo.
  { rotulo: 'Entrada', verbos: ['ENTRADA'] },
  { rotulo: 'Entrada por compra', verbos: ['ENTRADA_COMPRA'] },
  { rotulo: 'Entrada manual', verbos: ['ENTRADA_MANUAL'] },
  { rotulo: 'Entrada por devolução', verbos: ['ENTRADA_DEVOLUCAO'] },
  { rotulo: 'Entrada de retalho', verbos: ['ENTRADA_RETALHO'] },
  { rotulo: 'Devolução', verbos: ['DEVOLUCAO'] },
  { rotulo: 'Ajuste positivo', verbos: ['AJUSTE_POSITIVO'] },
  { rotulo: 'Retorno de transformação', verbos: ['RETORNO_TRANSFORMACAO'] },
  { rotulo: 'Saída', verbos: ['SAIDA'] },
  { rotulo: 'Saída para produção', verbos: ['SAIDA_PRODUCAO'] },
  { rotulo: 'Saída para montagem', verbos: ['SAIDA_MONTAGEM'] },
  { rotulo: 'Saída para assistência', verbos: ['SAIDA_ASSISTENCIA'] },
  { rotulo: 'Ajuste negativo', verbos: ['AJUSTE_NEGATIVO'] },
  { rotulo: 'Sucata', verbos: ['SUCATA'] },
  { rotulo: 'Perda', verbos: ['PERDA'] },
  { rotulo: 'Devolução ao cliente', verbos: ['DEVOLUCAO_CLIENTE'] },
  { rotulo: 'Devolução ao fornecedor', verbos: ['DEVOLUCAO_FORNECEDOR'] },
  { rotulo: 'Perda em terceiro', verbos: ['PERDA_TERCEIRO'] },
  { rotulo: 'Consumo em terceiro', verbos: ['CONSUMO_TERCEIRO'] },
  // Etapa 134 (RN-06): os 11 tipos que o motor grava (`acao: tipo`) e que a tela mostrava CRUS — a regua de cobertura so lia os de
  // movementTypes (entrada, saida, devolucao) e deixava a retencao de fora. Agora o cenario le os tres vetores do schema.js.
  { rotulo: 'Reserva', verbos: ['RESERVA'] },
  { rotulo: 'Liberação de reserva', verbos: ['LIBERACAO_RESERVA'] },
  // Etapa 333 (B1710): o ajuste da separacao do item dividido grava AJUSTE_DESTINO (ajusteDaSeparacao.js); sem a linha a tela mostrava o verbo cru.
  { rotulo: 'Ajuste da separação', verbos: ['AJUSTE_DESTINO'] },
  { rotulo: 'Retrabalho', verbos: ['RETRABALHO'] },
  { rotulo: 'Quarentena', verbos: ['QUARENTENA'] },
  { rotulo: 'Liberação da inspeção', verbos: ['LIBERACAO_INSPECAO'] },
  { rotulo: 'Reprovação na inspeção', verbos: ['REPROVACAO_INSPECAO'] },
  { rotulo: 'Decisão de inspeção (estoque)', verbos: ['DECISAO_INSPECAO'] },
  { rotulo: 'Remessa a terceiro', verbos: ['REMESSA_TERCEIRO'] },
  { rotulo: 'Retorno de terceiro', verbos: ['RETORNO_TERCEIRO'] },
  { rotulo: 'Estorno', verbos: ['ESTORNO'] },
  { rotulo: 'Ajuste de inventário', verbos: ['AJUSTE_INVENTARIO'] },
]);

/**
 * Congelamento em PROFUNDIDADE (achado A8 da revisao). `Object.freeze` e RASO: congelar so o
 * array externo deixaria `GRUPOS_ACAO[0].verbos.push('X')` funcionar, e e justamente esse array
 * que a Task 2 espalha nos placeholders do `IN` — um push envenenaria o filtro em silencio.
 */
function congelarGrupos(grupos) {
  return Object.freeze(grupos.map((g) => Object.freeze({
    rotulo: g.rotulo,
    verbos: Object.freeze([...g.verbos]),
  })));
}

// Mapas de busca em `Map`, nao objeto literal: com objeto, `rotularAcao('constructor')` cairia
// no prototipo e devolveria uma FUNCAO no lugar do rotulo.
const MAPA_ACAO = new Map();
const MAPA_GRUPO = new Map();
for (const g of GRUPOS_ACAO) {
  if (MAPA_GRUPO.has(g.rotulo)) throw new Error(`rotulo de acao duplicado: ${g.rotulo}`);
  MAPA_GRUPO.set(g.rotulo, g.verbos);
  for (const v of g.verbos) {
    if (MAPA_ACAO.has(v)) throw new Error(`verbo em dois grupos: ${v}`);
    MAPA_ACAO.set(v, g.rotulo);
  }
}
const MAPA_ENTIDADE = new Map(Object.entries(ROTULOS_ENTIDADE));

/**
 * Verbo sem rotulo devolve ELE MESMO, nunca '' nem undefined: numa trilha de auditoria, sumir
 * com o verbo esconderia o ato. O teste de cobertura e que garante que isso nao acontece —
 * aqui e so a rede de seguranca de producao.
 */
function rotularAcao(verbo) {
  return MAPA_ACAO.get(verbo) || verbo;
}

function rotularEntidade(entidade) {
  return MAPA_ENTIDADE.get(entidade) || entidade;
}

/** Rotulo inexistente devolve [] — nunca undefined, que viraria crash no spread do filtro. */
function verbosDoGrupo(rotulo) {
  return MAPA_GRUPO.get(rotulo) || [];
}

/**
 * Aceita string JSON (e como a coluna TEXT `dados_*` chega do banco), objeto ja parseado, ou
 * null/undefined. Qualquer coisa que nao vire objeto simples — JSON quebrado, array, escalar —
 * conta como lado VAZIO: uma linha malformada nao pode derrubar a listagem inteira da auditoria.
 */
function ladoComoObjeto(valor) {
  if (valor === null || valor === undefined) return {};
  let obj = valor;
  if (typeof valor === 'string') {
    if (!valor.trim()) return {};
    try { obj = JSON.parse(valor); } catch (e) { return {}; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  return obj;
}

/**
 * O de/para de UMA linha de auditoria (RN-07) — a regua de LEITURA.
 *
 * UNIAO das chaves dos dois lados, na ordem "anteriores primeiro, depois as chaves novas".
 * Chave ausente de um lado vira `null` explicito; nenhum valor e transformado (RN-08: se um dia
 * gravarem segredo cru, o lugar de consertar e a ESCRITA). Os dois lados vazios dao `[]`, e a
 * tela mostra "sem detalhes registrados" — ha call sites que gravam nenhum dos dois
 * (receiptService.js:236-239, os 5 verbos de transicao).
 *
 * Limite conhecido e aceito: chave gravada com valor `null` fica indistinguivel de chave
 * ausente, porque as duas saem como `null`. Distinguir exigiria um sentinela na resposta, e o
 * ganho na tela seria nenhum.
 */
function alteracoesDaLinha(anteriores, novos) {
  const ant = ladoComoObjeto(anteriores);
  const nov = ladoComoObjeto(novos);
  const campos = [...new Set([...Object.keys(ant), ...Object.keys(nov)])];
  return campos.map((campo) => ({
    campo,
    de: Object.prototype.hasOwnProperty.call(ant, campo) ? ant[campo] : null,
    para: Object.prototype.hasOwnProperty.call(nov, campo) ? nov[campo] : null,
  }));
}

module.exports = {
  ROTULOS_ENTIDADE,
  GRUPOS_ACAO,
  rotularEntidade,
  rotularAcao,
  verbosDoGrupo,
  alteracoesDaLinha,
};
