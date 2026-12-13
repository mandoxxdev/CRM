# Almoxarifado — Etapa 348: o motivo da lista na decisão da não conformidade (feature 01, D (341) 1, 5ª fatia)

> Fonte: "Próxima tarefa detalhada" do plano da Etapa 347, item 2 (inventário **ou** não conformidade — a que coubesse em até 1h). Feature 01
> (🟡). Estimativa: `docs/estimativas/2026-12/estimativa_2026-12-13_motivo-da-lista-na-nao-conformidade.md` (`1e328400`, 1h). Letra B:
> **B1744** a **B1748** (`docs/almoxarifado-novidades-por-etapa.md`).

## Medição (Fase 0, 13/12/2026) — as duas candidatas

- **Não conformidade (escolhida, ~1h):** `POST /api/almoxarifado/nao-conformidades/:id/decidir` (`auth`, `requirePermission('decidir_nao_conformidade')`
  — ADMINISTRADOR e QUALIDADE —, **sem** `validate`, `extended.js` ~1324) → `nonConformityService.decidirNaoConformidade(db, user, id, body)`.
  Obrigatórios: `decisao` (uma das seis de `NC_DECISOES`) e `justificativa`. Só `ACEITAR` e `ACEITAR_SOB_DESVIO` (`DECISOES_QUE_LIBERAM`) mexem no
  saldo, e só na NC **automática de inspeção** (`efeitoPrevisto` → `LIBERAVEL`): `executarLiberacao` chama o motor com `tipo: 'DESBLOQUEIO'`,
  `motivo: MOTIVO_LIBERACAO` (*"Liberação por não conformidade"*, fixo) e `justificativa` = a da decisão, **sob** `trava.comLockDoMaterial`. A recusa
  do estorno (`stockService.js` ~3562) casa `tipo === 'DESBLOQUEIO' && motivo === MOTIVO_LIBERACAO_NC` — o motivo do lançamento não pode mudar
  (B1736). `motivo_id` no body hoje: **ignorado**. O tipo DESBLOQUEIO **já está** no cadastro desde a Etapa 346 (`TIPOS_DE_MOTIVO`, 18) — o cadastro
  não muda. Tela: o modal *Decidir* de `NaoConformidadesAlmoxarifado.js` (select de decisão + justificativa; `FORM_DECISAO_VAZIO`).
- **Inventário (fica de fora, ~1h30):** `PUT /api/almoxarifado/conferencias/:id/concluir` (rota de `routes/almoxarifado.js` ~1981, sem serviço):
  uma `justificativa_ajuste` para a conferência inteira, o `AJUSTE_INVENTARIO` gravado por item sob `comLockDosMateriais` com `motivo: "Ajuste de
  conferência <número>"`. `AJUSTE_INVENTARIO` é tipo **dedicado** (`TIPOS_DEDICADOS`): **não** está no cadastro de motivos (não é um dos 15 da rota) —
  pediria tipo novo (o `/tipos` dos congelados das Etapas 344 a 347 passa de 18 para 19), a aba tirando-o da obrigatória, a regra na rota e um
  campo no modal de conclusão. Passa do limite de 1h.

## Decisões

- **B1744 — a não conformidade e não o inventário** (medição acima). **Descartado nesta etapa:** o inventário (fica como próxima fatia).
- **B1745 — o motivo é julgado contra DESBLOQUEIO, que o cadastro já tinha** (o tipo da linha que a liberação grava). `TIPOS_DE_MOTIVO`, `/tipos` (18)
  e a aba não mudam. **Descartado:** um tipo novo *"liberação por NC"* (o lançamento é um DESBLOQUEIO; o relatório e o Histórico já o agrupam assim).
- **B1746 — complemento OPCIONAL, só nas decisões que liberam.** `motivo_id` com `DEVOLVER`, `SUBSTITUICAO`, `ANALISE_ENGENHARIA` ou `SUCATEAR` →
  400 *"O motivo da lista só vale para Aceitar ou Aceitar sob desvio"* (não some calado, como sumia na devolução antes da 347). Em Aceitar que **não**
  move saldo (NC manual, sem bloqueio, já liberada), o motivo é julgado e não vai a lugar nenhum: não há lançamento. **Descartado:** ignorar nas
  outras decisões (o id sumiria sem aviso); gravar o id na NC (coluna nova — a próxima fatia, se a operação pedir).
