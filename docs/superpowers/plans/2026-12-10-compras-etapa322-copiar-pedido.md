# Etapa 322 (Compras) — copiar um pedido de compra anterior

> **Status:** ✅ entregue em 10/12/2026 — código e testes `6cd265bd`. Item 15 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.15, nova). Letra B: **B129** em
> `docs/compras-novidades-por-etapa.md`.

Pedido do Compras (03/12/2026): *"Um botão cria um pedido novo a partir de um anterior, com fornecedor, itens e condições."* Segue a
próxima tarefa detalhada do plano da Etapa 321.

## Medido antes (10/12/2026)

- Não havia cópia. `GET /api/compras/pedidos/:id` (`obterPedido` → `relerPedido`) devolve cabeçalho, condições, encargos, OS e itens,
  **sem** dizer se o material ainda está ativo; `criarPedido` (`resolverItens`) recusa só material inexistente.
- As rotas `pedidos/novo` e `pedidos/editar/:id` (`App.js`) montam `<PedidoCompraForm/>` no mesmo lugar: o React Router v6 **reaproveita** a
  instância ao trocar de uma para a outra (estado preservado). Medido pela sabotagem CS1: sem `key`, o (322b) fica vermelho.
- `obterPedido` é lido pela rota `GET /:id`, pelo documento (`routes/compras.js:314`) e pelo `gerarPedidoDaCotacao`; campo novo no item é
  ignorado pelo documento.

## Desenho (B129)

- **Servidor:** `obterPedido` acrescenta `material_ativo` (0|1) a cada item — `SELECT id, COALESCE(ativo, 1)` de
  `materiais_almoxarifado` pelos ids; material que não existe mais = 0. Aditivo.
- **Tela:** `copiaDoPedido.js` — `pedidoParaCopia(p)` devolve `{ dados, avisos }` no formato do rascunho da 321 (material inativo e OS
  digitada antiga do cabeçalho já saem com aviso); `PedidoCompraForm.js` — `copiarId` (`?copiar=<dígitos>`, só no pedido novo), `GET` da
  origem, espera `fornecedoresProntos` e `osProntas`, aplica por `aplicarNoFormulario` (fornecedor inativo e OS fechada saem com aviso),
  faixa `aviso-copia`, `carregando-copia`, link **Copiar pedido** (`btn-copiar-pedido`) no pedido aberto; `Compras.js` — ícone
  **Copiar** (`btn-copiar-pedido-<id>`) na linha; `App.js` — `key="novo"`/`key="editar"` nas duas rotas.
- **Cópia × rascunho:** no `?copiar=` a faixa do rascunho não aparece e nada é gravado enquanto a origem não chegou; aplicada, a cópia
  passa a ser o rascunho (substitui o anterior).
- **Escolhido:** cópia na tela, gravação só no **Salvar pedido** (o `POST` normal; histórico *Pedido criado*); o pedido cancelado e o já
  recebido também podem ser copiados.
- **Descartado:** rota `POST /:id/copiar` que gravasse direto (pedido sem conferência e número gasto se desistir); copiar datas, status,
  cancelamento, cotação/solicitação, recebido e código do fornecedor do item; copiar a OS digitada antiga (recusada desde a 311); oferecer o
  rascunho na cópia; cópia de vários pedidos de uma vez.

## Regras

- **RN-322.01 (onde):** ícone **Copiar** em cada linha da aba Pedidos e **Copiar pedido** no formulário do pedido aberto (junto da
  Prévia), os dois para `/compras/pedidos/novo?copiar=<id>`. A tela nova é a de *Novo pedido de compra*, sem nada do pedido editado.
- **RN-322.02 (o que vem):** fornecedor, OS do pedido, observações, as 9 condições, frete/desconto/ICMS ST (0 = vazio), IPI dos itens (o
  mais usado) e os itens (material, quantidade, valor, IPI, NCM, peso, observação, OS do item). A faixa diz *"Cópia do pedido ⟨número⟩:
  confira e clique em Salvar pedido — nada foi gravado ainda. Não foram copiados o número, as datas, o status e o que já foi
  recebido."*; enquanto a origem carrega, *"Copiando o pedido…"*; origem que não carrega → *"Não foi possível carregar o pedido a
  copiar."* (ou a recusa do servidor) e o pedido novo vazio.
