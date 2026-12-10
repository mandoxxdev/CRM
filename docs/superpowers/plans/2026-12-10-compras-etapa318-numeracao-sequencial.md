# Etapa 318 (Compras) — número do pedido de compra só com dígitos, em sequência

> **Status:** ✅ entregue em 10/12/2026 — código e testes `e5420329`. Item 11 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.11, **corrigida**). Letra B: **B125** em
> `docs/compras-novidades-por-etapa.md`; dúvida **D-318**.

Pedido do Compras (03/12/2026): *"Substituir o identificador alfanumérico extenso por numeração exclusivamente numérica, automática e
sequencial (ex.: 000001, 000002, 000003). O identificador técnico poderá permanecer oculto. Definir a sequência inicial considerando os
pedidos existentes, sem duplicidades."* Segue a próxima tarefa detalhada do plano da Etapa 317.

## Medido antes (10/12/2026)

- `pedidos_compra.numero TEXT UNIQUE` (`server/index.js`, CREATE ~19495; stub do harness igual); `criarPedido` gerava o número por
  `inserirComNumeroUnico(db, 'PC', …)` (`services/almoxarifado/numeroDoc.js`): `PC-` + carimbo base36 + 8 sorteados, retry no `UNIQUE`.
  O helper é **compartilhado** com REQ/REC/REM/INV — não podia mudar para todos.
- `criarPedido` é a porta única: a tela, `POST /api/compras/cotacoes/:id/gerar-pedido` e `POST /api/compras/pedidos/importar` chamam ele.
- **O número é guardado como TEXTO fora do pedido:** `recebimentos_material_almoxarifado.pedido_compra_numero` (gravado na entrada e no
  faturamento, `receiptService.js` ~613 e ~1422); a trilha de auditoria leva o número em `dados_novos`. O recebimento acha o pedido por
  `WHERE p.numero = ?`; a lista do Compras busca por `p.numero LIKE`; avisos (`alertRegistry`), mensagens e o documento usam `numero`.
- Nenhuma tela formata ou interpreta o `PC-` (o cliente só exibe o `numero`); a lista ordena por `created_at`, não por número.
- 9 arquivos de teste afirmavam o formato `^PC-` (16 asserções).

## Desenho (o menor reversível — B125)

- **Servidor:** `pedidoCompraService.inserirComNumeroSequencial` substitui a chamada a `inserirComNumeroUnico` em `criarPedido`. O número
  sai de `proximoNumeroDoPedido`: tabela `numeracao_sequencial (chave TEXT PRIMARY KEY, ultimo INTEGER, updated_at)`, criada pelo serviço
  na primeira vez (`CREATE TABLE IF NOT EXISTS`, memorizado por `db` num `WeakSet` — nada muda no boot nem no harness), linha
  `chave = 'pedido_compra'` e um `UPDATE … SET ultimo = MAX(ultimo, piso) + 1 … RETURNING ultimo`.
- **Tela:** nada muda — todas as telas já mostram o `numero`.
- **Escolhido:** o próprio `numero` do pedido novo é o sequencial (um campo só); os `PC-…` antigos ficam como estão.
- **Descartado:** renumerar os antigos (texto gravado no recebimento e papel já enviado); coluna `numero_seq` só de exibição (trocar o
  número em cada tela, aviso e documento); `MAX(numero)+1` sem contador (reaproveitava o número do último pedido excluído — 3 arquivos de
  teste ficaram vermelhos com essa versão, medido); começar do `000001` ignorando os antigos.

## Regras

- **RN-318.01 (formato):** só dígitos, 6 casas com zeros à esquerda (`String(n).padStart(6, '0')`); passando de 999999, 7 casas.
- **RN-318.02 (de onde parte):** `piso = MAIOR(maior numero só de dígitos gravado, quantos pedidos têm número que não é só de dígitos)`.
  "Só de dígitos" = `GLOB '[0-9][0-9][0-9][0-9][0-9][0-9]*' AND NOT GLOB '*[^0-9]*'` (6 ou mais dígitos, nada além). Com 40 `PC-…`, o
  primeiro novo é `000041`; os números 1 a 40 ficam reservados para a D-318.
- **RN-318.03 (sem repetir):** o contador guarda o último entregue e só sobe (`MAX(ultimo, piso) + 1`, num comando só — dois pedidos
  juntos levam números diferentes e seguidos); o número de um pedido excluído não volta.
- **RN-318.04 (cinto e devolução):** colisão no `UNIQUE` de `numero` (`RE_COLISAO_NUMERO` da Etapa 31) → pega o próximo, até
  `NUMERO_TENTATIVAS` (5), senão 500 *"Não foi possível gerar um número único para o pedido de compra"*. Outra falha do `INSERT` devolve o
  número ao contador quando ninguém pegou outro depois (`WHERE ultimo = n`); senão fica um buraco, nunca repetição.
- **RN-318.05 (todas as portas):** tela, cotação → pedido e importação de planilha pegam o número da mesma sequência; `numero` no payload
  continua ignorado.
- **RN-318.06 (antigos e busca):** o `numero` dos pedidos antigos não muda; a busca da lista acha o antigo pelo `PC-…` e o novo pelos
  dígitos; o documento leva o número novo.

## Tasks

