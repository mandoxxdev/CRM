# Almoxarifado — Etapa 352: o motivo da lista na conclusão da contagem do inventário (feature 01, D (341) 1, 6ª e última fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 348, item 1. Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_motivo-da-lista-inventario-devolucoes-nc.md` (`3b1684d7`, item 1, 2h). Letra B: **B1752** a
> **B1756** (`docs/almoxarifado-novidades-por-etapa.md`). Pedido desta etapa: seguir o padrão das 341 a 348 (o `motivo_id` conferido antes do motor
> e fora da trava, o texto do motivo do livro fixo) **e a regra de obrigatoriedade por tipo vale** (`motivo_cadastro_obrigatorio_tipos`, 342).

## Medição (Fase 0, 14/12/2026)

- **Rota:** `PUT /api/almoxarifado/conferencias/:id/concluir` (`routes/almoxarifado.js` ~1981, sem serviço): `requirePermission('inventario')`, e
  `ajustar_estoque` checado no handler quando `aplicar_ajustes` (403 *"Sem permissão para aplicar ajustes de estoque na conclusão do
  inventário"*). Com `aplicar_ajustes`, `justificativa_ajuste` obrigatória (≥ 5 depois de aparar, *"Justificativa deve ter pelo menos 5
  caracteres"*) — **uma** para a conferência inteira, conferida **antes** de ler a conferência. Depois: 404, *"Conferência não está aberta…"*,
  recontagem (RN-05), impacto, e `trava.comLockDosMateriais` com pré-validação → `fecharSeAberta` (CAS) → um `AJUSTE_INVENTARIO` por item
  divergente com `motivo: "Ajuste de conferência <número>"`, `referencia`, `justificativa: justificativa_ajuste`. A conferência grava
  `justificativa_ajuste` como veio. `motivo_id` no corpo hoje: **ignorado**.
- **Tipo:** `AJUSTE_INVENTARIO` é **dedicado** (`schema.js` `TIPOS_DEDICADOS`) — não está em `TIPOS_MOVIMENTO_ROTA` nem em `TIPOS_DE_MOTIVO`
  (o cadastro o recusa: `motivosMovimentacaoCrud` (4) prova a recusa). `/tipos` hoje: os 15 da rota + `ESTORNO` + `BLOQUEIO` + `DESBLOQUEIO` (18),
  congelado em 5 testes (`motivoDoEstorno`, `motivoDoBloqueio`, `motivoDoDesbloqueio`, `motivoDaDevolucao`, `motivosMovimentacaoCrud` (14)).
- **Obrigatória:** `lerTiposObrigatorios`/`salvarTiposObrigatorios` julgam contra `TIPOS_MOVIMENTO_ROTA` (o `PUT /obrigatorios` recusa o que não
  for dela). A aba (`BlocoMotivosObrigatorios`) desenha os checkboxes de `/tipos` menos ESTORNO/BLOQUEIO/DESBLOQUEIO — `AJUSTE_INVENTARIO`, ao
  entrar no `/tipos`, aparece sozinho; o texto da aba diz *"As movimentações automáticas (requisição, recebimento, inventário, estorno) não
  mudam"*, que deixa de ser verdade para o inventário.
- **Motor:** `motivoIdDoCadastro` (4º argumento, 345) grava o id sem reescrever `motivo`; `resolverMotivoDoCadastro` com params sem
  `motivo_id` não julga nada. `movementRules.AJUSTE_INVENTARIO` exige justificativa (já vem). O estorno de `AJUSTE_INVENTARIO` é recusado **pelo
  tipo** (`cancelarMovimentacao` ~4463), não pelo motivo — o `motivo` fixo não é guarda de estorno aqui, mas fica fixo pelo padrão.
- **Relatórios:** *Ajustes por motivo* (`relatorioAjustesPorMotivo`): o `CASE` já põe a linha com `motivo_id` no balde **Cadastro** antes do
  **Inventário** — com o motivo da lista o ajuste de inventário passa a contar no nome do motivo. *Movimentações por motivo* conta toda linha com
  `motivo_id` menos ESTORNO — entra sozinho (linha *Ajuste de inventário*). Histórico filtra `motivo_id`.
- **Tela:** `ConferenciaEstoque.js`, modal **Concluir Conferência** (`showConcluirModal`, `justificativaAjuste`, `aplicarAjustes` fora do modal,
  `handleConcluir` monta `{ aplicar_ajustes, justificativa_ajuste? }`). Gancho pronto: `useTiposObrigatorios(aberto)` e `mensagemMotivoObrigatorio`
  (`motivoObrigatorio.js`, 343).
- **Tamanho:** rota + cadastro + obrigatória + modal — cabe nas 2h estimadas.

## Decisões

- **B1752 — `AJUSTE_INVENTARIO` entra no cadastro de motivos** (`TIPOS_DE_MOTIVO`: os 15 da rota + ESTORNO, BLOQUEIO, DESBLOQUEIO,
  **AJUSTE_INVENTARIO** — `/tipos` com 19, por último). É o tipo do lançamento que a conclusão grava. **Descartado:** julgar contra AJUSTE (o
  motivo do ajuste avulso serviria ao inventário sem ninguém escolher, e a lista obrigatória de AJUSTE passaria a travar o inventário). A rota
  genérica continua recusando o tipo (é dedicado) — só o cadastro o conhece.
- **B1753 — a *"Escolha da lista obrigatória"* aceita `AJUSTE_INVENTARIO`** (o pedido: a regra por tipo vale). Lista dos marcáveis = os 15 da rota
  + `AJUSTE_INVENTARIO` (ESTORNO, BLOQUEIO, DESBLOQUEIO continuam fora). Com o tipo marcado, a conclusão **com** `aplicar_ajustes` sem `motivo_id`
  → 400 com as literais da 342 (*"Movimentação do tipo AJUSTE_INVENTARIO exige escolher o motivo da lista de motivos cadastrados"* / *"…mas não há
  motivo ativo para este tipo — cadastre um em Configurações → Motivos de Movimentação"*). O gatilho é a flag `aplicar_ajustes`, como a
  justificativa (que também é exigida sem divergência). **Descartado:** deixar fora como as 344 a 348 (contra o pedido); exigir só quando há
  divergência (a tela não conhece a divergência na contagem cega). As portas manuais não mudam (`exigirMotivoDaLista` é chamada com o tipo delas).
- **B1754 — complemento: a justificativa continua obrigatória; o motivo vai a cada ajuste.** `resolverMotivoDoInventario(db, body)`
  (`validarMotivoDoTipo(..., 'AJUSTE_INVENTARIO')`, as literais da Etapa 66), chamado na rota depois do 403 e da justificativa, **antes** de ler a
  conferência, da recontagem e da `comLockDosMateriais`. Cada `AJUSTE_INVENTARIO` recebe o id pelo 4º argumento e `justificativa` = *"Nome —
  justificativa"* (aparada); `motivo` = *"Ajuste de conferência <número>"* sempre. A conferência e a auditoria de CONCLUSAO guardam a
  justificativa como digitada. `motivo_id` **sem** `aplicar_ajustes` → 400 *"O motivo da lista só vale ao aplicar os ajustes"* (não some calado).
  **Descartado:** o id nos params (o motor reescreveria `motivo` com o nome e perderia o número da conferência); coluna `motivo_id` na conferência.
- **B1755 — *Ajustes por motivo*: o ajuste de inventário com motivo da lista conta no nome do motivo** (balde *Cadastro*, como o `CASE` já faz);
  sem motivo, continua em *Inventário / "Ajuste de conferência de inventário"*. **Descartado:** forçar o balde *Inventário* (o motivo escolhido
  sumiria do relatório que existe para isso). Reversível: a ordem do `CASE`.
- **B1756 — no modal Concluir, *"Motivo da lista (opcional)"* (`#inv-motivo-lista`) aparece só com *Aplicar ajustes* marcado e motivos ativos de
  AJUSTE_INVENTARIO** (busca `?tipo=AJUSTE_INVENTARIO` ao abrir o modal; vazia ou falha → o modal de antes). Com o tipo marcado na obrigatória: o
  rótulo vira *"Motivo da lista *"* e **Confirmar** fica desabilitado sem escolha; lista vazia → o aviso da 342 (*semMotivo*) no lugar do campo e
  **Confirmar** desabilitado; a busca que falha não trava (o servidor decide). **Descartado:** *"Outro (digitar)"* (a justificativa já é o texto).

## Regras (RN-352.xx)

- **RN-352.01** — O cadastro aceita AJUSTE_INVENTARIO (POST); `?tipo=AJUSTE_INVENTARIO` lista os ativos; `GET /tipos` = os 15 da rota + ESTORNO,
  BLOQUEIO, DESBLOQUEIO, AJUSTE_INVENTARIO (19).
- **RN-352.02** — Concluir com `aplicar_ajustes` e `motivo_id` ativo de AJUSTE_INVENTARIO → 200; **cada** AJUSTE_INVENTARIO grava `motivo_id`,
  `motivo` = *"Ajuste de conferência <número>"*, `justificativa` = *"Nome — justificativa"*; a conferência guarda a justificativa digitada; o saldo
  é o contado.
- **RN-352.03** — Recusas 400, nada ajustado e a conferência continua ABERTO: formato, inexistente, desativado, *"não serve para movimentação do
  tipo AJUSTE_INVENTARIO"*, *"O motivo da lista só vale ao aplicar os ajustes"*. O 403 de `ajustar_estoque` e a justificativa vêm primeiro.
- **RN-352.04** — Sem `motivo_id` (ausente ou null), como antes (`motivo_id` nulo, justificativa digitada).
- **RN-352.05** — Obrigatória: `PUT /obrigatorios` aceita AJUSTE_INVENTARIO (e continua recusando ESTORNO); marcado, a conclusão com
  `aplicar_ajustes` sem `motivo_id` → 400 *exige* (ou *semMotivo* sem motivo ativo), conferência ABERTO; a conclusão **sem** `aplicar_ajustes`
  continua 200; com `motivo_id` → 200. As portas manuais não mudam.
- **RN-352.06** — O Histórico filtrado pelo motivo traz o ajuste; *Movimentações por motivo* o conta; *Ajustes por motivo* o põe no nome do motivo.
- **RN-352.07** — Tela: o campo nas condições da B1756; escolhido → o envio leva `motivo_id` (número); sem escolher, sem *Aplicar ajustes*, lista
  vazia ou busca que falha → o envio de antes; obrigatória → Confirmar desabilitado sem escolha, aviso com lista vazia.

## Contrato (congelado)

`PUT /api/almoxarifado/conferencias/:id/concluir` — `inventario` (+ `ajustar_estoque` com `aplicar_ajustes`).

- Corpo: o de hoje + `motivo_id?` (inteiro positivo, motivo ativo de AJUSTE_INVENTARIO; só com `aplicar_ajustes`).
- **200** como hoje. **400** com as literais das RN-352.03 e 352.05.

`GET /api/almoxarifado/motivos-movimentacao/tipos` → `[...15 da rota, 'ESTORNO', 'BLOQUEIO', 'DESBLOQUEIO', 'AJUSTE_INVENTARIO']`.
`PUT /api/almoxarifado/motivos-movimentacao/obrigatorios` → aceita `AJUSTE_INVENTARIO`.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: `motivoDoInventario.api.test.js` (vermelho), `TIPOS_DE_MOTIVO`, marcáveis da obrigatória, `resolverMotivoDoInventario`,
  rota; os 5 congelados do `/tipos` e o (4) do CRUD. Controle positivo. — `3602a256`.
- [x] **T2** — tela: `ConferenciaMotivoDaLista.test.js` (vermelho), o campo no modal e o texto da aba. Controle positivo. — `923e7b13`.
- [x] **T3** — vizinhos, um por vez (abaixo). As suítes inteiras rodam uma vez só, no fim da Etapa 353 (pedido desta rodada: a máquina tem pouca
  memória) — os números estão no plano da 353.
- [x] **T4** — fechamento: novidades (B1752 a B1756, D (352), F (352), a seção, topo, "Onde estamos"; D (341) 1 fechada e D (348) 3 resolvida), spec
  01 (o item do inventário marcado; a afirmação do plano da 348 de que o tipo ficaria fora da obrigatória, desmentida pelo pedido), mapa, guia,
  manual (6.4b, 13.5, *Ajustes por motivo*, *Movimentações por motivo*), este plano.

## Execução (14/12/2026)

- **T1** — 6 cenários. 1ª rodada vermelha **6/6**, mas o RN-352.04 caiu por um usuário que vazou do cenário anterior (o `setUser` sem `finally`)
  e porque o ALMOXARIFE não tem `ajustar_estoque`: o teste trocou para GESTOR e passou a restaurar o usuário em `finally`. Vermelho medido de novo
  com o servidor de HEAD no lugar (cópia no scratchpad, md5 de volta igual): **5/6 vermelhos**, o RN-352.04 verde (a conclusão sem motivo — o
  comportamento de antes). Com o código: **6/6**. Vizinhos (um por vez, todos com saída 0): 11 `motivo*` (os 5 congelados do `/tipos` passam a
  dizer 19; o RN-347.01 dizia "continua com 18" e virou "18; 19 desde a 352"), 11 `conferencia*`, 2 `inventario*`, `segundaConferencia`,
  `excedenteDaConferenciaDepoisDoAto`, `relatorioMovimentacoesPorMotivo`, `relatorioAjustesPorMotivo`. Controle positivo (âncora contada = 1, cópia no
  scratchpad, md5 antes/depois iguais): **9 sabotagens, todas vermelhas no cenário certo** — o id fora do motor (352.02, .05, .06); o id nos params
  (3, pela recusa *"…não os dois"* do motor); sem a obrigatória (352.05); a obrigatória também sem aplicar (352.05, a conclusão sem ajustes); os
  marcáveis só da rota (352.05); sem a regra do aplicar (352.03); julgar contra AJUSTE (4); a justificativa de antes (352.02); a rota sem julgar (4).
- **T2** — 8 cenários; vermelho (a tela de antes): **4/8 vermelhos**, 4 verdes (sem aplicar, lista vazia/busca que falha, obrigatória com a busca
  falhando, obrigatória sem aplicar — o comportamento de antes). `abrirMotivosDaLista` busca `?tipo=AJUSTE_INVENTARIO` ao abrir; `motivosDaLista`
  undefined/null/lista; `useTiposObrigatorios(showConcluirModal)` (o gancho da 343). **8/8**. Vizinhos `Configuracoes*`, `MotivosObrig*`,
  `Conferencia*`, `Motivo*`: 9 suítes, 112/112. Controle positivo: **8 sabotagens, todas vermelhas no cenário certo** — busca de AJUSTE (1); sem
  `motivo_id` no envio (2); o campo sem *Aplicar ajustes* (2); id como texto (2); sem a trava da escolha (1); sem as duas travas (2); a busca que
  falha tratada como lista vazia (1, *"não trava"*); ignorar a obrigatória (2).
- **Divergência do plano:** nenhuma no código. Uma no texto da aba: *"As movimentações automáticas (requisição, recebimento, inventário, estorno)
  não mudam"* deixou de ser verdade e foi reescrito.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) **a trava** — o motivo e a obrigatória são julgados antes do `SELECT` da conferência e da
`comLockDosMateriais`; dentro da seção o id só entra como valor (a opção do motor), nenhuma leitura nova; (2) **o tudo-ou-nada** — a recusa do motivo
sai antes do CAS (`fecharSeAberta`): a conferência fica ABERTO; a reabertura do `catch` da aplicação não muda; (3) **o motor** — `resolverMotivoDoCadastro`
não julga nada (os params não têm `motivo_id`), a opção `motivoIdDoCadastro` grava o id; `movementRules` exige justificativa e ela vem; (4) **o
estorno** — o AJUSTE_INVENTARIO continua recusado pelo tipo, não pelo motivo; (5) **as portas manuais** — `exigirMotivoDaLista` é chamada com o tipo
de cada porta, e a v2/v1/transferência recusam AJUSTE_INVENTARIO no schema antes dela; marcar AJUSTE_INVENTARIO não pega nenhuma; (6) **o motor
chamado direto com `motivo_id` nos params e AJUSTE_INVENTARIO** (nenhum chamador faz) passaria a julgar contra o cadastro — antes recusava *"não serve"*;
aceito; (7) **ordem das recusas** — 403 → justificativa → motivo (formato/sem aplicar/inexistente/desativado/não serve) → obrigatória → 404 →
não aberta → recontagem: um `motivo_id` ruim numa conferência inexistente responde 400, não 404 (a mesma ordem das 347 e 348); (8) **corrida aceita**
— o motivo desativado entre a validação e o motor grava, a mesma janela das fatias anteriores.

## Retro (4 números)

- Rodadas de correção até verde: 0 no código (1 no teste: o usuário que vazava entre cenários).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 348: nenhum achado nesta etapa (`motivoDaNaoConformidade` 7/7 segue verde).

## Próxima tarefa detalhada

A D (341) 1 fechou. A próxima é a **Etapa 353** (pedida nesta rodada; estimativa `estimativa_2026-12-14_motivo-da-lista-inventario-devolucoes-nc`,
itens 2 e 3), medida em 14/12:

1. **(a) Coluna "Motivo da lista" na lista de devoluções** (**Almoxarifado → Devoluções**, `/almoxarifado/devolucoes`) — D (347) 1, B1742. **Ler do
   lançamento, sem mudar o banco** (o caminho (b) do plano da 347): `returnService.listarDevolucoes` (`GET /api/almoxarifado/devolucoes`) ganha um
   subselect `motivo_da_lista` = o nome do motivo da perna da devolução — `movimentacoes_almoxarifado` com `material_id = d.material_id` (usa o índice
   `idx_mov_almox_material_tipo`; não há índice em `referencia`) e `referencia = DEV- || d.id` e `motivo_id IS NOT NULL`, `LIMIT 1`, `LEFT JOIN
   motivos_movimentacao_almoxarifado`. A perna estornada continua no livro com o id (mostrar assim mesmo — é o que foi escolhido). Devolução antiga
   ou sem motivo → `null` (a tela mostra "—"). Quarentena tem duas pernas, só a entrada leva o id (o `motivo_id IS NOT NULL` acha a certa). Tela:
   `DevolucoesAlmoxarifado.js`, a tabela.
2. **(b) O motivo da lista no documento da não conformidade** — D (348) 1, B1746. **Medido:** não há PDF da NC; "o documento" é o painel de
   detalhes da linha (**Almoxarifado → Não Conformidades**, botão *Detalhes e anexos* → `nc-detalhe-<id>`: Descrição, *Justificativa da decisão*,
   Motivo do cancelamento, Aberta por, Anexos), alimentado por `listarNaoConformidades`/`obterNaoConformidade` (`CAMPOS_LISTA`). **Ler do
   lançamento, sem coluna nova:** subselect `motivo_da_lista` em `CAMPOS_LISTA` = o motivo do DESBLOQUEIO da liberação — `material_id =
   nc.material_id`, `tipo = DESBLOQUEIO`, `documento_vinculado = nc.numero`, `motivo_id IS NOT NULL`, `LIMIT 1`. A liberação não é estornável
   (B1736/B1747), então há no máximo uma. Nome pelo cadastro **atual** (como os relatórios) ou o da época? O livro não guarda o nome da época à
   parte (o `motivo` é fixo; o nome está no começo da justificativa) — decidir e registrar. Tela: uma linha *"Motivo da lista:"* no painel.
3. Depois da 353, a feature 01 fica com: tabela de conversões, grupo acima de família, os itens 24 a 26 da estimativa de 18/11 (cadastro — nasce no
   Compras pela regra de 12/11). Feature 05 — D (285) 1 / D (283) 1 só se aparecer na operação. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta.

O que já está pronto e a próxima não precisa reabrir: `resolverMotivoDoInventario(db, body)` e `TIPOS_OBRIGATORIAVEIS` em `motivoMovimentacao.js`; o
campo do modal (`#inv-motivo-lista`, `abrirMotivosDaLista`, `mostraMotivoDaLista`); o molde dos testes (`motivoDoInventario.api.test.js`,
`ConferenciaMotivoDaLista.test.js`).
