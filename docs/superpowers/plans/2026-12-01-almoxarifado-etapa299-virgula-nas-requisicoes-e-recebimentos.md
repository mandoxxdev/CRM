# Etapa 299 — A virgula nas Requisicoes, no Recebimento e nas telas que faltavam (D (298) 1)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_virgula-nas-requisicoes-e-recebimentos.md` (1h45), commit `ad88fbbb`.
> So tela (cliente): nenhuma rota, nenhuma gravacao, nenhuma trava, nenhum gate novo.
> **Fatia visivel:** toda ela — a fracao com virgula nas telas que ainda escreviam *"2.5"*.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 298 (D (298) 1). Descartadas por ora: **D (298) 2** (o estorno do Ajuste parado), **D (293) 1** (motor).

## Fase 0 — medido (sobre `68801bd1`)

- **Requisicoes** (`client/src/components/almoxarifado/RequisicoesList.js`): o numero cru no texto em `sufixoDoLote` (:196-198, `r6`),
  `fraseLotePresoNoAutomatico` (:215-216), `rotuloOrigem` (:227, :230 — `s.quantidade` e `r6`), `fraseEntregaDiretaNaoCobre` (:322-323), o saldo do
  item no detalhe (:2164), Solicitado/Separado/Entregue/Pendente (:2179-2198), *"separou X de Y"* (:2265), as substituicoes (:2304, :2307), o devolvido
  a prateleira (:2342), *"Dá para separar agora"* (:2463), *"Na caixa"* (:2815), a linha do item na separacao (:2922, :2926) e na entrega (:3087),
  *"Será entregue / Permanecerá pendente"* (:3096). O que ja passa por `fmtQtd` (`utils/coletaTexto.js`: virgula, ate 3 casas — :2192, :2982, :3002,
  :3164, :3203, `comUnidade`) ja estava com virgula e nao muda.
