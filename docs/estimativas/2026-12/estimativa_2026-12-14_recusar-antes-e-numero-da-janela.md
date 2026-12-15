# Estimativa — recusar antes de baixar e número da janela (14/12/2026)

Itens 18 e 19 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes (letra D de `docs/almoxarifado-novidades-por-etapa.md`): item 1 = D (278) 1 e D (288) 2; item 2 = D (325) 1 e D (326) 1; item 3 = D (283) 1, D (285) 1 e D (288) 3; item 4 = D (365) 2 (próxima tarefa do plano da 366).
Régua: fatia de motor do almoxarifado (~1h15 a 1h30), mais folga por reproduzir antes.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Prateleira com lote / só o lote na conferência antes de baixar | 1h45 | motor | 1h45 | Etapa 368 | motor | 0,2 h (rateio de 0,7 h) | 30min | 5d3381fc, a6224de8 |
| 2 | Saldo negativo com lote e série de lote esvaziado | 1h45 | motor | 1h45 | Etapa 368 | motor | 0,2 h (rateio de 0,7 h) | 30min | 5d3381fc, a6224de8 |
| 3 | Número da janela conta as duas saídas | 1h15 | motor + tela | 1h15 | Etapa 369 | motor | 0,15 h (rateio de 0,7 h) | 30min | fbd92ef4, a6224de8 |
| 4 | Janela não deixa marcar séries a mais | 1h15 | tela | 1h15 | Etapa 369 | tela | 0,15 h (rateio de 0,7 h) | 30min | fbd92ef4, a6224de8 |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Recusar antes=Etapa 368;Numero da janela=Etapa 369"`

Fechamento (14/12/2026): Etapas 368 e 369 mediram 0,7 h juntas (0,6 + 0,1), rateadas pela estimativa; cada item ficou no minimo de 30 min. Realizado: 2h de 6h estimadas. Item 3: a divisao da saida em duas (D (283) 1, D (288) 3) nao se reproduziu e ficou registrada; o caso da separacao em prateleira bloqueada (D (285) 1) foi corrigido.
Verificacao depois das etapas (15/12/2026): test:api 783/785 (as 2 de Propostas que ja existiam), test:almoxarifado 44/44. Jest da tela e build NAO rodaram: o processo foi parado por falta de memoria na maquina; ficam pendentes.
Verificacao completada (15/12/2026): Jest da tela 325/325 suites, 4040/4040 testes; build "Compiled successfully".
