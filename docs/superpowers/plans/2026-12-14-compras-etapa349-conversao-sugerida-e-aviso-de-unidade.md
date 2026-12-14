# Compras — Etapa 349: o recebimento sugere a quantidade convertida pelo peso (D-330) e avisa par/caixa/litro comprados em pç (D-338)

> Fonte: itens 1 e 2 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-14_respostas-das-perguntas-abertas.md` (`e4bab7e8`,
> 1h30 + 30min). Respostas decididas pelo André em 14/12/2026: *"vamos responder por nós mesmos. Faça de um jeito que a gente consiga
> entregar e que, se precisar mudar, fique fácil."* Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md` (RN-PC.19, D-330,
> D-338). Planos anteriores: Etapas 330, 338 e 339. Letra B: **B144** (`docs/compras-novidades-por-etapa.md`) e **B1749**
> (`docs/almoxarifado-novidades-por-etapa.md`). Fases 0.0 e 0.5 puladas por instrução (a estimativa já existe); sem subagentes.

## Medição (Fase 0, 14/12/2026)

- **O peso unitário do material existe:** `materiais_almoxarifado.peso_unitario REAL` (`server/services/almoxarifado/schema.js:1346`,
  Etapa 2), rótulo **"Peso Unitário (kg)"** no cadastro (`MaterialAlmoxarifadoForm.js:979`), opcional. É o peso de **uma unidade do
  estoque** do material. A linha do pedido também tem `peso_unitario` (foto do material no dia do pedido, Etapa 39) e `peso_total` (330).
- **Banco local** (`server/data/database.sqlite`): materiais `UN` 17, `PC` 9, `PAR` 1, `KG` 1; só **1** tem `peso_unitario > 0`. Linhas de
  pedido: `UN`/sem unidade de compra 12, `KG`/kg 1, `PC`/kg 1, `PC`/pc 1. Listas que o sistema oferece: Almoxarifado `UNIDADES_MATERIAL` =
  UN, KG, G, L, ML, M, CM, M², M³, CX, PC, PAR, ROLO, BALDE, TAMBOR, SACO; Compras `UNIDADES` = PC, UN, KG, G, M, M², M³, L, CX, BR, PAR, RL,
  JG, MIL. Nenhuma oferece PÇ, PCS ou UND, mas o cadastro aceita texto livre.
- **A régua da 338** (`unidadeDeCompra.js`, `classeDaUnidadeDoEstoque`): KG → kg; M/MT/MTS/METRO/METROS → m; **o resto → pç** — é o "pç
  engole tudo" da D-338. A mesma função dá a unidade **sugerida** da 339 (cotação/planilha): mexer nela mudaria a sugestão.
- **O saldo do pedido no recebimento mistura unidades.** `saldoDasLinhasDoPedido` (`receiptService.js:904`) faz `quantidade −
  quantidade_recebida`; a `quantidade` está na **unidade de compra** (330) e a `quantidade_recebida` é somada pela entrada física
  (`processarNota`, `:1925`) com a quantidade **do estoque**. Desse saldo saem: a esperada gravada no `POST` (`:539`), o rateio do `POST` sem
  itens (`:517`), a barreira de excedente (`assertSaldoDoPedidoPermitido`, `:983`) e o `saldo_pendente`/`saldo_pendente_material` da -aux
  (o campo da tela nasce nele). O estorno da entrada (`estornarEntradaNoPedido`, `:2917`) subtrai a quantidade do movimento (estoque).
  **Medido pela leitura, com consequência direta:** com só a sugestão na tela, a barra estocada em KG comprada em 12 pç / 480,5 kg sugeriria
  480,5 e o `POST` responderia **400 de excedente** (480,5 > saldo 12); a chapa PC comprada em 350 kg receberia 50 e o pedido ficaria com
  saldo 300 "kg" para sempre (nunca fecha). Por isso a conversão tem de valer no saldo, não só no campo.
- **O fechamento do pedido e as listas de pendentes** (`pedidoCompraSaldoSql.js`, `fecharPedidosCompletos`, `?pendentes=1`, tela do
  Compras) comparam `quantidade` × `quantidade_recebida` **em SQL** — se a linha passar a baixar na **unidade de compra**, todos continuam
  certos sem tocar no SQL.
- **O preço da linha** (fallback do `POST`, `:650`, e do rateio, `:523`) é por **unidade de compra**; vira custo por unidade do estoque na
  entrada — também misturado hoje.

## Decisões (B144 / B1749)

