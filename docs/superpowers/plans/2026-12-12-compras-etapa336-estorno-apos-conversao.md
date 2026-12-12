# Etapa 336 (Compras/Almoxarifado) — o estorno da nota depois que a requisição usou a reserva da OS ou do departamento na aprovação (RN-PC.18, 5ª parte; limite B137)

> Origem: "próxima tarefa detalhada" do plano da Etapa 335 (`2026-12-12-compras-etapa335-lote-liberado-do-item-dividido.md`). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_desfazer-nota-de-item-dividido.md` (commit `fbd1154f`, 1h30). Spec: RN-PC.18 de
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md`.
> **Mexe na aprovação (a reserva da requisição) — tronco, sob a trava por material que as três portas de aprovação já seguram
> (`requisitionService.comTravaDaRequisicao`).** Nenhuma trava nova; a ordem requisição → material não muda (a aprovação não pega a trava
> por requisição).

## Medido na Fase 0 (12/12/2026)

- **A conversão na aprovação** (`requisitionService.reservarItensAprovacao`, por item, sob a trava por material): `converterReservasProprias`
  solta as reservas próprias (OS da requisição — Etapa 171 —, depois as do departamento — 333), mais antigas primeiro, até `aConverter`, e
  devolve os pedaços `{reserva_id, material_id, quantidade, recebimento_id, os_id/numero_os | setor_destino}`. **Toda reserva própria tem a
  marca da nota** (`reservasDaOsParaRequisicao` e `reservasDoSetorParaRequisicao` filtram `recebimento_id IS NOT NULL`). Depois **uma**
  `stockService.criarReserva` de `aReservar`, **sem** `recebimento_id`, e `devolverExcessoDaConversao` (o convertido acima de `aReservar`
  volta à OS/departamento, do último pedaço para o primeiro). `reservas.push({ item_id, reserva_id, quantidade, os_convertida?,
  setor_convertida? })` — um `reserva_id` por item.
- **Quem lê o `reservas` da aprovação:** `desfazerReservas` (as três portas, quando perdem o `UPDATE` guardado; e o `catch` de
  `reservarItensAprovacao`), a resposta de `PUT /requisicoes/:id/aprovar` (`{ success, status, reservas }`), a de `PUT /:id/aprovar-valor`
  (`result.reservas`), a aprovação automática (`POST /requisicoes`/`/enviar` — só a auditoria; a resposta do POST não traz as reservas) e a
  Auditoria das três (`dados_novos.reservas`). **O client não lê** `reservas` de nenhuma das três (grep em `client/src`). Testes que leem:
  `length === 1`, `map(x => x.quantidade)`, `setor_convertida[0].quantidade` (333).
- **Quem lê as reservas do item no banco:** todos somam ou percorrem (`saldoDisponivelParaItem.reservado_para_item`, `HOLD_DO_ITEM_SQL`, a
  caixa — `caixaSql` —, a entrega — `dbAll … ORDER BY id` —, o cancelamento e a exclusão — `liberarReservasDaRequisicao`, por
  `requisicao_id` —, o aviso da nota). Várias reservas por item já existiam (a chegada de duas notas). Nenhum `dbGet` por `item_requisicao_id`.
- **O estorno** (`stockService.cancelarMovimentacao` → `contaDaNotaSobTrava` → `reservaChegadaService.liberarParaEstorno`, dentro da
  seção da trava do material desde a 248): (1) solta a reserva da OS/departamento da nota pela cota do item (`liberarReservaDaOsParaEstorno`
  — a convertida já está LIBERADA, não há o que soltar); (2) se o que pode sair não cobre o estornado, solta reservas `origem =
  'REQUISICAO'` **com a marca da nota** de requisições que esperam (`STATUS_QUE_ESPERAM`) e não têm nada na caixa, da última na prioridade
  para a primeira, só o que falta. A da aprovação não tem a marca: o estorno era recusado com *"Não é possível estornar: o material está
  reservado para requisições (⟨REQ⟩) — libere as reservas antes de estornar"*. Recusado depois de soltar: `recriarAposEstornoRecusado`
  recria com a marca.
