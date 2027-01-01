# Etapa 395 — O saldo negativo, a fila seguida, o custo das previas e o que sai junto

> Estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_resto-da-semana.md` (itens 10 a 13; a tabela os chama de 396/397, a etapa e uma so).
> Feature `specs/modulo-almoxarifado/05-separacao-picking`.
> Fontes (letra D): **(390) 1**, **(370) 2** + **(368)** 1 e 3, **(371) 3** e **(288) 1** com a **(391) 2** (a "Proxima tarefa detalhada" do plano da 394).
> **Fatia visivel:** sim — a janela de entrega passa a avisar antes (a previa) nos casos que a entrega recusava depois de baixar; a Fila e o detalhe
> mostram o numero "o que sai junto" para dois itens com um de duas prateleiras.
> Nenhuma frase nova: toda recusa e a do estoque, *"⟨material⟩: Localização ⟨código⟩ está bloqueada"*.

## Fase 0 — medido pela rota (antes de prometer)

- **Item 10 (D (390) 1).** `sonda395a` (a `sonda389a` com `permite_saldo_negativo = 1`; 3 sementes × 300, 864 entregas validas) no HEAD: **82**
  recusas depois de baixar e 90 previas diferentes da entrega. A D (390) 1 dizia "nenhum caso medido". Classificacao instrumentada: 75 no ramo
  negativo sem `linhas` com guarda sem lote, 4 no ramo com `linhas` e guarda sem lote, 3 no ramo com `linhas` e '2p'. So 3 eram o caso nomeado; os
  79 eram a D (368) 3 ("saldo negativo sem lote, com ou sem guarda sem lote: como antes" — a limitacao contava 7 cenarios).
- **Item 11 (D (370) 2 + D (368) 1).** `sonda395b` (so o lote em metade das entregas; 855 validas, 165 com a padrao bloqueada) depois do item 10:
  **1** recusa depois de baixar (semente 3, n = 48: so o lote no lote com guarda, material sem saldo negativo). No saldo negativo o so o lote ja
  recusava antes (ver D (395) 1). `sonda389a` (sem negativo) no HEAD: 0 recusas depois, 0 previas diferentes.
- **Item 12 (D (371) 3).** `medir395` (150 materiais → 209 requisicoes, 84 do recorte; P e X bloqueadas): Fila ~3,5 s, 123 previas (116
  distintas), ~1,8 s nelas, ate 5 por requisicao; detalhe das 84: 3,1 s, 127 previas. Perfil SQL: ~42 consultas por previa (~14,5 ms), nenhuma
  quente; a configuracao `permite_saldo_negativo_global` lida ~5 vezes por previa. As repetidas vinham da ultima rodada de `ajustarNaOrdemPelaPrevia`
  (igual a primeira) e do teto × ordem pedindo o mesmo.
- **Item 13 (D (288) 1 / D (391) 2).** `sonda391a` (690 itens, 116 requisicoes com dois itens): **13** juntos recusados, todos com '2p'.
  `irmaosNaPadraoBloqueada` excluia o material com '2p' ou origem num lote.

## Decisoes (letra B)

- **B1949** — saldo negativo com '2p' e guarda num lote: a fila seguida conta o `doisPPar`. Descartado: recusar sempre com '2p'. Reversivel.
- **B1950** — saldo negativo com guarda sem lote: a conferencia segue a baixa (lotes, depois fatias da 207, senao a padrao). Descartado: recusar
  sempre. Reversivel.
- **B1951** — o so o lote na conta da padrao (sem negativo). Descartado: recusar sempre o so lote com a padrao bloqueada. Reversivel.
- **B1952** — memo por leitura das previas e da configuracao. Descartado: teto por abertura (o numero ficaria acima ou abaixo do aceito) e memo entre
  leituras (o estoque muda). Reversivel.
- **B1953** — `irmaosNaPadraoBloqueada` inclui '2p'. Descartado: conta sem perguntar a entrega. Reversivel.

## Regras de negocio (o teste `server/tests/api/entregaSaldoNegativoEFila395.api.test.js`)

- **RN-395.01** saldo negativo, P 2 sem lote, L1 2 em A (1 guardado), item 3 separado A/L1 1 + P 1: entregar 2 com P bloqueada → 400 antes; P livre →
  A L1 1 + P 1. **.02** controle: L1 3 → sai A L1 1 + A L1 1 com P bloqueada. **.03** L1 em A e L2 em X, item de origem X/L2 com parte A/L1 e outro
  item → 400 antes.
- **RN-395.04** saldo negativo, so sem lote: X 2 (1 guardado), B 2; item 1 de X, item 2 automatico → 400 antes (antes: X 1 baixado). **.05** B 1 →
  sai X 1 + B 1. **.06** + L1 1 em A sem guarda → 400 antes. **.07** com `linhas` (L1 2 em A com guarda) → 400 antes. **.08** controle → sai A L1 1 + B 1.
- **RN-395.09** sem negativo: A 2 e C 2 sem lote, L1 2 em X (1 guardado); item 1 separado A 2 entrega 1 com `lote_id` L1, item 2 1 → 400 antes
  (antes: X L1 baixado). **.10** L1 3 → sai X L1 1 + X L1 1. **.11** saldo negativo so lote (2 e 3) → recusa antes (ja era; D (395) 1).
- **RN-395.12** a mesma previa uma vez por leitura (Fila e detalhe), numeros 1 e 0; fora da leitura, sem memo.
- **RN-395.13** P 2 sem lote (padrao), L2 2 em X; item 1 de 3 sep 2 sem origem; item 2 de 3 sep P 1 + X/L2 1; P bloqueada: detalhe sozinho 2 e 2,
  na ordem 2 e 0; Fila 2 e 0; 2+2 e 2+1 → 400 antes; 2+0 sai. **.14** L2 4 → 2 e 2 e sai. **.15** P livre → Fila 2 e 2, sem `saldo_entregavel_na_ordem`.

## Contrato (congelado, sem campo novo)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` e `requisitionService.previaDaEntrega`: mesma forma; recusas que vinham depois de baixar vem
  antes (400 com a frase do estoque), e a previa as avisa.