- [x] `inserirComNumeroSequencial` + `proximoNumeroDoPedido` + contador; comentários corrigidos (`numeroDoc.js` item 3 da correção,
  `opcoesPedido.js`, `routes/compras.js`, cabeçalho do serviço) — `e5420329`.
- [x] Testes: `server/tests/api/comprasPedidoNumeracao.api.test.js` (8 cenários, (318a) a (318h)); 9 arquivos com `^PC-` passam a
  afirmar `^[0-9]{6}$` — `e5420329`.
- [x] Documentação: novidades (seção 318, B125, D-318, topo), manual 1.1 (o pedido não segue a regra dos documentos do almoxarifado),
  14b.2 (o número), 14b.2/14c (exemplos `PC-…` → `000123`), specs (feature: status, linha 07, RN-PC.11 corrigida; mapa: linha 25 → itens
  12 a 19, linha 33 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoNumeracao.api.test.js` | 8/8 |
| Todos os `tests/api/*.api.test.js` que citam `pedidos_compra`, `/api/compras/pedidos`, `criarPedido` ou `gerar-pedido` (78 arquivos) + `coordenadaGuardadaMigracao` + `numeroDocumento` | 80 execucoes, todas com saida 0 (inclui `comprasPedidoNumeracao` 8/8, `coordenadaGuardadaMigracao` 6/6, `numeroDocumento` 9/9, `comprasPedidoCriar` 13/13, `comprasPedidoImportar` 13/13, `comprasCotacaoGerarPedido` 13/13) |

Cliente: nada mudou no `client/` (o número só é exibido); Jest e build não rodados nesta etapa.

### Controle positivo (sabotagem; restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: sem os zeros à esquerda | (318a) a (318h) — todos |
| SS2: o piso não conta os pedidos antigos | (318c) |
| SS3: "só de dígitos" aceita letra depois dos 6 dígitos | (318d) |
| SS4: lê o próximo e grava depois (dois comandos, 5 ms entre eles) | (318b) — 500 na corrida |
| SS5: contador ignora o último entregue (`SET ultimo = piso + 1`) | (318b) e (318g) |
| SS6: falha ao gravar não devolve o número | (318h) |
| Primeira versão (sem contador, `MAX(numero)+1` dentro do INSERT) | `comprasCotacaoFkProducao` (1), `comprasCotacaoGerarPedido` (10), `comprasCotacaoPedidoIntegracao` (A): excluir e gerar de novo recebia o mesmo número |

md5 do `pedidoCompraService.js` antes e depois do restauro: `731ebfd17812da27e201e1ca273094eb`.
Não sabotado: o retry da colisão de `UNIQUE` (com o contador atômico ele não dispara pela rota; fica de cinto, como na Etapa 31).

### Limites conhecidos

- Os pedidos antigos continuam `PC-…` (D-318).
- O piso conta os pedidos antigos **vivos**: excluir um `PC-…` antes do primeiro pedido novo baixa o ponto de partida em um (depois do
  primeiro novo, o contador manda).
- A tabela `numeracao_sequencial` nasce no primeiro pedido criado depois da atualização, não no boot.

## Próxima tarefa detalhada — item 12 da estimativa: histórico de alterações do pedido

Pedido do Compras (03/12): *"Cada pedido mostra o que mudou, quem mudou, a data e a hora."*

- **Hoje (medido 10/12):** só a troca manual de status (`alterarStatusPedido`) e o cancelamento (`cancelarPedido`, Etapa 317) gravam
  trilha em `auditoria_log_almoxarifado` (`entidade = 'pedido_compra'`, ação `STATUS_MANUAL_ALTERADO`, `dados_anteriores`/`dados_novos`
  em JSON, `registrarAuditoria` de `services/almoxarifado/audit.js`). Criar (`criarPedido`), editar (`atualizarPedido`, que reescreve as
  linhas por `inserirLinhasDoPedido`) e excluir **não** deixam trilha — o comentário do serviço diz "o core não tem auditoria" (~701 antes
  desta etapa). A trilha do fechamento automático existe (`pedidoFechadoSemTrilha`).
- **Desenho proposto:** trilha `PEDIDO_CRIADO` (com o número e o total) e `PEDIDO_EDITADO` com a **diferença** dos campos do cabeçalho
  (fornecedor, datas, condição, frete, OS, observações…) e dos itens (incluído, retirado, quantidade/valor mudou — por `material_id`),
  gravada só quando algo mudou; rota `GET /api/compras/pedidos/:id/historico` lendo `auditoria_log_almoxarifado` por `entidade =
  'pedido_compra' AND entidade_id = ?` (status manual, cancelamento, fechamento automático, criação, edição), em ordem; painel
  **Histórico** no formulário do pedido (data e hora locais, quem, o que mudou em frase).
- **Pontos de atenção:** a trilha não pode derrubar a gravação (molde do `try/catch` + `console.warn` do cancelamento); a edição passa
  pelo `PUT` e pela tela — diferença calculada no servidor, comparando o relido antes com o gravado; não gravar trilha vazia; permissão da
  rota igual à do `GET` do pedido.
- **Testes:** pela rota real — criar → 1 linha; editar quantidade de um item → linha com antes/depois; editar sem mudar nada → nenhuma
  linha nova; cancelar e trocar status aparecem na rota; cliente (o painel mostra as linhas); controle positivo.
