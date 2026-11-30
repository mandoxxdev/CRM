# Estimativa 30/11/2026 — Frota: km do cadastro do veiculo e foto vencida

Etapa 11 da Frota (o pedido chamou de "Etapa 10", mas a Etapa 10 da Frota ja existe — Voltar no topo, `79aad18f`, 30/10; ver B101 em
`docs/frotas/novidades-por-etapa.md`). Itens C15 e C17 da letra C de `docs/frotas/novidades-por-etapa.md`. Anunciados ao grupo como
1h30 (C15) e 1h (C17) no andamento de 30/11 (`andamento_2026-11-30_proximos-passos.txt`, itens 6 e 7).

Regua: horas.js (tempo medido, sem parte fixa). C15 = "mudanca pequena com regra" com servidor + tela + teste de corrida (molde
"ultimo que salva vence" das Etapas 124-126 do almoxarifado); Frota B97 (aviso do destino renomeado, servidor+tela) estimado 1h30,
realizado 1h30. C17 = rota nova pequena + clique na tela (fatia de tela com uma rota), ~45 min a 1h.

Medido antes (Fase 0, sonda com o harness `frotasTestApp`, 30/11):
- C15: veiculo com km 1800; o gestor le a lista; o motorista lanca abastecimento com km 2500 (veiculo vai a 2500); o gestor salva o
  cadastro mudando so a cor -> 200 e o km volta a **1800**. Causa: `frotasService.updateVeiculo` grava `km_atual`/`horimetro_atual` do
  corpo sempre que vem nao nulo, e a pagina generica manda o formulario inteiro.
- C17: nao existe rota para pedir um endereco novo de uma foto (`GET /api/frotas/anexos/1/url` -> 404); a URL assinada vale 2 a 2,5 h
  (`uploadsAssinadosCrm.js`, B56) e so e refeita ao recarregar a lista.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Salvar o cadastro do veiculo nao volta o km nem o horimetro (C15) | 1h30 | mudanca com regra servidor+tela (Frota B97: 1h30) | 1h30 | Etapa 11 Frota, `docs/superpowers/plans/2026-11-30-frotas-etapa11-km-do-cadastro-e-foto-vencida.md` | horas.js, grupo "Frota Etapa 11" (rateio 1h30:1h) | 0,5 h | 30min | `a0bb673c`, `933fce6d`, `020e199c`, `51032062`, `06740620` |
| 2 | A foto abre mesmo com a tela aberta ha mais de 2 horas (C17) | 1h | fatia de tela com rota pequena (45 min a 1h) | 1h | idem | idem | 0,3 h | 30min | `933fce6d`, `020e199c`, `51032062`, `6210ba7d`, `06740620` |

Pacote: os dois itens rodam na mesma etapa; no fechamento, rateio da execucao medida pela estimada (1h30 : 1h).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Frota Etapa 11=Frota Etapa 11|km do cadastro|foto vencida"`

## Fechamento (30/11/2026)

Execucao medida 0,8 h pelo horas.js (`--desde 2026-11-30 --ate 2026-11-30 --grupos "Frota Etapa 11=Frota Etapa 11|km do cadastro|foto vencida"`,
depois do commit de fechamento `06740620`); rateio pela estimada (1h30 : 1h) -> 0,5 h e 0,3 h -> 30min cada (minimo 30 min, arredondado
para cima). Total realizado 1h contra 2h30 estimadas: o codigo foi pequeno (o servidor tinha um ponto so de gravacao e a foto ja tinha o
assinador) e o fechamento pesou mais (36 min dos 48). A regua "mudanca pequena com regra" (Frota B97, 1h30) superestimou para correcoes
que nao criam tela nova. Conclusao para o WhatsApp: `conclusao_2026-11-30_frota-km-do-cadastro-e-foto-vencida.txt`.
