# Etapa 300 — O estorno do Ajuste que nao mudou o total e a virgula nas mensagens (D (298) 2, D (299) 3)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_estorno-do-ajuste-e-virgula-nas-mensagens.md` (2h), commit `8ea38d76`.
> So leitura e texto: nenhuma gravacao nova, nenhuma trava, nenhum gate novo, nenhum campo numerico do JSON muda.
> **Fatia visivel:** toda ela — o *"0"* na linha do estorno e a virgula nas recusas.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 299 (D (298) 2, que era D (297) 3 e D (296) 5) e a D (299) 3 no que coube. Descartadas por ora: **D (299) 2** (unificar
as frases de tres casas), **D (293) 1** (motor).

## Fase 0 — medido (sobre `a177ec55`)

**Item 1 — o estorno do Ajuste parado.**
- O estorno (`server/services/almoxarifado/stockService.js` `cancelarMovimentacao`, `gravarLivroDoEstorno` :3994-4004) grava a linha `ESTORNO` com
  `quantidade = mov.quantidade` (no AJUSTE, o **total**) e os saldos lidos na secao; o Ajuste que nao mudou o total (10 -> 10) gera um estorno 10 -> 10.
  O original guarda `movimento_estorno_id` = id da linha ESTORNO (gravado so quando o estorno concluiu; coluna existe desde junho, antes do tipo ESTORNO).
- A regua: `client/src/components/almoxarifado/quantidadeDoMovimento.js` (`quantidadeDoMovimento`) e a copia `server/services/almoxarifado/quantidadeDoMovimento.js`
  (`numeroDoMovimento`), com a paridade em `server/tests/api/historicoNumeroDoAjuste.api.test.js` (RN-296.06). Parado (delta 0): AJUSTE/AJUSTE_INVENTARIO
  -> 0; os outros -> `quantidade`. O ESTORNO cai no "outros".
- As quatro portas, nenhuma traz o tipo do original: `GET /api/almoxarifado/dashboard` (`routes/almoxarifado.js:575`, as 10 ultimas), `GET
  /api/almoxarifado/movimentacoes` (:1398), `GET /api/almoxarifado/materiais/:id/extrato` (`routes/almoxarifado/extended.js:1073`, as 100 ultimas) e
  `reportService.relatorioHistoricoMovimentacoes` (:266, `cancelado = 0` — o original estornado nao aparece, o ESTORNO sim). As tres primeiras ja chamam
  `anexarPrateleirasDaBaixa` depois do SELECT (o molde: um helper, uma consulta por bloco de 500 ids).
- O estorno do Ajuste que **mudou** o total grava saldos diferentes (delta != 0) — nao e afetado. O estorno de transferencia/bloqueio/desbloqueio parado
  continua mostrando a quantidade movida (correto).