- **B1747 — julgado no serviço, antes de ler a NC e antes da trava; o `motivo` do lançamento continua fixo.** `resolverMotivoDaLiberacaoNc(db, dados)`
  (`validarMotivoDoTipo(..., 'DESBLOQUEIO')`, as literais da Etapa 66) devolve o id e *"Nome — justificativa"*; `executarLiberacao` passa essa
  justificativa ao motor e o id pelo 4º argumento (`motivoIdDoCadastro`). `motivo` = `MOTIVO_LIBERACAO` sempre (a recusa do estorno continua casando).
  A NC guarda a justificativa como digitada. **Descartado:** o id nos params (o motor reescreveria `motivo` com o nome e o estorno passaria a ser
  aceito — o furo que a B1736 fecha).
- **B1748 — na tela, *"Motivo da lista (opcional)"* (`#nc-motivo-lista`) aparece só com Aceitar/Aceitar sob desvio, numa NC automática de inspeção, e
  quando há motivos ativos de DESBLOQUEIO** (busca `?tipo=DESBLOQUEIO` ao abrir o modal; vazia ou falha → o modal de antes). Trocar para outra decisão
  esconde o campo e o envio não leva o id. **Descartado:** escolha obrigatória com *"Outro"* (a justificativa já é o texto obrigatório).

## Regras (RN-348.xx)

- **RN-348.01** — Aceitar / Aceitar sob desvio com `motivo_id` de motivo ativo de DESBLOQUEIO → 200, LIBERADA; o DESBLOQUEIO grava `motivo_id`,
  `motivo` = *"Liberação por não conformidade"*, `justificativa` = *"Nome — justificativa"*; a NC guarda a justificativa digitada (aparada).
- **RN-348.02** — O estorno dessa liberação continua 400 (*"Liberação por não conformidade não pode ser estornada…"*).
- **RN-348.03** — Recusas 400, nada decidido nem liberado: formato, inexistente, desativado, *"não serve para movimentação do tipo DESBLOQUEIO"* e
  *"O motivo da lista só vale para Aceitar ou Aceitar sob desvio"*. `Decisão inválida` e a justificativa obrigatória continuam primeiro.
- **RN-348.04** — Sem `motivo_id` (ausente ou null), como antes.
- **RN-348.05** — Aceitar numa NC manual com `motivo_id`: julgado (o inválido é 400), o válido decide sem lançamento.
- **RN-348.06** — O Histórico filtrado pelo motivo traz a liberação; *Movimentações por motivo* a conta (linha Desbloqueio).
- **RN-348.07** — Tela: o campo só nas condições da B1748; escolhido → o envio leva `motivo_id` (número); sem escolher, decisão que não libera, lista
  vazia ou busca que falha → o envio de antes.

## Contrato (congelado)

`POST /api/almoxarifado/nao-conformidades/:id/decidir` — `decidir_nao_conformidade`.

- Corpo: o de hoje + `motivo_id?` (inteiro positivo, motivo ativo de DESBLOQUEIO; só com ACEITAR / ACEITAR_SOB_DESVIO).
- **200** como hoje. **400** com as literais da RN-348.03.

## Tasks (todas `tronco`, sequenciais — uma pessoa)

- [x] **T1** — servidor: `motivoDaNaoConformidade.api.test.js` (vermelho), `resolverMotivoDaLiberacaoNc`, serviço. Controle positivo. — `31b1706a`.
- [x] **T2** — tela: `NaoConformidadesMotivoDaLista.test.js` (vermelho), o campo. Controle positivo. — `cb97e8aa`.
- [x] **T3** — suítes, uma por vez — ver "Verificação".
- [x] **T4** — fechamento: novidades (B1744 a B1748, D (348), F (348), topo, "Onde estamos"; D (341) 1 e D (347) 5 com a NC), spec 01 (a linha
  "inventário e NC — os tipos deles não estão na rota genérica" corrigida para a NC), mapa, guia, manual (6.4b, 15b.4, 15b.4-bis e *Movimentações por
  motivo*), este plano.

## Execução (13/12/2026)

