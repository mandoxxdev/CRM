# Etapa 337 (Compras/Almoxarifado) — a chegada e o *Ajustar* contam a reserva do departamento sobre outro lote bloqueado (o abono do lote impedido, B139 (4))

> Origem: "próxima tarefa detalhada" do plano da Etapa 336 (`2026-12-12-compras-etapa336-estorno-apos-conversao.md`). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_departamento-com-lote-bloqueado.md` (commit `46fbfc51`, 1h). Spec: RN-PC.18 de
> `specs/modulo-compras/pedido-de-compra-melhorias/README.md`.
> **Mexe no motor (a distribuição da chegada e do ajuste da separação) — tronco, sob as travas que as duas portas já seguram** (a chegada:
> a trava dos materiais da nota; o *Ajustar*: a trava do material da reserva). Nenhuma trava nova.

## Medido na Fase 0 (12/12/2026) — o defeito se reproduz

O plano da 336 deduziu o defeito pela leitura e mandou medir antes de prometer. Medido pela rota, com o teste desta etapa escrito antes do
código (`server/tests/api/abonoDoDepartamento.api.test.js`):

- **Chegada:** pedido da *Pintura* 8; a requisição da *Pintura* de 4 aprovada antes (espera); nota 1 de 4 no *L1* (nasce bloqueado, sem
  certificado) → reserva da Pintura 4; nota 2 de 4 no *L2* (nasce ativo) → **medido: requisição 0, reserva da Pintura 8, requisição
  `AGUARDANDO_ESTOQUE`**, físico 8, reservado 8. A dedução estava certa: o material bom ficou na prateleira reservado para o departamento e
  a requisição do departamento continuou esperando.
- **Ajustar:** pedido OS 4 / *Pintura* 4; a requisição da *Pintura* de 4 aprovada antes; uma nota com 4 no *L1* (bloqueado) e 4 no *L2*
  (bom) → OS 4, Pintura 4, requisição 0 (premissa: a OS vem primeiro na cascata e o que pode sair já não sobra para a fila da Pintura —
  quem fica com o bom e quem fica com o bloqueado não se sabe; a conta é por material). *Ajustar* a reserva da OS → Pintura 4 →
  **medido: `fila: []`, `reserva_nova` de 4, Pintura 8, requisição 0.**
- **Por quê (a conta):** `distribuirSemLock` calcula `podeSair = disponível − lote impedido + abono`. A reserva da Pintura sobre o *L1* entra
  no reservado (tira do disponível) **e** o *L1* entra no impedido: conta duas vezes. Na chegada: 8 − 4 (reserva) − 4 (impedido) = 0. A fila
  da OS tem o abono desde a 230 (B1516); a do departamento só na liberação do lote (335, RN-335.09). `distribuirParaSetor` (chegada,
  ~l. 774) e `distribuirAjusteParaDestinoSobTrava` (ramo do departamento, ~l. 815) não passavam `abonoDoSetor`.
- **O teto da chegada (B1454):** `distribuirParaSetor` já limita a fila a `min(teto, tetoFila)`, e `tetoFila` é o que a nota trouxe fora de
  lote impedido (`livreFora`, repartido na cascata). O abono só mexe em `podeSair`; o teto da fila continua o da nota. No *Ajustar* o teto é
  o que se passou (`q`) — o material já estava no estoque, nada entra.

## Regras de negócio

- **RN-337.01 (a chegada):** a fila do departamento, na chegada da nota, tem o abono do lote impedido (o da 335): as reservas ATIVAS MANUAL
  desse departamento (todas as notas, pelo `chaveDoSetor`) contam como se estivessem no lote ainda impedido, até o impedido. Ex.: o cenário
  medido acima → a requisição da Pintura recebe 4 (fica `TOTALMENTE_RESERVADA`), a reserva da Pintura fica 4 (a da nota 1), a reserva da
  requisição leva a marca da nota 2.
- **RN-337.02 (o teto da fila na chegada, B1454):** o abono não deixa a fila levar saldo de outra entrada. Ex.: o cenário da RN-337.01, com
  10 de entrada avulsa num lote bom antes da nota 2, e a nota 2 trazendo 2 no *L2* (bom) e 2 no *L1* (bloqueado) → a requisição recebe **2**
  (o que a nota trouxe fora de lote impedido), não 4; a Pintura fica com 4 + 2.
- **RN-337.03 (o *Ajustar*):** o ajuste da separação para um departamento tem o mesmo abono. Ex.: o cenário medido acima → a fila leva 4
  (`fila: [{ requisicao_id, quantidade: 4 }]`), `reserva_nova: null`, a Pintura fica 4, a OS 0, a requisição `TOTALMENTE_RESERVADA`. A
  reserva da fila leva a marca da nota da origem.
- **RN-337.04 (só o mesmo departamento):** o abono conta só as reservas do departamento da fila. A reserva da *Solda* sobre o lote bloqueado
  não abona a fila da Pintura (o mesmo limite da aprovação, B1381, da OS, B1516, e da 335: o abono é do dono). E a requisição da *Solda* que
  espera não leva nada da parte da Pintura.
- **RN-337.05 (o estorno acha a reserva):** o estorno da nota 2 depois da RN-337.01 responde 200, solta a reserva da requisição (a marca da
  nota 2) e a requisição volta a esperar; a reserva da Pintura da nota 1 fica.
- **RN-337.06 (trava):** a reserva da requisição nasce dentro da seção que a porta já segura (chegada: a trava dos materiais da nota;
  *Ajustar*: a do material). O abono é lido dentro de `distribuirSemLock`, na mesma seção. Nenhuma trava nova.
- **RN-337.07 (sem lote impedido = hoje):** sem lote impedido o abono é 0 (`num(material.lote_impedido) > EPS`); a regressão são as suítes
  da 332 (`recebimentoItemDividido`) e da 333 (`ajusteDaSeparacao`), sem lote.

## Contrato

- **Nenhuma rota nova; nenhuma resposta muda de forma.** `POST /reservas/:id/ajustar-destino` continua respondendo `fila` e `reserva_nova`
  — agora a fila leva o que antes virava reserva nova.
- `reservaChegadaService.distribuirParaSetor`: passa `abonoDoSetor: setor` a `distribuirSemLock`.
- `reservaChegadaService.distribuirAjusteParaDestinoSobTrava`: no ramo do departamento, `abonoDoSetor: destino.setor`.
- `distribuirSemLock`: sem mudança de assinatura (o `abonoDoSetor` existe desde a 335); só o comentário que dizia "só a liberação do lote".

## Tasks (sort topológico)

- [x] **T1 (teste, antes do código)** (`5533cb6c`) — `server/tests/api/abonoDoDepartamento.api.test.js`, pelas rotas. Vermelho antes da T2 (medido:
  RN-337.01 e .03 vermelhos — o defeito).
- [x] **T2 (tronco)** (`5533cb6c`) — `reservaChegadaService`: `abonoDoSetor` nos dois pontos.
- [x] **T3** (código `5533cb6c`; fechamento no commit seguinte) — controles positivos (cópia + md5), revisão própria, vizinhos um a um, suítes, fechamento.

O cenário de integração **cruza** a chegada (receiptService → reservaChegadaService), a aprovação, o ajuste (ajusteDaSeparacao) e o estorno
(stockService). Sem galhos: dois pontos no mesmo serviço. Execução sem subagentes (pedido do orquestrador): a revisão do plano (Fase 2) e a
do código (Fase 5) são feitas por quem executa e registradas como tal.

## Fase 2 (revisão do plano, por quem executa) — cada RN até o último gesto

- **Depois da chegada com o abono:** a requisição reservada separa (a separação lê o físico fora de lote impedido — `caixa`/`loteImpedido`
  — e o *L2* bom tem 4: separa); a entrega baixa a reserva da requisição (a marca da nota 2); o estorno da nota 2 solta a reserva da
  requisição pela marca (336/248 — RN-337.05 prova); o estorno da nota 1 solta a da Pintura (o *L1*). A liberação do *L1* depois converte a
  reserva da Pintura para outra requisição da Pintura que espere (335) — o abono dela conta a reserva da nota 1; nada muda.
- **Depois do *Ajustar*:** a resposta já tinha `fila`; a tela do ajuste mostra *"… passou para a requisição"* quando há fila (333). O estorno
  da nota acha a reserva da fila pela marca (RN-333.14). A nota seguinte reparte de novo pela divisão (a parte gravada acompanhou o ajuste;
  a reserva da requisição conta para o departamento em `jaDaNotaPorDestino`).
- **Achado (P1, entrou no plano):** o abono superestima quando a reserva do departamento está sobre o lote **bom** e o impedido é de outro
  dono/livre (ex.: Pintura 4 no bom; 4 livres num lote bloqueado; a nota nova traz 4 bons): `podeSair` sobe 4 além do real. O teto da fila
  é `tetoFila` (o que **esta** nota trouxe e pode sair) — fisicamente na prateleira; o pior caso é a fila levar o que a nota trouxe (o que
  ela levaria sem o abono). Não deixa levar saldo de outra entrada: RN-337.02. Mesma conta aceita na 230 (OS) e na 335.
- **Achado (P2, limite declarado):** a reserva de **outro** dono sobre o lote impedido continua contando duas vezes (a da Solda tira da fila
  da Pintura). É o limite geral do abono (B1381/B1516/335); RN-337.04 o fixa. Registrado na letra B.

## Execução (12/12/2026)

- **Commits:** código e teste `5533cb6c`; fechamento (este plano, novidades do Compras e do Almoxarifado, manual, specs, guia) no commit seguinte.
- **T1** — o teste foi escrito antes do código, com as duas premissas medidas pela rota (seção "Medido na Fase 0"): rodou **2/5** (vermelhos
  RN-337.01, .03 e .05/.06 — o defeito; verdes RN-337.02 e .04, que valem antes e depois: o teto e o limite do dono).
- **T2** — `reservaChegadaService`: `abonoDoSetor: setor` em `distribuirParaSetor` e `abonoDoSetor: destino.setor` no ramo do departamento
  de `distribuirAjusteParaDestinoSobTrava`; o comentário do abono em `distribuirSemLock` deixou de dizer "só a liberação do lote". **5/5**
  depois. `distribuirSemLock` não mudou de assinatura.
- **Fase 2 e Fase 5 sem agente fresco** (pedido do orquestrador): revisão do plano e do código por quem executou. Achados:
  - **(P1, por leitura, aceito)** o abono superestima quando a reserva do departamento está sobre o lote bom e o impedido é de outro: o teto
    da fila (`tetoFila` na chegada, `q` no ajuste) limita ao que a nota trouxe / ao que se passou — o que a fila levaria sem o abono. A mesma
    conta aceita na 230 (OS) e na 335.
  - **(P2, limite)** a reserva de outro dono sobre o lote impedido conta duas vezes — RN-337.04 o fixa (B141 (3)).
  - **(R1, por leitura)** a retomada da chegada (`jaDaNotaPorDestino`) desconta a reserva da requisição que esta nota criou para o
    departamento: o teto do departamento na retomada é 0, a fila não roda de novo — o abono não reserva em dobro.
  - **(R2, por leitura)** no ajuste a origem (OS) já foi solta quando o abono é lido; a origem nunca é do mesmo departamento (destino =
    origem é recusado, RN-333.14 (6)), então o abono não conta a reserva que está sendo passada.
- **Divergências do plano:** nenhuma de regra.

### Controles positivos (cópia + md5; todos restaurados com o md5 pós-conserto `a460d447…`)

| Sabotagem | Caiu (asserção conferida) |
|---|---|
| S1 a chegada sem o abono | RN-337.01 (requisição 0), RN-337.05/.06 (a premissa RN-337.01 do cenário) |
| S2 o ajuste sem o abono | RN-337.03 (`fila: []`) |
| S3 a fila da chegada sem `tetoFila` (o teto do departamento inteiro) | RN-337.02 (a requisição levou 4, não 2) |
| S4 o abono de qualquer departamento (sem `chaveDoSetor`) | RN-337.04 (a Pintura levou com a reserva da Solda) |
| S5 o abono sem o teto do impedido (`abono += doSetor`) | **nenhum** — declarado: o teto da fila (`tetoFila`/`q`) já limita, e o estado em que a reserva do próprio departamento passa do impedido com uma requisição dele esperando é raro (a aprovação converte a reserva do departamento e a chegada dá à fila antes de reservar). Mantido o `Math.min` (o da 335), sem teste que o derrube |

### Testes medidos (12/12/2026)

- `abonoDoDepartamento` **5/5**.
- Vizinhos rodados um a um antes do commit (todos saída 0): recebimentoItemDividido 25, reservaDoSetorNaAprovacao 17, ajusteDaSeparacao 27,
  inspecaoItemDividido 17, loteLiberadoItemDividido 9, estornoAposConversao 20, comprasPedidoItemDividido 11, chegadaLoteImpedido 18,
  entregaLoteImpedido 33, entregaLoteImpedidoIntegracao 2, entregaOrigemLoteImpedido 7, entregaSeriesLoteImpedido 8, estornoLoteImpedido 19,
  estornoNotaSobTrava 6, extratoLoteImpedido 13, extratoQualLoteImpedido 15, liberacaoLoteImpedido 17, liberarLoteDeDuasNotas 16,
  liberarLoteReserva 25, listasLoteImpedido 14, loteImpedido 19, loteImpedidoAprovacao 12, loteImpedidoIntegracao 6, loteImpedidoSeparacao 10,
  osAbertaLoteImpedido 21, recebimentoReservaChegada 23, recebimentoReservaChegadaAviso 5, recebimentoReservaChegadaEstorno 14,
  recebimentoReservaChegadaIntegracao 11, relatoriosLoteImpedido 16, reservaManualLoteImpedido 20, saidaAvulsaSeriesLoteImpedido 13,
  travaPorMaterial 8.
- `npm run test:api`: **747/749 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` (7 passed, 1 failed) e `propostaPdfExigeLogin` (3 passed, 1 failed), de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- **Não rodados:** validation/safealter/sqlite e o client (Jest e build) — nada do client nem do schema mudou nesta etapa.

### Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes).
- Achados da revisão própria: 0 reais no código; 2 por leitura aceitos (P1, R1/R2), 1 limite declarado (P2); 0 ruído. Do controle
  positivo: 1 sabotagem sem vermelho (S5) — declarada, não é lacuna de asserção alcançável.
- Paralelismo: 0 galhos (dois pontos no mesmo serviço).
- Defeito que escapou: preencher na etapa seguinte. (Da 336: nenhum achado nesta etapa — o estorno da nota 2 depois do abono achou a
  reserva da requisição pela marca, RN-337.05.)

## Próxima tarefa detalhada — o recebimento avisar quando o item do pedido foi comprado numa unidade diferente da do estoque (D-330, sem converter)

Escolhida pela regra "não pare", sem trocar de módulo: com a RN-PC.18 fechada e o limite B139 (4) feito, o que resta dela são limites de dado
antigo (B140 (7) — as reservas de aprovação de antes da 336 sem a marca, com saída manual) e de regra já coerente (B138 (5) — a OS encerrada
solta para a fila geral, como a RN-332.07 manda para a OS fechada) e a separação física (depende de resposta). A pendência de maior valor do
Compras é a **D-330**: desde a Etapa 330 o item do pedido tem **unidade de compra** (kg, pç, m) e **peso total**, mas o recebimento sugere a
quantidade na unidade do **estoque** sem avisar — chapa estocada em peça comprada em 350 kg aparece como 350 peças a receber, e quem confere
pode dar entrada de 350 peças. A conversão depende de resposta (pelo peso? por um fator do cadastro?); **o aviso não**: é o caminho
reversível (fatia visível, sem mudar o que entra no estoque).

