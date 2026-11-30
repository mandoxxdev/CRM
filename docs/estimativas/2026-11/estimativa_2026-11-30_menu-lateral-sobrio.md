# Estimativa 30/11/2026 — menu lateral sobrio

Pedido (print do menu lateral com os ladrilhos coloridos e o item ativo preto com contorno azul): "Isso ficou muito infantil sabe? oq
fazer para melhorar?".

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Menu lateral sobrio | 30min | ajuste de tela so de CSS | 30min | — | 074406d (fundo liso, ~15min) | — | — | — |

Medido antes: apple-telas.css (bloco "Barra lateral com vida", 24/11) pinta cada icone num ladrilho de cor (--nav-cor por nth-of-type);
apple-desktop.css: item ativo com o fundo --ds-ink (preto); o contorno azul e o foco do clique.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Menu=menu lateral"`
