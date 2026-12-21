# Estimativa — segurança, 2ª parte (21/12/2026)

Achados da análise de 21/12 que não são de Propostas. Onde havia pergunta aberta, vale o caminho reversível (decisão do André de 14/12). Complemento da semana de 14 a 19/12, feito em 21/12.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | CPF e salário dos colaboradores | 45min | regra + tela | 45min | Seguranca 2 | fatia | 0,11 h (rateio de 0,8 h) | 30min | a5b03efc |
| 2 | Lista de requisições por setor | 45min | regra | 45min | Seguranca 2 | fatia | 0,11 h (rateio de 0,8 h) | 30min | 9a20aee3 |
| 3 | Super altera super (B853) | 45min | regra + tela | 45min | Seguranca 2 | fatia | 0,11 h (rateio de 0,8 h) | 30min | c2f432be |
| 4 | Fotos com link assinado (fornecedores, materiais de escritório) | 1h15 | regra + telas | 1h15 | Seguranca 2 | fatia | 0,19 h (rateio de 0,8 h) | 30min | 5f31d936 |
| 5 | Mensagem de erro genérica | 1h | regra | 1h | Seguranca 2 | fatia | 0,15 h (rateio de 0,8 h) | 30min | f49aaecf |
| 6 | Gerador de PDF comum isolado | 45min | regra | 45min | Seguranca 2 | fatia | 0,11 h (rateio de 0,8 h) | 30min | ed7f882d |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Seguranca 2=^Seguranca 2"`

Fechamento: feito em 21/12/2026, como complemento da semana de 14 a 19/12. O horas.js mediu 0,8 h para as seis tarefas em pacote; cada uma fecha no minimo de 30 min da regra. Realizado: 3h de 5h15. Verificacao: test:api 798/799 (a de Propostas), almoxarifado 44/44, telas 4066/4066, build ok. Fechamento em ac7e45c0.
