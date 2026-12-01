# Etapa 285 — A janela de entrega com dois itens do mesmo material pré-preenche o que sai junto (C566)

> Estimativa `docs/estimativas/2026-12/estimativa_2026-12-01_entrega-dois-itens-mesmo-material.md` (1h15), commit `c9e4330b`. Feature
> `specs/modulo-almoxarifado/05-separacao-picking`. "Próxima tarefa detalhada" dos planos da 283 e da 284.
> **Fatia visível:** a janela "Entregar escolhendo de onde sai…" e o botão de um clique "Confirmar Entrega e Baixar Estoque" passam a vir com
> o número que a Fila de separação já mostra (4 e 0), não mais 4 e 1 (que a entrega recusava sem baixar nada).

## Fase 0 — medido (sobre `ec93d661`)

- **A tela:** `quantidadesIniciaisEntrega` (`client/src/components/almoxarifado/RequisicoesList.js:121`) pré-preenche cada item, na ordem do
  pedido, com `maxEntregaNaTela(item, outros, outrosLote)` — o teto do item sozinho (`saldo_entregavel_lote`, Etapa 251) menos o que os irmãos
  anteriores tiram do automático. Chamadores: `aplicarDetalhe` (1106), `abrirModalEntrega` (1480), `handleConfirmarEntrega` (1495 — a
  janela **e** o um clique `direto: true`) e `itensEntregaDiretaImpedida` (300, o aviso do um clique apagado).
- **A Fila:** `dividirTetoDoLote` (a mesma conta da tela) e depois `dividirAteABloqueadaNaFila` (Etapa 283, Fase 5, T6 —
  `requisitionService.js:2902`): as baixas automáticas simuladas em sequência, na ordem do pedido; só diminui o número. Desde a 284 passa
  `doMat[0].requisicao_id` a `lotesAteABloqueada` (as outras prateleiras das **outras** requisições descontam).
- **O detalhe** (`GET /api/almoxarifado/requisicoes/:id`, `routes/almoxarifado.js:4058`) não chama a divisão: anota o teto do item sozinho
  (`anotarTetoDaEntregaPeloLote`) e as partes (`anotarPartesDaSeparacao`) e normaliza. As linhas cruas do detalhe **não** trazem
  `controle_lote`/`controle_serie` (a divisão filtra por eles) — trazem `requisicao_id`, a origem, o lote e as quantidades (`ir.*`).
- **Reprodução (o T6 da 283, `[RN-283.13]`):** L1 2 só em *B-01* bloqueada, L2 2 em *A-01* e 3 em *B-01*, 2 sem lote; itens 4 e 3 separados
  no automático. **Medido (sonda pela rota):** o detalhe manda, por item, `[quantidade_entregavel, saldo_entregavel, saldo_entregavel_proprio,
  saldo_entregavel_lote, saldo_entregavel_lote_proprio]` = `[4,4,4,5,0]` e `[3,3,3,5,0]` (o teto do lote do item sozinho é 5: o L2 inteiro). A
  tela: item 1 = 4 (tira 4 do lote); item 2 = `min(3, 0 + (5 − 0 − 4))` = **1**. Pré-preenche **4 e 1**; a Fila mostra **4 e 0**. A porta, com
  4 e 1: 400 *"⟨material⟩: Localização Z274B-01 está bloqueada"*, nada baixado (`[RN-283.13]` já prova a recusa).

## Decisões

- **B1673** — o contrato proposto no plano da 283, aditivo: o detalhe ganha por item `saldo_entregavel_na_ordem` = a divisão da Fila
  (`dividirTetoDoLote` + `dividirAteABloqueadaNaFila`, as mesmas funções, sem mudar a conta) sobre os itens da requisição, **só** nos itens de
  um material em que a simulação do lote só na bloqueada rodou (a função passa a anotar quais materiais simulou num `Set` opcional; a Fila não
  passa o `Set` e não muda). A tela pré-preenche `min(maxEntregaNaTela(...), saldo_entregavel_na_ordem)`. **Descartado:** (a) trocar
  `quantidade_entregavel`/`saldo_entregavel*` do item pelo número dividido — vários testes os ancoram como "o item sozinho" e a tela os usa
  como teto digitável; (b) refazer a simulação na tela — duplicaria a conta da porta no navegador (já falhou: a tela e a Fila divergiam até a
  251). **Reversível:** sem o campo, a tela faz a conta de antes.
