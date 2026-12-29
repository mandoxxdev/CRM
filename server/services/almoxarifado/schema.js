/**
 * Schema initialization and migrations for almoxarifado v3
 */

const { dbRun, dbGet, dbAll } = require('./db');

const CATEGORIAS_SEED = [
  'Aço carbono', 'Aço inox', 'Chapas', 'Tubos', 'Perfis estruturais', 'Barras e eixos',
  'Componentes usinados', 'Motores elétricos', 'Redutores', 'Bombas', 'Válvulas', 'Conexões',
  'Pneumática', 'Hidráulica', 'Elétrica', 'Automação', 'Sensores e instrumentos', 'Rolamentos',
  'Retentores', 'Elementos de fixação', 'Solda e consumíveis', 'Pintura', 'EPIs', 'Ferramentas',
  'Materiais de montagem', 'Materiais fornecidos pelo cliente', 'Sucata e sobras reaproveitáveis',
];

const TIPOS_MATERIAL_ENUM = [
  'chapa', 'tubo', 'perfil', 'barra', 'motor', 'redutor', 'rolamento', 'valvula', 'conexao',
  'sensor', 'painel_eletrico', 'componente_pneumatico', 'tinta', 'consumivel', 'epi',
  'ferramenta', 'item_montagem', 'item_comprado', 'item_fabricado', 'item_cliente',
];

const TIPOS_LOCALIZACAO = [
  'Almoxarifado', 'Rua', 'Prateleira', 'Gaveta', 'Box', 'Área externa', 'Área de corte',
  'Área de montagem', 'Área de elétrica', 'Área de pintura', 'Área de expedição',
  'Área de materiais do cliente', 'Área de quarentena/inspeção',
  // Etapa 68 (D3): os dois tipos novos vao NO FIM — a ordem dos 13 antigos e contrato da tela.
  'Área de sucata', 'Área de devoluções',
];

// Etapa 68 (D2): registro das areas especiais, por ROTULO exato de TIPOS_LOCALIZACAO. A semantica
// e de SUGESTAO e AVISO — nenhuma recusa no motor (D1, licao B217). As frases do aviso saem de
// `stockService.avisoAreaEspecial`; `descricao` e o texto curto do Mapa. Descartado: coluna nova
// `area_especial` na localizacao (segunda fonte do mesmo fato que o `tipo` ja diz). Em-terceiros
// fica fora por decisao (D7): remessa e retencao, sem endereco fisico.
const AREAS_ESPECIAIS = {
  'Área de quarentena/inspeção': {
    chave: 'QUARENTENA',
    descricao: 'Guardar aqui não retém o material: ele continua disponível. Quem retém é a inspeção ou o bloqueio.',
  },
  'Área de expedição': {
    chave: 'EXPEDICAO',
    descricao: 'A separação da requisição não usa este endereço: a entrega baixa da origem separada.',
  },
  'Área de sucata': {
    chave: 'SUCATA',
    descricao: 'Guardar aqui não sucateia: o material continua no estoque até o sucateamento aprovado, que baixa daqui quando o saldo aqui cobre o sucateamento inteiro.',
  },
  'Área de devoluções': {
    chave: 'DEVOLUCOES',
    descricao: 'Guardar aqui não muda o estado do material: ele continua disponível.',
  },
  'Área de materiais do cliente': {
    chave: 'MATERIAIS_CLIENTE',
    descricao: 'Endereço para material de cliente. Material próprio guardado aqui gera aviso.',
  },
};

const UNIDADES_SEED = [
  ['UN', 'Unidade'], ['KG', 'Quilograma'], ['M', 'Metro'], ['M2', 'Metro quadrado'],
  ['M3', 'Metro cúbico'], ['L', 'Litro'], ['PC', 'Peça'], ['CX', 'Caixa'], ['RL', 'Rolo'],
  ['PAR', 'Par'], ['TON', 'Tonelada'], ['MM', 'Milímetro'],
];

const SETORES_REQUISICAO = [
  'Engenharia', 'Produção', 'Caldeiraria', 'Usinagem', 'Elétrica', 'Automação',
  'Montagem', 'Pintura', 'Expedição', 'Assistência técnica', 'Obras externas',
];

// Etapa 3 (design 2026-08-05, seção "Dados"): tipo único de requisição — usado em
// filtros, exibição e na regra do emergencial (EMERGENCIAL exige justificativa).
const TIPOS_REQUISICAO = [
  'CONSUMO', 'ORDEM_PRODUCAO', 'ORDEM_SERVICO', 'PROJETO', 'MONTAGEM',
  'INSTALACAO_EXTERNA', 'ASSISTENCIA_TECNICA', 'MANUTENCAO', 'DESENVOLVIMENTO',
  'ADMINISTRATIVO', 'EMERGENCIAL', 'FERRAMENTA', 'EPI', 'MATERIAL_CLIENTE',
];

// Etapa 48 (RN-01): urgencia da requisicao, LISTA FECHADA. Era texto livre no servidor, e so o select do
// formulario a escrevia (com estes tres). Critério de regra sobre enum aberto nunca casaria com o que
// entrasse por fora. Quem valida: requisitionCreateService.createRequisicao e o cadastro de regras.
const TIPOS_URGENCIA = ['NORMAL', 'URGENTE', 'CRITICO'];

// Etapa 36 (RN-11): fonte UNICA dos valores de `tipo_recebimento`. A coluna existe desde sempre
// (`recebCols`, "tipo_recebimento TEXT DEFAULT 'NOTA_FISCAL'") e aceitava QUALQUER string — medido
// por sonda na Fase 0: 'BANANA<script>' entrava com 201. Mora aqui, e nao em schemas.js, pelo mesmo
// motivo de TIPOS_REQUISICAO/TIPOS_MOVIMENTO: quem grava (receiptService) e quem valida (Zod) tem de
// ler a MESMA lista, senao a etapa cria duas definicoes do mesmo enum.
const TIPOS_RECEBIMENTO = ['NOTA_FISCAL', 'PEDIDO_COMPRA'];

const TIPOS_MOVIMENTO = [
  'ENTRADA_COMPRA', 'ENTRADA_MANUAL', 'ENTRADA_DEVOLUCAO', 'SAIDA_PRODUCAO',
  'SAIDA_MONTAGEM', 'SAIDA_ASSISTENCIA', 'TRANSFERENCIA', 'RESERVA', 'LIBERACAO_RESERVA',
  'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'SUCATA', 'PERDA', 'RETRABALHO',
  // Etapa 8, decisao 9: devolver ao cliente e SAIDA — o material sai do predio de volta para quem
  // e dele. NAO CONFUNDIR com a devolucao da Etapa 7 (tela /almoxarifado/devolucoes, tipo
  // ENTRADA_DEVOLUCAO), onde o material VOLTA para o estoque. Sao movimentos de direcoes OPOSTAS
  // com nomes parecidos — e a confusao mais provavel de quem ler este codigo depois.
  // Passa pelo motor de proposito: assim lote, serie e endereco funcionam, que e justamente o
  // que a ilha de materiais de cliente nao dava.
  'DEVOLUCAO_CLIENTE',
  // Etapa 45: a IRMA de DEVOLUCAO_CLIENTE, e vale ler as duas juntas. Devolver ao FORNECEDOR
  // tambem e SAIDA — o material reprovado sai do predio de volta para quem o entregou. A
  // diferenca entre as duas e de onde o material sai:
  //   - DEVOLUCAO_CLIENTE tira do DISPONIVEL (o material do cliente estava utilizavel);
  //   - DEVOLUCAO_FORNECEDOR tira do BLOQUEADO (a inspecao o reprovou e ele esta retido), e por
  //     isso baixa `quantidade_atual` E `quantidade_bloqueada` no MESMO UPDATE — molde de
  //     PERDA_TERCEIRO, pela mesma razao.
  // E as DUAS sao direcao OPOSTA a devolucao da Etapa 7 (tela /almoxarifado/devolucoes, tipo
  // ENTRADA_DEVOLUCAO), onde o material VOLTA para o estoque. Agora sao TRES nomes parecidos com
  // duas direcoes; o aviso que ja estava aqui vale em dobro.
  'DEVOLUCAO_FORNECEDOR',
  // Etapa 5 — quarentena. Simetria de BLOQUEIO/DESBLOQUEIO: mexem em coluna de retencao
  // sem tocar o fisico, porque o material esta no galpao o tempo todo.
  'QUARENTENA', 'LIBERACAO_INSPECAO', 'REPROVACAO_INSPECAO',
  // Etapa 5, correcao de review: uma decisao de inspecao pode aprovar parte e reprovar parte do
  // MESMO retido. LIBERACAO_INSPECAO + REPROVACAO_INSPECAO como duas chamadas independentes
  // abrem uma janela entre elas onde uma decisao concorrente pode consumir o em_inspecao pela
  // metade — DECISAO_INSPECAO baixa o retido inteiro e soma a parte reprovada em bloqueada no
  // MESMO UPDATE (ver stockService.js).
  'DECISAO_INSPECAO',
  // Etapa 8b: os quatro tipos da remessa a terceiros. Dois PARES com naturezas diferentes:
  //  - REMESSA_TERCEIRO / RETORNO_TERCEIRO sao RETENCAO (entram em TIPOS_RETENCAO abaixo): mexem
  //    so em quantidade_em_terceiros. quantidade_atual NAO muda porque o material continua sendo
  //    nosso — ele so nao esta no predio.
  //  - PERDA_TERCEIRO / CONSUMO_TERCEIRO sao SAIDA de verdade: baixam quantidade_atual E
  //    quantidade_em_terceiros no MESMO UPDATE. Sao o destino obrigatorio do que nao voltou
  //    (decisao 4 do design): PERDA_TERCEIRO = sumiu/foi danificado la; CONSUMO_TERCEIRO = virou
  //    cavaco, refugo de processo.
  //
  // Por que NAO reusar PERDA/SUCATA para a baixa: os dois estao em ownerRules.TIPOS_SAIDA_COM_DONO,
  // entao encerrar a remessa de uma chapa DE CLIENTE perdida no galvanizador passaria a exigir OS
  // ou projeto daquele cliente — que pode nao existir, e que a decisao 5 justamente isenta. E PERDA
  // baixaria so quantidade_atual, deixando quantidade_em_terceiros preso: o saldo orfao que a
  // decisao 4 existe para evitar.
  'REMESSA_TERCEIRO', 'RETORNO_TERCEIRO', 'PERDA_TERCEIRO', 'CONSUMO_TERCEIRO',
  // Etapa 8c (decisao 2 do design): o credito das pecas cortadas. E ENTRADA de verdade — credita
  // quantidade_atual e aceita custo_unitario, alimentando o custo medio pelo caminho que ja existe.
  //
  // Por que NAO reusar ENTRADA_MANUAL, em ordem de gravidade:
  //  1. DONO: ENTRADA_MANUAL nao tem logica de proprietario. A peca cortada de uma chapa do cliente
  //     X e do cliente X, e a Etapa 8 inteira existe para essa garantia nao depender de alguem
  //     lembrar. A guarda que impede converter material de cliente em patrimonio da GMP
  //     (ownerRules.assertMesmoDonoNaTransformacao) so tem onde se pendurar com tipo proprio.
  //  2. LIVRO: no extrato, ENTRADA_MANUAL faz a peca parecer ter aparecido do nada — o motivo real
  //     ("veio da chapa tal, remessa tal") some.
  //  3. ESTORNO: cancelar uma entrada manual nao sabe que existe uma baixa de chapa do outro lado.
  //
  // NAO entra em TIPOS_RETENCAO: se entrasse, o motor pularia o bloco fisico (a skip-list deriva de
  // TIPOS_RETENCAO) e a peca nunca seria creditada — com a movimentacao aparecendo no livro do
  // mesmo jeito, que e o pior modo de falhar desta etapa.
  'RETORNO_TRANSFORMACAO',
  // Etapa 9, Task 2: o credito do retalho/sobra aproveitavel gerado por um evento de corte. E'
  // ENTRADA de verdade — credita quantidade_atual — mas por um caminho DIFERENTE de
  // RETORNO_TRANSFORMACAO acima, porque a origem e' diferente: aquele nasce de uma remessa a
  // terceiro (galvanizador cortando chapa fora do predio); este nasce de um corte feito AQUI,
  // dentro do proprio almoxarifado, registrado pelo evento composto que a Task 3 constroi.
  //
  // Por que NAO reusar ENTRADA (nem ENTRADA_MANUAL), em ordem de gravidade:
  //  1. CUSTO: ENTRADA_MANUAL aceita custo_unitario e alimenta o custo medio (stockService.js,
  //     mesmo caminho de RETORNO_TRANSFORMACAO). O retalho tem de entrar a custo ZERO — mesmo
  //     tratamento conservador que TIPOS_RESULTADO.SOBRA ja recebe na transformacao (decisao 4 do
  //     design da 8c, comentario acima): o patrimonio nunca infla, e se o retalho for vendido como
  //     sucata um dia aparece como GANHO, nunca como perda inventada. Um tipo que reusa o caminho
  //     de custo de ENTRADA_MANUAL deixaria essa garantia dependendo de quem chama lembrar de
  //     nunca passar custo_unitario — exatamente o tipo de "aviso nao e mecanismo" que
  //     movementTypes.js documenta.
  //  2. LIVRO: no extrato, ENTRADA_MANUAL faz o retalho parecer ter aparecido do nada — a chapa
  //     que o originou, e a requisicao/OS onde a sobra ficou, somem.
  //  3. EMISSOR UNICO: so o evento composto do retalho (Task 3) pode emitir este tipo — por isso
  //     ele e' DEDICADO (TIPOS_DEDICADOS abaixo), nunca aceito pela rota generica de movimentacao.
  //     ENTRADA_MANUAL e' publica (qualquer POST na v2 com o gate `movimentar` cria uma), e um
  //     retalho tem de nascer sempre vinculado a origem que o evento composto registra.
  'ENTRADA_RETALHO',
  'ENTRADA', 'SAIDA', 'AJUSTE', 'DEVOLUCAO', 'ESTORNO',
  // Etapa 10: o ajuste que a conclusao da conferencia de inventario emite. Semantica IDENTICA a
  // AJUSTE (valor absoluto, ver stockService) — tipo SEPARADO so para poder ser DEDICADO
  // (TIPOS_DEDICADOS abaixo): a rota generica de Movimentacoes nunca aceita, so a conclusao da
  // conferencia (routes/almoxarifado.js) chama o motor direto com este tipo. Resolve a lacuna
  // nomeada desde a Etapa 7/8/8b (docs/almoxarifado-novidades-por-etapa.md, itens B1-B3): o
  // ajuste da conferencia passa a ter a MESMA guarda de retencao do AJUSTE avulso, em vez de
  // gravar por fora do motor sem validacao nenhuma.
  'AJUSTE_INVENTARIO',
];

// Tipos de RETENCAO: nao mexem no fisico (quantidade_atual), so nas colunas de retencao de
// materiais_almoxarifado (reservada/bloqueada/em_inspecao). Cada um tem um SERVICO dono, com o
// gate de permissao proprio e o registro paralelo que da lastro ao numero:
//   RESERVA / LIBERACAO_RESERVA        -> criarReserva/liberarReserva (`reservar`) + reservas_material_almoxarifado
//   BLOQUEIO / DESBLOQUEIO             -> inspectionService (`ajustar_estoque`), exige justificativa
//   QUARENTENA                         -> receiptService.aprovarRecebimento (`receber_material`) + retido no item
//   LIBERACAO_/REPROVACAO_/DECISAO_INSPECAO -> inspectionService.decidirInspecao (`inspecionar`) + inspecoes_recebimento
//   REMESSA_TERCEIRO / RETORNO_TERCEIRO -> thirdPartyService (`remessar_terceiro`)
//                                          + remessas/itens/retornos_remessa_item
// Por isso a rota generica de movimentacao NAO pode aceita-los (ver TIPOS_MOVIMENTO_ROTA em
// schemas.js): entrar por ela pula o gate certo E o registro paralelo, deixando o numero da
// coluna sem nada por tras.
//
// Etapa 8b: esta lista tambem DERIVA a skip-list do bloco fisico do motor (stockService.js). Ate
// a 8b as duas existiam em paralelo, letra por letra iguais (esta + TRANSFERENCIA), e todo tipo
// de retencao novo tinha de ser lembrado nos DOIS lugares — esquecer o segundo fazia o tipo cair
// no bloco fisico em silencio.
const TIPOS_RETENCAO = [
  'RESERVA', 'LIBERACAO_RESERVA',
  'BLOQUEIO', 'DESBLOQUEIO',
  'QUARENTENA', 'LIBERACAO_INSPECAO', 'REPROVACAO_INSPECAO', 'DECISAO_INSPECAO',
  'REMESSA_TERCEIRO', 'RETORNO_TERCEIRO',
];

// Tipos que exigem ROTA DEDICADA e por isso NAO entram na rota generica de movimentacao (mesma
// logica de TIPOS_RETENCAO acima, motivo diferente):
//   DEVOLUCAO_CLIENTE -> POST /materiais-cliente/devolucoes (gate `movimentar` + guarda do dono)
// Ele exige numero de documento de devolucao, que MovimentacaoSchema nao tem como campo
// obrigatorio, e so vale para material com proprietario. Entrar pela v2 significaria ou tornar o
// documento obrigatorio para todos os tipos (quebra tudo), ou fazer o motor validar campo que so
// existe para UM tipo (regra de um tipo espalhada pelo motor inteiro). A v2 tem gate `movimentar`,
// o mais amplo do modulo: aceitar o tipo la tornaria decorativas as exigencias proprias da rota
// dedicada — bastaria mandar {tipo:'DEVOLUCAO_CLIENTE'} para a v2 e sair material de cliente sem
// documento nenhum.
//   PERDA_TERCEIRO / CONSUMO_TERCEIRO -> PUT /remessas-terceiros/:id/encerrar (gate
//     `remessar_terceiro`). Sao SAIDA, entao nao sao pegos por TIPOS_RETENCAO — precisam ser
//     barrados aqui explicitamente. Aceita-los na v2 (gate `movimentar`, o mais amplo do modulo)
//     permitiria baixar material que esta no terceiro sem remessa nenhuma por tras, e sem o
//     destino/justificativa que o encerramento exige — o numero de quantidade_em_terceiros
//     ficaria sem nada que o explique. Mesmo criterio de DEVOLUCAO_CLIENTE: o tipo tem exigencias
//     proprias que a v2 tornaria decorativas.
//   RETORNO_TRANSFORMACAO -> POST /remessas-terceiros/:id/transformacoes (gate
//     `remessar_terceiro`). Mesmo criterio dos outros tres: aceita-lo na v2 (gate `movimentar`, o
//     mais amplo do modulo) permitiria criar peca cortada SEM remessa nenhuma por tras e SEM baixar
//     chapa alguma — estoque do nada, exatamente o que a mensagem de recusa da 8b dizia querer
//     evitar. Entrar aqui ja o tira da rota generica: TIPOS_MOVIMENTO_ROTA e DERIVADO desta lista
//     (schemas.js:54-56), nao ha segunda lista a lembrar.
//   ENTRADA_RETALHO (Etapa 9, Task 2) -> so o evento composto do retalho (Task 3) o emite. Mesmo
//     criterio de RETORNO_TRANSFORMACAO: aceita-lo na v2 (gate `movimentar`, o mais amplo do
//     modulo) permitiria creditar retalho do NADA — sem a chapa de origem baixada do outro lado,
//     sem o vinculo com a sobra e sem a guarda de dono que o evento composto carrega (retalho tem
//     de ter o MESMO dono da origem). Entrar aqui ja o tira da rota generica, pelo mesmo mecanismo
//     de derivacao — nao ha segunda lista a editar em schemas.js.
//   SUCATA (Etapa 9, Task 5) -> ate aqui era o unico tipo de descarte aceito na v2 (PERDA
//     continua, olhar abaixo). A spec 15 (retalhos e sucatas) exige um teste que hoje e
//     IMPOSSIVEL de escrever: "sucatear sem dupla aprovacao falha". Com SUCATA aberto na v2 —
//     gate `movimentar`, o mais amplo do modulo — bastava mandar {tipo:'SUCATA'} para sucatear
//     sem passar pela rota de sucateamento (Task 6/7), que e onde a dupla aprovacao vai morar:
//     a exigencia ficaria decorativa antes mesmo de existir. Mesmo precedente de DEVOLUCAO na
//     Etapa 7 (saiu do FORMULARIO, nao deste array — DEVOLUCAO comum nunca esteve aqui) e de
//     DEVOLUCAO_CLIENTE nesta mesma lista: o tipo ganhou exigencia propria (aprovacao dupla) que
//     so a rota dedicada pode cobrar. Os emissores legitimos (returnService, destino SUCATA da
//     devolucao; e o servico de sucateamento da Task 6/7) chamam stockService.registrarMovimentacao
//     DIRETO, por fora da v2 — TIPOS_DEDICADOS so gira a porta HTTP generica, nao o motor. PERDA
//     fica de fora desta lista de proposito: nao tem processo de aprovacao dupla na spec 15, e
//     tirar os dois juntos sem necessidade reduziria o formulario sem ganho nenhum.
//   AJUSTE_INVENTARIO (Etapa 10) -> so a conclusao da conferencia de inventario (Task 2) emite
//     este tipo, chamando stockService.registrarMovimentacao DIRETO, por fora da v2. Mesmo
//     criterio de SUCATA logo acima: aceita-lo na v2 (gate `movimentar`, o mais amplo do modulo)
//     bastaria mandar {tipo:'AJUSTE_INVENTARIO'} para gravar um ajuste "homologado por
//     conferencia" sem conferencia nenhuma por tras — a exigencia de que o valor venha de uma
//     contagem revisada ficaria decorativa.
/*
 * Etapa 45 — `DEVOLUCAO_FORNECEDOR`. ⚠️ ESTA ENTRADA E A GUARDA INTEIRA, e isso nao e obvio:
 * `TIPOS_MOVIMENTO_ROTA` (schemas.js:58) e DERIVADA por filter — TIPOS_MOVIMENTO menos ESTORNO,
 * menos TIPOS_RETENCAO, menos ESTA lista. Nao existe lista de permitidos a editar: o default e
 * ABERTO, e esquecer de entrar aqui entrega o tipo na rota generica.
 *
 * O que estaria aberto sem ela: `DEVOLUCAO_FORNECEDOR` desliga as DUAS guardas de saida (a do
 * disponivel e a de "material bloqueado nao pode ser utilizado"), porque o que ele baixa esta
 * justamente no bloqueado. Um ALMOXARIFE — gate `movimentar`, o mais amplo do modulo — mandaria
 * `{tipo:'DEVOLUCAO_FORNECEDOR'}` na v2 e apagaria material bloqueado sem documento nenhum.
 *
 * A revisao do plano previu exatamente este erro ("o modo de falhar e esquecer de optar por
 * fora"), e ele aconteceu mesmo assim na primeira escrita — o tipo foi parar duas vezes em
 * TIPOS_MOVIMENTO e nenhuma aqui. Quem pegou foi o cenario (5) de
 * `devolucaoFornecedorMotor.api.test.js`, que manda o tipo pela v2 e exige a recusa.
 */
const TIPOS_DEDICADOS = ['DEVOLUCAO_CLIENTE', 'PERDA_TERCEIRO', 'CONSUMO_TERCEIRO',
  'RETORNO_TRANSFORMACAO', 'ENTRADA_RETALHO', 'SUCATA', 'AJUSTE_INVENTARIO',
  'DEVOLUCAO_FORNECEDOR'];

/**
 * Classificacao da linha de resultado de uma TRANSFORMACAO (Etapa 8c, decisao 8 do design).
 *
 * PECA  — recebe o rateio do custo da chapa (decisao 4).
 * SOBRA — entra a custo ZERO, o tratamento conservador que ERP da a retalho: o patrimonio nunca
 *         infla, e se a sobra for vendida como sucata um dia, aparece como GANHO e nunca como
 *         perda inventada.
 *
 * O que "virou cavaco" NAO e resultado e nao tem linha: e a diferenca entre o consumido e o que
 * voltou, e ela ja esta baixada pelo CONSUMO_TERCEIRO da chapa. Nao precisa de destino novo em
 * DESTINOS_ENCERRAMENTO.
 *
 * Lista literal repetida em dois lugares diverge na primeira mudanca — e daqui que o Zod
 * (ResultadoTransformacaoSchema) e o servico (thirdPartyService.registrarTransformacao) leem.
 */
const TIPOS_RESULTADO = ['PECA', 'SOBRA'];

/**
 * Estados possiveis de uma sobra (Etapa 9, Task 1). Lista literal repetida em dois lugares
 * diverge na primeira mudanca — SobraUpdateSchema (Zod) le daqui, nao de um enum proprio, mesmo
 * criterio usado acima para TIPOS_RESULTADO.
 *
 * DISPONIVEL — pode ser consumida por outra requisicao/OS.
 * CONSUMIDA  — ja foi usada inteira (saiu do catalogo de sobras disponiveis).
 * SUCATEADA  — descartada como sucata, nao volta a ficar disponivel.
 */
const STATUS_SOBRA = ['DISPONIVEL', 'CONSUMIDA', 'SUCATEADA'];

const FAMILIAS_SEED = [
  ['PAR', 'Parafusos e Porcas', 'Elementos de fixação — parafusos, porcas e arruelas'],
  ['ROL', 'Rolamentos', 'Rolamentos e mancais'],
  ['VAL', 'Válvulas', 'Válvulas pneumáticas e hidráulicas'],
];

const SETORES_ALMOX_SEED = [
  ['Bancada', 'GAV', 'bancada', 1],
  ['Corredor A', 'A', 'corredor', 2],
  ['Corredor B', 'B', 'corredor', 3],
  ['Corredor C', 'C', 'corredor', 4],
  ['Área de Segurança', 'EPI', 'area', 5],
  ['Área de Ferramentas', 'FERR', 'area', 6],
  ['Área Externa', 'EXT', 'area', 7],
  ['Almoxarifado Principal', 'ALM', 'area', 8],
];

