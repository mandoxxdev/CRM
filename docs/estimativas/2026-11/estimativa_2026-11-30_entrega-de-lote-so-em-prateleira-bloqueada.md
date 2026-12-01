# Estimativa 30/11/2026 — entrega de material cujo lote so esta em prateleira bloqueada

Etapa 283 do almoxarifado: **D (275) 1** (`docs/almoxarifado-novidades-por-etapa.md`, Etapa 275, "O que esta etapa NAO cobre"), anunciada ao
grupo como item 9 ("Prateleira sugerida na requisicao e aceita na entrega", 1h — o titulo do andamento fala em "prateleira sugerida"; medido, o
que o detalhe oferece e a **quantidade** de um lote que so tem saldo em prateleira bloqueada, nao uma prateleira). Feature
`specs/modulo-almoxarifado/05-separacao-picking`.

Medido antes (Fase 0), por sonda pela rota real (`server/tests/api/entregaLoteSoNaPrateleiraBloqueada.api.test.js`, sobre `3c615c60`):
- **S1 (o D (275) 1, reproduzido como escrito):** L1 3 em A-01 e 1 em B-01; requisicao com 3 (A-01 — L1) e 1 (automatico); B-01 bloqueada;
  entregar so o item 1 -> 200; o item 2 mostra **1** no detalhe e na Fila; entregar 1 -> 400 "Localizacao B-01 esta bloqueada", nada baixado.
- **S3:** L1 1 so em B-01 bloqueada + 2 sem lote em A-01; requisicao de 2 -> detalhe e Fila **2**, a entrega recusa (nada baixado): o
  automatico do material com lote vai aos lotes antes do resto sem lote.
- **S4 (achado novo, pior):** L1 1 so em B-01 bloqueada + L2 2 em A-01; requisicao de 3 -> detalhe e Fila **3**; entregar 3 -> **400 "B-01
  bloqueada" DEPOIS de baixar 2 do L2** (SAIDA no livro, entregue 2, status EM_SEPARACAO): recusa que move estoque — a classe do C560/C561.
- **S2 (o que passa hoje e tem de continuar):** L1 1 so em B-01 bloqueada + L2 2 em A-01 e 1 em B-01; requisicao de 3 -> 200 (o lote com
  prateleira livre drena tambem a bloqueada, Etapa 239).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A requisicao so oferece para entrega o que a entrega aceita (e a recusa vem antes da baixa) | 1h | fatia do almoxarifado no motor ~1h15; itens parecidos desta semana 30 min a 1h (Etapas 277/278) | 1h | Etapa 283, `docs/superpowers/plans/2026-11-30-almoxarifado-etapa283-entrega-de-lote-so-em-prateleira-bloqueada.md` | — | 0,7 h (horas.js --grupos, 30/11) | 45min | `d1a02098`, `87ad990b`, `f0caaab0`, `af78ea24`, `b63af06c` |

Caminho escolhido (reversivel): alinhar o detalhe e a Fila ao que a porta aceita (o teto) e fazer a porta recusar **antes** de baixar o que ela
ja recusava depois — sem afrouxar a porta (nada que hoje recusa passa a entregar).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Lote so em prateleira bloqueada=Etapa 283|lote so em prateleira bloqueada"`
