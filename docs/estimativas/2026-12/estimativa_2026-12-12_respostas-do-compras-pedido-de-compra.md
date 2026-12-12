# Estimativa 12/12/2026 — pedido de compra: respostas do Compras

Fonte: respostas da Sheila (Compras) e duas decisões do André, no chat de 12/12/2026, às perguntas dos itens 18 e 19 da estimativa de
10/12 (`estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md`) e à D-320. Spec: seção "Respostas de 12/12/2026" de
`specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.13b, 18, 19, 20). Os itens 18 e 19 daquela estimativa são
substituídos por esta (o 18 virou os itens 4 e 5; o 19 virou o 2).

Régua: tabela do passo 3 da skill. Compras cadastro/tela ~1h a 1h30; servidor+tela+migração 2h; o recebimento mexe no motor do
almoxarifado (reserva na chegada, sob a trava por material) — 2h por fatia, em duas.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Reaprovação ao mudar valor, quantidade ou fornecedor | 1h15 | Etapa 320 (aprovação) | 1h15 | Etapa 329 | mudança com regra | ~11 min | 30min | `1632217b`, `57de9e22` |
| 2 | Unidade de compra (kg, pç, m), preço na unidade, peso obrigatório | 2h | Etapa 323 (IPI do material) | 2h | Etapa 330 | servidor+tela+documento | ~14 min | 30min | `3990d6a4`, `27fa4e5e` |
| 3 | Tela Compras → Departamentos | 1h30 | Etapa 213 (famílias) | 1h30 | Etapa 331 | Compras cadastro | ~13 min | 30min | `f63694f1`, `48344cf4` |
| 4 | Recebimento reparte os destinos: OS, departamento (reserva nova), estoque | 2h | Etapa 171 (reserva da OS) | 2h | Etapa 332 | motor | ~24 min | 30min | `44ae2851`, `a52a84c8`, `77c7123f` |
| 5 | Requisição do departamento consome a reserva; ajuste manual da separação | 2h | Etapa 176 | 2h | Etapa 333 | motor+tela | ~30 min | 30min | `c4c10b35`, `6c27420b`, `04427de5` |

Total: 8h45.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Reaprovacao=reaprova|volta para aprova;Unidade de compra=unidade de compra|peso do item;Departamentos=departamento;Recebimento dividido=recebimento.*destino|destinos.*recebimento|reserva do departamento|ajuste da separacao"
```

Fechamento (12/12/2026): os cinco itens entregues nas Etapas 329 a 333, em sequência (uma etapa por vez). O `horas.js` mediu ~1h30 de
execução para o pacote (0,2 h + 0,2 h + 0,2 h + 0,4 h + 0,5 h); cada item ficou abaixo de 30 min e o realizado é o mínimo da regra.
Junto, fora da estimativa: a correção do build (`5e8a7e23`), que não compilava com `CI=true` desde a Etapa 321 (erro de lint do
`useAuth` dentro de `try`), medida em ~3 min. Conclusão: `conclusao_2026-12-12_respostas-do-compras-pedido-de-compra.txt`.
