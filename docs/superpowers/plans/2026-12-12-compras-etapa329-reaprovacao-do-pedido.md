# Compras — Etapa 329: pedido aprovado que muda valor, quantidade ou fornecedor volta para aprovação (RN-PC.13b)

> **Status:** concluída (12/12/2026). Código e testes `1632217b`; fechamento no commit seguinte. Item 1 da estimativa `docs/estimativas/2026-12/estimativa_2026-12-12_respostas-do-compras-pedido-de-compra.md`
> (`6a592e53`). Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, seção "Respostas de 12/12/2026", RN-PC.13b.
> Muda a decisão da Etapa 320 (B127: "editar o pedido aprovado devolvê-lo a `pendente`" estava **descartado**) por resposta do Compras
> (pergunta 7: "Sim, quando muda o valor, a quantidade ou o fornecedor").

## Medido antes (Fase 0)

- `atualizarPedido` (`server/services/compras/pedidoCompraService.js`) recusa o `PUT` de pedido com **qualquer** recebimento (linha
  recebida ou documento de recebimento vinculado — `jaTeveRecebimentoEdicao`). Pedido recebido parcial/total **nunca** chega à regra nova;
  a tela dele é "só status" (`PATCH /status`), que não mexe em valor. O recebimento não exige `aprovado` (grava `recebido` direto).
- `assertSoQuemAprova` (320) deixa reescrever o status gravado: o formulário do pedido aprovado manda `status: 'aprovado'` de volta em todo
  salvar. Por isso o servidor **não** distingue "o aprovador quer manter aprovado" de "a tela ecoou o status".
- O histórico (319) grava `EDICAO` com o de/para; a trilha `STATUS_*` do recebimento lê a coluna `fechado_automaticamente_de` (122), não a
  Auditoria — um verbo novo não interfere.
- Rascunho (321) não guarda status; cópia (322) nasce `pendente` pelo `POST`. Nenhum dos dois passa pelo `PUT`.

## Regras (RN-329.xx)

- **RN-329.01 (volta):** `PUT` de pedido cujo status **gravado** é `aprovado` (ou `enviado`/`recebido` manual — revisão do plano, abaixo) e cujo status final seria `aprovado`, `enviado` ou `recebido`
  (o status do corpo, ou o gravado se ausente) grava **`pendente`** quando muda: o **fornecedor** (`fornecedor_id`), a **quantidade** de um
  item (casado pelo material; mesma quantidade com 6 casas = igual), os **itens** (material incluído ou retirado — inclui trocar um material
  por outro) ou o **valor total** (`valor_total`, comparado em centavos: diferença < R$ 0,005 = igual). Vale para **qualquer** usuário,
  inclusive quem aprova (B133).
- **RN-329.02 (não volta):** mudar só observação, entrega, datas, condições, OS, NCM, destinos sem mudar quantidade, ou o que não muda o
  total, mantém `aprovado`. Status corpo `pendente`/`em_analise`/`rejeitado` (este só por quem aprova, 320) é respeitado: não é volta
  automática e não grava a linha nova. Pedido gravado `pendente`, `em_analise`, `rejeitado` ou `cancelado` não é afetado (o `enviado` gravado **é** — revisão do plano, item 4; a versão anterior desta linha o excluía).
- **RN-329.03 (histórico):** a volta grava na trilha do pedido a linha `PEDIDO_VOLTOU_PARA_APROVACAO` (`dados_anteriores {status:'aprovado'}`,
  `dados_novos {status:'pendente', motivo}`), rótulo **"Pedido voltou para aprovação"**, com o motivo literal
  *"Voltou para aprovação: mudou ⟨lista⟩."* — lista na ordem fornecedor, itens, quantidade, valor total, com os textos `o fornecedor`,
  `os itens (incluído ou retirado)`, `a quantidade de um item`, `o valor total`, juntados por `, ` e ` e ` no último. A `EDICAO` da 319
  continua (mostra *Status: Aprovado → Pendente* junto com o resto). A trilha é não-fatal (falha vira `warn`, o 200 segue).
  Rótulo na Auditoria do almoxarifado: grupo **"Pedido voltou para aprovação"**.
- **RN-329.04 (resposta):** o `PUT` devolve o pedido relido + `voltou_para_aprovacao: true|false`.
- **RN-329.05 (tela, antes de salvar):** pedido aberto com status gravado `aprovado` mostra a faixa
  **"Este pedido está aprovado. Mudar valor, quantidade ou fornecedor faz ele voltar para aprovação."** (`data-testid="aviso-aprovado"`);
  quando a tela já tem uma das mudanças, mostra também
  **"Ao salvar, este pedido volta para Pendente e precisa ser aprovado de novo (mudou: ⟨lista⟩)."** (`aviso-volta-aprovacao`, mesma lista
  sem o ponto final). Ao salvar com `voltou_para_aprovacao`, o toast é **"Pedido de compra atualizado — voltou para aprovação."**.
  A tela não decide: o servidor decide e a tela só avisa.