// Migrado de routes/almoxarifado.js (diff de segurança — Task 3): seed de tipos de
// material que só existia no callback do CREATE TABLE da rota.
const TIPOS_MATERIAL_ALMOX_SEED = [
  ['EPI', 'Equipamento de Proteção Individual', '🦺', '#f59e0b', 1, 1, 1, 1],
  ['Ferramenta', 'Ferramentas e utensílios controlados', '🔧', '#8b5cf6', 0, 1, 0, 1],
  ['Consumível', 'Materiais de uso contínuo', '📦', '#4facfe', 0, 0, 0, 0],
  ['Insumo', 'Matéria-prima e insumos de produção', '⚗️', '#1aa34a', 0, 0, 0, 0],
  ['Embalagem', 'Materiais de embalagem', '📫', '#06b6d4', 0, 0, 0, 0],
  ['Manutenção', 'Peças e materiais de manutenção', '⚙️', '#ef4444', 0, 0, 0, 0],
  ['Escritório', 'Material de escritório e papelaria', '📝', '#6b7280', 0, 0, 0, 0],
  ['Limpeza', 'Produtos de higiene e limpeza', '🧹', '#22c55e', 0, 0, 0, 0],
];

// Migrado de routes/almoxarifado.js (diff de segurança — Task 3): seed de localizações
// padrão que só existia no callback do CREATE TABLE da rota.
const LOCALIZACOES_ALMOX_SEED = [
  ['A-01', 'Prateleira A, Coluna 1', 'Corredor A'],
  ['A-02', 'Prateleira A, Coluna 2', 'Corredor A'],
  ['B-01', 'Prateleira B, Coluna 1', 'Corredor B'],
  ['B-02', 'Prateleira B, Coluna 2', 'Corredor B'],
  ['GAV-01', 'Gaveta 1', 'Bancada'],
  ['GAV-02', 'Gaveta 2', 'Bancada'],
  ['EPI', 'Armário de EPIs', 'Área de Segurança'],
  ['FERR', 'Painel de Ferramentas', 'Área de Ferramentas'],
];

async function safeAlter(db, sql) {
  try {
    await dbRun(db, sql);
  } catch (e) {
    if (/duplicate column name/i.test(e.message)) return;
    console.error('[almoxarifado-schema] ALTER falhou:', sql.trim().slice(0, 80), '—', e.message);
    throw e;
  }
}

/**
 * Etapa 178 (RN-178.01, RN-178.07; C1, I1, I2 da Fase 2): a entrega de EPI ao colaborador com a assinatura na tela.
 *
 * - O material ganha `ca_numero` e `ca_validade` (AAAA-MM-DD) — a NR-6 exige o CA na ficha.
 * - `entregas_epi_almoxarifado` e `evidencias_assinatura_almoxarifado` sao APPEND-ONLY no banco: os triggers BEFORE UPDATE e
 *   BEFORE DELETE abortam qualquer alteracao — a integridade e o que torna a assinatura evidencia (a usuaria de Compras:
 *   "o sistema deve garantir ... a integridade dos registros"). Por isso a gravacao nao faz UPDATE nenhum: `criado_em` vem do
 *   Node, inserido explicito (sem DEFAULT na coluna — o instante entra no hash, e o hash e calculado antes do INSERT).
 * - SEM FK para `usuarios` (I1): a exclusao de usuario (index.js) faz UPDATE em toda FK para `usuarios` e o trigger abortaria
 *   a exclusao — e reescreveria quem entregou. SEM FK para `colaboradores` (I2): a ficha usa o snapshot quando o colaborador
 *   e excluido. SEM FK para material e movimentacao, pela mesma razao (nenhum UPDATE em cascata pode tocar estas linhas).
 * - A evidencia e GENERICA (`contexto`, `contexto_id`): o termo de responsabilidade de ferramenta (RN-D) vai reusa-la.
 * - Fase 5 (revisao adversarial, critico 1): `sequencia` (UNIQUE, crescente, global da tabela) e `hash_anterior` (o
 *   `registro_sha256` da evidencia anterior) encadeiam as evidencias — apagar uma deixa lacuna, e os dois entram no HMAC. As
 *   colunas vao no CREATE e no safeAlter (bases de dev que ja tinham a tabela da T1; a linha antiga fica com `sequencia` NULL
 *   e a verificacao da cadeia a acusa como "fora da cadeia" — a etapa nao foi publicada antes da Fase 5).
 */
async function ensureEntregaEpi(db) {
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN ca_numero TEXT');
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN ca_validade DATE');
  // Etapa 361 (RN-361.01, B1783): os dias de uso do EPI (inteiro 1..3650; NULL = sem prazo de troca). Cadastro do Compras.
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN epi_dias_uso INTEGER');
  await dbRun(db, `CREATE TABLE IF NOT EXISTS entregas_epi_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    colaborador_id INTEGER NOT NULL,
    colaborador_nome TEXT NOT NULL,
    matricula TEXT,
    setor TEXT,
    material_id INTEGER NOT NULL,
    material_codigo TEXT NOT NULL,
    material_nome TEXT NOT NULL,
    ca_numero TEXT NOT NULL,
    ca_validade TEXT,
    quantidade REAL NOT NULL,
    tamanho TEXT,
    motivo TEXT,
    observacao TEXT,
    movimentacao_id INTEGER NOT NULL UNIQUE,
    entregue_por INTEGER,
    entregue_por_nome TEXT,
    criado_em TEXT NOT NULL,
    chave_idempotencia TEXT
  )`);
  // Fase 5 (M2): a chave que o front gera por tentativa de envio — o reenvio com a mesma chave devolve a entrega gravada.
  await safeAlter(db, 'ALTER TABLE entregas_epi_almoxarifado ADD COLUMN chave_idempotencia TEXT');
  // Etapa 361 (RN-361.02, B1784): os dias de uso DO MOMENTO da entrega (copiados do cadastro no INSERT — a tabela e append-only).
  // So por safeAlter (nao no CREATE): a ordem das colunas fica a mesma em base nova e em base antiga.
  await safeAlter(db, 'ALTER TABLE entregas_epi_almoxarifado ADD COLUMN dias_uso INTEGER');
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS ux_entregas_epi_chave_idempotencia
    ON entregas_epi_almoxarifado (chave_idempotencia) WHERE chave_idempotencia IS NOT NULL`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_entregas_epi_colaborador
    ON entregas_epi_almoxarifado (colaborador_id, criado_em)`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_entregas_epi_material
    ON entregas_epi_almoxarifado (material_id, criado_em)`);
  await dbRun(db, `CREATE TABLE IF NOT EXISTS evidencias_assinatura_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contexto TEXT NOT NULL,
    contexto_id INTEGER NOT NULL,
    colaborador_id INTEGER NOT NULL,
    colaborador_nome TEXT NOT NULL,
    matricula TEXT,
    cpf TEXT,
    arquivo TEXT NOT NULL,
    arquivo_sha256 TEXT NOT NULL,
    registro_sha256 TEXT NOT NULL,
    criado_por INTEGER,
    criado_por_nome TEXT,
    criado_em TEXT NOT NULL,
    sequencia INTEGER,
    hash_anterior TEXT,
    confirmado_por_matricula INTEGER,
    ip TEXT,
    user_agent TEXT,
    UNIQUE (contexto, contexto_id)
  )`);
  await safeAlter(db, 'ALTER TABLE evidencias_assinatura_almoxarifado ADD COLUMN sequencia INTEGER');
  await safeAlter(db, 'ALTER TABLE evidencias_assinatura_almoxarifado ADD COLUMN hash_anterior TEXT');
  // Fase 5 (importante 4): o colaborador confirma digitando a propria matricula; o ip e o user_agent da requisicao. No HMAC.
  await safeAlter(db, 'ALTER TABLE evidencias_assinatura_almoxarifado ADD COLUMN confirmado_por_matricula INTEGER');
  await safeAlter(db, 'ALTER TABLE evidencias_assinatura_almoxarifado ADD COLUMN ip TEXT');
  await safeAlter(db, 'ALTER TABLE evidencias_assinatura_almoxarifado ADD COLUMN user_agent TEXT');
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS ux_evidencias_assinatura_sequencia
    ON evidencias_assinatura_almoxarifado (sequencia)`);
  // Etapa 362 (RN-362.02 a .04, B1792): a devolucao de EPI — tabela propria, append-only como a entrega (os mesmos triggers), gravada DEPOIS
  // das duas pernas da quarentena (ENTRADA_DEVOLUCAO + BLOQUEIO, `referencia = numero`). Sem FK, pela razao da entrega (nenhum UPDATE em
  // cascata toca a linha). Etapa 377 (RN-377.09, B1872): a devolucao pode ser em PARTES — o `UNIQUE` de `entrega_id` saiu
  // (`permitirDevolucaoDeEpiEmPartes` refaz a tabela de antes) e o teto (entregue - ja devolvido) e conferido no comando que grava.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS devolucoes_epi_almoxarifado (${COLUNAS_DEVOLUCAO_EPI})`);
  await permitirDevolucaoDeEpiEmPartes(db);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_devolucoes_epi_entrega ON devolucoes_epi_almoxarifado (entrega_id)`);
  // Etapa 377 (RN-377.14, B1874): a devolucao desfeita continua gravada; o desfazer e outra linha, tambem so de inclusao. `devolucao_id` UNIQUE:
  // uma devolucao se desfaz uma vez.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS desfazimentos_devolucao_epi_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    devolucao_id INTEGER NOT NULL UNIQUE,
    devolucao_numero TEXT NOT NULL,
    entrega_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    motivo TEXT NOT NULL,
    desfeito_por INTEGER,
    desfeito_por_nome TEXT,
    desfeito_em TEXT NOT NULL
  )`);
  for (const tabela of ['entregas_epi_almoxarifado', 'evidencias_assinatura_almoxarifado', 'devolucoes_epi_almoxarifado',
    'desfazimentos_devolucao_epi_almoxarifado']) {
    for (const [nome, evento] of [['sem_update', 'UPDATE'], ['sem_delete', 'DELETE']]) {
      await dbRun(db, `CREATE TRIGGER IF NOT EXISTS trg_${tabela}_${nome} BEFORE ${evento} ON ${tabela}
        BEGIN SELECT RAISE(ABORT, 'evidencia de assinatura nao pode ser alterada'); END`);
    }
  }
}

const COLUNAS_DEVOLUCAO_EPI = `
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    entrega_id INTEGER NOT NULL,
    entrega_numero TEXT NOT NULL,
    colaborador_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    movimentacao_entrada_id INTEGER NOT NULL,
    movimentacao_bloqueio_id INTEGER NOT NULL,
    observacao TEXT,
    devolvido_por INTEGER,
    devolvido_por_nome TEXT,
    devolvido_em TEXT NOT NULL`;

/**
 * Etapa 377 (RN-377.09, B1872) — o banco de antes tem `entrega_id … UNIQUE` (uma devolucao por entrega), e o SQLite nao tira a restricao de uma
 * coluna: a tabela e refeita com as mesmas linhas e ids. Tudo numa transacao so — se cair no meio, fica a tabela de antes. O `DROP TABLE` leva
 * os triggers de so-inclusao; quem chama os cria de novo logo depois. Ja sem o UNIQUE, nao faz nada.
 */
async function permitirDevolucaoDeEpiEmPartes(db) {
  const tab = await dbGet(db, "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'devolucoes_epi_almoxarifado'");
  if (!tab || !/entrega_id\s+INTEGER\s+NOT\s+NULL\s+UNIQUE/i.test(String(tab.sql))) return;
  const cols = `id, numero, entrega_id, entrega_numero, colaborador_id, material_id, quantidade, movimentacao_entrada_id, movimentacao_bloqueio_id,
    observacao, devolvido_por, devolvido_por_nome, devolvido_em`;
  const corpo = `DROP TABLE IF EXISTS devolucoes_epi_almoxarifado_nova;
CREATE TABLE devolucoes_epi_almoxarifado_nova (${COLUNAS_DEVOLUCAO_EPI});
INSERT INTO devolucoes_epi_almoxarifado_nova (${cols}) SELECT ${cols} FROM devolucoes_epi_almoxarifado;
DROP TABLE devolucoes_epi_almoxarifado;
ALTER TABLE devolucoes_epi_almoxarifado_nova RENAME TO devolucoes_epi_almoxarifado;`;
  if (typeof db.execEmTransacao === 'function') { await db.execEmTransacao(corpo); return; }
  await new Promise((resolve, reject) => {
    db.exec(`BEGIN IMMEDIATE;\n${corpo}\nCOMMIT;`, (err) => {
      if (!err) { resolve(); return; }
      db.exec('ROLLBACK;', () => reject(err));
    });
  });
}

/**
 * Etapa 180 (RN-180.02, C1 da revisao da Fase 2) — o termo de responsabilidade de ferramenta.
 * - `termos_responsabilidade_versao`: o TEXTO do termo, versionado. Vigente = maior `versao` do `tipo`. Cada troca e uma versao
 *   nova (o emprestimo guarda a que o colaborador assinou). Append-only (triggers); SEM FK para `usuarios` (I1 da 178: a exclusao
 *   de usuario faz UPDATE nas FKs e o trigger abortaria). A semente v1 (FERRAMENTA) e um texto PROVISORIO marcado como tal — a
 *   empresa nao forneceu o termo (letra B); o administrador troca pela tela.
 * - `termos_emprestimo_ferramenta`: a FOTOGRAFIA congelada do termo assinado (C1) — snapshot da ferramenta e do colaborador, a
 *   versao e o hash do texto, quem registrou e quando. O HMAC da evidencia cobre esta linha (nada do emprestimo vivo nem da
 *   ferramenta viva: a devolucao, a ocorrencia e o PUT /ferramentas/:id mudam aqueles). Append-only; SEM FK nenhuma (molde
 *   `entregas_epi_almoxarifado`). A existencia da linha e a marca "emprestimo com termo".
 */
const TEXTO_TERMO_PROVISORIO = 'TEXTO PROVISÓRIO — substituir pelo termo da empresa.\n\n'
  + 'Declaro que recebi a ferramenta ou equipamento identificado neste termo, em condições de uso, e me comprometo a: '
  + 'utilizá-lo somente nas atividades da empresa; zelar pela sua guarda e conservação; comunicar imediatamente ao '
  + 'almoxarifado qualquer avaria, perda ou extravio; e devolvê-lo ao almoxarifado na data prevista ou quando solicitado.';

