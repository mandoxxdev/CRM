# Etapa 289 — O "Sai de" só pelo lote, num lote só em prateleira bloqueada, entra na conferência antes da baixa (C567)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_sai-de-pelo-lote-na-prateleira-bloqueada.md` (2h15), commit `65940ab6`. Feature
> `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da 288.
> **Fatia visivel:** na janela de entrega, a serie de um lote que so tem pecas em prateleira bloqueada vem apagada, com o motivo ao lado (como a
> serie de lote bloqueado, Etapa 232); e a recusa, quando vem, vem antes de tirar qualquer peca.

## Fase 0 — medido (sobre `584b1751`, sonda pela rota no scratchpad `e289/sonda-c567.js`)

- **C567 reproduzido como registrado:** material com lote, L2 2 em A-01, L1 1 so em B-01; R com item 1 (2, separado de A-01 — L2) e item 2 (1,
  separado no automatico); B-01 bloqueada; `PUT /entregar` `[{item 1, 2}, {item 2, 1, lote_id: L1}]` → 400 *"⟨material⟩: Localização B-01 está
  bloqueada"* com `SAIDA A-01/L2/2` gravada.
- **O caminho da tela (nao registrado no C567):** a janela de entrega nunca manda `lote_id` sem `localizacao_origem_id` (`montarItensEntrega`: o
  "Sai de" e sempre um par endereco+lote; a prateleira bloqueada ja vem apagada, Etapa 287). O lote sem endereco nasce das **series**: material
  com serie e lote, "Sai de" no automatico, a serie S3 (do L1, em B-01) marcada → `loteSeries` vira o `loteId` do item (`soLotePendentes`, passada
  1). Mesmo cenario com series S1, S2 (L2, A-01) e S3 (L1, B-01): 400 com `A-01/L2/2` gravada. A lista de series
  (`GET /materiais/:id/series?status=EM_ESTOQUE`) mostra S3 em B-01 sem aviso — a janela deixa marca-la.
- **Causa:** o pedaco da passada 1 (so lote) vai ao motor sem endereco (ou pelas fatias da 267, so prateleira livre); o motor confere o endereco
  de onde o lote comeca a sair (`validarEnderecoDoLoteNaSaida`, RN-239.01: a primeira linha do lote com saldo > folga, as bloqueadas por ultimo)
  — so na hora, depois das passadas 0 baixadas. As conferencias antes da baixa (283 `lotesAteABloqueada`; 277/278 a padrao) olham so a parte
  automatica.
- **O motor recusa exatamente quando:** material sem saldo negativo; na hora do pedaco, nenhuma linha do lote em endereco nao bloqueado (a linha
  sem endereco conta como nao bloqueada — `LEFT JOIN`, `COALESCE(bloqueada, 0)`) tem saldo > folga, e alguma linha bloqueada tem. O codigo e o da
  primeira bloqueada na ordem `(localizacao_id IS padrao) DESC, quantidade DESC, id`.
- **O que muda as linhas do lote antes do pedaco da passada 1:** so as passadas 0 (par exato endereco+lote, origem estrita — o motor confere que a
  linha cobre e tira dela; `stockService` "Etapa 58") e os so lote anteriores (o claim drena as livres primeiro e depois as bloqueadas,
  `bloqueadasPorUltimo`; as fatias da 267 tiram so das livres e so quando cobrem). A '2p' e a passada 2 vem depois.

## Decisoes

- **B1686** — a conferencia antes da baixa **simula as passadas 0 e 1 no lote** (`soLoteAteABloqueada`, so le): por material sem saldo negativo
  com pedaco da passada 1, le as linhas de cada lote citado; tira o que as passadas 0 tiram do par exato (endereco + esse lote); percorre os
  pedacos da passada 1 na ordem do laco: se o livre nao bloqueado e <= folga e ha saldo bloqueado, recusa com a frase do motor
  (*"⟨material⟩: Localização ⟨X⟩ está bloqueada"*), senao tira o pedaco (livres primeiro, depois bloqueadas na ordem do claim). **Conservadora
  (nunca recusa a mais):** o pedaco anterior da passada 0 sem lote, por leitura (`codigo_lido_origem`) ou sem lote em material com lote **nao**
  tira nada da simulacao (o livre simulado fica maior ou igual ao real); o pedaco por leitura nao e conferido (inalcancavel: a leitura sem
  endereco e recusada antes — Fase 2, achado 4). *Esta linha dizia tambem que o pedaco com serie nao tirava nada "porque o motor tira pelas
  series"; **estava errado** (Fase 2, achado 1): a entrega nao pede `saidaPelaSerie` (so a avulsa v2), o motor faz o claim de sempre — o pedaco
  com serie tira igual, `[RN-289.10]`.* Por linha (so as com saldo > folga; a negativa nao conta — Fase 2, achado 2, `[RN-289.05e]`); saldo
  negativo pelo cadastro **ou** pela configuracao geral (achado 3). Roda **depois** das conferencias da 278 e da 283 (as recusas que ja vinham antes da baixa ficam com a
  mesma frase) e antes do `if (simular) return null` (a previa da 287 herda). **Descartado:** baixar e desfazer (sem transacao; desfazer
  subtraindo pede a trava inteira — CLAUDE.md); recusar sempre o lote com prateleira bloqueada (recusaria o lote que tem outra prateleira livre,
  200 hoje, e o C571 — o lote que comeca numa livre e sai inteiro); levar o lote escolhido para a simulacao da 283 (outra ordem: a 283 so anda
  pela parte automatica, depois da '2p').
- **B1687** — a lista de series ganha `lote_so_em_prateleira_bloqueada` (aditivo, a mesma regra do motor: lote com saldo > folga so em
  endereco bloqueado, material sem saldo negativo) e a janela de entrega apaga a serie assim marcada, com o motivo ao lado (o molde da 232 para o
  lote impedido). **Descartado:** tirar a serie da lista (o almoxarife nao saberia por que a serie "sumiu"); conferir na tela o lote drenado por
  outro item da mesma entrega (a porta confere; a tela le as linhas so ao abrir).

## Regras de negocio

Cenario base (material com lote, sem serie, padrao P-01 livre): L2 2 em A-01, L1 1 so em B-01; R com item 1 (2, separado de A-01 — L2) e item 2
(1, separado no automatico); B-01 bloqueada depois.

- **RN-289.01** (C567) — `PUT /entregar` `[{item 1, 2}, {item 2, 1, lote_id: L1}]` → 400 *"⟨material⟩: Localização B-01 está bloqueada"*; nada
  baixado (livro sem SAIDA, fisico, linhas, entregue, origem e partes intactos). **Antes:** a mesma frase com `SAIDA A-01/L2/2` gravada.
- **RN-289.02** (o caminho da tela, com serie) — material com lote e serie: S1, S2 (L2, A-01), S3 (L1, B-01); a mesma R; `[{item 1, 2, series
  S1 S2}, {item 2, 1, serie S3}]` (sem "Sai de") → 400 com a mesma frase, nada baixado (series EM_ESTOQUE).
- **RN-289.03** (a passada 0 drena o lote) — L1 2 em A-01 e 1 em B-01 (bloqueada); item 1 (2, separado de A-01 — L1), item 2 (1, `lote_id` L1) →
  400 *"… B-01 está bloqueada"*, nada baixado.
- **RN-289.04** (dois so lote) — L1 1 em A-01 e 1 em B-01 (bloqueada), L2 2 em C-03; item 1 (2, separado de C-03 — L2), itens 2 e 3 (1 cada,
  `lote_id` L1) → 400 *"… B-01 está bloqueada"* nomeando o material, nada baixado.
- **RN-289.05** (controle, nada de recusa nova) — (a) o base com B-01 livre → 200 `[A-01 L2 2, (B-01 ou sem endereco) L1 1]`; (b) o base com o L1
  tambem 1 em X-09 livre → 200; (c) um so lote de 2 com o L1 1 em A-01 e 1 em B-01 bloqueada → 200 (o lote que comeca numa livre sai inteiro —
  C571, como antes); (d) material que aceita saldo negativo, o base → 200 (o motor nao confere o endereco do lote).
- **RN-289.06** (a previa herda) — `requisitionService.previaDaEntrega(db, R, payload da .01)` devolve a frase da .01 (antes: null).
- **RN-289.07** (a lista de series) — `GET /materiais/:id/series?status=EM_ESTOQUE` no cenario da .02: S3 `lote_so_em_prateleira_bloqueada: true`,
  S1 e S2 `false`; B-01 livre → `false`; o L1 tambem com saldo numa linha livre → `false`; material que aceita saldo negativo → `false`; serie sem
  lote → `false`.
- **RN-289.08** (a janela) — a serie com `lote_so_em_prateleira_bloqueada: true` vem com o checkbox apagado e o texto *" · lote L1 — só em
  prateleira bloqueada: não sai"*, e abaixo da lista *"Séries de lote guardado só em prateleira bloqueada vêm apagadas: só saem depois que a
  prateleira for desbloqueada na tela Localizações."*; a serie sem o campo (ou `false`) fica como antes; a marcada que ficou assim no reler sai das
  escolhidas (o molde da B1525).
- **RN-289.09** (sonda diferencial, Fase 5) — cenarios aleatorios com "Sai de" so pelo lote (e series), montados duas vezes da mesma semente
  sobre `584b1751` e sobre a nova: (a) nenhum aceito antes e recusado agora; (b) toda recusa nova deixa o estoque intocado; (c) as recusas que ja
  vinham antes da baixa tem a mesma frase.

## Contrato (congelado)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa *"⟨material⟩: Localização ⟨X⟩ está bloqueada"* do lote
  escolhido sem endereco passa a vir **antes** de qualquer baixa (fora: material com saldo negativo; pedaco por leitura; e, conservador, o que uma
  serie ou um endereco sem lote tiram antes no mesmo lote). Nada que passava passa a recusar.
- `GET /api/almoxarifado/materiais/:id/series` — campo novo por serie `lote_so_em_prateleira_bloqueada` (boolean; `false` sem lote).
- `requisitionService.previaDaEntrega` — sem mudanca de contrato (herda).

## Tasks

- [x] **T1 (tronco, servidor)** — `f786441b` — teste `server/tests/api/entregaSoLoteNaPrateleiraBloqueada.api.test.js` **9/9** (RN-289.01..07,
  .05e, .10; vermelhos sobre HEAD: .01, .02, .03, .04, .06, .07 — o .01..04 pela foto: a frase ja era a do motor, com `SAIDA` gravada). **Sabotagens
  (perl, ancora contada, md5 antes/depois/restaurado iguais):** S1 tirar a recusa → .01 .02 .03 .04 .06; S2 sem a tirada da passada 0 → .03; S3 sem
  a tirada do so lote anterior → .04; S4 sem as bloqueadas por ultimo → .05 (b); S5 sem a exclusao do saldo negativo → .05 (d); S6 o campo sem o
  `NOT EXISTS` da livre → .07; S7 o campo sem a linha sem endereco como livre → .07 (depois de trocar o cenario: a 1a versao movia a linha e nao
  derrubava); S8 o campo sem o saldo negativo do cadastro → .07; S9 a serie sem tirar (a 1a versao) → .10.
- [x] **T2 (galho, tela)** — `33301bd6` — `RequisicoesEntregaSerieNaPrateleiraBloqueada.test.js` **5/5**; sabotagens C1 (sem a marca) → o
  automatico e o reler; C2 o reler pela regra da 232 → o reler; C3 `!!` no lugar de `=== true` → o `=== true`; C4 sem a precedencia do impedido →
  o impedido; C5 sem a frase → o automatico. As 11 suites `RequisicoesEntrega*` 94/94.
- [x] **Fase 2** — revisor fresco (abaixo).
- [x] **T3** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-289.09) — achado absorvido em `444441f9` (abaixo).
- [x] **T4** — suites sozinhas; fechamento (numeros na Verificacao).

## Fase 2 (revisor fresco, uma passada, leitura)

1. **[media, absorvido — `f786441b`, `[RN-289.10]`]** a premissa "o motor tira o pedaco com serie pelas series" estava errada (a entrega nao
   passa `saidaPelaSerie`, `extended.js:897` e a avulsa v2): com a serie SA (L1, A-01) num item e SB (L1, B-01 bloqueada) noutro, a simulacao
   conservadora nao tirava a SA e deixava a SB recusar depois da baixa. → o pedaco com serie tira igual ao sem serie.
2. **[media, ja coberto — `[RN-289.05e]`]** conferir por linha, nao pela soma (a linha negativa sem endereco zeraria a soma e recusaria o que o
   motor aceita). A implementacao ja era por linha; o cenario entrou.
3. **[baixa, ja coberto — RN-289.07]** o saldo negativo pela configuracao geral: a conferencia usa `saldoDisponivelParaItem` (que ja le os dois) e
   o campo le `permite_saldo_negativo_global`; o cenario entrou.
4. **[baixa, redacao]** o so lote por leitura e inalcancavel (recusado antes); a exclusao fica como defesa.
5. **[media, declarado — D (289) 1]** o pedaco **automatico** com serie e lote (passada 2) vai ao motor do mesmo jeito e pode recusar depois da
   passada 0 (item separado de A-01/L1 1, entregue 2 com S2 do L1 em B-01 bloqueada). A 283 deixa fora o material com serie; levar a passada 2
   com serie para a simulacao pede simular a 2p de material com serie — fica para a proxima.
6. **[baixa]** a diferencial da Fase 5 sorteia series em itens diferentes, linha sem endereco e negativa, a configuracao geral e o resto automatico
   com serie.
7. Lido e confirmado: as fatias da 267 e a passada 0 de par exato tiram o que a simulacao tira; nenhuma recusa a mais.

## Pontos de atencao

- A ordem do laco das baixas: passada 0 de todos os planos, depois passada 1 de todos (na ordem `planos` × `pedacos`) — a simulacao segue a mesma.
- A trava: a simulacao so le, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava.
- O codigo da recusa e o da primeira bloqueada com saldo > folga na ordem do motor (`padrao` primeiro, depois a maior, depois o id), relida
  depois das tiradas simuladas.

## Fase 5 (revisor fresco, adversarial, sondas executadas e mantidas no scratchpad `e289-f5`, fora do repositorio)

**Diferencial (RN-289.09):** 3000 cenarios aleatorios (sementes 11-13 mistas, 21-23 focadas em so lote; 2503 com so lote, 2229 com so lote e
prateleira bloqueada, 613 com serie), cada um em dois processos — o `requisitionService.js` de `584b1751` injetado no cache do `require` num, o novo
no outro. Controle positivo: uma copia sabotada (recusa com qualquer linha bloqueada) acusou 14 aceitos-depois-recusados em 200. Antigo 618 aceitos /
2382 recusados; novo 618 / 2382. **Nenhum aceito antes e recusado agora**, nenhuma frase mudada nas recusas que ja vinham antes da baixa, aceitos com
as mesmas saidas. 78 recusas antigas baixavam estoque; **73 agora recusam sem baixar**; as 5 restantes, iguais antes e depois, eram todas de material
com saldo negativo e a padrao bloqueada (achado 1). A previa mudou em 90 cenarios, sempre para a frase com que a entrega recusa. 390 entregas com serie
marcada pelo campo novo: nenhuma aceita pelo servidor.

1. **[media, reproduzido, absorvido — `444441f9`, `[RN-289.11]`]** material com saldo negativo, padrao bloqueada, so lote depois de outro item: o
   motor confere a **padrao** (nao a prateleira do lote) e recusava com o outro item baixado (fisico 3 → 1). → a mesma conferencia da padrao na
   simulacao, antes de qualquer baixa. Sabotagens S10/S11 → .11. **Diferencial refeita** (1500 cenarios, sementes 11, 12, 21): 0 aceitos antes e
   recusados agora, 0 frases mudadas, 34 de 35 recusas que moviam agora sem mover; a que sobra nao tem so lote (par + planejada + par, material com
   saldo negativo e a padrao bloqueada na parte automatica) — declarada em D (289) 3.
- Lido e nao quebrou: a ordem das conferencias (depois da 278/283, antes do `if (simular)`), a trava (so le, dentro da `entregarSemTrava`), a ordem
  `ordemDoMotor` igual a `ORDEM_LINHAS_DO_LOTE_SQL(true)` (inclusive padrao nula), `fatiasDoSoLote`.

## Divergencias do plano

- B1686 dizia que o pedaco com serie nao tirava nada da simulacao (o motor tiraria pelas series): **estava errado** (Fase 2, achado 1) — a entrega nao
  pede `saidaPelaSerie`; o pedaco com serie tira igual, `[RN-289.10]`.
- RN-289.05e e RN-289.10 nasceram na revisao do plano; o cenario da linha sem endereco da RN-289.07 mudou no controle positivo (S7: mover a linha nao
  derrubava; inserir uma linha sem endereco ao lado da bloqueada derruba).
- A numeracao: RN-289.08 e a tela; RN-289.09 a diferencial (Fase 5); RN-289.10 a da Fase 2; RN-289.11 a da Fase 5.
- O "saldo negativo fica de fora" da B1686 estava incompleto: o motor confere a padrao nesse material (Fase 5); a conferencia entrou.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 2 (Fase 2 — a serie tira igual, antes do commit; Fase 5 — a padrao do saldo negativo).
- Achados: Fase 2 — 7 itens (1 absorvido, 2 ja cobertos com cenario novo, 1 de redacao, 1 declarado em D, 2 de sonda/leitura); Fase 5 — 1 reproduzido
  e absorvido. Ruido: 0.
- Paralelismo: tronco num executor; T2 (tela) contra o contrato depois do tronco; as revisoes rodaram em paralelo com a tela e a documentacao.
- Defeito que escapou: (preencher na etapa seguinte). Da 288: nenhum apontado.

## Proxima tarefa detalhada — D (289) 1: a parte automatica do item com serie e lote entra na conferencia antes da baixa

- **O defeito:** o pedaco **automatico** (passada 2) de item com serie em material com lote vai ao motor com `lote_id` = o lote das series e sem
  endereco (`requisitionService.js`, `baixar`: `seriesPorItem.get(item.id)?.loteSeries`), e o motor confere o endereco do lote
  (`validarEnderecoDoLoteNaSaida`). Exemplo (Fase 2, achado 5): item separado de A-01/L1 (1), entregue 2 com S1 (A-01) e S2 (L1, B-01 bloqueada) → a
  passada 0 esvazia A-01 e o automatico recusa depois de baixar.
- **Caminho provavel:** estender `soLoteAteABloqueada` aos pedacos da passada 2 de item com serie com `loteSeries` (depois de todos os da passada 1 e
  da '2p'). O obstaculo: a '2p' de material com serie (Etapa 270 grava a outra prateleira tambem com serie) tira por endereco antes da passada 2 —
  simular a '2p' de serie (ou excluir o material com '2p') para nao recusar a mais. A 283 deixa o material com serie fora (`foraDaPreviaDoLote`).
- **Prova:** a diferencial da 289 (no scratchpad, fora do repositorio) adaptada para series com quantidade acima do separado.
- **Ja pronto, nao reabrir:** a simulacao do so lote (B1686), o campo da lista de series e a janela (B1687), a previa da 287.
- Candidatos depois: **C571** (o automatico que tira de prateleira bloqueada — muda o que a entrega aceita, pede decisao), **D (287) 1**.

## Verificacao (rodada depois de `444441f9`, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **702/706 arquivos OK**; os 4 que falham sao os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin` — rodados sozinhos depois, os 4 saem
  com 1). `entregaSoLoteNaPrateleiraBloqueada.api.test.js` **10/10** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente (depois de `33301bd6`; a 444441f9 so mexe no servidor): Jest **273/273 suites, 3509/3509 testes**; `CI=true react-scripts build` saida 0.
