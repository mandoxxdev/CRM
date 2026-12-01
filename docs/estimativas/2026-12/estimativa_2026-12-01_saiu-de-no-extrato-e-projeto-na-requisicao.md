# Estimativa 01/12/2026 — "Saiu de" no extrato e no Historico de movimentacoes (D (261) 4) e o projeto no detalhe da requisicao (D (260) 2)

Etapa 294 do almoxarifado. Escolhida fora da cadeia de recusas da entrega (D (293) 1 fica: ~5 em 1500 cenarios). Features
`specs/modulo-almoxarifado/03-motor-estoque` (o registro de prateleiras), `21-relatorios-dashboards` e `04-requisicoes`.

Medido antes (Fase 0, sobre `ce6cc46c`):
- **D (261) 4:** o "Saiu de" vem de `anexarPrateleirasDaBaixa` (`server/routes/almoxarifado.js:1439`), chamado so pelo `GET /movimentacoes`
  (`:1424`). O extrato (`GET /materiais/:id/extrato`, `routes/almoxarifado/extended.js:1072`) le `movimentacoes_almoxarifado` sem ele; o
  relatorio `historico-movimentacoes` (`reportService.relatorioHistoricoMovimentacoes`, colunas em `reportRegistry.js:147`) tambem — e a planilha
  herda as colunas do registro. A tela do extrato (`ExtratoMaterialModal.js`) e a de relatorios nao mostram nada.
- **D (260) 2:** `GET /requisicoes/:id` devolve `SELECT *` (com `projeto_id` e `os_id`) sem o nome do projeto; o detalhe (`RequisicoesList.js:2091`)
  mostra Solicitante, Tipo, Departamento, OS / Referencia... sem Projeto. O projeto "da requisicao ou da OS cadastrada" ja tem regua:
  `lerProjetosDaFila` (`requisitionService.js`, Etapa 255).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O extrato do material e o Historico de movimentacoes dizem de onde as pecas sairam | 1h | Etapa 261 (o "Saiu de" na tela Movimentacoes) mediu 1,1 h; aqui so leitura e duas telas | 1h | Etapa 294, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa294-saiu-de-no-extrato-e-projeto-na-requisicao.md` | horas.js, grupo "Etapa 294" | — | — | — |
| 2 | O detalhe da requisicao mostra o projeto | 45min | fatia de tela com leitura: Etapa 260 (tres fatias) 0,8 h | 45min | idem | idem (rateado) | — | — | — |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 294=Etapa 294|saiu de no extrato|saiu-de-no-extrato"`