async function ensureTermoFerramenta(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS termos_responsabilidade_versao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL,
    versao INTEGER NOT NULL,
    texto TEXT NOT NULL,
    texto_sha256 TEXT NOT NULL,
    criado_por INTEGER,
    criado_por_nome TEXT,
    criado_em TEXT NOT NULL,
    UNIQUE (tipo, versao)
  )`);
  await dbRun(db, `CREATE TABLE IF NOT EXISTS termos_emprestimo_ferramenta (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    emprestimo_id INTEGER NOT NULL UNIQUE,
    ferramenta_id INTEGER NOT NULL,
    ferramenta_codigo_patrimonio TEXT,
    ferramenta_numero_serie TEXT,
    ferramenta_nome TEXT,
    colaborador_id INTEGER NOT NULL,
    colaborador_nome TEXT NOT NULL,
    matricula TEXT,
    setor TEXT,
    termo_versao INTEGER NOT NULL,
    texto_sha256 TEXT NOT NULL,
    data_prevista_devolucao TEXT,
    criado_por INTEGER,
    criado_por_nome TEXT,
    criado_em TEXT NOT NULL,
    chave_idempotencia TEXT
  )`);
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS ux_termos_emprestimo_chave
    ON termos_emprestimo_ferramenta (chave_idempotencia) WHERE chave_idempotencia IS NOT NULL`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_termos_emprestimo_colaborador
    ON termos_emprestimo_ferramenta (colaborador_id, criado_em)`);
  // A semente: so quando o tipo nao tem versao nenhuma (idempotente no boot; nunca sobrescreve o texto do administrador).
  await dbRun(db, `INSERT INTO termos_responsabilidade_versao (tipo, versao, texto, texto_sha256, criado_por, criado_por_nome, criado_em)
    SELECT 'FERRAMENTA', 1, ?, ?, NULL, 'Sistema (texto provisório)', ?
    WHERE NOT EXISTS (SELECT 1 FROM termos_responsabilidade_versao WHERE tipo = 'FERRAMENTA')`,
  [TEXTO_TERMO_PROVISORIO, require('crypto').createHash('sha256').update(TEXTO_TERMO_PROVISORIO).digest('hex'),
    new Date().toISOString()]);
  for (const tabela of ['termos_responsabilidade_versao', 'termos_emprestimo_ferramenta']) {
    for (const [nome, evento] of [['sem_update', 'UPDATE'], ['sem_delete', 'DELETE']]) {
      await dbRun(db, `CREATE TRIGGER IF NOT EXISTS trg_${tabela}_${nome} BEFORE ${evento} ON ${tabela}
        BEGIN SELECT RAISE(ABORT, 'termo de responsabilidade nao pode ser alterado'); END`);
    }
  }
}

/** Base tables from almoxarifado.js — ensure they exist before v3 migrations (avoids startup race). */
async function ensureBaseTables(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS materiais_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    descricao TEXT,
    categoria TEXT DEFAULT 'OUTROS',
    unidade TEXT DEFAULT 'UN',
    foto TEXT,
    localizacao TEXT,
    quantidade_atual REAL DEFAULT 0,
    quantidade_minima REAL DEFAULT 0,
    quantidade_maxima REAL DEFAULT 0,
    custo_unitario REAL DEFAULT 0,
    fornecedor_principal TEXT,
    codigo_fornecedor TEXT,
    ncm TEXT,
    especificacoes TEXT,
    observacoes TEXT,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS movimentacoes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    quantidade REAL NOT NULL,
    saldo_anterior REAL NOT NULL,
    saldo_posterior REAL NOT NULL,
    motivo TEXT,
    referencia TEXT,
    observacoes TEXT,
    usuario_id INTEGER,
    usuario_nome TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS conferencias_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'ABERTO',
    responsavel_id INTEGER,
    responsavel_nome TEXT,
    data_inicio DATETIME DEFAULT CURRENT_TIMESTAMP,
    data_fim DATETIME,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_conferencia_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conferencia_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade_sistema REAL NOT NULL,
    quantidade_contada REAL,
    divergencia REAL,
    ajustado INTEGER DEFAULT 0,
    observacoes TEXT,
    FOREIGN KEY (conferencia_id) REFERENCES conferencias_almoxarifado(id),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS configuracoes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chave TEXT UNIQUE NOT NULL,
    valor TEXT,
    descricao TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by TEXT
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS tipos_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    descricao TEXT,
    icone TEXT DEFAULT '📦',
    cor TEXT DEFAULT '#4facfe',
    requer_assinatura INTEGER DEFAULT 0,
    requer_termo INTEGER DEFAULT 0,
    is_epi INTEGER DEFAULT 0,
    is_controlado INTEGER DEFAULT 0,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS localizacoes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    descricao TEXT,
    setor TEXT,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS requisicoes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    solicitante_id INTEGER NOT NULL,
    solicitante_nome TEXT NOT NULL,
    departamento TEXT,
    os_referencia TEXT,
    urgencia TEXT DEFAULT 'NORMAL',
    status TEXT DEFAULT 'PENDENTE',
    observacoes TEXT,
    justificativa_urgencia TEXT,
    aprovador_id INTEGER,
    aprovador_nome TEXT,
    data_aprovacao DATETIME,
    data_entrega DATETIME,
    rejeicao_motivo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_requisicao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade_solicitada REAL NOT NULL,
    quantidade_atendida REAL DEFAULT 0,
    observacoes TEXT,
    FOREIGN KEY (requisicao_id) REFERENCES requisicoes_almoxarifado(id),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);
}

const MIGRATION_CRIAR_ALMOXARIFADO_GERAL = 'criar_almoxarifado_geral';

/**
 * Ledger de migração: cria o almoxarifado "ALM-GERAL" (idempotente via INSERT OR IGNORE)
 * e vincula a ele todas as localizações ainda sem almoxarifado_id — incluindo as seedadas
 * no próprio initSchema. Roda uma única vez (marcada em schema_migrations_almoxarifado);
 * chamadas seguintes do initSchema são no-op. Segue o padrão de migrateHistoricoNullableMaterial.
 */
async function migrateCriarAlmoxarifadoGeral(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_CRIAR_ALMOXARIFADO_GERAL]);
  if (applied) return;

  const tableRow = await dbGet(db,
    `SELECT name FROM sqlite_master WHERE type='table' AND name='localizacoes_almoxarifado'`);
  if (!tableRow) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_CRIAR_ALMOXARIFADO_GERAL]);
    return;
  }

  await dbRun(db, `INSERT OR IGNORE INTO almoxarifados (codigo, nome, descricao)
    VALUES ('ALM-GERAL', 'Almoxarifado Geral', 'Almoxarifado padrão criado automaticamente na migração inicial')`);
  const geral = await dbGet(db, `SELECT id FROM almoxarifados WHERE codigo = 'ALM-GERAL'`);
  if (geral) {
    await dbRun(db, 'UPDATE localizacoes_almoxarifado SET almoxarifado_id = ? WHERE almoxarifado_id IS NULL', [geral.id]);
  }

  // OR IGNORE: escrito quando o boot rodava duas execucoes de initSchema intercaladas (routes/almoxarifado.js
  // + extended.js runInitSchemaWithRetry) e as duas passavam pelo `if (applied) return;` acima. Desde a
  // Etapa 107 (G16) o initSchema e single-flight por conexao e isso nao acontece mais; o OR IGNORE fica
  // como defesa barata para quem chamar a migracao fora do initSchema.
  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_CRIAR_ALMOXARIFADO_GERAL]);
  console.log('✅ Migração criar_almoxarifado_geral aplicada (ALM-GERAL criado e localizações vinculadas)');
}

const MIGRATION_BACKFILL_ITEM_EM_INSPECAO = 'backfill_quantidade_em_inspecao_item';

/**
 * Backfill (correcao de review, Etapa 5): `quantidade_em_inspecao` em
 * `recebimentos_material_itens_almoxarifado` nasceu com DEFAULT 0. Num banco onde a Task 3/4 ja
 * rodou ANTES desta coluna existir, um item retido em quarentena fica com 0 na coluna nova
 * enquanto o pool do material (`materiais_almoxarifado.quantidade_em_inspecao`) ainda segura a
 * retencao — o item some da fila (`listarInspecoesPendentes`) e `decidirInspecao` recusa com 400
 * mesmo havendo saldo retido esperando por ele. So sai por SQL cru sem este backfill.
 *
 * Criterio: para cada item, soma as movimentacoes `QUARENTENA` que citam o MESMO
 * (`recebimento_id`, `material_id`) do item — e exatamente isso que `darEntradaEstoque` grava
 * quando o item retem. So aplica quando esse par e INEQUIVOCO (exatamente um item daquele
 * recebimento tem aquele material) — se dois itens do MESMO recebimento compartilharem o MESMO
 * material (incomum: um recebimento normalmente tem um item por material), a movimentacao nao
 * carrega `recebimento_item_id` para desambiguar quem reteve o que, e esses casos ficam de fora
 * (permanecem em 0 — limitacao conhecida, documentada no relatório da task, não um critério
 * inventado). Itens que já têm decisão registrada (linha em
 * `inspecoes_recebimento_almoxarifado`) NÃO recebem backfill: já foram decididos por um caminho
 * anterior que baixou o pool do material por conta própria, então continuar em 0 está correto.
 *
 * Idempotente pelo ledger (roda uma única vez) — mas o próprio UPDATE também é seguro de
 * reexecutar: a cláusula `NOT EXISTS` já exclui itens legitimamente decididos.
 */
async function migrateBackfillItemQuantidadeEmInspecao(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_ITEM_EM_INSPECAO]);
  if (applied) return;

  const colInfo = await dbGet(db,
    `SELECT name FROM pragma_table_info('recebimentos_material_itens_almoxarifado') WHERE name = 'quantidade_em_inspecao'`);
  if (!colInfo) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_BACKFILL_ITEM_EM_INSPECAO]);
    return;
  }

  const result = await dbRun(db, `
    UPDATE recebimentos_material_itens_almoxarifado
    SET quantidade_em_inspecao = (
      SELECT SUM(mov.quantidade) FROM movimentacoes_almoxarifado mov
      WHERE mov.tipo = 'QUARENTENA'
        AND mov.recebimento_id = recebimentos_material_itens_almoxarifado.recebimento_id
        AND mov.material_id = recebimentos_material_itens_almoxarifado.material_id
    )
    WHERE COALESCE(quantidade_em_inspecao, 0) = 0
      AND EXISTS (
        SELECT 1 FROM movimentacoes_almoxarifado mov
        WHERE mov.tipo = 'QUARENTENA'
          AND mov.recebimento_id = recebimentos_material_itens_almoxarifado.recebimento_id
          AND mov.material_id = recebimentos_material_itens_almoxarifado.material_id
      )
      AND NOT EXISTS (
        SELECT 1 FROM inspecoes_recebimento_almoxarifado insp
        WHERE insp.recebimento_item_id = recebimentos_material_itens_almoxarifado.id
      )
      AND 1 = (
        SELECT COUNT(*) FROM recebimentos_material_itens_almoxarifado ri2
        WHERE ri2.recebimento_id = recebimentos_material_itens_almoxarifado.recebimento_id
          AND ri2.material_id = recebimentos_material_itens_almoxarifado.material_id
      )
  `);

  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_ITEM_EM_INSPECAO]);
  if (result.changes > 0) {
    console.log(`✅ Migração backfill_quantidade_em_inspecao_item aplicada (${result.changes} item(ns) retroativo(s))`);
  }
}

const MIGRATION_BACKFILL_LIBERACAO_NC = 'backfill_liberacao_nc_inspecoes_antigas';

/**
 * Backfill da Etapa 44 (RN-03): marca TODAS as inspecoes que ja existiam como "ja liberadas".
 *
 * ⚠️ UM UPDATE QUE CARIMBA TUDO PARECE ERRADO — e nao e. Sem ele, a Etapa 44 sai com uma porta
 * lateral CRITICAL, achada pela Fase 2: `abrirNaoConformidadeManual` (Etapa 43) deixa um perfil
 * QUALIDADE abrir, a mao, uma NC apontando para QUALQUER inspecao da historia — `resolverFato` so
 * exige que a inspecao exista, nao checa reprovada, nem data, nem autoria. Com a coluna nascendo
 * NULL em todas elas, cada reprovacao ja arquivada viraria um VALE-DESBLOQUEIO no valor da
 * propria reprovada, cobravel contra o pool bloqueado do material — que pode estar bloqueado por
 * outra coisa inteiramente (um bloqueio avulso de inventario, por exemplo). Ou seja: um caminho
 * para mexer em saldo sem `ajustar_estoque` e sem passar por `POST /materiais/:id/desbloquear`.
 *
 * Carimbar tudo e o que torna verdadeira a frase "esta etapa nao retroage": a liberacao so vale
 * para inspecao decidida DEPOIS do deploy, que e a unica cujo bloqueio nasceu sob esta regra.
 * Nao ha perda: nenhuma NC anterior a esta etapa jamais liberou nada — a liberacao nao existia.
 *
 * A defesa em profundidade e a RN-09 (so NC aberta AUTOMATICAMENTE libera). As duas ficam de
 * proposito: a RN-09 depende de raciocinio sobre quantas NCs automaticas podem existir por
 * inspecao, e este carimbo nao depende de raciocinio nenhum.
 *
 * ── A BARREIRA SAO DUAS, E A SEGUNDA É A QUE IMPORTA ────────────────────────────────────────
 * O ledger impede a re-execucao no caso normal. **Mas ele era a UNICA barreira, e isso era um
 * furo** (achado da revisao adversarial): perdida a linha do ledger — restauracao de backup,
 * limpeza de tabela, um `DELETE` distraido —, o proximo boot rodava `initSchema` de novo e
 * carimbava as inspecoes RECENTES, que ainda nao tinham sido decididas. O efeito e o pior
 * residual que o design desta etapa nomeia: decidir devolve 200 dizendo *"ja havia sido
 * liberado"* com o material **preso**, em silencio e sem caminho de volta.
 *
 * Por isso a barreira real e ESTRUTURAL: `jaExistia` diz se a coluna existia ANTES do `safeAlter`
 * desta rodada. Se existia, esta instalacao ja passou pela migracao — e o backfill **nunca mais
 * roda**, tenha o ledger a linha ou nao. So carimba na rodada em que a coluna NASCE, que e a
 * unica em que "todas as inspecoes da tabela sao antigas" e verdade por construcao. Em banco novo
 * a coluna tambem nasce, e a tabela esta vazia: carimba zero linhas.
 */
async function migrateBackfillLiberacaoNcInspecoesAntigas(db, jaExistia = false) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_LIBERACAO_NC]);
  if (applied) return;

  // A barreira estrutural (ver o cabeçalho): a coluna já existia antes desta rodada, logo esta
  // instalação já passou pela migração. Registra no ledger e sai SEM carimbar — se chegou aqui
  // com o ledger vazio, ele foi perdido, e carimbar agora atingiria inspeções recentes.
  if (jaExistia) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_BACKFILL_LIBERACAO_NC]);
    return;
  }

  const colInfo = await dbGet(db,
    `SELECT name FROM pragma_table_info('inspecoes_recebimento_almoxarifado') WHERE name = 'liberacao_nc_em'`);
  if (!colInfo) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_BACKFILL_LIBERACAO_NC]);
    return;
  }

  const result = await dbRun(db, `UPDATE inspecoes_recebimento_almoxarifado
    SET liberacao_nc_em = CURRENT_TIMESTAMP
    WHERE liberacao_nc_em IS NULL`);

  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_LIBERACAO_NC]);
  if (result.changes > 0) {
    console.log(`✅ Migração backfill_liberacao_nc_inspecoes_antigas aplicada (${result.changes} inspeção(ões) anterior(es) marcada(s) como não liberáveis)`);
  }
}

const MIGRATION_BACKFILL_PEDIDO_FECHADO_AUTO = 'backfill_pedido_fechado_automaticamente';

/** Os status para onde a reabertura do estorno pode voltar — espelho de `STATUS_REABERTURA` do receiptService. */
const STATUS_REABERTURA_PEDIDO = ['pendente', 'aprovado', 'em_analise', 'enviado'];
const TRILHAS_DE_STATUS_PEDIDO = ['STATUS_AUTOMATICO_RECEBIDO', 'STATUS_AUTOMATICO_REABERTO', 'STATUS_MANUAL_ALTERADO'];

/**
 * Etapa 122 (C255a, B788) — o legado de `pedidos_compra.fechado_automaticamente_de`.
 *
 * Ate a 122 o "este `recebido` e do fechamento automatico" era a ULTIMA trilha de status do pedido na Auditoria (Etapa 71,
 * `destinoDaReabertura`). A coluna passa a ser o estado; esta migracao a preenche, uma vez, para os pedidos que ja estavam
 * `recebido` no deploy: a ultima trilha entre as tres de status e a automatica -> a coluna recebe o `dados_anteriores.status`
 * dela (normalizado como a leitura antiga: fora da lista, ou ilegivel, `pendente`). Qualquer outra (manual, reabertura) ou
 * nenhuma -> fica NULL, que e o que a leitura antiga decidia.
 *
 * LEDGER, e nao "so quando a coluna nasce" (`jaExistia`, a barreira da Etapa 44): em producao a coluna nasce pelo `index.js`
 * (callback do CREATE, antes deste initSchema), e o backfill nunca rodaria. Re-executar (ledger perdido) e quase inofensivo:
 * depois do deploy todo fechamento grava a coluna, e so um pedido cuja ULTIMA trilha e a automatica sem a coluna seria tocado
 * (um PATCH manual com as duas trilhas falhando — declarado). Sem a tabela do Compras (banco novo, o initSchema chegou antes
 * do CREATE do core): grava o ledger e sai — nao ha legado. Exportada para o teste (RN-09).
 */
async function migrateBackfillPedidoFechadoAutomaticamente(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  const applied = await dbGet(db, 'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_PEDIDO_FECHADO_AUTO]);
  if (applied) return;
  const marcar = () => dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_PEDIDO_FECHADO_AUTO]);
  const coluna = await dbGet(db,
    `SELECT name FROM pragma_table_info('pedidos_compra') WHERE name = 'fechado_automaticamente_de'`);
  if (!coluna) { await marcar(); return; }

  const ph = TRILHAS_DE_STATUS_PEDIDO.map(() => '?').join(', ');
  const candidatos = await dbAll(db, `SELECT p.id, p.updated_at,
      (SELECT a.id FROM auditoria_log_almoxarifado a WHERE a.entidade = 'pedido_compra' AND a.entidade_id = p.id
        AND a.acao IN (${ph}) ORDER BY a.id DESC LIMIT 1) AS trilha_id,
      (SELECT a.acao FROM auditoria_log_almoxarifado a WHERE a.entidade = 'pedido_compra' AND a.entidade_id = p.id
        AND a.acao IN (${ph}) ORDER BY a.id DESC LIMIT 1) AS acao,
      (SELECT a.dados_anteriores FROM auditoria_log_almoxarifado a WHERE a.entidade = 'pedido_compra' AND a.entidade_id = p.id
        AND a.acao IN (${ph}) ORDER BY a.id DESC LIMIT 1) AS anteriores
    FROM pedidos_compra p
    WHERE LOWER(COALESCE(p.status, '')) = 'recebido' AND p.fechado_automaticamente_de IS NULL`,
  [...TRILHAS_DE_STATUS_PEDIDO, ...TRILHAS_DE_STATUS_PEDIDO, ...TRILHAS_DE_STATUS_PEDIDO]);
  let n = 0;
  for (const c of candidatos) {
    if (c.acao !== 'STATUS_AUTOMATICO_RECEBIDO') continue; // eslint-disable-line no-continue
    let anterior = '';
    try { anterior = String((JSON.parse(c.anteriores || 'null') || {}).status || '').toLowerCase(); } catch (_) { anterior = ''; }
    const destino = STATUS_REABERTURA_PEDIDO.includes(anterior) ? anterior : 'pendente';
    // Fase 5 (r2 M2): o initSchema roda sem await antes do `listen` — um PATCH manual (ou outro ato no pedido) entre a leitura
    // acima e este UPDATE vence: grava so se o pedido nao mudou (`updated_at`) e nenhuma trilha de status nova apareceu.
    // eslint-disable-next-line no-await-in-loop
    const r = await dbRun(db, `UPDATE pedidos_compra SET fechado_automaticamente_de = ?
      WHERE id = ? AND fechado_automaticamente_de IS NULL AND LOWER(COALESCE(status, '')) = 'recebido'
        AND COALESCE(updated_at, '') = COALESCE(?, '')
        AND NOT EXISTS (SELECT 1 FROM auditoria_log_almoxarifado a WHERE a.entidade = 'pedido_compra' AND a.entidade_id = ?
          AND a.acao IN (${ph}) AND a.id > ?)`, [destino, c.id, c.updated_at, c.id, ...TRILHAS_DE_STATUS_PEDIDO, c.trilha_id]);
    n += r.changes || 0;
  }
  await marcar();
  if (n > 0) console.log(`✅ Migração ${MIGRATION_BACKFILL_PEDIDO_FECHADO_AUTO} aplicada (${n} pedido(s) fechado(s) automaticamente)`);
}

const MIGRATION_BACKFILL_CONFERENCIA_FINALIZADA = 'backfill_conferencia_finalizada_em';

/**
 * Etapa 122 (C255b, B788) — o legado de `recebimentos_material_almoxarifado.conferencia_finalizada_em`: o recebimento com a
 * trilha FINALIZAR_CONFERENCIA e a coluna vazia recebe a data da trilha MAIS ANTIGA (a primeira finalizacao, o mesmo que o
 * `COALESCE` do gesto guarda dali em diante). Ledger por custo; re-executar e inofensivo — so preenche onde ha a trilha, e a
 * trilha so existe se o gesto rodou. Exportada para o teste (RN-12).
 */
async function migrateBackfillConferenciaFinalizadaEm(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  const applied = await dbGet(db, 'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_CONFERENCIA_FINALIZADA]);
  if (applied) return;
  const r = await dbRun(db, `UPDATE recebimentos_material_almoxarifado
    SET conferencia_finalizada_em = (SELECT MIN(a.created_at) FROM auditoria_log_almoxarifado a
      WHERE a.entidade = 'recebimento' AND a.entidade_id = recebimentos_material_almoxarifado.id
        AND a.acao = 'FINALIZAR_CONFERENCIA')
    WHERE conferencia_finalizada_em IS NULL AND EXISTS (SELECT 1 FROM auditoria_log_almoxarifado a
      WHERE a.entidade = 'recebimento' AND a.entidade_id = recebimentos_material_almoxarifado.id
        AND a.acao = 'FINALIZAR_CONFERENCIA')`);
  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_CONFERENCIA_FINALIZADA]);
  if (r.changes > 0) console.log(`✅ Migração ${MIGRATION_BACKFILL_CONFERENCIA_FINALIZADA} aplicada (${r.changes} recebimento(s) com a conferência finalizada)`);
}

const MIGRATION_BACKFILL_PRONTA_PARA_RETIRADA = 'backfill_pronta_para_retirada_em';

/**
 * Etapa 182 (T1, RN-182.03) — o legado de `requisicoes_almoxarifado.pronta_para_retirada_em`: a requisicao que ja esta
 * PRONTA_PARA_RETIRADA com a coluna vazia recebe a trilha LIBERACAO_RETIRADA MAIS RECENTE (a ultima liberacao — o mesmo que a
 * coluna guarda dali em diante) e, sem trilha (a auditoria da liberacao e best-effort), o `updated_at`: enquanto ela esta
 * PRONTA, `updated_at` >= o instante da liberacao, entao o alerta pode chegar atrasado, nunca cedo. Deixar sem data tiraria a
 * caixa do alerta para sempre (letra B). So PRONTA: as outras nao entram no alerta. Ledger por custo; re-executar e
 * inofensivo (so preenche NULL). Exportada para o teste.
 */
async function migrateBackfillProntaParaRetiradaEm(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  const applied = await dbGet(db, 'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_PRONTA_PARA_RETIRADA]);
  if (applied) return;
  const r = await dbRun(db, `UPDATE requisicoes_almoxarifado
    SET pronta_para_retirada_em = COALESCE((SELECT MAX(a.created_at) FROM auditoria_log_almoxarifado a
      WHERE a.entidade = 'requisicao' AND a.entidade_id = requisicoes_almoxarifado.id
        AND a.acao = 'LIBERACAO_RETIRADA'), requisicoes_almoxarifado.updated_at)
    WHERE status = 'PRONTA_PARA_RETIRADA' AND pronta_para_retirada_em IS NULL`);
  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_PRONTA_PARA_RETIRADA]);
  if (r.changes > 0) console.log(`✅ Migração ${MIGRATION_BACKFILL_PRONTA_PARA_RETIRADA} aplicada (${r.changes} requisição(ões) pronta(s) para retirada)`);
}

const MIGRATION_REPARO_FAMILIA_PAI_ZERO = 'reparo_familia_pai_zero';

/**
 * Etapa 123 (C223, RN-14; B795) — a familia gravada com `parent_id = 0` vira raiz (`NULL`). O "0" nao aponta para familia
 * nenhuma: a aba Familias ja a mostra como raiz (`ehRaiz`), mas o cadastro de material a recusava como subfamilia
 * (`parent_id IS NULL` / `!== null`) e criar subfamilia sob ela tambem. O PUT fechou a porta na Etapa 103 e o POST nesta
 * (RN-13). Ledger por custo; re-executar e inofensivo (nenhuma porta grava 0 depois desta etapa). Pai que aponta para id
 * inexistente fica de fora (nao medido em lugar nenhum; a A73 o mostra). Exportada para o teste.
 */
async function migrateRepararFamiliaPaiZero(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  const applied = await dbGet(db, 'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?', [MIGRATION_REPARO_FAMILIA_PAI_ZERO]);
  if (applied) return;
  const r = await dbRun(db, 'UPDATE familias_material_almoxarifado SET parent_id = NULL WHERE parent_id = 0');
  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)', [MIGRATION_REPARO_FAMILIA_PAI_ZERO]);
  if (r.changes > 0) console.log(`✅ Migração ${MIGRATION_REPARO_FAMILIA_PAI_ZERO} aplicada (${r.changes} família(s) com pai 0 viraram família principal)`);
}

const MIGRATION_BACKFILL_EXECUCAO_NC = 'backfill_execucao_estado_nc';

/**
 * Etapa 45 (RN-01) — dá `execucao_estado` às NCs que JÁ estavam decididas quando a coluna nasceu.
 *
 * Sem ela, toda NC decidida antes do deploy fica com `execucao_estado` NULL: some do filtro
 * `?execucao=PENDENTE` (a fila do que falta executar) e o botão da tela não aparece — ou seja, a
 * feature nasceria cega justamente para o acúmulo que ela existe para resolver. As decisões de
 * aceitação viram `NAO_SE_APLICA`, porque a Etapa 44 já as executou no mesmo clique.
 *
 * ── ⚠️ ESTE BACKFILL É O OPOSTO DO DA ETAPA 44, E A ASSIMETRIA É DELIBERADA ──────────────────
 * `migrateBackfillLiberacaoNcInspecoesAntigas` (acima) carimba o passado para IMPEDIR uma ação
 * retroativa, e por isso precisou de uma barreira ESTRUTURAL além do ledger: re-executá-lo depois
 * de uma restauração de backup atingiria inspeções RECENTES e as trancaria em silêncio, sem
 * caminho de volta. Aqui a direção é a inversa — o backfill HABILITA um gesto, e um gesto que
 * **ninguém executa sozinho**: alguém precisa clicar em "registrar execução", com perfil
 * `executar_encaminhamento`, e a RN-06 ainda decide se aquilo move saldo.
 *
 * Por isso aqui basta o ledger, e a re-execução é inofensiva por construção: o `WHERE` exige
 * `execucao_estado IS NULL`, então ela **nunca** toca uma NC já executada nem rebaixa um
 * `EXECUTADA` para `PENDENTE`. Quem ler as duas migrações lado a lado e achar que uma delas está
 * errada está lendo o efeito de cada carimbo — trancar vs. destrancar —, e são opostos mesmo.
 */
async function migrateBackfillExecucaoEstadoNc(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_BACKFILL_EXECUCAO_NC]);
  if (applied) return;

  const colInfo = await dbGet(db,
    `SELECT name FROM pragma_table_info('nao_conformidades_almoxarifado') WHERE name = 'execucao_estado'`);
  if (!colInfo) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_BACKFILL_EXECUCAO_NC]);
    return;
  }

  // A lista literal espelha `DECISOES_QUE_LIBERAM` de `nonConformityService.js`. Copiá-la aqui é
  // deliberado (schema.js não importa serviço, e o ciclo seria certo); o cenário (0) de
  // `encaminhamentoExecucao.api.test.js` compara as duas para a cópia não derivar em silêncio.
  const result = await dbRun(db, `UPDATE nao_conformidades_almoxarifado
    SET execucao_estado = CASE WHEN decisao IN ('ACEITAR','ACEITAR_SOB_DESVIO')
                               THEN 'NAO_SE_APLICA' ELSE 'PENDENTE' END
    WHERE status = 'DECIDIDA' AND decisao IS NOT NULL AND execucao_estado IS NULL`);

  await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
    [MIGRATION_BACKFILL_EXECUCAO_NC]);
  if (result.changes > 0) {
    console.log(`✅ Migração backfill_execucao_estado_nc aplicada (${result.changes} não conformidade(s) decidida(s) com estado de execução)`);
  }
}

const MIGRATION_HISTORICO_NULLABLE = 'alertas_historico_nullable_material';

async function migrateHistoricoNullableMaterial(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?',
    [MIGRATION_HISTORICO_NULLABLE]);
  if (applied) return;

  const tableRow = await dbGet(db,
    `SELECT name FROM sqlite_master WHERE type='table' AND name='alertas_estoque_historico_almoxarifado'`);
  if (!tableRow) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_HISTORICO_NULLABLE]);
    return;
  }

  const histMaterialCol = await dbGet(db,
    `SELECT "notnull" as nn FROM pragma_table_info('alertas_estoque_historico_almoxarifado') WHERE name = 'material_id'`);
  if (!histMaterialCol || histMaterialCol.nn !== 1) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_HISTORICO_NULLABLE]);
    return;
  }

  await dbRun(db, 'PRAGMA foreign_keys=OFF');
  try {
    await dbRun(db, `CREATE TABLE alertas_estoque_historico_almoxarifado_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER,
      canal TEXT NOT NULL,
      destinatario TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ENVIADO',
      erro TEXT,
      teste INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
    )`);
    await dbRun(db, `INSERT INTO alertas_estoque_historico_almoxarifado_new
      (id, material_id, canal, destinatario, status, erro, teste, created_at)
      SELECT id, material_id, canal, destinatario, status, erro, teste, created_at
      FROM alertas_estoque_historico_almoxarifado`);
    await dbRun(db, 'DROP TABLE alertas_estoque_historico_almoxarifado');
    await dbRun(db, 'ALTER TABLE alertas_estoque_historico_almoxarifado_new RENAME TO alertas_estoque_historico_almoxarifado');
    await dbRun(db, 'INSERT INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_HISTORICO_NULLABLE]);
    console.log('✅ Migração alertas_estoque_historico (material_id nullable) aplicada');
  } finally {
    await dbRun(db, 'PRAGMA foreign_keys=ON');
  }
}

const MIGRATION_SALDO_LOTE_ID = 'estoque_saldo_lote_id_e_sem_retencao';

/**
 * Reconstroi estoque_saldo_almoxarifado (Etapa 6):
 *   - `lote TEXT` -> `lote_id INTEGER` (FK para lotes_almoxarifado);
 *   - remove quantidade_reservada/bloqueada/em_inspecao (nunca tiveram escritor);
 *   - troca a UNIQUE de tabela pelo indice com COALESCE.
 *
 * Reconstruir e seguro porque a sonda no dump de producao (2026-08-09) achou 3 linhas, todas com
 * lote IS NULL, e zero lotes em texto livre — nao ha dado a converter. Segue o padrao de
 * migrateHistoricoNullableMaterial.
 */
async function migrateSaldoLoteId(db) {
  await dbRun(db, `CREATE TABLE IF NOT EXISTS schema_migrations_almoxarifado (
    id TEXT PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const applied = await dbGet(db,
    'SELECT 1 as ok FROM schema_migrations_almoxarifado WHERE id = ?', [MIGRATION_SALDO_LOTE_ID]);
  if (applied) return;

  const tabela = await dbGet(db,
    `SELECT name FROM sqlite_master WHERE type='table' AND name='estoque_saldo_almoxarifado'`);
  const colLoteTexto = tabela && await dbGet(db,
    `SELECT name FROM pragma_table_info('estoque_saldo_almoxarifado') WHERE name = 'lote'`);

  // Banco novo (CREATE TABLE acima ja nasceu na forma nova) ou tabela ausente: nada a fazer.
  if (!tabela || !colLoteTexto) {
    await dbRun(db, 'INSERT OR IGNORE INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_SALDO_LOTE_ID]);
    return;
  }

  await dbRun(db, 'PRAGMA foreign_keys=OFF');
  try {
    await dbRun(db, `CREATE TABLE estoque_saldo_almoxarifado_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_id INTEGER NOT NULL,
      localizacao_id INTEGER,
      lote_id INTEGER,
      quantidade REAL DEFAULT 0,
      custo_medio REAL DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id),
      FOREIGN KEY (localizacao_id) REFERENCES localizacoes_almoxarifado(id),
      FOREIGN KEY (lote_id) REFERENCES lotes_almoxarifado(id)
    )`);

    // Converte o texto livre em lote de verdade. Em producao isto nao move nenhuma linha (zero
    // lotes em texto), mas bancos de desenvolvimento podem ter — e perder o dado em silencio
    // seria pior do que a coluna morta que estamos removendo.
    const comTexto = await dbAll(db,
      `SELECT DISTINCT material_id, TRIM(lote) as codigo FROM estoque_saldo_almoxarifado
       WHERE lote IS NOT NULL AND TRIM(lote) <> ''`);
    for (const linha of comTexto) {
      await dbRun(db,
        `INSERT OR IGNORE INTO lotes_almoxarifado (material_id, codigo, observacoes)
         VALUES (?,?,'Migrado do texto livre em 2026-08-09 (Etapa 6)')`,
        [linha.material_id, linha.codigo]);
    }

    // Soma ao consolidar: se duas linhas duplicadas existirem (a UNIQUE antiga nao impedia com
    // NULL), somar preserva o saldo; descartar uma delas perderia quantidade.
    await dbRun(db, `INSERT INTO estoque_saldo_almoxarifado_new
      (material_id, localizacao_id, lote_id, quantidade, custo_medio, updated_at)
      SELECT s.material_id, s.localizacao_id, l.id,
             SUM(s.quantidade), MAX(COALESCE(s.custo_medio,0)), MAX(s.updated_at)
      FROM estoque_saldo_almoxarifado s
      LEFT JOIN lotes_almoxarifado l
        ON l.material_id = s.material_id AND l.codigo = TRIM(s.lote)
      GROUP BY s.material_id, COALESCE(s.localizacao_id,0), COALESCE(l.id,0)`);

    await dbRun(db, 'DROP TABLE estoque_saldo_almoxarifado');
    await dbRun(db, 'ALTER TABLE estoque_saldo_almoxarifado_new RENAME TO estoque_saldo_almoxarifado');
    await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_saldo_almox_chave
      ON estoque_saldo_almoxarifado(material_id, COALESCE(localizacao_id,0), COALESCE(lote_id,0))`);
    await dbRun(db, 'INSERT INTO schema_migrations_almoxarifado (id) VALUES (?)',
      [MIGRATION_SALDO_LOTE_ID]);
    console.log('✅ Migração estoque_saldo (lote_id + sem colunas de retenção) aplicada');
  } finally {
    await dbRun(db, 'PRAGMA foreign_keys=ON');
  }
}

// Etapa 107 (G16, RN-107.01..03): UMA execucao por conexao ao mesmo tempo. No boot o registrador
// (routes/almoxarifado.js) dispara initSchema sem await e a extended (runInitSchemaWithRetry) dispara
// outra logo depois; as duas intercalavam comando a comando na mesma conexao, e todo seed abaixo e
// "conta e, se for zero, insere" — as duas viam zero. Onde ha UNIQUE (familias.codigo, setores.nome) a
// perdedora caia e o retry acertava; em categorias (sem UNIQUE) as 27 entravam em dobro e o
// idx_categorias_almox_nome nunca mais era criado (6 de 14 boots em pasta nova, medido na 107).
// Quem chega com uma execucao em voo recebe A MESMA promise; terminada (bem ou mal), a vaga se abre e a
// proxima chamada roda inteira de novo — a falha NAO fica guardada, entao o retry da extended continua
// valendo. Descartado: tirar uma das duas chamadas (perde a ordem ou o retry, e o proximo chamador
// reabre a corrida) e INSERT OR IGNORE nos seeds (categorias nao tem UNIQUE: continuaria em dobro).
// No harness (createTestApp) o registrador e a extended chamam em fundo depois do `await initSchema`; o
// harness espera essa execucao assentar (initSchemaEmVoo) antes de devolver o app — sem isso, um teste que
// mexesse no schema logo no comeco e chamasse `await initSchema(db)` pegaria carona nela e a migracao nao seria
// reaplicada (revisoes das Fases 2 e 5 da 107).
const initSchemaEmVooPorDb = new WeakMap();

function initSchema(db) {
  const emVoo = initSchemaEmVooPorDb.get(db);
  if (emVoo) return emVoo;
  const execucao = initSchemaUmaExecucao(db).finally(() => {
    if (initSchemaEmVooPorDb.get(db) === execucao) initSchemaEmVooPorDb.delete(db);
  });
  initSchemaEmVooPorDb.set(db, execucao);
  return execucao;
}

// A execucao em voo para esta conexao, ou null. Existe para o harness (createTestApp) esperar a execucao de
// fundo do registrador/extended antes de devolver o app (Fase 5 da 107) — producao nao precisa.
function initSchemaEmVoo(db) {
  return initSchemaEmVooPorDb.get(db) || null;
}

async function initSchemaUmaExecucao(db) {
  await ensureBaseTables(db);

  // ── Categorias ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS categorias_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    parent_id INTEGER,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categorias_material_almoxarifado(id)
  )`);

  const catCount = await dbGet(db, 'SELECT COUNT(*) as c FROM categorias_material_almoxarifado');
  if (catCount.c === 0) {
    for (const nome of CATEGORIAS_SEED) {
      await dbRun(db, 'INSERT INTO categorias_material_almoxarifado (nome) VALUES (?)', [nome]);
    }
  }

  // Etapa 26 (RN-06): ate aqui a tabela nao tinha indice NENHUM — ela nasceu como semente
  // (27 linhas, nenhum POST) e "categoria duplicada" nunca foi possivel porque nao havia como
  // criar categoria. A Etapa 26 abre o cadastro, e a unicidade de NOME e o que impede a lista do
  // cliente de ganhar duas "Chapas" que o select mostra iguais e o filtro trata como diferentes.
  //
  // A regua e a dos SETORES (`nome TEXT UNIQUE NOT NULL`), o unico cadastro do modulo com
  // unicidade de nome — familias NAO tem (o UNIQUE dela e no `codigo`), entao nao havia regua
  // para copiar de la.
  //
  // Indice em vez de recriar a tabela com UNIQUE: `ALTER TABLE` do SQLite nao acrescenta
  // constraint, e o caminho seria o table-rebuild (create-new/copy/drop/rename) que a migracao
  // do saldo faz acima — risco desproporcional para uma coluna que nenhuma FK aponta.
  //
  // O try/catch NAO e defensividade decorativa: `CREATE UNIQUE INDEX` falha se a base ja tiver
  // duas linhas com o mesmo nome, e uma excecao aqui derruba o initSchema INTEIRO (tres
  // tentativas e "Falha definitiva schema"), tirando o modulo do ar por causa de duas
  // categorias. As 27 sementes nao colidem entre si (medido), entao em base limpa isto aplica
  // sempre; se falhar, o log diz exatamente o que fazer e as rotas de escrita seguem devolvendo
  // 400 apenas para as colisoes que o banco conseguir barrar.
  try {
    await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_categorias_almox_nome
      ON categorias_material_almoxarifado(nome)`);
  } catch (e) {
    console.error('⚠️  [almoxarifado] Nao foi possivel criar idx_categorias_almox_nome:', e.message,
      '— ha categorias com nome repetido. Renomeie/desative as duplicadas '
      + '(SELECT nome, COUNT(*) FROM categorias_material_almoxarifado GROUP BY nome HAVING COUNT(*) > 1) '
      + 'e reinicie o servidor.');
  }

  // ── Motivos de movimentação (Etapa 66) ──
  // Cadastro que ACOMPANHA o texto livre (D1): a movimentacao pode citar `motivo_id`, e o livro
  // grava o NOME do momento em `motivo` mais o id (D2). `tipos` e um array JSON na propria linha
  // (D3: sem transacao, uma tabela de juncao poderia ficar pela metade num PUT). Sem semente (D7).
  //
  // Unicidade por `nome_normalizado` (trim + NFC + minusculas pt-BR, calculado no servico) e nao
  // por `COLLATE NOCASE`, que so dobra ASCII e nao existe no Postgres (revisao da Fase 2). O
  // try/catch do indice e o mesmo das categorias acima: uma excecao aqui derrubaria o initSchema
  // inteiro; a tabela nasce vazia nesta etapa, entao em base nova o indice aplica sempre.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS motivos_movimentacao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    nome_normalizado TEXT NOT NULL,
    tipos TEXT NOT NULL,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  try {
    await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_motivos_mov_almox_nome
      ON motivos_movimentacao_almoxarifado(nome_normalizado)`);
  } catch (e) {
    console.error('⚠️  [almoxarifado] Nao foi possivel criar idx_motivos_mov_almox_nome:', e.message,
      '— ha motivos com nome repetido. Renomeie/desative os duplicados '
      + '(SELECT nome_normalizado, COUNT(*) FROM motivos_movimentacao_almoxarifado GROUP BY nome_normalizado HAVING COUNT(*) > 1) '
      + 'e reinicie o servidor.');
  }

  // ── Famílias de material ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS familias_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    descricao TEXT,
    categoria_id INTEGER,
    tipo_uso TEXT DEFAULT 'ambos',
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias_material_almoxarifado(id)
  )`);

  const famCount = await dbGet(db, 'SELECT COUNT(*) as c FROM familias_material_almoxarifado');
  if (famCount.c === 0) {
    for (const [codigo, nome, descricao] of FAMILIAS_SEED) {
      await dbRun(db,
        'INSERT INTO familias_material_almoxarifado (codigo, nome, descricao) VALUES (?,?,?)',
        [codigo, nome, descricao]);
    }
  }

  // Subfamílias (Etapa 2, Task 3): NULL = família raiz; preenchido = subfamília.
  // Máximo 2 níveis (subfamília não pode ter filhos) — validado na rota, não no schema.
  await safeAlter(db, 'ALTER TABLE familias_material_almoxarifado ADD COLUMN parent_id INTEGER REFERENCES familias_material_almoxarifado(id)');

  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN familia_id INTEGER REFERENCES familias_material_almoxarifado(id)');

  // ── Unidades de medida ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS unidades_medida_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sigla TEXT UNIQUE NOT NULL,
    descricao TEXT,
    ativo INTEGER DEFAULT 1
  )`);
  const umCount = await dbGet(db, 'SELECT COUNT(*) as c FROM unidades_medida_almoxarifado');
  if (umCount.c === 0) {
    for (const [sigla, desc] of UNIDADES_SEED) {
      await dbRun(db, 'INSERT INTO unidades_medida_almoxarifado (sigla, descricao) VALUES (?,?)', [sigla, desc]);
    }
  }

  // ── Extend materiais ──
  const materialCols = [
    'subcategoria_id INTEGER',
    'descricao_tecnica TEXT',
    'categoria_id INTEGER',
    'localizacao_padrao_id INTEGER',
    'fornecedor_id INTEGER',
    'tipo_material TEXT',
    'material_critico INTEGER DEFAULT 0',
    'controle_lote INTEGER DEFAULT 0',
    'controle_certificado INTEGER DEFAULT 0',
    'quantidade_reservada REAL DEFAULT 0',
    'quantidade_bloqueada REAL DEFAULT 0',
    'quantidade_em_inspecao REAL DEFAULT 0',
    'custo_medio REAL DEFAULT 0',
    'permite_saldo_negativo INTEGER DEFAULT 0',
    'subfamilia_id INTEGER',

    // ── Cadastro completo de material (Etapa 2, Task 4) ──
    'fabricante TEXT',
    'codigo_fabricante TEXT',
    'peso_unitario REAL',
    'dimensoes TEXT',
    'material_construtivo TEXT',
    'norma TEXT',
    'marca TEXT',
    'modelo TEXT',
    'aplicacao TEXT',
    'ponto_reposicao REAL',
    'lote_economico REAL',
    'controle_serie INTEGER DEFAULT 0',
    'controle_validade INTEGER DEFAULT 0',
    'controle_corrida INTEGER DEFAULT 0',
    'requer_inspecao INTEGER DEFAULT 0',
    'requer_foto INTEGER DEFAULT 0',
    'classe_abc TEXT',
    'unidade_compra TEXT',
    'fator_conversao_compra REAL',
    'unidade_consumo TEXT',
    'fator_conversao_consumo REAL',
  ];
  for (const col of materialCols) await safeAlter(db, `ALTER TABLE materiais_almoxarifado ADD COLUMN ${col}`);

  // ── Colunas que existiam SÓ em routes/almoxarifado.js (diff de segurança — Task 3,
  // unificação de DDL). Confirmado ausentes aqui antes da remoção do DDL duplicado. ──
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN tipo_material_id INTEGER REFERENCES tipos_material_almoxarifado(id)');
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN ponto_pedido REAL DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN prazo_reposicao_dias INTEGER DEFAULT 0');

  // Etapa 8: proprietario_cliente_id — o dono do material mora na linha do MATERIAL, nao na
  // linha de saldo. NULL = material nosso; preenchido = material de cliente.
  //
  // Por que na linha do material e nao no saldo: o disponivel deriva de
  // materiais_almoxarifado.quantidade_atual, um escalar POR MATERIAL
  // (stockService.getSaldoDisponivel). Repartir propriedade dentro do saldo faria esse escalar
  // misturar donos, e toda guarda de "saldo insuficiente" viraria cirurgia no nucleo do motor.
  // Razao semantica, igualmente forte: a chapa do Cliente X tem certificado e corrida proprios e
  // NAO pode ser trocada pela do Cliente Y — duas linhas de catalogo e o modelo correto.
  // Custo aceito: o catalogo ganha uma linha por cliente do mesmo item fisico.
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN proprietario_cliente_id INTEGER REFERENCES clientes(id)');
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_materiais_almox_proprietario
    ON materiais_almoxarifado (proprietario_cliente_id)`);

  // Etapa 8b (decisao 2 do design): a QUARTA coluna de retencao. Material no galvanizador continua
  // sendo nosso (quantidade_atual nao muda) mas nao esta disponivel para sair — igual as outras
  // tres. O QUE A DIFERENCIA DAS OUTRAS TRES, e isto decide a conferencia de inventario:
  // reservada/bloqueada/em_inspecao sao estados ADMINISTRATIVOS de material que ESTA na prateleira
  // e TEM de ser contado; `quantidade_em_terceiros` e a unica que significa "nao esta no predio".
  // Por isso so ela sai do esperado da contagem (routes/almoxarifado.js, POST /conferencias).
  // Quem "uniformizar as quatro" aqui quebra a contagem de inventario.
  //
  // A conta do disponivel que a consome mora em UM lugar so — services/almoxarifado/
  // availabilitySql.js. Ate esta etapa ela estava replicada a mao em 13 queries de 8 arquivos,
  // e acrescentar a coluna em 12 delas nao quebraria nada: o sistema so passaria a recusar pela
  // funcao e aceitar pelo SQL, com o numero errado em silencio.
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN quantidade_em_terceiros REAL DEFAULT 0');
  // Etapa 254 (item 27, RN-254.10/.11): o material criado pelo Almoxarifado (sobra e remessa, formato restrito da Etapa 193) nasce
  // marcado (1); salvar o cadastro pelo Compras desmarca. Material antigo: 0 (nao se sabe quais vieram da sobra — B1594).
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN cadastro_a_completar INTEGER DEFAULT 0');
  // Etapa 323 (item 16, RN-323.01): a aliquota de IPI do cadastro do material, que o pedido de compra sugere ao incluir o item. NULL = sem
  // IPI no cadastro (o item nasce com o IPI do pedido, como antes). Grava so pela porta do Compras (regra "cadastro e do Compras").
  await safeAlter(db, 'ALTER TABLE materiais_almoxarifado ADD COLUMN ipi_percentual REAL');

  // ── Seed de tipos_material_almoxarifado (só existia no callback do CREATE TABLE da
  // rota — diff de segurança Task 3). Protegido por try/catch: alguns harnesses de teste
  // pré-criam essa tabela com um subconjunto mínimo de colunas (id, nome); nesses casos o
  // seed é ignorado silenciosamente, sem quebrar o restante do initSchema. ──
  try {
    const tiposCount = await dbGet(db, 'SELECT COUNT(*) as c FROM tipos_material_almoxarifado');
    if (tiposCount.c === 0) {
      for (const [nome, descricao, icone, cor, assinatura, termo, epi, controlado] of TIPOS_MATERIAL_ALMOX_SEED) {
        await dbRun(db,
          `INSERT INTO tipos_material_almoxarifado
           (nome, descricao, icone, cor, requer_assinatura, requer_termo, is_epi, is_controlado)
           VALUES (?,?,?,?,?,?,?,?)`,
          [nome, descricao, icone, cor, assinatura, termo, epi, controlado]);
      }
    }
  } catch (e) { /* tabela com schema mínimo (harness de teste) — seed ignorado com segurança */
    console.warn('[almoxarifado-schema] Seed ignorado:', e.message);
  }

  // ── Almoxarifados (entidade raiz — multi-almoxarifado) ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS almoxarifados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    descricao TEXT,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Extend localizações ──
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN tipo TEXT DEFAULT \'Almoxarifado\'');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN almoxarifado_id INTEGER REFERENCES almoxarifados(id)');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN parent_id INTEGER');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN pos_x REAL');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN pos_y REAL');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN largura REAL DEFAULT 120');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN altura REAL DEFAULT 80');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN subgrupo TEXT');
  // Restrições de endereço (Etapa 2, Task 2): localização bloqueada rejeita qualquer uso como
  // origem OU destino de movimento; tipos_material_permitidos (JSON array de strings, NULL =
  // sem restrição) só é avaliado quando a localização é destino. Ver validarLocalizacaoParaMovimento
  // em stockService.js.
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN bloqueada INTEGER DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE localizacoes_almoxarifado ADD COLUMN tipos_material_permitidos TEXT');

  // ── Seed de localizacoes_almoxarifado (só existia no callback do CREATE TABLE da
  // rota — diff de segurança Task 3). Protegido por try/catch pelo mesmo motivo do
  // seed de tipos_material_almoxarifado acima. ──
  try {
    const locCount = await dbGet(db, 'SELECT COUNT(*) as c FROM localizacoes_almoxarifado');
    if (locCount.c === 0) {
      for (const [cod, desc, setor] of LOCALIZACOES_ALMOX_SEED) {
        await dbRun(db, 'INSERT INTO localizacoes_almoxarifado (codigo, descricao, setor) VALUES (?,?,?)', [cod, desc, setor]);
      }
    }
  } catch (e) { /* tabela com schema mínimo (harness de teste) — seed ignorado com segurança */
    console.warn('[almoxarifado-schema] Seed ignorado:', e.message);
  }

  // ── Migração: cria ALM-GERAL e vincula localizações existentes (incl. as seedadas acima) ──
  await migrateCriarAlmoxarifadoGeral(db);

  // ── Setores e áreas do almoxarifado ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS setores_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT UNIQUE NOT NULL,
    codigo_prefixo TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'area',
    ordem INTEGER DEFAULT 0,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  const setorCount = await dbGet(db, 'SELECT COUNT(*) as c FROM setores_almoxarifado');
  if (setorCount.c === 0) {
    for (const [nome, prefixo, tipo, ordem] of SETORES_ALMOX_SEED) {
      await dbRun(db,
        'INSERT INTO setores_almoxarifado (nome, codigo_prefixo, tipo, ordem) VALUES (?,?,?,?)',
        [nome, prefixo, tipo, ordem]);
    }
  }

  // ── Estoque por localização/lote ──
  // Etapa 6: `lote TEXT` virou `lote_id` (FK). As tres colunas de retencao que existiam aqui
  // (reservada/bloqueada/em_inspecao) foram REMOVIDAS: nada no sistema jamais escreveu nelas, a
  // soma era sempre 0, e manter coluna sem escritor e o padrao que ja causou tres bugs neste
  // modulo. A retencao mora exclusivamente em materiais_almoxarifado.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS estoque_saldo_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    localizacao_id INTEGER,
    lote_id INTEGER,
    quantidade REAL DEFAULT 0,
    custo_medio REAL DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id),
    FOREIGN KEY (localizacao_id) REFERENCES localizacoes_almoxarifado(id),
    FOREIGN KEY (lote_id) REFERENCES lotes_almoxarifado(id)
  )`);
  // O CREATE UNIQUE INDEX (idx_saldo_almox_chave) NAO vem aqui em seguida de propósito: numa base
  // já existente esta CREATE TABLE IF NOT EXISTS é no-op (a tabela já existe na forma ANTIGA, sem
  // `lote_id`), e criar o índice antes de migrateSaldoLoteId reconstruir a tabela quebraria o
  // boot com "no such column: lote_id". O índice é criado mais abaixo, depois da migração —
  // dentro da própria migração para quem reconstrói, e pela linha após a chamada para quem já
  // nasceu na forma nova.

  // ── Lotes (Etapa 6) ──
  // `VENCIDO` NAO e status: vencimento e derivado de data_validade < hoje de Brasilia (lotService.isVencido), calculado na
  // leitura. Gravar exigiria um cron para virar o status a meia-noite e criaria um estado que
  // diverge da data quando o cron falhasse — mais uma coluna mentindo. Derivado nao diverge.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS lotes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    codigo TEXT NOT NULL,
    fornecedor_id INTEGER,
    fornecedor_nome TEXT,
    corrida TEXT,
    data_fabricacao DATE,
    data_validade DATE,
    certificado_arquivo TEXT,
    certificado_em DATETIME,
    certificado_por INTEGER,
    status TEXT NOT NULL DEFAULT 'ATIVO',
    status_motivo TEXT,
    recebimento_id INTEGER,
    recebimento_item_id INTEGER,
    nota_fiscal TEXT,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_por INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(material_id, codigo),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Etapa 6, Task 3b: liberacao de vencimento para uso. A tabela ja existe em producao desde a
  // Task 1 — por isso ALTER, nao CREATE TABLE. `vencido` continua 100% derivado de data_validade
  // (isVencido, em lotService); estas tres colunas nao mudam esse calculo, so registram QUEM
  // liberou o uso de um lote vencido, QUANDO e POR QUE — um fato datado e assinado, nao um
  // "desvencimento". Ver lotService.liberarVencimento e a guarda em stockService.
  await safeAlter(db, 'ALTER TABLE lotes_almoxarifado ADD COLUMN vencimento_liberado_em DATETIME');
  await safeAlter(db, 'ALTER TABLE lotes_almoxarifado ADD COLUMN vencimento_liberado_por INTEGER');
  await safeAlter(db, 'ALTER TABLE lotes_almoxarifado ADD COLUMN vencimento_liberado_motivo TEXT');

  // Migração de estoque_saldo_almoxarifado (lote_id + sem colunas de retenção) — precisa rodar
  // DEPOIS do CREATE TABLE de lotes_almoxarifado acima, porque reconstrução insere lotes nele.
  await migrateSaldoLoteId(db);
  // Índice idempotente: no-op se a migração acima já criou (banco antigo reconstruído); cria de
  // fato quando a tabela já nasceu na forma nova (banco novo, migração saiu pelo early-return).
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_saldo_almox_chave
    ON estoque_saldo_almoxarifado(material_id, COALESCE(localizacao_id,0), COALESCE(lote_id,0))`);

  // Etapa 6b: series_almoxarifado — registro de posse por unidade fisica (1 linha = 1
  // unidade). NAO existe serie_id em estoque_saldo_almoxarifado (decisao de design da 6b):
  // o saldo agregado continua em quantidade_atual + estoque_saldo; o invariante
  // COUNT(series presentes) == quantidade_atual e coberto por teste
  // (tests/helpers/serieInvariante.js).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS series_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    numero TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'EM_ESTOQUE',
    status_motivo TEXT,
    lote_id INTEGER,
    localizacao_id INTEGER,
    recebimento_id INTEGER,
    recebimento_item_id INTEGER,
    movimentacao_entrada_id INTEGER,
    movimentacao_saida_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_por INTEGER,
    updated_at DATETIME,
    UNIQUE (material_id, numero),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id),
    FOREIGN KEY (lote_id) REFERENCES lotes_almoxarifado(id),
    FOREIGN KEY (localizacao_id) REFERENCES localizacoes_almoxarifado(id)
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_series_almox_material_status
    ON series_almoxarifado (material_id, status)`);

  // Etapa 119 (C242, B776): a entrada que a serie tinha quando uma entrada a REATIVOU (devolucao, ou Entrada com o numero de
  // uma serie fora do estoque). A reativacao troca `movimentacao_entrada_id` e ninguem guardava a anterior: desfeita a
  // devolucao e estornada a saida, a entrada original nao estornava mais ("ha series desta entrada ja movimentadas").
  // Chave (serie, entrada que reativou), e nao uma coluna na serie: com duas devolucoes encadeadas (S1 -> D1 -> S2 -> D2) a
  // coluna era sobrescrita pela D2 e o estorno da D1 nao achava mais a entrada original (Fase 2 da etapa, medido).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS series_entrada_anterior_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serie_id INTEGER NOT NULL,
    movimentacao_entrada_id INTEGER NOT NULL,
    entrada_anterior_id INTEGER,
    saida_anterior_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (serie_id, movimentacao_entrada_id),
    FOREIGN KEY (serie_id) REFERENCES series_almoxarifado(id)
  )`);
  // Etapa 120 (C234, B779): a SAIDA de onde a serie reativada tinha saido (o vinculo `movimentacao_saida_id` que a reativacao
  // apaga). O estorno de uma Saida com a serie desligada, que nao acha serie vinculada, le esta coluna: se as series dela
  // voltaram por uma Entrada, recusa (antes devolvia a quantidade em dobro). safeAlter para o banco que ja tem a tabela (119).
  await safeAlter(db, 'ALTER TABLE series_entrada_anterior_almoxarifado ADD COLUMN saida_anterior_id INTEGER');

  // Etapa 256 (C549, RN-256.01): as linhas de estoque que o AJUSTE sem localizacao drenou (outras prateleiras), por movimento e na
  // ordem da drenagem. O estorno do ajuste le esta tabela e devolve as pecas a essas linhas antes do residuo da posicao padrao —
  // sem ela, o estorno punha tudo na padrao (B1597). Ajuste antigo (sem linha aqui): o estorno faz o de antes. Tabela nova, sem ALTER.
  // Etapa 257 (C544, B1603): tambem as linhas que a SAIDA (todo TIPOS_SAIDA) baixou — o estorno da saida devolve a cada uma o que saiu
  // dela. A chave e o movimento (um id e de um tipo so), entao a mesma tabela serve; o nome ficou o da 256 (renomear descartado).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ajuste_linhas_drenadas_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movimentacao_id INTEGER NOT NULL,
    saldo_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_ajuste_linhas_drenadas_mov
    ON ajuste_linhas_drenadas_almoxarifado (movimentacao_id)`);

  // Etapa 265 (C76, B1625): as series que uma TRANSFERENCIA mudou de prateleira — de onde e para onde. O estorno da transferencia le
  // esta tabela e devolve cada serie a prateleira de onde veio (recusa se ela nao esta mais no destino). Gravada depois do livro e
  // nao-fatal (como a de cima): sem linha aqui, o estorno faz o de antes (so o saldo volta). Tabela nova, sem ALTER.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS transferencia_series_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    movimentacao_id INTEGER NOT NULL,
    serie_id INTEGER NOT NULL,
    localizacao_anterior_id INTEGER,
    localizacao_nova_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_transferencia_series_mov
    ON transferencia_series_almoxarifado (movimentacao_id)`);

  // ── Extend movimentações ──
  const movCols = [
    'localizacao_origem_id INTEGER',
    'localizacao_destino_id INTEGER',
    'lote TEXT',
    'lote_id INTEGER',
    'unidade TEXT',
    'projeto_id INTEGER',
    'os_id INTEGER',
    'cliente_id INTEGER',
    'documento_vinculado TEXT',
    'justificativa TEXT',
    'cancelado INTEGER DEFAULT 0',
    'cancelado_por INTEGER',
    'cancelado_em DATETIME',
    'cancelamento_motivo TEXT',
    'movimento_estorno_id INTEGER',
    'reserva_id INTEGER',
    'recebimento_id INTEGER',
    'requisicao_id INTEGER',
    // Etapa 66 (D2): o motivo do cadastro citado pela movimentacao. `motivo` (texto) continua
    // sendo gravado com o NOME do momento — renomear o cadastro nao reescreve o livro.
    'motivo_id INTEGER',
  ];
  for (const col of movCols) await safeAlter(db, `ALTER TABLE movimentacoes_almoxarifado ADD COLUMN ${col}`);

  // ── Reservas ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS reservas_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    quantidade_utilizada REAL DEFAULT 0,
    projeto_id INTEGER,
    os_id INTEGER,
    os_referencia TEXT,
    cliente_id INTEGER,
    equipamento TEXT,
    submontagem TEXT,
    status TEXT DEFAULT 'ATIVA',
    solicitante_id INTEGER,
    solicitante_nome TEXT,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Etapa 4 — prazo da reserva e rastro da liberação.
  // `expira_em` é a data limite do hold: o job POST /reservas/processar-expiracao devolve ao
  // disponível tudo que passou dessa data (reserva sem a coluna preenchida nunca expira).
  // O trio liberado_* responde "quem soltou, quando e por quê" — sem ele a liberação
  // (e a expiração) só existia como movimentação, sem dono na própria reserva.
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN data_necessidade DATE');
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN expira_em DATE');
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN liberado_por INTEGER');
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN liberado_em DATETIME');
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN motivo_liberacao TEXT');

  // Etapa 4 — vínculo da reserva com a requisição que a originou (ligação 04→07).
  // `requisicao_id`/`item_requisicao_id` são o que permite à entrega achar a reserva DAQUELE
  // item e consumi-la (stockService.registrarMovimentacao com reserva_id) em vez de disputar
  // o disponível geral — sem esse vínculo a reserva da aprovação seria um hold contra a
  // própria requisição. `origem` separa o que nasceu do fluxo (REQUISICAO) do que alguém
  // reservou à mão (MANUAL): só a primeira pode ser consumida automaticamente pela entrega.
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN requisicao_id INTEGER');
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN item_requisicao_id INTEGER');
  await safeAlter(db, "ALTER TABLE reservas_material_almoxarifado ADD COLUMN origem TEXT DEFAULT 'MANUAL'");
  // Etapa 74 (B372) — a reserva que a CHEGADA da nota criou para quem esperava o material
  // (reservaChegadaService). Continua sendo uma reserva de requisição comum (origem REQUISICAO, a
  // entrega consome igual); a coluna existe para o estorno da entrada (Etapa 71) achar e desfazer só
  // as reservas que aquela nota criou. Gravada só pelo 4º argumento de criarReserva — nunca do body.
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN recebimento_id INTEGER');
  // Etapa 332 (RN-PC.18, RN-332.04) — a RESERVA DO DEPARTAMENTO: a parte de um item de pedido dividido (Etapa 324) que e de um
  // departamento vira, na chegada da nota, uma reserva MANUAL com o NOME do departamento (como `itens_pedido_compra_destinos.setor` e
  // `requisicoes_almoxarifado.departamento` gravam). Gravada so pelo 4o argumento de criarReserva — nunca do body (reservaDoSetor.js).
  await safeAlter(db, 'ALTER TABLE reservas_material_almoxarifado ADD COLUMN setor_destino TEXT');
  // Etapa 95 (T0, B478): a caixa sem reserva (requisitionService.caixaSemReservaSql) le a reserva de cada item por
  // `item_requisicao_id` numa subconsulta correlacionada; sem indice a fila de separacao ficava ~40x mais lenta com o
  // historico (Fase 2, I3). Depois do ALTER que cria a coluna (primeiro boot).
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_reservas_almox_item_req
    ON reservas_material_almoxarifado(item_requisicao_id)`);

  // ── Recebimentos ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS recebimentos_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    pedido_compra_id INTEGER,
    nota_fiscal TEXT,
    fornecedor_id INTEGER,
    fornecedor_nome TEXT,
    data_recebimento DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'RECEBIDO',
    responsavel_id INTEGER,
    responsavel_nome TEXT,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS recebimentos_material_itens_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recebimento_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade_esperada REAL NOT NULL,
    quantidade_recebida REAL,
    conferencia_quantidade INTEGER DEFAULT 0,
    conferencia_descricao INTEGER DEFAULT 0,
    lote TEXT,
    observacoes TEXT,
    FOREIGN KEY (recebimento_id) REFERENCES recebimentos_material_almoxarifado(id),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS inspecoes_recebimento_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recebimento_item_id INTEGER NOT NULL,
    conforme INTEGER DEFAULT 1,
    divergencia_quantidade INTEGER DEFAULT 0,
    divergencia_dimensional INTEGER DEFAULT 0,
    certificado_ausente INTEGER DEFAULT 0,
    dano_fisico INTEGER DEFAULT 0,
    material_incorreto INTEGER DEFAULT 0,
    acao TEXT,
    responsavel_id INTEGER,
    responsavel_nome TEXT,
    data_inspecao DATETIME DEFAULT CURRENT_TIMESTAMP,
    observacoes TEXT,
    FOREIGN KEY (recebimento_item_id) REFERENCES recebimentos_material_itens_almoxarifado(id)
  )`);

  // Etapa 5 — a decisao da inspecao passa a ter quantidade, porque "aprovar parcialmente" e
  // requisito original (secao 9). `encaminhamento` registra o destino pretendido do material
  // reprovado (requisito "Solicitar devolucao ao fornecedor / analise da Engenharia /
  // substituicao"); a SAIDA em si e da feature 12.
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN quantidade_aprovada REAL');
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN quantidade_reprovada REAL');
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN encaminhamento TEXT');

  // Etapa 44 (RN-03) — o carimbo de "o material reprovado por ESTA inspecao ja foi liberado por
  // uma nao conformidade". E o claim que torna a liberacao IDEMPOTENTE.
  //
  // ⚠️ POR QUE A TRAVA MORA NA INSPECAO E NAO NA NC, que e o lugar obvio: o indice unico da NC e
  // PARCIAL E POR TIPO (`idx_nc_almox_aberta`), entao a MESMA inspecao pode carregar mais de uma
  // NC aberta — basta o `tipo` ser outro —, e `abrirNaoConformidadeManual` deixa abrir uma a mao
  // apontando para ela. Duas NCs da mesma inspecao decididas como aceitacao liberariam a
  // quantidade reprovada DUAS VEZES. Travar na NC (`status = 'DECIDIDA'`) protege contra decidir
  // a MESMA NC duas vezes, que ja estava protegido, e nao contra o buraco real. O motor tambem
  // nao salva: ele so recusa quando o pool do material esta insuficiente, e o pool e AGREGADO —
  // com um bloqueio de outra origem na mesma peca, a segunda liberacao passa em silencio.
  // A ordem destas três linhas É a barreira do backfill — ver o comentário da migração.
  const liberacaoNcJaExistia = !!(await dbGet(db,
    `SELECT name FROM pragma_table_info('inspecoes_recebimento_almoxarifado') WHERE name = 'liberacao_nc_em'`));
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN liberacao_nc_em DATETIME');
  await migrateBackfillLiberacaoNcInspecoesAntigas(db, liberacaoNcJaExistia);

  // Etapa 45 (RN-05) — o irmao do carimbo acima, para o outro lado da decisao: "o material
  // reprovado por ESTA inspecao ja foi DEVOLVIDO AO FORNECEDOR". E o claim que torna a execucao
  // idempotente NO NIVEL QUE IMPORTA.
  //
  // ⚠️ A trava mora na INSPECAO pela MESMA razao escrita tres paragrafos acima, e vale repetir
  // porque a primeira versao do plano desta etapa a pos na NC e teria passado: `idx_nc_almox_aberta`
  // e parcial E POR TIPO, entao a mesma inspecao carrega mais de uma NC. `execucao_em` na NC
  // protege contra executar a MESMA NC duas vezes — que e protecao de documento, nao de saldo.
  // Duas NCs da mesma inspecao (tipos diferentes) executadas como `DEVOLVER` baixariam a
  // quantidade reprovada DUAS VEZES, e o motor nao salva: ele so recusa quando o pool esta
  // insuficiente, e o pool e AGREGADO — com bloqueio de outra origem na mesma peca, a segunda
  // baixa passa em silencio e apaga material que ninguem devolveu.
  //
  // SEM BACKFILL, e a assimetria com `liberacao_nc_em` e deliberada: la o carimbo retroativo
  // FECHAVA uma porta de abuso (inspecao antiga virando vale-desbloqueio); aqui carimbar o
  // passado TRANCARIA a devolucao legitima de material que ainda esta bloqueado no galpao hoje —
  // e nada acontece sozinho, porque alguem precisa clicar em "registrar execucao".
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN devolucao_fornecedor_em DATETIME');

  // Etapa 69 (D5) — o TERCEIRO carimbo da mesma familia: "o material reprovado por ESTA inspecao ja
  // foi SUCATEADO" (a segunda assinatura do sucateamento ligado a NC baixou do bloqueado). As tres
  // portas sobre o mesmo bloqueado agregado (liberar — 44, devolver — 45, sucatear — 69) olham os
  // TRES carimbos no claim: com so a porta nova olhando, a devolucao posterior baixaria de novo o
  // que ja foi para a cacamba, contra a retencao de outra origem.
  // SEM BACKFILL, pela mesma razao da 45: carimbar o passado trancaria material ainda bloqueado.
  await safeAlter(db, 'ALTER TABLE inspecoes_recebimento_almoxarifado ADD COLUMN sucateamento_em DATETIME');

  // ── Plano de inspeção e medidas (Etapa 27, contrato C2) ──────────────────────────────────────
  //
  // Até aqui `divergencia_dimensional` (acima) era uma CAIXA QUE O INSPETOR MARCAVA. Com plano e
  // medidas ela passa a ser DERIVADA do número (RN-03): se alguma medida sai da tolerância, a flag
  // é verdadeira porque a conta diz, não porque alguém lembrou de marcar.
  //
  // O plano é FILHO DE UM MATERIAL, com N características. `material_id` é NOT NULL porque plano
  // sem material não é plano de nada — mas a FK NÃO é a régua: o harness de teste roda com
  // `PRAGMA foreign_keys = 0` e produção com `1`, então um `material_id` fantasma passaria no
  // teste e falharia em produção. Quem barra é a validação em código da rota (404).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS planos_inspecao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    caracteristica TEXT NOT NULL,
    unidade TEXT,
    valor_nominal REAL NOT NULL,
    desvio_inferior REAL NOT NULL DEFAULT 0,
    desvio_superior REAL NOT NULL DEFAULT 0,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Os desvios são COM SINAL, não magnitudes: `inf = nominal + desvio_inferior`,
  // `sup = nominal + desvio_superior`. O simétrico continua sendo -0,05 / +0,05, e a TOLERÂNCIA
  // UNILATERAL DESLOCADA (ISO 286: eixo +0,005 / +0,021, os DOIS limites acima do nominal, normal
  // em usinagem) passa a ser representável — com magnitudes não-negativas ela seria inexprimível.
  // A validação correspondente (`desvio_inferior <= desvio_superior`) é da rota; aqui só o dado.
  // Trocar depois seria migração de dado CONGELADO (RN-05, abaixo): era agora ou nunca.

  // O índice é COMPOSTO e PARCIAL, e as duas coisas importam:
  //
  //   - COMPOSTO `(material_id, caracteristica)`: unicidade só na característica faria
  //     "Diâmetro externo" existir UMA vez no sistema inteiro. Sem nenhuma unicidade, um material
  //     aceita dois "Diâmetro externo" com nominais diferentes e o payload de medidas da Task 3
  //     fica ambíguo — qual dos dois planos a medida atende?
  //   - PARCIAL `WHERE ativo = 1`: o delete é SOFT (a linha fica, porque `medidas...plano_id` é
  //     NOT NULL e aponta para ela). Com índice total, desativar uma característica trancaria o
  //     nome para sempre e o usuário não teria como corrigir um cadastro errado.
  //
  // A colisão é detectada PELO BANCO, como em categorias (extended.js:200): um SELECT antes do
  // INSERT tem janela de corrida entre os dois.
  //
  // Sem o try/catch que a Etapa 26 precisou usar em `idx_categorias_almox_nome`, e a diferença é
  // real: lá o índice foi acrescentado a uma tabela que JÁ TINHA dados (27 sementes) e podia ter
  // duplicatas, e uma exceção derrubaria o initSchema inteiro. Aqui a tabela NASCE com o índice —
  // não existe base legada com plano duplicado, porque não existe base legada com plano.
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_planos_inspecao_almox_mat_carac
    ON planos_inspecao_almoxarifado(material_id, caracteristica) WHERE ativo = 1`);

  // As MEDIDAS de uma inspeção (preenchidas pela Task 3, dentro de `decidirInspecao`).
  //
  // RN-05 — O PLANO É CONGELADO NO ATO. `caracteristica`, `unidade`, `valor_nominal` e os dois
  // desvios são CÓPIAS do plano no instante da inspeção, não uma referência a ele: editar o plano
  // depois NÃO pode reescrever a inspeção antiga. É a mesma razão da RN-05 da Etapa 26 (renomear
  // categoria não reclassifica o acervo) e da regra da Etapa 22 (a trilha não muda retroativamente).
  // `ferramenta_nome` é congelado pelo mesmo motivo — o instrumento pode ser renomeado ou baixado.
  //
  // `plano_id` é NOT NULL: o CRUD faz soft delete, então o plano NUNCA é apagado e não existe
  // medida órfã por exclusão. `valor_medido` é NOT NULL porque medida não numérica é 400 e NÃO
  // grava nada (RN-07) — um NULL aqui seria uma reprovação sem número por trás.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS medidas_inspecao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inspecao_id INTEGER NOT NULL,
    plano_id INTEGER NOT NULL,
    caracteristica TEXT,
    unidade TEXT,
    valor_nominal REAL,
    desvio_inferior REAL,
    desvio_superior REAL,
    valor_medido REAL NOT NULL,
    conforme INTEGER NOT NULL,
    ferramenta_id INTEGER,
    ferramenta_nome TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inspecao_id) REFERENCES inspecoes_recebimento_almoxarifado(id),
    FOREIGN KEY (plano_id) REFERENCES planos_inspecao_almoxarifado(id)
  )`);

  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_medidas_inspecao_almox_inspecao
    ON medidas_inspecao_almoxarifado(inspecao_id)`);

  // ── Não conformidade NUMERADA (Etapa 43, features 08 + 09) ──────────────────────────────────
  //
  // POR QUE UMA TABELA SÓ, com `origem` (D1). A spec 08 pede "divergência formal numerada" e a 09
  // pede "não conformidade formal numerada" — é o MESMO documento visto de dois lados. Duas
  // tabelas divergiriam na primeira edição e dariam DOIS números para o mesmo fato físico, que é
  // a classe de bug que este módulo mais combate. O precedente a favor é
  // `anexos_documento_almoxarifado`: tabela única com `entidade` + `entidade_id`, que serviu seis
  // consumidores sem virar duas. `origem` aceita `INVENTARIO` no dia em que for pedido, sem
  // migração — ele fica FORA agora porque a divergência de inventário tem fluxo próprio.
  //
  // POR QUE `material_id` E `recebimento_id` MORAM AQUI, e não saem de JOIN pela origem: são
  // CONGELADOS no ato da abertura, qualquer que seja a origem. É isso que torna a listagem
  // NÃO-POLIMÓRFICA — um `LEFT JOIN materiais` + `LEFT JOIN recebimentos` e pronto, em vez de dois
  // caminhos de JOIN com metade das colunas vindo nula para metade das linhas.
  //
  // POR QUE o fato (`quantidade_*`, `divergencia`) é copiado e não lido do item: mesmo precedente
  // das medidas de inspeção logo acima (RN-05 da Etapa 27) — o documento conta o que se observou
  // NAQUELE instante, e reconferir o item depois de DECIDIDA não pode reescrever a história.
  // Enquanto a NC está ABERTA o fato ainda está sendo apurado e é atualizado (RN-04); depois, não.
  //
  // Os nomes de coluna seguem o que o schema JÁ usa: `motivo_cancelamento`, `cancelado_em` e o
  // padrão `<particípio masculino>_por_id/_nome` (`criado_por_nome`, `conferido_por_nome`,
  // `recebido_por_nome`… — 19 colunas). `aberta_por_nome`/`decidida_em` seria flexão que não
  // existe em nenhuma delas, e DDL fica para sempre.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS nao_conformidades_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    origem TEXT NOT NULL,
    referencia_tipo TEXT NOT NULL,
    referencia_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ABERTA',
    material_id INTEGER,
    recebimento_id INTEGER,
    quantidade_esperada REAL,
    quantidade_recebida REAL,
    divergencia REAL,
    descricao TEXT,
    decisao TEXT,
    justificativa TEXT,
    aberto_por_id INTEGER,
    aberto_por_nome TEXT,
    aberto_automaticamente INTEGER DEFAULT 0,
    decidido_por_id INTEGER,
    decidido_por_nome TEXT,
    decidido_em DATETIME,
    motivo_cancelamento TEXT,
    cancelado_em DATETIME,
    -- Carimbo da RN-10: "o fato deste documento foi SUPERADO". Escrito quando o item volta a NAO
    -- ter divergencia DEPOIS de o documento ter sido decidido. Existe porque sem ele o modulo
    -- ficava MUDO no cenario medido pela revisao adversarial: decidir, corrigir, quebrar de novo
    -- no mesmo numero — a guarda de reabertura via "mesmo fato" e nao abria nada, e o cartao
    -- antigo ja tinha excluido o item por ele ter documento. Ver getUltimaEncerrada.
    fato_superado_em DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // O índice é ÚNICO e PARCIAL, e as duas coisas importam (D5):
  //
  //   - ÚNICO sobre `(origem, referencia_tipo, referencia_id, tipo)`: reconferir dez vezes o mesmo
  //     item não pode abrir dez documentos. A colisão é detectada PELO BANCO, nunca por um
  //     SELECT-antes-do-INSERT, que tem janela de corrida (mesma razão escrita em extended.js:200).
  //   - PARCIAL `WHERE status = 'ABERTA'`: sem isso, decidir uma NC trancaria o par item+tipo para
  //     sempre — chegou a menos e aceitou-se; reconferiu e faltou MAIS ainda: isso é fato novo e
  //     merece documento novo. Duas NCs ENCERRADAS do mesmo item são consequência DESEJADA. A
  //     guarda contra reabrir sem fato novo é a RN-10, em código (nonConformityService), porque é
  //     comparação por epsilon e índice não sabe fazer isso.
  //
  // Sem try/catch, como `idx_planos_inspecao_almox_mat_carac` e pela mesma razão medida: a tabela
  // NASCE com o índice, não existe base legada com NC duplicada porque não existe base legada com
  // NC. O try/catch da Etapa 26 foi para um índice acrescentado a tabela que JÁ tinha dados.
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS idx_nc_almox_aberta
    ON nao_conformidades_almoxarifado(origem, referencia_tipo, referencia_id, tipo)
    WHERE status = 'ABERTA'`);

  // A consulta da tela e a do alerta são as duas "abertas, mais velhas primeiro".
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_nc_almox_status
    ON nao_conformidades_almoxarifado(status, created_at)`);

  // ── Etapa 45 (RN-01) — O ESTADO DE EXECUÇÃO DA DECISÃO ───────────────────────────────────────
  //
  // O requisito da feature 09 é *"acompanhar se a devolução/análise/substituição já foi
  // executada"*, e até aqui a NC respondia só "o que se decidiu". Decidir `DEVOLVER` é intenção;
  // a caixa continua no galpão até alguém embalar, emitir documento e chamar a transportadora.
  //
  // ⚠️ POR QUE SÃO DOIS GESTOS, e não um só como na Etapa 44: lá a decisão de ACEITAR executava
  // no mesmo clique e estava certo, porque liberar é ato ADMINISTRATIVO — o material está no
  // galpão antes e depois, só deixa de estar retido. Devolver não é: o material SAI. Baixar o
  // estoque no instante da decisão faria o sistema afirmar uma remessa que ainda não aconteceu, e
  // o galpão teria material que o sistema diz não existir.
  //
  // `execucao_estado`: `PENDENTE` (a decisão exige ato externo), `EXECUTADA`, ou `NAO_SE_APLICA`
  // (as duas decisões de aceitação, que já se executaram na 44). NULL = NC ainda não decidida.
  // `execucao_movimentacao_id` é o elo com o livro — INTEGER solto, no padrão do módulo.
  const ncCols = [
    "execucao_estado TEXT",
    'execucao_em DATETIME',
    'execucao_por_id INTEGER',
    'execucao_por_nome TEXT',
    'execucao_observacoes TEXT',
    'execucao_movimentacao_id INTEGER',
  ];
  for (const col of ncCols) await safeAlter(db, `ALTER TABLE nao_conformidades_almoxarifado ADD COLUMN ${col}`);

  // ── Etapa 46 — QUEM cancelou, e por que estas DUAS colunas sao o discriminador da etapa ─────
  //
  // A tabela ja tinha `motivo_cancelamento` e `cancelado_em` desde a Etapa 43, e ficou PELA
  // METADE: `conferencias_almoxarifado` tem o QUARTETO completo desde a Etapa 17
  // (cancelado_por_id / cancelado_por_nome / cancelado_em / motivo_cancelamento, mais abaixo neste
  // arquivo). Esta etapa completa o da NC, e nao e so simetria:
  //
  // ⚠️ `cancelado_por_id IS NOT NULL` E O DISCRIMINADOR ENTRE OS DOIS SIGNIFICADOS DE `CANCELADA`.
  // Ate a Etapa 45, cancelar era UM ato so — automatico, dentro de
  // `sincronizarNaoConformidadeQuantidade`, quando a divergencia DESAPARECE. A Etapa 46 acrescenta
  // o cancelamento HUMANO, e nele o problema NAO desapareceu: ele continua de pe, e uma pessoa
  // decidiu encerrar o documento. Os dois consumidores do estado precisam distinguir:
  //
  //   · `CANCELADA` + `cancelado_por_id IS NULL`  -> o fato sumiu; NAO e encerramento
  //   · `CANCELADA` + `cancelado_por_id NOT NULL` -> encerrado por PESSOA; E encerramento
  //
  // O desenho da 46 tentou primeiro `decidido_em` como discriminador, e a revisao da Fase 2
  // mostrou por execucao que ele e EXCLUSIVO mas NAO SUFICIENTE: uma NC ABERTA cancelada por
  // pessoa tem `decidido_em IS NULL`, a MESMA assinatura do cancelamento automatico — e o gancho
  // de quantidade reabriria, a cada salvamento de NF, o documento que a pessoa acabou de anular.
  //
  // NULL nas linhas antigas e exatamente o certo: toda NC cancelada antes desta etapa e
  // automatica, por construcao (o unico escritor de `CANCELADA` tinha `WHERE status = 'ABERTA'` e
  // exigia `aberto_automaticamente`). Sem backfill, de proposito.
  await safeAlter(db, 'ALTER TABLE nao_conformidades_almoxarifado ADD COLUMN cancelado_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE nao_conformidades_almoxarifado ADD COLUMN cancelado_por_nome TEXT');
  await migrateBackfillExecucaoEstadoNc(db);

  const recebCols = [
    "tipo_recebimento TEXT DEFAULT 'NOTA_FISCAL'",
    'fornecedor_cnpj TEXT',
    'pedido_compra_numero TEXT',
    'nota_serie TEXT',
    'data_emissao_nf DATE',
    'data_entrada_nf DATE',
    'cfop_nota TEXT',
    'cfop_entrada TEXT',
    'chave_nfe TEXT',
    'base_icms REAL DEFAULT 0',
    'valor_icms REAL DEFAULT 0',
    'valor_produtos REAL DEFAULT 0',
    'frete REAL DEFAULT 0',
    'desconto REAL DEFAULT 0',
    'outras_despesas REAL DEFAULT 0',
    'valor_ipi REAL DEFAULT 0',
    'valor_total_nota REAL DEFAULT 0',
    'compras_responsavel_id INTEGER',
    'compras_responsavel_nome TEXT',
    'compras_data DATETIME',
    'faturamento_responsavel_id INTEGER',
    'faturamento_responsavel_nome TEXT',
    'faturamento_data DATETIME',
    'contas_pagar_id INTEGER',
    'etapa_atual TEXT DEFAULT \'ALMOXARIFADO\'',
    // Etapa 70 (T0b): claim do PROCESSAMENTO no nivel do documento — dois "Processar Nota" ao
    // mesmo tempo geravam duas contas a pagar e o gancho pos-entrada rodava no perdedor. Ver
    // `reivindicarProcessamento` no receiptService. Nao e status novo (telas e listas nao mudam).
    'processando_em DATETIME',
    // Etapa 122 (C255b, B788): quando o gesto "Finalizar Conferencia" rodou (a primeira vez). Gravada no MESMO UPDATE do
    // status (`avancarWorkflow`); o relatorio de fornecedor le esta coluna — antes lia a trilha FINALIZAR_CONFERENCIA, que e
    // nao-fatal desde a 121 e pode faltar com o ato feito. Legado: `migrateBackfillConferenciaFinalizadaEm`.
    'conferencia_finalizada_em DATETIME',
    // Etapa 176 (RN-176.01, C1): a OS PROPRIA do recebimento sem pedido (NF de material de cliente para industrializacao).
    // Recebimento de pedido NAO grava (fica NULL): a OS dele e a do pedido, lida viva (`reservaDaOs.osDoRecebimento`).
    'os_id INTEGER',
  ];
  for (const col of recebCols) await safeAlter(db, `ALTER TABLE recebimentos_material_almoxarifado ADD COLUMN ${col}`);

  // Etapa 36: a tabela de recebimentos nao tinha indice NENHUM alem do UNIQUE de `numero`
  // (`grep "INDEX.*recebimentos"` voltava vazio), e a guarda de NF duplicada roda em TODA criacao.
  // NAO e unico, de proposito — ver o comentario de `assertNotaNaoDuplicada` no receiptService.
  // Vem DEPOIS do safeAlter de `recebCols` porque a ordem importa para banco antigo.
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_receb_nf_fornecedor ON recebimentos_material_almoxarifado(nota_fiscal, fornecedor_id)');

  const recebItemCols = [
    // Etapa 57 (Fase 5): o endereco onde ESTE item entrou. A devolucao ao fornecedor precisa dele: o
    // livro nao guarda o item, e o mesmo material duas vezes na nota em enderecos diferentes fazia a
    // busca pela movimentacao escolher o endereco errado.
    'localizacao_entrada_id INTEGER',
    'valor_unitario REAL DEFAULT 0',
    'valor_total REAL DEFAULT 0',
    'valor_icms REAL DEFAULT 0',
    'valor_ipi REAL DEFAULT 0',
    'reducao_icms_percent REAL DEFAULT 0',
    // Etapa 5, correcao de review: quanto DESTE item especifico esta retido em quarentena.
    // Antes a inspecao inferia o retido de quantidade_recebida (que conferirRecebimento pode
    // sobrescrever sem guarda) e a fila filtrava por quantidade_em_inspecao do MATERIAL (um pool
    // compartilhado entre itens de recebimentos diferentes). Rastrear por item e o mesmo rigor
    // da Etapa 4, que vinculou a reserva ao item via item_requisicao_id.
    'quantidade_em_inspecao REAL DEFAULT 0',
    // Etapa 6: o lote nasce aqui. `lote` TEXT ja existia e vira o codigo digitado na conferencia;
    // estes quatro completam o que a NF traz e o lote precisa. `data_fabricacao_lote` entrou no
    // review final: `lotes_almoxarifado.data_fabricacao` existia desde a Task 1 e NINGUEM a
    // escrevia — coluna sem escritor, exatamente o padrao que esta etapa veio combater. Ou ganhava
    // escritor, ou saia; ganhou (tela do recebimento -> item -> lote).
    'lote_id INTEGER',
    'data_validade_lote DATE',
    'data_fabricacao_lote DATE',
    'corrida_lote TEXT',
    // Etapa 6, review final: marca de idempotencia da entrada no estoque. `darEntradaEstoque`
    // reclama o item aqui (UPDATE ... WHERE entrada_estoque_em IS NULL) ANTES de mover saldo, e
    // pula quem ja entrou. Sem isto, uma nota que falhava no meio podia ser reprocessada e
    // creditava DE NOVO os itens que ja tinham entrado (reproduzido: 10 viraram 20).
    'entrada_estoque_em DATETIME',
    // Etapa 6b, Task 6: numeros de serie da NF para este item, um por linha (texto livre, igual
    // ao campo `lote`). `darEntradaEstoque` faz o parse e declara `exigeSerie` ao motor; o motor
    // e quem cria/reativa as linhas em series_almoxarifado. Este texto e so o que o operador
    // digitou — a fonte de verdade de "quais series existem" continua sendo series_almoxarifado.
    'series TEXT',
    // Etapa 37: QUAL linha do pedido de compra este item atendeu. Sem ela o recebimento sabia o
    // MATERIAL mas nao a linha, e duas linhas do mesmo material no mesmo pedido (precos ou prazos
    // diferentes, caso legitimo) eram indistinguiveis — nem depois dava para reconstruir a conta.
    // INTEGER SOLTO, sem FK, no padrao do modulo: o pedido e tabela CORE e a linha pode ser
    // apagada pelo Compras sem que o recebimento deixe de ser historico valido.
    'pedido_item_id INTEGER',
    // Etapa 71 (D4/B332): QUAL `ENTRADA_COMPRA` este item gerou. Sem ela o estorno da entrada so
    // achava o item pelo par (recebimento_id, material_id) — ambiguo quando a nota tem dois itens do
    // mesmo material (duas linhas do mesmo pedido). Mesmo padrao de `localizacao_entrada_id`:
    // gravada por `darEntradaEstoque` logo depois da entrada, INTEGER solto, sem FK, sem backfill
    // (o passado se resolve na hora do estorno, `estornarEntradaNoPedido`).
    'movimentacao_entrada_id INTEGER',
  ];
  for (const col of recebItemCols) await safeAlter(db, `ALTER TABLE recebimentos_material_itens_almoxarifado ADD COLUMN ${col}`);
  await migrateBackfillItemQuantidadeEmInspecao(db);
  // Etapa 205 (Fase 5 P2, B1380): o desconto do lote impedido (`loteImpedido.js`) le a inspecao por lote em toda aprovacao, separacao
  // e linha da fila; sem indice era a tabela inteira por item. Depois do safeAlter de `lote_id` (banco antigo nao tinha a coluna).
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_receb_itens_almox_lote
    ON recebimentos_material_itens_almoxarifado(lote_id)`);
  // Etapa 217 (Fase 2 I3): o retido do lote (`retidoDoLote.js`) le a reprovacao da inspecao por item de recebimento em toda leitura
  // do lote impedido e do automatico; sem indice o SQLite montava um indice automatico por consulta.
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_inspecoes_receb_item_almox
    ON inspecoes_recebimento_almoxarifado(recebimento_item_id)`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_pedido_compra (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id INTEGER NOT NULL,
    material_id INTEGER,
    codigo TEXT,
    descricao TEXT,
    quantidade REAL NOT NULL DEFAULT 1,
    valor_unitario REAL DEFAULT 0,
    unidade TEXT DEFAULT 'UN',
    FOREIGN KEY (pedido_id) REFERENCES pedidos_compra(id),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Etapa 37: a coluna que faz o PEDIDO saber quanto dele ja chegou. Medido na Fase 0 por sonda
  // executada: a tabela tinha 8 colunas, UM leitor e ZERO escritores, e um pedido de 10 unidades
  // recebeu 25 em tres recebimentos continuando `ABERTO` com `quantidade = 10` — nao havia onde
  // guardar o recebido. Aditiva, por `safeAlter`, e SEM ledger de proposito (decisao 2 do design):
  // os 4 ids de `schema_migrations_almoxarifado` sao reconstrucao/backfill/seed, as ~40 chamadas de
  // `safeAlter` deste arquivo nao tem ledger, e `COUNT(itens_pedido_compra) = 0` — nao existe
  // backfill a marcar. `REAL DEFAULT 0` e NAO `NOT NULL`: a aritmetica do saldo
  // (`quantidade - COALESCE(quantidade_recebida, 0)`) nao pode virar NaN na primeira leitura, e um
  // `NOT NULL` sem default faria o ALTER FALHAR em banco de producao com linhas.
  const itensPedidoCols = [
    'quantidade_recebida REAL DEFAULT 0',
    // Etapa 39 (B20): as 5 colunas de LINHA do documento que a Etapa 32 da main tinha e o merge
    // B18 descartou — producao ja as tem fisicamente com estes nomes (o `safeAlter` ignora o
    // duplicate). `item_numero` e a posicao 1..n atribuida pelo servidor (RN-39.01); `ncm` e
    // `peso_unitario` nascem do material e podem ser sobrescritos por linha; `ipi_percentual`
    // alimenta `ipi_linha` em `pedidoTotais.js`. `data_entrega` por item NAO volta (decisao da
    // Etapa 33: a entrega e do pedido, `previsao_entrega`). Vivem aqui e nao em `index.js` porque
    // `initSchema` roda no harness — chegam a toda suite sem stub.
    'item_numero INTEGER',
    'ncm TEXT',
    'peso_unitario REAL',
    'ipi_percentual REAL DEFAULT 0',
    'observacao TEXT',
    // Etapa 193 (RN-193.07): a OS do ITEM, texto livre ate 60 (so justificativa da compra: nao reserva, nao entra no
    // recebimento nem no encerramento/exclusao da OS, que leem `pedidos_compra.os_id`). NULL = item sem OS.
    'os_texto TEXT',
    // Etapa 213 (RN-213.01): o codigo do fornecedor do cabecalho para este material, FOTO do vinculo (Etapa 212) no salvar.
    'codigo_fornecedor TEXT',
    // Etapa 330 (RN-PC.19, B134): a UNIDADE DE COMPRA do item (kg, pc, m — rotulo pç), em que estao a quantidade e o preco, e o PESO
    // TOTAL do item em kg. NULL em `unidade_compra` = linha do regime antigo (unidade do material, peso opcional). `unidade` continua
    // a do estoque (a que o recebimento le); nao ha conversao no recebimento (limitacao declarada, letra D).
    'unidade_compra TEXT',
    'peso_total REAL',
  ];
  for (const col of itensPedidoCols) await safeAlter(db, `ALTER TABLE itens_pedido_compra ADD COLUMN ${col}`);
  // Indice em `pedido_id`: a tabela nao tinha NENHUM indice, e a partir desta etapa toda leitura
  // de saldo do pedido (rota aux, rota de itens e o acumulador da entrada) filtra por pedido_id.
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_itens_pedido_compra_pedido ON itens_pedido_compra(pedido_id)');
  // Etapa 324 (RN-324.01, B131): os DESTINOS de um item do pedido — o item dividido entre OS, departamento e estoque geral. Tabela
  // filha nova (nada a migrar: item sem linha aqui = como antes). `os_numero` e a foto do numero da OS no salvar; `setor` e o NOME
  // do departamento (`setores_requisicao_almoxarifado`, como `requisicoes.departamento`). O custo de cada parte nao e gravado.
  // Ninguem do almoxarifado le esta tabela ainda (o recebimento e o item 18). `pedidoCompraService` apaga os filhos antes das linhas.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_pedido_compra_destinos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('os', 'setor', 'estoque')),
    os_id INTEGER,
    os_numero TEXT,
    setor TEXT,
    quantidade REAL NOT NULL,
    ordem INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES itens_pedido_compra(id) ON DELETE CASCADE
  )`);
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_itens_pedido_compra_destinos_item ON itens_pedido_compra_destinos(item_id)');
  // Etapa 332 (Fase 5, achados 1 e 2; B136): o que a CHEGADA deu a cada destino, por item da nota — gravado uma vez, sob a trava da nota,
  // na primeira distribuicao do item (a retomada le de novo daqui). A nota seguinte da mesma linha preenche o que FALTA a cada destino
  // (parte - o que as entradas vivas deram); o estorno solta so a reserva dos destinos do item estornado. Sem isto a cascata era pela
  // posicao (o estorno da 1a nota abria um buraco que a reentrega pulava) e o estorno soltava a reserva de departamento de outro item.
  // `destino_id` = `itens_pedido_compra_destinos.id` (o pedido com recebimento nao se edita); `tipo` 'excedente' = o que passou dos destinos.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS recebimento_itens_destinos_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recebimento_item_id INTEGER NOT NULL,
    destino_id INTEGER,
    tipo TEXT NOT NULL CHECK (tipo IN ('os', 'setor', 'estoque', 'excedente')),
    os_id INTEGER,
    setor TEXT,
    quantidade REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_recebimento_itens_destinos_item ON recebimento_itens_destinos_almoxarifado(recebimento_item_id)');

  // ── Itens de cotação (Etapa 41, Task 1) ──
  // Espelho de `itens_pedido_compra` SEM `quantidade_recebida` (cotação não é recebida): `codigo`,
  // `descricao` e `unidade` copiados do material por `resolverItens` (a tela de edição lê por linha,
  // como o pedido). `valor_unitario` tem o MESMO nome da linha do pedido de propósito: a conversão
  // copia sem renomear e o custo médio do recebimento (U1 da Etapa 37) herda o preço da cotação.
  // Vive AQUI e não em `index.js` (onde está `cotacoes`) porque `initSchema` roda no harness
  // (`testApp.js:32`): a tabela chega a toda suíte com a DDL de produção, sem stub — a divergência
  // stub/produção foi a classe de defeito da F1 da Etapa 40.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_cotacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cotacao_id INTEGER NOT NULL,
    material_id INTEGER,
    codigo TEXT,
    descricao TEXT,
    quantidade REAL NOT NULL DEFAULT 1,
    valor_unitario REAL DEFAULT 0,
    unidade TEXT DEFAULT 'UN',
    FOREIGN KEY (cotacao_id) REFERENCES cotacoes(id),
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_itens_cotacao_cotacao ON itens_cotacao(cotacao_id)');
  // Etapa 213 (RN-213.01): o codigo do fornecedor da cotacao para este material, foto do vinculo no salvar.
  await safeAlter(db, 'ALTER TABLE itens_cotacao ADD COLUMN codigo_fornecedor TEXT');

  // Etapa 367 (RN-367.01, B150): o PEDIDO DE COTACAO — nome e prazo que agrupam as cotacoes da mesma compra. Mora aqui (nao em
  // `index.js`) pelo mesmo motivo de `itens_cotacao`: chega ao harness com a DDL de producao. A coluna `cotacoes.pedido_cotacao_id`
  // (sem FK, como o stub) entra no callback do CREATE de `cotacoes` no `index.js` e a mao no stub do harness.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS pedidos_cotacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    prazo DATE,
    observacao TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Devoluções ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS devolucoes_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    motivo TEXT NOT NULL,
    condicao TEXT,
    destino TEXT DEFAULT 'ESTOQUE',
    origem_os_id INTEGER,
    origem_projeto_id INTEGER,
    responsavel_id INTEGER,
    responsavel_nome TEXT,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Etapa 7: vinculo da devolucao a entrega que ela desfaz, e o lote que voltou. Via safeAlter
  // porque a tabela ja existe em producao. `movimentacao_saida_id` e o que permite validar
  // "nao devolver mais do que foi entregue" e dar rastro; `lote_id` e o lote herdado da saida
  // (ou informado a mao numa devolucao avulsa) — sem ele, o saldo devolvido de material
  // controlado ficava preso: entrava com lote NULL e a saida seguinte, que exige lote, nao
  // achava nenhum.
  await safeAlter(db, 'ALTER TABLE devolucoes_material_almoxarifado ADD COLUMN movimentacao_saida_id INTEGER');
  await safeAlter(db, 'ALTER TABLE devolucoes_material_almoxarifado ADD COLUMN lote_id INTEGER');

  // ── Etapa 8b: remessas para terceiros ──────────────────────────────────────────────────────
  // fornecedor_id e INTEGER SOLTO + fornecedor_nome espelhado, SEM FK. Padrao do modulo
  // (lotes_almoxarifado, recebimentos_material_almoxarifado) e a razao e concreta: `fornecedores`
  // e criada em server/index.js, NAO por este initSchema, e por isso pode nao existir — uma FK
  // aqui faria a criacao da tabela falhar. O nome espelhado tambem preserva o documento se o
  // fornecedor for renomeado depois.
  //
  // proprietario_cliente_id: quando a chapa que vai galvanizar e de um CLIENTE, a remessa e
  // isenta da guarda de OS/projeto (ownerRules.TIPOS_ISENTOS_DONO) — mas com contrapartida
  // OBRIGATORIA: o dono fica registrado aqui e o documento de remessa nomeia o cliente. Sem isso
  // a isencao viraria um caminho para material de cliente sair do predio sem rastro de
  // propriedade, o oposto do que a Etapa 8 construiu. Nao se cria conceito novo: e o mesmo
  // proprietario_cliente_id de materiais_almoxarifado.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS remessas_terceiro_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    numero TEXT UNIQUE NOT NULL,
    fornecedor_id INTEGER,
    fornecedor_nome TEXT,
    tipo_servico TEXT,
    os_id INTEGER,
    projeto_id INTEGER,
    pedido_compra_id INTEGER,
    proprietario_cliente_id INTEGER,
    proprietario_cliente_nome TEXT,
    prazo_previsto DATE,
    status TEXT NOT NULL DEFAULT 'ABERTA',
    observacoes TEXT,
    criado_por INTEGER,
    criado_por_nome TEXT,
    enviado_em DATETIME,
    enviado_por INTEGER,
    encerrado_em DATETIME,
    encerrado_por INTEGER,
    encerramento_destino TEXT,
    encerramento_justificativa TEXT,
    cancelado_em DATETIME,
    cancelado_por INTEGER,
    cancelamento_motivo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // `enviado_em` no ITEM (nao so no cabecalho) e o claim de idempotencia do envio, no molde
  // exato de recebimentos_material_itens_almoxarifado.entrada_estoque_em: de duas execucoes
  // (reprocessamento, dois cliques em "Enviar") so uma casa `enviado_em IS NULL` e move estoque.
  // A Etapa 7 mostrou o custo de nao ter isso: reprocessar nota com falha no meio duplicava
  // estoque.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS itens_remessa_terceiro_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    remessa_id INTEGER NOT NULL REFERENCES remessas_terceiro_almoxarifado(id),
    material_id INTEGER NOT NULL REFERENCES materiais_almoxarifado(id),
    quantidade REAL NOT NULL,
    quantidade_retornada REAL DEFAULT 0,
    lote_id INTEGER,
    peso REAL,
    observacoes TEXT,
    enviado_em DATETIME,
    movimentacao_envio_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // O retorno e uma LISTA DE RESULTADOS, nao um escalar "quantidade que voltou" (decisao 7 do
  // design). Na 8b `material_id` e SEMPRE igual ao material do item enviado; na Etapa 8c
  // (transformacao chapa -> pecas cortadas + sobra) ele passa a poder ser OUTRO, e o vinculo de
  // rastreabilidade item enviado -> resultado ja existe. Modelar como escalar agora obrigaria a
  // 8c a reescrever a tabela.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS retornos_remessa_item_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    remessa_id INTEGER NOT NULL REFERENCES remessas_terceiro_almoxarifado(id),
    item_remessa_id INTEGER NOT NULL REFERENCES itens_remessa_terceiro_almoxarifado(id),
    material_id INTEGER NOT NULL REFERENCES materiais_almoxarifado(id),
    quantidade REAL NOT NULL,
    lote_id INTEGER,
    nota_fiscal TEXT,
    observacoes TEXT,
    movimentacao_id INTEGER,
    recebido_por INTEGER,
    recebido_por_nome TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Etapa 8c: a linha de resultado passa a saber que TIPO de resultado ela e ────────────────
  //
  // Ate a 8b todo resultado tinha material_id igual ao do item enviado — o retorno era do MESMO
  // material (tratamento termico, pintura, galvanizacao). Na transformacao (corte, dobra,
  // usinagem) sai UMA chapa e voltam 40 pecas e uma sobra: material diferente, unidade diferente,
  // e custo que precisa ser rateado.
  //
  // safeAlter e nao recriacao de tabela: as linhas ja gravadas nascem com NULL nas tres colunas, e
  // NULL AQUI SIGNIFICA ALGUMA COISA — "retorno simples, nao e transformacao". Nao e buraco de
  // migracao: e o valor correto, e e o que permite separar os dois mundos com
  // `WHERE tipo_resultado IS NOT NULL` sem tabela nova e sem backfill.
  //
  // tipo_resultado: 'PECA' | 'SOBRA' (TIPOS_RESULTADO) | NULL. E a CLASSIFICACAO DA LINHA que
  //   decide o rateio (decisao 4 e 8 do design): PECA recebe rateio, SOBRA entra a ZERO. A sobra
  //   nao e material especial — e material normal, com codigo e cadastro, e a categoria
  //   'Sucata e sobras reaproveitáveis' ja existe no CATEGORIAS_SEED deste arquivo.
  //   Por que a sobra entra a zero: chapa de R$ 1.000 -> 40 pecas + 1 sobra que e um terco da
  //   chapa; rateando por quantidade em 41 linhas a sobra carrega 2,4% do valor e as pecas ficam
  //   ~40% caras. A sobra e UMA linha e uma FATIA GRANDE — e ela que envenena a media.
  //
  // custo_unitario_aplicado: o custo POR UNIDADE que foi creditado NESTA linha, no momento em que
  //   ela foi criada. NAO e o custo atual do material (esse muda a cada entrada seguinte) — e o
  //   registro do que o rateio decidiu, e e o unico lugar onde ele fica auditavel, porque
  //   movimentacoes_almoxarifado NAO TEM coluna de custo (decisao 10 do design: acrescenta-la
  //   exigiria decidir baixa valorizada/CMV para o modulo inteiro).
  //
  // movimentacao_consumo_id: aponta para a movimentacao CONSUMO_TERCEIRO que baixou a chapa.
  //   Espelha `movimentacao_id`, que ja existe e aponta para o CREDITO desta linha. Um aponta para
  //   a entrada da peca, o outro para a baixa da chapa — os dois lados da mesma transformacao.
  //   E ELE E O AGRUPADOR DO EVENTO: as N linhas de uma transformacao compartilham o mesmo valor.
  //   E por isso que NAO existe coluna `quantidade_consumida` nem `custo_servico` aqui: uma
  //   transformacao e um EVENTO COM N LINHAS e esta tabela nao tem cabecalho de evento; grava-los
  //   em cada linha faria qualquer SUM() ingenuo contar o mesmo consumo N vezes. O cabecalho ja
  //   existe — e a propria movimentacao CONSUMO_TERCEIRO, cuja `quantidade` E o consumo.
  await safeAlter(db, 'ALTER TABLE retornos_remessa_item_almoxarifado ADD COLUMN tipo_resultado TEXT');
  await safeAlter(db, 'ALTER TABLE retornos_remessa_item_almoxarifado ADD COLUMN custo_unitario_aplicado REAL');
  await safeAlter(db, 'ALTER TABLE retornos_remessa_item_almoxarifado ADD COLUMN movimentacao_consumo_id INTEGER');

  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_remessa_terceiro_status ON remessas_terceiro_almoxarifado(status)');
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_remessa_terceiro_prazo ON remessas_terceiro_almoxarifado(prazo_previsto)');
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_itens_remessa_terceiro ON itens_remessa_terceiro_almoxarifado(remessa_id)');
  // Etapa 217 (Fase 2 I3): o retido do lote le os itens enviados por lote (`retidoDoLote.js`); sem indice era a tabela inteira por lote.
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_itens_remessa_terceiro_lote ON itens_remessa_terceiro_almoxarifado(lote_id)');
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_retornos_remessa_item ON retornos_remessa_item_almoxarifado(item_remessa_id)');
  // O agrupador do evento (todas as N linhas de uma transformacao compartilham o mesmo
  // movimentacao_consumo_id): sem indice, "quais linhas sairam desta baixa de chapa" e varredura
  // da tabela inteira de resultados.
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_retornos_remessa_consumo
    ON retornos_remessa_item_almoxarifado(movimentacao_consumo_id)`);

  // ── Sobras/Scrap ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS sobras_material_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER,
    tipo_material TEXT,
    dimensoes_originais TEXT,
    dimensoes_restantes TEXT,
    espessura REAL,
    material_descricao TEXT,
    peso_aproximado REAL,
    localizacao_id INTEGER,
    projeto_origem_id INTEGER,
    os_origem_id INTEGER,
    reutilizavel INTEGER DEFAULT 1,
    status TEXT DEFAULT 'DISPONIVEL',
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Etapa 9, Task 1: sobra ganha rastro de retalhamento ─────────────────────────────────────
  //
  // `material_id` (coluna original, acima) passa a ser lida como material de ORIGEM a partir
  // daqui: o material do qual a sobra foi retalhada. NULL continua significando sobra legada,
  // criada antes desta etapa, sem material de origem rastreado — nao e buraco de migracao, e o
  // valor correto para o que existia antes.
  //
  // norma/diametro/largura/comprimento: dimensoes ESTRUTURADAS da sobra (perfil, chapa, barra).
  //   `dimensoes_originais`/`dimensoes_restantes` (texto livre, colunas ja existentes) continuam
  //   existindo — estas colunas SOMAM para permitir filtro e ordenacao, nao substituem o texto.
  // foto: caminho do upload, no mesmo molde das outras evidencias fotograficas do modulo.
  // criado_por_id/criado_por_nome: quem gerou a sobra. Ausentes ate aqui porque o `user` de
  //   atualizarSobra (e o `criarSobra` da rota aposentada) era parametro morto — nunca gravado.
  //   E o retrato exato da pendencia nomeada na spec 23: unico servico de cauda do modulo sem
  //   rastreabilidade de autor.
  // lote_origem_id: o lote do material de origem, quando ele controla lote — sem isso a sobra de
  //   um lote com certificado perderia o vinculo ao ser gerada.
  // material_retalho_id: o material CADASTRADO que representa esta sobra no catalogo — a sobra
  //   tambem e um material normal, como a linha SOBRA da transformacao da Etapa 8c (ver
  //   TIPOS_RESULTADO acima).
  // movimentacao_baixa_id / movimentacao_entrada_id: os dois lados do evento de retalhamento no
  //   livro — a baixa do material de origem e a entrada do material_retalho_id gerado. Mesmo
  //   raciocinio do par de movimentacoes que retornos_remessa_item_almoxarifado.movimentacao_id /
  //   movimentacao_consumo_id usa acima: um evento, duas pontas, dois fios para auditar.
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN norma TEXT');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN diametro REAL');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN largura REAL');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN comprimento REAL');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN foto TEXT');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN criado_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN criado_por_nome TEXT');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN lote_origem_id INTEGER');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN material_retalho_id INTEGER');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN movimentacao_baixa_id INTEGER');
  await safeAlter(db, 'ALTER TABLE sobras_material_almoxarifado ADD COLUMN movimentacao_entrada_id INTEGER');

  // ── Etapa 9, Task 6: sucateamento e um PROCESSO, nao uma baixa solta ────────────────────────
  //
  // Ate a Etapa 9 sucatear era escolher `SUCATA` no formulario generico de movimentacao: um clique
  // de quem tem `movimentar` apagava material do patrimonio sem ninguem mais saber. A Task 5 fechou
  // aquela porta (SUCATA entrou em TIPOS_DEDICADOS) e esta tabela e o que passa a existir no lugar:
  // solicitacao -> duas assinaturas segregadas -> baixa emitida pelo motor -> destino final.
  //
  // AS DUAS PERNAS DE APROVACAO SAO COLUNAS, NAO ESTADOS (decisao 9 do design, e o docstring de
  // scrapDisposalStateMachine.js explica por que). Cada perna guarda id + nome + hora, porque
  // "quem assinou" e a pergunta que a dupla aprovacao existe para responder — e um status unico
  // nao responde. O `status` so vira APROVADO quando a SEGUNDA assinatura chega, decidido pelo
  // CASE do claim em scrapDisposalService.aprovar (UPDATE unico guardado no WHERE).
  //
  // lote_id: obrigatorio NO SERVICO quando o material tem controle_lote — a exigencia depende de
  //   uma coluna do MATERIAL, que o DDL nao tem como olhar. Sem ele, a baixa da segunda assinatura
  //   seria recusada pelo motor com as duas assinaturas ja gastas.
  // sobra_id: sucatear um retalho REGISTRADO (a linha de sobras_material_almoxarifado da Task 1/3).
  //   NULL e o caso comum — sucata que nunca foi retalho.
  // justificativa NOT NULL: o motor EXIGE justificativa em SUCATA (movementRules.REGRAS_VINCULO).
  //   Ela nasce obrigatoria aqui para a recusa acontecer na SOLICITACAO, e nao na segunda
  //   assinatura, quando ja custou duas pessoas.
  // projeto_origem_id / os_origem_id: o vinculo. Opcionais para material NOSSO e OBRIGATORIOS para
  //   material de cliente — SUCATA esta em ownerRules.TIPOS_SAIDA_COM_DONO, entao a baixa exige OS
  //   ou projeto DO DONO. Quem recusa (na solicitacao, com a mensagem da propria guarda) e
  //   scrapDisposalService.solicitar.
  // movimentacao_sucata_id: a baixa emitida na 2a aprovacao. NULL com status APROVADO NAO e estado
  //   alcancavel — se o motor recusar, o servico compensa o claim e o processo volta a SOLICITADO.
  // valor_venda / comprovante_arquivo / destino_registrado_*: o destino final (VENDIDA|DESCARTADA),
  //   registrado DEPOIS da baixa. `valor_venda` alimenta o relatorio financeiro de sucata
  //   (decisao 10), que cruza estas linhas com os lancamentos SUCATA do livro.
  //
  // SEM FK para materiais/lotes/sobras, seguindo o padrao das tabelas vizinhas desta etapa
  // (sobras_material_almoxarifado, devolucoes_material_almoxarifado): o modulo usa INTEGER solto
  // e valida no servico, onde a mensagem de erro pode ensinar o caminho em vez de estourar
  // SQLITE_CONSTRAINT.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS sucateamentos_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    lote_id INTEGER,
    sobra_id INTEGER,
    quantidade REAL NOT NULL,
    classificacao TEXT,
    peso_estimado REAL,
    projeto_origem_id INTEGER,
    os_origem_id INTEGER,
    justificativa TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'SOLICITADO',
    solicitante_id INTEGER,
    solicitante_nome TEXT,
    aprovador_almox_id INTEGER,
    aprovador_almox_nome TEXT,
    aprovado_almox_em DATETIME,
    aprovador_gestao_id INTEGER,
    aprovador_gestao_nome TEXT,
    aprovado_gestao_em DATETIME,
    rejeitado_por_id INTEGER,
    rejeitado_por_nome TEXT,
    motivo_rejeicao TEXT,
    rejeitado_em DATETIME,
    movimentacao_sucata_id INTEGER,
    valor_venda REAL,
    comprovante_arquivo TEXT,
    destino_registrado_por_id INTEGER,
    destino_registrado_por_nome TEXT,
    destino_registrado_em DATETIME,
    observacoes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // A fila de pendencias e a tela: "o que esta esperando a minha assinatura" filtra por status.
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_sucateamento_status ON sucateamentos_almoxarifado(status)');
  await dbRun(db, 'CREATE INDEX IF NOT EXISTS idx_sucateamento_material ON sucateamentos_almoxarifado(material_id)');

  // Etapa 69 (D1) — o sucateamento LIGADO a uma NC de inspecao decidida SUCATEAR. NULL = o
  // sucateamento comum (do disponivel), que nao muda. Com a coluna preenchida a segunda assinatura
  // baixa do BLOQUEADO (`doBloqueado`), carimba a inspecao e registra a execucao da NC; e o estorno
  // dessa SUCATA e recusado (D3), casando `referencia = 'SUC-'||id` com esta coluna.
  await safeAlter(db, 'ALTER TABLE sucateamentos_almoxarifado ADD COLUMN nao_conformidade_id INTEGER');
  // A guarda REAL contra duas solicitacoes concorrentes para a mesma NC (RN-04): a pre-checagem do
  // servico e so para a mensagem. Parcial em SOLICITADO — rejeitado/cancelado libera nova solicitacao.
  await dbRun(db, `CREATE UNIQUE INDEX IF NOT EXISTS ux_sucateamento_nc_solicitado
    ON sucateamentos_almoxarifado(nao_conformidade_id)
    WHERE nao_conformidade_id IS NOT NULL AND status = 'SOLICITADO'`);

  // ── Ferramentas ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ferramentas_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo_patrimonio TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    tipo TEXT,
    setor_responsavel TEXT,
    status TEXT DEFAULT 'DISPONIVEL',
    material_id INTEGER,
    observacoes TEXT,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS emprestimos_ferramenta_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ferramenta_id INTEGER NOT NULL,
    colaborador_id INTEGER,
    colaborador_nome TEXT NOT NULL,
    setor TEXT,
    data_retirada DATETIME DEFAULT CURRENT_TIMESTAMP,
    data_prevista_devolucao DATETIME,
    data_devolucao_real DATETIME,
    status TEXT DEFAULT 'EMPRESTADA',
    observacoes TEXT,
    FOREIGN KEY (ferramenta_id) REFERENCES ferramentas_almoxarifado(id)
  )`);

  await dbRun(db, `CREATE TABLE IF NOT EXISTS calibracoes_ferramenta_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ferramenta_id INTEGER NOT NULL,
    data_calibracao DATE NOT NULL,
    data_validade DATE NOT NULL,
    certificado_path TEXT,
    observacoes TEXT,
    usuario_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ferramenta_id) REFERENCES ferramentas_almoxarifado(id)
  )`);
  await dbRun(db, `CREATE TABLE IF NOT EXISTS manutencoes_ferramenta_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ferramenta_id INTEGER NOT NULL,
    descricao TEXT NOT NULL,
    data_inicio DATETIME DEFAULT CURRENT_TIMESTAMP,
    data_fim DATETIME,
    observacoes TEXT,
    usuario_id INTEGER,
    FOREIGN KEY (ferramenta_id) REFERENCES ferramentas_almoxarifado(id)
  )`);
  await dbRun(db, `CREATE TABLE IF NOT EXISTS ocorrencias_ferramenta_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ferramenta_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    responsavel_colaborador_id INTEGER,
    responsavel_nome TEXT,
    foto_path TEXT,
    usuario_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ferramenta_id) REFERENCES ferramentas_almoxarifado(id)
  )`);
  await safeAlter(db, 'ALTER TABLE ferramentas_almoxarifado ADD COLUMN numero_serie TEXT');
  await safeAlter(db, 'ALTER TABLE ferramentas_almoxarifado ADD COLUMN localizacao_id INTEGER');
  await safeAlter(db, 'ALTER TABLE ferramentas_almoxarifado ADD COLUMN exige_calibracao INTEGER DEFAULT 0');
  // Etapa 177 (RN-177.06): como a manutencao terminou — a condicao do item e o destino (USO ou BAIXA). Aditivas; a linha antiga fica NULL.
  await safeAlter(db, 'ALTER TABLE manutencoes_ferramenta_almoxarifado ADD COLUMN condicao_retorno TEXT');
  await safeAlter(db, 'ALTER TABLE manutencoes_ferramenta_almoxarifado ADD COLUMN destino TEXT');

  // ── Materiais do cliente ──
  // ── APOSENTADA na Etapa 8 (decisao 4 do design, 2026-08-12) ──────────────────────────────────
  // NAO tem escritor nem leitor no codigo: o clientMaterialService.js foi removido e as tres rotas
  // /materiais-cliente sairam junto (Task 7). Material de cliente virou material normal com dono
  // (materiais_almoxarifado.proprietario_cliente_id).
  //
  // Por que o CREATE TABLE continua aqui em vez de um DROP: a medicao de "0 linhas" foi feita no
  // banco de DESENVOLVIMENTO, e apagar tabela com base em medicao que nao cobre producao nao tem
  // volta. O CREATE IF NOT EXISTS e inofensivo (cria vazia num banco novo, nao toca num existente).
  //
  // Quem for remover de vez: (1) confirme em PRODUCAO
  //     SELECT COUNT(*) AS total,
  //            SUM(CASE WHEN ativo = 1 THEN 1 ELSE 0 END) AS ativos
  //       FROM materiais_cliente_almoxarifado;
  // (2) se houver linha, migre para materiais_almoxarifado + movimentacao de entrada ANTES — o
  // `descricao` e texto livre sem FK, entao a migracao e assistida, nao automatica; (3) so entao
  // o DROP. As rotas de escrita ja sairam nos dois cenarios: eram o caminho sem guarda.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS materiais_cliente_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL,
    projeto_id INTEGER,
    os_id INTEGER,
    descricao TEXT NOT NULL,
    nota_remessa TEXT,
    quantidade_recebida REAL DEFAULT 0,
    quantidade_consumida REAL DEFAULT 0,
    quantidade_saldo REAL DEFAULT 0,
    unidade TEXT DEFAULT 'UN',
    localizacao_id INTEGER,
    observacoes TEXT,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Anexos ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS anexos_documento_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entidade TEXT NOT NULL,
    entidade_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    arquivo_path TEXT NOT NULL,
    nome_original TEXT,
    uploaded_by INTEGER,
    uploaded_by_nome TEXT,
    descricao TEXT,
    tamanho_bytes INTEGER,
    mime_type TEXT,
    ativo INTEGER DEFAULT 1,
    deleted_by INTEGER,
    deleted_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Etapa 32: a tabela nasceu na Etapa 0 e ficou ORFA ate aqui — nenhum INSERT, nenhum SELECT,
  // nenhum indice. As sete colunas acima sao novas; em banco NOVO o CREATE ja as traz, e os
  // safeAlter abaixo viram no-op (o safeAlter engole `duplicate column name`). Em banco EXISTENTE
  // — producao, que roda desde 2026-08-03 — o CREATE TABLE IF NOT EXISTS nao faz nada e sao os
  // ALTERs que pagam. Sem os dois caminhos, uma das duas instalacoes fica sem as colunas.
  // `ativo` com DEFAULT 1 para que qualquer linha legada nasca visivel.
  for (const col of [
    'uploaded_by_nome TEXT',
    'descricao TEXT',
    'tamanho_bytes INTEGER',
    'mime_type TEXT',
    'ativo INTEGER DEFAULT 1',
    'deleted_by INTEGER',
    'deleted_at DATETIME',
  ]) await safeAlter(db, `ALTER TABLE anexos_documento_almoxarifado ADD COLUMN ${col}`);

  // A listagem SEMPRE filtra por (entidade, entidade_id, ativo). Sem indice e full scan numa
  // tabela que so cresce — mesmo raciocinio do indice da auditoria, logo abaixo. DEPOIS dos
  // ALTERs, porque o indice cita `ativo`, que so existe apos a migracao em banco antigo.
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_anexos_almox_entidade
    ON anexos_documento_almoxarifado (entidade, entidade_id, ativo)`);

  // ── Auditoria ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS auditoria_log_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entidade TEXT NOT NULL,
    entidade_id INTEGER,
    acao TEXT NOT NULL,
    usuario_id INTEGER,
    usuario_nome TEXT,
    dados_anteriores TEXT,
    dados_novos TEXT,
    justificativa TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Etapa 22, Task 1: a tabela de auditoria nasceu SEM índice nenhum e só era lida por
  // `entidade + entidade_id` de uma linha específica. A Etapa 22 abre a trilha para consulta
  // livre (período, usuário, ação), e aí um full scan por filtro vira o custo dominante numa
  // tabela que só cresce — nada a expurga. Um índice por eixo de filtro, `IF NOT EXISTS` como
  // o resto deste arquivo (idempotente, sem ledger de migração).
  //
  // `(created_at)` sozinho, não `(created_at, id)`: o ORDER BY é `created_at DESC, id DESC`,
  // mas `id` é o rowid e o SQLite já o carrega na folha do índice — o par não acrescentaria
  // nada além de bytes. `(entidade, entidade_id)` composto porque toda leitura por entidade
  // passa os dois juntos; `entidade` sozinho tem baixíssima cardinalidade (25 valores).
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_auditoria_almox_created
    ON auditoria_log_almoxarifado(created_at)`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_auditoria_almox_entidade
    ON auditoria_log_almoxarifado(entidade, entidade_id)`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_auditoria_almox_usuario
    ON auditoria_log_almoxarifado(usuario_id)`);

  // Etapa 122 (C255a, B788): o fechamento automatico do pedido de compra numa COLUNA do pedido (tabela do Compras, core —
  // decisao reversivel na letra B). Tambem em `ALTERS_PEDIDOS_COMPRA` do index.js: aqui cobre o harness e a ordem do boot.
  // Depois da Auditoria, porque o backfill le a trilha. Sem a tabela do Compras (o initSchema chegou antes do CREATE do core
  // num banco novo), a coluna vem do index.js e o backfill grava o ledger e sai.
  const temPedidosCompra = await dbGet(db, "SELECT name FROM sqlite_master WHERE type='table' AND name='pedidos_compra'");
  if (temPedidosCompra) await safeAlter(db, 'ALTER TABLE pedidos_compra ADD COLUMN fechado_automaticamente_de TEXT');
  await migrateBackfillPedidoFechadoAutomaticamente(db);
  // Etapa 122 (C255b): idem para a conferencia finalizada (a coluna nasce em `recebCols`, acima).
  await migrateBackfillConferenciaFinalizadaEm(db);
  // Etapa 123 (C223): a familia de pai 0 vira raiz (a tabela e a coluna nascem acima, em "Familias de material").
  await migrateRepararFamiliaPaiZero(db);

  // ── Solicitações de compra (integração futura) ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS solicitacoes_compra_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    motivo TEXT DEFAULT 'ESTOQUE_MINIMO',
    projeto_id INTEGER,
    os_id INTEGER,
    cliente_id INTEGER,
    status TEXT DEFAULT 'PENDENTE',
    pedido_compra_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  // Etapa 14, Task 1 (RN-01): ciclo de vida da solicitacao — RECEBIDA (automatica, D2) e
  // CANCELADA (manual, D3) sao os dois terminais que faltavam desde a Etapa 11. safeAlter, nao
  // recriacao de tabela: linhas ja gravadas na E11 nascem com NULL nas quatro colunas, que e o
  // estado correto para uma solicitacao PENDENTE/VINCULADO antiga.
  await safeAlter(db, 'ALTER TABLE solicitacoes_compra_almoxarifado ADD COLUMN recebida_em DATETIME');
  await safeAlter(db, 'ALTER TABLE solicitacoes_compra_almoxarifado ADD COLUMN cancelada_em DATETIME');
  await safeAlter(db, 'ALTER TABLE solicitacoes_compra_almoxarifado ADD COLUMN cancelada_por TEXT');
  await safeAlter(db, 'ALTER TABLE solicitacoes_compra_almoxarifado ADD COLUMN cancelamento_motivo TEXT');
  // Etapa 72, T1 (Fase 2 do plano): quanto do material o pedido ja tinha recebido NO MOMENTO do
  // vinculo. A solicitacao so enxerga o que chegou DEPOIS dele — senao, ligada por `vincular-pedido` a
  // um pedido ja parcialmente recebido, ela contaria como "chegou" o que entrou antes de ela existir.
  // NULL (legado, vinculado antes da 72) vale 0 — declarado.
  await safeAlter(db, 'ALTER TABLE solicitacoes_compra_almoxarifado ADD COLUMN recebido_no_vinculo REAL');
  // Etapa 72, Fase 5: `recebido_no_vinculo` DEIXOU DE SER LIDO. Continua gravado pelo vinculo, como
  // rastro ("quanto o pedido ja tinha recebido quando a solicitacao foi ligada"), mas nenhuma conta
  // usa: o que cada solicitacao recebeu vem do LIVRO abaixo.

  // Etapa 72, Fase 5 — O LIVRO DE ATRIBUICAO: o que de cada entrada de nota foi de cada solicitacao.
  // Antes dele o "recebido da solicitacao" era CALCULADO a cada leitura, rateando o recebido do par
  // (pedido, material) entre as VINCULADO de hoje a partir de um retrato fixo (`recebido_no_vinculo`).
  // O calculo mudava de dono quando o conjunto mudava: a irma cancelada passava o que recebeu para a
  // outra (compra em dobro), o estorno de uma nota anterior ao vinculo reabria quem ja tinha recebido,
  // e a solicitacao ligada depois era sub-creditada. Agora a atribuicao e GRAVADA uma vez, na entrada
  // (`purchaseService.fecharSolicitacoesDoPedido` com o recebimento), e nunca recalculada: o recebido
  // da solicitacao e SUM(quantidade) das linhas dela. O estorno da movimentacao grava a linha NEGATIVA
  // das linhas dela (`quantidade` < 0, mesma `movimentacao_id`) — o livro so cresce, o rastro fica.
  // Sem backfill (decisao da Fase 5, letra B): o livro nasce vazio, o que e exato para o legado de
  // producao (ver o plano da Etapa 72, Fase 5).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS solicitacao_compra_recebimentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    solicitacao_id INTEGER NOT NULL,
    pedido_compra_id INTEGER,
    material_id INTEGER NOT NULL,
    movimentacao_id INTEGER,
    quantidade REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes_compra_almoxarifado(id)
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_sc_recebimentos_solicitacao
    ON solicitacao_compra_recebimentos(solicitacao_id)`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_sc_recebimentos_movimentacao
    ON solicitacao_compra_recebimentos(movimentacao_id)`);

  // ── Alertas de estoque mínimo ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS alertas_estoque_material_almoxarifado (
    material_id INTEGER PRIMARY KEY,
    estado_estoque TEXT DEFAULT 'ACIMA',
    ultimo_alerta_enviado DATETIME,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);
  await safeAlter(db, "ALTER TABLE alertas_estoque_material_almoxarifado ADD COLUMN estado_estoque TEXT DEFAULT 'ACIMA'");
  // Etapa 12, Task 3 (RN-07): estoque ZERADO e maquina de estado IRMA, nao um terceiro valor de
  // `estado_estoque` (isso quebraria o alerta de minimo nos dois sentidos — Fase 2, medido).
  // Colunas proprias, mesmo padrao debounce/transicao de `estado_estoque`/`ultimo_alerta_enviado`.
  await safeAlter(db, "ALTER TABLE alertas_estoque_material_almoxarifado ADD COLUMN estado_zerado TEXT DEFAULT 'COM_SALDO'");
  await safeAlter(db, 'ALTER TABLE alertas_estoque_material_almoxarifado ADD COLUMN ultimo_alerta_zerado DATETIME');

  await dbRun(db, `CREATE TABLE IF NOT EXISTS alertas_estoque_historico_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER,
    canal TEXT NOT NULL,
    destinatario TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ENVIADO',
    erro TEXT,
    teste INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (material_id) REFERENCES materiais_almoxarifado(id)
  )`);

  await migrateHistoricoNullableMaterial(db);

  // ── Perfis de usuário no almoxarifado ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS perfil_almoxarifado_usuario (
    usuario_id INTEGER PRIMARY KEY,
    perfil TEXT NOT NULL DEFAULT 'PRODUCAO',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // ── Setores requisitantes e permissões de material ──
  const { ensureSetoresRequisicao } = require('./sectorMaterialService');
  await ensureSetoresRequisicao(db);

  // ── Extend requisições ──
  const reqCols = [
    'projeto_id INTEGER', 'cliente_id INTEGER', 'equipamento TEXT',
    'prioridade TEXT DEFAULT \'NORMAL\'', 'data_necessidade DATE', 'setor TEXT',
    'justificativa TEXT', 'modulo_origem TEXT',
  ];
  for (const col of reqCols) await safeAlter(db, `ALTER TABLE requisicoes_almoxarifado ADD COLUMN ${col}`);

  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN ativo INTEGER DEFAULT 1');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN ultimo_lembrete_enviado DATETIME');
  // Etapa 172 (T1, RN-172.02): a OS CADASTRADA da requisicao, opcional, ao lado do texto livre `os_referencia` (RN-A
  // da Etapa 33 intacta). Sem FK: `ordens_servico` e tabela core e a OS excluida e tolerada (M2 — a requisicao so deixa
  // de casar com a reserva da OS). Antes desta coluna o `criarReserva` da aprovacao lia `reqRow.os_id` e via sempre null.
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN os_id INTEGER');
  // Etapa 182 (T1, RN-182.01/02): a ULTIMA liberacao para retirada — a regua do alerta SEPARADO_AGUARDANDO_RETIRADA
  // (alertRegistry.js). Antes nao havia data da transicao (`updated_at` muda em qualquer gravacao). A rota grava no mesmo
  // UPDATE da liberacao; o escritor unico e o TRIGGER abaixo (emenda M1 da revisao da Fase 2): pega qualquer caminho que
  // ponha PRONTA, inclusive um `SET status=?` parametrico que uma guarda por texto-fonte nao veria. Nunca zerada: o B504, a
  // entrega e a exclusao tiram a requisicao do alerta pelo status/`ativo`, e a unica volta a PRONTA regrava (letra B).
  // `OLD.status IS NOT` (e nao `<>`): um status NULL antigo tambem conta como liberacao. Sem recursao: o trigger e de
  // `UPDATE OF status` e o corpo so grava a coluna.
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN pronta_para_retirada_em DATETIME');
  await migrateBackfillProntaParaRetiradaEm(db);
  await dbRun(db, `CREATE TRIGGER IF NOT EXISTS trg_requisicoes_pronta_para_retirada_em
    AFTER UPDATE OF status ON requisicoes_almoxarifado
    WHEN NEW.status = 'PRONTA_PARA_RETIRADA' AND OLD.status IS NOT 'PRONTA_PARA_RETIRADA'
    BEGIN
      UPDATE requisicoes_almoxarifado SET pronta_para_retirada_em = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END`);

  // ── Liberação por valor ──
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN valor_total REAL DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN requer_aprovacao_valor INTEGER DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN aprovador_valor_id INTEGER');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN aprovador_valor_nome TEXT');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN data_aprovacao_valor DATETIME');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN rejeicao_valor_motivo TEXT');

  // ── Etapa 3 (Task 1): tipo de requisição, centro de custo, local de entrega,
  // confirmação de recebimento (pelo solicitante) e encerramento (perfil aprovar_requisicao). ──
  await safeAlter(db, "ALTER TABLE requisicoes_almoxarifado ADD COLUMN tipo_requisicao TEXT DEFAULT 'CONSUMO'");
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN centro_custo_id INTEGER');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN local_entrega TEXT');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN recebimento_confirmado_por INTEGER');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN recebimento_confirmado_em DATETIME');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN encerrado_por INTEGER');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN encerrado_em DATETIME');

  await dbRun(db, `CREATE TABLE IF NOT EXISTS requisicao_lembretes_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL,
    destinatario TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ENVIADO',
    erro TEXT,
    dias_aguardando INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (requisicao_id) REFERENCES requisicoes_almoxarifado(id)
  )`);

  // ── Etapa 15 (Task 1): assinatura digital da entrega — TABELA e não coluna na requisição
  // porque a entrega é parcial por design (N entregas, N recebedores); coluna única guardaria só
  // a última assinatura e mentiria sobre as anteriores. Append-only: assinatura é evidência, não
  // se edita nem se apaga — erro se corrige colhendo outra (RN-04 do design da Etapa 15). ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS assinaturas_entrega_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL REFERENCES requisicoes_almoxarifado(id),
    recebedor_nome TEXT NOT NULL,
    arquivo TEXT NOT NULL,
    criado_por INTEGER NOT NULL,
    criado_por_nome TEXT,
    criado_em TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_assinaturas_entrega_req
    ON assinaturas_entrega_almoxarifado(requisicao_id)`);

  // ── Etapa 28 (Task 1): a separação ganha dono. TABELA append-only, não coluna na requisição,
  // porque a separação ACUMULA em rodadas (separarRequisicao soma sobre quantidade_separada):
  // `separado_por_id` no cabeçalho guardaria só o último e apagaria os outros — e quem separou
  // a primeira rodada poderia conferir a própria separação (RN-03). Mesmo padrão de
  // `assinaturas_entrega_almoxarifado` acima. Derivar da trilha de auditoria foi descartado:
  // auditoria é best-effort neste módulo, e barreira apoiada nela falha ABERTA. ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS separacoes_requisicao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL REFERENCES requisicoes_almoxarifado(id),
    usuario_id INTEGER NOT NULL,
    usuario_nome TEXT,
    itens_tocados INTEGER NOT NULL DEFAULT 0,
    itens_json TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_separacoes_req
    ON separacoes_requisicao_almoxarifado(requisicao_id)`);
  // Etapa 63: a substituicao da origem separada na entrega (append-only). Tabela propria — a
  // auditoria e best-effort e restrita a `configurar`, e a rastreabilidade do lote vai consultar por
  // lote (lote_planejado_id / lote_saida_id), nao por JSON.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS substituicoes_origem_requisicao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    localizacao_planejada_id INTEGER,
    lote_planejado_id INTEGER,
    localizacao_saida_id INTEGER,
    lote_saida_id INTEGER,
    automatica INTEGER NOT NULL DEFAULT 0,
    movimentacao_ids TEXT,
    motivo TEXT,
    usuario_id INTEGER,
    usuario_nome TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_substituicoes_req ON substituicoes_origem_requisicao(requisicao_id)`);
  // Etapa 270 (B1643, RN-270.01): as OUTRAS prateleiras de onde a caixa de um item foi separada (a 1a continua nas colunas
  // origem_separacao_id/lote_separacao_id/quantidade_origem_separacao do item, a unica que guarda a prateleira). Aditiva: item sem linha
  // vale como antes. A quantidade gravada so sobe na separacao; quem le limita pela caixa (`partesEfetivas`, B1644).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS partes_separacao_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_requisicao_id INTEGER NOT NULL,
    requisicao_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    localizacao_id INTEGER NOT NULL,
    lote_id INTEGER,
    quantidade REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_partes_separacao_item ON partes_separacao_almoxarifado(item_requisicao_id)`);
  // Etapa 98 (B507): a devolucao da caixa a prateleira (append-only, molde da substituicoes_origem_requisicao). Tabela
  // propria e nao rodada negativa em separacoes_requisicao_almoxarifado: os leitores somam as rodadas, e a barreira
  // "quem separou nao confere" passaria a barrar quem devolveu. Nenhum UPDATE/DELETE no codigo.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS devolucoes_caixa_requisicao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    material_id INTEGER NOT NULL,
    quantidade REAL NOT NULL,
    separado_antes REAL NOT NULL,
    separado_depois REAL NOT NULL,
    entregue REAL NOT NULL DEFAULT 0,
    localizacao_planejada_id INTEGER,
    lote_planejado_id INTEGER,
    motivo TEXT NOT NULL,
    status_antes TEXT,
    status_depois TEXT,
    conferencia_limpa INTEGER NOT NULL DEFAULT 0,
    usuario_id INTEGER NOT NULL,
    usuario_nome TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_devolucoes_caixa_req ON devolucoes_caixa_requisicao(requisicao_id)`);
  // Etapa 65: a troca tambem na SEPARACAO (sem movimentacao). O legado e a entrega viram 'ENTREGA'.
  // Numa linha SEPARACAO, lote_saida_id e o lote SEPARADO na rodada, nao um lote que saiu do estoque —
  // a rastreabilidade por lote filtra o momento.
  await safeAlter(db, "ALTER TABLE substituicoes_origem_requisicao ADD COLUMN momento TEXT NOT NULL DEFAULT 'ENTREGA'");
  await safeAlter(db, 'ALTER TABLE substituicoes_origem_requisicao ADD COLUMN separacao_id INTEGER');
  // Segunda conferência da separação (Etapa 28, RN-05/RN-07). As colunas entram JÁ na Task 1
  // porque uma rodada nova de separação as limpa (a caixa mudou, a conferência anterior não vale).
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN conferido_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN conferido_por_nome TEXT');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN conferido_em DATETIME');

  // ── Atendimento parcial por item ──
  await safeAlter(db, 'ALTER TABLE itens_requisicao_almoxarifado ADD COLUMN quantidade_separada REAL DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE itens_requisicao_almoxarifado ADD COLUMN quantidade_entregue REAL DEFAULT 0');
  // Etapa 59: a origem PLANEJADA na separacao (endereco + lote de onde o separador tirou). Nula quando
  // nao informada ou quando rodadas diferentes nomearam origens diferentes (mista -> automatico).
  // Etapa 196: o "mista -> nula" foi revogado — a origem fica, com a quantidade dela (coluna abaixo).
  await safeAlter(db, 'ALTER TABLE itens_requisicao_almoxarifado ADD COLUMN origem_separacao_id INTEGER');
  await safeAlter(db, 'ALTER TABLE itens_requisicao_almoxarifado ADD COLUMN lote_separacao_id INTEGER');
  // Etapa 196 (RN-196.01): QUANTO da caixa saiu da origem planejada. NULL com origem = dado antigo, vale a caixa inteira
  // (RN-196.10, sem migracao); toda rodada nova grava a quantidade.
  await safeAlter(db, 'ALTER TABLE itens_requisicao_almoxarifado ADD COLUMN quantidade_origem_separacao REAL');
  await dbRun(db, `UPDATE itens_requisicao_almoxarifado
    SET quantidade_entregue = quantidade_atendida
    WHERE COALESCE(quantidade_entregue, 0) = 0 AND COALESCE(quantidade_atendida, 0) > 0`);
  // Etapa 95 (T0, B478): a caixa sem reserva soma os itens de TODAS as requisicoes de um material — sem indice por
  // material, uma varredura da tabela inteira (que nunca e apagada) por linha da fila (Fase 2, I3).
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_itens_req_almox_material
    ON itens_requisicao_almoxarifado(material_id)`);

  // ── Extend conferências (inventário) ──
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN tipo TEXT DEFAULT \'GERAL\'');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN projeto_id INTEGER');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN localizacao_id INTEGER');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN aprovador_id INTEGER');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN aprovador_nome TEXT');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN justificativa_ajuste TEXT');
  // Etapa 10 (Task 1 — so as colunas; Task 2 as usa): modo_cego (RN-01/RN-02) esconde
  // quantidade_sistema/divergencia de quem conta e nao tem `ajustar_estoque`, enquanto a
  // conferencia esta ABERTO. tolerancia_percentual (RN-01) e lida de
  // configuracoes_almoxarifado.tolerancia_inventario_percentual NA CRIACAO da conferencia e
  // gravada aqui — uma mudanca na config global depois nao muda o criterio de uma conferencia ja
  // em andamento. recontado (itens_conferencia_almoxarifado) marca a SEGUNDA vez que o item
  // recebe quantidade_contada (RN-04): libera a conclusao mesmo com divergencia acima da
  // tolerancia (RN-05), qualquer que seja o novo valor — a segunda contagem e a segunda chance,
  // nao mais uma rodada sujeita ao mesmo limiar.
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN modo_cego INTEGER DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN tolerancia_percentual REAL');
  await safeAlter(db, 'ALTER TABLE itens_conferencia_almoxarifado ADD COLUMN recontado INTEGER DEFAULT 0');

  // Etapa 10b (Task 1 — só as colunas; quem as usa são as Tasks 1-3): escopo_descricao (RN-01)
  // guarda a descrição legível do escopo com que a conferência foi criada; dupla_contagem
  // (RN-03) exige recontagem por OUTRA pessoa; impacto_financeiro (RN-05) persiste na
  // conclusão o que a Etapa 10 calculava e jogava fora. Autoria por item (RN-04): primeira
  // contagem preenche contado_por_*, cada contagem seguinte sobrescreve recontado_por_*.
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN escopo_descricao TEXT');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN dupla_contagem INTEGER DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN impacto_financeiro REAL');
  await safeAlter(db, 'ALTER TABLE itens_conferencia_almoxarifado ADD COLUMN contado_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE itens_conferencia_almoxarifado ADD COLUMN contado_por_nome TEXT');
  await safeAlter(db, 'ALTER TABLE itens_conferencia_almoxarifado ADD COLUMN recontado_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE itens_conferencia_almoxarifado ADD COLUMN recontado_por_nome TEXT');

  // Etapa 18 (RN-03): cancelar conferencia era `UPDATE ... SET status='CANCELADO'` e mais nada —
  // uma conferencia com 300 contagens sumia do fluxo sem autor, sem data e sem motivo. As quatro
  // colunas abaixo dao ao cancelamento a mesma prestacao de contas que os outros cancelamentos do
  // modulo ja tinham. `motivo_cancelamento` e obrigatorio na rota (>= 5 caracteres), mas a coluna
  // fica nullable: as conferencias canceladas ANTES desta etapa nao tem motivo para inventar.
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN cancelado_por_id INTEGER');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN cancelado_por_nome TEXT');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN cancelado_em DATETIME');
  await safeAlter(db, 'ALTER TABLE conferencias_almoxarifado ADD COLUMN motivo_cancelamento TEXT');

  // ── Etapa 47 (T3): regras de aprovação configuráveis e as pendências que elas geram ──
  // Desenho: docs/superpowers/specs/2026-09-30-almoxarifado-etapa47-aprovacoes-com-regras-design.md
  // seções 8 e 9. A pendência é a VERDADE; assinar uma NÃO muda o status da requisição — o gate
  // mora no WHERE do UPDATE de /aprovar e /aprovar-valor (9.1).
  await dbRun(db, `CREATE TABLE IF NOT EXISTS regras_aprovacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    ativo INTEGER NOT NULL DEFAULT 1,
    ordem INTEGER NOT NULL DEFAULT 0,
    tipo_requisicao TEXT,
    material_critico INTEGER,
    valor_minimo REAL,
    quantidade_minima REAL,
    centro_custo_id INTEGER,
    projeto_id INTEGER,
    aprovadores TEXT NOT NULL DEFAULT '[]',
    criado_por_id INTEGER,
    criado_por_nome TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await dbRun(db, `CREATE TABLE IF NOT EXISTS requisicao_aprovacoes_regra (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requisicao_id INTEGER NOT NULL,
    regra_id INTEGER NOT NULL,
    regra_nome TEXT,
    aprovadores TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'ABERTA',
    aprovador_id INTEGER,
    aprovador_nome TEXT,
    aprovado_em DATETIME,
    obsoleta_em DATETIME,
    obsoleta_por_nome TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (requisicao_id, regra_id)
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_req_aprov_regra_status
    ON requisicao_aprovacoes_regra (status, requisicao_id)`);
  // T5: o lembrete de regra é POR PENDÊNCIA — a reincidência é dela, não da requisição, e o log
  // diz qual pendência foi cobrada (NULL = lembrete da lane de status).
  await safeAlter(db, 'ALTER TABLE requisicao_aprovacoes_regra ADD COLUMN ultimo_lembrete_enviado DATETIME');
  await safeAlter(db, 'ALTER TABLE requisicao_lembretes_log ADD COLUMN pendencia_regra_id INTEGER');
  // Etapa 48 (RN-02/03): dois criterios novos. NULL = nao filtra, como os demais.
  await safeAlter(db, 'ALTER TABLE regras_aprovacao ADD COLUMN urgencia TEXT');
  await safeAlter(db, 'ALTER TABLE regras_aprovacao ADD COLUMN material_cliente INTEGER');
  // 9.7/C2: `regras_avaliadas_em` só é gravada DEPOIS de todas as pendências inseridas; sem ela o
  // gate de aprovação fecha. As requisições que já existem quando a coluna NASCE foram enviadas
  // antes de existir regra — recebem o carimbo, senão nenhuma delas poderia ser aprovada.
  // `safeAlter` não diz se criou a coluna, por isso o PRAGMA antes.
  // Fase 5 (regras, I2): RASCUNHO fica de fora — ainda não foi enviado, e com o carimbo o envio
  // dele com o avaliador falhando passaria pelo gate vazio. (O `/enviar` também zera o carimbo.)
  const colsReqE47 = await dbAll(db, 'PRAGMA table_info(requisicoes_almoxarifado)');
  const colunaAvaliadaNasce = !colsReqE47.some((c) => c.name === 'regras_avaliadas_em');
  await safeAlter(db, 'ALTER TABLE requisicoes_almoxarifado ADD COLUMN regras_avaliadas_em DATETIME');
  if (colunaAvaliadaNasce) {
    await dbRun(db, "UPDATE requisicoes_almoxarifado SET regras_avaliadas_em = CURRENT_TIMESTAMP WHERE regras_avaliadas_em IS NULL AND status <> 'RASCUNHO'");
  }

  // ── Config defaults ──
  const configs = [
    // Migrado de routes/almoxarifado.js (diff de segurança — Task 3): chaves base que só
    // existiam no callback do CREATE TABLE da rota.
    ['aprovacao_automatica', '0', 'Aprovar requisições automaticamente sem revisão'],
    // Etapa 47 (T2, RN-04): `limite_aprovacao_auto` SAIU daqui — prometia "quantidade máxima para
    // aprovação automática por item", e isso nunca existiu (nenhum leitor no repositório). A linha
    // já gravada em produção NÃO é apagada; ela é escondida por `configDiff.CHAVES_APOSENTADAS`.
    ['notificar_estoque_critico', '1', 'Enviar alerta quando estoque atingir mínimo'],
    ['prazo_atendimento_horas', '24', 'Prazo padrão para atendimento de requisições (horas)'],
    ['prefixo_requisicao', 'REQ', 'Prefixo do número de requisição'],
    ['prefixo_material', 'ALM', 'Prefixo do código de material'],
    ['requer_justificativa_urgente', '1', 'Exigir justificativa para requisições urgentes'],
    ['inspecao_material_critico', '1', 'Exigir inspeção para materiais críticos no recebimento'],
    ['permite_saldo_negativo_global', '0', 'Permitir saldo negativo (global)'],
    ['perfil_padrao', 'PRODUCAO', 'Perfil padrão para novos usuários no almoxarifado'],
    ['alertas_estoque_notificar_email', '1', 'Habilita alertas de estoque mínimo por e-mail'],
    ['alertas_estoque_notificar_whatsapp', '0', 'Habilita alertas de estoque mínimo por WhatsApp'],
    ['alertas_estoque_emails', '[]', 'Lista de e-mails para notificação de estoque mínimo'],
    ['alertas_estoque_whatsapp_numeros', '[]', 'Lista de números WhatsApp para notificação de estoque mínimo'],
    ['alertas_estoque_intervalo_verificacao_horas', '4', 'Intervalo sugerido de verificação de alertas (horas)'],
    ['alertas_estoque_debounce_segundos', '60', 'Debounce anti-duplicata na mesma operação (segundos; 0=desligado)'],
    ['alertas_app_url', 'https://systemgmp.online', 'URL base do sistema para links nos alertas (e-mail e WhatsApp)'],
    ['alertas_smtp_host', '', 'Servidor SMTP para alertas de estoque'],
    ['alertas_smtp_port', '587', 'Porta SMTP para alertas de estoque'],
    ['alertas_smtp_user', '', 'Usuário SMTP para alertas de estoque'],
    ['alertas_smtp_pass', '', 'Senha SMTP para alertas de estoque'],
    ['alertas_smtp_from', '', 'E-mail remetente dos alertas de estoque'],
    ['alertas_smtp_secure', '0', 'Usar TLS/SSL no SMTP dos alertas (1=sim)'],
    ['alertas_whatsapp_webhook_url', '', 'URL do webhook WhatsApp para alertas de estoque'],
    ['alertas_whatsapp_api_key', '', 'Token/chave API opcional do webhook WhatsApp'],
    ['requisicoes_notificar_email', '1', 'Habilita notificação por e-mail de novas requisições de material'],
    ['requisicoes_notificar_emails', '[]', 'Lista de e-mails para notificação de requisições (vazio = usa alertas_estoque_emails)'],
    ['compras_notificar_emails', '[]', 'E-mails do setor de Compras para solicitações automáticas de compra (itens sem estoque)'],
    ['requisicoes_lembrete_ativo', '1', 'Habilita lembretes diários por e-mail para requisições pendentes'],
    ['requisicoes_lembrete_intervalo_horas', '24', 'Intervalo mínimo entre lembretes da mesma requisição (horas)'],
    ['liberacao_valor_ativo', '0', 'Habilita aprovação de alto valor em requisições de material'],
    ['liberacao_valor_limite', '500', 'Valor máximo (R$) para liberação automática sem aprovação extra'],
    ['liberacao_valor_aprovadores', '[]', 'IDs dos usuários aprovadores de alto valor (JSON)'],
    // Etapa 10 (achado da revisão final de branch): sem a linha semeada, a chave nunca existe —
    // PUT /configuracoes só grava chave já semeada ("grava apenas chave que já existe"), então
    // GET /conferencias/tolerancia_inventario_percentual sempre voltava undefined e
    // toleranciaEfetiva() caía no fallback fixo 2, silenciosamente, mesmo que um admin tentasse
    // configurar outro valor pela tela.
    ['tolerancia_inventario_percentual', '2', 'Tolerância padrão (%) de divergência no inventário antes de exigir recontagem'],
    // Etapa 11: janela do consumo medio, regua de material parado e horizonte da solicitacao
    // (RN-01/RN-03/RN-07). Semeadas porque PUT /configuracoes so escreve chave que ja existe
    // (licao da Etapa 10) — e as tres tambem entram no array CAMPOS da tela (Task 3), senao
    // continuam ineditaveis pela UI (Fase 2).
    ['reposicao_janela_consumo_dias', '90', 'Janela (dias) do consumo médio para reposição'],
    ['reposicao_dias_sem_consumo', '180', 'Dias sem saída para material contar como parado/obsoleto'],
    ['reposicao_horizonte_solicitacao_dias', '60', 'Dias em que uma solicitação aberta ainda conta como "a caminho"'],
    // Etapa 12 (RN-01/02/03/09): fila de notificacoes. Mesma licao da Etapa 10 registrada acima —
    // config nao semeada aqui e ineditavel pelo PUT /configuracoes (que so grava chave ja
    // existente) e some da tela na Task 4. notificar_movimentacoes nasce '0' de proposito (D1 do
    // design): ligar e-mail de TODA movimentacao por default despejaria dezenas de e-mails sem
    // ninguem ter escolhido.
    ['notificar_movimentacoes', '0', 'Enviar e-mail para toda movimentacao confirmada (entrada/saida/ajuste/terceiro)'],
    ['notificacoes_worker_intervalo_min', '5', 'Intervalo (minutos) entre execucoes do worker da fila de notificacoes'],
    ['notificacoes_max_tentativas', '5', 'Numero maximo de tentativas antes de marcar a notificacao como FALHA'],
    ['alerta_lote_vencendo_dias', '30', 'Dias de antecedencia para alertar lote proximo do vencimento'],
    ['notificacoes_dest_entradas', '', 'E-mails para notificacao de entrada de material (lista; vazio = usa alertas_estoque_emails)'],
    ['notificacoes_dest_saidas', '', 'E-mails para notificacao de saida de material (lista; vazio = usa alertas_estoque_emails)'],
    ['notificacoes_dest_ajustes', '', 'E-mails para notificacao de ajuste de estoque (lista; vazio = usa alertas_estoque_emails)'],
    ['notificacoes_dest_terceiros', '', 'E-mails para notificacao de movimentacao de terceiro (lista; vazio = usa alertas_estoque_emails)'],
    ['notificacoes_dest_compras', '', 'E-mails para notificacao de solicitacao de compra gerada (lista; vazio = usa compras_notificar_emails)'],
    // Etapa 70 (receiptNotificationService): o aviso da nota que entrou no estoque e o aviso a quem
    // pediu o material. DUAS chaves (Fase 2): o da nota vai para uma lista compartilhada e nasce '0'
    // (o deploy mandaria e-mail na hora para gente real — ligar e decisao de quem opera); o do
    // solicitante vai so a quem pediu e nasce '1' (e o valor da etapa).
    ['notificar_recebimento_entrada', '0', 'Enviar aviso quando um recebimento termina de dar entrada no estoque (um por nota)'],
    ['notificar_recebimento_solicitante', '1', 'Enviar aviso ao solicitante da requisicao que aguardava o material que entrou no estoque'],
    ['notificacoes_dest_recebimento', '', 'E-mails para o aviso de entrada de recebimento (lista; vazio = usa notificacoes_dest_compras, depois compras_notificar_emails)'],
    // Etapa 16 (C4): janelas dos alertas do registro (alertRegistry.js). Mesma licao da Etapa 10
    // registrada acima — chave nao semeada e ineditavel pelo PUT /configuracoes. As tres caem na
    // validacao de dias pelo prefixo unico 'alerta_' (routes/almoxarifado.js, PREFIXOS_DIAS);
    // `reposicao_dias_sem_consumo` (regua do ESTOQUE_SEM_CONSUMO) ja existe na Etapa 11 e NAO e
    // semeada de novo.
    ['alerta_calibracao_dias', '30', 'Dias de antecedencia para alertar calibracao de ferramenta vencendo'],
    ['alerta_quarentena_dias', '7', 'Dias em quarentena (inspecao pendente) para alertar item parado'],
    ['alerta_reserva_parada_dias', '30', 'Dias de reserva ATIVA sem consumo para alertar reserva parada'],
    // Etapa 17 (C3): janela dos alertas de EVENTO (reprovado, divergencia de recebimento,
    // divergencia de inventario). O disparo desses tres e no ATO — esta janela governa o que a
    // central mostra e o que a varredura diaria re-verifica como rede de seguranca. Mesmo
    // prefixo 'alerta_' ja validado nos dois lados na Etapa 16.
    ['alerta_eventos_janela_dias', '7', 'Janela em dias que os alertas de evento (reprovado, divergencias) mostram na central'],
    // Etapa 43 (T4, D6): janela do alerta NAO_CONFORMIDADE_ABERTA — dias com a NC ainda sem
    // decisao. SEMEADA porque chave nao semeada e ineditavel pelo PUT /configuracoes (a licao da
    // Etapa 10 registrada acima): o administrador salvaria 200 "Configuracoes salvas!" e o motor
    // continuaria usando o default. Mesmo prefixo 'alerta_' ja validado nos dois lados.
    ['alerta_nc_parada_dias', '7', 'Dias com a nao conformidade ABERTA (sem decisao) para alertar documento parado'],
    // Etapa 46 (T3, RN-08): janela do alerta NAO_CONFORMIDADE_EXECUCAO_PENDENTE — dias desde a
    // DECISAO com a execucao ainda pendente. Chave PROPRIA, e nao a reutilizacao de
    // `alerta_nc_parada_dias`: sao dois prazos com dois donos (decidir e da Qualidade, executar e
    // de Compras e pode depender do fornecedor), e o motivo inteiro esta no comentario da entrada
    // em alertRegistry.js. SEMEADA pelo mesmo motivo da irma acima — chave nao semeada e
    // ineditavel pelo PUT /configuracoes (a licao da Etapa 10).
    ['alerta_nc_execucao_pendente_dias', '7', 'Dias desde a decisao com a execucao da nao conformidade ainda PENDENTE para alertar'],
    // Etapa 182 (T2, RN-182.06): janela do alerta SEPARADO_AGUARDANDO_RETIRADA — dias com a requisicao liberada para
    // retirada. SEMEADA pelo mesmo motivo das irmas (chave nao semeada e ineditavel pelo PUT /configuracoes); o prefixo
    // 'alerta_' ja a valida nos dois lados. Default 3 e palpite (letra B).
    ['alerta_retirada_parada_dias', '3', 'Dias com a requisicao liberada para retirada (caixa separada parada) para alertar'],
    // Etapa 361 (RN-361.05, B1786): janela do alerta EPI_TROCA_VENCENDO — dias de antecedencia da data de troca do EPI. SEMEADA pelo
    // mesmo motivo das irmas (chave nao semeada e ineditavel pelo PUT /configuracoes). Default 7 e palpite (letra B).
    ['alerta_epi_troca_dias', '7', 'Dias de antecedencia para alertar a troca do EPI entregue (validade de uso)'],
    // Etapa 342 (B1720, RN-342.01): os tipos em que a movimentacao MANUAL exige o motivo da lista. Nasce '[]' = desligado (nada muda
    // ate o administrador marcar). Gravada SO por PUT /motivos-movimentacao/obrigatorios (o PUT /configuracoes recusa a chave);
    // a descricao repete motivoMovimentacao.DESCRICAO_OBRIGATORIOS (sem require: motivoMovimentacao ja requer este arquivo).
    ['motivo_cadastro_obrigatorio_tipos', '[]', 'Tipos de movimentacao em que a movimentacao manual exige o motivo da lista (JSON; [] = desligado)'],
  ];
  for (const [chave, valor, desc] of configs) {
    await dbRun(db, 'INSERT OR IGNORE INTO configuracoes_almoxarifado (chave, valor, descricao) VALUES (?,?,?)', [chave, valor, desc]);
  }
  // Lixo deixado pelo PUT /almoxarifado/configuracoes antigo: a tela mandava o corpo embrulhado
  // em `{ configuracoes: [...] }` e a rota fazia Object.entries dele, gravando UMA linha de
  // chave 'configuracoes' com valor "[object Object],[object Object]". Nenhum leitor procura
  // essa chave — ela só suja a listagem de configurações. Não é chave semeada nem lida por
  // ninguém, então o DELETE não tem como levar junto configuração legítima.
  await dbRun(db, "DELETE FROM configuracoes_almoxarifado WHERE chave = 'configuracoes'");

  // ── Centros de custo ──
  await dbRun(db, `CREATE TABLE IF NOT EXISTS centros_custo_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    ativo INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await safeAlter(db, 'ALTER TABLE movimentacoes_almoxarifado ADD COLUMN centro_custo_id INTEGER');
  await safeAlter(db, 'ALTER TABLE movimentacoes_almoxarifado ADD COLUMN emergencial INTEGER DEFAULT 0');
  await safeAlter(db, 'ALTER TABLE movimentacoes_almoxarifado ADD COLUMN regularizacao_pendente INTEGER DEFAULT 0');
  // Etapa 56: o rastro da confirmação por leitura — o código da localização conferida em cada papel.
  await safeAlter(db, 'ALTER TABLE movimentacoes_almoxarifado ADD COLUMN codigo_lido_origem TEXT');
  await safeAlter(db, 'ALTER TABLE movimentacoes_almoxarifado ADD COLUMN codigo_lido_destino TEXT');

  // Etapa 11: primeiro shape de consulta do modulo com subselect correlacionado por material
  // sobre o livro inteiro (consumo medio, ultima entrada/saida) — sem indice e N x full scan.
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_mov_almox_material_tipo
    ON movimentacoes_almoxarifado (material_id, cancelado, tipo)`);
  // Etapa 271 (Fase 5): a conta do que a exclusao interrompida devolveu (`exclusaoInterrompidaSql`) roda por linha da lista das
  // entregas e procura as ENTRADAs da requisicao — sem indice em `requisicao_id` era varredura do livro por linha (medido: 450 ms numa
  // lista de 30 com 20 mil movimentos).
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_mov_almox_requisicao_material
    ON movimentacoes_almoxarifado (requisicao_id, material_id, tipo)`);
  // (29/12/2026, desempenho) A lista das movimentacoes e os filtros por periodo leem os mais novos primeiro (ORDER BY created_at DESC
  // LIMIT 200): sem indice, varria o livro inteiro e ordenava num arquivo temporario (medido com 100 mil movimentos: SCAN + TEMP
  // B-TREE). Com ele, le so as 200 do fim.
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_mov_almox_created_at
    ON movimentacoes_almoxarifado (created_at)`);

  // ── Etapa 12, Task 1 (RN-01..RN-03): fila de notificacoes — enfileirar so grava, o worker
  // (notificationQueueService.processarFila) e quem envia. hash_dedupe UNIQUE e o dedupe (RN-02,
  // sha256(evento + '|' + dedupe_chave)); INSERT OR IGNORE contra ela e no-op silencioso quando
  // repetido. destinatarios fica em TEXT (JSON, mesmo padrao das configs de lista) — leitor
  // SEMPRE via parseList do alertService, nunca split cru. DDL copiado do design.
  await dbRun(db, `CREATE TABLE IF NOT EXISTS fila_notificacoes_almoxarifado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    evento TEXT NOT NULL,                 -- MOVIMENTACAO | FERRAMENTA_LEMBRETE | SOLICITACAO_COMPRA |
                                          -- DEVOLUCAO_PARCIAL | ESTOQUE_ZERADO | LOTE_VENCENDO |
                                          -- REMESSA_VENCIDA | FALHA_NOTIFICACAO
    hash_dedupe TEXT NOT NULL UNIQUE,
    destinatarios TEXT NOT NULL,          -- JSON array (gravado por enfileirar; lido com parseList)
    assunto TEXT NOT NULL,
    corpo_html TEXT,
    corpo_texto TEXT,
    payload TEXT,                         -- JSON de contexto (ids), para o painel e o link
    status TEXT DEFAULT 'PENDENTE',       -- PENDENTE | ENVIADO | FALHA
    tentativas INTEGER DEFAULT 0,
    ultimo_erro TEXT,
    proxima_tentativa_em DATETIME,
    enviado_em DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  await dbRun(db, `CREATE INDEX IF NOT EXISTS idx_fila_notif_status
    ON fila_notificacoes_almoxarifado (status, proxima_tentativa_em)`);

  await ensureEntregaEpi(db);
  await ensureTermoFerramenta(db);
  // Etapa 212 (RN-212.01/04): o catalogo do fornecedor ganha o vinculo com o material (e a migracao do Fornecedor Principal antigo).
  await require('../compras/fornecedoresDoMaterial').garantirSchema(db);

  console.log('✅ Schema almoxarifado v3 inicializado');
}

module.exports = {
  initSchema,
  TEXTO_TERMO_PROVISORIO,
  initSchemaEmVoo,
  safeAlter,
  // Exportada para o cenario (12) da Etapa 44 poder rodar a migracao DEPOIS de criar a inspecao,
  // que e o unico jeito de simular "a inspecao ja existia no dia do deploy" num banco de teste.
  migrateBackfillLiberacaoNcInspecoesAntigas,
  // Etapa 45: mesmo motivo — o cenario do backfill precisa roda-la DEPOIS de criar a NC decidida,
  // que e o unico jeito de simular "a NC ja estava decidida no dia do deploy" num banco de teste.
  migrateBackfillExecucaoEstadoNc,
  // Etapa 377 (RN-377.09): o teste roda a migracao sobre a tabela de antes, com linhas.
  permitirDevolucaoDeEpiEmPartes,
  // Etapa 122 (C255a): o cenario do legado roda a migracao depois de montar o pedido e as trilhas.
  migrateBackfillPedidoFechadoAutomaticamente,
  migrateBackfillConferenciaFinalizadaEm, // Etapa 122 (C255b), idem
  migrateBackfillProntaParaRetiradaEm, // Etapa 182 (T1, RN-182.03), idem
  migrateRepararFamiliaPaiZero, // Etapa 123 (C223), idem
  CATEGORIAS_SEED,
  FAMILIAS_SEED,
  SETORES_ALMOX_SEED,
  TIPOS_MATERIAL_ALMOX_SEED,
  LOCALIZACOES_ALMOX_SEED,
  TIPOS_MATERIAL_ENUM,
  TIPOS_LOCALIZACAO,
  AREAS_ESPECIAIS,
  UNIDADES_SEED,
  SETORES_REQUISICAO,
  TIPOS_MOVIMENTO,
  TIPOS_RETENCAO,
  TIPOS_DEDICADOS,
  TIPOS_RESULTADO,
  TIPOS_REQUISICAO,
  TIPOS_URGENCIA,
  TIPOS_RECEBIMENTO,
  STATUS_SOBRA,
};
