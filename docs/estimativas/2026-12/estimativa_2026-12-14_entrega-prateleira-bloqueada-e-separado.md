# Estimativa — entrega com prateleira bloqueada e peças já separadas (14/12/2026)

Itens 12-15 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: C570, C571, D (292) 1, D (284) 1 e 2 em `docs/almoxarifado-novidades-por-etapa.md`; plano da 364 (próxima tarefa: medir se a entrega já recusa a prateleira bloqueada).
Resposta nossa (D (292) 1): o lote sai em pedaços, pulando a prateleira bloqueada; se não der, recusa antes de baixar.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Entrega pula prateleira bloqueada + botão apagado (C570, C571) | 1h45 | motor/trava | 1h45 | Etapa 365 | motor + tela | — | — | — |
| 2 | "Sai de" desconta o separado de outro item (D (284) 1) | 1h30 | motor | 1h30 | Etapa 366 | motor | — | — | — |
| 3 | Saída por série respeita as separadas (D (284) 2) | 1h30 | motor | 1h30 | Etapa 366 | motor | — | — | — |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Prateleira bloqueada=Etapa 365;Separado=Etapa 366"`
