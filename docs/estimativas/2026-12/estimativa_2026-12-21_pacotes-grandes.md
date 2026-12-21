# Estimativa — pacotes grandes (21/12/2026)

Trocas grandes que ficaram fora de c4f35ba7 (21/12). Máquina local em Node 24; publicação (Dockerfile, Coolify) em node:20-alpine.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Node 22 no Dockerfile + puppeteer atual | 1h | pacote + PDF real | 1h | Pacotes 2 | pacote | 0,17 h (rateio de 0,6 h) | 30min | cd6966d4 |
| 2 | xlsx pela distribuição do fabricante (servidor e telas) | 45min | pacote | 45min | Pacotes 2 | pacote | 0,13 h (rateio de 0,6 h) | 30min | fd809aed |
| 3 | sqlite3 6 e archiver 8 | 45min | pacote | 45min | Pacotes 2 | pacote | 0,13 h (rateio de 0,6 h) | 30min | 965c66d2 |
| 4 | react-router 7 (ou opções de compatibilidade da 6) | 1h | pacote + telas | 1h | Pacotes 2 | pacote | 0,17 h (rateio de 0,6 h) | 30min | 27582e1c |

Fora: react-scripts (troca de ferramenta de build), estimativa própria.

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Pacotes 2=^Pacotes 2"`

Fechamento (21/12/2026): o horas.js mediu 0,6 h para o pacote; cada tarefa fecha no minimo de 30 min da regra. Realizado: 2h de 3h30. Verificacao: test:api 815/816 (a de Propostas), almoxarifado 44/44, telas 4215/4215, build ok; PDF de pedido e OS e zip do backup provados dentro da imagem nova.
