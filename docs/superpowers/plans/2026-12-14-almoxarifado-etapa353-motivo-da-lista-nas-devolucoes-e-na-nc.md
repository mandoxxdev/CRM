# Almoxarifado — Etapa 353: o motivo da lista na lista de devoluções e no documento da não conformidade (feature 01, D (347) 1 e D (348) 1)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 352 (pedida nesta rodada). Feature 01 (🟡). Estimativa:
> `docs/estimativas/2026-12/estimativa_2026-12-14_motivo-da-lista-inventario-devolucoes-nc.md` (`3b1684d7`, itens 2 e 3, 45 min + 45 min). Letra
> B: **B1757** a **B1760** (`docs/almoxarifado-novidades-por-etapa.md`). Pedido: (a) a coluna lida **do lançamento, sem mudar o banco**; (b) medir
> onde o documento da não conformidade é gerado antes de mexer.

## Medição (Fase 0, 14/12/2026)

- **(a) Lista de devoluções:** `GET /api/almoxarifado/devolucoes` (`auth`, `extended.js` ~1593) → `returnService.listarDevolucoes` (`d.*` + código
  e nome do material, sem `LIMIT`, `?material_id=`). Tela `DevolucoesAlmoxarifado.js`, tabela com Data, Material, Qtd, **Motivo** (o rótulo do
  código), Condição, Destino, Saída de origem, Responsável, ações. O motivo da lista (Etapa 347) fica **só** nas pernas do livro: `referencia =
  'DEV-<id>'`, `material_id` = o da devolução, `motivo_id` preenchido nas pernas ENTRADA_DEVOLUCAO/SUCATA/RETRABALHO (o BLOQUEIO da quarentena,
  não). Não há índice em `referencia`; há `idx_mov_almox_material_tipo (material_id, cancelado, tipo)` — o subselect filtra por `material_id`
  primeiro.
- **(b) O documento da não conformidade:** **não há PDF nem impressão da NC** (nenhum gerador em `server/`; a tela não tem botão de imprimir). O
  "documento" é o **painel de detalhes** da linha em **Almoxarifado → Não Conformidades** (botão *Detalhes e anexos* → `tr[data-testid=nc-detalhe-<id>]`:
  Descrição, *Justificativa da decisão*, Motivo do cancelamento, Aberta por, Anexos), alimentado por `listarNaoConformidades` (`GET
  /nao-conformidades`), com os campos de `CAMPOS_LISTA` — os mesmos do `GET /nao-conformidades/:id` (`obterNaoConformidade`). O motivo da lista
  (Etapa 348) fica **só** no DESBLOQUEIO da liberação: `material_id = nc.material_id`, `tipo = 'DESBLOQUEIO'`, `documento_vinculado = nc.numero`,
  `motivo = 'Liberação por não conformidade'`; não é estornável (B1736/B1747), então há no máximo um com motivo.
- **Nome do motivo:** o livro não guarda o nome do motivo à parte nessas linhas (o `motivo` é o código da devolução ou o texto fixo da liberação; o
  nome está no começo da justificativa, *"Nome — complemento"*).

## Decisões

- **B1757 — (a) e (b) leem o motivo do lançamento, sem coluna nem índice novos** (subselect correlacionado, `LIMIT 1`, pelo `material_id` primeiro).
  **Descartado:** `motivo_id` em `devolucoes_material_almoxarifado` e em `nao_conformidades_almoxarifado` (migração e duas gravações a mais; o
  lançamento já é a fonte) e um índice em `referencia`/`documento_vinculado` (o `material_id` já recorta pelo índice existente).
- **B1758 — o nome mostrado é o do cadastro hoje, com *"(desativado)"*** — a mesma régua dos relatórios *Ajustes/Movimentações por motivo*.
  **Descartado:** recortar o nome do começo da justificativa (um nome com *" — "* quebraria o corte). Consequência declarada: renomear o motivo
  muda o nome mostrado na devolução e na NC antigas (o Histórico continua com o texto da época na justificativa).
