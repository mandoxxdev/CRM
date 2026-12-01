# Etapa 284 — A peça separada de outra prateleira fica guardada (D (270) 1, B1643)

> Item **12** do andamento de 30/11 (`docs/estimativas/2026-11/andamento_2026-11-30_proximos-passos.txt`, 2h30). Estimativa
> `docs/estimativas/2026-12/estimativa_2026-12-01_peca-de-outra-prateleira-guardada.md` (`bbc0e705`). Feature
> `specs/modulo-almoxarifado/05-separacao-picking`.
> **Fatia visível:** na janela de separação de outra requisição, o "Sai de" de *B-02* passa a mostrar a sobra sem as peças que a primeira
> requisição separou de lá, e separar essas peças é recusado com a frase de "separado para outra requisição" que já existe para a origem.

## Fase 0 — medido (sobre `271ee337`)

- **Não resolvido por etapa posterior.** As etapas 271–283 só leem `partes_separacao_almoxarifado` no teto da 283 (`tetoAteABloqueada` e
  `dividirAteABloqueadaNaFila` devolvem "o número de antes" para item com outras partes). Nenhuma guarda soma as partes.
- **A guarda contra outras requisições** é a origem do item (`PARTE_ORIGEM_SQL`). Leitores:
  - `parteGuardadaDeOutras` (via `memoParteGuardadaDeOutras`): a aceitação e a divergência da separação com endereço; o "Sai de" da entrega
    (`checarOrigemItem`, `mensagemSeparadoDeOutras`).
  - `parteGuardadaDeOutrasPorPar`: a sobra do "Sai de" (`GET /estoque/:id/saldos`, `separado_outras`/`sobra`) e o dreno do motor
    (`syncSaldoLocalizacaoPadrao`, Etapa 253/254: a 1ª passada não drena a parte guardada).
  - `guardadoNoLoteDeOutras`: a separação só pelo lote e o lote com peça presa, o `lote_livre` do "Sai de", o teto da origem
    (`origemDaSeparacaoNaoServe`), a entrega (3484), o Bloquear do lote (`lotService` 756), o ajuste (`stockService` 207) e o estorno (3439).
  - `lotesParaOAutomatico` / `claimSemLoteLevaGuarda` (`fatiasSemLoteParaOAutomatico`): o automático da entrega (todas as requisições, a
    desta pela conta da entrega — `guardaQueConta`).
  - `livreDaParteNaEntrega`: a sub-passada '2p' (as outras prateleiras do próprio item).
  - `lerDadosDaColeta` (`planejadoPorPar`): a dica da Fila.
  - Ficam **de fora** (são da própria requisição): `guardaDosIrmaosNoPar`, `proprias` (3477), os irmãos de `origemDaSeparacaoNaoServe`, o
    `pedidoSeparacao` da separação. E `outrasCaixasNoMaterial` (a frase da E2, só lote em prateleira bloqueada/sem endereço) e as séries
    (`stockService` 1106 — série não tem outra parte, B1645).
- **Testes que afirmam o contrário hoje:** `separarDeDuasPrateleiras` `[RN-270.05]` (R2 separa de B o que R1 separou de lá) e
  `[RN-270.12]` (o cenário "B sem as peças livres" é montado com R2 separando de B depois de R1).

## Decisões

