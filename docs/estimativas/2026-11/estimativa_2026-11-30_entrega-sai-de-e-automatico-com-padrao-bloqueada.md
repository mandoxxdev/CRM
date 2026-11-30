# Estimativa 30/11/2026 — entrega com "Sai de" e automatico do mesmo material, padrao bloqueada (C562)

Origem: a "proxima tarefa detalhada" do plano da Etapa 277. Etapa 278.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Entrega com "Sai de" num item e automatico no outro do mesmo material, padrao bloqueada, recusa antes de baixar (C562) | 1h | fatia de motor do almoxarifado (Etapa 277: estimada 45min, medida ~49min, realizado 1h; Etapa 276: 45 min) | 1h | 278 | a previa da padrao da 277 (C561), agora simulando as baixas com endereco | ~20min | 30min | 2d4cae63, 6eedb380, 7d9fd507, 1582e5a5 |

Medido antes de estimar (30/11, teste executado sobre `54d62bf7`): no `entregaComPadraoBloqueada.api.test.js`, X 5 em P01 (padrao livre),
Y sem controle de lote com padrao PB bloqueada, 4 em P01 (2 guardadas por outra requisicao) e 3 em A01; requisicao X 2, Y 2 com "Sai de"
P01, Y 3 no automatico -> 400 `"<Y>: Localizacao Z277PB-01 esta bloqueada"` com entregue `[2, 2, 0]` (X 5 -> 3, P01 de Y 4 -> 2). So com Y
(dois itens): o mesmo, `[2, 0]`. A descricao do plano da 277 estava certa. A previa da 277 pula o material que tem pedaco com origem; o
conserto e ler as fatias do automatico com as linhas descontadas do que os pedacos com origem tiram antes (passada 0), em vez de pular.

Um pouco acima da 277 (45min) porque a previa passa a simular as baixas com endereco do mesmo material, e a 277 realizou 1h.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Entrega=padrao bloqueada|padrão bloqueada|C562"`

Fechamento (30/11): horas.js mediu 0,3 h (2d4cae63 ~2, 6eedb380 ~9, 7d9fd507 ~6, 1582e5a5 ~3), arredondado para 30min (o minimo). Ficou abaixo
do estimado: a simulacao coube num parametro opcional da leitura que ja existia e o conserto passou de primeira; a revisao final so acrescentou
um teste. Estimado 1h, realizado 30min.