- **B1759 — (a) coluna nova *"Motivo da lista"* depois de *Motivo*, com "—" quando não há** (devolução antiga, sem motivo da lista). A devolução cuja
  perna foi estornada continua mostrando o motivo (é o que foi escolhido; a tela não mostra estorno de devolução). Contrato: `motivo_da_lista_id` e
  `motivo_da_lista` (texto ou null) em cada linha de `GET /devolucoes`.
- **B1760 — (b) no painel de detalhes da NC, a linha *"Motivo da lista:"* logo abaixo da *Justificativa da decisão*, só quando há.** Contrato:
  `motivo_da_lista_id` e `motivo_da_lista` em cada linha de `GET /nao-conformidades` e no `GET /nao-conformidades/:id`. A aceitação que não
  libera (sem lançamento) continua sem motivo (D (348) 2). **Descartado:** coluna nova na tabela das NCs (a tabela já tem 9 colunas; o motivo é
  detalhe da decisão, como a justificativa).

## Regras (RN-353.xx)

- **RN-353.01** — `GET /devolucoes`: a devolução feita com motivo da lista traz `motivo_da_lista_id` e `motivo_da_lista` = o nome do cadastro (para
  ESTOQUE, QUARENTENA — pela entrada, não pelo bloqueio —, SUCATA e RETRABALHO); sem motivo da lista, os dois `null`.
- **RN-353.02** — Desativado → *"⟨nome⟩ (desativado)"*; renomeado → o nome novo.
- **RN-353.03** — `GET /nao-conformidades` e `GET /nao-conformidades/:id`: a NC aceita com motivo da lista traz os dois campos; sem motivo, a decidida
  com outra decisão, a aberta e a manual aceita (sem lançamento) → `null`.
- **RN-353.04** — Tela Devoluções: coluna *"Motivo da lista"* com o nome, ou "—".
- **RN-353.05** — Tela Não Conformidades: no painel de detalhes, *"Motivo da lista: ⟨nome⟩"* quando há; sem, a linha não aparece (e o resto do painel
  continua).

## Contrato (congelado)

- `GET /api/almoxarifado/devolucoes` — cada linha + `motivo_da_lista_id: number|null`, `motivo_da_lista: string|null`. Sem mudança de gate.
- `GET /api/almoxarifado/nao-conformidades` e `GET /api/almoxarifado/nao-conformidades/:id` — idem. **E toda resposta que devolve o documento
  por `obterNaoConformidade`** (o `POST /:id/decidir`, a execução, o cancelamento): o contrato congelado do `/decidir` (`filaLiberacaoAprovacaoCorrida`
  [91 RN-09]) foi atualizado com as duas chaves (`49574d7a`) — **esta linha faltava no contrato** e só a suíte inteira a achou.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor (a): `motivoDaListaNasDevolucoes.api.test.js` (vermelho), o subselect. Controle positivo. — `f4c5a69f`
- [x] **T2** — tela (a): `DevolucoesMotivoDaListaColuna.test.js` (vermelho), a coluna. Controle positivo. — `f4c5a69f` (um commit só com a T1:
  é um assunto só, a coluna da lista de devoluções)
- [x] **T3** — servidor (b): `motivoDaListaNoDocumentoDaNc.api.test.js` (vermelho), o subselect em `CAMPOS_LISTA`. Controle positivo. — `e90fa8a9`
- [x] **T4** — tela (b): `NaoConformidadesMotivoNoDetalhe.test.js` (vermelho), a linha no painel. Controle positivo. — `e90fa8a9`
- [x] **T5** — verificação final das duas etapas, uma suíte por vez. — números abaixo; a falha achada virou `49574d7a`.
- [x] **T6** — fechamento. — o commit de fechamento desta etapa.

