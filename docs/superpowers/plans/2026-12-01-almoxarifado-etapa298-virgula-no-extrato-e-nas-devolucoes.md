# Etapa 298 — A virgula no resto do Extrato e os nomes na tela Devolucoes (D (297) 1 e 2), e a varredura das outras telas

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_virgula-no-extrato-e-nas-devolucoes.md` (1h30), commit `250d9685`.
> So tela (cliente): nenhuma rota, nenhuma gravacao, nenhuma trava, nenhum gate novo.
> **Fatia visivel:** toda ela — a fracao com virgula e o nome do tipo.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 297 (D (297) 1 e 2). Descartadas por ora: **D (297) 3** (o estorno do Ajuste parado), **D (293) 1** (motor), **C571** (pede decisao).

## Fase 0 — medido (sobre `db3ba492`)

- **Extrato** (`client/src/components/almoxarifado/ExtratoMaterialModal.js`): cartoes `quantidade_atual` (:140), `quantidade_reservada` (:147),
  `quantidade_bloqueada` (:154), `quantidade_em_inspecao` (:161), `quantidade_disponivel` (:168), *Em lote impedido* `loteImpedido` (:183) e a frase
  `fraseLoteImpedidoExtrato` (:43, :202); saldo por localizacao `s.quantidade` (:247); reservas `r.quantidade`, `utilizada`, `saldo` (:350-357, o saldo
  e `r.quantidade - utilizada`, conta com fracao). `ExtratoMaterialModal.test.js:165-166` le *"2.5"*.
- **Devolucoes** (`DevolucoesAlmoxarifado.js`): `rotuloSaida` (:265) — `s.tipo` cru, `${s.quantidade} un`, `devolvível ${s.saldo_devolvivel}`,
  `devolvido ${s.quantidade_devolvida}`, o que voltou por outra entrada e pela exclusao; tabela `{d.quantidade}` (:326). A busca das entregas e do
  servidor (`returnService.listarSaidasElegiveis`: requisicao, OS, data) — nao le o texto da opcao.
- **Varredura** (`grep -rnE "\{[a-zA-Z_.?]*(quantidade|saldo|qtd)[a-zA-Z_]*\}"` e `toFixed` em `client/src/components/almoxarifado`, sem testes):
  ~60 pontos de numero cru em 20 telas, 15 `toFixed`. Tipo de movimento cru: **so** a tela Devolucoes (grep dos codigos `ENTRADA_COMPRA|SAIDA_PRODUCAO|...`
  e de `{x.tipo}`; os outros `tipo` sao tipo de localizacao, de anexo, de relatorio).

## Decisoes (B1702)

- **(1)** Tudo pelo `numeroPtBr` (Etapa 296/297): fracao com virgula, milhar com ponto, ate 6 casas, o -0 sem sinal. Consequencia: inteiro de 1000 para
  cima passa a *"1.500"* (o mesmo do painel e da tela Movimentacoes). Descartado: helper novo por tela.
- **(2)** O tipo na tela Devolucoes pelo `tipoDoMovimento(...).label` (*"Saída para produção"*). Desconhecido, como gravado.
- **(3)** **O valor dos campos de digitacao nao muda** (`type="number"`: o que se digita e o que se envia). (Fase 2) O `placeholder` *"Tudo (1,5)"*
  da liberacao de reserva e a mensagem *"Quantidade deve ficar entre 0 e 1,5"* passam a virgula: ficavam *"1.5"* logo abaixo do *"saldo reservado 1,5"*
  do mesmo modal. Descartado: deixar os dois com ponto (o mesmo numero de dois jeitos no mesmo modal).
- **(4)** Os indicadores do painel (giro, tempo medio de atendimento e de recebimento, a mediana) passam de `toFixed(2)` para duas casas com virgula
  (*"0,50"*, *"6,50h"*) — `numeroPtBrFixo(n, casas)` em `quantidadeDoMovimento.js`. Descartado: deixar (o painel ja escreve as quantidades com virgula
  desde a 296; os indicadores do lado com ponto).
- **(5)** A varredura corrige os pontos **de exibicao** simples; ficam de fora (listados abaixo) os que tem conta junto (separacao/entrega da
  requisicao, conferencia de estoque com divergencia, diferenca do recebimento) ou sao mensagens de validacao.

## Regras de negocio

- **RN-298.01** (Extrato, cartoes) — Fisico *"2,5"*, Reservado *"0,5"*, Bloqueado *"0,25"*, Em inspecao *"1,5"*, Disponivel *"0,25"*; Em lote impedido
  *"2,5"* e a frase *"2,5 KG em lote bloqueado, reprovado ou vencido, …"*. Inteiro igual (*"10"*), sem valor *"0"* nos quatro com `|| 0` (metade positiva).
- **RN-298.02** (Extrato, tabelas) — saldo por localizacao *"1,5 UN"*; reservas Quantidade *"2,5 UN"*, Utilizada *"1 UN"*, Saldo *"1,5 UN"*; a conta
  0,3 − 0,1 sai *"0,2"* (nao *"0,19999…"*).
- **RN-298.03** (Devolucoes) — a opcao da entrega: `SAIDA_PRODUCAO` *"Saída para produção"*, `SAIDA` *"Saída"*, desconhecido como gravado; *"2,5 un"*,
  *"devolvível 1,5"*, *"devolvido 0,5"*, *"0,5 já voltou ao estoque por outra entrada"*, a da exclusao igual; a tabela Qtd *"1,5"*. Inteiro igual
  (*"10 un"*, *"devolvível 7"*; os testes da 121 e 271 continuam).
- **RN-298.04** (varredura) — Reservas: Quantidade, Consumido e Saldo das linhas, a opcao *"(Disponível: 2,5 KG)"* e o *"· 2,5 em lote impedido"*, o
  *"Disponível: 2,5"* sob o campo, o saldo nos modais Liberar e Transferir. Materiais: a coluna Saldo e Min/Max da lista, o *"Saldo atual"* do modal.
  Painel inicial: o alerta de minimo (*"2,5 / 10 KG"*) e os indicadores (decisao 4). Lotes: o saldo e o aviso *"2,5 KG reservado(s) para quem
  esperava…"*. Sobras: a quantidade. Familias: o saldo. Movimentacoes: a opcao do material *"(Saldo: 2,5 UN)"*, a do lote *"saldo 2,5"*, o
  *"já tem este material (2,5)"*, o modal do estorno *"de 2,5 UN"* e os avisos do pedido de compra (*"faltam 2,5 para receber"*).
- **RN-298.05** (o que nao muda) — o valor dos `input type="number"` e os valores enviados; as comparacoes (devolvivel > 0, voltou/voltaram, o limite
  da liberacao) continuam no numero cru.
- **RN-298.06** (Fase 2) — o selo *"2,5 KG em lote impedido"* da lista de Materiais (tambem a do Compras, a mesma `TabelaMateriais`), o aviso
  *"2,5 KG deste material estão em lote bloqueado…"* da Nova Reserva, as opcoes de lote das Sobras (*"— saldo 2,5"*), o *"livre"* e o *"bloqueada(s) no
  lote"* da opcao de lote das Movimentacoes.

## Tasks

- [x] **T1 (tela)** — `30923135` (Fase 5 `7d771707`) — Extrato (RN-298.01, .02) e Devolucoes (RN-298.03). Jest `client/src/components/almoxarifado/ExtratoEDevolucoesVirgula.test.js`;
  `ExtratoMaterialModal.test.js:165-166` passa a ler *"2,5"*.
- [x] **T2 (tela)** — `41e25767` — a varredura (RN-298.04 a .06). Jest `VirgulaNasTelasDoAlmoxarifado.test.js`. Os que liam o
  ponto passam a virgula (nomeados na Fase 2): `AlmoxarifadoDashboard.test.js:129,145,194`, `AlmoxarifadoDashboardTempoRecebimento.test.js:70,73,84` (o
  `not.toContain('0.00h')` ganhou o `'0,00h'`, senao passaria sem provar nada), `LotesAlmoxarifado.test.js:248`, `MateriaisAlmoxarifado.test.js:609,611`,
  `ReservasAlmoxarifado.test.js:737-738`, `MovimentacoesAlmoxarifado.test.js:1000`.
  **Sem teste proprio** (trocados pelo mesmo `numeroPtBr`, conferidos por leitura do diff; E (298)): a coluna Saldo de Lotes, a quantidade e as opcoes de
  lote das Sobras, o saldo de Familias, o *"Saldo atual"* do modal de Materiais, o alerta de minimo do painel, a opcao de lote / livre / bloqueada, a
  sugestao *"já tem este material"*, o modal do estorno e o aviso *"reaberto: faltam"* das Movimentacoes, a mensagem de validacao da liberacao.
- Integracao: so tela, sem rota nova — a prova que cruza e o mesmo `numeroPtBr` em todas (um teste do helper fixo + os de cada tela).

## Ficam de fora da varredura (D (298))

- **Requisicoes** (`RequisicoesList.js`, 14 pontos: separacao, entrega, saldo, *"separou X de Y"*, devolvido a prateleira) e o formulario
  (`RequisicaoForm.js`, saldo na escolha) — a tela tem contas com `toFixed` e dezenas de testes que leem o texto; merece etapa propria.
- **Recebimentos** (`RecebimentosAlmoxarifado.js`: esperada, saldo pendente, *"Acima do saldo: X a mais"* com `toFixed` de 2 ou 4 casas).
- **Conferencia de estoque** (`ConferenciaEstoque.js`: sistema, contada, divergencia `toFixed(2)`, acuracidade).
- **Inspecoes** e **Historico de inspecoes**, **Remessas a terceiros**, a faixa de tolerancia (`faixaTolerancia.js`), *Regras de aprovacao*
  (*"quantidade ≥ X"*), o tamanho do anexo (KB/MB, nao e quantidade).
- As mensagens de validacao com numero (decisao 3).

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido — decisao (3)]** O modal Liberar mostraria *"saldo reservado 1,5"* logo acima do `placeholder` *"Tudo (1.5)"* — a confusao que a
   decisao dizia evitar. Agora os dois (e a mensagem) com virgula; o valor do campo nao muda.
2. **[Baixo, absorvido — RN-298.06]** O selo de lote impedido da lista de Materiais (`seloLoteImpedido`) e as opcoes de lote das Sobras nao estavam nem no
   escopo nem na lista dos de fora; entraram. A `TabelaMateriais` e tambem a do Compras (*Compras → Materiais*): a virgula chega la tambem.
3. **[Baixo, absorvido]** Quatro arquivos de teste que liam o ponto nao estavam nomeados no plano (acima, T2).
4. Sem achado: nenhum texto trocado e lido de volta (as opcoes enviam `value={id}`, a busca das entregas e do servidor, as comparacoes usam o numero cru);
   os cartoes do Extrato mantem o `|| 0` dentro do `numeroPtBr` (nulo diz *"0"*, nao vazio); nenhum teste de tela le inteiro de 1000 para cima.

## Fase 5 (revisor fresco, adversarial, sondas executadas no scratchpad `e298-f5`, fora do repositorio)

1. **[Medio, reproduzido, corrigido em `7d771707`]** O modal da tela Devolucoes ainda mostrava o mesmo numero de dois jeitos: a entrega
   *"devolvível 1,5"* e, logo abaixo, *"Devolvível nesta entrega: 1.5 KG"*; o lote *"L-1 — saldo 2.5"*; a recusa local *"Esta entrega ainda aceita 1.5
   de devolução"*. Os tres pelo `numeroPtBr`; o `max` do campo continua *"1.5"*. Teste novo (lote, dica, max, recusa sem post); as sabotagens da dica e
   da recusa o derrubam nomeando o texto.
2. **[Baixo, reproduzido, declarado D (298) 3]** `lote_impedido` 1e-7: o selo/sufixo diz *"0 em lote impedido"* (antes *"1e-7"*) — quem decide mostrar
   olha o numero cru. Caso de conta; o servidor produzir esse resto nao foi confirmado.
3. **[Nit, corrigido em `7d771707`]** O nome do teste `[RN-223.10 b]` de Reservas dizia "o numero como veio".
4. Sem achado: nulo/vazio/texto/-0/NaN/1e21/0,3−0,1; `numeroPtBrFixo` arredonda como o `toFixed` antigo (1.005 → *"1,00"*, 0.125 → *"0,13"*) e o
   -0.0049 sai *"0,00"* (antes *"-0.00"*); nenhum texto lido de volta; os testes usam fracao e caem com a feature quebrada.

## Divergencias do plano

- A decisao (3) mudou na Fase 2: o `placeholder` e a mensagem da liberacao passaram a virgula (o plano os deixava com ponto).
- O T2 nao ficou so em arquivo novo: os testes que liam o ponto foram atualizados no lugar, e a RN-298.06 (selo do lote impedido, lotes das Sobras)
  veio da Fase 2.
- O primeiro fixture de Reservas tinha a *utilizada* inteira: a sabotagem dela nao derrubava nada; o fixture ganhou fracao antes do commit.
- O servidor nao mudou: `test:api`/`test:almoxarifado` nao foram rodados; rodou so `historicoNumeroDoAjuste` (le `quantidadeDoMovimento.js` do
  cliente, que ganhou `numeroPtBrFixo`): **8/0**.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 1 (Fase 5 — `7d771707`).
- Achados: Fase 2 — 3 (1 medio, 2 baixos, absorvidos). Fase 5 — 1 medio corrigido, 1 baixo declarado, 1 nit. Ruido: 0.
- Paralelismo: T1 e T2 sequenciais; a Fase 2 rodou com os testes do T1, a Fase 5 com a documentacao.
- Defeito que escapou: (preencher na etapa seguinte). Da 297: a dica, o lote e a recusa da tela Devolucoes nao estavam na medida da 297 (achados aqui).

## Proxima tarefa detalhada — D (298) 1: a virgula nas Requisicoes e nos Recebimentos

- **O que falta (medido nesta etapa, `grep -rnE "{[a-zA-Z_.?]*(quantidade|saldo|qtd)[a-zA-Z_]*}"` e `toFixed` em `client/src/components/almoxarifado`):**
  `RequisicoesList.js` (14 pontos: `opcaoDaOrigem` ~:227-230 com `r6(sobra)`, o saldo do item ~:2164, ~:2922, ~:3087, *"separou X de Y"* ~:2265, a
  separacao planejada ~:2304-2307, o devolvido a prateleira ~:2342, a entrega ~:3096); `RequisicaoForm.js` (o saldo na escolha ~:556, ~:611);
  `RecebimentosAlmoxarifado.js` (esperada ~:1256, saldo pendente ~:1664, *"Acima do saldo: X a mais"* ~:964 com o `toFixed` de 2 ou 4 casas ~:915, ~:961);
  `ConferenciaEstoque.js` (sistema ~:437, contada ~:455, divergencia `toFixed(2)` ~:461, acuracidade ~:306); `InspecoesAlmoxarifado.js` (~:518, :558, :567),
  `HistoricoInspecoes.js` (~:171, :174), `RemessasTerceirosAlmoxarifado.js` (~:625, :661, :767, :939).
- **Caminho provavel:** `numeroPtBr` / `numeroPtBrFixo` (`quantidadeDoMovimento.js`, so `export function`, sem import — a paridade do servidor o avalia),
  so na exibicao. Antes: `grep -rn "separou|Saldo:|Acima do saldo|Esperada" client/src/components/almoxarifado/*.test.js` — as Requisicoes tem dezenas
  de testes que leem o texto com numero; os de inteiro nao mudam (metade positiva), os de fracao passam a virgula. Nao mexer nas contas (`r6`,
  `toFixed(6)` de `maxEntregaNaTela`) — so no texto.
- **Ja pronto, nao reabrir:** o Extrato inteiro, Devolucoes, Reservas, Materiais, painel, Lotes, Sobras, Familias e as escolhas das Movimentacoes.
- Candidatos depois: **D (298) 2** (o estorno do Ajuste parado), **D (293) 1** (a cadeia da entrega), **D (289) 2**, **D (287) 1**.

## Verificacao (rodada depois de `7d771707`, o ultimo commit de codigo)

- Cliente: Jest **285/285 suites, 3597/3597 testes** (`--maxWorkers=2`); build `CI=true` **Compiled successfully**.
- Servidor: sem mudanca de codigo; `historicoNumeroDoAjuste.api.test.js` (le o arquivo do cliente) **8 passaram, 0 falharam**. `test:api` e
  `test:almoxarifado` nao rodados (fora do que a etapa toca).
