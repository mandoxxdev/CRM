# Etapa 323 (Compras) — IPI sugerido pelo cadastro do material

> **Status:** ✅ entregue em 10/12/2026 — código e testes `6f8b377e`. Item 16 da estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (1h15).
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.16, nova). Letra B: **B130** em
> `docs/compras-novidades-por-etapa.md`; pergunta **D-323**.

Pedido do Compras (03/12/2026): *"O material ganha o IPI no cadastro, e o pedido já sugere essa alíquota, que continua podendo ser
trocada."* (tabela do cliente: *"IPI — Sugerir alíquota do cadastro fiscal, com ajuste autorizado. Prioridade média"*). Segue a próxima
tarefa detalhada do plano da Etapa 322.

## Medido antes (10/12/2026)

- `materiais_almoxarifado` tinha `ncm` (no `CREATE`, `schema.js` ~526) e `peso_unitario` (lista `materialCols`, ~1346), **sem** IPI.
- As fichas do pedido são fixas `[0, 3.25, 5, 6.5, 10, 15]` (`opcoesPedido.js:80`). O item novo nascia com `ipiPadrao` em
  `adicionarMaterial` (`PedidoCompraForm.js`), usado também por `aoSalvarMaterial` (+ Novo material); a pré-carga da Reposição nascia com
  `ipi_percentual: 0` (o padrão de `novaLinha`).
- O cadastro grava por `POST/PUT /api/compras/materiais/cadastro` com `MaterialSchema`/`MaterialUpdateSchema`
  (`services/almoxarifado/schemas.js`); a porta do Almoxarifado já recusa: `PUT` 403 (`recusarCadastroNoAlmoxarifado`) e `POST` só no
  formato da sobra/remessa (`restringirCriacaoNoAlmoxarifado`, qualquer campo fora da lista → 403).
- `numFromForm` trata `''` como **ausente** (preserva no `PUT`) e `null` como limpar — o formulário tem de mandar `null` para apagar.
- A cotação (`CotacaoForm.js`) **não** tem IPI por item: nada a sugerir lá.

## Desenho (B130)

- **Servidor:** `safeAlter` `materiais_almoxarifado.ipi_percentual REAL` (junto do `cadastro_a_completar`); `MaterialShape.ipi_percentual`
  = `numFromForm(number 0..100, 2 casas)` com a literal `IPI_DO_MATERIAL_INVALIDO`; `createMaterial` grava; `MATERIAL_UPDATE_COLUMNS` e
  `CAMPOS_LIDOS` (rótulo *IPI*, tipo `numero`) ganham a coluna; `buscarMateriais` devolve `ipi_percentual`.
- **Tela do material:** campo **IPI (%)** (`material-ipi`) em *Dados Técnicos*, depois do **NCM**; vazio → `null`; `CAMPOS_LIDOS` do
  cliente ganha `ipi_percentual` (no fim, como o CA). A consulta do Almoxarifado o mostra desabilitado (o `fieldset` inteiro).
- **Janela + Novo material:** **IPI (%, opcional)** (`novo-material-ipi`), mesma régua no cliente (`LITERAL_IPI_INVALIDO`, com ponto
  final); `materialParaOPedido` devolve `ipi_percentual`.
- **Pedido:** `ipiDoCadastro(material)` (null se vazio/não número); o item novo leva `ipi_percentual = ipiDoCadastro ?? ipiPadrao` e
  `ipi_cadastro` (só da tela: não vai ao `POST`/`PUT` — o payload monta os campos um a um — nem ao rascunho); a pré-carga da Reposição
  aplica o IPI do material achado. A linha mostra `<small> do cadastro</small>` (`ipi-do-cadastro-<id>`) enquanto
  `ipi_percentual === ipi_cadastro`.
- **Escolhido:** a ficha **IPI dos itens** continua sobrescrevendo **todos** os itens (gesto explícito, "vale para todos"); sem trava de
  perfil para trocar o IPI do item (D-323).
- **Descartado:** travar a troca a um perfil; poupar os itens do cadastro no clique da ficha; atualizar pedidos abertos quando o cadastro
  muda; sugerir na importação por planilha e na cotação → pedido (trazem o IPI delas).

## Regras

- **RN-323.01 (cadastro):** `materiais_almoxarifado.ipi_percentual` (NULL = sem IPI; 0 = isento). Grava só pela porta do Compras
  (`POST`/`PUT /api/compras/materiais/cadastro`); a do Almoxarifado responde 403 e não muda nada; a consulta lê. `''` no `PUT` preserva,
  `null` limpa. O `PUT` com `campos_lidos.ipi_percentual` diferente do gravado → 409 nomeando *"IPI"*.
