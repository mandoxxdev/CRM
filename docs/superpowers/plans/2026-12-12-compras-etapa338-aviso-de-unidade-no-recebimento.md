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

## Estado (12/12/2026)

1. [x] (`b7db8a77`) `tronco` — servidor: `classeDaUnidadeDoEstoque`/`unidadeDeCompraDifereDoEstoque` em `services/compras/unidadeDeCompra.js`,
   `material_unidade` em `carregarItensPedidoCompra`, `unidadesDaLinha` em `listarItensPedidoCompraAux`; teste
   `recebimentoAvisoDeUnidade.api.test.js` 6/6 (vermelho antes: 0/6, campos `undefined`).
2. [x] (`3a4e0e3b`) `tronco` — tela: `avisoDeUnidadeDaLinha` + mapeamento em `RecebimentosAlmoxarifado.js`; teste
   `RecebimentosAvisoUnidade.test.js` 2/2 (vermelho antes: 2 falhas, aviso `null`).
3. [x] Integração: o teste do servidor entra pela rota real de criação do pedido (`POST /api/compras/pedidos` com `unidade_compra`) e lê a
   -aux pela rota; a tela é testada contra o contrato congelado acima (mock só na fronteira HTTP). Não há galho para cruzar.
4. [x] Fechamento (docs) — ver o commit de fechamento.

**Divergências do plano:** nenhuma de regra. Um ajuste de teste: a fixture da tela ganhou 50 já recebidos na chapa (saldo 300) para o aviso
provar que usa a quantidade **comprada** (350) e não o saldo — sem isso a sabotagem C3 (saldo no lugar da comprada) seria invisível.

## Controles positivos (cópia + md5; restaurados por cópia, md5 conferido)

Servidor (`recebimentoAvisoDeUnidade`), md5 pós-conserto `76ec4d55…` (`unidadeDeCompra.js`) e `e116150a…` (`receiptService.js`) — 7
sabotagens, **7 caíram**: S1 régua por texto (`return u`) → 338c; S2 a unidade da linha no lugar da do material → 338e (a 1ª tentativa
sabotou só o primeiro operando do `||` e não fez efeito — md5 mudou, comportamento não; refeita com a expressão inteira); S3 nunca difere →
338a/b/d/e/f; S4 `valor_unitario` na resposta → 338f; S5 sem MT → 338c; S6 linha sem unidade de compra comparando → 338d; S7 sem peso →
338a/b.
Tela (`RecebimentosAvisoUnidade`), md5 pós-conserto `e5fe84e0…` — 7 sabotagens, **7 caíram**: C1 avisa sem `unidade_difere` → 338-a (metade
negativa); C2 sem o peso → 338-a (literal da barra); C3 saldo no lugar da comprada → 338-a (literal da chapa); C4 mapeamento sem a flag →
338-a e 338-b; C5 o payload leva `unidade_compra` → 338-b; C6 o aviso desabilita o botão → 338-b; C7 rótulo `pc` em vez de `pç` → 338-a.

## Testes medidos (12/12/2026)

- `recebimentoAvisoDeUnidade` **6/6**; `RecebimentosAvisoUnidade` **2/2**.
- Vizinhos do servidor, um a um (todos saída 0): pedidosCompraSaldoAux 8, comprasPedidoUnidadeDeCompra 10, recebimentoContraPedidoIntegracao 5,
  comprasPedidoIntegracao 7, pedidoReabreIntegracao 10. Vizinhos da tela: `Recebimentos*` 7 arquivos, 66/66.
- `npm run test:api`: **748/750 arquivos OK**; os 2 que falham são `propostaBilingueTemplate` (7 passed, 1 failed — BI-T01) e
  `propostaPdfExigeLogin` (3 passed, 1 failed), de Propostas, já falhando antes desta etapa (não tocados).
