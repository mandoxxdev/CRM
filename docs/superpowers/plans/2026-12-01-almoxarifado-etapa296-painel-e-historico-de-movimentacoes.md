# Etapa 296 — O cartao Ultimas movimentacoes do painel com o selo ESTORNADA, o nome dos tipos e a virgula (D (295) 2) e o numero do Ajuste no relatorio Historico de movimentacoes (D (295) 1)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_painel-e-historico-de-movimentacoes.md` (1h45), commit `6f6e64c0`.
> Feature `specs/modulo-almoxarifado/21-relatorios-dashboards` (o painel inicial e o relatorio).
> **Fatia visivel:** as duas — o selo, os nomes e a virgula no cartao; o numero do Ajuste e a coluna *Saldo antes* no relatorio e na planilha.
> So leitura: nenhuma gravacao, nenhuma trava, nenhum gate novo.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 295 e a D (295) 2; o primeiro candidato dela, a D (295) 1 (o relatorio e a planilha com o numero que as tres telas
ja deixaram de mostrar — o C572 avisa a diferenca). As duas fecham o assunto "o numero e o nome de uma movimentacao" aberto na 295.

- **Descartadas:** **D (293) 1** (a cadeia da entrega, motor, ~5/1500); **C571** (muda o que a entrega aceita, pede decisao); **D (295)** 3 e 4
  (anteriores, de regua do cliente e do filtro guardado — sem pedido).

## Fase 0 — medido (sobre `8b1054c8`)

- **O cartao** (`client/src/components/almoxarifado/AlmoxarifadoDashboard.js`): `tipoLabel` (:158) com 4 rotulos (ENTRADA, SAIDA, AJUSTE,
  DEVOLUCAO), o resto cru; o selo com `almox-badge-${tipo minusculo}` (classe so existe para entrada, saida, ajuste, devolucao, transferencia,
  estorno); sem `m.cancelado`; a quantidade `quantidadeDoMovimento(m).numero` crua (*"−1.5 UN"*), com o *"Saiu de"* logo abaixo em
  `toLocaleString('pt-BR', { maximumFractionDigits: 6 })` (*"A-01 1,5"*). O `GET /dashboard` devolve `m.*` (com `cancelado`).
- **A tela Movimentacoes** (`MovimentacoesAlmoxarifado.js`): `TIPOS` (:59, 11 tipos com rotulo e classe, a lista do filtro) e `tipoInfo` (:766,
  fallback: o nome cru com classe `ajuste`); o selo **ESTORNADA** (`almox-badge-cancelado`) e a linha com opacidade 0.55. Os tipos de retencao e os
  do motor v2 (RESERVA, LIBERACAO_RESERVA, BLOQUEIO, DESBLOQUEIO, QUARENTENA, DECISAO_INSPECAO, ENTRADA_COMPRA, ...) saem crus tambem la. No banco
  local, 124 linhas: RESERVA 19, ENTRADA_COMPRA 4, QUARENTENA 3, DECISAO_INSPECAO 3, BLOQUEIO/DESBLOQUEIO/LIBERACAO_RESERVA 1 cada.
- **O relatorio** (`server/services/almoxarifado/reportService.js:264`, registro `reportRegistry.js:147`): `m.*`, projetado em Codigo, Material,
  Tipo, **Quantidade** (a gravada — no AJUSTE o novo total), **Saldo apos**, Saiu de, Motivo, ... A tela (`RelatoriosAlmoxarifado.js`) e a planilha
  (`GET /relatorios/:tipo/export`) projetam pelas `colunas` do registro, a mesma funcao. **Nao ha coluna *Saldo antes*** — a B1699 e o C572
  diziam "ao lado de *Saldo antes* e *Saldo apos*": **estava errado** (so *Saldo apos*).
- **A regua da 295** mora no cliente (`client/src/components/almoxarifado/quantidadeDoMovimento.js`, ESM); o servidor nao pode importa-la.

## Decisoes (B1700)

- **(1)** Uma lista so de nomes de tipo para o painel e a tela Movimentacoes: `client/src/components/almoxarifado/tiposDeMovimento.js`, com a
  lista do livro de hoje (os 11, a ordem e as classes do filtro, que nao muda) e os rotulos so de exibicao dos tipos que o motor grava e a lista nao
  tem (as palavras da auditoria, `auditLabels.js`). Consequencia: a tela Movimentacoes tambem deixa de mostrar RESERVA, BLOQUEIO, ... crus.
  Descartado: so o painel (duas listas para a mesma coisa); acrescentar os tipos ao filtro (muda o filtro — outro assunto). O extrato continua
  com o nome cru (tem classe por prefixo propria; D (296)).
