# Compras — Etapa 339: o pedido gerado da cotação e o importado de planilha nascem com a unidade de compra (D-330, a outra metade)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 338 (`2026-12-12-compras-etapa338-aviso-de-unidade-no-recebimento.md`), D-330 e
> decisão 9 da Etapa 330 (`2026-12-12-compras-etapa330-unidade-de-compra-e-peso.md`). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-12_unidade-de-compra-na-cotacao-e-planilha.md` (`636c5a8c`, 1h). Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.19, D-330).
> Letra B: **B143** (`docs/compras-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **Os dois chamadores.** `cotacaoService.gerarPedidoDaCotacao` (`server/services/compras/cotacaoService.js:192`) e
  `pedidoCompraService.importarPedidos` (`pedidoCompraService.js:1697`) chamam `criarPedido(db, dados, user)` com itens **sem**
  `unidade_compra` (a cotação manda `{ material_id, quantidade, valor_unitario }`; a planilha manda também `ipi_percentual` e `os_texto`).
- **O caminho comum.** `criarPedido` → `resolverItens(db, itens, fornecedorId)` (`:776`) → `aplicarUnidadeDeCompra(itens, resolvidos, erro)`
  (`unidadeDeCompra.js:42`): sem `unidade_compra` no corpo, a linha nasce `unidade_compra = null`, `peso_total = null` (regime antigo,
  RN-330.03). Com `pc`/`m` sem peso, 400 `Itens sem peso: …` (RN-330.01).
- **Quem mais chama `criarPedido`:** só a rota `POST /api/compras/pedidos` (`routes/compras.js:318`, `criarPedido(db, req.body, req.user)`,
  três argumentos). `resolverItens` é chamado por `criarPedido`, `atualizarPedido` (`PUT`, `:1169`) e pela cotação
  (`criarCotacao`/`atualizarCotacao`, `cotacaoService.js:120/140` — o `INSERT` de `itens_cotacao` lista colunas e não leva a unidade de compra).
- **`itens_cotacao`** não tem `unidade_compra` nem `peso_total`. A planilha não tem coluna de peso lida pelo importador.
- **Reaprovação (329/330):** só no `PUT` de pedido com status gravado "aprovado ou depois"; o retrato leva `unidade_compra|quantidade` por
  material (`reaprovacaoDoPedido.js:41-50`). O pedido gerado/importado nasce `pendente` (sem status no `criarPedido`). A aprovação pela lista é
  `PATCH /pedidos/:id/status` — não passa por `resolverItens` (não exige peso).
- **Documento:** `comPesoTotal = itens.some(rotuloDaUnidadeDeCompra(i.unidade_compra) !== null)` (`pedidoDocumentoHtml.js:304`); peso vazio →
  `formatarValor` → `—`.
- **Testes que afirmam as linhas desses dois caminhos:** `comprasCotacaoPedidoIntegracao` (B: `deepStrictEqual` de `[material_id, quantidade,
  valor_unitario, codigo]`) e `comprasPedidoImportar` (2: campos da linha um a um). Nenhum afirma `unidade_compra`; não quebram — recebem as
  chaves novas (sem afrouxar nada).

## Decisões (B143)

1. **A linha gerada/importada nasce com a unidade de compra SUGERIDA** — a classe da unidade do estoque da 338
   (`classeDaUnidadeDoEstoque`): KG → kg (peso = quantidade, RN-330.02); M/MT/MTS/METRO/METROS → m; qualquer outra (UN, PC, CX, PAR, …) → pç.
   É a mesma unidade que a tela do pedido pré-escolhe para o item novo (`unidadeDeCompraDoMaterial`).
2. **pç/m sugeridos nascem SEM peso e sem 400** só nesses dois chamadores: um modo `sugerirUnidadeDeCompra` passado por **argumento de
   serviço** (`criarPedido(db, dados, user, { sugerirUnidadeDeCompra: true })`), nunca pelo corpo HTTP — a rota `POST /pedidos` chama com três
   argumentos e o corpo não alcança a opção. O isento é só a linha cuja unidade foi **sugerida**; a que viesse com unidade no corpo continua
   exigindo o peso.
3. **O `POST`/`PUT` da tela continuam exigindo o peso** (RN-330.01 intacta). Consequência declarada: o pedido gerado/importado com item em pç
   ou m **não salva** pela tela de edição até o comprador informar o peso (recusa local `Itens sem peso: …` e o 400 do servidor) — é a
   intenção: o peso que o Compras disse ser obrigatório entra antes do pedido ir ao fornecedor pela tela.
