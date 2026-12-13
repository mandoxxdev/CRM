# Estimativa 12/12/2026 — motivo do cadastro na movimentacao rapida da tela de Materiais (almoxarifado)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 340, dois candidatos medidos na Fase 0:

1. **C566 (feature 05)** — ja **resolvido na Etapa 285** (`56625289`, `41c2ed5e`: `saldo_entregavel_na_ordem` no detalhe e a janela de
   entrega pre-preenche o menor). O item `[ ] Fora (C566, a proxima)` do bloco da Etapa 283 da spec 05 ficou desmarcado e enganou o plano
   da 340; corrigido nesta etapa (nao e tarefa para a empresa — so registro).
2. **Motivo do cadastro na v1** (`POST /api/almoxarifado/movimentacoes`, modal rapido de `MateriaisAlmoxarifado.js`) — medido: a rota
   v1 nao repassa `motivo_id` ao motor e exige `motivo` texto para SAIDA/AJUSTE; o modal tem so um `<input>` de texto. Os quatro tipos da
   v1 (ENTRADA, SAIDA, AJUSTE, DEVOLUCAO) estao em `TIPOS_MOVIMENTO_ROTA` com o mesmo nome — casam exato com o cadastro (D8 da 66 nao
   morde aqui). O motor (`resolverMotivoDoCadastro`) ja valida tudo. Escolhida: visivel na tela, sem depender de resposta.

Regua: Etapas 334 a 340 mediram 0,6 a 1,2 h cada (340: ~0,6 h); rota + modal no molde da Nova Movimentacao (Etapa 66), com teste de
rota e Jest da tela: 1h.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista na movimentacao rapida de Materiais | 1h | Etapas 334-340 | 1h | Etapa 341 | rota + tela no molde da 66 | ~1,4 h | 1h30 | `d1db8209`, `69eb8943`, `a27173da`, `66fd8e7e` e o teste do Plano de inspecao |

Total: 1h.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo na movimentacao rapida=Etapa 341"
```

Fechamento (12/12/2026): Etapa 341 entregue; o `horas.js` mediu ~1,4 h. Realizado 1h30. Estourou 30 min: a resposta da rota mudou as chaves congeladas de `movimentacaoV1Lote` (corrigido em `69eb8943`) e a suite inteira do client derrubou dois cenarios do Plano de inspecao que esperavam a lista por tempo fixo (corrigido no teste, 3861/3861).
Conclusao: `conclusao_2026-12-12_motivo-na-movimentacao-rapida.txt`.
