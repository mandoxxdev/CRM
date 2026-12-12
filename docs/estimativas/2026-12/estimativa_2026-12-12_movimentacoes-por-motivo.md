# Estimativa 12/12/2026 — relatório "Movimentações por motivo" (almoxarifado)

Fonte: mapa `specs/modulo-almoxarifado/README.md`, feature 01 (🟡) — item aberto do checklist dos motivos (Etapa 66):
*"indicador/gráfico 'movimentações por motivo' — o mínimo foi a coluna e o filtro"*. Medido no código: existem
`ajustes-por-motivo` (Etapa 67, só AJUSTE) e `perdas-por-motivo` (Etapa 129, só PERDA); nenhum relatório agrupa os outros tipos
que aceitam o motivo do cadastro (entradas manuais, saídas, transferência, retrabalho...). A tela de Relatórios monta a lista e o
formulário a partir do registro, então o relatório novo aparece sem mexer no client. Escolhida sem consulta (regra "não pare"),
fatia visível.

Régua: Etapas 334 a 339 mediram 0,6 a 1,2 h cada; relatório no molde de `perdas-por-motivo` (registro + função + dispatcher +
teste + contagem do registro + documentação): 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Relatório Movimentações por motivo | 1h | Etapas 334-339 | 1h | Etapa 340 | relatório do registro + documento | ~0,6 h | 45min | `03e35692`, `d54098ca` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Movimentacoes por motivo=Etapa 340"
```

Fechamento (12/12/2026): Etapa 340 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-12_movimentacoes-por-motivo.txt`.
