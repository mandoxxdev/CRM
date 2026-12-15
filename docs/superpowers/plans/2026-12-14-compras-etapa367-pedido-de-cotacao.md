# Compras — Etapa 367: pedido de cotação (versão simples)

> Fonte: item 28 da projeção da semana; estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_pedido-de-cotacao.txt` (2h30, commit
> `6c69eb32`). Contexto: a **B99** (01/12/2026, Etapa 304) descartou o "processo de cotação" até a compradora pedir; agora foi decidido fazer a
> **versão simples, reversível** — registrada na **B150** de `docs/compras-novidades-por-etapa.md`. Spec nova:
> `specs/modulo-compras/pedido-de-cotacao/README.md`. Nada é enviado ao fornecedor.

## Medição (Fase 0, 14/12/2026)

- **Portão das rotas de cotação:** `authenticateToken` + `checkModulePermission('compras')` (`server/routes/compras.js:610-682`), sem
  `requirePermission` nem `portaCompras`. O `portaCompras` (`criarPortaCompras`, `services/compras/cadastroDeMaterial.js:182`) é a porta do
  **cadastro** (material, família, tipos, categorias, departamentos): exige admin do Compras/sistema (`ACOES_DO_CADASTRO`). O pedido de cotação é
  **documento de compra** (agrupa cotações), não cadastro de material — segue o portão da cotação (quem lança cotação cria o pedido dela). B150 (3).
- **Ordem de registro:** `app.delete('/api/compras/:tipo/:id')` (genérico, `compras.js:708`) responde 400 *"Tipo inválido"* para tipo fora do
  mapa. As rotas novas `/api/compras/pedidos-cotacao/:id` ficam **acima** dele (como as de cotação). Não há `GET` genérico `/:tipo/:id`.
- **DDL:** `cotacoes` é criada em `server/index.js:19518` (core) com o `ALTER … pedido_id` no callback do `CREATE` (padrão do projeto); o
  harness tem stub próprio (`tests/helpers/testApp.js:167`). `itens_cotacao` mora em `services/almoxarifado/schema.js:2256` (roda no harness, sem
  stub). A tabela nova vai para `schema.js` (mesmo motivo); a coluna nova de `cotacoes` vai no callback do `index.js` e à mão no stub.
- **Comparar cotações (Etapa 304):** rota de tela `/compras/cotacoes/comparar?ids=1,2`, `MIN_COMPARAR = 2`, `MAX_COMPARAR = 6`,
  `urlDaComparacao(ids)` em `client/src/components/compras/comparacaoDeCotacoes.js`. Com fora de 2..6 ids a tela mostra *"Escolha de 2 a 6
  cotações na aba Cotações para comparar."* — não muda nesta etapa.
- **Aba Cotações:** `client/src/components/Compras.js` (`renderCotacoes`, filtros compartilhados com as outras abas). O menu lateral
  (`Layout.js`) **não** pode ser tocado (é do Matheus): a tela nova é alcançada por botão na aba Cotações, e a rota fica sob
  `/compras/cotacoes/…` para o menu continuar destacando *Cotações*.
- **Testes da aba:** `Compras.test.js:448` trava as colunas da tabela (a coluna nova muda essa asserção); o mock de `api.get` **rejeita** URL
  desconhecida — a leitura da lista de pedidos de cotação na aba tem de falhar quieta.

## Regras (RN-367.xx)

- **RN-367.01 — criar.** `nome` obrigatório (aparado, 1 a 120 caracteres), `prazo` opcional (`AAAA-MM-DD`; vazio = sem prazo), `observacao`
  opcional. Nome repetido (sem diferenciar maiúsculas de minúsculas, espaços das pontas ignorados) → 409.
- **RN-367.02 — listar.** Todos os pedidos, do mais novo para o mais antigo, cada um com `qtd_cotacoes` (quantas cotações apontam para ele).
- **RN-367.03 — editar.** Mesmas validações do criar; o próprio nome não conta como repetido.
- **RN-367.04 — excluir.** Só sem cotação ligada; com cotação → 409 e nada muda (o caminho reversível: nada se perde — B150 (2)). O `DELETE`
  é condicional (`AND NOT EXISTS` cotação ligada) para não apagar por baixo de uma ligação que chegou entre a conferência e o apagar.
- **RN-367.05 — prazo vencido.** Prazo **antes de hoje** (data local) = *"Prazo vencido"*; o próprio dia do prazo ainda não venceu. Só marca:
  o pedido vencido continua aceitando cotação (cotação atrasada é cotação) — B150 (4).
- **RN-367.06 — ligar a cotação.** `POST`/`PUT /cotacoes` aceitam `pedido_cotacao_id`: inteiro positivo de pedido existente; `null` ou `''`
  desliga; **ausente** no `PUT` **mantém** o que estava (cliente antigo não desliga sem querer); ausente no `POST` = sem pedido. Inexistente →
  400; outro valor → 400. A cotação que já gerou pedido continua sem edição (409 da Etapa 41) — então também não muda de pedido de cotação.
- **RN-367.07 — filtrar.** `GET /cotacoes?pedido_cotacao_id=N` devolve só as do pedido N (combina com `search` e `status`); valor que não é
  inteiro positivo → 400. A lista e o `GET /cotacoes/:id` trazem `pedido_cotacao_id` e `pedido_cotacao_nome`.
- **RN-367.08 — comparar as do pedido.** Com um pedido escolhido no filtro, o botão *"Comparar as cotações deste pedido"* abre a tela Comparar
  cotações com **todas** as cotações do pedido (lidas de novo, sem a busca e o status da tela). Menos de 2 → botão desabilitado com o title
  *"O pedido precisa de pelo menos 2 cotações para comparar"*. **Mais de 6 → abre as 6 mais recentes** (ordem da lista: cadastro mais novo
  primeiro) e avisa — B150 (5).

## Contratos (congelados)

Portão de todas: `authenticateToken` + `checkModulePermission('compras')` (sem acesso ao módulo → 403 do portão, como cotação).

| Rota | Sucesso | Recusas (status — mensagem literal em `error`) |
|---|---|---|
| `GET /api/compras/pedidos-cotacao` | 200 `[{ id, nome, prazo, observacao, qtd_cotacoes, created_at, updated_at }]` | — |
| `GET /api/compras/pedidos-cotacao/:id` | 200 linha | 404 `Pedido de cotação não encontrado` |
| `POST /api/compras/pedidos-cotacao` `{ nome, prazo?, observacao? }` | 201 linha | 400 `Nome do pedido de cotação é obrigatório`; 400 `Nome do pedido de cotação deve ter no máximo 120 caracteres`; 400 `Prazo do pedido de cotação inválido (use AAAA-MM-DD)`; 409 `Já existe um pedido de cotação com o nome <nome>` |
| `PUT /api/compras/pedidos-cotacao/:id` (mesmo corpo) | 200 linha | 404; os 400 e o 409 do POST |
| `DELETE /api/compras/pedidos-cotacao/:id` | 200 `{ message: 'Pedido de cotação excluído' }` | 404; 409 `O pedido de cotação <nome> tem 1 cotação ligada — tire o pedido da cotação antes de excluir` / `… tem N cotações ligadas — tire o pedido das cotações antes de excluir` |
| `GET /api/compras/cotacoes?pedido_cotacao_id=N` | 200 lista filtrada | 400 `Pedido de cotação inválido` |
| `POST`/`PUT /api/compras/cotacoes[/:id]` com `pedido_cotacao_id` | 201/200 com `pedido_cotacao_id` e `pedido_cotacao_nome` | 400 `Pedido de cotação não encontrado`; 400 `Pedido de cotação inválido` |

`prazo` é devolvido como gravado (`AAAA-MM-DD` ou `null`); `observacao` aparada, vazia vira `null`. Nome aparado.

Tela (literais):
- Aba Cotações: botão **`Pedidos de cotação`** (link para `/compras/cotacoes/pedidos`); select `data-testid="filtro-pedido-cotacao"` com
  *"Todos os pedidos de cotação"* + um por pedido (`<nome>`, com ` — prazo vencido` se vencido); o filtro vive na URL
  (`/compras/cotacoes?pedido_cotacao=N`). Coluna nova **Pedido de cotação** (nome ou `-`). Com pedido escolhido: botão
  `data-testid="btn-comparar-do-pedido"` *"Comparar as cotações deste pedido"*; *Nova Cotação* leva `?pedido_cotacao=N`. Aviso do >6:
  `O pedido tem N cotações; a comparação abriu as 6 mais recentes. Para escolher outras, marque-as na lista e use "Comparar cotações".`
- Tela `/compras/cotacoes/pedidos` (**"Pedidos de cotação"**): formulário Nome* / Prazo / Observação, botão *Criar pedido de cotação* (ou
  *Salvar alterações* + *Cancelar* na edição); tabela Nome · Prazo (com selo **Prazo vencido**) · Cotações · Observação · Ações (*Ver cotações*,
  *Editar*, *Excluir* com `window.confirm('Excluir o pedido de cotação <nome>?')`). Toasts: *Pedido de cotação criado*, *Pedido de cotação
  salvo*, *Pedido de cotação excluído*; recusa do servidor aparece literal.
- Formulário da cotação: select **Pedido de cotação** (`data-testid="cotacao-pedido-cotacao"`, *"Nenhum"* + os pedidos), pré-escolhido pela
  `?pedido_cotacao=N` na criação; desabilitado na convertida.

## Fase 2 — revisão do plano (agente fresco, 11 achados) e o que mudou

1. *(trava)* Filtro vazio → 400 derrubaria a aba: **o contrato passa a dizer** que `pedido_cotacao_id` ausente ou `''` = sem filtro
   (`filtroDaLista`); a tela só manda a chave com um id válido do select.
2. *(importante)* O 409 do excluir manda "tire o pedido da cotação", impossível na cotação **convertida** (não se edita): aceito como histórico
   — o caminho é excluir o pedido de compra (libera a cotação) e então desligar; declarado em D (367) 2 e no manual. O cenário (10) percorre
   esse caminho inteiro.
3. *(importante)* Nome repetido sem acento e duplo clique: a régua é `LOWER(TRIM())` do SQLite (só A–Z) — "Aço" e "AÇO" passam como
   diferentes; sem `UNIQUE`. A tela trava o botão enquanto grava. Declarado em G (367).
4. *(menor)* Contrato fixado: aceita o texto do select (`"5"`), recusa `0`, `-1`, `1.5`, objeto; `GET/PUT /pedidos-cotacao/abc` → 404; prazo
   de calendário (`2026-02-30` recusa).
5. *(trava)* `comprasCotacaoFkProducao.api.test.js` monta `cotacoes` à mão → ganhou o mesmo `ALTER` e a DDL de `pedidos_cotacao` lida do
   `schema.js` (3/3 verde).
6. *(importante)* FK ou não: **sem FK** (a tabela-mãe nasce em outro arquivo). Ligação órfã (corrida rara) lê como `null` (`pc.id AS
   pedido_cotacao_id`) e o Salvar seguinte da tela a limpa — cenário (11).
7. *(menor)* "Ausente mantém" é exceção à substituição total do PUT: registrado; ligar/desligar só pelo formulário inteiro.
8. *(menor)* Cotação já convertida não entra num pedido de cotação (409 da Etapa 41): D (367) 1.
9. *(importante)* T2 → T3 não são independentes: executadas em sequência (o plano já previa); classificação corrigida abaixo.
10. *(importante)* O botão do pedido: desabilitado por `qtd_cotacoes` da lista de pedidos; a releitura com menos de 2 → toast de erro com a
    mesma literal, sem navegar; desempate `c.id DESC` na lista (cenário (12)); o aviso do >6 é toast na aba antes de navegar (o toast vive
    fora da rota).
11. *(menor)* O filtro (URL) entra nas dependências do `loadData`; o formulário volta para a aba **filtrada** pelo pedido ligado; pedido da
    URL que não existe não é pré-escolhido; o Excel ganha a coluna **Pedido de cotação** no fim.

## Tasks (sort topológico)

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Tabela `pedidos_cotacao` (schema.js), coluna `cotacoes.pedido_cotacao_id` (index.js + stub), `pedidoCotacaoService.js`, rotas, ligação/filtro na cotação; teste `comprasPedidoCotacao.api.test.js` (RN-367.01 a 07 + integração) | tronco | **feita** `9c357cc1` — 12/12; 7 sabotagens, todas derrubam o cenário certo |
| T2 | Helpers puros `client/src/components/compras/pedidosDeCotacao.js` (prazo vencido, ids para comparar) + tela `PedidosDeCotacao.js` + rota | galho | **feita** `91127a0b` — divergência: os helpers moram em `regrasDoPedidoDeCotacao.js` (no Windows `pedidosDeCotacao.js` e `PedidosDeCotacao.js` são o mesmo arquivo — a tela sobrescreveu os helpers na primeira escrita) |
| T3 | Aba Cotações: filtro, coluna, botão comparar do pedido, botão Pedidos de cotação; formulário da cotação com o select | depende da T2 (Fase 2, 9) | **feita** `09feb1fe` — 4 asserções antigas ajustadas de propósito (colunas da aba, Excel, payload do PUT); 7 sabotagens |
| T4 | Integração cruzando galhos: servidor (criar pedido → 2 cotações ligadas → filtro → comparar ids → excluir recusado → desligar → excluir) e tela (aba filtrada → comparar abre a tela real com os ids do pedido) | tronco | **feita** — servidor: cenário (10) de `comprasPedidoCotacao` (`9c357cc1`); tela: (367d) de `Compras.test.js` (aba filtrada → botão → tela Comparar real com as 6 primeiras) e (367a) de `CotacaoForm.test.js` (form → aba filtrada) (`09feb1fe`) |

Galhos executados na mesma árvore, em sequência (etapa pequena, máquina com pouca memória — paralelismo não compensa).

## Próxima tarefa detalhada

A etapa fecha a feature (🟢 na spec `specs/modulo-compras/pedido-de-cotacao/README.md`); a próxima da fila é escolhida pelo André (a fila
estimada do `specs/modulo-compras/README.md`). Se a compradora pedir a continuação do pedido de cotação, a extensão natural, sem reabrir nada:

- **O nome do pedido na tela Comparar cotações.** Hoje a comparação aberta pelo botão do pedido não diz de que pedido veio. Contrato já
  pronto: `GET /api/compras/cotacoes/:id` devolve `pedido_cotacao_id` e `pedido_cotacao_nome`; a tela (`CompararCotacoes.js`) lê as
  cotações por esse `GET` — basta mostrar o nome quando todas tiverem o mesmo. Ponto de atenção: o título entra também na impressão e na
  planilha (`planilhaDaComparacao`, folha *Cotações*), que têm testes de colunas exatas.
- **Fechar o pedido de cotação** (situação *Aberto*/*Fechado*). Hoje o prazo só marca (B150 (4)). Pede coluna nova em `pedidos_cotacao`
  (`schema.js`, `safeAlter`) e a regra do que o fechado recusa (ligar cotação nova? — decisão da compradora; o caminho reversível é só
  esconder dos seletores).
- Não reabrir: o filtro (`?pedido_cotacao_id`, `''` = sem filtro), a ligação (`pedido_cotacao_id` ausente no PUT mantém) e a exclusão
  condicional estão presos por `comprasPedidoCotacao.api.test.js` (12 cenários).

## Fase 5 — revisão adversarial (um revisor fresco, quatro lentes)

- **Real 1 (tela):** filtro da URL de um pedido que não veio na lista (lista fora do ar ou link guardado de pedido excluído) — o select
  mostrava *"Todos os pedidos de cotação"* com a lista filtrada, escolher *Todos* não disparava nada, e o botão do pedido ficava cinza com
  *"precisa de pelo menos 2"*. Corrigido: opção própria *"Pedido de cotação #N"*, e o botão fica ativo quando a contagem é desconhecida (a
  releitura decide). O mesmo no formulário da cotação (a edição mostrava *Nenhum* com o pedido gravado). Cenários (367h) da aba e (367d) do
  formulário. `ce9aab19`.
- **Real 2 (teste):** nenhum cenário provava o portão das 5 rotas novas (o harness libera o módulo por padrão). Cenário (13) com o portão de
  módulo de verdade: sem Compras, 403 nas cinco.
- **Real 3 (teste, menor):** o campo travado na cotação convertida sem asserção — entrou no (367d).
- **Risco sem reprodução:** a lista de cotações passou a depender de uma tabela do schema do almoxarifado (montado no boot sem esperar) —
  declarado na G (367) (3); o primeiro boot em pasta vazia foi medido sem erro.
- **Não refutado:** contrato das rotas e mensagens, ordem das rotas, exclusão com corrida, ligação mantida no gerar/excluir pedido, Excel e
  comparar sem mudança além da coluna.

## Retro (4 números)

- Rodadas de correção até verde: **1** (a Fase 5).
- Achados da revisão: **3 reais** (1 de tela, 2 de teste) + 1 risco declarado; **0** ruído. Fase 2: 11 achados, 2 que travariam.
- Paralelismo: **0** galhos em paralelo (etapa pequena, máquina com pouca memória); a T2/T3 eram dependentes (Fase 2, 9).
- Defeito que escapou: (preencher na etapa seguinte).

## Verificação final (medida, 14/12/2026)

- `cd server && npm run test:api`: **781/783** arquivos — as 2 falhas são as pré-existentes `propostaBilingueTemplate` e
  `propostaPdfExigeLogin` (nenhum caso falhando em outro arquivo). Rodada antes do `ce9aab19`, que no servidor só acrescentou o cenário (13):
  `comprasPedidoCotacao` rodado depois, **13/13**.
- `test:validation` 4/4, `test:safealter` 3/3, `test:sqlite` 16/16.
- Jest do client (inteiro, depois do `ce9aab19`): **324/324 suítes, 4035/4035 testes**.
- `CI=true npx react-scripts build`: **Compiled successfully**.
- Primeiro boot em pasta vazia (`CRM_DATA_DIR`): `cotacoes.pedido_cotacao_id`, `pedidos_cotacao` e o índice criados, sem erro no log.
