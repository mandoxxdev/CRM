# Estimativa 13/12/2026 — motivo da lista no bloqueio avulso (almoxarifado, feature 01, D (341) 1, 2a fatia)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 344, item 1.

Medicao (Fase 0, 13/12/2026):
- Rota: `POST /api/almoxarifado/materiais/:id/bloquear` (`ajustar_estoque`, sem `validate`) -> `inspectionService.bloquearMaterial`,
  que exige `justificativa` e chama o motor com `tipo: 'BLOQUEIO'`, `motivo: 'Bloqueio avulso'` (fixo) e `{ bloqueioAvulso: true }`.
- Motor: `registrarMovimentacao` pega a trava do material e, dentro dela, `resolverMotivoDoCadastro` reescreve `motivo` com o nome do
  cadastro quando chega `motivo_id` — apagaria o "Bloqueio avulso". O `INSERT` do livro ja grava `motivo_id`.
- `grep "Bloqueio avulso"` em services/routes/client: so a gravacao (`inspectionService.js:516`). Nenhuma regra casa pelo texto.
- Cadastro: `TIPOS_DE_MOTIVO` (Etapa 344) = rota + ESTORNO; BLOQUEIO entra ali. A obrigatoria continua com `TIPOS_MOVIMENTO_ROTA`.
- Relatorio "Movimentacoes por motivo" (340) conta todo tipo com `motivo_id` menos ESTORNO — o bloqueio passa a aparecer.
- Tela: janela "Bloquear material" de `InspecoesAlmoxarifado.js` (`ajusteTarget`/`ajusteForm`, justificativa obrigatoria).

Regua: Etapas 334 a 344 mediram 0,6 a 1,4 h; a 344 (rota + cadastro + uma janela, o mesmo porte) ~0,6 h. Esta tem uma opcao a mais no
motor: 1h15.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista no bloqueio | 1h15 | Etapas 334-344 | 1h15 | Etapa 345 | rota + cadastro + uma janela | ~0,6 h | 45min | `112737b6`, `3cb6ecda`, `c58ab68c` |

Total: 1h15.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-13 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista no bloqueio=Etapa 345"
```

Fechamento (13/12/2026): Etapa 345 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-13_motivo-da-lista-no-bloqueio.txt`.
