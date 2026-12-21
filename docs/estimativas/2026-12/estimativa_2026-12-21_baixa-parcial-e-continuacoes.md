# Estimativa — baixa em parte e continuações (21/12/2026)

Depois do plano da semana (31 itens, 15h30 realizadas em 21/12). Ordem dita ao André: baixa em parte, pacotes, segurança, continuações; a baixa no fluxo de caixa espera a resposta da B1834. Próximas tarefas dos planos 372, 375, 376 e 377.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Baixa em parte (pagamentos por conta) | 1h | tabela + regra + tela | 1h | Continuacao | pacote | 0,09 h (rateio de 0,3 h) | 30min | e4603974, d2e07d32 |
| 2 | Juros, multa e desconto | 30min | regra + tela | 30min | Continuacao | pacote | 0,05 h (rateio de 0,3 h) | 30min | e4603974, d2e07d32 |
| 3 | Falta receber e recebido na planilha | 30min | consulta + tela | 30min | Continuacao | pacote | 0,05 h (rateio de 0,3 h) | 30min | 7677bd7d |
| 4 | Frota: checklist, multas, planilha por veículo | 45min | consulta + tela | 45min | Continuacao | pacote | 0,07 h (rateio de 0,3 h) | 30min | f7551ed6 |
| 5 | Busca sem acento | 30min | consulta | 30min | Continuacao | pacote | 0,05 h (rateio de 0,3 h) | 30min | 04a4476a |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Continuacao=^Continuacao"`

Fechamento (21/12/2026): o horas.js mediu 0,3 h para o pacote (Etapa 378, tres frentes em paralelo); cada tarefa fecha no minimo de 30 min da regra. Realizado: 2h30 de 3h15. Verificacao: test:api 815/816 (a de Propostas), almoxarifado 44/44, telas 4213/4215 (as 2 intermitentes de Materiais, corrigidas no teste em seguida), build ok.