- **(2)** O selo ESTORNADA e a opacidade no cartao como na tela Movimentacoes.
- **(3)** A fracao com virgula no cartao: `numeroPtBr` em `quantidadeDoMovimento.js` (o mesmo `toLocaleString` do *"Saiu de"*; milhar com ponto,
  *"1.500"*). A tela Movimentacoes e o extrato continuam com o numero cru (as colunas de saldo ao lado tambem sao cruas; trocar so a quantidade
  desalinharia a linha — D (296)).
- **(4)** O relatorio e a planilha: a coluna **Quantidade** passa a ser o numero da regua (`numero` de `quantidadeDoMovimento`: |depois − antes| com o
  saldo mudando; parado, a gravada), **sem sinal** (como sempre foi no relatorio; a planilha continua numerica, somavel), e ganha a coluna
  **Saldo antes** entre *Quantidade* e *Saldo apos* (de onde se le o sentido). Descartado: uma coluna nova *Movimentou* ao lado da *Quantidade*
  gravada (duas quantidades, e a gravada do Ajuste e justamente a que engana); o sinal na coluna (texto na planilha, deixa de somar).
- **(5)** A regua do servidor (`server/services/almoxarifado/quantidadeDoMovimento.js`, `numeroDoMovimento`) e uma copia da do cliente em outro
  runtime — inevitavel sem mudar o contrato das tres telas. Guarda: o teste de paridade **le o arquivo do cliente** e compara as duas numa tabela de
  casos; mudar uma sem a outra fica vermelho.

## Regras de negocio

- **RN-296.01** (painel, nomes) — o cartao escreve o tipo pela lista unica: TRANSFERENCIA *"Transferência"*, ESTORNO *"Estorno"*, RESERVA *"Reserva"*,
  AJUSTE_INVENTARIO *"Ajuste (inventário)"*, ENTRADA_COMPRA *"Entrada por compra"*; ENTRADA continua *"Entrada"*; um tipo que a lista nao conhece,
  como gravado. A classe do selo e a da lista (ESTORNO `almox-badge-estorno`, SUCATA `almox-badge-saida`). Na tela Movimentacoes, o mesmo rotulo
  (BLOQUEIO *"Bloqueio"*); o filtro **Tipo** dela com as mesmas 11 opcoes de antes.
- **RN-296.02** (painel, estornada) — `m.cancelado` verdadeiro: o selo *"ESTORNADA"* (`almox-badge-cancelado`) ao lado do tipo e a linha com
  opacidade 0.55; nao estornada, sem selo e opacidade 1 (metade positiva).
- **RN-296.03** (painel, fracao) — *"−1,5 UN"* (antes *"−1.5 UN"*); *"+1.500 UN"*; *"4 UN"* na transferencia (inteiro igual).
- **RN-296.04** (relatorio, numero) — `GET /relatorios/historico-movimentacoes` e `/export`: o Ajuste de 10 para 7 com *Quantidade* 3 (antes 7), o
  de 10 para 12 com 2; a Saida de 6 com 6; a Entrada de 5 com 5; a transferencia de 4 (total parado) com 4. O ESTORNO de um Ajuste (a linha copia a quantidade
  do original, Fase 2) com quanto o estorno mudou: o estorno do Ajuste 7 -> 9 com 2 (gravada 9). Pela rota e pelo servico.
- **RN-296.05** (relatorio, coluna) — a coluna *Saldo antes* (`saldo_anterior`) entre *Quantidade* e *Saldo após*, na lista de colunas, na tela e na
  planilha (cabecalho e valor).
- **RN-296.06** (paridade) — para cada caso da tabela (subiu, desceu, parado, fracao 0.3 → 0.1, sem saldos, quantidade nula), `numeroDoMovimento`
  do servidor = `quantidadeDoMovimento(m).numero` do arquivo do cliente.
- **RN-296.07** (sem gate novo) — os filtros, o limite de 500, os estornados fora do relatorio e a mascara de EPI como antes.

## Contrato (congelado)

- `GET /api/almoxarifado/relatorios/historico-movimentacoes` → cada linha com `quantidade` = o numero da regua (forma igual, numero) e
  `saldo_anterior` (ja vinha em `m.*`). `GET /api/almoxarifado/relatorios` → `colunas` do historico com `{ chave: 'saldo_anterior', rotulo: 'Saldo antes' }`
  antes de `saldo_posterior`. A planilha com a coluna *Saldo antes*.
- `GET /dashboard`: sem mudanca (ja devolve `cancelado`).
- Sem recusa nova: nenhuma mensagem nova.

