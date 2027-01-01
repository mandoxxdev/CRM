/**
 * Etapa 13, Task 1 — RN-01: registro unico de relatorios do almoxarifado.
 *
 * ── Por que este arquivo existe ────────────────────────────────────────────────────────────────
 *
 * O dispatcher `GET /api/almoxarifado/relatorios/:tipo` (routes/almoxarifado/extended.js) tinha
 * 17 chaves com gate por EXCECAO — so 2 delas (`inventario-divergencias`, `solicitacoes-compra`)
 * ganharam checagem de permissao, e as duas entraram por achado de revisao final (Etapa 10b e
 * Etapa 11), nao por design. "Relatorio novo esquece o gate" e uma classe de defeito estrutural.
 * Este registro obriga toda chave a DECLARAR `acao` (nem que seja `null` explicito) e o
 * dispatcher passa a resolver o gate por aqui — apagar a checagem vira apagar uma linha do
 * registro, nao esquecer um `if`.
 *
 * ── Metadados PUROS, sem `fn` ──────────────────────────────────────────────────────────────────
 *
 * Este arquivo NAO importa nenhum service do almoxarifado de proposito: `fn` fica `null` aqui e e
 * LIGADA em extended.js (`RELATORIOS[chave].fn = ...`), que ja importa todos os services. Duas
 * razoes: (1) evita ciclo de require; (2) a Task 3 (tela) e qualquer consumidor de METADADOS
 * (lista, formulario de parametros, colunas de export) pode importar este arquivo sem carregar
 * nenhum service do modulo.
 *
 * extended.js valida na SUBIDA (throw, nao passa em silencio):
 *   (a) toda chave deste registro recebeu uma `fn` ligada;
 *   (b) toda chave do mapa `reports` (que enumera as funcoes reais) existe neste registro —
 *       sem este par inverso, um relatorio poderia ficar SERVIVEL e FORA da lista/gate, que e
 *       exatamente a classe que este registro existe para matar.
 *
 * ── Campos de cada entrada ─────────────────────────────────────────────────────────────────────
 *   titulo:      string, rotulo humano para a tela.
 *   categoria:   'Estoque' | 'Movimentações' | 'Gestão' | 'Terceiros e clientes'.
 *   acao:        string de ACAO_PERFIS (gate) OU `null` EXPLICITO ("qualquer usuario do modulo",
 *                decisao, nao esquecimento). Os 2 gates ATUAIS ficam identicos ao codigo de hoje
 *                (comportamento preservado — apertar gate de relatorio existente e letra B):
 *                  inventario-divergencias -> 'inventario' (achado 10b)
 *                  solicitacoes-compra     -> 'gerenciar_reposicao' (achado 11)
 *   exportavel:  true|false. false quando a funcao devolve OBJETO (nao array) — o xlsx explode
 *                com TypeError em payload nao-array. Hoje sao 2: materiais-cliente (devolve
 *                { cliente, itens, aplicacoes }) e sucata-financeiro (devolve
 *                { periodo, movimentacoes, vendas, totais, por_classificacao, nota }).
 *   limite:      number|null. Teto que a query do proprio relatorio ja aplica via LIMIT — o
 *                export HERDA esse teto (nao ha paginacao separada); a tela avisa "mostrando os
 *                primeiros N" quando `linhas.length === limite`.
 *   params:      [{ nome, rotulo, tipo: 'date'|'number'|'text'|'select', obrigatorio }] — os NOMES REAIS
 *                que a funcao ligada em extended.js consome da querystring (ex.: sucata-financeiro
 *                usa `de`/`ate`, NAO `data_inicio`/`data_fim` — nome errado nao da erro, e
 *                IGNORADO e devolve o periodo inteiro parecendo filtrado).
 *                `tipo: 'select'` (Etapa 66) exige `opcoes_url`: rota do cliente que devolve
 *                `[{ id, nome, ativo }]`; a tela mostra `nome` (+ " (desativado)" se ativo=0) e
 *                manda `id`. Quem valida o valor continua sendo a funcao do relatorio.
 *   colunas:     [{ chave, rotulo }] | null. OBRIGATORIA quando exportavel:true (o export projeta
 *                as linhas por ela ANTES do json_to_sheet — nunca passa o array cru, que a lib
 *                MUTA com push). `null` quando exportavel:false.
 *   fn:          null aqui, ligada em extended.js.
 */
