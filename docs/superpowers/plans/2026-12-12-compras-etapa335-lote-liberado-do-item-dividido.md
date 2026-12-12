# Etapa 335 (Compras/Almoxarifado) — liberar o lote passa a reserva da OS de um destino e a do departamento à requisição deles (RN-PC.18, 4ª parte; pendência B136)

> Origem: "próxima tarefa detalhada" do plano da Etapa 334 (`2026-12-12-compras-etapa334-inspecao-do-item-dividido.md`). Estimativa:
> `docs/estimativas/2026-12/` (commit `5c96746f`, 1h15). Spec: RN-PC.18 de `specs/modulo-compras/pedido-de-compra-melhorias/README.md`.
> **Mexe no motor (a distribuição da liberação do lote) — tronco, sob a trava por material que a liberação do lote já pega.**

## Medido na Fase 0 (12/12/2026)

- **Quem libera o lote:** os quatro pontos de `lotService` que mudam o status (rota `PUT /lotes/:id/status` e os outros escritores) chamam
  `reservaChegadaService.reservarLoteLiberadoSobTrava(db, user, lote, pend)` **dentro** de `comTravaDoLote` (trava do material, Etapa 220),
  só quando o lote **estava** impedido. Nenhum muda nesta etapa.
- **`reservarLoteLiberadoSobTrava`:** `livre` = o livre do lote (`retidoDoLote.situacaoDosLotes`: saldo − inspeção − retido; **não** desconta
  reserva). As notas vivas do lote (a mais nova primeiro). Para cada nota, `converterReservaDaOsNoLoteLiberado` (Etapa 230): só a **OS do
  cabeçalho** (`osAbertaDoRecebimento`) — soma a falta da fila da OS, solta até `min(livre, falta)` das reservas MANUAL da OS com a marca da
  nota, distribui pelo miolo (filtro da OS, `abonoDaOs`) e recria a sobra. Depois, o resto (`livre − convertido`) vai à fila geral, repartido
  pela cota de cada nota.
- **A posse sobre o lote bloqueado com item dividido:** a chegada (332, `distribuirDividido` com `livreFora = 0`) e a liberação da inspeção/NC
  com o lote impedido (334, RN-334.08) deixam reservas MANUAL com a marca da nota: da **OS de cada destino** (`os_id` do destino, não o do
  cabeçalho) e do **departamento** (`setor_destino`). A 230 só acha a do cabeçalho: a requisição da OS de destino e a do departamento, já
  aprovadas, continuavam esperando com o lote liberado (ninguém reserva de novo uma requisição aprovada).
- **O abono do lote impedido no miolo:** `distribuirSemLock` só tem `abonoDaOs` (B1516). A fila do departamento (chegada 332, ajuste 333) não
  tem abono. Com **outro** lote do material ainda impedido e outra reserva do mesmo departamento sobre ele, a reserva é contada duas vezes
  (no reservado e no impedido) e a fila do departamento não recebe nem o que o lote liberado trouxe — o mesmo defeito que a B1516 consertou
  para a OS.
- **A marca da nota:** a reserva que o miolo cria na liberação do lote leva `recebimento_id` da nota (`rotulosDoLoteLiberado(lote, n.id)`).
  **O plano da 334 dizia "a reserva convertida perde a marca da nota (limite B137, igual à da OS)" — estava errado para a liberação do
  lote:** quem perde a marca é a conversão na **aprovação** (333/171); na liberação do lote a reserva da requisição nasce com a marca (o
  RN-230.06 já a conferia). Provado no teste desta etapa (RN-335.06).

## Regras de negócio

- **RN-335.01 (sem destino = hoje):** o lote cujas notas não têm reserva de OS de destino nem de departamento libera como hoje (a OS do
  cabeçalho pela 230, o resto pela fila geral). A suíte da 230 (`osAbertaLoteImpedido`, `liberarLoteDeDuasNotas`, `liberarLoteReserva`)
  é a regressão.
- **RN-335.02 (OS de um destino):** a reserva da OS de um destino (MANUAL, `os_id`, marca de uma nota do lote) passa à requisição **dessa
  OS** que espera (`requisicaoCasaComOs`), até a falta dela; o que a requisição não pede fica como reserva da OS (a liberação parcial).
