# Etapa 370 — A guarda sem lote na conferencia da padrao bloqueada (material com lote)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-15_saldo-sem-lote-e-fila` (item 1, 1h30), commit `b03e89e6`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking` (a conferencia da entrega). Fonte (letra D): **(368) 2** — a "Proxima tarefa
> detalhada" do plano da 368.
> **Fatia visivel:** nenhum elemento novo na tela — a recusa tem a mesma frase; o que muda e que nada sai do estoque antes dela (o historico do
> material e a requisicao ficam como estavam). A fatia de tela da rodada e a Etapa 371 (o numero de "para entregar").

## Fase 0 — medido pela rota (sobre `b03e89e6`, teste `entregaGuardaSemLoteNaPadrao370.api.test.js` antes do conserto)

Material **com** controle de lote, sem serie, sem saldo negativo, padrao PP **bloqueada** e sem saldo nela; saldo antigo **sem lote** (entrou antes
de ligar o controle). Sobre HEAD, 4 de 8 vermelhos, todos pela assercao *"nada baixado (livro da requisicao)"*:

- **(a) o caso da revisao da 368 reproduzido (RN-370.01):** so saldo sem lote, B 1 (guardado por outra requisicao) e A 4. Item 1 **Sai de** A 1,
  item 2 automatico 1 → 400 *"⟨m⟩: Localização Z370P-01 está bloqueada"* com `A 1` ja baixado.
- **(b) o item separado de X entregando menos que a caixa reproduzido (RN-370.02):** X 2 e B 3 sem lote; item 1 separado de X (2) entrega 1, item 2
  automatico 1 → 400 com `X 1` baixado (a parte que fica no item 1 e guarda sem lote em X).
- **(e) lote com guarda + guarda sem lote (RN-370.05):** L1 A 2 (1 guardado por outra requisicao), B 1 sem lote guardado, C 3 sem lote; automatico
  de 2 → 400 com `A/L1 1` baixado.
- **(h) dois automaticos (RN-370.08):** B 2 (os 2 guardados), C 1, X 1 (bloqueada na entrega); dois automaticos de 1 → o 1o sai de C pela fatia, o
  2o vai ao motor sem endereco → 400 com `C 1` baixado.

**Causa:** a conferencia da B1812 (Etapa 368) saia do material sempre que havia **guarda sem lote que conta** (`guardaSemLotePorEndereco(...).size`
→ `continue`), mesmo quando a baixa do resto nao chegava a ela. O resto sem lote so sai por prateleira (as fatias da 207, origem estrita, sem
conferir a padrao) quando o claim de sempre **levaria** a guarda e o livre de outras prateleiras cobre; senao vai ao motor sem endereco e o motor
confere a padrao.

## Decisao (letra B)

- **B1815** (D (368) 2) — com guarda sem lote que conta, a conferencia da B1812 calcula o **resto de cada automatico** (o que os lotes nao cobrem:
  pela soma, sem lote com guarda; pela fila seguida, `automaticoSemEnderecoNaFila(..., { restos })`, com guarda num lote) e passa cada resto, na
  ordem do laco, pela conta da 207 (`fatiasSemLoteParaOAutomatico`) com o que sai antes de cada linha sem lote (os pedacos com origem em endereco
  sem lote, a '2p' simulada sem lote e as fatias dos restos anteriores). `null` = a baixa vai ao motor sem endereco → recusa pendente da padrao,
  na posicao do pedaco (a mesma frase). Fatias = sai por prateleira → nada a conferir. Reversivel: voltar ao `continue`.
  **Descartado:** recusar sempre que houver guarda sem lote e a padrao bloqueada (recusaria o RN-370.03/.06/.07, que passam hoje por prateleira);
  conferir a fila com guarda num lote que nao e exata (o so lote, a '2p' — fica como antes, sem conferencia).

## Regras de negocio (teste `server/tests/api/entregaGuardaSemLoteNaPadrao370.api.test.js`)

Frase de toda recusa: a do motor com o nome do material na frente — *"⟨material⟩: Localização ⟨código da padrão⟩ está bloqueada"* (400), **antes**
de qualquer baixa (livro, fisico, linhas e itens iguais antes e depois). A previa da janela (`previaDaEntrega`) devolve a mesma frase.

- **RN-370.01** — (a) acima → 400 antes; a previa herda; com a padrao livre → 200 (`A 1` + 1 sem endereco).
- **RN-370.02** — (b) acima → 400 antes; a previa herda; livre → 200 (`X 1` primeiro).
- **RN-370.03** (controle) — B 2 (os 2 guardados), C 1; automatico 1 → a baixa chegaria a guarda e C cobre: 200 `[C 1]` com a padrao bloqueada.
- **RN-370.04** (controle) — o lote cobre o automatico (L1 A 1, guarda sem lote em B): 200 `[L1 1]`.
- **RN-370.05** — (e) acima → 400 antes; a previa herda; o automatico de 1 (o livre do lote cobre) → 200 `[A L1 1]`.
- **RN-370.06** (controle) — L1 A 1 + resto 1 que chega a guarda (B 2 guardados), C 1 → 200 `[L1 1, C 1]` com a padrao bloqueada.
- **RN-370.07** (controle) — A 2 + B 2 (guardados); **Sai de** A 1 + automatico 1 → 200 `[A 1, A 1]` (o **Sai de** desconta antes: lido sem ele,
  A 2 viria primeiro sem levar guarda e a conferencia recusaria uma entrega que passa).
- **RN-370.08** — (h) acima → 400 antes; so o 1o automatico → a previa nao recusa; com a padrao livre → 200 (`C 1` primeiro).

## Contrato (congelado, sem mudanca de forma)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa acima passa a vir **antes** de qualquer baixa. Nada que passava
  passa a recusar (controles .03, .04, .06, .07).
- `requisitionService.previaDaEntrega` — herda.
- Interno: `automaticoSemEnderecoNaFila(..., { soOResto, restos })` — `restos` (Map opcional): anota o resto de cada automatico e segue a fila ate o
  fim (devolve null); sem ele, byte a byte o de antes.

## Travas

So le, dentro de `entregarSemTrava`, antes do `if (simular)` e da primeira baixa — na entrega de verdade sob as duas travas (por requisicao →
por material). Nenhuma trava nova, nenhuma gravacao nova.

## Tasks (todas `tronco`: a mesma conferencia do motor da entrega)

- [ ] **T1** — teste vermelho (Fase 0 acima), conserto (B1815), controle positivo por sabotagem.
- [ ] **T2** — vizinhos da entrega.
- [ ] **T3** — Fase 2 (revisor fresco do plano) e Fase 5 (revisor fresco adversarial, sonda pela rota antes × depois).
- [ ] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Pontos de atencao

- A regua da 207 (`entregaGuardaSemLote` conta leituras): as leituras novas so acontecem com a padrao bloqueada **e** guarda sem lote que conta
  **e** algum automatico com resto.
- A guarda do item que sai da origem guardada vale pelo que fica (`parteQueFicaPorItem`, fixo antes das passadas); o `saiuDaOrigemPorItem` (vazio
  na conferencia) nao muda a conta — a mesma premissa da 278.
