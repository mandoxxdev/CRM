# Etapa 303 (Compras) — Fornecedor inativo fora do pedido e da cotação

> Numeração unificada (continua da 302 do almoxarifado). Estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-01_fornecedor-inativo-no-pedido-e-na-cotacao.md` (1h45, commit `c5cc7914`).
> Pendência declarada desde a Etapa 40 (D5 do design: *"`assertFornecedor` continua não checando status — um pedido pode citar
> fornecedor inativo; declarado"*) e listada em `specs/modulo-compras/README.md` ("O que ainda NÃO existe em Compras depois da 41":
> *"`assertFornecedor` olhando status nas portas de pedido"*).

## Por que esta (Fase 0, 01/12/2026)

O comprador inativa um fornecedor (Compras → Fornecedores → Editar → Status *Inativo*) quando a empresa deixa de comprar dele. Hoje
isso só tira o fornecedor do seletor do **recebimento** do almoxarifado, do vínculo fornecedor × material (Etapa 212) e do "Gerar
pedido" da cotação (Etapa 41): o **formulário do pedido de compra e o da cotação continuam oferecendo o inativo**, sem marca, e o
servidor grava (201). O pedido sai para quem a empresa deixou de usar — e depois o almoxarifado nem consegue escolher esse fornecedor
no recebimento avulso. É erro de compra real, visível na tela, sem pergunta de negócio: a regra ("inativo não recebe compra nova") já
está escolhida em duas portas vizinhas; esta etapa a estende às outras.

**Descartados:**
1. **Comparar cotações lado a lado** (a "próxima tarefa" do plano da 281): exige entidade nova e passa de 2 h; e o histórico de preços
   por fornecedor no material (Etapa 214) já mostra as cotações e pedidos do material lado a lado — o ganho da 1ª parte é pequeno.
2. **C565 a C571 do almoxarifado** (entrega com lote só em prateleira bloqueada, regra automática da entrega): caso raro (prateleira
   bloqueada + lote), mexe na entrega sob as duas travas — 3 h ou mais, motor.
3. **`window.confirm` no "Gerar pedido"**: decisão M6 da Fase 2 da 41 (reversível pela lixeira do pedido), não pendência.
   Linha 9 do Compras (série/controle obrigatórios) espera a compradora — fora por regra.

## Medido antes (sobre `af41fac0`)

- `server/services/compras/pedidoCompraService.js:439` — `assertFornecedor` só confere que existe (400 *"Fornecedor não encontrado"*).
  Chamado por `criarPedido` (:695) — que serve `POST /api/compras/pedidos`, a importação de planilha (:1564) e o "Gerar pedido" da
  cotação (`cotacaoService.js:196`) — e por `atualizarPedido` (:908), que **sempre** recebe `fornecedor_id` (schema).
- `cotacaoService.js:115` (`criarCotacao`) e `:137` (`atualizarCotacao`) usam o mesmo `assertFornecedor`. `gerarPedidoDaCotacao`
  (:193-195) já recusa: *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido"* (`FORNECEDOR_INATIVO_CONVERSAO`).
- `fornecedores.status`: `'ativo' | 'inativo'` pelo `PUT` (Zod), `NULL` no legado — e `NULL` conta como ativo em todo lugar
  (`FornecedoresDoGrupo`, `FornecedoresDoMaterial.js:46`, aux do recebimento).
- Tela: `PedidoCompraForm.js:477` e `CotacaoForm.js:90` carregam `GET /compras/fornecedores` (traz `status`) e listam todos
  (`:961`, `:255`). O F2 (`FornecedorModal`) cria sempre ativo.
- Testes que congelam "inativo aceito" e mudam de lado: `comprasCotacaoRotas.api.test.js` (3) e
  `comprasFornecedorCotacaoIntegracao.api.test.js` (4)/(5) — o (5) usa o pedido criado com o inativo para provar a precedência do 409 de
  exclusão do fornecedor; passa a criar o pedido **antes** de inativar.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B97 — o pedido e a cotação recusam fornecedor inativo novo; o que já está gravado continua.** Criar, ou trocar para, um fornecedor
  inativo → 400. Salvar um pedido/cotação cujo fornecedor gravado **é o mesmo** e ficou inativo depois → passa (o comprador precisa
  corrigir a data ou a observação de um pedido antigo; reativar o fornecedor só para isso seria pior). Mesmo molde do grupo homologado
  (Etapa 103: "o mesmo valor passa"). **Descartado:** recusar também o mesmo (travaria pedido antigo); só avisar sem recusar (o servidor
  seria a única porta que deixa, e a importação de planilha passaria calada).
- **B98 — a importação de planilha segue a mesma regra**: o grupo cujo fornecedor está inativo vai para *Ignorados* com a mensagem do
  pedido (pela defesa que já existe em volta de `criarPedido`); os outros grupos entram. **Descartado:** procurar um fornecedor ativo de
  mesmo nome antes do inativo (mudaria qual fornecedor a planilha escolhe — sem pedido de ninguém).

## Regras de negócio

- **RN-303.01** — `POST /api/compras/pedidos` com `fornecedor_id` de fornecedor `status = 'inativo'` → **400**
  `{ error: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido" }`, nada gravado. Fornecedor com
  `status` `NULL` ou `'ativo'` → 201 como antes. Fornecedor inexistente continua 400 *"Fornecedor não encontrado"* (precedência:
  existe → ativo).
- **RN-303.02** — `PUT /api/compras/pedidos/:id`: trocar para fornecedor inativo → 400 com a literal da RN-303.01, nada gravado; manter
  o **mesmo** `fornecedor_id` gravado (mesmo que inativo) → 200. A guarda de recebimento (400 *"…já teve recebimento…"*) continua antes.
- **RN-303.03** — `POST /api/compras/cotacoes` com fornecedor inativo → **400**
  `{ error: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo na cotação" }`, nada gravado.
  `PUT /api/compras/cotacoes/:id`: trocar para inativo → 400 com essa literal; manter o mesmo → 200. A cotação convertida continua 409
  antes de tudo.
- **RN-303.04** — "Gerar pedido" da cotação: **inalterado** — a literal dele (*"…antes de gerar o pedido"*) continua a que sai (a guarda
  dele roda antes do `criarPedido`).
- **RN-303.05** — `POST /api/compras/pedidos/importar`: grupo de fornecedor inativo → cada linha em `ignorados` com
  `motivo: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido"`; os outros grupos são gravados.
- **RN-303.06** — Tela do pedido e da cotação: o seletor *Fornecedor* lista só os ativos (`status` `NULL` conta como ativo). Se o
  documento aberto para edição já tem um fornecedor inativo, ele aparece na lista como `<razão social> (inativo)` e, com ele
  selecionado, aparece abaixo o aviso (`data-testid="aviso-fornecedor-inativo"`):
  - pedido: *"Fornecedor inativo — o pedido pode ser salvo com ele, mas não pode ser trocado para outro inativo. Para usá-lo em pedidos
    novos, reative-o em Compras → Fornecedores."*
  - cotação: o mesmo com "a cotação" / "cotações novas".
  Trocar para um ativo tira o fornecedor inativo da escolha? **Não**: a opção do gravado continua na lista (dá para voltar a ele).
  Fornecedor inativo que **não** é o gravado nunca aparece.

Contratos: nenhuma rota nova; dois 400 novos com as literais acima. `GET /api/compras/fornecedores` sem mudança (a tela filtra; o
`?status=ativo` do servidor perderia o `NULL` legado e o fornecedor gravado).

## Fluxo até o último gesto (pergunta 4 da Fase 2)

- Inativar → abrir **Novo pedido** → o inativo não está na lista → não há gesto que o mande (só a API ou uma tela aberta antes da
  inativação: aí o servidor recusa com RN-303.01 e a tela mostra o erro no `role="alert"` que já existe).
- Pedido antigo de fornecedor que ficou inativo → **Editar** → aparece "(inativo)" + aviso → mudar a observação → **Salvar** → `PUT`
  com o mesmo `fornecedor_id` → 200 (RN-303.02). → **Imprimir/PDF** (lê o gravado, não passa por guarda) → ok. → **Recebimento** no
  almoxarifado pelo pedido (`recebimentos-aux/pedidos-compra/:id`, sem guarda de status) → continua recebendo o que foi pedido.
  → **PATCH status** (pedido recebido, modo só-status) → não manda fornecedor → inalterado.
- Cotação antiga de inativo → Editar → Salvar mesmo fornecedor → 200 → **Gerar pedido** → 400 da RN-303.04 (já era assim).
- Importação com uma linha de inativo e outra de ativo → um pedido gravado, a linha do inativo em *Ignorados* com a literal (RN-303.05).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor: `assertFornecedorAtivo(db, id, mensagem, idGravado)` em `pedidoCompraService` (criar/atualizar pedido) e `cotacaoService` (criar/atualizar cotação); teste novo `server/tests/api/comprasFornecedorInativo.api.test.js` (RN-303.01 a 05, incluindo a integração importação + gerar pedido); os dois testes antigos mudam de lado | tronco | — |
| T2 | Tela: filtro e marca "(inativo)" + aviso em `PedidoCompraForm.js` e `CotacaoForm.js`; testes `(303a)`… nos dois `.test.js` | galho (contra o contrato acima) | — |
| T3 | Fechamento (novidades de compras, spec/mapa, manual, plano, estimado × realizado) | — | — |

Integração entre galhos: o cenário (6) de T1 entra pela rota de importação e pelo "Gerar pedido" (as duas portas que chamam
`criarPedido` por dentro) e pela rota direta — a regra mora no serviço, então a prova é que as três portas a herdam.