- **RN-335.03 (departamento):** a reserva do departamento (MANUAL, `setor_destino`, marca de uma nota do lote) passa à requisição **desse
  departamento** que espera (o nome casa sem caixa/acento — `chaveDoSetor`); requisição de outro departamento não leva. O departamento
  desativado depois continua casando (B139 (3): o nome gravado manda, como a aprovação da 333).
- **RN-335.04 (ordem e teto único):** primeiro todas as OS (as de destino e a do cabeçalho, nota a nota, cada uma pela ordem da primeira
  reserva), depois todos os departamentos; o **teto do lote é um só** (`livre` do lote) para todos: cada destino recebe no máximo o que os
  anteriores deixaram. Ex.: nota com dois itens da mesma linha (OS 6 em L1, Pintura 4 em L2), os dois lotes bloqueados; a OS espera 4, a
  Pintura espera 4; L2 posto ativo à parte e L1 liberado (livre 6) → a OS leva 4, a Pintura 2 (a reserva da Pintura fica com 2).
- **RN-335.05 (sobra recriada como era):** o que foi solto e a fila do destino não levou (regra do dono, valor, a falta que mudou, a reserva
  que falhou) volta como reserva **do mesmo destino**: a da OS com `os_id`/`os_referencia` e a marca da nota; a do departamento com
  `setor_destino` e a marca da nota, sem prazo, motivo *"Compra para o departamento ⟨nome⟩ — não coube na requisição do departamento na
  liberação do lote ⟨código⟩"*.
- **RN-335.06 (a parte gravada não muda; a marca fica):** `recebimento_itens_destinos_almoxarifado` não é tocada (o destino continua o
  mesmo — só a reserva passa à requisição dele); a reserva criada para a requisição leva a marca da nota (o estorno da nota a acha).
- **RN-335.07 (o livre restante vai para a fila geral):** depois das conversões, o que sobra do teto do lote vai para a fila geral como
  hoje — **só** o que não é posse: a reserva de OS/departamento que ficou continua reservada (a requisição sem OS não leva a peça do destino).
- **RN-335.08 (sem ninguém do destino esperando):** nada é solto — a reserva fica intacta (mesmo id, sem `LIBERACAO_RESERVA`).
- **RN-335.09 (abono do departamento):** a fila do departamento, na liberação do lote, tem o abono do lote impedido como a da OS (B1516): as
  reservas desse departamento (todas as notas) contam como se estivessem no lote ainda impedido, até o impedido. Ex.: duas notas de 4 em L1
  e L2, ambos bloqueados, reserva da Pintura 4 + 4; a Pintura espera 4; liberar L1 → a requisição leva 4 (sem o abono: 0, e a reserva
  voltava inteira). Só na liberação do lote (a chegada e o ajuste continuam sem — D (B139)).
- **RN-335.10 (trava):** soltar, distribuir e recriar dentro da seção que a liberação do lote já segura (`comTravaDoLote`); recálculo do
  status e aviso na pendência, depois de soltar. Nenhuma trava nova.
- **RN-335.11 (pela rota):** o cenário de integração entra por `POST /api/compras/pedidos` (com `destinos`) → as seis portas da nota →
  `PUT /api/almoxarifado/lotes/:id/status` (`ATIVO`) e confere a resposta (`reservado_para_quem_esperava.quantidade`).

## Contrato (interno; nenhuma rota muda)

- `converterReservaDaOsNoLoteLiberado` vira `converterReservasDosDestinosNoLoteLiberado(db, user, lote, notas, livre, acc)` →
  `number` (o que foi às filas dos destinos). `notas` = os ids das notas vivas do lote, na ordem de hoje. Dois passos (OS, depois
  departamento); em cada passo, nota a nota, os destinos com reserva ATIVA MANUAL da nota e do material (`os_id` não nulo → OS, aberta por
  `osAbertaPorId`; `setor_destino` não nulo → departamento), pela ordem do primeiro id. Cada destino: `converterUmDestino`.
- `distribuirSemLock(…, { filtro, abonoDoSetor: nome })` — novo, só na liberação do lote: abono = reservas ATIVA MANUAL com
  `setor_destino` casando pelo `chaveDoSetor`, até o impedido.
- A resposta da rota do lote não muda de forma: `reservado_para_quem_esperava` passa a contar também o que foi à requisição do destino.

## Tasks (sort topológico)

