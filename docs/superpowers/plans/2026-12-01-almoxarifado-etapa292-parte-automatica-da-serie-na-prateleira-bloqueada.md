# Etapa 292 — A parte automatica do item com serie e lote entra na conferencia antes da baixa (D (289) 1)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_parte-automatica-da-serie-na-prateleira-bloqueada.md` (1h15), commit `4047e594`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. "Proxima tarefa detalhada" do plano da 289 (a 290 e a 291 apontam para ela).
> **Fatia visivel:** nenhum elemento novo na tela — a recusa tem a mesma frase; o que muda e o que fica no historico do material e na requisicao
> depois dela (nada sai; a requisicao nao fica entregue pela metade). Registrado na letra B (B1696).

## Fase 0 — medido (sobre `9c2670a8`, sonda pela rota no scratchpad `e292/repro.js`)

- **Reproduzido:** material com lote e serie, padrao P-01 livre; L1: S1 em A-01 (1), S2 em B-01 (1). R com um item de 2: separado 1 de A-01 — L1
  e 1 numa rodada automatica; B-01 bloqueada. `PUT /entregar` `[{item, 2, serie_ids [S1, S2]}]` (sem "Sai de") → 400 *"⟨material⟩: Localização
  B-01 está bloqueada"* com `SAIDA A-01/L1/1` gravada, S1 `ENTREGUE`, item entregue 1, a origem da separacao zerada. `previaDaEntrega` → null.
- **O mesmo com saldo negativo** (o material aceita, P-01 bloqueada, B-01 livre) → 400 *"… Localização P-01 está bloqueada"* com a mesma SAIDA
  gravada: o motor confere a **padrao** na saida pelo lote sem endereco desse material (a RN-289.11, na passada 2).
- **Causa:** o pedaco automatico (passada 2) do item com serie vai ao motor com `lote_id` = o lote das series e sem endereco (`baixar`:
  `seriesPorItem.get(item.id).loteSeries`); o motor confere o endereco de onde o lote comeca a sair (`validarEnderecoDoLoteNaSaida`, RN-239.01) so
  na hora, depois da passada 0 baixada. `soLoteAteABloqueada` (289) simula so os pedacos da passada 1; a 283 (`foraDaPreviaDoLote`) e a 278
  (`semPreviaDaPadrao`) deixam o material com serie de fora.
- **Quando existe o pedaco automatico com serie:** so com a origem planejada aplicada a **parte** (`qtdComOrigem = min(qty, parte)` < qty): a
  caixa maior que a parte (rodada automatica ou de outro par depois da origem) ou a segunda rodada acima do separado. Sem planejada, as series sem
  "Sai de" viram so lote inteiro (`qtdComOrigem = qty`, passada 1 — ja coberto pela 289); com "Sai de" escolhido, `qtdComOrigem = qty` (passada 0).
- **O caminho do pedaco no laco:** a passada 2 de item com serie e lote nao entra em nenhum ramo especial (as fatias da 197 e da 207 sao sem
  serie; a 252 e sem lote; a 267 e passada 1) — vai inteiro a `baixar(plano, pedaco, q, null)`: o claim de sempre no lote, livres primeiro e depois
  as bloqueadas (`bloqueadasPorUltimo`), a mesma conta do so lote da 289.
- **O que tira do lote antes desse pedaco, no laco:** passada 0 (par exato — ja simulado), passada 1 (so lote — ja simulado), a '2p' (so de item
  **sem** serie: `partesPreferidas` vazio com serie) e os pedacos automaticos anteriores na ordem `planos` × `pedacos` (com serie e lote: o claim de
  sempre; sem serie: fatias por lote da 197 / sem lote da 207).

## Decisoes

