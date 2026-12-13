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

- [ ] **T1** — servidor: `motivoDaNaoConformidade.api.test.js` (vermelho), `resolverMotivoDaLiberacaoNc`, serviço. Controle positivo.
- [ ] **T2** — tela: `NaoConformidadesMotivoDaLista.test.js` (vermelho), o campo. Controle positivo.
- [ ] **T3** — suítes, uma por vez.
- [ ] **T4** — fechamento: novidades, spec 01, mapa, guia, manual, este plano.
