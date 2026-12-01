# Estimativa 01/12/2026 — o cartao Ultimas movimentacoes do painel (D (295) 2) e o numero do Ajuste no Historico de movimentacoes (D (295) 1)

Etapa 296 do almoxarifado. Escolhida pelo fim do plano da 295 (a D (295) 2) e o primeiro candidato dele (a D (295) 1).
Feature `specs/modulo-almoxarifado/21-relatorios-dashboards` (o painel e o relatorio).

Medido antes (Fase 0, sobre `8b1054c8`):
- **D (295) 2:** o cartao (`client/src/components/almoxarifado/AlmoxarifadoDashboard.js`, `tipoLabel` :158) so conhece ENTRADA, SAIDA, AJUSTE,
  DEVOLUCAO; o selo usa `almox-badge-${tipo minusculo}` (sem classe para a maioria); sem `m.cancelado` (a tela Movimentacoes mostra
  *ESTORNADA* e opacidade 0.55); a quantidade `quantidadeDoMovimento(m).numero` crua (*"1.5"*). A tela Movimentacoes tem `TIPOS` + `tipoInfo`
  (:59, :766) com 12 rotulos e o resto cru (BLOQUEIO, RESERVA, QUARENTENA... — o banco local tem RESERVA 19, QUARENTENA 3, DECISAO_INSPECAO 3,
  ENTRADA_COMPRA 4 entre as 124 linhas).
- **D (295) 1:** `reportService.relatorioHistoricoMovimentacoes` (`server/services/almoxarifado/reportService.js:264`) devolve `m.*`; o registro
  (`reportRegistry.js:147`) projeta `quantidade` (gravada: no AJUSTE o novo total) e `saldo_posterior` — **sem** `saldo_anterior` (a B1699 e o C572
  diziam "ao lado de Saldo antes e Saldo apos": so existe *Saldo apos*). A regua das telas e do cliente (`quantidadeDoMovimento.js`, Etapa 295).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | O cartao do painel com o selo ESTORNADA, o nome dos tipos e a virgula | 45min | fatia de tela: Etapa 295 mediu 0,6 h para tres fatias | 45min | Etapa 296, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa296-painel-e-historico-de-movimentacoes.md` | horas.js, grupo "Etapa 296" | 0,7 h (pacote, rateado 45:60) | 30min | `98b0140d`, `d09205ae`, `e60e85b3` |
| 2 | O Historico de movimentacoes com o numero do Ajuste pela regua das telas | 1h | fatia com relatorio e planilha (servidor + teste de paridade com a regua do cliente) | 1h | idem | idem | (no pacote) | 30min | `e72b6649`, `d09205ae`, `e60e85b3` |

Minimo de 45min por item (pedido do pacote).

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 296=Etapa 296|painel e historico|painel-e-historico"`

## Fechamento (01/12/2026)

Execucao medida 0,7 h pelo horas.js (grupo "Etapa 296", depois do commit de fechamento `e60e85b3`), rateada 45:60 e arredondada para cima:
30min por item, 1h no total. Estimado 1h45 (o minimo de 45min por item pedido para o pacote), realizado 1h: duas fatias de leitura e tela que
reaproveitaram a regua da 295; a espera das suites (~1h do test:api sozinho) nao entra no horas.js. O item 2 cresceu dentro do tempo: o Ajuste para o
mesmo total com 0 nas quatro telas (revisao final). Conclusao para o WhatsApp: `conclusao_2026-12-01_painel-e-historico-de-movimentacoes.txt`.