- **B1674** — o máximo digitável (`maxHoje`) **não** muda: o almoxarife ainda pode digitar 1 no item 2, e a porta recusa antes de baixar, com
  a frase do motor (como hoje). **Descartado:** limitar o digitável pelo campo — o número é "na ordem do pedido"; quem entrega só o item 2
  (sem o 1) pode levar mais que o dividido (`[RN-283.13b]`: o item 2 sozinho entrega 2), e o limite o impediria.

- **B1675** *(Fase 2, achado 1)* — falha na conta do campo: o detalhe sai sem ele (log no servidor), não 500. **Descartado:** 500 (o detalhe inteiro deixaria de abrir por causa de um número de pré-preenchimento).

## Regras de negócio

Material com controle de lote, sem série, padrão *P-01*; *B-01* bloqueada. Montagem da 283 (`montarLotes`).

- **RN-285.01** (o T6, C566) — L1 2 só em *B-01*; L2 2 em *A-01* e 3 em *B-01*; 2 sem lote em *A-01*; itens **4** e **3** no automático.
  Detalhe: `saldo_entregavel_na_ordem` **4** e **0**; `quantidade_entregavel` continua **4** e **3** (o item sozinho, como `[RN-283.13]`).
  Entregar o que o detalhe pré-preenche (item 1: 4; item 2 omitido) → **200**, livro `SAIDA L2 4`.
- **RN-285.02** (o caso da RN-283.08) — L1 1 só em *B-01*; L2 1 em *A-01* e 2 em *B-01*; itens **1** e **2**: `saldo_entregavel_na_ordem`
  **1** e **0**; entregar 1 do item 1 → 200.
- **RN-285.03** — Igualdade com a Fila **quando nada foi entregue ainda** *(Fase 2, achado 3: numa segunda rodada o entregável do detalhe passa da caixa e o da Fila não — o campo do item 1 sai maior e o do 2 menor; a porta aceita o do detalhe, nada é recusado — **estava errado**: a Fase 5 reproduziu a recusa, C569)*: nos dois cenários acima, `saldo_entregavel_na_ordem` de cada item é **igual** ao `entregavel` da
  linha da Fila (`GET /api/almoxarifado/fila-separacao`).
- **RN-285.04** — O campo **não vem** quando a regra não vale (a tela faz a conta de antes): (a) o cenário da RN-285.01 com *B-01* livre;
  (b) um item só (o S4 da 283, `[RN-283.02]`); (c) material sem controle de lote, dois itens; (d) um dos itens separado de duas prateleiras
  ('2p', fora como na Fila).
- **RN-285.05** (tela) — Com `saldo_entregavel_na_ordem` 4 e 0 e o teto do item sozinho 4 e 5 (o T6 como o servidor o manda): a janela abre
  com **4** e **vazio**; o um clique manda `[{ item_id: 1, quantidade_atendida: 4 }]` (antes `4` e `1`). O máximo digitável do item 2
  continua o de antes (B1674).
- **RN-285.05b** (tela, *Fase 2, achado 4*) — O item 2 com 0 na ordem e a caixa separada de um lote impedido: ele fica fora do um clique, que **não** se apaga por ele e entrega só o item 1 (entrega parcial, de propósito). Sem o campo, o item 2 entra com 1 e o um clique se apaga com a frase da Etapa 231 (controle).
- **RN-285.08** (*Fase 2, achado 1*) — A conta do campo falhou (erro de leitura): o detalhe responde **200 sem o campo** (a tela faz a conta de antes), nunca 500.
- **RN-285.06** (tela) — Sem o campo, o pré-preenchimento é o de antes (os testes da 135/251 continuam verdes sem mudar uma linha).
- **RN-285.07** (integração pela rota, o último gesto) — O cenário da RN-285.01: abrir o detalhe → calcular o pré-preenchimento como a tela
  (o menor entre a conta da tela e o campo; no T6 a conta da tela é 4 e 1 e o campo 4 e 0, então o menor é o campo — *Fase 2, achado 3: "≤ à conta da tela por construção" estava errado em geral; a tela toma o menor e fica segura*) → `PUT /entregar` com
  ele → 200; antes do conserto, com a conta da tela (4 e 1) → 400 com *"⟨material⟩: Localização Z274B-01 está bloqueada"*, nada baixado.
  Depois, o detalhe do item 2: `quantidade_entregavel` 0 e sem o campo (um item só com entregável).

## Contrato (congelado)

- `GET /api/almoxarifado/requisicoes/:id` — por item, **aditivo**: `saldo_entregavel_na_ordem` (número ≥ 0, 6 casas) só nos itens do material
  em que a simulação rodou (material com controle de lote, sem série, dois ou mais itens com entregável > 0, nenhum com outra prateleira, lote
  em prateleira bloqueada, material que não aceita saldo negativo). Nenhum campo existente muda.
