# Etapa 368 — A entrega recusa antes de baixar: os casos que as conferencias da padrao e do lote ainda deixavam de fora

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_recusar-antes-e-numero-da-janela` (itens 1 e 2, 1h45 cada), commit `2106360b`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking` (a conferencia da entrega). Fontes (letra D): **(278) 1**, **(288) 2**, **(325) 1**,
> **(326) 1** — e, medido no caminho, a **(277) 2** (o controle por lote "nao medido" desde a 277).
> **Fatia visivel:** nenhum elemento novo na tela — a recusa tem a mesma frase; o que muda e que nada sai do estoque (o historico do material e
> a requisicao ficam como estavam). A fatia de tela da rodada e a Etapa 369 (a janela de entrega).

## Fase 0 — medido pela rota (sobre `2106360b`, teste `entregaRecusaAntesDeBaixar368.api.test.js` antes do conserto)

Todos com a frase certa e **com estoque movido** — sobre HEAD, 6 de 12 vermelhos, todos pela assercao *"nada baixado (livro da requisicao)"*:

- **D (278) 1 reproduzido (RN-368.01/.02).** Material **sem** controle de lote com linha de lote (o controle foi desligado depois da entrada),
  padrao bloqueada: A L1 2, B 3 sem lote; item 1 **Sai de** A — L1 (ou **so o lote** L1), item 2 no automatico → 400 *"⟨m⟩: Localização
  ⟨padrão⟩ está bloqueada"* com `A/L1 1` (ou `—/L1 1`) gravada. **Causa:** a conferencia da 278 punha de fora (`semPreviaDaPadrao`) o material
  com pedaco com origem que cita lote; o claim do lote so tira das linhas do lote, nunca das sem lote que as fatias da 207 leem.
- **D (288) 2 reproduzido (RN-368.04).** Material com lote: L1 A 1, B 1; L2 X 2. Item 1 de 3: 1 de (A, L1), 1 de (B, L1) (outra prateleira),
  1 automatico; item 2 de 1 por **so o lote** L1. X bloqueada → 400 *"⟨m⟩: Localização X está bloqueada"* com `A/L1 1` e `—/L1 1` gravadas.
  **Causa:** a '2p' simulada (288) marcava o material como nao exato com o so lote, e ele saia das conferencias (283).
- **D (325) 1 reproduzido (RN-368.06/.07/.11).** Lote + saldo negativo, padrao PP bloqueada, guarda num lote. (a) L1 sem guarda com A 1 e X 1
  (X bloqueada), L2 B 3 com 1 guardado por R2; item de 3: 1 de (B, L2) + 2 automatico → 400 com `B/L2 1`. (b) L1 A 2 com 1 guardado, L2 B 1 sem
  guarda, L3 C 5 com 1 guardado; dois automaticos de 1 → 400 com `A/L1 1`. As duas reguas da 325 nao afirmavam (o lote com linha bloqueada e o
  "talvez esvaziado").
- **D (326) 1 nao reproduzido na porta (RN-368.12):** item 1 tira SA de A/L1 pelo **Sai de** ou pela **parte da separacao**, item 2 com SB (L1,
  so na X bloqueada) → 400 antes de baixar **ja em HEAD** (a conferencia do so lote, 289, desconta o par exato). O que a D (326) 1 diz e so da
  janela (a serie nao vem apagada) — vai para a Etapa 369, junto da D (365) 2 (a mesma conta). Teste mantido como trava.
- **D (277) 2 medido e reproduzido (RN-368.13/.14/.15):** material **com** controle de lote e saldo antigo sem lote (B 3); A L1 2. Item 1 **Sai
  de** A — L1 2 + item 2 automatico 2 → 400 com `A/L1 2` gravada; um item so de 2 com L1 1 → 400 com `—/L1 1` gravada (a recusa no resto sem
  lote, que vai sem endereco e confere a padrao).

## Decisoes (letra B)

- **B1809** (D (278) 1) — no material sem controle de lote, o pedaco com origem que cita lote nao tira o material da conferencia da padrao e
  nao entra no `tirado` (sai so das linhas do lote). Reversivel (uma linha).
- **B1810** (D (288) 2) — a '2p' simulada aceita o **so lote** do material com lote: entra so no `tiradoLote` (o livre de cada par fica
  limitado ao que sobra do lote). O total por lote e o mesmo da baixa real (o que a '2p' simulada tira a mais, o automatico simulado tira a
  menos). O so lote confirmado por etiqueta lida continua fora.
