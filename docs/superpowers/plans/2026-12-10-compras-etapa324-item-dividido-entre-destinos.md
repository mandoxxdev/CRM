# Etapa 324 (Compras) — Um item do pedido dividido entre várias OS, departamento ou estoque geral (1ª parte: no pedido)

> **Status:** ✅ entregue em 10/12/2026 — código e testes `49a83eef`. Item 17 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (2h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.17, nova). Letra B: **B131** em
> `docs/compras-novidades-por-etapa.md`; pergunta **D-324** (decide o item 18).

Pedido do Compras (03/12/2026): *"Rateio de item por destino"* — *"No pedido, um item pode ser dividido entre destinos (ex.: 40 kg para
uma OS, 30 kg para outra, 30 kg para o estoque), com o custo de cada parte. O fornecedor continua recebendo um item só."* Exemplo do
cliente: 100 kg a R$ 20,00/kg → OS 1897 40 kg R$ 800; OS 1898 30 kg R$ 600; Estoque geral 30 kg R$ 600; total 100 kg R$ 2.000. Segue a
próxima tarefa detalhada do plano da Etapa 323, **com o escopo reduzido**: o documento do fornecedor não lista os destinos (o pedido diz
que o fornecedor vê um item só — o plano da 323 dizia "o impresso lista os destinos embaixo do item") e o recebimento fica para o item 18.

## Medido antes (10/12/2026)

- O item tinha **uma** OS (`itens_pedido_compra.os_texto`, Etapas 193/312), só justificativa. Quem reserva na chegada é a OS do
  **cabeçalho** (`reservaDaOs.osDoRecebimento`; `reservaChegadaService.distribuirParaOs`).
- O `PUT` apaga e regrava as linhas (`atualizarPedido`: `DELETE FROM itens_pedido_compra` + `inserirLinhasDoPedido`); `excluirPedido`
  apaga as linhas antes do cabeçalho. Em produção a FK está ligada; no harness, desligada.
- **"Departamento":** o plano da 323 e a spec apontavam `setores_almoxarifado` (*"os setores já cadastrados"*). **Estava errado:** essa
  tabela (`schema.js` ~1471, seed `SETORES_ALMOX_SEED`) são as áreas físicas do almoxarifado (Bancada, Corredor A, Área Externa…). Os
  departamentos são `setores_requisicao_almoxarifado` (`sectorMaterialService.ensureSetoresRequisicao`, seed Engenharia, Produção,
  Comercial, Compras, Financeiro…), a lista do campo **Departamento** da requisição (`GET /api/almoxarifado/setores-requisicao`, que exige o
  módulo do almoxarifado). `SETORES_REQUISICAO` (`schema.js:63`) é uma terceira lista, só da rota de metadados — não usada.
- `PedidoCompraItemSchema` é `looseObject`: a chave `destinos` passa pelo Zod sem mudança.
- `comprasCotacaoFkProducao.api.test.js` monta um banco com a DDL de produção lida dos arquivos e FK ligada — precisa da tabela nova.

## Desenho (B131)

- **Tabela** `itens_pedido_compra_destinos (id, item_id FK → itens_pedido_compra ON DELETE CASCADE, tipo CHECK os|setor|estoque, os_id,
  os_numero, setor, quantidade, ordem, created_at)` + índice em `item_id`, no `initSchema` logo depois de `itens_pedido_compra`.
- **Serviço** `server/services/compras/destinosDoItem.js`: `normalizarDestinos` (sem banco), `resolverDestinos` (OS, departamento, repetido;
  antes de qualquer escrita), `gravarDestinos`, `apagarDestinosDoPedido`, `lerDestinosDoPedido`, `textoDosDestinos` (histórico).
- `pedidoCompraService`: `criarPedido`/`atualizarPedido` chamam `resolverDestinos` depois de `assertOsDosItensCadastradas`;
  `inserirLinhasDoPedido` grava os destinos com o `lastID` da linha; `atualizarPedido` e `excluirPedido` apagam os destinos antes das linhas;
  `relerPedido` devolve `itens[].destinos` com `custo` (quantidade × `valor_unitario` da linha, 2 casas).
