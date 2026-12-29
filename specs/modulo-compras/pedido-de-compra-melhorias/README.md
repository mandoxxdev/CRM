# Pedido de compra — melhorias pedidas em 03/12/2026 e formato novo do documento

> **Status:** 🟢 entregue (12/12/2026, Etapa 336 fechou a RN-PC.18, a última aberta; o que restou são limites declarados, listados no fim
> deste cabeçalho). Entregues na Etapa 310 (10/12/2026): **formato novo do documento** (RN-PC.01, `54f8dec1`) e **prévia** (RN-PC.02,
> `c52895ab`); na Etapa 311 (10/12/2026): **item 4, fim da OS digitada** (RN-PC.04 no cabeçalho, `422fd0dc`, B118); na Etapa 312 (10/12/2026):
> **item 5, OS do item só cadastrada** (RN-PC.05, `77bcd5cf`, B119); na Etapa 313 (10/12/2026): **item 6, "+ Nova OS" no pedido** (RN-PC.03,
> `88d6194c`, B120). Na Etapa 314 (10/12/2026): **item 7, origem da OS** (RN-PC.03b, `8b819133`, B121). Na Etapa 315 (10/12/2026): **item 8,
> "+ Novo material" no pedido** (RN-PC.03c, `a93f1c65`, B122). Na Etapa 316 (10/12/2026): **item 9, avisos de preço e
> quantidade** (RN-PC.09, `8bbf7a17`, B123; "destino" sem aviso, ver a RN). Na Etapa 317 (10/12/2026): **item 10, cancelamento com motivo** (RN-PC.10,
> `65650363`, B124). Na Etapa 318 (10/12/2026): **item 11, numeração só com números** (RN-PC.11 **corrigida**, `e5420329`, B125). Na Etapa 319 (10/12/2026): **item 12, histórico de alterações do
> pedido** (RN-PC.12, `257df5cd`, B126). Na Etapa 320 (10/12/2026): **item 13, aprovação só por quem aprova** (RN-PC.13, `3519425d`, B127, D-320). Na Etapa 321 (10/12/2026): **item 14, rascunho salvo sozinho** (RN-PC.14,
> `95a0a4d1`, B128). Na Etapa 322 (10/12/2026): **item 15, copiar um pedido anterior** (RN-PC.15, `6cd265bd`, B129). Na Etapa 323 (10/12/2026): **item 16, IPI sugerido pelo cadastro do
> material** (RN-PC.16, `6f8b377e`, B130, D-323). Na Etapa 324 (10/12/2026): **item 17, item dividido entre destinos — 1ª parte, no
> pedido** (RN-PC.17, `49a83eef`, B131, D-324).
> Na Etapa 329 (12/12/2026): **reaprovação do pedido aprovado que muda valor, quantidade ou fornecedor** (RN-PC.13b, `1632217b`, B133).
> Na Etapa 330 (12/12/2026): **item 19, unidade de compra (kg, pç, m) e peso total** (RN-PC.19, `3990d6a4`, B134, D-330).
> Na Etapa 331 (12/12/2026): **tela Compras → Departamentos** (RN-PC.20, `f63694f1`, B135).
> Na Etapa 332 (12/12/2026): **item 18, 1ª parte — o recebimento do item dividido** (RN-PC.18, `44ae2851`, B136).
> Na Etapa 333 (12/12/2026): **item 18, 2ª parte — a requisição do departamento usa a reserva do departamento e o ajuste da separação**
> (RN-PC.18, `c4c10b35`, B137).
> Na Etapa 334 (12/12/2026): **item 18, 3ª parte — a inspeção e a não conformidade do item dividido seguem a divisão** (RN-PC.18,
> `50024666`, B138).
> Na Etapa 335 (12/12/2026): **item 18, 4ª parte — liberar o lote bloqueado passa a reserva da OS de um destino e a do departamento à
> requisição deles** (RN-PC.18, `5383fc3e`, B139).
> Na Etapa 336 (12/12/2026): **item 18, 5ª parte — o estorno da nota depois que a requisição usou a reserva da OS ou do departamento na
> aprovação** (RN-PC.18, `bb627d0d`, B140): a reserva da aprovação nasce repartida por nota e o estorno solta a parte da nota. **A RN-PC.18
> fechou (🟢).** Restam limites declarados, não pendências da RN: as reservas de aprovação feitas antes da 336 sem a marca (B140 (7)); a redistribuição
> da OS encerrada sem seguir a divisão (B138 (5)); a separação física (pergunta 2 sem resposta).
> Na Etapa 337 (12/12/2026): **o abono do departamento na chegada e no *Ajustar*** (RN-PC.18, limite B139 (4), `5533cb6c`, B141): medido
> pela rota antes do conserto (o defeito, deduzido pela leitura no plano da 336, se reproduziu) e corrigido. Esta linha dizia, até a 337,
> que restava "a chegada e o *Ajustar* sem o abono do departamento quando outro lote do material está bloqueado (B139 (4) — próxima etapa)".
> Na Etapa 338 (12/12/2026): **o recebimento avisa a unidade de compra diferente da do estoque** (RN-PC.19, metade "recebimento" da D-330,
> sem converter; `b7db8a77` rota, `3a4e0e3b` tela; B142, D-338). A conversão continua na D-330.
> Na Etapa 339 (12/12/2026): **o pedido gerado da cotação e o importado de planilha nascem com a unidade de compra sugerida** (RN-PC.19,
> a outra metade da D-330; `f00378a6`; B143): KG → kg com peso = quantidade, M/MT → m, o resto → pç; pç/m sem peso, exigido ao salvar pela tela.
> Na Etapa 349 (14/12/2026): **o recebimento converte pelo peso** (RN-PC.19, D-330 respondida pelo André; `13340f2a` servidor, `55fcede0`
> tela; B144) e **par, caixa e litro comprados em pç avisam** (D-338 respondida). Perguntas 2 e 6 respondidas: continua como está (seção
> "Respostas de 14/12/2026"). A separação física, que este cabeçalho listava como "pergunta 2 sem resposta", foi respondida: não há.
> Na Etapa 350 (14/12/2026): **a planilha de importação aceita as colunas opcionais de unidade de compra e peso** (RN-PC.19, D-339
> respondida pelo André em 14/12/2026, caminho reversível; `83356e91`; B145): preenchidas, o pedido nasce com elas, validadas como na tela
> (valor inválido ou pç/m sem peso → a linha vai para *Linhas ignoradas*); vazias, a 339. A cotação não mudou.
> Antes (até a 335) esta linha dizia: "Falta (RN-PC.18 continua 🟡): o estorno da nota depois da conversão na aprovação (limite, B137)". A pergunta foi respondida em 12/12/2026 (seção "Respostas de 12/12/2026"); a reaprovação (RN-PC.13b) foi feita na Etapa 329, a unidade de compra (RN-PC.19) na 330 e a tela de departamentos (RN-PC.20) na 331. Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-10_pedido-de-compra-e-anexos-do-material.md` (itens 1, 2 e 4 a 19).
> Fonte: `pedido-2026-12-10/GMP_Solicitacao_Melhorias_Compras.pdf` (7 pedidos, 10 sugestões, fluxo e rateio) e
> `pedido-2026-12-10/formato_criacao_produtos.jpeg` (proposta Tecnopar usada como modelo, com o texto: *"Não precisamos do campo ICMS.
> Campo entrega pode deixar no geral, o campo peso pode deixar, mas não precisa ser obrigatório"*).

## O sistema hoje × o pedido (medido em 10/12/2026)

| Pedido | Hoje (onde) | Falta |
|---|---|---|
| Formato Tecnopar, A4 deitada | Documento em A4 em pé (`server/services/compras/pedidoDocumentoHtml.js:348`), PDF por Puppeteer (`index.js:491`). Colunas: It, Material, Descrição, OS, NCM, Peso, Qtde, Un, Unitário, %IPI, Total; totais com ICMS-ST | A4 deitada; número e total em destaque; coluna **Vl. IPI**; sem ICMS; entrega geral (já é: "Entregar em" no cabeçalho); peso já opcional |
| 06 Prévia | `GET /api/compras/pedidos/:id/documento` devolve o HTML (`routes/compras.js:331`) e **nenhuma tela chama**; a tela baixa o PDF direto | Botão de prévia |
| 01 "+ Nova OS" | OS criada só em Fábrica (`OSForm`) e no Comercial (a partir de proposta). `POST /api/operacional/ordens-servico` (`index.js:21048`) | **Feito — Etapa 313** (`88d6194c`): janela curta `NovaOsModal` no pedido, a OS nova escolhida no cabeçalho e nos itens. Era: janela no pedido; `OSForm` devolver o id — **o `OSForm` não foi usado** (B120) |
| 01 OS de venda/avulsa/interna | Não existe; só `proposta_id` preenchido indica venda | **Feito — Etapa 314** (`8b819133`): coluna `ordens_servico.origem` (venda, avulsa, interna), campo na Fábrica e no "+ Nova OS", coluna na lista; legado com proposta vira venda, sem proposta fica "Não informada" (B121). Era: coluna de origem |
| 02 Sem "OS digitada" | Opção "OS não cadastrada — digitar" grava `pedidos_compra.os_texto` (`PedidoCompraForm.js:1007`) | **Feito — Etapa 311** (`422fd0dc`): sem a opção no pedido novo, servidor recusa texto novo, pedido antigo mostra o texto só para leitura. Era: tirar a opção; legado só leitura |
| 03 OS por item só cadastrada | Texto livre com sugestões (`PedidoCompraForm.js:1212`), `itens_pedido_compra.os_texto` | **Feito — Etapa 312** (`77bcd5cf`): lista de OS cadastradas, padrão do cabeçalho; servidor recusa texto novo que não é OS cadastrada. Era: lista de OS cadastradas, padrão do cabeçalho |
| 03 Rateio entre destinos | Não existe | **1ª parte feita — Etapa 324** (`49a83eef`): tabela `itens_pedido_compra_destinos` (OS, departamento, estoque geral), editor em *detalhes* do item, custo por parte, soma = quantidade (B131). **Recebimento (1ª parte) feito — Etapa 332** (`44ae2851`): OS → departamento (reserva do departamento, nova) → estoque geral (B136). **Consumo e ajuste — Etapa 333** (`c4c10b35`, B137). **Inspeção e NC — Etapa 334** (`50024666`, B138). **Lote liberado — Etapa 335** (`5383fc3e`, B139). **Estorno depois da conversão na aprovação — Etapa 336** (`bb627d0d`, B140). Esta célula dizia "**Falta:** liberar o lote converter a reserva do departamento e a da OS de um destino" — feito na 335. **Falta:** nada da RN-PC.18; limites declarados B139 (4) e B140 (7) |
| 04 "+ Novo material" | Só na tela Compras → Materiais; o form (`MaterialAlmoxarifadoForm.js`) navega ao salvar e não devolve o registro | **Feito — Etapa 315** (`a93f1c65`): janela curta `NovoMaterialModal` no pedido, o material novo vira item. Era: `onSalvo`/`onCancelar` e janela — **o `MaterialAlmoxarifadoForm` não foi usado** (B122) |
| 07 Numeração | `PC-` + base36 aleatório (`numeroDoc.js:100`), `numero TEXT UNIQUE` | **Feito — Etapa 318** (`e5420329`): o pedido novo tem `numero` sequencial de 6 dígitos (contador `numeracao_sequencial`, que não volta), continuando depois dos existentes; os existentes **mantêm** o `PC-…` (B125, D-318). Era: "migrando os existentes pela ordem de criação" |
| Rascunho | Não existe | **Feito — Etapa 321** (`95a0a4d1`): o Novo Pedido fica no `localStorage` do navegador, por usuário; a volta pergunta Continuar/Descartar; salvar apaga (B128). Era: rascunho automático |
| Aprovação | Qualquer usuário do módulo põe qualquer status (`routes/compras.js:420`, sem `requirePermission`) | **Feito — Etapa 320** (`3519425d`): `aprovado`/`rejeitado` só pelo administrador do Compras ou do sistema nas três portas; select e faixa do rejeitado na tela (B127). Era: ação "aprovar pedido" e quem pode |
| Cancelamento | Status sem motivo; excluir é `DELETE` definitivo (`pedidoCompraService.js:985`) | **Feito — Etapa 317** (`65650363`): `POST /:id/cancelar` com motivo, quem e quando; as outras portas não põem `cancelado`; a lixeira saiu da tela (o `DELETE` ficou no servidor, sem botão — B124). Era: motivo/usuário/data; sem exclusão |
| Unidades peça + kg | Uma unidade por item; `unidade_compra`/`fator_conversao_compra` no material, sem uso no pedido | **Feito — Etapa 330** (`3990d6a4`): unidade de compra (kg, pç, m), quantidade e preço nela, peso total obrigatório no item novo (RN-PC.19). Era: "Segunda quantidade" — **estava errado** (ver "Respostas de 12/12/2026") |
| Entrega por item | Não existe (deliberado, `schema.js:2161`) | **Fora**: o André pediu entrega geral |
| IPI sugerido | Fichas fixas 0/3,25/5/6,5/10/15 (`opcoesPedido.js:80`); material sem IPI | **Feito — Etapa 323** (`6f8b377e`): **IPI (%)** no cadastro do material (`materiais_almoxarifado.ipi_percentual`); o item novo do pedido nasce com ele, marcado *do cadastro*, e continua trocável; sem ele, o IPI do pedido (B130). As fichas do pedido não mudaram. Era: IPI no material |
| Histórico | Só a troca manual de status vai a `auditoria_log_almoxarifado` | **Feito — Etapa 319** (`257df5cd`): criar, editar (só o que mudou) e excluir gravam trilha; `GET /api/compras/pedidos/:id/historico`; bloco **Histórico de alterações** no formulário (B126). Era: registro de criar/editar/cancelar |
| Duplicação | Não existe | **Feito — Etapa 322** (`6cd265bd`): **Copiar** na lista e no pedido aberto abre o Novo Pedido preenchido (`?copiar=`); o `GET /:id` diz `material_ativo`; nada gravado até salvar (B129). Era: copiar pedido |
| Validação | Bloqueia sem item; aviso de item sem preço; quantidade > 0 no servidor | **Feito — Etapa 316** (`8bbf7a17`): avisos que nomeiam os itens sem quantidade (recusa local) e sem preço (só aviso). Era: aviso de quantidade e destino — **destino ficou sem aviso** (B123) |

## Regras (numeradas por item da estimativa; o plano de cada etapa detalha cenários e mensagens)

- **RN-PC.01 (formato):** A4 deitada; cabeçalho com GMP, número e emissão, validade/previsão, total em caixa; blocos Fornecedor e Entrega;
  itens: #, Código (+ código do fornecedor), Descrição (+ observação e OS do item), NCM, Qtde, Un, Unitário, Total, IPI %, Vl. IPI, Peso.
  **Sem ICMS** (nem a linha ICMS-ST dos totais quando zero). Peso vazio mostra "—". Entrega: o "Entregar em" do pedido, um só.
  A coluna **Origem** do modelo não existe no cadastro: fica fora (decisão abaixo).
- **RN-PC.02 (prévia):** a prévia mostra o mesmo HTML que vira PDF; fechar volta ao formulário com tudo preenchido; pedido ainda não salvo
  pede para salvar antes (a prévia é do gravado).
- **RN-PC.04/05 (OS):** pedido novo só com OS cadastrada ou "Estoque (sem OS)"; o item herda a OS do cabeçalho e pode trocar por outra
  cadastrada; pedido antigo com texto digitado continua mostrando o texto até alguém trocar.
  - [x] **RN-PC.04 (cabeçalho) — Etapa 311, `422fd0dc`:** `POST` com `os_texto` não vazio → 400 *"A OS digitada não é mais aceita: escolha uma
    OS cadastrada ou Estoque (sem OS)."*; `PUT` aceita só o mesmo texto gravado (ou `null`/`''`, que limpa); a tela não tem mais a opção
    de digitar e mostra o texto antigo só para leitura (`OS digitada (antiga): <texto>`). Plano:
    `docs/superpowers/plans/2026-12-10-compras-etapa311-so-os-cadastrada.md`.
  - [x] **RN-PC.05 (OS do item só cadastrada) — Etapa 312, `77bcd5cf`:** o item continua guardando o número da OS (`os_texto`), e o
    servidor só aceita texto novo igual ao número de uma OS cadastrada aberta ou da OS do cabeçalho → senão 400 *"OS do item não cadastrada:
    <texto>. Escolha uma OS da lista."*; no `PUT`, texto já gravado num item do pedido passa; na importação, OS não cadastrada vira aviso e a
    linha entra sem OS. Tela: `<select>` com "—" e as OS do cabeçalho, item novo com a OS do cabeçalho, trocar o cabeçalho leva os itens que
    estavam com a anterior; texto antigo vira a opção `OS digitada (antiga): <texto>` só no item. B119. Plano:
    `docs/superpowers/plans/2026-12-10-compras-etapa312-os-do-item-cadastrada.md`.
- [x] **RN-PC.03 ("+ Nova OS") — Etapa 313, `88d6194c`:** botão **+ Nova OS** ao lado do campo OS do pedido (some no pedido já recebido) abre
  a janela `NovaOsModal` (número sugerido por `proximo-numero`, tipo, data de abertura de hoje, descrição opcional) que grava pelo
  `POST /api/operacional/ordens-servico` sem mudança no servidor; salva, a OS entra no topo da lista, fica escolhida no cabeçalho e nos itens
  que o acompanhavam, e o resto do pedido não muda; a recusa do servidor fica na janela. O "respeitando quem pode cadastrar OS" do pedido:
  quem decide é o servidor, e ele hoje deixa passar qualquer usuário logado (achado de B120, sem mudança). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa313-nova-os-no-pedido.md`.
