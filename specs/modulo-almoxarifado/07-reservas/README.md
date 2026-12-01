# 07 — Reservas de Estoque

> **+ Etapa 302 (2026-12-01, `858b12a0`; B1706): *"Quantidade acima do saldo da reserva: 1,5"* com vírgula (D (301) 2).** Continua 🟢.

> **+ Etapa 248 (2026-11-18, `d7da2ad1`, Fase 5 `99a2fabf`): o estorno da nota sob a trava do material (C525 + C534, B1564–B1566)** — a conta que solta a reserva da nota e a recriação rodam dentro da seção do estorno; a liberação e o bloqueio do lote esperam o estorno inteiro; a resposta e o aviso da liberação do lote dizem o que continua reservado. Ver a seção "Etapa 248", no fim. Continua 🟢.

> **+ Etapa 247 (2026-11-18, `7305080c`, tela `493cfeba`, Fase 5 `0e163246`): liberar o lote que veio de mais de uma nota reparte a reserva por nota (C524, B1561–B1563)** — cada parte com a marca da sua nota; o estorno de cada nota passa; a tela Reservas diz o recebimento. Ver a seção "Etapa 247", no fim. Continua 🟢.

> **+ Etapa 230 (2026-11-13, `59a5ae94`, Fase 5 `de2bd342`): a fila da OS aberta recebe só o que pode sair (C520, B1513–B1516)** — `distribuirParaOs` com `tetoFila` (o que a entrada trouxe fora de lote impedido) e o desconto do lote (sai o `semDescontoDoLote`); o resto vai para a reserva da OS; liberar o lote converte a reserva da OS da nota do lote para a fila da OS (`converterReservaDaOsNoLoteLiberado`); a fila da OS ganha o abono da aprovação (B1381); o estorno perde a exceção B1508. Ver a seção "Etapa 230", no fim. Continua 🟢.
> **+ Etapa 229 (2026-11-13, `f6e9230b`, tela `046612a0`, Fase 5 `a989fb6e`): a inspeção e a NC olham o lote do item que liberaram (C519, B1509–B1512)** — o `ctx` da liberação ganha `lote_id`; sem OS aberta, com o lote do item impedido agora (lido sob a trava), nada é distribuído, o aviso não sai e a resposta da inspeção traz `lote_impedido`. Ver a seção "Etapa 229", no fim. Continua 🟢.

> **+ Etapa 228 (2026-11-13, `ad7c1d7c`, Fase 5 `ad91ae20`): o estorno da entrada boa não deixa a reserva coberta só por lote impedido (C521, B1504–B1508)** — `liberarParaEstorno` compara com `disponível − loteImpedidoSql` (a régua de hoje quando o lote da própria entrada está impedido ou a nota tem OS); além do estornado, só o déficit dos outros lotes impedidos da mesma nota. Ver a seção "Etapa 228", no fim. Continua 🟢.

> **+ Etapa 221 (2026-11-13, `156adb41`, tela `e386d335`, Fase 5 `8395f440`): a reserva manual não conta o lote impedido (C479, B1469–B1474)** — o `hold` da reserva manual compara com `livre de caixa − loteImpedidoSql`; a recusa diz o que o lote cortou; as reservas do sistema não mudam. Ver a seção "Etapa 221", no fim. Continua 🟢.

> **+ Etapa 220 (2026-11-13, `7a428526`, tela `a04b43e8`, Fase 5 `6c80f908`): liberar o lote reserva para quem esperava (C480) e quem muda o status do lote pega a trava do material (C523), B1461–B1468** — certificado, status → ATIVO, liberar vencimento e corrigir validade reservam o livre do lote para a fila. Ver a seção "Etapa 220", no fim. O status não muda.

> **+ Etapa 219 (2026-11-13, `2ec31628`, Fase 5 `a6323899`): o que chega em lote bloqueado, reprovado ou vencido não fica reservado para quem espera (C478, B1453–B1460)** — a nota, a inspeção/NC e a OS encerrada reservam só o que pode sair; a OS aberta não muda. Ver a seção "Etapa 219", no fim. O status não muda.

> **+ Etapa 206 (2026-11-06, T0 `df1de701`, T1 `ccbce184`): a reserva de antes do bloqueio continua e a entrega dela recusa enquanto o lote estiver impedido (RN-206.06, B1372 mantida)** — ver a seção "Etapa 206", no fim. O status não muda.

> **+ Etapa 205 (2026-11-06, T1 `f736cc71`, Fase 5 `52fa9328`): a aprovação reserva só o que está em lote que pode sair (C464, 1ª parte, B1368–B1372, B1381)** — as três portas leem `disponivel_liberado` e `calcularStatusPosAprovacao` desconta `loteImpedidoSql`; a requisição da OS converte a reserva da OS acima do liberado. Ver a seção "Etapa 205", no fim. O status não muda.

> **+ Etapa 176 (2026-10-22, `c1c04e1b`, Fase 5 `eb82e52b`): a reserva da OS nasce também da NF sem pedido com OS, e o dono do material é conferido sob a trava antes de reservar (B1154)** — ver a seção "Etapa 176", no fim. O status não muda.

> **Status:** 🟢 Etapa 4 completa — backend (2026-08-05) e tela (2026-08-06) ·
> **Spec original:** seção 7
> **Última atualização:** 2026-10-22 (**Etapa 172** — a reserva criada para a requisição grava o `os_id` dela (antes sempre `null`) e a requisição com `os_id` converte a reserva da OS **pelo id**, sem olhar o texto (`033f1164`). Continua 🟢. Ver a seção da Etapa 172 no fim.)
> Antes: 2026-10-22 (**Etapa 171** — a **reserva da compra para uma OS**: nasce na chegada da nota de pedido com OS, sem validade; a requisição da OS a converte na aprovação; a OS cancelada ou concluída a solta com a marca de origem (`4dc8433d`, `07d6a8c8`, `0ac039db`, `f2f2b2ed`). Continua 🟢. Ver a seção da Etapa 171 no fim.)
> Antes: 2026-10-19 (**Etapa 156** — a lista de clientes ou de projetos recusada diz o motivo sob os cinco seletores da tela (C366), e a transferência de uma reserva com projeto ou cliente fora da lista mostra *"Projeto #12 — fora da lista"* em vez de gravar o escondido (`75e772cf`); a lista de reservas trocada de filtro com o banco ocupado chega (C369, `03ecf059`, `02545473`). Continua 🟢. Ver a seção da Etapa 156 no fim.)
> Antes: 2026-10-19 (**Etapa 155** — a tela de reservas mostra o cliente pela razão social e a OS pelo número (C367, C368: os seletores liam campos que o servidor não manda; `d3ef595a`). Continua 🟢. Ver a seção da Etapa 155 no fim.)
> Antes: 2026-10-09 (**Etapa 98** — devolver da caixa à prateleira **não mexe na reserva do item** (B506, C194): com reserva, a `PERDA` do devolvido continua recusando até a reserva ser liberada pelo gesto que já existe (`POST /reservas/:id/liberar`, `liberar_reserva_requisicao`); e o **C190** fica resolvido do lado da entrega: com o disponível do material negativo (bloqueio sobre o reservado já separado, ou a reserva de outra requisição ocupando o físico) a prévia, a fila e o detalhe dizem 0 e a recusa (E190) nomeia a saída — liberar da reserva **desta** requisição só quando isso destrava (reserva do item + disponível > 0), senão liberar **outra** reserva do material ou desbloquear (B509, B513). Range `6e61cb27..b7fc06a0`; ver a seção "Etapa 98" no fim. Continua 🟢.) Antes: 2026-10-09 (**Etapa 97** — a reserva manual (`POST /reservas`) não toma mais o material separado na caixa sem reserva de uma requisição: recusa 400 *"Saldo disponível insuficiente: ⟨n⟩"* com o sufixo que nomeia a requisição (M3); as reservas de requisição (aprovação, chegada, recriação no estorno) ficam na régua de hoje (B492); `criarReserva` roda sob a trava do material. `65dc74b2`; range `eb7cd9d8..3fc39310`. Continua 🟢. Ver o item da Etapa 97 no checklist e a seção no fim.)
> Antes: 2026-10-09 (**Etapa 96** — a reserva grava arredondado a 6 casas e o claim de `criarReserva` compara com folga de 1e-9: no legado torto (físico `0.9999…`) a aprovação de uma requisição de 1 volta a reservar **1** (*Totalmente Reservada* — fecha a ressalva do `6e0fae83`, C179); o reservado sem reserva `ATIVA` não guarda resíduo abaixo de 0,0001 (Fase 5, R2, `2adcd51c`). Range `604b37b1..2d0bbfe9`. Continua 🟢. Ver o item da Etapa 96 no checklist.)
> Antes: 2026-10-09 (**Etapa 95** — a aprovação não reserva mais o material que está na caixa sem
> reserva de outra requisição (**B469**, `9237af2c`; a reserva arredondada a 1e-6, `6e0fae83`): reserva `min(falta,
> max(0, disponível − já reservado − caixa sem reserva dos outros itens))` — antes reservava os 4 que estavam separados
> por outra requisição e a dona da caixa ficava presa (M3). Declarados: a aprovada pode ficar *Aprovado* sem reserva
> (**C172**, cosmético); a chegada e a liberação (74/75) não mudam e dão primeiro a quem já tem caixa (**C173**, B475).
> Range `f0b94706..42e08faf`. Continua 🟢. Ver o item da Etapa 95 no checklist.)
> Antes: 2026-10-09 (**Etapa 94** — a alçada de valor vale até o começo da separação: a requisição com
> material separado ou entregue não vai mais a *Aguardando aprovação de valor*, então reprovar por valor ou cancelar não
> solta mais a reserva com material na caixa, e aprovar por valor não devolve mais *Reservada* com material entregue
> (**C163**); separar × cancelar no mesmo instante não ressuscita a cancelada, e aprovar por valor depois não reserva de
> novo (**C164**, 409 V1); a reserva na chegada usa o mesmo predicado — a requisição em separação com material na caixa
> recebe a reserva da nota mesmo com o valor acima do limite (**B461**; antes a chegada a pulava). `a758d39d`,
> `7b66807f`, `19e294fc`, `79a766e9`. Consulta **A45**. Continua 🟢. Ver o item da Etapa 94 no checklist.)
> Antes: 2026-10-09 (**Etapa 93** — dois gestos do almoxarife na mesma requisição acontecem um depois
> do outro (trava por requisição, B443 — **outra** trava, não a por material): liberar para retirada no instante de uma
> rodada nova de material crítico não prende mais a requisição em *Pronta para retirada* com a reserva **ativa** (**C158**,
> 3c — nenhum gesto a tirava dali, só a exclusão); duas entregas simultâneas consomem a reserva uma vez e o item soma as
> duas (**C156**; a entrega grava o item **relativo**, M4 da Fase 2); a exclusão solta as reservas uma vez (duas
> exclusões estornavam duas vezes — **C157**). `fa4ae85c`, `034076ff`, `03c147cb`, `8e0d7509`, `9307a2cc`, Fase 5
> `588c9862`, `92d995a0`. Consulta **A44** (e). Continua 🟢. Ver o item da Etapa 93 no checklist.)
> Antes: 2026-10-08 (**Etapa 92** — o cancelamento pelos outros módulos solta a reserva em **seis**
> status (`PENDENTE`, `APROVADO`, `AGUARDANDO_*`, `*_RESERVADA` — antes só os dois primeiros; **C149 resolvida**, B434),
> com *compare-and-set* contra o status lido; o material solto volta ao disponível **solto**, sem distribuir e sem a
> trava por material (B441 — o CLAUDE.md foi apertado para "ponha saldo no disponível **e distribua**", `7e59853d`);
> o desfazer da aprovação que perde não acusa falha quando a reserva já foi solta (C148 (1), B438). `dd7e84a7`,
> `a4237edb`, `0187982e`, `3f84ecaa`, Fase 5 `9f79c7ca`. Continua 🟢. Ver o item da Etapa 92 no checklist.)
> Antes: 2026-10-08 (**Etapa 91** — a fila não se inverte mais quando uma aprovação cai no meio de uma
> liberação (**C131 resolvida**, Opção A, **B419**, que substitui a **B403**): uma trava por material, num módulo próprio
> com **um** `Map` só (`travaPorMaterial`), vai do movimento do motor que põe saldo no disponível até a distribuição nas
> três portas que liberam (nota, inspeção, não conformidade que aceita) e envolve `prepararPosAprovacao` + o `UPDATE`
> guardado + o desfazer de quem perde nas três que aprovam (`/aprovar`, `/aprovar-valor`, automática); fecha também a
> janela ENTRADA_COMPRA → QUARENTENA contra quem pega a trava (C142); o recálculo da 76 e o aviso da 75 rodam **depois**
> de soltar a trava (B423); o cancelamento pelos outros módulos solta as reservas (**C141 resolvida**, B426); o motor
> recusa `reserva_id` em movimento que não é saída (D(77), B427). `8a72c801`, `78933bef`, `e472f26c`, `22e79982`,
> `d24715c9`, `6eedb920`, `c53703c4`, Fase 5 `14cf6df7`/`2d6987a7`/`d98b73c9`/`723c58fd`/`455eda9b`. Continua 🟢. **Três
> afirmações desta spec estavam erradas e foram corrigidas à vista** (o "Antes" da Etapa 75 abaixo, o item da 75 e o da
> 76 no checklist). Fora: C139, C145, C147, C149 (Etapa 92), C132 — ver o item da Etapa 91 no checklist.)
> Antes: 2026-10-08 (**Etapa 77** — a reserva de origem `REQUISICAO` só é consumida pela entrega da
> própria requisição (o motor recusa a saída genérica com 400, C136) e só é liberada à mão por quem pediu a requisição —
> enquanto ela se cancela — ou pela ação nova `liberar_reserva_requisicao` [ADMINISTRADOR, ALMOXARIFE] (C137); reserva de
> requisição não se transfere; `GET /reservas` diz número, solicitante e status da requisição; a tela mostra o número,
> barra o Liberar antes do modal e esconde o Transferir nessas linhas. `413dec88`, `4c7dc181`, `db2e294c` (merge
> `bdeefda4`), `6476f63d`, Fase 5 `a5245acc`/`198f09f4`, fechamento `2201eb1f`. Continua 🟢. **A linha "Consumo contra
> reserva" de "O que já existe" estava incompleta** — corrigida à vista abaixo. Fora: a reserva manual alheia (C139), o
> cancelamento pelos outros módulos que não solta a reserva (C141), a C131 — Etapa 91.)
> Antes: 2026-10-02 (**Etapa 76** — liberar à mão (tela Reservas, total ou parcial) ou a reserva vencer
> (`processar-expiracao`) recalcula o status da requisição dona, pela régua da 74 e sob a trava por material de todos os
> materiais dela; a revisão estendeu a trava ao recálculo da chegada/liberação e do estorno; `4f51cdbd`, `a3f3195f`,
> `66aa8e31`, `6d7c09cc`, Fase 5 `eb642441`. Continua 🟢; fora: o liberado não é redistribuído (C135), a saída
> genérica que consome reserva de requisição (C136) e quem pode liberar reserva alheia (C137) — Etapa 77.)
> Antes: 2026-10-02 (**Etapa 75** — a inspeção que aprova e a não conformidade que aceita reservam o
> que liberaram para quem esperava, pelo mesmo miolo da 74 com o teto de cada porta; o solicitante é avisado; a conta
> do "quanto falta" dos dois e-mails passou a ser a da reserva; a distribuição de um material é serializada (trava em
> processo) *(⚠️ **Etapa 91 — isto dizia "a distribuição de um material é serializada" sem dizer contra quem; lido como
> garantia da fila, estava errado:** a trava da 75 serializava só as **distribuições** entre si — nenhuma porta de
> aprovação a pegava, e o saldo ficava livre no movimento do motor **antes** de a distribuição pegar a trava, então um
> `/aprovar` no meio levava o material de quem esperava, 8/8 (C131). O certo, desde a Etapa 91: a trava cobre do movimento
> do motor até a distribuição **e** as três portas de aprovação — B419.)*; `1b2a6959`, `f149977b`, `c4d9212c`, `c8c089cb`, `82b7fd75`, Fase 5 `655d75b8`/`936179b2`/`18405a2e`.
> Continua 🟢; ~~falta liberar à mão / expirar recalcular o status — C127, Etapa 76~~ (*paga na Etapa 76*).)
> Antes: 2026-10-02 (**Etapa 74** — a nota que dá entrada reserva o que chegou para quem esperava, na
> ordem da fila de separação; o status acompanha a reserva (setas novas); o estorno da entrada solta só o necessário;
> `/encerrar` e `/rejeitar-valor` passam a liberar reservas; `5462b68c`, `63e377e1`, `21f9306b`, `9af1691a`,
> `00a5ff18`, `6792c8e0`, Fase 5 `65d9bc8f`/`eaef9ed1`. A linha da tabela de regras sobre a aprovação por valor sem
> saldo **estava errada** desde a Etapa 73 — corrigida à vista. Continua 🟢; a inspeção que libera o retido ainda não
> reserva — C126, Etapa 75.)
> Antes: 2026-10-02 (**Etapa 73** — a aprovação automática passou a reservar como as outras duas
> portas; a linha "Reserva automática ao aprovar requisição" estava errada para ela e foi corrigida à vista;
> `6fc7122a`, Fase 5 `5ea57d03`/`851ef2cf`. Continua 🟢; falta reservar o que chega para quem esperava — C121, Etapa 74.)
> Antes: 2026-08-11 (auditoria spec×código)
> **Design da etapa:** `docs/superpowers/specs/2026-08-05-almoxarifado-etapa4-reservas-design.md`

