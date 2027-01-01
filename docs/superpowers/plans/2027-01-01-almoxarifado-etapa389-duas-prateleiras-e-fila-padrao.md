# Etapa 389 — Duas prateleiras sem lote na conferencia e o numero do automatico com a padrao bloqueada

> Estimativa `docs/estimativas/2027-01/estimativa_2027-01-01_separacao-numeros-da-entrega.md` (itens 1 e 2, 1h30 e 1h15), commit `dad62797`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. Fontes (letra D): **(370) 1** (a "Proxima tarefa detalhada" do plano da 370) e
> **(371) 1** (a do plano da 371).
> **Fatia visivel:** sim, na tarefa 2 — na **Fila de Separacao** e no detalhe da requisicao, o item sem prateleira de separacao mostra o que a
> entrega aceita quando a padrao esta bloqueada. A tarefa 1 nao muda tela: a recusa tem a mesma frase; o que muda e que nada sai antes dela.

## Fase 0 — medido pela rota (teste `server/tests/api/entregaNumerosDaEntrega389.api.test.js`, antes de cada conserto)

- **D (370) 1 reproduzido (RN-389.01):** material com lote, so saldo sem lote A 4 e X 1; item 1 separado de A 3 (origem) e de X 1 (outra prateleira
  da caixa), entrega 1; item 2 sem origem, automatico 1; padrao P bloqueada → `A 1` baixado e 400 *"⟨m⟩: Localização Z389P-01 está bloqueada"*; a
  previa devolvia null. O mesmo material **sem** controle de lote ja recusava antes (RN-389.02, verde antes e depois). Medido no caminho
  (RN-389.03): o mesmo item + automatico que chega ao L1 so em B bloqueada → `A 1` baixado e 400 da B (a 283 tambem deixava o material de fora).
  Sobre `dad62797`: .01 e .03 vermelhos pela assercao *"nada baixado (livro da requisicao)"*.
- **D (371) 1 reproduzido (RN-389.06):** o caso do RN-371.08 (1 sem lote na padrao P; L1 X 3; item 1 de 2 separado de X — L1, item 2 de 1 sem
  origem; X e P bloqueadas) → Fila **0 e 1**, detalhe **0 e 1**; a entrega do item 2 sozinho recusa. Medido no caminho (RN-389.07): o item sozinho
  sem origem, L1 1 + 2 sem lote, padrao bloqueada → **2**, a entrega aceita 1. Sobre `d6177c30`: .06 e .07 vermelhos pela assercao do numero.

**Causas:** (a) na '2p' simulada (Etapa 288, `doisP` em `entregarSemTrava`), o pedaco com origem **sem lote** num material **com** lote dava
`exato = false` e o material saia da simulacao — e, com ela, de todas as conferencias (278, 283, B1812/370, 293): `partesPreferidas.length &&
!doisP.has(mid)`. (b) `tetoAteABloqueada`, para o item sem parte e sem outras prateleiras, devolvia null quando nenhum lote limitava
(`cabeNumaBaixaAteABloqueada` null): o numero ficava o disponivel, que conta o sem lote que o automatico so alcanca pelo motor sem endereco.

## Decisoes (letra B)

- **B1933** (D (370) 1) — o par (endereco, sem lote) do material com lote e **par exato** na '2p' simulada: o motor tira, com origem estrita, so da
  linha `lote_id IS NULL` daquele endereco (`registrarMovimentacao`, `origemEstrita`), sem mexer nos lotes. Entra no `tiradoPar` com lote null,
  como no material sem lote. Reversivel (uma condicao). **Descartado:** recusar sempre que ha item de duas prateleiras e a padrao bloqueada
  (recusaria os controles RN-389.04/.05, que passam por prateleira).
- **B1934** (D (371) 1) — o item que entrega tudo no automatico (sem parte na origem, sem outras prateleiras), no material com lote com saldo sem
  lote, padrao que o motor recusa, sem saldo negativo e **sem guarda sem lote que conte**: o teto e o que os lotes dao numa baixa
  (`dividirPorLotes` sobre `lotesParaOAutomatico`, a guarda do item solta), no minimo com o `cabe` da 283. A conta da B1812, **sem previa**.
  Com guarda sem lote que conta, o numero fica o de antes (o resto pode sair pelas fatias da 207, por prateleira; a conta das fatias nao e
  monotona na quantidade — registrado em D (389) 3). Reversivel (um ramo). **Descartado:** a previa por item (o custo da D (371) 3; o usuario
  pediu a conta); aplicar a regra sem saldo sem lote (nao muda numero — sem sem lote o disponivel ja e o que os lotes dao — e so custaria leituras).

## Regras de negocio (teste `server/tests/api/entregaNumerosDaEntrega389.api.test.js`)