- [x] **RN-PC.03b (origem da OS) — Etapa 314, `8b819133`:** coluna `ordens_servico.origem` (`venda` | `avulsa` | `interna`); `POST` sem
  origem grava `venda` com `proposta_id` e `avulsa` sem; `PUT` sem origem não toca; fora dos três → 400 *"Origem da OS inválida: use venda,
  avulsa ou interna."*. Legado: com proposta vira `venda` na subida; sem proposta fica `NULL` ("Não informada", sem adivinhar). Telas: campo
  Origem no `OSForm` e no `NovaOsModal` (padrão Avulsa), coluna na lista da Fábrica, `origem: 'venda'` no `OSComercialForm`. Não feito: a
  origem no rótulo do select de OS do pedido (B121, descartado nesta etapa). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa314-origem-da-os.md`.
- [x] **RN-PC.03c ("+ Novo material") — Etapa 315, `a93f1c65`:** botão **+ Novo material** ao lado de **Buscar material** (some no pedido já
  recebido e para quem `minhas-permissoes` do Compras diz `criar_material: false`; falha da consulta → aparece) abre a janela
  `NovoMaterialModal` (família raiz, código sugerido por `proximo-codigo` com `codigo_auto` enquanto for o sugerido, nome, categoria
  obrigatória, unidade, NCM, peso) que grava pelo `POST /api/compras/materiais/cadastro` sem mudança no servidor; salvo, o material entra no
  topo da busca e vira item com os padrões do **+**; o resto do pedido não muda; a recusa do servidor fica na janela. **O "Esperado" da linha
  04 da tabela acima (`onSalvo`/`onCancelar` no `MaterialAlmoxarifadoForm`) não foi seguido:** janela curta, como na 313 (B122). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa315-novo-material-no-pedido.md`.
