# Estimativa — devolução de EPI na lista, OS reaberta, reserva em lote bloqueado (14/12/2026)

Complemento da Etapa 362 (D (362) 3) e itens 16 e 17 da projeção `estimativa_2026-12-14_projecao-da-semana`. Fontes: plano da 362 (próxima tarefa); C427 (novidades almox); B141 (3) / linha 48 de `specs/modulo-compras/README.md`.
Item 12 da projeção (C570) já estava resolvido na Etapa 287 — sai da fila.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Devolução de EPI na lista e no relatório | 1h30 | Etapa 361 (0,8 h) | 1h30 | Etapa 363 | tela + rota | 0,2 h | 30min (minimo) | `672ba1be`, `f0ea64f9`, `cf162991` |
| 2 | OS reaberta reserva de novo (C427) | 1h30 | Etapa 335 | 1h30 | Etapa 364 | motor de reserva | ~0,55 h (rateio dos 0,9 h da 364) | 45min | `f1236667`, `964941bb`, `51562a5f` |
| 3 | Reserva em lote bloqueado contada uma vez (B141 (3)) | 1h | Etapa 337 | 1h | Etapa 364 | motor | ~0,35 h (rateio) | 30min | `3ff0d0e3` |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Devolucao na lista=Etapa 363;Reserva=Etapa 364"`

Fechamento (14/12/2026): estimado 4h, realizado 1h45 (horas.js: 363 0,2 h, 364 0,9 h).
