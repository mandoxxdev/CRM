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
- Continuam: **RN-369.01..04b** (sem saldo sem lote, a regra da 369; com saldo sem lote o numero nao cai abaixo do que a entrega aceita).

## Contrato (congelado, sem campo novo)

- `GET /api/almoxarifado/requisicoes/:id` — `quantidade_entregavel` e `saldo_entregavel_lote` mudam de valor no caso (a).
- `GET /api/almoxarifado/fila-separacao` — `entregavel` muda de valor nos casos (a) e (b).
- `PUT /requisicoes/:id/entregar` — sem mudanca.

## Travas

So le. A previa (`previaDaEntrega`) roda **sem** trava, como a da 287 (quem entrega de verdade confere de novo sob as duas travas).

## Tasks (todas `tronco`: o teto e a Fila do mesmo motor)

- [ ] **T1** — sonda (Fase 0), teste vermelho, conserto (B1816, B1817), controle positivo.
- [ ] **T2** — vizinhos (entrega, Fila, detalhe).
- [ ] **T3** — Fase 2 e Fase 5 (revisor fresco).
- [ ] **T4** — fechamento (`fechar-etapa`, sem 7¼, 7½ e 8).

## Pontos de atencao

- A previa so roda no caso estreito: origem da separacao bloqueada/inativa, sem outras prateleiras, material com lote, sem serie, com saldo sem
  lote. Custo: 1 previa quando a caixa inteira passa; senao ate ~log2(caixa × 10^casas) + 1, no maximo 40.
- A Fila e o detalhe usam o mesmo `tetoDaEntregaPeloLote`: os dois herdam a B1816.