- [x] **RN-PC.09 (avisos antes de salvar) — Etapa 316, `8bbf7a17`:** abaixo dos itens, enquanto o pedido é montado, *"Itens sem
  quantidade: ⟨códigos⟩ — a quantidade deve ser um número maior que zero."* e *"Itens sem preço: ⟨códigos⟩."*, com o campo marcado;
  quantidade vazia, zero ou negativa recusa o salvar na tela (sem chamar o servidor), preço vazio ou zero só avisa (o salvar segue, sem
  confirmação); pedido só-status sem os avisos. **"Sem destino" do pedido não foi feito, de propósito:** o item com OS *—* vai para o
  estoque e é escolha válida desde a Etapa 312 — o aviso volta com o rateio (itens 17/18). B123. Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa316-avisos-antes-de-salvar.md`.
- [x] **RN-PC.10 (cancelar) — Etapa 317, `65650363`:** cancelar exige motivo; grava usuário e data; a exclusão definitiva sai da tela.
  `POST /api/compras/pedidos/:id/cancelar` `{ motivo }` (≥ 5 caracteres sem os espaços das pontas → senão 400 *"Informe o motivo do
  cancelamento (pelo menos 5 caracteres)."*; já cancelado → 409 *"Pedido de compra ⟨número⟩ já está cancelado"*) grava `status`,
  `cancelado_motivo`, `cancelado_por`, `cancelado_por_nome`, `cancelado_em` e a trilha `STATUS_MANUAL_ALTERADO`; `POST`/`PUT`/`PATCH`
  recusam mudar para `cancelado` (*"Para cancelar, use o botão Cancelar e informe o motivo."*). Aceito com recebimento; cotação e solicitação
  continuam ligadas; o `DELETE` ficou no servidor, sem botão. Tela: **Cancelar** no lugar da lixeira, motivo na lista, faixa no formulário,
  *Cancelado* fora do select. Não feito: o motivo no documento impresso (B124). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa317-cancelamento-com-motivo.md`.
