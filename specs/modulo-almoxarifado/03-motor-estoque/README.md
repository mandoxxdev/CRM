# 03 — Motor de Estoque (saldos, movimentações, livro, saídas)

> **+ Etapa 302 (2026-12-01, `858b12a0`; B1706): as demais recusas do motor com vírgula — ajuste que deixaria o disponível negativo, lote no ajuste, saldo da prateleira na saída, livre do lote, baixa e retorno de terceiros, bloqueado, reserva, os estornos (saída devolvida, entrada de lote, inspeção, bloqueio, desbloqueio) e o aviso do ajuste abaixo da caixa (D (301) 2).** Continua 🟢.

> **+ Etapa 381 (2026-12-21, continuações 3; B1917):** plano `docs/superpowers/plans/2026-12-21-crm-etapa381-continuacoes-3.md`.
> - [x] as frases próprias das recusas do Almoxarifado e do Compras dizem as opções como a tela, não o código: *"forma de recebimento inválida (use Somente
>   pela Nota Fiscal ou Por Pedido de Compra)"* (era *"use NOTA_FISCAL ou PEDIDO_COMPRA"*), situação do lote, condição e destino da ferramenta, destino da
>   remessa e do sucateamento, perfil, tipo do estoque parado, status da notificação, grupo do relatório, tipo da movimentação v1; a lista genérica do Zod
>   (*"valor inválido (use Ordem produção, …)"*); o lote digitado sai *"Código do lote"* e o escolhido *"Lote"* (antes os dois *"Lote"*) — `3f613e0b`; a unidade de compra e o peso total do item do pedido sem o nome da coluna — `1d8c8eb0`

> **+ Etapa 380 (2026-12-21, continuações 2; B1911, B1913):** plano `docs/superpowers/plans/2026-12-21-crm-etapa380-continuacoes-2.md`.
> - [x] os filtros feitos na tela do Almoxarifado (seletores de material da Nova requisição e do Novo recebimento, Estoques Mínimos, Liberação por Valor,
>   Perfis de Acesso, aprovadores das Regras) não contam o acento, dos dois lados (`casaBuscaSemAcento` em `client/src/utils/buscaNoNavegador.js`; B1913,
>   fecha a B1890) — `d0481cc3`
> - [x] as recusas do `validate(schema)` (Almoxarifado e Compras) dizem o campo como a tela mostra e em português: *"Dados inválidos — Quantidade (item 1):
>   …"*, *"Dados inválidos — Lote: valor inválido (deve ser um número)"* (`services/rotuloDeCampo.js`; B1911, o que a B1909 deixou de fora) — `abd6a858`

