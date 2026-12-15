# Estimativa — saldo sem lote e fila (15/12/2026)

Próximas tarefas detalhadas dos planos das Etapas 368 e 369. Fontes (letra D de `docs/almoxarifado-novidades-por-etapa.md`): item 1 = D (368) 2 (guarda sem lote na B1812); item 2 = D (369) 4 (e D (369) 1, teto com saldo sem lote); item 3 = D (369) 5 (`dividirAteABloqueadaNaFila` com dois itens).
Régua: Etapas 365-369 mediram 0,1 a 0,7 h por etapa; fatia de motor ~1h15 a 1h30.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Guarda sem lote recusa antes de baixar | 1h30 | motor | 1h30 | Etapa 370 | motor | 0,3 h | 30min | a7570c10, 41b0e3d3 |
| 2 | Número da janela com saldo sem lote | 1h15 | motor + tela | 1h15 | Etapa 371 | motor | 0,33 h (rateio de 0,6 h) | 30min | a31f2c29, edda2b38, 548ba8d3 |
| 3 | Fila com dois itens da prateleira bloqueada | 1h | leitura | 1h | Etapa 371 | leitura | 0,27 h (rateio de 0,6 h) | 30min | a31f2c29, edda2b38, 548ba8d3 |

Medir: `horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Guarda sem lote=Etapa 370;Janela e fila=Etapa 371"`

Fechamento (15/12/2026): Etapa 370 mediu 0,3 h e a 371 mediu 0,6 h (rateada pela estimativa entre os itens 2 e 3); cada item no minimo de 30 min. Realizado: 1h30 de 3h45. Verificacao: test:api 785/787 (as 2 de Propostas), test:almoxarifado 44/44, Jest 325/4040, build ok.