- **RN-PC.11 (número) — feito na Etapa 318 (`e5420329`), regra CORRIGIDA:** o pedido novo tem número sequencial de 6 dígitos, único
  (`000001`…; o contador `numeracao_sequencial` guarda o último entregue e não volta, nem com pedido excluído), começando depois da
  quantidade de pedidos existentes. **Esta regra dizia "os existentes recebem número pela ordem de criação; o código antigo fica guardado e
  a busca o acha" — estava errada para o que foi feito:** os existentes **não** foram renumerados (o recebimento guarda o número como
  texto e o papel já enviado ao fornecedor cita o `PC-…`); mantêm o `PC-…`, que a busca acha. Renumerá-los é a D-318 (B125). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa318-numeracao-sequencial.md`.
- **RN-PC.12 (histórico) — feito na Etapa 319 (`257df5cd`):** criar grava `CRIACAO` (número, fornecedor, itens, valor total, status);
  editar grava `EDICAO` só com o que mudou no cabeçalho (fornecedor, OS, datas, status, observações, condições, frete, desconto, ICMS ST)
  e nos itens (por material: quantidade, preço unitário, IPI, OS do item, observação, NCM; incluído; retirado), e nada quando nada mudou;
  excluir grava `EXCLUSAO` com o resumo; tudo em `auditoria_log_almoxarifado` (`pedido_compra`), depois do ato e sem derrubá-lo.
  `GET /api/compras/pedidos/:id/historico` (gate do Compras) devolve, da mais nova para a mais antiga, `{ acao, rotulo, usuario_nome,
  criado_em, mudancas: [{ campo, de, para }] }`, incluindo troca de status, cancelamento e as trilhas automáticas do recebimento. Tela:
  bloco recolhível **Histórico de alterações (n)** no formulário de edição, hora de Brasília. Sem histórico de antes da etapa (B126). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa319-historico-do-pedido.md`.
- **RN-PC.13 (aprovação) — feito na Etapa 320 (`3519425d`):** mudar o status para `aprovado` ou `rejeitado` só quem passa em
  `aprovacaoDoPedido.podeAprovarPedido` (`admin_modulos` com `compras`, superadmin ou role admin); `POST`, `PUT` e `PATCH /status` recusam
  os demais com 403 *"Só quem aprova pedidos de compra (administrador do Compras) pode aprovar ou recusar."* sem gravar nada. Reescrever o
  status gravado e sair dele passam (o rejeitado volta a `pendente` pelo comprador = "volta para correção"). Cotação, importação e o
  recebimento automático não passam pela régua. `minhas-permissoes` do Compras devolve `acoes.aprovar_pedido`; o select esconde
  *Aprovado*/*Rejeitado* de quem não aprova (menos o gravado), falhando aberto; o rejeitado abre com a faixa; o histórico rotula *Pedido
  aprovado*/*Pedido rejeitado*. Revisão final (Fase 5): `a52a84c8`. Plano: `docs/superpowers/plans/2026-12-10-compras-etapa320-aprovacao-do-pedido.md`.
  **Desde a Etapa 329 (12/12/2026):** "reescrever o status gravado passa" continua, mas o `PUT` do aprovado que muda valor, quantidade ou
  fornecedor grava `pendente` (RN-PC.13b, abaixo). Até a 328 o aprovado editado continuava aprovado em qualquer edição.
  **Desde a Etapa 384 (29/12/2026, `47d5c979`, RN-384.01):** quem criou o pedido (`pedidos_compra.criado_por`) não o aprova — 403 *"Você criou este
  pedido de compra e não pode aprová-lo. Peça a outra pessoa que aprova pedidos no Compras."* nas três portas (no `PUT`/`PATCH`, no `WHERE` do
  `UPDATE`); o administrador do sistema pode; rejeitar o próprio passa; o pedido sem `criado_por` (de antes) segue como antes. Desde `928ea256` (Segurança 1) a
  tela tira *Aprovado* do **Status** de quem criou (no novo, quem está logado; `criado_por` do `GET /:id`), com *"Você criou este pedido e não pode
  aprová-lo. Peça a outra pessoa que aprova pedidos no Compras."* (`aviso-criou-nao-aprova`); o administrador do sistema vê, e o próprio já aprovado
  mantém *Aprovado* (reescrever o gravado passa). Esta linha dizia "a tela ainda oferece *Aprovado*" até então. **O rejeitado continua prendendo a solicitação do setor** (Etapa 385, **B1923**): ele volta para correção; liberar só no
  cancelado ou excluído.