- **Conclusão da medição:** o estorno já sabe soltar e recriar uma reserva de requisição com a marca. **Basta a aprovação marcar** — o
  trabalho é repartir a reserva por nota e fazer os leitores do `reservas` aceitarem várias por item. Nenhuma linha de `reservaChegadaService`
  nem de `stockService` precisa mudar.
- **Outros leitores da marca** (o efeito colateral de marcar): a cota da fila geral na liberação do lote (Etapa 247) e o
  `jaDaNotaPorDestino` (332/334) contam as reservas ATIVAS com a marca da nota — contavam a reserva da OS/departamento antes da conversão e
  deixavam de contar depois; agora contam antes e depois (o mesmo número). O aviso da nota (`receiptNotificationService`) separa "o hold
  desta nota" — roda na chegada, antes de qualquer aprovação que converta.

## Regras de negócio

- **RN-336.01 (repartida por nota):** a reserva que a aprovação cria para um item com pedaços convertidos nasce **uma por nota** dos pedaços
  que ficaram (a soma dos pedaços daquela nota, com `recebimento_id` = a nota), na ordem do primeiro pedaço de cada nota; o que veio do
  livre, **uma** reserva **sem** marca, por último. Ex.: reserva da Pintura 4 (nota A) + 2 livres de entrada avulsa; requisição da Pintura
  de 6 aprovada → reserva de 4 com a marca de A + reserva de 2 sem marca.
- **RN-336.02 (duas notas):** notas A (3) e B (5) para a Pintura; requisição de 6 → 3 com a marca de A e 3 com a de B; a Pintura fica com 2
  (B).
- **RN-336.03 (sem conversão = hoje):** a requisição sem reserva própria reserva como hoje: uma reserva, sem marca, sem `partes` na
  resposta. A OS do cabeçalho (171) segue a mesma regra que o departamento (a reserva da OS é repartida por nota como a do departamento).
- **RN-336.04 (as três portas respondem igual):** `reservas` continua **uma entrada por item**: `item_id`, `reserva_id` (= a primeira
  parte), `quantidade` (= a soma das partes), `os_convertida?`, `setor_convertida?`. **Aditivo**, só quando o item tem mais de uma parte:
  `partes: [{ reserva_id, quantidade, recebimento_id }]` (`recebimento_id` `null` na parte do livre). Vale para `/aprovar`, `/aprovar-valor`
  e a aprovação automática (e a Auditoria delas, que grava o mesmo objeto).
- **RN-336.05 (arredondamento por nota):** o excesso da conversão (convertido acima de `aReservar`) sai do último pedaço para o primeiro
  **antes** de repartir (a regra de hoje, agora pura: `ficouDaConversao`); cada parte é arredondada a 1e-6; a soma das partes é `aReservar`;
  a parte do livre só existe se passar de 1e-9. Ex.: Pintura 0,1 (A) + 0,2 (B), requisição de 0,3 → 0,1 (A) + 0,2 (B), sem parte do livre.
  Ex. (puro): pedaços A 3 e B 2, `aReservar` 4 → A 3 e B 1 (o 1 de B volta à Pintura).
- **RN-336.06 (a aprovação que perde):** `desfazerReservas` solta **todas** as partes do item; recria como reserva da OS/departamento os
  pedaços cuja nota teve a parte solta (a parte que não soltou — W1 — não recria: seria hold em dobro). Sem `partes`, o de hoje (uma reserva,
  `soltou` decide tudo).
- **RN-336.07 (falha ao criar uma parte):** a criação de uma parte que falha solta as partes já criadas do item, recria todos os pedaços
  convertidos como eram e o item conta como não reservado (o de hoje para a reserva única que falha).
- **RN-336.08 (estorno pela rota — departamento):** pedido dividido (Pintura 4) → nota → requisição da Pintura aprovada (converte) →
  `POST /movimentacoes/:id/cancelar` → **200**; a reserva da requisição sai LIBERADA com o motivo *"Estorno da entrada do recebimento ⟨n⟩"*;
  a requisição volta a esperar (`AGUARDANDO_COMPRA`/`AGUARDANDO_ESTOQUE`); o material fica com 0 físico e 0 reservado.
