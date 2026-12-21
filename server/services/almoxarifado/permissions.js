/**
 * Perfis de permissão do módulo Almoxarifado
 * Perfis: ADMINISTRADOR, ALMOXARIFE, COMPRAS, PRODUCAO, ENGENHARIA, GESTOR, CONSULTA, QUALIDADE
 */

const PERFIS = {
  ADMINISTRADOR: 'ADMINISTRADOR',
  ALMOXARIFE: 'ALMOXARIFE',
  COMPRAS: 'COMPRAS',
  PRODUCAO: 'PRODUCAO',
  ENGENHARIA: 'ENGENHARIA',
  GESTOR: 'GESTOR',
  CONSULTA: 'CONSULTA',
  // Etapa 24: a area de qualidade decide inspecao de recebimento, vencimento de lote, status de
  // lote e status de serie — as quatro rotas de `inspecionar`. Ate aqui so ADMINISTRADOR e
  // ALMOXARIFE as alcancavam, o que obrigava a qualidade a pedir para o almoxarifado decidir, ou
  // a receber um perfil largo demais. Duas acoes e SO: `visualizar` e `inspecionar`.
  QUALIDADE: 'QUALIDADE',
};

const ACAO_PERFIS = {
  visualizar: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.COMPRAS, PERFIS.PRODUCAO, PERFIS.ENGENHARIA, PERFIS.GESTOR, PERFIS.CONSULTA, PERFIS.QUALIDADE],
  criar_material: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.ENGENHARIA],
  editar_material: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.ENGENHARIA],
  movimentar: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  ajustar_estoque: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR],
  // Etapa 8, decisao 7: ajustar saldo de material que NAO e nosso mexe no numero que o cliente
  // vai cobrar. Mais estreita que ajustar_estoque de proposito — GESTOR ajusta o nosso, so
  // ADMINISTRADOR ajusta o de terceiro. Fluxo de aprovacao assincrono (solicita -> pendente ->
  // alguem aprova -> efetiva) foi DESCARTADO no design: e maquina de estados nova com tela de
  // pendencias e notificacao, do tamanho de uma etapa inteira (fica com a feature 06).
  // A checagem real acontece no MOTOR (ownerRules.assertAjustePermitido), nao em requirePermission
  // na rota: o AJUSTE chega por duas rotas (v1 e v2) e as duas tem gate `movimentar`, o mais amplo.
  ajustar_material_cliente: [PERFIS.ADMINISTRADOR],
  // Etapa 8b, decisao 6: acao propria porque a operacao tem RISCO PROPRIO — o material SAI DO
  // SITE, o que e diferente de mover prateleira (`movimentar`). Mesmo criterio que a Etapa 8 usou
  // para ajustar_material_cliente: quando a operacao muda a natureza do risco, ela ganha acao.
  // Concedida hoje aos MESMOS perfis de `movimentar`: o ganho nao e restringir agora, e PODER
  // restringir sem reescrever nada quando o cliente quiser (ex.: so ADMINISTRADOR manda material
  // de cliente para fora). Exposta em GET /almoxarifado/minhas-permissoes automaticamente — a
  // rota itera Object.keys(ACAO_PERFIS).
  remessar_terceiro: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  // Etapa 11 (D9 do design): decidir COMPRA e gestao/compras, nao operacao de balcao — o
  // ALMOXARIFE conta e movimenta, nao decide pedido; fica fora DE PROPOSITO (primeira acao do
  // modulo sem ele — reversivel, uma linha, registrado na letra B do doc de novidades).
  // Primeiro uso real do perfil COMPRAS.
  gerenciar_reposicao: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR, PERFIS.COMPRAS],
  // Etapa 9, decisao 9: sucatear APAGA material do patrimonio, e apagar nao tem estorno operacional
  // — a chapa ja foi para a cacamba. Mesmo criterio da Etapa 8 (ajustar_material_cliente) e da 8b
  // (remessar_terceiro), escrito la e reusado aqui: quando a operacao muda a NATUREZA DO RISCO, ela
  // ganha acao propria em vez de pegar carona no `movimentar`, que e o gate mais amplo do modulo.
  //
  // Sao DUAS acoes, e a separacao E a feature — nao e uma acao escrita duas vezes. A dupla
  // aprovacao do design so vale alguma coisa se as duas pernas nao puderem ser assinadas pelo mesmo
  // BALCAO: `aprovar_sucateamento` e o almoxarifado (quem tem o material na mao) e
  // `aprovar_sucateamento_gestao` e a gestao responsavel (secao 6 do requisito). As listas se
  // cruzam SO em ADMINISTRADOR, e mesmo ele nao assina as duas pernas da MESMA solicitacao — essa
  // segunda barreira e por IDENTIDADE (user.id) e mora em scrapDisposalService.aprovar, porque
  // permissao por perfil nao tem como saber quem ja assinou.
  //
  // As duas entram de graca em GET /almoxarifado/minhas-permissoes — a rota itera
  // Object.keys(ACAO_PERFIS) —, que e o que permite a tela esconder o botao da perna que o usuario
  // nao assina. Quem DECIDE continua sendo o backend: a rota falha aberto de proposito.
  aprovar_sucateamento: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  aprovar_sucateamento_gestao: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR],
  // Etapa 9b, decisao D1: ferramenta e PATRIMONIO emprestavel, nao estoque — gatear com
  // `movimentar` (permissao de mover saldo) acoplava os dois e impedia restringir um sem o outro.
  // Mesmo criterio de remessar_terceiro: acao propria para PODER restringir sem reescrever.
  // Uma acao so (nao emprestar_/calibrar_/etc): YAGNI ate o cliente pedir granularidade.
  gerenciar_ferramentas: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  aprovar_requisicao: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.GESTOR],
  separar_emitir: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  // Etapa 178 (RN-178.02): entregar EPI ao colaborador com a assinatura na tela. Acao propria, pelo criterio ja escrito acima
  // (remessar_terceiro, conferir_separacao): a entrega gera EVIDENCIA de NR-6 com o nome de quem entregou, e o risco e de
  // natureza diferente de `movimentar`. Concedida hoje aos MESMOS perfis de `movimentar` — o ganho e PODER restringir sem
  // reescrever nada. Entra de graca em GET /almoxarifado/minhas-permissoes.
  entregar_epi: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  // Etapa 377 (RN-377.13, B1874): desfazer uma devolucao de EPI tira do estoque o que ela pos e devolve a peca ao nome do colaborador na
  // ficha da NR-6 — so ADMINISTRADOR; quem registra a devolucao (ALMOXARIFE) nao apaga o proprio registro.
  desfazer_devolucao_epi: [PERFIS.ADMINISTRADOR],
  // Etapa 180 (RN-180.02, I4): trocar o TEXTO do termo de responsabilidade (cada troca e uma versao nova que o colaborador
  // passa a assinar). E texto com peso juridico, e quem empresta (ALMOXARIFE) nao redige o compromisso que ele mesmo colhe — so
  // ADMINISTRADOR, como `configurar`. Acao propria (nao `configurar`) para PODER abrir ao RH/SESMT sem dar a configuracao inteira.
  // Reversivel numa linha; letra B. Entra de graca em GET /almoxarifado/minhas-permissoes.
  editar_termos: [PERFIS.ADMINISTRADOR],
  // Etapa 28 (C4): a SEGUNDA CONFERENCIA da separacao e acao propria, pelo mesmo criterio de
  // remessar_terceiro/gerenciar_ferramentas: concedida hoje aos MESMOS perfis de `separar_emitir`,
  // o ganho nao e restringir agora, e PODER restringir sem reescrever nada quando o cliente quiser
  // (ex.: so ADMINISTRADOR confere material critico). Se pegasse carona em `separar_emitir`,
  // restringir uma coisa restringiria a outra.
  //
  // A barreira que importa — QUEM SEPAROU NAO CONFERE (RN-03) — e por IDENTIDADE (user.id contra
  // as rodadas de separacao da requisicao) e mora em requisitionService.conferirSeparacao, na
  // checagem JS e repetida no WHERE do claim: permissao por perfil nao tem como saber quem separou.
  // Mesmo desenho das duas pernas do sucateamento, acima. Entra de graca em
  // GET /almoxarifado/minhas-permissoes — a rota itera Object.keys(ACAO_PERFIS).
  conferir_separacao: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  requisitar: [PERFIS.ADMINISTRADOR, PERFIS.PRODUCAO, PERFIS.ENGENHARIA, PERFIS.ALMOXARIFE],
  receber_material: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.COMPRAS],
  // Etapa 24: QUALIDADE entra aqui — as quatro rotas gateadas por `inspecionar` sao atos de
  // qualidade (decidir o item recebido, liberar vencimento de lote, mudar status de lote e de
  // serie), e nenhuma delas faz checagem alem do requirePermission (medido na Fase 2).
  //
  // O que ficou de fora DE PROPOSITO, para o proximo nao "consertar":
  // - `ver_alertas`: `montarCentral` percorre o registro INTEIRO, sem regua por perfil — a
  //   permissao entregaria 11 alertas, incluindo ESTOQUE_SEM_CONSUMO e ESTOQUE_EXCESSIVO, que
  //   carregam `valor_parado` (CUSTO de estoque). A Etapa 16 excluiu PRODUCAO/ENGENHARIA/CONSULTA
  //   da central exatamente por isso. Consequencia declarada: os quatro alertas de qualidade
  //   (material reprovado, divergencia de recebimento, lote sem certificado e QUARENTENA_PARADA)
  //   seguem invisiveis para o perfil ate a central saber filtrar por perfil.
  // - `receber_material`: anexar certificado e ato de recebimento, nao de qualidade.
  // - `ajustar_estoque`: mexer em saldo nao e oficio de qualidade. Consequencia declarada: na
  //   tela /almoxarifado/inspecoes dois dos tres botoes ficam barrados para QUALIDADE e
  //   POST /materiais/:id/bloquear responde 403 — o item 131 da spec 23 NAO fica pago inteiro.
  inspecionar: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.QUALIDADE],
  reservar: [PERFIS.ADMINISTRADOR, PERFIS.ENGENHARIA, PERFIS.PRODUCAO, PERFIS.ALMOXARIFE],
  reservar_outra_os: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR],
  // Etapa 333 (RN-333.10, RN-PC.18): passar a reserva da chegada de um destino a outro do mesmo item (OS, departamento, estoque) —
  // "o almoxarifado pode ajustar a separacao na mao" (decisao do Andre, 12/12/2026). Gesto do almoxarife (como `separar_emitir`), nao
  // `reservar_outra_os` (que deixa o ALMOXARIFE de fora e inclui o GESTOR). Ver B1710.
  ajustar_separacao: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  // Etapa 77 (T0, C137, D3/B409): liberar a mao (POST /reservas/:id/liberar) uma reserva de origem
  // REQUISICAO. Ate a 76 bastava `reservar` — e o fallback de getPerfilFromUser cai em PRODUCAO, entao
  // qualquer usuario sem perfil soltava o material prometido a requisicao de OUTRA pessoa.
  // Esta acao NAO e a regra inteira: QUEM PEDIU a requisicao tambem libera (desistencia parcial, como o
  // /rejeitar e o /cancelar ja lhe dao), e essa excecao por IDENTIDADE mora em
  // reservationService.assertPodeLiberarReserva, chamada pela rota — nao aqui.
  // GESTOR fica de fora DE PROPOSITO (D4/B410): a rota continua exigindo `reservar`, que ele nao tem;
  // lista-lo aqui seria configuracao morta (regra da Etapa 36). Ele solta tudo pelo /encerrar.
  // `reservar` continua inalterado: reserva MANUAL segue liberavel por qualquer `reservar` (D6/B412).
  liberar_reserva_requisicao: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  inventario: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.GESTOR],
  configurar: [PERFIS.ADMINISTRADOR],
  // Etapa 359 (B33 b, B1773): LER a trilha do INVENTARIO (as linhas `entidade = 'conferencia'` da auditoria), so leitura. O Gestor conduz
  // e conclui o inventario (`inventario`, `ajustar_estoque`) e nao via o proprio registro, porque a trilha inteira exige `configurar`.
  // Acao propria, e nao `configurar` para o Gestor (abriria a configuracao inteira) nem a trilha inteira (custo, requisicao, controle de
  // acesso): as rotas `/auditoria` e `/auditoria/opcoes` aceitam `configurar` (tudo) OU esta (forcam a entidade `conferencia`).
  ler_trilha_inventario: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR],
  // Etapa 27 (C4): cadastrar o PLANO DE INSPECAO (caracteristica, nominal e os dois desvios) e
  // acao propria pelo mesmo criterio ja escrito acima (linhas 35-51): quando a operacao muda a
  // NATUREZA DO RISCO, ela ganha acao em vez de pegar carona num gate existente. Aqui o risco e
  // novo de verdade — a partir da Etapa 27 a `divergencia_dimensional` deixa de ser marcada a mao
  // e passa a ser DERIVADA da medida (RN-03), entao quem edita a tolerancia decide, por numero,
  // qual peca reprova.
  //
  // NAO E O `configurar`, e essa foi a decisao: `configurar` e [ADMINISTRADOR] sozinho, e reusa-lo
  // deixaria a QUALIDADE sem poder cadastrar o que ela mesma vai medir (ela tem `inspecionar`
  // desde a Etapa 24) e a ENGENHARIA sem poder definir a tolerancia que ela especifica em desenho.
  // Na pratica o cadastro so aconteceria por pedido ao administrador, e o plano nao seria feito.
  //
  // ALMOXARIFE fica de fora DE PROPOSITO, e e a exclusao que precisa de justificativa porque ele
  // e o candidato obvio (tem `inspecionar`): quem RECEBE o material nao define o criterio pelo
  // qual o proprio recebimento sera julgado. Reversivel numa linha se o cliente pedir; registrado
  // na letra B do doc de novidades.
  //
  // Entra de graca em GET /almoxarifado/minhas-permissoes — a rota itera Object.keys(ACAO_PERFIS).
  gerenciar_plano_inspecao: [PERFIS.ADMINISTRADOR, PERFIS.QUALIDADE, PERFIS.ENGENHARIA],
  // Etapa 32 (D3): anexar documento e ato de QUEM OPERA, e nao de um papel so — COMPRAS anexa a
  // NF do recebimento, QUALIDADE anexa o certificado e o relatorio dimensional, PRODUCAO anexa o
  // desenho da requisicao. Por isso a lista e larga: todos MENOS CONSULTA, cujo nome ja diz o que
  // ele faz. Nao pega carona em `movimentar` porque anexar nao mexe em saldo, e nao pega carona
  // em `visualizar` porque visualizar e leitura.
  anexar_documento: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.COMPRAS, PERFIS.PRODUCAO, PERFIS.ENGENHARIA, PERFIS.GESTOR, PERFIS.QUALIDADE],
  // E a ASSIMETRIA e a decisao, nao um descuido: remover e estreita. Tirar um certificado de
  // vista e apagar EVIDENCIA de qualidade — risco de natureza diferente de anexar —, e o criterio
  // "quando a operacao muda a NATUREZA DO RISCO, ela ganha acao propria" e o mesmo ja escrito
  // acima para ajustar_material_cliente, remessar_terceiro e conferir_separacao. A remocao e soft
  // delete e auditada (o arquivo fica no disco); ainda assim, quem esconde documento e o balcao e
  // o administrador. Reversivel numa linha se o cliente pedir.
  remover_anexo: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE],
  // Etapa 12 (D7 do design): reenviar e-mail e drenar a fila e operacao administrativa da fila,
  // nao operacao de balcao — COMPRAS fica fora DE PROPOSITO (recebe e-mail, nao opera a fila).
  // Mesmo criterio de gerenciar_reposicao (Etapa 11, D9): reversivel, uma linha, registrado na
  // letra B do doc de novidades.
  gerenciar_notificacoes: [PERFIS.ADMINISTRADOR, PERFIS.GESTOR],
  // Etapa 16 (C5 do plano): a central de alertas expoe numeros de estoque e valor parado —
  // PRODUCAO/ENGENHARIA/CONSULTA ficam fora DE PROPOSITO (licao G1: requisitante nao ve
  // quantidade). COMPRAS entra porque sem-consumo/excessivo e insumo direto de decisao de
  // compra (mesmo criterio que a colocou em gerenciar_reposicao, Etapa 11 D9). Entra de graca
  // em GET /almoxarifado/minhas-permissoes — a rota itera Object.keys(ACAO_PERFIS).
  ver_alertas: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.GESTOR, PERFIS.COMPRAS],
  // Etapa 36 (RN-18): aceitar MAIS material do que foi pedido gera CONTA A PAGAR maior que o pedido
  // de compra — risco financeiro, nao risco de prateleira. Mesmo criterio ja escrito acima para
  // ajustar_material_cliente, remessar_terceiro e conferir_separacao: quando a operacao muda a
  // NATUREZA DO RISCO, ela ganha acao propria em vez de pegar carona no gate existente
  // (`receber_material`, que e de quem recebe).
  //
  // O ALMOXARIFE fica FORA de proposito, e essa e a exclusao que precisa de justificativa porque
  // ele e o candidato obvio (tem `receber_material`): quem RECEBE nao autoriza o proprio excedente.
  // Mesmo raciocinio, escrito, de gerenciar_plano_inspecao. COMPRAS entra porque negocia com o
  // fornecedor e responde pelo pedido.
  // Reversivel numa linha se o cliente pedir; registrado na letra B do doc de novidades.
  //
  // ⚠️ O GESTOR estava no design desta etapa (pelo precedente de ajustar_estoque) e FICOU DE FORA
  // na execucao, porque MEDIDO: ele nao tem PORTA. As duas rotas que escrevem quantidade
  // (`/conferir` e `/fiscal`) sao gateadas por `receber_material`, que nao tem GESTOR, e nao existe
  // outro chamador das funcoes de servico — logo o GESTOR na lista seria configuracao MORTA. A
  // regra e que o mapa nao pode listar quem nao consegue agir: quem le `minhas-permissoes` veria
  // `true` para uma acao que nunca acontece. Fica de fora ATE existir uma porta. Descartado aqui:
  // alargar `receber_material` (daria ao GESTOR o recebimento inteiro para resolver uma
  // autorizacao pontual) e abrir uma rota de excecao (porta de autorizacao propria e questao de
  // design, na letra B: "GESTOR deve autorizar excedente? Se sim, precisa de porta propria").
  //
  // A checagem NAO e `requirePermission` na rota, e isso e decisao: o gate de rota faria o
  // `PUT /conferir` inteiro exigir a acao, e o ALMOXARIFE — que e quem confere — perderia a
  // conferencia normal. E condicional e mora no SERVICO, molde de
  // `ownerRules.assertAjustePermitido` ("a checagem real acontece no MOTOR, nao em
  // requirePermission na rota"). Entra de graca em GET /almoxarifado/minhas-permissoes — a rota
  // itera Object.keys(ACAO_PERFIS).
  autorizar_excedente: [PERFIS.ADMINISTRADOR, PERFIS.COMPRAS],
  // Etapa 43 (D8): a nao conformidade numerada tem DUAS acoes proprias, e a assimetria entre elas
  // E a feature — abrir e largo, decidir e estreito.
  //
  // Por que acoes proprias, e nao carona em `inspecionar`/`receber_material` (o criterio ja escrito
  // acima para ajustar_material_cliente, remessar_terceiro, conferir_separacao e
  // autorizar_excedente): a NC e DOCUMENTO com autor, decisao e justificativa, e o risco e de
  // natureza diferente do ato que a origina. Com carona em `inspecionar`, quem decide a inspecao
  // decidiria tambem o documento que julga o proprio recebimento; com carona em
  // `receber_material`, o COMPRAS — que abre — decidiria junto, que e exatamente o que o paragrafo
  // seguinte recusa. E restringir uma coisa passaria a restringir a outra.
  //
  // `registrar_nao_conformidade` e larga porque quem VE o problema abre: quem confere (ALMOXARIFE,
  // COMPRAS) e quem inspeciona (QUALIDADE). Nao ha risco em abrir documento a mais — ha risco em
  // nao abrir. Os ganchos automaticos da T3 rodam SEM requirePermission: sao efeito do ato ja
  // autorizado (conferir, inspecionar), mesmo desenho do gancho de status da Etapa 42.
  //
  // COMPRAS fica FORA de `decidir_nao_conformidade` DE PROPOSITO, e essa e a exclusao que precisa
  // de justificativa porque ele e o candidato obvio (tem `receber_material` e `autorizar_excedente`):
  // COMPRAS e PARTE INTERESSADA no fornecedor sobre o qual decidiria — aceitar sob desvio a falta
  // de um fornecedor que ele mesmo negociou e o conflito que a separacao de papeis existe para
  // evitar. Mesmo raciocinio, escrito, de gerenciar_plano_inspecao (Etapa 27) e autorizar_excedente
  // (Etapa 36). Aceitar sob desvio e ato de quem responde pela qualidade do que entra.
  // ALMOXARIFE tambem fica fora: quem RECEBE nao julga o proprio recebimento.
  // Reversivel numa linha se o cliente pedir; registrado na letra B do doc de novidades.
  //
  // As duas entram de graca em GET /almoxarifado/minhas-permissoes — a rota itera
  // Object.keys(ACAO_PERFIS) — e e o que permite a tela da T5 esconder o botao de decidir.
  registrar_nao_conformidade: [PERFIS.ADMINISTRADOR, PERFIS.ALMOXARIFE, PERFIS.QUALIDADE, PERFIS.COMPRAS],
  decidir_nao_conformidade: [PERFIS.ADMINISTRADOR, PERFIS.QUALIDADE],
  // Etapa 45 — REGISTRAR QUE O ENCAMINHAMENTO FOI EXECUTADO. Acao PROPRIA, e ao contrario da
  // Etapa 44 (onde liberar era efeito do ato ja autorizado, no mesmo gesto e no mesmo instante),
  // aqui e OUTRO ato, outro dia, OUTRA PESSOA: quem trata com o fornecedor e o COMPRAS.
  //
  // ⚠️ A CONCESSAO A COMPRAS E CONDICIONADA A RN-06, E ESTA E A LINHA QUE PRECISA SER LIDA ANTES
  // DE QUALQUER AFROUXAMENTO. COMPRAS tem `registrar_nao_conformidade` (larga de proposito: quem
  // VE o problema abre) e fica FORA de `decidir_nao_conformidade` por conflito de interesse com o
  // fornecedor (parágrafo acima, B169). Sem a RN-06 — "so a NC ABERTA AUTOMATICAMENTE pela
  // reprovacao da inspecao, de origem INSPECAO, baixa saldo" —, a soma das duas acoes daria a
  // Compras meia porta para APAGAR ESTOQUE: abrir uma NC a mao apontando para qualquer inspecao
  // da historia (`resolverFato` so exige que ela exista) e executa-la baixaria material bloqueado
  // por outro fato inteiramente, sem `ajustar_estoque` e sem `movimentar`. E a irma da RN-09 da
  // Etapa 44, e AQUI ELA PESA MAIS: la a porta lateral liberava retencao; aqui apaga patrimonio.
  //
  // Com a RN-06 valendo, o alcance desta acao para o COMPRAS cai para exatamente o que a etapa
  // promete: "confirmar que a devolucao que a QUALIDADE ja decidiu de fato saiu". Quem afrouxar a
  // RN-06 esta mexendo na RAZAO desta concessao, nao so numa guarda de servico.
  //
  // ALMOXARIFE fica de fora: quem opera o estoque nao confirma sozinho a saida do material que a
  // qualidade reprovou — seria o mesmo conflito de "quem recebe nao julga o proprio recebimento",
  // do lado da baixa. Reversivel numa linha; registrado na letra B.
  executar_encaminhamento: [PERFIS.ADMINISTRADOR, PERFIS.QUALIDADE, PERFIS.COMPRAS],

  // Etapa 46 — ANULAR O DOCUMENTO, e ela existe porque a Etapa 45 criou um beco: a execucao
  // recusa material com serie e lote nao identificavel com 400 FATAL (niveis 6 e 7 da
  // precedencia), e o documento ficava DECIDIDA + PENDENTE para sempre, sem nada em tela nenhuma
  // que o tirasse de la. Dois revisores independentes acharam isso na Fase 5 da 45 (furo C64).
  //
  // ⚠️ POR QUE ACAO PROPRIA, e nao uma das duas que ja existem:
  //
  // NAO e `decidir_nao_conformidade` porque anular nao e decidir. Quem decidiu nao deve poder
  // apagar o proprio rastro por baixo de uma acao que se chama "decidir" — a Etapa 43 congelou a
  // decisao como imutavel e auditada de proposito. Cancelar PRESERVA a decisao; o que ele encerra
  // e a COBRANCA da execucao. Sao gestos diferentes e merecem gates diferentes.
  //
  // NAO e `executar_encaminhamento` porque o COMPRAS a tem (B176), e daria a ele LIMPAR A PROPRIA
  // FILA. O incentivo esta errado: quem e cobrado pela pendencia nao deve poder apaga-la sem
  // passar por quem respondeu pelo material. Compras EXECUTA; nao ANULA.
  //
  // ALMOXARIFE fica de fora pela mesma razao das outras duas acoes desta familia: quem opera o
  // estoque nao encerra o documento que julga o que ele recebeu. Reversivel numa linha; registrado
  // na letra B.
  cancelar_nao_conformidade: [PERFIS.ADMINISTRADOR, PERFIS.QUALIDADE],
};