- **RN-PC.14 (rascunho) — feito na Etapa 321 (`95a0a4d1`):** só no **Novo Pedido** sem `?material=`/`?solicitacao=`, o formulário
  (fornecedor, OS, datas, observações, condições, encargos, IPI padrão, itens; **sem** o status) vai ao `localStorage` na chave
  `rascunho-pedido-compra:<id do usuário>`, 1 s depois da última mudança e no `pagehide`; formulário vazio apaga. Ao abrir com rascunho, a
  faixa *"Há um rascunho de pedido não salvo, de DD/MM às HH:MM."* pergunta **Continuar rascunho** / **Descartar rascunho** (nada volta
  sozinho, nada é gravado enquanto ela está na tela); fornecedor inativo/fora da lista e OS fechada ficam de fora com aviso. Salvar com
  sucesso e Descartar apagam; ilegível, de outra versão ou com mais de 7 dias é ignorado e apagado; armazenamento recusado = sem
  rascunho. Nada no servidor. Edição e Reposição sem rascunho (B128). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa321-rascunho-do-pedido.md`.
- **RN-PC.15 (copiar) — feito na Etapa 322 (`6cd265bd`):** ícone **Copiar** na linha da lista e **Copiar pedido** no pedido aberto levam a
  `/compras/pedidos/novo?copiar=<id>`; a tela lê a origem pelo `GET /api/compras/pedidos/:id` e preenche fornecedor, OS, observações,
  condições, encargos (0 = vazio), IPI e itens (quantidade, valor, IPI, NCM, peso, observação, OS do item). Não vêm: número, datas (hoje;
  previsão vazia), status (*Pendente*), cancelamento, cotação/solicitação, recebido, código do fornecedor do item. Fora com aviso:
  fornecedor inativo, material com `material_ativo = 0` (campo novo do `GET /:id`: `COALESCE(ativo, 1)`, apagado = 0), OS fechada (pedido e
  item), OS digitada antiga. Nada gravado até **Salvar pedido** (`POST`, *Pedido criado*); a origem não muda. No `?copiar=` o rascunho
  (RN-PC.14) não é oferecido nem apagado antes de a cópia chegar; depois a cópia é o rascunho. `App.js`: `key` nas rotas `novo` e
  `editar/:id` (B129). Plano: `docs/superpowers/plans/2026-12-10-compras-etapa322-copiar-pedido.md`.
- **RN-PC.16 (IPI do material) — feito na Etapa 323 (`6f8b377e`):** coluna `materiais_almoxarifado.ipi_percentual` (`REAL`, NULL = sem IPI
  no cadastro), campo **IPI (%)** em *Dados Técnicos* (Compras → Materiais) e na janela **+ Novo material**; 0 a 100 com até 2 casas, fora
  disso 400 *"IPI deve estar entre 0 e 100, com até 2 casas decimais"*; só a porta do Compras grava; entra no `campos_lidos`. A busca
  `GET /api/compras/materiais` devolve `ipi_percentual`; o item novo (busca, + Novo material, Reposição) nasce com ele, senão com o IPI do
  pedido; a linha mostra *do cadastro* enquanto o item estiver com ele; a ficha **IPI dos itens** continua valendo para todos. Cópia e
  rascunho levam o IPI do item. Sem trava de perfil para trocar (D-323). Plano:
  `docs/superpowers/plans/2026-12-10-compras-etapa323-ipi-do-material.md`.
- **RN-PC.17 (item dividido entre destinos, 1ª parte) — feito na Etapa 324 (`49a83eef`):** tabela filha `itens_pedido_compra_destinos`
  (`tipo` `os`/`setor`/`estoque`, `os_id` + `os_numero` foto, `setor` pelo nome, `quantidade`, `ordem`); `itens[].destinos` no `POST`/`PUT`
  (ausente ou `[]` = item como antes) e no `GET` (com o `custo` calculado = quantidade × preço do item). Soma = quantidade do item (400 *"Os
  destinos do item ⟨código⟩ somam ⟨soma⟩ e o item tem ⟨quantidade⟩: a soma dos destinos deve ser igual à quantidade do item."*); parte > 0;
  OS aberta, a do cabeçalho ou a já gravada num destino do pedido; departamento de `setores_requisicao_almoxarifado` (`GET
  /api/compras/aux/setores`) ou o já gravado; estoque geral uma vez; sem destino repetido; item dividido sem `os_texto`. Tela: **Dividir
  entre destinos** em *detalhes*, *dividido (n)* na coluna OS; recusa local com as mesmas literais; cópia e rascunho levam (OS fechada tira
  a divisão do item, com aviso); histórico *Item X — destinos*. Documento do fornecedor sem mudança. O recebimento não lê a tabela (item 18).
  Plano: `docs/superpowers/plans/2026-12-10-compras-etapa324-item-dividido-entre-destinos.md`.

## Respostas de 12/12/2026 (Compras, Sheila, e decisões do André)

As perguntas que travavam os itens 18 e 19 (e a reaprovação, D-320) foram respondidas em 12/12/2026. Fonte: mensagem do André no chat,
com as respostas da Sheila (Compras) e duas decisões dele (marcadas). As perguntas 2 (separação física na chegada) e 6 (quem aprova)
**não** foram respondidas: seguem os caminhos reversíveis abaixo.

| # | Pergunta | Resposta |
|---|---|---|
| 1 | Preço por peça ou por kg? | Há fornecedor que cobra **por peça**, mas o peso tem de ser informado mesmo assim; e há peça comprada **por metro** (quantidade e preço em metro) que também tem kg. O item guarda a **unidade de compra** (kg, peça ou metro), o **preço nessa unidade** e o **peso sempre**. |
| 2 | O Almoxarifado separa na chegada? | Sem resposta. Caminho reversível: a separação é **lógica** (reserva por destino), sem exigir separação física. |
| 3 | Chegada parcial, quem recebe primeiro? | É rara. **Decisão do André:** as OS primeiro; o Almoxarifado pode **ajustar a separação na mão**. |
| 4 | O material do departamento fica reservado? | **Sim**, reservado só para o departamento, igual ao da OS. |
| 5 | Quais departamentos? | A lista não veio. **Decisão do André:** começar com os módulos do sistema (Compras, Almoxarifado, Comercial…) e ter uma **tela para cadastrar setores extras** (ex.: Manutenção). |
| 6 | Quem aprova? | Sem resposta: continua o administrador do Compras ou do sistema (D-320). |
| 7 | Pedido aprovado alterado volta para aprovação? | **Sim**, quando muda o **valor**, a **quantidade** ou o **fornecedor**. |

**Correção desta spec:** a linha "Unidades peça + kg" da tabela acima pedia uma **segunda quantidade**. **Estava errada** diante da
resposta: não são duas quantidades livres; é uma quantidade na unidade de compra (kg, peça ou metro), o preço nessa unidade e o peso
total do item sempre informado. O "não precisa ser obrigatório" do peso (texto do modelo Tecnopar, RN-PC.01) passa a valer só para o
documento antigo: no item novo o peso é obrigatório (decisão do Compras, 12/12/2026).

## Respostas de 14/12/2026 (André — "respondido pelo André (14/12/2026), caminho reversível")

Pedido do André em 14/12/2026: *"Essas perguntas que ficaram abertas, vamos responder por nós mesmos. Faça de um jeito que a gente consiga
entregar e que, se precisar mudar, fique fácil."* Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-14_respostas-das-perguntas-abertas.md`.

| Pergunta | Resposta (respondido pelo André, 14/12/2026, caminho reversível) | Onde |
|---|---|---|
| D-330 — o recebimento converte a unidade de compra para a do estoque? | **Sim, pelo peso** (peso total do item do pedido e *Peso Unitário* do cadastro do material), como **sugestão** editável; sem peso, só o aviso. | Etapa 349 (B144) |
| D-338 — par, caixa, litro comprados em pç: "1 pç" é "1 par"? | **Não necessariamente: avisa.** Só UN, UND, UNID, UNIDADE, PC, PÇ, PCS, PEÇA (e plurais) contam como peça. | Etapa 349 (B144) |
| D-339 — colunas de unidade/peso na cotação e na planilha? | Só a **planilha** ganha as colunas, opcionais; a cotação continua com a unidade sugerida (B143). | Etapa 350 (`83356e91`, B145) — feito |
| Linha 9 do mapa — nº de série e de controle obrigatórios na ferramenta | Obrigatórios para ferramenta **nova**; as antigas ficam com aviso. | Etapa 351 (a fazer) |
| 2 — O Almoxarifado separa fisicamente na chegada? | **Não: a separação continua lógica** (reserva por destino), como está. Sem código. | só registro (B144b) |
| 6 — Quem aprova o pedido? | **O administrador do Compras** (ou do sistema), como está (régua da Etapa 320, D-320). Sem código. | só registro (B144b) |

A tabela "Respostas de 12/12/2026" acima dizia que as perguntas 2 e 6 "**não** foram respondidas" — valia até 14/12/2026.

### Regras novas