- **B1696** — a conferencia antes da baixa (`soLoteAteABloqueada`) passa a percorrer tambem os pedacos **automaticos** de item com serie com lote
  das series (`seriesPorItem.get(id).loteSeries`), **depois** de todos os da passada 1, na ordem do laco (`planos` × `pedacos`), com a mesma conta:
  recusa com a frase do motor se o livre nao bloqueado do lote <= folga e ha saldo bloqueado; senao tira (livres primeiro). No material que aceita
  saldo negativo, a mesma conferencia da padrao da RN-289.11. **Conservadora (nunca recusa a mais):** a '2p' e o automatico **sem** serie de outros
  itens do mesmo material **nao** tiram nada da simulacao — so poderiam tirar das linhas do lote; sem eles o livre simulado fica maior ou igual ao
  real, e o bloqueado simulado tambem (se a simulacao recusa, o livre real tambem e zero e o lote real ou recusa no endereco ou nao cobre — recusa
  de qualquer jeito). Roda no mesmo lugar (depois da 278 e da 283, antes do `if (simular) return null` — a previa da 287 herda). **Descartado:**
  simular a '2p' e o automatico sem serie (outra leitura — guarda das outras requisicoes, FEFO, fatias da 207 — sem ganho: so antecipariam recusas
  que hoje ja vem depois da baixa, sem tirar nenhuma da porta); baixar e desfazer (sem transacao; desfazer subtraindo pede a trava inteira —
  CLAUDE.md); recusar sempre que a serie marcada esta em prateleira bloqueada (a serie nao diz de que linha o claim tira: com o L1 tambem numa
  livre, a entrega passa hoje — 200, seria recusa nova). *A proxima tarefa da 289 dizia que a '2p' de material com serie tinha de ser simulada
  "para nao recusar a mais"; **estava errado**: a '2p' so tira, e nao simular o que tira so recusa a menos.*
  *Fase 2 (achado 2): o argumento acima cobre pedacos que **nao existem**: `controle_serie` e do material, e todo item de material com serie manda
  `serie_ids` (senao 400 antes de tudo) — entao no material deste caso nao ha '2p' (`partesPreferidas` vazio com serie) nem automatico sem serie;
  o item com serie sem lote sai pelo claim sem lote, que nao toca as linhas do lote. A simulacao e **exata** nas linhas do lote. A unica tirada que
  ficava de fora era a passada 0 confirmada pela etiqueta lida (`og.lido`) — conservadora, mas reproduzida como recusa depois da baixa (o "Sai de"
  lido de A-01 num item e o automatico do mesmo lote noutro): entrou, `[RN-292.09]`.*
- **Fatia visivel (B1696, parte 2):** nenhum elemento novo na tela. A janela de entrega ja apaga a serie do lote so em prateleira bloqueada
  (B1687); o caso daqui (o lote esvaziado pela parte separada do proprio item) e o da D (289) 2 — a janela le as linhas ao abrir. **Descartado:**
  apagar na janela a serie que esta numa prateleira bloqueada (mesmo motivo acima — recusaria o que passa).

## Regras de negocio

Cenario base (material com lote e serie, sem saldo negativo, padrao P-01 livre): L1 S1 em A-01 (1), S2 em B-01 (1); R com um item de 2, separado
1 de A-01 — L1 e 1 numa rodada automatica; B-01 bloqueada depois. Payload `[{item, 2, serie_ids [S1, S2]}]`.

- **RN-292.01** (D (289) 1) — `PUT /entregar` → 400 *"⟨material⟩: Localização B-01 está bloqueada"*; nada baixado (livro sem SAIDA; fisico,
  linhas, entregue, origem e series intactos). **Antes:** a mesma frase com `SAIDA A-01/L1/1` gravada e S1 `ENTREGUE`.
- **RN-292.02** (a passada 1 de outro item drena o livre) — L1 tambem 1 em X-09 (S3); um segundo item de 1, separado numa rodada automatica,
  entregue com S3 (so lote L1, passada 1) → 400 com a mesma frase, nada baixado. Controle: sem o segundo item → 200 (o automatico sai de X-09).
