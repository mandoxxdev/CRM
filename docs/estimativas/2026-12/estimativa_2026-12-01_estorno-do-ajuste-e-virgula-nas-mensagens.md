# Estimativa 01/12/2026 — o estorno do Ajuste que nao mudou o total e a virgula nas mensagens (D (298) 2, D (299) 3)

Etapa 300 do almoxarifado. Escolhida pela proxima tarefa detalhada do plano da 299 (D (298) 2) e pela D (299) 3.

Medido antes (Fase 0, sobre `a177ec55`):
- **Item 1.** O estorno (`stockService.cancelarMovimentacao`, :3999-4004) grava a linha ESTORNO com `quantidade = mov.quantidade` (o total do
  Ajuste) e `saldo_anterior = saldo_posterior` quando o Ajuste nao mudou o total. A regua (`quantidadeDoMovimento`, cliente e copia do servidor)
  so zera o parado de tipo AJUSTE/AJUSTE_INVENTARIO; o ESTORNO cai em "parado, a quantidade movida". As quatro portas: `GET /dashboard`
  (`routes/almoxarifado.js:575`), `GET /movimentacoes` (:1398), `GET /materiais/:id/extrato` (`routes/almoxarifado/extended.js:1073`) e
  `reportService.relatorioHistoricoMovimentacoes` (:266); nenhuma traz o tipo do original. O vinculo e `movimento_estorno_id` no original
  (gravado so no estorno concluido). So leitura: nenhuma trava, nenhum saldo.
- **Item 2.** Recusas de saldo com o numero cru: `stockService.js` :2018, :2024, :2115, :2134, :2250, :2252, :2429, :2521, :2524, :2747, :4845,
  :4848 (e as de bloqueado/inspecao :2167, :2172, :2204, :2232); `requisitionService.js:1853`; `scrapDisposalService.js:257`; a recontagem
  `routes/almoxarifado.js:2004` (`toFixed(2)%` e a tolerancia). Testes que leem o texto com ponto: `quantidadeArredondada.api.test.js` :424, :431,
  :440, :527, :585, :588; `quantidadeArredondadaServicos.api.test.js:230`. Tela: o toast do Rendimento (`RemessasTerceirosAlmoxarifado.js:420`) e a
  frase da regra (`TabRegrasAprovacao.js:42`). Sao 117 mensagens do servidor com numero interpolado; so as de saldo e a recontagem cabem.

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O estorno do Ajuste que nao mudou o total mostra 0 | 1h | Etapa 296 (a regua e a paridade) ~1h; leitura em quatro portas, sem motor | 1h | Etapa 300, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa300-estorno-do-ajuste-e-virgula-nas-mensagens.md` | horas.js, grupo "Etapa 300" | 0,7 h (pacote, rateado 1:1) | 30min | `58ae0492`, `a31c69cd` |
| 2 | A virgula nas recusas de saldo, na recontagem, no Rendimento e nas Regras de aprovacao | 1h | Etapas 298-299 mediram 0,4-0,8 h por pacote de virgula; aqui com mensagens do servidor e testes literais | 1h | idem | idem | (no pacote) | 30min | `d7231df7`, `bec9994f`, `a31c69cd` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 300=Etapa 300|estorno do ajuste|estorno-do-ajuste"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 300", depois do commit de fechamento `a31c69cd`), rateada 1:1 pela execucao estimada e arredondada
para cima: 30min por item, 1h no total. Estimado 2h (o minimo pedido e a regua de motor), realizado 1h: a regua das telas e a funcao da virgula ja
existiam (Etapas 295-299); o item 1 foi so leitura. A revisao final achou quatro testes que montavam a recusa com o numero cru, corrigidos dentro do
tempo. Conclusao para o WhatsApp: `conclusao_2026-12-01_estorno-do-ajuste-e-virgula-nas-mensagens.txt`.
