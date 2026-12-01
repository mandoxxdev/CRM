# Etapa 293 — A padrao bloqueada na entrega: o material com lote que aceita saldo negativo (D (289) 3) e o segundo automatico (D (278) 2)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_saldo-negativo-e-segundo-automatico-na-padrao-bloqueada.md` (1h45), commit `bf5ae64e`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da 292 (D (289) 3) e, no mesmo codigo, a D (278) 2.
> **Fatia visivel:** nenhum elemento novo na tela — a recusa tem a mesma frase; o que muda e o que fica no historico do material e na requisicao
> depois dela (nada sai; a requisicao nao fica entregue pela metade). Registrado na letra B (B1697).

## Fase 0 — medido (sobre `86f4ca34`, sonda pela rota no scratchpad `e293/repro.js`)

- **D (289) 3 reproduzido (A):** material com lote que aceita saldo negativo (cadastro), padrao P-01 bloqueada; L1 2 em A-01, L2 2 em B-01. R com um
  item de 2, separado 1 de A-01 — L1 e 1 numa rodada automatica. `PUT /entregar [{item, 2}]` → 400 *"⟨material⟩: Localização P-01 está bloqueada"*
  com `SAIDA A-01/L1/1` gravada. `previaDaEntrega` → null. **(A2)** dois itens de 1 ("Sai de" A-01 — L1 e o outro no automatico) → o mesmo.
  **(A3)** o mesmo sem controle de lote → 400 **antes** de baixar (a 278 ja cobre).
- **Causa (D (289) 3):** no material que aceita saldo negativo o motor confere a **padrao** em toda saida sem endereco
  (`registrarMovimentacao`: `saidaDoLoteSemOrigem` exige `!permiteNegativo`, entao cai em `validarLocalizacaoParaMovimento(resolveLocalizacaoSaida)`).
  A parte automatica de material com lote (sem serie) sai pelas fatias de lote da 197 (`lotesParaOAutomatico` + `dividirPorLotes`): **sem
  endereco** no lote sem guarda; com endereco (origem estrita) so no lote com parte guardada (`linhas`). O resto que os lotes nao cobrem vai a
  `baixarSemLote` (fatias da 207 so com guarda sem lote que conta; senao sem endereco). Ninguem confere antes: a 278 deixa o material com lote
  de fora (`semPreviaDaPadrao`), a 283 deixa o que aceita saldo negativo (`lotesAteABloqueada` → null), a 289/292 so pegam a passada 1 e o
  automatico com serie (`soLoteAteABloqueada`).
- **D (278) 2 reproduzido (B):** material sem lote, sem saldo negativo, padrao P-01 bloqueada; A-01 6 (3 guardados por R2), B-01 5. R: item 1
  automatico 4, item 2 automatico 1 → 400 *"… P-01 está bloqueada"* com `SAIDA A-01 3` e `SAIDA B-01 1` gravadas. O 1o automatico sai por fatias
  da 207 (o claim levaria a guarda de R2); o 2o, com B-01 maior, nao leva guarda → sem endereco → a padrao. A 278 confere so o **primeiro**
  automatico do material (`padraoConferida`, `achado`).

## Decisoes