## Contrato

`PUT /api/compras/pedidos/:id` — mesmo corpo e mesmas recusas de antes (nenhuma recusa nova). Resposta 200 ganha
`voltou_para_aprovacao` (boolean). Status gravado = `pendente` nos casos da RN-329.01.

## Tasks (todas tronco, sequenciais — um executor só; etapa pequena)

1. [x] (`1632217b`) Teste de API `server/tests/api/comprasPedidoReaprovacao.api.test.js` (vermelho primeiro): volta por fornecedor, quantidade, item
   incluído, item retirado, troca de material, valor (preço) com tolerância de centavo; não volta por observação/entrega/OS; aprovador
   editando também volta; corpo `rejeitado` pelo aprovador respeitado; `enviado` no corpo vira `pendente`; pedido `pendente`/`enviado`
   gravado não afetado; histórico com o rótulo e o motivo; pedido com recebimento continua recusado (409/400 de antes); integração:
   volta → aprovador aprova de novo pelo PATCH → recebimento fecha.
2. [x] (`1632217b`) Serviço `server/services/compras/reaprovacaoDoPedido.js` + chamada em `atualizarPedido` + rótulo em `historicoDoPedido.rotuloDaLinha`
   + grupo em `auditLabels.js`.
3. [x] (`1632217b`) Tela `PedidoCompraForm`: faixas e toast; teste no `PedidoCompraForm.test.js`.
4. [x] Controles positivos (sabotagem) de cada RN; fechamento (docs).

## Revisão do plano (Fase 2) — o que mudou antes do código

Um revisor fresco leu plano, spec e código. Achados aplicados:
1. **Volta gravada no mesmo `UPDATE` do cabeçalho**, decidida antes da primeira escrita (o plano deixava aberto; um `UPDATE` separado
   depois das linhas, sem transação, deixaria o aprovado com valores novos se algo falhasse no meio).
2. **Total recalculado dos dois lados** (`calcularTotaisPedido` sobre as linhas gravadas e sobre o corpo), não o `valor_total` gravado:
   pedido legado com total desatualizado (G13) voltaria só por editar a observação. Teste (329m).
3. **Material repetido:** casado pela lista ordenada de quantidades por material (multiconjunto). Teste (329n).
4. **Contorno em dois gestos:** aprovado → `enviado` pelo `PATCH` (a 320 não barra) e depois `PUT` com valor novo. Decidido: o gravado
   `enviado` (e `recebido` manual) também volta. Teste (329k).
5. O teste do pedido com recebimento afirma o **400** e a literal `Pedido de compra ⟨n⟩ já teve recebimento — não pode mais ser editado`.
Não feitos (registrados na B133, fora do pedido de 12/12): o recebimento não exige pedido aprovado; o comprador passa `pendente` → `enviado`
sem aprovação (a 320 só barra aprovado/rejeitado).

## Controles positivos (sabotagem; restaurados por cópia, md5 conferido)

Servidor (`comprasPedidoReaprovacao.api.test.js`, 14 cenários) — 12 sabotagens, **12 caíram**: S1 sem fornecedor (329a/g/l); S2 sem
quantidade (329b/c/g/n); S3 sem itens (329f/g); S4 sem valor (9 cenários); S5 só `aprovado` gravado (329j/k); S6 `valor_total` gravado no
lugar do recalculado (329m); S7 sem a linha da trilha (12); S8 sem gravar `pendente` (12); S9 ignora o status do corpo (329j); S10 sem
ordenar as quantidades (329n); S11 sem o rótulo no histórico (329a, pela lista de rótulos); S12 sem o grupo em `auditLabels.js`
(`auditLabels.api.test.js`: "TODO verbo gravavel tem rotulo"). Limitação: a tolerância de centavo é herdada do `arred2` da conta comum
(o total já sai em centavos); sabotar só o arredondamento do retrato não derruba nada — a metade "não volta" do (329e) prova o caso, não
a linha.
Tela (`PedidoCompraForm.test.js`, bloco "Etapa 329", 5 cenários) — 5 sabotagens, **5 caíram**: C1 sem a faixa (329a); C2 sem quantidade
(329b); C3 ignora o status escolhido (329d); C4 toast fixo (329e); C5 sem fornecedor (329c).

## Testes rodados (medidos, 12/12/2026)