## Execução

- **T1.** Vermelho medido antes do código: 3/3 (os campos não existiam). Verde 3/3; um 4º cenário (duas devoluções do mesmo material, uma com e
  outra sem) entrou depois de ver que tirar o filtro por `referencia` passaria sem ele — 4/4. **4 sabotagens**, todas vermelhas no cenário certo e
  restauradas por cópia com md5 conferido: sem o filtro por `referencia` (o cenário das duas), a perna errada (a última, sem exigir `motivo_id` —
  pega o BLOQUEIO da quarentena e a de devolução sem motivo), sem *"(desativado)"*, o texto do livro no lugar do nome.
- **T2.** Vermelho 2/2; verde 2/2. **3 sabotagens** vermelhas: sem a célula, o id no lugar do nome, sem o "—". O esqueleto da tabela passou de 9
  para 10 colunas.
- **T3.** Vermelho 3/3; verde 3/3. A sabotagem *"sem o `documento_vinculado`"* **passou** — faltava o cenário de duas NCs do mesmo material; com ele
  (4/4) ficou vermelha. **5 sabotagens:** sem o documento (vermelha depois do cenário novo), sem *"(desativado)"*, o tipo errado (vermelhas); sem o
  `motivo` fixo e sem o `material_id` **passam**, e é esperado: o desbloqueio avulso não grava `documento_vinculado` (o filtro do motivo é defesa
  em profundidade) e o `material_id` está ali só para o índice. Declarado no commit.
- **T4.** Vermelho 1/2 (o cenário sem motivo já passava — a linha não existia); verde 2/2. **3 sabotagens** vermelhas: sem a linha, a linha
  sempre, o id no lugar do nome.
- **Vizinhos:** servidor — `devolucao*` (16 arquivos) + `motivoDaDevolucao` 11/0; `naoConformidade*` (8), `nc*` (4), `alertaNaoConformidade` 8/0,
  `motivoDaNaoConformidade` 7/0, `devolucaoFornecedor*` (3), `inspecao*` (8) — todos exit 0. Tela — `Devolucoes*` 3 suítes / 41 testes;
  `NaoConformidades*` 3 suítes / 66 testes.
- **Revisão (feita por mim, sem subagente).** (1) O subselect da devolução não filtra `cancelado`: a perna estornada continua mostrando o motivo
  — de propósito (B1759; a tela não mostra estorno de devolução). (2) `ORDER BY mv.id LIMIT 1` dá a primeira perna com motivo; todas levam o mesmo
  id (Etapa 347), então a ordem não muda o resultado. (3) O `'${MOTIVO_LIBERACAO}'` interpolado no SQL é constante do módulo, sem entrada do
  usuário; o texto tem acento e casa com o gravado porque vem da mesma constante. (4) `listarNaoConformidades` não tem contagem à parte (é
  `ORDER BY … LIMIT ?` sobre `FROM_LISTA`) — conferido: o `JOIN` novo é `LEFT` e de 1:0..1 (o subselect devolve um id só), não duplica linha nem
  muda o que o `LIMIT` corta. (5) Nenhuma rota ou gate mudou.

## Verificação final (T5) — as duas etapas, uma suíte por vez

Medidas uma vez, no fim das duas etapas, uma por vez (antes, conferido que não havia outro `test:api` rodando — havia um, de 12:56, e esperou-se
ele acabar às 13:28): `npm run test:api` **762/765** arquivos — os 2 de Propostas que já falhavam (`propostaBilingueTemplate`,
`propostaPdfExigeLogin`) **e** o `filaLiberacaoAprovacaoCorrida` (o `[91 RN-09]`, que congela as chaves do `/decidir`: a resposta ganhou
`motivo_da_lista` e `motivo_da_lista_id`); corrigido em `49574d7a` e rodado sozinho, 22/0 — logo **763/765**, só os 2 de Propostas;
`npm run test:almoxarifado` **44/0**; tela **315 suítes / 3941 testes**, todos verdes; `CI=true npx react-scripts build` **Compiled successfully**
(só o aviso de depreciação do Node, `fs.F_OK`, que não é do código). Nada foi morto por memória.