- **B1697** — (1) **D (289) 3:** a conferencia antes da baixa (`soLoteAteABloqueada`) passa a percorrer tambem os pedacos automaticos **sem serie**
  de material **com lote** que aceita saldo negativo (cadastro ou configuracao geral), na ordem do laco junto com os automaticos com serie da 292,
  com a conferencia da padrao do motor (`validarLocalizacaoParaMovimento`, a mesma frase). **So quando o pedaco certamente vai ao motor sem
  endereco:** nenhum lote do material com parte guardada que conte (`lotesParaOAutomatico(..., { todos: true })` sem `linhas`) e nenhuma guarda sem
  lote que conte. Com guarda, as fatias podem sair por endereco — fica de fora (conservador: nunca recusa a mais). Os materiais entram num
  conjunto calculado em `entregarSemTrava` (`autoPelaPadrao`): material com lote, sem item com serie, com pedaco automatico que sobra da '2p'
  simulada (`restoAutomatico`; com '2p' nao simulada fica de fora), padrao que o motor recusa, saldo negativo e sem guarda. A leitura da padrao vem
  primeiro (as outras so com ela recusando). Efeito colateral: a **D (292) 3** (o item sem serie no automatico antes do item com serie, os dois
  pela padrao) passa a nomear o item que o motor alcancaria primeiro.
  (2) **D (278) 2:** a conferencia da 278 passa de "o primeiro automatico do material" para **todos** os automaticos do material, na ordem do laco:
  cada um le as fatias da 207 com o que os anteriores tiram (`tiradoPorLoc` acumulado pelas fatias); o primeiro sem fatias recusa com a padrao.
  O primeiro automatico fica byte a byte como antes (a mesma leitura).
  **Descartado:** recusar o automatico com lote sempre que a padrao esta bloqueada e o material aceita saldo negativo (com guarda no lote a fatia
  sai pela prateleira guardada e passa hoje — seria recusa nova); simular a fila FEFO pedaco a pedaco com guarda (outra leitura, sem caso medido);
  baixar e desfazer (sem transacao; desfazer subtraindo pede a trava inteira — CLAUDE.md); mexer no motor (o motor conferir a padrao no saldo
  negativo e regra da Etapa 239, RN-239.04 — mudar muda o que a entrega e a saida avulsa aceitam, C571 fica separado).

## Regras de negocio

Cenario base (D (289) 3): material com lote, saldo negativo pelo cadastro, padrao P-01 (sem saldo); L1 2 em A-01, L2 2 em B-01; R com um item de 2,
separado 1 de A-01 — L1 e 1 numa rodada automatica; P-01 bloqueada depois. Payload `[{item, 2}]`.

- **RN-293.01** (D (289) 3, um item) — `PUT /entregar` → 400 *"⟨material⟩: Localização P-01 está bloqueada"*; nada baixado (livro sem SAIDA;
  fisico, linhas, entregue e origem intactos). **Antes:** a mesma frase com `SAIDA A-01/L1/1` gravada.
- **RN-293.02** (dois itens) — dois itens de 1, separados numa rodada automatica cada; entregar `[{i1, 1, "Sai de" A-01 — L1}, {i2, 1}]` → 400 com
  a mesma frase, nada baixado.
- **RN-293.03** (configuracao geral) — o base num material **sem** saldo negativo no cadastro, com `permite_saldo_negativo_global = 1` → 400, nada
  baixado.
- **RN-293.04** (controles — nada de recusa nova) — (a) o base com P-01 livre → 200 `[A-01 L1 1, ⟨lote⟩ 1]`; (b) o base sem saldo negativo (o
  automatico sai pelo endereco do lote, livre) → 200; (c) com guarda no lote: so L1, 3 em A-01; R2 separa 1 de A-01 — L1; o base (parte 1 de A-01
  — L1 + 1 automatico) com P-01 bloqueada → 200 (o automatico sai pela prateleira, `SAIDA A-01 L1 1` duas vezes); (d) so a parte (entregar 1) →
  200.
- **RN-293.05** (o nome do item que o motor alcanca, D (292) 3) — configuracao geral de saldo negativo, padroes bloqueadas; material O (lote, sem
  serie) com um item no automatico **antes** de um item do material M (lote e serie, parte de A-01 — L1 + automatico) → 400 *"⟨O⟩: Localização
  ⟨padrao de O⟩ está bloqueada"*, nada baixado. **Antes (292):** nomeava M.
- **RN-293.06** (D (278) 2) — material sem lote, sem saldo negativo, padrao P-01 bloqueada; A-01 6 com 3 guardados por R2 (separacao de A-01), B-01
  5; R: item 1 de 4 e item 2 de 1, separados numa rodada automatica cada; entregar `[{i1, 4}, {i2, 1}]` → 400 *"⟨material⟩: Localização P-01 está
  bloqueada"*, nada baixado. **Antes:** `SAIDA A-01 3` e `SAIDA B-01 1` gravadas.