- **RN-292.03** (dois automaticos com serie no mesmo lote) — L1: A-01 2 (S1, S2), X-09 1 (S3), B-01 1 (S4, bloqueada); itens 1 e 2 de 2 cada,
  cada um separado 1 de A-01 — L1 e 1 numa rodada automatica; entregar `[{item 1, [S1, S3]}, {item 2, [S2, S4]}]` → as passadas 0 esvaziam A-01, o
  automatico do item 1 leva X-09, o do item 2 so acha B-01 → 400 com a mesma frase, nada baixado.
- **RN-292.04** (controles — nada de recusa nova) — (a) o base com B-01 livre → 200 `[A-01 L1 1, B-01 L1 1]`; (b) o base com o L1 tambem 1 em
  X-09 livre (S3), entregando [S1, S2] → 200 (o automatico sai de X-09); (c) o lote que comeca numa livre: L1 A-01 2 (S1, S2), B-01 1 (S3, **bloqueada**), item
  de 3 separado 1 de A-01 e 2 numa rodada automatica, entregue [S1, S2, S3] → 200 (o automatico tira A-01 e depois B-01 — C571, como antes);
  (d) material que aceita saldo negativo, o base → 200.
- **RN-292.05** (saldo negativo com a padrao bloqueada) — o base num material que aceita saldo negativo, B-01 livre e P-01 bloqueada → 400
  *"⟨material⟩: Localização P-01 está bloqueada"*, nada baixado. **Antes:** com `SAIDA A-01/L1/1` gravada.
- **RN-292.06** (a previa herda) — `requisitionService.previaDaEntrega(db, R, payload)` no cenario da .01 devolve a frase (antes: null); com B-01
  livre, null.
- **RN-292.07** (segunda rodada) — L1: S1 em A-01, S2 em B-01; o item de **3** separado 1 de A-01 — L1 e entregue 1 (S1); entra mais 1 do L1 em
  A-01 (S5) e o item e separado 1 de novo de A-01 — L1; a segunda rodada entrega 2 com [S5, S2] (acima do separado: a parte 1 na passada 0, 1
  automatico) com B-01 bloqueada → 400, nada baixado; controle B-01 livre → 200. *(A 1a versao dizia "o item de 2": **estava errado** (Fase 2,
  achado 1) — com 1 entregue o pendente de um item de 2 e 1, e a segunda rodada de 2 e recusada antes de tudo pelo maximo. O teste ja usava 3.)*
- **RN-292.09** (Fase 2, achado 2) — o "Sai de" confirmado pela etiqueta lida tambem tira do lote: L1 A-01 2 (S1, S2), B-01 1 (S3); item 1 de 1
  separado de A-01 — L1, entregue com "Sai de" A-01 — L1 e a etiqueta de A-01 lida (S1); item 2 de 2 separado 1 de A-01 — L1 e 1 numa rodada
  automatica, entregue [S2, S3]; B-01 bloqueada → 400 *"… B-01 está bloqueada"*, nada baixado (antes: as duas de A-01 baixadas); controle → 200.
- **RN-292.08** (sonda diferencial, Fase 5) — cenarios aleatorios com series e parte automatica, montados duas vezes da mesma semente sobre
  `9c2670a8` e sobre a nova: (a) nenhum aceito antes e recusado agora; (b) toda recusa nova deixa o estoque intocado; (c) as recusas que ja vinham
  antes da baixa tem a mesma frase.

## Contrato (congelado)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa *"⟨material⟩: Localização ⟨X⟩ está bloqueada"* da parte
  automatica do item com serie e lote passa a vir **antes** de qualquer baixa (fora, conservador: o que a '2p' e o automatico sem serie de outros
  itens tiram antes no mesmo lote). Nada que passava passa a recusar.
- `requisitionService.previaDaEntrega` — sem mudanca de contrato (herda).
- `soLoteAteABloqueada(db, planos, origemPorItem, seriesPorItem)` — interno; o quarto parametro e opcional (sem ele, a conta da 289).

## Tasks

