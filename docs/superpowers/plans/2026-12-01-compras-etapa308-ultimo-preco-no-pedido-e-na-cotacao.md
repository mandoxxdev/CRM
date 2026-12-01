# Compras Etapa 308 — último preço comprado no pedido e na cotação

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_ultimo-preco-no-pedido-e-na-cotacao.md`
> (`29fa9ae7`, 1h30). Numeração unificada: continua da 307 (Compras).

## Por que esta

O comprador digita o **valor unitário** de cada item em todo pedido de compra e toda cotação — é o gesto mais repetido do módulo — e não vê,
nessa hora, por quanto o material foi comprado da última vez. O histórico de preços (Etapa 214) existe, mas mora no cadastro do material
(Compras → Materiais → editar) e atrás da porta de quem **cadastra** material (`portaCompras.leitura` = `ACOES_DO_CADASTRO`): o comprador
comum nem o alcança. Um valor digitado errado (*"1250"* no lugar de *"12,50"*) vira pedido emitido ao fornecedor e custo médio errado no
recebimento. Esta etapa põe o último preço pago abaixo do campo, com um botão para usá-lo e um aviso quando o digitado foge muito dele.

Candidatos medidos e descartados (Fase 0, sobre `978d8103`):
1. **Máscara de CNPJ no modal do grupo** (próxima tarefa do plano da 307) — polimento de ~30 min; o aviso já existe.
2. **D21 da Frota** (status da manutenção validado no servidor) — pequeno, e o módulo ainda não é usado em produção.
3. **D (293) 1 do almoxarifado** — fora por pedido do pacote; e o tema da vírgula (D (299) 2) também.
4. **Pré-carga do pedido por `?cotacao=`** (lista "O que ainda NÃO existe depois da 41") — o *Gerar pedido* da cotação já cobre o caso.

## Fase 0 — medido

- `GET /api/compras/materiais/cadastro/:id/historico-precos` (`server/routes/almoxarifado.js:1224`,
  `services/compras/fornecedoresDoMaterial.js:194`): pedidos **e** cotações do material, sem cancelado/rejeitado de pedido, `LIMIT 100`;
  porta `portaCompras.leitura` (admin do Compras ou do sistema). O formulário do pedido usa `checkModulePermission('compras')` em todas as
  rotas (`server/routes/compras.js:138-516`) — a leitura nova fica nesse portão.
- `client/src/components/compras/PedidoCompraForm.js`: campo `valor-item-<material_id>` (:1178), `soStatus` (:418, pedido com recebimento),
  `id`/`edicao` (:387-390), `fornecedorId`; `useCodigosDoFornecedor` (`codigosDoFornecedor.js`) é o molde do hook (lê por fornecedor, `null`
  enquanto não leu, falha calada).
- `client/src/components/compras/CotacaoForm.js`: `cotacao-valor-item-<material_id>` (:402), `convertida` (:88, travada).
- Status do pedido (`schemas.js:60`): `pendente, aprovado, rejeitado, em_analise, enviado, recebido, cancelado`.
- Os testes das duas telas mockam `api.get` **rejeitando** URL desconhecida — a leitura nova, sem mock, cai no `catch` e a tela fica como antes.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B109 — "último preço" é o de PEDIDO, não o de cotação.** Pedido é o que foi comprado; cotação é oferta (inclusive rejeitada). Entram os
  pedidos que não estão cancelados nem rejeitados (a régua do histórico da 214), com preço maior que zero (pedido sem preço não é preço).
  Inclui pendente e em análise. **Descartado:** só recebidos (pedido aprovado e ainda não entregue é o preço mais atual combinado); incluir
  cotação (a oferta rejeitada não é referência de compra). Reversível: a condição do `WHERE`.
- **B110 — o aviso de preço fora do comum: mais que o dobro ou menos que a metade, só na mesma unidade, sem bloquear.** O limite é uma
  constante da tela. **Descartado:** um percentual pequeno (20%, 30%) — avisaria em todo reajuste normal e o aviso deixaria de ser lido; bloquear
  (preço pode mesmo dobrar). Unidade diferente (último em CX, agora UN) não compara — o rótulo mostra a unidade do último.
- **B111 — rota nova de leitura no portão do pedido, não abrir a do histórico.** `GET /api/compras/pedidos-aux/ultimos-precos` com
  `checkModulePermission('compras')`, como o resto do formulário. **Descartado:** baixar o portão do histórico da 214 (ele mostra também as
  cotações; é decisão separada). Quem abre o formulário do pedido já vê os pedidos com preço na lista da aba — a rota não expõe nada novo.

## Regras de negócio

- **RN-308.01 — qual é o último preço.** Para cada material, a linha de pedido de compra mais recente com `valor_unitario > 0`, de pedido cujo
  status (sem caixa e sem espaço) não é `cancelado` nem `rejeitado`; ordem: data do pedido (`data_pedido`, senão a data de criação) decrescente,
  depois o id do pedido e o da linha decrescentes. `excluir_pedido` tira o pedido em edição (senão o pedido mostraria o próprio preço).
- **RN-308.02 — do mesmo fornecedor.** Com `fornecedor_id`, a mesma régua restrita aos pedidos desse fornecedor vem em `do_fornecedor`.
- **RN-308.03 — o que a tela mostra abaixo do valor unitário** (`data-testid="ultimo-preco-<material_id>"` no pedido,
  `cotacao-ultimo-preco-<material_id>` na cotação), com a referência = `do_fornecedor`, senão `ultimo`:
  - com `do_fornecedor`: *"Último deste fornecedor: R$ 12,50/UN · PC-2026-0012 · 10/11/2026"*;
  - sem ele (ou sem fornecedor escolhido): *"Último: R$ 12,50/UN · FORN X · PC-2026-0012 · 10/11/2026"* (nome fantasia, senão razão social);
  - se há `do_fornecedor` **e** o `ultimo` é de outro fornecedor, segunda linha *"Último de outro fornecedor: R$ 11,00/UN · FORN Y ·
    PC-… · dd/mm/aaaa"*;
  - material nunca comprado (ou a leitura falhou, ou ainda não voltou): nada.
- **RN-308.04 — botão "Usar".** Ao lado do rótulo da referência, `data-testid="usar-ultimo-preco-<material_id>"` (cotação:
  `cotacao-usar-ultimo-preco-…`), `type="button"`, texto *"Usar"*, `title` *"Usar o último preço"*: põe o preço da referência no valor unitário
  da **linha** (só dela, pela chave local). Não aparece quando o valor digitado já é igual à referência, nem no pedido só-status
  (`teve_recebimento`) nem na cotação convertida.
- **RN-308.05 — aviso de preço fora do comum** (`data-testid="aviso-preco-<material_id>"`, cotação `cotacao-aviso-preco-…`, `role="status"`):
  com valor digitado `v > 0`, referência `r > 0` e **a mesma unidade** (sem caixa e sem espaço) do item e da referência:
  - `v > 2·r` → *"Atenção: R$ 1.250,00 é mais que o dobro do último preço (R$ 12,50). Confira antes de salvar."*
  - `v < r/2` → *"Atenção: R$ 5,00 é menos que a metade do último preço (R$ 12,50). Confira antes de salvar."*
  - exatamente o dobro ou a metade, vazio, zero, unidade diferente, sem referência: nada. Some no pedido só-status e na cotação convertida.
  - **Não bloqueia:** o salvar manda o valor digitado (o aviso não muda o payload).
- **RN-308.06 — quando a tela lê.** Uma leitura por conjunto de materiais das linhas + fornecedor (+ pedido em edição); muda o conjunto (item
  incluído ou removido) ou o fornecedor → lê de novo; a resposta velha que chega depois da nova não vale (`vivo`). Duas linhas do mesmo material
  mostram a mesma referência.
- **RN-308.07 — porta.** Sem login → 401; sem o módulo Compras → 403 do portão; `materiais` ausente ou sem id válido → `200 {}`; mais de 200
  ids distintos → **400** *"No máximo 200 materiais por consulta"*. Ids que não são inteiros positivos são ignorados; `fornecedor_id` e
  `excluir_pedido` inválidos valem como ausentes. Só leitura: nada é gravado.

## Contrato

`GET /api/compras/pedidos-aux/ultimos-precos?materiais=1,2,3&fornecedor_id=5&excluir_pedido=7`
(`authenticateToken`, `checkModulePermission('compras')`; registrada junto de `pedidos-aux/opcoes`)

```json
200 {
  "3": {
    "ultimo":        { "pedido_id": 9, "numero": "PC-2026-0009", "data": "2026-11-10", "fornecedor_id": 4, "fornecedor_nome": "FORN Y",
                       "valor_unitario": 11, "unidade": "UN" },
    "do_fornecedor": { "...mesma forma...": "" }   // null quando não há (ou sem fornecedor_id)
  }
}
```
Material sem compra não aparece na resposta. Erros: 401, 403 (portão), 400 `{ "error": "No máximo 200 materiais por consulta" }`, 500
`{ "error": <mensagem> }`.

Serviço: `server/services/compras/ultimosPrecos.js` (`ultimosPrecos(db, { materiais, fornecedorId, excluirPedido })`, `lerIds`).
Tela: `client/src/components/compras/ultimoPreco.js` (`useUltimosPrecos`, `UltimoPreco` — o rótulo, o botão e o aviso; `avisoDePreco` puro).

## Fluxo até o último gesto (pergunta 4 da Fase 2)

Pedido novo → escolher fornecedor → buscar material → **Adicionar** (lê; aparece o rótulo) → digitar valor (aviso acompanha) ou **Usar**
(valor = referência, aviso some) → trocar o fornecedor (lê de novo, rótulo muda) → **Salvar** → `POST` com o valor digitado (o aviso não muda o
payload; o servidor não sabe do aviso) → a lista. Editar o pedido → `GET /:id` → lê com `excluir_pedido` = o próprio id → **Salvar** `PUT`.
Pedido com recebimento → só rótulo, sem botão nem aviso; o `PATCH` de status não muda. Cotação: mesmo fluxo sem `excluir_pedido`; **Gerar
pedido** não passa pelo formulário (o preço vem da cotação, como antes).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor: `ultimosPrecos.js` + rota; teste `comprasUltimosPrecos.api.test.js` (RN-308.01, 02, 07; integração: criar pedidos pela rota real e ler) | tronco | — |
| T2 | Tela: `ultimoPreco.js` + as duas telas; testes `UltimoPreco.test.js` montados pelo `AppRoutes` nas URLs reais do pedido e da cotação (RN-308.03 a 06) | galho (contra o contrato acima) | — |
| T3 | Fechamento | — | — |

Integração que cruza: o (308i) do servidor cria pedidos pelo `POST /api/compras/pedidos` real (não por `INSERT`) e lê pela rota nova — prova
que o que a tela grava é o que a leitura acha.