- **RN-293.07** (controles da 278) — (a) o .06 com P-01 livre → 200; (b) B-01 2 em vez de 5 (o 2o automatico tambem leva guarda e sai por
  prateleira) → 200 `[A-01 3, B-01 1, B-01 1]`; (c) so o item 1 → 200 (o primeiro automatico, como antes).
- **RN-293.10** (Fase 2, achado 1) — o 2o automatico do sem lote nao passa na frente de um pedaco anterior no laco: item 1 do material O (lote,
  saldo negativo, todo automatico), itens 2 e 3 o cenario do .06 no material S → 400 *"⟨O⟩: Localização P-01 está bloqueada"* (o que o motor
  alcanca primeiro — antes desta etapa, recusa do motor sem nada baixado), nada baixado, a previa igual. A recusa do automatico que nao e o primeiro
  do material fica **pendente** e entra na lista da passada 2 de `soLoteAteABloqueada` na posicao do pedaco.
- **RN-293.08** (a previa herda) — `previaDaEntrega` no .01 e no .06 devolve a frase (antes: null); nos controles 200, null.
- **RN-293.09** (sonda diferencial, Fase 5) — cenarios aleatorios (o gerador da 292 com saldo negativo e padrao bloqueada mais frequentes, e um
  gerador sem lote com guarda para a D (278) 2), montados duas vezes da mesma semente sobre `86f4ca34` e sobre a nova: (a) nenhum aceito antes e
  recusado agora; (b) toda recusa nova deixa o estoque intocado; (c) as recusas que ja vinham antes da baixa **pelas conferencias** tem a mesma
  frase. *(Fase 2, achado 2: a 1a versao dizia "as recusas que ja vinham antes da baixa" — **estava errado** para a recusa do proprio motor no
  primeiro pedaco por outro motivo (a regra do dono, por exemplo): a conferencia antes da baixa passa na frente dela com a frase da padrao. O mesmo
  ja acontecia com a 278 e a 289; registrado na B1697. O gerador poe um segundo material antes do primeiro.)*

## Contrato (congelado)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa *"⟨material⟩: Localização ⟨padrão⟩ está bloqueada"* (a) da parte
  automatica de material com lote que aceita saldo negativo, sem guarda no material, e (b) do segundo (ou seguinte) automatico do material sem lote,
  passa a vir **antes** de qualquer baixa. Nada que passava passa a recusar.
- `requisitionService.previaDaEntrega` — sem mudanca de contrato (herda): devolve a frase onde antes devolvia null (RN-293.08). A unica frase
  possivel e a da prateleira bloqueada (`motivoRecusaEndereco` no papel origem nao tem outra).
- `soLoteAteABloqueada(db, planos, origemPorItem, seriesPorItem, { autoPelaPadrao, restoAutomatico })` — interno; o quinto parametro e opcional.

## Tasks

- [x] **T1 (tronco, servidor)** — `e9f56877` — teste `server/tests/api/entregaPadraoBloqueadaSaldoNegativoESegundoAutomatico.api.test.js` 8/8
  (vermelhos sobre HEAD: .01 .02 .03 .05 .06 .08, todos pela foto ou pela frase; .04 e .07 verdes nos dois — sao os controles). **Sabotagens (perl,
  ancora contada = 1, copia no scratchpad, md5 antes/depois/restaurado iguais):** S1 sem incluir o material → .01 .02 .03 .05 .08; S2 sem pular o
  lote com guarda → .04 (c); S3 so o saldo negativo do cadastro → .03 .05; S4 sem acumular o que as fatias anteriores tiram → .07 (b); S5 so o
  primeiro automatico → .06 .08; S6 os automaticos pela padrao no fim da lista → .05. **S7 (sem pular a guarda sem lote) nao derrubou nada —
  inalcancavel pela rota, nao falta assercao:** num material com lote a separacao recusa a origem sem lote, entao nao ha guarda sem lote; mantida
  como defesa (dado antigo).
