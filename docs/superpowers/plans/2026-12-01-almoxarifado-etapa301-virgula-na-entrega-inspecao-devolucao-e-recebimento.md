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

- [x] **T1 (servidor)** — `82107453` — RN-301.01/.02: entrega. Os dois literais de `quantidadeArredondadaRequisicao`, o helper `E1` de
  `entregavelDeIrmaos` (fracao interpolada) e um cenario novo em `entregaDisponivelNegativo` (a re-checagem do laco com fracao: so o gancho alcanca a
  segunda recusa — a sabotagem dela passava verde sem ele). Os testes puros das partes ficaram no teste novo do T2.
- [x] **T2 (servidor)** — `9e3aa3f7` — RN-301.03..08. Teste novo `virgulaNaEntregaEInspecao.api.test.js` (10); `quantidadeArredondadaServicos`
  :260, :301 e o `semFlag` de `recebimentoExcedente` (1000 -> *"1.000"*) passam a virgula.
- [x] **Integracao (parcial):** a recusa da entrega pela rota (previa) e pelo gancho (leitura fresca); o *"Informe o lote"* pela rota do desbloqueio
  e pelo motor (o campo `sem_lote` numero, `lotes_texto` com virgula); a frase do sucateamento pela NC pelo servico sobre o mesmo bloqueado.
  **Divergencia:** a frase da NC pela rota da decisao (liberar/devolver) nao foi montada — o cenario custa uma inspecao reprovada com lote e o
  Desbloquear no meio; ficou conferida pela leitura (F (301)).
- [x] Rodados um por um os 42 arquivos que citam as frases: 37 verdes, 5 vermelhos pelo texto esperado (os cinco acima), corrigidos e verdes.
- [x] Controle positivo: 20 sabotagens por local (`perl` com ancora contada e md5), cada uma derruba a sua; S2 (a segunda recusa) so depois do
  cenario novo.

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

## Fase 5 (revisor fresco, adversarial, sondas executadas e apagadas)

Rodou 81 arquivos um por um (os 69 que citam as frases e variantes, mais 12 achados por outras palavras): **508 cenarios, 0 falhas**. Conferiu os
helpers que montam a frase por interpolacao contra os argumentos: nenhum recebe fracao nem numero de mil para cima.
1. **[Baixo, reproduzido, registrado — D (301) 3]** O final da inspecao separa os lotes por `", "` sem unidade depois do numero: a virgula decimal
   encosta no separador, *"(lotes L1 1,5, L2 0,5, sem lote 0,5)"* (`requisitionService.js:509`). Legivel pelo codigo do lote; trocar para `"; "`
   mudaria a frase inteira (testes e manual de inteiros). **Descartado** agora.
2. **[Baixo, registrado — entra na D (301) 1/2]** Outras frases com numero cru na mesma janela da entrega: a do material critico (*"⟨q⟩ excede o
   separado ainda não entregue (⟨n⟩)"*, `requisitionService.js:3584`), a devolucao a prateleira (:5115) e o estorno do bloqueio sem lote
   (`stockService.js:4544`).
3. Sem achado: nenhum campo numerico mudou (`sem_lote` numero); ids crus; nada le essas frases de volta.

## Divergencias do plano

- A frase da NC pela rota da decisao (liberar/devolver) nao foi montada no teste (integracao parcial, acima); a do sucateamento, de mesma forma, foi.
- A segunda recusa da entrega (releitura do laco) so tinha teste com inteiros: a sabotagem passava verde; ganhou o cenario com fracao pelo gancho.
- Os testes puros das partes da entrega ficaram no teste novo do T2 (`9e3aa3f7`), nao no commit do T1.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (os cinco arquivos que esperavam o ponto, antes do commit).
- Achados: Fase 2 — 5 (2 medios absorvidos, 1 medio registrado, 1 baixo absorvido, 1 sem achado). Fase 5 — 2 baixos registrados, 0 falhas. Ruido: 0.
- Paralelismo: T1/T2 sequenciais; a Fase 2 rodou junto com o T1, a Fase 5 com os documentos e o Jest da tela.
- Defeito que escapou: (preencher na etapa seguinte). Da 300: nenhum achado aqui.

## Proxima tarefa detalhada — D (301) 1: a virgula nas frases "em A-01 ha X …" e "no lote L ha X …" (o `r6`)

- **O que falta:** as frases da separacao/entrega por endereco e por lote que formatam com um `r6` local (`Math.round(x*1e6)/1e6`, ponto):
  `mensagemSeparadoDeOutras` (`server/services/almoxarifado/requisitionService.js:383`, *"em A-01 há 4 para esta entrega, mas 2 já está separado dali
  para outra requisição (R-1); sobra 2, que não cobre a quantidade (3)"* — chamada em :1861 e :3804), a da propria requisicao (:1845, *"… mas 1 sai
  dali nesta entrega para outra peça desta requisição; sobra …"*), `fraseLivreDoLote` (~:1874, *"no lote L1 há 4 UN, mas só 2 podem sair nesta …"*,
  com os cinco trechos `retido`/`inspecao`/`guardado`/`propria`/`jaPedido`) e a de ~:1898 (*"no lote L1 só 2 podem sair de prateleira livre …"*).
  Na mesma janela, a recusa de maximo ja sai com virgula (300/301) e estas com ponto.
- **Caminho:** trocar o `r6` local de cada uma por `numeroPtBr` (`quantidadeDoMovimento.js`, que ja arredonda a seis casas) e o `${qty}` cru tambem.
  So texto. Medir ANTES, inclusive os helpers que interpolam: `grep -rlF "para esta entrega, mas"` da 5 arquivos, `"para esta separação, mas"` 4,
  mais os de *"no lote"* / *"podem sair"*; `entregaSaiDeGuardaDoIrmao.api.test.js:190` usa 3.999999 (vai virar *"3,999999"*). Rodar um por um os que
  citam as frases antes da suite.
- **Pontos de atencao:** a tela pode repetir alguma dessas frases localmente (a 299 deixou as frases de tres casas, D (299) 2) — conferir a Fila e a
  janela da separacao; os ids e numeros de requisicao (*"R-1"*) nao passam pela funcao.
- **Ja pronto, nao reabrir:** as recusas de saldo do motor, separacao, remessa, sucata e recontagem (300); a recusa da entrega, o *"Informe o lote"* e a
  NC, inspecao, devolucao e excedente (301).
- Candidatos depois: **D (301)** 2 (conferencia do recebimento, remessa/retorno, devolucao por serie), **D (299) 2**, **D (293) 1**, **D (289) 2**.

## Verificacao (rodada depois de `9e3aa3f7`, o ultimo commit de codigo, cada suite sozinha)

- Servidor: `test:api` **715/719 arquivos** (8874 ✓, 5 ✗) — as 4 falhas aceitas, de outro desenvolvimento: `listasNotificacoesPortao` (1),
  `propostaBilingueTemplate` (1), `propostaModeloPortao` (2), `propostaPdfExigeLogin` (1); nenhum ENOBUFS. `test:almoxarifado` **44/44**;
  `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16.
- Cliente: Jest **286/286 suites, 3619/3619 testes** (`--maxWorkers=2`). A tela nao mudou nesta etapa: build nao rodado.
