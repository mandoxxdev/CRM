# Estimativa — pacotes grandes (21/12/2026)

Trocas grandes que ficaram fora de c4f35ba7 (21/12). Máquina local em Node 24; publicação (Dockerfile, Coolify) em node:20-alpine.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Node 22 no Dockerfile + puppeteer atual | 1h | pacote + PDF real | 1h | Pacotes 2 | pacote | — | — | — |
| 2 | xlsx pela distribuição do fabricante (servidor e telas) | 45min | pacote | 45min | Pacotes 2 | pacote | — | — | — |
| 3 | sqlite3 6 e archiver 8 | 45min | pacote | 45min | Pacotes 2 | pacote | — | — | — |
| 4 | react-router 7 (ou opções de compatibilidade da 6) | 1h | pacote + telas | 1h | Pacotes 2 | pacote | — | — | — |

Fora: react-scripts (troca de ferramenta de build), estimativa própria.

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Pacotes 2=^Pacotes 2"`
