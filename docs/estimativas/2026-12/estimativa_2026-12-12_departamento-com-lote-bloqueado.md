# Estimativa 12/12/2026 — abono do lote impedido na fila do departamento

Fonte: "próxima tarefa detalhada" do plano da Etapa 336 (`docs/superpowers/plans/2026-12-12-compras-etapa336-estorno-apos-conversao.md`),
limite B139 (4). Escolhida sem consulta (regra "não pare"). O defeito é dedução pela leitura do código: medir na Fase 0 antes de prometer.

Régua: Etapas 335 (~0,7 h) e 336 (~0,7 h), mesmo serviço; dois pontos de chamada e um cálculo que já existe: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Abono do lote impedido na fila do departamento (chegada e Ajustar) | 1h | Etapas 335/336 | 1h | Etapa 337 | motor | ~0,6 h | 45min | `5533cb6c`, `645152c3` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Abono departamento=Etapa 337"
```

Fechamento (12/12/2026): Etapa 337 entregue; o defeito se reproduziu pela rota antes do conserto. O `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-12_departamento-com-lote-bloqueado.txt`.