- **B1811** (D (325) 1) — quando as duas reguas da 325 nao afirmam, a fila FEFO e **seguida pedaco a pedaco** (`automaticoSemEnderecoNaFila`):
  `lotesParaOAutomatico` ganha o parametro opcional `tiradoPar` (o que as passadas 0 e os automaticos anteriores tiram de cada lote/endereco) e
  le a fila como o laco a leria. So quando todo pedaco com origem do material e par exato (endereco + lote; o endereco sem lote nao mexe nos
  lotes) e nenhum item sai por outras prateleiras. **Descartado:** simular o so lote e a '2p' (prateleira nao sabida), baixar e desfazer (sem
  transacao), mudar o motor (RN-239.04).
- **B1812** (D (277) 2, medido nesta etapa) — o material com lote, sem saldo negativo, padrao bloqueada, sem guarda sem lote: recusa pendente da
  padrao no primeiro automatico que passa do que os lotes tem — pela soma (sem lote com guarda) ou pela fila seguida (com guarda, so o resto
  conta: `soOResto`). **Descartado:** recusar sempre que a padrao esta bloqueada (o automatico que os lotes cobrem passa hoje — RN-368.14
  controle). A frase na recusa pendente e a do item que passa da soma; se o motor recusasse num automatico anterior do **mesmo** material, a
  frase e a mesma (nome do material).

## Regras de negocio (teste `entregaRecusaAntesDeBaixar368.api.test.js`)

Frase de toda recusa: a do motor com o nome do material na frente — *"⟨material⟩: Localização ⟨código⟩ está bloqueada"* (400).

- **RN-368.01** — sem controle de lote, item 1 **Sai de** A — L1 1, item 2 automatico 1, padrao bloqueada → 400, nada baixado; a previa
  devolve a frase; com a padrao livre → 200 `[A L1 1, — — 1]`.
- **RN-368.02** — o mesmo com **so o lote** L1 → 400, nada baixado; livre → 200.
- **RN-368.03** (controle) — so o **Sai de** com lote, padrao bloqueada → 200 `[A L1 1]`.
- **RN-368.04** — '2p' + so o lote, X bloqueada → 400 *"… X está bloqueada"*, nada baixado.
- **RN-368.05** (controles) — X livre → 200; sem o item do so lote, a parte de 2 com X bloqueada → 200 `[A L1 1, B L1 1]`.
- **RN-368.06** — (325 a) → 400 *"… PP está bloqueada"*, nada baixado; a previa herda.
- **RN-368.07** — (325 b) → 400, nada baixado; a previa so com o 1o automatico → null.
- **RN-368.08** (controles) — PP livre passa nos dois; so o 1o automatico (cabe em A/L1) → 200 `[A L1 1]`.
- **RN-368.09** (controles) — o lote com guarda cobre os dois automaticos → 200 `[A L1 1, A L1 1]`; L2 vence antes de L1 e cobre (B 4) → 200
  `[B L2 1, B L2 2]`.
- **RN-368.10** (controle) — '2p' + so o lote com L1 com mais uma prateleira livre → 200, 4 saidas de L1.
- **RN-368.11** — L2 vence antes, B 3 (1 da parte, 1 guardado por R2): o automatico de 2 tira 1 de B e chega a L1 → 400 antes (prova o desconto
  da passada 0 na fila seguida).
- **RN-368.12** — (D (326) 1, pela rota) item de cima esvazia a parte livre do lote pelo **Sai de** ou pela separacao → 400 antes (ja em HEAD);
  trocando a serie de baixo por uma do L2 → 200.
- **RN-368.13** — lote com resto sem lote: **Sai de** A — L1 2 + automatico 2 → 400 antes; a previa herda; livre → 200 `[A L1 2, — — 2]`.
- **RN-368.14** — um item so, automatico 2 com L1 1 → 400 antes; automatico 1 (o lote cobre) → 200 `[— L1 1]`.
- **RN-368.15** — lote com guarda (A 3, 1 guardado), automaticos de 1 e 2 → 400 antes; 1 e 1 → 200 `[A L1 1, A L1 1]`.

