# Estimativa — Frota: alertas, filtros e datas (21/12/2026)

Itens 20 a 24 do plano da semana (3h15 no plano; recalibrado pelos grupos de 21/12).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Saída sem retorno | 30min | alerta | 30min | Frota 1 | pacote | 0,15 h (rateio de 0,8 h) | 30min | b6243887, 38455801 |
| 2 | Filtro por veículo e período | 45min | consulta + tela | 45min | Frota 1 | pacote | 0,20 h (rateio de 0,8 h) | 30min | b6243887, 38455801 |
| 3 | Datas brasileiras | 30min | tela | 30min | Frota 1 | pacote | 0,15 h (rateio de 0,8 h) | 30min | 38455801 |
| 4 | Ver todos os alertas | 30min | tela | 30min | Frota 1 | pacote | 0,15 h (rateio de 0,8 h) | 30min | b6243887, 38455801 |
| 5 | Consumo alto da máquina | 30min | alerta | 30min | Frota 1 | pacote | 0,15 h (rateio de 0,8 h) | 30min | b6243887 |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Frota 1=^Frota 1"`

Fechamento (21/12/2026): o horas.js mediu 0,8 h para o pacote (Etapa 376); cada tarefa fecha no minimo de 30 min da regra. Realizado: 2h30 de 2h45. Verificacao: test:api 806/807 (a de Propostas), almoxarifado 44/44, telas 4171/4171, build ok.