- **Formulario** (`RequisicaoForm.js`): *"· Saldo: X UN"* na busca (:556) e no item (:611).
- **Recebimento** (`RecebimentosAlmoxarifado.js`): `avisoDivergencia` (:915-919), `avisoAcimaDoSaldo` (:961-964), recebida/*"Esperada:"* (:1255-1256),
  *"Saldo pendente:"* (:1664). `RecebimentosAlmoxarifado.test.js:1125` le *"Divergência: 0.001 a mais que o esperado (200)"*; o manual (:4502) tambem.
- **Conferencia** (`ConferenciaEstoque.js`): sistema (:437), contada (:455), divergencia `toFixed(2)` (:461), acuracidade `toFixed(2)%` (:306).
  `ConferenciaEstoque.test.js:669, :682` leem *"92.31%"* e *"98.50%"*; `:691` faz `not.toMatch(/NaN|0\.00%/)`.
- **Inspecoes** (`InspecoesAlmoxarifado.js`): retido na fila (:518) e no modal (:558), *"esperada X · recebida Y"* (:567), a opcao do lote bloqueado
  (:727). **Historico** (`HistoricoInspecoes.js` :171, :174): aprovada / reprovada.
- **Remessas** (`RemessasTerceirosAlmoxarifado.js`): a tabela do detalhe (:625-632 — Qtd, Retornado, Transformado, Baixado, Pendente), *"Retornos
  recebidos"* (:661), a tabela dos itens a enviar (:767) e a dos resultados da transformacao (:939).
- Testes que leem fracao com ponto nessas telas (grep `[0-9]\.[0-9]` nas linhas de `expect`): os tres acima, `RequisicoesDevolverPrateleira.test.js:272`
  (*"Na caixa: 0.3 PC"*) e `RequisicoesSaiDeSobra.test.js:245` (*"(sobra 4.999999 de 6; 0.000001 para outras, 1 desta)"*). Os da faixa de tolerancia
  (*"[10.005 ; 10.021]"*) nao entram (decisao 4).

## Decisoes (B1703)

- **(1)** O texto novo passa pelo `numeroPtBr` (virgula na fracao, ponto no milhar, ate 6 casas, o -0 sem sinal) — o mesmo das telas da 296-298. O que
  ja passava por `fmtQtd` (ate **3** casas, Etapa 196) fica como esta. Descartado: trocar o `fmtQtd` pelo `numeroPtBr` (mudaria o arredondamento das
  frases da fila e da entrega, com dezenas de testes, sem ganho visivel) e unificar os dois agora (fica D (299)).
- **(2)** No Recebimento, a conta do aviso nao muda (2 casas, 4 abaixo de meio centesimo, R7 da Etapa 36): so a escrita, pelo `numeroPtBr` —
  *"Divergência: 0,001 a mais que o esperado (200)"*. A esperada e o saldo entre parenteses tambem.
- **(3)** Na Conferencia, a divergencia continua com **duas casas** (`numeroPtBrFixo(d, 2)`: *"+0,50"*, *"-1,25"*) e a acuracidade tambem (*"92,31%"*),
  como os indicadores do painel na 298. Descartado: tirar as duas casas (a coluna perderia o alinhamento que tinha).
- **(4)** A faixa de tolerancia das Inspecoes (*"[10.005 ; 10.021]"*) **fica com ponto**: o valor medido e digitado com ponto decimal (o campo diz
  *"ex.: 12.40 (ponto decimal)"* e a virgula e recusada); a faixa com virgula ao lado de um campo que exige ponto confundiria. Descartado: virgula na
  faixa.
- **(5)** O valor dos campos de digitacao (`input type="number"`, `max`) e o que vai ao servidor nao mudam; as comparacoes continuam no numero cru.
  As contagens inteiras (series *"2 de 3"*, *"N unidades pendentes"*, numero de itens) ficam.

## Regras de negocio

- **RN-299.01** (Requisicoes, detalhe) — o saldo do item *"Saldo: 2,5 KG"*; *"Solicitado: 2,5"*, *"Separado: 1,5"*, *"Entregue: 0,5"*, *"Pendente: 2"*;
  a divergencia da separacao *"separou 1,5 de 2,5"*; as substituicoes *"MAT: 1,5 já separados de A-01"* / *"MAT: 1,5 — separado de A-01"*; o
  devolvido a prateleira *"0,5 KG devolvidos à prateleira"*; *"Dá para separar agora: 1,5 KG de …"*; a janela *"Na caixa: 0,3 PC"* (o campo continua
  `value` e `max` *"0.3"*).
- **RN-299.02** (Requisicoes, separacao e entrega) — a linha do item *"Solicitado: 2,5 · Já separado: 0,5 · Saldo: 10,5"* e *"Em lote
  bloqueado/reprovado/vencido: 1,5 KG"*; na entrega *"… · Pendente: 2 · Saldo: 10,5"* e *"Será entregue: 0,1 KG | Permanecerá pendente: 0,2 KG"* (a
  conta 0,3 − 0,1 sai *"0,2"*, nao *"0,19999…"*); a opcao do *"Sai de"* *"A-01 (2,5)"* e *"(sobra 4,999999 de 6; 0,000001 para outras, 1 desta)"*; o
  sufixo do lote *"— do lote podem sair 2,5 (0,5 bloqueada)"*; a frase do lote preso e a da entrega direta que nao cobre com virgula.
- **RN-299.03** (formulario) — *"· Saldo: 2,5 KG"* na busca (modo almoxarife) e no item.
- **RN-299.04** (Recebimento) — *"Divergência: 0,001 a mais que o esperado (200)"*, *"Divergência: 1,5 a menos que o esperado (4,5)"*, *"Acima do saldo:
  1,5 a mais que o saldo do pedido (2,5)"*, a recebida *"3 UN"*/*"Esperada: 4,5"*, *"Saldo pendente: 2,5"*.
- **RN-299.05** (Conferencia) — sistema *"2,5 UN"*, contada *"2 UN"*, divergencia *"-0,50"* / *"+1,25"*, acuracidade *"92,31%"*.
- **RN-299.06** (Inspecoes) — a fila *"2,5 KG"*, o modal *"retido 2,5 KG"* e *"esperada 4,5 · recebida 2,5"*, a opcao *"L-1 — 2,5 bloqueado(s)"*; o
  historico *"1,5 / 0,5"*.
- **RN-299.07** (Remessas) — Qtd *"2,5"*, Retornado *"1,5"*, Transformado/Baixado *"1"* (a conta 2,5 − 1,5), Pendente *"0,5"*; *"Retornos recebidos:
  MAT 1,5"*; a tabela dos itens a enviar *"2,5 KG"* e a dos resultados *"1,5"*.