- [x] **T1 (tronco, servidor)** — `7aa25917` — teste `server/tests/api/entregaSerieAutomaticaNaPrateleiraBloqueada.api.test.js` **7/7**
  (vermelhos sobre HEAD: .01 .02 .03 .05 .06 .07, todos pela foto — a frase ja era a do motor, com a SAIDA da parte gravada; a .07 provou que a
  segunda rodada gera o pedaco automatico). **Sabotagens (perl, ancora contada = 1, copia no scratchpad, md5 antes/depois/restaurado iguais):**
  S1 sem os pedacos automaticos com serie → .01 .02 .03 .05 .06 .07; S3 sem tirar o automatico anterior → .03; S4 sem as bloqueadas por ultimo →
  .02 (o controle 200) e .04, e a .05 da 289. **S2 (os automaticos antes da passada 1) nao derrubou nada — invisivel, nao falta asserção:** as
  series marcadas estao EM_ESTOQUE no lote, entao a soma dos pedacos que tiram de um lote nunca passa do saldo dele, e cada pedaco tira das livres
  primeiro; a ordem so muda qual pedaco recusaria, nao se ha recusa. Mantida a ordem do laco (a frase nomeia a prateleira na mesma hora que o
  motor). S5 (o automatico sem serie entrando) nao foi aplicada: o pedaco sem serie nao tem lote a priori (a 197 escolhe por FEFO na hora) —
  nao ha como escreve-lo na mesma conta; fica com a diferencial.
- [x] **Fase 2** — revisor fresco, com sondas executadas (scratchpad `e292-f2/probe.js`), rodando sobre o codigo ja commitado (`7aa25917` — a
  revisao foi despachada junto com o T1; o desvio esta nas divergencias). Achados abaixo; o 2 virou a RN-292.09 (`ad6d9c91`).
- [x] **T2** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-292.08) — nada a corrigir; 1 declarado em D (292) 3 (abaixo).
- [x] **T3** — suites sozinhas; fechamento (numeros na Verificacao).

Sem tela: nada a paralelizar (um tronco so).

## Fase 2 (revisor fresco, uma passada, com sondas)

1. **[media, absorvido no plano]** a RN-292.07 como escrita ("o item de 2") nao acontece: com 1 entregue o pendente e 1 e a segunda rodada de 2 e
   recusada pelo maximo antes de tudo. O teste ja usava um item de 3; a RN foi corrigida dizendo que estava errada.
2. **[media, absorvido — `[RN-292.09]`]** o argumento "conservador" da B1696 cobria pedacos que nao existem (todo item de material com serie manda
   series: sem '2p' e sem automatico sem serie nesse material); a simulacao e exata nas linhas do lote, salvo a passada 0 por etiqueta lida, que
   ficava de fora. Medido pela rota: o "Sai de" lido de A-01 num item e o automatico do mesmo lote noutro → 400 com as duas de A-01 baixadas. Agora a
   passada 0 lida tira do par exato (o motor confere a leitura e tira da linha: origem estrita).
3. **[baixa, confirmado]** as frases sao as do motor nos dois ramos (a ordem `ORDEM_LINHAS_DO_LOTE_SQL(true)`, a folga, a padrao nula); a entrega
   nao pede `saidaPelaSerie`, o claim nao tira das linhas das series.
4. **[baixa, confirmado]** nada devolve saldo as linhas livres do lote entre a passada 1 e o automatico com serie.
5. **[baixa, confirmado]** linha negativa ou zero, linha sem endereco, a reserva dividindo o pedaco, o pedaco automatico com serie so com a
   planejada aplicada a parte — nenhuma recusa a mais.
6. **[baixa, redacao]** a RN-292.04 (c) com B-01 bloqueada (o teste ja bloqueava).
7. **[baixa, declarado — D (292) 1]** depois da recusa o almoxarife ainda entrega: so a parte (1, S1), desbloqueando B-01, ou escolhendo no "Sai de"
   so o lote (o lote comeca em A-01 livre e o claim drena B-01 bloqueada — o C571). A incoerencia (o mesmo lote pela parte + automatico recusa; so
   pelo lote passa tirando de B-01) e a do C571, anterior.