- **RN-PC.13b (reaprovação):** pedido `aprovado` que é salvo com mudança de **valor total**, **quantidade** de algum item (ou item
  incluído/removido) ou **fornecedor** volta a `pendente`, com registro no histórico (*"voltou para aprovação"*) e aviso na tela antes de
  salvar. Outras mudanças (observação, entrega, OS) não mexem na aprovação. Quem aprova continua a régua da Etapa 320.
  **Feito — Etapa 329 (`1632217b`, 12/12/2026, B133):** o servidor compara, antes de gravar, fornecedor, itens, quantidade por material e
  o valor total **recalculado** dos dois lados (centavos); grava `pendente` no mesmo `UPDATE` e a linha `PEDIDO_VOLTOU_PARA_APROVACAO`
  (*"Pedido voltou para aprovação"*, motivo *"Voltou para aprovação: mudou ⟨…⟩."*); `PUT` devolve `voltou_para_aprovacao`. Decidido além
  desta RN (B133): vale para quem aprova também; o gravado `enviado` (ou `recebido` manual) também volta; status do corpo `pendente`,
  `em_analise` ou `rejeitado` é respeitado. Tela: faixa no aprovado, aviso do que mudou antes de salvar, toast. Plano:
  `docs/superpowers/plans/2026-12-12-compras-etapa329-reaprovacao-do-pedido.md`.
- **RN-PC.18 (divisão no recebimento):** na entrada de um item dividido entre destinos, o que chega é repartido **primeiro para as OS**
  (na ordem gravada), depois **departamentos**, depois **estoque geral**. A parte da OS vira a reserva da OS (como hoje); a parte do
  **departamento** vira uma **reserva do departamento** (só uma requisição daquele departamento a consome); o estoque geral fica livre.
  O Almoxarifado pode **ajustar** a separação depois (passar quantidade reservada de um destino a outro do mesmo item). Separação física
  não é exigida (pergunta 2 sem resposta).
  - [x] **1ª parte — Etapa 332 (`44ae2851` + revisão final `a52a84c8`, 12/12/2026, B136):** na chegada da nota (sob a trava da nota), cada item dividido vai às OS
    (fila da OS, depois a reserva da OS), depois aos departamentos (fila das requisições do departamento, depois a **reserva do departamento**:
    MANUAL, `setor_destino` = nome, marca da nota, sem prazo, motivo *"Compra para o departamento ⟨nome⟩"*), depois à fila geral; cada nota
    preenche o que falta a cada destino (a parte de cada item por destino gravada na chegada; sem as estornadas — "sem as com inspeção" valeu até a 334, que passou a gravar a parte das liberações); OS fechada, departamento desativado, material de
    cliente para departamento e excedente vão ao livre; estorno solta a reserva do departamento (antes da da OS) e a recria se recusado;
    o estorno solta só a reserva dos destinos do item estornado;
    transferir → 400 *"A reserva ⟨id⟩ é do departamento ⟨nome⟩ e não pode ser transferida para outra OS ou projeto — libere-a para voltar ao
    estoque."*. Além desta RN (B136): a requisição do departamento que já esperava leva antes da reserva; a OS de um destino que encerra devolve
    à fila geral. Plano: `docs/superpowers/plans/2026-12-12-compras-etapa332-recebimento-do-item-dividido.md`.
  - [x] **2ª parte — Etapa 333 (`c4c10b35`, revisão final `6c27420b`, 12/12/2026, B137 no Compras, B1710 no Almoxarifado):** (a) a requisição do departamento
    converte a reserva do departamento na aprovação (as três portas; casa pelo nome sem caixa/acento; mais antigas primeiro; OS antes do
    departamento; o que não foi usado volta como reserva do departamento; o abono do lote impedido conta as reservas próprias); (b) o
    Almoxarifado **ajusta a separação** (`POST /api/almoxarifado/reservas/:id/ajustar-destino`, perfil novo `ajustar_separacao` =
    Administrador e Almoxarife; tela Reservas → **Ajustar**): passa quantidade da reserva da chegada (OS ou departamento) para outro destino
    da divisão do mesmo item ou para o estoque, com motivo, auditoria `AJUSTE_DESTINO` e as recusas literais do plano; a fila do destino leva
    primeiro; a parte gravada do item acompanha (estorno e nota seguinte). Além da RN (B137): Transferir recusa a reserva da OS da divisão;
    o alerta *Reserva parada* diz o departamento. Plano: `docs/superpowers/plans/2026-12-12-compras-etapa333-reserva-do-departamento.md`.
    **Não cobre** (B137): o estorno da nota depois da conversão (a reserva da requisição não leva a marca da nota — como a da OS; **feito na
    Etapa 336**, 5ª parte); cancelar a
    requisição devolve ao livre; liberar o lote não converte a reserva do departamento (**feito na Etapa 335**, 4ª parte).
  - [x] **3ª parte — Etapa 334 (`50024666`, 12/12/2026, B138 no Compras, B1711 no Almoxarifado):** a inspeção que aprova e a NC que aceita
    um item cuja linha do pedido é dividida repartem o liberado na cascata da chegada (OS → departamento → livre, o que falta a cada destino,
    contando as liberações anteriores do mesmo item), sob a trava que a liberação já segura; a parte de cada liberação fica gravada (a NC
    continua de onde a inspeção parou; a nota seguinte a conta; o estorno e o Ajustar acham as reservas). O que está em inspeção e o
    reprovado não aceito não contam; sem o desconto de retomada da chegada. Esta linha dizia "não feita (B136): liberam como hoje" até a 334.
    Plano: `docs/superpowers/plans/2026-12-12-compras-etapa334-inspecao-do-item-dividido.md`.
  - [x] **4ª parte — Etapa 335 (`5383fc3e`, 12/12/2026, B139 no Compras, B1712 no Almoxarifado):** liberar um lote bloqueado (os quatro gestos
    de Lotes e Séries) passa as reservas com a marca de uma nota do lote — da OS de cada destino (não só a do cabeçalho, Etapa 230) e do
    departamento — à requisição desse destino que esperava: todas as OS antes dos departamentos, nota a nota, o livre do lote como teto de
    todos; a sobra volta como era (mesmo destino, mesma nota); sem ninguém do destino esperando, nada é solto; a parte gravada do item não
    muda; a reserva da requisição leva a marca da nota; o resto vai à fila geral. Além da RN (B139): o departamento desativado depois continua
    casando; a fila do departamento tem o abono do lote impedido (só na liberação do lote). **O plano da 334 dizia que a reserva convertida
    na liberação do lote "perde a marca da nota" — estava errado:** ela leva a marca (quem perde é a conversão na aprovação). Esta linha
    dizia "não feita (B136; próxima etapa)" até a 335. Plano: `docs/superpowers/plans/2026-12-12-compras-etapa335-lote-liberado-do-item-dividido.md`.
  - [x] **5ª parte — Etapa 336 (`bb627d0d`, 12/12/2026, B140 no Compras, B1713 no Almoxarifado):** o estorno da nota depois da conversão na
    aprovação. A reserva que a aprovação cria ao usar a reserva da OS ou do departamento nasce **uma por nota** de origem dos pedaços
    convertidos (com a marca `recebimento_id`), e o que veio do livre numa reserva sem marca; o estorno da nota (que já soltava a reserva de
    requisição com a marca — só o necessário, só de quem não separou, recriada se recusado) passa a achá-la — pela rota, para o departamento e
    para a OS do cabeçalho (o limite vinha da 171). As três portas de aprovação respondem igual (uma entrada por item; `partes` aditivo com
    mais de uma parte); a aprovação que perde solta as partes e recria por nota; a parte que falha ao criar desfaz as criadas. Esta linha
    dizia "[ ] Estorno da nota depois da conversão — limite declarado (B137, como a da OS desde a 171)" até a 336. **Não cobre** (B140): as
    reservas de aprovação feitas antes da 336 (sem a marca — libere à mão para estornar). Plano:
    `docs/superpowers/plans/2026-12-12-compras-etapa336-estorno-apos-conversao.md`.
  - [x] **Limite da 4ª parte — Etapa 337 (`5533cb6c`, 12/12/2026, B141 no Compras, B1714 no Almoxarifado):** a fila do departamento na
    **chegada** e no ***Ajustar*** tem o abono do lote impedido que a liberação do lote já tinha (as reservas do próprio departamento, de
    todas as notas, contam como se estivessem no lote ainda bloqueado, até o bloqueado). **Medido antes:** pela rota, a nota boa depois da
    nota no lote bloqueado deixava a requisição da Pintura com 0 e a reserva da Pintura com 8; o *Ajustar* OS → Pintura respondia `fila: []`
    e criava reserva nova. Depois: 4 para a requisição nos dois. O teto da fila na chegada continua o que a nota trouxe fora de lote
    impedido (B1454 — provado com 10 de entrada avulsa no estoque: a requisição leva 2, não 4). **Não cobre:** a reserva de outro dono
    (outro departamento, OS) sobre o lote bloqueado continua contando duas vezes (o limite geral do abono). *(Entregue na Etapa 364 —
    `3ff0d0e3`, B149: a posse de outro dono cuja **nota** está num lote hoje impedido abona, somada à do próprio dono, até o impedido; medido
    vermelho antes em três cenários, `abonoDeOutroDono.api.test.js`.)* Plano:
    `docs/superpowers/plans/2026-12-12-compras-etapa337-abono-do-departamento.md`.
