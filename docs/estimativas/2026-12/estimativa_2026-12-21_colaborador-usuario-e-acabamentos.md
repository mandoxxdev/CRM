# Estimativa — colaborador ligado ao usuário e acabamentos (21/12/2026)

Próxima tarefa do plano 380 (B1905) e dois menores da fila (frases com códigos, D (380); casaBusca do Operacional, B1913).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | colaboradores.usuario_id + regra da própria hora extra | 1h | coluna + regra + tela | 1h | Continuacao 3 | pacote | 0,40 h (rateio de 0,8 h) | 30min | ddb19d0f |
| 2 | Frases de validação com códigos | 30min | texto + testes | 30min | Continuacao 3 | pacote | 0,20 h (rateio de 0,8 h) | 30min | 3f613e0b, 1d8c8eb0, 26c1a56d |
| 3 | casaBusca do Operacional sem acento | 30min | tela | 30min | Continuacao 3 | pacote | 0,20 h (rateio de 0,8 h) | 30min | 02fe51f0 |

Medir: `horas.js --desde 2026-12-20 --ate 2026-12-26 --autor "Andre Melo" --grupos "Continuacao 3=^Continuacao 3"`

Fechamento (22/12/2026): o horas.js mediu 0,8 h para o pacote (Etapa 381, com a correcao de 3 testes que liam a frase antiga por regex); cada tarefa fecha em 30 min. Realizado: 1h30 de 2h. Verificacao: test:api 822/823 (a de Propostas), almoxarifado 44/44, validation, safealter e sqlite ok, telas 4236/4236, build ok.
