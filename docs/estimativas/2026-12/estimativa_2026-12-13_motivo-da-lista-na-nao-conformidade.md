# Estimativa 13/12/2026 — motivo da lista na nao conformidade (almoxarifado, feature 01, D (341) 1, 5a fatia)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 347, item 2 (inventario ou nao conformidade). Limite pedido: ate 1h.

Medicao (Fase 0, 13/12/2026) das duas candidatas:

- **Nao conformidade (escolhida):** `POST /api/almoxarifado/nao-conformidades/:id/decidir` (`decidir_nao_conformidade`) ->
  `nonConformityService.decidirNaoConformidade`. So `ACEITAR` e `ACEITAR_SOB_DESVIO` (`DECISOES_QUE_LIBERAM`) movem saldo, e so na NC
  automatica de inspecao: `executarLiberacao` chama o motor com `tipo: 'DESBLOQUEIO'`, `motivo: MOTIVO_LIBERACAO` (fixo, o texto que a
  recusa do estorno compara em `stockService.js` ~3562) e `justificativa` = a da decisao, sob `trava.comLockDoMaterial`. O tipo
  DESBLOQUEIO **ja existe** no cadastro de motivos desde a Etapa 346 (`TIPOS_DE_MOTIVO`, 18) — o cadastro nao muda. Tela: o modal
  *Decidir* de `NaoConformidadesAlmoxarifado.js` (select de decisao + justificativa). Tamanho: servico (julgar antes do claim, o id pelo
  4o argumento `motivoIdDoCadastro`, motivo fixo intocado) + um campo no modal. ~1h.
- **Inventario (fica de fora):** `PUT /api/almoxarifado/conferencias/:id/concluir` (rota de `routes/almoxarifado.js`, ~1981, sem servico),
  uma `justificativa_ajuste` para a conferencia inteira e o `AJUSTE_INVENTARIO` gravado por item sob `comLockDosMateriais`. O tipo
  `AJUSTE_INVENTARIO` e DEDICADO: **nao** esta no cadastro de motivos (nao e dos 15 da rota) — precisaria de tipo novo (os congelados que
  contam o `/tipos` nas Etapas 344 a 347 mudam de 18 para 19), da aba tirando-o da obrigatoria, da regra na rota e de um campo no modal de
  conclusao. ~1h30 — passa do limite.

Regua: Etapas 344 a 347 (mesmo molde) mediram 0,6 a 0,7 h. Esta nao mexe no cadastro e tem uma tela so: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista na decisao da nao conformidade | 1h | Etapas 344-347 | 1h | Etapa 348 | servico + uma tela (molde pronto, sem cadastro) | ~0,6 h | 45min | `31b1706a`, `cb97e8aa`, `dc79683b` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-13 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista na nao conformidade=Etapa 348"
```

Fechamento (13/12/2026): Etapa 348 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-13_motivo-da-lista-na-nao-conformidade.txt`.
