# Estimativa 30/11/2026 — a lixeira some da cotacao que ja virou pedido

Etapa 281 (Compras). Pendencia declarada em `specs/modulo-compras/README.md` (secao da Etapa 41: "a lixeira da aba continua visivel
para a convertida (409 no toast)"). Anunciada ao grupo como 45 min.
Regua: horas.js (tempo medido, sem parte fixa); "ajuste pontual de tela" 10-20 min de execucao + teste com controle positivo e
fechamento (o fechamento da Etapa 280 sozinho mediu ~27 min). De passagem: o comentario falso de
`server/tests/api/comprasPedidoEditarExcluir.api.test.js:93` (bastidor, dentro do mesmo tempo).

Medido antes (Fase 0):
- `client/src/components/Compras.js:600-606` — a lixeira da aba Cotacoes renderiza sempre; o "Gerar pedido" (`:585`) ja some com `pedido_id`.
- O servidor (`cotacaoService.excluirCotacao`, `:156`) responde 409 `Cotação <numero> já gerou o pedido <PC> — não pode ser excluída`,
  e o `handleDelete` (`Compras.js:185-203`) mostra essa literal no toast — depois de um `window.confirm`.
- A cotacao e liberada (`pedido_id` volta a NULL) quando o pedido gerado e excluido (`excluirPedido`, RN-F12).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A lixeira some da cotacao que ja gerou pedido | 45min | ajuste pontual de tela 10-20 min + fechamento ~27 min (Etapa 280) | 45min | Etapa 281, `docs/superpowers/plans/2026-11-30-compras-etapa281-lixeira-da-cotacao-com-pedido.md` | horas.js, grupo "Lixeira cotacao" | 0,2 h | 15min | `3c9fc901`, `d83bbc33`, `1344dfa2`, `3618a5fc`, `9e16a22e` |

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-11-30 --ate 2026-11-30 --grupos "Lixeira cotacao=Etapa 281|lixeira da cotacao"`

## Fechamento (30/11/2026)

Feito na Etapa 281: execucao medida 0,2 h pelo horas.js (`--desde 2026-11-30 --ate 2026-11-30 --grupos "Lixeira cotacao=Etapa 281|lixeira da cotacao"`,
medida depois do commit de fechamento `9e16a22e`) -> realizado 15min (arredondado para cima). Ficou abaixo dos 45 min: uma condicao na tela,
sem servidor; a regua "ajuste pontual de tela" (10-20 min) acertou a execucao, e o fechamento mediu menos que o da Etapa 280 (~5 min contra
~27 min). Conclusao para o WhatsApp: `conclusao_2026-11-30_lixeira-da-cotacao-com-pedido.txt`.