- [x] **T1 (teste, antes do código)** (`5383fc3e`) — `server/tests/api/loteLiberadoItemDividido.api.test.js`, pelas rotas (pedido com destinos → nota
  pelas seis portas com lote que nasce bloqueado → requisições esperando → `PUT /lotes/:id/status`), RN-335.01 a .11. Vermelho antes da T2.
- [x] **T2 (tronco)** (`5383fc3e`) — `reservaChegadaService`: `converterReservasDosDestinosNoLoteLiberado` + `converterUmDestino`, `abonoDoSetor` no
  miolo, `reservarLoteLiberadoSobTrava` chama a nova.
- [x] **T3** (código `5383fc3e`; fechamento no commit seguinte) — controles positivos (cópia + md5), revisão própria, suítes, fechamento.

Sem galhos: tudo no mesmo serviço, em sequência. Execução sem subagentes (pedido do orquestrador): a revisão do plano (Fase 2) e a do código
(Fase 5) são feitas por quem executa e registradas como tal.

## Execução (12/12/2026)

- **Commits:** código e teste `5383fc3e`; fechamento (este plano, novidades do Compras e do Almoxarifado, manual, specs, guia) no commit seguinte.
- **T1** — o teste foi escrito antes do código e rodou **2/9** (vermelho nas sete regras novas; verdes só as duas de regressão, RN-335.01 e
  RN-335.08, que valem antes e depois). As premissas da chegada passaram todas (inclusive a nota com dois itens da mesma linha em dois lotes,
  RN-335.04): a falha caiu nas asserções da conversão.
- **T2** — `converterReservaDaOsNoLoteLiberado` virou `converterReservasDosDestinosNoLoteLiberado` + `converterUmDestino`;
  `distribuirSemLock` ganhou `abonoDoSetor`; `reservarLoteLiberadoSobTrava` chama a nova. **9/9** depois.
- **Fase 2 e Fase 5 sem agente fresco** (pedido do orquestrador): revisão do plano e do código por quem executou, traçando cada RN até o
  último gesto (separar/entregar a requisição reservada, estorno da nota, *Ajustar* da reserva que sobrou, aprovação de outra requisição do
  departamento, a cota da fila geral). Achados:
  - **(R1, real, entrou no plano antes do código)** o abono do lote impedido: sem ele, com outro lote do material ainda bloqueado e outra
    reserva do mesmo departamento, a reserva era contada duas vezes e a requisição do departamento não recebia nada — virou a RN-335.09
    (S5 prova).
  - **(R2, real, correção do plano anterior)** o plano da 334 dizia que a reserva convertida na liberação do lote "perde a marca da nota":
    **estava errado** — a do miolo leva `recebimento_id` da nota (`rotulosDoLoteLiberado(lote, n.id)`); quem perde a marca é a conversão na
    **aprovação** (333/171). Provado pela RN-335.06 (S8).
  - **(R3, por leitura)** a ordem entre notas: "todas as OS, depois todos os departamentos" vale **entre notas** (não nota a nota com OS e
    departamento juntos) — decidido no plano (B139 (2)); a 230 só tinha OS, então a ordem dela não muda.
  - **(R4, por leitura)** a cota da fila geral (Etapa 247) conta as reservas ATIVAS com a marca da nota — inclusive as recriadas (que levam
    a marca) e as da requisição criadas aqui: o resto à fila geral não leva a posse (RN-335.07 prova).
  - **(R5, limite declarado)** a OS de um destino que fechou: a reserva dela não é convertida aqui (o encerramento da OS solta a reserva —
    Etapa 171). Sem cenário.
- **Divergências do plano:** nenhuma de regra. O `nome` do destino entra só no log.

### Controles positivos (cópia + md5; todos restaurados com o md5 pós-conserto `cbf8cfc8…`)

| Sabotagem | Caiu (asserção conferida) |
|---|---|
| S1 só o passo das OS (sem departamento) | 7 de 9 (.02 Pintura, .03, .04, .05, .07, .09, .10) |
| S2 departamentos antes das OS | RN-335.04 (OS 2 / Pintura 4 no lugar de 4 / 2) |
| S3 teto por destino, não único (`resta = livre`) | RN-335.04 (Pintura 4 no lugar de 2) |
| S4 sem recriar a sobra do departamento | RN-335.05 |
| S5 sem o abono do departamento | RN-335.09 |
| S6 a fila do departamento sem o filtro do departamento | .03 (a Solda levou 3), .05, .07, .08 |
| S7 sem o passo das OS de destino | .02, .04, .05, .07, .10 |
| S8 a reserva da requisição sem a marca da nota | RN-335.06 (marca `null`) |
| S9 soltar o teto inteiro, não o que falta | .05 (a sobra recriada 4 no lugar de 3), .10 |
| S10 só departamento ativo | RN-335.03 |