- [x] **Fase 2** — revisor fresco, sondas executadas (scratchpad `e293-f2/probe.js`, HEAD por gancho no `require`), rodando em paralelo com o T1.
  Achados abaixo; o 1 virou a RN-293.10 (commit da Fase 2).
- [x] **T2** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-293.09) — nada a corrigir; 1 declarado em D (293) 1 (abaixo).
- [x] **T3** — suites sozinhas; fechamento (numeros na Verificacao).

Sem tela: um tronco so.

## Fase 2 (revisor fresco, uma passada, com sondas)

1. **[media, reproduzido, absorvido — `[RN-293.10]`]** a recusa do 2o automatico (a 278 estendida) roda antes das conferencias 283/289/293 e
   passava na frente de um pedaco anterior no laco: item 1 do material O (lote, saldo negativo, todo automatico), itens 2 e 3 o .06 no S — HEAD
   recusava nomeando O sem baixar (o motor no primeiro pedaco); a 1a versao nomeava S. Agora a recusa que nao e do primeiro automatico fica
   pendente e entra na lista ordenada da passada 2 de `soLoteAteABloqueada`. Sabotagem (lancar sempre) → .10.
2. **[media, reproduzido, aceito — B1697]** uma recusa do proprio motor no primeiro pedaco por outro motivo (material de cliente sem OS nem
   projeto) vinha antes de qualquer baixa; com a conferencia nova, a frase da padrao vem antes. O padrao ja existia na 278 e na 289; a RN-293.09 (c)
   foi estreitada dizendo que estava errada. **Descartado:** parar as conferencias no primeiro item que a regra do dono recusa (uma regra so, das
   muitas do motor — nao fecha o caso geral).
3. **[confirmado]** os "Antes" e os controles de todas as RN batem com HEAD (tabela do revisor: .01 com `SAIDA A01/L1 1`; .04a `[A01/L1 1, L1
   sem endereco 1]`; .04c `[A01/L1 1, A01/L1 1]`; .06 com `A01 3` e `B01 1`; .07b `[A01 3, B01 1, B01 1]`).
4. **[confirmado]** a regra (1) e conservadora: a guarda so diminui no laco (itens desta entrega pelo `parteQueFica` fixo; outras requisicoes nao
   mudam; a lista de lotes elegiveis so encolhe); lote bloqueado sai das duas leituras; lote em inspecao com guarda ainda tem `linhas` (fica de
   fora); `lotesParaOAutomatico` recebe `{ todos: true, requisicaoId }`.
5. **[confirmado]** a simulacao da regra (2) e exata; com `cobre = false` o material inteiro fica de fora (ja era o `continue` antes do laco).
6. **[confirmado]** depois da recusa o almoxarife entrega so a parte, ou escolhe outro "Sai de" (B-01 — L2 para as duas), ou entrega o item 1
   sozinho — 200; o item 2 sozinho vira o primeiro automatico e a 278 ja o recusa antes, como hoje. Previa e entrega concordam.
7. **[baixa, redacao]** o contrato da previa (absorvido acima).

## Pontos de atencao

- A ordem no laco: passada 0, passada 1, '2p', passada 2 (`planos` × `pedacos`). A conferencia nova da D (289) 3 entra na lista da passada 2 de
  `soLoteAteABloqueada`, intercalada com os automaticos com serie; a da D (278) 2 fica na conferencia da 278 (antes da 283 e da 289).
- Leituras a mais: so no material com lote e pedaco automatico (uma leitura do material + a da padrao), e as de guarda so com a padrao recusando
  e saldo negativo. Nao usar `saldoDisponivelParaItem` (ha teste que conta as chamadas dela — `entregaDisponivelNegativo` RN-12).
- O fuzz da 207 (`entregaGuardaSemLote`) espia a leitura das guardas sem lote; a extensao da 278 so le a mais com a padrao bloqueada.
- A trava: so le, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava.

