# Etapa 312 (Compras) — OS do item só entre as cadastradas

> **Status:** ✅ entregue em 10/12/2026 — código e testes `77bcd5cf`. Item 5 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h30).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.05). Letra B: **B119** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"A OS de cada item vira uma lista das OS cadastradas, já vindo com a OS escolhida no pedido, e pode ser
trocada item a item."* Continuação da Etapa 311, que tirou a OS digitada do cabeçalho.

## Desenho (o menor reversível)

- **Guarda o texto, confere na porta.** `itens_pedido_compra.os_texto` continua texto e passa a ser o `numero_os` da OS. Documento
  (`pedidoDocumentoHtml.js` `osDoItem`), lista, busca, Exportar Excel e importação seguem lendo o mesmo campo; sem migração.
  Descartado: coluna `os_id` no item (todas as leituras mudando junto, sem ganho para o pedido do cliente).
- **Aceito no servidor** (`assertOsDosItensCadastradas` + `numerosDeOsAceitos`, `pedidoCompraService.js`): texto igual (aparado) ao
  `TRIM(numero_os)` de uma OS **aberta** (fora de `STATUS_OS_FECHADA`, a régua da lista `GET /api/compras/aux/ordens-servico`), ou da OS do
  **cabeçalho** do pedido mesmo fechada (a lista da tela a inclui por `?incluir`), ou — só no `PUT` — um texto que **já estava** em algum
  item do pedido (lido antes do `DELETE` das linhas; por pedido, não por linha: reordenar mudaria a posição). Sem a tabela `ordens_servico`
  (banco sem o módulo operacional), nenhuma OS é cadastrada. A conferência roda depois de `resolverItens` (tipo e 60 caracteres primeiro) e
  antes de qualquer escrita. Cotação não é afetada (`resolverItens` não consulta OS; `gravarItens` não leva a coluna).
- **Tela:** `<select>` por item; item novo nasce com a OS do cabeçalho; trocar o cabeçalho reescreve só os itens cujo `os_texto` era o
  número da OS anterior (Estoque = `''`). Descartado: reescrever todos (apagaria a troca feita à mão) e só os vazios (o item posto em "—" à
  mão com o cabeçalho numa OS voltaria a herdar).

## Regras

- **RN-312.01 (servidor, `POST`):** OS do item que não é OS cadastrada aberta nem a OS do cabeçalho → 400 `OS do item não cadastrada:
  <texto>. Escolha uma OS da lista.`, nada gravado (rota e `criarPedido` direto). O id da OS em texto não é o número (recusa).
- **RN-312.02 (servidor, `PUT`):** a mesma regra; texto que já estava em algum item do pedido passa (pedido antigo); a recusa não mexe nas
  linhas. Trocado por OS cadastrada e salvo, o texto antigo não volta.
- **RN-312.03 (tela, `PedidoCompraForm.js`):** `<select>` `os-item-<material_id>` com `—` (valor `''`) e as OS de `ordensServico` com número
  (mais a OS do pedido, se não veio na lista), valor = `numero_os`, rótulo = `rotuloDaOs`. Item com `os_texto_gravado` que não é número da
  lista ganha a opção `OS digitada (antiga): <texto>` só nele (fica até salvar). Sai o `<datalist id="pedido-os-itens">` e `OS_TEXTO_MAX`.
- **RN-312.04 (importação):** OS do item não cadastrada aberta → aviso `{ campo: 'os_texto', motivo: 'OS do item não cadastrada: <texto> —
  a linha entrou sem OS' }` e a linha entra sem OS. Descartado recusar: sem o aviso o `criarPedido` recusava o grupo inteiro (medido, S4).

## Tasks

- [x] Servidor: `numerosDeOsAceitos`, `assertOsDosItensCadastradas`, chamadas em `criarPedido`/`atualizarPedido`, aviso na importação —
  `77bcd5cf`.
- [x] Tela: `<select>` do item, `numeroDaOsEscolhida`, `mudarOsDoCabecalho`, `os_texto_gravado` — `77bcd5cf`.
- [x] Testes do servidor: `comprasPedidoOsPorItem.api.test.js` (as OS dos cenários da 193 cadastradas no começo; o cenário do
  almoxarifado trocou `String(osItem)` por `OS 8001`; novos `[RN-312.01]` ×2, `[RN-312.02]`, `[RN-312.04]`, o pedido antigo semeado por
  `UPDATE itens_pedido_compra`); `comprasEtapa193Integracao.api.test.js` (4a: sem tabela de OS recusa; 4: cria a tabela e as OS → pedido →
  GET; 5: documento mostra as duas) — `77bcd5cf`.
