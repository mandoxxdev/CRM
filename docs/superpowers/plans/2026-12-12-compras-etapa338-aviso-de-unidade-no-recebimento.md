# Compras — Etapa 338: o recebimento avisa quando o item foi comprado numa unidade diferente da do estoque (D-330, sem converter)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 337 (`2026-12-12-compras-etapa337-abono-do-departamento.md`), D-330 da Etapa 330
> (`2026-12-12-compras-etapa330-unidade-de-compra-e-peso.md`). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-12_aviso-de-unidade-no-recebimento.md`
> (`381b9a2d`, 1h). Letra B: **B142** (`docs/compras-novidades-por-etapa.md`) e **B1715** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 12/12/2026)

- **O `SELECT` que a rota -aux já lê.** `listarItensPedidoCompraAux` → `saldoDasLinhasDoPedido` → `carregarItensPedidoCompra`
  (`server/services/almoxarifado/receiptService.js:226`): `SELECT ipc.*, m.nome as material_nome, m.codigo as material_codigo FROM
  itens_pedido_compra ipc LEFT JOIN materiais_almoxarifado m …`. Ou seja: **`unidade_compra` e `peso_total` já chegam** (`ipc.*`, desde a
  330) e só não são devolvidos; a `unidade` devolvida hoje é a **da linha do pedido** (`ipc.unidade`, copiada do material quando o pedido
  foi criado — `resolverItens`: `material.unidade || 'UN'`), **não** a do material agora (`m.unidade` não é lida).
- **As unidades reais do cadastro.** Banco local (`server/data/database.sqlite`): `UN` 17, `PC` 9, `PAR` 1, `KG` 1 (e esse banco ainda nem
  tem a coluna `unidade_compra` — servidor de desenvolvimento antigo, não reiniciado). Listas que o sistema oferece: Almoxarifado
  `UNIDADES_MATERIAL` = UN, KG, G, L, ML, M, CM, M², M³, CX, PC, PAR, ROLO, BALDE, TAMBOR, SACO
  (`client/src/components/almoxarifado/rotasCadastroMaterial.js:94`); Compras `UNIDADES` = PC, UN, KG, G, M, M², M³, L, CX, BR, PAR, RL, JG, MIL
  (`server/services/compras/opcoesPedido.js:61`). Unidade de compra: `kg`, `pc` (rótulo pç), `m` (`services/compras/unidadeDeCompra.js`).
- **A sugestão da tela do pedido** (`PedidoCompraForm.js:175`, `unidadeDeCompraDoMaterial`, decisão 6 da 330): KG → kg; M/MT/MTS/METRO/METROS
  → m; o resto → pç. É o que o comprador vê pré-escolhido em todo item novo.
- **O preço**: a rota -aux não devolve `valor_unitario` (Etapa 42) e o teste `pedidosCompraSaldoAux` afirma isso (cenário da linha 254-260).
- **A tela** (`RecebimentosAlmoxarifado.js:751-776`) mapeia campo a campo cada linha do pedido para `form.itens`; o `POST` também monta o
  payload campo a campo (l. 857-863) — campo novo na linha **não** vaza no `POST`.

## Decisões (B142 / B1715)

1. **A régua de "unidade diferente" é por CLASSE, a mesma da sugestão da tela do pedido.** A unidade do estoque vira uma classe: `KG` → kg;
   `M`, `MT`, `MTS`, `METRO`, `METROS` → m; qualquer outra (UN, PC, PÇ, PAR, CX, L, G, M², …) → pç (sem caixa, aparada). Avisa quando a
   unidade de compra (kg/pç/m) **não** é a classe da unidade do estoque. Consequência: o item que o comprador deixou na unidade sugerida nunca
   avisa (UN comprado em pç, PC em pç, KG em kg, M em m); avisa a chapa PC comprada em kg, a barra KG comprada em pç ou m, o cabo M comprado em
   kg, o material G (grama) comprado em kg e o M² comprado em m.
   **Descartado:** (a) comparar o texto cru (`pc` × `PC`): avisaria todo UN comprado em pç, isto é, quase todo item novo — ruído que ensina a
   ignorar o aviso; (b) uma tabela de equivalências por unidade (PAR = pç? CX = pç? L = ?): é a pergunta da conversão, que depende de resposta.
   **Limite declarado:** material em L, CX, PAR etc. comprado em pç **não** avisa (mesma classe da sugestão) — se "pç" ali não for "uma unidade
   do estoque", o aviso não pega (D).
2. **A unidade do estoque é a do MATERIAL agora** (`m.unidade`), com a da linha do pedido (`ipc.unidade`) só de reserva quando o material não
   tiver unidade. É nela que o estoque conta. A `unidade` que a rota já devolvia (a da linha) **continua** igual e continua sendo a que a tela
   mostra ao lado do campo de quantidade (nenhum gesto muda). Descartado: comparar com `ipc.unidade` — é uma foto do dia do pedido.
3. **Quem decide é o servidor** (`unidade_difere` na linha), a tela só exibe: o mesmo contrato da rota ("quem filtra é ESTA função, o client
   renderiza o que vem"). Descartado: a régua no client — seriam duas definições, e o servidor é o único que vê a unidade atual do material.
4. **O aviso não bloqueia e não converte.** A quantidade sugerida, o payload do `POST` e o botão "Registrar Recebimento" continuam iguais.
5. **Linha sem unidade de compra** (pedido antigo, cotação, importação de planilha — D-330) **não** avisa. Material sem unidade nenhuma
   (nem no material, nem na linha) também não.
6. **O preço continua fora** (régua da Etapa 42). Os campos novos são só unidade e peso.
7. **Quantidade do aviso** é a **pedida** da linha (o que foi comprado), não o saldo; o peso é o `peso_total` da linha.

## Regras (RN-338.xx)

- **RN-338.01** — `GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens` devolve, por linha, `unidade_compra` (`'kg' | 'pc' | 'm'`
  ou `null`), `peso_total` (número ou `null`), `unidade_estoque` (texto: a unidade do material, senão a da linha) e `unidade_difere` (booleano).
- **RN-338.02** — `unidade_difere` = a linha tem unidade de compra **e** ela não é a classe da unidade do estoque (decisão 1).
  Cenários: PC/kg → true; KG/pc → true; KG/m → true; M/kg → true; G/kg → true; M²/m → true; UN/pc → false; PC/pc → false; KG/kg → false;
  MT/m → false; `kg` em caixa alta gravada (`KG`)/`KG` → false; sem unidade de compra → false.
- **RN-338.03** — a régua usa a unidade **atual** do material: a linha gravada com `unidade = 'PC'` cujo material passou a `KG`, comprada em
  kg, **não** avisa, e `unidade_estoque` = `KG`.
- **RN-338.04** — a rota continua sem preço: nenhuma linha traz `valor_unitario` (nem quem não tem perfil — o fallback PRODUCAO).
- **RN-338.05** — a tela mostra, na linha do pedido com `unidade_difere`, o aviso literal (abaixo); na linha sem, não mostra. Não bloqueia: o
  botão "Registrar Recebimento" continua habilitado e o `POST` leva a quantidade digitada, sem campo novo.

### Mensagem literal (congelada)

Na tela, abaixo do código e do saldo da linha do pedido (`data-testid="aviso-unidade-⟨id da linha⟩"`):

- sem peso a acrescentar (unidade de compra kg, ou peso vazio):
  `Comprado em ⟨u⟩ (⟨quantidade⟩ ⟨u⟩) — o estoque conta em ⟨UE⟩: confira a quantidade em ⟨UE⟩ antes de salvar.`
- pç ou m com peso:
  `Comprado em ⟨u⟩ (⟨quantidade⟩ ⟨u⟩, ⟨peso⟩ kg) — o estoque conta em ⟨UE⟩: confira a quantidade em ⟨UE⟩ antes de salvar.`

⟨u⟩ = `kg`, `pç` ou `m`; ⟨UE⟩ = `unidade_estoque` como gravada no cadastro (ex.: `PC`); números em pt-BR (`numeroPtBr`: vírgula decimal, até
6 casas). Exemplos: `Comprado em kg (350 kg) — o estoque conta em PC: confira a quantidade em PC antes de salvar.` /
`Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: confira a quantidade em KG antes de salvar.`

## Contrato

`GET /api/almoxarifado/recebimentos-aux/pedidos-compra/:id/itens` (só `auth` + o portão do módulo, como antes). Resposta `200 [ { id,
material_id, material_nome, material_codigo, codigo, descricao, unidade, quantidade, quantidade_recebida, saldo_pendente,
saldo_pendente_material, unidade_compra, peso_total, unidade_estoque, unidade_difere } ]` — os quatro últimos são novos; nenhum existente
muda. `404 { error: 'Pedido de compra não encontrado' }` igual. Sem `valor_unitario`.

## Tasks (todas `tronco`, um executor — rota e tela são 1 regra só; etapa de 1h)

1. `tronco` — servidor: `unidadeDeCompra.js` ganha `classeDaUnidadeDoEstoque` e `unidadeDeCompraDifereDoEstoque`; `carregarItensPedidoCompra`
   lê `m.unidade as material_unidade` (alias novo, aditivo); `listarItensPedidoCompraAux` devolve os quatro campos. Teste:
   `server/tests/api/recebimentoAvisoDeUnidade.api.test.js` (RN-338.01 a 04, pela rota, harness `testApp.js`).
2. `tronco` — tela: `RecebimentosAlmoxarifado.js` mapeia os campos e mostra o aviso. Teste: `RecebimentosAvisoUnidade.test.js` (RN-338.05,
   o aviso só na linha que difere, a metade positiva no mesmo teste, o `POST` sem campo novo).
3. Integração (cruza rota e tela? não há galho — a tela é testada contra o contrato acima; o cenário de integração do servidor entra **pela
   rota real** com um pedido criado por `POST /api/compras/pedidos` com `unidade_compra`, que é o caminho de produção, e lê a -aux).

## Revisão do plano (Fase 2)

Feita pelo próprio executor (pedido do André: sem subagentes). As quatro perguntas:
- contratos e mensagens: a rota não tem recusa nova; a literal da tela está congelada com os dois formatos;
- RN × spec: a spec (RN-PC.19, D-330) diz "recebimento não converte"; esta etapa não converte — só avisa;
- galhos: nenhum;
- **cada RN até o último gesto**: escolher o pedido → linha com aviso → digitar → "Registrar Recebimento" (`POST /recebimentos`, payload campo a
  campo, nada novo) → conferir/fiscal/processar (não leem a -aux). O aviso não entra em nenhum passo posterior; nada que o passo anterior aceitava
  passa a ser recusado. Achado da revisão: **nenhum**. Ponto anotado: o modo "Nota fiscal" (materiais avulsos) não tem linha de pedido — não avisa
  (fora do escopo, D).
