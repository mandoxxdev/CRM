# Etapa 297 — O nome dos tipos no Extrato e no relatorio Historico de movimentacoes (D (296) 1) e a virgula na tela Movimentacoes e no Extrato (D (296) 2)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_nome-dos-tipos-e-virgula-no-extrato.md` (1h30), commit `a6febfd7`.
> Feature `specs/modulo-almoxarifado/21-relatorios-dashboards` (o relatorio) e as telas Movimentacoes e Extrato.
> **Fatia visivel:** as duas — os nomes e as cores no Extrato e no relatorio; a virgula nas duas telas.
> So leitura: nenhuma gravacao, nenhuma trava, nenhum gate novo.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 296 (D (296) 1 e 2). A D (296) 4 foi medida aqui e fecha sem codigo (abaixo).

- **Descartadas:** **D (296)** 5 (o estorno do Ajuste parado — caso raro, custaria consulta por linha); **D (293) 1** (motor); **C571** (pede decisao).

## Fase 0 — medido (sobre `e65dbe77`)

- **O Extrato** (`client/src/components/almoxarifado/ExtratoMaterialModal.js`): `TIPO_BADGE_EXCECOES` + `tipoBadgeCls` (:19-33, cor por prefixo:
  TRANSFERENCIA na cor do ajuste, DEVOLUCAO na de entrada) — uma segunda lista de cores; o selo escreve `{m.tipo}` (:301). Quantidade (:308) com
  `quantidadeDoMovimento(m).numero` cru e *Saldo Posterior* (:318) `{m.saldo_posterior}` cru.
- **A tela Movimentacoes** (`MovimentacoesAlmoxarifado.js:874,885,886`): quantidade, *Saldo anterior* e *Saldo posterior* crus (*"1.5 UN"*). O tipo ja
  pela lista unica (Etapa 296).
- **O relatorio** (`server/services/almoxarifado/reportRegistry.js:178`): `{ chave: 'tipo', rotulo: 'Tipo' }` — o codigo, na tela (`TabelaGenerica`,
  generica: nunca formata por nome de coluna) e na planilha (o mesmo `colunas`). O filtro *Tipo de movimento* e texto com o codigo (`reportService.js:278`).
  A lista unica (`client/src/components/almoxarifado/tiposDeMovimento.js`) e ESM do cliente: o servidor nao a importa.
- Testes que leem o codigo na coluna *Tipo* da planilha: `historicoNumeroDoAjuste:155,159`, `integracaoRelatoriosSaldos:98`, `saiuDeNoExtratoEHistorico:137`.
  Os de `relatoriosSaldos` leem `l.tipo` do JSON (o codigo; nao muda). No cliente: `ExtratoMaterialSaiuDe.test.js:79,94` leem *"ENTRADA"*, *"SAIDA"*
  no selo do Extrato.
- **D (296) 4 (fecha sem codigo):** nao ha tela de celular propria para movimentacoes (o modulo e responsivo: no celular sao as mesmas telas, que esta
  etapa corrige); os relatorios *Consumo por OS* (`consumo-os`, so `SAIDA*`) e *Custo por projeto* (`TIPOS_SAIDA`, sem `AJUSTE`) nao tem coluna Tipo e nao
  contam o Ajuste que grava o total; a tela de relatorios ja escreve numero com virgula (`formatCelula`, `RelatoriosAlmoxarifado.js:93`).

## Decisoes (B1701)

- **(1)** O Extrato usa `tipoDoMovimento` (nome e classe) e **apaga** `TIPO_BADGE_EXCECOES`/`tipoBadgeCls` — uma lista so. Consequencias: TRANSFERENCIA
  passa a cor da transferencia (antes, a do ajuste); DEVOLUCAO a cor da devolucao (antes, a de entrada); um tipo desconhecido que comece com ENTRADA/SAIDA
  sai na cor neutra (todos os que o motor grava estao na lista). Descartado: manter a cor por prefixo (duas regras de cor para o mesmo tipo).
