# Almoxarifado — Etapa 364: a OS reaberta reserva de novo (C427) e a reserva de outro dono sobre lote bloqueado (B141 (3) do Compras)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 363 (`2026-12-14-almoxarifado-etapa363-devolucao-na-lista-e-no-relatorio.md`). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_devolucao-epi-na-lista-reabrir-os-lote-bloqueado.md` (itens 2 e 3: 1h30 + 1h). Features 22
> (OS) e a RN-PC.18 do Compras. Letra B: **B1801** a **B1805** (almoxarifado) e **B149** (Compras). Execução sem subagentes (pedido desta
> etapa): as revisões das Fases 2 e 5 são minhas. **Mexe em reserva — tronco, sob a trava por material.**

## Medição (Fase 0, 14/12/2026)

### (a) C427 — reabrir a OS

- **Quem fecha e reabre a OS:** uma porta só, `PUT /api/operacional/ordens-servico/:id` (`server/index.js`, `authenticateToken` +
  `checkModulePermission('operacional')`). Ela lê o status anterior, grava o `UPDATE` e, se a OS **entrou** no conjunto fechado
  (`osEncerradaService.entrouNoFechado`: cancelado, cancelada, concluido, concluida, encerrada — `pedidoCompraService.osFechada`), chama
  `liberarReservasDaOs`. Nenhuma outra porta grava o status (medido: `grep "UPDATE ordens_servico SET"`).
- **Como o fechamento solta:** `liberarReservasDaOs` solta as reservas do predicado congelado (`ATIVA`, `MANUAL`, `os_id`, `recebimento_id`
  preenchido) por `stockService.liberarReserva` com o motivo `OS <numero> <status> — material volta ao estoque` (na reserva,
  `motivo_liberacao`; na movimentação `LIBERACAO_RESERVA`, `motivo`, com a quantidade solta). Fora de trava (liberar não pega, B441); depois
  redistribui o solto à fila geral (`reservarLiberacaoParaQuemEspera`, que pega a trava). A reserva solta continua com `os_id` e `recebimento_id`.
- **Reabrir hoje:** o mesmo `PUT` com status aberto não faz nada com reserva — o material solto ficou livre (ou foi para quem esperava).
- **Como se cria a reserva da OS:** `reservaDaOs.reservarParaOsSobTrava` (chegada, inspeção, NC — sob a trava de quem chama): teto = `min(pedido,
  livre de caixa)`, confere o dono (`ownerRules.problemasDoDonoComOs`, avisa em `avisos`), cria por `criarReservaSemTrava` (`sistema`,
  `recebimento_id`, `semExpiracao`, motivo `Compra para a OS <numero>`) e relê a OS (`soltarSeOsFechou`: fechou no meio, solta na hora).
- **Como a Etapa 335 converte:** na liberação do lote, solta a reserva MANUAL da OS até a falta da fila da OS e distribui pelo miolo; a sobra é
  recriada como era. Ou seja: a reserva da OS é posse que **espera** a requisição dela — reabrir a OS volta a ter posse; a requisição que já
  esperava continua convertendo pela aprovação (a 171) ou pela liberação do lote (a 335). Nada disso muda.
- **Trava:** quem reserva pega a trava por material e confere a seção (`materiaisForaDaSecao` → 409 `TRAVA_INCOMPLETA`); o recálculo de
  status fica fora. Reabrir não muda status de requisição (só cria posse).
- **Front:** `OSForm.js` já mostra `aviso` (toast de alerta) e `reservas_liberadas` (toast de info) da resposta do `PUT`.

### (b) B141 (3) — outro dono sobre o lote bloqueado

- `reservaChegadaService.distribuirSemLock`: `podeSair = disponível − lote_impedido + abono`. O abono (Etapas 230/335/337) é só do **próprio**
  dono da fila (`abonoDaOs`: reservas MANUAL da OS; `abonoDoSetor`: as do departamento), até o impedido.
- **Reproduzido antes do conserto:** o próprio teste da 337 trava o limite — `abonoDoDepartamento.api.test.js`, RN-337.04: pedido *Solda* 4 /
  *Pintura* 4, nota 1 (4) no L1 bloqueado → posse da Solda; nota 2 (4) no L2 bom → **requisição da Pintura 0, posse da Pintura 4** (a reserva
  da Solda conta no reservado **e** no impedido). Rodado hoje: verde com `[0, 0, 4, 4]` — o defeito está de pé.
- A reserva não sabe o lote; a nota sim (`recebimentos_material_itens_almoxarifado.lote_id`). A reserva de posse leva a nota (`recebimento_id`).

## Decisões

- **B1801** — o gatilho é a **transição** de fechado para aberto no `PUT` (`saiuDoFechado`, o espelho de `entrouNoFechado`): salvar de novo
  uma OS aberta não reserva nada. **Descartado:** reservar a cada `PUT` com status aberto (dobraria a posse).