- **T1** — 7 cenários; vermelho antes do código: **6/7 vermelhos**, 1 verde (RN-348.04, a decisão sem motivo — o comportamento de antes).
  `resolverMotivoDaLiberacaoNc(db, dados, decisoesQueLiberam)` em `motivoMovimentacao.js` (null sem `motivo_id`; a decisão que não libera → 400
  `SO_NA_LIBERACAO_NC`; `validarMotivoDoTipo(..., 'DESBLOQUEIO')` só com o id — `dados` não tem `motivo` de texto; *"Nome — justificativa"*);
  `decidirNaoConformidade` o chama depois de `decisao` e `justificativa`, antes do `SELECT` da NC e da trava; `decidirEExecutar` → `executarLiberacao`
  recebem `doCadastro`; o motor recebe a justificativa nova e `{ motivoIdDoCadastro }` no 4º argumento, `motivo: MOTIVO_LIBERACAO` intocado. **7/7**.
  Vizinhos (um por vez, todos com saída 0): 8 `naoConformidade*`, 4 `nc*`, `alertaNaoConformidade`, 10 `motivo*`, 7 `inspecao*`, 20 `estorno*`,
  `relatorioMovimentacoesPorMotivo`. Controle positivo (cópia no scratchpad, âncora conferida, md5 antes/depois iguais): **5 sabotagens, todas
  vermelhas no cenário certo** — o id nos params (4 cenários, pela recusa *"…não os dois"* do motor); julgar contra BLOQUEIO (6); sem a regra da decisão
  que não libera (348.03); a justificativa de antes (4); o serviço sem julgar (6).
- **T2** — 7 cenários; vermelho (a tela de antes): **3/7 vermelhos**, 4 verdes (sem escolher, NC manual, lista vazia, busca que falha — o
  comportamento de antes). `abrirDecisao` busca `?tipo=DESBLOQUEIO` só para a NC automática de inspeção; `FORM_DECISAO_VAZIO.motivo_id`;
  `mostraMotivoDaLista` = lista não vazia + NC de inspeção + decisão que libera; o envio leva `motivo_id: Number(...)` só com o campo visível. **7/7**.
  Vizinho `NaoConformidadesAlmoxarifado.test.js`: 2 suítes, 64/64. Controle positivo: **5 sabotagens, todas vermelhas no cenário certo** — busca de
  outro tipo (1); sem `motivo_id` no envio (1); campo sem as condições de NC e decisão (2); id como texto (1); o envio sem olhar se o campo está
  visível (1, *"trocar para uma decisão que não libera"*).
- **Divergência do plano:** nenhuma.

Fase 2 (revisão do plano por agente fresco) e Fase 5 (revisão adversarial por agente fresco) **não rodadas** — o pedido desta etapa foi executar sem
subagentes; as revisões foram minhas: (1) **a trava** — o motivo é julgado antes da `comLockDoMaterial`; dentro da seção só entra como valor (a opção
do motor, sem leitura nova); (2) **o estorno** — `motivo` continua `MOTIVO_LIBERACAO`; o `motivo_id` nunca vai nos params (lá o motor reescreveria o
`motivo` com o nome e a recusa do estorno deixaria de casar) — RN-348.02 e a sabotagem do id nos params; (3) **o rollback da liberação** (RN-02 da 44)
não muda: o desfazer dos dois claims é o mesmo; a recusa do motivo sai antes de qualquer claim; (4) **o teste que troca `stockService.registrarMovimentacao`**
(`naoConformidadeLiberacao`) continua verde com o 4º argumento; (5) **a ordem das recusas** — id → decisão → justificativa → motivo da lista → NC
inexistente (404) / encerrada (409): um `motivo_id` ruim numa NC inexistente responde 400, não 404 (aceito: a mesma ordem da 347, obrigatórios do corpo
primeiro); (6) **a reserva** da liberação (`aposLiberacaoSemFalhar`) não lê a justificativa — não muda; (7) **corrida aceita** — o motivo desativado
entre a validação e o motor grava, a mesma janela das fatias anteriores.

## Verificação (13/12/2026, uma suíte por vez)

- `cd server && npm run test:api`: **757/759** arquivos — os 2 que falham são os de Propostas que já falhavam (`propostaBilingueTemplate`: BI-T01;
  `propostaPdfExigeLogin`: a lista de rotas abertas). Um arquivo a mais que na 347 (`motivoDaNaoConformidade`).
- `cd server && npm run test:almoxarifado`: **44 passou, 0 falhou**.
- `cd client && CI=true npx react-scripts test --watchAll=false --maxWorkers=2`: **311 suítes, 3922/3922** (uma suíte e 7 testes a mais que na 347).
- `cd client && CI=true npx react-scripts build`: **Compiled successfully**.
- `test:validation`, `test:safealter`, `test:sqlite`: **não rodados** (o pedido desta etapa lista só as suítes acima; nenhuma migração nem coluna
  nova — `motivo_id` já existia no livro desde a Etapa 66).

