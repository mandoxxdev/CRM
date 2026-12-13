# Estimativa 13/12/2026 — motivo da lista na devolucao (almoxarifado, feature 01, D (341) 1, 4a fatia)

Fonte: "Proxima tarefa detalhada" do plano da Etapa 346, item 1.

Medicao (Fase 0, 13/12/2026):
- Rota: `POST /api/almoxarifado/devolucoes` (`movimentar`, sem `validate`, `extended.js` ~1612) -> `returnService.registrarDevolucao`.
  `motivo` obrigatorio (texto; a lista fixa `MOTIVOS` de `returnService.js:21` so e exportada — o servico NAO confere o codigo contra ela).
  Gravado em `devolucoes_material_almoxarifado.motivo` e repassado como `motivo` as pernas ENTRADA_DEVOLUCAO, SUCATA e RETRABALHO; a perna
  BLOQUEIO da quarentena tem motivo fixo "Devolucao para quarentena".
- Trava: as pernas de ESTOQUE, QUARENTENA e SUCATA rodam em `trava.naTravaDoMaterial`; o `INSERT ... WHERE EXISTS` fica fora (CLAUDE.md).
  O motivo tem de ser julgado antes do `INSERT` da devolucao.
- Motor: a opcao `motivoIdDoCadastro` (345) grava o id sem reescrever o `motivo` e nao olha o tipo da perna.
- Cadastro: `TIPOS_DE_MOTIVO` = rota (15, ENTRADA_DEVOLUCAO entre eles) + ESTORNO + BLOQUEIO + DESBLOQUEIO (18). Tipo novo DEVOLUCAO.
- Tela: `DevolucoesAlmoxarifado.js` (`MOTIVOS` proprio, select `#dev-motivo`, toast "Informe o motivo da devolucao").
- Sem coluna nova: o id vai so ao livro; a lista de devolucoes continua com o codigo (sobra declarada).

Regua: Etapas 344 a 346 (mesmo molde) mediram ~0,6 h cada. Esta concilia a lista fixa, tem mais pernas e uma tela diferente: 1h15.
Cabe no limite de 1h30; nada fica de fora por tamanho alem da coluna na lista de devolucoes.

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Motivo da lista na devolucao | 1h15 | Etapas 344-346 | 1h15 | Etapa 347 | servico + cadastro + uma tela (molde pronto) | ~0,7 h | 45min | `084060c0`, `834c8947`, `81756e03` |

Total: 1h15.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-13 --ate 2026-12-19 --autor "Andre Melo" --grupos "Motivo da lista na devolucao=Etapa 347"
```

Fechamento (13/12/2026): Etapa 347 entregue; o `horas.js` mediu ~0,7 h. Realizado 45min. A estimativa dizia que o cadastro passaria a aceitar Devolucao: ja aceitava (B1739); a conclusao diz isso.
Conclusao: `conclusao_2026-12-13_motivo-da-lista-na-devolucao.txt`.
