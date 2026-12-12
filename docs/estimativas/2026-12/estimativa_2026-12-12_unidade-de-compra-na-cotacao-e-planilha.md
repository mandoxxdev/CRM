# Estimativa 12/12/2026 — unidade de compra no pedido gerado da cotação e da planilha

Fonte: "próxima tarefa detalhada" do plano da Etapa 338 (`docs/superpowers/plans/2026-12-12-compras-etapa338-aviso-de-unidade-no-recebimento.md`),
a outra metade da D-330. Escolhida sem consulta (regra "não pare").

Régua: Etapas 330 (~0,2 h) e 338 (~0,8 h); dois chamadores do mesmo `resolverItens`, um modo "sugerida, sem exigir" e testes de
integração que mudam de expectativa: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Cotação e planilha geram linhas com a unidade de compra sugerida | 1h | Etapas 330/338 | 1h | Etapa 339 | servidor + documento | ~0,6 h | 45min | `f00378a6`, `c746e9d7` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Unidade na cotacao=Etapa 339"
```

Fechamento (12/12/2026): Etapa 339 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-12_unidade-de-compra-na-cotacao-e-planilha.txt`.
