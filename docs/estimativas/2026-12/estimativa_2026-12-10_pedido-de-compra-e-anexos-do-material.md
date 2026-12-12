# Estimativa 10/12/2026 — pedido de compra e anexos no cadastro de materiais

Fonte: `specs/modulo-compras/pedido-de-compra-melhorias/pedido-2026-12-10/` (documento de melhorias de 03/12/2026 e o modelo
Tecnopar com o texto do André: "Não precisamos do campo ICMS. Campo entrega pode deixar no geral, o campo peso pode deixar, mas não
precisa ser obrigatório") e o pedido de anexos no material (chat de 10/12/2026). Specs:
`specs/modulo-compras/pedido-de-compra-melhorias/README.md` e `specs/modulo-compras/anexos-do-material/README.md`.

Prioridade do André: 1 a 3 primeiro; o resto na ordem da tabela, enquanto couber.

A estimativa de 09/12 (`17de0faa`): item 1 feito (`76e3628d`); item 2 (máscara de CNPJ) pausado no stash; itens 3 a 6 continuam na
fila e ficam **depois** desta, pela prioridade dada em 10/12.

Régua: tabela do passo 3 da skill (Compras ~1h a 1h30 por alteração de cadastro/tela; 2h quando há tela + servidor + migração).

| # | Tarefa | Execução estimada | Régua horas.js | Informado | Etapa/plano | Régua usada | Execução medida | Realizado | Commits |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Documento do pedido em A4 deitada, modelo Tecnopar, sem ICMS, entrega geral, peso opcional | 1h30 | Etapa 213 (impresso) | 1h30 | Etapa 310 T1 | Compras tela+impresso | ~3 min | 30min | `54f8dec1` |
| 2 | Prévia do pedido (o `GET …/documento` já existe e ninguém chama) | 45min | ajuste de tela | 45min | Etapa 310 T2 | mudança pequena | ~3 min | 30min | `c52895ab` |
| 3 | Anexos no material pelo Compras (rotas `portaCompras` sobre `anexoService`, limite próprio, Almoxarifado só leitura) | 1h30 | Etapa 263 (foto) | 1h30 | Etapa 310 T3 | Compras cadastro | ~6 min | 30min | `cf9ea92a` |
| 4 | Fim da OS digitada | 45min | Etapa 192 | 45min | — | mudança pequena | — | — | — |
| 5 | OS do item só cadastradas, padrão do cabeçalho | 1h30 | Etapa 193 | 1h30 | — | Compras cadastro | — | — | — |
| 6 | "+ Nova OS" (janela com `OSForm`, devolver o id) | 2h | Etapa 263 (F2) | 2h | — | tela+servidor | — | — | — |
| 7 | Origem da OS (coluna nova em `ordens_servico`) | 1h | — | 1h | — | campo+validação | — | — | — |
| 8 | "+ Novo material" (form com `onSalvo` no lugar da navegação) | 2h | — | 2h | — | tela grande | — | — | — |
| 9 | Avisos de preço, quantidade, destino | 45min | — | 45min | — | mudança pequena | — | — | — |
| 10 | Cancelar com motivo/usuário/data; sem exclusão definitiva | 1h30 | — | 1h30 | — | tela+servidor | — | — | — |
| 11 | Numeração sequencial (coluna nova, migração dos existentes) | 2h | — | 2h | — | servidor+migração | — | — | — |
| 12 | Histórico de alterações | 2h | — | 2h | — | servidor+tela | — | — | — |
| 13 | Aprovação por autorização (ação nova, quem aprova = resposta) | 2h | — | 2h | — | permissão | — | — | — |
| 14 | Rascunho automático (no navegador) | 1h30 | — | 1h30 | — | tela | — | — | — |
| 15 | Duplicar pedido | 1h | — | 1h | — | tela | — | — | — |
| 16 | IPI no cadastro do material e sugerido no pedido | 1h15 | — | 1h15 | — | campo+tela | — | — | — |
| 17 | Rateio de item por destino — pedido e impresso | 2h | — | 2h | — | tela+servidor | — | — | — |
| 18 | Rateio de item por destino — recebimento | 2h | — | 2h | — | almoxarifado | — | — | — |
| 19 | Peças e kg no mesmo item | 2h | — | 2h | — | depende de resposta | — | — | — |

Total: 29h. Fora: previsão de entrega por item (o André disse "entrega no geral").

Medir no fechamento:
```
node .claude/skills/relatorio-semanal/scripts/horas.js --desde 2026-12-10 --ate 2026-12-31 --autor "Andre Melo" --grupos "Formato do pedido=formato|paisagem|deitad;Previa=previa|prévia;Anexos do material=anexo;OS do pedido=OS digitada|OS do item|Nova OS|origem da OS;Novo material=Novo material;Avisos=aviso.*pedido;Cancelamento=cancel;Numeracao=numera|sequencial;Historico do pedido=historico do pedido;Aprovacao=aprova;Rascunho=rascunho;Duplicar=duplic|copiar pedido;IPI do material=IPI do material;Rateio=rateio|destino;Pecas e kg=pecas e kg"
```


Fechamento parcial (10/12/2026): itens 1 a 3 entregues na Etapa 310 (plano `docs/superpowers/plans/2026-12-10-compras-etapa310-formato-do-pedido-previa-e-anexos.md`). O `horas.js` mediu ~12 min de execução para os três (commits às 03:28, 03:31 e 03:37, numa sessão com a Etapa 309 às 03:18); o realizado é o mínimo de 30 min por tarefa da regra. A conclusão `conclusao_2026-12-10_…txt` vai sendo completada a cada item seguinte.

Itens 18 e 19 (12/12/2026): substituídos pela estimativa `estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md` depois das respostas do Compras (o 18 virou os itens 4 e 5 dela; o 19 virou o 2). Entregues nas Etapas 330, 332 e 333; ver a conclusão `conclusao_2026-12-12_respostas-do-compras-pedido-de-compra.txt`.