**Item 2 — a virgula nas mensagens.** 117 mensagens do servidor com numero interpolado; cabe a familia das **recusas de saldo** e a da recontagem:
- `stockService.js`: :2018 e :2024 (*"Saldo insuficiente. Disponível: X UN"*), :2115 (*"… para bloquear"*), :2134 (*"Saldo livre do lote L insuficiente para
  bloquear"*), :2167 e :2172 (*"Quantidade bloqueada insuficiente"*), :2175-2177 (*"Informe o lote: só X UN bloqueado(s) sem lote — o resto está em lote
  (L1: Y)"*), :2204 e :2232 (*"Quantidade em inspeção insuficiente"*), :2250/:2252 (*"… para enviar ao terceiro"*), :2429 (*"Saldo físico insuficiente
  para consumir a reserva"*), :2521/:2524, :2747 (*"Saldo insuficiente no lote L"*), :4561-4562 (*"Não é possível estornar o desbloqueio: …"*),
  :4845/:4848 (*"Saldo disponível insuficiente: X"*). `livreMostrado` (:1398) devolve **numero** e :4839 faz `Number(base)` — a virgula entra **no
  texto**, nao no helper.
- Os dois sufixos que entram nessas recusas: `caixaSql.sufixoCaixa` (*"— X UN estão separados para …"*) e `loteImpedido.fraseLoteImpedido` (*"Não entram X
  UN em lote …"*); usados tambem por `requisitionService.js:2150`, `scrapDisposalService.js:256`, `thirdPartyService.js:250` — passam a virgula la tambem.
- `requisitionService.js:1851-1853` (*"O saldo em A-01 (X) não cobre a quantidade (Y)"*, *"Saldo insuficiente no lote L. Disponível: X"*);
  `scrapDisposalService.js:257-258` (*"disponivel X UN, solicitado Y"*).
- A recontagem `routes/almoxarifado.js:2004` (*"Recontagem necessária antes de concluir: MAT - 10.00% (limite 2%)"*).
- Tela: o toast do Rendimento (`RemessasTerceirosAlmoxarifado.js:420`, *"Rendimento: 93.75% (saíram 12.5 kg, voltaram 11.72 kg)"*) e a frase da regra
  (`TabRegrasAprovacao.js:42`, *"Algum item com quantidade ≥ 2.5"*).
- Testes que leem o texto com ponto: `quantidadeArredondada.api.test.js` :424, :431, :440, :527, :585, :588; `quantidadeArredondadaServicos.api.test.js:230`;
  `loteImpedido.api.test.js:43`; `ConferenciaEstoque.test.js:340` (mensagem simulada, repassada — atualizada por coerencia). Nenhum codigo le essas
  mensagens de volta (grep de `match`/`includes` em servidor e tela).

## Decisoes (B1704)

- **(1) Item 1 por leitura, nao por gravacao.** Um helper novo no servidor, `anexarTipoDoOriginal(db, linhas)` (no `quantidadeDoMovimento.js` do
  servidor), le, para as linhas `ESTORNO`, o tipo do original pelo vinculo `movimento_estorno_id` (uma consulta por bloco de 500) e poe `tipo_original`
  (null nas outras linhas e no estorno sem original achado). A regua, nas duas copias, trata o `ESTORNO` parado cujo `tipo_original` e AJUSTE ou
  AJUSTE_INVENTARIO como o proprio Ajuste: 0. **Descartado:** gravar 0 (ou a diferenca) na `quantidade` do ESTORNO — mudaria o que o motor grava, e
  outras leituras (devolucao viva, estorno da entrada, relatorios) leem `quantidade`; tambem nao corrigiria as linhas ja gravadas. **Descartado:** o
  `LEFT JOIN` no SELECT de cada porta — sem indice em `movimento_estorno_id`, a lista sem `limit` faria um scan por linha.
- **(2)** As tres portas de tela devolvem `tipo_original` (aditivo); o relatorio usa e **apaga** (a planilha e a tela do relatorio nao ganham coluna).
- **(3) Item 2: so o texto.** Uma copia do `numeroPtBr`/`numeroPtBrFixo` do cliente no `quantidadeDoMovimento.js` do servidor, na paridade do mesmo
  teste. As recusas trocam o numero do texto por `numeroPtBr(...)`; nenhum campo do JSON (ex.: `sem_lote` do *"Informe o lote"*) muda. Na recontagem,
  o percentual com duas casas (`numeroPtBrFixo(p, 2)`) e o limite pelo `numeroPtBr`: *"MAT-1 - 10,00% (limite 2%)"*, *"(limite 2,5%)"*.
- **(4) Fica para depois (D (300)):** as outras ~95 mensagens com numero (separacao *"Máximo: X (pendente: Y, disponível: Z)"*, remessa *"disponivel X,
  a remessa pede Y"*, devolucao, recebimento, conferencia, inspecao…). **Descartado** fazer todas agora: passaria muito do tempo, com dezenas de testes
  literais por mensagem.

## Regras de negocio

- **RN-300.01** (o numero do estorno) — Ajuste de um material com 10 UN para 10 (mesmo total, outra prateleira ou so registro), depois estornado: a linha
  *Estorno* mostra **0** (sem sinal, cinza) no painel inicial (*"0 UN"*), na tela Movimentacoes (*"0 UN"*), no Extrato (*"0 UN"*) e no relatorio
  *Historico de movimentacoes* (coluna Quantidade *0*, na tela e na planilha). O mesmo para o AJUSTE_INVENTARIO parado.
- **RN-300.02** (o que nao muda no estorno) — o estorno do Ajuste que mudou o total (10 -> 7, estorno 7 -> 10) continua *"+3"*; o estorno da transferencia
  parada continua com a quantidade transferida; o ESTORNO sem original achado continua com a gravada; nada gravado muda (`quantidade` do ESTORNO
  continua o total copiado).
- **RN-300.03** (`tipo_original` no JSON) — `GET /dashboard` (`ultimasMovimentacoes[]`), `GET /movimentacoes` e `GET /materiais/:id/extrato`
  (`movimentacoes[]`) devolvem `tipo_original`: o tipo do movimento estornado na linha ESTORNO; `null` nas outras. O relatorio nao devolve o campo.
- **RN-300.04** (paridade) — o `numeroDoMovimento` do servidor e o `quantidadeDoMovimento(...).numero` do cliente dao o mesmo numero na tabela de casos
  (agora com o ESTORNO de AJUSTE, de AJUSTE_INVENTARIO, de TRANSFERENCIA e sem original); o `numeroPtBr`/`numeroPtBrFixo` do servidor dao o mesmo texto que
  os do cliente (2.5, 1500, -1e-7, 0.30000000000000004, null, 'x', 92.3077 com 2 casas).
- **RN-300.05** (as recusas de saldo com virgula) — mensagens literais:
  - *"Saldo insuficiente. Disponível: 0,2 PC"* (Saida); *"Saldo disponível insuficiente: 0,2"* (reserva manual); *"Quantidade bloqueada insuficiente: 0,2"*;
    *"Saldo insuficiente no lote L96M. Disponível: 0,3 PC"*; *"Saldo insuficiente. Disponível: 0,0011 PC"*; *"Saldo disponível insuficiente: 0,0011"*.
  - *"Saldo disponivel insuficiente para sucatear X: disponivel 0,3 PC, solicitado 0,300001. …"*.
  - *"Não entram 0,3 em lote bloqueado, reprovado ou vencido."*; o sufixo da caixa *"— 1,5 UN estão separados para …"*.
  - Inteiro igual (*"2 UN"*): os testes de inteiro nao mudam. Milhar com ponto (*"1.500"*).
- **RN-300.06** (a recontagem) — *"Recontagem necessária antes de concluir: MAT-1 - 10,00% (limite 2%)"*; tolerancia fracionada *"(limite 2,5%)"*.
- **RN-300.07** (tela) — o toast *"Rendimento: 93,75% (saíram 12,5 kg, voltaram 11,72 kg)"*; a regra *"Algum item com quantidade ≥ 2,5"*. O campo da regra
  continua `type="number"` com o valor cru.
- **RN-300.08** (o que nao muda) — os campos numericos do JSON (`quantidade`, `saldo_*`, `sem_lote`, `rendimento_percentual`…), o que se digita, as
  comparacoes; as mensagens fora da lista acima.

## Tasks

- [x] **T1 (tronco, servidor)** — `58ae0492` — `quantidadeDoMovimento.js` do servidor: `anexarTipoDoOriginal`, a regua com `tipo_original`, `numeroPtBr` e
  `numeroPtBrFixo`; as quatro portas chamam o helper. Teste novo `server/tests/api/estornoDoAjusteParado.api.test.js` (RN-300.01 a .04, pela rota e pelo
  servico do relatorio, com a planilha); `historicoNumeroDoAjuste.api.test.js` ganha os casos de paridade.
- [x] **T2 (tela; nao era galho — Fase 2)** — `58ae0492` — `client/.../quantidadeDoMovimento.js` le `tipo_original`; Jest nas tres telas (painel, Movimentacoes, Extrato) com a linha
  ESTORNO parada de AJUSTE (*"0 UN"*) e de TRANSFERENCIA (a quantidade).
- [x] **T3 (servidor)** — `d7231df7`, `bec9994f` — a virgula nas recusas (RN-300.05, .06). Os testes listados na Fase 0 passam a virgula; teste novo das que nao tinham fracao
  (bloquear, inspecao, terceiro, recontagem com 2,5%).
- [x] **T4 (tela)** — `d7231df7` — Rendimento e Regras (RN-300.07), Jest.
- **Integracao:** o T1 entra pela rota (as tres portas) e pelo servico (o relatorio + planilha) com o mesmo estorno; o T2 le o mesmo contrato.

## Contratos

- `GET /api/almoxarifado/dashboard` -> `ultimasMovimentacoes[i].tipo_original: string | null` (aditivo).
- `GET /api/almoxarifado/movimentacoes` -> `[i].tipo_original: string | null` (aditivo).
- `GET /api/almoxarifado/materiais/:id/extrato` -> `movimentacoes[i].tipo_original: string | null` (aditivo).
- `GET /api/almoxarifado/relatorios/historico-movimentacoes` -> `quantidade` 0 no ESTORNO parado de Ajuste; **sem** `tipo_original`.
- Recusas (400, `{ error }`): as mensagens literais da RN-300.05/.06; status e codigos inalterados.

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido]** O estorno do **AJUSTE_INVENTARIO** e sempre recusado (`stockService.js:4453-4460`): o caso da RN-300.01 so existe em dado legado
   ou gravado direto. A regua cobre (paridade), o teste de rota nao tenta criar.
2. **[Medio, absorvido]** `fraseLoteImpedido` e `sufixoCaixa` com virgula entram tambem na recusa da **separacao** (`requisitionService.js:2152`) e da
   **remessa** (`thirdPartyService.js:250`), que estavam fora: a mensagem misturaria *"separar 0.5 … Não entram 0,3"*. As duas entraram (RN-300.05).
   O *"Informe o lote: só X bloqueado(s) sem lote — o resto está em lote (L1: Y)"* (`stockService.js:2175-2180`) **fica** com ponto: a lista vira o
   campo `lotes_texto`, que a nao conformidade (`nonConformityService.js:1098-1101`) junta com numeros dela, com ponto — trocar so um lado misturaria.
3. **[Baixo, registrado]** Com `numeroPtBr`, o resto de conta (`0.30000000000000004`) das recusas que interpolavam `getSaldoDisponivel` cru sai
   arredondado a seis casas (*"0,3"*). Efeito desejado.
4. **[Baixo, registrado]** O helper tambem varre a tabela (`WHERE movimento_estorno_id IN (…)`, sem indice), uma vez por bloco de 500 estornos — so
   as linhas ESTORNO entram, raras. Alternativa pela chave (`documento_vinculado = 'ESTORNO-<id>'`) descartada: texto, nao vinculo. Sem `LIMIT` e sem
   filtrar `cancelado` no original (o original estornado e `cancelado = 1`) — conferido.
5. **[Medio, absorvido]** T1 e T2 nao sao independentes (a paridade le o arquivo do cliente): foram juntos no mesmo commit.
6. Sem achado: nenhum codigo le essas mensagens de volta; `mascararMovimentacoes` repassa o campo novo; a varredura `COLUNAS_MONTADAS_EM_JS` nao quebra
   (o relatorio apaga o campo); o modal de estorno da tela usa a gravada, mas estorno de ESTORNO nao existe.

## Tasks (estado)

- [x] **T1 + T2 (tronco, servidor e tela)** — `58ae0492` — `anexarTipoDoOriginal`, a regua nas duas copias, as quatro portas; `numeroPtBr` e
  `numeroPtBrFixo` no servidor. `estornoDoAjusteParado.api.test.js` (8 cenarios, rota e servico, planilha, paridade — os casos ficaram neste arquivo, nao
  no `historicoNumeroDoAjuste`, como o plano dizia). Jest: `QuantidadeDoAjusteNasTelas.test.js` (2), `AlmoxarifadoDashboardEstornadaETipos.test.js` (1).
  9 sabotagens no servidor e 2 no cliente, cada uma derruba a sua.
- [x] **T3 + T4 (servidor e tela)** — a virgula nas recusas, na recontagem, no Rendimento e nas Regras. `virgulaNasRecusasDeSaldo.api.test.js` (8);
  passam a virgula, deliberadamente: `quantidadeArredondada.api.test.js` :424, :431, :440, :527, :585, :588; `quantidadeArredondadaServicos.api.test.js`
  :167, :184, :230; `loteImpedido.api.test.js:43`; `separavelDivididoIntegracao.api.test.js:106` (com `br()`); `ConferenciaEstoque.test.js:340`
  (mensagem simulada). Jest novos: `TabRegrasAprovacao.test.js`, `RemessasTerceirosTransformacao.test.js`. Sabotagem por arquivo (o `numeroPtBr`
  trocado por identidade em cada um dos seis servicos, e a recontagem): cada uma derruba a sua; 4 no cliente, cada uma derruba a sua.
- [x] **Fase 5** — `bec9994f` (abaixo).

## Fase 5 (revisor fresco, adversarial, sondas executadas e apagadas)

1. **[Alto, reproduzido, corrigido em `bec9994f`]** O `d7231df7` deixava quatro arquivos da suite vermelhos: `devolverSeparado` e `portasAvulsasCaixa`
   montam o sufixo da caixa com o numero interpolado (*"— 0.333333 KG estão separados"*), `separacaoTetoFisico` e `separacaoTetoFisicoIntegracao`
   montam a recusa da separacao do mesmo jeito. A Fase 0 so tinha procurado o numero **literal** com ponto (`grep [0-9]\.[0-9]`); os helpers que
   interpolam escaparam. Os quatro passam o numero por um `br()` local (`toLocaleString('pt-BR')`, independente do modulo). O revisor rodou os 71
   arquivos que citam as frases, um por um: os outros 67 verdes; `test:almoxarifado` 44/44.
2. **[Baixo, por leitura, registrado]** O estorno cujo original nao tem o vinculo (`movimento_estorno_id`) continua com a gravada; o
   `documento_vinculado = 'ESTORNO-<id>'` serviria de reserva, nao usado (texto, nao vinculo — B1704). Na base local nao ha estorno sem vinculo; fica
   **D (300)** 3.
3. Sem achado: so `cancelarMovimentacao` grava ESTORNO e o vinculo (se o vinculo falha, a linha ESTORNO e apagada); as quatro portas usam `m.*`;
   `/movimentacoes` e o Extrato respondem 500 se o helper falhar (como ja fazia o `anexarPrateleirasDaBaixa`), o painel tem try/catch; sonda de
   desempenho com 200 mil linhas e 10 mil estornos, sem indice: **116 ms**; ninguem le o numero de dentro das mensagens.

## Divergencias do plano

- T1 e T2 foram juntos (`58ae0492`): a paridade le o arquivo do cliente (Fase 2, 5).
- A paridade dos casos de ESTORNO e do `numeroPtBr` ficou no teste novo `estornoDoAjusteParado`, nao no `historicoNumeroDoAjuste`.
- Entraram pela Fase 2: a recusa da separacao e a do envio de remessa (por causa dos sufixos). Ficou de fora: o *"Informe o lote"* (a NC le a lista).
- O manual ainda dizia que Requisicoes, Recebimentos, Conferencia, Inspecoes e Remessas *"ainda escrevem a fracao com ponto"* — **estava errado desde
  a 299** (o fechamento dela nao apagou a frase); corrigido.
- A spec 21 dizia (Etapa 296) *"o estorno de um Ajuste, o que o estorno mudou"* — **incompleta**: valia para o Ajuste que mudou o total; corrigido la.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (Fase 5 — `bec9994f`).
- Achados: Fase 2 — 5 (3 medios absorvidos, 2 baixos registrados). Fase 5 — 1 alto (testes) corrigido, 1 baixo registrado. Ruido: 0.
- Paralelismo: T1/T2 e T3/T4 sequenciais; a Fase 2 rodou junto com o T1, a Fase 5 com os documentos.
- Defeito que escapou: (preencher na etapa seguinte). Da 299: a frase do manual que dizia que as cinco telas ainda tinham ponto (achada aqui).

## Proxima tarefa detalhada — D (300) 1: a virgula na recusa da entrega

- **O que falta:** a recusa da entrega (`requisitionService.js` :3955 e :4021, *"⟨material⟩: não é possível entregar 0.3 PC. Máximo: 0.2 (pendente: 0.2,
  disponível: 0.2)"*) e os finais que entram nela — `sufixoDisponivelNegativo` (:472, o `qu` de :472/:498 com `Q.qtd`), `sufixoInspecaoDaRecusa`
  (:519) — e as duas frases do lote que nao pode sair (:2905-2912, :2952-2953, `qu` com `Q.qtd(num(q))`). Hoje, na mesma tela, a separacao sai com
  virgula e a entrega com ponto.
- **Caminho:** o `numeroPtBr` do servidor (`server/services/almoxarifado/quantidadeDoMovimento.js`, paridade em `estornoDoAjusteParado` RN-300.04) no
  TEXTO, como na 300. Medir ANTES os testes que montam a frase com numero **interpolado** (o erro da Fase 5 desta etapa): `grep -rln "não é possível
  entregar" server/tests/api` da 20 arquivos; procurar os helpers que interpolam (`${q}`, `${max}`) alem dos literais `quantidadeArredondadaRequisicao`
  :202, :212. Rodar os 20, um por um, antes da suite.
- **Pontos de atencao:** so texto, nenhum campo do JSON; o *"Informe o lote"* (`stockService.js:2175-2180`) so junto com a frase da NC
  (`nonConformityService.js:1098-1101`, que junta `e.sem_lote`, `previsto.quantidade` e `e.lotes_texto`) — trocar os dois lados de uma vez ou nenhum.
- **Ja pronto, nao reabrir:** o estorno do Ajuste parado (300), as recusas de saldo do motor, a separacao, a remessa, a sucata e a recontagem (300); a
  virgula nas telas (296-299).
- Candidatos depois: **D (300)** 1 restante (devolucao, recebimento, inspecao), **D (299) 2**, **D (293) 1**, **D (289) 2**.

## Verificacao (rodada depois de `bec9994f`, o ultimo commit de codigo, cada suite sozinha)

- Servidor: `test:api` **714/718 arquivos** (8863 ✓, 5 ✗) — as 4 falhas aceitas, de outro desenvolvimento: `listasNotificacoesPortao` (1),
  `propostaBilingueTemplate` (1), `propostaModeloPortao` (2), `propostaPdfExigeLogin` (1); nenhum ENOBUFS. `test:almoxarifado` **44/44**;
  `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16.
- Cliente: Jest **286/286 suites, 3619/3619 testes** (`--maxWorkers=2`); build `CI=true` **Compiled successfully**.