4. **Reaprovação não dispara:** o pedido nasce `pendente`; e mesmo aprovado pelo `PATCH /status`, salvar com a mesma unidade sugerida e o
   peso informado não muda o retrato (peso não conta, RN-330.06). Provado em cenário (RN-339.05).
5. **Aviso do recebimento (338):** a unidade sugerida é, por construção, a classe da unidade do estoque — então a linha gerada/importada
   **não** avisa ao nascer; passa a avisar se o comprador trocar a unidade na tela. A -aux passa a devolver `unidade_compra` preenchida.
6. **A cotação em si não muda:** `itens_cotacao` continua sem unidade de compra e peso; a tela da cotação e o comparativo, iguais.
7. **A planilha não lê peso** (não há coluna combinada): pç/m importados nascem sem peso.

**Descartado:** (a) dar à cotação as colunas de unidade de compra e peso (muda a tela da cotação, o `INSERT` de `itens_cotacao`, o
comparativo e o schema — maior, e a pergunta "o fornecedor cota por peça ou por kg?" é a mesma que o pedido já responde); (b) exigir o peso
no servidor também nesses dois caminhos (o 400 derrubaria o "Gerar pedido" de toda cotação e jogaria todas as linhas da planilha em
`ignorados`); (c) deixar como está (o documento sai com *Peso Un (kg)* e o pedido escapa da regra do peso para sempre); (d) uma flag no
corpo do `POST` (`sugerir: true`) — qualquer chamador direto pularia a RN-330.01.

## Regras (RN-339.xx)

- **RN-339.01** — `POST /api/compras/cotacoes/:id/gerar-pedido`: cada linha do pedido nasce com `unidade_compra` = classe da unidade do
  material (KG → `kg`, M/MT → `m`, outra → `pc`); `kg` com `peso_total` = quantidade; `pc`/`m` com `peso_total` = `null`. 201, sem 400.
- **RN-339.02** — `POST /api/compras/pedidos/importar`: a mesma regra por linha importada; nenhuma linha vai para `ignorados` por peso.
- **RN-339.03** — `POST /api/compras/pedidos` (a tela e chamadores diretos) continua: `pc`/`m` sem peso → 400
  `Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item.`; item sem `unidade_compra` continua no regime antigo (`null`); uma
  chave estranha no corpo (`sugerirUnidadeDeCompra: true`) não muda nada.
- **RN-339.04** — `PUT /api/compras/pedidos/:id` do pedido gerado, devolvendo a unidade sugerida `pc` sem peso → 400 com a literal; com o
  peso → 200 e o peso gravado.
- **RN-339.05** — reaprovação: pedido gerado, aprovado (`PATCH /status`), salvo pelo `PUT` com a mesma unidade e o peso → `voltou_para_aprovacao`
  `false`, status `aprovado`.
- **RN-339.06** — documento do pedido gerado: cabeçalho `Peso (kg)`, coluna Un com `kg`/`pç`/`m`, peso vazio `—`; a -aux do recebimento devolve
  `unidade_compra` da linha e `unidade_difere` `false`.

## Contrato

Nenhum endpoint novo, nenhum payload novo. Muda o que nasce gravado nas linhas de dois `POST` existentes (`gerar-pedido` e `importar`):
`unidade_compra` (`'kg'|'pc'|'m'`) e `peso_total` (número ou `null`) — chaves que o `GET /pedidos/:id` já devolve desde a 330. Nenhuma recusa
nova. Interno: `criarPedido(db, dados, user, opcoes = {})`, `resolverItens(db, itens, fornecedorId, opcoes = {})`,
`aplicarUnidadeDeCompra(itensDoCorpo, resolvidos, erro, { sugerida })`.

## Tasks (todas `tronco`, um executor — uma regra só, etapa de 1h)

1. `tronco` — teste `server/tests/api/comprasPedidoUnidadeSugerida.api.test.js` (RN-339.01 a 06, pela rota, harness `testApp.js`), vermelho
   antes do código.
2. `tronco` — servidor: `aplicarUnidadeDeCompra` com `{ sugerida }`; `resolverItens`/`criarPedido` repassam; `gerarPedidoDaCotacao` e
   `importarPedidos` pedem a sugestão.