## Fase 5 (revisor fresco, adversarial, sondas executadas e mantidas no scratchpad `e293-f5`, fora do repositorio)

**Diferencial (RN-293.09):** 1500 cenarios aleatorios (sementes 11, 12, 13; 500 cada), cada um em dois processos — o `requisitionService.js` de
`86f4ca34` num, o de `b6a4aefb` no outro, pela rota real. Gerador novo (`gen.js` → `dif293.js`): 45% material sem lote (2-3 automaticos, guarda
de outra requisicao 75%), 55% com lote (saldo negativo pelo cadastro 45%, senao pela configuracao geral 35%), padrao bloqueada 50%, um segundo material
em 45% (antes do primeiro em 60%), lote BLOQUEADO 10%. Setup igual nos dois lados; **0 aceitos antes e recusados agora** (nem o inverso); os 502 aceitos
com livro, linhas, series e entregues iguais; 0 frases mudadas (nas recusas antes e depois da baixa); o detalhe da requisicao sem diferenca. Recusas que
moviam estoque: **32 → 7** (25 agora antes de baixar: 22 com lote, 3 sem lote); as 7 restantes, iguais antes e depois: 5 da familia (1) com guarda num
lote (a exclusao conservadora — D (293) 1), 1 de material sem saldo negativo com linha negativa sem endereco (caminho da 239), 1 "Saldo insuficiente".
**Controle positivo:** `sab1` (ignora a guarda) e `sab2` (recusa todo automatico depois do primeiro) acusaram 1 aceito-depois-recusado cada na semente 11
— a sonda alcanca as bordas, ~1 em 500.

**Sondas dirigidas (`probe.js`, antigo × novo):** lote BLOQUEADO com o automatico caindo no resto sem lote (antigo 400 com baixa, novo 400 sem);
`origem_automatica` (400 sem baixa nos dois); segunda rodada (antigo com baixa, novo sem); a pendente antes de um item lote+negativo e com outro
material antes (novo recusa antes, nomeando o mesmo item); a pendente contra um so lote em prateleira bloqueada (igual); controles 200 iguais (padrao
nula; tres automaticos todos com fatias depois do acumulado; a reserva dividindo o segundo; "Sai de" sem lote + dois automaticos).

1. **[media, anterior — declarado em D (293) 1]** familia (1) com guarda que conta em algum lote: a fila FEFO decide se a fatia sai pela prateleira
   guardada ou sem endereco; a conferencia deixa o material de fora e a recusa vem depois de baixar (P1: L1 2 em PA, L2 2 em PB, outra requisicao com 1
   de PA — L1; item de 3 com 1 de PB — L2 + 2 automaticos → 400 com PB/L2 1 e PA/L1 1 baixadas; P4c com a guarda do proprio item e outro material
   antes). Igual antes e depois. A B1697 descartava "seguir a fila FEFO com guarda" por "sem caso medido" — agora medido: 5 em 1500 (contra 22 fechados).
   Proxima tarefa.
2. **[baixa, anterior — D (287)]** nesses casos de fora, a previa diz null e a entrega recusa (o motor no primeiro pedaco).
- Familia (2): nenhum caso que recuse o que o antigo aceitava, nenhum que ainda mova estoque.
- Trava e ordem: nada novo grava (so `dbGet`/leituras), tudo dentro da `entregarSemTrava`, antes do `if (simular)` e da primeira baixa.

## Divergencias do plano

- A Fase 2 foi despachada junto com o T1 (como na 292): o T1 foi escrito e commitado (`e9f56877`) enquanto o revisor lia o plano; o achado 1 virou
  commit proprio (`b6a4aefb`, RN-293.10).
- RN-293.09 (c): a 1a versao dizia "as recusas que ja vinham antes da baixa" — **estava errado** para a recusa do proprio motor no primeiro pedaco por
  outro motivo (Fase 2, achado 2); estreitada e registrada na B1697 / D (293) 2. Na diferencial nao apareceu nenhum caso.
