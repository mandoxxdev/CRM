# Estimativa — OS de lista, aviso de material de cliente, filtro Baixo (14/12/2026)

Itens 2, 3 e 4 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: C426, C430, C398 de `docs/almoxarifado-novidades-por-etapa.md`.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | OS de lista na requisição (C426) | 1h30 | Etapas 341, 343 | 1h30 | Etapa 354 | rota + tela | 0,4 h | 30min | `4171803a`, `895eef56` |
| 2 | Aviso de material de cliente sem reserva (C430) | 45min | Etapa 338 | 45min | Etapa 355 | tela | ~0,1 h (rateio dos 0,2 h da 355) | 30min (minimo) | `7787892e`, `3a123954` |
| 3 | Filtro "Baixo" em Materiais (C398) | 45min | Etapa 343 | 45min | Etapa 355 | tela + filtro | ~0,1 h (rateio) | 30min (minimo) | `742f1356`, `3a123954` |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "OS de lista=Etapa 354;Aviso e filtro=Etapa 355"`

Fechamento (14/12/2026): estimado 3h, realizado 1h30 (horas.js: 354 0,4 h, 355 0,2 h).
