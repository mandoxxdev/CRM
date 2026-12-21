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

## Próxima tarefa detalhada

**Recebido no Excel e filtro "falta receber" na lista de pedidos.** A lista já traz `recebido` (RN-375.01). Em `client/src/components/Compras.js`: três
colunas no fim da exportação (*Itens*, *Itens completos*, *Recebido*, este com `textoDoRecebido`) e uma caixa *Falta receber* ao lado de *Só atrasados*,
com `completos < itens` e status diferente de cancelado e rejeitado. Conferir com o *Só atrasados*, que olha a previsão. Se a **B1852** for
respondida com uma chave própria, trocar `aprovacaoEmUso` em `server/services/compras/avisoDeAprovacao.js`; é o único lugar.