- **B1669** — as outras prateleiras entram na **mesma** conta de "separado para outra requisição" da origem: uma tabela derivada
  (`itensEPartesSql`) junta às linhas dos itens uma linha por outra prateleira **efetiva** (a régua `partesEfetivas`: limitada ao que sobra
  da caixa depois da origem, na ordem do id), com as colunas que `PARTE_ORIGEM_SQL` lê (endereço → `origem_separacao_id`, lote →
  `lote_separacao_id`, a quantidade efetiva como caixa e como parte) e **id negativo** (nunca casa com os mapas da entrega, que são por item).
  Valem **só contra outras requisições**: nos leitores "de outras" o filtro `requisicao_id <> ?` já tira a própria; nos do automático as
  partes entram **só quando a chamada diz qual é a requisição** (`requisicaoId`), e as dela ficam fora. **Descartado:** contar também contra
  os irmãos da mesma requisição (a '2p' da própria entrega passaria a se descontar — recusa nova sem nada errado; e a 270 já tira cada parte
  do próprio item antes de qualquer automático) e reescrever cada leitor somando linhas (o caminho que a 270 descartou: dez consultas
  divergindo). **Reversível** (sem a tabela derivada, tudo como antes).
- **B1670** — leitor do automático **sem** a requisição (nenhum chamador hoje fora dos que passam a mandar) não soma as partes: o padrão
  seguro é o de antes, nunca uma recusa nova.
- **B1671** *(Fase 2, achado 2)* — a separação semeia no acumulado do par as outras prateleiras **efetivas** da própria requisição (como já
  semeava as origens): o mesmo item ou um irmão não separa de novo as peças que já estão na caixa. A entrega não muda.
- **B1672** *(Fase 5, achado 1)* — lote com a outra prateleira de uma requisição e saldo numa linha sem endereço: a entrega automática de outra
  requisição é recusada (E2) mesmo quando a linha cobre — a regra que já valia para a origem. **Descartado:** simular o claim do lote (muda a
  regra da origem também). Recusa nova, antes de baixar; declarada (D (284) 6).

## Regras de negócio

Cenário base (sem lote): *A-01* 3, *B-02* 3, padrão *P* 10. **R1** pede 8; separa 3 de *A-01* (a origem) e 2 de *B-02* (a outra
prateleira). **R2** pede 3 do mesmo material.

- **RN-284.01** — R2 separa **2** escolhendo *B-02* → **400**, a frase de sempre do separado para outra requisição (literal lida do código
  na T1, `mensagemSeparadoDeOutras`, gesto separação, citando R1 e "sobra 1"). R2 separa **1** de *B-02* → 200. **Antes:** 200 com 3.
- **RN-284.02** — `GET /api/almoxarifado/estoque/:materialId/saldos?requisicao_id=<R2>` → linha *B-02*: `separado_outras` **2**, `sobra`
  **1** (antes 0 e 3). Com `requisicao_id=<R1>` → a parte de R1 não conta (0 e 3). Sem `requisicao_id` → conta (2 e 1).
- **RN-284.03** — R2 separado no automático (sem endereço, 3); a entrega de R2 com "Sai de" *B-02* 2 → 400, a frase do gesto entrega
  (literal na T1), **nada baixado**. Com 1 → 200.
- **RN-284.04** — R2 separado no automático; a entrega de um clique de R2 tira do automático **sem levar as 2 de R1 em *B-02*** quando o
  resto cobre (o automático sem lote por endereço, Etapa 207: fatias). Depois a entrega de um clique de R1 (5) tira 3 de *A-01* e 2 de
  *B-02* (a '2p' da 270). Montagem: sem padrão, *B-02* a maior linha (o claim de hoje tiraria de *B-02*).
- **RN-284.05** — O mesmo com lote: material com controle de lote, *A-01*/L1 3, *B-02*/L1 4, *C-03*/L1 3; R1 separa 3 de (*A-01*, L1) e 2
  de (*B-02*, L1); R2 (3, automático) entrega → não tira de (*B-02*, L1) as 2 de R1 (a guarda por par do `lotesParaOAutomatico`, Etapa 197
  M1); R1 entrega 5 → 3 de *A-01*, 2 de *B-02*.
- **RN-284.06** — Vale só a parte **efetiva**: R1 entrega 4 de um clique (3 de *A-01*, 1 de *B-02*) → *B-02* fica com 2 físicos e a
  parte de R1 com 1 → R2 separa 2 de *B-02* → 400; 1 → 200. R1 cancelada (ou excluída) → a guarda some (caixa viva, B1331): R2 separa 2.
