# Etapa 281 (Compras) — A lixeira some da cotação que já virou pedido

> Pendência declarada desde a Etapa 41 em `specs/modulo-compras/README.md` (lista "O que ainda NÃO existe em Compras depois da 41":
> *"a lixeira da aba continua visível para a convertida (409 no toast)"*). Estimativa
> `docs/estimativas/2026-11/estimativa_2026-11-30_lixeira-da-cotacao-com-pedido.md` (45 min, commit `3c9fc901`).
> De passagem: o comentário falso de `server/tests/api/comprasPedidoEditarExcluir.api.test.js:93`, declarado na mesma lista.

## Medido antes (Fase 0)

- `client/src/components/Compras.js:600-606` — na aba Cotações a lixeira (`FiTrash2`, `title="Excluir"`) renderiza **sempre**. O
  "Gerar pedido" (`:585`) já some com `cotacao.pedido_id` (RN-F14) e também com status `rejeitado`/`cancelado`.
- Clicar na lixeira da convertida: `window.confirm('Tem certeza que deseja excluir este item?')` → `DELETE /api/compras/cotacoes/:id` →
  `cotacaoService.excluirCotacao` (`:156`) responde **409** com a literal
  *`Cotação <numero> já gerou o pedido <PC> — não pode ser excluída`* (provada em `comprasCotacaoGerarPedido.api.test.js:127` e
  `comprasCotacaoItens.api.test.js:127`) → `handleDelete` (`Compras.js:185-203`) mostra essa literal em `toast.error`. O comprador
  confirma uma exclusão que não vai acontecer.
- O caminho que existe para excluir a convertida: excluir o pedido gerado (`excluirPedido`, RN-F12), que devolve `pedido_id` a `NULL`
  e libera a cotação; aí a lixeira dela volta.
- A lista vem de `GET /api/compras/cotacoes` com `pedido_id` e `pedido_numero` (LEFT JOIN, Etapa 41 T2) — não há servidor a mudar.
- O comentário de `comprasPedidoEditarExcluir.api.test.js:93-96` diz *"`cotacoes` e tabela CORE que o harness nao stuba"*: falso desde
  `008a041` (Etapa 40 T1), que pôs `cotacoes` em `server/tests/helpers/testApp.js:158-175`. O `CREATE TABLE IF NOT EXISTS` do teste
  virou no-op (a tabela do harness, com `pedido_id`, é a que vale).

## Decisão (letra B)

**Escolhido:** a lixeira da cotação segue o critério do `pedido_id` do "Gerar pedido" — some quando a cotação já gerou pedido. **Não**
segue o critério de status: cotação `rejeitada`/`cancelada` sem pedido continua excluível (o servidor aceita, e é justamente o caso
de quem quer limpar a lista). O 409 do servidor fica como está (defesa de quem chega por outro caminho, ou lista desatualizada).
**Descartado:** deixar a lixeira visível e desabilitada com dica (`title`) — ocupa lugar com um botão que não faz nada, e a coluna
Pedido ao lado já diz por quê; trocar a lixeira por um atalho "excluir o pedido" (ação nova, destrutiva, sem pedido de ninguém).

## Regras de negócio

- **RN-281.01** — Na aba Cotações, a cotação com `pedido_id` preenchido **não** mostra a lixeira; a que não tem `pedido_id` mostra
  (inclusive a `rejeitado`/`cancelado`). Editar continua em todas (a edição da convertida abre travada, Etapa 41 UX I1).
- **RN-281.02** — A lixeira que aparece continua funcionando como antes: confirma, faz `DELETE /compras/cotacoes/<id>`, toast
  *"Item excluído com sucesso"*; erro do servidor no toast com a literal dele.

Contrato de API: nenhum novo. Consome `GET /api/compras/cotacoes` (linhas com `pedido_id`) e `DELETE /api/compras/cotacoes/:id`
(200 / 409 *`Cotação <numero> já gerou o pedido <PC> — não pode ser excluída`*), sem mudança.

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | `Compras.js`: lixeira da cotação condicional a `!pedido_id`, com `data-testid="excluir-cotacao-<id>"`; teste (n) em `Compras.test.js` com controle positivo; comentário do teste de servidor corrigido | tronco | — |
| T2 | Fechamento (novidades de compras, spec/mapa, plano, estimado × realizado) | — | — |

Sem galhos (uma tela, sem servidor, sem motor, sem permissão, sem contrato novo); sem integração entre galhos.
