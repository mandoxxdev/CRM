# Etapa 302 — A virgula no resto das mensagens do almoxarifado (D (301) 1 e 2)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_virgula-no-resto-das-mensagens.md` (2h30), commit `1ccd9920`.
> So texto: nenhuma gravacao nova, nenhuma trava, nenhum gate, nenhum campo numerico do JSON muda.
> **Fatia visivel:** toda ela — a virgula nas recusas que sobraram e nos avisos por e-mail.
> **Objetivo:** fechar o tema da virgula nas mensagens do servidor do almoxarifado (300, 301, 302). O que fica com ponto esta medido no fim.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 301 (D (301) 1: o `r6` das frases "em A-01 ha …" / "no lote L ha …") e a D (301) 2 (o resto das mensagens
com numero). Pedido do pacote: fechar o tema nesta etapa. Descartadas por ora: **D (299) 2**, **D (293) 1**, **D (289) 2**.

## Fase 0 — medido (sobre `dfc8186e`)

Varredura por `perl` (script no scratchpad, nao versionado): toda linha de `server/services/almoxarifado/*.js`, `routes/almoxarifado.js` e
`routes/almoxarifado/*.js` com interpolacao `${…}` cuja expressao nao passa por `numeroPtBr`, fora SQL e comentario, filtrada por nomes com
cara de numero (qtd, saldo, quant, livre, total, …): **341 linhas**, classificadas a mao. Concatenacao com `' + x` em mensagem: nenhuma. As
rotas: so contagens inteiras (*"(3 item(ns))"*) e status — nada a trocar (a recontagem da conferencia ja passou na 300).

- **Separacao/entrega** (`requisitionService.js`): `mensagemSeparadoDeOutras` (:383), a da propria requisicao (:1845), `fraseLivreDoLote`
  (:1874), `fraseSoLoteSemPrateleiraLivre` (:1898) — as quatro com `r6` local (ponto) e `(${qty})` cru; o critico (:3584), a devolucao a
  prateleira (:5115), o *"(informado: q)"* da serie (:2002 e `requisitionCreateService.js:159`).
- **Estoque** (`stockService.js`): 19 interpolacoes `${Q.qtd(…)}` (ajuste negativo, lote no ajuste, terceiro, bloqueado, estornos) e 24 cruas
  (partes da retencao, livre do lote na saida, saldo da prateleira na saida :1924/:1942, reserva :2405/:4937, ajuste negativo :2614, estorno da
  saida devolvida :3236, estorno da entrada de lote :3391-3407, inspecao :3660/:3682, desbloqueio :4581, linha do lote :4733). `caixaSql.js:133`
  (aviso do ajuste abaixo da caixa).
- **Outros servicos**: `materialService.js` (controle de lote/serie :526/:532/:644, inativar :787/:797), `nonConformityService.js` (lote sem
  saldo :213, as mensagens de efeito :1111/:1761, as recusas :1245/:1251), `thirdPartyService.js` (retorno :417-419, encerrar :622-623),
  `seriesService.js` (:467, :477).
- **Avisos por e-mail**: `alertRegistry.js` (16 linhas), `alertService.js` (estoque minimo em texto, HTML e WhatsApp), `notificationQueueService.js`
  (movimentacao, lote), `receiptNotificationService.js` (`fmtQtd`), `requisitionNotificationService.js`, `requisitionPurchaseNotifyService.js`,
  `requisitionReminderService.js`, `purchaseService.js:842`, `returnService.js:507`.
- **Testes**: 279 arquivos citam alguma das frases (lista por `grep -lF` de 70 trechos); rodados todos, em paralelo de 4, antes da suite
  (licao da 300: os que interpolam escapam do grep literal).
- **Tela**: a NC mostra a `mensagem` do efeito no toast (*"3 liberado(s) do bloqueio"*), repassada; nenhum codigo le essas frases de volta
  (`grep` de `match(` com "Máximo|sobra|há|saldo|não cobre" no cliente: nada).

