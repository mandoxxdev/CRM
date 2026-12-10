# Etapa 316 (Compras) — avisos de preço e quantidade faltando no pedido de compra

> **Status:** ✅ entregue em 10/12/2026 — código e testes `8bbf7a17`. Item 9 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (45min).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.09). Letra B: **B123** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Antes de salvar, o pedido avisa os itens sem preço, sem quantidade ou sem destino."* Segue a próxima
tarefa detalhada do plano da Etapa 315.

## Medido antes (10/12/2026)

- A única recusa local era `LITERAL_SEM_ITEM`; o aviso fixo `LITERAL_AVISO_PRECO` dizia que havia item sem preço, não qual.
- O servidor recusa quantidade ≤ 0 ou não número (`QTD_ITEM_PEDIDO_INVALIDA`, `services/compras/schemas.js`) com o caminho Zod
  `itens.N.quantidade` — a posição, não o material — e aceita preço ausente/0.
- Destino: desde a Etapa 312 o item nasce com a OS do cabeçalho; *—* é estoque (escolha válida), e *—* num pedido com OS só existe por troca
  manual ("o item trocado à mão … para '—' com o cabeçalho numa OS fica como está", comentário de `mudarOsDoCabecalho`) ou em pedido
  antigo, de antes da OS por item.

## Desenho (o menor reversível)

- **Só a tela** (`client/src/components/compras/PedidoCompraForm.js`); servidor sem mudança.
- `semQuantidade(it)` = `!(Number(it.quantidade) > 0)` (vazio, 0, negativo); `semPreco(it)` = `!(Number(it.valor_unitario) > 0)`;
  `listaDeItens` junta os códigos (`codigo` → `descricao` → `material N`), sem repetir.
- Abaixo da tabela de itens (fora do pedido só-status): `aviso-itens-sem-quantidade` e `aviso-itens-sem-preco`; o aviso fixo do custo médio
  continua. Campo marcado: `aria-invalid` + classe `pedido-form-falta` (borda vermelha) na quantidade; `pedido-form-falta-preco` (âmbar) no
  preço (`PedidoCompraForm.css`).
- `handleSubmit`: depois da recusa de "sem item" e antes do payload, item sem quantidade → `setErro` com a frase do aviso, sem POST/PUT.
- **Descartado (B123):** aviso de destino; janela de confirmação listando os itens sem preço; recusar o item sem preço.

## Regras

- **RN-316.01 (aviso de quantidade):** com item de quantidade vazia, zero ou negativa, abaixo dos itens: *"Itens sem quantidade: ⟨códigos⟩ —
  a quantidade deve ser um número maior que zero."*; o campo do item fica `aria-invalid="true"`; corrigida a quantidade, o aviso some.
- **RN-316.02 (recusa de quantidade):** **Salvar pedido** com item assim → a mesma frase em `role="alert"`, sem chamar o servidor; só os
  itens que faltam aparecem.
- **RN-316.03 (aviso de preço):** com item de preço vazio ou zero: *"Itens sem preço: ⟨códigos⟩."* (além do aviso fixo do custo médio); o
  salvar segue sem confirmação e manda `valor_unitario: 0`.
- **RN-316.04 (só status):** o pedido que já teve recebimento não mostra os dois avisos e segue no `PATCH …/status`.

## Tasks

