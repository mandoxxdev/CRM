# Etapa 295 — O projeto da Fila de separacao pela regua do mesmo cliente (D (294) 2) e o cartao Ultimas movimentacoes do painel inicial (D (294) 1 e o sinal)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_projeto-da-fila-e-painel-inicial.md` (2h15), commit `b6733372`.
> Features `specs/modulo-almoxarifado/04-requisicoes` (a Fila, Etapa 255) e `21-relatorios-dashboards` (o painel inicial).
> **Fatia visivel:** as tres — o *"Projeto: …"* e o filtro da Fila, o *"Saiu de"* e o sinal no cartao do painel.
> So leitura: nenhuma gravacao, nenhuma trava, nenhum gate novo.

## Por que esta (Fase 0)

A proxima tarefa detalhada da 294 e a D (294) 2 (pequena). Junto, as duas fatias visiveis do **mesmo cartao** do painel inicial: o *"Saiu de"*
(D (294) 1) e o sinal da quantidade, que hoje e `+` em tudo que nao e Saida — um numero errado na primeira tela do modulo.

- **Descartadas:** **D (293) 1** (a cadeia da entrega, ~5/1500, fora do escopo pedido); **C571** (muda o que a entrega aceita, pede decisao);
  **D (294) 3** (movimentos antigos sem registro — o registro nao existe, nao ha o que mostrar); **D (294) 4** (editar projeto depois de criada a
  requisicao — gravacao nova, sem edicao de rascunho no sistema; e a cesta dos modulos, outra tela); EPI, serie obrigatoria, Propostas.

## Fase 0 — medido (sobre `9d196eca`)

- `lerProjetosDaFila` (`server/services/almoxarifado/requisitionService.js:1402`, Etapa 255): sem projeto na requisicao, le
  `SELECT id, projeto_id FROM ordens_servico WHERE id IN (...)` — **sem conferir o cliente**. O formulario (aux de OS nas duas rotas), a criacao
  (`requisitionCreateService.resolverProjetoDaRequisicao`) e o detalhe (`projetoDoDetalhe`, Etapa 294) usam `projetosAux.projetoDaOsSql(db, alias)`:
  `(SELECT pdo.id FROM projetos pdo WHERE pdo.id = os.projeto_id AND COALESCE(pdo.cliente_id,0) = COALESCE(os.cliente_id,0))` — sem as colunas,
  `'NULL'`. O filtro **Projeto** da tela (`FilaSeparacao.js`) e o texto *"Projeto: …"* (`:160`) leem o `projeto_id`/`projeto_nome` devolvidos
  (`requisitionService.js:1630`): a tela nao muda.
- `GET /api/almoxarifado/dashboard` (`server/routes/almoxarifado.js:528`): as 10 ultimas movimentacoes (`:575`, `SELECT m.*, ma.nome, ma.codigo,
  ma.unidade ... ORDER BY m.created_at DESC LIMIT 10`) passam por `mascararMovimentacoes` e mais nada — sem `prateleiras`.
- O cartao *Últimas Movimentações* (`client/src/components/almoxarifado/AlmoxarifadoDashboard.js:558-578`): tipo, material, `usuario · data` e
  `{m.tipo === 'SAIDA' ? '-' : '+'}{m.quantidade} {m.unidade}` com verde/vermelho pelo mesmo teste. A tela Movimentacoes (`:851`) e o extrato
  (`ExtratoMaterialModal.js:40`) usam `delta = (saldo_posterior ?? 0) - (saldo_anterior ?? 0)` (Etapa 66): `+` verde, `−` (U+2212) vermelho, sem
  sinal cinza com delta 0. O `tipoLabel` do painel so conhece ENTRADA, SAIDA, AJUSTE, DEVOLUCAO (o resto sai cru) — fica como esta.

## Decisoes (B1699)

- **(1)** A Fila usa a regua da 260 (`projetoDaOsSql`) para o projeto da OS. Consequencia declarada: a OS que aponta um projeto **apagado** passa a
  dar `projeto_id: null` na Fila (antes: o id, sem nome — *"Projeto #99"*), como no formulario e no detalhe. O projeto **gravado na requisicao**
  continua como esta (vence o da OS, sem conferir cliente — como no detalhe; apagado: id sem nome).
  Descartado: conferir tambem o cliente do projeto gravado (a criacao ja confere, Etapa 260; requisicoes antigas mudariam de projeto na Fila).