8. **[baixa, confirmado]** nenhum numero na tela muda: `ajustarNaOrdemPelaPrevia` so roda nos materiais que a Fila simula, e eles excluem o
   material com serie.

## Pontos de atencao

- A ordem no laco: passada 0 de todos, passada 1 de todos, '2p', passada 2 de todos (`planos` × `pedacos`). A simulacao: passada 0 (par exato),
  passada 1 (so lote), passada 2 so dos itens com serie e lote.
- `pd.quantidade` lido antes da '2p' (que so muda pedaco de item sem serie).
- A trava: so le, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava.

## Fase 5 (revisor fresco, adversarial, sondas executadas e mantidas no scratchpad `e292-f5`, fora do repositorio)

**Diferencial (RN-292.08):** 1800 cenarios aleatorios (sementes 11, 12, 13; 600 cada), cada um em dois processos — o `requisitionService.js` de
`f53b0815` num, o da arvore (com o `ad6d9c91`) no outro, pela rota real. 370 chegaram a um pedaco automatico com serie e lote. Antigo 808 aceitos / 992
recusados; novo 808 / 992. **Nenhum aceito antes e recusado agora** (nem o inverso), nenhuma frase mudada nas recusas que ja vinham antes da baixa,
aceitos com o mesmo livro, linhas e series, e o detalhe da requisicao (`GET /requisicoes/:id`) sem diferenca nos 1800. Recusas que moviam estoque: 24
→ 2 (21 "Localizacao X esta bloqueada" do caso novo, 1 da etiqueta lida); as 2 restantes, iguais antes e depois: material sem serie, e "Saldo fisico
insuficiente para consumir a reserva" com linha negativa sem endereco. **Controle positivo:** copia sabotada (recusa com qualquer linha bloqueada do
lote das series) acusou 27 aceitos-depois-recusados na semente 11.

**Sondas dirigidas (`adv.js`, antigo × novo):** duas reservas dividindo o automatico em dois pedacos (o 2o so acha B-01) — antigo 400 com baixa, novo
400 sem; a planejada sem lote com series do L1 (montada no banco: a separacao recusa a origem sem lote em material com lote) — idem; a etiqueta lida
(RN-292.09) — idem; a etiqueta lida em outro lote no mesmo endereco — 200 nos dois.

1. **[baixa, declarado — D (292) 3]** material com lote e saldo negativo pela configuracao geral, padrao bloqueada; item O (sem serie, automatico)
   antes do item M (serie, parte + automatico): antes, a parte de M baixava e o automatico de O recusava nomeando O (estoque movido); agora recusa
   antes de tudo nomeando M (o automatico de M tambem cairia na padrao). Correto, mas o nome e o do item que a conferencia alcanca, nao o do primeiro
   que o motor alcancaria: o O fica fora das conferencias 277/283/289 (e a D (289) 3).
2. **[baixa, anterior — D (287)]** dois cenarios de saldo negativo sem serie com `origem_automatica` em que a previa diz null e a entrega recusa sem
   mover — iguais antes e depois.
- Lacuna da sonda: o gerador nunca produziu a planejada sem lote (a rota recusa); coberta so pela sonda dirigida montada no banco.

## Divergencias do plano

- A Fase 2 foi despachada **junto** com o T1 (o T1 foi escrito e commitado, `7aa25917`, enquanto o revisor lia o plano): o revisor leu o plano e o
  codigo ja commitado. Nada do T1 precisou ser desfeito; o achado 2 virou um commit proprio (`ad6d9c91`).
