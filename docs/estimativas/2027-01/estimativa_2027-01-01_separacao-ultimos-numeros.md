# Estimativa 01/01/2027 — separacao, os ultimos numeros (2h30)

Proxima tarefa detalhada do plano da 390 (`docs/superpowers/plans/2027-01-01-almoxarifado-etapa390-casos-que-sobraram.md`): itens 1 (D (389) 2)
e 2 (D (390) 2). Regua: 389 e 390 (estimadas em 1h15-1h30 por fatia; mediram 0,2-0,3 h cada com um agente).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Teto da origem sem lote com outras prateleiras (D (389) 2) | 1h15 | 389/390 | 1h15 | 391 | fatia do motor | 0.4 h | 30min | ea70b3b7 |
| 2 | Dois itens do mesmo material na Fila (D (390) 2) | 1h15 | 389/390 | 1h15 | 391 | fatia do motor | 0.1 h | 30min | f899f551, f728c795 |

Medir no fechamento: `--grupos "OrigemSemLote=^Origem sem lote;DoisItens=^Dois itens"`

Fechamento (01/01/2027): horas.js 0.4 h + 0.1 h; realizado 30 min cada. Suites completas junto com a 392: test:api 833/834 (so BI-T01, antiga), almox 44/44, validation/safealter/sqlite exit 0, client 2195 + 2063, build ok.
