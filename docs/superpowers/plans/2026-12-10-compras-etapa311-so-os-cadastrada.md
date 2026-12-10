# Etapa 311 (Compras) — Pedido de compra só com OS cadastrada (fim da OS digitada)

> **Status:** ✅ entregue em 10/12/2026 — código e testes `422fd0dc`. Item 4 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (45min).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.04, cabeçalho). Letra B: **B118** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Eliminar o campo de digitação livre, utilizando exclusivamente as OS cadastradas, evitando duplicidades e
erros de vinculação."* O pedido antigo com OS digitada continua mostrando o que foi escrito.

## Regras

- **RN-311.01 (servidor, `POST`):** `os_texto` não vazio → 400 `A OS digitada não é mais aceita: escolha uma OS cadastrada ou Estoque (sem
  OS).`, nada gravado (rota e `criarPedido` direto — cotação e importação também passam por ele). `null`/`''`/espaços = sem OS digitada.
  Tipo inválido (objeto, booleano, lista) continua `OS digitada inválida.` (conferido antes). Com `os_id` junto, a recusa é a da 311 (o texto
  já é recusado sozinho).
- **RN-311.02 (servidor, `PUT`):** chave ausente não mexe; o **mesmo** texto gravado (aparado; número igual ao texto gravado também) passa;
  `null`/`''` limpa; outro texto → 400 com a mesma literal, nada muda. A exclusividade `os_id` × `os_texto` (*"Escolha a OS da lista ou
  digite, não os dois."*) continua para o pedido antigo. O teto de 60 caracteres saiu da OS do cabeçalho (o único texto aceito já nasceu
  dentro dele); a constante continua para a OS do item.
- **RN-311.03 (tela, `PedidoCompraForm.js`):** sai a opção *OS não cadastrada — digitar* e o campo editável. Pedido com `os_texto` e sem
  `os_id` abre na opção `__digitar__` rotulada `OS digitada (antiga): <texto>`, com `pedido-os-texto` desabilitado e só leitura; salvar com
  ela escolhida manda `os_texto` = o gravado e `os_id: null`; outra opção manda `os_texto: null`. **Escolha:** a opção antiga fica na lista
  até salvar (dá para voltar atrás); salvo com outra opção, o texto some e a opção não volta.
- Fora: a OS de cada item (`itens_pedido_compra.os_texto`, RN-193.07) e o documento (`linhaOs` continua imprimindo o texto antigo).

## Tasks

- [x] Servidor: `normalizarOsTexto(valor, gravado)` em `server/services/compras/pedidoCompraService.js` — `422fd0dc`.
- [x] Tela: opção e campo em `client/src/components/compras/PedidoCompraForm.js` — `422fd0dc`.
- [x] Testes do servidor: `comprasPedidoOsTexto.api.test.js` reescrito (o pedido antigo semeado por `UPDATE pedidos_compra SET os_texto`;
  cenários `[RN-311.01]` ×3 e `[RN-311.02]` ×2; G8 e os 60/61 caracteres saíram, G9 ficou só com os tipos inválidos);
  `comprasEtapa192Integracao` cenário 4 (o POST com texto agora é 400; o texto do documento é semeado). `comprasEtapa193Integracao`,
  `comprasPedidoOsPorItem` e `pedidoSaldoRecebido` só usam a OS do item — sem mudança — `422fd0dc`.
- [x] Testes da tela: (171a) e (171g) sem a opção de digitar; (192a..d) viraram (311a..f) — `422fd0dc`.
- [x] Documentação: novidades (seção 311, B118, topo), manual 14b.2b e 14b.3, specs (feature e mapa, linha 26; a linha 192 do mapa
  dizia que a OS digitada é aceita — anotada como certa até 10/12).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Arquivo | Resultado |
|---|---|
| `comprasPedidoOsTexto.api.test.js` | 13/13 |
| `comprasEtapa192Integracao.api.test.js` | 5/5 |
| `comprasEtapa193Integracao.api.test.js` | 5/5 |
| `comprasPedidoOsPorItem.api.test.js` | 11/11 |
| `pedidoSaldoRecebido.api.test.js` | 12/12 |
| `comprasPedidoOs.api.test.js` | 28/28 |
| `comprasPedidosRotas.api.test.js` | 5/5 |
| `PedidoCompraForm.test.js` (Jest) | 62/62 |
| `eslint PedidoCompraForm.js` (config do projeto) | sem aviso |

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| S1: `POST` aceita o texto (gravado = o próprio texto) | `[RN-311.01]` POST com os_texto; `[RN-311.01]` os_id e os_texto juntos (11/13) |
| S2: `PUT` aceita outro texto | `[RN-311.02]` PUT no pedido antigo + 5 cenários de leitura que dependem do texto (7/13) |
| S3: opção de digitar sempre na lista (pedido novo) | (171a), (171g), (311a), (311c), (311d) — 57/62 |
| S4: o payload manda o texto mesmo com outra opção | (311d), (311e) — 60/62 |
| S5: campo antigo editável (sem `readOnly`/`disabled`, com `onChange`) | (311c) — 61/62 |

md5 depois do restauro: `pedidoCompraService.js` `fbee4fd796ff0705c21cd8865904b999`, `PedidoCompraForm.js`
`d1854980223773214137492aad425bfd` (iguais aos de antes das sabotagens).

## Próxima tarefa detalhada — item 5 da estimativa: OS do item só entre as cadastradas (RN-PC.05)

> **Feita na Etapa 312** (`77bcd5cf`, 10/12/2026) — plano `docs/superpowers/plans/2026-12-10-compras-etapa312-os-do-item-cadastrada.md`.

- Tela: `client/src/components/compras/PedidoCompraForm.js:~1212` — a coluna OS do item é `<input list="pedido-os-itens">` (texto livre com
  sugestões, `datalist` em ~1330, `maxLength={OS_TEXTO_MAX}`). Trocar por um `<select>` das mesmas OS do cabeçalho (`ordensServico`), com
  padrão = a OS do cabeçalho; item antigo com texto que não é OS cadastrada mostra o texto só para leitura, como a 311 fez no cabeçalho.
- Servidor: `normalizarOsDoItem` (`pedidoCompraService.js:~308`) grava `itens_pedido_compra.os_texto` (texto, 60). Decidir no plano se o item
  passa a guardar `os_id` (coluna nova via `safeAlter`, no callback do `CREATE`) ou se o texto vira o número da OS cadastrada conferido no
  servidor. Atenção: o `PUT` **substitui** as linhas (não há linha antiga de onde herdar o texto) — a regra "mantém o texto antigo" precisa
  comparar com as linhas gravadas antes do `DELETE`, por `item_numero` ou `id`.
- Importação por planilha (`CHAVES_OS_DO_ITEM`, `pedidoCompraService.js:~1285`, aviso `campo: 'os_texto'`) e cotação também gravam a OS do
  item — conferir as duas portas.
- Testes que mudam de sentido: `comprasPedidoOsPorItem.api.test.js` (11), `comprasEtapa193Integracao` (cenário com `os_texto` por item),
  `PedidoCompraForm.test.js` (describe *Etapa 193 — OS por item*). Documento: a coluna OS do item (`pedidoDocumentoHtml.js`) continua lendo
  o que estiver gravado.