## Retro

- Duas vezes nesta etapa a sabotagem do filtro principal **passou** de primeira (referência na devolução, documento na NC): os cenários tinham um
  material por devolução/NC, e um material só não distingue "a minha linha" de "qualquer linha do material". Controle positivo achou os dois; o
  cenário de duas no mesmo material ficou no molde.
- **A suíte inteira achou um contrato congelado que os vizinhos não acharam:** o `[91 RN-09]` de `filaLiberacaoAprovacaoCorrida` congela as
  chaves da resposta do `/decidir`, que devolve o documento por `obterNaoConformidade`. Os vizinhos rodados (por nome: `naoConformidade*`, `nc*`,
  `inspecao*`…) não incluíam esse arquivo. Para a próxima: ao mudar `CAMPOS_LISTA`, procurar quem congela chaves (`grep -l "chaves(" tests/api`)
  antes do commit.
- Defeito que escapou: — (preencher na próxima etapa). Da 352: nenhum achado nesta etapa (`motivoDoInventario` não foi tocado).

## Próxima tarefa detalhada

A D (347) 1 e a D (348) 1 fecharam. Pelo mapa, a feature 01 fica com a tabela de conversões, o grupo acima de família e os itens 24 a 26 da
estimativa de 18/11 — **todos cadastro**, que nasce no Compras (regra de 12/11) e não é do Almoxarifado. A próxima do Almoxarifado, na mesma linha do
motivo da lista:

1. **Etapa 354 (candidata) — o motivo da lista na devolução ao cliente** (D (347) 4). `POST /api/almoxarifado/materiais-cliente/devolucoes`
   (`routes/almoxarifado/extended.js` ~996, gate `movimentar`, `DevolucaoClienteSchema`) grava `DEVOLUCAO_CLIENTE` com o `motivo` fixo *"Devolucao ao
   cliente ⟨cliente⟩"* e não aceita `motivo_id`. `DEVOLUCAO_CLIENTE` está em `TIPOS_DEDICADOS` (`schema.js:271`), então **não** está em
   `TIPOS_MOVIMENTO_ROTA` nem em `TIPOS_DE_MOTIVO`. Fase 0: medir se o tipo entra no cadastro (como AJUSTE_INVENTARIO na 352 — os `/tipos`
   congelados passam de 19 para 20 em `motivoDaDevolucao`, `motivoDoBloqueio`, `motivoDoDesbloqueio`, `motivoDoEstorno`, `motivosMovimentacaoCrud`)
   ou se reaproveita SAIDA. Molde: a 352 (`resolverMotivoDoInventario`, `TIPOS_OBRIGATORIAVEIS`, o 4º argumento `motivoIdDoCadastro`, o `motivo`
   fixo intocado). A janela é a de **Materiais de Clientes** (`/almoxarifado/materiais-clientes`). Os outros dedicados (PERDA_TERCEIRO,
   CONSUMO_TERCEIRO, RETORNO_TRANSFORMACAO, ENTRADA_RETALHO, DEVOLUCAO_FORNECEDOR) são o mesmo assunto — medir quais têm tela e quanto valem antes
   de prometer.
2. Alternativa menor: filtrar a lista de devoluções pelo motivo da lista (D (353) 3) — o contrato já traz `motivo_da_lista_id`.

O que já está pronto e a próxima não precisa reabrir: `motivo_da_lista_id`/`motivo_da_lista` em `GET /devolucoes`, `GET /nao-conformidades` e
`/:id` (`returnService.PERNA_COM_MOTIVO_DA_LISTA`; o `JOIN mml` em `nonConformityService.FROM_LISTA`).
