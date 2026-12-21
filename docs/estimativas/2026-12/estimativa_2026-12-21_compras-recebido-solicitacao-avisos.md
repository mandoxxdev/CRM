# Estimativa — Compras: recebido, solicitação e avisos (21/12/2026)

Itens 15 a 19 do plano da semana (4h15 no plano; recalibrado pelos grupos do Financeiro de 21/12).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Recebido por pedido | 45min | consulta + tela | 45min | Compras 1 | pacote | 0,07 h (rateio de 0,3 h) | 30min | d20b362d |
| 2 | Solicitação vira pedido | 1h | regra + tela | 1h | Compras 1 | pacote | 0,09 h (rateio de 0,3 h) | 30min | d20b362d |
| 3 | Aviso de pedido não aprovado | 30min | aviso | 30min | Compras 1 | pacote | 0,05 h (rateio de 0,3 h) | 30min | df922ffd |
| 4 | Nome do pedido de cotação | 30min | tela | 30min | Compras 1 | pacote | 0,05 h (rateio de 0,3 h) | 30min | 10c95178 |
| 5 | Número da OS sugerido | 30min | rota + tela | 30min | Compras 1 | pacote | 0,05 h (rateio de 0,3 h) | 30min | b49797ef |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Compras 1=^Compras 1"`

Fechamento (21/12/2026): o horas.js mediu 0,3 h para o pacote (Etapa 375); cada tarefa fecha no minimo de 30 min da regra. Realizado: 2h30 de 3h15. Verificacao: na rodada inteira, test:api 804/806 (a de Propostas e uma regua que fixava o texto da linha da rota da OS, ajustada e verde sozinha depois), almoxarifado 44/44, telas 4161/4163 (2 de MateriaisAlmoxarifado cairam com a maquina carregada; 29/29 sozinhas), build ok.
