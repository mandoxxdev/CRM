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

- [ ] **T1 (tronco)** — `reservaChegadaService`: extrair a cascata (`repartirNaCascata`, `somarNoPlano`), `partesDaLiberacao`, o desvio em
  `reservarLiberacaoParaQuemEspera`, `semRetomada` em `distribuirDividido`; `inspectionService` e `nonConformityService` passam o item.
- [ ] **T2 (teste, mesmo arquivo da T1 — não é galho)** — `server/tests/api/inspecaoItemDividido.api.test.js` pelas rotas (pedido com
  destinos → nota retida → `/inspecionar` → `/nao-conformidades/:id/decidir` → nota seguinte → estorno → ajuste), RN-334.01 a .11; o
  cenário de integração (T3) cruza inspeção → NC → nota seguinte → ajuste.
- [ ] **T4** — controles positivos (cópia + md5), revisão adversarial própria, fechamento.

Sem galhos: tudo no mesmo serviço, em sequência. Orquestrador pediu execução sem subagentes: a revisão do plano (Fase 2) e a do código
(Fase 5) são feitas por quem executa, com sondas, e registradas como tal.
