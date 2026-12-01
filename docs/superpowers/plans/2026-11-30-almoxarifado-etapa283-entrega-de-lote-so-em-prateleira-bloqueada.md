# Etapa 283 — A entrega de material cujo lote só está em prateleira bloqueada: o detalhe oferece o que a porta aceita, e a porta recusa antes de baixar (D (275) 1)

> Anunciada ao grupo como item 9 ("Prateleira sugerida na requisição e aceita na entrega", 1h). Estimativa:
> `docs/estimativas/2026-11/estimativa_2026-11-30_entrega-de-lote-so-em-prateleira-bloqueada.md` (1h), commit `d1a02098`.
> Feature: `specs/modulo-almoxarifado/05-separacao-picking` (o entregável do detalhe e da Fila; a conferência da entrega). Etapa anterior do
> módulo na entrega: 278.

## Fase 0 — medido antes de prometer (sonda pela rota, sobre `3c615c60`)

`server/tests/api/entregaLoteSoNaPrateleiraBloqueada.api.test.js` (primeiro como sonda), material com controle de lote, padrão P-01, B-01
bloqueada:

| Caso | Estoque | Requisição | Detalhe / Fila | Entrega |
|---|---|---|---|---|
| S1 (o D (275) 1) | L1 3 em A-01, 1 em B-01 | itens 3 (A-01 — L1) e 1 (automático); o item 1 já entregue | item 2: **1 / 1** | 1 → 400 *"⟨m⟩: Localização B-01 está bloqueada"*, nada baixado |
| S3 | L1 1 só em B-01; 2 sem lote em A-01 | 2 (automático) | **2 / 2** | 2 → 400 o mesmo, nada baixado |
| S4 (**achado novo**) | L1 1 só em B-01; L2 2 em A-01 | 3 (automático) | **3 / 3** | 3 → 400 o mesmo **depois de baixar 2 do L2** (SAIDA no livro, entregue 2) |
| S2 (passa) | L1 1 só em B-01; L2 2 em A-01 e 1 em B-01 | 3 (automático) | 3 / 3 | 3 → 200 (o L2 começa em prateleira livre e drena a bloqueada, Etapa 239) |

**O D (275) 1 estava certo como escrito, e era só a ponta:** o mesmo lote "só em prateleira bloqueada" faz a recusa vir **depois** da baixa
quando outro lote cobre só parte (S4) — a classe do C560/C561/C562 (recusa que move estoque). Registrado como **C565** (achado e resolvido aqui).

**De onde vem:** `lotesParaOAutomatico` põe o lote sem guarda que só tem saldo em prateleira bloqueada no **fim** da fila (Etapa 239, RN-239.07);
quando os lotes livres não cobrem, a fatia vai a ele e o motor recusa (`validarEnderecoDoLoteNaSaida`, RN-239.01). O resto sem lote nunca é
alcançado (S3). A conferência (`conferirAutomaticoPeloLote`) só recusa antes com lote impedido ou guarda de outra caixa (E2); o teto do detalhe
e da Fila (`tetoDaEntregaPeloLote`) só existe nesses mesmos dois gatilhos — fora deles devolvia null (o número de antes).

## Regras de negócio

Material com controle de lote, sem série; "lote só na bloqueada" = lote elegível, sem guarda que conte, com todo o saldo positivo em prateleira
bloqueada (o `soBloqueado` da 239). **Cabe antes da bloqueada** = Σ dos outros lotes da fila do automático (o saldo deles, inteiro — a parte
bloqueada de um lote que começa em prateleira livre sai, S2) menos o que os pedaços com origem tiram de cada um. Sem lote só na bloqueada: nada muda.

- **RN-283.01** (S1) — O item que só tem o lote na bloqueada para sair: detalhe e Fila **0**; a entrega continua 400 com a frase de sempre, nada
  baixado.
- **RN-283.02** (S4) — Lote livre cobrindo só parte: detalhe e Fila = **o que o lote livre cobre** (2); entregar 3 → 400 com a frase do motor
  **antes de qualquer baixa** (livro vazio, entregue 0, status igual); entregar 2 → 200, do L2.
- **RN-283.03** (S3) — O saldo sem lote não entra na conta (o automático chega ao lote bloqueado antes dele): detalhe e Fila 0; entrega recusa,
  nada baixado.
- **RN-283.04** (S2, controle) — O lote que começa em prateleira livre conta inteiro: detalhe e Fila 3; entrega 3 → 200.
- **RN-283.05** (controle) — S1 com B-01 livre: detalhe 1, a entrega passa.
- **RN-283.06** (integração, dois itens) — S4 com dois itens do material (2 e 1, automático): os dois juntos → 400 antes de baixar; só o
  primeiro → 200; depois o segundo mostra 0.
- **RN-283.07** — Precedência: lote impedido (frase da 206) e guarda de outra caixa (E2 da 273) continuam valendo antes desta regra.