- **(2)** O painel le as prateleiras pelo mesmo helper (`anexarPrateleirasDaBaixa`) e mostra a mesma frase da tela Movimentacoes. Se a leitura
  falhar, o painel responde **200 sem o "Saiu de"** (o erro vai ao log) — descartado devolver 500 como o `GET /movimentacoes`: o cartao e um
  detalhe de um painel com seis leituras, e derrubar o painel inteiro por ele seria pior.
- **(3)** O sinal do cartao pela conta da tela Movimentacoes (delta do saldo). Descartado: um mapa por tipo (ESTORNO e AJUSTE podem ir nos dois
  sentidos).
- **(4)** (Fase 2, achado 1) O AJUSTE grava em `quantidade` o **novo total** (`stockService.js:2069,2074`): a tela Movimentacoes e o extrato escreviam
  *"−7"* num Ajuste de 10 para 7. Uma regua so para as tres telas (`client/src/components/almoxarifado/quantidadeDoMovimento.js`): com o saldo
  mudando, o numero e |depois − antes|; parado, a quantidade gravada sem sinal. Descartado: mudar o que o motor grava (o livro e historico; o
  relatorio e a planilha continuam com a quantidade gravada — D (295)).

## Regras de negocio

Cenario base do painel: material sem lote, posicao padrao A-01; Entrada 3 sem endereco (A-01) e 5 em B-01; Saida automatica de 6 (A-01 3, B-01 3).

- **RN-295.01** (Fila, servidor) — requisicao **sem projeto** com OS cadastrada: (a) OS do cliente 1, projeto P do cliente 1 → `projeto_id: P`,
  `projeto_nome` o nome; (b) OS do cliente 1, projeto Q do cliente 2 → `null`, `null`; (c) OS e projeto sem cliente → o projeto (o caso da 255);
  (d) OS do cliente 1, projeto sem cliente → `null`, `null`; (e) OS apontando projeto apagado → `null`, `null`. Requisicao **com projeto** gravado →
  o gravado, mesmo com a OS de outro cliente (como antes). Pela rota (`GET /fila-separacao`) e pelo servico (`listarFilaSeparacao`).
- **RN-295.02** (Fila, paridade) — para a mesma requisicao, o projeto da Fila (quando veio da OS) = o `projeto_nome` do detalhe
  (`GET /requisicoes/:id`): os dois `null` em (b), os dois o nome em (a).
- **RN-295.03** (painel, servidor) — `GET /dashboard` → cada item de `ultimasMovimentacoes` tem `prateleiras`, igual campo a campo ao
  `GET /movimentacoes` do mesmo movimento: a Saida `[{codigo:'A-01', quantidade:3}, {codigo:'B-01', quantidade:3}]`, as Entradas `[]`.
- **RN-295.04** (painel, tela) — no cartao, embaixo de `usuario · data`: *"Saiu de: A-01 3 · B-01 3"*; a parte da padrao *"posição padrão 3"*;
  sem endereco *"sem endereço 2"*; fracao *"A-01 1,5"*; sem registro (`[]` ou sem o campo), nada.
- **RN-295.05** (painel, sinal) — `delta = (saldo_posterior ?? 0) - (saldo_anterior ?? 0)`: delta > 0 → *"+5 UN"* verde; delta < 0 → *"−3 UN"*
  (U+2212) vermelho; delta 0 → *"4 UN"* cinza. Ajuste de 10 para 7 (o motor grava quantidade **7**, o novo total — Fase 2): *"−3 UN"* (antes *"+7 UN"* verde no painel e *"−7 UN"* na tela
  Movimentacoes e no extrato). O numero, nas tres telas, e |depois − antes| quando o saldo muda; parado, a quantidade gravada.
- **RN-295.06** (painel, falha) — a leitura das prateleiras falhando (ex.: a tabela do registro ausente): 200, as demais leituras intactas, os itens
  com `prateleiras: []`.
- **RN-295.07** (sem gate novo) — a Fila e o painel com as mesmas permissoes de antes; a mascara de EPI do painel continua.

## Contrato (congelado)

- `GET /api/almoxarifado/fila-separacao` e `listarFilaSeparacao` → `projeto_id`/`projeto_nome` com a regua acima (forma igual).
- `GET /api/almoxarifado/dashboard` → `ultimasMovimentacoes[i].prateleiras: Array<{ localizacao_id: number|null, codigo: string|null,
  quantidade: number, padrao?: true }>` (aditivo).
- Sem recusa nova: nenhuma mensagem nova.