3. `tronco` — testes existentes ganham as chaves: `comprasCotacaoPedidoIntegracao` (B) e `comprasPedidoImportar` (2).
4. Integração: o cenário RN-339.05 cruza gerar → `PATCH /status` → `PUT` → documento → -aux do recebimento, tudo pela rota real.
5. Fechamento (docs).

Cenários exigidos: um pela rota de **cada** caminho (cotação RN-339.01, planilha RN-339.02) e um que prova o `POST` da tela recusando pç sem
peso (RN-339.03).

## Revisão do plano (Fase 2)

Feita pelo próprio executor (pedido do André: sem subagentes). As quatro perguntas:
- contratos e mensagens: nenhuma recusa nova; a literal da RN-330.01 é reafirmada no POST e no PUT;
- RN × spec: a spec (D-330) diz "cotação e planilha criam linhas sem unidade de compra (limitação)"; esta etapa fecha essa limitação — a spec
  muda no fechamento, dizendo que mudou;
- galhos: nenhum;
- **cada RN até o último gesto**: gerar/importar → lista → (a) `PATCH /status` aprovar: passa (não lê itens); (b) abrir na tela e salvar: o
  passo anterior aceitou sem peso e **este recusa** — é o achado que trava? Não: é a decisão 3 (a tela exige o peso de propósito, com a
  literal que nomeia os itens, e o comprador corrige na própria tela); registrado na letra B como consequência, não silencioso. (c) documento:
  `Peso (kg)` com `—`. (d) recebimento: a -aux não recusa nada (o aviso não bloqueia, 338), o `POST /recebimentos` não lê unidade de compra.
  (e) `PUT` por chamador direto sem `unidade_compra`: volta ao regime antigo (linha `null`) — como qualquer pedido; sem mudança.
  (f) cópia (`?copiar=`): leva a unidade gravada (330, decisão 5) e exige o peso — igual ao pedido da tela.

## Estado (12/12/2026)

1. [x] (`f00378a6`) `tronco` — teste `comprasPedidoUnidadeSugerida.api.test.js`, 5 cenários (339a a 339e). Vermelho antes do código: **3
   falhas** (339a e 339b — linhas `null` no lugar de `kg`/`pc`/`m`; 339e — o documento sem *Peso (kg)*). 339c e 339d passaram antes do código
   (são guardas de não-regressão da RN-330.01, que já existia); provados pelas sabotagens S2 e S6 abaixo.
2. [x] (`f00378a6`) `tronco` — servidor: `aplicarUnidadeDeCompra(…, { sugerida })` (só a linha sem unidade no corpo é sugerida e isenta),
   `resolverItens(…, { sugerirUnidadeDeCompra })`, `criarPedido(db, dados, user, { sugerirUnidadeDeCompra })`; `gerarPedidoDaCotacao` e
   `importarPedidos` passam `{ sugerirUnidadeDeCompra: true }`.
3. [x] (`f00378a6`) `tronco` — `comprasCotacaoPedidoIntegracao` (B) afirma `[…, 'kg', 4]`/`[…, 'pc', null]`; `comprasPedidoImportar` (2) afirma
   `unidade_compra` `pc`/`pc` e `peso_total` `null`. Nenhuma asserção existente foi tirada ou afrouxada.
4. [x] Integração: 339e pela rota real — gerar → documento → -aux do recebimento → `PATCH /status` aprovar → `PUT` com peso.
5. [x] Fechamento (docs) — ver o commit de fechamento.

**Divergências do plano:** nenhuma de regra. A tela (client) não precisou mudar: ela já abre a linha com `unidade_compra` gravada e
`peso_total` nulo como "pç sem peso" (vermelho + recusa local) desde a 330.

## Controles positivos (cópia + md5; restaurados por cópia, md5 conferido)

md5 pós-conserto: `unidadeDeCompra.js` `25b33b45…`, `pedidoCompraService.js` `a7989eca…`, `cotacaoService.js` `bc84e1de…`,
`reaprovacaoDoPedido.js` `854156e3…` — 8 sabotagens no teste novo, **8 caíram**:
S1 sem a isenção (sugerida exige peso) → 339a/b/d/e; S2 isenção para todos (nunca recusa) → 339c/d; S3 a cotação sem a opção → 339a/e;
S4 a planilha sem a opção → 339b; S5 sugerida sempre `pc` → 339a/b/e; S6 sugestão sem o modo (todo `POST` sugeriria) → 339c (o regime
antigo); S7 `criarPedido` não repassa a opção → 339a/b/e; S8 o retrato da reaprovação sem a unidade gravada → 339e (`voltou_para_aprovacao`).
Testes antigos: S3 derruba `comprasCotacaoPedidoIntegracao` (B); S4 derruba `comprasPedidoImportar` (2) — as chaves acrescentadas pegam.

