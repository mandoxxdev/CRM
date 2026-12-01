# Estimativa 01/12/2026 — instrumentos de medicao na inspecao (status do instrumento e restricao da manutencao)

Etapa 286 do almoxarifado: item 13 da lista `docs/estimativas/2026-11/andamento_2026-11-30_proximos-passos.txt` ("Instrumentos de medicao
na inspecao", 2h a 3h, "o tamanho e conferido antes de comecar"). Origem: **B1146** (`docs/almoxarifado-novidades-por-etapa.md`, Etapa 177,
sem resposta) e o "falta para verde" da feature `specs/modulo-almoxarifado/16-ferramentas-calibracao` ("a integracao com a inspecao").

Medido antes (Fase 0, leitura do codigo sobre `e2cde317`):
- A ligacao instrumento -> medicao **ja existe desde a Etapa 27** (`inspectionService.resolverMedidas`, `server/services/almoxarifado/
  inspectionService.js:107-135`): ferramenta opcional, 404 se inexistente/inativa, 400 se `exige_calibracao` sem `calibracaoVigente`, e desde a
  177 400 se `BAIXADA`. A tela (`InspecoesAlmoxarifado.js:598-613`) ja desabilita a vencida e a baixada.
- O checklist da spec 16 (linha "Integracao com inspecao ... fora de escopo declarado: feature 09 nao tem plano de inspecao com medidas ainda")
  **esta errado desde a Etapa 27** — a spec 09 ja registra a ligacao feita. Corrigir dizendo.
- O que falta de verdade: B1146 (PERDIDA, AVARIADA, EM_MANUTENCAO, BLOQUEADA ainda medem — um `if` no servidor e um rotulo na tela) e
  D (187) "a inspecao nao avisa a restricao" (`restricao` ja vem em `GET /ferramentas` para todos os perfis, Etapa 187).
- Cadastro: o instrumento e patrimonio do almoxarifado (`gerenciar_ferramentas`), nao cadastro de compras; esta etapa nao cria cadastro.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Instrumento perdido, avariado, em manutencao ou bloqueado nao mede na inspecao; a restricao aparece ao escolher | 1h15 | fatia do almoxarifado (tela ou regra, com teste e documentacao) ~45 min a 1h; esta tem regra + tela + correcao de spec | 1h15 | Etapa 286, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa286-instrumentos-de-medicao-na-inspecao.md` | horas.js, grupo "Instrumentos na inspecao" | 0,7 h | 45 min | `c8f251cc`, `c4a3facd`, `3f259dae`, `11ee369a`, `9034b803` |

Reestimado para baixo em relacao a lista de 30/11 (2h a 3h): a medicao mostrou que a ligacao ja existe; o `.txt` diz isso em linguagem de usuario.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-01 --grupos "Instrumentos na inspecao=Etapa 286|instrumento|instrumentos-de-medicao"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (`--desde 2026-12-01 --ate 2026-12-01 --grupos "Instrumentos na inspecao=Etapa 286|instrumentos de medicao|instrumentos-de-medicao"`,
depois do commit de fechamento `9034b803`) -> 45 min (arredondado para cima). Estimado 1h15, realizado 45 min: abaixo da estimativa, dentro da regua
de fatia do almoxarifado (45 min a 1h) — a regra era uma lista no servidor e uma na tela; as duas revisoes e as suites (~1h, sozinhas) nao entram
no horas.js. A lista de 30/11 previa 2h a 3h para este item. Conclusao para o WhatsApp: `conclusao_2026-12-01_instrumentos-de-medicao-na-inspecao.txt`.