## Tasks (um tronco so — leitura, arquivos pequenos)

- [x] **T1 (tronco)** — `d02c1273` — `lerProjetosDaFila` com `projetoDaOsSql`. Teste `server/tests/api/filaProjetoMesmoCliente.api.test.js` (RN-295.01, .02, .07).
- [x] **T2** — `62e9432c` — `GET /dashboard` com `anexarPrateleirasDaBaixa` (try/catch → `[]`). Teste `server/tests/api/painelSaiuDe.api.test.js` (RN-295.03, .06, .07).
- [x] **T3 (tela)** — `9f118a9f` — o cartao com o *"Saiu de"* e o sinal (RN-295.04, .05), e o numero do Ajuste na tela Movimentacoes e no extrato
  (Fase 2). Jest `AlmoxarifadoDashboardSaiuDe.test.js` e `QuantidadeDoAjusteNasTelas.test.js`.
- [x] **Integracao** — `d02c1273`, `62e9432c` — no teste do T2, o mesmo movimento pelo painel e pelo `GET /movimentacoes` (paridade); no T1, Fila × detalhe (RN-295.02).

## Pontos de atencao

- `filaSeparacaoFiltros.api.test.js` (255) cria `projetos`/`ordens_servico` sem `cliente_id` preenchido (COALESCE 0 = 0: o caso (c), continua).
  O bloco "Fase 2" dele recria `ordens_servico` sem `projeto_id` → `projetoDaOsSql` devolve `'NULL'`; o guarda `tabelaTemColunas` continua.
- O painel e uma cadeia de callbacks: anexar dentro do callback das ultimas (async), sem mexer nas outras leituras.
- O helper so consulta com ids; a lista vazia nao consulta.

## Fase 2 (revisor fresco, uma passada, por leitura)

1. **[Alto, absorvido em `9f118a9f`]** O exemplo da RN-295.05 estava errado: o AJUSTE grava o novo total em `quantidade`. Com a conta do delta so no
   sinal, o cartao diria *"−7 UN"* — como a tela Movimentacoes e o extrato ja diziam. Decisao (4) acima: a regua `quantidadeDoMovimento` nas tres telas.
2. **[Baixo, absorvido]** RN-295.06: o helper lanca antes de atribuir — o `[]` vem do `catch` (escrito assim; a sabotagem de tirar o zerar derruba o teste).
   A ordem "anexar, depois mascarar" mantida (como o `GET /movimentacoes`).
3. **[Baixo, declarado]** Sem a tabela `projetos` (com `ordens_servico.projeto_id`), a Fila passa de "id sem nome" para null (`projetoDaOsSql` devolve
   `NULL`) — so no harness; a OS que aponta projeto apagado tambem (B1699).
4. **[Info, anterior]** A criacao compara o cliente em JS (`Number(x||0)`) e o SQL com `COALESCE(x,0)`: com `cliente_id = ` na OS, a criacao aceita e as
   tres telas dizem null. Fila e detalhe concordam (RN-295.02). Nao tocado.
5. **[Info]** O filtro de projeto guardado no navegador pode apontar um projeto que sumiu da Fila — ja acontecia com projeto apagado. A entrega so le o
   projeto gravado e a OS: a requisicao (b) entrega pela OS, coerente com o "sem projeto" da Fila. Os saldos de movimentacao sao `NOT NULL`; TRANSFERENCIA,
   BLOQUEIO e DESBLOQUEIO tem delta 0 (cinza, sem sinal, como na tela Movimentacoes). Nenhum teste existente afirmava o comportamento antigo.

## Fase 5 (revisor fresco, adversarial, sondas executadas no scratchpad `e295-f5`, fora do repositorio)

1. **[Reproduzido, corrigido em `06daad97`]** O livro do **estorno** gravava o *saldo antes* lido **antes** da trava (`cancelarMovimentacao`): uma Saida
   do mesmo material no meio deixava o ESTORNO do Ajuste 10 -> 7 com *7 -> 8* (o total foi de 5 para 8) e — achado ao escrever o teste, alem do que o
   revisor disse — o da Saida de 4 com *6 -> 10* (total 9). O total sempre certo (credito relativo); anterior a 295, mas com a regua nova a tela diria
   *"+1"*. Agora o total e relido no comeco da secao. Teste `estornoSaldoAntesNaSecao.api.test.js` (3; os dois casos vermelhos antes, o controle verde).
   As 24 suites de estorno rodadas sozinhas: todas com saida 0.