Frase de toda recusa: a do motor com o nome do material — *"⟨material⟩: Localização ⟨código⟩ está bloqueada"* (400), **antes** de qualquer baixa.

- **RN-389.01** — D (370) 1 acima → 400 antes; a previa herda; padrao livre → 200 (`A 1` primeiro).
- **RN-389.02** (controle) — o mesmo sem controle de lote: 400 antes (ja era).
- **RN-389.03** — A 2 e X 1 sem lote, L1 1 em B; item 1 separado de A 1 e X 1, entrega 1; item 2 automatico 1; B bloqueada → 400 *"… B …"* antes; a
  previa herda; B livre → 200 `[A 1, L1 1]`.
- **RN-389.04** (controle) — origem A 1 sem lote + X — L1 1 na caixa; a caixa inteira (2) com a padrao bloqueada → 200 `[A 1, X L1 1]`.
- **RN-389.05** (controle) — A 2 e X 1 sem lote, a caixa inteira (3) de A 2 + X 1 com a padrao bloqueada → 200 `[A 2, X 1]`.
- **RN-389.06** — o caso do RN-371.08: Fila e detalhe **0 e 0** (antes 0 e 1); o item 2 sozinho → 400 antes; X e P livres → Fila 2 e 1.
- **RN-389.07** — L1 1 em A + 2 sem lote em B, item de 2 sem origem, padrao bloqueada: detalhe e Fila **1** (antes 2); 2 → 400 antes; 1 → 200 (L1);
  padrao livre → 2.
- **RN-389.08** (controle) — B 2 sem lote guardados por outra requisicao, X 1; item de 1 sem origem, padrao bloqueada: o numero fica **1** e a
  entrega sai por X (as fatias da 207).
- **RN-389.09** (controle, da 371) — o RN-371.08 com peca sem lote separada para outra requisicao (C 1): a B1934 nao vale (o item 2 sozinho fica
  **1**), e o item 1 da prateleira bloqueada a 0 continua contando como irmao — o detalhe na ordem, conferido pela previa, **0 e 0**. Existe porque
  a B1934 mascarou a linha que o RN-371.08 provava (a sabotagem "o irmao a 0 fora da conta" da 371 deixou de derrubar o .08).

## Contrato (congelado, sem campo novo)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa da tarefa 1 vem antes de qualquer baixa. Nada que passava recusa.
- `GET /api/almoxarifado/fila-separacao` (`entregavel`) e `GET /api/almoxarifado/requisicoes/:id` (`quantidade_entregavel`,
  `saldo_entregavel_lote`) — mudam de valor no caso da tarefa 2. Com todos os itens do material a 0, `saldo_entregavel_na_ordem` nao vem (a
  simulacao da Fila nao roda sem item positivo — como antes); a tela usa o menor numero, 0.
- `requisitionService.previaDaEntrega` — herda a tarefa 1.

## Travas

So le. A tarefa 1 roda dentro de `entregarSemTrava`, antes do `if (simular)` e da primeira baixa (na entrega de verdade, sob as duas travas). A
tarefa 2 roda no GET do detalhe e da Fila, sem trava (quem entrega confere de novo). Nenhuma trava nova, nenhuma gravacao nova.

## Tasks (todas `tronco`: o mesmo motor da entrega)

- [x] **T1** (`d6177c30`) — D (370) 1: teste vermelho (RN-389.01/.03), conserto (B1933), controle positivo, sonda antes × depois, vizinhos 61/61.
- [x] **T2** (`2999589e`) — D (371) 1: teste vermelho (RN-389.06/.07), conserto (B1934), controle positivo, sonda antes × depois, vizinhos 60/61 (o 61o
  foi o RN-371.08, cuja assercao de `saldo_entregavel_na_ordem` [0, 0] caiu sem defeito — corrigida no mesmo commit, 9/9) e o RN-389.09.
- [x] **T3** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Resultado

- Teste: 9/9. Sobre `dad62797` .01 e .03 vermelhos (*"nada baixado"*); sobre `d6177c30` .06 e .07 vermelhos (o numero).
- Sabotagens (ancora contada, copia no scratchpad, md5 de volta ao pos-conserto): a condicao antiga do `exato` → .01 .03; sem o ramo novo do teto →
  .06 .07; sem a guarda sem lote → .08; sem conferir a padrao → .07 (o controle "padrao livre, 2"); o irmao a 0 fora da conta (a sabotagem da 371) → .09 (e nao mais o
  RN-371.08); **sem o filtro do saldo sem lote → nada cai**:
  sem saldo sem lote o disponivel ja e o que os lotes dao, o numero nao muda — o filtro so poupa leituras (declarado, nao ha assercao a fazer).