- **(2)** O relatorio: a coluna **Tipo** passa a ser o nome (`tipo_nome`, montada em JS) e o codigo continua numa coluna **Codigo do tipo** logo depois
  (o filtro *Tipo de movimento* e o *Grupo* pedem o codigo, e a nota cita `AJUSTE_POSITIVO`). O JSON continua com `tipo` = codigo. Descartado: so o nome
  (o filtro ficaria sem onde ler o codigo); nome so na tela (a planilha divergiria; a tabela e generica); trocar o `tipo` do JSON (quebra consumidores).
- **(3)** O servidor nao importa o ESM: `server/services/almoxarifado/tiposDeMovimento.js` (`nomeDoTipo`) e copia **so dos nomes** da lista do cliente,
  guardada por teste de paridade que **le o arquivo do cliente** (o mesmo molde da regua da 296, B1700 (5)): mudar um nome so de um lado fica vermelho.
- **(4)** A virgula pelo `numeroPtBr` (Etapa 296) na quantidade e nos saldos das linhas da tela Movimentacoes e do Extrato. Os cartoes do topo do
  Extrato, o saldo por localizacao e as reservas continuam com o numero cru (D (297)) — fora do que a D (296) 2 nomeou.
- **(5)** A planilha continua numerica: *Quantidade*, *Saldo antes* e *Saldo apos* nao mudam (numero); so a coluna *Tipo* (texto) muda.
- **(6)** (Fase 2) O filtro *Tipo de movimento* aceita o nome tambem (`codigoDoTipo`, a mesma lista do servidor) e o rotulo diz *"(nome ou código)"*:
  quem copia *"Saída"* da coluna Tipo para o filtro recebia a tabela vazia. Descartado: so o rotulo (*"código, ex.: SAIDA"*) — a pessoa le o nome.
- **(7)** (Fase 2) As outras cores que mudam no Extrato com a lista unica: DEVOLUCAO_CLIENTE, DEVOLUCAO_FORNECEDOR, PERDA_TERCEIRO e CONSUMO_TERCEIRO
  passam a vermelho (saida; antes, a cor neutra), RETORNO_TRANSFORMACAO a verde (entrada; antes, neutra) — as mesmas da tela Movimentacoes.

## Regras de negocio

- **RN-297.01** (Extrato, nome e cor) — o selo do Extrato escreve o tipo pela lista unica: SAIDA *"Saída"*, ENTRADA *"Entrada"*, TRANSFERENCIA *"Transferência"*
  com `almox-badge-transferencia`, DEVOLUCAO `almox-badge-devolucao`, ENTRADA_COMPRA *"Entrada por compra"* `almox-badge-entrada`, AJUSTE_NEGATIVO
  `almox-badge-saida`; desconhecido, como gravado. A seta e o selo ESTORNADA como antes (metade positiva).
- **RN-297.02** (relatorio, nome) — `GET /relatorios/historico-movimentacoes`: cada linha com `tipo` (codigo, como antes) e `tipo_nome` (o nome: SAIDA
  *"Saída"*, AJUSTE *"Ajuste"*, ENTRADA_COMPRA *"Entrada por compra"*, desconhecido = o codigo). `GET /relatorios` → `colunas` com
  `{ chave: 'tipo_nome', rotulo: 'Tipo' }` seguido de `{ chave: 'tipo', rotulo: 'Código do tipo' }`. A planilha com as duas colunas (texto). Pela rota,
  pelo export e pelo servico.
- **RN-297.03** (paridade) — para todo tipo da lista do cliente (os 11 do livro e os so de exibicao) e para um desconhecido e `constructor`,
  `nomeDoTipo` (servidor) = `tipoDoMovimento(t).label` (arquivo do cliente); e as duas listas tem as mesmas chaves.
- **RN-297.04** (virgula) — tela Movimentacoes: *"−1,5 UN"*, *Saldo anterior* *"2,5 UN"*, *Saldo posterior* *"1 UN"*; Extrato: *"−1,5"*, *Saldo Posterior*
  *"1"*. Milhar com ponto (*"1.500"*). Inteiro igual (*"4 UN"*, metade positiva).