## Decisoes (B1706)

- **(1)** `numeroPtBr` em TODO texto de recusa, aviso de resposta e e-mail da lista acima. Os quatro `r6` locais viram `const r6 = numeroPtBr`
  (mesmo arredondamento a seis casas). Dinheiro dos alertas (*"Valor parado: R$ 12,50"*) pelo `numeroPtBrFixo(v, 2)`.
- **(2) Fica com ponto, de proposito** (a lista medida esta no fim): o texto **gravado** (justificativas de movimentacao, motivo e descricao da
  NC, o *"descontou … do pedido"* do estorno do recebimento) — e registro, o historico inteiro esta com ponto e trocar so os novos misturaria
  as duas formas na mesma tela; o eco do valor invalido digitado (`transformCost.js`, *"recebido: abc"*); contagens de serie (inteiras por
  regra); `console.*`. **Descartado:** reescrever o historico gravado.
- **(3)** `alertService.buildMensagem` e `requisitionNotificationService.buildRequisicaoMensagem` passam a ser exportadas (so para o teste).

## Regras de negocio

- **RN-302.01** (separacao e entrega por prateleira e por lote) — *"em A-01 há 4,5 (já contando 0,5 desta entrega) para esta entrega, mas 2,5 já
  está separado dali para outra requisição (R-1); sobra 2, que não cobre a quantidade (2,25). …"*; *"no lote L1 há 4,5 UN, mas só 1,5 pode sair
  nesta entrega: …; não cobre a quantidade (2,5)"*; o critico *"— 2,5 excede o separado ainda não entregue (0,5)"*; a devolucao a prateleira
  *"não é possível devolver 0,5 UN à prateleira. Na caixa: 0,25 (separado: 1,25, entregue: 1)"*.
- **RN-302.02** (recusas do estoque) — *"Ajuste para 0,5 UN deixaria o disponível negativo (reservada: 0,75, …, mínimo aceitável: 1,5 UN)"*;
  *"Retorno acima do que está no terceiro: ainda há 2,5 UN lá fora"*; *"Quantidade acima do saldo da reserva: 1,5"*; *"Não é possível estornar:
  0,5 UN desta saída já voltou pela devolução — … registre a devolução dos 2 UN que faltam."*; *"o saldo físico é 2,5 (bloqueado 0,5)"*; e as
  demais da lista, na mesma forma.
- **RN-302.03** (avisos por e-mail) — *"Saldo atual: 2,5 UN"*, *"Estoque mínimo: 1.000,5 UN"* (texto, HTML, WhatsApp); *"Saldo pendente: 7,5"*;
  *"Divergência: 0,5"*; *"Valor parado: R$ 12,50"*; *"- M — M: 2,5 UN"*; *"Qtd solicitada: 0,5 UN"*.
- **RN-302.04** (o que nao muda) — campos numericos do JSON; numeros de documento (*"Reserva: #1234"*, *"R-1"*); inteiros abaixo de mil;
  status, codigos e a ordem das recusas; o texto gravado (decisao 2).

## Tasks

- [x] **T1 (servidor)** — `858b12a0` — RN-302.01..03: 17 servicos; teste novo `virgulaNoRestoDasMensagens.api.test.js` (11); 20 arquivos de teste
  que esperavam o ponto (literal ou montado por helper) passam a ler a virgula com um oraculo proprio (`pt = String(n).replace('.', ',')`), nao com
  a funcao do codigo. Uma task so (tronco): os tres itens da estimativa mexem nos mesmos arquivos de teste.
- [x] **Integracao:** pela rota (liberar reserva, estorno da saida devolvida em parte) e pelo motor (retorno do terceiro); as puras das frases e dos
  avisos (as funcoes de e-mail nao tem rota que as alcance sem SMTP).
