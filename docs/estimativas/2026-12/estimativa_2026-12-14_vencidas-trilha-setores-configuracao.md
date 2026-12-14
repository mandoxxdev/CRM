# Estimativa — vencidas, trilha do inventário, setores e configuração (14/12/2026)

Itens 8, 9, 26, 27 e 29 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: C411, C424, B33 (b), B41 de `docs/almoxarifado-novidades-por-etapa.md`; G9 de `docs/compras-novidades-por-etapa.md`.
`Financeiro.js` e `OrdensServicoComercial.js` têm commits do André e do mandoxxdev; não estão na lista de áreas do Matheus (Propostas, menu lateral, Lista de Preços).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Contas vencidas no Financeiro (C411) | 45min | fatia de tela | 45min | Etapa 358 | tela | — | — | — |
| 2 | OS cancelada fora das vencidas (C424) | 30min | ajuste | 30min | Etapa 358 | tela | — | — | — |
| 3 | Gestor lê a trilha do inventário (B33 b) | 45min | perfil + rota | 45min | Etapa 359 | perfil | — | — | — |
| 4 | Contagem dos setores só para quem administra (B41) | 30min | ajuste | 30min | Etapa 359 | rota | — | — | — |
| 5 | Regra de quem configura igual na tela e no servidor (G9) | 30min | ajuste | 30min | Etapa 359 | tela + rota | — | — | — |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Vencidas=Etapa 358;Permissoes=Etapa 359"`