- **RN-299.08** (o que nao muda) — o valor e o `max` dos campos, o que vai ao servidor, as comparacoes; a faixa de tolerancia; as frases que ja usavam
  `fmtQtd`; as contagens inteiras. Inteiro igual (*"10"*): os testes de inteiro nao mudam.

## Tasks

- [x] **T1 (tela)** — `cf0c6149` — Requisicoes e formulario (RN-299.01 a .03). Jest `RequisicoesVirgula.test.js`; `RequisicoesDevolverPrateleira.test.js:272` e
  `RequisicoesSaiDeSobra.test.js:245` passam a virgula.
- [x] **T2 (tela)** — `064a7977` — Recebimento, Conferencia, Inspecoes, Historico e Remessas (RN-299.04 a .07). Jest `VirgulaNoRecebimentoEOutras.test.js`;
  `RecebimentosAlmoxarifado.test.js:1125`, `ConferenciaEstoque.test.js:669, :682` (e o `:691` ganha o `0,00%`, senao passaria sem provar nada) passam a
  virgula.
- Integracao: so tela, sem rota nova — a prova que cruza e o mesmo `numeroPtBr` em todas.

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido]** `RemessasTerceirosAlmoxarifado.js:828` (a opcao *"ainda no terceiro"* do consumo) e `InspecoesAlmoxarifado.js:729` (o
   *"Sem lote — X"*) nao estavam na medida; entraram. Na execucao apareceu ainda a opcao do **Retorno** (:797, sem unidade), tambem trocada.
2. **[Baixo, absorvido]** `RequisicoesList.js:2597/:2603`: o *"N unidades pendentes"* e o *"Completar Entrega (N pendentes)"* nao sao contagem inteira —
   `totalPendente` soma quantidades; entraram (RN-299.02).
3. **[Baixo, absorvido]** O toast *"Aprovado + reprovado (…) precisa fechar com o retido (…)"* (`InspecoesAlmoxarifado.js:308`) soma fracoes no cliente
   (*"0.30000000000000004"*): entrou. O *"Rendimento: 93.75%"* das Remessas fica (D (299) 3; o manual o cita).
4. **[Baixo, declarado]** `ConferenciaEstoque.js:569` (*"físico X, presentes Y"* de material com serie): inteiro na pratica; fica.
5. **[Baixo, registrado]** A divergencia de −0,001 passa de *"-0.00"* a *"0,00"* com a cor de negativa (D (299) 4).
6. Sem achado: nenhum texto trocado e lido de volta; nenhum teste alem dos cinco nomeados le fracao com ponto ou inteiro de 1000 para cima; o manual
   precisava de :4502 e da secao *"Números na tela"* (atualizados no fechamento).

## Tasks (estado)

- [x] **T1 (tela)** — `cf0c6149` — Requisicoes e formulario (RN-299.01 a .03, .08). Jest `RequisicoesVirgula.test.js` (5 no commit, 7 depois da Fase 5);
  `RequisicoesDevolverPrateleira.test.js:272` (e o nome do teste) e `RequisicoesSaiDeSobra.test.js:245` passam a virgula. 11 sabotagens, cada uma
  derruba a sua assercao (a `not.toMatch(/\d\.\d/)` foi movida para o fim do teste do detalhe para que as de cima nomeiem o texto).
- [x] **T2 (tela)** — `064a7977` — Recebimento, Conferencia, Inspecoes, Historico, Remessas (RN-299.04 a .07). Testes nos arquivos de cada tela (nao num
  arquivo novo, como o plano dizia: os fixtures e helpers ja estavam la). `RecebimentosAlmoxarifado.test.js` (t) *"0,001"*; `ConferenciaEstoque.test.js`
  *"92,31%"*, *"98,50%"* e o `not.toMatch(/NaN|0[.,]00%/)`. 24 sabotagens, cada uma derruba a sua.
- [x] **Fase 5** — `641323fb` (abaixo).

## Fase 5 (revisor fresco, adversarial, sondas executadas e apagadas)

1. **[Baixo, reproduzido, corrigido em `641323fb`]** 1,4 solicitado e 0,4 entregue: `totalPendente` = 0,9999999999999999; o numero saia *"1"* e o
   plural, no cru, *"1 unidades pendentes"* / *"(1 pendentes)"*. O pendente e arredondado uma vez (6 casas) e o plural le o mesmo numero. Teste novo;
   a sabotagem (tirar o arredondamento) o derruba.