## Retro (4 números)

- Rodadas de correção até verde: 0 (os dois testes ficaram verdes na primeira implementação, depois do vermelho medido).
- Achados de revisão: 0 reais, 0 ruído (revisão própria — ver acima).
- Paralelismo: nenhum (tudo `tronco`, uma pessoa).
- Defeito que escapou: — (preencher na próxima etapa). Da 347: nenhum achado nesta etapa (`motivoDaDevolucao` 11/11 segue verde).

## Próxima tarefa detalhada

A não conformidade saiu da D (341) 1. O que sobra da feature 01 e não depende de resposta:

1. **Feature 01 — D (341) 1, a última fatia: o motivo da lista no inventário** (**Almoxarifado → Inventário**, a conclusão da contagem). **Medir
   antes de prometer** (~1h30 — maior que as cinco anteriores). Hoje: `PUT /api/almoxarifado/conferencias/:id/concluir` (`requirePermission('inventario')`
   + `ajustar_estoque` para `aplicar_ajustes`, `routes/almoxarifado.js` ~1981, **sem serviço**): `justificativa_ajuste` obrigatória (≥ 5 caracteres,
   *"Justificativa deve ter pelo menos 5 caracteres"*) **uma para a conferência inteira**; o `AJUSTE_INVENTARIO` é gravado por item sob
   `trava.comLockDosMateriais` com `motivo: "Ajuste de conferência <número>"` e `justificativa: justificativa_ajuste`. Pontos de atenção:
   (a) `AJUSTE_INVENTARIO` é tipo **dedicado** (`schema.js` `TIPOS_DEDICADOS`) e **não** está em `TIPOS_DE_MOTIVO` — precisa entrar (o `/tipos` dos
   congelados `motivoDoEstorno` RN-344.01, `motivoDoBloqueio` RN-345.01, `motivoDoDesbloqueio` RN-346.01, `motivoDaDevolucao` RN-347.01 e
   `motivosMovimentacaoCrud` (14) passa de 18 para 19) e ficar **fora** da *"Escolha da lista obrigatória"* (o `PUT /obrigatorios` valida contra
   `TIPOS_MOVIMENTO_ROTA`; a aba `ConfiguracoesAlmoxarifado.js` filtra ESTORNO/BLOQUEIO/DESBLOQUEIO dos checkboxes — acrescentar); (b) julgar o
   `motivo_id` **antes** do `comLockDosMateriais` e do compare-and-set (`fecharSeAberta`), junto da régua da justificativa; (c) o id vai a **cada**
   `AJUSTE_INVENTARIO` pelo 4º argumento (`motivoIdDoCadastro`), `motivo` fixo (a recusa do estorno de ajuste de inventário não casa por ele — conferir
   `cancelarMovimentacao`); (d) *Ajustes por motivo* (`reportService`) — conferir se conta `AJUSTE_INVENTARIO` com `motivo_id` (hoje lê ajustes) e
   decidir; (e) a conferência guarda `justificativa_ajuste` como digitada. Tela: o modal de conclusão do inventário.
2. **Feature 01 — D (347) 1: o motivo da lista na lista de devoluções** — só se a operação pedir (ver o plano da 347, item 1).
3. **Feature 05 — D (285) 1 / D (283) 1** — motor, ~1h30, **só se aparecer na operação**.
4. O resto da feature 01 (tabela de conversões, grupo acima de família, tipos de documento, transportadoras) é **cadastro** — pela regra de
   12/11/2026 nasce no Compras, não aqui. As demais 🟡 (06, 21, 22, 23, 25) esperam resposta ou a feature 22 — não escolher.

O que já está pronto e a próxima não precisa reabrir: `resolverMotivoDaLiberacaoNc(db, dados, decisoesQueLiberam)` (null sem `motivo_id`; a recusa da
decisão que não libera; o id e a justificativa); `executarLiberacao` já passa o id ao motor; o campo do modal (`#nc-motivo-lista`, `motivosDaLista`,
`mostraMotivoDaLista`); o molde dos testes (`motivoDaNaoConformidade.api.test.js`, `NaoConformidadesMotivoDaLista.test.js`).