- [x] Testes da tela: (193a..d) reescritos para o `<select>`; novos (312a..d) — `77bcd5cf`.
- [x] Documentação: novidades (seção 312, B119, topo), manual 14b.2, specs (feature, mapa linhas 25/27, linha 193 anotada).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Arquivo | Resultado |
|---|---|
| `comprasPedidoOsPorItem.api.test.js` | 15/15 |
| `comprasEtapa193Integracao.api.test.js` | 6/6 |
| `comprasPedidoOsTexto.api.test.js` | 13/13 |
| `comprasEtapa192Integracao.api.test.js` | 5/5 |
| `comprasPedidoOs.api.test.js` | 28/28 |
| `pedidoSaldoRecebido.api.test.js` | 12/12 |
| `comprasPedidosRotas.api.test.js` | 5/5 |
| `comprasPedidoImportar.api.test.js` | 13/13 |
| `comprasCotacaoGerarPedido.api.test.js` | 13/13 |
| `PedidoCompraForm.test.js` (Jest) | 66/66 |
| `eslint` dos dois arquivos da tela | sem aviso |
| `CI=true npx react-scripts build` | compilou |

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: `assertOsDosItensCadastradas` não confere | `[RN-312.01]` ×2, `[RN-312.02]` (12/15); integração 4a (5/6) |
| S2: `PUT` sem os textos gravados | `[RN-312.02]` (14/15) |
| S3: sem a exceção da OS do cabeçalho fechada | `[RN-312.01] OS FECHADA…` (14/15) |
| S4: importação sem conferir | `[RN-312.04]` (14/15) — e o grupo inteiro foi para `ignorados` |
| S5: item novo nasce `''` | (312a), (312b) — 64/66 |
| S6: trocar o cabeçalho não leva os itens | (312b) — 65/66 |
| S7: sem a opção `OS digitada (antiga)` | (312c), (312d) — 64/66 |

md5 depois do restauro: `pedidoCompraService.js` `b14002a4abdcefac643a1432ab717b8c`, `PedidoCompraForm.js`
`a4afcafda52318c47c0e6236db42705b` (iguais aos de antes das sabotagens).

### Limites conhecidos

- Item gravado com uma OS que **fechou depois** (e não é a do cabeçalho): continua salvando (é texto já gravado), mas a tela o mostra como
  `OS digitada (antiga): <número>`, porque a lista só traz as abertas.
- OS **renumerada**: o item guarda o número antigo (texto), ao contrário do cabeçalho, que lê o número vivo.

## Próxima tarefa detalhada — item 6 da estimativa: botão "+ Nova OS" no pedido (RN-PC.03)

> **Feita na Etapa 313** (`88d6194c`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa313-nova-os-no-pedido.md`. O `OSForm`
> **não** foi usado (janela curta nova, B120).

- **Tela de OS existente:** `client/src/components/operacional/OSForm.js` recebe `{ os, onClose }`; salva em ~277 e chama `onClose()` **sem**
  o id novo — para o pedido escolher a OS criada, `onClose` (ou um `onSalvo` novo, opcional) tem de receber o que o servidor devolveu. Não
  mexer no fluxo de Fábrica que já o usa (o parâmetro novo é opcional).
- **Servidor:** `POST /api/operacional/ordens-servico` (`server/index.js:~21048`) devolve `{ id, message }` e exige `numero_os`, `tipo_os` e
  `data_abertura`; o próximo número vem de `GET /api/operacional/ordens-servico/proximo-numero` (`index.js:~20955`). A checagem de permissão de
  criação (`index.js:~21052-21068`) deixa passar usuário **sem grupo nenhum** — conferir se o comprador do Compras consegue criar e anotar.
- **Molde da janela:** `client/src/components/compras/FornecedorModal.js` (portal + trava de foco, Etapa 173, F2 do fornecedor): a OS nova
  entra em `ordensServico` (topo), fica escolhida no cabeçalho e, pela regra da 312 (`mudarOsDoCabecalho`), os itens que acompanhavam o
  cabeçalho a recebem. Reusar `mudarOsDoCabecalho` em vez de `setOsId` direto.
- **Não tocar** em Propostas nem em `OSComercialForm`.
- Testes: `PedidoCompraForm.test.js` (botão, janela, OS nova escolhida no cabeçalho e nos itens), e um teste de servidor só se a rota mudar.