- **RN-284.07** — **Não** vale contra a própria requisição: R1 com um segundo item do mesmo material separa 1 de *B-02* → 200 (como
  hoje); as provas da 270 (a '2p', a entrega parcial, a devolução à prateleira) continuam verdes sem mudar uma linha.
- **RN-284.08** — A dica da Fila de R2 não manda buscar em *B-02* as peças que R1 separou de lá (`planejadoPorPar` soma as partes): *B-02*
  aparece com 1 livre.
- **RN-284.09** — As portas do motor que já respeitam a origem de outra requisição passam a respeitar a outra prateleira pela mesma conta
  (nada novo no código delas): o Bloquear do lote não oferece as peças de R1 em (*B-02*, L1) como livres (`lotService` — a conta do
  "livre" do lote). Uma prova pela rota.
- **RN-284.10** — Integração (separar → entregar → excluir): R1 (A 3 + B 2) e R2 (3); R2 tenta 3 de *B-02* (400); R1 entrega tudo (3 de A,
  2 de B); R2 separa 1 de *B-02* (o que sobrou lá) → 200 *(Fase 2, achado 3: o plano dizia "R2 entrega no automático" antes — R2 ficaria
  sem pendente e *B-02* com 1; **estava errado**, o teste segue esta forma)*; excluir R1 devolve 3 a *A-01* e 2 a *B-02* (o estorno por linha,
  RN-270.15). Pela rota **e** pelo serviço (`separarRequisicao`).
- **RN-284.11** *(Fase 2, achado 1)* — A parte de R1 num lote diferente do da origem (A/L0 3 origem, B/L1 2 parte) com o resto do L1 numa linha
  sem endereço (ou prateleira bloqueada): a entrega automática de R2 é **recusada antes de baixar** com a E2 de sempre
  (`fraseEntregaGuardaDeOutra`): *"⟨material⟩: não é possível entregar 3 UN — faltam 3 UN em lote que pode sair. O resto do lote L1 está
  separado na caixa de ⟨R1⟩ ou em prateleira bloqueada ou sem endereço. Desbloqueie a prateleira ou transfira as peças para uma prateleira
  livre, ou nada sai deste material."* Antes da correção: 200 com a linha sem lote em −3.
- **RN-284.12** *(Fase 2, achado 2; B1671)* — A própria requisição não separa de *B-02* mais do que *B-02* tem: parte 2 + irmão com origem 1
  (*B-02* 3) → a 2ª rodada do item 1 escolhendo *B-02* → 400 *"⟨material⟩: O saldo em B-02 (0) não cobre a quantidade (1) — a saída tiraria de
  outros endereços"*; R2 vê *B-02* com `separado_outras` 3 e `sobra` 0. Fecha a **D (270)** 7.
- **RN-284.13** *(Fase 2, achado 5)* — Padrão bloqueada (277/278): a prévia e a baixa sem lote leem a mesma guarda → R2 (4) entrega 3 de *B-02*
  e 1 de *C-03* (fatias por endereço), 200.
- **RN-284.14** *(Fase 5, achado 2)* — *B-02* 3 com a parte de R1 (2) e a de R3 (1); saída avulsa de 1 de *B-02* → a entrega de R1 tira 1 de
  *B-02* (o livre lá sem a parte de R3) e o resto no automático; *B-02* fica com 1.
- **RN-284.15** *(Fase 5, achado 3)* — R2 entrega escolhendo só o lote *L1* (sem prateleira): sai das prateleiras do lote sem as 2 de R1 em
  *B-02*; R1 entrega 3 de *A-01* e 2 de *B-02*.

## Contratos (congelados)

- Nenhum campo novo, nenhuma rota nova, nenhuma frase nova: as recusas são as de sempre (`mensagemSeparadoDeOutras`, a do lote, a da
  entrega). `GET /estoque/:id/saldos`: `separado_outras` e `sobra` passam a contar as outras prateleiras (aditivo no número).