- [x] Rodados os 279 arquivos que citam as frases (lista por `grep -lF` de 70 trechos): primeira passada em paralelo de 4 deu 47 vermelhos, a maior parte
  por `EADDRINUSE` (porta efemera esgotada pelo paralelo — ruido, mascarava o resultado); refeitos em serie os 48: ao todo 20 arquivos vermelhos
  pelo texto esperado (ponto), corrigidos e verdes, um por um (`separacaoFormaDaEntrada`, a integracao dela e dois cenarios de `situacaoMaterial` so
  apareceram na passada em serie).
- [x] Controle positivo: 17 sabotagens por local (`perl` com ancora contada — 4 na do `r6`, 2 na do *"Valor parado"*, 1 nas outras — md5 antes,
  depois e restaurado por copia), cada uma derruba o seu cenario pela assercao certa; `md5sum` dos 46 servicos igual ao de antes no fim.

- [x] **Fase 5 (F1)** — `88ad6783` — a devolucao com serie com virgula; cenario pela rota; 2 sabotagens.

## Divergencias do plano

- A execucao veio antes da revisao do plano (Fase 2): o codigo foi escrito direto da varredura medida, e a revisao do plano rodou sobre o diff. Sem
  achado nela; o achado veio na Fase 5 (F1), numa linha que a varredura classificou errado.
- TDD invertido: os testes novos passaram de primeira porque o codigo ja estava trocado; o vermelho foi provado pelas 19 sabotagens (o estado de antes,
  local por local).
- Uma task so, nao tres: os tres itens da estimativa mexem nos mesmos arquivos de teste.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 2 (os 18 arquivos da primeira passada; os 3 que so a passada em serie mostrou).
- Achados: Fase 2 — 0 (4 perguntas, sem achado; 1 efeito lateral registrado). Fase 5 — 1 real (F1, corrigido), 1 info (F2, registrado), 1 de
  cobertura (registrado em F). Ruido: 0.
- Paralelismo: nenhum galho; a Fase 2 rodou junto com a primeira passada dos 279 arquivos, a Fase 5 com os documentos e o Jest da tela. A primeira
  passada em paralelo de 4 custou uma rodada inteira por `EADDRINUSE`.
- Defeito que escapou: (preencher na etapa seguinte). Da 301: nenhum achado aqui.

## Contratos

- Recusas (400/409, `{ error }`): as mensagens das RN-302.01..02 com virgula; status, codigos e campos inalterados. E-mails: so o texto.

## Fase 2 (revisor fresco, uma passada, por leitura do plano e do diff)

