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
- **RN-293.08** (a previa herda) — `previaDaEntrega` no .01 e no .06 devolve a frase (antes: null); nos controles 200, null.
- **RN-293.09** (sonda diferencial, Fase 5) — cenarios aleatorios (o gerador da 292 com saldo negativo e padrao bloqueada mais frequentes, e um
  gerador sem lote com guarda para a D (278) 2), montados duas vezes da mesma semente sobre `86f4ca34` e sobre a nova: (a) nenhum aceito antes e
  recusado agora; (b) toda recusa nova deixa o estoque intocado; (c) as recusas que ja vinham antes da baixa tem a mesma frase.

## Contrato (congelado)

- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nenhuma frase nova; a recusa *"⟨material⟩: Localização ⟨padrão⟩ está bloqueada"* (a) da parte
  automatica de material com lote que aceita saldo negativo, sem guarda no material, e (b) do segundo (ou seguinte) automatico do material sem lote,
  passa a vir **antes** de qualquer baixa. Nada que passava passa a recusar.
- `requisitionService.previaDaEntrega` — sem mudanca de contrato (herda).
- `soLoteAteABloqueada(db, planos, origemPorItem, seriesPorItem, { autoPelaPadrao, restoAutomatico })` — interno; o quinto parametro e opcional.

## Tasks

- [ ] **T1 (tronco, servidor)** — teste `server/tests/api/entregaPadraoBloqueadaSaldoNegativoESegundoAutomatico.api.test.js` (RN-293.01..08),
  vermelho sobre HEAD; `soLoteAteABloqueada` com os automaticos pela padrao; o conjunto `autoPelaPadrao`; o laco da 278 para todos os automaticos.
  Controle positivo por sabotagem (perl, ancora contada = 1, copia no scratchpad, md5 antes/depois/restaurado).
- [ ] **Fase 2** — revisor fresco (uma passada).
- [ ] **T2** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-293.09).
- [ ] **T3** — suites sozinhas; fechamento.

Sem tela: um tronco so.

## Pontos de atencao

- A ordem no laco: passada 0, passada 1, '2p', passada 2 (`planos` × `pedacos`). A conferencia nova da D (289) 3 entra na lista da passada 2 de
  `soLoteAteABloqueada`, intercalada com os automaticos com serie; a da D (278) 2 fica na conferencia da 278 (antes da 283 e da 289).
- Leituras a mais: so no material com lote e pedaco automatico (uma leitura do material + a da padrao), e as de guarda so com a padrao recusando
  e saldo negativo. Nao usar `saldoDisponivelParaItem` (ha teste que conta as chamadas dela — `entregaDisponivelNegativo` RN-12).
- O fuzz da 207 (`entregaGuardaSemLote`) espia a leitura das guardas sem lote; a extensao da 278 so le a mais com a padrao bloqueada.
- A trava: so le, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava.
