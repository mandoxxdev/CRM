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
- **RN-284.10** — Integração (separar → entregar → excluir): R1 (A 3 + B 2) e R2; R2 tenta *B-02* (400), entrega no automático; R1
  entrega tudo (3 de A, 2 de B); R2 separa de *B-02* agora livre → 200; excluir R1 devolve 3 a *A-01* e 2 a *B-02* (o estorno por linha,
  RN-270.15). Pela rota **e** pelo serviço (`separarRequisicao`).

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

- [ ] **T1 (tronco, servidor)** — `itensEPartesSql`; os três leitores "de outras" e a dica da Fila (RN-284.01/02/03/06/08/09); o
  automático, a '2p' e o teto com a requisição (RN-284.04/05/07); `[RN-270.05]` e `[RN-270.12]` reescritos (com nota). Teste novo
  `server/tests/api/outraPrateleiraGuarda.api.test.js` (RN-284.01..10, rota e serviço). Controle positivo por sabotagem (perl, âncora
  contada, md5).
- [ ] **T2** — Fase 5 (revisor fresco, adversarial, sondas executadas).
- [ ] **T3** — suítes sozinhas; fechamento (`fechar-etapa`, sem 7½ e 8); estimativa.

Sem tela: a janela já mostra `sobra`/`separado_outras` e as frases. T1 é tronco único (o motor).

## Pontos de atenção

- Tudo lido dentro das travas que cada porta já segura (a separação e a entrega: por requisição → por material); nenhuma trava nova, a ordem
  não muda. As partes só mudam dentro dessas seções (a separação grava, a entrega/devolução regravam, a exclusão apaga).
- O id negativo da parte é de propósito: `guardaQueConta` e os mapas da entrega são por item; a parte de outra requisição conta inteira.