1. **D-338 — a lista das unidades que contam como peça** (`UNIDADES_DE_PECA`): UN, UND, UNID, UNIDADE, UNIDADES, PC, PÇ, PCS, PÇS, PECA,
   PEÇA, PECAS, PEÇAS (sem caixa, aparadas, ponto final ignorado). Estoque na classe pç **fora** da lista (PAR, CX, L, G, ML, M², M³, CM,
   JG, BR, RL, ROLO, BALDE, TAMBOR, SACO, MIL…) comprado em **pç** passa a avisar. A classe (`classeDaUnidadeDoEstoque`) **não muda** — a
   sugestão da 339 e da tela do pedido continua pç para PAR/CX (o comprador escolhe, o recebimento avisa).
   **Descartado:** tirar PAR/CX da classe pç (mudaria a unidade sugerida na cotação e na planilha, Etapa 339, sem ninguém pedir).
2. **D-330 — a conversão é pelo PESO, numa função só** (`conversaoPeloPeso` em `services/compras/unidadeDeCompra.js`): só quando a linha
   difere (RN-338.02 + item 1); kg por unidade de compra = 1 (kg) ou `peso_total ÷ quantidade` (pç/m com peso); kg por unidade do estoque =
   1 (KG) ou o `peso_unitario` **do cadastro do material** (> 0); fator = o primeiro ÷ o segundo. Faltou um dos dois → **sem conversão**,
   só o aviso da 338. Vale para qualquer par (PC comprado em kg, KG comprado em pç/m, PAR comprado em pç com os dois pesos, PC comprado em m…).
   **Descartado:** fator gravado no cadastro (`fator_conversao_compra` existe no material sem uso — exigiria o Compras preencher outro
   campo); a foto `peso_unitario` da linha (o André disse "o peso do cadastro"; a foto também pode estar vazia).
3. **A conversão vale para o saldo que o recebimento enxerga**, não só para o campo: na linha com conversão, o saldo do recebimento é
   `saldo na unidade de compra × fator` (unidade do estoque) — é dele que saem a sugestão do campo, a esperada, a barreira de excedente e o
   rateio. A entrada física **baixa na linha do pedido** a quantidade ÷ fator (unidade de compra), e o estorno desconta do mesmo jeito: o
   pedido continua contando na unidade em que foi comprado, e o fechamento automático, as listas e a tela do Compras não mudam.
   **Descartado:** (a) só preencher o campo (o `POST` recusaria o caso KG e o pedido em kg nunca fecharia — ver a medição); (b) gravar a linha
   do pedido na unidade do estoque (mudaria o SQL do fechamento, das listas e do Compras).
4. **Arredondamento:** unidade de peça (a lista do item 1) arredonda **para cima** ao inteiro (com folga de 1e-6 contra ruído de ponto
   flutuante); as outras ficam com 6 casas. Ex.: 350 kg a 7,3 kg/PC = 47,95 → **48** PC; recebidos os 48, o pedido baixa 350,4 kg e fecha.
   **Descartado:** arredondar para o mais próximo (sobra de menos de meia peça deixava o pedido aberto com saldo 0 no recebimento).
5. **O preço** da linha convertida, quando o recebimento herda o do pedido, vira **por unidade do estoque** (preço ÷ fator): 50 PC de uma
   linha a R$ 10/kg com 7 kg/PC entram a R$ 70/PC (o total, R$ 3.500, é o mesmo). A rota -aux continua sem preço.
6. **Nada é gravado sem a pessoa ver:** a sugestão só preenche o campo (editável) e o aviso diz de onde veio a conta. O `POST` leva a
   quantidade digitada, como sempre.
7. **O fator é lido na hora** (peso do cadastro e peso/quantidade da linha atuais), no `POST`, na entrada física e no estorno. Mudar o peso do
   cadastro entre a entrada e o estorno faz o estorno descontar um pouco diferente (limite declarado, D).

## Regras (RN-349.xx)

- **RN-349.01** (D-338) — estoque fora da lista de peça comprado em pç → `unidade_difere = true`. Cenários: PAR/pç, CX/pç, L/pç → true;
  UN/pç, PC/pç, PÇ/pç, PCS/pç, UND/pç → false. O resto da RN-338.02 igual.
- **RN-349.02** — `conversaoPeloPeso`: PC + kg + 7 kg/PC → fator 1/7; KG + pç (12, 480,5 kg) → fator 40,0416…; PAR + pç (10, 5 kg) + 1 kg/PAR
  → fator 0,5; PC + kg sem peso no cadastro → null; KG + pç sem peso → null; não difere → null.