> **+ Etapa 378 (2026-12-21, item 5; B1888 a B1890, fecha a B1870):** plano da 377, seção "Continuação — Etapa 378, item 5".
> - [x] as buscas do Almoxarifado feitas no servidor ignoram o acento além da caixa — o livro de movimentações (busca de material), Devoluções,
>   Inspeções → Histórico (fornecedor), Remessas (terceiro e material), a lista de Materiais (também a do Compras), o usuário do relatório
>   Histórico de movimentações, Requisições por departamento, pedidos e fornecedores do Recebimento, Retalhos, Ferramentas e Empréstimos:
>   *"oculos"* acha *"Óculos"*/*"ÓCULOS"*, *"acao"* acha *"AÇÃO"*, *"óculos integração"* acha *"Óculos Integração"*; `condicaoDeBusca` com
>   `{ semAcento: true }` (um `GLOB` por coluna, 3–6× a busca atual em 10 mil linhas; o `REPLACE` escrito no plano media 20–30×) — `04a4476a`
> - [x] os filtros que a tela faz no navegador (seletores da Nova requisição e do Novo recebimento, Estoques Mínimos, Perfis, aprovadores)
>   ~~ainda contam o acento (B1890) — a próxima tarefa do plano da 377~~ — **feito na Etapa 380** (`d0481cc3`, B1913). O resto do sistema fica com a regra B1013 (B1889).

> **+ Etapa 377 (2026-12-21, Almoxarifado 1):** plano `docs/superpowers/plans/2026-12-21-almoxarifado-etapa377-buscas-rascunho-acabamento.md`;
> novidades, seção "Etapa 377".
> - [x] o livro de movimentações filtra no servidor por material (código ou nome), OS e período (dia de Brasília, pontas incluídas), até 200 linhas com aviso; data torta ou período invertido → 400 com a frase (B1862, B1869) — `f49872fc`

> **Status:** 🟢 — Etapa 1 entregue (2026-08-04): motor v2 com regra crítica/emergencial/centro de custo/custo médio, livro com filtros e extrato do item, estorno com motivo (backend + tela). A validação de vencido/lote reprovado que dependia da feature 10 foi entregue na Etapa 6, Task 3 (ver [10-lotes-series-etiquetas](../10-lotes-series-etiquetas/README.md)). · **Spec original:** seções 7 (fórmula de saldo), 13 (saídas), 30 (livro de movimentações)
> **Última atualização:** 2026-12-01 (**Etapa 300** — o estorno de um Ajuste que não mudou o total mostra **0** na tela Movimentações e no Extrato
> (D (298) 2), e as recusas de saldo do motor escrevem a fração com vírgula (D (299) 3); `58ae0492`, `d7231df7`; seção no fim.)
> *Antes:* 2026-12-01 (**Etapa 298** — a vírgula nos cartões do topo, no saldo por localização e nas reservas do **Extrato**
> (D (297) 1) e nas escolhas da tela Movimentações (material, lote, sugestão, estorno); `30923135`, `41e25767`; seção no fim.)
> *Antes:* 2026-12-01 (**Etapa 297** — o **Extrato** com o nome e a cor dos tipos pela lista única (a cor por prefixo foi apagada) e a
> fração com vírgula na tela Movimentações e no Extrato (D (296) 1 e 2); `2e8af858`; seção no fim.)
> *Antes:* 2026-12-01 (**Etapa 296** — o relatório *Histórico de movimentações* e a planilha com o número da mesma régua (D (295) 1),
> e a lista dos nomes de tipo uma só para a tela Movimentações e o painel; `e72b6649`, `98b0140d`; seção no fim.)
> *Antes:* 2026-12-01 (**Etapa 295** — o *"Saiu de"* também no painel inicial (D (294) 1), e o Ajuste aparece nas telas com quanto
> tirou ou pôs, não com o novo total que ele grava (C572); `62e9432c`, `9f118a9f`, Fase 5 `06daad97`; seção no fim.)
> *Antes:* 2026-12-01 (**Etapa 294** — o *"Saiu de"* também no extrato do material e no relatório *Histórico de movimentações*, tela e planilha, por um helper só (D (261) 4); `458262f2`, `04f0c2dc`, `835ca5b6`; seção no fim.)
> *Antes:* 2026-11-24 (**Etapa 261** — o estorno do Ajuste **com** localização respeita a contagem mais recente (D (258) 5) e o `GET /movimentacoes` diz de quais prateleiras a Saída e o Ajuste tiraram (D (252) 1); a RN-258.07 passa a contar como vivo o ajuste cujo estorno não concluiu — ver a seção da Etapa 261.) Antes: 2026-11-20 (**Etapa 259** — a exclusão da requisição lê o registro de linhas baixadas da saída (o desta feature, Etapa 257) e devolve a cada uma; o item "A exclusão da requisição" da Etapa 257 abaixo **estava aberto e foi resolvido** — a regra está na feature 04.) Antes: 2026-11-20 (**Etapa 258** — o estorno do Ajuste sem localização desfaz a diferença, não volta a um valor fixo (C550, `8f0ce1f5`, Fase 2 `3dc41e84`, Fase 5 `1663f022`); os itens "O SET absoluto do total no estorno sem localização" (256) e "C550" (257) abaixo **estavam abertos e foram resolvidos**.) Antes: 2026-11-20 (**Etapa 257** — o estorno da Saída devolve às prateleiras de onde a baixa saiu (C544, `9fda71f7`); a pendência "Estorno de saída que drenou mais de uma localização volta consolidado" abaixo **estava aberta e foi resolvida**.) Antes: 2026-11-20 (**Etapa 256** — o estorno do Ajuste sem localização devolve às prateleiras de onde a baixa saiu (C549, `84f75167`).) Antes: 2026-10-19 (**Etapa 156** — na tela de Movimentações, o seletor **Projeto** diz o motivo quando a lista de projetos volta recusada (C366, `75e772cf`); o motor não muda.) Antes: 2026-10-16 (**Etapa 128 — a contagem por endereço abaixo do retido avisa (C209)**: `aviso_retencao` no `AJUSTE` com localização que deixa o disponível negativo, com a ação de cada retenção; `e62dc05f`, Fase 5 `37110f59` — ver o fim.)
> *Antes:* 2026-10-16 (**Etapa 120 — o lançamento que já valeu e a série que já voltou**: a auditoria do lançamento não-fatal (C250); a reativação guarda a saída e o estorno com a série desligada recusa (C234); a exclusão da requisição também (C251); `2e05c2ee`, `aa0b83e2`, `051094a3`, `54fb26a3` — ver a seção da Etapa 120). Antes: (**Etapa 119 — o que já valeu não se perde nem responde erro**: `claimSaldoDoLote` com o rastreador do chamador (C249, também a entrega de requisição com lote); a auditoria `CANCELAMENTO` não-fatal (C248); a série reativada guarda a entrada anterior e o estorno da devolução a devolve (C242); `df037855`, `5c661a56`, `c098535c`, `86a6ace2`, `f37cef55`; ver a seção da Etapa 119 no fim.) · *(Antes:* **Etapa 118 — o estorno que falha no meio desfaz tudo, em todos os ramos, sob a trava**: uma seção da trava do efeito ao livro em todos os ramos de `cancelarMovimentacao`, um rastreador por efeito (C238), as guardas de série de novo dentro da seção, o acumulador das séries e das linhas sem lote (C245, I-3), o claim desfeito uma vez só; `ad75feda`, `50aeb457`; ver a seção "Etapa 118" no fim; o motor continua 🟢). Antes: 2026-10-09 (**Etapa 97 — as portas avulsas do motor recusam levar o material que está na caixa sem reserva de uma requisição**: a régua "livre de caixa" (`caixaSql.js`; o `disponivelSql` não muda, B491) na saída comum v1/v2 (todos os `TIPOS_SAIDA` que tiram do disponível), `REMESSA_TERCEIRO`, bloqueio avulso (guarda nova, sem contar o reservado), reserva manual, `AJUSTE`/`AJUSTE_INVENTARIO` sem localização (só quando reduz o total), estorno de entrada e estornos do `AJUSTE` e do `DESBLOQUEIO`; a entrega e as reservas de requisição na régua de hoje (B492); `permite_saldo_negativo` não dispensa a caixa (B498 invertida); `registrarMovimentacao` e `criarReserva` sob a trava do material (`naTravaDoMaterial`, B494). Range `eb7cd9d8..3fc39310` (T0 `9ace72b2`, T1 `65dc74b2`, T2 `9dbf11c0`, T3 `3046eb4a`, Fase 5 `3251b014`, `3810f79a`, `c427bf6d`, `3fc39310`); ver a seção "Etapa 97" no fim; o motor continua 🟢). Antes: 2026-10-09 (**Etapa 96 — o motor grava a quantidade arredondada a 6 casas e as recusas comparam com folga de 1e-9 (C176 resolvido)**; ver a seção "Etapa 96" no fim; o motor continua 🟢). Antes: 2026-10-08 (**Etapa 91 — `reserva_id` só numa saída que consome a reserva (D(77)); o alerta de estoque mínimo roda depois de soltar a trava por material**; ver a seção "Etapa 91" no fim; o motor continua 🟢). Antes: 2026-09-30 (**Etapa 62 — o AJUSTE de material com série pede as séries; por endereço e o estorno recusados**; ver a seção "Etapa 62" no fim; antes: **Etapa 51 — a saída sem lote baixa o ENDEREÇO de onde o material sai**; ver a seção "Etapa 51" no fim; o motor continua 🟢). Anterior: 2026-08-13 (**Etapa 8c — `RETORNO_TRANSFORMACAO`, e o custo médio
> deixando de ter um alimentador só.** Três mudanças deste motor, detalhadas abaixo: (1) o tipo
> novo `RETORNO_TRANSFORMACAO` (`9c7ec75`), **entrada com custo**, dedicado (fora da rota genérica)
> e presente nos **dois** ramos do motor — tem linha própria na tabela de efeitos, em "Tipos de
> movimento das Etapas 8b e 8c" (seção renomeada: ela dizia só "da Etapa 8b"); (2) o **recebimento por NF passou a alimentar o custo médio**
> (`8cd3fcf`) — até aqui o único alimentador era a movimentação manual com custo digitado à mão,
> e esta spec, na prática, afirmava isso; **sem backfill, e por um motivo estrutural** (ver o item
> de custo médio no checklist); (3) duas fontes únicas criadas por tarefas extras do mesmo dia —
> `custoSql.js` (`a644ab7`) e `movementTypes.js` (`3ef0144`) —, **detalhadas nos itens próprios do
> checklist, não repetidas aqui**. Os dois avisos que a Etapa 8b deixou endereçados à 8c foram **respondidos**
> no ponto em que estavam escritos, e não apagados.)
> Antes: 2026-08-12 (**Etapa 8b — a quarta coluna de retenção e a conta do
> disponível numa fonte só.** Duas mudanças estruturais neste motor, detalhadas em "Fórmula de
> disponibilidade" e "Tipos de movimento da Etapa 8b", abaixo: (1)
> `materiais_almoxarifado.quantidade_em_terceiros` entrou na fórmula do disponível, e a subtração —
> que estava **replicada 14 vezes**, em 8 arquivos — passou a existir **uma vez só**, em
> `services/almoxarifado/availabilitySql.js` (`0a01124`); (2) quatro tipos de movimento novos
> (`REMESSA_TERCEIRO`, `RETORNO_TERCEIRO`, `PERDA_TERCEIRO`, `CONSUMO_TERCEIRO`, `e0be211`), sendo
> os dois primeiros de retenção pura e os dois últimos baixa de físico **e** retenção no mesmo
> UPDATE. A pendência do `AJUSTE` que não reconcilia retenção **ganhou uma terceira instância** —
> ver o fim deste arquivo.)
> Antes: 2026-08-10 (**fechamento dos 5 minors residuais do review final**: a
> citação da rota v1 [`routes/almoxarifado.js:573`, hoje `:752`] e a da guarda de vencimento
> [`stockService.js:451`, hoje o destructuring de `params`] perderam o número de linha; e o piso do
> estorno de ENTRADA ganhou a ressalva de que só vale quando a chave casa com a linha que a entrada
> escreveu — quando não casa, a reconciliação pode negativar a linha, registrado como 4ª pendência
> no fim do arquivo. Documentação e comentário apenas, sem mudança de comportamento — ver
> [`.superpowers/sdd/2026-08-09-almoxarifado-etapa6-lotes/minors-report.md`](../../../.superpowers/sdd/2026-08-09-almoxarifado-etapa6-lotes/minors-report.md).
> Antes: 2026-08-10, **review final do branch da Etapa 6**: o claim de saída por lote passou a ser contra o CONJUNTO de linhas do lote, não uma linha só; o estorno de ENTRADA com lote ganhou piso; o mostrador "Reservado" do mapa foi REMOVIDO — follow-up abaixo fechado; e três pendências novas declaradas no fim deste arquivo. Antes: 2026-08-09, Etapa 6 fechada — Task 3b acrescentou a liberação de vencimento, e a afirmação desta spec de que ela "não existe ainda" foi corrigida. Antes disso: Task 3, round 5 do review — o discriminador do estorno passa a ser "o material já tem linha?")
> **📋 Plano de implementação pronto:** [docs/superpowers/plans/2026-08-04-almoxarifado-etapa1-motor-estoque.md](../../../docs/superpowers/plans/2026-08-04-almoxarifado-etapa1-motor-estoque.md) — 9 tasks TDD (todas concluídas)

## Objetivo

Um único caminho de movimentação, transacional, com livro imutável (estorno em vez de exclusão), fórmula de disponibilidade correta e a "regra crítica" de saída aplicada.

## O que já existe

- **Motor v2:** `stockService.registrarMovimentacao` (`services/almoxarifado/stockService.js`) — 24 tipos de movimento, lote, localização origem/destino, centro de custo, integração com reservas, custo médio, grava auditoria, saldo anterior/posterior atômico. Rota: `POST /movimentacoes/v2` (`extended.js`), que **não** aceita os tipos todos: valida contra `TIPOS_MOVIMENTO_ROTA` (`schemas.js`) = `TIPOS_MOVIMENTO` − `ESTORNO` − `TIPOS_RETENCAO`. Retenção (reserva, bloqueio, quarentena/inspeção) só nasce dos serviços donos, que têm o gate de permissão certo e o registro paralelo que dá lastro ao número — a v2 tem gate `movimentar`, o mais amplo do módulo. Whitelist é **da rota**: chamadores internos usam o motor direto e seguem podendo criar qualquer tipo.
- **Estorno:** `POST /movimentacoes/:id/cancelar` (`extended.js`, `stockService.cancelarMovimentacao`) com `movimento_estorno_id`, `cancelamento_motivo`; reverte saldo e localizações (entrada/saída/ajuste/transferência); NÃO reverte custo médio — decisão registrada em 2026-08-04; bloqueia estornar ESTORNO/RESERVA/LIBERACAO_RESERVA, os tipos de inspeção (QUARENTENA/LIBERACAO_INSPECAO/REPROVACAO_INSPECAO/DECISAO_INSPECAO — reversão é pela tela de Inspeções, ver feature 09) e movimentação já cancelada (claim atômico fecha a corrida entre cancelamentos concorrentes do mesmo movimento). Reverter BLOQUEIO usa guarda condicional (`WHERE bloqueada >= ?`), não `MAX(0,...)`: estornar um bloqueio já desfeito recusa em vez de saturar. Também zera `regularizacao_pendente` da movimentação estornada e dispara verificação de alertas de estoque. Exige perfil `ajustar_estoque`. UI: botão "Estornar" por linha em `MovimentacoesAlmoxarifado.js` (mini-modal com motivo obrigatório), escondido nos tipos que o servidor recusa.
- **Extrato do item:** `GET /materiais/:id/extrato` (`extended.js`) agrega material (com `quantidade_disponivel`), saldos por localização, últimas 100 movimentações e reservas ativas. UI: `ExtratoMaterialModal.js`, aberto pelo nome do material no livro e pelo botão "Extrato" em `MateriaisAlmoxarifado.js`.
- **Saldos:** `estoque_saldo_almoxarifado` por material + `localizacao_id` + `lote_id` (FK para `lotes_almoxarifado` — reconstruída na Etapa 6, Task 2; até então `lote` era texto livre na própria tabela). É espelho agregado do FÍSICO em `materiais_almoxarifado.quantidade_atual` (`syncMaterialTotals`, chamado pelo AJUSTE com localização e pelo estorno dele) — a tabela **não tem mais** colunas de retenção (`quantidade_reservada/bloqueada/em_inspecao` existiam no `CREATE TABLE`, nunca tiveram escritor, e foram removidas na Etapa 6 justamente para que ninguém volte a somar a partir delas); retenção mora só em `materiais_almoxarifado`, e é por isso que `syncMaterialTotals` recalcula **somente** `quantidade_atual` (recalcular retenção a partir da soma zerava quarentena/reserva a cada AJUSTE por localização — achado do review final da Etapa 5). A reconciliação por soma é uma decisão de negócio (Etapa 6, Task 3, round 3 do review): contagem por localização **redefine** o saldo — não soma ao que já existia sem endereço —, então o total do material tem de ser a soma de tudo que se sabe onde está. **Correção de uma afirmação errada que esta spec fez até 2026-08-09 (round 4 do review):** aqui estava escrito que "TODO ramo que muda `quantidade_atual` também mantém a linha correspondente". Não é verdade — os ramos do **motor** mantêm (entrada/saída, os dois lados do estorno, AJUSTE sem localização via `syncSaldoLocalizacaoPadrao`), mas existe **um escritor conhecido fora do motor**: a conclusão de inventário com `aplicar_ajustes` (ver "Pendência nomeada" abaixo), que escreve `quantidade_atual` direto e nunca toca na tabela de saldo. Duas ressalvas do próprio motor, ambas intencionais: material legado (zero linhas) não é reconciliado até a primeira contagem — `syncMaterialTotals` não toca em material sem nenhuma linha —, e o estorno **ajusta** linha existente mas nunca **cria** a linha daquela chave (`ajustarSaldoExistente`); criar uma com −quantidade invertia a primeira contagem seguinte (achado do round 4). Quando a chave não casa, quem decide é `reconciliarEstornoSemLinha` (round 5): **material com zero linhas** segue no-op, **material que já tem linha** reconcilia o residual por `syncSaldoLocalizacaoPadrao` — o discriminador é "o material já está sob o regime da soma?", não "existe linha para esta chave?". Isso importa porque o miss acontece sem nada de legado: a chave do estorno resolve `localizacao_padrao_id` de **hoje** e o movimento original usou o padrão **da época**, então ganhar ou trocar o endereço padrão entre o movimento e o estorno faz o `WHERE` errar uma linha que existe. Saída por lote (Etapa 6, Task 3) recusa lote `BLOQUEADO`/`REPROVADO` e lote vencido (`data_validade < hoje`, sempre derivado — nunca é uma coluna gravada) antes de qualquer efeito de saldo, exceto para os tipos de descarte (`SUCATA`/`PERDA`/`AJUSTE_NEGATIVO`), que podem baixar lote vencido, e exceto para lote cujo vencimento foi **liberado** com justificativa (Task 3b, `556f86d` — a liberação não desvence o lote, só destrava o consumo; a guarda de status roda antes e continua mandando); e reivindica o saldo do PRÓPRIO lote com `UPDATE ... WHERE quantidade >= ? RETURNING`, não mais só o saldo agregado do material — ver [10-lotes-series-etiquetas](../10-lotes-series-etiquetas/README.md) (a mesma etapa que fechou este ponto do checklist abaixo).

  > **Correção do review final do branch (2026-08-10): o claim por lote é contra o CONJUNTO de
  > linhas daquele lote, não contra uma linha.** Até aqui esta spec descrevia (e o motor fazia) um
  > claim chaveado por `(material, localização resolvida, lote)`. A tela, porém, oferece o saldo
  > **agregado** — `lotService.listarLotesDoMaterial` soma `quantidade` de todas as localizações
  > daquele lote. Quando a localização resolvida da saída não era onde o lote estava, a tela dizia
  > "saldo 25", o FEFO pré-selecionava, e o motor respondia *"Saldo insuficiente no lote L1.
  > Disponível: 0"* — e isso contradizia a regra de negócio já escrita no guia do módulo (*uma
  > saída consome o saldo total do material, independente da área em que ele está endereçado*;
  > almoxarifado aqui é área física do mesmo site, não filial). Alinhado pelo lado do agregado:
  > `stockService.claimSaldoDoLote` drena as linhas do lote, preferindo a localização resolvida e
  > depois as maiores, cada uma por `UPDATE` condicional, **devolvendo explicitamente** o que já
  > drenou se o total não fechar. E **não cria linha**: `getOrCreateSaldo` criava a linha antes do
  > claim, então toda saída recusada deixava um `(loc, lote, 0)` para trás — lixo que ainda por
  > cima alimentava o discriminador do estorno (ver a nota sobre `reconciliarEstornoSemLinha`, que
  > conta linhas inclusive zeradas).
  >
  > **E o estorno de ENTRADA com lote ganhou piso.** Ele guardava o disponível do MATERIAL e
  > aplicava o delta na linha do LOTE sem guarda nenhuma — o −8 na direção inversa. Medido: lote
  > A=100, entrada de 10 no B, saída de 10 do B, estorno da entrada do B ⇒ linha do B em **−10**,
  > `quantidade_atual` coerente em 90 e nada denunciando. `ajustarSaldoExistente` passou a aceitar
  > `opcoes.minimo` no `WHERE` e a distinguir "linha não existe" (reconcilia) de "existe e não
  > comporta" (recusa, compensando `quantidade_atual` à mão antes de lançar). O ramo de SAÍDA
  > continua **sem teto**, de propósito: delta positivo não cria negativo e não há capacidade
  > máxima modelada.
  >
  > **O piso só vale quando a chave do estorno CASA com a linha que a entrada escreveu — condição
  > de contorno, não propriedade total (pré-existente, não é regressão desta rodada de review).**
  > Quando não casa, `ajustarSaldoExistente` devolve `existe: false`, e quem decide o resto é
  > `reconciliarEstornoSemLinha` → `syncSaldoLocalizacaoPadrao` (ver acima): essa função **cria** a
  > linha em `(localizacao_padrao_id atual, lote)` e grava nela `quantidade_atual − soma das outras
  > linhas`, sem piso nenhum — nem `opcoes.minimo`, nem checagem de `permite_saldo_negativo`.
  > Reproduzido: ENTRADA de 10 com lote e sem destino ⇒ linha `(NULL, lote) = 10`; o material
  > depois ganha `localizacao_padrao_id` (locX); o estorno da entrada procura a linha em
  > `(locX, lote)`, não acha (a real está em `(NULL, lote)`), cai na reconciliação, que cria
  > `(locX, lote)` e grava `quantidade_atual − outras = 0 − 10 = −10` — num material que não
  > permite saldo negativo. Registrado como pendência nomeada, abaixo.
- **Vínculo estruturado** na movimentação: `projeto_id`, `os_id`, `centro_custo_id` (+ `centros_custo_almoxarifado`), `cliente_id`, `requisicao_id`, `reserva_id`, `recebimento_id`, `documento_vinculado`, `justificativa`. Regra por tipo (`avaliarRegrasVinculo`/`REGRAS_VINCULO`) decide o que é obrigatório.
  > ⚠️ **Etapa 91 — esta linha punha `reserva_id` na lista de vínculos de qualquer movimentação, como os outros; estava errado para ele:** uma `ENTRADA`, um `AJUSTE` ou uma `DEVOLUCAO` pela v2 (e qualquer tipo pela `/transferencias`, que repassa o body cru) aceitavam o `reserva_id`, gravavam a coluna no livro e deixavam a reserva intocada — o livro dizia que o movimento "era da reserva" sem nada ter acontecido com ela (D(77)). O certo, desde `d24715c9`: `reserva_id` só vale num tipo de saída (que consome a reserva) e nos lançamentos internos `RESERVA`/`LIBERACAO_RESERVA`; nos outros, 400 *"reserva_id só vale numa saída que consome a reserva — o tipo ⟨tipo⟩ não consome reserva; tire o reserva_id do movimento"* (B427). Ver a seção "Etapa 91".
- **Rota v1 legada:** `POST /movimentacoes` (`routes/almoxarifado.js`, handler `app.post('/api/almoxarifado/movimentacoes', ...)` — sem número de linha de propósito: esta spec já citou `:573` e a rota andou para `:752`; número de linha em spec envelhece entre dois commits) — 4 tipos, sem lote/localização; delega para `stockService.registrarMovimentacao` desde a Etapa 0 (grava auditoria). A tela de Movimentações posta em `/movimentacoes/v2` desde a Etapa 1; a entrada/saída rápida de `MateriaisAlmoxarifado.js` ainda usa a rota v1 (que delega ao mesmo motor — migrar quando a tela for retrabalhada).
- Testes de serviço: entrada/saída, saldo negativo bloqueado, transferência, bloqueio, material inativo (em `almoxarifado.test.js`); testes de API de estorno, regras de vínculo, livro/extrato (`server/tests/api/`).
- Concorrência SQLite tratada (`services/sqliteConcurrency.js` — WAL + retry BUSY).

## Fórmula de disponibilidade (spec 7)

```
Estoque físico − bloqueado − quarentena/inspeção − reservado − EM TERCEIROS = Estoque disponível
```

Colunas existem; falta garantir que TODAS as operações (saída, reserva, inspeção, bloqueio) mantêm a fórmula e que consultas/relatórios usam "disponível" onde a spec exige.

*(Etapa 96: `availabilitySql.disponivelSql()` devolve `ROUND((…), 6)` — a diferença de colunas limpas (0,3 − 0,1) saía `0.19999999999999998` e recusava a saída de 0,2; e `getSaldoDisponivel(material, db)` avalia o **mesmo** SQL, não uma conta própria em JS (Fase 5, R3). Ver a seção "Etapa 96".)*

### A quarta retenção e a fonte única — Etapa 8b (2026-08-12, `0a01124`)

**`materiais_almoxarifado.quantidade_em_terceiros` é a quarta coluna de retenção** (feature 14,
Etapa 8b): material que saiu do prédio para beneficiamento externo sai do **disponível** sem sair do
**patrimônio** — `quantidade_atual` não muda.

> **A distinção que NÃO pode ser "uniformizada": das quatro retenções, `quantidade_em_terceiros` é a
> única que significa "não está no prédio".** Reservada, bloqueada e em_inspeção são estados
> **administrativos** de material que **está** na prateleira. É essa diferença que decide o
> comportamento do **inventário**: a criação da conferência monta o esperado como
> `quantidade_atual − quantidade_em_terceiros`, e **só ela** — bloqueado e quarentena **continuam
> sendo cobrados na contagem**, porque aquele material tem de ser contado. Quem uniformizar as
> quatro ali passa a esconder do inventário material que está no galpão. Comentado no código
> (`routes/almoxarifado.js`, criação da conferência) e coberto nos dois sentidos por
> `tests/api/conferenciaEmTerceiros.api.test.js`.

**A conta do disponível deixou de ser replicada.** Até a Etapa 8b, `atual − reservada − bloqueada −
em_inspecao` existia em **14 implementações**: a função `stockService.getSaldoDisponivel` mais **13
queries escritas à mão**, espalhadas por **8 arquivos** — `stockService` (6 sítios, incluindo os
claims atômicos de saída e a guarda do hold da reserva), `requisitionService` (2),
`requisitionStateMachine`, `reportService`, `clienteEstoqueService` (**criado na própria Etapa 8**),
`routes/almoxarifado.js`, `routes/almoxarifado/extended.js` e **`routes/requisicoesMaterial.js`, que
nem pertence ao módulo**.

**Por que isso é o ponto onde a etapa mais provavelmente falharia em silêncio:** acrescentar a
coluna nova em 13 e esquecer 1 **não quebra nada** — o sistema passa a **recusar pela função e
aceitar pelo SQL**. A listagem mostraria disponível a mais, a reserva nasceria sobre material que
está no galvanizador, e a guarda atômica da saída deixaria passar. Nenhum erro, só o número errado.

**O que foi feito:** a conta passou a existir num lugar só —
`services/almoxarifado/availabilitySql.js`, com `COLUNAS_RETENCAO` e `disponivelSql(alias)` — e os
13 sítios passaram a chamá-la. **A prova não é "editei os 14"** (isso depende de alguém ter contado
certo): `tests/api/saldoEmTerceiros.api.test.js` **varre o código-fonte** e falha se a subtração
voltar a aparecer escrita à mão, com controle positivo do próprio padrão de busca.

> **Correção declarada:** o design da Etapa 8b dizia, na primeira versão, que a conta estava
> replicada em **sete** lugares. **Estava errado** — são quatorze (corrigido em `742b9ea`). É o
> **segundo** erro do mesmo tipo em duas etapas seguidas: a spec da Etapa 8 mandou auditar
> `services/almoxarifado/*.js` + `routes/almoxarifado/*.js` e deixou de fora `routes/almoxarifado.js`,
> onde estavam as duas piores leituras (`9d70d8c`). **Regra que fica: mudança em coluna de
> `materiais_almoxarifado` exige varredura de `server/` inteiro, nunca de um subconjunto escolhido
> por intuição.**

**Um sítio ficou de fora DE PROPÓSITO:** `dispSemBloqueio` (`quantidade_atual −
quantidade_bloqueada`, mensagem "Material bloqueado não pode ser utilizado") **não** é a conta do
disponível — é uma guarda específica de bloqueio, com mensagem própria, e a guarda do disponível
logo acima já recusou qualquer saída que invadisse a retenção nova. *Consequência conhecida:*
material que tenha **ao mesmo tempo** saldo bloqueado e saldo em terceiros pode ter o encerramento
da remessa barrado por essa guarda — não foi resolvido porque é a mesma pendência do `AJUSTE`
(abaixo) e a decisão é do cliente.

**Um 15º lugar que NÃO é a conta, mas depende da coluna:**
`stockAvailabilityService.SENSITIVE_MATERIAL_FIELDS`. `GET /api/requisicoes-material/materiais` faz
`SELECT m.*` e o sanitizador apaga as retenções por **lista explícita de exclusão** — ou seja, **toda
coluna nova de `materiais_almoxarifado` vaza quantidade exata para o requisitante até ser nomeada
ali**. `quantidade_em_terceiros` entrou na lista em `0a01124`. **O padrão continua: o default é
expor.** Qualquer coluna criada pela Etapa 8c precisa repetir esta checagem.

> **RESPONDIDO pela Etapa 8c (2026-08-13) — e a pendência CONTINUA ABERTA.** A checagem foi feita e
> deu **nada a fazer**: a 8c **não criou nenhuma coluna em `materiais_almoxarifado`**. As três
> colunas novas da etapa (`tipo_resultado`, `custo_unitario_aplicado`, `movimentacao_consumo_id`)
> são todas de `retornos_remessa_item_almoxarifado`, que o `SELECT m.*` de
> `GET /api/requisicoes-material/materiais` não lê. **A 8c passou ao lado por escopo, não por
> resolução:** o sanitizador continua funcionando por **lista de exclusão**, o default continua
> sendo **expor**, e a próxima coluna de `materiais_almoxarifado` — de qualquer etapa — vaza
> quantidade exata para o requisitante até ser nomeada em `SENSITIVE_MATERIAL_FIELDS`. Nada aqui
> foi endurecido.

### Tipos de movimento das Etapas 8b (`e0be211`) e 8c (`9c7ec75`)

Quatro tipos novos na 8b, em dois pares com semântica oposta, mais **um** na 8c — o único deles que
**credita** saldo:

| Tipo | Efeito | Molde |
|---|---|---|
| `REMESSA_TERCEIRO` | `quantidade_em_terceiros` **sobe**; `quantidade_atual` **não muda** | `QUARENTENA` |
| `RETORNO_TERCEIRO` | `quantidade_em_terceiros` **desce**; `quantidade_atual` **não muda** | `DESBLOQUEIO` |
| `PERDA_TERCEIRO` | baixa **físico e retenção** no mesmo UPDATE | `DECISAO_INSPECAO` |
| `CONSUMO_TERCEIRO` | idem, para material que virou cavaco/refugo no processo | `DECISAO_INSPECAO` |
| `RETORNO_TRANSFORMACAO` (**8c**, `9c7ec75`) | **entrada**: credita `quantidade_atual` (`saldo_anterior < saldo_posterior`) e **aceita custo** | ramo de ENTRADA do motor |

**A linha de `RETORNO_TRANSFORMACAO` foi acrescentada nesta tabela em 2026-08-13, e a tabela não a
tinha:** até aqui o tipo era citado só de passagem, mais abaixo, como se fosse detalhe da feature 14
— ele é um tipo de movimento de primeira classe deste motor. Os fatos que importam para quem mexer
no motor:

- **É entrada, e é a única dos tipos de terceiros que credita saldo.** Os quatro da 8b ou só mexem
  em retenção, ou baixam; este **credita `quantidade_atual`**. Sai 1 chapa (baixada por
  `CONSUMO_TERCEIRO`) e entram N peças — **dois efeitos de sinais opostos, em materiais
  diferentes, no mesmo evento**.
- **Aceita `custo_unitario` no payload, e por isso alimenta a média ponderada do material de
  destino** — é o que faz o rateio da chapa chegar ao custo da peça. `undefined` (e não `0`) quando
  não há custo: o motor só mexe em custo com `custoInformado > 0`, e é por isso que a **SOBRA**, que
  entra a custo zero, **não apaga** o custo que o material dela já tinha.
- **Está em `TIPOS_DEDICADOS`** (`schema.js`), logo **fora** da rota genérica de movimentação —
  `TIPOS_MOVIMENTO_ROTA` é **derivado** dessa lista, não há segunda lista a lembrar. Só o serviço da
  transformação o emite (`thirdPartyService.registrarTransformacao`, via
  `POST /remessas-terceiros/:id/transformacoes`, gate `remessar_terceiro`). Aceitá-lo na v2 (gate
  `movimentar`, o mais amplo do módulo) permitiria criar peça cortada **sem remessa por trás e sem
  baixar chapa alguma** — estoque do nada.
- **Entra nas DUAS listas de entrada do motor** — `registrarMovimentacao` e `cancelarMovimentacao`
  —, e a decisão do segundo ramo foi tomada **olhando aquele ramo**, não copiada do primeiro. O
  próprio arquivo já avisava que esquecer uma torna o motor **assimétrico**, e o if-chain do
  cancelamento **não tem `else`**: deixá-lo de fora marcaria a movimentação `cancelado = 1` com
  linha de `ESTORNO` de `saldo_anterior == saldo_posterior`, e **a peça creditada nunca sairia do
  saldo**. *(Desde `3ef0144`, no mesmo dia, as duas listas **derivam** de
  `services/almoxarifado/movementTypes.js` — a duplicação que o aviso vigiava deixou de existir; o
  aviso continua valendo para quem criar tipo novo, agora com um só lugar onde declarar.)*
- **Está em `TIPOS_ISENTOS_DONO`** (`ownerRules.js`), e ali a entrada é **declarativa**: aquela
  guarda (`assertSaidaPermitida`) só roda para saída, e este tipo é entrada — a ausência não mudaria
  comportamento nenhum. Está na lista para não ser lida como esquecimento, exatamente como
  `AJUSTE_POSITIVO`. **A guarda de dono da transformação é outra**:
  `assertMesmoDonoNaTransformacao` (Task 5), aplicada na **pré-checagem do serviço**, não no motor —
  a peça tem de ter o **mesmo** dono da chapa, senão a transformação converteria material de cliente
  em patrimônio da GMP.

> **RESPONDE o aviso escrito logo abaixo ("A Etapa 8c tem de repetir isso para todo tipo novo que
> criar", 2026-08-12).** Foi repetido: o tipo foi classificado explicitamente em `TIPOS_ISENTOS_DONO`
> **com o motivo escrito no código**, em `TIPOS_DEDICADOS`, e nos dois ramos do motor — cada
> decisão tomada olhando o ramo em questão. **Aviso cumprido, não herdado.**

Os quatro da 8b estão em `TIPOS_ISENTOS_DONO` (`ownerRules.js`) — remessa de material de cliente é isenta
da regra de OS/projeto, no mesmo espírito da `TRANSFERENCIA`, com a contrapartida de que o documento
**nomeia o proprietário**. A isenção é **duplamente coberta** (os quatro também estão fora de
`TIPOS_SAIDA_COM_DONO`), o que significa que apagar uma das listas não quebra teste nenhum — por
isso o teste empurra os quatro para `TIPOS_SAIDA_COM_DONO` **em memória** e prova que a isenção
segura mesmo assim. **A Etapa 8c tem de repetir isso para todo tipo novo que criar.** — ✅ **RESPONDIDO em 2026-08-13:**
`RETORNO_TRANSFORMACAO` foi classificado explicitamente nas duas listas, com o motivo escrito no
código (a entrada em `TIPOS_ISENTOS_DONO` é **declarativa**, porque a guarda só roda para saída);
ver o bloco dele na tabela acima.

**`REMESSA_TERCEIRO`/`RETORNO_TERCEIRO` NÃO são estornáveis pelo livro**, e isso precisou de guarda
explícita em `cancelarMovimentacao`: sem ela, o estorno gravaria a linha de `ESTORNO`, marcaria a
original `cancelado = 1` e **não tocaria** em `quantidade_em_terceiros` — o livro afirmando uma
reversão que não aconteceu, com a retenção presa. Recusado com a mensagem-molde dos tipos de
quarentena, apontando para a tela de Remessas. **Contraste deliberado:**
`PERDA_TERCEIRO`/`CONSUMO_TERCEIRO` **continuam** estornáveis, e o estorno devolve ao **disponível**
(a remessa já está encerrada; recriar a retenção deixaria saldo preso sem remessa viva por trás).

## Checklist

### Backend
- [x] (00.3) Unificar v1→v2 — pré-requisito atendido na Etapa 0 (v1 delega para o serviço v2); nesta etapa o **front** também passou a consumir `/movimentacoes/v2` diretamente (form v2, Task 8)
- [x] Regra crítica de saída (spec 13.3): exigir usuário, motivo, documento/requisição de origem, quantidade, localização e projeto/OS/centro de custo **conforme o tipo** de movimento (tabela de obrigatoriedade por tipo) — `avaliarRegrasVinculo`/`REGRAS_VINCULO`, `movimentoRegras.api.test.js`
- [x] Saída emergencial: permitida com flag + justificativa obrigatória + pendência de regularização (`regularizacao_pendente`, badge "PENDENTE REGULARIZAÇÃO" no livro, `PUT /movimentacoes/:id/regularizar`)
- [x] Validar saída de material bloqueado / em quarentena (já coberto pelo motor, testes em `almoxarifado.test.js`/regressão)
- [x] Validar saída de lote vencido / reprovado — entregue na Etapa 6, Task 3 (`65d78fd`+): `registrarMovimentacao` recusa lote `BLOQUEADO`/`REPROVADO` (todo `tiposSaida`, inclusive descarte) e lote vencido (isento para `SUCATA`/`PERDA`/`AJUSTE_NEGATIVO` — descarte não pode ficar bloqueado pela própria validade).

  > ⚠️ **Correção de uma afirmação que esta spec fez e que envelheceu no mesmo dia (2026-08-09).**
  > Aqui estava escrito que *"o mecanismo de liberar um lote vencido para uso mesmo assim (com
  > justificativa) não existe ainda"*. **Existe desde `556f86d`** (Etapa 6, Task 3b — que nasceu
  > justamente do achado de review que produziu aquela frase): `lotService.liberarVencimento`,
  > `lotService.vencimentoLiberado`, as colunas `vencimento_liberado_em/_por/_motivo` e a rota
  > `PUT /api/almoxarifado/lotes/:id/liberar-vencimento` (perm. `inspecionar`, justificativa
  > obrigatória, auditada). A guarda em `stockService.registrarMovimentacao` (bloco que checa
  > `lotService.isVencido`/`vencimentoLiberado` no ramo de saída, dentro de `stockService.js` — sem
  > número de linha de propósito: esta nota já citou `:451`, que hoje é o destructuring de `params`,
  > não a guarda) respeita a liberação.
  > **A liberação NÃO "desvence" o lote:** `isVencido` continua derivado de `data_validade` e
  > continua `true`; o que muda é a decisão da guarda. E a ordem é status-antes-de-vencimento, de
  > propósito — lote bloqueado com vencimento liberado falha por bloqueio, com a mensagem certa.
  > O que **de fato** não existe é uma **tela** para chamar essa rota: a mensagem de erro do motor
  > cita o endpoint HTTP para um operador que só tem navegador. Registrado como pendência (a) em
  > [10-lotes-series-etiquetas](../10-lotes-series-etiquetas/README.md).
- [x] **Quantidade arredondada a 6 casas e folga de 1e-9 nas recusas (Etapa 96, C176)** — helper `quantidade.js` `82836975`; motor `8bb43f60`; outros escritores `290ae5dc`; requisição `f26e53db`; legado `5b5abba7`; integração `8f33584f`; Fase 5 `e25454b5`, `2adcd51c`, `8d7c331d`, `983f006c`, `2d0bbfe9`. Ver a seção "Etapa 96" no fim.
- [ ] (futuro) avaliar reversão de custo médio quando o estorno for da última entrada com custo
- [x] `permite_saldo_negativo` respeitado (default: bloquear; guarda atômica em `registrarMovimentacao` e em `cancelarMovimentacao`) *(Etapa 97, `65dc74b2`, B498 invertida: a flag dispensa reserva e retenções, **nunca** a caixa sem reserva de uma requisição — com a flag a saída passa se o material não tem caixa ou se físico − caixa ≥ pedido; ver a seção "Etapa 97")*
- [x] **As portas avulsas não levam a caixa sem reserva de uma requisição (Etapa 97, B466 iv)** — `caixaSql.js` e `naTravaDoMaterial` `9ace72b2`; motor `65dc74b2`; portas fora do motor `9dbf11c0`; integração `3046eb4a`; Fase 5 `3251b014`, `3810f79a`, `c427bf6d`, `3fc39310`. Ver a seção "Etapa 97" no fim.
- [x] Centro de custo como vínculo (`centros_custo_almoxarifado`, `CentroCustoSchema`, rota `/centros-custo`)
- [x] Atualização de custo médio na entrada (`custo_medio` calculado atomicamente na mesma UPDATE da entrada; teste dedicado)
- [x] **O recebimento por NF passou a ALIMENTAR o custo médio** — `8cd3fcf` (Etapa 8c, Task 2),
  2026-08-13. `receiptService.darEntradaEstoque` passa `custo_unitario` no payload de
  `ENTRADA_COMPRA`, usando o `valor_unitario` da linha da nota; `0` é normalizado para `undefined`,
  e **a guarda real é a do motor** (`custoInformado > 0`) — sabotar a condicional do serviço para
  passar o custo cegamente **não derruba teste**, porque quem recusa o zero é o motor.

  > **Correção de uma afirmação que esta spec fazia na prática.** O item acima ("atualização de
  > custo médio na entrada") descrevia o mecanismo e nunca disse quem o acionava — e quem o
  > acionava era **um caminho só**: a movimentação **manual** com custo digitado à mão. O
  > recebimento gravava `valor_unitario`/`valor_total` na linha do item e **não os passava
  > adiante**. Ler esta spec dava a impressão de que material recebido por nota tinha custo médio;
  > **não tinha**. Deixou de ser verdade em `8cd3fcf`.
  >
  > **NÃO há backfill, e não é preguiça — é impossível.** Recalcular custo médio retroativo exige o
  > custo **por movimento**, e `movimentacoes_almoxarifado` **não tem coluna de custo nenhuma**
  > (`schema.js`: a tabela nasce com `quantidade`/`saldo_anterior`/`saldo_posterior` e as extensões
  > por `safeAlter` acrescentam lote, localização, vínculos e cancelamento — custo não está em
  > nenhuma das duas). O dado não existe; a mudança vale **só daqui para frente**.
- [x] **Listas de tipos que somam/subtraem saldo numa fonte única** —
  `services/almoxarifado/movementTypes.js` (`TIPOS_ENTRADA` / `TIPOS_SAIDA`), 2026-08-13, tarefa
  extra da Etapa 8c. Eram **quatro** cópias: duas dentro do `stockService` (`registrarMovimentacao`
  e `cancelarMovimentacao`) e uma terceira, com nome próprio, em `clienteEstoqueService` — que
  ficou para trás na 8b (`PERDA_TERCEIRO`/`CONSUMO_TERCEIRO`) e de novo na 8c
  (`RETORNO_TRANSFORMACAO`), mentindo na tela do cliente sem quebrar teste nenhum. `ownerRules.js`
  já **avisava em comentário** que as duas do motor tinham de andar juntas: o aviso estava certo e
  não bastou — aviso não é mecanismo. Guarda em `tests/api/clientePosicaoTipos.api.test.js`
  (equação do cliente com uma linha de **cada** tipo das listas).
- [x] **Leitura do custo unitário numa fonte única** — `services/almoxarifado/custoSql.js`
  (`custoUnitarioSql` / `valorEstoqueSql`), 2026-08-13, tarefa extra da Etapa 8c. `custo_medio` é
  `REAL DEFAULT 0` (**zero, não NULL**), então `COALESCE(custo_medio, custo_unitario, 0)` devolvia
  **0** e valorava a zero todo material cadastrado à mão. Mesmo desenho de `availabilitySql.js`;
  varredura de código-fonte em `tests/api/custoUnitarioFonteUnica.api.test.js` impede a terceira
  cópia. Ver [21-relatorios-dashboards](../21-relatorios-dashboards/README.md).
- [x] Consulta "livro de movimentações" com filtros (material, período, projeto, OS, centro de custo, usuário, tipo, pendentes de regularização) em `GET /movimentacoes`
- [x] Histórico completo do item (spec 27): `GET /materiais/:id/extrato` agrega material (com disponível), saldos por localização, movimentações e reservas ativas — inspeções ainda não entram no agregado (feature 09 é embrião)

### Frontend
- [x] `MovimentacoesAlmoxarifado.js` na v2: lote, localização origem/destino, vínculo projeto/OS/centro de custo (selects estruturados no lugar do campo texto `referencia`)
- [x] Tela/ação de estorno com motivo — botão "Estornar" por linha do livro (mini-modal, motivo obrigatório); linha cancelada fica com opacidade reduzida + badge "ESTORNADA"; linha tipo ESTORNO com badge própria
- [x] Extrato do item (histórico completo) — `ExtratoMaterialModal.js`, acionado pelo nome do material no livro e por um botão "Extrato" em `MateriaisAlmoxarifado.js`
- [ ] Migrar entrada/saída rápida de `MateriaisAlmoxarifado.js` para a v2 (hoje ainda posta em `/movimentacoes` v1; sem lote/localização/centro de custo/vínculo nesse atalho)

## Regras essenciais + testes de API exigidos

| Regra | Teste |
|-------|-------|
| Saída sem saldo disponível falha e não altera nada | `saida sem saldo disponivel retorna 400 e saldo intacto` |
| Reservado/bloqueado/inspeção reduzem o disponível | `disponivel = fisico - bloqueado - inspecao - reservado` |
| Movimentação confirmada não pode ser excluída — só estornada | `DELETE de movimentacao inexiste; estorno cria movimento inverso vinculado` |
| Estorno exige motivo | `estorno sem motivo falha` |
| Movimentações vinculadas a requisição não são estornáveis pelo cancelamento avulso (usar exclusão/encerramento da requisição) | `estorno de SAIDA vinculada a requisição é bloqueado (use os fluxos da requisição)` |
| Saída exige requisito mínimo por tipo (regra crítica) | `saida sem projeto/OS quando obrigatorio falha` |
| Saldo anterior/posterior corretos e sequenciais | `livro registra saldo_anterior e saldo_posterior consistentes` |
| Duas movimentações concorrentes não corrompem saldo | `movimentacoes concorrentes mantem saldo correto` (usar padrão de `sqliteConcurrency.test.js`) |
| Movimentação grava auditoria | `movimentacao v2 grava auditoria_log_almoxarifado` |

## Dependências

- **00-fundacao-tecnica** (harness + unificação v1/v2) — obrigatória antes de tudo aqui.
- Validações de vencido/reprovado vieram com a feature 10 (lotes), Etapa 6 Task 3 — entregues.

## Entregue na Etapa 1 (2026-08-04)

Plano completo em [docs/superpowers/plans/2026-08-04-almoxarifado-etapa1-motor-estoque.md](../../../docs/superpowers/plans/2026-08-04-almoxarifado-etapa1-motor-estoque.md), 9 tasks TDD. Principais arquivos:

- Backend: `server/services/almoxarifado/stockService.js` (regra crítica/emergencial, saldo negativo atômico, custo médio, estorno incl. por localização/transferência), `server/services/almoxarifado/schemas.js` (`MovimentacaoSchema`, `RegularizacaoSchema`, `CancelamentoSchema`, `CentroCustoSchema`), `server/routes/almoxarifado/extended.js` (`/centros-custo`, `/movimentacoes/v2`, `/movimentacoes/:id/regularizar`, `/movimentacoes/:id/cancelar`, `/materiais/:id/extrato`, `/aux/ordens-servico`).
- Frontend: `client/src/components/almoxarifado/MovimentacoesAlmoxarifado.js` (form v2, filtro por tipo incl. ESTORNO, coluna Vínculo, badge "PENDENTE REGULARIZAÇÃO", ação Estornar, badge "ESTORNADA", link para o extrato), `client/src/components/almoxarifado/ExtratoMaterialModal.js` (novo), `client/src/components/almoxarifado/MateriaisAlmoxarifado.js` (botão Extrato).
- Testes: `server/tests/api/estorno.api.test.js`, `movimentoRegras.api.test.js`, `livroExtrato.api.test.js`, `ajusteLocalizacao.api.test.js`, além de `movimentacoes.api.test.js` e `almoxarifado.test.js` (regressão). Todos verdes em `npm run test:api`, `test:almoxarifado`, `test:validation`, `test:safealter`.
- Não entregue nesta etapa (fica para a feature 10): validação de saída de lote vencido/reprovado — depende de lote deixar de ser texto livre.

## Follow-ups abertos no motor (achados no review final da Etapa 5, 2026-08-08)

Nenhum é bug de saldo — os dois foram avaliados e liberados para merge —, mas ficam registrados
porque somem da memória e não do código.

- **~~O mapa de localizações mostra reservado sempre 0.~~ RESOLVIDO no review final do branch da
  Etapa 6 (2026-08-10): o mostrador foi REMOVIDO.** `MAPA_LOCALIZACOES_SQL` (`stockService.js`)
  somava `estoque_saldo_almoxarifado.quantidade_reservada`, e **nada no sistema escrevia colunas de
  retenção nessa tabela** — só `quantidade`. A Etapa 6 (Task 2) apagou a coluna e o SQL passou a
  devolver um `0 as reservado` fixo, o que era pior: um campo que só podia dizer zero, alimentando
  a linha "Reservado" em `MapaLocalizacoesAlmoxarifado.js`. A decisão que faltava foi tomada: a
  retenção **não** passa a ser por localização (ela vive em `materiais_almoxarifado`, por material,
  ou no lote inteiro por status — ver a decisão registrada na feature 10), então o campo saiu do
  SQL e a linha saiu da tela. Era o terceiro mostrador zerado do mesmo lote; os dois irmãos
  ("Reservada"/"Bloqueada" na tabela por localização do Extrato) já tinham saído no fix round 1 da
  Task 9.
  Foi o mesmo equívoco de premissa que gerou o Critical de `syncMaterialTotals` (abaixo): supor
  que aquelas colunas são alimentadas.
  *(Ajuste do round 4 da Task 3, 2026-08-09, no mesmo SQL mas em outro ponto: o fallback "material
  sem endereçamento" — que mostra `quantidade_atual` na localização padrão enquanto o saldo não
  estiver quebrado por endereço — passou a ignorar linhas com `localizacao_id IS NULL` ao decidir
  se o material "já tem endereço". A linha sem endereço é justamente saldo **sem** endereço; contá-la
  fazia o material sumir do mapa e ainda ser contado como item crítico. Mesma qualificação que o
  relatório `materiais-sem-endereco` já usava.)*
- **Pendência nomeada, decisão do CLIENTE pendente — "a primeira contagem redefine o saldo" não vale
  depois que existe a linha residual sem endereço.** A regra que o cliente decidiu (2026-08-09) é:
  material com saldo e nenhum endereço registrado, ao receber a primeira contagem numa localização,
  tem o saldo **redefinido** por ela. Isso vale para o material legado de verdade (zero linhas de
  saldo — medido: `qa=100`, zero linhas, AJUSTE de 40 numa localização ⇒ **40**). **Não vale** depois
  que qualquer caminho do motor já criou a linha "sem localização": um AJUSTE global de 100 (que
  grava o residual em `(NULL, NULL)`) seguido de uma contagem de 40 numa localização dá **140**, não
  40 — a soma inclui os 100 que continuam sem endereço. Medido no round 5 do review da Task 3
  (Etapa 6); é comportamento herdado do round 3, não de um diff específico, e o cenário de teste
  herdado que passaria por perto mascara o caso porque conta 0. **Não foi corrigido de propósito:**
  qual dos dois é o certo é pergunta de negócio, não técnica ("100 sem endereço + 40 na prateleira A"
  é um material com 140 espalhado, ou um material com 40 que acabou de ser inventariado?), e a Task 3
  já foi refeita uma vez por responder isso sozinha. Levar ao cliente antes de mexer.
- **~~Pendência: a conclusão de inventário escreve `quantidade_atual` por fora do motor.~~
  RESOLVIDA na Etapa 10 (2026-08-22) — e esta spec continuou afirmando o contrário por seis
  etapas.** Esta seção dizia, com detalhe e consequência ("o número homologado no inventário
  evapora"), que `PUT /conferencias/:id/concluir` fazia `UPDATE materiais_almoxarifado SET
  quantidade_atual` cru e inseria a linha do livro à mão. **Isso deixou de ser verdade na
  Etapa 10:** a conclusão passou a aplicar cada ajuste por
  `stockService.registrarMovimentacao` com o tipo dedicado `AJUSTE_INVENTARIO`, com
  pré-validação tudo-ou-nada e guarda de retenção. Medição de 2026-08-28 (Fase 0 da Etapa 18):
  `grep "SET quantidade_atual"` em `routes/almoxarifado.js` e `routes/almoxarifado/extended.js`
  devolve **zero**; o teste `inventarioIntegracao.api.test.js` trava o comportamento novo.
  A spec 17 registrou a correção na época; **esta aqui e a 23 ficaram para trás** — quem leu
  esta seção entre a Etapa 10 e a 18 foi ativamente enganado sobre o maior risco do módulo.
  A exceção que sobra à invariante "quem mexe no total mexe na linha" **não é mais o
  inventário**; o que continua aberto é a não-atomicidade da conclusão (pré-validação e
  aplicação sem transação envolvente), declarada em comentário na própria rota.

- **`TIPOS_MOVIMENTO_ROTA` falha aberto.** A whitelist da rota `/movimentacoes/v2` é derivada por
  subtração (`TIPOS_MOVIMENTO` − `ESTORNO` − `TIPOS_RETENCAO`). Um tipo novo acrescentado a
  `TIPOS_MOVIMENTO` entra na rota **automaticamente**: o default é certo para tipo operacional e
  errado para tipo de retenção. Hoje a proteção é um comentário. O endurecimento barato é um teste
  que quebre quando a whitelist contiver um tipo que ninguém classificou explicitamente.

## Pendências declaradas no review final do branch da Etapa 6 (2026-08-10)

Nenhuma foi corrigida nesta rodada — cada uma está aqui com arquivo e com o que acontece, para não
ser redescoberta por acidente.

- **A compensação da reserva é assimétrica — a Global Constraint 2 ainda viva no motor.**
  Em `stockService.registrarMovimentacao`, quando o claim do lote falha numa saída que consome
  reserva, a compensação devolve `quantidade_reservada + quantidade` **cheio**, enquanto o forward
  debitou com `MAX(0, COALESCE(quantidade_reservada,0) - quantidade)`. Se o estado já estivesse
  inconsistente (reservada menor do que a quantidade sendo consumida), o forward satura em 0 e a
  compensação devolve o valor inteiro — inflando o hold. **Não é alcançável a partir de estado
  consistente**, e a compensação pré-existente (`criarReserva`, `liberarReserva`) tem a mesma
  assimetria pelo mesmo motivo. O ponto de fundo é que aquele `MAX(0, …)` viola a Global Constraint
  2 do plano da Etapa 6 ("nunca `MAX(0, …)`"); trocá-lo por guarda no `WHERE` muda o comportamento
  do consumo de reserva e precisa de teste próprio — **task separada**.
- **Estorno de saída que drenou mais de uma localização volta consolidado.** Com o claim agregado
  (`claimSaldoDoLote`), uma saída pode debitar linhas de duas ou mais localizações do mesmo lote. O
  estorno devolve tudo na linha da chave `(localização de origem do movimento, lote)`. O **total**
  volta exato — `quantidade_atual` e a soma das linhas continuam batendo —, mas o endereçamento
  pode consolidar numa localização só. Corrigir exigiria o ledger guardar de quais linhas o claim
  tirou (hoje a movimentação guarda uma localização de origem, não uma distribuição).
  *(**Resolvido na Etapa 257** — `9fda71f7`: a saída grava as linhas que o claim baixou, por movimento, na tabela da Etapa 256
  (`ajuste_linhas_drenadas_almoxarifado`), e o estorno devolve a cada linha, pelo id, o que saiu dela. "Hoje a movimentação guarda
  uma localização de origem, não uma distribuição" **deixou de ser verdade** para a saída feita depois da 257; a saída antiga, sem o
  registro, continua voltando consolidada.)*
- **`alertService` seleciona uma coluna `localizacao` que não existe.** Duas consultas em
  `server/services/almoxarifado/alertService.js` pedem `localizacao` de `materiais_almoxarifado`
  (a coluna é `localizacao_padrao_id`). O erro é engolido pelo `try/catch` que envolve a
  verificação de alertas, e o efeito visível é o ruído `[almoxarifado-alertas] ... no such column:
  localizacao` em toda saída de teste — mais o alerta que não sai. **Pré-existente**, anterior à
  Etapa 6 e fora do escopo dela.
- **"Estorno de ENTRADA não negativa a linha do lote" só vale quando a chave do estorno casa com a
  linha que a entrada escreveu — não é propriedade total.** O piso (`opcoes.minimo` em
  `ajustarSaldoExistente`, ver acima) só entra em jogo quando `UPDATE ... WHERE material_id = ? AND
  localizacao_id IS ? AND lote_id IS ?` acha a linha. Quando não acha (a resolução de localização do
  estorno usa `localizacao_padrao_id` **de hoje**; o forward gravou usando o padrão **da época** —
  o mesmo gatilho do miss já documentado para `reconciliarEstornoSemLinha`), o estorno cai no
  caminho de reconciliação: `syncSaldoLocalizacaoPadrao` **cria** a linha na chave nova e grava nela
  `quantidade_atual − soma das outras linhas`, sem piso e sem checar `permite_saldo_negativo`. Pode
  sair negativa num material que não permite negativo. Reproduzido: ENTRADA de 10 com lote e sem
  destino (linha `(NULL, lote) = 10`) → material ganha `localizacao_padrao_id` depois → estorno cria
  `(locX, lote) = −10`. **Byte-idêntico ao commit anterior à rodada de correção do review final
  (`c2b3da9`) — não é regressão desta etapa nem desta rodada de minors.** A correção natural é o
  piso entrar também dentro de `syncSaldoLocalizacaoPadrao` quando ela está sendo chamada a partir
  do estorno de uma ENTRADA com lote que não permite negativo — mas isso muda comportamento de
  produção (ficaria fora do escopo "documentação apenas" desta rodada) e precisa de teste de API
  próprio. **Task separada.**

## Pendência declarada na Etapa 7 (2026-08-12) — `AJUSTE` não reconcilia `quantidade_bloqueada`

**Achada ao testar a compensação da devolução, com sonda executada. Não foi corrigida** — é outro
assunto (mexe no `stockService`) e a decisão é **de negócio**, não técnica.

**O que acontece:** um `BLOQUEIO` de 8 seguido de um `AJUSTE` que leva `quantidade_atual` para 1
deixa o material com `quantidade_bloqueada (8) > quantidade_atual (1)`. Pela fórmula da spec 7, o
**disponível fica negativo** — e **não há guarda nenhuma** contra isso: o `AJUSTE` redefine o total
físico e não olha para as colunas de retenção.

**Por que é plausível na vida real, e não um caso de laboratório:** é exatamente o inventário. A
contagem acha menos do que o sistema dizia, e parte do que existia estava em quarentena ou
bloqueado por defeito. O operador lança o ajuste para o número contado; ninguém pensa em mexer no
bloqueado, que continua com o número antigo.

**A pergunta de negócio que precisa ser respondida antes de qualquer código** — as três respostas
são defensáveis e levam a implementações diferentes:

1. o `AJUSTE` **baixa** o bloqueado proporcionalmente (o material sumiu; o que estava retido sumiu
   junto);
2. o `AJUSTE` é **recusado** enquanto houver retenção maior que o total pretendido (força o operador
   a resolver a quarentena antes de inventariar);
3. o `AJUSTE` passa e apenas **avisa**, deixando a reconciliação para uma tela de saneamento.

Enquanto a decisão não vier, nada foi mudado — o comportamento atual é o (3) **sem o aviso**, que é
a pior das três. Registrado aqui e no guia de usuário para não ser redescoberto por acidente.

### Terceira instância da mesma pendência — Etapa 8b (2026-08-12): `quantidade_em_terceiros`

**A mesma decisão de negócio agora tem TRÊS caminhos, e é o mesmo defeito nos três: o que redefine
o total físico não olha para as colunas de retenção.**

1. **`AJUSTE` × `quantidade_bloqueada`** (Etapa 7, seção acima).
2. **`PUT /conferencias/:id/concluir` com `aplicar_ajustes`** (nomeada desde antes da Etapa 6, e
   agravada na Etapa 8): grava `UPDATE materiais_almoxarifado SET quantidade_atual = ?` **direto**,
   fora do motor — sem validação de saldo, sem a permissão `ajustar_material_cliente`, e sem olhar
   para nenhuma retenção.
3. **`AJUSTE` × `quantidade_em_terceiros`** (Etapa 8b, novo): 30 unidades no galvanizador e um
   ajuste levando o total para 10 deixam `em terceiros (30) > total (10)` — **disponível negativo,
   sem guarda**.

**O caminho 3 é mais provável através do caminho 2 do que através de um Ajuste manual:** homologar
a divergência de um material que tem saldo em terceiros **baixa o físico e deixa a retenção órfã**.

> **A Etapa 8b reduziu a probabilidade sem tocar na causa, e isso é deliberado.** A conferência
> agora monta o esperado **já descontando** `quantidade_em_terceiros`, então o inventário de um
> material com remessa aberta **não acusa mais divergência fantasma** — some o impulso de "corrigir"
> o saldo, que era o gatilho realista. E o **encerramento de remessa** é o caminho controlado para
> zerar a retenção. A 8b **não resolve e não piora**: a decisão (baixar a retenção / recusar /
> avisar) continua sendo **do cliente**, é a mesma para as três instâncias, e está no bloco
> "Leia antes de apresentar" de `docs/almoxarifado-novidades-por-etapa.md`.

### Correção da Etapa 5 que pertence a este motor

`syncMaterialTotals` recalculava `quantidade_reservada`, `quantidade_bloqueada` e
`quantidade_em_inspecao` somando `estoque_saldo_almoxarifado` — colunas que nunca são escritas ali.
A soma dava sempre 0, então a função **zerava as três** toda vez que rodava (`AJUSTE` com
localização e o estorno desse ajuste). Efeito: um ajuste por localização evaporava a quarentena e
deixava o item de recebimento indecidível para sempre, e fazia o mesmo com reservas.
Corrigido em `c4c342b` — a função passou a recalcular **somente** `quantidade_atual`, que é o único
total que aquela tabela realmente lastreia. Cobertura: `ajusteLocalizacao.api.test.js`
(`AJUSTE por localizacao nao evapora a quarentena do material` e o equivalente para reserva).
Nota de linhagem: o defeito atingia `quantidade_reservada` desde a Etapa 4, mas **nunca alcançou
produção** — em `main` a função não tem chamador; quem a chama chegou nesta branch. Não há dado
a reparar.

## Etapa 51 (2026-09-30) — a saída sem lote baixa o endereço de onde o material sai

Commits `606f1d0` (motor) e (Fase 5 `5fdc68a`). Detalhe na spec **02**, seção "Entregue na
Etapa 51", e no desenho `docs/superpowers/specs/2026-09-30-almoxarifado-etapa51-saida-por-localizacao-design.md`.

O que mudou **neste motor** (`stockService.js`):

- **`claimSaldoSemLote`** — a saída **sem lote** (`!loteIdFinal`) drena as linhas sem lote com saldo, a localização
  resolvida primeiro, depois as maiores; o resto vai para a linha da localização resolvida (ou sem endereço), que
  pode ficar negativa. É a regra que `claimSaldoDoLote` já aplicava ao lote, com uma diferença deliberada: relê a
  linha quando o débito condicional não casa, em vez de pular (pular recriava o fantasma sob concorrência). Saída
  **com** lote não mudou.
- **`syncSaldoLocalizacaoPadrao({ drenar })`** — o AJUSTE de saldo total sem endereço, para baixo, drena os endereços
  antes de negativar. `drenar` só no AJUSTE de ida: a função serve também à reconciliação de estorno.
- **`absorverNegativosSemLote`** — o AJUSTE com endereço que deixaria o físico negativo (material que não permite)
  sobe as linhas sem lote negativas antes; recusa se não bastar, checando **antes** de escrever.
- **Estorno de ENTRADA** sem lote, sem negativo, cuja linha não comporta a reversão: debita como saída
  (`claimSaldoSemLote`) e compensa as N linhas pelo id.
- **Estorno de AJUSTE com endereço** que deixaria o físico negativo: **recusa** (no estorno não há contagem —
  absorver faria o livro registrar quantidade que não se moveu).

**Invariante que continua valendo:** a soma das linhas de um material é igual a `quantidade_atual` (o
`saidaPorLocalizacao.api.test.js` confere em todos os cenários). **O que passou a valer:** em material **sem lote**
que não permite negativo, um endereço não fica com saldo que não existe.

## Etapa 62 (2026-09-30) — o AJUSTE de material com série diz quais séries entram ou saem

`327703d` (motor), `b242545` (tela), fix-round `1080491`. Fecha o **C82** das novidades. O motor continua 🟢.

- [x] **AJUSTE/AJUSTE_INVENTARIO de valor absoluto em material com série**, quando o chamador declara `exigeSerie`
  (v1 e v2 declaram): o novo total tem de ser inteiro; as séries da diferença são **novo − séries presentes** (não
  novo − físico — assim o legado divergente fecha); sobe → `series` (números novos, entram como a entrada); desce →
  `serie_ids` (ficam `BAIXADA`); zero → nenhuma série. Validado antes de qualquer efeito (e antes da auditoria do
  ajuste de material de cliente). Recusas literais: `material com controle de serie exige quantidade inteira`,
  `material com controle de serie: o ajuste {sobe|baixa} N serie(s) (fisico novo X, series presentes P) — informe N serie(s) (recebidas n)`,
  `material com controle de serie: o ajuste nao muda as series (presentes P) — nao informe series`, `serie X ja esta em estoque`.
- [x] **Por endereço, recusado:** `material com controle de serie: ajuste por endereco nao e suportado — ajuste o total do material (sem endereco)`
  — com endereço o total muda diferente da linha (absorção, legado).
- [x] **Corrida:** o físico (valor absoluto) só é gravado se as séries presentes, já com as deste ajuste, baterem com o
  novo total (`UPDATE ... WHERE (SELECT COUNT presentes) = ?`); senão 409 `as series do material mudaram durante o ajuste — recarregue e tente de novo`
  e o catch amplo desfaz as séries. O catch amplo agora também **restaura o físico** se algo falhar depois.
- [x] **Estorno de AJUSTE de material com série recusado:** `estorno de ajuste de material com serie recusado — faca um novo ajuste (ele pede as series)`
  — inclusive de ajuste antigo. AJUSTE de material sem série continua estornável.
- **Fica de fora (declarado):** a guarda de total negativo do ajuste com série não é alcançada (a primeira validação do
  motor recusa antes); séries `BLOQUEADA` não descem pelo ajuste; o ramo `AJUSTE_INVENTARIO → BAIXADA` do claim não é
  alcançado (o inventário não declara `exigeSerie`).
- Testes: `server/tests/api/ajusteComSerie.api.test.js` (11 cenários; 10 sabotagens vermelhas, a da corrida estável).

**Invariante:** `COUNT(série EM_ESTOQUE + BLOQUEADA) == quantidade_atual` passa a ser mantido também pelo AJUSTE; o
único escritor que ainda o quebra é o **inventário** (não sabe quais peças contou) — ele devolve `series_a_regularizar`
(ver a feature 17).

## Etapa 91 (2026-10-08) — `reserva_id` só numa saída; o alerta de mínimo sai da seção da trava

**D(77) — a recusa mora no motor** (`d24715c9`, B427). Em `registrarMovimentacao`, depois da validação de tipo e de material
(inexistente, inativo — a precedência das mensagens de hoje foi preservada) e **antes** de qualquer escrita: `reserva_id`
preenchido num tipo que não está em `TIPOS_SAIDA`, exceto `RESERVA`/`LIBERACAO_RESERVA` (os lançamentos internos de
`criarReserva`/`liberarReserva`; a v2 nem os aceita), → 400 *"reserva_id só vale numa saída que consome a reserva — o
tipo ⟨tipo⟩ não consome reserva; tire o reserva_id do movimento"*. Vale para qualquer origem de reserva (requisição ou
manual) e para toda porta: v2, `/transferencias` e chamador de serviço. O estorno não passa por aqui e não grava a coluna.
A v1 `/movimentacoes` nunca carregou `reserva_id`. Testes: `reservaIdSoEmSaida` (vermelho antes: v2 ENTRADA/AJUSTE/
DEVOLUCAO, manual e `/transferencias` davam 201) e, na Fase 5, `travaRevisaoFase5` *[91 F5 RN-11 todos os tipos]* — o
laço por **todo** tipo de `TIPOS_MOVIMENTO` fora de `TIPOS_SAIDA` (menos `RESERVA`/`LIBERACAO_RESERVA`/`ESTORNO`) recusa e
nenhuma saída recebe a mensagem (`d98b73c9`).

**O alerta de estoque mínimo roda depois de soltar a trava por material** (`14cf6df7`, F3, B429). O motor aguardava
`verificarAlertaPorMaterialId` (e o `sendMail` dele) ao fim de cada movimento; desde a Etapa 91 as portas que liberam
material chamam o motor **dentro** da seção da trava, então um SMTP lento segurava a fila inteira do material (SMTP de
3 s → o `/aprovar` concorrente esperava 3032 ms). Agora, dentro de uma seção (`travaPorMaterial.adiarParaDepoisDaSecao`,
um contexto `AsyncLocalStorage` aberto na seção mais de fora), o alerta é empilhado e roda depois do `soltar()`, ainda
aguardado pela requisição; fora de seção, nada muda (síncrono). `alertService`: um alerta de mínimo em envio por material
(o concorrente desiste) e prazos no transporter (conexão 15 s, saudação 15 s, socket 20 s). Teste: `alertaForaDaTrava`
(4 casos, vermelho antes 3/4). **Fora do motor nada mudou na Etapa 91** — as tasks da trava não tocaram
`stockService.js` (medido por `git diff --stat` em cada uma); só a T4 e o F3.

## Etapa 96 (2026-10-09) — o motor grava a quantidade arredondada e não recusa o que existe por ponto flutuante

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa96-motor-quantidade-arredondada.md` (`604b37b1`, Fase 2 `e2a2f2d7`). Range `604b37b1..2d0bbfe9`. Feature 03 com a 05 e a 07. **C176**
resolvido.

**O que estava errado (Fase 0, medido no HEAD `30b7793a`):** o motor gravava `col = col ± ?` cru e comparava `>= ?`
sem folga. Entradas 0,7 + 0,2 + 0,1 gravavam `0.9999999999999999` no material, na linha do endereço e na do lote; daí
a `SAIDA` de 1 (sem origem, com origem, do lote), a `TRANSFERENCIA`, a reserva manual, o desbloqueio e a remessa a
terceiro recusavam o que existia (6/13 portas, sonda 6); três reservas 0,7 + 0,2 + 0,1 deixavam um livre fantasma de
1,1e-16 que aceitava saída de 1e-16. E **com colunas limpas** (sonda 9): físico 0,3 e reservado 0,1 → `SAIDA` 0,2 → 400
*"Saldo insuficiente. Disponível: 0.19999999999999998 PC"* — o disponível é uma diferença, e a diferença de dois números
limpos já sai torta.

**A regra (lida no código, `server/services/almoxarifado/quantidade.js`, importada como `Q`):** `Q.qtd(x)` =
`Number(x.toFixed(6))`, `−0 → 0`, `null`/`''`/booleano/não-finito → `NaN`; `Q.cabe(pedido, disponível)` = `pedido <=
disponível + 1e-9`; `Q.qtdSql(expr)` = `ROUND((expr), 6)`; `Q.FOLGA_SQL` = `- 1e-9`. A porta do motor arredonda a
quantidade **depois** de validar o cru (o que arredonda a 0 cai na recusa de zero de sempre); toda escrita incremental
de quantidade de estoque passa por `Q.qtdSql`, as absolutas por `Q.qtd`, o livro (`saldo_anterior`/`saldo_posterior`,
inclusive o do estorno) por `Q.qtd`; `syncMaterialTotals` grava `ROUND(SUM(…), 6)`; os claims SQL ganham
`Q.FOLGA_SQL` e as checagens em JS `Q.cabe` (18 + 12 = 30 recusas — o plano dizia "17 + 7", **estava errado**,
corrigido na Fase 2). As mensagens mantêm a literal; só o número interpolado sai por `Q.qtd` (B485). `EPS` do motor
é `Q.QTD_FOLGA` (o mesmo 1e-9).

**Entregue:**
- [x] **T0 — o helper e o disponível arredondado** — `82836975` (B480, B481, B482, B486): `quantidade.js`,
  `disponivelSql` com `ROUND`, `getSaldoDisponivel` por `Q.qtd`. A T0 sozinha destravou a `SAIDA` sem origem, a reserva
  manual e a aprovação no legado (Fase 2, I2).
- [x] **T1 — o motor** — `8bb43f60`: 60 escritas por `Q.qtdSql`, 15 claims + o piso de `ajustarSaldoExistente` com
  folga, a porta arredonda, o estorno de `AJUSTE` com localização (K1 — sem a correção a gravação limpa **criava** um
  gesto preso: *"Não é possível estornar: a localização não comporta a reversão (saldo já consumido)"*), as recusas
  R1–R5, as 7 `SET col = ?` absolutas, o livro do estorno.
- [x] **T2 — os outros escritores das colunas do material** — `290ae5dc`: terceiros, inspeção, recebimento,
  sucateamento e devolução; o `pendente` da remessa arredondado (legado 0,999… deixava a remessa em `RETORNO_PARCIAL`
  para sempre).
- [x] **T4 — o legado** — `5b5abba7`: `quantidadeLegado.js` (`listarTortos`, `normalizar`) e
  `server/scripts/normalizar-quantidades-almoxarifado.js` (sem `--aplicar` só lista; com, normaliza numa transação).
  Consulta **A47**. Nada roda no boot (B483); o livro não é tocado (B484).
- [x] **T5 — integração** — `8f33584f` (`quantidadeArredondadaIntegracao.api.test.js`, I1–I6 + serviço).
- [x] **Fase 5 (revisão adversarial)** — `2adcd51c` (R2: `RESERVADA_MENOS_SQL` zera o reservado que sobra abaixo de
  0,0001 quando o material não tem mais reserva `ATIVA` — três reservas legadas de 1/3 deixavam 0,000001 fantasma e a
  `SAIDA` de 1 recusada; o script recalcula os agregados das fontes onde a invariante valia no cru); `8d7c331d` (R3:
  `getSaldoDisponivel(material, db)` avalia `disponivelSql()` — JS e SQL discordavam no meio exato; mensagens do
  estorno de BLOQUEIO e da inspeção arredondadas); `2d0bbfe9` (a do estorno de ENTRADA de lote); `983f006c` (testes:
  as 7 guardas de folga, a varredura da RN-01 reescrita em `server/tests/helpers/varreduraQuantidade.js` — arquivo
  inteiro, multilinha, colunas de `COLUNAS_LEGADO`, 11 formas cruas como controle positivo; o reservado arredondado).
  `e25454b5` (R1) está na feature 05.

**Spec que estava errada, dita à vista:** a "Fórmula de disponibilidade" acima não dizia nada sobre precisão — e o
disponível calculado como diferença de colunas limpas recusava o que existia; a nota da Etapa 96 está lá. O item
"Saldo anterior/posterior corretos e sequenciais" da tabela de regras valia só em inteiro: em decimal o livro gravava
`0.8999999999999999` / `0.9999999999999999` (sonda 8); desde `8bb43f60` grava arredondado e o I1–I6 da T5 prendem o
livro encadeado sem resíduo.

**Fica de fora (declarado, com o porquê):**
- ~~**A saída avulsa que leva a caixa sem reserva** (B466 iv) — o motor não conhece caixa; **Etapa 97**.~~
  *(resolvido na Etapa 97 — e eram 17 portas, não só a saída; ver a seção "Etapa 97" abaixo. Fica fora só o `AJUSTE`
  com localização de ida, B495/C186.)*
- **O livro histórico** não é reescrito (B484) — é rastro.
- **Os 19 remendos de leitura** (`Math.round(…*1e6)/1e6`, `toFixed(6)`) ficam (B487) — redundantes, não errados.
- **Precisão por unidade de medida** (B481) — 1e-6 para tudo.
- **A tela** (`step="1"` em Movimentações/Requisição/separação/entrega, C181; formatador, B488).
- **O legado no meio exato** (ex.: 0,0010995): a `SAIDA` de 0,0011 passa e grava físico −0,000001; a reserva de 0,0011
  continua impossível de consumir pela `SAIDA` com `reserva_id` (como antes). O script cura. Nenhuma folga corrige sem
  aceitar estoque que não existe.
- **O físico legado torto** fica torto até o primeiro gesto que o grava (bloquear, remessa e retorno não gravam o
  físico); não prende gesto.
- **Legado só na coluna do material** (sem linha de saldo): a saída cria a linha "sem localização" −1 — comportamento da
  Etapa 51, medido igual com estoque limpo na T5.

**Testes:** `quantidadeArredondada.api.test.js` (55), `quantidadeArredondadaServicos` (19),
`quantidadeArredondadaRequisicao` (17), `quantidadeLegado` (16), `quantidadeArredondadaIntegracao` (7) — contagem
por `grep -c "await test("`. Mudados com "mudado na Etapa 96": `filaTravaIntegracao`, `filaLiberacaoAprovacaoCorrida`,
`encaminhamentoExecucao` (tinha virado vazio), `relatoriosIndicadoresSpec27`, `separacaoTetoFisicoIntegracao`.
`test:api` 336/336 (4104 ✓) no `2d0bbfe9`.

## Etapa 97 (2026-10-09) — as portas avulsas do motor não levam o material separado na caixa de uma requisição

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa97-portas-avulsas-respeitam-a-caixa.md` (Fases 0 e 1
`eb7cd9d8`, Fase 2 `4a9cf5c1`). Range `eb7cd9d8..3fc39310`. Feature 03 com a 05, a 07, a 09, a 12, a 14, a 15 e a 17.
Fecha a B466 (iv) / D (95) / D (96).

**O que estava errado (Fase 0, medido no HEAD `b15640f3`):** montagem — material com físico 4, requisição A aprovada
sem reserva, separada 4 (*Em Separação*, caixa sem reserva 4, reservado 0). Qualquer porta avulsa levava os 4 (201/200)
e A ficava presa: entregar → 400 *"⟨material⟩: não é possível entregar 4 PC. Máximo: 0 (pendente: 4, disponível:
0)"*. **17 de 17 portas** erradas — `SAIDA` v1 e v2, `SAIDA_PRODUCAO` emergencial, `AJUSTE_NEGATIVO`, `PERDA`, `AJUSTE`
sem localização (para menos), conferência de inventário, remessa a terceiro, bloqueio avulso, reserva manual, estorno
de entrada, sucateamento até a baixa, e (achados da Fase 2, B-2) os estornos do `AJUSTE` sem e com localização e do
`DESBLOQUEIO` avulso; controles 4/4 certos (reserva que cobre a caixa, consumo e liberação de reserva manual,
transferência). O plano da 96 dizia "9 de 9 portas" — **estava errado**: eram 17. Lacuna vizinha, sem caixa: o
`BLOQUEIO` do motor não tinha guarda nenhuma (bloquear 10 com físico 4 → 200, P6). A corrida porta avulsa × separação
existia (gancho determinístico: solto 10/10 errado; sob a trava 0/10).

**A régua (lida do código):** *caixa sem reserva* de um material = soma, pelos itens de requisição ativa num status de
`STATUS_COM_CAIXA` (Aprovado, Aguardando estoque, Aguardando compra, Parcialmente/Totalmente reservada, Em separação,
Parcialmente atendida, Pronta para retirada, Aguardando aprovação de valor), de `max(0, separado − entregue − reserva
ATIVA da requisição para o item)`. *Livre de caixa* = disponível do motor (físico − reservado − bloqueado − em inspeção
− em terceiros) − caixa sem reserva, arredondado a 6 casas (`caixaSql.livreDeCaixaSql`). O `disponivelSql` e o
`getSaldoDisponivel` **não mudam** — o disponível mostrado nas telas é o de sempre (B491, C187).

**Entregue:**
- [x] **T0 — o módulo e a trava** — `9ace72b2` (B491, B494): `server/services/almoxarifado/caixaSql.js`
  (`caixaSemReservaSql` movido do `requisitionService`, que o re-exporta; `livreDeCaixaSql`, `lerCaixa`, `sufixoCaixa`;
  nenhum `require` de `stockService`/`requisitionService` — sem ciclo) e `travaPorMaterial.naTravaDoMaterial`: testa
  `secao.materiais.has(m)` **antes** de `secao.ativa`, e `segurarTrava` tira o material do `Set` no `finally`. A B494
  do plano decidia "fora de seção" por `secao.ativa` — **estava errado** (Fase 2, B-1): o fluxo nascido dentro de uma
  seção que chama o motor depois de a mãe fechar pedia a trava que ele mesmo segurava e ficava preso para sempre.
- [x] **T1 — o motor** — `65dc74b2` (B491–B494, B496, B498): `registrarMovimentacao` = `naTravaDoMaterial(corpo)` (o
  corpo é `registrarMovimentacaoSemTrava`, exportado só para dois testes de corrida do claim); `criarReserva` também
  sob a trava. Recusam pelo livre de caixa: a saída comum (pré-checagem e claim, todos os `TIPOS_SAIDA` que tiram do
  disponível, v1/v2), `REMESSA_TERCEIRO`, o `BLOQUEIO` com `{ bloqueioAvulso: true }` (guarda nova: bloqueável =
  físico − bloqueado − em inspeção − em terceiros − caixa, **sem contar o reservado** — Fase 2, I-5), a reserva manual
  (sem `opcoes.requisicao_id`), o estorno de entrada, o `AJUSTE`/`AJUSTE_INVENTARIO` sem localização
  (`motivoRecusaAjustePorRetencao(material, novoTotal, caixa)`, continua pura: a caixa entra no retido e nas partes como
  *"separada na caixa de requisição: ⟨c⟩"*), o estorno do `AJUSTE` (sem e com localização, quando reduz o total) e o
  estorno do `DESBLOQUEIO` (claim pelo livre de caixa — mais estrito que o bloqueio avulso: conta o reservado). Ficam na
  régua de hoje, pela marca do 4º argumento (nunca do body): a entrega (`requisicaoDaEntrega`), as reservas de
  requisição (`requisicao_id` — aprovação, chegada, recriação no estorno), a perna `SUCATA` da devolução
  (`parDaDevolucao`), o estorno de entrada como compensação do retalho/transformação (`compensacao: true`); e, como
  sempre fora da régua, o consumo de reserva, a baixa de terceiro e do bloqueado, a transferência, o `BLOQUEIO` interno
  da devolução para quarentena e o `AJUSTE` **com** localização de ida (B495).
- [x] **T2 — as portas fora do motor** — `9dbf11c0` (a feature 09, 14, 15 e 17 detalham): o bloqueio avulso passa a
  opção; a remessa e o sucateamento pré-checam pelo livre de caixa; o inventário lê a caixa na pré-validação e a
  conclusão inteira roda em `comLockDosMateriais`.
- [x] **T3 — integração** — `3046eb4a` (`portasAvulsasCaixaIntegracao.api.test.js`).
- [x] **Fase 5 (revisão adversarial, 2 revisores, executando)** — `3251b014` (**regressão da própria 97**: no legado,
  caixa 4 sobre físico 0, o `AJUSTE` 0→2 recusava e a conferência que contava 2 travava o inventário inteiro; agora a
  caixa entra no retido **só quando o ajuste reduz o total** — `caixaParaGuardaDoAjuste`; as retenções de sempre
  continuam nos dois sentidos, RN-06 da Etapa 10, B499); `3810f79a` (as duas pernas da devolução sob uma trava — feature
  12, B500); `c427bf6d` (compare-and-set da conclusão da conferência — feature 17, B501, C191); `3fc39310` (testes que
  faltavam: as travas próprias das portas não-`SAIDA`, o claim da saída sem a trava, o filtro do `lerCaixa`, a trava do
  inventário). Travas sem deadlock nem trava presa (30 rodadas com laço fora de ordem, `comLockDosMateriais` com o motor
  dentro, seções cruzadas, exceção, fluxo vazado; inventários concorrentes 0/10); as marcas (`requisicaoDaEntrega`,
  `bloqueioAvulso`, `parDaDevolucao`, `compensacao`) não são forjáveis pelo body.

**As literais** (S = sufixo, só quando o material tem caixa sem reserva; sem caixa a recusa é byte a byte a de antes —
B493): S = *" — ⟨c⟩ ⟨un⟩ estão separados para a requisição ⟨número⟩ e só saem pela entrega (material perdido da caixa:
~~entregue o que existe e encerre a requisição~~ *(superado na Etapa 102, B701: encerrar com material na caixa passou a ser recusado — devolva à prateleira e encerre)*, ou peça ao administrador do almoxarifado para excluí-la)"* (duas ou três
requisições: *"as requisições ⟨n1⟩, ⟨n2⟩ e ⟨n3⟩"*; quatro ou mais: *"… e mais N"*). **M1** saída comum *"Saldo
insuficiente. Disponível: ⟨n⟩ ⟨un⟩"* + S (n = `max(0, livre de caixa)`); **M2** remessa no motor *"Saldo disponível
insuficiente para enviar ao terceiro: ⟨n⟩ ⟨un⟩"* + S; **M3** reserva manual *"Saldo disponível insuficiente: ⟨n⟩"* + S;
**M4** (nova) bloqueio avulso *"Saldo disponível insuficiente para bloquear: ⟨n⟩ ⟨un⟩"* + S; **M5** estorno de entrada
= a de antes + S; **M6** ajuste sem localização = a da guarda de retenção com a parte *"separada na caixa de requisição:
⟨c⟩"* (sem S); **M8** estorno do `AJUSTE` = *"Não é possível estornar: "* + M6; **M9** *"Não é possível estornar o
desbloqueio: saldo disponível insuficiente para bloquear de novo: ⟨n⟩ ⟨un⟩"* + S.

**Spec/plano que estava errado, dito à vista:** (1) o contrato provável da 96 — *"a entrega exclui só a caixa da
própria requisição"* — prenderia a entrega que hoje sai (sonda s5: caixas 8 sobre físico 4, a entrega de A daria livre
0); decidido B492; (2) *"9 de 9 portas"* — eram 17; (3) a B498 original dizia *"com a flag a entrega também sai"* —
**errado**, `maxEntregar` não honra `permite_saldo_negativo`; a B498 foi **invertida** (a caixa vale com a flag);
(4) a B494 por `secao.ativa` (B-1, acima); (5) a I-4 do plano dizia que a perna `SUCATA` da devolução podia ficar na
régua de hoje porque *"o par soma zero"* — só vale sem concorrência (Fase 5, achado 2; ver a feature 12).

**Custo medido (Fase 5):** mil `SAIDA` com 300 caixas: 1,2 s → 1,6 s; 200 `AJUSTE`: 0,26 s → 1,2 s (julgado aceitável na
revisão).

**Fica de fora (declarado, com o porquê):**
- **O `AJUSTE` com localização de ida** (B495, C186) — o total novo só existe depois do `syncMaterialTotals` (D1/D7 da
  Etapa 10) e `ajusteRetencao.api.test.js` prende que a contagem por endereço passa; o **estorno** dele entra.
  *(Etapa 104, `660ae114`: continua sem recusa, mas o motor devolve `aviso_caixa` quando o disponível depois do ajuste
  ficou abaixo da caixa sem reserva — `caixaSql.avisoCaixaDoAjuste`, lido depois do livro, dentro da trava, em
  `try/catch` (B704–B706). A frase "prende que a contagem passa" é verdade; o **porquê** que o teste prende é um corte de
  escopo (D7 da Etapa 10), não "a contagem é a verdade física" — essa é a decisão do cliente do round 3 da Etapa 6.)*
- **O gesto "devolver da caixa à prateleira"** (B497) — rota, estado e permissão novos; candidato da Etapa 98. O caso
  legítimo (material perdido na caixa) sai sem gesto novo: ~~entregar o que existe e encerrar~~ *(superado na Etapa 102, B701: encerrar com material na caixa passou a ser recusado — devolva à prateleira e encerre)*, ou o administrador excluir.
- **A tela mostrar a caixa no disponível** (C187) — o 400 é que explica.
- **Destravar sozinho o legado** já preso (C188) — a consulta **A48** acha.
- **Caixa por endereço/almoxarifado** — saldo global é intencional (`CLAUDE.md`).
- **As compensações do retalho/transformação** (`compensacao: true`) só levariam a caixa depois de falha no meio +
  separação concorrente (declarado).
- **`maxEntregar` não honra `permite_saldo_negativo`** (como antes).
- **Bloquear o reservado já separado** prende a entrega sem nomear o bloqueio (**C190**, aberto — ver a feature 09).
- **Travas em memória, um processo** (C132).

**Testes:** `server/tests/api/portasAvulsasCaixa.api.test.js` (46: `[97 RN-00]` a `[97 RN-09]`, `[97 I-3]`, `[97 I-4]`,
`[97 T2]`, `[97 F5-1]`, `[97 F5-2]`, `[97 F5-3]`, `[97 F5-B]`) e `portasAvulsasCaixaIntegracao.api.test.js` (10 chamadas
`test()`, 13 ✓ — o `[97 F5-A]` roda uma vez por porta: reserva manual, estorno de entrada, estorno do `AJUSTE`, estorno
do `DESBLOQUEIO`; `[97 T3]`, `[97 T3 C1..C4]`). Os do motor, em especial: *"[97 RN-01] saida comum pelo servico, em laco
de tipos (…)"*, *"[97 RN-01] (Fase 2, B-2) estorno do AJUSTE 0->4 SEM localizacao: 400 M8; A entrega 4"*, *"[97 RN-01]
(Fase 2, B-2) estorno do DESBLOQUEIO avulso (…): 400 M9; A entrega 4"*, *"[97 RN-03] s5: caixas 8 sobre fisico 4
(legado): A entrega a propria caixa -> 200 (…)"*, *"[97 RN-04] sem caixa, toda recusa e byte a byte a de hoje (…)"*,
*"[97 RN-05] pelo servico, com o gancho da s4b (…) — 0/10 com separado > fisico"*, *"[97 RN-07] (Fase 2, I-1)
permite_saldo_negativo: a caixa vale com a flag (…)"*, *"[97 F5-B] o claim da SAIDA tem a guarda da caixa (…)"*,
*"[97 F5-1] legado (caixa 4 > fisico 0): o ajuste PARA CIMA nao e recusado pela caixa (…)"*, *"[97 I-3] (Fase 2) duas
SAIDAs concorrentes pelo motor travado SERIALIZAM (…)"*. Editados de forma declarada (Fase 2, I-2/I-3):
`separacaoTetoFisico` P4 RN-01 e P4 RN-03 e `separacaoTetoFisicoIntegracao` T4 I4 (montagem pelo escritor de legado,
*"mudado na Etapa 97"*, asserções iguais); `confirmacaoLeituraLocalizacao` *"Fase 5: duas saidas CONCORRENTES"* e
`saidaPorLocalizacao` *"(12)"* chamam `registrarMovimentacaoSemTrava` para continuarem provando o claim. `test:api`
338/338 (4163 ✓) no fechamento.

## Etapa 117 (2026-10-16) — o livro e o desfazer do estorno de saída sob a trava; a entrada da devolução para sucata

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa117-devolucao-viva-e-livro-do-estorno-na-trava.md`. Feature 03
com a 12. *(Esta spec não registrou a Etapa 116 — o ramo de saída do estorno passou a rodar inteiro sob `naTravaDoMaterial`
ali, com o controle de série relido no começo, e o estorno de saída com devolução viva passou a ser recusado (B756): está na
spec 12 e na 01. Fica dito aqui.)*

- [x] **O `INSERT` da linha `ESTORNO`, o `movimento_estorno_id` e o desfazer rodam dentro da seção do ramo de saída (C235,
  B762)** — `6aa8fc7f`. Antes rodavam depois de soltar: com o livro falhando, uma Saída do mesmo material cabia entre o crédito e o
  desfazer (físico −2). O `try` cobre a seção inteira (livro, linha de saldo, séries); o desfazer é uma função idempotente
  (`desfazerEfeitosDoEstorno`, zera os rastreadores) e o `catch` de fora só desfaz o claim e recria as reservas. O
  `movimento_estorno_id` que falha depois do `INSERT` apaga a linha `ESTORNO` (era órfã). Ramos de entrada: desfazem somando,
  ficam fora (só aumenta o livre). *(**Estava errado** — corrigido na Etapa 118: o ramo de entrada desfaz somando, mas as
  **séries** dele trocavam fora da trava; uma devolução avulsa das mesmas séries no meio deixava físico 4 com 2 séries — a C243,
  que a própria 117 declarou. Desde a 118 o ramo de entrada também roda inteiro sob a trava.)*
- [x] **`ENTRADA_DEVOLUCAO` de devolução para SUCATA com a perna `SUCATA` de pé → 400 (C237, B760)** — `00bfee8b`; guarda e
  condição no claim. Identidade da entrada e da perna: a primeira da referência `DEV-<id>`, do mesmo material.
- [x] **Com série, o estorno da entrada de devolução que citou a saída devolve as séries a `ENTREGUE` com o vínculo à saída**
  (`seriesService.reverterEntrada(…, { saidaId })`; o desfazer restaura o vínculo) — `00bfee8b` (B763).
- [x] ~~**Fora:** o estorno de `BLOQUEIO`, `DESBLOQUEIO`, `AJUSTE` e `TRANSFERENCIA` não desfaz o efeito se o livro falhar
  (medido para os dois primeiros: bloqueado 2 → 0, físico 7 → 5, com `cancelado = 0`) — **C238**, candidata da 118.~~ Entregue na
  Etapa 118 (`ad75feda`) — ver abaixo. *(O "físico 7 → 5" do AJUSTE estava medido sem localização; com localização, o estorno
  seguinte dobrava — 7 → 5 → 3 —, e o DESBLOQUEIO também dobrava — 2 → 4. Medido na Fase 0 da 118.)*

Testes: `estornoLivroNaTrava.api.test.js` (9), `devolucaoViva.api.test.js` (27), `devolucaoVivaIntegracao.api.test.js` (3).
Continua 🟢.

## Etapa 118 (2026-10-16) — o estorno que falha no meio desfaz tudo, em todos os ramos, sob a trava

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa118-estorno-que-falha-desfaz-tudo.md`. Design:
`docs/superpowers/specs/2026-10-16-almoxarifado-etapa118-estorno-que-falha-desfaz-tudo-design.md`.

- [x] **Uma seção `naTravaDoMaterial` do efeito ao livro em TODOS os ramos de `cancelarMovimentacao`** (B770; C243) — `ad75feda`.
  O `try` da seção chama `desfazerEfeitosDoEstorno` e `desfazerClaim` antes de soltar; o `catch` de fora repete o que faltou
  (idempotente) e recria as reservas da chegada (fora: o recálculo pega a mesma trava). As seções internas de antes (débito da
  entrada, ramo de saída, AJUSTE, claim do DESBLOQUEIO) viraram a de fora.
- [x] **Rastreadores dos ramos sem desfazer (C238, B769)** — `ad75feda`: `compensarBloqueada` (BLOQUEIO `+q`, DESBLOQUEIO `−q`);
  `compensarLinhasPorId` (TRANSFERÊNCIA, destino e origem, consumido linha a linha); AJUSTE com localização: `compensarLinha` e o
  total por **delta** lido antes do `syncMaterialTotals` (Fase 2, achado 2 — re-sincronizar pela soma mudaria o físico de
  material cujo total não batia com as linhas); AJUSTE sem localização: o total por delta (lido antes do SET) e
  `compensarSyncLocalizacaoPadrao`. A devolução manual da linha na recusa *"o saldo já foi consumido"* saiu (o desfazer faz).
- [x] **As séries como acumulador (C245)** — `ad75feda`: `reverterSaida`/`reverterEntrada` recebem `{ afetadas }` (o rastreador do
  chamador); `desfazerReverterSaida`/`desfazerReverterEntrada` consomem a lista (sem auditoria `COMPENSACAO` em dobro).
- [x] **`claimSaldoSemLote` com acumulador** (Fase 5, revisor 1, I-3) — `50aeb457`: a linha já debitada entra no desfazer quando a
  seguinte falha (estorno de entrada e saída sem lote). *Fora:* `claimSaldoDoLote`, a mesma forma na saída com lote — medida no fechamento: físico 6 com os endereços em 0 e 3
  (**C249**). *(Entregue na Etapa 119, `df037855` — ver abaixo.)*
- [x] **As guardas de série de novo dentro da seção** (Fase 5, revisores 1 e 2; B773) — `50aeb457`: a da entrada (séries presentes) e
  a da saída (séries que reentraram), com as literais de sempre, antes de qualquer efeito. Fora da trava, um bloqueio de série ou
  uma Entrada com o número da série entre a guarda e a seção fazia o estorno pular a série e responder 200.
- [x] **O claim desfeito uma vez só** (Fase 5, revisor 2 — regressão do desfazer de dentro da seção) — `50aeb457`: `claimDesfeito`;
  o `UPDATE` incondicional do `catch` de fora apagava o claim de um segundo estorno que entrasse entre os dois.
- [x] **`seriesService.mudarStatusSerie` sob a trava do material** (Fase 2, achado 1; B771) — `ad75feda`. Dois bloqueios
  simultâneos: o segundo é 400 *"transicao invalida: BLOQUEADA -> BLOQUEADA"* (era 409).
- [ ] **Fora (declarado):** o claim preso por falha dupla ou queda do processo (**C246**, **A66**); a falha dupla do vínculo e da
  limpeza da linha `ESTORNO` (**C247**, A66); a auditoria `CANCELAMENTO` que falha depois do estorno concluído responde erro
  (**C248** — *entregue na Etapa 119, `5c661a56`*). Os três anteriores à etapa e só com falha de banco — a transação de verdade vem com o Postgres.

Testes: `estornoQueFalhaDesfaz.api.test.js` (28), `estornoQueFalhaIntegracao.api.test.js` (4); `serieRotas.api.test.js` ajustado
(409 → 400). Continua 🟢.

## Etapa 119 (2026-10-16) — o que já valeu não se perde nem responde erro

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa119-o-que-ja-valeu-nao-se-perde.md`. Design:
`docs/superpowers/specs/2026-10-16-almoxarifado-etapa119-o-que-ja-valeu-nao-se-perde-design.md`.

- [x] **`claimSaldoDoLote(…, { aplicados })` — o rastreador do chamador (C249)** — `df037855`. Cada linha do lote entra nele logo
  depois do seu débito; no `ok: false` o desfazer **consome** o rastreador (sem crédito em dobro no catch amplo; com o crédito
  falhando no meio, o catch amplo credita o que falta). Único chamador: `registrarMovimentacaoSemTrava`, que passa
  `saldoLinhasSaidaParaReverter`. Vale para a entrega de requisição com lote (mesmo motor; medido na Fase 2: 500, físico 6, A 0, B 3).
- [x] **A auditoria `CANCELAMENTO` não-fatal (C248, B775)** — `5c661a56`: `try` + `console.warn`; o estorno concluído responde 200 e
  o resto (pedido de compra, recálculo, alerta, aviso) roda.
- [x] **A série reativada guarda a entrada anterior (C242, B776)** — `c098535c`: tabela `series_entrada_anterior_almoxarifado`
  (chave série + entrada que reativou), gravada no vínculo série → entrada depois do livro (não-fatal); `reverterEntrada` com
  `saidaId` devolve a série a ela (`COALESCE` — sem a linha, como antes); `desfazerReverterEntrada` restaura a entrada. A Fase 2
  trocou a coluna única na série pela tabela (duas devoluções encadeadas sobrescreviam a coluna).
- [ ] **Fora (declarado):** a auditoria depois do `INSERT` do livro em `registrarMovimentacao` continua fatal — 500 com o lançamento
  gravado (**C250**, medido; o comentário do motor a declara congelada); as séries reativadas antes da etapa (**A67**); o estorno de
  saída com lote continua devolvendo tudo na linha da chave (spec 10).

- [x] **(Fase 5) O desfazer local do claim de série consome o rastreador** (r1 e r2; anterior à etapa) — `f37cef55`: com o 2º crédito
  falhando, o catch amplo creditava de novo a linha já devolvida (com e sem lote). **RN-10.**
- [x] **(Fase 5) A entrada anterior `NULL` volta a `NULL`** (`CASE WHEN EXISTS`, r1) — `f37cef55` (**RN-09**); a gravação da tabela
  não-fatal provada (**RN-11**, r3); o `linhas` do retorno de `claimSaldoDoLote` removido (sem leitor).
- [ ] **Fora (declarado, Fase 5):** o catch amplo que falha no meio do próprio desfazer (duas falhas seguidas) não devolve o físico —
  anterior à etapa (**D (119)**).

Testes: `oQueJaValeuNaoSePerde.api.test.js` (13), `oQueJaValeuIntegracao.api.test.js` (2). Continua 🟢.

## Etapa 120 (2026-10-16) — o lançamento que já valeu e a série que já voltou

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa120-o-lancamento-que-valeu-e-a-serie-que-voltou.md`. Design:
`docs/superpowers/specs/2026-10-16-almoxarifado-etapa120-o-lancamento-que-valeu-e-a-serie-que-voltou-design.md`.

*(**Correção à vista:** o "Fora (declarado)" da Etapa 119, acima, dizia que a auditoria depois do `INSERT` do livro "continua
fatal — o comentário do motor a declara congelada". O comentário (da Etapa 25) **estava errado como regra**: a Etapa 25 só não
quis decidir, e a medição da 120 mostrou que a exceção não protegia nenhum chamador — todos a liam como "nada aconteceu" com o
lançamento feito. Ficou fatal até a 120, não por desenho.)*

- [x] **A auditoria do lançamento não-fatal (C250, B778)** — `2e05c2ee`: `try` + `console.warn` (*"[almoxarifado] auditoria do
  lancamento falhou (movimentacao ⟨id⟩): ⟨msg⟩"*) em volta do `registrarAuditoria` do fim de `registrarMovimentacaoSemTrava`. A
  falha **antes** do livro continua erro sem nada gravado (o catch amplo). Medido antes (Fase 0, 30 chamadores lidos): a entrega
  baixava duas vezes, a devolução virava `ESTADO_PARCIAL`, o retalho estornava a baixa e deixava a entrada órfã, o Saldo Inicial
  apagava o material com a Entrada no livro. O que se perde: a linha na tela de Auditoria (livro e extrato continuam).
- [x] **A reativação guarda a saída de onde a série saiu (C234, B779)** — `aa0b83e2`: `series_entrada_anterior_almoxarifado.saida_anterior_id`
  (no `CREATE` e por `safeAlter`), gravada no mesmo `INSERT OR IGNORE` da 119 (não-fatal); `recusaDoEstornoDeSaidaSemSerie` sem
  série vinculada lê a coluna e recusa com `MSG_SERIES_REENTRARAM` — fora e sob a trava (a mesma função).
- [x] **A exclusão da requisição lê a mesma coluna (C251, B780; Fase 2)** — `051094a3` (ver spec 04).
- [x] **Integração** — `54fb26a3`: `lancamentoQueValeuIntegracao.api.test.js` (cadastro com saldo, entrega → devolução → estorno,
  séries de volta → estorno pela rota e pelo serviço → exclusão).
- [ ] **Fora (declarado):** a reativação antes da etapa não tem a coluna (**A68**); a Entrada de volta estornada com a série desligada
  faz a saída recusar (RN-08b — a C225; caminho: Ajuste); as outras auditorias fatais depois do fato, fora do motor (**C252**).

- [x] **(Fase 5) A exclusão sob a trava do material (r2, B781)** — `969914b0` (spec 04); **4 sabotagens sem prova viraram teste** (r3): a recusa antes do claim, o `safeAlter` no banco da 119 (RN-07b), a devolução desfeita na exclusão (RN-16, RN-16b).
- [ ] **Fora (declarado, Fase 5):** a devolução citando a saída cujas séries voltaram, com a série desligada (**C253**, spec 12).

Testes: `lancamentoQueValeu.api.test.js` (7), `serieQueVoltou.api.test.js` (7), `exclusaoSerieQueVoltou.api.test.js` (7),
`lancamentoQueValeuIntegracao.api.test.js` (3). Continua 🟢.

## Etapa 128 (2026-10-16) — a contagem por endereço que deixa o disponível negativo avisa (C209)

Plano: `docs/superpowers/plans/2026-10-16-almoxarifado-etapa128-o-tempo-do-recebimento-e-o-aviso-da-retencao.md`.

- [x] **`aviso_retencao` na resposta do `AJUSTE` com localização** — `e62dc05f`: quando o disponível depois dele fica negativo e há
  retenção (reservada, bloqueada, em inspeção, em terceiros). Aditivo, como o `aviso_caixa` (Etapa 104); lido depois do livro, dentro
  da trava do material, em `try/catch` (a leitura que falha não derruba o ajuste — RN-19, testado na Fase 5). B826.
- [x] **Uma fórmula só** — `partesDaRetencao` extraída de `motivoRecusaAjustePorRetencao` (a literal da recusa do ajuste sem
  localização fica byte a byte — RN-17); `avisoRetencaoDoAjuste` pura; `caixaSql.lerCaixaComReserva` (o separado não entregue menos a
  caixa sem reserva).
- [x] **A ação de cada retenção, seguida até o fim** — Fase 2 (I1/I2) e Fase 5 (r1), `37110f59`: com material separado coberto por
  reserva, *devolva-o à prateleira e libere a reserva* (só liberar deixava a requisição travada — medido); bloqueada, *desbloqueie*;
  inspeção, *decida a inspeção (o reprovado fica bloqueado…)*; **em terceiros não é "perdido"** — *refaça a contagem somando-o* (o
  retorno apagaria estoque dos livros, a baixa no terceiro recusa); com `permite_saldo_negativo` (do material ou global), sem o *"nada
  dele sai pela entrega"* (falso nesse caso — B827).
- [x] **Integração** — `ajusteEnderecoRetencaoIntegracao.api.test.js`: rota e serviço; *existe* (o Gestor estorna, a entrega passa) e
  *se perdeu* (devolver + liberar tira do negativo), o de terceiros recontado, a leitura que falha.
- [x] **A frase da Etapa 104 "o material separado com reserva não avisa (C209)"** e o título do caso `[104 C209]` em
  `ajusteEnderecoCaixa.api.test.js` (*"grava sem aviso (declarado)"*) **deixaram de valer** — o caso continua sem `aviso_caixa` (a régua
  da 104 não mudou) e agora traz `aviso_retencao`; o título foi corrigido à vista.
- [ ] **Fora (declarado):** o aviso só na tela de Movimentações (sem e-mail; a **A76** lista quem já está assim); o ajuste **sem**
  localização continua recusado no mesmo estado (Etapa 10, inalterada).

Testes: `ajusteEnderecoRetencao.api.test.js` (18), `ajusteEnderecoRetencaoIntegracao.api.test.js` (6); tela
`MovimentacoesAvisoRetencao.test.js` (4). Continua 🟢.

## Etapa 156 — a tela de Movimentações com a lista de projetos recusada (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa156-repeticao-listas-recusadas-e-prazo-do-mapa.md` (RN-156.02, C366). Só a tela; o servidor não muda.

**O que estava errado:** a tela de Movimentações trocava a recusa da lista de projetos (o seletor **Projeto** do movimento) por uma lista vazia, calada — a quem perdeu o Comercial, o
Almoxarifado e o Operacional com a tela aberta (o portão das listas, Etapa 154), o seletor só tinha *"—"*, sem dizer por quê.

**Entregue:**

- [x] **O motivo sob o Projeto** — `75e772cf`. Testes: `MovimentacoesAlmoxarifado.test.js` (60). O motor não muda. Continua 🟢.

## Etapa 161 — a lista de Movimentações: o último filtro, o dia e a hora de Brasília (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **RN-161.02 (C396)** — a lista de Movimentações: só a resposta do último pedido mexe na lista (a de um filtro anterior que chega depois, o erro dela e o fim do *carregando* dela são descartados; quem chama com `await` continua recebendo uma promessa que resolve) — `f2a10ffe`.
- [x] **RN-161.06 (C397, B1025, B1026)** — `GET /almoxarifado/movimentacoes?data_inicio&data_fim` compara o dia de Brasília do `created_at` (`DATE(m.created_at, '-180 minutes')`, `services/diaLocal.js`); a lista, o modal de estorno e o Extrato do material mostram a hora de Brasília — `6885caf9`, `db960831`. Nenhuma porta do motor mudou.

## Etapa 254 — o Ajuste sem lote, para baixo, poupa a prateleira separada (C548) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa254-ajuste-poupa-caixa-e-cadastro-a-completar.md`. O status da feature não muda (🟢).

- [x] **RN-254.01 (C548, B1596)** — o drenar do Ajuste/Ajuste de inventário sem localização e **sem lote** tira primeiro a parte de cada
  prateleira que não está separada na caixa viva de uma requisição (`parteGuardadaDeOutrasPorPar`, chave `"<loc>|"`), depois o resto —
  `b5b8c4f1`.
- [x] **RN-254.01 b (Fase 2)** — a linha padrão (a que recebe o resíduo) tem um piso: a parte dela guardada pela caixa, até o que ela tem
  agora; vale também no ramo com lote (Etapa 253) e no estorno do Ajuste com lote — `0db2b143`, testes da Fase 5 `6271cda5`.
- [x] **RN-254.02 / .03** — sem outra peça sem lote, a separada é baixada (o total manda); a guarda de retenção decide se passa; a caixa com
  lote não protege a linha sem lote; sem caixa, a Etapa 51 byte a byte — `b5b8c4f1`, `0db2b143`. **O RN-254.02 do plano trazia um exemplo
  que a guarda de retenção recusa — estava errado; corrigido na Fase 2.**
- [x] **O estorno do Ajuste sem lote devolver à prateleira de onde a baixa saiu** — **feito na Etapa 256** (`84f75167`, seção abaixo). Até a
  254 este item dizia "fora de propósito: não há registro de onde saiu" e o teste `[D (254), documenta]` afirmava *A* 7, *B* 0; desde a 256
  há o registro e o mesmo teste afirma *A* 4, *B* 3.

## Etapa 256 — o estorno do Ajuste devolve às prateleiras de onde a baixa saiu (C549) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa256-estorno-ajuste-devolve-prateleira.md`. O status da feature não muda (🟢).

- [x] **RN-256.01** — o `AJUSTE` sem localização que drenou prateleiras grava cada linha drenada e quanto
  (`ajuste_linhas_drenadas_almoxarifado`), num `INSERT` só, depois do livro, dentro da seção do material; a falha ao gravar não derruba o
  Ajuste (o estorno dele faz o de antes). O `AJUSTE_INVENTARIO` não grava (não estorna) — `84f75167`.
- [x] **RN-256.02 / .03** — o estorno do `AJUSTE` sem localização (com ou sem lote) devolve primeiro a essas linhas, na ordem da drenagem,
  limitado ao que iria a mais para a linha padrão (resíduo − max(0, o que ela tem)); o resto, na padrão — `84f75167`.
- [x] **RN-256.04** — linha que é hoje a padrão, ou que não existe mais: pulada; Ajuste antigo (sem registro): como antes — `84f75167`.
- [x] **RN-256.05** — o desfazer (livro do estorno falhando) tira a devolução antes de voltar o total e re-sincronizar (`compensarLinhasClaim`)
  — `84f75167` (testes da Fase 5: `a930c7be`).
- [x] **O SET absoluto do total no estorno sem localização** (dois Ajustes estornados fora de ordem dão o total do primeiro) — anterior, fora
  desta etapa (Fase 2, ruído). **Resolvido na Etapa 258** (`8f0ce1f5`): o estorno vai pela diferença (RN-258.01). Com isso a devolução
  "parcial" da RN-256.03 com movimento no meio deixa de existir: ela era o total errado; os cenários do `estornoAjusteDevolvePrateleira`
  viraram (total 11, A 5, B 3, P 3).

## Etapa 257 — o estorno da Saída devolve às prateleiras de onde a baixa saiu (C544) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa257-estorno-saida-devolve-prateleira.md`. O status da feature não muda (🟢).

- [x] **RN-257.01** — toda saída (`TIPOS_SAIDA`) gravada pelo motor grava as linhas baixadas (o rastreador `saldoLinhasSaidaParaReverter`)
  na tabela da 256, num `INSERT` só, depois do livro, dentro da seção do material; a falha ao gravar não derruba a saída — `9fda71f7`.
- [x] **RN-257.02** — o estorno da saída com registro devolve a cada linha, pelo id (somadas as repetidas, na ordem do claim), o que saiu
  dela, sem limite nem guarda; inclui a linha do resto negativa (material que permite negativo) — `9fda71f7`.
- [x] **RN-257.03** — linha que não existe mais ou de outro lote: pulada, a parte dela pelo caminho de antes; a devolução nunca passa da
  quantidade da saída; saída antiga (sem registro): como antes — `9fda71f7`.
- [x] **RN-257.04** — a prateleira bloqueada recebe de volta (B1604) — `9fda71f7`.
- [x] **RN-257.05** — o desfazer (livro do estorno, séries ou a 2ª devolução falhando) tira as devoluções antes do total (`compensarLinhasClaim`)
  — `9fda71f7` (testes da Fase 5: `d259dcc0`).
- [x] **C550** (achado da Fase 2, `9476a64b`): o estorno do `AJUSTE` sem localização fora de ordem — o `SET` absoluto volta o total errado e,
  depois do estorno de uma Saída mais antiga, pode deixar a padrão negativa. **Resolvido na Etapa 258** (`8f0ce1f5`).
- [x] **A exclusão da requisição** credita por uma ENTRADA própria numa posição só (a origem da entrega, se aceita, ou a padrão) — não passa
  pelo estorno do livro e não lê o registro (a saída da entrega não se estorna pelo livro). Fora desta etapa (D (257)). **Resolvido na Etapa
  259** (`e1f4dc82`, Fase 2 `8b5de9df`): a exclusão lê o registro e credita uma ENTRADA por linha baixada — ver
  [04-requisicoes](../04-requisicoes/README.md), seção "Etapa 259".
- [ ] **C545** (a baixa da peça com série não segue a prateleira da série) — continua; o estorno devolve às linhas que a saída baixou.

Teste: `estornoSaidaDevolvePrateleira.api.test.js` (22). O `saidaLotePrateleiraDoLote` (RN-239.01) afirmava o estorno na padrão e virou a prova.

## Etapa 258 — o estorno do Ajuste sem localização desfaz a diferença (C550) (2026-11-20)

Plano: `docs/superpowers/plans/2026-11-20-almoxarifado-etapa258-estorno-ajuste-fora-de-ordem.md`. O status da feature não muda (🟢).

**Esta spec dizia, desde a Etapa 51 (e o código, "AJUSTE sem localização — comportamento original: SET absoluto do total"), que o estorno do
`AJUSTE` sem localização "volta o total ao de antes" (`saldo_anterior`); estava errado como regra: com qualquer movimento do material depois
do Ajuste o total gravado apagava esse movimento** (C550). O certo, desde a 258: o estorno desfaz a diferença que o Ajuste aplicou.

- [x] **RN-258.01** — novo total = atual − (`saldo_posterior` − `saldo_anterior`); sem movimento depois, o `saldo_anterior`; livro legado sem
  `saldo_posterior`: o SET de antes; o livro do estorno grava o novo total — `8f0ce1f5`.
- [x] **RN-258.02** — novo total negativo em material sem negativo (nem a configuração global): 400 *"Não é possível estornar: o saldo já foi
  consumido (o estorno deixaria o material negativo)"* antes de qualquer efeito — `8f0ce1f5`.
- [x] **RN-258.03** — as guardas de retenção/caixa e do lote usam o novo total — `8f0ce1f5`.
- [x] **RN-258.04** — sem lote, o estorno drena as outras posições sem lote antes de negativar a padrão (`drenar: true`; antes só com lote) —
  `8f0ce1f5`.
- [x] **RN-258.05** — o desfazer (livro falhando) volta o total, as devolvidas e as drenadas — `8f0ce1f5`.
- [x] **RN-258.06** — o Ajuste com localização, o `AJUSTE_INVENTARIO` e o Ajuste de ida não mudam — `8f0ce1f5`.
- [x] **RN-258.03 (Fase 2, achado 1)** — a guarda de retenção/caixa vale no total negativo do material que permite negativo (antes saía
  cedo e o estorno deixava −2 com 5 bloqueados); os dois ramos — `3dc41e84`.
- [x] **RN-258.07 (Fase 2, achado 3; B1606; Fase 5, achados 1 e 4)** — `AJUSTE` sem localização, `AJUSTE` com localização na padrão ou numa
  posição do registro de drenadas deste ajuste, ou `AJUSTE_INVENTARIO`, vivo, do material, com id maior: recusa
  *"Não é possível estornar: há um ajuste deste material feito depois deste (movimentação #⟨id⟩) — a contagem mais recente vale.
  Estorne primeiro o ajuste mais recente ou faça um novo ajuste."* (`3dc41e84`; a posição padrão e as drenadas na revisão final, `1663f022`); com o
  inventário, *"Não é possível estornar: há uma conferência de inventário deste material feita depois deste ajuste (movimentação #⟨id⟩) — a
  contagem mais recente vale. Faça um novo ajuste."* (o inventário não se estorna) — `1663f022`.
- [x] O estorno do `AJUSTE` **com** localização não olha o `AJUSTE` do total feito depois (Fase 5, achado 3: 5 → 3 em A → total 7 → estorno
  do primeiro = 9) — anterior, o ramo com localização não foi mexido; declarado (D (258)). **Resolvido na Etapa 261** (`125db383`; ver abaixo).
- [ ] O SET de antes para o livro sem `saldo_posterior` não é alcançável (a coluna é `NOT NULL`; Fase 5, ruído) — fica como defesa.
- [ ] **C551** (Fase 2, achado 2): o drenar sem lote faz as prateleiras dependerem da ordem dos estornos (Ajuste e depois a Saída feita
  depois dele: total certo, *A* 5, *B* 2 em vez de *A* 2, *B* 5). Mantido (sem ele a padrão fica negativa no meio); declarado, cenário
  *[C551, documenta]*.
- [ ] Ajuste sem lote em material com saldo só em lotes: o drenar sem lote não alcança as linhas com lote (anterior; a ida faz o mesmo) —
  declarado (D (258)).
- [ ] Os estornos de Ajuste já feitos não são recalculados (o total que gravaram fica) — declarado (D (258)), sem consulta de produção.

Teste: `estornoAjusteForaDeOrdem.api.test.js`. Viraram a prova (afirmavam o valor fixo): o [C550] do `estornoSaidaDevolvePrateleira`, quatro
do `estornoAjusteDevolvePrateleira`, o RN-253.14 do `ajusteComLoteNaoNegativa` (a Entrada sem lote depois não recusa mais; a recusa ganhou o
cenário do lote que saiu) e a varredura de escritas absolutas do `quantidadeArredondada`.

## Etapa 261 — o estorno do Ajuste de prateleira respeita a contagem mais recente; o histórico diz de quais prateleiras a peça saiu (2026-11-24)

Plano: `docs/superpowers/plans/2026-11-23-almoxarifado-etapa261-prateleiras-no-historico-e-estorno-ajuste-de-prateleira.md`. O status da
feature não muda (🟢).

- [x] **RN-261.01** — o estorno do `AJUSTE` **com** localização é recusado (400, as literais da RN-258.07) quando há, depois, um `AJUSTE` sem
  localização, um `AJUSTE_INVENTARIO` ou um `AJUSTE` da mesma `localizacao_destino_id` e do mesmo `lote_id`, vivos; cita o maior id; antes de
  qualquer efeito (o claim volta) — `125db383` (B1614).
- [x] **RN-261.02** — não trava: outra prateleira, outro lote na mesma prateleira, a contagem anterior, a já estornada, Saída/Entrada depois;
  `compensacao: true` não passa pela guarda — `125db383`. **A RN-261.02 do plano dizia, sem exceção, que a outra prateleira "dá o número
  certo"; estava incompleta** (Fase 2, achado 1): o Ajuste de outra prateleira que absorve a linha negativa sem lote desta (`absorverNegativosSemLote`)
  a reescreve, e o estorno ainda inventa — declarado (D (261) 1).
- [x] **Fase 5, achado 1** — "vivo" na guarda é "o estorno dele não concluiu" (`estornoConcluidoSql`, a régua de `devolucaoViva.js`), não
  `cancelado = 0`: o claim provisório de um estorno concorrente do ajuste mais recente o escondia (16/30 e 17/30 rodadas erradas, nos dois
  ramos — no sem localização, anterior, desde a 258). **A RN-258.07 acima dizia "vivo" sem dizer que o claim é provisório; estava incompleta**
  — `6b18d4de`.
- [x] **RN-261.03/04/06** — `GET /api/almoxarifado/movimentacoes` devolve `prateleiras: [{ localizacao_id, codigo, quantidade, padrao? }]` lidas
  de `ajuste_linhas_drenadas_almoxarifado` (somadas por prateleira, na ordem do registro, em blocos de 500 ids); no `AJUSTE` sem localização,
  a parte da padrão (`(saldo_anterior − saldo_posterior) − registro`) quando > 0, e nada quando < 0 (a padrão subiu; Fase 2, achado 2) —
  `caff2759`, `87a7ef3f` (B1615).
- [x] **RN-261.05** — a tela de Movimentações mostra *"Saiu de: ⟨código⟩ ⟨qtd⟩ · …"* (*"sem endereço"*, *"posição padrão"*) — `334752a7`.
- [x] Integração pela rota (Saída de duas prateleiras, Ajuste de prateleira recusado, estorno da Saída, o histórico intacto) — `a4c40e2a`.
- [x] O J5 da Etapa 104 (caixa, duas contagens da prateleira) passa a ser recusado; o caminho é um Ajuste novo — `61ead3b6` (B1616, C554).
- [ ] O Ajuste com localização não registra as linhas que absorve — a guarda não vê a outra prateleira que reescreveu esta (D (261) 1; raro).
- [ ] O total que não batia com as linhas (legado) põe o que nunca teve endereço na parte "posição padrão" (D (261) 2).
- [x] O *"Saiu de"* só na tela Movimentações (não no extrato, no painel, no relatório nem no Excel) — fora do pedido (D (261) 4). **Feito na Etapa 294** (`458262f2`, `04f0c2dc`): o extrato e o relatório (tela e planilha); o painel inicial continua sem (D (294) 1).

Testes: `estornoAjustePrateleiraContagem.api.test.js` (14), `movimentacoesPrateleirasDaSaida.api.test.js` (8),
`MovimentacoesPrateleirasDaSaida.test.js` (Jest, 3); mudou o J5 de `ajusteEnderecoCaixaIntegracao`.

## Etapa 294 — o "Saiu de" no extrato do material e no relatório Histórico de movimentações (D (261) 4) (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa294-saiu-de-no-extrato-e-projeto-na-requisicao.md` (B1698). O status não muda (🟢).
Só leitura: o registro das Etapas 256/257 (`ajuste_linhas_drenadas_almoxarifado`) é o mesmo; nenhuma gravação, trava ou gate novo.

- [x] **Um helper só** — `anexarPrateleirasDaBaixa` sai de `routes/almoxarifado.js` para `services/almoxarifado/prateleirasDaBaixa.js`
  (`anexarPrateleirasDaBaixa(db, rows)` + `textoSaiuDe`); o `GET /movimentacoes` usa o mesmo, sem mudar nada (`movimentacoesPrateleirasDaSaida`
  8/8) — `458262f2`.
- [x] **RN-294.01** — `GET /materiais/:id/extrato` devolve `prateleiras` em cada movimentação (a régua da RN-261.03/04) — `458262f2`.
- [x] **RN-294.02** — a tela do extrato escreve *"Saiu de: …"* embaixo da quantidade (a frase da tela Movimentações) — `04f0c2dc`.
- [x] **RN-294.03/04** — o relatório `historico-movimentacoes` ganha `saiu_de` (spec 21) — `458262f2`.
- [x] O item da Etapa 261 *"O 'Saiu de' só na tela Movimentações"* — resolvido aqui, menos o painel inicial (D (294) 1). *(O painel: **feito na Etapa 295**, `62e9432c`, `9f118a9f`.)*

Testes: `saiuDeNoExtratoEHistorico.api.test.js` (7; 6 sabotagens), `ExtratoMaterialSaiuDe.test.js` (Jest, 2; 3 sabotagens).

## Etapa 295 — o "Saiu de" no painel inicial (D (294) 1) e o número do Ajuste nas telas (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md` (B1699). O status não muda (🟢). Só leitura e tela.

- [x] **O painel usa o mesmo helper** (`anexarPrateleirasDaBaixa`, Etapa 294): agora são quatro portas com o mesmo número (spec 21) — `62e9432c`.
- [x] **O Ajuste grava o novo total em `quantidade`** (o Ajuste de 10 para 7 grava 7 — `stockService.js`, ramo AJUSTE). Não é novidade, mas nenhuma spec
  dizia e as telas escreviam o sinal do saldo na frente dela (*"−7"* num ajuste que tirou 3). Desde esta etapa a tela Movimentações, o extrato e o
  painel usam `client/src/components/almoxarifado/quantidadeDoMovimento.js`: com o saldo mudando, o número é |depois − antes|; parado, a quantidade
  gravada sem sinal (RN-295.05, C572) — `9f118a9f`. O motor não muda.
- [x] **Fase 5:** o livro do **estorno** relê o total dentro da seção da trava do material (`cancelarMovimentacao`): a leitura era de antes da trava, e
  uma Saída no meio gravava o *saldo antes* errado (estorno do Ajuste 10 → 7 com Saída de 2 no meio: *7 → 8* num total de 5 para 8; o da Saída, *6 → 10*
  com o total em 9). O total sempre esteve certo; anterior à 295 — `06daad97` (`estornoSaldoAntesNaSecao.api.test.js`, 3).
- [ ] O relatório *Histórico de movimentações* e a planilha — **fora** (D (295) 1). *(**Feito na Etapa 296**, `e72b6649`.)*

Testes: `QuantidadeDoAjusteNasTelas.test.js` (Jest, 2), `AlmoxarifadoDashboardSaiuDe.test.js` (Jest, 3, com a régua).

## Etapa 296 — o número do Ajuste no relatório e a lista dos nomes de tipo (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa296-painel-e-historico-de-movimentacoes.md` (B1700). O status não muda (🟢). Só leitura e tela.

- [x] **A régua no servidor:** `server/services/almoxarifado/quantidadeDoMovimento.js` (`numeroDoMovimento`) é a cópia, para o relatório, do `numero`
  de `client/.../quantidadeDoMovimento.js`; o teste `historicoNumeroDoAjuste.api.test.js` (RN-296.06) avalia o arquivo do cliente e compara as duas —
  `e72b6649`. O **estorno** copia a `quantidade` do original (`stockService.js`, `'ESTORNO', mov.quantidade`): o estorno de um Ajuste também gravava o
  novo total do Ajuste; as telas e agora o relatório dizem o que o estorno mudou.
- [x] **Os nomes de tipo:** a lista da tela Movimentações (`TIPOS`) mora em `client/src/components/almoxarifado/tiposDeMovimento.js`, com os tipos só
  de exibição (retenção, recebimento, terceiros) — o livro deixa de mostrá-los crus; o filtro *Tipo* não muda — `98b0140d`.
- [ ] O **extrato** com os mesmos nomes (continua o código gravado, com a cor por prefixo) — **fora** (D (296)). *(**Feito na Etapa 297**, `2e8af858`.)*

## Etapa 297 — o Extrato com os nomes de tipo e a vírgula nas linhas (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa297-nome-dos-tipos-e-virgula-no-extrato.md` (B1701). O status não muda (🟢). Só tela.

- [x] **RN-297.01** — o **Extrato** do material escreve o nome e a cor do selo por `tipoDoMovimento` (a lista do painel e da tela Movimentações):
  *Saída*, *Entrada por compra*, *Transferência* (cor da transferência; antes a do ajuste), *Devolução* (cor da devolução; antes a de entrada); as
  saídas em terceiro e ao cliente/fornecedor em vermelho e o retorno de transformação em verde (antes, a cor neutra). A lista por prefixo
  (`TIPO_BADGE_EXCECOES`/`tipoBadgeCls`) foi apagada — uma regra de cor só — `2e8af858`.
- [x] **RN-297.04** — a quantidade e os saldos das linhas da tela Movimentações e do Extrato pelo `numeroPtBr` (*"−1,5 UN"*, *"+1.500 UN"*; inteiro
  igual); o sinal, a cor e a seta continuam dos saldos crus — `2e8af858`. O `numeroPtBr` escrevia *"-0"* para o −0 e o resto de conta (−1e-7); agora o
  zero sem sinal (revisão final) — `7249adca`.
- [ ] Os cartões do topo do Extrato, o saldo por localização e as reservas com vírgula — **fora** (D (297)): não eram parte da D (296) 2. *(**Feito na
  Etapa 298**, `30923135`.)*

Testes: `ExtratoEMovimentacoesNomeEVirgula.test.js` (Jest, 3); `ExtratoMaterialSaiuDe.test.js` lê os nomes; o teste da justificativa do Extrato conta
na coluna Motivo (o selo agora escreve *Bloqueio*).

## Etapa 298 — a vírgula no resto do Extrato e nas escolhas da tela Movimentações (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa298-virgula-no-extrato-e-nas-devolucoes.md` (B1702). O status não muda (🟢). Só tela.

- [x] **RN-298.01** — os cartões do topo do **Extrato** (Físico, Reservado, Bloqueado, Em inspeção, Disponível, Em lote impedido) e a frase do lote
  impedido pelo `numeroPtBr` (*"2,5"*, *"1.500"*; os quatro com `|| 0` continuam *"0"* sem valor) — `30923135`.
- [x] **RN-298.02** — o saldo por localização e as reservas do Extrato (Quantidade, Utilizada, Saldo; a conta 0,3 − 0,1 sai *"0,2"*) — `30923135`.
- [x] **RN-298.04** (parte da feature 03) — tela Movimentações: a escolha do material *"(Saldo: 2,5 KG)"*, a do lote (*saldo*, *livre*, *bloqueada(s) no
  lote*), a sugestão *"já tem este material (2,5)"*, a janela do estorno e os avisos do pedido de compra (*"faltam 0,3"*) — `41e25767`. Sem teste
  próprio: a opção do lote, a sugestão e a janela do estorno (F (298)).
- [x] **RN-298.05** — o valor dos campos numéricos e o que se envia não mudam — `30923135`, `41e25767`.
- [x] O estorno de um Ajuste que não mudou o total com a quantidade copiada — *feito na Etapa 300* (`58ae0492`): mostra 0. Este item dizia "fora".

Testes: `ExtratoEDevolucoesVirgula.test.js` (Jest, 7), `VirgulaNasTelasDoAlmoxarifado.test.js` (Jest, 7); `ExtratoMaterialModal.test.js` lê *"2,5"* no
cartão do lote impedido.

## Etapa 300 — o estorno do Ajuste parado e a vírgula nas recusas de saldo (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa300-estorno-do-ajuste-e-virgula-nas-mensagens.md` (B1704). O status não muda (🟢). Nada gravado muda: a linha ESTORNO continua com a quantidade copiada do original.

- [x] **RN-300.01/.02** — na tela Movimentações e no Extrato, o estorno de um Ajuste (ou Ajuste de inventário) que não mudou o total mostra **0 UN**; o do Ajuste que mudou, a diferença; o da transferência parada, a movida; o estorno sem original achado, a gravada — `58ae0492`. O estorno do Ajuste de inventário é recusado pelo motor: o caso só existe em dado antigo (revisão do plano).
- [x] **RN-300.03** — `GET /movimentacoes` e `GET /materiais/:id/extrato` devolvem `tipo_original` (helper `anexarTipoDoOriginal`, uma consulta por bloco de 500 estornos) — `58ae0492`.
- [x] **RN-300.05** — as recusas de saldo do motor com vírgula no texto: *"Saldo insuficiente. Disponível: 0,2 PC"*, *"… para bloquear: 2,5 UN"*, *"Quantidade bloqueada insuficiente: 1,5"*, *"Quantidade em inspeção insuficiente"*, *"… para enviar ao terceiro"*, *"… para consumir a reserva"*, *"Saldo insuficiente no lote L. Disponível: 0,3 PC"*, *"Saldo disponível insuficiente: 0,2"*, *"Não é possível estornar o desbloqueio: …"*; os sufixos da caixa e do lote impedido; a separação (*"não é possível separar 0,01 PC. Máximo: 0 …"*) e a sucata — `d7231df7`. O milhar com ponto (*"1.500,25 UN"*). Nenhum campo numérico do JSON muda.
- [ ] As outras mensagens com número (entrega *"não é possível entregar"*, *"Informe o lote: só X bloqueado(s) sem lote"*, devolução, recebimento, inspeção…) — **fora** (D (300)): ~90 mensagens; o *"Informe o lote"* alimenta a frase da não conformidade, que tem números dela.

Testes: `estornoDoAjusteParado.api.test.js` (8), `virgulaNasRecusasDeSaldo.api.test.js` (8); passam a vírgula: `quantidadeArredondada` (6), `quantidadeArredondadaServicos` (3), `loteImpedido` (1), `separavelDivididoIntegracao` (1). Jest: `QuantidadeDoAjusteNasTelas.test.js` (+2).

## Etapa 302 — a vírgula nas demais recusas do motor (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto; nenhum campo do JSON muda.

- [x] **RN-302.02** — *"Ajuste para 0,5 UN deixaria o disponível negativo (reservada: 0,75, bloqueada: 0,25, separada na caixa de requisição: 0,5, mínimo aceitável: 1,5 UN)"*; *"Retorno acima do que está no terceiro: ainda há 2,5 UN lá fora"*; *"Não é possível estornar: 0,5 UN desta saída já voltou pela devolução — … dos 2 UN que faltam."*; *"O saldo em ⟨prateleira⟩ (1,5) não cobre a quantidade (2,5)"*; *"Ajuste deixaria o saldo do material negativo (-0,5)"*; *"(quantidade bloqueada: 0,2)"*; *"tem 0,3 PC nesta localização, menos que os 1 …"*; e as do lote e do desbloqueio na mesma forma — `858b12a0`.
- [ ] O texto que o motor **grava** (justificativas automáticas) — **fora**, de propósito (B1706 2): é registro, e o histórico inteiro está com ponto.

Testes: `virgulaNoRestoDasMensagens.api.test.js` (ajuste, terceiro, estorno da saída devolvida); `ajusteEnderecoCaixa`, `ajusteEnderecoRetencao`, `ajusteComLoteNaoNegativa`, `portasAvulsasCaixa`, `quantidadeArredondada` passam a ler a vírgula. Sem teste com fração (trocadas pela mesma forma, conferidas pela leitura): a saída da prateleira, o ajuste do saldo negativo, o livre do lote na saída, o estorno da entrada de lote, o da inspeção, o do desbloqueio.
