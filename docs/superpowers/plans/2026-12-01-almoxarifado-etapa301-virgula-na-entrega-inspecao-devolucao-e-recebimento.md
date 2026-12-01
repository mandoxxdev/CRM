# Etapa 301 — A virgula na entrega, na inspecao, na devolucao e no recebimento (D (300) 1)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_virgula-na-entrega-inspecao-devolucao-e-recebimento.md` (2h), commit `e03aa19f`.
> So texto: nenhuma gravacao nova, nenhuma trava, nenhum gate, nenhum campo numerico do JSON muda.
> **Fatia visivel:** toda ela — a virgula nas recusas da entrega, da inspecao, da nao conformidade, da devolucao e do recebimento.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 300 (D (300) 1): a recusa da entrega primeiro (a mesma tela da separacao, que ja tem virgula), o *"Informe o lote"*
junto com a frase da NC, devolucao, recebimento, inspecao. Descartadas por ora: **D (299) 2**, **D (293) 1**, **D (289) 2**.

## Fase 0 — medido (sobre `80b901e4`)

- **Entrega** (`server/services/almoxarifado/requisitionService.js`): a recusa E1 na previa (:3957) e na leitura fresca (:4023) interpola `${qty}` cru e
  `Q.qtd(max)`, `Q.qtd(pendente)`, `Q.qtd(disponivel)`; os finais `sufixoDisponivelNegativo` (:472, *"(2.5 PC bloqueados, …)"*) e
  `sufixoInspecaoNaEntrega` (:497, *"— 0.5 PC em inspeção (lotes L1 0.3, sem lote 0.2) …"*); as frases do lote `fraseEntregaLoteImpedido` (:2906) e
  `fraseEntregaGuardaDeOutra` (:2953). A separacao (:2154) ja usa `numeroPtBr` (Etapa 300).
- **Inspecao / NC**: *"Informe o lote: só X UN bloqueado(s) sem lote — o resto está em lote (L1: Y)"* (`stockService.js:2177-2182`; a lista vai no
  campo de erro `lotes_texto`, o numero cru em `sem_lote`); a frase da liberacao pela NC (`nonConformityService.js:1098-1101`, monta com
  `e.sem_lote` e `previsto.quantidade` CRUS + `e.lotes_texto`), a da devolucao pela NC (:1690-1703) e a do sucateamento pela NC
  (`scrapDisposalService.js:444-459`), as tres com a mesma lista; *"Aprovado + reprovado (X) tem de fechar com o retido (Y)"* (`inspectionService.js:236`).
- **Devolucao**: *"Devolução acima do entregue: a saída S entregou X, já foram devolvidos Y[, V já voltaram …][, E já voltaram … exclusão] e restam R"*
  (`returnService.js:89-102`).
- **Recebimento**: *"Quantidade recebida (X) maior que a esperada (Y) no item #N"* e *"… maior que o saldo do pedido (Y) para o material C"*
  (`receiptService.js:717-732`; chamadas :822, :883, :1009).
- **Testes** (com a licao da 300: procurar tambem os que interpolam): 21 arquivos com *"não é possível entregar"*; helpers que interpolam em
  `entregaLoteEmInspecao`, `entregavelDeIrmaos`, `separacaoTetoFisicoIntegracao`, `entregaDisponivelNegativo`, `devolverSeparadoIntegracao`, os sete
  `E2 = (mat, n, f, …)` das frases do lote, `bloqueioSabeOLote:283` (M1), `devolucaoDoQueVoltou`/`oQueJaVoltouIntegracao` (ACIMA),
  `ncDevolucaoDepoisDoSemLote`/`sucateamentoDepoisDoSemLote` (L1MSG, S). Com ponto literal: `quantidadeArredondadaRequisicao.api.test.js` :202, :212;
  `quantidadeArredondadaServicos.api.test.js` :260, :301. Tela: nenhum teste com fracao nessas frases (as simuladas sao inteiras ou repassadas).
  **Todos os arquivos que citam as frases rodam um por um** antes da suite.
- Nenhum codigo le essas mensagens de volta (a NC le o campo `lotes_texto`, nao a mensagem).

## Decisoes (B1705)

- **(1)** `numeroPtBr` (o do servidor, Etapa 300) no TEXTO de todas as frases acima; no *"Informe o lote"* a lista `lotes_texto` passa a virgula, e as
  tres frases da NC passam os seus numeros pelo `numeroPtBr` na mesma etapa — os dois lados juntos (o ponto de atencao da 300). O campo `sem_lote` do
  erro continua **numero**.
- **(2)** O separador da lista continua `"; "` e o rotulo `"L1: 2,5"` — a virgula decimal nao colide com o `;`. **Descartado:** trocar para `" e "`.
- **(3) Fica para depois (D (301)):** as outras mensagens com numero (conferencia do recebimento, remessa/retorno do terceiro alem da recusa de saldo,
  devolucao avulsa por serie, avisos de console). **Descartado** fazer todas agora: passaria do tempo.