- RN-292.07: a 1a versao dizia "o item de 2" — **estava errado** (Fase 2, achado 1); o teste ja usava 3.
- B1696: o argumento "conservador" (a '2p' e o automatico sem serie ficam de fora) cobria pedacos que nao existem no material com serie (Fase 2,
  achado 2). A simulacao e exata nas linhas do lote; o que ficava de fora de verdade era a passada 0 por etiqueta lida — entrou (RN-292.09).
- A frase da proxima tarefa da 289 ("simular a '2p' de material com serie para nao recusar a mais") **estava errada** — corrigida no plano, na spec
  e no documento de novidades.
- A fatia visivel prevista no plano era "nenhuma"; continua assim (B1696): a recusa e a mesma frase, o que muda e o historico.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (Fase 2 — a etiqueta lida, `ad6d9c91`); a Fase 5 nao achou nada a corrigir.
- Achados: Fase 2 — 8 itens (1 absorvido em codigo — a etiqueta lida —, 2 de redacao do plano, 4 confirmacoes, 1 declarado em D). Fase 5 — 0 a corrigir: 1 declarado em D (292) 3 (a recusa que ja movia estoque agora vem antes nomeando outro item), 1 anterior (a previa e o saldo negativo, ja declarado na 287). Ruido: 0.
- Paralelismo: um tronco so (sem tela); a Fase 2 rodou em paralelo com o T1 e a Fase 5 com a documentacao e a suite.
- Defeito que escapou: (preencher na etapa seguinte). Da 289: a D (289) 1 nao era "pede simular a '2p'" — a premissa estava errada (acima).

## Proxima tarefa detalhada — D (289) 3: material que aceita saldo negativo, padrao bloqueada, a parte automatica depois de um item com prateleira escolhida

- **O defeito (registrado na Fase 5 da 289, nao medido de novo aqui):** material que aceita saldo negativo (cadastro ou configuracao geral), sem
  serie, com a localizacao padrao bloqueada; um item sai da prateleira escolhida (passada 0) e outro (ou o resto dele) sai pela parte automatica —
  o motor confere a **padrao** na saida sem endereco e recusa depois da passada 0 baixada. A conferencia da padrao das 277/278
  (`semPreviaDaPadrao` em `entregarSemTrava`) deixa de fora o material com controle de lote e o item com pedaco com origem que nao e par exato
  sem lote; a 283 deixa de fora o que aceita saldo negativo.
- **Medir antes:** para cada ramo da passada 2 (fatias por lote da 197 — saem COM endereco, `enderecoDaFatia`, e o motor confere a prateleira da
  fatia, nao a padrao —; o resto sem lote da 207; o sem lote de hoje) qual endereco o motor confere no material com saldo negativo. So o ramo que
  vai ao motor sem endereco confere a padrao; a conferencia antes da baixa so pode recusar quando o pedaco certamente cai nesse ramo.
- **Caminho provavel:** no material que aceita saldo negativo, com a padrao bloqueada, recusar antes da baixa quando um pedaco automatico vai
  certamente sem endereco ao motor (sem lote: as fatias da 207 nunca saem nesse material? medir `claimSemLoteLevaGuarda` com saldo negativo).
  Prova: a diferencial da 292 (scratchpad `e292-f5`) com o gerador do saldo negativo.
- **Ja pronto, nao reabrir:** `soLoteAteABloqueada` (289 + 292: passada 1 e o automatico com serie e lote, a etiqueta lida, a padrao no saldo
  negativo para esses pedacos).
- Candidatos depois: **C571** (o lote que comeca numa livre e sai tirando da bloqueada — muda o que a entrega aceita, pede decisao; e a D (292) 1),
  **D (289) 2** (a janela le as series ao abrir), **D (287) 1**.

## Verificacao (rodada depois de `ad6d9c91`, o ultimo commit de codigo, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **704/708 arquivos OK**; os 4 que falham sao os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`). `entregaSerieAutomaticaNaPrateleiraBloqueada`
  **8/8** e `entregaSoLoteNaPrateleiraBloqueada` **10/10** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: nao rodado — a etapa nao mexe no cliente.