- **RN-323.02 (validação):** 0 a 100 com até 2 casas; fora disso (ou texto) → 400 *"Dados inválidos — ipi_percentual: IPI deve estar entre 0
  e 100, com até 2 casas decimais"*, nada gravado. A janela + Novo material recusa antes, com *"IPI deve estar entre 0 e 100, com até 2 casas
  decimais."*.
- **RN-323.03 (sugestão):** `GET /api/compras/materiais` devolve `ipi_percentual`; o item novo (busca, + Novo material, Reposição) nasce
  com ele; sem ele, com o **IPI dos itens**. A linha mostra *do cadastro* enquanto o item estiver com o IPI do cadastro; continua trocável
  em *detalhes*.
- **RN-323.04 (ficha do pedido):** clicar numa ficha de **IPI dos itens** troca todos os itens, inclusive os do cadastro.
- **RN-323.05 (cópia e rascunho):** levam o IPI que o item tinha; não consultam o cadastro.

## Tasks

- [x] Coluna, schema, serviço, colunas do `PUT`, `campos_lidos`, busca — `6f8b377e`.
- [x] Campo no formulário do material e na janela + Novo material; sugestão no pedido (busca, janela, Reposição) e a marca *do
  cadastro* — `6f8b377e`.
- [x] Testes: `server/tests/api/comprasIpiDoMaterial.api.test.js` (323a a 323e); `PedidoCompraForm.test.js` (323a) a (323f);
  `MaterialAlmoxarifadoForm.test.js` (323g), (323g2), (323h), (323i) e o contrato do RN-08 com 40 chaves — `6f8b377e`.

## Verificação (resultados reais)

| Comando | Resultado |
|---|---|
| `node tests/api/comprasIpiDoMaterial.api.test.js` | 5 passed, 0 failed |
| `node tests/api/coordenadaGuardadaMigracao.api.test.js` | 6 passed, 0 failed |
| Primeiro boot (`CRM_DATA_DIR` vazio, `node index.js`) | `ipi_percentual REAL` no `PRAGMA`; no log só os 2 avisos de `materiais_escritorio` que já existiam sem a etapa (medido com `git stash`); segundo boot: nenhum aviso |
| `materialCamposLidos` / `materialCamposLidosFase5` / `camposLidosIntegracao` | 38/38, 43/43, 3/3 |
| `comprasCadastroMaterial` / `comprasMaterialSemEstoque` / `buscaSemCaixaNasBuscasRestantes` / `comprasEtapa192Integracao` / `comprasPedidoOsTexto` | 12/12, 6/6, 9/9, 5/5, 13/13 |
| Jest `--maxWorkers=2 --testPathPattern="compras/\|almoxarifado/MaterialAlmoxarifadoForm\|almoxarifado/MaterialForm\|Compras.test\|MateriaisAlmox"` | 23 suítes, 484/484 |
| `CI=true npx react-scripts build` | compilou |

### Controle positivo (sabotagem; cópias do servidor e do cliente em pastas separadas, restauro por cópia, md5 conferido)

Os testes passaram de primeira; cada regra foi sabotada para provar que o cenário sabe falhar.

| Sabotagem | Ficou vermelho |
|---|---|
| SS1: sem o `max(100)` | (323b) |
| SS2: sem a régua das 2 casas | (323b) |
| SS3: `createMaterial` grava sempre NULL | (323a) (323b) (323c) (323d) |
| SS4: `ipi_percentual` fora das colunas do `PUT` | (323a) (323e) |
| SS5: a busca sem `ipi_percentual` | (323d) |
| SS6: o IPI fora do `campos_lidos` | (323e) |
| SS7: sem o `ALTER` | (323a) a (323e) |
| CS1: o item novo sempre com o IPI do pedido | (323a) (323b) (323d) |
| CS2: o 0 do cadastro tratado como "sem IPI" | (323a) |
| CS3: *do cadastro* mesmo depois de trocar o IPI | (323b) (323c) |
| CS4: a ficha do pedido poupa os itens do cadastro | (323c) |
| CS5: a janela + Novo material não devolve o IPI | (323d) |
| CS6: a janela não para no IPI inválido | (323d) |
| CS7: a pré-carga da Reposição sem o IPI | (323e) |
| CS8: o formulário do material manda `''` em vez de `null` | (323g2) (323h) |
| CS9: o formulário não carrega o IPI gravado | (323h) (323i) |
| CS10: `CAMPOS_LIDOS` do cliente sem o IPI | RN-08 (Etapa 125): a lista do contrato e as 40 chaves |

