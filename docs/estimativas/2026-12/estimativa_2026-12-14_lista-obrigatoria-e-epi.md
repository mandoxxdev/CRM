# Estimativa — lista obrigatória em mais tipos, validade e devolução de EPI (14/12/2026)

Itens 7, 10 e 11 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: B1721/B1730 e plano da 359 (item 7); `specs/modulo-almoxarifado/25-entrega-epi/README.md` (devolução B1167; validade de uso).
Respostas nossas (decisão do André, 14/12): dias de uso no cadastro do EPI no **Compras** (regra do cadastro); devolução vai para a **Quarentena** e a ficha marca "devolvido em".

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Lista obrigatória p/ estorno, bloqueio, desbloqueio, devolução | 1h30 | Etapas 342-343 | 1h30 | Etapa 360 | config + rotas + tela | 0,8 h | 1h | `58d10706`, `86a6ae4d`, `17edba0a` |
| 2 | Validade de uso do EPI e alerta de troca | 2h30 | feature 25 | 2h30 | Etapa 361 | cadastro Compras + ficha + alerta | 0,8 h | 1h | `e0fae98c`, `a3824c49`, `11372b57` |
| 3 | Devolução de EPI | 2h30 | feature 25 + devolução | 2h30 | Etapa 362 | motor + ficha | 0,8 h | 1h | `7d5c6797`, `b8d71d89`, `1918b3eb`, `72e0520c` |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Lista obrigatoria=Etapa 360;Validade EPI=Etapa 361;Devolucao EPI=Etapa 362"`

Fechamento (14/12/2026): estimado 6h30, realizado 3h (horas.js: 360, 361 e 362 com 0,8 h cada).
