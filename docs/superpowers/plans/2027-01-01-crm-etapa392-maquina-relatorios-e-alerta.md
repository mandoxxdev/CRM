# Etapa 392 — A máquina da ordem de produção, dois relatórios de atraso e o empréstimo vencido na central (2027-01-01)

Itens 1 a 4 da estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_resto-da-semana.md` (Fábrica e Almoxarifado). Executados numa árvore
só, em sequência (máquina com pouca memória: sem servidor de desenvolvimento, sem agentes, sem worktree).

**Status:** ✅ as quatro tarefas feitas e commitadas; documentação fechada. Nenhum clique na tela (**F (392)**).

## Regras de negócio

- **RN-392.01 (Fábrica, a máquina da OP).** No `PUT /api/producao/ops/:id`, `maquina_id` **ausente** mantém a máquina; `null` ou `''` **tira**; outro
  id só é aceito se for de uma máquina **ativa** — senão 400 *"Máquina não encontrada. Escolha uma da lista."*. A máquina **já gravada** continua
  aceita mesmo desativada depois (a tela manda de volta o id que carregou). O `POST` ganha a mesma recusa (antes gravava qualquer número). Molde:
  `lerOsDaOp` (RN-FB.13). Cenário: OP com *CAL-01*; editar, *— Selecionar —*, salvar → a OP fica sem máquina.
- **RN-392.02 (Remessas a terceiros atrasadas).** Chave `remessas-atrasadas`: uma linha por **item** de remessa vencida que ainda tem saldo no
  terceiro (`quantidade − quantidade_retornada > 0`), com remessa, para quem, código, material, *No terceiro*, unidade, *Saída* (o envio do item; sem
  ele, o da remessa), prazo e *Dias de atraso* (prazo ontem = 1). O mais atrasado primeiro. Tela Relatórios e planilha.
- **RN-392.03 (a régua de vencida).** A mesma da lista de remessas: `REMESSA_VENCIDA_SQL` (prazo preenchido, `ENVIADA` ou `RETORNO_PARCIAL`, prazo
  antes do hoje de Brasília) — era escrita duas vezes em `listarRemessas` (o selo e o `?vencidas=1`, que o lembrete por e-mail usa) e virou uma
  constante só. As remessas do relatório são as de `GET /remessas-terceiros?vencidas=1`.
- **RN-392.04 (gate).** `acao: null`, categoria *Terceiros e clientes* — como a lista de remessas (só pede o módulo) e a *Posição por cliente*.
- **RN-392.05 (Requisições atrasadas).** Chave `requisicoes-atrasadas`: requisição, solicitante, departamento, OS, urgência, status (o código, como no
  cartão), *Necessária em* e *Dias de atraso*; a mais atrasada primeiro.
- **RN-392.06 (a regra do alerta).** A consulta do `listar` de `REQUISICAO_ATRASADA` saiu para `alertRegistry.listarRequisicoesAtrasadas`, lida
  pelo cartão, pela varredura e pelo relatório (ganhou `dias_atraso`, aditivo, e o desempate por id). O relatório é o cartão da central.
- **RN-392.07 (gate).** `acao: null`, categoria *Movimentações* — como a lista de requisições (só pede o módulo) e o cartão (sem `acao`).
- **RN-392.08 (Empréstimo vencido na central).** Entrada `EMPRESTIMO_VENCIDO` (a 18ª do registro, no fim), título *"Empréstimo de ferramenta
  vencido"*, descrição *"Ferramentas emprestadas com a devolução prevista já passada e ainda não devolvidas."*, sem janela de dias; a regra é a do
  lembrete por e-mail (`toolReminderService.listarEmprestimosVencidos`). Cartão: Ferramenta · Patrimônio · Com quem · Retirada em · Devolução
  prevista · Situação (*"Vencido há 6 dias"*, *"Vencido há 1 dia"*).
- **RN-392.09 (quem vê).** `acao: 'gerenciar_ferramentas'` (ADMINISTRADOR e ALMOXARIFE): GESTOR e COMPRAS veem a central sem o cartão e sem o nome
  de quem está com a ferramenta; `montarCentral` sem o usuário deixa a entrada de fora.
- **RN-392.10 (sem e-mail novo).** `email: false`: a varredura do registro não enfileira nada desta entrada; o único e-mail continua o lembrete
  próprio (`varrerLembretesFerramenta`, um por dia). `notificationQueueService` não foi mexido.

## Contratos

- `PUT /api/producao/ops/:id` e `POST /api/producao/ops` (`gerenciar_ops` da Produção): `maquina_id` inexistente, texto ou de máquina desativada →
  400 `{ error: 'Máquina não encontrada. Escolha uma da lista.' }`; `null`/`''` no PUT → `maquina_id: null` na resposta (e `maquina_codigo: null`).
- `GET /api/almoxarifado/relatorios/remessas-atrasadas` e `/export`: array `{ item_id, remessa_id, remessa_numero, fornecedor_nome, material_codigo,
  material_nome, unidade, quantidade_no_terceiro, enviado_em, prazo_previsto, dias_atraso }`; sem parâmetros.
- `GET /api/almoxarifado/relatorios/requisicoes-atrasadas` e `/export`: array `r.* + dias_atraso`; colunas `numero`, `solicitante_nome`,
  `departamento`, `os_referencia`, `urgencia`, `status`, `data_necessidade`, `dias_atraso`; sem parâmetros.
- `GET /api/almoxarifado/alertas/central`: o cartão `EMPRESTIMO_VENCIDO` com `linhas` = `e.* + ferramenta_nome, codigo_patrimonio, dias_vencido`, só
  para quem tem `gerenciar_ferramentas`.

## Tasks (todas `tronco`, em sequência — nenhuma paralela)

- [x] **T1 — a máquina da OP** (`producaoService.lerMaquinaDaOp`, `createOp`, `updateOp`) — `3dc783e9`. Teste `maquinaDaOp.api.test.js` (4).
- [x] **T2 — Remessas a terceiros atrasadas** (`REMESSA_VENCIDA_SQL`, `relatorioRemessasAtrasadas`, registro, dispatcher) — `171183ba`. Teste
  `relatorioRemessasAtrasadas.api.test.js` (4); `relatoriosRegistro` 27 → 28.
- [x] **T3 — Requisições atrasadas** (`listarRequisicoesAtrasadas`, registro, dispatcher) — `db32162f`. Teste `relatorioRequisicoesAtrasadas.api.test.js`
  (5); `relatoriosRegistro` 28 → 29.
- [x] **T4 — Empréstimo vencido na central** (entrada do registro e colunas do cartão na tela) — `900aa775`. Teste `alertaEmprestimoVencido.api.test.js`
  (5) e o cartão em `AlertasAlmoxarifado.test.js`; as contagens do registro 17 → 18 em sete testes.
- [x] **T5 — documentação** — o commit de fechamento.

**Integração que cruza rotas:** cada relatório é conferido contra a outra porta da mesma régua, pela rota — `remessas-atrasadas` × `GET
/remessas-terceiros?vencidas=1` (RN-392.03) e `requisicoes-atrasadas` × o cartão da central (RN-392.06); o cartão do empréstimo × a função do lembrete
e a varredura de e-mail (RN-392.08/10). A OP entra pela rota da Produção com o portão de módulo e o `requirePermission` reais.

## Divergências do previsto

- **O harness não monta a Produção.** `testApp.js` não registra `routes/producao.js`; o teste da T1 monta as rotas no app do harness, com o portão
  de módulo real (`criarPortoesDeModulo`) e o `requirePermission` real da Produção. O harness não foi mexido (a Produção sobe o schema e semeia
  máquinas: pôr no harness mexeria em todos os arquivos).
- **A régua de remessa vencida estava duplicada dentro do próprio serviço** (o selo e o filtro). Virou uma constante só antes de o relatório a usar.
- **O plano foi escrito depois do código** (as quatro tarefas eram pequenas e a estimativa já estava commitada); a Fase 2 (revisor fresco) não foi
  feita — máquina com pouca memória e sem agentes. No lugar: controle positivo por tarefa e a paridade de cada relatório com a outra porta da régua.

## Verificação (rodada nesta execução, um arquivo por vez)

Servidor: `maquinaDaOp` 4, `fabricaPeloServidorReal` 7, `filtrosDaFabricaEAlmoxarifado` 15, `relatorioRemessasAtrasadas` 4, `relatorioRequisicoesAtrasadas` 5,
`alertaEmprestimoVencido` 5, `relatoriosRegistro` 20, `relatoriosJornada` 6, `auditoriaConfiguracoes` 23, `relatorioMotivoMovimentacao` 5,
`relatorioMovimentacoesPorMotivo` 8, `alertasNovos` 21, `remessaTerceiroRotas` 38, `validadesNoDiaLocal` 10, `alertaCentral` 5, `alertaJornada` 5,
`alertaRegistro` 10, `diaLocalDosRelatoriosEReservas` 13, `alertaRetiradaParada` 13, `alertaExecucaoPendente` 7, `alertaNaoConformidade` 8,
`alertaPedidoAtrasado` 10, `alertaPedidoParcial` 12, `ncBecoIntegracao` 5, `epiValidadeDeUso` 15, `comprasPedidoItemDividido` 11, `alertaEventoJornada` 5,
`alertaReprovadoExecutado` 10, `naoConformidadeIntegracao` 6, `pedidoReabreIntegracao` 10, `pedidoReabreNoEstorno` 36, `permissoesRotas` 51,
`recebimentoFechaPedidoIntegracao` 2, `retiradaParadaIntegracao` 2, `sucateamentoReprovadoIntegracao` 12, `respostasVelhasEDiaLocal` 10 — todos sem falha.
Tela: `AlertasAlmoxarifado.test.js` 27 (1 novo). **A suíte inteira, o Jest inteiro e o build não foram rodados nesta execução** (ficam com quem integra).

Sabotagens (perl com âncora contada, cópia no scratchpad, md5 antes/depois): a máquina gravada aceita e o `ativo = 1` (T1); a régua sem o status e o
item que já voltou inteiro (T2); o status na função única e um `listar` próprio no alerta (T3); sem `acao`, sem `email: false` e o singular da
situação na tela (T4) — as nove vermelhas no cenário certo. O código antigo da T1 (o `??`) derrubou os quatro cenários na rodada TDD.

## Retro

Rodadas até verde: 1 por tarefa (as contagens do registro de alertas em dois arquivos a mais que o `grep` inicial não pegou: `alertaRetiradaParada`
e `naoConformidadeIntegracao`, que contam a central do ADMIN). Achados de revisão: nenhuma revisão fresca. Galhos em paralelo: nenhum. Defeito da
etapa anterior que escapou: nenhum conhecido. Defeito que escapou desta: a preencher na próxima etapa.

## Próxima tarefa detalhada

**Relatório "Saldo por prateleira" (item 5 da estimativa, Etapa 393, prefixo `Saldo por prateleira:`).** Uma chave nova no registro
(`server/services/almoxarifado/reportRegistry.js` + o mapa `reports` de `routes/almoxarifado/extended.js`, no molde das três desta etapa): quanto há
de cada material em cada localização, com planilha, **conferido contra o saldo total do material**. Pontos de atenção:

- A fonte é `estoque_saldo_almoxarifado` (`schema.js:1560`). A spec 21 dizia que a Etapa 49 **não mediu** se `localizacao_id` é mantido em toda
  movimentação — **medir primeiro** (soma por material × `materiais_almoxarifado.quantidade_atual`, num banco de teste pela rota do motor: entrada,
  saída, transferência, ajuste, estorno), e mostrar a diferença numa coluna em vez de esconder.
- Almoxarifado é área física, não filial: o relatório **não** segrega saldo nem propõe seletor; é "onde está", não "de quem é".
- O registro passa de 29 para 30 chaves: atualizar `relatoriosRegistro.api.test.js` (cinco contagens) e a varredura (colunas no SQL real).
- Gate: provavelmente `null` como *Estoque atual*; material de cliente entra ou não como em *Saldos comprometidos* — decidir lendo esses dois.
- Depois: itens 6 a 15 da mesma estimativa (D (287) 1, D (369), D (371) 2 e 3, D (366), D (390) 1, D (370) 2 + D (368), D (288) 1, docs velhos e o clique).
