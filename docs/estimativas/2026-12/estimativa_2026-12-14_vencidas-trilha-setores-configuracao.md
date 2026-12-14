# Estimativa — vencidas, trilha do inventário, setores e configuração (14/12/2026)

Itens 8, 9, 26, 27 e 29 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: C411, C424, B33 (b), B41 de `docs/almoxarifado-novidades-por-etapa.md`; G9 de `docs/compras-novidades-por-etapa.md`.
`Financeiro.js` e `OrdensServicoComercial.js` têm commits do André e do mandoxxdev; não estão na lista de áreas do Matheus (Propostas, menu lateral, Lista de Preços).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Contas vencidas no Financeiro (C411) | 45min | fatia de tela | 45min | Etapa 358 | tela | ~0,55 h (rateio dos 0,9 h da 358) | 45min | `08d8a30c`, `60fa8189` |
| 2 | OS cancelada fora das vencidas (C424) | 30min | ajuste | 30min | Etapa 358 | tela | ~0,35 h (rateio) | 30min | `65972ca7`, `707d3bee` |
| 3 | Gestor lê a trilha do inventário (B33 b) | 45min | perfil + rota | 45min | Etapa 359 | perfil | ~0,1 h (rateio dos 0,2 h da 359) | 30min (minimo) | `4194c727`, `a41903c2` |
| 4 | Contagem dos setores só para quem administra (B41) | 30min | ajuste | 30min | Etapa 359 | rota | ~0,05 h (rateio) | 30min (minimo) | `13a42673` |
| 5 | Regra de quem configura igual na tela e no servidor (G9) | 30min | ajuste | 30min | Etapa 359 | tela + rota | ~0,05 h (rateio) | 30min (minimo) | `76ba06f7`, `5ab2e979` |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Vencidas=Etapa 358;Permissoes=Etapa 359"`

Fechamento (14/12/2026): estimado 3h, realizado 2h45 (horas.js: 358 0,9 h, 359 0,2 h; minimo de 30 min por tarefa).