- **RN-336.09 (estorno pela rota — OS do cabeçalho, o limite da 171):** pedido com OS no cabeçalho (10) → nota → requisição da OS de 6
  aprovada (a OS fica com 4) → estorno → **200**: a reserva da OS (4) e a da requisição (6) saem; a requisição volta a esperar.
- **RN-336.10 (só o necessário):** Pintura 4 (A), requisição de 4 aprovada; depois 2 de entrada avulsa; estorno de A → solta 2 da reserva
  da requisição (fica 2); a requisição fica `PARCIALMENTE_RESERVADA`.
- **RN-336.11 (só a parte da nota):** o cenário da RN-336.01; estorno de A → a parte de A (4) sai, a parte do livre (2) fica; a requisição
  fica `PARCIALMENTE_RESERVADA` com 2.
- **RN-336.12 (estorno recusado recria):** o estorno que falha depois de soltar (o livro do estorno forçado a falhar) responde a falha
  original; a parte da requisição é recriada com a marca da nota (mesma requisição, item, quantidade) e a requisição volta ao status.
- **RN-336.13 (a requisição já separada não perde a reserva — regra da 74):** a requisição da Pintura que já separou tem caixa: o estorno
  não solta a reserva dela e é recusado com *"Não é possível estornar: o material está reservado para requisições (⟨REQ⟩) — libere as
  reservas antes de estornar"*; a reserva continua.
- **RN-336.14 (trava):** as partes nascem dentro da seção da trava do material que a aprovação já segura (`criarReserva` → `naTravaDoMaterial`
  não aninha); o estorno solta sob a trava do material desde a 248. A corrida aprovação × estorno da mesma nota é serializada por essa trava —
  sem cenário de gancho (as duas portas já estão na mesma trava; declarado).

## Contrato

- **Nenhuma rota nova; nenhuma resposta muda de forma** (RN-336.04 — `partes` é aditivo e só aparece com mais de uma parte).
- `requisitionService.ficouDaConversao(convertidas, aReservar)` → `{ ficou, excesso }` (puro; o que `devolverExcessoDaConversao` fazia).
- `requisitionService.partesPorNota(ficou, aReservar)` → `[{ recebimento_id: number|null, quantidade }]` (puro).
- `reservarItensAprovacao`: uma `criarReserva` por parte (`opcoes.recebimento_id` só na parte com marca); `reservas[i].partes` quando > 1.
- `desfazerReservas(db, user, reservas)`: aceita `partes`.
- `reservaChegadaService` e `stockService`: **sem mudança** (o estorno já solta/recria a reserva de requisição com a marca).

## Tasks (sort topológico)

- [x] **T1 (teste, antes do código)** (`bb627d0d`) — `server/tests/api/estornoAposConversao.api.test.js`, pelas rotas (pedido dividido / pedido com OS
  no cabeçalho → nota pelas seis portas → requisição → `/aprovar` | `/aprovar-valor` | automática → `POST /movimentacoes/:id/cancelar`) e
  pelo serviço (`prepararPosAprovacao` + `desfazerReservas`; as funções puras). RN-336.01 a .14. Vermelho antes da T2.
- [x] **T2 (tronco)** (`bb627d0d`) — `requisitionService`: `ficouDaConversao`, `partesPorNota`, a reserva por parte, `partes` na resposta,
  `desfazerReservas` com partes, o desfazer da parte criada na falha.
- [x] **T3** (código `bb627d0d`; fechamento no commit seguinte) — controles positivos (cópia + md5), revisão própria, vizinhos um a um (332–335, 171, 248, 74), suítes, fechamento.

O cenário de integração **cruza** a aprovação (requisitionService) e o estorno (stockService + reservaChegadaService): RN-336.08 a .13 entram
pela rota. Sem galhos: tudo no mesmo serviço, em sequência. Execução sem subagentes (pedido do orquestrador): a revisão do plano (Fase 2) e a
do código (Fase 5) são feitas por quem executa e registradas como tal.