- `historicoDoPedido`: a foto do item ganha `destinos` (texto *"OS 1897: 40; OS 1898: 30; Estoque geral: 30"*), campo *destinos*.
- Rota `GET /api/compras/aux/setores` (`id`, `nome` dos ativos), no portão do Compras.
- **Tela:** `EditorDeDivisao.js` (editor em *detalhes*) e `regrasDaDivisao.js` (funções puras: soma, falta, recusa com as literais do
  servidor, payload, rascunho). `PedidoCompraForm`: `destinos` na linha; dividir limpa a OS do item; a coluna OS mostra *dividido (n)*;
  trocar a OS do cabeçalho não mexe no item dividido; recusa local antes do `POST`/`PUT`; `destinos` no payload **só** do item dividido
  (ausente = sem divisão no servidor — os payloads antigos não mudam); rascunho e cópia (`copiaDoPedido.js`) levam a divisão; na reposição,
  uma OS da divisão que não está mais aberta tira a divisão inteira do item, com aviso. Departamentos carregados na primeira divisão.
- **Descartado:** destinos no documento do fornecedor; gravar o custo; `setores_almoxarifado`; OS do item junto com destinos; mexer no
  recebimento.

## Regras

- **RN-324.01 (sem divisão = como antes):** `destinos` ausente, `null` ou `[]` → o item é gravado como hoje (OS do item da Etapa 312);
  `GET` devolve `destinos: []`.
- **RN-324.02 (validação, antes de qualquer escrita; 400 e nada gravado):**
  - soma ≠ quantidade (comparadas em 4 casas) → *"Os destinos do item ⟨código⟩ somam ⟨soma⟩ e o item tem ⟨quantidade⟩: a soma dos destinos
    deve ser igual à quantidade do item."*;
  - quantidade ≤ 0 ou não número → *"A quantidade de cada destino deve ser maior que zero."*;
  - `tipo` fora de os/setor/estoque → *"Destino do item inválido: escolha OS, departamento ou estoque geral."*; não lista →
    *"Destinos do item inválidos."*;
  - OS faltando → *"Escolha a OS do destino."*; departamento vazio → *"Escolha o departamento do destino."*;
  - estoque geral 2x → *"O estoque geral só pode aparecer uma vez nos destinos do item."*;
  - mesmo destino 2x → *"Destino repetido no item: ⟨OS número | departamento⟩. Junte as quantidades numa linha só."*;
  - item dividido com `os_texto` → *"Item dividido entre destinos não leva a OS do item: a OS vai em cada destino."*;
  - OS inexistente ou encerrada (que não seja a do cabeçalho nem uma já gravada num destino deste pedido) → *"OS do destino não cadastrada
    ou encerrada: ⟨número | #id⟩. Escolha uma OS da lista."*;
  - departamento fora de `setores_requisicao_almoxarifado` ativos (e não gravado antes neste pedido) → *"Departamento não cadastrado:
    ⟨nome⟩. Escolha um da lista."*.
- **RN-324.03 (`PUT`):** substitui linhas e destinos; sem destinos desfaz a divisão; nenhum destino órfão (FK ligada ou não).
- **RN-324.04 (leitura):** `itens[].destinos = [{ tipo, os_id, os_numero, setor, quantidade, custo }]`, na ordem gravada; `os_numero` é a
  foto do número no salvar.
