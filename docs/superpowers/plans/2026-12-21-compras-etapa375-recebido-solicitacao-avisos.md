# Etapa 375 (Compras 1) — recebido, solicitação que vira pedido, avisos

> Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-21_compras-recebido-solicitacao-avisos.txt`. Spec e contratos:
> `specs/modulo-compras/recebido-solicitacao-e-avisos/README.md`. Decisões B1846 a B1855.
> **Fatia visível:** a etapa inteira.

## Fase 0 — medido no código

- `itens_pedido_compra.quantidade_recebida` está na unidade de **compra**: dá para comparar com a quantidade do pedido sem converter.
- A aprovação da solicitação só mudava o status; não havia coluna para o pedido, e duas pessoas podiam decidir a mesma solicitação.
- O item do pedido exige `material_id` do Almoxarifado; o material de escritório é outro cadastro.
- Não existe chave "usar aprovação" (D-320).
- `proximo-numero` exigia o Operacional; criar a OS, não (B1820).

## Tasks

- [x] T1 nome e prazo do pedido de cotação na comparação — `10c95178`
- [x] T2 próximo número da OS e repetido — `b49797ef`
- [x] T3 aviso no recebimento — `df922ffd`
- [x] T4 recebido; solicitação → pedido; rotas das solicitações fora do `index.js` — `d20b362d`
- [x] T5 integração pelo servidor de verdade (`comprasPeloServidorReal.api.test.js`)
- [x] T6 documentos

## Achados da revisão própria

- A decisão da solicitação era sobrescrita pela tela velha de outra pessoa (B1850).
- O próximo número somava 1 à última OS sem olhar se ele já existia.
- A coluna `UNIQUE` do número da OS deixava passar *os-012* ao lado de *OS-012*.
- Na planilha, as colunas novas iam no meio e deslocavam o *Valor total*; foram para o fim.

## Verificação

Servidor: `comprasRecebidoSolicitacaoAviso` 15, `comprasPeloServidorReal` 4, e os 95 arquivos vizinhos (pedido, cotação, recebimento, reposição e OS)
um a um, sem falha. Tela: `Etapa375Compras` 12, `RecebimentosPainelPedido` com 1 cenário novo; 36 arquivos de Compras, Recebimento e Fábrica (589
testes) verdes; build sem aviso. Sabotagens: 14 no servidor e 9 na tela, todas vermelhas. **A suíte inteira não foi rodada** (fica com quem integra).

## Retro

Rodadas até verde: 2. Achados da revisão: 4 reais, 0 ruído. Galhos em paralelo: nenhum. Defeito que escapou da etapa anterior: nenhum conhecido. Desta: a
preencher na próxima.

## Continuação feita — Etapa 378 (21/12/2026)

- [x] **Recebido no Excel e filtro "Falta receber" na lista de pedidos** (a próxima tarefa abaixo, como estava escrita) — `7677bd7d`. Medido antes: o
  **Só atrasados** é filtro do **servidor** (`?atrasados=1`, `server/routes/compras.js`, depois de montar a linha), então o *Falta receber* foi para o mesmo
  ponto: `?falta_receber=1` com `faltaReceber` em `server/services/compras/recebidoDoPedido.js` (`itens > 0`, `completos < itens`, status fora de
  `cancelado`/`rejeitado`; o `recebido` posto à mão com falta fica). Excel: *Itens*, *Itens completos*, *Recebido* no fim de `linhaExportPedido`.
  Decisões **B1878**, **B1879**. Testes: `comprasPedidoFaltaReceber.api.test.js` 5/5; `Compras.test.js` 44/44 ((378a-c); (h) e (171c) acompanham a ordem
  das colunas); vizinhos `comprasRecebidoSolicitacaoAviso` 15/15, `comprasPedidoAtraso` 11/11, `comprasPedidoAtrasoIntegracao` 9/9, `Etapa375Compras`,
  `Compras.fornecedores`, `datasDoChat…`, `PedidoCompraForm` 164/164; build `CI=true` limpo. 4 sabotagens vermelhas pela asserção certa.
- A B1852 continua sem resposta: `aprovacaoEmUso` em `server/services/compras/avisoDeAprovacao.js` segue como está.

## Próxima tarefa detalhada (escrita na Etapa 378 — feita na 380, `10626137`; plano `2026-12-21-crm-etapa380-continuacoes-2.md`)

**Quanto chegou e quanto falta de cada item no Excel da lista de pedidos.** A fila do mapa `specs/modulo-compras/README.md` está toda feita (linhas 1 a
55); a coisa de maior valor que sobra nesta feature é a última caixa aberta do checklist de `recebido-solicitacao-e-avisos/`: hoje o Excel diz *1 de 3 itens*,
mas não **qual** item falta, e é isso que o comprador manda ao fornecedor. O Excel já é uma linha por item, e cada item já vem do
`GET /compras/pedidos/:id` com `quantidade` e `quantidade_recebida` na **mesma unidade, a de compra** (B144; conferido no (a1) de
`comprasRecebidoSolicitacaoAviso.api.test.js`: `aberto.itens[0].quantidade_recebida`). Em `client/src/components/Compras.js`, `linhaExportPedido`: duas
colunas no fim, depois de *Recebido*: **Recebido do item** (número, `quantidade_recebida`) e **Falta do item** (número, `max(0, quantidade -
quantidade_recebida)`, arredondado a 3 casas); pedido sem item, as duas vazias. Pontos de atenção: (1) a régua da coluna *Recebido* é **por material**
(B1847: o mesmo material em duas linhas conta junto) e a do item é por linha — duas linhas do mesmo material podem mostrar 12 e 8 recebidos com o
pedido "completo"; escrever isso numa decisão B, ou repartir a soma do material pelas linhas; (2) linha sem material (frete, serviço): as duas vazias, como
a régua da 375; (3) a importação não pode ler as duas (conferir `CHAVES_*` em `pedidoCompraService.js`); (4) testes (h) e (171c) de `Compras.test.js`
congelam a ordem das colunas. Teste de tela em `Compras.test.js` (molde (378c)); não muda servidor.

## Próxima tarefa detalhada (escrita na Etapa 375 — feita na 378, `7677bd7d`)

**Recebido no Excel e filtro "falta receber" na lista de pedidos.** A lista já traz `recebido` (RN-375.01). Em `client/src/components/Compras.js`: três
colunas no fim da exportação (*Itens*, *Itens completos*, *Recebido*, este com `textoDoRecebido`) e uma caixa *Falta receber* ao lado de *Só atrasados*,
com `completos < itens` e status diferente de cancelado e rejeitado. Conferir com o *Só atrasados*, que olha a previsão. Se a **B1852** for
respondida com uma chave própria, trocar `aprovacaoEmUso` em `server/services/compras/avisoDeAprovacao.js`; é o único lugar.