## Contrato (congelado, sem mudanca de forma)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; as recusas acima passam a vir **antes** de qualquer baixa. Nada que
  passava passa a recusar (controles .03, .05, .08, .09, .10, .14, .15).
- `requisitionService.previaDaEntrega` — herda (a frase onde antes devolvia null).
- Interno: `lotesParaOAutomatico(..., { tiradoPar })` (opcional; sem ele, byte a byte o de antes) e `automaticoSemEnderecoNaFila(db, mid, autos,
  tiradoPar, saiu, fica, requisicaoId, { soOResto })`.

## Travas

So le, dentro de `entregarSemTrava`, antes do `if (simular)` e da primeira baixa — na entrega de verdade sob as duas travas (por requisicao →
por material). Nenhuma trava nova, nenhuma gravacao nova.

## Tasks (todas `tronco`: mexem na mesma conferencia do motor da entrega)

- [x] **T1** (`5d3381fc`) — teste vermelho (Fase 0 acima), conserto (B1809–B1812), controle positivo por sabotagem.
- [x] **T2** — vizinhos da entrega.
- [x] **T3** — Fase 2 (revisor fresco sobre plano e codigo) e Fase 5 (revisor fresco adversarial com sonda diferencial antes × depois).
- [x] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Pontos de atencao

- A ordem das recusas: as novas sao **pendentes** (vao para a lista da passada 2 de `soLoteAteABloqueada`, na posicao do pedaco), como as da
  293/325 — a frase da recusa que ja vinha antes da baixa nao muda.
- A regua da 207 (`entregaGuardaSemLote` conta leituras): as leituras novas so acontecem com a padrao bloqueada (ou, na 325, no material de
  saldo negativo com guarda e padrao bloqueada).

## Resultado

- Teste: 15/15 depois do conserto; no HEAD, 9 vermelhos (os 6 da Fase 0 e os 3 da D (277) 2, escritos depois de medir). Sabotagens (ancora
  contada, copia, md5): sem a B1809 → .01 .02; sem o so lote na '2p' → .04; sem a fila seguida → .06 .07 .11; sem o `tiradoPar` → .07 .11; a
  passada 0 fora da chave → .11; sem o bloco do resto → .13 .14 .15; sem a soma → .13 .14; sem descontar os pedacos → .13; sem o `soOResto` → .15.
  Todas cairam na assercao *"nada baixado"*.
- **Divergencia do plano:** a Fase 2 (revisao do plano) e a Fase 5 foram um revisor fresco so, sobre plano e codigo juntos (a etapa ja tinha
  o codigo quando o plano ficou pronto).
- **Fase 5 (revisor fresco, sonda diferencial antes × depois, 7 sementes, 2.700 cenarios):** nenhum 200 → 400; 33 recusas tardias viraram
  recusa antes de baixar; 11 continuam tardias, **iguais antes e depois** (o material com lote e guarda sem lote — a B1812 sai da conferencia
  sempre que ha guarda sem lote, mesmo quando a baixa nao chegaria a ela; o saldo negativo sem lote; a '2p' com a parte sem lote ou so lote) —
  registradas na D (368) 2 e 3. Observacoes: com dois materiais a recusa pode nomear o outro (D (368) 4); a previa ja nao acompanhava a entrega no
  lote so com saldo sem lote (D (368) 5). Os gestos depois da recusa (trocar o **Sai de**, entregar so a parte) passam. Mutacoes do proprio
  revisor: cada mudanca desligada derruba os cenarios certos; forcar recusa derruba os controles.

## Proxima tarefa detalhada

Etapa 369 (itens 3 e 4 da estimativa): o numero da janela com a prateleira da separacao bloqueada (D (285) 1) e as series do mesmo lote na janela
(D (365) 2, D (326) 1). Depois, a D (368) 2 — a guarda sem lote na B1812: trocar o `continue` por "a baixa chega a guarda?", com a conta da 293
(`fatiasSemLoteParaOAutomatico` devolvendo null = vai ao motor sem endereco). Casos da revisao: so saldo sem lote *B* 1 e *A* 4 com 1 de *B*
guardado por outra requisicao, **Sai de** *A* 1 + automatico 1, padrao bloqueada → hoje *A* 1 baixado + 400. Contrato: `PUT /requisicoes/:id/entregar`,
sem mudanca de forma. Ponto de atencao: a regua da 207 conta leituras (`entregaGuardaSemLote`).