Rodou depois do codigo (divergencia: a execucao veio antes da revisao do plano; o plano ja nasceu da varredura medida). Quatro perguntas: mensagem
que escapou, algo que nao e texto embrulhado, numero de documento com ponto de milhar, literais do plano contra o codigo. **Sem achado** nas quatro:
as sobras sao contagens inteiras (series, itens, dias), texto gravado, `console.*`, eco do valor invalido, ou ja estavam em pt-BR
(`prateleirasDaBaixa.js:56`, `loteImpedido`); as chaves de deduplicacao dos alertas (`receb-diverg-…-${quantidade_recebida}`,
`Math.round(saldo_pendente*1000)`) ficaram cruas; o unico regex da tela sobre essas frases (`RequisicoesList.js:407`, *"não cobre (mais )a
quantidade"*) nao depende do numero. Efeito lateral registrado (nao e defeito): `numeroPtBr(null)` da `''` — um alerta com a coluna nula diria
*"Quantidade máxima: "* em vez de *"Quantidade máxima: null"*.

## Fase 5 (revisor fresco, adversarial, sonda executada e apagada)

1. **[Baixo-medio, reproduzido, corrigido — `88ad6783`] F1:** a devolucao de material com serie (`returnService.js:190`) confere o numero de series
   contra a quantidade **sem** recusar antes a fracao (as outras tres frases de serie tem a recusa de inteiro antes). `POST /devolucoes`
   `{ quantidade: 1.5, destino: 'ESTOQUE', series: ['S-1'] }` → *"informe 1.5 número(s) de série para 1.5 unidade(s) …"*. A varredura a tinha posto em
   "contagens inteiras" — **a classificacao estava errada**. Agora *"informe 1,5 … para 1,5 unidade(s) devolvida(s) — recebidos 1"*; cenario novo
   pela rota, 2 sabotagens. **Descartado:** acrescentar a recusa de inteiro antes (mudaria qual recusa vem primeiro).
2. **[Info, registrado na B1706]** F2: a devolucao grava `${e.message}` do motor na justificativa da auditoria (`returnService.js:474`, `:491`) — esse
   texto gravado passa a ter virgula, enquanto o resto do texto gravado fica com ponto. Nao e defeito; a regra "texto gravado com ponto" vale para o
   que o sistema **monta**, nao para a recusa que ele copia.
3. **Sem achado:** `numeroPtBr` com -0, ±1e-7, 0.1+0.2, 999999,9999996, 1e21, `'abc'`, `'2,5'` da saidas sensatas; singular/plural continuam
   comparando numeros; nenhum id passa pela funcao; as chaves de deduplicacao ficam cruas; nada no servidor nem na tela le essas frases de volta.
4. **Teste:** os 11 cenarios nao cobrem varios locais trocados (a saida da prateleira, o ajuste do saldo negativo, as baixas de terceiro/bloqueado, os
   estornos da inspecao, do desbloqueio e do lote, a devolucao a prateleira, o encerramento da remessa, as series, as frases da NC, alguns e-mails) —
   **registrado em F (302)**: trocados pela mesma forma, conferidos pela leitura.

## O que ainda tem ponto — lista medida (o tema esta fechado)

Medido sobre `858b12a0` com a mesma varredura da Fase 0 (o script `scan302.pl` no scratchpad: toda linha de `server/services/almoxarifado/*.js`,
`routes/almoxarifado.js` e `routes/almoxarifado/*.js` com `${…}` que nao passa por `numeroPtBr`, fora SQL e comentario): **259 linhas**; filtradas
as que sao SQL, HTML de estilo, ja embrulhadas por um ajudante pt-BR (`r6`, `qu`, `qtdUn`, `un`, `fmtQtd`, `qtdComUnidade`), chave de
deduplicacao ou link, e as de texto sem numero, sobram **36**, e nenhuma e mensagem de usuario com fracao fora das quatro classes abaixo:

| Classe | Onde (arquivo:linha em `858b12a0`) | Por que fica |
|---|---|---|
| **Texto gravado** (registro) | `scrapService.js:333-335` (justificativa do retalho); `thirdPartyService.js:985`, `:1034` (justificativa da transformacao, *"R$ x"* e *"0.5 UN … viraram …"*); `nonConformityService.js:661-662` (motivo do cancelamento automatico) e `:719` (descricao *"Recebido 2.5 de 2 esperada"*); `receiptService.js:2976` (*"… descontou 0.5 do pedido"*) | B1706 2: e registro; o historico inteiro esta com ponto; trocar so os novos misturaria as formas na mesma tela. D (302) 1. |
| **Eco do valor invalido** | `transformCost.js:83`, `:93` (*"recebido: ⟨o que veio⟩"*) | O valor pode nem ser numero (*"abc"*); mostra o que foi enviado. D (302) 1. |
| **Contagens inteiras** | series: `stockService.js:1795`, `:1838-1839`, `:3447`; `requisitionService.js:3612`, `:4886`; `receiptService.js:1678`; `seriesService.js:468`, `:478` (*"presentes"*, *"no maximo"*); itens/total/dias: `alertRegistry.js:556`, `:558`, `:746`, `:748`, `:1043`, `:1074`; `lotService.js:79`; `routes/almoxarifado.js:2669`, `:2743`, `:2900`, `:2923`, `:2997`, `:3472`, `:3493` | Inteiros por regra: cada uma tem a recusa de quantidade inteira **antes** (a da devolucao nao tinha e saiu desta lista na Fase 5, F1). Contagens: abaixo de mil nao muda nada; o milhar em contagem nao ocorre na pratica. |
| **Interno / dinheiro ja formatado** | `reservaDaOs.js:273`, `requisitionReminderService.js:451`, `schema.js:896` (`console.*`); `requisitionValueApprovalService.js` e `requisitionReminderService.js:128` (`formatMoeda`, ja em pt-BR) | Nao chega ao usuario como quantidade; o dinheiro ja sai *"R$ 1.234,56"*. |

Fora do servidor: a tela ja escreve com virgula (Etapas 297-299); a **faixa de tolerancia** das Inspeções fica com ponto de proposito (B1703 4) e
as frases da tela com tres casas contra seis (D (299) 2) sao de arredondamento, nao de separador. **O tema da virgula nas mensagens esta fechado.**

## Proxima tarefa detalhada — D (293) 1: material com lote que aceita saldo negativo, padrao bloqueada, com guarda que conta em algum lote

Escolhida porque o tema da virgula fechou e esta e a pendencia de motor de maior valor no mesmo modulo (a recusa ainda pode vir **depois** de baixar
estoque). O detalhe completo esta no fim do plano da 293 (`docs/superpowers/plans/2026-12-01-almoxarifado-etapa293-*.md`, secao "Proxima tarefa
detalhada"); o essencial:

- **O defeito (medido na Fase 5 da 293):** material com lote e saldo negativo, padrao PP bloqueada; L1 2 em PA, L2 2 em PB; outra requisicao separa
  1 de (PA, L1). Item de 3: 1 separado de (PB, L2) + 2 automaticos → 400 *"… PP está bloqueada"* com PB/L2 1 e PA/L1 1 **ja baixadas**. A fila FEFO
  (`lotesParaOAutomatico`) poe L1 (com guarda → fatia com endereco) e depois L2 (sem guarda → fatia sem endereco → o motor confere a padrao);
  `autoPelaPadrao` deixa o material de fora quando **algum** lote tem `linhas`.
- **Caminho provavel:** simular a fila por pedaco automatico (na ordem do laco), com o que as passadas anteriores tiram de cada lote (o
  `tiradoDoLote` da 283 e a conta de `soLoteAteABloqueada`), dividir com `dividirPorLotes` e recusar **antes de baixar** se alguma fatia sai sem
  `localizacao_id`. A fila e relida a cada pedaco; a guarda so diminui (Fase 2 da 293, achado 4).
- **Contrato:** a recusa e a mesma frase de hoje (*"⟨material⟩: Localização ⟨PP⟩ está bloqueada"*, 400) — muda so o momento (antes de baixar).
  Trava: a entrega ja roda sob `comTravaDaRequisicao` (por material, por dentro da por requisicao) — a conferencia nova le dentro da mesma secao.
- **Prova:** a diferencial da 293 — as 5 recusas que ainda movem estoque (sementes 12 e 13) passam a recusar sem mover; 0 aceitos-depois-recusados.
- **Ja pronto, nao reabrir:** `autoPelaPadrao` (sem guarda), a 278, as 289/292/293; a virgula das mensagens (300-302).
- Candidatos depois: **D (299) 2** (as frases da tela com tres casas contra seis), **D (289) 2**.

## Verificacao (rodada depois de `88ad6783`, o ultimo commit de codigo, cada suite sozinha)

- Servidor: `test:api` **716/720 arquivos** (8886 ✓, 5 ✗) — as 4 falhas aceitas, de outro desenvolvimento: `listasNotificacoesPortao` (1),
  `propostaBilingueTemplate` (1), `propostaModeloPortao` (2), `propostaPdfExigeLogin` (1); nenhum ENOBUFS. `test:almoxarifado` **44/44**;
  `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16.
- Cliente: Jest **286/286 suites, 3619/3619 testes** (`--maxWorkers=2`, rodado depois de `858b12a0`; a tela nao mudou na etapa e o `88ad6783` so
  mexe no servidor). Build nao rodado: a tela nao mudou.
