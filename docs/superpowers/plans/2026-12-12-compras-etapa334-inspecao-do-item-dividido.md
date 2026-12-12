# Etapa 334 (Compras/Almoxarifado) — a inspeção e a não conformidade do item dividido seguem a divisão (RN-PC.18, 3ª parte)

> Origem: "próxima tarefa detalhada" do plano da Etapa 333 (`2026-12-12-compras-etapa333-reserva-do-departamento.md`). Estimativa:
> `docs/estimativas/2026-12/` (commit `c477322f`, 1h). Spec: RN-PC.18 de `specs/modulo-compras/pedido-de-compra-melhorias/README.md`
> ("Respostas de 12/12/2026"). **Mexe no motor (a distribuição da liberação) — tronco, sob a trava por material que a liberação já pega.**

## Medido na Fase 0 (12/12/2026)

- **As duas portas que liberam:** `inspectionService.decidirInspecaoSobTrava` (aprovado > 0) e `nonConformityService.decidirEExecutar`
  (efeito `LIBERADA`) chamam `reservaChegadaService.aposLiberacaoSemFalhar(db, user, ctx, { sobTrava: true, pendencia })` **dentro** de
  `trava.comLockDoMaterial(material)` (Etapa 91). O `ctx` leva `origem`, `documento_id/numero`, `material_id`, `quantidade`, `recebimento_id`,
  `lote_id` — **não leva o item do recebimento**; sem ele não há como achar a linha do pedido.
- **`reservarLiberacaoParaQuemEspera`:** teto = `min(quantidade, disponível)`; OS aberta do cabeçalho → `distribuirParaOs`; senão a fila geral.
  Nenhuma leitura de `itens_pedido_compra_destinos`.
- **A chegada (332) exclui o item inspecionado** (`NOT EXISTS inspecoes…` e `em_inspecao > 0`): o item com inspeção nunca grava parte em
  `recebimento_itens_destinos_almoxarifado`, e por isso o `dado` da nota seguinte (a soma das partes gravadas dos itens vivos da mesma linha)
  não o conta.
- **Retenção:** o item de material crítico é retido **inteiro** (`receiptService`, QUARENTENA da quantidade do item). Uma decisão de inspeção
  por item (o claim zera o retido); a NC que aceita o reprovado libera **uma** vez (`liberacao_nc_em`). Logo, um item tem no máximo duas
  liberações: o aprovado da inspeção e o reprovado aceito pela NC.
- **Estorno:** a entrada cujo item teve reprovado **não** é estornável (Etapa 71, Fase 5); a inspecionada só com aprovado é. O estorno
  (`liberarReservaDaOsParaEstorno`) acha o item pela `movimentacao_entrada_id` e solta as reservas pela cota das partes gravadas do item
  (`s:<setor>`/`o:<os_id>`); sem parte gravada, o item não solta reserva de departamento.
- **Ajuste da separação (333):** `ajusteDaSeparacao.itensDaOrigem` lê as partes gravadas dos itens da nota — vale para as partes que a
  liberação gravar, sem mudança.

## Regras de negócio

- **RN-334.01 (sem divisão = hoje):** liberação sem `recebimento_item_id`, item sem `pedido_item_id`, linha sem destinos ou que sumiu, e a
  redistribuição da OS encerrada → exatamente o caminho de hoje (OS do cabeçalho, senão a fila geral).
- **RN-334.02 (a cascata na liberação):** a inspeção que aprova e a NC que aceita, num item cuja linha do pedido é dividida, repartem a
  quantidade **liberada** na cascata da chegada: as OS (na ordem gravada), depois os departamentos, depois o estoque geral; cada destino recebe
  o que **falta** a ele — a parte da linha menos o que as entradas vivas da mesma linha já lhe deram (partes gravadas, inclusive as liberações
  anteriores **do mesmo item**). O que passar da soma dos destinos vai ao estoque geral (excedente).
- **RN-334.03 (várias liberações):** a inspeção parcial libera o aprovado; a NC que aceita depois libera o reprovado e **continua** a cascata de
  onde a inspeção parou. Ex.: OS 6 / Pintura 4; nota de 10 retida; inspeção 7/3 → OS 6 + Pintura 1; NC aceita 3 → Pintura 3.
- **RN-334.04 (a parte é gravada):** cada liberação grava a parte dela em `recebimento_itens_destinos_almoxarifado` (uma linha por destino, com
  o `destino_id` da linha do pedido; o excedente com `destino_id` nulo). A nota seguinte da mesma linha passa a contar o que a inspeção liberou
  (o `dado`).
- **RN-334.05 (o que ainda não foi liberado não conta):** o que está em inspeção (não decidido) e o reprovado que a NC não aceitou não contam
  como dado: a nota seguinte, sem inspeção, atende os destinos antes; a inspeção que libera depois continua de onde a cascata está.
- **RN-334.06 (cada destino):** OS aberta → a fila da OS, o resto vira a reserva da OS; departamento ativo → a fila do departamento, o resto
  vira a reserva do departamento; livre e excedente → a fila geral. OS encerrada ou departamento desativado → livre (RN-332.07).