md5 depois do restauro (iguais aos de antes): `schemas.js` `248ec46a4e6942eb9231c7365b442dd2`, `materialService.js`
`c81244253d28f376962506cd820c095c`, `routes/almoxarifado.js` `2b1928e77dd4aa7910c8a4779f917040`, `camposLidos.js`
`d3707595a5798c7a70ecc97e184ffbc8`, `pedidoCompraService.js` `28b0e982882bc239aaee9aec4de0473e`, `schema.js`
`1c74a9c8922f149186a64cb945a229dd`, `PedidoCompraForm.js` `0faaffb5f05e08535daace722ff985b3`, `NovoMaterialModal.js`
`d1ce2193ebbcb88690b9e06941231db0`, `MaterialAlmoxarifadoForm.js` `c812a817f2b33a89f4101ccc8fe41adb`.

### Limites conhecidos

- Quem pode trocar o IPI sugerido: qualquer comprador que edita o pedido (D-323).
- O pedido aberto para **editar** não mostra *do cadastro* (a marca é só do item incluído nesta tela; o pedido grava só o IPI).
- O `Peso Unitário` do mesmo formulário ainda manda `''` ao apagar (o `PUT` preserva o peso antigo) — não mexido nesta etapa; o IPI manda
  `null`.

## Próxima tarefa detalhada — itens 17 e 18 da estimativa: um item dividido entre várias OS, departamento ou estoque geral (2h + 2h)

> **Executada (item 17) na Etapa 324** (`docs/superpowers/plans/2026-12-10-compras-etapa324-item-dividido-entre-destinos.md`), com duas
> correções a este texto: o departamento é `setores_requisicao_almoxarifado` (não `setores_almoxarifado`, que são áreas físicas) e o
> impresso **não** lista os destinos (o fornecedor vê um item só, pelo pedido de 03/12).

Pedido do Compras (03/12): *"Rateio de item por destino"* — um item do pedido dividido entre várias OS, um departamento ou o estoque geral
(item 17: no pedido e no impresso; item 18: no recebimento).

- **Hoje (medido 10/12):** o item tem **uma** OS só, como justificativa (`itens_pedido_compra.os_texto`, Etapas 193/312 — não reserva). Quem
  reserva é a OS do **cabeçalho** (manual 14b.2b: *"Para a reserva, um pedido é de uma OS ou é de estoque"*); o recebimento resolve a OS
  efetiva por `reservaDaOs.osDoRecebimento` (`receiptService.js` ~368-418) e lê as linhas por `carregarItensPedidoCompra`
  (`receiptService.js` ~225, `SELECT ipc.* FROM itens_pedido_compra`) — cada linha vira uma linha do recebimento com `pedido_item_id`
  (~517, ~627-652). Recebimento contra pedido: manual 14.1c (parcial, saldo, excedente).
- **"Departamento":** candidatos são os setores do almoxarifado (`setores_almoxarifado`, `schema.js` ~1471: `nome`, `codigo_prefixo`,
  `tipo`), como a decisão da spec já anotou (*"os destinos 'departamento' serão os setores já cadastrados"*).
- **Desenho proposto (17):** tabela filha `itens_pedido_compra_destinos` (`item_id`, `tipo` OS|SETOR|ESTOQUE, `os_id`/`setor_id`,
  `quantidade`), soma = quantidade do item (400 com a literal se não bater); tela: "Dividir" em *detalhes* do item, linhas de destino com
  quantidade; o impresso lista os destinos embaixo do item. Item sem divisão = como hoje.
- **Pontos de atenção (18):** **mexe no recebimento** — a reserva da chegada hoje é por pedido (OS do cabeçalho); com destinos por item,
  quem recebe precisa saber quanto vai para cada OS, e a reserva por OS passaria a ser por linha (trava por material, CLAUDE.md). **Depende
  da resposta do cliente** sobre os destinos (setor = departamento? estoque geral = sem reserva?) e de como fica o parcial (a quem vai a
  primeira parte). Caminho reversível se não houver resposta: o item 17 só registra e imprime os destinos (sem efeito no estoque), e o 18
  passa a sugerir a divisão no recebimento, com a reserva só para as OS (setor e estoque geral entram livres).
- **Testes:** servidor — soma dos destinos, OS fechada recusada, edição/cópia/rascunho levando os destinos; recebimento parcial com dois
  destinos de OS (reserva certa em cada uma, sob a trava); cliente — dividir, somar, imprimir; controle positivo.
