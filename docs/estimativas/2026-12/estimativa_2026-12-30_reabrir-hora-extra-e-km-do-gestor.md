# Estimativa 30/12/2026 — reabrir hora extra (B1839 b) e km muito maior no gestor (B1915) — Etapa 388

Decisões respondidas pelo André em 30/12/2026 (letra B: B1834 a, B1839 b, B1841 a, B1915 ok + gestor, B1916 não).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Reabrir hora extra com motivo | 1h30 | Etapa 374/379 hora extra (regra + tela + histórico) | 1h30 | Etapa 388 | mudança com regra, permissão e tela | 0,66 h (rateio de 1,1 h) | 45min | 239c0849, ca746adf, 2585d308, 0822dd62 |
| 2 | km muito maior nas telas do gestor | 1h | Etapa 380 (portal), função já existe | 1h | Etapa 388 | fiação + tela | 0,44 h (rateio de 1,1 h) | 30min | 80d6c7c9, 3dd75c16, 0822dd62 |

`--grupos "Reabrir=^Reabrir hora extra;KmGestor=^Km do gestor"`

Fechamento: horas.js de 30/12 mediu Reabrir 0,3 h + Km do gestor 0,1 h + Clique na tela 0,7 h (o clique das duas) = 1,1 h, rateado 1,5:1 pela estimativa.
