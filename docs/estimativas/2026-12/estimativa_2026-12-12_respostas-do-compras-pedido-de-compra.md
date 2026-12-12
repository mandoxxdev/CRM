# Estimativa 12/12/2026 — pedido de compra: respostas do Compras

Fonte: respostas da Sheila (Compras) e duas decisões do André, no chat de 12/12/2026, às perguntas dos itens 18 e 19 da estimativa de
10/12 (`estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md`) e à D-320. Spec: seção "Respostas de 12/12/2026" de
`specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.13b, 18, 19, 20). Os itens 18 e 19 daquela estimativa são
substituídos por esta (o 18 virou os itens 4 e 5; o 19 virou o 2).

Régua: tabela do passo 3 da skill. Compras cadastro/tela ~1h a 1h30; servidor+tela+migração 2h; o recebimento mexe no motor do
almoxarifado (reserva na chegada, sob a trava por material) — 2h por fatia, em duas.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Reaprovação ao mudar valor, quantidade ou fornecedor | 1h15 | Etapa 320 (aprovação) | 1h15 | — | mudança com regra | — | — | — |
| 2 | Unidade de compra (kg, pç, m), preço na unidade, peso obrigatório | 2h | Etapa 323 (IPI do material) | 2h | — | servidor+tela+documento | — | — | — |
| 3 | Tela Compras → Departamentos | 1h30 | Etapa 213 (famílias) | 1h30 | — | Compras cadastro | — | — | — |
| 4 | Recebimento reparte os destinos: OS, departamento (reserva nova), estoque | 2h | Etapa 171 (reserva da OS) | 2h | — | motor | — | — | — |
| 5 | Requisição do departamento consome a reserva; ajuste manual da separação | 2h | Etapa 176 | 2h | — | motor+tela | — | — | — |

Total: 8h45.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-12 --ate 2026-12-19 --autor "Andre Melo" --grupos "Reaprovacao=reaprova|volta para aprova;Unidade de compra=unidade de compra|peso do item;Departamentos=departamento;Recebimento dividido=recebimento.*destino|destinos.*recebimento|reserva do departamento|ajuste da separacao"
```