- A B1697 descartava "simular a fila FEFO com guarda" por "sem caso medido" — a Fase 5 mediu 5 em 1500; continua descartado nesta etapa (outra leitura)
  e vira a proxima tarefa.
- A D (289) 3 nao dizia que era o material **com lote**: o sem lote ja recusava antes pela 278 (sonda A3) — dito na spec.
- Fatia visivel: nenhuma, como previsto (os materiais destas recusas nao recebem o numero "o que sai junto" da tela — `anotarEntregavelNaOrdem` so
  simula material com lote sem saldo negativo com prateleira bloqueada).

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (Fase 2 — a recusa pendente, `b6a4aefb`); a Fase 5 nao achou nada a corrigir.
- Achados: Fase 2 — 7 itens (1 absorvido em codigo, 1 aceito e registrado, 4 confirmacoes, 1 de redacao). Fase 5 — 0 a corrigir: 1 declarado (D (293)
  1, anterior), 1 anterior (D (287)). Ruido: 0.
- Paralelismo: um tronco so (sem tela); a Fase 2 rodou em paralelo com o T1; a Fase 5 com a documentacao e as suites leves.
- Defeito que escapou: (preencher na etapa seguinte). Da 292: nenhum apontado.

## Proxima tarefa detalhada — D (293) 1: material com lote que aceita saldo negativo, padrao bloqueada, com guarda que conta em algum lote

- **O defeito (medido na Fase 5 da 293, sonda P1 no scratchpad `e293-f5/probe.js`):** material com lote e saldo negativo, padrao PP bloqueada. L1 2 em
  PA, L2 2 em PB; outra requisicao separa 1 de (PA, L1). Item de 3: 1 separado de (PB, L2) + 2 automaticos → 400 *"… PP está bloqueada"* com PB/L2 1 e
  PA/L1 1 baixadas. A fila FEFO (`lotesParaOAutomatico`) poe L1 (com guarda → `linhas`, fatia com endereco) e depois L2 (sem guarda → fatia sem
  endereco → o motor confere a padrao). `autoPelaPadrao` deixa o material de fora quando **algum** lote tem `linhas`.
- **Caminho provavel:** em vez de "nenhum lote com guarda", simular a fila: para cada pedaco automatico do material (na ordem do laco), ler
  `lotesParaOAutomatico(..., { requisicaoId })` com o que as passadas 0/1 e os automaticos anteriores tiram de cada lote (o `tiradoDoLote` da 283 e a
  conta de `soLoteAteABloqueada`), dividir com `dividirPorLotes` e recusar se alguma fatia sai sem `localizacao_id` (ou o resto sem lote sem fatias
  da 207). Cuidado: a fila e relida na hora de cada pedaco — o lote esvaziado sai da lista; a guarda so diminui (Fase 2 da 293, achado 4).
- **Prova:** a diferencial da 293 (`e293-f5/dif293.js`, `cmp293.js`) — as 5 recusas que ainda movem estoque das sementes 12 (55, 431) e 13 (213,
  259, 446) devem passar a recusar sem mover; 0 aceitos-depois-recusados.
- **Ja pronto, nao reabrir:** `autoPelaPadrao` (sem guarda), a 278 para todos os automaticos com a recusa pendente na ordem do laco, as 289/292.
- Candidatos depois: **C571** (pede decisao — muda o que a entrega aceita; e a D (292) 1), **D (289) 2** (a janela le as series ao abrir), **D (287) 1**.

## Verificacao (rodada depois de `b6a4aefb`, o ultimo commit de codigo, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **705/709 arquivos OK**; os 4 que falham sao os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`). `entregaPadraoBloqueadaSaldoNegativoESegundoAutomatico`
  **9/9**, `entregaComPadraoBloqueada` 12/12, `entregaSerieAutomaticaNaPrateleiraBloqueada` 8/8 e `entregaSoLoteNaPrateleiraBloqueada` 10/10 dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: nao rodado — a etapa nao mexe no cliente.