Servidor: comprasPedidoReaprovacao 14/14; comprasPedidoAprovacao 8/8; comprasPedidoHistorico 7/7; comprasPedidoEditarExcluir 13/13;
comprasPedidoCriar 13/13; comprasPedidoCancelar 7/7; comprasPedidoCopiar 3/3; comprasPedidoItemDividido 11/11; comprasPedidoDocumento 31/31;
comprasPedidoImpresso 21/21; comprasPedidoImportar 13/13; comprasPedidoIntegracao 7/7; comprasPedidoNumeracao 8/8; comprasPedidoOs 28/28;
comprasPedidoOsPorItem 15/15; comprasPedidoOsTexto 13/13; comprasPedidosRotas 5/5; comprasPedidoStatus 7/7; comprasPedidoStatusAutomatico
14/14; comprasPedidoSituacaoFonte 11/11; comprasPedidoAtraso 11/11; comprasPedidoAtrasoIntegracao 9/9; auditLabels 14/14;
comprasIpiDoMaterial 5/5; pedidoReabreNoEstorno 36/36; recebimentoFechaPedidoIntegracao 2/2; integracaoComprasJornada 1/1.
Cliente (`--maxWorkers=2`): PedidoCompraForm + HistoricoDoPedido 134/134; CotacaoForm, FornecedorF2, UltimoPreco, Compras,
datasDasOsEDasTarefasNoDiaLocal, baixarDocumentoPedido 105/105. Suíte completa e build **não** rodados aqui (o orquestrador roda).
Achado fora do escopo: `npx eslint` acusa `react-hooks/rules-of-hooks` em `useUsuarioId` (`PedidoCompraForm.js`, `useAuth` dentro de
`try`, Etapa 321) — já existia antes desta etapa (medido com `git stash`).

**Erro de letra no commit de código:** a mensagem de `1632217b` e os comentários citavam **B132**, que já era da Etapa 309; o certo é
**B133** (comentários corrigidos no fechamento).

## Retro (4 números)

- Rodadas de correção até verde: 1 (o desenho mudou pela revisão do plano antes do verde; nenhum teste falhou depois).
- Achados da revisão do plano: 5 reais aplicados, 2 reais registrados como fora do escopo, 0 ruído. Revisão adversarial do código não rodada
  (etapa pequena; as sabotagens cobrem cada RN).
- Paralelismo: 0 galhos (etapa pequena, um executor).
- Defeito que escapou: preencher na etapa seguinte.

## Próxima tarefa detalhada — item 2 da estimativa de 12/12: unidade de compra (kg, pç, m), preço na unidade, peso obrigatório (RN-PC.19)

Spec: `specs/modulo-compras/pedido-de-compra-melhorias/README.md`, "Respostas de 12/12/2026" (pergunta 1 e a **correção** da linha
"Unidades peça + kg", que pedia uma segunda quantidade e estava errada). Estimado 2h (régua Etapa 323).

- **Hoje:** `itens_pedido_compra` tem `unidade` (copiada de `materiais_almoxarifado.unidade` em `resolverItens`, `unidade: material.unidade
  || 'UN'`), `quantidade`, `valor_unitario` e `peso_unitario` (opcional; nasce do material, RN-39.01). O total da linha é quantidade × preço
  (`pedidoTotais.calcularLinha`). O documento (`pedidoDocumentoHtml.js`) tem as colunas Peso e Un.
- **A fazer:** coluna nova `unidade_compra` (`kg`, `pç`, `m`) em `itens_pedido_compra` — **ALTER dentro do callback do CREATE** em
  `server/services/almoxarifado/schema.js` (~linha 2136) e rodar `coordenadaGuardadaMigracao.api.test.js`; `peso_total` (kg) obrigatório
  no item **novo** (no `POST` e no item incluído pelo `PUT`); item em `kg` tem peso = quantidade (a tela preenche e trava). Pedido antigo
  (sem `unidade_compra`) continua como está: unidade antiga, peso opcional — decidir no plano como o `PUT` reconhece "item antigo" (sugestão:
  linha gravada sem `unidade_compra` mantém a regra antiga enquanto não trocar a unidade).
- **Zod:** `PedidoCompraCreateSchema` (`server/services/compras/schemas.js`) ganha `unidade_compra` (enum) e `peso_total` (número > 0);
  mensagens literais no plano. A recusa da tela (Etapa 316, `itensSemQuantidade`) é o molde para "itens sem peso".
- **Pontos de atenção:** (1) o recebimento do almoxarifado converte? — a entrada é na unidade do material; **não** mexer no recebimento
  nesta tarefa (registrar na letra B se a unidade de compra diferir da do estoque, ex.: compra em kg, estoque em peça); (2) cópia
  (`copiaDoPedido.js`) e rascunho (`rascunhoDoPedido.js`) levam os campos novos; (3) histórico (`historicoDoPedido.CAMPOS_ITEM`) ganha
  "unidade de compra" e "peso"; (4) a reaprovação desta etapa compara só quantidade/valor/fornecedor — mudar a unidade de compra muda o
  significado da quantidade: decidir no plano se conta como mudança de quantidade (sugestão reversível: sim); (5) documento do fornecedor
  mostra a unidade de compra e o peso (invariantes de paginação do template: `pedidoDocumentoHtml.js`).
