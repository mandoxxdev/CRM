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
  X-09 livre (S3), entregando [S1, S2] → 200 (o automatico sai de X-09); (c) o lote que comeca numa livre: L1 A-01 2 (S1, S2), B-01 1 (S3), item
  de 3 separado 1 de A-01 e 2 numa rodada automatica, entregue [S1, S2, S3] → 200 (o automatico tira A-01 e depois B-01 — C571, como antes);
  (d) material que aceita saldo negativo, o base → 200.
- **RN-292.05** (saldo negativo com a padrao bloqueada) — o base num material que aceita saldo negativo, B-01 livre e P-01 bloqueada → 400
  *"⟨material⟩: Localização P-01 está bloqueada"*, nada baixado. **Antes:** com `SAIDA A-01/L1/1` gravada.
- **RN-292.06** (a previa herda) — `requisitionService.previaDaEntrega(db, R, payload)` no cenario da .01 devolve a frase (antes: null); com B-01
  livre, null.
- **RN-292.07** (segunda rodada) — o item de 2 separado 1 de A-01 — L1, entregue 1 (S1); separado 1 de novo de A-01 — L1 (S? — a entrada de mais
  1 do L1 em A-01, S5), e a segunda rodada entrega 2 com [S5, S2] (acima do separado: a parte 1 na passada 0, 1 automatico) com B-01 bloqueada →
  400, nada baixado. *(Se, medido, a segunda rodada nao gerar o pedaco automatico, o cenario sai e o motivo fica nas divergencias.)*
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

- [ ] **T1 (tronco, servidor)** — teste `server/tests/api/entregaSerieAutomaticaNaPrateleiraBloqueada.api.test.js` (RN-292.01..07) vermelho sobre
  HEAD nas recusas; a extensao de `soLoteAteABloqueada`; controle positivo por sabotagem (perl, ancora contada, md5): S1 sem os pedacos
  automaticos com serie → .01 .02 .03 .05 .06 .07; S2 os automaticos antes da passada 1 → .02; S3 sem tirar o automatico anterior → .03; S4 sem as
  bloqueadas por ultimo → .04 (b)/(c); S5 o automatico SEM serie entrando tambem → algum controle da .04 ou da diferencial (se nada cair, declarar).
- [ ] **T2** — Fase 5 (revisor fresco, sondas executadas, a diferencial RN-292.08).
- [ ] **T3** — suites sozinhas; fechamento.

Sem tela: nada a paralelizar (um tronco so).

## Pontos de atencao

- A ordem no laco: passada 0 de todos, passada 1 de todos, '2p', passada 2 de todos (`planos` × `pedacos`). A simulacao: passada 0 (par exato),
  passada 1 (so lote), passada 2 so dos itens com serie e lote.
- `pd.quantidade` lido antes da '2p' (que so muda pedaco de item sem serie).
- A trava: so le, dentro da `entregarSemTrava`, sob as duas travas na entrega de verdade; nada novo grava.