- **RN-334.07 (teto, sem retomada):** o teto é o de hoje (`min(liberado, disponível)`). **Sem** o desconto da retomada da chegada
  (`jaDaNotaPorDestino`): a decisão é reivindicada uma vez, e as reservas que a chegada (ou a liberação anterior) da mesma nota já fez para o
  destino não são desta liberação.
- **RN-334.08 (lote impedido):** com o lote do item impedido agora, as filas não recebem nada; as partes de OS e departamento viram reserva
  (a posse, como na chegada — B1513); o livre fica livre; o resultado leva `lote_impedido` (a tela avisa, como hoje).
- **RN-334.09 (estorno):** o estorno da entrada inspecionada (aprovada inteira) solta as reservas da OS e do departamento que a liberação criou,
  pela cota do item (RN-332.09); recusado depois, recria como eram.
- **RN-334.10 (trava):** tudo dentro da seção que a liberação já segura (`comLockDoMaterial` da inspeção/NC): gravar a parte, as filas, as
  reservas. Recálculo do status e aviso continuam na pendência, depois de soltar. Nenhuma trava nova.
- **RN-334.11 (ajuste):** a reserva do departamento/OS criada na liberação aceita o *Ajustar* da 333 (as partes gravadas são as mesmas).

## Contrato (interno; nenhuma rota muda)

- `ctx` da liberação ganha `recebimento_item_id` (aditivo): `inspectionService` passa o item decidido; `nonConformityService` passa
  `insp.recebimento_item_id`. As respostas das rotas `POST /recebimentos/itens/:id/inspecionar` e `POST /nao-conformidades/:id/decidir` não
  mudam (o `lote_impedido` continua só no caso impedido).
- `reservaChegadaService.partesDaLiberacao(db, recebimentoItemId, materialId, quantidade)` → o plano (`{ os, setores, livre, padrao: 0 }`)
  ou `null` (sem divisão). Grava as partes. Exportada para o teste.
- `distribuirDividido(…, { semRetomada: true })`: sem o desconto `jaDaNotaPorDestino`.
- `reservarLiberacaoParaQuemEspera` devolve `reservas_os` / `reservas_setor` também na liberação dividida (já existiam na chegada).

## Tasks (sort topológico)

- [x] **T1 (tronco)** (`50024666`) — `reservaChegadaService`: extrair a cascata (`repartirNaCascata`, `somarNoPlano`), `partesDaLiberacao`, o desvio em
  `reservarLiberacaoParaQuemEspera`, `semRetomada` em `distribuirDividido`; `inspectionService` e `nonConformityService` passam o item.
- [x] **T2 (teste, mesmo arquivo da T1 — não é galho)** (`50024666`) — `server/tests/api/inspecaoItemDividido.api.test.js` pelas rotas (pedido com
  destinos → nota retida → `/inspecionar` → `/nao-conformidades/:id/decidir` → nota seguinte → estorno → ajuste), RN-334.01 a .11; o
  cenário de integração (T3) cruza inspeção → NC → nota seguinte → ajuste.
- [x] **T4** (código `50024666`; fechamento no commit seguinte) — controles positivos (cópia + md5), revisão adversarial própria, fechamento.

Sem galhos: tudo no mesmo serviço, em sequência. Orquestrador pediu execução sem subagentes: a revisão do plano (Fase 2) e a do código
(Fase 5) são feitas por quem executa, com sondas, e registradas como tal.

## Execução (12/12/2026)

- **Commits:** código e teste `50024666`; fechamento (este plano, novidades do Compras e do Almoxarifado, manual, specs, guia) no commit seguinte.
- **Fase 2 e Fase 5 sem agente fresco** (o orquestrador pediu execução sem subagentes): revisão do plano e do código feitas por quem executou,
  traçando cada RN até o último gesto (aprovação que converte a reserva do departamento, Ajustar, estorno, nota seguinte, liberação do lote).
  Achados da própria revisão:
  - **(R1, real, entrou no plano antes do código)** o desconto da retomada da chegada (`jaDaNotaPorDestino`) zerava a segunda linha da mesma OS
    na mesma nota quando a liberação a reaproveitava — virou a RN-334.07 (`semRetomada`) e o teste dela.
  - **(R2, real, por leitura — limite declarado, B138)** o inverso: a retomada da **chegada** (só pelo serviço) depois que a inspeção de outro
    item da mesma nota reservou para o mesmo destino desconta também essas reservas. Não feito: a retomada não tem porta na tela; consertar
    exigiria separar as reservas da liberação das da chegada no desconto.
  - **(R3, por leitura)** a entrada com reprovado não se estorna (Etapa 71): o estorno só alcança a inspeção aprovada inteira — o teste da
    integração prova a recusa; a cota do estorno com as partes de duas liberações não é alcançável pela rota.
  - **(R4, por leitura)** teto menor que o liberado (disponível abaixo): a parte gravada é a do liberado, como na chegada (a parte é do
    pedido, a reserva é do saldo). Sem cenário.
