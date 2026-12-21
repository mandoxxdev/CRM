# Estimativa — Almoxarifado: buscas, rascunho e acabamento (21/12/2026)

Itens 25 a 31 do plano da semana (6h15 no plano; recalibrado pelos grupos de 21/12).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Busca em movimentações | 30min | tela | 30min | Almoxarifado 1 | pacote | 0,11 h (rateio de 0,9 h) | 30min | f49872fc, 83ab357b |
| 2 | Busca em devoluções, inspeções e remessas | 45min | consulta + tela | 45min | Almoxarifado 1 | pacote | 0,16 h (rateio de 0,9 h) | 30min | f49872fc, 9040dad4 |
| 3 | Editar rascunho da requisição | 45min | regra + tela | 45min | Almoxarifado 1 | pacote | 0,16 h (rateio de 0,9 h) | 30min | 40b67880 |
| 4 | Todas as prateleiras na Fila | 30min | consulta + tela | 30min | Almoxarifado 1 | pacote | 0,11 h (rateio de 0,9 h) | 30min | a0043c3d |
| 5 | Histórico de manutenções | 30min | tela | 30min | Almoxarifado 1 | pacote | 0,11 h (rateio de 0,9 h) | 30min | 7169f005 |
| 6 | EPI: devolução em parte e desfazer | 45min | estoque + tela | 45min | Almoxarifado 1 | pacote | 0,16 h (rateio de 0,9 h) | 30min | 4f90c6cc, 1f85fd8c, 83ab357b |
| 7 | Ajustes nas telas | 30min | tela | 30min | Almoxarifado 1 | pacote | 0,11 h (rateio de 0,9 h) | 30min | dbaeae26, 0e7e25f9 |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Almoxarifado 1=^Almoxarifado 1"`

Fechamento (21/12/2026): o horas.js mediu 0,9 h para o pacote (Etapa 377); cada tarefa fecha no minimo de 30 min da regra. Realizado: 3h30 de 4h15. Verificacao: test:api 811/812 (a de Propostas), almoxarifado 44/44, telas 4194/4196 (2 de MateriaisAlmoxarifado com a maquina carregada; 29/29 sozinhas, arquivo nao tocado), build ok.