- `GET /api/almoxarifado/fila-separacao` — nada muda.
- `PUT /api/almoxarifado/requisicoes/:id/entregar` — nada muda (a recusa é a de sempre: `"<material_nome>: Localização <código> está
  bloqueada"`, 400, antes de baixar).
- `requisitionService.dividirAteABloqueadaNaFila(db, itens, entregavel, simulados?)` — `simulados` opcional (`Set`) recebe o `material_id`
  de cada material simulado. `requisitionService.anotarEntregavelNaOrdem(db, itensNormalizados)` (nova, só lê): lê `controle_lote`/`controle_serie`
  dos materiais, divide como a Fila e grava o campo nos itens.

## Tasks (sort topológico)

- [x] **T1 (tronco, servidor)** — `56625289` (5 vermelhos sobre HEAD; sabotagens no commit); — teste `server/tests/api/entregaNaOrdemDoDetalhe.api.test.js` (RN-285.01..04, .07), vermelho sobre HEAD;
  `anotarEntregavelNaOrdem` + o `Set` + a rota. Controle positivo por sabotagem (perl, âncora contada, md5).
- [x] **T2 (galho, tela, contra o contrato)** — `41c2ed5e` (2 vermelhos sobre HEAD; RN-285.05b em `22b63d5b`); — `quantidadesIniciaisEntrega` com o campo; teste
  `client/src/components/almoxarifado/RequisicoesEntregaNaOrdem.test.js` (RN-285.05/06). Sabotagem.
- [x] **T3** — sem mudança de código (achados declarados, abaixo); Fase 5 (revisor fresco, adversarial, sondas executadas).
- [x] **T4** — números na seção Verificação; suítes sozinhas; fechamento (`fechar-etapa`, sem 7½ e 8); estimativa.

## Fase 2 (revisor fresco, uma passada, leitura sobre HEAD; nenhuma sonda executada)

Nada que trave. O revisor traçou cada RN até o `PUT /entregar`: o menor por item é seguro (um item anterior levar menos só aumenta o que o
seguinte alcança na simulação: nenhum lote sai do grupo "com livre" e nenhum `cap` diminui); o um clique manda exatamente o pré-preenchido;
nenhuma regressão achada (o campo só diminui).

1. **[média, absorvido — RN-285.08, B1675]** a conta nova sem contrato de erro → o detalhe sai sem o campo. `[RN-285.08]`; sabotagens
   (relançar o erro → 500; não limpar o campo → 99) derrubam o cenário.
2. **[baixa/média, declarado — D (285) 1]** a simulação trata a parte guardada de cada item como saída da origem; a janela abre o item no
   automático quando a origem não cobre (`lote_separacao_nao_cobre`), não está entre as opções, ou a quantidade passa da parte planejada — aí
   a baixa automática é maior que a simulada e pode chegar ao lote só na bloqueada. A Fila tem o mesmo limite (não é regressão).
3. **[baixa, absorvido — redação]** RN-285.03 e RN-285.07 afirmavam mais do que vale (acima).
4. **[baixa, absorvido — RN-285.05b]** efeito visível sem regra: o item com 0 deixa de apagar o um clique pela origem impedida dele.

## Fase 5 (revisor fresco, adversarial, sondas executadas e apagadas)

Diferencial pela rota: 950 cenários aleatórios (cada um montado duas vezes da mesma semente; o pré-preenchimento antigo num, o novo — o menor
entre a conta da tela, replicada, e o campo — no outro): antigo 790 aceitos / 52 recusados, novo 804 / 38; **nenhum caso em que o antigo passava e o
novo é recusado, nenhum em que o novo é maior**; 14 passaram de recusados a aceitos. O JSON do detalhe sem o campo é idêntico ao de antes (5/5);
30 itens de 3 materiais: 725 consultas contra 667 (+9%), ~180 ms contra ~160 ms.

1. **[média, reproduzido, declarado — C569, D (285)]** segunda rodada: *L2* 3 em *A-01* e 2 em *B-01*, *L1* 1 em *A-01* e 2 em *B-01*; item 1 (4)
   separado 2 de *A-01*/L2 e 1 já entregue; item 2 (3) no automático; *B-01* bloqueada → o campo é 3 e 2 (o mesmo pré-preenchimento de antes) e a
   porta recusa (E2, "faltam 2"), nada sai; a Fila (1 e 2) passa. Causa: sozinho o item 1 não tem teto do lote (null), então `dividirTetoDoLote` não
   conta o automático dele; e a simulação trata o lote que começa livre como saindo inteiro, enquanto `conferirAutomaticoPeloLote` não deixa sair
   a parte bloqueada. **Não é regressão** (antes, igual). **Não corrigido aqui:** a correção é rodar a própria prévia da porta no detalhe (precisa
   dos mapas de origem que a entrega monta) — a próxima tarefa. A nota da Fase 2 sobre a RN-285.03 ("nada é recusado") **estava errada**.