- **RN-PC.19 (unidade de compra):** cada item tem **unidade de compra** (`kg`, `pç` ou `m`), **quantidade** e **preço** nessa unidade, e
  **peso total (kg)** obrigatório. Total do item = quantidade × preço. O documento do fornecedor mostra a unidade de compra e o peso.
  Item comprado em kg tem peso = quantidade. Pedidos antigos continuam como estão (unidade antiga, peso opcional).
  **Feito — Etapa 330 (`3990d6a4`, 12/12/2026, B134, D-330):** colunas novas `unidade_compra` (`kg`, `pc` — rótulo pç —, `m`) e `peso_total`
  em `itens_pedido_compra` (a `unidade`, do estoque, não muda). Item em pç/m sem peso → 400 *"Itens sem peso: ⟨códigos⟩ — informe o peso
  total (kg) de cada item."* (tela e servidor); em kg o servidor grava peso = quantidade. "Pedido antigo" = a **linha** sem unidade de
  compra: continua aceita sem peso no `PUT`; a linha com unidade de compra exige. A tela dá a unidade do material a todo item novo (e à
  cópia). Documento: `Un` = kg/pç/m e `Peso (kg)` = peso total no pedido com unidade de compra; o todo antigo continua `Peso Un (kg)`.
  Histórico: *unidade de compra* e *peso total (kg)*. Reaprovação: trocar a unidade conta como quantidade. Não cobre: conversão no
  recebimento, cotação e importação de planilha (nascem no jeito antigo) — D-330. Plano:
  `docs/superpowers/plans/2026-12-12-compras-etapa330-unidade-de-compra-e-peso.md`.
  **Correção (Etapa 339):** a frase acima dizia que cotação e importação de planilha "nascem no jeito antigo" — **valia até a 339 e deixou
  de valer**: desde `f00378a6` elas nascem com a unidade de compra sugerida (ver abaixo).
  **Aviso no recebimento — Etapa 338 (12/12/2026, B142, D-338):**
  - [x] (`b7db8a77`) RN-338.01 a 04 — a rota de itens do pedido no recebimento devolve `unidade_compra`, `peso_total`, `unidade_estoque` (a
    do material agora) e `unidade_difere` (régua por classe: KG → kg; M/MT/MTS/METRO/METROS → m; o resto → pç), sem preço.
  - [x] (`3a4e0e3b`) RN-338.05 — a linha do pedido no recebimento mostra *"Comprado em kg (350 kg) — o estoque conta em PC: confira a
    quantidade em PC antes de salvar."* (pç/m com peso: *"(12 pç, 480,5 kg)"*); não bloqueia, não converte.
  - [x] **Conversão** no recebimento — feita na Etapa 349 (abaixo). Esta linha dizia "fora de propósito: depende da resposta da D-330
    (pelo peso? por fator do cadastro?)"; a resposta veio em 14/12/2026: pelo peso.
  - [x] Cotação e importação de planilha com unidade de compra — feito na Etapa 339 (abaixo). Esta linha dizia "fora: a outra metade da
    D-330, também sem resposta"; o caminho reversível foi seguido sem a resposta (B143).
  Plano: `docs/superpowers/plans/2026-12-12-compras-etapa338-aviso-de-unidade-no-recebimento.md`.
  **Cotação e planilha — Etapa 339 (12/12/2026, B143):**
  - [x] (`f00378a6`) RN-339.01/02 — o pedido gerado da cotação e o importado de planilha nascem com a unidade de compra **sugerida** pela
    unidade do material (KG → kg com peso = quantidade; M/MT/MTS/METRO/METROS → m; o resto → pç), pç/m **sem** peso e sem o 400 (isenção só
    por argumento de serviço, nunca pelo corpo).
  - [x] (`f00378a6`) RN-339.03/04 — o `POST`/`PUT` da tela continuam recusando pç/m sem peso; o pedido gerado salvo pela tela exige o peso.
  - [x] (`f00378a6`) RN-339.05/06 — reaprovação não dispara (mesma unidade + peso); documento com *Peso (kg)* e *—*; a -aux devolve a unidade
    sugerida sem aviso.
  - [ ] Unidade de compra e peso **na cotação** (colunas em `itens_cotacao`, tela e comparativo) — descartado na B143 (maior; reversível depois).
  - [x] Coluna de peso/unidade na **planilha** — feito na Etapa 350 (abaixo). Esta linha dizia "fora: não há coluna combinada (D-339)";
    a D-339 foi **respondida pelo André em 14/12/2026, pelo caminho reversível** (só a planilha, colunas opcionais).
  Plano: `docs/superpowers/plans/2026-12-12-compras-etapa339-unidade-de-compra-na-cotacao-e-planilha.md`.
  **Unidade de compra e peso na planilha — Etapa 350 (14/12/2026, B145, D-339 respondida pelo André em 14/12/2026, caminho reversível):**
  **Correção:** a RN-339.02 diz que o importado nasce "com a unidade sugerida, sem peso" — desde a 350 isso vale **só** para a linha sem as
  colunas novas (ou com a célula vazia).
  - [x] (`83356e91`) RN-350.01 — colunas opcionais, sem diferenciar maiúscula de minúscula: **unidade de compra** (`unidade de compra`,
    `unidade compra`, `unidade_compra`, `un compra`, `un. compra`, `unid compra`, `unid. compra`) e **peso** (`peso`, `peso total`,
    `peso_total`, `peso (kg)`, `peso total (kg)`, `peso kg`). Valores: kg; pç/pc/peça/peças (com ou sem acento); m/mt/metro/metros. Peso > 0
    (`12,5`, `12.5`, `1.500`, `12,5 kg`). kg: peso = quantidade (um peso válido na célula é ignorado, como na tela; inválido recusa a linha). `Unidade` (a do estoque no export) e
    `peso unitario` **não** são lidas.
  - [x] (`83356e91`) RN-350.02 a 04 — valor inválido → a **linha** vai para *Linhas ignoradas* com o motivo (`unidade de compra pç sem peso —
    informe o peso total (kg) na coluna Peso`; `unidade de compra não reconhecida: "caixa" (use kg, pç ou m)`; `peso não reconhecido: "abc"
    (informe o peso total em kg, maior que zero)`); as outras linhas do mesmo pedido entram. Precedência: código, quantidade, material,
    fornecedor, unidade, peso.
  - [x] (`83356e91`) RN-350.05 — sem as colunas (ou célula vazia): a 339; só o peso, na linha de unidade sugerida pç/m → gravado.
  - [x] (`83356e91`) RN-350.06 — o importado em kg de material em PC com *Peso Unitário* no cadastro chega convertido no recebimento (349).
  - [ ] Colunas no *Exportar Excel* da aba Pedidos — descartado (B145): o reimport de um pedido gerado/importado em pç sem peso passaria a
    ignorar linhas que hoje entram. A tela não mostra modelo nem ajuda de colunas da planilha (medido), então nada mudou no client.
  - [ ] Unidade e peso na **cotação** — continua fora (resposta da D-339).
  Plano: `docs/superpowers/plans/2026-12-14-compras-etapa350-unidade-e-peso-na-planilha.md`.
  **Conversão pelo peso e aviso de par/caixa/litro — Etapa 349 (14/12/2026, B144, D-330 e D-338 respondidas):**
  **Correção:** o RN-PC.19 acima diz "Não cobre: conversão no recebimento" e a 338 "não converte" — **valia até a 348 e deixou de valer**.
  - [x] (`13340f2a`) RN-349.01 — só UN, UND, UNID, UNIDADE(S), PC, PÇ, PCS, PÇS, PEÇA(S), PECA(S) contam como peça; PAR, CX, L e o resto da
    família pç comprados em pç avisam. A unidade sugerida (tela, cotação, planilha) não muda.
  - [x] (`13340f2a`) RN-349.02 — `conversaoPeloPeso` (uma função): kg por unidade de compra (1 em kg; peso total ÷ quantidade em pç/m) ÷ kg
    por unidade do estoque (1 em KG; *Peso Unitário* do cadastro); faltou um dos dois → sem conversão (só o aviso).
  - [x] (`13340f2a`) RN-349.03/04 — na linha com conversão, o recebimento enxerga o saldo na unidade do estoque (peça para cima ao inteiro):
    sugestão, esperada, excedente e rateio; o preço herdado vira por unidade do estoque; a -aux devolve `conversao` e continua sem preço.
  - [x] (`13340f2a`) RN-349.05 — a entrada física baixa na linha do pedido a quantidade ÷ fator (o pedido conta na unidade de compra e fecha);
    o estorno desconta igual.
  - [x] (`55fcede0`) RN-349.06 — a tela: o campo nasce no convertido, editável; o aviso diz a conta (*"a quantidade sugerida foi convertida
    pelo peso (7 kg por PC no cadastro do material)"*); sem conversão, o aviso da 338.
  - [ ] Fator lido na hora (mudar o peso do cadastro entre a entrada e o estorno muda o desconto) e recebimento aberto antes da 349 com a
    esperada antiga — limites declarados (B144), não pendências.
  Plano: `docs/superpowers/plans/2026-12-14-compras-etapa349-conversao-sugerida-e-aviso-de-unidade.md`.
- **RN-PC.20 (departamentos):** a lista de departamentos é a de `setores_requisicao_almoxarifado` (já nasce com os módulos do sistema e
  setores de fábrica). Uma tela **Compras → Departamentos** cadastra, renomeia e desativa departamentos extras; os ligados a um módulo
  não são apagados nem renomeados. Cadastro no Compras pela regra "cadastro é do Compras".
  **Feito — Etapa 331** (`f63694f1`, B135): `GET/POST /api/compras/departamentos`, `PUT /:id`, `PATCH /:id/ativo` pela porta do
  cadastro do Compras (admin do Compras ou do sistema); tela **Compras → Departamentos** (menu e Início). O que a execução decidiu além
  desta frase: os ligados a módulo também **não desativam**; os cinco de fábrica do sistema desativam mas **não renomeiam**; o do Compras só
  renomeia **se ainda não foi usado** (requisição ou destino gravam o nome); nome repetido sem caixa e sem acento; o desativado sai das
  listas e o já gravado continua; sem exclusão. Plano: `docs/superpowers/plans/2026-12-12-compras-etapa331-departamentos.md`.

## Decisões (reversíveis; vão para a letra B de `docs/compras-novidades-por-etapa.md` quando cada etapa fechar)

- **Origem do material (0 – Nacional) fora do documento:** o cadastro não tem o campo e ninguém pediu. Descartado: criar o campo só para
  a coluna.
- **Entrega por item fora**, pela frase do André ("pode deixar no geral"), contra a sugestão do documento.
- **Rateio (17/18) e peças+kg (19) por último:** mexem no recebimento do Almoxarifado e dependem de resposta (os destinos "departamento"
  serão os setores já cadastrados; o preço é por peça ou por kg). **Corrigido na Etapa 324:** "os setores já cadastrados" foi lido pelo
  plano da 323 como `setores_almoxarifado` — **estava errado**: aquela tabela são as áreas físicas do almoxarifado (Bancada, Corredor A,
  Área Externa). O departamento do destino é a lista de `setores_requisicao_almoxarifado` (a do campo Departamento da requisição); a
  confirmação está em D-324. O item 17 saiu só no pedido (o documento do fornecedor **não** lista os destinos — pedido explícito de
  03/12: "o fornecedor continua recebendo um item só"); o item 18 é o recebimento.
- **Aprovação (13):** sem a resposta de quem aprova, o caminho reversível é uma ação nova dada ao perfil de administrador do Compras.
  **Executado na Etapa 320 (B127)** sem ação nova no sentido de perfil: o Compras não tem perfis; a régua é a do cadastro de material
  (administrador do Compras ou do sistema), e as portas são as que já gravam status (sem rotas `/aprovar`/`/rejeitar`). Quem aprova
  continua pergunta (D-320). A segunda pergunta da D-320 (editar o aprovado pede nova aprovação?) foi respondida em 12/12/2026 —
  **sim**, por valor, quantidade ou fornecedor — e feita na Etapa 329 (RN-PC.13b, B133).