- `requisitionService.itensEPartesSql({ semPartesDe })` → string SQL `( ... ) ` com as colunas `id, requisicao_id, material_id,
  origem_separacao_id, lote_separacao_id, quantidade_separada, quantidade_entregue, quantidade_atendida, quantidade_origem_separacao`
  (item: as do item; parte: `-p.id`, a do item, a do item, `p.localizacao_id`, `p.lote_id`, q, 0, 0, q). `semPartesDe` (inteiro) tira as
  partes daquela requisição; `undefined` = todas.
- `lotesParaOAutomatico(db, m, saiu, fica, { todos, requisicaoId })`, `claimSemLoteLevaGuarda(..., tiradoPorLoc, requisicaoId)`,
  `fatiasSemLoteParaOAutomatico(..., tiradoPorLoc, requisicaoId)`, `livreDaParteNaEntrega(..., requisicaoId)`, `fatiasDoSoLote(...,
  requisicaoId)`, `lotesAteABloqueada(..., tirado, requisicaoId)`: sem `requisicaoId`, sem partes (B1670). `cabeDoAutomaticoPeloLote` lê a
  requisição de `itensDaEntrega[0].item.requisicao_id`.

## Tasks (sort topológico)

- [x] **T1 (tronco, servidor)** — `704b7749`; Fase 2 `e080284e` (RN-284.11 a .13 novas) — `itensEPartesSql`; os três leitores "de outras" e a dica da Fila (RN-284.01/02/03/06/08/09); o
  automático, a '2p' e o teto com a requisição (RN-284.04/05/07); `[RN-270.05]` e `[RN-270.12]` reescritos (com nota). Teste novo
  `server/tests/api/outraPrateleiraGuarda.api.test.js` (RN-284.01..10, rota e serviço). Controle positivo por sabotagem (perl, âncora
  contada, md5).
- [x] **T2** — `b75021ac`. Fase 5 (revisor fresco, adversarial, sondas executadas) — dois cenários novos; um achado declarado (B1672).
- [x] **T3** — suítes sozinhas; fechamento (`fechar-etapa`, sem 7½ e 8); estimativa.

Sem tela: a janela já mostra `sobra`/`separado_outras` e as frases. T1 é tronco único (o motor).

## Pontos de atenção

- Tudo lido dentro das travas que cada porta já segura (a separação e a entrega: por requisição → por material); nenhuma trava nova, a ordem
  não muda. As partes só mudam dentro dessas seções (a separação grava, a entrega/devolução regravam, a exclusão apaga).
- O id negativo da parte é de propósito: `guardaQueConta` e os mapas da entrega são por item; a parte de outra requisição conta inteira.

## Fase 2 (revisor fresco, uma passada, sondas executadas e apagadas)

1. **[alta, reproduzido, absorvido — RN-284.11]** `outrasCaixasNoMaterial` (a E2) fora da lista → a falta saía sem lote (−3). → lê a tabela
   derivada sem as partes da própria requisição. `e080284e`.
2. **[média, reproduzido, absorvido — RN-284.12, B1671]** a separação semeava só as origens da própria requisição → a parte inflava acima do
   físico e guardava demais contra as outras. → semeia as partes efetivas. `e080284e`.
3. **[média, reproduzido — o plano estava errado]** RN-284.10 inexequível como escrita → corrigida acima (o teste já seguia a forma certa).
4. **[baixa]** RN-284.04/.05: a montagem tem de ter *B-02* a maior linha **e** menor que pedido de R2 + parte de R1 (com folga, passa sem a
   mudança). O teste usa *B-02* 5, R2 4, parte 2 — a sabotagem S1 derruba os dois.
