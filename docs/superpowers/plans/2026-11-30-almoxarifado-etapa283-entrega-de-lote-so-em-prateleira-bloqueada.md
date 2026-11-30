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

- [ ] **T1** (tronco) — teste `entregaLoteSoNaPrateleiraBloqueada.api.test.js` (RN-283.01 a .07), vermelho sobre HEAD.
- [ ] **T2** (tronco) — `cabeAntesDoLoteSoNaBloqueada` (nova, só lê) + marca `so_bloqueado` em `lotesParaOAutomatico` (aditivo); a conferência
  ganha a segunda passada (depois das recusas de lote impedido e E2); `tetoDaEntregaPeloLote` usa a mesma conta quando os dois gatilhos de antes
  não valem. Controle positivo por sabotagem (perl, cópia, md5).
- [ ] **T3** — o teste da 275 (`[RN-275.06 o caminho]`) dizia "o detalhe mostra 1 — declarado, D (275) 1": passa a conferir 0.
- [ ] **T4** — Fase 5 (revisor fresco, adversarial, sonda executada).
- [ ] **T5** — fechamento (`fechar-etapa`, sem 7½ e 8).

## Pontos de atenção

- Só lê, dentro das duas travas que a entrega já segura (a conferência roda nelas); o detalhe e a Fila leem sem trava, como antes. Nenhuma trava
  nova; a ordem requisição → material não muda.
- Não afrouxa a porta: a recusa só antecipa o que o motor recusava no meio do laço.
- Fora: material sem controle de lote (Etapa 276: sai "sem lote"), item com série, o lote com guarda (a fila já só traz o livre das prateleiras
  usáveis).