## Fase 2 (revisão do plano, por quem executa) — cada RN até o último gesto

- **Depois da aprovação repartida:** separar (lê `reservado_para_item` = soma — igual); entregar (percorre as reservas do item por id e baixa
  uma a uma — já aceita várias, a chegada de duas notas já fazia); cancelar/excluir (`liberarReservasDaRequisicao` por `requisicao_id` —
  todas); *Ajustar* (só MANUAL — não vê a da requisição); a tela Reservas mostra duas linhas para o item (cada uma com a quantidade dela —
  aceito: é o que a chegada de duas notas já mostrava); a liberação do lote e a inspeção contam a marca (o mesmo número de antes da conversão).
- **Depois do estorno:** a requisição recalculada sob a trava (`recalcularStatusAposEstorno`), o pedido reabre (`estornarEntradaNoPedido`),
  a nota seguinte reparte de novo pela divisão (a parte da estornada não conta — 332) e a fila do departamento/OS leva primeiro (332). Nada
  recusa o que o passo anterior aceitou.
- **Achado (F1, entrou no plano):** a falha na criação da 2ª parte deixaria a 1ª criada e os pedaços recriados — hold em dobro. Virou a
  RN-336.07 (solta as partes já criadas antes de recriar).
- **Achado (F2, entrou no plano):** `desfazerReservas` com uma parte que não solta: recriar todos os pedaços daria hold em dobro; não recriar
  nenhum perderia a reserva do destino da parte que soltou. Recria por nota (RN-336.06).

## Execução (12/12/2026)

- **Commits:** código e teste `bb627d0d`; fechamento (este plano, novidades do Compras e do Almoxarifado, manual, specs, guia) no commit seguinte.
- **T1** — o teste foi escrito antes do código e rodou **1/18** (vermelho em tudo o que é novo; verde só a regressão RN-336.03 sem conversão).
  As premissas (chegada, reserva do departamento, pedido de 0,1/0,2) passaram: a falha caiu nas asserções da repartição e do estorno (o
  estorno pela rota respondia 400 *"…reservado para requisições (⟨REQ⟩) — libere as reservas antes de estornar"*).
- **T2** — `requisitionService`: `ficouDaConversao` (a conta pura de `devolverExcessoDaConversao`), `partesPorNota`, uma `criarReserva` por
  parte (marca só na parte com nota), `partes` na entrada do item quando > 1, `soltarPartesCriadas` no `catch` da criação (com as notas
  presas fora da recriação), `desfazerReservas` por parte (`desfazerUmaReserva`, o corpo de antes puxado para fora). **18/18** depois.
  `reservaChegadaService` e `stockService` não mudaram — confirmado: o estorno já soltava/recriava a reserva de requisição com a marca.
- **Revisão do controle positivo (dois achados no teste, não no código):** S5 (recriar sem olhar a nota) e S10 (recriar a nota presa)
  passaram verdes na 1ª rodada. S5: faltava o caso W1 da parte **com** marca (só havia o da parte do livre) — cenário novo RN-336.06 (A
  não solta). S10: o cenário existia, mas com o livre exato a recriação da Pintura falhava no hold e escondia o defeito (o "inalcançável" do
  harness) — o cenário passou a ter livre de sobra (10), e aí o hold em dobro aparece. **20/20** depois.
- **Regressão de um vizinho (esperada, ajustada com comentário):** `loteImpedidoAprovacao` [RN-205.03, conversão da OS] esperava **uma**
  reserva de 4 (`[[4,'ATIVA']]`); agora são duas — 3 com a marca da nota da reserva da OS e 1 do livre (RN-336.01). A regra da 205 (a soma 4,
  não 10) continua; a asserção passou a `[[3,'ATIVA'],[1,'ATIVA']]` com o porquê no teste.