2. **[baixa, reproduzido, anterior — C570]** origem da separação numa prateleira bloqueada depois: o pré-preenchimento inclui o item e a porta
   recusa ("não serve mais"); o um clique não se apaga (a 231 olha só o lote).
3. **[baixa, teste]** `preenchido()` do `[RN-285.07]` manda o campo sozinho, não o menor com a conta da tela — no T6 os dois coincidem (4 e 0); o
   menor é provado no teste da tela. A RN-285.03 compara duas saídas da mesma função (prova a fiação, não a conta) — a conta é provada pela entrega
   200 da .01/.02/.07.
- Tentado e não quebrou: o campo ausente sem bloqueada, sem lote, com um item, com o item de duas prateleiras; outras requisições com partes do
  mesmo lote (284); validades; a falha da conta (200 sem o campo).

## Divergências do plano

- A nota da Fase 2 sobre a segunda rodada **estava errada** (Fase 5, C569).
- RN-285.08 e RN-285.05b nasceram na Fase 2; B1675 idem.
- O caso (d) da RN-285.04 não chegava à exclusão do item de duas prateleiras na 1ª montagem (o item 2 sozinho entregava 0); corrigido antes do
  commit, com a premissa no teste.

## Retro (4 números)

- Rodadas de correção até verde: 1 (Fase 2 — o 500 da conta; Fase 5 — só declarados).
- Achados: Fase 2 — 4 (1 absorvido em código, 1 em prova, 1 de redação, 1 declarado); Fase 5 — 3 (1 reproduzido e declarado, 1 anterior, 1 de teste).
  Nenhum ruído.
- Paralelismo: tronco e galho no mesmo executor, em sequência (o galho só consome o campo); as revisões rodaram em paralelo com a execução e a
  documentação.
- Defeito que escapou: (preencher na etapa seguinte). Da 284: nenhum apontado.

## Próxima tarefa detalhada — C569: o número junto da janela pela própria prévia da entrega

- **O defeito:** numa segunda rodada (item que já entregou parte e pode passar da caixa), `saldo_entregavel_na_ordem` repete o pré-preenchimento de
  antes e a porta recusa junto (E2) — a simulação da 283 trata o lote que começa em prateleira livre como saindo inteiro, e a conferência do
  automático pelo lote (`conferirAutomaticoPeloLote`/`cabeDoAutomaticoPeloLote`) não deixa sair a parte bloqueada. Cenário reproduzido na Fase 5
  acima.
- **Caminho proposto:** extrair da entrega (`requisitionService`, ~3600–3660 e o que monta `origemPorItem`, `origemGuardada` e
  `parteQueFicaPorItem`) uma prévia pura de leitura que recebe as quantidades candidatas e devolve a recusa (ou null); no detalhe, partindo do
  menor de hoje, baixar do último item até a prévia passar. Contrato: o mesmo campo, aditivo; a Fila poderia usar a mesma prévia depois.
- **Pontos de atenção:** a prévia hoje roda dentro das duas travas da entrega; no detalhe roda sem trava (só lê, como o resto do detalhe). Custo:
  algumas leituras por tentativa — limitar as tentativas aos itens do material simulado.
- **Já pronto, não reabrir:** o campo, a tela (o menor), o fallback sem o campo (B1675).
- Candidatos depois: **C570** (o um clique apagado também pela prateleira da origem bloqueada), **C568**, **C567**.

## Pontos de atenção

- Só lê, sem trava (o detalhe e a Fila leem sem trava, como antes). Nenhuma trava nova.
- O campo é "na ordem do pedido": quem entrega só um item de trás pode levar mais (B1674).
- O item com outras prateleiras ('2p') fica fora como na Fila (C568 continua).

## Verificação (rodada depois de `22b63d5b`, cada suíte sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **699/703 arquivos OK**; os 4 que falham são os aceitos, de outro desenvolvedor
  (`listasNotificacoesPortao`, `propostaBilingueTemplate`, `propostaModeloPortao`, `propostaPdfExigeLogin`) — nenhum do almoxarifado.
  `entregaNaOrdemDoDetalhe.api.test.js` **6/6** dentro dela.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0.
- Cliente: Jest **271/271 suítes, 3495/3495 testes** (`--maxWorkers=2`, sozinho); `CI=true npx react-scripts build`: *Compiled successfully*.
