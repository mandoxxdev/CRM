# Etapa 332 (Compras/Almoxarifado) — o recebimento do item dividido (RN-PC.18, 1ª parte)

> Origem: "próxima tarefa detalhada" do plano da Etapa 331 (`2026-12-12-compras-etapa331-departamentos.md`). Estimativa: item 4 de
> `docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md`. Spec: RN-PC.18 de
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md` ("Respostas de 12/12/2026"). **Mexe no motor de estoque — tronco, sob a
> trava por material.**

## Medido na Fase 0 (12/12/2026)

- **Onde a chegada distribui:** `receiptService.concluirProcessamentoNotaSobTrava` / `concluirAprovacaoDiretaSobTrava` →
  `reservarChegadaSemFalhar` → `reservaChegadaService.reservarChegadaParaQuemEspera(db, user, rec, { sobTrava: true, pendencia })`,
  **dentro** de `comSecaoDaNota` (trava de todos os materiais da nota). Roda **depois** do `UPDATE … status = 'PROCESSADO'` — um segundo
  "processar" toma 400; a "retomada" (I3 da 171) só existe chamando o serviço de novo (teste `recebimentoPedidoOs` [I3]).
- Lá: `itensNota` (itens com `entrada_estoque_em`, sem inspeção) → `livrePorMaterial`; `os = osAbertaDoRecebimento` (só a OS do
  cabeçalho); com OS → `distribuirParaOs` (fila da OS pelo miolo, filtro `requisicaoCasaComOs`, abono do lote; o resto vira
  `reservarParaOsSobTrava`, teto livre de caixa, confere o dono, solta se a OS fechou no meio); sem OS → `distribuirSemLock` (fila geral).
  O lote impedido: a fila recebe só o que a nota trouxe fora de lote impedido (`livreForaDeLoteImpedido`).
- **Ligação nota → linha do pedido:** `recebimentos_material_itens_almoxarifado.pedido_item_id`. Destinos em
  `itens_pedido_compra_destinos` (`item_id`, `tipo` os|setor|estoque, `os_id`, `os_numero`, `setor` = NOME, `quantidade`, `ordem`).
- **O `PUT` do pedido NÃO orfana a ligação:** `atualizarPedido` recusa (*"Pedido de compra N já teve recebimento — não pode mais ser
  editado"*) assim que existe **qualquer** recebimento do pedido, mesmo não processado (perna 2, `recebimentoVinculadoAoPedido`). O
  ponto de atenção da 331 não acontece; o caminho "linha sumiu → como hoje" fica como defesa.
- **Unidade:** os destinos somam a quantidade do item **na unidade de compra** (330), e o recebimento não converte (D-330): a nota
  recebe na mesma unidade da linha do pedido. A divisão usa as quantidades como estão.
- **Reservas:** `reservas_material_almoxarifado` não tem coluna de departamento. `criarReservaSemTrava` grava as marcas de sistema só
  pelo 4º argumento (`recebimento_id`, `requisicao_id`). A tela Reservas (`ReservasAlmoxarifado.js`) lista `r.*` e mostra o destino em
  `destinoLabel` (OS > projeto > cliente); a liberação manual (`POST /reservas/:id/liberar`) já aceita MANUAL com o perfil `reservar`;
  a transferência (`transferirReserva`) troca projeto/OS/cliente de MANUAL.
- **Quem reconhece "reserva da chegada" (mapa, decidido um a um):**

| Lugar | O que faz | Decisão |
|---|---|---|
| `reservaDaOs.PREDICADO_RESERVA_DA_OS_SQL` / `osEncerradaService` | solta a reserva da OS quando a OS fecha | não muda (a do departamento tem `os_id` nulo) |
| `reservaDaOs.reservasDaOsParaRequisicao` (aprovação converte) | `os_id IS NOT NULL` | não muda; consumir a do departamento é a etapa seguinte |
| `reservaDaOs.jaReservadoDaNotaParaOs` (I3) | desconto da retomada | modo dividido usa um desconto próprio por destino (RN-332.08) |
| `reservaChegadaService.liberarReservaDaOsParaEstorno` | estorno solta a reserva da OS da nota | **passa a soltar também a do departamento**, departamento primeiro (RN-332.09) |
| `reservaChegadaService.recriarAposEstornoRecusado` | recria o que o estorno soltou | **recria a do departamento como do departamento** |
| `converterReservaDaOsNoLoteLiberado` (230) | passa a reserva da OS do cabeçalho à fila da OS no lote liberado | não muda (só a OS do cabeçalho; a reserva da OS de um destino continua da OS — B136) |
| `reservarLoteLiberadoSobTrava` cota por nota (247) | conta toda reserva ATIVA com a marca da nota | não muda (a do departamento conta como já reservada pela nota — certo) |
| `abonoDaOs` (230) | reserva da OS conta como impedido na fila da OS | não muda (por `os_id`) |
| `transferirReserva` | troca o dono de MANUAL | **recusa a do departamento** (RN-332.10) |
| `assertPodeLiberarReserva` | MANUAL passa | não muda: libera como as outras |
| `reservarLiberacaoParaQuemEspera` (inspeção/NC) | OS do cabeçalho ou fila geral | **não segue a divisão nesta etapa** (B136; vira pendência) |

## Regras de negócio

- **RN-332.01 (sem divisão = hoje):** item da nota sem `pedido_item_id`, linha sem destinos ou linha que sumiu → exatamente o caminho de
  hoje (OS aberta do cabeçalho, senão fila geral). Regressão obrigatória.
- **RN-332.02 (ordem):** a quantidade que a nota trouxe de uma linha dividida é repartida em cascata: as OS (na `ordem` gravada), depois
  os departamentos (na `ordem`), depois o estoque geral. O que passar da soma dos destinos (excedente autorizado) vai ao **estoque geral**
  (RN-332.05) — **mudado na Fase 2** (achado 3): o plano dizia "segue o caminho de hoje" (a OS do cabeçalho), e o desconto da retomada dessa
  OS contava as reservas da fila geral da mesma nota.
  Vários itens da nota do mesmo material: primeiro todas as partes de OS, depois as de departamento, depois o livre.
- **RN-332.03 (OS):** a parte de cada OS **aberta** vai a `distribuirParaOs` com essa OS (fila das requisições da OS primeiro, o resto
  vira a reserva da OS — *"Compra para a OS ⟨n⟩"*, sem expiração), igual à OS do cabeçalho hoje.
- **RN-332.04 (departamento):** a parte de cada departamento **ativo** vai primeiro às requisições **desse departamento** que esperavam
  (`requisicoes_almoxarifado.departamento`, sem caixa/acento/espaços; **acrescentado na Fase 2**, achado 1), e o resto vira a **reserva do departamento**: `origem = 'MANUAL'`,
  `setor_destino` = o nome, `recebimento_id` da nota, sem requisição, sem expiração, observação e motivo *"Compra para o departamento
  ⟨nome⟩"*, teto = livre de caixa do material agora (como a da OS). Predicado congelado:
  `status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino = ? AND recebimento_id IS NOT NULL`.
- **RN-332.05 (estoque geral):** a parte do estoque geral — e as partes que caem para o livre (RN-332.07) — vão à fila geral
  (`distribuirSemLock`), como uma nota sem OS hoje.
- **RN-332.06 (chegada parcial e 2ª entrada):** as entradas anteriores **da mesma linha do pedido** (outros recebimentos, item com
  `entrada_estoque_em`, entrada não estornada) consomem a cascata primeiro; esta nota começa de onde elas pararam. Ex.: OS 40 / Pintura
  30 / estoque 30; 1ª nota 50 → OS 40 + Pintura 10; 2ª nota 50 → Pintura 20 + estoque 30.
- **RN-332.07 (destino que não pode receber):** OS encerrada (`osFechada`) ou sumida, departamento desativado ou que não existe mais, e
  material de cliente (não passa na regra do dono sem OS/projeto) para departamento → a parte vai para o livre (RN-332.05).
- **RN-332.08 (retomada):** chamar a distribuição da mesma nota de novo não reserva de novo para OS nem departamento: cada destino
  desconta o que esta nota já reservou para ele (quantidade ORIGINAL da movimentação RESERVA — departamento: as reservas com o
  `setor_destino`; OS: as da OS + as de requisição da nota que casam com a OS).
- **RN-332.09 (estorno):** o estorno da entrada solta, além da reserva da OS, a **reserva do departamento** desta nota e deste material,
  `min(reserva, estornado)`, **departamento primeiro** (o último da cascata), depois OS, as mais novas primeiro; motivo *"Estorno da
  entrada do recebimento ⟨n⟩"*. Estorno recusado depois → recriada **como reserva do departamento** (mesmo `setor_destino`, nota e
  quantidade).
- **RN-332.10 (liberar / transferir):** a reserva do departamento sai pela liberação manual como as outras (perfil `reservar`).
  Transferir → 400 *"A reserva ⟨id⟩ é do departamento ⟨nome⟩ e não pode ser transferida para outra OS ou projeto — libere-a para voltar
  ao estoque."*
- **RN-332.11 (tela):** Almoxarifado → Reservas mostra *"Departamento ⟨nome⟩"* na coluna Origem / Destino (com o recebimento embaixo,
  Etapa 247) e não mostra o botão Transferir nessa reserva.
- **RN-332.12 (trava):** tudo isto roda dentro da seção da nota (a mesma trava, o mesmo teto); nada novo fora dela. Recálculo de status
  e aviso continuam na pendência, depois de soltar.

## Contratos congelados

- Coluna nova `reservas_material_almoxarifado.setor_destino TEXT` (no `CREATE` e por `safeAlter` logo depois, `schema.js`).
- `stockService.criarReservaSemTrava(db, user, data, { …, setor_destino })` — só pelo 4º argumento (a rota `POST /reservas` repassa o
  body como `data`; não pode gravar a marca).
- Módulo novo `services/almoxarifado/reservaDoSetor.js`: `PREDICADO_RESERVA_DO_SETOR_SQL`, `motivoReservaDoSetor(nome)`,
  `setorAtivo(db, nome)`, `reservarParaSetorSobTrava(db, user, { materialId, quantidade, setor, recebimentoId })` (nunca lança; null se não
  reservou), `recriarReservaDoSetor(db, user, l, motivo)`, `jaReservadoDaNotaParaSetor(db, rec, material, setor)`.
- `reservaDaOs.osAbertaPorId(db, osId)` → `{ id, numero_os }` | null (a régua de `osAbertaDoRecebimento`, sem o recebimento).
- `reservarChegadaParaQuemEspera` devolve, além de `reservas`/`reservas_os`, `reservas_setor: [{ reserva_id, material_id, setor,
  quantidade }]`.
- `GET /api/almoxarifado/reservas` devolve `setor_destino` (já vem no `r.*`).
- `PUT /api/almoxarifado/reservas/:id/transferir` (a rota de hoje) → 400 com a literal da RN-332.10.
- **Contrato para a etapa seguinte (item 5):** a requisição consome a reserva do departamento quando `requisicoes_almoxarifado.departamento`
  = `setor_destino` (molde `reservasDaOsParaRequisicao` + conversão na aprovação); o ajuste manual troca `setor_destino`/`os_id` dentro do
  mesmo `recebimento_id` e material.

## Tasks

- [x] **T1 (tronco)** (`44ae2851`) — schema + `criarReservaSemTrava` + `reservaDoSetor.js` + `osAbertaPorId` + a cascata em
  `reservarChegadaParaQuemEspera` + estorno/recriação + `transferirReserva`. Teste `server/tests/api/recebimentoItemDividido.api.test.js`
  pelas rotas (pedido com destinos → nota → processar → reservas conferidas → estorno), RN-332.01..10 e 12.
- [x] **T2 (galho, front)** (`44ae2851`) — `ReservasAlmoxarifado.js`: rótulo do departamento, sem Transferir; teste da tela.
- [x] **T3 (integração)** (`44ae2851`) — no arquivo da T1: pedido OS 40 / Pintura 30 / estoque 30, requisição da OS e uma da fila geral esperando →
  nota 50 → nota 50 → reservas conferidas → liberar a do departamento pela rota → estorno da 2ª nota pela rota.
- [ ] **T4** — controles positivos (cópia + md5) de cada regra; revisão adversarial (Fase 5); fechamento.

## Decisões (letra B: B136 no Compras, B1709 no Almoxarifado)

- Departamento desativado → livre (reversível; descartado reservar mesmo assim: prende saldo que nenhuma requisição nova consome).
- Excedente acima dos destinos → estoque geral (mudado na Fase 2, achado 3; descartado: a OS do cabeçalho — o desconto da retomada dessa OS
  contava as reservas da fila geral da mesma nota).
- Inspeção/NC de item dividido: não seguem a divisão nesta etapa (caem no caminho de hoje). Pendência registrada.
- Reserva da OS de um destino (não do cabeçalho) sobre lote bloqueado: a liberação do lote não a converte (só a do cabeçalho, 230); ela
  continua da OS e a requisição da OS a converte na aprovação.
- Transferir a reserva do departamento → recusa (o ajuste entre destinos é a etapa seguinte). Descartado: limpar o `setor_destino` na
  transferência (mudaria o dono sem a regra do ajuste).
- Material de cliente para departamento → livre (a entrega para requisição sem OS/projeto recusaria pela regra do dono).
- A cascata das entradas anteriores conta o que ENTROU (inclusive o que foi para inspeção), não o que foi reservado: a 2ª nota nunca
  repete um destino que a 1ª já atendeu, mesmo que a reserva dele tenha sido liberada depois.

## Revisão do plano (Fase 2, agente fresco) — achados e o que foi feito

1. **Alta — a requisição do departamento que já esperava ficava pior que antes** (a parte virava reserva e a fila não a via; hoje a fila geral
   lhe daria). **Feito:** fila do departamento antes da reserva (`distribuirParaSetor`), teste (achado 1).
2. **Alta — a cascata (RN-332.06):** (a) estorno em voo contado como estornado → usa `estornoConcluidoSql`; (b) reprovado contava como
   atendido → as entradas com inspeção ficam fora da conta (a divisão não as reparte); (c) retomada da 1ª nota depois da 2ª recomeçava com a 2ª
   → "anterior" = ENTRADA_COMPRA de id menor (fallback id do item). **Feito**, testes (estornada, retomada depois da 2ª).
3. **Alta — o excedente para a OS do cabeçalho era zerado** pelo desconto `jaReservadoDaNotaParaOs` (conta toda reserva de requisição da nota).
   **Feito:** excedente → estoque geral; o desconto do modo dividido é próprio (`jaDaNotaPorDestino`: cada reserva de requisição da nota vai ao
   primeiro destino que a requisição casa). O item sem divisão na mesma nota soma à parte da OS do cabeçalho, com o mesmo desconto.
4. **Média — a OS de um destino que encerra** redistribuía por `reservarLiberacaoParaQuemEspera` → `osAbertaDoRecebimento` → virava reserva
   da OS do **cabeçalho**. **Feito:** `origem === 'OS_ENCERRADA'` vai sempre à fila geral; teste.
5. **Média — reserva da OS de destino sobre lote bloqueado** não passa à requisição já aprovada na liberação do lote. **Registrado** (B136,
   pendência), não feito.
6. **Média — o "fora de lote impedido" por destino.** **Feito:** o teto das filas é repartido em cascata (`foraRestante`); as reservas de OS
   e departamento podem ficar sobre o lote impedido (a posse). Teste com a nota toda em lote bloqueado + ajuste livre.
7. **Média — saída avulsa consome a reserva do departamento citando-a** (como a da OS). **Registrado** (B136), não feito.
8. **Baixa:** transferir — recusa antes da de status e o `UPDATE` com `AND setor_destino IS NULL` (**feito**); nome do departamento comparado
   sem caixa/acento na fila (**feito**); mistura de item dividido e não dividido (**feito**, item 3); alerta "Reserva parada" e as outras telas
   que mostram "sem OS" (**registrado**).

## Estado das tasks

- [x] **T1** — `44ae2851`. Novo `server/services/almoxarifado/reservaDoSetor.js`; em `reservaChegadaService.js`: `partesDaDivisao`,
  `jaDaNotaPorDestino`, `distribuirParaSetor`, `distribuirDividido`, o desvio em `reservarChegadaParaQuemEspera`, `distribuirParaOs` devolve o
  que a fila levou, o estorno (`liberarReservaDaOsParaEstorno`) e a recriação (`recriarAposEstornoRecusado`) com a do departamento, a OS
  encerrada sem a OS do cabeçalho; `reservaDaOs.osAbertaPorId`; `stockService.criarReservaSemTrava` grava `setor_destino` (4º argumento);
  `reservationService.transferirReserva` recusa; `schema.js` coluna `setor_destino` (safeAlter logo depois de `recebimento_id`).
- [x] **T2** — `44ae2851`. `ReservasAlmoxarifado.js` (*Departamento ⟨nome⟩*, sem Transferir) + 2 testes; a fixture
  `reservaDaNotaDoServidor.json` ganhou `setor_destino: null` (o `liberarLoteDeDuasNotas` confere as chaves da rota).
- [x] **T3** — no arquivo da T1, o cenário "[T3 integracao]".
- [x] **T4** — controles positivos (abaixo), revisão da Fase 5 (abaixo) e fechamento.

**Divergências do plano:** fila do departamento antes da reserva (achado 1); excedente ao estoque geral (achado 3); OS encerrada de destino à
fila geral (achado 4); a conta das entradas anteriores sem as com inspeção (achado 2 b).

## Controles positivos (cópia + md5, restaurados e conferidos)

`recebimentoItemDividido` 21/21 verde (25/25 depois da Fase 5); cada sabotagem derrubou o(s) cenário(s) da regra: S1 sem reserva do departamento → 13 caem; S2 sem
a ordem OS→departamento → "a OS vem antes"; S3 sem entradas anteriores → parcial, retomada depois da 2ª, T3; S4 conta a estornada → "1a nota
estornada"; S5 sem a ordem da entrada → 17 caem; S6 excedente para a OS do cabeçalho → excedente; S7 OS sem a régua (número errado) → 3 caem;
**S7b (OS fechada sem `osAbertaPorId`, número certo) → verde**: dupla guarda — a reserva nasce e `soltarSeOsFechou` a solta e manda à fila
geral (o cenário da OS fechada continua certo); S8 departamento sempre ativo → desativado; S9 sem regra do dono → material de cliente; S10 sem
o desconto da retomada → os dois de retomada; S11 estorno sem o departamento → 4 caem; S12 recriação sem o departamento → recusado; S13
transferir sem a guarda → transferir (a literal; a guarda do `UPDATE` sozinha devolve outra mensagem); S14 sem a fila do departamento → achado
1; S15 OS encerrada volta ao cabeçalho → achado 4; S16 livre sem o teto do lote → lote; S17 sem o teto da nota → 7 caem. md5 conferido depois
de todas. Tela: F1 sem o rótulo → "mostra Departamento"; F2 com Transferir → "sem Transferir".
**Não coberto pela suíte:** a ordem departamento-antes-da-OS no estorno parcial (nota com duas ENTRADA_COMPRA do mesmo material) — nenhum
cenário a distingue; e a RN-332.12 é provada pelo espião (`trava.travado` na criação), não por corrida.

## Testes medidos (12/12/2026)

- `recebimentoItemDividido` 21/21, **25/25 depois da Fase 5**. Vizinhos (todos saída 0): `recebimentoPedidoOs` 23/23, `recebimentoComOs` 31/31, `osEncerradaLiberaCompra`
  18/18, `osEncerradaRotas` 8/8, `comprasPedidoItemDividido` 11/11, `comprasPedidoOs` 28/28, `recebimentoReservaChegada` 23/23,
  `recebimentoReservaChegadaAviso` 5/5, `recebimentoReservaChegadaIntegracao` 11/11, `recebimentoReservaChegadaEstorno` 14/14,
  `reservaChegadaBase` 8/8, `requisicaoOsIdCasaReservaDaOs` 10/10, `estorno` 12/12, `estornoQueFalhaDesfaz` 28/28, `estornoQueFalhaIntegracao`
  4/4, `estornoLivroNaTrava` 9/9, `liberacaoLoteImpedido` 17/17, `liberarLoteDeDuasNotas` 16/16 (depois da fixture), `loteImpedidoAprovacao`
  12/12, `reservaLiberarRecalculaStatus` 13/13, `reservaLiberarSoQuemPode` 22/22, `reservaTransferenciaExpiracao` 15/15, `auditoriaDoAtoRecebimento`
  16/16, `areasEspeciaisIntegracao` 9/9, `pedidoOsPontaAPonta` 3/3, `recebimentoClienteOsPontaAPonta` 2/2, `recebimentoDestinoPorItem` 11/11,
  `pedidoReabreNoEstorno` 36/36, `solicitacaoReabreNoEstorno` 8/8, `sucateamentoReprovado` 16/16, `usuarioExclusaoCorrida` 21/21,
  `entregaSerieRespeitaGuarda` 11/11, `coordenadaGuardadaMigracao` 6/6; `chegadaLoteImpedido` 18/18,
  `estornoLoteImpedido` 19/19, `estornoNotaSobTrava` 6/6, `liberarLoteReserva` 25/25, `osAbertaLoteImpedido` 21/21, `transferenciaComSerie` 18/18,
  `recebimentoProcessamentoConcorrente` 11/11, `recebimentoContraPedidoIntegracao` 5/5, `recebimentoExcedentePedido` 16/16 (contados pelos ✓). `test:almoxarifado` 44/44.
- Tela: `ReservasAlmoxarifado` 50/50.
- **Não rodados** (pedido desta máquina): a suíte completa `test:api`, validation/safealter/sqlite, o Jest inteiro do client e o build.

## Revisão adversarial do código (Fase 5, agente fresco, sondas executadas) — achados e o que foi feito

**Commit da correção:** `a52a84c8`.

1. **Real, médio — o estorno de um item soltava a reserva de departamento de outro item da mesma nota** (sonda: linha A Pintura 10 + linha B
   sem divisão do mesmo material; estornar B → Pintura LIBERADA, `{q:10, r:0}`; duas linhas Pintura/Solda: estornar A soltava a Solda).
   Causa: o estorno filtrava só por nota + material. **Feito:** a chegada grava a parte de cada item por destino
   (`recebimento_itens_destinos_almoxarifado`, tabela nova em `schema.js`) e `liberarReservaDaOsParaEstorno` solta só as reservas dos destinos do
   item estornado, até a parte dele; o item sem divisão não solta reserva de departamento nem a da OS de destino de outro item. Testes "[Fase 5
   achado 1]" ×2.
2. **Real, médio — a reentrega depois do estorno da 1ª nota pulava a OS** (sonda: OS 5 / Pintura 5; n1 → OS, n2 → Pintura, estorna n1, n3 →
   Pintura 10, OS 0). Causa: a cascata era pela posição (soma das entradas vivas anteriores), e o estorno abria um buraco. **Feito:** cada
   nota preenche o que FALTA a cada destino (parte − o que os itens vivos da mesma linha lhe deram, pela tabela nova); a retomada relê a parte
   gravada do item (não regrava). Teste "[Fase 5 achado 2]" + "[RN-332.08, Fase 5] retomar ... não grava duas vezes".
3. **Por leitura — item com inspeção fora da cascata:** já registrado (B136, pendência); não feito.
- **Ruído / sustentou-se:** decimais (0,1/0,2/0,7 com notas 0,15+0,15+0,7 sem resíduo); teto da nota; trava (tudo na seção da nota, a
  recriação não aninha); renomear departamento barrado pelo uso; OS de destino encerrada → fila geral; transferir recusado também no `UPDATE`.

**Controles da Fase 5 (cópia + md5):** SF1 estorno sem a cota do item → os 2 de achado 1 caem; SF2 sem "o que já foi dado" → 4 caem (parcial,
retomada depois da 2ª, achado 2, T3); SF3 sem reler a parte gravada → o teste novo de retomada cai (antes dele, verde: a conta de "o que
falta" é a mesma em qualquer ordem — o que a releitura evita é gravar duas vezes); SF4 o estorno em voo conta → "1a nota estornada" e achado 2
caem. md5 conferido.

**Limite conhecido:** a nota entrada antes desta etapa não tem a parte gravada e não conta para a seguinte (a divisão só existe desde a 324,
10/12, e nenhuma chegada a repartia); a OS do pedido que é também destino de outro item da nota: o estorno do item sem divisão não solta a
reserva dela (caso não medido).

## Próxima tarefa detalhada — item 5 da estimativa de 12/12: a requisição do departamento usa a reserva do departamento + ajuste manual

Spec: RN-PC.18, 2ª parte (`specs/modulo-compras/pedido-de-compra-melhorias/README.md`). Estimativa: item 5 de
`docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md`. **Mexe no motor (aprovação): tronco, sob a trava.**

- **O que já está pronto (não reabrir):** a reserva do departamento nasce na chegada (`reservaDoSetor.reservarParaSetorSobTrava`), com o
  predicado congelado `status = 'ATIVA' AND origem = 'MANUAL' AND setor_destino = ? AND recebimento_id IS NOT NULL`
  (`reservaDoSetor.PREDICADO_RESERVA_DO_SETOR_SQL`); `setor_destino` = o NOME exato de `setores_requisicao_almoxarifado.nome`; o estorno a
  solta/recria; a tela a lista; transferir recusa. A fila do departamento na chegada já casa a requisição pelo `departamento` (sem
  caixa/acento — `reservaChegadaService.chaveDoSetor`).
- **(a) Conversão na aprovação:** molde exato da OS — `requisitionService.converterReservasDaOs` (linha ~870) e o abono do lote impedido
  (~1020, `reservasDaOsParaRequisicao`). Criar `reservaDoSetor.reservasDoSetorParaRequisicao(db, materialId, departamento)` (ATIVA, MANUAL,
  `setor_destino` casando por `chaveDoSetor`, `recebimento_id IS NOT NULL`, mais antigas primeiro, com saldo) e converter **depois** da reserva
  da OS (a requisição que tem OS e departamento: OS primeiro, como na chegada). Recriar a do departamento se a aprovação perder
  (`recriarReservaDoSetor`). Ponto de atenção: requisição de departamento **desativado** já é recusada na criação; a aprovada antes da
  desativação deve converter mesmo assim (o nome gravado manda).
- **(b) Ajuste manual da separação** (passar quantidade reservada de um destino a outro do mesmo item/nota): rota nova no Almoxarifado, ex.
  `POST /api/almoxarifado/reservas/:id/ajustar-destino` `{ quantidade, para: { tipo: 'os'|'setor'|'estoque', os_id?, setor? } }`, perfil
  `reservar_outra_os` (o da transferência). Sob a trava do material: libera `quantidade` da reserva de origem (OS ou departamento, com
  `recebimento_id`) e cria a do destino com o **mesmo** `recebimento_id` (o estorno da nota continua achando as duas); `estoque` = só liberar.
  Recusas com literal: reserva não ATIVA; quantidade > saldo; destino = origem; OS fechada; departamento desativado; reserva sem nota (manual
  comum) — essa continua pela transferência. Auditoria `entidade 'reserva'`, ação `AJUSTE_DESTINO`. Tela: botão na linha da reserva do
  departamento/OS em **Reservas** (hoje sem Transferir na do departamento).
- **Pendências da 332 que podem entrar junto (B136):** inspeção/NC de item dividido seguirem a divisão (`reservarLiberacaoParaQuemEspera`
  precisa do `recebimento_item_id` no `ctx` para achar a linha do pedido); a liberação do lote converter a reserva da OS de um destino
  (`converterReservaDaOsNoLoteLiberado` só olha a OS do cabeçalho).
- **Pontos de atenção:** a ordem do estorno parcial (departamento antes da OS) não tem cenário que a distinga (ver "Não coberto"); o
  `jaDaNotaPorDestino` atribui a reserva de requisição da nota ao primeiro destino que a requisição casa — a requisição com OS **e**
  departamento conta para a OS.