2. **[Medio, reproduzido, corrigido em `641323fb`]** Seis trocas sem teste que caisse sem elas. Ganharam teste: a busca do formulario, a contada da
   conferencia concluida, o Transformado das Remessas (4 sabotagens, cada uma derruba a sua). Ficam sem teste proprio (F (299)): a tabela de processar
   do Recebimento, as tabelas dos itens a enviar e dos resultados nas Remessas.
3. Sem achado: `numeroPtBr(null)` = `''` onde o React ja nao escrevia nada; os `'—'` vem antes da funcao; o campo do Recebimento e `type="number"`
   (*"1e3"* aparece *"1.000"*, *"200.001"* aparece *"200,001"*).

## Divergencias do plano

- Os testes da T2 foram nos arquivos de cada tela, nao em `VirgulaNoRecebimentoEOutras.test.js`.
- Entraram pela Fase 2: o *"Sem lote"*, as duas opcoes *"ainda no terceiro"*, o pendente da *Parcialmente Atendida*, o toast do fechamento da
  inspecao; e, na execucao, a coluna de quantidade da tabela de processar do Recebimento (`quantidadeQueEntra`).
- O manual dizia *"ainda no terceiro: 60 KG"* na opcao do Retorno; a opcao nao tem unidade (so a do consumo tem) — corrigido no manual.
- O servidor nao mudou: `test:api`/`test:almoxarifado` nao foram rodados.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (Fase 5 — `641323fb`).
- Achados: Fase 2 — 5 (1 medio, 4 baixos; 4 absorvidos, 1 declarado). Fase 5 — 1 medio e 1 baixo corrigidos. Ruido: 0.
- Paralelismo: T1 e T2 sequenciais; a Fase 2 rodou com os testes da T1, a Fase 5 com a suite inteira.
- Defeito que escapou: (preencher na etapa seguinte). Da 298: nenhum conhecido.

## Proxima tarefa detalhada — D (298) 2: o estorno de um Ajuste que nao mudou o total

- **O que falta:** o Ajuste para o mesmo total grava o total em `quantidade` com `saldo_anterior = saldo_posterior`; desde a 296 a regua
  (`quantidadeDoMovimento`, as duas copias: `client/src/components/almoxarifado/quantidadeDoMovimento.js` e
  `server/services/almoxarifado/quantidadeDoMovimento.js`, com teste de paridade `historicoNumeroDoAjuste.api.test.js`) mostra 0 para o AJUSTE e o
  AJUSTE_INVENTARIO parados. A linha **ESTORNO** desse Ajuste tambem tem os saldos iguais e cai no ramo "parado, a quantidade movida": mostra o total
  copiado (*"10"*) no painel, na tela Movimentacoes, no Extrato e no relatorio *Historico de movimentacoes*.
- **Caminho provavel:** o original guarda `movimento_estorno_id` (aponta para a linha ESTORNO). As consultas das quatro telas fazem `LEFT JOIN
  movimentacoes_almoxarifado o ON o.movimento_estorno_id = m.id` e devolvem `tipo_original`; a regua trata `ESTORNO` com `tipo_original` AJUSTE/
  AJUSTE_INVENTARIO e saldos iguais como 0, nas duas copias (paridade). Medir antes: as rotas do painel (`/almoxarifado/dashboard`), da lista de
  movimentacoes, do extrato e o `reportService` do historico — quais ja trazem o original.
- **Pontos de atencao:** nao mexe em saldo nem em trava (so leitura); a planilha do relatorio soma a coluna? (a 296 mediu que nao). Teste pela rota e
  pela tela, com controle positivo nas duas copias.
- **Ja pronto, nao reabrir:** a virgula em todas as telas do almoxarifado (296-299), o nome dos tipos (297-298).
- Candidatos depois: **D (299) 2** (unificar as frases de tres casas), **D (293) 1**, **D (289) 2**, **D (287) 1**.

## Verificacao (rodada depois de `641323fb`, o ultimo commit de codigo)

- Cliente: Jest **286/286 suites, 3614/3614 testes** (`--maxWorkers=2`); build `CI=true` **Compiled successfully**.
- Servidor: sem mudanca de codigo; `test:api` e `test:almoxarifado` nao rodados (fora do que a etapa toca).