- **RN-322.03 (o que fica de fora, com aviso):** fornecedor inativo ou fora da lista; OS do pedido que não está mais aberta; OS de item que
  não está mais aberta; OS digitada antiga (*"A OS digitada (antiga) ⟨texto⟩ não foi copiada — escolha uma OS cadastrada ou Estoque (sem
  OS)."*). A reposição espera as listas de fornecedor e de OS.
- **RN-322.04 (material inativo):** `GET /api/compras/pedidos/:id` → `itens[].material_ativo` (1 ativo ou legado sem marca; 0 desativado ou
  apagado); a cópia deixa esses itens de fora com *"Materiais inativos que não foram copiados: ⟨códigos⟩."*
- **RN-322.05 (o que não vem):** número, data do pedido (hoje), previsão de entrega (vazia), status (*Pendente*), cancelamento, cotação,
  solicitação, quantidades recebidas, código do fornecedor do item.
- **RN-322.06 (gravação e rascunho):** nada é gravado até **Salvar pedido** (`POST`, número novo, histórico *Pedido criado*; a origem não
  muda). No `?copiar=` o rascunho guardado não é oferecido nem apagado antes de a cópia chegar; depois, a cópia é o rascunho.

## Tasks

- [x] `material_ativo` em `obterPedido` — `6cd265bd`.
- [x] `copiaDoPedido.js`, cópia no formulário, ícone na lista, link no formulário, `key` nas rotas — `6cd265bd`.
- [x] Testes: `server/tests/api/comprasPedidoCopiar.api.test.js` (322a a 322c); `PedidoCompraForm.test.js` (322a) a (322g) — `6cd265bd`.
- [x] Documentação: novidades (seção 322, B129, topo), manual 14b.1 (botão) e 14b.2 (parágrafo *Copiar um pedido anterior*), specs
  (feature: status, linha Duplicação, RN-PC.15; mapa: linha 25 → itens 16 a 19, linha 37 nova).

## Verificação (10/12/2026, medida; suítes completas não rodadas — máquina com pouca memória)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasPedidoCopiar.api.test.js` | 3/3 |
| Todos os `tests/api/*.api.test.js` que citam `/api/compras/pedidos`, `obterPedido`, `gerar-pedido` ou `pedidoCompraService` (70 arquivos, em laço, com o `material_ativo`) | 70 com saída 0 |
| Jest `PedidoCompraForm.test.js` + `Compras.test.js` (com o (322g)) | 2 suítes, 145/145 (113 do formulário) |
| Jest `--maxWorkers=2 --testPathPattern="PedidoCompraForm\|HistoricoDoPedido\|NovoMaterial\|NovaOs\|Compras.test\|Compras.fornecedores\|compras/\|datasDasOsEDasTarefasNoDiaLocal\|baixarDocumentoPedido\|App"` | 21 suítes, 378/378 (antes do (322g)) |
| `CI=true npx react-scripts build` | compilou |

Sem schema novo: `coordenadaGuardadaMigracao` não se aplica.

### Controle positivo (sabotagem; cópias do servidor e do cliente em pastas separadas, restauro por cópia, md5 conferido)

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: `material_ativo` sempre 1 | (322a) (322b) do servidor |
| SS2: sem o `COALESCE` (legado sem marca vira 0) | (322a) do servidor |
| CS1: rotas sem `key` | (322b) |
| CS2: o ícone da lista sem o `?copiar=` | (322a) |
| CS3: a previsão de entrega copiada | (322a) (322b) |
| CS4: a data do pedido copiada | (322a) (322b) |
| CS5: material inativo copiado | (322d) |
| CS6: sem o aviso da OS digitada antiga | (322d) |
| CS7: a cópia oferece o rascunho | (322e) |
| CS8: grava o rascunho antes de a origem chegar | (322e) |
| CS9: aplica a cópia sem esperar as listas | (322g) |
| CS10: o link do formulário sem o `?copiar=` | (322b) |
| CS11: origem que falha deixa *Copiando o pedido…* | (322f) |

