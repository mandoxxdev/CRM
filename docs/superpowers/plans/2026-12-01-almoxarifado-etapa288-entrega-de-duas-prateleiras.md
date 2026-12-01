# Etapa 288 — A entrega do item separado de duas prateleiras confere antes de baixar (C568)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_entrega-de-duas-prateleiras.md` (2h15), commit `a295dd54`. Feature
> `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da 287.
> **Fatia visivel:** a janela "Entregar" e o botao de um clique do item separado de duas prateleiras vem com o que sai (a parte da primeira
> prateleira, por exemplo), nao com a caixa inteira que a entrega recusa; e a recusa, quando vem, vem antes de tirar qualquer peca.

## Fase 0 — medido (sobre `8e2bc3b8`, sondas pela rota no scratchpad)

- **C568 com lote, reproduzido:** L0 3 em A-01, L1 2 em B-02; item de 5 separado 3 de (A-01, L0) e 2 de (B-02, L1); B-02 bloqueada depois →
  um clique de 5: 400 *"⟨material⟩: Localização B-02 está bloqueada"* com `SAIDA A-01 L0 3` gravada. Com o L1 também 3 em X-09 e X-09 e B-02
  bloqueadas: a mesma recusa nomeando **X-09**, A-01 baixada. Com X-09 livre (só B-02 bloqueada): 200, `[A-01 L0 3, (sem endereço) L1 2]`.
  `previaDaEntrega` (287) devolve null nos três (é a porta até antes da primeira baixa).
- **A mesma família sem lote (não registrada antes):** material sem lote, padrão P-01 bloqueada, A-01 3 e B-02 2 separados, B-02 bloqueada
  depois → 400 *"⟨material⟩: Localização P-01 está bloqueada"* com A-01 3 baixada. Com B-02 livre: 200 `[A-01 3, B-02 2]`.
- **Causa:** `entregarSemTrava` põe fora das duas conferências antes da baixa todo material com um item de outras prateleiras
  (`plano.partesPreferidas.length`): a do lote só em prateleira bloqueada (Etapa 283, `foraDaPreviaDoLote`) e a da padrão bloqueada (Etapas
  277/278, `semPreviaDaPadrao`). A sub-passada '2p' (Etapa 270) tira por endereço DEPOIS das passadas 0/1 e ANTES do automático; com a
  prateleira da parte bloqueada, `livreDaParteNaEntrega` dá 0, o pedaço inteiro vai ao automático, e o automático chega ao lote só na
  bloqueada (ou à padrão bloqueada) — depois da passada 0 baixada.
- **O teto do detalhe/Fila** (`tetoAteABloqueada`) devolve null para o item com partes (Fase 5 T1 da 283): a janela oferece a caixa inteira (5).
- **O que a '2p' lê** (`livreDaParteNaEntrega`): prateleira bloqueada ou inativa → 0; senão `min(linha(endereço, lote) − guardas de outras
  caixas no par, livre do lote no automático (todos))`. As guardas usam `guardaQueConta` com `parteQueFicaPorItem` **fixo** antes das
  passadas e `saiuDaOrigemPorItem` (o que a passada 0/1 tirou da origem guardada) — a conta das guardas não muda durante o laço; só o físico
  muda (as baixas das passadas 0/1 e das '2p' anteriores).

## Decisões

- **B1683** — a conferência antes da baixa **simula a '2p'** (`simularOutrasPrateleiras`): por plano, na ordem do laço, cada pedaço
  automático tira de cada parte `min(pedaço, restante, livre simulado)`; o livre simulado é o lido uma vez (as duas componentes de
  `livreDaParteNaEntrega`, com o `saiu` simulado da 283) **menos** o que as baixas anteriores tiram do par (passada 0 no par exato e '2p'
  anteriores) e do lote (passadas 0/1 no lote e '2p' anteriores). O resto de cada pedaço vai às duas conferências como o automático; o que a
  '2p' tira de cada lote entra no `tiradoDoLote` da 283 e o que tira de cada endereço sem lote entra no `tirado` da 278. **Fica de fora (como
  antes)** o material com '2p' em que algum pedaço com origem **não** é par exato (endereço + lote no material com lote; endereço sem lote no
  sem lote): o só lote (passada 1) e o endereço sem lote em material com lote tiram de linhas que a simulação não sabe. **Descartado:** rodar as
  baixas de verdade e desfazer (sem transação no SQLite deste projeto, e o desfazer subtraindo pede a trava inteira — CLAUDE.md); recusar
  sempre que a parte estiver bloqueada (recusaria o caso X-09 livre, 200 hoje).
- **B1684** — o teto do item com partes (`tetoAteABloqueada`) passa a ser `parte + o que a '2p' tira + o que uma baixa alcança antes do lote só
  na bloqueada`, pela mesma simulação (o item sozinho, um clique); `proprio` = **só a parte da origem** (*Fase 2, achado 1: a 1a versão
  dizia "parte + '2p'"; **estava errado** — a '2p' tira do lote que o teto do irmão conta como livre, e a divisão dava 5 e 2 que a porta recusa
  junto; contada como automático, 5 e 0, `[RN-288.11]`*). Sem lote só na bloqueada depois da '2p': null (como antes). Item com origem sem lote em material com lote: null (fora,
  como a porta). **Descartado:** a prévia da porta por busca binária no detalhe (o custo de uma prévia por item em toda abertura e na Fila).
- **B1685** — a Fila na ordem (`dividirAteABloqueadaNaFila`, 283/285) e o ajuste pela prévia (287) **continuam** pulando o material com um item de
  outras prateleiras: dois itens do mesmo material com um deles de duas prateleiras não recebem o número na ordem (cada um mostra o teto
  sozinho) — a porta agora recusa antes de baixar. Declarado em D.

## Regras de negócio

Cenário base (material com lote, padrão P-01 livre): L0 3 em A-01, L1 2 em B-02; R com um item de 5 separado 3 de (A-01, L0) e 2 de (B-02, L1).

- **RN-288.01** (C568) — B-02 bloqueada depois: o um clique de 5 → 400 *"⟨material⟩: Localização B-02 está bloqueada"*; nada baixado (livro
  sem SAIDA, físico 5, entregue 0, as partes e a origem intactas). **Antes:** a mesma frase com `SAIDA A-01 L0 3` gravada.
- **RN-288.02** — o L1 também 3 em X-09; X-09 e B-02 bloqueadas: 400 *"⟨material⟩: Localização X-09 está bloqueada"* (a do motor), nada baixado.
- **RN-288.03** (controle, nada de recusa nova) — B-02 livre: 200 `[A-01 L0 3, B-02 L1 2]`. O L1 também em X-09 **livre**, B-02 bloqueada: 200
  `[A-01 L0 3, (sem endereço) L1 2]` (como antes).
- **RN-288.04** (sem lote) — material sem lote, padrão P-01 bloqueada, A-01 3 e B-02 2 separados, mais C-03 3 livre; B-02 bloqueada depois: o um
  clique de 5 → 400 *"⟨material⟩: Localização P-01 está bloqueada"*, nada baixado. Controle: B-02 livre → 200 `[A-01 3, B-02 2]`.
- **RN-288.05** (prévia herda) — `previaDaEntrega` no cenário da .01 devolve a frase da .01 (antes null).
- **RN-288.06** (teto, fatia visível) — o detalhe do cenário da .01: `saldo_entregavel_lote` **3** e `saldo_entregavel_lote_proprio` 3 (antes
  sem o campo, a janela oferecia 5) — *Fase 2, achado 1: `proprio` e so a origem, a '2p' conta como automatico*; o um clique de 3 → 200 `[A-01 L0 3]`, o item fica com 2 na caixa. A Fila mostra 3. Com B-02 livre: o campo
  não vem (sem lote só na bloqueada — como antes).
- **RN-288.07** (teto, sem lote na parte) — a RN-283.12 continua: 2 do L2 em A-01 e 1 sem lote em C-01, L1 só em B-01 bloqueada: mostra 3 e
  entrega 3.
- **RN-288.08** (dois itens, a ordem do laço) — item 1 (5) do cenário base, item 2 (2) no automático, L2 2 em A-01; B-02 bloqueada: o um clique
  dos dois → 400 com a frase da .01, nada baixado; entregar só o item 2 → 200.
- **RN-288.09** (fora, como antes) — o mesmo material com um segundo item entregue escolhendo "Sai de: lote L1" (só lote): a conferência nova
  não roda (o material fica fora); o resultado é o de antes, byte a byte (a prova é a diferencial).
- **RN-288.10** (sonda diferencial, Fase 5) — cenários aleatórios montados duas vezes da mesma semente, a base `8e2bc3b8` numa árvore e a nova na
  outra: (a) nenhum um clique aceito antes e recusado agora; (b) toda recusa da nova deixa o estoque intocado; (c) o teto novo nunca é maior que
  o maior aceito, e o um clique com o teto novo passa.

## Contrato (congelado)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — as mesmas frases; a recusa do lote só na bloqueada e da padrão bloqueada passa a vir
  **antes** de qualquer baixa também com item de outras prateleiras. Nada que passava passa a recusar.
- `GET /api/almoxarifado/requisicoes/:id` e `GET /api/almoxarifado/fila-separacao` — `saldo_entregavel_lote` /
  `saldo_entregavel_lote_proprio` passam a vir também no item com outras prateleiras quando há lote só em prateleira bloqueada (`proprio` = só a
  parte da origem — Fase 2, achado 1). Nenhum campo novo.
- `requisitionService.previaDaEntrega` — sem mudança de contrato (herda).

## Tasks

- [x] **T1 (tronco, servidor)** — `ea304a0e` — teste `server/tests/api/entregaDeDuasPrateleirasConfere.api.test.js` **12/12** (RN-288.01..08,
  .11..14; vermelhos sobre HEAD: .01, .02, .04, .05, .06, .08, .11); `simularOutrasPrateleiras` + as duas conferências + o teto. **Sabotagens
  (perl, âncora contada, md5 antes/depois/restaurado iguais):** S1 tirar a simulação da conferência do lote → .01 .02 .05 .08 .11; S2 a da padrão →
  .04; S3 sem somar a '2p' ao `tiradoDoLote` → .11; S4 os `autos` sem o resto → .11; S5 `proprio` = origem + '2p' → .11; S6 o teto sem a '2p' →
  .11 e `[RN-283.12]`; S7 sem somar a '2p' sem lote ao `tirado` da 278 → .12; S8 o `primeiro` da 278 sem o resto → .12. **Não derrubam (declarado):**
  S9 tirar a subtração do par (`tiradoPar`) e S10 tirar a componente do lote — nos cenários montados (.13: a origem do irmão no mesmo par e uma peça a
  menos; .14: o lote da parte bloqueado) as conferências anteriores (a E2 da 274 e a do lote impedido da 206) recusam antes, com a frase delas; as
  duas contas ficam pela fidelidade à '2p' real (o mesmo `min` de `livreDaParteNaEntrega`), e a diferencial da Fase 5 mede. S11 (o par exato
  sempre) também não derruba: nenhum cenário com só lote ou leitura junto de um item de duas prateleiras — a diferencial mede.
- [x] **Fase 2** — abaixo.
- [x] **T2** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-288.10) — achado absorvido em `0472e1a2` (abaixo).
- [x] **T3** — suítes sozinhas; fechamento (números na Verificação).

## Pontos de atenção

- O `saiu` da simulação é o `saiuSimuladoDoLote` da 283 (o `qtdComOrigem` dos itens que saem da origem guardada) — o mesmo que a passada '2p'
  verá em `saiuDaOrigemPorItem()` se as passadas 0/1 baixarem tudo.
- A '2p' corre por todos os planos antes de qualquer automático: a simulação tem de terminar a '2p' de todos os itens do material antes de
  montar os `autos` da 283 e o `primeiro` da 278.
- A tela não muda: ela já usa `saldo_entregavel_lote` para o um clique (Etapa 251/283).

## Fase 2 (revisor fresco, uma passada, leitura)

1. **[média, absorvido — `ea304a0e`, `[RN-288.11]`]** `proprio` = origem + '2p' dava ao irmão no automático um número que a porta recusa (item 1 de
   duas prateleiras com B-02 livre, item 2 no automático, o L9 só em X-09 bloqueada: a divisão dava 5 e 2) → `proprio` = só a origem: 5 e 0.
   Observação do revisor, sem mudança: com lote impedido no material, `tetoDaEntregaPeloLote` toma o `proprio` da régua da conferência (206) — o
   menor dos dois, como antes.
2. **[baixa, medido na Fase 5]** descontar do valor somado pode contar a menos o que a '2p' tira quando a linha do par já está "cortada" (guarda
   maior que a linha) — a mesma aproximação do `tiradoDoLote` da 283. Vai para a diferencial (semente com guarda maior que a linha).
3. **[baixa, declarado — D (288)]** o teto supõe uma baixa automática só; com a reserva dividindo o pedaço em dois, o um clique do teto pode ser
   recusado (antes de baixar). O mesmo da 283 (D (283)).
4. **[baixa, absorvido — redação]** o contrato passa a dizer as exclusões que ficam (série, saldo negativo, pedaço com origem que não é par
   exato) e que a frase nomeia o material do pedaço que chega à bloqueada. A 287 (`ajustarNaOrdemPelaPrevia`) não muda: só roda nos materiais que
   a Fila simula, e eles já excluem este.

## Fase 5 (revisor fresco, adversarial, sondas executadas e mantidas no scratchpad, fora do repositório)

**Diferencial (RN-288.10):** 1500 cenários aleatórios (sementes 1 a 3, 500 cada; 1262 com item de duas ou mais prateleiras), cada um montado em dois
processos — o `requisitionService.js` de `8e2bc3b8` injetado no cache do `require` num, o novo no outro — e as entregas mandadas pela rota. Antigo
877 aceitos / 620 recusados; novo 877 / 620. **Nenhum aceito antes e recusado agora**; nos aceitos pelos dois, as saídas são idênticas. 53 recusas
antigas baixavam estoque; **39 agora recusam sem baixar**; as 14 que ainda baixam são idênticas às de antes (13 na exclusão declarada — origem sem
lote em material com lote; 1 sem item de duas prateleiras). Nenhum teto novo maior que o de antes.

1. **[média, reproduzido, absorvido — `0472e1a2`, `[RN-288.15]`]** o teto novo contava a parte da origem como saindo da origem também com a
   prateleira dela bloqueada (a janela manda o item no automático, C570): 35 tetos recusados pelo um clique dos dois jeitos, e em 4 o número baixou
   de um aceito (6, no automático) para um recusado (5). → com a origem bloqueada ou inativa, o teto do item de duas prateleiras é null (o de antes).
   Rodada de novo: 0 por essa causa; sobram 2 de outra causa (a linha da origem reduzida depois da separação; um teto 4 onde passa 3 — o item comum
   tem o mesmo excesso na conta da 283).
2. **[baixa, declarado — D (288) 5]** em 4 cenários o número do detalhe ficou menor que o de antes; o de antes só passava no automático, com a saída
   tirando a peça de uma prateleira bloqueada (o lote que começa numa livre sai inteiro numa saída — anterior); o número novo passa no um clique.
3. **[média, anterior, não mexido]** a entrega não é monótona e o automático tira de prateleira bloqueada (1:118: automático 3 recusado, 4 aceito
   tirando 2 de prateleira bloqueada) — o comportamento documentado da 283 ("o lote que começa numa prateleira livre sai inteiro"); mudar isso muda o
   que "aceito antes" significa. Candidato a etapa própria (registrado como **C571**).
- Lido e não quebrou: a trava (a simulação só lê, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava); as partes
  copiadas na simulação; o `tirado` clonado no teto; a prévia da 287 e o ajuste na ordem coerentes em todos os cenários.

## Divergências do plano

- RN-288.09 (o "só lote" fora) ficou sem teste próprio: provado pela diferencial (nenhuma mudança fora da exclusão).
- RN-288.11 a .15 nasceram nas revisões e nos controles positivos; a RN-288.13/.14 mudaram de frase esperada (as conferências anteriores recusam antes).
- `proprio` = só a origem (Fase 2), não origem + '2p' como o plano dizia.
- A guarda da origem bloqueada no teto (Fase 5) não estava no plano.

## Retro (4 números)

- Rodadas de correção até verde: 2 (Fase 2 — o `proprio`, antes do commit; Fase 5 — a origem bloqueada no teto).
- Achados: Fase 2 — 4 (1 absorvido, 1 medido na Fase 5 e não reproduzido, 2 de redação/D); Fase 5 — 3 (1 reproduzido e absorvido, 1 declarado, 1
  anterior registrado). Ruído: 1 (o achado 2 da Fase 2 — a subtração do valor somado — não se reproduziu em 1500 cenários).
- Paralelismo: tronco num executor; as duas revisões rodaram em paralelo com a documentação.
- Defeito que escapou: (preencher na etapa seguinte). Da 287: nenhum apontado.

## Próxima tarefa detalhada — C567: o "Sai de" escolhido só pelo lote, num lote só em prateleira bloqueada, entra na conferência antes da baixa

- **O defeito (novidades, C567):** *L2* 2 em *A-01*, *L1* 1 só em *B-01* (bloqueada); requisição com 2 (separado de *A-01 — L2*) e 1; **Entregar** os
  dois com o segundo em *"Sai de: lote L1"* (sem prateleira) → *"⟨material⟩: Localização B-01 está bloqueada"* **com as 2 do *L2* já baixadas**.
- **Onde:** `entregarSemTrava` — o pedaço com origem da passada 1 (só lote) vai a `fatiasDoSoLote` (Etapa 267) ou ao motor sem endereço; o motor
  confere o endereço do lote (`validarEnderecoDoLoteNaSaida`, RN-239.01). A conferência do lote só na bloqueada (283) olha só os automáticos.
- **Caminho provável:** antes da primeira baixa, para cada pedaço da passada 1: `fatiasDoSoLote` (só lê) → se cobre, passa; senão, o lote sem
  prateleira livre que cubra → a frase do motor com o código da prateleira bloqueada (a régua `codigoDe` da 283). Provar com a diferencial desta etapa
  (adaptada: "Sai de" só lote nos cenários) que nada aceito antes passa a ser recusado.
- **Pontos de atenção:** o só lote de material com o item de duas prateleiras na mesma entrega deixa o material fora da simulação da '2p' (D (288) 2)
  — ao conferir o só lote, a '2p' depois dele pode ler outra coisa; mantenha a exclusão ou simule a ordem 0 → 1 → '2p' → 2.
- **Já pronto, não reabrir:** a simulação da '2p' (B1683), o teto do item de duas prateleiras (B1684/RN-288.15), a prévia da 287.
- Candidatos depois: **C571** (o automático que tira de prateleira bloqueada — a entrega não monótona), **D (287) 1** (a Fila pela mesma prévia).

## Verificação (rodada depois de `0472e1a2`, cada suíte sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **701/705 arquivos OK**; os 4 que falham são os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`) — nenhum do almoxarifado.
  `entregaDeDuasPrateleirasConfere.api.test.js` **13/13** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: **não rodado** — nenhum arquivo de `client/` mudou nesta etapa (a tela já usa `saldo_entregavel_lote`).
