# Estimativa 13/12/2026 — motivo da lista no desbloqueio avulso (almoxarifado, feature 01, D (341) 1, 3a fatia)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 345, item 1 (B1734).

Medicao (Fase 0, 13/12/2026):
- Rota: `POST /api/almoxarifado/materiais/:id/desbloquear` (`ajustar_estoque`, sem `validate`) -> `inspectionService.desbloquearMaterial`,
  que exige `justificativa`, le o `lote_id` (209) e chama o motor com `tipo: 'DESBLOQUEIO'`, `motivo: 'Desbloqueio avulso'` (fixo), sem opcoes.
  Unico chamador do servico: a rota.
- Motor: a opcao `motivoIdDoCadastro` (345) ja existe e nao olha o tipo — grava o id sem reescrever o `motivo`.
- `resolverMotivoDoBloqueio(db, body)` (345) e o molde; `validarMotivoDoTipo` ja serve a qualquer tipo.
- Colisao com a NC: a recusa do estorno casa `tipo === 'DESBLOQUEIO' && motivo === MOTIVO_LIBERACAO_NC` (`stockService.js` ~3562). Com o
  `motivo` fixo "Desbloqueio avulso", o nome do cadastro nunca chega a `motivo`.
- Cadastro: `TIPOS_DE_MOTIVO` = rota + ESTORNO + BLOQUEIO; DESBLOQUEIO entra depois (`/tipos` 17 -> 18). Obrigatoria fica de fora.
- Tela: a mesma janela de `InspecoesAlmoxarifado.js`; `abrirAjuste` so busca para BLOQUEAR hoje; o lote do 209 continua antes.

Regua: Etapas 334 a 345 mediram 0,6 a 1,4 h; a 345 (o espelho desta, com uma opcao nova no motor) mediu ~0,6 h. Esta reusa a opcao do
motor e o molde da janela: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista no desbloqueio | 1h | Etapas 334-345 | 1h | Etapa 346 | rota + cadastro + uma janela (molde pronto) | ~0,6 h | 45min | `6371efa4`, `93b722a6`, `8316eb87` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-13 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista no desbloqueio=Etapa 346"
```

Fechamento (13/12/2026): Etapa 346 entregue; o `horas.js` mediu ~0,6 h. Realizado 45min.
Conclusao: `conclusao_2026-12-13_motivo-da-lista-no-desbloqueio.txt`.
