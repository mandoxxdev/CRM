# Estimativa — continuações, 2ª parte (21/12/2026)

Próximas tarefas escritas nos planos 379 (validação), 378 (financeiro, almoxarifado, compras, frota).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Rótulos nas mensagens de validação do Almoxarifado | 45min | regra + 18 testes | 45min | Continuacao 2 | pacote | 0,10 h (rateio de 0,4 h) | 30min | abd6a858 |
| 2 | Relatório pela data do pagamento | 45min | consulta + tela | 45min | Continuacao 2 | pacote | 0,10 h (rateio de 0,4 h) | 30min | e4754413 |
| 3 | Filtros locais sem acento | 30min | tela | 30min | Continuacao 2 | pacote | 0,07 h (rateio de 0,4 h) | 30min | d0481cc3 |
| 4 | Recebido por item no Excel | 30min | planilha | 30min | Continuacao 2 | pacote | 0,07 h (rateio de 0,4 h) | 30min | 10626137 |
| 5 | Km fora do normal no portal | 30min | regra + tela | 30min | Continuacao 2 | pacote | 0,07 h (rateio de 0,4 h) | 30min | ae2986ee |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Continuacao 2=^Continuacao 2"`

Fechamento (21/12/2026): o horas.js mediu 0,4 h para o pacote (Etapa 380); cada tarefa fecha em 30 min. Realizado: 2h30 de 3h. Verificacao: test:api 820/822 (a de Propostas e centroCusto, que fixava o nome interno do campo, corrigido em seguida junto com test:validation 4/4), almoxarifado 44/44, telas 4232/4232, build ok.
