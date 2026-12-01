# Estimativa 01/12/2026 — a peca separada de outra prateleira fica guardada

Etapa 284 do almoxarifado: **D (270) 1** (`docs/almoxarifado-novidades-por-etapa.md`, B1643), anunciada ao grupo como item 12 do andamento de
30/11 (`andamento_2026-11-30_proximos-passos.txt`, "Peca separada de outra prateleira fica guardada", 2h30). Feature
`specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0, leitura do codigo sobre `271ee337`):
- Nao resolvido por etapa posterior: as etapas 271 a 283 nao tocam `partes_separacao_almoxarifado` fora da 270/283 (a 283 so le as partes
  para devolver o numero de antes no teto, `tetoAteABloqueada`).
- A guarda contra outras requisicoes le so a origem do item (`PARTE_ORIGEM_SQL`): `parteGuardadaDeOutras` (aceitacao da separacao e o "Sai
  de" da entrega), `parteGuardadaDeOutrasPorPar` (a sobra do "Sai de" e o dreno do motor), `guardadoNoLoteDeOutras` (o lote, a separacao so
  pelo lote, o Bloquear e o estorno), `lotesParaOAutomatico`/`claimSemLoteLevaGuarda` (o automatico da entrega), `livreDaParteNaEntrega`
  (a sub-passada '2p'), `lerDadosDaColeta` (a dica da Fila). Cerca de 10 consultas; as das irmas da mesma requisicao ficam como estao.
- Teste que afirma o contrario hoje: `separarDeDuasPrateleiras` `[RN-270.05]` e `[RN-270.12]` (R2 separa de B o que R1 separou de la).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A peca separada de outra prateleira fica guardada contra outras requisicoes | 2h30 | fatia do motor ~1h15 a 1h30; esta toca ~10 leitores da guarda e a entrega (o porte da 270, itens 19+20 = 3h30 estimadas) | 2h30 | Etapa 284, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa284-outra-prateleira-guarda.md` | horas.js, grupo "Outra prateleira guardada" | 0,9 h | 1h | `bbc0e705`, `464b3612`, `704b7749`, `e080284e`, `b75021ac`, `21c9509d` |

Caminho escolhido (reversivel): as outras prateleiras entram na mesma conta de "separado para outra requisicao" que a origem ja usa
(uma tabela derivada que soma as partes efetivas as origens), so contra OUTRAS requisicoes.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Outra prateleira guardada=Etapa 284|outra prateleira guardada|peca-de-outra-prateleira"`

## Fechamento (01/12/2026)

Execucao medida 0,9 h pelo horas.js (`--desde 2026-12-01 --ate 2026-12-01 --grupos "Outra prateleira guardada=..."`, depois do commit de
fechamento `21c9509d`) -> 1h (arredondado para cima). Estimado 2h30, realizado 1h: a regua "toca ~10 leitores da guarda" superestimou — uma
tabela derivada unica cobriu os leitores, e as duas revisoes (plano e final) rodaram em paralelo com a documentacao e as suites. A espera da
suite completa (~1h, sozinha) nao entra no horas.js. Conclusao para o WhatsApp: `conclusao_2026-12-01_peca-de-outra-prateleira-guardada.txt`.
