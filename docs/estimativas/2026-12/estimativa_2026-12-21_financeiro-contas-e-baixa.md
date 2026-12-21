# Estimativa — Financeiro: contas e baixa (21/12/2026)

Itens 1 a 3 do plano da semana de 20 a 26/12.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Contas a pagar: criar e editar | 2h | tela + regra novas | 2h | Financeiro 1 | cadastro no Compras | 0,09 h (rateio de 0,2 h) | 30min | cff82763, 55f21c92 |
| 2 | Contas a receber: criar e editar | 1h | reaproveita o 1 | 1h | Financeiro 1 | fatia | 0,04 h (rateio de 0,2 h) | 30min | cff82763, 55f21c92 |
| 3 | Dar baixa e desfazer | 1h30 | regra + tela + painel | 1h30 | Financeiro 1 | fatia | 0,07 h (rateio de 0,2 h) | 30min | 24260a72, cff82763, 55f21c92 |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Financeiro 1=^Financeiro 1"`

Fechamento (21/12/2026): o horas.js mediu 0,2 h para o pacote (Etapa 372); cada tarefa fecha no minimo de 30 min da regra. Realizado: 1h30 de 4h30. Verificacao: test:api 799/800 (a de Propostas), almoxarifado 44/44, telas 4097/4097, build ok. Regua: tela de cadastro nova em pacote saiu bem abaixo da estimativa; os proximos grupos devem usar esta medida.