## Contrato (congelado)

Nenhuma rota, coluna nem campo novo.

- `GET /api/almoxarifado/requisicoes/:id` — `quantidade_entregavel`/`saldo_entregavel` (e `saldo_entregavel_lote`, aditivo que já existia) passam
  a ter o teto acima quando há lote só na bloqueada.
- `GET /api/almoxarifado/fila-separacao` — `entregavel` idem (mesma função).
- `PUT /api/almoxarifado/requisicoes/:id/entregar` — a recusa nova é a frase de sempre do motor com o nome do material, status 400, **antes**
  da alçada e de qualquer baixa: `"<material_nome>: Localização <código> está bloqueada"` (o código é a primeira linha do lote na ordem do
  motor — bloqueadas, a padrão primeiro, a maior, o id).

## Tasks

- [x] **T1** (tronco) — `f0caaab0` (4 vermelhos sobre HEAD na primeira versão; 12 cenários no commit) — teste `entregaLoteSoNaPrateleiraBloqueada.api.test.js` (RN-283.01 a .07), vermelho sobre HEAD.
- [x] **T2** (tronco) — `f0caaab0`. **Divergiu do plano:** em vez de `cabeAntesDoLoteSoNaBloqueada` + marca `so_bloqueado`, `lotesAteABloqueada` + `simularAteABloqueada` (a Fase 2 mostrou que uma baixa anterior drena a livre de um lote e a seguinte o encontra só na bloqueada: a conta por soma não bastava). Texto original: `cabeAntesDoLoteSoNaBloqueada` (nova, só lê) + marca `so_bloqueado` em `lotesParaOAutomatico` (aditivo); a conferência
  ganha a segunda passada (depois das recusas de lote impedido e E2); `tetoDaEntregaPeloLote` usa a mesma conta quando os dois gatilhos de antes
  não valem. Controle positivo por sabotagem (perl, cópia, md5).
- [x] **T3** — `f0caaab0`. — o teste da 275 (`[RN-275.06 o caminho]`) dizia "o detalhe mostra 1 — declarado, D (275) 1": passa a conferir 0.
- [x] **T4** — rodada (achados e tratamento na seção "Fase 5" abaixo; correção em `af78ea24`). — Fase 5 (revisor fresco, adversarial, sonda executada).
- [x] **T5** — `b63af06c` (documentação), `e173967c` (estimativa). — fechamento (`fechar-etapa`, sem 7½ e 8).

## Pontos de atenção

- Só lê, dentro das duas travas que a entrega já segura (a conferência roda nelas); o detalhe e a Fila leem sem trava, como antes. Nenhuma trava
  nova; a ordem requisição → material não muda.
- Não afrouxa a porta: a recusa só antecipa o que o motor recusava no meio do laço.
- Fora: material sem controle de lote (Etapa 276: sai "sem lote"), item com série, o lote com guarda (a fila já só traz o livre das prateleiras
  usáveis).

## Fase 5 — revisor fresco (adversarial, sonda executada) e o que virou cada achado

O revisor rodou um diferencial pela rota (300 cenários aleatórios, serviço de `f0caaab0~1` × `f0caaab0`): **nenhuma entrega que passava antes
passou a ser recusada**. Achados:

- **T1 (regressão do `f0caaab0`, corrigida em `af78ea24`).** Item separado de duas prateleiras — 2 do *L2* em *A-01* (a origem) e 1 **sem lote**
  em *C-01* (a outra prateleira da caixa, Etapa 270) — com o *L1* só em *B-01* bloqueada: o detalhe e a Fila mostravam **2** e a entrega aceitava
  **3** (a parte de *C-01* sai por endereço antes do automático). `tetoAteABloqueada` ignorava as outras prateleiras ('2p'). **Agora** devolve
  null (o número de antes) quando o item tem outras partes efetivas — a mesma exclusão da prévia da porta (Fase 2, achado 5). Teste
  `[RN-283.12]`; sabotagem (tirar a guarda) derruba só ele.
- **T6 (corrigida em `af78ea24`).** Dois itens do mesmo material (4 e 3; *L1* 2 só em *B-01*, *L2* 2 em *A-01* e 3 em *B-01*, 2 sem lote): a Fila
  dividia o teto somado (`dividirTetoDoLote`) e mostrava **4 e 1**; juntos, a porta recusava (a 1ª baixa leva 2 de *A-01* e 2 de *B-01*; a 2ª
  encontra o *L2* só na bloqueada). **Agora** a Fila passa os itens do mesmo material por `dividirAteABloqueadaNaFila`: o um clique de cada item
  tira da guarda dele e as partes automáticas são baixas simuladas em sequência, na ordem do pedido (`baixarNaSimulacao`, a mesma da porta) —
  cada item leva até o que uma baixa alcança depois das anteriores (4 e 0; no caso da RN-283.08, 1 e 0). Só diminui o número. Testes
  `[RN-283.13]`, `[RN-283.13b]`; sabotagem (tirar a chamada) derruba os dois e o `.14`.
