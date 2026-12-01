# Etapa 303 (Compras) — Fornecedor inativo fora do pedido e da cotação

> Numeração unificada (continua da 302 do almoxarifado). Estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-01_fornecedor-inativo-no-pedido-e-na-cotacao.md` (1h45, commit `c5cc7914`).
> Pendência declarada desde a Etapa 40 (D5 do design: *"`assertFornecedor` continua não checando status — um pedido pode citar
> fornecedor inativo; declarado"*) e listada em `specs/modulo-compras/README.md` ("O que ainda NÃO existe em Compras depois da 41":
> *"`assertFornecedor` olhando status nas portas de pedido"*).

## Por que esta (Fase 0, 01/12/2026)

O comprador inativa um fornecedor (Compras → Fornecedores → Editar → Status *Inativo*) quando a empresa deixa de comprar dele. Hoje
isso só tira o fornecedor do seletor do **recebimento** do almoxarifado, do vínculo fornecedor × material (Etapa 212) e do "Gerar
pedido" da cotação (Etapa 41): o **formulário do pedido de compra e o da cotação continuam oferecendo o inativo**, sem marca, e o
servidor grava (201). O pedido sai para quem a empresa deixou de usar — e depois o almoxarifado nem consegue escolher esse fornecedor
no recebimento avulso. É erro de compra real, visível na tela, sem pergunta de negócio: a regra ("inativo não recebe compra nova") já
está escolhida em duas portas vizinhas; esta etapa a estende às outras.

**Descartados:**
1. **Comparar cotações lado a lado** (a "próxima tarefa" do plano da 281): exige entidade nova e passa de 2 h; e o histórico de preços
   por fornecedor no material (Etapa 214) já mostra as cotações e pedidos do material lado a lado — o ganho da 1ª parte é pequeno.
2. **C565 a C571 do almoxarifado** (entrega com lote só em prateleira bloqueada, regra automática da entrega): caso raro (prateleira
   bloqueada + lote), mexe na entrega sob as duas travas — 3 h ou mais, motor.
3. **`window.confirm` no "Gerar pedido"**: decisão M6 da Fase 2 da 41 (reversível pela lixeira do pedido), não pendência.
   Linha 9 do Compras (série/controle obrigatórios) espera a compradora — fora por regra.

## Medido antes (sobre `af41fac0`)

- `server/services/compras/pedidoCompraService.js:439` — `assertFornecedor` só confere que existe (400 *"Fornecedor não encontrado"*).
  Chamado por `criarPedido` (:695) — que serve `POST /api/compras/pedidos`, a importação de planilha (:1564) e o "Gerar pedido" da
  cotação (`cotacaoService.js:196`) — e por `atualizarPedido` (:908), que **sempre** recebe `fornecedor_id` (schema).
- `cotacaoService.js:115` (`criarCotacao`) e `:137` (`atualizarCotacao`) usam o mesmo `assertFornecedor`. `gerarPedidoDaCotacao`
  (:193-195) já recusa: *"Fornecedor inativo — reative-o em Compras → Fornecedores antes de gerar o pedido"* (`FORNECEDOR_INATIVO_CONVERSAO`).
- `fornecedores.status`: `'ativo' | 'inativo'` pelo `PUT` (Zod), `NULL` no legado — e `NULL` conta como ativo em todo lugar
  (`FornecedoresDoGrupo`, `FornecedoresDoMaterial.js:46`, aux do recebimento). **Corrigido pela Fase 2: o aux do recebimento NÃO conta
  `NULL` como ativo** (`receiptService.js:3182`, `WHERE status = 'ativo'` — o manual 14c.3 já dizia isso); a frase acima estava errada nele.
- Tela: `PedidoCompraForm.js:477` e `CotacaoForm.js:90` carregam `GET /compras/fornecedores` (traz `status`) e listam todos
  (`:961`, `:255`). O F2 (`FornecedorModal`) cria sempre ativo.
- Testes que congelam "inativo aceito" e mudam de lado: `comprasCotacaoRotas.api.test.js` (3) e
  `comprasFornecedorCotacaoIntegracao.api.test.js` (4)/(5) — o (5) usa o pedido criado com o inativo para provar a precedência do 409 de
  exclusão do fornecedor; passa a criar o pedido **antes** de inativar.

## Decisões (letra B de `docs/compras-novidades-por-etapa.md`)

- **B97 — o pedido e a cotação recusam fornecedor inativo novo; o que já está gravado continua.** Criar, ou trocar para, um fornecedor
  inativo → 400. Salvar um pedido/cotação cujo fornecedor gravado **é o mesmo** e ficou inativo depois → passa (o comprador precisa
  corrigir a data ou a observação de um pedido antigo; reativar o fornecedor só para isso seria pior). Mesmo molde do grupo homologado
  (Etapa 103: "o mesmo valor passa"). **Descartado:** recusar também o mesmo (travaria pedido antigo); só avisar sem recusar (o servidor
  seria a única porta que deixa, e a importação de planilha passaria calada).
- **B98 — a importação de planilha segue a mesma regra**: o grupo cujo fornecedor está inativo vai para *Ignorados* com a mensagem do
  pedido (pela defesa que já existe em volta de `criarPedido`); os outros grupos entram. **Revisto na Fase 2:** este parágrafo descartava
  "procurar um fornecedor ativo de mesmo nome antes do inativo"; o revisor mostrou que o único caso em que a escolha muda (dois cadastros
  do mesmo CNPJ/nome, o antigo inativo) é exatamente o que passaria a falhar sempre. **Escolhido:** o ativo vem primeiro
  (`ORDER BY` inativo por último, depois `id`); a coluna `Fornecedor_id`, se vier, continua valendo como escrita.

## Regras de negócio

- **RN-303.01** — `POST /api/compras/pedidos` com `fornecedor_id` de fornecedor `status = 'inativo'` → **400**
  `{ error: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido" }`, nada gravado. Fornecedor com
  `status` `NULL` ou `'ativo'` → 201 como antes. Fornecedor inexistente continua 400 *"Fornecedor não encontrado"* (precedência:
  existe → ativo).
- **RN-303.02** — `PUT /api/compras/pedidos/:id`: trocar para fornecedor inativo → 400 com a literal da RN-303.01, nada gravado; manter
  o **mesmo** `fornecedor_id` gravado (mesmo que inativo) → 200. A guarda de recebimento (400 *"…já teve recebimento…"*) continua antes.
- **RN-303.03** — `POST /api/compras/cotacoes` com fornecedor inativo → **400**
  `{ error: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo na cotação" }`, nada gravado.
  `PUT /api/compras/cotacoes/:id`: trocar para inativo → 400 com essa literal; manter o mesmo → 200. A cotação convertida continua 409
  antes de tudo.
- **RN-303.04** — "Gerar pedido" da cotação: **inalterado** — a literal dele (*"…antes de gerar o pedido"*) continua a que sai (a guarda
  dele roda antes do `criarPedido`).
- **RN-303.05** — `POST /api/compras/pedidos/importar`: grupo de fornecedor inativo → cada linha em `ignorados` com
  `motivo: "Fornecedor inativo — reative-o em Compras → Fornecedores antes de usá-lo no pedido"`; os outros grupos são gravados.
- **RN-303.06** — Tela do pedido e da cotação: o seletor *Fornecedor* lista só os ativos (`status` `NULL` conta como ativo). Se o
  documento aberto para edição já tem um fornecedor inativo, ele aparece na lista como `<razão social> (inativo)` e, com ele
  selecionado, aparece abaixo o aviso (`data-testid="aviso-fornecedor-inativo"`):
  - pedido: *"Fornecedor inativo — o pedido pode ser salvo com ele, mas ele não pode ser escolhido em pedidos novos. Para voltar a
    usá-lo, reative-o em Compras → Fornecedores."*
  - cotação: *"Fornecedor inativo — a cotação pode ser salva com ele, mas ele não pode ser escolhido em cotações novas. Para voltar a
    usá-lo, reative-o em Compras → Fornecedores."*
  (Literal revista na T2: a do rascunho, "não pode ser trocado para outro inativo", era confusa.)
  Trocar para um ativo tira o fornecedor inativo da escolha? **Não**: a opção do gravado continua na lista (dá para voltar a ele).
  Fornecedor inativo que **não** é o gravado nunca aparece.

Contratos: nenhuma rota nova; dois 400 novos com as literais acima. `GET /api/compras/fornecedores` sem mudança (a tela filtra; o
`?status=ativo` do servidor perderia o `NULL` legado e o fornecedor gravado).

## Fluxo até o último gesto (pergunta 4 da Fase 2)

- Inativar → abrir **Novo pedido** → o inativo não está na lista → não há gesto que o mande (só a API ou uma tela aberta antes da
  inativação: aí o servidor recusa com RN-303.01 e a tela mostra o erro no `role="alert"` que já existe).
- Pedido antigo de fornecedor que ficou inativo → **Editar** → aparece "(inativo)" + aviso → mudar a observação → **Salvar** → `PUT`
  com o mesmo `fornecedor_id` → 200 (RN-303.02). → **Imprimir/PDF** (lê o gravado, não passa por guarda) → ok. → **Recebimento** no
  almoxarifado pelo pedido (`recebimentos-aux/pedidos-compra/:id`, sem guarda de status) → continua recebendo o que foi pedido.
  → **PATCH status** (pedido recebido, modo só-status) → não manda fornecedor → inalterado.
- Cotação antiga de inativo → Editar → Salvar mesmo fornecedor → 200 → **Gerar pedido** → 400 da RN-303.04 (já era assim).
- Importação com uma linha de inativo e outra de ativo → um pedido gravado, a linha do inativo em *Ignorados* com a literal (RN-303.05).

## Tasks

| # | Task | Tipo | Estado |
|---|---|---|---|
| T1 | Servidor: `assertFornecedorAtivo(db, id, mensagem, idGravado)` em `pedidoCompraService` (criar/atualizar pedido) e `cotacaoService` (criar/atualizar cotação); teste novo `server/tests/api/comprasFornecedorInativo.api.test.js` (RN-303.01 a 05, incluindo a integração importação + gerar pedido); os dois testes antigos mudam de lado | tronco | feita `7b6884a2` |
| T2 | Tela: filtro e marca "(inativo)" + aviso em `PedidoCompraForm.js` e `CotacaoForm.js`; testes `(303a)`… nos dois `.test.js` | galho (contra o contrato acima) | feita `aaae225b` |
| T3 | Fechamento (novidades de compras, spec/mapa, manual, plano, estimado × realizado) | — | feita (commit de fechamento) |

Integração entre galhos: o cenário (5) de T1 entra pela rota de importação e pelo "Gerar pedido" (as duas portas que chamam
`criarPedido` por dentro) e pela rota direta — a regra mora no serviço, então a prova é que as três portas a herdam.

## Execução (2026-12-01)

- **Fase 2** (um revisor fresco, as quatro perguntas). Achados, todos incorporados:
  1. **Bloqueante — teste que quebraria e não estava listado:** `comprasCotacaoGerarPedido.api.test.js` (5) cotava com o fornecedor já
     inativo; passa a cotar ativo e inativar depois (o caso real). Também `comprasCotacaoRotas.api.test.js` (7) trocava para o inativo:
     passa a trocar para um terceiro, ativo.
  2. **Importante — importação com cadastro duplicado:** com `ORDER BY id` o mais antigo (inativo) era escolhido e a linha iria para
     *Ignorados* mandando reativar o cadastro errado. B98 revista: o ativo vem primeiro (cenário (6)).
  3. **Importante — onde mora o filtro da tela:** filtrar o estado sumiria com o fornecedor do pedido recebido (endereço, documento).
     O filtro é só na montagem das opções (`fornecedoresParaEscolha.js`); `status` ausente (o F2 devolve sem) conta como ativo.
  4. **Menor — fato errado no "Medido antes":** o aux do recebimento não conta `NULL` como ativo (corrigido acima, dizendo que estava errado).
  5. **Menor — o "Gerar pedido" comparava `=== 'inativo'` estrito:** normalizado como a guarda nova (cenário (7)).
- **T1 (`7b6884a2`)** — RED medido antes (4 de 5 vermelhos; o (4) já passava: a regra do "Gerar pedido" é anterior). Controle positivo,
  8 sabotagens por `perl` com âncora contada (1) e `md5sum` antes/depois/restaurado: sem recusa; ignora o gravado; gravado sempre passa;
  sem normalizar; `ORDER BY id`; "Gerar pedido" estrito; criar sem guarda; PUT da cotação sem guarda — todas vermelhas no cenário certo.
- **T2 (`aaae225b`)** — testes (303a)/(303b) nos dois formulários; 8 sabotagens (sem filtro, ignora gravado, sem marca, `NULL` como
  inativo, sem aviso no pedido/na cotação, sem guardar o gravado no pedido/na cotação), todas vermelhas no cenário certo. Divergência:
  a literal do aviso foi reescrita (a do rascunho era confusa) — RN-303.06 acima já traz a final.
- **Fase 5 (`6c091805`)** — um revisor adversarial com sondas executadas: nenhum defeito no código; dois furos de teste reproduzidos e
  fechados (o legado `'Inativo '` no duplicado da importação e na lista da tela — `ORDER BY status` cru e `=== 'inativo'` estrito
  passavam verde; agora vermelhos). Um achado baixo **não corrigido, declarado** (B98 e "não cobre" das novidades): a coluna
  `Fornecedor_id` da planilha apontando para o cadastro inativo vale como escrita, mesmo com outro ativo de mesmo CNPJ. Duas suspeitas não
  reproduzidas: a corrida entre ler o status e gravar (janela de milissegundos, sem transação — como o resto do Compras) e nome com
  dígitos casando CPF/CNPJ de outro (comportamento anterior).

- **Verificação final** (depois do último conserto, `6c091805`, cada suíte sozinha): `NODE_OPTIONS=--max-old-space-size=4096 npm run test:api`
  **718/722 arquivos** — as 4 que falham são as aceitas, de outro desenvolvedor (`listasNotificacoesPortao`, `propostaBilingueTemplate`,
  `propostaModeloPortao`, `propostaPdfExigeLogin`), nenhuma de Compras; `test:almoxarifado` 44/44; `test:validation` 4/4, `test:safealter`
  3/3, `test:sqlite` 16/16; client `CI=true npx react-scripts test --watchAll=false --maxWorkers=2` **287/287 suítes, 3630/3630 testes**;
  build `Compiled successfully`.

## Próxima tarefa detalhada

A fila do Compras (`specs/modulo-compras/README.md`, tabela) continua sem item executável: o **9** espera a compradora. Da lista "O que
ainda NÃO existe em Compras depois da 41", medir antes de prometer (Fase 0):
- **`cidade`/`estado`/`cep` na tela** está provavelmente **desatualizado**: `client/src/components/compras/FornecedorFicha.js` tem 21
  ocorrências de `cidade|cep` (medido em 01/12/2026, não aberto). Confirmar e riscar o item dizendo que estava desatualizado.
- **Comparar cotações** continua a candidata de valor (1ª parte: as cotações de um material lado a lado, só leitura) — mas o histórico de
  preços do material (Etapa 214, `HistoricoDePrecos.js`) já mostra cotações e pedidos por fornecedor: medir o que falta antes de estimar.
- Ponto de atenção herdado desta etapa: `assertFornecedorAtivo(db, id, mensagem, idGravado)` (`pedidoCompraService.js`) é a guarda para
  qualquer porta nova que grave fornecedor em documento de compra — passe o fornecedor gravado como `idGravado` na edição. Na tela, use
  `fornecedoresParaEscolha(lista, idGravado)` + `rotuloDoFornecedor` (`client/src/components/compras/fornecedoresParaEscolha.js`).

### Retro

- Rodadas de correção até verde: 1 (Fase 5, só testes).
- Achados da revisão: Fase 2, 5 reais (1 bloqueante de teste), 0 ruído; Fase 5, 2 reais (furos de teste) + 1 baixo declarado, 0 ruído.
- Paralelismo: nenhum galho em paralelo de fato (T2 depois de T1, mesma árvore); os revisores rodaram enquanto o executor escrevia testes
  e documentos.
- Defeito que escapou: — (preencher na próxima etapa).