- `npm run test:almoxarifado`: **44/44**.
- Jest do client (`--maxWorkers=2`): **302/302 suítes, 3853/3853 testes**.
- Build (`CI=true`): **NÃO VERIFICADO** — o processo foi interrompido pelo Claude Code por falta de memória na máquina (não é falha do
  build; o log parou antes do fim, sem erro de compilação). Não relançado, por instrução de não reiniciar sob pressão de memória: rodar
  `cd client && CI=true npx react-scripts build` antes do deploy. O Jest completo, que compila os mesmos arquivos, passou.
  **Atualizado em 12/12/2026, depois do fechamento:** o build foi rodado de novo, sozinho na máquina, e terminou com "Compiled successfully" (HEAD `9f533cee`).
- **Não rodados:** validation/safealter/sqlite — nada do schema mudou nesta etapa (só um alias num `SELECT`).

## Retro em 4 números

- Rodadas de correção até verde: 1 (o código entrou verde contra os testes escritos antes).
- Achados da revisão própria: 0 no código. Do controle positivo: 2 sabotagens mal aplicadas (S2 sem efeito, C5 com âncora contada errado
  pelo `grep -F` multilinha) — refeitas, ambas caíram; nenhuma lacuna de asserção.
- Paralelismo: 0 galhos.
- Defeito que escapou: preencher na etapa seguinte. (Da 337: nenhum achado nesta etapa.)

## Próxima tarefa detalhada — o pedido gerado da cotação e o importado de planilha nascem com a unidade de compra (D-330, a outra metade)

Escolhida pela regra "não pare", sem trocar de módulo. O mapa do Compras (`specs/modulo-compras/README.md`, "A fazer") está todo feito, menos
a linha 9 (nº de série/controle — **esperando** a compradora dizer a tela). O que resta de maior valor é a outra metade da D-330: o pedido que
nasce da **cotação** (`gerarPedidoDaCotacao`) ou da **importação de planilha** (`importarPedidos`) tem as linhas no regime antigo (sem
`unidade_compra`, peso opcional) — o documento sai com *Peso Un (kg)* e **o aviso desta etapa não pega** nesses pedidos (linha sem unidade
de compra não avisa, RN-338.02).

- **Medido (12/12/2026):** a cotação e o pedido passam pelo mesmo `resolverItens` (`pedidoCompraService.js:776`), que chama
  `aplicarUnidadeDeCompra` (`:817`); sem `unidade_compra` no item do corpo, a linha nasce `null`. `itens_cotacao` (schema do almoxarifado)
  **não** tem `unidade_compra` nem `peso_total` (`cotacaoService.js:60` e `:108`). `importarPedidos` em `pedidoCompraService.js:1697`.
- **Caminho reversível sugerido:** a linha criada pela cotação/planilha nasce com a unidade de compra **sugerida** (a mesma classe da 338:
  KG → kg com peso = quantidade; M/MT → m; o resto → pç) e **sem** exigir o peso no servidor nesses dois caminhos (a RN-330.01 recusaria e
  quebraria a cotação e a planilha); a tela do pedido, ao abrir, já exige o peso para salvar (recusa local `Itens sem peso: …`).
  Alternativa a registrar na letra B: dar à cotação a coluna de unidade de compra e peso (maior; muda a tela da cotação e o comparativo).
- **Pontos de atenção:** (1) `aplicarUnidadeDeCompra` lança 400 para pç/m sem peso — precisa de um modo "sugerida, sem exigir" só para os dois
  chamadores, sem afrouxar o `POST`/`PUT` da tela; (2) reaprovação (329): a unidade conta como quantidade — o pedido gerado nasce sem aprovação,
  então não dispara, mas conferir; (3) documento: o pedido gerado passa a sair com *Peso (kg)* (decisão 8 da 330) e "—" no peso vazio;
  (4) testes que fazem `POST /cotacoes/:id/gerar-pedido` e `POST /pedidos/importar` com `deepStrictEqual` das linhas
  (`comprasCotacaoPedidoIntegracao`, `comprasPedidoImportar`) vão mudar de expectativa — acrescentar as chaves, sem afrouxar.
- **Já pronto, não reabrir:** a unidade de compra no pedido (330), o aviso no recebimento (338), a RN-PC.18 inteira (332 a 337).