A CS9 ficou **verde** na primeira rodada: no mock, a origem e as listas chegavam no mesmo ciclo, e nenhum cenário media a ordem. Acrescentado
o (322g) (lista de fornecedores atrasada de propósito); com ele, vermelho.

md5 depois do restauro (iguais aos de antes): `PedidoCompraForm.js` `a77307904c0b6f0b9fda0d1fecf86f90`, `copiaDoPedido.js`
`11f940670afe9041fe5ac1caded982d1`, `Compras.js` `70d4ae09ba4398a0e1ff4962adc4aa8b`, `App.js` `643cbd880aabfc24d6a139875989df67`,
`pedidoCompraService.js` `bb3cb491f612a0f274c21c87fc4a5510`.

### Limites conhecidos

- A cópia substitui o rascunho guardado do usuário (um rascunho por usuário, RN-321).
- Copiar e abrir **Novo Pedido** em seguida (sem `?copiar=`) na mesma tela: a rota é a mesma e o formulário continua com a cópia (como já
  acontecia com o pedido da Reposição).
- O `criarPedido` continua aceitando material inativo vindo por fora da tela.

## Próxima tarefa detalhada — item 16 da estimativa: IPI sugerido pelo cadastro do material (1h15)

Pedido do Compras (03/12): *"O material ganha o IPI no cadastro, e o pedido já sugere essa alíquota, que continua podendo ser trocada."*

- **Hoje (medido 10/12):** `materiais_almoxarifado` tem `ncm` e `peso_unitario` mas **não** tem coluna de IPI (`server/services/almoxarifado/
  schema.js` ~526 no `CREATE`; as colunas acrescentadas por `ALTER` ficam mais abaixo, ~1346). As fichas de IPI do pedido são fixas
  `[0, 3.25, 5, 6.5, 10, 15]` (`server/services/compras/opcoesPedido.js:80`, `IPI_SUGERIDO`). Incluir item usa o IPI do pedido
  (`ipiPadrao` em `adicionarMaterial`, `PedidoCompraForm.js` — e o mesmo em `aoSalvarMaterial` e na pré-carga da Reposição). O formulário do
  material é `client/src/components/almoxarifado/MaterialAlmoxarifadoForm.js` (seção *Dados Técnicos* ~939; o NCM mora lá, ~983); o
  cadastro grava por `/api/compras/materiais/cadastro` com `MaterialSchema` (rotas registradas em `routes/almoxarifado.js`).
- **Desenho proposto:** coluna `materiais_almoxarifado.ipi_percentual REAL` (NULL = sem IPI no cadastro), `ALTER` **dentro do callback do
  `CREATE`** (padrão de primeiro boot) e rodar `node tests/api/coordenadaGuardadaMigracao.api.test.js`; campo **IPI (%)** em *Dados
  Técnicos* ao lado do NCM, aceito pelo `MaterialSchema` (0 a 100, vazio = NULL) e também na janela **+ Novo material** do pedido;
  `GET /api/compras/materiais` devolve `ipi_percentual`; o item novo nasce com o IPI do material quando ele tem, senão com o IPI do pedido;
  continua trocável em *detalhes*. A cópia (322) e o rascunho (321) não mudam: levam o IPI que o item tinha.
- **Pontos de atenção:** o item com IPI diferente do pedido aparece marcado (`pedido-form-ipi-diverge`) — esperado; `aplicarIpiPadrao`
  (clicar numa ficha do IPI do pedido) sobrescreve TODOS os itens, inclusive os que vieram do cadastro — decidir e documentar (sugestão:
  manter, é um gesto explícito); a importação por planilha e a cotação → pedido usam o IPI da planilha/cotação (não mexer); o almoxarifado
  só consulta o campo (regra "cadastro é do Compras").
- **Testes:** servidor — gravar/ler `ipi_percentual` pela porta do Compras (vazio = NULL; fora de 0–100 = 400 com a literal);
  `GET /compras/materiais` com o campo; cliente — campo no formulário do material, item novo nasce com o IPI do material e o sem IPI com o
  do pedido; controle positivo.
