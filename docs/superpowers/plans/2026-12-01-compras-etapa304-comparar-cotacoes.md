# Compras Etapa 304 — comparar cotações lado a lado

> Plano da etapa (01/12/2026). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-01_comparar-cotacoes.md` (`512c77bd`, 1h30).
> Numeração unificada: continua da 303 (Compras), que continuou da 302 (almoxarifado).

## Por que esta

A "próxima tarefa detalhada" do plano da 303 trazia duas coisas da lista *"O que ainda NÃO existe em Compras depois da 41"*
(`specs/modulo-compras/README.md`):

- **(a) `cidade`/`estado`/`cep` na tela** — medido: **a lista estava desatualizada**. A ficha do fornecedor tem CEP (consulta o
  endereço e preenche só os vazios), Cidade e Estado desde a Etapa 34 (`977c6022`, 06/10/2026), mantidos na `FornecedorFicha` da 173.
  Corrigido na spec dizendo que estava errado (`9d571180`). Sem código, sem item de estimativa.
- **(b) Comparar cotações** — medido e **cabe sem entidade nova e sem resposta de negócio**:
  - `itens_cotacao` tem `material_id` em **toda** linha (item de cotação sem material do catálogo não existe — mesma lista), então duas
    cotações de fornecedores diferentes se casam pelo material.
  - `GET /api/compras/cotacoes/:id` (`server/routes/compras.js:569`, `cotacaoService.obterCotacao`) já devolve o cabeçalho e `itens[]`
    (`material_id`, `codigo`, `descricao`, `unidade`, `quantidade`, `valor_unitario`, `codigo_fornecedor`). **Nenhuma rota nova.**
  - A spec dizia que comparar "exige 'processo de cotação' com N fornecedores — entidade nova". Isso vale para **agrupar** cotações
    num pedido de cotação (quem pediu preço a quem, quando fecha). Comparar as cotações que o **comprador marca** não precisa: a escolha
    do grupo é dele, na hora, e nada é gravado. Decisão reversível (B99).
  - O histórico de preços do material (Etapa 214, `HistoricoDePrecos.js`) mostra uma linha por cotação/pedido **de um material**; não
    põe cotações lado a lado nem diz qual é o menor preço por material.

**Candidatos descartados** (para a fila, se esta não coubesse ou depois dela):
- *Validação de formato de CNPJ/e-mail e `UNIQUE` de CNPJ* — o CNPJ duplicado envolve cadastro antigo com duplicata (A-SQL antes do
  deploy) e o que fazer com elas é decisão do Compras; não cabe sem resposta.
- *Paginação da lista de fornecedores* — invisível para quem tem poucas centenas de fornecedores; valor baixo.
- *Suíte para `FornecedoresDoGrupo.js`* — sem nada na tela.
- *Pré-carga do pedido por `?cotacao=`* — o "Gerar pedido" já cobre o caminho; duplicaria a porta.
- *Status `convertida`* — o vínculo `pedido_id` já faz o papel; trocar status mexe em filtros e relatórios.
- *Item 9 da fila* (nº de série + etiqueta) — espera a compradora.
- Vírgula/recusa de entrega no almoxarifado — excluídos pelo pedido (polimento já repetido nas 297–302).

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B99 — comparar sem "processo de cotação".** O comprador marca de 2 a 6 cotações na aba Cotações e abre a comparação; nada é gravado.
  **Descartado:** criar a entidade "pedido de cotação" (agrupa as cotações de um mesmo pedido de preço) — é cadastro novo do Compras com
  regras que só a compradora sabe (quem convida, quando fecha, quem aprova); fica para quando ela pedir. Também descartado: comparar
  automaticamente "todas as cotações em análise do material" (misturaria pedidos de preço diferentes sem o comprador escolher).
- **B100 — o destaque "menor preço" segue três cuidados.** (1) só destaca quando **duas ou mais** cotações cotaram o material;
  (2) se as unidades da linha forem diferentes (KG × UN), **não destaca** e avisa *"Unidades diferentes — compare com cuidado"*;
  (3) preço unitário **zero ou vazio** aparece como *"sem preço"* e não entra na disputa (cotação sem preço fechado é caso real — o
  `valor_unitario` é opcional no item — e destacá-la como a mais barata enganaria). Empate: destaca todas as empatadas. Cotação vencida,
  rejeitada ou cancelada **entra** na disputa (o comprador a marcou), com a coluna marcada *Vencida* ou o status. **Descartado:** destacar
  o menor total da cotação (cotações com itens diferentes não se comparam pelo total).
- **B101 — o mesmo material duas vezes na mesma cotação** vira uma célula só: o **menor** preço unitário daquela cotação, a **soma** das
  quantidades e a nota *"2 linhas"*. **Descartado:** uma linha da tabela por item (desalinharia a comparação por material).

## Regras de negócio

- **RN-304.01 — seleção na aba Cotações.** Cada linha da lista ganha uma caixa de seleção (`data-testid="comparar-cotacao-<id>"`,
  `aria-label="Comparar a cotação <número>"`). Acima da tabela, o botão **"Comparar cotações (N)"** (`data-testid="btn-comparar-cotacoes"`),
  onde N é quantas cotações **da lista visível** estão marcadas. Desabilitado com N < 2 (`title`: *"Marque de 2 a 6 cotações para
  comparar"*). Com 6 marcadas, as caixas das outras ficam desabilitadas (máximo 6). Clicar com 2 a 6 navega para
  `/compras/cotacoes/comparar?ids=<id1>,<id2>,…` na ordem da lista. O botão e as caixas só existem na aba Cotações.
- **RN-304.02 — a tela de comparação lê as cotações.** `/compras/cotacoes/comparar?ids=…` lê `GET /compras/cotacoes/:id` de cada id
  (inteiros positivos, sem repetição, na ordem da URL). Menos de 2 ou mais de 6 ids válidos → não chama o servidor e mostra
  (`data-testid="comparar-erro"`) *"Escolha de 2 a 6 cotações na aba Cotações para comparar."*. Alguma leitura falha (404, rede) →
  *"Não foi possível carregar as cotações para comparar."*. Nos dois casos, e na tela normal, o link **"Voltar para Cotações"**
  (`/compras/cotacoes`). Só leitura: nenhum `POST`/`PUT`/`DELETE`.
- **RN-304.03 — uma coluna por cotação.** Cabeçalho: número (link para `/compras/cotacoes/editar/:id`), fornecedor, data e validade em
  DD/MM/AAAA (`-` quando vazias), e o status quando não for *em análise*. Validade **anterior a hoje** (data local) → selo
  *"Vencida"* (`data-testid="vencida-<id>"`). Cotação sem itens → nota *"Cotação sem itens — só o valor total"*.
- **RN-304.04 — uma linha por material.** Ordem: a da primeira aparição (cotação por cotação, na ordem das colunas; item por item).
  Rótulo: `<código> — <descrição>` da primeira linha que aparece. Célula de quem cotou: o preço unitário em reais e, abaixo, a quantidade
  (vírgula decimal, até 3 casas) e a unidade. Material que a cotação não tem → *"não cotado"*. Mesmo material repetido na cotação → B101.
- **RN-304.05 — o menor preço da linha.** Entre as células com preço maior que zero, a(s) de menor preço unitário (comparado em
  centésimos de centavo) ganham o selo *"menor preço"* (`data-testid="menor-preco-<materialId>-<cotacaoId>"`), desde que pelo menos duas
  células da linha tenham preço e todas as unidades da linha sejam iguais (sem caixa e espaços). Unidades diferentes → nenhum selo e a
  nota *"Unidades diferentes — compare com cuidado"* na linha (`data-testid="unidades-diferentes-<materialId>"`). Preço zero ou vazio →
  *"sem preço"*, fora da disputa (B100).
- **RN-304.06 — rodapé.** Por coluna: *"Itens cotados: X de Y"* (X = materiais que a cotação tem, Y = linhas da tabela) e o *Valor total*
  da cotação (o gravado, `valor_total`).

## Contratos

- Nenhuma rota nova. Consome `GET /api/compras/cotacoes/:id` (portão `checkModulePermission('compras')`, 404 *"Cotação não
  encontrada"*). Rota de tela nova: `/compras/cotacoes/comparar` (`App.js`, ao lado de `cotacoes/nova`).
- Função pura `montarComparacao(cotacoes, hojeISO)` em `client/src/components/compras/comparacaoDeCotacoes.js` →
  `{ colunas: [{ id, numero, fornecedor_nome, data_cotacao, validade, status, valor_total, vencida, semItens, cotados }],
     linhas: [{ material_id, rotulo, unidadesDiferentes, celulas: { [cotacaoId]: null | { preco, quantidade, unidade, linhas, menor } } }] }`
  (`preco` null quando zero/vazio).
- Literais (exportadas da função/tela para o teste): `Escolha de 2 a 6 cotações na aba Cotações para comparar.`,
  `Não foi possível carregar as cotações para comparar.`, `Marque de 2 a 6 cotações para comparar`, `não cotado`, `sem preço`,
  `menor preço`, `Vencida`, `Unidades diferentes — compare com cuidado`, `Cotação sem itens — só o valor total`, `Voltar para Cotações`.

## Fluxo até o último gesto (pergunta 4 da Fase 2)

Aba Cotações → marcar 760 e 770 → **Comparar cotações (2)** → tela com duas colunas → clicar no número de uma → edição da cotação
(`CotacaoForm`, inalterado) → voltar do navegador → a comparação relê (URL guarda os ids). Da comparação, **Voltar para Cotações** → a aba
recarrega a lista (a seleção é estado da aba; voltar zera — aceitável, a URL da comparação guarda o grupo). Cotação excluída entre marcar e
comparar → `GET` 404 → mensagem de falha + voltar. Nada depois da comparação recusa o que ela mostrou: ela não grava, não muda status e não
dispara "Gerar pedido" (o comprador gera pela aba, como antes).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | `comparacaoDeCotacoes.js` (pura) + `CompararCotacoes.js` (tela) + rota em `App.js`/`lazyModules.js`; testes `CompararCotacoes.test.js` (RN-304.02 a 06, pela URL com `AppRoutes`) | tronco | — |
| T2 | Aba Cotações: caixas + botão em `Compras.js`; testes `(304a)`… em `Compras.test.js` (RN-304.01, incluindo o clique que navega e a tela de comparação montada — integração aba → comparação) | galho (contra o contrato acima) | — |
| T3 | Fechamento (novidades de compras, spec/mapa, manual, guia, plano, estimado × realizado) | — | — |

Integração: o cenário de T2 entra pela aba, marca, clica e confere a tela de comparação real montada pela rota (os dois lados juntos).

## Fase 2 (revisor fresco, as quatro perguntas) — achados incorporados

1. **Importante — `ids` da URL sem regra para o que não é número.** Fica: pedaços vazios (vírgula sobrando) são ignorados; **qualquer**
   outro pedaço que não seja inteiro positivo (`abc`, `1.5`, `-3`, `0`) invalida a lista inteira → *"Escolha de 2 a 6 cotações…"*;
   repetidos saem e a contagem é depois disso (`?ids=1,1,2` compara 1 e 2? **não** — dá 2 ids: 1 e 2, válido). Sem `ids` → a mensagem.
2. **Importante — B101 e o preço zero.** O menor preço da cotação com o material repetido é o menor **entre os maiores que zero**; "sem preço"
   só se todas as linhas forem sem preço (cenário (304p9)). A soma da quantidade ao lado do menor preço é declarada em B101 (é a quantidade
   pedida na cotação; o preço é o melhor que ela trouxe para o material).
3. **Menor — `codigo` vazio:** o rótulo cai para só a descrição (e para *"Material #id"* sem as duas).
4. **Menor — falha:** `Promise.all`, qualquer falha (404, 401, rede) mostra a literal; resposta que chega depois de a URL mudar é ignorada
   (`vivo`).
5. **Menor — `material_id` pode ser `NULL` na DDL** (`schema.js:2188-2199`, sem `NOT NULL`); o "toda linha tem material" é garantido pelo
   `CotacaoItemSchema`, não pela tabela — **esta frase do "Por que esta" estava imprecisa**. Linha sem material vira linha própria
   (chave `item-<id do item>`), nunca se junta a outra.
6. **Menor — "unidades diferentes" só entre as células com preço** (uma célula sem preço em outra unidade não apaga o destaque). A unidade
   do item é copiada do material ao gravar, então o aviso é raro (o material mudou de unidade entre uma cotação e outra).
7. **Importante — T2 não é galho:** compartilha os limites e o formato da URL. `MIN_COMPARAR`, `MAX_COMPARAR` e `urlDaComparacao(ids)`
   saem de `comparacaoDeCotacoes.js` e a aba os importa. Ordem T1 → T2.
8. **Importante — seleção × lista que recarrega:** depois de cada carga da lista, a seleção é **podada** para os ids presentes; o limite de
   6 vale sobre a seleção podada (cenário: marcar, filtrar, desfiltrar, contar).
9. **Rota ok** (estática ganha de `*` e de `editar/:id`; dentro de `ProtectedModuleRoute`). Acrescentado: na URL da comparação a tabela da
   aba não aparece (prova de que a rota existe).