## Tasks

- [x] **T1 (servidor)** — `e72b6649` — `numeroDoMovimento` + o relatorio + a coluna. Teste `server/tests/api/historicoNumeroDoAjuste.api.test.js`
  (RN-296.04, .05, .06, .07; pela rota, pelo export e pelo servico; a paridade lendo o arquivo do cliente).
- [x] **T2 (tela)** — `98b0140d` (Fase 5 `d09205ae`) — `tiposDeMovimento.js`, o cartao (nomes, selo, virgula) e a tela Movimentacoes pela lista. Jest
  `AlmoxarifadoDashboardEstornadaETipos.test.js` (RN-296.01 a .03) e as suites existentes do painel, da tela Movimentacoes e dos relatorios.
- [x] **Integracao** — `e72b6649` — no T1, o mesmo Ajuste pelo relatorio e pelo `GET /movimentacoes` (saldos iguais; o numero do relatorio = |depois − antes| do
  livro).

## Pontos de atencao

- (Fase 2) A paridade do T1 avalia o arquivo do cliente tirando `export `: o `numeroPtBr` do T2 entra como `export function`, sem `import` no arquivo;
  rodar o teste do T1 depois do T2.
- (Fase 2) A classe de cada tipo so de exibicao vem da lista (`ENTRADA_*`, `AJUSTE_POSITIVO`, `RETORNO_TRANSFORMACAO` `entrada`; as saidas `saida`; a
  retencao `ajuste`), como o extrato pinta por prefixo; os rotulos dos 11 vem de `TIPOS` (o teste da tela Movimentacoes le *"Ajuste (inventário)"*).

- `relatoriosRegistro.api.test.js` varre as `colunas` contra o SQL real: `saldo_anterior` vem em `m.*` (nao entra em `COLUNAS_MONTADAS_EM_JS`).
- A tela de relatorios (`RelatoriosAlmoxarifado.js`) projeta pelas colunas servidas: sem mudanca de tela.
- `TIPOS_FORM` da tela Movimentacoes continua com os 5 do formulario (derivados da lista), sem SUCATA/DEVOLUCAO.

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido]** O ESTORNO copia a quantidade do original (`stockService.js:4001`): o estorno do Ajuste 10 -> 7 dizia 7 no relatorio; com a regua,
   3. Nomeado na RN-296.04 e testado (o estorno do Ajuste 7 -> 9: 2, gravada 9; a sabotagem de tirar a regua o derruba com *"9 !== 2"*).
2. **[Medio, absorvido]** A paridade do T1 avalia o arquivo do cliente sem `export`: o T2 acrescenta so `export function` (ponto de atencao).
3. **[Medio, absorvido]** A classe de cada tipo so de exibicao declarada na lista (entradas verdes como o extrato; nao a classe neutra de todos).
4. **[Baixo, declarado]** Banco antigo com `saldo_anterior` nulo e `saldo_posterior` preenchido: o numero seria o saldo apos — igual no cliente (paridade);
   as colunas sao `NOT NULL` desde o schema (`schema.js:538-540`), os dois pontos que gravam preenchem.
5. **[Baixo, absorvido]** Os rotulos dos 11 vem de `TIPOS` (*"Ajuste (inventário)"*), nao da auditoria (*"Ajuste de inventário"*).
6. **[Info, D (296)]** A coluna *Tipo* do relatorio e da planilha continua com o nome gravado (`ENTRADA_COMPRA`; um teste o afirma) — o cartao dira
   *"Entrada por compra"*. Nenhum consumidor soma a coluna *Quantidade* (a tela formata, a planilha projeta); nenhum teste afirmava a gravada do Ajuste.

## Fase 5 (revisor fresco, adversarial, sondas executadas no scratchpad `e296-f5`, fora do repositorio)

1. **[Medio, reproduzido, corrigido em `d09205ae`]** O Ajuste para o **mesmo total** (ou a prateleira para o que ja tinha) grava o total em `quantidade`
   com os saldos iguais; a regua tratava o saldo parado como transferencia e mostrava a gravada: o relatorio dizia *Quantidade 10* com *Saldo antes* =
   *Saldo apos* (contra a nota nova, e somando na planilha); o painel, a tela Movimentacoes e o extrato, *"10"*. Agora o AJUSTE e o AJUSTE_INVENTARIO
   parados saem com 0, nas duas copias da regua (paridade com os casos novos). A tela Movimentacoes e o extrato escreviam a gravada no ramo sem sinal
   por conta propria — passam a usar a regua. Testes: o caso pela rota (`historicoNumeroDoAjuste`, 8) e `QuantidadeDoAjusteNasTelas` (+2) e o painel
   (+1); a sabotagem de cada copia derruba os seus. Anterior a 296 nas telas (desde a 295). O estorno de um Ajuste parado continua com a copiada (D (296) 5).
