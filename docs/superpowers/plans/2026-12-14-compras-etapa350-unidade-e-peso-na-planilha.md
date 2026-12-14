# Compras — Etapa 350: colunas opcionais de unidade de compra e peso na planilha de importação do pedido (D-339)

> Fonte: item 3 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_respostas-das-perguntas-abertas.md` (1h, "servidor") e a
> "Próxima tarefa detalhada" do plano da Etapa 349 (`2026-12-14-compras-etapa349-conversao-sugerida-e-aviso-de-unidade.md`). Resposta do
> André (14/12/2026) à **D-339**, pelo caminho reversível: só a **planilha** ganha as colunas, **opcionais**; a cotação continua com a unidade
> sugerida (B143). Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.19, D-339). Letra B: **B145** (Compras) /
> **B1750** (Almoxarifado) — conferidos os últimos: B144b e B1749.

## Medição (Fase 0, 14/12/2026)

- **A porta.** `importarPedidos` (`server/services/compras/pedidoCompraService.js:1698`) lê cada linha por listas de chaves
  (`normalizarChavesDaLinha` já apara e põe em minúscula; acento **não** é tirado — por isso as listas trazem as grafias). Recusa de linha →
  `ignorados` `{ linha, motivo }`; campo informativo não entendido → `avisos`. Cada grupo (ordem × fornecedor) vai ao `criarPedido(…,
  { sugerirUnidadeDeCompra: true })` (Etapa 339): sem `unidade_compra` no item, a linha nasce com a sugerida e, em pç/m, sem peso.
- **A isenção é por linha e só da sugerida** (`aplicarUnidadeDeCompra`, `unidadeDeCompra.js`): item com `unidade_compra` pç/m sem peso →
  400 `Itens sem peso: …` — que no `catch` do grupo manda **o grupo inteiro** para `ignorados`. Por isso a validação desta etapa tem de ser
  **por linha, antes do grupo**.
- **O export da aba Pedidos** (`client/src/components/Compras.js`, `linhaExportPedido`) tem a coluna **`Unidade`** = a unidade do **estoque**
  (`item.unidade`). Logo `unidade` sozinha **não** pode ser lida como unidade de compra (o reimport do export trocaria `PC` do estoque por
  unidade de compra pç e exigiria peso). O export não tem unidade de compra nem peso.
- **A tela não mostra modelo de planilha nem ajuda de colunas**: o botão *Importar planilha* (`PedidoCompraForm.js`) só lê o arquivo e
  mostra pedidos/ignorados/avisos. Nada a atualizar no client.
- `normalizarUnidadeDeCompra` aceita `kg`, `pc`, `pç`, `pc.`, `pç.`, `m` (o resto volta como veio). O peso: `numeroDaPlanilha` é
  **leniente** (`'12abc'` → 12); para peso precisa de leitor estrito (o molde é `numeroFiscalDaPlanilha`).

## Decisões (B145/B1750)

1. **Nomes aceitos** (sem diferenciar maiúscula de minúscula, espaços das pontas ignorados; nenhum tem acento):
   - unidade de compra: `unidade de compra`, `unidade compra`, `unidade_compra`, `un compra`, `un. compra`, `unid compra`, `unid. compra`;
   - peso: `peso`, `peso total`, `peso_total`, `peso (kg)`, `peso total (kg)`, `peso kg`.
   **Não** aceitos de propósito: `unidade` (é a do estoque no export do CRM) e `peso unitario`/`peso un (kg)` (peso de uma peça, não o total).
2. **Valores aceitos na unidade:** `kg`; `pç`, `pc`, `pç.`, `pc.`, `peça`, `peca`, `peças`, `pecas`; `m`, `mt`, `metro`, `metros` — sem caixa.
   Peso: número maior que zero, como célula numérica ou texto (`12,5`, `12.5`, `1.500` = mil e quinhentos, `12,5 kg`).
3. **Valor inválido → a linha vai para "Linhas ignoradas", com o motivo** (como as outras recusas; não aviso): unidade e peso **mudam o que se
   paga e o que se recebe** (a conversão da 349), não são informativos como a data. Descartado: aviso com a unidade sugerida (o plano da 349
   sugeria) — o pedido nasceria numa unidade que a planilha disse que não era.
4. **Validadas como na tela (RN-330):** pç/m **sem** peso → linha ignorada (a tela recusa `Itens sem peso`); kg → o peso é a quantidade
   (um peso válido na célula é ignorado, como na tela; um inválido recusa a linha, como em qualquer unidade). A recusa é **da linha**, não do grupo: as outras linhas do mesmo pedido entram.
5. **Coluna ausente ou célula vazia = Etapa 339:** unidade sugerida pela do estoque, peso não exigido; se só o **peso** vier, ele é gravado
   na linha de unidade sugerida pç/m (o `aplicarUnidadeDeCompra` já aceita o peso informado).
6. **Precedência dos motivos:** código, quantidade, material, fornecedor (as de antes, cenário (4) do `comprasPedidoImportar`), depois
   unidade, depois peso.
7. **Export da aba Pedidos não muda** (descartado: ganhar `Unidade de compra`/`Peso (kg)`) — o reimport de um pedido gerado/importado em pç
   sem peso passaria a ignorar as linhas que hoje entram; fica como está, e a ida e volta continua na unidade sugerida.
8. **A cotação não muda** (D-339).

## Regras (RN-350.xx)

- **RN-350.01** — com as colunas reconhecidas e valores válidos, a linha nasce com eles: `pç` + peso → `unidade_compra = 'pc'`,
  `peso_total` = o peso; `m` + peso → `m`; `kg` → `kg` e `peso_total` = quantidade (o peso da célula ignorado). Cabeçalho em qualquer
  caixa (`UNIDADE DE COMPRA`, `Peso (KG)`).
- **RN-350.02** — unidade pç/m sem peso → `ignorados` `unidade de compra pç sem peso — informe o peso total (kg) na coluna Peso` (`m` no lugar
  de `pç` para metro); as outras linhas do mesmo pedido entram.
- **RN-350.03** — unidade não reconhecida → `ignorados` `unidade de compra não reconhecida: "<valor>" (use kg, pç ou m)`.
- **RN-350.04** — peso preenchido não reconhecido ou ≤ 0 → `ignorados` `peso não reconhecido: "<valor>" (informe o peso total em kg, maior
  que zero)`.
- **RN-350.05** — sem as colunas (ou célula vazia): a 339 (sugerida, sem exigir peso); só o peso vindo, em linha sugerida pç/m → gravado.
  A coluna `Unidade` (estoque) não é lida como unidade de compra.
- **RN-350.06** — integração: importado em kg de material em PC com peso no cadastro → a -aux do recebimento devolve `unidade_compra` kg e a
  conversão da 349 (saldo em PC).

## Contrato

`POST /api/compras/pedidos/importar` — mesmo payload (`{ linhas }`), mesma resposta (`pedidos`, `itens`, `ignorados`, `avisos`). Novos
motivos em `ignorados` (literais acima). Nenhum endpoint novo.

## Tasks (todas `tronco`, um executor)

1. `tronco` — teste `server/tests/api/comprasPedidoImportarUnidadeEPeso.api.test.js` (RN-350.01 a 06, pela rota), vermelho antes do código.
2. `tronco` — servidor: chaves, leitor de unidade e de peso, motivos, item com `unidade_compra`/`peso_total`.
3. Integração: RN-350.06 (importar → -aux do recebimento com a conversão).
4. Fechamento (docs).

## Revisão do plano (Fase 2, própria)

- contratos: três literais novas, todas no teste; resposta igual;
- RN × spec: a spec dizia "planilha sem coluna — fora (D-339)"; muda no fechamento dizendo que mudou;
- galhos: nenhum;
- **cada RN até o último gesto:** importar → lista → abrir na tela e salvar: pç/m importado com peso passa na RN-330.01 do `PUT`; sem peso já
  não entra (RN-350.02), então não há linha que a tela recuse depois por peso vinda de unidade da planilha (a sugerida sem peso continua
  como na 339). → aprovar (`PATCH`) não lê itens. → documento: `Peso (kg)` com o peso. → recebimento: a -aux converte (349) — RN-350.06.
  → reimport do export: a coluna `Unidade` não é lida (RN-350.05), sem mudança.

## Estado (14/12/2026)

1. [x] (`83356e91`, `24b9f838`) `tronco` — teste `comprasPedidoImportarUnidadeEPeso.api.test.js`, 6 cenários (350a, 350a2, 350b a 350e). Vermelho antes do
   código: **5 falhas** (350a/a2/b/d/e — as colunas eram ignoradas: linhas em `pc` sem peso, nada em `ignorados`, a chapa em `pc` no lugar de
   `kg`). O (350c) — guarda de precedência — passou antes do código (as recusas antigas vinham antes de qualquer coisa); provado pela S5.
2. [x] (`83356e91`) `tronco` — servidor: `CHAVES_UNIDADE_COMPRA`, `CHAVES_PESO_TOTAL`, `UNIDADE_DA_PLANILHA`, `pesoDaPlanilha` (estrito),
   `unidadeEPesoDaLinha` (devolve `{ campos }` ou `{ motivo }`), chamada depois do fornecedor; o item leva `...campos`. `criarPedido` continua
   com `{ sugerirUnidadeDeCompra: true }` (a linha sem unidade continua sugerida).
3. [x] Integração: (350e) importar → `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens` com `unidade_compra` kg, `unidade_difere`
   true, saldo 50 PC e `conversao.peso_unitario` 7, pela rota real.
4. [x] Fechamento (docs) — ver o commit de fechamento.

**Divergências do plano:** nenhuma de regra. A sugestão do plano da 349 (valor inválido → aviso) foi trocada pela da instrução da etapa
(→ `ignorados`), registrada na decisão 3. O client não mudou: a tela não mostra modelo nem ajuda da planilha (medido).

## Controles positivos (cópia + md5; restaurados por cópia, md5 conferido igual ao pós-conserto `0b6082e2…`)

9 sabotagens em `pedidoCompraService.js`, **9 caíram**: S1 pç/m sem peso não recusa → 350b (o 400 do `criarPedido` derruba o grupo e a lista
muda); S2 unidade inválida aceita → 350b; S3 peso inválido aceito → 350b; S4 o item não leva os campos → 350a/a2/b/d/e; S5 a recusa antes do
fornecedor → 350c; S6 `unidade` lida como unidade de compra → 350d; S7 peso leniente (`parseFloat`) → 350a/b; S8 valor com caixa → 350a/a2/b; S9 (`24b9f838`) pular a validação do peso em kg → 350b (linha 9).

## Testes medidos (14/12/2026)

- `comprasPedidoImportarUnidadeEPeso` **6/6** (o 350b ganhou a linha 9 em `24b9f838`: kg com peso inválido recusa).
- Vizinhos, um a um (todos saída 0): comprasPedidoImportar 13/13, comprasPedidoUnidadeSugerida 5/5, comprasPedidoUnidadeDeCompra 10/10,
  recebimentoConversaoPeloPeso 7/7, comprasCotacaoPedidoIntegracao 3/3, comprasPedidoOsPorItem 15/15, comprasPedidoCriar 13/13,
  recebimentoAvisoDeUnidade 6/6.
- `npm run test:api`: **759/761 arquivos OK** (rodado depois de `83356e91`); os 2 que falham são `propostaBilingueTemplate` (7 passed, 1 failed — BI-T01) e `propostaPdfExigeLogin` (3 passed, 1 failed — rotas /api abertas divergem da lista), de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- **Não rodados:** Jest e build do client — o client não foi tocado; validation/safealter/sqlite — nada do schema mudou.

## Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra o teste escrito antes).
- Achados da revisão própria: 0 no código; 1 de documento (item 5). Revisão (Fase 5, própria): (1) célula numérica na unidade (`0`) → `String` → recusada, sem quebra;
  (2) `peso` numérico `NaN`/`Infinity` → recusado; (3) duas linhas do mesmo pedido, uma recusada → só ela sai (350b); (4) export do CRM
  reimportado → a coluna `Unidade` não é lida (350d, S6); (5) **achado de documento**: os docs diziam que em kg "o peso da célula é ignorado", mas
  o código recusa o peso que não é número em qualquer unidade — mantida a regra única (célula preenchida inválida recusa), docs ajustados e
  a linha 9 do 350b trava (`24b9f838`).
- Paralelismo: 0 galhos (instrução: sem subagentes).
- Defeito que escapou: preencher na etapa seguinte. (Da 349: nenhum achado nesta etapa.)

## Próxima tarefa detalhada — Etapa 351: nº de série e nº de controle obrigatórios na ferramenta nova (linha 9 do mapa do Compras, item 4 da estimativa de 14/12)

Resposta do André (14/12/2026, caminho reversível): série e controle **obrigatórios para ferramenta nova**; as antigas ficam com **aviso**.
Estimativa: 1h30, "rota + tela".

- **Medir primeiro (Fase 0):** onde mora o cadastro da ferramenta (tela de Ferramentas? material com controle de série? módulo próprio?) e
  se a regra "cadastro é do Compras" (CLAUDE.md) muda o lugar — a pergunta original dizia "pela tela de Ferramentas". Procurar pelo nome do
  **contrato** (`numero_serie`, `numero_controle`, rota de ferramentas), não pelo nome imaginado.
- **Pontos de atenção:** "nova" = criada depois da etapa (o `POST`), as antigas só avisam (o `PUT` de uma antiga sem os campos não pode
  passar a recusar — o mesmo cuidado da RN-330.03 com o pedido antigo); unicidade dos números (decidir e registrar na letra B); importação em
  lote de ferramentas, se existir, segue a mesma regra (o molde é esta etapa: linha recusada com motivo).
- **Já pronto, não reabrir:** unidade de compra e peso (330, 339, 349, 350).