- `GET /api/almoxarifado/fila-separacao` (`entregavel`) e `GET /api/almoxarifado/requisicoes/:id` (`saldo_entregavel_na_ordem`): o campo da ordem
  passa a vir tambem no material com item '2p' (padrao bloqueada e saldo sem lote).
- Novo export interno: `requisitionService.comMemoDasPrevias(fn)` (usado pela rota do detalhe; a Fila ja o usa por dentro).

## Travas

Nenhuma nova. As conferencias novas rodam dentro de `entregarSemTrava`, sob as duas travas (por requisicao → por material). O memo e so de leitura
(GET sem trava; quem entrega confere de novo) e vive num `AsyncLocalStorage` por chamada: nao atravessa requisicoes HTTP nem a entrega.

## Tasks (todas `tronco`: o mesmo motor da entrega)

- [x] **T1** (`27223a39`) — item 10, '2p' no ramo negativo com `linhas`: RN-395.01 a .03, B1949. Sonda 82 → 79.
- [x] **T2** (`0789224a`) — item 10 (e D (368) 3), guarda sem lote no ramo negativo: `negativoComGuardaSemLote`, `paraNoSemEndereco` em
  `automaticoSemEnderecoNaFila`; RN-395.04 a .08, B1950. Sonda 79 → 0; previa diferente 90 → 0; 0 aceitas viraram recusa.
- [x] **T3** (`6e058130`) — item 11, `tiradoDoSoLote`; RN-395.09 a .11, B1951. Sonda 1 → 0.
- [x] **T4** (`76399c45`) — item 12, `comMemoDasPrevias`/`previaNaLeitura`/`negativoGlobal`; RN-395.12, B1952.
- [x] **T5** (`28c92165`) — item 13, '2p' em `irmaosNaPadraoBloqueada`; RN-395.13 a .15, B1953.
- [x] **T6** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Resultado

- Testes: 15/15 no arquivo da etapa. Vermelhos antes do conserto: .01 .03 (T1), .04 .06 .07 (T2, "nada baixado"), .09 (T3), .13 .14 (T5); .12
  vermelho com o memo sabotado.