## Regras de negocio

- **RN-301.01** (a recusa da entrega) — *"⟨material⟩: não é possível entregar 0,3 PC. Máximo: 0,2 (pendente: 0,2, disponível: 0,2)"* na previa e na
  gravacao; com o disponivel negativo *"… está negativo (0,5 PC bloqueados): …"*; com a inspecao *"— 0,5 un em inspeção (lotes L1 0,3, sem lote 0,2) só
  saem depois de decidida a inspeção"*.
- **RN-301.02** (as frases do lote na entrega) — *"… não é possível entregar 2,5 un — faltam 0,5 un em lote que pode sair. Em lote impedido: L2
  (bloqueado, 0,5 un). …"*; a da guarda de outra caixa igual.
- **RN-301.03** (*"Informe o lote"*) — *"Informe o lote: só 0,5 UN bloqueado(s) sem lote — o resto está em lote (L1: 1,5)"*; o erro continua com
  `sem_lote` numero.
- **RN-301.04** (as frases da NC) — liberar, devolver e sucatear pela NC: *"… só 0,5 UN do bloqueado está sem lote e a reprovação tem 2 UN — … (o resto do
  bloqueado está em lote: L1: 1,5). …"*; *"O lote L1 tem só 0,5 UN, menos que a reprovação: …"*.
- **RN-301.05** (inspecao) — *"Aprovado + reprovado (0,3) tem de fechar com o retido (1)"*.
- **RN-301.06** (devolucao) — *"Devolução acima do entregue: a saída S entregou 0,3, já foram devolvidos 0,1 e restam 0,2"* (e os trechos do que voltou
  por fora/pela exclusao).
- **RN-301.07** (recebimento) — *"Quantidade recebida (2,5) maior que a esperada (2) no item #N — …"*; *"… maior que o saldo do pedido (0,5) …"*.
- **RN-301.08** (F (300)) — com fracao e virgula, as recusas da 300 sem teste proprio que couberem: *"Quantidade em inspeção insuficiente: 0,5"*,
  *"Saldo disponível insuficiente para enviar ao terceiro: 2,5 UN"*, *"Saldo livre do lote L insuficiente para bloquear: 1,5 UN"*.
- **RN-301.09** (o que nao muda) — campos numericos do JSON, inteiros abaixo de mil (*"2"*; de mil para cima ganham o ponto do milhar, *"1.000"*, como
  na 300 — Fase 2), os ids no texto (*"item #1234"*, *"a saída 1234"*: nao passam pelo helper), status, a ordem das recusas; as mensagens fora da lista.

## Tasks

- [ ] **T1 (servidor)** — RN-301.01/.02: entrega. Teste novo `server/tests/api/virgulaNaEntregaEInspecao.api.test.js` + os dois literais de
  `quantidadeArredondadaRequisicao`.
- [ ] **T2 (servidor)** — RN-301.03..07: inspecao, NC, devolucao, recebimento; RN-301.08 no mesmo teste novo; `quantidadeArredondadaServicos` :260, :301.
- [ ] **Integracao:** a recusa da entrega pela rota (previa e gravacao), o *"Informe o lote"* pela rota do desbloqueio e a frase da NC pela rota
  da decisao, o mesmo material.
- [ ] Rodar um por um os arquivos que citam as frases; Fase 5; suites; fechamento.

## Contratos

- Recusas (400, `{ error }`): as mensagens literais das RN-301.01..08; status, codigos (`SEM_LOTE_INSUFICIENTE`) e campos (`sem_lote` numero) inalterados.

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido]** O milhar: `numeroPtBr` poe ponto em inteiro de mil para cima — a RN-301.09 dizia "inteiros nao mudam"; corrigida.
   `recebimentoExcedente.api.test.js:348` (`semFlag(1000, 10, …)`) passa a *"1.000"*.
2. **[Medio, absorvido]** Os ids no mesmo texto (`#${referencia}`, `a saída ${movimentacaoSaidaId}`) nao passam pelo helper — conferido no diff e no
   teste (*"item #1234"*).
3. **[Medio, registrado — D (301) 1]** A familia *"em A-01 há X para esta entrega, mas … sobra Y, que não cobre a quantidade (Z)"*
   (`mensagemSeparadoDeOutras` :383 e :1845, com `r6`) aparece na entrega e na separacao e continua com ponto. Fica para a proxima: e outra frase,
   com outros testes (`entregaSaiDeGuardaDoIrmao:190` e os da 198/208/252).
4. **[Baixo, absorvido]** `entregavelDeIrmaos.api.test.js:324` (`E1(c.nome, 1.01, …)`) monta a recusa com a fracao interpolada — passa a virgula.
5. Sem achado: nenhum codigo le essas mensagens de volta; `lotes_texto` so e colado no texto da NC; a tela nao refaz essas frases (o aviso
   proprio das Inspecoes ja usa `numeroPtBr`).