- **T5 (corrigida em `af78ea24`).** A prévia nomeava outra prateleira bloqueada que não a do motor (*B-01* em vez de *C-01*): a simulação mantinha
  a ordem da 1ª fila (o lote que começou livre na frente), e o motor refaz a fila por vencimento. **Agora** cada grupo (com livre / só na
  bloqueada) vai na ordem de vencimento (`fefo` lido de `listarLotesDoMaterial`). Teste `[RN-283.14]`; sabotagem (ordem neutra) derruba ele
  **pela asserção da frase** (`Z274B-01` em vez de `Z274C-01`).
- **T2 (declarado, não corrigido — D (283) 1, agora medido).** A parte automática do item dividida em duas baixas (a reserva e o que passa dela):
  o teto conta uma baixa só (mostra 3) e a porta recusa antes de baixar (sonda do revisor: 400, livro vazio).
- **T3 (anterior à etapa; registrado como C567, não corrigido).** "Sai de" só pelo lote (sem prateleira) num lote que só está em prateleira
  bloqueada, com outro item antes na mesma entrega: a recusa vem depois de baixar o outro item (igual antes e depois do `f0caaab0`).
- **Detalhe com dois itens (achado desta rodada; registrado como C566).** A janela de entrega do detalhe pré-preenche pela conta somada da tela
  (`maxEntregaNaTela` com `saldo_entregavel_lote` = o teto do item sozinho): no caso do T6 ela sugere 4 e 1, e a porta recusa antes de baixar. A
  Fila já mostra 4 e 0. Consertar mexe na tela — a próxima tarefa.
- **Lacunas de teste fechadas:** bloqueada em *C-01* e não só em *B-01* (`[RN-283.14]`, `[RN-283.15]`); o '2p' (`[RN-283.12]`); a Fila com dois
  itens do mesmo material (`[RN-283.13]`, `[RN-283.13b]`, `[RN-283.14]`).

Sondas do revisor re-rodadas sobre a correção: T1 3/3 e entrega 3 (200); T5 recusa nomeando *SC-01*, livro vazio; T6 Fila [4,0] e [1,0];
diferencial de 300 cenários: nenhuma entrega que passava passou a ser recusada, e a Fila só diminui (nunca passa do detalhe); entregar junto o que a Fila mostra: 112 passam e 11 recusam (com `f0caaab0`: 99 e 24) — os 11 recusavam igual antes (a reserva dividida da D (283) 1, a E2 e a origem bloqueada).

## Próxima tarefa detalhada — C566: a janela de entrega do detalhe pré-preenche o que a Fila mostra

- **O defeito:** `quantidadesIniciaisEntrega` (`client/src/components/almoxarifado/RequisicoesList.js`) divide `saldo_entregavel_lote` (o teto do
  item **sozinho**) entre os irmãos do mesmo material somando o que cada um tira; com o lote só na bloqueada, a 2ª baixa pode encontrar um lote
  drenado (T6) e a soma promete mais do que a porta aceita junto.
- **Contrato proposto (aditivo):** `GET /api/almoxarifado/requisicoes/:id` ganha por item `saldo_entregavel_na_ordem` (número, só quando a regra
  vale) = o resultado de `dividirAteABloqueadaNaFila` sobre os itens da requisição na ordem do pedido (a mesma função da Fila, sem mudar). A tela
  pré-preenche `min(maxEntregaNaTela(...), saldo_entregavel_na_ordem)`; o máximo digitável (`maxHoje`) não muda — digitar acima continua
  recusado pela porta, antes de baixar.
- **Pontos de atenção:** os campos do item sozinho (`quantidade_entregavel`, `saldo_entregavel*`) não mudam (vários testes os ancoram); Jest da
  tela (`RequisicoesList`) com `</dev/null`; o caso do item com '2p' fica fora como na Fila.
- **Já pronto, não reabrir:** a prévia da porta (`simularAteABloqueada`), o teto do item sozinho (`tetoAteABloqueada`) e a divisão da Fila.

## Verificação (rodada depois de `af78ea24`)

- `entregaLoteSoNaPrateleiraBloqueada.api.test.js`: **17/17**; `entregaDosDoisItensDoLote` 6/6, `saidaLotePrateleiraDoLote` 14/14,
  `entregaLoteImpedido` 33/33, `entregaComPadraoBloqueada` 12/12.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `npm run test:api` (suíte inteira, sozinha): **695/699 arquivos OK**; os 4 que falham são os aceitos, de outro desenvolvedor (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`, `propostaModeloPortao`) — nenhum do almoxarifado.
- Cliente: não mudou nesta etapa (nem o Jest nem o build da tela foram rodados — nada a verificar ali).