- **Divergências do plano:** nenhuma de regra. A cascata da chegada foi extraída em funções (`destinosPorLinha`, `dadoDaLinha`,
  `repartirNaCascata`, `gravarPartes`, `somarNoPlano`) para a liberação reaproveitar sem copiar.

### Controles positivos (cópia + md5; todos restaurados com o md5 pós-conserto `cd52f0ec…`)

| Sabotagem | Caiu |
|---|---|
| S1 sem o desvio da liberação (`plano` sempre nulo) | 14 de 17 |
| S2 com o desconto da retomada (`semRetomada` ignorado) | RN-334.03 (7/3) e RN-334.07 |
| S3 o `dado` sem as liberações anteriores do próprio item | RN-334.02 excedente, RN-334.03 (7/3), integração |
| S4 sem gravar a parte da liberação | 8 (RN-334.02/06/10, excedente, 7/3, .04, .05 reprovado, .09 ×2, integração) |
| S5 lote impedido ignorado (`livreFora = teto`) | RN-334.08 |
| S6 a inspeção sem passar o item | 13 de 17 |
| S7 a NC sem passar o item | os dois RN-334.03 e a integração |
| S8 sem conferir o material do item | RN-334.02 excedente (depois de acrescentar a asserção pelo serviço; antes, **verde**) |
| S9 sem a guarda da OS encerrada | **nenhum** — a OS encerrada nunca passa o item (`osEncerradaService`); guarda defensiva, declarada (B138) |

O cenário "departamento desativado e OS encerrada" passava antes do código (a fila geral levava tudo pelo caminho antigo também): é regressão
da RN-334.06, não prova do desvio — o desvio é provado pelos outros.

### Testes medidos (12/12/2026)

- `inspecaoItemDividido` **17/17**.
- Vizinhos rodados um a um antes do commit (todos saída 0): inspecaoReservaLiberacao 15, ncReservaLiberacao 10, liberacaoLoteImpedido 17,
  recebimentoItemDividido 25, ajusteDaSeparacao 27, reservaDoSetorNaAprovacao 17, travaPorMaterial 8, inspecaoReservaLiberacaoAviso 10,
  osEncerradaLiberaCompra 18, chegadaLoteImpedido 18, recebimentoPedidoOs 23.
- `npm run test:api` (depois de `50024666`): **744/746 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` e `propostaPdfExigeLogin`,
  de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado` **44/44**.
- **Não rodados:** validation/safealter/sqlite e o client (Jest e build) — nada do client nem do schema mudou nesta etapa.

### Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes; o teste teve 2 ajustes de cenário — saldo do pedido e
  a ordem da requisição antes da entrada).
- Achados da revisão própria: 2 reais (R1 feito, R2 declarado), 2 por leitura sem cenário; 0 ruído.
- Paralelismo: 0 galhos (tudo no mesmo serviço).
- Defeito que escapou: preencher na etapa seguinte.

## Próxima tarefa detalhada — liberar o lote converter a reserva do departamento e a da OS de um destino (pendência B136)

O "Depois" do plano 333: liberar um **lote bloqueado** (os três escritores do status do lote, `lotService` → `reservarLoteLiberadoSobTrava`,
sob a trava do material) hoje converte só a reserva da **OS do cabeçalho** (`converterReservaDaOsNoLoteLiberado`, `reservaChegadaService`,
Etapa 230): lê `osAbertaDoRecebimento`, soma a falta da fila da OS e passa a reserva da OS dessa nota à requisição. Com o item dividido
(332/334) a posse sobre o lote bloqueado pode ser de uma **OS de destino** ou de um **departamento** (`setor_destino`), e a requisição
deles, já aprovada, continua esperando com o lote liberado.

- **O que fazer:** para cada nota do lote (o lote pode vir de uma nota só — B1467), além da OS do cabeçalho, as reservas ATIVAS MANUAL com a
  marca da nota e (`os_id` de destino | `setor_destino`) do material: para cada uma, a fila **daquele destino** (`filaDoMaterial` com o filtro
  da OS — `requisicaoCasaComOs` — ou do departamento — `chaveDoSetor(c.departamento)`, como `distribuirAjusteParaDestinoSobTrava`) soma a falta;
  solta até `min(livre do lote, falta)` da reserva, distribui pelo miolo (`distribuirSemLock` com o filtro e, na OS, `abonoDaOs`) e recria a
  sobra **como era** (`recriarReservaDaOs` / `recriarReservaDoSetor`). O `livre` que sobra segue para a fila geral (como hoje).
- **Pontos de atenção:** a ordem entre destinos (OS antes do departamento, como a cascata); o teto do lote é um só para todos os destinos; a
  reserva convertida perde a marca da nota (o estorno da nota depois — limite B137, igual à da OS); a parte gravada
  (`recebimento_itens_destinos_almoxarifado`) **não** muda (o destino continua o mesmo — só a reserva passa à requisição dele); o recálculo do
  status vai para a pendência.
- **Já pronto, não reabrir:** a reserva do departamento (332), a conversão na aprovação e o ajuste (333), a inspeção/NC seguindo a divisão
  (334: a liberação com lote impedido deixa as reservas de OS/departamento como posse — RN-334.08 — e é exatamente o que esta etapa vai
  converter).