- **Sonda da T1** (pela rota, antes × depois, 3 sementes × 300 cenarios, 864 validos): nenhum 200 virou 400; nenhum livro mudou nas entregas que
  passam; 32 recusas que vinham depois de baixar vem antes; 5 continuam depois de baixar, **iguais antes e depois** — todas com a origem **num
  lote** + outra prateleira sem lote e guarda num lote (a fila seguida com '2p', fora desde a 370: D (389) 1).
- **Sonda da T2** (detalhe e Fila × o maior q que a previa aceita para o item sozinho, 3 sementes × 100 requisicoes, 449 itens): o detalhe acima do
  que a entrega aceita caiu de 45 para 10; a Fila do item sozinho, de 15 para 1; **nenhum** item abaixo do que a entrega aceita (antes e depois); os
  numeros da Fila juntos recusados pela entrega, de 22 (em 85 requisicoes com dois itens positivos) para 8 (em 64). Os 10 que restam sao todos com
  guarda sem lote que conta (de outra requisicao ou de um irmao com origem sem lote) ou a padrao com guarda: D (389) 3.
- Vizinhos (entrega, Fila, detalhe — 61 arquivos): 61/61 depois da T1; 60/61 depois da T2 — o RN-371.08 (acima), corrigido e rodado de
  novo: 9/9.
- **Divergencia do processo:** sem Fase 2 e Fase 5 com revisor fresco (pedido: sem agentes em paralelo, maquina com pouca memoria); no lugar, as
  duas sondas antes × depois pela rota. Nao foi rodada a suite inteira (o usuario roda).
- **Retro:** rodadas de correcao ate verde 1 (T1: a assercao do livro do RN-389.03 esperava a prateleira do lote, e a fatia do lote sem guarda sai
  sem endereco); achados de revisao: nenhuma revisao fresca (acima); paralelismo: nenhum galho; defeito que escapou: a preencher na proxima etapa.
  Defeito que escapou das 370/371: nenhum novo (a D (370) 1 e a D (371) 1 estavam declaradas).

## Pontos de atencao

- A '2p' simulada agora cobre o material com lote com origem sem lote; o `foraDaPreviaDoLote` (283) segue o `doisP`, e o material entra na 283 e na
  B1812/370 (o RN-389.03 prova a 283; o RN-389.01 a 370). O `autoPelaPadrao` (293, saldo negativo) tambem passa a ver o material; no ramo da fila
  com guarda num lote o `partesPreferidas` continua tirando a fila exata (como antes).
- O teto de `tetoAteABloqueada` para a origem **sem lote** com outras prateleiras continua null (o numero de antes) — a porta agora simula esse par,
  mas o teto nao: D (389) 2.

## Proxima tarefa detalhada

Feature 05 continua 🟡. Pela ordem do fechamento:

1. ✅ **Feito na Etapa 390** (`b2bc6be5`, B1935; plano `2027-01-01-almoxarifado-etapa390-casos-que-sobraram.md`). **D (389) 1** — a fila seguida (B1812/370, ramo "com guarda num lote") com item de outras prateleiras ('2p'): `exata = false` quando algum item
   tem `partesPreferidas`, e o material com guarda num lote + '2p' fica sem conferencia da padrao (sonda da T1: 5 de 864, iguais antes e depois —
   origem num lote, outra prateleira sem lote, guarda num lote). Caminho provavel: com `doisP.has(mid)`, passar ao `automaticoSemEnderecoNaFila`
   o que a '2p' simulada tira de cada (lote, endereco) — hoje `simularOutrasPrateleiras` devolve `doisPLote` so por lote; precisa devolver por par
   (`tiradoPar` ja tem a chave `loc|lote`, na ordem inversa da de `lotesParaOAutomatico`, que e `lote|loc`). Contrato: `PUT /requisicoes/:id/entregar`,
   sem mudanca de forma. Ponto de atencao: a regua da 207 conta leituras (`entregaGuardaSemLote`).
2. ✅ **Feito na Etapa 390** (`163e4c3c`, B1936 — a conta da 207 por degraus, sem previa). **D (389) 3** — o numero do item no automatico com **guarda sem lote que conta** e a padrao bloqueada (sonda da T2: 10 de 449). A conta das
   fatias da 207 (`fatiasSemLoteParaOAutomatico`) nao e monotona na quantidade; ou a previa do item so nesse caso (custo, D (371) 3), ou a conta
   da 207 por degraus. Contrato: `GET /fila-separacao` e `GET /requisicoes/:id`, sem campo novo.
3. **D (389) 2** — o teto do item com origem sem lote e outras prateleiras num material com lote (`tetoAteABloqueada` devolve null).
4. Depois, as D (371) 2 (fracao) e 3 (custo das previas) e as de 287/288/365/366/368/369.
