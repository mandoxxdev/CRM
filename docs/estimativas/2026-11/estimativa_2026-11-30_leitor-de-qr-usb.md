# Estimativa 30/11/2026 — leitor de QR por USB

Pedido do Andre (30/11): deixar planejado o leitor USB antes da compra. Spec: `specs/modulo-almoxarifado/24-mobilidade/leitor-usb.md`.
Planejado, nao iniciado. Regua: horas.js (tempo medido, sem parte fixa); ajustes de tela da semana de 23/11 mediram 30 min a 1h.

| # | Tarefa | Execucao estimada | Informado | Etapa/plano | Medido antes | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|
| 1 | Tela Scanner aceita o leitor USB | 1h | 1h | Etapa 279, `docs/superpowers/plans/2026-11-30-almoxarifado-etapa279-leitor-de-qr-usb.md` | `ScannerAlmoxarifado.js:119-136,233` (caixa so no erro); `maiusculasNosFormularios.js:38-58` (sobe o link) | 0,8 h (horas.js, grupo "Leitor USB", inclui o planejamento `54d62bf7`) | 1h | `54d62bf7`, `13c8534b`, `393e37a9`, `a9f6cc4b`, `a39b70df`, `cf152c88` |
| 2 | Ler o QR em qualquer tela (opcional) | 1h30 | 1h30 | — (nao feito, opcional) | nenhum ouvinte global de teclado hoje | — | — | — |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde AAAA-MM-DD --ate AAAA-MM-DD --grupos "Leitor USB=leitor|Scanner"`

## Fechamento (30/11/2026)

Item 1 feito na Etapa 279: execucao medida 0,8 h pelo horas.js (`--desde 2026-11-30 --ate 2026-11-30 --grupos "Leitor USB=leitor|Scanner"`,
medida depois do commit de fechamento `cf152c88`) → realizado 1h (arredondado para cima). Item 2 nao feito (opcional).
Conclusao para o WhatsApp: `conclusao_2026-11-30_leitor-de-qr-usb.txt`.
