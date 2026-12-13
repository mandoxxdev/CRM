# Estimativa 12/12/2026 — motivo da lista obrigatorio nas telas (almoxarifado, feature 01, 2a parte)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 342, item 1 (D (342) 1).

Medicao (Fase 0, 12/12/2026):
- Contrato pronto (Etapa 342): `GET /api/almoxarifado/motivos-movimentacao/obrigatorios` -> `{ tipos }`, qualquer usuario do modulo,
  falha aberta. O servidor nao muda.
- Telas: Nova Movimentacao (`MovimentacoesAlmoxarifado.js`, select da Etapa 66 com `motivo_escolha`/'OUTRO') e janela rapida de
  Materiais (`MateriaisAlmoxarifado.js`, estado `movMot` da 341). As duas tem o mesmo desenho (lista vazia -> texto; lista cheia ->
  select + "Outro (digitar)"); o texto digitado antes da lista vira 'OUTRO' (RN-341.07) e isso tem de mudar no tipo obrigatorio.
- Testes molde: `MovimentacoesMotivoCadastro.test.js` e `MateriaisMovRapidaMotivo.test.js` (o mock de `api.get` precisa responder
  `/obrigatorios` antes do `startsWith`).

Regua: Etapas 334 a 342 mediram 0,6 a 1,4 h; a 341 (rota + uma tela) mediu 1,4 h; a 342 (rota + aba) ~0,7 h. Esta e tela so, em duas
telas com o mesmo desenho: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista obrigatorio nas telas (2a parte) | 1h | Etapas 334-342 | 1h | Etapa 343 | tela so, duas telas | ~0,9 h | 1h | `5499fa24`, `c38573a4`, `e1717300` |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo obrigatorio nas telas=Etapa 343"
```

Fechamento (12/12/2026): Etapa 343 entregue; o `horas.js` mediu ~0,9 h. Realizado 1h.
Conclusao: `conclusao_2026-12-12_motivo-obrigatorio-nas-telas.txt`.
