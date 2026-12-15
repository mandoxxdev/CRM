# Almoxarifado — Etapa 365: a entrega automática não tira peça de prateleira bloqueada (C571, D (292) 1) e o botão de um clique (C570)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 364 (`2026-12-14-almoxarifado-etapa364-os-reaberta-e-lote-bloqueado.md`) e o item 1 da
> estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_entrega-prateleira-bloqueada-e-separado.md` (1h45). Feature 07 (requisições). Letra B:
> **B1806**. Execução sem subagentes (pedido desta etapa): as revisões das Fases 2 e 5 são minhas. **Mexe na entrega — tronco, sob a trava por
> requisição e por material (a entrega já segura as duas; nada novo grava fora dela).**

## Medição (Fase 0, 14/12/2026, pela rota, sobre `299a466f`)

### (a) C570 — o botão de um clique com a prateleira da separação bloqueada

- **Já resolvido na Etapa 287** (`3e3f6e14`, `b1847a6d`, **B1682**), mas o item **C570** da letra C continuava sem a marca de resolvido (só o
  resumo do topo e a B1682 diziam). Provado de novo hoje:
  - pela rota: `entregaSegundaRodadaPelaPrevia.api.test.js` **[RN-287.06]** — o detalhe diz `origem_separacao_bloqueada: true`; o um clique é
    recusado com *"⟨material⟩: a origem da separação (⟨X⟩) não serve mais (Localização ⟨X⟩ está bloqueada) — entregue escolhendo de onde sai"*,
    nada baixado; o automático passa;
  - pela tela: `RequisicoesEntregaOrigemBloqueada.test.js` **[RN-287.07]/[RN-287.08]** — o botão de um clique vem apagado com a frase da
    prateleira; a janela abre em *"Escolha de onde sai (a prateleira da separação está bloqueada)"*.
  - Controle positivo (abaixo, Execução): sabotar o campo no detalhe derruba os dois.

### (b) C571 — o automático tira peça da prateleira bloqueada

Reproduzido pela rota (`entregaAutomaticaPulaPrateleiraBloqueada.api.test.js`, vermelho em 5 de 7 antes do conserto):

- **L1 2 em A-01 e 2 em B-01** (bloqueada depois de separar), item de 4 no automático: **200**, 2 peças tiradas de B-01 (uma SAIDA pelo lote sem
  endereço; o claim do motor drena a livre e depois a bloqueada — `claimSaldoDoLote` com `bloqueadasPorUltimo`, Etapa 239).
- **Entregar 4 passa e entregar 3 é recusado — sim** (RN-365.03): L1 (vence antes) 1 em A-01 e 1 em B-01 bloqueada, L2 1 em A-01, 1 sem lote;
  itens X e Y=2 separados no automático. X=1 (total 3): **400** *"Localização B-01 está bloqueada"*, nada sai. X=2 (total 4): **200**, a 1ª baixa
  (2) leva o L1 inteiro, 1 de B-01. A baixa maior "come" a bloqueada do lote que começa numa livre; a menor deixa o lote só na bloqueada para a
  baixa seguinte, e a conferência da Etapa 283 recusa.
- **L1 1 em A-01 e 2 em B-01, L2 2 em C-01**, item de 3: **200** com as 3 do L1 (2 de B-01); o L2 nem é tocado.
- **D (292) 1:** item com série S1 (A-01) e S2 (B-01 bloqueada), entregue todo no automático (`origem_automatica`): **200**, S2 da bloqueada.
- **"Sai de" só pelo lote** (lote escolhido sem prateleira): entregar 3 do L1 (2 em A-01, 2 em B-01 bloqueada) → **200** com 1 de B-01.
- Controles: B-01 livre → 4 numa saída pelo lote; material que aceita saldo negativo → 200 (o motor não confere o endereço do lote).

**Onde:** a parte automática de material com lote sai por `dividirPorLotes(lotesParaOAutomatico(...))` — o lote **sem guarda** vai numa fatia
pelo lote, sem endereço, com o `saldo` inteiro do lote (a bloqueada inclusive). A simulação antes da baixa (Etapa 283, `baixarNaSimulacao`) cede
até o `cap` do lote (a bloqueada inclusive) e só recusa ao **chegar** a um lote que só tem a bloqueada. O só lote e o automático com série (Etapas
289/292, `soLoteAteABloqueada`) tiram "das livres primeiro, depois das bloqueadas".

## Decisões

- **B1806 (decidida pelo André em 14/12, reversível)** — a entrega automática tira o lote **só das prateleiras liberadas** (o lote sai em pedaços —
  as prateleiras livres dele, e o que falta vem dos lotes seguintes na ordem de vencimento); se o que está fora das prateleiras bloqueadas não
  cobre, a entrega **recusa antes de baixar** com a frase de sempre (*"⟨material⟩: Localização ⟨X⟩ está bloqueada"*, X a prateleira bloqueada do
  lote que a baixa alcançaria). Vale para o automático sem série, o automático com série e o só lote. **Como:** (1) a fatia do lote sem guarda vai
  ao motor só até o que o lote tem fora das prateleiras bloqueadas (`semBloqueada`); o que sobra passa ao lote seguinte; se nenhum lote cobre, a
  sobra vai ao lote com bloqueada (o motor recusa — a rede de segurança de quem a simulação não cobre); (2) a simulação da 283 cede só o livre e
  recusa quando a baixa sobra com lote ainda na bloqueada; (3) a do só lote/série (289/292) recusa quando as livres não cobrem. **Descartado:**
  mudar o motor (`claimSaldoDoLote` sem as bloqueadas) — mudaria a saída avulsa e as outras portas, fora do pedido; fatias por prateleira com
  endereço (como o lote com guarda) — a linha sem endereço do lote ficaria de fora, e o livro ganharia uma saída por prateleira; continuar como
  antes (o C571).
- Fica **como antes**: o material que aceita saldo negativo (o motor não confere o endereço do lote — as Etapas 283/289/292 já o deixam de fora); a
  janela de entrega não apaga a série da peça na bloqueada quando o lote tem outra livre (**D (292)** 2, lê as prateleiras ao abrir); a série que
  sai continua sendo a escolhida, não a da prateleira tirada (o claim tira da linha livre do lote — **D (284)** 2, Etapa 366).

## Regras (RN-365.xx)

- **RN-365.01** — L1 2 em A-01 e 2 em B-01 bloqueada, item de 4: detalhe e Fila mostram 2; entregar 4 e 3 recusam antes de baixar; 2 sai de A-01.
- **RN-365.02** — o lote em pedaços: L1 1 em A-01 e 2 em B-01, L2 2 em C-01, item de 3 → SAIDA L1 1 e L2 2; B-01 intacta.
- **RN-365.03** — a não monotonia: totais 3 e 4 recusam os dois; o que cabe (L1 1, L2 1) sai.
- **RN-365.04** — controle: sem bloqueio, uma saída pelo lote.
- **RN-365.05** — material que aceita saldo negativo: como antes.
- **RN-365.06** — série (D (292) 1): todo no automático recusa; com S3 numa livre passa sem tocar B-01.
- **RN-365.07** — só lote: 3 recusa, 2 passa; B-01 intacta.
- **RN-365.08** — (achado da varredura) item de duas prateleiras com a origem bloqueada: o teto é o do item todo no automático fora da bloqueada (3,
  não 6) — provado pela RN-288.15 reescrita.

## Contrato

Nenhuma rota nova. `PUT /api/almoxarifado/requisicoes/:id/entregar` recusa mais (400, frase de sempre); o detalhe e a Fila mostram o que sai fora
das prateleiras bloqueadas.

## Tasks (todas `tronco`, uma pessoa)

- [x] **T1** (`192aaf1f`) — teste vermelho (`entregaAutomaticaPulaPrateleiraBloqueada.api.test.js`), conserto em `requisitionService.js`, controle positivo.
- [x] **T2** — C570: provado pela rota e pela tela (testes da 287 + sabotagem). Nenhum código.
- [x] **T3** (`192aaf1f`) — vizinhos e testes antigos que travavam o C571 (reescritos).
- [x] **T4** — fechamento (este plano, novidades, manual, spec 05, mapa, guia).

## Fase 2 — revisão do plano (minha)

- *RN até o último gesto:* separar (a separação já não escolhe prateleira bloqueada) → bloquear depois → abrir a requisição (o número: `tetoAteABloqueada`
  / `cabeNumaBaixaAteABloqueada`, agora só o livre) → a Fila (`dividirAteABloqueadaNaFila`, a mesma simulação) → a janela e o um clique (o número da
  285/287, a prévia — a mesma conferência da entrega) → entregar (a conferência da 283 antes de baixar, depois as fatias limitadas) → o estorno da
  saída (devolve às linhas de onde saiu: as livres — nada muda). Nenhum gesto posterior aceita o que o anterior recusa.
- *Achado:* o número do item de duas prateleiras com a origem bloqueada (288, Fase 5) era null de propósito porque "o automático aceita 6" — com a
  regra nova o automático recusa 6; o número tem de vir da mesma conta (RN-365.08).

## Execução (14/12/2026)

- **T1 — `192aaf1f`.** Vermelho antes do conserto: 5 de 7 (RN-365.01/.02/.03/.06/.07 — 200 onde a regra recusa, ou as 3 do L1 tirando 2 de B-01); os
  controles .04/.05 verdes. Depois **7/7**. Controle positivo (âncora contada, cópia no scratchpad, md5 antes/sabotado/restaurado `4eaa6b81`): (1) a
  simulação cedendo o `cap` → .01 .03 ("nada baixado"); (2) `dividirPorLotes` sem o limite → .02 .03; (3) o só lote sem a recusa → .06 .07; (4) o teto
  da origem bloqueada de volta a null → RN-288.15; (5) `cabeNumaBaixaAteABloqueada` com a condição antiga → .01 (o número). **(6) Tirar a sobra
  mandada ao lote com bloqueada não derruba nada** (o meu, `entregaLoteSoNaPrateleiraBloqueada`, `entregaDeDuasPrateleirasConfere`,
  `separarDeDuasPrateleiras`, `outraPrateleiraGuarda`): ela só vale onde a simulação da 283 não roda (a '2p' não simulada, D (288) 2) — mantida como a
  forma segura (sem ela a sobra iria ao resto sem lote: linha sem lote negativa com o lote cheio, o achado da Fase 5 da 239) e declarada.
- **T2.** RN-287.06 (rota) verde; `RequisicoesEntregaOrigemBloqueada.test.js` 4/4; sabotagens da tela: a janela sem o campo → RN-287.08; o um clique
  sem o campo → os dois RN-287.07. Restaurado pelo md5 (`492b223b`).
- **T3.** Vizinhos (`entrega*`, `separacao*`, `requisicao*`, `serie*`, `lote*`, `localizacao*`, `bloqueio*` + `grep -l` de `requisitionService`,
  `/entregar`, `/separacao`): 210 arquivos. Primeira rodada: 7 vermelhos, todos travando o C571 — **reescritos** (19 cenários, cada um diz no nome
  "reescrito na Etapa 365"): RN-283.04/.08b/.13/.13b, RN-285.01/.02/.03/.04/.07/.08 (o T6 não traz mais o campo — a divisão do teto somado já dá o que
  a porta aceita; cenário novo em que ele vem: L2 4 em A-01, itens 3 e 3 → 3 e 1), RN-287.01/.02/.03/.05, RN-288.07 (o teto passa a vir: 6) e .15, RN-289.05
  (c), RN-292.04 (c), RN-326.03. Depois **210/210** (uma rodada com `xargs -P 8` derrubou 15 por falta de recurso da máquina; rodados um a um, verdes).

### Divergências do plano

- **RN-365.08 nasceu na varredura** (não estava no plano): o teto do item de duas prateleiras com a origem bloqueada.
- **O campo "na ordem" da 285 deixa de vir** nos cenários em que a divisão do teto somado já basta (o automático ficou monótono); continua vindo onde dois
  itens dividem o livre (3 e 1). A tela, sem o campo, faz a mesma divisão (`maxEntregaNaTela`) — medido no RN-287.01 reescrito (3 e 0 passa).

### Retro

- 1 rodada de correção (os testes antigos); 0 achados de revisão externa (revisões minhas); sem paralelismo; defeito que escapou: preencher na 366.
- O item coube perto da estimativa (1h45), sem passar de 2x — o que pesou foi reescrever 19 cenários antigos que descreviam o C571 como regra.

## Próxima tarefa detalhada — Etapa 366: as peças já separadas no "Sai de" e na saída por série (D (284) 1 e 2)

Fonte: itens 2 e 3 da estimativa `estimativa_2026-12-14_entrega-prateleira-bloqueada-e-separado` (1h30 cada). Plano da 284
(`2026-12-01-almoxarifado-etapa284-outra-prateleira-guarda.md`) e a **D (284)** do documento de novidades.

- **D (284) 1:** na **entrega**, o "Sai de" escolhido à mão por um item não desconta a **outra** prateleira (a '2p', `partes_separacao_almoxarifado`)
  de outro item da mesma requisição — "a conta dos irmãos na entrega lê só a primeira prateleira" (`guardaDosIrmaosNoPar` lê
  `origem_separacao_id`/`lote_separacao_id`, não as partes). A separação já desconta (**B1671**). Medir pela rota primeiro: item A separado 2 de A-01
  (primeira) e 2 de B-01 (outra prateleira); item B com "Sai de" B-01 escolhido à mão; B-01 tem 3. Entregar B com 3 de B-01 passa e deixa A sem a peça?
- **D (284) 2:** a saída por **número de série** — a avulsa (`saidaPelaSerie`, `fatiasDaSerieNaSaida` em `stockService.js`, que já desconta a
  primeira prateleira das caixas: `parteOrigemSql` + `origem_separacao_id`) e a parte automática da entrega com série — não lê as outras prateleiras.
  Medir a avulsa primeiro.
- **Pontos de atenção:** a entrega roda sob as duas travas (CLAUDE.md); a saída avulsa roda o motor sob `naTravaDoMaterial`. As partes da separação:
  `lerPartesDaSeparacao`, `itensEPartesSql`, `caixaVivaSql`. Reproduzir antes de corrigir; se não reproduzir, registrar o cenário.