- [x] Avisos, marcação dos campos e a recusa local no `PedidoCompraForm.js` (+ duas regras no `.css`) — `8bbf7a17`.
- [x] Testes da tela: bloco "Etapa 316" de `PedidoCompraForm.test.js`, (316a) a (316d), 6 cenários contando o `test.each` — `8bbf7a17`.
- [x] Documentação: novidades (seção 316, B123, topo), manual do Almoxarifado 14b.3 (linha da quantidade na tabela e parágrafo "Item sem
  preço é aviso, não recusa"), specs (feature: status, linha "Validação", RN-PC.09; mapa: linha 25 → itens 10 a 19, linha 31 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| Jest `--testPathPattern="PedidoCompraForm" -t "Etapa 316"` | 6/6 (83 pulados) |
| Jest `--testPathPattern="PedidoCompraForm\|NovoMaterial\|NovaOs\|Compras.test\|compras/"` (`--maxWorkers=2`) | 17 suítes, 328/328 |
| `CI=true npx react-scripts build` | compilou |

Sem mudança no servidor nem no schema: o `coordenadaGuardadaMigracao` não precisa rodar.

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: sem a recusa local de quantidade no `handleSubmit` | (316a) os três (`""`, `"0"`, `"-2"`) |
| S2: o aviso de preço lista todos os itens | (316c) |
| S3: preço vazio vira recusa | (316c) |
| S4: aviso de preço também no pedido só-status | (316d) |
| S5: `semQuantidade` só com `=== 0` (negativo passa) | (316a) `"-2"` |
| S6: `aria-invalid` sempre falso | (316a) os três |

md5 depois do restauro (igual ao de antes): `PedidoCompraForm.js` `029833170d785b0444b61f898f1ddbd2`.

### Limites conhecidos

- Sem aviso de destino (B123): volta com a divisão do item entre destinos (itens 17/18).
- A importação por planilha continua com as regras dela (o servidor recusa a linha).

## Próxima tarefa detalhada — item 10 da estimativa: cancelamento com motivo, sem apagar o pedido (1h30)

> **Feita na Etapa 317** (`65650363`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa317-cancelamento-com-motivo.md`. Mudou
> do proposto: **cancelar é aceito com recebimento** (a troca manual sempre aceitou, e o almoxarifado já trata pedido cancelado com nota);
> cotação e solicitação continuam ligadas; o `DELETE` ficou no servidor, sem botão (B124).

Pedido do Compras (03/12): *"Cancelar pede o motivo e guarda quem cancelou e quando. O pedido cancelado continua na lista para
consulta."* RN-PC.10 da spec: *"cancelar exige motivo; grava usuário e data; a exclusão definitiva sai da tela."*

- **Hoje (medido 10/12):** `cancelado` já é status (`STATUS_PEDIDO_COMPRA`, `services/compras/schemas.js`); qualquer usuário do Compras põe
  qualquer status pelo select do formulário, `POST`/`PUT` e `PATCH /api/compras/pedidos/:id/status` (`routes/compras.js`, ~420); a troca
  manual de status vai para `auditoria_log_almoxarifado` como `STATUS_MANUAL_ALTERADO` (`alterarStatusPedido`,
  `pedidoCompraService.js` ~894); excluir é `DELETE` definitivo (`excluirPedido`, ~1038; 409 com recebimento), que solta as solicitações
  (`liberarSolicitacoesDoPedido`) e a cotação (`cotacoes.pedido_id`); a lista (`client/src/components/Compras.js`) tem a lixeira com
  `window.confirm`.
- **Desenho proposto (B124):** colunas `cancelado_motivo`, `cancelado_por`, `cancelado_por_nome`, `cancelado_em` em `pedidos_compra` (ALTER no
  callback do CREATE — e rodar `tests/api/coordenadaGuardadaMigracao.api.test.js`: o primeiro boot tem de ficar limpo); rota
  `POST /api/compras/pedidos/:id/cancelar` `{ motivo }` (mínimo de caracteres, literal própria) que grava status + os quatro campos +
  auditoria; recusar já cancelado e com recebimento; `cancelado` pelos outros caminhos (`PUT`/`PATCH`/`POST`) recusado com *"Para cancelar,
  use o botão Cancelar e informe o motivo."*; na lista, a lixeira dá lugar ao **Cancelar**; motivo/quem/quando visíveis no pedido.
- **Decidir e registrar:** manter ou não o `DELETE` no servidor (reversível: manter, mas só para pendente/nunca enviado?); a cotação continua
  presa ao pedido cancelado (o pedido existe) ou é liberada; solicitações da Reposição vinculadas.
- **Testes:** servidor pela rota real (`tests/helpers/testApp.js`, `requirePermission` real), incluindo criar → cancelar → GET → lista;
  cliente (lista e formulário); controle positivo.