### Testes medidos (12/12/2026)

- `loteLiberadoItemDividido` **9/9**.
- Vizinhos rodados um a um antes do commit (todos saída 0): osAbertaLoteImpedido 21, liberarLoteDeDuasNotas 16, liberarLoteReserva 25,
  inspecaoItemDividido 17, recebimentoItemDividido 25, ajusteDaSeparacao 27, chegadaLoteImpedido 18, liberacaoLoteImpedido 17,
  loteImpedidoAprovacao 12, estornoLoteImpedido 19, reservaDoSetorNaAprovacao 17, loteRotas 9, travaPorMaterial 8.
- `npm run test:api`: **745/747 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` (7 passed, 1 failed) e `propostaPdfExigeLogin` (3 passed, 1 failed), de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- **Não rodados:** validation/safealter/sqlite e o client (Jest e build) — nada do client nem do schema mudou nesta etapa.

### Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes).
- Achados da revisão própria: 2 reais (R1 feito, R2 correção do plano da 334), 3 por leitura; 0 ruído.
- Paralelismo: 0 galhos (tudo no mesmo serviço).
- Defeito que escapou: preencher na etapa seguinte. (Da 334: nenhum achado nesta etapa.)

## Próxima tarefa detalhada — o estorno da nota depois que a requisição usou a reserva da OS ou do departamento na aprovação (limite B137, o último da RN-PC.18)

Hoje (333/171) a aprovação converte a reserva da OS/do departamento (`requisitionService.converterReservasProprias`, sob
`comTravaDaRequisicao`): libera as reservas próprias (que têm a marca da nota, `recebimento_id`) e cria **uma** reserva da requisição
(`stockService.criarReserva`, ~l. 1126) **sem** `recebimento_id`. O estorno da nota (`stockService.cancelarMovimentacao` →
`reservaChegadaService.liberarParaEstorno`) solta primeiro a reserva da OS/departamento pela cota do item (`liberarReservaDaOsParaEstorno` —
já convertida, não há o que soltar) e depois só reservas `origem = 'REQUISICAO'` **com a marca da nota** de requisições que esperam
(`STATUS_QUE_ESPERAM`, ~l. 1387): a da aprovação não tem a marca, o disponível não cobre e o estorno é recusado com *"Não é possível estornar:
o material está reservado para requisições (⟨REQ⟩) — libere as reservas antes de estornar"*. A da liberação do lote (esta etapa) e a da
chegada levam a marca e não têm o problema.

- **O que fazer:** a reserva da requisição feita na aprovação com pedaços convertidos nasce **repartida por nota de origem**: uma reserva por
  `recebimento_id` dos pedaços (`convertidas[].recebimento_id`, a soma de cada nota), com a marca; o que veio do livre, sem marca. O estorno
  passa a soltar a parte dessa nota como solta a da chegada (só o necessário; recriada se o estorno for recusado — `recriarAposEstornoRecusado`).
- **Pontos de atenção:** `reservas.push({ item_id, reserva_id, ... os_convertida, setor_convertida })` tem **um** `reserva_id` por item —
  quem lê (`desfazerReservas`, `recriarConvertidas`, a resposta das três portas de aprovação, o recálculo do status) precisa aceitar várias
  por item; `devolverExcessoDaConversao` (arredondamento) por nota; a requisição que já separou não perde a reserva no estorno (regra da 74);
  a corrida aprovação × estorno da mesma nota (a aprovação segura a trava por material; o estorno também, desde a 248). Teste pela rota:
  pedido dividido → nota → requisição do departamento aprovada (converte) → `POST /movimentacoes/:id/cancelar` → 200, reserva solta, a
  requisição volta a esperar; e o mesmo com a OS do cabeçalho (o limite vinha da 171).
- **Já pronto, não reabrir:** a chegada (332), a conversão na aprovação e o *Ajustar* (333), a inspeção/NC (334), a liberação do lote (335).