const RELATORIOS = {
  'estoque-atual': {
    titulo: 'Estoque atual',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    // Etapa 225 (B1488, B1490): a coluna Em lote impedido (o numero do extrato) logo depois do Disponivel, que nao muda.
    nota: 'Disponível = físico menos o reservado, o bloqueado, o em inspeção e o em terceiros. Em lote impedido = o que está em '
      + 'lote bloqueado, reprovado ou vencido, fora o que já é contado como bloqueado, em terceiros ou em inspeção: não é descontado '
      + 'do Disponível, mas não sai para uso até o lote ser liberado na tela Lotes e Séries.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Nome' },
      { chave: 'categoria', rotulo: 'Categoria' },
      { chave: 'unidade', rotulo: 'Unidade' },
      { chave: 'quantidade_atual', rotulo: 'Quantidade atual' },
      { chave: 'disponivel', rotulo: 'Disponível' },
      { chave: 'lote_impedido', rotulo: 'Em lote impedido' },
      { chave: 'valor_total', rotulo: 'Valor total' },
    ],
    fn: null,
  },
  'abaixo-minimo': {
    titulo: 'Materiais abaixo do mínimo',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Nome' },
      { chave: 'categoria', rotulo: 'Categoria' },
      { chave: 'unidade', rotulo: 'Unidade' },
      { chave: 'quantidade_atual', rotulo: 'Quantidade atual' },
      { chave: 'quantidade_minima', rotulo: 'Quantidade mínima' },
    ],
    fn: null,
  },
  'materiais-bloqueados': {
    titulo: 'Materiais bloqueados',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Nome' },
      { chave: 'categoria', rotulo: 'Categoria' },
      { chave: 'quantidade_bloqueada', rotulo: 'Quantidade bloqueada' },
    ],
    fn: null,
  },
  'materiais-sem-endereco': {
    titulo: 'Materiais sem endereço',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Nome' },
      { chave: 'categoria', rotulo: 'Categoria' },
      { chave: 'quantidade_atual', rotulo: 'Quantidade atual' },
    ],
    fn: null,
  },
  'sobras-disponiveis': {
    titulo: 'Sobras disponíveis',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'material_descricao', rotulo: 'Material' },
      { chave: 'norma', rotulo: 'Norma' },
      { chave: 'dimensoes_restantes', rotulo: 'Dimensões restantes' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'localizacao_codigo', rotulo: 'Localização' },
      { chave: 'created_at', rotulo: 'Data' },
    ],
    fn: null,
  },
  'historico-movimentacoes': {
    titulo: 'Histórico de movimentações',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: 'Mostra as 500 movimentações mais recentes do filtro. Os grupos se sobrepõem: AJUSTE_POSITIVO '
      + 'está em ENTRADA e em AJUSTE, e AJUSTE_NEGATIVO em SAIDA e em AJUSTE — não some grupos. A busca '
      + 'por usuário ignora maiúsculas, minúsculas e acento ("jose" acha "JOSÉ"). A Quantidade é quanto o estoque mudou, sem sinal: no Ajuste, a diferença '
      + '(o novo total está em Saldo após); o sentido se lê em Saldo antes e Saldo após.',
    // Fase 2, I5: a query do proprio relatorio ja tem LIMIT 500 (reportService.js) — o export
    // herda esse teto, nunca refaz a query sem limite.
    limite: 500,
    params: [
      { nome: 'material_id', rotulo: 'Material', tipo: 'number', obrigatorio: false },
      // Etapa 297 (Fase 2, B1701): a coluna Tipo escreve o nome — o filtro aceita o nome ("Saída") ou o codigo (SAIDA): reportService
      { nome: 'tipo', rotulo: 'Tipo de movimento (nome ou código)', tipo: 'text', obrigatorio: false },
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
      // Etapa 49 (RN-04/05): aditivos — nenhum filtro existente mudou.
      { nome: 'grupo', rotulo: 'Grupo (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO ou TRANSFERENCIA)', tipo: 'text', obrigatorio: false, exemplo: 'ENTRADA' },
      { nome: 'usuario', rotulo: 'Usuário (parte do nome)', tipo: 'text', obrigatorio: false },
      { nome: 'centro_custo_id', rotulo: 'Centro de custo (id)', tipo: 'number', obrigatorio: false },
      // Etapa 66 (T3): filtro pelo motivo do CADASTRO (m.motivo_id), nunca pelo texto — uma PERDA
      // de texto livre com o mesmo nome nao entra. Select na tela com opcoes de `opcoes_url`
      // (?todos=1: desativados inclusos, o historico os tem). `exemplo` e o valor que a varredura do
      // relatoriosRegistro usa (o 'x' generico seria recusado com 400).
      { nome: 'motivo_id', rotulo: 'Motivo (cadastro)', tipo: 'select', obrigatorio: false, opcoes_url: '/almoxarifado/motivos-movimentacao?todos=1', exemplo: 1 },
    ],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      // Etapa 297 (D (296) 1, RN-297.02, B1701): o nome do tipo (montado em JS — reportService, a lista unica) e o codigo logo depois (o filtro
      // "Tipo de movimento" e o "Grupo" pedem o codigo). Antes a coluna Tipo era o codigo.
      { chave: 'tipo_nome', rotulo: 'Tipo' },
      { chave: 'tipo', rotulo: 'Código do tipo' },
      { chave: 'quantidade', rotulo: 'Quantidade' },
      // Etapa 296 (RN-296.05, B1700): o saldo antes, para ler o sentido da Quantidade (que sai sem sinal, pela regua das telas).
      { chave: 'saldo_anterior', rotulo: 'Saldo antes' },
      { chave: 'saldo_posterior', rotulo: 'Saldo após' },
      // Etapa 294 (RN-294.03, B1698): de quais prateleiras a Saida e o Ajuste tiraram (texto montado em JS — reportService).
      { chave: 'saiu_de', rotulo: 'Saiu de' },
      // Etapa 66 (T3): o nome gravado no momento (renomear o cadastro nao reescreve) e o texto
      // completo ("Nome — complemento"); valem tambem para o texto livre de antes do cadastro.
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'justificativa', rotulo: 'Justificativa' },
      { chave: 'referencia', rotulo: 'Referência' },
      { chave: 'usuario_nome', rotulo: 'Usuário' },
      { chave: 'centro_custo', rotulo: 'Centro de custo' },
      { chave: 'created_at', rotulo: 'Data' },
    ],
    fn: null,
  },
  // Etapa 67 (T2, RN-06/RN-07): o "numero de ajustes" da spec 27 aberto por motivo. Gate null
  // (D10): o historico ja mostra os mesmos ajustes sem gate. A regua e a do bloco `ajustes` do
  // indicadores (reportService.ajustesWhereSql) — os dois numeros nao podem divergir.
  'ajustes-por-motivo': {
    titulo: 'Ajustes por motivo',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    // Literal do plano + a frase da paridade (Fase 2: as reguas de janela do indicadores e do
    // historico diferem, e as condicoes em que os tres numeros batem ficam declaradas).
    nota: 'Conta os lançamentos AJUSTE, AJUSTE_POSITIVO, AJUSTE_NEGATIVO e AJUSTE_INVENTARIO (o mesmo grupo '
      + 'AJUSTE do Histórico de movimentações), sem os estornados. O motivo do cadastro aparece pelo nome '
      + 'ATUAL: renomear junta as linhas antigas, e o livro continua com o nome do momento. O ajuste de '
      + 'inventário não usa o cadastro e tem linha própria; os demais sem motivo do cadastro aparecem '
      + 'juntos em "Sem motivo do cadastro", mesmo que o texto digitado seja igual ao nome de um motivo. '
      + 'Quantidades não são somadas (cada material tem sua unidade, e o AJUSTE grava o saldo final, não '
      + 'a diferença). Materiais de clientes ficam fora; material inativado conta. As datas comparam o '
      + 'DIA em UTC. O total bate com o bloco Ajustes dos Indicadores e com o Histórico de movimentações '
      + '(grupo AJUSTE) só no mesmo recorte: os Indicadores contam uma janela móvel até agora, e o '
      + 'Histórico mostra só as 500 linhas mais recentes e inclui materiais de clientes.',
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
      { nome: 'material_id', rotulo: 'Material', tipo: 'number', obrigatorio: false },
    ],
    colunas: [
      { chave: 'origem', rotulo: 'Origem' },
      { chave: 'motivo_id', rotulo: 'Motivo (id)' },
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'ajustes', rotulo: 'Ajustes' },
      { chave: 'materiais', rotulo: 'Materiais' },
      { chave: 'ultimo_em', rotulo: 'Último em' },
    ],
    fn: null,
  },
  // Etapa 340 (feature 01, item aberto dos motivos da Etapa 66; RN-340.01..RN-340.08): todos os tipos com motivo do cadastro. Gate null
  // como os Ajustes por motivo e o Historico (os mesmos lancamentos ja aparecem la sem gate); sem valor em dinheiro.
  'movimentacoes-por-motivo': {
    titulo: 'Movimentações por motivo',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: 'Conta os lançamentos que receberam um motivo do cadastro (Configurações → Motivos de Movimentação), de qualquer tipo, sem os '
      + 'estornados e sem a linha do estorno. Lançamentos sem motivo do cadastro (texto livre, requisições, recebimentos, inventário) '
      + 'não entram — estão no Histórico de movimentações. Uma linha por motivo e tipo. O motivo aparece pelo nome ATUAL: renomear junta '
      + 'as linhas antigas, e o livro continua com o nome do momento. Quantidades não são somadas (cada material tem sua unidade). '
      + 'Materiais de clientes ficam fora; material inativado conta — as linhas de ajuste e de perda batem com os relatórios Ajustes por '
      + 'motivo e Perdas por motivo no mesmo filtro. As datas comparam o DIA de Brasília.',
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
      { nome: 'motivo_id', rotulo: 'Motivo (cadastro)', tipo: 'select', obrigatorio: false, opcoes_url: '/almoxarifado/motivos-movimentacao?todos=1', exemplo: 1 },
      { nome: 'material_id', rotulo: 'Material', tipo: 'number', obrigatorio: false },
    ],
    colunas: [
      { chave: 'motivo_id', rotulo: 'Motivo (id)' },
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'tipo_nome', rotulo: 'Tipo' },
      { chave: 'tipo', rotulo: 'Código do tipo' },
      { chave: 'lancamentos', rotulo: 'Lançamentos' },
      { chave: 'materiais', rotulo: 'Materiais' },
      { chave: 'ultimo_em', rotulo: 'Último em' },
    ],
    fn: null,
  },
  'reservado-os': {
    titulo: 'Reservas por OS',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    // Fase 2, M8: os_id NAO e obrigatorio — sem ele o relatorio devolve todas as reservas ATIVAS
    // hoje (comportamento atual); obrigar seria mudanca de comportamento disfarcada.
    params: [
      { nome: 'os_id', rotulo: 'OS', tipo: 'number', obrigatorio: false },
    ],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'quantidade', rotulo: 'Quantidade reservada' },
      { chave: 'os_id', rotulo: 'OS' },
      { chave: 'os_referencia', rotulo: 'Referência OS' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'created_at', rotulo: 'Criado em' },
    ],
    fn: null,
  },
  'consumo-os': {
    titulo: 'Consumo por OS',
    categoria: 'Movimentações',
    // Régua ESTREITA (só SAIDA*, declarado no Global Constraints do plano — não unificar com a
    // régua de `indicadores`, que usa TIPOS_SAIDA inteiro; a tela mostra a nota no rodapé).
    acao: null,
    exportavel: true,
    // Etapa 174 (RN-174.03, I1/I2/C2): + Devolvido e Líquido (aditivo — o Total consumido não muda de significado).
    nota: "Total consumido conta apenas saídas diretas (SAIDA, SAIDA_PRODUCAO, SAIDA_MONTAGEM, SAIDA_ASSISTENCIA) — régua histórica deste relatório; o indicador de giro conta todo débito de patrimônio. Devolvido soma as devoluções (estoque e quarentena) e o estorno da exclusão de requisição entregue; devolução para sucata não conta (a peça não voltou a ser usável). Líquido = consumido − devolvido. Cada lançamento conta pela data dele: com filtro de período o líquido pode ficar negativo (saída antes do período, devolução dentro).",
    limite: null,
    params: [
      { nome: 'os_id', rotulo: 'OS', tipo: 'number', obrigatorio: false },
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
    ],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Material' },
      { chave: 'total_consumido', rotulo: 'Total consumido' },
      { chave: 'devolvido', rotulo: 'Devolvido' },
      { chave: 'liquido', rotulo: 'Líquido' },
      { chave: 'os_id', rotulo: 'OS' },
    ],
    fn: null,
  },
  'consumo-periodo': {
    titulo: 'Consumo por período',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: "Conta os tipos de saída SAIDA* — régua histórica deste relatório; o indicador de giro conta todo débito de patrimônio.",
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
      { nome: 'projeto_id', rotulo: 'Projeto', tipo: 'number', obrigatorio: false },
      { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'number', obrigatorio: false },
    ],
    colunas: [
      { chave: 'categoria', rotulo: 'Categoria' },
      { chave: 'nome', rotulo: 'Material' },
      { chave: 'total', rotulo: 'Total consumido' },
      { chave: 'projeto_id', rotulo: 'Projeto' },
      { chave: 'cliente_id', rotulo: 'Cliente' },
    ],
    fn: null,
  },
  'materiais-mais-consumidos': {
    titulo: 'Materiais mais consumidos',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: "Top 10 por quantidade, contando apenas saídas diretas (SAIDA, SAIDA_PRODUCAO, SAIDA_MONTAGEM, SAIDA_ASSISTENCIA).",
    // Fase 2, I5: LIMIT 10 na query (reportService.js) — declarado para a tela avisar.
    limite: 10,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
    ],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'nome', rotulo: 'Material' },
      { chave: 'unidade', rotulo: 'Unidade' },
      { chave: 'total_consumido', rotulo: 'Total consumido' },
    ],
    fn: null,
  },
  'recebimentos-pendentes': {
    titulo: 'Recebimentos pendentes',
    categoria: 'Gestão',
    acao: null,
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'numero', rotulo: 'Número' },
      { chave: 'nota_fiscal', rotulo: 'Nota fiscal' },
      { chave: 'fornecedor_nome', rotulo: 'Fornecedor' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'data_recebimento', rotulo: 'Data de recebimento' },
    ],
    fn: null,
  },
  // Etapa 67 (T3, RN-08/09/10): divergencia de recebimento e indice de rejeicao por fornecedor
  // (spec 27). Gate null (D10): recebimentos-pendentes ja mostra fornecedor sem gate. A nota e a
  // literal do plano REVISTA pela Fase 2: "conferido" e a conferencia FINALIZADA (o sinal medido na
  // T3), a chave do fornecedor comeca pelo CNPJ, e a entrega parcial combinada esta declarada.
  // Etapa 129 (feature 21, RN-10..RN-16): as perdas com valor. Gate gerenciar_reposicao (B832): dado de custo, nasce fechado
  // como o custo-por-projeto (D6 da Etapa 14) — a sucata-financeiro, aberta desde a Etapa 9, e anterior a essa decisao.
  'perdas-por-motivo': {
    titulo: 'Perdas por motivo',
    categoria: 'Gestão',
    acao: 'gerenciar_reposicao',
    exportavel: true,
    nota: 'Soma as perdas do livro — PERDA e PERDA_TERCEIRO (perda de material em terceiro) —, sem as estornadas. A Sucata tem '
      + 'relatório próprio (Sucata — financeiro) e não entra, nem os ajustes negativos. O valor é a quantidade perdida × o custo ATUAL '
      + 'do material (custo médio, ou o custo unitário quando não há média), retroativo: o livro não guarda custo por movimento, então '
      + 'um período fechado muda de valor quando chega nota nova. A quantidade não é somada (cada material tem sua unidade). O motivo '
      + 'do cadastro aparece pelo nome ATUAL (renomear junta as linhas antigas); as perdas sem motivo do cadastro aparecem juntas em '
      + '"Sem motivo do cadastro". Materiais de clientes ficam fora (patrimônio alheio); material inativado conta. As datas comparam o '
      + 'DIA em UTC.',
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
      { nome: 'material_id', rotulo: 'Material', tipo: 'number', obrigatorio: false },
    ],
    colunas: [
      { chave: 'tipo', rotulo: 'Tipo' },
      { chave: 'origem', rotulo: 'Origem' },
      { chave: 'motivo_id', rotulo: 'Motivo (id)' },
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'lancamentos', rotulo: 'Lançamentos' },
      { chave: 'materiais', rotulo: 'Materiais' },
      { chave: 'valor', rotulo: 'Valor (custo atual)' },
      { chave: 'ultimo_em', rotulo: 'Último em' },
    ],
    fn: null,
  },
  'qualidade-fornecedores': {
    titulo: 'Qualidade por fornecedor',
    categoria: 'Gestão',
    acao: null,
    exportavel: true,
    nota: 'Período pela data do recebimento (DIA em UTC; data inválida devolve a lista vazia). Item conferido '
      + 'é o de recebimento cuja conferência foi FINALIZADA (botão Finalizar Conferência); recebimento '
      + 'aprovado sem passar pela conferência não tem item conferido. Divergência: itens conferidos com '
      + 'quantidade recebida diferente da esperada (falta ou sobra, inclusive o excedente autorizado), '
      + 'contados uma vez por item pelo estado atual da conferência — as não conformidades abertas por ela '
      + 'não somam de novo. No recebimento de pedido a esperada é o saldo da linha do pedido: entrega parcial '
      + 'combinada com o fornecedor conta como falta (a mesma régua do alerta de divergência). Rejeição: '
      + 'inspeções com alguma quantidade reprovada sobre as inspeções decididas; só material crítico passa por '
      + 'inspeção, e inspeção antiga sem quantidade fica fora. Liberação posterior por não conformidade e '
      + 'devolução ao fornecedor não mudam o índice. Os índices contam itens e inspeções, não quantidades '
      + '(unidades diferentes não se somam). O fornecedor é agrupado pelo CNPJ do recebimento (sem '
      + 'pontuação), senão pelo cadastro, senão pelo nome digitado — letras acentuadas em maiúsculas e '
      + 'minúsculas podem separar o mesmo nome — e aparece com o nome do recebimento mais recente do grupo. '
      + 'Materiais de clientes ficam fora. Sem item conferido ou sem inspeção, o índice fica vazio. '
      + 'A coluna Agrupado por mostra o que juntou a linha: "CNPJ" seguido do CNPJ como veio no recebimento '
      + 'mais recente, "Cadastro #" seguido do número do fornecedor no cadastro, ou "Nome digitado". O mesmo '
      + 'fornecedor pode aparecer em mais de uma linha quando os recebimentos não trazem o mesmo CNPJ (por '
      + 'exemplo, uma nota com CNPJ e outra só com o nome).',
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
    ],
    colunas: [
      { chave: 'fornecedor', rotulo: 'Fornecedor' },
      { chave: 'agrupado_por', rotulo: 'Agrupado por' },
      { chave: 'recebimentos', rotulo: 'Recebimentos' },
      { chave: 'itens_conferidos', rotulo: 'Itens conferidos (conferência finalizada)' },
      { chave: 'itens_divergentes', rotulo: 'Itens com divergência' },
      { chave: 'itens_com_falta', rotulo: 'Com falta' },
      { chave: 'itens_com_sobra', rotulo: 'Com sobra' },
      { chave: 'percentual_divergencia', rotulo: '% divergência' },
      { chave: 'inspecoes', rotulo: 'Inspeções' },
      { chave: 'inspecoes_com_reprovacao', rotulo: 'Inspeções com reprovação' },
      { chave: 'indice_rejeicao', rotulo: '% rejeição' },
    ],
    fn: null,
  },
  'inventario-divergencias': {
    titulo: 'Divergências de inventário',
    categoria: 'Gestão',
    // Revisao final da Etapa 10b: expunha quantidade_sistema/divergencia de conferencia
    // CONCLUIDA para qualquer usuario do modulo — mesmo gate do relatorio de acuracidade.
    acao: 'inventario',
    exportavel: true,
    nota: "Mostra as 500 divergências mais recentes de conferências CONCLUÍDAS.",
    // Fase 2, I5: LIMIT 500 na query (reportService.js).
    limite: 500,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'conferencia_numero', rotulo: 'Conferência' },
      { chave: 'quantidade_sistema', rotulo: 'Qtd sistema' },
      { chave: 'quantidade_contada', rotulo: 'Qtd contada' },
      { chave: 'divergencia', rotulo: 'Divergência' },
      { chave: 'ajustado', rotulo: 'Ajustado' },
    ],
    fn: null,
  },
  'solicitacoes-compra': {
    titulo: 'Solicitações de compra',
    categoria: 'Gestão',
    // Revisao final da Etapa 11: expunha o pipeline de compra inteiro (PENDENTE + VINCULADO)
    // sem gate — a acao que decide compra e quem pode ver o relatorio dela.
    acao: 'gerenciar_reposicao',
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'quantidade', rotulo: 'Quantidade' },
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'created_at', rotulo: 'Criado em' },
    ],
    fn: null,
  },
  'sucata-financeiro': {
    titulo: 'Sucata — financeiro',
    categoria: 'Gestão',
    acao: null,
    // Devolve OBJETO ({ periodo, movimentacoes, vendas, totais, por_classificacao, nota }), nao
    // array — export tabular nao existe para este relatorio (Fase 2, C1).
    exportavel: false,
    nota: null,
    limite: null,
    // Nomes REAIS (Fase 2, I6): `de`/`ate`, NAO data_inicio/data_fim — nome errado e ignorado e
    // devolve o periodo inteiro parecendo filtrado.
    params: [
      { nome: 'de', rotulo: 'De', tipo: 'date', obrigatorio: false },
      { nome: 'ate', rotulo: 'Até', tipo: 'date', obrigatorio: false },
    ],
    colunas: null,
    fn: null,
  },
  'ferramentas-emprestadas': {
    titulo: 'Ferramentas emprestadas',
    categoria: 'Gestão',
    // Etapa 181 (RN-181.03): quem esta com que ferramenta e dado de pessoa — a mesma acao de GET /emprestimos desde a 180
    // (B1177). Era `null`: PRODUCAO lia aqui o que a tela de ferramentas ja lhe negava.
    acao: 'gerenciar_ferramentas',
    exportavel: true,
    nota: null,
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo_patrimonio', rotulo: 'Patrimônio' },
      { chave: 'nome', rotulo: 'Ferramenta' },
      { chave: 'colaborador_nome', rotulo: 'Colaborador' },
      { chave: 'setor', rotulo: 'Setor' },
      { chave: 'data_retirada', rotulo: 'Retirada em' },
      { chave: 'status', rotulo: 'Status' },
    ],
    fn: null,
  },
  'epi-colaborador': {
    titulo: 'EPI por colaborador',
    categoria: 'Gestão',
    // Etapa 181 (RN-181.03): as entregas de EPI (nome, matricula, setor) — a mesma acao das leituras da tela de EPI (178, F5-5).
    acao: 'entregar_epi',
    exportavel: true,
    nota: 'Fonte: as entregas de EPI com assinatura feitas pela tela de EPI (Etapa 178). Toda entrega pela tela grava a '
      + 'assinatura na mesma transação — "Não" na coluna Assinatura é anomalia; a integridade (arquivo e cadeia) se confere na '
      + 'tela de EPI. Empréstimos de ferramenta cadastrada como EPI não entram mais aqui: continuam em "Ferramentas emprestadas".',
    limite: null,
    // I2/I3 da revisao da Fase 2: tipos concretos e `exemplo` em todos (a varredura manda 'x' sem ele). O select de colaborador
    // lista so os ativos — quem saiu nao e filtravel por aqui (letra B); o EPI e por numero porque a lista de materiais nao
    // filtra EPI (letra B). Os nomes sao os que `filtroDasEntregas` le.
    params: [
      { nome: 'colaborador_id', rotulo: 'Colaborador', tipo: 'select', obrigatorio: false, opcoes_url: '/almoxarifado/aux/colaboradores', exemplo: 1 },
      { nome: 'material_id', rotulo: 'EPI (id do material)', tipo: 'number', obrigatorio: false, exemplo: 1 },
      { nome: 'de', rotulo: 'De', tipo: 'date', obrigatorio: false, exemplo: '2026-01-15' },
      { nome: 'ate', rotulo: 'Até', tipo: 'date', obrigatorio: false, exemplo: '2026-01-15' },
    ],
    colunas: [
      { chave: 'criado_em', rotulo: 'Entregue em' },
      { chave: 'numero', rotulo: 'Número' },
      { chave: 'colaborador_nome', rotulo: 'Colaborador' },
      { chave: 'matricula', rotulo: 'Matrícula' },
      { chave: 'setor', rotulo: 'Setor' },
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'EPI' },
      { chave: 'ca_numero', rotulo: 'CA' },
      { chave: 'ca_validade', rotulo: 'Validade do CA' },
      { chave: 'quantidade', rotulo: 'Quantidade' },
      { chave: 'tamanho', rotulo: 'Tamanho' },
      { chave: 'motivo', rotulo: 'Motivo' },
      { chave: 'entregue_por_nome', rotulo: 'Entregue por' },
      { chave: 'tem_evidencia', rotulo: 'Assinatura' },
      // Etapa 363 (RN-363.03, B1800): a devolucao (data e hora de Brasilia, como "Entregue em"); vazia se o EPI esta com o colaborador.
      { chave: 'quantidade_devolvida', rotulo: 'Qtd. devolvida' }, // Etapa 377 (RN-377.12)
      { chave: 'devolvido_em', rotulo: 'Devolvido em' },
    ],
    fn: null,
  },
  'materiais-cliente': {
    titulo: 'Posição por cliente',
    categoria: 'Terceiros e clientes',
    acao: null,
    // Devolve OBJETO ({ cliente, itens, aplicacoes }), nao array — export tabular nao existe
    // para este relatorio (Fase 2, C1).
    exportavel: false,
    nota: null,
    limite: null,
    // Unico param obrigatorio de verdade da etapa (clienteEstoqueService.posicaoPorCliente
    // devolve 400 'Cliente: campo obrigatório' sem ele).
    params: [
      { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'number', obrigatorio: true },
    ],
    colunas: null,
    fn: null,
  },
  'indicadores': {
    titulo: 'Indicadores gerenciais',
    categoria: 'Gestão',
    // D5 (Etapa 13): gate null, IGUAL ao dashboard hoje — o valorTotalEstoque ja e visivel a
    // todo usuario do modulo; gate novo seria regra nova sem pedido. Reversivel (uma linha).
    acao: null,
    // Devolve OBJETO (giro/cobertura/rupturas/valor_por_grupo/atendimento_requisicoes e, desde a
    // Etapa 67, requisicoes_no_prazo/requisicoes_integrais/ajustes; desde a Etapa 128, tempo_recebimento), nao
    // array — mesma razao de materiais-cliente/sucata-financeiro (Fase 2 da Task 1, C1).
    exportavel: false,
    // A regua de cada bloco, para a tela nao deixar implicito (RN-05): giro e APROXIMACAO
    // declarada (consumo na janela / valor do estoque ATUAL — nao ha snapshot historico);
    // cobertura e a MEDIANA (materiais sem consumo na janela ficam de fora, contados a parte);
    // rupturas olham o saldo FISICO (nao o disponivel — 100% reservado nao aparece) e so contam
    // TIPOS_SAIDA ou AJUSTE_INVENTARIO (tipos neutros como LIBERACAO_RESERVA nao mexem no saldo
    // fisico); atendimento so considera requisicao com ENTREGA COMPLETA, sem filtro de janela.
    // Revisao da Task 2 (I-2): a nota e o UNICO canal desta informacao ate a tela — os desvios
    // DECLARADOS (atendimento sem janela; rupturas por evento fisico; cliente/inativo fora)
    // estavam so em comentario JS, que nao chega ao usuario.
    nota: 'Giro: valor consumido na janela dividido pelo valor do estoque ATUAL '
      + '(aproximação declarada — não há histórico de estoque). Cobertura pela MEDIANA dos '
      + 'materiais com consumo na janela (os sem consumo são contados à parte). Rupturas: '
      + 'materiais próprios e ativos cujo saldo FÍSICO tocou zero por saída ou ajuste de '
      + 'inventário na janela — material 100% reservado não conta, e material inativado sai do '
      + 'histórico. Tempo de atendimento: só requisições com entrega COMPLETA, de TODO o '
      + 'histórico (sem janela). Requisição excluída fica fora. Materiais de clientes ficam fora '
      + 'de giro, cobertura, rupturas, valor e ajustes; os blocos de requisição contam a '
      + 'requisição inteira. Janela '
      + 'padrão: a mesma da Reposição (config; 90 dias de fábrica). Esta régua de consumo é '
      + 'MAIS LARGA que a dos relatórios de consumo (que contam só saídas diretas); mediana 0 '
      + 'significa que nenhum material teve consumo na janela. '
      // Etapa 67 (contrato do plano, literal): as reguas dos tres blocos novos.
      + 'Requisições no prazo: as que têm o prazo (data de necessidade) entre o início da janela e '
      + 'hoje; no prazo é a entrega COMPLETA até o dia do prazo; entrega parcial, encerrada '
      + 'incompleta e ainda aberta com o prazo vencido contam como fora do prazo; prazo de hoje '
      + 'ainda não entregue não entra (em_aberto_no_dia). Sem data de necessidade, ou com data fora '
      + 'do formato AAAA-MM-DD, a requisição fica fora e é contada à parte (sem_data_valida). As '
      + 'datas comparam o DIA em UTC. Requisições integrais: das finalizadas na janela (entrega '
      + 'completa ou encerramento), as que tiveram todos os itens entregues na quantidade pedida; '
      + 'encerrada sem completar não é integral, e devolução depois da entrega não desfaz. '
      + 'Requisição excluída fica fora de todos os blocos de requisição. Ajustes: lançamentos '
      + 'AJUSTE, AJUSTE_POSITIVO, AJUSTE_NEGATIVO e AJUSTE_INVENTARIO na janela, sem os '
      + 'estornados; material inativado conta. O detalhe por motivo está no relatório Ajustes por '
      + 'motivo. '
      // Etapa 128 (RN-08): a regua do tempo de recebimento (deduzida — letra E).
      + 'Tempo de recebimento: da chegada da nota no sistema à última entrada no estoque dos itens, só os recebimentos '
      + 'que entraram inteiros e cuja última entrada está na janela; os que entraram em parte são contados à parte (incompletos) e os '
      + 'que ainda não entraram não aparecem; a inspeção depois da entrada não conta; materiais de clientes entram; entrada estornada '
      + 'continua contando.',
    limite: null,
    params: [
      { nome: 'janela_dias', rotulo: 'Janela (dias)', tipo: 'number', obrigatorio: false },
    ],
    colunas: null,
    fn: null,
  },
  'custo-por-projeto': {
    titulo: 'Custo por projeto',
    categoria: 'Gestão',
    // D6 (Etapa 14): gate gerenciar_reposicao — dado de custo/pipeline de compra, mesmo racional
    // de solicitacoes-compra. NASCE fechado (reversivel em uma linha; contraste deliberado com a
    // licao B18 da E13 — "abrir expoe mais do que parece").
    acao: 'gerenciar_reposicao',
    exportavel: true,
    // A NOTA e o UNICO canal desta informacao ate a tela existir (mesmo padrao de `indicadores`).
    nota: 'Consumido soma as saídas (TIPOS_SAIDA) com projeto associado; devolvido soma as '
      + 'devoluções (ENTRADA_DEVOLUCAO/DEVOLUCAO — DEVOLUCAO_CLIENTE é saída e não entra, apesar '
      + 'do nome). O custo aplicado é o ATUAL do material (custoUnitarioSql), retroativo: o livro '
      + 'não guarda custo por movimento, então um período fechado muda de valor quando chega NF '
      + 'nova. Materiais de clientes ficam fora (patrimônio alheio) e movimentação sem projeto '
      + 'também (o relatório é por projeto — o total geral do valor consumido é o indicador de '
      + 'giro, régua distinta, em Indicadores gerenciais). Projeto não cadastrado aparece como '
      + '"Projeto #<id>". Débitos contam TODOS os tipos de saída — incluindo perdas, sucatas e ajustes negativos com projeto (correção de inventário vinculada a projeto entra como consumo; via tela só perda/sucata carregam projeto). As datas comparam o DIA em UTC (padrão dos relatórios de consumo). A entrada de uma devolução-sucata só se estorna depois da perna SUCATA — as duas saem do consumido juntas.',
    limite: null,
    params: [
      { nome: 'data_inicio', rotulo: 'Data início', tipo: 'date', obrigatorio: false },
      { nome: 'data_fim', rotulo: 'Data fim', tipo: 'date', obrigatorio: false },
    ],
    colunas: [
      { chave: 'projeto_id', rotulo: 'Projeto (id)' },
      { chave: 'projeto_nome', rotulo: 'Projeto' },
      { chave: 'consumido', rotulo: 'Consumido' },
      { chave: 'devolvido', rotulo: 'Devolvido' },
      { chave: 'liquido', rotulo: 'Líquido' },
      { chave: 'movimentacoes', rotulo: 'Movimentações' },
    ],
    fn: null,
  },
  // ── Etapa 52 ─────────────────────────────────────────────────────────────────────────────
  'localizacoes-vazias': {
    titulo: 'Localizações vazias',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: 'Localizações ativas sem material, pela mesma regra do Mapa de localizações. Endereço '
      + 'bloqueado vazio aparece (coluna Bloqueada). Uma localização "pai" sem saldo próprio aparece '
      + 'mesmo com filhas ocupadas — a coluna Filhas ocupadas diz quantas. Em material com LOTE, um '
      + 'endereço pode continuar aparecendo ocupado depois de a entrega de requisição retirar o '
      + 'material, porque a entrega não escolhe lote.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'codigo', rotulo: 'Código' },
      { chave: 'endereco_completo', rotulo: 'Endereço' },
      { chave: 'almoxarifado_codigo', rotulo: 'Almoxarifado' },
      { chave: 'tipo', rotulo: 'Tipo' },
      { chave: 'bloqueada', rotulo: 'Bloqueada' },
      { chave: 'sub_ocupadas', rotulo: 'Filhas ocupadas' },
    ],
    fn: null,
  },
  // ── Etapa 49 — saldos ─────────────────────────────────────────────────────────────────────
  'saldo-por-lote': {
    titulo: 'Saldo por lote',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    // Etapa 197 (T1, RN-197.13): a nota dava "a entrega de requisição" como exemplo de saída que não baixa lote (B204). Desde a
    // 197, em material com controle de lote, o automático da entrega baixa do lote que vence primeiro (RN-197.01). Fase 5 (M6): o que os
    // lotes que podem sair (não bloqueados, reprovados ou vencidos sem liberação) não cobrem sai sem lote (B1323, C464) — a nota diz.
    nota: 'O saldo de cada lote é o ATRIBUÍDO a ele. Saídas que não informam lote (a entrega de EPI, ou a de '
      + 'requisição de material sem controle de lote) e o ajuste de saldo total não baixam de lote nenhum — elas aparecem '
      + 'na linha "Sem lote atribuído", que pode ser negativa. Na entrega de requisição de material com controle de lote, '
      + 'o automático baixa do lote que vence primeiro; o que os lotes que podem sair (não bloqueados, reprovados ou vencidos '
      + 'sem liberação) não cobrem também sai sem lote. Lote + Sem lote atribuído = físico total. '
      + 'Lote negativo aparece (material que permite saldo negativo). Material com controle de lote que '
      + 'nunca teve lote aparece só com a linha "Sem lote atribuído". Materiais inativos ficam fora.'
      // Etapa 227 (B1501, RN-227.06): o que e a coluna Situacao (B1498).
      + ' Situação = por que o lote não sai para uso (Bloqueado, Reprovado, Vencido em dd/mm/aaaa ou Validade a corrigir, as palavras do extrato do '
      + 'material); vazia quando o lote pode sair (inclusive o vencido com o vencimento liberado).',
    limite: null,
    params: [],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'cliente', rotulo: 'Cliente' },
      { chave: 'lote', rotulo: 'Lote' },
      { chave: 'validade', rotulo: 'Validade' },
      { chave: 'status_lote', rotulo: 'Status do lote' },
      { chave: 'situacao_lote', rotulo: 'Situação' }, // Etapa 227 (B1498): as palavras do extrato
      { chave: 'quantidade', rotulo: 'Saldo atribuído' },
      { chave: 'fisico_material', rotulo: 'Físico total do material' },
    ],
    fn: null,
  },
  // Etapa 393 (item 5; RN-393.01 a RN-393.05): as linhas sao as de stockService.consultarSaldosPorLocalizacao (a funcao de GET
  // /estoque/:id/saldos, lida pelo "Sai de" da separacao e da entrega), conferidas com o fisico. Gate null e categoria Estoque, como o
  // Saldo por lote (a mesma familia: "onde esta", sem valor). `prateleira` e montada em JS (COLUNAS_MONTADAS_EM_JS do relatoriosRegistro).
  'saldo-por-prateleira': {
    titulo: 'Saldo por prateleira',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: 'Quanto há de cada material em cada prateleira (e lote) — os mesmos números do "Sai de" da separação e da entrega. '
      + '"Sem prateleira" = saldo que o sistema sabe que está no estoque mas sem prateleira gravada (entrada sem destino de material '
      + 'sem endereço padrão). "Sem prateleira" NEGATIVA = uma saída ou ajuste que não disse de onde tirou e não achou de onde baixar '
      + '(em material com controle de lote, o ajuste do saldo total não baixa de lote nenhum): alguma prateleira desse material tem menos '
      + 'do que a linha dela mostra. "Diferença do físico" = o que o físico total do material tem a mais (ou a menos, negativa) do que a '
      + 'soma das prateleiras: saldo antigo, de antes de o sistema registrar a prateleira. As linhas de cada material somam o físico '
      + 'total. Prateleira negativa aparece (material que permite saldo negativo). Materiais inativos ficam fora.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'cliente', rotulo: 'Cliente' },
      { chave: 'prateleira', rotulo: 'Prateleira' },
      { chave: 'lote', rotulo: 'Lote' },
      { chave: 'quantidade', rotulo: 'Quantidade' },
      { chave: 'fisico_material', rotulo: 'Físico total do material' },
    ],
    fn: null,
  },
  'series-em-estoque': {
    titulo: 'Séries em estoque',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    nota: 'Séries presentes no almoxarifado: em estoque e bloqueadas.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'cliente', rotulo: 'Cliente' },
      { chave: 'numero', rotulo: 'Número de série' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'lote', rotulo: 'Lote' },
    ],
    fn: null,
  },
  'saldos-comprometidos': {
    titulo: 'Saldos comprometidos',
    categoria: 'Estoque',
    acao: null,
    exportavel: true,
    // Etapa 225 (B1489, B1490): entra tambem o material so com lote impedido; a coluna Em lote impedido e a ultima.
    nota: 'Materiais ativos com saldo reservado, bloqueado, em inspeção, em terceiros ou em lote impedido. Disponível = físico '
      + 'menos essas quatro retenções. Em lote impedido = o que está em lote bloqueado, reprovado ou vencido, fora o que já aparece '
      + 'em Bloqueado, Em terceiros ou Em inspeção: não é descontado do Disponível, mas não sai para uso até o lote ser liberado na '
      + 'tela Lotes e Séries. Material inativado não aparece aqui (como em "Materiais bloqueados").',
    limite: null,
    params: [],
    // As quatro colunas de retenção TEM de ser as de availabilitySql.COLUNAS_RETENCAO — o teste do
    // registro exige colunas ⊇ COLUNAS_RETENCAO (este arquivo não importa services, por regra).
    colunas: [
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'cliente', rotulo: 'Cliente' },
      { chave: 'fisico', rotulo: 'Físico' },
      { chave: 'quantidade_reservada', rotulo: 'Reservado' },
      { chave: 'quantidade_bloqueada', rotulo: 'Bloqueado' },
      { chave: 'quantidade_em_inspecao', rotulo: 'Em inspeção' },
      { chave: 'quantidade_em_terceiros', rotulo: 'Em terceiros' },
      { chave: 'disponivel', rotulo: 'Disponível' },
      { chave: 'lote_impedido', rotulo: 'Em lote impedido' },
    ],
    fn: null,
  },
  // Etapa 392 (item 2; RN-392.02 a RN-392.04): a regua de "vencida" e a da lista de remessas (thirdPartyService.REMESSA_VENCIDA_SQL, a do
  // selo, do filtro ?vencidas=1 e do lembrete por e-mail). Gate null como a lista de remessas (GET /remessas-terceiros so pede o modulo) e
  // como a Posicao por cliente, a outra chave da categoria.
  'remessas-atrasadas': {
    titulo: 'Remessas a terceiros atrasadas',
    categoria: 'Terceiros e clientes',
    acao: null,
    exportavel: true,
    nota: 'Remessas enviadas (ou com retorno parcial) cujo prazo previsto de volta já passou — a mesma regra do selo "Vencida" da tela '
      + 'Remessas a Terceiros. Uma linha por item que ainda está no terceiro, com a quantidade que falta voltar. Remessa sem prazo '
      + 'previsto nunca atrasa. Os dias de atraso contam do prazo até hoje (dia de Brasília): prazo ontem = 1 dia.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'remessa_numero', rotulo: 'Remessa' },
      { chave: 'fornecedor_nome', rotulo: 'Para quem' },
      { chave: 'material_codigo', rotulo: 'Código' },
      { chave: 'material_nome', rotulo: 'Material' },
      { chave: 'quantidade_no_terceiro', rotulo: 'No terceiro' },
      { chave: 'unidade', rotulo: 'Unidade' },
      { chave: 'enviado_em', rotulo: 'Saída' },
      { chave: 'prazo_previsto', rotulo: 'Prazo' },
      { chave: 'dias_atraso', rotulo: 'Dias de atraso' },
    ],
    fn: null,
  },
  // Etapa 392 (item 3; RN-392.05 a RN-392.07): a regra e a do alerta REQUISICAO_ATRASADA (alertRegistry.listarRequisicoesAtrasadas, a mesma
  // funcao do cartao). Gate null como a lista de requisicoes (GET /requisicoes so pede o modulo) e como o cartao, que nao tem `acao`.
  'requisicoes-atrasadas': {
    titulo: 'Requisições atrasadas',
    categoria: 'Movimentações',
    acao: null,
    exportavel: true,
    nota: 'Requisições com data de necessidade já passada e ainda não entregues — a mesma regra do alerta "Requisição atrasada" da '
      + 'central de Alertas. Ficam fora o rascunho, a entregue, a encerrada, a cancelada, a rejeitada e a requisição sem data de '
      + 'necessidade. Os dias de atraso contam da data de necessidade até hoje (dia de Brasília): necessária ontem = 1 dia.',
    limite: null,
    params: [],
    colunas: [
      { chave: 'numero', rotulo: 'Requisição' },
      { chave: 'solicitante_nome', rotulo: 'Solicitante' },
      { chave: 'departamento', rotulo: 'Departamento' },
      { chave: 'os_referencia', rotulo: 'OS' },
      { chave: 'urgencia', rotulo: 'Urgência' },
      { chave: 'status', rotulo: 'Status' },
      { chave: 'data_necessidade', rotulo: 'Necessária em' },
      { chave: 'dias_atraso', rotulo: 'Dias de atraso' },
    ],
    fn: null,
  },
};

module.exports = { RELATORIOS };
