# Estimativa 12/12/2026 — estorno da nota depois da conversão na aprovação

Fonte: "próxima tarefa detalhada" do plano da Etapa 335 (`docs/superpowers/plans/2026-12-12-compras-etapa335-lote-liberado-do-item-dividido.md`),
limite B137, o último da RN-PC.18. Escolhida sem consulta (regra "não pare").

Régua: Etapas 334 (~1,2 h) e 335 (~0,7 h), motor do mesmo serviço. Esta mexe na aprovação (várias reservas por item) e no estorno, sob as
duas travas: 1h30.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Reserva da aprovação repartida por nota; estorno solta a parte da nota | 1h30 | Etapas 334/335 | 1h30 | Etapa 336 | motor | ~0,7 h | 45min | `bb627d0d`, `94fc4b65` |

Total: 1h30.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Estorno convertida=Etapa 336"
```

Fechamento (12/12/2026): Etapa 336 entregue; o `horas.js` mediu ~0,7 h. Realizado 45min.
Conclusao: `conclusao_2026-12-12_desfazer-nota-de-item-dividido.txt`.