> ⚠️ **Correção de uma afirmação errada que estava aqui.** Este arquivo dizia
> *"backend pronto"* e listava, em "o que já existe", *"consumo baixa reserva"*. **Não era
> verdade**: `reserva_id` era apenas uma coluna gravada na movimentação, sem nenhuma lógica
> atrás. Como `criarReserva` soma em `quantidade_reservada` e o disponível subtrai isso,
> reservar 10 unidades tornava as 10 indisponíveis para **todos, inclusive quem reservou** —
> não havia caminho de consumo. A Etapa 4 fechou isso (commit `0e37dea`).

## Objetivo

Reserva automática pós-aprovação, reserva manual, por projeto/OS/lote, com expiração, transferência entre projetos e efeito real no disponível.

## O que já existe

- Tabela `reservas_material_almoxarifado` (`schema.js:569`): material, quantidade, quantidade_utilizada, projeto_id, os_id, cliente_id, equipamento, submontagem, status.
- Rotas (`routes/almoxarifado/extended.js`) — 5, sob `/api/almoxarifado`:
  `GET /reservas` (filtros `status`/`material_id`/`projeto_id` + campo derivado `saldo`) ·
  `POST /reservas` (`reservar`) · `POST /reservas/:id/liberar` (`reservar`; **+ desde a Etapa 77, para reserva de
  requisição: ser quem pediu a requisição — enquanto ela se cancela — ou ter `liberar_reserva_requisicao`**, checado
  por `reservationService.assertPodeLiberarReserva`, `413dec88`/`a5245acc`) ·
  `PUT /reservas/:id/transferir` (`reservar_outra_os`; **reserva de requisição → 400 desde a Etapa 77**, `a5245acc`) ·
  `POST /reservas/processar-expiracao` (`configurar`).
- `quantidade_reservada` no material e no saldo por localização; mapa 2D exibe reservas.
- **Consumo contra reserva** (`0e37dea`): saída com `reserva_id` valida contra a própria reserva
  (não contra o disponível), reivindica a reserva em UPDATE condicional, baixa físico+reservado
  juntos e marca `CONSUMIDA` ao zerar. Sem transação no serviço → compensação explícita.
  > ⚠️ **Esta linha estava incompleta até a Etapa 77** — corrigida à vista, não apagada. Ela valia **também para reserva
  > de requisição**: qualquer saída da `POST /movimentacoes/v2` (SAIDA, SAIDA_PRODUCAO, PERDA, AJUSTE_NEGATIVO…) citando o
  > `reserva_id` de uma reserva de origem `REQUISICAO` a consumia, e a requisição seguia `TOTALMENTE_RESERVADA` com
  > entregue 0 — era a **C136**. Desde `4c7dc181` (+ `198f09f4`) o motor recusa com 400 *"A reserva ⟨id⟩ é da requisição
  > ⟨número⟩ — o material reservado para ela só sai pela entrega da requisição (tela Requisições), não por movimentação
  > avulsa"*; a exceção é a marca `requisicaoDaEntrega` no 4º argumento de `registrarMovimentacao`, passada só por
  > `requisitionService.entregarRequisicao` e conferida contra o `requisicao_id` da reserva. A reserva **manual** continua
  > consumível pela v2. **E o estorno não reativa a reserva** (medido na Fase 5 da 77): `cancelarMovimentacao` não tem
  > ramo de reserva para estorno de saída — o material volta ao disponível e a reserva fica `CONSUMIDA`.
- **Reserva na aprovação** (`6690c1a`): `requisitionService.reservarItensAprovacao`; status
  `PARCIALMENTE_RESERVADA`/`TOTALMENTE_RESERVADA` na máquina de estados. *(Etapa 95: reserva o disponível **menos a
  caixa sem reserva dos outros itens** do material — `9237af2c`; ver o item da Etapa 95 no checklist.)*
- `reservationService.js`: listagem com filtros, transferência, expiração e
  `liberarReservasDaRequisicao` (usada no cancelamento).
- Testes de serviço: reserva e transferência em `almoxarifado.test.js`.

## Checklist

### Backend
- [x] Reserva automática ao aprovar requisição (liga 04→07; status `PARCIALMENTE/TOTALMENTE_RESERVADA`) — `6690c1a`
  > ⚠️ **Esta linha estava errada até a Etapa 73** — corrigida à vista, não apagada. Valia para o `/aprovar` (Etapa 4) e o
  > `/aprovar-valor` (Task 6), **não** para a terceira porta: a **aprovação automática** (`tentarAprovacaoAutomatica`,
  > configuração `aprovacao_automatica`) gravava `APROVADO` com e sem saldo e **não reservava nada** (C122). Desde
  > `6fc7122a` as três portas passam pela mesma `requisitionService.prepararPosAprovacao`: reserva + status
  > (`*_RESERVADA` ou `AGUARDANDO_*`), com o gate de regras conferido antes de reservar. Fase 5 (`5ea57d03`, `851ef2cf`):
  > o perdedor de duas aprovações simultâneas pelo último saldo deixa de ficar `APROVADO` sem reserva (recalcula), a
  > falha no meio da reserva desfaz as próprias reservas (a automática fica `PENDENTE`, 201) e a reserva desconta o hold
  > ATIVO que o item já tem (idempotente). Não reserva o que **chega** para quem esperava — C121, Etapa 74.
- [x] **Reserva na chegada para quem esperava (Etapa 74, C121)** — base `5462b68c` (coluna
  `reservas_material_almoxarifado.recebimento_id`, setas novas na máquina, `requisitionService.compararPrioridade`),
  reserva `63e377e1` (`reservaChegadaService.reservarChegadaParaQuemEspera`, gancho nos dois `concluir*` do recebimento,
  antes do aviso da 70), e-mail `21f9306b`, estorno + `/encerrar` + `/rejeitar-valor` `9af1691a`, painel `00a5ff18`,
  integração `6792c8e0`, revisão do código `65d9bc8f` (estorno repetido/recusado não leva a reserva — recriação) e
  `eaef9ed1` (recusa diz quem segura o reservado). **Escopo:** só a **nota de compra** (processar e aprovar direto); a
  ordem é a da fila de separação; o teto é o que entrou livre desta nota; candidatas = `PODE_SEPARAR` (EM_SEPARACAO
  inclusa); puladas a de liberação por valor bloqueante e a de material de cliente sem o projeto do dono; o status só é
  recalculado (pela máquina) em quem ficou com reserva desta chamada. **Fica de fora:** ~~a inspeção que libera o retido
  (C126, Etapa 75)~~ (*paga na Etapa 75 — item abaixo*); entradas que não são nota; ~~recalcular status ao liberar à
  mão/expirar (C127)~~ (*paga na Etapa 76 — item abaixo*); backfill (B377).
- [x] **Reserva na liberação da inspeção e da não conformidade (Etapa 75, C126)** — miolo único com teto injetado e a
  retomada que não reconta o inspecionado `1b2a6959` (`distribuirParaQuemEspera`, `NOT EXISTS` na linha da inspeção —
  B390), a inspeção `f149977b` (`reservarLiberacaoParaQuemEspera` + gancho em `decidirInspecao`, só com aprovado > 0),
  a não conformidade `c4d9212c` (gancho em `decidirNaoConformidade`, só com efeito `LIBERADA`), o aviso ao solicitante
  `c8c089cb` (mesmo evento da 70, dedupe por documento), integração `82b7fd75`, revisão do código `655d75b8` (régua
  única `faltaDoItem` nos dois avisos — B393), `936179b2` (trava por material em processo — B394) e `18405a2e` (o aviso
  segue a regra do dono — B395). **Escopo:** duas portas — a decisão da inspeção (a parte aprovada) e a NC que aceita
  (`ACEITAR`/`ACEITAR_SOB_DESVIO`); teto = o que a decisão liberou, limitado ao disponível; a reserva leva o
  `recebimento_id` da nota (o estorno da entrada a solta pela B374); dono = quem decidiu, pelo sistema (QUALIDADE não tem
  `reservar`); best-effort — a decisão nunca cai por causa da reserva; respostas inalteradas. **Fica de fora:** o
  desbloqueio avulso e o estorno de bloqueio avulso (B383); a aprovação no mesmo instante da decisão inverte a fila
  (C131 — o `/aprovar` não passa pela trava) *(**resolvida na Etapa 91** — item abaixo)*; a trava vale para um processo
  só (C132, Postgres troca por trava no banco); backfill (B391).
- [x] **`/encerrar` e `/rejeitar-valor` liberam as reservas da requisição** — `9af1691a` (defeito anterior: terminavam a
  requisição com a reserva ATIVA presa; as do passado: A38 (1)).
- [x] **Liberar à mão ou a reserva vencer recalcula o status da requisição (Etapa 76, C127)** — base `4f51cdbd`
  (`reservaChegadaService.recalcularStatusSobTrava` — a régua `recalcularStatusDeReserva` da 74 sob a trava por material
  de **todos** os materiais da requisição, em ordem crescente — e `recalcularRequisicoesDasReservas`, que nunca lança),
  a rota `a3f3195f` (gancho em `POST /reservas/:id/liberar`, depois da liberação, best-effort), o job `66aa8e31` (gancho
  em `reservationService.processarExpiracao`, depois do lote, uma vez por requisição, só das que venceram; `require`
  lazy por causa do ciclo), integração `6d7c09cc`, revisão do código `eb642441` (o recálculo da chegada/liberação 74/75
  e o do estorno também passam pela trava — B398). **Escopo:** duas portas (liberar à mão, total ou parcial; vencer);
  liberar tudo → `APROVADO`, parte → `PARCIALMENTE_RESERVADA`; `EM_SEPARACAO`/`PARCIALMENTE_ATENDIDA` não mudam; nenhuma
  seta nova; respostas e cliente inalterados (B399). **Fica de fora:** redistribuir o liberado para quem esperava (B397 —
  C135); a saída genérica que consome reserva de requisição (C136) e o perfil `PRODUCAO` que libera reserva alheia (C137)
  — candidatos da Etapa 77 (*pagos na Etapa 77 — item abaixo*); a inversão inspeção × aprovar (C131 — custo medido,
  B403) *(⚠️ **Etapa 91 — a B403 dizia que consertar exigia a trava antes do movimento nas três portas que liberam e em
  todos os materiais nas três que aprovam, e a deixava "para depois" — para a migração de banco, segundo a letra D (75).
  O diagnóstico estava certo; o adiamento para o Postgres estava errado:** `FOR UPDATE` sozinho não conserta, porque a
  inversão é **entre** comandos (o movimento do motor, depois a distribuição), e o Postgres exigiria a mesma
  reestruturação. Feita na Etapa 91 com a trava em memória — **B419 substitui a B403**, B421 descarta esperar o
  Postgres; item abaixo)*; o passado (B404, A40); aviso ao solicitante que perdeu a reserva.