- **RN-324.05 (histórico):** a edição que muda a divisão grava *Item ⟨código⟩ — destinos* de/para.
- **RN-324.06 (documento):** o documento do fornecedor e a prévia continuam com uma linha por item, sem os destinos.
- **RN-324.07 (tela):** editor em *detalhes*; *dividido (n)* na coluna OS (título com os destinos); falta/passou/distribuído; recusa
  local com as literais do servidor; cópia e rascunho levam a divisão (OS que fechou → divisão do item fora, com *"A divisão do item
  ⟨código⟩ ficou de fora: a OS ⟨número⟩ não está mais aberta — divida de novo."*).

## Tasks

- [x] Tabela, serviço `destinosDoItem.js`, ligação em criar/editar/excluir/reler, histórico, rota `aux/setores` — `49a83eef`.
- [x] Tela: `EditorDeDivisao.js`, `regrasDaDivisao.js`, `PedidoCompraForm.js` (linha, payload, rascunho, reposição), `copiaDoPedido.js`,
  CSS — `49a83eef`.
- [x] Testes: `server/tests/api/comprasPedidoItemDividido.api.test.js` (324a a 324k); `PedidoCompraForm.test.js` *Etapa 324* (324a a
  324g); `comprasCotacaoFkProducao.api.test.js` ganhou a DDL da tabela nova (sem ela, 2 cenários caíam com *no such table*) — `49a83eef`.

## Verificação (resultados reais)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoItemDividido.api.test.js` | 11 passaram, 0 falharam |
| `node tests/api/coordenadaGuardadaMigracao.api.test.js` (primeiro boot) | 6 passed, 0 failed |
| Laço dos 80 arquivos de `tests/api` que citam `itens_pedido_compra`, `/api/compras/pedidos` ou `pedidoCompraService` | 79 com saída 0 na 1ª volta (666 cenários contados nos que imprimem o total); `comprasCotacaoFkProducao` caiu (2/3, *no such table: itens_pedido_compra_destinos* — o banco dele monta a DDL de produção a mão); com a DDL nova lida do `schema.js`, 3/3 |
| Jest `--maxWorkers=2 --testPathPattern="compras/\|Compras.test"` | 17 suítes, 364/364 |
| `CI=true npx react-scripts build` | compilou |

### Controle positivo (sabotagem; cópias do servidor e do cliente em pastas separadas, restauro por cópia, md5 conferido)

Os testes passaram de primeira; cada regra foi sabotada para provar que o cenário sabe falhar.

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: sem a conferência da soma | (324b) |
| SS2: OS encerrada aceita | (324c) (324g) |
| SS3: `PUT` sem as OS já gravadas no pedido | (324g) |
| SS4: sem a lista de departamentos | (324d) |
| SS5: estoque geral 2x aceito | (324e) |
| SS6: OS do item junto com destinos | (324e) |
| SS7: destino repetido aceito | (324e) |
| SS8: as linhas sem gravar os destinos | (324a) (324c) (324d) (324f) (324g) (324j) (324k) |
| SS9: `PUT` sem apagar os destinos | (324f) (324j) |
| SS10: excluir sem apagar os destinos | **verde na 1ª volta** (com a FK ligada o `ON DELETE CASCADE` apaga); o (324j) ganhou o excluir com a FK desligada → (324j) |
| SS11: custo sem o preço | (324a) (324c) (324d) (324f) (324g) |
| SS12: histórico sem os destinos | (324k) |
| SS13: `aux/setores` devolve todas as colunas | (324d) |
| SS14: quantidade 0 aceita | (324e) (a 1ª tentativa não aplicou — a regex não casou e o `or die` só olhava a 2ª substituição; refeita) |
| SS15: o `CHECK` sem `estoque` | (324a) (324c) (324f) (324g) (324i) (324j) (324k) |
| CS1: a tela sem a conferência da soma | (324b) |
| CS2: o `POST` sem os destinos | (324a) (324b) (324d) (324e) (324f) (324g) (1ª tentativa com `{},` não compilou — refeita com `...{}`) |
| CS3: trocar a OS do cabeçalho mexe no item dividido | **verde na 1ª volta** (o cenário trocava de uma OS para outra, e o item dividido não tem OS); o (324c) ganhou a troca de *Estoque* para uma OS → (324c) |
| CS4: a edição sem os destinos | (324e) |
| CS5: a cópia sem os destinos | (324f) |
| CS6: o rascunho sem os destinos | (324g) |
| CS7: a OS fechada continua na divisão reposta | (324f) |
| CS8: o custo sem o preço | (324a) (324e) |
| CS9: a frase do que falta invertida | (324a) (324b) |
| CS10: estoque geral 2x aceito na tela | (324b) |
| CS11: dividir mantém a OS do item | (324d) |
| CS12: **+ Destino** sem o que falta | (324a) (324g) |

md5 depois do restauro (iguais aos de antes): servidor — `destinosDoItem.js`, `pedidoCompraService.js`, `historicoDoPedido.js`,
`routes/compras.js`, `schema.js` (OK no `md5sum -c`); cliente — `PedidoCompraForm.js` `2c94054224576687069ced069daffdb6`,
`EditorDeDivisao.js` `9449c8055f8d0b7a12a5769be02cedc6`, `regrasDaDivisao.js` `7534200b609203411fba4f554982c785`, `copiaDoPedido.js`
`0997aca5d039ed8928e458edab3c4c1e`.

### Limites conhecidos

- O recebimento não lê os destinos: a nota de um pedido com item dividido entra como hoje (OS do cabeçalho reserva, se houver).
- A OS de um destino é guardada pelo id + foto do número; renumerar a OS depois não muda o número mostrado no pedido.
- A importação por planilha e a cotação → pedido não trazem divisão.
- A lista de departamentos é a da requisição; se o cliente disser outra, troca-se a consulta de `GET /api/compras/aux/setores` e a régua
  de `resolverDestinos` (D-324).

## Próxima tarefa detalhada — item 18 da estimativa: a divisão do item no recebimento (2h) — **depende de resposta (D-324)**

Pedido do Compras (03/12): a 2ª parte do rateio — o recebimento sabe quanto de cada item vai para cada destino.

- **Onde as linhas do recebimento nascem das linhas do pedido:** `receiptService.carregarItensPedidoCompra` (~226, `SELECT ipc.* FROM
  itens_pedido_compra`, só linhas com material) → cada linha vira uma linha do recebimento com `pedido_item_id` (~517 e ~627-652); a régua
  de `pedido_item_id` do payload (~919-950); o acumulador da entrada (`UPDATE itens_pedido_compra SET quantidade_recebida…`, ~1921).
- **Onde a OS reserva hoje:** `reservaDaOs.osDoRecebimento(db, rec)` (a OS do cabeçalho do pedido, viva) é lida uma vez em
  `receiptService` (~1640) e a distribuição da chegada roda em `reservaChegadaService` (~265-290): com OS aberta,
  `distribuirParaOs` (fila das requisições da OS e depois `reservaDaOs.reservarParaOsSobTrava`, teto pelo livre de caixa), **sob a trava
  por material** (CLAUDE.md, "Trava por material do almoxarifado": a liberação e a recriação das reservas da chegada rodam dentro da trava
  desde a Etapa 248). Manual: 14b.2b (*"Para a reserva, um pedido é de uma OS ou é de estoque"*) e 9.3e.
- **O que muda para um item dividido:** a reserva deixa de ser uma OS por nota e passa a ser **por parte**: para cada destino `os`, uma
  reserva da OS daquela parte (no máximo a quantidade da parte, descontado o que já foi reservado dessa nota para essa OS —
  `jaReservadoDaNotaParaOs`); `estoque` entra livre (fila geral); `setor` — **pergunta** (reserva para o departamento não existe hoje; o
  caminho reversível é entrar livre e mostrar o departamento como informação).
- **Caminho reversível sem resposta:** (1) mostrar a divisão ao almoxarife como **informação** na linha do recebimento (ex.: *"OS 1897: 40;
  OS 1898: 30; Estoque geral: 30"*), lida por `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens` — sem preço (a rota `-aux`
  alcança PRODUCAO/CONSULTA: só tipo, OS/departamento e quantidade, **nunca** o custo); (2) ao processar a nota, criar as reservas por parte
  usando o **mesmo** caminho `distribuirParaOs` por OS da parte, dentro da mesma seção da trava (a ordem `comLockDosMateriais` já cobre o
  material; não pegar trava nova); o que sobrar fica livre. **Parcial** (a nota traz menos que o item): na ordem dos destinos, até completar
  cada parte (registrar na letra B o descartado: proporcional, e o almoxarife escolher). **Precisa leitura cuidadosa** de
  `reservaChegadaService` e dos testes de corrida da chegada antes de mexer (molde: `pedidoOsPontaAPonta`, `recebimentoPedidoOs`).
- **Pontos de atenção:** pedido com OS no cabeçalho **e** item dividido (quem vence? sugestão: o item dividido manda nas partes dele, o
  resto segue o cabeçalho); OS de uma parte fechada na chegada → aquela parte entra livre (como a OS fechada do cabeçalho hoje); estorno da
  nota (`cancelarMovimentacao`) solta as reservas da OS pela régua que já existe; excedente (14.1c) vai para o estoque.
- **Testes:** recebimento total e parcial de um item dividido em duas OS + estoque (reserva certa em cada OS, o estoque livre), sob a trava;
  OS de uma parte fechada; item sem divisão igual a hoje; a rota `-aux` sem custo; controle positivo.
