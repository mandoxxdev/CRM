# Estimativa — Financeiro: vencimento, caixa e relatórios (21/12/2026)

Itens 4 a 7 do plano da semana de 20 a 26/12.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Vencimento da conta da nota pela condição do pedido | 1h | regra | 1h | Financeiro 2 | fatia | 0,06 h (rateio de 0,3 h) | 30min | 0a935f7b, 1e9b00f5 |
| 2 | Fluxo de caixa e bancos | 1h45 | tela + regra | 1h45 | Financeiro 2 | cadastro | 0,11 h (rateio de 0,3 h) | 30min | f26f8a3f, fc8f3376 |
| 3 | Relatórios de contas | 1h30 | tela + consulta | 1h30 | Financeiro 2 | fatia | 0,10 h (rateio de 0,3 h) | 30min | f26f8a3f, fc8f3376 |
| 4 | Exportar fluxo de caixa | 30min | ajuste | 30min | Financeiro 2 | ajuste | 0,03 h (rateio de 0,3 h) | 30min | fc8f3376 |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Financeiro 2=^Financeiro 2"`

Fechamento (21/12/2026): o horas.js mediu 0,3 h para o pacote (Etapa 373); cada tarefa fecha no minimo de 30 min da regra. Realizado: 2h de 4h45. Verificacao: test:api 801/802 (a de Propostas), almoxarifado 44/44, telas 4118/4118, build ok.