- [x] **A reserva de uma requisição só sai pela requisição (Etapa 77, C136 + C137)** — quem libera `413dec88` (ação
  `liberar_reserva_requisicao` = `[ADMINISTRADOR, ALMOXARIFE]` em `permissions.js`; `reservationService.assertPodeLiberarReserva`
  chamada pela rota antes de `stockService.liberarReserva`; 403 `{ error, acao }` **sem `perfil`** — B418; `GET /reservas` +
  `requisicao_numero`, `requisicao_solicitante_id`), a recusa no motor `4c7dc181` (leitura antes de qualquer escrita;
  marca `requisicaoDaEntrega` só pelo 4º argumento), a tela `db2e294c` (merge `bdeefda4`), a integração `6476f63d`, a
  revisão do código `a5245acc` (F1: o dono só libera enquanto `validarTransicao(status, 'CANCELADO').ok` — senão 403 com
  a mensagem da separação; F2: `transferirReserva` recusa origem `REQUISICAO` com 400; `GET /reservas` + `requisicao_status`)
  e `198f09f4` (RN-01 derivado de `TIPOS_SAIDA ∩ TIPOS_MOVIMENTO_ROTA`; a jornada 8 descola os ids), o fechamento
  `2201eb1f` (a tela esconde o Transferir em reserva de requisição). **Escopo:** reserva de origem `REQUISICAO` (inclui a
  da chegada/liberação 74/75); qualquer status da reserva recusa na v2 (B408); o dono é
  `requisicoes_almoxarifado.solicitante_id`, **não** `reservas.solicitante_id` (que nela é o aprovador). **Fica de fora:**
  a reserva manual alheia (B412 — C139); PERDA/AJUSTE_NEGATIVO consumindo reserva manual (limitação); a saída **sem**
  `reserva_id` em material com `permite_saldo_negativo` leva o reservado (limitação); tipos não-saída gravam `reserva_id`
  sem consumir (candidata); o GESTOR liberar reserva de requisição (B410); o cancelamento por
  `/api/requisicoes-material/:id/cancelar` não solta reserva (C141) *(paga na Etapa 91 — item abaixo)*; o passado (B414,
  A41); a C131 (Etapa 91) *(paga — item abaixo)*; tipos não-saída gravando `reserva_id` *(pago na Etapa 91 — D(77))*.
