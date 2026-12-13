# Estimativa 12/12/2026 — motivo da lista obrigatorio por tipo (almoxarifado, feature 01)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 341, candidata 1 (checklist dos motivos da spec 01: *"tornar obrigatorio escolher do
cadastro (por tipo, configuravel)"*).

Medicao (Fase 0, 12/12/2026):
- Configuracao: `configuracoes_almoxarifado` e chave/valor texto, semeada em `services/almoxarifado/schema.js`; o `PUT /configuracoes`
  so grava chave semeada e o gate dele e o admin do almoxarifado (`denyUnlessAlmoxAdmin`), enquanto o cadastro de motivos grava com o
  perfil `configurar`. A aba de Motivos (`TabMotivosMovimentacao`, `ConfiguracoesAlmoxarifado.js`) ja carrega os tipos de
  `GET /motivos-movimentacao/tipos` (15 tipos).
- Portas manuais: v1 `POST /movimentacoes` (`routes/almoxarifado.js`), v2 `POST /movimentacoes/v2` e `POST /transferencias`
  (`routes/almoxarifado/extended.js`) — as tres chamam `registrarMovimentacao` e o motor nao muda.
- Tamanho total da proxima tarefa: regra nas tres portas + chave + rota de leitura/gravacao + aba (~1h30) e esconder o "Outro (digitar)"
  nas duas telas que movimentam (~45 min). Passa de 1h30: **esta estimativa e a 1a parte** (regra + configuracao + aba); esconder o
  "Outro" do tipo obrigatorio na Nova Movimentacao e na janela rapida fica para a proxima.

Regua: Etapas 334 a 341 mediram 0,6 a 1,4 h cada; a 341 (rota + tela) mediu 1,4 h. Esta e rota + chave + aba de Configuracoes, no mesmo porte.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista obrigatorio por tipo (1a parte: regra + configuracao) | 1h30 | Etapas 334-341 | 1h30 | Etapa 342 | rota + tela, como a 341 | ~0,7 h | 45min | `70e5cd0b`, `a7879f44`, `142c1623` |

Total: 1h30.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista obrigatorio=Etapa 342"
```

Fechamento (12/12/2026): Etapa 342 entregue; o `horas.js` mediu ~0,7 h. Realizado 45min.
Conclusao: `conclusao_2026-12-12_motivo-da-lista-obrigatorio.txt`.