- **Fase 2 e Fase 5 sem agente fresco** (pedido do orquestrador): revisão do plano e do código por quem executou. Achados:
  - **(F1, real, plano)** a parte que falha depois de outra criada — hold em dobro se só recriasse os pedaços → RN-336.07 (S6 prova).
  - **(F2, real, plano)** o W1 por parte no `desfazerReservas` → recria por nota (RN-336.06; S4, S5 provam).
  - **(R1, real, código)** o W1 dentro da falha de criação (a parte criada que não solta) também segura os pedaços da nota dela → `presas`
    (S10 prova).
  - **(R2, por leitura)** a entrega consome as reservas do item por id (a parte com marca primeiro): a parte do livre fica para o fim — o
    estorno posterior de uma nota da qual já se entregou tudo não acha reserva nenhuma (o material já saiu); sem cenário novo.
  - **(R3, por leitura, limite)** `partesPorNota` nunca passa de `aReservar` (o `Math.min(soma, resta)`): defensivo — `ficou` soma no máximo
    `aReservar` por construção; sabotar o teto não derruba nada porque o caso é inalcançável (declarado, mantido).
  - **(R4, por leitura)** a corrida aprovação × estorno da mesma nota: as duas dentro da trava do material (a aprovação por
    `comTravaDaRequisicao`, o estorno por `contaDaNotaSobTrava` desde a 248) — serializadas; sem gancho (RN-336.14 prova só que as partes
    nascem dentro da seção).
- **Divergências do plano:** nenhuma de regra. O teste ganhou dois cenários (os de S5/S10) além dos 18 previstos.

### Controles positivos (cópia + md5; todos restaurados com o md5 pós-conserto `02cb7083…`)

| Sabotagem | Caiu (asserção conferida) |
|---|---|
| S1 a parte sem a marca da nota | 13 de 19: .01–.06, .08–.13 (o estorno pela rota volta a 400 *"…libere as reservas antes de estornar"*) |
| S2 sem a parte do livre | .01, .03 (unidade), .04 (as duas portas), .05 (puro), .06, .07, .11, .14 |
| S4 `desfazerReservas` solta só a 1ª parte | RN-336.06 (a parte do livre fica presa) |
| S5 recria todos os pedaços sem olhar a nota (2ª rodada) | RN-336.06 W1 da parte com marca (a Pintura recriada com a parte presa) |
| S6 sem soltar as partes criadas na falha | RN-336.07 (hold 4 + Pintura 4) |
| S7 `partes` sempre (também com uma) | RN-336.03 (as duas: as chaves da resposta) |
| S8 `reserva_id` da última parte | RN-336.01/.04 |
| S9 a parte do livre primeiro | .01, .04, .05 (puro), .06, .07 |
| S10 recria a nota presa (2ª rodada) | RN-336.07 W1 (Pintura 4 com a parte presa) |
| S11 sem repartir (uma parte sem marca — a 335) | 17 de 19 (todas menos o puro e a regressão sem conversão) |
| S12 o excesso sai do primeiro pedaço | RN-336.05 (puro) |
| S13 sem somar os pedaços da mesma nota | RN-336.05 (puro) |

### Testes medidos (12/12/2026)

- `estornoAposConversao` **20/20**.
- Vizinhos rodados um a um antes do commit (todos saída 0, com o ajuste de `loteImpedidoAprovacao` acima): recebimentoItemDividido 25,
  reservaDoSetorNaAprovacao 17, ajusteDaSeparacao 27, inspecaoItemDividido 17, loteLiberadoItemDividido 9, pedidoOsPontaAPonta 3,
  recebimentoPedidoOs 23, comprasPedidoOs 28, comprasPedidoOsPorItem 15, requisicaoOsIdCasaReservaDaOs 10, osEncerradaLiberaCompra 18,
  osEncerradaRotas 8, recebimentoComOs 31, estornoNotaSobTrava 6, recebimentoReservaChegadaEstorno 14, recebimentoReservaChegada 23,
  recebimentoReservaChegadaIntegracao 11, requisicaoPosAprovacaoPortas 11, requisicaoPosAprovacaoFalhas 5, aprovacaoQueFalhaAoGravar 6,
  osAbertaLoteImpedido 21, liberarLoteReserva 25, liberarLoteDeDuasNotas, estornoLoteImpedido, chegadaLoteImpedido, loteImpedidoAprovacao 12,
  travaPorMaterial 8.