- Sabotagens (ancora contada por perl, copia no scratchpad, md5 de volta): sem semear `doisPPar` → .03; condicao antiga → .01 .03; sem
  `paraNoSemEndereco` → .06; fatia nula sem recusa → .04 .07; sem a chamada no ramo sem linhas → .04 .06; no ramo com linhas → .07; sem a origem sem
  lote no `tiradoAte` → .05; sem a origem com lote no `tiradoPar` → .07; `tiradoDoSoLote` sempre nulo → .09; chave da prateleira trocada → .09; memo
  sempre novo → .12; Fila sem memo → .12; detalhe sem memo → .12; '2p' fora de novo → .13 .14; sem a conferencia dos irmaos → .12 .13 .14.
- Sondas: saldo negativo 82 → 0 (recusa depois de baixar), 90 → 0 (previa ≠ entrega), 0 aceitas → recusa; so lote 1 → 0; sem negativo 0 → 0;
  391: juntos 13 → 2, 11 numeros da Fila mudaram (todos de pares recusados juntos), nenhum subiu, o detalhe sozinho igual.
- Custo (209 requisicoes): memo — Fila 123 → 116 previas, 3,53 → 3,35 s (semente 1), 135 → 131, 3,68 → 3,57 s (semente 2); detalhe 3,12 → 2,93 s;
  numeros identicos byte a byte. Com a T5 — Fila 142 previas, 3,76 s (semente 1); 154, 3,77 s (semente 2): o preco do numero certo (D (395) 3).
- Vizinhos: 32 arquivos da entrega, da Fila e do detalhe, verdes depois de cada commit. Nao foi rodada a suite inteira nem o Jest (o usuario roda).
- **Divergencia do processo:** sem revisor fresco (pedido: sem agentes, maquina com pouca memoria); no lugar, sondas pela rota e sabotagens.
- **Retro:** rodadas de correcao ate verde 2 (um controle da T2 montado errado — X maior que B, o claim nao levava a guarda; o .12 do so lote no
  negativo, que ja recusava antes, virou o .11 documental); achados de revisao: nenhuma revisao fresca; defeito que escapou: a D (368) 3 contava 7
  cenarios e a D (390) 1 "nenhum caso" — eram 79 e 3.

## Pontos de atencao

- `negativoComGuardaSemLote` so confere quando toda peca com prateleira tem `origemId` e sem leitura/so lote; senao sai como antes (a recusa pode vir
  na baixa). Mudar a ordem do claim (`claimSemLoteLevaGuarda`) pede mudar a conferencia (RN-395.05 e .08 sao o par).
- `tiradoDoSoLote` so roda no ramo sem negativo com `linhas`; nos ramos negativos o so lote ja e recusado por `soLoteAteABloqueada`.
- O memo usa `module.exports.previaDaEntrega` (os testes o substituem para contar). A chave e `requisicao|JSON(itens)`: mudar a forma dos itens
  pedidos pela Fila muda a chave, nao o resultado.
- A B1953 aumenta as previas da Fila (~+20% no banco de teste). Um teto quebraria a regra de ouro.

## Proxima tarefa detalhada

Feature 05 continua 🟡. O que falta, em ordem de valor medido:

1. **D (395) 3 — custo da previa.** Cada previa ~14 ms / ~42 consultas; a Fila do banco de teste gasta ~2 s dos 3,8 s nelas. Caminho: uma "foto" do
   estoque por leitura (saldos, lotes, caixas vivas e partes do material lidos uma vez dentro de `comMemoDasPrevias`, e `entregarSemTrava` em
   `simular` lendo dela). Medir antes com `medir395.js` (scratchpad e395; recriar com 150 materiais e P/X bloqueadas). Contrato: nenhum. Atencao:
   a foto so vale em `simular`, nunca na entrega de verdade; os numeros tem de sair identicos byte a byte (`cmp`).
2. **D (395) 4 — dois itens com origem num lote** (2 em 110 na `sonda391a`). `irmaosNaPadraoBloqueada` ainda exclui `lote_separacao_id` com parte
   pendente. Medir com a sonda da 391 se incluir muda algum par aceito; contrato `saldo_entregavel_na_ordem` (existente).
3. **D (395) 1 — so o lote no saldo negativo** recusa mesmo quando sairia pelas prateleiras do lote (conservador, sem baixa). Medir com a `sonda395b`
   quantas entregas aceitas pelo estoque sao recusadas; so mexer se houver caso real.
4. Depois: D (391) 1 e 3, D (394), D (365) 1, D (366) 2/3/5 e a serie (D (368) 3).