5. **[baixa, absorvido — RN-284.13]** prévia da padrão e baixa sem lote com a requisição por posição → cenário que trava as duas.
   **Premissa errada do plano:** "série não tem outra parte" — a separação grava a parte para qualquer material com endereço; a saída por série
   (`fatiasDaSerieNaSaida`, `fatiasDaSerieSemLote`) não lê as partes (pode levar a peça; sem recusa nova nem estoque preso) — declarado,
   **D (284)** 2. A dica da Fila conta também as partes da própria requisição (como conta a origem própria) — declarado. O aviso por lote
   `contarSeparadoPendenteDoLote` não conta parte (só aviso) — declarado.
6. **[baixa, documentação]** os "Pontos de atenção" da 270 e a consequência da B1643 ficam errados — corrigidos à vista no fechamento.
- **Anterior a esta etapa (registrado como C568):** L1 com a parte de R1 em *B* e uma prateleira bloqueada: a entrega de R1 respondeu 400
  *"Localização X está bloqueada"* depois de baixar A/L0 3 — o material com '2p' fica fora da prévia da 283 (declarado lá).

## Fase 5 (revisor fresco, adversarial, sondas executadas contra a base `464b3612`; sondas apagadas)

1. **[média, reproduzido, declarado — B1672, D (284) 6]** Lote com a outra prateleira de R1 (*B*/L1) e saldo do L1 numa linha sem endereço: a
   entrega automática de R2 é recusada (E2) mesmo quando a linha sem endereço cobre (B 3 / sem endereço 2, pede 2; B 2 / 5, pede 3) — antes
   passava, tirando da linha sem endereço. Causa: a regra do automático com lote (Etapa 197 M1) — lote com guarda sai só pelas prateleiras. O
   revisor reproduziu a mesma recusa na base com a **origem** de R1 em *B*/L1: a regra é anterior; o alcance às partes é novo. Mantido igual
   (nada baixa; a frase manda transferir). O comentário do `[RN-284.11]` dizia que sem a correção a falta ia sem lote — verdade só no `704b7749`;
   corrigido.
2. **[média, lacuna de teste, absorvido — RN-284.14]** tirar a requisição da '2p' (`livreDaParteNaEntrega`) não derrubava nada. `b75021ac`.
3. **[média, lacuna de teste, absorvido — RN-284.15]** tirar a requisição do só lote (`fatiasDoSoLote`) não derrubava nada. `b75021ac`. Também
   sem prova: a requisição em `tetoAteABloqueada` e na prévia do só lote (~3557) — o revisor não achou mudança de comportamento por elas.
4. **[baixa]** a premissa de série — já corrigida (D (284) 2).
- Tentado e não quebrou: duas requisições com partes no mesmo lugar (a frase cita as duas), parte no mesmo par da origem de outra, frações
  (0,666668 recusado, 0,666667 aceito), entrega de R2 pela própria origem com a parte de R1 no mesmo lugar, prateleira bloqueada depois da
  separação (igual à base), devolução à prateleira de 1 e de 2, exclusão depois de entrega parcial, cancelamento com caixa, irmãos, ajuste com e
  sem lote, estorno de entrada, saída avulsa e transferência (iguais à base).

## Divergências do plano

- **RN-284.10** — a forma do plano era inexequível (Fase 2, achado 3); o teste seguiu a forma certa desde o início.
- **Leitores:** o plano deixava `outrasCaixasNoMaterial` de fora — entrou (Fase 2, achado 1); a separação da própria requisição ganhou a semeadura
  das partes (B1671, achado 2). A premissa "série não tem outra prateleira" **estava errada** (D (284) 2).
- **B1672** — decisão nova da revisão final (recusa nova declarada, não corrigida).

## Retro (4 números)

- Rodadas de correção até verde: 2 (Fase 2 — a E2 e a semeadura; Fase 5 — só provas).
- Achados: Fase 2 — 6 (3 reproduzidos e absorvidos, 1 RN errada, 2 de leitura/documentação); Fase 5 — 4 (1 reproduzido e declarado, 2 lacunas de
  teste absorvidas, 1 já corrigido). Nenhum ruído.
