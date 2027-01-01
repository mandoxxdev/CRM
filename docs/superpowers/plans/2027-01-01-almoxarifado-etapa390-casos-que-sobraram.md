# Etapa 390 — Os casos que sobraram da 389: a entrega que tirava antes de recusar e o numero com guarda sem lote

> Estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_separacao-casos-que-sobraram.md` (itens 1 e 2), commit `f8b03803`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. Fontes (letra D): **(389) 1** e **(389) 3** (a "Proxima tarefa detalhada" do plano
> da 389, itens 1 e 2).
> **Fatia visivel:** sim, na tarefa 2 — na **Fila de Separacao** e no detalhe da requisicao, o item sem prateleira de separacao mostra o que a
> entrega aceita tambem com peca sem lote separada para outra requisicao. A tarefa 1 nao muda tela: a recusa tem a mesma frase; o que muda e que
> nada sai antes dela.

## Fase 0 — medido pela rota (as sondas da 389, reaproveitadas do scratchpad, e o teste `entregaCasosQueSobraram390.api.test.js`)

- **D (389) 1 reproduzido:** a sonda da entrega (3 sementes x 300, 864 validos) sobre `f8b03803` deu as mesmas 5 recusas depois de baixar da 389.
  Todas com guarda num lote (de outra requisicao, ou a parte que fica do proprio item) e um item separado de duas prateleiras — a primeira num
  lote, a segunda sem lote (em 3 dos 5, a propria padrao bloqueada). O plano da 389 dizia "guarda num lote"; em 2 dos 5 a guarda de outra requisicao
  e **sem** lote — o que poe o material no ramo "com guarda num lote" e a parte que fica do item 1 no L1. No teste: RN-390.01/.02/.03 vermelhos
  pela assercao *"nada baixado (livro da requisicao)"*.
- **D (389) 3 reproduzido:** a sonda do numero (3 sementes x 100 requisicoes, 449 itens) sobre `b2bc6be5` deu os mesmos 10 itens com o detalhe
  acima do que a entrega aceita, e a Fila do item sozinho em 1. 9 dos 10 sao de material **sem lote nenhum** com o controle ligado (so saldo sem
  lote): a guarda sem lote tirava o item da conta da B1934. No teste: RN-390.05/.06/.07 vermelhos pelo numero.

**Causas:** (a) no ramo "com guarda num lote" da B1812/370, `if (p.partesPreferidas.length) { exata = false; break; }` — a fila seguida nao sabia o
que a '2p' tira de cada (lote, endereco) (`simularOutrasPrateleiras` devolvia so por lote e por endereco sem lote) e o material saia da conferencia.
(b) `tetoDoAutomaticoComAPadraoBloqueada` devolvia null com qualquer guarda sem lote que conta (o corte declarado da 389).

## Decisoes (letra B)

- **B1935** (D (389) 1) — com `doisP` (a '2p' simulada para o material), a fila seguida comeca com `doisPPar` (o que a '2p' tira de cada par com
  lote, na chave `lote|endereco` de `lotesParaOAutomatico`); a '2p' sem lote ja ia ao `tiradoAte` da 370. O so lote continua "nao exato".
  Reversivel (uma condicao). **Descartado:** recusar sempre com '2p' e a padrao bloqueada (recusaria o RN-390.04 e o RN-389.04). **Nao mexido:** o
  ramo do saldo negativo (325/368, `autoPelaPadrao`), com a mesma condicao e nenhum caso medido (D (390) 1).
- **B1936** (D (389) 3) — com guarda sem lote que conta: os lotes primeiro (`pelosLotes`, como na B1934); o resto sem lote passa pelas fatias da 207
  so quando o claim levaria a guarda (resto > T) e as livres usaveis cobrem (resto <= U). T e U sao monotonos no resto (o claim e um prefixo das
  linhas; as livres usaveis nao dependem do resto), entao: o resto da caixa passa -> null (o numero de antes); senao, U < resto e U passa de T
  (`fatiasSemLoteParaOAutomatico(U)` nao nula) -> lotes + U; senao -> lotes. A caixa que sai inteira pelos lotes tambem fica null. Ate tres leituras
  da 207 por item, sem previa. Reversivel (um ramo). **Descartado:** a previa por item (o custo da D (371) 3); varrer a quantidade (a conta nao e
  monotona na quantidade — e no resto); devolver a caixa quando ela passa (medido: a Fila do irmao caia — ver Resultado).

## Regras de negocio (teste `server/tests/api/entregaCasosQueSobraram390.api.test.js`)

Frase de toda recusa: a do motor com o nome do material — *"⟨material⟩: Localização ⟨código⟩ está bloqueada"* (400), **antes** de qualquer baixa.

- **RN-390.01** — C 3 sem lote (1 guardado por outra requisicao), L1 2 em A; item 1 separado de A — L1 2 e de C 1, entrega 1; item 2 sem origem, 1;
  P bloqueada → 400 antes; a previa herda; P livre → 200 (`A L1 1` primeiro).
- **RN-390.02** — B 2 e P 1 sem lote, L2 2 em A (1 guardado por outra requisicao); item de 6 separado de A — L2 1 e de P 1 (a outra prateleira e a
  propria padrao); entrega 2 com P bloqueada → 400 antes; P livre → 200 `[A L2 1, P 1]`.
- **RN-390.03** — B 2 sem lote; L1 3 em A (1 guardado), L2 1 em X; item 1 de A — L1 1 e X — L2 1, item 2 de 2 sem origem; tudo com P bloqueada → 400
  antes (sem descontar a '2p' do L2, a fila achava 2).
- **RN-390.04** (controle) — o mesmo, item 2 entregando 1 → 200 `[A L1 1, X L2 1, A L1 1]` com P bloqueada.
- **RN-390.05** — L1 1 em A; B 3 livre, C 1 guardado; item de 2 sem origem; P bloqueada: detalhe e Fila **1** (antes 2); 2 → 400 antes; 1 → 200.
- **RN-390.06** — L1 1 em A; B 2 guardado, C 1 livre, X 1 livre bloqueada; item de 3: **2** (antes 3); 3 → 400 antes; 2 → 200 `[L1 1, C 1]`.
- **RN-390.07** — L1 1 em A; B 3 com 1 guardado, X 1 bloqueada; item de 4: **1** (antes 4); 2 e 4 → 400 antes; 1 → 200; P e X livres → 3.
- **RN-390.08** (controle) — L1 1 em A; B 2 guardado, C 1; item de 2: **2** e sai `[L1 1, C 1]` com P bloqueada.
- **RN-390.09** (controle) — L1 1 e L2 1 em A; C 1 e P 1 sem lote; item 1 de 1 sem origem, item 2 de 1 separado de P; P bloqueada: Fila **1 e 1** e a
  entrega aceita os dois.
- **RN-389.09** reescrito (em `entregaNumerosDaEntrega389.api.test.js`) — o controle do irmao a 0 da 371 dependia da D (389) 3; agora B 4 com 2
  guardadas e C 1: detalhe 0 e 3, na ordem 0 e 3, o item 2 sai `[B 2, C 1]`.

## Contrato (congelado, sem campo novo)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa da tarefa 1 vem antes de qualquer baixa. Nada que passava recusa.
- `GET /api/almoxarifado/fila-separacao` (`entregavel`) e `GET /api/almoxarifado/requisicoes/:id` (`quantidade_entregavel`, `saldo_entregavel_lote`,
  `saldo_entregavel_na_ordem`) — mudam de valor no caso da tarefa 2.
- `requisitionService.previaDaEntrega` — herda a tarefa 1.

## Travas

So le. A tarefa 1 roda dentro de `entregarSemTrava`, antes do `if (simular)` e da primeira baixa (na entrega de verdade, sob as duas travas). A
tarefa 2 roda no GET do detalhe e da Fila, sem trava (quem entrega confere de novo). Nenhuma trava nova, nenhuma gravacao nova.

## Tasks (todas `tronco`: o mesmo motor da entrega)

- [x] **T1** (`b2bc6be5`) — D (389) 1: teste vermelho (RN-390.01..03), conserto (B1935), controle positivo (2 sabotagens), sonda antes × depois,
  vizinhos 62/62.
- [x] **T2** (`163e4c3c`) — D (389) 3: teste vermelho (RN-390.05..07), conserto (B1936), controle positivo (6 sabotagens + a da 371), sonda antes ×
  depois, vizinhos 61/62 (o 62o foi o RN-389.09 — abaixo), RN-389.09 reescrito, 9/9 e 9/9.
- [x] **T3** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Resultado

- Teste: 9/9 (`entregaCasosQueSobraram390`) e 9/9 (`entregaNumerosDaEntrega389`). Sobre `f8b03803` .01 .02 .03 vermelhos (*"nada baixado"*); sobre
  `b2bc6be5` .05 .06 .07 vermelhos (o numero).
- Sabotagens (ancora contada, copia no scratchpad, md5 de volta ao pos-conserto): sem `doisPPar` na fila → .03; a condicao antiga → .01 .02 .03;
  `!base` → null → .05; a caixa que passa → so os lotes → .08; sem o degrau U → .06; o degrau U sem conferir as fatias → .07; sem o ramo novo →
  .06 .08; a caixa pelos lotes → o numero em vez de null → **nada caia** (as 8 de antes) → escrito o RN-390.09, que cai; o irmao a 0 fora da conta
  (a sabotagem da 371) → RN-389.09 (pela assercao do detalhe na ordem).
- **Sonda da T1** (pela rota, antes × depois, 3 sementes × 300, 864 validos): as 5 recusas depois de baixar vem antes; nenhum 200 virou 400;
  nenhum livro nem frase mudou; a previa certa em todas.
- **Sonda da T2** (449 itens): o detalhe acima do que a entrega aceita para o item sozinho, 10 → 0; a Fila do item sozinho, 1 → 0; nenhum abaixo;
  so os 10 numeros mudaram; os numeros da Fila juntos recusados, 8 (em 64 requisicoes com dois itens positivos) → 2 (em 59). **Primeira versao**
  (devolvia a caixa ou o que os lotes dao, sem limitar a caixa): 8 itens com a Fila abaixo do aceito — o item que sai inteiro entrava na divisao do
  teto do material (`dividirTetoDoLote`) com o irmao que tem o teto da previa (371). Corrigida antes do commit (o null) e o RN-390.09 escrito.
- Vizinhos (entrega, Fila, detalhe — 62 arquivos, o 390 incluido): 62/62 depois da T1; 61/62 depois da T2 — o RN-389.09, cuja premissa era a
  D (389) 3 (o item 2 sozinho em 1, que a entrega recusava): reescrito, 9/9.
- **Divergencia do processo:** sem Fase 2 e Fase 5 com revisor fresco (pedido: sem agentes, maquina com pouca memoria); no lugar, as duas sondas
  antes × depois pela rota. Nao foi rodada a suite inteira nem o Jest do client (o usuario roda).
- **Divergencia do plano da 389:** a D (389) 1 dizia "guarda num lote"; em 2 dos 5 casos a guarda de outra requisicao era sem lote (o ramo "com
  guarda num lote" vinha da parte que fica do proprio item). O caminho provavel do plano (passar `doisPPar` a `automaticoSemEnderecoNaFila`) foi o
  que se fez.
- **Retro:** rodadas de correcao ate verde 2 (T2: a primeira versao baixava a Fila do irmao; o RN-389.09 dependia do defeito); achados de revisao:
  nenhuma revisao fresca (acima); paralelismo: nenhum galho; defeito que escapou da 389: nenhum novo (as D (389) 1 e 3 estavam declaradas).

## Pontos de atencao

- O ramo sem guarda sem lote da B1934 ainda devolve `min(caixa, o que os lotes dao)` mesmo quando os lotes cobrem a caixa — o mesmo desenho que, com
  guarda, baixava a Fila do irmao (RN-390.09). Na sonda nenhum item ficou abaixo, mas nao foi medido de proposito; se aparecer, a mesma saida
  (null quando cobre) vale.
- A conta dos degraus supoe que o claim sem lote e um prefixo das linhas na ordem da 207 (padrao, maior, id) — se `claimSemLoteLevaGuarda` mudar de
  ordem ou passar a pular linhas, T deixa de ser um degrau.

## Proxima tarefa detalhada

Feature 05 continua 🟡. Pela ordem do fechamento (itens 3 e 4 do plano da 389 e o que sobrou):

1. ✅ **Feito na Etapa 391** (`ea70b3b7`, B1937 — a simulacao da '2p' com o par sem lote; com a origem bloqueada, a previa da 371; plano
   `2027-01-01-almoxarifado-etapa391-ultimos-numeros.md`). **D (389) 2** — o teto do item com origem **sem lote** e outras prateleiras num material com lote: `tetoAteABloqueada` devolve null
   (`if (parte > Q.QTD_FOLGA && !item.lote_separacao_id) return null;`). A porta ja simula o par (B1933); o teto pode seguir a mesma simulacao
   (`simularOutrasPrateleiras` com `tiradoPar` `loc|null`) e o que uma baixa alcanca depois. Contrato: `GET /fila-separacao` e `GET /requisicoes/:id`,
   sem campo novo. Medir antes com a sonda do numero (incluir origem sem lote + outra prateleira, hoje rara nela).
2. ✅ **Feito na Etapa 391** (`f899f551`, B1938 — a Fila e o detalhe conferem os irmaos pela previa, so no recorte da B1934 sem '2p'). **D (390) 2**
   — dois itens do mesmo material, cada um aceito sozinho, juntos recusados (2 em 59): o teto null quando a caixa passa deixa o item
   fora da divisao do material. Caminho possivel: a divisao da Fila conferida pela previa so nesses materiais (custo) ou o teto do material com os
   degraus somados na ordem.
3. **D (390) 1** — o ramo do saldo negativo (325/368) com '2p': a mesma condicao `partesPreferidas → nao exata`; escrever a sonda com
   `permite_saldo_negativo = 1` antes de mexer.
4. Depois, as D (371) 2 (fracao) e 3 (custo das previas) e as de 287/288/365/366/368/369.