- **RN-297.05** (sem gate novo, planilha numerica) — filtros, limite de 500, estornados fora; *Quantidade*, *Saldo antes*, *Saldo apos* numericos na planilha.
- **RN-297.06** (Fase 2, filtro pelo nome) — o filtro *Tipo de movimento (nome ou código)* aceita o nome que a coluna escreve, sem acento e sem caixa
  (*"Saída"*, *" saida "*, *"Transferência"*) ou o codigo (*SAIDA*, como antes); outro texto (*"Saídas"*), nada. `codigoDoTipo` no servidor.

## Contrato (congelado)

- `GET /api/almoxarifado/relatorios/historico-movimentacoes` → linhas com `tipo_nome` (string) a mais; `tipo` inalterado. O parametro
  `tipo` aceita o nome ou o codigo (RN-297.06).
- `GET /api/almoxarifado/relatorios` → `colunas` do historico: `..., material_nome, tipo_nome ("Tipo"), tipo ("Código do tipo"), quantidade, ...`.
- Planilha: cabecalho *Tipo* (nome) e *Código do tipo* (codigo). Sem recusa nova, nenhuma mensagem nova.

## Tasks

- [ ] **T1 (servidor, tronco)** — `tiposDeMovimento.js` (servidor), `tipo_nome` no relatorio, as colunas; teste `server/tests/api/historicoNomeDoTipo.api.test.js`
  (RN-297.02, .03, .05; rota, export, servico; paridade lendo o arquivo do cliente). Os tres testes que leem o codigo em *Tipo* passam a ler *Código do tipo*.
  `relatoriosRegistro`: `tipo_nome` em `COLUNAS_MONTADAS_EM_JS`.
- [ ] **T2 (tela)** — Extrato pela lista (nome e cor), virgula no Extrato e na tela Movimentacoes. Jest `ExtratoEMovimentacoesNomeEVirgula.test.js`
  (RN-297.01, .04); `ExtratoMaterialSaiuDe.test.js` le os nomes.
- [ ] **Integracao** — no T1: o mesmo movimento pelo relatorio (JSON e planilha) e pelo `GET /movimentacoes` (o mesmo codigo; o nome do relatorio =
  o nome da lista do cliente para esse codigo).

## Pontos de atencao

- A paridade avalia o arquivo do cliente tirando `export ` (o molde da 296): `tiposDeMovimento.js` so tem `export const`/`export function`/`export default`.
- `relatoriosRegistro.api.test.js` varre as `colunas` contra o SQL: `tipo_nome` e montada em JS (entra em `COLUNAS_MONTADAS_EM_JS`).
- (Fase 2) O T2 nao pode acrescentar `import` em `tiposDeMovimento.js` do cliente: a paridade avalia o arquivo sem os `export`.
- A classe `almox-badge-transferencia` e `-devolucao` existem no CSS (a tela Movimentacoes as usa).

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Medio, absorvido — RN-297.06]** A coluna Tipo escreve *"Saída"* e o filtro *Tipo de movimento* pedia o codigo: quem copiava o nome recebia a tabela
   vazia, sem aviso (`reportService.js:278`). Agora o filtro aceita os dois e o rotulo diz *"(nome ou código)"*.
2. **[Baixo, absorvido — decisao (7)]** A decisao (1) so nomeava duas cores que mudam no Extrato; sao mais cinco (as saidas em terceiro e ao cliente/fornecedor
   a vermelho, o retorno de transformacao a verde).
3. **[Baixo, absorvido — ponto de atencao]** O T2 nao pode por `import` no `tiposDeMovimento.js` do cliente (a paridade o avalia sem `export`).
4. Sem achado: so a rota de export le `colunas` no servidor; a tabela do cliente e generica; os tres testes que leem *Tipo* na planilha estavam nomeados;
   nenhum teste afirma a lista exata de colunas; os cabecalhos acentuados ja exportavam; o sinal e a cor vem dos saldos crus (a virgula so no texto).
