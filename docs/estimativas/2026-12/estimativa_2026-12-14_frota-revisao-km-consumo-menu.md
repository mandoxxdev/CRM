# Estimativa — Frota: revisões, km, consumo e menu (14/12/2026)

Itens 20-25 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: C412 (novidades almox), docs/frotas/novidades-por-etapa.md C5, D13, C22, B36/D10, D12; specs/modulo-frotas/README.md.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Revisão antiga para de alertar (C412) | 45min | fatia de tela/regra | 45min | Etapa 356 | regra + tela | — | — | — |
| 2 | Tirar "Novo Checklist" do menu (C5) | 30min | ajuste de tela | 30min | Etapa 356 | tela | — | — | — |
| 3 | Consumo em "Meus registros" (D13) | 45min | fatia de tela | 45min | Etapa 356 | tela | — | — | — |
| 4 | Menu sem recarregar (C22) | 45min | fatia de tela | 45min | Etapa 356 | tela | — | — | — |
| 5 | Km menor nas telas do gestor (B36, D10) | 1h30 | Etapa 341 | 1h30 | Etapa 357 | rota + tela | — | — | — |
| 6 | Consumo esperado da máquina (D12) | 1h30 | Etapa 342 | 1h30 | Etapa 357 | campo + alerta | — | — | — |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Frota A=Etapa 356;Frota B=Etapa 357"`
