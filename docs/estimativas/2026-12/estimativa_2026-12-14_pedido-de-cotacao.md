# Estimativa — pedido de cotação no Compras (14/12/2026)

Item 28 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fonte: B99 em `docs/compras-novidades-por-etapa.md` (o "pedido de cotação" ficou descartado em 01/12 até a compradora pedir; a projeção decidiu a versão simples, sem convite a fornecedor, reversível).
Régua: alteração de cadastro no Compras (~1h a 1h30) — tabela nova pequena + vínculo na cotação + filtro e botão na aba que reaproveita a tela Comparar cotações (Etapa 304).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Pedido de cotação (nome, prazo) e vínculo da cotação | 1h15 | cadastro Compras | 1h15 | Etapa 367 | cadastro | 0,45 h (rateio de 0,9 h) | 30min | 9c357cc1, 91127a0b, ce9aab19, d13086c8 |
| 2 | Filtro por pedido na aba e comparar todas | 1h15 | tela Compras | 1h15 | Etapa 367 | tela | 0,45 h (rateio de 0,9 h) | 30min | 09feb1fe, ce9aab19, d13086c8 |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Pedido de cotacao=Etapa 367"`

Fechamento (14/12/2026): Etapa 367 mediu 0,9 h, rateada igual entre os dois itens. Realizado: 1h de 2h30 estimadas.