- Paralelismo: um executor (tronco único, o motor); as duas revisões rodaram em paralelo com a documentação e as suítes parciais.
- Defeito que escapou: (preencher na etapa seguinte). Da 283: nenhum apontado.

## Verificação (rodada depois de `b75021ac`, sozinha)

- `npm run test:api` (`NODE_OPTIONS=--max-old-space-size=4096`): **695/702 arquivos OK**. Os 7 que falharam: os 4 aceitos, de outro
  desenvolvedor (`propostaBilingueTemplate`, `propostaPdfExigeLogin`, `listasNotificacoesPortao`, `propostaModeloPortao`), e 3 por
  `connect ENOBUFS 127.0.0.1` (falta de porta local no Windows durante a rodada longa) — `ajusteEnderecoCaixa` 15/0, `comprasCadastroMaterial`
  12/0 e `epiIdempotencia` 7/0 rodados de novo sozinhos, verdes. Nenhum do almoxarifado falhou por asserção.
- `npm run test:almoxarifado`: **44 passou, 0 falhou**. `test:validation` 4/0, `test:safealter` 3/0, `test:sqlite` 16/0 (sobre `704b7749`).
- `outraPrateleiraGuarda.api.test.js` **18/18**; antes, os 106 arquivos de separação/entrega/origem/coleta/fila/sobra/caixa sobre `704b7749`:
  106/106.
- Cliente: não mudou nesta etapa (nem o Jest nem o build foram rodados — nada a verificar ali).

## Próxima tarefa detalhada — C566: a janela de entrega do detalhe pré-preenche o que a Fila mostra

A "próxima" do plano da 283 continua valendo (esta etapa não a tocou):

- **O defeito:** `quantidadesIniciaisEntrega` (`client/src/components/almoxarifado/RequisicoesList.js`) divide `saldo_entregavel_lote` (o teto do
  item **sozinho**) entre os irmãos do mesmo material somando o que cada um tira; com o lote só na prateleira bloqueada, a 2ª baixa pode encontrar
  um lote drenado (o T6 da 283) e a soma promete mais do que a porta aceita junto (sugere 4 e 1; a Fila já mostra 4 e 0).
- **Contrato proposto (aditivo):** `GET /api/almoxarifado/requisicoes/:id` ganha por item `saldo_entregavel_na_ordem` (número, só quando a regra
  vale) = o resultado de `dividirAteABloqueadaNaFila` sobre os itens da requisição na ordem do pedido (a mesma função da Fila, sem mudar). A tela
  pré-preenche `min(maxEntregaNaTela(...), saldo_entregavel_na_ordem)`; o máximo digitável (`maxHoje`) não muda — digitar acima continua recusado
  pela porta, antes de baixar.
- **Pontos de atenção:** os campos do item sozinho (`quantidade_entregavel`, `saldo_entregavel*`) não mudam (vários testes os ancoram); Jest da
  tela (`RequisicoesList`) com `</dev/null`, nomes pela linha `● describe › teste`; o item com outras prateleiras ('2p') fica fora como na Fila.
  Desde a 284, `lotesAteABloqueada` recebe a requisição (as outras prateleiras das **outras** requisições descontam): `dividirAteABloqueadaNaFila`
  já passa `doMat[0].requisicao_id` — a rota do detalhe deve chamar com as linhas cruas dos itens (com `requisicao_id`).
- **Já pronto, não reabrir:** a prévia da porta (`simularAteABloqueada`), o teto do item sozinho (`tetoAteABloqueada`), a divisão da Fila e a
  guarda das outras prateleiras (esta etapa).
- Candidatos depois: **C568** (o item de várias prateleiras fora da conferência antes da baixa — recusa depois de baixar a primeira) e **C567**.
