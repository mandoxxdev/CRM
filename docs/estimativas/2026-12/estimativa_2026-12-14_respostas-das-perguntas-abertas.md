# Estimativa 14/12/2026 — respostas das perguntas abertas do Compras

Fonte: pedido do André em 14/12/2026: *"Essas perguntas que ficaram abertas, vamos responder por nós mesmos. Faça de um jeito que a gente
consiga entregar e que, se precisar mudar, fique fácil."* As perguntas: D-330 (conversão no recebimento), D-338 (par/caixa/litro comprados em
pç), D-339 (colunas de unidade/peso na cotação e na planilha), linha 9 do mapa do Compras (nº de série + nº de controle obrigatórios, "pela tela
de Ferramentas"), pergunta 2 (separação física) e pergunta 6 (quem aprova) da spec `pedido-de-compra-melhorias`.

Respostas adotadas (todas reversíveis; registrar na letra B e na spec como "respondido pelo André, 14/12/2026"):
- D-330: converter **pelo peso**, como **sugestão** editável (não grava conversão silenciosa); sem peso, só o aviso.
- D-338: unidade de estoque fora de kg/m/pç (PAR, CX, L…) comprada em pç **avisa**.
- D-339: só a **planilha** ganha as colunas opcionais; a cotação continua com a unidade sugerida (B143).
- Linha 9: série e controle obrigatórios para ferramenta **nova**; as antigas ficam com aviso (Fase 0 mede onde mora o cadastro da ferramenta
  e se a regra "cadastro é do Compras" muda o lugar).
- Pergunta 2: separação **lógica** (como está). Pergunta 6: o **administrador do Compras** aprova (como está). Sem código; só a spec.

Régua: Etapas 334 a 348 (0,6 a 1,4 h cada).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Conversão sugerida no recebimento (D-330) | 1h30 | Etapa 338 (~0,8 h) + conta | 1h30 | Etapa 349 | tela + rota | ~0,65 h (rateio dos 0,9 h da 349) | 45min | `13340f2a`, `55fcede0`, `f915f2fb` |
| 2 | Aviso para par/caixa/litro (D-338) | 30min | régua da 338 | 30min | Etapa 349 | ajuste de regra | ~0,25 h (rateio) | 30min | `13340f2a` |
| 3 | Colunas de unidade e peso na planilha (D-339) | 1h | Etapa 339 (~0,6 h) | 1h | Etapa 350 | servidor | 0,6 h | 45min | `83356e91`, `24b9f838`, `77eb5622` |
| 4 | Série e controle obrigatórios na ferramenta (linha 9) | 1h30 | Etapas 340-348 | 1h30 | Etapa 351 | rota + tela | 0,8 h | 1h | `fd9a40eb`, `111eee1f`, `0e0e9b7b`, `8a6e0e3e` |

Total: 4h30.

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-14 --ate 2026-12-19 --autor "Andre Melo" --grupos "Conversao e aviso=Etapa 349;Planilha=Etapa 350;Ferramenta=Etapa 351"
```

Fechamento (14/12/2026): estimado 4h30, realizado 3h (Etapas 349 0,9 h, 350 0,6 h, 351 0,8 h no horas.js).
