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
| T1 | `Compras.js`: lixeira da cotação condicional a `!pedido_id`, com `data-testid="excluir-cotacao-<id>"`; testes (281a) e (281b) em `Compras.test.js` com controle positivo; comentário do teste de servidor corrigido | tronco | feita `1344dfa2`; Fase 5 `3618a5fc` |
| T2 | Fechamento (novidades de compras, spec/mapa, plano, estimado × realizado) | — | feita (commit de fechamento) |

Sem galhos (uma tela, sem servidor, sem motor, sem permissão, sem contrato novo); sem integração entre galhos.

## Execução (2026-11-30)

- **Fase 2** (um revisor fresco, as quatro perguntas): contrato, literal e RN conferem; o comentário do teste é falso. Uma ressalva
  incorporada aos documentos: pedido que já teve recebimento não pode ser excluído (`excluirPedido` → 409), então a cotação dele fica
  sem lixeira para sempre — coerente com o servidor, agora escrito no manual (14c.7) e nas novidades.
- **T1 (`1344dfa2`)**: RED medido antes do conserto — (281a) e (281b) vermelhos (`Received: null` no testid). Controle positivo, quatro
  sabotagens por `perl` com cópia no scratchpad e `md5sum` conferido: S1 "sempre mostra" derruba (281a); S2 "critério de status junto
  (`rejeitado`)" derruba (281a) e (281b); S3 "URL errada no DELETE" derruba (281b); S4 "esconde sempre" derruba os dois.
- **Fase 5 (`3618a5fc`)**, um revisor adversarial, dois achados reais, os dois reproduzidos:
  1. **Furo de teste**: o fixture não tinha cancelada sem pedido; um critério escondido `status !== 'cancelado'` passava verde. Entra a
     773 no (281a); a sabotagem S5 `status !== "cancelado"` agora derruba o (281a).
  2. **Comentário errado sobre `pedido_id`**: o comentário novo (e a mensagem de `1344dfa2`) diziam que o harness tem `pedido_id` desde
     `008a041`; a coluna entrou em `8d81cc52` (Etapa 41 T1). Comentário corrigido. A mensagem do commit `1344dfa2` fica como está (não     se reescreve histórico); a correção está em `3618a5fc` e aqui.
- **Divergência do previsto**: nenhuma no código. No fechamento, a lista "O que ainda NÃO existe em Compras depois da 41" da spec
  estava desatualizada em mais dois itens além dos desta etapa — o `ALTER … pedido_id` no primeiro boot (resolvido em `b3abc723`, G6) e a
  foto do fornecedor na ficha (Etapa 263, `9bf903a8`). Riscados com a correção dita.
- **Verificação final** (depois do último conserto): client `CI=true npx react-scripts test --watchAll=false --maxWorkers=2` **266/266 suítes, 3469/3469 testes** (a Fase 5 acrescentou asserção, não teste); build `Compiled successfully`. O servidor mudou só
  no comentário de um teste: `node tests/api/comprasPedidoEditarExcluir.api.test.js` 13 passou, 0 falhou; `test:api` inteiro **não**
  rodado (nenhum código de servidor mudou).

### Retro

- Rodadas de correção até verde: 1 (Fase 5).
- Achados da revisão: Fase 2, 0 defeitos (1 ressalva de documentação); Fase 5, 2 reais, 0 ruído.
- Paralelismo: nenhum galho (uma tela); os dois revisores rodaram em paralelo com a suíte.
- Defeito que escapou: — (preencher na próxima etapa).

## Próxima tarefa detalhada

A fila do Compras (`specs/modulo-compras/README.md`, tabela) não tem item executável: o **9** (nº de série + nº de controle
obrigatórios) espera a compradora dizer a tela. Enquanto isso, a próxima frente do Compras sai da lista "O que ainda NÃO existe em
Compras depois da 41" da mesma spec, medindo antes (Fase 0) — ela estava desatualizada em três itens nesta etapa. Candidata de
maior valor visível: **`window.confirm` no "Gerar pedido"** é barata, mas foi decisão (M6 da Fase 2 da 41: reversível pela lixeira do
pedido) — não é pendência. A de valor real é **comparar cotações de fornecedores diferentes para o mesmo material**: exige entidade nova
("processo de cotação" com N fornecedores) e passa de 2 h — quebrar antes de estimar (1ª parte: lista das cotações de um material lado a
lado, só leitura, consumindo `GET /api/compras/cotacoes` e `itens_cotacao` por `material_id`). Pontos de atenção: `cotacoes` é tabela
core (coluna nova toca `index.js` no callback do `CREATE`, o stub de `tests/helpers/testApp.js` e a A-consulta de produção); a cotação
convertida é travada por `pedido_id` (edição 409, exclusão 409, e desde esta etapa sem lixeira na tela).