## Testes medidos (12/12/2026)

- `comprasPedidoUnidadeSugerida` **5/5**; `comprasCotacaoPedidoIntegracao` 3/3; `comprasPedidoImportar` 13/13.
- Vizinhos, um a um (todos saída 0): codigoFornecedorNoPedido 4, comprasCotacaoGerarPedido 13, comprasFornecedorInativo 7,
  comprasPedidoAprovacao 8, comprasPedidoCancelar 7, comprasPedidoDocumento 31, comprasPedidoNumeracao 8, comprasPedidoOsPorItem 15,
  historicoDePrecos 8, recebimentoFechaPedidoIntegracao 2, comprasPedidoUnidadeDeCompra 10, comprasPedidoReaprovacao 14,
  comprasCotacaoFkProducao 3, comprasCotacaoItens 10, comprasCotacaoRotas 10, comprasFornecedorCotacaoIntegracao 3, recebimentoAvisoDeUnidade 6,
  pedidosCompraSaldoAux 8, comprasPedidoHistorico 7, comprasPedidoCriar 13, comprasPedidoEditarExcluir 13, integracaoComprasJornada 1.
- `npm run test:api`: **749/751 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` (7 passed, 1 failed — BI-T01) e
  `propostaPdfExigeLogin` (3 passed, 1 failed — rotas /api abertas), de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- **Não rodados:** Jest e build do client — o client não foi tocado; validation/safealter/sqlite — nada do schema mudou.

## Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes; os dois testes antigos ganharam chaves, não quebraram).
- Achados da revisão própria: 0 no código; 0 sabotagem sem efeito (as 8 mudaram o md5 e derrubaram cenário).
- Paralelismo: 0 galhos.
- Defeito que escapou: preencher na etapa seguinte. (Da 338: nenhum achado nesta etapa.)

## Próxima tarefa detalhada — não resta pendência do Compras fora do que espera resposta

**Dito claramente:** medido em 12/12/2026, o módulo Compras **não tem** pendência que não dependa de resposta. O mapa
(`specs/modulo-compras/README.md`, "A fazer") está todo *feito*, menos a **linha 9** (nº de série + nº de controle obrigatórios —
**esperando** a compradora dizer a tela; a imagem não foi salva). As specs da pasta (`pedido-de-compra-melhorias/`, `anexos-do-material/`)
estão 🟢. O que sobra é pergunta aberta ou limite decidido à espera de arbitragem:

- **D-330 (conversão no recebimento)** — comprado em kg/m e estocado em peça: converter (pelo peso? pelo fator do cadastro, que existe sem
  uso — `materiais_almoxarifado.unidade_compra`/`fator_conversao_compra`?) ou o almoxarife digita? Hoje avisa (338) e não converte.
- **D-338** — par/caixa/litro comprados em pç: 1 pç = 1 unidade do estoque?
- **D-339** — colunas de unidade de compra e peso na planilha e na cotação.
- Limites decididos: **B140 (7)** (reservas de aprovação de antes da 336 sem a marca da nota) e **B141 (3)** (só o próprio departamento abona).

**Se a D-330 for respondida "converter pelo fator do cadastro"** (a etapa que viria): `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens`
já devolve `unidade_compra`, `peso_total`, `unidade_estoque` e `unidade_difere` (RN-338.01); a conversão entraria na quantidade **sugerida**
da tela (`RecebimentosAlmoxarifado.js`, mapeamento das linhas) e/ou no `POST /recebimentos` — ponto de atenção: o saldo do pedido
(`quantidade_recebida` × `quantidade`) é contado na unidade **da linha**, então converter só na entrada de estoque desalinha o fechamento do
pedido (Etapa 42) — decidir em qual unidade o pedido fecha antes de escrever código. **Se for "pelo peso"**: o peso total da linha já existe;
falta o peso por unidade do estoque (o `peso_unitario` do material, opcional).

Sem resposta, a regra "não pare" manda **não trocar de módulo nem pegar Propostas** (instrução do André para esta etapa) — então o próximo
passo é aguardar a resposta das D acima ou uma tarefa nova do Compras.