- **RN-349.03** — a rota -aux devolve `conversao` (`null` ou `{ fator, peso_do_pedido: boolean, peso_unitario: number|null }`) e, na linha
  com conversão, `saldo_pendente` e `saldo_pendente_material` na unidade do estoque (peça: arredondado para cima). `quantidade` e
  `quantidade_recebida` continuam na unidade de compra. Sem preço.
- **RN-349.04** — `POST /recebimentos` pela tela: na linha convertida a esperada gravada é o saldo convertido; 50 PC numa linha de 350 kg
  (7 kg/PC) → 201; 51 → 400 de excedente; 480,5 KG numa linha de 12 pç / 480,5 kg → 201.
- **RN-349.05** — a entrada física baixa ÷ fator na linha do pedido: 50 PC → `quantidade_recebida` 350 e o pedido vai a `recebido`; o
  estorno da entrada desconta 350 e o pedido reabre. A linha sem conversão continua somando a quantidade do estoque.
- **RN-349.06** — tela: o campo nasce na sugestão (o saldo convertido) e é editável; o aviso diz a conta (literal abaixo); sem conversão,
  o aviso da 338 sem mudança; o `POST` sem campo novo.

### Mensagem literal (congelada)

Com conversão (`data-testid="aviso-unidade-⟨id⟩"`):
`Comprado em ⟨u⟩ (⟨q⟩ ⟨u⟩[, ⟨peso⟩ kg]) — o estoque conta em ⟨UE⟩: a quantidade sugerida foi convertida pelo peso (⟨conta⟩). Confira antes de salvar.`
⟨conta⟩ = `⟨peso⟩ kg no pedido` (compra pç/m) e/ou `⟨p⟩ kg por ⟨UE⟩ no cadastro do material` (estoque fora de KG), separados por `, `.
Exemplos: `Comprado em kg (350 kg) — o estoque conta em PC: a quantidade sugerida foi convertida pelo peso (7 kg por PC no cadastro do
material). Confira antes de salvar.` / `Comprado em pç (12 pç, 480,5 kg) — o estoque conta em KG: a quantidade sugerida foi convertida pelo
peso (480,5 kg no pedido). Confira antes de salvar.`
Sem conversão: a literal da 338, igual.

## Tasks (todas `tronco`, um executor)

1. `tronco` — regra: `UNIDADES_DE_PECA`, `ehUnidadeDePeca`, `unidadeDeCompraDifereDoEstoque` com a lista, `conversaoPeloPeso`,
   `quantidadeNoEstoque`/`quantidadeNaCompra` em `unidadeDeCompra.js`.
2. `tronco` — servidor: `carregarItensPedidoCompra` lê `m.peso_unitario`; `saldoDasLinhasDoPedido` converte saldo e preço; -aux devolve
   `conversao`; entrada física e estorno dividem pelo fator. Teste `recebimentoConversaoPeloPeso.api.test.js` (RN-349.01 a 05, pela rota,
   com o ciclo inteiro até `processar` e o estorno). Ajustar `recebimentoAvisoDeUnidade` (338a/338c afirmavam o comportamento antigo).
3. `tronco` — tela: `RecebimentosAlmoxarifado.js` mapeia `conversao` e monta a conta no aviso. Teste `RecebimentosConversaoSugerida.test.js`.
4. Integração: o teste do servidor cruza `POST /compras/pedidos` → -aux → `POST /recebimentos` → processar → estorno, pelas rotas.

## Revisão do plano (Fase 2, própria)

- Contratos: a -aux ganha um campo e muda a unidade do saldo **só** na linha convertida; o `POST` não muda de forma; as recusas são as que
  já existiam (excedente), com os números na unidade do estoque.
- RN × spec: a spec dizia "recebimento não converte" (RN-PC.19, 330) — passa a converter pela resposta de 14/12; corrigir a spec dizendo.
- **Cada RN até o último gesto:** escolher o pedido → campo sugerido → `POST` (esperada = saldo convertido; barreira no convertido) →
  conferir/fiscal (comparam contagem × esperada, ambas no estoque) → processar (baixa ÷ fator; fechamento SQL na unidade de compra) →
  estorno (÷ fator; reabre). Nenhum passo recusa o que o anterior aceitou. Ponto anotado: o recebimento **já aberto** antes do deploy numa
  linha convertida tem a esperada antiga (na unidade de compra) — a conferência compararia a contagem com ela (letra C).