2. **[Baixo, declarado D (296) 1]** O extrato tem a propria lista de cores e escreve o tipo cru — a lista unica vale para o painel e a tela Movimentacoes.
3. **[Cosmetico, nao reproduzido, absorvido]** O selo do painel sem `flexShrink: 0` poderia espremer nome longo — acrescentado em `d09205ae`.
4. Sem achado: todos os outros tipos gravam saldos cujo |delta| e a quantidade (entradas e saidas pelo motor, inclusive DEVOLUCAO_FORNECEDOR, PERDA e
   CONSUMO em terceiro, material de cliente, estornos); retencao e transferencia com o total parado; a quantidade ja chega arredondada a 6 casas; a
   mascara de EPI so toca a justificativa; `cancelado` vem inteiro; todas as classes usadas existem no CSS; `constructor` coberto.

## Divergencias do plano

- O Ajuste parado com 0 (Fase 5) nao estava no plano e mexe tambem na tela Movimentacoes e no extrato (o ramo sem sinal deles).
- O cabecalho do guia nao tinha sido atualizado no fechamento da 295 (continuava "Etapa 294") — corrigido no fechamento desta.

## Retro (4 numeros)

- Rodadas de correcao ate verde: 2 (Fase 2 — o estorno do Ajuste no teste, antes do commit; Fase 5 — `d09205ae`).
- Achados: Fase 2 — 6 (3 medios absorvidos, 2 baixos — 1 absorvido, 1 declarado —, 1 informativo declarado). Fase 5 — 1 reproduzido e corrigido,
  1 declarado, 1 cosmetico absorvido. Ruido: 0.
- Paralelismo: T1 e T2 sequenciais (o T2 mexe no arquivo que a paridade do T1 le); a Fase 2 rodou com o T1, a Fase 5 com a documentacao.
- Defeito que escapou: (preencher na etapa seguinte). Da 295: o Ajuste parado com a gravada nas tres telas (achado aqui) e o cabecalho do guia.

## Proxima tarefa detalhada — D (296) 1 e 2: o Extrato com os nomes dos tipos e as telas Movimentacoes e Extrato com virgula

- **O que falta (medido nesta etapa):** o **Extrato** (`client/src/components/almoxarifado/ExtratoMaterialModal.js`, `TIPO_BADGE_EXCECOES` +
  `tipoBadgeCls` ~:16-33, e `{m.tipo}` ~:300) escreve o tipo cru e tem cores proprias (TRANSFERENCIA na cor do ajuste, DEVOLUCAO na de entrada). A tela
  **Movimentacoes** (`MovimentacoesAlmoxarifado.js` ~:874-890) e o Extrato (~:308, :322) escrevem quantidade e saldos com ponto (`${m.saldo_anterior}`).
- **Caminho provavel:** o Extrato passa a usar `tipoDoMovimento` (`tiposDeMovimento.js`, Etapa 296) para o nome e a cor (decidir se a cor por prefixo
  dos tipos so de exibicao continua — a lista ja da `entrada` aos `ENTRADA_*`); quantidade e saldos pelo `numeroPtBr` (`quantidadeDoMovimento.js`) nas
  duas telas, inteiros iguais. So tela; Jest com metade positiva (inteiro continua igual) e os testes existentes que leem *"−1.5"* ou o tipo cru no extrato
  (procurar antes: `grep -rn "SAIDA\b" client/src/components/almoxarifado/Extrato*.test.js`).
- **Ja pronto, nao reabrir:** a regua do numero (duas copias com paridade), a lista dos tipos, o relatorio com *Saldo antes*.
- Candidatos depois: a coluna **Tipo** do relatorio com o nome (muda a planilha; o filtro *Tipo* do relatorio e o codigo — talvez uma coluna nova),
  **D (296)** 5 (o estorno do Ajuste parado), **D (293) 1** (a cadeia da entrega, ~5/1500), **D (289) 2**, **D (287) 1**.

## Verificacao (rodada depois de `d09205ae`, o ultimo commit de codigo, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **711/715 arquivos OK**. Os 4: os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`); nenhum `ENOBUFS` nesta rodada.
  `historicoNumeroDoAjuste` 8/8, `relatoriosRegistro` e `saiuDeNoExtratoEHistorico` verdes dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: Jest **282/282 suites, 3579/3579 testes**; build `CI=true` **Compiled successfully**.