- **B1802** — **"o comprado"** = o que os fechamentos soltaram das reservas de compra da OS (as `LIBERACAO_RESERVA` com o motivo do
  fechamento), **menos** o que reaberturas anteriores já reservaram de novo (as `RESERVA` com o motivo *"Compra para a OS <numero> — OS
  reaberta"*), por material e nota de origem. Fecha certo em fechar → reabrir → fechar → reabrir e com a parte já convertida pela requisição
  da OS (a conversão solta com outro motivo — não conta). **Descartado:** recalcular pelo pedido (recebido − consumido pela OS) — outra régua,
  que olharia requisições e saídas da OS (maior que a estimativa, e discordaria do que o fechamento soltou).
- **B1803** — teto = **o livre de caixa agora** (a régua de `reservarParaOsSobTrava`, com a conferência do dono). Não toma de volta o que
  outras requisições reservaram enquanto a OS estava fechada. Sem livre (ou com parte) → reserva o que couber e **avisa** na resposta:
  *"A OS ⟨número⟩ foi reaberta, mas nem todo o material comprado para ela voltou a ser reservado — ⟨código⟩: ⟨reservado⟩ de
  ⟨comprado⟩ ⟨unidade⟩ (o resto não está livre no estoque). Reserve o que faltar pela tela de Reservas do Almoxarifado quando houver saldo."* **Descartado:** tirar a reserva de
  quem a pegou (desfaria reserva de requisição aprovada).
- **B1804** — trava: `comLockDosMateriais` dos materiais soltos pela OS, conferindo `materiaisForaDaSecao`; a conta do "comprado" e o livre
  são lidos **dentro** da seção (dois `PUT` que reabrem juntos não reservam duas vezes). Falha não desfaz o `UPDATE` da OS (como o
  fechamento): 200 com o `aviso`.
- **B1805** — a tela (`OSForm`) mostra *"⟨n⟩ reserva(s) de material de compra refeita(s) para a OS"* (info) e o `aviso` (alerta, já mostrado).
  A resposta só ganha `reservas_refeitas` na reabertura (o contrato das outras transições fica igual — `osEncerradaRotas` o trava).
- **B149 (Compras)** — **o abono de outro dono sobre o lote bloqueado**: na fila da OS e na do departamento (chegada, *Ajustar*, liberação do
  lote), a reserva de posse de **outro** dono (OS ou departamento) **cuja nota trouxe o material num lote hoje impedido** também conta como se
  estivesse no impedido, somada ao abono do próprio dono, até o impedido. **Descartado:** abonar a posse de qualquer dono sem olhar o lote (a
  337 recusou: contaria posse de lote bom como se fosse do bloqueado); abonar na fila geral (fora do escopo da B141 (3); a fila geral não tem
  abono nenhum hoje).

## Regras (RN-364.xx)

- **RN-364.01** — OS cancelada (ou concluída) com reserva de compra solta → `PUT` com status aberto: a reserva volta (nova reserva `ATIVA`,
  `MANUAL`, `os_id`, `recebimento_id` da nota, sem prazo, motivo *"Compra para a OS ⟨n⟩ — OS reaberta"*); resposta `reservas_refeitas: 1`.
- **RN-364.02** — só a transição: aberta → aberta não reserva; fechada → fechada também não.
- **RN-364.03** — teto pelo livre: com parte do material reservada por outro enquanto fechada, reserva o resto e avisa (literal da B1803);
  sem livre, nenhuma reserva e o aviso.
- **RN-364.04** — ciclos: fechar → reabrir → fechar → reabrir deixa a OS com **o mesmo** que tinha (não dobra); a parte convertida pela
  requisição da OS antes de fechar não volta.
- **RN-364.05** — a reabertura sob a trava: a conta e a reserva dentro de `comLockDosMateriais`; **corrida** — uma reserva manual disparada
  enquanto a reabertura segura a seção espera e é recusada; o reservado fecha.
- **RN-364.06** — a regra do dono: material de cliente que não casa com o cliente da OS → não reserva e avisa (a frase de `problemasDoDonoComOs`).
- **RN-364.07** — pela rota (`index.js`): `PUT` cancelado → `PUT` em_andamento devolve `reservas_refeitas: 1` e a reserva nova; as outras
  transições continuam sem a chave.
- **RN-364.08** — tela: `OSForm` mostra o toast *"1 reserva(s) de material de compra refeita(s) para a OS"* e o `aviso`.
- **RN-364.09 (B149)** — *Solda* 4 sobre L1 bloqueado + nota 2 da *Pintura* 4 no L2 bom → a requisição da *Pintura* leva 4 (era 0); a posse
  da Pintura não nasce; a da Solda fica. O mesmo com a posse de uma **OS** sobre L1 e a fila da Pintura.
- **RN-364.10 (B149)** — a posse de outro dono cuja nota está num lote **bom** não abona (medir; se a suíte não alcançar, declarar).

## Contrato (congelado)

- `PUT /api/operacional/ordens-servico/:id` (sem mudança de permissão): na transição fechada → aberta, `200 { message, reservas_liberadas: 0,
  reservas_refeitas: <n>, aviso?: <literal da B1803 e/ou do dono> }`. Outras transições: como hoje.
- `osEncerradaService.saiuDoFechado(anterior, novo)`; `osEncerradaService.reservarDeNovoDaOsReaberta(db, user, osId)` →
  `{ reservas_refeitas, avisos: string[] }`, nunca lança (falha vira aviso); `ganchos.dentroDaReabertura` (teste de corrida).
- `reservaDaOs.reservarParaOsSobTrava(..., { motivo? })` — motivo opcional (padrão o de sempre).

## Tasks (todas `tronco`, uma pessoa)

- [x] **T1 (b)** (`3ff0d0e3`) — teste vermelho (`abonoDeOutroDono.api.test.js` + a RN-337.04 que trava o limite), `distribuirSemLock`. Controle positivo.
- [x] **T2 (a)** (`f1236667`) — teste vermelho (`osReabertaReserva.api.test.js`, harness, com a corrida), serviço, rota; `osEncerradaRotas` (pela rota).
  Controle positivo.
- [x] **T3 (a)** (`964941bb`) — tela `OSForm` (Jest).
- [x] **T4** — vizinhos (`grep -l`) e fechamento; as suítes inteiras das duas etapas.

## Fase 2 — revisão do plano (minha)

- *Erros com literal:* o aviso da B1803 e o do dono; nenhuma recusa nova (a reabertura nunca derruba o `PUT`).
- *RN até o último gesto:* reabrir → (1) a requisição da OS aprovada depois converte a reserva da OS (171, `reservasDaOsParaRequisicao`: o
  predicado aceita a nova — `MANUAL`, `os_id`, `recebimento_id`); (2) a liberação do lote converte (335: reserva MANUAL da OS com a marca da
  nota — a nova leva a marca); (3) o estorno da nota acha a reserva pela marca (B374) — a nova a tem; (4) fechar de novo solta a nova (o
  predicado). Nenhum gesto posterior recusa.
- *Achado:* a OS pode fechar no meio da reabertura (dois `PUT`): `reservarParaOsSobTrava` relê a OS depois de criar (`soltarSeOsFechou`) e
  solta — o "comprado" da próxima reabertura conta a liberação (motivo do fechamento) e a criação (motivo da reabertura): saldo zero, certo.

## Execução (14/12/2026)

- **T1 (b) — `3ff0d0e3`.** Reproduzido **antes** do conserto: o próprio `abonoDoDepartamento` RN-337.04 travava o limite (`[0, 0, 4, 4]`, verde
  hoje = defeito de pé) e o `abonoDeOutroDono.api.test.js` nasceu vermelho nos 3 cenários pela rota, cada um na asserção do alvo: Solda sobre L1 →
  Pintura `[0, 0, 4, 4]`; OS sobre L1 → Pintura `[0, 4, 4]`; Pintura sobre L1 → OS `[0, 4, 4]` (o 3º precisou de dois pedidos: na cascata a OS vem
  antes do departamento). Depois **3/3** e a 337 **5/5**. Controle positivo: sem o abono de outro dono (os 3 + RN-337.03/.04 vermelhos); só na
  fila da OS (2 vermelhos). **O filtro pelo lote da nota não é alcançado pela suíte** (trocar o predicado do lote impedido por `1 = 1` deixou
  `abonoDeOutroDono`, `abonoDoDepartamento` e `loteLiberadoItemDividido` verdes): o teto da fila é o que a nota trouxe fora de lote impedido (e,
  no *Ajustar*, a reserva movida), e isso limita o que o abono a mais poderia dar. Mantido como a forma segura (a 337 recusou abonar posse de lote
  bom) e declarado — regra (2) do controle positivo.
- **Vizinhos (b):** 167 arquivos (`reserva*`, `lote*`, `os*`, `bloqueio*`, `abono*`, `chegada*` + `grep -l` de `reservaChegadaService`,
  `distribuirSemLock`, `ajustar-destino`, workflow do recebimento, status do lote, `destinos`): **166/167** — a falha era `recebimentoComOs`,
  do (a) (abaixo).
- **T2 (a).** `osReabertaReserva.api.test.js` vermelho (13: as funções não existiam) → **13/13**. 6 sabotagens, todas vermelhas no cenário certo:
  sem a trava (a trava e a corrida), sem descontar o refeito (os ciclos: a OS ficava com 16), sem o motivo da reabertura (o motivo e os ciclos),
  sem o aviso (os 5 com falta), a transição errada (`pendente -> em_andamento` virava reabertura), sem a guarda da OS fechada. Pela rota
  (`osEncerradaRotas`, `index.js` de verdade por spawn): +2, **10/10**; sabotagem do ramo da rota → os 2 vermelhos.
- **O achado da varredura:** `recebimentoComOs` (RN-176.06, M5) proíbe o texto `recebimento_id IS NOT NULL` em `osEncerradaService` (guarda contra
  cópia do predicado congelado da reserva ATIVA). A consulta nova lê as reservas **soltas**, não o predicado — reescrita como
  `r.recebimento_id > 0`, com o comentário do porquê; o teste ficou **31/31** sem mudar.
- **T3 (a).** `OSForm` com o toast de `reservas_refeitas`; Jest `Etapa171OS` vermelho (1) → **7/7**; 2 sabotagens (contagem nunca mostrada,
  sempre mostrada) vermelhas.

### Divergências do plano

- **O aviso leva o número da OS** (*"A OS ⟨número⟩ foi reaberta…"*) e a unidade (*"⟨código⟩: 4 de 10 PC"*): o plano tinha a frase sem os dois.
- **A frase do dono na reabertura** termina com *"— a reserva da OS não foi refeita."* (`reservarParaOsSobTrava` ganhou `avisoDoDono`): a da nota
  dizia *"o material entrou livre"*, o que na reabertura não é verdade.
- **RN-337.03 mudou de resultado**, não só de número (ver o commit `3ff0d0e3` e a **B149** do Compras, item 3).

## Verificação final (363 e 364 juntas, uma de cada vez, 14/12/2026)

- `npm run test:api`: **778/780** arquivos — os 2 de Propostas que já falhavam (`BI-T01`, `propostaPdfExigeLogin`).
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- Jest: a rodada inteira foi parada por falta de memória; em duas metades — `src/components/almoxarifado/` **150 suítes / 2160 testes** e o resto
  **172 suítes / 1855 testes**: **322 / 4015**, nenhuma falha.
- `CI=true npx react-scripts build`: **Compiled successfully**.

### Retro

- Os dois itens couberam na estimativa (nenhum passou de 2x). O que pegou foi a varredura de vizinhos, não o teste próprio: `recebimentoComOs`
  (texto proibido no serviço) e, na 363, `epiIntegridade` (a lista de chaves).
- A lista de arquivos do Jest estourou o limite da linha de comando do Windows: dividir por pasta (`--testPathIgnorePatterns`).

## Próxima tarefa detalhada — item 12 da projeção da semana: o botão de entrega de um clique apaga quando a prateleira separada foi bloqueada

Fonte: `docs/estimativas/2026-12/estimativa_2026-12-14_projecao-da-semana.txt`, item 12 (45min) — os itens 1 a 11, 16, 17 e 26/27 já têm etapa
(343 a 364); os próximos na ordem são 12, 13, 14, 15, 18 e 19 (entrega e estoque).

- **O que já existe (medir antes de prometer):** a Etapa 231 (C532, B1517 a B1520) apaga o botão de um clique quando a separação ficou num
  **lote** impedido (`RequisicoesList.js`, comentários das linhas ~258 e ~307; teste `RequisicoesEntregaOrigemImpedida.test.js`). O item 12 é
  a **localização** (prateleira) bloqueada: `localizacoes_almoxarifado.bloqueada` — a separação lê `COALESCE(lc.bloqueada, 0)` em
  `requisitionService.js` (~2752, ~2785, ~2940) e não escolhe prateleira bloqueada, mas a prateleira pode ser bloqueada **depois** de separar.
- **Medir pela rota primeiro:** separar de A-01, bloquear A-01 (Configurações → Localizações), clicar no um clique: a porta recusa (com que
  frase?) ou sai da prateleira bloqueada? Se a porta já recusa, a tarefa é só a tela (o botão apagado com a frase, como o do lote); se a
  porta deixa sair, é defeito de motor e vira o item 13 junto (entrega automática tirando de prateleira bloqueada — 1h45).
- **Contrato que a tela consome:** o detalhe da requisição (`GET /api/almoxarifado/requisicoes/:id`) traz por item a origem da separação; falta
  saber se traz a situação da localização — se não, acrescentar `localizacao_separacao_bloqueada` (aditivo) como a 231 fez com o lote (B1517).
- **Pontos de atenção:** a entrega passa pela trava por requisição e pela por material (CLAUDE.md) — a recusa na porta, se faltar, vai dentro da
  seção, relida; o teste do botão é Jest com mock só na fronteira HTTP (molde: `RequisicoesEntregaOrigemImpedida.test.js`).