- [x] **A fila não se inverte mais com uma aprovação no meio de uma liberação (Etapa 91, C131 + C142 + C141 + D(77))**
  — o módulo da trava `8a72c801` (`services/almoxarifado/travaPorMaterial.js`, sem nenhum `require`, **um** `Map` só:
  `comLockDoMaterial` FIFO e não reentrante, `comLockDosMateriais` com `Number()`/`DISTINCT`/ordem crescente, `travado`;
  o `reservaChegadaService` passou a usá-lo — a fila da 75/76 e a das portas são a **mesma**, B422; as variantes
  `{ sobTrava, pendencia }` nos três nomes exportados e `novaPendencia`/`concluirPendencia`, B425; o teto da liberação
  passou a ser lido **sob** a trava — era lido fora); as três portas de aprovação `78933bef`
  (`requisitionService.comTravaDaRequisicao` em volta de `prepararPosAprovacao` + `UPDATE` guardado + `desfazerReservas`
  de quem perde; auditoria e resposta fora; na automática, falha da trava → `PENDENTE` 201); as três portas de liberação
  `e472f26c` (inspeção: do claim do item até a distribuição; NC que aceita: do claim da NC até a distribuição; nota: a
  trava de **todos** os materiais dela, inclusive os críticos — o que fecha a janela `ENTRADA_COMPRA` → `QUARENTENA`
  contra quem pega a trava, C142; recálculo da 76 e aviso da 75 **depois** de soltar, B423); integração rota × serviço
  `22e79982`; D(77) no motor `d24715c9`; C141 `6eedb920` (o cancelamento pelos outros módulos solta as reservas por
  `reservationService.liberarReservasDaRequisicao` e grava a trilha `CANCELAMENTO`, B426); integração cruzada `c53703c4`;
  revisão adversarial: o alerta de estoque mínimo sai da seção da trava e o SMTP ganha prazo `14cf6df7` (F3, B429 — com o
  SMTP de 3 s um `/aprovar` concorrente esperava 3032 ms; depois, 27 ms), a prova de que a seção segura todos os
  materiais da requisição `2d6987a7` + `723c58fd` (F1, B431 — `materiaisForaDaSecao` em `reservarItensAprovacao`; senão
  409 `TRAVA_INCOMPLETA` *"A requisição ganhou itens enquanto era aprovada (ainda está sendo gravada); tente aprovar de
  novo."*, refeito até 3 vezes), testes que matam as cinco mutações sobreviventes `d98b73c9` (B433) e o comentário
  corrigido `455eda9b`. Achado ao medir a T1 (**C151**, pago em `78933bef`): sem a trava, dois `/aprovar` simultâneos da
  mesma requisição com saldo terminavam **8/8 em `AGUARDANDO_ESTOQUE` sem reserva** e com o saldo livre (quem reservou
  perdia o `UPDATE` guardado para quem recalculou e desfazia a própria reserva); com a trava, 8/8
  `TOTALMENTE_RESERVADA`. ⚠️ **O plano da etapa estava errado num ponto que esta spec repetiria:** *"ler os materiais da
  requisição antes de pegar a trava é estável"* — **estava errado**: vale para **troca** de material, não para item
  **novo** (a requisição nasce `PENDENTE` antes dos itens); o certo é a prova em quem reserva (F1, acima). **Escopo:** as
  seis portas acima, um processo Node. Respostas de todas as rotas inalteradas (RN-09). **Fica de fora (com o porquê):**
  a reserva manual alheia (**C139**, B428 — regra sem dado de uso); a janela da QUARENTENA contra quem **não** pega a
  trava — saída avulsa, reserva manual, separação (**C145**, B430 — as três formas de fechar mexem no motor ou abrem
  portas novas na trava) *(a separação passou a pegar a trava por material na Etapa 95 — B476, `f8edb54a` — e a entrega
  também, `582844e8`; ~~a saída avulsa e a reserva manual continuam fora~~ — desde a Etapa 97 (`65dc74b2`, B494)
  `registrarMovimentacao` e `criarReserva` pegam a trava do material quando chamados fora de uma seção que o segura;
  a janela da C145 contra elas **não foi re-medida** na 97)*; o reenvio que duplica a requisição com aprovação automática (**C147**, B432 — precisa de chave
  de idempotência do cliente); a tela dos outros módulos oferece **Cancelar** em status reservados que a rota recusa
  (**C149** — contrato da outra porta, B426; **Etapa 92**) *(paga na Etapa 92 — item abaixo)*; mais de um processo (**C132** — premissa escrita no
  módulo); estorno × aprovação com a forma da C131 (`liberarParaEstorno` fora de trava — candidata, D (91)); o `UPDATE`
  da separação para `EM_SEPARACAO` sem guarda de status, que pode ressuscitar requisição cancelada (anterior à etapa —
  candidata, D (91)) *(paga na Etapa 92 — item abaixo)*; trava sem prazo de aquisição (C150, D (91)).
- [x] **O cancelamento pelos outros módulos solta a reserva nos seis status da tela, sem passar por cima da separação
  (Etapa 92, C149 + C148 + C153)** — `dd7e84a7` (a rota aceita `CANCELAVEIS_OUTROS_MODULOS`, *compare-and-set* contra o
  status lido + uma nova tentativa; liberação por `reservationService.liberarReservasDaRequisicao` e trilha como na 91,
  agora com o status que o `UPDATE` trocou — B434/B435); `0187982e` (o cancelamento do almoxarifado com o mesmo
  *compare-and-set* — B437); `6a0b529c` (a separação reivindica antes de gravar: a reserva solta pelo cancelamento não
  fica mais com material separado sem dono — B436); `a4237edb` + Fase 5 `9f79c7ca` (`desfazerReservas` lê o status da
  reserva **dentro** do `try`; já não `ATIVA` → `console.info` *"[almoxarifado-aprovar] Reserva ⟨id⟩ ja estava ⟨status⟩ —
  nada a desfazer"*; leitura que falha segue para o `liberarReserva` — B438); integração `3f84ecaa` (jornada A: o
  recálculo **real** da 76 troca `TOTALMENTE → PARCIALMENTE` no instante do cancelamento, que relê e vence com a trilha
  certa; jornada C: a distribuição da 74 × o cancelamento de uma `AGUARDANDO_ESTOQUE` — a RN-09 da 74 desfaz a reserva
  nascida para a cancelada, e o controle que desliga a releitura a deixa `ATIVA` presa; jornada D: o solto não vai para
  quem espera — RN-08, B441). **Decisão registrada:** o cancelamento **não** pega a trava por material — soltar só aumenta
  o livre; a regra do CLAUDE.md dizia "ponha saldo no disponível **ou** o leia" e pela letra o pegaria; foi apertada para
  "**e distribua**" (`7e59853d`, B441). **Fica de fora:** redistribuir o solto (B441); o W1 numa janela de um instante
  (B438); C139, C145, C147, C150, C132 como na 91.
- [x] **A reserva não fica presa nem é consumida duas vezes quando dois gestos coincidem na mesma requisição (Etapa 93,
  C156 + C157 + C158)** — `fa4ae85c` (trava por requisição em separar, entregar e excluir: a segunda entrega espera e
  consome o que sobrou da reserva, a segunda exclusão vê `ativo=0` → 404 e não libera nem estorna de novo — B443);
  `034076ff` + `03c147cb` (a liberação na trava e conferindo o status e a marca de rodada: a 3c, que liberava o crítico
  sem conferência e deixava a reserva `ATIVA` presa em `PRONTA_PARA_RETIRADA`, vira rodada recusada com 400 S1, ou —
  fora da trava — liberação recusada pela barreira — B445); `8e0d7509` (o item da entrega gravado relativo: `SET
  quantidade_entregue = COALESCE(quantidade_entregue, quantidade_atendida, 0) + ?` — M4); integração `9307a2cc` (jornadas
  A e B até reserva `CONSUMIDA` e A44 vazia). Fase 5: `588c9862` (a exclusão confere só `ativo` — B452; a liberação das
  reservas e a trilha só depois do `UPDATE` que venceu); `92d995a0` (RN-08 (c'') separa 2 e afirma separado 4).
  **Fica de fora:** prazo para pegar a trava (como a C150); C139, C145, C147, C150, C132 (premissa de um processo — com
  mais de um vira `SELECT … FOR UPDATE` na linha da requisição).
- [x] **A reserva não fica mais solta com material separado na caixa, nem é refeita para a cancelada (Etapa 94, C163 +
  C164 + B461)** — `a758d39d` (a alçada de valor só vale sem nada separado nem entregue — B453: a requisição com caixa
  não vai mais a *Aguardando aprovação de valor*, de onde `/rejeitar-valor` ou o cancelamento liberavam a reserva com o
  material separado, e `/aprovar-valor` devolvia `*_RESERVADA` com material entregue); `7b66807f` (a gravação da alçada
  confere o status lido — B456: separar × cancelar deixava a cancelada, já com a reserva `LIBERADA`, em *Aguardando
  aprovação de valor*, e o `/aprovar-valor` depois **reservava de novo**; agora 409 V1, final `CANCELADO` e
  `/aprovar-valor` → 400, nenhuma reserva nova); `19e294fc` (`reservaChegadaService.bloqueadaPorValor` usa o mesmo
  predicado `alcadaDeValorAindaVale` — B461: a `EM_SEPARACAO` com material na caixa e o valor acima do limite ganha a
  reserva da nota, antes era pulada embora a porta a deixe separar; sem caixa a alçada ainda vale e a chegada continua
  pulando — `[94 RN-05] (e)` com o controle); integração `79a766e9` (jornadas A–G; a A até a reserva `CONSUMIDA`, a E até
  `CANCELADO` com o `/aprovar-valor` recusado; A45 e A43 (a) vazias). **Fica de fora:** guarda em reprovar/cancelar para o legado que o desvio já deixou com caixa (a **A45**
  o acha e diz o que fazer com cada linha); os cancelamentos na trava por requisição (B450).
- [x] **A aprovação não reserva a caixa sem reserva de outra requisição (Etapa 95, M3 da Fase 0)** — `9237af2c` (B469,
  corrigida na Fase 2): nas três portas (`/aprovar`, `/aprovar-valor`, a automática), `aReservar = min(falta, max(0,
  disponível − já reservado − caixa sem reserva dos outros itens))`; a própria caixa do item **não** desconta (a reserva
  nova a cobre — descontá-la reservava de menos, P5b). Antes: R1 com 4 na caixa sem reserva (físico 4), R2 aprovada
  depois reservava os 4 e R1 ficava presa (entregar → 400 *"Máximo: 0"*); agora R2 não reserva nada, e com físico 6 a
  mesma R2 reserva 2. Fase 5 `6e0fae83`: a reserva arredondada a 1e-6 (físico 0,3 com 0,1 na caixa de outra, pede 0,2 →
  reservava 0,19999… e ficava *Parcialmente Reservada*; agora 0,2 e *Totalmente Reservada*). Idempotência da 73, desfazer
  na falha e a trava por material da 91 inalterados; a separação (B476) e a entrega (`582844e8`) passam a pegar a mesma
  trava por material — separação × aprovação do mesmo material uma depois da outra (`[95 T4 I6]`). **Fica de fora
  (declarado):** `calcularStatusPosAprovacao` ainda lê o disponível do motor — com a caixa de outra ocupando o físico a
  aprovada pode ficar *Aprovado* sem reserva e a fila a mostra *Aguardando saldo* (**C172**, cosmético; o teste garante
  que não é *Reservada*); a chegada, a liberação, o estorno (74/75) e o recálculo (76) **não mudam** — dão primeiro a quem
  já tem caixa sem reserva, decisão da 75 (**C173**, B475; quem espera perde a garantia, não o separável); o motor não
  conhece caixa — uma saída avulsa ainda leva o físico da caixa sem reserva (B466 iv) *(resolvido na Etapa 97 — item
abaixo)*. Consulta **A46** (b) acha a
  aprovação que reservou a caixa de outra no legado.
- [x] **A reserva com quantidade decimal (Etapa 96, C176/C179)** — `82836975` (o disponível arredondado destrava a
  reserva manual e a aprovação no legado), `8bb43f60` (`criarReserva`/`liberarReserva` e as linhas da reserva gravam por
  `Q.qtdSql`; claim com folga; *"Saldo disponível insuficiente: ⟨n⟩"* com o número arredondado), `f26e53db` (a reserva
  da requisição consumida na entrega fracionada), `2adcd51c` (Fase 5, R2). **Antes:** três reservas 0,7 + 0,2 + 0,1
  deixavam `quantidade_reservada = 0.9999999999999999` e um livre fantasma de 1,1e-16; no legado torto a aprovação de 1
  ficava *Aprovado* sem reserva (o `6e0fae83` da 95 tinha trocado *Parcialmente Reservada* com 0,9999… por nenhuma
  reserva — piorou a garantia, não o gesto: a entrega já ficava presa antes, C179). **Agora:** reservado 1; aprovação →
  *Totalmente Reservada* com reserva 1; reserva 0,200001 com 0,2 → 400 *"Saldo disponível insuficiente: 0.2"*; reserva
  que arredonda a 0 → 400 *"Quantidade da reserva deve ser maior que zero"*. **R2 (regressão da própria 96, Fase 5):**
  três reservas legadas de 1/3 contra o reservado 1 — cada liberação subtraía 0,333333 e o reservado terminava em
  0,000001 sem reserva `ATIVA` (a `SAIDA` de 1 recusada com *"Disponível: 0.999999"*); agora `RESERVADA_MENOS_SQL` zera o
  que sobra abaixo de 0,0001 quando o material não tem mais reserva `ATIVA`. Descartados: subtrair o saldo cru da reserva
  (fecha em 0,000001 do mesmo jeito) e zerar sem limite (o hold de `criarReserva` sobe o reservado antes do `INSERT`, sem
  transação — uma liberação concorrente apagaria o hold inteiro; com o limite, no máximo um hold < 0,0001). **Fica de
  fora:** o legado no meio exato (0,0010995) — a reserva de 0,0011 continua impossível de consumir pela `SAIDA` com
  `reserva_id` (como antes); o script de normalização cura.
- [x] **A reserva manual não toma a caixa sem reserva de uma requisição (Etapa 97, B466 iv)** — `65dc74b2` (B491, B492,
  B494): `criarReserva` **sem** `opcoes.requisicao_id` (a reserva manual, `POST /reservas`) segura pelo livre de caixa
  (disponível − caixa sem reserva das requisições) e recusa 400 *"Saldo disponível insuficiente: ⟨n⟩"* + o sufixo que
  nomeia a requisição (M3); **com** `requisicao_id` (aprovação, chegada, recriação no estorno) fica na régua de hoje —
  a caixa delas já é a conta da 95 (B469, B475). `criarReserva` passou a rodar sob a trava do material. Antes: com 4 na
  caixa sem reserva de A (físico 4), `POST /reservas` 4 → 201 e A ficava presa em *"Máximo: 0"*. Ver a seção "Etapa 97"
  no fim.
- [ ] Reserva por lote específico / número de série — **fora da Etapa 4**. Atualização (2026-08-11): a dependência de **lote** caiu — a feature 10 (lotes) foi entregue na Etapa 6 (2026-08-09/10), então reserva por lote ficou implementável; número de série continua dependendo da 6b
- [x] Data de necessidade na reserva (`data_necessidade`) — `6690c1a`. **Prioridade** ficou fora: sem demanda concreta, `data_necessidade` cobre o ordenamento útil
- [x] Expiração automática (`POST /reservas/processar-expiracao` + config `reserva_dias_validade`) — `6690c1a`. **Opt-in**: sem a config e sem `expira_em` explícito a reserva não expira, senão as reservas manuais existentes começariam a ser liberadas sozinhas. Alerta por e-mail fica com a feature 20
- [x] Transferência de reserva entre projetos (`PUT /reservas/:id/transferir`, `reservar_outra_os`) — `6690c1a`. **Só reserva manual desde a Etapa 77** (`a5245acc`): reserva de requisição → 400 *"A reserva ⟨id⟩ é da requisição ⟨número⟩ e não pode ser transferida para outra OS ou projeto"*; a tela não mostra o botão nessas linhas (`2201eb1f`)
- [x] Bloqueio de consumo por outro projeto — consequência do consumo contra reserva, com teste explícito — `0e37dea`
- [x] Consulta "quem reservou" (histórico por material) — `43cd367`. A tela filtra por material com status "Todos", mostrando solicitante, destino e o consumido de cada reserva; o extrato do material traz as ativas
- [x] Reserva parcial com registro do atendido (`quantidade_utilizada`) — `0e37dea`

### Frontend
- [x] **Tela de reservas** (`ReservasAlmoxarifado.js`, rota `/almoxarifado/reservas`, menu "Reservas") — `43cd367`. Lista com filtros de status/material/projeto, criação, liberação total ou parcial com motivo, transferência entre projetos/OS e o botão do job de expiração (só `configurar`). Testes: `client/src/components/almoxarifado/ReservasAlmoxarifado.test.js` (10 casos na Etapa 4; **22** depois da Etapa 77 — RN-10, F1 e o Transferir ausente em reserva de requisição, `db2e294c`/`a5245acc`/`2201eb1f`)
- [x] Indicador de reservas no detalhe do material (`ExtratoMaterialModal`) — `43cd367`. A tabela de reservas ativas passou a mostrar saldo, origem (REQ #id ou MANUAL) e os prazos, além de quem reservou e o vínculo que já tinha
- ⚠️ **Ressalva (auditoria de 2026-08-11) — a Etapa 4 constava completa com um buraco de front na tela vizinha.** O item de tela desta spec cobria a tela de **reservas**, que estava ok; mas os status `PARCIALMENTE/TOTALMENTE_RESERVADA` que esta feature introduziu **não existiam na tela de requisições**: `RequisicoesList.js` mostrava o badge cru, o filtro não tinha as opções e os botões "Iniciar Separação"/"Cancelar Requisição" ficavam invisíveis nesses status; `AlmoxPageHeader.js` caía no fallback "Criar" do stepper. Corrigido em `92fe236`, com teste novo `client/src/components/almoxarifado/RequisicoesList.test.js` (badge, filtro, stepper, botões; controle positivo rodado)

### Decisões da tela (não mexer sem ler)

Três coisas que parecem detalhe e não são — cada uma faz a tela **mentir sobre saldo**:

1. **Mostra `saldo` (quantidade − utilizada), não `quantidade`.** Reserva consumida pela metade
   é o caso normal desde que a entrega passou a baixar contra a reserva.
2. **O disponível vem de `GET /almoxarifado/estoque`, não de `/materiais`.** Só o primeiro traz
   `quantidade_disponivel` calculado pelo servidor; `/materiais` devolve o **físico**. Oferecer
   físico como disponível numa tela de reserva convida a reservar saldo já reservado. Não
   recalcular a fórmula no front — seria uma segunda fonte de verdade.
3. **Transferir envia os quatro campos de dono sempre, inclusive vazios.** O servidor trata
   `undefined` como "manter" e `''` como "limpar" (`transferirReserva`, CAMPOS_DONO). Enviar só
   o preenchido faz trocar de projeto para OS **manter o projeto antigo junto**.

As três têm teste; as três foram validadas por mutação (controle positivo).

### Pendências desta feature — RESOLVIDAS (`ad0c831`)

Eram a mesma classe: rota que alterava a requisição sem passar pelo hold. As duas foram
fechadas na Task 6; ficam registradas porque explicam decisões do código atual.

- [x] **A lane `/aprovar-valor` agora reserva.** O serviço é `requisitionValueApprovalService.js`
  (esta spec já disse `valueApprovalService.js`, que **não existe** — corrigido em `7ab91e3`).
  `aprovarValor` continua gravando `APROVADO`; a reserva acontece **depois** dele, na rota, e
  sobrescreve o status para `PARCIALMENTE/TOTALMENTE_RESERVADA`. Depois e não dentro porque a
  segregação e a validação de status vivem no serviço, e não faz sentido segurar saldo de uma
  aprovação que vai ser recusada. Sem nada a reservar, o `APROVADO` permanece.
- [x] **Excluir requisição libera as reservas.** `excluirRequisicao` (soft delete
  `ativo=0, status='CANCELADO'`) passou a chamar `reservationService.liberarReservasDaRequisicao`,
  que agora tem dois chamadores — antes só o `/cancelar`. Best-effort: falha ao liberar não
  desfaz a exclusão. A justificativa da exclusão vira o motivo da liberação.

A máquina de estados ganhou `PARCIALMENTE/TOTALMENTE_RESERVADA` como destinos de
`AGUARDANDO_APROVACAO_VALOR` — sem essas setas o hold nasceria e o status seria recusado.

## Regras essenciais + testes de API exigidos

Todos em `server/tests/api/`, rodam com `npm run test:api`. *(Esta linha dizia "**51 casos** em 5 arquivos" — a contagem da Etapa 4, que envelheceu a cada etapa; saiu daqui. Os três arquivos da Etapa 77, medidos no fechamento: `reservaLiberarSoQuemPode` 22, `reservaRequisicaoSoPelaEntrega` 17, `reservaRequisicaoPortaIntegracao` 12.)*
Os nomes abaixo são os reais — copiáveis para localizar o caso.

| Regra | Arquivo · teste |
|-------|-----------------|
| Reservar acima do disponível falha | `reservaConsumo` · *reservar acima do disponível → erro* |
| Reserva reduz o disponível imediatamente, sem tocar no físico | `reservaConsumo` · *após reservar, disponível cai e o físico permanece* |
| Saída de outro projeto não consome reserva alheia | `reservaConsumo` · *saída SEM reserva_id não consome reserva de terceiro* |
| Saída **com** `reserva_id` consome a própria reserva e não é barrada pelo disponível | `reservaConsumo` · *saída COM reserva_id consome a reserva e NÃO é barrada pelo disponível* |
| Consumo acima do saldo da reserva falha sem efeito colateral | `reservaConsumo` · *consumir mais que o saldo da reserva → 400 e nada muda* |
| Reserva totalmente consumida vira CONSUMIDA | `reservaConsumo` · *reserva totalmente consumida vira CONSUMIDA e libera o reservado* |
| Consumo deixa rastro (`reserva_id` na movimentação) | `reservaConsumo` · *a movimentação de consumo fica registrada com o reserva_id (rastro)* |
| Liberação devolve ao disponível e registra quem/quando/por quê | `reservaConsumo` · *liberar reserva devolve ao disponível* · `reservaTransferenciaExpiracao` · *liberar grava liberado_por, liberado_em e motivo_liberacao* |
| Aprovação de requisição reserva automaticamente | `requisicaoReservaAutomatica` · *[aprovar] saldo total em todos os itens -> TOTALMENTE_RESERVADA com uma reserva por item* |
| Aprovação com saldo parcial reserva só o disponível *(Etapa 95: o disponível menos a caixa sem reserva dos outros itens — ver a linha "Etapa 95")* | `requisicaoReservaAutomatica` · *[aprovar] saldo parcial -> PARCIALMENTE_RESERVADA e reserva só do disponível* |
| Sem saldo nenhum, segue para AGUARDANDO_ESTOQUE/COMPRA (não regride) | `requisicaoReservaAutomatica` · *[aprovar] nenhum item com saldo -> AGUARDANDO_ESTOQUE e nenhuma reserva (regressão)* |
| Entrega consome a reserva da própria requisição, debitando uma vez só | `requisicaoReservaAutomatica` · *[entregar] consome a reserva da requisição: CONSUMIDA e disponível debitado UMA vez* |
| Entrega acima do reservado divide a saída (reserva + excedente) | `requisicaoReservaAutomatica` · *[entregar] quantidade acima da reserva: consome a reserva + o excedente sem reserva* |
| Transferência muda dono sem mover saldo; exige `reservar_outra_os` | `reservaTransferenciaExpiracao` · *transferir muda o dono da reserva e NÃO move saldo nenhum* · *transferir exige reservar_outra_os: perfil sem a permissão → 403 e nada muda* |
| Expiração libera vencidas, marca EXPIRADA e devolve ao disponível | `reservaTransferenciaExpiracao` · *expiração libera só as vencidas, marca EXPIRADA e devolve ao disponível* |
| Expiração é **opt-in** (sem config e sem `expira_em`, não expira) | `reservaCicloIntegracao` · *sem config e sem valor explícito, a reserva NÃO ganha expira_em (opt-in)* |
| Cancelar requisição libera as reservas dela | `reservaCicloIntegracao` · *cancelar requisição libera as reservas dela e devolve ao disponível* |
| Cancelar não mexe em reserva manual de terceiro | `reservaCicloIntegracao` · *cancelar NÃO mexe em reserva manual de outro dono do mesmo material* |
| Idempotência: liberar/consumir reserva já finalizada → 400 | `reservaConsumo` · *consumir reserva já CONSUMIDA → 400* · `reservaTransferenciaExpiracao` · *liberar reserva já liberada → 400 (idempotência)* · *expiração é idempotente: rodar de novo não libera nem desconta duas vezes* |
| Aprovação **por valor** também reserva | `reservaPontasFaltantes` · *[aprovar-valor] com saldo total reserva os itens e derruba o disponível* |
| ~~Aprovação por valor sem saldo continua APROVADO (regressão)~~ — **esta linha estava errada desde a Etapa 73** (corrigida à vista, não apagada): o teste foi renomeado e a regra mudou (B359). O certo: **aprovação por valor sem saldo vai a AGUARDANDO_ESTOQUE/COMPRA e não cria reserva** | `reservaPontasFaltantes` · *[aprovar-valor] sem saldo nenhum vai a AGUARDANDO_ESTOQUE e não cria reserva (Etapa 73; era APROVADO)* |
| **Etapa 74** — a nota reserva o que chegou livre para quem esperava (`recebimento_id`, origem REQUISICAO, dono = quem processou); status `*_RESERVADA` | `recebimentoReservaChegada` · *[RN-01] nota de 4 pelas seis portas: UMA reserva ATIVA de 4 para o item de R1…* |
| A ordem é a da fila de separação (urgência → necessidade → mais antiga) | `recebimentoReservaChegada` · *[RN-02] R1 NORMAL (6, antes) e R2 URGENTE (3, depois)…* · *[RN-02] mesma urgencia…* |
| Retido para inspeção não se reserva; só o que **esta** nota trouxe livre | `recebimentoReservaChegada` · *[RN-03]…* · *[RN-04] so o que ESTA nota trouxe…* · *[RN-04] saldo livre previo…* |
| A aprovação automática criada depois não toma | `recebimentoReservaChegada` · *[RN-05] aprovacao automatica ligada…* |
| O status acompanha pela máquina; EM_SEPARACAO ganha sem mudar status; terminais não ganham | `recebimentoReservaChegada` · *[RN-06]…* (três cenários) |
| Pulada: liberação por valor bloqueante (*Etapa 94: só enquanto a alçada de valor ainda vale — com material na caixa não pula, B461*); material de cliente sem o projeto do dono | `recebimentoReservaChegada` · *[Fase 2] candidata com avaliacao de valor…* · *[RN-14 revista] material de cliente…* · `alcadaValorDepoisDaSeparacao` · *[94 RN-05] (e) chegada…* |
| Idempotente; corrida no meio desfaz o excesso; cancelada no meio desfeita | `recebimentoReservaChegada` · *[RN-08]…* (três) · *[Fase 2] corrida no meio…* · *[RN-09] cancelada entre a leitura e a reserva…* |
| O estorno da entrada solta só o necessário, da última na ordem, e só de quem não separou | `recebimentoReservaChegadaEstorno` · *[RN-11]…* · *[RN-11, Fase 2]…* |
| O estorno que não acontece não leva a reserva (repetido, lote, falha depois, corrida) | `recebimentoReservaChegadaEstorno` · *[Fase 5]…* (quatro) |
| A recusa do estorno diz quem segura o material reservado | `recebimentoReservaChegadaEstorno` · *[Fase 5] recusa por material RESERVADO (nao consumido) diz quem segura…* |
| `/encerrar` e `/rejeitar-valor` liberam as reservas | `recebimentoReservaChegadaEstorno` · *[Fase 2] /encerrar…* · *[Fase 2] /rejeitar-valor…* |
| Ponta a ponta | `recebimentoReservaChegadaIntegracao` (11 cenários, pelas rotas) |
| **Etapa 75** — a inspeção que aprova reserva o aprovado para quem esperava, na ordem da fila (resposta inalterada) | `inspecaoReservaLiberacao` · *[RN-01] quem esperava fica com o que a inspecao aprovou…* · *[RN-02] R1 NORMAL (6, antes) e R2 URGENTE (3, depois)…* |
| Só o que esta decisão liberou — nunca o reprovado nem saldo alheio | `inspecaoReservaLiberacao` · *[RN-03]…* (três: 3/1, entrada manual 1/3, reprovação total) |
| A NC que aceita reserva; as outras decisões e o `SEM_BLOQUEIO` não | `ncReservaLiberacao` · *[RN-04]…* |
| Best-effort; uma vez por decisão; a Qualidade reserva pelo sistema | `inspecaoReservaLiberacao` · *[RN-06]…* · *[RN-07]…* · *[RN-08]…* · `ncReservaLiberacao` · *[RN-06]…* · *[RN-07]…* |
| O desbloqueio avulso não reserva (declarado) | `inspecaoReservaLiberacao` · *[RN-11] desbloqueio avulso do reprovado NAO reserva…* |
| A retomada da nota não reconta o item inspecionado (B390) | `reservaLiberacaoBase` · *[RN-07/D8]…* (serviço e rota) |
| O e-mail da liberação diz a verdade (L1/L0, dedupe por documento, toggle) | `inspecaoReservaLiberacaoAviso` · *[RN-09]…* (oito) · *[Fase 2] resultado PARCIAL…* |
| Régua única do "quanto falta" nos dois e-mails (B393) | `reservaLiberacaoRevisaoFase5` · *[regua 75]…* · *[regua 74]…* · *[regua = miolo]…* |
| Duas liberações (ou duas notas) do mesmo material ao mesmo tempo não zeram a fila (B394) | `reservaLiberacaoRevisaoFase5` · corridas 75 e 74 (5 rodadas) · *[corrida] o lock solta quando a distribuicao LANCA…* |
| O e-mail segue a regra do dono (B395) | `reservaLiberacaoRevisaoFase5` · *[dono 75]…* · *[dono 74]…* |
| Ponta a ponta (perfis reais: a Qualidade decide) | `inspecaoReservaLiberacaoIntegracao` (13 cenários, pelas rotas) |
| **Etapa 76** — liberar à mão tudo → `APROVADO`; parte → `PARCIALMENTE_RESERVADA`; resposta inalterada | `reservaLiberarRecalculaStatus` · *[RN-01]…* · *[RN-02]…* (três) |
| A reserva vencida recalcula, uma vez por requisição, depois do lote; a que falhou não é recalculada | `reservaExpiracaoRecalculaStatus` · *[RN-03]…* (quatro) |
| Fora do conjunto não muda (EM_SEPARACAO, PARCIALMENTE_ATENDIDA); reserva manual não toca requisição | `reservaLiberarRecalculaStatus` · *[RN-04]…* (três) · `reservaExpiracaoRecalculaStatus` · *[RN-04]…* (três) |
| Best-effort: o recálculo nunca derruba a liberação nem o job | `reservaLiberarRecalculaStatus` · *[RN-05]…* · `reservaExpiracaoRecalculaStatus` · *[RN-05]…* · `reservaRecalculoBase` · *(e)…* |
| O recálculo roda sob a trava (corrida com a nota do mesmo material; dois materiais; dois itens do mesmo material não travam) | `reservaRecalculoBase` · *(f)…* · *(g)…* · *(i)…* · `reservaLiberarRecalculaStatus` · *[RN-07]…* |
| O recálculo da chegada/liberação e do estorno também sob a trava (B398) | `reservaRecalculoRevisaoFase5` · *(a)…* · *(b)…* · *(c)…* |
| Perfil inalterado (QUALIDADE não libera; job só ADMINISTRADOR); ~~transferir não recalcula (declarado)~~ — desde a Etapa 77 a transferência de reserva de requisição é **400** (o RN-08 foi editado, com o porquê) | `reservaLiberarRecalculaStatus` · *[RN-06]…* · *RN-08 transferir reserva de requisicao: 400 desde a Etapa 77 (F2)…* · `reservaExpiracaoRecalculaStatus` · *[RN-06]…* |
| Ponta a ponta (liberar, nota, vencer, separar, entregar — perfis reais) | `reservaRecalculoIntegracao` (7 cenários, pelas rotas) |
| **Etapa 77** — a v2 com o `reserva_id` de uma reserva de requisição: 400 M1 e nada mudou, em todo tipo de saída da v2 e no parcial; a manual pela v2 consome | `reservaRequisicaoSoPelaEntrega` · *[RN-01] v2 ⟨tipo⟩ com o reserva_id da requisicao: 400 M1, nada mudou* · *[RN-01] v2 SAIDA parcial…* · *[RN-01] metade positiva: reserva MANUAL pela v2 -> 201 CONSUMIDA…* |
| A entrega da própria requisição continua consumindo (e divide com o excedente) | `reservaRequisicaoSoPelaEntrega` · *[RN-02] entrega pela rota (ALMOXARIFE)…* · *[RN-02] entrega maior que a reserva…* |
| A marca é do 4º argumento e da requisição certa; o `params` não abre | `reservaRequisicaoSoPelaEntrega` · *[RN-03] (a)…* a *(d)…* |
| Precedência: inexistente / outro material → a mensagem de hoje; já LIBERADA → M1 | `reservaRequisicaoSoPelaEntrega` · *[RN-04]…* (três) |
| Quem libera reserva de requisição: quem pediu (sem perfil, parte), ALMOXARIFE, ADMINISTRADOR de perfil e admin de sistema | `reservaLiberarSoQuemPode` · *[RN-05] (a)…* a *(e)…* |
| A lista negativa: sem perfil, PRODUCAO e ENGENHARIA que não pediram → 403 M2; GESTOR/COMPRAS/CONSULTA/QUALIDADE → 403 `reservar`; o mapa; o aprovador não é o dono; permissão antes do estado | `reservaLiberarSoQuemPode` · *[RN-06] (a)…* a *(g)…* |
| O dono só libera enquanto a requisição se cancela (F1); almoxarife/administrador ainda liberam; não-dono continua M2 | `reservaLiberarSoQuemPode` · *[F1] o dono (sem a acao) com a requisicao ⟨estado⟩: 403 M3…* · *[F1] metade positiva…* · *[F1] nao-dono…* |
| Reserva de requisição não se transfere; a manual sim (F2) | `reservaLiberarSoQuemPode` · *[F2] GESTOR transferindo a reserva da requisicao…: 400, nada muda* · *[F2] metade positiva…* |
| A reserva manual não mudou; o job de expiração vence reserva de requisição como antes | `reservaLiberarSoQuemPode` · *[RN-07]…* (duas) |
| `GET /reservas` diz número e solicitante da requisição; `minhas-permissoes` traz a ação nova | `reservaLiberarSoQuemPode` · *[RN-08]…* · *[RN-09]…* |
| Ponta a ponta (v2 recusada, liberar por perfil, dono libera parte, entrega consome, reserva da chegada — perfis reais) | `reservaRequisicaoPortaIntegracao` (12 cenários, pelas rotas) |
| **Etapa 91** — a trava por material: FIFO, ordem crescente sem repetir, exceção solta, **mesmo `Map`** do recálculo, teto lido sob a trava, guarda L1, `concluirPendencia` nunca lança | `travaPorMaterial` · *(1)…* a *(7b)…* |
| As três portas de aprovação esperam a trava de **todos** os materiais e leem o saldo dentro dela; o `UPDATE` guardado fica dentro; dois `/aprovar` simultâneos → um 200, um 400, uma reserva (C151) | `aprovacaoEsperaTrava` · *[91 RN-05 (a)]…* a *(g)…* · *[91 costura]…* · *[91 Fase 2 achado 2]…* |
| Inspeção, NC que aceita e nota × `/aprovar`, nos três encaixes (concorrente nas duas ordens e na janela do motor): R1 (antiga) leva os 4, R3 0 (C131) | `filaLiberacaoAprovacaoCorrida` · *[91 RN-01/02/03] … × /aprovar (⟨modo⟩)…* |
| Janela da QUARENTENA: a aprovação no meio não reserva o retido; disponível nunca negativo (C142) | `filaLiberacaoAprovacaoCorrida` · *[91 RN-04] janela da QUARENTENA…* |
| Sem corrida nada muda (inclusive o salto sequencial declarado); sem deadlock; exceção solta; recálculo depois da seção; respostas inalteradas | `filaLiberacaoAprovacaoCorrida` · *[91 RN-06 (a)/(b)]…* · *[91 RN-07 (a)/(b)/(c)/(e)]…* · *[91 RN-08]…* · *[91 RN-09]…* · *[91 L1]…* |
| `reserva_id` só numa saída: 400 M1 pela v2, `/transferencias` e serviço; `RESERVA`/`LIBERACAO_RESERVA` isentos; precedência | `reservaIdSoEmSaida` · *[91 RN-11]…* |
| O cancelamento pelos outros módulos solta as reservas e grava a trilha (C141); recusas de hoje inalteradas | `requisicaoCancelarOutrosModulosReserva` · *[91 RN-10]…* |
| **Etapa 92** — os seis status pelos outros módulos, só quem pediu (o administrador não), o status que muda no meio (*compare-and-set*, teto de uma nova tentativa) | `requisicaoCancelarOutrosModulosReserva` · *[92 RN-01] (a)…(d), (c')…* · *[92 RN-02] (a)…(c)…* |
| A separação não ressuscita a cancelada; o cancelamento não sobrescreve a separação; a falha depois de reivindicar | `separacaoNaoRessuscita` · *[92 RN-03]…* · *[92 RN-04] (a)…(c)…* · *[92 RN-09] (a)…(d)…* |
| O desfazer da aprovação que perde não acusa falha à toa; a falha real continua; a leitura que falha não aborta | `aprovarPerdedorReservaJaSolta` · *[92 RN-05] (a)…(d)…* |
| A lista da tela é a lista da porta | `cancelarListaTelaRota` · *[92 RN-07]…* |
| Ponta a ponta (76 real, separação × as duas portas, entrega da 77, distribuição da 74, o solto não redistribui, `/aprovar`) | `cancelarOutrosModulosIntegracao` · *[92 T5 A…E, servico]…* |
| O alerta de estoque mínimo roda depois de soltar a trava; SMTP com prazo (F3) | `alertaForaDaTrava` · *[91 F5-F3 (a)…(d)]…* |
| Item gravado no meio da aprovação nunca é reservado sem a trava (F1); mutações da revisão mortas | `travaRevisaoFase5` · *[91 F5-F1]…* · *[91 F5 RN-05 (f)/(g)…]…* · *[91 F5 RN-11 todos os tipos]…* · *[91 F5 trava chave]…* |
| Ponta a ponta (jornada com material crítico, pares serviço × rota, D(77) × 75, C141 × 76 × 77 — perfis reais) | `filaTravaIntegracao` · *[91 T3 jornada 1-2…5]…* · *[91 T3 servico 6/7]…* · *[91 T6 jornada B/C]…* |
| Excluir requisição libera as reservas dela | `reservaPontasFaltantes` · *excluir requisição libera as reservas dela e devolve ao disponível* |
| Excluir não toca reserva manual de terceiro | `reservaPontasFaltantes` · *excluir NÃO mexe em reserva manual de outro dono do mesmo material* |
| **Etapa 95** — a aprovação não reserva a caixa sem reserva de outros itens (de outra requisição ou da mesma); a própria caixa não desconta; arredondada a 1e-6; sem caixa nenhuma reserva como antes | `separacaoTetoFisico` · *[95 RN-05] M3 pela rota…* · *[95 RN-05] fisico 6 com a mesma caixa de 4…* · *[95 RN-05] pelo servico…* · *[95 RN-05] guarda: sem caixa nenhuma…* · *[95 RN-05] P5b (Fase 2, B2)…* · *[95 Fase 5] (T8) aprovacao com a caixa do IRMAO…* · *[95 Fase 5] aprovacao decimal…* · `separacaoTetoFisicoIntegracao` · *[95 T4 I2]…* · *[95 T4 I6] corrida…* |
| **Etapa 96** — reserva decimal: reservado arredondado, aprovação no legado reserva 1, folga não inventa, resíduo de 1/3 zera sem reserva ativa (e só sem) | `quantidadeArredondada` · *[96 RN-01] tres reservas 0,7 + 0,2 + 0,1 -> reservado 1…* · *[96 RN-02] legado torto: aprovar a requisicao de 1 reserva 1…* · *[96 RN-02] legado torto: POST /reservas 1 -> 201* · *[96 RN-03] reserva 0,200001 com 0,2…* · *[96 RN-04] POST /reservas 0,0000004…* · *[96 RN-02] (Fase 5, R2) liberar tres reservas legadas de 1/3…* · *[96 RN-02] (Fase 5, R2) consumir pela SAIDA…* · *[96 RN-03] (Fase 5, R2) o residuo so some sem reserva ATIVA…* · *[96 RN-01] (Fase 5) reserva 0,3, liberar 0,1…* |
| **Etapa 95** — a liberação da 75 distribui como antes; quem espera separa os livres e não mais (C173) | `separacaoTetoFisico` · *[95 RN-06 (c)] L1…* |
| **Etapa 97** — a reserva manual não toma a caixa sem reserva (M3 + S); a aprovação com a caixa de outra reserva como na 95; sem caixa, a recusa byte a byte | `portasAvulsasCaixa` · *[97 RN-01] reserva manual 4 (M3), REMESSA_TERCEIRO 4 (M2), bloqueio avulso 1 (M4)…* · *[97 RN-03] a aprovacao de C com a caixa de A presente reserva disponivel - caixa dos outros…* · *[97 RN-04] sem caixa, toda recusa e byte a byte a de hoje…* · *[97 F5-A] corrida separacao x ${nome}…* (a reserva manual é uma das quatro) |

## Dependências

- 03 (fórmula de disponível) · 04 (gancho pós-aprovação) · 10 (reserva por lote/série).

## Etapa 97 — a reserva manual não toma a caixa sem reserva de uma requisição (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa97-portas-avulsas-respeitam-a-caixa.md` (`eb7cd9d8`, Fase 2
`4a9cf5c1`). Range `eb7cd9d8..3fc39310`. A régua está na feature 03.

**O que estava errado (Fase 0, s1):** com 4 separados na caixa sem reserva da requisição A (físico 4, reservado 0),
`POST /reservas` 4 → 201 (reservado 4) e A ficava presa: entregar → 400 *"Máximo: 0"*. A aprovação de outra requisição
já não reservava a caixa (B469, Etapa 95); a reserva manual sim — era a mesma régua só pela metade.

**Entregue:**
- [x] **A reserva manual pelo livre de caixa (M3)** — `65dc74b2`: `criarReserva` sem `opcoes.requisicao_id` segura
  pelo livre de caixa; a recusa é *"Saldo disponível insuficiente: ⟨n⟩"* + o sufixo S (sem caixa, byte a byte a de antes).
- [x] **As reservas de requisição na régua de hoje** — `65dc74b2` (B492): `opcoes.requisicao_id` (só o 4º argumento,
  nunca o body). A aprovação de C com a caixa de A presente reserva *disponível − caixa dos outros* (B469 da 95, igual);
  a aprovação do legado com caixa **própria** continua reservando o pedido inteiro (P5b/B2 da 95); a chegada da nota dá
  primeiro a quem tem caixa (B475), como antes.
- [x] **`criarReserva` sob a trava do material** — `9ace72b2`, `65dc74b2` (B494): espera a separação em curso do mesmo
  material; dentro de uma seção que já segura o material (a aprovação, a chegada) roda direto.

**Fica de fora (declarado):** a reserva manual alheia (C139, como antes); a saída **sem** `reserva_id` com
`permite_saldo_negativo` continua dispensando a reserva (a flag dispensa reserva e retenções, **não** a caixa — B498
invertida, feature 03); a aprovada que fica *Aprovado* sem reserva com a caixa de outra ocupando o físico (C172, como na
95).

**Testes:** `portasAvulsasCaixa.api.test.js` — *"[97 RN-01] reserva manual 4 (M3), REMESSA_TERCEIRO 4 (M2), bloqueio
avulso 1 (M4): 400 com S, nada muda; A entrega 4"*, *"[97 RN-03] a aprovacao de C com a caixa de A presente reserva
disponivel - caixa dos outros (B469 da 95, igual a hoje)"*, *"[97 RN-04] sem caixa, toda recusa e byte a byte a de hoje
(saida, reserva manual, remessa, ajuste, estorno de entrada)"*; `portasAvulsasCaixaIntegracao.api.test.js` — *"[97 F5-A]
corrida separacao x ${nome} (…)"* (uma rodada por porta; a reserva manual é uma delas) e *"[97 T3 C1]"* (o
`POST /reservas` pela rota). O controle (s3) da T1 — `criarReserva` com o livre de caixa também para `requisicao_id` —
derrubou *"[95 RN-05] P5b (Fase 2, B2)"* e *"[95 Fase 5] (T8)"*. `test:api` 338/338 (4163 ✓).

## Etapa 98 — a devolução à prateleira não mexe na reserva; o C190 diz a saída pela reserva (2026-10-09)

Plano: `docs/superpowers/plans/2026-10-09-almoxarifado-etapa98-devolver-da-caixa-a-prateleira.md` (`d1679eaa`, Fase 2
`a16ea09f`). Range `6e61cb27..b7fc06a0`. O gesto está na feature 05.

**O que estava errado (Fase 0, s4):** com a reserva 4 cobrindo a caixa 4 e o administrador bloqueando 1, a prévia da
entrega anunciava *"Máximo: 3"*, a fila mostrava *Entregar* e o detalhe 3 — e o motor recusava **qualquer** quantidade
(*"Saldo físico insuficiente para consumir a reserva. Disponível: -1 PC"*: o claim do consumo de reserva exige o
disponível do material ≥ 0). O C190 da 97 dizia "prende em *Máximo: 0* sem nomear" — **estava incompleto** (C196). E na
Fase 2 apareceu o caso sem reserva no item: a reserva de **outra** requisição ocupando o físico (detalhe −1).

**Entregue:**
- [x] **A reserva do item não muda na devolução** — `9e0bb225` (B506): a resposta traz `reserva_do_item` por item; com
  reserva, `PERDA` 4 → 400 *"Saldo insuficiente. Disponível: 0 PC"* (sem sufixo: a caixa está coberta pela reserva,
  C194); o almoxarife libera a reserva → `PERDA` 4 → 201 (`[98 RN-05]`, `[98 T5 C3]`, `[98 T5 C3b]`). Descartado
  liberar junto (o "separei o errado" perderia a prioridade) e a opção no body (dois gestos num).
- [x] **O entregável pelo motor** — `55bc2165` (B509): `entregavelPeloMotor(disponivelDoMaterial, reservaDoItem,
  permiteNegativo)` = `permiteNegativo ? disp + r : (disp < −folga ? 0 : disp + r)` na prévia e no laço da entrega, na fila
  (`entregavel`; a etapa vira AGUARDANDO_SALDO) e no detalhe. **A regra "permite negativo" é a do motor: a flag do
  material OU `permite_saldo_negativo_global`** (`permiteNegativoSql`) — o plano nomeava só a do material (**B514**).
- [x] **A E190** — `55bc2165`, `cc130a86` (B513): a recusa de antes + *" — o disponível de ⟨material⟩ está negativo
  (⟨partes⟩): nada dele sai pela entrega até liberar da reserva desta requisição o que está retido, ou desbloquear"*
  quando reserva do item + disponível do material > folga; senão *"… até liberar outra reserva deste material ou
  desbloquear"*. Sem retenção > 0: *"(reservado além do físico)"* e *"… até liberar da reserva desta requisição o que passa
  do físico"* / *"… até liberar outra reserva deste material"*. ⟨partes⟩ = *"⟨b⟩ ⟨un⟩ bloqueados"*, *"⟨i⟩ ⟨un⟩ em inspeção"*,
  *"⟨t⟩ ⟨un⟩ em terceiros"*. O texto do plano (*"desta requisição"* sempre que o item tinha reserva; *"(de outra
  requisição)"* sem ela) **estava errado** (Fase 5): liberar a própria reserva que não cobre o déficit não muda o
  entregável, e a reserva que ocupa o físico pode ser **manual**.
- [x] **A49** — a consulta de produção acha as requisições com caixa que a entrega não consegue tirar; rodada pelo teste
  (`[98 A49][CONTROLE]`, `[98 T5 C4]`, `[98 T5 C4b]`). O motor não mudou.

**Fica de fora (declarado):** a recusa da `PERDA` com reserva nomear a reserva (C194 — a tela avisa no modal, e mexer
na literal M1 reabre a 97); a guarda do bloqueio avulso contar o reservado (descartado na B509 (ii): a qualidade perde
reter o reservado, a I-5 da 97); o motor consumir a reserva com o disponível negativo (B509 (iii): abriria a saída de
material bloqueado).

**Testes:** `entregaDisponivelNegativo.api.test.js` (16), `devolverSeparado.api.test.js` `[98 RN-05]`,
`devolverSeparadoIntegracao.api.test.js` C3, C3b, C4, C4b. `test:api` 342/342 no último commit da etapa.

## Etapa 155 — o cliente e a OS da tela de reservas pelos campos que o servidor manda (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa155-correcoes-tecnicas-de-tela.md` (RN-155.01). Só a tela; o serviço não muda.

**O que estava errado (Fase 0):** a tela lia `c.nome` do cliente (o cadastro tem `razao_social` e `nome_fantasia` — opções em branco e
*"Cliente #<id>"* na coluna, **C367**) e `o.numero || o.codigo` da OS (o `GET /api/almoxarifado/aux/ordens-servico` devolve `numero_os` e
`cliente_nome` — toda opção *"OS #<id>"*, **C368**). O teste da tela provava o defeito: o mock de `/clientes` era vazio e o da OS trazia um
`numero` que o servidor não manda. A linha 312 acima (*"criação … transferência entre projetos/OS"*) estava certa no gesto, mas os seletores
de cliente e de OS nunca mostraram o destino pelo nome.

**Entregue:**

- [x] **O cliente pela razão social, a OS pelo número** — `d3ef595a`: `rotuloCliente` (`razao_social || nome_fantasia || Cliente #id`),
  `rotuloOS` (`numero_os`, e ` — cliente_nome` só quando há), a coluna *Origem / Destino* pelo `numero_os` da lista (*"OS #<id>"* só fora das
  300 mais recentes). Os valores das opções continuam o `id`.
- [x] **O teste pelo corpo real** — `d3ef595a`: os fixtures `client/src/components/almoxarifado/__fixtures__/clienteDoServidor.json` e
  `osDoAuxDoServidor.json`; `ReservasAlmoxarifado.test.js` **25** (3 novos: os fixtures, a Nova Reserva, a Transferência e a coluna); o
  `listasNotificacoesPortao` confere que as chaves dos fixtures são as de uma linha do servidor montado (exigindo a linha).
- [ ] *Fora, de propósito:* a reserva de uma OS antiga (fora das 300 da lista) continua *"OS #<id>"* — a lista da tela é a do aux; mudar o
  aux é outro assunto (não há reclamação).

## Etapa 156 — a lista recusada diz o motivo; o valor fora da lista aparece (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa156-repeticao-listas-recusadas-e-prazo-do-mapa.md` (RN-156.02, C366). Só a tela; o servidor não muda.

**O que estava errado:** a tela de reservas trocava a recusa da lista de clientes e a de projetos por uma lista vazia, calada — a quem perdeu o Comercial, o
Almoxarifado e o Operacional com a tela aberta (o portão das listas, Etapa 154), o seletor só tinha *"—"*, sem dizer por quê.

**Entregue:**

- [x] **O motivo sob os seletores** — `75e772cf`: o erro de `/projetos` e de `/clientes` guardado; `AvisoDaListaRecusada` (a frase de
  `utils/listaRecusada.js`) sob o filtro de projetos (logo abaixo da barra), o **Projeto** e o **Cliente** da reserva nova e da transferência.
- [x] **O valor fora da lista** (Fase 2 I3) — `75e772cf`: `OpcaoForaDaLista` nos **Projeto** e **Cliente** da transferência — a reserva
  com projeto 12 e `/projetos` recusada mostrava *"—"* e o PUT mandava `projeto_id: 12` com a OS nova (dono duplo); escolher *"—"* não
  disparava troca. Agora a opção *"Projeto #12 — fora da lista"* marcada, e *"—"* limpa.
- [x] **A lista de reservas com o banco ocupado** (C369) — `03ecf059` (a camada de comunicação), `02545473` (o teste com a camada real):
  trocar o filtro enquanto o primeiro pedido espera o 503 — as duas respostas chegam e a tabela fica com a do filtro novo.
- [x] **Testes** — `ReservasAlmoxarifado.test.js` (30), `ReservasListaRecusadaApiReal.test.js` (2, a camada de comunicação real),
  `listasNotificacoesPortao` (o corpo do 403 = o fixture `recusaDaListaDoServidor.json`).
- [ ] *Fora, de propósito:* as listas do próprio módulo (estoque, OS do aux) continuam caladas quando falham (quem perde o Almoxarifado perde
  a tela). A tela não descarta resposta velha da lista de reservas (com o banco de pé, as respostas chegam na ordem; declarado em D (156)).

## Etapa 161 — a lista que mostrava o filtro anterior (2026-10-19)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa161-respostas-velhas-e-o-dia-local.md`. Consertos técnicos, sem regra de acesso nova e sem mexer em saldo; o status da feature não muda.

- [x] **RN-161.02 (C396)** — a lista de Reservas: só a resposta do último pedido mexe na lista (a de um filtro anterior que chega depois, o erro dela e o fim do *carregando* dela são descartados; quem chama com `await` continua recebendo uma promessa que resolve) — `f2a10ffe`.
- [x] **Fase 5 (r1, resíduo de antes)** — o selo *vencida* compara o `expira_em` (só a data) com o hoje **local** (era o `toISOString`: à noite, a reserva que vence hoje aparecia vencida) — `84353119`.
- [x] **A expiração automática e o alerta de reserva parada pelo dia UTC** — resolvido na Etapa 162 (C404, B1035, `e2d2306c` — ver a seção abaixo). *Registro:* (`reservationService.js:139`, `alertRegistry.js:564`; o padrão do `expira_em` em `stockService.js:3688`) — **fica (C404)**: é porta que solta reserva; a 162 mede e decide (ver o plano da 161).

## Etapa 162 — a expiração, o vencimento padrão e o alerta no dia de Brasília (2026-10-20)

Plano: `docs/superpowers/plans/2026-10-19-almoxarifado-etapa162-o-dia-de-brasilia-nos-relatorios-e-nas-reservas.md`. Sem regra de acesso nova; a expiração continua soltando **sem** distribuir e **sem** a trava (CLAUDE.md, B441) — só a régua da
data mudou. O status da feature não muda.

- [x] **RN-162.05 (C404, B1035)** — `processarExpiracao`: `date(expira_em) < date(?)` com `options.referencia || diaLocal.hojeLocalISO()` (era
  `date(COALESCE(?, 'now'))`, o dia UTC: das 21h a meia-noite a reserva que vence hoje era liberada). O `''`, o `0` e o corpo vazio continuam
  "hoje"; texto inválido continua não expirando nada — `e2d2306c` (a `referencia` vazia presa na Fase 5, `e1ac2cfa`).
- [x] **RN-162.06** — o `expira_em` padrão: hoje de Brasília + `reserva_dias_validade` dias de calendário (era agora + N × 24 h pelo dia UTC — a
  criada às 22h ganhava um dia) — `e2d2306c`.
- [x] **RN-162.07** — o alerta *Reserva parada*: `date(expira_em) < ?` com o hoje de Brasília (o tempo parado, instante × instante, não muda) —
  `e2d2306c`.
- [ ] **O `referencia: 'now'` explícito** continua sendo o dia UTC (só o administrador chama a rota; a tela manda `{}`) — declarado (Fase 5 r2).

## Etapa 171 — a reserva da compra para uma OS (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa171-pedido-de-compra-vinculado-a-os.md`. Contrato completo na feature 22
(seção "Etapa 171"). Um **tipo novo de reserva**, sem coluna nova em `reservas_material_almoxarifado`: a **reserva da OS** — `origem='MANUAL'`,
`os_id` da OS, `os_referencia` = número, `recebimento_id` da nota, sem `expira_em`, motivo/observação `Compra para a OS <numero_os>`.
Predicado congelado: `status='ATIVA' AND origem='MANUAL' AND os_id = ? AND recebimento_id IS NOT NULL`. Continua 🟢.

- [x] **Nasce na chegada** de nota/inspeção/NC de pedido com OS aberta, sob a trava por material que essas portas já seguram
  (`reservaDaOs.reservarParaOsSobTrava`, `criarReservaSemTrava`), depois de servir a fila da OS — `4dc8433d`.
- [x] **`criarReservaSemTrava` ganhou `opcoes.semExpiracao`** (ignora `expira_em` e `reserva_dias_validade`; exportada) — `4dc8433d`.
- [x] **Conversão na aprovação** (RN-171.12(b)): a requisição cuja `os_referencia` casa com a OS (B1092) libera as reservas da OS do material
  até a falta e reserva como hoje; motivo da liberação `Convertida na reserva da requisição <REQ>`, movimentação `Reserva da OS <n>
  convertida na requisição <REQ>` — `4dc8433d`.
- [x] **Liberação** quando a OS entra no conjunto fechado (`LIBERADA`, `OS <n> <status> — material volta ao estoque`, `os_id` preservado) e
  redistribuição fora da trava com `origem: 'OS_ENCERRADA'` (rótulo `Reserva na liberação da OS <n> encerrada — recebimento <REC> —
  requisição <REQ>`) — `07d6a8c8`, `0ac039db`; a criada com a OS já fechada é solta na hora — `f2f2b2ed`.
- [x] **Estorno da entrada** solta primeiro a da OS; recusado, recria pela `recriarReservaDaOs` — `4dc8433d`.
- [ ] **Fora (declarado):** consumir contra a reserva da OS (`reserva_id` numa saída) não confere a OS; `transferir` (troca de destino) da
  reserva da OS é permitido (M4); a liberação manual dela pela tela segue a regra da reserva **manual** (quem tem *Reservar* libera). Ver letra
  D (171) do documento de novidades.

## Etapa 172 — a reserva da requisição com OS cadastrada (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa172-requisicao-com-os-cadastrada-e-cesta-com-os.md`. Contrato na feature 22
(seção "Etapa 172"). Nenhuma coluna nova em `reservas_material_almoxarifado`; nenhuma trava nova. Continua 🟢.

- [x] **RN-172.05** — o `criarReserva` da fila da chegada (`reservaChegadaService`) e o da aprovação (`requisitionService`) gravam o `os_id` da
  requisição (antes `reqRow.os_id` era de coluna inexistente — sempre `null`). Efeito aceito: essas reservas entram em
  `relatorioReservadoPorOS` — `033f1164`.
- [x] **RN-172.04** — a conversão da reserva da OS na aprovação e a fila da OS na chegada casam a requisição com `os_id` **só** pelo id — `033f1164`.
- [x] ~~**Fora:** a saída da entrega não leva o `os_id` (I5, Etapa 174).~~ Feita na Etapa 174 (`4b8945a1`; a I5 estava errada — feature 22).

## Etapa 176 — a reserva da OS também para a NF sem pedido, e o dono conferido sob a trava (2026-10-22)

Plano: `docs/superpowers/plans/2026-10-22-almoxarifado-etapa176-recebimento-com-os.md`.

- [x] **RN-176.05** — `reservaDaOs.osAbertaDoRecebimento` lê a OS por `osDoRecebimento` (o pedido primeiro, senão a OS própria do
  recebimento): a NF de material de cliente sem pedido com OS gera a reserva da OS nas três portas (nota, inspeção, NC) — `c1c04e1b`.
- [x] **RN-176.06 / M5** — `PREDICADO_RESERVA_DA_OS` com uma definição (`osEncerradaService` reexporta a de `reservaDaOs.js`) — `c1c04e1b`.
- [x] **I3** — a regra do dono da fila de chegada vê a OS (projeto primeiro, depois a OS — precedência da 174): requisição da OS sem projeto,
  aprovada antes da nota, é servida — `c1c04e1b`.
- [x] **M1** — a conversão na aprovação confere o dono antes de converter (projeto do cliente B + OS do cliente A não converte) — `c1c04e1b`.
- [x] **Fase 5 (B1154)** — `reservarParaOsSobTrava` relê **sob a trava** o dono do material e o cliente da OS (`problemasDoDonoComOs`), depois
  do teto de quantidade; não casa → não reserva (o material fica livre) e loga — `eb82e52b`. Teste: a OS troca de cliente entre a chegada e a
  inspeção → a inspeção não reserva.
- [ ] **Fora (D (176)):** a OS que troca de cliente **depois** de a reserva nascer não a solta (liberar à mão em **Reservas**).

## Etapa 205 — a aprovação reserva só o que pode sair (2026-11-06)

Plano: `docs/superpowers/plans/2026-11-06-almoxarifado-etapa205-lote-impedido-na-aprovacao-e-separacao.md` (Fase 2 `422b8e90`). A conta do
lote impedido (`loteImpedido.js`, `8bebd3ce`) e a parte da separação estão na spec 05 (seção "Etapa 205"). Nenhuma coluna nova em
`reservas_material_almoxarifado`, nenhuma trava nova (B1375). Continua 🟢.

- [x] **RN-205.03** — `reservarItensAprovacao` lê `disponivel_liberado` (as três portas: `/aprovar`, `/aprovar-valor`, a automática): L1 ATIVO 4,
  L2 BLOQUEADO 6, requisição de 10 → reserva 4, `PARCIALMENTE_RESERVADA` — `f736cc71`.
- [x] **RN-205.04** — `calcularStatusPosAprovacao` subtrai `loteImpedidoSql('ma')`: só lote impedido → `AGUARDANDO_ESTOQUE` (ou
  `AGUARDANDO_COMPRA`), não `APROVADO` sem reserva; o recálculo da chegada herda (B1377) — `f736cc71`.
- [x] **RN-205.05 / .06** — vencido conta como impedido, o vencimento liberado volta a contar; sem `controle_lote` igual a antes — `f736cc71`.
- [x] **RN-205.07** — a reserva que já existe não é revogada; reaprovar não mexe nela; a R2 depois do bloqueio não reserva (B1372) — `f736cc71`.
- [x] **Fase 5 P5 (B1381)** — a requisição da OS converte a reserva da OS mesmo com o liberado negativo: o que sobra da reserva da OS conta
  primeiro sobre o lote impedido (`osNoImpedido`), a requisição converte só o que vai reservar e só se reservar algo; a soma das reservas
  não muda; sem lote impedido a regra da 171 fica byte a byte — `52fa9328`. Testes `loteImpedidoAprovacao.api.test.js` (a, b, c); suítes da
  OS (171/172/176) verdes.
- [ ] **Fora:** a reserva manual (`criarReserva`) conta lote impedido (**C479** — *resolvido na Etapa 221*, `156adb41`); as três portas que distribuem para quem espera (nota,
  inspeção/NC, OS encerrada) também (**C478** — *resolvido na Etapa 219*, `2ec31628`); liberar o lote não distribui (**C480** — *resolvido na Etapa 220*, `7a428526`).

## Etapa 206 — a reserva de antes do bloqueio na entrega (2026-11-06)

Plano: `docs/superpowers/plans/2026-11-06-almoxarifado-etapa206-entrega-recusa-lote-impedido.md`. O checklist com hashes está na spec 05
(seção "Etapa 206"). O que toca esta feature:

- [x] **RN-206.06** — a reserva feita antes do bloqueio (B1372) **continua**: a entrega dela recusa enquanto o lote estiver impedido (*"…
  nada sai deste material."*), a reserva fica ATIVA com o mesmo número, e liberar o lote faz a mesma entrega sair dele, consumindo a reserva
  — `df1de701`, `ccbce184` (`loteImpedidoIntegracao.api.test.js`). Nenhuma reserva é solta nem mudada pela recusa (nada grava).
- [x] **A alçada não é chamada** quando a recusa vem (RN-206.10 b, por espião) — `ccbce184`.

Nenhuma coluna nova, nenhuma trava nova. Continua 🟢.

## Etapa 219 — o que chega em lote impedido não fica reservado para quem espera (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa219-chegada-em-lote-impedido-nao-reserva.md` (Fase 2 `3ac80e47`). Resolve o
**C478**, que esta spec listava como "Fora" na seção da Etapa 205. Nenhuma coluna nova, nenhuma trava nova (leitura sob a trava do material
que as portas já seguram).

- [x] **RN-219.01 / .02 (B1453, B1454)** — `distribuirSemLock` limita por `disponivel − loteImpedidoSql` e a nota deixa de fora o item cujo
  lote está impedido (só com `controle_lote`): nota toda em lote BLOQUEADO → nenhuma reserva, a requisição continua esperando; nota mista 3
  bom + 4 bloqueado, requisição de 6 → reserva 3, `PARCIALMENTE_RESERVADA` — `2ec31628`.
- [x] **RN-219.03** — a nota não troca o bloqueado pelo livre de uma entrada manual (a D4 da 74) — `2ec31628`.
- [x] **RN-219.04 / .05** — a inspeção que aprova peça de lote que continua bloqueado e a OS encerrada sobre lote bloqueado não reservam
  (com o lote ativo, reservam) — `2ec31628`.
- [x] **RN-219.07 / .11 (B1455)** — a fila da OS aberta não desconta; o desvio da OS que fecha no meio (fila comum) desconta — `2ec31628`.
  *(A primeira metade **deixou de valer na Etapa 230** (`59a5ae94`, B1513): a fila da OS aberta desconta; a RN-219.07 foi editada de propósito.)*
- [x] **RN-219.08 (B1457)** — os avisos: a frase do item em lote impedido, o solicitante sem *"Chegou material"* do que não sai, a liberação
  sem *"Material liberado"* sem livre que saia — `2ec31628`.
- [x] **RN-219.10 (B1456)** — a reserva antiga em lote impedido conta contra o que pode sair — `2ec31628`.
- [x] **RN-219.12** — material sem controle de lote: como antes — `2ec31628`.
- [x] **RN-219.13 / .14 (Fase 5, B1460)** — lote vencido (com e sem a liberação do vencimento); a reserva da OS sobre o bloqueado conta como
  na aprovação (**C522**) — `a6323899`.
- [ ] **Fora (declarado):** a OS aberta (**C520** — *resolvido na Etapa 230*, `59a5ae94`); a liberação não olha o lote do item (**C519** — *resolvido na Etapa 229*, `f6e9230b`); o estorno da entrada boa (**C521**, anterior — *resolvido na Etapa 228*, `ad7c1d7c`);
  liberar o lote não distribui (**C480** — *resolvido na Etapa 220*); bloquear o lote no instante de uma reserva não a impede (**C523** — *resolvido na Etapa 220*; anterior — quem muda
  o status do lote não pega a trava do material). Antes do deploy: **A116**.

Testes: `chegadaLoteImpedido.api.test.js` (18). Continua 🟢.

## Etapa 220 — liberar o lote reserva para quem esperava (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa220-liberar-lote-reserva-para-quem-espera.md` (Fase 2 `f03abccf`). Resolve o
**C480** e o **C523**, que esta spec listava como "Fora" nas seções das Etapas 205 e 219. Nenhuma coluna nova, nenhuma trava nova (a trava
por material de sempre, agora também nos escritores do status do lote).

- [x] **RN-220.01 / .02 / .03 (B1462)** — anexar o certificado, `PUT /lotes/:id/status` → ATIVO (de BLOQUEADO ou REPROVADO) e liberar o
  vencimento reservam o livre do lote (`situacaoDosLotes`) para a fila, pelo miolo da 74 (`reservarLoteLiberadoSobTrava`), dentro da seção
  que mudou o lote; recálculo e aviso depois de soltar — `7a428526`.
- [x] **RN-220.04 / .06 (B1463)** — só reserva quem deixou o lote liberado (antes impedido, agora não, com controle de lote) — `7a428526`.
- [x] **RN-220.05 (B1462)** — o teto é o livre do lote limitado pelo que pode sair do material; a reserva antiga conta (a/b/c) — `7a428526`.
- [x] **RN-220.07 / .14 (B1467, Fase 2)** — a reserva leva o recebimento quando o lote veio de uma nota só; o estorno dessa nota a solta
  (com duas notas, vai sem — **C524**) — `7a428526`. *(A parte "com duas notas, vai sem" **deixou de valer na Etapa 247** (`7305080c`): a reserva é repartida por nota.)*
- [x] **RN-220.08 (B1464)** — o aviso *"O lote ⟨L⟩ do material que a sua requisição aguardava foi liberado e está no estoque."*, chave por
  liberação, com o recebimento — `7a428526`, `6c80f908`.
- [x] **RN-220.09** — a fila (a urgente primeiro) — `7a428526`.
- [x] **RN-220.10 / .11 (B1461, C523)** — os escritores do status do lote sob a trava; bloquear no meio de uma reserva (nota ou aprovação)
  espera ela terminar — `7a428526`.
- [x] **RN-220.12 (B1465)** — a tela diz quanto reservou — `a04b43e8`.
- [x] **RN-220.13** — separar e entregar depois da liberação — `7a428526`.
- [x] **RN-220.15 (B1468, Fase 5)** — corrigir a validade de um lote vencido para o futuro também reserva — `6c80f908`.
- [ ] **Fora (declarado):** lote com peças de mais de uma nota (**C524** — *resolvido na Etapa 247*, `7305080c`); o estorno no mesmo instante da liberação (**C525**, anterior); a
  reserva manual conta o lote impedido (**C479** — *resolvido na Etapa 221*, `156adb41`).

Testes: `liberarLoteReserva.api.test.js` (25); `chegadaLoteImpedido` RN-219.06 reescrita (dizia que liberar o lote não distribuía — o
comportamento mudou, não estava errado). Continua 🟢.

## Etapa 221 — a reserva manual não conta o lote impedido (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa221-reserva-manual-lote-impedido.md` (Fase 2 `62b62580`). Resolve o **C479**, que
esta spec listava como "Fora" nas seções das Etapas 205 e 220. Nenhuma coluna nova, nenhuma trava nova (a reserva manual já roda sob a trava
do material, Etapa 97; os escritores do status do lote também, B1461).

- [x] **RN-221.01 / .02 / .03 (B1469)** — a reserva manual (`!sistema && !requisicao_id` — a rota `POST /reservas`) compara com
  `livre de caixa − loteImpedidoSql`: lote BLOQUEADO, REPROVADO e vencido sem liberação não contam; o vencido liberado conta — `156adb41`.
- [x] **RN-221.04 / .05 / .05 b / .05 c (B1470)** — sem controle de lote, sem lote impedido, com a base já ≤ 0 ou com lote que ainda não
  venceu: a recusa de antes, byte a byte — `156adb41`.
- [x] **RN-221.06 / .12 (B1470, B1471)** — a recusa diz só o que o lote cortou (`min(impedido, max(0, base))`), com o sufixo da caixa antes da
  frase; a manual de antes do bloqueio fica — `156adb41`.
- [x] **RN-221.07 / .13 (B1469, B1474)** — as reservas do sistema não mudam (a recriação da reserva da OS, a aprovação); a reserva da OS sobre
  o bloqueado conta contra a manual (**C526**) — `156adb41`.
- [x] **RN-221.08 / .09** — pela rota e pelo serviço; recusada → liberar o lote → reservar → saída que consome — `156adb41`.
- [x] **RN-221.10 / .11 (B1472)** — a tela **Reservas** avisa sob o *Disponível* (material com controle de lote) e mostra a recusa literal —
  `e386d335`.
- [x] **RN-221.14 (B1475, Fase 5)** — a transformação no terceiro faz o claim do item sob a trava do material (o retido do lote, e com ele o
  `loteImpedidoSql`, não fica pela metade para quem reserva) — `8395f440`. E as lacunas de teste: RN-221.03 b, .05 d, .12 b, RN-221.10 b — `8395f440`.
- [ ] **Fora (declarado):** o *Disponível* das telas de saldo (**C481**); a reserva da OS sobre o bloqueado conta contra a manual (**C526**);
  a caixa separada de lote impedido antes da 205 desconta duas vezes (**D (221)**).

Testes: `reservaManualLoteImpedido.api.test.js` (20); `ReservasAlmoxarifado.test.js` (+2). Continua 🟢.

## Etapa 228 — o estorno da entrada boa não deixa a reserva coberta só por lote impedido (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa228-estorno-lote-impedido.md` (`297c5bc5`, Fase 2 no `ad7c1d7c`). Resolve o
**C521**, que esta spec listava como "Fora" na seção da Etapa 219. Nenhuma coluna nova, nenhuma trava nova (soltar sem distribuir continua
fora da trava, B441).

- [x] **RN-228.01 / .02 / .05 (B1504)** — `liberarParaEstorno` solta até o `disponível − loteImpedidoSql` cobrir o estornado (só o que falta;
  vencido sem liberação conta, com liberação não) — `ad7c1d7c`.
- [x] **RN-228.03 / .06** — o resto em lote bom e o material sem controle de lote: como antes — `ad7c1d7c`.
- [x] **RN-228.04 / .15** — a entrada do próprio lote bloqueado ou vencido: a régua de antes (sem descontar duas vezes) — `ad7c1d7c`, `ad91ae20`.
- [x] **RN-228.07 / .13 (B1505, revista na Fase 5)** — sem teto no estornado só para o déficit dos outros lotes impedidos da mesma nota; o de
  outra requisição não é pago pela nota — `ad7c1d7c`, `ad91ae20`.
- [x] **RN-228.08 / .09** — o estorno que falha recria; liberar o lote depois atende de novo (Etapa 220) — `ad7c1d7c`.
- [x] **RN-228.11 / .16 (B1508)** — nota com OS (da nota ou do pedido): a régua de antes — `ad7c1d7c`, `ad91ae20`.
  *(**Deixou de valer na Etapa 230** (`59a5ae94`, B1515): a nota com OS segue a conta nova; os dois testes foram editados de propósito.)*
- [x] **RN-228.12** — entrada sem lote (legada) conta como lote que sai — `ad7c1d7c`.
- [x] **RN-228.14 / .17 (Fase 5)** — o portão do motor continua o disponível; a ordem da liberação — `ad91ae20`.
- [x] **B1507** — o motivo da liberação diz quando o lote impedido pesou (a tela **Reservas** já mostra o motivo) — `ad7c1d7c`.
- [ ] **Fora (declarado):** o lote mudando no instante do estorno (**C534**); a conta com quarentena dentro do lote ou bloqueado sem lote
  conhecido (**D (228)**); a reserva da aprovação sobre lote bloqueado depois (**C522**, anterior); a falha ao ler a OS (sem teste).

Testes: `estornoLoteImpedido.api.test.js` (19). Continua 🟢.

## Etapa 229 — a inspeção e a não conformidade olham o lote do item que liberaram (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa229-liberacao-lote-impedido.md` (`041d3be6`, com a Fase 2). Resolve o
**C519**, que esta spec listava como "Fora" na seção da Etapa 219. Nenhuma coluna nova, nenhuma trava nova (a leitura do lote roda dentro
da seção que a inspeção e a NC já seguram desde a 91; a mudança de status do lote pega a mesma trava desde a 220).

- [x] **RN-229.01 / .04 / .04b (B1509)** — a inspeção com o lote do item bloqueado, vencido sem liberação ou reprovado não reserva nada no
  lugar (nem o livre de outra entrada) — `f6e9230b`, `a989fb6e`.
- [x] **RN-229.03 (B1509)** — a NC que aceita, com o lote do item da inspeção impedido: o mesmo — `f6e9230b`.
- [x] **RN-229.02 / .05 / .07 / .07b** — lote ativo, vencido com liberação, sem controle de lote, sem `lote_id` no `ctx` (a OS encerrada) e
  lote de outro material: como antes — `f6e9230b`, `a989fb6e`.
- [x] **RN-229.06 (B1510)** — OS aberta como antes (congela o **C520**) — `f6e9230b`.
  *(**Deixou de valer na Etapa 230** (`59a5ae94`, B1513): com o lote do item impedido, a fila da OS não recebe nada; o teste foi editado de propósito.)*
- [x] **B1511** — o aviso *"Material liberado"* não sai quando o lote zerou a liberação — `f6e9230b`.
- [x] **B1512** — a resposta da inspeção ganha `lote_impedido` só nesse caso; a tela **Inspeções** avisa — `f6e9230b`, `046612a0`.
- [x] **RN-229.08 / .09 / .09b** — liberar o lote depois atende (Etapa 220); a leitura é dentro da seção (duas corridas) — `f6e9230b`.
- [ ] **Fora (declarado):** a tela da NC sem a frase (**C535** — *resolvido na Etapa 231*, `1ac166c1` (`liberacao.lote_impedido`) e
  `32703b8d` (o aviso amarelo), B1521; ver a spec 05, seção "Etapa 231"); o lote que nunca é liberado, o item só com o código do lote (**D (229)**);
  a OS aberta (**C520** — *resolvido na Etapa 230*, `59a5ae94`).

Testes: `liberacaoLoteImpedido.api.test.js` (15); `InspecoesAlmoxarifado.test.js` (+1). Continua 🟢.

## Etapa 230 — a fila da OS aberta recebe só o que pode sair (2026-11-13)

Plano: `docs/superpowers/plans/2026-11-13-almoxarifado-etapa230-os-aberta-lote-impedido.md` (`92fe4b45`, com a Fase 2). Resolve o
**C520**, que esta spec listava como "Fora" nas seções da 219 e da 229. Nenhuma coluna nova, nenhuma trava nova (tudo roda nas seções da
trava do material que a nota, a inspeção/NC e os escritores do status do lote já seguram).

- [x] **RN-230.01 / .02 / .03 (B1513)** — a nota com OS: a fila da OS só com o que a nota trouxe fora de lote impedido e o desconto do lote;
  o resto na reserva da OS; o avulso de outra entrada não entra no lugar — `59a5ae94`.
- [x] **RN-230.04** — lote ativo e material sem controle de lote: como antes — `59a5ae94`.
- [x] **RN-230.05 (B1513)** — a inspeção com OS e o lote do item impedido: fila da OS 0, tudo para a reserva da OS, `lote_impedido` na
  resposta — `59a5ae94`.
- [x] **RN-230.06 / .07 / .08 / .08 b / .11 / .17 (B1514)** — liberar o lote converte a reserva da OS **daquela nota** até a falta da fila da
  OS (nada se ninguém da OS espera; a de outra nota não), a fila comum leva só o resto do livre do lote; separar depois passa — `59a5ae94`.
- [x] **RN-230.09 (B1515)** — o estorno sem a exceção B1508 — `59a5ae94`.
- [x] **RN-230.14 / .15 (B1516, da Fase 2)** — o abono da OS: dois lotes bloqueados da mesma nota; a nota boa seguinte da mesma OS — `59a5ae94`.
- [x] **RN-230.10 / .16** — o C522 para a requisição comum não muda; a reserva antiga (B1456) vale para a OS — `59a5ae94`.
- [x] **RN-230.18 / .19 / .20 (Fase 5)** — o lote de várias notas converte nota a nota (a revisão do código reproduziu que, só com nota
  única, a requisição da OS ficava sem as peças); a fila da OS que pula pelo valor devolve à reserva da OS — `de2bd342`.
- [ ] **Fora (declarado, D (230)):** a reserva da OS não sabe o lote; reservas de antes não migram; a requisição da OS barrada pelo dono ou
  pelo valor faz a reserva da OS ser solta e recriada a cada liberação; o abono supõe a reserva da OS no lote impedido; a retomada da nota
  erra para menos. O **C522** para a requisição comum continua.

Testes: `osAbertaLoteImpedido.api.test.js` (21); editados de propósito `chegadaLoteImpedido` RN-219.07, `liberacaoLoteImpedido` RN-229.06 e
`estornoLoteImpedido` RN-228.11/.16. Continua 🟢.

## Etapa 247 — liberar o lote que veio de mais de uma nota: a reserva repartida por nota (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa247-liberar-lote-de-mais-de-uma-nota.md`. **C524** resolvido.

**Correção da spec (regra 5):** a seção da Etapa 220 dizia *"a reserva leva o recebimento quando o lote veio de uma nota só (com duas notas,
vai sem — C524)"*, e o teste `[RN-220.14 b]` afirmava a reserva **sem** marca. Era a limitação declarada da B1467, não a regra: **deixou de
valer** — a reserva é repartida por nota. E a lista das notas do lote vinha dos itens do recebimento, que não sabem do estorno: **estava errada**
para o lote em que uma das notas já tinha sido estornada (a nota estornada contava e a reserva ia sem marca). O `[RN-230.18]` afirmava a reserva
de R2 sem marca; agora ela tem a marca da nota B (continua provando que não veio da reserva da OS, que é da nota A).

- [x] **RN-247.01 / .02 / .03** — a reserva repartida por nota (a que entrou por último primeiro), o estorno de cada nota passa e solta só a
  parte dela, a fila menor que o lote — `7305080c`.
- [x] **RN-247.04** — a nota estornada (estorno **concluído**) não conta; lote de uma nota viva: o aviso cita o recebimento — `7305080c`.
- [x] **RN-247.05 / .05 b / .05 c** — a sobra (entrada avulsa) vai com a mais antiga; a 2ª liberação desconta o que já está reservado com a
  marca — `7305080c`.
- [x] **RN-247.09 / .10 / .10 b / .11 (Fase 2)** — a reserva da OS, a parte em inspeção, a entrada com reprovado (fora da parte), o estorno em
  andamento (a nota continua viva) — `7305080c`.
- [x] **RN-247.07** — `GET /reservas` com `recebimento_numero` e `recebimento_nota_fiscal`; a tela Reservas mostra *"Recebimento ⟨REC⟩ · NF
  ⟨nota⟩"*; fixture `reservaDaNotaDoServidor.json` conferida pelo servidor — `7305080c` (servidor), `493cfeba` (tela).
- [x] **RN-247.08** (integração) — separar e entregar consomem as duas reservas; e pelo serviço sob a trava — `7305080c`.
- [x] **Fase 5** — a parte da nota por entrada (o reprovado trava a entrada, nao a nota) e a reserva marcada de outro lote da mesma nota ([RN-247.12], [RN-247.13]) — `0e163246`.
- [ ] **Fora (declarado):** a parte já saída do lote fica a menos na nota mais antiga; a marca é da nota, não do lote; o estorno no mesmo
  instante da liberação (**C525**, item 12) — **D (247)**.

## Etapa 248 — o estorno da nota no mesmo instante da liberação do lote: a conta do estorno sob a trava (2026-11-18)

Plano: `docs/superpowers/plans/2026-11-18-almoxarifado-etapa248-estorno-da-nota-sob-a-trava.md`. **C525** e **C534** resolvidos (B1506 revista
pela **B1564**). Só motor (sem tela nova).

**Correção da spec (regra 5):** a seção da Etapa 228 dizia *"nenhuma trava nova (soltar sem distribuir continua fora da trava, B441)"*, e a
lista de "fora" da 91 dava *`liberarParaEstorno` fora de trava* como candidata. Para o estorno da nota isso **deixou de valer** na 248: a
conta que solta a reserva da nota (`liberarParaEstorno`, com a pré-checagem da linha do lote) roda no começo da seção da trava do material do
estorno, depois do claim e colada no débito; a recriação, se o estorno falhar, roda dentro da seção antes de soltar. Fora da trava ficaram só
o recálculo das requisições e os efeitos de depois (pedido de compra, alerta, aviso). As outras solturas sem distribuir (liberação manual,
expiração, cancelamentos) continuam fora (B441). O teste `[Fase 5]` de `recebimentoReservaChegadaEstorno` ("outro estorno ganha o claim
enquanto este liberava") descrevia uma ordem que deixou de existir — reescrito (o claim alheio antes → 400 e a reserva intacta).

- [x] **RN-248.01** (C525, rota) — o estorno da nota no meio da liberação do lote espera a liberação e conclui 200, soltando a reserva que
  ela acabou de criar; a próxima nota atende — `d7da2ad1`.
- [x] **RN-248.02** (C534, "de mais") — o lote liberado no meio da conta do estorno espera; a requisição solta é reservada de novo pela
  liberação — `d7da2ad1`.
- [x] **RN-248.03** — a conta e a recriação sob a trava (o livro falhando: a reserva volta, a trava solta) — `d7da2ad1`.
- [x] **RN-248.04** (serviço) — a corrida da RN-248.01 por `stockService.cancelarMovimentacao` — `d7da2ad1`.
- [x] **RN-248.06** (Fase 2, B1565) — a resposta da liberação do lote e o aviso ao solicitante releem as reservas (`resultadoDePe`): não
  prometem a reserva que o estorno soltou — `d7da2ad1`.
- [x] **RN-248.07** (Fase 5) — a reserva cancelada (ou liberada à mão, ou expirada) por outra porta no meio da conta conta como solta; a
  conta não solta a reserva da requisição seguinte — `99a2fabf`.
- [x] **RN-248.08** (Fase 5) — a resposta e o aviso seguem a reserva recriada pelo estorno que falhou — `99a2fabf`.
- [ ] **Fora (declarado):** o bloqueio do lote no meio do estorno não é defeito (o resultado é o de "estorno, depois bloqueio" — bloquear não
  solta reserva); a recusa da pré-checagem do lote numa corrida com outro estorno da mesma movimentação diz *"Movimentação já cancelada"*
  (**B1566**); a reserva da OS solta antes de uma falha no meio da conta continua sem recriação (anterior) — **D (248)**.

Testes: `estornoNotaSobTrava.api.test.js` (6 cenários, 4 com gancho de corrida disparado do contexto do teste). Continua 🟢.

## Etapa 302 — a vírgula na reserva (2026-12-01)

Plano: `docs/superpowers/plans/2026-12-01-almoxarifado-etapa302-virgula-no-resto-das-mensagens.md` (B1706). Só texto; nenhum campo do JSON muda.

- [x] **RN-302.02** — *"Quantidade acima do saldo da reserva: 1,5"* (liberar) e *"… 1,5 UN"* (consumir) — `858b12a0`. Teste: `virgulaNoRestoDasMensagens.api.test.js` (pela rota do liberar).
