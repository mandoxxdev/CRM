# Estimativa 01/12/2026 — o projeto da Fila de separacao pela regua do mesmo cliente (D (294) 2) e o painel inicial (D (294) 1 e o sinal)

Etapa 295 do almoxarifado. Escolhida pelo fim do plano da 294 (a D (294) 2), com mais duas fatias visiveis no mesmo cartao do painel inicial.
Features `specs/modulo-almoxarifado/04-requisicoes` (a Fila, Etapa 255) e `21-relatorios-dashboards` (o painel).

Medido antes (Fase 0, sobre `9d196eca`):
- **D (294) 2:** `lerProjetosDaFila` (`server/services/almoxarifado/requisitionService.js:1402`) le `SELECT id, projeto_id FROM ordens_servico`
  sem conferir o cliente; o formulario, a criacao e o detalhe usam `projetosAux.projetoDaOsSql` (a regua da 260). O filtro Projeto da Fila e da
  tela, sobre o `projeto_id` que a Fila devolve (`requisitionService.js:1630`).
- **D (294) 1:** `GET /api/almoxarifado/dashboard` (`server/routes/almoxarifado.js:528`) le as 10 ultimas movimentacoes (`:575`) sem
  `anexarPrateleirasDaBaixa`; o cartao *Ultimas Movimentacoes* (`AlmoxarifadoDashboard.js:558`) nao mostra o "Saiu de".
- **Sinal:** o mesmo cartao (`AlmoxarifadoDashboard.js:574`) escreve `m.tipo === 'SAIDA' ? '-' : '+'` — o Ajuste que baixou, o estorno da Entrada
  e a transferencia saem com "+" verde; a tela Movimentacoes e o extrato usam `saldo_posterior - saldo_anterior` (Etapa 66).

| # | Tarefa | Execucao estimada | Regua horas.js | Informado | Etapa/plano | Regua usada | Execucao medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A Fila de separacao so mostra o projeto da OS do mesmo cliente | 45min | fatia do almoxarifado so leitura: Etapa 294 mediu 0,7 h para duas fatias | 45min | Etapa 295, `docs/superpowers/plans/2026-12-01-almoxarifado-etapa295-projeto-da-fila-e-painel-inicial.md` | — | — | — | — |
| 2 | As Ultimas movimentacoes do painel dizem de onde as pecas sairam | 45min | idem (o helper da 294 ja existe) | 45min | idem | — | — | — | — |
| 3 | O painel inicial mostra o sinal certo da quantidade | 45min | idem (a conta da tela Movimentacoes ja existe) | 45min | idem | — | — | — | — |

Minimo de 45min por item (pedido do pacote). Pela regua de 23/11 (tres fatias de tela no mesmo pacote ~0,8 h) o medido deve sair abaixo.

Medir no fechamento:
`node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-01 --ate 2026-12-02 --grupos "Etapa 295=Etapa 295|projeto da fila|projeto-da-fila"`