function getPerfilFromUser(user) {
  if (!user) return PERFIS.CONSULTA;
  const { isSuperAdmin, isModuleAdmin } = require('../systemPermissions');
  if (isSuperAdmin(user)) return PERFIS.ADMINISTRADOR;
  if (isModuleAdmin(user, 'almoxarifado')) return PERFIS.ADMINISTRADOR;
  if (user.role === 'admin') return PERFIS.ADMINISTRADOR;
  if (user.perfil_almoxarifado) return user.perfil_almoxarifado;
  return PERFIS.PRODUCAO;
}

function can(user, acao) {
  const perfil = getPerfilFromUser(user);
  const allowed = ACAO_PERFIS[acao] || [];
  return allowed.includes(perfil);
}

/** Abre requisicao de outra pessoa fora da tela do almoxarifado: quem aprova requisicoes (Administrador, Almoxarife, Gestor). Os demais, so as suas. */
function abreRequisicaoAlheia(user) {
  return can(user, 'aprovar_requisicao');
}

function requirePermission(acao) {
  return (req, res, next) => {
    if (can(req.user, acao)) return next();
    return res.status(403).json({ error: 'Sem permissão para esta operação', acao, perfil: getPerfilFromUser(req.user) });
  };
}

/**
 * Etapa 180 (I4 da revisao da Fase 2): a porta que aceita QUALQUER UMA das acoes — a cadeia de evidencias e a lista de
 * colaboradores servem a entrega de EPI (`entregar_epi`) e ao termo de ferramenta (`gerenciar_ferramentas`). O 403 traz a
 * lista em `acoes` (e `acao` com a primeira, para quem ja lia o campo).
 */
function requireAlgumaPermissao(acoes) {
  const lista = Array.isArray(acoes) ? acoes : [acoes];
  return (req, res, next) => {
    if (lista.some((a) => can(req.user, a))) return next();
    return res.status(403).json({ error: 'Sem permissão para esta operação', acao: lista[0], acoes: lista,
      perfil: getPerfilFromUser(req.user) });
  };
}

module.exports = { PERFIS, ACAO_PERFIS, getPerfilFromUser, can, abreRequisicaoAlheia, requirePermission, requireAlgumaPermissao };
