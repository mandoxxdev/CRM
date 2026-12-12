# Compras — Etapa 330: unidade de compra (kg, pç, m), preço na unidade e peso total (RN-PC.19)

> Item 2 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md`.
> Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, "Respostas de 12/12/2026" (pergunta 1 e a correção da linha
> "Unidades peça + kg"). Letra B desta etapa: **B134** (`docs/compras-novidades-por-etapa.md`).

## Medição (Fase 0)

- `itens_pedido_compra` tem `unidade` (copiada do material em `resolverItens`: `material.unidade || 'UN'`), `quantidade`,
  `valor_unitario` e `peso_unitario` (opcional, nasce do material — RN-39.01). Total da linha = quantidade × preço
  (`pedidoTotais.calcularLinha`). Documento (`pedidoDocumentoHtml.js`): colunas `Qtde.`, `Un` (= `unidade`) e `Peso Un (kg)`.
- O material tem `unidade_compra`/`fator_conversao_compra`, **sem uso** no pedido.
- Quem cria pedido **sem passar pela tela**: a cotação (`gerarPedidoDaCotacao`), a importação de planilha (`importarPedidos`) e 60
  arquivos de teste de API que fazem `POST /api/compras/pedidos` sem unidade de compra nem peso.
- O recebimento do almoxarifado lê `quantidade` e `unidade` da linha (unidade do **material**).

## Decisões (B134)

1. **Coluna nova `unidade_compra`** (`kg`, `pc`, `m`; rótulo na tela e no documento: kg, pç, m), **não** reaproveitar `unidade`:
   `unidade` é a unidade do estoque que o recebimento lê; trocá-la mudaria a conferência do almoxarifado. Valor gravado `pc` (sem
   acento) — o rótulo é `pç`; o servidor aceita `pç`/`PC`/`KG`/`M` e normaliza.
2. **Coluna nova `peso_total`** (kg do item inteiro), **não** reaproveitar `peso_unitario`: a resposta fala do peso do item; o
   `peso_unitario` continua nascendo do material (RN-39.01) e continua no "detalhes" da linha.
3. **Quem é "item novo"** (pedido antigo continua como está): a linha **com** `unidade_compra` segue a regra nova; a linha **sem** ela é
   do regime antigo (unidade do material, peso opcional). O servidor **não** exige `unidade_compra` em todo `POST`/`PUT` — a cotação,
   a importação de planilha e os chamadores diretos criam pedido sem ela e quebrariam. Quem garante que o item novo nasce com unidade de
   compra é a **tela**: toda linha incluída (busca, F2, janela de material novo, Reposição, cópia e rascunho — ver 5) nasce com
   unidade de compra. Descartado: exigir no servidor em todo `POST` (quebrava cotação, importação e 60 testes) e casar linha antiga por material no
   `PUT` (a tela já distingue a linha antiga, e o servidor não tem id de linha no `PUT`).
4. **`PUT` de pedido antigo:** a linha que volta **sem** `unidade_compra` continua aceita sem peso (regra antiga); a que volta **com**
   `unidade_compra` (linha nova, ou linha antiga em que o comprador escolheu a unidade) exige peso. Na tela, a linha antiga mostra a
   unidade antiga na lista ("UN (antiga)") e o peso fica opcional até o comprador escolher kg, pç ou m.
5. **Cópia (`?copiar=`) e rascunho** levam `unidade_compra` e `peso_total` como estão; a cópia de um pedido antigo traz a linha antiga
   (sem unidade de compra) — a cópia é um pedido novo, então a linha copiada sem unidade de compra **nasce com a unidade do material
   convertida** (KG → kg, M → m, o resto → pç) e com peso vazio, o que obriga a informar o peso.
6. **Unidade inicial da linha nova:** a do material convertida (KG → kg; M/MT/METRO → m; o resto → pç). Item em kg: peso = quantidade,
   preenchido e travado na tela; o servidor grava `peso_total = quantidade` em `kg` (ignora o peso do corpo).
7. **Reaprovação (329):** trocar a unidade de compra conta como mudança de **quantidade** (a mesma quantidade em outra unidade é outra
   quantidade). Peso não faz voltar.
8. **Peso do documento:** o pedido com alguma linha em unidade de compra mostra `Peso (kg)` = `peso_total`; o pedido todo antigo
   continua com `Peso Un (kg)` = `peso_unitario` (o documento já emitido não muda ao reimprimir). Coluna `Un` = rótulo da unidade de
   compra, ou `unidade` na linha antiga.
9. **Importação de planilha e cotação** criam linhas sem unidade de compra (regime antigo). Limitação declarada (letra D).
10. **Recebimento não converte** (fora do escopo): comprado em kg e estocado em peça, o recebimento lê a quantidade como se fosse da
    unidade do estoque. Limitação declarada (letra D).

## Regras (RN-330.xx)

- **RN-330.01** — item com `unidade_compra` `pc` ou `m` sem `peso_total` > 0 → 400
  `Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item.` (códigos do material, separados por vírgula, sem repetir).
  Nada é gravado (antes de qualquer escrita, no `POST` e no `PUT`).
- **RN-330.02** — item em `kg`: `peso_total` gravado = `quantidade`, qualquer que seja o peso do corpo.
- **RN-330.03** — item sem `unidade_compra`: regra antiga (peso opcional; `peso_total` informado é gravado).
- **RN-330.04** — `GET /compras/pedidos/:id` devolve `unidade_compra` e `peso_total` por item; o documento mostra a unidade de compra e o
  peso total (decisão 8).
- **RN-330.05** — histórico: `Item X — unidade de compra` e `Item X — peso total (kg)` no de/para.
- **RN-330.06** — reaprovação: trocar a unidade de compra de um item do pedido aprovado conta como mudança de quantidade.
- **RN-330.07** — tela: coluna "Unidade de compra" (lista kg/pç/m) e "Peso total (kg)"; kg preenche e trava o peso; recusa local
  `Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item.` antes de chamar o servidor; linha antiga mostra a unidade antiga.
- **RN-330.08** — cópia e rascunho levam unidade de compra e peso.

## Contrato

`POST /api/compras/pedidos` e `PUT /api/compras/pedidos/:id` — por item, opcionais:
- `unidade_compra`: `'kg' | 'pc' | 'pç' | 'm'` (caixa livre; `''`/`null` = sem unidade de compra). Outro valor → 400
  `Dados inválidos — itens.N.unidade_compra: unidade_compra deve ser kg, pç ou m`.
- `peso_total`: número > 0 (`''`/`null` = não informado). Zero, negativo ou texto → 400
  `Dados inválidos — itens.N.peso_total: peso_total deve ser maior que zero`.
- Regra RN-330.01 → 400 `{ error: 'Itens sem peso: ⟨códigos⟩ — informe o peso total (kg) de cada item.' }`.

## Tasks

1. `tronco` — schema (`unidade_compra TEXT`, `peso_total REAL` em `itens_pedido_compra`), Zod, `unidadeDeCompra.js`, `resolverItens`,
   `inserirLinhasDoPedido`, `relerPedido`; teste `comprasPedidoUnidadeDeCompra.api.test.js`.
2. `galho` — documento, histórico, reaprovação (servidor).
3. `galho` — tela (`PedidoCompraForm.js`, `copiaDoPedido.js`, `reaprovacaoDoPedido.js` do client); testes no `PedidoCompraForm.test.js`.
4. Integração: `POST` pela rota com pç + peso → `PUT` trocando para kg num pedido aprovado → volta para aprovação, peso = quantidade,
   histórico com unidade e peso, documento com `Peso (kg)`.

## Estado (12/12/2026)

1. [x] (`3990d6a4`) `tronco` — schema (`unidade_compra TEXT`, `peso_total REAL` na lista de `safeAlter` logo depois do `CREATE` de
   `itens_pedido_compra`), Zod (`unidade_compra` normalizada, enum; `peso_total` > 0), `services/compras/unidadeDeCompra.js`
   (`aplicarUnidadeDeCompra`, chamada no fim de `resolverItens`, antes de qualquer escrita), `inserirLinhasDoPedido`, `relerPedido`.
2. [x] (`3990d6a4`) `galho` — documento (`Un` e `Peso (kg)`/`Peso Un (kg)` por pedido), histórico (`CAMPOS_ITEM` + `fotoDoPedido`),
   reaprovação (o retrato leva `unidade|quantidade`).
3. [x] (`3990d6a4`) `galho` — tela: select **Unidade de compra** (com *⟨unidade⟩ (antiga)* na linha antiga), coluna **Peso total (kg)**
   (travada em kg), aviso e recusa local `Itens sem peso: …`, payload `unidade_compra`/`peso_total`, cópia e rascunho; `reaprovacaoDoPedido.js`
   do client com a mesma chave do servidor.
4. [x] Integração: (330d → 330g → 330h → 330i/j) pela rota real — `POST` com pç/kg/m → `PUT` do aprovado trocando pç → kg volta para
   aprovação com o motivo de quantidade e o histórico de/para → mesmo pedido salvo só com outro peso não volta → documento.
5. [x] Fechamento (docs).

Divergências do previsto: nenhuma de desenho. Os 9 testes do `PedidoCompraForm.test.js` que quebraram eram de expectativa (payload
`toEqual` sem as chaves novas — (c), (e), (39e), (39f), (l) — e a pré-carga da Reposição, que manda UN → pç e passou a exigir o peso —
(l), (m), (o), (o2), (193d)); corrigidos acrescentando as chaves e digitando o peso, sem afrouxar asserção.

## Revisão do plano (Fase 2)

**Não rodada** com agente fresco (etapa de 2h, um executor). Compensação: o fluxo de cada RN foi seguido até o último gesto (salvar →
reabrir → aprovado → reaprovação → documento → recebimento) no teste de integração pela rota, e cada RN tem sabotagem própria.

## Controles positivos (sabotagem; restaurados por cópia, md5 conferido em todas)

Servidor (`comprasPedidoUnidadeDeCompra.api.test.js`) — 14 sabotagens, **14 caíram**: S1 sem recusar pç/m sem peso (330a/b/f); S2 kg sem
peso = quantidade (330d/g); S3 `INSERT` sem `unidade_compra` (330d/f/g/h/i/j); S4 `relerPedido` sem as colunas (330d/i/j); S5 retrato da
reaprovação sem a unidade (330g); S6 histórico sem *unidade de compra* (330g); S7 histórico sem *peso total* (330g); S8 documento sempre
peso unitário (330i/j); S9 coluna Un sem a unidade de compra (330i); S10 documento sempre peso total (330j); S11 Zod sem o enum (330c);
S12 Zod aceitando peso 0 (330c); S13 literal sem tirar repetidos (330b); S14 sem a chamada de `aplicarUnidadeDeCompra` (7 cenários).
Tela (`PedidoCompraForm.test.js`, bloco "Etapa 330", 5 cenários) — 9 sabotagens, **9 caíram**: C1 sem a regra de peso (330a/b/e); C2
unidade do material sempre kg (330a/e); C3 payload sem `unidade_compra` (330a/b/c); C4 peso destravado em kg (330b); C5 sem a opção
*(antiga)* (330c); C6 retrato da reaprovação sem a unidade (330d); C7 cópia ignorando a unidade gravada (330e); C8 edição ignorando a
unidade gravada (330d); C9 `copiaDoPedido.js` sem unidade e peso (330e).

## Testes rodados (medidos, 12/12/2026)

Servidor: comprasPedidoUnidadeDeCompra 10/10; comprasPedidoReaprovacao 14/14; comprasPedidoAprovacao 8/8; comprasPedidoHistorico 7/7;
comprasPedidoEditarExcluir 13/13; comprasPedidoCriar 13/13; comprasPedidoCancelar 7/7; comprasPedidoCopiar 3/3; comprasPedidoItemDividido
11/11; comprasPedidoDocumento 31/31; comprasPedidoImpresso 21/21; comprasPedidoImportar 13/13; comprasPedidoIntegracao 7/7;
comprasPedidoNumeracao 8/8; comprasPedidoOs 28/28; comprasPedidoOsPorItem 15/15; comprasPedidoOsTexto 13/13; comprasPedidosRotas 5/5;
comprasPedidoStatus 7/7; comprasPedidoStatusAutomatico 14/14; comprasPedidoSituacaoFonte 11/11; auditLabels 14/14; comprasIpiDoMaterial
5/5; pedidoReabreNoEstorno 36/36; recebimentoFechaPedidoIntegracao 2/2; integracaoComprasJornada 1/1; coordenadaGuardadaMigracao 6/6;
comprasCotacaoFkProducao 3/3.
Cliente (`--maxWorkers=2`): PedidoCompraForm 136/136; HistoricoDoPedido, CotacaoForm, FornecedorF2, UltimoPreco, Compras, PreviaPedido,
baixarDocumentoPedido, datasDasOsEDasTarefasNoDiaLocal 114/114. `npx eslint PedidoCompraForm.js`: só o erro pré-existente
`react-hooks/rules-of-hooks` de `useUsuarioId` (Etapa 321), não piorado. Suíte completa e build **não** rodados aqui (o orquestrador roda).

## Retro (4 números)

- Rodadas de correção até verde: 1 (9 testes antigos de expectativa no client; o código não mudou depois).
- Achados da revisão: 0 (revisão do plano e adversarial não rodadas; 23 sabotagens).
- Paralelismo: 0 galhos (um executor).
- Defeito que escapou: preencher na etapa seguinte. Defeito da 329 que escapou: nenhum conhecido.

## Próxima tarefa detalhada — item 3 da estimativa de 12/12: tela Compras → Departamentos (RN-PC.20)

Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, RN-PC.20 (e a pergunta 5 das "Respostas de 12/12/2026": começar com os
módulos do sistema e ter tela para setores extras, ex.: Manutenção). Estimado 1h30 (régua Etapa 213, famílias). Cadastro no **Compras**
(regra do CLAUDE.md "cadastro é do Compras").

- **Hoje:** a lista é `setores_requisicao_almoxarifado` (`id, nome UNIQUE NOT NULL, codigo, modulo_origem, tipo_setor, ativo, ordem`),
  criada e semeada por `ensureSetoresRequisicao` (`server/services/almoxarifado/sectorMaterialService.js`; seed `SETORES_MODULO_SEED`,
  14 linhas — 9 com `modulo_origem` de módulo, 5 de fábrica com `null`). Leitura no Compras: `GET /api/compras/aux/setores`
  (`server/routes/compras.js:239`, só ativos, `id, nome`, `ORDER BY ordem, nome`). Leitura no Almoxarifado: `GET
  /api/almoxarifado/setores-requisicao` (`routes/almoxarifado/extended.js:2871`) e as permissões por setor (`:id/permissoes`). **Não há
  rota de gravação** de setor.
- **A fazer:** rotas no portão do Compras (`portaCompras`, como as de famílias): `GET /api/compras/departamentos` (todos, com `ativo` e
  `modulo_origem`), `POST` (nome obrigatório, trim, único sem caixa — literal a congelar no plano, ex.: *"Já existe um departamento com
  esse nome."*), `PUT /:id` (renomear) e `PATCH /:id/ativo` (desativar/ativar). Os ligados a um módulo (`modulo_origem` não nulo) **não**
  são renomeados nem desativados (400 com literal). Tela **Compras → Departamentos** no menu do Compras (molde: `FamiliasCompras.js` +
  teste). Histórico/auditoria se o molde de famílias tiver.
- **Pontos de atenção:** (1) o **nome** é a chave de fato: `requisicoes.departamento` e `itens_pedido_compra_destinos.setor` gravam o
  NOME (texto), não o id — renomear um departamento deixaria requisições e destinos antigos com o nome velho; decidir no plano (sugestão
  reversível: renomear só departamento sem uso, ou avisar e não propagar) e registrar na letra B; (2) desativado some de
  `/api/compras/aux/setores` (o filtro `ativo = 1` já existe) mas o destino gravado com ele continua (a Etapa 324 aceita o que já estava no
  pedido — conferir `destinosDoItem.resolverDestinos`); (3) `ensureSetoresRequisicao` reaplica `tipo_setor`/`ordem` por nome a cada boot
  — um departamento extra não pode ser sobrescrito por ele; (4) permissão de material por setor (`setor_material_permitido`) é do
  Almoxarifado e fica fora.
