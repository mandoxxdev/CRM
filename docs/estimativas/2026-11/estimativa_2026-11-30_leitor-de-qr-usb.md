# Estimativa 30/11/2026 — leitor de QR por USB

Pedido do Andre (30/11): deixar planejado o leitor USB antes da compra. Spec: `specs/modulo-almoxarifado/24-mobilidade/leitor-usb.md`.
Planejado, nao iniciado. Regua: horas.js (tempo medido, sem parte fixa); ajustes de tela da semana de 23/11 mediram 30 min a 1h.

| # | Tarefa | Execucao estimada | Informado | Etapa/plano | Medido antes | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|
| 1 | Tela Scanner aceita o leitor USB | 1h | 1h | — | `ScannerAlmoxarifado.js:119-136,233` (caixa so no erro); `maiusculasNosFormularios.js:38-58` (sobe o link) | — | — | — |
| 2 | Ler o QR em qualquer tela (opcional) | 1h30 | 1h30 | — | nenhum ouvinte global de teclado hoje | — | — | — |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde AAAA-MM-DD --ate AAAA-MM-DD --grupos "Leitor USB=leitor|Scanner"`
