# Etapa 371 — O numero de "para entregar" com saldo sem lote e a Fila com dois itens da prateleira bloqueada

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-15_saldo-sem-lote-e-fila` (itens 2 e 3, 1h15 e 1h), commit `b03e89e6`.
> Feature `specs/modulo-almoxarifado/05-separacao-picking`. Fontes (letra D): **(369) 4** e **(369) 1** (o numero com saldo sem lote) e **(369) 5**
> (a Fila com dois itens) — a "Proxima tarefa detalhada" do plano da 369.
> **Fatia visivel:** sim — no detalhe da requisicao e na **Fila de Separacao**, o numero de "para entregar" do item separado de uma prateleira que
> foi bloqueada passa a ser o que a entrega aceita.

## Fase 0 — medido pela rota (sobre `a7570c10`, sonda e depois `entregaNumeroComSaldoSemLote371.api.test.js`)

Material com lote, sem serie, sem saldo negativo; item separado de (X, L1), X **bloqueada** depois; a "janela" e a entrega com
`origem_automatica: true` (o que a tela manda — C570). Sonda: o numero do detalhe e da Fila contra a previa da entrega para cada quantidade.

- **D (369) 4 reproduzido (RN-371.01):** L1 X 2 (do item) e A 1 (guardado por outra requisicao, prateleira livre), B 1 sem lote; item de 2 → detalhe
  e Fila **2**; a entrega aceita **1** (2 → 400).
- **D (369) 1 reproduzido (RN-371.02):** L1 X 2, B 2 sem lote, a padrao tambem bloqueada → **2**; a entrega nao aceita nada (1 → 400).
- **Medido no caminho (RN-371.03/.04):** L2 1 em A + 1 sem lote, padrao bloqueada → **2**, aceita 1; e **sem** padrao bloqueada, L1 so na X + 2 sem
  lote → **2**, aceita 1. Sobre HEAD: 4 de 4 vermelhos pela assercao do numero.
- **D (369) 5 reproduzido (RN-371.05):** dois itens de 1 separados de (X, L1), L1 X 2, L2 A 1 → a Fila **1 e 1**, os dois juntos → 400 *"⟨m⟩:
  Localização X está bloqueada"*. O detalhe (na ordem, conferido pela previa desde a 287) ja dizia 1 e 0. Com L1 A 1 em vez de L2: o mesmo.

**Causas:** (a) com saldo sem lote, `tetoAteABloqueada` ficava com o numero de antes (B1813: a regra nova so sem saldo sem lote — a 369 mediu que
o teto pelos lotes caia a 0 onde a entrega aceitava 1, RN-369.04b). O automatico com lotes **e** saldo sem lote passa por contas que o teto nao
repete (as fatias da 207, a 283, a B1812, a 370, o so na bloqueada com guarda propria). (b) `dividirAteABloqueadaNaFila` contava a parte de cada
item como saindo da origem (`co`), sem tirar dos lotes simulados.

## Decisoes (letra B)

- **B1816** (D (369) 4 e 1) — com a origem bloqueada ou inativa, sem outras prateleiras, material com lote e **saldo sem lote**, o teto do item e o
  que a **previa da propria entrega** aceita para o item sozinho, como a janela o manda (`origem_automatica`): a caixa inteira, senao a
  bisseccao nas casas decimais (a regua da 287), ate `MAX_PREVIAS_NA_ORDEM` (40). Requisicao fora de PODE_ENTREGAR ou previa com erro (nao 4xx):
  o numero de antes. **Descartado:** repetir a conta do automatico no teto (os lotes fora da bloqueada + o sem lote pela padrao): a sonda mostrou
  casos que a conta nao alcanca (RN-371.04 — padrao livre, 2 sem lote, a entrega so aceita 1); a previa em todo item (o custo que a B1813
  descartou — aqui so no caso estreito). Reversivel (um ramo).
- **B1817** (D (369) 5) — na Fila (`dividirAteABloqueadaNaFila`), o item cuja origem esta numa prateleira bloqueada ou inativa nao tira nada da
  origem: a parte inteira entra no automatico simulado e a guarda que fica e a do automatico (`parte - troca`, Etapa 196). O numero so diminui.
  Depois da Fase 5: (a) o item da origem bloqueada que caiu a 0 continua contando como irmao (a simulacao e a conferencia pela previa do detalhe
  rodam com 1 so item positivo, RN-371.08); (b) sem saldo sem lote, quando nenhum lote limita (`cabeNumaBaixaAteABloqueada` null), o que os lotes
  dao fora da bloqueada (RN-371.07; a mesma regra da 369).
  **Descartado:** conferir a Fila pela previa (o detalhe ja confere; na Fila seriam previas por requisicao a cada abertura).

## Regras de negocio (teste `server/tests/api/entregaNumeroComSaldoSemLote371.api.test.js`)

- **RN-371.01** — L1 X 2 (item de 2 separado de X — L1) + A 1 do L1 guardado por outra requisicao + B 1 sem lote. X livre: Fila **2** (controle). X
  bloqueada: detalhe e Fila **1**; entregar 2 → 400; entregar 1 → 200.
- **RN-371.02** — L1 X 2 + B 2 sem lote; X e a padrao bloqueadas: **0** e **0**; entregar 1 → 400.
- **RN-371.03** — L1 X 2 + L2 A 1 + B 1 sem lote; X e a padrao bloqueadas: **1**; entregar 2 → 400; 1 → 200.
- **RN-371.04** — L1 X 2 + B 2 sem lote; X bloqueada, padrao livre: **1**; entregar 2 → 400. Controle: X livre → **2** e entregar 2 → 200.
- **RN-371.05** — dois itens de 1 separados de X — L1; L1 X 2, L2 A 1; X bloqueada: Fila **1 e 0** (antes 1 e 1), detalhe na ordem 1 e 0; os dois
  juntos → 400; so o 1o → 200.
- **RN-371.06** (controle) — o mesmo com L1 A 1 e L2 B 1 livres: Fila **1 e 1** e os dois juntos → 200.
- **RN-371.07** (Fase 5) — dois itens de **2** separados de X — L1; L1 X 4, L2 A 1; X bloqueada: Fila **1 e 0** (antes 1 e 1); entregando 1 cada,
  a guarda que fica (1 de cada) tira o L1 da fila e nenhum lote limitava; agora, sem saldo sem lote, o que os lotes dao fora da bloqueada.
- **RN-371.08** (Fase 5, regressao da B1816) — 1 sem lote na padrao P; L1 X 3; item 1 de 2 separado de X — L1, item 2 de 1 sem origem; X e P
  bloqueadas: o detalhe **na ordem** mostra **0 e 0** (o que a janela pre-preenche; a entrega nao aceita nada). Com o item 1 caindo a 0 pela B1816, o
  item 2 ficava sozinho e saia da conta (e da conferencia pela previa da 287): a janela pre-preenchia 1 e o Confirmar recusava.
- **RN-371.09** (controle) — L1 X 3, L2 A 1, 2 sem lote na padrao livre; item 1 de 2 de X — L1, item 2 de 1 no automatico: Fila **1 e 1** e os dois
  juntos → 200 (com saldo sem lote a Fila nao limita pelos lotes).
- Continuam: **RN-369.01..04b** (sem saldo sem lote, a regra da 369; com saldo sem lote o numero nao cai abaixo do que a entrega aceita).

## Contrato (congelado, sem campo novo)

- `GET /api/almoxarifado/requisicoes/:id` — `quantidade_entregavel` e `saldo_entregavel_lote` mudam de valor no caso (a).
- `GET /api/almoxarifado/fila-separacao` — `entregavel` muda de valor nos casos (a) e (b).
- `PUT /requisicoes/:id/entregar` — sem mudanca.

## Travas

So le. A previa (`previaDaEntrega`) roda **sem** trava, como a da 287 (quem entrega de verdade confere de novo sob as duas travas).

## Tasks (todas `tronco`: o teto e a Fila do mesmo motor)

- [x] **T1** (`a31f2c29`) — sonda (Fase 0), teste vermelho, conserto (B1816, B1817), controle positivo.
- [x] **T2** — vizinhos (entrega, Fila, detalhe): 65/65 antes da Fase 5 e de novo depois do fix-round.
- [x] **T3** — Fase 2 e Fase 5 (um revisor fresco); fix-round dos achados 1 e 2 (RN-371.07/.08/.09) no commit seguinte.
- [x] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Pontos de atencao

- A previa so roda no caso estreito: origem da separacao bloqueada/inativa, sem outras prateleiras, material com lote, sem serie, com saldo sem
  lote. Custo: 1 previa quando a caixa inteira passa; senao ate ~log2(caixa × 10^casas) + 1, no maximo 40.
- A Fila e o detalhe usam o mesmo `tetoDaEntregaPeloLote`: os dois herdam a B1816.

## Resultado

- Teste: 9/9. Sobre `a7570c10` (antes da etapa) .01 a .05 vermelhos pela assercao do numero; sobre `a31f2c29` (antes do fix-round) .07 e .08
  vermelhos. Sabotagens (ancora contada, copia, md5): sem o ramo da previa → .01 .02 .03 .04; a previa sem `origem_automatica` → .01 .03 .04; a
  bisseccao sem o `lo` → .01 .03 .04; sem o ramo `origemFora` da Fila → .05; o irmao a 0 fora da conta → .08; sem o "pelos lotes" → .07; o "pelos
  lotes" com saldo sem lote → .09.
- **Divergencia do plano:** Fase 2 e Fase 5 num revisor fresco so, sobre plano e codigo.
- **Fase 5 (revisor fresco, sonda pela rota antes × depois, 3 sementes × 60 cenarios):** o item sozinho que prometia mais que a entrega aceita
  caiu de 17 para 0; o gesto real (Confirmar com o pre-preenchido do detalhe) recusado caiu de 17 para 7 em 180; os numeros da Fila juntos recusados,
  de 70 para 14. Achados: (1) a Fila com itens de 2 (a guarda que fica tira o lote da fila) — **corrigido**, RN-371.07; (2) **regressao** no detalhe
  (o irmao no automatico ficava sozinho e saia da conferencia pela previa) — **corrigida**, RN-371.08 (eram os 7 gestos recusados); (3) fracao: a
  bisseccao anda nas casas decimais da caixa (a regua da 287) — caixa 1 kg em que a entrega aceita 0,5 mostra 0: D (371) 2; (4) custo: 1 a 40 previas
  por item no caso estreito, sem teto por GET da Fila (medido: caixa 37,123 kg → 16 previas; ~60 requisicoes acumuladas → ate 94 previas por GET,
  1,5 s → ~2,2-2,65 s em banco na memoria): D (371) 3. Nao reproduziu: numero de item sozinho acima do aceito, excecao, prateleira inativa.
- **Retro:** rodadas de correcao ate verde 2 (o fix-round da Fase 5); achados da revisao 4 reais (2 corrigidos, 2 registrados), 0 ruido;
  paralelismo: nenhum galho; defeito que escapou: a preencher na proxima etapa.

## Proxima tarefa detalhada

A **D (370) 1** (plano da 370, "Proxima tarefa detalhada"): o material com lote cujo item foi separado de duas prateleiras sem lote fica fora das
conferencias. Depois, a **D (371) 1**: o numero **proprio** do item no automatico (sem origem) com saldo sem lote e a padrao bloqueada ainda promete o
que a entrega recusa (RN-371.08: a Fila mostra 0 e 1; a entrega nao aceita nada; o detalhe na ordem ja diz 0 e 0) — `tetoAteABloqueada` devolve null
para o item sem parte quando nenhum lote limita. Contrato: `GET /fila-separacao` (`entregavel`) e `GET /requisicoes/:id` (`quantidade_entregavel`),
sem campo novo. Ponto de atencao: a previa por item custa (D (371) 3) — preferir a conta (a B1812 e a 370 ja dizem quando o resto sem lote recusa).
