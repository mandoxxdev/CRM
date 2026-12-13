# Estimativa 12/12/2026 — motivo da lista no estorno (almoxarifado, feature 01, D (341) 1, 1a fatia)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 343, item 1.

Medicao (Fase 0, 12/12/2026):
- Rota: `POST /api/almoxarifado/movimentacoes/:id/cancelar` (`ajustar_estoque`, `CancelamentoSchema` = `{ motivo: string min 1 }`)
  -> `stockService.cancelarMovimentacao(db, user, id, motivo, opcoesEstorno)`. O texto vai no claim (`cancelamento_motivo`) e na
  `justificativa` da linha ESTORNO, cujo `INSERT` (`gravarLivroDoEstorno`) nao tem `motivo_id`. Outros chamadores (sucata, remessa,
  EPI) passam texto e nao mudam.
- Cadastro: `motivoMovimentacao.js` valida tipos contra `TIPOS_MOVIMENTO_ROTA` (sem ESTORNO) em `validarTipos`, `listarMotivos`
  (`?tipo=`) e na lista obrigatoria; a aba usa `GET /motivos-movimentacao/tipos` para os checkboxes do motivo e os da "Escolha da
  lista obrigatoria" (`BlocoMotivosObrigatorios`).
- Relatorio "Movimentacoes por motivo" (340) exclui ESTORNO pela RN-340.01; o Historico filtra por `m.motivo_id`.
- Tela: mini-modal de estorno em `MovimentacoesAlmoxarifado.js` (`estornoMotivo`, textarea obrigatorio).

Regua: Etapas 334 a 343 mediram 0,6 a 1,4 h; a 341 (rota + uma tela) 1,4 h; a 343 (duas telas) ~0,9 h. Esta e rota + cadastro + uma
janela: 1h15.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista no estorno | 1h15 | Etapas 334-343 | 1h15 | Etapa 344 | rota + cadastro + uma janela | ~0,6 h | 45min | `8dcfb3ca`, `24a5afbe`, `d7af87bf` |

Total: 1h15.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista no estorno=Etapa 344"
```

Fechamento (13/12/2026): Etapa 344 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-13_motivo-da-lista-no-estorno.txt`.