- `npm run test:api`: **746/748 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` e `propostaPdfExigeLogin`, de Propostas, já
  falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- **Não rodados:** validation/safealter/sqlite e o client (Jest e build) — nada do client nem do schema mudou nesta etapa.

### Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes; o teste ganhou 2 cenários na rodada do controle
  positivo).
- Achados da revisão própria: 3 reais (F1, F2 no plano; R1 no código), 3 por leitura; 0 ruído. Do controle positivo: 2 lacunas de teste
  (S5, S10) — fechadas.
- Paralelismo: 0 galhos (tudo no mesmo serviço).
- Defeito que escapou: preencher na etapa seguinte. (Da 335: nenhum achado nesta etapa.)

## Próxima tarefa detalhada — a chegada e o *Ajustar* contarem a reserva do departamento sobre outro lote bloqueado (o abono, B139 (4))

A RN-PC.18 fechou nesta etapa. Escolhida pela regra "não pare", sem trocar de módulo, entre os limites declarados da RN-PC.18 o de maior
valor: é o único em que uma requisição **que espera** fica sem o material que chegou (os outros são dado antigo — B140 (7) — ou dependem de
resposta — a separação física).

- **O defeito:** `reservaChegadaService.distribuirSemLock` tem dois abonos do lote impedido — `abonoDaOs` (B1516, a fila da OS em todos os
  caminhos: chegada `distribuirParaOs` ~l. 557, ajuste ~l. 814, lote liberado ~l. 1111) e `abonoDoSetor` (Etapa 335, **só** na liberação do
  lote, ~l. 1116). A fila do departamento na **chegada** (`distribuirParaSetor`, ~l. 771) e no **ajuste da separação**
  (`distribuirAjusteParaDestinoSobTrava`, ramo do departamento ~l. 815) não passa `abonoDoSetor`. Com outro lote do material ainda impedido
  (bloqueado, reprovado, vencido) e outra reserva do mesmo departamento (de outra nota) sobre ele, a reserva é contada duas vezes (no
  reservado e no impedido) e a requisição do departamento que espera não recebe nem o que a nota nova trouxe: a parte vira reserva do
  departamento e a requisição continua esperando com o material bom na prateleira (só a aprovação de outra requisição ou a liberação do lote
  a desatam).
- **O que fazer:** passar `abonoDoSetor: setor` nos dois pontos (o mesmo cálculo da 335: reservas ATIVA MANUAL com `setor_destino` casando
  pelo `chaveDoSetor`, até o impedido). Conferir o teto da fila na chegada (`tetoFila` = o que pode sair fora de lote impedido, `livreFora`,
  B1454) — o abono não pode deixar a fila levar saldo de outra entrada: provar com cenário.
- **Pontos de atenção:** o abono soma com o da OS quando a requisição é da OS e do departamento (a 335 já soma: `abono + doSetor`); a ordem OS
  → departamento → livre não muda; a reserva criada leva a marca da nota (o estorno a acha — esta etapa); sob a trava da nota (chegada) e a do
  material (ajuste), nenhuma trava nova. Teste pela rota: duas notas da *Pintura* (4 no *L1* bloqueado — reserva da Pintura 4 —, depois 4
  no *L2* bom), a requisição da *Pintura* de 4 esperando antes da 2ª nota → a 2ª chegada reserva 4 para a requisição (o "hoje" — 0 para a
  requisição e reserva da Pintura 8 — é dedução pela leitura do código: **medir na Fase 0** antes de prometer); e o mesmo pelo *Ajustar* (OS → Pintura com o *L1* bloqueado).
- **Já pronto, não reabrir:** a chegada (332), a conversão na aprovação e o *Ajustar* (333), a inspeção/NC (334), a liberação do lote (335),
  o estorno depois da conversão (336).