2. **[Absorvido em `06daad97`]** O comentario de `projetoDoDetalhe` dizia que a Fila nao confere o cliente — corrigido.
3. **[Declarado, D (295) 2]** A quantidade do cartao sai com ponto na fracao (*"−1.5 UN"*, como a tela Movimentacoes) e o *"Saiu de"* com virgula.
4. **[Nao reproduzivel em linha nova]** A tela Movimentacoes e o extrato decidem o sinal pelo delta sem arredondar e a regua arredonda: so linha
   antiga com ruido de ponto flutuante abaixo de 5e-7 mostraria sinal com a quantidade gravada. Nao tocado.
5. Sem achado: exposicao (o painel e o `GET /movimentacoes` atras do mesmo middleware do modulo, os dois pela mascara de EPI); os consumidores da Fila
   (`filtrosFilaSeparacao.js`) leem so `projeto_id`/`projeto_nome`; o AJUSTE com localizacao grava a prateleira em `quantidade` e o total nos saldos
   (|delta| e o que saiu do total — melhora); nenhuma linha do banco local com |delta| diferente da quantidade fora do AJUSTE.

## Divergencias do plano

- O numero do Ajuste nas tres telas (decisao 4) nao estava no plano: veio da Fase 2. A estimativa nao foi revista (cabe no item 3).
- A correcao do livro do estorno (motor) nao estava no escopo: veio da Fase 5, reproduzida.
- O `catch` do painel zera `prateleiras` explicitamente (Fase 2, achado 2).

## Retro (4 numeros)

- Rodadas de correcao ate verde: 2 (Fase 2 — a regua do numero, antes do commit das telas; Fase 5 — `06daad97`).
- Achados: Fase 2 — 5 itens (1 alto e 1 baixo absorvidos, 1 declarado, 2 informativos). Fase 5 — 1 reproduzido e corrigido (com um segundo caso
  achado no teste), 1 comentario corrigido, 1 declarado, 1 nao reproduzivel. Ruido: 0.
- Paralelismo: um tronco so; a Fase 2 rodou em paralelo com o T1, a Fase 5 com a documentacao.
- Defeito que escapou: (preencher na etapa seguinte). Da 294: o comentario de `projetoDoDetalhe` ficou desatualizado quando a Fila mudou (corrigido aqui).

## Proxima tarefa detalhada — D (295) 2: o cartao *Ultimas movimentacoes* com o selo ESTORNADA e o nome dos tipos

- **O que falta (medido nesta etapa):** o cartao (`AlmoxarifadoDashboard.js`, `tipoLabel` ~158 e o `.map` ~564) so conhece ENTRADA, SAIDA, AJUSTE,
  DEVOLUCAO — os outros saem crus (*TRANSFERENCIA*, *ESTORNO*, *BLOQUEIO*, *AJUSTE_INVENTARIO*); e nao mostra o selo **ESTORNADA** (`m.cancelado`), que a
  tela Movimentacoes mostra (`MovimentacoesAlmoxarifado.js`, `tipoInfo` + `almox-badge-cancelado`). O `GET /dashboard` ja devolve `m.*` (com `cancelado`).
- **Caminho provavel:** reaproveitar o rotulo da tela Movimentacoes (extrair `tipoInfo`/a lista de tipos para um modulo do cliente, como
  `quantidadeDoMovimento.js`) e por o selo ao lado do tipo, com opacidade na linha estornada. So tela; Jest com a lista de tipos (metade positiva:
  ENTRADA continua *Entrada*).
- **Ja pronto, nao reabrir:** o *"Saiu de"* e o numero nas tres telas (`quantidadeDoMovimento`), o projeto da Fila.
- Candidatos depois: **D (295) 1** (a coluna *Quantidade* do relatorio e da planilha pela mesma regua — muda o que a planilha exporta; decidir se vira uma
  coluna nova *Movimentou* em vez de trocar a de hoje), **D (293) 1** (a cadeia da entrega, ~5/1500), **D (289) 2**, **D (287) 1**.

## Verificacao (rodada depois de `06daad97`, o ultimo commit de codigo, cada suite sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **710/714 arquivos OK**. Os 4: os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`); nenhum `ENOBUFS` nesta rodada.
  `filaProjetoMesmoCliente` 5/5, `painelSaiuDe` 4/4, `estornoSaldoAntesNaSecao` 3/3, `filaSeparacaoFiltros` 9/9 dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: Jest **281/281 suites, 3571/3571 testes**; build `CI=true` **Compiled successfully**.