- **O que fazer:** (1) `receiptService.listarItensPedidoCompraAux` (rota `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens`,
  só `auth` — sem preço, ver o comentário da Etapa 42) passa a devolver `unidade_compra` (`kg`/`pc`/`m` ou `null` na linha antiga) e
  `peso_total` da linha (`itens_pedido_compra`); **sem** `valor_unitario`. Medir antes: o `SELECT` de `saldoDasLinhasDoPedido` (que colunas
  já lê) e se `unidade` ali é a do item do pedido ou a do material. (2) `client/src/components/almoxarifado/RecebimentosAlmoxarifado.js`
  (o mapeamento das linhas do pedido, ~l. 566) mostra, na linha cuja unidade de compra difere da unidade do estoque do material, um aviso
  *"Comprado em ⟨kg⟩ (⟨350⟩ kg) — o estoque conta em ⟨PC⟩: confira a quantidade em ⟨PC⟩ antes de salvar."* (literal a congelar no plano;
  `pc` exibido como *pç*). Não bloqueia, não converte.
- **Pontos de atenção:** a régua "unidade diferente" precisa casar `pc` (pedido) com `PC`/`PÇ`/`UN` (material)? Medir as unidades do cadastro
  (`materiais_almoxarifado.unidade`) e decidir a régua no plano (letra B). A linha antiga (`unidade_compra` nula) não avisa. O pedido de
  cotação/importação nasce sem unidade de compra (D-330, outra metade) — não avisa. Testes: rota (o campo novo; o preço continua fora — a
  régua da Etapa 42 em `recebimentos`/`-aux`), Jest da tela (o aviso aparece só quando difere), build com `CI=true`.
- **Já pronto, não reabrir:** a unidade de compra e o peso no pedido (330), o documento do fornecedor com Un e Peso (330), a RN-PC.18 inteira
  (332 a 337).
